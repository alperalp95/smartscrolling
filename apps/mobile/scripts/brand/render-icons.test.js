const { renderMark, encodePng, layout, renderVariants } = require('./render-icons');
const mark = require('../../src/theme/brand-mark.json');

const SIZE = 128;

function px(rgba, size, x, y) {
  const i = (Math.floor(y) * size + Math.floor(x)) * 4;
  return { r: rgba[i], g: rgba[i + 1], b: rgba[i + 2], a: rgba[i + 3] };
}

function unitPx(size, fraction, ux, uy) {
  const { scale, ox, oy } = layout(size, fraction);
  return [ox + ux * scale, oy + uy * scale];
}

describe('brand icon renderer', () => {
  test('renderMark returns RGBA buffer of size*size*4', () => {
    const rgba = renderMark(SIZE, { fraction: 0.72, background: [0, 0, 0] });
    expect(rgba.length).toBe(SIZE * SIZE * 4);
  });

  test('encodePng starts with PNG signature and has correct IHDR dimensions', () => {
    const rgba = new Uint8Array(6 * 4 * 4);
    const png = encodePng(6, 4, rgba);
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(png.subarray(12, 16).toString('latin1')).toBe('IHDR');
    expect(png.readUInt32BE(16)).toBe(6);
    expect(png.readUInt32BE(20)).toBe(4);
  });

  test('variants have the requested sizes', () => {
    const v = renderVariants(64);
    expect(v.icon.size).toBe(64);
    expect(v.foreground.size).toBe(64);
    expect(v.background.size).toBe(64);
    expect(v.monochrome.size).toBe(64);
    expect(v.splash.size).toBe(64);
    expect(v.favicon.size).toBe(48);
    expect(v.favicon.rgba.length).toBe(48 * 48 * 4);
  });

  test('icon corner pixel is opaque black', () => {
    const rgba = renderMark(SIZE, { fraction: 0.72, background: [0, 0, 0] });
    expect(px(rgba, SIZE, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 255 });
  });

  test('foreground corner alpha is 0', () => {
    const rgba = renderMark(SIZE, { fraction: 0.46 });
    expect(px(rgba, SIZE, 0, 0).a).toBe(0);
  });

  test('front card interior is opaque, in gradient range and not white', () => {
    const rgba = renderMark(SIZE, { fraction: 0.72, background: [0, 0, 0] });
    const [x, y] = unitPx(SIZE, 0.72, 24, 80);
    const p = px(rgba, SIZE, x, y);
    expect(p.a).toBe(255);
    expect(p.r >= 0x80 || p.b >= 0x80).toBe(true);
    expect(p.r === 255 && p.g === 255 && p.b === 255).toBe(false);
  });

  test('chevron point is white', () => {
    const rgba = renderMark(SIZE, { fraction: 0.72, background: [0, 0, 0] });
    const [x, y] = unitPx(SIZE, 0.72, 43, 57);
    expect(px(rgba, SIZE, x, y)).toEqual({ r: 255, g: 255, b: 255, a: 255 });
  });

  test('mark bounds are centered and long side matches fraction', () => {
    const { scale, ox, oy } = layout(1000, 0.72);
    expect(mark.bounds.h * scale).toBeCloseTo(720, 5);
    expect(ox + (mark.bounds.x + mark.bounds.w / 2) * scale).toBeCloseTo(500, 5);
    expect(oy + (mark.bounds.y + mark.bounds.h / 2) * scale).toBeCloseTo(500, 5);
  });

  test('monochrome: chevron is a transparent hole and no dark visible pixels', () => {
    const rgba = renderMark(SIZE, { fraction: 0.46, mono: true });
    const [x, y] = unitPx(SIZE, 0.46, 37, 59);
    expect(px(rgba, SIZE, x, y).a).toBe(0);
    let bad = 0;
    let visible = 0;
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i + 3] > 0) {
        visible++;
        if (rgba[i] < 250 || rgba[i + 1] < 250 || rgba[i + 2] < 250) bad++;
      }
    }
    expect(visible).toBeGreaterThan(0);
    expect(bad).toBe(0);
  });
});
