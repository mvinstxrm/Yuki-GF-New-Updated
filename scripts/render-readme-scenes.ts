import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as THREE from 'three';
import {
  buildSculptedYukiRig,
  buildSculptedSoraRig,
  buildSculptedHanaRig,
  buildSculptedLunaRig,
  type YukiRig,
} from '../src/mod/sculptedRig.ts';
import {
  applyWardrobeToRig,
  getDefaultOutfit,
  getWardrobeCatalog,
  type WardrobeCharacterId,
} from '../src/mod/wardrobe.ts';

// ---------------------------------------------------------------------------
// Texture decoding (uses ImageMagick convert -> raw RGBA8, zero npm deps)
// ---------------------------------------------------------------------------
interface TextureData {
  w: number;
  h: number;
  data: Uint8Array;
  nearest: boolean;
}

const texCache = new Map<string, TextureData>();
function loadPng(filePath: string, nearest = false): TextureData {
  const key = `${filePath}|${nearest}`;
  const cached = texCache.get(key);
  if (cached) return cached;
  const info = execFileSync('identify', ['-format', '%w %h', filePath], { encoding: 'utf8' }).trim();
  const [w, h] = info.split(' ').map(Number);
  const raw = execFileSync('convert', [filePath, '-depth', '8', 'rgba:-'], {
    maxBuffer: 16 * 1024 * 1024,
  });
  const tex: TextureData = { w, h, data: new Uint8Array(raw), nearest };
  texCache.set(key, tex);
  return tex;
}

function makeProceduralTex(w: number, h: number, fn: (x: number, y: number) => [number, number, number, number], nearest = true): TextureData {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = fn(x, y);
      const i = (y * w + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = a;
    }
  }
  return { w, h, data, nearest };
}

function srgbToLin(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}
function linToSrgb(v: number): number {
  const c = Math.max(0, Math.min(1, v));
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, Math.round(s * 255)));
}

function sampleTex(tex: TextureData, u: number, v: number): [number, number, number, number] {
  const uc = tex.nearest ? ((u % 1) + 1) % 1 : Math.max(0, Math.min(1, u));
  const vRaw = tex.nearest ? ((v % 1) + 1) % 1 : Math.max(0, Math.min(1, v));
  const vc = tex.nearest ? (1 - vRaw) % 1 : 1 - vRaw; // V=1 is top row
  if (tex.nearest) {
    const x = Math.min(tex.w - 1, Math.floor(((uc + 1) % 1) * tex.w));
    const y = Math.min(tex.h - 1, Math.floor(((vc + 1) % 1) * tex.h));
    const i = (y * tex.w + x) * 4;
    return [tex.data[i], tex.data[i + 1], tex.data[i + 2], tex.data[i + 3] / 255];
  }
  const fx = uc * (tex.w - 1);
  const fy = vc * (tex.h - 1);
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const x1 = Math.min(tex.w - 1, x0 + 1), y1 = Math.min(tex.h - 1, y0 + 1);
  const tx = fx - x0, ty = fy - y0;
  const i00 = (y0 * tex.w + x0) * 4;
  const i10 = (y0 * tex.w + x1) * 4;
  const i01 = (y1 * tex.w + x0) * 4;
  const i11 = (y1 * tex.w + x1) * 4;
  const out: [number, number, number, number] = [0, 0, 0, 0];
  for (let c = 0; c < 4; c++) {
    const a = tex.data[i00 + c] * (1 - tx) + tex.data[i10 + c] * tx;
    const b = tex.data[i01 + c] * (1 - tx) + tex.data[i11 + c] * tx;
    out[c] = a * (1 - ty) + b * ty;
  }
  out[3] /= 255;
  return out;
}

// ---------------------------------------------------------------------------
// Software 3D Renderer (Shadow map + PBR-ish lighting + alpha face + fog)
// ---------------------------------------------------------------------------
interface TriRecord {
  v0: THREE.Vector3; v1: THREE.Vector3; v2: THREE.Vector3;
  n0: THREE.Vector3; n1: THREE.Vector3; n2: THREE.Vector3;
  c0: [number, number, number]; c1: [number, number, number]; c2: [number, number, number];
  uv0: [number, number]; uv1: [number, number]; uv2: [number, number];
  tex?: TextureData;
  emissive: [number, number, number];
  roughness: number;
  metalness: number;
  doubleSide: boolean;
  alpha: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
  unlit?: boolean;
}

interface PointLightDef {
  pos: THREE.Vector3;
  color: [number, number, number];
  intensity: number;
  radius: number;
}

interface RenderOpts {
  width: number;
  height: number;
  camPos: THREE.Vector3;
  camTarget: THREE.Vector3;
  fovDeg: number;
  sunDir: THREE.Vector3; // points FROM surface TOWARD sun
  sunColor: [number, number, number];
  sunIntensity: number;
  skyAmbient: [number, number, number];
  groundAmbient: [number, number, number];
  ambientIntensity: number;
  rimDir: THREE.Vector3;
  rimColor: [number, number, number];
  rimIntensity: number;
  fogColor: [number, number, number];
  fogStart: number;
  fogEnd: number;
  skyFn: (dir: THREE.Vector3) => [number, number, number];
  pointLights?: PointLightDef[];
  exposure?: number;
  shadowHalfSize?: number;
  shadowCenter?: THREE.Vector3;
  shadowBias?: number;
  shadowStrength?: number;
  vignette?: number;
  bokeh?: { count: number; color: [number, number, number]; sizeRange: [number, number]; seed: number; alpha: number };
}

const SKIP_SUBSTRINGS = ['seat_block', 'stocking_pile', 'stocking_roll_ring'];

function isVisibleChain(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

function collectObjectTris(
  root: THREE.Object3D,
  out: TriRecord[],
  faceTexMap?: Map<THREE.Mesh, TextureData>,
  customTexMap?: Map<THREE.Object3D, TextureData>,
  castShadow = true,
  receiveShadow = true
) {
  root.updateMatrixWorld(true);
  const normMat = new THREE.Matrix3();
  const cTmp = new THREE.Color();
  const mCol = new THREE.Color();
  const eCol = new THREE.Color();

  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    if (!isVisibleChain(obj)) return;
    let skip = false;
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur.name && SKIP_SUBSTRINGS.some((s) => cur!.name.includes(s))) { skip = true; break; }
      cur = cur.parent;
    }
    if (skip) return;

    const mesh = obj as THREE.Mesh;
    const geo = mesh.geometry as THREE.BufferGeometry;
    const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
    if (!pos || pos.count < 3) return;

    const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    const faceTex = faceTexMap?.get(mesh);
    const customTex = customTexMap?.get(mesh);
    const tex = faceTex ?? customTex;
    const isAlpha = Boolean(faceTex);

    const flat = Boolean(mat.flatShading);
    const hasVC = Boolean(mat.vertexColors && geo.attributes.color);
    const colAttr = hasVC ? (geo.attributes.color as THREE.BufferAttribute) : null;
    const normAttr = geo.attributes.normal as THREE.BufferAttribute | undefined;
    const uvAttr = geo.attributes.uv as THREE.BufferAttribute | undefined;
    mCol.copy(mat.color ?? new THREE.Color(0xffffff));
    eCol.copy(mat.emissive ?? new THREE.Color(0x000000));
    const emInt = mat.emissiveIntensity ?? 0;
    const emissive: [number, number, number] = [eCol.r * emInt, eCol.g * emInt, eCol.b * emInt];
    const roughness = mat.roughness ?? 0.85;
    const metalness = mat.metalness ?? 0.0;
    const doubleSide = isAlpha || mat.side === THREE.DoubleSide || mesh.name.includes('hair') || mesh.name.includes('skirt');
    const unlit = Boolean((mat as unknown as { isMeshBasicMaterial?: boolean }).isMeshBasicMaterial);

    normMat.getNormalMatrix(mesh.matrixWorld);
    const index = geo.index;
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);

    const readCol = (vi: number): [number, number, number] => {
      if (colAttr) cTmp.setRGB(colAttr.getX(vi), colAttr.getY(vi), colAttr.getZ(vi)).multiply(mCol);
      else cTmp.copy(mCol);
      return [cTmp.r, cTmp.g, cTmp.b];
    };
    const readUv = (vi: number): [number, number] =>
      uvAttr ? [uvAttr.getX(vi), uvAttr.getY(vi)] : [0, 0];

    for (let t = 0; t < triCount; t++) {
      const i0 = index ? index.getX(t * 3 + 0) : t * 3 + 0;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      const v0 = new THREE.Vector3().fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
      const v1 = new THREE.Vector3().fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
      const v2 = new THREE.Vector3().fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);

      const e1 = v1.clone().sub(v0);
      const e2 = v2.clone().sub(v0);
      const fn = new THREE.Vector3().crossVectors(e1, e2);
      if (fn.lengthSq() < 1e-12) continue;
      fn.normalize();

      const n0 = flat || !normAttr ? fn.clone() : new THREE.Vector3().fromBufferAttribute(normAttr, i0).applyMatrix3(normMat).normalize();
      const n1 = flat || !normAttr ? fn.clone() : new THREE.Vector3().fromBufferAttribute(normAttr, i1).applyMatrix3(normMat).normalize();
      const n2 = flat || !normAttr ? fn.clone() : new THREE.Vector3().fromBufferAttribute(normAttr, i2).applyMatrix3(normMat).normalize();

      out.push({
        v0, v1, v2, n0, n1, n2,
        c0: readCol(i0), c1: readCol(i1), c2: readCol(i2),
        uv0: readUv(i0), uv1: readUv(i1), uv2: readUv(i2),
        tex,
        emissive,
        roughness,
        metalness,
        doubleSide,
        alpha: isAlpha,
        castShadow: castShadow && !isAlpha && emInt < 0.8 && !unlit,
        receiveShadow: receiveShadow && !unlit,
        unlit,
      });
    }
  });
}

function renderScene(tris: TriRecord[], opts: RenderOpts, outJpg: string) {
  const { width: W, height: H } = opts;
  const rgbBuf = new Float32Array(W * H * 3);
  const zBuf = new Float32Array(W * H);
  zBuf.fill(Infinity);

  // Camera setup
  const cam = new THREE.PerspectiveCamera(opts.fovDeg, W / H, 0.2, 120);
  cam.position.copy(opts.camPos);
  cam.lookAt(opts.camTarget);
  cam.updateMatrixWorld(true);
  const viewMat = cam.matrixWorldInverse;
  const projMat = cam.projectionMatrix;
  const vpMat = new THREE.Matrix4().multiplyMatrices(projMat, viewMat);
  const invVpMat = vpMat.clone().invert();

  // Fill sky gradient
  const rayDir = new THREE.Vector3();
  const farPt = new THREE.Vector3();
  for (let y = 0; y < H; y++) {
    const ndcY = 1 - (2 * (y + 0.5)) / H;
    for (let x = 0; x < W; x++) {
      const ndcX = (2 * (x + 0.5)) / W - 1;
      farPt.set(ndcX, ndcY, 0.5).applyMatrix4(invVpMat);
      rayDir.subVectors(farPt, opts.camPos).normalize();
      const [sr, sg, sb] = opts.skyFn(rayDir);
      const pi = (y * W + x) * 3;
      rgbBuf[pi] = sr;
      rgbBuf[pi + 1] = sg;
      rgbBuf[pi + 2] = sb;
    }
  }

  // Build directional shadow map
  const SM = 1024;
  const shadowBuf = new Float32Array(SM * SM);
  shadowBuf.fill(1.0);
  const sDir = opts.sunDir.clone().normalize();
  const sCenter = opts.shadowCenter ?? opts.camTarget.clone();
  const sHalf = opts.shadowHalfSize ?? 4.5;
  const sCamPos = sCenter.clone().addScaledVector(sDir, 14);
  const sCam = new THREE.OrthographicCamera(-sHalf, sHalf, sHalf, -sHalf, 0.5, 34);
  sCam.position.copy(sCamPos);
  sCam.lookAt(sCenter);
  sCam.updateMatrixWorld(true);
  const sVP = new THREE.Matrix4().multiplyMatrices(sCam.projectionMatrix, sCam.matrixWorldInverse);

  const p4a = new THREE.Vector4();
  const p4b = new THREE.Vector4();
  const p4c = new THREE.Vector4();

  for (const tri of tris) {
    if (!tri.castShadow) continue;
    p4a.set(tri.v0.x, tri.v0.y, tri.v0.z, 1).applyMatrix4(sVP);
    p4b.set(tri.v1.x, tri.v1.y, tri.v1.z, 1).applyMatrix4(sVP);
    p4c.set(tri.v2.x, tri.v2.y, tri.v2.z, 1).applyMatrix4(sVP);
    const sx0 = (p4a.x * 0.5 + 0.5) * SM, sy0 = (-p4a.y * 0.5 + 0.5) * SM, sz0 = p4a.z * 0.5 + 0.5;
    const sx1 = (p4b.x * 0.5 + 0.5) * SM, sy1 = (-p4b.y * 0.5 + 0.5) * SM, sz1 = p4b.z * 0.5 + 0.5;
    const sx2 = (p4c.x * 0.5 + 0.5) * SM, sy2 = (-p4c.y * 0.5 + 0.5) * SM, sz2 = p4c.z * 0.5 + 0.5;
    const area = (sx1 - sx0) * (sy2 - sy0) - (sx2 - sx0) * (sy1 - sy0);
    if (Math.abs(area) < 0.001) continue;
    const invA = 1 / area;
    const minX = Math.max(0, Math.floor(Math.min(sx0, sx1, sx2)));
    const maxX = Math.min(SM - 1, Math.ceil(Math.max(sx0, sx1, sx2)));
    const minY = Math.max(0, Math.floor(Math.min(sy0, sy1, sy2)));
    const maxY = Math.min(SM - 1, Math.ceil(Math.max(sy0, sy1, sy2)));
    for (let y = minY; y <= maxY; y++) {
      const py = y + 0.5;
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const w0 = ((sx1 - px) * (sy2 - py) - (sx2 - px) * (sy1 - py)) * invA;
        const w1 = ((sx2 - px) * (sy0 - py) - (sx0 - px) * (sy2 - py)) * invA;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * sz0 + w1 * sz1 + w2 * sz2;
        if (z < 0 || z > 1) continue;
        const si = y * SM + x;
        if (z < shadowBuf[si]) shadowBuf[si] = z;
      }
    }
  }

  const sBias = opts.shadowBias ?? 0.0028;
  const sStrength = opts.shadowStrength ?? 0.42;
  const sampleShadow = (wx: number, wy: number, wz: number): number => {
    const spx = sVP.elements[0] * wx + sVP.elements[4] * wy + sVP.elements[8] * wz + sVP.elements[12];
    const spy = sVP.elements[1] * wx + sVP.elements[5] * wy + sVP.elements[9] * wz + sVP.elements[13];
    const spz = sVP.elements[2] * wx + sVP.elements[6] * wy + sVP.elements[10] * wz + sVP.elements[14];
    const u = (spx * 0.5 + 0.5) * SM;
    const v = (-spy * 0.5 + 0.5) * SM;
    const z = spz * 0.5 + 0.5;
    if (u < 2 || u >= SM - 2 || v < 2 || v >= SM - 2 || z >= 1) return 1.0;
    const cx = Math.floor(u), cy = Math.floor(v);
    let lit = 0;
    for (let dy = -1; dy <= 1; dy++) {
      const row = (cy + dy) * SM;
      for (let dx = -1; dx <= 1; dx++) {
        if (z - sBias <= shadowBuf[row + cx + dx]) lit++;
      }
    }
    return 1.0 - sStrength * (1.0 - lit / 9);
  };

  const rDir = opts.rimDir.clone().normalize();
  const points = opts.pointLights ?? [];
  const exposure = opts.exposure ?? 1.05;
  const camP = opts.camPos;

  // Rasterize opaque triangles first, then alpha triangles (faces)
  const orderedTris = [
    ...tris.filter((t) => !t.alpha),
    ...tris.filter((t) => t.alpha),
  ];

  // Near-plane clipping in clip space (w >= 0.2)
  interface ClipV {
    wx: number; wy: number; wz: number;
    cx: number; cy: number; cz: number; cw: number;
    nx: number; ny: number; nz: number;
    r: number; g: number; b: number;
    u: number; v: number;
  }
  const makeClipV = (pos: THREE.Vector3, n: THREE.Vector3, c: [number, number, number], uv: [number, number]): ClipV => {
    const e = vpMat.elements;
    const cx = e[0] * pos.x + e[4] * pos.y + e[8] * pos.z + e[12];
    const cy = e[1] * pos.x + e[5] * pos.y + e[9] * pos.z + e[13];
    const cz = e[2] * pos.x + e[6] * pos.y + e[10] * pos.z + e[14];
    const cw = e[3] * pos.x + e[7] * pos.y + e[11] * pos.z + e[15];
    return { wx: pos.x, wy: pos.y, wz: pos.z, cx, cy, cz, cw, nx: n.x, ny: n.y, nz: n.z, r: c[0], g: c[1], b: c[2], u: uv[0], v: uv[1] };
  };
  const lerpClipV = (a: ClipV, b: ClipV, t: number): ClipV => ({
    wx: a.wx + (b.wx - a.wx) * t, wy: a.wy + (b.wy - a.wy) * t, wz: a.wz + (b.wz - a.wz) * t,
    cx: a.cx + (b.cx - a.cx) * t, cy: a.cy + (b.cy - a.cy) * t, cz: a.cz + (b.cz - a.cz) * t, cw: a.cw + (b.cw - a.cw) * t,
    nx: a.nx + (b.nx - a.nx) * t, ny: a.ny + (b.ny - a.ny) * t, nz: a.nz + (b.nz - a.nz) * t,
    r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t,
    u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t,
  });
  const clipNear = (poly: ClipV[], nearW = 0.22): ClipV[] => {
    const res: ClipV[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const aIn = a.cw >= nearW;
      const bIn = b.cw >= nearW;
      if (aIn) res.push(a);
      if (aIn !== bIn) {
        const t = (nearW - a.cw) / (b.cw - a.cw);
        res.push(lerpClipV(a, b, t));
      }
    }
    return res;
  };

  for (const tri of orderedTris) {
    let poly: ClipV[] = [
      makeClipV(tri.v0, tri.n0, tri.c0, tri.uv0),
      makeClipV(tri.v1, tri.n1, tri.c1, tri.uv1),
      makeClipV(tri.v2, tri.n2, tri.c2, tri.uv2),
    ];
    if (poly[0].cw < 0.22 || poly[1].cw < 0.22 || poly[2].cw < 0.22) {
      poly = clipNear(poly, 0.22);
      if (poly.length < 3) continue;
    }

    for (let ti = 1; ti < poly.length - 1; ti++) {
      const a = poly[0], b = poly[ti], c = poly[ti + 1];
      const iw0 = 1 / a.cw, iw1 = 1 / b.cw, iw2 = 1 / c.cw;
      const sx0 = (a.cx * iw0 * 0.5 + 0.5) * W, sy0 = (-a.cy * iw0 * 0.5 + 0.5) * H, sz0 = a.cz * iw0;
      const sx1 = (b.cx * iw1 * 0.5 + 0.5) * W, sy1 = (-b.cy * iw1 * 0.5 + 0.5) * H, sz1 = b.cz * iw1;
      const sx2 = (c.cx * iw2 * 0.5 + 0.5) * W, sy2 = (-c.cy * iw2 * 0.5 + 0.5) * H, sz2 = c.cz * iw2;

      const area = (sx1 - sx0) * (sy2 - sy0) - (sx2 - sx0) * (sy1 - sy0);
      if (Math.abs(area) < 0.01) continue;
      // Three.js CCW front face in screen space (y-down) has negative signed area
      const frontFacing = area < 0;
      if (!frontFacing && !tri.doubleSide) continue;
      const invA = 1 / area;
      const flipN = frontFacing ? 1 : -1;

      const minX = Math.max(0, Math.floor(Math.min(sx0, sx1, sx2)));
      const maxX = Math.min(W - 1, Math.ceil(Math.max(sx0, sx1, sx2)));
      const minY = Math.max(0, Math.floor(Math.min(sy0, sy1, sy2)));
      const maxY = Math.min(H - 1, Math.ceil(Math.max(sy0, sy1, sy2)));

      const zBias = tri.alpha ? -0.0004 : 0;

      for (let y = minY; y <= maxY; y++) {
        const py = y + 0.5;
        const rowOff = y * W;
        for (let x = minX; x <= maxX; x++) {
          const px = x + 0.5;
          const b0 = ((sx1 - px) * (sy2 - py) - (sx2 - px) * (sy1 - py)) * invA;
          const b1 = ((sx2 - px) * (sy0 - py) - (sx0 - px) * (sy2 - py)) * invA;
          const b2 = 1 - b0 - b1;
          if (b0 < -1e-5 || b1 < -1e-5 || b2 < -1e-5) continue;

          const ndcZ = b0 * sz0 + b1 * sz1 + b2 * sz2 + zBias;
          if (ndcZ < -1 || ndcZ > 1) continue;
          const idx = rowOff + x;
          if (tri.alpha) {
            if (ndcZ > zBuf[idx] + 0.0018) continue;
          } else {
            if (ndcZ >= zBuf[idx]) continue;
          }

          const iw = b0 * iw0 + b1 * iw1 + b2 * iw2;
          const w = 1 / iw;
          const q0 = b0 * iw0 * w, q1 = b1 * iw1 * w, q2 = b2 * iw2 * w;

          let ar = q0 * a.r + q1 * b.r + q2 * c.r;
          let ag = q0 * a.g + q1 * b.g + q2 * c.g;
          let ab = q0 * a.b + q1 * b.b + q2 * c.b;
          let alpha = 1;

          if (tri.tex) {
            const u = q0 * a.u + q1 * b.u + q2 * c.u;
            const v = q0 * a.v + q1 * b.v + q2 * c.v;
            const [tr, tg, tb, ta] = sampleTex(tri.tex, u, v);
            alpha = ta;
            if (tri.alpha && alpha < 0.02) continue;
            ar *= srgbToLin(tr);
            ag *= srgbToLin(tg);
            ab *= srgbToLin(tb);
          }

          const wx = q0 * a.wx + q1 * b.wx + q2 * c.wx;
          const wy = q0 * a.wy + q1 * b.wy + q2 * c.wy;
          const wz = q0 * a.wz + q1 * b.wz + q2 * c.wz;

          let lr: number, lg: number, lb: number;
          if (tri.unlit) {
            lr = ar; lg = ag; lb = ab;
          } else {
            let nx = (q0 * a.nx + q1 * b.nx + q2 * c.nx) * flipN;
            let ny = (q0 * a.ny + q1 * b.ny + q2 * c.ny) * flipN;
            let nz = (q0 * a.nz + q1 * b.nz + q2 * c.nz) * flipN;
            const nLen = Math.hypot(nx, ny, nz) || 1;
            nx /= nLen; ny /= nLen; nz /= nLen;

            // View vector
            let vx = camP.x - wx, vy = camP.y - wy, vz = camP.z - wz;
            const dist = Math.hypot(vx, vy, vz) || 1;
            vx /= dist; vy /= dist; vz /= dist;

            // Hemisphere ambient
            const hf = ny * 0.5 + 0.5;
            const ambR = (opts.groundAmbient[0] * (1 - hf) + opts.skyAmbient[0] * hf) * opts.ambientIntensity;
            const ambG = (opts.groundAmbient[1] * (1 - hf) + opts.skyAmbient[1] * hf) * opts.ambientIntensity;
            const ambB = (opts.groundAmbient[2] * (1 - hf) + opts.skyAmbient[2] * hf) * opts.ambientIntensity;

            // Directional sun (soft anime-friendly wrap diffuse)
            const ndlRaw = nx * sDir.x + ny * sDir.y + nz * sDir.z;
            const ndl = Math.max(0, (ndlRaw + 0.22) / 1.22);
            const sh = tri.receiveShadow ? sampleShadow(wx, wy, wz) : 1.0;

            lr = ar * (ambR + opts.sunColor[0] * opts.sunIntensity * ndl * sh);
            lg = ag * (ambG + opts.sunColor[1] * opts.sunIntensity * ndl * sh);
            lb = ab * (ambB + opts.sunColor[2] * opts.sunIntensity * ndl * sh);

            // Subtle Blinn-Phong specular sheen
            if (tri.roughness < 0.72) {
              let hx = sDir.x + vx, hy = sDir.y + vy, hz = sDir.z + vz;
              const hLen = Math.hypot(hx, hy, hz) || 1;
              hx /= hLen; hy /= hLen; hz /= hLen;
              const ndh = Math.max(0, nx * hx + ny * hy + nz * hz);
              const shin = 8 + (1 - tri.roughness) * 56;
              const spec = Math.pow(ndh, shin) * (0.14 + tri.metalness * 0.45) * sh * opts.sunIntensity;
              lr += opts.sunColor[0] * spec;
              lg += opts.sunColor[1] * spec;
              lb += opts.sunColor[2] * spec;
            }

            // Point lights (cozy lanterns!)
            for (const pl of points) {
              let dx = pl.pos.x - wx, dy = pl.pos.y - wy, dz = pl.pos.z - wz;
              const d = Math.hypot(dx, dy, dz) || 1;
              if (d > pl.radius) continue;
              dx /= d; dy /= d; dz /= d;
              const att = Math.pow(Math.max(0, 1 - d / pl.radius), 1.8) * pl.intensity;
              const pndl = Math.max(0.18, nx * dx + ny * dy + nz * dz);
              lr += ar * pl.color[0] * att * pndl;
              lg += ag * pl.color[1] * att * pndl;
              lb += ab * pl.color[2] * att * pndl;
            }

            // Rim backlight for crisp hair/shoulder separation
            const ndv = Math.max(0, nx * vx + ny * vy + nz * vz);
            const rimFacing = Math.max(0, nx * rDir.x + ny * rDir.y + nz * rDir.z + 0.35);
            const rim = Math.pow(1 - ndv, 2.4) * Math.min(1, rimFacing) * opts.rimIntensity;
            lr += opts.rimColor[0] * rim * (0.5 + 0.5 * ar);
            lg += opts.rimColor[1] * rim * (0.5 + 0.5 * ag);
            lb += opts.rimColor[2] * rim * (0.5 + 0.5 * ab);

            // Emissive glow
            lr += tri.emissive[0];
            lg += tri.emissive[1];
            lb += tri.emissive[2];

            // Distance fog
            if (dist > opts.fogStart) {
              const f = Math.min(1, (dist - opts.fogStart) / Math.max(0.01, opts.fogEnd - opts.fogStart));
              const fs = f * f * (3 - 2 * f);
              lr = lr * (1 - fs) + opts.fogColor[0] * fs;
              lg = lg * (1 - fs) + opts.fogColor[1] * fs;
              lb = lb * (1 - fs) + opts.fogColor[2] * fs;
            }
          }

          const pi = idx * 3;
          if (tri.alpha) {
            rgbBuf[pi] = rgbBuf[pi] * (1 - alpha) + lr * alpha;
            rgbBuf[pi + 1] = rgbBuf[pi + 1] * (1 - alpha) + lg * alpha;
            rgbBuf[pi + 2] = rgbBuf[pi + 2] * (1 - alpha) + lb * alpha;
          } else {
            zBuf[idx] = ndcZ;
            rgbBuf[pi] = lr;
            rgbBuf[pi + 1] = lg;
            rgbBuf[pi + 2] = lb;
          }
        }
      }
    }
  }

  // Subtle floating bokeh / petals / dust motes
  if (opts.bokeh) {
    let seed = opts.bokeh.seed;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < opts.bokeh.count; i++) {
      const cx = rand() * W;
      const cy = rand() * H * 0.92;
      const rad = opts.bokeh.sizeRange[0] + rand() * (opts.bokeh.sizeRange[1] - opts.bokeh.sizeRange[0]);
      const a0 = opts.bokeh.alpha * (0.35 + rand() * 0.65);
      const r2 = rad * rad;
      const minX = Math.max(0, Math.floor(cx - rad)), maxX = Math.min(W - 1, Math.ceil(cx + rad));
      const minY = Math.max(0, Math.floor(cy - rad)), maxY = Math.min(H - 1, Math.ceil(cy + rad));
      for (let y = minY; y <= maxY; y++) {
        const dy = y - cy;
        for (let x = minX; x <= maxX; x++) {
          const dx = x - cx;
          const d2 = dx * dx + dy * dy;
          if (d2 >= r2) continue;
          const fall = Math.pow(1 - d2 / r2, 1.7) * a0;
          const pi = (y * W + x) * 3;
          rgbBuf[pi] += opts.bokeh.color[0] * fall;
          rgbBuf[pi + 1] += opts.bokeh.color[1] * fall;
          rgbBuf[pi + 2] += opts.bokeh.color[2] * fall;
        }
      }
    }
  }

  // Filmic ACES-like tone map + vignette + sRGB output
  const outBytes = Buffer.alloc(W * H * 3);
  const vig = opts.vignette ?? 0.14;
  for (let y = 0; y < H; y++) {
    const ny = (y / H - 0.5) * 2;
    for (let x = 0; x < W; x++) {
      const nx = (x / W - 0.5) * 2;
      const vigMul = 1 - vig * Math.min(1, (nx * nx * 0.8 + ny * ny) * 0.55);
      const pi = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) {
        let v = rgbBuf[pi + c] * exposure * vigMul;
        // Soft ACES filmic curve
        v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14);
        outBytes[pi + c] = linToSrgb(v);
      }
    }
  }

  const tmpRaw = outJpg + '.raw';
  fs.writeFileSync(tmpRaw, outBytes);
  execFileSync('convert', [
    '-size', `${W}x${H}`,
    '-depth', '8',
    `rgb:${tmpRaw}`,
    '-resize', '1200x675',
    '-unsharp', '0x0.45+0.4+0.02',
    '-quality', '93',
    outJpg,
  ]);
  fs.unlinkSync(tmpRaw);
  console.log(`Rendered ${outJpg}`);
}

// ---------------------------------------------------------------------------
// Character builders & natural poses (uses our REAL rigs & REAL face PNGs!)
// ---------------------------------------------------------------------------
const ENTITY_TEX_DIR = 'fabric-mod/src/main/resources/assets/yukicompanion/textures/entity';
const BLOCK_TEX_DIR = 'fabric-mod/src/main/resources/assets/yukicompanion/textures/block';
const dummyTex = new THREE.Texture();

function buildChar(variant: WardrobeCharacterId, faceName = 'idle'): { rig: YukiRig; faceTex: TextureData } {
  const rig =
    variant === 'sara'
      ? buildSculptedSoraRig(dummyTex, false, false)
      : variant === 'hana'
        ? buildSculptedHanaRig(dummyTex, false, false)
        : variant === 'luna'
          ? buildSculptedLunaRig(dummyTex, false, false)
          : buildSculptedYukiRig(dummyTex, false, 'yuki', false);
  // Apply exact in-game EntityRenderer scales (Hana 1.58m, Yuki/Sarah 1.70m, Luna 1.79m)
  const entityScale = variant === 'hana' ? 0.929 : variant === 'luna' ? 1.053 : 1.0;
  rig.root.scale.setScalar(entityScale);
  const prefix = variant === 'yuki' ? '' : `${variant}_`;
  const facePath = path.join(ENTITY_TEX_DIR, `${prefix}face_${faceName}.png`);
  const faceTex = loadPng(facePath, false);
  return { rig, faceTex };
}

function addBox(
  parent: THREE.Object3D,
  w: number, h: number, d: number,
  color: number,
  x: number, y: number, z: number,
  opts?: { roughness?: number; emissive?: number; emissiveIntensity?: number; rx?: number; ry?: number; rz?: number; tex?: TextureData; texMap?: Map<THREE.Object3D, TextureData>; uvScale?: number }
) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (opts?.uvScale && opts.uvScale > 0) {
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const faceDims: [number, number][] = [
      [d, h], [d, h], // +x, -x
      [w, d], [w, d], // +y, -y
      [w, h], [w, h], // +z, -z
    ];
    for (let f = 0; f < 6; f++) {
      const [fw, fh] = faceDims[f];
      for (let k = 0; k < 4; k++) {
        const idx = f * 4 + k;
        uv.setXY(idx, uv.getX(idx) * fw * opts.uvScale, uv.getY(idx) * fh * opts.uvScale);
      }
    }
    uv.needsUpdate = true;
  }
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color: opts?.tex ? 0xffffff : color,
      roughness: opts?.roughness ?? 0.90,
      metalness: 0.0,
      emissive: opts?.emissive ?? 0x000000,
      emissiveIntensity: opts?.emissiveIntensity ?? 0,
    })
  );
  mesh.position.set(x, y, z);
  if (opts?.rx) mesh.rotation.x = opts.rx;
  if (opts?.ry) mesh.rotation.y = opts.ry;
  if (opts?.rz) mesh.rotation.z = opts.rz;
  parent.add(mesh);
  if (opts?.tex && opts?.texMap) opts.texMap.set(mesh, opts.tex);
  return mesh;
}

function buildTexturedWardrobe(parent: THREE.Object3D, texMap: Map<THREE.Object3D, TextureData>, x: number, y: number, z: number, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const frontUpper = loadPng(path.join(BLOCK_TEX_DIR, 'wardrobe_front_upper.png'), true);
  const frontLower = loadPng(path.join(BLOCK_TEX_DIR, 'wardrobe_front_lower.png'), true);
  const sideTex = loadPng(path.join(BLOCK_TEX_DIR, 'wardrobe_side.png'), true);
  const topTex = loadPng(path.join(BLOCK_TEX_DIR, 'wardrobe_top.png'), true);

  const addPlane = (w: number, h: number, tex: TextureData, px: number, py: number, pz: number, ry: number, rx = 0) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.80, side: THREE.DoubleSide })
    );
    m.position.set(px, py, pz);
    m.rotation.set(rx, ry, 0);
    g.add(m);
    texMap.set(m, tex);
  };
  const W = 0.98, D = 0.84;
  // Lower block (y: 0..1)
  addPlane(W, 1, frontLower, 0, 0.5, D / 2, 0);
  addPlane(W, 1, sideTex, 0, 0.5, -D / 2, Math.PI);
  addPlane(D, 1, sideTex, W / 2, 0.5, 0, Math.PI / 2);
  addPlane(D, 1, sideTex, -W / 2, 0.5, 0, -Math.PI / 2);
  // Upper block (y: 1..2)
  addPlane(W, 1, frontUpper, 0, 1.5, D / 2, 0);
  addPlane(W, 1, sideTex, 0, 1.5, -D / 2, Math.PI);
  addPlane(D, 1, sideTex, W / 2, 1.5, 0, Math.PI / 2);
  addPlane(D, 1, sideTex, -W / 2, 1.5, 0, -Math.PI / 2);
  // Top cap
  addPlane(W, D, topTex, 0, 2.0, 0, 0, -Math.PI / 2);
  // Core shadow box slightly inset so edges are watertight
  addBox(g, W - 0.02, 1.98, D - 0.02, 0x5c3e26, 0, 0.99, 0);
  parent.add(g);
}

function buildLantern(parent: THREE.Object3D, x: number, y: number, z: number, chainLen = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addBox(g, 0.22, 0.04, 0.22, 0x2c3038, 0, 0.02, 0, { roughness: 0.45 });
  addBox(g, 0.19, 0.22, 0.19, 0xffd585, 0, 0.15, 0, { emissive: 0xffaa3b, emissiveIntensity: 1.55, roughness: 0.3 });
  addBox(g, 0.23, 0.04, 0.23, 0x2c3038, 0, 0.27, 0, { roughness: 0.45 });
  addBox(g, 0.15, 0.05, 0.15, 0x3b414d, 0, 0.31, 0, { roughness: 0.45 });
  if (chainLen > 0) {
    addBox(g, 0.04, chainLen, 0.04, 0x2e333c, 0, 0.33 + chainLen / 2, 0, { roughness: 0.5 });
  }
  parent.add(g);
}

function buildTulip(parent: THREE.Object3D, x: number, y: number, z: number, petalCol: number, sc = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(sc);
  addBox(g, 0.032, 0.22, 0.032, 0x3f8f3b, 0, 0.11, 0);
  addBox(g, 0.09, 0.11, 0.09, petalCol, 0, 0.25, 0, { roughness: 0.72 });
  addBox(g, 0.035, 0.08, 0.035, 0x4ca647, 0.04, 0.08, 0, { rz: -0.45 });
  parent.add(g);
}

function buildGrassBlockTex(topHex: [number, number, number], sideDirt: [number, number, number], topRim: [number, number, number]) {
  return makeProceduralTex(16, 16, (x, y) => {
    const n = ((x * 37 + y * 91) % 17) / 17 - 0.5;
    if (y < 3 || (y === 3 && (x % 3 === 0)) || (y === 4 && (x % 5 === 2))) {
      return [
        Math.min(255, Math.max(0, Math.round(topRim[0] + n * 18))),
        Math.min(255, Math.max(0, Math.round(topRim[1] + n * 22))),
        Math.min(255, Math.max(0, Math.round(topRim[2] + n * 14))),
        255,
      ];
    }
    return [
      Math.min(255, Math.max(0, Math.round(sideDirt[0] + n * 24))),
      Math.min(255, Math.max(0, Math.round(sideDirt[1] + n * 18))),
      Math.min(255, Math.max(0, Math.round(sideDirt[2] + n * 14))),
      255,
    ];
  }, true);
}

function buildGrassTopTex(base: [number, number, number]) {
  return makeProceduralTex(16, 16, (x, y) => {
    const n = (((x * 53 + y * 71) ^ (x * 13)) % 19) / 19 - 0.5;
    return [
      Math.min(255, Math.max(0, Math.round(base[0] + n * 22))),
      Math.min(255, Math.max(0, Math.round(base[1] + n * 26))),
      Math.min(255, Math.max(0, Math.round(base[2] + n * 16))),
      255,
    ];
  }, true);
}

function buildPlankTex(base: [number, number, number]) {
  return makeProceduralTex(16, 16, (x, y) => {
    const seam = y % 4 === 0 ? -24 : 0;
    const vSeam = (x === (y < 4 ? 7 : y < 8 ? 13 : y < 12 ? 4 : 11)) ? -18 : 0;
    const grain = ((x * 17 + y * 7) % 11) - 5;
    const d = seam + vSeam + grain * 1.4;
    return [
      Math.min(255, Math.max(0, Math.round(base[0] + d))),
      Math.min(255, Math.max(0, Math.round(base[1] + d * 0.85))),
      Math.min(255, Math.max(0, Math.round(base[2] + d * 0.65))),
      255,
    ];
  }, true);
}

function buildPicnicBlanketTex() {
  return makeProceduralTex(16, 16, (x, y) => {
    const cx = Math.floor(x / 4) % 2;
    const cy = Math.floor(y / 4) % 2;
    if (cx && cy) return [218, 72, 92, 255];
    if (cx || cy) return [238, 148, 158, 255];
    return [252, 246, 238, 255];
  }, true);
}

function buildVoxelTree(parent: THREE.Object3D, x: number, y: number, z: number, kind: 'sakura' | 'spruce', sc = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(sc);
  if (kind === 'sakura') {
    addBox(g, 0.48, 2.4, 0.48, 0x4b313a, 0, 1.2, 0);
    addBox(g, 0.42, 0.9, 0.42, 0x4b313a, 0.35, 2.1, 0.1, { rz: -0.4 });
    const pinks = [0xf8b9cf, 0xf29ebc, 0xffcfe0, 0xeba1c2];
    const clusters: [number, number, number, number, number, number][] = [
      [0, 2.75, 0, 2.2, 0.9, 2.0],
      [-0.75, 2.45, 0.35, 1.4, 0.8, 1.4],
      [0.85, 2.55, -0.25, 1.5, 0.85, 1.45],
      [0.2, 3.25, 0.1, 1.6, 0.75, 1.5],
      [-0.35, 2.95, -0.6, 1.3, 0.7, 1.2],
      [0.55, 2.9, 0.65, 1.2, 0.7, 1.2],
    ];
    clusters.forEach(([cx, cy, cz, w, h, d], i) => {
      addBox(g, w, h, d, pinks[i % pinks.length], cx, cy, cz, { roughness: 0.92 });
    });
  } else {
    addBox(g, 0.46, 2.2, 0.46, 0x3b281c, 0, 1.1, 0);
    const greens = [0x24473a, 0x2d5946, 0x1e3c31, 0x34664f];
    const tiers: [number, number, number][] = [
      [1.7, 2.4, 0.65],
      [2.3, 2.0, 0.65],
      [2.9, 1.55, 0.65],
      [3.5, 1.1, 0.65],
      [4.05, 0.65, 0.65],
      [4.48, 0.32, 0.45],
    ];
    tiers.forEach(([ty, w, h], i) => {
      addBox(g, w, h, w, greens[i % greens.length], 0, ty, 0, { roughness: 0.95 });
    });
  }
  parent.add(g);
}

function buildAmethystCluster(parent: THREE.Object3D, x: number, y: number, z: number, sc = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(sc);
  const baseMat = { emissive: 0x5c2da6, emissiveIntensity: 0.55, roughness: 0.22 };
  addBox(g, 0.14, 0.48, 0.14, 0xb57cff, 0, 0.22, 0, { ...baseMat, rx: 0.12, rz: -0.08 });
  addBox(g, 0.11, 0.34, 0.11, 0xcf9eff, 0.14, 0.15, 0.06, { ...baseMat, rx: -0.25, rz: -0.45 });
  addBox(g, 0.10, 0.28, 0.10, 0x9b5be8, -0.12, 0.13, -0.04, { ...baseMat, rx: 0.22, rz: 0.42 });
  addBox(g, 0.09, 0.24, 0.09, 0xd8b4ff, 0.02, 0.12, -0.14, { ...baseMat, rx: -0.48, rz: 0.12 });
  parent.add(g);
}

function buildVoxelSword(parent: THREE.Object3D) {
  const g = new THREE.Group();
  // Held angled outward away from Luna's body (to the left of frame) so face and outfit stay completely clear!
  addBox(g, 0.036, 0.16, 0.036, 0x5c3a21, 0, -0.05, 0.02, { roughness: 0.8 });
  addBox(g, 0.16, 0.04, 0.05, 0x2d8a8f, 0, 0.04, 0.02, { roughness: 0.35 });
  addBox(g, 0.062, 0.62, 0.022, 0x5ce5e8, 0, 0.36, 0.02, { emissive: 0x165e63, emissiveIntensity: 0.34, roughness: 0.2 });
  addBox(g, 0.038, 0.08, 0.022, 0xa8fafb, 0, 0.69, 0.02, { emissive: 0x2d8a90, emissiveIntensity: 0.36, roughness: 0.2 });
  g.rotation.set(0.20, 0, 0.54);
  parent.add(g);
}

function buildCake(parent: THREE.Object3D, x: number, y: number, z: number) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addBox(g, 0.42, 0.16, 0.42, 0x8f5630, 0, 0.08, 0);
  addBox(g, 0.44, 0.07, 0.44, 0xfff8f2, 0, 0.19, 0);
  for (const [cx, cz] of [[-0.1, -0.08], [0.1, 0.06], [0, -0.01], [-0.08, 0.11], [0.11, -0.1]] as [number, number][]) {
    addBox(g, 0.055, 0.032, 0.055, 0xe03a4f, cx, 0.235, cz);
  }
  parent.add(g);
}

function buildStandingPose(rig: YukiRig, opts: {
  x: number; z: number; yaw: number;
  headRx?: number; headRy?: number; headRz?: number;
  lArmRx?: number; lArmRz?: number; lForeRx?: number;
  rArmRx?: number; rArmRz?: number; rForeRx?: number;
  lThighRz?: number; rThighRz?: number; lThighRx?: number; rThighRx?: number;
  lShinRx?: number; rShinRx?: number;
  spineRx?: number; spineRy?: number; spineRz?: number;
}) {
  rig.root.position.set(opts.x, 0, opts.z);
  rig.root.rotation.y = opts.yaw;
  rig.spine.rotation.set(opts.spineRx ?? 0, opts.spineRy ?? 0, opts.spineRz ?? 0);
  rig.head.rotation.set(opts.headRx ?? 0, opts.headRy ?? 0, opts.headRz ?? 0);
  rig.leftUpperArm.rotation.set(opts.lArmRx ?? 0.06, 0, opts.lArmRz ?? 0.14);
  rig.leftForearm.rotation.set(opts.lForeRx ?? -0.18, 0, 0);
  rig.rightUpperArm.rotation.set(opts.rArmRx ?? 0.06, 0, opts.rArmRz ?? -0.14);
  rig.rightForearm.rotation.set(opts.rForeRx ?? -0.18, 0, 0);
  rig.leftThigh.rotation.set(opts.lThighRx ?? 0, 0, opts.lThighRz ?? 0.02);
  rig.leftShin.rotation.set(opts.lShinRx ?? 0, 0, 0);
  rig.rightThigh.rotation.set(opts.rThighRx ?? 0, 0, opts.rThighRz ?? -0.02);
  rig.rightShin.rotation.set(opts.rShinRx ?? 0, 0, 0);
  // Subtle natural hair flare so hair clears shoulders cleanly
  for (const h of rig.hairStrands) {
    if (h.zone === 'back') h.group.rotation.x = Math.max(h.baseRx, h.baseRx + Math.max(0, -(opts.headRx ?? 0)) * 1.05);
  }
}

function groundRig(rig: YukiRig, groundY = 0) {
  rig.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rig.root);
  rig.root.position.y += groundY - box.min.y;
  rig.root.updateMatrixWorld(true);
}

const OUT_DIR = 'docs/images';
fs.mkdirSync(OUT_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// SCENE 1: hero-quartet.jpg — All 4 REAL models on a golden sunset cliff!
// ---------------------------------------------------------------------------
function renderHeroQuartet() {
  const scene = new THREE.Group();
  const faceMap = new Map<THREE.Mesh, TextureData>();
  const texMap = new Map<THREE.Object3D, TextureData>();

  const grassTop = buildGrassTopTex([118, 174, 82]);
  const grassSide = buildGrassBlockTex([118, 174, 82], [122, 88, 62], [116, 176, 80]);

  // Grassy cliff ledge
  for (let gx = -5; gx <= 5; gx++) {
    for (let gz = -2; gz <= 2; gz++) {
      const mTop = addBox(scene, 1.0, 0.06, 1.0, 0xffffff, gx, -0.03, gz, { tex: grassTop, texMap });
      addBox(scene, 1.0, 0.94, 1.0, 0xffffff, gx, -0.53, gz, { tex: grassSide, texMap });
      void mTop;
    }
  }
  // Distant layered voxel hills silhouette
  for (let i = -8; i <= 8; i++) {
    const h = 1.6 + Math.sin(i * 0.7) * 1.2 + Math.cos(i * 0.3) * 0.9;
    addBox(scene, 2.2, h, 2.2, 0x62587c, i * 1.9, h * 0.5 - 2.6, -12 - (i % 3) * 1.8, { roughness: 1.0 });
  }
  // Soft sunset floating voxel clouds
  addBox(scene, 3.8, 0.55, 1.8, 0xffd1b0, -5.2, 4.1, -11, { emissive: 0xffa06b, emissiveIntensity: 0.35, roughness: 1.0 });
  addBox(scene, 4.5, 0.62, 1.8, 0xffccb8, 4.8, 4.6, -13, { emissive: 0xff9d72, emissiveIntensity: 0.35, roughness: 1.0 });

  // Cliff flowers & warm lanterns
  buildTulip(scene, -2.1, 0, 0.85, 0xf27999, 1.1);
  buildTulip(scene, -1.75, 0, 1.05, 0xffd966, 0.95);
  buildTulip(scene, 1.9, 0, 0.92, 0x9b87f5, 1.15);
  buildTulip(scene, 2.25, 0, 0.65, 0xff94b4, 0.9);
  buildTulip(scene, -0.35, 0, 1.18, 0xffffff, 0.82);
  buildTulip(scene, 0.55, 0, 1.22, 0x7ab8f5, 0.95);
  buildLantern(scene, -2.35, 0, -0.65);
  buildLantern(scene, 2.45, 0, -0.65);

  // Build all 4 ACTUAL models side-by-side at equal z=0 so true heights (1.58 / 1.70 / 1.70 / 1.79 m) pop clearly!
  const hana = buildChar('hana', 'happy');
  buildStandingPose(hana.rig, {
    x: -1.42, z: 0.0, yaw: 0.20,
    headRx: -0.04, headRy: 0.12, headRz: -0.07,
    rArmRx: -0.42, rArmRz: -0.82, rForeRx: -0.78, // cheerful wave!
    lArmRx: 0.08, lArmRz: 0.20, lForeRx: -0.25,
    lThighRz: 0.03, rThighRz: -0.03,
  });
  groundRig(hana.rig, 0);
  scene.add(hana.rig.root);
  faceMap.set(hana.rig.faceQuad, hana.faceTex);

  const yuki = buildChar('yuki', 'idle');
  buildStandingPose(yuki.rig, {
    x: -0.48, z: 0.0, yaw: 0.06,
    headRx: 0.02, headRy: 0.05, headRz: 0.05,
    lArmRx: 0.10, lArmRz: 0.14, lForeRx: -0.28,
    rArmRx: 0.10, rArmRz: -0.14, rForeRx: -0.28,
  });
  groundRig(yuki.rig, 0);
  scene.add(yuki.rig.root);
  faceMap.set(yuki.rig.faceQuad, yuki.faceTex);

  const sara = buildChar('sara', 'happy');
  buildStandingPose(sara.rig, {
    x: 0.48, z: 0.0, yaw: -0.08,
    headRx: -0.03, headRy: -0.08, headRz: -0.05,
    lArmRx: -0.08, lArmRz: 0.42, lForeRx: -0.72,
    rArmRx: 0.12, rArmRz: -0.18, rForeRx: -0.26,
    rThighRz: -0.04, lThighRz: 0.03,
  });
  groundRig(sara.rig, 0);
  scene.add(sara.rig.root);
  faceMap.set(sara.rig.faceQuad, sara.faceTex);

  const luna = buildChar('luna', 'idle');
  buildStandingPose(luna.rig, {
    x: 1.44, z: 0.0, yaw: -0.20,
    headRx: 0.01, headRy: -0.10, headRz: 0.04,
    lArmRx: 0.06, lArmRz: 0.12, lForeRx: -0.16,
    rArmRx: -0.16, rArmRz: -0.18, rForeRx: -0.35,
  });
  groundRig(luna.rig, 0);
  scene.add(luna.rig.root);
  faceMap.set(luna.rig.faceQuad, luna.faceTex);

  const tris: TriRecord[] = [];
  collectObjectTris(scene, tris, faceMap, texMap);

  const sunVec = new THREE.Vector3(-0.35, 0.36, 0.86).normalize();
  renderScene(tris, {
    width: 1600, height: 900,
    camPos: new THREE.Vector3(0.0, 1.18, 4.38),
    camTarget: new THREE.Vector3(0.0, 0.94, 0.0),
    fovDeg: 35,
    sunDir: sunVec,
    sunColor: [1.0, 0.80, 0.56],
    sunIntensity: 1.28,
    skyAmbient: [0.76, 0.54, 0.72],
    groundAmbient: [0.34, 0.22, 0.30],
    ambientIntensity: 0.46,
    rimDir: new THREE.Vector3(0.22, 0.30, -0.92),
    rimColor: [1.0, 0.62, 0.36],
    rimIntensity: 0.78,
    fogColor: [0.76, 0.30, 0.28],
    fogStart: 7,
    fogEnd: 20,
    exposure: 0.96,
    shadowHalfSize: 4.0,
    shadowCenter: new THREE.Vector3(0, 0.4, 0),
    shadowStrength: 0.42,
    pointLights: [
      { pos: new THREE.Vector3(-2.35, 0.25, -0.65), color: [1.0, 0.65, 0.26], intensity: 1.85, radius: 2.8 },
      { pos: new THREE.Vector3(2.45, 0.25, -0.65), color: [1.0, 0.65, 0.26], intensity: 1.85, radius: 2.8 },
    ],
    skyFn: (dir) => {
      // Steep gradient tailored to the visible horizon-to-top frame (dir.y ~ -0.02..+0.32)
      const t = Math.max(0, Math.min(1, (dir.y + 0.01) * 3.4));
      const mid = t < 0.45 ? t / 0.45 : 1;
      const hi = t >= 0.45 ? (t - 0.45) / 0.55 : 0;
      const r0 = 0.98 * (1 - mid) + 0.70 * mid;
      const g0 = 0.36 * (1 - mid) + 0.19 * mid;
      const b0 = 0.16 * (1 - mid) + 0.30 * mid;
      const r = r0 * (1 - hi) + 0.08 * hi;
      const g = g0 * (1 - hi) + 0.07 * hi;
      const b = b0 * (1 - hi) + 0.24 * hi;
      const s = Math.max(0, dir.dot(new THREE.Vector3(0.18, 0.06, -0.98).normalize()));
      const glow = Math.pow(s, 12) * 0.75 + Math.pow(s, 72) * 1.35;
      return [r + glow * 1.0, g + glow * 0.58, b + glow * 0.22];
    },
    bokeh: { count: 32, color: [1.0, 0.72, 0.40], sizeRange: [4, 16], seed: 101, alpha: 0.30 },
    vignette: 0.24,
  }, path.join(OUT_DIR, 'hero-quartet.jpg'));
}

// ---------------------------------------------------------------------------
// SCENE 2: tea-picnic.jpg — Yuki & Sarah under blooming cherry blossom trees!
// ---------------------------------------------------------------------------
function renderTeaPicnic() {
  const scene = new THREE.Group();
  const faceMap = new Map<THREE.Mesh, TextureData>();
  const texMap = new Map<THREE.Object3D, TextureData>();
  const grassTop = buildGrassTopTex([118, 182, 86]);
  const blanketTex = buildPicnicBlanketTex();

  // Lush meadow (tiled crisp 1x1 voxel grass!)
  addBox(scene, 14, 0.2, 14, 0xffffff, 0, -0.1, -1.5, { tex: grassTop, texMap, uvScale: 1.0 });
  // Checkered picnic blanket
  addBox(scene, 2.8, 0.035, 2.1, 0xffffff, 0, 0.017, 0.25, { tex: blanketTex, texMap, uvScale: 1.0 });

  buildVoxelTree(scene, -2.55, 0, -1.65, 'sakura', 1.15);
  buildVoxelTree(scene, 2.65, 0, -1.95, 'sakura', 1.25);
  buildVoxelTree(scene, -0.1, 0, -4.4, 'sakura', 1.35);

  buildCake(scene, 0.0, 0.035, 0.52);
  buildTulip(scene, -1.55, 0, 0.72, 0xf28db2, 1.05);
  buildTulip(scene, -1.25, 0, 1.02, 0xffffff, 0.9);
  buildTulip(scene, 1.55, 0, 0.65, 0x80c0f5, 1.05);
  buildTulip(scene, 1.85, 0, 0.95, 0xf7a1c4, 0.95);
  // Scattered fallen pink sakura petals
  for (let i = 0; i < 24; i++) {
    const px = Math.sin(i * 4.3) * 3.1;
    const pz = Math.cos(i * 2.9) * 2.2 - 0.3;
    addBox(scene, 0.08, 0.012, 0.08, i % 2 === 0 ? 0xffcfe0 : 0xf29ebc, px, 0.01, pz, { ry: i * 0.5 });
  }

  // Yuki (left, calm happy smile) & Sarah (right, lively joyful smile)
  const yuki = buildChar('yuki', 'happy');
  buildStandingPose(yuki.rig, {
    x: -0.78, z: 0.04, yaw: 0.30,
    headRx: 0.02, headRy: 0.14, headRz: 0.07,
    lArmRx: -0.16, lArmRz: 0.18, lForeRx: -0.45,
    rArmRx: 0.08, rArmRz: -0.14, rForeRx: -0.22,
  });
  groundRig(yuki.rig, 0.035);
  scene.add(yuki.rig.root);
  faceMap.set(yuki.rig.faceQuad, yuki.faceTex);

  const sara = buildChar('sara', 'happy');
  buildStandingPose(sara.rig, {
    x: 0.78, z: 0.04, yaw: -0.32,
    headRx: -0.02, headRy: -0.16, headRz: -0.07,
    lArmRx: 0.08, lArmRz: 0.18, lForeRx: -0.25,
    rArmRx: -0.40, rArmRz: -0.68, rForeRx: -0.76,
  });
  groundRig(sara.rig, 0.035);
  scene.add(sara.rig.root);
  faceMap.set(sara.rig.faceQuad, sara.faceTex);

  const tris: TriRecord[] = [];
  collectObjectTris(scene, tris, faceMap, texMap);

  renderScene(tris, {
    width: 1600, height: 900,
    camPos: new THREE.Vector3(0.0, 1.32, 3.65),
    camTarget: new THREE.Vector3(0.0, 0.90, 0.05),
    fovDeg: 38,
    sunDir: new THREE.Vector3(0.45, 0.78, 0.44).normalize(),
    sunColor: [1.0, 0.95, 0.88],
    sunIntensity: 1.25,
    skyAmbient: [0.88, 0.92, 1.0],
    groundAmbient: [0.58, 0.48, 0.46],
    ambientIntensity: 0.68,
    rimDir: new THREE.Vector3(-0.3, 0.4, -0.85),
    rimColor: [1.0, 0.86, 0.94],
    rimIntensity: 0.40,
    fogColor: [0.88, 0.86, 0.96],
    fogStart: 8,
    fogEnd: 20,
    exposure: 1.00,
    shadowHalfSize: 4.5,
    shadowStrength: 0.30,
    skyFn: (dir) => {
      const t = Math.max(0, Math.min(1, dir.y * 1.4 + 0.1));
      return [0.95 * (1 - t) + 0.44 * t, 0.84 * (1 - t) + 0.70 * t, 0.96 * (1 - t) + 0.98 * t];
    },
    bokeh: { count: 40, color: [1.0, 0.72, 0.84], sizeRange: [4, 13], seed: 202, alpha: 0.42 },
    vignette: 0.12,
  }, path.join(OUT_DIR, 'tea-picnic.jpg'));
}

// ---------------------------------------------------------------------------
// SCENE 3: wardrobe-atelier.jpg — Real 2-block Wardrobe block + sisters!
// ---------------------------------------------------------------------------
function renderWardrobeAtelier() {
  const scene = new THREE.Group();
  const faceMap = new Map<THREE.Mesh, TextureData>();
  const texMap = new Map<THREE.Object3D, TextureData>();
  const plankTex = buildPlankTex([176, 134, 88]);
  const wallTex = buildPlankTex([232, 214, 188]);

  // Cozy oak atelier room (crisp tiled 1x1 voxel planks!)
  addBox(scene, 9, 0.1, 7, 0xffffff, 0, -0.05, 0, { tex: plankTex, texMap, uvScale: 1.0 });
  addBox(scene, 9, 4.0, 0.2, 0xffffff, 0, 2.0, -2.0, { tex: wallTex, texMap, uvScale: 1.0 });
  addBox(scene, 0.2, 4.0, 7, 0xffffff, -3.5, 2.0, 0, { tex: wallTex, texMap, uvScale: 1.0 });
  addBox(scene, 0.2, 4.0, 7, 0xffffff, 3.5, 2.0, 0, { tex: wallTex, texMap, uvScale: 1.0 });
  // Oak baseboards & ceiling beams
  addBox(scene, 9, 0.18, 0.24, 0x7c5333, 0, 0.09, -1.94);
  addBox(scene, 9, 0.22, 0.28, 0x6b4528, 0, 2.85, -1.9);
  // Soft woven rug
  addBox(scene, 3.6, 0.02, 2.1, 0xd8a8b5, 0.0, 0.01, 0.1);
  addBox(scene, 3.3, 0.024, 1.8, 0xf2e4ea, 0.0, 0.012, 0.1);
  // Bright daylight window on left back wall
  addBox(scene, 1.35, 1.35, 0.12, 0xd6ecff, -2.15, 1.55, -1.92, { emissive: 0xaad4ff, emissiveIntensity: 0.72 });
  addBox(scene, 1.48, 0.09, 0.18, 0x6b4528, -2.15, 2.23, -1.90);
  addBox(scene, 1.48, 0.09, 0.18, 0x6b4528, -2.15, 0.87, -1.90);
  addBox(scene, 0.08, 1.35, 0.18, 0x6b4528, -2.15, 1.55, -1.90);
  addBox(scene, 1.42, 0.07, 0.18, 0x6b4528, -2.15, 1.55, -1.90);

  // REAL 2-block Wardrobe block using ACTUAL exported mod PNG textures!
  buildTexturedWardrobe(scene, texMap, 0.0, 0.0, -1.18, 0);

  // Potted tulip & warm hanging lanterns visible fully inside frame
  addBox(scene, 0.26, 0.24, 0.26, 0x9c5a3c, 1.85, 0.12, -1.25);
  buildTulip(scene, 1.85, 0.24, -1.25, 0xf27da2, 1.25);
  buildLantern(scene, 0.0, 2.12, -0.55, 0.65);
  buildLantern(scene, -1.35, 2.02, -0.85, 0.75);

  // Yuki on left in classic outfit
  const yuki = buildChar('yuki', 'idle');
  buildStandingPose(yuki.rig, {
    x: -1.15, z: 0.10, yaw: 0.26,
    headRx: 0.01, headRy: 0.12, headRz: 0.04,
    lArmRx: 0.08, lArmRz: 0.16, lForeRx: -0.22,
    rArmRx: -0.18, rArmRz: -0.24, rForeRx: -0.45,
  });
  groundRig(yuki.rig, 0.02);
  scene.add(yuki.rig.root);
  faceMap.set(yuki.rig.faceQuad, yuki.faceTex);

  // Sarah on right in an alternate real wardrobe outfit (shows wardrobe customization!)
  const sara = buildChar('sara', 'happy');
  const sCat = getWardrobeCatalog('sara');
  const sDef = getDefaultOutfit('sara');
  applyWardrobeToRig(sara.rig, 'sara', {
    ...sDef,
    top: sCat.top[1]?.id ?? sDef.top,
    skirt: sCat.skirt[2]?.id ?? sDef.skirt,
    stockings: sCat.stockings[1]?.id ?? sDef.stockings,
  });
  buildStandingPose(sara.rig, {
    x: 1.15, z: 0.10, yaw: -0.30,
    headRx: -0.02, headRy: -0.14, headRz: -0.06,
    lArmRx: -0.06, lArmRz: 0.40, lForeRx: -0.72,
    rArmRx: 0.10, rArmRz: -0.18, rForeRx: -0.24,
  });
  groundRig(sara.rig, 0.02);
  scene.add(sara.rig.root);
  faceMap.set(sara.rig.faceQuad, sara.faceTex);

  const tris: TriRecord[] = [];
  collectObjectTris(scene, tris, faceMap, texMap);

  renderScene(tris, {
    width: 1600, height: 900,
    camPos: new THREE.Vector3(0.0, 1.38, 3.92),
    camTarget: new THREE.Vector3(0.0, 1.02, -0.35),
    fovDeg: 38,
    sunDir: new THREE.Vector3(-0.62, 0.55, 0.56).normalize(),
    sunColor: [1.0, 0.94, 0.84],
    sunIntensity: 1.10,
    skyAmbient: [0.92, 0.85, 0.78],
    groundAmbient: [0.55, 0.44, 0.34],
    ambientIntensity: 0.62,
    rimDir: new THREE.Vector3(0.2, 0.4, -0.9),
    rimColor: [1.0, 0.86, 0.68],
    rimIntensity: 0.38,
    fogColor: [0.82, 0.72, 0.62],
    fogStart: 8,
    fogEnd: 22,
    exposure: 1.00,
    shadowHalfSize: 4.2,
    shadowCenter: new THREE.Vector3(0, 0.5, -0.5),
    shadowStrength: 0.30,
    pointLights: [
      { pos: new THREE.Vector3(0.0, 2.24, -0.55), color: [1.0, 0.76, 0.42], intensity: 1.5, radius: 4.8 },
      { pos: new THREE.Vector3(-1.35, 2.14, -0.85), color: [1.0, 0.76, 0.42], intensity: 1.25, radius: 4.4 },
    ],
    skyFn: () => [0.86, 0.78, 0.70],
    vignette: 0.16,
  }, path.join(OUT_DIR, 'wardrobe-atelier.jpg'));
}

// ---------------------------------------------------------------------------
// SCENE 4: cozy-bedroom.jpg — Yuki actually lying on her side on the bed!
// ---------------------------------------------------------------------------
function renderCozyBedroom() {
  const scene = new THREE.Group();
  const faceMap = new Map<THREE.Mesh, TextureData>();
  const texMap = new Map<THREE.Object3D, TextureData>();
  const plankTex = buildPlankTex([138, 96, 62]);
  const wallTex = buildPlankTex([192, 162, 132]);

  // Cozy evening bedroom (crisp tiled planks!)
  addBox(scene, 8, 0.1, 7, 0xffffff, 0, -0.05, 0, { tex: plankTex, texMap, uvScale: 1.0 });
  addBox(scene, 8, 3.8, 0.2, 0xffffff, 0, 1.9, -1.75, { tex: wallTex, texMap, uvScale: 1.0 });
  addBox(scene, 0.2, 3.8, 7, 0xffffff, -3.2, 1.9, 0, { tex: wallTex, texMap, uvScale: 1.0 });
  addBox(scene, 0.2, 3.8, 7, 0xffffff, 3.2, 1.9, 0, { tex: wallTex, texMap, uvScale: 1.0 });
  addBox(scene, 8, 0.16, 0.22, 0x5c3b22, 0, 0.08, -1.68);
  // Rug
  addBox(scene, 3.2, 0.02, 2.2, 0x8d4854, -0.25, 0.01, 0.15);
  addBox(scene, 2.9, 0.024, 1.9, 0xcaa0a6, -0.25, 0.012, 0.15);

  // Night window with deep starry indigo twilight
  addBox(scene, 1.25, 1.25, 0.12, 0x1b274d, -1.65, 1.72, -1.66, { emissive: 0x20356b, emissiveIntensity: 0.72 });
  addBox(scene, 0.16, 0.16, 0.05, 0xfff3c4, -1.35, 2.02, -1.58, { emissive: 0xffe48c, emissiveIntensity: 1.5 });
  addBox(scene, 1.38, 0.08, 0.18, 0x4d311c, -1.65, 2.35, -1.65);
  addBox(scene, 1.38, 0.08, 0.18, 0x4d311c, -1.65, 1.09, -1.65);
  addBox(scene, 0.07, 1.25, 0.18, 0x4d311c, -1.65, 1.72, -1.65);

  // Real 2-block Wardrobe on the right side
  buildTexturedWardrobe(scene, texMap, 1.72, 0.0, -1.12, -0.24);

  // Minecraft Bed (horizontal along X so head is at -X on white pillow!)
  const bed = new THREE.Group();
  bed.position.set(-0.35, 0, -0.22);
  for (const [lx, lz] of [[-0.95, -0.45], [-0.95, 0.45], [0.95, -0.45], [0.95, 0.45]]) {
    addBox(bed, 0.18, 0.22, 0.18, 0x6b4528, lx, 0.11, lz);
  }
  addBox(bed, 2.12, 0.16, 1.12, 0x8f5f36, 0, 0.28, 0);
  addBox(bed, 2.04, 0.18, 1.04, 0xf2eee8, 0, 0.44, 0);
  addBox(bed, 0.48, 0.13, 0.86, 0xffffff, -0.74, 0.57, 0);
  addBox(bed, 1.38, 0.20, 1.06, 0xc73c46, 0.34, 0.45, 0);
  scene.add(bed);

  // Bedside nightstand & glowing lantern
  addBox(scene, 0.56, 0.56, 0.56, 0x70482a, -1.80, 0.28, -0.22);
  buildLantern(scene, -1.80, 0.56, -0.22);
  buildLantern(scene, 0.95, 2.25, -0.45, 0.72);

  // Bed pillow slightly wider/plumper so Yuki's head nestles cleanly on it
  const pillowMesh = bed.children[bed.children.length - 2] as THREE.Mesh;
  if (pillowMesh) pillowMesh.scale.set(1.16, 1.12, 1.06);

  // Yuki ACTUALLY lying peacefully on her side on the bed mattress with eyes CLOSED!
  // With rotation.set(0, 0, Math.PI * 0.5), local +Y (head) -> world -X (white pillow),
  // local -Y (feet) -> world +X (red blanket), and local +Z (face) stays facing the camera!
  const yuki = buildChar('yuki', 'blink_closed');
  yuki.rig.root.rotation.order = 'XYZ';
  yuki.rig.root.position.set(0, 0, -0.20);
  yuki.rig.root.rotation.set(0, 0, Math.PI * 0.5);
  yuki.rig.pelvis.rotation.order = 'XYZ';
  yuki.rig.pelvis.rotation.set(0.0, 0.12, 0);
  yuki.rig.spine.rotation.set(0.0, 0.05, 0);
  yuki.rig.head.rotation.set(0.04, 0.10, -0.05);
  // Tuck both arms gently forward/along her waist so she rests neatly like sleeping on her side
  yuki.rig.leftUpperArm.rotation.set(-0.24, 0, 0.14);
  yuki.rig.leftForearm.rotation.set(-0.48, 0, 0);
  yuki.rig.rightUpperArm.rotation.set(-0.22, 0, -0.06);
  yuki.rig.rightForearm.rotation.set(-0.32, 0, 0);
  // Relaxed slightly bent legs
  yuki.rig.leftThigh.rotation.set(-0.14, 0, 0.03);
  yuki.rig.leftShin.rotation.set(0.24, 0, 0);
  yuki.rig.rightThigh.rotation.set(-0.08, 0, -0.02);
  yuki.rig.rightShin.rotation.set(0.16, 0, 0);

  // Measure EXACT bounds strictly from visible character meshes (no hidden helpers!)
  yuki.rig.root.updateMatrixWorld(true);
  let minY = Infinity, minX = Infinity, maxX = -Infinity;
  const vTmp = new THREE.Vector3();
  yuki.rig.root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh || !isVisibleChain(obj)) return;
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur.name && SKIP_SUBSTRINGS.some((s) => cur!.name.includes(s))) return;
      cur = cur.parent;
    }
    const pos = ((obj as THREE.Mesh).geometry as THREE.BufferGeometry).attributes.position;
    if (!pos) return;
    for (let i = 0; i < pos.count; i += 3) {
      vTmp.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      if (vTmp.y < minY) minY = vTmp.y;
      if (vTmp.x < minX) minX = vTmp.x;
      if (vTmp.x > maxX) maxX = vTmp.x;
    }
  });
  // Seat her body flush on top of the red blanket (y = 0.55), head centered on white pillow (x = -1.12)
  yuki.rig.root.position.y += 0.54 - minY;
  const targetMinX = -1.32;
  yuki.rig.root.position.x += targetMinX - minX;
  yuki.rig.root.updateMatrixWorld(true);
  scene.add(yuki.rig.root);
  faceMap.set(yuki.rig.faceQuad, yuki.faceTex);

  const tris: TriRecord[] = [];
  collectObjectTris(scene, tris, faceMap, texMap);

  renderScene(tris, {
    width: 1600, height: 900,
    camPos: new THREE.Vector3(-0.22, 1.88, 2.86),
    camTarget: new THREE.Vector3(-0.08, 0.72, -0.26),
    fovDeg: 40,
    sunDir: new THREE.Vector3(-0.45, 0.65, 0.60).normalize(),
    sunColor: [0.58, 0.66, 0.96],
    sunIntensity: 0.34,
    skyAmbient: [0.46, 0.40, 0.58],
    groundAmbient: [0.28, 0.20, 0.16],
    ambientIntensity: 0.48,
    rimDir: new THREE.Vector3(-0.5, 0.5, -0.7),
    rimColor: [1.0, 0.78, 0.44],
    rimIntensity: 0.42,
    fogColor: [0.18, 0.15, 0.22],
    fogStart: 8,
    fogEnd: 20,
    exposure: 1.04,
    shadowHalfSize: 4.0,
    shadowCenter: new THREE.Vector3(0, 0.5, -0.3),
    shadowStrength: 0.30,
    pointLights: [
      { pos: new THREE.Vector3(-1.80, 0.85, -0.22), color: [1.0, 0.68, 0.28], intensity: 2.55, radius: 5.5 },
      { pos: new THREE.Vector3(0.95, 2.38, -0.45), color: [1.0, 0.72, 0.34], intensity: 1.95, radius: 5.8 },
    ],
    skyFn: () => [0.14, 0.12, 0.20],
    bokeh: { count: 24, color: [1.0, 0.76, 0.38], sizeRange: [4, 12], seed: 404, alpha: 0.28 },
    vignette: 0.26,
  }, path.join(OUT_DIR, 'cozy-bedroom.jpg'));
}

// ---------------------------------------------------------------------------
// SCENE 5: forest-adventure.jpg — Luna (1.79m) & Hana (1.58m) in spruce forest!
// ---------------------------------------------------------------------------
function renderForestAdventure() {
  const scene = new THREE.Group();
  const faceMap = new Map<THREE.Mesh, TextureData>();
  const texMap = new Map<THREE.Object3D, TextureData>();
  const forestGrass = buildGrassTopTex([76, 126, 72]);

  // Crisp tiled forest floor
  addBox(scene, 18, 0.2, 18, 0xffffff, 0, -0.1, -2.5, { tex: forestGrass, texMap, uvScale: 1.0 });
  // Flush mossy stone stepping stones
  addBox(scene, 1.3, 0.014, 1.0, 0x737c70, -0.55, 0.007, 0.25);
  addBox(scene, 1.0, 0.014, 0.85, 0x6c7866, 0.72, 0.007, 0.02);

  buildVoxelTree(scene, -2.8, 0, -1.8, 'spruce', 1.25);
  buildVoxelTree(scene, 2.75, 0, -1.5, 'spruce', 1.2);
  buildVoxelTree(scene, -1.35, 0, -4.6, 'spruce', 1.45);
  buildVoxelTree(scene, 1.25, 0, -4.9, 'spruce', 1.35);
  buildVoxelTree(scene, -4.2, 0, -4.2, 'spruce', 1.5);
  buildVoxelTree(scene, 4.1, 0, -4.2, 'spruce', 1.4);

  // Glowing amethyst clusters & sweet berry bush
  buildAmethystCluster(scene, -1.85, 0, 0.55, 1.25);
  buildAmethystCluster(scene, -1.45, 0, -0.85, 1.0);
  // Sweet berry bush
  addBox(scene, 0.62, 0.52, 0.62, 0x2e6138, 1.75, 0.26, 0.35);
  for (const [bx, by, bz] of [[1.55, 0.42, 0.67], [1.88, 0.34, 0.67], [1.72, 0.53, 0.52], [1.95, 0.44, 0.24]]) {
    addBox(scene, 0.08, 0.08, 0.08, 0xff456b, bx, by, bz, { emissive: 0xaa1a38, emissiveIntensity: 0.48 });
  }
  buildTulip(scene, 0.15, 0, 0.85, 0xa882ff, 1.0);
  buildTulip(scene, -0.35, 0, 1.08, 0x7ac5ff, 0.9);

  // Tall Luna (1.79m) holding diamond sword outward clear of her face!
  const luna = buildChar('luna', 'combat');
  buildStandingPose(luna.rig, {
    x: -0.68, z: 0.0, yaw: 0.24,
    headRx: -0.02, headRy: 0.08, headRz: 0.03,
    rArmRx: -0.18, rArmRz: -0.44, rForeRx: -0.36,
    lArmRx: 0.12, lArmRz: 0.18, lForeRx: -0.28,
    lThighRx: -0.06, rThighRx: 0.05,
  });
  buildVoxelSword(luna.rig.rightHand);
  groundRig(luna.rig, 0.014);
  scene.add(luna.rig.root);
  faceMap.set(luna.rig.faceQuad, luna.faceTex);

  // Petite cheerful Hana (1.58m) at exact same z=0 so real height contrast shines!
  const hana = buildChar('hana', 'happy');
  buildStandingPose(hana.rig, {
    x: 0.72, z: 0.0, yaw: -0.30,
    headRx: -0.03, headRy: -0.16, headRz: -0.07,
    rArmRx: -0.34, rArmRz: -0.48, rForeRx: -0.66,
    lArmRx: 0.06, lArmRz: 0.22, lForeRx: -0.22,
  });
  groundRig(hana.rig, 0.014);
  scene.add(hana.rig.root);
  faceMap.set(hana.rig.faceQuad, hana.faceTex);

  const tris: TriRecord[] = [];
  collectObjectTris(scene, tris, faceMap, texMap);

  renderScene(tris, {
    width: 1600, height: 900,
    camPos: new THREE.Vector3(0.0, 1.38, 3.85),
    camTarget: new THREE.Vector3(0.0, 0.96, 0.0),
    fovDeg: 36,
    sunDir: new THREE.Vector3(0.55, 0.62, 0.56).normalize(),
    sunColor: [1.0, 0.96, 0.80],
    sunIntensity: 1.22,
    skyAmbient: [0.68, 0.86, 0.90],
    groundAmbient: [0.34, 0.44, 0.34],
    ambientIntensity: 0.72,
    rimDir: new THREE.Vector3(-0.35, 0.45, -0.82),
    rimColor: [0.76, 0.94, 1.0],
    rimIntensity: 0.46,
    fogColor: [0.56, 0.74, 0.74],
    fogStart: 5.5,
    fogEnd: 16,
    exposure: 1.04,
    shadowHalfSize: 4.5,
    shadowStrength: 0.34,
    pointLights: [
      { pos: new THREE.Vector3(-1.85, 0.45, 0.55), color: [0.74, 0.42, 1.0], intensity: 1.6, radius: 3.4 },
    ],
    skyFn: (dir) => {
      const t = Math.max(0, Math.min(1, dir.y * 1.4 + 0.1));
      return [0.72 * (1 - t) + 0.38 * t, 0.86 * (1 - t) + 0.66 * t, 0.84 * (1 - t) + 0.78 * t];
    },
    bokeh: { count: 28, color: [0.98, 0.95, 0.66], sizeRange: [3, 11], seed: 505, alpha: 0.36 },
    vignette: 0.14,
  }, path.join(OUT_DIR, 'forest-adventure.jpg'));
}

renderHeroQuartet();
renderTeaPicnic();
renderWardrobeAtelier();
renderCozyBedroom();
renderForestAdventure();
console.log('All 5 authentic README renders completed!');
