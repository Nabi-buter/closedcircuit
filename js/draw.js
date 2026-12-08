// 그리기 도구와 공용 소품. 모든 장면은 640x360 좌표계에서 그린다.
// 사실감의 핵심: 면마다 그라데이션, 부드러운 그림자, 가장자리 하이라이트, 질감.
import { mapFloor, mapSide, mapBack } from './tex.js';

export const W = 640, H = 360;
const TAU = Math.PI * 2;

export function poly(c, p, f) {
  c.beginPath(); c.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath(); if (f) { c.fillStyle = f; c.fill(); }
}
export const rect = (c, x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
export const ell = (c, x, y, rx, ry, f, rot = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU); c.fillStyle = f; c.fill(); };
export function ln(c, x0, y0, x1, y1, s, w = 1) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = s; c.lineWidth = w; c.stroke(); }
export function lg(c, x0, y0, x1, y1, ...cs) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  cs.forEach((col, i) => g.addColorStop(i / (cs.length - 1), col)); return g;
}
export function rg(c, x, y, r0, r1, ...cs) {
  const g = c.createRadialGradient(x, y, r0, x, y, r1);
  cs.forEach((col, i) => g.addColorStop(i / (cs.length - 1), col)); return g;
}
export function rr(c, x, y, w, h, r, f) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); if (f) { c.fillStyle = f; c.fill(); }
}
export const quad = (c, a, b, d, e, f) => poly(c, [a[0], a[1], b[0], b[1], d[0], d[1], e[0], e[1]], f);

// 흐린 가장자리로 그리기: 그림을 화면 밖에 그리고 그림자만 제자리에 떨어뜨린다(모든 브라우저 지원)
export function soft(c, blur, color, fn) {
  const m = c.getTransform();
  c.save();
  c.setTransform(m.a, m.b, m.c, m.d, m.e - 5000, m.f);
  c.shadowColor = color; c.shadowBlur = blur; c.shadowOffsetX = 5000; c.shadowOffsetY = 0;
  c.fillStyle = '#000'; c.strokeStyle = '#000';
  fn(c);
  c.restore();
}
// 바닥 접지 그림자: 가장자리가 부드러운 타원
export function shadow(c, x, y, rx, ry, a = 0.45) {
  c.save(); c.translate(x, y); c.scale(1, ry / rx);
  c.fillStyle = rg(c, 0, 0, 0, rx * 1.25, `rgba(0,0,0,${a})`, `rgba(0,0,0,${a * 0.55})`, 'rgba(0,0,0,0)');
  c.beginPath(); c.arc(0, 0, rx * 1.25, 0, TAU); c.fill(); c.restore();
}

// ── 공간 ──
export function wp(b, side, t, v) {
  const top = b.y * t, bot = H + (b.y + b.h - H) * t;
  const x = side === 'L' ? b.x * t : W + (b.x + b.w - W) * t;
  return [x, bot + (top - bot) * v];
}
export function fp(b, u, t) {
  const y = H + (b.y + b.h - H) * t, xl = b.x * t, xr = W + (b.x + b.w - W) * t;
  return [xl + (xr - xl) * u, y];
}
export const depthScale = (b, t) => 1 + (b.h / H - 1) * t;
export const wquad = (c, b, s, t1, t2, v1, v2, f) => quad(c, wp(b, s, t1, v1), wp(b, s, t2, v1), wp(b, s, t2, v2), wp(b, s, t1, v2), f);

// 방 껍데기: 면 채색 → 질감 → 구석 그늘(AO)
// m = { floor, wall, ceil, back }: tex.js 텍스처 이름, o = { frep, wrep, crep, falpha }
export function shell(c, b, p, m = {}, o = {}) {
  const x2 = b.x + b.w, y2 = b.y + b.h;
  poly(c, [0, 0, W, 0, x2, b.y, b.x, b.y], lg(c, 0, 0, 0, b.y, p.ceil[0], p.ceil[1]));
  poly(c, [0, 0, b.x, b.y, b.x, y2, 0, H], lg(c, 0, 0, b.x, 0, p.side[0], p.side[1]));
  poly(c, [W, 0, x2, b.y, x2, y2, W, H], lg(c, W, 0, x2, 0, p.side[0], p.side[1]));
  poly(c, [0, H, W, H, x2, y2, b.x, y2], lg(c, 0, H, 0, y2, p.floor[0], p.floor[1]));
  rect(c, b.x, b.y, b.w, b.h, lg(c, 0, b.y, 0, y2, p.wall[0], p.wall[1]));
  if (m.ceil) mapFloor(c, b, m.ceil, { rep: o.crep || 4, ceil: true, alpha: 0.85 });
  if (m.wall) {
    mapSide(c, b, 'L', m.wall, { rep: o.wrep || 2, alpha: 0.9 }); mapSide(c, b, 'R', m.wall, { rep: o.wrep || 2, alpha: 0.9 });
    mapBack(c, b, m.back || m.wall, { size: o.bsize || 180, alpha: 0.9 });
  }
  if (m.floor) mapFloor(c, b, m.floor, { rep: o.frep || 5, alpha: o.falpha ?? 1 });
  ao(c, b);
}
export function ao(c, b, a = 0.6) {
  const x2 = b.x + b.w, y2 = b.y + b.h;
  soft(c, 16, `rgba(0,0,0,${a})`, (k) => {
    k.lineWidth = 5; k.beginPath();
    k.moveTo(0, H); k.lineTo(b.x, y2); k.lineTo(x2, y2); k.lineTo(W, H);
    k.moveTo(b.x, b.y); k.lineTo(b.x, y2); k.moveTo(x2, b.y); k.lineTo(x2, y2);
    k.stroke();
  });
  soft(c, 10, `rgba(0,0,0,${a * 0.6})`, (k) => {
    k.lineWidth = 3; k.beginPath(); k.moveTo(0, 0); k.lineTo(b.x, b.y); k.lineTo(x2, b.y); k.lineTo(W, 0); k.stroke();
  });
}
export function baseboard(c, b, col = '#2c2b27', h = 0.035) {
  wquad(c, b, 'L', 0, 1, 0, h, col); wquad(c, b, 'R', 0, 1, 0, h, col);
  rect(c, b.x, b.y + b.h - b.h * h, b.w, b.h * h, col);
}
// 위아래로 칠이 다른 벽(계단실/복도)
export function wainscot(c, b, v, col, line = 'rgba(0,0,0,.35)') {
  wquad(c, b, 'L', 0, 1, 0, v, col); wquad(c, b, 'R', 0, 1, 0, v, col);
  rect(c, b.x, b.y + b.h * (1 - v), b.w, b.h * v, col);
  for (const s of ['L', 'R']) { const a = wp(b, s, 0, v), d = wp(b, s, 1, v); ln(c, a[0], a[1], d[0], d[1], line, 1.5); }
  ln(c, b.x, b.y + b.h * (1 - v), b.x + b.w, b.y + b.h * (1 - v), line, 1);
}
// 형광등 기구
export function fixture(c, x, y, w, h) {
  rr(c, x - w / 2 - 3, y - 2, w + 6, h + 4, 2, '#22231f');
  rect(c, x - w / 2, y, w, h, lg(c, 0, y, 0, y + h, '#fffdf2', '#e6e3d2', '#c9c6b6'));
  rect(c, x - w / 2, y + h * 0.45, w, 1, 'rgba(0,0,0,.08)');
}

// ── 인물 ──
function bodyPath(k, sw, armLen) {
  k.beginPath();
  k.moveTo(-11, 0); k.lineTo(-4, 0); k.quadraticCurveTo(-3, -30, -1.5, -58); k.lineTo(1.5, -58);
  k.quadraticCurveTo(3, -30, 4, 0); k.lineTo(11.5, 0); k.quadraticCurveTo(10, -30, 12.5, -62);
  k.bezierCurveTo(13, -74, 11, -82, 13, -92); k.bezierCurveTo(15, -100, 17, -104, 15.5, -108);
  k.quadraticCurveTo(10, -112.5, 4, -113); k.lineTo(3.4, -119); k.lineTo(-3.4, -119); k.lineTo(-4, -113);
  k.quadraticCurveTo(-10, -112.5, -15.5, -108); k.bezierCurveTo(-17, -104, -15, -100, -13, -92);
  k.bezierCurveTo(-11, -82, -13, -74, -12.5, -62); k.quadraticCurveTo(-10, -30, -11, 0); k.closePath();
  for (const d of [-1, 1]) { // 팔
    const wy = -108 + armLen, sx = d === 1 ? sw : -sw * 0.6;
    k.moveTo(13 * d, -109); k.quadraticCurveTo(19.5 * d, -107, 19.5 * d, -96);
    k.quadraticCurveTo(20.5 * d + sx, -76, 20 * d + sx, wy); k.quadraticCurveTo(19.5 * d + sx, wy + 9, 17 * d + sx, wy + 5);
    k.quadraticCurveTo(16.5 * d + sx * 0.5, -78, 15 * d, -92); k.closePath();
  }
  k.moveTo(8, -128); k.ellipse(0, -128, 8.2, 10.5, 0, 0, TAU);
}
export function figure(c, x, y, s, o = {}) {
  const t = o.t || 0, sw = Math.sin(t * 0.6) * 0.8;
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 1, 22, 5, 0.65);
  c.rotate(o.lean ?? 0.015);
  const draw = (k) => { k.save(); k.translate(0, -128); k.rotate(o.tilt ?? 0.13); k.translate(0, 128); k.restore(); bodyPath(k, sw, o.arm ?? 62); k.fill(); };
  soft(c, 4 * s, 'rgba(6,6,6,.95)', draw);
  c.fillStyle = lg(c, 0, -140, 0, 0, '#1d1d1b', '#0d0d0c', '#070707');
  bodyPath(c, sw, o.arm ?? 62); c.fill();
  // 머리 기울임 + 윗면에 떨어지는 약한 빛
  c.save(); c.translate(0, -128); c.rotate(o.tilt ?? 0.13);
  ell(c, 0, 0, 8.4, 10.6, '#111110'); ell(c, -2, -7, 5, 2.4, 'rgba(255,255,240,.05)');
  if (o.eyes) soft(c, 2.5 * s, 'rgba(235,235,225,.95)', (k) => { k.beginPath(); k.ellipse(-3.3, -0.5, 1.3, 0.9, 0, 0, TAU); k.ellipse(3.3, -0.5, 1.3, 0.9, 0, 0, TAU); k.fill(); });
  c.restore();
  ell(c, 0, -110, 14, 2.5, 'rgba(255,255,240,.04)');
  c.restore();
}
export function mannequin(c, x, y, s, tilt = 0, face = false) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 0, 20, 5, 0.55);
  ell(c, 0, -2, 13, 3.5, lg(c, -13, 0, 13, 0, '#1a1a19', '#4a4a46', '#1a1a19'));
  rect(c, -1.5, -48, 3, 46, lg(c, -1.5, 0, 1.5, 0, '#3a3a36', '#8a8a82', '#2a2a28'));
  const skin = lg(c, -17, 0, 17, 0, '#4f4a42', '#9d9688', '#c4bdae', '#8e887a', '#46423b');
  c.beginPath();
  c.moveTo(-10, -48); c.bezierCurveTo(-13, -60, -11, -76, -13, -88); c.bezierCurveTo(-15, -98, -16, -104, -14, -107);
  c.quadraticCurveTo(-8, -111, -3, -112); c.lineTo(3, -112); c.quadraticCurveTo(8, -111, 14, -107);
  c.bezierCurveTo(16, -104, 15, -98, 13, -88); c.bezierCurveTo(11, -76, 13, -60, 10, -48); c.closePath();
  c.fillStyle = skin; c.fill();
  for (const d of [-1, 1]) {
    c.beginPath(); c.moveTo(14.5 * d, -106); c.quadraticCurveTo(19 * d, -100, 18.5 * d, -86);
    c.lineTo(19 * d, -62); c.quadraticCurveTo(18 * d, -57, 16 * d, -60); c.lineTo(15 * d, -86); c.closePath(); c.fill();
  }
  ell(c, -4, -96, 3, 6, 'rgba(255,255,250,.18)');
  c.translate(0, -122); c.rotate(tilt);
  rect(c, -3, 3, 6, 9, lg(c, -3, 0, 3, 0, '#8a8476', '#c4bdad', '#7d776a'));
  ell(c, 0, -2, 8, 10.5, rg(c, -3, -6, 1, 12, '#ece5d5', '#bdb6a6', '#7c766a'));
  if (face) soft(c, 2 * s, 'rgba(25,22,20,.85)', (k) => { k.beginPath(); k.ellipse(-3, -2, 1.6, 2, 0, 0, TAU); k.ellipse(3, -2, 1.6, 2, 0, 0, TAU); k.ellipse(0, 4, 1.5, 0.7, 0, 0, TAU); k.fill(); });
  c.restore();
}

// ── 공용 소품 ──
export function plant(c, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 0, 22, 5, 0.55);
  const leaves = [[-1.25, 34, 7], [1.2, 36, 7], [-0.85, 48, 8], [0.9, 46, 8], [-0.45, 55, 8], [0.5, 54, 8], [-0.1, 60, 7], [0.15, 50, 7], [-1.0, 30, 6], [1.05, 32, 6], [-0.6, 40, 7], [0.65, 42, 7], [0, 40, 6]];
  leaves.forEach(([a, len, w], i) => {
    c.save(); c.translate(0, -30); c.rotate(a + Math.sin(i * 3.1) * 0.06);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(w * 1.3, -len * 0.45, w * 0.2, -len); c.quadraticCurveTo(-w * 1.1, -len * 0.55, 0, 0);
    c.fillStyle = lg(c, 0, 0, w, -len, i < 4 ? '#172014' : '#1f2b1b', i % 2 ? '#3f5236' : '#4b6041', '#2e3c28'); c.fill();
    ln(c, 0, -2, w * 0.15, -len * 0.92, 'rgba(170,190,150,.22)', 0.7);
    c.restore();
  });
  poly(c, [-15, -31, 15, -31, 11, 0, -11, 0], lg(c, -15, 0, 15, 0, '#2b221b', '#6d5848', '#86705c', '#4b3d31', '#251d17'));
  ell(c, 0, -31, 15.5, 3.8, lg(c, -15, 0, 15, 0, '#5a493b', '#9a8470', '#5a493b'));
  ell(c, 0, -31, 13, 2.6, '#18140f');
  rect(c, -11, -3, 22, 3, 'rgba(0,0,0,.25)');
  c.restore();
}
export function box(c, x, y, w, h, col = '#8b7556', d = 0.35) {
  const dx = w * d * 0.5, dy = h * d * 0.45;
  shadow(c, x + w / 2 + dx * 0.3, y + 1, w * 0.62, 4, 0.5);
  rect(c, x, y - h, w, h, lg(c, x, y - h, x + w, y, col, shadeCol(col, -18)));
  poly(c, [x, y - h, x + w, y - h, x + w + dx, y - h - dy, x + dx, y - h - dy], shadeCol(col, 18));
  poly(c, [x + w, y, x + w + dx, y - dy, x + w + dx, y - h - dy, x + w, y - h], shadeCol(col, -40));
  ln(c, x + dx * 0.5, y - h - dy * 0.5, x + w + dx * 0.5, y - h - dy * 0.5, 'rgba(0,0,0,.3)', 0.8);
  poly(c, [x + w * 0.42, y - h, x + w * 0.58, y - h, x + w * 0.58 + dx, y - h - dy, x + w * 0.42 + dx, y - h - dy], 'rgba(215,205,175,.45)');
  rect(c, x + w * 0.42, y - h, w * 0.16, h * 0.32, 'rgba(215,205,175,.4)');
  if (w > 24) rect(c, x + w * 0.12, y - h * 0.62, w * 0.24, h * 0.18, 'rgba(235,230,215,.5)');
  rect(c, x, y - 2, w, 2, 'rgba(0,0,0,.25)');
}
function shadeCol(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, v + k));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
export function doll(c, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 0, 11, 3, 0.55);
  for (const d of [-1, 1]) { ell(c, 4 * d, -2, 2.4, 4, '#d8cfc0', 0.3 * d); ell(c, 5.5 * d, 1, 2.6, 1.6, '#151212'); }
  c.beginPath(); c.moveTo(-8, -1); c.quadraticCurveTo(-7, -9, -4, -14); c.lineTo(4, -14); c.quadraticCurveTo(7, -9, 8, -1); c.closePath();
  c.fillStyle = lg(c, -8, 0, 8, 0, '#3e1210', '#7a2a24', '#5a1b17'); c.fill();
  for (const fx of [-3, 0, 3]) ln(c, fx * 0.6, -13, fx, -1, 'rgba(0,0,0,.3)', 0.6);
  for (const d of [-1, 1]) ell(c, 6 * d, -9, 1.6, 4, '#cfc5b4', 0.4 * d);
  poly(c, [-4, -14, 4, -14, 2.5, -12, -2.5, -12], '#e4ddd0');
  c.beginPath(); c.moveTo(-8, -12); c.quadraticCurveTo(-9, -24, 0, -26); c.quadraticCurveTo(9, -24, 8, -12); c.quadraticCurveTo(5, -16, 4, -20); c.lineTo(-4, -20); c.quadraticCurveTo(-5, -16, -8, -12);
  c.fillStyle = '#1b1411'; c.fill();
  ell(c, 0, -19, 5.6, 6.4, rg(c, -1.5, -21, 0.5, 7, '#f1e9dc', '#cdbfab', '#9a8c78'));
  c.beginPath(); c.moveTo(-6, -21); c.quadraticCurveTo(0, -27, 6, -21); c.quadraticCurveTo(3, -23.5, 0, -22.5); c.quadraticCurveTo(-3, -23.5, -6, -21); c.fillStyle = '#1b1411'; c.fill();
  for (const d of [-1, 1]) { ell(c, 2.2 * d, -19, 1.3, 1.6, '#0b0807'); ell(c, 2.4 * d - 0.3, -19.6, 0.35, 0.35, 'rgba(255,255,255,.7)'); }
  ell(c, 0, -15.6, 0.9, 0.45, '#7a2620');
  c.restore();
}
export function balloon(c, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.moveTo(0, 13); c.bezierCurveTo(5, 24, -4, 34, 1, 50); c.strokeStyle = 'rgba(210,210,200,.55)'; c.lineWidth = 0.7; c.stroke();
  ell(c, 0, 0, 10.5, 12.5, rg(c, -3.5, -5, 0.5, 15, '#e86a5f', '#b02a22', '#5c110d'));
  ell(c, -3.6, -5.5, 2.2, 3.4, 'rgba(255,230,220,.45)', -0.4);
  poly(c, [-2, 13.5, 2, 13.5, 0, 11], '#7c1a14');
  c.restore();
}
export function shoes(c, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  for (const d of [-6.5, 6]) {
    shadow(c, d, 1, 7, 2, 0.5);
    c.beginPath(); c.moveTo(d - 5, 0); c.lineTo(d + 6, 0); c.quadraticCurveTo(d + 7, -3, d + 4, -4.5); c.lineTo(d - 1, -5.5); c.quadraticCurveTo(d - 5, -5.5, d - 5, 0);
    c.fillStyle = lg(c, 0, -6, 0, 0, '#3e342e', '#1c1714'); c.fill();
    rect(c, d - 5, -0.8, 11, 0.8, '#5a514a'); ell(c, d + 1, -4.2, 2, 0.6, 'rgba(255,255,255,.12)');
  }
  c.restore();
}
export function suitcase(c, x, y, s = 1) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 1, 18, 4, 0.55);
  ell(c, -10, -1, 2.5, 2, '#111'); ell(c, 10, -1, 2.5, 2, '#111');
  rr(c, -14, -42, 28, 40, 4, lg(c, -14, 0, 14, 0, '#25303a', '#4a5a66', '#3a4854', '#1e272f'));
  for (const fx of [-7, 0, 7]) rect(c, fx - 0.6, -41, 1.2, 38, 'rgba(0,0,0,.25)');
  rect(c, -14, -24, 28, 1.2, 'rgba(0,0,0,.4)');
  rect(c, -5, -54, 1.6, 12, '#3a3a3a'); rect(c, 3.4, -54, 1.6, 12, '#3a3a3a'); rr(c, -6, -56, 12, 3, 1, '#1a1a1a');
  rect(c, -12, -41, 4, 37, 'rgba(255,255,255,.07)');
  c.restore();
}
export function bucket(c, x, y, s = 1, tipped = false) {
  c.save(); c.translate(x, y); c.scale(s, s);
  if (tipped) {
    ell(c, 20, 0, 24, 4.5, 'rgba(110,125,130,.35)'); ell(c, 16, -1, 12, 1.5, 'rgba(220,235,240,.15)');
    shadow(c, -2, 0, 16, 3);
    poly(c, [-16, -1, 9, -13, 11, 5, -15, 3], lg(c, 0, -13, 0, 5, '#5c8696', '#3a5e6c', '#22404c'));
    ell(c, 10, -4, 4.5, 9.5, '#5d8797'); ell(c, 10, -4, 3.2, 8, '#0f1c22');
  } else {
    shadow(c, 0, 0, 16, 4);
    poly(c, [-13, -24, 13, -24, 10, 0, -10, 0], lg(c, -13, 0, 13, 0, '#203a45', '#4f7888', '#6e98a8', '#345868', '#1c3540'));
    rect(c, -12, -18, 24, 1.2, 'rgba(0,0,0,.3)');
    ell(c, 0, -24, 13, 3.4, '#6d96a6'); ell(c, 0, -24, 11.5, 2.6, '#0e1a1f'); ell(c, -2, -24, 6, 1, 'rgba(150,180,190,.25)');
    c.beginPath(); c.ellipse(0, -24, 13, 10, 0, Math.PI, TAU); c.strokeStyle = '#2a2a28'; c.lineWidth = 0.9; c.stroke();
  }
  c.restore();
}
export function officeChair(c, x, y, s = 1, facing = false) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 0, 26, 6, 0.55);
  for (const [ex, ey] of [[-22, -2], [22, -2], [-12, 2], [12, 2], [0, -6]]) { ln(c, 0, -6, ex, ey, '#151515', 2.5); ell(c, ex, ey + 1, 2.4, 2, '#0b0b0b'); }
  rect(c, -2, -26, 4, 20, lg(c, -2, 0, 2, 0, '#1a1a1a', '#6a6a66', '#1a1a1a'));
  rr(c, -22, -33, 44, 9, 4, lg(c, 0, -33, 0, -24, '#3b3c3f', '#202124'));
  for (const d of [-1, 1]) { rect(c, 20 * d - 1.5, -44, 3, 12, '#1a1a1c'); rr(c, 17 * d - 5, -46, 10, 3, 1.5, '#2a2a2c'); }
  if (facing) {
    rr(c, -18, -74, 36, 42, 8, lg(c, -18, 0, 18, 0, '#26272a', '#45464b', '#2c2d30'));
    rr(c, -13, -68, 26, 28, 6, 'rgba(255,255,255,.05)'); ln(c, -12, -52, 12, -52, 'rgba(0,0,0,.35)', 0.8);
  } else {
    rr(c, -19, -76, 38, 46, 9, lg(c, -19, 0, 19, 0, '#151618', '#2e2f33', '#1c1d20'));
    rr(c, -15, -72, 30, 6, 3, 'rgba(255,255,255,.05)');
  }
  c.restore();
}
export function cone(c, x, y, s = 1, tipped = false) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shadow(c, 0, 0, 14, 3.5, 0.5);
  if (tipped) { c.rotate(-1.38); c.translate(1, 8); }
  rect(c, -12, -3, 24, 3, lg(c, -12, 0, 12, 0, '#4a1c0c', '#9a4420', '#4a1c0c'));
  poly(c, [-9, -3, 9, -3, 2, -31, -2, -31], lg(c, -9, 0, 9, 0, '#6a2a10', '#d26e3a', '#e4844a', '#8a3816'));
  poly(c, [-6.6, -12, 6.6, -12, 5, -19, -5, -19], lg(c, -7, 0, 7, 0, '#9a968a', '#f2eee2', '#b8b4a8'));
  c.restore();
}
export function frame(c, x, y, w, h, inner) {
  shadow(c, x + w / 2 + 2, y + h + 2, w * 0.45, 2, 0.35);
  rect(c, x - 3, y - 3, w + 6, h + 6, lg(c, x, y, x + w, y + h, '#4a3f35', '#1e1814'));
  rect(c, x, y, w, h, inner || '#c9c0a6');
  c.save(); c.globalAlpha = 0.12; poly(c, [x, y, x + w * 0.45, y, x, y + h * 0.6], '#fff'); c.restore();
}
export function clock(c, x, y, r) {
  shadow(c, x + 1, y + r + 2, r * 0.7, 1.5, 0.25);
  ell(c, x, y, r + 1.5, r + 1.5, lg(c, x - r, y - r, x + r, y + r, '#5a5248', '#151210'));
  ell(c, x, y, r, r, rg(c, x - r * 0.3, y - r * 0.3, 1, r, '#efe9da', '#cfc8b6'));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; ln(c, x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92, '#333', i % 3 ? 0.6 : 1.4); }
  ln(c, x, y, x + r * 0.05, y - r * 0.62, '#111', 1.6); ln(c, x, y, x + r * 0.5, y + r * 0.18, '#111', 1.3);
  ell(c, x, y, 1.2, 1.2, '#111');
}
export function monitor(c, x, y, w, h, on = false) {
  rect(c, x + w / 2 - 4, y + h, 8, 5, '#121212'); rr(c, x + w / 2 - 12, y + h + 4, 24, 3, 1, '#161616');
  rr(c, x, y, w, h, 2, lg(c, 0, y, 0, y + h, '#26282a', '#0f1011'));
  rect(c, x + 3, y + 3, w - 6, h - 7, on ? lg(c, 0, y, 0, y + h, '#d6eaec', '#9fbcc0') : lg(c, x, y, x + w, y + h, '#22292a', '#0d1112'));
  c.save(); c.globalAlpha = on ? 0.15 : 0.1; poly(c, [x + 3, y + 3, x + w * 0.55, y + 3, x + w * 0.3, y + h - 4, x + 3, y + h - 4], '#fff'); c.restore();
}
