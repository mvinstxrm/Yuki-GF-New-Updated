/**
 * Interactive Three.js 3D Test Scene for the pixel-traced Yuki Companion rig.
 * Features:
 *   - Exact FRONT / SIDE / BACK sculpted anatomy traced over the user's sheet
 *   - Continuous watertight 14-pleat cloth skirt with per-column spring physics
 *     & analytic left/right thigh-capsule collision (zero leg-through-skirt clipping!)
 *   - 8 fluid, non-Minecraft anime animations + wind slider + auto-blink
 *   - Toggleable orthographic Reference Tracing Overlay (FRONT / SIDE / BACK / FACE)
 *     placed IN FRONT of the model by default (or behind) with dynamic 1:1 scaling
 */

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  generateAllTextureCanvases,
  type FaceExpressionId,
} from '../mod/textureGen';
import {
  DEFAULT_PART_VISIBILITY,
  buildSculptedHanaRig,
  buildSculptedLunaRig,
  buildSculptedSoraRig,
  buildSculptedYukiRig,
  type PartVisibilityMap,
  type YukiRig,
} from '../mod/sculptedRig';
import { generateSoraFaceCanvases } from '../mod/soraTextures';
import { generateHanaFaceCanvases } from '../mod/hanaTextures';
import { generateLunaFaceCanvases } from '../mod/lunaTextures';
import {
  DEFAULT_INTERACT_TUNING,
  YukiPhysicsState,
  applyPartInspection,
  evaluateAnimePose,
  getIdleContextMood,
  getSitContextMood,
  updateYukiRigPhysics,
  type AnimationId,
  type InteractTuningMap,
} from '../mod/physicsAndAnim';
import { buildSteveRig } from '../mod/steveRig';
import {
  applyWardrobeToRig,
  buildMinecraftWardrobeBlock,
  getDefaultOutfit,
  type WardrobeOutfit,
} from '../mod/wardrobe';

export type { AnimationId };
export type CharacterId = 'yuki' | 'sora' | 'hana' | 'luna';
export type CameraPresetId = 'full' | 'side' | 'back' | 'face';

export type RefLayerMode = 'front' | 'back';

export interface YukiViewportProps {
  character?: CharacterId;
  animation: AnimationId;
  expression: FaceExpressionId | 'auto';
  autoBlink: boolean;
  holdSword: boolean;
  windStrength: number;
  cameraPreset: CameraPresetId;
  blinkTrigger: number;
  showRefOverlay: boolean;
  refLayer: RefLayerMode;
  refOpacity: number;
  explodeAmount: number;
  partVisibility: PartVisibilityMap;
  showSteve: boolean;
  steveAngleDeg: number;
  steveDist: number;
  steveOrbit: boolean;
  outfit?: WardrobeOutfit;
  showWardrobeProp?: boolean;
  interactTuning?: InteractTuningMap;
}

const isSoftwareGl = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

const _camTarget = new THREE.Vector3();
const _camPos = new THREE.Vector3();

function buildVoxelSword(): THREE.Group {
  const sword = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xdce4ee,
    metalness: 0.72,
    roughness: 0.25,
    flatShading: true,
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0x9aa8ba,
    metalness: 0.62,
    roughness: 0.35,
    flatShading: true,
  });
  const guardMat = new THREE.MeshStandardMaterial({
    color: 0x3b404d,
    metalness: 0.5,
    roughness: 0.45,
    flatShading: true,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x6e472c,
    roughness: 0.85,
  });

  const s = 1 / 18;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 3.2 * s, 0.95 * s), gripMat);
  grip.position.set(0, -1.4 * s, 0);
  const pommel = new THREE.Mesh(new THREE.BoxGeometry(1.35 * s, 1.0 * s, 1.35 * s), guardMat);
  pommel.position.set(0, -3.2 * s, 0);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(4.0 * s, 0.9 * s, 1.15 * s), guardMat);
  guard.position.set(0, 0.4 * s, 0);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.85 * s, 10.6 * s, 0.65 * s), bladeMat);
  blade.position.set(0, 6.0 * s, 0);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.55 * s, 9.8 * s, 0.8 * s), edgeMat);
  spine.position.set(0, 5.8 * s, 0);
  const tip = new THREE.Mesh(new THREE.BoxGeometry(1.1 * s, 1.2 * s, 0.6 * s), bladeMat);
  tip.position.set(0, 11.8 * s, 0);

  for (const m of [grip, pommel, guard, blade, spine, tip]) {
    m.castShadow = !isSoftwareGl;
    sword.add(m);
  }
  sword.scale.setScalar(0.62);
  return sword;
}

/**
 * Crisp Minecraft-style bed matching exact in-game dimensions:
 * footprint 1.0 x 2.0 m (x=-0.5..0.5, z=-1.0..1.0), mattress top y = 0.5625 m (9/16 block).
 * Pillow sits at head end (z=-1.0..-0.48); cozy lavender-slate blanket covers body/foot.
 */
function buildMinecraftBed(): THREE.Group {
  const bed = new THREE.Group();
  bed.name = 'minecraft_bed_prop';

  const oakMat = new THREE.MeshStandardMaterial({
    color: 0x9c7246,
    roughness: 0.88,
    metalness: 0.0,
  });
  const oakDarkMat = new THREE.MeshStandardMaterial({
    color: 0x765331,
    roughness: 0.90,
    metalness: 0.0,
  });
  const pillowMat = new THREE.MeshStandardMaterial({
    color: 0xefeff6,
    roughness: 0.86,
    metalness: 0.0,
  });
  const sheetTrimMat = new THREE.MeshStandardMaterial({
    color: 0xdce1f0,
    roughness: 0.84,
    metalness: 0.0,
  });
  const blanketMat = new THREE.MeshStandardMaterial({
    color: 0x7f8ec4,
    roughness: 0.88,
    metalness: 0.0,
  });

  // 4 oak bed legs (3/16 = 0.1875 tall)
  const legGeo = new THREE.BoxGeometry(0.1875, 0.1875, 0.1875);
  const legCoords: [number, number][] = [
    [-0.40625, -0.90625],
    [0.40625, -0.90625],
    [-0.40625, 0.90625],
    [0.40625, 0.90625],
  ];
  for (const [lx, lz] of legCoords) {
    const leg = new THREE.Mesh(legGeo, oakDarkMat);
    leg.position.set(lx, 0.09375, lz);
    leg.castShadow = !isSoftwareGl;
    leg.receiveShadow = !isSoftwareGl;
    bed.add(leg);
  }

  // Oak wooden base slab (y = 0.1875 .. 0.3125)
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.125, 2.0), oakMat);
  base.position.set(0, 0.25, 0);
  base.castShadow = !isSoftwareGl;
  base.receiveShadow = !isSoftwareGl;
  bed.add(base);

  // Subtle low wooden headboard trim at head end (-Z)
  const headBoard = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.06), oakDarkMat);
  headBoard.position.set(0, 0.62, -0.97);
  headBoard.castShadow = !isSoftwareGl;
  bed.add(headBoard);

  // Mattress pillow half (head end z = -1.0 .. -0.44, top strictly at y = 0.5625)
  const pillowBase = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.25, 0.56), pillowMat);
  pillowBase.position.set(0, 0.4375, -0.72);
  pillowBase.castShadow = !isSoftwareGl;
  pillowBase.receiveShadow = !isSoftwareGl;
  bed.add(pillowBase);

  // Soft slightly puffy pillow cushion silhouette (very gentle height so Yuki's head rests right on it)
  const pillowTop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.045, 0.36), pillowMat);
  pillowTop.position.set(0, 0.578, -0.72);
  pillowTop.receiveShadow = !isSoftwareGl;
  bed.add(pillowTop);

  // Folded crisp white top sheet cuff
  const sheetCuff = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.25, 0.14), sheetTrimMat);
  sheetCuff.position.set(0, 0.4375, -0.37);
  sheetCuff.castShadow = !isSoftwareGl;
  sheetCuff.receiveShadow = !isSoftwareGl;
  bed.add(sheetCuff);

  // Cozy lavender-slate blanket body (z = -0.30 .. +1.0, top strictly at y = 0.5625)
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.25, 1.30), blanketMat);
  blanket.position.set(0, 0.4375, 0.35);
  blanket.castShadow = !isSoftwareGl;
  blanket.receiveShadow = !isSoftwareGl;
  bed.add(blanket);

  bed.visible = false;
  return bed;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(6, 7, 12, 0.85)');
  g.addColorStop(0.55, 'rgba(8, 10, 16, 0.45)');
  g.addColorStop(1, 'rgba(10, 12, 18, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/**
 * Clean neutral-slate studio backdrop matching the tracing board so silhouettes,
 * skirt pleats, white hair layers, and curved legs read with maximum clarity.
 */
function buildStudioEnvironment(scene: THREE.Scene) {
  const floorGeo = new THREE.CircleGeometry(14, 48);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x2a2d3a,
    roughness: 0.94,
    metalness: 0.0,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = !isSoftwareGl;
  scene.add(floor);

  // Subtle concentric calibration grid rings (helps inspect FRONT / SIDE / BACK symmetry)
  const grid = new THREE.GridHelper(10, 20, 0x454a60, 0x35394a);
  grid.position.y = 0.0008;
  const gMat = grid.material as THREE.Material;
  gMat.transparent = true;
  gMat.opacity = 0.28;
  scene.add(grid);

  // Subtle low circular plinth ring right beneath Yuki's feet
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.485, 48),
    new THREE.MeshBasicMaterial({
      color: 0x6f789a,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.0012;
  scene.add(ring);
}

/**
 * Builds four cropped orthographic reference planes from the user's 985x870
 * FRONT / SIDE / BACK tracing sheet (plus a tight FRONT FACE crop for close-up
 * face editing). Every plane is centered at world (0, *, 0) using exact PNG
 * pixel ratios and dynamically perspective-scaled in tick() so it stays 1:1
 * whether placed IN FRONT of the model or BEHIND it.
 */
function buildRefOverlayPlanes(tex: THREE.Texture) {
  const imgW = 985;
  const imgH = 870;
  const refYTop = 96;
  const refYBot = 812;
  const refPxH = refYBot - refYTop; // 716 px == 1.700 m exact
  const fullHeightM = 1.7;

  const makePanel = (
    name: string,
    x0: number,
    x1: number,
    cx: number,
    yTop: number,
    yBot: number
  ) => {
    const pxH = yBot - yTop;
    const pxW = x1 - x0;
    const worldH = (pxH / refPxH) * fullHeightM;
    const worldW = (pxW / refPxH) * fullHeightM;
    const geo = new THREE.PlaneGeometry(worldW, worldH);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    const u0 = x0 / imgW;
    const u1 = x1 / imgW;
    const vTop = 1 - yTop / imgH;
    const vBot = 1 - yBot / imgH;
    // Standard PlaneGeometry vertex UVs: TL(0,1), TR(1,1), BL(0,0), BR(1,0)
    uv.setXY(0, u0, vTop);
    uv.setXY(1, u1, vTop);
    uv.setXY(2, u0, vBot);
    uv.setXY(3, u1, vBot);
    uv.needsUpdate = true;

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.visible = false;
    mesh.renderOrder = 25;

    const shiftX = (((x0 + x1) * 0.5 - cx) / refPxH) * fullHeightM;
    const centerY = ((refYBot - (yTop + yBot) * 0.5) / refPxH) * fullHeightM;
    return { mesh, mat, shiftX, centerY };
  };

  // Exact measured panel centers from PNG scan:
  // FRONT cx = 186.5, SIDE cx = 486.0, BACK cx = 764.5
  const frontP = makePanel('ref_front', 60, 279, 186.5, 96, 812);
  const sideP = makePanel('ref_side', 340, 603, 486.0, 96, 812);
  const backP = makePanel('ref_back', 642, 892, 764.5, 96, 812);
  backP.mesh.rotation.y = Math.PI;
  sideP.mesh.rotation.y = -Math.PI / 2;

  // Dedicated tight FRONT face/head crop right in front of Yuki's face (y ≈ 1.32 .. 1.71 m)
  const faceP = makePanel('ref_face', 96, 277, 186.5, 92, 260);

  const group = new THREE.Group();
  group.name = 'ref_overlay_group';
  group.add(frontP.mesh, sideP.mesh, backP.mesh, faceP.mesh);

  return { group, front: frontP, side: sideP, back: backP, face: faceP };
}

export default function YukiViewport({
  character = 'yuki',
  animation,
  expression,
  autoBlink,
  holdSword,
  windStrength,
  cameraPreset,
  blinkTrigger,
  showRefOverlay,
  refLayer,
  refOpacity,
  explodeAmount,
  partVisibility,
  showSteve = false,
  steveAngleDeg = 0,
  steveDist = 1.65,
  steveOrbit = false,
  outfit,
  showWardrobeProp = false,
  interactTuning = DEFAULT_INTERACT_TUNING,
}: YukiViewportProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const stateRef = useRef({
    character,
    animation,
    expression,
    autoBlink,
    holdSword,
    windStrength,
    cameraPreset,
    manualBlinkLeft: 0,
    showRefOverlay,
    refLayer,
    refOpacity,
    explodeAmount,
    partVisibility: { ...DEFAULT_PART_VISIBILITY, ...partVisibility },
    showSteve,
    steveAngleDeg,
    steveDist,
    steveOrbit,
    outfit: outfit ?? getDefaultOutfit(character === 'sora' ? 'sara' : 'yuki'),
    showWardrobeProp,
    interactTuning,
  });
  const cameraDirtyRef = useRef(false);
  const lastTriggerRef = useRef(blinkTrigger);

  useEffect(() => {
    if (stateRef.current.showRefOverlay !== showRefOverlay) {
      stateRef.current.showRefOverlay = showRefOverlay;
      cameraDirtyRef.current = true;
    }
    stateRef.current.character = character;
    stateRef.current.animation = animation;
    stateRef.current.expression = expression;
    stateRef.current.autoBlink = autoBlink;
    stateRef.current.holdSword = holdSword;
    stateRef.current.windStrength = windStrength;
    stateRef.current.refLayer = refLayer;
    stateRef.current.refOpacity = refOpacity;
    stateRef.current.explodeAmount = explodeAmount;
    stateRef.current.partVisibility = partVisibility;
    stateRef.current.showSteve = showSteve;
    stateRef.current.steveAngleDeg = steveAngleDeg;
    stateRef.current.steveDist = steveDist;
    stateRef.current.steveOrbit = steveOrbit;
    const wardrobeChar = character === 'sora' ? 'sara' : character;
    stateRef.current.outfit = outfit ?? getDefaultOutfit(wardrobeChar);
    stateRef.current.showWardrobeProp = showWardrobeProp;
    stateRef.current.interactTuning = interactTuning;
  }, [
    character,
    animation,
    expression,
    autoBlink,
    holdSword,
    windStrength,
    showRefOverlay,
    refLayer,
    refOpacity,
    explodeAmount,
    partVisibility,
    showSteve,
    steveAngleDeg,
    steveDist,
    steveOrbit,
    outfit,
    showWardrobeProp,
    interactTuning,
  ]);

  useEffect(() => {
    if (stateRef.current.cameraPreset !== cameraPreset) {
      stateRef.current.cameraPreset = cameraPreset;
      cameraDirtyRef.current = true;
    }
  }, [cameraPreset]);

  useEffect(() => {
    if (blinkTrigger !== lastTriggerRef.current) {
      lastTriggerRef.current = blinkTrigger;
      stateRef.current.manualBlinkLeft = 0.24;
    }
  }, [blinkTrigger]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    const bgHex = 0x222531;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.065);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      34,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.08,
      50
    );
    camera.position.set(0.0, 0.82, 3.85);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.78, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 0.75;
    controls.maxDistance = 6.5;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minPolarAngle = 0.15;
    controls.update();

    const onControlsStart = () => {
      cameraDirtyRef.current = false;
    };
    controls.addEventListener('start', onControlsStart);

    // 3-point contrasty neutral studio lighting rig (rich shadows between hair blocks & folds!)
    const hemi = new THREE.HemisphereLight(0xe4e2f2, 0x262235, 0.54);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff2ec, 1.32);
    keyLight.position.set(2.8, 5.2, 3.9);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -2.2;
      keyLight.shadow.camera.right = 2.2;
      keyLight.shadow.camera.top = 2.4;
      keyLight.shadow.camera.bottom = -1.0;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.015;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xaab5de, 0.34);
    fillLight.position.set(-3.5, 2.0, 2.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xc8cff2, 0.62);
    rimLight.position.set(-2.0, 3.6, -4.0);
    scene.add(rimLight);

    buildStudioEnvironment(scene);

    const shadowTex = createContactShadowTexture();
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.0014;
    scene.add(contactShadow);

    // Crisp per-foot grounded contact shadows right beneath both flat soles!
    const footShadowGeo = new THREE.PlaneGeometry(0.21, 0.30);
    const footShadowMatL = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    const footShadowMatR = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    const footShadowL = new THREE.Mesh(footShadowGeo, footShadowMatL);
    footShadowL.rotation.x = -Math.PI / 2;
    footShadowL.position.y = 0.0018;
    scene.add(footShadowL);

    const footShadowR = new THREE.Mesh(footShadowGeo, footShadowMatR);
    footShadowR.rotation.x = -Math.PI / 2;
    footShadowR.position.y = 0.0018;
    scene.add(footShadowR);
    const _footPosL = new THREE.Vector3();
    const _footPosR = new THREE.Vector3();

    // Generate crisp 64x64 HD anime face textures for both Yuki and Sora
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const buildFaceTextureMap = (canvases: Record<FaceExpressionId, HTMLCanvasElement>) => {
      const map = {} as Record<FaceExpressionId, THREE.CanvasTexture>;
      (Object.keys(canvases) as FaceExpressionId[]).forEach((id) => {
        const t = new THREE.CanvasTexture(canvases[id]);
        t.magFilter = THREE.NearestFilter;
        t.minFilter = THREE.NearestFilter;
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = maxAniso;
        map[id] = t;
      });
      return map;
    };

    const yukiFaces = buildFaceTextureMap(generateAllTextureCanvases().faces);
    const soraFaces = buildFaceTextureMap(generateSoraFaceCanvases());
    const hanaFaces = buildFaceTextureMap(generateHanaFaceCanvases());
    const lunaFaces = buildFaceTextureMap(generateLunaFaceCanvases());

    const getFaceSet = (id: CharacterId) =>
      id === 'sora' ? soraFaces : id === 'hana' ? hanaFaces : id === 'luna' ? lunaFaces : yukiFaces;
    const createRigFor = (id: CharacterId, faceTex: THREE.Texture) =>
      id === 'sora'
        ? buildSculptedSoraRig(faceTex, !isSoftwareGl)
        : id === 'hana'
          ? buildSculptedHanaRig(faceTex, !isSoftwareGl)
          : id === 'luna'
            ? buildSculptedLunaRig(faceTex, !isSoftwareGl)
            : buildSculptedYukiRig(faceTex, !isSoftwareGl);

    const sword = buildVoxelSword();

    // Active character rig state (swaps live without tearing down WebGL context!)
    let activeChar: CharacterId = stateRef.current.character;
    let faceTextures = getFaceSet(activeChar);
    let rig: YukiRig = createRigFor(activeChar, faceTextures.idle);
    scene.add(rig.root);
    rig.swordAnchor.add(sword);
    let phys = new YukiPhysicsState(rig);

    // Optional orthographic Reference Tracing Overlay (Yuki sheet only)
    const refTex = new THREE.TextureLoader().load(
      '/assets/aistudio/white_companion_reference_tracing_board_cd488ef1.png'
    );
    refTex.colorSpace = THREE.SRGBColorSpace;
    const refOverlay = buildRefOverlayPlanes(refTex);
    scene.add(refOverlay.group);

    // Minecraft-style bed prop (1.0 x 0.5625 x 2.0 m) shown during bed_sleep
    const bedProp = buildMinecraftBed();
    scene.add(bedProp);

    // Floating animated "Z" sleep glyphs shown above head during bed_sleep
    const sleepZCanvas = document.createElement('canvas');
    sleepZCanvas.width = 128;
    sleepZCanvas.height = 128;
    const zCtx = sleepZCanvas.getContext('2d');
    if (zCtx) {
      zCtx.clearRect(0, 0, 128, 128);
      zCtx.font = 'bold 92px "Nunito", "Segoe UI", sans-serif';
      zCtx.textAlign = 'center';
      zCtx.textBaseline = 'middle';
      zCtx.lineJoin = 'round';
      zCtx.lineWidth = 14;
      zCtx.strokeStyle = 'rgba(42, 46, 78, 0.85)';
      zCtx.strokeText('Z', 64, 68);
      zCtx.fillStyle = '#eef2ff';
      zCtx.fillText('Z', 64, 68);
    }
    const sleepZTex = new THREE.CanvasTexture(sleepZCanvas);
    sleepZTex.colorSpace = THREE.SRGBColorSpace;
    const sleepZSprites: THREE.Sprite[] = [];
    const sleepZGroup = new THREE.Group();
    sleepZGroup.visible = false;
    scene.add(sleepZGroup);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.SpriteMaterial({
        map: sleepZTex,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      const spr = new THREE.Sprite(mat);
      sleepZSprites.push(spr);
      sleepZGroup.add(spr);
    }
    const _headSleepPos = new THREE.Vector3();

    // 2-block-tall Minecraft wardrobe prop positioned neatly to the side when toggled
    const wardrobeProp = buildMinecraftWardrobeBlock(isSoftwareGl);
    wardrobeProp.position.set(-1.15, 0, -0.35);
    wardrobeProp.rotation.y = 0.28;
    wardrobeProp.visible = false;
    scene.add(wardrobeProp);

    // Classic Minecraft Steve companion rig + contact shadow
    const steve = buildSteveRig(!isSoftwareGl);
    steve.root.visible = false;
    scene.add(steve.root);
    const steveShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.75, 0.75),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      })
    );
    steveShadow.rotation.x = -Math.PI / 2;
    steveShadow.position.y = 0.0014;
    steveShadow.visible = false;
    scene.add(steveShadow);
    const _steveHeadWorld = new THREE.Vector3();
    let steveOrbitRad = (stateRef.current.steveAngleDeg * Math.PI) / 180;
    let stevePrevX = 0;
    let stevePrevZ = 1.4;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let animElapsed = 0;
    let prevAnim: AnimationId = stateRef.current.animation;
    let blinkCountdown = 2.6;
    let blinkActive = 0;
    let currentFace: FaceExpressionId = 'idle';

    function setFace(id: FaceExpressionId) {
      if (currentFace === id) return;
      currentFace = id;
      rig.faceMat.map = faceTextures[id];
      rig.faceMat.needsUpdate = true;
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const st = stateRef.current;
      if (st.character !== activeChar) {
        scene.remove(rig.root);
        rig.swordAnchor.remove(sword);
        rig.dispose();

        activeChar = st.character;
        faceTextures = getFaceSet(activeChar);
        rig = createRigFor(activeChar, faceTextures.idle);
        scene.add(rig.root);
        rig.swordAnchor.add(sword);
        phys = new YukiPhysicsState(rig);
        currentFace = 'idle';
        animElapsed = 0;
      }

      if (st.animation !== prevAnim) {
        prevAnim = st.animation;
        animElapsed = 0;
      }
      animElapsed += dt;

      // Smooth damped camera preset transitions (dead-center alignment for 1:1 foreground/background overlay!)
      if (cameraDirtyRef.current) {
        if (st.cameraPreset === 'face') {
          _camTarget.set(0, st.showRefOverlay ? 1.465 : 1.465, 0.04);
          _camPos.set(st.showRefOverlay ? 0.0 : 0.04, 1.465, 0.96);
        } else if (st.cameraPreset === 'side') {
          // Camera at -X looks toward +X so Yuki's front (+Z) faces RIGHT matching SIDE reference sheet
          _camTarget.set(0, st.showRefOverlay ? 0.85 : 0.78, 0);
          _camPos.set(-3.85, st.showRefOverlay ? 0.85 : 0.82, 0.0);
        } else if (st.cameraPreset === 'back') {
          _camTarget.set(0, st.showRefOverlay ? 0.85 : 0.78, 0);
          _camPos.set(0.0, st.showRefOverlay ? 0.85 : 0.82, -3.85);
        } else {
          _camTarget.set(0, st.showRefOverlay ? 0.85 : 0.78, 0);
          _camPos.set(0.0, st.showRefOverlay ? 0.85 : 0.82, 3.85);
        }
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPos.x, 6.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPos.y, 6.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPos.z, 6.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camTarget.x, 6.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camTarget.y, 6.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camTarget.z, 6.5, dt);
        if (camera.position.distanceTo(_camPos) < 0.015) {
          cameraDirtyRef.current = false;
        }
      }
      controls.update();

      // Update foreground/background orthographic reference planes dynamically so scale stays 1:1
      const inFront = st.refLayer === 'front';
      const applyOverlayPlane = (
        panel: ReturnType<typeof buildRefOverlayPlanes>['front'],
        visible: boolean,
        axis: 'front' | 'side' | 'back' | 'face'
      ) => {
        panel.mesh.visible = visible;
        if (!visible) return;

        panel.mat.opacity = st.refOpacity;
        panel.mat.depthTest = !inFront;
        panel.mesh.renderOrder = inFront ? 25 : 0;

        // Place plane cleanly in front of or behind the model along the active view axis
        const distFromOrigin = axis === 'face' ? 0.24 : 0.40;
        const offset = inFront ? distFromOrigin : -distFromOrigin;
        const camY = camera.position.y;
        const camDist =
          axis === 'side'
            ? Math.max(0.65, Math.abs(camera.position.x))
            : axis === 'back'
              ? Math.max(0.65, -camera.position.z)
              : Math.max(0.55, camera.position.z);
        // Perspective compensation keeps the reference locked 1:1 against the model center
        // (and against the front face quad z≈+0.113 m for the dedicated close-up face overlay!)
        const faceZ = 0.113;
        const scale =
          axis === 'face'
            ? THREE.MathUtils.clamp(
                (camDist - (inFront ? 0.24 : -0.18)) / Math.max(0.25, camDist - faceZ),
                0.35,
                1.55
              )
            : THREE.MathUtils.clamp((camDist - offset) / camDist, 0.55, 1.55);

        panel.mesh.scale.setScalar(scale);
        const effCenterY = camY + (panel.centerY - camY) * scale;

        if (axis === 'front') {
          panel.mesh.position.set(panel.shiftX * scale, effCenterY, offset);
        } else if (axis === 'side') {
          panel.mesh.position.set(-offset, effCenterY, panel.shiftX * scale);
        } else if (axis === 'back') {
          panel.mesh.position.set(-panel.shiftX * scale, effCenterY, -offset);
        } else {
          // Dedicated close-up face reference sits right in front of the face quad (z ≈ +0.115 m)
          const faceOffset = inFront ? 0.24 : -0.18;
          panel.mesh.position.set(panel.shiftX * scale, effCenterY, faceOffset);
        }
      };

      const isYuki = activeChar === 'yuki';
      applyOverlayPlane(refOverlay.front, isYuki && st.showRefOverlay && st.cameraPreset === 'full', 'front');
      applyOverlayPlane(refOverlay.side, isYuki && st.showRefOverlay && st.cameraPreset === 'side', 'side');
      applyOverlayPlane(refOverlay.back, isYuki && st.showRefOverlay && st.cameraPreset === 'back', 'back');
      applyOverlayPlane(refOverlay.face, isYuki && st.showRefOverlay && st.cameraPreset === 'face', 'face');

      sword.visible = st.holdSword || st.animation === 'attack';

      // Auto-blinking & expression state machine
      let blinkFace: FaceExpressionId | null = null;
      if (st.manualBlinkLeft > 0) {
        st.manualBlinkLeft = Math.max(0, st.manualBlinkLeft - dt);
        const p = 1 - st.manualBlinkLeft / 0.24;
        blinkFace = p > 0.25 && p < 0.72 ? 'blink_closed' : 'blink_half';
      } else if (st.autoBlink) {
        if (blinkActive > 0) {
          blinkActive = Math.max(0, blinkActive - dt);
          const p = 1 - blinkActive / 0.22;
          blinkFace = p > 0.22 && p < 0.75 ? 'blink_closed' : 'blink_half';
        } else {
          blinkCountdown -= dt;
          if (blinkCountdown <= 0) {
            blinkActive = 0.22;
            blinkCountdown = 2.4 + Math.random() * 2.8;
          }
        }
      }

      let desiredFace: FaceExpressionId = 'idle';
      if (st.expression === 'auto') {
        if (st.animation === 'attack') desiredFace = 'combat';
        else if (
          st.animation === 'wave' ||
          st.animation === 'jump' ||
          st.animation === 'twirl' ||
          st.animation === 'headpat'
        )
          desiredFace = 'happy';
        else if (
          st.animation === 'hug' ||
          st.animation === 'spank' ||
          st.animation === 'squeeze' ||
          st.animation === 'thigh_stroke'
        )
          desiredFace = 'shy';
        else if (st.animation === 'takeoff_shoes') desiredFace = 'shy';
        else if (st.animation === 'takeoff_stockings') {
          const cy = (animElapsed / 18.5) % 1.0;
          desiredFace = cy >= 0.86 ? 'happy' : 'shy';
        } else if (st.animation === 'sit') {
          const mood = getSitContextMood(elapsed);
          if (mood === 'swing_both') desiredFace = 'happy';
          else if (mood === 'still') desiredFace = 'sleepy';
          else desiredFace = 'idle';
        } else if (st.animation === 'bed_sleep') {
          desiredFace = 'blink_closed';
        } else if (st.animation === 'idle') {
          const mood = getIdleContextMood(elapsed);
          if (mood === 'hands_back' || mood === 'shy_glance') desiredFace = 'shy';
          else if (mood === 'stretch') desiredFace = 'sleepy';
          else desiredFace = 'idle';
        }
        if (blinkFace && desiredFace !== 'happy' && desiredFace !== 'combat' && desiredFace !== 'blink_closed') {
          desiredFace = blinkFace;
        }
      } else {
        desiredFace = blinkFace && st.expression === 'idle' ? blinkFace : st.expression;
      }
      setFace(desiredFace);

      // Hold clean symmetric orthographic pose when tracing 1:1 with Подкладка or exploding parts
      const alignNeutral =
        (isYuki && st.showRefOverlay && st.animation === 'idle') || st.explodeAmount > 0.02;

      // Update classic Minecraft Steve position, walk swing, or exact 4-mode interaction poses!
      const isInteract =
        (st.animation === 'hug' ||
          st.animation === 'headpat' ||
          st.animation === 'spank' ||
          st.animation === 'squeeze' ||
          st.animation === 'thigh_stroke') &&
        !alignNeutral;
      const steveActive = (st.showSteve || isInteract) && !alignNeutral;
      steve.root.visible = steveActive;
      steveShadow.visible = steveActive;
      let steveSpeed = 0;

      if (steveActive) {
        let targetX = 0;
        let targetZ = 1.4;
        let targetRy = Math.PI;
        if (isInteract) {
          const tune = st.interactTuning[st.animation as keyof InteractTuningMap];
          targetX = 0.0;
          targetZ = tune.dist;
          targetRy = Math.PI;
        } else {
          if (st.steveOrbit) {
            steveOrbitRad += dt * 0.55;
          } else {
            steveOrbitRad = (st.steveAngleDeg * Math.PI) / 180;
          }
          targetX = Math.sin(steveOrbitRad) * st.steveDist;
          targetZ = Math.cos(steveOrbitRad) * st.steveDist;
          targetRy = Math.atan2(-targetX, -targetZ);
        }

        steve.root.position.x = THREE.MathUtils.damp(steve.root.position.x, targetX, isInteract ? 16 : 5.5, dt);
        steve.root.position.z = THREE.MathUtils.damp(steve.root.position.z, targetZ, isInteract ? 16 : 5.5, dt);
        const dxS = steve.root.position.x - stevePrevX;
        const dzS = steve.root.position.z - stevePrevZ;
        steveSpeed = Math.hypot(dxS, dzS) / Math.max(0.001, dt);
        stevePrevX = steve.root.position.x;
        stevePrevZ = steve.root.position.z;

        // Shortest-arc yaw smoothing
        let dRy = targetRy - steve.root.rotation.y;
        while (dRy > Math.PI) dRy -= Math.PI * 2;
        while (dRy < -Math.PI) dRy += Math.PI * 2;
        steve.root.rotation.y += dRy * Math.min(1, dt * (isInteract ? 16 : 6.5));

        if (isInteract) {
          const tune = st.interactTuning[st.animation as keyof InteractTuningMap];
          steve.leftLeg.rotation.set(0, 0, 0);
          steve.rightLeg.rotation.set(0, 0, 0);
          if (st.animation === 'hug') {
            const sq = Math.pow(0.5 + 0.5 * Math.sin(elapsed * 1.9), 1.35);
            const swayH = Math.sin(elapsed * 1.2);
            steve.setMcBody(tune.bodyPitch + sq * 0.03);
            steve.setMcArm(steve.rightArm, tune.armPitch - sq * 0.055, -tune.armYaw - sq * 0.04, tune.armRoll);
            steve.setMcArm(steve.leftArm, tune.armPitch - sq * 0.055, tune.armYaw + sq * 0.04, -tune.armRoll);
            steve.head.rotation.set(-0.15 - sq * 0.025, -0.18 + swayH * 0.05, -0.05);
          } else if (st.animation === 'headpat') {
            const pat = Math.sin(elapsed * 4.0);
            const sweep = Math.sin(elapsed * 2.0);
            steve.setMcBody(tune.bodyPitch);
            steve.setMcArm(steve.rightArm, tune.armPitch + pat * 0.075, tune.armYaw, tune.armRoll + sweep * 0.09);
            steve.setMcArm(steve.leftArm, 0, 0, 0);
            steve.head.rotation.set(0.10, sweep * 0.05, 0);
          } else if (st.animation === 'spank') {
            const u = (elapsed / 1.8) % 1.0; // exact 36-tick cycle
            const strike =
              u < 0.27
                ? -Math.sin((u / 0.27) * Math.PI * 0.5) * 0.72
                : u < 0.42
                  ? Math.sin(((u - 0.27) / 0.15) * Math.PI * 0.5) * 1.15
                  : Math.cos(((u - 0.42) / 0.22) * Math.PI * 0.5) * 1.15 * Math.max(0, 1 - (u - 0.42) / 0.22);
            const fwd = Math.max(0, strike);
            steve.setMcBody(tune.bodyPitch * Math.max(0.18, fwd));
            steve.setMcArm(steve.rightArm, tune.armPitch - strike * 0.24, tune.armYaw - fwd * 0.04, tune.armRoll);
            steve.setMcArm(steve.leftArm, 0, 0, 0);
            steve.head.rotation.set(0.24 + fwd * 0.04, 0, 0);
          } else if (st.animation === 'squeeze') {
            const sqWave = 0.5 + 0.5 * Math.sin(elapsed * 1.9);
            const pressHold = THREE.MathUtils.smoothstep(sqWave, 0.18, 0.82);
            steve.setMcBody(tune.bodyPitch + pressHold * 0.014);
            steve.setMcArm(steve.rightArm, tune.armPitch - pressHold * 0.042, -tune.armYaw, -tune.armRoll);
            steve.setMcArm(steve.leftArm, tune.armPitch - pressHold * 0.042, tune.armYaw, tune.armRoll);
            steve.head.rotation.set(0.12 + pressHold * 0.02, 0, 0);
          } else if (st.animation === 'thigh_stroke') {
            // Smooth romantic one-knee kneel with silky vertical bare-thigh caress (exact 64-tick cycle)
            const P = 1.80 / 32;
            const u = (elapsed / 3.2) % 1.0;
            const stroke =
              u < 0.42
                ? 0.5 - 0.5 * Math.cos((u / 0.42) * Math.PI)
                : u < 0.62
                  ? 0.96 + 0.04 * Math.sin(((u - 0.42) / 0.20) * Math.PI * 2.0)
                  : u < 0.94
                    ? 0.5 + 0.5 * Math.cos(((u - 0.62) / 0.32) * Math.PI)
                    : 0;
            steve.root.position.y = THREE.MathUtils.damp(steve.root.position.y, -0.28, 12, dt);
            steve.head.position.set(0, 23.6 * P, 0.045);
            steve.rightArm.position.set(-5 * P, 22.2 * P, 0.045);
            steve.leftArm.position.set(5 * P, 22.2 * P, 0.045);
            steve.rightLeg.rotation.set(-0.88, 0, 0);
            steve.leftLeg.rotation.set(1.02, 0, 0);
            steve.setMcBody(tune.bodyPitch + stroke * 0.025);
            // Right hand glides softly from stocking cuff UP across bare thigh right under pleated skirt edge!
            steve.setMcArm(
              steve.rightArm,
              tune.armPitch - stroke * 0.28,
              tune.armYaw + stroke * 0.04,
              tune.armRoll
            );
            // Left hand tenderly steadies her outer right thigh/stocking edge
            steve.setMcArm(steve.leftArm, -1.04 - stroke * 0.02, 0.24, -0.04);
            // Head looks warmly straight UP into Yuki's blushing eyes
            steve.head.rotation.set(-0.34 - stroke * 0.025, 0.04, 0);
          }
        } else {
          // Classic Steve walk swing when orbiting or moving, calm breathing stand otherwise
          const P = 1.80 / 32;
          steve.root.position.y = THREE.MathUtils.damp(steve.root.position.y, 0, 12, dt);
          steve.head.position.set(0, 24 * P, 0);
          steve.rightArm.position.set(-5 * P, 22 * P, 0);
          steve.leftArm.position.set(5 * P, 22 * P, 0);
          steve.setMcBody(0);
          steve.leftArm.rotation.order = 'XYZ';
          steve.rightArm.rotation.order = 'XYZ';
          const walkAmt = THREE.MathUtils.clamp(steveSpeed / 0.45, 0, 1);
          const sw = Math.sin(elapsed * 7.2) * 0.52 * walkAmt;
          steve.leftArm.rotation.set(sw, 0, 0.04);
          steve.rightArm.rotation.set(-sw, 0, -0.04);
          steve.leftLeg.rotation.x = -sw * 0.85;
          steve.rightLeg.rotation.x = sw * 0.85;
          steve.head.rotation.set(0, Math.sin(elapsed * 0.6) * 0.08 * (1 - walkAmt), 0);
        }
        if (isInteract && st.animation !== 'thigh_stroke') {
          const P = 1.80 / 32;
          steve.root.position.y = THREE.MathUtils.damp(steve.root.position.y, 0, 12, dt);
          steve.head.position.set(0, 24 * P, 0);
          steve.rightArm.position.set(-5 * P, 22 * P, 0);
          steve.leftArm.position.set(5 * P, 22 * P, 0);
        }

        steveShadow.position.x = steve.root.position.x;
        steveShadow.position.z = steve.root.position.z;
        steve.root.updateMatrixWorld(true);
        steve.headMarker.getWorldPosition(_steveHeadWorld);
      }

      // Evaluate fluid anime pose + step hierarchical spring physics, floor-lock & thigh-skirt collisions
      const isBedAnim = st.animation === 'bed_sleep';
      bedProp.visible = isBedAnim && !alignNeutral;
      wardrobeProp.visible = Boolean(st.showWardrobeProp) && !alignNeutral;
      const poseTime =
        st.animation === 'takeoff_shoes' ||
        st.animation === 'takeoff_stockings' ||
        st.animation === 'sit' ||
        isBedAnim
          ? animElapsed
          : elapsed;
      const pose = evaluateAnimePose(
        st.animation,
        poseTime,
        alignNeutral,
        st.interactTuning,
        activeChar === 'hana'
      );
      // Update part visibility & explode offsets FIRST so physics grounding and shoe slip offsets stay intact
      applyPartInspection(rig, phys, st.explodeAmount, st.partVisibility, dt);
      if (!alignNeutral && st.outfit) {
        const wChar = activeChar === 'sora' ? 'sara' : activeChar;
        applyWardrobeToRig(rig, wChar, st.outfit);
      }
      updateYukiRigPhysics(
        rig,
        phys,
        pose,
        dt,
        poseTime,
        st.windStrength,
        st.animation,
        alignNeutral,
        {
          targetWorldPos: steveActive ? _steveHeadWorld : null,
          enabled: steveActive,
          activeHug: isInteract,
        }
      );
      contactShadow.scale.setScalar(pose.shadowScale);

      // Pin crisp dark shadows directly beneath both active soles (sneaker or bare/stocking foot)
      const lHasShoe = rig.leftShoeGroup.visible && !phys.leftShoeDetached;
      const rHasShoe = rig.rightShoeGroup.visible && !phys.rightShoeDetached;
      (lHasShoe ? rig.leftSoleMarker : rig.leftBareSoleMarker).getWorldPosition(_footPosL);
      (rHasShoe ? rig.rightSoleMarker : rig.rightBareSoleMarker).getWorldPosition(_footPosR);
      footShadowL.position.x = _footPosL.x;
      footShadowL.position.z = _footPosL.z;
      footShadowL.material.opacity = THREE.MathUtils.clamp(0.92 - Math.max(0, _footPosL.y) * 2.2, 0.15, 0.92);
      footShadowR.position.x = _footPosR.x;
      footShadowR.position.z = _footPosR.z;
      footShadowR.material.opacity = THREE.MathUtils.clamp(0.92 - Math.max(0, _footPosR.y) * 2.2, 0.15, 0.92);

      // Floating Z letters gently rising above the sleeping companion's head
      const showSleepZ = isBedAnim && !alignNeutral;
      sleepZGroup.visible = showSleepZ;
      if (showSleepZ) {
        rig.head.getWorldPosition(_headSleepPos);
        for (let i = 0; i < sleepZSprites.length; i++) {
          const spr = sleepZSprites[i];
          const phase = ((elapsed * 0.42) + i / sleepZSprites.length) % 1;
          const sway = Math.sin(phase * Math.PI * 2 + i * 1.4) * 0.08;
          spr.position.set(
            _headSleepPos.x + 0.14 + phase * 0.22 + sway,
            _headSleepPos.y + 0.18 + phase * 0.68,
            _headSleepPos.z - 0.04 + Math.cos(phase * Math.PI * 2 + i) * 0.04
          );
          const sc = 0.10 + phase * 0.14;
          spr.scale.set(sc, sc, 1);
          const fade = phase < 0.2 ? phase / 0.2 : phase > 0.72 ? (1 - phase) / 0.28 : 1;
          (spr.material as THREE.SpriteMaterial).opacity = THREE.MathUtils.clamp(fade * 0.92, 0, 1);
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      rig.dispose();
      steve.dispose();
      shadowTex.dispose();
      sleepZTex.dispose();
      sleepZSprites.forEach((s) => (s.material as THREE.SpriteMaterial).dispose());
      refTex.dispose();
      Object.values(yukiFaces).forEach((t) => t.dispose());
      Object.values(soraFaces).forEach((t) => t.dispose());
      Object.values(hanaFaces).forEach((t) => t.dispose());
      Object.values(lunaFaces).forEach((t) => t.dispose());
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full h-full cursor-grab active:cursor-grabbing"
      aria-label="Интерактивная 3D тест-сцена моделей Юки и Сары с физикой юбки и волос"
    />
  );
}
