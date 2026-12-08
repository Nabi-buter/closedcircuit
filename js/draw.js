// 그리기 기본 도구와 공용 소품. 모든 장면은 640x360 좌표계에서 그린다.
export const W = 640, H = 360;
const TAU = Math.PI * 2;

export function poly(c, p, f) {
  c.beginPath(); c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath(); if (f) { c.fillStyle = f; c.fill(); }
}
export const rect = (c, x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
export const ell = (c, x, y, rx, ry, f, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = f; c.fill(); };
export function ln(c, x0, y0, x1, y1, s, w = 1) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = s; c.lineWidth = w; c.stroke(); }
export function lg(c, x0, y0, x1, y1, ...cs) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  cs.forEach((col, i) => g.addColorStop(i / (cs.length - 1), col)); return g;
}
export const shadow = (c, x, y, rx, ry, a = 0.4) => ell(c, x, y, rx, ry, `rgba(0,0,0,${a})`);
export const quad = (c, a, b, d, e, f) => poly(c, [a[0], a[1], b[0], b[1], d[0], d[1], e[0], e[1]], f);

// 상자형 방: b = 안쪽 벽 사각형
export function shell(c, b, p) {
  const x2 = b.x + b.w, y2 = b.y + b.h;
  poly(c, [0, 0, W, 0, x2, b.y, b.x, b.y], lg(c, 0, 0, 0, b.y, p.ceil[0], p.ceil[1]));
  poly(c, [0, 0, b.x, b.y, b.x, y2, 0, H], lg(c, 0, 0, b.x, 0, p.side[0], p.side[1]));
  poly(c, [W, 0, x2, b.y, x2, y2, W, H], lg(c, W, 0, x2, 0, p.side[0], p.side[1]));
  poly(c, [0, H, W, H, x2, y2, b.x, y2], lg(c, 0, H, 0, y2, p.floor[0], p.floor[1]));
  rect(c, b.x, b.y, b.w, b.h, lg(c, 0, b.y, 0, y2, p.wall[0], p.wall[1]));
  c.save(); c.globalAlpha = 0.35;
  ln(c, 0, 0, b.x, b.y, '#000'); ln(c, W, 0, x2, b.y, '#000');
  ln(c, 0, H, b.x, y2, '#000'); ln(c, W, H, x2, y2, '#000');
  c.strokeStyle = '#000'; c.strokeRect(b.x, b.y, b.w, b.h);
  c.restore();
}
// 옆벽 위의 점: side L/R, t 깊이(0 앞~1 안쪽), v 높이(0 바닥~1 천장)
export function wp(b, side, t, v) {
  const top = b.y * t, bot = H + (b.y + b.h - H) * t;
  const x = side === 'L' ? b.x * t : W + (b.x + b.w - W) * t;
  return [x, bot + (top - bot) * v];
}
// 바닥 위의 점: u 좌우(0~1), t 깊이
export function fp(b, u, t) {
  const y = H + (b.y + b.h - H) * t, xl = b.x * t, xr = W + (b.x + b.w - W) * t;
  return [xl + (xr - xl) * u, y];
}
export const depthScale = (b, t) => 1 + (b.h / H - 1) * t;
export const wquad = (c, b, s, t1, t2, v1, v2, f) => quad(c, wp(b, s, t1, v1), wp(b, s, t2, v1), wp(b, s, t2, v2), wp(b, s, t1, v2), f);

export function floorGrid(c, b, nu, nt, col, a = 0.22) {
  c.save(); c.globalAlpha = a;
  for (let i = 0; i <= nu; i++) { const p = fp(b, i / nu, 0), q = fp(b, i / nu, 1); ln(c, p[0], p[1], q[0], q[1], col); }
  for (let k = 1; k < nt; k++) { const t = Math.pow(k / nt, 0.6), p = fp(b, 0, t), q = fp(b, 1, t); ln(c, p[0], p[1], q[0], q[1], col); }
  c.restore();
}
export function ceilLamp(c, x, y, w, h) {
  rect(c, x - w / 2 - 2, y - 2, w + 4, h + 4, '#2b2c28');
  rect(c, x - w / 2, y, w, h, '#f1efe2');
}

// ── 인물 / 마네킹 ──
export function figure(c, x, y, s, o = {}) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 0, 24, 5, 0.55);
  const sw = Math.sin((o.t || 0) * 0.6) * 1.2, ink = o.ink || '#060706';
  c.fillStyle = ink;
  c.beginPath();
  c.moveTo(-10, 0); c.lineTo(-9, -62); c.lineTo(-16, -106); c.quadraticCurveTo(0, -120, 16, -106);
  c.lineTo(9, -62); c.lineTo(10, 0); c.lineTo(3, 0); c.lineTo(0, -48); c.lineTo(-3, 0); c.closePath(); c.fill();
  for (const d of [-1, 1]) { // 무릎까지 내려오는 긴 팔
    c.beginPath(); c.moveTo(16 * d, -105);
    c.quadraticCurveTo(25 * d, -70, (22 + sw) * d, -26); c.lineTo((17 + sw) * d, -26);
    c.quadraticCurveTo(19 * d, -70, 11 * d, -98); c.closePath(); c.fill();
  }
  rect(c, -3.5, -122, 7, 8, ink);
  c.translate(0, -129); c.rotate(o.tilt ?? 0.14);
  ell(c, 0, 0, 9.5, 12.5, ink);
  if (o.eyes) { ell(c, -3.6, -1, 1.5, 1.1, 'rgba(225,225,214,.9)'); ell(c, 3.6, -1, 1.5, 1.1, 'rgba(225,225,214,.9)'); }
  c.restore();
}
export function mannequin(c, x, y, s, tilt = 0, face = false) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 0, 20, 5);
  rect(c, -12, -4, 24, 4, '#2a2a28'); rect(c, -1.5, -46, 3, 44, '#3a3a36');
  const g = lg(c, -16, 0, 16, 0, '#9d978a', '#cfc8b8', '#8a8478');
  poly(c, [-9, -46, 9, -46, 12, -80, 15, -104, 0, -112, -15, -104, -12, -80], g);
  c.translate(0, -122); c.rotate(tilt);
  rect(c, -3, 4, 6, 8, '#b6af9f'); ell(c, 0, -2, 8, 10.5, g);
  if (face) { ell(c, -3, -2, 1.3, 1.6, '#2a2724'); ell(c, 3, -2, 1.3, 1.6, '#2a2724'); }
  c.restore();
}

// ── 공용 소품 ──
export function plant(c, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 0, 22, 5);
  poly(c, [-15, -28, 15, -28, 11, 0, -11, 0], lg(c, -15, 0, 15, 0, '#5a4a3a', '#7a6650', '#4a3c2f'));
  const leaves = [[-14, -52, 8, 22, -0.5], [12, -55, 8, 22, 0.5], [0, -66, 7, 24, 0], [-22, -40, 7, 16, -1], [22, -42, 7, 16, 1], [-6, -46, 6, 18, -0.2], [7, -44, 6, 18, 0.3]];
  for (const [lx, ly, rx, ry, r] of leaves) ell(c, lx, ly, rx, ry, '#3c4a33', r);
  c.restore();
}
export function box(c, x, y, w, h, col = '#8b7556', d = 0.35) {
  const dx = w * d * 0.5, dy = h * d * 0.45;
  shadow(c, x + w / 2, y + 2, w * 0.6, 4, 0.35);
  rect(c, x, y - h, w, h, col);
  poly(c, [x, y - h, x + w, y - h, x + w + dx, y - h - dy, x + dx, y - h - dy], 'rgba(255,255,255,.12)');
  poly(c, [x, y - h, x + w, y - h, x + w + dx, y - h - dy, x + dx, y - h - dy], col);
  c.fillStyle = 'rgba(255,255,255,.1)'; c.fillRect(x, y - h, w, 2);
  poly(c, [x + w, y, x + w + dx, y - dy, x + w + dx, y - h - dy, x + w, y - h], 'rgba(0,0,0,.35)');
  rect(c, x + w / 2 - 3, y - h, 6, h * 0.35, 'rgba(210,200,170,.35)');
}
export function doll(c, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 0, 9, 2.5);
  poly(c, [-7, 0, 7, 0, 5, -12, -5, -12], '#a8473e');
  rect(c, -7, -2, 4, 3, '#d8cdb8'); rect(c, 3, -2, 4, 3, '#d8cdb8');
  ell(c, 0, -18, 6.5, 7, '#e2d6c2');
  poly(c, [-7, -20, 7, -20, 8, -12, 6, -24, 0, -27, -6, -24, -8, -12], '#2a211c');
  ell(c, -2.4, -18, 1, 1, '#111'); ell(c, 2.4, -18, 1, 1, '#111');
  c.restore();
}
export function balloon(c, x, y, s = 1, t = 0) {
  c.save(); c.translate(x, y + Math.sin(t * 0.8) * 1.5); c.scale(s, s);
  c.beginPath(); c.moveTo(0, 12); c.quadraticCurveTo(4, 30, -2, 48); c.strokeStyle = 'rgba(220,220,210,.6)'; c.lineWidth = 0.8; c.stroke();
  ell(c, 0, 0, 10, 12, '#b8302a'); ell(c, -3, -4, 2.5, 3.5, 'rgba(255,220,210,.35)');
  poly(c, [-2, 12, 2, 12, 0, 10], '#b8302a');
  c.restore();
}
export function shoes(c, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  for (const d of [-7, 6]) { shadow(c, d, 1, 7, 2, 0.4); poly(c, [d - 6, 0, d + 6, 0, d + 6, -3, d + 1, -5, d - 4, -5, d - 6, -3], '#2c2622'); }
  c.restore();
}
export function suitcase(c, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 1, 18, 4);
  rect(c, -14, -40, 28, 40, '#3e4a52'); rect(c, -14, -40, 28, 3, 'rgba(255,255,255,.15)');
  rect(c, -9, -40, 2, 40, 'rgba(0,0,0,.3)'); rect(c, 7, -40, 2, 40, 'rgba(0,0,0,.3)');
  rect(c, -6, -50, 2, 10, '#222'); rect(c, 4, -50, 2, 10, '#222'); rect(c, -6, -51, 12, 2, '#222');
  c.restore();
}
export function bucket(c, x, y, s = 1, tipped = false) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 0, 16, 4);
  if (tipped) {
    ell(c, 18, -2, 20, 4, 'rgba(70,80,85,.5)');
    poly(c, [-16, -2, 10, -12, 10, 6, -16, 0], '#466a7a'); ell(c, 10, -3, 4, 9, '#20313a');
  } else {
    poly(c, [-13, -24, 13, -24, 10, 0, -10, 0], lg(c, -13, 0, 13, 0, '#3e6070', '#5b8495', '#355261'));
    ell(c, 0, -24, 13, 3.5, '#1d2b31');
  }
  c.restore();
}
export function officeChair(c, x, y, s = 1, facing = false) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 0, 26, 6);
  ln(c, -20, -2, 20, -2, '#1a1a1a', 3); ln(c, 0, -2, 0, -24, '#2a2a2a', 4);
  poly(c, [-22, -30, 22, -30, 18, -22, -18, -22], '#2a2b2d');
  if (facing) { poly(c, [-18, -32, 18, -32, 15, -70, -15, -70], '#323336'); rect(c, -12, -64, 24, 28, 'rgba(255,255,255,.04)'); }
  else poly(c, [-17, -30, 17, -30, 19, -72, -19, -72], lg(c, 0, -72, 0, -30, '#2e2f31', '#1c1d1f'));
  c.restore();
}
export function cone(c, x, y, s = 1, tipped = false) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 0, 13, 3);
  if (tipped) { c.rotate(-1.35); c.translate(0, 8); }
  rect(c, -12, -3, 24, 3, '#b0502c');
  poly(c, [-9, -3, 9, -3, 2, -30, -2, -30], '#c4602f'); poly(c, [-6.5, -12, 6.5, -12, 5, -18, -5, -18], '#e6e0d0');
  c.restore();
}
export function frame(c, x, y, w, h, inner) {
  shadow(c, x + w / 2 + 2, y + h + 3, w * 0.45, 2, 0.25);
  rect(c, x - 2, y - 2, w + 4, h + 4, '#2a2420'); rect(c, x, y, w, h, inner || '#bdb49a');
}
