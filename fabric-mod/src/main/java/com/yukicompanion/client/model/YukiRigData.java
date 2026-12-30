package com.yukicompanion.client.model;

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
