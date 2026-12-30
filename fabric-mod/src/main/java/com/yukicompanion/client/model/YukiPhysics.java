package com.yukicompanion.client.model;

import java.util.Random;

/**
 * Per-entity second-order spring-damper physics + 3D thigh-capsule skirt cloth
 * solver matching src/mod/physicsAndAnim.ts (bend = t^0.58), plus a rare
 * randomized idle/sit gesture scheduler so Yuki stays calm most of the time.
 *
 * Pure Java math, zero external dependencies, zero per-frame allocations.
 */
public final class YukiPhysics {
    public static final int GESTURE_NONE = 0;
    public static final int GESTURE_HANDS_BACK = 1;
    public static final int GESTURE_STRETCH = 2;
    public static final int GESTURE_LOOK_AROUND = 3;
    public static final int GESTURE_SHY_GLANCE = 4;
    public static final int GESTURE_SIT_SWING_ALT = 5;
    public static final int GESTURE_SIT_SWING_BOTH = 6;
    public static final int GESTURE_SIT_LOOK = 7;

    public final float[] colFlare;
    public final float[] colVel;
    private final float[] smoothedFlare;

    // Deformed skirt vertices & smooth vertex normals in skirt_assembly local space
    public final float[] skirtPos;
    public final float[] skirtNorm;

    // Per-strand hair spring angles & velocities
    public final float[] hairRx;
    public final float[] hairVx;
    public final float[] hairRz;
    public final float[] hairVz;

    // Rare idle/sit gesture state (plays every 16-38s for 3.5-4.5s)
    private final Random rng;
    public int activeGesture = GESTURE_NONE;
    public float gestureTime = 0.0F;
    public float gestureDuration = 0.0F;
    public float gestureWeight = 0.0F;
    private float nextGestureCooldown;
    private boolean prevSitting = false;

    // Irregular glance down at her own chest, then back up at the player
    private float nextChestGlanceCooldown;
    private float chestGlanceTime = 0.0F;
    private float chestGlanceHold = 1.4F;
    private float prevChestGlanceTimeSec = -1.0F;
    public float chestGlanceWeight = 0.0F;
    public float chestGlanceSide = 1.0F;
    public float spankRearKick = 0.0F;
    public float skirtSideLift = 0.0F;

    private float prevTimeSec = -1.0F;
    private float prevGestureTimeSec = -1.0F;
    private float prevHeadYaw = 0.0F;
    private float prevHeadPitch = 0.0F;

    public YukiPhysics(YukiRigData rig, long seed) {
        this.rng = new Random(seed * 341873128712L + 132897987541L);
        this.nextGestureCooldown = 12.0F + rng.nextFloat() * 18.0F;
        this.nextChestGlanceCooldown = 3.0F + rng.nextFloat() * 5.0F;
        int radSegs = Math.max(0, rig.skirtRadialSegs);
        int vertCount = rig.skirtVerticalRings * (radSegs + 1);
        this.colFlare = new float[radSegs];
        this.colVel = new float[radSegs];
        this.smoothedFlare = new float[radSegs];
        this.skirtPos = new float[vertCount * 3];
        this.skirtNorm = new float[vertCount * 3];

        int hs = rig.hairStrands.length;
        this.hairRx = new float[hs];
        this.hairVx = new float[hs];
        this.hairRz = new float[hs];
        this.hairVz = new float[hs];
        for (int i = 0; i < hs; i++) {
            this.hairRx[i] = rig.hairStrands[i].baseRx;
            this.hairRz[i] = rig.hairStrands[i].baseRz;
        }
    }

    public void updateRareGesture(float animationProgress, boolean sitting, boolean movingOrAttacking) {
        float timeSec = animationProgress / 20.0F;
        float dt = (prevGestureTimeSec < 0.0F) ? 0.016F
                : Math.min(0.05F, Math.max(0.001F, timeSec - prevGestureTimeSec));
        prevGestureTimeSec = timeSec;
        if (sitting != prevSitting || movingOrAttacking) {
            // Cancel immediately on movement, attack, or sit/stand transition
            prevSitting = sitting;
            if (activeGesture != GESTURE_NONE) {
                activeGesture = GESTURE_NONE;
                gestureTime = 0.0F;
                gestureWeight = 0.0F;
                nextGestureCooldown = 16.0F + rng.nextFloat() * 22.0F;
            }
            return;
        }

        if (activeGesture == GESTURE_NONE) {
            gestureWeight = 0.0F;
            nextGestureCooldown -= dt;
            if (nextGestureCooldown <= 0.0F) {
                if (sitting) {
                    int pick = rng.nextInt(3);
                    activeGesture = pick == 0 ? GESTURE_SIT_SWING_ALT
                            : pick == 1 ? GESTURE_SIT_SWING_BOTH : GESTURE_SIT_LOOK;
                    gestureDuration = pick == 0 ? 4.2F : pick == 1 ? 3.6F : 3.8F;
                } else {
                    int pick = rng.nextInt(4);
                    activeGesture = pick == 0 ? GESTURE_HANDS_BACK
                            : pick == 1 ? GESTURE_STRETCH
                            : pick == 2 ? GESTURE_LOOK_AROUND : GESTURE_SHY_GLANCE;
                    gestureDuration = pick == 0 ? 4.5F : pick == 1 ? 3.8F : pick == 2 ? 4.2F : 4.0F;
                }
                gestureTime = 0.0F;
            }
            return;
        }

        gestureTime += dt;
        float u = gestureTime / Math.max(0.1F, gestureDuration);
        if (u >= 1.0F) {
            activeGesture = GESTURE_NONE;
            gestureTime = 0.0F;
            gestureWeight = 0.0F;
            nextGestureCooldown = 16.0F + rng.nextFloat() * 22.0F;
            return;
        }

        // Smooth fade-in (0..0.18) and fade-out (0.82..1.0)
        float fadeIn = smoothstep(0.0F, 0.18F, u);
        float fadeOut = 1.0F - smoothstep(0.82F, 1.0F, u);
        gestureWeight = fadeIn * fadeOut;
    }

    public void updateChestGlance(float animationProgress, boolean allowed) {
        float timeSec = animationProgress / 20.0F;
        float dt = (prevChestGlanceTimeSec < 0.0F) ? 0.016F
                : Math.min(0.05F, Math.max(0.001F, timeSec - prevChestGlanceTimeSec));
        prevChestGlanceTimeSec = timeSec;
        if (!allowed) {
            chestGlanceWeight = 0.0F;
            chestGlanceTime = 0.0F;
            return;
        }
        if (chestGlanceTime <= 0.0F) {
            chestGlanceWeight = 0.0F;
            nextChestGlanceCooldown -= dt;
            if (nextChestGlanceCooldown <= 0.0F) {
                chestGlanceHold = 1.15F + rng.nextFloat() * 0.75F;
                chestGlanceSide = rng.nextBoolean() ? 1.0F : -1.0F;
                chestGlanceTime = dt;
            }
            return;
        }
        float fadeIn = 0.36F;
        float fadeOut = 0.42F;
        float dur = fadeIn + chestGlanceHold + fadeOut;
        chestGlanceTime += dt;
        if (chestGlanceTime >= dur) {
            chestGlanceTime = 0.0F;
            chestGlanceWeight = 0.0F;
            nextChestGlanceCooldown = 4.2F + rng.nextFloat() * 7.0F;
            return;
        }
        if (chestGlanceTime < fadeIn) {
            chestGlanceWeight = smoothstep(0.0F, fadeIn, chestGlanceTime);
        } else if (chestGlanceTime > fadeIn + chestGlanceHold) {
            chestGlanceWeight = 1.0F - smoothstep(fadeIn + chestGlanceHold, dur, chestGlanceTime);
        } else {
            chestGlanceWeight = 1.0F;
        }
    }

    private static float smoothstep(float e0, float e1, float x) {
        float t = clamp((x - e0) / Math.max(1e-5F, e1 - e0), 0.0F, 1.0F);
        return t * t * (3.0F - 2.0F * t);
    }

    public void step(YukiRigData rig, float animationProgress,
                     float headYaw, float headPitch, float spineRx,
                     float leftThighRx, float rightThighRx,
                     float leftThighRy, float rightThighRy,
                     float leftThighRz, float rightThighRz,
                     float walkSpeed, float pelvisWorldY, float skirtAssemblyLocalY,
                     boolean inBed) {
        float timeSec = animationProgress / 20.0F;
        float dt = (prevTimeSec < 0.0F) ? 0.016F
                : Math.min(0.05F, Math.max(0.001F, timeSec - prevTimeSec));
        prevTimeSec = timeSec;

        float headTurnRate = clamp((headYaw - prevHeadYaw) / dt, -6.0F, 6.0F);
        float headPitchRate = clamp((headPitch - prevHeadPitch) / dt, -5.0F, 5.0F);
        prevHeadYaw = headYaw;
        prevHeadPitch = headPitch;

        float effWind = 0.34F + Math.min(0.45F, walkSpeed * 0.42F);

        // === 1. Continuous pleated cloth skirt physics + thigh-capsule collision ===
        int radSegs = rig.skirtRadialSegs;
        int vRings = rig.skirtVerticalRings;
        if (radSegs > 0 && vRings > 1) {
            int stride = radSegs + 1;
            float lSitAmt = clamp((-leftThighRx - 0.35F) / 1.15F, 0.0F, 1.0F);
            float rSitAmt = clamp((-rightThighRx - 0.35F) / 1.15F, 0.0F, 1.0F);
            float anySitAmt = Math.max(lSitAmt, rSitAmt);

            for (int s = 0; s < radSegs; s++) {
                float a = rig.skirtAngles[s];
                float cosA = (float) Math.cos(a);
                float sinA = (float) Math.sin(a);

                float breeze = effWind * (0.020F + 0.018F * (float) Math.sin(timeSec * 3.0F + a * 2.0F) + 0.008F * cosA);
                float rearKick = spankRearKick * Math.max(0.0F, -sinA);
                float sideRipple = skirtSideLift * Math.max(0.0F, cosA) * (0.75F + 0.25F * (float) Math.sin(timeSec * 6.5F + a * 3.0F));
                float rest = Math.max(-0.008F, breeze) + rearKick + sideRipple;

                float fl = colFlare[s];
                float vel = colVel[s];
                float acc = (rest - fl) * 95.0F - vel * 12.0F;
                vel += acc * dt;
                fl += vel * dt;

                float lWeight = clamp(cosA * 0.85F + 0.50F, 0.0F, 1.0F);
                float lFwd = Math.max(0.0F, -leftThighRx) * Math.max(0.0F, sinA + 0.22F) * lWeight;
                float lBack = Math.max(0.0F, leftThighRx) * Math.max(0.0F, -sinA + 0.22F) * lWeight;
                float lSide = Math.max(0.0F, leftThighRz) * Math.max(0.0F, cosA) * 0.18F;

                float rWeight = clamp(-cosA * 0.85F + 0.50F, 0.0F, 1.0F);
                float rFwd = Math.max(0.0F, -rightThighRx) * Math.max(0.0F, sinA + 0.22F) * rWeight;
                float rBack = Math.max(0.0F, rightThighRx) * Math.max(0.0F, -sinA + 0.22F) * rWeight;
                float rSide = Math.max(0.0F, -rightThighRz) * Math.max(0.0F, -cosA) * 0.18F;

                float minFlare = Math.max(0.0F, Math.max(
                        Math.max(lFwd, rFwd) * 0.185F,
                        Math.max(Math.max(lBack, rBack) * 0.145F, Math.max(lSide, rSide))));
                if (fl < minFlare) {
                    fl = minFlare;
                    if (vel < 0.0F) vel *= -0.1F;
                } else if (fl > 0.34F) {
                    fl = 0.34F;
                    vel = 0.0F;
                }

                colFlare[s] = fl;
                colVel[s] = vel;
            }

            for (int s = 0; s < radSegs; s++) {
                float prev = colFlare[(s + radSegs - 1) % radSegs];
                float curr = colFlare[s];
                float next = colFlare[(s + 1) % radSegs];
                float prev2 = colFlare[(s + radSegs - 2) % radSegs];
                float next2 = colFlare[(s + 2) % radSegs];
                smoothedFlare[s] = curr * 0.44F + (prev + next) * 0.20F + (prev2 + next2) * 0.08F;
            }

            float lCosX = (float) Math.cos(leftThighRx);
            float lSinX = (float) Math.sin(leftThighRx);
            float lCosY = (float) Math.cos(leftThighRy);
            float lSinY = (float) Math.sin(leftThighRy);
            float lCosZ = (float) Math.cos(leftThighRz);
            float lSinZ = (float) Math.sin(leftThighRz);
            float rCosX = (float) Math.cos(rightThighRx);
            float rSinX = (float) Math.sin(rightThighRx);
            float rCosY = (float) Math.cos(rightThighRy);
            float rSinY = (float) Math.sin(rightThighRy);
            float rCosZ = (float) Math.cos(rightThighRz);
            float rSinZ = (float) Math.sin(rightThighRz);
            float skirtTopY = pelvisWorldY + skirtAssemblyLocalY;

            float[] tmpPt = new float[3];

            for (int r = 0; r < vRings; r++) {
                float t = (float) r / (float) (vRings - 1);
                float bend = (float) Math.pow(t, 0.58);
                float curve = t * t;
                for (int s = 0; s <= radSegs; s++) {
                    int col = s % radSegs;
                    int idx = (r * stride + s) * 3;
                    float a = rig.skirtAngles[col];
                    float cosA = (float) Math.cos(a);
                    float sinA = (float) Math.sin(a);
                    float fl = smoothedFlare[col] * curve;

                    float baseX = rig.skirtWaistX[col] + (rig.skirtHemX[col] - rig.skirtWaistX[col]) * bend;
                    float baseZ = rig.skirtWaistZ[col] + (rig.skirtHemZ[col] - rig.skirtWaistZ[col]) * bend;

                    float frontWeight = Math.max(0.0F, sinA);
                    float sideWeight = 1.0F - Math.abs(sinA);
                    float backWeight = Math.max(0.0F, -sinA);
                    float valleyDip = (float) Math.exp(-Math.pow(baseX / 0.042, 2.0)) * frontWeight * t * 0.022F;
                    float sideWrapDown = (float) Math.pow(Math.max(0.0F, Math.abs(baseX) - 0.140F) / 0.12F, 1.35)
                            * frontWeight * t * 0.072F;
                    float seatedDrapeY = anySitAmt * (
                            frontWeight * (0.165F * (float) Math.pow(t, 0.58) - 0.044F * t * t)
                                    - valleyDip
                                    - sideWrapDown
                                    + sideWeight * 0.018F * t
                                    + backWeight * 0.004F * t);
                    float liftY = fl * 0.30F * (1.0F - anySitAmt * 0.72F) + seatedDrapeY;

                    float vx = baseX + cosA * fl * (1.0F - anySitAmt * 0.30F);
                    float vy = -t * rig.skirtLength + liftY;
                    float vz = baseZ
                            + sinA * fl * (1.0F - anySitAmt * 0.42F)
                            + anySitAmt * frontWeight * (float) Math.pow(t, 0.75) * 0.095F;

                    if (r > 0 && anySitAmt > 0.05F && !inBed) {
                        // Keep pleats above the floor plane (world y = 0.005 m) while allowing natural drape
                        float seatSurfaceLocal = 0.005F - skirtTopY;
                        float seatFloorY = lerp(-rig.skirtLength - 0.05F, Math.max(-rig.skirtLength, seatSurfaceLocal), anySitAmt);
                        if (vy < seatFloorY) vy = seatFloorY;
                        if (sinA < -0.15F) {
                            float minBackZ = -0.126F * Math.abs(sinA) - 0.022F;
                            if (vz > minBackZ) vz = lerp(vz, minBackZ, anySitAmt * 0.7F);
                        }
                    }

                    if (r > 0) {
                        tmpPt[0] = vx;
                        tmpPt[1] = vy;
                        tmpPt[2] = vz;
                        // Double-pass exact 3D thigh capsule pushout prevents seated skirt clipping
                        pushOutsideThigh(tmpPt, 0.089F, lCosX, lSinX, lCosY, lSinY, lCosZ, lSinZ, lSitAmt, 0.018F);
                        pushOutsideThigh(tmpPt, -0.089F, rCosX, rSinX, rCosY, rSinY, rCosZ, rSinZ, rSitAmt, 0.018F);
                        pushOutsideThigh(tmpPt, 0.089F, lCosX, lSinX, lCosY, lSinY, lCosZ, lSinZ, lSitAmt, 0.018F);
                        pushOutsideThigh(tmpPt, -0.089F, rCosX, rSinX, rCosY, rSinY, rCosZ, rSinZ, rSitAmt, 0.018F);
                        vx = tmpPt[0];
                        vy = tmpPt[1];
                        vz = tmpPt[2];
                    }

                    if (r > 0 && sinA < -0.35F && vy < -0.03F && vy > -0.19F) {
                        float gluteBackLimit = -0.132F * (float) Math.pow(-sinA, 0.55);
                        if (vz > gluteBackLimit) vz = gluteBackLimit;
                    }

                    skirtPos[idx] = vx;
                    skirtPos[idx + 1] = vy;
                    skirtPos[idx + 2] = vz;
                }
            }

            // Compute smooth outward normals: cross(dP/dS, dP/dR)
            for (int r = 0; r < vRings; r++) {
                int rPrev = Math.max(0, r - 1);
                int rNext = Math.min(vRings - 1, r + 1);
                for (int s = 0; s <= radSegs; s++) {
                    int sCol = s % radSegs;
                    int sPrev = (sCol + radSegs - 1) % radSegs;
                    int sNext = (sCol + 1) % radSegs;

                    int iSP = (r * stride + sPrev) * 3;
                    int iSN = (r * stride + sNext) * 3;
                    int iRP = (rPrev * stride + s) * 3;
                    int iRN = (rNext * stride + s) * 3;

                    float dsx = skirtPos[iSN] - skirtPos[iSP];
                    float dsy = skirtPos[iSN + 1] - skirtPos[iSP + 1];
                    float dsz = skirtPos[iSN + 2] - skirtPos[iSP + 2];

                    float drx = skirtPos[iRN] - skirtPos[iRP];
                    float dry = skirtPos[iRN + 1] - skirtPos[iRP + 1];
                    float drz = skirtPos[iRN + 2] - skirtPos[iRP + 2];

                    float nx = dsy * drz - dsz * dry;
                    float ny = dsz * drx - dsx * drz;
                    float nz = dsx * dry - dsy * drx;
                    float lenSq = nx * nx + ny * ny + nz * nz;
                    int out = (r * stride + s) * 3;
                    if (lenSq > 1e-10F) {
                        float inv = 1.0F / (float) Math.sqrt(lenSq);
                        skirtNorm[out] = nx * inv;
                        skirtNorm[out + 1] = ny * inv;
                        skirtNorm[out + 2] = nz * inv;
                    } else {
                        skirtNorm[out] = 0.0F;
                        skirtNorm[out + 1] = 0.0F;
                        skirtNorm[out + 2] = 1.0F;
                    }
                }
            }
        }

        // === 2. Per-strand bob hair spring inertia + look-up anti-clipping compensation ===
        float headPitchUp = Math.max(0.0F, -headPitch);
        for (int i = 0; i < rig.hairStrands.length; i++) {
            YukiRigData.HairStrandDef h = rig.hairStrands[i];
            int pIdx = (h.nodeIndex >= 0 && h.nodeIndex < rig.nodes.length) ? rig.nodes[h.nodeIndex].parentIndex : -1;
            boolean isNestedTier = (pIdx >= 0 && pIdx < rig.nodes.length && rig.nodes[pIdx].name.startsWith("hair_strand_"));
            float gust = effWind * (0.065F
                    + 0.052F * (float) Math.sin(timeSec * 2.7F + h.phaseOffset)
                    + 0.022F * (float) Math.cos(timeSec * 4.3F + i));

            float targetRx = h.baseRx;
            float targetRz = h.baseRz;
            float minRx = h.baseRx - 0.55F;
            float maxRx = h.baseRx + 0.55F;

            if (h.zone == 0) {
                // back hair & back bow ribbon tails
                if (isNestedTier) {
                    // Parent strand already compensates head pitch; keep lower tier hanging smoothly
                    targetRx += gust * 0.38F - headPitchRate * 0.025F + Math.max(0.0F, spineRx) * 0.14F;
                    targetRz += -headTurnRate * 0.028F + gust * 0.12F * (float) Math.sin(timeSec * 2.2F + h.phaseOffset);
                    minRx = h.baseRx - 0.12F;
                    maxRx = h.baseRx + 0.24F;
                } else {
                    float lookUpComp = headPitchUp * 1.08F;
                    minRx = Math.max(0.06F, h.baseRx + lookUpComp);
                    maxRx = Math.max(1.48F, minRx + 0.45F);
                    targetRx = h.baseRx + lookUpComp + gust * 0.65F - headPitchRate * 0.05F + Math.max(0.0F, spineRx) * 0.35F;
                    targetRz += -headTurnRate * 0.048F + gust * 0.16F * (float) Math.sin(timeSec * 2.2F + h.phaseOffset);
                }
            } else if (h.zone == 1) {
                // side locks & side bow ribbon tails
                float sideCompWeight = h.baseRx >= 0.05F ? 0.92F : (h.baseRx > 0.0F ? 0.50F : 0.32F);
                float sideLookUpComp = headPitchUp * sideCompWeight;
                minRx = h.baseRx + sideLookUpComp * 0.88F;
                maxRx = Math.max(1.15F, minRx + 0.45F);
                targetRz += h.sideSign * (gust * 0.40F) - headTurnRate * 0.040F;
                targetRx += sideLookUpComp + headPitchRate * 0.035F + Math.max(0.0F, spineRx) * 0.18F;
            } else {
                // front bangs
                targetRx += -gust * 0.18F + Math.max(0.0F, headPitchRate) * 0.025F;
                targetRz += gust * 0.07F * (float) Math.sin(timeSec * 3.4F + h.phaseOffset);
                minRx = -0.28F;
                maxRx = -0.01F;
            }

            float ax = (targetRx - hairRx[i]) * h.stiffness - hairVx[i] * h.damping;
            float az = (targetRz - hairRz[i]) * h.stiffness - hairVz[i] * h.damping;
            hairVx[i] += ax * dt;
            hairVz[i] += az * dt;
            hairRx[i] = clamp(hairRx[i] + hairVx[i] * dt, minRx, maxRx);
            hairRz[i] = clamp(hairRz[i] + hairVz[i] * dt, h.baseRz - 0.45F, h.baseRz + 0.45F);
        }
    }

    private static void pushOutsideThigh(float[] pt, float cx,
                                         float cosX, float sinX,
                                         float cosY, float sinY,
                                         float cosZ, float sinZ,
                                         float sitAmt, float extraPad) {
        float px = pt[0];
        float py = pt[1];
        float pz = pt[2];

        // Inverse of Three.js XYZ Euler: R^T = Rz^T * Ry^T * Rx^T
        float dx = px - cx;
        float dy = py + 0.117F;
        float dz = pz;

        float x1 = dx;
        float y1 = dy * cosX + dz * sinX;
        float z1 = -dy * sinX + dz * cosX;

        float x2 = x1 * cosY - z1 * sinY;
        float y2 = y1;
        float z2 = x1 * sinY + z1 * cosY;

        float lx = x2 * cosZ + y2 * sinZ;
        float ly = -x2 * sinZ + y2 * cosZ;
        float lz = z2;

        if (ly > 0.055F || ly < -0.445F) return;

        float rad;
        if (ly > -0.09F) {
            float hipT = clamp(-ly / 0.09F, 0.0F, 1.0F);
            rad = lerp(0.062F, 0.103F, hipT * hipT * (3.0F - 2.0F * hipT));
        } else if (ly > -0.16F) {
            float peakT = clamp((-ly - 0.09F) / 0.07F, 0.0F, 1.0F);
            rad = lerp(0.103F, 0.110F, peakT);
        } else {
            float legT = clamp((-ly - 0.16F) / 0.25F, 0.0F, 1.0F);
            rad = lerp(0.110F, 0.078F, legT);
        }
        rad += extraPad + sitAmt * 0.014F;

        float dXZ = (float) Math.hypot(lx, lz);
        if (dXZ < rad) {
            float nlx = lx;
            float nlz = lz;
            boolean seatedOver = sitAmt > 0.15F && pz > -0.055F;
            if (seatedOver) {
                if (Math.abs(lx) > rad * 0.72F) {
                    float scale = rad / Math.max(0.001F, dXZ);
                    nlx = lx * scale;
                    nlz = lz * scale;
                } else {
                    float needZ = (float) Math.sqrt(Math.max(0.0F, rad * rad - lx * lx));
                    nlz = Math.max(lz, needZ);
                }
            } else {
                float scale = rad / Math.max(0.001F, dXZ);
                nlx = lx * scale;
                nlz = lz * scale;
            }

            // Forward Three.js XYZ Euler: R = Rx * Ry * Rz
            float fx1 = nlx * cosZ - ly * sinZ;
            float fy1 = nlx * sinZ + ly * cosZ;
            float fz1 = nlz;

            float fx2 = fx1 * cosY + fz1 * sinY;
            float fy2 = fy1;
            float fz2 = -fx1 * sinY + fz1 * cosY;

            float npx = cx + fx2;
            float npy = (fy2 * cosX - fz2 * sinX) - 0.117F;
            float npz = fy2 * sinX + fz2 * cosX;

            if (seatedOver) {
                float blend = clamp((sitAmt - 0.08F) * 1.4F, 0.0F, 1.0F);
                pt[0] = lerp(px, npx, blend);
                pt[1] = Math.max(py, lerp(py, npy, blend));
                pt[2] = Math.max(pz, lerp(pz, npz, blend));
            } else {
                pt[0] = npx;
                pt[1] = npy;
                pt[2] = npz;
            }
        }
    }

    private static float clamp(float val, float min, float max) {
        return Math.max(min, Math.min(max, val));
    }

    private static float lerp(float a, float b, float t) {
        return a + (b - a) * t;
    }
}
