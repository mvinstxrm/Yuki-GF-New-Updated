/**
 * High-craft 64x64 HD Minecraft-anime facial expression generator for Luna (Луна).
 * Sister theme: "Twilight / Night" — tall, graceful, calm & protective.
 *   - Cool porcelain-rose skin tone with delicate twilight shadow depth
 *   - Luminous amethyst-violet & moonlight-lavender irises
 *   - Composed almond gaze with crisp silver-white starlight catchlights
 *
 * Uses only clearRect / createLinearGradient / createRadialGradient / fillRect
 * so both browser Canvas and headless SoftwareCanvas export identical PNGs.
 */

import type { FaceExpressionId } from './textureGen';

export function renderLunaFaceTextureCanvas(expr: FaceExpressionId): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  // Cool porcelain-peach skin (harmonizes with deep indigo-violet hair)
  const skinTopShade = '#ad7e8e';
  const skinUpper = '#c69aa5';
  const skinBase = '#dcb8be';
  const skinMid = '#cca1a8';
  const skinChin = '#ba8c96';

  const lashDark = '#171124';
  const lashSoft = '#2f2444';
  // Luminous amethyst-violet & moonlight-lavender irises
  const irisDeep = '#1a0f33';
  const irisUpper = '#3c216e';
  const irisMid = '#6b44a8';
  const irisLow = '#a67de0';
  const irisBounce = '#e2cffc';
  const scleraWhite = '#f4f0fa';
  const scleraTop = '#c4bad8';
  const scleraInner = '#e0d8ee';
  const subtleMouth = 'rgba(130, 72, 92, 0.36)';

  const skinGrad = ctx.createLinearGradient(0, 0, 0, 64);
  skinGrad.addColorStop(0.0, skinTopShade);
  skinGrad.addColorStop(0.28, skinUpper);
  skinGrad.addColorStop(0.62, skinBase);
  skinGrad.addColorStop(0.86, '#d4aeb5');
  skinGrad.addColorStop(1.0, skinChin);
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 64, 64);

  const sideL = ctx.createLinearGradient(0, 0, 10, 0);
  sideL.addColorStop(0, 'rgba(96, 62, 96, 0.42)');
  sideL.addColorStop(1, 'rgba(96, 62, 96, 0)');
  ctx.fillStyle = sideL;
  ctx.fillRect(0, 0, 10, 64);

  const sideR = ctx.createLinearGradient(64, 0, 54, 0);
  sideR.addColorStop(0, 'rgba(96, 62, 96, 0.42)');
  sideR.addColorStop(1, 'rgba(96, 62, 96, 0)');
  ctx.fillStyle = sideR;
  ctx.fillRect(54, 0, 10, 64);

  for (const cx of [14, 50]) {
    const gCheek = ctx.createRadialGradient(cx, 48, 1, cx, 48, 11);
    gCheek.addColorStop(0, 'rgba(246, 224, 232, 0.24)');
    gCheek.addColorStop(1, 'rgba(246, 224, 232, 0)');
    ctx.fillStyle = gCheek;
    ctx.fillRect(cx - 11, 38, 22, 20);
  }

  const drawBangShadow = () => {
    const g = ctx.createLinearGradient(0, 0, 0, 27);
    g.addColorStop(0.0, 'rgba(66, 48, 88, 0.66)');
    g.addColorStop(0.55, 'rgba(84, 62, 106, 0.34)');
    g.addColorStop(1.0, 'rgba(84, 62, 106, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 27);

    // Side-swept fringe shadow
    ctx.fillStyle = 'rgba(72, 50, 96, 0.18)';
    ctx.fillRect(14, 12, 9, 19);
    ctx.fillRect(38, 12, 6, 17);
  };

  const drawBlush = (alpha: number, intense = false) => {
    if (alpha <= 0) return;
    for (const cx of [13, 51]) {
      const grad = ctx.createRadialGradient(cx, 49, 1, cx, 49, intense ? 11 : 9);
      grad.addColorStop(0, `rgba(210, 116, 146, ${alpha})`);
      grad.addColorStop(1, 'rgba(210, 116, 146, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - 12, 42, 24, 16);
    }
    if (intense) {
      ctx.fillStyle = `rgba(198, 94, 128, ${Math.min(0.72, alpha + 0.14)})`;
      ctx.fillRect(7, 48, 1, 3);
      ctx.fillRect(11, 48, 1, 3);
      ctx.fillRect(52, 48, 1, 3);
      ctx.fillRect(56, 48, 1, 3);
    }
  };

  const drawSubtleNose = () => {
    ctx.fillStyle = 'rgba(146, 102, 114, 0.22)';
    ctx.fillRect(31, 45, 2, 2);
  };

  const drawLunaEye = (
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
    ctx.fillRect(ex, ey + 2, w, Math.min(5, Math.max(3, Math.floor(h * 0.30))));
    ctx.fillStyle = scleraInner;
    ctx.fillRect(isLeft ? ex : ex + w - 2, ey + 4, 2, Math.max(2, h - 5));

    const irisW = 12;
    const irisX = isLeft ? ex + (w - irisW) : ex;
    const irisTopY = ey + 2;
    const irisH = Math.max(6, h - 2);

    const irisGrad = ctx.createLinearGradient(0, irisTopY, 0, irisTopY + irisH);
    irisGrad.addColorStop(0.0, irisDeep);
    irisGrad.addColorStop(0.30, irisUpper);
    irisGrad.addColorStop(0.62, irisMid);
    irisGrad.addColorStop(0.86, irisLow);
    irisGrad.addColorStop(1.0, irisBounce);
    ctx.fillStyle = irisGrad;
    ctx.fillRect(irisX, irisTopY, irisW, irisH);

    ctx.fillStyle = 'rgba(26, 14, 48, 0.60)';
    ctx.fillRect(irisX, irisTopY, 1, irisH);
    ctx.fillRect(irisX + irisW - 1, irisTopY, 1, irisH);

    ctx.fillStyle = '#180d30';
    const pupilW = 6;
    const pupilH = Math.max(4, Math.floor(irisH * 0.42));
    const pupilX = irisX + Math.floor((irisW - pupilW) / 2);
    ctx.fillRect(pupilX, irisTopY + 2, pupilW, pupilH);

    // Moonlight-lavender crescent bounce
    ctx.fillStyle = 'rgba(226, 206, 255, 0.72)';
    ctx.fillRect(irisX + 2, irisTopY + irisH - 4, irisW - 4, 3);
    ctx.fillStyle = 'rgba(248, 242, 255, 0.68)';
    ctx.fillRect(irisX + 3, irisTopY + irisH - 2, irisW - 6, 1);

    // Crisp starlight pinpoint catchlight
    ctx.fillStyle = wide || spark ? 'rgba(255, 255, 255, 0.96)' : 'rgba(246, 240, 255, 0.84)';
    if (!sleepy) {
      ctx.fillRect(irisX + 2, irisTopY + 3, 2, 2);
      ctx.fillRect(irisX + irisW - 3, irisTopY + irisH - 3, 1, 1);
    }

    // Elegant thicker twilight lash bar with graceful winged outer flick
    const lashH = sleepy ? 7 : wide ? 4 : 6;
    ctx.fillStyle = lashSoft;
    ctx.fillRect(ex - 1, ey - 1, w + 2, 1);
    ctx.fillStyle = lashDark;
    ctx.fillRect(ex - 1, ey, w + 2, lashH);
    if (isLeft) {
      ctx.fillRect(ex - 1, ey + lashH, 2, 3);
      ctx.fillRect(ex - 3, ey + 1, 2, 2);
    } else {
      ctx.fillRect(ex + w - 1, ey + lashH, 2, 3);
      ctx.fillRect(ex + w + 1, ey + 1, 2, 2);
    }
    ctx.fillStyle = 'rgba(26, 18, 44, 0.78)';
    ctx.fillRect(isLeft ? ex + w - 3 : ex, ey + lashH, 3, 1);

    if (serious) {
      ctx.fillStyle = lashDark;
      ctx.fillRect(isLeft ? ex + w - 8 : ex, ey + lashH, 8, 2);
      ctx.fillRect(isLeft ? ex + w - 5 : ex, ey + lashH + 2, 5, 1);
    }

    ctx.fillStyle = 'rgba(136, 88, 108, 0.65)';
    ctx.fillRect(ex + 2, ey + h, w - 4, 1);
  };

  const drawBrows = (dy = 0, angled = false) => {
    ctx.fillStyle = 'rgba(92, 68, 118, 0.80)';
    if (angled) {
      ctx.fillRect(5, 25 + dy, 9, 2);
      ctx.fillRect(13, 27 + dy, 6, 2);
      ctx.fillRect(50, 25 + dy, 9, 2);
      ctx.fillRect(45, 27 + dy, 6, 2);
    } else {
      ctx.fillRect(6, 26 + dy, 13, 1);
      ctx.fillRect(45, 26 + dy, 13, 1);
    }
  };

  const drawCalmMouth = () => {
    ctx.fillStyle = subtleMouth;
    ctx.fillRect(30, 56, 4, 1);
    ctx.fillRect(34, 55, 1, 1);
  };

  switch (expr) {
    case 'idle': {
      drawBangShadow();
      drawBrows(0);
      drawLunaEye(5, 31, 17);
      drawLunaEye(41, 31, 17);
      drawSubtleNose();
      drawBlush(0.22);
      drawCalmMouth();
      break;
    }
    case 'blink_half': {
      drawBangShadow();
      drawBrows(2);
      for (const ex of [5, 41]) {
        ctx.fillStyle = skinMid;
        ctx.fillRect(ex - 1, 30, 20, 11);
        ctx.fillStyle = lashDark;
        ctx.fillRect(ex - 1, 40, 20, 4);
        ctx.fillStyle = scleraWhite;
        ctx.fillRect(ex, 44, 18, 4);
        const irisX = ex < 32 ? ex + 6 : ex;
        ctx.fillStyle = irisMid;
        ctx.fillRect(irisX, 44, 12, 4);
        ctx.fillStyle = irisBounce;
        ctx.fillRect(irisX + 2, 46, 8, 2);
        ctx.fillStyle = 'rgba(136, 88, 108, 0.65)';
        ctx.fillRect(ex + 2, 48, 14, 1);
      }
      drawSubtleNose();
      drawBlush(0.20);
      drawCalmMouth();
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
      drawBlush(0.24);
      drawCalmMouth();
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
      drawBlush(0.42, true);
      ctx.fillStyle = '#7e485c';
      ctx.fillRect(29, 55, 6, 1);
      ctx.fillStyle = '#c4768e';
      ctx.fillRect(30, 56, 4, 2);
      break;
    }
    case 'combat': {
      drawBangShadow();
      drawBrows(2, true);
      drawLunaEye(5, 31, 17, { serious: true, spark: true });
      drawLunaEye(41, 31, 17, { serious: true, spark: true });
      drawSubtleNose();
      drawBlush(0.10);
      ctx.fillStyle = 'rgba(110, 62, 82, 0.72)';
      ctx.fillRect(28, 56, 8, 1);
      break;
    }
    case 'shy': {
      drawBangShadow();
      drawBrows(0);
      drawLunaEye(5, 30, 18, { wide: true });
      drawLunaEye(41, 30, 18, { wide: true });
      drawSubtleNose();
      drawBlush(0.58, true);
      ctx.fillStyle = 'rgba(136, 78, 98, 0.56)';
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
      drawBlush(0.30);
      ctx.fillStyle = 'rgba(118, 68, 86, 0.72)';
      ctx.fillRect(27, 56, 3, 1);
      ctx.fillRect(30, 55, 4, 1);
      ctx.fillRect(34, 56, 3, 1);
      break;
    }
    case 'sleepy': {
      drawBangShadow();
      drawBrows(3);
      drawLunaEye(5, 34, 14, { sleepy: true });
      drawLunaEye(41, 34, 14, { sleepy: true });
      drawSubtleNose();
      drawBlush(0.22);
      drawCalmMouth();
      break;
    }
  }

  const chinAO = ctx.createLinearGradient(0, 56, 0, 64);
  chinAO.addColorStop(0, 'rgba(96, 62, 96, 0)');
  chinAO.addColorStop(1, 'rgba(96, 62, 96, 0.30)');
  ctx.fillStyle = chinAO;
  ctx.fillRect(0, 56, 64, 8);

  return canvas;
}

export function generateLunaFaceCanvases(): Record<FaceExpressionId, HTMLCanvasElement> {
  return {
    idle: renderLunaFaceTextureCanvas('idle'),
    blink_half: renderLunaFaceTextureCanvas('blink_half'),
    blink_closed: renderLunaFaceTextureCanvas('blink_closed'),
    happy: renderLunaFaceTextureCanvas('happy'),
    combat: renderLunaFaceTextureCanvas('combat'),
    shy: renderLunaFaceTextureCanvas('shy'),
    hurt: renderLunaFaceTextureCanvas('hurt'),
    sleepy: renderLunaFaceTextureCanvas('sleepy'),
  };
}
