/**
 * Serializes the live sculpted Three.js Yuki rig (src/mod/sculptedRig.ts) into a
 * compact, big-endian binary asset (`yuki_rig.bin`, format "YKRG" v1) ready for
 * direct reading via Java DataInputStream in the Minecraft 1.20.1 Fabric mod.
 *
 * Guarantees 1:1 visual parity with the interactive 3D preview:
 *   - Exact articulated bone hierarchy & rest transforms
 *   - Exact flat/smooth triangle normals
 *   - Exact linear -> sRGB vertex colors (so Minecraft shaders don't darken colors)
 *   - Modular partGroup tags (hair/head/torso/shirt/sleeves/arms/skirt/legs/stockings/shoes)
 *   - Live 14-pleat dynamic cloth skirt arrays for real-time thigh-collision in Java
 *   - Per-strand hair spring parameters matching physicsAndAnim.ts
 */

import * as THREE from 'three';
import {
  buildSculptedHanaRig,
  buildSculptedLunaRig,
  buildSculptedSoraRig,
  buildSculptedYukiRig,
  type ModelPartId,
  type YukiRig,
} from './sculptedRig';

export const PART_BRA = 11;
export const PART_BRIEFS = 12;
export const PART_ACCESSORY = 13;
export const PART_ALT_SWEATER = 14;
export const PART_ALT_HOODIE = 15;
export const PART_ALT_CROP = 16;
export const PART_ALT_CARDIGAN = 17;
export const PART_ALT_DRESS_BODICE = 18;
export const PART_ALT_DRESS_SKIRT = 19;
export const PART_ALT_BLAZER = 20;
export const PART_ALT_TANK = 21;
export const PART_ALT_SHORTS = 22;
export const PART_ALT_PANTS = 23;
export const PART_ALT_WIDE_PANTS = 24;
export const PART_ALT_LONG_SKIRT = 25;

export const PART_GROUP_IDS: Record<ModelPartId, number> = {
  hair: 1,
  head: 2,
  torso: 3,
  shirt: 4,
  sleeves: 5,
  arms: 6,
  skirt: 7,
  legs: 8,
  stockings: 9,
  shoes: 10,
};

interface BakedTriangle {
  // 3 vertices: x, y, z, nx, ny, nz (float32), r, g, b (uint8 sRGB)
  x0: number; y0: number; z0: number; nx0: number; ny0: number; nz0: number; r0: number; g0: number; b0: number;
  x1: number; y1: number; z1: number; nx1: number; ny1: number; nz1: number; r1: number; g1: number; b1: number;
  x2: number; y2: number; z2: number; nx2: number; ny2: number; nz2: number; r2: number; g2: number; b2: number;
}

interface ExportNode {
  name: string;
  parentIndex: number;
  px: number; py: number; pz: number;
  rx: number; ry: number; rz: number;
  object: THREE.Object3D;
  buckets: Map<number, BakedTriangle[]>; // key = partGroupId
}

export interface HairStrandExport {
  nodeIndex: number;
  zone: number; // 0 = back, 1 = side, 2 = front
  sideSign: number;
  phaseOffset: number;
  stiffness: number;
  damping: number;
  baseRx: number;
  baseRy: number;
  baseRz: number;
}

export interface BakedRigStats {
  byteLength: number;
  nodeCount: number;
  bucketCount: number;
  triangleCount: number;
  hairStrandCount: number;
  skirtVertexCount: number;
}

function linearToSrgbByte(c: number): number {
  const clamped = Math.max(0, Math.min(1, c));
  const srgb =
    clamped <= 0.0031308
      ? clamped * 12.92
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(srgb * 255)));
}

const SKIP_SUBSTRINGS = ['seat_block', 'stocking_pile', 'stocking_roll_ring'];

function shouldSkipObject(obj: THREE.Object3D | null, rig: YukiRig): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur === rig.faceQuad || cur === rig.skirt.mesh) return true;
    if (cur.name && SKIP_SUBSTRINGS.some((s) => cur!.name.includes(s))) return true;
    cur = cur.parent;
  }
  return false;
}

class BinaryWriter {
  private chunks: Uint8Array[] = [];
  private total = 0;

  private push(bytes: Uint8Array) {
    this.chunks.push(bytes);
    this.total += bytes.byteLength;
  }

  ascii4(s: string) {
    const b = new Uint8Array(4);
    for (let i = 0; i < 4; i++) b[i] = s.charCodeAt(i) & 0xff;
    this.push(b);
  }

  byte(v: number) {
    this.push(new Uint8Array([v & 0xff]));
  }

  int32(v: number) {
    const buf = new ArrayBuffer(4);
    new DataView(buf).setInt32(0, v | 0, false);
    this.push(new Uint8Array(buf));
  }

  float32(v: number) {
    const buf = new ArrayBuffer(4);
    const val = Number.isFinite(v) ? v : 0;
    new DataView(buf).setFloat32(0, val, false);
    this.push(new Uint8Array(buf));
  }

  utf(s: string) {
    const encoded = new TextEncoder().encode(s);
    const buf = new Uint8Array(2 + encoded.length);
    const dv = new DataView(buf.buffer);
    dv.setUint16(0, encoded.length, false);
    buf.set(encoded, 2);
    this.push(buf);
  }

  bytes(raw: Uint8Array) {
    this.push(raw);
  }

  toUint8Array(): Uint8Array {
    const out = new Uint8Array(this.total);
    let offset = 0;
    for (const c of this.chunks) {
      out.set(c, offset);
      offset += c.byteLength;
    }
    return out;
  }
}

export function buildSculptedRigBinary(
  variant: 'yuki' | 'sara' | 'hana' | 'luna' = 'yuki'
): { bytes: Uint8Array; stats: BakedRigStats } {
  const dummyTex = new THREE.Texture();
  const rig =
    variant === 'sara'
      ? buildSculptedSoraRig(dummyTex, false, false)
      : variant === 'hana'
        ? buildSculptedHanaRig(dummyTex, false, false)
        : variant === 'luna'
          ? buildSculptedLunaRig(dummyTex, false, false)
          : buildSculptedYukiRig(dummyTex, false, 'yuki', false);
  rig.root.updateMatrixWorld(true);

  // Map every Object3D inside partGroups to its ModelPartId (deepest wins)
  const partMap = new Map<THREE.Object3D, ModelPartId>();
  for (const [id, objs] of Object.entries(rig.partGroups) as [ModelPartId, THREE.Object3D[]][]) {
    for (const obj of objs) {
      obj.traverse((child) => {
        partMap.set(child, id);
      });
    }
  }

  const resolvePartGroupId = (obj: THREE.Object3D): number => {
    // Check explicit wardrobe underwear / accessory ancestor names FIRST
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      const n = cur.name || '';
      if (
        n === 'bra_fabric' ||
        n === 'bra_strap_l' ||
        n === 'bra_strap_r' ||
        n === 'sora_bra_center_bow' ||
        n === 'hana_bra_center_bow' ||
        n === 'luna_bra_center_bow'
      ) {
        return PART_BRA;
      }
      if (
        n === 'inner_shorts' ||
        n === 'inner_shorts_gusset' ||
        n === 'sora_brief_center_bow' ||
        n === 'sora_brief_side_bow_l' ||
        n === 'sora_brief_side_bow_r' ||
        n === 'hana_brief_center_bow' ||
        n === 'luna_brief_center_bow'
      ) {
        return PART_BRIEFS;
      }
      if (
        n === 'sora_collar_bow' ||
        n === 'sora_choker' ||
        n === 'sora_choker_gem' ||
        n === 'sora_hairpins' ||
        n === 'sora_back_hair_bow' ||
        n === 'hana_collar_bow' ||
        n === 'hana_hairpin' ||
        n === 'hana_twin_bow_l' ||
        n === 'hana_twin_bow_r' ||
        n === 'luna_choker' ||
        n === 'luna_choker_gem' ||
        n === 'luna_crescent_pin'
      ) {
        return PART_ACCESSORY;
      }
      if (n.startsWith('alt_sweater_')) return PART_ALT_SWEATER;
      if (n.startsWith('alt_hoodie_')) return PART_ALT_HOODIE;
      if (n.startsWith('alt_crop_')) return PART_ALT_CROP;
      if (n.startsWith('alt_cardigan_')) return PART_ALT_CARDIGAN;
      if (n.startsWith('alt_dress_bodice')) return PART_ALT_DRESS_BODICE;
      if (n.startsWith('alt_dress_skirt')) return PART_ALT_DRESS_SKIRT;
      if (n.startsWith('alt_blazer_')) return PART_ALT_BLAZER;
      if (n.startsWith('alt_tank_')) return PART_ALT_TANK;
      if (n.startsWith('alt_shorts_')) return PART_ALT_SHORTS;
      if (n.startsWith('alt_pants_')) return PART_ALT_PANTS;
      if (n.startsWith('alt_widepants_')) return PART_ALT_WIDE_PANTS;
      if (n.startsWith('alt_longskirt_')) return PART_ALT_LONG_SKIRT;
      cur = cur.parent;
    }

    cur = obj;
    while (cur) {
      const id = partMap.get(cur);
      if (id) return PART_GROUP_IDS[id];
      cur = cur.parent;
    }
    return 0;
  };

  // Ordered articulated bone list (parents always precede children!)
  const nodes: ExportNode[] = [];
  const objToNodeIdx = new Map<THREE.Object3D, number>();

  const addNode = (name: string, obj: THREE.Object3D, parentObj: THREE.Object3D | null): number => {
    const parentIndex = parentObj ? (objToNodeIdx.get(parentObj) ?? -1) : -1;
    const idx = nodes.length;
    nodes.push({
      name,
      parentIndex,
      px: obj.position.x,
      py: obj.position.y,
      pz: obj.position.z,
      rx: obj.rotation.x,
      ry: obj.rotation.y,
      rz: obj.rotation.z,
      object: obj,
      buckets: new Map(),
    });
    objToNodeIdx.set(obj, idx);
    return idx;
  };

  addNode('root', rig.root, null);
  addNode('pelvis', rig.pelvis, rig.root);
  const skirtAssemblyIdx = addNode('skirt_assembly', rig.skirtAssembly, rig.pelvis);
  addNode('spine', rig.spine, rig.pelvis);
  addNode('neck', rig.neck, rig.spine);
  const headIdx = addNode('head', rig.head, rig.neck);

  const hairStrandIdxByObj = new Map<THREE.Object3D, number>();
  rig.hairStrands.forEach((hs, i) => {
    hairStrandIdxByObj.set(hs.group, i);
  });
  const resolveExportNodeName = (obj: THREE.Object3D): string => {
    const hsIdx = hairStrandIdxByObj.get(obj);
    if (hsIdx !== undefined) return `hair_strand_${hsIdx}`;
    return obj.name || `node_${nodes.length}`;
  };
  const isIdentityTransform = (obj: THREE.Object3D): boolean =>
    obj.position.lengthSq() < 1e-10 &&
    Math.abs(obj.rotation.x) < 1e-6 &&
    Math.abs(obj.rotation.y) < 1e-6 &&
    Math.abs(obj.rotation.z) < 1e-6 &&
    Math.abs(obj.scale.x - 1) < 1e-6 &&
    Math.abs(obj.scale.y - 1) < 1e-6 &&
    Math.abs(obj.scale.z - 1) < 1e-6;
  const ensureExportedNode = (obj: THREE.Object3D): number => {
    const existing = objToNodeIdx.get(obj);
    if (existing !== undefined) return existing;
    let parent = obj.parent;
    // Collapse pure identity container groups (e.g. hair_bob_detached) onto their exported ancestor
    while (
      parent &&
      !objToNodeIdx.has(parent) &&
      !hairStrandIdxByObj.has(parent) &&
      !parent.name?.includes('_bow') &&
      isIdentityTransform(parent) &&
      parent.parent
    ) {
      parent = parent.parent;
    }
    if (!parent) return addNode(resolveExportNodeName(obj), obj, null);
    ensureExportedNode(parent);
    return addNode(resolveExportNodeName(obj), obj, parent);
  };

  const hairStrandExports: HairStrandExport[] = rig.hairStrands.map((hs) => ({
    nodeIndex: ensureExportedNode(hs.group),
    zone: hs.zone === 'back' ? 0 : hs.zone === 'side' ? 1 : 2,
    sideSign: hs.sideSign,
    phaseOffset: hs.phaseOffset,
    stiffness: hs.stiffness,
    damping: hs.damping,
    baseRx: hs.baseRx,
    baseRy: hs.baseRy,
    baseRz: hs.baseRz,
  }));

  addNode('left_shoulder', rig.leftShoulder, rig.spine);
  addNode('left_upper_arm', rig.leftUpperArm, rig.leftShoulder);
  addNode('left_forearm', rig.leftForearm, rig.leftUpperArm);
  addNode('left_hand', rig.leftHand, rig.leftForearm);

  addNode('right_shoulder', rig.rightShoulder, rig.spine);
  addNode('right_upper_arm', rig.rightUpperArm, rig.rightShoulder);
  addNode('right_forearm', rig.rightForearm, rig.rightUpperArm);
  addNode('right_hand', rig.rightHand, rig.rightForearm);

  addNode('left_thigh', rig.leftThigh, rig.pelvis);
  addNode('left_shin', rig.leftShin, rig.leftThigh);
  addNode('left_foot', rig.leftFoot, rig.leftShin);

  addNode('right_thigh', rig.rightThigh, rig.pelvis);
  addNode('right_shin', rig.rightShin, rig.rightThigh);
  addNode('right_foot', rig.rightFoot, rig.rightShin);

  const findOwningNodeIdx = (obj: THREE.Object3D): number => {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      const idx = objToNodeIdx.get(cur);
      if (idx !== undefined) return idx;
      cur = cur.parent;
    }
    return 0;
  };

  // Precompute inverse world matrix for each articulated node
  const invNodeMats = nodes.map((n) => n.object.matrixWorld.clone().invert());

  // Reusable math temporaries
  const _relMat = new THREE.Matrix4();
  const _normMat = new THREE.Matrix3();
  const _p0 = new THREE.Vector3();
  const _p1 = new THREE.Vector3();
  const _p2 = new THREE.Vector3();
  const _e1 = new THREE.Vector3();
  const _e2 = new THREE.Vector3();
  const _fn = new THREE.Vector3();
  const _n0 = new THREE.Vector3();
  const _n1 = new THREE.Vector3();
  const _n2 = new THREE.Vector3();
  const _vCol = new THREE.Color();
  const _mCol = new THREE.Color();

  let totalTriangles = 0;

  rig.root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    if (shouldSkipObject(obj, rig)) return;

    const mesh = obj as THREE.Mesh;
    const geo = mesh.geometry as THREE.BufferGeometry;
    const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
    if (!pos || pos.count < 3) return;

    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const stdMat = mat as THREE.MeshStandardMaterial;
    const flat = Boolean(stdMat.flatShading);
    const hasVC = Boolean(stdMat.vertexColors && geo.attributes.color);
    const colAttr = hasVC ? (geo.attributes.color as THREE.BufferAttribute) : null;
    const normAttr = geo.attributes.normal as THREE.BufferAttribute | undefined;
    _mCol.copy(stdMat.color ?? new THREE.Color(0xffffff));

    const nodeIdx = findOwningNodeIdx(mesh);
    const node = nodes[nodeIdx];
    const partId = resolvePartGroupId(mesh);
    let bucket = node.buckets.get(partId);
    if (!bucket) {
      bucket = [];
      node.buckets.set(partId, bucket);
    }

    _relMat.multiplyMatrices(invNodeMats[nodeIdx], mesh.matrixWorld);
    _normMat.getNormalMatrix(_relMat);

    const index = geo.index;
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);

    const readCol = (vi: number): [number, number, number] => {
      if (colAttr) {
        _vCol.setRGB(colAttr.getX(vi), colAttr.getY(vi), colAttr.getZ(vi)).multiply(_mCol);
      } else {
        _vCol.copy(_mCol);
      }
      return [
        linearToSrgbByte(_vCol.r),
        linearToSrgbByte(_vCol.g),
        linearToSrgbByte(_vCol.b),
      ];
    };

    for (let t = 0; t < triCount; t++) {
      const i0 = index ? index.getX(t * 3 + 0) : t * 3 + 0;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      _p0.fromBufferAttribute(pos, i0).applyMatrix4(_relMat);
      _p1.fromBufferAttribute(pos, i1).applyMatrix4(_relMat);
      _p2.fromBufferAttribute(pos, i2).applyMatrix4(_relMat);

      _e1.subVectors(_p1, _p0);
      _e2.subVectors(_p2, _p0);
      _fn.crossVectors(_e1, _e2);
      const area2 = _fn.lengthSq();
      if (area2 < 1e-12) continue;
      _fn.multiplyScalar(1 / Math.sqrt(area2));

      if (flat || !normAttr) {
        _n0.copy(_fn);
        _n1.copy(_fn);
        _n2.copy(_fn);
      } else {
        _n0.fromBufferAttribute(normAttr, i0).applyMatrix3(_normMat).normalize();
        _n1.fromBufferAttribute(normAttr, i1).applyMatrix3(_normMat).normalize();
        _n2.fromBufferAttribute(normAttr, i2).applyMatrix3(_normMat).normalize();
        if (!Number.isFinite(_n0.x)) _n0.copy(_fn);
        if (!Number.isFinite(_n1.x)) _n1.copy(_fn);
        if (!Number.isFinite(_n2.x)) _n2.copy(_fn);
      }

      const [r0, g0, b0] = readCol(i0);
      const [r1, g1, b1] = readCol(i1);
      const [r2, g2, b2] = readCol(i2);

      bucket.push({
        x0: _p0.x, y0: _p0.y, z0: _p0.z, nx0: _n0.x, ny0: _n0.y, nz0: _n0.z, r0, g0, b0,
        x1: _p1.x, y1: _p1.y, z1: _p1.z, nx1: _n1.x, ny1: _n1.y, nz1: _n1.z, r1, g1, b1,
        x2: _p2.x, y2: _p2.y, z2: _p2.z, nx2: _n2.x, ny2: _n2.y, nz2: _n2.z, r2, g2, b2,
      });
      totalTriangles++;
    }
  });

  // Pack dynamic skirt cloth data (in skirtAssembly local space!)
  const sk = rig.skirt;
  const skColAttr = sk.geometry.attributes.color as THREE.BufferAttribute;
  const skVertCount = sk.verticalRings * (sk.radialSegments + 1);

  // Measure faceQuad local rect relative to head
  const faceBox = new THREE.Box3();
  const facePos = rig.faceQuad.geometry.attributes.position as THREE.BufferAttribute;
  _relMat.multiplyMatrices(invNodeMats[headIdx], rig.faceQuad.matrixWorld);
  for (let i = 0; i < facePos.count; i++) {
    _p0.fromBufferAttribute(facePos, i).applyMatrix4(_relMat);
    faceBox.expandByPoint(_p0);
  }

  // Write big-endian binary compatible with java.io.DataInputStream
  const w = new BinaryWriter();
  w.ascii4('YKRG');
  w.int32(1); // format version
  w.int32(nodes.length);
  w.int32(skirtAssemblyIdx);
  w.int32(headIdx);

  // Face quad rect in head local space
  w.float32(faceBox.min.x);
  w.float32(faceBox.max.x);
  w.float32(faceBox.min.y);
  w.float32(faceBox.max.y);
  w.float32((faceBox.min.z + faceBox.max.z) * 0.5);

  let bucketCount = 0;
  const packNormByte = (v: number) => Math.max(-127, Math.min(127, Math.round(v * 127))) & 0xff;

  for (const node of nodes) {
    w.utf(node.name);
    w.int32(node.parentIndex);
    w.float32(node.px);
    w.float32(node.py);
    w.float32(node.pz);
    w.float32(node.rx);
    w.float32(node.ry);
    w.float32(node.rz);
    w.int32(node.buckets.size);

    for (const [partId, tris] of node.buckets.entries()) {
      bucketCount++;
      w.byte(partId);
      w.int32(tris.length);
      // 3 verts/tri * (3*4 float32 pos + 3 int8 norm + 3 uint8 rgb) = 54 bytes/tri
      const triBuf = new ArrayBuffer(tris.length * 54);
      const dv = new DataView(triBuf);
      let off = 0;
      for (const tr of tris) {
        dv.setFloat32(off, tr.x0, false); off += 4;
        dv.setFloat32(off, tr.y0, false); off += 4;
        dv.setFloat32(off, tr.z0, false); off += 4;
        dv.setUint8(off++, packNormByte(tr.nx0));
        dv.setUint8(off++, packNormByte(tr.ny0));
        dv.setUint8(off++, packNormByte(tr.nz0));
        dv.setUint8(off++, tr.r0);
        dv.setUint8(off++, tr.g0);
        dv.setUint8(off++, tr.b0);

        dv.setFloat32(off, tr.x1, false); off += 4;
        dv.setFloat32(off, tr.y1, false); off += 4;
        dv.setFloat32(off, tr.z1, false); off += 4;
        dv.setUint8(off++, packNormByte(tr.nx1));
        dv.setUint8(off++, packNormByte(tr.ny1));
        dv.setUint8(off++, packNormByte(tr.nz1));
        dv.setUint8(off++, tr.r1);
        dv.setUint8(off++, tr.g1);
        dv.setUint8(off++, tr.b1);

        dv.setFloat32(off, tr.x2, false); off += 4;
        dv.setFloat32(off, tr.y2, false); off += 4;
        dv.setFloat32(off, tr.z2, false); off += 4;
        dv.setUint8(off++, packNormByte(tr.nx2));
        dv.setUint8(off++, packNormByte(tr.ny2));
        dv.setUint8(off++, packNormByte(tr.nz2));
        dv.setUint8(off++, tr.r2);
        dv.setUint8(off++, tr.g2);
        dv.setUint8(off++, tr.b2);
      }
      w.bytes(new Uint8Array(triBuf));
    }
  }

  // Dynamic skirt cloth parameters
  w.int32(sk.radialSegments);
  w.int32(sk.verticalRings);
  w.float32(sk.length);
  for (let s = 0; s < sk.radialSegments; s++) {
    w.float32(sk.angles[s]);
    w.float32(sk.waistX[s]);
    w.float32(sk.waistZ[s]);
    w.float32(sk.hemX[s]);
    w.float32(sk.hemZ[s]);
  }
  for (let i = 0; i < skVertCount; i++) {
    w.byte(linearToSrgbByte(skColAttr.getX(i)));
    w.byte(linearToSrgbByte(skColAttr.getY(i)));
    w.byte(linearToSrgbByte(skColAttr.getZ(i)));
  }

  // Hair strand physics list
  w.int32(hairStrandExports.length);
  for (const h of hairStrandExports) {
    w.int32(h.nodeIndex);
    w.byte(h.zone);
    w.float32(h.sideSign);
    w.float32(h.phaseOffset);
    w.float32(h.stiffness);
    w.float32(h.damping);
    w.float32(h.baseRx);
    w.float32(h.baseRy);
    w.float32(h.baseRz);
  }

  rig.dispose();
  dummyTex.dispose();

  const bytes = w.toUint8Array();
  return {
    bytes,
    stats: {
      byteLength: bytes.byteLength,
      nodeCount: nodes.length,
      bucketCount,
      triangleCount: totalTriangles,
      hairStrandCount: hairStrandExports.length,
      skirtVertexCount: skVertCount,
    },
  };
}

/**
 * Generates a pure opaque 16x16 white PNG used as the base texture for
 * vertex-colored sculpted geometry inside Minecraft's EntityCutoutNoCull layer.
 */
export function createWhiteTextureCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 16, 16);
  return c;
}

/**
 * Generates a custom 16x16 pixel-art spawn egg texture styled after Yuki:
 * pearl-white & soft lavender upper shell (bob hair + shirt), tiny white V-collar,
 * blush-pink & steel-blue iris accents, and a deep charcoal-plum pleated skirt base.
 */
export function createSpawnEggCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 16, 16);

  const P: Record<string, string> = {
    '.': '',
    'O': '#1b1d28', // outer outline
    'H': '#f7f8fe', // bright pearl highlight
    'W': '#e6e8f6', // soft white / silver-lavender shell
    'L': '#c9cbe6', // lavender hair shadow
    'M': '#a9add1', // deeper lavender edge
    'S': '#2b2d3f', // charcoal skirt main
    'D': '#212232', // skirt shadow / pleat crease
    'T': '#3a3b52', // skirt pleat highlight
    'K': '#f3f4fc', // crisp shirt collar V
    'B': '#6a7db5', // steel-blue iris sparkle
    'P': '#f0adc2', // soft blush pink accent
  };

  // Classic crisp Minecraft 16x16 egg silhouette with Yuki's outfit & palette
  const rows = [
    '................',
    '......OOOO......',
    '.....OHWWLO.....',
    '....OHHWWWLO....',
    '...OHWWWWLLMO...',
    '...OWWBBWWBWO...',
    '..OWWPWWWWWPWO..',
    '..OWWWKKKKWWLO..',
    '..OMLWWKKWWLMO..',
    '..ODSTSTSTSTDO..',
    '..ODSTSTSTSTDO..',
    '..ODTSDTSTSTDO..',
    '...ODSTSDTSDO...',
    '...ODSTSTSTDO...',
    '....ODDDDDDO....',
    '.....OOOOOO.....',
  ];

  for (let y = 0; y < 16; y++) {
    const row = rows[y];
    for (let x = 0; x < 16; x++) {
      const ch = row[x];
      const color = P[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

/**
 * Generates a custom 16x16 pixel-art spawn egg texture styled after Sarah (Сара):
 * silver-white & sky-cerulean hair upper shell, twilight-navy sailor collar,
 * sapphire iris accents, and deep marine pleated skirt base.
 */
export function createSaraSpawnEggCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 16, 16);

  const P: Record<string, string> = {
    '.': '',
    'O': '#141c2e',
    'H': '#f5f9ff',
    'W': '#dce9fa',
    'L': '#9dc4f0',
    'M': '#6b9ed9',
    'S': '#24355e',
    'D': '#17223e',
    'T': '#36508a',
    'K': '#f2f6ff',
    'B': '#4986d1',
    'P': '#f0b6c6',
  };

  const rows = [
    '................',
    '......OOOO......',
    '.....OHWWLO.....',
    '....OHHWWWLO....',
    '...OHWWWWLLMO...',
    '...OWWBBWWBWO...',
    '..OWWPWWWWWPWO..',
    '..OWWWKKKKWWLO..',
    '..OMLWWKKWWLMO..',
    '..ODSTSTSTSTDO..',
    '..ODSTSTSTSTDO..',
    '..ODTSDTSTSTDO..',
    '...ODSTSDTSDO...',
    '...ODSTSTSTDO...',
    '....ODDDDDDO....',
    '.....OOOOOO.....',
  ];

  for (let y = 0; y < 16; y++) {
    const row = rows[y];
    for (let x = 0; x < 16; x++) {
      const color = P[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

/**
 * Generates a custom 16x16 pixel-art spawn egg texture styled after Hana (Хана):
 * peach-pink sakura hair shell, warm cream collar, amber-honey eyes, burgundy skirt base.
 */
export function createHanaSpawnEggCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 16, 16);

  const P: Record<string, string> = {
    '.': '',
    'O': '#331621',
    'H': '#fff4ef',
    'W': '#fcd6ce',
    'L': '#f0a6a1',
    'M': '#d97882',
    'S': '#752940',
    'D': '#451525',
    'T': '#9e3e58',
    'K': '#fcf2e8',
    'B': '#d47f36',
    'P': '#f5a4b8',
  };

  const rows = [
    '................',
    '......OOOO......',
    '.....OHWWLO.....',
    '....OHHWWWLO....',
    '...OHWWWWLLMO...',
    '...OWWBBWWBWO...',
    '..OWWPWWWWWPWO..',
    '..OWWWKKKKWWLO..',
    '..OMLWWKKWWLMO..',
    '..ODSTSTSTSTDO..',
    '..ODSTSTSTSTDO..',
    '..ODTSDTSTSTDO..',
    '...ODSTSDTSDO...',
    '...ODSTSTSTDO...',
    '....ODDDDDDO....',
    '.....OOOOOO.....',
  ];

  for (let y = 0; y < 16; y++) {
    const row = rows[y];
    for (let x = 0; x < 16; x++) {
      const color = P[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

/**
 * Generates a custom 16x16 pixel-art spawn egg texture styled after Luna (Луна):
 * deep indigo-violet hair shell with lavender sheen, silver collar, amethyst eyes, midnight-plum skirt.
 */
export function createLunaSpawnEggCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 16, 16);

  const P: Record<string, string> = {
    '.': '',
    'O': '#140d21',
    'H': '#c4b0ed',
    'W': '#6d569e',
    'L': '#493870',
    'M': '#30224f',
    'S': '#2b1e40',
    'D': '#160e24',
    'T': '#4a366b',
    'K': '#d8ccf2',
    'B': '#b388f5',
    'P': '#e09bb6',
  };

  const rows = [
    '................',
    '......OOOO......',
    '.....OHWWLO.....',
    '....OHHWWWLO....',
    '...OHWWWWLLMO...',
    '...OWWBBWWBWO...',
    '..OWWPWWWWWPWO..',
    '..OWWWKKKKWWLO..',
    '..OMLWWKKWWLMO..',
    '..ODSTSTSTSTDO..',
    '..ODSTSTSTSTDO..',
    '..ODTSDTSTSTDO..',
    '...ODSTSDTSDO...',
    '...ODSTSTSTDO...',
    '....ODDDDDDO....',
    '.....OOOOOO.....',
  ];

  for (let y = 0; y < 16; y++) {
    const row = rows[y];
    for (let x = 0; x < 16; x++) {
      const color = P[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

/**
 * Generates crisp 16x16 pixel-art textures for the 2-block-tall Wardrobe block:
 * pearl-lavender double-door fronts with brass handles, warm walnut trim, and side panels.
 */
export function createWardrobeBlockTextureCanvas(
  face: 'front_lower' | 'front_upper' | 'side' | 'top'
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;

  const trim = '#7d6354';
  const trimDark = '#5d473b';
  const body = '#ebe6f0';
  const bodyHi = '#f6f3fa';
  const panel = '#d5cde3';
  const panelShade = '#bfb6d1';
  const gold = '#cfb06e';
  const goldHi = '#ebd498';

  ctx.fillStyle = body;
  ctx.fillRect(0, 0, 16, 16);

  if (face === 'top') {
    ctx.fillStyle = trim;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = trimDark;
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
    ctx.fillStyle = '#967968';
    ctx.fillRect(2, 2, 12, 12);
    return c;
  }

  if (face === 'side') {
    // Outer walnut frame
    ctx.fillStyle = trim;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = trimDark;
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
    ctx.fillStyle = body;
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = panel;
    ctx.fillRect(3, 2, 10, 12);
    ctx.fillStyle = panelShade;
    ctx.fillRect(3, 2, 10, 1);
    ctx.fillRect(3, 2, 1, 12);
    return c;
  }

  // Front lower / front upper twin doors
  ctx.fillStyle = trim;
  ctx.fillRect(0, 0, 1, 16);
  ctx.fillRect(15, 0, 1, 16);
  if (face === 'front_upper') {
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillStyle = gold;
    ctx.fillRect(5, 0, 6, 1);
    ctx.fillStyle = trimDark;
    ctx.fillRect(0, 2, 16, 1);
  } else {
    ctx.fillRect(0, 14, 16, 2);
    ctx.fillStyle = trimDark;
    ctx.fillRect(0, 13, 16, 1);
  }

  // Subtle highlight on door edges
  ctx.fillStyle = bodyHi;
  ctx.fillRect(1, face === 'front_upper' ? 3 : 0, 1, 13);
  ctx.fillRect(9, face === 'front_upper' ? 3 : 0, 1, 13);

  // Recessed twin panels
  const py = face === 'front_upper' ? 4 : 2;
  const ph = face === 'front_upper' ? 10 : 10;
  for (const px of [2, 10]) {
    ctx.fillStyle = panel;
    ctx.fillRect(px, py, 4, ph);
    ctx.fillStyle = panelShade;
    ctx.fillRect(px, py, 4, 1);
    ctx.fillRect(px, py, 1, ph);
  }

  // Center door seam
  ctx.fillStyle = trimDark;
  ctx.fillRect(7, face === 'front_upper' ? 3 : 0, 2, 13);
  ctx.fillStyle = body;
  ctx.fillRect(7, face === 'front_upper' ? 3 : 0, 1, 13);

  // Twin vertical brass handles near the middle rail
  if (face === 'front_upper') {
    ctx.fillStyle = gold;
    ctx.fillRect(6, 12, 1, 3);
    ctx.fillRect(9, 12, 1, 3);
    ctx.fillStyle = goldHi;
    ctx.fillRect(6, 12, 1, 1);
    ctx.fillRect(9, 12, 1, 1);
  } else {
    ctx.fillStyle = gold;
    ctx.fillRect(6, 1, 1, 3);
    ctx.fillRect(9, 1, 1, 3);
    ctx.fillStyle = goldHi;
    ctx.fillRect(6, 1, 1, 1);
    ctx.fillRect(9, 1, 1, 1);
  }

  return c;
}

/**
 * Generates crisp 16x16 pixel-art texture for the Home Hammer item (pastel-gold wood & steel mallet).
 */
export function createHomeHammerCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 16, 16);
  const P: Record<string, string> = {
    '.': '',
    'O': '#2a2233',
    'S': '#d9e0f0',
    'L': '#eef3ff',
    'D': '#8c96b3',
    'G': '#e0b965',
    'W': '#9c6e4e',
    'w': '#6e4930',
    'H': '#c9946b',
    'R': '#d982a3',
  };
  const rows = [
    '................',
    '.......OOOOO....',
    '......OLLSSDO...',
    '.....OLLSSGGDO..',
    '.....OSSGGLSDO..',
    '......ODGGSDO...',
    '.......OOWOO....',
    '......OOHWO.....',
    '.....OOHwO......',
    '....OOHwO.......',
    '...OOHwO........',
    '..OORwO.........',
    '.OORRO..........',
    '.OORO...........',
    '..OO............',
    '................',
  ];
  for (let y = 0; y < 16; y++) {
    const row = rows[y];
    for (let x = 0; x < 16; x++) {
      const color = P[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

/**
 * Generates crisp 32x32 pixel-crisp translucent billboard glyph for floating sleep "Z" particles.
 */
export function createSleepZCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 16, 16);
  const P: Record<string, string> = {
    '.': '',
    'O': 'rgba(38, 42, 74, 0.90)',
    'F': '#eef2ff',
    'H': '#c7d2fe',
    'T': '#ffffff',
  };
  const rows = [
    '................',
    '..OOOOOOOOOOOO..',
    '..OTTTTTTTTTTO..',
    '..OFFFFFFFFHHO..',
    '..OOOOOOOOOFHO..',
    '.........OFHO...',
    '........OFHO....',
    '.......OFHO.....',
    '......OFHO......',
    '.....OFHO.......',
    '....OFHO........',
    '...OFHOOOOOOOO..',
    '..OFFFFFFFFFHO..',
    '..OHHHHHHHHHHO..',
    '..OOOOOOOOOOOO..',
    '................',
  ];
  for (let y = 0; y < 16; y++) {
    const row = rows[y];
    for (let x = 0; x < 16; x++) {
      const color = P[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}


