package com.yukicompanion.client.model;

import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.client.render.VertexConsumer;
import net.minecraft.client.render.entity.model.EntityModel;
import net.minecraft.client.render.entity.model.ModelWithArms;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.util.Arm;
import net.minecraft.util.math.MathHelper;
import net.minecraft.util.math.RotationAxis;
import org.joml.Matrix3f;
import org.joml.Matrix4f;

import java.util.WeakHashMap;

/**
 * Renders the exact sculpted Yuki rig loaded from yuki_rig.bin inside Minecraft 1.20.1.
 *
 * Coordinate bridge: LivingEntityRenderer runs R_y(180-bodyYaw) * diag(-1,-1,1) * T(0,-1.501,0).
 * Applying T(0, +1.501, 0) * diag(1, -1, -1) produces combined diag(-1, +1, -1) (det +1),
 * placing Three.js feet (0,0,0) on the ground facing +Z with +X = character LEFT and +Y = UP.
 */
public class YukiEntityModel extends EntityModel<YukiEntity> implements ModelWithArms {
    private final int rigVariant;
    private YukiRigData rig;
    private float[] posX, posY, posZ;
    private float[] rotX, rotY, rotZ;

    private final WeakHashMap<YukiEntity, YukiPhysics> physicsMap = new WeakHashMap<>();
    private YukiPhysics activePhysics;
    private boolean showTop = true;
    private boolean showSkirt = true;
    private boolean showStockings = true;
    private boolean showShoes = true;
    private boolean showAccessory = true;
    private int topType = 1;
    private int bottomType = 1;
    private boolean previewHideSkirt = false;
    private final int[] slotIdx = new int[7];
    private final int[] slotPrimary = new int[7];
    private final int[] slotSecondary = new int[7];
    private int activeBedMode = 0;

    private static float qStep(float x, float a, float b) {
        float u = MathHelper.clamp((x - a) / Math.max(0.0001F, b - a), 0.0F, 1.0F);
        return u * u * u * (u * (u * 6.0F - 15.0F) + 10.0F);
    }

    public YukiEntityModel(YukiRigData rig) {
        this(rig, 0);
    }

    public YukiEntityModel(YukiRigData rig, boolean isSaraRig) {
        this(rig, isSaraRig ? 1 : 0);
    }

    public YukiEntityModel(YukiRigData rig, int rigVariant) {
        super(RenderLayer::getEntityCutoutNoCull);
        this.rigVariant = rigVariant;
        bindRig(rig);
    }

    private void bindRig(YukiRigData nextRig) {
        this.rig = nextRig;
        int n = nextRig.nodes.length;
        this.posX = new float[n];
        this.posY = new float[n];
        this.posZ = new float[n];
        this.rotX = new float[n];
        this.rotY = new float[n];
        this.rotZ = new float[n];
        resetPoseToRest();
        this.physicsMap.clear();
        this.activePhysics = null;
    }

    public YukiRigData getRigData() {
        YukiRigData latest = YukiRigData.loadForVariant(rigVariant);
        if (latest != this.rig) {
            bindRig(latest);
        }
        return this.rig;
    }

    private void resetPoseToRest() {
        for (int i = 0; i < rig.nodes.length; i++) {
            YukiRigData.RigNode node = rig.nodes[i];
            posX[i] = node.px;
            posY[i] = node.py;
            posZ[i] = node.pz;
            rotX[i] = node.rx;
            rotY[i] = node.ry;
            rotZ[i] = node.rz;
        }
    }

    @Override
    public void setAngles(YukiEntity entity, float limbAngle, float limbDistance,
                          float animationProgress, float headYaw, float headPitch) {
        YukiRigData r = getRigData();
        if (!r.valid) return;

        int variant = entity.getVariantId();
        for (int s = 0; s < 7; s++) {
            int idx = entity.getWardrobeSlot(s);
            int[] prims = YukiEntity.getSlotOptionPrimaries(variant, s);
            int[] secs = YukiEntity.getSlotOptionSecondaries(variant, s);
            if (idx < 0 || idx >= prims.length) idx = 0;
            this.slotIdx[s] = idx;
            this.slotPrimary[s] = prims[idx];
            this.slotSecondary[s] = secs[idx];
        }
        this.topType = YukiEntity.getTopType(slotIdx[0]);
        this.bottomType = YukiEntity.getBottomType(slotIdx[2]);
        this.previewHideSkirt = entity.previewHideSkirt;
        this.showTop = !entity.previewHideTop && !YukiEntity.isSlotOptionHidden(variant, 0, slotIdx[0]) && this.topType != 0;
        boolean wearingDress = this.showTop && this.topType == 6;
        this.showSkirt = !entity.previewHideSkirt && !wearingDress && !YukiEntity.isSlotOptionHidden(variant, 2, slotIdx[2]) && this.bottomType != 0;
        this.showStockings = entity.areStockingsOn() && !YukiEntity.isSlotOptionHidden(variant, 4, slotIdx[4]);
        this.showShoes = !YukiEntity.isSlotOptionHidden(variant, 5, slotIdx[5]);
        this.showAccessory = !YukiEntity.isSlotOptionHidden(variant, 6, slotIdx[6]);
        resetPoseToRest();

        YukiPhysics phys = physicsMap.get(entity);
        if (phys == null) {
            phys = new YukiPhysics(r, entity.getId());
            physicsMap.put(entity, phys);
        }

        float breath = MathHelper.sin(animationProgress * 0.065F);
        float sway = MathHelper.cos(animationProgress * 0.045F);
        float walkAmp = Math.min(limbDistance, 1.25F);
        float speedFactor = Math.min(limbDistance, 1.0F);
        float headYawRad = headYaw * ((float) Math.PI / 180.0F);
        float headPitchRad = headPitch * ((float) Math.PI / 180.0F);
        boolean sitting = entity.isVisuallySitting();
        int bedMode = entity.getBedMode();
        float bedTimeSec = entity.getBedAnimTicks() / 20.0F;
        this.activeBedMode = bedMode;
        int greetTicks = entity.getGreetTicks();
        int inspectTicks = entity.getInspectTicks();
        int hugTicks = entity.getHugTicks();
        int talkTicks = entity.getTalkTicks();
        int interactMode = entity.getInteractMode();
        int interactTicks = entity.getInteractTicks();

        // Guard against stale swing progress keeping the companion stuck in a chopping/mining pose
        if (!entity.handSwinging && !entity.isGathering() && entity.getTarget() == null) {
            this.handSwingProgress = 0.0F;
        }

        // Update rare randomized idle/sit gesture timer (disabled while sleeping, talking, or interacting!)
        phys.updateRareGesture(animationProgress, sitting,
                bedMode > 0 || speedFactor >= 0.05F || this.handSwingProgress > 0.0F || greetTicks > 0 || inspectTicks > 0 || hugTicks > 0 || talkTicks > 0 || interactMode != YukiEntity.INTERACT_NONE);
        boolean allowChestGlance = !sitting && bedMode == 0 && speedFactor < 0.05F
                && this.handSwingProgress <= 0.0F && hugTicks == 0 && greetTicks == 0
                && talkTicks == 0 && inspectTicks == 0
                && (interactMode == YukiEntity.INTERACT_NONE || interactMode == YukiEntity.INTERACT_SQUEEZE);
        phys.updateChestGlance(animationProgress, allowChestGlance);
        boolean isHana = (variant == 2);
        int g = phys.activeGesture;
        float gw = phys.gestureWeight;
        float gt = phys.gestureTime;

        if (bedMode == YukiEntity.BED_SLEEP) {
            // Cozy flat-on-back sleep pose directly on the mattress (local +Z face up, head on pillow -Z)
            float sleepBreath = MathHelper.sin(animationProgress * 0.072F);
            if (r.pelvisIdx >= 0) {
                posX[r.pelvisIdx] = 0.0F;
                posZ[r.pelvisIdx] = -0.18F;
                posY[r.pelvisIdx] = 0.668F + sleepBreath * 0.004F;
                rotY[r.pelvisIdx] = 0.0F;
                rotX[r.pelvisIdx] = -1.5708F;
                rotZ[r.pelvisIdx] = 0.0F;
            }
            if (r.spineIdx >= 0) {
                rotX[r.spineIdx] = 0.03F + sleepBreath * 0.016F;
                rotY[r.spineIdx] = 0.0F;
                rotZ[r.spineIdx] = 0.0F;
            }
            if (r.neckIdx >= 0) rotX[r.neckIdx] = 0.04F;
            if (r.headIdx >= 0) {
                rotX[r.headIdx] = 0.10F + sleepBreath * 0.008F;
                rotY[r.headIdx] = 0.12F;
                rotZ[r.headIdx] = 0.04F;
            }
            if (r.leftThighIdx >= 0) {
                rotX[r.leftThighIdx] = -0.04F;
                rotY[r.leftThighIdx] = 0.0F;
                rotZ[r.leftThighIdx] = 0.06F;
            }
            if (r.leftShinIdx >= 0) rotX[r.leftShinIdx] = 0.12F;
            if (r.leftFootIdx >= 0) rotX[r.leftFootIdx] = 0.28F;
            if (r.rightThighIdx >= 0) {
                rotX[r.rightThighIdx] = -0.06F;
                rotY[r.rightThighIdx] = 0.0F;
                rotZ[r.rightThighIdx] = -0.07F;
            }
            if (r.rightShinIdx >= 0) rotX[r.rightShinIdx] = 0.16F;
            if (r.rightFootIdx >= 0) rotX[r.rightFootIdx] = 0.26F;
            if (r.leftUpperArmIdx >= 0) {
                rotX[r.leftUpperArmIdx] = -0.18F + sleepBreath * 0.016F;
                rotY[r.leftUpperArmIdx] = -0.06F;
                rotZ[r.leftUpperArmIdx] = 0.22F;
            }
            if (r.leftForearmIdx >= 0) rotX[r.leftForearmIdx] = -0.82F;
            if (r.leftHandIdx >= 0) {
                rotX[r.leftHandIdx] = 0.0F;
                rotZ[r.leftHandIdx] = 0.0F;
            }
            if (r.rightUpperArmIdx >= 0) {
                rotX[r.rightUpperArmIdx] = -0.06F + sleepBreath * 0.012F;
                rotY[r.rightUpperArmIdx] = 0.0F;
                rotZ[r.rightUpperArmIdx] = -0.26F;
            }
            if (r.rightForearmIdx >= 0) rotX[r.rightForearmIdx] = -0.28F;
            if (r.rightHandIdx >= 0) {
                rotX[r.rightHandIdx] = 0.0F;
                rotZ[r.rightHandIdx] = 0.0F;
            }
        } else {
        // Calm breathing & very gentle alive idle presence
        if (r.pelvisIdx >= 0) {
            posY[r.pelvisIdx] += breath * 0.005F;
            rotY[r.pelvisIdx] += sway * 0.008F;
        }

        if (r.spineIdx >= 0) {
            rotX[r.spineIdx] = breath * 0.014F + speedFactor * 0.055F;
            rotZ[r.spineIdx] = sway * 0.006F;
        }

        if (r.neckIdx >= 0) {
            rotX[r.neckIdx] = -speedFactor * 0.025F;
        }

        // Head look tracking (Three.js +Y up, +Z front: MC +headYaw turns right -> -ry)
        if (r.headIdx >= 0) {
            rotY[r.headIdx] = -headYawRad;
            rotX[r.headIdx] = headPitchRad + breath * 0.010F;
            rotZ[r.headIdx] = sway * 0.007F;
        }
        // Occasional irregular glance down at her own chest in calm standing idle
        if (interactMode == YukiEntity.INTERACT_NONE && phys.chestGlanceWeight > 0.001F) {
            if (r.neckIdx >= 0) rotX[r.neckIdx] += phys.chestGlanceWeight * 0.09F;
            if (r.headIdx >= 0) {
                rotX[r.headIdx] += phys.chestGlanceWeight * 0.34F;
                rotZ[r.headIdx] += phys.chestGlanceWeight * 0.035F * phys.chestGlanceSide;
            }
        }

        if (sitting) {
            // Ground butt-sitting pose (legs stretched straight forward on the floor, y = 0.000)
            if (r.pelvisIdx >= 0) {
                posY[r.pelvisIdx] = 0.264F + breath * 0.002F;
                rotX[r.pelvisIdx] = -0.10F;
            }
            if (r.spineIdx >= 0) {
                rotX[r.spineIdx] = 0.08F + breath * 0.015F;
            }
            if (r.neckIdx >= 0) {
                rotX[r.neckIdx] = 0.03F;
            }
            if (r.headIdx >= 0) {
                rotX[r.headIdx] += 0.04F;
            }
            if (r.leftThighIdx >= 0) {
                rotX[r.leftThighIdx] = -1.49F;
                rotY[r.leftThighIdx] = 0.05F;
                rotZ[r.leftThighIdx] = 0.11F;
            }
            if (r.rightThighIdx >= 0) {
                rotX[r.rightThighIdx] = -1.49F;
                rotY[r.rightThighIdx] = -0.05F;
                rotZ[r.rightThighIdx] = -0.11F;
            }
            float altL = 0.0F;
            float altR = 0.0F;
            float bothToe = 0.0F;
            if (gw > 0.001F) {
                if (g == YukiPhysics.GESTURE_SIT_SWING_ALT) {
                    altL = MathHelper.sin(gt * 2.15F) * 0.08F * gw;
                    altR = MathHelper.sin(gt * 2.15F + (float) Math.PI) * 0.08F * gw;
                } else if (g == YukiPhysics.GESTURE_SIT_SWING_BOTH) {
                    bothToe = MathHelper.sin(gt * 2.40F) * 0.14F * gw;
                } else if (g == YukiPhysics.GESTURE_SIT_LOOK) {
                    float scan = MathHelper.sin(gt * 1.15F) * 0.30F * gw;
                    if (r.headIdx >= 0) rotY[r.headIdx] += scan;
                    if (r.spineIdx >= 0) rotY[r.spineIdx] += scan * 0.32F;
                }
            }
            if (r.leftShinIdx >= 0) rotX[r.leftShinIdx] = 0.03F + Math.max(0.0F, altL) * 1.1F;
            if (r.rightShinIdx >= 0) rotX[r.rightShinIdx] = 0.03F + Math.max(0.0F, altR) * 1.1F;
            if (r.leftFootIdx >= 0) rotX[r.leftFootIdx] = 0.08F - altL * 1.4F - bothToe;
            if (r.rightFootIdx >= 0) rotX[r.rightFootIdx] = 0.08F - altR * 1.4F - bothToe;

            if (r.leftUpperArmIdx >= 0) {
                rotX[r.leftUpperArmIdx] = 0.28F + breath * 0.008F;
                rotY[r.leftUpperArmIdx] = 0.06F;
                rotZ[r.leftUpperArmIdx] = 0.32F;
            }
            if (r.rightUpperArmIdx >= 0) {
                rotX[r.rightUpperArmIdx] = 0.28F + breath * 0.008F;
                rotY[r.rightUpperArmIdx] = -0.06F;
                rotZ[r.rightUpperArmIdx] = -0.32F;
            }
            if (r.leftForearmIdx >= 0) rotX[r.leftForearmIdx] = -0.22F;
            if (r.rightForearmIdx >= 0) rotX[r.rightForearmIdx] = -0.22F;
            if (r.leftHandIdx >= 0) {
                rotX[r.leftHandIdx] = 0.28F;
                rotZ[r.leftHandIdx] = -0.16F;
            }
            if (r.rightHandIdx >= 0) {
                rotX[r.rightHandIdx] = 0.28F;
                rotZ[r.rightHandIdx] = 0.16F;
            }
        } else {
            // Calm, silky natural strolling walk stride (distinct from running!)
            float phase = limbAngle * 0.85F;
            float lSwing = MathHelper.cos(phase + (float) Math.PI);
            float rSwing = MathHelper.cos(phase);

            if (r.pelvisIdx >= 0) {
                posY[r.pelvisIdx] += Math.abs(MathHelper.sin(phase)) * 0.018F * speedFactor;
                rotZ[r.pelvisIdx] += MathHelper.sin(phase) * 0.024F * speedFactor;
            }

            if (r.leftThighIdx >= 0) rotX[r.leftThighIdx] = lSwing * 0.42F * walkAmp;
            if (r.rightThighIdx >= 0) rotX[r.rightThighIdx] = rSwing * 0.42F * walkAmp;

            float lKnee = Math.max(0.0F, MathHelper.sin(phase + (float) Math.PI)) * 0.34F * speedFactor;
            float rKnee = Math.max(0.0F, MathHelper.sin(phase)) * 0.34F * speedFactor;
            if (r.leftShinIdx >= 0) rotX[r.leftShinIdx] = lKnee;
            if (r.rightShinIdx >= 0) rotX[r.rightShinIdx] = rKnee;
            if (r.leftFootIdx >= 0) rotX[r.leftFootIdx] = -lKnee * 0.30F;
            if (r.rightFootIdx >= 0) rotX[r.rightFootIdx] = -rKnee * 0.30F;

            // Natural relaxed arms swinging gently opposite the stride
            if (r.leftUpperArmIdx >= 0) {
                rotX[r.leftUpperArmIdx] = rSwing * 0.30F * walkAmp;
                rotZ[r.leftUpperArmIdx] = 0.08F + breath * 0.01F;
            }
            if (r.rightUpperArmIdx >= 0) {
                rotX[r.rightUpperArmIdx] = lSwing * 0.30F * walkAmp;
                rotZ[r.rightUpperArmIdx] = -0.08F - breath * 0.01F;
            }
            if (r.leftForearmIdx >= 0) {
                rotX[r.leftForearmIdx] = -0.09F - Math.max(0.0F, -rSwing) * 0.14F * speedFactor;
            }
            if (r.rightForearmIdx >= 0) {
                rotX[r.rightForearmIdx] = -0.09F - Math.max(0.0F, -lSwing) * 0.14F * speedFactor;
            }

            // Apply rare standing idle gesture when calm (hands behind back / stretch / look / shy)
            if (gw > 0.001F && speedFactor < 0.05F) {
                if (g == YukiPhysics.GESTURE_HANDS_BACK) {
                    if (r.spineIdx >= 0) rotX[r.spineIdx] = MathHelper.lerp(gw, rotX[r.spineIdx], 0.06F);
                    if (r.headIdx >= 0) rotZ[r.headIdx] += MathHelper.sin(gt * 1.3F) * 0.14F * gw;
                    if (r.leftUpperArmIdx >= 0) {
                        rotX[r.leftUpperArmIdx] = MathHelper.lerp(gw, rotX[r.leftUpperArmIdx], 0.44F);
                        rotY[r.leftUpperArmIdx] = MathHelper.lerp(gw, rotY[r.leftUpperArmIdx], -0.45F);
                        rotZ[r.leftUpperArmIdx] = MathHelper.lerp(gw, rotZ[r.leftUpperArmIdx], 0.18F);
                    }
                    if (r.rightUpperArmIdx >= 0) {
                        rotX[r.rightUpperArmIdx] = MathHelper.lerp(gw, rotX[r.rightUpperArmIdx], 0.44F);
                        rotY[r.rightUpperArmIdx] = MathHelper.lerp(gw, rotY[r.rightUpperArmIdx], 0.45F);
                        rotZ[r.rightUpperArmIdx] = MathHelper.lerp(gw, rotZ[r.rightUpperArmIdx], -0.18F);
                    }
                    if (r.leftForearmIdx >= 0) rotX[r.leftForearmIdx] = MathHelper.lerp(gw, rotX[r.leftForearmIdx], -1.05F);
                    if (r.rightForearmIdx >= 0) rotX[r.rightForearmIdx] = MathHelper.lerp(gw, rotX[r.rightForearmIdx], -1.05F);
                } else if (g == YukiPhysics.GESTURE_STRETCH) {
                    if (r.spineIdx >= 0) rotX[r.spineIdx] -= 0.14F * gw;
                    if (r.headIdx >= 0) rotX[r.headIdx] -= 0.12F * gw;
                    if (r.leftUpperArmIdx >= 0) {
                        rotX[r.leftUpperArmIdx] = MathHelper.lerp(gw, rotX[r.leftUpperArmIdx], -2.55F);
                        rotZ[r.leftUpperArmIdx] = MathHelper.lerp(gw, rotZ[r.leftUpperArmIdx], 0.30F);
                    }
                    if (r.rightUpperArmIdx >= 0) {
                        rotX[r.rightUpperArmIdx] = MathHelper.lerp(gw, rotX[r.rightUpperArmIdx], -2.55F);
                        rotZ[r.rightUpperArmIdx] = MathHelper.lerp(gw, rotZ[r.rightUpperArmIdx], -0.30F);
                    }
                    if (r.leftForearmIdx >= 0) rotX[r.leftForearmIdx] = MathHelper.lerp(gw, rotX[r.leftForearmIdx], -0.22F);
                    if (r.rightForearmIdx >= 0) rotX[r.rightForearmIdx] = MathHelper.lerp(gw, rotX[r.rightForearmIdx], -0.22F);
                } else if (g == YukiPhysics.GESTURE_LOOK_AROUND) {
                    float scanY = MathHelper.sin(gt * 1.45F) * 0.48F * gw;
                    if (r.spineIdx >= 0) rotY[r.spineIdx] += scanY * 0.35F;
                    if (r.headIdx >= 0) {
                        rotY[r.headIdx] += scanY * 0.65F;
                        rotZ[r.headIdx] += MathHelper.sin(gt * 1.1F) * 0.08F * gw;
                    }
                } else if (g == YukiPhysics.GESTURE_SHY_GLANCE) {
                    if (r.headIdx >= 0) {
                        rotZ[r.headIdx] -= 0.14F * gw;
                        rotX[r.headIdx] += 0.08F * gw;
                        rotY[r.headIdx] += 0.16F * gw;
                    }
                    if (r.rightUpperArmIdx >= 0) {
                        rotX[r.rightUpperArmIdx] = MathHelper.lerp(gw, rotX[r.rightUpperArmIdx], -0.78F);
                        rotZ[r.rightUpperArmIdx] = MathHelper.lerp(gw, rotZ[r.rightUpperArmIdx], -0.14F);
                    }
                    if (r.rightForearmIdx >= 0) rotX[r.rightForearmIdx] = MathHelper.lerp(gw, rotX[r.rightForearmIdx], -1.25F);
                }
            }
        }

        // Cute greeting wave when spawned near a player or approached after a long pause
        if (greetTicks > 0 && this.handSwingProgress <= 0.0F) {
            float u = 1.0F - (float) greetTicks / 42.0F;
            float fade = MathHelper.clamp(u / 0.18F, 0.0F, 1.0F) * MathHelper.clamp((1.0F - u) / 0.22F, 0.0F, 1.0F);
            float waveOsc = MathHelper.sin(animationProgress * 0.58F);
            if (r.headIdx >= 0) rotZ[r.headIdx] -= 0.12F * fade;
            if (r.rightUpperArmIdx >= 0) {
                rotX[r.rightUpperArmIdx] = MathHelper.lerp(fade, rotX[r.rightUpperArmIdx], -2.35F);
                rotZ[r.rightUpperArmIdx] = MathHelper.lerp(fade, rotZ[r.rightUpperArmIdx], -0.45F + waveOsc * 0.16F);
            }
            if (r.rightForearmIdx >= 0) {
                rotX[r.rightForearmIdx] = MathHelper.lerp(fade, rotX[r.rightForearmIdx], -0.25F);
                rotZ[r.rightForearmIdx] = -waveOsc * 0.34F * fade;
            }
        }

        // Companion-to-companion conversation animation (nodding head + gentle alternating gestures)
        if (talkTicks > 0 && this.handSwingProgress <= 0.0F && hugTicks == 0 && greetTicks == 0) {
            float tTalk = animationProgress * 0.24F + entity.getId() * 1.3F;
            float fade = MathHelper.clamp((float) talkTicks / 16.0F, 0.0F, 1.0F);
            float nod = MathHelper.sin(tTalk * 1.6F) * 0.09F * fade;
            float tilt = MathHelper.sin(tTalk * 0.9F) * 0.11F * fade;
            float gestL = (0.5F + 0.5F * MathHelper.sin(tTalk * 1.15F)) * fade;
            float gestR = (0.5F + 0.5F * MathHelper.sin(tTalk * 1.15F + (float) Math.PI)) * fade;
            if (r.headIdx >= 0) {
                rotX[r.headIdx] += nod;
                rotZ[r.headIdx] += tilt;
            }
            if (r.spineIdx >= 0) {
                rotX[r.spineIdx] += 0.04F * fade;
                rotY[r.spineIdx] += MathHelper.sin(tTalk * 0.7F) * 0.07F * fade;
            }
            if (r.leftUpperArmIdx >= 0) {
                rotX[r.leftUpperArmIdx] = MathHelper.lerp(gestL * 0.65F, rotX[r.leftUpperArmIdx], -0.68F);
                rotZ[r.leftUpperArmIdx] = MathHelper.lerp(gestL * 0.5F, rotZ[r.leftUpperArmIdx], 0.20F);
            }
            if (r.leftForearmIdx >= 0) {
                rotX[r.leftForearmIdx] = MathHelper.lerp(gestL * 0.75F, rotX[r.leftForearmIdx], -0.92F + MathHelper.sin(tTalk * 2.2F) * 0.12F);
            }
            if (r.rightUpperArmIdx >= 0) {
                rotX[r.rightUpperArmIdx] = MathHelper.lerp(gestR * 0.65F, rotX[r.rightUpperArmIdx], -0.68F);
                rotZ[r.rightUpperArmIdx] = MathHelper.lerp(gestR * 0.5F, rotZ[r.rightUpperArmIdx], -0.20F);
            }
            if (r.rightForearmIdx >= 0) {
                rotX[r.rightForearmIdx] = MathHelper.lerp(gestR * 0.75F, rotX[r.rightForearmIdx], -0.92F + MathHelper.sin(tTalk * 2.2F + 1.5F) * 0.12F);
            }
        }

        // Item inspection animation (looks down closely at held tool or picked-up item!)
        if (inspectTicks > 0 && this.handSwingProgress <= 0.0F && hugTicks == 0) {
            float u = 1.0F - (float) inspectTicks / 45.0F;
            float fade = MathHelper.clamp(u / 0.16F, 0.0F, 1.0F) * MathHelper.clamp((1.0F - u) / 0.22F, 0.0F, 1.0F);
            boolean useLeft = entity.getInspectStack() != null && !entity.getInspectStack().isEmpty();
            if (r.headIdx >= 0) {
                rotX[r.headIdx] = MathHelper.lerp(fade, rotX[r.headIdx], 0.34F);
                rotY[r.headIdx] += (useLeft ? 0.20F : -0.20F) * fade;
                rotZ[r.headIdx] += (useLeft ? 0.10F : -0.10F) * fade;
            }
            if (useLeft) {
                if (r.leftUpperArmIdx >= 0) {
                    rotX[r.leftUpperArmIdx] = MathHelper.lerp(fade, rotX[r.leftUpperArmIdx], -0.92F);
                    rotY[r.leftUpperArmIdx] = MathHelper.lerp(fade, rotY[r.leftUpperArmIdx], -0.26F);
                    rotZ[r.leftUpperArmIdx] = MathHelper.lerp(fade, rotZ[r.leftUpperArmIdx], 0.04F);
                }
                if (r.leftForearmIdx >= 0) {
                    rotX[r.leftForearmIdx] = MathHelper.lerp(fade, rotX[r.leftForearmIdx], -1.05F + MathHelper.sin(u * 12.0F) * 0.08F);
                }
            } else {
                if (r.rightUpperArmIdx >= 0) {
                    rotX[r.rightUpperArmIdx] = MathHelper.lerp(fade, rotX[r.rightUpperArmIdx], -0.92F);
                    rotY[r.rightUpperArmIdx] = MathHelper.lerp(fade, rotY[r.rightUpperArmIdx], 0.26F);
                    rotZ[r.rightUpperArmIdx] = MathHelper.lerp(fade, rotZ[r.rightUpperArmIdx], -0.04F);
                }
                if (r.rightForearmIdx >= 0) {
                    rotX[r.rightForearmIdx] = MathHelper.lerp(fade, rotX[r.rightForearmIdx], -1.05F + MathHelper.sin(u * 12.0F) * 0.08F);
                }
            }
        }

        phys.spankRearKick = 0.0F;
        phys.skirtSideLift = 0.0F;

        // Warm slow looping hug animation (runs until player presses Shift)
        if ((hugTicks > 0 || interactMode == YukiEntity.INTERACT_HUG) && this.handSwingProgress <= 0.0F) {
            float t = (float) Math.max(1, interactMode == YukiEntity.INTERACT_HUG ? interactTicks : hugTicks);
            float ramp = MathHelper.clamp(t / 18.0F, 0.0F, 1.0F);
            float hugSway = MathHelper.sin(animationProgress * 0.06F);
            float hugWave = 0.5F + 0.5F * MathHelper.sin(animationProgress * 0.095F);
            float sqHold = (float) Math.pow(hugWave, 1.35D);
            float hugSigh = MathHelper.sin(animationProgress * 0.095F - 0.8F);
            float altL = 0.5F + 0.5F * MathHelper.sin(animationProgress * 0.095F - 0.35F);
            float altR = 0.5F + 0.5F * MathHelper.sin(animationProgress * 0.095F + 0.35F);
            if (r.pelvisIdx >= 0) {
                posY[r.pelvisIdx] -= sqHold * 0.008F * ramp;
                rotZ[r.pelvisIdx] += hugSway * 0.014F * ramp;
            }
            if (r.spineIdx >= 0) {
                rotX[r.spineIdx] = MathHelper.lerp(ramp, rotX[r.spineIdx], 0.14F + sqHold * 0.036F);
                rotY[r.spineIdx] += hugSway * 0.024F * ramp;
                rotZ[r.spineIdx] += hugSway * 0.028F * ramp;
            }
            if (r.chestIdx >= 0) {
                rotX[r.chestIdx] += hugSigh * 0.022F * ramp;
            }
            if (r.headIdx >= 0) {
                rotX[r.headIdx] = MathHelper.lerp(ramp, rotX[r.headIdx], 0.08F + sqHold * 0.042F);
                rotY[r.headIdx] = MathHelper.lerp(ramp, rotY[r.headIdx], 0.44F + hugSway * 0.04F);
                rotZ[r.headIdx] = MathHelper.lerp(ramp, rotZ[r.headIdx], -0.22F - hugSway * 0.032F - sqHold * 0.03F);
            }
            // Yuki's arms wrap HIGHER around the player's shoulders (zero clip with player's waist-hugging arms)
            if (r.leftUpperArmIdx >= 0) {
                rotX[r.leftUpperArmIdx] = MathHelper.lerp(ramp, rotX[r.leftUpperArmIdx], -1.52F - altL * 0.045F);
                rotY[r.leftUpperArmIdx] = MathHelper.lerp(ramp, rotY[r.leftUpperArmIdx], -0.10F - altL * 0.032F);
                rotZ[r.leftUpperArmIdx] = MathHelper.lerp(ramp, rotZ[r.leftUpperArmIdx], 0.36F);
            }
            if (r.rightUpperArmIdx >= 0) {
                rotX[r.rightUpperArmIdx] = MathHelper.lerp(ramp, rotX[r.rightUpperArmIdx], -1.52F - altR * 0.045F);
                rotY[r.rightUpperArmIdx] = MathHelper.lerp(ramp, rotY[r.rightUpperArmIdx], 0.10F + altR * 0.032F);
                rotZ[r.rightUpperArmIdx] = MathHelper.lerp(ramp, rotZ[r.rightUpperArmIdx], -0.36F);
            }
            if (r.leftForearmIdx >= 0) {
                rotX[r.leftForearmIdx] = MathHelper.lerp(ramp, rotX[r.leftForearmIdx], -0.56F - altL * 0.055F);
                rotZ[r.leftForearmIdx] = MathHelper.lerp(ramp, rotZ[r.leftForearmIdx], -0.20F);
            }
            if (r.rightForearmIdx >= 0) {
                rotX[r.rightForearmIdx] = MathHelper.lerp(ramp, rotX[r.rightForearmIdx], -0.56F - altR * 0.055F);
                rotZ[r.rightForearmIdx] = MathHelper.lerp(ramp, rotZ[r.rightForearmIdx], 0.20F);
            }
            if (r.leftShinIdx >= 0) rotX[r.leftShinIdx] = MathHelper.lerp(ramp, rotX[r.leftShinIdx], sqHold * 0.035F);
            if (r.rightShinIdx >= 0) rotX[r.rightShinIdx] = MathHelper.lerp(ramp, rotX[r.rightShinIdx], sqHold * 0.035F);
        }

        // Blissful looping headpat reaction tracking the player's sweeping palm with soft knee bob
        if (interactMode == YukiEntity.INTERACT_HEADPAT && interactTicks > 0 && this.handSwingProgress <= 0.0F) {
            float ramp = MathHelper.clamp((float) interactTicks / 16.0F, 0.0F, 1.0F);
            float patOsc = MathHelper.sin(animationProgress * 0.20F);
            float patSweep = MathHelper.sin(animationProgress * 0.10F);
            float bliss = 0.5F + 0.5F * MathHelper.sin(animationProgress * 0.068F);
            if (r.pelvisIdx >= 0) {
                posY[r.pelvisIdx] -= Math.abs(patOsc) * 0.008F * ramp;
                rotY[r.pelvisIdx] += patSweep * 0.02F * ramp;
                rotZ[r.pelvisIdx] += patSweep * 0.015F * ramp;
            }
            if (r.spineIdx >= 0) {
                rotX[r.spineIdx] = MathHelper.lerp(ramp, rotX[r.spineIdx], 0.14F + patOsc * 0.02F);
                rotY[r.spineIdx] += patSweep * 0.03F * ramp;
                rotZ[r.spineIdx] += patSweep * 0.018F * ramp;
            }
            if (r.chestIdx >= 0) rotX[r.chestIdx] += bliss * 0.018F * ramp;
            if (r.headIdx >= 0) {
                rotX[r.headIdx] = MathHelper.lerp(ramp, rotX[r.headIdx], 0.15F + patOsc * 0.048F);
                rotY[r.headIdx] = MathHelper.lerp(ramp, rotY[r.headIdx], patSweep * 0.065F);
                rotZ[r.headIdx] = MathHelper.lerp(ramp, rotZ[r.headIdx], 0.04F + 0.10F * patSweep);
            }
            if (r.leftUpperArmIdx >= 0) {
                rotX[r.leftUpperArmIdx] = MathHelper.lerp(ramp, rotX[r.leftUpperArmIdx], -0.22F - bliss * 0.04F);
                rotZ[r.leftUpperArmIdx] = MathHelper.lerp(ramp, rotZ[r.leftUpperArmIdx], 0.14F);
            }
            if (r.rightUpperArmIdx >= 0) {
                rotX[r.rightUpperArmIdx] = MathHelper.lerp(ramp, rotX[r.rightUpperArmIdx], -0.22F - bliss * 0.04F);
                rotZ[r.rightUpperArmIdx] = MathHelper.lerp(ramp, rotZ[r.rightUpperArmIdx], -0.14F);
            }
            if (r.leftForearmIdx >= 0) rotX[r.leftForearmIdx] = MathHelper.lerp(ramp, rotX[r.leftForearmIdx], -0.60F - bliss * 0.06F);
            if (r.rightForearmIdx >= 0) rotX[r.rightForearmIdx] = MathHelper.lerp(ramp, rotX[r.rightForearmIdx], -0.60F - bliss * 0.06F);
            float kb = Math.max(0.0F, patOsc) * 0.04F;
            if (r.leftShinIdx >= 0) rotX[r.leftShinIdx] = MathHelper.lerp(ramp, rotX[r.leftShinIdx], kb);
            if (r.rightShinIdx >= 0) rotX[r.rightShinIdx] = MathHelper.lerp(ramp, rotX[r.rightShinIdx], kb);
        }

        // Doki-doki looping spank reaction (36-tick cycle: sharp shoulder jolt, knee dip, hip kick,
        // trembling flustered breath, skirt rear flare impulse, over-shoulder glance, hand near mouth, blushing!)
        if (interactMode == YukiEntity.INTERACT_SPANK && interactTicks > 0 && this.handSwingProgress <= 0.0F) {
            float u = (float) ((interactTicks - 1) % 36) / 36.0F;
            float ramp = MathHelper.clamp((float) interactTicks / 10.0F, 0.0F, 1.0F);
            float impactSpike = (u >= 0.29F && u < 0.56F)
                    ? MathHelper.sin(((u - 0.29F) / 0.27F) * (float) Math.PI)
                    : 0.0F;
            float react = u >= 0.29F ? MathHelper.clamp((u - 0.29F) / 0.08F, 0.0F, 1.0F) * MathHelper.clamp((1.0F - u) / 0.36F, 0.0F, 1.0F) : 0.0F;
            float shiverDecay = u >= 0.30F ? (float) Math.exp(-(u - 0.30F) * 5.2F) : 0.0F;
            float shiver = MathHelper.sin(animationProgress * 1.4F) * shiverDecay;
            float hipKick = impactSpike * 0.095F + MathHelper.sin(u * (float) Math.PI * 2.0F) * react * 0.025F;
            float kneeDip = impactSpike * 0.14F + react * 0.04F;
            float glanceBack = 1.0F - impactSpike * 0.16F;
            float lean = 0.28F;
            if (u >= 0.30F && u < 0.44F) {
                phys.spankRearKick = MathHelper.sin(((u - 0.30F) / 0.14F) * (float) Math.PI) * 0.16F;
            }
            if (r.pelvisIdx >= 0) {
                posY[r.pelvisIdx] += impactSpike * 0.032F - kneeDip * 0.045F + (isHana ? 0.036F : 0.0F);
                posZ[r.pelvisIdx] -= impactSpike * 0.024F;
                rotX[r.pelvisIdx] = MathHelper.lerp(ramp, rotX[r.pelvisIdx], lean * 0.28F + impactSpike * 0.085F);
                rotY[r.pelvisIdx] += hipKick * 0.55F * ramp;
                rotZ[r.pelvisIdx] += hipKick * 0.65F * ramp;
            }
            if (r.spineIdx >= 0) {
                rotX[r.spineIdx] = MathHelper.lerp(ramp, rotX[r.spineIdx], lean * 0.72F + react * 0.095F + shiver * 0.012F);
                rotY[r.spineIdx] = MathHelper.lerp(ramp, rotY[r.spineIdx], -0.28F - impactSpike * 0.09F);
                rotZ[r.spineIdx] = MathHelper.lerp(ramp, rotZ[r.spineIdx], -hipKick * 0.42F);
            }
            if (r.chestIdx >= 0) {
                rotX[r.chestIdx] += (impactSpike * 0.05F + MathHelper.sin(animationProgress * 0.24F) * 0.018F * (0.4F + 0.6F * react)) * ramp;
            }
            if (r.headIdx >= 0) {
                // Looking clearly back over her right shoulder directly at the player
                rotX[r.headIdx] = MathHelper.lerp(ramp, rotX[r.headIdx], 0.02F - lean * 0.45F - react * 0.04F + impactSpike * 0.11F);
                rotY[r.headIdx] = MathHelper.lerp(ramp, rotY[r.headIdx], -1.24F * glanceBack);
                rotZ[r.headIdx] = MathHelper.lerp(ramp, rotZ[r.headIdx], -0.08F - impactSpike * 0.075F + shiver * 0.014F);
            }
            // Right hand hovered delicately right in front of her mouth/chin (eyes stay clearly visible)
            if (r.rightShoulderIdx >= 0) {
                rotX[r.rightShoulderIdx] = MathHelper.lerp(ramp, rotX[r.rightShoulderIdx], -impactSpike * 0.08F);
                rotZ[r.rightShoulderIdx] = MathHelper.lerp(ramp, rotZ[r.rightShoulderIdx], -impactSpike * 0.05F);
            }
            if (r.rightUpperArmIdx >= 0) {
                rotX[r.rightUpperArmIdx] = MathHelper.lerp(ramp, rotX[r.rightUpperArmIdx], -1.18F - lean * 0.35F - react * 0.06F - impactSpike * 0.08F);
                rotY[r.rightUpperArmIdx] = MathHelper.lerp(ramp, rotY[r.rightUpperArmIdx], 0.28F);
                rotZ[r.rightUpperArmIdx] = MathHelper.lerp(ramp, rotZ[r.rightUpperArmIdx], -0.06F);
            }
            if (r.rightForearmIdx >= 0) {
                rotX[r.rightForearmIdx] = MathHelper.lerp(ramp, rotX[r.rightForearmIdx], -1.56F - impactSpike * 0.06F);
                rotZ[r.rightForearmIdx] = MathHelper.lerp(ramp, rotZ[r.rightForearmIdx], 0.24F);
            }
            // Left arm catches softly outward on startled recoil
            if (r.leftShoulderIdx >= 0) rotX[r.leftShoulderIdx] = MathHelper.lerp(ramp, rotX[r.leftShoulderIdx], -impactSpike * 0.06F);
            if (r.leftUpperArmIdx >= 0) {
                rotX[r.leftUpperArmIdx] = MathHelper.lerp(ramp, rotX[r.leftUpperArmIdx], -0.14F - react * 0.08F - impactSpike * 0.18F);
                rotZ[r.leftUpperArmIdx] = MathHelper.lerp(ramp, rotZ[r.leftUpperArmIdx], 0.16F + impactSpike * 0.14F);
            }
            if (r.leftForearmIdx >= 0) rotX[r.leftForearmIdx] = MathHelper.lerp(ramp, rotX[r.leftForearmIdx], -0.42F - impactSpike * 0.26F);
            if (r.leftThighIdx >= 0) rotX[r.leftThighIdx] = MathHelper.lerp(ramp, rotX[r.leftThighIdx], -lean * 0.28F - kneeDip * 0.45F);
            if (r.rightThighIdx >= 0) rotX[r.rightThighIdx] = MathHelper.lerp(ramp, rotX[r.rightThighIdx], -lean * 0.28F - kneeDip * 0.45F);
            if (r.leftShinIdx >= 0) rotX[r.leftShinIdx] = MathHelper.lerp(ramp, rotX[r.leftShinIdx], kneeDip);
            if (r.rightShinIdx >= 0) rotX[r.rightShinIdx] = MathHelper.lerp(ramp, rotX[r.rightShinIdx], kneeDip);
            if (isHana) {
                // Hana stands up on her tiptoes during spank
                if (r.leftFootIdx >= 0) rotX[r.leftFootIdx] = MathHelper.lerp(ramp, rotX[r.leftFootIdx], 0.62F);
                if (r.rightFootIdx >= 0) rotX[r.rightFootIdx] = MathHelper.lerp(ramp, rotX[r.rightFootIdx], 0.62F);
            }
        }

        // Planted, symmetrical, upright blushing pose ("Жмякать" — no laughing, no bouncing, no turning!)
        // Dual-phase doki-doki breath catch + subtle shy shoulder micro-tension + irregular chest glance!
        if (interactMode == YukiEntity.INTERACT_SQUEEZE && interactTicks > 0 && this.handSwingProgress <= 0.0F) {
            float sqWave = 0.5F + 0.5F * MathHelper.sin(animationProgress * 0.095F);
            float sqU = MathHelper.clamp((sqWave - 0.18F) / 0.64F, 0.0F, 1.0F);
            float pressHold = sqU * sqU * (3.0F - 2.0F * sqU);
            float breathCatch = MathHelper.sin(animationProgress * 0.095F - 0.3F) * 0.012F + pressHold * 0.022F;
            float microShiver = MathHelper.sin(animationProgress * 1.1F) * pressHold * 0.004F;
            if (r.pelvisIdx >= 0) {
                posX[r.pelvisIdx] = 0.0F;
                posY[r.pelvisIdx] = r.nodes[r.pelvisIdx].py + (isHana ? 0.036F : 0.0F);
                posZ[r.pelvisIdx] = r.nodes[r.pelvisIdx].pz;
                rotX[r.pelvisIdx] = 0.0F;
                rotY[r.pelvisIdx] = 0.0F;
                rotZ[r.pelvisIdx] = 0.0F;
            }
            if (r.spineIdx >= 0) {
                rotX[r.spineIdx] = 0.0F;
                rotY[r.spineIdx] = 0.0F;
                rotZ[r.spineIdx] = 0.0F;
            }
            if (r.chestIdx >= 0) {
                rotX[r.chestIdx] = breathCatch + microShiver;
            }
            if (r.neckIdx >= 0) {
                rotX[r.neckIdx] = phys.chestGlanceWeight * 0.07F + pressHold * 0.015F;
                rotY[r.neckIdx] = 0.0F;
                rotZ[r.neckIdx] = 0.0F;
            }
            if (r.headIdx >= 0) {
                rotX[r.headIdx] = 0.06F + phys.chestGlanceWeight * 0.30F + pressHold * 0.028F;
                rotY[r.headIdx] = 0.0F;
                rotZ[r.headIdx] = 0.0F;
            }
            if (r.leftShoulderIdx >= 0) {
                rotX[r.leftShoulderIdx] = 0.0F;
                rotY[r.leftShoulderIdx] = 0.0F;
                rotZ[r.leftShoulderIdx] = pressHold * 0.032F + microShiver;
            }
            if (r.rightShoulderIdx >= 0) {
                rotX[r.rightShoulderIdx] = 0.0F;
                rotY[r.rightShoulderIdx] = 0.0F;
                rotZ[r.rightShoulderIdx] = -pressHold * 0.032F - microShiver;
            }
            if (r.leftUpperArmIdx >= 0) {
                rotX[r.leftUpperArmIdx] = -0.08F - pressHold * 0.035F;
                rotY[r.leftUpperArmIdx] = 0.0F;
                rotZ[r.leftUpperArmIdx] = 0.12F - pressHold * 0.022F;
            }
            if (r.rightUpperArmIdx >= 0) {
                rotX[r.rightUpperArmIdx] = -0.08F - pressHold * 0.035F;
                rotY[r.rightUpperArmIdx] = 0.0F;
                rotZ[r.rightUpperArmIdx] = -0.12F + pressHold * 0.022F;
            }
            if (r.leftForearmIdx >= 0) {
                rotX[r.leftForearmIdx] = -0.22F - pressHold * 0.11F;
                rotY[r.leftForearmIdx] = 0.0F;
                rotZ[r.leftForearmIdx] = 0.0F;
            }
            if (r.rightForearmIdx >= 0) {
                rotX[r.rightForearmIdx] = -0.22F - pressHold * 0.11F;
                rotY[r.rightForearmIdx] = 0.0F;
                rotZ[r.rightForearmIdx] = 0.0F;
            }
            if (r.leftThighIdx >= 0) { rotX[r.leftThighIdx] = 0.0F; rotY[r.leftThighIdx] = 0.0F; rotZ[r.leftThighIdx] = 0.0F; }
            if (r.rightThighIdx >= 0) { rotX[r.rightThighIdx] = 0.0F; rotY[r.rightThighIdx] = 0.0F; rotZ[r.rightThighIdx] = 0.0F; }
            if (r.leftShinIdx >= 0) rotX[r.leftShinIdx] = 0.0F;
            if (r.rightShinIdx >= 0) rotX[r.rightShinIdx] = 0.0F;
            if (isHana) {
                // Hana stands up on her tiptoes during squeeze
                if (r.leftFootIdx >= 0) rotX[r.leftFootIdx] = 0.62F;
                if (r.rightFootIdx >= 0) rotX[r.rightFootIdx] = 0.62F;
            }
        }

        // Romantic kneeling bare-thigh caress: Thigh Stroke ("По бедру")
        // Player kneels before her, gently stroking UP along her bare outer left thigh right below the skirt hem;
        // Yuki stands in a graceful shy contrapposto with her left leg stepped forward, right hand toward his shoulder,
        // left hand delicately gathering the side of her pleated skirt, breath catching softly near the hem!
        if (interactMode == YukiEntity.INTERACT_THIGH_STROKE && interactTicks > 0 && this.handSwingProgress <= 0.0F) {
            float ramp = MathHelper.clamp((float) interactTicks / 14.0F, 0.0F, 1.0F);
            float u = ((float) ((interactTicks - 1) % 64)) / 64.0F;
            float stroke = u < 0.42F
                    ? 0.5F - 0.5F * MathHelper.cos((u / 0.42F) * (float) Math.PI)
                    : u < 0.62F
                        ? 0.96F + 0.04F * MathHelper.sin(((u - 0.42F) / 0.20F) * (float) Math.PI * 2.0F)
                        : u < 0.94F
                            ? 0.5F + 0.5F * MathHelper.cos(((u - 0.62F) / 0.32F) * (float) Math.PI)
                            : 0.0F;
            float nhRaw = MathHelper.clamp((stroke - 0.55F) / 0.45F, 0.0F, 1.0F);
            float nearHem = nhRaw * nhRaw * (3.0F - 2.0F * nhRaw);
            phys.skirtSideLift = nearHem * 0.065F;
            float tSec = animationProgress / 20.0F;
            float swayS = MathHelper.sin(tSec * 1.15F);
            float shiver = MathHelper.sin(tSec * 25.0F) * nearHem * 0.007F;
            float breathCatch = MathHelper.sin(tSec * 2.05F) * 0.015F + nearHem * 0.032F;
            float girlLean = 0.08F;

            if (r.pelvisIdx >= 0) {
                posX[r.pelvisIdx] = MathHelper.lerp(ramp, posX[r.pelvisIdx], 0.012F + swayS * 0.008F);
                posY[r.pelvisIdx] = (isHana ? 0.980F + 0.036F : 0.980F) - nearHem * 0.012F;
                posZ[r.pelvisIdx] = MathHelper.lerp(ramp, posZ[r.pelvisIdx], -nearHem * 0.008F);
                rotX[r.pelvisIdx] = MathHelper.lerp(ramp, rotX[r.pelvisIdx], 0.03F + nearHem * 0.02F);
                rotY[r.pelvisIdx] = MathHelper.lerp(ramp, rotY[r.pelvisIdx], 0.06F + swayS * 0.022F);
                rotZ[r.pelvisIdx] = MathHelper.lerp(ramp, rotZ[r.pelvisIdx], -0.04F + swayS * 0.018F);
            }
            if (r.spineIdx >= 0) {
                rotX[r.spineIdx] = MathHelper.lerp(ramp, rotX[r.spineIdx], girlLean + nearHem * 0.045F + shiver * 0.5F);
                rotY[r.spineIdx] = MathHelper.lerp(ramp, rotY[r.spineIdx], -0.04F - swayS * 0.018F);
                rotZ[r.spineIdx] = MathHelper.lerp(ramp, rotZ[r.spineIdx], 0.035F - swayS * 0.014F);
            }
            if (r.chestIdx >= 0) {
                rotX[r.chestIdx] = MathHelper.lerp(ramp, rotX[r.chestIdx], breathCatch + shiver);
            }
            if (r.neckIdx >= 0) {
                rotX[r.neckIdx] = MathHelper.lerp(ramp, rotX[r.neckIdx], 0.06F + nearHem * 0.03F);
            }
            if (r.headIdx >= 0) {
                rotX[r.headIdx] = MathHelper.lerp(ramp, rotX[r.headIdx], 0.28F + nearHem * 0.045F);
                rotY[r.headIdx] = MathHelper.lerp(ramp, rotY[r.headIdx], -0.04F + swayS * 0.028F);
                rotZ[r.headIdx] = MathHelper.lerp(ramp, rotZ[r.headIdx], -0.08F - swayS * 0.02F + shiver * 1.2F);
            }
            if (r.rightShoulderIdx >= 0) {
                rotX[r.rightShoulderIdx] = MathHelper.lerp(ramp, rotX[r.rightShoulderIdx], -0.02F - nearHem * 0.02F);
                rotZ[r.rightShoulderIdx] = MathHelper.lerp(ramp, rotZ[r.rightShoulderIdx], -0.02F * nearHem - shiver);
            }
            if (r.rightUpperArmIdx >= 0) {
                rotX[r.rightUpperArmIdx] = MathHelper.lerp(ramp, rotX[r.rightUpperArmIdx], -0.78F - nearHem * 0.05F);
                rotY[r.rightUpperArmIdx] = MathHelper.lerp(ramp, rotY[r.rightUpperArmIdx], 0.14F + nearHem * 0.03F);
                rotZ[r.rightUpperArmIdx] = MathHelper.lerp(ramp, rotZ[r.rightUpperArmIdx], -0.10F);
            }
            if (r.rightForearmIdx >= 0) {
                rotX[r.rightForearmIdx] = MathHelper.lerp(ramp, rotX[r.rightForearmIdx], -0.62F - nearHem * 0.06F);
                rotZ[r.rightForearmIdx] = MathHelper.lerp(ramp, rotZ[r.rightForearmIdx], 0.16F);
            }
            if (r.rightHandIdx >= 0) {
                rotX[r.rightHandIdx] = MathHelper.lerp(ramp, rotX[r.rightHandIdx], 0.14F);
            }
            if (r.leftShoulderIdx >= 0) {
                rotX[r.leftShoulderIdx] = MathHelper.lerp(ramp, rotX[r.leftShoulderIdx], 0.01F * nearHem);
                rotZ[r.leftShoulderIdx] = MathHelper.lerp(ramp, rotZ[r.leftShoulderIdx], 0.025F * nearHem + shiver);
            }
            if (r.leftUpperArmIdx >= 0) {
                rotX[r.leftUpperArmIdx] = MathHelper.lerp(ramp, rotX[r.leftUpperArmIdx], -0.18F - nearHem * 0.04F);
                rotY[r.leftUpperArmIdx] = MathHelper.lerp(ramp, rotY[r.leftUpperArmIdx], -0.22F);
                rotZ[r.leftUpperArmIdx] = MathHelper.lerp(ramp, rotZ[r.leftUpperArmIdx], 0.38F + nearHem * 0.04F);
            }
            if (r.leftForearmIdx >= 0) {
                rotX[r.leftForearmIdx] = MathHelper.lerp(ramp, rotX[r.leftForearmIdx], -0.58F - nearHem * 0.08F);
                rotZ[r.leftForearmIdx] = MathHelper.lerp(ramp, rotZ[r.leftForearmIdx], -0.24F);
            }
            if (r.leftHandIdx >= 0) {
                rotX[r.leftHandIdx] = MathHelper.lerp(ramp, rotX[r.leftHandIdx], 0.16F);
            }
            if (r.leftThighIdx >= 0) {
                rotX[r.leftThighIdx] = MathHelper.lerp(ramp, rotX[r.leftThighIdx], -0.20F - nearHem * 0.02F);
                rotY[r.leftThighIdx] = MathHelper.lerp(ramp, rotY[r.leftThighIdx], 0.04F);
                rotZ[r.leftThighIdx] = MathHelper.lerp(ramp, rotZ[r.leftThighIdx], 0.03F);
            }
            if (r.rightThighIdx >= 0) {
                rotX[r.rightThighIdx] = MathHelper.lerp(ramp, rotX[r.rightThighIdx], 0.06F);
                rotY[r.rightThighIdx] = MathHelper.lerp(ramp, rotY[r.rightThighIdx], -0.04F);
                rotZ[r.rightThighIdx] = MathHelper.lerp(ramp, rotZ[r.rightThighIdx], -0.03F);
            }
            if (r.leftShinIdx >= 0) rotX[r.leftShinIdx] = MathHelper.lerp(ramp, rotX[r.leftShinIdx], 0.22F + nearHem * 0.04F);
            if (r.rightShinIdx >= 0) rotX[r.rightShinIdx] = MathHelper.lerp(ramp, rotX[r.rightShinIdx], 0.04F);
            if (isHana) {
                // Hana rises gracefully onto her tiptoes during thigh caress
                if (r.leftFootIdx >= 0) rotX[r.leftFootIdx] = MathHelper.lerp(ramp, rotX[r.leftFootIdx], 0.62F);
                if (r.rightFootIdx >= 0) rotX[r.rightFootIdx] = MathHelper.lerp(ramp, rotX[r.rightFootIdx], 0.62F);
            }
        }

        // Attack swing animation
        if (this.handSwingProgress > 0.0F) {
            float swing = this.handSwingProgress;
            float arc = MathHelper.sin(MathHelper.sqrt(swing) * ((float) Math.PI * 2.0F));
            if (r.spineIdx >= 0) rotY[r.spineIdx] -= arc * 0.28F;
            if (r.rightUpperArmIdx >= 0) {
                rotX[r.rightUpperArmIdx] = -1.10F - MathHelper.sin(swing * (float) Math.PI) * 1.15F;
                rotY[r.rightUpperArmIdx] = 0.22F - arc * 0.38F;
            }
            if (r.rightForearmIdx >= 0) rotX[r.rightForearmIdx] = -0.35F;
            if (r.leftUpperArmIdx >= 0) rotX[r.leftUpperArmIdx] = -0.25F + arc * 0.16F;
        }
        } // end non-bed pose block

        // Step per-entity hair & dynamic pleated skirt cloth physics
        float pelvisWorldY = r.pelvisIdx >= 0 ? posY[r.pelvisIdx] : 0.985F;
        float skirtLocalY = r.skirtAssemblyIdx >= 0 ? posY[r.skirtAssemblyIdx] : 0.007F;
        float spineRx = r.spineIdx >= 0 ? rotX[r.spineIdx] : 0.0F;
        float lThighRx = r.leftThighIdx >= 0 ? rotX[r.leftThighIdx] : 0.0F;
        float rThighRx = r.rightThighIdx >= 0 ? rotX[r.rightThighIdx] : 0.0F;
        float lThighRy = r.leftThighIdx >= 0 ? rotY[r.leftThighIdx] : 0.0F;
        float rThighRy = r.rightThighIdx >= 0 ? rotY[r.rightThighIdx] : 0.0F;
        float lThighRz = r.leftThighIdx >= 0 ? rotZ[r.leftThighIdx] : 0.0F;
        float rThighRz = r.rightThighIdx >= 0 ? rotZ[r.rightThighIdx] : 0.0F;

        phys.step(r, animationProgress, headYawRad, headPitchRad, spineRx,
                lThighRx, rThighRx, lThighRy, rThighRy, lThighRz, rThighRz,
                bedMode > 0 ? 0.0F : speedFactor, pelvisWorldY, skirtLocalY, bedMode > 0);

        for (int i = 0; i < r.hairStrands.length; i++) {
            int nIdx = r.hairStrands[i].nodeIndex;
            if (nIdx >= 0 && nIdx < rotX.length) {
                rotX[nIdx] = phys.hairRx[i];
                rotZ[nIdx] = phys.hairRz[i];
            }
        }
        this.activePhysics = phys;
    }

    public void applyRootToThreeSpace(MatrixStack matrices) {
        matrices.translate(0.0F, 1.501F, 0.0F);
        matrices.scale(1.0F, -1.0F, -1.0F);
    }

    private void applyNodeTransform(MatrixStack matrices, int idx) {
        matrices.translate(posX[idx], posY[idx], posZ[idx]);
        float rx = rotX[idx];
        float ry = rotY[idx];
        float rz = rotZ[idx];
        if (idx == rig.pelvisIdx && activeBedMode > 0) {
            // ZYX Euler order: R_z(worldRoll) * R_y(yaw) * R_x(pitch) keeps head centered on pillow!
            if (rz != 0.0F) matrices.multiply(RotationAxis.POSITIVE_Z.rotation(rz));
            if (ry != 0.0F) matrices.multiply(RotationAxis.POSITIVE_Y.rotation(ry));
            if (rx != 0.0F) matrices.multiply(RotationAxis.POSITIVE_X.rotation(rx));
        } else {
            if (rx != 0.0F) matrices.multiply(RotationAxis.POSITIVE_X.rotation(rx));
            if (ry != 0.0F) matrices.multiply(RotationAxis.POSITIVE_Y.rotation(ry));
            if (rz != 0.0F) matrices.multiply(RotationAxis.POSITIVE_Z.rotation(rz));
        }
    }

    private void pushNodeChain(MatrixStack matrices, int targetIdx) {
        if (targetIdx < 0 || targetIdx >= rig.nodes.length) return;
        int depth = 0;
        int cur = targetIdx;
        while (cur >= 0) {
            depth++;
            cur = rig.nodes[cur].parentIndex;
        }
        int[] chain = new int[depth];
        cur = targetIdx;
        for (int i = depth - 1; i >= 0; i--) {
            chain[i] = cur;
            cur = rig.nodes[cur].parentIndex;
        }
        for (int idx : chain) {
            applyNodeTransform(matrices, idx);
        }
    }

    public void transformToHead(MatrixStack matrices) {
        YukiRigData r = getRigData();
        applyRootToThreeSpace(matrices);
        if (r.valid && r.headIdx >= 0) {
            pushNodeChain(matrices, r.headIdx);
        }
    }

    public void transformToNode(MatrixStack matrices, int targetIdx) {
        YukiRigData r = getRigData();
        applyRootToThreeSpace(matrices);
        if (r.valid && targetIdx >= 0 && targetIdx < r.nodes.length) {
            pushNodeChain(matrices, targetIdx);
        }
    }

    @Override
    public void setArmAngle(Arm arm, MatrixStack matrices) {
        YukiRigData r = getRigData();
        applyRootToThreeSpace(matrices);
        int handIdx = arm == Arm.LEFT ? r.leftHandIdx : r.rightHandIdx;
        if (r.valid && handIdx >= 0) {
            pushNodeChain(matrices, handIdx);
            // Place item hilt at measured sculpted palm center in Three.js hand space
            matrices.translate(arm == Arm.LEFT ? -0.005F : 0.005F, -0.042F, 0.003F);
        }
        // Restore vanilla BipedEntityModel arm axes (+Y down, -Z forward, +X character left)
        matrices.scale(1.0F, -1.0F, -1.0F);
        // Cancel HeldItemFeatureRenderer's post-setArmAngle offset:
        // R_x(-90) * R_y(180) * T((bl ? -1 : 1)/16, 0.125, -0.625) = T((bl ? +1 : -1)/16, +0.625, -0.125)
        matrices.translate(arm == Arm.LEFT ? -0.0625F : 0.0625F, -0.625F, 0.125F);
    }

    @Override
    public void render(MatrixStack matrices, VertexConsumer vertices, int light, int overlay,
                       float red, float green, float blue, float alpha) {
        YukiRigData r = getRigData();
        if (!r.valid) return;

        int alphaByte = Math.min(255, Math.max(0, (int) (alpha * 255.0F)));

        matrices.push();
        applyRootToThreeSpace(matrices);

        // Traverse articulated bone tree in topological order (parents always precede children)
        renderSubtree(0, matrices, vertices, light, overlay, red, green, blue, alphaByte);

        matrices.pop();
    }

    private void renderSubtree(int idx, MatrixStack matrices, VertexConsumer vertices,
                               int light, int overlay, float red, float green, float blue,
                               int alphaByte) {
        matrices.push();
        applyNodeTransform(matrices, idx);

        MatrixStack.Entry entry = matrices.peek();
        Matrix4f posMat = entry.getPositionMatrix();
        Matrix3f normMat = entry.getNormalMatrix();

        YukiRigData.RigNode node = rig.nodes[idx];
        for (int b = 0; b < node.buckets.length; b++) {
            YukiRigData.Bucket bucket = node.buckets[b];
            int pg = bucket.partGroupId;
            if (pg == YukiRigData.PART_SHIRT || pg == YukiRigData.PART_SLEEVES) {
                if (!showTop || topType != 1) continue;
            } else if (pg == YukiRigData.PART_ALT_SWEATER) {
                if (!showTop || topType != 2) continue;
            } else if (pg == YukiRigData.PART_ALT_HOODIE) {
                if (!showTop || topType != 3) continue;
            } else if (pg == YukiRigData.PART_ALT_CROP) {
                if (!showTop || topType != 4) continue;
            } else if (pg == YukiRigData.PART_ALT_CARDIGAN) {
                if (!showTop || topType != 5) continue;
            } else if (pg == YukiRigData.PART_ALT_DRESS_BODICE) {
                if (!showTop || topType != 6) continue;
            } else if (pg == YukiRigData.PART_ALT_DRESS_SKIRT) {
                if (!showTop || topType != 6 || previewHideSkirt) continue;
            } else if (pg == YukiRigData.PART_ALT_BLAZER) {
                if (!showTop || topType != 7) continue;
            } else if (pg == YukiRigData.PART_ALT_TANK) {
                if (!showTop || topType != 8) continue;
            } else if (pg == YukiRigData.PART_SKIRT) {
                if (!showSkirt || bottomType != 1) continue;
            } else if (pg == YukiRigData.PART_ALT_SHORTS) {
                if (!showSkirt || bottomType != 2) continue;
            } else if (pg == YukiRigData.PART_ALT_PANTS) {
                if (!showSkirt || bottomType != 3) continue;
            } else if (pg == YukiRigData.PART_ALT_LONG_SKIRT) {
                if (!showSkirt || bottomType != 4) continue;
            } else if (pg == YukiRigData.PART_ALT_WIDE_PANTS) {
                if (!showSkirt || bottomType != 5) continue;
            } else if (pg == YukiRigData.PART_STOCKINGS) {
                if (!showStockings) continue;
            } else if (pg == YukiRigData.PART_SHOES) {
                if (!showShoes) continue;
            } else if (pg == YukiRigData.PART_ACCESSORY) {
                if (!showAccessory) continue;
            }
            emitBucket(bucket, vertices, posMat, normMat, light, overlay, red, green, blue, alphaByte);
        }

        if (showSkirt && bottomType == 1 && idx == rig.skirtAssemblyIdx && activePhysics != null && rig.skirtRadialSegs > 0) {
            emitDynamicSkirt(vertices, posMat, normMat, light, overlay, red, green, blue, alphaByte);
        }

        for (int c = idx + 1; c < rig.nodes.length; c++) {
            if (rig.nodes[c].parentIndex == idx) {
                renderSubtree(c, matrices, vertices, light, overlay, red, green, blue, alphaByte);
            }
        }

        matrices.pop();
    }

    private int slotForPart(int partGroupId) {
        return switch (partGroupId) {
            case YukiRigData.PART_SHIRT, YukiRigData.PART_SLEEVES,
                    YukiRigData.PART_ALT_SWEATER, YukiRigData.PART_ALT_HOODIE,
                    YukiRigData.PART_ALT_CROP, YukiRigData.PART_ALT_CARDIGAN,
                    YukiRigData.PART_ALT_DRESS_BODICE, YukiRigData.PART_ALT_DRESS_SKIRT,
                    YukiRigData.PART_ALT_BLAZER, YukiRigData.PART_ALT_TANK -> 0;
            case YukiRigData.PART_BRA -> 1;
            case YukiRigData.PART_SKIRT, YukiRigData.PART_ALT_SHORTS,
                    YukiRigData.PART_ALT_PANTS, YukiRigData.PART_ALT_WIDE_PANTS,
                    YukiRigData.PART_ALT_LONG_SKIRT -> 2;
            case YukiRigData.PART_BRIEFS -> 3;
            case YukiRigData.PART_STOCKINGS -> 4;
            case YukiRigData.PART_SHOES -> 5;
            case YukiRigData.PART_ACCESSORY -> 6;
            default -> -1;
        };
    }

    private static int recolorRgb(int r, int g, int b, float minLum, float maxLum, int prim, int sec) {
        float lum = (0.299F * r + 0.587F * g + 0.114F * b) / 255.0F;
        float span = Math.max(0.04F, maxLum - minLum);
        float norm = (lum - minLum) / span;
        int src = norm < 0.24F ? sec : prim;
        float shade = norm < 0.24F
                ? (0.86F + norm * 0.65F)
                : MathHelper.clamp(0.62F + 0.56F * norm, 0.52F, 1.18F);
        int nr = Math.min(255, Math.max(0, Math.round(((src >> 16) & 0xFF) * shade)));
        int ng = Math.min(255, Math.max(0, Math.round(((src >> 8) & 0xFF) * shade)));
        int nb = Math.min(255, Math.max(0, Math.round((src & 0xFF) * shade)));
        return (nr << 16) | (ng << 8) | nb;
    }

    private void emitBucket(YukiRigData.Bucket bucket, VertexConsumer consumer,
                            Matrix4f posMat, Matrix3f normMat,
                            int light, int overlay,
                            float red, float green, float blue, int alphaByte) {
        float[] pos = bucket.pos;
        float[] norm = bucket.norm;
        int[] rgb = bucket.rgb;
        int triCount = bucket.triCount;
        boolean tintWhite = (red >= 0.999F && green >= 0.999F && blue >= 0.999F);
        int slot = slotForPart(bucket.partGroupId);
        boolean recolor = slot >= 0 && slotIdx[slot] != 0;
        int prim = recolor ? slotPrimary[slot] : 0;
        int sec = recolor ? slotSecondary[slot] : 0;
        float minL = bucket.minLum;
        float maxL = bucket.maxLum;

        for (int t = 0; t < triCount; t++) {
            int base = t * 9;
            // Vertex 0
            int c0 = recolor ? recolorRgb(rgb[base], rgb[base + 1], rgb[base + 2], minL, maxL, prim, sec) : 0;
            int r0 = recolor ? ((c0 >> 16) & 0xFF) : rgb[base];
            int g0 = recolor ? ((c0 >> 8) & 0xFF) : rgb[base + 1];
            int b0 = recolor ? (c0 & 0xFF) : rgb[base + 2];
            int cr0 = tintWhite ? r0 : Math.min(255, (int) (r0 * red));
            int cg0 = tintWhite ? g0 : Math.min(255, (int) (g0 * green));
            int cb0 = tintWhite ? b0 : Math.min(255, (int) (b0 * blue));
            consumer.vertex(posMat, pos[base], pos[base + 1], pos[base + 2])
                    .color(cr0, cg0, cb0, alphaByte)
                    .texture(0.5F, 0.5F)
                    .overlay(overlay)
                    .light(light)
                    .normal(normMat, norm[base], norm[base + 1], norm[base + 2])
                    .next();

            // Vertex 1
            int i1 = base + 3;
            int c1 = recolor ? recolorRgb(rgb[i1], rgb[i1 + 1], rgb[i1 + 2], minL, maxL, prim, sec) : 0;
            int r1 = recolor ? ((c1 >> 16) & 0xFF) : rgb[i1];
            int g1 = recolor ? ((c1 >> 8) & 0xFF) : rgb[i1 + 1];
            int b1 = recolor ? (c1 & 0xFF) : rgb[i1 + 2];
            int cr1 = tintWhite ? r1 : Math.min(255, (int) (r1 * red));
            int cg1 = tintWhite ? g1 : Math.min(255, (int) (g1 * green));
            int cb1 = tintWhite ? b1 : Math.min(255, (int) (b1 * blue));
            consumer.vertex(posMat, pos[i1], pos[i1 + 1], pos[i1 + 2])
                    .color(cr1, cg1, cb1, alphaByte)
                    .texture(0.5F, 0.5F)
                    .overlay(overlay)
                    .light(light)
                    .normal(normMat, norm[i1], norm[i1 + 1], norm[i1 + 2])
                    .next();

            // Vertex 2 (emitted twice as degenerate quad for DrawMode.QUADS)
            int i2 = base + 6;
            int c2 = recolor ? recolorRgb(rgb[i2], rgb[i2 + 1], rgb[i2 + 2], minL, maxL, prim, sec) : 0;
            int r2 = recolor ? ((c2 >> 16) & 0xFF) : rgb[i2];
            int g2 = recolor ? ((c2 >> 8) & 0xFF) : rgb[i2 + 1];
            int b2 = recolor ? (c2 & 0xFF) : rgb[i2 + 2];
            int cr2 = tintWhite ? r2 : Math.min(255, (int) (r2 * red));
            int cg2 = tintWhite ? g2 : Math.min(255, (int) (g2 * green));
            int cb2 = tintWhite ? b2 : Math.min(255, (int) (b2 * blue));
            consumer.vertex(posMat, pos[i2], pos[i2 + 1], pos[i2 + 2])
                    .color(cr2, cg2, cb2, alphaByte)
                    .texture(0.5F, 0.5F)
                    .overlay(overlay)
                    .light(light)
                    .normal(normMat, norm[i2], norm[i2 + 1], norm[i2 + 2])
                    .next();
            consumer.vertex(posMat, pos[i2], pos[i2 + 1], pos[i2 + 2])
                    .color(cr2, cg2, cb2, alphaByte)
                    .texture(0.5F, 0.5F)
                    .overlay(overlay)
                    .light(light)
                    .normal(normMat, norm[i2], norm[i2 + 1], norm[i2 + 2])
                    .next();
        }
    }

    private void emitDynamicSkirt(VertexConsumer consumer, Matrix4f posMat, Matrix3f normMat,
                                  int light, int overlay,
                                  float red, float green, float blue, int alphaByte) {
        int radSegs = rig.skirtRadialSegs;
        int vRings = rig.skirtVerticalRings;
        int stride = radSegs + 1;
        float[] pos = activePhysics.skirtPos;
        float[] norm = activePhysics.skirtNorm;
        int[] rgb = rig.skirtRgb;
        boolean tintWhite = (red >= 0.999F && green >= 0.999F && blue >= 0.999F);
        boolean recolor = slotIdx[2] != 0;
        int prim = recolor ? slotPrimary[2] : 0;
        int sec = recolor ? slotSecondary[2] : 0;
        float minL = rig.skirtMinLum;
        float maxL = rig.skirtMaxLum;

        for (int r = 0; r < vRings - 1; r++) {
            for (int s = 0; s < radSegs; s++) {
                // CCW outward quad winding: (r, s) -> (r, s+1) -> (r+1, s+1) -> (r+1, s)
                int a = (r * stride + s) * 3;
                int b = (r * stride + s + 1) * 3;
                int c = ((r + 1) * stride + s + 1) * 3;
                int d = ((r + 1) * stride + s) * 3;
                emitSkirtVert(consumer, posMat, normMat, pos, norm, rgb, a, light, overlay, tintWhite, recolor, minL, maxL, prim, sec, red, green, blue, alphaByte);
                emitSkirtVert(consumer, posMat, normMat, pos, norm, rgb, b, light, overlay, tintWhite, recolor, minL, maxL, prim, sec, red, green, blue, alphaByte);
                emitSkirtVert(consumer, posMat, normMat, pos, norm, rgb, c, light, overlay, tintWhite, recolor, minL, maxL, prim, sec, red, green, blue, alphaByte);
                emitSkirtVert(consumer, posMat, normMat, pos, norm, rgb, d, light, overlay, tintWhite, recolor, minL, maxL, prim, sec, red, green, blue, alphaByte);
            }
        }
    }

    private static void emitSkirtVert(VertexConsumer consumer, Matrix4f posMat, Matrix3f normMat,
                                      float[] pos, float[] norm, int[] rgb, int i,
                                      int light, int overlay, boolean tintWhite,
                                      boolean recolor, float minL, float maxL, int prim, int sec,
                                      float red, float green, float blue, int alphaByte) {
        int rc = recolor ? recolorRgb(rgb[i], rgb[i + 1], rgb[i + 2], minL, maxL, prim, sec) : 0;
        int rr = recolor ? ((rc >> 16) & 0xFF) : rgb[i];
        int rg = recolor ? ((rc >> 8) & 0xFF) : rgb[i + 1];
        int rb = recolor ? (rc & 0xFF) : rgb[i + 2];
        int cr = tintWhite ? rr : Math.min(255, (int) (rr * red));
        int cg = tintWhite ? rg : Math.min(255, (int) (rg * green));
        int cb = tintWhite ? rb : Math.min(255, (int) (rb * blue));
        consumer.vertex(posMat, pos[i], pos[i + 1], pos[i + 2])
                .color(cr, cg, cb, alphaByte)
                .texture(0.5F, 0.5F)
                .overlay(overlay)
                .light(light)
                .normal(normMat, norm[i], norm[i + 1], norm[i + 2])
                .next();
    }
}
