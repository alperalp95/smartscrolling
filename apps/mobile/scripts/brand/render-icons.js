// smartscroll işareti -> RGBA / PNG üretici. Bağımlılık yok; geometri brand-mark.json'dan.
const zlib = require('node:zlib');
const mark = require('../../src/theme/brand-mark.json');

const SS = 4; // 4x4 örnekleme

function hex(c) {
  const n = Number.parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const STOPS = mark.gradient.map(hex);

function gradientAt(t) {
  const u = Math.min(1, Math.max(0, t)) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(u));
  const f = u - i;
  return STOPS[i].map((v, k) => v + (STOPS[i + 1][k] - v) * f);
}

/** Çizim alanını tuvale yerleştirir: bounds uzun kenarı tuvalin `fraction`'ı, ortalı. */
function layout(size, fraction) {
  const b = mark.bounds;
  const scale = (fraction * size) / Math.max(b.w, b.h);
  return {
    scale,
    ox: size / 2 - (b.x + b.w / 2) * scale,
    oy: size / 2 - (b.y + b.h / 2) * scale,
  };
}

function inRoundRect(px, py, c) {
  const cx = Math.min(Math.max(px, c.x + c.r), c.x + c.w - c.r);
  const cy = Math.min(Math.max(py, c.y + c.r), c.y + c.h - c.r);
  const inBox = px >= c.x && px <= c.x + c.w && py >= c.y && py <= c.y + c.h;
  return inBox && (px - cx) ** 2 + (py - cy) ** 2 <= c.r * c.r;
}

function distToSegment(px, py, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.min(1, Math.max(0, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}

function inPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Yuvarlak uçlu, köşeleri sivri (miter) kırık çizgi için maske fonksiyonu. */
function makeStrokeTest(points, width) {
  const hw = width / 2;
  const wedges = [];
  for (let i = 1; i < points.length - 1; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const d1 = [p1[0] - p0[0], p1[1] - p0[1]];
    const d2 = [p2[0] - p1[0], p2[1] - p1[1]];
    const l1 = Math.hypot(d1[0], d1[1]);
    const l2 = Math.hypot(d2[0], d2[1]);
    const u1 = [d1[0] / l1, d1[1] / l1];
    const u2 = [d2[0] / l2, d2[1] / l2];
    const cross = u1[0] * u2[1] - u1[1] * u2[0];
    if (Math.abs(cross) < 1e-6) continue;
    // dış taraf: dönüşün ters yönü
    const side = cross > 0 ? -1 : 1;
    const n1 = [-u1[1] * side * hw, u1[0] * side * hw];
    const n2 = [-u2[1] * side * hw, u2[0] * side * hw];
    const m = [n1[0] + n2[0], n1[1] + n2[1]];
    const mm = m[0] * m[0] + m[1] * m[1];
    const k = (2 * hw * hw) / mm; // miter ucu = k * (n1+n2)
    wedges.push([
      p1,
      [p1[0] + n1[0], p1[1] + n1[1]],
      [p1[0] + m[0] * k, p1[1] + m[1] * k],
      [p1[0] + n2[0], p1[1] + n2[1]],
    ]);
  }
  return (px, py) => {
    for (let i = 0; i < points.length - 1; i++) {
      if (distToSegment(px, py, points[i], points[i + 1]) <= hw) return true;
    }
    return wedges.some((w) => inPolygon(px, py, w));
  };
}

const strokeTest = makeStrokeTest(mark.chevron.points, mark.chevron.strokeWidth);

/**
 * Tek bir çizim-alanı noktasının premultiplied renk katkısı [r,g,b,a] (0..1 alfa, r/g/b alfa ile çarpılmış 0..255).
 */
function samplePoint(ux, uy, mono, bg, chevColor) {
  let r = bg ? bg[0] : 0;
  let g = bg ? bg[1] : 0;
  let b = bg ? bg[2] : 0;
  let a = bg ? 1 : 0;
  r *= a;
  g *= a;
  b *= a;
  for (const c of mark.cards) {
    if (!inRoundRect(ux, uy, c)) continue;
    const t = (ux - c.x + (uy - c.y)) / (c.w + c.h);
    const col = mono ? [255, 255, 255] : gradientAt(t);
    const ca = c.opacity;
    r = col[0] * ca + r * (1 - ca);
    g = col[1] * ca + g * (1 - ca);
    b = col[2] * ca + b * (1 - ca);
    a = ca + a * (1 - ca);
  }
  if (strokeTest(ux, uy)) {
    if (mono) return [0, 0, 0, 0]; // ok: delik
    return [chevColor[0], chevColor[1], chevColor[2], 1];
  }
  return [r, g, b, a];
}

/**
 * @param {number} size kare tuval kenarı (px)
 * @param {{fraction?: number, background?: number[]|null, mono?: boolean}} [options]
 * @returns {Uint8Array} RGBA (premultiplied değil)
 */
function renderMark(size, options = {}) {
  const { fraction = 0.72, background = null, mono = false } = options;
  const { scale, ox, oy } = layout(size, fraction);
  const chevColor = hex(mark.chevron.color);
  const out = new Uint8Array(size * size * 4);
  const n = SS * SS;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const ux = (x + (sx + 0.5) / SS - ox) / scale;
          const uy = (y + (sy + 0.5) / SS - oy) / scale;
          const s = samplePoint(ux, uy, mono, background, chevColor);
          r += s[0];
          g += s[1];
          b += s[2];
          a += s[3];
        }
      }
      const i = (y * size + x) * 4;
      if (a > 0) {
        out[i] = Math.min(255, Math.round(r / a));
        out[i + 1] = Math.min(255, Math.round(g / a));
        out[i + 2] = Math.min(255, Math.round(b / a));
        out[i + 3] = Math.round((a / n) * 255);
      }
    }
  }
  return out;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** @returns {Buffer} PNG (8-bit RGBA) */
function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit derinliği
  ihdr[9] = 6; // RGBA
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Kartın tüm çıktıları: { icon, foreground, background, monochrome, splash, favicon } -> { size, rgba } */
function renderVariants(mainSize = 1024) {
  const black = [0, 0, 0];
  const solid = new Uint8Array(mainSize * mainSize * 4);
  for (let i = 0; i < solid.length; i += 4) solid[i + 3] = 255;
  return {
    icon: { size: mainSize, rgba: renderMark(mainSize, { fraction: 0.72, background: black }) },
    foreground: { size: mainSize, rgba: renderMark(mainSize, { fraction: 0.46 }) },
    background: { size: mainSize, rgba: solid },
    monochrome: { size: mainSize, rgba: renderMark(mainSize, { fraction: 0.46, mono: true }) },
    splash: { size: mainSize, rgba: renderMark(mainSize, { fraction: 0.8 }) },
    favicon: { size: 48, rgba: renderMark(48, { fraction: 0.72, background: black }) },
  };
}

module.exports = { renderMark, encodePng, layout, renderVariants };
