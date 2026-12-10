// 카메라(방) 정의. 실제 건물 치수(미터)로 배치한 3D 장면.
// objects: 이상 현상이 걸릴 수 있는 물체. miss(사라질 수 있음), alt(변화 상태 있음), make(root, R, alt)
// extras: 원래 없던 물체, figures: 정체불명의 인물이 나타나 다가오는 경로(from → to, 바닥 x,z)
// lights: 비어 있지 않으면 정전 이상 현상이 가능하다
import {
  T, M, MAT, grp, box, slab, cyl, ball, lathe, rod, plane, sign, decal, ctex, shell, troffer, batten, door,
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
    { id: 'poster', miss: true, alt: true, make(root, R, alt) {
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
    { id: 'plant', miss: true, alt: true, make: (root, R, alt) => (alt ? plant(root, 1.2, -6.2, 1.15) : plant(root, 3.85, -9.9, 1.25)) },
    { id: 'bin', alt: true, make: (root, R, alt) => bin(root, -2.05, -5.4, alt) },
    { id: 'umbrella', miss: true, make(root) {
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
    { id: 'door', alt: true, make: (root, R, alt) => door(R, root, 1.2, 0, -6.5, -PI / 2, { window: true, open: alt ? 0.7 : 0, label: (c, w, h) => { c.fillStyle = '#c9c4b2'; c.fillRect(0, 0, w, h); txt(c, '202', w / 2, h / 2 + 2, h * 0.6, '#2a2a26'); } }) },
    { id: 'ext', miss: true, alt: true, make(root, R, alt) {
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
    { id: 'sign', miss: true, make(root) {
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
    { id: 'can', alt: true, make: (root, R, alt) => (alt ? bin(root, 0.1, -4.3) : bin(root, -0.95, -12.3)) },
    { id: 'board', miss: true, make(root) {
      return sign(root, 1.0, 0.7, 260, (c, w, h) => {
        c.fillStyle = '#6a4a2a'; c.fillRect(0, 0, w, h); c.fillStyle = '#9a7650'; c.fillRect(10, 10, w - 20, h - 20);
        [[30, 30, 70, 90], [120, 24, 60, 80], [200, 40, 50, 66], [60, 120, 80, 50]].forEach(([x, y, ww, hh], i) => { c.fillStyle = i === 2 ? '#c9b98a' : '#dcd6c4'; c.fillRect(x, y, ww, hh); scribble(c, x + 6, y + 12, ww - 12, Math.floor(hh / 12), '#555', 10); c.fillStyle = '#a02020'; c.beginPath(); c.arc(x + ww / 2, y + 5, 3, 0, 7); c.fill(); });
      }, -1.195, 1.5, -9.0, PI / 2);
    } },
  ],
  extras: [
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
    { id: 'mug', miss: true, make: (root) => { const g = mug(root, -1.3, 0.74, -4.15, 0xe2ddd0); g.scale.setScalar(1.75); return g; } },
    { id: 'chair', alt: true, make: (root, R, alt) => (alt ? chair(root, 0.4, -2.4, 0.5) : chair(root, -2.15, -3.75, PI - 0.15)) },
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
    { id: 'mannequin', miss: true, alt: true, make: (root, R, alt) => (alt ? mannequin(root, -0.1, -3.1, 0.6, { headTilt: 0.35, face: true }) : mannequin(root, 0.95, -5.5, -0.5)) },
    { id: 'ladder', miss: true, make(root) {
      const g = grp(root, 1.2, 0, -7.75); g.rotation.x = -0.24;
      const m = M('ladder', { color: 0x9da2a2, rough: 0.35, metal: 0.8 });
      for (const k of [-0.22, 0.22]) box(g, m, 0.04, 2.6, 0.07, k, 0, 0);
      for (let i = 0; i < 8; i++) cyl(g, m, 0.016, 0.016, 0.44, 0, 0.25 + i * 0.3, 0, 8, { rz: PI / 2 }).position.set(0, 0.25 + i * 0.3, 0);
      return g;
    } },
    { id: 'boxes', miss: true, make(root) {
      const g = grp(root, 1.85, 0, -3.1, -0.15);
      cardboard(g, 0, 0, 0, 0.62, 0.45, 0.5, 0, 0); cardboard(g, 0.05, 0.45, 0.02, 0.5, 0.38, 0.42, 0.15, 1); cardboard(g, -0.02, 0.83, 0, 0.36, 0.28, 0.32, -0.25, 2);
      return g;
    } },
    { id: 'bucket', alt: true, make: (root, R, alt) => bucket(root, -1.25, 0, -2.5, alt) },
    { id: 'shelfbox', miss: true, make: (root) => cardboard(root, 2.6, 1.455, -5.45, 0.42, 0.32, 0.45, 0.1, 0) },
  ],
  extras: [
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
    { id: 'number', alt: true, make(root, R, alt) {
      return sign(root, 0.9, 0.55, 260, (c, w, h) => { c.clearRect(0, 0, w, h); c.globalAlpha = 0.9; txt(c, alt ? 'B4' : '1F', w / 2, h / 2 + 6, h * 0.95, '#2d3a33', '900'); }, -1.593, 2.35, -3.15, PI / 2, { alpha: true });
    } },
    { id: 'door', alt: true, make: (root, R, alt) => door(R, root, -1.6, 0, -0.85, PI / 2, { w: 0.9, bar: true, window: true, open: alt ? 0.75 : 0, mat: M('sdoor', { color: 0x5d6b62, rough: 0.5, tex: 'metal', bump: 0.15 }), label: (c, w, h) => { c.fillStyle = '#1d6b3a'; c.fillRect(0, 0, w, h); txt(c, '1층 복도', w / 2, h / 2 + 2, h * 0.45, '#fff'); } }) },
    { id: 'hose', miss: true, make(root) {
      const g = grp(root, -1.6, 0.72, -1.92, PI / 2), red = M('hosebox', { color: 0x9a1c14, rough: 0.4 });
      box(g, red, 0.62, 0.95, 0.16, 0, 0, 0.08); box(g, M('hosewin', { color: 0x1a0b0a, rough: 0.1, metal: 0.4 }), 0.4, 0.42, 0.01, 0, 0.36, 0.16);
      box(g, MAT.steel, 0.03, 0.1, 0.02, 0.24, 0.42, 0.17);
      sign(g, 0.5, 0.1, 300, (c, w, h) => { c.fillStyle = '#9a1c14'; c.fillRect(0, 0, w, h); txt(c, '소화전', w / 2, h / 2 + 2, h * 0.7, '#fff'); }, 0, 0.12, 0.165);
      return g;
    } },
    { id: 'bucket', alt: true, make: (root, R, alt) => (alt ? bucket(root, -0.85, stairY(-1, S0 - 3.5 * RUN), S0 - 3.5 * RUN, false, 0xb09a2e) : bucket(root, 0.42, 0, -1.75, false, 0xb09a2e)) },
    { id: 'broom', miss: true, make(root) { // 소화전함 옆 벽에 기대 둔 빗자루
      const g = grp(root, -1.42, 0, -1.5); g.rotation.z = 0.1; const k = grp(g, 0, 0, 0, PI / 2);
      cyl(k, MAT.wood, 0.013, 0.013, 1.25, 0, 0.1, 0, 8);
      box(k, M('bristle', { color: 0x8a7a4a, rough: 1 }), 0.3, 0.13, 0.07, 0, 0, 0, { r: 0.02 });
      return g;
    } },
  ],
  extras: [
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
    { id: 'car', miss: true, alt: true, make: (root, R, alt) => (alt ? sedan(root, -5.95, -12.75, 0, 0xa8aca8, { plate: '34나 7281' }) : sedan(root, 5.95, -10.25, PI, 0xa8aca8, { plate: '34나 7281' })) },
    { id: 'cone', miss: true, alt: true, make: (root, R, alt) => cone(root, 1.7, -7.6, alt) },
    { id: 'cart', alt: true, make: (root, R, alt) => (alt ? trolley(root, 0.3, -6.3, 0.75) : trolley(root, 4.3, -8.0, PI + 0.15)) },
  ],
  extras: [
    { id: 'balloon', make: (root, R) => balloon(R, root, 0.7, 1.35, -6.8) },
    { id: 'suitcase', make: (root) => suitcase(root, 0.8, -6.6, -0.3) },
    { id: 'doll', make: (root) => doll(root, 2.2, 0, -6.6, -0.35, 1.25) },
  ],
  figures: [
    { from: [3.95, -8.35], to: [-1.1, -3.5], turn: -1.4 },
    { from: [0.3, -14.5], to: [-1.5, -3.7] },
  ],
};

// ───────────────────────── CAM 07 감시실 (당신이 있는 방, 셋째 밤 2시 이후에만 나타남)
const security = {
  id: 'security', cam: 'CAM 07', name: '감시실', lights: [1], fog: 0.04, env: 0.07, exposure: 1.3,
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
    { id: 'door', alt: true, make: (root, R, alt) => door(R, root, 2.3, 0, -1.9, -PI / 2, { window: true, open: alt ? 0.9 : 0 }) },
    { id: 'mug', miss: true, make: (root) => mug(root, 0.72, 0.74, -3.78) },
    { id: 'you', miss: true, make: (root) => seated(root, 0, -3.05, PI + 0.1) },
  ],
  extras: [{ id: 'doll', make: (root) => doll(root, -1.4, 0.74, -3.95, 0.35, 1.0) }],
  figures: [{ from: [2.0, -1.9], to: [0.75, -1.4], tilt: 0.25 }],
};

export const ROOMS = [lobby, corridor, office, storage, stair, parking, security];
