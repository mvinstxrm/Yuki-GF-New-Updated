/**
 * Upgraded high-craft procedural pixel-art texture generator for Yuki Companion.
 * Generates:
 *   1. yuki_body.png (256x256) with soft anime gradient shading, AO edges, hair strand
 *      highlights, button placket, lace details, glossy thigh sheen, and crisp pleats.
 *   2. Eight crisp 64x64 HD anime facial expression overlays (face_*.png) closely
 *      matching the approved concept render!
 */

import {
  MODEL_PARTS,
  TEX_HEIGHT,
  TEX_SCALE,
  TEX_WIDTH,
  type BoxDef,
  type PaintStyle,
} from './modelSpec';

export type FaceExpressionId =
  | 'idle'
  | 'blink_half'
  | 'blink_closed'
  | 'happy'
  | 'combat'
  | 'shy'
  | 'hurt'
  | 'sleepy';

export const FACE_EXPRESSIONS: {
  id: FaceExpressionId;
  fileName: string;
  label: string;
  hint: string;
}[] = [
  { id: 'idle', fileName: 'face_idle.png', label: 'Обычный', hint: 'Базовый взгляд и авто-моргание' },
  { id: 'blink_half', fileName: 'face_blink_half.png', label: 'Полуморгание', hint: 'Промежуточный кадр моргания' },
  { id: 'blink_closed', fileName: 'face_blink_closed.png', label: 'Моргание', hint: 'Закрытые ресницы' },
  { id: 'happy', fileName: 'face_happy.png', label: 'Радость', hint: 'После еды, лечения или цветка' },
  { id: 'combat', fileName: 'face_combat.png', label: 'Бой', hint: 'При атаке враждебных мобов' },
  { id: 'shy', fileName: 'face_shy.png', label: 'Смущение', hint: 'При подарке или взаимодействии' },
  { id: 'hurt', fileName: 'face_hurt.png', label: 'Урон', hint: 'Короткая реакция при ударе' },
  { id: 'sleepy', fileName: 'face_sleepy.png', label: 'Сонливость', hint: 'Когда сидит и отдыхает ночью' },
];

type FaceKey = 'top' | 'bottom' | 'right' | 'front' | 'left' | 'back';

interface FaceRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function getBoxFaceRects(b: BoxDef): Record<FaceKey, FaceRect> {
  const u = b.u * TEX_SCALE;
  const v = b.v * TEX_SCALE;
  const w = b.uw * TEX_SCALE;
  const h = b.uh * TEX_SCALE;
  const d = b.ud * TEX_SCALE;
  return {
    top: { x: u + d, y: v, w, h: d },
    bottom: { x: u + d + w, y: v, w, h: d },
    right: { x: u, y: v + d, w: d, h },
    front: { x: u + d, y: v + d, w, h },
    left: { x: u + d + w, y: v + d, w: d, h },
    back: { x: u + d + w + d, y: v + d, w, h },
  };
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function paintVerticalGradient(
  ctx: CanvasRenderingContext2D,
  r: FaceRect,
  topHex: string,
  bottomHex: string
) {
  const grad = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  grad.addColorStop(0, topHex);
  grad.addColorStop(1, bottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(r.x, r.y, r.w, r.h);
}

function paintBox(ctx: CanvasRenderingContext2D, box: BoxDef) {
  const faces = getBoxFaceRects(box);
  const paint: PaintStyle = box.paint;

  const fillAll = (c: string) => {
    (Object.keys(faces) as FaceKey[]).forEach((k) => {
      const r = faces[k];
      px(ctx, r.x, r.y, r.w, r.h, c);
    });
  };

  if (paint === 'skin_head') {
    fillAll('#fce7e0');
    const f = faces.front;
    paintVerticalGradient(ctx, f, '#f3cfc4', '#fce8e1');
    // Soft ambient shadow right under the anime bangs
    px(ctx, f.x, f.y, f.w, Math.max(2, Math.floor(f.h * 0.25)), 'rgba(218,176,166,0.45)');
    px(ctx, f.x, f.y + f.h - 2, f.w, 2, '#f0d0c6');
    px(ctx, faces.back.x, faces.back.y, faces.back.w, faces.back.h, '#dce6f7');
    px(ctx, faces.top.x, faces.top.y, faces.top.w, faces.top.h, '#f6f9ff');
    return;
  }

  if (paint === 'hair_main') {
    // Soft outer hair shell — keep front face middle/lower clear for 64x64 eyes!
    paintVerticalGradient(ctx, faces.top, '#ffffff', '#e6eefb');
    paintVerticalGradient(ctx, faces.back, '#f7f9ff', '#cdd9f2');

    // Subtle crisp vertical strand sheen on back
    const bk = faces.back;
    for (let i = 1; i < bk.w; i += 3) {
      px(ctx, bk.x + i, bk.y + 1, 1, bk.h - 2, i % 6 === 1 ? '#ffffff' : '#c0cee9');
    }

    for (const sideKey of ['left', 'right'] as FaceKey[]) {
      const r = faces[sideKey];
      paintVerticalGradient(ctx, r, '#fafcff', '#cbd7f0');
      // Subtle slate-violet horizontal hair accent band right at eye level (concept art signature!)
      const bandY = r.y + Math.floor(r.h * 0.44);
      px(ctx, r.x, bandY, r.w, 2, '#5c6482');
      px(ctx, r.x + 2, r.y + 3, Math.max(2, r.w - 4), 2, '#ffffff');
    }

    // Thin clean forehead fringe on front face only
    const fr = faces.front;
    paintVerticalGradient(ctx, { x: fr.x, y: fr.y, w: fr.w, h: 4 }, '#f8faff', '#e4ecf9');
    return;
  }

  if (
    paint === 'hair_crown' ||
    paint === 'hair_bang' ||
    paint === 'hair_bang_mid' ||
    paint === 'hair_lock' ||
    paint === 'hair_lock_tip' ||
    paint === 'hair_back' ||
    paint === 'hair_back_deep'
  ) {
    const topC =
      paint === 'hair_crown'
        ? '#ffffff'
        : paint === 'hair_bang' || paint === 'hair_bang_mid'
          ? '#f8faff'
          : paint === 'hair_lock'
            ? '#f4f7ff'
            : paint === 'hair_lock_tip'
              ? '#dce6f8'
              : paint === 'hair_back'
                ? '#eef3fd'
                : '#cfdcf5';
    const botC =
      paint === 'hair_crown'
        ? '#e9f0fc'
        : paint === 'hair_bang' || paint === 'hair_bang_mid'
          ? '#dce5f8'
          : paint === 'hair_lock'
            ? '#d1ddf4'
            : paint === 'hair_lock_tip'
              ? '#b9caea'
              : paint === 'hair_back'
                ? '#cedaf2'
                : '#b3c6ea';

    (Object.keys(faces) as FaceKey[]).forEach((k) => {
      paintVerticalGradient(ctx, faces[k], topC, botC);
    });

    const f = faces.front;
    // Soft glossy hair halo highlight
    if (f.w >= 2 && f.h >= 4) {
      px(ctx, f.x, f.y + Math.floor(f.h * 0.16), f.w, 1, '#ffffff');
    }
    if (f.w >= 3) {
      px(ctx, f.x + Math.floor(f.w * 0.5), f.y + 1, 1, Math.max(1, f.h - 2), 'rgba(255,255,255,0.65)');
    }
    // Signature dark slate accent band across the side locks at eye level
    if (paint === 'hair_lock' && f.h >= 6) {
      const bandY = f.y + Math.floor(f.h * 0.25);
      px(ctx, f.x, bandY, f.w, 2, '#5a6380');
      px(ctx, faces.left.x, faces.left.y + Math.floor(faces.left.h * 0.25), faces.left.w, 2, '#5a6380');
      px(ctx, faces.right.x, faces.right.y + Math.floor(faces.right.h * 0.25), faces.right.w, 2, '#5a6380');
    }
    // Subtle vertical strand lines on back hair
    if (paint === 'hair_back' || paint === 'hair_back_deep') {
      const bk = faces.back;
      for (let x = 1; x < bk.w; x += 3) {
        px(ctx, bk.x + x, bk.y, 1, bk.h, 'rgba(255,255,255,0.5)');
        if (x + 1 < bk.w) px(ctx, bk.x + x + 1, bk.y, 1, bk.h, 'rgba(130,152,198,0.28)');
      }
      px(ctx, f.x, f.y, f.w, f.h, '#b8cae8');
    }
    return;
  }

  if (paint === 'ribbon_black' || paint === 'tie_black') {
    (Object.keys(faces) as FaceKey[]).forEach((k) => {
      paintVerticalGradient(ctx, faces[k], '#282b3a', '#13151d');
    });
    const f = faces.front;
    px(ctx, f.x, f.y, f.w, 1, '#3b4056');
    const b = faces.back;
    px(ctx, b.x, b.y, b.w, 1, '#3b4056');
    return;
  }

  if (
    paint === 'shirt_upper' ||
    paint === 'shirt_chest' ||
    paint === 'shirt_bust_under' ||
    paint === 'shirt_waist' ||
    paint === 'shirt_collar'
  ) {
    (Object.keys(faces) as FaceKey[]).forEach((k) => {
      if (paint === 'shirt_bust_under') {
        paintVerticalGradient(ctx, faces[k], '#dce2ef', '#bfc9df');
      } else if (paint === 'shirt_waist') {
        paintVerticalGradient(ctx, faces[k], '#d5dceb', '#f0f3f9');
      } else {
        paintVerticalGradient(ctx, faces[k], '#fbfcfe', '#dde3f0');
      }
    });

    const f = faces.front;
    if (paint === 'shirt_upper') {
      const mid = f.x + Math.floor(f.w / 2);
      // Button placket line
      px(ctx, mid - 1, f.y + 1, 2, f.h - 1, '#d6deec');
      // Soft neck skin V-opening right below collar
      px(ctx, mid - 2, f.y, 4, 2, '#f5d8cd');
      // Side AO folds
      px(ctx, f.x, f.y, 1, f.h, '#d3dceb');
      px(ctx, f.x + f.w - 1, f.y, 1, f.h, '#d3dceb');
    } else if (paint === 'shirt_chest') {
      const mid = f.x + Math.floor(f.w / 2);
      // Crisp anime shirt button placket + center highlight
      px(ctx, mid - 1, f.y, 2, f.h, '#d3dceb');
      px(ctx, f.x + 2, f.y + 1, Math.max(1, Math.floor(f.w * 0.25)), Math.max(1, f.h - 3), '#ffffff');
      px(ctx, mid + 2, f.y + 1, Math.max(1, Math.floor(f.w * 0.25)), Math.max(1, f.h - 3), '#ffffff');
      // Tiny pearl button dot
      if (f.h >= 4) {
        px(ctx, mid - 1, f.y + Math.floor(f.h * 0.55), 1, 1, '#9ba6be');
      }
      // Subtle lower shading curving smoothly toward waist
      px(ctx, f.x, f.y + f.h - 1, f.w, 1, '#c8d2e5');
      // Side depth shading so silhouette pops softly
      px(ctx, faces.left.x, faces.left.y, faces.left.w, faces.left.h, '#dde3f0');
      px(ctx, faces.right.x, faces.right.y, faces.right.w, faces.right.h, '#dde3f0');
      paintVerticalGradient(ctx, faces.bottom, '#ccd5e7', '#aeb9d1');
    } else if (paint === 'shirt_waist') {
      const mid = f.x + Math.floor(f.w / 2);
      // Soft under-bust shadow transitioning to clean shirt hem tucked into black skirt
      px(ctx, f.x, f.y, f.w, 2, '#c0cadf');
      px(ctx, mid - 1, f.y, 2, f.h, '#d4dceb');
      if (f.h >= 5) {
        px(ctx, mid - 1, f.y + 3, 1, 1, '#9aa6bf');
        px(ctx, mid - 1, f.y + 6, 1, 1, '#9aa6bf');
      }
      px(ctx, f.x, f.y + f.h - 1, f.w, 1, '#252938');
      px(ctx, faces.back.x, faces.back.y + faces.back.h - 1, faces.back.w, 1, '#252938');
    } else if (paint === 'shirt_collar') {
      fillAll('#ffffff');
      px(ctx, f.x, f.y + f.h - 1, f.w, 1, '#cdd6e7');
    }
    return;
  }

  if (paint === 'shirt_sleeve' || paint === 'shirt_cuff') {
    (Object.keys(faces) as FaceKey[]).forEach((k) => {
      const r = faces[k];
      if (paint === 'shirt_cuff') {
        paintVerticalGradient(ctx, r, '#e2e8f4', '#ffffff');
        px(ctx, r.x, r.y, r.w, 1, '#c3cde0');
        px(ctx, r.x, r.y + r.h - 1, r.w, 1, '#d3dceb');
      } else {
        paintVerticalGradient(ctx, r, '#f9fafd', '#dce3f0');
        if (k === 'front') {
          px(ctx, r.x + 1, r.y + 2, 1, Math.max(1, r.h - 3), '#ffffff');
        }
        if (k === 'left' || k === 'right') {
          paintVerticalGradient(ctx, r, '#e7ecf6', '#cdd6e8');
        }
      }
    });
    return;
  }

  if (paint === 'hand_skin') {
    (Object.keys(faces) as FaceKey[]).forEach((k) => {
      paintVerticalGradient(ctx, faces[k], '#f3d0c4', '#fde7de');
    });
    return;
  }

  if (paint === 'skirt_band' || paint === 'skirt_pleat_dark' || paint === 'skirt_pleat_alt') {
    const topC =
      paint === 'skirt_band'
        ? '#1f222e'
        : paint === 'skirt_pleat_alt'
          ? '#292d3d'
          : '#191c27';
    const botC =
      paint === 'skirt_band'
        ? '#151720'
        : paint === 'skirt_pleat_alt'
          ? '#34394e'
          : '#1f2230';
    (Object.keys(faces) as FaceKey[]).forEach((k) => {
      const r = faces[k];
      paintVerticalGradient(ctx, r, topC, botC);
      if (paint !== 'skirt_band' && k !== 'top' && k !== 'bottom') {
        // Subtle crisp pleat fold edge shading
        px(ctx, r.x, r.y, 1, r.h, '#11131b');
        px(ctx, r.x + r.w - 1, r.y, 1, r.h, paint === 'skirt_pleat_alt' ? '#40465e' : '#2a2f41');
        // Crisp lower skirt hem rim highlight
        px(ctx, r.x, r.y + r.h - 1, r.w, 1, '#444b64');
      }
    });
    return;
  }

  if (paint === 'leg_stocking') {
    // Upper ~19% = soft anime thigh skin right under pleated skirt with glossy sheen!
    for (const k of ['front', 'back', 'left', 'right'] as FaceKey[]) {
      const r = faces[k];
      const skinH = Math.max(3, Math.floor(r.h * 0.2));
      paintVerticalGradient(ctx, { x: r.x, y: r.y, w: r.w, h: skinH }, '#eabdb0', '#fde6dc');
      // Soft glossy anime thigh highlight stripe matching the concept art!
      if (k === 'front' && r.w >= 4) {
        px(ctx, r.x + 1, r.y + skinH - 2, Math.max(2, r.w - 3), 1, '#fff6f2');
      }
      // Crisp dark matte stocking cuff band
      px(ctx, r.x, r.y + skinH, r.w, 2, '#151720');
      // Main sleek matte charcoal-black thigh-high stocking
      paintVerticalGradient(
        ctx,
        { x: r.x, y: r.y + skinH + 2, w: r.w, h: r.h - skinH - 2 },
        '#20222d',
        '#181a23'
      );
      if (k === 'front' && r.w >= 4) {
        px(ctx, r.x + 1, r.y + skinH + 2, 1, r.h - skinH - 2, '#34384a');
      }
    }
    px(ctx, faces.top.x, faces.top.y, faces.top.w, faces.top.h, '#f8dfd6');
    px(ctx, faces.bottom.x, faces.bottom.y, faces.bottom.w, faces.bottom.h, '#161822');
    return;
  }

  if (
    paint === 'sneaker_upper' ||
    paint === 'sneaker_toe' ||
    paint === 'sneaker_sole' ||
    paint === 'sneaker_tongue'
  ) {
    if (paint === 'sneaker_sole') {
      fillAll('#b9c3d4');
      for (const k of ['front', 'back', 'left', 'right'] as FaceKey[]) {
        const r = faces[k];
        px(ctx, r.x, r.y, r.w, 1, '#dfe5f0');
        px(ctx, r.x, r.y + r.h - 1, r.w, 1, '#98a4ba');
      }
      return;
    }

    (Object.keys(faces) as FaceKey[]).forEach((k) => {
      paintVerticalGradient(ctx, faces[k], '#ffffff', '#dde3ef');
    });

    if (paint === 'sneaker_tongue') {
      const f = faces.front;
      // Crisp gray sneaker laces crossing over white tongue
      for (let y = 1; y < f.h; y += 2) {
        px(ctx, f.x + 1, f.y + y, Math.max(1, f.w - 2), 1, '#b6c0d3');
      }
      return;
    }

    if (paint === 'sneaker_upper') {
      // Subtle cool side seam stripe on sneaker sides
      for (const sideKey of ['left', 'right'] as FaceKey[]) {
        const r = faces[sideKey];
        if (r.h >= 2) {
          px(ctx, r.x + 1, r.y + Math.floor(r.h * 0.5), Math.max(2, r.w - 2), 1, '#cad3e4');
        }
      }
      const f = faces.front;
      if (f.w >= 4 && f.h >= 2) {
        px(ctx, f.x + 1, f.y, f.w - 2, 1, '#bcc6d8');
      }
    }

    if (paint === 'sneaker_toe') {
      px(ctx, faces.top.x, faces.top.y, faces.top.w, faces.top.h, '#ffffff');
      px(ctx, faces.front.x, faces.front.y + faces.front.h - 1, faces.front.w, 1, '#c4cede');
    }
  }
}

export function renderBodyTextureCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_WIDTH;
  canvas.height = TEX_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, TEX_WIDTH, TEX_HEIGHT);

  for (const part of MODEL_PARTS) {
    for (const box of part.boxes) {
      paintBox(ctx, box);
    }
  }
  return canvas;
}

/**
 * Renders a crisp 64x64 Minecraft-anime facial expression overlay traced 1:1
 * from the user's FRONT reference sheet (measured ASCII eye scan):
 *   - Wide-set sleek rectangular cool-slate/navy eyes (ex=5..22, ex=42..59, ey=24..44)
 *   - Visible outer off-white sclera + dark slate-navy iris shifted slightly inward
 *     (leaving a clean center gap where the wispy center bang drops between the eyes!)
 *   - Thick dark charcoal upper lash bar with subtle outer drop wing
 *   - Multi-tone warm dusty-peach skin, bangs drop-shadow, subtle cheek blush,
 *     delicate nose bridge tone, and calm minimal mouth matching the reference.
 */
export function renderFaceTextureCanvas(expr: FaceExpressionId): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  // Sampled warm dusty-peach skin tones directly from the FRONT reference
  const skinTopShade = '#b27a78';
  const skinUpper = '#cb958f';
  const skinBase = '#dfb0a8';
  const skinMid = '#d19890';
  const skinChin = '#c28681';
  const lashDark = '#1a1520';
  const lashSoft = '#2f2738';
  const irisDeep = '#171422';
  const irisUpper = '#292940';
  const irisMid = '#464963';
  const irisLow = '#6c728d';
  const irisBounce = '#9ca2bc';
  const scleraWhite = '#ede9f4';
  const scleraTop = '#bdb4c9';
  const scleraInner = '#d9d3e3';
  const subtleMouth = 'rgba(128, 78, 84, 0.28)';

  // Base vertical skin shading gradient matching soft Minecraft-anime face lighting
  const skinGrad = ctx.createLinearGradient(0, 0, 0, 64);
  skinGrad.addColorStop(0.0, skinTopShade);
  skinGrad.addColorStop(0.28, skinUpper);
  skinGrad.addColorStop(0.62, skinBase);
  skinGrad.addColorStop(0.86, '#d9a49b');
  skinGrad.addColorStop(1.0, skinChin);
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 64, 64);

  // Crisp subtle side-cheek ambient occlusion framing the face beneath side hair locks
  const sideL = ctx.createLinearGradient(0, 0, 10, 0);
  sideL.addColorStop(0, 'rgba(118, 72, 78, 0.42)');
  sideL.addColorStop(1, 'rgba(118, 72, 78, 0)');
  ctx.fillStyle = sideL;
  ctx.fillRect(0, 0, 10, 64);

  const sideR = ctx.createLinearGradient(64, 0, 54, 0);
  sideR.addColorStop(0, 'rgba(118, 72, 78, 0.42)');
  sideR.addColorStop(1, 'rgba(118, 72, 78, 0)');
  ctx.fillStyle = sideR;
  ctx.fillRect(54, 0, 10, 64);

  // Soft warm cheekbone light lift right beneath both eyes
  for (const cx of [14, 50]) {
    const gCheek = ctx.createRadialGradient(cx, 48, 1, cx, 48, 11);
    gCheek.addColorStop(0, 'rgba(248, 222, 214, 0.26)');
    gCheek.addColorStop(1, 'rgba(248, 222, 214, 0)');
    ctx.fillStyle = gCheek;
    ctx.fillRect(cx - 11, 38, 22, 20);
  }

  const drawBangShadow = () => {
    const g = ctx.createLinearGradient(0, 0, 0, 26);
    g.addColorStop(0.0, 'rgba(92, 60, 70, 0.65)');
    g.addColorStop(0.55, 'rgba(108, 72, 82, 0.34)');
    g.addColorStop(1.0, 'rgba(108, 72, 82, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 26);

    // Subtle stepped Blockbench shadow right under the signature center bang lock
    ctx.fillStyle = 'rgba(98, 66, 76, 0.20)';
    ctx.fillRect(27, 12, 10, 24);
    ctx.fillStyle = 'rgba(98, 66, 76, 0.12)';
    ctx.fillRect(29, 36, 6, 8);
  };

  const drawBlush = (alpha: number, intense = false) => {
    if (alpha <= 0) return;
    const gradL = ctx.createRadialGradient(13, 49, 1, 13, 49, intense ? 11 : 9);
    gradL.addColorStop(0, `rgba(216, 112, 124, ${alpha})`);
    gradL.addColorStop(1, 'rgba(216, 112, 124, 0)');
    ctx.fillStyle = gradL;
    ctx.fillRect(0, 42, 24, 16);

    const gradR = ctx.createRadialGradient(51, 49, 1, 51, 49, intense ? 11 : 9);
    gradR.addColorStop(0, `rgba(216, 112, 124, ${alpha})`);
    gradR.addColorStop(1, 'rgba(216, 112, 124, 0)');
    ctx.fillStyle = gradR;
    ctx.fillRect(40, 42, 24, 16);

    if (intense) {
      ctx.fillStyle = `rgba(206, 94, 110, ${Math.min(0.75, alpha + 0.16)})`;
      ctx.fillRect(7, 48, 1, 3);
      ctx.fillRect(11, 48, 1, 3);
      ctx.fillRect(52, 48, 1, 3);
      ctx.fillRect(56, 48, 1, 3);
    }
  };

  const drawSubtleNose = () => {
    // Ultra-delicate cool peach-taupe pixel suggestion between lower eyes
    ctx.fillStyle = 'rgba(156, 108, 106, 0.18)';
    ctx.fillRect(31, 45, 2, 2);
  };

  /**
   * 1:1 traced reference Minecraft-anime eye (18px wide x 19px tall).
   * Outer side displays crisp pale sclera; rectangular slate-indigo iris sits inward
   * with rich multi-stop vertical gradient, subtle upper pupil block, lower cool glow,
   * tiny natural specular catchlight, and thick crisp charcoal upper lash bar.
   */
  const drawTracedEye = (
    ex: number,
    ey: number,
    h: number,
    opts?: { serious?: boolean; wide?: boolean; sleepy?: boolean; spark?: boolean }
  ) => {
    const isLeft = ex < 32;
    const serious = opts?.serious ?? false;
    const wide = opts?.wide ?? false;
    const sleepy = opts?.sleepy ?? false;
    const spark = opts?.spark ?? false;
    const w = 18;

    // 1. Sclera base with upper eyelid shadow band
    ctx.fillStyle = scleraWhite;
    ctx.fillRect(ex, ey + 2, w, Math.max(4, h - 2));
    // Soft top lid shadow across sclera
    ctx.fillStyle = scleraTop;
    ctx.fillRect(ex, ey + 2, w, Math.min(5, Math.max(3, Math.floor(h * 0.28))));
    // Subtle inner/outer vertical sclera edge fade for organic MC depth
    ctx.fillStyle = scleraInner;
    ctx.fillRect(isLeft ? ex : ex + w - 2, ey + 4, 2, Math.max(2, h - 5));

    // 2. Rectangular slate-navy iris tucked inward (matches reference gap!)
    const irisW = 12;
    const irisX = isLeft ? ex + (w - irisW) : ex;
    const irisTopY = ey + 2;
    const irisH = Math.max(6, h - 2);

    const irisGrad = ctx.createLinearGradient(0, irisTopY, 0, irisTopY + irisH);
    irisGrad.addColorStop(0.0, irisDeep);
    irisGrad.addColorStop(0.32, irisUpper);
    irisGrad.addColorStop(0.68, irisMid);
    irisGrad.addColorStop(0.88, irisLow);
    irisGrad.addColorStop(1.0, irisBounce);
    ctx.fillStyle = irisGrad;
    ctx.fillRect(irisX, irisTopY, irisW, irisH);

    // Side frame pixels inside iris for refined anime crispness
    ctx.fillStyle = 'rgba(20, 17, 30, 0.55)';
    ctx.fillRect(irisX, irisTopY, 1, irisH);
    ctx.fillRect(irisX + irisW - 1, irisTopY, 1, irisH);

    // Deeper recessed upper pupil
    ctx.fillStyle = '#181423';
    const pupilW = 6;
    const pupilH = Math.max(4, Math.floor(irisH * 0.42));
    const pupilX = irisX + Math.floor((irisW - pupilW) / 2);
    ctx.fillRect(pupilX, irisTopY + 2, pupilW, pupilH);

    // Cool-blue-lavender bottom iris bounce light (signature serene reference look!)
    ctx.fillStyle = 'rgba(218, 224, 245, 0.46)';
    ctx.fillRect(irisX + 2, irisTopY + irisH - 4, irisW - 4, 3);
    ctx.fillStyle = 'rgba(242, 244, 255, 0.28)';
    ctx.fillRect(irisX + 3, irisTopY + irisH - 2, irisW - 6, 1);

    // Crisp subtle specular highlight (very restrained on idle to match reference calm eyes!)
    if (wide || spark) {
      ctx.fillStyle = 'rgba(250, 250, 255, 0.92)';
      ctx.fillRect(irisX + 2, irisTopY + 4, 2, 2);
      ctx.fillRect(irisX + irisW - 4, irisTopY + irisH - 4, 2, 1);
    } else if (!sleepy) {
      ctx.fillStyle = 'rgba(240, 242, 255, 0.45)';
      ctx.fillRect(isLeft ? irisX + 2 : irisX + irisW - 3, irisTopY + 4, 1, 2);
    }

    // 3. Thick dark charcoal upper lash bar with subtle layered outer wing
    const lashH = sleepy ? 7 : wide ? 4 : 5;
    ctx.fillStyle = lashSoft;
    ctx.fillRect(ex - 1, ey - 1, w + 2, 1);
    ctx.fillStyle = lashDark;
    ctx.fillRect(ex - 1, ey, w + 2, lashH);
    if (isLeft) {
      ctx.fillRect(ex - 1, ey + lashH, 2, 4);
      ctx.fillRect(ex - 2, ey + 1, 1, 3);
    } else {
      ctx.fillRect(ex + w - 1, ey + lashH, 2, 4);
      ctx.fillRect(ex + w + 1, ey + 1, 1, 3);
    }

    // Subtle soft lower upper-lash overhang on inner eye corner
    ctx.fillStyle = 'rgba(22, 18, 30, 0.72)';
    ctx.fillRect(isLeft ? ex + w - 3 : ex, ey + lashH, 3, 1);

    if (serious) {
      ctx.fillStyle = lashDark;
      ctx.fillRect(isLeft ? ex + w - 8 : ex, ey + lashH, 8, 2);
      ctx.fillRect(isLeft ? ex + w - 5 : ex, ey + lashH + 2, 5, 1);
    }

    // 4. Delicate warm rose-taupe lower lid crease + faint bottom corner lash dot
    ctx.fillStyle = 'rgba(148, 98, 102, 0.65)';
    ctx.fillRect(ex + 2, ey + h, w - 4, 1);
    ctx.fillStyle = 'rgba(110, 74, 80, 0.40)';
    ctx.fillRect(isLeft ? ex : ex + w - 1, ey + h - 1, 1, 1);
  };

  const drawBrows = (dy = 0, angled = false) => {
    ctx.fillStyle = 'rgba(112, 96, 120, 0.78)';
    if (angled) {
      ctx.fillRect(5, 24 + dy, 9, 2);
      ctx.fillRect(13, 26 + dy, 6, 2);
      ctx.fillRect(50, 24 + dy, 9, 2);
      ctx.fillRect(45, 26 + dy, 6, 2);
    } else {
      ctx.fillRect(6, 25 + dy, 13, 1);
      ctx.fillRect(45, 25 + dy, 13, 1);
    }
  };

  const drawInvisibleMouth = () => {
    ctx.fillStyle = subtleMouth;
    ctx.fillRect(30, 57, 4, 1);
  };

  switch (expr) {
    case 'idle': {
      drawBangShadow();
      drawBrows(0);
      drawTracedEye(5, 30, 18);
      drawTracedEye(41, 30, 18);
      drawSubtleNose();
      drawBlush(0.24);
      drawInvisibleMouth();
      break;
    }

    case 'blink_half': {
      drawBangShadow();
      drawBrows(2);
      for (const ex of [5, 41]) {
        ctx.fillStyle = skinMid;
        ctx.fillRect(ex - 1, 29, 20, 12);
        ctx.fillStyle = lashDark;
        ctx.fillRect(ex - 1, 40, 20, 4);
        ctx.fillStyle = scleraWhite;
        ctx.fillRect(ex, 44, 18, 4);
        const irisX = ex < 32 ? ex + 6 : ex;
        ctx.fillStyle = irisMid;
        ctx.fillRect(irisX, 44, 12, 4);
        ctx.fillStyle = irisBounce;
        ctx.fillRect(irisX + 2, 46, 8, 2);
        ctx.fillStyle = 'rgba(148, 98, 102, 0.65)';
        ctx.fillRect(ex + 2, 48, 14, 1);
      }
      drawSubtleNose();
      drawBlush(0.22);
      drawInvisibleMouth();
      break;
    }

    case 'blink_closed': {
      drawBangShadow();
      drawBrows(4);
      for (const ex of [5, 41]) {
        ctx.fillStyle = lashSoft;
        ctx.fillRect(ex - 1, 42, 20, 1);
        ctx.fillStyle = lashDark;
        ctx.fillRect(ex - 1, 43, 20, 3);
        ctx.fillRect(ex + 1, 46, 16, 1);
      }
      drawSubtleNose();
      drawBlush(0.26);
      drawInvisibleMouth();
      break;
    }

    case 'happy': {
      drawBangShadow();
      drawBrows(-1);
      for (const ex of [5, 41]) {
        ctx.fillStyle = lashDark;
        ctx.fillRect(ex + 2, 36, 14, 3);
        ctx.fillRect(ex, 39, 4, 3);
        ctx.fillRect(ex + 14, 39, 4, 3);
        ctx.fillRect(ex - 1, 42, 3, 2);
        ctx.fillRect(ex + 16, 42, 3, 2);
      }
      drawSubtleNose();
      drawBlush(0.46, true);
      ctx.fillStyle = '#8b4f58';
      ctx.fillRect(28, 55, 8, 1);
      ctx.fillStyle = '#d3808a';
      ctx.fillRect(29, 56, 6, 3);
      ctx.fillStyle = 'rgba(255, 224, 228, 0.55)';
      ctx.fillRect(30, 56, 4, 1);
      break;
    }

    case 'combat': {
      drawBangShadow();
      drawBrows(2, true);
      drawTracedEye(5, 31, 17, { serious: true, spark: true });
      drawTracedEye(41, 31, 17, { serious: true, spark: true });
      drawSubtleNose();
      drawBlush(0.14);
      ctx.fillStyle = 'rgba(124, 72, 80, 0.62)';
      ctx.fillRect(28, 56, 8, 1);
      break;
    }

    case 'shy': {
      drawBangShadow();
      drawBrows(0);
      drawTracedEye(5, 30, 18, { wide: true });
      drawTracedEye(41, 30, 18, { wide: true });
      drawSubtleNose();
      drawBlush(0.62, true);
      ctx.fillStyle = 'rgba(146, 86, 94, 0.55)';
      ctx.fillRect(30, 56, 4, 2);
      break;
    }

    case 'hurt': {
      drawBangShadow();
      drawBrows(3, true);
      ctx.fillStyle = lashDark;
      ctx.fillRect(5, 32, 6, 3);
      ctx.fillRect(11, 35, 6, 3);
      ctx.fillRect(17, 38, 4, 3);
      ctx.fillRect(11, 41, 6, 3);
      ctx.fillRect(5, 44, 6, 3);
      ctx.fillRect(53, 32, 6, 3);
      ctx.fillRect(47, 35, 6, 3);
      ctx.fillRect(43, 38, 4, 3);
      ctx.fillRect(47, 41, 6, 3);
      ctx.fillRect(53, 44, 6, 3);
      drawSubtleNose();
      drawBlush(0.38);
      ctx.fillStyle = 'rgba(128, 76, 84, 0.68)';
      ctx.fillRect(27, 56, 3, 1);
      ctx.fillRect(30, 55, 4, 1);
      ctx.fillRect(34, 56, 3, 1);
      break;
    }

    case 'sleepy': {
      drawBangShadow();
      drawBrows(3);
      drawTracedEye(5, 34, 14, { sleepy: true });
      drawTracedEye(41, 34, 14, { sleepy: true });
      drawSubtleNose();
      drawBlush(0.24);
      drawInvisibleMouth();
      break;
    }
  }

  // Soft bottom chin ambient shadow grounding head cleanly onto neck
  const chinAO = ctx.createLinearGradient(0, 56, 0, 64);
  chinAO.addColorStop(0, 'rgba(116, 72, 76, 0)');
  chinAO.addColorStop(1, 'rgba(116, 72, 76, 0.30)');
  ctx.fillStyle = chinAO;
  ctx.fillRect(0, 56, 64, 8);

  return canvas;
}

export async function canvasToPngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png');
  });
  const buf = await blob.arrayBuffer();
  return new Uint8Array(buf);
}

export function generateAllTextureCanvases() {
  const body = renderBodyTextureCanvas();
  const faces: Record<FaceExpressionId, HTMLCanvasElement> = {
    idle: renderFaceTextureCanvas('idle'),
    blink_half: renderFaceTextureCanvas('blink_half'),
    blink_closed: renderFaceTextureCanvas('blink_closed'),
    happy: renderFaceTextureCanvas('happy'),
    combat: renderFaceTextureCanvas('combat'),
    shy: renderFaceTextureCanvas('shy'),
    hurt: renderFaceTextureCanvas('hurt'),
    sleepy: renderFaceTextureCanvas('sleepy'),
  };
  return { body, faces };
}
