// 3D 장면 도구: 재질, 형상, 조명, 공용 소품. 단위는 미터, y가 위, 카메라는 대체로 -z 방향을 본다.
import * as T from './vendor/three.js';
import { tex } from './tex.js';

export { T };
const { Vector3: V3 } = T;

// ───────── 텍스처와 재질
const tcache = new Map();
export function dtex(name) {
  if (!tcache.has(name)) {
    const t = new T.CanvasTexture(tex(name));
    t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.NoColorSpace; t.anisotropy = 4;
    tcache.set(name, t);
  }
  return tcache.get(name);
}
export function ctex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4;
  return t;
}
const mcache = new Map();
// o: color, rough, metal, tex, bump, map(직접 텍스처), emissive, ei, side, opacity, unique
export function M(key, o = {}) {
  if (!o.unique && mcache.has(key)) return mcache.get(key);
  const m = new T.MeshStandardMaterial({ color: new T.Color(o.color ?? 0x888888), roughness: o.rough ?? 0.8, metalness: o.metal ?? 0 });
  if (o.tex) {
    m.map = dtex(o.tex); m.color.multiplyScalar(1.9);
    if (o.bump !== 0) { m.bumpMap = dtex(o.tex); m.bumpScale = o.bump ?? 1; }
  }
  if (o.map) m.map = o.map;
  if (o.emissive != null) { m.emissive = new T.Color(o.emissive); m.emissiveIntensity = o.ei ?? 1; if (o.emap) m.emissiveMap = o.emap; }
  if (o.side) m.side = o.side;
  if (o.opacity != null) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = o.opacity > 0.6; }
  if (!o.unique) mcache.set(key, m);
  return m;
}
// 자주 쓰는 재질
export const MAT = {
  get black() { return M('black', { color: 0x050505, rough: 0.9 }); },
  get steel() { return M('steel', { color: 0x9a9e9f, rough: 0.35, metal: 0.85, tex: 'metal', bump: 0.2 }); },
  get dsteel() { return M('dsteel', { color: 0x3a3d3f, rough: 0.45, metal: 0.7, tex: 'metal', bump: 0.2 }); },
  get alu() { return M('alu', { color: 0x6c6f70, rough: 0.4, metal: 0.8 }); },
  get rubber() { return M('rubber', { color: 0x161616, rough: 0.85 }); },
  get plastic() { return M('plastic', { color: 0x2a2b2c, rough: 0.5 }); },
  get wplastic() { return M('wplastic', { color: 0xc9c6bc, rough: 0.55 }); },
  get glass() { return M('glass', { color: 0x0b1012, rough: 0.08, metal: 0.2, opacity: 0.55 }); },
  get dglass() { return M('dglass', { color: 0x07090a, rough: 0.12, metal: 0.4 }); },
  get wood() { return M('wood', { color: 0x6a5238, rough: 0.6, tex: 'wood', bump: 0.3 }); },
  get lwood() { return M('lwood', { color: 0x9a8566, rough: 0.55, tex: 'wood', bump: 0.2 }); },
  get card() { return M('card', { color: 0x8a7150, rough: 0.9, tex: 'fabric', bump: 0.4 }); },
  get paper() { return M('paper', { color: 0xd8d3c4, rough: 0.9 }); },
  get cloth() { return M('cloth', { color: 0x151514, rough: 1, tex: 'fabric', bump: 0.6 }); },
};

// 상자 투영 UV(미터 단위로 반복)
export function boxUV(g, s = 1) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  if (!uv) return g;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u / s, v / s);
  }
  uv.needsUpdate = true; return g;
}

// ───────── 형상 도우미 (y는 바닥 기준)
export function grp(parent, x = 0, y = 0, z = 0, ry = 0) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; if (parent) parent.add(g); return g;
}
export function mesh(parent, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); if (parent) parent.add(o); return o;
}
// 상자: (x,z)는 중심, y는 바닥
export function box(parent, m, w, h, d, x = 0, y = 0, z = 0, o = {}) {
  const g = o.r ? new T.RoundedBoxGeometry(w, h, d, 2, Math.min(o.r, w / 2, h / 2, d / 2)) : new T.BoxGeometry(w, h, d);
  if (o.uv !== false) boxUV(g, o.uv || 1);
  return mesh(parent, g, m, x, y + h / 2, z, o.rx || 0, o.ry || 0, o.rz || 0);
}
// 두 모서리로 정하는 상자
export function slab(parent, m, x0, y0, z0, x1, y1, z1, o = {}) {
  return box(parent, m, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), (x0 + x1) / 2, Math.min(y0, y1), (z0 + z1) / 2, o);
}
export function cyl(parent, m, r1, r2, h, x = 0, y = 0, z = 0, seg = 18, o = {}) {
  const g = new T.CylinderGeometry(r1, r2, h, seg, 1, !!o.open);
  if (o.uv) boxUV(g, o.uv);
  return mesh(parent, g, m, x, y + h / 2, z, o.rx || 0, o.ry || 0, o.rz || 0);
}
export function ball(parent, m, r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 16) {
  const o = mesh(parent, new T.SphereGeometry(r, seg, Math.max(8, seg * 0.75 | 0)), m, x, y, z); o.scale.set(sx, sy, sz); return o;
}
export function lathe(parent, m, pts, x = 0, y = 0, z = 0, seg = 24) {
  return mesh(parent, new T.LatheGeometry(pts.map(([a, b]) => new T.Vector2(a, b)), seg), m, x, y, z);
}
export function capsule(parent, m, r, len, x, y, z, rx = 0, ry = 0, rz = 0) {
  return mesh(parent, new T.CapsuleGeometry(r, len, 4, 10), m, x, y, z, rx, ry, rz);
}
// 두 점 사이 막대
export function rod(parent, m, r, a, b, seg = 8) {
  const A = new V3(...a), B = new V3(...b), len = A.distanceTo(B);
  const o = new T.Mesh(new T.CylinderGeometry(r, r, len, seg), m);
  o.position.copy(A).add(B).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize());
  parent.add(o); return o;
}
export function plane(parent, m, w, h, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  return mesh(parent, new T.PlaneGeometry(w, h), m, x, y, z, rx, ry, rz);
}
// 캔버스로 그린 평면(포스터, 표지판 등). 벽에서 살짝 띄운다.
export function sign(parent, w, h, px, draw, x, y, z, ry = 0, o = {}) {
  const t = ctex(Math.round(w * px), Math.round(h * px), draw);
  const m = o.glow
    ? new T.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: o.glow, roughness: 0.6 })
    : new T.MeshStandardMaterial({ map: t, roughness: o.rough ?? 0.85, transparent: !!o.alpha });
  const p = plane(parent, m, w, h, x, y, z, 0, ry, o.rz || 0);
  p.userData.noShadow = true;
  return p;
}
// 바닥 그림(주차선, 화살표 등)
export function decal(parent, w, d, px, draw, x, z, ry = 0, o = {}) {
  const t = ctex(Math.round(w * px), Math.round(d * px), draw);
  const m = new T.MeshStandardMaterial({ map: t, transparent: true, roughness: o.rough ?? 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const p = plane(parent, m, w, d, x, o.y ?? 0.004, z, -Math.PI / 2, 0, ry);
  p.userData.noShadow = true; p.receiveShadow = true;
  return p;
}

// ───────── 조명과 빛 번짐
let glowTex;
function glowMap() {
  return (glowTex ||= ctex(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  }));
}
// 방 하나의 조명 묶음: 이상 현상(정전)일 때 한꺼번에 끈다
export class Rig {
  constructor(scene) { this.scene = scene; this.L = []; this.E = []; this.G = []; this.shadows = 0; }
  add(l, keep) { this.scene.add(l); this.L.push([l, l.intensity, keep]); return l; }
  spot(x, y, z, o = {}) {
    const l = new T.SpotLight(o.color ?? 0xfff6e6, o.i ?? 30, o.dist ?? 0, o.angle ?? 1.1, o.pen ?? 0.8, 2);
    l.position.set(x, y, z); l.target.position.set(o.tx ?? x, o.ty ?? 0, o.tz ?? z); this.scene.add(l.target);
    if (o.shadow) this.shadow(l);
    return this.add(l, o.keep);
  }
  point(x, y, z, o = {}) {
    const l = new T.PointLight(o.color ?? 0xfff2dc, o.i ?? 8, o.dist ?? 0, 2);
    l.position.set(x, y, z);
    if (o.shadow) this.shadow(l);
    return this.add(l, o.keep);
  }
  shadow(l) {
    l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.02; l.shadow.radius = 3;
    l.shadow.camera.near = 0.1; l.shadow.camera.far = 40;
  }
  // 발광 재질(형광등 확산판, 화면 등)
  em(color, ei = 1, o = {}) {
    const m = new T.MeshStandardMaterial({ color: o.base ?? 0x111111, emissive: new T.Color(color), emissiveIntensity: ei, roughness: 0.5 });
    if (o.map) { m.emissiveMap = o.map; m.map = o.map; m.color.set(0x000000); }
    this.E.push([m, ei, o.keep]); return m;
  }
  glow(parent, x, y, z, size, color = 0xfff4e0, op = 0.5, keep = false) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: glowMap(), color, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false }));
    s.position.set(x, y, z); s.scale.set(size, size, 1); parent.add(s); this.G.push([s, keep]); return s;
  }
  set(on) {
    for (const [l, i, keep] of this.L) l.intensity = on || keep ? i : 0;
    for (const [m, i, keep] of this.E) m.emissiveIntensity = on || keep ? i : 0.0;
    for (const [s, keep] of this.G) s.visible = on || keep;
  }
}

// 매입형 형광등(사무실·로비 천장)
export function troffer(R, parent, x, y, z, w = 1.2, d = 0.6, o = {}) {
  const g = grp(parent, x, y, z);
  slab(g, MAT.wplastic, -w / 2 - 0.03, -0.03, -d / 2 - 0.03, w / 2 + 0.03, 0.0, d / 2 + 0.03);
  const m = R.em(0xf4f6ee, o.ei ?? 2.2);
  plane(g, m, w, d, 0, -0.035, 0, Math.PI / 2).userData.noShadow = true;
  for (const k of [-1, 1]) slab(g, MAT.wplastic, -w / 2, -0.05, k * d / 6 - 0.01, w / 2, -0.03, k * d / 6 + 0.01);
  if (o.light !== false) R.spot(x, y - 0.08, z, { i: o.i ?? 26, angle: 1.25, pen: 0.9, shadow: o.shadow, color: o.color ?? 0xf4f2e6 });
  R.glow(parent, x, y - 0.06, z, w * (o.glow ?? 1.4), 0xf2f6ea, o.gop ?? 0.35);
  return g;
}
// 노출형 형광등(복도·주차장): 등기구 몸체 + 관 두 개
export function batten(R, parent, x, y, z, len = 1.2, ry = 0, o = {}) {
  const g = grp(parent, x, y, z, ry);
  box(g, MAT.wplastic, len + 0.06, 0.06, 0.16, 0, -0.06, 0);
  const m = R.em(0xeef4e8, o.ei ?? 3);
  for (const k of [-0.04, 0.04]) mesh(g, new T.CylinderGeometry(0.014, 0.014, len, 8), m, 0, -0.075, k, 0, 0, Math.PI / 2).userData.noShadow = true;
  if (o.hang) for (const k of [-len / 3, len / 3]) rod(g, MAT.dsteel, 0.004, [k, 0, 0], [k, o.hang, 0]);
  if (o.light !== false) R.spot(x, y - 0.12, z, { i: o.i ?? 22, angle: 1.3, pen: 1, shadow: o.shadow, color: o.color ?? 0xeef2e2 });
  R.glow(parent, x, y - 0.08, z, len * (o.glow ?? 1.3), 0xeef6e8, o.gop ?? 0.4);
  if (o.light !== false && o.up) R.point(x, y - 0.3, z, { i: o.up, dist: 7, color: 0xe8eee0 }); // 천장·벽으로 번지는 빛
  return g;
}

// ───────── 방 껍데기: 바닥, 천장, 벽 (x: -w/2..w/2, z: -d..0)
export function shell(parent, w, d, h, m, o = {}) {
  const x0 = -w / 2, x1 = w / 2, t = 0.2, z0 = -d, z1 = o.front ?? 0.6, u = o.uv || {};
  slab(parent, m.floor, x0 - t, -t, z0 - t, x1 + t, 0, z1, { uv: u.floor });
  if (m.ceil) slab(parent, m.ceil, x0 - t, h, z0 - t, x1 + t, h + t, z1, { uv: u.ceil });
  slab(parent, m.wall, x0 - t, 0, z0 - t, x1 + t, h, z0, { uv: u.wall }); // 안쪽 벽
  slab(parent, m.side || m.wall, x0 - t, 0, z0, x0, h, z1, { uv: u.wall });
  slab(parent, m.side || m.wall, x1, 0, z0, x1 + t, h, z1, { uv: u.wall });
  slab(parent, m.side || m.wall, x0, 0, z1, x1, h, z1 + t, { uv: u.wall });
  if (o.base) { // 걸레받이
    const b = o.base, bh = 0.09;
    slab(parent, b, x0, 0, z0, x1, bh, z0 + 0.012);
    slab(parent, b, x0, 0, z0, x0 + 0.012, bh, z1);
    slab(parent, b, x1 - 0.012, 0, z0, x1, bh, z1);
  }
  if (o.wainscot) { // 아래쪽 벽 도장
    const [wm, wh] = o.wainscot;
    slab(parent, wm, x0, 0, z0, x1, wh, z0 + 0.006);
    slab(parent, wm, x0, 0, z0, x0 + 0.006, wh, z1);
    slab(parent, wm, x1 - 0.006, 0, z0, x1, wh, z1);
  }
}

// ───────── 문: 문틀 + 문짝(경첩 기준 회전). ry=0이면 +z를 향함
export function door(R, parent, x, y, z, ry, o = {}) {
  const w = o.w ?? 0.9, h = o.h ?? 2.05, g = grp(parent, x, y, z, ry);
  const fm = o.frame ?? MAT.dsteel, f = 0.06;
  slab(g, fm, -w / 2 - f, 0, -0.02, -w / 2, h + f, 0.05);
  slab(g, fm, w / 2, 0, -0.02, w / 2 + f, h + f, 0.05);
  slab(g, fm, -w / 2 - f, h, -0.02, w / 2 + f, h + f, 0.05);
  // 문 뒤: 열리면 보이는 어두운 공간
  slab(g, M('void', { color: 0x010101, rough: 1 }), -w / 2, 0, -0.6, w / 2, h, -0.5);
  slab(g, M('voidside', { color: 0x0c0c0b, rough: 1 }), -w / 2, 0, -0.5, -w / 2 + 0.01, h, 0);
  slab(g, M('voidside', { color: 0x0c0c0b, rough: 1 }), w / 2 - 0.01, 0, -0.5, w / 2, h, 0);
  slab(g, M('voidside', { color: 0x0c0c0b, rough: 1 }), -w / 2, h - 0.01, -0.5, w / 2, h, 0);
  const hinge = grp(g, -w / 2, 0, 0.01, o.open ? -(o.open === true ? 1.0 : o.open) : 0);
  const leaf = grp(hinge, w / 2, 0, 0);
  const lm = o.mat ?? M('doorpaint', { color: 0x5f6258, rough: 0.55, tex: 'metal', bump: 0.15 });
  box(leaf, lm, w - 0.01, h - 0.01, 0.045, 0, 0, 0);
  if (o.window) {
    slab(leaf, fm, -0.13, h * 0.58, 0.02, 0.13, h * 0.88, 0.028);
    slab(leaf, MAT.dglass, -0.11, h * 0.6, 0.022, 0.11, h * 0.86, 0.03);
  }
  if (o.bar) { // 비상문 패닉바
    box(leaf, MAT.steel, w * 0.75, 0.05, 0.05, 0.02, 1.0, 0.05, { r: 0.02 });
  } else {
    box(leaf, MAT.steel, 0.03, 0.03, 0.06, w / 2 - 0.1, 1.02, 0.045);
    box(leaf, MAT.steel, 0.14, 0.025, 0.025, w / 2 - 0.16, 1.03, 0.08, { r: 0.01 });
  }
  box(leaf, MAT.steel, w - 0.02, 0.18, 0.004, 0, 0.02, 0.024); // 발차기판
  if (o.label) sign(leaf, 0.22, 0.11, 400, o.label, 0, 1.55, 0.026);
  return g;
}

// ───────── 인물(정체불명의 형체): 흰 옷을 입은 마른 여자. 긴 머리가 얼굴을 덮고, 가까이 오면 고개를 든다
let faceT = null, hairT = {}, plateT = null;
function faceMap() { // 구 UV에 맞춘 얼굴(u=0.25가 정면). 잿빛 피부, 텅 빈 검은 눈, 흘러내린 자국, 힘없이 벌어진 입
  return (faceT ||= ctex(1024, 512, (c, w, h) => {
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const cx = 256, ey = 226, my = 344;
    c.fillStyle = '#b9b4a6'; c.fillRect(0, 0, w, h);
    const blot = (x, y, rx, ry, a, col = '20,10,8') => {
      c.save(); c.translate(x, y); c.scale(1, ry / rx);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g; c.fillRect(-rx, -rx, rx * 2, rx * 2); c.restore();
    };
    // 얼룩덜룩한 피부: 멍, 때, 핏기 없는 반점
    for (let i = 0; i < 70; i++) blot(cx + (r() - 0.5) * 260, 120 + r() * 300, 10 + r() * 34, 8 + r() * 26, 0.12 + r() * 0.16, r() < 0.5 ? '70,72,60' : '80,55,50');
    for (let i = 0; i < 14000; i++) { const v = 60 + r() * 120; c.fillStyle = `rgba(${v},${v * 0.95},${v * 0.85},${r() * 0.08})`; c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
    // 위아래로 어두워지는 명암(이마 위, 턱 아래)
    const vg = c.createLinearGradient(0, 0, 0, h); vg.addColorStop(0, 'rgba(15,12,10,.6)'); vg.addColorStop(0.28, 'rgba(15,12,10,0)'); vg.addColorStop(0.75, 'rgba(15,12,10,0)'); vg.addColorStop(0.9, 'rgba(15,12,10,.7)'); c.fillStyle = vg; c.fillRect(0, 0, w, h);
    // 꺼진 볼과 관자놀이, 코 밑 그늘
    blot(cx - 70, 300, 40, 56, 0.45, '35,30,28'); blot(cx + 70, 300, 40, 56, 0.45, '35,30,28');
    blot(cx - 96, 214, 26, 40, 0.4, '35,30,28'); blot(cx + 96, 214, 26, 40, 0.4, '35,30,28');
    blot(cx, 312, 22, 8, 0.5, '30,22,20');
    // 정맥
    c.strokeStyle = 'rgba(55,65,75,.3)'; c.lineWidth = 1.4;
    for (let i = 0; i < 22; i++) { c.beginPath(); let x = cx + (r() - 0.5) * 240, y = 140 + r() * 240; c.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (r() - 0.5) * 16; y += 4 + r() * 10; c.lineTo(x, y); } c.stroke(); }
    // 눈: 불규칙하게 번진 검은 눈두덩, 크고 새까만 눈, 아주 작은 반사광
    for (const k of [-1, 1]) {
      const x = cx + k * 42;
      for (let i = 0; i < 6; i++) blot(x + (r() - 0.5) * 18, ey + (r() - 0.4) * 14, 40 + r() * 16, 28 + r() * 12, 0.35, '8,5,5');
      blot(x, ey, 30, 22, 1, '3,2,2');
      c.fillStyle = '#010101'; c.beginPath(); c.ellipse(x, ey + 1, 21, 15, k * 0.12, 0, 7); c.fill();
      c.fillStyle = 'rgba(225,230,225,.8)'; c.beginPath(); c.arc(x - k * 5, ey - 5, 2, 0, 7); c.fill();
      // 눈 밑으로 흘러내린 검붉은 자국(가늘고 길게, 갈라지며)
      for (let j = 0; j < 4; j++) {
        let xx = x + (j - 1.5) * 8 + (r() - 0.5) * 6, yy = ey + 12; const wd = 2 + r() * 5, len = 70 + r() * 170;
        c.lineCap = 'round';
        while (yy < ey + len) { c.strokeStyle = `rgba(${30 + r() * 20},6,5,${0.8 - (yy - ey) / (len * 2)})`; c.lineWidth = Math.max(1, wd * (1 - (yy - ey) / (len * 1.3))); c.beginPath(); c.moveTo(xx, yy); xx += (r() - 0.5) * 2.5; yy += 6; c.lineTo(xx, yy); c.stroke(); }
      }
    }
    // 금 간 피부
    c.strokeStyle = 'rgba(20,12,10,.6)'; c.lineWidth = 1;
    for (let i = 0; i < 16; i++) { c.beginPath(); let x = cx + (r() - 0.5) * 180, y = 150 + r() * 230; c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 20; y += (r() - 0.3) * 14; c.lineTo(x, y); } c.stroke(); }
    // 입: 힘없이 아래로 벌어진 구멍(입꼬리가 처짐), 부러진 이 몇 개, 갈라진 입술
    blot(cx, my + 6, 64, 34, 0.55, '25,10,9');
    c.fillStyle = '#050202'; c.beginPath();
    c.moveTo(cx - 46, my + 4); c.bezierCurveTo(cx - 28, my - 8, cx + 24, my - 9, cx + 44, my + 6);
    c.bezierCurveTo(cx + 34, my + 30, cx + 14, my + 48, cx - 2, my + 50); c.bezierCurveTo(cx - 20, my + 48, cx - 36, my + 28, cx - 46, my + 4); c.fill();
    for (const [dx, hh] of [[-22, 9], [-11, 13], [3, 7], [15, 12], [27, 6]]) { c.fillStyle = `rgba(${120 + r() * 30},${108 + r() * 25},${78 + r() * 20},.9)`; c.beginPath(); c.moveTo(cx + dx - 4, my - 3); c.lineTo(cx + dx + 4, my - 3); c.lineTo(cx + dx + 2 + r() * 2, my - 3 + hh); c.lineTo(cx + dx - 3, my - 3 + hh * 0.7); c.fill(); }
    c.strokeStyle = 'rgba(60,30,28,.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - 48, my + 3); c.bezierCurveTo(cx - 28, my - 11, cx + 24, my - 12, cx + 46, my + 5); c.stroke();
    for (const k of [-1, 1]) for (let j = 0; j < 2; j++) { let xx = cx + k * (34 + j * 8), yy = my + 18; c.strokeStyle = 'rgba(35,6,5,.85)'; c.lineWidth = 3.5 - j; while (yy < my + 80 + r() * 50) { c.beginPath(); c.moveTo(xx, yy); xx += (r() - 0.5) * 2.5; yy += 6; c.lineTo(xx, yy); c.stroke(); } }
    // 얼굴 바깥(머리카락에 덮이는 쪽)은 어둡게
    const fade = c.createLinearGradient(0, 0, w, 0);
    fade.addColorStop(0, 'rgba(8,6,6,.95)'); fade.addColorStop(0.11, 'rgba(8,6,6,0)'); fade.addColorStop(0.39, 'rgba(8,6,6,0)'); fade.addColorStop(0.5, 'rgba(8,6,6,.95)'); fade.addColorStop(1, 'rgba(8,6,6,.95)');
    c.fillStyle = fade; c.fillRect(0, 0, w, h);
  }));
}
function hairMap(solidTop = true) { // 가닥이 보이는 긴 머리(알파). solidTop이면 윗부분은 빽빽하게
  return (hairT[solidTop] ||= ctex(256, 512, (c, w, h) => {
    let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    c.clearRect(0, 0, w, h);
    if (solidTop) { c.fillStyle = '#0a0807'; c.fillRect(0, 0, w, h * 0.35); }
    for (let i = 0; i < 520; i++) {
      let x = r() * w; const len = h * (0.5 + r() * 0.5), wd = 1 + r() * 2.5;
      c.strokeStyle = `rgba(${6 + r() * 14},${5 + r() * 10},${5 + r() * 8},${0.75 + r() * 0.25})`; c.lineWidth = wd; c.beginPath(); c.moveTo(x, 0);
      for (let y = 0; y < len; y += 16) { x += (r() - 0.5) * 3; c.lineTo(x, y); }
      c.stroke();
    }
  }));
}
export function figure(parent, o = {}) {
  const g = grp(parent), b = grp(g); b.rotation.x = o.lean ?? 0.07;
  const s = o.h ? o.h / 1.8 : 1; g.scale.setScalar(s);
  const dress = M('figdress', { color: 0x9e9a8e, rough: 0.95, tex: 'plaster', bump: 0.4 });
  const skin = M('figskin2', { color: 0xbab4a6, rough: 0.55 });
  const hair = M('fighair2', { color: 0x0a0807, rough: 0.85, map: hairMap() }); hair.alphaTest = 0.35; hair.side = T.DoubleSide; hair.map = hairMap(); hair.color.set(0x0a0807);
  // 원피스(어깨부터 발목까지), 맨발
  const d = lathe(b, dress, [[0, 0.07], [0.27, 0.07], [0.24, 0.3], [0.2, 0.6], [0.165, 0.85], [0.14, 1.02], [0.155, 1.2], [0.16, 1.32], [0.15, 1.4], [0.09, 1.46], [0.05, 1.47], [0, 1.47]], 0, 0, 0, 22);
  d.scale.set(1, 1, 0.68);
  for (const k of [-1, 1]) { ball(b, skin, 0.04, k * 0.08, 0.02, 0.1, 1, 0.5, 1.6, 10); capsule(b, skin, 0.03, 0.06, k * 0.08, 0.06, 0.02, 0, 0, 0); }
  // 길고 가는 팔, 긴 손가락
  for (const k of [-1, 1]) {
    const sh = grp(b, k * 0.17, 1.4, 0); sh.rotation.z = k * 0.09; sh.rotation.x = -(o.arm ?? 0) * (k === 1 ? 1 : 0.4) - 0.05;
    capsule(sh, skin, 0.034, 0.32, 0, -0.2, 0);
    capsule(sh, skin, 0.028, 0.32, 0, -0.56, 0.015, 0.05);
    const hd = grp(sh, 0, -0.78, 0.02); ball(hd, skin, 0.032, 0, 0, 0, 0.7, 1.2, 0.5, 10);
    for (let f = 0; f < 4; f++) capsule(hd, skin, 0.007, 0.08, (f - 1.5) * 0.012, -0.08 - Math.abs(f - 1.5) * 0.006, 0.004, 0.08, 0, (f - 1.5) * 0.06);
  }
  cyl(b, skin, 0.032, 0.04, 0.12, 0, 1.44, 0);
  // 머리: 평소에는 고개를 떨군 채(머리카락이 얼굴을 덮음), 가까이 오면 고개를 들어 카메라를 본다
  const head = grp(b, 0, 1.58, 0.01); head.rotation.z = o.tilt ?? 0; head.rotation.x = o.eyes ? -0.32 : 0.5;
  const fm = new T.MeshStandardMaterial({ map: faceMap(), roughness: 0.6, color: 0xffffff });
  ball(head, fm, 0.1, 0, 0.1, 0, 0.82, 1.2, 0.95, 40);
  ball(head, skin, 0.016, 0, 0.088, 0.09, 0.8, 1.7, 1.1, 12); // 코
  for (const k of [-1, 1]) ball(head, skin, 0.022, k * 0.048, 0.082, 0.074, 1, 0.7, 0.7, 10); // 광대
  const hairSolid = M('fighairsolid', { color: 0x090706, rough: 0.8 });
  const cap = mesh(head, new T.SphereGeometry(0.106, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.36), hairSolid, 0, 0.105, -0.008); cap.scale.set(0.86, 1.2, 1.0); // 정수리(이마선까지)
  const nape = mesh(head, new T.SphereGeometry(0.108, 20, 14, Math.PI * 0.75, Math.PI * 1.5, 0, Math.PI * 0.75), hairSolid, 0, 0.1, -0.012); nape.scale.set(0.88, 1.18, 1.0); // 뒤통수
  const back = mesh(head, new T.CylinderGeometry(0.1, 0.19, 0.78, 20, 1, true, Math.PI * 0.16, Math.PI * 1.68), hair, 0, -0.24, -0.01); back.userData.noShadow = true;
  const strands = M('fighairstrand', { color: 0x0a0807, rough: 0.85, map: hairMap(false) }); strands.alphaTest = 0.35; strands.side = T.DoubleSide;
  for (const k of [-1, 1]) { // 얼굴 양옆으로 늘어진 앞머리
    const f = mesh(head, new T.PlaneGeometry(0.075, 0.62), strands, k * 0.072, -0.18, 0.07, -0.08, k * 0.35, k * 0.04); f.userData.noShadow = true;
  }
  if (o.eyes) { // 고개를 들면 한 가닥이 얼굴 한쪽을 가른다
    const st = mesh(head, new T.PlaneGeometry(0.05, 0.42), strands, 0.03, -0.06, 0.1, 0.12, 0.1, -0.12); st.userData.noShadow = true;
  }
  if (o.eyes) { const gl = M('figglint', { color: 0x000000, emissive: 0xe8efe6, ei: 0.9 }); for (const k of [-1, 1]) ball(head, gl, 0.0035, k * 0.036, 0.115, 0.093, 1, 1, 1, 6); }
  g.traverse((m) => { if (m.isMesh && !m.userData.noShadow) { m.castShadow = true; m.receiveShadow = true; } });
  return g;
}
// 점프 스케어용 얼굴 판: 렌즈 바로 앞에서 보이는 얼굴과 머리카락을 한 장으로 그린다(장면 조명·색보정·노이즈는 그대로 받는다)
export function facePlate(parent) {
  const t = plateT ||= ctex(512, 720, (c, w, h) => {
    let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const fx = 256, fy = 318, rx = 112, ry = 158, src = faceMap().image;
    const strand = (x0, y0, len, wd, a, drift = 0) => {
      c.strokeStyle = `rgba(${6 + r() * 10},${5 + r() * 8},${4 + r() * 6},${a})`; c.lineWidth = wd; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0);
      let x = x0; for (let y = y0; y < y0 + len; y += 12) { x += (r() - 0.5) * 4 + drift; c.lineTo(x, y); } c.stroke();
    };
    // 뒤로 늘어진 머리 덩어리
    c.fillStyle = '#080605'; c.beginPath(); c.ellipse(fx, fy - 40, rx + 40, ry + 30, 0, Math.PI, 0); c.lineTo(fx + rx + 120, h); c.lineTo(fx - rx - 120, h); c.closePath(); c.fill();
    for (let i = 0; i < 260; i++) { const x = fx + (r() - 0.5) * (rx * 2 + 220); strand(x, 120 + r() * 120, h, 1 + r() * 3, 0.9, (x - fx) * 0.004); }
    // 얼굴(타원으로 오려 붙임)
    c.save(); c.beginPath(); c.ellipse(fx, fy, rx, ry, 0, 0, Math.PI * 2); c.clip();
    c.drawImage(src, 148, 96, 216, 380, fx - rx - 6, fy - ry, rx * 2 + 12, ry * 2 + 8);
    const g = c.createRadialGradient(fx, fy + 10, rx * 0.5, fx, fy, ry * 1.02); g.addColorStop(0, 'rgba(8,6,6,0)'); g.addColorStop(1, 'rgba(8,6,6,.9)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.restore();
    // 앞머리: 이마를 덮고 얼굴 양옆을 가리며, 몇 가닥은 얼굴을 가로지른다
    c.fillStyle = '#080605'; c.beginPath(); c.moveTo(fx - rx - 20, fy - 40); c.quadraticCurveTo(fx - 40, fy - ry - 10, fx + 30, fy - ry + 20); c.quadraticCurveTo(fx + rx, fy - ry + 10, fx + rx + 24, fy - 20); c.lineTo(fx + rx + 30, fy - ry - 40); c.lineTo(fx - rx - 30, fy - ry - 40); c.fill();
    for (let i = 0; i < 90; i++) strand(fx - rx - 30 + r() * 70, fy - ry + r() * 60, 300 + r() * 260, 1.5 + r() * 2.5, 0.95, -0.15 + r() * 0.3);
    for (let i = 0; i < 110; i++) strand(fx + rx - 70 + r() * 90, fy - ry + r() * 50, 320 + r() * 260, 1.5 + r() * 3, 0.95, -0.2 + r() * 0.25);
    for (let i = 0; i < 9; i++) strand(fx - 40 + r() * 110, fy - ry + 30, 220 + r() * 220, 1 + r() * 1.6, 0.85, (r() - 0.6) * 1.2);
  });
  const m = new T.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.04, roughness: 0.7, depthWrite: false });
  const p = plane(parent, m, 0.4, 0.5625, 0, 0, 0); p.userData.noShadow = true; p.visible = false; p.renderOrder = 10;
  return p;
}

// 앉아 있는 사람(뒷모습): 감시실의 '당신'
export function seated(parent, x, z, ry = 0) {
  const g = grp(parent, x, 0, z, ry), cloth = M('jacket', { color: 0x23262a, rough: 0.95, tex: 'fabric', bump: 0.5 });
  const pants = M('pants', { color: 0x1a1b1d, rough: 1, tex: 'fabric' }), skin = M('skin', { color: 0x8a7462, rough: 0.6 });
  for (const k of [-1, 1]) {
    capsule(g, pants, 0.075, 0.38, k * 0.11, 0.55, 0.22, Math.PI / 2, 0, 0);
    capsule(g, pants, 0.065, 0.38, k * 0.11, 0.27, 0.43, 0.05, 0, 0);
  }
  const t = capsule(g, cloth, 0.19, 0.38, 0, 0.92, -0.02, -0.1); t.scale.set(1.1, 1, 0.66);
  for (const k of [-1, 1]) {
    capsule(g, cloth, 0.06, 0.26, k * 0.24, 0.98, 0.04, 0.5, 0, k * 0.15);
    capsule(g, cloth, 0.05, 0.26, k * 0.22, 0.8, 0.22, 1.35, 0, 0);
  }
  cyl(g, skin, 0.05, 0.055, 0.1, 0, 1.2, 0);
  ball(g, skin, 0.1, 0, 1.36, 0.01, 0.92, 1.15, 1);
  ball(g, M('hair', { color: 0x111010, rough: 0.9 }), 0.106, 0, 1.39, -0.01, 0.96, 1.1, 1);
  return g;
}

// ───────── 공용 소품
export function chair(parent, x, z, ry = 0, o = {}) { // 사무용 의자
  const g = grp(parent, x, 0, z, ry), fab = o.mat ?? M('chairfab', { color: 0x1d1f22, rough: 0.95, tex: 'fabric', bump: 0.6 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, ex = Math.sin(a) * 0.3, ez = Math.cos(a) * 0.3;
    rod(g, MAT.plastic, 0.018, [0, 0.07, 0], [ex, 0.05, ez]);
    ball(g, MAT.rubber, 0.03, ex, 0.03, ez);
  }
  cyl(g, MAT.steel, 0.025, 0.025, 0.35, 0, 0.07, 0);
  box(g, fab, 0.48, 0.08, 0.46, 0, 0.44, 0.02, { r: 0.035 });
  box(g, MAT.plastic, 0.06, 0.32, 0.04, 0, 0.47, -0.22);
  box(g, fab, 0.44, 0.5, 0.07, 0, 0.62, -0.24, { r: 0.035, rx: -0.12 });
  if (o.arms !== false) for (const k of [-1, 1]) {
    box(g, MAT.plastic, 0.03, 0.2, 0.03, k * 0.25, 0.48, 0.02);
    box(g, MAT.plastic, 0.06, 0.03, 0.26, k * 0.25, 0.68, 0.04, { r: 0.012 });
  }
  return g;
}
export function desk(parent, x, z, w, d, ry = 0, o = {}) { // 사무용 책상
  const g = grp(parent, x, 0, z, ry), top = o.top ?? M('desktop', { color: 0x7d7466, rough: 0.55, tex: 'wood', bump: 0.15 });
  const h = o.h ?? 0.74, frame = o.frame ?? MAT.dsteel;
  box(g, top, w, 0.03, d, 0, h - 0.03, 0, { r: 0.008 });
  for (const k of [-1, 1]) box(g, frame, 0.05, h - 0.03, d * 0.9, k * (w / 2 - 0.05), 0, 0);
  box(g, frame, w - 0.12, 0.35, 0.015, 0, h - 0.4, -d / 2 + 0.06);
  if (o.drawers) { box(g, frame, 0.4, 0.6, d * 0.85, w / 2 - 0.3, 0, 0, {}); for (let i = 0; i < 3; i++) box(g, MAT.steel, 0.12, 0.015, 0.015, w / 2 - 0.3, 0.12 + i * 0.19, d * 0.43); }
  return g;
}
export function monitor(R, parent, x, y, z, ry = 0, o = {}) {
  const g = grp(parent, x, y, z, ry), w = o.w ?? 0.55, h = o.h ?? 0.33;
  box(g, MAT.plastic, 0.2, 0.015, 0.16, 0, 0, 0, { r: 0.006 });
  box(g, MAT.plastic, 0.04, 0.16, 0.025, 0, 0.01, -0.02);
  box(g, M('bezel', { color: 0x141414, rough: 0.4 }), w, h, 0.03, 0, 0.12, 0, { r: 0.008 });
  const sm = o.on ? R.em(o.color ?? 0x9fb6c4, o.ei ?? 1.2, { map: o.map }) : MAT.dglass;
  plane(g, sm, w - 0.03, h - 0.03, 0, 0.12 + h / 2, 0.016).userData.noShadow = true;
  if (o.on && o.glow !== false) R.glow(g, 0, 0.12 + h / 2, 0.05, w * 1.3, o.color ?? 0x9fb6c4, 0.12);
  return g;
}
export function keyboard(parent, x, y, z, ry = 0) {
  const g = grp(parent, x, y, z, ry);
  box(g, MAT.plastic, 0.44, 0.02, 0.14, 0, 0, 0, { r: 0.006 });
  box(g, M('keys', { color: 0x3a3a3a, rough: 0.7 }), 0.41, 0.006, 0.12, 0, 0.02, 0);
  box(g, MAT.plastic, 0.06, 0.025, 0.1, 0.32, 0, 0.02, { r: 0.012 });
  return g;
}
export function mug(parent, x, y, z, color = 0xd9d4c8) {
  const g = grp(parent, x, y, z), m = M('mug' + color, { color, rough: 0.3 });
  cyl(g, m, 0.042, 0.038, 0.1, 0, 0, 0, 16);
  cyl(g, M('coffee', { color: 0x120b06, rough: 0.2 }), 0.037, 0.037, 0.002, 0, 0.088, 0, 16);
  mesh(g, new T.TorusGeometry(0.028, 0.008, 6, 12, Math.PI), m, 0.042, 0.05, 0, 0, 0, -Math.PI / 2);
  return g;
}
export function papers(parent, x, y, z, n = 4, ry = 0) {
  const g = grp(parent, x, y, z, ry);
  for (let i = 0; i < n; i++) box(g, MAT.paper, 0.21, 0.003, 0.297, (Math.sin(i * 7) * 0.03), i * 0.004, Math.cos(i * 5) * 0.02, { ry: Math.sin(i * 3) * 0.2 });
  return g;
}
export function plant(parent, x, z, s = 1) { // 산세베리아 화분
  const g = grp(parent, x, 0, z); g.scale.setScalar(s);
  lathe(g, M('pot', { color: 0x5a554c, rough: 0.7, tex: 'concrete', bump: 0.3 }), [[0, 0], [0.14, 0], [0.18, 0.4], [0.19, 0.42], [0.17, 0.42], [0, 0.4]]);
  cyl(g, M('soil', { color: 0x1e1812, rough: 1 }), 0.165, 0.165, 0.01, 0, 0.385, 0);
  const leaf = M('leaf', { color: 0x4a6038, rough: 0.55, side: T.DoubleSide });
  for (let i = 0; i < 24; i++) {
    const a = i * 2.39, r = 0.03 + (i % 4) * 0.03, hgt = 0.4 + ((i * 37) % 10) / 20;
    const l = ball(g, leaf, 1, Math.sin(a) * r, 0.4 + hgt / 2, Math.cos(a) * r, 0.065, hgt / 2, 0.014, 10);
    l.rotation.set(Math.cos(a) * 0.38, a, Math.sin(a) * 0.38);
  }
  return g;
}
export function bin(parent, x, z, tipped = false) { // 철제 휴지통
  const g = grp(parent, x, 0, z), m = M('bin', { color: 0x4a4e4c, rough: 0.45, metal: 0.6, tex: 'metal', bump: 0.2, side: T.DoubleSide });
  const b = grp(g);
  mesh(b, new T.CylinderGeometry(0.15, 0.12, 0.42, 20, 1, true), m, 0, 0.21, 0);
  cyl(b, m, 0.12, 0.12, 0.01, 0, 0, 0, 20);
  mesh(b, new T.TorusGeometry(0.15, 0.008, 6, 20), MAT.steel, 0, 0.42, 0, Math.PI / 2);
  if (tipped) {
    b.rotation.z = Math.PI / 2; b.position.set(0, 0.15, 0); b.rotation.y = 0.5;
    for (let i = 0; i < 5; i++) ball(g, MAT.paper, 0.035 + (i % 2) * 0.01, 0.3 + Math.sin(i * 2.1) * 0.22, 0.035, 0.1 + Math.cos(i * 1.7) * 0.2, 1, 0.8, 1, 8);
    box(g, MAT.paper, 0.21, 0.003, 0.29, 0.5, 0, -0.1, { ry: 0.7 });
  } else ball(g, MAT.paper, 0.06, 0.02, 0.38, 0.01, 1, 0.7, 1, 8);
  return g;
}
export function doll(parent, x, y, z, ry = 0, s = 1) { // 앉은 인형
  const g = grp(parent, x, y, z, ry); g.scale.setScalar(s);
  const dress = M('dress', { color: 0x6e2a26, rough: 0.9, tex: 'fabric', bump: 0.5 }), skin = M('dollskin', { color: 0xcdbca6, rough: 0.5 });
  const hair = M('dollhair', { color: 0x1b120c, rough: 0.8 });
  for (const k of [-1, 1]) {
    capsule(g, skin, 0.022, 0.12, k * 0.04, 0.03, 0.09, Math.PI / 2 - 0.1, 0, 0);
    box(g, M('dollshoe', { color: 0x111111, rough: 0.4 }), 0.05, 0.04, 0.06, k * 0.04, 0, 0.18, { r: 0.015 });
    capsule(g, skin, 0.018, 0.1, k * 0.085, 0.16, 0.02, 0.3, 0, k * 0.25);
  }
  lathe(g, dress, [[0, 0.02], [0.1, 0.02], [0.085, 0.1], [0.055, 0.22], [0, 0.23]], 0, 0, 0, 16);
  ball(g, skin, 0.075, 0, 0.3, 0.005, 1, 1.05, 0.95);
  ball(g, hair, 0.08, 0, 0.315, -0.012, 1.02, 1.04, 1);
  box(g, hair, 0.14, 0.18, 0.04, 0, 0.16, -0.05, { r: 0.02 });
  for (const k of [-1, 1]) ball(g, MAT.black, 0.009, k * 0.026, 0.305, 0.07);
  return g;
}
export function balloon(R, parent, x, y, z) {
  const g = grp(parent, x, y, z), m = M('balloon', { color: 0x9a1a16, rough: 0.25 });
  ball(g, m, 0.15, 0, 0, 0, 1, 1.15, 1, 20);
  cyl(g, m, 0.008, 0.02, 0.03, 0, -0.2, 0, 8);
  rod(g, M('string', { color: 0xbbbbbb, rough: 1 }), 0.002, [0, -0.2, 0], [0.04, -1.2, 0.02], 4);
  return g;
}
export function shoes(parent, x, z, ry = 0, color = 0x1a1716) { // 가지런히 놓인 신발 한 켤레
  const g = grp(parent, x, 0, z, ry), m = M('shoe' + color, { color, rough: 0.45 }), sole = M('sole', { color: 0x2a2826, rough: 0.8 });
  for (const k of [-1, 1]) {
    const s = grp(g, k * 0.07, 0, 0);
    box(s, sole, 0.095, 0.02, 0.27, 0, 0, 0, { r: 0.008 });
    box(s, m, 0.09, 0.07, 0.2, 0, 0.015, 0.02, { r: 0.035 });
    box(s, m, 0.085, 0.09, 0.1, 0, 0.015, -0.08, { r: 0.03 });
    box(s, MAT.black, 0.06, 0.01, 0.08, 0, 0.096, -0.06, { r: 0.004 });
  }
  return g;
}
export function suitcase(parent, x, z, ry = 0) {
  const g = grp(parent, x, 0, z, ry), m = M('case', { color: 0x2b2f35, rough: 0.4 });
  box(g, m, 0.42, 0.62, 0.25, 0, 0.05, 0, { r: 0.04 });
  for (const k of [-1, 1]) for (let i = 0; i < 3; i++) box(g, M('caserib', { color: 0x23272c, rough: 0.4 }), 0.015, 0.56, 0.008, k * (0.06 + i * 0.05), 0.08, 0.125);
  for (const k of [-1, 1]) { ball(g, MAT.rubber, 0.028, k * 0.17, 0.03, -0.09); rod(g, MAT.alu, 0.008, [k * 0.1, 0.67, -0.1], [k * 0.1, 0.95, -0.1]); }
  box(g, MAT.plastic, 0.22, 0.025, 0.03, 0, 0.94, -0.1);
  return g;
}
export function bucket(parent, x, y, z, tipped = false, color = 0x3b5e7a) {
  const g = grp(parent, x, y, z), m = M('bucket' + color, { color, rough: 0.45, side: T.DoubleSide });
  const b = grp(g);
  lathe(b, m, [[0, 0], [0.12, 0], [0.15, 0.28], [0.152, 0.3], [0.145, 0.3], [0.118, 0.012], [0, 0.012]], 0, 0, 0, 20);
  mesh(b, new T.TorusGeometry(0.15, 0.005, 6, 24, Math.PI), MAT.steel, 0, 0.3, 0, 0.3, 0, 0);
  if (tipped) {
    b.rotation.set(0, 0.6, Math.PI / 2 - 0.08); b.position.y = 0.15;
    const w = mesh(g, new T.CircleGeometry(0.45, 24), M('spill', { color: 0x0d0f10, rough: 0.05, metal: 0.3, opacity: 0.85 }), 0.45, 0.003, 0.1, -Math.PI / 2);
    w.scale.set(1.3, 0.8, 1); w.userData.noShadow = true;
  }
  return g;
}
export function cone(parent, x, z, tipped = false) {
  const g = grp(parent, x, 0, z), m = M('cone', { color: 0xc24a12, rough: 0.6 }), wm = M('conew', { color: 0xd9d9d0, rough: 0.4 });
  const b = grp(g);
  box(b, M('conebase', { color: 0x161616, rough: 0.8 }), 0.36, 0.03, 0.36, 0, 0, 0, { r: 0.01 });
  lathe(b, m, [[0, 0.03], [0.13, 0.03], [0.025, 0.7], [0, 0.71]], 0, 0, 0, 18);
  mesh(b, new T.CylinderGeometry(0.075, 0.095, 0.12, 18, 1, true), wm, 0, 0.32, 0);
  if (tipped) { b.rotation.set(0, 0, Math.PI / 2 - 0.25); b.position.set(-0.05, 0.16, 0); g.rotation.y = 0.9; }
  return g;
}
export function cardboard(parent, x, y, z, w, h, d, ry = 0, tone = 0) {
  const g = grp(parent, x, y, z, ry), m = M('card' + tone, { color: [0x8a7150, 0x76603f, 0x9a8463][tone % 3], rough: 0.95, tex: 'fabric', bump: 0.3 });
  box(g, m, w, h, d, 0, 0, 0);
  box(g, M('tape', { color: 0xa69a7c, rough: 0.5 }), 0.05, 0.003, d + 0.002, 0, h, 0);
  box(g, M('tape', { color: 0xa69a7c, rough: 0.5 }), 0.05, h * 0.3, 0.003, 0, h * 0.7, d / 2 + 0.001);
  return g;
}
export function clock(parent, x, y, z, ry = 0, r = 0.16) {
  const g = grp(parent, x, y, z, ry);
  mesh(g, new T.CylinderGeometry(r, r, 0.04, 32), MAT.plastic, 0, 0, 0.02, Math.PI / 2);
  const t = ctex(128, 128, (c) => {
    c.fillStyle = '#e4e0d4'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#222'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 15px sans-serif';
    for (let i = 1; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; c.fillText(String(i), 64 + Math.sin(a) * 48, 64 - Math.cos(a) * 48); }
    c.strokeStyle = '#111'; c.lineCap = 'round';
    c.lineWidth = 5; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.sin(0.55) * 28, 64 - Math.cos(0.55) * 28); c.stroke();
    c.lineWidth = 3; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.sin(-2.3) * 42, 64 - Math.cos(-2.3) * 42); c.stroke();
  });
  mesh(g, new T.CircleGeometry(r * 0.88, 32), new T.MeshStandardMaterial({ map: t, roughness: 0.4 }), 0, 0, 0.042);
  return g;
}
// 철제 선반 + 물건
export function shelving(parent, x, z, w, d, h, ry = 0, levels = 4, fill) {
  const g = grp(parent, x, 0, z, ry), m = M('shelfgrey', { color: 0x6b6e6a, rough: 0.5, metal: 0.5, tex: 'metal', bump: 0.2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, m, 0.035, h, 0.035, sx * (w / 2 - 0.02), 0, sz * (d / 2 - 0.02));
  for (let i = 0; i < levels; i++) {
    const y = 0.1 + (i * (h - 0.2)) / (levels - 1);
    box(g, m, w, 0.025, d, 0, y, 0);
    box(g, m, w, 0.04, 0.012, 0, y - 0.015, d / 2);
    if (fill) fill(g, y + 0.025, i);
  }
  return g;
}
export function sedan(parent, x, z, ry = 0, color = 0xa8aca8, o = {}) { // 세단: 옆모습 윤곽을 밀어낸다
  const g = grp(parent, x, 0, z, ry);
  const body = M('car' + color, { color, rough: 0.28, metal: 0.55 });
  const L = 4.6, Wd = 1.78;
  const sh = new T.Shape();
  const ext = (pts, w, bev, mat) => {
    const sh = new T.Shape(); sh.moveTo(...pts[0]); pts.slice(1).forEach((p) => sh.lineTo(...p));
    const eg = new T.ExtrudeGeometry(sh, { depth: w, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 3, curveSegments: 4 });
    eg.translate(0, 0, -w / 2); return mesh(g, eg, mat);
  };
  // 아랫몸(보닛·트렁크 포함)과 그보다 좁은 객실(유리)을 따로 만들어 옆면이 안쪽으로 기울어 보이게 한다
  ext([[-2.3, 0.3], [-2.33, 0.6], [-2.22, 0.82], [-1.4, 0.88], [1.15, 0.9], [2.12, 0.8], [2.33, 0.6], [2.3, 0.3]], Wd - 0.18, 0.08, body);
  const cw = Wd - 0.44, glass = M('carglass', { color: 0x05070a, rough: 0.05, metal: 0.6 });
  ext([[-1.42, 0.88], [-0.86, 1.33], [0.5, 1.36], [1.18, 0.9]], cw, 0.03, glass);
  box(g, body, 1.38, 0.05, cw - 0.02, -0.18, 1.34, 0, { r: 0.02 }); // 지붕
  for (const sz of [-1, 1]) {
    const zz = sz * (cw / 2 + 0.015);
    rod(g, body, 0.035, [1.16, 0.9, zz], [0.5, 1.36, zz], 6); // A 필러
    rod(g, body, 0.06, [-1.4, 0.88, zz], [-0.86, 1.35, zz], 6); // C 필러
    box(g, body, 0.08, 0.46, 0.02, -0.15, 0.89, zz); // B 필러
    box(g, body, 0.12, 0.08, 0.14, 0.95, 0.88, sz * (Wd / 2 + 0.02), { r: 0.02 }); // 사이드미러
    box(g, M('seam', { color: 0x0a0a0a, rough: 0.9 }), 0.012, 0.5, 0.005, -0.15, 0.34, sz * 0.868); // 문 틈
  }
  for (const sx of [-1.45, 1.4]) for (const sz of [-1, 1]) {
    mesh(g, new T.CylinderGeometry(0.33, 0.33, 0.22, 20), MAT.rubber, sx, 0.33, sz * (Wd / 2 - 0.09), Math.PI / 2);
    mesh(g, new T.CylinderGeometry(0.2, 0.2, 0.225, 12), MAT.alu, sx, 0.33, sz * (Wd / 2 - 0.09), Math.PI / 2);
    mesh(g, new T.CylinderGeometry(0.38, 0.38, 0.2, 16, 1, true, 0, Math.PI), M('arch', { color: 0x050505, rough: 1, side: T.DoubleSide }), sx, 0.33, sz * (Wd / 2 - 0.04), Math.PI / 2, 0, Math.PI / 2);
  }
  // 등화류: 앞(+x) 전조등, 뒤 후미등
  for (const sz of [-1, 1]) {
    box(g, M('headl', { color: 0xd8dcd8, rough: 0.1, metal: 0.4 }), 0.05, 0.1, 0.36, 2.33, 0.62, sz * 0.62);
    box(g, M('taill', { color: 0x5a0808, rough: 0.2 }), 0.05, 0.12, 0.38, -2.36, 0.64, sz * 0.62);
  }
  box(g, M('grille', { color: 0x0e0e0e, rough: 0.6 }), 0.04, 0.14, 0.7, 2.34, 0.5, 0);
  box(g, MAT.plastic, 0.06, 0.12, Wd + 0.1, 2.36, 0.28, 0, { r: 0.04 });
  box(g, MAT.plastic, 0.06, 0.12, Wd + 0.1, -2.38, 0.28, 0, { r: 0.04 });
  if (o.plate) {
    sign(g, 0.52, 0.11, 300, (c, w, h) => { c.fillStyle = '#e6e6de'; c.fillRect(0, 0, w, h); c.strokeStyle = '#222'; c.lineWidth = 3; c.strokeRect(2, 2, w - 4, h - 4); c.fillStyle = '#1a1a1a'; c.font = `bold ${h * 0.7}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.plate, w / 2, h / 2 + 2); }, 2.395, 0.42, 0, Math.PI / 2);
    sign(g, 0.52, 0.11, 300, (c, w, h) => { c.fillStyle = '#e6e6de'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1a1a'; c.font = `bold ${h * 0.7}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.plate, w / 2, h / 2 + 2); }, -2.415, 0.62, 0, -Math.PI / 2);
  }
  // 차 밑 그림자 보강
  const sm = mesh(g, new T.PlaneGeometry(L, Wd + 0.1), M('carshadow', { color: 0x000000, opacity: 0.55 }), 0, 0.006, 0, -Math.PI / 2);
  sm.userData.noShadow = true;
  return g;
}
export function mannequin(parent, x, z, ry = 0, o = {}) {
  const g = grp(parent, x, 0, z, ry), m = M('manq', { color: 0xbdb5a4, rough: 0.42 });
  cyl(g, MAT.dsteel, 0.18, 0.2, 0.03, 0, 0, 0, 24);
  cyl(g, MAT.steel, 0.012, 0.012, 0.85, 0, 0.03, 0, 8);
  const b = grp(g, 0, 0, 0); b.rotation.z = o.tilt ?? 0;
  lathe(b, m, [[0, 0.82], [0.1, 0.84], [0.16, 0.95], [0.15, 1.05], [0.12, 1.15], [0.14, 1.27], [0.165, 1.36], [0.17, 1.42], [0.13, 1.48], [0.05, 1.5], [0, 1.5]], 0, 0, 0, 24).scale.set(1.15, 1, 0.75);
  cyl(b, m, 0.04, 0.045, 0.1, 0, 1.49, 0, 12);
  const h = grp(b, 0, 1.68, 0); h.rotation.z = o.headTilt ?? 0; h.rotation.y = o.headTurn ?? 0;
  ball(h, m, 0.095, 0, 0, 0, 0.9, 1.2, 0.98);
  if (o.face) for (const k of [-1, 1]) ball(h, M('manqeye', { color: 0x1a1a18, rough: 0.6 }), 0.012, k * 0.03, 0.01, 0.088);
  return g;
}
