/**
 * High-craft 64x64 HD Minecraft-anime facial expression generator for Hana (Хана).
 * Sister theme: "Sakura / Morning" — petite, sunny, playful & affectionate.
 *   - Slightly warmer peachy-ivory skin tone & rosy cheek blush
 *   - Luminous honey-amber / sakura-coral irises with warm golden bounce light
 *   - Bright cheerful catchlights & open gentle smile
 *
 * Uses only clearRect / createLinearGradient / createRadialGradient / fillRect
 * so both browser Canvas and headless SoftwareCanvas export identical PNGs.
 */

import type { FaceExpressionId } from './textureGen';

export function renderHanaFaceTextureCanvas(expr: FaceExpressionId): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);

  // Warm sunlit peach skin (slightly brighter/warmer than Yuki & Sarah)
  const skinTopShade = '#c68a82';
  const skinUpper = '#dca49a';
  const skinBase = '#efbeb3';
  const skinMid = '#e1a89c';
  const skinChin = '#d29388';

  const lashDark = '#2d1c1d';
  const lashSoft = '#4b2f30';
  // Warm amber-honey & coral-apricot irises
  const irisDeep = '#3f1e14';
  const irisUpper = '#773b1f';
  const irisMid = '#be6b2e';
  const irisLow = '#e69f56';
  const irisBounce = '#ffe2a8';
  const scleraWhite = '#fff7f2';
  const scleraTop = '#e2c5be';
  const scleraInner = '#f2dbd5';
  const subtleMouth = 'rgba(176, 82, 86, 0.44)';

  const skinGrad = ctx.createLinearGradient(0, 0, 0, 64);
  skinGrad.addColorStop(0.0, skinTopShade);
  skinGrad.addColorStop(0.28, skinUpper);
  skinGrad.addColorStop(0.62, skinBase);
  skinGrad.addColorStop(0.86, '#e9b2a6');
  skinGrad.addColorStop(1.0, skinChin);
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 64, 64);

  const sideL = ctx.createLinearGradient(0, 0, 10, 0);
  sideL.addColorStop(0, 'rgba(148, 86, 80, 0.36)');
  sideL.addColorStop(1, 'rgba(148, 86, 80, 0)');
  ctx.fillStyle = sideL;
  ctx.fillRect(0, 0, 10, 64);

  const sideR = ctx.createLinearGradient(64, 0, 54, 0);
  sideR.addColorStop(0, 'rgba(148, 86, 80, 0.36)');
  sideR.addColorStop(1, 'rgba(148, 86, 80, 0)');
  ctx.fillStyle = sideR;
  ctx.fillRect(54, 0, 10, 64);

  for (const cx of [14, 50]) {
    const gCheek = ctx.createRadialGradient(cx, 48, 1, cx, 48, 11);
    gCheek.addColorStop(0, 'rgba(255, 224, 210, 0.34)');
    gCheek.addColorStop(1, 'rgba(255, 224, 210, 0)');
    ctx.fillStyle = gCheek;
    ctx.fillRect(cx - 11, 38, 22, 20);
  }

  const drawBangShadow = () => {
    const g = ctx.createLinearGradient(0, 0, 0, 24);
    g.addColorStop(0.0, 'rgba(128, 72, 68, 0.56)');
    g.addColorStop(0.55, 'rgba(150, 88, 82, 0.26)');
    g.addColorStop(1.0, 'rgba(150, 88, 82, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 24);

    // Light airy fringe shadows
    ctx.fillStyle = 'rgba(136, 76, 72, 0.14)';
    ctx.fillRect(10, 12, 6, 16);
    ctx.fillRect(28, 12, 8, 17);
    ctx.fillRect(48, 12, 6, 16);
  };

  const drawBlush = (alpha: number, intense = false) => {
    if (alpha <= 0) return;
    for (const cx of [13, 51]) {
      const grad = ctx.createRadialGradient(cx, 49, 1, cx, 49, intense ? 12 : 10);
      grad.addColorStop(0, `rgba(242, 124, 126, ${alpha})`);
      grad.addColorStop(1, 'rgba(242, 124, 126, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - 12, 41, 24, 17);
    }
    if (intense) {
      ctx.fillStyle = `rgba(226, 98, 108, ${Math.min(0.76, alpha + 0.14)})`;
      ctx.fillRect(7, 48, 1, 3);
      ctx.fillRect(11, 48, 1, 3);
      ctx.fillRect(52, 48, 1, 3);
      ctx.fillRect(56, 48, 1, 3);
    }
  };

  const drawSubtleNose = () => {
    ctx.fillStyle = 'rgba(176, 114, 106, 0.22)';
    ctx.fillRect(31, 45, 2, 2);
  };

  const drawHanaEye = (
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
    ctx.fillRect(ex, ey + 2, w, Math.min(5, Math.max(3, Math.floor(h * 0.26))));
    ctx.fillStyle = scleraInner;
    ctx.fillRect(isLeft ? ex : ex + w - 2, ey + 4, 2, Math.max(2, h - 5));

    const irisW = 13;
    const irisX = isLeft ? ex + (w - irisW) : ex;
    const irisTopY = ey + 2;
    const irisH = Math.max(6, h - 2);

    const irisGrad = ctx.createLinearGradient(0, irisTopY, 0, irisTopY + irisH);
    irisGrad.addColorStop(0.0, irisDeep);
    irisGrad.addColorStop(0.28, irisUpper);
    irisGrad.addColorStop(0.60, irisMid);
    irisGrad.addColorStop(0.84, irisLow);
    irisGrad.addColorStop(1.0, irisBounce);
    ctx.fillStyle = irisGrad;
    ctx.fillRect(irisX, irisTopY, irisW, irisH);

    ctx.fillStyle = 'rgba(60, 26, 16, 0.52)';
    ctx.fillRect(irisX, irisTopY, 1, irisH);
    ctx.fillRect(irisX + irisW - 1, irisTopY, 1, irisH);

    ctx.fillStyle = '#3b1c12';
    const pupilW = 6;
    const pupilH = Math.max(4, Math.floor(irisH * 0.38));
    const pupilX = irisX + Math.floor((irisW - pupilW) / 2);
    ctx.fillRect(pupilX, irisTopY + 2, pupilW, pupilH);

    // Warm golden honey lower crescent
    ctx.fillStyle = 'rgba(255, 224, 152, 0.78)';
    ctx.fillRect(irisX + 2, irisTopY + irisH - 4, irisW - 4, 3);
    ctx.fillStyle = 'rgba(255, 248, 226, 0.72)';
    ctx.fillRect(irisX + 3, irisTopY + irisH - 2, irisW - 6, 1);

    // Bright dual sakura sparkles
    ctx.fillStyle = wide || spark ? 'rgba(255, 255, 255, 0.98)' : 'rgba(255, 252, 244, 0.92)';
    if (!sleepy) {
      ctx.fillRect(irisX + 2, irisTopY + 2, 3, 3);
      ctx.fillRect(irisX + irisW - 4, irisTopY + irisH - 4, 2, 2);
    }

    // Soft warm-espresso upper lash
    const lashH = sleepy ? 6 : wide ? 4 : 5;
    ctx.fillStyle = lashSoft;
    ctx.fillRect(ex - 1, ey - 1, w + 2, 1);
    ctx.fillStyle = lashDark;
    ctx.fillRect(ex - 1, ey, w + 2, lashH);
    if (isLeft) {
      ctx.fillRect(ex - 1, ey + lashH, 2, 2);
      ctx.fillRect(ex - 2, ey + 1, 1, 2);
    } else {
      ctx.fillRect(ex + w - 1, ey + lashH, 2, 2);
      ctx.fillRect(ex + w + 1, ey + 1, 1, 2);
    }

    if (serious) {
      ctx.fillStyle = lashDark;
      ctx.fillRect(isLeft ? ex + w - 8 : ex, ey + lashH, 8, 2);
      ctx.fillRect(isLeft ? ex + w - 5 : ex, ey + lashH + 2, 5, 1);
    }

    ctx.fillStyle = 'rgba(176, 108, 98, 0.62)';
    ctx.fillRect(ex + 2, ey + h, w - 4, 1);
  };

  const drawBrows = (dy = 0, angled = false) => {
    ctx.fillStyle = 'rgba(146, 86, 76, 0.78)';
    if (angled) {
      ctx.fillRect(5, 24 + dy, 9, 2);
      ctx.fillRect(13, 26 + dy, 6, 2);
      ctx.fillRect(50, 24 + dy, 9, 2);
      ctx.fillRect(45, 26 + dy, 6, 2);
    } else {
      ctx.fillRect(6, 24 + dy, 13, 1);
      ctx.fillRect(45, 24 + dy, 13, 1);
    }
  };

  const drawSunnySmile = () => {
    ctx.fillStyle = subtleMouth;
    ctx.fillRect(28, 55, 1, 1);
    ctx.fillRect(29, 56, 6, 1);
    ctx.fillRect(35, 55, 1, 1);
  };

  switch (expr) {
    case 'idle': {
      drawBangShadow();
      drawBrows(0);
      drawHanaEye(5, 29, 19, { spark: true });
      drawHanaEye(41, 29, 19, { spark: true });
      drawSubtleNose();
      drawBlush(0.36);
      drawSunnySmile();
      break;
    }
    case 'blink_half': {
      drawBangShadow();
      drawBrows(2);
      for (const ex of [5, 41]) {
        ctx.fillStyle = skinMid;
        ctx.fillRect(ex - 1, 28, 20, 13);
        ctx.fillStyle = lashDark;
        ctx.fillRect(ex - 1, 40, 20, 4);
        ctx.fillStyle = scleraWhite;
        ctx.fillRect(ex, 44, 18, 4);
        const irisX = ex < 32 ? ex + 5 : ex;
        ctx.fillStyle = irisMid;
        ctx.fillRect(irisX, 44, 13, 4);
        ctx.fillStyle = irisBounce;
        ctx.fillRect(irisX + 2, 46, 9, 2);
        ctx.fillStyle = 'rgba(176, 108, 98, 0.62)';
        ctx.fillRect(ex + 2, 48, 14, 1);
      }
      drawSubtleNose();
      drawBlush(0.34);
      drawSunnySmile();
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
      drawBlush(0.38);
      drawSunnySmile();
      break;
    }
    case 'happy': {
      drawBangShadow();
      drawBrows(-1);
      for (const ex of [5, 41]) {
        ctx.fillStyle = lashDark;
        ctx.fillRect(ex + 2, 35, 14, 3);
        ctx.fillRect(ex, 38, 4, 3);
        ctx.fillRect(ex + 14, 38, 4, 3);
        ctx.fillRect(ex - 1, 41, 3, 2);
        ctx.fillRect(ex + 16, 41, 3, 2);
      }
      drawSubtleNose();
      drawBlush(0.56, true);
      ctx.fillStyle = '#9a464e';
      ctx.fillRect(27, 54, 10, 1);
      ctx.fillStyle = '#e37e84';
      ctx.fillRect(28, 55, 8, 4);
      ctx.fillStyle = 'rgba(255, 228, 228, 0.62)';
      ctx.fillRect(29, 55, 6, 1);
      break;
    }
    case 'combat': {
      drawBangShadow();
      drawBrows(2, true);
      drawHanaEye(5, 30, 18, { serious: true, spark: true });
      drawHanaEye(41, 30, 18, { serious: true, spark: true });
      drawSubtleNose();
      drawBlush(0.22);
      ctx.fillStyle = 'rgba(148, 72, 76, 0.68)';
      ctx.fillRect(28, 56, 8, 1);
      break;
    }
    case 'shy': {
      drawBangShadow();
      drawBrows(0);
      drawHanaEye(5, 29, 19, { wide: true, spark: true });
      drawHanaEye(41, 29, 19, { wide: true, spark: true });
      drawSubtleNose();
      drawBlush(0.68, true);
      ctx.fillStyle = 'rgba(168, 86, 88, 0.58)';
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
      drawBlush(0.44);
      ctx.fillStyle = 'rgba(150, 78, 80, 0.72)';
      ctx.fillRect(27, 56, 3, 1);
      ctx.fillRect(30, 55, 4, 1);
      ctx.fillRect(34, 56, 3, 1);
      break;
    }
    case 'sleepy': {
      drawBangShadow();
      drawBrows(3);
      drawHanaEye(5, 34, 14, { sleepy: true });
      drawHanaEye(41, 34, 14, { sleepy: true });
      drawSubtleNose();
      drawBlush(0.32);
      drawSunnySmile();
      break;
    }
  }

  const chinAO = ctx.createLinearGradient(0, 56, 0, 64);
  chinAO.addColorStop(0, 'rgba(136, 76, 72, 0)');
  chinAO.addColorStop(1, 'rgba(136, 76, 72, 0.28)');
  ctx.fillStyle = chinAO;
  ctx.fillRect(0, 56, 64, 8);

  return canvas;
}

export function generateHanaFaceCanvases(): Record<FaceExpressionId, HTMLCanvasElement> {
  return {
    idle: renderHanaFaceTextureCanvas('idle'),
    blink_half: renderHanaFaceTextureCanvas('blink_half'),
    blink_closed: renderHanaFaceTextureCanvas('blink_closed'),
    happy: renderHanaFaceTextureCanvas('happy'),
    combat: renderHanaFaceTextureCanvas('combat'),
    shy: renderHanaFaceTextureCanvas('shy'),
    hurt: renderHanaFaceTextureCanvas('hurt'),
    sleepy: renderHanaFaceTextureCanvas('sleepy'),
  };
}
