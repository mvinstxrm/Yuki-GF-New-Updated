/**
 * Exports the complete, ready-to-build Minecraft 1.20.1 Fabric mod directly into
 * ./fabric-mod/ so GitHub Actions at /.github/workflows/build.yml can compile
 * yukicompanion-1.1.0.jar automatically on push / tag / release.
 *
 * Run with: npx tsx scripts/export-mod.ts
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as zlib from 'node:zlib';

// ---------------------------------------------------------------------------
// Minimal deterministic software Canvas 2D + PNG encoder for pure Node.js
// ---------------------------------------------------------------------------

interface RGBA {
  r: number;
  g: number;
  b: number;
  a: number; // 0..1
}

function parseColor(input: string): RGBA {
  const s = input.trim().toLowerCase();
  if (s.startsWith('#')) {
    let hex = s.slice(1);
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const a = hex.length >= 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }
  const m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/);
  if (m) {
    return {
      r: Number(m[1]),
      g: Number(m[2]),
      b: Number(m[3]),
      a: m[4] !== undefined ? Number(m[4]) : 1,
    };
  }
  throw new Error(`Unsupported color format: ${input}`);
}

interface ColorStop {
  offset: number;
  color: RGBA;
}

class SoftwareGradient {
  stops: ColorStop[] = [];
  constructor(
    public kind: 'linear' | 'radial',
    public x0: number,
    public y0: number,
    public x1: number,
    public y1: number,
    public r0 = 0,
    public r1 = 0
  ) {}

  addColorStop(offset: number, color: string) {
    this.stops.push({ offset, color: parseColor(color) });
    this.stops.sort((a, b) => a.offset - b.offset);
  }

  sample(px: number, py: number): RGBA {
    if (this.stops.length === 0) return { r: 0, g: 0, b: 0, a: 0 };
    let t = 0;
    if (this.kind === 'linear') {
      const dx = this.x1 - this.x0;
      const dy = this.y1 - this.y0;
      const lenSq = dx * dx + dy * dy;
      t = lenSq > 1e-8 ? ((px - this.x0) * dx + (py - this.y0) * dy) / lenSq : 0;
    } else {
      const d = Math.hypot(px - this.x0, py - this.y0);
      const span = this.r1 - this.r0;
      t = Math.abs(span) > 1e-8 ? (d - this.r0) / span : 0;
    }
    t = Math.max(0, Math.min(1, t));
    if (t <= this.stops[0].offset) return this.stops[0].color;
    const last = this.stops[this.stops.length - 1];
    if (t >= last.offset) return last.color;
    for (let i = 0; i < this.stops.length - 1; i++) {
      const a = this.stops[i];
      const b = this.stops[i + 1];
      if (t >= a.offset && t <= b.offset) {
        const span = b.offset - a.offset;
        const k = span > 1e-8 ? (t - a.offset) / span : 0;
        return {
          r: a.color.r + (b.color.r - a.color.r) * k,
          g: a.color.g + (b.color.g - a.color.g) * k,
          b: a.color.b + (b.color.b - a.color.b) * k,
          a: a.color.a + (b.color.a - a.color.a) * k,
        };
      }
    }
    return last.color;
  }
}

class SoftwareCanvas {
  width = 16;
  height = 16;
  data: Uint8Array = new Uint8Array(16 * 16 * 4);
  private _ctx: SoftwareContext | null = null;

  private ensureBuffer() {
    const needed = Math.max(0, Math.floor(this.width)) * Math.max(0, Math.floor(this.height)) * 4;
    if (this.data.length !== needed) {
      this.data = new Uint8Array(needed);
    }
  }

  getContext(type: string) {
    if (type !== '2d') return null;
    this.ensureBuffer();
    if (!this._ctx) this._ctx = new SoftwareContext(this);
    return this._ctx;
  }

  toPngBytes(): Uint8Array {
    this.ensureBuffer();
    return encodePngRgba(this.width, this.height, this.data);
  }
}

class SoftwareContext {
  fillStyle: string | SoftwareGradient = '#000000';
  constructor(private canvas: SoftwareCanvas) {}

  clearRect(x: number, y: number, w: number, h: number) {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const d = this.canvas.data;
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(cw, Math.ceil(x + w));
    const y1 = Math.min(ch, Math.ceil(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const i = (py * cw + px) * 4;
        d[i] = 0;
        d[i + 1] = 0;
        d[i + 2] = 0;
        d[i + 3] = 0;
      }
    }
  }

  createLinearGradient(x0: number, y0: number, x1: number, y1: number) {
    return new SoftwareGradient('linear', x0, y0, x1, y1);
  }

  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) {
    return new SoftwareGradient('radial', x0, y0, x1, y1, r0, r1);
  }

  fillRect(x: number, y: number, w: number, h: number) {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const d = this.canvas.data;
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(cw, Math.ceil(x + w));
    const y1 = Math.min(ch, Math.ceil(y + h));
    if (x1 <= x0 || y1 <= y0) return;

    const isGrad = this.fillStyle instanceof SoftwareGradient;
    const solid = isGrad ? null : parseColor(this.fillStyle as string);

    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const src = isGrad ? (this.fillStyle as SoftwareGradient).sample(px + 0.5, py + 0.5) : solid!;
        const sa = Math.max(0, Math.min(1, src.a));
        if (sa <= 0) continue;

        const i = (py * cw + px) * 4;
        const da = d[i + 3] / 255;
        const outA = sa + da * (1 - sa);
        if (outA <= 0) continue;

        const dr = d[i];
        const dg = d[i + 1];
        const db = d[i + 2];

        d[i] = Math.max(0, Math.min(255, Math.round((src.r * sa + dr * da * (1 - sa)) / outA)));
        d[i + 1] = Math.max(0, Math.min(255, Math.round((src.g * sa + dg * da * (1 - sa)) / outA)));
        d[i + 2] = Math.max(0, Math.min(255, Math.round((src.b * sa + db * da * (1 - sa)) / outA)));
        d[i + 3] = Math.max(0, Math.min(255, Math.round(outA * 255)));
      }
    }
  }
}

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const len = data.length;
  const out = new Uint8Array(4 + 4 + len + 4);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, len, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcInput = out.subarray(4, 8 + len);
  dv.setUint32(8 + len, crc32(crcInput), false);
  return out;
}

function encodePngRgba(width: number, height: number, rgba: Uint8Array): Uint8Array {
  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width, false);
  ihdrView.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = new Uint8Array(height * (1 + stride));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + stride)] = 0; // filter type None
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (1 + stride) + 1);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });

  const chunks = [
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', new Uint8Array(0)),
  ];
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

// Install minimal DOM document shim before importing canvas helpers
(globalThis as Record<string, unknown>).document = {
  createElement(tag: string) {
    if (tag !== 'canvas') {
      throw new Error(`Unsupported element in Node exporter: ${tag}`);
    }
    return new SoftwareCanvas();
  },
};

function writeFileEnsureDir(baseDir: string, relPath: string, content: string | Uint8Array) {
  const fullPath = path.join(baseDir, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content);
}

async function main() {
  const { getModTextFiles } = await import('../src/mod/modFiles');
  const {
    buildSculptedRigBinary,
    createHanaSpawnEggCanvas,
    createHomeHammerCanvas,
    createLunaSpawnEggCanvas,
    createSaraSpawnEggCanvas,
    createSleepZCanvas,
    createSpawnEggCanvas,
    createWardrobeBlockTextureCanvas,
    createWhiteTextureCanvas,
  } = await import('../src/mod/rigExporter');
  const { FACE_EXPRESSIONS, renderFaceTextureCanvas } = await import('../src/mod/textureGen');
  const { renderSoraFaceTextureCanvas } = await import('../src/mod/soraTextures');
  const { renderHanaFaceTextureCanvas } = await import('../src/mod/hanaTextures');
  const { renderLunaFaceTextureCanvas } = await import('../src/mod/lunaTextures');

  const outDir = path.resolve(process.cwd(), 'fabric-mod');
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });

  const textFiles = getModTextFiles();
  for (const file of textFiles) {
    writeFileEnsureDir(outDir, file.path, file.content);
  }

  // Binary 1:1 sculpted rigs (Yuki + Sarah + Hana + Luna)
  const { bytes: rigBytes, stats } = buildSculptedRigBinary('yuki');
  writeFileEnsureDir(
    outDir,
    'src/main/resources/assets/yukicompanion/models/yuki_rig.bin',
    rigBytes
  );
  const { bytes: saraRigBytes, stats: saraStats } = buildSculptedRigBinary('sara');
  writeFileEnsureDir(
    outDir,
    'src/main/resources/assets/yukicompanion/models/sara_rig.bin',
    saraRigBytes
  );
  const { bytes: hanaRigBytes, stats: hanaStats } = buildSculptedRigBinary('hana');
  writeFileEnsureDir(
    outDir,
    'src/main/resources/assets/yukicompanion/models/hana_rig.bin',
    hanaRigBytes
  );
  const { bytes: lunaRigBytes, stats: lunaStats } = buildSculptedRigBinary('luna');
  writeFileEnsureDir(
    outDir,
    'src/main/resources/assets/yukicompanion/models/luna_rig.bin',
    lunaRigBytes
  );

  // Pure opaque white 16x16 base texture for vertex-colored sculpted meshes
  const whiteCanvas = createWhiteTextureCanvas() as unknown as SoftwareCanvas;
  const whitePng = whiteCanvas.toPngBytes();
  writeFileEnsureDir(
    outDir,
    'src/main/resources/assets/yukicompanion/textures/entity/yuki_white.png',
    whitePng
  );

  // Custom 16x16 pixel-art spawn egg textures
  const eggCanvas = createSpawnEggCanvas() as unknown as SoftwareCanvas;
  const eggPng = eggCanvas.toPngBytes();
  writeFileEnsureDir(
    outDir,
    'src/main/resources/assets/yukicompanion/textures/item/yuki_spawn_egg.png',
    eggPng
  );
  const saraEggCanvas = createSaraSpawnEggCanvas() as unknown as SoftwareCanvas;
  const saraEggPng = saraEggCanvas.toPngBytes();
  writeFileEnsureDir(
    outDir,
    'src/main/resources/assets/yukicompanion/textures/item/sara_spawn_egg.png',
    saraEggPng
  );
  const hanaEggCanvas = createHanaSpawnEggCanvas() as unknown as SoftwareCanvas;
  const hanaEggPng = hanaEggCanvas.toPngBytes();
  writeFileEnsureDir(
    outDir,
    'src/main/resources/assets/yukicompanion/textures/item/hana_spawn_egg.png',
    hanaEggPng
  );
  const lunaEggCanvas = createLunaSpawnEggCanvas() as unknown as SoftwareCanvas;
  const lunaEggPng = lunaEggCanvas.toPngBytes();
  writeFileEnsureDir(
    outDir,
    'src/main/resources/assets/yukicompanion/textures/item/luna_spawn_egg.png',
    lunaEggPng
  );

  // Home Hammer item texture (16x16) & floating sleep "Z" billboard texture (16x16)
  const hammerCanvas = createHomeHammerCanvas() as unknown as SoftwareCanvas;
  const hammerPng = hammerCanvas.toPngBytes();
  writeFileEnsureDir(
    outDir,
    'src/main/resources/assets/yukicompanion/textures/item/home_hammer.png',
    hammerPng
  );
  const sleepZCanvas = createSleepZCanvas() as unknown as SoftwareCanvas;
  const sleepZPng = sleepZCanvas.toPngBytes();
  writeFileEnsureDir(
    outDir,
    'src/main/resources/assets/yukicompanion/textures/particle/sleep_z.png',
    sleepZPng
  );

  // 2-block Wardrobe block textures
  const wardrobeFaces = ['front_lower', 'front_upper', 'side', 'top'] as const;
  for (const face of wardrobeFaces) {
    const texCanvas = createWardrobeBlockTextureCanvas(face) as unknown as SoftwareCanvas;
    const texPng = texCanvas.toPngBytes();
    writeFileEnsureDir(
      outDir,
      `src/main/resources/assets/yukicompanion/textures/block/wardrobe_${face}.png`,
      texPng
    );
  }

  // All 8 HD 64x64 anime facial expressions (Yuki + Sarah + Hana + Luna)
  for (const expr of FACE_EXPRESSIONS) {
    const faceCanvas = renderFaceTextureCanvas(expr.id) as unknown as SoftwareCanvas;
    const facePng = faceCanvas.toPngBytes();
    writeFileEnsureDir(
      outDir,
      `src/main/resources/assets/yukicompanion/textures/entity/${expr.fileName}`,
      facePng
    );
    const saraFaceCanvas = renderSoraFaceTextureCanvas(expr.id) as unknown as SoftwareCanvas;
    const saraFacePng = saraFaceCanvas.toPngBytes();
    writeFileEnsureDir(
      outDir,
      `src/main/resources/assets/yukicompanion/textures/entity/sara_${expr.fileName}`,
      saraFacePng
    );
    const hanaFaceCanvas = renderHanaFaceTextureCanvas(expr.id) as unknown as SoftwareCanvas;
    const hanaFacePng = hanaFaceCanvas.toPngBytes();
    writeFileEnsureDir(
      outDir,
      `src/main/resources/assets/yukicompanion/textures/entity/hana_${expr.fileName}`,
      hanaFacePng
    );
    const lunaFaceCanvas = renderLunaFaceTextureCanvas(expr.id) as unknown as SoftwareCanvas;
    const lunaFacePng = lunaFaceCanvas.toPngBytes();
    writeFileEnsureDir(
      outDir,
      `src/main/resources/assets/yukicompanion/textures/entity/luna_${expr.fileName}`,
      lunaFacePng
    );
  }

  console.log('Exported Fabric 1.20.1 mod v1.7.1 to ./fabric-mod/');
  console.log(` - Text/Java/JSON/Gradle files: ${textFiles.length}`);
  console.log(
    ` - yuki_rig.bin: ${stats.byteLength} bytes (${stats.nodeCount} nodes, ${stats.triangleCount} tris, ${stats.hairStrandCount} strands, ${stats.skirtVertexCount} skirt verts)`
  );
  console.log(
    ` - sara_rig.bin: ${saraStats.byteLength} bytes (${saraStats.nodeCount} nodes, ${saraStats.triangleCount} tris, ${saraStats.hairStrandCount} strands, ${saraStats.skirtVertexCount} skirt verts)`
  );
  console.log(
    ` - hana_rig.bin: ${hanaStats.byteLength} bytes (${hanaStats.nodeCount} nodes, ${hanaStats.triangleCount} tris, ${hanaStats.hairStrandCount} strands, ${hanaStats.skirtVertexCount} skirt verts)`
  );
  console.log(
    ` - luna_rig.bin: ${lunaStats.byteLength} bytes (${lunaStats.nodeCount} nodes, ${lunaStats.triangleCount} tris, ${lunaStats.hairStrandCount} strands, ${lunaStats.skirtVertexCount} skirt verts)`
  );
  console.log(` - yuki_white.png: ${whitePng.byteLength} bytes (16x16)`);
  console.log(` - Spawn egg PNGs: 4 files (16x16)`);
  console.log(` - home_hammer.png: ${hammerPng.byteLength} bytes (16x16)`);
  console.log(` - sleep_z.png: ${sleepZPng.byteLength} bytes (16x16)`);
  console.log(` - Wardrobe block PNGs: ${wardrobeFaces.length} files (16x16)`);
  console.log(` - Face expression PNGs: ${FACE_EXPRESSIONS.length * 4} files (Yuki + Sarah + Hana + Luna, 64x64)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
