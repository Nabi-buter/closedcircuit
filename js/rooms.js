// 카메라(방) 정의. 실제 건물 치수(미터)로 배치한 3D 장면.
// objects: 이상 현상이 걸릴 수 있는 물체. miss(사라질 수 있음), alt(변화 상태 있음), make(root, R, alt)
// extras: 원래 없던 물체, figures: 정체불명의 인물이 나타나 다가오는 경로(from → to, 바닥 x,z)
// lights: 비어 있지 않으면 정전 이상 현상이 가능하다
import {
  T, M, MAT, grp, mesh, box, slab, cyl, ball, lathe, rod, plane, sign, decal, ctex, shell, troffer, batten, door,
  chair, desk, monitor, keyboard, mug, papers, plant, bin, doll, balloon, shoes, suitcase, bucket, cone, cardboard,
  clock, shelving, sedan, mannequin, seated,
} from './kit.js';

const PI = Math.PI;
const plaster = (c, k = '') => M('plaster' + c + k, { color: c, rough: 0.92, tex: 'plaster', bump: 0.5 });
const concrete = (c) => M('concrete' + c, { color: c, rough: 0.95, tex: 'concrete', bump: 1.2 });
const base = () => M('baseboard', { color: 0x2b2a26, rough: 0.6 });
// 캔버스 글자 도우미
function txt(c, s, x, y, size, col = '#111', weight = 'bold', align = 'center', font = 'sans-serif') {
  c.font = `${weight} ${size}px ${font}`; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
}
function scribble(c, x, y, w, rows, col = '#333', gap = 14) {
  c.strokeStyle = col; c.lineWidth = 2;
  for (let i = 0; i < rows; i++) { c.beginPath(); let xx = x; c.moveTo(xx, y + i * gap); const L = w * (0.5 + ((i * 37) % 10) / 20); while (xx < x + L) { xx += 6; c.lineTo(xx, y + i * gap + Math.sin(xx * 0.7 + i) * 2); } c.stroke(); }
}
// 감시 화면 속 영상(감시실 모니터에 띄운다)
function feedTex(seed) {
  return ctex(256, 144, (c, w, h) => {
    let s = seed; const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    c.fillStyle = '#1d211e'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2e342f'; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.35, h * 0.45); c.lineTo(w * 0.65, h * 0.45); c.lineTo(w, h); c.fill();
    c.fillStyle = '#3d443e'; c.fillRect(w * 0.35, h * 0.2, w * 0.3, h * 0.25);
    for (let i = 0; i < 5; i++) { c.fillStyle = `rgba(150,165,150,${0.15 + r() * 0.2})`; c.fillRect(r() * w, h * 0.5 + r() * h * 0.4, 10 + r() * 30, 6 + r() * 16); }
    c.fillStyle = 'rgba(210,235,210,.9)'; c.font = 'bold 11px monospace'; c.fillText('CAM 0' + (1 + (seed % 6)), 8, 14);
    for (let i = 0; i < 1800; i++) { c.fillStyle = `rgba(255,255,255,${r() * 0.08})`; c.fillRect(r() * w, r() * h, 1, 1); }
  });
}

// ───────────────────────── CAM 01 1F 로비
const lobby = {
  id: 'lobby', cam: 'CAM 01', name: '1F 로비', lights: [1], fog: 0.03, env: 0.1, exposure: 1.05,
  view: { pos: [1.3, 2.95, -0.35], look: [-0.5, 0.8, -8], fov: 62 },
  glimpse: [-3.3, -5.3], // 잠깐 비치는 그것이 서는 자리
  build(root, R) {
    shell(root, 9, 11, 3.2, {
      floor: M('lobbyfloor', { color: 0x8c887c, rough: 0.28, tex: 'tile', bump: 0.3 }),
      ceil: M('ceilpanel', { color: 0xb3b0a5, rough: 0.9, tex: 'panel', bump: 0.4 }),
      wall: plaster(0x9b978a), side: plaster(0x8f8c80),
    }, { base: base(), uv: { floor: 2.4, ceil: 1.2, wall: 2 } });
    // 정문: 유리문 너머로 밤거리
    const outside = ctex(512, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#06080b'); g.addColorStop(0.65, '#0d1013'); g.addColorStop(1, '#16181a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#050607'; c.fillRect(0, h * 0.3, w * 0.3, h * 0.45); c.fillRect(w * 0.72, h * 0.22, w * 0.28, h * 0.55);
      for (let i = 0; i < 9; i++) { c.fillStyle = 'rgba(200,180,120,.35)'; c.fillRect(w * 0.76 + (i % 3) * 30, h * 0.28 + ((i / 3) | 0) * 26, 12, 9); }
      const l = c.createRadialGradient(w * 0.42, h * 0.38, 0, w * 0.42, h * 0.38, 70); l.addColorStop(0, 'rgba(255,215,150,.9)'); l.addColorStop(0.1, 'rgba(255,200,130,.35)'); l.addColorStop(1, 'rgba(255,200,130,0)');
      c.fillStyle = l; c.fillRect(0, 0, w, h); c.fillStyle = '#0a0a0a'; c.fillRect(w * 0.418, h * 0.4, 3, h * 0.45);
    });
    plane(root, R.em(0xffffff, 0.5, { map: outside, keep: true }), 2.7, 2.55, 0, 1.275, -10.985);
    const fr = MAT.alu;
    slab(root, fr, -1.42, 0, -11, -1.32, 2.6, -10.88); slab(root, fr, 1.32, 0, -11, 1.42, 2.6, -10.88);
    slab(root, fr, -1.42, 2.5, -11, 1.42, 2.62, -10.88); slab(root, fr, -0.03, 0, -11, 0.03, 2.5, -10.9);
    for (const k of [-1, 1]) {
      slab(root, fr, k * 0.03, 0, -10.96, k * 1.32, 0.12, -10.9);
      plane(root, MAT.glass, 1.27, 2.4, k * 0.675, 1.3, -10.92).userData.noShadow = true;
      rod(root, MAT.steel, 0.014, [k * 0.12, 0.85, -10.84], [k * 0.12, 1.55, -10.84]);
      rod(root, MAT.steel, 0.008, [k * 0.12, 0.9, -10.9], [k * 0.12, 0.9, -10.84]); rod(root, MAT.steel, 0.008, [k * 0.12, 1.5, -10.9], [k * 0.12, 1.5, -10.84]);
    }
    sign(root, 1.6, 0.26, 300, (c, w, h) => { c.fillStyle = '#4b4a44'; c.fillRect(0, 0, w, h); txt(c, 'SEWON  B', w / 2, h / 2 + 2, h * 0.62, '#d9d4c2', 'bold', 'center', 'Georgia, serif'); }, 0, 2.86, -10.985);
    decal(root, 2.6, 1.4, 120, (c, w, h) => { c.fillStyle = '#1b1c1b'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a2b29'; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 20); }, 0, -10.1, 0, { rough: 1 });
    // 안내 데스크(왼쪽 벽 쪽, 방 안을 향함)
    const dk = grp(root, -3.05, 0, -4.3);
    const veneer = M('veneer', { color: 0x5a4532, rough: 0.5, tex: 'wood', bump: 0.2 });
    slab(dk, veneer, 0.6, 0, -1.9, 0.72, 1.08, 1.9);
    slab(dk, M('counter', { color: 0x9a948a, rough: 0.3, tex: 'concrete', bump: 0.15 }), 0.52, 1.08, -1.95, 0.86, 1.13, 1.95);
    slab(dk, veneer, -1.45, 0, -1.9, 0.72, 1.08, -1.78);
    slab(dk, M('desktop2', { color: 0x6a645a, rough: 0.5 }), -0.3, 0.72, -1.78, 0.6, 0.75, 1.8);
    slab(dk, M('kick', { color: 0x1c1a17, rough: 0.7 }), 0.72, 0, -1.9, 0.74, 0.1, 1.9);
    monitor(R, dk, 0.15, 0.75, -0.4, PI / 2 + 0.25, { on: true, color: 0x8fa7c0, ei: 0.7 });
    keyboard(dk, 0.0, 0.75, -0.2, -PI / 2 + 0.1);
    papers(dk, 0.7, 1.13, 0.8, 5, 0.2);
    chair(dk, -0.45, 0.1, -PI / 2 - 0.3);
    const lp = grp(dk, 0.2, 0.75, 1.2); cyl(lp, MAT.plastic, 0.07, 0.08, 0.02, 0, 0, 0); rod(lp, MAT.plastic, 0.01, [0, 0.02, 0], [0.05, 0.4, 0]); rod(lp, MAT.plastic, 0.01, [0.05, 0.4, 0], [0.2, 0.45, 0]);
    lathe(lp, R.em(0xffe3b0, 1.2, { base: 0x333333 }), [[0, 0], [0.07, -0.08], [0.075, -0.09], [0, -0.06]], 0.22, 0.47, 0, 16);
    R.spot(-2.83, 1.15, -3.1, { i: 3, color: 0xffd9a0, angle: 0.9, tx: -2.9, ty: 0, tz: -3.1 });
    R.glow(root, -2.83, 1.17, -3.1, 0.3, 0xffd9a0, 0.4);
    // 엘리베이터(오른쪽 벽)
    const el = grp(root, 4.5, 0, -7.3, -PI / 2);
    slab(el, M('elevin', { color: 0x1a1b1b, rough: 0.5 }), -0.6, 0, 0.06, 0.6, 2.2, 0.065);
    for (const k of [-1, 1]) slab(el, M('elevdoor', { color: 0xb4b8b5, rough: 0.38, metal: 0.45, tex: 'metal', bump: 0.1 }), k * 0.005, 0, 0.062, k * 0.59, 2.18, 0.08);
    slab(el, MAT.steel, 0.95, 1.0, 0, 1.1, 1.3, 0.025);
    for (const y of [1.1, 1.2]) cyl(el, R.em(0xffcf80, 0.6), 0.016, 0.016, 0.01, 1.025, y, 0.03, 12, { rx: PI / 2 });
    sign(el, 0.3, 0.1, 200, (c, w, h) => { c.fillStyle = '#050505'; c.fillRect(0, 0, w, h); txt(c, '▲ 1', w / 2, h / 2 + 1, h * 0.7, '#ff5a36'); }, 0, 2.45, 0.008, 0, { glow: 0.9 });
    slab(el, M('elevframe', { color: 0x8e918f, rough: 0.35, metal: 0.4 }), -0.75, 0, 0, 0.75, 2.35, 0.06);
    // 층별 안내판(엘리베이터 옆)
    sign(root, 0.62, 0.86, 300, (c, w, h) => {
      c.fillStyle = '#2b2d2b'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9d4c2'; c.fillRect(0, 0, w, h * 0.14); txt(c, '층별 안내', w / 2, h * 0.075, h * 0.08, '#222');
      [['5F', '대표 사무실'], ['4F', '회의실'], ['3F', '사무실'], ['2F', '자료실'], ['1F', '로비 · 관리실'], ['B1', '창고'], ['B2', '주차장']].forEach(([f, n], i) => { const y = h * (0.22 + i * 0.11); txt(c, f, w * 0.16, y, h * 0.06, '#e6e1cf', 'bold', 'center'); txt(c, n, w * 0.3, y, h * 0.05, '#bfbaa8', 'normal', 'left'); c.fillStyle = '#3c3f3c'; c.fillRect(w * 0.06, y + h * 0.05, w * 0.88, 2); });
    }, 4.495, 1.55, -5.75, -PI / 2);
    // 대기 벤치(오른쪽 벽)
    const bn = grp(root, 4.05, 0, -3.8, -PI / 2);
    for (const k of [-0.75, 0.75]) { slab(bn, MAT.dsteel, k - 0.025, 0, -0.2, k + 0.025, 0.42, 0.2); slab(bn, MAT.dsteel, k - 0.025, 0.42, -0.24, k + 0.025, 0.85, -0.2); }
    for (let i = 0; i < 4; i++) slab(bn, MAT.wood, -0.95, 0.42, -0.2 + i * 0.11, 0.95, 0.45, -0.12 + i * 0.11);
    for (let i = 0; i < 3; i++) slab(bn, MAT.wood, -0.95, 0.55 + i * 0.1, -0.24, 0.95, 0.62 + i * 0.1, -0.21);
    // 조명
    for (const [x, z, sh] of [[-2, -3, true], [2, -3, false], [-2, -7.2, false], [2, -7.2, true], [0, -9.8, false]]) troffer(R, root, x, 3.2, z, 1.2, 0.6, { shadow: sh, i: 24 });
  },
  objects: [
    // ── 나이트메어: 돌려 봐야 보이는 곳(왼쪽 벽 앞쪽: 자판기, 오른쪽 벽 앞쪽: 우편함·AED)
    { id: 'vending', size: false, alt: true, nm: true, tint: 0x2a8a4a, make(root, R, alt) {
      const g = alt ? grp(root, -3.75, 0, -1.9, PI / 2 + 0.35) : grp(root, -4.08, 0, -1.6, PI / 2);
      box(g, M('vend', { color: 0xa83228, rough: 0.4, metal: 0.2 }), 0.9, 1.85, 0.75, 0, 0, 0, { r: 0.02 });
      slab(g, R.em(0xe8f0e0, 0.55), -0.4, 0.75, 0.376, 0.18, 1.7, 0.38);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) box(g, M('vcan' + (i + j) % 3, { color: [0xc23a2a, 0x2a5aa8, 0xd8d0b0][(i + j) % 3], rough: 0.3 }), 0.08, 0.13, 0.04, -0.33 + j * 0.15, 0.8 + i * 0.22, 0.36);
      box(g, MAT.black, 0.5, 0.18, 0.04, -0.1, 0.18, 0.37); box(g, MAT.plastic, 0.12, 0.3, 0.03, 0.3, 1.0, 0.38);
      return g;
    } },
    { id: 'mailbox', size: false, alt: true, nm: true, tint: 0x2a6ad0, make(root, R, alt) {
      const g = grp(root, 4.48, 1.15, -1.5, -PI / 2), m = M('mail', { color: 0x9a9890, rough: 0.4, metal: 0.5, tex: 'metal', bump: 0.1 });
      box(g, m, 0.9, 0.6, 0.25, 0, 0, 0.12);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const ox = -0.33 + j * 0.22, oy = 0.06 + i * 0.19; if (alt && i === 1 && j === 2) { const d = grp(g, ox - 0.1, oy, 0.25, -1.3); box(d, m, 0.2, 0.16, 0.01, 0.1, 0, 0); slab(g, MAT.black, ox - 0.09, oy + 0.01, 0.2, ox + 0.09, oy + 0.15, 0.245); ball(g, MAT.paper, 0.05, ox, oy + 0.04, 0.24, 1.4, 0.3, 1, 6); } else { box(g, M('mailslot', { color: 0x3a3a38, rough: 0.5 }), 0.18, 0.012, 0.005, ox, oy + 0.12, 0.25); } }
      return g;
    } },
    { id: 'aed', miss: true, nm: true, tint: 0xb03030, make(root) {
      const g = grp(root, 4.48, 1.15, -2.55, -PI / 2); box(g, M('aedbox', { color: 0x2a7a4a, rough: 0.4 }), 0.42, 0.46, 0.16, 0, 0, 0.08, { r: 0.015 });
      sign(g, 0.3, 0.12, 300, (c, w, h) => { c.fillStyle = '#e8f0e8'; c.fillRect(0, 0, w, h); txt(c, 'AED', w / 2, h / 2 + 2, h * 0.7, '#1a5a32'); }, 0, 0.3, 0.161);
      return g;
    } },
    { id: 'poster', miss: true, alt: true, tint: 0x3a6ad0, make(root, R, alt) {
      return sign(root, 0.7, 0.98, 300, (c, w, h) => {
        c.fillStyle = '#d8d0b8'; c.fillRect(0, 0, w, h); c.fillStyle = '#7a2a22'; c.fillRect(10, 10, w - 20, 40);
        txt(c, '비상 대피 안내도', w / 2, 31, 22, '#efe8d8');
        c.strokeStyle = '#4b5a3f'; c.lineWidth = 3; c.strokeRect(24, 70, w - 48, h * 0.5);
        c.beginPath(); c.moveTo(24, 150); c.lineTo(w - 24, 150); c.moveTo(w / 2, 70); c.lineTo(w / 2, 150); c.stroke();
        c.fillStyle = '#3d7a45'; c.beginPath(); c.moveTo(w - 50, 190); c.lineTo(w - 30, 200); c.lineTo(w - 50, 210); c.fill();
        c.fillStyle = '#b4271e'; c.beginPath(); c.arc(70, 120, 7, 0, 7); c.fill();
        scribble(c, 24, h * 0.73, w - 48, 4, '#6b6452', 15);
      }, -2.9, 1.6, -10.985, 0, { rz: alt ? PI : 0 });
    } },
    { id: 'clock', miss: true, make: (root) => clock(root, 2.6, 2.4, -11, 0, 0.22) },
    { id: 'plant', miss: true, alt: true, tint: 0xa02a2a, make: (root, R, alt) => (alt ? plant(root, 1.2, -6.2, 1.15) : plant(root, 3.85, -9.9, 1.25)) },
    { id: 'bin', alt: true, tint: 0x2a8a4a, make: (root, R, alt) => bin(root, -2.05, -5.4, alt) },
    { id: 'umbrella', miss: true, tint: 0xc0a020, make(root) {
      const g = grp(root, 1.85, 0, -10.55);
      lathe(g, MAT.dsteel, [[0, 0], [0.13, 0], [0.13, 0.5], [0.125, 0.5], [0.125, 0.01], [0, 0.01]], 0, 0, 0, 20);
      const cols = [0x1a1f2b, 0x3a1a1a, 0x1c1c1c];
      cols.forEach((col, i) => {
        const a = i * 2.1, x = Math.sin(a) * 0.05, z = Math.cos(a) * 0.05, u = grp(g, x, 0.02, z); u.rotation.set(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12);
        lathe(u, M('umb' + col, { color: col, rough: 0.7 }), [[0.004, 0], [0.03, 0.15], [0.045, 0.55], [0.03, 0.75], [0.004, 0.8]], 0, 0, 0, 10);
        rod(u, MAT.plastic, 0.007, [0, 0.8, 0], [0, 0.92, 0]);
        lathe(u, M('handle', { color: 0x3a2a1c, rough: 0.5 }), [[0.012, 0], [0.012, 0.06]], 0, 0.92, 0, 8);
      });
      return g;
    } },
  ],
  extras: [
    { id: 'umbrella2', nm: true, make(root) { const g = grp(root, -3.5, 0.02, -2.6, 0.6); g.rotation.z = 1.35; lathe(g, M('umbo', { color: 0x2a2f3a, rough: 0.6, side: T.DoubleSide }), [[0, 0.5], [0.3, 0.38], [0.48, 0.25], [0.5, 0.22]], 0, 0, 0, 8); rod(g, MAT.plastic, 0.008, [0, 0.5, 0], [0, -0.3, 0]); return g; } },
    { id: 'doll', make: (root) => doll(root, 3.95, 0.45, -4.55, -PI / 2 + 0.3, 1.15) },
    { id: 'balloon', make: (root, R) => balloon(R, root, 1.35, 2.15, -6.1, 1.4) },
    { id: 'shoes', make: (root) => shoes(root, 0.45, -3.4, 0.1) },
  ],
  figures: [
    { from: [0.0, -10.35], to: [0.5, -2.9] },
    { from: [-3.4, -5.3], to: [-0.5, -2.8], tilt: -0.18 },
  ],
};

// ───────────────────────── CAM 02 2F 복도
const corridor = {
  id: 'corridor', cam: 'CAM 02', name: '2F 복도', lights: [1], fog: 0.035, env: 0.1, exposure: 1.15,
  view: { pos: [0.72, 2.42, -0.3], look: [-0.12, 0.95, -18], fov: 58 },
  glimpse: [0.2, -4.6], // 잠깐 비치는 그것이 서는 자리
  build(root, R) {
    shell(root, 2.4, 26, 2.7, {
      floor: M('lino', { color: 0x6c695f, rough: 0.32, tex: 'lino', bump: 0.25 }),
      ceil: M('ceilpanel', { color: 0xb3b0a5, rough: 0.9, tex: 'panel', bump: 0.4 }),
      wall: plaster(0xa09d90),
    }, { base: base(), wainscot: [M('wainscot', { color: 0x5b6457, rough: 0.55, tex: 'plaster', bump: 0.2 }), 1.05], uv: { floor: 2, ceil: 1.2, wall: 2 } });
    for (const x of [-1.2, 1.2]) slab(root, M('rail', { color: 0x3c4038, rough: 0.5 }), x - 0.015, 1.03, -26, x + 0.015, 1.09, 0);
    const plate = (n) => (c, w, h) => { c.fillStyle = '#c9c4b2'; c.fillRect(0, 0, w, h); txt(c, n, w / 2, h / 2 + 2, h * 0.6, '#2a2a26'); };
    for (const [z, n] of [[-4, '201'], [-10.5, '203'], [-17, '205'], [-22.5, '207']]) door(R, root, -1.2, 0, z, PI / 2, { window: true, label: plate(n) });
    for (const [z, n] of [[-13.5, '204'], [-20, '206']]) door(R, root, 1.2, 0, z, -PI / 2, { window: true, label: plate(n) });
    // 끝: 방화문 + 비상구 표시
    door(R, root, -0.41, 0, -26, 0, { w: 0.8, window: true, bar: true, mat: M('firedoor', { color: 0x6b5a45, rough: 0.5, tex: 'metal', bump: 0.15 }) });
    door(R, root, 0.41, 0, -26, 0, { w: 0.8, window: true, bar: true, mat: M('firedoor', { color: 0x6b5a45, rough: 0.5 }) });
    const ex = sign(root, 0.42, 0.16, 300, (c, w, h) => { c.fillStyle = '#0c7a3a'; c.fillRect(0, 0, w, h); txt(c, '🏃 비상구', w / 2, h / 2 + 2, h * 0.55, '#eafff0'); }, 0, 2.35, -25.97, 0, { glow: 1.6 });
    R.E.push([ex.material, 1.6, true]); R.glow(root, 0, 2.35, -25.9, 0.9, 0x4dff8a, 0.35, true);
    R.point(0, 2.25, -25.6, { i: 0.25, color: 0x5cff90, keep: true });
    for (const [z, sh] of [[-2.6, true], [-6.6, false], [-10.6, true], [-14.6, false], [-18.6, false], [-22.6, false]]) batten(R, root, 0, 2.7, z, 1.2, PI / 2, { up: 1.2, shadow: sh, i: 24 });
  },
  objects: [
    // ── 나이트메어: 카메라 바로 옆 벽(오른쪽: 정수기·층 안내도, 왼쪽: 벤치)
    { id: 'fountain', miss: true, nm: true, tint: 0x2a6ad0, make(root) {
      const g = grp(root, 1.0, 0, -1.55, -PI / 2); box(g, MAT.wplastic, 0.32, 1.05, 0.34, 0, 0, 0, { r: 0.02 }); cyl(g, M('bottle', { color: 0x5a8ab0, rough: 0.1, opacity: 0.55 }), 0.13, 0.13, 0.4, 0, 1.05, 0, 18); box(g, MAT.plastic, 0.2, 0.08, 0.06, 0, 0.72, 0.18);
      return g;
    } },
    { id: 'guide', miss: true, nm: true, make: (root) => sign(root, 0.5, 0.7, 300, (c, w, h) => { c.fillStyle = '#2b2d2b'; c.fillRect(0, 0, w, h); txt(c, '2F 안내도', w / 2, 24, 22, '#e6e1cf'); c.strokeStyle = '#bfbaa8'; c.lineWidth = 3; c.strokeRect(20, 50, w - 40, h - 80); c.beginPath(); c.moveTo(w / 2, 50); c.lineTo(w / 2, h - 30); c.stroke(); c.fillStyle = '#c23a2a'; c.beginPath(); c.arc(w / 2 + 10, h - 50, 7, 0, 7); c.fill(); txt(c, '현위치', w / 2 + 40, h - 50, 14, '#e6e1cf'); }, 1.195, 1.5, -0.75, -PI / 2) },
    { id: 'bench', alt: true, nm: true, tint: 0x9a2a2a, make(root, R, alt) {
      const g = alt ? grp(root, -0.3, 0, -2.2, 0.5) : grp(root, -0.98, 0, -2.0, PI / 2);
      for (const k of [-0.5, 0.5]) box(g, MAT.dsteel, 0.04, 0.42, 0.3, k, 0, 0); box(g, MAT.lwood, 1.2, 0.04, 0.34, 0, 0.42, 0, { r: 0.01 });
      return g;
    } },
    { id: 'door', size: false, alt: true, tint: 0x8a2a2a, make: (root, R, alt) => door(R, root, 1.2, 0, -6.5, -PI / 2, { window: true, open: alt ? 0.7 : 0, label: (c, w, h) => { c.fillStyle = '#c9c4b2'; c.fillRect(0, 0, w, h); txt(c, '202', w / 2, h / 2 + 2, h * 0.6, '#2a2a26'); } }) },
    { id: 'ext', miss: true, alt: true, tint: 0x2a6ad0, make(root, R, alt) {
      const g = alt ? grp(root, 0.25, 0.09, -4.8, 0.6) : grp(root, -1.12, 0.45, -7.4, PI / 2);
      const b = grp(g); if (alt) b.rotation.z = PI / 2;
      const red = M('extred', { color: 0x8e1712, rough: 0.35 });
      cyl(b, red, 0.075, 0.075, 0.45, 0, 0, 0, 18); ball(b, red, 0.075, 0, 0.45, 0, 1, 0.5, 1);
      cyl(b, MAT.dsteel, 0.02, 0.025, 0.08, 0, 0.48, 0); box(b, MAT.black, 0.12, 0.02, 0.03, 0.03, 0.55, 0);
      rod(b, MAT.rubber, 0.01, [0.03, 0.5, 0.02], [0.08, 0.15, 0.04]);
      sign(b, 0.1, 0.14, 300, (c, w, h) => { c.fillStyle = '#e8e2d0'; c.fillRect(0, 0, w, h); scribble(c, 6, 10, w - 12, 5, '#333', 8); }, 0, 0.25, 0.076);
      if (!alt) {
        box(root, MAT.dsteel, 0.03, 0.12, 0.12, -1.18, 0.6, -7.4);
        sign(root, 0.22, 0.3, 300, (c, w, h) => { c.fillStyle = '#b3241b'; c.fillRect(0, 0, w, h); txt(c, '소화기', w / 2, h * 0.75, h * 0.18, '#fff'); c.fillStyle = '#fff'; c.fillRect(w * 0.42, h * 0.15, w * 0.16, h * 0.35); }, -1.195, 1.45, -7.4, PI / 2);
      }
      return g;
    } },
    { id: 'sign', miss: true, tint: 0x3a6ad0, make(root) {
      const g = grp(root, 0.5, 0, -9.6, -0.3), y = M('caution', { color: 0xc9a20e, rough: 0.5 });
      const face = ctex(128, 256, (c, w, h) => { c.fillStyle = '#d8ae10'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.beginPath(); c.moveTo(w / 2, 30); c.lineTo(w - 18, 120); c.lineTo(18, 120); c.fill(); c.fillStyle = '#d8ae10'; c.beginPath(); c.moveTo(w / 2, 50); c.lineTo(w - 32, 112); c.lineTo(32, 112); c.fill(); txt(c, '!', w / 2, 92, 46, '#111'); txt(c, '미끄럼', w / 2, 160, 26, '#111'); txt(c, '주의', w / 2, 196, 26, '#111'); });
      const fm = new T.MeshStandardMaterial({ map: face, roughness: 0.5 });
      for (const k of [-1, 1]) {
        const p = grp(g, 0, 0, k * 0.17); p.rotation.x = k * 0.27;
        box(p, y, 0.3, 0.62, 0.02, 0, 0, 0, { r: 0.008 });
        plane(p, fm, 0.27, 0.55, 0, 0.32, k * 0.011, 0, k > 0 ? 0 : PI).userData.noShadow = true;
      }
      return g;
    } },
    { id: 'can', alt: true, tint: 0xb03030, make: (root, R, alt) => (alt ? bin(root, 0.1, -4.3) : bin(root, -0.95, -12.3)) },
    { id: 'board', miss: true, make(root) {
      return sign(root, 1.0, 0.7, 260, (c, w, h) => {
        c.fillStyle = '#6a4a2a'; c.fillRect(0, 0, w, h); c.fillStyle = '#9a7650'; c.fillRect(10, 10, w - 20, h - 20);
        [[30, 30, 70, 90], [120, 24, 60, 80], [200, 40, 50, 66], [60, 120, 80, 50]].forEach(([x, y, ww, hh], i) => { c.fillStyle = i === 2 ? '#c9b98a' : '#dcd6c4'; c.fillRect(x, y, ww, hh); scribble(c, x + 6, y + 12, ww - 12, Math.floor(hh / 12), '#555', 10); c.fillStyle = '#a02020'; c.beginPath(); c.arc(x + ww / 2, y + 5, 3, 0, 7); c.fill(); });
      }, -1.195, 1.5, -9.0, PI / 2);
    } },
  ],
  extras: [
    { id: 'box', nm: true, make: (root) => cardboard(root, 0.85, 0, -1.0, 0.45, 0.35, 0.4, 0.3, 1) },
    { id: 'suitcase', make: (root) => suitcase(root, 0.2, -11.2, 0.35) },
    { id: 'doll', make: (root) => doll(root, 0.95, 0, -10.0, -PI / 2, 1.1) },
    { id: 'shoes', make: (root) => shoes(root, -0.1, -6.2, 0) },
  ],
  figures: [
    { from: [0.0, -15.5], to: [0.15, -2.6] },
    { from: [-1.05, -10.5], to: [-0.2, -2.6], tilt: -0.1, turn: 1.2 },
  ],
};

// ───────────────────────── CAM 03 3F 사무실
const office = {
  id: 'office', cam: 'CAM 03', name: '3F 사무실', lights: [1], fog: 0.035, env: 0.1,
  view: { pos: [3.9, 2.55, -0.3], look: [-0.6, 0.7, -6.2], fov: 60 },
  glimpse: [1.5, -3.4], // 잠깐 비치는 그것이 서는 자리
  build(root, R) {
    shell(root, 9, 8, 2.8, {
      floor: M('carpet', { color: 0x4a4d4f, rough: 1, tex: 'carpet', bump: 0.8 }),
      ceil: M('ceilpanel', { color: 0xb3b0a5, rough: 0.9, tex: 'panel', bump: 0.4 }),
      wall: plaster(0xa7a497),
    }, { base: base(), uv: { floor: 1.5, ceil: 1.2, wall: 2 } });
    // 창(블라인드 반쯤 내림)
    const night = ctex(256, 128, (c, w, h) => { c.fillStyle = '#05070a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(220,200,150,${0.15 + (i % 5) * 0.08})`; c.fillRect((i * 53) % w, 60 + ((i * 29) % 60), 3, 2); } c.fillStyle = '#020203'; c.fillRect(0, 90, w, 38); });
    plane(root, R.em(0xffffff, 0.6, { map: night, keep: true }), 3.2, 1.5, -2.2, 1.65, -7.985);
    slab(root, MAT.alu, -3.85, 0.85, -8, -0.55, 0.9, -7.9); slab(root, MAT.alu, -3.85, 2.4, -8, -0.55, 2.45, -7.92);
    for (const x of [-3.85, -2.2, -0.6]) slab(root, MAT.alu, x - 0.03, 0.9, -8, x + 0.03, 2.4, -7.92);
    plane(root, MAT.glass, 3.2, 1.5, -2.2, 1.65, -7.95).userData.noShadow = true;
    slab(root, MAT.wplastic, -3.9, 0.84, -7.98, -0.5, 0.87, -7.82); // 창턱
    const slat = M('slat', { color: 0xbab6a8, rough: 0.6 });
    for (let i = 0; i < 22; i++) box(root, slat, 3.3, 0.004, 0.05, -2.2, 2.38 - i * 0.042, -7.86, { rx: 0.5, uv: false });
    slab(root, MAT.wplastic, -3.88, 2.4, -7.9, -0.52, 2.46, -7.83);
    // 책상 두 줄
    const d1 = desk(root, -1.8, -4.45, 2.4, 0.8, 0, { drawers: true });
    const d2 = desk(root, 1.8, -4.85, 2.4, 0.8, 0, { drawers: true });
    for (const [g, x] of [[d1, 0], [d2, 0]]) slab(g, M('partition', { color: 0x5a5e60, rough: 0.95, tex: 'fabric', bump: 0.4 }), x - 1.2, 0.74, -0.42, x + 1.2, 1.2, -0.38);
    keyboard(d1, -0.5, 0.74, 0.12); papers(d1, 0.6, 0.74, 0.05, 6, 0.3);
    keyboard(d2, -0.3, 0.74, 0.12); monitor(R, d2, 0.55, 0.74, -0.2, -0.2); papers(d2, -0.9, 0.74, 0.0, 3, -0.4);
    chair(root, 1.55, -4.05, PI + 0.25);
    // 정수기, 복합기
    const wc = grp(root, 3.95, 0, -7.55);
    box(wc, MAT.wplastic, 0.32, 1.0, 0.32, 0, 0, 0, { r: 0.02 }); box(wc, M('wcdark', { color: 0x2a2c2e, rough: 0.4 }), 0.12, 0.08, 0.03, 0, 0.8, 0.16);
    lathe(wc, M('jug', { color: 0x5d7a8a, rough: 0.05, metal: 0.1, opacity: 0.6 }), [[0, 0], [0.13, 0.02], [0.14, 0.3], [0.1, 0.38], [0.03, 0.4], [0, 0.4]], 0, 1.0, 0, 18);
    const pr = grp(root, -4.0, 0, -2.4, PI / 2);
    box(pr, MAT.wplastic, 0.6, 1.0, 0.55, 0, 0, 0, { r: 0.02 }); box(pr, M('prtop', { color: 0x3a3c3e, rough: 0.5 }), 0.55, 0.08, 0.45, 0, 1.0, -0.03, { r: 0.02 });
    // 왼쪽 벽 낮은 수납장 + 바인더, 창가 화분
    const cab = M('cabinet', { color: 0x8c8a82, rough: 0.5, metal: 0.2 });
    slab(root, cab, -4.5, 0, -6.2, -4.05, 0.9, -4.4);
    for (let i = 0; i < 3; i++) slab(root, M('cabline', { color: 0x3a3a36, rough: 0.6 }), -4.052, 0.05, -6.2 + i * 0.6 + 0.59, -4.048, 0.88, -6.2 + i * 0.6 + 0.6);
    for (let i = 0; i < 9; i++) slab(root, M('binder' + (i % 3), { color: [0x2c3e5a, 0x5a2c2c, 0x3a3a3a][i % 3], rough: 0.6 }), -4.45, 0.9, -6.1 + i * 0.07, -4.15, 1.2 - (i % 4) * 0.01, -6.05 + i * 0.07);
    plant(root, -3.95, -7.5, 1.2);
    // 조명
    for (const [x, z, sh] of [[-2.2, -2.6, false], [2.2, -2.6, true], [-2.2, -6, true], [2.2, -6, false]]) troffer(R, root, x, 2.8, z, 1.2, 0.6, { shadow: sh, i: 20 });
  },
  objects: [
    // ── 나이트메어: 카메라 뒤쪽 앞벽(복사기·옷걸이), 오른쪽 벽(선풍기)
    { id: 'copier', miss: true, nm: true, tint: 0x2a6ad0, make(root) {
      const g = grp(root, 0.05, 0, 0.22, PI); box(g, M('copier', { color: 0xc9c6bc, rough: 0.5 }), 0.62, 0.95, 0.6, 0, 0, 0, { r: 0.02 }); box(g, M('copier2', { color: 0x8a8a84, rough: 0.5 }), 0.6, 0.1, 0.45, 0, 0.95, -0.05, { r: 0.01 }); box(g, MAT.plastic, 0.2, 0.05, 0.1, 0.2, 0.95, 0.25); slab(g, MAT.paper, -0.25, 0.25, 0.3, 0.25, 0.26, 0.42);
      return g;
    } },
    { id: 'coat', miss: true, alt: true, nm: true, tint: 0xa02a2a, make(root, R, alt) {
      const g = grp(root, 1.0, 0, 0.3); cyl(g, MAT.dsteel, 0.2, 0.22, 0.03, 0, 0, 0, 16); rod(g, MAT.dsteel, 0.014, [0, 0, 0], [0, 1.75, 0]);
      for (let i = 0; i < 4; i++) { const a = i * PI / 2; rod(g, MAT.dsteel, 0.008, [0, 1.65, 0], [Math.sin(a) * 0.14, 1.75, Math.cos(a) * 0.14]); }
      const c = grp(g, alt ? 0 : 0.02, 0, alt ? 0.0 : -0.12); if (alt) c.rotation.x = 0.4;
      lathe(c, M('coatf', { color: 0x4a4038, rough: 0.95, tex: 'fabric', bump: 0.5 }), [[0.02, 1.68], [0.16, 1.55], [0.2, 1.3], [0.21, 0.75], [0, 0.75]], 0, 0, 0, 12);
      return g;
    } },
    { id: 'fan', alt: true, nm: true, tint: 0x2a8a4a, make(root, R, alt) {
      const g = grp(root, 4.05, 0, -2.4, -PI / 2 - 0.4), b = grp(g), m = M('fan', { color: 0xd8d4c6, rough: 0.45 });
      cyl(b, m, 0.17, 0.19, 0.04, 0, 0, 0, 18); rod(b, MAT.steel, 0.014, [0, 0.04, 0], [0, 1.0, 0]);
      cyl(b, m, 0.07, 0.07, 0.14, 0, 1.0, -0.06, 12, { rx: PI / 2 });
      mesh(b, new T.TorusGeometry(0.2, 0.008, 6, 24), m, 0, 1.07, 0.04); for (let i = 0; i < 3; i++) { const l = mesh(b, new T.CircleGeometry(0.15, 8, i * 2.1, 0.8), M('fanblade', { color: 0x9ac0c8, rough: 0.3, opacity: 0.8, side: T.DoubleSide }), 0, 1.07, 0.035); }
      if (alt) { b.rotation.x = -PI / 2 + 0.1; b.position.set(0, 0.2, 0.1); }
      return g;
    } },
    { id: 'board', alt: true, make(root, R, alt) {
      const g = grp(root, 1.7, 0, -7.98);
      slab(g, MAT.alu, -0.93, 0.98, 0, 0.93, 2.02, 0.03);
      sign(g, 1.8, 0.98, 300, (c, w, h) => {
        c.fillStyle = '#e8e8e2'; c.fillRect(0, 0, w, h);
        if (alt) {
          c.strokeStyle = '#1a1a1a'; c.lineWidth = 9; c.lineCap = 'round';
          c.font = 'bold 120px sans-serif'; c.save(); c.translate(w / 2, h / 2); c.rotate(-0.06); c.fillStyle = '#151515'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('돌아보지 마', 0, 0); c.restore();
        } else {
          txt(c, '3분기 점검 일정', 30, 34, 26, '#1d3f8a', 'bold', 'left');
          scribble(c, 30, 76, 300, 6, '#2b3f6a', 24);
          c.strokeStyle = '#8a1d1d'; c.lineWidth = 3; c.strokeRect(w * 0.6, 50, 180, 110); c.beginPath(); c.moveTo(w * 0.6, 50); c.lineTo(w * 0.6 + 180, 160); c.stroke();
          scribble(c, w * 0.6, 200, 180, 3, '#8a1d1d', 24);
        }
      }, 0, 1.5, 0.033);
      box(g, MAT.alu, 1.2, 0.03, 0.06, 0, 0.95, 0.03);
      return g;
    } },
    { id: 'monitor1', miss: true, make: (root, R) => monitor(R, root, -2.3, 0.74, -4.65, 0.1) },
    { id: 'monitor2', alt: true, make(root, R, alt) {
      const face = ctex(256, 160, (c, w, h) => { c.fillStyle = '#d8dcd6'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText('거기 있는 거 알아', w / 2, h / 2 + 10); });
      return monitor(R, root, 1.45, 0.74, -5.05, -0.05, alt ? { on: true, map: face, color: 0xffffff, ei: 0.9 } : {});
    } },
    { id: 'mug', miss: true, tint: 0x2a6ad0, make: (root) => { const g = mug(root, -1.3, 0.74, -4.15, 0xe2ddd0); g.scale.setScalar(1.75); return g; } },
    { id: 'chair', alt: true, tint: 0x9a2a2a, make: (root, R, alt) => (alt ? chair(root, 0.4, -2.4, 0.5) : chair(root, -2.15, -3.75, PI - 0.15)) },
    { id: 'drawer', alt: true, make(root, R, alt) {
      const g = grp(root, 4.22, 0, -6.2, -PI / 2), m = M('cab', { color: 0x7b7f7c, rough: 0.45, metal: 0.4, tex: 'metal', bump: 0.15 });
      box(g, m, 0.46, 1.32, 0.62, 0, 0, 0);
      for (let i = 0; i < 3; i++) {
        const out = alt && i === 2 ? 0.42 : 0, dr = grp(g, 0, 0.06 + i * 0.42, 0.31 + out);
        box(dr, m, 0.44, 0.38, 0.02, 0, 0, 0); box(dr, MAT.steel, 0.14, 0.03, 0.03, 0, 0.3, 0.02, { r: 0.01 });
        if (out) { box(dr, m, 0.42, 0.3, 0.4, 0, 0, -0.21); for (let j = 0; j < 6; j++) box(dr, M('folder', { color: [0x5a6e8a, 0xa08a50, 0x7a4a3a][j % 3], rough: 0.8 }), 0.38, 0.26, 0.01, 0, 0.03, -0.05 - j * 0.05); }
      }
      return g;
    } },
    { id: 'rack', miss: true, make(root) {
      const g = grp(root, -4.0, 0, -7.4);
      for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4; rod(g, MAT.plastic, 0.012, [0, 0.05, 0], [Math.sin(a) * 0.25, 0.01, Math.cos(a) * 0.25]); }
      cyl(g, MAT.wood, 0.02, 0.022, 1.75, 0, 0, 0, 10);
      for (let i = 0; i < 4; i++) { const a = i * PI / 2; rod(g, MAT.wood, 0.01, [0, 1.65, 0], [Math.sin(a) * 0.15, 1.72, Math.cos(a) * 0.15]); }
      const coat = M('coat', { color: 0x2c2a26, rough: 1, tex: 'fabric', bump: 0.6 });
      const c1 = lathe(g, coat, [[0.02, 1.68], [0.17, 1.6], [0.2, 1.4], [0.22, 0.9], [0.24, 0.75], [0, 0.75]], 0.06, 0, 0.12, 16); c1.scale.set(1, 1, 0.55);
      return g;
    } },
  ],
  extras: [
    { id: 'bag', nm: true, make: (root) => suitcase(root, -0.6, 0.15, 0.4) },
    { id: 'doll', make: (root) => doll(root, 2.45, 0.74, -4.7, -0.15, 1.0) },
    { id: 'balloon', make: (root, R) => balloon(R, root, 0.1, 1.6, -5.6) },
    { id: 'chair2', make: (root) => chair(root, 0.35, -3.0, 0.15) },
  ],
  figures: [
    { from: [-2.7, -7.2], to: [0.4, -1.6] },
    { from: [3.9, -5.0], to: [2.3, -1.6], tilt: -0.12, turn: -1.3 },
  ],
};

// ───────────────────────── CAM 04 B1 창고
const storage = {
  id: 'storage', cam: 'CAM 04', name: 'B1 창고', lights: [1], fog: 0.05, env: 0.06, exposure: 1.1,
  view: { pos: [1.9, 2.72, -0.3], look: [-0.35, 0.6, -6.5], fov: 62 },
  glimpse: [-0.1, -6.3], // 잠깐 비치는 그것이 서는 자리
  build(root, R) {
    shell(root, 6, 8, 3, { floor: concrete(0x66655e), ceil: concrete(0x55554f), wall: concrete(0x8a887e) }, { uv: { floor: 2.5, ceil: 3, wall: 2.5 } });
    for (const z of [-2.5, -5.5]) slab(root, M('pipe', { color: 0x6a6c68, rough: 0.5, metal: 0.4 }), -3, 2.75, z - 0.05, 3, 2.85, z + 0.05);
    decal(root, 0.4, 0.4, 100, (c, w, h) => { c.fillStyle = '#151515'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a3a36'; for (let i = 0; i < 8; i++) c.fillRect(4 + i * 5, 4, 2, h - 8); }, 0.6, -3.8);
    decal(root, 2.2, 1.6, 60, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 5, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(20,18,14,.45)'); g.addColorStop(1, 'rgba(20,18,14,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, -0.8, -5.2, 0.4);
    // 선반: 왼쪽 벽 두 칸, 오른쪽 벽 한 칸
    const fill = (seed) => (g, y, i) => {
      let x = -0.85;
      while (x < 0.8) {
        const k = (((seed + i * 7 + Math.round(x * 10)) % 5) + 5) % 5, w = [0.4, 0.3, 0.5, 0.25, 0.35][k], h = [0.28, 0.22, 0.32, 0.3, 0.2][k];
        if (k === 3) { cyl(g, M('paint' + (i % 3), { color: [0x8c8f92, 0x6a7a5a, 0x9a6a3a][i % 3], rough: 0.4, metal: 0.4 }), 0.1, 0.1, 0.25, x + 0.12, y, 0, 16); }
        else if (i < 3 || k !== 1) cardboard(g, x + w / 2, y, ((k * 13) % 5) / 40 - 0.03, w, Math.min(h, 0.5), 0.42, ((k - 2) * 0.05), k);
        x += w + 0.04;
      }
    };
    shelving(root, -2.65, -2.5, 2.0, 0.55, 2.2, PI / 2, 4, fill(1));
    shelving(root, -2.65, -4.7, 2.0, 0.55, 2.2, PI / 2, 4, fill(3));
    shelving(root, 2.68, -5.6, 2.0, 0.55, 2.2, -PI / 2, 4, (g, y, i) => { if (i !== 2) fill(5)(g, y, i); else { cardboard(g, -0.6, y, 0, 0.4, 0.26, 0.42, 0.1, 2); cyl(g, M('paint1', { color: 0x6a7a5a, rough: 0.4, metal: 0.4 }), 0.1, 0.1, 0.25, 0.65, y, 0, 16); } });
    // 문(안쪽 벽), 파란 드럼통, 팔레트
    door(R, root, -0.7, 0, -8, 0, { mat: M('stdoor', { color: 0x4f5650, rough: 0.6, tex: 'metal', bump: 0.3 }), label: (c, w, h) => { c.fillStyle = '#c9c4b2'; c.fillRect(0, 0, w, h); txt(c, '기계실', w / 2, h / 2 + 2, h * 0.5, '#222'); } });
    cyl(root, M('drum', { color: 0x1d3f7a, rough: 0.45 }), 0.29, 0.29, 0.88, 2.25, 0, -7.4, 20);
    cyl(root, M('drum2', { color: 0x1d3f7a, rough: 0.45 }), 0.29, 0.29, 0.88, 1.6, 0, -7.55, 20);
    const pal = grp(root, -1.6, 0, -6.9, 0.1);
    for (let i = 0; i < 5; i++) box(pal, MAT.lwood, 1.2, 0.02, 0.1, 0, 0.12, -0.38 + i * 0.19);
    for (const k of [-0.5, 0, 0.5]) box(pal, MAT.lwood, 0.1, 0.1, 0.8, k, 0.02, 0);
    cardboard(pal, -0.2, 0.14, 0, 0.6, 0.45, 0.5, 0.1, 1); cardboard(pal, 0.35, 0.14, 0.05, 0.4, 0.35, 0.4, -0.2, 0);
    // 매달린 전구 하나
    rod(root, MAT.black, 0.004, [0.1, 3.0, -4.2], [0.1, 2.35, -4.2]);
    cyl(root, MAT.plastic, 0.02, 0.02, 0.06, 0.1, 2.29, -4.2, 10);
    ball(root, R.em(0xffd8a0, 4, { base: 0xffffff }), 0.04, 0.1, 2.23, -4.2, 1, 1.25, 1);
    R.point(0.1, 2.15, -4.2, { i: 14, color: 0xffd09a, shadow: true });
    R.glow(root, 0.1, 2.23, -4.2, 0.9, 0xffd8a0, 0.55);
    R.point(1.5, 2.5, -1.0, { i: 1.2, color: 0xd0d8d0 });
  },
  objects: [
    // ── 나이트메어: 오른쪽 벽(배전함), 앞쪽 왼편(플라스틱 상자)
    { id: 'fuse', size: false, alt: true, nm: true, tint: 0x2a6ad0, make(root, R, alt) {
      const g = grp(root, 2.97, 1.35, -1.4, -PI / 2), m = M('fuse', { color: 0x8a8d88, rough: 0.45, metal: 0.4 });
      box(g, m, 0.55, 0.7, 0.16, 0, 0, 0.08); sign(g, 0.14, 0.1, 300, (c, w, h) => { c.fillStyle = '#d6b21a'; c.fillRect(0, 0, w, h); txt(c, '⚡', w / 2, h / 2, h * 0.8, '#111'); }, 0, 0.55, 0.162);
      const d = grp(g, -0.27, 0, 0.165, alt ? -1.6 : 0); box(d, m, 0.54, 0.68, 0.015, 0.27, 0.01, 0);
      if (alt) { slab(g, MAT.black, -0.24, 0.05, 0.15, 0.24, 0.65, 0.16); for (let i = 0; i < 6; i++) box(g, MAT.wplastic, 0.05, 0.08, 0.02, -0.15 + (i % 3) * 0.15, 0.2 + (i / 3 | 0) * 0.25, 0.165); }
      return g;
    } },
    { id: 'crates', alt: true, miss: true, nm: true, tint: 0xc02a2a, make(root, R, alt) {
      const g = alt ? grp(root, -1.0, 0, -1.2, 0.7) : grp(root, -2.45, 0, -0.6, 0.1), m = M('crate', { color: 0x2a5a9a, rough: 0.5 });
      for (let i = 0; i < (alt ? 1 : 3); i++) { box(g, m, 0.5, 0.3, 0.38, 0, i * 0.3, 0, { r: 0.01 }); box(g, MAT.black, 0.14, 0.05, 0.005, 0, i * 0.3 + 0.2, 0.192); }
      return g;
    } },
    { id: 'mannequin', miss: true, alt: true, tint: 0x9a2a2a, make: (root, R, alt) => (alt ? mannequin(root, -0.1, -3.1, 0.6, { headTilt: 0.35, face: true }) : mannequin(root, 0.95, -5.5, -0.5)) },
    { id: 'ladder', miss: true, make(root) {
      const g = grp(root, 1.2, 0, -7.75); g.rotation.x = -0.24;
      const m = M('ladder', { color: 0x9da2a2, rough: 0.35, metal: 0.8 });
      for (const k of [-0.22, 0.22]) box(g, m, 0.04, 2.6, 0.07, k, 0, 0);
      for (let i = 0; i < 8; i++) cyl(g, m, 0.016, 0.016, 0.44, 0, 0.25 + i * 0.3, 0, 8, { rz: PI / 2 }).position.set(0, 0.25 + i * 0.3, 0);
      return g;
    } },
    { id: 'boxes', miss: true, tint: 0x3a6a8a, make(root) {
      const g = grp(root, 1.85, 0, -3.1, -0.15);
      cardboard(g, 0, 0, 0, 0.62, 0.45, 0.5, 0, 0); cardboard(g, 0.05, 0.45, 0.02, 0.5, 0.38, 0.42, 0.15, 1); cardboard(g, -0.02, 0.83, 0, 0.36, 0.28, 0.32, -0.25, 2);
      return g;
    } },
    { id: 'bucket', alt: true, tint: 0xc02a2a, make: (root, R, alt) => bucket(root, -1.25, 0, -2.5, alt) },
    { id: 'shelfbox', miss: true, make: (root) => cardboard(root, 2.6, 1.455, -5.45, 0.42, 0.32, 0.45, 0.1, 0) },
  ],
  extras: [
    { id: 'chair', nm: true, make: (root) => woodChair(root, -2.55, 0.1, PI) }, // 앞벽을 향해 놓인 의자
    { id: 'doll', make: (root) => doll(root, 0.15, 0, -5.8, 0.1, 1.15) },
    { id: 'suitcase', make: (root) => suitcase(root, -0.7, -3.6, 0.4) },
    { id: 'shoes', make: (root) => shoes(root, 0.35, -3.0, -0.2, 0x4a1c18) },
  ],
  figures: [{ from: [-0.7, -7.55], to: [0.45, -1.6] }],
};

// ───────────────────────── CAM 05 비상 계단
// 꺾인(ㄷ자) 계단. 층 계단참 천장 구석에서 내려다본다. 왼쪽 줄은 위층으로 올라가 반층 계단참에서 꺾이고,
// 오른쪽 줄은 아래층으로 내려간다. 오른쪽 위로는 반층 계단참에서 위층으로 되돌아오는 계단 밑면이 보인다.
const RISE = 1.5 / 9, RUN = 0.28, S0 = -2.3, S1 = S0 - 9 * RUN; // 계단 시작/끝 z
function stairY(x, z) { // 바닥 높이
  if (z > S0) return 0;
  if (z < S1) return x < 0 ? 1.5 : -1.5;
  const n = Math.min(9, Math.ceil((S0 - z) / RUN));
  return (x < 0 ? 1 : -1) * n * RISE;
}
// 벽면에 붙는 다각형(걸레받이 위 페인트 띠 등). pts: [z, y]
function wallBand(root, mat, x, pts) {
  const sh = new T.Shape(); sh.moveTo(...pts[0]); pts.slice(1).forEach((p) => sh.lineTo(...p));
  const m = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.004, bevelEnabled: false }), mat); m.rotation.y = -PI / 2; m.position.x = x; m.userData.noShadow = true; root.add(m);
  return m;
}
const stair = {
  id: 'stair', cam: 'CAM 05', name: '비상 계단', lights: [1], fog: 0.04, env: 0.1, exposure: 1.1,
  view: { pos: [1.05, 2.86, 0.28], look: [-0.5, 0.55, -4.5], fov: 62 },
  glimpse: [-0.85, S0 - 6 * RUN], // 잠깐 비치는 그것이 서는 자리
  ground: (x, z) => stairY(x, z),
  build(root, R) {
    const wall = plaster(0xa9a69a, 's'), conc = concrete(0x7d7c75);
    const paint = M('stairpaint', { color: 0x3a453e, rough: 0.45, side: T.DoubleSide });
    const tread = M('tread', { color: 0x7a7970, rough: 0.8, tex: 'concrete', bump: 0.5 });
    const nose = M('nosing', { color: 0x3e3e3a, rough: 0.55, metal: 0.4 }), yel = M('nosey', { color: 0xb39318, rough: 0.6 });
    // 벽(아래층까지 이어짐)
    slab(root, wall, -1.8, -1.7, -6.4, -1.6, 4.6, 0.6, { uv: 2 }); slab(root, wall, 1.6, -1.7, -6.4, 1.8, 4.6, 0.6, { uv: 2 });
    slab(root, wall, -1.8, -1.7, -6.4, 1.8, 4.6, -6.2, { uv: 2 }); slab(root, wall, -1.8, -1.7, 0.4, 1.8, 4.6, 0.6, { uv: 2 });
    // 아랫부분 페인트 띠: 계단 기울기를 따라 올라가고 내려간다
    wallBand(root, paint, -1.594, [[0.4, 1.05], [S0, 1.05], [S1, 2.55], [-6.2, 2.55], [-6.2, -1.5], [0.4, -1.5]]);
    wallBand(root, paint, 1.598, [[0.4, 1.05], [S0, 1.05], [S1, -0.45], [-6.2, -0.45], [-6.2, -1.6], [0.4, -1.6]]);
    slab(root, paint, -1.6, 1.5, -6.2, 1.6, 2.55, -6.194); slab(root, paint, -1.6, -1.5, -6.2, 1.6, -0.45, -6.194);
    slab(root, paint, -1.6, 0, 0.394, 1.6, 1.05, 0.4);
    // 층 계단참, 위층 바닥(천장), 위·아래 반층 계단참
    slab(root, conc, -1.6, -0.25, S0, 1.6, 0, 0.4, { uv: 2 });
    slab(root, conc, -1.6, 3.0, S0, 1.6, 3.25, 0.4, { uv: 2 });
    slab(root, conc, -1.6, 1.3, -6.2, 1.6, 1.5, S1, { uv: 2 });
    slab(root, conc, -1.6, -1.75, -6.2, 1.6, -1.5, S1, { uv: 2 });
    slab(root, concrete(0x6a6a64), -1.6, 4.5, -6.2, 1.6, 4.7, S0, { uv: 3 });
    // 계단 세 줄: 올라가는 줄(왼쪽), 내려가는 줄(오른쪽), 반층에서 위층으로 되돌아오는 줄(오른쪽 위)
    for (let i = 0; i < 9; i++) {
      const za = S0 - i * RUN, zb = za - RUN, edge = i === 0 || i === 8 ? yel : nose; // 첫 단·끝 단만 노란 표시
      const yu = (i + 1) * RISE; slab(root, tread, -1.6, yu - 0.35, zb, -0.07, yu, za, { uv: 2 });
      slab(root, edge, -1.6, yu - 0.012, za - 0.05, -0.07, yu + 0.004, za);
      const yd = -(i + 1) * RISE; slab(root, tread, 0.07, yd - 0.35, zb, 1.6, yd, za, { uv: 2 });
      slab(root, i === 0 || i === 8 ? yel : nose, 0.07, -i * RISE - 0.012, za - 0.05, 1.6, -i * RISE + 0.004, za);
      const yr = 1.5 + (9 - i) * RISE; slab(root, tread, 0.07, yr - 0.32, zb, 1.6, yr, za, { uv: 2 });
      slab(root, nose, 0.07, yr - 0.012, za - 0.05, 1.6, yr + 0.004, za);
    }
    slab(root, conc, -1.6, -1.5, S1, -0.07, 0, S0); // 올라가는 계단 밑 채움
    // 되돌아오는 계단의 밑면(칠한 콘크리트)
    const sof = box(root, wall, 1.53, 0.16, Math.hypot(9 * RUN, 1.5), 0.835, 0, (S0 + S1) / 2, { rx: -Math.atan2(1.5, 9 * RUN), uv: 2 }); sof.position.y = 2.25 - 0.3;
    // 가운데 칸막이벽(콘크리트 난간벽) + 손스침
    const sh = new T.Shape(); [[-S0 + 0.05, -1.5], [-S0 + 0.05, 0.95], [-S1, 2.45], [-S1, -1.5]].forEach((p, i) => (i ? sh.lineTo(...p) : sh.moveTo(...p)));
    const cw = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false }), wall); cw.rotation.y = PI / 2; cw.position.set(-0.07, 0, 0); root.add(cw);
    const rail = M('handrail', { color: 0x2f3a33, rough: 0.4, metal: 0.5 });
    rod(root, rail, 0.03, [0, 1.0, S0 - 0.05], [0, 2.5, S1], 10); // 난간벽 위
    rod(root, rail, 0.025, [0.2, 0.88, S0], [0.2, -0.62, S1], 10); // 내려가는 쪽
    rod(root, rail, 0.025, [0.2, 0.88, S0], [0.2, 0.88, S0 + 0.25], 6); rod(root, rail, 0.025, [0.2, 0.88, S0 + 0.25], [0.2, 0.3, S0 + 0.25], 6);
    rod(root, rail, 0.022, [-1.53, 0.9, S0], [-1.53, 2.4, S1], 10); rod(root, rail, 0.022, [1.53, 0.9, S0], [1.53, -0.6, S1], 10);
    for (const [x, sx] of [[-1.53, -1], [1.53, 1]]) for (const z of [S0, S1]) rod(root, rail, 0.01, [x, stairY(x, z + (z === S0 ? 0.01 : -0.01)) + 0.9, z], [x + sx * 0.07, stairY(x, z + (z === S0 ? 0.01 : -0.01)) + 0.9, z], 6);
    // 반층 계단참 창문(밤이라 어둡다)
    const win = grp(root, -0.9, 2.35, -6.19);
    box(win, MAT.alu, 0.95, 0.9, 0.06, 0, 0, 0); box(win, M('nightglass', { color: 0x050708, rough: 0.05, metal: 0.5 }), 0.85, 0.8, 0.02, 0, 0.05, 0.03);
    box(win, MAT.alu, 0.03, 0.8, 0.03, 0, 0.05, 0.04); box(win, MAT.alu, 1.0, 0.04, 0.14, 0, -0.02, 0.05);
    // 배관(스프링클러 입상관)
    rod(root, M('sprk', { color: 0x8a1f18, rough: 0.5 }), 0.04, [1.48, -1.6, -6.08], [1.48, 4.5, -6.08], 12);
    // 조명: 문 위 벽등, 위·아래 반층 계단참 벽등
    const wl = (x, y, z, ry, sh, i) => {
      const g = grp(root, x, y, z, ry); box(g, MAT.wplastic, 0.32, 0.14, 0.08, 0, -0.07, 0.04, { r: 0.02 });
      plane(g, R.em(0xf2f0e2, 2.2), 0.26, 0.09, 0, 0, 0.082).userData.noShadow = true;
      const p = new T.Vector3(0, 0, 0.3).applyAxisAngle(new T.Vector3(0, 1, 0), ry).add(new T.Vector3(x, y, z));
      R.point(p.x, p.y, p.z, { i, color: 0xf0ecd8, shadow: sh }); R.glow(root, p.x - (p.x - x) * 0.7, y, p.z - (p.z - z) * 0.7, 0.55, 0xf2f0e2, 0.4);
    };
    wl(-1.6, 2.45, -0.85, PI / 2, true, 4.2);
    wl(0.55, 3.6, -6.2, 0, true, 5.0);
    wl(0.8, 0.62, -6.2, 0, false, 2.6);
    // 소화기(소화전함 아래)
    const ext = grp(root, -1.42, 0, -1.92);
    box(ext, M('extbase', { color: 0x1a1a1a, rough: 0.7 }), 0.24, 0.03, 0.24, 0, 0, 0);
    cyl(ext, M('extred', { color: 0x9e1a12, rough: 0.35 }), 0.075, 0.075, 0.48, 0, 0.03, 0, 16);
    ball(ext, M('extred', { color: 0x9e1a12, rough: 0.35 }), 0.075, 0, 0.51, 0); cyl(ext, MAT.black, 0.02, 0.02, 0.08, 0, 0.56, 0, 8);
    rod(ext, MAT.black, 0.012, [0, 0.6, 0], [0.09, 0.5, 0.03], 6); rod(ext, MAT.black, 0.01, [0.09, 0.5, 0.03], [0.08, 0.2, 0.06], 6);
    // 층 안내판(소화전함 위)
    sign(root, 0.42, 0.2, 300, (c, w, h) => { c.fillStyle = '#d9d4c2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#555'; c.lineWidth = 4; c.strokeRect(3, 3, w - 6, h - 6); txt(c, '▲ 2F  옥상', w / 2, h * 0.32, h * 0.24, '#222'); txt(c, '▼ B1  주차장', w / 2, h * 0.7, h * 0.24, '#222'); }, -1.594, 1.86, -1.92, PI / 2);
  },
  objects: [
    // ── 나이트메어: 카메라 바로 옆 오른쪽 벽(금연 안내, 휴지통)
    { id: 'nosmoke', miss: true, nm: true, make: (root) => sign(root, 0.32, 0.42, 300, (c, w, h) => { c.fillStyle = '#ece6d6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c42a1e'; c.lineWidth = 12; c.beginPath(); c.arc(w / 2, h * 0.38, w * 0.36, 0, 7); c.stroke(); c.beginPath(); c.moveTo(w * 0.24, h * 0.18); c.lineTo(w * 0.76, h * 0.58); c.stroke(); c.fillStyle = '#333'; c.fillRect(w * 0.25, h * 0.35, w * 0.5, h * 0.06); txt(c, '금연', w / 2, h * 0.86, h * 0.13, '#111'); }, 1.595, 1.6, -0.45, -PI / 2) },
    { id: 'can', alt: true, nm: true, tint: 0x2a8a4a, make: (root, R, alt) => (alt ? bin(root, 1.0, -1.25, true) : bin(root, 1.38, -0.55)) },
    { id: 'number', size: false, alt: true, make(root, R, alt) {
      return sign(root, 0.9, 0.55, 260, (c, w, h) => { c.clearRect(0, 0, w, h); c.globalAlpha = 0.9; txt(c, alt ? 'B4' : '1F', w / 2, h / 2 + 6, h * 0.95, '#2d3a33', '900'); }, -1.593, 2.35, -3.15, PI / 2, { alpha: true });
    } },
    { id: 'door', size: false, alt: true, make: (root, R, alt) => door(R, root, -1.6, 0, -0.85, PI / 2, { w: 0.9, bar: true, window: true, open: alt ? 0.75 : 0, mat: M('sdoor', { color: 0x5d6b62, rough: 0.5, tex: 'metal', bump: 0.15 }), label: (c, w, h) => { c.fillStyle = '#1d6b3a'; c.fillRect(0, 0, w, h); txt(c, '1층 복도', w / 2, h / 2 + 2, h * 0.45, '#fff'); } }) },
    { id: 'hose', miss: true, make(root) {
      const g = grp(root, -1.6, 0.72, -1.92, PI / 2), red = M('hosebox', { color: 0x9a1c14, rough: 0.4 });
      box(g, red, 0.62, 0.95, 0.16, 0, 0, 0.08); box(g, M('hosewin', { color: 0x1a0b0a, rough: 0.1, metal: 0.4 }), 0.4, 0.42, 0.01, 0, 0.36, 0.16);
      box(g, MAT.steel, 0.03, 0.1, 0.02, 0.24, 0.42, 0.17);
      sign(g, 0.5, 0.1, 300, (c, w, h) => { c.fillStyle = '#9a1c14'; c.fillRect(0, 0, w, h); txt(c, '소화전', w / 2, h / 2 + 2, h * 0.7, '#fff'); }, 0, 0.12, 0.165);
      return g;
    } },
    { id: 'bucket', alt: true, tint: 0xb02a2a, make: (root, R, alt) => (alt ? bucket(root, -0.85, stairY(-1, S0 - 3.5 * RUN), S0 - 3.5 * RUN, false, 0xb09a2e) : bucket(root, 0.42, 0, -1.75, false, 0xb09a2e)) },
    { id: 'broom', miss: true, tint: 0x2a6ad0, make(root) { // 소화전함 옆 벽에 기대 둔 빗자루
      const g = grp(root, -1.42, 0, -1.5); g.rotation.z = 0.1; const k = grp(g, 0, 0, 0, PI / 2);
      cyl(k, MAT.wood, 0.013, 0.013, 1.25, 0, 0.1, 0, 8);
      box(k, M('bristle', { color: 0x8a7a4a, rough: 1 }), 0.3, 0.13, 0.07, 0, 0, 0, { r: 0.02 });
      return g;
    } },
  ],
  extras: [
    { id: 'bag', nm: true, make: (root) => suitcase(root, 1.25, -1.9, -0.5) },
    { id: 'doll', make: (root) => doll(root, -0.85, stairY(-1, S0 - 4.5 * RUN), S0 - 4.5 * RUN - 0.05, 0.25, 1.1) },
    { id: 'shoes', make: (root) => shoes(root, -0.6, -2.05, 0.35, 0x6a5a48) },
    { id: 'balloon', make: (root, R) => balloon(R, root, -0.55, 1.95, -3.2) },
  ],
  figures: [{ from: [-0.85, -5.5], to: [0.2, -1.05], tilt: 0.2 }],
};

// ───────────────────────── CAM 06 B2 주차장 (기둥 간격 7.5m 격자, 가운데 차로 + 양쪽 직각 주차)
const PZ = [-1.5, -9, -16.5, -24]; // 기둥/보 줄
const hazard = ctex(64, 64, (c, w, h) => { c.fillStyle = '#c7a21c'; c.fillRect(0, 0, w, h); c.fillStyle = '#141414'; for (let i = -2; i < 4; i++) { c.beginPath(); c.moveTo(i * 32, h); c.lineTo(i * 32 + 16, h); c.lineTo(i * 32 + 16 + 64, 0); c.lineTo(i * 32 + 64, 0); c.fill(); } });
hazard.wrapS = hazard.wrapT = T.RepeatWrapping;
function column(root, x, z, label) {
  const g = grp(root, x, 0, z);
  box(g, concrete(0x9a988e), 0.6, 2.75, 0.6, 0, 0, 0, { uv: 1.5 });
  box(g, M('hazard', { map: hazard, rough: 0.6, color: 0xffffff }), 0.62, 1.0, 0.62, 0, 0, 0, { uv: 0.5 });
  if (label) for (const ry of [0, PI / 2, PI, -PI / 2]) {
    const s = sign(g, 0.42, 0.42, 200, (c, w, h) => { c.fillStyle = '#1f4a8a'; c.fillRect(0, 0, w, h); txt(c, 'B2', w / 2, h * 0.3, h * 0.24, '#fff'); txt(c, label, w / 2, h * 0.68, h * 0.3, '#fff'); }, 0, 1.6, 0, ry);
    s.position.set(Math.sin(ry) * 0.302, 1.6, Math.cos(ry) * 0.302);
  }
  return g;
}
function trolley(root, x, z, ry) {
  const g = grp(root, x, 0, z, ry);
  box(g, M('trolley', { color: 0x2c4f7a, rough: 0.5, metal: 0.3 }), 0.95, 0.04, 0.6, 0, 0.14, 0, { r: 0.01 });
  box(g, MAT.rubber, 0.9, 0.006, 0.55, 0, 0.18, 0);
  for (const sx of [-0.4, 0.4]) for (const sz of [-0.24, 0.24]) { cyl(g, MAT.dsteel, 0.015, 0.015, 0.06, sx, 0.08, sz, 6); mesh2(g, sx, sz); }
  rod(g, MAT.steel, 0.014, [-0.47, 0.16, -0.26], [-0.5, 1.0, -0.26]); rod(g, MAT.steel, 0.014, [-0.47, 0.16, 0.26], [-0.5, 1.0, 0.26]); rod(g, MAT.steel, 0.014, [-0.5, 1.0, -0.26], [-0.5, 1.0, 0.26]);
  return g;
}
function mesh2(g, x, z) { const w = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.03, 12), MAT.rubber); w.rotation.x = PI / 2; w.position.set(x, 0.05, z); g.add(w); }
const parking = {
  id: 'parking', cam: 'CAM 06', name: 'B2 주차장', lights: [1], fog: 0.04, env: 0.08, exposure: 1.15,
  view: { pos: [-1.7, 2.12, -1.95], look: [0.9, 0.5, -15], fov: 64 },
  glimpse: [0.4, -6.8], // 잠깐 비치는 그것이 서는 자리
  build(root, R) {
    shell(root, 18, 30, 2.75, { floor: M('epoxy', { color: 0x5d625d, rough: 0.45, tex: 'concrete', bump: 0.4 }), ceil: concrete(0x6e6d67), wall: concrete(0x8d8b81) }, { uv: { floor: 3, ceil: 3, wall: 3 } });
    slab(root, M('pkwall', { color: 0x3f5a48, rough: 0.6, tex: 'concrete', bump: 0.4 }), -9, 0, -30, 9, 1.0, -29.99, { uv: 3 });
    sign(root, 1.4, 0.9, 200, (c, w, h) => { c.clearRect(0, 0, w, h); txt(c, 'B2', w / 2, h / 2, h * 0.9, 'rgba(230,226,210,.9)', '900'); }, -4, 1.9, -29.98, 0, { alpha: true });
    // 보(기둥 줄 위), 기둥, 배관
    for (const z of PZ) slab(root, concrete(0x76756e), -9, 2.2, z - 0.3, 9, 2.75, z + 0.3, { uv: 3 });
    const labels = { '-9': 'C-2', '-16.5': 'C-3', '-24': 'C-4', '-1.5': 'C-1' };
    for (const z of PZ) for (const x of [-3.15, 3.15, -8.45, 8.45]) column(root, x, z, Math.abs(x) < 4 ? (x > 0 ? 'D' : 'B') + labels[z].slice(1) : null);
    const red = M('sprinkler', { color: 0x8a1f18, rough: 0.5 });
    rod(root, red, 0.05, [-4.6, 2.6, 0.3], [-4.6, 2.6, -30], 12); rod(root, red, 0.05, [1.2, 2.62, 0.3], [1.2, 2.62, -30], 12);
    slab(root, M('duct', { color: 0x8c9090, rough: 0.4, metal: 0.6, tex: 'metal', bump: 0.2 }), 5, 2.1, -30, 5.7, 2.55, 0.3, { uv: 2 });
    rod(root, M('conduit', { color: 0x5a5c5a, rough: 0.5, metal: 0.5 }), 0.02, [-6, 2.62, 0.3], [-6, 2.62, -30], 6);
    // 바닥 도색: 주차칸, 중앙선, 화살표
    const lineM = M('pline', { color: 0xd4d2c8, rough: 0.6 });
    for (const sx of [-1, 1]) {
      for (let z = -1.5; z >= -29; z -= 2.5) slab(root, lineM, sx * 3.5, 0, z - 0.06, sx * 8.6, 0.006, z + 0.06, { uv: false });
      slab(root, lineM, sx * 3.45, 0, -29, sx * 3.57, 0.006, -0.5, { uv: false });
    }
    for (let z = -2; z > -29; z -= 2.2) slab(root, M('yline', { color: 0xb59a1e, rough: 0.6 }), -0.06, 0, z - 1.0, 0.06, 0.006, z, { uv: false });
    decal(root, 0.9, 2.4, 80, (c, w, h) => { c.fillStyle = 'rgba(220,218,206,.85)'; c.beginPath(); c.moveTo(w / 2, 8); c.lineTo(w - 6, h * 0.35); c.lineTo(w * 0.66, h * 0.35); c.lineTo(w * 0.66, h - 8); c.lineTo(w * 0.34, h - 8); c.lineTo(w * 0.34, h * 0.35); c.lineTo(6, h * 0.35); c.fill(); }, -1.5, -6.5);
    // 다른 주차 차량
    sedan(root, -5.95, -20.25, 0, 0x1d1f22);
    sedan(root, 5.95, -17.75, PI, 0xb9bbb6);
    sedan(root, -5.95, -7.75, 0, 0x5a1f1d);
    // 비상구
    door(R, root, 6.5, 0, -30, 0, { w: 0.9, bar: true, window: true, mat: M('pkdoor', { color: 0x6b6f6a, rough: 0.5 }) });
    const ex = sign(root, 0.42, 0.16, 300, (c, w, h) => { c.fillStyle = '#0c7a3a'; c.fillRect(0, 0, w, h); txt(c, '🏃 비상구', w / 2, h / 2 + 2, h * 0.55, '#eafff0'); }, 6.5, 2.3, -29.97, 0, { glow: 1.6 });
    R.E.push([ex.material, 1.6, true]); R.glow(root, 6.5, 2.3, -29.9, 0.9, 0x4dff8a, 0.35, true);
    // 조명: 차로와 주차칸 위 형광등(하나는 나가 있다)
    for (const [x, z, sh, on] of [[0, -5.2, true, 1], [0, -12.8, true, 1], [0, -20.2, false, 1], [0, -27, false, 1], [5.9, -5.2, false, 1], [-5.9, -12.8, false, 1], [5.9, -12.8, false, 0], [-5.9, -5.2, false, 1], [-5.9, -20.2, false, 1]]) {
      batten(R, root, x, 2.7, z, 1.2, PI / 2, { up: 2.2, shadow: sh, i: on ? 26 : 0, ei: on ? 3 : 0.02, gop: on ? 0.4 : 0, light: !!on });
    }
  },
  objects: [
    // ── 나이트메어: 카메라 옆 기둥 주변(쌓아 둔 고깔, 휴지통)
    { id: 'cones', alt: true, nm: true, tint: 0x2a8a4a, make(root, R, alt) {
      const g = grp(root, alt ? 0.6 : 2.55, 0, alt ? -3.4 : -2.3);
      if (alt) { cone(g, 0, 0); cone(g, 0.5, 0.2); cone(g, -0.45, 0.3, true); } else { for (let i = 0; i < 4; i++) { const c = cone(g, 0, 0); c.position.y = i * 0.07; } }
      return g;
    } },
    { id: 'trash', miss: true, nm: true, tint: 0xc02a2a, make(root) { const g = grp(root, -3.15, 0, -2.4), m = M('ptrash', { color: 0x3a6a46, rough: 0.5 }); cyl(g, m, 0.25, 0.22, 0.85, 0, 0, 0, 18); cyl(g, M('ptrash2', { color: 0x2a4a32, rough: 0.5 }), 0.27, 0.27, 0.06, 0, 0.85, 0, 18); return g; } },
    { id: 'car', size: false, miss: true, alt: true, tint: 0x8a1a1a, make: (root, R, alt) => (alt ? sedan(root, -5.95, -12.75, 0, 0xa8aca8, { plate: '34나 7281' }) : sedan(root, 5.95, -10.25, PI, 0xa8aca8, { plate: '34나 7281' })) },
    { id: 'cone', miss: true, alt: true, tint: 0x2a6ad0, make: (root, R, alt) => cone(root, 1.7, -7.6, alt) },
    { id: 'cart', alt: true, tint: 0xc0a020, make: (root, R, alt) => (alt ? trolley(root, 0.3, -6.3, 0.75) : trolley(root, 4.3, -8.0, PI + 0.15)) },
  ],
  extras: [
    { id: 'shoes', nm: true, make: (root) => shoes(root, -0.6, -2.9, 0.4, 0x6a5a48) },
    { id: 'balloon', make: (root, R) => balloon(R, root, 0.7, 1.35, -6.8) },
    { id: 'suitcase', make: (root) => suitcase(root, 0.8, -6.6, -0.3) },
    { id: 'doll', make: (root) => doll(root, 2.2, 0, -6.6, -0.35, 1.25) },
  ],
  figures: [
    { from: [3.95, -8.35], to: [-1.1, -3.5], turn: -1.4 },
    { from: [0.3, -14.5], to: [-1.5, -3.7] },
  ],
};

// ───────────────────────── CAM 00 감시실 (당신이 있는 방, 셋째 밤 2시 이후에만 나타남)
const security = {
  id: 'security', cam: 'CAM 00', name: '감시실', lights: [1], fog: 0.04, env: 0.07, exposure: 1.3,
  view: { pos: [1.55, 2.32, 0.25], look: [-0.35, 0.8, -3.8], fov: 62 },
  glimpse: [0.3, -2.35], // 잠깐 비치는 그것이 서는 자리
  build(root, R) {
    shell(root, 4.6, 4.4, 2.6, { floor: M('secfloor', { color: 0x4a4a46, rough: 0.6, tex: 'lino', bump: 0.3 }), ceil: M('ceilpanel', { color: 0xb3b0a5, rough: 0.9, tex: 'panel', bump: 0.4 }), wall: plaster(0x8e8c80) }, { base: base(), uv: { floor: 1.5, ceil: 1.2, wall: 2 } });
    const dk = desk(root, 0, -4.0, 3.2, 0.75, 0, { top: M('secdesk', { color: 0x3a3936, rough: 0.5 }) });
    for (const [x, s] of [[-0.85, 2], [0, 3], [0.85, 5]]) monitor(R, dk, x, 0.74, -0.12, x * -0.25, { on: true, map: feedTex(s), color: 0xffffff, ei: 1.1, w: 0.62, h: 0.37 });
    // 벽걸이 모니터 4대
    for (let i = 0; i < 4; i++) {
      const x = -1.35 + i * 0.9, g = grp(root, x, 1.75, -4.38);
      box(g, M('bezel', { color: 0x141414, rough: 0.4 }), 0.72, 0.43, 0.04, 0, 0, 0, { r: 0.008 });
      plane(g, R.em(0xffffff, 0.8, { map: feedTex(i + 7) }), 0.68, 0.39, 0, 0.215, 0.042).userData.noShadow = true;
    }
    keyboard(dk, 0, 0.74, 0.12); papers(dk, -1.2, 0.74, 0.1, 4, 0.2);
    // LED 시계
    sign(root, 0.4, 0.14, 300, (c, w, h) => { c.fillStyle = '#060404'; c.fillRect(0, 0, w, h); txt(c, '04:13', w / 2, h / 2 + 2, h * 0.75, '#ff3b22', 'bold', 'center', 'monospace'); }, 0, 2.35, -4.385, 0, { glow: 1.4 });
    sign(root, 0.3, 0.42, 300, (c, w, h) => { c.fillStyle = '#ddd8c8'; c.fillRect(0, 0, w, h); txt(c, '근무 수칙', w / 2, 24, 18, '#111'); scribble(c, 14, 54, w - 28, 9, '#444', 14); }, -2.295, 1.5, -2.2, PI / 2);
    const cab = grp(root, -1.95, 0, -1.0, PI / 2); box(cab, M('cab', { color: 0x7b7f7c, rough: 0.45, metal: 0.4 }), 0.9, 1.1, 0.45, 0, 0, 0);
    chair(root, 0, -3.05, PI + 0.1);
    // 조명: 모니터 빛 + 문 쪽 천장등(약하게)
    R.point(0, 1.1, -3.5, { i: 2.4, color: 0xb8d0dc, shadow: true });
    R.point(0, 1.9, -3.9, { i: 1.2, color: 0xa8c0cc });
    troffer(R, root, 1.2, 2.6, -1.2, 1.2, 0.6, { i: 5, ei: 0.8, gop: 0.15 });
  },
  self: (root) => seated(root, 0, -3.05, PI + 0.1, { turn: true }),
  objects: [
    { id: 'door', size: false, alt: true, tint: 0x8a2a2a, make: (root, R, alt) => door(R, root, 2.3, 0, -1.9, -PI / 2, { window: true, open: alt ? 0.9 : 0 }) },
    { id: 'mug', miss: true, tint: 0xb02020, make: (root) => mug(root, 0.72, 0.74, -3.78) },
    { id: 'you', size: false, miss: true, make: (root) => seated(root, 0, -3.05, PI + 0.1) },
  ],
  extras: [{ id: 'doll', make: (root) => doll(root, -1.4, 0.74, -3.95, 0.35, 1.0) }],
  figures: [{ from: [2.0, -1.9], to: [0.75, -1.4], tilt: 0.25 }],
};


// ════════════════════════ 나이트메어 전용 카메라 ════════════════════════
// 노란 '미끄럼 주의' 입간판
function caution(root, x, z, ry = 0) {
  const g = grp(root, x, 0, z, ry), y = M('caution', { color: 0xc9a20e, rough: 0.5 });
  const face = ctex(128, 256, (c, w, h) => { c.fillStyle = '#d8ae10'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.beginPath(); c.moveTo(w / 2, 30); c.lineTo(w - 18, 120); c.lineTo(18, 120); c.fill(); c.fillStyle = '#d8ae10'; c.beginPath(); c.moveTo(w / 2, 52); c.lineTo(w - 36, 110); c.lineTo(36, 110); c.fill(); c.fillStyle = '#111'; c.fillRect(w / 2 - 4, 66, 8, 28); c.fillRect(w / 2 - 4, 98, 8, 8); txt(c, '미끄럼', w / 2, 160, 26, '#111'); txt(c, '주의', w / 2, 196, 26, '#111'); });
  const fm = new T.MeshStandardMaterial({ map: face, roughness: 0.5 });
  for (const k of [-1, 1]) {
    const p = grp(g, 0, 0, k * 0.17); p.rotation.x = k * 0.27;
    box(p, y, 0.3, 0.62, 0.02, 0, 0, 0, { r: 0.008 });
    plane(p, fm, 0.27, 0.55, 0, 0.32, k * 0.011, 0, k > 0 ? 0 : PI).userData.noShadow = true;
  }
  return g;
}
// 나무 의자
function woodChair(root, x, z, ry = 0, tip = false) {
  const g = grp(root, x, 0, z, ry), w = MAT.lwood, leg = MAT.dsteel;
  const b = grp(g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(b, leg, 0.025, 0.44, 0.025, sx * 0.19, 0, sz * 0.19);
  box(b, w, 0.42, 0.03, 0.42, 0, 0.44, 0, { r: 0.01 });
  for (const sx of [-1, 1]) box(b, leg, 0.022, 0.42, 0.022, sx * 0.19, 0.47, -0.2);
  box(b, w, 0.42, 0.14, 0.02, 0, 0.72, -0.2, { r: 0.006 });
  if (tip) { b.rotation.x = -PI / 2; b.position.set(0, 0.2, 0.47); }
  return g;
}

// ───────────────────────── CAM 07 1F 화장실
// 오른쪽 위 구석에서 칸막이 세 칸을 내려다본다. 왼쪽 벽은 세면대와 거울, 오른쪽 벽(돌려 봐야 보인다)은 소변기
const RT = { tile: () => M('rtile', { color: 0xb4b4aa, rough: 0.3, tex: 'tile', bump: 0.25 }), part: () => M('stallp', { color: 0x5f6e68, rough: 0.42 }) };
function stallDoor(root, x0, open) { // 경첩은 왼쪽, 안쪽으로 열린다
  const g = grp(root, x0, 0.25, -4.5, open ? 1.05 : 0);
  slab(g, RT.part(), 0.01, 0, -0.015, 0.89, 1.7, 0.015);
  box(g, MAT.steel, 0.05, 0.035, 0.03, 0.8, 0.82, 0.03, { r: 0.01 });
  sign(g, 0.07, 0.035, 400, (c, w, h) => { c.fillStyle = open ? '#2e7a3a' : '#a3241b'; c.fillRect(0, 0, w, h); }, 0.8, 0.95, 0.017);
  return g;
}
const restroom = {
  id: 'restroom', cam: 'CAM 07', name: '1F 화장실', lights: [1], fog: 0.035, env: 0.12, exposure: 1.1, nm: true,
  view: { pos: [1.95, 2.42, -0.3], look: [-0.6, 0.75, -5.2], fov: 62 },
  glimpse: [-1.55, -2.5],
  build(root, R) {
    shell(root, 5, 6, 2.6, { floor: M('rfloor', { color: 0x6e6d66, rough: 0.25, tex: 'tile', bump: 0.3 }), ceil: M('ceilpanel', { color: 0xb3b0a5, rough: 0.9, tex: 'panel', bump: 0.4 }), wall: RT.tile() }, { uv: { floor: 1.2, ceil: 1.2, wall: 0.8 } });
    // 칸막이 세 칸(뒷벽 쪽)
    for (const x of [-1.5, -0.5, 0.5]) slab(root, RT.part(), x - 0.015, 0.15, -6, x + 0.015, 2.0, -4.5);
    for (const x of [-2.5, -1.5, -0.5]) { slab(root, RT.part(), x, 0.15, -4.52, x + 0.05, 2.0, -4.48); slab(root, RT.part(), x + 0.95, 0.15, -4.52, x + 1.0, 2.0, -4.48); }
    slab(root, MAT.alu, -2.5, 1.98, -4.53, 0.52, 2.02, -4.47);
    const por = M('porcelain', { color: 0xdedcd2, rough: 0.18 });
    for (const x of [-2.0, -1.0, 0.0]) { // 변기
      box(root, por, 0.4, 0.38, 0.18, x, 0.38, -5.9, { r: 0.04 });
      lathe(root, por, [[0, 0], [0.12, 0], [0.16, 0.3], [0.19, 0.38], [0.17, 0.4], [0, 0.4]], x, 0, -5.45, 20);
      rod(root, MAT.steel, 0.012, [x + 0.42, 0.75, -6], [x + 0.42, 0.75, -5.9]);
      cyl(root, MAT.wplastic, 0.06, 0.06, 0.1, x + 0.42, 0.7, -5.85, 12, { rx: PI / 2 });
    }
    stallDoor(root, -2.45, false); stallDoor(root, -0.45, false);
    // 세면대·거울(왼쪽 벽)
    const ctr = M('rcounter', { color: 0x3b3a37, rough: 0.25, tex: 'concrete', bump: 0.1 });
    slab(root, ctr, -2.5, 0.8, -3.3, -1.95, 0.85, -0.85);
    slab(root, M('rskirt', { color: 0x2a2a28, rough: 0.5 }), -2.0, 0.6, -3.3, -1.95, 0.8, -0.85);
    for (const z of [-1.2, -2.05, -2.9]) {
      lathe(root, por, [[0, 0], [0.16, 0.02], [0.2, 0.08], [0.21, 0.09], [0, 0.09]], -2.2, 0.79, z, 20);
      cyl(root, M('drain', { color: 0x111111, rough: 0.4 }), 0.18, 0.18, 0.004, -2.2, 0.875, z, 20);
      rod(root, MAT.steel, 0.012, [-2.44, 0.86, z], [-2.44, 1.06, z]); rod(root, MAT.steel, 0.01, [-2.44, 1.05, z], [-2.32, 1.03, z]);
    }
    plane(root, M('mirror', { color: 0xa8b0aa, rough: 0.16, metal: 0.55 }), 2.4, 0.85, -2.488, 1.45, -2.05, 0, PI / 2).userData.noShadow = true;
    slab(root, MAT.alu, -2.5, 1.86, -3.27, -2.47, 1.89, -0.83); slab(root, MAT.alu, -2.5, 1.01, -3.27, -2.47, 1.04, -0.83);
    // 출입문(왼쪽 벽 앞쪽, 돌려 봐야 보인다)
    door(R, root, -2.5, 0, -0.15, PI / 2, { label: (c, w, h) => { c.fillStyle = '#c9c4b2'; c.fillRect(0, 0, w, h); txt(c, '화장실', w / 2, h / 2 + 2, h * 0.5, '#2a2a26'); } });
    // 소변기(오른쪽 벽)
    for (const z of [-1.45, -2.25]) {
      const u = grp(root, 2.5, 0, z, -PI / 2);
      box(u, por, 0.36, 0.62, 0.3, 0, 0.45, 0.15, { r: 0.08 });
      box(u, M('urin', { color: 0x9a9890, rough: 0.2 }), 0.26, 0.4, 0.05, 0, 0.55, 0.3, { r: 0.05 });
      rod(u, MAT.steel, 0.015, [0, 1.07, 0.04], [0, 1.4, 0.04]);
    }
    slab(root, RT.part(), 2.05, 0.4, -1.86, 2.5, 1.6, -1.83);
    decal(root, 0.25, 0.25, 100, (c, w, h) => { c.fillStyle = '#1a1a1a'; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 2, 0, 7); c.fill(); c.strokeStyle = '#3a3a3a'; c.lineWidth = 3; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(6, 6 + i * 4.5); c.lineTo(w - 6, 6 + i * 4.5); c.stroke(); } }, 0.6, -3.3);
    // 작은 젖빛 창(뒷벽 오른쪽 위)
    plane(root, R.em(0x6a7688, 0.25), 0.9, 0.45, 1.5, 2.1, -5.99).userData.noShadow = true;
    slab(root, MAT.alu, 1.03, 1.85, -6, 1.97, 1.88, -5.95);
    for (const [x, z, sh] of [[-0.6, -2.4, true], [1.3, -3.4, false]]) troffer(R, root, x, 2.6, z, 1.2, 0.6, { shadow: sh, i: 20 });
    R.point(-1.0, 2.2, -5.3, { i: 0.8, dist: 4, color: 0xe8ece0 }); // 칸 안으로 번지는 빛
  },
  objects: [
    { id: 'stall', size: false, alt: true, tint: 0x9a3a2a, make: (root, R, alt) => stallDoor(root, -1.45, alt) },
    { id: 'bin', alt: true, tint: 0x3a7ad0, make: (root, R, alt) => bin(root, -2.22, -3.72, alt) },
    { id: 'towel', miss: true, tint: 0xd06a8a, make(root) { const g = grp(root, -2.47, 1.25, -3.72, PI / 2); box(g, MAT.wplastic, 0.3, 0.4, 0.12, 0, 0, 0.06, { r: 0.02 }); box(g, MAT.paper, 0.22, 0.03, 0.04, 0, -0.01, 0.1); return g; } },
    { id: 'soap', miss: true, tint: 0x40c070, make(root) { const g = grp(root, -2.47, 1.12, -1.62, PI / 2); box(g, MAT.wplastic, 0.11, 0.18, 0.1, 0, 0, 0.05, { r: 0.02 }); box(g, MAT.steel, 0.03, 0.02, 0.05, 0, -0.01, 0.1); return g; } },
    { id: 'mop', alt: true, tint: 0x3060c0, make(root, R, alt) {
      const g = alt ? grp(root, 0.9, 0, -2.6, 0.6) : grp(root, 1.85, 0, -5.4, 0.2);
      bucket(g, 0, 0, 0, false, 0xc8a01a);
      rod(g, MAT.lwood, 0.012, [0.02, 0.12, 0], [0.12, 1.35, -0.12]);
      ball(g, M('mophead', { color: 0x8e8a7c, rough: 1, tex: 'fabric', bump: 0.6 }), 0.1, 0.02, 0.2, 0, 1, 0.8, 1, 8);
      return g;
    } },
    { id: 'chart', miss: true, make: (root) => sign(root, 0.3, 0.42, 300, (c, w, h) => { c.fillStyle = '#e4e0d0'; c.fillRect(0, 0, w, h); txt(c, '청소 점검표', w / 2, 22, 17, '#111'); c.strokeStyle = '#555'; c.lineWidth = 1.5; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(10, 44 + i * 14); c.lineTo(w - 10, 44 + i * 14); c.stroke(); } scribble(c, 14, 52, w * 0.6, 6, '#333', 14); }, 1.2, 1.5, -5.99) },
    { id: 'door', size: false, alt: true, nm: true, make: (root, R, alt) => (alt ? door(R, root, -2.5, 0, -0.15, PI / 2, { open: 0.7, label: (c, w, h) => { c.fillStyle = '#c9c4b2'; c.fillRect(0, 0, w, h); txt(c, '화장실', w / 2, h / 2 + 2, h * 0.5, '#2a2a26'); } }) : grp(root)) },
    { id: 'roll', miss: true, nm: true, tint: 0xd04040, make(root) { const g = grp(root, 2.2, 0, -3.0); cyl(g, MAT.paper, 0.06, 0.06, 0.1, 0, 0, 0, 14); cyl(g, MAT.paper, 0.06, 0.06, 0.1, 0.02, 0.1, 0.01, 14); return g; } },
  ],
  extras: [
    { id: 'feet', make(root) { // 첫째 칸 문 아래로 보이는 발
      const g = grp(root, -2.0, 0, -4.62); shoes(g, 0, 0, 0, 0x2a1a14);
      for (const k of [-1, 1]) cyl(g, M('trouser', { color: 0x121212, rough: 0.9 }), 0.045, 0.045, 0.24, k * 0.07, 0.06, -0.08, 10);
      return g;
    } },
    { id: 'wet', make: (root) => caution(root, 0.7, -3.4, 0.4) },
    { id: 'doll', make: (root) => doll(root, -2.2, 0.85, -2.47, PI / 2 - 0.3, 1.0) },
    { id: 'shoes', nm: true, make: (root) => shoes(root, 1.95, -1.85, -PI / 2, 0x3a1612) },
  ],
  figures: [
    { from: [-1.0, -5.2], to: [0.9, -1.4], tilt: 0.1 },
    { from: [-2.0, -1.0], to: [0.6, -1.2], turn: 1.2 },
  ],
};

// ───────────────────────── CAM 08 3F 탕비실
const pantry = {
  id: 'pantry', cam: 'CAM 08', name: '3F 탕비실', lights: [1], fog: 0.035, env: 0.12, exposure: 1.05, nm: true,
  view: { pos: [1.75, 2.36, -0.3], look: [-0.55, 0.8, -4.6], fov: 62 },
  glimpse: [-0.9, -3.7],
  trails: [{ from: [1.25, -3.9], to: [0.95, -0.9] }, { from: [-1.85, -3.9], to: [-1.3, -0.9] }], // 발자국(탁자 밑을 피해서)
  build(root, R) {
    shell(root, 4.6, 5, 2.6, { floor: M('lino2', { color: 0x7a7468, rough: 0.35, tex: 'lino', bump: 0.25 }), ceil: M('ceilpanel', { color: 0xb3b0a5, rough: 0.9, tex: 'panel', bump: 0.4 }), wall: plaster(0xa8a394, 'p') }, { base: base(), uv: { floor: 1.6, ceil: 1.2, wall: 2 } });
    const cab = M('kcab', { color: 0xc9c3b2, rough: 0.5 }), line = M('kline', { color: 0x4a4740, rough: 0.6 });
    slab(root, cab, -2.3, 0.1, -5, 0.95, 0.86, -4.42); slab(root, M('kick', { color: 0x1c1a17, rough: 0.7 }), -2.3, 0, -4.46, 0.95, 0.1, -4.44);
    slab(root, M('ktop', { color: 0x575550, rough: 0.3, tex: 'concrete', bump: 0.1 }), -2.3, 0.86, -5, 0.97, 0.9, -4.38);
    for (let x = -2.3; x < 0.9; x += 0.54) { slab(root, line, x + 0.53, 0.12, -4.42, x + 0.54, 0.84, -4.41); box(root, MAT.steel, 0.012, 0.012, 0.1, x + 0.47, 0.72, -4.4, { rx: PI / 2 }); }
    slab(root, cab, -2.3, 1.55, -5, 0.95, 2.25, -4.68);
    for (let x = -2.3; x < 0.9; x += 0.54) slab(root, line, x + 0.53, 1.56, -4.68, x + 0.54, 2.24, -4.67);
    plane(root, M('splash', { color: 0xb8b6aa, rough: 0.3, tex: 'tile', bump: 0.2 }), 3.25, 0.65, -0.675, 1.22, -4.995).userData.noShadow = true;
    slab(root, M('sinkin', { color: 0x8c908e, rough: 0.25, metal: 0.7 }), -1.2, 0.86, -4.85, -0.65, 0.905, -4.5);
    slab(root, M('sinkhole', { color: 0x15161a, rough: 0.3 }), -1.15, 0.9, -4.8, -0.7, 0.906, -4.55);
    rod(root, MAT.steel, 0.012, [-0.92, 0.9, -4.92], [-0.92, 1.18, -4.92]); rod(root, MAT.steel, 0.01, [-0.92, 1.17, -4.92], [-0.92, 1.12, -4.72]);
    // 커피 머신
    const cm = grp(root, -0.25, 0.9, -4.75); box(cm, MAT.plastic, 0.28, 0.38, 0.32, 0, 0, 0, { r: 0.02 }); cyl(cm, M('carafe', { color: 0x1a1612, rough: 0.1, opacity: 0.8 }), 0.06, 0.07, 0.14, 0, 0.02, 0.1, 14); sign(cm, 0.05, 0.02, 400, (c, w, h) => { c.fillStyle = '#ff4020'; c.fillRect(0, 0, w, h); }, 0.08, 0.3, 0.161, 0, { glow: 1.2 });
    // 정수기(왼쪽 벽)
    const wd = grp(root, -2.05, 0, -2.4, PI / 2); box(wd, MAT.wplastic, 0.32, 1.05, 0.34, 0, 0, 0, { r: 0.02 }); cyl(wd, M('bottle', { color: 0x5a8ab0, rough: 0.1, opacity: 0.55 }), 0.13, 0.13, 0.4, 0, 1.05, 0, 18); box(wd, MAT.plastic, 0.2, 0.08, 0.06, 0, 0.72, 0.18); for (const k of [-1, 1]) box(wd, M(k < 0 ? 'tapb' : 'tapr', { color: k < 0 ? 0x2a5aa8 : 0xa82a22, rough: 0.4 }), 0.03, 0.04, 0.03, k * 0.05, 0.66, 0.2);
    sign(root, 0.5, 0.36, 300, (c, w, h) => { c.fillStyle = '#d9d3c0'; c.fillRect(0, 0, w, h); txt(c, '탕비실 이용 안내', w / 2, 22, 18, '#111'); scribble(c, 16, 52, w - 32, 6, '#444', 14); }, -2.295, 1.6, -3.3, PI / 2);
    // 둥근 탁자
    const tb = grp(root, -0.35, 0, -2.55); cyl(tb, M('ttop', { color: 0xbdb7a6, rough: 0.4 }), 0.48, 0.48, 0.03, 0, 0.72, 0, 28); cyl(tb, MAT.dsteel, 0.03, 0.03, 0.7, 0, 0.02, 0, 10); cyl(tb, MAT.dsteel, 0.25, 0.25, 0.02, 0, 0, 0, 20);
    woodChair(root, -1.0, -2.95, 0.9); woodChair(root, 0.25, -3.05, -0.8);
    // 냉장고
    for (const [x, z, sh] of [[-0.4, -2.6, true]]) troffer(R, root, x, 2.6, z, 1.2, 0.6, { shadow: sh, i: 24 });
    R.point(-0.7, 1.45, -4.6, { i: 0.9, dist: 3, color: 0xffe6c0 }); R.glow(root, -0.7, 1.5, -4.6, 1.2, 0xffe6c0, 0.12);
    // 오른쪽 벽: 분리수거함, 달력 (돌려 봐야 보인다)
    sign(root, 0.36, 0.5, 300, (c, w, h) => { c.fillStyle = '#ece6d6'; c.fillRect(0, 0, w, h); c.fillStyle = '#8a2a22'; c.fillRect(0, 0, w, 40); txt(c, '11월', w / 2, 21, 22, '#fff'); c.strokeStyle = '#999'; for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) c.strokeRect(6 + j * ((w - 12) / 7), 50 + i * 16, (w - 12) / 7, 16); c.fillStyle = '#b02020'; c.beginPath(); c.arc(6 + 2.5 * ((w - 12) / 7), 50 + 2.5 * 16, 7, 0, 7); c.fill(); }, 2.295, 1.55, -1.15, -PI / 2);
  },
  objects: [
    { id: 'fridge', size: false, alt: true, tint: 0x5a7ad0, make(root, R, alt) {
      const g = grp(root, 1.62, 0, -4.6), w = M('fridge', { color: 0xd9d8d0, rough: 0.35 });
      slab(g, w, -0.36, 0, -0.38, 0.36, 1.8, 0.3);
      const d = grp(g, 0.36, 0, 0.3, alt ? 1.2 : 0); slab(d, w, -0.72, 0.02, 0, 0, 1.78, 0.05); box(d, MAT.steel, 0.02, 0.4, 0.03, -0.66, 1.0, 0.05);
      if (alt) { slab(g, R.em(0xe8f0ff, 0.9), -0.33, 0.05, 0.25, 0.33, 1.75, 0.255); for (const y of [0.5, 0.9, 1.3]) slab(g, MAT.glass, -0.33, y, -0.35, 0.33, y + 0.01, 0.25); R.point(1.62, 1.0, -4.0, { i: 1.4, dist: 3, color: 0xe0eaff }); }
      return g;
    } },
    { id: 'micro', alt: true, tint: 0xc04040, make(root, R, alt) {
      const g = grp(root, -1.8, 0.9, -4.7); box(g, MAT.wplastic, 0.5, 0.3, 0.36, 0, 0, 0, { r: 0.015 });
      const d = grp(g, -0.25, 0, 0.18, alt ? -1.4 : 0); slab(d, MAT.dglass, 0, 0.03, 0, 0.36, 0.27, 0.02); box(d, MAT.plastic, 0.02, 0.18, 0.03, 0.33, 0.06, 0.03);
      box(g, MAT.plastic, 0.1, 0.26, 0.01, 0.18, 0.02, 0.181);
      if (alt) { slab(g, R.em(0xffd9a0, 0.6), -0.22, 0.03, -0.16, 0.12, 0.27, 0.17); }
      return g;
    } },
    { id: 'kettle', miss: true, tint: 0x40b0a0, make(root) { const g = grp(root, 0.55, 0.9, -4.72); lathe(g, M('kettle', { color: 0xd8d6cc, rough: 0.3 }), [[0, 0], [0.08, 0], [0.085, 0.18], [0.06, 0.22], [0, 0.23]], 0, 0, 0, 16); mesh(g, new T.TorusGeometry(0.06, 0.012, 6, 12, PI), MAT.plastic, 0.07, 0.13, 0, 0, 0, -PI / 2); return g; } },
    { id: 'mugs', miss: true, make(root) { const g = grp(root, 0.2, 0.9, -4.6); mug(g, 0, 0, 0, 0xc23a2a); mug(g, 0.1, 0, -0.06, 0x2a4a7a); mug(g, -0.08, 0, -0.1, 0xe2ddd0); g.scale.setScalar(1.25); return g; } },
    { id: 'chair', alt: true, tint: 0x3a8a4a, make: (root, R, alt) => (alt ? woodChair(root, 0.55, -1.7, PI * 0.9) : woodChair(root, -0.35, -1.85, PI)) },
    { id: 'clock', miss: true, make: (root) => clock(root, -0.6, 2.4, -5, 0, 0.13) },
    { id: 'bins', alt: true, nm: true, tint: 0xa040a0, make(root, R, alt) {
      const g = grp(root, 2.02, 0, -1.9);
      [[0x2a5aa8, 0], [0xc8a01a, 0.42], [0x2e7a3a, 0.84]].forEach(([c, z], i) => {
        const b = grp(g, 0, 0, -z); box(b, M('rbin' + c, { color: c, rough: 0.5 }), 0.38, 0.6, 0.38, 0, 0, 0, { r: 0.02 });
        if (alt && i === 1) { b.rotation.z = PI / 2; b.position.set(-0.32, 0.19, -z + 0.05); for (let k = 0; k < 4; k++) cyl(g, M('can', { color: 0x9aa0a0, rough: 0.3, metal: 0.7 }), 0.033, 0.033, 0.12, -0.7 - k * 0.12, 0.033, -z + (k % 2) * 0.1, 10, { rz: PI / 2 });
        }
      });
      return g;
    } },
    { id: 'cal', miss: true, nm: true, make: (root) => sign(root, 0.36, 0.3, 300, (c, w, h) => { c.fillStyle = '#d8d0b8'; c.fillRect(0, 0, w, h); txt(c, '분리수거', w / 2, 30, 26, '#2a5a2a'); scribble(c, 14, 60, w - 28, 4, '#555', 14); }, 2.295, 1.1, -2.3, -PI / 2) },
  ],
  extras: [
    { id: 'knife', make(root) { const g = grp(root, -0.25, 0.755, -2.45, 0.7); box(g, M('blade', { color: 0xb8bcbc, rough: 0.2, metal: 0.9 }), 0.035, 0.004, 0.2, 0, 0, 0.1); box(g, MAT.black, 0.03, 0.02, 0.11, 0, 0, -0.05, { r: 0.008 }); return g; } },
    { id: 'doll', make: (root) => doll(root, -0.6, 0.75, -2.7, 0.4, 1.0) },
    { id: 'balloon', make: (root, R) => balloon(R, root, -1.4, 1.5, -3.6, 1.2) },
    { id: 'shoes', nm: true, make: (root) => shoes(root, 1.85, -0.75, -PI / 2 - 0.2) },
  ],
  figures: [
    { from: [-1.6, -4.0], to: [0.6, -1.3] },
    { from: [1.3, -3.9], to: [1.0, -1.2], turn: -0.8 },
  ],
};

// ───────────────────────── CAM 09 B1 기계실
const machine = {
  id: 'machine', cam: 'CAM 09', name: 'B1 기계실', lights: [1], fog: 0.045, env: 0.09, exposure: 1.3, nm: true,
  view: { pos: [2.85, 2.9, -0.3], look: [-0.6, 0.6, -6.2], fov: 62 },
  glimpse: [0.1, -5.0],
  build(root, R) {
    shell(root, 7, 8, 3.2, { floor: concrete(0x5e5d57), ceil: concrete(0x4e4e49), wall: concrete(0x7e7c73) }, { wainscot: [M('mpaint', { color: 0x3b4a40, rough: 0.5, tex: 'plaster', bump: 0.2 }), 1.2], uv: { floor: 2.5, ceil: 3, wall: 2.5 } });
    const tank = M('tank', { color: 0x6f7a72, rough: 0.5, metal: 0.3, tex: 'metal', bump: 0.2 });
    for (const x of [-2.55, -1.1]) {
      cyl(root, tank, 0.6, 0.6, 2.1, x, 0.25, -6.9, 28); ball(root, tank, 0.6, x, 2.35, -6.9, 1, 0.35, 1, 24); ball(root, tank, 0.6, x, 0.25, -6.9, 1, 0.3, 1, 24);
      for (const k of [0, 2.1, 4.2]) rod(root, MAT.dsteel, 0.03, [x + Math.sin(k) * 0.45, 0, -6.9 + Math.cos(k) * 0.45], [x + Math.sin(k) * 0.45, 0.3, -6.9 + Math.cos(k) * 0.45]);
      rod(root, M('pipew', { color: 0xc9c6bb, rough: 0.8, tex: 'fabric', bump: 0.3 }), 0.07, [x, 2.5, -6.9], [x, 3.2, -6.9], 12);
      sign(root, 0.4, 0.16, 300, (c, w, h) => { c.fillStyle = '#d9d3c0'; c.fillRect(0, 0, w, h); txt(c, '온수 탱크', w / 2, h / 2 + 2, h * 0.55, '#111'); }, x, 1.6, -6.29);
    }
    // 보일러
    const bo = grp(root, 1.3, 0, -6.8); box(bo, M('boiler', { color: 0x8c3a2a, rough: 0.5, tex: 'metal', bump: 0.15 }), 1.7, 1.9, 1.1, 0, 0, 0, { r: 0.03 });
    slab(bo, R.em(0xff7a2a, 1.4), -0.15, 0.5, 0.55, 0.15, 0.68, 0.56); R.glow(bo, 0, 0.6, 0.6, 0.5, 0xff8a3a, 0.35); R.point(1.3, 0.7, -6.0, { i: 1.2, dist: 3, color: 0xff8a3a });
    for (const k of [-0.5, -0.2]) { cyl(bo, MAT.steel, 0.07, 0.07, 0.03, k, 1.45, 0.55, 18, { rx: PI / 2 }); cyl(bo, M('gauge', { color: 0xe4e0d4, rough: 0.4 }), 0.06, 0.06, 0.005, k, 1.45, 0.575, 18, { rx: PI / 2 }); }
    rod(root, MAT.dsteel, 0.09, [1.3, 1.9, -6.8], [1.3, 3.2, -6.8], 12);
    // 천장 배관
    const pipe = M('pipe', { color: 0x6a6c68, rough: 0.5, metal: 0.4 });
    for (const [z, r] of [[-5.6, 0.06], [-5.25, 0.045], [-2.6, 0.05]]) rod(root, pipe, r, [-3.5, 2.95, z], [3.5, 2.95, z], 12);
    rod(root, M('pipeg', { color: 0x3a6a46, rough: 0.5 }), 0.05, [-0.1, 2.95, -5.6], [-0.1, 0.4, -5.6], 12);
    // 펌프 두 대 + 바닥 안전선
    for (const x of [-0.9, 0.35]) {
      const p = grp(root, x, 0, -4.4); box(p, MAT.dsteel, 0.7, 0.12, 0.45, 0, 0, 0); cyl(p, M('motor', { color: 0x2a4a7a, rough: 0.45, metal: 0.3 }), 0.17, 0.17, 0.42, 0.1, 0.3, 0, 18, { rz: PI / 2 });
      cyl(p, tank, 0.12, 0.12, 0.25, -0.22, 0.12, 0, 16); rod(p, pipe, 0.045, [-0.22, 0.35, 0], [-0.22, 1.1, -1.2]);
    }
    decal(root, 2.6, 1.3, 120, (c, w, h) => { c.strokeStyle = '#b8961a'; c.lineWidth = 10; c.setLineDash([24, 14]); c.strokeRect(6, 6, w - 12, h - 12); }, -0.28, -4.45);
    // 경고문
    sign(root, 0.5, 0.35, 300, (c, w, h) => { c.fillStyle = '#d6b21a'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.fillRect(6, 6, w - 12, 30); txt(c, '고압 위험', w / 2, 21, 20, '#d6b21a'); txt(c, '관계자 외', w / 2, 62, 20, '#111'); txt(c, '출입 금지', w / 2, 88, 20, '#111'); }, -0.4, 1.65, -7.99);
    // 왼쪽 벽 앞쪽: 작업대와 공구판 (돌려 봐야 보인다)
    const wb = grp(root, -3.1, 0, -1.6, PI / 2); box(wb, MAT.wood, 1.6, 0.05, 0.6, 0, 0.85, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(wb, MAT.dsteel, 0.05, 0.85, 0.05, sx * 0.75, 0, sz * 0.25);
    plane(root, M('peg', { color: 0x7a6a50, rough: 0.8, tex: 'wood', bump: 0.2 }), 1.6, 0.8, -3.49, 1.5, -1.6, 0, PI / 2);
    for (let i = 0; i < 5; i++) rod(root, MAT.steel, 0.012, [-3.45, 1.7, -1.0 - i * 0.28], [-3.45, 1.35, -1.0 - i * 0.28 + 0.05]);
    door(R, root, -3.5, 0, -3.6, PI / 2, { bar: true, mat: M('mdoor', { color: 0x5a5f58, rough: 0.5, tex: 'metal', bump: 0.15 }) });
    // 조명: 보호망 등
    for (const [x, z, on] of [[0, -2.6, 1], [-0.6, -5.4, 1], [2.4, -4.6, 0]]) batten(R, root, x, 3.1, z, 1.2, PI / 2, { up: 2.0, shadow: x === 0, i: on ? 28 : 0, ei: on ? 2.4 : 0.02, gop: on ? 0.3 : 0, light: !!on });
    R.point(3.0, 2.2, -1.2, { i: 0.35, color: 0xff3020, dist: 3, keep: true }); R.glow(root, 3.3, 2.5, -0.6, 0.25, 0xff3020, 0.5, true);
    sign(root, 0.08, 0.08, 200, (c, w, h) => { c.fillStyle = '#ff2a1a'; c.fillRect(0, 0, w, h); }, 3.49, 2.5, -0.6, -PI / 2, { glow: 1.5 });
  },
  objects: [
    { id: 'panel', size: false, alt: true, tint: 0x3a6ad0, make(root, R, alt) {
      const g = grp(root, 3.3, 0, -3.4, -PI / 2), gm = M('elec', { color: 0x8a8d88, rough: 0.45, metal: 0.4, tex: 'metal', bump: 0.15 });
      for (const k of [-0.85, 0, 0.85]) box(g, gm, 0.82, 2.0, 0.4, k, 0, 0, {});
      sign(g, 0.22, 0.16, 300, (c, w, h) => { c.fillStyle = '#d6b21a'; c.fillRect(0, 0, w, h); c.fillStyle = '#111'; c.beginPath(); c.moveTo(w / 2, 10); c.lineTo(w - 12, h - 10); c.lineTo(12, h - 10); c.fill(); txt(c, '⚡', w / 2, h * 0.6, 26, '#d6b21a'); }, 0, 1.6, 0.205);
      const d = grp(g, -0.41, 0, 0.2, alt ? -1.7 : 0); box(d, gm, 0.8, 1.96, 0.02, 0.4, 0.02, 0.01); box(d, MAT.steel, 0.03, 0.12, 0.03, 0.72, 1.0, 0.03);
      if (alt) { slab(g, M('breaker', { color: 0x1a1a1a, rough: 0.6 }), -0.38, 0.3, 0.19, 0.38, 1.8, 0.195); for (let i = 0; i < 8; i++) sign(g, 0.05, 0.03, 300, (c, w, h) => { c.fillStyle = i % 3 ? '#30c040' : '#ff3020'; c.fillRect(0, 0, w, h); }, -0.25 + (i % 4) * 0.16, 1.5 - (i >> 2) * 0.4, 0.197, 0, { glow: 1.2 }); }
      return g;
    } },
    { id: 'valve', miss: true, tint: 0x3a6ad0, make(root) { const g = grp(root, -0.1, 1.35, -5.47); g.rotation.x = 0; mesh(g, new T.TorusGeometry(0.2, 0.02, 8, 24), M('valve', { color: 0xa82a22, rough: 0.4 }), 0, 0, 0); for (let i = 0; i < 3; i++) { const a = i * PI / 3; rod(g, M('valve', { color: 0xa82a22, rough: 0.4 }), 0.011, [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0], [-Math.cos(a) * 0.2, -Math.sin(a) * 0.2, 0]); } cyl(g, MAT.steel, 0.03, 0.03, 0.12, 0, 0, -0.08, 10, { rx: PI / 2 }); return g; } },
    { id: 'ladder', alt: true, miss: true, make(root, R, alt) {
      const g = alt ? grp(root, -1.5, 0, -2.4, 1.2) : grp(root, -3.2, 0, -4.9, PI / 2);
      if (alt) { g.rotation.z = 0; const l = grp(g, 0, 0.04, 0); l.rotation.x = -PI / 2 + 0.03; ladderMesh(l); } else { const l = grp(g); l.rotation.x = -0.25; ladderMesh(l); }
      return g;
    } },
    { id: 'toolbox', miss: true, tint: 0x3060c0, make(root) { const g = grp(root, 1.0, 0, -3.0, 0.4); box(g, M('tbox', { color: 0xb02a1e, rough: 0.4, metal: 0.3 }), 0.5, 0.24, 0.22, 0, 0, 0, { r: 0.015 }); box(g, MAT.dsteel, 0.3, 0.03, 0.03, 0, 0.3, 0); for (const k of [-1, 1]) box(g, MAT.dsteel, 0.02, 0.07, 0.02, k * 0.15, 0.24, 0); return g; } },
    { id: 'drum', alt: true, tint: 0xb04030, make(root, R, alt) {
      const g = grp(root, -2.8, 0, -4.0), m = M('drum', { color: 0x2a4f8a, rough: 0.45, metal: 0.3, tex: 'metal', bump: 0.15 });
      const b = grp(g); cyl(b, m, 0.29, 0.29, 0.88, 0, 0, 0, 22); for (const y of [0.29, 0.58]) mesh(b, new T.TorusGeometry(0.292, 0.012, 6, 22), m, 0, y, 0, PI / 2);
      if (alt) { b.rotation.z = PI / 2; b.position.set(0.44, 0.29, 0.2); b.rotation.y = 0.5; const s = mesh(g, new T.CircleGeometry(0.6, 22), M('oil', { color: 0x060708, rough: 0.05, metal: 0.5, opacity: 0.9 }), 1.1, 0.003, 0.3, -PI / 2); s.scale.set(1.4, 0.7, 1); s.userData.noShadow = true; }
      return g;
    } },
    { id: 'helmet', miss: true, tint: 0xd8d8d8, make(root) { const g = grp(root, 0.35, 0.12, -4.4); g.position.y = 0.6; ball(g, M('helmet', { color: 0xd6b21a, rough: 0.35 }), 0.13, 0, 0, 0, 1, 0.75, 1.1, 18); cyl(g, M('helmet', { color: 0xd6b21a, rough: 0.35 }), 0.17, 0.17, 0.01, 0, -0.01, 0.02, 18); return g; } },
    { id: 'bench', alt: true, nm: true, tint: 0x40a060, make(root, R, alt) { const g = alt ? grp(root, -3.1, 0.9, -1.9, 1.2) : grp(root, -3.15, 0.9, -1.4, 0.3); box(g, M('vise', { color: 0x2a5a8a, rough: 0.4, metal: 0.4 }), 0.18, 0.12, 0.12, 0, 0, 0, { r: 0.01 }); rod(g, MAT.steel, 0.008, [0, 0.07, 0.06], [0, 0.07, 0.2]); return g; } },
    { id: 'gloves', miss: true, nm: true, tint: 0xc04040, make(root) { const g = grp(root, -3.05, 0.9, -2.05, 0.4); for (const k of [-1, 1]) box(g, M('glove', { color: 0xd8c27a, rough: 0.9, tex: 'fabric', bump: 0.6 }), 0.1, 0.02, 0.2, k * 0.06, 0, k * 0.03, { r: 0.01, ry: k * 0.3 }); return g; } },
  ],
  extras: [
    { id: 'chair', make: (root) => woodChair(root, -0.3, -6.9, PI) }, // 벽(탱크 사이)을 향해 놓인 의자
    { id: 'doll', make: (root) => doll(root, 1.0, 0.24, -3.0, 0.6, 1.0) },
    { id: 'boots', make: (root) => shoes(root, 0.9, -2.0, 0.6, 0x2a2a20) },
    { id: 'suitcase', nm: true, make: (root) => suitcase(root, 3.0, -1.4, -0.4) },
  ],
  figures: [
    { from: [-0.3, -7.6], to: [1.9, -1.7], turn: 0.6 },
    { from: [2.6, -6.4], to: [2.0, -1.6] },
  ],
};
function ladderMesh(l) { // 알루미늄 사다리(길이 2.4m)
  for (const k of [-0.2, 0.2]) box(l, MAT.alu, 0.04, 2.4, 0.06, k, 0, 0);
  for (let i = 1; i < 8; i++) box(l, MAT.alu, 0.38, 0.03, 0.04, 0, i * 0.3, 0);
}

export const ROOMS = [lobby, corridor, office, storage, stair, parking, security, restroom, pantry, machine];
