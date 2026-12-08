// 절차적 텍스처 + 원근 매핑.
// 텍스처는 128을 중립으로 하는 회색 '디테일 맵'이며 overlay로 입혀 밑색의 명암만 바꾼다.
const W = 640, H = 360;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

function rand(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// 이음새 없이 반복되는 값 노이즈
function vnoise(n, cells, r) {
  const g = new Float32Array(cells * cells); for (let i = 0; i < g.length; i++) g[i] = r();
  const o = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    const fy = (y / n) * cells, iy = fy | 0, ty = fy - iy, sy = ty * ty * (3 - 2 * ty), y0 = (iy % cells) * cells, y1 = ((iy + 1) % cells) * cells;
    for (let x = 0; x < n; x++) {
      const fx = (x / n) * cells, ix = fx | 0, tx = fx - ix, sx = tx * tx * (3 - 2 * tx), x0 = ix % cells, x1 = (ix + 1) % cells;
      const a = g[y0 + x0] + (g[y0 + x1] - g[y0 + x0]) * sx, b = g[y1 + x0] + (g[y1 + x1] - g[y1 + x0]) * sx;
      o[y * n + x] = a + (b - a) * sy;
    }
  }
  return o;
}
function fbm(n, base, oct, r) {
  const o = new Float32Array(n * n); let amp = 1, tot = 0;
  for (let k = 0; k < oct; k++) { const v = vnoise(n, base << k, r); for (let i = 0; i < o.length; i++) o[i] += v[i] * amp; tot += amp; amp *= 0.5; }
  for (let i = 0; i < o.length; i++) o[i] /= tot;
  return o;
}
function paint(n, f) {
  const c = mk(n, n), x = c.getContext('2d'), im = x.createImageData(n, n), d = im.data;
  for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) {
    const i = y * n + xx, v = Math.max(0, Math.min(255, f(xx, y, i)));
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c;
}
function cracks(n, r, count, steps) {
  const m = new Float32Array(n * n);
  for (let k = 0; k < count; k++) {
    let x = r() * n, y = r() * n, a = r() * 6.28;
    for (let s = 0; s < steps; s++) { x += Math.cos(a); y += Math.sin(a); a += (r() - 0.5) * 0.7; m[((((y | 0) % n) + n) % n) * n + ((((x | 0) % n) + n) % n)] = 1; }
  }
  return m;
}

const GEN = {
  plaster() {
    const n = 256, r = rand(11), lo = fbm(n, 3, 5, r), hi = vnoise(n, 96, r), drip = new Float32Array(n);
    for (let k = 0; k < 18; k++) { const x = (r() * n) | 0, len = 0.15 + r() * 0.6; for (let w = -2; w <= 2; w++) { const i = (x + w + n) % n; drip[i] = Math.max(drip[i], len * (1 - Math.abs(w) * 0.3)); } }
    return paint(n, (x, y, i) => { const v = y / n, d = drip[x] && v < drip[x] ? 26 * (1 - v / drip[x]) : 0; return 132 + (lo[i] - 0.5) * 34 + (hi[i] - 0.5) * 14 - d * 0.7; });
  },
  concrete() {
    const n = 256, r = rand(7), lo = fbm(n, 3, 5, r), st = fbm(n, 4, 4, r), hi = vnoise(n, 128, r), cr = cracks(n, r, 6, 140);
    return paint(n, (x, y, i) => 128 + (lo[i] - 0.5) * 55 + (hi[i] - 0.5) * 26 + (r() - 0.5) * 14 - (st[i] > 0.62 ? (st[i] - 0.62) * 200 : 0) - cr[i] * 26);
  },
  tile() {
    const n = 256, r = rand(3), dirt = fbm(n, 4, 4, r), hi = vnoise(n, 128, r), off = Array.from({ length: 16 }, () => r() - 0.5);
    return paint(n, (x, y, i) => {
      const tx = x % 64, ty = y % 64;
      if (tx < 2 || ty < 2) return 70 + (dirt[i] - 0.5) * 30;
      const bevel = tx < 4 || ty < 4 ? 14 : tx > 61 || ty > 61 ? -12 : 0;
      return 132 + off[((y >> 6) << 2) + (x >> 6)] * 20 + (dirt[i] - 0.5) * 46 + (hi[i] - 0.5) * 10 + bevel;
    });
  },
  lino() {
    const n = 256, r = rand(9), dirt = fbm(n, 3, 5, r), cr = cracks(n, r, 26, 14);
    return paint(n, (x, y, i) => {
      const tx = x % 128, ty = y % 128, chk = ((x >> 7) + (y >> 7)) % 2 ? 7 : -7;
      if (tx < 1 || ty < 1) return 92;
      return 130 + chk + (dirt[i] - 0.5) * 50 + (r() - 0.5) * 8 - cr[i] * 26;
    });
  },
  carpet() {
    const n = 256, r = rand(5), lo = fbm(n, 4, 3, r), mid = vnoise(n, 64, r);
    return paint(n, (x, y, i) => 128 + (r() - 0.5) * 40 + (lo[i] - 0.5) * 20 + (mid[i] - 0.5) * 14 + ((x + y) % 6 < 2 ? 5 : 0));
  },
  panel() {
    const n = 256, r = rand(13), st = fbm(n, 3, 4, r), hi = vnoise(n, 128, r);
    return paint(n, (x, y, i) => {
      const tx = x % 128, ty = y % 128;
      if (tx < 4 || ty < 4) return 178;
      const dot = tx % 7 === 3 && ty % 7 === 3 ? -22 : 0, stain = st[i] > 0.64 ? -(st[i] - 0.64) * 380 : 0;
      return 136 + dot + stain + (hi[i] - 0.5) * 14;
    });
  },
  wood() {
    const n = 256, r = rand(21), lo = fbm(n, 2, 3, r), hi = vnoise(n, 64, r);
    return paint(n, (x, y, i) => { const g = Math.sin((y / n) * 6.28 * 9 + lo[i] * 9) * 0.5 + 0.5; return 120 + g * 26 + (hi[i] - 0.5) * 20 + (r() - 0.5) * 8; });
  },
  metal() {
    const n = 256, r = rand(23), lo = fbm(n, 3, 4, r), st = fbm(n, 5, 3, r);
    const row = Array.from({ length: n }, () => (r() - 0.5) * 18);
    return paint(n, (x, y, i) => 132 + row[y] + (lo[i] - 0.5) * 40 - (st[i] > 0.66 ? (st[i] - 0.66) * 260 : 0));
  },
  fabric() {
    const n = 128, r = rand(29), lo = fbm(n, 3, 3, r);
    return paint(n, (x, y, i) => 128 + ((x + y) % 4 < 2 ? 10 : -10) * ((x - y + n) % 4 < 2 ? 1 : -1) + (lo[i] - 0.5) * 40 + (r() - 0.5) * 16);
  },
  // 렌즈 얼룩과 노출 불균일: 화면 전체에 얇게
  grime() {
    const n = 256, r = rand(17), lo = fbm(n, 2, 4, r), sp = fbm(n, 16, 2, r);
    return paint(n, (x, y, i) => 128 + (lo[i] - 0.5) * 46 + (sp[i] > 0.8 ? -(sp[i] - 0.8) * 90 : 0));
  },
};

const cache = {};
export const tex = (name) => (cache[name] ||= GEN[name]());
function tiled(name, rx, ry) {
  const k = `${name}:${rx}x${ry}`;
  if (cache[k]) return cache[k];
  const t = tex(name), c = mk(t.width * rx, t.height * ry), x = c.getContext('2d');
  for (let i = 0; i < rx; i++) for (let j = 0; j < ry; j++) x.drawImage(t, i * t.width, j * t.height);
  return (cache[k] = c);
}
const frac = (v) => v - Math.floor(v);

// 바닥(또는 천장)을 행 단위로 원근 매핑. rep: 앞쪽 가로 반복 수
export function mapFloor(c, b, name, { rep = 5, alpha = 1, ceil = false, depth } = {}) {
  const y2 = b.y + b.h, s1 = b.h / H, zmax = 1 / s1, d = depth ?? (zmax - 1) * rep * 0.55;
  const t0 = tiled(name, rep, 1), th = t0.height;
  c.save(); c.globalAlpha = alpha; c.globalCompositeOperation = 'overlay';
  const yA = ceil ? 0 : Math.floor(y2), yB = ceil ? Math.ceil(b.y) : H;
  for (let y = yA; y < yB; y++) {
    const t = ceil ? (y + 0.5) / b.y : (y + 0.5 - H) / (y2 - H);
    if (t < 0 || t > 1) continue;
    const z = 1 / (1 + (s1 - 1) * t), v = ((z - 1) / (zmax - 1 || 1)) * d;
    const xl = b.x * t, xr = W + (b.x + b.w - W) * t;
    c.drawImage(t0, 0, Math.floor(frac(ceil ? -v : v) * th), t0.width, 1, xl, y, xr - xl, 1);
  }
  c.restore();
}
// 옆벽을 열 단위로 원근 매핑
export function mapSide(c, b, side, name, { rep = 5, vrep = 1, alpha = 1, depth } = {}) {
  const y2 = b.y + b.h, s1 = b.h / H, zmax = 1 / s1, d = depth ?? (zmax - 1) * rep * 0.55;
  const tt = tiled(name, 1, vrep), tw = tt.width;
  c.save(); c.globalAlpha = alpha; c.globalCompositeOperation = 'overlay';
  const L = side === 'L', xa = L ? 0 : Math.floor(b.x + b.w), xb = L ? Math.ceil(b.x) : W;
  for (let x = xa; x < xb; x++) {
    const t = L ? (x + 0.5) / b.x : (W - x - 0.5) / (W - b.x - b.w);
    if (t < 0 || t > 1) continue;
    const z = 1 / (1 + (s1 - 1) * t), u = ((z - 1) / (zmax - 1 || 1)) * d;
    const top = b.y * t, bot = H + (y2 - H) * t;
    c.drawImage(tt, Math.floor(frac(L ? u : -u) * tw), 0, 1, tt.height, x, top, 1, bot - top);
  }
  c.restore();
}
// 안쪽 벽: 깊이에 맞는 크기로 타일링
export function mapBack(c, b, name, { size = 128, alpha = 1 } = {}) {
  const t = tex(name), s = size * (b.h / H) * (W / 320);
  c.save(); c.globalAlpha = alpha; c.globalCompositeOperation = 'overlay';
  c.beginPath(); c.rect(b.x, b.y, b.w, b.h); c.clip();
  for (let x = b.x; x < b.x + b.w; x += s) for (let y = b.y; y < b.y + b.h; y += s) c.drawImage(t, x, y, s + 0.5, s + 0.5);
  c.restore();
}
export function mapRect(c, x, y, w, h, name, { size = 64, alpha = 1 } = {}) {
  const t = tex(name);
  c.save(); c.globalAlpha = alpha; c.globalCompositeOperation = 'overlay';
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (let i = x; i < x + w; i += size) for (let j = y; j < y + h; j += size) c.drawImage(t, i, j, size + 0.5, size + 0.5);
  c.restore();
}
