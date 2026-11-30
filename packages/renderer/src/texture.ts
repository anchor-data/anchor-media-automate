import { contrastRatio } from "./spec";

/**
 * Surface textures (linen, paper, grain) drawn over the page. They are real PNG images (not CSS), so
 * the HTML preview and the PPTX that goes to Canva show exactly the same surface. The PNG is
 * gray+alpha: threads/grain are black (on light pages) or white (on dark pages) with a low alpha, so
 * whatever color sits underneath shows through.
 */

export const TEXTURES = ["none", "linen", "paper", "grain"] as const;
export type TextureKind = (typeof TEXTURES)[number];
export type TextureTone = "dark" | "light";

/** Texture size in px; it is scaled up 3x on the 1080x1350 slide, which gives a visible weave. */
const WIDTH = 360;
const HEIGHT = 450;

/** Light threads on a dark page, dark threads on a light one. */
export function textureToneFor(background: string): TextureTone {
  return contrastRatio(background, "#ffffff") > contrastRatio(background, "#000000") ? "light" : "dark";
}

/** mulberry32 with a fixed seed: the texture is identical on every render. */
function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth low-frequency blotches (bilinear value noise on an 18px grid). */
function blotches(random: () => number): (x: number, y: number) => number {
  const step = 18;
  const cols = Math.ceil(WIDTH / step) + 2;
  const rows = Math.ceil(HEIGHT / step) + 2;
  const grid = Array.from({ length: cols * rows }, () => random());
  const at = (cx: number, cy: number) => grid[cy * cols + cx]!;
  return (x, y) => {
    const gx = x / step;
    const gy = y / step;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
    const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
}

/** Alpha (0-255) of one texel. Kept low: a texture adds feel, it must never hurt legibility. */
function alphaFunction(kind: Exclude<TextureKind, "none">): (x: number, y: number) => number {
  const random = rng(kind.length * 7919 + 17);
  if (kind === "grain") return () => random() * 34;
  if (kind === "paper") {
    const blot = blotches(random);
    return (x, y) => 8 + blot(x, y) * 22 + random() * 14;
  }
  // linen: a plain weave (over-under every 2px) with uneven threads
  return (x, y) => {
    const over = ((x >> 1) + (y >> 1)) % 2 === 0;
    const thread = over ? (y % 2 === 0 ? 26 : 14) : x % 2 === 0 ? 22 : 10;
    return thread + random() * 14;
  };
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The texture as PNG bytes (8-bit gray+alpha, 360x450). */
export async function texturePng(kind: Exclude<TextureKind, "none">, tone: TextureTone): Promise<Uint8Array> {
  const alpha = alphaFunction(kind);
  const gray = tone === "light" ? 255 : 0;
  const raw = new Uint8Array((WIDTH * 2 + 1) * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    const row = y * (WIDTH * 2 + 1);
    raw[row] = 0; // filter: none
    for (let x = 0; x < WIDTH; x++) {
      raw[row + 1 + x * 2] = gray;
      raw[row + 2 + x * 2] = Math.max(0, Math.min(255, Math.round(alpha(x, y))));
    }
  }
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, WIDTH);
  view.setUint32(4, HEIGHT);
  header.set([8, 4, 0, 0, 0], 8); // 8-bit, color type 4 (gray+alpha)
  const parts = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", header), chunk("IDAT", await deflate(raw)), chunk("IEND", new Uint8Array())];
  const png = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    png.set(part, offset);
    offset += part.length;
  }
  return png;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

const cache = new Map<string, Promise<string>>();

/** The texture for a page background as a data URL (generated once per kind and tone), or null for "none". */
export function textureDataUrl(kind: TextureKind, background: string): Promise<string> | null {
  if (kind === "none") return null;
  const tone = textureToneFor(background);
  const key = `${kind}:${tone}`;
  let hit = cache.get(key);
  if (!hit) {
    hit = texturePng(kind, tone).then((bytes) => `data:image/png;base64,${toBase64(bytes)}`);
    cache.set(key, hit);
  }
  return hit;
}
