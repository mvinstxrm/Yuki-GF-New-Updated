/**
 * Generates the complete, GitHub-Actions-ready Minecraft 1.20.1 Fabric mod source tree.
 * Exports the exact sculpted 3D Yuki rig (src/mod/sculptedRig.ts) into a compact binary
 * asset (`yuki_rig.bin`, format "YKRG" v1) loaded directly by YukiRigData.java so the
 * in-game Fabric model matches the interactive 3D preview 1:1 — articulated bones,
 * per-strand bob hair springs, continuous 14-pleat dynamic cloth skirt with thigh
 * collision, modular stockings toggle, and 64x64 HD anime facial expressions.
 */

import JSZip from 'jszip';
import {
  buildSculptedRigBinary,
  createHanaSpawnEggCanvas,
  createHomeHammerCanvas,
  createLunaSpawnEggCanvas,
  createSaraSpawnEggCanvas,
  createSleepZCanvas,
  createSpawnEggCanvas,
  createWardrobeBlockTextureCanvas,
  createWhiteTextureCanvas,
} from './rigExporter';
import {
  FACE_EXPRESSIONS,
  canvasToPngBytes,
  generateAllTextureCanvases,
} from './textureGen';
import { generateSoraFaceCanvases } from './soraTextures';
import { generateHanaFaceCanvases } from './hanaTextures';
import { generateLunaFaceCanvases } from './lunaTextures';
import {
  generateModScreenHandlersJava,
  generateYukiArmorFeatureRendererJava,
  generateYukiHeldItemFeatureRendererJava,
  generateYukiInspectItemFeatureRendererJava,
  generateYukiMenuScreenHandlerJava,
  generateYukiMenuScreenJava,
} from './javaMenuAndArmor';
import { generateYukiEntityJava } from './javaYukiEntity';
import {
  generateHanaEntityJava,
  generateHanaEntityRendererJava,
  generateHomeHammerItemJava,
  generateLunaEntityJava,
  generateLunaEntityRendererJava,
  generateModBlocksJava,
  generateSaraEntityJava,
  generateSaraEntityRendererJava,
  generateWardrobeBlockJava,
  generateWardrobeScreenHandlerJava,
  generateWardrobeScreenJava,
} from './javaWardrobe';

export interface ModTextFile {
  path: string;
  content: string;
  language: string;
}

function generateYukiRigDataJava(): string {
  return `package com.yukicompanion.client.model;

import com.yukicompanion.YukiCompanionMod;
import net.minecraft.client.MinecraftClient;
import net.minecraft.resource.Resource;
import net.minecraft.util.Identifier;

import java.io.BufferedInputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.util.Optional;

/**
 * Loads and caches the baked sculpted Yuki rig binary (assets/yukicompanion/models/yuki_rig.bin).
 * Format "YKRG" v1 (big-endian, written by src/mod/rigExporter.ts).
 */
public final class YukiRigData {
    public static final Identifier RIG_ID = new Identifier(
            YukiCompanionMod.MOD_ID, "models/yuki_rig.bin");
    public static final Identifier SARA_RIG_ID = new Identifier(
            YukiCompanionMod.MOD_ID, "models/sara_rig.bin");
    public static final Identifier HANA_RIG_ID = new Identifier(
            YukiCompanionMod.MOD_ID, "models/hana_rig.bin");
    public static final Identifier LUNA_RIG_ID = new Identifier(
            YukiCompanionMod.MOD_ID, "models/luna_rig.bin");

    public static final int PART_HAIR = 1;
    public static final int PART_HEAD = 2;
    public static final int PART_TORSO = 3;
    public static final int PART_SHIRT = 4;
    public static final int PART_SLEEVES = 5;
    public static final int PART_ARMS = 6;
    public static final int PART_SKIRT = 7;
    public static final int PART_LEGS = 8;
    public static final int PART_STOCKINGS = 9;
    public static final int PART_SHOES = 10;
    public static final int PART_BRA = 11;
    public static final int PART_BRIEFS = 12;
    public static final int PART_ACCESSORY = 13;
    public static final int PART_ALT_SWEATER = 14;
    public static final int PART_ALT_HOODIE = 15;
    public static final int PART_ALT_CROP = 16;
    public static final int PART_ALT_CARDIGAN = 17;
    public static final int PART_ALT_DRESS_BODICE = 18;
    public static final int PART_ALT_DRESS_SKIRT = 19;
    public static final int PART_ALT_BLAZER = 20;
    public static final int PART_ALT_TANK = 21;
    public static final int PART_ALT_SHORTS = 22;
    public static final int PART_ALT_PANTS = 23;
    public static final int PART_ALT_WIDE_PANTS = 24;
    public static final int PART_ALT_LONG_SKIRT = 25;

    public static final class Bucket {
        public final int partGroupId;
        public final int triCount;
        /** Flat vertex positions: triCount * 9 floats (x, y, z per vertex). */
        public final float[] pos;
        /** Flat unit normals: triCount * 9 floats (nx, ny, nz per vertex). */
        public final float[] norm;
        /** Flat sRGB colors 0..255: triCount * 9 ints (r, g, b per vertex). */
        public final int[] rgb;
        /** Luminance range 0..1 across this bucket (for wardrobe recoloring). */
        public final float minLum;
        public final float maxLum;

        Bucket(int partGroupId, int triCount, float[] pos, float[] norm, int[] rgb) {
            this.partGroupId = partGroupId;
            this.triCount = triCount;
            this.pos = pos;
            this.norm = norm;
            this.rgb = rgb;
            float lo = 1.0F;
            float hi = 0.0F;
            int vertCount = triCount * 3;
            for (int i = 0; i < vertCount; i++) {
                int base = i * 3;
                float l = (0.299F * rgb[base] + 0.587F * rgb[base + 1] + 0.114F * rgb[base + 2]) / 255.0F;
                if (l < lo) lo = l;
                if (l > hi) hi = l;
            }
            this.minLum = vertCount > 0 ? lo : 0.0F;
            this.maxLum = vertCount > 0 ? hi : 1.0F;
        }
    }

    public static final class RigNode {
        public final String name;
        public final int parentIndex;
        public final float px, py, pz;
        public final float rx, ry, rz;
        public final Bucket[] buckets;

        RigNode(String name, int parentIndex,
                float px, float py, float pz,
                float rx, float ry, float rz,
                Bucket[] buckets) {
            this.name = name;
            this.parentIndex = parentIndex;
            this.px = px;
            this.py = py;
            this.pz = pz;
            this.rx = rx;
            this.ry = ry;
            this.rz = rz;
            this.buckets = buckets;
        }
    }

    public static final class HairStrandDef {
        public final int nodeIndex;
        public final int zone; // 0 = back, 1 = side, 2 = front
        public final float sideSign;
        public final float phaseOffset;
        public final float stiffness;
        public final float damping;
        public final float baseRx, baseRy, baseRz;

        HairStrandDef(int nodeIndex, int zone, float sideSign, float phaseOffset,
                      float stiffness, float damping,
                      float baseRx, float baseRy, float baseRz) {
            this.nodeIndex = nodeIndex;
            this.zone = zone;
            this.sideSign = sideSign;
            this.phaseOffset = phaseOffset;
            this.stiffness = stiffness;
            this.damping = damping;
            this.baseRx = baseRx;
            this.baseRy = baseRy;
            this.baseRz = baseRz;
        }
    }

    public final boolean valid;
    public final RigNode[] nodes;
    public final int skirtAssemblyIdx;
    public final int headIdx;

    // Face quad bounds in head-local Three.js space
    public final float faceMinX, faceMaxX, faceMinY, faceMaxY, faceZ;

    // Dynamic continuous pleated skirt cloth data
    public final int skirtRadialSegs;
    public final int skirtVerticalRings;
    public final float skirtLength;
    public final float[] skirtAngles;
    public final float[] skirtWaistX;
    public final float[] skirtWaistZ;
    public final float[] skirtHemX;
    public final float[] skirtHemZ;
    public final int[] skirtRgb; // skirtVertCount * 3 (sRGB 0..255)
    public final float skirtMinLum;
    public final float skirtMaxLum;

    // Hair strand physics definitions
    public final HairStrandDef[] hairStrands;

    // Cached fast-lookup bone indices (-1 if missing)
    public final int pelvisIdx;
    public final int spineIdx;
    public final int chestIdx;
    public final int neckIdx;
    public final int leftShoulderIdx;
    public final int leftUpperArmIdx;
    public final int leftForearmIdx;
    public final int leftHandIdx;
    public final int rightShoulderIdx;
    public final int rightUpperArmIdx;
    public final int rightForearmIdx;
    public final int rightHandIdx;
    public final int leftThighIdx;
    public final int leftShinIdx;
    public final int leftFootIdx;
    public final int rightThighIdx;
    public final int rightShinIdx;
    public final int rightFootIdx;

    private static volatile YukiRigData cached = null;
    private static volatile YukiRigData cachedSara = null;
    private static volatile YukiRigData cachedHana = null;
    private static volatile YukiRigData cachedLuna = null;

    private YukiRigData() {
        this.valid = false;
        this.nodes = new RigNode[0];
        this.skirtAssemblyIdx = -1;
        this.headIdx = -1;
        this.faceMinX = -0.122F;
        this.faceMaxX = 0.122F;
        this.faceMinY = 0.0F;
        this.faceMaxY = 0.214F;
        this.faceZ = 0.1105F;
        this.skirtRadialSegs = 0;
        this.skirtVerticalRings = 0;
        this.skirtLength = 0.232F;
        this.skirtAngles = new float[0];
        this.skirtWaistX = new float[0];
        this.skirtWaistZ = new float[0];
        this.skirtHemX = new float[0];
        this.skirtHemZ = new float[0];
        this.skirtRgb = new int[0];
        this.skirtMinLum = 0.0F;
        this.skirtMaxLum = 1.0F;
        this.hairStrands = new HairStrandDef[0];
        this.pelvisIdx = -1;
        this.spineIdx = -1;
        this.chestIdx = -1;
        this.neckIdx = -1;
        this.leftShoulderIdx = -1;
        this.leftUpperArmIdx = -1;
        this.leftForearmIdx = -1;
        this.leftHandIdx = -1;
        this.rightShoulderIdx = -1;
        this.rightUpperArmIdx = -1;
        this.rightForearmIdx = -1;
        this.rightHandIdx = -1;
        this.leftThighIdx = -1;
        this.leftShinIdx = -1;
        this.leftFootIdx = -1;
        this.rightThighIdx = -1;
        this.rightShinIdx = -1;
        this.rightFootIdx = -1;
    }

    private YukiRigData(RigNode[] nodes, int skirtAssemblyIdx, int headIdx,
                        float faceMinX, float faceMaxX, float faceMinY, float faceMaxY, float faceZ,
                        int skirtRadialSegs, int skirtVerticalRings, float skirtLength,
                        float[] skirtAngles, float[] skirtWaistX, float[] skirtWaistZ,
                        float[] skirtHemX, float[] skirtHemZ, int[] skirtRgb,
                        HairStrandDef[] hairStrands) {
        this.valid = true;
        this.nodes = nodes;
        this.skirtAssemblyIdx = skirtAssemblyIdx;
        this.headIdx = headIdx;
        this.faceMinX = faceMinX;
        this.faceMaxX = faceMaxX;
        this.faceMinY = faceMinY;
        this.faceMaxY = faceMaxY;
        this.faceZ = faceZ;
        this.skirtRadialSegs = skirtRadialSegs;
        this.skirtVerticalRings = skirtVerticalRings;
        this.skirtLength = skirtLength;
        this.skirtAngles = skirtAngles;
        this.skirtWaistX = skirtWaistX;
        this.skirtWaistZ = skirtWaistZ;
        this.skirtHemX = skirtHemX;
        this.skirtHemZ = skirtHemZ;
        this.skirtRgb = skirtRgb;
        float skLo = 1.0F;
        float skHi = 0.0F;
        int skVerts = skirtRgb.length / 3;
        for (int i = 0; i < skVerts; i++) {
            int bi = i * 3;
            float l = (0.299F * skirtRgb[bi] + 0.587F * skirtRgb[bi + 1] + 0.114F * skirtRgb[bi + 2]) / 255.0F;
            if (l < skLo) skLo = l;
            if (l > skHi) skHi = l;
        }
        this.skirtMinLum = skVerts > 0 ? skLo : 0.0F;
        this.skirtMaxLum = skVerts > 0 ? skHi : 1.0F;
        this.hairStrands = hairStrands;

        this.pelvisIdx = findNode("pelvis");
        this.spineIdx = findNode("spine");
        this.chestIdx = findNode("chest_pivot");
        this.neckIdx = findNode("neck");
        this.leftShoulderIdx = findNode("left_shoulder");
        this.leftUpperArmIdx = findNode("left_upper_arm");
        this.leftForearmIdx = findNode("left_forearm");
        this.leftHandIdx = findNode("left_hand");
        this.rightShoulderIdx = findNode("right_shoulder");
        this.rightUpperArmIdx = findNode("right_upper_arm");
        this.rightForearmIdx = findNode("right_forearm");
        this.rightHandIdx = findNode("right_hand");
        this.leftThighIdx = findNode("left_thigh");
        this.leftShinIdx = findNode("left_shin");
        this.leftFootIdx = findNode("left_foot");
        this.rightThighIdx = findNode("right_thigh");
        this.rightShinIdx = findNode("right_shin");
        this.rightFootIdx = findNode("right_foot");
    }

    private int findNode(String name) {
        for (int i = 0; i < nodes.length; i++) {
            if (nodes[i].name.equals(name)) return i;
        }
        return -1;
    }

    public static void invalidate() {
        cached = null;
        cachedSara = null;
        cachedHana = null;
        cachedLuna = null;
    }

    public static YukiRigData getOrLoad() {
        YukiRigData local = cached;
        if (local != null) return local;
        synchronized (YukiRigData.class) {
            if (cached == null) {
                cached = loadFromResources(RIG_ID);
            }
            return cached;
        }
    }

    public static YukiRigData loadSara() {
        YukiRigData local = cachedSara;
        if (local != null) return local;
        synchronized (YukiRigData.class) {
            if (cachedSara == null) {
                cachedSara = loadFromResources(SARA_RIG_ID);
            }
            return cachedSara;
        }
    }

    public static YukiRigData loadHana() {
        YukiRigData local = cachedHana;
        if (local != null) return local;
        synchronized (YukiRigData.class) {
            if (cachedHana == null) {
                cachedHana = loadFromResources(HANA_RIG_ID);
            }
            return cachedHana;
        }
    }

    public static YukiRigData loadLuna() {
        YukiRigData local = cachedLuna;
        if (local != null) return local;
        synchronized (YukiRigData.class) {
            if (cachedLuna == null) {
                cachedLuna = loadFromResources(LUNA_RIG_ID);
            }
            return cachedLuna;
        }
    }

    public static YukiRigData loadForVariant(int variant) {
        return switch (variant) {
            case 1 -> loadSara();
            case 2 -> loadHana();
            case 3 -> loadLuna();
            default -> getOrLoad();
        };
    }

    private static YukiRigData loadFromResources(Identifier rigId) {
        Optional<Resource> opt = MinecraftClient.getInstance().getResourceManager().getResource(rigId);
        if (opt.isEmpty()) {
            YukiCompanionMod.LOGGER.error("Missing sculpted rig resource: {}", rigId);
            return new YukiRigData();
        }

        try (DataInputStream in = new DataInputStream(new BufferedInputStream(opt.get().getInputStream()))) {
            byte[] magic = new byte[4];
            in.readFully(magic);
            if (magic[0] != 'Y' || magic[1] != 'K' || magic[2] != 'R' || magic[3] != 'G') {
                YukiCompanionMod.LOGGER.error("Invalid magic header in {}", rigId);
                return new YukiRigData();
            }
            int version = in.readInt();
            if (version != 1) {
                YukiCompanionMod.LOGGER.error("Unsupported rig binary version in {}: {}", rigId, version);
                return new YukiRigData();
            }

            int nodeCount = in.readInt();
            int skirtAssemblyIdx = in.readInt();
            int headIdx = in.readInt();

            float faceMinX = in.readFloat();
            float faceMaxX = in.readFloat();
            float faceMinY = in.readFloat();
            float faceMaxY = in.readFloat();
            float faceZ = in.readFloat();

            RigNode[] nodes = new RigNode[nodeCount];
            for (int i = 0; i < nodeCount; i++) {
                String name = in.readUTF();
                int parentIndex = in.readInt();
                float px = in.readFloat();
                float py = in.readFloat();
                float pz = in.readFloat();
                float rx = in.readFloat();
                float ry = in.readFloat();
                float rz = in.readFloat();
                int bucketCount = in.readInt();

                Bucket[] buckets = new Bucket[bucketCount];
                for (int b = 0; b < bucketCount; b++) {
                    int partId = in.readUnsignedByte();
                    int triCount = in.readInt();
                    float[] pos = new float[triCount * 9];
                    float[] norm = new float[triCount * 9];
                    int[] rgb = new int[triCount * 9];

                    for (int t = 0; t < triCount; t++) {
                        int base = t * 9;
                        for (int v = 0; v < 3; v++) {
                            int vi = base + v * 3;
                            pos[vi] = in.readFloat();
                            pos[vi + 1] = in.readFloat();
                            pos[vi + 2] = in.readFloat();

                            float nx = in.readByte() / 127.0F;
                            float ny = in.readByte() / 127.0F;
                            float nz = in.readByte() / 127.0F;
                            float lenSq = nx * nx + ny * ny + nz * nz;
                            if (lenSq > 1e-6F) {
                                float inv = 1.0F / (float) Math.sqrt(lenSq);
                                norm[vi] = nx * inv;
                                norm[vi + 1] = ny * inv;
                                norm[vi + 2] = nz * inv;
                            } else {
                                norm[vi] = 0.0F;
                                norm[vi + 1] = 1.0F;
                                norm[vi + 2] = 0.0F;
                            }

                            rgb[vi] = in.readUnsignedByte();
                            rgb[vi + 1] = in.readUnsignedByte();
                            rgb[vi + 2] = in.readUnsignedByte();
                        }
                    }
                    buckets[b] = new Bucket(partId, triCount, pos, norm, rgb);
                }

                nodes[i] = new RigNode(name, parentIndex, px, py, pz, rx, ry, rz, buckets);
            }

            // Dynamic pleated skirt cloth
            int radSegs = in.readInt();
            int vRings = in.readInt();
            float skirtLen = in.readFloat();
            float[] skAngles = new float[radSegs];
            float[] skWaistX = new float[radSegs];
            float[] skWaistZ = new float[radSegs];
            float[] skHemX = new float[radSegs];
            float[] skHemZ = new float[radSegs];
            for (int s = 0; s < radSegs; s++) {
                skAngles[s] = in.readFloat();
                skWaistX[s] = in.readFloat();
                skWaistZ[s] = in.readFloat();
                skHemX[s] = in.readFloat();
                skHemZ[s] = in.readFloat();
            }
            int skVertCount = vRings * (radSegs + 1);
            int[] skRgb = new int[skVertCount * 3];
            for (int i = 0; i < skVertCount * 3; i++) {
                skRgb[i] = in.readUnsignedByte();
            }

            // Hair strand physics list
            int hsCount = in.readInt();
            HairStrandDef[] strands = new HairStrandDef[hsCount];
            for (int i = 0; i < hsCount; i++) {
                int nodeIndex = in.readInt();
                int zone = in.readUnsignedByte();
                float sideSign = in.readFloat();
                float phaseOffset = in.readFloat();
                float stiffness = in.readFloat();
                float damping = in.readFloat();
                float baseRx = in.readFloat();
                float baseRy = in.readFloat();
                float baseRz = in.readFloat();
                strands[i] = new HairStrandDef(nodeIndex, zone, sideSign, phaseOffset,
                        stiffness, damping, baseRx, baseRy, baseRz);
            }

            YukiCompanionMod.LOGGER.info(
                    "Loaded sculpted rig {}: {} nodes, {} hair strands, {}x{} skirt cloth",
                    rigId, nodeCount, hsCount, radSegs, vRings);

            return new YukiRigData(nodes, skirtAssemblyIdx, headIdx,
                    faceMinX, faceMaxX, faceMinY, faceMaxY, faceZ,
                    radSegs, vRings, skirtLen,
                    skAngles, skWaistX, skWaistZ, skHemX, skHemZ, skRgb,
                    strands);
        } catch (IOException e) {
            YukiCompanionMod.LOGGER.error("Failed to read sculpted rig binary {}", rigId, e);
            return new YukiRigData();
        }
    }
}
`;
}

function generateYukiPhysicsJava(): string {
  return `package com.yukicompanion.client.model;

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
`;
}

function generateYukiEntityModelJava(): string {
  return `package com.yukicompanion.client.model;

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
`;
}

function generateYukiAdvancementsJava(): string {
  return `package com.yukicompanion.advancement;

import com.yukicompanion.YukiCompanionMod;
import net.minecraft.advancement.Advancement;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.util.Identifier;

/**
 * Grants Yuki's custom advancement branch entries (replacing vanilla "Друг человека").
 * Uses Fabric/Yarn 1.20.1 AdvancementLoader + "minecraft:impossible" criteria.
 */
public final class YukiAdvancements {
    private YukiAdvancements() {}

    public static void grant(ServerPlayerEntity player, String id) {
        MinecraftServer server = player.getServer();
        if (server == null) return;
        Advancement adv = server.getAdvancementLoader().get(new Identifier(YukiCompanionMod.MOD_ID, id));
        if (adv != null && !player.getAdvancementTracker().getProgress(adv).isDone()) {
            player.getAdvancementTracker().grantCriterion(adv, "done");
        }
    }
}
`;
}

interface AdvDef {
  id: string;
  parent?: string;
  icon: string;
  frame: 'task' | 'goal' | 'challenge';
  showToast: boolean;
  announce: boolean;
  background?: string;
}

const YUKI_ADVANCEMENTS: AdvDef[] = [
  {
    id: 'root',
    icon: 'yukicompanion:yuki_spawn_egg',
    frame: 'task',
    showToast: false,
    announce: false,
    background: 'minecraft:textures/block/calcite.png',
  },
  {
    id: 'first_meeting',
    parent: 'yukicompanion:root',
    icon: 'minecraft:cherry_sapling',
    frame: 'task',
    showToast: true,
    announce: true,
  },
  {
    id: 'first_gift',
    parent: 'yukicompanion:first_meeting',
    icon: 'minecraft:allium',
    frame: 'task',
    showToast: true,
    announce: true,
  },
  {
    id: 'first_hug',
    parent: 'yukicompanion:first_gift',
    icon: 'minecraft:pink_tulip',
    frame: 'task',
    showToast: true,
    announce: true,
  },
  {
    id: 'true_friends',
    parent: 'yukicompanion:first_hug',
    icon: 'minecraft:amethyst_shard',
    frame: 'goal',
    showToast: true,
    announce: true,
  },
  {
    id: 'in_love',
    parent: 'yukicompanion:true_friends',
    icon: 'minecraft:heart_of_the_sea',
    frame: 'challenge',
    showToast: true,
    announce: true,
  },
  {
    id: 'first_gather',
    parent: 'yukicompanion:first_meeting',
    icon: 'minecraft:iron_pickaxe',
    frame: 'task',
    showToast: true,
    announce: true,
  },
  {
    id: 'dressed_up',
    parent: 'yukicompanion:first_meeting',
    icon: 'minecraft:diamond_chestplate',
    frame: 'goal',
    showToast: true,
    announce: true,
  },
  {
    id: 'sweet_dreams',
    parent: 'yukicompanion:first_meeting',
    icon: 'minecraft:white_bed',
    frame: 'task',
    showToast: true,
    announce: true,
  },
];

function generateAdvancementFiles(): ModTextFile[] {
  return YUKI_ADVANCEMENTS.map((def) => {
    const display: Record<string, unknown> = {
      icon: { item: def.icon },
      title: { translate: `advancement.yukicompanion.${def.id}.title` },
      description: { translate: `advancement.yukicompanion.${def.id}.desc` },
      frame: def.frame,
      show_toast: def.showToast,
      announce_to_chat: def.announce,
      hidden: false,
    };
    if (def.background) {
      display.background = def.background;
    }
    const obj: Record<string, unknown> = {
      display,
      criteria: {
        done: {
          trigger: 'minecraft:impossible',
        },
      },
    };
    if (def.parent) {
      obj.parent = def.parent;
    }
    return {
      path: `src/main/resources/data/yukicompanion/advancements/${def.id}.json`,
      language: 'json',
      content: JSON.stringify(obj, null, 2) + '\n',
    };
  });
}

export function getModTextFiles(): ModTextFile[] {
  return [
    ...generateAdvancementFiles(),
    {
      path: '.github/workflows/build.yml',
      language: 'yaml',
      content: `name: Build Yuki Companion Mod

on:
  push:
    branches: [ main, master ]
    tags: [ 'v*' ]
  pull_request:
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Java 17
        uses: actions/setup-java@v4
        with:
          java-version: '17'
          distribution: 'temurin'

      - name: Setup Gradle 8.7
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.7'

      - name: Build Fabric Mod JAR
        run: gradle build --no-daemon

      - name: List Built JARs
        run: ls -lh build/libs/

      - name: Upload Mod JAR Artifact
        continue-on-error: true
        uses: actions/upload-artifact@v4
        with:
          name: yuki-companion-fabric-1.20.1-v1.7.2
          retention-days: 3
          path: |
            build/libs/*.jar
            !build/libs/*-sources.jar
            !build/libs/*-dev.jar

      - name: Publish GitHub Release (Tag or Main)
        if: github.event_name != 'pull_request'
        uses: softprops/action-gh-release@v2
        with:
          tag_name: \${{ startsWith(github.ref, 'refs/tags/v') && github.ref_name || 'v1.7.2' }}
          name: \${{ startsWith(github.ref, 'refs/tags/v') && format('Yuki Companion {0} (Fabric 1.20.1)', github.ref_name) || 'Yuki Companion v1.7.2 (Fabric 1.20.1)' }}
          files: |
            build/libs/*.jar
            !build/libs/*-sources.jar
            !build/libs/*-dev.jar
          generate_release_notes: true
`,
    },
    {
      path: 'gradle.properties',
      language: 'properties',
      content: `org.gradle.jvmargs=-Xmx2G
org.gradle.parallel=true

minecraft_version=1.20.1
yarn_mappings=1.20.1+build.10
loader_version=0.15.11
fabric_version=0.91.1+1.20.1

mod_version=1.7.2
maven_group=com.yukicompanion
archives_base_name=yukicompanion
`,
    },
    {
      path: 'settings.gradle',
      language: 'groovy',
      content: `pluginManagement {
    repositories {
        maven {
            name = 'Fabric'
            url = 'https://maven.fabricmc.net/'
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

rootProject.name = 'yukicompanion'
`,
    },
    {
      path: 'build.gradle',
      language: 'groovy',
      content: `plugins {
    id 'fabric-loom' version '1.6-SNAPSHOT'
    id 'maven-publish'
}

version = project.mod_version
group = project.maven_group

base {
    archivesName = project.archives_base_name
}

repositories {
    mavenCentral()
}

dependencies {
    minecraft "com.mojang:minecraft:\${project.minecraft_version}"
    mappings "net.fabricmc:yarn:\${project.yarn_mappings}:v2"
    modImplementation "net.fabricmc:fabric-loader:\${project.loader_version}"
    modImplementation "net.fabricmc.fabric-api:fabric-api:\${project.fabric_version}"
}

processResources {
    inputs.property "version", project.version

    filesMatching("fabric.mod.json") {
        expand "version": project.version
    }
}

tasks.withType(JavaCompile).configureEach {
    it.options.release = 17
}

java {
    withSourcesJar()
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
}

jar {
    from("LICENSE") {
        rename { "\${it}_\${project.base.archivesName.get()}" }
    }
}
`,
    },
    {
      path: 'LICENSE',
      language: 'text',
      content: `MIT License

Copyright (c) 2026 YukiCompanion

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`,
    },
    {
      path: '.gitignore',
      language: 'text',
      content: `.gradle/
build/
run/
out/
.idea/
*.iml
.vscode/
.DS_Store
`,
    },
    {
      path: 'README.md',
      language: 'markdown',
      content: `# Yuki Companion (Fabric 1.20.1) — v1.7.2

Мод добавляет **4 уникальные сестры-компаньоны** с точным 1:1 переносом скульптурных 3D-моделей (\`yuki_rig.bin\`, \`sara_rig.bin\`, \`hana_rig.bin\`, \`luna_rig.bin\`, формат \`YKRG v1\`), физикой волос и плиссированных юбок, 8 HD выражениями лица \`64×64\`, 2-блочным **Шкафчиком** с расширенным гардеробом, **Молотком дома**, цикличными взаимодействиями от **1-го и 3-го лица** (**Обнимашки**, **Погладить**, **Шлёпнуть**, **Жмякать** — до нажатия **Shift**), свободным перемещением и облегающей 3D-бронёй.

## Четыре сестры

| Персонаж | Рост | Фигура и образ | Любимые подарки |
|---|---|---|---|
| **Юки** | 1.70 м | Классические пропорции, каре, перламутровая рубашка | Цветы, тюльпаны, еда |
| **Сара** | 1.70 м | Изящный стройный силуэт, длинные серебристые волосы, синий бант | Торты, ягоды, мёд, лосось, аметист, синие цветы |
| **Хана** | 1.58 м | Миниатюрная с мягкими изгибами, тёплые солнечные пряди, цветок сакуры | Мёд, печенье, ягоды, яблоки, пионы, маки |
| **Луна** | 1.79 м | Высокая «песочные часы», иссиня-фиолетовые волосы, чокер и полумесяц | Аметист, жемчуг Края, светящиеся ягоды, алмазы, орхидеи |

## Сборка и релизы (v1.7.2)

GitHub Actions автоматически собирает \`yukicompanion-1.7.2.jar\` и публикует готовый файл в разделе **Releases**.

## Управление в игре

- **ПКМ по любому компаньону** — меню (Инвентарь, Действия, Добыча, Разговоры).
- **ПКМ по 2-блочному Шкафчику** — гардероб для всех 4 сестёр рядом (персонаж слева, вкладки сверху, предпросмотр снизу).
- **Shift + ПКМ пустой рукой** — быстро снять/надеть чулки.
- Вкладка **Действия** — Стой, Сядь, Следуй, Обнимашки, **Лечь спать / Встать с кровати**, Чулки.

Подробное иллюстрированное описание находится в корневом \`README.md\` репозитория.
`,
    },
    {
      path: 'src/main/java/com/yukicompanion/client/model/YukiRigData.java',
      language: 'java',
      content: generateYukiRigDataJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/client/model/YukiPhysics.java',
      language: 'java',
      content: generateYukiPhysicsJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/client/model/YukiEntityModel.java',
      language: 'java',
      content: generateYukiEntityModelJava(),
    },
    {
      path: 'src/main/resources/fabric.mod.json',
      language: 'json',
      content: `{
  "schemaVersion": 1,
  "id": "yukicompanion",
  "version": "\${version}",
  "name": "Yuki Companion",
  "description": "Adds four distinct sculpted anime companions (Yuki, Sarah, Hana, Luna) with unique heights, silhouettes, personalities, dynamic hair & skirt physics, custom 2-block Wardrobe, fitted 3D armor, and rich AI.",
  "authors": ["YukiCompanion"],
  "license": "MIT",
  "environment": "*",
  "entrypoints": {
    "main": [
      "com.yukicompanion.YukiCompanionMod"
    ],
    "client": [
      "com.yukicompanion.client.YukiCompanionClient"
    ]
  },
  "mixins": [
    "yukicompanion.mixins.json"
  ],
  "depends": {
    "fabricloader": ">=0.15.0",
    "minecraft": "~1.20.1",
    "java": ">=17",
    "fabric-api": "*"
  }
}
`,
    },
    {
      path: 'src/main/resources/yukicompanion.mixins.json',
      language: 'json',
      content: `{
  "required": true,
  "minVersion": "0.8",
  "package": "com.yukicompanion.mixin",
  "compatibilityLevel": "JAVA_17",
  "client": [
    "KeyboardInputMixin",
    "LivingEntityRendererMixin",
    "BipedEntityModelMixin",
    "HeldItemRendererMixin"
  ],
  "injectors": {
    "defaultRequire": 1
  }
}
`,
    },
    {
      path: 'src/main/java/com/yukicompanion/mixin/KeyboardInputMixin.java',
      language: 'java',
      content: `package com.yukicompanion.mixin;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.entity.YukiEntity;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.fabricmc.fabric.api.networking.v1.PacketByteBufs;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.input.Input;
import net.minecraft.client.input.KeyboardInput;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Freezes player movement AND locks body rotation facing the companion during all 4 interactions
 * (keeping head turning & third-person camera orbit 100% free), and stops on Shift.
 */
@Mixin(KeyboardInput.class)
public abstract class KeyboardInputMixin {
    private boolean yukicompanion$stopSent = false;

    @Inject(method = "tick", at = @At("TAIL"))
    private void yukicompanion$handleInteractionInput(boolean slowDown, float slowDownFactor, CallbackInfo ci) {
        MinecraftClient client = MinecraftClient.getInstance();
        if (client.player == null) return;
        YukiEntity active = YukiEntity.findActiveInteractionFor(client.player);
        if (active == null) {
            yukicompanion$stopSent = false;
            return;
        }
        if (client.options.sneakKey.isPressed()) {
            if (!yukicompanion$stopSent) {
                yukicompanion$stopSent = true;
                ClientPlayNetworking.send(YukiCompanionMod.STOP_INTERACTION_PACKET, PacketByteBufs.empty());
            }
        } else {
            yukicompanion$stopSent = false;
        }
        float lockYaw = YukiEntity.computeInteractionBodyYaw(client.player, active);
        client.player.bodyYaw = lockYaw;
        client.player.prevBodyYaw = lockYaw;

        Input self = (Input) (Object) this;
        self.movementForward = 0.0F;
        self.movementSideways = 0.0F;
        self.pressingForward = false;
        self.pressingBack = false;
        self.pressingLeft = false;
        self.pressingRight = false;
        self.jumping = false;
        self.sneaking = false;
    }
}
`,
    },
    {
      path: 'src/main/java/com/yukicompanion/mixin/LivingEntityRendererMixin.java',
      language: 'java',
      content: `package com.yukicompanion.mixin;

import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.LivingEntityRenderer;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Pins player.bodyYaw & prevBodyYaw facing the companion every render frame so the torso and legs
 * stay completely locked in third-person view while head turning and camera orbit remain free.
 */
@Mixin(LivingEntityRenderer.class)
public abstract class LivingEntityRendererMixin<T extends LivingEntity> {
    @Inject(
        method = "render(Lnet/minecraft/entity/LivingEntity;FFLnet/minecraft/client/util/math/MatrixStack;Lnet/minecraft/client/render/VertexConsumerProvider;I)V",
        at = @At("HEAD")
    )
    private void yukicompanion$lockPlayerBodyYaw(T entity, float yaw, float tickDelta,
                                                 MatrixStack matrices, VertexConsumerProvider vertexConsumers,
                                                 int light, CallbackInfo ci) {
        if (!(entity instanceof PlayerEntity player)) return;
        YukiEntity companion = YukiEntity.findActiveInteractionFor(player);
        if (companion == null) return;
        float lockYaw = YukiEntity.computeInteractionBodyYaw(player, companion);
        player.bodyYaw = lockYaw;
        player.prevBodyYaw = lockYaw;
    }
}
`,
    },
    {
      path: 'src/main/java/com/yukicompanion/mixin/BipedEntityModelMixin.java',
      language: 'java',
      content: `package com.yukicompanion.mixin;

import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.model.ModelPart;
import net.minecraft.client.render.entity.model.BipedEntityModel;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.util.math.MathHelper;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Loops the player's arms and torso in third-person view during Hug, Headpat, Spank, and Squeeze.
 * Keeps torso & legs planted firmly while head rotation stays free.
 */
@Mixin(BipedEntityModel.class)
public abstract class BipedEntityModelMixin<T extends LivingEntity> {
    @Shadow @Final public ModelPart head;
    @Shadow @Final public ModelPart body;
    @Shadow @Final public ModelPart rightArm;
    @Shadow @Final public ModelPart leftArm;
    @Shadow @Final public ModelPart rightLeg;
    @Shadow @Final public ModelPart leftLeg;

    @Inject(method = "setAngles(Lnet/minecraft/entity/LivingEntity;FFFFF)V", at = @At("TAIL"))
    private void yukicompanion$posePlayerInteraction(T livingEntity, float limbAngle, float limbDistance,
                                                     float animationProgress, float headYaw, float headPitch,
                                                     CallbackInfo ci) {
        if (!(livingEntity instanceof PlayerEntity player)) return;
        YukiEntity companion = YukiEntity.findActiveInteractionFor(player);
        if (companion == null) return;

        int mode = companion.getInteractMode();
        int ticks = companion.getInteractTicks();
        if (ticks <= 0) return;

        // Keep torso facing strictly forward and legs planted firmly
        this.body.yaw = 0.0F;
        this.body.roll = 0.0F;
        this.rightLeg.pitch = 0.0F;
        this.rightLeg.yaw = 0.0F;
        this.rightLeg.roll = 0.0F;
        this.leftLeg.pitch = 0.0F;
        this.leftLeg.yaw = 0.0F;
        this.leftLeg.roll = 0.0F;

        float ramp = MathHelper.clamp((float) ticks / (mode == YukiEntity.INTERACT_SPANK ? 8.0F : 16.0F), 0.0F, 1.0F);
        if (mode == YukiEntity.INTERACT_HUG) {
            // Player arms wrap cleanly BELOW Yuki's arms around her waist/lower back
            float hugWave = 0.5F + 0.5F * MathHelper.sin(animationProgress * 0.095F);
            float sqHold = (float) Math.pow(hugWave, 1.35D);
            this.body.pitch = MathHelper.lerp(ramp, this.body.pitch, 0.14F + sqHold * 0.03F);
            this.rightArm.pitch = MathHelper.lerp(ramp, this.rightArm.pitch, -1.16F - sqHold * 0.055F);
            this.rightArm.yaw = MathHelper.lerp(ramp, this.rightArm.yaw, -0.24F - sqHold * 0.04F);
            this.rightArm.roll = MathHelper.lerp(ramp, this.rightArm.roll, 0.04F);
            this.leftArm.pitch = MathHelper.lerp(ramp, this.leftArm.pitch, -1.16F - sqHold * 0.055F);
            this.leftArm.yaw = MathHelper.lerp(ramp, this.leftArm.yaw, 0.24F + sqHold * 0.04F);
            this.leftArm.roll = MathHelper.lerp(ramp, this.leftArm.roll, -0.04F);
        } else if (mode == YukiEntity.INTERACT_HEADPAT) {
            // Raised cleanly ON TOP of her crown (y ≈ 1.65..1.70), gentle slow sweeping pat
            float pat = MathHelper.sin(animationProgress * 0.20F);
            float sweep = MathHelper.sin(animationProgress * 0.10F);
            this.body.pitch = MathHelper.lerp(ramp, this.body.pitch, 0.08F);
            this.rightArm.pitch = MathHelper.lerp(ramp, this.rightArm.pitch, -2.50F + pat * 0.075F);
            this.rightArm.yaw = MathHelper.lerp(ramp, this.rightArm.yaw, -0.22F);
            this.rightArm.roll = MathHelper.lerp(ramp, this.rightArm.roll, 0.28F + sweep * 0.09F);
        } else if (mode == YukiEntity.INTERACT_SPANK) {
            // Crisp 36-tick anticipation + snap + recoil aimed squarely at her pleated skirt / rear
            float u = (float) ((ticks - 1) % 36) / 36.0F;
            float strike = u < 0.27F
                    ? -MathHelper.sin((u / 0.27F) * (float) Math.PI * 0.5F) * 0.72F
                    : u < 0.42F
                        ? MathHelper.sin(((u - 0.27F) / 0.15F) * (float) Math.PI * 0.5F) * 1.15F
                        : MathHelper.cos(((u - 0.42F) / 0.22F) * (float) Math.PI * 0.5F) * 1.15F * Math.max(0.0F, 1.0F - (u - 0.42F) / 0.22F);
            float fwd = Math.max(0.0F, strike);
            this.body.pitch = MathHelper.lerp(ramp, this.body.pitch, 0.14F * Math.max(0.18F, fwd));
            this.rightArm.pitch = MathHelper.lerp(ramp, this.rightArm.pitch, -0.58F - strike * 0.24F);
            this.rightArm.yaw = MathHelper.lerp(ramp, this.rightArm.yaw, -0.40F - fwd * 0.04F);
            this.rightArm.roll = MathHelper.lerp(ramp, this.rightArm.roll, 0.04F);
        } else if (mode == YukiEntity.INTERACT_SQUEEZE) {
            // Straight, level, symmetrical hands resting cleanly on bust with dual-phase hypnotic press
            float sqWave = 0.5F + 0.5F * MathHelper.sin(animationProgress * 0.095F);
            float sqU = MathHelper.clamp((sqWave - 0.18F) / 0.64F, 0.0F, 1.0F);
            float pressHold = sqU * sqU * (3.0F - 2.0F * sqU);
            this.body.pitch = MathHelper.lerp(ramp, this.body.pitch, 0.04F + pressHold * 0.014F);
            this.rightArm.pitch = MathHelper.lerp(ramp, this.rightArm.pitch, -1.44F - pressHold * 0.042F);
            this.rightArm.yaw = MathHelper.lerp(ramp, this.rightArm.yaw, -0.38F);
            this.rightArm.roll = MathHelper.lerp(ramp, this.rightArm.roll, 0.0F);
            this.leftArm.pitch = MathHelper.lerp(ramp, this.leftArm.pitch, -1.44F - pressHold * 0.042F);
            this.leftArm.yaw = MathHelper.lerp(ramp, this.leftArm.yaw, 0.38F);
            this.leftArm.roll = MathHelper.lerp(ramp, this.leftArm.roll, 0.0F);
        } else if (mode == YukiEntity.INTERACT_THIGH_STROKE) {
            // Smooth romantic one-knee kneel with silky vertical bare-thigh caress (64-tick cycle)
            float u = ((float) ((companion.getInteractTicks() - 1) % 64)) / 64.0F;
            float stroke = u < 0.42F
                    ? 0.5F - 0.5F * MathHelper.cos((u / 0.42F) * (float) Math.PI)
                    : u < 0.62F
                        ? 0.96F + 0.04F * MathHelper.sin(((u - 0.42F) / 0.20F) * (float) Math.PI * 2.0F)
                        : u < 0.94F
                            ? 0.5F + 0.5F * MathHelper.cos(((u - 0.62F) / 0.32F) * (float) Math.PI)
                            : 0.0F;
            float dropPx = 4.6F * ramp;
            this.head.pivotY += dropPx;
            this.body.pivotY += dropPx;
            this.rightArm.pivotY += dropPx;
            this.leftArm.pivotY += dropPx;
            this.rightLeg.pitch = MathHelper.lerp(ramp, this.rightLeg.pitch, -0.88F);
            this.leftLeg.pitch = MathHelper.lerp(ramp, this.leftLeg.pitch, 1.02F);
            this.body.pitch = MathHelper.lerp(ramp, this.body.pitch, 0.22F + stroke * 0.025F);
            this.head.pitch = MathHelper.lerp(ramp, this.head.pitch, -0.34F - stroke * 0.025F);
            this.rightArm.pitch = MathHelper.lerp(ramp, this.rightArm.pitch, -0.96F - stroke * 0.28F);
            this.rightArm.yaw = MathHelper.lerp(ramp, this.rightArm.yaw, -0.21F + stroke * 0.04F);
            this.rightArm.roll = MathHelper.lerp(ramp, this.rightArm.roll, 0.04F);
            this.leftArm.pitch = MathHelper.lerp(ramp, this.leftArm.pitch, -1.04F - stroke * 0.02F);
            this.leftArm.yaw = MathHelper.lerp(ramp, this.leftArm.yaw, 0.24F);
            this.leftArm.roll = MathHelper.lerp(ramp, this.leftArm.roll, -0.04F);
        }
    }
}
`,
    },
    {
      path: 'src/main/java/com/yukicompanion/mixin/HeldItemRendererMixin.java',
      language: 'java',
      content: `package com.yukicompanion.mixin;

import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.network.AbstractClientPlayerEntity;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.item.HeldItemRenderer;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.item.ItemStack;
import net.minecraft.util.Arm;
import net.minecraft.util.Hand;
import net.minecraft.util.math.MathHelper;
import net.minecraft.util.math.RotationAxis;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Renders smooth animated player arms in first-person view for all 5 looping interactions:
 * Hug (slow warm embrace), Headpat (slow gentle pat), Spank (crisp 36-tick tap),
 * Squeeze (steady symmetrical hands resting squarely on her chest),
 * and Thigh Stroke (silky vertical bare-thigh caress gliding toward her pleated skirt hem).
 */
@Mixin(HeldItemRenderer.class)
public abstract class HeldItemRendererMixin {
    @Shadow
    private void renderArmHoldingItem(MatrixStack matrices, VertexConsumerProvider vertexConsumers,
                                      int light, float equipProgress, float swingProgress, Arm arm) {
        throw new AssertionError();
    }

    @Inject(method = "renderFirstPersonItem", at = @At("HEAD"), cancellable = true)
    private void yukicompanion$renderInteractionArms(AbstractClientPlayerEntity player, float tickDelta, float pitch,
                                                     Hand hand, float swingProgress, ItemStack item,
                                                     float equipProgress, MatrixStack matrices,
                                                     VertexConsumerProvider vertexConsumers, int light,
                                                     CallbackInfo ci) {
        YukiEntity companion = YukiEntity.findActiveInteractionFor(player);
        if (companion == null) return;

        // Draw custom arms once on MAIN_HAND and suppress distracting offhand item while interacting
        if (hand == Hand.OFF_HAND) {
            ci.cancel();
            return;
        }

        int mode = companion.getInteractMode();
        float t = (float) companion.getInteractTicks() + tickDelta;
        float ramp = MathHelper.clamp(t / (mode == YukiEntity.INTERACT_SPANK ? 7.0F : 16.0F), 0.0F, 1.0F);

        if (mode == YukiEntity.INTERACT_HUG) {
            float breathe = MathHelper.sin(t * 0.095F);
            // Right arm wrapping slowly inward around waist height
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, 0.18F, -0.18F - breathe * 0.014F),
                    MathHelper.lerp(ramp, -0.32F, -0.10F + breathe * 0.010F),
                    MathHelper.lerp(ramp, 0.10F, -0.14F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(22.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees(8.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(10.0F * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.RIGHT);
            matrices.pop();

            // Left arm wrapping slowly inward around waist height
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, -0.18F, 0.18F + breathe * 0.014F),
                    MathHelper.lerp(ramp, -0.32F, -0.10F + breathe * 0.010F),
                    MathHelper.lerp(ramp, 0.10F, -0.14F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(-22.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees(8.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(-10.0F * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.LEFT);
            matrices.pop();
        } else if (mode == YukiEntity.INTERACT_HEADPAT) {
            float pat = MathHelper.sin(t * 0.20F);
            float sweep = MathHelper.sin(t * 0.10F);
            matrices.push();
            matrices.translate(
                    -0.14F + sweep * 0.042F,
                    0.26F + pat * 0.022F,
                    -0.22F - Math.abs(pat) * 0.015F);
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(16.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees((-22.0F + pat * 5.0F) * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(20.0F * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.RIGHT);
            matrices.pop();
        } else if (mode == YukiEntity.INTERACT_SPANK) {
            float u = ((t - 1.0F) % 36.0F + 36.0F) % 36.0F / 36.0F;
            float strike = u < 0.27F
                    ? -MathHelper.sin((u / 0.27F) * (float) Math.PI * 0.5F) * 0.72F
                    : u < 0.42F
                        ? MathHelper.sin(((u - 0.27F) / 0.15F) * (float) Math.PI * 0.5F) * 1.15F
                        : MathHelper.cos(((u - 0.42F) / 0.22F) * (float) Math.PI * 0.5F) * 1.15F * Math.max(0.0F, 1.0F - (u - 0.42F) / 0.22F);
            float fwd = Math.max(0.0F, strike);
            matrices.push();
            matrices.translate(
                    -0.10F + strike * 0.055F,
                    -0.14F - strike * 0.095F,
                    -0.10F - fwd * 0.28F);
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees((-16.0F - strike * 26.0F) * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(20.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees((6.0F + strike * 18.0F) * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.RIGHT);
            matrices.pop();
        } else if (mode == YukiEntity.INTERACT_SQUEEZE) {
            // Even, straight, symmetrical, level hands resting squarely at bust height with hypnotic press-hold
            float sqWave = 0.5F + 0.5F * MathHelper.sin(t * 0.095F);
            float sqU = MathHelper.clamp((sqWave - 0.18F) / 0.64F, 0.0F, 1.0F);
            float pressHold = sqU * sqU * (3.0F - 2.0F * sqU);
            // Right hand
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, 0.02F, -0.22F),
                    MathHelper.lerp(ramp, -0.26F, -0.02F),
                    MathHelper.lerp(ramp, 0.08F, -0.28F - pressHold * 0.032F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(18.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees((-2.0F + pressHold * 3.0F) * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(0.0F));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.RIGHT);
            matrices.pop();

            // Left hand (exact mirror symmetry)
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, -0.02F, 0.22F),
                    MathHelper.lerp(ramp, -0.26F, -0.02F),
                    MathHelper.lerp(ramp, 0.08F, -0.28F - pressHold * 0.032F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(-18.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees((-2.0F + pressHold * 3.0F) * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(0.0F));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.LEFT);
            matrices.pop();
        } else if (mode == YukiEntity.INTERACT_THIGH_STROKE) {
            // First-person silky vertical bare-thigh caress gliding right beneath her pleated skirt edge (64-tick cycle)
            float u = ((t - 1.0F) % 64.0F + 64.0F) % 64.0F / 64.0F;
            float stroke = u < 0.42F
                    ? 0.5F - 0.5F * MathHelper.cos((u / 0.42F) * (float) Math.PI)
                    : u < 0.62F
                        ? 0.96F + 0.04F * MathHelper.sin(((u - 0.42F) / 0.20F) * (float) Math.PI * 2.0F)
                        : u < 0.94F
                            ? 0.5F + 0.5F * MathHelper.cos(((u - 0.62F) / 0.32F) * (float) Math.PI)
                            : 0.0F;
            float brush = MathHelper.sin((t / 20.0F) * 5.0F) * (u >= 0.40F && u < 0.64F ? 0.012F : 0.0F);
            // Right hand strokes smoothly upward along bare thigh & lingers gently under skirt edge
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, 0.08F, -0.22F + brush),
                    MathHelper.lerp(ramp, -0.38F, -0.28F + stroke * 0.22F),
                    MathHelper.lerp(ramp, 0.12F, -0.22F - stroke * 0.10F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(22.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees((12.0F - stroke * 18.0F) * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees((-6.0F + brush * 120.0F) * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.RIGHT);
            matrices.pop();

            // Left hand rests warmly steadying her outer right thigh/stocking cuff
            matrices.push();
            matrices.translate(
                    MathHelper.lerp(ramp, -0.08F, 0.26F),
                    MathHelper.lerp(ramp, -0.38F, -0.26F + stroke * 0.015F),
                    MathHelper.lerp(ramp, 0.12F, -0.20F));
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(-22.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees(10.0F * ramp));
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(6.0F * ramp));
            this.renderArmHoldingItem(matrices, vertexConsumers, light, 0.0F, 0.0F, Arm.LEFT);
            matrices.pop();
        }

        ci.cancel();
    }
}
`,
    },
    {
      path: 'src/main/resources/assets/yukicompanion/lang/ru_ru.json',
      language: 'json',
      content: `{
  "entity.yukicompanion.yuki": "Юки",
  "entity.yukicompanion.sara": "Сара",
  "entity.yukicompanion.hana": "Хана",
  "entity.yukicompanion.luna": "Луна",
  "item.yukicompanion.yuki_spawn_egg": "Яйцо призыва Юки",
  "item.yukicompanion.sara_spawn_egg": "Яйцо призыва Сары",
  "item.yukicompanion.hana_spawn_egg": "Яйцо призыва Ханы",
  "item.yukicompanion.luna_spawn_egg": "Яйцо призыва Луны",
  "block.yukicompanion.wardrobe": "Шкафчик (гардероб)",
  "item.yukicompanion.wardrobe": "Шкафчик (гардероб)",
  "item.yukicompanion.home_hammer": "Молоток дома",
  "message.yukicompanion.tamed": "Компаньон теперь следует за тобой!",
  "message.yukicompanion.sit": "Остаётся ждать здесь.",
  "message.yukicompanion.follow": "Снова идёт с тобой.",
  "message.yukicompanion.gift": "Смущённо улыбается.",
  "message.yukicompanion.healed": "Чувствует себя лучше!",
  "message.yukicompanion.stockings_on": "Чулки надеты.",
  "message.yukicompanion.stockings_off": "Чулки сняты.",
  "advancement.yukicompanion.root.title": "Юки и сёстры",
  "advancement.yukicompanion.root.desc": "История вашей дружбы и приключений",
  "advancement.yukicompanion.first_meeting.title": "Первая встреча",
  "advancement.yukicompanion.first_meeting.desc": "Познакомься с одной из сестёр",
  "advancement.yukicompanion.first_gift.title": "Знак внимания",
  "advancement.yukicompanion.first_gift.desc": "Подари любимый подарок или угости едой",
  "advancement.yukicompanion.first_hug.title": "Тёплые объятия",
  "advancement.yukicompanion.first_hug.desc": "Обними компаньона через меню действий",
  "advancement.yukicompanion.first_gather.title": "Верная помощница",
  "advancement.yukicompanion.first_gather.desc": "Попроси добыть ресурсы",
  "advancement.yukicompanion.dressed_up.title": "Полная экипировка",
  "advancement.yukicompanion.dressed_up.desc": "Одень компаньона в полный комплект брони",
  "advancement.yukicompanion.sweet_dreams.title": "Спокойной ночи",
  "advancement.yukicompanion.sweet_dreams.desc": "Компаньон лёг отдыхать на кровать",
  "advancement.yukicompanion.true_friends.title": "Лучшие друзья",
  "advancement.yukicompanion.true_friends.desc": "Стань лучшим другом",
  "advancement.yukicompanion.in_love.title": "Влюблённая пара",
  "advancement.yukicompanion.in_love.desc": "Завоюй сердце и дойди до высших отношений"
}
`,
    },
    {
      path: 'src/main/resources/assets/yukicompanion/lang/en_us.json',
      language: 'json',
      content: `{
  "entity.yukicompanion.yuki": "Yuki",
  "entity.yukicompanion.sara": "Sarah",
  "entity.yukicompanion.hana": "Hana",
  "entity.yukicompanion.luna": "Luna",
  "item.yukicompanion.yuki_spawn_egg": "Yuki Spawn Egg",
  "item.yukicompanion.sara_spawn_egg": "Sarah Spawn Egg",
  "item.yukicompanion.hana_spawn_egg": "Hana Spawn Egg",
  "item.yukicompanion.luna_spawn_egg": "Luna Spawn Egg",
  "block.yukicompanion.wardrobe": "Wardrobe",
  "item.yukicompanion.wardrobe": "Wardrobe",
  "item.yukicompanion.home_hammer": "Home Hammer",
  "message.yukicompanion.tamed": "Now following you!",
  "message.yukicompanion.sit": "Will wait right here.",
  "message.yukicompanion.follow": "Following you again.",
  "message.yukicompanion.gift": "Blushes warmly.",
  "message.yukicompanion.healed": "Feels much better!",
  "message.yukicompanion.stockings_on": "Stockings equipped.",
  "message.yukicompanion.stockings_off": "Stockings removed.",
  "advancement.yukicompanion.root.title": "Yuki & Sisters",
  "advancement.yukicompanion.root.desc": "The story of your friendship and adventures",
  "advancement.yukicompanion.first_meeting.title": "First Meeting",
  "advancement.yukicompanion.first_meeting.desc": "Meet one of the companions",
  "advancement.yukicompanion.first_gift.title": "Thoughtful Gift",
  "advancement.yukicompanion.first_gift.desc": "Give a favorite gift or share some food",
  "advancement.yukicompanion.first_hug.title": "Warm Hug",
  "advancement.yukicompanion.first_hug.desc": "Hug a companion from the actions menu",
  "advancement.yukicompanion.first_gather.title": "Helpful Companion",
  "advancement.yukicompanion.first_gather.desc": "Ask a companion to gather resources",
  "advancement.yukicompanion.dressed_up.title": "Fully Geared",
  "advancement.yukicompanion.dressed_up.desc": "Equip a full set of armor",
  "advancement.yukicompanion.sweet_dreams.title": "Sweet Dreams",
  "advancement.yukicompanion.sweet_dreams.desc": "Went to sleep on a bed",
  "advancement.yukicompanion.true_friends.title": "Best Friends",
  "advancement.yukicompanion.true_friends.desc": "Become best friends",
  "advancement.yukicompanion.in_love.title": "In Love",
  "advancement.yukicompanion.in_love.desc": "Reach the highest relationship tier"
}
`,
    },
    {
      path: 'src/main/resources/assets/yukicompanion/models/item/yuki_spawn_egg.json',
      language: 'json',
      content: `{
  "parent": "minecraft:item/generated",
  "textures": {
    "layer0": "yukicompanion:item/yuki_spawn_egg"
  }
}
`,
    },
    {
      path: 'src/main/resources/assets/yukicompanion/models/item/sara_spawn_egg.json',
      language: 'json',
      content: `{
  "parent": "minecraft:item/generated",
  "textures": {
    "layer0": "yukicompanion:item/sara_spawn_egg"
  }
}
`,
    },
    {
      path: 'src/main/resources/assets/yukicompanion/models/item/hana_spawn_egg.json',
      language: 'json',
      content: `{
  "parent": "minecraft:item/generated",
  "textures": {
    "layer0": "yukicompanion:item/hana_spawn_egg"
  }
}
`,
    },
    {
      path: 'src/main/resources/assets/yukicompanion/models/item/luna_spawn_egg.json',
      language: 'json',
      content: `{
  "parent": "minecraft:item/generated",
  "textures": {
    "layer0": "yukicompanion:item/luna_spawn_egg"
  }
}
`,
    },
    {
      path: 'src/main/resources/assets/yukicompanion/models/item/home_hammer.json',
      language: 'json',
      content: `{
  "parent": "minecraft:item/handheld",
  "textures": {
    "layer0": "yukicompanion:item/home_hammer"
  }
}
`,
    },
    {
      path: 'src/main/resources/assets/yukicompanion/models/block/wardrobe_lower.json',
      language: 'json',
      content: `{
  "parent": "minecraft:block/block",
  "textures": {
    "particle": "yukicompanion:block/wardrobe_side",
    "front": "yukicompanion:block/wardrobe_front_lower",
    "side": "yukicompanion:block/wardrobe_side",
    "top": "yukicompanion:block/wardrobe_top"
  },
  "elements": [
    {
      "from": [0.5, 0, 2],
      "to": [15.5, 16, 15],
      "faces": {
        "north": { "texture": "#front", "cullface": "north" },
        "south": { "texture": "#side" },
        "west": { "texture": "#side" },
        "east": { "texture": "#side" },
        "up": { "texture": "#top" },
        "down": { "texture": "#top", "cullface": "down" }
      }
    }
  ]
}
`,
    },
    {
      path: 'src/main/resources/assets/yukicompanion/models/block/wardrobe_upper.json',
      language: 'json',
      content: `{
  "parent": "minecraft:block/block",
  "textures": {
    "particle": "yukicompanion:block/wardrobe_side",
    "front": "yukicompanion:block/wardrobe_front_upper",
    "side": "yukicompanion:block/wardrobe_side",
    "top": "yukicompanion:block/wardrobe_top"
  },
  "elements": [
    {
      "from": [0.5, 0, 2],
      "to": [15.5, 16, 15],
      "faces": {
        "north": { "texture": "#front", "cullface": "north" },
        "south": { "texture": "#side" },
        "west": { "texture": "#side" },
        "east": { "texture": "#side" },
        "up": { "texture": "#top", "cullface": "up" },
        "down": { "texture": "#top" }
      }
    }
  ]
}
`,
    },
    {
      path: 'src/main/resources/assets/yukicompanion/models/item/wardrobe.json',
      language: 'json',
      content: `{
  "parent": "minecraft:block/block",
  "textures": {
    "front_lo": "yukicompanion:block/wardrobe_front_lower",
    "front_hi": "yukicompanion:block/wardrobe_front_upper",
    "side": "yukicompanion:block/wardrobe_side",
    "top": "yukicompanion:block/wardrobe_top"
  },
  "elements": [
    {
      "from": [0.5, 0, 2],
      "to": [15.5, 10, 15],
      "faces": {
        "north": { "texture": "#front_lo" },
        "south": { "texture": "#side" },
        "west": { "texture": "#side" },
        "east": { "texture": "#side" },
        "down": { "texture": "#top" }
      }
    },
    {
      "from": [0.5, 10, 2],
      "to": [15.5, 20, 15],
      "faces": {
        "north": { "texture": "#front_hi" },
        "south": { "texture": "#side" },
        "west": { "texture": "#side" },
        "east": { "texture": "#side" },
        "up": { "texture": "#top" }
      }
    }
  ],
  "display": {
    "gui": { "rotation": [24, 145, 0], "translation": [0, -1, 0], "scale": [0.52, 0.52, 0.52] },
    "ground": { "translation": [0, 2, 0], "scale": [0.35, 0.35, 0.35] },
    "fixed": { "rotation": [0, 180, 0], "scale": [0.45, 0.45, 0.45] },
    "thirdperson_righthand": { "rotation": [75, 45, 0], "translation": [0, 2, 0], "scale": [0.32, 0.32, 0.32] },
    "firstperson_righthand": { "rotation": [0, 135, 0], "translation": [0, 0, 0], "scale": [0.35, 0.35, 0.35] }
  }
}
`,
    },
    {
      path: 'src/main/resources/assets/yukicompanion/blockstates/wardrobe.json',
      language: 'json',
      content: `{
  "variants": {
    "facing=north,half=lower": { "model": "yukicompanion:block/wardrobe_lower" },
    "facing=east,half=lower":  { "model": "yukicompanion:block/wardrobe_lower", "y": 90 },
    "facing=south,half=lower": { "model": "yukicompanion:block/wardrobe_lower", "y": 180 },
    "facing=west,half=lower":  { "model": "yukicompanion:block/wardrobe_lower", "y": 270 },
    "facing=north,half=upper": { "model": "yukicompanion:block/wardrobe_upper" },
    "facing=east,half=upper":  { "model": "yukicompanion:block/wardrobe_upper", "y": 90 },
    "facing=south,half=upper": { "model": "yukicompanion:block/wardrobe_upper", "y": 180 },
    "facing=west,half=upper":  { "model": "yukicompanion:block/wardrobe_upper", "y": 270 }
  }
}
`,
    },
    {
      path: 'src/main/resources/data/yukicompanion/recipes/wardrobe.json',
      language: 'json',
      content: `{
  "type": "minecraft:crafting_shaped",
  "pattern": [
    "PGP",
    "PWP",
    "PWP"
  ],
  "key": {
    "P": { "tag": "minecraft:planks" },
    "W": { "item": "minecraft:white_wool" },
    "G": { "item": "minecraft:gold_ingot" }
  },
  "result": {
    "item": "yukicompanion:wardrobe",
    "count": 1
  }
}
`,
    },
    {
      path: 'src/main/resources/data/yukicompanion/recipes/home_hammer.json',
      language: 'json',
      content: `{
  "type": "minecraft:crafting_shaped",
  "pattern": [
    "IGI",
    " S ",
    " S "
  ],
  "key": {
    "I": { "item": "minecraft:iron_ingot" },
    "G": { "item": "minecraft:gold_ingot" },
    "S": { "item": "minecraft:stick" }
  },
  "result": {
    "item": "yukicompanion:home_hammer",
    "count": 1
  }
}
`,
    },
    {
      path: 'src/main/resources/data/yukicompanion/loot_tables/blocks/wardrobe.json',
      language: 'json',
      content: `{
  "type": "minecraft:block",
  "pools": [
    {
      "rolls": 1,
      "entries": [
        {
          "type": "minecraft:item",
          "name": "yukicompanion:wardrobe",
          "conditions": [
            {
              "condition": "minecraft:block_state_property",
              "block": "yukicompanion:wardrobe",
              "properties": { "half": "lower" }
            }
          ]
        }
      ],
      "conditions": [
        { "condition": "minecraft:survives_explosion" }
      ]
    }
  ]
}
`,
    },
    {
      path: 'src/main/java/com/yukicompanion/YukiCompanionMod.java',
      language: 'java',
      content: `package com.yukicompanion;

import com.yukicompanion.entity.YukiEntity;
import com.yukicompanion.registry.ModBlocks;
import com.yukicompanion.registry.ModEntities;
import com.yukicompanion.registry.ModItems;
import com.yukicompanion.registry.ModScreenHandlers;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.fabricmc.fabric.api.object.builder.v1.entity.FabricDefaultAttributeRegistry;
import net.minecraft.util.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class YukiCompanionMod implements ModInitializer {
    public static final String MOD_ID = "yukicompanion";
    public static final Identifier STOP_INTERACTION_PACKET = new Identifier(MOD_ID, "stop_interaction");
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

    @Override
    public void onInitialize() {
        ModBlocks.register();
        ModEntities.register();
        ModItems.register();
        ModScreenHandlers.register();
        FabricDefaultAttributeRegistry.register(ModEntities.YUKI, YukiEntity.createYukiAttributes());
        FabricDefaultAttributeRegistry.register(ModEntities.SARA, YukiEntity.createYukiAttributes());
        FabricDefaultAttributeRegistry.register(ModEntities.HANA, YukiEntity.createYukiAttributes());
        FabricDefaultAttributeRegistry.register(ModEntities.LUNA, YukiEntity.createYukiAttributes());
        ServerPlayNetworking.registerGlobalReceiver(STOP_INTERACTION_PACKET, (server, player, handler, buf, responseSender) ->
                server.execute(() -> {
                    YukiEntity active = YukiEntity.findActiveInteractionFor(player);
                    if (active != null) {
                        active.clearInteraction();
                    }
                }));
        LOGGER.info("Yuki Companion v1.7.2 initialized for Minecraft 1.20.1 (Yuki + Sarah + Hana + Luna + 1st/3rd-Person Looping Interactions)");
    }
}
`,
    },
    {
      path: 'src/main/java/com/yukicompanion/advancement/YukiAdvancements.java',
      language: 'java',
      content: generateYukiAdvancementsJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/registry/ModBlocks.java',
      language: 'java',
      content: generateModBlocksJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/block/WardrobeBlock.java',
      language: 'java',
      content: generateWardrobeBlockJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/registry/ModScreenHandlers.java',
      language: 'java',
      content: generateModScreenHandlersJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/screen/YukiMenuScreenHandler.java',
      language: 'java',
      content: generateYukiMenuScreenHandlerJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/screen/WardrobeScreenHandler.java',
      language: 'java',
      content: generateWardrobeScreenHandlerJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/client/screen/YukiMenuScreen.java',
      language: 'java',
      content: generateYukiMenuScreenJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/client/screen/WardrobeScreen.java',
      language: 'java',
      content: generateWardrobeScreenJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/client/render/YukiArmorFeatureRenderer.java',
      language: 'java',
      content: generateYukiArmorFeatureRendererJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/client/render/YukiHeldItemFeatureRenderer.java',
      language: 'java',
      content: generateYukiHeldItemFeatureRendererJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/client/render/YukiInspectItemFeatureRenderer.java',
      language: 'java',
      content: generateYukiInspectItemFeatureRendererJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/registry/ModEntities.java',
      language: 'java',
      content: `package com.yukicompanion.registry;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.entity.HanaEntity;
import com.yukicompanion.entity.LunaEntity;
import com.yukicompanion.entity.SaraEntity;
import com.yukicompanion.entity.YukiEntity;
import net.fabricmc.fabric.api.object.builder.v1.entity.FabricEntityTypeBuilder;
import net.minecraft.entity.EntityDimensions;
import net.minecraft.entity.EntityType;
import net.minecraft.entity.SpawnGroup;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.util.Identifier;

public class ModEntities {
    public static final EntityType<YukiEntity> YUKI = Registry.register(
            Registries.ENTITY_TYPE,
            new Identifier(YukiCompanionMod.MOD_ID, "yuki"),
            FabricEntityTypeBuilder.create(SpawnGroup.CREATURE, YukiEntity::new)
                    .dimensions(EntityDimensions.fixed(0.6F, 1.72F))
                    .trackRangeBlocks(64)
                    .build()
    );

    public static final EntityType<SaraEntity> SARA = Registry.register(
            Registries.ENTITY_TYPE,
            new Identifier(YukiCompanionMod.MOD_ID, "sara"),
            FabricEntityTypeBuilder.create(SpawnGroup.CREATURE, SaraEntity::new)
                    .dimensions(EntityDimensions.fixed(0.6F, 1.72F))
                    .trackRangeBlocks(64)
                    .build()
    );

    public static final EntityType<HanaEntity> HANA = Registry.register(
            Registries.ENTITY_TYPE,
            new Identifier(YukiCompanionMod.MOD_ID, "hana"),
            FabricEntityTypeBuilder.create(SpawnGroup.CREATURE, HanaEntity::new)
                    .dimensions(EntityDimensions.fixed(0.56F, 1.58F))
                    .trackRangeBlocks(64)
                    .build()
    );

    public static final EntityType<LunaEntity> LUNA = Registry.register(
            Registries.ENTITY_TYPE,
            new Identifier(YukiCompanionMod.MOD_ID, "luna"),
            FabricEntityTypeBuilder.create(SpawnGroup.CREATURE, LunaEntity::new)
                    .dimensions(EntityDimensions.fixed(0.62F, 1.80F))
                    .trackRangeBlocks(64)
                    .build()
    );

    public static void register() {
        // Trigger static initialization
    }
}
`,
    },
    {
      path: 'src/main/java/com/yukicompanion/registry/ModItems.java',
      language: 'java',
      content: `package com.yukicompanion.registry;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.item.HomeHammerItem;
import net.fabricmc.fabric.api.item.v1.FabricItemSettings;
import net.fabricmc.fabric.api.itemgroup.v1.ItemGroupEvents;
import net.minecraft.item.BlockItem;
import net.minecraft.item.Item;
import net.minecraft.item.ItemGroups;
import net.minecraft.item.SpawnEggItem;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.util.Identifier;

public class ModItems {
    public static final Item YUKI_SPAWN_EGG = Registry.register(
            Registries.ITEM,
            new Identifier(YukiCompanionMod.MOD_ID, "yuki_spawn_egg"),
            // 0xFFFFFF keeps our custom 16x16 pixel-art egg texture completely untinted
            new SpawnEggItem(ModEntities.YUKI, 0xFFFFFF, 0xFFFFFF, new FabricItemSettings())
    );

    public static final Item SARA_SPAWN_EGG = Registry.register(
            Registries.ITEM,
            new Identifier(YukiCompanionMod.MOD_ID, "sara_spawn_egg"),
            new SpawnEggItem(ModEntities.SARA, 0xFFFFFF, 0xFFFFFF, new FabricItemSettings())
    );

    public static final Item HANA_SPAWN_EGG = Registry.register(
            Registries.ITEM,
            new Identifier(YukiCompanionMod.MOD_ID, "hana_spawn_egg"),
            new SpawnEggItem(ModEntities.HANA, 0xFFFFFF, 0xFFFFFF, new FabricItemSettings())
    );

    public static final Item LUNA_SPAWN_EGG = Registry.register(
            Registries.ITEM,
            new Identifier(YukiCompanionMod.MOD_ID, "luna_spawn_egg"),
            new SpawnEggItem(ModEntities.LUNA, 0xFFFFFF, 0xFFFFFF, new FabricItemSettings())
    );

    public static final Item WARDROBE = Registry.register(
            Registries.ITEM,
            new Identifier(YukiCompanionMod.MOD_ID, "wardrobe"),
            new BlockItem(ModBlocks.WARDROBE, new FabricItemSettings())
    );

    public static final Item HOME_HAMMER = Registry.register(
            Registries.ITEM,
            new Identifier(YukiCompanionMod.MOD_ID, "home_hammer"),
            new HomeHammerItem(new FabricItemSettings().maxCount(1))
    );

    public static void register() {
        ItemGroupEvents.modifyEntriesEvent(ItemGroups.SPAWN_EGGS)
                .register(entries -> {
                    entries.add(YUKI_SPAWN_EGG);
                    entries.add(SARA_SPAWN_EGG);
                    entries.add(HANA_SPAWN_EGG);
                    entries.add(LUNA_SPAWN_EGG);
                });
        ItemGroupEvents.modifyEntriesEvent(ItemGroups.FUNCTIONAL)
                .register(entries -> entries.add(WARDROBE));
        ItemGroupEvents.modifyEntriesEvent(ItemGroups.TOOLS)
                .register(entries -> entries.add(HOME_HAMMER));
    }
}
`,
    },
    {
      path: 'src/main/java/com/yukicompanion/item/HomeHammerItem.java',
      language: 'java',
      content: generateHomeHammerItemJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/entity/YukiEntity.java',
      language: 'java',
      content: generateYukiEntityJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/entity/SaraEntity.java',
      language: 'java',
      content: generateSaraEntityJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/entity/HanaEntity.java',
      language: 'java',
      content: generateHanaEntityJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/entity/LunaEntity.java',
      language: 'java',
      content: generateLunaEntityJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/client/YukiCompanionClient.java',
      language: 'java',
      content: `package com.yukicompanion.client;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.client.render.HanaEntityRenderer;
import com.yukicompanion.client.render.LunaEntityRenderer;
import com.yukicompanion.client.render.SaraEntityRenderer;
import com.yukicompanion.client.render.YukiEntityRenderer;
import com.yukicompanion.client.screen.WardrobeScreen;
import com.yukicompanion.client.screen.YukiMenuScreen;
import com.yukicompanion.registry.ModEntities;
import com.yukicompanion.registry.ModScreenHandlers;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.rendering.v1.EntityRendererRegistry;
import net.fabricmc.fabric.api.resource.ResourceManagerHelper;
import net.fabricmc.fabric.api.resource.SimpleSynchronousResourceReloadListener;
import net.minecraft.client.gui.screen.ingame.HandledScreens;
import net.minecraft.resource.ResourceManager;
import net.minecraft.resource.ResourceType;
import net.minecraft.util.Identifier;

public class YukiCompanionClient implements ClientModInitializer {
    @Override
    public void onInitializeClient() {
        EntityRendererRegistry.register(ModEntities.YUKI, YukiEntityRenderer::new);
        EntityRendererRegistry.register(ModEntities.SARA, SaraEntityRenderer::new);
        EntityRendererRegistry.register(ModEntities.HANA, HanaEntityRenderer::new);
        EntityRendererRegistry.register(ModEntities.LUNA, LunaEntityRenderer::new);
        HandledScreens.register(ModScreenHandlers.YUKI_MENU, YukiMenuScreen::new);
        HandledScreens.register(ModScreenHandlers.WARDROBE_MENU, WardrobeScreen::new);

        ResourceManagerHelper.get(ResourceType.CLIENT_RESOURCES).registerReloadListener(
                new SimpleSynchronousResourceReloadListener() {
                    private final Identifier id = new Identifier(YukiCompanionMod.MOD_ID, "rig_reloader");

                    @Override
                    public Identifier getFabricId() {
                        return id;
                    }

                    @Override
                    public void reload(ResourceManager manager) {
                        YukiRigData.invalidate();
                    }
                }
        );
    }
}
`,
    },
    {
      path: 'src/main/java/com/yukicompanion/client/render/YukiEntityRenderer.java',
      language: 'java',
      content: `package com.yukicompanion.client.render;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.entity.EntityRendererFactory;
import net.minecraft.client.render.entity.MobEntityRenderer;
import net.minecraft.util.Identifier;

public class YukiEntityRenderer extends MobEntityRenderer<YukiEntity, YukiEntityModel> {
    private static final Identifier WHITE_TEXTURE = new Identifier(
            YukiCompanionMod.MOD_ID, "textures/entity/yuki_white.png");

    public YukiEntityRenderer(EntityRendererFactory.Context context) {
        super(context, new YukiEntityModel(YukiRigData.getOrLoad(), 0), 0.38F);
        this.addFeature(new YukiFaceFeatureRenderer(this));
        this.addFeature(new YukiArmorFeatureRenderer(this));
        this.addFeature(new YukiInspectItemFeatureRenderer(this, context.getHeldItemRenderer()));
        this.addFeature(new YukiHeldItemFeatureRenderer(this, context.getHeldItemRenderer()));
        this.addFeature(new YukiSleepZFeatureRenderer(this));
    }

    @Override
    public Identifier getTexture(YukiEntity entity) {
        return WHITE_TEXTURE;
    }
}
`,
    },
    {
      path: 'src/main/java/com/yukicompanion/client/render/SaraEntityRenderer.java',
      language: 'java',
      content: generateSaraEntityRendererJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/client/render/HanaEntityRenderer.java',
      language: 'java',
      content: generateHanaEntityRendererJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/client/render/LunaEntityRenderer.java',
      language: 'java',
      content: generateLunaEntityRendererJava(),
    },
    {
      path: 'src/main/java/com/yukicompanion/client/render/YukiFaceFeatureRenderer.java',
      language: 'java',
      content: `package com.yukicompanion.client.render;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.OverlayTexture;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.client.render.VertexConsumer;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.feature.FeatureRenderer;
import net.minecraft.client.render.entity.feature.FeatureRendererContext;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.util.Identifier;
import org.joml.Matrix3f;
import org.joml.Matrix4f;

public class YukiFaceFeatureRenderer extends FeatureRenderer<YukiEntity, YukiEntityModel> {
    // [variant: 0=yuki, 1=sara, 2=hana, 3=luna][slot: 0=idle, 1=half, 2=closed, 3=happy, 4=combat, 5=shy, 6=hurt, 7=sleepy]
    private static final Identifier[][] FACES = {
            {
                    id("face_idle.png"), id("face_blink_half.png"), id("face_blink_closed.png"),
                    id("face_happy.png"), id("face_combat.png"), id("face_shy.png"),
                    id("face_hurt.png"), id("face_sleepy.png")
            },
            {
                    id("sara_face_idle.png"), id("sara_face_blink_half.png"), id("sara_face_blink_closed.png"),
                    id("sara_face_happy.png"), id("sara_face_combat.png"), id("sara_face_shy.png"),
                    id("sara_face_hurt.png"), id("sara_face_sleepy.png")
            },
            {
                    id("hana_face_idle.png"), id("hana_face_blink_half.png"), id("hana_face_blink_closed.png"),
                    id("hana_face_happy.png"), id("hana_face_combat.png"), id("hana_face_shy.png"),
                    id("hana_face_hurt.png"), id("hana_face_sleepy.png")
            },
            {
                    id("luna_face_idle.png"), id("luna_face_blink_half.png"), id("luna_face_blink_closed.png"),
                    id("luna_face_happy.png"), id("luna_face_combat.png"), id("luna_face_shy.png"),
                    id("luna_face_hurt.png"), id("luna_face_sleepy.png")
            }
    };

    public YukiFaceFeatureRenderer(FeatureRendererContext<YukiEntity, YukiEntityModel> context) {
        super(context);
    }

    private static Identifier id(String name) {
        return new Identifier(YukiCompanionMod.MOD_ID, "textures/entity/" + name);
    }

    private Identifier resolveFace(YukiEntity entity) {
        int v = Math.max(0, Math.min(3, entity.getVariantId()));
        Identifier[] set = FACES[v];
        if (entity.getBedMode() == YukiEntity.BED_SLEEP) {
            return set[2];
        }
        int expr = entity.getExpression();
        if (expr == YukiEntity.EXPR_HAPPY) return set[3];
        if (expr == YukiEntity.EXPR_COMBAT) return set[4];
        if (expr == YukiEntity.EXPR_SHY) return set[5];
        if (expr == YukiEntity.EXPR_HURT) return set[6];
        if (expr == YukiEntity.EXPR_SLEEPY) return set[7];

        int blink = entity.getBlinkPhase();
        if (blink == 1) return set[1];
        if (blink == 2) return set[2];
        return set[0];
    }

    @Override
    public void render(MatrixStack matrices, VertexConsumerProvider vertexConsumers, int light,
                       YukiEntity entity, float limbAngle, float limbDistance,
                       float tickDelta, float animationProgress, float headYaw, float headPitch) {
        YukiRigData rig = this.getContextModel().getRigData();
        if (!rig.valid) return;

        Identifier faceTex = resolveFace(entity);
        VertexConsumer consumer = vertexConsumers.getBuffer(RenderLayer.getEntityTranslucent(faceTex));
        int overlay = OverlayTexture.packUv(
                OverlayTexture.getU(0.0F),
                OverlayTexture.getV(entity.hurtTime > 0 || entity.deathTime > 0));

        matrices.push();
        this.getContextModel().transformToHead(matrices);

        Matrix4f posMat = matrices.peek().getPositionMatrix();
        Matrix3f normMat = matrices.peek().getNormalMatrix();

        // Upright Three.js head space: +X = screen right (u=1), -X = screen left (u=0), +Z = front
        float minX = rig.faceMinX;
        float maxX = rig.faceMaxX;
        float minY = rig.faceMinY;
        float maxY = rig.faceMaxY;
        float z = rig.faceZ + 0.0005F;

        consumer.vertex(posMat, minX, maxY, z).color(255, 255, 255, 255)
                .texture(0.0F, 0.0F).overlay(overlay).light(light)
                .normal(normMat, 0.0F, 0.0F, 1.0F).next();
        consumer.vertex(posMat, minX, minY, z).color(255, 255, 255, 255)
                .texture(0.0F, 1.0F).overlay(overlay).light(light)
                .normal(normMat, 0.0F, 0.0F, 1.0F).next();
        consumer.vertex(posMat, maxX, minY, z).color(255, 255, 255, 255)
                .texture(1.0F, 1.0F).overlay(overlay).light(light)
                .normal(normMat, 0.0F, 0.0F, 1.0F).next();
        consumer.vertex(posMat, maxX, maxY, z).color(255, 255, 255, 255)
                .texture(1.0F, 0.0F).overlay(overlay).light(light)
                .normal(normMat, 0.0F, 0.0F, 1.0F).next();

        matrices.pop();
    }
}
`,
    },
    {
      path: 'src/main/java/com/yukicompanion/client/render/YukiSleepZFeatureRenderer.java',
      language: 'java',
      content: `package com.yukicompanion.client.render;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.render.OverlayTexture;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.client.render.VertexConsumer;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.feature.FeatureRenderer;
import net.minecraft.client.render.entity.feature.FeatureRendererContext;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.MathHelper;
import net.minecraft.util.math.RotationAxis;
import org.joml.Matrix3f;
import org.joml.Matrix4f;

/**
 * Renders animated floating "Z" billboard glyphs rising above a sleeping companion's head.
 */
public class YukiSleepZFeatureRenderer extends FeatureRenderer<YukiEntity, YukiEntityModel> {
    private static final Identifier SLEEP_Z_TEX = new Identifier(
            YukiCompanionMod.MOD_ID, "textures/particle/sleep_z.png");
    private static final int Z_COUNT = 3;

    public YukiSleepZFeatureRenderer(FeatureRendererContext<YukiEntity, YukiEntityModel> context) {
        super(context);
    }

    @Override
    public void render(MatrixStack matrices, VertexConsumerProvider vertexConsumers, int light,
                       YukiEntity entity, float limbAngle, float limbDistance,
                       float tickDelta, float animationProgress, float headYaw, float headPitch) {
        if (entity.getBedMode() != YukiEntity.BED_SLEEP) return;

        VertexConsumer consumer = vertexConsumers.getBuffer(RenderLayer.getEntityTranslucent(SLEEP_Z_TEX));
        float tBase = animationProgress / 20.0F;
        int fullLight = 0xF000F0;

        for (int i = 0; i < Z_COUNT; i++) {
            float cycle = (tBase * 0.42F + i / (float) Z_COUNT) % 1.0F;
            float riseY = 0.88F + cycle * 0.72F;
            float swayX = MathHelper.sin(tBase * 1.8F + i * 2.1F) * (0.06F + cycle * 0.08F);
            float driftZ = -0.58F + MathHelper.cos(tBase * 1.3F + i * 1.7F) * 0.05F;
            float size = (0.065F + cycle * 0.085F);
            float fadeIn = MathHelper.clamp(cycle / 0.18F, 0.0F, 1.0F);
            float fadeOut = MathHelper.clamp((1.0F - cycle) / 0.25F, 0.0F, 1.0F);
            int alpha = Math.round(235.0F * fadeIn * fadeOut);
            if (alpha <= 4) continue;

            matrices.push();
            this.getContextModel().applyRootToThreeSpace(matrices);
            matrices.translate(swayX, riseY, driftZ);
            // Restore world orientation (canceling LivingEntityRenderer's R_y(180 - bodyYaw) * R_y(180) = R_y(-bodyYaw))
            matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(entity.bodyYaw));
            matrices.multiply(MinecraftClient.getInstance().getEntityRenderDispatcher().getRotation());
            matrices.multiply(RotationAxis.POSITIVE_Z.rotationDegrees(MathHelper.sin(tBase * 2.0F + i) * 10.0F));

            Matrix4f posMat = matrices.peek().getPositionMatrix();
            Matrix3f normMat = matrices.peek().getNormalMatrix();

            consumer.vertex(posMat, -size, -size, 0.0F).color(255, 255, 255, alpha)
                    .texture(0.0F, 1.0F).overlay(OverlayTexture.DEFAULT_UV).light(fullLight)
                    .normal(normMat, 0.0F, 0.0F, 1.0F).next();
            consumer.vertex(posMat, size, -size, 0.0F).color(255, 255, 255, alpha)
                    .texture(1.0F, 1.0F).overlay(OverlayTexture.DEFAULT_UV).light(fullLight)
                    .normal(normMat, 0.0F, 0.0F, 1.0F).next();
            consumer.vertex(posMat, size, size, 0.0F).color(255, 255, 255, alpha)
                    .texture(1.0F, 0.0F).overlay(OverlayTexture.DEFAULT_UV).light(fullLight)
                    .normal(normMat, 0.0F, 0.0F, 1.0F).next();
            consumer.vertex(posMat, -size, size, 0.0F).color(255, 255, 255, alpha)
                    .texture(0.0F, 0.0F).overlay(OverlayTexture.DEFAULT_UV).light(fullLight)
                    .normal(normMat, 0.0F, 0.0F, 1.0F).next();

            matrices.pop();
        }
    }
}
`,
    },
  ];
}

export async function exportModZip(): Promise<Blob> {
  const zip = new JSZip();

  for (const file of getModTextFiles()) {
    zip.file(file.path, file.content);
  }

  // Export live 1:1 sculpted Three.js rig binaries (Yuki + Sarah + Hana + Luna)
  const { bytes: rigBytes } = buildSculptedRigBinary('yuki');
  zip.file('src/main/resources/assets/yukicompanion/models/yuki_rig.bin', rigBytes);
  const { bytes: saraRigBytes } = buildSculptedRigBinary('sara');
  zip.file('src/main/resources/assets/yukicompanion/models/sara_rig.bin', saraRigBytes);
  const { bytes: hanaRigBytes } = buildSculptedRigBinary('hana');
  zip.file('src/main/resources/assets/yukicompanion/models/hana_rig.bin', hanaRigBytes);
  const { bytes: lunaRigBytes } = buildSculptedRigBinary('luna');
  zip.file('src/main/resources/assets/yukicompanion/models/luna_rig.bin', lunaRigBytes);

  // Pure opaque white base texture so vertex colors render at true sRGB intensity
  const whiteCanvas = createWhiteTextureCanvas();
  const whiteBytes = await canvasToPngBytes(whiteCanvas);
  zip.file('src/main/resources/assets/yukicompanion/textures/entity/yuki_white.png', whiteBytes);

  // Custom 16x16 pixel-art spawn egg textures
  const eggCanvas = createSpawnEggCanvas();
  const eggBytes = await canvasToPngBytes(eggCanvas);
  zip.file('src/main/resources/assets/yukicompanion/textures/item/yuki_spawn_egg.png', eggBytes);

  const saraEggCanvas = createSaraSpawnEggCanvas();
  const saraEggBytes = await canvasToPngBytes(saraEggCanvas);
  zip.file('src/main/resources/assets/yukicompanion/textures/item/sara_spawn_egg.png', saraEggBytes);

  const hanaEggCanvas = createHanaSpawnEggCanvas();
  const hanaEggBytes = await canvasToPngBytes(hanaEggCanvas);
  zip.file('src/main/resources/assets/yukicompanion/textures/item/hana_spawn_egg.png', hanaEggBytes);

  const lunaEggCanvas = createLunaSpawnEggCanvas();
  const lunaEggBytes = await canvasToPngBytes(lunaEggCanvas);
  zip.file('src/main/resources/assets/yukicompanion/textures/item/luna_spawn_egg.png', lunaEggBytes);

  // Home Hammer item texture (16x16) & floating sleep "Z" billboard texture (16x16)
  const hammerCanvas = createHomeHammerCanvas();
  const hammerBytes = await canvasToPngBytes(hammerCanvas);
  zip.file('src/main/resources/assets/yukicompanion/textures/item/home_hammer.png', hammerBytes);

  const sleepZCanvas = createSleepZCanvas();
  const sleepZBytes = await canvasToPngBytes(sleepZCanvas);
  zip.file('src/main/resources/assets/yukicompanion/textures/particle/sleep_z.png', sleepZBytes);

  // 2-block Wardrobe block textures
  for (const face of ['front_lower', 'front_upper', 'side', 'top'] as const) {
    const texCanvas = createWardrobeBlockTextureCanvas(face);
    const texBytes = await canvasToPngBytes(texCanvas);
    zip.file(`src/main/resources/assets/yukicompanion/textures/block/wardrobe_${face}.png`, texBytes);
  }

  // All 8 HD 64x64 anime facial expressions & blink frames (Yuki + Sarah + Hana + Luna)
  const { faces } = generateAllTextureCanvases();
  const saraFaces = generateSoraFaceCanvases();
  const hanaFaces = generateHanaFaceCanvases();
  const lunaFaces = generateLunaFaceCanvases();
  for (const expr of FACE_EXPRESSIONS) {
    const faceBytes = await canvasToPngBytes(faces[expr.id]);
    zip.file(
      `src/main/resources/assets/yukicompanion/textures/entity/${expr.fileName}`,
      faceBytes
    );
    const saraFaceBytes = await canvasToPngBytes(saraFaces[expr.id]);
    zip.file(
      `src/main/resources/assets/yukicompanion/textures/entity/sara_${expr.fileName}`,
      saraFaceBytes
    );
    const hanaFaceBytes = await canvasToPngBytes(hanaFaces[expr.id]);
    zip.file(
      `src/main/resources/assets/yukicompanion/textures/entity/hana_${expr.fileName}`,
      hanaFaceBytes
    );
    const lunaFaceBytes = await canvasToPngBytes(lunaFaces[expr.id]);
    zip.file(
      `src/main/resources/assets/yukicompanion/textures/entity/luna_${expr.fileName}`,
      lunaFaceBytes
    );
  }

  return zip.generateAsync({ type: 'blob' });
}
