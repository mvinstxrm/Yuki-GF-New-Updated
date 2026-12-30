/**
 * Classic blocky Minecraft Steve rig (authentic 1.80 m proportions)
 * with pixel-crisp nearest-neighbor painted CanvasTexture skin,
 * articulated head, arms, and legs for proximity tracking & hug animations.
 */

import * as THREE from 'three';

export interface SteveRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  headMarker: THREE.Object3D;
  chestMarker: THREE.Object3D;
  setMcArm: (arm: THREE.Group, pitch: number, yaw: number, roll: number) => void;
  setMcBody: (pitch: number) => void;
  dispose: () => void;
}

function makePixelFaceTexture(drawFn: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 8;
  const ctx = c.getContext('2d')!;
  drawFn(ctx);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

function buildSteveFaceTexture(): THREE.CanvasTexture {
  return makePixelFaceTexture((ctx) => {
    // Base warm tanned skin
    ctx.fillStyle = '#b98967';
    ctx.fillRect(0, 0, 8, 8);
    // Subtle cheek/skin noise
    ctx.fillStyle = '#ad7c59';
    ctx.fillRect(0, 6, 8, 2);
    ctx.fillStyle = '#c29270';
    ctx.fillRect(1, 3, 2, 1);
    ctx.fillRect(5, 3, 2, 1);
    // Classic brown hair bangs across top
    ctx.fillStyle = '#4b311e';
    ctx.fillRect(0, 0, 8, 2);
    ctx.fillRect(0, 2, 1, 1);
    ctx.fillRect(7, 2, 1, 1);
    ctx.fillStyle = '#3b2516';
    ctx.fillRect(2, 0, 4, 1);
    // Classic Steve eyes (row 4: white sclera + iconic indigo-purple iris)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(1, 4, 1, 1);
    ctx.fillRect(6, 4, 1, 1);
    ctx.fillStyle = '#4c469b';
    ctx.fillRect(2, 4, 1, 1);
    ctx.fillRect(5, 4, 1, 1);
    // Nose
    ctx.fillStyle = '#9c6e50';
    ctx.fillRect(3, 5, 2, 1);
    // Classic goatee/smile
    ctx.fillStyle = '#5a3a26';
    ctx.fillRect(2, 6, 1, 1);
    ctx.fillRect(5, 6, 1, 1);
    ctx.fillRect(3, 7, 2, 1);
    ctx.fillStyle = '#7e5339';
    ctx.fillRect(3, 6, 2, 1);
  });
}

function buildSteveTorsoFrontTexture(): THREE.CanvasTexture {
  return makePixelFaceTexture((ctx) => {
    // Iconic cyan/teal Minecraft Steve shirt
    ctx.fillStyle = '#2ea3a8';
    ctx.fillRect(0, 0, 8, 8);
    ctx.fillStyle = '#268b90';
    ctx.fillRect(0, 6, 8, 2);
    ctx.fillStyle = '#37b6bc';
    ctx.fillRect(1, 1, 6, 2);
    // V-neck collar showing Steve's skin
    ctx.fillStyle = '#b98967';
    ctx.fillRect(3, 0, 2, 1);
    ctx.fillStyle = '#ad7c59';
    ctx.fillRect(3, 1, 2, 1);
    // Slight dark edge where tucked shirt meets jeans
    ctx.fillStyle = '#3c4396';
    ctx.fillRect(6, 7, 2, 1);
  });
}

export function buildSteveRig(castShadow: boolean): SteveRig {
  const disposables: { dispose: () => void }[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  // Authentic Minecraft scale: 1 pixel = 1/16 block = 0.05625 m -> total height = 32 px = 1.80 m
  const P = 1.80 / 32; // 0.05625 m

  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb98967, roughness: 0.88, metalness: 0 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b311e, roughness: 0.92, metalness: 0 }));
  const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2ea3a8, roughness: 0.86, metalness: 0 }));
  const jeansMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x45469e, roughness: 0.90, metalness: 0 }));
  const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x62636a, roughness: 0.92, metalness: 0 }));

  const faceTex = trackTex(buildSteveFaceTexture());
  const faceMat = trackMat(new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.86, metalness: 0 }));

  const torsoFrontTex = trackTex(buildSteveTorsoFrontTexture());
  const torsoFrontMat = trackMat(new THREE.MeshStandardMaterial({ map: torsoFrontTex, roughness: 0.86, metalness: 0 }));

  const root = new THREE.Group();
  root.name = 'steve_root';

  // Legs (12 px tall = 0.675 m, hip pivot at y = 12 * P)
  const buildLeg = (side: -1 | 1) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 2 * P, 12 * P, 0);
    root.add(legPivot);

    const jeans = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4 * P, 10 * P, 4 * P)), jeansMat);
    jeans.position.set(0, -5 * P, 0);
    legPivot.add(jeans);

    const shoe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.02 * P, 2 * P, 4.02 * P)), shoeMat);
    shoe.position.set(0, -11 * P, 0);
    legPivot.add(shoe);

    return legPivot;
  };
  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  // Torso (8 x 12 x 4 px = 0.45 x 0.675 x 0.225 m), pivot at y = 24 * P matching vanilla MC BipedEntityModel
  const body = new THREE.Group();
  body.position.set(0, 24 * P, 0);
  root.add(body);

  const torsoMats = [shirtMat, shirtMat, shirtMat, jeansMat, torsoFrontMat, shirtMat];
  const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8 * P, 12 * P, 4 * P)), torsoMats);
  torso.position.set(0, -6 * P, 0);
  body.add(torso);

  // Arms (4 x 12 x 4 px), exact vanilla MC BipedEntityModel pivot (±5 * P, 22 * P)
  const buildArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 5 * P, 22 * P, 0);
    root.add(armPivot);

    const sleeve = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4 * P, 4.5 * P, 4 * P)), shirtMat);
    sleeve.position.set(0, -0.25 * P, 0);
    armPivot.add(sleeve);

    const skin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4 * P, 7.5 * P, 4 * P)), skinMat);
    skin.position.set(0, -6.25 * P, 0);
    armPivot.add(skin);

    return armPivot;
  };
  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  // Head (8 x 8 x 8 px = 0.45 m cube, neck pivot at y = 24 * P)
  const head = new THREE.Group();
  head.position.set(0, 24 * P, 0);
  root.add(head);

  const headMats = [hairMat, hairMat, hairMat, skinMat, faceMat, hairMat];
  const headMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8 * P, 8 * P, 8 * P)), headMats);
  headMesh.position.set(0, 4 * P, 0);
  head.add(headMesh);

  // Markers for Yuki's eye/head tracking & hug target!
  const headMarker = new THREE.Object3D();
  headMarker.position.set(0, 4.2 * P, 2 * P);
  head.add(headMarker);

  const chestMarker = new THREE.Object3D();
  chestMarker.position.set(0, 20.5 * P, 2.2 * P);
  root.add(chestMarker);

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = castShadow;
      obj.receiveShadow = castShadow;
    }
  });

  // Convert vanilla Minecraft BipedEntityModel Z-Y-X Euler angles to Three.js (+Y up, +Z front)
  const setMcArm = (arm: THREE.Group, pitch: number, yaw: number, roll: number) => {
    arm.rotation.order = 'ZYX';
    arm.rotation.set(pitch, -yaw, -roll);
  };
  const setMcBody = (pitch: number) => {
    body.rotation.order = 'ZYX';
    body.rotation.set(pitch, 0, 0);
  };

  return {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    headMarker,
    chestMarker,
    setMcArm,
    setMcBody,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
