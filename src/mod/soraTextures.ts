/**
 * High-craft 64x64 HD Minecraft-anime facial expression generator for Sora (Yuki's sister).
 * Built directly on Yuki's exact 1:1 traced pixel anatomy so both girls are unmistakably
 * siblings from the same artist:
 *   - Identical warm dusty-peach skin palette, cheek shading, bangs AO & minimal nose
 *   - Signature sky-cerulean / ice-periwinkle irises (vs Yuki's cool slate-navy!)
 *   - Slightly brighter catchlights & gentle soft smiling mouth (warm sister personality!)
 */

import type { FaceExpressionId } from './textureGen';

export function renderSoraFaceTextureCanvas(expr: FaceExpressionId): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  // Shared sibling dusty-peach skin tones (exact harmony with Yuki!)
  const skinTopShade = '#b47c7b';
  const skinUpper = '#cd9792';
  const skinBase = '#e1b2aa';
  const skinMid = '#d39a92';
  const skinChin = '#c48883';

  const lashDark = '#181828';
  const lashSoft = '#2b2d44';
  // Sora's sky-cerulean & ice-periwinkle eyes ("Snow & Sky" sister duo!)
  const irisDeep = '#12213b';
  const irisUpper = '#233f70';
  const irisMid = '#4674b0';
  const irisLow = '#7ca9de';
  const irisBounce = '#c3dfff';
  const scleraWhite = '#f0eef8';
  const scleraTop = '#bab9d2';
  const scleraInner = '#d9d8eb';
  const subtleMouth = 'rgba(138, 76, 86, 0.36)';

  const skinGrad = ctx.createLinearGradient(0, 0, 0, 64);
  skinGrad.addColorStop(0.0, skinTopShade);
  skinGrad.addColorStop(0.28, skinUpper);
  skinGrad.addColorStop(0.62, skinBase);
  skinGrad.addColorStop(0.86, '#dba69d');
  skinGrad.addColorStop(1.0, skinChin);
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 64, 64);

  const sideL = ctx.createLinearGradient(0, 0, 10, 0);
  sideL.addColorStop(0, 'rgba(116, 72, 82, 0.40)');
  sideL.addColorStop(1, 'rgba(116, 72, 82, 0)');
  ctx.fillStyle = sideL;
  ctx.fillRect(0, 0, 10, 64);

  const sideR = ctx.createLinearGradient(64, 0, 54, 0);
  sideR.addColorStop(0, 'rgba(116, 72, 82, 0.40)');
  sideR.addColorStop(1, 'rgba(116, 72, 82, 0)');
  ctx.fillStyle = sideR;
  ctx.fillRect(54, 0, 10, 64);

  for (const cx of [14, 50]) {
    const gCheek = ctx.createRadialGradient(cx, 48, 1, cx, 48, 11);
    gCheek.addColorStop(0, 'rgba(250, 226, 218, 0.28)');
    gCheek.addColorStop(1, 'rgba(250, 226, 218, 0)');
    ctx.fillStyle = gCheek;
    ctx.fillRect(cx - 11, 38, 22, 20);
  }

  const drawBangShadow = () => {
    const g = ctx.createLinearGradient(0, 0, 0, 26);
    g.addColorStop(0.0, 'rgba(84, 64, 86, 0.62)');
    g.addColorStop(0.55, 'rgba(104, 76, 98, 0.30)');
    g.addColorStop(1.0, 'rgba(104, 76, 98, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 26);

    // Softer parted-bang shadows (Sora has softly parted bangs, distinct from Yuki's center lock!)
    ctx.fillStyle = 'rgba(92, 70, 92, 0.16)';
    ctx.fillRect(16, 12, 7, 18);
    ctx.fillRect(41, 12, 7, 18);
  };

  const drawBlush = (alpha: number, intense = false) => {
    if (alpha <= 0) return;
    for (const cx of [13, 51]) {
      const grad = ctx.createRadialGradient(cx, 49, 1, cx, 49, intense ? 11 : 9.5);
      grad.addColorStop(0, `rgba(224, 118, 134, ${alpha})`);
      grad.addColorStop(1, 'rgba(224, 118, 134, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - 12, 42, 24, 16);
    }
    if (intense) {
      ctx.fillStyle = `rgba(212, 98, 116, ${Math.min(0.74, alpha + 0.16)})`;
      ctx.fillRect(7, 48, 1, 3);
      ctx.fillRect(11, 48, 1, 3);
      ctx.fillRect(52, 48, 1, 3);
      ctx.fillRect(56, 48, 1, 3);
    }
  };

  const drawSubtleNose = () => {
    ctx.fillStyle = 'rgba(156, 108, 106, 0.20)';
    ctx.fillRect(31, 45, 2, 2);
  };

  const drawSoraEye = (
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

    ctx.fillStyle = scleraWhite;
    ctx.fillRect(ex, ey + 2, w, Math.max(4, h - 2));
    ctx.fillStyle = scleraTop;
    ctx.fillRect(ex, ey + 2, w, Math.min(5, Math.max(3, Math.floor(h * 0.28))));
    ctx.fillStyle = scleraInner;
    ctx.fillRect(isLeft ? ex : ex + w - 2, ey + 4, 2, Math.max(2, h - 5));

    const irisW = 12;
    const irisX = isLeft ? ex + (w - irisW) : ex;
    const irisTopY = ey + 2;
    const irisH = Math.max(6, h - 2);

    const irisGrad = ctx.createLinearGradient(0, irisTopY, 0, irisTopY + irisH);
    irisGrad.addColorStop(0.0, irisDeep);
    irisGrad.addColorStop(0.30, irisUpper);
    irisGrad.addColorStop(0.64, irisMid);
    irisGrad.addColorStop(0.86, irisLow);
    irisGrad.addColorStop(1.0, irisBounce);
    ctx.fillStyle = irisGrad;
    ctx.fillRect(irisX, irisTopY, irisW, irisH);

    ctx.fillStyle = 'rgba(18, 28, 52, 0.56)';
    ctx.fillRect(irisX, irisTopY, 1, irisH);
    ctx.fillRect(irisX + irisW - 1, irisTopY, 1, irisH);

    // Deeper upper sky-navy pupil
    ctx.fillStyle = '#14203b';
    const pupilW = 6;
    const pupilH = Math.max(4, Math.floor(irisH * 0.40));
    const pupilX = irisX + Math.floor((irisW - pupilW) / 2);
    ctx.fillRect(pupilX, irisTopY + 2, pupilW, pupilH);

    // Crisp luminous ice-blue lower bounce crescent (brighter & warmer than Yuki!)
    ctx.fillStyle = 'rgba(206, 232, 255, 0.72)';
    ctx.fillRect(irisX + 2, irisTopY + irisH - 4, irisW - 4, 3);
    ctx.fillStyle = 'rgba(244, 250, 255, 0.65)';
    ctx.fillRect(irisX + 3, irisTopY + irisH - 2, irisW - 6, 1);

    // Gentle sparkling catchlight (distinct gentle sister gleam!)
    ctx.fillStyle = wide || spark ? 'rgba(255, 255, 255, 0.96)' : 'rgba(248, 252, 255, 0.82)';
    if (!sleepy) {
      ctx.fillRect(irisX + 2, irisTopY + 3, 2, 2);
      ctx.fillRect(irisX + irisW - 4, irisTopY + irisH - 4, 2, 1);
    }

    // Thick dark navy-charcoal upper lash bar with soft upward flick wing
    const lashH = sleepy ? 7 : wide ? 4 : 5;
    ctx.fillStyle = lashSoft;
    ctx.fillRect(ex - 1, ey - 1, w + 2, 1);
    ctx.fillStyle = lashDark;
    ctx.fillRect(ex - 1, ey, w + 2, lashH);
    if (isLeft) {
      ctx.fillRect(ex - 1, ey + lashH, 2, 3);
      ctx.fillRect(ex - 2, ey + 1, 1, 3);
    } else {
      ctx.fillRect(ex + w - 1, ey + lashH, 2, 3);
      ctx.fillRect(ex + w + 1, ey + 1, 1, 3);
    }
    ctx.fillStyle = 'rgba(22, 24, 42, 0.72)';
    ctx.fillRect(isLeft ? ex + w - 3 : ex, ey + lashH, 3, 1);

    if (serious) {
      ctx.fillStyle = lashDark;
      ctx.fillRect(isLeft ? ex + w - 8 : ex, ey + lashH, 8, 2);
      ctx.fillRect(isLeft ? ex + w - 5 : ex, ey + lashH + 2, 5, 1);
    }

    // Delicate warm rose lower lid crease
    ctx.fillStyle = 'rgba(148, 98, 102, 0.65)';
    ctx.fillRect(ex + 2, ey + h, w - 4, 1);
    ctx.fillStyle = 'rgba(92, 74, 96, 0.42)';
    ctx.fillRect(isLeft ? ex : ex + w - 1, ey + h - 1, 1, 1);
  };

  const drawBrows = (dy = 0, angled = false) => {
    ctx.fillStyle = 'rgba(98, 102, 134, 0.78)';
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

  const drawGentleSmile = () => {
    ctx.fillStyle = subtleMouth;
    ctx.fillRect(29, 56, 1, 1);
    ctx.fillRect(30, 57, 4, 1);
    ctx.fillRect(34, 56, 1, 1);
  };

  switch (expr) {
    case 'idle': {
      drawBangShadow();
      drawBrows(0);
      drawSoraEye(5, 30, 18);
      drawSoraEye(41, 30, 18);
      drawSubtleNose();
      drawBlush(0.28);
      drawGentleSmile();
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
      drawBlush(0.25);
      drawGentleSmile();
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
      drawBlush(0.30);
      drawGentleSmile();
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
      drawBlush(0.48, true);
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
      drawSoraEye(5, 31, 17, { serious: true, spark: true });
      drawSoraEye(41, 31, 17, { serious: true, spark: true });
      drawSubtleNose();
      drawBlush(0.14);
      ctx.fillStyle = 'rgba(124, 72, 80, 0.62)';
      ctx.fillRect(28, 56, 8, 1);
      break;
    }

    case 'shy': {
      drawBangShadow();
      drawBrows(0);
      drawSoraEye(5, 30, 18, { wide: true });
      drawSoraEye(41, 30, 18, { wide: true });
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
      drawSoraEye(5, 34, 14, { sleepy: true });
      drawSoraEye(41, 34, 14, { sleepy: true });
      drawSubtleNose();
      drawBlush(0.26);
      drawGentleSmile();
      break;
    }
  }

  const chinAO = ctx.createLinearGradient(0, 56, 0, 64);
  chinAO.addColorStop(0, 'rgba(116, 72, 76, 0)');
  chinAO.addColorStop(1, 'rgba(116, 72, 76, 0.30)');
  ctx.fillStyle = chinAO;
  ctx.fillRect(0, 56, 64, 8);

  return canvas;
}

export function generateSoraFaceCanvases(): Record<FaceExpressionId, HTMLCanvasElement> {
  return {
    idle: renderSoraFaceTextureCanvas('idle'),
    blink_half: renderSoraFaceTextureCanvas('blink_half'),
    blink_closed: renderSoraFaceTextureCanvas('blink_closed'),
    happy: renderSoraFaceTextureCanvas('happy'),
    combat: renderSoraFaceTextureCanvas('combat'),
    shy: renderSoraFaceTextureCanvas('shy'),
    hurt: renderSoraFaceTextureCanvas('hurt'),
    sleepy: renderSoraFaceTextureCanvas('sleepy'),
  };
}
