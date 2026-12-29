/**
 * 1:1 Orthographic-Measured Modular Blockbench-Style Minecraft x Anime Rig for Yuki Companion.
 *
 * Calibrated directly against the user's FRONT / SIDE / BACK tracing board (1.700 m tall):
 *   - Crown top:         y = 1.696 m (flat-stepped voxel crown, width 0.340 m)
 *   - Hair SIDE depth:   front +0.165 m / back -0.215 m (total 0.380 m) flaring slightly at nape
 *   - Hair bottom edge:  y = 1.334 m (stepped voxel notches + center bang between eyes)
 *   - Head & Face:       chin y = 1.382 m, eye center y = 1.445 m, visible neck 1.300..1.382 m
 *   - Shoulder line:     y = 1.294 m (clean Blockbench shoulder silhouette)
 *   - Bust peak (SIDE):  y = 1.168 m, front +0.164 m, back -0.083 m (total 0.247 m)
 *   - Waistband:         y = 0.992 m (SIDE front +0.096 m, back -0.090 m)
 *   - Skirt hem:         y = 0.765 m (FRONT width ~0.44 m, SIDE +0.154 / -0.164 m)
 *   - Bare thigh band:   y = 0.679 .. 0.765 m (generous 0.086 m peach band under pleats!)
 *   - Hands:             wrists ~0.84 m, fingertips ~0.75 m right at skirt hem level
 *   - Calf curve (SIDE): peaks backward at y = 0.36 m, back -0.120 m
 *   - Sneakers:          collar top y = 0.185 m, length 0.235 m (front +0.123 / back -0.109 m),
 *                        soles dead-flush at y = 0.000 m
 *
 * Every component is cleanly separated into detachable named Groups for 1:1 inspection
 * and exploded-view viewing:
 *   hair | head | torso | shirt | sleeves | arms | skirt | legs | stockings | shoes
 */

import * as THREE from 'three';

export type ModelPartId =
  | 'hair'
  | 'head'
  | 'torso'
  | 'shirt'
  | 'sleeves'
  | 'arms'
  | 'skirt'
  | 'legs'
  | 'stockings'
  | 'shoes';

export const MODEL_PART_META: { id: ModelPartId; label: string }[] = [
  { id: 'hair', label: 'Волосы' },
  { id: 'head', label: 'Голова' },
  { id: 'torso', label: 'Торс' },
  { id: 'shirt', label: 'Рубашка' },
  { id: 'sleeves', label: 'Рукава' },
  { id: 'arms', label: 'Руки' },
  { id: 'skirt', label: 'Юбка' },
  { id: 'legs', label: 'Ноги' },
  { id: 'stockings', label: 'Чулки' },
  { id: 'shoes', label: 'Кроссовки' },
];

export type PartVisibilityMap = Record<ModelPartId, boolean>;

export const DEFAULT_PART_VISIBILITY: PartVisibilityMap = {
  hair: true,
  head: true,
  torso: true,
  shirt: true,
  sleeves: true,
  arms: true,
  skirt: true,
  legs: true,
  stockings: true,
  shoes: true,
};

export interface ExplodableEntry {
  id: ModelPartId;
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  explodeDelta: THREE.Vector3;
}

export interface LoftRing {
  y: number;
  rx: number;
  rzFront: number;
  rzBack: number;
  cx?: number;
  cz?: number;
  color?: number;
}

function linearLerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function resampleRingsLinear(rings: LoftRing[], subdivisionsPerSpan = 2): LoftRing[] {
  if (rings.length < 2 || subdivisionsPerSpan <= 1) return rings;
  const out: LoftRing[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const p1 = rings[i];
    const p2 = rings[i + 1];
    const steps = i === rings.length - 2 ? subdivisionsPerSpan + 1 : subdivisionsPerSpan;
    for (let j = 0; j < steps; j++) {
      const t = j / subdivisionsPerSpan;
      out.push({
        y: linearLerp(p1.y, p2.y, t),
        rx: linearLerp(p1.rx, p2.rx, t),
        rzFront: linearLerp(p1.rzFront, p2.rzFront, t),
        rzBack: linearLerp(p1.rzBack, p2.rzBack, t),
        cx: linearLerp(p1.cx ?? 0, p2.cx ?? 0, t),
        cz: linearLerp(p1.cz ?? 0, p2.cz ?? 0, t),
      });
    }
  }
  return out;
}

export interface FacetedLoftOptions {
  segments?: number;
  subdivisions?: number;
  capTop?: boolean;
  capBottom?: boolean;
  phaseOffset?: number;
  sculptFn?: (
    v: number,
    y: number,
    angle: number,
    baseX: number,
    baseZ: number
  ) => { x: number; y: number; z: number };
  colorFn?: (v: number, y: number, angle: number) => THREE.Color;
  roundness?: number;
}

export function buildFacetedLoft(
  controlRings: LoftRing[],
  opts: FacetedLoftOptions = {}
): THREE.BufferGeometry {
  const segments = opts.segments ?? 12;
  const subdivisions = opts.subdivisions ?? 2;
  const capTop = opts.capTop ?? true;
  const capBottom = opts.capBottom ?? true;
  const roundness = opts.roundness ?? 2.0;
  const phaseOffset = opts.phaseOffset ?? 0;

  const rings = resampleRingsLinear(controlRings, subdivisions);
  const ringCount = rings.length;
  const stride = segments + 1;

  const gridPos: number[][] = [];
  const gridCol: THREE.Color[][] = [];

  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r];
    const cx = ring.cx ?? 0;
    const cz = ring.cz ?? 0;
    const v = r / Math.max(1, ringCount - 1);
    const rowPos: number[] = [];
    const rowCol: THREE.Color[] = [];

    for (let s = 0; s <= segments; s++) {
      const u = s / segments;
      const angle = u * Math.PI * 2 + phaseOffset;
      const rawCos = Math.cos(angle);
      const rawSin = Math.sin(angle);

      let cos = rawCos;
      let sin = rawSin;
      if (Math.abs(roundness - 2.0) > 0.01) {
        const exp = 2.0 / roundness;
        cos = Math.sign(rawCos) * Math.pow(Math.abs(rawCos), exp);
        sin = Math.sign(rawSin) * Math.pow(Math.abs(rawSin), exp);
      }

      const rz = sin >= 0 ? ring.rzFront : ring.rzBack;
      let px = cx + cos * ring.rx;
      let py = ring.y;
      let pz = cz + sin * rz;

      if (opts.sculptFn) {
        const d = opts.sculptFn(v, ring.y, angle, px, pz);
        px = d.x;
        py = d.y;
        pz = d.z;
      }

      rowPos.push(px, py, pz);
      rowCol.push(opts.colorFn ? opts.colorFn(v, ring.y, angle) : new THREE.Color(ring.color ?? 0xffffff));
    }
    gridPos.push(rowPos);
    gridCol.push(rowCol);
  }

  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const tmpColor = new THREE.Color();

  for (let r = 0; r < ringCount; r++) {
    positions.push(...gridPos[r]);
    for (let s = 0; s <= segments; s++) {
      const c = gridCol[r][s];
      colors.push(c.r, c.g, c.b);
    }
  }

  for (let r = 0; r < ringCount - 1; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  if (capTop) {
    const base = (ringCount - 1) * stride;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (let s = 0; s < segments; s++) {
      sx += positions[(base + s) * 3];
      sy += positions[(base + s) * 3 + 1];
      sz += positions[(base + s) * 3 + 2];
    }
    const centerIdx = positions.length / 3;
    positions.push(sx / segments, sy / segments, sz / segments);
    const top = rings[ringCount - 1];
    const tc = opts.colorFn ? opts.colorFn(1, top.y, 0) : tmpColor.setHex(top.color ?? 0xffffff);
    colors.push(tc.r, tc.g, tc.b);
    for (let s = 0; s < segments; s++) {
      indices.push(centerIdx, base + s + 1, base + s);
    }
  }

  if (capBottom) {
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (let s = 0; s < segments; s++) {
      sx += positions[s * 3];
      sy += positions[s * 3 + 1];
      sz += positions[s * 3 + 2];
    }
    const centerIdx = positions.length / 3;
    positions.push(sx / segments, sy / segments, sz / segments);
    const bot = rings[0];
    const bc = opts.colorFn ? opts.colorFn(0, bot.y, 0) : tmpColor.setHex(bot.color ?? 0xffffff);
    colors.push(bc.r, bc.g, bc.b);
    for (let s = 0; s < segments; s++) {
      indices.push(centerIdx, s, s + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildBeveledBoxGeo(
  w: number,
  h: number,
  d: number,
  bevel = 0.008,
  bevelSegs = 2
): THREE.BufferGeometry {
  const r = Math.min(bevel, w * 0.24, h * 0.24, d * 0.24);
  const innerW = Math.max(0.002, w - 2 * r);
  const innerH = Math.max(0.002, h - 2 * r);
  const depth = Math.max(0.002, d - 2 * r);
  const cr = Math.min(r * 0.65, innerW * 0.35, innerH * 0.35);

  const hw = innerW / 2;
  const hh = innerH / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + cr, -hh);
  shape.lineTo(hw - cr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  shape.lineTo(hw, hh - cr);
  shape.quadraticCurveTo(hw, hh, hw - cr, hh);
  shape.lineTo(-hw + cr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  shape.lineTo(-hw, -hh + cr);
  shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: bevelSegs,
    curveSegments: 4,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

export interface ClothSkirtHandle {
  group: THREE.Group;
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  radialSegments: number;
  verticalRings: number;
  angles: Float32Array;
  waistX: Float32Array;
  waistZ: Float32Array;
  hemX: Float32Array;
  hemZ: Float32Array;
  length: number;
  colFlare: Float32Array;
  colVel: Float32Array;
}

/**
 * Watertight 14-pleat origami skirt calibrated 1:1 to reference:
 *   Waistband top y = 0.992 m (waist width ~0.256 m, depth front +0.094 / back -0.098 m)
 *   Hem y = 0.765 m (length 0.227 m, FRONT width ~0.440 m, SIDE front +0.154 / back -0.164 m)
 */
export type RigVariant = 'yuki' | 'sora' | 'hana' | 'luna';

export function getVariantHeightScale(variant: RigVariant): number {
  switch (variant) {
    case 'hana':
      return 0.929; // ~1.58 m petite
    case 'luna':
      return 1.053; // ~1.79 m tall & graceful
    default:
      return 1.0; // ~1.70 m (Yuki & Sarah)
  }
}

function buildWatertightPleatedSkirt(variant: RigVariant = 'yuki'): ClothSkirtHandle {
  const isSora = variant === 'sora';
  const isHana = variant === 'hana';
  const isLuna = variant === 'luna';
  const pleatCount = 14;
  const radialSegments = pleatCount * 4;
  const verticalRings = isSora || isHana || isLuna ? 12 : 8;
  // Luna wears a slightly longer graceful midi-mini; Hana's is slightly flouncier & shorter
  const length = isLuna ? 0.258 : isHana ? 0.222 : isSora ? 0.238 : 0.236;

  const angles = new Float32Array(radialSegments);
  const waistX = new Float32Array(radialSegments);
  const waistZ = new Float32Array(radialSegments);
  const hemX = new Float32Array(radialSegments);
  const hemZ = new Float32Array(radialSegments);
  const colFlare = new Float32Array(radialSegments);
  const colVel = new Float32Array(radialSegments);

  for (let s = 0; s < radialSegments; s++) {
    const a = (s / radialSegments) * Math.PI * 2;
    angles[s] = a;
    const cos = Math.cos(a);
    const sin = Math.sin(a);

    const phase = (s % 4) / 4;
    const pleatShape = phase === 0 ? 1.0 : phase === 2 ? -1.0 : 0.0;
    const pleatTop = pleatShape * 0.003;
    const pleatBot = pleatShape * (isHana ? 0.019 : isLuna ? 0.018 : isSora ? 0.017 : 0.016);

    const wX = isLuna ? 0.120 : isHana ? 0.127 : 0.125;
    const wZf = isLuna ? 0.092 : isHana ? 0.097 : 0.095;
    const wZb = isLuna ? 0.096 : isHana ? 0.100 : 0.098;
    waistX[s] = cos * (wX + pleatTop);
    waistZ[s] = sin * ((sin >= 0 ? wZf : wZb) + pleatTop);

    // Calibrated A-line hem clearing the sleeve cuff cleanly in SIDE view while keeping crisp flare in FRONT/BACK
    const hX = isHana ? 0.224 : isLuna ? 0.218 : isSora ? 0.214 : 0.200;
    const hZf = isHana ? 0.165 : isLuna ? 0.160 : isSora ? 0.156 : 0.162;
    const hZb = isHana ? 0.172 : isLuna ? 0.166 : isSora ? 0.162 : 0.168;
    hemX[s] = cos * (hX + pleatBot);
    hemZ[s] = sin * ((sin >= 0 ? hZf : hZb) + pleatBot);
  }

  const stride = radialSegments + 1;
  const vertCount = verticalRings * stride;
  const positions = new Float32Array(vertCount * 3);
  const colors = new Float32Array(vertCount * 3);
  const indices: number[] = [];

  const ridgeColor = new THREE.Color(
    isHana ? 0x7c2f48 : isLuna ? 0x412d5c : isSora ? 0x354672 : 0x3d3442
  );
  const valleyColor = new THREE.Color(
    isHana ? 0x34111d : isLuna ? 0x160f24 : isSora ? 0x12192e : 0x141017
  );
  const bandColor = new THREE.Color(
    isHana ? 0x521d2e : isLuna ? 0x241838 : isSora ? 0x1a233d : 0x201922
  );
  const hemRim = new THREE.Color(
    isHana ? 0xa9546b : isLuna ? 0x6f5599 : isSora ? 0x5c75a8 : 0x4b4050
  );
  const stripeColor = new THREE.Color(
    isHana ? 0xfaebd9 : isLuna ? 0xd0c2f0 : 0xdce8fa
  );
  const cTmp = new THREE.Color();

  for (let r = 0; r < verticalRings; r++) {
    const t = r / (verticalRings - 1);
    const pleatBlend = THREE.MathUtils.smoothstep(t, 0.0, 0.22);
    const bend = Math.pow(t, isHana ? 0.54 : 0.58);
    // Twin crisp hem stripes for Sora, Hana & Luna
    const onStripe =
      (isSora || isHana || isLuna) &&
      ((t >= 0.72 && t <= 0.79) || (t >= 0.87 && t <= 0.93));
    for (let s = 0; s <= radialSegments; s++) {
      const col = s % radialSegments;
      const idx = r * stride + s;
      const phase = (col % 4) / 4;
      const wave01 = phase === 0 ? 1.0 : phase === 2 ? 0.0 : 0.46;

      cTmp.copy(valleyColor).lerp(ridgeColor, wave01);
      cTmp.lerp(bandColor, 1 - pleatBlend);
      if (t > 0.86) cTmp.lerp(hemRim, 0.36);
      if (onStripe) cTmp.lerp(stripeColor, isLuna ? 0.72 + wave01 * 0.22 : 0.78 + wave01 * 0.20);

      colors[idx * 3 + 0] = cTmp.r;
      colors[idx * 3 + 1] = cTmp.g;
      colors[idx * 3 + 2] = cTmp.b;

      positions[idx * 3 + 0] = waistX[col] + (hemX[col] - waistX[col]) * bend;
      positions[idx * 3 + 1] = -t * length;
      positions[idx * 3 + 2] = waistZ[col] + (hemZ[col] - waistZ[col]) * bend;
    }
  }

  for (let r = 0; r < verticalRings - 1; r++) {
    for (let s = 0; s < radialSegments; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.90,
    metalness: 0.0,
    flatShading: true,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, mat);
  mesh.name = 'pleated_skirt_cloth';
  const group = new THREE.Group();
  group.name = 'skirt_waist';
  group.add(mesh);

  return {
    group,
    mesh,
    geometry,
    radialSegments,
    verticalRings,
    angles,
    waistX,
    waistZ,
    hemX,
    hemZ,
    length,
    colFlare,
    colVel,
  };
}

export interface HairStrandHandle {
  group: THREE.Group;
  baseRx: number;
  baseRy: number;
  baseRz: number;
  sideSign: number;
  zone: 'back' | 'side' | 'front';
  phaseOffset: number;
  stiffness: number;
  damping: number;
}

export interface BustDeformerEntry {
  geometry: THREE.BufferGeometry;
  basePositions: Float32Array;
  weights: Float32Array;
}

export interface BustButtonEntry {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  weight: number;
}

export interface YukiRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  spine: THREE.Group;
  chestPivot: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  hairGroup: THREE.Group;
  faceQuad: THREE.Mesh;
  faceMat: THREE.MeshStandardMaterial;
  leftShoulder: THREE.Group;
  leftUpperArm: THREE.Group;
  leftForearm: THREE.Group;
  leftHand: THREE.Group;
  rightShoulder: THREE.Group;
  rightUpperArm: THREE.Group;
  rightForearm: THREE.Group;
  rightHand: THREE.Group;
  swordAnchor: THREE.Group;
  skirt: ClothSkirtHandle;
  skirtAssembly: THREE.Group;
  shirtGroup: THREE.Group;
  stockingParts: THREE.Object3D[];
  partGroups: Record<ModelPartId, THREE.Object3D[]>;
  explodables: ExplodableEntry[];
  leftThigh: THREE.Group;
  leftShin: THREE.Group;
  leftFoot: THREE.Group;
  leftSoleMarker: THREE.Object3D;
  leftHeelMarker: THREE.Object3D;
  leftToeMarker: THREE.Object3D;
  leftBareSoleMarker: THREE.Object3D;
  leftBareHeelMarker: THREE.Object3D;
  leftBareToeMarker: THREE.Object3D;
  leftShoeMount: THREE.Group;
  leftShoeGroup: THREE.Group;
  leftShoeRearFlex: THREE.Group;
  leftShoeForeFlex: THREE.Group;
  leftShoeTonguePivot: THREE.Group;
  leftBareFootGroup: THREE.Group;
  leftStockingThighGroup: THREE.Group;
  leftStockingKnee: THREE.Mesh;
  leftStockingShinGroup: THREE.Group;
  leftStockingFootGroup: THREE.Group;
  leftStockingRollRing: THREE.Group;
  leftStockingFloorPile: THREE.Group;
  rightThigh: THREE.Group;
  rightShin: THREE.Group;
  rightFoot: THREE.Group;
  rightSoleMarker: THREE.Object3D;
  rightHeelMarker: THREE.Object3D;
  rightToeMarker: THREE.Object3D;
  rightBareSoleMarker: THREE.Object3D;
  rightBareHeelMarker: THREE.Object3D;
  rightBareToeMarker: THREE.Object3D;
  rightShoeMount: THREE.Group;
  rightShoeGroup: THREE.Group;
  rightShoeRearFlex: THREE.Group;
  rightShoeForeFlex: THREE.Group;
  rightShoeTonguePivot: THREE.Group;
  rightBareFootGroup: THREE.Group;
  rightStockingThighGroup: THREE.Group;
  rightStockingKnee: THREE.Mesh;
  rightStockingShinGroup: THREE.Group;
  rightStockingFootGroup: THREE.Group;
  rightStockingRollRing: THREE.Group;
  rightStockingFloorPile: THREE.Group;
  seatBlock: THREE.Group;
  bustDeformers: BustDeformerEntry[];
  bustButtons: BustButtonEntry[];
  hairStrands: HairStrandHandle[];
  altGarments: Record<AltGarmentKey, THREE.Object3D[]>;
  dispose: () => void;
}

export type AltGarmentKey =
  | 'sweater'
  | 'hoodie'
  | 'crop'
  | 'cardigan'
  | 'dress'
  | 'blazer'
  | 'tank'
  | 'shorts'
  | 'pants'
  | 'wide_pants'
  | 'long_skirt';

// Cohesive warm dusty pearl-lavender, rose-ivory skin & charcoal-plum palette sampled directly from the tracing board reference
const YUKI_PALETTE = {
  skin: 0xe4c1bf,
  skinLit: 0xf0d2d0,
  skinShade: 0xb18184,
  camisole: 0x1e1824,
  camisoleShade: 0x120e17,
  camisoleTrim: 0x362d40,
  shirt: 0xd5cadd,
  shirtLit: 0xede6f3,
  shirtShade: 0xa295ae,
  shirtDeep: 0x827590,
  button: 0x9b8ea7,
  hairTop: 0xeee6f3,
  hairMid: 0xcfc2d9,
  hairShade: 0xa496b0,
  hairDeep: 0x81738d,
  hairGapDark: 0x61556c,
  skirtBand: 0x251e27,
  stocking: 0x332b32,
  stockingDark: 0x211b21,
  stockingHighlight: 0x4b4049,
  shoeUpper: 0xe0d6e8,
  shoeLit: 0xf2ecf6,
  shoeTrim: 0xc2b6cc,
  shoeSole: 0xcbc0d4,
};

// Sibling "Snow & Sky" palette for Sora (Yuki's sister): pearl-silver hair fading to icy sky-blue tips,
// twilight-navy ribbon bows & pleated sailor skirt with twin ice-white hem stripes!
const SORA_PALETTE: typeof YUKI_PALETTE = {
  skin: 0xe0a9a0,
  skinLit: 0xeab8af,
  skinShade: 0xa66f6d,
  camisole: 0x192036,
  camisoleShade: 0x0e1322,
  camisoleTrim: 0x324166,
  shirt: 0xd4daf0,
  shirtLit: 0xf2f5fc,
  shirtShade: 0x9da9cc,
  shirtDeep: 0x7686b0,
  button: 0x5c72a3,
  hairTop: 0xf4f6fc,
  hairMid: 0xd7e1f4,
  hairShade: 0xa4bce0,
  hairDeep: 0x7b99c9,
  hairGapDark: 0x5c76a3,
  skirtBand: 0x1a233d,
  stocking: 0x1c2336,
  stockingDark: 0x111624,
  stockingHighlight: 0x4d5f85,
  shoeUpper: 0xd9e1f2,
  shoeLit: 0xf1f4fc,
  shoeTrim: 0x8fa1c4,
  shoeSole: 0x6f81a6,
};

// Sibling "Sakura / Morning" palette for Hana (petite 1.58m): peach-pink bob hair with coral tips,
// warm cream blouse, berry-rose ribbons & burgundy pleated skirt with cream double hem stripes!
const HANA_PALETTE: typeof YUKI_PALETTE = {
  skin: 0xebb6aa,
  skinLit: 0xf4c7bc,
  skinShade: 0xb97c74,
  camisole: 0xfff0ec,
  camisoleShade: 0xe3b8b4,
  camisoleTrim: 0xb04862,
  shirt: 0xebdacf,
  shirtLit: 0xfbf1e9,
  shirtShade: 0xcab0a1,
  shirtDeep: 0x9c8276,
  button: 0xa1425a,
  hairTop: 0xfce0d9,
  hairMid: 0xf2b5aa,
  hairShade: 0xe08d89,
  hairDeep: 0xc2656f,
  hairGapDark: 0x8e424e,
  skirtBand: 0x521d2e,
  stocking: 0xf0e1dc,
  stockingDark: 0xd1b3ab,
  stockingHighlight: 0xfff7f4,
  shoeUpper: 0xf2e3dc,
  shoeLit: 0xfff6f2,
  shoeTrim: 0xb24e64,
  shoeSole: 0x7c3648,
};

// Sibling "Twilight / Night" palette for Luna (tall 1.79m): deep indigo-violet waist-length hair
// with soft lavender tips, charcoal-slate blouse, silver-lavender trim & longer twilight-plum skirt!
const LUNA_PALETTE: typeof YUKI_PALETTE = {
  skin: 0xdab2b8,
  skinLit: 0xe6c3c8,
  skinShade: 0x9e717c,
  camisole: 0x261a2e,
  camisoleShade: 0x150d1b,
  camisoleTrim: 0x8d72b8,
  shirt: 0x453d5c,
  shirtLit: 0x5e547a,
  shirtShade: 0x2d263d,
  shirtDeep: 0x1d1829,
  button: 0xb7a6e0,
  hairTop: 0x5e4c8a,
  hairMid: 0x46356e,
  hairShade: 0x735aa6,
  hairDeep: 0x9e84d4,
  hairGapDark: 0x271b42,
  skirtBand: 0x241838,
  stocking: 0x1c1726,
  stockingDark: 0x100d17,
  stockingHighlight: 0x584678,
  shoeUpper: 0x352d47,
  shoeLit: 0x504569,
  shoeTrim: 0xa492cc,
  shoeSole: 0x1e1829,
};

function gaussian2(dx: number, dy: number, sx: number, sy: number): number {
  return Math.exp(-(dx * dx) / (2 * sx * sx) - (dy * dy) / (2 * sy * sy));
}

export function buildSculptedSoraRig(
  faceTexture: THREE.Texture,
  castShadow: boolean,
  applyHeightScale = true
): YukiRig {
  return buildSculptedYukiRig(faceTexture, castShadow, 'sora', applyHeightScale);
}

export function buildSculptedHanaRig(
  faceTexture: THREE.Texture,
  castShadow: boolean,
  applyHeightScale = true
): YukiRig {
  return buildSculptedYukiRig(faceTexture, castShadow, 'hana', applyHeightScale);
}

export function buildSculptedLunaRig(
  faceTexture: THREE.Texture,
  castShadow: boolean,
  applyHeightScale = true
): YukiRig {
  return buildSculptedYukiRig(faceTexture, castShadow, 'luna', applyHeightScale);
}

export function buildSculptedYukiRig(
  faceTexture: THREE.Texture,
  castShadow: boolean,
  variant: RigVariant = 'yuki',
  applyHeightScale = true
): YukiRig {
  const isSora = variant === 'sora';
  const isHana = variant === 'hana';
  const isLuna = variant === 'luna';
  const PALETTE = isHana
    ? HANA_PALETTE
    : isLuna
      ? LUNA_PALETTE
      : isSora
        ? SORA_PALETTE
        : YUKI_PALETTE;
  const disposables: (THREE.BufferGeometry | THREE.Material)[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const partGroups: Record<ModelPartId, THREE.Object3D[]> = {
    hair: [],
    head: [],
    torso: [],
    shirt: [],
    sleeves: [],
    arms: [],
    skirt: [],
    legs: [],
    stockings: [],
    shoes: [],
  };
  const explodables: ExplodableEntry[] = [];

  const registerPart = (
    id: ModelPartId,
    obj: THREE.Object3D,
    dx: number,
    dy: number,
    dz: number
  ) => {
    partGroups[id].push(obj);
    explodables.push({
      id,
      object: obj,
      basePos: obj.position.clone(),
      explodeDelta: new THREE.Vector3(dx, dy, dz),
    });
  };

  const facetVMat = (roughness = 0.86, doubleSide = false) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness,
        metalness: 0.0,
        flatShading: true,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      })
    );
  const blockMat = (hex: number, roughness = 0.86) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness,
        metalness: 0.0,
        flatShading: true,
      })
    );
  const shoeSmoothMat = (hex: number, roughness = 0.82) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness,
        metalness: 0.0,
        flatShading: false,
      })
    );

  const skinMat = blockMat(PALETTE.skinLit, 0.84);
  const buttonMat = blockMat(PALETTE.button, 0.52);
  const shoeMat = shoeSmoothMat(PALETTE.shoeLit, 0.78);
  const shoeUpperMat = shoeSmoothMat(PALETTE.shoeUpper, 0.82);
  const shoeTrimMat = shoeSmoothMat(PALETTE.shoeTrim, 0.86);
  const shoeSoleMat = shoeSmoothMat(PALETTE.shoeSole, 0.90);
  const stockingMat = blockMat(PALETTE.stocking, 0.84);

  const makeShadedBox = (
    w: number,
    h: number,
    d: number,
    topHex: number,
    botHex: number,
    sideDarken = 0.14,
    bottomDarken = 0.25,
    roughness = 0.85
  ) => {
    const geo = trackGeo(new THREE.BoxGeometry(w, h, d));
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const norm = geo.attributes.normal as THREE.BufferAttribute;
    const cols = new Float32Array(pos.count * 3);
    const cTop = new THREE.Color(topHex);
    const cBot = new THREE.Color(botHex);
    const cDark = new THREE.Color(0x000000);
    const cTmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const nx = Math.abs(norm.getX(i));
      const ny = norm.getY(i);
      const t = THREE.MathUtils.clamp((y + h * 0.5) / h, 0, 1);
      cTmp.copy(cBot).lerp(cTop, t);
      if (nx > 0.5) cTmp.lerp(cDark, sideDarken);
      if (ny < -0.5) cTmp.lerp(cDark, bottomDarken);
      cols[i * 3 + 0] = cTmp.r;
      cols[i * 3 + 1] = cTmp.g;
      cols[i * 3 + 2] = cTmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    return new THREE.Mesh(geo, facetVMat(roughness));
  };

  const makeHairSlab = (
    w: number,
    h: number,
    d: number,
    topHex: number,
    botHex: number,
    isRecessed = false
  ) => {
    const sideDark = isRecessed ? 0.22 : 0.15;
    const botDark = isRecessed ? 0.30 : 0.22;
    return makeShadedBox(w, h, d, topHex, botHex, sideDark, botDark, isRecessed ? 0.90 : 0.84);
  };

  const setShadow = (obj: THREE.Object3D) => {
    obj.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        c.castShadow = castShadow;
        c.receiveShadow = castShadow;
      }
    });
  };

  const root = new THREE.Group();
  root.name = 'yuki_root';

  // Exact pelvis Y so sneaker soles rest dead-flush at y = 0.000:
  // pelvis(0.985) - thigh(0.110) - shin(0.395) - foot(0.340) - sole(0.140) = 0.000!
  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.set(0, 0.985, 0);
  root.add(pelvis);

  // Smooth continuous peach pelvis/hip skin core bridging seamlessly into BOTH upper thighs
  // so ZERO black spikes or jagged seams ever appear when skirt is removed or lifted!
  const shortsGroup = new THREE.Group();
  shortsGroup.name = 'inner_shorts_group';
  pelvis.add(shortsGroup);

  const skinLitColEarly = new THREE.Color(PALETTE.skinLit);
  const skinShadeColEarly = new THREE.Color(PALETTE.skinShade);

  const PELVIS_RINGS: LoftRing[] = isSora
    ? [
        { y: -0.188, rx: 0.130, rzFront: 0.081, rzBack: 0.089 },
        { y: -0.130, rx: 0.148, rzFront: 0.093, rzBack: 0.102 },
        { y: -0.070, rx: 0.135, rzFront: 0.087, rzBack: 0.096 },
        { y: -0.020, rx: 0.112, rzFront: 0.078, rzBack: 0.082 },
        { y:  0.015, rx: 0.100, rzFront: 0.075, rzBack: 0.077 }, // exact match with Sora's slimmer torso waist!
        { y:  0.036, rx: 0.092, rzFront: 0.067, rzBack: 0.067 },
      ]
    : isHana
      ? [
          // Petite, softly curvier pear-leaning hips
          { y: -0.188, rx: 0.140, rzFront: 0.087, rzBack: 0.098 },
          { y: -0.130, rx: 0.161, rzFront: 0.101, rzBack: 0.113 },
          { y: -0.070, rx: 0.145, rzFront: 0.094, rzBack: 0.105 },
          { y: -0.020, rx: 0.116, rzFront: 0.081, rzBack: 0.086 },
          { y:  0.015, rx: 0.101, rzFront: 0.077, rzBack: 0.079 }, // matches Hana torso waist
          { y:  0.036, rx: 0.093, rzFront: 0.068, rzBack: 0.068 },
        ]
      : isLuna
        ? [
            // Tall hourglass: sculpted hips curving cleanly into a slender wasp waist
            { y: -0.188, rx: 0.136, rzFront: 0.085, rzBack: 0.096 },
            { y: -0.130, rx: 0.159, rzFront: 0.099, rzBack: 0.111 },
            { y: -0.070, rx: 0.140, rzFront: 0.090, rzBack: 0.101 },
            { y: -0.020, rx: 0.111, rzFront: 0.077, rzBack: 0.082 },
            { y:  0.015, rx: 0.097, rzFront: 0.073, rzBack: 0.076 }, // matches Luna torso waist
            { y:  0.036, rx: 0.090, rzFront: 0.065, rzBack: 0.066 },
          ]
        : [
            { y: -0.188, rx: 0.136, rzFront: 0.085, rzBack: 0.094 },
            { y: -0.130, rx: 0.156, rzFront: 0.098, rzBack: 0.108 },
            { y: -0.070, rx: 0.142, rzFront: 0.092, rzBack: 0.102 },
            { y: -0.020, rx: 0.118, rzFront: 0.082, rzBack: 0.086 },
            { y:  0.015, rx: 0.104, rzFront: 0.078, rzBack: 0.080 }, // exact match with torso waist at world y=1.000!
            { y:  0.036, rx: 0.096, rzFront: 0.070, rzBack: 0.070 }, // recessed internal plug so bending never opens a gap
          ];
  const pelvisRoundness = 2.4;

  const evalPelvisPoint = (y: number, angle: number, radialPad = 0) => {
    const ring = sampleRingAtY(PELVIS_RINGS, y);
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const exp = 2.0 / pelvisRoundness;
    const cE = Math.sign(cosA) * Math.pow(Math.abs(cosA), exp);
    const sE = Math.sign(sinA) * Math.pow(Math.abs(sinA), exp);
    const bx = cE * (ring.rx + radialPad);
    let bz = sE * ((sinA >= 0 ? ring.rzFront : ring.rzBack) + radialPad);
    if (sinA < 0) {
      const backW = Math.pow(-sinA, 1.35);
      const cheekL = gaussian2(bx - 0.056, y + 0.122, 0.058, 0.050);
      const cheekR = gaussian2(bx + 0.056, y + 0.122, 0.058, 0.050);
      const cleft = gaussian2(bx, y + 0.124, 0.018, 0.048);
      bz -= (Math.min(1, cheekL + cheekR) * 0.014 - cleft * 0.008) * backW;
    }
    return { x: bx, y, z: bz };
  };

  const pelvisSkinGeo = trackGeo(
    buildFacetedLoft(PELVIS_RINGS, {
      segments: 48,
      subdivisions: 4,
      roundness: pelvisRoundness,
      capBottom: true,
      sculptFn: (_v, y, angle) => evalPelvisPoint(y, angle, 0),
      colorFn: (_v, y, angle) => {
        const sinA = Math.sin(angle);
        const cosA = Math.cos(angle);
        const sideAO = Math.abs(cosA) * 0.16;
        const underAO = y < -0.15 ? ((-0.15 - y) / 0.05) * 0.30 : 0;
        const cleftAO = sinA < -0.5 ? gaussian2(cosA, y + 0.124, 0.16, 0.048) * 0.28 : 0;
        return skinLitColEarly
          .clone()
          .lerp(skinShadeColEarly, THREE.MathUtils.clamp(sideAO + underAO + cleftAO, 0, 0.68));
      },
    })
  );
  const pelvisSkinMesh = new THREE.Mesh(pelvisSkinGeo, facetVMat(0.84));
  pelvisSkinMesh.name = 'pelvis_skin_core';
  shortsGroup.add(pelvisSkinMesh);

  // Yuki: dark-charcoal classic anime briefs.
  // Sora: snow-white & ice-blue tie-side briefs.
  // Hana: soft blush-cream scalloped briefs with berry-rose trim.
  // Luna: charcoal-plum lace briefs with silver-lavender trim.
  const briefsCol = new THREE.Color(
    isHana ? 0xfcebe8 : isLuna ? 0x261a30 : isSora ? 0xeaf0fa : 0x211c29
  );
  const briefsTrimCol = new THREE.Color(
    isHana ? 0xb54461 : isLuna ? 0x9b82c7 : isSora ? 0x213054 : 0x3b3348
  );
  const briefsStripeCol = new THREE.Color(
    isHana ? 0xf0a6b3 : isLuna ? 0xcab8eb : isSora ? 0x88b4e8 : 0x524666
  );
  const briefsShadeCol = new THREE.Color(
    isHana ? 0xd8a8ad : isLuna ? 0x130b1c : isSora ? 0xb8cbe8 : 0x130f18
  );

  // Dignified, anatomically contoured leg-opening arches with fuller rear coverage
  const evalBriefBottomY = (angle: number) => {
    const sinA = Math.sin(angle);
    const cosA = Math.cos(angle);
    if (isSora || isHana) {
      const sideHipArch = Math.pow(Math.abs(cosA), isHana ? 1.8 : 1.95);
      const rearFullness = sinA < 0 ? Math.pow(-sinA, 1.3) * 0.005 : 0;
      return -0.196 + sideHipArch * (isHana ? 0.098 : 0.090) - rearFullness + Math.pow(Math.max(0, -sinA), 1.6) * Math.pow(Math.abs(cosA), 0.9) * 0.005;
    }
    const sideHipArch = Math.pow(Math.abs(cosA), 1.75);
    if (sinA >= 0) {
      return -0.197 + sideHipArch * 0.112;
    }
    const rearFullness = Math.pow(-sinA, 1.25) * 0.006;
    return -0.197 + sideHipArch * 0.106 - rearFullness + Math.pow(-sinA, 1.6) * Math.pow(Math.abs(cosA), 0.85) * 0.006;
  };

  const bSegs = 64; // divisible by 4: front center = 16, back center = 48
  const bRows = 16;
  const bPos: number[] = [];
  const bColors: number[] = [];
  const bIdx: number[] = [];
  const bTopY = isSora ? -0.044 : isHana ? -0.036 : isLuna ? -0.028 : -0.024;
  const evalBriefTopY = (angle: number) => {
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    return bTopY - Math.max(0, sinA) * (isSora || isHana ? 0.012 : 0.010) * Math.pow(1 - Math.abs(cosA), 2);
  };
  for (let r = 0; r <= bRows; r++) {
    const rt = r / bRows;
    for (let s = 0; s <= bSegs; s++) {
      const a = (s / bSegs) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const botY = evalBriefBottomY(a);
      const topYHere = evalBriefTopY(a);
      const y = linearLerp(botY, topYHere, rt);
      const isWaistTrim = r === bRows || r === bRows - 1;
      const isLegTrim = r === 0;
      const isTrim = isWaistTrim || isLegTrim;
      const isStripeBand = r === bRows - 3;
      const pad = isWaistTrim ? 0.0104 : isLegTrim ? 0.0100 : 0.0094;
      const pt = evalPelvisPoint(Math.max(-0.188, y), a, pad);
      bPos.push(pt.x, y, pt.z);

      const col = isTrim
        ? briefsTrimCol.clone()
        : isStripeBand
          ? briefsStripeCol.clone()
          : briefsCol.clone();
      if (!isTrim && !isStripeBand) {
        const seamShade =
          Math.abs(cosA) * (isSora || isHana ? 0.12 : 0.16) +
          (sinA < -0.5 ? gaussian2(cosA, y + 0.124, 0.18, 0.048) * (isSora || isHana ? 0.22 : 0.30) : 0);
        col.lerp(briefsShadeCol, THREE.MathUtils.clamp(seamShade, 0, 0.58));
      }
      bColors.push(col.r, col.g, col.b);
    }
  }
  const bStride = bSegs + 1;
  for (let r = 0; r < bRows; r++) {
    for (let s = 0; s < bSegs; s++) {
      const i0 = r * bStride + s;
      const i1 = i0 + 1;
      const i2 = i0 + bStride;
      const i3 = i2 + 1;
      bIdx.push(i0, i1, i2, i1, i3, i2);
    }
  }
  const briefsGeo = trackGeo(new THREE.BufferGeometry());
  briefsGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
  briefsGeo.setAttribute('color', new THREE.Float32BufferAttribute(bColors, 3));
  briefsGeo.setIndex(bIdx);
  briefsGeo.computeVertexNormals();
  const briefsMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.0,
      flatShading: false,
      side: THREE.DoubleSide,
    })
  );
  const briefsMesh = new THREE.Mesh(briefsGeo, briefsMat);
  briefsMesh.name = 'inner_shorts';
  shortsGroup.add(briefsMesh);

  // Seamless contoured crotch gusset bridge welded vertex-for-vertex between front & back bottom edges
  const gussetHalfCols = 3; // spans s=13..19 (front) & s=45..51 (back) on bSegs=64
  const gCols = gussetHalfCols * 2;
  const gRows = 14;
  const frontCenterIdx = bSegs / 4; // 16
  const backCenterIdx = (bSegs * 3) / 4; // 48
  const readBriefVtx = (sIdx: number) => ({
    x: bPos[sIdx * 3 + 0],
    y: bPos[sIdx * 3 + 1],
    z: bPos[sIdx * 3 + 2],
  });
  const gPos: number[] = [];
  const gColors: number[] = [];
  const gIdx: number[] = [];
  for (let r = 0; r <= gRows; r++) {
    const v = r / gRows; // 0 = front bottom rim, 1 = back bottom rim
    const archW = Math.sin(v * Math.PI); // smooth sine curve: zero corner fins!
    for (let k = 0; k <= gCols; k++) {
      // Pair matching X sides: front 19->13 (-X -> +X) with back 45->51 (-X -> +X)
      const fPt = readBriefVtx(frontCenterIdx + gussetHalfCols - k);
      const bPt = readBriefVtx(backCenterIdx - gussetHalfCols + k);
      const u = (k / gCols) * 2 - 1; // -1 .. +1
      const uAbs = Math.abs(u);

      // Smoothly narrow between the inner thighs while matching the exact rim width at both seams
      const gx = linearLerp(fPt.x, bPt.x, v) * (1 - 0.40 * archW);
      const gz = linearLerp(fPt.z, bPt.z, v);
      const seamY = linearLerp(fPt.y, bPt.y, v);
      // Hug strictly below pelvisSkinMesh bottom cap (y = -0.188) without protruding behind the glutes
      const midY = -0.1982 + 0.0038 * uAbs * uAbs;
      const gy = linearLerp(seamY, midY, archW);
      gPos.push(gx, gy, gz);

      const isEdge = k === 0 || k === gCols || r === 0 || r === gRows;
      const gc = isEdge ? briefsTrimCol.clone() : briefsCol.clone();
      if (!isEdge) {
        const innerShade = 0.18 + 0.28 * archW * (1 - uAbs * 0.65);
        gc.lerp(briefsShadeCol, THREE.MathUtils.clamp(innerShade, 0, 0.58));
      }
      gColors.push(gc.r, gc.g, gc.b);
    }
  }
  const gStride = gCols + 1;
  for (let r = 0; r < gRows; r++) {
    for (let k = 0; k < gCols; k++) {
      const i0 = r * gStride + k;
      const i1 = i0 + 1;
      const i2 = i0 + gStride;
      const i3 = i2 + 1;
      // Outward/downward winding
      gIdx.push(i0, i2, i1, i1, i2, i3);
    }
  }
  const briefsGussetGeo = trackGeo(new THREE.BufferGeometry());
  briefsGussetGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
  briefsGussetGeo.setAttribute('color', new THREE.Float32BufferAttribute(gColors, 3));
  briefsGussetGeo.setIndex(gIdx);
  briefsGussetGeo.computeVertexNormals();
  const briefsGussetMesh = new THREE.Mesh(briefsGussetGeo, briefsMat);
  briefsGussetMesh.name = 'inner_shorts_gusset';
  shortsGroup.add(briefsGussetMesh);

  if (isSora || isHana || isLuna) {
    // Mini satin center bow (+ hip tie bows on Sarah) seated strictly flush on the waistband trim!
    const bowMainMat = blockMat(isHana ? 0xd96682 : isLuna ? 0x9b82c7 : 0x7aaee8, 0.44);
    const bowTrimMat = blockMat(isHana ? 0x9c3752 : isLuna ? 0x452d63 : 0x213054, 0.48);

    const makeMiniBow = (name: string, mainMat: THREE.Material, sc = 1) => {
      const bg = new THREE.Group();
      bg.name = name;
      const knot = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.0085 * sc, 0.0072 * sc, 0.0056 * sc, 0.0018 * sc, 1)), mainMat);
      bg.add(knot);
      for (const sd of [-1, 1] as const) {
        const lp = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.0165 * sc, 0.0092 * sc, 0.0048 * sc, 0.0018 * sc, 1)), mainMat);
        lp.position.set(sd * 0.0102 * sc, 0.001 * sc, -0.0008 * sc);
        lp.rotation.z = sd * 0.16;
        bg.add(lp);
        const tl = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.0052 * sc, 0.019 * sc, 0.0036 * sc, 0.001 * sc, 1)), mainMat);
        tl.position.set(sd * 0.0054 * sc, -0.0115 * sc, 0.0004 * sc);
        tl.rotation.z = sd * 0.22;
        bg.add(tl);
      }
      return bg;
    };

    const frontBowY = evalBriefTopY(Math.PI * 0.5) - 0.0055;
    const frontBowPt = evalPelvisPoint(frontBowY, Math.PI * 0.5, 0.0112);
    const bowName = isHana ? 'hana_brief_center_bow' : isLuna ? 'luna_brief_center_bow' : 'sora_brief_center_bow';
    const frontBow = makeMiniBow(bowName, bowMainMat, 0.88);
    frontBow.position.set(frontBowPt.x, frontBowY, frontBowPt.z);
    shortsGroup.add(frontBow);

    if (isSora) {
      for (const side of [-1, 1] as const) {
        const hipAng = side > 0 ? 0 : Math.PI;
        const hipBowY = evalBriefTopY(hipAng) - 0.0045;
        const hipPt = evalPelvisPoint(hipBowY, hipAng, 0.0114);
        const hipBow = makeMiniBow(side > 0 ? 'sora_brief_side_bow_l' : 'sora_brief_side_bow_r', bowTrimMat, 0.96);
        hipBow.position.set(hipPt.x, hipBowY, hipPt.z);
        hipBow.rotation.y = side * (Math.PI * 0.5);
        shortsGroup.add(hipBow);
      }
    }
  }
  registerPart('torso', shortsGroup, 0, -0.04, 0);

  // Collectors for seamless vertex-level bust secondary physics (blouse + camisole + placket + buttons)
  const bustDeformers: BustDeformerEntry[] = [];
  const bustButtons: BustButtonEntry[] = [];
  const registerBustDeformer = (geometry: THREE.BufferGeometry) => {
    const posAttr = geometry.attributes.position as THREE.BufferAttribute;
    const basePositions = new Float32Array(posAttr.array as Float32Array);
    const weights = new Float32Array(posAttr.count);
    for (let i = 0; i < posAttr.count; i++) {
      const vx = basePositions[i * 3 + 0];
      const vy = basePositions[i * 3 + 1];
      const vz = basePositions[i * 3 + 2];
      // Affect the FULL front bust domes cleanly — back, waist, shoulders & collar stay locked!
      if (vz <= 0.025) continue;
      const frontW = THREE.MathUtils.smoothstep(vz, 0.035, 0.095);
      const yW = gaussian2(0, vy - 0.172, 1, 0.072);
      const xW = THREE.MathUtils.clamp(1 - Math.abs(vx) / 0.178, 0, 1);
      const bounceMul = isSora ? 0.42 : isHana ? 0.65 : isLuna ? 1.18 : 1.0;
      weights[i] = frontW * yW * (0.55 + 0.45 * Math.pow(xW, 0.55)) * bounceMul;
    }
    bustDeformers.push({ geometry, basePositions, weights });
  };

  // === 1. DETACHABLE SKIRT ASSEMBLY (14-pleat origami cloth + high waistband) ===
  const skirtAssembly = new THREE.Group();
  skirtAssembly.name = 'skirt_assembly';
  skirtAssembly.position.set(0, 0.007, 0); // world y = 0.992 m (exact ref waistband!)
  pelvis.add(skirtAssembly);

  const skirt = buildWatertightPleatedSkirt(variant);
  skirt.group.position.set(0, 0, 0);
  skirtAssembly.add(skirt.group);
  disposables.push(skirt.geometry, skirt.mesh.material as THREE.Material);

  const bandGeo = trackGeo(
    buildFacetedLoft(
      [
        { y: -0.024, rx: 0.134, rzFront: 0.100, rzBack: 0.106 },
        { y: 0.020, rx: 0.126, rzFront: 0.097, rzBack: 0.100 },
      ],
      {
        segments: 32,
        subdivisions: 1,
        roundness: 2.4,
        colorFn: () => new THREE.Color(PALETTE.skirtBand),
      }
    )
  );
  const bandMesh = new THREE.Mesh(bandGeo, facetVMat(0.90));
  bandMesh.name = 'skirt_waistband';
  skirtAssembly.add(bandMesh);
  registerPart('skirt', skirtAssembly, 0, -0.18, 0.24);

  // Alternate 3D garment registry (toggled by wardrobe, exported to separate PART_* buckets in *.bin)
  const altGarments: Record<AltGarmentKey, THREE.Object3D[]> = {
    sweater: [],
    hoodie: [],
    crop: [],
    cardigan: [],
    dress: [],
    blazer: [],
    tank: [],
    shorts: [],
    pants: [],
    wide_pants: [],
    long_skirt: [],
  };
  const registerAlt = (key: AltGarmentKey, obj: THREE.Object3D) => {
    obj.visible = false;
    altGarments[key].push(obj);
  };
  const shadeNeutral = (base: number, ao: number) => {
    const v = THREE.MathUtils.clamp(base - ao, 0.38, 1.0);
    return new THREE.Color(v, v, v);
  };

  // === ALT BOTTOM: HIGH-WAIST SHORTS (pelvis seat) ===
  const evalPelvisSurface = (y: number, angle: number, dr: number) => {
    const ring = sampleRingAtY(PELVIS_RINGS, y);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const exp = 2.0 / 2.2;
    const cx = Math.sign(cos) * Math.pow(Math.abs(cos), exp);
    const cz = Math.sign(sin) * Math.pow(Math.abs(sin), exp);
    const rz = cz >= 0 ? ring.rzFront : ring.rzBack;
    return {
      x: (ring.cx ?? 0) + cx * (ring.rx + dr),
      y,
      z: (ring.cz ?? 0) + cz * (rz + dr),
    };
  };
  const shortsPelvisGroup = new THREE.Group();
  shortsPelvisGroup.name = 'alt_shorts_pelvis';
  pelvis.add(shortsPelvisGroup);
  const shortsSeatGeo = trackGeo(
    buildFacetedLoft(
      [
        { y: -0.186, rx: 0.146, rzFront: 0.098, rzBack: 0.108 },
        { y: -0.130, rx: 0.162, rzFront: 0.109, rzBack: 0.119 },
        { y: -0.070, rx: 0.150, rzFront: 0.103, rzBack: 0.113 },
        { y: -0.020, rx: 0.129, rzFront: 0.094, rzBack: 0.099 },
        { y:  0.022, rx: 0.118, rzFront: 0.090, rzBack: 0.094 },
      ],
      {
        segments: 36,
        subdivisions: 2,
        roundness: 2.2,
        capTop: true,
        capBottom: true,
        sculptFn: (_v, y, a) => {
          const isBottom = y <= -0.175;
          const pt = evalPelvisSurface(Math.max(-0.186, Math.min(0.022, y)), a, isBottom ? 0.014 : 0.0155);
          // Slight center front fly contour
          if (Math.sin(a) > 0.7 && Math.abs(Math.cos(a)) < 0.18) {
            pt.z += 0.002;
          }
          return pt;
        },
        colorFn: (_v, y, a) => {
          const isBand = y >= -0.004;
          const isFly = Math.sin(a) > 0.92 && Math.abs(Math.cos(a)) < 0.10 && y < -0.010;
          const backAO = Math.max(0, -Math.sin(a)) * 0.14;
          const sideAO = Math.abs(Math.cos(a)) * 0.10;
          const pocketLine =
            Math.sin(a) > 0.45 && Math.abs(Math.cos(a)) > 0.48 && Math.abs(Math.cos(a)) < 0.78 && y > -0.068 && y < -0.018
              ? 0.10
              : 0;
          return shadeNeutral(isBand ? 0.84 : 0.96, backAO + sideAO + pocketLine + (isFly ? 0.14 : 0));
        },
      }
    )
  );
  shortsPelvisGroup.add(new THREE.Mesh(shortsSeatGeo, facetVMat(0.84)));
  const shortsBtnMat = blockMat(0xd4cbb8, 0.42);
  const shortsBtn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 10)), shortsBtnMat);
  shortsBtn.rotation.x = Math.PI * 0.5;
  const sBtnPt = evalPelvisSurface(0.004, Math.PI * 0.5, 0.019);
  shortsBtn.position.set(sBtnPt.x, sBtnPt.y, sBtnPt.z);
  shortsPelvisGroup.add(shortsBtn);
  // Crisp waist belt strip + front metallic buckle accent
  const beltGeo = trackGeo(
    buildFacetedLoft(
      [
        { y: -0.008, rx: 0.127, rzFront: 0.094, rzBack: 0.099 },
        { y: 0.014, rx: 0.120, rzFront: 0.091, rzBack: 0.095 },
      ],
      {
        segments: 32,
        subdivisions: 1,
        roundness: 2.2,
        capTop: false,
        capBottom: false,
        sculptFn: (_v, y, a) => evalPelvisSurface(y, a, 0.0175),
        colorFn: (_v, _y, a) => shadeNeutral(0.74, Math.max(0, -Math.sin(a)) * 0.10),
      }
    )
  );
  const sBelt = new THREE.Mesh(beltGeo, facetVMat(0.78));
  shortsPelvisGroup.add(sBelt);
  registerAlt('shorts', shortsPelvisGroup);

  // === ALT BOTTOM: SLIM PANTS / JEANS (pelvis seat) ===
  const pantsPelvisGroup = new THREE.Group();
  pantsPelvisGroup.name = 'alt_pants_pelvis';
  pelvis.add(pantsPelvisGroup);
  const pantsSeatMesh = new THREE.Mesh(shortsSeatGeo, facetVMat(0.85));
  pantsSeatMesh.name = 'alt_pants_seat_mesh';
  pantsPelvisGroup.add(pantsSeatMesh);
  const pantsBtn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0095, 0.0095, 0.006, 12)), shortsBtnMat);
  pantsBtn.rotation.x = Math.PI * 0.5;
  pantsBtn.position.set(sBtnPt.x, sBtnPt.y, sBtnPt.z);
  pantsPelvisGroup.add(pantsBtn);
  const pBelt = new THREE.Mesh(beltGeo, facetVMat(0.76));
  pantsPelvisGroup.add(pBelt);
  for (const bAng of [0.35, 1.05, 2.09, 2.79, 3.85, 5.58]) {
    const bp = evalPelvisSurface(0.004, bAng, 0.0195);
    const loopGeo = trackGeo(new THREE.BoxGeometry(0.008, 0.028, 0.009));
    loopGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(loopGeo.attributes.position.count * 3).fill(0.76), 3));
    const loop = new THREE.Mesh(loopGeo, facetVMat(0.86));
    loop.position.set(bp.x, bp.y, bp.z);
    loop.rotation.y = -bAng + Math.PI * 0.5;
    pantsPelvisGroup.add(loop);
  }
  registerAlt('pants', pantsPelvisGroup);

  // === ALT BOTTOM: WIDE-LEG PALAZZO / CARGO TROUSERS (pelvis seat) ===
  const widePantsPelvisGroup = new THREE.Group();
  widePantsPelvisGroup.name = 'alt_widepants_pelvis';
  pelvis.add(widePantsPelvisGroup);
  const wideSeatMesh = new THREE.Mesh(shortsSeatGeo, facetVMat(0.86));
  wideSeatMesh.scale.set(1.03, 1.0, 1.04);
  widePantsPelvisGroup.add(wideSeatMesh);
  const wideBelt = new THREE.Mesh(beltGeo, facetVMat(0.74));
  wideBelt.scale.set(1.03, 1.15, 1.04);
  widePantsPelvisGroup.add(wideBelt);
  const wpBuckle = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.030, 0.024, 0.010, 0.003, 1)), blockMat(0xd6be8a, 0.34));
  wpBuckle.position.set(sBtnPt.x, 0.003, sBtnPt.z + 0.006);
  widePantsPelvisGroup.add(wpBuckle);
  registerAlt('wide_pants', widePantsPelvisGroup);

  // === ALT BOTTOM: FLOWING MIDI SKIRT (pelvis A-line pleated drape) ===
  const longSkirtGroup = new THREE.Group();
  longSkirtGroup.name = 'alt_longskirt_group';
  longSkirtGroup.position.set(0, 0.007, 0);
  pelvis.add(longSkirtGroup);
  const lsSegs = 40;
  const lsRows = 10;
  const lsPos: number[] = [];
  const lsCols: number[] = [];
  const lsIdx: number[] = [];
  const lsPleats = 16;
  const lsLen = 0.545;
  for (let r = 0; r <= lsRows; r++) {
    const t = r / lsRows;
    const y = 0.016 - t * lsLen;
    const flare = t * 0.125 + t * t * 0.055;
    const rxBase = 0.126 + flare;
    const rzFBase = 0.098 + flare * 0.96;
    const rzBBase = 0.102 + flare * 1.04;
    for (let s = 0; s <= lsSegs; s++) {
      const a = (s / lsSegs) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const pleatWave = Math.sin(a * lsPleats) * (0.004 + t * 0.016);
      const rx = rxBase + pleatWave;
      const rz = (sin >= 0 ? rzFBase : rzBBase) + pleatWave;
      lsPos.push(cos * rx, y, sin * rz);
      const foldAO = (0.5 - 0.5 * Math.sin(a * lsPleats)) * (0.08 + t * 0.10);
      const hemAO = t > 0.90 ? 0.10 : 0;
      const isBand = r === 0;
      const backAO = Math.max(0, -sin) * 0.08;
      const c = shadeNeutral(isBand ? 0.84 : 0.97, foldAO + hemAO + backAO);
      lsCols.push(c.r, c.g, c.b);
    }
  }
  const lsStride = lsSegs + 1;
  for (let r = 0; r < lsRows; r++) {
    for (let s = 0; s < lsSegs; s++) {
      const i0 = r * lsStride + s;
      const i1 = i0 + 1;
      const i2 = i0 + lsStride;
      const i3 = i2 + 1;
      lsIdx.push(i0, i2, i1, i1, i2, i3);
    }
  }
  const longSkirtGeo = trackGeo(new THREE.BufferGeometry());
  longSkirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(lsPos, 3));
  longSkirtGeo.setAttribute('color', new THREE.Float32BufferAttribute(lsCols, 3));
  longSkirtGeo.setIndex(lsIdx);
  longSkirtGeo.computeVertexNormals();
  const longSkirtMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.02,
      flatShading: true,
      side: THREE.DoubleSide,
    })
  );
  const longSkirtMesh = new THREE.Mesh(longSkirtGeo, longSkirtMat);
  longSkirtMesh.name = 'alt_longskirt_mesh';
  longSkirtGroup.add(longSkirtMesh);
  registerAlt('long_skirt', longSkirtGroup);

  // === ALT ONE-PIECE DRESS SKIRT (flared A-line attached to pelvis, paired with dress bodice) ===
  const dressSkirtGroup = new THREE.Group();
  dressSkirtGroup.name = 'alt_dress_skirt_group';
  dressSkirtGroup.position.set(0, 0.008, 0);
  pelvis.add(dressSkirtGroup);
  const dsSegs = 40;
  const dsRows = 9;
  const dsPos: number[] = [];
  const dsCols: number[] = [];
  const dsIdx: number[] = [];
  const dsPleats = 12;
  const dsLen = 0.360;
  for (let r = 0; r <= dsRows; r++) {
    const t = r / dsRows;
    const y = 0.018 - t * dsLen;
    const flare = t * 0.145 + t * t * 0.068;
    const rxBase = 0.122 + flare;
    const rzFBase = 0.095 + flare * 0.94;
    const rzBBase = 0.099 + flare * 1.02;
    for (let s = 0; s <= dsSegs; s++) {
      const a = (s / dsSegs) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const wave = Math.sin(a * dsPleats) * (0.004 + t * 0.020);
      const rx = rxBase + wave;
      const rz = (sin >= 0 ? rzFBase : rzBBase) + wave;
      dsPos.push(cos * rx, y, sin * rz);
      const foldAO = (0.5 - 0.5 * Math.sin(a * dsPleats)) * (0.07 + t * 0.11);
      const hemRuffle = t > 0.88 ? 0.09 : 0;
      const backAO = Math.max(0, -sin) * 0.07;
      const c = shadeNeutral(r === 0 ? 0.82 : 0.99, foldAO + hemRuffle + backAO);
      dsCols.push(c.r, c.g, c.b);
    }
  }
  const dsStride = dsSegs + 1;
  for (let r = 0; r < dsRows; r++) {
    for (let s = 0; s < dsSegs; s++) {
      const i0 = r * dsStride + s;
      const i1 = i0 + 1;
      const i2 = i0 + dsStride;
      const i3 = i2 + 1;
      dsIdx.push(i0, i2, i1, i1, i2, i3);
    }
  }
  const dressSkirtGeo = trackGeo(new THREE.BufferGeometry());
  dressSkirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(dsPos, 3));
  dressSkirtGeo.setAttribute('color', new THREE.Float32BufferAttribute(dsCols, 3));
  dressSkirtGeo.setIndex(dsIdx);
  dressSkirtGeo.computeVertexNormals();
  const dressSkirtMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.80,
      metalness: 0.02,
      flatShading: true,
      side: THREE.DoubleSide,
    })
  );
  const dressSkirtMesh = new THREE.Mesh(dressSkirtGeo, dressSkirtMat);
  dressSkirtMesh.name = 'alt_dress_skirt_mesh';
  dressSkirtGroup.add(dressSkirtMesh);
  // Satin waist ribbon sash + front delicate bow
  const sashGeo = trackGeo(
    buildFacetedLoft(
      [
        { y: -0.008, rx: 0.125, rzFront: 0.096, rzBack: 0.099 },
        { y: 0.022, rx: 0.118, rzFront: 0.092, rzBack: 0.095 },
      ],
      {
        segments: 32,
        subdivisions: 1,
        roundness: 2.2,
        capTop: false,
        capBottom: false,
        colorFn: (_v, _y, a) => shadeNeutral(0.78, Math.max(0, -Math.sin(a)) * 0.10),
      }
    )
  );
  dressSkirtGroup.add(new THREE.Mesh(sashGeo, facetVMat(0.62)));
  const dressBowKnot = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.020, 0.018, 0.016, 0.004, 1)), facetVMat(0.55));
  dressBowKnot.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(dressBowKnot.geometry.attributes.position.count * 3).fill(0.74), 3));
  dressBowKnot.position.set(0, 0.008, 0.101);
  dressSkirtGroup.add(dressBowKnot);
  for (const sgn of [-1, 1] as const) {
    const dLoop = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.044, 0.022, 0.014, 0.005, 1)), facetVMat(0.55));
    dLoop.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(dLoop.geometry.attributes.position.count * 3).fill(0.76), 3));
    dLoop.position.set(sgn * 0.026, 0.010, 0.098);
    dLoop.rotation.z = sgn * 0.18;
    dressSkirtGroup.add(dLoop);
    const dTail = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.018, 0.056, 0.008, 0.003, 1)), facetVMat(0.55));
    dTail.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(dTail.geometry.attributes.position.count * 3).fill(0.74), 3));
    dTail.position.set(sgn * 0.016, -0.024, 0.102);
    dTail.rotation.z = sgn * 0.22;
    dressSkirtGroup.add(dTail);
  }
  registerAlt('dress', dressSkirtGroup);

  // === SPINE & CHEST PIVOT ===
  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.set(0, 0.015, 0); // world y = 1.000 m
  pelvis.add(spine);

  const chestPivot = new THREE.Group();
  chestPivot.name = 'chest_pivot';
  chestPivot.position.set(0, 0.175, 0);
  spine.add(chestPivot);

  // Realigned torso rings centered seamlessly onto pelvis waist (world y=1.000, cz=0.000)
  // Yuki: classic balanced. Sarah: slim delicate A-cup. Hana: compact soft B-cup. Luna: wasp waist & fuller C/D hourglass!
  const TORSO_RINGS: LoftRing[] = isSora
    ? [
        { y: 0.000, rx: 0.100, rzFront: 0.075, rzBack: 0.077, cz: 0.000 },
        { y: 0.036, rx: 0.103, rzFront: 0.076, rzBack: 0.074, cz: 0.000 },
        { y: 0.092, rx: 0.114, rzFront: 0.084, rzBack: 0.073, cz: 0.001 },
        { y: 0.142, rx: 0.128, rzFront: 0.092, rzBack: 0.074, cz: 0.001 },
        { y: 0.178, rx: 0.135, rzFront: 0.094, rzBack: 0.075, cz: 0.000 },
        { y: 0.228, rx: 0.136, rzFront: 0.086, rzBack: 0.075, cz: 0.000 },
        { y: 0.278, rx: 0.134, rzFront: 0.073, rzBack: 0.072, cz: -0.002 },
        { y: 0.304, rx: 0.092, rzFront: 0.059, rzBack: 0.061, cz: -0.002 },
      ]
    : isHana
      ? [
          { y: 0.000, rx: 0.101, rzFront: 0.077, rzBack: 0.079, cz: 0.000 },
          { y: 0.036, rx: 0.104, rzFront: 0.078, rzBack: 0.076, cz: 0.000 },
          { y: 0.092, rx: 0.116, rzFront: 0.087, rzBack: 0.075, cz: 0.001 },
          { y: 0.142, rx: 0.131, rzFront: 0.096, rzBack: 0.076, cz: 0.001 },
          { y: 0.178, rx: 0.138, rzFront: 0.098, rzBack: 0.076, cz: 0.001 },
          { y: 0.228, rx: 0.138, rzFront: 0.088, rzBack: 0.076, cz: 0.000 },
          { y: 0.278, rx: 0.135, rzFront: 0.074, rzBack: 0.073, cz: -0.002 },
          { y: 0.304, rx: 0.093, rzFront: 0.060, rzBack: 0.061, cz: -0.002 },
        ]
      : isLuna
        ? [
            { y: 0.000, rx: 0.097, rzFront: 0.073, rzBack: 0.076, cz: 0.000 },
            { y: 0.036, rx: 0.100, rzFront: 0.075, rzBack: 0.074, cz: 0.000 },
            { y: 0.092, rx: 0.118, rzFront: 0.092, rzBack: 0.075, cz: 0.002 },
            { y: 0.142, rx: 0.138, rzFront: 0.107, rzBack: 0.076, cz: 0.002 },
            { y: 0.178, rx: 0.146, rzFront: 0.110, rzBack: 0.077, cz: 0.002 },
            { y: 0.228, rx: 0.144, rzFront: 0.094, rzBack: 0.077, cz: 0.000 },
            { y: 0.278, rx: 0.139, rzFront: 0.076, rzBack: 0.074, cz: -0.002 },
            { y: 0.304, rx: 0.094, rzFront: 0.060, rzBack: 0.062, cz: -0.002 },
          ]
        : [
            { y: 0.000, rx: 0.106, rzFront: 0.080, rzBack: 0.082, cz: 0.000 },
            { y: 0.036, rx: 0.108, rzFront: 0.080, rzBack: 0.078, cz: 0.000 },
            { y: 0.092, rx: 0.120, rzFront: 0.090, rzBack: 0.076, cz: 0.002 },
            { y: 0.142, rx: 0.136, rzFront: 0.102, rzBack: 0.077, cz: 0.002 },
            { y: 0.178, rx: 0.144, rzFront: 0.105, rzBack: 0.078, cz: 0.001 },
            { y: 0.228, rx: 0.142, rzFront: 0.091, rzBack: 0.078, cz: 0.000 },
            { y: 0.278, rx: 0.138, rzFront: 0.075, rzBack: 0.074, cz: -0.002 },
            { y: 0.304, rx: 0.094, rzFront: 0.060, rzBack: 0.062, cz: -0.002 },
          ];

  // Sculpted natural twin breasts tuned per sister silhouette
  const bustDisplacement = (bx: number, y: number) => {
    const cx = isSora ? 0.062 : isHana ? 0.064 : isLuna ? 0.070 : 0.074;
    const sx = isSora ? 0.052 : isHana ? 0.055 : isLuna ? 0.061 : 0.070;
    const sy = isSora ? 0.048 : isHana ? 0.051 : isLuna ? 0.057 : 0.065;
    const cy = isSora || isHana || isLuna ? 0.168 : 0.172;
    const lL = gaussian2(bx - cx, y - cy, sx, sy);
    const lR = gaussian2(bx + cx, y - cy, sx, sy);
    const swell = Math.pow(Math.min(1, lL + lR), isSora ? 0.90 : isHana ? 0.86 : isLuna ? 0.78 : 0.60);
    const bridge = gaussian2(bx, y - cy, 0.025, 0.058);
    const upperCleavage = gaussian2(bx, y - (cy + 0.048), 0.026, 0.038);
    const push = isSora
      ? swell * 0.020 - bridge * 0.010 - upperCleavage * 0.004
      : isHana
        ? swell * 0.029 - bridge * 0.015 - upperCleavage * 0.006
        : isLuna
          ? swell * 0.060 - bridge * 0.034 - upperCleavage * 0.015
          : swell * 0.063 - bridge * 0.039 - upperCleavage * 0.014;
    const under = gaussian2(0, y - (isSora || isHana || isLuna ? 0.102 : 0.104), 1, 0.020) * (isSora ? 0.004 : isHana ? 0.006 : isLuna ? 0.012 : 0.016);
    return Math.max(0, push - under);
  };

  function sampleRingAtY(rings: LoftRing[], y: number): LoftRing {
    if (y <= rings[0].y) return rings[0];
    if (y >= rings[rings.length - 1].y) return rings[rings.length - 1];
    for (let i = 0; i < rings.length - 1; i++) {
      const a = rings[i];
      const b = rings[i + 1];
      if (y >= a.y && y <= b.y) {
        const t = (y - a.y) / Math.max(1e-6, b.y - a.y);
        return {
          y,
          rx: linearLerp(a.rx, b.rx, t),
          rzFront: linearLerp(a.rzFront, b.rzFront, t),
          rzBack: linearLerp(a.rzBack, b.rzBack, t),
          cx: linearLerp(a.cx ?? 0, b.cx ?? 0, t),
          cz: linearLerp(a.cz ?? 0, b.cz ?? 0, t),
        };
      }
    }
    return rings[rings.length - 1];
  }

  const torsoRoundness = 2.4;
  const evalTorsoPoint = (y: number, angle: number, radialOffset = 0) => {
    const ring = sampleRingAtY(TORSO_RINGS, y);
    const rawCos = Math.cos(angle);
    const rawSin = Math.sin(angle);
    const exp = 2.0 / torsoRoundness;
    const cos = Math.sign(rawCos) * Math.pow(Math.abs(rawCos), exp);
    const sin = Math.sign(rawSin) * Math.pow(Math.abs(rawSin), exp);

    const rzBase = sin >= 0 ? ring.rzFront : ring.rzBack;
    const bx = (ring.cx ?? 0) + cos * (ring.rx + radialOffset);
    let bz = (ring.cz ?? 0) + sin * (rzBase + radialOffset);

    if (sin <= 0) {
      const backCenter = Math.pow(Math.max(0, -sin), 6);
      // Fade lumbar curve strictly to 0 at waist seam (y=0.000) so torso welds 1:1 onto pelvis with zero shelf!
      const seamLock = THREE.MathUtils.smoothstep(y, 0.002, 0.052);
      const waistDip = gaussian2(0, y - 0.082, 0.1, 0.068) * seamLock;
      bz += backCenter * waistDip * 0.010;
    } else {
      const frontFade = THREE.MathUtils.smoothstep(sin, 0.08, 0.62);
      const bustPush = bustDisplacement(bx, y) * frontFade;
      const vDip = gaussian2(bx, y - 0.285, 0.036, 0.044) * frontFade * 0.012;
      bz += bustPush - vDip;
    }
    return { x: bx, y, z: bz };
  };

  const skinLitCol = new THREE.Color(PALETTE.skinLit);
  const skinShadeCol = new THREE.Color(PALETTE.skinShade);
  const camiCol = new THREE.Color(
    isHana ? 0xfcebe8 : isLuna ? 0x261a30 : isSora ? 0xeaf0fa : PALETTE.camisole
  );
  const camiShadeCol = new THREE.Color(
    isHana ? 0xd8a8ad : isLuna ? 0x130b1c : isSora ? 0xb8cbe8 : PALETTE.camisoleShade
  );
  const camiTrimCol = new THREE.Color(
    isHana ? 0xb54461 : isLuna ? 0x9b82c7 : isSora ? 0x213054 : PALETTE.camisoleTrim
  );
  const camiStripeCol = new THREE.Color(
    isHana ? 0xf0a6b3 : isLuna ? 0xcab8eb : 0x88b4e8
  );

  // Concentric radial layer clearances (prevents bra/strap clipping through skin or white blouse!)
  const SKIN_OFFSET = -0.002;
  const BRA_BODY_OFFSET = 0.0024;
  const BRA_TRIM_OFFSET = 0.0032;
  const BRA_STRAP_INNER = -0.0026;
  const BRA_STRAP_OUTER = 0.0024;
  const SHIRT_OFFSET = 0.0124;

  // === 2. DETACHABLE BARE TORSO (with bra base for clean wardrobe swap!) ===
  const innerTorsoGroup = new THREE.Group();
  innerTorsoGroup.name = 'torso_inner_group';
  spine.add(innerTorsoGroup);

  // Pure smooth warm-peach torso skin matched to bra & blouse density (48x4) so cleavage chords never slice bra cups
  const innerTorsoGeo = trackGeo(
    buildFacetedLoft(TORSO_RINGS, {
      segments: 48,
      subdivisions: 4,
      roundness: torsoRoundness,
      capTop: true,
      capBottom: true,
      sculptFn: (_v, y, angle) => {
        const pt = evalTorsoPoint(y, angle, SKIN_OFFSET);
        if (y > 0.282) pt.y = Math.min(pt.y, 0.296);
        return pt;
      },
      colorFn: (_v, y, angle) => {
        const sinA = Math.sin(angle);
        const cosA = Math.cos(angle);
        const backShade = Math.max(0, -sinA) * 0.24;
        const cleavageAO = gaussian2(cosA * 0.14, y - 0.178, 0.019, 0.056) * Math.max(0, sinA) * 0.78;
        const underBustAO = gaussian2(0, y - 0.106, 1, 0.018) * Math.max(0, sinA) * 0.44;
        const neckSideAO = Math.abs(cosA) * 0.18;
        const navelAO = gaussian2(cosA * 0.10, y - 0.032, 0.011, 0.014) * Math.max(0, sinA) * 0.36;
        return skinLitCol.clone().lerp(
          skinShadeCol,
          THREE.MathUtils.clamp(backShade + cleavageAO + underBustAO + neckSideAO + navelAO, 0, 0.80)
        );
      },
    })
  );
  const innerBodyMesh = new THREE.Mesh(innerTorsoGeo, facetVMat(0.86));
  innerBodyMesh.name = 'inner_body_camisole';
  innerTorsoGroup.add(innerBodyMesh);
  registerBustDeformer(innerTorsoGeo);

  // Sculpted, dignified 3D bralette / bra overlaying bare skin with bespoke cut per character,
  // clean double underband trim, contoured upper edge, and center bow anchored strictly onto the gore!
  const braGroup = new THREE.Group();
  braGroup.name = 'bra_cups_band';
  innerTorsoGroup.add(braGroup);

  const braSegs = 48;
  const braRows = 14;
  const braPos: number[] = [];
  const braColors: number[] = [];
  const braIdx: number[] = [];
  const braBotYHere = isSora ? 0.104 : isHana ? 0.108 : isLuna ? 0.108 : 0.110;
  const evalBraTopY = (a: number) => {
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const absX = Math.abs(cosA);
    if (sinA > 0) {
      if (isSora) {
        // Soft sporty sweetheart bralette: higher coverage, gentle shallow dip
        const centerV = Math.exp(-Math.pow(absX / 0.28, 2)) * 0.024;
        const outerDrop = Math.pow(Math.max(0, absX - 0.62) / 0.38, 1.5) * 0.022;
        return 0.214 - centerV - outerDrop;
      }
      if (isHana) {
        // Soft blush demi-balconette bra: delicate rounded neckline
        const centerV = Math.exp(-Math.pow(absX / 0.24, 2)) * 0.036;
        const outerDrop = Math.pow(Math.max(0, absX - 0.58) / 0.42, 1.45) * 0.026;
        return 0.213 - centerV - outerDrop;
      }
      if (isLuna) {
        // Structured plum lace-trim bra: supportive fuller cup height with refined sweetheart gore
        const centerV = Math.exp(-Math.pow(absX / 0.23, 2)) * 0.046;
        const outerDrop = Math.pow(Math.max(0, absX - 0.56) / 0.44, 1.45) * 0.030;
        return 0.216 - centerV - outerDrop;
      }
      // Yuki: classic pearl-ivory twin-cup bra with tasteful sweetheart gore
      const centerV = Math.exp(-Math.pow(absX / 0.24, 2)) * 0.048;
      const outerDrop = Math.pow(Math.max(0, absX - 0.58) / 0.42, 1.45) * 0.028;
      return 0.214 - centerV - outerDrop;
    }
    // Neat slim back band tapering smoothly toward the back clasp
    return (isSora ? 0.178 : isLuna ? 0.174 : 0.172) - Math.pow(-sinA, 1.5) * (isSora ? 0.010 : 0.014);
  };
  for (let r = 0; r <= braRows; r++) {
    const rt = r / braRows;
    for (let s = 0; s <= braSegs; s++) {
      const a = (s / braSegs) * Math.PI * 2;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const topY = evalBraTopY(a);
      const y = linearLerp(braBotYHere, Math.max(braBotYHere + 0.026, topY), rt);
      const isBandTrim = r === 0 || r === 1;
      const isTopTrim = r === braRows || ((isHana || isLuna) && r === braRows - 1);
      const isTrim = isBandTrim || isTopTrim;
      const isStripe = (isSora || isHana || isLuna) && r === 2;
      const pad = isTrim ? BRA_TRIM_OFFSET : BRA_BODY_OFFSET;
      const pt = evalTorsoPoint(y, a, pad);
      braPos.push(pt.x, pt.y, pt.z);

      const col = isTrim
        ? camiTrimCol.clone()
        : isStripe
          ? camiStripeCol.clone()
          : camiCol.clone();
      if (!isTrim && !isStripe) {
        const underAO = Math.max(0, sinA) * gaussian2(0, y - 0.128, 1, 0.020) * (isSora ? 0.26 : 0.48);
        const cupMidAO = Math.max(0, sinA) * gaussian2(cosA * 0.14, y - 0.162, 0.022, 0.044) * (isSora ? 0.24 : 0.46);
        col.lerp(camiShadeCol, THREE.MathUtils.clamp(underAO + cupMidAO, 0, 0.72));
      }
      braColors.push(col.r, col.g, col.b);
    }
  }
  const braStride = braSegs + 1;
  for (let r = 0; r < braRows; r++) {
    for (let s = 0; s < braSegs; s++) {
      const i0 = r * braStride + s;
      const i1 = i0 + 1;
      const i2 = i0 + braStride;
      const i3 = i2 + 1;
      braIdx.push(i0, i1, i2, i1, i3, i2);
    }
  }
  const braGeo = trackGeo(new THREE.BufferGeometry());
  braGeo.setAttribute('position', new THREE.Float32BufferAttribute(braPos, 3));
  braGeo.setAttribute('color', new THREE.Float32BufferAttribute(braColors, 3));
  braGeo.setIndex(braIdx);
  braGeo.computeVertexNormals();
  const braMesh = new THREE.Mesh(
    braGeo,
    trackMat(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.82,
        metalness: 0.0,
        flatShading: false,
        side: THREE.DoubleSide,
      })
    )
  );
  braMesh.name = 'bra_fabric';
  braGroup.add(braMesh);
  registerBustDeformer(braGeo);

  if (isSora || isHana || isLuna) {
    // Delicate satin center bow seated STRICTLY FLUSH onto the exact bra gore (zero floating!)
    const braBow = new THREE.Group();
    braBow.name = isHana ? 'hana_bra_center_bow' : isLuna ? 'luna_bra_center_bow' : 'sora_bra_center_bow';
    const goreY = Math.max(braBotYHere + 0.026, evalBraTopY(Math.PI * 0.5));
    const bowY = goreY - 0.008;
    const bPt = evalTorsoPoint(bowY, Math.PI * 0.5, BRA_TRIM_OFFSET + 0.0016);
    braBow.position.set(0, bowY, bPt.z);
    const bMat = blockMat(isHana ? 0xd96682 : isLuna ? 0xb7a0e3 : 0x7aaee8, 0.42);
    braBow.add(new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.0085, 0.0068, 0.0052, 0.0016, 1)), bMat));
    for (const sd of [-1, 1] as const) {
      const lp = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.0155, 0.0088, 0.0046, 0.0016, 1)), bMat);
      lp.position.set(sd * 0.0096, 0.001, -0.0006);
      lp.rotation.z = sd * 0.18;
      braBow.add(lp);
      const tl = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.005, 0.017, 0.0034, 0.001, 1)), bMat);
      tl.position.set(sd * 0.005, -0.0105, 0.0004);
      tl.rotation.z = sd * 0.20;
      braBow.add(tl);
    }
    braGroup.add(braBow);
  }

  // Helper solving exact torso angle at a given horizontal X so bra straps run straight & flush over shoulders
  const evalTorsoPointAtX = (y: number, targetX: number, isFront: boolean, radialOffset: number) => {
    const ring = sampleRingAtY(TORSO_RINGS, y);
    const maxR = Math.max(0.01, ring.rx + radialOffset);
    const cosE = THREE.MathUtils.clamp(targetX / maxR, -0.78, 0.78);
    const rawCos = Math.sign(cosE) * Math.pow(Math.abs(cosE), torsoRoundness / 2.0);
    const baseAngle = Math.acos(THREE.MathUtils.clamp(rawCos, -1, 1));
    return evalTorsoPoint(y, isFront ? baseAngle : -baseAngle, radialOffset);
  };

  // Surface-hugging flat 3D bra straps (NO origin scaling!) running from cup peak over shoulder to back band
  const strapMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.80,
      metalness: 0.0,
      flatShading: false,
      side: THREE.DoubleSide,
    })
  );
  const strapHalfW = 0.0062;
  for (const side of [-1, 1] as const) {
    const targetX = side * 0.075;
    const inL: THREE.Vector3[] = [];
    const outL: THREE.Vector3[] = [];
    const outR: THREE.Vector3[] = [];
    const inR: THREE.Vector3[] = [];
    const strapCols: THREE.Color[] = [];

    const pushSlopeStation = (y: number, isFront: boolean, col: THREE.Color, extraOut = 0, xOverride?: number) => {
      const tx = xOverride ?? targetX;
      const pIL = evalTorsoPointAtX(y, tx - strapHalfW, isFront, BRA_STRAP_INNER);
      const pIR = evalTorsoPointAtX(y, tx + strapHalfW, isFront, BRA_STRAP_INNER);
      const pOL = evalTorsoPointAtX(y, tx - strapHalfW, isFront, BRA_STRAP_OUTER + extraOut);
      const pOR = evalTorsoPointAtX(y, tx + strapHalfW, isFront, BRA_STRAP_OUTER + extraOut);
      inL.push(new THREE.Vector3(pIL.x, pIL.y, pIL.z));
      inR.push(new THREE.Vector3(pIR.x, pIR.y, pIR.z));
      outL.push(new THREE.Vector3(pOL.x, pOL.y, pOL.z));
      outR.push(new THREE.Vector3(pOR.x, pOR.y, pOR.z));
      strapCols.push(col);
    };

    // 1. Front ascending segment tucked cleanly under cup rim up to shoulder edge (y=0.294)
    const frontSteps = 18;
    const frontStartY = isLuna ? 0.208 : 0.206;
    for (let i = 0; i <= frontSteps; i++) {
      const t = i / frontSteps;
      const y = linearLerp(frontStartY, 0.294, t);
      pushSlopeStation(y, true, camiCol.clone().lerp(camiTrimCol, 0.25 + 0.15 * t), i === 0 ? -0.0008 : 0);
    }

    // 2. Shoulder-top bridge hugging skin cap corners (y=0.296) and well below blouse cap (y=0.304)
    const fIL = evalTorsoPointAtX(0.294, targetX - strapHalfW, true, BRA_STRAP_INNER);
    const fIR = evalTorsoPointAtX(0.294, targetX + strapHalfW, true, BRA_STRAP_INNER);
    const fOL = evalTorsoPointAtX(0.294, targetX - strapHalfW, true, BRA_STRAP_OUTER);
    const fOR = evalTorsoPointAtX(0.294, targetX + strapHalfW, true, BRA_STRAP_OUTER);
    const bIL = evalTorsoPointAtX(0.294, targetX - strapHalfW, false, BRA_STRAP_INNER);
    const bIR = evalTorsoPointAtX(0.294, targetX + strapHalfW, false, BRA_STRAP_INNER);
    const bOL = evalTorsoPointAtX(0.294, targetX - strapHalfW, false, BRA_STRAP_OUTER);
    const bOR = evalTorsoPointAtX(0.294, targetX + strapHalfW, false, BRA_STRAP_OUTER);
    const capCol = camiTrimCol.clone().lerp(camiCol, 0.35);

    const pushBridgeStation = (t: number) => {
      const arch = Math.sin(t * Math.PI);
      const yIn = 0.2950 + arch * 0.0008; // anchored directly into skin cap (y=0.296)
      const yOut = 0.2988 + arch * 0.0014; // peaks at y=0.3002 (< shirt cap 0.304!)
      inL.push(new THREE.Vector3(linearLerp(fIL.x, bIL.x, t), yIn, linearLerp(fIL.z, bIL.z, t)));
      inR.push(new THREE.Vector3(linearLerp(fIR.x, bIR.x, t), yIn, linearLerp(fIR.z, bIR.z, t)));
      outL.push(new THREE.Vector3(linearLerp(fOL.x, bOL.x, t), yOut, linearLerp(fOL.z, bOL.z, t)));
      outR.push(new THREE.Vector3(linearLerp(fOR.x, bOR.x, t), yOut, linearLerp(fOR.z, bOR.z, t)));
      strapCols.push(capCol);
    };

    const bridgeSteps = 6;
    for (let i = 0; i <= bridgeSteps; i++) {
      pushBridgeStation(i / bridgeSteps);
    }

    // 3. Back descending segment: Yuki/Hana/Luna parallel vertical; Sora criss-cross racerback X-strap!
    const backSteps = 18;
    for (let i = 0; i <= backSteps; i++) {
      const t = i / backSteps;
      const y = linearLerp(0.294, isSora ? 0.168 : 0.162, t);
      const tuck = i >= backSteps - 2 ? -0.0012 : 0;
      const xBack = isSora ? linearLerp(targetX, -side * 0.052, t) : targetX;
      pushSlopeStation(
        y,
        false,
        (isSora ? camiTrimCol : camiCol).clone().lerp(camiShadeCol, 0.20 * t),
        tuck + (isSora && side > 0 ? 0.0014 : 0),
        xBack
      );
    }

    const sPos: number[] = [];
    const sCol: number[] = [];
    const sIdx: number[] = [];
    const nStations = inL.length;
    for (let i = 0; i < nStations; i++) {
      const cOuter = strapCols[i];
      const cSide = strapCols[i].clone().lerp(camiShadeCol, 0.35);
      sPos.push(
        inL[i].x, inL[i].y, inL[i].z,
        outL[i].x, outL[i].y, outL[i].z,
        outR[i].x, outR[i].y, outR[i].z,
        inR[i].x, inR[i].y, inR[i].z
      );
      sCol.push(
        cSide.r, cSide.g, cSide.b,
        cOuter.r, cOuter.g, cOuter.b,
        cOuter.r, cOuter.g, cOuter.b,
        cSide.r, cSide.g, cSide.b
      );
    }
    for (let i = 0; i < nStations - 1; i++) {
      const a = i * 4;
      const b = (i + 1) * 4;
      sIdx.push(a + 0, a + 1, b + 0, a + 1, b + 1, b + 0);
      sIdx.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
      sIdx.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
      sIdx.push(a + 3, a + 0, b + 3, a + 0, b + 0, b + 3);
    }
    const strapGeo = trackGeo(new THREE.BufferGeometry());
    strapGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    strapGeo.setAttribute('color', new THREE.Float32BufferAttribute(sCol, 3));
    strapGeo.setIndex(sIdx);
    strapGeo.computeVertexNormals();
    const strap = new THREE.Mesh(strapGeo, strapMat);
    strap.name = side > 0 ? 'bra_strap_l' : 'bra_strap_r';
    braGroup.add(strap);
    registerBustDeformer(strapGeo);
  }
  registerPart('torso', innerTorsoGroup, 0, 0, -0.05);

  // === 3. DETACHABLE WHITE BLOUSE ===
  const shirtGroup = new THREE.Group();
  shirtGroup.name = 'shirt_outer_shell';
  spine.add(shirtGroup);

  const torsoColorLit = new THREE.Color(PALETTE.shirtLit);
  const torsoColorMid = new THREE.Color(PALETTE.shirt);
  const torsoColorShade = new THREE.Color(PALETTE.shirtShade);
  const torsoColorDeep = new THREE.Color(PALETTE.shirtDeep);

  const evalShirtZ = (y: number, extraOffset = SHIRT_OFFSET) => {
    const pt = evalTorsoPoint(y, Math.PI * 0.5, extraOffset);
    const fold1 = gaussian2(0, y - 0.106, 1, 0.011) * 0.004;
    const fold2 = gaussian2(0, y - 0.058, 1, 0.011) * 0.003;
    return pt.z + fold1 + fold2;
  };

  // Match angular resolution (48x4) across skin, bra and blouse so zero chord clipping occurs
  const shirtGeo = trackGeo(
    buildFacetedLoft(
      TORSO_RINGS.map((r) => ({
        ...r,
        rx: r.rx + SHIRT_OFFSET,
        rzFront: r.rzFront + SHIRT_OFFSET,
        rzBack: r.rzBack + SHIRT_OFFSET,
      })),
      {
        segments: 48,
        subdivisions: 4,
        roundness: torsoRoundness,
        capTop: true,
        capBottom: true,
        sculptFn: (_v, y, angle) => {
          const pt = evalTorsoPoint(y, angle, SHIRT_OFFSET);
          const fold1 = gaussian2(0, y - 0.106, 1, 0.011) * 0.004;
          const fold2 = gaussian2(0, y - 0.058, 1, 0.011) * 0.003;
          const outScale = 1 + (fold1 + fold2) * 2.4;
          pt.x *= outScale;
          if (Math.sin(angle) > 0) pt.z += fold1 + fold2;
          return pt;
        },
        colorFn: (v, y, angle) => {
          const sinA = Math.sin(angle);
          const cosA = Math.cos(angle);
          const c = torsoColorMid.clone();
          const frontLit = THREE.MathUtils.clamp((sinA + 0.18) * 0.72, 0, 1);
          const upperLit = THREE.MathUtils.smoothstep(y, 0.08, 0.25);
          c.lerp(torsoColorLit, frontLit * upperLit * 0.72);

          const underBustAO = gaussian2(0, y - 0.104, 1, 0.026) * (0.48 + 0.52 * Math.max(0, sinA));
          const waistAO = Math.max(0, 1 - v / 0.24);
          const sideAO = Math.pow(Math.abs(cosA), 2.2) * 0.28;
          // Deeper natural sternum/cleavage shadow on blouse matching the reference!
          const sternumAO = gaussian2(cosA * 0.14, y - 0.170, 0.024, 0.058) * Math.max(0, sinA);
          const backSeamAO = Math.pow(Math.max(0, -sinA), 5) * 0.18;
          c.lerp(
            torsoColorShade,
            THREE.MathUtils.clamp(underBustAO * 0.72 + waistAO * 0.36 + sternumAO * 0.80 + sideAO + backSeamAO, 0, 0.86)
          );
          if (v < 0.08) c.lerp(torsoColorDeep, 0.40);
          if (Math.abs(y - 0.058) < 0.009 || Math.abs(y - 0.104) < 0.010) {
            c.lerp(torsoColorDeep, 0.26);
          }
          return c;
        },
      }
    )
  );
  const shirtMesh = new THREE.Mesh(shirtGeo, facetVMat(0.86));
  shirtMesh.name = 'shirt_body';
  shirtGroup.add(shirtMesh);
  registerBustDeformer(shirtGeo);

  // Crisp open pale rose-ivory V-neck skin panel hugging upper chest cleanly
  const vNeckTopY = 0.308;
  const vNeckBotY = 0.198;
  const vNeckHalfW = 0.060;
  const vNeckSegs = 6;
  const vPosArr: number[] = [];
  const vColArr: number[] = [];
  const vIdxArr: number[] = [];
  for (let i = 0; i <= vNeckSegs; i++) {
    const t = i / vNeckSegs;
    const vy = linearLerp(vNeckBotY, vNeckTopY, t);
    const hw = vNeckHalfW * Math.pow(t, 0.88);
    const zCenter = evalShirtZ(vy, SHIRT_OFFSET + 0.0032);
    const zEdge = evalTorsoPoint(vy, Math.atan2(0.09, hw), SHIRT_OFFSET + 0.0018).z;
    const edgeZ = Math.min(zCenter, zEdge) + 0.0012;
    const rowPts: [number, number, number, number][] = [
      [-hw, vy, edgeZ, 0.26],
      [0, vy, zCenter + 0.0018, THREE.MathUtils.clamp((1 - t) * 0.68 + 0.08, 0, 0.78)],
      [hw, vy, edgeZ, 0.26],
    ];
    for (const [px, py, pz, sh] of rowPts) {
      vPosArr.push(px, py, pz);
      const col = skinLitCol.clone().lerp(skinShadeCol, sh);
      vColArr.push(col.r, col.g, col.b);
    }
  }
  for (let i = 0; i < vNeckSegs; i++) {
    const r0 = i * 3;
    const r1 = (i + 1) * 3;
    vIdxArr.push(r0, r0 + 1, r1, r0 + 1, r1 + 1, r1);
    vIdxArr.push(r0 + 1, r0 + 2, r1 + 1, r0 + 2, r1 + 2, r1 + 1);
  }
  const vNeckGeo = trackGeo(new THREE.BufferGeometry());
  vNeckGeo.setAttribute('position', new THREE.Float32BufferAttribute(vPosArr, 3));
  vNeckGeo.setAttribute('color', new THREE.Float32BufferAttribute(vColArr, 3));
  vNeckGeo.setIndex(vIdxArr);
  vNeckGeo.computeVertexNormals();
  shirtGroup.add(new THREE.Mesh(vNeckGeo, facetVMat(0.84, true)));

  // Continuous contoured center button placket
  const pRows = 12;
  const pBotY = 0.010;
  const pTopY = 0.202;
  const pHalfW = 0.010;
  const pDepth = 0.0046;
  const pPos: number[] = [];
  const pCol: number[] = [];
  const pIdx: number[] = [];
  const pushP = (x: number, y: number, z: number, col: THREE.Color) => {
    pPos.push(x, y, z);
    pCol.push(col.r, col.g, col.b);
  };
  for (let i = 0; i <= pRows; i++) {
    const t = i / pRows;
    const py = linearLerp(pBotY, pTopY, t);
    const zSurf = evalShirtZ(py, SHIRT_OFFSET + 0.0006);
    const zFront = zSurf + pDepth;
    const cFront = torsoColorLit.clone().lerp(torsoColorMid, 0.35 + (1 - t) * 0.35);
    const cSide = torsoColorShade.clone().lerp(torsoColorDeep, 0.28);
    pushP(-pHalfW, py, zSurf - 0.002, cSide);
    pushP(-pHalfW, py, zFront, cFront);
    pushP(pHalfW, py, zFront, cFront);
    pushP(pHalfW, py, zSurf - 0.002, cSide);
  }
  for (let i = 0; i < pRows; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    pIdx.push(a + 0, a + 1, b + 0, a + 1, b + 1, b + 0);
    pIdx.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
    pIdx.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
  }
  const placketGeo = trackGeo(new THREE.BufferGeometry());
  placketGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
  placketGeo.setAttribute('color', new THREE.Float32BufferAttribute(pCol, 3));
  placketGeo.setIndex(pIdx);
  placketGeo.computeVertexNormals();
  shirtGroup.add(new THREE.Mesh(placketGeo, facetVMat(0.84)));
  registerBustDeformer(placketGeo);

  for (const by of [0.044, 0.094, 0.144, 0.190]) {
    const zHere = evalShirtZ(by, SHIRT_OFFSET + 0.0006) + pDepth + 0.0020;
    const zUp = evalShirtZ(by + 0.012, SHIRT_OFFSET + 0.0006);
    const zDn = evalShirtZ(by - 0.012, SHIRT_OFFSET + 0.0006);
    const tangentRx = Math.atan2(zUp - zDn, 0.024);
    const btn = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.0072, 0.0072, 0.0042)), buttonMat);
    btn.position.set(0, by, zHere);
    btn.rotation.x = tangentRx;
    shirtGroup.add(btn);
    bustButtons.push({
      mesh: btn,
      basePos: btn.position.clone(),
      weight: THREE.MathUtils.smoothstep(zHere, 0.035, 0.095) * gaussian2(0, by - 0.172, 1, 0.072),
    });
  }

  // Flush stepped waist tuck rim matched EXACTLY to realigned blouse waist (zero protruding side tabs!)
  const hemTuckGeo = trackGeo(
    buildFacetedLoft(
      [
        { y: 0.000, rx: 0.114, rzFront: 0.088, rzBack: 0.090, cz: 0.000 },
        { y: 0.030, rx: 0.118, rzFront: 0.091, rzBack: 0.091, cz: 0.000 },
      ],
      {
        segments: 40,
        subdivisions: 1,
        roundness: torsoRoundness,
        capTop: false,
        capBottom: true,
        colorFn: () => torsoColorMid.clone().lerp(torsoColorShade, 0.52),
      }
    )
  );
  shirtGroup.add(new THREE.Mesh(hemTuckGeo, facetVMat(0.88)));

  // Continuous wrapped folded shirt collar + flush welded lapels (zero corner/shoulder gaps!)
  {
    const cSegs = 12;
    const cHalfAngle = Math.PI * 0.76; // meets lapel top inner edges (±0.055, z≈0.065) seamlessly!
    const cPos: number[] = [];
    const cCol: number[] = [];
    const cIdx: number[] = [];
    const colTop = new THREE.Color(PALETTE.shirtLit);
    const colMid = new THREE.Color(PALETTE.shirt);
    const colShade = new THREE.Color(PALETTE.shirtShade);

    // 4-ring crisp folded shirt collar (smooth flat rear band + zero z-fighting teeth across nape)
    const rings = [
      { dy: -0.014, rPad: -0.006, zOff: -0.002, c: colShade },
      { dy:  0.018, rPad:  0.004, zOff:  0.000, c: colTop },
      { dy:  0.019, rPad:  0.029, zOff:  0.002, c: colTop },
      { dy: -0.004, rPad:  0.038, zOff: -0.004, c: colMid },
    ];

    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      for (let i = 0; i <= cSegs; i++) {
        const u = i / cSegs;
        // Angle centered at back (-PI/2): sweeps from front-right around back to front-left, leaving clean V-opening in front (+Z)!
        const a = -Math.PI * 0.5 + (u - 0.5) * 2 * cHalfAngle;
        const sinA = Math.sin(a);
        const cosA = Math.cos(a);
        const backWeight = Math.max(0, -sinA);
        const frontDip = Math.pow(Math.max(0, sinA), 1.4) * 0.018;
        const rx = 0.056 + ring.rPad;
        const rz = (sinA < 0 ? 0.050 : 0.068) + ring.rPad * 0.85;
        const vx = cosA * rx;
        const vy = 0.300 + ring.dy - frontDip;
        const vz = -0.004 + sinA * rz + ring.zOff;
        cPos.push(vx, vy, vz);
        const cc = ring.c.clone().lerp(colShade, (1 - backWeight) * 0.06);
        cCol.push(cc.r, cc.g, cc.b);
      }
    }
    const stride = cSegs + 1;
    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < cSegs; i++) {
        const a = r * stride + i;
        const b = a + 1;
        const c = (r + 1) * stride + i;
        const d = c + 1;
        cIdx.push(a, c, b, b, c, d);
      }
    }
    // Cap both front open ends cleanly into the shirt top
    for (const endIdx of [0, cSegs]) {
      const i0 = 0 * stride + endIdx;
      const i1 = 1 * stride + endIdx;
      const i2 = 2 * stride + endIdx;
      const i3 = 3 * stride + endIdx;
      if (endIdx === 0) cIdx.push(i0, i1, i2, i0, i2, i3);
      else cIdx.push(i0, i2, i1, i0, i3, i2);
    }
    const collarGeo = trackGeo(new THREE.BufferGeometry());
    collarGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    collarGeo.setAttribute('color', new THREE.Float32BufferAttribute(cCol, 3));
    collarGeo.setIndex(cIdx);
    collarGeo.computeVertexNormals();
    const collarMesh = new THREE.Mesh(collarGeo, facetVMat(0.84, true));
    collarMesh.name = 'shirt_collar_band';
    shirtGroup.add(collarMesh);

    // Flush folded lapels welded seamlessly from the front collar band ends down to the V-neck base
    const lapelSteps = 6;
    for (const side of [-1, 1] as const) {
      const lPos: number[] = [];
      const lCol: number[] = [];
      const lIdx: number[] = [];
      for (let i = 0; i <= lapelSteps; i++) {
        const t = i / lapelSteps;
        const ly = linearLerp(vNeckTopY + 0.009, vNeckBotY, t);
        const innerX = side * (vNeckHalfW * Math.pow(1 - t, 0.88) + 0.001);
        const outerW = linearLerp(0.060, 0.015, t);
        const outerX = innerX + side * outerW;
        const pIn = evalTorsoPointAtX(ly, innerX, true, SHIRT_OFFSET - 0.001);
        const pOut = evalTorsoPointAtX(ly, outerX, true, SHIRT_OFFSET + 0.003);
        // Proud crisp pointed folded winged lapels matching FRONT zoom reference!
        lPos.push(pIn.x, ly, pIn.z + 0.0065);
        lPos.push(pOut.x, ly, pOut.z + 0.0175);
        lPos.push(pOut.x, ly, pOut.z - 0.004);
        const cTop = colTop.clone().lerp(colMid, t * 0.16);
        const cBot = colShade.clone().lerp(new THREE.Color(0x9b8ca6), 0.24);
        lCol.push(cTop.r, cTop.g, cTop.b, cTop.r, cTop.g, cTop.b, cBot.r, cBot.g, cBot.b);
      }
      for (let i = 0; i < lapelSteps; i++) {
        const a = i * 3;
        const b = (i + 1) * 3;
        if (side > 0) {
          lIdx.push(a, a + 1, b, b, a + 1, b + 1);
          lIdx.push(a + 1, a + 2, b + 1, b + 1, a + 2, b + 2);
        } else {
          lIdx.push(a, b, a + 1, b, b + 1, a + 1);
          lIdx.push(a + 1, b + 1, a + 2, b + 1, b + 2, a + 2);
        }
      }
      const lapelGeo = trackGeo(new THREE.BufferGeometry());
      lapelGeo.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
      lapelGeo.setAttribute('color', new THREE.Float32BufferAttribute(lCol, 3));
      lapelGeo.setIndex(lIdx);
      lapelGeo.computeVertexNormals();
      const lapelMesh = new THREE.Mesh(lapelGeo, facetVMat(0.84, true));
      lapelMesh.name = side > 0 ? 'shirt_lapel_l' : 'shirt_lapel_r';
      shirtGroup.add(lapelMesh);
    }
  }
  if (isSora || isHana) {
    // Sleek satin ribbon bow tie seated at the base of the V-collar (navy for Sarah, berry-rose for Hana)
    const bowGroup = new THREE.Group();
    bowGroup.name = isHana ? 'hana_collar_bow' : 'sora_collar_bow';
    const bowZ = evalShirtZ(0.208, SHIRT_OFFSET + 0.004) + 0.010;
    bowGroup.position.set(0, 0.210, bowZ);
    const ribbonMain = blockMat(isHana ? 0x9e3b56 : 0x212f54, 0.52);
    const ribbonTrim = blockMat(isHana ? 0xd96682 : 0x364978, 0.46);
    const ribbonKnot = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.022, 0.020, 0.018, 0.005, 1)), ribbonTrim);
    bowGroup.add(ribbonKnot);
    for (const side of [-1, 1] as const) {
      const loop = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.052, 0.028, 0.016, 0.006, 2)), ribbonMain);
      loop.position.set(side * 0.030, 0.004, -0.002);
      loop.rotation.set(0.08, -side * 0.18, side * 0.16);
      bowGroup.add(loop);
      const tail = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.022, 0.068, 0.008, 0.003, 1)), ribbonMain);
      tail.position.set(side * 0.018, -0.038, 0.002);
      tail.rotation.set(-0.08, 0, side * 0.24);
      bowGroup.add(tail);
    }
    shirtGroup.add(bowGroup);
  }
  registerPart('shirt', shirtGroup, 0, 0.04, 0.36);

  // === ALT TOP 1: COZY TURTLENECK KNIT SWEATER ===
  const sweaterGroup = new THREE.Group();
  sweaterGroup.name = 'alt_sweater_torso';
  spine.add(sweaterGroup);
  const sweaterGeo = trackGeo(
    buildFacetedLoft(
      TORSO_RINGS.map((r) => ({
        ...r,
        rx: r.rx + 0.0158,
        rzFront: r.rzFront + 0.0158,
        rzBack: r.rzBack + 0.0158,
      })),
      {
        segments: 44,
        subdivisions: 3,
        roundness: torsoRoundness,
        capTop: true,
        capBottom: true,
        sculptFn: (_v, y, a) => {
          const knitRib = Math.sin(a * 22) * 0.0014;
          const hemLoosen = y < 0.045 ? (0.045 - y) * 0.14 : 0;
          return evalTorsoPoint(Math.max(-0.016, y - (y < 0.025 ? 0.016 : 0)), a, 0.0158 + knitRib + hemLoosen);
        },
        colorFn: (_v, y, a) => {
          const sinA = Math.sin(a);
          const ribAO = (0.5 - 0.5 * Math.sin(a * 22)) * 0.08;
          const hemBand = y < 0.032 ? 0.12 : 0;
          const underBustAO = gaussian2(0, y - 0.106, 1, 0.028) * Math.max(0, sinA) * 0.14;
          const backAO = Math.max(0, -sinA) * 0.12;
          return shadeNeutral(0.97, ribAO + hemBand + underBustAO + backAO);
        },
      }
    )
  );
  sweaterGroup.add(new THREE.Mesh(sweaterGeo, facetVMat(0.92)));
  registerBustDeformer(sweaterGeo);
  // Soft ribbed turtleneck collar hugging neck cleanly
  const turtleGeo = trackGeo(
    buildFacetedLoft(
      [
        { y: 0.288, rx: 0.072, rzFront: 0.068, rzBack: 0.066 },
        { y: 0.318, rx: 0.062, rzFront: 0.060, rzBack: 0.060 },
        { y: 0.354, rx: 0.065, rzFront: 0.063, rzBack: 0.063 },
      ],
      {
        segments: 24,
        subdivisions: 1,
        roundness: 2.4,
        capTop: true,
        capBottom: false,
        colorFn: (_v, _y, a) => shadeNeutral(0.90, (0.5 - 0.5 * Math.sin(a * 16)) * 0.10),
      }
    )
  );
  const turtleMesh = new THREE.Mesh(turtleGeo, facetVMat(0.94));
  turtleMesh.position.set(0, 0, -0.002);
  sweaterGroup.add(turtleMesh);
  registerAlt('sweater', sweaterGroup);

  // === ALT TOP 2: RELAXED PULLOVER HOODIE (with hood, kangaroo pocket & drawstrings) ===
  const hoodieGroup = new THREE.Group();
  hoodieGroup.name = 'alt_hoodie_torso';
  spine.add(hoodieGroup);
  const hoodieGeo = trackGeo(
    buildFacetedLoft(
      TORSO_RINGS.map((r) => ({
        ...r,
        rx: r.rx + 0.0205,
        rzFront: r.rzFront + 0.0205,
        rzBack: r.rzBack + 0.0205,
      })),
      {
        segments: 40,
        subdivisions: 3,
        roundness: 2.35,
        capTop: true,
        capBottom: true,
        sculptFn: (_v, y, a) => {
          const relax = (1 - THREE.MathUtils.smoothstep(y, 0.00, 0.22)) * 0.009;
          const pt = evalTorsoPoint(Math.max(0.0, y), a, 0.0205 + relax);
          if (y < 0.028) pt.y = y - 0.028;
          return pt;
        },
        colorFn: (_v, y, a) => {
          const sinA = Math.sin(a);
          const hemBand = y < 0.026 ? 0.16 : 0;
          const foldAO = Math.max(0, -sinA) * 0.14 + Math.abs(Math.cos(a)) * 0.08;
          const underBustAO = gaussian2(0, y - 0.110, 1, 0.032) * Math.max(0, sinA) * 0.12;
          return shadeNeutral(0.97, hemBand + foldAO + underBustAO);
        },
      }
    )
  );
  hoodieGroup.add(new THREE.Mesh(hoodieGeo, facetVMat(0.91)));
  registerBustDeformer(hoodieGeo);
  // Kangaroo front pouch pocket
  const pouchPt = evalTorsoPoint(0.056, Math.PI * 0.5, 0.031);
  const pouch = new THREE.Mesh(
    trackGeo(buildBeveledBoxGeo(0.156, 0.086, 0.024, 0.008, 2)),
    facetVMat(0.92)
  );
  pouch.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pouch.geometry.attributes.position.count * 3).fill(0.86), 3));
  pouch.position.set(0, 0.054, pouchPt.z - 0.004);
  hoodieGroup.add(pouch);
  // Sculpted resting hood draped cleanly behind shoulders/neck
  const hoodGeo = trackGeo(buildBeveledBoxGeo(0.202, 0.118, 0.124, 0.038, 3));
  hoodGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(hoodGeo.attributes.position.count * 3).fill(0.88), 3));
  const hoodMesh = new THREE.Mesh(hoodGeo, facetVMat(0.93));
  hoodMesh.position.set(0, 0.308, -0.072);
  hoodMesh.rotation.x = 0.24;
  hoodieGroup.add(hoodMesh);
  // Hoodie collar ring
  const hoodCollar = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.072, 0.018, 8, 20)),
    facetVMat(0.92)
  );
  hoodCollar.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(hoodCollar.geometry.attributes.position.count * 3).fill(0.89), 3));
  hoodCollar.rotation.x = Math.PI * 0.5;
  hoodCollar.position.set(0, 0.298, -0.004);
  hoodieGroup.add(hoodCollar);
  // Twin hanging drawstrings with neat aglets
  const drawMat = blockMat(0xf0ece6, 0.78);
  for (const sgn of [-1, 1] as const) {
    const dp = evalTorsoPoint(0.268, Math.PI * 0.5, 0.030);
    const str = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0036, 0.0036, 0.112, 6)), drawMat);
    str.position.set(sgn * 0.032, 0.232, dp.z + 0.006);
    str.rotation.x = -0.08;
    hoodieGroup.add(str);
    const aglet = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0044, 0.0044, 0.014, 6)), blockMat(0xccc5ba, 0.40));
    aglet.position.set(sgn * 0.032, 0.172, dp.z + 0.011);
    hoodieGroup.add(aglet);
  }
  registerAlt('hoodie', hoodieGroup);

  // === ALT TOP 3: FITTED MIDRIFF CROP TOP ===
  const cropGroup = new THREE.Group();
  cropGroup.name = 'alt_crop_torso';
  spine.add(cropGroup);
  const cropRings = TORSO_RINGS.filter((r) => r.y >= 0.092 && r.y <= 0.278);
  const cropGeo = trackGeo(
    buildFacetedLoft(
      [
        { y: 0.104, rx: sampleRingAtY(TORSO_RINGS, 0.104).rx + 0.0142, rzFront: sampleRingAtY(TORSO_RINGS, 0.104).rzFront + 0.0142, rzBack: sampleRingAtY(TORSO_RINGS, 0.104).rzBack + 0.0142 },
        ...cropRings.filter((r) => r.y > 0.104 && r.y < 0.278).map((r) => ({ ...r, rx: r.rx + 0.0142, rzFront: r.rzFront + 0.0142, rzBack: r.rzBack + 0.0142 })),
        { y: 0.268, rx: sampleRingAtY(TORSO_RINGS, 0.268).rx + 0.0142, rzFront: sampleRingAtY(TORSO_RINGS, 0.268).rzFront + 0.0142, rzBack: sampleRingAtY(TORSO_RINGS, 0.268).rzBack + 0.0142 },
      ],
      {
        segments: 44,
        subdivisions: 3,
        roundness: torsoRoundness,
        capTop: false,
        capBottom: true,
        sculptFn: (_v, y, a) => {
          const sinA = Math.sin(a);
          const scoop = sinA > 0 ? Math.max(0, sinA - 0.15) * 0.022 : 0;
          const clampedY = Math.min(y, 0.268 - scoop);
          return evalTorsoPoint(clampedY, a, 0.0142);
        },
        colorFn: (_v, y, a) => {
          const sinA = Math.sin(a);
          const hemAO = y < 0.118 ? 0.14 : 0;
          const sideAO = Math.abs(Math.cos(a)) * 0.10;
          const backAO = Math.max(0, -sinA) * 0.12;
          return shadeNeutral(0.98, hemAO + sideAO + backAO);
        },
      }
    )
  );
  cropGroup.add(new THREE.Mesh(cropGeo, facetVMat(0.84, true)));
  registerBustDeformer(cropGeo);
  registerAlt('crop', cropGroup);

  // === ALT TOP 4: OPEN-FRONT KNIT CARDIGAN (shows inner bra/camisole cleanly!) ===
  const cardiganGroup = new THREE.Group();
  cardiganGroup.name = 'alt_cardigan_torso';
  spine.add(cardiganGroup);
  const cSegs = 40;
  const cRows = 12;
  const cPos: number[] = [];
  const cCols: number[] = [];
  const cIdx: number[] = [];
  const cStart = Math.PI * 0.64; // open gap centered at +PI/2 (front chest)
  const cSpan = Math.PI * 1.72;
  for (let r = 0; r <= cRows; r++) {
    const rt = r / cRows;
    const y = linearLerp(-0.026, 0.296, rt);
    const sampleY = Math.max(0.0, y);
    for (let s = 0; s <= cSegs; s++) {
      const st = s / cSegs;
      const a = cStart + st * cSpan;
      const isEdge = s === 0 || s === cSegs || r === 0;
      const pad = 0.0176 + (y < 0.02 ? (0.02 - y) * 0.12 : 0) + (isEdge ? 0.0022 : 0);
      const pt = evalTorsoPoint(sampleY, a, pad);
      cPos.push(pt.x, y, pt.z);
      const backAO = Math.max(0, -Math.sin(a)) * 0.12;
      const trim = isEdge || s === 1 || s === cSegs - 1 ? 0.14 : 0;
      const c = shadeNeutral(0.97, backAO + trim);
      cCols.push(c.r, c.g, c.b);
    }
  }
  const cStride = cSegs + 1;
  for (let r = 0; r < cRows; r++) {
    for (let s = 0; s < cSegs; s++) {
      const i0 = r * cStride + s;
      const i1 = i0 + 1;
      const i2 = i0 + cStride;
      const i3 = i2 + 1;
      cIdx.push(i0, i1, i2, i1, i3, i2);
    }
  }
  const cardGeo = trackGeo(new THREE.BufferGeometry());
  cardGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
  cardGeo.setAttribute('color', new THREE.Float32BufferAttribute(cCols, 3));
  cardGeo.setIndex(cIdx);
  cardGeo.computeVertexNormals();
  const cardMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.90,
      metalness: 0.02,
      flatShading: true,
      side: THREE.DoubleSide,
    })
  );
  cardiganGroup.add(new THREE.Mesh(cardGeo, cardMat));
  // Twin lower patch pockets on front flaps
  for (const sgn of [-1, 1] as const) {
    const pp = evalTorsoPoint(0.052, Math.PI * 0.5 + sgn * 0.72, 0.024);
    const pkt = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.068, 0.062, 0.016, 0.004, 1)), facetVMat(0.91));
    pkt.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pkt.geometry.attributes.position.count * 3).fill(0.84), 3));
    pkt.position.set(pp.x, pp.y, pp.z);
    pkt.rotation.y = sgn * 0.56;
    cardiganGroup.add(pkt);
  }
  registerAlt('cardigan', cardiganGroup);

  // === ALT TOP 5: SUNDRESS BODICE (seamless one-piece paired with alt_dress_skirt_group) ===
  const dressBodiceGroup = new THREE.Group();
  dressBodiceGroup.name = 'alt_dress_bodice';
  spine.add(dressBodiceGroup);
  const dressBodiceRings = TORSO_RINGS.filter((r) => r.y <= 0.268);
  const dressBodiceGeo = trackGeo(
    buildFacetedLoft(
      [
        { y: 0.000, rx: sampleRingAtY(TORSO_RINGS, 0.000).rx + 0.0135, rzFront: sampleRingAtY(TORSO_RINGS, 0.000).rzFront + 0.0135, rzBack: sampleRingAtY(TORSO_RINGS, 0.000).rzBack + 0.0135 },
        ...dressBodiceRings.filter((r) => r.y > 0.000 && r.y < 0.256).map((r) => ({ ...r, rx: r.rx + 0.0135, rzFront: r.rzFront + 0.0135, rzBack: r.rzBack + 0.0135 })),
        { y: 0.252, rx: sampleRingAtY(TORSO_RINGS, 0.252).rx + 0.0135, rzFront: sampleRingAtY(TORSO_RINGS, 0.252).rzFront + 0.0135, rzBack: sampleRingAtY(TORSO_RINGS, 0.252).rzBack + 0.0135 },
      ],
      {
        segments: 44,
        subdivisions: 3,
        roundness: torsoRoundness,
        capTop: false,
        capBottom: true,
        sculptFn: (_v, y, a) => {
          const sinA = Math.sin(a);
          const sweetheart = sinA > 0 ? Math.max(0, sinA - 0.1) * 0.032 - Math.abs(Math.cos(a)) * 0.010 : Math.max(0, -sinA) * 0.018;
          return evalTorsoPoint(Math.min(y, 0.252 - Math.max(0, sweetheart)), a, 0.0135);
        },
        colorFn: (_v, y, a) => {
          const sinA = Math.sin(a);
          const underBustAO = gaussian2(0, y - 0.108, 1, 0.026) * Math.max(0, sinA) * 0.14;
          const trimTop = y > 0.218 ? 0.08 : 0;
          const backAO = Math.max(0, -sinA) * 0.11;
          return shadeNeutral(0.99, underBustAO + trimTop + backAO);
        },
      }
    )
  );
  dressBodiceGroup.add(new THREE.Mesh(dressBodiceGeo, facetVMat(0.80, true)));
  registerBustDeformer(dressBodiceGeo);
  for (const sgn of [-1, 1] as const) {
    const strap = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.020, 0.086, 0.118, 0.005, 1)), facetVMat(0.76));
    strap.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(strap.geometry.attributes.position.count * 3).fill(0.90), 3));
    strap.position.set(sgn * 0.082, 0.268, -0.002);
    strap.rotation.z = -sgn * 0.14;
    dressBodiceGroup.add(strap);
  }
  registerAlt('dress', dressBodiceGroup);

  // === ALT TOP 6: TAILORED BLAZER JACKET (lapels, double buttons & pocket flaps) ===
  const blazerGroup = new THREE.Group();
  blazerGroup.name = 'alt_blazer_torso';
  spine.add(blazerGroup);
  const bzSegs = 40;
  const bzRows = 12;
  const bzPos: number[] = [];
  const bzCols: number[] = [];
  const bzIdx: number[] = [];
  const bzStart = Math.PI * 0.58;
  const bzSpan = Math.PI * 1.84;
  for (let r = 0; r <= bzRows; r++) {
    const rt = r / bzRows;
    const y = linearLerp(-0.048, 0.302, rt);
    const sampleY = Math.max(0.0, y);
    for (let s = 0; s <= bzSegs; s++) {
      const st = s / bzSegs;
      const a = bzStart + st * bzSpan;
      const isEdge = s === 0 || s === bzSegs || r === 0;
      const vFlare = y < 0.03 ? (0.03 - y) * 0.18 : 0;
      const pad = 0.0205 + vFlare + (isEdge ? 0.0025 : 0);
      const pt = evalTorsoPoint(sampleY, a, pad);
      bzPos.push(pt.x, y, pt.z);
      const backAO = Math.max(0, -Math.sin(a)) * 0.11;
      const edgeTrim = isEdge || s === 1 || s === bzSegs - 1 ? 0.12 : 0;
      const c = shadeNeutral(0.96, backAO + edgeTrim);
      bzCols.push(c.r, c.g, c.b);
    }
  }
  const bzStride = bzSegs + 1;
  for (let r = 0; r < bzRows; r++) {
    for (let s = 0; s < bzSegs; s++) {
      const i0 = r * bzStride + s;
      const i1 = i0 + 1;
      const i2 = i0 + bzStride;
      const i3 = i2 + 1;
      bzIdx.push(i0, i1, i2, i1, i3, i2);
    }
  }
  const blazerGeo = trackGeo(new THREE.BufferGeometry());
  blazerGeo.setAttribute('position', new THREE.Float32BufferAttribute(bzPos, 3));
  blazerGeo.setAttribute('color', new THREE.Float32BufferAttribute(bzCols, 3));
  blazerGeo.setIndex(bzIdx);
  blazerGeo.computeVertexNormals();
  const blazerMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.04,
      flatShading: true,
      side: THREE.DoubleSide,
    })
  );
  blazerGroup.add(new THREE.Mesh(blazerGeo, blazerMat));
  // Crisp tailored lapels & brass buttons
  const brassMat = blockMat(0xd8bc7a, 0.32);
  for (const sgn of [-1, 1] as const) {
    const bp = evalTorsoPoint(0.205, Math.PI * 0.5 + sgn * 0.34, 0.026);
    const lapel = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.036, 0.156, 0.016, 0.004, 1)), facetVMat(0.76));
    lapel.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(lapel.geometry.attributes.position.count * 3).fill(0.84), 3));
    lapel.position.set(bp.x, bp.y, bp.z);
    lapel.rotation.set(-0.08, sgn * 0.24, sgn * 0.20);
    blazerGroup.add(lapel);
    for (const by of [0.068, 0.018]) {
      const btnPt = evalTorsoPoint(by, Math.PI * 0.5 + sgn * 0.26, 0.026);
      const bBtn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.007, 10)), brassMat);
      bBtn.rotation.x = Math.PI * 0.5;
      bBtn.position.set(btnPt.x, btnPt.y, btnPt.z);
      blazerGroup.add(bBtn);
    }
    const flapPt = evalTorsoPoint(0.028, Math.PI * 0.5 + sgn * 0.76, 0.026);
    const flap = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.064, 0.022, 0.014, 0.003, 1)), facetVMat(0.76));
    flap.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(flap.geometry.attributes.position.count * 3).fill(0.80), 3));
    flap.position.set(flapPt.x, flapPt.y, flapPt.z);
    flap.rotation.y = sgn * 0.62;
    blazerGroup.add(flap);
  }
  registerAlt('blazer', blazerGroup);

  // === ALT TOP 7: FITTED RIBBED TANK / CAMISOLE TOP ===
  const tankGroup = new THREE.Group();
  tankGroup.name = 'alt_tank_torso';
  spine.add(tankGroup);
  const tankRings = TORSO_RINGS.filter((r) => r.y <= 0.266);
  const tankGeo = trackGeo(
    buildFacetedLoft(
      [
        { y: 0.004, rx: sampleRingAtY(TORSO_RINGS, 0.004).rx + 0.0128, rzFront: sampleRingAtY(TORSO_RINGS, 0.004).rzFront + 0.0128, rzBack: sampleRingAtY(TORSO_RINGS, 0.004).rzBack + 0.0128 },
        ...tankRings.filter((r) => r.y > 0.004 && r.y < 0.258).map((r) => ({ ...r, rx: r.rx + 0.0128, rzFront: r.rzFront + 0.0128, rzBack: r.rzBack + 0.0128 })),
        { y: 0.254, rx: sampleRingAtY(TORSO_RINGS, 0.254).rx + 0.0128, rzFront: sampleRingAtY(TORSO_RINGS, 0.254).rzFront + 0.0128, rzBack: sampleRingAtY(TORSO_RINGS, 0.254).rzBack + 0.0128 },
      ],
      {
        segments: 44,
        subdivisions: 3,
        roundness: torsoRoundness,
        capTop: false,
        capBottom: true,
        sculptFn: (_v, y, a) => {
          const sinA = Math.sin(a);
          const rib = Math.sin(a * 28) * 0.0009;
          const scoop = sinA > 0 ? Math.max(0, sinA - 0.10) * 0.044 : Math.max(0, -sinA - 0.10) * 0.028;
          return evalTorsoPoint(Math.min(y, 0.254 - scoop), a, 0.0128 + rib);
        },
        colorFn: (_v, y, a) => {
          const sinA = Math.sin(a);
          const ribAO = (0.5 - 0.5 * Math.sin(a * 28)) * 0.06;
          const hemAO = y < 0.020 ? 0.10 : 0;
          const backAO = Math.max(0, -sinA) * 0.10;
          return shadeNeutral(0.98, ribAO + hemAO + backAO);
        },
      }
    )
  );
  tankGroup.add(new THREE.Mesh(tankGeo, facetVMat(0.84, true)));
  registerBustDeformer(tankGeo);
  for (const sgn of [-1, 1] as const) {
    const tStrap = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.028, 0.088, 0.120, 0.005, 1)), facetVMat(0.82));
    tStrap.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(tStrap.geometry.attributes.position.count * 3).fill(0.92), 3));
    tStrap.position.set(sgn * 0.084, 0.268, -0.002);
    tStrap.rotation.z = -sgn * 0.14;
    tankGroup.add(tStrap);
  }
  registerAlt('tank', tankGroup);

  // === 4. HEAD, NECK & 64x64 HD FACE ===
  const neck = new THREE.Group();
  neck.name = 'neck';
  neck.position.set(0, 0.296, -0.002); // aligned with realigned torso top cz=-0.002
  spine.add(neck);

  const headBodyGroup = new THREE.Group();
  headBodyGroup.name = 'head_and_neck_bare';
  neck.add(headBodyGroup);

  const neckGeo = trackGeo(
    buildFacetedLoft(
      [
        { y: -0.024, rx: 0.059, rzFront: 0.055, rzBack: 0.053 },
        { y: 0.028, rx: 0.043, rzFront: 0.043, rzBack: 0.043 },
        { y: 0.092, rx: 0.046, rzFront: 0.045, rzBack: 0.045 },
      ],
      {
        segments: 12,
        subdivisions: 2,
        roundness: 2.6,
        colorFn: (v, _y, angle) => {
          const chinAO = THREE.MathUtils.smoothstep(v, 0.42, 1.0) * 0.76;
          const sideAO = Math.abs(Math.cos(angle)) * 0.16;
          const clavShade = THREE.MathUtils.smoothstep(0.18 - v, 0, 0.18) * Math.max(0, Math.sin(angle)) * 0.20;
          return skinLitCol.clone().lerp(skinShadeCol, THREE.MathUtils.clamp(chinAO + sideAO + clavShade, 0, 0.85));
        },
      }
    )
  );
  headBodyGroup.add(new THREE.Mesh(neckGeo, facetVMat(0.84)));

  if (isSora || isLuna) {
    // Delicate satin ribbon choker + tiny crystal pendant (icy blue for Sarah, silver crescent amethyst for Luna)
    const chokerGroup = new THREE.Group();
    chokerGroup.name = isLuna ? 'luna_choker' : 'sora_choker';
    const chokerBand = new THREE.Mesh(
      trackGeo(
        buildFacetedLoft(
          [
            { y: 0.022, rx: 0.0455, rzFront: 0.0462, rzBack: 0.0455 },
            { y: 0.036, rx: 0.0458, rzFront: 0.0464, rzBack: 0.0458 },
          ],
          {
            segments: 16,
            subdivisions: 1,
            roundness: 2.6,
            capTop: false,
            capBottom: false,
            colorFn: () => new THREE.Color(isLuna ? 0x1e142c : 0x1f2e52),
          }
        )
      ),
      facetVMat(0.52, true)
    );
    chokerGroup.add(chokerBand);

    const gemFrame = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(isLuna ? 0.010 : 0.0085, 0)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: isLuna ? 0xe0d2ff : 0x9ed3ff,
          emissive: isLuna ? 0x4b2a78 : 0x244c80,
          emissiveIntensity: 0.42,
          roughness: 0.16,
          metalness: isLuna ? 0.55 : 0.25,
        })
      )
    );
    gemFrame.name = isLuna ? 'luna_choker_gem' : 'sora_choker_gem';
    gemFrame.scale.set(0.82, 1.18, 0.58);
    gemFrame.position.set(0, 0.017, 0.0485);
    chokerGroup.add(gemFrame);
    headBodyGroup.add(chokerGroup);
  }

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.068, 0.005); // Base of chin y = 1.364 m (exact ref alignment!)
  neck.add(head);

  const headBareGroup = new THREE.Group();
  headBareGroup.name = 'head_bare_mesh';
  head.add(headBareGroup);

  const headW = 0.244;
  const headH = 0.214;
  const headD = 0.218;
  const headMesh = makeShadedBox(headW, headH, headD, PALETTE.skin, PALETTE.skinShade, 0.14, 0.24, 0.84);
  headMesh.position.set(0, headH / 2, 0);
  headBareGroup.add(headMesh);

  const faceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: faceTexture,
      transparent: true,
      roughness: 0.84,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const faceQuad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(headW, headH)), faceMat);
  faceQuad.position.set(0, headH / 2, headD / 2 + 0.0015);
  headBareGroup.add(faceQuad);

  registerPart('head', headBodyGroup, 0, 0.16, 0);
  registerPart('head', headBareGroup, 0, 0.18, 0.04);

  // === 5. DETACHABLE VOLUMETRIC VOXEL BOB HAIR (1:1 depth + center bang!) ===
  // World chin = 1.382 m, headH = 0.214 m => head top = 1.596 m, crown top = 1.696 m (+0.100!)
  // Reference SIDE: front +0.165 m, back -0.215 m (total depth 0.380 m!)
  const hairGroup = new THREE.Group();
  hairGroup.name = 'hair_bob_detached';
  head.add(hairGroup);
  registerPart('hair', hairGroup, 0, 0.42, -0.10);

  const hairStrands: HairStrandHandle[] = [];

  const registerStrand = (
    group: THREE.Group,
    zone: HairStrandHandle['zone'],
    sideSign: number,
    phaseOffset: number,
    stiffness = 92,
    damping = 12
  ) => {
    hairGroup.add(group);
    hairStrands.push({
      group,
      baseRx: group.rotation.x,
      baseRy: group.rotation.y,
      baseRz: group.rotation.z,
      sideSign,
      zone,
      phaseOffset,
      stiffness,
      damping,
    });
  };

  const isLongHair = isSora || isLuna;
  const isYuki = !isSora && !isHana && !isLuna;

  // Recessed inner skull core kept strictly behind the face plane (front z <= +0.072!) so faceQuad is never covered!
  const innerSkullCap = makeHairSlab(isYuki ? 0.304 : 0.292, isYuki ? 0.214 : 0.214, isYuki ? 0.256 : 0.286, PALETTE.hairMid, PALETTE.hairShade, true);
  innerSkullCap.position.set(0, headH * 0.56, isYuki ? -0.056 : -0.042);
  hairGroup.add(innerSkullCap);

  // Wider flatter stepped Blockbench crown matching exact FRONT & SIDE tracing board silhouette (top ≈ 1.700 m!)
  const upperCrown = makeHairSlab(isYuki ? 0.336 : 0.318, isYuki ? 0.076 : 0.078, isYuki ? 0.308 : 0.286, PALETTE.hairTop, PALETTE.hairMid);
  upperCrown.position.set(0, headH + (isYuki ? 0.046 : 0.042), -0.018);
  hairGroup.add(upperCrown);

  const topCrownMain = makeHairSlab(isYuki ? 0.304 : 0.256, isYuki ? 0.046 : 0.046, isYuki ? 0.270 : 0.228, PALETTE.hairTop, PALETTE.hairMid);
  topCrownMain.position.set(0, headH + (isYuki ? 0.088 : 0.086), -0.016);
  hairGroup.add(topCrownMain);

  // Crisp flat-stepped top cap (classic stepped Blockbench bob crown matching REF FRONT/SIDE/BACK!)
  const topCrownPeak = makeHairSlab(isYuki ? 0.242 : 0.196, isYuki ? 0.022 : 0.026, isYuki ? 0.214 : 0.164, PALETTE.hairTop, PALETTE.hairTop);
  topCrownPeak.position.set(0, headH + 0.109, -0.016);
  hairGroup.add(topCrownPeak);

  const crownNotchL = makeHairSlab(0.084, 0.044, 0.166, PALETTE.hairTop, PALETTE.hairMid);
  crownNotchL.position.set(-0.128, headH + 0.076, 0.008);
  hairGroup.add(crownNotchL);
  const crownNotchR = makeHairSlab(0.080, 0.044, 0.158, PALETTE.hairTop, PALETTE.hairMid);
  crownNotchR.position.set(0.130, headH + 0.074, -0.032);
  hairGroup.add(crownNotchR);

  for (const side of [-1, 1] as const) {
    const stepEdge = makeHairSlab(0.052, 0.072, 0.240, PALETTE.hairTop, PALETTE.hairMid);
    stepEdge.position.set(side * (isYuki ? 0.162 : 0.156), headH + 0.034, -0.024);
    stepEdge.rotation.z = side * 0.04;
    hairGroup.add(stepEdge);
  }
  const backCrownStep = makeHairSlab(isYuki ? 0.304 : 0.278, 0.070, 0.086, PALETTE.hairTop, PALETTE.hairMid);
  backCrownStep.position.set(0, headH + 0.042, -headD / 2 - 0.048);
  hairGroup.add(backCrownStep);

  // Keep crisp pure stepped crown on Yuki (tracing board reference has no floating gloss bars)
  if (isSora || isHana || isLuna) {
    const hairGlossMat = blockMat(PALETTE.hairTop, 0.44);
    for (const [gx, gz, gw, ry] of [
      [-0.084, 0.102, 0.072, -0.22],
      [ 0.000, 0.118, 0.088,  0.00],
      [ 0.084, 0.102, 0.072,  0.22],
    ] as [number, number, number, number][]) {
      const glossSeg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(gw, 0.012, 0.018)), hairGlossMat);
      glossSeg.position.set(gx, headH + 0.064, gz);
      glossSeg.rotation.set(0.28, ry, 0);
      hairGroup.add(glossSeg);
    }
    for (const side of [-1, 1] as const) {
      const sideGlint = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.016, 0.010, 0.072)),
        hairGlossMat
      );
      sideGlint.position.set(side * 0.146, headH + 0.036, 0.018);
      sideGlint.rotation.set(0.14, side * 0.24, -side * 0.28);
      hairGroup.add(sideGlint);
    }
  }

  // FRONT BANGS: Yuki keeps chunky eye-grazing center spike + longer cheek framing fringe!
  const bangs: [number, number, number, number, number, number, number, number, boolean][] = isSora
    ? [
        [-0.130, headH + 0.056, headD / 2 + 0.012, 0.062, 0.156, 0.048,  0.04, -0.02, false],
        [-0.082, headH + 0.064, headD / 2 + 0.018, 0.052, 0.136, 0.042,  0.03, -0.03, true],
        [-0.046, headH + 0.068, headD / 2 + 0.026, 0.054, 0.146, 0.046,  0.05, -0.03, false],
        [-0.018, headH + 0.068, headD / 2 + 0.022, 0.034, 0.118, 0.038,  0.09, -0.03, true],
        [ 0.002, headH + 0.068, headD / 2 + 0.024, 0.028, 0.104, 0.036, -0.04, -0.03, false],
        [ 0.024, headH + 0.068, headD / 2 + 0.022, 0.034, 0.120, 0.038, -0.09, -0.03, true],
        [ 0.054, headH + 0.068, headD / 2 + 0.026, 0.054, 0.144, 0.046, -0.05, -0.03, false],
        [ 0.092, headH + 0.064, headD / 2 + 0.018, 0.052, 0.138, 0.042, -0.03, -0.03, true],
        [ 0.134, headH + 0.056, headD / 2 + 0.012, 0.062, 0.158, 0.048, -0.04, -0.02, false],
      ]
    : isLuna
      ? [
          // Asymmetric side-swept graceful twilight fringe
          [-0.132, headH + 0.056, headD / 2 + 0.014, 0.066, 0.184, 0.050,  0.06, -0.02, false],
          [-0.082, headH + 0.064, headD / 2 + 0.022, 0.058, 0.168, 0.046,  0.10, -0.03, true],
          [-0.040, headH + 0.068, headD / 2 + 0.028, 0.056, 0.158, 0.046,  0.14, -0.03, false],
          [-0.002, headH + 0.068, headD / 2 + 0.026, 0.044, 0.146, 0.042,  0.11, -0.03, true],
          [ 0.034, headH + 0.068, headD / 2 + 0.022, 0.044, 0.128, 0.040,  0.06, -0.03, false],
          [ 0.072, headH + 0.066, headD / 2 + 0.018, 0.048, 0.124, 0.040, -0.02, -0.03, true],
          [ 0.112, headH + 0.062, headD / 2 + 0.016, 0.054, 0.142, 0.044, -0.05, -0.02, false],
          [ 0.142, headH + 0.054, headD / 2 + 0.012, 0.056, 0.162, 0.046, -0.05, -0.02, true],
        ]
      : isHana
        ? [
            // Airy playful light fringe showing off warm honey-amber eyes
            [-0.132, headH + 0.056, headD / 2 + 0.012, 0.060, 0.142, 0.046,  0.05, -0.02, false],
            [-0.086, headH + 0.064, headD / 2 + 0.018, 0.048, 0.122, 0.040,  0.02, -0.03, true],
            [-0.046, headH + 0.068, headD / 2 + 0.025, 0.048, 0.128, 0.044,  0.01, -0.03, false],
            [-0.008, headH + 0.068, headD / 2 + 0.024, 0.036, 0.118, 0.040, -0.02, -0.03, true],
            [ 0.026, headH + 0.068, headD / 2 + 0.025, 0.044, 0.124, 0.042, -0.03, -0.03, false],
            [ 0.068, headH + 0.066, headD / 2 + 0.020, 0.048, 0.120, 0.042, -0.04, -0.03, true],
            [ 0.110, headH + 0.060, headD / 2 + 0.014, 0.054, 0.136, 0.046, -0.05, -0.02, false],
            [ 0.140, headH + 0.054, headD / 2 + 0.012, 0.054, 0.144, 0.046, -0.06, -0.02, true],
          ]
        : [
            // [x, yTop, z, w, len, d, rz, tiltX, isRecessed] — calibrated layered contrast + flat-horizontal lash framing 1:1!
            [-0.142, headH + 0.062, headD / 2 + 0.012, 0.068, 0.214, 0.056,  0.02, -0.02, false],
            [-0.094, headH + 0.072, headD / 2 + 0.016, 0.056, 0.148, 0.044,  0.00, -0.03, true],
            [-0.052, headH + 0.078, headD / 2 + 0.034, 0.056, 0.150, 0.050,  0.00, -0.03, false],
            [-0.022, headH + 0.078, headD / 2 + 0.016, 0.036, 0.142, 0.040,  0.00, -0.03, true],
            [ 0.002, headH + 0.078, headD / 2 + 0.040, 0.044, 0.198, 0.050,  0.00, -0.03, false], // signature center lock dipping cleanly between eyes!
            [ 0.028, headH + 0.078, headD / 2 + 0.016, 0.036, 0.142, 0.040,  0.00, -0.03, true],
            [ 0.060, headH + 0.078, headD / 2 + 0.034, 0.056, 0.150, 0.050,  0.00, -0.03, false],
            [ 0.100, headH + 0.072, headD / 2 + 0.016, 0.056, 0.148, 0.044,  0.00, -0.03, true],
            [ 0.146, headH + 0.062, headD / 2 + 0.012, 0.068, 0.216, 0.056, -0.02, -0.02, false],
          ];
  bangs.forEach(([x, yTop, z, w, len, d, rz, tiltX, isRecessed], i) => {
    const g = new THREE.Group();
    g.position.set(x, yTop, z);
    g.rotation.set(tiltX, 0, rz);
    const slab = makeHairSlab(
      w,
      len,
      d,
      isRecessed ? PALETTE.hairMid : PALETTE.hairTop,
      isRecessed ? PALETTE.hairShade : PALETTE.hairMid,
      isRecessed
    );
    slab.position.set(0, -len * 0.5, 0);
    g.add(slab);
    registerStrand(g, 'front', Math.sign(x), i * 0.65, 138, 15);
  });

  if (isSora) {
    // Twin crossed sky-blue & silver hairpins clipped neatly on Sora's left temple bangs!
    const pinGroup = new THREE.Group();
    pinGroup.name = 'sora_hairpins';
    pinGroup.position.set(0.092, headH + 0.002, headD / 2 + 0.037);
    pinGroup.rotation.set(-0.08, -0.20, -0.06);
    const pinSkyMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7cb8ff, roughness: 0.30, metalness: 0.35 }));
    const pinSilverMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6edf9, roughness: 0.24, metalness: 0.65 }));
    const p1 = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.062, 0.009, 0.008, 0.002, 1)), pinSkyMat);
    p1.rotation.z = 0.24;
    const p2 = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.056, 0.008, 0.008, 0.002, 1)), pinSilverMat);
    p2.position.set(0.003, -0.010, 0.003);
    p2.rotation.z = -0.18;
    pinGroup.add(p1, p2);
    hairGroup.add(pinGroup);
  }

  if (isHana) {
    // Tiny sakura blossom hairpin on Hana's right temple!
    const flowerPin = new THREE.Group();
    flowerPin.name = 'hana_hairpin';
    flowerPin.position.set(-0.104, headH + 0.008, headD / 2 + 0.038);
    flowerPin.rotation.set(-0.10, 0.28, 0.14);
    const petalMat = blockMat(0xffc9d6, 0.38);
    const centerMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffe07d, roughness: 0.30, emissive: 0x4d3408, emissiveIntensity: 0.2 }));
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.022, 0.016, 0.009, 0.003, 1)), petalMat);
      petal.position.set(Math.cos(ang) * 0.018, Math.sin(ang) * 0.018, 0);
      petal.rotation.z = ang;
      flowerPin.add(petal);
    }
    const core = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.009, 0)), centerMat);
    core.position.z = 0.005;
    flowerPin.add(core);
    hairGroup.add(flowerPin);

    // Signature playful twin side hair-bow ribbons anchored behind Hana's temples!
    const bowRose = blockMat(0xb84664, 0.48);
    const bowCoral = blockMat(0xea8da0, 0.44);
    for (const side of [-1, 1] as const) {
      const sideBow = new THREE.Group();
      sideBow.name = side > 0 ? 'hana_twin_bow_l' : 'hana_twin_bow_r';
      sideBow.position.set(side * (headW / 2 + 0.056), headH + 0.016, -0.024);
      sideBow.rotation.set(0.06, side * 0.85, -side * 0.14);
      sideBow.add(new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.024, 0.022, 0.018, 0.005, 1)), bowCoral));
      for (const sd of [-1, 1] as const) {
        const lp = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.058, 0.032, 0.016, 0.006, 1)), bowRose);
        lp.position.set(sd * 0.034, 0.004, -0.002);
        lp.rotation.z = sd * 0.18;
        sideBow.add(lp);
      }
      const tailG = new THREE.Group();
      tailG.position.set(0, -0.012, -0.008);
      for (const sd of [-1, 1] as const) {
        const tl = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.018, 0.155, 0.008, 0.002, 1)), bowRose);
        tl.position.set(sd * 0.014, -0.076, 0);
        tl.rotation.z = sd * 0.22;
        tailG.add(tl);
      }
      sideBow.add(tailG);
      hairStrands.push({
        group: tailG,
        baseRx: tailG.rotation.x,
        baseRy: 0,
        baseRz: 0,
        sideSign: side,
        zone: 'side',
        phaseOffset: side * 0.8 + 0.4,
        stiffness: 76,
        damping: 9.0,
      });
      hairGroup.add(sideBow);
    }
  }

  if (isLuna) {
    // Silver crescent-moon hairpin gleaming on Luna's swept left temple!
    const moonPin = new THREE.Group();
    moonPin.name = 'luna_crescent_pin';
    moonPin.position.set(0.098, headH + 0.006, headD / 2 + 0.042);
    moonPin.rotation.set(-0.08, -0.24, 0.28);
    const silverMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe8e2fa,
        emissive: 0x3b2c61,
        emissiveIntensity: 0.28,
        roughness: 0.18,
        metalness: 0.78,
      })
    );
    // Crescent constructed from 5 tapered beveled arc segments
    for (let k = -2; k <= 2; k++) {
      const ang = k * 0.52;
      const seg = new THREE.Mesh(
        trackGeo(buildBeveledBoxGeo(0.013 - Math.abs(k) * 0.002, 0.018 - Math.abs(k) * 0.003, 0.009, 0.002, 1)),
        silverMat
      );
      seg.position.set(Math.sin(ang) * 0.022 - 0.012, Math.cos(ang) * 0.022 - 0.012, 0);
      seg.rotation.z = -ang;
      moonPin.add(seg);
    }
    const starDot = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.0065, 0)), silverMat);
    starDot.position.set(0.006, 0.006, 0.003);
    moonPin.add(starDot);
    hairGroup.add(moonPin);
  }

  // Outer stepped framing cheek locks (clean vertical jaw-framing locks — eliminates diagonal BACK side wings!)
  const yukiSideTuck = isYuki ? 0.002 : 0;
  for (const side of [-1, 1] as const) {
    const outerUpper = makeHairSlab(isYuki ? 0.062 : 0.052, isYuki ? 0.224 : 0.212, isYuki ? 0.068 : 0.055, PALETTE.hairTop, PALETTE.hairMid);
    outerUpper.position.set(side * (0.168 - yukiSideTuck), headH - (isYuki ? 0.034 : 0.046), headD / 2 - (isYuki ? 0.036 : 0.050));
    outerUpper.rotation.z = side * (isYuki ? 0.026 : 0.08);
    hairGroup.add(outerUpper);

    const dropLen = isLongHair ? 0.246 : isHana ? 0.128 : 0.096;
    const lowerDrop = makeHairSlab(isYuki ? 0.054 : 0.045, dropLen, isYuki ? 0.060 : 0.051, PALETTE.hairMid, PALETTE.hairShade, true);
    lowerDrop.position.set(side * (0.170 - yukiSideTuck), headH - (isLongHair ? 0.236 : isYuki ? 0.162 : 0.164), headD / 2 - (isYuki ? 0.042 : 0.054));
    lowerDrop.rotation.z = side * (isLongHair ? 0.03 : isYuki ? 0.030 : 0.04);
    hairGroup.add(lowerDrop);
    if (isYuki) {
      // Compact chunky stepped cheek tip matching REF FRONT (no wing sticking out behind shoulders in BACK!)
      const flareTip = makeHairSlab(0.048, 0.058, 0.054, PALETTE.hairTop, PALETTE.hairMid);
      flareTip.position.set(side * 0.174, headH - 0.182, headD / 2 - 0.048);
      flareTip.rotation.z = side * 0.034;
      hairGroup.add(flareTip);
    }
    if (isLongHair) {
      const tip = makeHairSlab(0.038, isLuna ? 0.150 : 0.120, 0.044, PALETTE.hairShade, PALETTE.hairDeep, true);
      tip.position.set(side * 0.156, headH - (isLuna ? 0.418 : 0.402), headD / 2 - 0.050);
      tip.rotation.z = -side * 0.09;
      hairGroup.add(tip);
    }
  }

  // Deep volumetric SIDE voxel hair (forward cheek coverage + crisp stepped layered tips!)
  for (const side of [-1, 1] as const) {
    const sideLocks: [number, number, number, number, number, number, number, number, number][] = [
      [ isYuki ? 0.088 : 0.066, headH + 0.058, 0.022 - yukiSideTuck, 0.054, isLongHair ? 0.300 : isHana ? 0.264 : 0.280, isYuki ? 0.066 : 0.056, side * 0.018, 0.00, 0],
      [ isYuki ? 0.036 : 0.016, headH + 0.064, 0.016 - yukiSideTuck, 0.052, isLongHair ? 0.340 : isHana ? 0.254 : 0.252, isYuki ? 0.070 : 0.062, side * 0.022, 0.01, 1],
      [-0.022, headH + 0.068, 0.028 - yukiSideTuck, 0.060, isLongHair ? 0.460 : isHana ? 0.312 : 0.316, isYuki ? 0.076 : 0.072, side * (isHana ? 0.058 : 0.032), 0.02, 0],
      [-0.078, headH + 0.064, 0.014 - yukiSideTuck, 0.054, isLongHair ? 0.430 : isHana ? 0.270 : 0.274, isYuki ? 0.072 : 0.066, side * 0.028, 0.03, 1],
      [-0.124, headH + 0.054, 0.024 - yukiSideTuck, 0.058, isLongHair ? 0.560 : isHana ? 0.316 : 0.296, isYuki ? 0.076 : 0.074, side * 0.030, 0.03, 0],
      [-0.150, headH + 0.042, 0.014 - yukiSideTuck, 0.054, isLongHair ? 0.520 : isHana ? 0.282 : 0.254, isYuki ? 0.068 : 0.068, side * 0.024, 0.03, 1],
    ];
    sideLocks.forEach(([lz, yTop, xOff, w, len, d, flareRz, tiltBackRx, layerKind], idx) => {
      const isRec = layerKind === 1;
      const g = new THREE.Group();
      g.position.set(side * (headW / 2 + xOff), yTop, lz);
      g.rotation.set(tiltBackRx, 0, flareRz);
      const upperLen = isLongHair && len > 0.36 ? len * 0.56 : len;
      const main = makeHairSlab(
        w,
        upperLen,
        d,
        isRec ? PALETTE.hairMid : PALETTE.hairTop,
        isRec ? PALETTE.hairDeep : PALETTE.hairShade,
        isRec
      );
      main.position.set(0, -upperLen * 0.5, 0);
      g.add(main);

      if (isLongHair && len > 0.36) {
        const tailLen = len - upperLen + 0.028;
        const lower = makeHairSlab(w * 0.94, tailLen, d * 0.92, PALETTE.hairShade, PALETTE.hairDeep, isRec);
        lower.position.set(0, -upperLen - tailLen * 0.5 + 0.014, -0.005);
        lower.rotation.x = 0.04;
        g.add(lower);
      } else if (isYuki) {
        // Stepped crisp voxel tip layer matching reference SIDE/FRONT jagged bob ends!
        const stepH = upperLen * (idx % 2 === 0 ? 0.44 : 0.36);
        const tipBlock = makeHairSlab(w * 0.80, stepH, d * 0.82, isRec ? PALETTE.hairShade : PALETTE.hairMid, PALETTE.hairDeep, isRec);
        tipBlock.position.set(side * 0.012, -upperLen + stepH * 0.24, idx % 2 === 0 ? -0.008 : 0.004);
        g.add(tipBlock);
      } else if (!isRec && idx !== 2) {
        const toothLen = len * (idx === 0 ? 0.62 : 0.72);
        const tooth = makeHairSlab(w * 0.70, toothLen, d * 0.80, PALETTE.hairTop, PALETTE.hairMid);
        tooth.position.set(side * 0.013, -toothLen * 0.5 - 0.012, -0.008);
        g.add(tooth);
      }
      registerStrand(g, 'side', side, idx * 0.75 + (side > 0 ? 0.35 : 0), isLongHair ? 82 : 94, 11.0);
    });
  }

  // Deep staggered BACK hair (symmetrical tapered-edge stepped voxel bob curtain matching REF BACK!)
  const backLenMul = isLuna ? 1.12 : isSora || isHana ? 1.0 : 0.98;
  const backOuter: [number, number, number, number, number, number, number, boolean][] = [
    [-0.164, headH + 0.046, (isLongHair ? 0.560 : 0.246) * backLenMul, isYuki ? 0.056 : 0.070, isYuki ? -0.054 : -0.040, isLongHair ? 0.11 : 0.026, -0.016, false],
    [-0.124, headH + 0.056, (isLongHair ? 0.590 : 0.272) * backLenMul, isYuki ? 0.058 : 0.064, isYuki ? -0.036 : -0.036, isLongHair ? 0.10 : 0.024, -0.010, true],
    [-0.084, headH + 0.064, (isLongHair ? 0.660 : 0.304) * backLenMul, isYuki ? 0.058 : 0.072, isYuki ? -0.058 : -0.052, isLongHair ? 0.115 : 0.034, -0.006, false],
    [-0.042, headH + 0.068, (isLongHair ? 0.620 : 0.286) * backLenMul, isYuki ? 0.056 : 0.064, isYuki ? -0.038 : -0.040, isLongHair ? 0.105 : 0.028, -0.003, true],
    [ 0.000, headH + 0.070, (isLongHair ? 0.700 : 0.318) * backLenMul, isYuki ? 0.060 : 0.074, isYuki ? -0.060 : -0.054, isLongHair ? 0.12 : 0.036,  0.000, false],
    [ 0.042, headH + 0.068, (isLongHair ? 0.625 : 0.286) * backLenMul, isYuki ? 0.056 : 0.064, isYuki ? -0.038 : -0.040, isLongHair ? 0.105 : 0.028,  0.003, true],
    [ 0.084, headH + 0.064, (isLongHair ? 0.655 : 0.304) * backLenMul, isYuki ? 0.058 : 0.072, isYuki ? -0.058 : -0.051, isLongHair ? 0.115 : 0.034,  0.006, false],
    [ 0.124, headH + 0.056, (isLongHair ? 0.595 : 0.272) * backLenMul, isYuki ? 0.058 : 0.064, isYuki ? -0.036 : -0.036, isLongHair ? 0.10 : 0.024,  0.010, true],
    [ 0.164, headH + 0.046, (isLongHair ? 0.562 : 0.246) * backLenMul, isYuki ? 0.056 : 0.070, isYuki ? -0.054 : -0.040, isLongHair ? 0.11 : 0.026,  0.016, false],
  ];
  backOuter.forEach(([x, yTop, len, w, zOff, flareRx, rz, isRec], i) => {
    const g = new THREE.Group();
    const archZ = -headD / 2 + zOff + x * x * 0.90;
    g.position.set(x, yTop, archZ);
    g.rotation.set(flareRx, 0, rz);

    if (isLongHair) {
      // Three-tier articulated waist-length cascade with smooth overlapping joints
      const l1 = len * 0.40;
      const l2 = len * 0.34;
      const l3 = len * 0.28;
      const topSlab = makeHairSlab(w, l1 + 0.014, 0.062, PALETTE.hairTop, PALETTE.hairMid, isRec);
      topSlab.position.set(0, -l1 * 0.5, 0);
      g.add(topSlab);

      const midG = new THREE.Group();
      midG.position.set(0, -l1 + 0.022, -0.002);
      midG.rotation.x = 0.03;
      const midSlab = makeHairSlab(w * 0.98, l2 + 0.012, 0.056, PALETTE.hairMid, PALETTE.hairShade, isRec);
      midSlab.position.set(0, -l2 * 0.5, 0);
      midG.add(midSlab);

      const tipSlab = makeHairSlab(w * 0.88, l3, 0.046, PALETTE.hairShade, PALETTE.hairDeep, isRec);
      tipSlab.position.set(0, -l2 - l3 * 0.5 + 0.018, -0.004);
      tipSlab.rotation.x = 0.04;
      midG.add(tipSlab);

      g.add(midG);
      hairStrands.push({
        group: midG,
        baseRx: midG.rotation.x,
        baseRy: 0,
        baseRz: 0,
        sideSign: Math.sign(x),
        zone: 'back',
        phaseOffset: i * 0.65 + 1.1,
        stiffness: 64,
        damping: 9.0,
      });
    } else if (isYuki) {
      // Non-coplanar stepped Minecraft-anime bob column with crisp Z-offset tiers (zero z-fighting or dark stripes!)
      const upperL = len * 0.72;
      const lowerL = len * 0.36;
      const topSlab = makeHairSlab(w, upperL, isRec ? 0.058 : 0.068, isRec ? PALETTE.hairMid : PALETTE.hairTop, isRec ? PALETTE.hairShade : PALETTE.hairMid, isRec);
      topSlab.position.set(0, -upperL * 0.5, 0);
      g.add(topSlab);
      const botSlab = makeHairSlab(w * 0.88, lowerL, isRec ? 0.050 : 0.056, isRec ? PALETTE.hairShade : PALETTE.hairMid, isRec ? PALETTE.hairDeep : PALETTE.hairShade, isRec);
      botSlab.position.set(0, -len + lowerL * 0.5, isRec ? 0.008 : -0.006);
      g.add(botSlab);
      if (!isRec && i % 2 === 0) {
        const capStep = makeHairSlab(w * 0.90, len * 0.44, 0.030, PALETTE.hairTop, PALETTE.hairMid);
        capStep.position.set(0, -len * 0.22 - 0.010, -0.022);
        g.add(capStep);
      }
    } else {
      const slab = makeHairSlab(
        w,
        len,
        0.062,
        isRec ? PALETTE.hairMid : PALETTE.hairTop,
        isRec ? PALETTE.hairDeep : PALETTE.hairShade,
        isRec
      );
      slab.position.set(0, -len * 0.5, 0);
      g.add(slab);

      if (!isRec && i % 2 === 0) {
        const topTabLen = len * 0.56;
        const tab = makeHairSlab(w * 0.90, topTabLen, 0.034, PALETTE.hairTop, PALETTE.hairMid);
        tab.position.set(0, -topTabLen * 0.5 - 0.016, -0.018);
        g.add(tab);
      }
    }
    registerStrand(g, 'back', Math.sign(x), i * 0.55, isLongHair ? 74 : 82, 10.0);
  });

  if (isSora) {
    // Elegant half-up twilight-navy satin hair ribbon bow anchored flush against the back hair curtain!
    const backBow = new THREE.Group();
    backBow.name = 'sora_back_hair_bow';
    backBow.position.set(0, headH + 0.018, -headD / 2 - 0.082);
    backBow.rotation.x = 0.10;
    const bowNavy = blockMat(0x1f2d52, 0.48);
    const bowLight = blockMat(0x374c80, 0.44);
    const bKnot = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.034, 0.028, 0.024, 0.007, 1)), bowLight);
    backBow.add(bKnot);
    for (const side of [-1, 1] as const) {
      const bLoop = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.092, 0.042, 0.022, 0.008, 2)), bowNavy);
      bLoop.position.set(side * 0.054, 0.005, 0.003);
      bLoop.rotation.set(0, -side * 0.20, side * 0.16);
      backBow.add(bLoop);
      // Long trailing flowing ribbon tail swinging cleanly behind Sora's long hair!
      const tailG = new THREE.Group();
      tailG.position.set(side * 0.022, -0.014, -0.010);
      tailG.rotation.set(0.12, 0, side * 0.14);
      const tUpper = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.026, 0.185, 0.010, 0.003, 1)), bowNavy);
      tUpper.position.set(0, -0.092, 0);
      tailG.add(tUpper);
      const tTip = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.022, 0.135, 0.008, 0.003, 1)), bowLight);
      tTip.position.set(side * 0.005, -0.242, -0.004);
      tTip.rotation.set(0.05, 0, side * 0.06);
      tailG.add(tTip);
      backBow.add(tailG);
      hairStrands.push({
        group: tailG,
        baseRx: tailG.rotation.x,
        baseRy: 0,
        baseRz: tailG.rotation.z,
        sideSign: side,
        zone: 'back',
        phaseOffset: side * 0.9 + 0.5,
        stiffness: 62,
        damping: 8.5,
      });
    }
    hairGroup.add(backBow);
  }

  const napeBack = makeHairSlab(isYuki ? 0.264 : 0.292, isYuki ? 0.198 : 0.218, isYuki ? 0.072 : 0.092, PALETTE.hairMid, PALETTE.hairShade, true);
  napeBack.position.set(0, headH * 0.36, -headD / 2 + (isYuki ? 0.022 : -0.008));
  hairGroup.add(napeBack);

  // === 6 & 7. SEPARATED BARE ARMS & DETACHABLE LONG SLEEVES ===
  // Calibrated to SIDE reference: chunky boxy blouse sleeves centered at z ≈ -0.014 m (depth 0.106–0.118 m)
  function buildArm(side: -1 | 1) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.136, 0.256, -0.020);
    spine.add(shoulder);

    const upperArm = new THREE.Group();
    upperArm.position.set(side * 0.028, -0.006, 0);
    shoulder.add(upperArm);

    // Couple shoulder cap + rounded hinge ball directly to upperArm so shoulders ALWAYS rotate seamlessly with arms!
    const sleeveCapGroup = new THREE.Group();
    sleeveCapGroup.name = side > 0 ? 'sleeve_cap_l' : 'sleeve_cap_r';
    upperArm.add(sleeveCapGroup);

    const shoulderBallGeo = trackGeo(new THREE.SphereGeometry(0.050, 10, 8));
    const shoulderBall = new THREE.Mesh(shoulderBallGeo, blockMat(PALETTE.shirtLit, 0.85));
    shoulderBall.scale.set(0.98, 0.96, 1.0);
    shoulderBall.position.set(0, 0.006, -0.001);
    sleeveCapGroup.add(shoulderBall);

    const shCap = makeShadedBox(0.104, 0.066, 0.106, PALETTE.shirtLit, PALETTE.shirt, 0.12, 0.18);
    shCap.position.set(0, 0.014, -0.001);
    sleeveCapGroup.add(shCap);
    registerPart('sleeves', sleeveCapGroup, side * 0.22, 0.05, 0.04);

    // Smooth sculpted bare upper arm with rounded shoulder cap overlap (no seams when raised!)
    const bareUpperGroup = new THREE.Group();
    bareUpperGroup.name = side > 0 ? 'bare_upper_arm_l' : 'bare_upper_arm_r';
    upperArm.add(bareUpperGroup);
    const bareUpperGeo = trackGeo(
      buildFacetedLoft(
        [
          { y: -0.232, rx: 0.033, rzFront: 0.034, rzBack: 0.035, cz: -0.003 },
          { y: -0.194, rx: 0.036, rzFront: 0.036, rzBack: 0.037, cz: 0 },
          { y: -0.080, rx: 0.038, rzFront: 0.039, rzBack: 0.039, cz: 0 },
          { y: -0.012, rx: 0.041, rzFront: 0.041, rzBack: 0.041, cz: 0 },
          { y:  0.026, rx: 0.035, rzFront: 0.035, rzBack: 0.035, cx: -side * 0.012 },
        ],
        {
          segments: 12,
          subdivisions: 1,
          roundness: 2.35,
          phaseOffset: Math.PI / 12,
          colorFn: (v, _y, angle) =>
            skinLitCol
              .clone()
              .lerp(
                skinShadeCol,
                THREE.MathUtils.clamp((1 - v) * 0.14 + Math.abs(Math.cos(angle)) * 0.12 + Math.max(0, -Math.sin(angle)) * 0.20, 0, 0.50)
              ),
        }
      )
    );
    const bareUpperMesh = new THREE.Mesh(bareUpperGeo, facetVMat(0.82));
    bareUpperGroup.add(bareUpperMesh);
    registerPart('arms', bareUpperGroup, side * 0.16, 0, -0.04);

    // Detachable upper blouse sleeve extended cleanly to elbow pivot (zero bent-arm crack!)
    const sleeveUpperGroup = new THREE.Group();
    sleeveUpperGroup.name = side > 0 ? 'sleeve_upper_l' : 'sleeve_upper_r';
    upperArm.add(sleeveUpperGroup);
    const uMesh = makeShadedBox(0.100, 0.222, 0.102, PALETTE.shirtLit, PALETTE.shirt, 0.12, 0.20);
    uMesh.position.set(0, -0.109, -0.001);
    sleeveUpperGroup.add(uMesh);
    const uSeam = makeShadedBox(0.102, 0.014, 0.104, PALETTE.shirt, PALETTE.shirtShade, 0.16, 0.24);
    uSeam.position.set(0, -0.194, -0.002);
    sleeveUpperGroup.add(uSeam);
    registerPart('sleeves', sleeveUpperGroup, side * 0.34, 0, 0.08);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.214, -0.004);
    upperArm.add(forearm);

    // Smooth sculpted bare forearm + rounded elbow hinge sphere centered right at (0, 0, 0)
    const bareForeGroup = new THREE.Group();
    bareForeGroup.name = side > 0 ? 'bare_forearm_l' : 'bare_forearm_r';
    forearm.add(bareForeGroup);
    const bareElbowGeo = trackGeo(new THREE.SphereGeometry(0.0345, 10, 8));
    const bareElbow = new THREE.Mesh(bareElbowGeo, blockMat(PALETTE.skin, 0.85));
    bareElbow.scale.set(0.98, 1.04, 1.02);
    bareElbow.position.set(0, 0, 0);
    bareForeGroup.add(bareElbow);
    const bareForeGeo = trackGeo(
      buildFacetedLoft(
        [
          { y: -0.252, rx: 0.030, rzFront: 0.029, rzBack: 0.030 },
          { y: -0.212, rx: 0.029, rzFront: 0.028, rzBack: 0.029 },
          { y: -0.130, rx: 0.033, rzFront: 0.033, rzBack: 0.034 },
          { y: -0.030, rx: 0.035, rzFront: 0.035, rzBack: 0.036 },
          { y:  0.024, rx: 0.032, rzFront: 0.033, rzBack: 0.034 },
        ],
        {
          segments: 12,
          subdivisions: 1,
          roundness: 2.35,
          phaseOffset: Math.PI / 12,
          colorFn: (v, _y, angle) =>
            skinLitCol
              .clone()
              .lerp(
                skinShadeCol,
                THREE.MathUtils.clamp((1 - v) * 0.12 + Math.abs(Math.cos(angle)) * 0.12 + Math.max(0, -Math.sin(angle)) * 0.20, 0, 0.50)
              ),
        }
      )
    );
    const bareForeMesh = new THREE.Mesh(bareForeGeo, facetVMat(0.82));
    bareForeGroup.add(bareForeMesh);
    registerPart('arms', bareForeGroup, side * 0.16, -0.04, -0.04);

    // Detachable lower blouse sleeve with solid elbow joint core (gap-free up to -145 deg!)
    const sleeveForeGroup = new THREE.Group();
    sleeveForeGroup.name = side > 0 ? 'sleeve_fore_l' : 'sleeve_fore_r';
    forearm.add(sleeveForeGroup);

    const elbowJointGeo = trackGeo(new THREE.SphereGeometry(0.048, 10, 8));
    const elbowJoint = new THREE.Mesh(elbowJointGeo, blockMat(PALETTE.shirtLit, 0.85));
    elbowJoint.scale.set(0.95, 1.0, 0.98);
    elbowJoint.position.set(0, 0, 0);
    sleeveForeGroup.add(elbowJoint);

    const elbowFold = makeShadedBox(0.104, 0.048, 0.106, PALETTE.shirtLit, PALETTE.shirt, 0.14, 0.22);
    elbowFold.position.set(0, 0.002, 0);
    sleeveForeGroup.add(elbowFold);

    const fMesh = makeShadedBox(0.096, 0.160, 0.098, PALETTE.shirtLit, PALETTE.shirt, 0.12, 0.20);
    fMesh.position.set(0, -0.082, 0);
    sleeveForeGroup.add(fMesh);

    const wristFold = makeShadedBox(0.098, 0.032, 0.100, PALETTE.shirt, PALETTE.shirtShade, 0.14, 0.22);
    wristFold.position.set(0, -0.174, 0);
    sleeveForeGroup.add(wristFold);

    const cuff = makeShadedBox(0.102, 0.054, 0.104, PALETTE.shirtLit, PALETTE.shirt, 0.14, 0.22);
    cuff.position.set(0, -0.214, 0);
    sleeveForeGroup.add(cuff);
    if (isSora || isHana || isLuna) {
      const cuffCol = isHana ? 0x9e3b56 : isLuna ? 0xb5a2e0 : 0x212f54;
      const trimMat = blockMat(cuffCol, 0.62);
      const stripeA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.105, 0.007, 0.107)), trimMat);
      stripeA.position.set(0, -0.202, 0);
      sleeveForeGroup.add(stripeA);
      const stripeB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.105, 0.007, 0.107)), trimMat);
      stripeB.position.set(0, -0.220, 0);
      sleeveForeGroup.add(stripeB);
    }
    registerPart('sleeves', sleeveForeGroup, side * 0.34, -0.04, 0.08);

    // Alternate garment sleeves (smooth knit/fleece cylinders for sweater, hoodie, crop short sleeve, cardigan)
    const addAltSleeve = (key: AltGarmentKey, parent: THREE.Object3D, suffix: string, rx: number, len: number, cy: number, yOff = 0, cuffed = false) => {
      const grp = new THREE.Group();
      grp.name = `alt_${key}_${suffix}_${side > 0 ? 'l' : 'r'}`;
      const geo = trackGeo(
        buildFacetedLoft(
          [
            { y: cy - len * 0.5, rx: rx * (cuffed ? 0.90 : 0.96), rzFront: rx * (cuffed ? 0.90 : 0.96), rzBack: rx * (cuffed ? 0.90 : 0.96) },
            { y: cy, rx, rzFront: rx, rzBack: rx },
            { y: cy + len * 0.5, rx: rx * 1.02, rzFront: rx * 1.02, rzBack: rx * 1.02 },
          ],
          {
            segments: 12,
            subdivisions: 1,
            roundness: 2.35,
            capTop: true,
            capBottom: true,
            colorFn: (v, _y, a) => shadeNeutral(cuffed && v < 0.18 ? 0.82 : 0.96, Math.max(0, -Math.sin(a)) * 0.12),
          }
        )
      );
      const m = new THREE.Mesh(geo, facetVMat(0.91));
      m.position.set(yOff, 0, 0);
      grp.add(m);
      if (suffix === 'fore') {
        const ej = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(rx * 0.96, 10, 8)), facetVMat(0.91));
        ej.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(ej.geometry.attributes.position.count * 3).fill(0.92), 3));
        grp.add(ej);
      }
      parent.add(grp);
      registerAlt(key, grp);
    };
    addAltSleeve('sweater', upperArm, 'cap', 0.056, 0.088, 0.002);
    addAltSleeve('sweater', upperArm, 'up', 0.052, 0.228, -0.106);
    addAltSleeve('sweater', forearm, 'fore', 0.049, 0.236, -0.114, 0, true);

    addAltSleeve('hoodie', upperArm, 'cap', 0.062, 0.092, 0.002);
    addAltSleeve('hoodie', upperArm, 'up', 0.058, 0.230, -0.106);
    addAltSleeve('hoodie', forearm, 'fore', 0.055, 0.238, -0.114, 0, true);

    addAltSleeve('crop', upperArm, 'cap', 0.051, 0.072, 0.002);
    addAltSleeve('crop', upperArm, 'up', 0.047, 0.112, -0.052);

    addAltSleeve('cardigan', upperArm, 'cap', 0.058, 0.090, 0.002);
    addAltSleeve('cardigan', upperArm, 'up', 0.054, 0.228, -0.106);
    addAltSleeve('cardigan', forearm, 'fore', 0.051, 0.236, -0.114, 0, true);

    addAltSleeve('blazer', upperArm, 'cap', 0.060, 0.092, 0.002);
    addAltSleeve('blazer', upperArm, 'up', 0.055, 0.230, -0.106);
    addAltSleeve('blazer', forearm, 'fore', 0.052, 0.238, -0.114, 0, true);

    // Hand (part of bare arms!) — crisp Minecraft-style voxel block hand (no separate fingers/nails)
    const hand = new THREE.Group();
    hand.position.set(0, -0.236, 0);
    forearm.add(hand);

    const handMeshGroup = new THREE.Group();
    handMeshGroup.name = side > 0 ? 'hand_bare_l' : 'hand_bare_r';
    hand.add(handMeshGroup);

    const palm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.062, 0.082, 0.056)),
      blockMat(PALETTE.skinLit, 0.84)
    );
    palm.position.set(0, -0.041, 0);
    handMeshGroup.add(palm);
    registerPart('arms', handMeshGroup, side * 0.16, -0.06, -0.04);

    return { shoulder, upperArm, forearm, hand };
  }

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  const swordAnchor = new THREE.Group();
  swordAnchor.position.set(0, -0.05, 0.03);
  swordAnchor.rotation.set(Math.PI * 0.44, 0, 0);
  rightArm.hand.add(swordAnchor);

  // === 8, 9, 10. SEPARATED BARE LEGS, THIGH-HIGH STOCKINGS & CHUNKY SNEAKERS ===
  const stockingParts: THREE.Object3D[] = [];

  // Thigh local y=0 => world y=0.875 m!
  // Exact SIDE reference scan:
  //   y=0.720 (local -0.155): [-0.112 .. +0.114] (center +0.001)
  //   y=0.680 (local -0.195): [-0.095 .. +0.107] (center +0.006)
  //   y=0.650 (local -0.225): [-0.093 .. +0.097]  <-- EXACT stocking cuff height!
  //   y=0.600 (local -0.275): [-0.088 .. +0.088]
  //   y=0.540 (local -0.335): [-0.083 .. +0.076]
  //   y=0.480 (local -0.395): [-0.078 .. +0.064] (knee center cz = -0.007!)
  const thighProfile: LoftRing[] = [
    { y: -0.412, rx: 0.062, rzFront: 0.067, rzBack: 0.067, cz: -0.007 },
    { y: -0.335, rx: 0.068, rzFront: 0.076, rzBack: 0.078, cz: -0.004 },
    { y: -0.275, rx: 0.079, rzFront: 0.084, rzBack: 0.084, cz:  0.000 },
    { y: -0.225, rx: 0.088, rzFront: 0.091, rzBack: 0.089, cz:  0.002 },
    { y: -0.195, rx: 0.093, rzFront: 0.097, rzBack: 0.094, cz:  0.005 },
    { y: -0.155, rx: 0.097, rzFront: 0.106, rzBack: 0.105, cz:  0.001 },
    { y: -0.090, rx: 0.088, rzFront: 0.094, rzBack: 0.096, cz:  0.000 },
    { y: -0.020, rx: 0.078, rzFront: 0.076, rzBack: 0.082, cz:  0.000 },
    { y:  0.032, rx: 0.062, rzFront: 0.058, rzBack: 0.064, cz:  0.000 },
  ];

  // Exact SIDE calf S-curve relative to shin pivot (shin.z = -0.007, shin.y = world 0.480 m!):
  //   y=0.480 (local  0.000): world [-0.078 .. +0.064] -> local [-0.071 .. +0.071] (cz=0)
  //   y=0.420 (local -0.060): world [-0.104 .. +0.050] -> local [-0.097 .. +0.057] (cz=-0.020)
  //   y=0.380 (local -0.100): world [-0.119 .. +0.040] -> local [-0.112 .. +0.047] (cz=-0.032)
  //   y=0.340 (local -0.140): world [-0.128 .. +0.036] -> local [-0.121 .. +0.043] (cz=-0.039) PEAK CALF!
  //   y=0.300 (local -0.180): world [-0.126 .. +0.028] -> local [-0.119 .. +0.035] (cz=-0.042)
  //   y=0.260 (local -0.220): world [-0.121 .. +0.024] -> local [-0.114 .. +0.031] (cz=-0.041)
  //   y=0.220 (local -0.260): world [-0.116 .. +0.017] -> local [-0.109 .. +0.024] (cz=-0.042)
  //   y=0.140 (local -0.340): ankle set back at world z = -0.050 (local cz = -0.043!)
  const shinProfile: LoftRing[] = [
    { y: -0.348, rx: 0.044, rzFront: 0.049, rzBack: 0.051, cz: -0.043 },
    { y: -0.260, rx: 0.048, rzFront: 0.056, rzBack: 0.058, cz: -0.042 },
    { y: -0.220, rx: 0.053, rzFront: 0.062, rzBack: 0.064, cz: -0.041 },
    { y: -0.180, rx: 0.058, rzFront: 0.068, rzBack: 0.070, cz: -0.042 },
    { y: -0.140, rx: 0.062, rzFront: 0.073, rzBack: 0.075, cz: -0.039 },
    { y: -0.100, rx: 0.060, rzFront: 0.070, rzBack: 0.072, cz: -0.032 },
    { y: -0.060, rx: 0.059, rzFront: 0.068, rzBack: 0.069, cz: -0.020 },
    { y:  0.014, rx: 0.058, rzFront: 0.064, rzBack: 0.064, cz:  0.000 },
  ];

  const offsetRings = (rings: LoftRing[], dr: number): LoftRing[] =>
    rings.map((r) => ({
      ...r,
      rx: r.rx + dr,
      rzFront: r.rzFront + dr,
      rzBack: r.rzBack + dr,
    }));

  const shadeBareSkin = (y: number, angle: number, isThigh: boolean) => {
    const c = skinLitCol.clone();
    const backShade = Math.max(0, -Math.sin(angle)) * 0.44;
    const sideShade = Math.pow(Math.abs(Math.cos(angle)), 1.9) * 0.24;
    const skirtAO = isThigh ? THREE.MathUtils.smoothstep(y, -0.140, -0.052) * 0.56 : 0;
    const kneeAO = !isThigh ? THREE.MathUtils.smoothstep(y, -0.08, 0.01) * 0.16 : 0;
    const ankleAO = !isThigh ? THREE.MathUtils.smoothstep(y, -0.28, -0.35) * 0.28 : 0;
    c.lerp(skinShadeCol, THREE.MathUtils.clamp(backShade + sideShade + skirtAO + kneeAO + ankleAO, 0, 0.86));
    return c;
  };

  function buildLeg(side: -1 | 1) {
    const thigh = new THREE.Group();
    thigh.position.set(side * 0.089, -0.11, 0);
    pelvis.add(thigh);

    // Bare leg thigh + knee group
    const bareThighGroup = new THREE.Group();
    bareThighGroup.name = side > 0 ? 'bare_thigh_group_l' : 'bare_thigh_group_r';
    thigh.add(bareThighGroup);

    // Smooth peach hip joint ball tucked cleanly inside pelvisSkinMesh (eliminates black wing flaps forever!)
    const hipBridge = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.064, 14, 10)),
      skinMat
    );
    hipBridge.position.set(-side * 0.012, 0.008, 0);
    bareThighGroup.add(hipBridge);

    const bareThighGeo = trackGeo(
      buildFacetedLoft(thighProfile, {
        segments: 14,
        subdivisions: 1,
        phaseOffset: Math.PI / 14,
        capTop: true,
        capBottom: false,
        colorFn: (_v, y, angle) => shadeBareSkin(y, angle, true),
      })
    );
    const bareThigh = new THREE.Mesh(bareThighGeo, facetVMat(0.84));
    bareThigh.name = side > 0 ? 'bare_thigh_l' : 'bare_thigh_r';
    bareThighGroup.add(bareThigh);

    const bareKneeGeo = trackGeo(new THREE.SphereGeometry(0.064, 14, 10));
    bareKneeGeo.scale(1.0, 1.0, 1.08);
    bareKneeGeo.rotateY(Math.PI / 14);
    const bareKnee = new THREE.Mesh(bareKneeGeo, skinMat);
    bareKnee.position.set(0, -0.395, -0.007);
    bareKnee.name = side > 0 ? 'bare_knee_l' : 'bare_knee_r';
    bareThighGroup.add(bareKnee);
    registerPart('legs', bareThighGroup, side * 0.06, -0.06, -0.02);

    // Separate detachable thigh-high stocking (cuff raised to exact ref height world y = 0.672 m => local -0.203!)
    const stockThighGroup = new THREE.Group();
    stockThighGroup.name = side > 0 ? 'stocking_thigh_group_l' : 'stocking_thigh_group_r';
    thigh.add(stockThighGroup);

    const stockingThighRings: LoftRing[] = [
      ...offsetRings(thighProfile, 0.0040).filter((r) => r.y <= -0.240),
      { y: -0.218, rx: 0.094, rzFront: 0.097, rzBack: 0.095, cz: 0.003 },
      { y: -0.203, rx: 0.096, rzFront: 0.100, rzBack: 0.098, cz: 0.004 },
    ];
    const stockingThighGeo = trackGeo(
      buildFacetedLoft(stockingThighRings, {
        segments: 14,
        subdivisions: 1,
        phaseOffset: Math.PI / 14,
        capTop: false,
        capBottom: false,
        colorFn: (_v, y, angle) => {
          if (y > -0.218) return new THREE.Color(PALETTE.stockingDark);
          if (
            (isSora || isHana || isLuna) &&
            ((y > -0.244 && y < -0.233) || (y > -0.264 && y < -0.254))
          ) {
            if (isHana) return new THREE.Color(y > -0.248 ? 0xb84664 : 0xea8da0);
            if (isLuna) return new THREE.Color(y > -0.248 ? 0xd2c4f2 : 0x8f72c2);
            return new THREE.Color(y > -0.248 ? 0xeaf0fa : 0x8db8eb);
          }
          const c = new THREE.Color(PALETTE.stocking);
          const sheen = Math.pow(Math.max(0, Math.sin(angle)), 3) * 0.50 * THREE.MathUtils.smoothstep(y, -0.39, -0.23);
          c.lerp(new THREE.Color(PALETTE.stockingHighlight), sheen);
          return c;
        },
      })
    );
    const stockingThigh = new THREE.Mesh(stockingThighGeo, facetVMat(0.84, true));
    stockingThigh.name = side > 0 ? 'stocking_thigh_l' : 'stocking_thigh_r';
    stockThighGroup.add(stockingThigh);

    const stockingKneeGeo = trackGeo(new THREE.SphereGeometry(0.068, 14, 10));
    stockingKneeGeo.scale(1.0, 1.0, 1.08);
    stockingKneeGeo.rotateY(Math.PI / 14);
    const stockingKnee = new THREE.Mesh(stockingKneeGeo, stockingMat);
    stockingKnee.position.set(0, -0.395, -0.007);
    stockingKnee.name = side > 0 ? 'stocking_knee_l' : 'stocking_knee_r';
    stockThighGroup.add(stockingKnee);
    registerPart('stockings', stockThighGroup, side * 0.24, -0.06, 0.18);

    const shin = new THREE.Group();
    shin.position.set(0, -0.395, -0.007);
    thigh.add(shin);

    const bareShinGroup = new THREE.Group();
    bareShinGroup.name = side > 0 ? 'bare_shin_group_l' : 'bare_shin_group_r';
    shin.add(bareShinGroup);
    const bareShinGeo = trackGeo(
      buildFacetedLoft(shinProfile, {
        segments: 14,
        subdivisions: 1,
        phaseOffset: Math.PI / 14,
        capTop: false,
        capBottom: true,
        colorFn: (_v, y, angle) => shadeBareSkin(y, angle, false),
      })
    );
    const bareShin = new THREE.Mesh(bareShinGeo, facetVMat(0.84));
    bareShin.name = side > 0 ? 'bare_shin_l' : 'bare_shin_r';
    bareShinGroup.add(bareShin);
    registerPart('legs', bareShinGroup, side * 0.06, -0.10, -0.02);

    const stockShinGroup = new THREE.Group();
    stockShinGroup.name = side > 0 ? 'stocking_shin_group_l' : 'stocking_shin_group_r';
    shin.add(stockShinGroup);
    const stockingShinGeo = trackGeo(
      buildFacetedLoft(offsetRings(shinProfile, 0.0040), {
        segments: 14,
        subdivisions: 1,
        phaseOffset: Math.PI / 14,
        capTop: false,
        capBottom: true,
        colorFn: (v, y, angle) => {
          const c = new THREE.Color(PALETTE.stockingDark).lerp(
            new THREE.Color(PALETTE.stocking),
            THREE.MathUtils.smoothstep(v, 0.0, 0.35)
          );
          const sheen = Math.pow(Math.max(0, Math.sin(angle)), 3) * 0.48 * THREE.MathUtils.smoothstep(y, -0.04, -0.16);
          c.lerp(new THREE.Color(PALETTE.stockingHighlight), sheen);
          return c;
        },
      })
    );
    const stockingShin = new THREE.Mesh(stockingShinGeo, facetVMat(0.84));
    stockingShin.name = side > 0 ? 'stocking_shin_l' : 'stocking_shin_r';
    stockShinGroup.add(stockingShin);
    registerPart('stockings', stockShinGroup, side * 0.24, -0.10, 0.18);

    stockingParts.push(stockThighGroup, stockShinGroup);

    // === ALT BOTTOMS: SHORTS CUFF & FULL-LENGTH SLIM PANTS/JEANS ===
    const shortsLegGroup = new THREE.Group();
    shortsLegGroup.name = `alt_shorts_leg_${side > 0 ? 'l' : 'r'}`;
    thigh.add(shortsLegGroup);
    const shortsLegRings = offsetRings(
      thighProfile.filter((r) => r.y >= -0.195),
      0.0115
    );
    const shortsLegGeo = trackGeo(
      buildFacetedLoft(
        [
          { y: -0.200, rx: 0.106, rzFront: 0.111, rzBack: 0.109, cz: 0.004 },
          ...shortsLegRings,
        ],
        {
          segments: 14,
          subdivisions: 1,
          phaseOffset: Math.PI / 14,
          capTop: true,
          capBottom: true,
          colorFn: (_v, y, a) => shadeNeutral(y < -0.175 ? 0.83 : 0.96, Math.max(0, -Math.sin(a)) * 0.12),
        }
      )
    );
    shortsLegGroup.add(new THREE.Mesh(shortsLegGeo, facetVMat(0.85)));
    registerAlt('shorts', shortsLegGroup);

    const pantsThighGroup = new THREE.Group();
    pantsThighGroup.name = `alt_pants_thigh_${side > 0 ? 'l' : 'r'}`;
    thigh.add(pantsThighGroup);
    const pantsThighGeo = trackGeo(
      buildFacetedLoft(offsetRings(thighProfile, 0.0095), {
        segments: 14,
        subdivisions: 1,
        phaseOffset: Math.PI / 14,
        capTop: true,
        capBottom: false,
        colorFn: (_v, y, a) => shadeNeutral(0.95, Math.max(0, -Math.sin(a)) * 0.14 + (y < -0.36 ? 0.06 : 0)),
      })
    );
    pantsThighGroup.add(new THREE.Mesh(pantsThighGeo, facetVMat(0.86)));
    const pantsKneeGeo = trackGeo(new THREE.SphereGeometry(0.072, 12, 8));
    pantsKneeGeo.scale(1.0, 1.0, 1.08);
    const pantsKnee = new THREE.Mesh(pantsKneeGeo, facetVMat(0.86));
    pantsKnee.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pantsKnee.geometry.attributes.position.count * 3).fill(0.90), 3));
    pantsKnee.position.set(0, -0.395, -0.007);
    pantsThighGroup.add(pantsKnee);
    registerAlt('pants', pantsThighGroup);

    const pantsShinGroup = new THREE.Group();
    pantsShinGroup.name = `alt_pants_shin_${side > 0 ? 'l' : 'r'}`;
    shin.add(pantsShinGroup);
    const pantsShinGeo = trackGeo(
      buildFacetedLoft(offsetRings(shinProfile, 0.0095), {
        segments: 14,
        subdivisions: 1,
        phaseOffset: Math.PI / 14,
        capTop: false,
        capBottom: true,
        colorFn: (_v, y, a) => shadeNeutral(y < -0.312 ? 0.80 : 0.95, Math.max(0, -Math.sin(a)) * 0.14),
      })
    );
    pantsShinGroup.add(new THREE.Mesh(pantsShinGeo, facetVMat(0.86)));
    registerAlt('pants', pantsShinGroup);

    // Wide-leg palazzo trousers thigh & relaxed straight-wide shin
    const wideThighGroup = new THREE.Group();
    wideThighGroup.name = `alt_widepants_thigh_${side > 0 ? 'l' : 'r'}`;
    thigh.add(wideThighGroup);
    const wideThighGeo = trackGeo(
      buildFacetedLoft(
        thighProfile.map((r) => ({
          ...r,
          rx: Math.max(r.rx + 0.022, 0.098),
          rzFront: Math.max(r.rzFront + 0.022, 0.102),
          rzBack: Math.max(r.rzBack + 0.022, 0.102),
        })),
        {
          segments: 14,
          subdivisions: 1,
          phaseOffset: Math.PI / 14,
          capTop: true,
          capBottom: false,
          colorFn: (_v, _y, a) => shadeNeutral(0.96, Math.max(0, -Math.sin(a)) * 0.13 + Math.abs(Math.cos(a)) * 0.05),
        }
      )
    );
    wideThighGroup.add(new THREE.Mesh(wideThighGeo, facetVMat(0.86)));
    const wideKnee = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.094, 12, 8)), facetVMat(0.86));
    wideKnee.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(wideKnee.geometry.attributes.position.count * 3).fill(0.90), 3));
    wideKnee.position.set(0, -0.395, -0.007);
    wideThighGroup.add(wideKnee);
    registerAlt('wide_pants', wideThighGroup);

    const wideShinGroup = new THREE.Group();
    wideShinGroup.name = `alt_widepants_shin_${side > 0 ? 'l' : 'r'}`;
    shin.add(wideShinGroup);
    const wideShinGeo = trackGeo(
      buildFacetedLoft(
        shinProfile.map((r) => {
          const flare = r.y < -0.22 ? (-0.22 - r.y) * 0.10 : 0;
          return {
            ...r,
            rx: Math.max(r.rx + 0.032 + flare, 0.094),
            rzFront: Math.max(r.rzFront + 0.030 + flare, 0.096),
            rzBack: Math.max(r.rzBack + 0.030 + flare, 0.096),
          };
        }),
        {
          segments: 14,
          subdivisions: 1,
          phaseOffset: Math.PI / 14,
          capTop: false,
          capBottom: true,
          colorFn: (_v, y, a) => shadeNeutral(y < -0.300 ? 0.80 : 0.96, Math.max(0, -Math.sin(a)) * 0.13),
        }
      )
    );
    wideShinGroup.add(new THREE.Mesh(wideShinGeo, facetVMat(0.86)));
    registerAlt('wide_pants', wideShinGroup);

    // === ARTICULATED FLEXIBLE CHUNKY PLATFORM SNEAKERS (EXACT 0.261 m SIDE length) ===
    // Split right at the real ball-of-foot flex crease (local z = +0.068, y = -0.114)
    // so the heel bends open downward and the forefoot flexes naturally while removing!
    const foot = new THREE.Group();
    foot.position.set(0, -0.340, -0.043);
    shin.add(foot);

    const shoeGroup = new THREE.Group();
    shoeGroup.name = side > 0 ? 'shoe_group_l' : 'shoe_group_r';

    const shoeCenterZ = 0.0475;
    const flexZ = 0.068;
    const flexY = -0.114;

    const shoeRearFlex = new THREE.Group();
    shoeRearFlex.name = side > 0 ? 'shoe_rear_flex_l' : 'shoe_rear_flex_r';
    shoeRearFlex.position.set(0, flexY, flexZ);
    shoeGroup.add(shoeRearFlex);

    const shoeForeFlex = new THREE.Group();
    shoeForeFlex.name = side > 0 ? 'shoe_fore_flex_l' : 'shoe_fore_flex_r';
    shoeForeFlex.position.set(0, flexY, flexZ);
    shoeGroup.add(shoeForeFlex);

    const addRear = (mesh: THREE.Object3D, lx: number, ly: number, lz: number) => {
      mesh.position.set(lx, ly - flexY, lz - flexZ);
      shoeRearFlex.add(mesh);
    };
    const addFore = (mesh: THREE.Object3D, lx: number, ly: number, lz: number) => {
      mesh.position.set(lx, ly - flexY, lz - flexZ);
      shoeForeFlex.add(mesh);
    };

    // 1. Solid chunky platform outsole meeting seamlessly at flexZ = +0.068 (flat bottom exact at -0.140!)
    addRear(
      new THREE.Mesh(
        trackGeo(buildBeveledBoxGeo(0.120, 0.028, 0.156, 0.004, 2)),
        shoeSoleMat
      ),
      0,
      -0.126,
      -0.004
    );
    addFore(
      new THREE.Mesh(
        trackGeo(buildBeveledBoxGeo(0.120, 0.028, 0.100, 0.004, 2)),
        shoeSoleMat
      ),
      0,
      -0.126,
      0.114
    );

    // 2. Continuous flat-walled chunky platform midsole (zero hollow arch hole in SIDE view!)
    addRear(
      new THREE.Mesh(
        trackGeo(buildBeveledBoxGeo(0.116, 0.044, 0.148, 0.006, 2)),
        shoeMat
      ),
      0,
      -0.090,
      0.000
    );
    addFore(
      new THREE.Mesh(
        trackGeo(buildBeveledBoxGeo(0.114, 0.040, 0.098, 0.006, 2)),
        shoeMat
      ),
      0,
      -0.092,
      0.113
    );
    // Subtle flush rear heel bumper ridge (no step jutting out behind heel wall in REF SIDE!)
    addRear(
      new THREE.Mesh(
        trackGeo(buildBeveledBoxGeo(0.116, 0.020, 0.024, 0.005, 1)),
        shoeSoleMat
      ),
      0,
      -0.106,
      -0.063
    );

    // 3. Clean vertical-heel quarter / ankle upper body wrapping back-set ankle
    addRear(
      new THREE.Mesh(
        trackGeo(buildBeveledBoxGeo(0.108, 0.092, 0.144, 0.009, 2)),
        shoeUpperMat
      ),
      0,
      -0.024,
      -0.002
    );

    // Flush rear heel stabilizer counter matching flat vertical heel in REF SIDE/BACK
    addRear(
      new THREE.Mesh(
        trackGeo(buildBeveledBoxGeo(0.094, 0.068, 0.018, 0.006, 1)),
        shoeMat
      ),
      0,
      -0.036,
      -0.066
    );

    // Clean soft layered horizontal mudguard & subtle collar seam matching REF SIDE
    for (const sSide of [-1, 1] as const) {
      addRear(
        new THREE.Mesh(
          trackGeo(buildBeveledBoxGeo(0.010, 0.022, 0.138, 0.004, 1)),
          shoeTrimMat
        ),
        sSide * 0.052,
        -0.061,
        0.002
      );
      addFore(
        new THREE.Mesh(
          trackGeo(buildBeveledBoxGeo(0.010, 0.022, 0.088, 0.004, 1)),
          shoeTrimMat
        ),
        sSide * 0.052,
        -0.061,
        0.106
      );
      addRear(
        new THREE.Mesh(
          trackGeo(buildBeveledBoxGeo(0.008, 0.030, 0.096, 0.004, 1)),
          shoeUpperMat
        ),
        sSide * 0.051,
        -0.026,
        0.012
      );
    }

    // 4. Padded collar hugging ankle (world y top ≈ 0.186 m) + crisp vertical heel pull tab
    addRear(
      new THREE.Mesh(
        trackGeo(buildBeveledBoxGeo(0.106, 0.026, 0.124, 0.007, 2)),
        shoeMat
      ),
      0,
      0.018,
      -0.010
    );
    const heelTab = new THREE.Mesh(
      trackGeo(buildBeveledBoxGeo(0.028, 0.032, 0.014, 0.005, 1)),
      shoeUpperMat
    );
    heelTab.rotation.x = 0.08;
    addRear(heelTab, 0, 0.030, -0.067);

    // 5. Chunky toe box + soft flat front toe bumper (matching REF FRONT/SIDE)
    addFore(
      new THREE.Mesh(
        trackGeo(buildBeveledBoxGeo(0.114, 0.048, 0.098, 0.011, 2)),
        shoeMat
      ),
      0,
      -0.053,
      0.106
    );
    addFore(
      new THREE.Mesh(
        trackGeo(buildBeveledBoxGeo(0.114, 0.022, 0.034, 0.007, 2)),
        shoeTrimMat
      ),
      0,
      -0.065,
      0.144
    );

    // 6. Solid sloped vamp/throat wedge + twin raised chunky side eyestay flaps (zero hollow gap!)
    const vampY0 = 0.014, vampZ0 = 0.064;
    const vampY1 = -0.038, vampZ1 = 0.118;
    const vampDy = vampY0 - vampY1;
    const vampDz = vampZ1 - vampZ0;
    const vampLen = Math.hypot(vampDy, vampDz);
    const vampTilt = Math.atan2(vampDz, vampDy);
    const vampCy = (vampY0 + vampY1) * 0.5;
    const vampCz = (vampZ0 + vampZ1) * 0.5;
    const laceNormals = { ny: Math.sin(vampTilt), nz: Math.cos(vampTilt) };

    const vampCore = new THREE.Mesh(
      trackGeo(buildBeveledBoxGeo(0.100, vampLen + 0.020, 0.068, 0.008, 2)),
      shoeTrimMat
    );
    vampCore.rotation.x = -vampTilt;
    addRear(vampCore, 0, vampCy - laceNormals.ny * 0.036, vampCz - laceNormals.nz * 0.036);

    for (const eSide of [-1, 1] as const) {
      const eyestay = new THREE.Mesh(
        trackGeo(buildBeveledBoxGeo(0.020, vampLen + 0.010, 0.028, 0.005, 1)),
        shoeMat
      );
      eyestay.rotation.x = -vampTilt;
      addRear(eyestay, eSide * 0.044, vampCy - laceNormals.ny * 0.008, vampCz - laceNormals.nz * 0.008);
    }

    // Articulated chunky puffy tongue sitting warmly above the collar (matching REF FRONT/SIDE!)
    const shoeTonguePivot = new THREE.Group();
    shoeTonguePivot.name = side > 0 ? 'shoe_tongue_pivot_l' : 'shoe_tongue_pivot_r';
    shoeTonguePivot.position.set(0, -0.020 - flexY, 0.062 - flexZ);
    shoeRearFlex.add(shoeTonguePivot);

    const tongue = new THREE.Mesh(
      trackGeo(buildBeveledBoxGeo(0.080, 0.068, 0.030, 0.009, 2)),
      shoeMat
    );
    tongue.position.set(0, 0.033, -0.004);
    tongue.rotation.x = -0.14;
    shoeTonguePivot.add(tongue);

    // 7. Four crisp lace bars (tucked cleanly inside eyestay walls) + prominent proud voxel bow knot!
    const laceBrightMat = blockMat(isYuki ? 0xe7dfee : 0xf4f6fc, 0.62);
    const eyeletMat = blockMat(isYuki ? 0xc8c0d4 : 0xb8b8c8, 0.42);
    for (let li = 0; li < 4; li++) {
      const t = 0.14 + li * 0.24;
      const ly = linearLerp(vampY0, vampY1, t);
      const lz = linearLerp(vampZ0, vampZ1, t);
      const lw = 0.078;
      const lace = new THREE.Mesh(
        trackGeo(buildBeveledBoxGeo(lw, 0.011, 0.026, 0.003, 1)),
        laceBrightMat
      );
      lace.rotation.x = -vampTilt;
      addRear(lace, 0, ly - laceNormals.ny * 0.008, lz - laceNormals.nz * 0.008);

      for (const ex of [-1, 1] as const) {
        const eyelet = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0038, 0.0038, 0.003, 6)), eyeletMat);
        eyelet.rotation.z = Math.PI * 0.5;
        addRear(eyelet, ex * 0.0545, ly - laceNormals.ny * 0.003, lz - laceNormals.nz * 0.003);
      }
    }
    const knotY = linearLerp(vampY0, vampY1, 0.20) + laceNormals.ny * 0.017;
    const knotZ = linearLerp(vampZ0, vampZ1, 0.20) + laceNormals.nz * 0.017;
    const laceKnot = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.022, 0.016, 0.018, 0.003, 1)), laceBrightMat);
    laceKnot.rotation.x = -vampTilt;
    addRear(laceKnot, 0, knotY, knotZ);
    for (const bx of [-1, 1] as const) {
      const bowLoop = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(0.032, 0.015, 0.015, 0.003, 1)), laceBrightMat);
      bowLoop.rotation.set(-vampTilt, 0, bx * 0.34);
      addRear(bowLoop, bx * 0.021, knotY + 0.003, knotZ - 0.001);
    }

    // === 8b. CRISP VOXEL-STYLE ANATOMICAL BARE FOOT & STOCKING FOOT ===
    // Built with chamfered flat-shaded voxel segments matching Yuki's Minecraft craft:
    // sculpted heel, slight inner arch, sloped instep, metatarsal ball pad & 5 proportioned
    // voxel-beveled toes with flush matte pastel nails. Sole bottom sits exact at -0.096!
    const voxelSkinMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.skinLit,
        roughness: 0.80,
        metalness: 0.0,
        flatShading: true,
      })
    );
    const voxelSkinMidMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.skin,
        roughness: 0.82,
        metalness: 0.0,
        flatShading: true,
      })
    );
    const voxelSkinShadeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.skinShade,
        roughness: 0.84,
        metalness: 0.0,
        flatShading: true,
      })
    );
    const voxelStockMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.stocking,
        roughness: 0.88,
        metalness: 0.0,
        flatShading: true,
      })
    );
    const voxelStockDarkMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.stockingDark,
        roughness: 0.90,
        metalness: 0.0,
        flatShading: true,
      })
    );
    const voxelStockHiMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: PALETTE.stockingHighlight,
        roughness: 0.84,
        metalness: 0.0,
        flatShading: true,
      })
    );

    const addVBox = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      mat: THREE.Material,
      bevel = 0.004,
      rx = 0,
      ry = 0,
      rz = 0
    ) => {
      const m = new THREE.Mesh(trackGeo(buildBeveledBoxGeo(w, h, d, bevel, 1)), mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      parent.add(m);
      return m;
    };

    const bareFootGroup = new THREE.Group();
    bareFootGroup.name = side > 0 ? 'bare_foot_l' : 'bare_foot_r';
    foot.add(bareFootGroup);

    // 1. Faceted 8-sided voxel ankle bridge joining shin bottom (-0.340) into heel/instep
    const bareAnkleGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.041, 0.056, 8));
    bareAnkleGeo.rotateY(Math.PI / 8);
    const bareAnkleBridge = new THREE.Mesh(bareAnkleGeo, voxelSkinMidMat);
    bareAnkleBridge.position.set(0, -0.025, -0.003);
    bareFootGroup.add(bareAnkleBridge);

    // Subtle sculpted malleolus (inner & outer ankle bone facets!)
    addVBox(bareFootGroup, 0.014, 0.018, 0.024, -side * 0.041, -0.036, -0.002, voxelSkinMat, 0.003);
    addVBox(bareFootGroup, 0.013, 0.016, 0.022,  side * 0.040, -0.042, -0.007, voxelSkinMat, 0.003);

    // 2. Sculpted voxel heel (flat sole exact at -0.096, rosy back counter)
    addVBox(bareFootGroup, 0.068, 0.048, 0.054, 0, -0.072, -0.018, voxelSkinMidMat, 0.006);
    addVBox(bareFootGroup, 0.056, 0.036, 0.022, 0, -0.074, -0.041, voxelSkinShadeMat, 0.005);
    // Subtle Achilles tendon facet running behind ankle into heel
    addVBox(bareFootGroup, 0.030, 0.048, 0.022, 0, -0.044, -0.035, voxelSkinMat, 0.004, 0.16);

    // 3. Midfoot arch & sloped faceted instep wedge (realistic anatomical slope!)
    addVBox(bareFootGroup, 0.064, 0.032, 0.046, side * 0.005, -0.074, 0.022, voxelSkinMidMat, 0.005); // outer edge stays grounded
    addVBox(bareFootGroup, 0.052, 0.026, 0.036, -side * 0.006, -0.078, 0.020, voxelSkinShadeMat, 0.004); // subtle recessed inner arch
    addVBox(bareFootGroup, 0.068, 0.026, 0.056, 0, -0.054, 0.024, voxelSkinMat, 0.005, 0.34); // crisp sloped instep

    // 4. Metatarsal ball pad widening naturally toward the 5 toes (flat bottom exact at -0.096)
    addVBox(bareFootGroup, 0.086, 0.030, 0.052, 0, -0.081, 0.064, voxelSkinMidMat, 0.005);
    addVBox(bareFootGroup, 0.080, 0.018, 0.042, 0, -0.069, 0.060, voxelSkinMat, 0.004, 0.20);

    // 5. Clean Minecraft voxel forefoot block (matching fingerless voxel hands; flat sole at -0.096)
    addVBox(bareFootGroup, 0.084, 0.026, 0.044, 0, -0.083, 0.096, voxelSkinMidMat, 0.004);
    addVBox(bareFootGroup, 0.076, 0.014, 0.032, 0, -0.072, 0.092, voxelSkinMat, 0.003, 0.10);
    registerPart('legs', bareFootGroup, side * 0.06, -0.14, -0.02);

    // === 8c. SEAMLESS VOXEL-STYLE KNIT STOCKING FOOT (100% wraps ankle, malleolus, arch & toes!) ===
    const stockingFootGroup = new THREE.Group();
    stockingFootGroup.name = side > 0 ? 'stocking_foot_l' : 'stocking_foot_r';
    foot.add(stockingFootGroup);

    // Wider 8-sided knit ankle cuff + covered side ankle pockets so malleolus NEVER pokes through!
    const stockAnkleGeo = trackGeo(new THREE.CylinderGeometry(0.054, 0.055, 0.068, 8));
    stockAnkleGeo.rotateY(Math.PI / 8);
    const stockAnkleBridge = new THREE.Mesh(stockAnkleGeo, voxelStockMat);
    stockAnkleBridge.position.set(0, -0.028, -0.004);
    stockingFootGroup.add(stockAnkleBridge);

    // Covered ankle-bone wrap on both sides
    addVBox(stockingFootGroup, 0.104, 0.038, 0.052, 0, -0.044, -0.004, voxelStockMat, 0.007);

    // Continuous sleek knit heel-to-forefoot body (smooth profile, zero arch gap or stepped ridges!)
    addVBox(stockingFootGroup, 0.088, 0.064, 0.078, 0, -0.065, -0.014, voxelStockMat, 0.008);
    addVBox(stockingFootGroup, 0.078, 0.054, 0.036, 0, -0.069, -0.042, voxelStockDarkMat, 0.008);
    addVBox(stockingFootGroup, 0.090, 0.054, 0.086, 0, -0.069, 0.026, voxelStockMat, 0.008);
    // Smooth sloped dark-charcoal knit instep seamlessly bridging ankle to forefoot
    addVBox(stockingFootGroup, 0.086, 0.042, 0.084, 0, -0.054, 0.032, voxelStockMat, 0.009, 0.36);
    // Knit metatarsal forefoot body
    addVBox(stockingFootGroup, 0.098, 0.042, 0.068, 0, -0.075, 0.066, voxelStockMat, 0.008);
    // Seamless closed dark-knit voxel toe cap enveloping all 5 toes & nails completely!
    addVBox(stockingFootGroup, 0.094, 0.032, 0.046, -side * 0.002, -0.081, 0.098, voxelStockDarkMat, 0.007);
    addVBox(stockingFootGroup, 0.076, 0.026, 0.026, -side * 0.011, -0.083, 0.116, voxelStockDarkMat, 0.006, 0, -side * 0.08);
    // Very faint knit toe-seam detail
    addVBox(stockingFootGroup, 0.080, 0.004, 0.006, -side * 0.004, -0.068, 0.099, voxelStockDarkMat, 0.001);

    registerPart('stockings', stockingFootGroup, side * 0.24, -0.14, 0.18);
    stockingParts.push(stockingFootGroup);

    // === 8d. DYNAMIC ROLLED KNIT CUFF RING (wider radius so bare knee NEVER clips through!) ===
    const stockingRollRing = new THREE.Group();
    stockingRollRing.name = side > 0 ? 'stocking_roll_ring_l' : 'stocking_roll_ring_r';
    stockingRollRing.visible = false;
    const rollSegCount = 12;
    for (let i = 0; i < rollSegCount; i++) {
      const a = (i / rollSegCount) * Math.PI * 2;
      const seg = new THREE.Mesh(
        trackGeo(buildBeveledBoxGeo(0.062, 0.042, 0.036, 0.011, 1)),
        i % 2 === 0 ? voxelStockDarkMat : voxelStockMat
      );
      seg.position.set(Math.cos(a) * 0.088, 0, Math.sin(a) * 0.088);
      seg.rotation.y = -a + Math.PI / 2;
      stockingRollRing.add(seg);
    }
    thigh.add(stockingRollRing);

    // === 8e. CRUMPLED FOLDED STOCKING FLOOR PILE (visible once flicked off toes!) ===
    const stockingFloorPile = new THREE.Group();
    stockingFloorPile.name = side > 0 ? 'stocking_pile_l' : 'stocking_pile_r';
    stockingFloorPile.visible = false;
    addVBox(stockingFloorPile, 0.115, 0.024, 0.082, 0, 0.012, 0, voxelStockMat, 0.008, 0, side * 0.18);
    addVBox(stockingFloorPile, 0.096, 0.022, 0.064, side * 0.010, 0.028, -0.006, voxelStockDarkMat, 0.008, 0.06, -side * 0.22);
    addVBox(stockingFloorPile, 0.068, 0.014, 0.030, -side * 0.014, 0.038, 0.016, voxelStockHiMat, 0.005, 0.12, side * 0.35);
    root.add(stockingFloorPile);

    const shoeMount = new THREE.Group();
    shoeMount.name = side > 0 ? 'shoe_mount_l' : 'shoe_mount_r';
    foot.add(shoeMount);
    shoeMount.add(shoeGroup);

    registerPart('shoes', shoeGroup, side * 0.08, -0.22, 0.16);

    // Exact grounding markers (center, heel, toe) for both sneaker & bare/stocking foot!
    const soleMarker = new THREE.Object3D();
    soleMarker.name = side > 0 ? 'sole_left' : 'sole_right';
    soleMarker.position.set(0, -0.140, shoeCenterZ);
    foot.add(soleMarker);

    const heelMarker = new THREE.Object3D();
    heelMarker.position.set(0, -0.140, -0.072);
    foot.add(heelMarker);

    const toeMarker = new THREE.Object3D();
    toeMarker.position.set(0, -0.140, 0.166);
    foot.add(toeMarker);

    const bareSoleMarker = new THREE.Object3D();
    bareSoleMarker.name = side > 0 ? 'bare_sole_left' : 'bare_sole_right';
    bareSoleMarker.position.set(0, -0.096, 0.036);
    foot.add(bareSoleMarker);

    const bareHeelMarker = new THREE.Object3D();
    bareHeelMarker.position.set(0, -0.096, -0.036);
    foot.add(bareHeelMarker);

    const bareToeMarker = new THREE.Object3D();
    bareToeMarker.position.set(0, -0.096, 0.118);
    foot.add(bareToeMarker);

    return {
      thigh,
      shin,
      foot,
      soleMarker,
      heelMarker,
      toeMarker,
      bareSoleMarker,
      bareHeelMarker,
      bareToeMarker,
      shoeMount,
      shoeGroup,
      shoeRearFlex,
      shoeForeFlex,
      shoeTonguePivot,
      bareFootGroup,
      stockingThighGroup: stockThighGroup,
      stockingKnee,
      stockingShinGroup: stockShinGroup,
      stockingFootGroup,
      stockingRollRing,
      stockingFloorPile,
    };
  }

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  // === MINECRAFT OAK-PLANK SEAT BLOCK (shown during Сидит and Снять чулки!) ===
  // Wide enough (0.78 x 0.44 x 0.48 m) so Yuki rests BOTH hands squarely on its top edges beside her hips!
  const seatBlock = new THREE.Group();
  seatBlock.name = 'seat_block';
  seatBlock.visible = false;
  seatBlock.position.set(0, 0, -0.04);

  const plankBaseMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6f553c, roughness: 0.90, metalness: 0.0, flatShading: true })
  );
  const plankLightMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x8b6c4c, roughness: 0.88, metalness: 0.0, flatShading: true })
  );
  const plankDarkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x523e2b, roughness: 0.92, metalness: 0.0, flatShading: true })
  );

  const seatCore = new THREE.Mesh(
    trackGeo(buildBeveledBoxGeo(0.78, 0.44, 0.48, 0.010, 1)),
    plankBaseMat
  );
  seatCore.position.set(0, 0.22, 0);
  seatBlock.add(seatCore);

  const seatPlinth = new THREE.Mesh(
    trackGeo(buildBeveledBoxGeo(0.80, 0.045, 0.50, 0.006, 1)),
    plankDarkMat
  );
  seatPlinth.position.set(0, 0.0225, 0);
  seatBlock.add(seatPlinth);

  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(
      trackGeo(buildBeveledBoxGeo(0.76, 0.016, 0.106, 0.003, 1)),
      i % 2 === 0 ? plankLightMat : plankBaseMat
    );
    slat.position.set(0, 0.434, -0.171 + i * 0.114);
    seatBlock.add(slat);
  }
  for (const bz of [-0.238, 0.238]) {
    const groove = new THREE.Mesh(
      trackGeo(buildBeveledBoxGeo(0.786, 0.014, 0.012, 0.002, 1)),
      plankDarkMat
    );
    groove.position.set(0, 0.22, bz);
    seatBlock.add(groove);
  }
  root.add(seatBlock);

  setShadow(root);

  if (applyHeightScale) {
    root.scale.setScalar(getVariantHeightScale(variant));
  }

  return {
    root,
    pelvis,
    spine,
    chestPivot,
    neck,
    head,
    hairGroup,
    faceQuad,
    faceMat,
    leftShoulder: leftArm.shoulder,
    leftUpperArm: leftArm.upperArm,
    leftForearm: leftArm.forearm,
    leftHand: leftArm.hand,
    rightShoulder: rightArm.shoulder,
    rightUpperArm: rightArm.upperArm,
    rightForearm: rightArm.forearm,
    rightHand: rightArm.hand,
    swordAnchor,
    skirt,
    skirtAssembly,
    shirtGroup,
    stockingParts,
    partGroups,
    explodables,
    leftThigh: leftLeg.thigh,
    leftShin: leftLeg.shin,
    leftFoot: leftLeg.foot,
    leftSoleMarker: leftLeg.soleMarker,
    leftHeelMarker: leftLeg.heelMarker,
    leftToeMarker: leftLeg.toeMarker,
    leftBareSoleMarker: leftLeg.bareSoleMarker,
    leftBareHeelMarker: leftLeg.bareHeelMarker,
    leftBareToeMarker: leftLeg.bareToeMarker,
    leftShoeMount: leftLeg.shoeMount,
    leftShoeGroup: leftLeg.shoeGroup,
    leftShoeRearFlex: leftLeg.shoeRearFlex,
    leftShoeForeFlex: leftLeg.shoeForeFlex,
    leftShoeTonguePivot: leftLeg.shoeTonguePivot,
    leftBareFootGroup: leftLeg.bareFootGroup,
    leftStockingThighGroup: leftLeg.stockingThighGroup,
    leftStockingKnee: leftLeg.stockingKnee,
    leftStockingShinGroup: leftLeg.stockingShinGroup,
    leftStockingFootGroup: leftLeg.stockingFootGroup,
    leftStockingRollRing: leftLeg.stockingRollRing,
    leftStockingFloorPile: leftLeg.stockingFloorPile,
    rightThigh: rightLeg.thigh,
    rightShin: rightLeg.shin,
    rightFoot: rightLeg.foot,
    rightSoleMarker: rightLeg.soleMarker,
    rightHeelMarker: rightLeg.heelMarker,
    rightToeMarker: rightLeg.toeMarker,
    rightBareSoleMarker: rightLeg.bareSoleMarker,
    rightBareHeelMarker: rightLeg.bareHeelMarker,
    rightBareToeMarker: rightLeg.bareToeMarker,
    rightShoeMount: rightLeg.shoeMount,
    rightShoeGroup: rightLeg.shoeGroup,
    rightShoeRearFlex: rightLeg.shoeRearFlex,
    rightShoeForeFlex: rightLeg.shoeForeFlex,
    rightShoeTonguePivot: rightLeg.shoeTonguePivot,
    rightBareFootGroup: rightLeg.bareFootGroup,
    rightStockingThighGroup: rightLeg.stockingThighGroup,
    rightStockingKnee: rightLeg.stockingKnee,
    rightStockingShinGroup: rightLeg.stockingShinGroup,
    rightStockingFootGroup: rightLeg.stockingFootGroup,
    rightStockingRollRing: rightLeg.stockingRollRing,
    rightStockingFloorPile: rightLeg.stockingFloorPile,
    seatBlock,
    bustDeformers,
    bustButtons,
    hairStrands,
    altGarments,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
