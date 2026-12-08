// 카메라(방) 정의. 방 하나 = 배경(base) + 이상 현상이 걸릴 수 있는 물체/추가물/인물 위치.
// objects: miss(사라질 수 있음), alt(변화 상태가 있음), z(깊이 정렬용 바닥 y)
import {
  W, H, poly, rect, ell, ln, lg, shell, wp, fp, wquad, quad, floorGrid, ceilLamp, shadow, depthScale,
  plant, box, doll, balloon, shoes, suitcase, bucket, officeChair, cone, frame, mannequin,
} from './draw.js';

const ex = (id, z, draw) => ({ id, z, draw });

// ───────────────────────── CAM 01 로비
const bL = { x: 180, y: 70, w: 280, h: 160 };
const lobby = {
  id: 'lobby', cam: 'CAM 01', name: '1F 로비', dark: 0.5,
  lights: [{ x: 320, y: 70, r: 290 }, { x: 150, y: 120, r: 170 }, { x: 500, y: 120, r: 170 }],
  base(c) {
    shell(c, bL, { ceil: ['#34352f', '#4f5049'], side: ['#6c6a5c', '#7f7c6c'], wall: ['#8d8a79', '#76735f'], floor: ['#56544a', '#34332d'] });
    floorGrid(c, bL, 10, 9, '#111', 0.3);
    ceilLamp(c, 320, 30, 110, 7); ceilLamp(c, 200, 54, 50, 4); ceilLamp(c, 440, 54, 50, 4);
    rect(c, 268, 108, 104, 122, '#1b1d1e');
    rect(c, 272, 112, 46, 118, lg(c, 272, 112, 318, 230, '#0b0d0f', '#15181a'));
    rect(c, 322, 112, 46, 118, lg(c, 322, 112, 368, 230, '#0b0d0f', '#15181a'));
    c.save(); c.globalAlpha = 0.07; poly(c, [280, 112, 300, 112, 285, 230, 272, 230], '#fff'); poly(c, [330, 112, 342, 112, 330, 230, 322, 230], '#fff'); c.restore();
    rect(c, 312, 165, 3, 18, '#9a9a90'); rect(c, 325, 165, 3, 18, '#9a9a90');
    rect(c, 268, 100, 104, 8, '#5b5a52');
    wquad(c, bL, 'R', 0.32, 0.56, 0, 0.62, '#8e908c');
    { const a = wp(bL, 'R', 0.44, 0), b2 = wp(bL, 'R', 0.44, 0.62); ln(c, a[0], a[1], b2[0], b2[1], '#3a3c3a', 1.5); }
    wquad(c, bL, 'R', 0.42, 0.46, 0.66, 0.7, '#c6a050');
    rect(c, 382, 210, 70, 6, '#4a4038'); rect(c, 382, 216, 70, 3, '#2c2620');
    rect(c, 386, 219, 3, 12, '#222'); rect(c, 445, 219, 3, 12, '#222');
    rect(c, 382, 194, 70, 4, '#4a4038');
  },
  objects: [
    { id: 'desk', z: 330, draw(c) {
      poly(c, [10, 252, 236, 264, 236, 334, 10, 318], lg(c, 10, 0, 236, 0, '#4a3f33', '#62543f'));
      poly(c, [10, 252, 236, 264, 256, 250, 34, 240], '#8a785e');
      rect(c, 70, 270, 120, 3, 'rgba(0,0,0,.25)');
      rect(c, 120, 222, 26, 22, '#1d1e1e'); rect(c, 123, 225, 20, 15, '#3d4a45'); rect(c, 130, 244, 6, 5, '#1d1e1e');
    } },
    { id: 'poster', z: 0, alt: true, miss: true, draw(c, alt) {
      c.save(); if (alt) { c.translate(217, 121); c.rotate(Math.PI); c.translate(-217, -121); }
      frame(c, 196, 92, 42, 58, '#c4bca2');
      ell(c, 217, 108, 6, 6, '#3e3a32'); poly(c, [209, 132, 225, 132, 221, 116, 213, 116], '#3e3a32');
      for (let i = 0; i < 3; i++) rect(c, 201, 137 + i * 4, 32 - i * 8, 2, '#6b6452');
      c.restore();
    } },
    { id: 'clock', z: 0, miss: true, draw(c) {
      ell(c, 420, 102, 14, 14, '#2a2622'); ell(c, 420, 102, 12, 12, '#d8d2c0');
      ln(c, 420, 102, 420, 94, '#111', 1.5); ln(c, 420, 102, 426, 104, '#111', 1.5);
    } },
    { id: 'plant', z: 326, az: 290, miss: true, alt: true, draw(c, alt) { alt ? plant(c, 470, 290, 0.95) : plant(c, 566, 326, 1.15); } },
    { id: 'bin', z: 300, alt: true, draw(c, alt) {
      if (alt) { shadow(c, 268, 302, 22, 4); poly(c, [250, 296, 282, 290, 286, 304, 252, 308], '#4b4e4c'); ell(c, 284, 297, 4, 8, '#1a1b1b'); rect(c, 292, 302, 8, 3, '#bab4a0'); rect(c, 300, 309, 6, 3, '#bab4a0'); }
      else { shadow(c, 262, 300, 12, 3); poly(c, [252, 276, 272, 276, 269, 300, 255, 300], '#4b4e4c'); ell(c, 262, 276, 10, 2.5, '#1a1b1b'); }
    } },
    { id: 'umbrella', z: 232, miss: true, draw(c) {
      rect(c, 376, 214, 10, 18, '#3a3d3c'); ln(c, 379, 214, 376, 196, '#2b2030', 2); ln(c, 383, 214, 386, 194, '#1c2a33', 2);
    } },
  ],
  extras: [
    ex('doll', 211, (c) => doll(c, 418, 210, 1.3)),
    ex('balloon', 228, (c, t) => balloon(c, 350, 150, 1.17, t)),
    ex('shoes', 300, (c) => shoes(c, 340, 300, 2.21)),
  ],
  figures: [
    { x: 296, y: 228, s: 0.62, nx: 340, ny: 352, ns: 1.45 },
    { x: 92, y: 250, s: 0.8, nx: 210, ny: 352, ns: 1.35 },
  ],
};

// ───────────────────────── CAM 02 2F 복도
const bC = { x: 288, y: 128, w: 64, h: 82 };
const sideDoor = (c, s, t1, t2, open) => {
  wquad(c, bC, s, t1 - 0.012, t2 + 0.012, 0, 0.7, '#2e2f2b');
  if (open) {
    wquad(c, bC, s, t1, t2, 0, 0.67, '#050606');
    const a = wp(bC, s, t1, 0), b2 = wp(bC, s, t1, 0.67), dx = s === 'L' ? 34 : -34;
    poly(c, [a[0], a[1], a[0] + dx, a[1] - 6, b2[0] + dx, b2[1] + 2, b2[0], b2[1]], '#76786c');
  } else {
    wquad(c, bC, s, t1, t2, 0, 0.67, '#6d6a5c');
    const k = wp(bC, s, t1 + (t2 - t1) * 0.82, 0.32); rect(c, k[0] - 1.5, k[1], 3, 2, '#c4c0b0');
  }
};
const corridor = {
  id: 'corridor', cam: 'CAM 02', name: '2F 복도', dark: 0.52,
  lights: [{ x: 320, y: 30, r: 230 }, { x: 320, y: 110, r: 120 }, { x: 320, y: 330, r: 190 }],
  base(c) {
    shell(c, bC, { ceil: ['#2b2d29', '#474943'], side: ['#74776b', '#4c4f47'], wall: ['#3a3c36', '#2c2e29'], floor: ['#64625a', '#2b2a26'] });
    floorGrid(c, bC, 4, 12, '#000', 0.25);
    for (const t of [0.12, 0.36, 0.56, 0.72, 0.84]) {
      const a = wp(bC, 'L', t, 1), b2 = wp(bC, 'R', t, 1), cx = (a[0] + b2[0]) / 2, w = (b2[0] - a[0]) * 0.18, h = 7 * depthScale(bC, t);
      rect(c, cx - w / 2, a[1] + 2, w, h, '#efeee2');
    }
    for (const s of ['L', 'R']) wquad(c, bC, s, 0, 1, 0, 0.05, 'rgba(0,0,0,.35)');
    sideDoor(c, 'L', 0.14, 0.32, false); sideDoor(c, 'L', 0.52, 0.62, false); sideDoor(c, 'L', 0.76, 0.82, false);
    sideDoor(c, 'R', 0.62, 0.71, false);
    rect(c, 306, 150, 28, 60, '#141514'); rect(c, 318, 150, 2, 60, '#333');
    rect(c, 310, 134, 20, 8, '#1f6b3e'); rect(c, 313, 136, 6, 4, '#c9f1d4');
  },
  objects: [
    { id: 'door', z: 0, alt: true, draw: (c, alt) => sideDoor(c, 'R', 0.22, 0.4, alt) },
    { id: 'ext', z: 296, az: 312, miss: true, alt: true, draw(c, alt) {
      if (alt) { shadow(c, 300, 314, 20, 4); poly(c, [282, 312, 314, 300, 318, 309, 286, 320], '#9c2c22'); rect(c, 314, 300, 7, 6, '#222'); return; }
      const p = wp(bC, 'L', 0.38, 0.28); rect(c, p[0] - 2, p[1] - 30, 14, 34, '#9c2c22'); rect(c, p[0] + 1, p[1] - 36, 8, 6, '#222'); rect(c, p[0] - 2, p[1] - 22, 14, 4, '#d8d0b8');
    } },
    { id: 'sign', z: 262, miss: true, draw(c) {
      const [x, y] = fp(bC, 0.72, 0.36); shadow(c, x, y, 12, 3);
      poly(c, [x - 10, y, x - 3, y - 30, x + 3, y - 30, x + 10, y], '#c9a32c'); poly(c, [x - 5, y - 10, x + 5, y - 10, x + 3, y - 18, x - 3, y - 18], '#2a2a22');
    } },
    { id: 'can', z: 250, az: 300, alt: true, draw(c, alt) {
      const [x, y] = alt ? fp(bC, 0.55, 0.22) : fp(bC, 0.1, 0.5), s = alt ? 1 : 0.65;
      shadow(c, x, y, 12 * s, 3 * s); poly(c, [x - 10 * s, y - 28 * s, x + 10 * s, y - 28 * s, x + 8 * s, y, x - 8 * s, y], '#3f4846'); ell(c, x, y - 28 * s, 10 * s, 2.4 * s, '#151817');
    } },
    { id: 'board', z: 0, miss: true, draw(c) {
      wquad(c, bC, 'L', 0.64, 0.74, 0.32, 0.56, '#7b6448');
      wquad(c, bC, 'L', 0.655, 0.69, 0.36, 0.5, '#d4cdb6'); wquad(c, bC, 'L', 0.7, 0.725, 0.38, 0.52, '#c7b9a0');
    } },
  ],
  extras: [
    ex('suitcase', 245, (c) => { const [x, y] = fp(bC, 0.5, 0.45); suitcase(c, x, y, 0.9); }),
    ex('doll', 236, (c) => { const [x, y] = fp(bC, 0.9, 0.56); doll(c, x, y, 1.16); }),
    ex('shoes', 330, (c) => { const [x, y] = fp(bC, 0.48, 0.12); shoes(c, x, y, 2.08); }),
  ],
  figures: [
    { x: 320, y: 209, s: 0.4, nx: 320, ny: 356, ns: 1.45 },
    { x: 250, y: 232, s: 0.55, nx: 300, ny: 356, ns: 1.4 },
  ],
};

// ───────────────────────── CAM 03 사무실
const bO = { x: 150, y: 60, w: 340, h: 180 };
const desk = (c, pts, front) => { poly(c, pts, '#857c6c'); poly(c, front, '#4c463c'); };
const office = {
  id: 'office', cam: 'CAM 03', name: '3F 사무실', dark: 0.55,
  lights: [{ x: 250, y: 40, r: 230 }, { x: 430, y: 40, r: 230 }, { x: 300, y: 330, r: 240 }],
  base(c) {
    shell(c, bO, { ceil: ['#41423d', '#5b5c55'], side: ['#7a7b6f', '#5f6057'], wall: ['#8d8e82', '#74756a'], floor: ['#434543', '#272928'] });
    floorGrid(c, bO, 8, 7, '#000', 0.12);
    for (const x of [250, 430]) { rect(c, x - 60, 22, 120, 14, '#2d2e2a'); rect(c, x - 56, 24, 112, 10, '#eceadc'); }
    rect(c, 166, 80, 128, 94, '#25231f'); rect(c, 170, 84, 120, 86, '#0c0f13');
    ell(c, 200, 150, 1, 1, '#c8b070'); ell(c, 252, 140, 1, 1, '#c8b070'); ell(c, 274, 156, 1, 1, '#c8b070');
    c.save(); c.globalAlpha = 0.55; for (let y = 86; y < 150; y += 5) rect(c, 170, y, 120, 2, '#8b8d84'); c.restore();
    ln(c, 288, 84, 288, 160, '#ccc', 0.6);
    rect(c, 456, 160, 40, 82, '#5c5f5c'); rect(c, 456, 186, 40, 1.5, '#2c2e2c'); rect(c, 456, 212, 40, 1.5, '#2c2e2c');
    for (const y of [172, 198, 224]) rect(c, 471, y, 10, 2, '#bbb');
  },
  objects: [
    { id: 'desk1', z: 283, draw(c) { desk(c, [36, 252, 282, 252, 304, 284, 22, 284], [22, 284, 304, 284, 304, 298, 22, 298]); rect(c, 30, 298, 6, 30, '#333'); rect(c, 292, 298, 6, 30, '#333'); } },
    { id: 'desk2', z: 276, draw(c) { desk(c, [372, 246, 604, 246, 630, 276, 362, 276], [362, 276, 630, 276, 630, 290, 362, 290]); rect(c, 368, 290, 6, 30, '#333'); rect(c, 618, 290, 6, 30, '#333'); } },
    { id: 'board', z: 0, alt: true, draw(c, alt) {
      rect(c, 340, 88, 112, 66, '#3a3a36'); rect(c, 343, 91, 106, 60, '#d9dbd2');
      if (alt) { c.beginPath(); c.ellipse(396, 121, 30, 14, 0, 0, Math.PI * 2); c.strokeStyle = '#7a1e1a'; c.lineWidth = 2.5; c.stroke(); ell(c, 396, 121, 8, 8, '#4a1210'); }
      else { for (let i = 0; i < 4; i++) rect(c, 352, 100 + i * 10, 60 - i * 9, 2, '#3a5a8a'); rect(c, 420, 112, 20, 20, 'rgba(58,90,138,.35)'); }
    } },
    { id: 'monitor1', z: 251, miss: true, draw(c) { rect(c, 112, 204, 76, 46, '#1a1c1c'); rect(c, 116, 208, 68, 38, '#2b3532'); rect(c, 144, 250, 10, 4, '#1a1c1c'); } },
    { id: 'monitor2', z: 245, alt: true, draw(c, alt) {
      rect(c, 452, 200, 70, 44, '#1a1c1c'); rect(c, 456, 204, 62, 36, alt ? '#a9c4c8' : '#222a28'); rect(c, 482, 244, 10, 3, '#1a1c1c');
      if (alt) { c.save(); c.globalAlpha = 0.2; ell(c, 487, 222, 70, 40, '#cfe8ea'); c.restore(); }
    } },
    { id: 'mug', z: 252, miss: true, draw(c) { rect(c, 232, 234, 15, 17, '#c8c0b0'); c.beginPath(); c.arc(248, 244, 4, -1.4, 1.4); c.strokeStyle = '#b8b0a0'; c.lineWidth = 2; c.stroke(); } },
    { id: 'chair', z: 322, az: 306, alt: true, draw(c, alt) { alt ? officeChair(c, 300, 306, 1, true) : officeChair(c, 168, 322, 1.05); } },
    { id: 'drawer', z: 243, alt: true, draw(c, alt) { if (alt) { poly(c, [456, 186, 496, 186, 516, 204, 476, 204], '#8e918d'); rect(c, 476, 204, 40, 14, '#5a5c5a'); rect(c, 490, 208, 12, 3, '#ccc'); } } },
    { id: 'rack', z: 252, miss: true, draw(c) {
      shadow(c, 590, 252, 16, 4); ln(c, 590, 252, 590, 160, '#2a2420', 3); ln(c, 578, 252, 602, 252, '#2a2420', 3);
      poly(c, [580, 164, 600, 164, 604, 222, 576, 222], '#3b3a40'); rect(c, 584, 160, 12, 10, '#2c2b30');
    } },
  ],
  extras: [
    ex('doll', 247, (c) => doll(c, 420, 245, 1.45)),
    ex('balloon', 300, (c, t) => balloon(c, 318, 160, 1.3, t)),
    ex('chair2', 300, (c) => officeChair(c, 430, 300, 0.95, true)),
  ],
  figures: [
    { x: 228, y: 240, s: 0.68, nx: 330, ny: 354, ns: 1.4 },
    { x: 540, y: 248, s: 0.72, nx: 450, ny: 354, ns: 1.35 },
  ],
};

// ───────────────────────── CAM 04 창고
const bS = { x: 214, y: 80, w: 212, h: 160 };
const shelf = (c, s) => {
  for (const t of [0.08, 0.66]) { const a = wp(bS, s, t, 0), b2 = wp(bS, s, t, 0.85); ln(c, a[0], a[1], b2[0], b2[1], '#2a2b29', 3); }
  for (const v of [0.05, 0.32, 0.58, 0.84]) wquad(c, bS, s, 0.08, 0.66, v, v + 0.02, '#4a4c48');
};
const storage = {
  id: 'storage', cam: 'CAM 04', name: 'B1 창고', dark: 0.6,
  lights: [{ x: 320, y: 90, r: 260 }, { x: 330, y: 320, r: 150 }],
  base(c) {
    shell(c, bS, { ceil: ['#262623', '#383834'], side: ['#504e47', '#3c3b36'], wall: ['#59574e', '#45443d'], floor: ['#423f39', '#211f1c'] });
    c.save(); c.globalAlpha = 0.12; ell(c, 280, 300, 70, 12, '#000'); ell(c, 420, 250, 40, 8, '#000'); c.restore();
    rect(c, 296, 156, 50, 84, '#3a3c3a'); rect(c, 336, 196, 4, 8, '#999');
    shelf(c, 'L'); shelf(c, 'R');
    for (const [t, v, col] of [[0.15, 0.06, '#7c6748'], [0.3, 0.06, '#6e5c40'], [0.45, 0.34, '#7c6748'], [0.2, 0.34, '#6b5a43'], [0.38, 0.6, '#7c6748']]) {
      const a = wp(bS, 'L', t, v), s = depthScale(bS, t); box(c, a[0], a[1] + 4, 30 * s, 24 * s, col);
    }
    for (const [t, v] of [[0.14, 0.06], [0.4, 0.06], [0.24, 0.34]]) { const a = wp(bS, 'R', t, v), s = depthScale(bS, t); box(c, a[0] - 34 * s, a[1] + 4, 30 * s, 24 * s, '#76623f'); }
    ln(c, 320, 0, 320, 50, '#111', 1.5); ell(c, 320, 56, 6, 8, '#fff6cf'); rect(c, 316, 46, 8, 5, '#333');
  },
  objects: [
    { id: 'mannequin', z: 282, az: 302, miss: true, alt: true, draw(c, alt) { alt ? mannequin(c, 300, 302, 1.2, -0.35, true) : mannequin(c, 372, 282, 1.05, 0.05); } },
    { id: 'ladder', z: 0, miss: true, draw(c) {
      ln(c, 250, 240, 266, 120, '#8c8577', 3); ln(c, 276, 240, 288, 120, '#8c8577', 3);
      for (let i = 1; i < 8; i++) { const k = i / 8; ln(c, 250 + 16 * k, 240 - 120 * k, 276 + 12 * k, 240 - 120 * k, '#8c8577', 2); }
    } },
    { id: 'boxes', z: 316, miss: true, draw(c) { box(c, 430, 316, 60, 44, '#7d6747'); box(c, 440, 272, 44, 34, '#6c5a3f'); } },
    { id: 'bucket', z: 322, alt: true, draw: (c, alt) => bucket(c, 214, 322, 1.1, alt) },
    { id: 'shelfbox', z: 0, miss: true, draw(c) { const a = wp(bS, 'R', 0.3, 0.6), s = depthScale(bS, 0.3); box(c, a[0] - 34 * s, a[1] + 4, 30 * s, 24 * s, '#8a7450'); } },
  ],
  extras: [
    ex('doll', 244, (c) => doll(c, 352, 243, 1.23)),
    ex('suitcase', 300, (c) => suitcase(c, 272, 300, 0.9)),
    ex('shoes', 334, (c) => shoes(c, 354, 334, 1.69)),
  ],
  figures: [{ x: 320, y: 240, s: 0.56, nx: 320, ny: 356, ns: 1.45 }],
};

// ───────────────────────── CAM 05 계단실
const bT = { x: 230, y: 56, w: 196, h: 190 };
const stair = {
  id: 'stair', cam: 'CAM 05', name: '비상 계단', dark: 0.6,
  lights: [{ x: 330, y: 60, r: 220 }, { x: 330, y: 300, r: 150 }],
  base(c) {
    shell(c, bT, { ceil: ['#2e302d', '#434540'], side: ['#6a6d64', '#53564e'], wall: ['#75786e', '#5d6057'], floor: ['#4f504a', '#2b2c28'] });
    rect(c, 300, 64, 60, 30, '#0e1114'); rect(c, 329, 64, 2, 30, '#3a3c3a');
    rect(c, 236, 128, 186, 14, '#56574f');
    for (let i = 0; i < 9; i++) {
      const y = 302 - i * 19, x0 = 200 + i * 5, x1 = 404 - i * 3;
      rect(c, x0, y - 7, x1 - x0, 7, '#82847a'); rect(c, x0, y, x1 - x0, 12, '#3c3d38'); rect(c, x0, y - 7, x1 - x0, 1.5, '#a3a59a');
    }
    ln(c, 418, 296, 432 - 9 * 3, 130, '#2a2a28', 3);
    for (let i = 0; i < 9; i += 2) { const x = 418 - i * 4, y = 296 - i * 19; ln(c, x, y, x, y - 30, '#2a2a28', 2); }
  },
  objects: [
    { id: 'number', z: 0, alt: true, draw(c, alt) {
      c.fillStyle = '#d8d4c4'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText(alt ? 'B4' : '1F', 268, 116);
    } },
    { id: 'door', z: 0, alt: true, draw(c, alt) {
      wquad(c, bT, 'R', 0.16, 0.44, 0, 0.66, '#3d3f3a');
      if (alt) { wquad(c, bT, 'R', 0.18, 0.42, 0, 0.63, '#040505'); const a = wp(bT, 'R', 0.18, 0), b2 = wp(bT, 'R', 0.18, 0.63); poly(c, [a[0], a[1], a[0] - 50, a[1] - 4, b2[0] - 50, b2[1] + 8, b2[0], b2[1]], '#7a5a3a'); }
      else { wquad(c, bT, 'R', 0.18, 0.42, 0, 0.63, '#7a5a3a'); const k = wp(bT, 'R', 0.2, 0.3); rect(c, k[0], k[1], 4, 3, '#ccc'); }
    } },
    { id: 'hose', z: 0, miss: true, draw(c) { wquad(c, bT, 'L', 0.3, 0.46, 0.32, 0.6, '#8f2a22'); wquad(c, bT, 'L', 0.33, 0.43, 0.36, 0.56, '#5a1a15'); } },
    { id: 'bucket', z: 330, alt: true, draw: (c, alt) => bucket(c, alt ? 250 : 112, alt ? 344 : 330, 1.1) },
    { id: 'broom', z: 318, miss: true, draw(c) { ln(c, 60, 318, 96, 170, '#9a8a6a', 5); poly(c, [42, 334, 78, 334, 68, 312, 52, 312], '#5e5040'); } },
  ],
  extras: [
    ex('doll', 246, (c) => doll(c, 300, 245, 1.23)),
    ex('shoes', 296, (c) => shoes(c, 300, 295, 1.69)),
    ex('balloon', 140, (c, t) => balloon(c, 380, 90, 1.04, t)),
  ],
  figures: [{ x: 300, y: 141, s: 0.42, nx: 330, ny: 354, ns: 1.35 }],
};

// ───────────────────────── CAM 06 지하 주차장
const bP = { x: 110, y: 142, w: 420, h: 58 };
const pillar = (c, u, t) => {
  const [x, y] = fp(bP, u, t), s = depthScale(bP, t), w = 34 * s, top = bP.y * t;
  shadow(c, x, y + 2, w, 4 * s, 0.35);
  rect(c, x - w / 2, top, w, y - top, lg(c, x - w / 2, 0, x + w / 2, 0, '#6d6e66', '#8a8b82', '#55564f'));
  rect(c, x - w / 2, y - 22 * s, w, 10 * s, '#a89a3a'); rect(c, x - w / 2, y - 12 * s, w, 3 * s, '#222');
};
const P = (u, t) => fp(bP, u, t);
const parking = {
  id: 'parking', cam: 'CAM 06', name: 'B2 주차장', dark: 0.6,
  lights: [{ x: 210, y: 90, r: 220 }, { x: 450, y: 110, r: 200 }, { x: 330, y: 300, r: 200 }],
  base(c) {
    shell(c, bP, { ceil: ['#232422', '#383935'], side: ['#484943', '#363732'], wall: ['#3d3e39', '#30312c'], floor: ['#3c3d39', '#1d1e1b'] });
    for (const t of [0.15, 0.45, 0.72]) {
      const a = wp(bP, 'L', t, 1), b2 = wp(bP, 'R', t, 1), s = depthScale(bP, t);
      for (const k of [0.25, 0.7]) { const x = a[0] + (b2[0] - a[0]) * k; rect(c, x - 30 * s, a[1] + 4 * s, 60 * s, 4 * s, '#e8e8dc'); }
    }
    c.save(); c.globalAlpha = 0.5;
    for (const u of [0.05, 0.2, 0.8, 0.95]) { const a = P(u, 0.05), b2 = P(u, 0.9); ln(c, a[0], a[1], b2[0], b2[1], '#d8d6c8', 1.5); }
    for (let k = 0; k < 7; k++) { const a = P(0.5, k * 0.14), b2 = P(0.5, k * 0.14 + 0.07); ln(c, a[0], a[1], b2[0], b2[1], '#c9a63a', 2); }
    c.restore();
    c.fillStyle = '#c9c5ae'; c.font = 'bold 14px sans-serif'; c.textAlign = 'center'; c.fillText('B2 - C', 320, 180);
  },
  objects: [
    { id: 'p1', z: P(0.12, 0.42)[1], draw: (c) => pillar(c, 0.12, 0.42) },
    { id: 'p2', z: P(0.86, 0.55)[1], draw: (c) => pillar(c, 0.86, 0.55) },
    { id: 'p3', z: P(0.3, 0.85)[1], draw: (c) => pillar(c, 0.3, 0.85) },
    { id: 'car', z: P(0.32, 0.4)[1], miss: true, alt: true, draw(c, alt) {
      const [x, y] = P(0.32, 0.4);
      shadow(c, x, y + 2, 70, 7, 0.55);
      poly(c, [x - 64, y - 6, x + 64, y - 6, x + 62, y - 40, x - 62, y - 40], '#4a4f55');
      poly(c, [x - 48, y - 40, x + 48, y - 40, x + 38, y - 64, x - 38, y - 64], '#3a3f45');
      poly(c, [x - 42, y - 42, x + 42, y - 42, x + 34, y - 61, x - 34, y - 61], alt ? '#8a8a76' : '#16191c');
      rect(c, x - 60, y - 34, 18, 8, alt ? '#ff5a4a' : '#6a2622'); rect(c, x + 42, y - 34, 18, 8, alt ? '#ff5a4a' : '#6a2622');
      rect(c, x - 16, y - 24, 32, 9, '#d6d2c0'); rect(c, x - 64, y - 6, 128, 6, '#202224');
      rect(c, x - 58, y, 16, 6, '#111'); rect(c, x + 42, y, 16, 6, '#111');
      if (alt) { c.save(); c.globalAlpha = 0.25; ell(c, x - 51, y - 30, 30, 14, '#ff5a4a'); ell(c, x + 51, y - 30, 30, 14, '#ff5a4a'); c.restore(); }
    } },
    { id: 'cone', z: P(0.62, 0.28)[1], miss: true, alt: true, draw(c, alt) { const [x, y] = P(0.62, 0.28); cone(c, x, y, 1.1, alt); } },
    { id: 'cart', z: P(0.84, 0.14)[1], az: P(0.56, 0.62)[1], alt: true, draw(c, alt) {
      const [x, y] = alt ? P(0.56, 0.62) : P(0.84, 0.14), s = alt ? 0.6 : 1.1;
      c.save(); c.translate(x, y); c.scale(s, s); shadow(c, 0, 2, 30, 5);
      c.strokeStyle = '#9a9c96'; c.lineWidth = 2; c.strokeRect(-26, -44, 52, 30);
      for (let i = -20; i < 26; i += 8) ln(c, i, -44, i, -14, '#9a9c96', 1);
      ln(c, -26, -14, -22, -2, '#9a9c96', 2); ln(c, 26, -14, 22, -2, '#9a9c96', 2); ln(c, 26, -44, 34, -54, '#9a9c96', 2);
      ell(c, -20, 0, 4, 3, '#111'); ell(c, 20, 0, 4, 3, '#111'); c.restore();
    } },
  ],
  extras: [
    ex('balloon', P(0.45, 0.45)[1], (c, t) => { const [x, y] = P(0.45, 0.45); balloon(c, x, y - 72, 1.04, t); ln(c, x, y - 24, x - 2, y - 2, 'rgba(220,220,210,.5)', 0.8); }),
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
  id: 'security', cam: 'CAM 07', name: '감시실', dark: 0.7,
  lights: [{ x: 320, y: 220, r: 230 }],
  base(c) {
    shell(c, bR, { ceil: ['#1f201e', '#2f302c'], side: ['#4a4b45', '#3a3b36'], wall: ['#4f504a', '#3e3f3a'], floor: ['#33342f', '#1a1b18'] });
    frame(c, 190, 110, 40, 54, '#a59f8a'); for (let i = 0; i < 5; i++) rect(c, 196, 118 + i * 8, 28, 2, '#4a463c');
    rect(c, 300, 92, 46, 18, '#1a1a18'); c.fillStyle = '#b8402e'; c.font = 'bold 13px monospace'; c.textAlign = 'center'; c.fillText('04:13', 323, 106);
  },
  objects: [
    { id: 'door', z: 0, alt: true, draw(c, alt) {
      rect(c, 446, 140, 44, 100, '#2a2b28');
      if (alt) { rect(c, 450, 144, 36, 96, '#030303'); poly(c, [450, 144, 432, 150, 432, 240, 450, 240], '#5c5a52'); }
      else { rect(c, 450, 144, 36, 96, '#5c5a52'); rect(c, 454, 190, 5, 4, '#ccc'); }
    } },
    { id: 'desk', z: 280, draw(c) {
      poly(c, [120, 246, 520, 246, 548, 280, 92, 280], '#5d574b'); rect(c, 92, 280, 456, 16, '#3a362f');
      for (let i = 0; i < 3; i++) {
        const x = 196 + i * 84; rect(c, x, 190, 74, 50, '#121313'); rect(c, x + 4, 194, 66, 40, '#4f6f6c');
        c.save(); c.globalAlpha = 0.45; for (let k = 0; k < 4; k++) rect(c, x + 6 + (k % 2) * 32, 196 + (k >> 1) * 19, 30, 17, '#9fc0ba'); c.restore();
        rect(c, x + 33, 240, 8, 6, '#121313');
      }
    } },
    { id: 'mug', z: 290, miss: true, draw(c) { rect(c, 470, 246, 14, 16, '#c8c0b0'); rect(c, 484, 250, 4, 7, '#c8c0b0'); } },
    { id: 'you', z: 330, miss: true, draw(c) {
      officeChair(c, 320, 344, 1.4);
      ell(c, 320, 270, 15, 18, '#0d0d0c');
      poly(c, [290, 330, 350, 330, 346, 296, 334, 286, 306, 286, 294, 296], '#161716');
    } },
  ],
  extras: [ex('doll', 290, (c) => doll(c, 160, 262, 1.6))],
  figures: [{ x: 468, y: 240, s: 0.68, nx: 372, ny: 326, ns: 1.25 }],
};

export const ROOMS = [lobby, corridor, office, storage, stair, parking, security];
