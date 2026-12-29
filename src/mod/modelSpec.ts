/**
 * Single Source of Truth for Yuki Companion's upgraded Minecraft 1.20.1 EntityModel
 * geometry and auto-packed 128x128 UV atlas.
 *
 * Upgraded to closely match the approved anime x Minecraft concept render:
 *   - Multi-layered stepped white hair crown, asymmetric anime bangs, curved S-locks
 *   - Articulated 3-tier fanning back hair with soft blue inner shadow layers
 *   - Detailed tilted black side hair ribbon with twin loops & notched tails
 *   - Soft sculpted two-tier feminine torso & chest under a tailored white shirt
 *   - Folded pointed shirt collar & sleek black bow-ribbon tie
 *   - True flared 12-panel radial pleated black mini-skirt (every panel articulated!)
 *   - Slimmed thigh-high stocking legs with crisp chunky white voxel sneakers
 */

export type PartGroupName =
  | 'head'
  | 'back_hair'
  | 'back_hair_l'
  | 'back_hair_r'
  | 'left_lock'
  | 'right_lock'
  | 'hair_ribbon'
  | 'body'
  | 'chest'
  | 'skirt'
  | 'pleat_f0'
  | 'pleat_f1'
  | 'pleat_f2'
  | 'pleat_b0'
  | 'pleat_b1'
  | 'pleat_b2'
  | 'pleat_l0'
  | 'pleat_l1'
  | 'pleat_r0'
  | 'pleat_r1'
  | 'pleat_fl'
  | 'pleat_fr'
  | 'right_arm'
  | 'left_arm'
  | 'right_leg'
  | 'left_leg';

export type PaintStyle =
  | 'skin_head'
  | 'hair_main'
  | 'hair_crown'
  | 'hair_bang'
  | 'hair_bang_mid'
  | 'hair_lock'
  | 'hair_lock_tip'
  | 'hair_back'
  | 'hair_back_deep'
  | 'ribbon_black'
  | 'shirt_upper'
  | 'shirt_waist'
  | 'shirt_chest'
  | 'shirt_bust_under'
  | 'shirt_sleeve'
  | 'shirt_cuff'
  | 'shirt_collar'
  | 'tie_black'
  | 'skirt_band'
  | 'skirt_pleat_dark'
  | 'skirt_pleat_alt'
  | 'leg_stocking'
  | 'sneaker_upper'
  | 'sneaker_toe'
  | 'sneaker_sole'
  | 'sneaker_tongue'
  | 'hand_skin';

export interface BoxDef {
  id: string;
  ox: number;
  oy: number;
  oz: number;
  w: number;
  h: number;
  d: number;
  uw: number;
  uh: number;
  ud: number;
  u: number;
  v: number;
  paint: PaintStyle;
  inflate?: number;
}

export interface PartDef {
  name: PartGroupName;
  parent: PartGroupName | 'root';
  px: number;
  py: number;
  pz: number;
  rx?: number;
  ry?: number;
  rz?: number;
  boxes: BoxDef[];
}

export const UV_WIDTH = 128;
export const UV_HEIGHT = 128;
export const TEX_SCALE = 2;
export const TEX_WIDTH = UV_WIDTH * TEX_SCALE;
export const TEX_HEIGHT = UV_HEIGHT * TEX_SCALE;

interface RawBox {
  id: string;
  ox: number;
  oy: number;
  oz: number;
  w: number;
  h: number;
  d: number;
  paint: PaintStyle;
  inflate?: number;
}

interface RawPart {
  name: PartGroupName;
  parent: PartGroupName | 'root';
  px: number;
  py: number;
  pz: number;
  rx?: number;
  ry?: number;
  rz?: number;
  boxes: RawBox[];
}

/**
 * Helper to create one clean flared radial pleated skirt panel.
 * In MC coords: -Z is front, +X is left, +Y is down.
 */
function makePleatPart(
  name: PartGroupName,
  px: number,
  py: number,
  pz: number,
  rx: number,
  ry: number,
  rz: number,
  w: number,
  h: number,
  alt: boolean
): RawPart {
  return {
    name,
    parent: 'skirt',
    px,
    py,
    pz,
    rx,
    ry,
    rz,
    boxes: [
      {
        id: `${name}_panel`,
        ox: -w / 2,
        oy: 0,
        oz: -0.45,
        w,
        h,
        d: 0.9,
        paint: alt ? 'skirt_pleat_alt' : 'skirt_pleat_dark',
      },
    ],
  };
}

const RAW_PARTS: RawPart[] = [
  {
    name: 'head',
    parent: 'root',
    px: 0,
    py: 0,
    pz: 0,
    boxes: [
      // Core cubic Minecraft head (64x64 HD anime face overlay sits cleanly on z = -4.02)
      { id: 'head_core', ox: -4, oy: -8, oz: -4, w: 8, h: 8, d: 8, paint: 'skin_head' },

      // Soft outer hair shell around head (front middle stays transparent for face)
      { id: 'hair_cap', ox: -4, oy: -8, oz: -4, w: 8, h: 8, d: 8, paint: 'hair_main', inflate: 0.42 },

      // Stepped rounded anime hair crown so top silhouette feels lush & sculpted, not boxy
      { id: 'crown_top', ox: -3.9, oy: -8.9, oz: -3.8, w: 7.8, h: 0.9, d: 7.6, paint: 'hair_crown' },
      { id: 'crown_side_l', ox: 3.75, oy: -8.4, oz: -3.4, w: 1.0, h: 5.2, d: 7.0, paint: 'hair_crown' },
      { id: 'crown_side_r', ox: -4.75, oy: -8.4, oz: -3.4, w: 1.0, h: 5.2, d: 7.0, paint: 'hair_crown' },
      { id: 'crown_rim_f', ox: -3.8, oy: -8.55, oz: -4.65, w: 7.6, h: 1.5, d: 1.2, paint: 'hair_crown' },

      // Layered anime bangs sweeping gently across forehead & framing the eyes
      // Center lock drops cleanly between the violet-blue eyes to nose level
      { id: 'bang_mid', ox: -0.95, oy: -8.1, oz: -4.85, w: 1.9, h: 4.55, d: 0.9, paint: 'hair_bang_mid' },
      { id: 'bang_mid_tip', ox: -0.55, oy: -3.8, oz: -4.75, w: 1.1, h: 0.9, d: 0.7, paint: 'hair_bang' },
      // Inner left/right brow bangs stopping right above the dark eyelashes
      { id: 'bang_l1', ox: 0.85, oy: -8.1, oz: -4.78, w: 1.8, h: 3.05, d: 0.85, paint: 'hair_bang' },
      { id: 'bang_r1', ox: -2.65, oy: -8.1, oz: -4.78, w: 1.8, h: 3.05, d: 0.85, paint: 'hair_bang' },
      // Outer bangs curving softly over outer brow corners
      { id: 'bang_l2', ox: 2.35, oy: -8.05, oz: -4.7, w: 1.75, h: 4.15, d: 0.95, paint: 'hair_bang' },
      { id: 'bang_r2', ox: -4.1, oy: -8.05, oz: -4.7, w: 1.75, h: 4.15, d: 0.95, paint: 'hair_bang' },
      // Delicate outer cheek wisps framing face smoothly
      { id: 'cheek_wisp_l', ox: 3.65, oy: -5.4, oz: -4.45, w: 1.05, h: 4.6, d: 1.15, paint: 'hair_lock' },
      { id: 'cheek_wisp_r', ox: -4.7, oy: -5.4, oz: -4.45, w: 1.05, h: 4.6, d: 1.15, paint: 'hair_lock' },
      // Subtle lower side hair volume behind cheeks
      { id: 'side_fill_l', ox: 3.7, oy: -3.8, oz: -3.3, w: 1.15, h: 4.1, d: 6.8, paint: 'hair_main' },
      { id: 'side_fill_r', ox: -4.85, oy: -3.8, oz: -3.3, w: 1.15, h: 4.1, d: 6.8, paint: 'hair_main' },
    ],
  },
  {
    name: 'hair_ribbon',
    parent: 'head',
    px: 4.75,
    py: -6.15,
    pz: -0.75,
    rz: 0.16,
    ry: -0.1,
    boxes: [
      // Sleek matte black anime hair bow matching concept art silhouette
      { id: 'rib_knot', ox: -0.35, oy: -0.5, oz: -0.5, w: 0.75, h: 1.0, d: 1.0, paint: 'ribbon_black' },
      { id: 'rib_loop_f1', ox: -0.25, oy: -1.45, oz: -2.05, w: 0.55, h: 1.35, d: 1.55, paint: 'ribbon_black' },
      { id: 'rib_loop_b1', ox: -0.25, oy: -1.35, oz: 0.45, w: 0.55, h: 1.35, d: 1.55, paint: 'ribbon_black' },
      { id: 'rib_tail_f', ox: -0.18, oy: 0.35, oz: -1.15, w: 0.42, h: 2.35, d: 0.72, paint: 'ribbon_black' },
      { id: 'rib_tail_f2', ox: -0.18, oy: 2.45, oz: -1.4, w: 0.38, h: 1.05, d: 0.65, paint: 'ribbon_black' },
      { id: 'rib_tail_b', ox: -0.18, oy: 0.35, oz: 0.42, w: 0.42, h: 2.75, d: 0.72, paint: 'ribbon_black' },
      { id: 'rib_tail_b2', ox: -0.18, oy: 2.85, oz: 0.68, w: 0.38, h: 1.15, d: 0.65, paint: 'ribbon_black' },
    ],
  },
  {
    name: 'left_lock',
    parent: 'head',
    px: 4.15,
    py: -2.6,
    pz: -3.4,
    rz: -0.04,
    rx: -0.06,
    boxes: [
      // Flowing S-curved front hair lock hugging left cheek & shoulder down past chest
      { id: 'lock_l_1', ox: -0.65, oy: 0.0, oz: -0.85, w: 1.35, h: 4.8, d: 1.65, paint: 'hair_lock' },
      { id: 'lock_l_2', ox: -0.5, oy: 4.5, oz: -1.0, w: 1.25, h: 4.4, d: 1.45, paint: 'hair_lock' },
      { id: 'lock_l_3', ox: -0.25, oy: 8.6, oz: -0.82, w: 1.05, h: 3.1, d: 1.15, paint: 'hair_lock_tip' },
      { id: 'lock_l_4', ox: -0.05, oy: 11.4, oz: -0.65, w: 0.75, h: 1.6, d: 0.85, paint: 'hair_lock_tip' },
    ],
  },
  {
    name: 'right_lock',
    parent: 'head',
    px: -4.15,
    py: -2.6,
    pz: -3.4,
    rz: 0.04,
    rx: -0.06,
    boxes: [
      // Flowing S-curved front hair lock hugging right cheek & shoulder down past chest
      { id: 'lock_r_1', ox: -0.7, oy: 0.0, oz: -0.85, w: 1.35, h: 4.8, d: 1.65, paint: 'hair_lock' },
      { id: 'lock_r_2', ox: -0.75, oy: 4.5, oz: -1.0, w: 1.25, h: 4.4, d: 1.45, paint: 'hair_lock' },
      { id: 'lock_r_3', ox: -0.8, oy: 8.6, oz: -0.82, w: 1.05, h: 3.1, d: 1.15, paint: 'hair_lock_tip' },
      { id: 'lock_r_4', ox: -0.7, oy: 11.4, oz: -0.65, w: 0.75, h: 1.6, d: 0.85, paint: 'hair_lock_tip' },
    ],
  },
  {
    name: 'back_hair',
    parent: 'head',
    px: 0,
    py: -7.1,
    pz: 4.05,
    rx: 0.16,
    boxes: [
      // Center flowing white-to-periwinkle back hair mass
      { id: 'bh_top', ox: -4.4, oy: 0.0, oz: -0.4, w: 8.8, h: 5.5, d: 1.55, paint: 'hair_back' },
      { id: 'bh_mid', ox: -4.7, oy: 5.2, oz: -0.2, w: 9.4, h: 6.2, d: 1.45, paint: 'hair_back' },
      { id: 'bh_low', ox: -4.1, oy: 11.1, oz: 0.0, w: 8.2, h: 4.8, d: 1.25, paint: 'hair_back_deep' },
      { id: 'bh_tip', ox: -2.9, oy: 15.6, oz: 0.15, w: 5.8, h: 2.3, d: 1.0, paint: 'hair_back_deep' },
    ],
  },
  {
    name: 'back_hair_l',
    parent: 'back_hair',
    px: 3.8,
    py: 2.4,
    pz: 0.1,
    rz: -0.14,
    rx: 0.08,
    boxes: [
      { id: 'bhl_1', ox: -1.4, oy: 0.0, oz: -0.6, w: 2.8, h: 9.5, d: 1.45, paint: 'hair_back' },
      { id: 'bhl_2', ox: -1.1, oy: 9.2, oz: -0.45, w: 2.3, h: 4.8, d: 1.15, paint: 'hair_back_deep' },
    ],
  },
  {
    name: 'back_hair_r',
    parent: 'back_hair',
    px: -3.8,
    py: 2.4,
    pz: 0.1,
    rz: 0.14,
    rx: 0.08,
    boxes: [
      { id: 'bhr_1', ox: -1.4, oy: 0.0, oz: -0.6, w: 2.8, h: 9.5, d: 1.45, paint: 'hair_back' },
      { id: 'bhr_2', ox: -1.2, oy: 9.2, oz: -0.45, w: 2.3, h: 4.8, d: 1.15, paint: 'hair_back_deep' },
    ],
  },
  {
    name: 'body',
    parent: 'root',
    px: 0,
    py: 0,
    pz: 0,
    boxes: [
      // Tailored upper white button-up shirt torso (slim shoulders)
      { id: 'torso_upper', ox: -3.6, oy: 0.0, oz: -1.95, w: 7.2, h: 6.4, d: 3.9, paint: 'shirt_upper' },
      // Fitted slim waist tucked crisply into the pleated skirt waistband
      { id: 'torso_waist', ox: -3.05, oy: 6.1, oz: -1.68, w: 6.1, h: 4.8, d: 3.36, paint: 'shirt_waist' },
      // Gentle neck cylinder block connecting cleanly to head
      { id: 'neck', ox: -1.65, oy: -0.6, oz: -1.35, w: 3.3, h: 1.1, d: 2.7, paint: 'hand_skin' },

      // Crisp folded pointed white shirt collar
      { id: 'collar_l', ox: 0.35, oy: -0.1, oz: -2.25, w: 2.35, h: 1.45, d: 0.55, paint: 'shirt_collar' },
      { id: 'collar_r', ox: -2.7, oy: -0.1, oz: -2.25, w: 2.35, h: 1.45, d: 0.55, paint: 'shirt_collar' },
      { id: 'collar_back', ox: -2.6, oy: -0.15, oz: 1.68, w: 5.2, h: 1.1, d: 0.5, paint: 'shirt_collar' },

      // Cute black ribbon bow-tie pinned right under the collar (just like concept art!)
      { id: 'tie_knot', ox: -0.58, oy: 0.72, oz: -2.42, w: 1.16, h: 0.92, d: 0.55, paint: 'tie_black' },
      { id: 'tie_wing_l', ox: 0.45, oy: 0.65, oz: -2.35, w: 1.25, h: 0.85, d: 0.45, paint: 'tie_black' },
      { id: 'tie_wing_r', ox: -1.7, oy: 0.65, oz: -2.35, w: 1.25, h: 0.85, d: 0.45, paint: 'tie_black' },
      { id: 'tie_tail_l', ox: 0.28, oy: 1.5, oz: -2.38, w: 0.68, h: 2.15, d: 0.38, paint: 'tie_black' },
      { id: 'tie_tail_r', ox: -0.96, oy: 1.5, oz: -2.38, w: 0.68, h: 2.15, d: 0.38, paint: 'tie_black' },
    ],
  },
  {
    name: 'chest',
    parent: 'body',
    px: 0,
    py: 2.15,
    pz: -1.75,
    rx: -0.32,
    boxes: [
      // Soft two-tier voxel feminine chest silhouette cleanly tailored inside the white shirt
      // Upper slope blends smoothly into collarbone; lower bevel tucks gracefully toward waist!
      { id: 'chest_upper', ox: -3.28, oy: -0.1, oz: -1.55, w: 6.56, h: 3.15, d: 2.25, paint: 'shirt_chest' },
      { id: 'chest_lower', ox: -3.05, oy: 2.75, oz: -1.25, w: 6.1, h: 1.25, d: 1.95, paint: 'shirt_bust_under' },
    ],
  },
  {
    name: 'skirt',
    parent: 'body',
    px: 0,
    py: 10.55,
    pz: 0,
    boxes: [
      // Sleek fitted black waistband hugging slim waist
      { id: 'skirt_band', ox: -3.25, oy: -0.55, oz: -1.9, w: 6.5, h: 1.15, d: 3.8, paint: 'skirt_band' },
      // Inner dark skirt core so no gap shows through when pleats swing!
      { id: 'skirt_core', ox: -3.45, oy: 0.4, oz: -2.05, w: 6.9, h: 3.4, d: 4.1, paint: 'skirt_pleat_dark' },
    ],
  },
  // True flared 12-panel radial pleated black mini-skirt (zero boxy plank!)
  makePleatPart('pleat_f0', -2.15, 0.35, -1.95, -0.30, 0.14, 0.05, 2.25, 4.9, false),
  makePleatPart('pleat_f1', 0.0, 0.35, -2.08, -0.32, 0.0, 0.0, 2.35, 5.0, true),
  makePleatPart('pleat_f2', 2.15, 0.35, -1.95, -0.30, -0.14, -0.05, 2.25, 4.9, false),

  makePleatPart('pleat_fl', 3.05, 0.35, -1.35, -0.22, -0.78, -0.20, 2.05, 4.85, true),
  makePleatPart('pleat_fr', -3.05, 0.35, -1.35, -0.22, 0.78, 0.20, 2.05, 4.85, true),

  makePleatPart('pleat_l0', 3.25, 0.35, -0.45, 0.0, -1.42, -0.30, 2.05, 4.85, false),
  makePleatPart('pleat_l1', 3.25, 0.35, 1.05, 0.08, -1.78, -0.28, 2.15, 4.85, true),

  makePleatPart('pleat_r0', -3.25, 0.35, -0.45, 0.0, 1.42, 0.30, 2.05, 4.85, false),
  makePleatPart('pleat_r1', -3.25, 0.35, 1.05, 0.08, 1.78, 0.28, 2.15, 4.85, true),

  makePleatPart('pleat_b0', -2.15, 0.35, 1.95, 0.30, -0.14, 0.05, 2.25, 4.9, false),
  makePleatPart('pleat_b1', 0.0, 0.35, 2.08, 0.32, 0.0, 0.0, 2.35, 5.0, true),
  makePleatPart('pleat_b2', 2.15, 0.35, 1.95, 0.30, 0.14, -0.05, 2.25, 4.9, false),

  {
    name: 'right_arm',
    parent: 'body',
    px: -4.85,
    py: 1.25,
    pz: 0,
    boxes: [
      { id: 'arm_r_sleeve', ox: -1.55, oy: -1.0, oz: -1.45, w: 2.85, h: 7.9, d: 2.9, paint: 'shirt_sleeve' },
      // Crisp slightly flared button shirt cuff
      { id: 'arm_r_cuff', ox: -1.68, oy: 6.75, oz: -1.58, w: 3.12, h: 1.5, d: 3.16, paint: 'shirt_cuff' },
      // Slim delicate hand
      { id: 'arm_r_hand', ox: -1.48, oy: 8.15, oz: -1.35, w: 2.7, h: 2.35, d: 2.7, paint: 'hand_skin' },
    ],
  },
  {
    name: 'left_arm',
    parent: 'body',
    px: 4.85,
    py: 1.25,
    pz: 0,
    boxes: [
      { id: 'arm_l_sleeve', ox: -1.3, oy: -1.0, oz: -1.45, w: 2.85, h: 7.9, d: 2.9, paint: 'shirt_sleeve' },
      { id: 'arm_l_cuff', ox: -1.44, oy: 6.75, oz: -1.58, w: 3.12, h: 1.5, d: 3.16, paint: 'shirt_cuff' },
      { id: 'arm_l_hand', ox: -1.22, oy: 8.15, oz: -1.35, w: 2.7, h: 2.35, d: 2.7, paint: 'hand_skin' },
    ],
  },
  {
    name: 'right_leg',
    parent: 'root',
    px: -1.9,
    py: 12.0,
    pz: 0,
    boxes: [
      // Slimmed shapely leg with upper thigh skin + matte black thigh-high stocking
      { id: 'leg_r_main', ox: -1.65, oy: 0.0, oz: -1.65, w: 3.3, h: 9.7, d: 3.3, paint: 'leg_stocking' },
      // Chunky cute layered white voxel sneaker!
      { id: 'shoe_r_tongue', ox: -1.75, oy: 8.85, oz: -2.05, w: 3.5, h: 1.15, d: 1.2, paint: 'sneaker_tongue' },
      { id: 'shoe_r_collar', ox: -1.85, oy: 9.15, oz: -1.85, w: 3.7, h: 0.95, d: 3.7, paint: 'sneaker_upper' },
      { id: 'shoe_r_base', ox: -1.92, oy: 9.95, oz: -1.95, w: 3.84, h: 1.45, d: 3.9, paint: 'sneaker_upper' },
      { id: 'shoe_r_toe', ox: -1.82, oy: 10.1, oz: -3.18, w: 3.64, h: 1.32, d: 1.55, paint: 'sneaker_toe' },
      { id: 'shoe_r_sole', ox: -1.98, oy: 11.35, oz: -3.26, w: 3.96, h: 0.65, d: 5.28, paint: 'sneaker_sole' },
    ],
  },
  {
    name: 'left_leg',
    parent: 'root',
    px: 1.9,
    py: 12.0,
    pz: 0,
    boxes: [
      { id: 'leg_l_main', ox: -1.65, oy: 0.0, oz: -1.65, w: 3.3, h: 9.7, d: 3.3, paint: 'leg_stocking' },
      { id: 'shoe_l_tongue', ox: -1.75, oy: 8.85, oz: -2.05, w: 3.5, h: 1.15, d: 1.2, paint: 'sneaker_tongue' },
      { id: 'shoe_l_collar', ox: -1.85, oy: 9.15, oz: -1.85, w: 3.7, h: 0.95, d: 3.7, paint: 'sneaker_upper' },
      { id: 'shoe_l_base', ox: -1.92, oy: 9.95, oz: -1.95, w: 3.84, h: 1.45, d: 3.9, paint: 'sneaker_upper' },
      { id: 'shoe_l_toe', ox: -1.82, oy: 10.1, oz: -3.18, w: 3.64, h: 1.32, d: 1.55, paint: 'sneaker_toe' },
      { id: 'shoe_l_sole', ox: -1.98, oy: 11.35, oz: -3.26, w: 3.96, h: 0.65, d: 5.28, paint: 'sneaker_sole' },
    ],
  },
];

function packModelParts(): PartDef[] {
  let cursorX = 0;
  let cursorY = 0;
  let rowHeight = 0;
  const pad = 1;

  return RAW_PARTS.map((rp) => {
    const boxes: BoxDef[] = rp.boxes.map((rb) => {
      // Exact 1x Minecraft ModelPart UV integer sizes packed in UV_WIDTH x UV_HEIGHT (128x128).
      // The PNG canvas renders at TEX_SCALE (2x = 256x256) so both Minecraft & Three.js stay HD!
      const uw = Math.max(1, Math.round(rb.w));
      const uh = Math.max(1, Math.round(rb.h));
      const ud = Math.max(1, Math.round(rb.d));
      const rectW = 2 * (ud + uw);
      const rectH = ud + uh;

      if (cursorX + rectW + pad > UV_WIDTH) {
        cursorX = 0;
        cursorY += rowHeight + pad;
        rowHeight = 0;
      }

      const u = cursorX;
      const v = cursorY;
      cursorX += rectW + pad;
      if (rectH > rowHeight) rowHeight = rectH;

      return {
        ...rb,
        uw,
        uh,
        ud,
        u,
        v,
      };
    });

    return {
      name: rp.name,
      parent: rp.parent,
      px: rp.px,
      py: rp.py,
      pz: rp.pz,
      rx: rp.rx,
      ry: rp.ry,
      rz: rp.rz,
      boxes,
    };
  });
}

export const MODEL_PARTS: PartDef[] = packModelParts();

export function getPartDef(name: PartGroupName): PartDef {
  const found = MODEL_PARTS.find((p) => p.name === name);
  if (!found) throw new Error(`Missing model part: ${name}`);
  return found;
}
