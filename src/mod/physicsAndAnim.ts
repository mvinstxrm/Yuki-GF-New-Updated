/**
 * Natural hierarchical anime animation engine + second-order spring physics
 * + watertight 14-pleat cloth skirt with exact thigh-capsule collision
 * + smooth damped exploded-view / modular part inspection solver.
 *
 * Key naturalness upgrades:
 *   - Per-joint hierarchical follow-through damping (pelvis leads, spine/chest
 *     follow, shoulders/arms/wrists/neck/head lag naturally with organic phase!)
 *   - Hand/wrist rotation channels & full ankle heel-to-toe roll
 *   - Double-bounce feminine walk cycle with Trendelenburg hip drop & knee passing flex
 *   - 4-phase anticipation -> snap -> recoil -> settle attack & jump arcs
 *   - Spotter-turn pirouette twirl & serene breathing contrapposto idle
 *   - Zero-offset neutral inspection pose when comparing 1:1 with the reference sheet
 */

import * as THREE from 'three';
import { type PartVisibilityMap, type YukiRig } from './sculptedRig';

export type AnimationId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'attack'
  | 'sit'
  | 'wave'
  | 'jump'
  | 'twirl'
  | 'takeoff_shoes'
  | 'takeoff_stockings'
  | 'hug'
  | 'headpat'
  | 'spank'
  | 'squeeze'
  | 'thigh_stroke'
  | 'bed_sleep';

export type InteractionAnimId = 'hug' | 'headpat' | 'spank' | 'squeeze' | 'thigh_stroke';

export interface InteractionTuning {
  dist: number;
  armPitch: number;
  armYaw: number;
  armRoll: number;
  bodyPitch: number;
  girlLean: number;
}

export type InteractTuningMap = Record<InteractionAnimId, InteractionTuning>;

export const DEFAULT_INTERACT_TUNING: InteractTuningMap = {
  hug: { dist: 0.45, armPitch: -1.16, armYaw: 0.24, armRoll: 0.04, bodyPitch: 0.14, girlLean: 0.14 },
  headpat: { dist: 0.46, armPitch: -2.5, armYaw: -0.22, armRoll: 0.28, bodyPitch: 0.08, girlLean: 0.14 },
  spank: { dist: 0.56, armPitch: -0.58, armYaw: -0.4, armRoll: 0.04, bodyPitch: 0.14, girlLean: 0.28 },
  squeeze: { dist: 0.67, armPitch: -1.44, armYaw: 0.38, armRoll: 0.0, bodyPitch: 0.04, girlLean: 0.0 },
  thigh_stroke: { dist: 0.80, armPitch: -0.96, armYaw: -0.21, armRoll: 0.04, bodyPitch: 0.22, girlLean: 0.08 },
};

export type IdleMood = 'calm' | 'hands_back' | 'stretch' | 'look_around' | 'shy_glance';
export type SitMood = 'swing_alt' | 'swing_both' | 'still' | 'look';

/**
 * Irregular organic glance down at her own chest, then raising her eyes back up.
 * Uses varying cycle intervals (4.2s..11.2s) and hold durations (1.1s..1.9s) so it never feels robotic.
 */
export function getChestGlance(t: number, seed = 1): { weight: number; side: number } {
  const hash = (n: number) => {
    const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  let cursor = 2.0 + hash(0) * 3.5;
  for (let i = 1; i <= 40; i++) {
    const hold = 1.15 + hash(i * 3.1) * 0.75;
    const fadeIn = 0.36;
    const fadeOut = 0.42;
    const dur = fadeIn + hold + fadeOut;
    if (t >= cursor && t < cursor + dur) {
      const local = t - cursor;
      let w = 1.0;
      if (local < fadeIn) {
        const u = local / fadeIn;
        w = u * u * (3 - 2 * u);
      } else if (local > fadeIn + hold) {
        const u = (local - fadeIn - hold) / fadeOut;
        w = 1 - u * u * (3 - 2 * u);
      }
      return { weight: w, side: hash(i * 7.3) > 0.5 ? 1 : -1 };
    }
    const gap = 4.2 + hash(i * 5.7) * 7.0;
    cursor += dur + gap;
    if (cursor > t) break;
  }
  // Seamless wrap for very long sessions (t > ~360s)
  if (t > cursor) return getChestGlance(t % 120.0, seed + 17);
  return { weight: 0, side: 1 };
}

export function getIdleContextMood(t: number): IdleMood {
  // 64s calm-first cycle (~70% serene breathing, brief rare 4-5s gestures)
  const cy = (t / 64.0) % 1.0;
  if (cy >= 0.16 && cy < 0.23) return 'hands_back';
  if (cy >= 0.41 && cy < 0.47) return 'stretch';
  if (cy >= 0.66 && cy < 0.73) return 'look_around';
  if (cy >= 0.89 && cy < 0.95) return 'shy_glance';
  return 'calm';
}

export function getSitContextMood(t: number): SitMood {
  // 48s calm-first cycle (~70% still seated rest, brief rare gestures)
  const cy = (t / 48.0) % 1.0;
  if (cy >= 0.18 && cy < 0.28) return 'swing_alt';
  if (cy >= 0.52 && cy < 0.61) return 'swing_both';
  if (cy >= 0.82 && cy < 0.91) return 'look';
  return 'still';
}

export interface SteveLookInput {
  targetWorldPos: THREE.Vector3 | null;
  enabled: boolean;
  activeHug: boolean;
}

export interface AnimPose {
  pelvisY: number;
  pelvisX: number;
  pelvisZ: number;
  pelvisRx: number;
  pelvisRy: number;
  pelvisRz: number;
  spineRx: number;
  spineRy: number;
  spineRz: number;
  chestRx: number;
  neckRx: number;
  neckRy: number;
  neckRz: number;
  headRx: number;
  headRy: number;
  headRz: number;

  lShRx: number;
  lShRz: number;
  lUaRx: number;
  lUaRy: number;
  lUaRz: number;
  lFaRx: number;
  lFaRz: number;
  lHdRx: number;
  lHdRz: number;

  rShRx: number;
  rShRz: number;
  rUaRx: number;
  rUaRy: number;
  rUaRz: number;
  rFaRx: number;
  rFaRz: number;
  rHdRx: number;
  rHdRz: number;

  lThRx: number;
  lThRy: number;
  lThRz: number;
  lShnRx: number;
  lFtRx: number;

  rThRx: number;
  rThRy: number;
  rThRz: number;
  rShnRx: number;
  rFtRx: number;

  shadowScale: number;
}

export class YukiPhysicsState {
  hairRx: Float32Array;
  hairVx: Float32Array;
  hairRz: Float32Array;
  hairVz: Float32Array;

  prevHeadRy = 0;
  prevHeadRx = 0;
  prevPelvisY = 0.985;
  prevPelvisRy = 0;
  prevPelvisVelY = 0;
  bustX = 0;
  bustY = 0;
  bustZ = 0;
  bustVx = 0;
  bustVy = 0;
  bustVz = 0;
  explodeCurrent = 0;

  leftShoeDetached = false;
  leftShoeQuat = new THREE.Quaternion();
  leftShoeDropStart = new THREE.Vector3();
  leftShoeDropTarget = new THREE.Vector3();
  leftShoeDropProgress = 0;

  rightShoeDetached = false;
  rightShoeQuat = new THREE.Quaternion();
  rightShoeDropStart = new THREE.Vector3();
  rightShoeDropTarget = new THREE.Vector3();
  rightShoeDropProgress = 0;

  leftStockingFlicked = false;
  leftStockingDropStart = new THREE.Vector3();
  leftStockingDropTarget = new THREE.Vector3();
  leftStockingDropProgress = 0;

  rightStockingFlicked = false;
  rightStockingDropStart = new THREE.Vector3();
  rightStockingDropTarget = new THREE.Vector3();
  rightStockingDropProgress = 0;

  constructor(rig: YukiRig) {
    this.hairRx = new Float32Array(rig.hairStrands.length);
    this.hairVx = new Float32Array(rig.hairStrands.length);
    this.hairRz = new Float32Array(rig.hairStrands.length);
    this.hairVz = new Float32Array(rig.hairStrands.length);
    for (let i = 0; i < rig.hairStrands.length; i++) {
      this.hairRx[i] = rig.hairStrands[i].baseRx;
      this.hairRz[i] = rig.hairStrands[i].baseRz;
    }
  }
}

export function resetDetachedShoes(rig: YukiRig, phys: YukiPhysicsState) {
  if (phys.leftShoeDetached) {
    rig.leftShoeMount.add(rig.leftShoeGroup);
    rig.leftShoeGroup.position.set(0, 0, 0);
    rig.leftShoeGroup.rotation.set(0, 0, 0);
    rig.leftShoeGroup.quaternion.identity();
    phys.leftShoeDetached = false;
    phys.leftShoeDropProgress = 0;
  }
  if (phys.rightShoeDetached) {
    rig.rightShoeMount.add(rig.rightShoeGroup);
    rig.rightShoeGroup.position.set(0, 0, 0);
    rig.rightShoeGroup.rotation.set(0, 0, 0);
    rig.rightShoeGroup.quaternion.identity();
    phys.rightShoeDetached = false;
    phys.rightShoeDropProgress = 0;
  }
  rig.leftShoeRearFlex.rotation.x = 0;
  rig.leftShoeForeFlex.rotation.x = 0;
  rig.leftShoeTonguePivot.rotation.x = 0;
  rig.rightShoeRearFlex.rotation.x = 0;
  rig.rightShoeForeFlex.rotation.x = 0;
  rig.rightShoeTonguePivot.rotation.x = 0;
}

export function resetPeelableStockings(rig: YukiRig, phys: YukiPhysicsState) {
  const resetOne = (
    thighGrp: THREE.Group,
    kneeMesh: THREE.Mesh,
    shinGrp: THREE.Group,
    footGrp: THREE.Group,
    ring: THREE.Group,
    pile: THREE.Group,
    thighParent: THREE.Group
  ) => {
    thighGrp.visible = true;
    thighGrp.position.set(0, 0, 0);
    thighGrp.scale.set(1, 1, 1);
    kneeMesh.visible = true;
    shinGrp.visible = true;
    shinGrp.position.set(0, 0, 0);
    shinGrp.scale.set(1, 1, 1);
    footGrp.visible = true;
    footGrp.position.set(0, 0, 0);
    footGrp.scale.set(1, 1, 1);
    footGrp.rotation.set(0, 0, 0);
    ring.visible = false;
    ring.scale.set(1, 1, 1);
    ring.rotation.set(0, 0, 0);
    thighParent.add(ring);
    pile.visible = false;
    pile.position.set(0, 0, 0);
    pile.rotation.set(0, 0, 0);
    pile.scale.set(1, 1, 1);
  };

  resetOne(
    rig.leftStockingThighGroup,
    rig.leftStockingKnee,
    rig.leftStockingShinGroup,
    rig.leftStockingFootGroup,
    rig.leftStockingRollRing,
    rig.leftStockingFloorPile,
    rig.leftThigh
  );
  resetOne(
    rig.rightStockingThighGroup,
    rig.rightStockingKnee,
    rig.rightStockingShinGroup,
    rig.rightStockingFootGroup,
    rig.rightStockingRollRing,
    rig.rightStockingFloorPile,
    rig.rightThigh
  );
  phys.leftStockingFlicked = false;
  phys.leftStockingDropProgress = 0;
  phys.rightStockingFlicked = false;
  phys.rightStockingDropProgress = 0;
}

export function evaluateAnimePose(
  anim: AnimationId,
  t: number,
  alignNeutral = false,
  interactTuning: InteractTuningMap = DEFAULT_INTERACT_TUNING,
  isHana = false
): AnimPose {
  // Neutral symmetric orthographic reference pose for millimeter-exact 1:1 tracing
  if (alignNeutral) {
    return {
      pelvisY: 0.985,
      pelvisX: 0,
      pelvisZ: 0,
      pelvisRx: 0,
      pelvisRy: 0,
      pelvisRz: 0,
      spineRx: 0,
      spineRy: 0,
      spineRz: 0,
      chestRx: 0,
      neckRx: 0,
      neckRy: 0,
      neckRz: 0,
      headRx: 0,
      headRy: 0,
      headRz: 0,
      lShRx: 0,
      lShRz: 0.03,
      lUaRx: 0,
      lUaRy: 0,
      lUaRz: 0.145,
      lFaRx: -0.02,
      lFaRz: 0,
      lHdRx: 0,
      lHdRz: 0,
      rShRx: 0,
      rShRz: -0.03,
      rUaRx: 0,
      rUaRy: 0,
      rUaRz: -0.145,
      rFaRx: -0.02,
      rFaRz: 0,
      rHdRx: 0,
      rHdRz: 0,
      lThRx: 0,
      lThRy: 0,
      lThRz: 0.008,
      lShnRx: 0,
      lFtRx: 0,
      rThRx: 0,
      rThRy: 0,
      rThRz: -0.008,
      rShnRx: 0,
      rFtRx: 0,
      shadowScale: 1.0,
    };
  }

  // Multi-harmonic organic breathing & gentle contrapposto sway
  const breath = Math.sin(t * 1.95);
  const breathLag = Math.sin(t * 1.95 - 0.55);
  const sway = Math.sin(t * 0.78);
  const swayLag = Math.sin(t * 0.78 - 0.65);
  const glance = Math.sin(t * 0.43) * 0.65 + Math.sin(t * 0.97 + 1.1) * 0.35;

  const pose: AnimPose = {
    pelvisY: 0.985 + breath * 0.002,
    pelvisX: sway * 0.014,
    pelvisZ: Math.sin(t * 0.39) * 0.004,
    pelvisRx: breath * 0.006,
    pelvisRy: sway * 0.048,
    pelvisRz: -sway * 0.028, // gentle contrapposto hip drop

    spineRx: 0.008 + breath * 0.015,
    spineRy: -swayLag * 0.042,
    spineRz: sway * 0.022,
    chestRx: breathLag * 0.022,

    neckRx: 0.010 - breath * 0.008,
    neckRy: glance * 0.055,
    neckRz: -swayLag * 0.018,

    headRx: breathLag * 0.014 + Math.sin(t * 0.68) * 0.018,
    headRy: glance * 0.085,
    headRz: Math.sin(t * 0.62 - 0.4) * 0.036,

    // Soft natural A-pose with lagged wrist/forearm breathing drift
    lShRx: -breath * 0.010,
    lShRz: 0.038 + breath * 0.012,
    lUaRx: 0.02 + breathLag * 0.018 + sway * 0.014,
    lUaRy: 0.05,
    lUaRz: 0.148 + breathLag * 0.016,
    lFaRx: -0.13 - breathLag * 0.026,
    lFaRz: 0.01,
    lHdRx: Math.sin(t * 1.95 - 1.1) * 0.045,
    lHdRz: -0.02 + swayLag * 0.018,

    rShRx: -breath * 0.010,
    rShRz: -0.038 - breath * 0.012,
    rUaRx: 0.02 + breathLag * 0.018 - sway * 0.014,
    rUaRy: -0.05,
    rUaRz: -0.148 - breathLag * 0.016,
    rFaRx: -0.13 - breathLag * 0.026,
    rFaRz: -0.01,
    rHdRx: Math.sin(t * 1.95 - 1.1) * 0.045,
    rHdRz: 0.02 - swayLag * 0.018,

    // Gentle soft-planted legs following hip shift
    lThRx: 0.005,
    lThRy: 0.026,
    lThRz: 0.014 + sway * 0.014,
    lShnRx: 0.012,
    lFtRx: -0.012,

    rThRx: 0.005,
    rThRy: -0.026,
    rThRz: -0.014 + sway * 0.014,
    rShnRx: 0.012,
    rFtRx: -0.012,

    shadowScale: 1.0,
  };

  if (anim === 'idle') {
    // Calm-first idle sequence (64s cycle, ~70% serene breathing with rare brief gestures):
    //   0.16..0.23: hands clasped behind back + right leg bent on tiptoe + cute head tilt
    //   0.41..0.47: relaxing overhead stretch
    //   0.66..0.73: curious look around
    //   0.89..0.95: soft shy glance with hand near cheek
    const cy = (t / 64.0) % 1.0;
    const sm = (a: number, b: number) => THREE.MathUtils.smoothstep(cy, a, b);

    const wHandsBack = sm(0.15, 0.175) * (1 - sm(0.215, 0.24));
    const wStretch = sm(0.40, 0.425) * (1 - sm(0.455, 0.48));
    const wLook = sm(0.65, 0.675) * (1 - sm(0.715, 0.74));
    const wShy = sm(0.88, 0.905) * (1 - sm(0.935, 0.96));

    if (wHandsBack > 0.001) {
      const tilt = Math.sin(t * 1.15) * 0.16;
      const swayB = Math.sin(t * 1.45) * 0.04;
      pose.pelvisX = THREE.MathUtils.lerp(pose.pelvisX, 0.028, wHandsBack);
      pose.pelvisRz = THREE.MathUtils.lerp(pose.pelvisRz, -0.045, wHandsBack);
      pose.spineRx = THREE.MathUtils.lerp(pose.spineRx, 0.06 + breath * 0.015, wHandsBack);
      pose.spineRy = THREE.MathUtils.lerp(pose.spineRy, swayB, wHandsBack);
      pose.headRz = THREE.MathUtils.lerp(pose.headRz, tilt, wHandsBack);
      pose.headRx = THREE.MathUtils.lerp(pose.headRx, -0.04 + Math.abs(tilt) * 0.12, wHandsBack);
      pose.headRy = THREE.MathUtils.lerp(pose.headRy, Math.sin(t * 0.72) * 0.14, wHandsBack);

      // Arms gracefully clasped behind lower back
      pose.lUaRx = THREE.MathUtils.lerp(pose.lUaRx, 0.44, wHandsBack);
      pose.lUaRy = THREE.MathUtils.lerp(pose.lUaRy, -0.45, wHandsBack);
      pose.lUaRz = THREE.MathUtils.lerp(pose.lUaRz, 0.18, wHandsBack);
      pose.lFaRx = THREE.MathUtils.lerp(pose.lFaRx, -1.05, wHandsBack);
      pose.rUaRx = THREE.MathUtils.lerp(pose.rUaRx, 0.44, wHandsBack);
      pose.rUaRy = THREE.MathUtils.lerp(pose.rUaRy, 0.45, wHandsBack);
      pose.rUaRz = THREE.MathUtils.lerp(pose.rUaRz, -0.18, wHandsBack);
      pose.rFaRx = THREE.MathUtils.lerp(pose.rFaRx, -1.05, wHandsBack);

      // Right leg adorably bent resting on the tip of the toe/shoe!
      pose.rThRx = THREE.MathUtils.lerp(pose.rThRx, -0.26, wHandsBack);
      pose.rThRz = THREE.MathUtils.lerp(pose.rThRz, -0.04, wHandsBack);
      pose.rShnRx = THREE.MathUtils.lerp(pose.rShnRx, 0.56, wHandsBack);
      pose.rFtRx = THREE.MathUtils.lerp(pose.rFtRx, 0.28, wHandsBack);
    }

    if (wStretch > 0.001) {
      const stretchArc = Math.sin(THREE.MathUtils.clamp((cy - 0.40) / 0.08, 0, 1) * Math.PI);
      pose.spineRx = THREE.MathUtils.lerp(pose.spineRx, -0.16 * stretchArc, wStretch);
      pose.chestRx = THREE.MathUtils.lerp(pose.chestRx, -0.10 * stretchArc, wStretch);
      pose.headRx = THREE.MathUtils.lerp(pose.headRx, -0.14 * stretchArc, wStretch);
      pose.headRz = THREE.MathUtils.lerp(pose.headRz, Math.sin(t * 1.1) * 0.06, wStretch);
      // Both arms reaching warmly high overhead stretching shoulders
      pose.lShRz = THREE.MathUtils.lerp(pose.lShRz, 0.22 * stretchArc, wStretch);
      pose.lUaRx = THREE.MathUtils.lerp(pose.lUaRx, -2.65, wStretch);
      pose.lUaRz = THREE.MathUtils.lerp(pose.lUaRz, 0.34, wStretch);
      pose.lFaRx = THREE.MathUtils.lerp(pose.lFaRx, -0.24, wStretch);
      pose.rShRz = THREE.MathUtils.lerp(pose.rShRz, -0.22 * stretchArc, wStretch);
      pose.rUaRx = THREE.MathUtils.lerp(pose.rUaRx, -2.65, wStretch);
      pose.rUaRz = THREE.MathUtils.lerp(pose.rUaRz, -0.34, wStretch);
      pose.rFaRx = THREE.MathUtils.lerp(pose.rFaRx, -0.24, wStretch);
      // Slight gentle tiptoe lift feel
      pose.lFtRx = THREE.MathUtils.lerp(pose.lFtRx, 0.24 * stretchArc, wStretch);
      pose.rFtRx = THREE.MathUtils.lerp(pose.rFtRx, 0.24 * stretchArc, wStretch);
    }

    if (wLook > 0.001) {
      const scanY = Math.sin(t * 1.35) * 0.44 + Math.sin(t * 0.62) * 0.16;
      const scanX = Math.sin(t * 0.92 + 0.7) * 0.14 - 0.05;
      pose.pelvisRy = THREE.MathUtils.lerp(pose.pelvisRy, scanY * 0.32, wLook);
      pose.spineRy = THREE.MathUtils.lerp(pose.spineRy, scanY * 0.42, wLook);
      pose.spineRx = THREE.MathUtils.lerp(pose.spineRx, 0.06, wLook);
      pose.neckRy = THREE.MathUtils.lerp(pose.neckRy, scanY * 0.35, wLook);
      pose.headRy = THREE.MathUtils.lerp(pose.headRy, scanY * 0.52, wLook);
      pose.headRx = THREE.MathUtils.lerp(pose.headRx, scanX, wLook);
      pose.headRz = THREE.MathUtils.lerp(pose.headRz, Math.sin(t * 1.05) * 0.08, wLook);
      pose.lUaRx = THREE.MathUtils.lerp(pose.lUaRx, -0.14, wLook);
      pose.lUaRz = THREE.MathUtils.lerp(pose.lUaRz, 0.22, wLook);
      pose.lFaRx = THREE.MathUtils.lerp(pose.lFaRx, -0.34, wLook);
      pose.rUaRx = THREE.MathUtils.lerp(pose.rUaRx, -0.14, wLook);
      pose.rUaRz = THREE.MathUtils.lerp(pose.rUaRz, -0.22, wLook);
      pose.rFaRx = THREE.MathUtils.lerp(pose.rFaRx, -0.34, wLook);
    }

    if (wShy > 0.001) {
      pose.headRz = THREE.MathUtils.lerp(pose.headRz, -0.14, wShy);
      pose.headRx = THREE.MathUtils.lerp(pose.headRx, 0.08, wShy);
      pose.headRy = THREE.MathUtils.lerp(pose.headRy, 0.12, wShy);
      // Right hand softly raised near cheek/hair
      pose.rUaRx = THREE.MathUtils.lerp(pose.rUaRx, -1.05, wShy);
      pose.rUaRz = THREE.MathUtils.lerp(pose.rUaRz, -0.28, wShy);
      pose.rFaRx = THREE.MathUtils.lerp(pose.rFaRx, -1.32, wShy);
      pose.lThRz = THREE.MathUtils.lerp(pose.lThRz, 0.03, wShy);
      pose.rThRx = THREE.MathUtils.lerp(pose.rThRx, -0.10, wShy);
      pose.rShnRx = THREE.MathUtils.lerp(pose.rShnRx, 0.20, wShy);
    }
  }

  if (anim === 'walk') {
    // Calm, silky-smooth feminine stroll — completely distinct from 'run'.
    // Pure continuous sin/cos curves (zero jerky Gaussian spikes!), natural strolling legs,
    // soft heel-to-toe ankle roll, and nearly straight relaxed arms swinging opposite the stride.
    const cycle = (t * 0.88) % 1.0; // gentle relaxed cadence (~105 steps/min, synced with bust gaitBob)
    const phL = cycle * Math.PI * 2;
    const phR = phL + Math.PI;

    const strollLeg = (ph: number) => {
      const sp = Math.sin(ph);
      const cp = Math.cos(ph);
      // Smooth hip swing: forward max at contact (ph=0), back max at push-off (ph=PI)
      const thRx = -0.34 * cp - 0.025 * Math.sin(ph * 2);
      // Silky continuous knee bend: nearly straight at contact & mid-stance, gentle 19 deg pass in swing
      const swingPass = Math.pow(0.5 * (1 - sp), 1.4) * 0.28;
      const pushSoft = Math.pow(0.5 * (1 - cp), 1.6) * 0.10;
      const shnRx = 0.025 + swingPass + pushSoft;
      // Gentle heel-to-toe roll: slight heel-strike lift (-0.11), flat mid-stance (0), soft toe push (+0.15)
      const ftRx = -0.13 * cp - 0.02 * sp + 0.02;
      return { thRx, shnRx, ftRx };
    };

    const legL = strollLeg(phL);
    const legR = strollLeg(phR);
    const s = Math.sin(phL);
    const c = Math.cos(phL);
    const dblBounce = -Math.cos(phL * 2); // gentle low at contact, gentle high at mid-stance
    const sArm = Math.sin(phL - 0.22);
    const cArm = Math.cos(phL - 0.12);
    const sWrist = Math.sin(phL - 0.55);

    // Calm upright posture with subtle feminine hip sway and minimal smooth vertical glide
    pose.pelvisY = 0.974 + dblBounce * 0.015;
    pose.pelvisX = c * 0.022;
    pose.pelvisRx = 0.022 + dblBounce * 0.005;
    pose.pelvisRy = s * 0.075;
    pose.pelvisRz = -c * 0.044;

    pose.spineRx = 0.014 - dblBounce * 0.004;
    pose.spineRy = -sArm * 0.095;
    pose.spineRz = c * 0.036;
    pose.chestRx = 0.008;
    pose.neckRx = -0.012;
    pose.neckRy = sArm * 0.032;
    pose.headRx = -0.016 + dblBounce * 0.008;
    pose.headRy = sArm * 0.024;
    pose.headRz = -c * 0.014;

    // Natural narrow feminine leg tracking
    pose.lThRx = legL.thRx;
    pose.lShnRx = legL.shnRx;
    pose.lFtRx = legL.ftRx;
    pose.lThRz = -0.022;
    pose.lThRy = 0.024;

    pose.rThRx = legR.thRx;
    pose.rShnRx = legR.shnRx;
    pose.rFtRx = legR.ftRx;
    pose.rThRz = 0.022;
    pose.rThRy = -0.024;

    // Nearly straight, relaxed arms gliding smoothly opposite the legs (no bent jogger elbows!)
    pose.lShRx = s * 0.028;
    pose.lUaRx = -cArm * 0.25 + 0.015;
    pose.lUaRz = 0.095 + Math.abs(cArm) * 0.012;
    pose.lUaRy = -0.04;
    pose.lFaRx = -0.065 - 0.045 * (0.5 + 0.5 * cArm);
    pose.lHdRx = 0.03 * sWrist;
    pose.lHdRz = -0.03;

    pose.rShRx = -s * 0.028;
    pose.rUaRx = cArm * 0.25 + 0.015;
    pose.rUaRz = -0.095 - Math.abs(cArm) * 0.012;
    pose.rUaRy = 0.04;
    pose.rFaRx = -0.065 - 0.045 * (0.5 - 0.5 * cArm);
    pose.rHdRx = -0.03 * sWrist;
    pose.rHdRz = 0.03;
  } else if (anim === 'run') {
    // Light, cute, upright feminine jog/run (NO hunched skating ninja pose!)
    // True contact -> spring -> flight -> high heel-kick cycle with bouncy COG.
    const cycle = (t * 1.48) % 1.0;
    const phL = cycle * Math.PI * 2;
    const phR = phL + Math.PI;

    const jogLeg = (ph: number) => {
      const u = ((ph % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2);
      // Forward knee drive peaking near u=0.90, rear push extension peaking near u=0.42
      const thRx =
        -0.66 * Math.cos(u * Math.PI * 2 + 0.35) -
        0.10 * Math.sin(u * Math.PI * 4);
      // Stance absorb cushion at u=0.14, crisp high feminine heel-kick toward glutes at u=0.60!
      const absorb = Math.exp(-Math.pow((u - 0.14) / 0.10, 2)) * 0.32;
      const heelKick = Math.exp(-Math.pow((u - 0.60) / 0.16, 2)) * 1.24;
      const kneeDrive = Math.exp(-Math.pow((u - 0.85) / 0.12, 2)) * 0.56;
      const shnRx = 0.12 + absorb + heelKick + kneeDrive;
      // Soft forefoot landing & lively toe push-off
      const land = Math.exp(-Math.pow((u - 0.04) / 0.09, 2)) * -0.10;
      const pushToe = Math.exp(-Math.pow((u - 0.44) / 0.11, 2)) * 0.46;
      const ftRx = land + pushToe + 0.06;
      return { thRx, shnRx, ftRx };
    };

    const legL = jogLeg(phL);
    const legR = jogLeg(phR);
    const s = Math.sin(phL);
    const c = Math.cos(phL);
    const bounce = -Math.cos(phL * 2 - 0.35); // low at landing absorb, high airborne lift!
    const sArm = Math.sin(phL - 0.18);
    const sWhip = Math.sin(phL - 0.55);

    // Upright graceful feminine jog with lively vertical spring!
    pose.pelvisY = 0.942 + Math.max(-0.035, bounce * 0.068);
    pose.pelvisX = c * 0.022;
    pose.pelvisRx = 0.088 + bounce * 0.020;
    pose.pelvisRy = s * 0.14;
    pose.pelvisRz = -c * 0.056;

    pose.spineRx = 0.072 - bounce * 0.014;
    pose.spineRy = -sArm * 0.19;
    pose.spineRz = c * 0.045;
    pose.chestRx = 0.028 + Math.abs(bounce) * 0.022;
    pose.neckRx = -0.055;
    pose.headRx = -0.075 + bounce * 0.026;
    pose.headRy = sArm * 0.045;
    pose.headRz = -c * 0.022;

    pose.lThRx = legL.thRx;
    pose.lShnRx = legL.shnRx;
    pose.lFtRx = legL.ftRx;
    pose.lThRz = -0.032;
    pose.lThRy = 0.022;

    pose.rThRx = legR.thRx;
    pose.rShnRx = legR.shnRx;
    pose.rFtRx = legR.ftRx;
    pose.rThRz = 0.032;
    pose.rThRy = -0.022;

    // Cute bent arms pumping lightly with slight inward cross-body sway
    pose.lShRx = -c * 0.10;
    pose.lUaRx = -c * 0.66 - 0.08;
    pose.lUaRz = 0.19 + Math.max(0, c) * 0.05;
    pose.lUaRy = -0.14;
    pose.lFaRx = -1.24 - sWhip * 0.18;
    pose.lHdRx = -0.10 + sWhip * 0.18;
    pose.lHdRz = -0.12;

    pose.rShRx = c * 0.10;
    pose.rUaRx = c * 0.66 - 0.08;
    pose.rUaRz = -0.19 - Math.max(0, -c) * 0.05;
    pose.rUaRy = 0.14;
    pose.rFaRx = -1.24 + sWhip * 0.18;
    pose.rHdRx = -0.10 - sWhip * 0.18;
    pose.rHdRz = 0.12;

    pose.shadowScale = THREE.MathUtils.clamp(0.95 - bounce * 0.16, 0.74, 1.08);
  } else if (anim === 'attack') {
    // 4-phase anime sword slash: anticipation coil -> explosive snap -> follow-through recoil -> settle
    const cy = (t * 1.05) % 1.0;
    const antic = THREE.MathUtils.smoothstep(cy, 0.0, 0.28) * (1 - THREE.MathUtils.smoothstep(cy, 0.28, 0.42));
    const slash = Math.sin(THREE.MathUtils.clamp((cy - 0.26) / 0.22, 0, 1) * Math.PI);
    const recoil = THREE.MathUtils.smoothstep(cy, 0.40, 0.56) * (1 - THREE.MathUtils.smoothstep(cy, 0.64, 0.94));
    const lunge = slash * 0.9 + recoil * 0.55;

    pose.pelvisY = 0.95 - 0.055 * antic - 0.075 * lunge;
    pose.pelvisZ = 0.09 * lunge - 0.04 * antic;
    pose.pelvisRy = -0.52 * antic + 0.62 * (slash + recoil * 0.65);
    pose.pelvisRx = 0.10 * antic + 0.18 * lunge;
    pose.pelvisRz = 0.06 * antic - 0.08 * slash;

    pose.spineRy = -0.44 * antic + 0.48 * (slash + recoil * 0.65);
    pose.spineRx = 0.06 * antic + 0.16 * slash + 0.08 * recoil;
    pose.chestRx = 0.04 + 0.06 * slash;
    pose.headRy = -pose.pelvisRy * 0.62 - pose.spineRy * 0.46;
    pose.headRx = -0.09 + 0.05 * antic;

    // Grounded combat lunge stance
    pose.lThRx = -0.34 * antic - 0.56 * lunge;
    pose.lShnRx = 0.36 * antic + 0.58 * lunge;
    pose.lFtRx = -0.18 * lunge;
    pose.lThRz = 0.10;
    pose.rThRx = 0.26 * antic + 0.42 * lunge;
    pose.rShnRx = 0.22 * antic + 0.18 * lunge;
    pose.rFtRx = -0.22 * lunge;
    pose.rThRz = -0.10;

    // Right sword arm: high coiled windup -> diagonal slash -> crisp follow-through
    pose.rShRx = -0.28 * antic + 0.18 * slash;
    pose.rShRz = -0.14 * antic;
    pose.rUaRx = -2.28 * antic + 1.02 * slash - 0.62 * recoil;
    pose.rUaRy = -0.42 * antic + 0.68 * (slash + recoil);
    pose.rUaRz = -0.62 * antic + 0.48 * slash - 0.26;
    pose.rFaRx = -0.78 * antic - 0.18 * slash - 0.38 * recoil;
    pose.rHdRx = -0.25 * antic + 0.42 * slash;

    // Counterbalance left arm sweeping backward dynamically
    pose.lShRx = 0.15 * lunge;
    pose.lUaRx = -0.58 * antic + 0.68 * lunge;
    pose.lUaRz = 0.44 + 0.24 * slash;
    pose.lFaRx = -0.64 - 0.22 * antic;
    pose.lHdRx = 0.12 * slash;
  } else if (anim === 'sit') {
    // Ground butt-sitting pose (legs stretched straight forward on the floor, y = 0.000):
    // Smooth entry (0..1.20s): lowers gently onto the floor with hands lightly bracing behind/beside hips,
    // stretching both legs cleanly forward with relaxed slightly parted knees and gentle breathing.
    const sitDown = THREE.MathUtils.smoothstep(t, 0.0, 1.15);
    const settleHand = THREE.MathUtils.smoothstep(t, 0.55, 1.25);

    const loopT = Math.max(0, t - 1.3);
    const cy = (loopT / 48.0) % 1.0;
    const sm = (a: number, b: number) => THREE.MathUtils.smoothstep(cy, a, b);

    const wAlt = sm(0.18, 0.21) * (1 - sm(0.26, 0.29)) * sitDown;
    const wBoth = sm(0.52, 0.55) * (1 - sm(0.59, 0.62)) * sitDown;
    const wLook = sm(0.82, 0.85) * (1 - sm(0.89, 0.92)) * sitDown;

    // Gentle ankle/knee fidgets while keeping legs stretched straight out along the ground
    const altL = Math.sin(t * 2.15) * 0.08 * wAlt;
    const altR = Math.sin(t * 2.15 + Math.PI) * 0.08 * wAlt;
    const bothToe = Math.sin(t * 2.4) * 0.14 * wBoth;

    // Pelvis sits right on the ground: hip rest y=-0.110 -> hipY=0.154 m, glutes/thigh underside & heels rest cleanly at y=0.000
    pose.pelvisY = THREE.MathUtils.lerp(0.985, 0.264, sitDown) + breath * 0.002 * sitDown;
    pose.pelvisRx = -0.10 * sitDown; // slight relaxed lean-back supported by arms
    pose.pelvisRy = Math.sin(t * 0.44) * 0.025 * sitDown;
    pose.pelvisRz = Math.sin(t * 0.38) * 0.008 * sitDown;

    pose.spineRx = 0.08 * sitDown + breath * 0.016;
    pose.spineRy = -Math.sin(t * 0.44) * 0.022 * sitDown + wLook * Math.sin(t * 1.05) * 0.12;
    pose.chestRx = breathLag * 0.020;
    pose.neckRx = 0.03 * sitDown;
    pose.headRx = 0.04 * sitDown + breathLag * 0.018 + wLook * Math.sin(t * 0.9) * 0.07;
    pose.headRz = Math.sin(t * 0.52) * 0.055 * sitDown;
    pose.headRy = glance * 0.12 + wLook * Math.sin(t * 1.05) * 0.32;

    // Both legs stretched straight forward on the floor (slight relaxed V-angle so sneakers don't touch!)
    pose.lThRx = -1.49 * sitDown;
    pose.lThRy = 0.05 * sitDown;
    pose.lThRz = 0.11 * sitDown;
    pose.lShnRx = 0.03 * sitDown + Math.max(0, altL) * 1.1;
    pose.lFtRx = 0.08 * sitDown - altL * 1.4 - bothToe;

    pose.rThRx = -1.49 * sitDown;
    pose.rThRy = -0.05 * sitDown;
    pose.rThRz = -0.11 * sitDown;
    pose.rShnRx = 0.03 * sitDown + Math.max(0, altR) * 1.1;
    pose.rFtRx = 0.08 * sitDown - altR * 1.4 - bothToe;

    // Arms relaxed gently slightly behind & beside hips supporting torso upright (no clipping floor!)
    pose.lShRx = 0.04 * settleHand;
    pose.lShRz = 0.08 * settleHand;
    pose.lUaRx = 0.28 * sitDown + breath * 0.008;
    pose.lUaRy = 0.06 * sitDown;
    pose.lUaRz = 0.32 * sitDown + 0.14 * (1 - sitDown);
    pose.lFaRx = -0.22 * sitDown - 0.12 * (1 - sitDown);
    pose.lHdRx = 0.28 * settleHand;
    pose.lHdRz = -0.16 * settleHand;

    pose.rShRx = 0.04 * settleHand;
    pose.rShRz = -0.08 * settleHand;
    pose.rUaRx = 0.28 * sitDown + breath * 0.008;
    pose.rUaRy = -0.06 * sitDown;
    pose.rUaRz = -0.32 * sitDown - 0.14 * (1 - sitDown);
    pose.rFaRx = -0.22 * sitDown - 0.12 * (1 - sitDown);
    pose.rHdRx = 0.28 * settleHand;
    pose.rHdRz = 0.16 * settleHand;

    pose.shadowScale = THREE.MathUtils.lerp(1.0, 1.38, sitDown);
  } else if (anim === 'wave') {
    const w = Math.sin(t * 5.8);
    const wLag = Math.sin(t * 5.8 - 0.55);
    const bounce = Math.sin(t * 2.9);

    // Cheerful weight shift & sweet head tilt
    pose.pelvisX = 0.032 + bounce * 0.006;
    pose.pelvisY = 0.985 + Math.abs(bounce) * 0.012;
    pose.pelvisRz = -0.058;
    pose.pelvisRy = 0.06;

    pose.spineRz = 0.068;
    pose.spineRy = -0.10;
    pose.spineRx = -0.02 + breath * 0.014;
    pose.neckRz = -0.04;
    pose.headRz = -0.12 + wLag * 0.032;
    pose.headRy = 0.08 + Math.sin(t * 0.8) * 0.04;
    pose.headRx = -0.03;

    // Raised right arm with natural shoulder lift, curved forearm arc & overlapping wrist flick!
    pose.rShRx = -0.20;
    pose.rShRz = -0.22;
    pose.rUaRx = -1.96 + bounce * 0.04;
    pose.rUaRy = -0.22;
    pose.rUaRz = -0.58 + w * 0.10;
    pose.rFaRx = -0.42;
    pose.rFaRz = -0.24 - w * 0.34;
    pose.rHdRz = -wLag * 0.32;
    pose.rHdRx = -0.12;

    // Relaxed playful off-hand resting near hip
    pose.lUaRx = -0.08;
    pose.lUaRz = 0.32 + bounce * 0.02;
    pose.lFaRx = -0.78;
    pose.lHdRz = -0.14;

    // Cute shifted weight knee soften
    pose.lThRz = 0.025;
    pose.rThRx = -0.09;
    pose.rThRz = -0.035;
    pose.rShnRx = 0.16;
    pose.rFtRx = -0.07;
  } else if (anim === 'jump') {
    // Juicy anticipation squash -> explosive toe-off -> airy apex -> soft cushion landing!
    const cycle = (t * 1.08) % 1.0;
    const crouch = cycle < 0.20 ? Math.sin((cycle / 0.20) * Math.PI) : 0;
    const airT = THREE.MathUtils.clamp((cycle - 0.18) / 0.62, 0, 1);
    const arc = Math.sin(airT * Math.PI);
    const apex = Math.pow(arc, 1.35);
    const land = cycle > 0.78 ? Math.sin(((cycle - 0.78) / 0.22) * Math.PI) : 0;
    const squash = crouch * 0.9 + land * 1.0;

    pose.pelvisY = 0.985 + apex * 0.56 - squash * 0.18;
    pose.pelvisRx = 0.18 * crouch - 0.10 * apex + 0.14 * land;
    pose.spineRx = 0.20 * crouch - 0.12 * apex + 0.15 * land;
    pose.chestRx = -0.08 * apex + 0.06 * crouch;
    pose.headRx = -0.14 * apex + 0.12 * squash;

    pose.lThRx = -0.82 * apex - 0.58 * squash;
    pose.lShnRx = 1.18 * apex + 0.96 * squash;
    pose.lFtRx = -0.28 * apex + 0.26 * (1 - apex) * Math.max(0, 0.3 - airT);

    pose.rThRx = 0.28 * apex - 0.58 * squash;
    pose.rShnRx = 0.62 * apex + 0.96 * squash;
    pose.rFtRx = 0.32 * apex;

    pose.lShRz = 0.06 + 0.12 * apex;
    pose.lUaRx = -1.72 * apex + 0.42 * crouch - 0.20 * land;
    pose.lUaRz = 0.60 * apex + 0.16;
    pose.lFaRx = -0.34 - 0.28 * squash;
    pose.lHdRx = -0.22 * apex;

    pose.rShRz = -0.06 - 0.12 * apex;
    pose.rUaRx = -1.72 * apex + 0.42 * crouch - 0.20 * land;
    pose.rUaRz = -0.60 * apex - 0.16;
    pose.rFaRx = -0.34 - 0.28 * squash;
    pose.rHdRx = -0.22 * apex;

    pose.shadowScale = THREE.MathUtils.clamp(1.0 - apex * 0.38 + squash * 0.10, 0.60, 1.15);
  } else if (anim === 'twirl') {
    // Graceful accelerating/decelerating pirouette with spotter-turn head lag!
    const phase = (t * 0.52) % 1.0;
    const easeSpin = THREE.MathUtils.smoothstep(phase, 0.08, 0.88) * Math.PI * 2;
    const midLift = Math.sin(THREE.MathUtils.smoothstep(phase, 0.08, 0.88) * Math.PI);
    const spotLag = Math.sin(phase * Math.PI * 2) * 0.24;

    pose.pelvisRy = easeSpin;
    pose.pelvisY = 0.985 + midLift * 0.055;
    pose.pelvisRz = Math.sin(phase * Math.PI * 2) * 0.032;

    pose.spineRx = -0.06 * midLift;
    pose.spineRy = -spotLag * 0.4;
    pose.headRy = -spotLag * 1.15;
    pose.headRz = 0.095 * midLift;
    pose.headRx = -0.05 * midLift;

    pose.lShRz = 0.10 * midLift;
    pose.lUaRx = -0.58 * midLift - 0.12;
    pose.lUaRz = 0.26 + 0.68 * midLift;
    pose.lFaRx = -0.38 - 0.14 * midLift;
    pose.lHdRz = -0.22 * midLift;

    pose.rShRz = -0.10 * midLift;
    pose.rUaRx = -0.58 * midLift - 0.12;
    pose.rUaRz = -0.26 - 0.68 * midLift;
    pose.rFaRx = -0.38 - 0.14 * midLift;
    pose.rHdRz = 0.22 * midLift;

    // Graceful slight passé leg curve during pirouette peak
    pose.lThRx = -0.26 * midLift;
    pose.lShnRx = 0.48 * midLift;
    pose.lFtRx = 0.22 * midLift;
    pose.rThRz = -0.04 * midLift;
  } else if (anim === 'takeoff_shoes') {
    // Slow, unhurried, silky-smooth 9.6s shoe-removal sequence:
    //   0.00..0.10: gently shift weight onto RIGHT shoe, open arms for steady balance
    //   0.10..0.44: slowly extend LEFT leg forward, bend & peel LEFT sneaker off against RIGHT toe
    //   0.44..0.52: set LEFT bare/stocking foot down calmly, smoothly transfer weight
    //   0.52..0.86: slowly extend RIGHT leg forward, bend & peel RIGHT sneaker off against LEFT toes
    //   0.86..0.93: set RIGHT bare/stocking foot down, gently relax arms
    //   0.93..1.00: hold barefoot standing calmly beside both shoes
    const cy = (t / 9.6) % 1.0;
    const sm = (a: number, b: number) => THREE.MathUtils.smoothstep(cy, a, b);

    const wRight = sm(0.01, 0.11) * (1 - sm(0.42, 0.51));
    const wLeft = sm(0.46, 0.55) * (1 - sm(0.84, 0.93));

    const lLift = sm(0.08, 0.19) * (1 - sm(0.39, 0.49));
    const lPull = sm(0.22, 0.34) * (1 - sm(0.38, 0.47));

    const rLift = sm(0.48, 0.59) * (1 - sm(0.80, 0.89));
    const rPull = sm(0.62, 0.74) * (1 - sm(0.78, 0.87));

    const balanceActive = Math.max(lLift, rLift);
    const gentleSway = Math.sin(t * 1.65) * 0.012 * balanceActive;
    const armDrift = Math.sin(t * 1.45 - 0.5) * 0.028 * balanceActive;

    pose.pelvisX = -0.056 * wRight + 0.056 * wLeft + gentleSway * 0.35;
    pose.pelvisY = 0.985;
    pose.pelvisZ = 0.012 * balanceActive;
    pose.pelvisRx = 0.042 * balanceActive + 0.024 * (lPull + rPull);
    pose.pelvisRy = -0.055 * lLift + 0.055 * rLift;
    pose.pelvisRz = 0.042 * wRight - 0.042 * wLeft + gentleSway * 0.65;

    pose.spineRx = 0.075 * balanceActive + 0.032 * (lPull + rPull);
    pose.spineRy = 0.045 * lLift - 0.045 * rLift;
    pose.spineRz = -0.038 * wRight + 0.038 * wLeft - gentleSway * 0.50;
    pose.chestRx = 0.022 * balanceActive;
    pose.neckRx = 0.095 * balanceActive;
    pose.headRx = 0.21 * balanceActive - 0.04 * sm(0.89, 0.97);
    pose.headRy = 0.06 * lLift - 0.06 * rLift;
    pose.headRz = -0.032 * wRight + 0.032 * wLeft - gentleSway * 0.25;

    const spread = 0.44 * balanceActive + 0.10 * Math.max(wRight, wLeft);
    pose.lShRz = 0.04 + 0.09 * balanceActive;
    pose.lUaRx = -0.10 * balanceActive + armDrift * 0.35;
    pose.lUaRz = 0.15 + spread + armDrift;
    pose.lFaRx = -0.26 - 0.18 * balanceActive;
    pose.lHdRz = -0.12 * balanceActive - armDrift * 0.40;

    pose.rShRz = -0.04 - 0.09 * balanceActive;
    pose.rUaRx = -0.10 * balanceActive - armDrift * 0.35;
    pose.rUaRz = -0.15 - spread + armDrift;
    pose.rFaRx = -0.26 - 0.18 * balanceActive;
    pose.rHdRz = 0.12 * balanceActive + armDrift * 0.40;

    // Slow extended left leg peeling heel off gently above floor
    pose.lThRx = -0.54 * lLift - 0.14 * lPull;
    pose.lThRy = -0.13 * lLift;
    pose.lThRz = -0.075 * lLift + 0.015 * wLeft;
    pose.lShnRx = 0.24 * lLift + 0.20 * lPull;
    pose.lFtRx = 0.04 * lLift + 0.10 * lPull;

    // Slow extended right leg (slightly higher since standing bare on LEFT is 4.4 cm shorter)
    pose.rThRx = -0.62 * rLift - 0.14 * rPull;
    pose.rThRy = 0.13 * rLift;
    pose.rThRz = 0.075 * rLift - 0.015 * wRight;
    pose.rShnRx = 0.32 * rLift + 0.20 * rPull;
    pose.rFtRx = -0.01 * rLift + 0.08 * rPull;
  } else if (anim === 'takeoff_stockings') {
    // 18.5s full seated sneaker + thigh-high stocking removal + relieved stand-up hop!
    //   0.00..0.06: smoothly sit down squarely on the Minecraft oak seat block
    //   0.06..0.22: seated, remove LEFT sneaker slowly (no arm balancing!)
    //   0.22..0.38: seated, remove RIGHT sneaker slowly
    //   0.38..0.58: reach both hands to LEFT thigh cuff, pull stocking down over calf -> ankle -> toes
    //   0.58..0.63: gentle LEFT foot flick tosses stocking to floor pile
    //   0.63..0.82: reach both hands to RIGHT thigh cuff, pull down over calf -> ankle -> toes
    //   0.82..0.86: gentle RIGHT foot flick tosses stocking to floor pile
    //   0.86..0.94: push off block & springy happy hop forward feeling relief & freedom!
    //   0.94..1.00: stand tall, relaxed barefoot smile in front of block & neatly shed shoes/stockings
    const cy = (t / 18.5) % 1.0;
    const sm = (a: number, b: number) => THREE.MathUtils.smoothstep(cy, a, b);

    const sitAmt = sm(0.0, 0.06) * (1 - sm(0.86, 0.90));
    const standAmt = sm(0.86, 0.91);
    const hopT = THREE.MathUtils.clamp((cy - 0.875) / 0.065, 0, 1);
    const hopArc = Math.sin(hopT * Math.PI);
    const hopApex = Math.pow(hopArc, 1.15);
    const landCushion = cy > 0.935 ? Math.sin(THREE.MathUtils.clamp((cy - 0.935) / 0.035, 0, 1) * Math.PI) : 0;
    const reliefHold = sm(0.92, 0.96);

    // Seated sneaker removals (calm, relaxed, NO arm balancing needed!)
    const lShoeLift = sm(0.07, 0.13) * (1 - sm(0.19, 0.23));
    const lShoePull = sm(0.13, 0.19) * (1 - sm(0.19, 0.22));
    const rShoeLift = sm(0.23, 0.29) * (1 - sm(0.35, 0.39));
    const rShoePull = sm(0.29, 0.35) * (1 - sm(0.35, 0.38));

    // Stocking pull progress phases
    const lStReach = sm(0.38, 0.42) * (1 - sm(0.56, 0.60));
    const lStPull = sm(0.41, 0.56); // 0 -> 1 pulling cuff thigh -> knee -> calf -> toes
    const lStActive = sm(0.38, 0.41) * (1 - sm(0.59, 0.63));
    const lFlickT = THREE.MathUtils.clamp((cy - 0.575) / 0.045, 0, 1);
    const lFlick = Math.sin(lFlickT * Math.PI * 2) * Math.sin(lFlickT * Math.PI);

    const rStReach = sm(0.62, 0.66) * (1 - sm(0.80, 0.84));
    const rStPull = sm(0.65, 0.80);
    const rStActive = sm(0.62, 0.65) * (1 - sm(0.83, 0.87));
    const rFlickT = THREE.MathUtils.clamp((cy - 0.815) / 0.045, 0, 1);
    const rFlick = Math.sin(rFlickT * Math.PI * 2) * Math.sin(rFlickT * Math.PI);

    const pushOff = sm(0.85, 0.878) * (1 - sm(0.88, 0.905));

    // Pelvis height matching `sit` cleanly on the wide oak seat block + joyful forward hop!
    pose.pelvisY =
      THREE.MathUtils.lerp(0.985, 0.545, sitAmt) +
      hopApex * 0.19 -
      landCushion * 0.075 -
      pushOff * 0.035;
    pose.pelvisZ = standAmt * 0.30;
    pose.pelvisX = -0.025 * lStActive + 0.025 * rStActive;
    pose.pelvisRx = -0.05 * sitAmt + 0.12 * (lStReach + rStReach) + 0.22 * pushOff - 0.08 * hopApex;
    pose.pelvisRy = 0.08 * lStActive - 0.08 * rStActive + 0.04 * lShoeLift - 0.04 * rShoeLift;
    pose.pelvisRz = 0.025 * lStActive - 0.025 * rStActive;

    // Upper body leans naturally forward while pulling stockings, then opens joyfully on hop!
    const pullDepthL = lStActive * lStPull;
    const pullDepthR = rStActive * rStPull;
    const pullDepth = Math.max(pullDepthL, pullDepthR);
    const reachAny = Math.max(lStReach, rStReach);
    const shoeAny = Math.max(lShoeLift, rShoeLift);

    pose.spineRx =
      0.05 * sitAmt +
      0.12 * shoeAny +
      (0.32 + 0.36 * pullDepth) * reachAny +
      0.24 * pushOff -
      0.10 * hopApex;
    pose.spineRy = 0.14 * lStActive - 0.14 * rStActive;
    pose.spineRz = 0.03 * lStActive - 0.03 * rStActive;
    pose.chestRx = 0.06 * reachAny - 0.06 * hopApex;
    pose.neckRx = 0.06 * sitAmt + 0.14 * reachAny - 0.10 * hopApex;
    pose.headRx = 0.04 * sitAmt + 0.12 * shoeAny + 0.28 * reachAny - 0.14 * hopApex - 0.04 * reliefHold;
    pose.headRy = 0.12 * lStActive - 0.12 * rStActive + 0.06 * Math.sin(t * 0.9) * reliefHold;
    pose.headRz = -0.05 * lStActive + 0.05 * rStActive + 0.06 * reliefHold;

    // Legs: relaxed seated baseline, slight lift for shoe peel, angled toward hands during stocking pull!
    const baseThRx = -1.48 * sitAmt - 0.42 * hopApex * 0.45 - 0.18 * landCushion;
    const baseShnRx = 1.44 * sitAmt + 0.56 * hopApex * 0.45 + 0.32 * landCushion;

    pose.lThRx =
      baseThRx +
      0.12 * lShoeLift -
      0.16 * lStActive +
      0.08 * lFlickT * (1 - lFlickT);
    pose.lThRy = 0.04 * sitAmt - 0.08 * lStActive;
    pose.lThRz = 0.035 * sitAmt - 0.04 * lStActive;
    pose.lShnRx =
      baseShnRx -
      0.86 * lShoeLift -
      0.18 * lShoePull -
      0.34 * lStActive * THREE.MathUtils.smoothstep(lStPull, 0.25, 0.85) +
      0.18 * lFlick;
    pose.lFtRx =
      0.06 * sitAmt +
      0.18 * lShoeLift +
      0.12 * lStActive * lStPull +
      0.42 * lFlick;

    pose.rThRx =
      baseThRx +
      0.12 * rShoeLift -
      0.16 * rStActive +
      0.08 * rFlickT * (1 - rFlickT);
    pose.rThRy = -0.04 * sitAmt + 0.08 * rStActive;
    pose.rThRz = -0.035 * sitAmt + 0.04 * rStActive;
    pose.rShnRx =
      baseShnRx -
      0.86 * rShoeLift -
      0.18 * rShoePull -
      0.34 * rStActive * THREE.MathUtils.smoothstep(rStPull, 0.25, 0.85) +
      0.18 * rFlick;
    pose.rFtRx =
      0.06 * sitAmt +
      0.18 * rShoeLift +
      0.12 * rStActive * rStPull +
      0.42 * rFlick;

    // Arms: sweep behind hips to smooth skirt down during sit-down (0..0.085) ->
    // rest CLEANLY ON TOP OF THE OAK BLOCK (exact same pose as `sit`!) ->
    // reach smoothly down BOTH sides of active leg cuff -> push off -> joyful open relief!
    const skirtTuck = Math.sin(THREE.MathUtils.clamp(cy / 0.085, 0, 1) * Math.PI) * sm(0.0, 0.015);
    const restL = sitAmt * (1 - Math.max(lStActive, rStActive, pushOff, skirtTuck));
    const reliefArms = THREE.MathUtils.clamp(hopApex + reliefHold * 0.45, 0, 1);

    // Base oak-block-resting seated hands + graceful skirt-smoothing sweep while lowering onto block!
    let lShRz = 0.06 * restL - 0.04 * skirtTuck;
    let lUaRx = -0.02 * restL + 0.54 * skirtTuck;
    let lUaRy = 0.08 * restL - 0.24 * skirtTuck;
    let lUaRz = 0.40 * restL + 0.24 * skirtTuck + 0.14 * (1 - sitAmt) * (1 - skirtTuck);
    let lFaRx = -0.18 * restL - 0.58 * skirtTuck - 0.14 * (1 - sitAmt) * (1 - skirtTuck);
    let lHdRx = 0.22 * restL + 0.32 * skirtTuck;
    let lHdRz = -0.22 * restL + 0.18 * skirtTuck;

    let rShRz = -0.06 * restL + 0.04 * skirtTuck;
    let rUaRx = -0.02 * restL + 0.54 * skirtTuck;
    let rUaRy = -0.08 * restL + 0.24 * skirtTuck;
    let rUaRz = -0.40 * restL - 0.24 * skirtTuck - 0.14 * (1 - sitAmt) * (1 - skirtTuck);
    let rFaRx = -0.18 * restL - 0.58 * skirtTuck - 0.14 * (1 - sitAmt) * (1 - skirtTuck);
    let rHdRx = 0.22 * restL + 0.32 * skirtTuck;
    let rHdRz = 0.22 * restL - 0.18 * skirtTuck;

    if (lStActive > 0.001) {
      // Both hands grab opposite sides of LEFT stocking cuff and track it downward toward toes!
      const reachDown = -0.62 - 0.48 * lStPull;
      const elbFlex = -0.58 + 0.34 * lStPull;
      lShRz = THREE.MathUtils.lerp(lShRz, 0, lStActive);
      lUaRx = THREE.MathUtils.lerp(lUaRx, reachDown, lStActive);
      lUaRy = THREE.MathUtils.lerp(lUaRy, -0.16, lStActive);
      lUaRz = THREE.MathUtils.lerp(lUaRz, 0.06, lStActive);
      lFaRx = THREE.MathUtils.lerp(lFaRx, elbFlex, lStActive);
      lHdRx = THREE.MathUtils.lerp(lHdRx, 0, lStActive);
      lHdRz = THREE.MathUtils.lerp(lHdRz, 0, lStActive);

      rShRz = THREE.MathUtils.lerp(rShRz, 0, lStActive);
      rUaRx = THREE.MathUtils.lerp(rUaRx, reachDown - 0.04, lStActive);
      rUaRy = THREE.MathUtils.lerp(rUaRy, -0.48 + 0.10 * lStPull, lStActive);
      rUaRz = THREE.MathUtils.lerp(rUaRz, 0.24, lStActive);
      rFaRx = THREE.MathUtils.lerp(rFaRx, elbFlex, lStActive);
      rHdRx = THREE.MathUtils.lerp(rHdRx, 0, lStActive);
      rHdRz = THREE.MathUtils.lerp(rHdRz, 0, lStActive);
    }
    if (rStActive > 0.001) {
      const reachDown = -0.62 - 0.48 * rStPull;
      const elbFlex = -0.58 + 0.34 * rStPull;
      rShRz = THREE.MathUtils.lerp(rShRz, 0, rStActive);
      rUaRx = THREE.MathUtils.lerp(rUaRx, reachDown, rStActive);
      rUaRy = THREE.MathUtils.lerp(rUaRy, 0.16, rStActive);
      rUaRz = THREE.MathUtils.lerp(rUaRz, -0.06, rStActive);
      rFaRx = THREE.MathUtils.lerp(rFaRx, elbFlex, rStActive);
      rHdRx = THREE.MathUtils.lerp(rHdRx, 0, rStActive);
      rHdRz = THREE.MathUtils.lerp(rHdRz, 0, rStActive);

      lShRz = THREE.MathUtils.lerp(lShRz, 0, rStActive);
      lUaRx = THREE.MathUtils.lerp(lUaRx, reachDown - 0.04, rStActive);
      lUaRy = THREE.MathUtils.lerp(lUaRy, 0.48 - 0.10 * rStPull, rStActive);
      lUaRz = THREE.MathUtils.lerp(lUaRz, -0.24, rStActive);
      lFaRx = THREE.MathUtils.lerp(lFaRx, elbFlex, rStActive);
      lHdRx = THREE.MathUtils.lerp(lHdRx, 0, rStActive);
      lHdRz = THREE.MathUtils.lerp(lHdRz, 0, rStActive);
    }

    if (pushOff > 0.001) {
      lUaRx = THREE.MathUtils.lerp(lUaRx, 0.16, pushOff);
      lUaRz = THREE.MathUtils.lerp(lUaRz, 0.38, pushOff);
      lFaRx = THREE.MathUtils.lerp(lFaRx, -0.24, pushOff);
      lHdRx = THREE.MathUtils.lerp(lHdRx, 0.24, pushOff);
      rUaRx = THREE.MathUtils.lerp(rUaRx, 0.16, pushOff);
      rUaRz = THREE.MathUtils.lerp(rUaRz, -0.38, pushOff);
      rFaRx = THREE.MathUtils.lerp(rFaRx, -0.24, pushOff);
      rHdRx = THREE.MathUtils.lerp(rHdRx, 0.24, pushOff);
    }

    if (reliefArms > 0.001) {
      lShRz = THREE.MathUtils.lerp(lShRz, 0, reliefArms);
      lUaRx = THREE.MathUtils.lerp(lUaRx, -0.78 * hopApex - 0.06 * reliefHold, reliefArms);
      lUaRz = THREE.MathUtils.lerp(lUaRz, 0.56 * hopApex + 0.24 * reliefHold, reliefArms);
      lFaRx = THREE.MathUtils.lerp(lFaRx, -0.22 - 0.12 * reliefHold, reliefArms);
      lHdRx = THREE.MathUtils.lerp(lHdRx, 0, reliefArms);
      lHdRz = THREE.MathUtils.lerp(lHdRz, 0, reliefArms);
      rShRz = THREE.MathUtils.lerp(rShRz, 0, reliefArms);
      rUaRx = THREE.MathUtils.lerp(rUaRx, -0.78 * hopApex - 0.06 * reliefHold, reliefArms);
      rUaRz = THREE.MathUtils.lerp(rUaRz, -0.56 * hopApex - 0.24 * reliefHold, reliefArms);
      rFaRx = THREE.MathUtils.lerp(rFaRx, -0.22 - 0.12 * reliefHold, reliefArms);
      rHdRx = THREE.MathUtils.lerp(rHdRx, 0, reliefArms);
      rHdRz = THREE.MathUtils.lerp(rHdRz, 0, reliefArms);
    }

    pose.lShRz = lShRz;
    pose.lUaRx = lUaRx;
    pose.lUaRy = lUaRy;
    pose.lUaRz = lUaRz;
    pose.lFaRx = lFaRx;
    pose.lHdRx = lHdRx;
    pose.lHdRz = lHdRz;
    pose.rShRz = rShRz;
    pose.rUaRx = rUaRx;
    pose.rUaRy = rUaRy;
    pose.rUaRz = rUaRz;
    pose.rFaRx = rFaRx;
    pose.rHdRx = rHdRx;
    pose.rHdRz = rHdRz;

    pose.shadowScale = THREE.MathUtils.clamp(
      1.24 * sitAmt + (1.0 - hopApex * 0.35) * (1 - sitAmt),
      0.66,
      1.24
    );
  } else if (anim === 'hug') {
    // Tender deep hug synced to player waist-hugging arms (Yuki's arms wrap HIGHER over shoulders -> zero clip!)
    const tune = interactTuning.hug;
    const squeeze = 0.5 + 0.5 * Math.sin(t * 1.9);
    const sqHold = Math.pow(squeeze, 1.35);
    const hugSway = Math.sin(t * 1.2);
    const sigh = Math.sin(t * 1.9 - 0.8);
    pose.pelvisY = 0.985 - sqHold * 0.008;
    pose.pelvisZ = 0.0;
    pose.pelvisRx = 0.0;
    pose.pelvisRy = 0.0;
    pose.pelvisRz = hugSway * 0.014;

    pose.spineRx = tune.girlLean + sqHold * 0.036;
    pose.spineRy = hugSway * 0.024;
    pose.spineRz = hugSway * 0.028;
    pose.chestRx = sigh * 0.022;
    pose.neckRx = sqHold * 0.025;
    pose.headRx = 0.08 + sqHold * 0.042;
    pose.headRy = 0.44 + hugSway * 0.04;
    pose.headRz = -0.22 - hugSway * 0.032 - sqHold * 0.03;

    // Alternating tender squeeze wave between left and right arms
    const altL = 0.5 + 0.5 * Math.sin(t * 1.9 - 0.35);
    const altR = 0.5 + 0.5 * Math.sin(t * 1.9 + 0.35);
    pose.lUaRx = -1.52 - altL * 0.045;
    pose.lUaRy = -0.10 - altL * 0.032;
    pose.lUaRz = 0.36;
    pose.lFaRx = -0.56 - altL * 0.055;
    pose.lFaRz = -0.20;

    pose.rUaRx = -1.52 - altR * 0.045;
    pose.rUaRy = 0.10 + altR * 0.032;
    pose.rUaRz = -0.36;
    pose.rFaRx = -0.56 - altR * 0.055;
    pose.rFaRz = 0.20;

    pose.lThRx = 0.0;
    pose.lShnRx = sqHold * 0.035;
    pose.lFtRx = 0.0;
    pose.rThRx = 0.0;
    pose.rShnRx = sqHold * 0.035;
    pose.rFtRx = 0.0;

    pose.shadowScale = 1.04;
  } else if (anim === 'headpat') {
    // Blissful headpat reaction tracking the player's sweeping palm with soft knee bob
    const tune = interactTuning.headpat;
    const patOsc = Math.sin(t * 4.0);
    const sweep = Math.sin(t * 2.0);
    const bliss = 0.5 + 0.5 * Math.sin(t * 1.35);
    pose.pelvisY = 0.985 - Math.abs(patOsc) * 0.008;
    pose.pelvisZ = 0.0;
    pose.pelvisRx = 0.0;
    pose.pelvisRy = sweep * 0.02;
    pose.pelvisRz = sweep * 0.015;

    pose.spineRx = tune.girlLean + patOsc * 0.02;
    pose.spineRy = sweep * 0.03;
    pose.spineRz = sweep * 0.018;
    pose.chestRx = bliss * 0.018;
    pose.neckRx = 0.02;
    pose.headRx = 0.15 + patOsc * 0.048;
    pose.headRy = sweep * 0.065;
    pose.headRz = 0.04 + 0.10 * sweep;

    pose.lUaRx = -0.22 - bliss * 0.04;
    pose.lUaRz = 0.14;
    pose.lFaRx = -0.60 - bliss * 0.06;
    pose.rUaRx = -0.22 - bliss * 0.04;
    pose.rUaRz = -0.14;
    pose.rFaRx = -0.60 - bliss * 0.06;

    pose.lThRx = 0.0;
    pose.lShnRx = Math.max(0, patOsc) * 0.04;
    pose.lFtRx = 0.0;
    pose.rThRx = 0.0;
    pose.rShnRx = Math.max(0, patOsc) * 0.04;
    pose.rFtRx = 0.0;

    pose.shadowScale = 1.02;
  } else if (anim === 'spank') {
    // Doki-doki spank reaction: back to Steve, forward lean 0.28, sharp shoulder jolt,
    // knee dip, subtle hip kick, trembling flustered breath, over-shoulder glance, hand near mouth, blushing!
    const tune = interactTuning.spank;
    const lean = tune.girlLean;
    const u = (t / 1.8) % 1.0; // exact 36-tick MC cycle at 20 TPS
    const impactSpike =
      u >= 0.29 && u < 0.56
        ? Math.sin(((u - 0.29) / 0.27) * Math.PI)
        : 0;
    const react =
      u >= 0.29
        ? Math.min(1, Math.max(0, (u - 0.29) / 0.08)) * Math.min(1, Math.max(0, (1 - u) / 0.36))
        : 0;
    const shiverDecay = u >= 0.30 ? Math.exp(-(u - 0.30) * 5.2) : 0;
    const shiver = Math.sin(t * 28.0) * shiverDecay;
    const hipKick = impactSpike * 0.095 + Math.sin(u * Math.PI * 2) * react * 0.025;
    const kneeDip = impactSpike * 0.14 + react * 0.04;
    // Brief shy flinch down on impact then gazing back straight over her right shoulder
    const glanceBack = 1.0 - impactSpike * 0.16;

    pose.pelvisY = 0.985 + impactSpike * 0.032 - kneeDip * 0.045;
    pose.pelvisZ = -impactSpike * 0.024;
    pose.pelvisRx = lean * 0.28 + impactSpike * 0.085;
    pose.pelvisRy = Math.PI + hipKick * 0.55;
    pose.pelvisRz = hipKick * 0.65;

    pose.spineRx = lean * 0.72 + react * 0.095 + shiver * 0.012;
    pose.spineRy = -0.28 - impactSpike * 0.09;
    pose.spineRz = -hipKick * 0.42;
    pose.chestRx = impactSpike * 0.05 + Math.sin(t * 4.8) * 0.018 * (0.4 + 0.6 * react);
    pose.neckRx = -impactSpike * 0.04;
    pose.headRx = 0.02 - lean * 0.45 - react * 0.04 + impactSpike * 0.11;
    pose.headRy = -1.24 * glanceBack;
    pose.headRz = -0.08 - impactSpike * 0.075 + shiver * 0.014;

    // Right shoulder jolts slightly & hand hovers delicately right near her mouth/chin (eyes stay visible!)
    pose.rShRx = -impactSpike * 0.08;
    pose.rShRz = -impactSpike * 0.05;
    pose.rUaRx = -1.18 - lean * 0.35 - react * 0.06 - impactSpike * 0.08;
    pose.rUaRy = 0.28;
    pose.rUaRz = -0.06;
    pose.rFaRx = -1.56 - impactSpike * 0.06;
    pose.rFaRz = 0.24;

    // Left arm catches softly outward on startled recoil
    pose.lShRx = -impactSpike * 0.06;
    pose.lUaRx = -0.14 - react * 0.08 - impactSpike * 0.18;
    pose.lUaRy = 0.0;
    pose.lUaRz = 0.16 + impactSpike * 0.14;
    pose.lFaRx = -0.42 - impactSpike * 0.26;
    pose.lFaRz = 0.0;

    pose.lThRx = -lean * 0.28 - kneeDip * 0.45;
    pose.lShnRx = kneeDip;
    pose.lFtRx = isHana ? 0.62 : 0.0;
    pose.rThRx = -lean * 0.28 - kneeDip * 0.45;
    pose.rShnRx = kneeDip;
    pose.rFtRx = isHana ? 0.62 : 0.0;
    if (isHana) {
      pose.pelvisY += 0.036;
    }

    pose.shadowScale = 1.03;
  } else if (anim === 'squeeze') {
    // Completely planted, upright, symmetrical blushing pose ("Жмякать" — zero turning, zero bouncing, zero laughing!)
    // Synchronized dual-phase doki-doki breath catch + subtle shy shoulder micro-tension + irregular chest glance!
    const cg = getChestGlance(t, 2);
    const wave = 0.5 + 0.5 * Math.sin(t * 1.9);
    // Smooth hypnotic press -> brief breathless hold -> soft release
    const pressHold = THREE.MathUtils.smoothstep(wave, 0.18, 0.82);
    const breathCatch = Math.sin(t * 1.9 - 0.3) * 0.012 + pressHold * 0.022;
    const microShiver = Math.sin(t * 22.0) * pressHold * 0.004;

    pose.pelvisX = 0.0;
    pose.pelvisY = isHana ? 0.985 + 0.036 : 0.985;
    pose.pelvisZ = 0.0;
    pose.pelvisRx = 0.0;
    pose.pelvisRy = 0.0;
    pose.pelvisRz = 0.0;

    pose.spineRx = 0.0;
    pose.spineRy = 0.0;
    pose.spineRz = 0.0;
    pose.chestRx = breathCatch + microShiver;
    pose.neckRx = cg.weight * 0.07 + pressHold * 0.015;
    pose.neckRy = 0.0;
    pose.neckRz = 0.0;
    pose.headRx = 0.06 + cg.weight * 0.30 + pressHold * 0.028;
    pose.headRy = 0.0;
    pose.headRz = 0.0;

    // Symmetrical subtle inward shoulder draw & tiny trembling elbow tension on hold
    pose.lShRx = 0.0;
    pose.lShRz = pressHold * 0.032 + microShiver;
    pose.rShRx = 0.0;
    pose.rShRz = -pressHold * 0.032 - microShiver;
    pose.lUaRx = -0.08 - pressHold * 0.035;
    pose.lUaRy = 0.0;
    pose.lUaRz = 0.12 - pressHold * 0.022;
    pose.lFaRx = -0.22 - pressHold * 0.11;
    pose.lFaRz = 0.0;
    pose.rUaRx = -0.08 - pressHold * 0.035;
    pose.rUaRy = 0.0;
    pose.rUaRz = -0.12 + pressHold * 0.022;
    pose.rFaRx = -0.22 - pressHold * 0.11;
    pose.rFaRz = 0.0;

    pose.lThRx = 0.0;
    pose.lThRy = 0.0;
    pose.lThRz = 0.0;
    pose.lShnRx = 0.0;
    pose.lFtRx = isHana ? 0.62 : 0.0;
    pose.rThRx = 0.0;
    pose.rThRy = 0.0;
    pose.rThRz = 0.0;
    pose.rShnRx = 0.0;
    pose.rFtRx = isHana ? 0.62 : 0.0;

    pose.shadowScale = 1.0;
  } else if (anim === 'thigh_stroke') {
    // Romantic kneeling bare-thigh caress ("По бедру"):
    // Steve kneels gracefully in front of her, gently gazing up while his right hand glides slowly
    // up & down her bare outer left thigh right beneath the pleated skirt edge (above the stocking cuff).
    // Yuki stands in a graceful shy contrapposto with her left leg stepped slightly forward,
    // right hand resting warmly toward Steve's shoulder, left hand delicately holding the side of her skirt!
    const tune = interactTuning.thigh_stroke;
    const u = (t / 3.2) % 1.0; // exact 64-tick MC cycle at 20 TPS
    // 0.00..0.42 silky stroke UP -> 0.42..0.62 lingering tender caress -> 0.62..0.94 smooth stroke DOWN -> 0.94..1.00 breath
    const stroke =
      u < 0.42
        ? 0.5 - 0.5 * Math.cos((u / 0.42) * Math.PI)
        : u < 0.62
          ? 0.96 + 0.04 * Math.sin(((u - 0.42) / 0.20) * Math.PI * 2.0)
          : u < 0.94
            ? 0.5 + 0.5 * Math.cos(((u - 0.62) / 0.32) * Math.PI)
            : 0;
    const nearHem = THREE.MathUtils.smoothstep(stroke, 0.55, 1.0);
    const swayS = Math.sin(t * 1.15);
    const shiver = Math.sin(t * 25.0) * nearHem * 0.007;
    const breathCatch = Math.sin(t * 2.05) * 0.015 + nearHem * 0.032;

    pose.pelvisX = 0.012 + swayS * 0.008;
    pose.pelvisY = (isHana ? 0.980 + 0.036 : 0.980) - nearHem * 0.012;
    pose.pelvisZ = -nearHem * 0.008;
    pose.pelvisRx = 0.03 + nearHem * 0.02;
    pose.pelvisRy = 0.06 + swayS * 0.022;
    pose.pelvisRz = -0.04 + swayS * 0.018;

    pose.spineRx = tune.girlLean + nearHem * 0.045 + shiver * 0.5;
    pose.spineRy = -0.04 - swayS * 0.018;
    pose.spineRz = 0.035 - swayS * 0.014;
    pose.chestRx = breathCatch + shiver;
    pose.neckRx = 0.06 + nearHem * 0.03;
    pose.headRx = 0.28 + nearHem * 0.045;
    pose.headRy = -0.04 + swayS * 0.028;
    pose.headRz = -0.08 - swayS * 0.02 + shiver * 1.2;

    // Right hand rests softly forward toward Steve's shoulder for shy balance
    pose.rShRx = -0.02 - nearHem * 0.02;
    pose.rShRz = -0.02 * nearHem - shiver;
    pose.rUaRx = -0.78 - nearHem * 0.05;
    pose.rUaRy = 0.14 + nearHem * 0.03;
    pose.rUaRz = -0.10;
    pose.rFaRx = -0.62 - nearHem * 0.06;
    pose.rFaRz = 0.16;
    pose.rHdRx = 0.14;

    // Left hand delicately gathers the outer left side of her pleated skirt (clearly separated from Steve's wrist!)
    pose.lShRx = 0.01 * nearHem;
    pose.lShRz = 0.025 * nearHem + shiver;
    pose.lUaRx = -0.18 - nearHem * 0.04;
    pose.lUaRy = -0.22;
    pose.lUaRz = 0.38 + nearHem * 0.04;
    pose.lFaRx = -0.58 - nearHem * 0.08;
    pose.lFaRz = -0.24;
    pose.lHdRx = 0.16;

    // Graceful contrapposto: left leg stepped forward exposing smooth bare thigh & stocking cuff!
    pose.lThRx = -0.20 - nearHem * 0.02;
    pose.lThRy = 0.04;
    pose.lThRz = 0.03;
    pose.lShnRx = 0.22 + nearHem * 0.04;
    pose.lFtRx = isHana ? 0.62 : 0.0;

    pose.rThRx = 0.06;
    pose.rThRy = -0.04;
    pose.rThRz = -0.03;
    pose.rShnRx = 0.04;
    pose.rFtRx = isHana ? 0.62 : 0.0;

    pose.shadowScale = 1.03;
  } else if (anim === 'bed_sleep') {
    // Cozy flat-on-back sleep pose directly on the bed mattress (y = 0.5625 m, pillow at z = -0.72 m).
    // Local +Z (face/chest) points straight UP (+Y), local +Y (head) rests gently on pillow (-Z).
    const sleepBreath = Math.sin(t * 1.45);

    pose.pelvisX = 0.0;
    pose.pelvisY = 0.668 + sleepBreath * 0.004;
    pose.pelvisZ = -0.18;

    pose.pelvisRy = 0.0;
    pose.pelvisRx = -Math.PI * 0.5;
    pose.pelvisRz = 0.0;

    pose.spineRx = 0.03 + sleepBreath * 0.016;
    pose.spineRy = 0.0;
    pose.spineRz = 0.0;
    pose.chestRx = sleepBreath * 0.024;
    pose.neckRx = 0.04;
    pose.headRx = 0.10 + sleepBreath * 0.008;
    pose.headRy = 0.12; // gently tilted slightly on pillow
    pose.headRz = 0.04;

    // Relaxed legs resting comfortably flat along the mattress
    pose.lThRx = -0.04;
    pose.lThRy = 0.0;
    pose.lThRz = 0.06;
    pose.lShnRx = 0.12;
    pose.lFtRx = 0.28;

    pose.rThRx = -0.06;
    pose.rThRy = 0.0;
    pose.rThRz = -0.07;
    pose.rShnRx = 0.16;
    pose.rFtRx = 0.26;

    // Arms relaxed naturally: left hand resting gently near tummy, right arm resting softly at her side
    pose.lUaRx = -0.18 + sleepBreath * 0.016;
    pose.lUaRy = -0.06;
    pose.lUaRz = 0.22;
    pose.lFaRx = -0.82;
    pose.lHdRx = 0.0;
    pose.lHdRz = 0.0;

    pose.rUaRx = -0.06 + sleepBreath * 0.012;
    pose.rUaRy = 0.0;
    pose.rUaRz = -0.26;
    pose.rFaRx = -0.28;
    pose.rHdRx = 0.0;
    pose.rHdRz = 0.0;

    pose.shadowScale = 0.55;
  }

  return pose;
}

const _soleL = new THREE.Vector3();
const _soleR = new THREE.Vector3();
const _targetExpPos = new THREE.Vector3();
const _dropFloorQuat = new THREE.Quaternion();
const _dropEuler = new THREE.Euler();

/**
 * Smoothly updates exploded-view separations and per-part visibility flags.
 */
export function applyPartInspection(
  rig: YukiRig,
  phys: YukiPhysicsState,
  explodeAmount: number,
  visibility: PartVisibilityMap,
  dt: number
) {
  phys.explodeCurrent = THREE.MathUtils.damp(phys.explodeCurrent, explodeAmount, 8.5, dt);
  const e = phys.explodeCurrent;

  for (let i = 0; i < rig.explodables.length; i++) {
    const entry = rig.explodables[i];
    const isDetachedShoe =
      (entry.object === rig.leftShoeGroup && phys.leftShoeDetached) ||
      (entry.object === rig.rightShoeGroup && phys.rightShoeDetached);
    if (!isDetachedShoe) {
      _targetExpPos.copy(entry.basePos).addScaledVector(entry.explodeDelta, e);
      entry.object.position.copy(_targetExpPos);
    }
    entry.object.visible = visibility[entry.id];
  }
}

export function updateYukiRigPhysics(
  rig: YukiRig,
  phys: YukiPhysicsState,
  target: AnimPose,
  dt: number,
  elapsed: number,
  windStrength: number,
  anim: AnimationId = 'idle',
  alignNeutral = false,
  steveLook?: SteveLookInput
) {
  const damp = (cur: number, dst: number, speed: number) =>
    THREE.MathUtils.damp(cur, dst, speed, dt);

  // Hierarchical follow-through speeds (hips lead -> spine -> chest/shoulders -> forearms/wrists/head lag!)
  const kPelvis = alignNeutral ? 14 : 12.0;
  const kSpine = alignNeutral ? 14 : 9.6;
  const kChest = alignNeutral ? 14 : 7.8;
  const kHead = alignNeutral ? 14 : 7.4;
  const kSh = alignNeutral ? 14 : 9.2;
  const kUa = alignNeutral ? 14 : 8.6;
  const kFa = alignNeutral ? 14 : 7.0;
  const kHd = alignNeutral ? 14 : 6.4;
  const kLeg = alignNeutral ? 14 : 11.2;

  const isBedAnim = anim === 'bed_sleep';
  rig.pelvis.rotation.order = isBedAnim ? 'ZYX' : 'XYZ';
  rig.pelvis.position.x = damp(rig.pelvis.position.x, target.pelvisX, kPelvis);
  rig.pelvis.position.y = damp(rig.pelvis.position.y, target.pelvisY, kPelvis);
  rig.pelvis.position.z = damp(rig.pelvis.position.z, target.pelvisZ, kPelvis);
  rig.pelvis.rotation.x = damp(rig.pelvis.rotation.x, target.pelvisRx, kPelvis);
  rig.pelvis.rotation.y =
    target.pelvisRy === 0 && Math.abs(rig.pelvis.rotation.y) > Math.PI
      ? damp(rig.pelvis.rotation.y % (Math.PI * 2), 0, kPelvis)
      : damp(rig.pelvis.rotation.y, target.pelvisRy, kPelvis);
  rig.pelvis.rotation.z = damp(rig.pelvis.rotation.z, target.pelvisRz, kPelvis);

  rig.spine.rotation.x = damp(rig.spine.rotation.x, target.spineRx, kSpine);
  rig.spine.rotation.y = damp(rig.spine.rotation.y, target.spineRy, kSpine);
  rig.spine.rotation.z = damp(rig.spine.rotation.z, target.spineRz, kSpine);
  rig.chestPivot.rotation.x = damp(rig.chestPivot.rotation.x, target.chestRx, kChest);

  rig.neck.rotation.x = damp(rig.neck.rotation.x, target.neckRx, kHead + 1.0);
  rig.neck.rotation.y = damp(rig.neck.rotation.y, target.neckRy, kHead + 1.0);
  rig.neck.rotation.z = damp(rig.neck.rotation.z, target.neckRz, kHead + 1.0);

  rig.head.rotation.x = damp(rig.head.rotation.x, target.headRx, kHead);
  rig.head.rotation.y = damp(rig.head.rotation.y, target.headRy, kHead);
  rig.head.rotation.z = damp(rig.head.rotation.z, target.headRz, kHead);

  rig.leftShoulder.rotation.x = damp(rig.leftShoulder.rotation.x, target.lShRx, kSh);
  rig.leftShoulder.rotation.z = damp(rig.leftShoulder.rotation.z, target.lShRz, kSh);
  rig.leftUpperArm.rotation.x = damp(rig.leftUpperArm.rotation.x, target.lUaRx, kUa);
  rig.leftUpperArm.rotation.y = damp(rig.leftUpperArm.rotation.y, target.lUaRy, kUa);
  rig.leftUpperArm.rotation.z = damp(rig.leftUpperArm.rotation.z, target.lUaRz, kUa);
  rig.leftForearm.rotation.x = damp(rig.leftForearm.rotation.x, target.lFaRx, kFa);
  rig.leftForearm.rotation.z = damp(rig.leftForearm.rotation.z, target.lFaRz, kFa);
  rig.leftHand.rotation.x = damp(rig.leftHand.rotation.x, target.lHdRx, kHd);
  rig.leftHand.rotation.z = damp(rig.leftHand.rotation.z, target.lHdRz, kHd);

  rig.rightShoulder.rotation.x = damp(rig.rightShoulder.rotation.x, target.rShRx, kSh);
  rig.rightShoulder.rotation.z = damp(rig.rightShoulder.rotation.z, target.rShRz, kSh);
  rig.rightUpperArm.rotation.x = damp(rig.rightUpperArm.rotation.x, target.rUaRx, kUa);
  rig.rightUpperArm.rotation.y = damp(rig.rightUpperArm.rotation.y, target.rUaRy, kUa);
  rig.rightUpperArm.rotation.z = damp(rig.rightUpperArm.rotation.z, target.rUaRz, kUa);
  rig.rightForearm.rotation.x = damp(rig.rightForearm.rotation.x, target.rFaRx, kFa);
  rig.rightForearm.rotation.z = damp(rig.rightForearm.rotation.z, target.rFaRz, kFa);
  rig.rightHand.rotation.x = damp(rig.rightHand.rotation.x, target.rHdRx, kHd);
  rig.rightHand.rotation.z = damp(rig.rightHand.rotation.z, target.rHdRz, kHd);

  rig.leftThigh.rotation.x = damp(rig.leftThigh.rotation.x, target.lThRx, kLeg);
  rig.leftThigh.rotation.y = damp(rig.leftThigh.rotation.y, target.lThRy, kLeg);
  rig.leftThigh.rotation.z = damp(rig.leftThigh.rotation.z, target.lThRz, kLeg);
  rig.leftShin.rotation.x = damp(rig.leftShin.rotation.x, target.lShnRx, kLeg);
  rig.leftFoot.rotation.x = damp(rig.leftFoot.rotation.x, target.lFtRx, kLeg - 1.5);

  rig.rightThigh.rotation.x = damp(rig.rightThigh.rotation.x, target.rThRx, kLeg);
  rig.rightThigh.rotation.y = damp(rig.rightThigh.rotation.y, target.rThRy, kLeg);
  rig.rightThigh.rotation.z = damp(rig.rightThigh.rotation.z, target.rThRz, kLeg);
  rig.rightShin.rotation.x = damp(rig.rightShin.rotation.x, target.rShnRx, kLeg);
  rig.rightFoot.rotation.x = damp(rig.rightFoot.rotation.x, target.rFtRx, kLeg - 1.5);

  // Live proximity head-tracking & smooth turning toward Steve when he comes close!
  if (
    steveLook?.enabled &&
    steveLook.targetWorldPos &&
    !alignNeutral &&
    !steveLook.activeHug &&
    anim !== 'takeoff_shoes' &&
    anim !== 'takeoff_stockings'
  ) {
    const dx = steveLook.targetWorldPos.x - rig.pelvis.position.x;
    const dz = steveLook.targetWorldPos.z - rig.pelvis.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.25 && dist < 3.6) {
      const lookWeight = THREE.MathUtils.smoothstep(3.6 - dist, 0, 1.2);
      const targetYaw = Math.atan2(dx, dz);
      // Normalize angle difference against current body yaw
      const curBodyYaw = rig.pelvis.rotation.y;
      let deltaYaw = targetYaw - curBodyYaw;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;

      // If Steve moves out of Yuki's frontal field of view (|angle| > 60°), smoothly turn body toward him!
      if (Math.abs(deltaYaw) > 1.05 && anim !== 'sit' && anim !== 'twirl') {
        const turnGoal = curBodyYaw + (deltaYaw - Math.sign(deltaYaw) * 0.45);
        rig.pelvis.rotation.y = damp(curBodyYaw, turnGoal, 4.2);
        deltaYaw = targetYaw - rig.pelvis.rotation.y;
        while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
        while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      }

      const clampedYaw = THREE.MathUtils.clamp(deltaYaw, -1.08, 1.08) * lookWeight;
      const headPosY = rig.pelvis.position.y + 0.50;
      const targetPitch = THREE.MathUtils.clamp(
        -Math.atan2(steveLook.targetWorldPos.y - headPosY, dist),
        -0.42,
        0.42
      ) * lookWeight;

      rig.spine.rotation.y = damp(rig.spine.rotation.y, clampedYaw * 0.22, 5.5);
      rig.neck.rotation.y = damp(rig.neck.rotation.y, clampedYaw * 0.30, 6.5);
      rig.head.rotation.y = damp(rig.head.rotation.y, clampedYaw * 0.52, 7.2);
      rig.head.rotation.x = damp(rig.head.rotation.x, targetPitch, 6.8);
    }
  }

  // Occasional irregular glance down at her own chest during idle (then raises gaze back up to player!)
  if (anim === 'idle' && !alignNeutral) {
    const cg = getChestGlance(elapsed, 1);
    if (cg.weight > 0.001) {
      rig.neck.rotation.x += cg.weight * 0.09;
      rig.head.rotation.x += cg.weight * 0.34;
      rig.head.rotation.z += cg.weight * 0.035 * cg.side;
    }
  }

  // Show Minecraft wooden bench block only during Снять чулки (sit is now directly on the floor!)
  rig.seatBlock.visible = anim === 'takeoff_stockings' && !alignNeutral;

  // Shared helper to detach & gently settle a bent sneaker upright onto the floor
  const detachShoe = (
    side: 'left' | 'right',
    shoe: THREE.Group,
    targetX: number,
    targetZ: number
  ) => {
    const isLeft = side === 'left';
    if (isLeft ? phys.leftShoeDetached : phys.rightShoeDetached) return;
    rig.root.updateMatrixWorld(true);
    shoe.getWorldPosition(isLeft ? phys.leftShoeDropStart : phys.rightShoeDropStart);
    shoe.getWorldQuaternion(isLeft ? phys.leftShoeQuat : phys.rightShoeQuat);
    rig.root.add(shoe);
    if (isLeft) {
      phys.leftShoeDetached = true;
      phys.leftShoeDropProgress = 0;
      phys.leftShoeDropTarget.set(targetX, 0.140, targetZ);
      shoe.position.copy(phys.leftShoeDropStart);
      shoe.quaternion.copy(phys.leftShoeQuat);
    } else {
      phys.rightShoeDetached = true;
      phys.rightShoeDropProgress = 0;
      phys.rightShoeDropTarget.set(targetX, 0.140, targetZ);
      shoe.position.copy(phys.rightShoeDropStart);
      shoe.quaternion.copy(phys.rightShoeQuat);
    }
  };

  const stepDroppedShoe = (
    isLeft: boolean,
    shoe: THREE.Group,
    rearFlex: THREE.Group,
    foreFlex: THREE.Group,
    tonguePivot: THREE.Group,
    targetYaw: number,
    dropSpeed: number
  ) => {
    const prog = Math.min(1, (isLeft ? phys.leftShoeDropProgress : phys.rightShoeDropProgress) + dt * dropSpeed);
    if (isLeft) phys.leftShoeDropProgress = prog;
    else phys.rightShoeDropProgress = prog;
    const ease = 1 - Math.pow(1 - prog, 3);
    const arc = prog < 1 ? Math.sin(prog * Math.PI) * 0.020 : 0;
    const start = isLeft ? phys.leftShoeDropStart : phys.rightShoeDropStart;
    const dst = isLeft ? phys.leftShoeDropTarget : phys.rightShoeDropTarget;
    shoe.position.lerpVectors(start, dst, ease);
    shoe.position.y += arc;
    _dropEuler.set((1 - ease) * 0.12, targetYaw * ease, 0);
    _dropFloorQuat.setFromEuler(_dropEuler);
    shoe.quaternion.slerpQuaternions(isLeft ? phys.leftShoeQuat : phys.rightShoeQuat, _dropFloorQuat, ease);

    // Smooth slow spring-back of sneaker crease as it settles onto the floor
    rearFlex.rotation.x = THREE.MathUtils.damp(rearFlex.rotation.x, 0, 4.6, dt);
    foreFlex.rotation.x = THREE.MathUtils.damp(foreFlex.rotation.x, 0, 4.6, dt);
    tonguePivot.rotation.x = THREE.MathUtils.damp(tonguePivot.rotation.x, 0, 4.6, dt);

    const bendClearance =
      Math.abs(Math.sin(rearFlex.rotation.x)) * 0.145 +
      Math.abs(Math.sin(foreFlex.rotation.x)) * 0.035;
    const minCenterY = 0.140 + bendClearance;
    if (shoe.position.y < minCenterY) {
      shoe.position.y = minCenterY;
    }
  };

  // Smoothly update stocking peel along thigh -> knee -> calf -> ankle -> bunched off toes -> flick to floor!
  const updateStockingPeel = (
    isLeft: boolean,
    pullRaw: number,
    flickStart: boolean,
    targetX: number,
    targetZ: number
  ) => {
    const thighGrp = isLeft ? rig.leftStockingThighGroup : rig.rightStockingThighGroup;
    const kneeMesh = isLeft ? rig.leftStockingKnee : rig.rightStockingKnee;
    const shinGrp = isLeft ? rig.leftStockingShinGroup : rig.rightStockingShinGroup;
    const footGrp = isLeft ? rig.leftStockingFootGroup : rig.rightStockingFootGroup;
    const ring = isLeft ? rig.leftStockingRollRing : rig.rightStockingRollRing;
    const pile = isLeft ? rig.leftStockingFloorPile : rig.rightStockingFloorPile;
    const thighParent = isLeft ? rig.leftThigh : rig.rightThigh;
    const shinParent = isLeft ? rig.leftShin : rig.rightShin;
    const footParent = isLeft ? rig.leftFoot : rig.rightFoot;

    const p = THREE.MathUtils.clamp(pullRaw, 0, 1);

    if (flickStart) {
      if (!(isLeft ? phys.leftStockingFlicked : phys.rightStockingFlicked)) {
        rig.root.updateMatrixWorld(true);
        const startVec = isLeft ? phys.leftStockingDropStart : phys.rightStockingDropStart;
        ring.getWorldPosition(startVec);
        if (isLeft) {
          phys.leftStockingFlicked = true;
          phys.leftStockingDropProgress = 0;
          phys.leftStockingDropTarget.set(targetX, 0.0, targetZ);
        } else {
          phys.rightStockingFlicked = true;
          phys.rightStockingDropProgress = 0;
          phys.rightStockingDropTarget.set(targetX, 0.0, targetZ);
        }
        pile.visible = true;
        pile.position.copy(startVec);
      }
      thighGrp.visible = false;
      kneeMesh.visible = false;
      shinGrp.visible = false;
      footGrp.visible = false;
      ring.visible = false;

      const prog = Math.min(
        1,
        (isLeft ? phys.leftStockingDropProgress : phys.rightStockingDropProgress) + dt * 1.45
      );
      if (isLeft) phys.leftStockingDropProgress = prog;
      else phys.rightStockingDropProgress = prog;
      const ease = 1 - Math.pow(1 - prog, 3);
      const tossArc = prog < 1 ? Math.sin(prog * Math.PI) * 0.14 : 0;
      const start = isLeft ? phys.leftStockingDropStart : phys.rightStockingDropStart;
      const dst = isLeft ? phys.leftStockingDropTarget : phys.rightStockingDropTarget;
      pile.position.lerpVectors(start, dst, ease);
      pile.position.y += tossArc;
      pile.rotation.x = (1 - ease) * 0.6;
      pile.rotation.y = (isLeft ? 0.3 : -0.3) * ease;
      return;
    }

    pile.visible = false;

    if (p <= 0.002) {
      thighGrp.visible = true;
      thighGrp.position.set(0, 0, 0);
      thighGrp.scale.set(1, 1, 1);
      kneeMesh.visible = true;
      shinGrp.visible = true;
      shinGrp.position.set(0, 0, 0);
      shinGrp.scale.set(1, 1, 1);
      footGrp.visible = true;
      footGrp.position.set(0, 0, 0);
      footGrp.scale.set(1, 1, 1);
      ring.visible = false;
      thighParent.add(ring);
      return;
    }

    ring.visible = true;
    // Phase A (0..0.32): roll cuff down THIGH from y=-0.227 -> knee -0.395
    if (p < 0.32) {
      const u = p / 0.32;
      const s = 1 - u;
      thighGrp.visible = s > 0.04;
      thighGrp.position.set(0, -0.395 * (1 - s), 0);
      thighGrp.scale.set(1, Math.max(0.01, s), 1);
      kneeMesh.visible = true;
      shinGrp.visible = true;
      shinGrp.position.set(0, 0, 0);
      shinGrp.scale.set(1, 1, 1);
      footGrp.visible = true;
      footGrp.position.set(0, 0, 0);
      footGrp.scale.set(1, 1, 1);
      thighParent.add(ring);
      ring.position.set(0, THREE.MathUtils.lerp(-0.227, -0.395, u), THREE.MathUtils.lerp(0.002, -0.004, u));
      ring.rotation.set(0, 0, 0);
      const rSc = THREE.MathUtils.lerp(1.26, 1.18, u);
      ring.scale.set(rSc, 1.0, rSc);
    } else if (p < 0.76) {
      // Phase B (0.32..0.76): roll cuff cleanly down SHIN (wider than knee cap & calf!) from y=0 -> ankle -0.340
      const u = (p - 0.32) / 0.44;
      const s = 1 - u;
      thighGrp.visible = false;
      kneeMesh.visible = u < 0.03;
      shinGrp.visible = s > 0.04;
      shinGrp.position.set(0, -0.340 * (1 - s), 0);
      shinGrp.scale.set(1, Math.max(0.01, s), 1);
      footGrp.visible = true;
      footGrp.position.set(0, 0, 0);
      footGrp.scale.set(1, 1, 1);
      shinParent.add(ring);
      ring.position.set(
        0,
        THREE.MathUtils.lerp(-0.010, -0.340, u),
        THREE.MathUtils.lerp(-0.004, -0.034, u)
      );
      ring.rotation.set(0, 0, 0);
      // Match knee -> calf swell -> slim ankle so zero skin triangles ever poke through cuff!
      const calfBulge = Math.sin(THREE.MathUtils.clamp((u - 0.1) / 0.55, 0, 1) * Math.PI) * 0.12;
      const rSc = THREE.MathUtils.lerp(1.16, 0.84, u) + calfBulge;
      ring.scale.set(rSc, 1.0, rSc);
    } else {
      // Phase C (0.76..1.00): slide bunched stocking off heel/instep so it hangs off the tips of the toes!
      const u = (p - 0.76) / 0.24;
      const s = THREE.MathUtils.lerp(1.0, 0.28, u);
      thighGrp.visible = false;
      kneeMesh.visible = false;
      shinGrp.visible = false;
      footGrp.visible = true;
      footGrp.position.set(0, 0, 0.120 * (1 - s));
      footGrp.scale.set(1, 1, s);
      footParent.add(ring);
      ring.position.set(
        0,
        THREE.MathUtils.lerp(-0.042, -0.084, u),
        THREE.MathUtils.lerp(0.008, 0.106, u)
      );
      ring.rotation.set(THREE.MathUtils.lerp(0.4, Math.PI * 0.46, u), 0, 0);
      ring.scale.set(0.76, 0.90, 0.64);
    }
  };

  // Handle realistic sneaker flexing, heel-peel & floor settle during Разувание and Снять чулки
  if (anim === 'takeoff_shoes' && !alignNeutral) {
    resetPeelableStockings(rig, phys);
    const cy = (elapsed / 9.6) % 1.0;
    if (cy < 0.03) {
      resetDetachedShoes(rig, phys);
    }

    const sm = (a: number, b: number) => THREE.MathUtils.smoothstep(cy, a, b);

    // Slow, unhurried pre-detach bend: heel peels slowly down & back, toe curls slightly up, tongue opens wide!
    const lPreFlex = sm(0.16, 0.34) * (1 - sm(0.37, 0.46));
    const rPreFlex = sm(0.56, 0.74) * (1 - sm(0.77, 0.86));

    if (!phys.leftShoeDetached) {
      rig.leftShoeRearFlex.rotation.x = -0.42 * lPreFlex;
      rig.leftShoeForeFlex.rotation.x = -0.16 * lPreFlex;
      rig.leftShoeTonguePivot.rotation.x = 0.50 * lPreFlex;
      rig.leftShoeGroup.position.y += -0.036 * lPreFlex;
      rig.leftShoeGroup.position.z += -0.048 * lPreFlex;
    }
    if (!phys.rightShoeDetached) {
      rig.rightShoeRearFlex.rotation.x = -0.42 * rPreFlex;
      rig.rightShoeForeFlex.rotation.x = -0.16 * rPreFlex;
      rig.rightShoeTonguePivot.rotation.x = 0.50 * rPreFlex;
      rig.rightShoeGroup.position.y += -0.036 * rPreFlex;
      rig.rightShoeGroup.position.z += -0.048 * rPreFlex;
    }

    if (cy >= 0.35 && cy < 0.97) {
      detachShoe('left', rig.leftShoeGroup, 0.145, 0.255);
      stepDroppedShoe(
        true,
        rig.leftShoeGroup,
        rig.leftShoeRearFlex,
        rig.leftShoeForeFlex,
        rig.leftShoeTonguePivot,
        0.14,
        0.95
      );
    }
    if (cy >= 0.75 && cy < 0.97) {
      detachShoe('right', rig.rightShoeGroup, -0.145, 0.240);
      stepDroppedShoe(
        false,
        rig.rightShoeGroup,
        rig.rightShoeRearFlex,
        rig.rightShoeForeFlex,
        rig.rightShoeTonguePivot,
        -0.16,
        0.95
      );
    }
  } else if (anim === 'takeoff_stockings' && !alignNeutral) {
    const cy = (elapsed / 18.5) % 1.0;
    if (cy < 0.02) {
      resetDetachedShoes(rig, phys);
      resetPeelableStockings(rig, phys);
    }

    const sm = (a: number, b: number) => THREE.MathUtils.smoothstep(cy, a, b);

    // Seated sneaker peel (slow, natural, no balancing!)
    const lPreFlex = sm(0.10, 0.18) * (1 - sm(0.19, 0.24));
    const rPreFlex = sm(0.26, 0.34) * (1 - sm(0.35, 0.40));

    if (!phys.leftShoeDetached) {
      rig.leftShoeRearFlex.rotation.x = -0.40 * lPreFlex;
      rig.leftShoeForeFlex.rotation.x = -0.14 * lPreFlex;
      rig.leftShoeTonguePivot.rotation.x = 0.48 * lPreFlex;
      rig.leftShoeGroup.position.y += -0.032 * lPreFlex;
      rig.leftShoeGroup.position.z += -0.044 * lPreFlex;
    }
    if (!phys.rightShoeDetached) {
      rig.rightShoeRearFlex.rotation.x = -0.40 * rPreFlex;
      rig.rightShoeForeFlex.rotation.x = -0.14 * rPreFlex;
      rig.rightShoeTonguePivot.rotation.x = 0.48 * rPreFlex;
      rig.rightShoeGroup.position.y += -0.032 * rPreFlex;
      rig.rightShoeGroup.position.z += -0.044 * rPreFlex;
    }

    if (cy >= 0.185 && cy < 0.985) {
      detachShoe('left', rig.leftShoeGroup, 0.22, 0.46);
      stepDroppedShoe(
        true,
        rig.leftShoeGroup,
        rig.leftShoeRearFlex,
        rig.leftShoeForeFlex,
        rig.leftShoeTonguePivot,
        0.22,
        1.05
      );
    }
    if (cy >= 0.345 && cy < 0.985) {
      detachShoe('right', rig.rightShoeGroup, -0.22, 0.44);
      stepDroppedShoe(
        false,
        rig.rightShoeGroup,
        rig.rightShoeRearFlex,
        rig.rightShoeForeFlex,
        rig.rightShoeTonguePivot,
        -0.22,
        1.05
      );
    }

    // Peel stockings sequentially thigh -> knee -> calf -> ankle -> bunched on toes -> flicked to floor!
    const lStPull = sm(0.41, 0.56);
    const rStPull = sm(0.65, 0.80);
    updateStockingPeel(true, lStPull, cy >= 0.585, 0.30, 0.26);
    updateStockingPeel(false, rStPull, cy >= 0.825, -0.30, 0.25);
  } else {
    if (phys.leftShoeDetached || phys.rightShoeDetached) {
      resetDetachedShoes(rig, phys);
    } else {
      rig.leftShoeRearFlex.rotation.x = 0;
      rig.leftShoeForeFlex.rotation.x = 0;
      rig.leftShoeTonguePivot.rotation.x = 0;
      rig.rightShoeRearFlex.rotation.x = 0;
      rig.rightShoeForeFlex.rotation.x = 0;
      rig.rightShoeTonguePivot.rotation.x = 0;
    }
    if (
      phys.leftStockingFlicked ||
      phys.rightStockingFlicked ||
      rig.leftStockingRollRing.visible ||
      rig.rightStockingRollRing.visible ||
      rig.leftStockingThighGroup.scale.y < 0.999 ||
      rig.rightStockingThighGroup.scale.y < 0.999
    ) {
      resetPeelableStockings(rig, phys);
    }
  }

  // Exact world-space heel + toe grounding so she NEVER floats or sinks!
  rig.root.updateMatrixWorld(true);
  const footMinY = (isLeft: boolean) => {
    const hasShoe = isLeft
      ? rig.leftShoeGroup.visible && !phys.leftShoeDetached
      : rig.rightShoeGroup.visible && !phys.rightShoeDetached;
    const heelM = isLeft
      ? (hasShoe ? rig.leftHeelMarker : rig.leftBareHeelMarker)
      : (hasShoe ? rig.rightHeelMarker : rig.rightBareHeelMarker);
    const toeM = isLeft
      ? (hasShoe ? rig.leftToeMarker : rig.leftBareToeMarker)
      : (hasShoe ? rig.rightToeMarker : rig.rightBareToeMarker);
    heelM.getWorldPosition(_soleL);
    toeM.getWorldPosition(_soleR);
    return Math.min(_soleL.y, _soleR.y);
  };

  if (anim === 'takeoff_shoes' && !alignNeutral) {
    // Ground strictly to the standing leg while preventing either foot from sinking below y=0
    const cy = (elapsed / 9.6) % 1.0;
    const minL = footMinY(true);
    const minR = footMinY(false);
    const anchorMinY = cy < 0.45 ? minR : Math.min(minL, minR);
    rig.pelvis.position.y -= anchorMinY;
    rig.root.updateMatrixWorld(true);
  } else if (anim === 'takeoff_stockings' && !alignNeutral) {
    // Keep bare/shoed feet grounded cleanly while seated & after the stand-up hop (NOT during the hop arc!)
    const cy = (elapsed / 18.5) % 1.0;
    if (cy < 0.875 || cy > 0.945) {
      const minSoleY = Math.min(footMinY(true), footMinY(false));
      rig.pelvis.position.y -= minSoleY;
      rig.root.updateMatrixWorld(true);
    }
  } else if (
    anim === 'idle' ||
    anim === 'wave' ||
    anim === 'attack' ||
    anim === 'twirl' ||
    anim === 'walk' ||
    anim === 'hug' ||
    anim === 'headpat' ||
    anim === 'spank' ||
    anim === 'squeeze' ||
    anim === 'thigh_stroke'
  ) {
    const minSoleY = Math.min(footMinY(true), footMinY(false));
    rig.pelvis.position.y -= minSoleY;
    rig.root.updateMatrixWorld(true);
  }

  const pelvisVelY = (rig.pelvis.position.y - phys.prevPelvisY) / Math.max(0.001, dt);
  const pelvisAccelY = THREE.MathUtils.clamp(
    (pelvisVelY - phys.prevPelvisVelY) / Math.max(0.001, dt),
    -18,
    18
  );
  const spinRate = THREE.MathUtils.clamp(
    (rig.pelvis.rotation.y - phys.prevPelvisRy) / Math.max(0.001, dt),
    -8,
    8
  );
  const headTurnRate = THREE.MathUtils.clamp(
    (rig.head.rotation.y - phys.prevHeadRy) / Math.max(0.001, dt),
    -6,
    6
  );
  const headPitchRate = THREE.MathUtils.clamp(
    (rig.head.rotation.x - phys.prevHeadRx) / Math.max(0.001, dt),
    -6,
    6
  );

  phys.prevPelvisY = rig.pelvis.position.y;
  phys.prevPelvisVelY = pelvisVelY;
  phys.prevPelvisRy = rig.pelvis.rotation.y;
  phys.prevHeadRy = rig.head.rotation.y;
  phys.prevHeadRx = rig.head.rotation.x;

  // === CONTINUOUS WATERTIGHT CLOTH SKIRT PHYSICS + EXACT 3D THIGH-CAPSULE DRAPE ===
  const sk = rig.skirt;
  const posAttr = sk.geometry.attributes.position as THREE.BufferAttribute;
  const posArr = posAttr.array as Float32Array;
  const stride = sk.radialSegments + 1;

  const lRx = rig.leftThigh.rotation.x;
  const rRx = rig.rightThigh.rotation.x;
  const lRz = rig.leftThigh.rotation.z;
  const rRz = rig.rightThigh.rotation.z;
  const effWind = alignNeutral ? 0 : windStrength;
  const spinFlare = alignNeutral ? 0 : Math.min(0.14, Math.abs(spinRate) * 0.048);
  const dropFlare = alignNeutral
    ? 0
    : THREE.MathUtils.clamp(-pelvisVelY * 0.075 - pelvisAccelY * 0.004, -0.015, 0.11);

  const lSitAmt = THREE.MathUtils.clamp((-lRx - 0.35) / 1.15, 0, 1);
  const rSitAmt = THREE.MathUtils.clamp((-rRx - 0.35) / 1.15, 0, 1);
  const anySitAmt = Math.max(lSitAmt, rSitAmt);

  const spankU = anim === 'spank' ? (elapsed / 1.8) % 1.0 : -1;
  const spankRearKick =
    spankU >= 0.30 && spankU < 0.44
      ? Math.sin(((spankU - 0.30) / 0.14) * Math.PI) * 0.16
      : 0;
  const thighU = anim === 'thigh_stroke' ? (elapsed / 3.2) % 1.0 : -1;
  const thighStrokeVal =
    thighU < 0
      ? 0
      : thighU < 0.42
        ? 0.5 - 0.5 * Math.cos((thighU / 0.42) * Math.PI)
        : thighU < 0.62
          ? 0.96 + 0.04 * Math.sin(((thighU - 0.42) / 0.20) * Math.PI * 2.0)
          : thighU < 0.94
            ? 0.5 + 0.5 * Math.cos(((thighU - 0.62) / 0.32) * Math.PI)
            : 0;
  const skirtSideLift = THREE.MathUtils.smoothstep(thighStrokeVal, 0.55, 1.0) * 0.065;

  for (let s = 0; s < sk.radialSegments; s++) {
    const a = sk.angles[s];
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);

    const breeze = effWind * (0.024 + 0.022 * Math.sin(elapsed * 3.0 + a * 2.0) + 0.010 * cosA);
    const rearKick = spankRearKick * Math.max(0, -sinA);
    const sideRipple = skirtSideLift * Math.max(0, cosA) * (0.75 + 0.25 * Math.sin(elapsed * 6.5 + a * 3.0));
    const rest = Math.max(-0.008, breeze) + spinFlare + dropFlare + rearKick + sideRipple;

    let fl = sk.colFlare[s];
    let vel = sk.colVel[s];
    const acc = (rest - fl) * 95 - vel * 12;
    vel += acc * dt;
    fl += vel * dt;

    const lWeight = THREE.MathUtils.clamp(cosA * 0.85 + 0.50, 0, 1);
    const lFwd = Math.max(0, -lRx) * Math.max(0, sinA + 0.22) * lWeight;
    const lBack = Math.max(0, lRx) * Math.max(0, -sinA + 0.22) * lWeight;
    const lSide = Math.max(0, lRz) * Math.max(0, cosA) * 0.18;

    const rWeight = THREE.MathUtils.clamp(-cosA * 0.85 + 0.50, 0, 1);
    const rFwd = Math.max(0, -rRx) * Math.max(0, sinA + 0.22) * rWeight;
    const rBack = Math.max(0, rRx) * Math.max(0, -sinA + 0.22) * rWeight;
    const rSide = Math.max(0, -rRz) * Math.max(0, -cosA) * 0.18;

    const minFlare = Math.max(
      0,
      Math.max(lFwd, rFwd) * 0.185,
      Math.max(lBack, rBack) * 0.145,
      lSide,
      rSide
    );
    if (fl < minFlare) {
      fl = minFlare;
      if (vel < 0) vel *= -0.1;
    } else if (fl > 0.34) {
      fl = 0.34;
      vel = 0;
    }

    sk.colFlare[s] = fl;
    sk.colVel[s] = vel;
  }

  const smoothedFlare = new Float32Array(sk.radialSegments);
  for (let s = 0; s < sk.radialSegments; s++) {
    const prev = sk.colFlare[(s + sk.radialSegments - 1) % sk.radialSegments];
    const curr = sk.colFlare[s];
    const next = sk.colFlare[(s + 1) % sk.radialSegments];
    const prev2 = sk.colFlare[(s + sk.radialSegments - 2) % sk.radialSegments];
    const next2 = sk.colFlare[(s + 2) % sk.radialSegments];
    smoothedFlare[s] = curr * 0.44 + (prev + next) * 0.20 + (prev2 + next2) * 0.08;
  }

  // Exact 3D tilted thigh capsule solver inside skirtAssembly space!
  // Uses full thigh quaternion (incorporating thRx, thRy, thRz) so splayed seated thighs NEVER clip cloth.
  const _lThQuat = rig.leftThigh.quaternion.clone();
  const _lThInvQ = _lThQuat.clone().invert();
  const _rThQuat = rig.rightThigh.quaternion.clone();
  const _rThInvQ = _rThQuat.clone().invert();
  const _thVec = new THREE.Vector3();

  const pushOutsideThigh = (
    px: number,
    py: number,
    pz: number,
    cx: number,
    thQuat: THREE.Quaternion,
    thInvQ: THREE.Quaternion,
    sitAmt: number,
    extraPad = 0.018
  ): [number, number, number] => {
    _thVec.set(px - cx, py + 0.117, pz).applyQuaternion(thInvQ);
    const lx = _thVec.x;
    const ly = _thVec.y;
    const lz = _thVec.z;
    if (ly > 0.055 || ly < -0.445) return [px, py, pz];

    // Exact measured anatomical thigh capsule radius along -Y axis (hip -> knee)
    let rad: number;
    if (ly > -0.09) {
      const hipT = THREE.MathUtils.clamp(-ly / 0.09, 0, 1);
      rad = THREE.MathUtils.lerp(0.062, 0.103, hipT * hipT * (3 - 2 * hipT));
    } else if (ly > -0.16) {
      const peakT = THREE.MathUtils.clamp((-ly - 0.09) / 0.07, 0, 1);
      rad = THREE.MathUtils.lerp(0.103, 0.110, peakT);
    } else {
      const legT = THREE.MathUtils.clamp((-ly - 0.16) / 0.25, 0, 1);
      rad = THREE.MathUtils.lerp(0.110, 0.078, legT);
    }
    // Extra seated clearance covers inward pleat valleys (-0.016m) & triangle chord sag
    rad += extraPad + sitAmt * 0.014;

    const dXZ = Math.hypot(lx, lz);
    if (dXZ < rad) {
      if (sitAmt > 0.15 && pz > -0.055) {
        // Seated: drape cleanly OVER the top & outer side of the 3D tilted thigh capsule
        const sideAbs = Math.abs(lx);
        let nlx = lx;
        let nlz = lz;
        if (sideAbs > rad * 0.72) {
          // Near outer/inner sides of thigh: push radially outward in XZ so edges never slice in
          const scale = rad / Math.max(0.001, dXZ);
          nlx = lx * scale;
          nlz = lz * scale;
        } else {
          const needZ = Math.sqrt(Math.max(0, rad * rad - lx * lx));
          nlz = Math.max(lz, needZ);
        }
        _thVec.set(nlx, ly, nlz).applyQuaternion(thQuat);
        const npx = cx + _thVec.x;
        const npy = _thVec.y - 0.117;
        const npz = _thVec.z;
        const blend = THREE.MathUtils.clamp((sitAmt - 0.08) * 1.4, 0, 1);
        return [
          THREE.MathUtils.lerp(px, npx, blend),
          Math.max(py, THREE.MathUtils.lerp(py, npy, blend)),
          Math.max(pz, THREE.MathUtils.lerp(pz, npz, blend)),
        ];
      }
      // Standing / walking / angled leg: push radially outside the exact 3D capsule
      const scale = rad / Math.max(0.001, dXZ);
      _thVec.set(lx * scale, ly, lz * scale).applyQuaternion(thQuat);
      return [cx + _thVec.x, _thVec.y - 0.117, _thVec.z];
    }
    return [px, py, pz];
  };

  for (let r = 0; r < sk.verticalRings; r++) {
    const t = r / (sk.verticalRings - 1);
    const bend = Math.pow(t, 0.58);
    const curve = t * t;
    for (let s = 0; s <= sk.radialSegments; s++) {
      const col = s % sk.radialSegments;
      const idx = (r * stride + s) * 3;
      const a = sk.angles[col];
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const fl = smoothedFlare[col] * curve;

      const baseX = sk.waistX[col] + (sk.hemX[col] - sk.waistX[col]) * bend;
      const baseZ = sk.waistZ[col] + (sk.hemZ[col] - sk.waistZ[col]) * bend;

      // Fluid gravity-driven pleated drape:
      //   - Front hugs both thighs closely AND dips gently into the natural valley between them!
      //   - Sides & back curve softly DOWN onto the oak seat block (world y = 0.444 m, local y ≈ -0.108)!
      const frontWeight = Math.max(0, sinA);
      const sideWeight = 1 - Math.abs(sinA);
      const backWeight = Math.max(0, -sinA);
      const valleyDip = Math.exp(-Math.pow(baseX / 0.042, 2)) * frontWeight * t * 0.026;
      const sideWrapDown = Math.pow(Math.max(0, Math.abs(baseX) - 0.125) / 0.12, 1.35) * frontWeight * t * 0.080;
      const seatedDrapeY =
        anySitAmt *
        (frontWeight * (0.148 * Math.pow(t, 0.62) - 0.052 * t * t) -
          valleyDip -
          sideWrapDown +
          sideWeight * 0.018 * t +
          backWeight * 0.006 * t);
      const liftY = fl * 0.30 * (1 - anySitAmt * 0.72) + seatedDrapeY;

      let vx = baseX + cosA * fl * (1 - anySitAmt * 0.42);
      let vy = -t * sk.length + liftY;
      let vz =
        baseZ +
        sinA * fl * (1 - anySitAmt * 0.50) +
        anySitAmt * frontWeight * Math.pow(t, 0.74) * 0.095;

      // Exact seat/floor/bed contact clamp: pleats rest smoothly on top of the active support surface!
      if (r > 0 && anySitAmt > 0.05 && !isBedAnim) {
        const skirtTopY = rig.pelvis.position.y + rig.skirtAssembly.position.y;
        const supportWorldY = anim === 'takeoff_stockings' ? 0.444 : 0.008;
        const blockSurfaceLocal = supportWorldY - skirtTopY;
        const seatFloorY = THREE.MathUtils.lerp(-sk.length - 0.05, blockSurfaceLocal, anySitAmt);
        if (vy < seatFloorY) vy = seatFloorY;
        // Softly tuck back pleats against the glutes without exposing inner shorts
        if (sinA < -0.15) {
          const minBackZ = -0.126 * Math.abs(sinA) - 0.022;
          if (vz > minBackZ) vz = THREE.MathUtils.lerp(vz, minBackZ, anySitAmt * 0.7);
        }
      }

      // Apply exact 3D thigh capsule clearance AFTER all drape/floor clamps (run twice for tight seated wrap!)
      if (r > 0 && !alignNeutral) {
        [vx, vy, vz] = pushOutsideThigh(vx, vy, vz, 0.089, _lThQuat, _lThInvQ, lSitAmt);
        [vx, vy, vz] = pushOutsideThigh(vx, vy, vz, -0.089, _rThQuat, _rThInvQ, rSitAmt);
        [vx, vy, vz] = pushOutsideThigh(vx, vy, vz, 0.089, _lThQuat, _lThInvQ, lSitAmt);
        [vx, vy, vz] = pushOutsideThigh(vx, vy, vz, -0.089, _rThQuat, _rThInvQ, rSitAmt);
      }

      // Final safety guarantee: never let inner glutes poke through the back of the skirt!
      if (r > 0 && sinA < -0.35 && vy < -0.03 && vy > -0.19) {
        const gluteBackLimit = -0.132 * Math.pow(-sinA, 0.55);
        if (vz > gluteBackLimit) vz = gluteBackLimit;
      }

      posArr[idx + 0] = vx;
      posArr[idx + 1] = vy;
      posArr[idx + 2] = vz;
    }
  }
  posAttr.needsUpdate = true;
  sk.geometry.computeVertexNormals();

  // Helper to drape optional skirts (`alt_longskirt_mesh`, `alt_dress_skirt_mesh`) cleanly over 3D tilted thighs
  const drapeAltSkirt = (meshName: string, topY: number, skirtLen: number, extraPad: number, sitLiftY: number, sitFwdZ: number) => {
    const mesh = rig.root.getObjectByName(meshName) as THREE.Mesh | undefined;
    if (!mesh || !mesh.visible) return;
    const geo = mesh.geometry as THREE.BufferGeometry;
    const pos = geo.attributes.position as THREE.BufferAttribute;
    if (!mesh.userData.__basePos) {
      mesh.userData.__basePos = new Float32Array(pos.array as Float32Array);
    }
    const base = mesh.userData.__basePos as Float32Array;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < pos.count; i++) {
      let vx = base[i * 3 + 0];
      let vy = base[i * 3 + 1];
      let vz = base[i * 3 + 2];
      const t = THREE.MathUtils.clamp((topY - vy) / skirtLen, 0, 1);
      if (t > 0.04 && !alignNeutral) {
        const frontW = THREE.MathUtils.clamp(vz / Math.max(0.06, Math.hypot(vx, vz)), 0, 1);
        const swayZ = smoothedFlare[i % sk.radialSegments] * t * 0.25;
        vz += swayZ;
        if (anySitAmt > 0.05) {
          vy += anySitAmt * frontW * Math.pow(t, 0.65) * sitLiftY;
          vz += anySitAmt * frontW * Math.pow(t, 0.72) * sitFwdZ;
        }
        [vx, vy, vz] = pushOutsideThigh(vx, vy, vz, 0.089, _lThQuat, _lThInvQ, lSitAmt, extraPad);
        [vx, vy, vz] = pushOutsideThigh(vx, vy, vz, -0.089, _rThQuat, _rThInvQ, rSitAmt, extraPad);
        [vx, vy, vz] = pushOutsideThigh(vx, vy, vz, 0.089, _lThQuat, _lThInvQ, lSitAmt, extraPad);
        [vx, vy, vz] = pushOutsideThigh(vx, vy, vz, -0.089, _rThQuat, _rThInvQ, rSitAmt, extraPad);
        if (anySitAmt > 0.05 && !isBedAnim) {
          const skirtTopY = rig.pelvis.position.y + 0.007;
          const supportWorldY = anim === 'takeoff_stockings' ? 0.444 : 0.012;
          const minY = supportWorldY - skirtTopY;
          if (vy < minY && vz < 0.16) vy = minY;
        }
      }
      arr[i * 3 + 0] = vx;
      arr[i * 3 + 1] = vy;
      arr[i * 3 + 2] = vz;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
  drapeAltSkirt('alt_longskirt_mesh', 0.016, 0.545, 0.022, 0.22, 0.26);
  drapeAltSkirt('alt_dress_skirt_mesh', 0.018, 0.360, 0.022, 0.17, 0.16);

  // === PER-STRAND BOB HAIR SPRING PHYSICS ===
  const hairGroupSet = new Set<THREE.Object3D>(rig.hairStrands.map((h) => h.group));
  const headPitchUp = Math.max(0, -rig.head.rotation.x);
  for (let i = 0; i < rig.hairStrands.length; i++) {
    const s = rig.hairStrands[i];
    const isNestedTier = s.group.parent !== null && hairGroupSet.has(s.group.parent);
    const gust =
      effWind *
      (0.085 + 0.068 * Math.sin(elapsed * 2.7 + s.phaseOffset) + 0.028 * Math.cos(elapsed * 4.3 + i));

    let targetRx = s.baseRx;
    let targetRz = s.baseRz;
    let minBackRx = isNestedTier ? s.baseRx - 0.12 : Math.max(0.06, s.baseRx - 0.02);
    let maxBackRx = isNestedTier ? s.baseRx + 0.24 : 1.48;

    if (!alignNeutral) {
      if (s.zone === 'back') {
        const airLift = THREE.MathUtils.clamp(-pelvisVelY * (isNestedTier ? 0.14 : 0.28), -0.04, 0.30);
        if (isNestedTier) {
          // Parent strand already compensates head pitch; keep lower tier hanging smoothly behind back
          targetRx +=
            airLift * 0.6 +
            gust * 0.42 +
            Math.abs(spinRate) * 0.032 -
            headPitchRate * 0.025 +
            Math.max(0, rig.spine.rotation.x) * 0.14;
          targetRz += -headTurnRate * 0.03 + gust * 0.14 * Math.sin(elapsed * 2.2 + s.phaseOffset);
        } else {
          const lookUpComp = headPitchUp * 1.08;
          minBackRx = Math.max(0.06, s.baseRx + lookUpComp);
          maxBackRx = Math.max(1.48, minBackRx + 0.45);
          targetRx =
            s.baseRx +
            lookUpComp +
            airLift +
            gust * 0.72 +
            Math.abs(spinRate) * 0.055 -
            headPitchRate * 0.06 +
            Math.max(0, rig.spine.rotation.x) * 0.38;
          targetRz += -headTurnRate * 0.055 + gust * 0.18 * Math.sin(elapsed * 2.2 + s.phaseOffset);
        }
      } else if (s.zone === 'side') {
        const airLift = THREE.MathUtils.clamp(-pelvisVelY * 0.18, -0.03, 0.20);
        const sideCompWeight = s.baseRx >= 0.05 ? 0.92 : s.baseRx > 0.0 ? 0.50 : 0.32;
        const sideLookUpComp = headPitchUp * sideCompWeight;
        minBackRx = s.baseRx + sideLookUpComp * 0.88;
        maxBackRx = Math.max(1.15, minBackRx + 0.45);
        targetRz +=
          s.sideSign * (gust * 0.45 + airLift * 0.35 + Math.abs(spinRate) * 0.045) -
          headTurnRate * 0.045;
        targetRx += sideLookUpComp + headPitchRate * 0.04 + Math.max(0, rig.spine.rotation.x) * 0.20;
      } else {
        targetRx += -gust * 0.22 + Math.max(0, headPitchRate) * 0.03;
        targetRz += gust * 0.09 * Math.sin(elapsed * 3.4 + s.phaseOffset);
      }
    }

    const dx = targetRx - phys.hairRx[i];
    const dz = targetRz - phys.hairRz[i];
    phys.hairVx[i] = (phys.hairVx[i] + dx * s.stiffness * dt) * Math.max(0, 1 - s.damping * dt);
    phys.hairVz[i] = (phys.hairVz[i] + dz * s.stiffness * dt) * Math.max(0, 1 - s.damping * dt);
    phys.hairRx[i] += phys.hairVx[i] * dt;
    phys.hairRz[i] += phys.hairVz[i] * dt;

    if (s.zone === 'back') {
      phys.hairRx[i] = Math.max(minBackRx, Math.min(maxBackRx, phys.hairRx[i]));
    } else if (s.zone === 'side') {
      phys.hairRx[i] = Math.max(minBackRx, Math.min(maxBackRx, phys.hairRx[i]));
      if (s.sideSign > 0) phys.hairRz[i] = Math.max(0.03, Math.min(0.62, phys.hairRz[i]));
      else phys.hairRz[i] = Math.min(-0.03, Math.max(-0.62, phys.hairRz[i]));
    } else {
      phys.hairRx[i] = Math.min(-0.01, Math.max(-0.28, phys.hairRx[i]));
    }

    s.group.rotation.x = phys.hairRx[i];
    s.group.rotation.z = phys.hairRz[i];
  }

  // === LIVELY SOFT-BODY BUST SECONDARY PHYSICS (walk / run / jump / fast turns) ===
  // Noticeable organic bounce & follow-through on steps/runs/jumps, while deadzoned on slow turns!
  const turnSpeed = Math.abs(spinRate);
  const fastTurn = turnSpeed > 1.05 ? Math.sign(spinRate) * Math.min(4.8, turnSpeed - 1.05) : 0;
  const gaitBob =
    anim === 'run'
      ? Math.sin(elapsed * 18.6 - 0.65) * 0.022
      : anim === 'walk'
        ? Math.sin(elapsed * 11.06 - 0.65) * 0.012
        : 0;
  const gaitSway =
    anim === 'run'
      ? Math.sin(elapsed * 9.3 - 0.4) * 0.010
      : anim === 'walk'
        ? Math.sin(elapsed * 5.53 - 0.4) * 0.005
        : 0;
  const sqWave = anim === 'squeeze' ? 0.5 + 0.5 * Math.sin(elapsed * 1.9) : 0;
  const sqHold = anim === 'squeeze' ? THREE.MathUtils.smoothstep(sqWave, 0.18, 0.82) : 0;
  const sqPressY = sqHold * 0.011;
  const sqPressZ = -sqHold * 0.011;

  const bTargetY = alignNeutral
    ? 0
    : THREE.MathUtils.clamp(-pelvisAccelY * 0.0036 - pelvisVelY * 0.026 + gaitBob + sqPressY, -0.032, 0.032);
  const bTargetX = alignNeutral
    ? 0
    : THREE.MathUtils.clamp(-fastTurn * 0.0072 + gaitSway, -0.024, 0.024);
  const bTargetZ = alignNeutral
    ? 0
    : THREE.MathUtils.clamp(Math.abs(pelvisAccelY) * 0.0014 + Math.abs(bTargetY) * 0.42 + sqPressZ, -0.014, 0.018);

  // Soft lively underdamped harmonic spring (1–2 visible organic follow-through bounces!)
  const bK = 88;
  const bD = 5.8;
  phys.bustVx = (phys.bustVx + (bTargetX - phys.bustX) * bK * dt) * Math.max(0, 1 - bD * dt);
  phys.bustVy = (phys.bustVy + (bTargetY - phys.bustY) * bK * dt) * Math.max(0, 1 - bD * dt);
  phys.bustVz = (phys.bustVz + (bTargetZ - phys.bustZ) * bK * dt) * Math.max(0, 1 - bD * dt);
  phys.bustX = THREE.MathUtils.clamp(phys.bustX + phys.bustVx * dt, -0.026, 0.026);
  phys.bustY = THREE.MathUtils.clamp(phys.bustY + phys.bustVy * dt, -0.034, 0.034);
  phys.bustZ = THREE.MathUtils.clamp(phys.bustZ + phys.bustVz * dt, -0.014, 0.020);

  for (let d = 0; d < rig.bustDeformers.length; d++) {
    const def = rig.bustDeformers[d];
    const pAttr = def.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pAttr.array as Float32Array;
    const base = def.basePositions;
    const wArr = def.weights;
    for (let i = 0; i < wArr.length; i++) {
      const w = wArr[i];
      if (w < 0.001) continue;
      arr[i * 3 + 0] = base[i * 3 + 0] + phys.bustX * w;
      arr[i * 3 + 1] = base[i * 3 + 1] + phys.bustY * w;
      arr[i * 3 + 2] = base[i * 3 + 2] + phys.bustZ * w;
    }
    pAttr.needsUpdate = true;
    def.geometry.computeVertexNormals();
  }
  for (let b = 0; b < rig.bustButtons.length; b++) {
    const btn = rig.bustButtons[b];
    btn.mesh.position.set(
      btn.basePos.x + phys.bustX * btn.weight,
      btn.basePos.y + phys.bustY * btn.weight,
      btn.basePos.z + phys.bustZ * btn.weight
    );
  }
}

export function applyOutfitState(rig: YukiRig, stockingsOn: boolean) {
  for (let i = 0; i < rig.stockingParts.length; i++) {
    rig.stockingParts[i].visible = stockingsOn;
  }
}
