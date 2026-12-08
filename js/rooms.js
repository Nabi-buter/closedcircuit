// 카메라(방) 정의. 방 하나 = 배경(base) + 이상 현상이 걸릴 수 있는 물체/추가물/인물 위치.
// objects: miss(사라질 수 있음), alt(변화 상태가 있음), z(깊이 정렬용 바닥 y), az(변화 상태일 때 z)
// lights: 어둠을 밝히는 영역, lamps: 광원 번짐, gloss: 바닥 반사
import {
  W, H, poly, rect, ell, ln, lg, rg, rr, soft, shell, wp, fp, wquad, quad, shadow, depthScale, baseboard, wainscot, fixture,
  plant, box, doll, balloon, shoes, suitcase, bucket, officeChair, cone, frame, mannequin, clock, monitor,
} from './draw.js';
import { mapRect } from './tex.js';

const ex = (id, z, draw) => ({ id, z, draw });
const lamp = (x, y, r = 50, col) => ({ x, y, r, col });

// 안쪽 벽의 문(정면)
function doorFront(c, x, y, w, h, { col = '#6a6658', open = false, win = false, frameCol = '#2a2925' } = {}) {
  rect(c, x - 4, y - 4, w + 8, h + 4, lg(c, x - 4, 0, x + w + 4, 0, frameCol, '#4a4840', frameCol));
  if (open) {
    rect(c, x, y, w, h, lg(c, 0, y, 0, y + h, '#030303', '#0a0a09'));
    poly(c, [x, y, x - w * 0.42, y + 6, x - w * 0.42, y + h + 3, x, y + h], lg(c, x - w * 0.4, 0, x, 0, shade(col, -30), col));
    return;
  }
  rect(c, x, y, w, h, lg(c, x, 0, x + w, 0, shade(col, -16), shade(col, 8), shade(col, -10)));
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1;
  if (win) { rect(c, x + w * 0.3, y + h * 0.14, w * 0.4, h * 0.22, '#0b0d0e'); c.strokeRect(x + w * 0.3, y + h * 0.14, w * 0.4, h * 0.22); }
  else { c.strokeRect(x + w * 0.16, y + h * 0.08, w * 0.68, h * 0.36); }
  c.strokeRect(x + w * 0.16, y + h * 0.52, w * 0.68, h * 0.36);
  rect(c, x, y + h * 0.9, w, h * 0.1, 'rgba(160,160,150,.25)');
  rr(c, x + w * 0.78, y + h * 0.5, w * 0.12, 3, 1, lg(c, 0, y + h * 0.5, 0, y + h * 0.5 + 3, '#ddd', '#777'));
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, v + k));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
// 옆벽의 문
function sideDoor(c, b, s, t1, t2, open, { col = '#6d6a5c', h = 0.68, win = true } = {}) {
  wquad(c, b, s, t1 - 0.014, t2 + 0.014, 0, h + 0.03, '#26251f');
  if (open) {
    wquad(c, b, s, t1, t2, 0, h, lg(c, 0, wp(b, s, t1, h)[1], 0, wp(b, s, t1, 0)[1], '#020202', '#0a0a09'));
    const a = wp(b, s, t1, 0), d = wp(b, s, t1, h), dx = (s === 'L' ? 1 : -1) * 40 * depthScale(b, t1);
    poly(c, [a[0], a[1], a[0] + dx, a[1] - 5, d[0] + dx, d[1] + 3, d[0], d[1]], lg(c, a[0], 0, a[0] + dx, 0, shade(col, -20), shade(col, 14)));
    return;
  }
  const p0 = wp(b, s, t1, 0), p1 = wp(b, s, t2, 0);
  wquad(c, b, s, t1, t2, 0, h, lg(c, p0[0], 0, p1[0], 0, shade(col, 10), shade(col, -18)));
  if (win) wquad(c, b, s, t1 + (t2 - t1) * 0.3, t1 + (t2 - t1) * 0.7, h * 0.62, h * 0.88, '#0b0d0e');
  wquad(c, b, s, t1, t2, 0, h * 0.08, 'rgba(170,170,160,.22)');
  const k = wp(b, s, t1 + (t2 - t1) * 0.84, h * 0.46), sc = depthScale(b, t1);
  rr(c, k[0] - 3 * sc, k[1], 6 * sc, 2.2 * sc, 1, '#cfcabb');
}
function deskWood(c, top, front, legs) {
  poly(c, front, lg(c, 0, front[1], 0, front[5], '#3e382f', '#26221d'));
  poly(c, top, lg(c, top[0], top[1], top[2], top[5], '#8f8471', '#a59a85', '#7c7262'));
  ln(c, front[0], front[1], front[2], front[3], 'rgba(255,255,240,.25)', 1);
  for (const [x, y, h] of legs) rect(c, x, y, 5, h, lg(c, x, 0, x + 5, 0, '#1e1e1e', '#4a4a48', '#1e1e1e'));
}

// ───────────────────────── CAM 01 로비
const bL = { x: 180, y: 70, w: 280, h: 160 };
const lobby = {
  id: 'lobby', cam: 'CAM 01', name: '1F 로비', dark: 0.48,
  lights: [{ x: 320, y: 90, r: 300 }, { x: 150, y: 140, r: 180 }, { x: 500, y: 140, r: 180 }, { x: 330, y: 330, r: 200 }],
  lamps: [lamp(320, 34, 80), lamp(200, 57, 40), lamp(440, 57, 40), lamp(258, 200, 26, 'rgba(255,240,200,.35)')],
  gloss: [{ x: 320, y: 318, w: 70, h: 36 }, { x: 205, y: 256, w: 28, h: 14 }, { x: 440, y: 256, w: 28, h: 14 }, { x: 320, y: 238, w: 40, h: 6, a: 0.12 }],
  base(c) {
    shell(c, bL, { ceil: ['#3a3b35', '#55564e'], side: ['#6f6d60', '#83806f'], wall: ['#8f8c7b', '#7a7765'], floor: ['#5c5a50', '#3a3932'] },
      { floor: 'tile', wall: 'plaster', ceil: 'panel' }, { frep: 6, crep: 5 });
    baseboard(c, bL, '#2e2c26');
    fixture(c, 320, 30, 110, 8); fixture(c, 200, 54, 50, 5); fixture(c, 440, 54, 50, 5);
    // 유리 출입문: 밖은 밤, 멀리 가로등 하나
    rect(c, 264, 98, 112, 10, lg(c, 0, 98, 0, 108, '#6a6960', '#3e3d37'));
    c.fillStyle = '#d8d4c4'; c.font = 'bold 7px sans-serif'; c.textAlign = 'center'; c.fillText('SEWON  B', 320, 106);
    rect(c, 266, 108, 108, 124, '#1d1f20');
    rect(c, 270, 112, 48, 120, lg(c, 0, 112, 0, 232, '#06080a', '#101315', '#1a1d1e'));
    rect(c, 322, 112, 48, 120, lg(c, 0, 112, 0, 232, '#06080a', '#101315', '#1a1d1e'));
    soft(c, 10, 'rgba(255,230,170,.55)', (k) => { k.beginPath(); k.arc(292, 150, 2.5, 0, 6.3); k.fill(); });
    rect(c, 291, 152, 1, 30, 'rgba(120,120,110,.35)');
    rect(c, 270, 200, 100, 32, 'rgba(60,62,60,.35)');
    c.save(); c.globalAlpha = 0.09; poly(c, [276, 112, 300, 112, 282, 232, 270, 232], '#fff'); poly(c, [334, 112, 348, 112, 334, 232, 322, 232], '#fff'); c.restore();
    for (const x of [311, 327]) rr(c, x, 152, 3, 34, 1.5, lg(c, x, 0, x + 3, 0, '#666', '#e2e2da', '#777'));
    rect(c, 318, 112, 4, 120, '#2a2c2c');
    // 엘리베이터
    const e0 = wp(bL, 'R', 0.32, 0), e1 = wp(bL, 'R', 0.56, 0);
    wquad(c, bL, 'R', 0.3, 0.58, 0, 0.66, '#3a3a36');
    wquad(c, bL, 'R', 0.32, 0.56, 0, 0.62, lg(c, e0[0], 0, e1[0], 0, '#6a6c6a', '#b8bab6', '#8a8c8a', '#c4c6c2', '#7a7c7a'));
    { const a = wp(bL, 'R', 0.44, 0), b2 = wp(bL, 'R', 0.44, 0.62); ln(c, a[0], a[1], b2[0], b2[1], '#2a2c2a', 1.5); }
    wquad(c, bL, 'R', 0.6, 0.62, 0.3, 0.38, '#2a2a28'); { const k = wp(bL, 'R', 0.61, 0.35); ell(c, k[0], k[1], 1.2, 1.4, '#d8b860'); }
    wquad(c, bL, 'R', 0.4, 0.48, 0.65, 0.69, '#121212'); { const k = wp(bL, 'R', 0.44, 0.67); ell(c, k[0], k[1], 3, 1.6, 'rgba(230,120,80,.7)'); }
    // 대기 벤치
    shadow(c, 418, 232, 40, 4, 0.5);
    for (const x of [388, 446]) rect(c, x, 214, 3, 18, lg(c, x, 0, x + 3, 0, '#1a1a1a', '#5a5a58', '#1a1a1a'));
    for (let i = 0; i < 3; i++) rect(c, 382, 208 + i * 2.6, 70, 2, lg(c, 0, 0, 0, 2, '#6e5d4a', '#3f342a'));
    for (let i = 0; i < 3; i++) rect(c, 382, 190 + i * 4, 70, 2.4, lg(c, 0, 0, 0, 2, '#6e5d4a', '#3f342a'));
  },
  objects: [
    { id: 'desk', z: 330, draw(c) {
      shadow(c, 130, 326, 120, 10, 0.6);
      poly(c, [10, 252, 236, 264, 236, 334, 10, 318], lg(c, 10, 0, 236, 0, '#3a3128', '#5b4c3c', '#4a3d31'));
      for (let x = 24; x < 230; x += 14) { const yt = 252 + (x - 10) * 0.053; ln(c, x, yt + 4, x, yt + 62, 'rgba(0,0,0,.22)', 1); ln(c, x + 1, yt + 4, x + 1, yt + 62, 'rgba(255,240,220,.06)', 1); }
      poly(c, [6, 250, 238, 262, 258, 248, 30, 238], lg(c, 0, 238, 0, 262, '#b3a58c', '#8a7a60'));
      ln(c, 6, 250, 238, 262, 'rgba(255,250,235,.4)', 1);
      monitor(c, 118, 216, 32, 24);
      rect(c, 160, 236, 24, 4, 'rgba(230,225,210,.7)'); rect(c, 164, 233, 22, 4, 'rgba(240,236,224,.75)');
      ln(c, 222, 244, 216, 226, '#2a2a28', 1.5); ell(c, 214, 224, 7, 3.5, '#3a3a36', -0.3); ell(c, 214, 226, 5, 1.5, 'rgba(255,240,200,.6)');
    } },
    { id: 'poster', z: 0, alt: true, miss: true, draw(c, alt) {
      c.save(); if (alt) { c.translate(217, 121); c.rotate(Math.PI); c.translate(-217, -121); }
      frame(c, 196, 92, 42, 58, '#cfc6aa');
      mapRect(c, 196, 92, 42, 58, 'plaster', { size: 60, alpha: 0.5 });
      rect(c, 200, 95, 34, 8, '#7a2a22'); c.fillStyle = '#efe8d8'; c.font = 'bold 6px sans-serif'; c.textAlign = 'center'; c.fillText('비상 대피도', 217, 101.5);
      ell(c, 217, 113, 4.5, 4.5, '#2e2a24'); poly(c, [210, 134, 224, 134, 221, 119, 213, 119], '#2e2a24');
      for (let i = 0; i < 3; i++) rect(c, 201, 138 + i * 3.5, 32 - i * 8, 1.6, '#6b6452');
      c.restore();
    } },
    { id: 'clock', z: 0, miss: true, draw: (c) => clock(c, 420, 102, 13) },
    { id: 'plant', z: 326, az: 290, miss: true, alt: true, draw(c, alt) { alt ? plant(c, 470, 290, 0.95) : plant(c, 566, 326, 1.15); } },
    { id: 'bin', z: 300, alt: true, draw(c, alt) {
      if (alt) {
        shadow(c, 270, 304, 24, 4, 0.55);
        poly(c, [250, 298, 282, 290, 286, 304, 252, 310], lg(c, 0, 290, 0, 310, '#6a6e6c', '#2e3130'));
        ell(c, 284, 297, 4, 8, '#0e0f0f');
        for (const [x, y, r] of [[294, 303, 0.3], [303, 309, -0.4], [290, 312, 0.8]]) { c.save(); c.translate(x, y); c.rotate(r); rect(c, -4, -2, 8, 4, '#c9c3ae'); c.restore(); }
      } else {
        shadow(c, 262, 300, 13, 3.5, 0.55);
        poly(c, [251, 275, 273, 275, 270, 300, 254, 300], lg(c, 251, 0, 273, 0, '#2a2d2c', '#6d7270', '#8a8f8d', '#3a3d3c'));
        ell(c, 262, 275, 11, 2.6, '#7a7f7d'); ell(c, 262, 275, 9.5, 2, '#0e0f0f');
      }
    } },
    { id: 'umbrella', z: 232, miss: true, draw(c) {
      shadow(c, 381, 232, 7, 2);
      rect(c, 376, 214, 10, 18, lg(c, 376, 0, 386, 0, '#2a2d2c', '#6a6e6c', '#2a2d2c'));
      c.lineCap = 'round';
      ln(c, 379, 214, 376, 194, '#2a1e30', 2.4); c.beginPath(); c.arc(378, 194, 2.5, Math.PI, 0); c.strokeStyle = '#5a4a3a'; c.lineWidth = 1.4; c.stroke();
      ln(c, 383, 214, 386, 192, '#1c2a33', 2.4); c.beginPath(); c.arc(388, 192, 2.5, Math.PI, 0); c.stroke();
      c.lineCap = 'butt';
    } },
  ],
  extras: [
    ex('doll', 211, (c) => doll(c, 418, 210, 1.3)),
    ex('balloon', 228, (c) => balloon(c, 350, 150, 1.17)),
    ex('shoes', 300, (c) => shoes(c, 340, 300, 2.2)),
  ],
  figures: [
    { x: 296, y: 230, s: 0.62, nx: 340, ny: 352, ns: 1.45 },
    { x: 92, y: 250, s: 0.8, nx: 210, ny: 352, ns: 1.35, tilt: -0.1 },
  ],
};

// ───────────────────────── CAM 02 2F 복도
const bC = { x: 288, y: 128, w: 64, h: 82 };
const cLamps = [0.12, 0.36, 0.56, 0.72, 0.84].map((t) => {
  const a = wp(bC, 'L', t, 1), b2 = wp(bC, 'R', t, 1), w = (b2[0] - a[0]) * 0.18;
  return { t, x: (a[0] + b2[0]) / 2, y: a[1] + 2, w, h: 7 * depthScale(bC, t) };
});
const corridor = {
  id: 'corridor', cam: 'CAM 02', name: '2F 복도', dark: 0.5,
  lights: [{ x: 320, y: 40, r: 240 }, { x: 320, y: 120, r: 130 }, { x: 320, y: 330, r: 200 }],
  lamps: [...cLamps.map((l) => lamp(l.x, l.y + l.h / 2, l.w * 0.45, 'rgba(255,255,240,.35)')), lamp(320, 138, 16, 'rgba(120,255,170,.6)')],
  gloss: cLamps.map((l) => { const [, y] = fp(bC, 0.5, Math.min(1, l.t * 0.7)); return { x: l.x, y, w: l.w * 0.55, h: l.h * 2.4, a: 0.2 }; }),
  base(c) {
    shell(c, bC, { ceil: ['#2c2e2a', '#474943'], side: ['#7a7d71', '#4f524a'], wall: ['#3c3e38', '#2e302b'], floor: ['#68665e', '#2e2d29'] },
      { floor: 'lino', wall: 'plaster', ceil: 'panel' }, { frep: 3, wrep: 3, crep: 3 });
    wainscot(c, bC, 0.36, 'rgba(46,58,52,.55)');
    baseboard(c, bC, '#1e1e1b', 0.03);
    for (const l of cLamps) fixture(c, l.x, l.y, l.w, l.h);
    sideDoor(c, bC, 'L', 0.14, 0.32, false); sideDoor(c, bC, 'L', 0.52, 0.62, false); sideDoor(c, bC, 'L', 0.76, 0.82, false);
    sideDoor(c, bC, 'R', 0.62, 0.71, false);
    rect(c, 304, 148, 32, 62, '#232320'); rect(c, 306, 150, 28, 60, lg(c, 0, 150, 0, 210, '#070808', '#121312'));
    rect(c, 319, 150, 2, 60, '#2a2a28'); rect(c, 308, 160, 9, 12, 'rgba(90,110,100,.15)');
    rect(c, 309, 133, 22, 9, '#123d24'); rect(c, 310, 134, 20, 7, '#2a9a5a');
    c.fillStyle = '#e8fff0'; c.font = 'bold 5px sans-serif'; c.textAlign = 'center'; c.fillText('EXIT', 322, 139.5);
  },
  objects: [
    { id: 'door', z: 0, alt: true, draw: (c, alt) => sideDoor(c, bC, 'R', 0.22, 0.4, alt) },
    { id: 'ext', z: 296, az: 312, miss: true, alt: true, draw(c, alt) {
      if (alt) {
        shadow(c, 300, 316, 22, 4, 0.55);
        poly(c, [282, 312, 314, 300, 318, 310, 286, 322], lg(c, 0, 300, 0, 322, '#c43a2c', '#6a1a12'));
        rect(c, 313, 299, 8, 7, '#1a1a1a'); ln(c, 320, 302, 330, 310, '#111', 1.5); return;
      }
      const p = wp(bC, 'L', 0.38, 0.28);
      rect(c, p[0] - 2, p[1] + 6, 16, 3, 'rgba(0,0,0,.4)');
      rr(c, p[0] - 2, p[1] - 30, 14, 36, 4, lg(c, p[0] - 2, 0, p[0] + 12, 0, '#5a140e', '#c8402e', '#e05a44', '#7a1c12'));
      rect(c, p[0] + 1, p[1] - 37, 8, 7, '#1d1d1d'); ln(c, p[0] + 9, p[1] - 34, p[0] + 15, p[1] - 22, '#111', 1.4);
      rect(c, p[0] - 1, p[1] - 21, 12, 7, '#e2dccb'); rect(c, p[0] + 1, p[1] - 19, 8, 1, '#7a2a22');
    } },
    { id: 'sign', z: 262, miss: true, draw(c) {
      const [x, y] = fp(bC, 0.72, 0.36); shadow(c, x, y, 13, 3);
      poly(c, [x - 10, y, x - 3, y - 31, x + 3, y - 31, x + 10, y], lg(c, x - 10, 0, x + 10, 0, '#8a6e18', '#e6c040', '#a8861e'));
      poly(c, [x - 5, y - 10, x + 5, y - 10, x + 3, y - 19, x - 3, y - 19], '#26241c');
      c.fillStyle = '#26241c'; c.font = 'bold 3.5px sans-serif'; c.textAlign = 'center'; c.fillText('주의', x, y - 5);
    } },
    { id: 'can', z: 250, az: 300, alt: true, draw(c, alt) {
      const [x, y] = alt ? fp(bC, 0.55, 0.22) : fp(bC, 0.1, 0.5), s = alt ? 1 : 0.65;
      shadow(c, x, y, 13 * s, 3 * s, 0.55);
      poly(c, [x - 10 * s, y - 28 * s, x + 10 * s, y - 28 * s, x + 8 * s, y, x - 8 * s, y], lg(c, x - 10 * s, 0, x + 10 * s, 0, '#1e2423', '#56605e', '#6d7774', '#2a3230'));
      ell(c, x, y - 28 * s, 10 * s, 2.4 * s, '#5d6765'); ell(c, x, y - 28 * s, 8.5 * s, 1.8 * s, '#0c0e0e');
    } },
    { id: 'board', z: 0, miss: true, draw(c) {
      wquad(c, bC, 'L', 0.635, 0.745, 0.31, 0.57, '#3a2c1e');
      wquad(c, bC, 'L', 0.64, 0.74, 0.32, 0.56, '#8a6e4e');
      wquad(c, bC, 'L', 0.65, 0.69, 0.36, 0.52, '#ddd6c0'); wquad(c, bC, 'L', 0.7, 0.728, 0.38, 0.53, '#cdbfa4'); wquad(c, bC, 'L', 0.66, 0.68, 0.33, 0.36, '#d8c46a');
    } },
  ],
  extras: [
    ex('suitcase', 245, (c) => { const [x, y] = fp(bC, 0.5, 0.45); suitcase(c, x, y, 0.9); }),
    ex('doll', 236, (c) => { const [x, y] = fp(bC, 0.9, 0.56); doll(c, x, y, 1.16); }),
    ex('shoes', 330, (c) => { const [x, y] = fp(bC, 0.48, 0.12); shoes(c, x, y, 2.1); }),
  ],
  figures: [
    { x: 320, y: 209, s: 0.4, nx: 320, ny: 356, ns: 1.45 },
    { x: 250, y: 232, s: 0.55, nx: 300, ny: 356, ns: 1.4, tilt: -0.08 },
  ],
};

// ───────────────────────── CAM 03 사무실
const bO = { x: 150, y: 60, w: 340, h: 180 };
const office = {
  id: 'office', cam: 'CAM 03', name: '3F 사무실', dark: 0.52,
  lights: [{ x: 250, y: 50, r: 240 }, { x: 430, y: 50, r: 240 }, { x: 300, y: 330, r: 250 }],
  lamps: [lamp(250, 29, 70), lamp(430, 29, 70)],
  base(c) {
    shell(c, bO, { ceil: ['#43443e', '#5e5f57'], side: ['#7e7f72', '#626358'], wall: ['#908f83', '#77776c'], floor: ['#47494a', '#2a2c2c'] },
      { floor: 'carpet', wall: 'plaster', ceil: 'panel' }, { frep: 5, crep: 4 });
    baseboard(c, bO, '#2c2c28');
    fixture(c, 250, 24, 116, 10); fixture(c, 430, 24, 116, 10);
    // 블라인드 창: 멀리 도시 불빛
    rect(c, 164, 78, 132, 98, '#2a2823'); rect(c, 168, 82, 124, 90, lg(c, 0, 82, 0, 172, '#080b10', '#0f141a', '#141a1e'));
    for (const [x, y, r] of [[196, 150, 1.2], [214, 156, 0.9], [252, 140, 1.4], [274, 157, 1], [184, 162, 0.8], [238, 160, 0.8]]) soft(c, 5, 'rgba(255,215,150,.8)', (k) => { k.beginPath(); k.arc(x, y, r, 0, 6.3); k.fill(); });
    for (let y = 84; y < 150; y += 5) { rect(c, 168, y, 124, 3, lg(c, 0, y, 0, y + 3, 'rgba(170,172,162,.7)', 'rgba(110,112,104,.6)')); }
    ln(c, 286, 82, 286, 166, 'rgba(200,200,190,.6)', 0.6); rect(c, 168, 150, 124, 3, 'rgba(150,150,140,.6)');
    // 서류 캐비닛
    shadow(c, 476, 244, 24, 3);
    rect(c, 456, 160, 40, 84, lg(c, 456, 0, 496, 0, '#4a4d4a', '#7c807c', '#5a5d5a'));
    for (const y of [186, 212]) rect(c, 456, y, 40, 1.5, '#2a2c2a');
    for (const y of [170, 196, 222]) { rr(c, 470, y, 12, 3, 1, lg(c, 0, y, 0, y + 3, '#ddd', '#888')); rect(c, 472, y - 6, 8, 4, 'rgba(230,225,210,.6)'); }
  },
  objects: [
    { id: 'desk1', z: 283, draw(c) { shadow(c, 160, 296, 150, 12, 0.5); deskWood(c, [36, 252, 282, 252, 304, 284, 22, 284], [22, 284, 304, 284, 304, 298, 22, 298], [[28, 298, 30], [292, 298, 30]]); } },
    { id: 'desk2', z: 276, draw(c) { shadow(c, 495, 288, 140, 10, 0.5); deskWood(c, [372, 246, 604, 246, 630, 276, 362, 276], [362, 276, 630, 276, 630, 290, 362, 290], [[366, 290, 30], [618, 290, 30]]); } },
    { id: 'board', z: 0, alt: true, draw(c, alt) {
      shadow(c, 398, 158, 54, 2, 0.3);
      rect(c, 338, 86, 116, 70, lg(c, 338, 86, 454, 156, '#c8c8c0', '#6a6a64')); rect(c, 342, 90, 108, 62, lg(c, 342, 90, 450, 152, '#eceee6', '#cfd2c8'));
      rect(c, 350, 152, 92, 3, '#5a5a56');
      c.lineCap = 'round';
      if (alt) {
        c.beginPath(); c.ellipse(396, 121, 32, 15, 0, 0, Math.PI * 2); c.strokeStyle = '#6a1a16'; c.lineWidth = 2.5; c.stroke();
        ell(c, 396, 121, 9, 9, '#3a0e0c'); ell(c, 393, 118, 2, 2, 'rgba(255,255,255,.4)');
        for (let i = 0; i < 9; i++) { const a = -2.6 + i * 0.32; ln(c, 396 + Math.cos(a) * 34, 121 + Math.sin(a) * 17, 396 + Math.cos(a) * 41, 121 + Math.sin(a) * 23, '#6a1a16', 1.4); }
      } else {
        c.strokeStyle = '#2e4c7a'; c.lineWidth = 1.2;
        for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(352, 101 + i * 10); for (let k = 0; k < 6; k++) c.lineTo(356 + k * (9 - i), 100 + i * 10 + (k % 2) * 2); c.stroke(); }
        c.strokeRect(418, 108, 22, 22); ln(c, 418, 108, 440, 130, '#7a2a22', 1);
      }
      c.lineCap = 'butt';
    } },
    { id: 'monitor1', z: 251, miss: true, draw: (c) => monitor(c, 112, 202, 76, 46) },
    { id: 'monitor2', z: 245, alt: true, draw(c, alt) {
      monitor(c, 452, 198, 70, 44, alt);
      if (alt) { c.save(); c.globalCompositeOperation = 'screen'; ell(c, 487, 222, 80, 46, 'rgba(160,200,205,.18)'); c.restore(); }
    } },
    { id: 'mug', z: 252, miss: true, draw(c) {
      shadow(c, 240, 251, 9, 2, 0.5);
      rect(c, 232, 234, 15, 17, lg(c, 232, 0, 247, 0, '#8a8478', '#e2dccc', '#a49e90'));
      ell(c, 239.5, 234, 7.5, 1.8, '#d8d2c2'); ell(c, 239.5, 234, 6, 1.3, '#2a1c14');
      c.beginPath(); c.arc(248, 242, 4, -1.4, 1.4); c.strokeStyle = '#c8c2b2'; c.lineWidth = 2; c.stroke();
    } },
    { id: 'chair', z: 322, az: 306, alt: true, draw(c, alt) { alt ? officeChair(c, 300, 306, 1, true) : officeChair(c, 168, 322, 1.05); } },
    { id: 'drawer', z: 243, alt: true, draw(c, alt) {
      if (!alt) return;
      poly(c, [456, 186, 496, 186, 516, 204, 476, 204], lg(c, 0, 186, 0, 204, '#4a4c4a', '#8e918d'));
      rect(c, 476, 204, 40, 14, lg(c, 476, 0, 516, 0, '#4a4c4a', '#7a7d79')); rr(c, 490, 208, 12, 3, 1, '#ccc');
      rect(c, 462, 188, 32, 8, 'rgba(225,215,190,.6)');
    } },
    { id: 'rack', z: 252, miss: true, draw(c) {
      shadow(c, 590, 252, 18, 4, 0.55);
      ln(c, 590, 252, 590, 158, '#1a1612', 3); ln(c, 576, 252, 604, 252, '#1a1612', 3); ln(c, 582, 160, 598, 160, '#1a1612', 2);
      c.beginPath(); c.moveTo(580, 164); c.quadraticCurveTo(590, 158, 600, 164); c.lineTo(605, 226); c.quadraticCurveTo(590, 232, 575, 226); c.closePath();
      c.fillStyle = lg(c, 575, 0, 605, 0, '#1e1d22', '#3e3c44', '#24232a'); c.fill();
      ln(c, 590, 166, 590, 224, 'rgba(0,0,0,.4)', 1); ell(c, 590, 162, 6, 4, '#2a2830');
    } },
  ],
  extras: [
    ex('doll', 247, (c) => doll(c, 420, 245, 1.45)),
    ex('balloon', 300, (c) => balloon(c, 318, 160, 1.3)),
    ex('chair2', 300, (c) => officeChair(c, 430, 300, 0.95, true)),
  ],
  figures: [
    { x: 228, y: 240, s: 0.68, nx: 330, ny: 354, ns: 1.4 },
    { x: 540, y: 248, s: 0.72, nx: 450, ny: 354, ns: 1.35, tilt: -0.12 },
  ],
};

// ───────────────────────── CAM 04 창고
const bS = { x: 214, y: 80, w: 212, h: 160 };
function shelf(c, s) {
  for (const t of [0.08, 0.37, 0.66]) { const a = wp(bS, s, t, 0), b2 = wp(bS, s, t, 0.86); ln(c, a[0], a[1], b2[0], b2[1], '#1c1d1b', 3.5); ln(c, a[0] + 1.5, a[1], b2[0] + 1.5, b2[1], 'rgba(200,200,190,.15)', 1); }
  for (const v of [0.05, 0.32, 0.58, 0.84]) { wquad(c, bS, s, 0.08, 0.66, v, v + 0.025, '#5a5c58'); wquad(c, bS, s, 0.08, 0.66, v - 0.012, v, '#2a2b29'); }
}
const storage = {
  id: 'storage', cam: 'CAM 04', name: 'B1 창고', dark: 0.6,
  lights: [{ x: 320, y: 90, r: 270 }, { x: 330, y: 320, r: 160 }],
  lamps: [lamp(320, 56, 46, 'rgba(255,240,190,.7)')],
  base(c) {
    shell(c, bS, { ceil: ['#2a2a26', '#3c3c37'], side: ['#57554d', '#413f39'], wall: ['#5d5b51', '#48473f'], floor: ['#47443d', '#25231f'] },
      { floor: 'concrete', wall: 'concrete', ceil: 'concrete' }, { frep: 3, wrep: 2, crep: 2, bsize: 220 });
    // 철문(녹)
    rect(c, 292, 152, 58, 88, '#1e1f1d');
    rect(c, 296, 156, 50, 84, lg(c, 296, 0, 346, 0, '#33352f', '#5a5c55', '#3e403a'));
    mapRect(c, 296, 156, 50, 84, 'concrete', { size: 60, alpha: 0.6 });
    rr(c, 336, 196, 6, 4, 1, '#999'); rect(c, 296, 228, 50, 12, 'rgba(90,60,40,.3)');
    shelf(c, 'L'); shelf(c, 'R');
    for (const [t, v, col] of [[0.15, 0.06, '#7c6748'], [0.3, 0.06, '#6e5c40'], [0.45, 0.34, '#7c6748'], [0.2, 0.34, '#6b5a43'], [0.38, 0.6, '#7c6748']]) {
      const a = wp(bS, 'L', t, v), s = depthScale(bS, t); box(c, a[0], a[1] + 4, 30 * s, 24 * s, col);
    }
    for (const [t, v] of [[0.14, 0.06], [0.4, 0.06], [0.24, 0.34]]) { const a = wp(bS, 'R', t, v), s = depthScale(bS, t); box(c, a[0] - 34 * s, a[1] + 4, 30 * s, 24 * s, '#76623f'); }
    ln(c, 320, 0, 320, 48, '#0e0e0e', 1.5); rect(c, 315.5, 44, 9, 6, lg(c, 315, 0, 325, 0, '#222', '#666', '#222'));
    ell(c, 320, 56, 6, 7.5, rg(c, 319, 54, 0.5, 8, '#fffef0', '#ffeec0', '#c8a860'));
  },
  objects: [
    { id: 'mannequin', z: 282, az: 302, miss: true, alt: true, draw(c, alt) { alt ? mannequin(c, 300, 302, 1.2, -0.35, true) : mannequin(c, 372, 282, 1.05, 0.05); } },
    { id: 'ladder', z: 0, miss: true, draw(c) {
      soft(c, 6, 'rgba(0,0,0,.45)', (k) => { k.lineWidth = 3; k.beginPath(); k.moveTo(258, 240); k.lineTo(276, 124); k.moveTo(284, 240); k.lineTo(298, 124); k.stroke(); });
      for (let i = 1; i < 8; i++) { const k = i / 8; ln(c, 250 + 16 * k, 240 - 120 * k, 276 + 12 * k, 240 - 120 * k, '#7d776a', 2.2); }
      ln(c, 250, 240, 266, 120, '#a8a294', 3); ln(c, 276, 240, 288, 120, '#a8a294', 3);
      ln(c, 251, 240, 267, 120, 'rgba(255,255,250,.3)', 0.8); ln(c, 277, 240, 289, 120, 'rgba(255,255,250,.3)', 0.8);
    } },
    { id: 'boxes', z: 316, miss: true, draw(c) { box(c, 430, 316, 60, 44, '#7d6747'); box(c, 440, 272, 44, 34, '#6c5a3f'); } },
    { id: 'bucket', z: 322, alt: true, draw: (c, alt) => bucket(c, 214, 322, 1.1, alt) },
    { id: 'shelfbox', z: 0, miss: true, draw(c) { const a = wp(bS, 'R', 0.3, 0.6), s = depthScale(bS, 0.3); box(c, a[0] - 34 * s, a[1] + 4, 30 * s, 24 * s, '#8a7450'); } },
  ],
  extras: [
    ex('doll', 244, (c) => doll(c, 352, 243, 1.23)),
    ex('suitcase', 300, (c) => suitcase(c, 272, 300, 0.9)),
    ex('shoes', 334, (c) => shoes(c, 354, 334, 1.7)),
  ],
  figures: [{ x: 320, y: 240, s: 0.56, nx: 320, ny: 356, ns: 1.45 }],
};

// ───────────────────────── CAM 05 비상 계단
const bT = { x: 230, y: 56, w: 196, h: 190 };
const stair = {
  id: 'stair', cam: 'CAM 05', name: '비상 계단', dark: 0.56,
  lights: [{ x: 330, y: 60, r: 230 }, { x: 330, y: 300, r: 170 }],
  lamps: [lamp(330, 14, 40)],
  base(c) {
    shell(c, bT, { ceil: ['#30322e', '#464843'], side: ['#74776d', '#5a5d55'], wall: ['#7c7f75', '#64675e'], floor: ['#53544e', '#2e2f2b'] },
      { floor: 'concrete', wall: 'plaster', ceil: 'concrete' }, { frep: 3, wrep: 2, crep: 2 });
    wainscot(c, bT, 0.42, 'rgba(52,84,66,.6)');
    fixture(c, 330, 10, 40, 6);
    // 철망 유리창
    rect(c, 296, 60, 68, 36, '#2a2b28'); rect(c, 300, 64, 60, 28, lg(c, 0, 64, 0, 92, '#0c1014', '#151b20'));
    c.save(); c.globalAlpha = 0.25; for (let x = 300; x < 360; x += 5) ln(c, x, 64, x, 92, '#999', 0.4); for (let y = 64; y < 92; y += 5) ln(c, 300, y, 360, y, '#999', 0.4); c.restore();
    rect(c, 329, 64, 2, 28, '#2a2b28');
    // 층계참과 계단
    rect(c, 236, 128, 186, 14, lg(c, 0, 128, 0, 142, '#6a6b64', '#4a4b45'));
    for (let i = 0; i < 9; i++) {
      const y = 302 - i * 19, x0 = 200 + i * 5, x1 = 404 - i * 3;
      rect(c, x0, y, x1 - x0, 12, lg(c, 0, y, 0, y + 12, '#2c2d29', '#45463f'));
      rect(c, x0, y - 7, x1 - x0, 7, lg(c, 0, y - 7, 0, y, '#8e9086', '#74766c'));
      rect(c, x0, y - 7, x1 - x0, 1.5, '#b6b8ac'); rect(c, x0, y - 1.5, x1 - x0, 1.5, 'rgba(0,0,0,.25)');
      rect(c, x0 + 6, y - 6, x1 - x0 - 12, 1, 'rgba(200,180,60,.35)');
    }
    soft(c, 12, 'rgba(0,0,0,.5)', (k) => { k.beginPath(); k.moveTo(196, 314); k.lineTo(236, 142); k.lineTo(244, 142); k.lineTo(206, 314); k.fill(); });
    // 난간
    for (let i = 0; i < 9; i += 2) { const x = 418 - i * 4, y = 296 - i * 19; ln(c, x, y, x, y - 32, '#1e1e1c', 2.2); }
    c.lineCap = 'round';
    ln(c, 418, 262, 396, 106, '#1a1a18', 4); ln(c, 417, 261, 395, 105, 'rgba(220,220,210,.3)', 1);
    c.lineCap = 'butt';
  },
  objects: [
    { id: 'number', z: 0, alt: true, draw(c, alt) {
      c.fillStyle = 'rgba(30,32,28,.6)'; c.font = 'bold 32px sans-serif'; c.textAlign = 'center'; c.fillText(alt ? 'B4' : '1F', 270, 118);
      c.fillStyle = '#e2ded0'; c.fillText(alt ? 'B4' : '1F', 268, 116);
    } },
    { id: 'door', z: 0, alt: true, draw: (c, alt) => sideDoor(c, bT, 'R', 0.18, 0.42, alt, { col: '#7a5a3a', h: 0.63 }) },
    { id: 'hose', z: 0, miss: true, draw(c) {
      wquad(c, bT, 'L', 0.29, 0.47, 0.31, 0.61, '#3a0c08');
      wquad(c, bT, 'L', 0.3, 0.46, 0.32, 0.6, '#a02e22');
      wquad(c, bT, 'L', 0.32, 0.44, 0.36, 0.55, '#1a0806');
      const k = wp(bT, 'L', 0.38, 0.47); c.fillStyle = '#efe6d8'; c.font = 'bold 6px sans-serif'; c.textAlign = 'center'; c.fillText('소화전', k[0], k[1]);
    } },
    { id: 'bucket', z: 330, alt: true, draw: (c, alt) => bucket(c, alt ? 250 : 112, alt ? 344 : 330, 1.1) },
    { id: 'broom', z: 318, miss: true, draw(c) {
      soft(c, 6, 'rgba(0,0,0,.4)', (k) => { k.lineWidth = 5; k.beginPath(); k.moveTo(68, 320); k.lineTo(102, 172); k.stroke(); });
      ln(c, 60, 318, 96, 170, '#9a8a6a', 4.5); ln(c, 59, 318, 95, 170, 'rgba(255,250,230,.25)', 1);
      poly(c, [42, 334, 78, 334, 68, 312, 52, 312], lg(c, 0, 312, 0, 334, '#6e604c', '#3a3226'));
      for (let x = 45; x < 77; x += 3) ln(c, x, 334, x + (x - 60) * 0.1, 318, 'rgba(0,0,0,.25)', 0.6);
    } },
  ],
  extras: [
    ex('doll', 246, (c) => doll(c, 300, 245, 1.23)),
    ex('shoes', 296, (c) => shoes(c, 300, 295, 1.7)),
    ex('balloon', 140, (c) => balloon(c, 380, 90, 1.04)),
  ],
  figures: [{ x: 300, y: 141, s: 0.42, nx: 330, ny: 354, ns: 1.35, tilt: 0.2 }],
};

// ───────────────────────── CAM 06 지하 주차장
const bP = { x: 110, y: 142, w: 420, h: 58 };
const P = (u, t) => fp(bP, u, t);
function pillar(c, u, t, label) {
  const [x, y] = P(u, t), s = depthScale(bP, t), w = 34 * s, top = bP.y * t;
  shadow(c, x + w * 0.2, y + 2, w * 0.9, 5 * s, 0.5);
  rect(c, x - w / 2, top, w, y - top, lg(c, x - w / 2, 0, x + w / 2, 0, '#55564f', '#8e8f86', '#9a9b92', '#4a4b45'));
  mapRect(c, x - w / 2, top, w, y - top, 'concrete', { size: 50 * s, alpha: 0.7 });
  const hy = y - 26 * s, hh = 18 * s;
  c.save(); c.beginPath(); c.rect(x - w / 2, hy, w, hh); c.clip();
  rect(c, x - w / 2, hy, w, hh, '#b8a23a');
  for (let i = -3; i < 6; i++) poly(c, [x - w / 2 + i * 9 * s, hy + hh, x - w / 2 + (i * 9 + 5) * s, hy + hh, x - w / 2 + (i * 9 + 5 + hh / s) * s, hy, x - w / 2 + (i * 9 + hh / s) * s, hy], '#1a1a16');
  c.restore();
  if (label) { c.fillStyle = '#e6e0c8'; c.font = `bold ${Math.round(10 * s)}px sans-serif`; c.textAlign = 'center'; c.fillText(label, x, y - 46 * s); }
  rect(c, x + w / 2 - 3 * s, top, 3 * s, y - top, 'rgba(0,0,0,.25)');
}
const parking = {
  id: 'parking', cam: 'CAM 06', name: 'B2 주차장', dark: 0.58,
  lights: [{ x: 210, y: 100, r: 230 }, { x: 450, y: 120, r: 210 }, { x: 330, y: 300, r: 210 }],
  lamps: [lamp(168, 25, 30, 'rgba(255,255,240,.4)'), lamp(471, 25, 30, 'rgba(255,255,240,.4)'), lamp(185, 68, 18), lamp(428, 68, 18)],
  base(c) {
    shell(c, bP, { ceil: ['#252623', '#3a3b36'], side: ['#4c4d47', '#383934'], wall: ['#40413b', '#32332e'], floor: ['#3f403b', '#1f201d'] },
      { floor: 'concrete', wall: 'concrete', ceil: 'concrete' }, { frep: 3, wrep: 2, crep: 2, bsize: 200 });
    // 천장 배관
    for (const [y0, y1, w, col] of [[30, 152, 5, '#5a5c58'], [44, 156, 3, '#7a6a3a']]) {
      ln(c, 0, y0, bP.x + 60, y1 - 8, col, w); ln(c, 0, y0 - 1, bP.x + 60, y1 - 9, 'rgba(255,255,240,.2)', 1);
    }
    for (const t of [0.15, 0.45, 0.72]) {
      const a = wp(bP, 'L', t, 1), b2 = wp(bP, 'R', t, 1), s = depthScale(bP, t);
      for (const k of [0.25, 0.7]) fixture(c, a[0] + (b2[0] - a[0]) * k, a[1] + 4 * s, 60 * s, 4 * s);
    }
    c.save(); c.globalAlpha = 0.55;
    for (const u of [0.05, 0.2, 0.8, 0.95]) { const a = P(u, 0.05), b2 = P(u, 0.9); ln(c, a[0], a[1], b2[0], b2[1], '#d8d6c8', 1.6); }
    for (let k = 0; k < 7; k++) { const a = P(0.5, k * 0.14), b2 = P(0.5, k * 0.14 + 0.07); ln(c, a[0], a[1], b2[0], b2[1], '#c9a63a', 2.2); }
    c.restore();
    for (const [u, t, r] of [[0.35, 0.5, 30], [0.62, 0.3, 18], [0.2, 0.75, 14]]) { const [x, y] = P(u, t); ell(c, x, y, r * depthScale(bP, t), r * 0.22 * depthScale(bP, t), 'rgba(10,10,8,.35)'); }
    c.fillStyle = '#cfcbb4'; c.font = 'bold 14px sans-serif'; c.textAlign = 'center'; c.fillText('B2 - C', 320, 180);
  },
  objects: [
    { id: 'p1', z: P(0.12, 0.42)[1], draw: (c) => pillar(c, 0.12, 0.42, 'C-2') },
    { id: 'p2', z: P(0.86, 0.55)[1], draw: (c) => pillar(c, 0.86, 0.55, 'C-3') },
    { id: 'p3', z: P(0.3, 0.85)[1], draw: (c) => pillar(c, 0.3, 0.85) },
    { id: 'car', z: P(0.32, 0.4)[1], miss: true, alt: true, draw(c, alt) {
      const [x, y] = P(0.32, 0.4);
      shadow(c, x, y + 2, 72, 8, 0.75);
      ell(c, x - 50, y - 1, 9, 6, '#080808'); ell(c, x + 50, y - 1, 9, 6, '#080808');
      c.beginPath(); c.moveTo(x - 64, y - 6); c.lineTo(x - 66, y - 30); c.quadraticCurveTo(x - 64, y - 42, x - 50, y - 44); c.lineTo(x + 50, y - 44);
      c.quadraticCurveTo(x + 64, y - 42, x + 66, y - 30); c.lineTo(x + 64, y - 6); c.closePath();
      c.fillStyle = lg(c, x - 66, 0, x + 66, 0, '#2a2e33', '#5d646c', '#6e757d', '#3a4046'); c.fill();
      c.beginPath(); c.moveTo(x - 46, y - 44); c.quadraticCurveTo(x - 40, y - 66, x - 30, y - 68); c.lineTo(x + 30, y - 68); c.quadraticCurveTo(x + 40, y - 66, x + 46, y - 44); c.closePath();
      c.fillStyle = lg(c, 0, y - 68, 0, y - 44, '#4a5058', '#2e3238'); c.fill();
      c.beginPath(); c.moveTo(x - 40, y - 46); c.quadraticCurveTo(x - 35, y - 62, x - 28, y - 64); c.lineTo(x + 28, y - 64); c.quadraticCurveTo(x + 35, y - 62, x + 40, y - 46); c.closePath();
      c.fillStyle = alt ? lg(c, 0, y - 64, 0, y - 46, '#9a9682', '#5a5848') : lg(c, 0, y - 64, 0, y - 46, '#1c2024', '#0a0c0e'); c.fill();
      c.save(); c.globalAlpha = 0.12; poly(c, [x - 30, y - 63, x - 12, y - 63, x - 26, y - 47, x - 38, y - 47], '#fff'); c.restore();
      ln(c, x - 64, y - 36, x + 64, y - 36, 'rgba(255,255,255,.18)', 1);
      for (const d of [-1, 1]) {
        poly(c, [x + 62 * d, y - 38, x + 42 * d, y - 38, x + 42 * d, y - 30, x + 63 * d, y - 28], alt ? '#ff6a58' : '#5a1c18');
        if (alt) { c.save(); c.globalCompositeOperation = 'screen'; ell(c, x + 52 * d, y - 33, 34, 16, 'rgba(255,80,60,.3)'); c.restore(); }
      }
      rr(c, x - 17, y - 26, 34, 10, 1, lg(c, 0, y - 26, 0, y - 16, '#e8e4d4', '#bcb8a8'));
      c.fillStyle = '#1a1a1a'; c.font = 'bold 6.5px sans-serif'; c.textAlign = 'center'; c.fillText('12가 3456', x, y - 18.5);
      rr(c, x - 66, y - 10, 132, 7, 3, lg(c, 0, y - 10, 0, y - 3, '#2a2c2e', '#111213'));
    } },
    { id: 'cone', z: P(0.62, 0.28)[1], miss: true, alt: true, draw(c, alt) { const [x, y] = P(0.62, 0.28); cone(c, x, y, 1.1, alt); } },
    { id: 'cart', z: P(0.84, 0.14)[1], az: P(0.56, 0.62)[1], alt: true, draw(c, alt) {
      const [x, y] = alt ? P(0.56, 0.62) : P(0.84, 0.14), s = alt ? 0.6 : 1.1;
      c.save(); c.translate(x, y); c.scale(s, s); shadow(c, 0, 2, 32, 5, 0.5);
      const m = 'rgba(190,192,186,.9)';
      poly(c, [-27, -46, 27, -46, 23, -14, -23, -14], 'rgba(150,152,146,.12)');
      c.strokeStyle = m; c.lineWidth = 1.8; c.strokeRect(-27, -46, 54, 32);
      for (let i = -21; i < 27; i += 6) ln(c, i, -46, i * 0.92, -14, 'rgba(190,192,186,.55)', 0.8);
      for (let j = -40; j < -14; j += 6) ln(c, -27, j, 27, j, 'rgba(190,192,186,.4)', 0.6);
      ln(c, -24, -14, -22, -3, m, 2); ln(c, 24, -14, 22, -3, m, 2); ln(c, 27, -46, 36, -56, m, 2); ln(c, 33, -56, 39, -56, '#a02a22', 3);
      ell(c, -21, 0, 4, 3, '#0e0e0e'); ell(c, 21, 0, 4, 3, '#0e0e0e'); c.restore();
    } },
  ],
  extras: [
    ex('balloon', P(0.45, 0.45)[1], (c) => { const [x, y] = P(0.45, 0.45); balloon(c, x, y - 72, 1.04); }),
    ex('suitcase', P(0.5, 0.25)[1], (c) => { const [x, y] = P(0.5, 0.25); suitcase(c, x, y, 0.95); }),
    ex('doll', P(0.66, 0.55)[1], (c) => { const [x, y] = P(0.66, 0.55); doll(c, x, y, 1.16); }),
  ],
  figures: [
    { x: P(0.86, 0.6)[0] + 18, y: P(0.86, 0.6)[1], s: 0.48, nx: 410, ny: 356, ns: 1.4 },
    { x: P(0.5, 0.75)[0], y: P(0.5, 0.75)[1], s: 0.4, nx: 300, ny: 356, ns: 1.4 },
  ],
};

// ───────────────────────── CAM 07 감시실 (셋째 밤 2시 이후에만 나타남)
const bR = { x: 150, y: 64, w: 340, h: 176 };
const security = {
  id: 'security', cam: 'CAM 07', name: '감시실', dark: 0.68,
  lights: [{ x: 320, y: 220, r: 240 }],
  lamps: [lamp(233, 213, 30, 'rgba(170,220,215,.2)'), lamp(317, 213, 30, 'rgba(170,220,215,.2)'), lamp(401, 213, 30, 'rgba(170,220,215,.2)'), lamp(323, 101, 18, 'rgba(255,90,60,.4)')],
  gloss: [{ x: 320, y: 300, w: 110, h: 20, a: 0.1 }],
  base(c) {
    shell(c, bR, { ceil: ['#20211f', '#30312d'], side: ['#4d4e48', '#3c3d38'], wall: ['#53544d', '#41423c'], floor: ['#373833', '#1c1d1a'] },
      { floor: 'lino', wall: 'plaster', ceil: 'panel' }, { frep: 4, crep: 4 });
    baseboard(c, bR, '#1e1e1b');
    frame(c, 186, 108, 42, 56, '#b0a990'); for (let i = 0; i < 6; i++) rect(c, 192, 116 + i * 7, 30 - (i % 2) * 8, 2, '#4a463c');
    rr(c, 298, 90, 50, 22, 2, '#121211'); c.fillStyle = '#e04a34'; c.font = 'bold 13px monospace'; c.textAlign = 'center'; c.fillText('04:13', 323, 106);
  },
  objects: [
    { id: 'door', z: 0, alt: true, draw: (c, alt) => doorFront(c, 450, 144, 36, 96, { col: '#5c5a52', open: alt, win: true }) },
    { id: 'desk', z: 280, draw(c) {
      shadow(c, 320, 290, 220, 12, 0.6);
      poly(c, [120, 246, 520, 246, 548, 280, 92, 280], lg(c, 0, 246, 0, 280, '#4a453b', '#6d665a'));
      rect(c, 92, 280, 456, 16, lg(c, 0, 280, 0, 296, '#2e2b25', '#1a1916')); ln(c, 92, 280, 548, 280, 'rgba(255,250,235,.2)', 1);
      for (let i = 0; i < 3; i++) {
        const x = 196 + i * 84;
        rect(c, x + 33, 240, 8, 7, '#0e0f0f');
        rr(c, x, 188, 74, 52, 2, lg(c, 0, 188, 0, 240, '#202223', '#0c0d0d'));
        rect(c, x + 4, 192, 66, 42, '#3c5654');
        c.save(); c.globalAlpha = 0.5; for (let k = 0; k < 4; k++) rect(c, x + 6 + (k % 2) * 32, 194 + (k >> 1) * 19, 30, 17, lg(c, 0, 194 + (k >> 1) * 19, 0, 211 + (k >> 1) * 19, '#a6c6c0', '#5e7e78')); c.restore();
        c.save(); c.globalAlpha = 0.08; poly(c, [x + 4, 192, x + 40, 192, x + 22, 234, x + 4, 234], '#fff'); c.restore();
      }
      rr(c, 250, 254, 70, 12, 2, '#1a1a1a'); for (let k = 0; k < 4; k++) rect(c, 254 + k * 16, 257, 13, 2, '#333');
    } },
    { id: 'mug', z: 290, miss: true, draw(c) {
      shadow(c, 478, 262, 9, 2, 0.5);
      rect(c, 470, 246, 14, 16, lg(c, 470, 0, 484, 0, '#7a7468', '#d8d2c2', '#948e80')); ell(c, 477, 246, 7, 1.6, '#c8c2b2'); ell(c, 477, 246, 5.6, 1.1, '#20160f');
      c.beginPath(); c.arc(485, 253, 3.5, -1.4, 1.4); c.strokeStyle = '#b8b2a2'; c.lineWidth = 1.8; c.stroke();
    } },
    { id: 'you', z: 330, miss: true, draw(c) {
      officeChair(c, 320, 362, 1.25);
      soft(c, 4, 'rgba(10,10,9,.95)', (k) => { k.beginPath(); k.moveTo(288, 330); k.quadraticCurveTo(286, 296, 304, 288); k.lineTo(336, 288); k.quadraticCurveTo(354, 296, 352, 330); k.closePath(); k.ellipse(320, 270, 14, 17, 0, 0, Math.PI * 2); k.fill(); });
      c.beginPath(); c.moveTo(290, 330); c.quadraticCurveTo(288, 298, 305, 290); c.lineTo(335, 290); c.quadraticCurveTo(352, 298, 350, 330); c.closePath();
      c.fillStyle = lg(c, 0, 288, 0, 330, '#1e1f1d', '#0e0f0e'); c.fill();
      ell(c, 320, 270, 13.5, 16.5, rg(c, 316, 262, 2, 18, '#252421', '#0c0c0b'));
      ell(c, 320, 286, 6, 3, '#0e0e0d');
      ell(c, 313, 262, 5, 3, 'rgba(150,200,195,.08)');
    } },
  ],
  extras: [ex('doll', 290, (c) => doll(c, 160, 262, 1.6))],
  figures: [{ x: 468, y: 240, s: 0.68, nx: 372, ny: 326, ns: 1.25, tilt: 0.25 }],
};

export const ROOMS = [lobby, corridor, office, storage, stair, parking, security];
