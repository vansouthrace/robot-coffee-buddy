// Tiny Robot Coffee Buddy — entry for the Tiny Robot Coffee Buddy Art Jam.
// A pure-TypeScript procedural illustration: a cute little robot holding a
// cup of coffee, drawn shape by shape into a pixel buffer (2x supersampled
// for smooth edges), then encoded as a square 1024x1024 PNG with node:zlib.
// No assets, no network, fully deterministic — the program itself paints it.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 1024; // final PNG size
const SS = 2; // supersample factor for anti-aliasing
const SW = W * SS;

type RGB = [number, number, number];

// Warm cozy palette.
const CREAM_TOP: RGB = [255, 238, 214];
const CREAM_BOT: RGB = [255, 214, 178];
const GLOW: RGB = [255, 250, 235];
const TEAL: RGB = [63, 191, 178];
const TEAL_DARK: RGB = [38, 148, 138];
const TEAL_LIGHT: RGB = [127, 227, 216];
const ORANGE: RGB = [255, 166, 77];
const ORANGE_DARK: RGB = [230, 126, 34];
const DARK: RGB = [51, 51, 64];
const WHITE: RGB = [255, 255, 255];
const COFFEE: RGB = [111, 66, 38];
const BLUSH: RGB = [255, 150, 150];

const buf = new Uint8Array(SW * SW * 4);

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

// Paint one supersampled pixel, alpha-blending over what is already there.
function dot(x: number, y: number, c: RGB, a: number): void {
  if (x < 0 || y < 0 || x >= SW || y >= SW || a <= 0) return;
  const i = (y * SW + x) * 4;
  const inv = 1 - a;
  buf[i] = Math.round(c[0] * a + buf[i]! * inv);
  buf[i + 1] = Math.round(c[1] * a + buf[i + 1]! * inv);
  buf[i + 2] = Math.round(c[2] * a + buf[i + 2]! * inv);
  buf[i + 3] = 255;
}

// Soft-edged coverage from a signed distance (0 at the edge, negative inside).
function edgeAlpha(d: number): number {
  return clamp(0.75 - d, 0, 1);
}

function fillCircle(cx: number, cy: number, r: number, c: RGB, a = 1): void {
  const s = SS;
  const x0 = Math.max(0, Math.floor((cx - r) * s));
  const x1 = Math.min(SW - 1, Math.ceil((cx + r) * s));
  const y0 = Math.max(0, Math.floor((cy - r) * s));
  const y1 = Math.min(SW - 1, Math.ceil((cy + r) * s));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5) / s - cx;
      const dy = (y + 0.5) / s - cy;
      const d = Math.sqrt(dx * dx + dy * dy) - r;
      const al = edgeAlpha(d) * a;
      if (al > 0) dot(x, y, c, al);
    }
  }
}

function fillEllipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1): void {
  const s = SS;
  const x0 = Math.max(0, Math.floor((cx - rx) * s));
  const x1 = Math.min(SW - 1, Math.ceil((cx + rx) * s));
  const y0 = Math.max(0, Math.floor((cy - ry) * s));
  const y1 = Math.min(SW - 1, Math.ceil((cy + ry) * s));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = ((x + 0.5) / s - cx) / rx;
      const dy = ((y + 0.5) / s - cy) / ry;
      const d = (Math.sqrt(dx * dx + dy * dy) - 1) * Math.min(rx, ry);
      const al = edgeAlpha(d) * a;
      if (al > 0) dot(x, y, c, al);
    }
  }
}

// Rounded rectangle via its signed distance function.
function fillRoundRect(x: number, y: number, w: number, h: number, r: number, c: RGB, a = 1): void {
  const s = SS;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const hx = w / 2 - r;
  const hy = h / 2 - r;
  const x0 = Math.max(0, Math.floor(x * s));
  const x1 = Math.min(SW - 1, Math.ceil((x + w) * s));
  const y0 = Math.max(0, Math.floor(y * s));
  const y1 = Math.min(SW - 1, Math.ceil((y + h) * s));
  for (let py = y0; py <= y1; py++) {
    for (let px = x0; px <= x1; px++) {
      const qx = Math.abs((px + 0.5) / s - cx) - hx;
      const qy = Math.abs((py + 0.5) / s - cy) - hy;
      const ox = Math.max(qx, 0);
      const oy = Math.max(qy, 0);
      const d = Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(qx, qy), 0) - r;
      const al = edgeAlpha(d) * a;
      if (al > 0) dot(px, py, c, al);
    }
  }
}

// Thick line with round caps, from (x1,y1) to (x2,y2).
function stroke(x1: number, y1: number, x2: number, y2: number, w: number, c: RGB, a = 1): void {
  const s = SS;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  const r = w / 2;
  const x0 = Math.max(0, Math.floor((Math.min(x1, x2) - r) * s));
  const x1p = Math.min(SW - 1, Math.ceil((Math.max(x1, x2) + r) * s));
  const y0 = Math.max(0, Math.floor((Math.min(y1, y2) - r) * s));
  const y1p = Math.min(SW - 1, Math.ceil((Math.max(y1, y2) + r) * s));
  for (let y = y0; y <= y1p; y++) {
    for (let x = x0; x <= x1p; x++) {
      const px = (x + 0.5) / s;
      const py = (y + 0.5) / s;
      let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
      t = clamp(t, 0, 1);
      const ddx = px - (x1 + t * dx);
      const ddy = py - (y1 + t * dy);
      const d = Math.sqrt(ddx * ddx + ddy * ddy) - r;
      const al = edgeAlpha(d) * a;
      if (al > 0) dot(x, y, c, al);
    }
  }
}

// --- background: warm vertical gradient with a soft glow behind the robot ---
for (let y = 0; y < SW; y++) {
  const t = y / SW;
  const r = CREAM_TOP[0] + (CREAM_BOT[0] - CREAM_TOP[0]) * t;
  const g = CREAM_TOP[1] + (CREAM_BOT[1] - CREAM_TOP[1]) * t;
  const b = CREAM_TOP[2] + (CREAM_BOT[2] - CREAM_TOP[2]) * t;
  for (let x = 0; x < SW; x++) {
    const i = (y * SW + x) * 4;
    buf[i] = Math.round(r);
    buf[i + 1] = Math.round(g);
    buf[i + 2] = Math.round(b);
    buf[i + 3] = 255;
  }
}
// Glow: lighten a big soft disc behind the robot's head and body.
{
  const s = SS;
  const cx = 512;
  const cy = 540;
  const R = 420;
  for (let y = Math.floor((cy - R) * s); y <= Math.ceil((cy + R) * s); y++) {
    if (y < 0 || y >= SW) continue;
    for (let x = Math.floor((cx - R) * s); x <= Math.ceil((cx + R) * s); x++) {
      if (x < 0 || x >= SW) continue;
      const dx = (x + 0.5) / s - cx;
      const dy = (y + 0.5) / s - cy;
      const d = Math.sqrt(dx * dx + dy * dy) / R;
      if (d < 1) {
        const a = (1 - d) * (1 - d) * 0.55;
        dot(x, y, GLOW, a);
      }
    }
  }
}

// --- ground shadow ---
fillEllipse(512, 872, 265, 42, [120, 70, 40], 0.16);

// --- robot: feet, body, head ---
fillEllipse(438, 812, 48, 22, TEAL_DARK);
fillEllipse(586, 812, 48, 22, TEAL_DARK);
// Body: rounded rectangle, with a lighter belly panel.
fillRoundRect(372, 470, 280, 340, 92, TEAL);
fillRoundRect(412, 560, 200, 210, 70, TEAL_LIGHT, 0.55);
// Antenna + glowing tip.
stroke(512, 306, 512, 238, 14, TEAL_DARK);
fillCircle(512, 224, 26, ORANGE);
fillCircle(503, 215, 9, [255, 220, 160]);
// Head: big rounded dome.
fillRoundRect(392, 296, 240, 230, 86, TEAL);
// Side bolts (ears).
fillCircle(392, 408, 26, ORANGE_DARK);
fillCircle(392, 408, 14, ORANGE);
fillCircle(632, 408, 26, ORANGE_DARK);
fillCircle(632, 408, 14, ORANGE);

// --- face: big glossy eyes, smile, blush ---
fillEllipse(458, 412, 34, 46, WHITE);
fillEllipse(566, 412, 34, 46, WHITE);
fillCircle(462, 418, 19, DARK);
fillCircle(562, 418, 19, DARK);
fillCircle(469, 409, 7, WHITE);
fillCircle(569, 409, 7, WHITE);
// Smile: a gentle quadratic curve, stroked as small dots.
for (let i = 0; i <= 24; i++) {
  const t = i / 24;
  const x = (1 - t) * (1 - t) * 472 + 2 * (1 - t) * t * 512 + t * t * 552;
  const y = (1 - t) * (1 - t) * 474 + 2 * (1 - t) * t * 512 + t * t * 474;
  fillCircle(x, y, 7, DARK);
}
fillEllipse(428, 478, 24, 13, [255, 130, 130], 0.8);
fillEllipse(596, 478, 24, 13, [255, 130, 130], 0.8);

// --- arms: left arm waves, right arm holds the coffee cup ---
stroke(392, 590, 322, 648, 30, TEAL);
fillCircle(318, 652, 22, TEAL_DARK);
stroke(632, 590, 690, 622, 30, TEAL);

// --- coffee cup in the right hand (a little bigger, so it reads at icon size) ---
fillRoundRect(664, 592, 142, 134, 28, WHITE);
fillEllipse(735, 603, 60, 15, COFFEE);
fillCircle(812, 660, 32, WHITE);
fillCircle(812, 660, 17, CREAM_BOT);
fillCircle(698, 634, 16, TEAL_DARK); // little hand gripping the cup
// Steam: two lazy wavy columns above the cup.
for (let i = 0; i <= 30; i++) {
  const t = i / 30;
  const x1 = 712 + Math.sin(t * Math.PI * 2.2) * 11;
  const y1 = 592 - t * 74;
  fillCircle(x1, y1, 9, [150, 120, 100], 0.32);
  const x2 = 758 + Math.sin(t * Math.PI * 2.2 + 1.4) * 11;
  const y2 = 592 - t * 74;
  fillCircle(x2, y2, 9, [150, 120, 100], 0.32);
}

// --- cozy details: a coffee-bean badge on the belly, sparkles, beans on the ground ---
fillCircle(512, 668, 36, [255, 244, 224]);
fillEllipse(512, 668, 15, 21, COFFEE);
stroke(512, 650, 512, 686, 5, [214, 164, 120]);
// Four-point sparkles: two crossed strokes each, warm yellow.
const SPARKS: Array<[number, number, number]> = [
  [246, 296, 26],
  [792, 322, 30],
  [836, 776, 24],
  [196, 752, 22],
  [852, 520, 18],
];
for (const [sx, sy, sr] of SPARKS) {
  stroke(sx - sr, sy, sx + sr, sy, 7, [255, 196, 66]);
  stroke(sx, sy - sr, sx, sy + sr, 7, [255, 196, 66]);
  fillCircle(sx, sy, 6, [255, 214, 120]);
}
// Coffee beans resting on the ground.
for (const [bx, by] of [[296, 884], [726, 892]] as Array<[number, number]>) {
  fillEllipse(bx, by, 22, 15, COFFEE);
  stroke(bx - 12, by, bx + 12, by, 5, [214, 164, 120]);
}

// --- downsample 2x2 -> 1024x1024, then encode a PNG ---
const rgb = new Uint8Array(W * W * 3);
for (let y = 0; y < W; y++) {
  for (let x = 0; x < W; x++) {
    let r = 0;
    let g = 0;
    let b = 0;
    for (let dy = 0; dy < SS; dy++) {
      for (let dx = 0; dx < SS; dx++) {
        const i = ((y * SS + dy) * SW + (x * SS + dx)) * 4;
        r += buf[i]!;
        g += buf[i + 1]!;
        b += buf[i + 2]!;
      }
    }
    const o = (y * W + x) * 3;
    const n = SS * SS;
    rgb[o] = Math.round(r / n);
    rgb[o + 1] = Math.round(g / n);
    rgb[o + 2] = Math.round(b / n);
  }
}

const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}
function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC_TABLE[(c ^ data[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcData = new Uint8Array(4 + data.length);
  crcData.set(out.subarray(4, 8 + data.length));
  dv.setUint32(8 + data.length, crc32(crcData));
  return out;
}
function u32be(v: number): Uint8Array {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, v);
  return b;
}

const raw = new Uint8Array(W * (1 + W * 3));
for (let y = 0; y < W; y++) {
  raw[y * (1 + W * 3)] = 0; // filter: none
  raw.set(rgb.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
}
const ihdr = new Uint8Array(13);
{
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, W);
  dv.setUint32(4, W);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
}
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from(chunk("IHDR", ihdr)),
  Buffer.from(chunk("IDAT", deflateSync(raw, { level: 9 }))),
  Buffer.from(chunk("IEND", new Uint8Array(0))),
]);

mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.png", png);
console.log(`Wrote /output/entry.png (${png.length} bytes, ${W}x${W})`);
