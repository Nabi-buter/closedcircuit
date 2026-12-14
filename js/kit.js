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
  const cut = o.cutR; // 오른쪽 벽에 뚫은 출입구 [zA, zB, 높이]
  if (cut) {
    slab(parent, m.side || m.wall, x1, 0, z0, x1 + t, h, cut[0], { uv: u.wall });
    slab(parent, m.side || m.wall, x1, 0, cut[1], x1 + t, h, z1, { uv: u.wall });
    slab(parent, m.side || m.wall, x1, cut[2], cut[0], x1 + t, h, cut[1], { uv: u.wall });
  } else slab(parent, m.side || m.wall, x1, 0, z0, x1 + t, h, z1, { uv: u.wall });
  slab(parent, m.side || m.wall, x0, 0, z1, x1, h, z1 + t, { uv: u.wall });
  if (o.base) { // 걸레받이
    const b = o.base, bh = 0.09;
    slab(parent, b, x0, 0, z0, x1, bh, z0 + 0.012);
    slab(parent, b, x0, 0, z0, x0 + 0.012, bh, z1);
    if (cut) { slab(parent, b, x1 - 0.012, 0, z0, x1, bh, cut[0]); slab(parent, b, x1 - 0.012, 0, cut[1], x1, bh, z1); }
    else slab(parent, b, x1 - 0.012, 0, z0, x1, bh, z1);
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
  slab(g, M('voidfloor', { color: 0x101010, rough: 0.9 }), -w / 2, -0.01, -0.5, w / 2, 0, 0); // 문턱 너머 바닥
  const hinge = grp(g, -w / 2, 0, 0.01, o.open ? -(o.open === true ? 1.0 : o.open) : 0); hinge.userData.hinge = true;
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
// 얼굴 그리기(단위: 얼굴 반폭=1, 눈 높이 -0.12, 턱 1.0). open: 턱이 빠진 듯 크게 벌어진 입
// 선으로 그린 '그림'이 아니라 명암(움푹한 눈두덩·꺼진 볼·코 그늘)으로 얼굴을 세운다
function drawFace(c, cx, cy, sx, sy, open, seed = 7, hole = true) { // hole=false: 입 구멍은 3D 조각이 맡고 그림은 헌 입술·잇몸만
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const X = (u) => cx + u * sx, Y = (v) => cy + v * sy;
  const blot = (u, v, ru, rv, a, col) => {
    c.save(); c.translate(X(u), Y(v)); c.scale(1, (rv * sy) / (ru * sx));
    const R = ru * sx, g = c.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = g; c.fillRect(-R, -R, R * 2, R * 2); c.restore();
  };
  const dark = '18,13,12', light = '232,230,220';
  // 얼룩덜룩하고 핏기 없는 피부결
  for (let i = 0; i < 60; i++) blot((r() - 0.5) * 2.6, (r() - 0.5) * 2.6, 0.15 + r() * 0.35, 0.15 + r() * 0.35, 0.05 + r() * 0.07, r() < 0.5 ? '60,64,58' : '92,70,66');
  for (let i = 0; i < 9000; i++) { const v = 70 + r() * 120; c.fillStyle = `rgba(${v},${v * 0.97},${v * 0.9},${r() * 0.07})`; c.fillRect(X((r() - 0.5) * 3), Y((r() - 0.5) * 3), 1 + r() * 2, 1 + r() * 2); }
  // 얼굴 뼈대: 관자놀이·볼이 꺼지고 광대와 이마만 남는다
  for (const k of [-1, 1]) {
    blot(k * 0.98, -0.35, 0.42, 0.6, 0.45, dark);      // 관자놀이
    blot(k * 0.64, 0.5, 0.32, 0.5, 0.48, dark);        // 꺼진 볼
    blot(k * 0.55, 0.12, 0.28, 0.12, 0.18, light);     // 광대
    blot(k * 0.4, -0.45, 0.36, 0.1, 0.22, light);      // 눈썹뼈
    blot(k * 0.42, -0.12, 0.46, 0.33, 0.82, dark);     // 깊은 눈두덩
    blot(k * 0.42, 0.13, 0.3, 0.12, 0.4, '46,26,34');  // 눈 밑 멍
    blot(k * 0.15, 0.12, 0.08, 0.3, 0.32, dark);       // 콧대 옆
    blot(k * 0.09, 0.31, 0.045, 0.03, 0.85, '8,5,5');  // 콧구멍
  }
  blot(0, -0.02, 0.06, 0.3, 0.25, light); blot(0, 0.24, 0.1, 0.06, 0.3, light); // 콧대, 코끝
  blot(0, 0.35, 0.2, 0.06, 0.55, dark);               // 코 밑 그늘
  blot(0, open ? 1.25 : 0.9, 0.35, 0.12, 0.5, dark);  // 아랫입술 밑
  // 정맥: 관자놀이와 눈가에 희미하게
  c.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const k = r() < 0.5 ? -1 : 1; let u = k * (0.6 + r() * 0.45), v = -0.6 + r() * 0.9;
    c.strokeStyle = `rgba(52,62,76,${0.18 + r() * 0.18})`; c.lineWidth = 0.8 + r() * 1.2; c.beginPath(); c.moveTo(X(u), Y(v));
    for (let j = 0; j < 6; j++) { u += (r() - 0.5) * 0.08 - k * 0.02; v += 0.03 + r() * 0.06; c.lineTo(X(u), Y(v)); } c.stroke();
  }
  // 피가 흘러내린 자국: 위는 굵고 아래로 가늘어지며, 끝에 방울이 맺힌다
  const drip = (u, v, len, w0, a = 0.92) => {
    let x = u; const v0 = v, end = v + len; c.lineCap = 'round';
    while (v < end) {
      const t = (v - v0) / len, wd = Math.max(0.9, w0 * sx * (1 - t * 0.55));
      c.strokeStyle = `rgba(${22 + r() * 14},${3 + r() * 3},${2 + r() * 3},${a})`; c.lineWidth = wd;
      c.beginPath(); c.moveTo(X(x), Y(v)); x += (r() - 0.5) * 0.01; v += 0.02; c.lineTo(X(x), Y(v)); c.stroke();
    }
    c.fillStyle = `rgba(20,3,2,${a})`; c.beginPath(); c.ellipse(X(x), Y(v), w0 * sx * 0.62, w0 * sx * 0.85, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(150,120,110,.16)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(X(u - w0 * 0.25), Y(v0)); c.lineTo(X(x - w0 * 0.2), Y(v - 0.02)); c.stroke(); // 젖은 반사
  };
  // 눈: 흰자도 홍채도 없이 새까맣게 꺼진 눈. 젖은 표면에 빛 한 점만 맺히고, 아래로 피가 쏟아진다
  for (const k of [-1, 1]) {
    const ex = k * 0.42, ey = -0.12, ew = open ? 0.25 : 0.21, eh = open ? 0.19 : 0.13;
    const lid = () => {
      c.beginPath(); c.moveTo(X(ex - ew), Y(ey));
      c.bezierCurveTo(X(ex - ew * 0.5), Y(ey - eh * 1.3), X(ex + ew * 0.5), Y(ey - eh * 1.25), X(ex + ew), Y(ey + 0.01));
      c.bezierCurveTo(X(ex + ew * 0.5), Y(ey + eh * 1.2), X(ex - ew * 0.5), Y(ey + eh * 1.15), X(ex - ew), Y(ey));
      c.closePath();
    };
    blot(ex, ey, ew * 1.5, eh * 2.4, hole ? 0.9 : 0.6, hole ? '10,5,5' : '34,20,24');          // 움푹 꺼진 눈구멍(3D면 멍든 살빛)
    blot(ex, ey + eh * 0.9, ew * 1.2, eh, 0.55, '40,8,8');     // 짓무른 눈가
    lid(); const eg = c.createRadialGradient(X(ex), Y(ey), 0, X(ex), Y(ey), ew * sx);
    if (hole) { eg.addColorStop(0, '#000'); eg.addColorStop(0.8, '#030101'); eg.addColorStop(1, '#1d0605'); }
    else { eg.addColorStop(0, '#0a0303'); eg.addColorStop(0.55, '#3a0f0d'); eg.addColorStop(1, '#5a2420'); } // 3D: 눈알은 따로, 눈꺼풀 안쪽은 벌겋게 헐었다
    c.fillStyle = eg; c.fill();
    c.strokeStyle = 'rgba(60,12,10,.9)'; c.lineWidth = Math.max(1.2, 0.02 * sx); lid(); c.stroke(); // 헐어 붉은 눈꺼풀
    c.save(); lid(); c.clip(); // 안구 표면의 젖은 반사
    c.strokeStyle = 'rgba(200,200,190,.14)'; c.lineWidth = Math.max(1, 0.012 * sx); c.beginPath(); c.arc(X(ex), Y(ey + eh * 0.9), ew * sx * 0.75, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); c.restore();
    c.fillStyle = 'rgba(240,242,236,.9)'; c.beginPath(); c.arc(X(ex - k * 0.03 - 0.02), Y(ey - eh * 0.35), Math.max(1.2, 0.013 * sx), 0, 7); c.fill();
    // 피눈물: 눈 아래에서 굵게 쏟아져 볼을 지나 턱까지
    blot(ex, ey + eh * 1.3, ew * 0.9, 0.06, 0.8, '22,3,2');
    for (let j = 0; j < 4; j++) drip(ex + (j - 1.5) * ew * 0.45 + (r() - 0.5) * 0.03, ey + eh * 0.9, 0.45 + r() * (j === 1 || j === 2 ? 1.0 : 0.5), 0.028 + r() * 0.03);
  }
  // 입: 갈라진 입술 사이로 검은 구멍. open이면 턱이 빠진 듯 아래로 길게 벌어진다
  const my = 0.62, mw = open ? 0.27 : 0.3, mh = open ? (hole ? 0.5 : 0.36) : 0.07, mc = my + mh * 0.45;
  blot(0, mc, mw + 0.1, mh * 0.7 + 0.08, 0.5, dark);
  c.beginPath(); c.moveTo(X(-mw), Y(my));
  c.bezierCurveTo(X(-mw * 0.4), Y(my - 0.05), X(mw * 0.4), Y(my - 0.05), X(mw), Y(my + 0.01));
  c.bezierCurveTo(X(mw * 0.85), Y(my + mh * 0.8), X(mw * 0.3), Y(my + mh * 1.05), X(0), Y(my + mh * 1.05));
  c.bezierCurveTo(X(-mw * 0.35), Y(my + mh * 1.05), X(-mw * 0.9), Y(my + mh * 0.8), X(-mw), Y(my));
  c.closePath();
  const mg = c.createRadialGradient(X(0), Y(my + mh * 0.6), 0, X(0), Y(my + mh * 0.5), mw * sx * 1.4);
  if (hole) { mg.addColorStop(0, '#000'); mg.addColorStop(0.7, '#0b0303'); mg.addColorStop(1, '#2a0d0b'); }
  else { mg.addColorStop(0, '#2a0605'); mg.addColorStop(0.6, '#3a0b08'); mg.addColorStop(1, '#5a1a14'); } // 헐어 벌건 잇몸·입 안 가장자리
  c.fillStyle = mg; c.fill();
  c.save(); c.clip(); // 윗니: 고르지 않고 누렇게 바랜, 몇 개는 빠진
  for (let i = -5; i <= 5; i++) {
    if (r() < 0.25) continue;
    const u = i * mw * 0.17, tw = mw * 0.13, th = 0.05 + r() * 0.05;
    c.fillStyle = `rgb(${120 + r() * 40},${112 + r() * 34},${92 + r() * 26})`; c.fillRect(X(u - tw / 2), Y(my - 0.03), tw * sx * 0.9, th * sy);
    c.fillStyle = 'rgba(30,20,16,.6)'; c.fillRect(X(u - tw / 2), Y(my - 0.03 + th * 0.7), tw * sx * 0.9, th * sy * 0.3);
  }
  c.restore();
  c.strokeStyle = 'rgba(70,48,50,.85)'; c.lineWidth = Math.max(1.5, 0.035 * sx); c.beginPath(); c.moveTo(X(-mw - 0.02), Y(my + 0.005));
  c.bezierCurveTo(X(-mw * 0.4), Y(my - 0.07), X(mw * 0.4), Y(my - 0.07), X(mw + 0.02), Y(my + 0.015)); c.stroke(); // 윗입술
  c.strokeStyle = 'rgba(25,14,14,.6)'; c.lineWidth = 1;
  for (let i = 0; i < 10; i++) { const u = (r() - 0.5) * mw * 1.8; c.beginPath(); c.moveTo(X(u), Y(my - 0.06)); c.lineTo(X(u + (r() - 0.5) * 0.02), Y(my + 0.02)); c.stroke(); } // 갈라진 입술
  for (const k of [-1, 1]) { // 입가로 흐른 자국
    let u = k * mw * 0.9, v = my + 0.05; c.strokeStyle = 'rgba(40,10,8,.6)'; c.lineWidth = Math.max(1, 0.015 * sx); c.beginPath(); c.moveTo(X(u), Y(v));
    for (let q = 0; q < 12; q++) { u += (r() - 0.5) * 0.01; v += 0.03; c.lineTo(X(u), Y(v)); } c.stroke();
  }
  // 입과 코에서 쏟아진 피가 턱을 적시고, 이마에는 머리 속에서 흘러내린 피
  blot(0, open ? 1.18 : 0.95, 0.42, 0.22, hole ? 0.75 : 0.45, '20,3,2');
  for (let j = 0; j < 7; j++) drip((r() - 0.5) * mw * 2, my + (open ? mh : 0.05) * 0.9, 0.25 + r() * 0.5, 0.025 + r() * 0.03);
  for (const k of [-1, 1]) drip(k * mw * 0.95, my + 0.02, 0.5 + r() * 0.4, 0.03);
  drip(0.07, 0.3, 0.32, 0.03); // 콧구멍 하나에서
  for (let j = 0; j < 5; j++) drip(-0.6 + r() * 1.2, -1.05 + r() * 0.1, 0.25 + r() * 0.55, 0.02 + r() * 0.025, 0.85);
  // 썩어 가는 살: 검푸르게 변색된 얼룩
  for (let i = 0; i < 16; i++) { const k = r() < 0.5 ? -1 : 1; blot(k * (0.3 + r() * 0.75), -0.4 + r() * 1.4, 0.08 + r() * 0.2, 0.08 + r() * 0.2, 0.18 + r() * 0.2, r() < 0.5 ? '58,66,52' : '52,40,58'); }
  // 눈가와 입가에서 거미줄처럼 번지는 검은 핏줄
  const vein = (u, v, ang, len, w, depth) => {
    let x = u, y = v; const n = 7;
    for (let i = 0; i < n; i++) {
      ang += (r() - 0.5) * 0.8; const nx = x + Math.cos(ang) * len / n, ny = y + Math.sin(ang) * len / n;
      c.strokeStyle = `rgba(24,18,34,${0.6 - i * 0.055})`; c.lineWidth = Math.max(0.6, w * sx * (1 - (i / n) * 0.75));
      c.beginPath(); c.moveTo(X(x), Y(y)); c.lineTo(X(nx), Y(ny)); c.stroke(); x = nx; y = ny;
      if (depth > 0 && r() < 0.35) vein(x, y, ang + (r() < 0.5 ? -0.9 : 0.9), len * 0.55, w * 0.6, depth - 1);
    }
  };
  for (const k of [-1, 1]) {
    for (let i = 0; i < 7; i++) { const a = -0.9 + r() * 1.9; vein(k * 0.6, -0.14 + (r() - 0.5) * 0.25, k > 0 ? a : Math.PI - a, 0.45 + r() * 0.45, 0.014, 2); } // 눈 바깥으로
    for (let i = 0; i < 3; i++) vein(k * 0.3, -0.3 + (r() - 0.5) * 0.1, -Math.PI / 2 + k * (0.2 + r() * 0.4), 0.35 + r() * 0.3, 0.011, 1); // 이마로
    if (open) for (let i = 0; i < 4; i++) { const a = Math.PI / 2 + k * (0.2 + r() * 0.7); vein(k * 0.3, 0.75 + r() * 0.2, k > 0 ? Math.PI - a + Math.PI : a, 0.4 + r() * 0.3, 0.012, 1); } // 입가에서 턱으로
  }
  // 입가가 볼까지 찢어졌다: 벌겋게 헌 가장자리, 검은 틈, 흘러내린 피
  if (open) for (const k of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([k * (0.24 + 0.4 * t) + (r() - 0.5) * 0.015, 0.66 - 0.32 * t + (r() - 0.5) * 0.015]); }
    const line = (col, w) => { c.strokeStyle = col; c.lineCap = 'round'; c.beginPath(); pts.forEach(([u, v], i) => (i ? c.lineTo(X(u), Y(v)) : c.moveTo(X(u), Y(v)))); c.stroke(); };
    c.lineWidth = Math.max(3, 0.075 * sx); line('rgba(96,18,14,.55)');
    c.lineWidth = Math.max(2, 0.04 * sx); line('rgba(70,8,6,.9)');
    c.lineWidth = Math.max(1, 0.016 * sx); line('rgba(4,1,1,1)');
    for (let i = 0; i < 4; i++) drip(pts[2 + i * 2][0], pts[2 + i * 2][1] + 0.02, 0.2 + r() * 0.35, 0.018 + r() * 0.012);
  }
  // 잔금
  c.strokeStyle = 'rgba(20,12,10,.35)'; c.lineWidth = 0.8;
  for (let i = 0; i < 14; i++) { let u = (r() - 0.5) * 1.8, v = -0.9 + r() * 1.6; c.beginPath(); c.moveTo(X(u), Y(v)); for (let q = 0; q < 5; q++) { u += (r() - 0.5) * 0.08; v += (r() - 0.3) * 0.06; c.lineTo(X(u), Y(v)); } c.stroke(); }
}
export function faceMap() { // 구 UV에 맞춘 얼굴(u=0.25가 정면)
  return (faceT ||= ctex(2048, 1024, (c, w, h) => {
    c.fillStyle = '#b3afa3'; c.fillRect(0, 0, w, h);
    drawFace(c, 512, 488, 300, 300, true, 7, false);
    const vg = c.createLinearGradient(0, 0, 0, h); vg.addColorStop(0, 'rgba(15,12,10,.55)'); vg.addColorStop(0.22, 'rgba(15,12,10,0)'); vg.addColorStop(0.8, 'rgba(15,12,10,0)'); vg.addColorStop(0.95, 'rgba(15,12,10,.7)');
    c.fillStyle = vg; c.fillRect(0, 0, w, h);
  }));
}
// 얼굴 요철(faceMap과 같은 자리): 이마 주름, 눈가 잔주름, 팔자 주름, 갈라진 살갗, 땀구멍
let bumpT = null;
export function faceBump() {
  return (bumpT ||= ctex(1024, 512, (c, w, h) => {
    let s = 91; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const X = (u) => 256 + u * 150, Y = (v) => 244 + v * 150;
    c.fillStyle = 'rgb(128,128,128)'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { const v = 100 + r() * 56; c.fillStyle = `rgba(${v},${v},${v},.5)`; c.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1 + r() * 1.5); }
    const wavy = (u0, v0, u1, v1, col, lw, amp = 0.012) => {
      c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(X(u0), Y(v0));
      for (let t = 0.05; t <= 1.001; t += 0.05) c.lineTo(X(u0 + (u1 - u0) * t), Y(v0 + (v1 - v0) * t + Math.sin(t * 9 + u0 * 7) * amp));
      c.stroke();
    };
    c.lineCap = 'round';
    for (let i = 0; i < 6; i++) { const v = -0.62 - i * 0.07; wavy(-0.75 + r() * 0.2, v, 0.75 - r() * 0.2, v + (r() - 0.5) * 0.03, 'rgba(40,40,40,.55)', 2.2); } // 이마
    for (const k of [-1, 1]) {
      for (let i = 0; i < 6; i++) { const a = -0.7 + i * 0.28; wavy(k * 0.66, -0.1, k * (0.66 + Math.cos(a) * 0.3), -0.1 + Math.sin(a) * 0.25, 'rgba(45,45,45,.6)', 1.6, 0.006); } // 눈가
      for (let i = 0; i < 3; i++) wavy(k * (0.24 + i * 0.03), 0.18 + i * 0.03, k * (0.36 + i * 0.05), 0.75 + i * 0.05, 'rgba(38,38,38,.6)', 2.4 - i * 0.5, 0.01); // 팔자
      for (let i = 0; i < 4; i++) wavy(k * 0.2, 0.02 + i * 0.05, k * 0.62, 0.12 + i * 0.06, 'rgba(50,50,50,.45)', 1.4, 0.008); // 눈 밑 처진 살
      for (let i = 0; i < 5; i++) wavy(k * 0.1, 1.2 + i * 0.1, k * 0.9, 1.15 + i * 0.12, 'rgba(50,50,50,.5)', 1.8, 0.015); // 목·턱 밑
      c.strokeStyle = 'rgba(10,10,10,.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(k * 0.24), Y(0.66)); c.lineTo(X(k * 0.64), Y(0.34)); c.stroke(); // 찢어진 볼
    }
    for (let i = 0; i < 70; i++) { // 말라 갈라진 살갗
      let u = (r() - 0.5) * 2.4, v = -1 + r() * 2.4; c.strokeStyle = `rgba(30,30,30,${0.3 + r() * 0.4})`; c.lineWidth = 0.8 + r(); c.beginPath(); c.moveTo(X(u), Y(v));
      for (let q = 0; q < 6; q++) { u += (r() - 0.5) * 0.07; v += (r() - 0.5) * 0.07; c.lineTo(X(u), Y(v)); } c.stroke();
    }
    for (let i = 0; i < 30; i++) { // 도드라진 핏줄
      let u = (r() < 0.5 ? -1 : 1) * (0.55 + r() * 0.5), v = -0.7 + r() * 1.2; c.strokeStyle = 'rgba(200,200,200,.45)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(X(u), Y(v));
      for (let q = 0; q < 7; q++) { u += (r() - 0.5) * 0.06; v += 0.03 + r() * 0.04; c.lineTo(X(u), Y(v)); } c.stroke();
    }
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
// 젖어서 뭉친 긴 머리카락(알파). 다발이 아래로 갈수록 가늘게 모인다
let wetT = null;
function wetHair() {
  return (wetT ||= ctex(256, 512, (c, w, h) => {
    let s = 19; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    c.clearRect(0, 0, w, h); c.lineCap = 'round';
    c.fillStyle = 'rgba(6,5,4,.97)'; c.fillRect(0, 0, w, h * 0.18);
    for (let k = 0; k < 15; k++) { // 다발
      const cx = (k + 0.5) * (w / 15) + (r() - 0.5) * 10, len = h * (0.55 + r() * 0.45), tip = cx + (r() - 0.5) * 26;
      for (let i = 0; i < 46; i++) {
        let x = cx + (r() - 0.5) * 24; const wd = 0.8 + r() * 2.4, l = len * (0.7 + r() * 0.3);
        c.strokeStyle = `rgba(${4 + r() * 12},${4 + r() * 9},${3 + r() * 7},${0.8 + r() * 0.2})`; c.lineWidth = wd; c.beginPath(); c.moveTo(x, 0);
        for (let y = 0; y < l; y += 14) { const t = y / l; x += (tip - x) * 0.06 * t + (r() - 0.5) * 2; c.lineTo(x, y); }
        c.stroke();
      }
    }
  }));
}
// 머리카락 한 다발: 위에서 넓게 시작해 아래로 갈수록 가늘게 모이며 끝이 들쭉날쭉하다(알파)
const clumpT = [];
function clumpTex(seed) {
  return (clumpT[seed] ||= ctex(64, 512, (c, w, h) => {
    let s = 31 + seed * 97; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    c.clearRect(0, 0, w, h); c.lineCap = 'round';
    const tip = w * (0.3 + r() * 0.4);
    for (let i = 0; i < 16; i++) {
      let x = 4 + r() * (w - 8); const l = h * (0.55 + r() * 0.45), wd = 1.2 + r() * 2.2;
      c.strokeStyle = `rgba(${5 + r() * 10},${4 + r() * 8},${3 + r() * 6},1)`; c.lineWidth = wd; c.beginPath(); c.moveTo(x, 0);
      for (let y = 0; y < l; y += 12) { const t = y / l; x += (tip - x) * 0.05 * t + (r() - 0.5) * 1.5; c.lineTo(x, y); }
      c.stroke();
    }
    c.fillStyle = 'rgba(6,5,4,1)'; c.fillRect(0, 0, w, h * 0.06);
  }));
}
// 더러워진 원피스: 아래로 갈수록 젖은 얼룩과 흙, 가슴께 검붉은 자국
let dressT = null;
export function dressMap() {
  return (dressT ||= ctex(512, 512, (c, w, h) => {
    let s = 23; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    c.fillStyle = '#8c877a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 90 + r() * 90; c.fillStyle = `rgba(${v},${v * 0.96},${v * 0.88},${r() * 0.12})`; c.fillRect(r() * w, r() * h, 1 + r() * 3, 2 + r() * 8); }
    // 세로 주름 그늘
    for (let i = 0; i < 26; i++) { const x = r() * w, g = c.createLinearGradient(x - 10, 0, x + 10, 0); g.addColorStop(0, 'rgba(30,28,24,0)'); g.addColorStop(0.5, `rgba(30,28,24,${0.15 + r() * 0.2})`); g.addColorStop(1, 'rgba(30,28,24,0)'); c.fillStyle = g; c.fillRect(x - 10, 0, 20, h); }
    // 아래(v=0 쪽이 밑단)로 갈수록 젖고 더럽다
    const g = c.createLinearGradient(0, h, 0, 0); g.addColorStop(0, 'rgba(22,18,14,.95)'); g.addColorStop(0.25, 'rgba(35,30,24,.6)'); g.addColorStop(0.5, 'rgba(40,34,28,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const blot = (x, y, rx, ry, col) => { const gg = c.createRadialGradient(x, y, 0, x, y, rx); gg.addColorStop(0, col); gg.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.translate(x, y); c.scale(1, ry / rx); c.translate(-x, -y); c.fillStyle = gg; c.fillRect(x - rx, y - rx, rx * 2, rx * 2); c.restore(); };
    for (let i = 0; i < 40; i++) blot(r() * w, h * (0.55 + r() * 0.45), 10 + r() * 40, 20 + r() * 60, `rgba(25,20,16,${0.3 + r() * 0.4})`);
    // 가슴께(앞면 u≈0.25)에서 흘러내린 검붉은 자국
    for (const x of [0, w]) { /* 가슴(앞면, u=0) */ blot(x, h * 0.08, 90, 60, 'rgba(26,4,3,.97)'); blot(x, h * 0.24, 70, 70, 'rgba(34,6,4,.9)'); blot(x + (x ? -50 : 50), h * 0.42, 30, 40, 'rgba(36,7,5,.7)'); for (let j = 0; j < 7; j++) { let xx = x + (r() - 0.5) * 60, yy = h * 0.22; c.strokeStyle = `rgba(45,10,8,${0.5 + r() * 0.4})`; c.lineWidth = 4 + r() * 9; c.beginPath(); c.moveTo(xx, yy); const L = h * (0.25 + r() * 0.5); while (yy < h * 0.22 + L) { xx += (r() - 0.5) * 3; yy += 8; c.lineTo(xx, yy); } c.stroke(); } }
    // 옆구리에 남은 피 묻은 손자국(손가락이 길게 끌린)
    for (const [hx, hy] of [[w * 0.3, h * 0.45], [w * 0.62, h * 0.3]]) {
      blot(hx, hy, 18, 22, 'rgba(30,5,4,.9)');
      for (let f = 0; f < 4; f++) { c.strokeStyle = 'rgba(30,5,4,.8)'; c.lineWidth = 5; c.beginPath(); c.moveTo(hx - 12 + f * 8, hy - 10); c.lineTo(hx - 16 + f * 9 + (r() - 0.5) * 4, hy + 40 + r() * 30); c.stroke(); }
    }
  }));
}
// 핏기 없는 피부: 퍼렇게 비치는 정맥, 멍, 흙과 말라붙은 피가 흘러내린 자국
let skinT = null, poolT = null;
export function skinMap() {
  return (skinT ||= ctex(256, 512, (c, w, h) => {
    let s = 41; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    c.fillStyle = '#b4b3aa'; c.fillRect(0, 0, w, h);
    const blot = (x, y, rad, col) => { const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); };
    for (let i = 0; i < 4000; i++) { const v = 120 + r() * 90; c.fillStyle = `rgba(${v},${v},${v * 0.94},${r() * 0.1})`; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    for (let i = 0; i < 14; i++) blot(r() * w, r() * h, 14 + r() * 30, `rgba(${50 + r() * 20},${30 + r() * 10},${50 + r() * 15},${0.35 + r() * 0.3})`); // 멍
    c.lineCap = 'round';
    for (let i = 0; i < 26; i++) { // 정맥: 가지를 치며 길게
      let x = r() * w, y = r() * h; c.strokeStyle = `rgba(40,50,62,${0.3 + r() * 0.35})`; c.lineWidth = 1 + r() * 2.2; c.beginPath(); c.moveTo(x, y);
      for (let j = 0; j < 12; j++) { x += (r() - 0.5) * 14; y += 6 + r() * 14; c.lineTo(x, y); } c.stroke();
    }
    for (let i = 0; i < 30; i++) blot(r() * w, h * (0.5 + r() * 0.5), 8 + r() * 26, `rgba(40,32,24,${0.3 + r() * 0.35})`); // 흙
    for (let i = 0; i < 9; i++) { // 말라붙은 피가 아래(손·발 쪽)로 흐른 자국
      let x = r() * w, y = r() * h * 0.6; const L = h * (0.2 + r() * 0.4); c.strokeStyle = `rgba(36,6,4,${0.6 + r() * 0.3})`; c.lineWidth = 2 + r() * 5; c.beginPath(); c.moveTo(x, y);
      for (let yy = 0; yy < L; yy += 8) { x += (r() - 0.5) * 3; y += 8; c.lineTo(x, y); } c.stroke();
    }
  }));
}
export function poolMap() {
  return (poolT ||= ctex(256, 256, (c, w, h) => {
    let s = 57; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    c.clearRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) { const x = w / 2 + (r() - 0.5) * w * (i < 6 ? 0.25 : 0.7), y = h / 2 + (r() - 0.5) * h * (i < 6 ? 0.25 : 0.7), rad = (i < 6 ? 40 : 6) + r() * (i < 6 ? 30 : 14);
      const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, 'rgba(14,2,1,.95)'); g.addColorStop(0.8, 'rgba(14,2,1,.9)'); g.addColorStop(1, 'rgba(14,2,1,0)'); c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  }));
}
// 마른 팔다리 한 마디: 위아래 관절은 불거지고 가운데는 깡마른, 끊김 없는 한 덩어리(-y 방향으로 len)
function limb(parent, m, len, r0, r1, seg = 14) {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, y = -t * len;
    let r = r0 + (r1 - r0) * t;
    r *= 0.82 + 0.3 * Math.exp(-((t - 0.04) ** 2) / 0.004) + 0.26 * Math.exp(-((t - 0.97) ** 2) / 0.003) + 0.08 * Math.sin(t * Math.PI) * (1 - t);
    if (i === 0 || i === 16) r *= 0.35;
    pts.push(new T.Vector2(r, y));
  }
  pts.reverse();
  return mesh(parent, new T.LatheGeometry(pts, seg), m);
}
// 머리 조각: 구의 UV(얼굴 텍스처 좌표)에 맞춰 눈두덩을 파고 코·광대를 세우고, 벌어진 입 안을 깊게 판다
export function skull(r) {
  const g = new T.SphereGeometry(r, 56, 42), P = g.attributes.position, U = g.attributes.uv;
  const G = (x, y, sx, sy) => Math.exp(-((x / sx) ** 2) - ((y / sy) ** 2));
  for (let i = 0; i < P.count; i++) {
    const u = (U.getX(i) * 1024 - 256) / 150, v = ((1 - U.getY(i)) * 512 - 244) / 150, au = Math.abs(u);
    if (au > 1.7) continue;
    let d = 0;
    d -= 0.13 * G(au - 0.42, v + 0.12, 0.24, 0.19);   // 눈구멍
    d += 0.05 * G(au - 0.4, v + 0.42, 0.3, 0.09);     // 눈썹뼈
    d += 0.2 * G(u, v - 0.1, 0.075, 0.22);            // 콧대
    d += 0.12 * G(u, v - 0.27, 0.11, 0.07);           // 코끝
    d += 0.06 * G(au - 0.56, v - 0.1, 0.14, 0.1);     // 광대
    d -= 0.08 * G(au - 0.66, v - 0.52, 0.2, 0.28);    // 꺼진 볼
    d -= 0.16 * G(u, v - 0.86, 0.24, 0.26);           // 벌어진 입 안
    d += 0.03 * G(u, v - 1.25, 0.25, 0.12);           // 턱끝
    d -= 0.05 * G(au - 1.0, v + 0.3, 0.2, 0.4);       // 관자놀이
    P.setXYZ(i, P.getX(i) * (1 + d), P.getY(i) * (1 + d), P.getZ(i) * (1 + d));
  }
  // 머리 윤곽: 뒤통수는 둥글게 나오고, 아래로 갈수록 턱이 좁아지며 턱끝이 앞으로 나온다(구가 아니라 두개골처럼)
  for (let i = 0; i < P.count; i++) {
    let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const yy = y / r;
    if (z < 0 && yy > -0.45) z *= 1.12 - 0.12 * Math.max(0, -yy);           // 뒤통수
    if (yy < -0.15) { const t = Math.min(1, (-0.15 - yy) / 0.85); x *= 1 - 0.3 * t * t; if (z < 0) z *= 1 - 0.45 * t; }  // 턱선, 목 쪽으로 깎인 아래 뒤
    if (yy > 0.55) x *= 1 - 0.08 * (yy - 0.55);                           // 정수리
    x *= 1 - 0.06 * Math.exp(-((yy - 0.15) ** 2) / 0.05) * (z > 0 ? 0 : 1); // 귀 위 관자 평평하게
    P.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}
// 정체불명의 인물. o.eyes: 고개를 든(가까이 온) 상태, o.tilt: 고개 꺾임, o.h: 키, o.arm: 팔을 앞으로 뻗는 정도
// userData.pose에 관절을 남겨 두어 걸음마다 자세를 조금씩 바꿀 수 있다(world.js)
export function figure(parent, o = {}) {
  const g = grp(parent), b = grp(g); b.rotation.x = o.lean ?? 0.13; b.rotation.z = 0.04;
  const s = o.h ? o.h / 1.85 : 1; g.scale.setScalar(s);
  const dress = M('figdress3', { color: 0xffffff, rough: 0.92, map: dressMap() });
  const skin = M('figskin4', { color: 0x62645e, rough: 0.55, tex: 'plaster', bump: 0.35, map: skinMap() }); skin.color.set(0x62645e);
  const dirty = M('figdirt2', { color: 0x2c1d19, rough: 0.35 }); // 피와 흙이 엉겨 번들거리는 손발
  const blood = M('figblood', { color: 0x1a0504, rough: 0.2 });
  const hairS = M('figwet', { color: 0xffffff, rough: 0.35, metal: 0.1, map: wetHair() }); hairS.alphaTest = 0.4; hairS.side = T.DoubleSide;
  const hairSolid = M('fighaircap', { color: 0xffffff, rough: 0.8, metal: 0.05, map: hairMap(true) }); hairSolid.alphaTest = 0.35; hairSolid.side = T.DoubleSide; // 정수리도 가닥이 보이는 젖은 머리(헬멧처럼 매끈하지 않게)
  { const pm = new T.MeshStandardMaterial({ map: poolMap(), transparent: true, depthWrite: false, roughness: 0.15, color: 0xffffff }); const pl = plane(g, pm, 0.9, 0.9, 0.02, 0.004, 0.08, -Math.PI / 2); pl.userData.noShadow = true; pl.renderOrder = 1; }
  // 다리: 찢어진 밑단 아래로 마른 정강이와 흙 묻은 맨발(발끝이 안으로)
  for (const k of [-1, 1]) {
    const lg = grp(b, k * 0.077, 0.46, 0.015); lg.rotation.z = k * 0.03; limb(lg, skin, 0.44, 0.036, 0.024);
    const f = ball(b, dirty, 0.042, k * 0.07, 0.03, 0.06, 0.85, 0.45, 1.9, 10); f.rotation.y = -k * 0.25;
  }
  // 원피스: 밑단을 찢고 주름을 낸다
  const dg = new T.LatheGeometry([[0, 0.3], [0.25, 0.3], [0.235, 0.5], [0.2, 0.75], [0.15, 1.0], [0.145, 1.12], [0.165, 1.25], [0.17, 1.36], [0.14, 1.44], [0.07, 1.49], [0, 1.5]].map(([a, c]) => new T.Vector2(a, c)), 40);
  const P = dg.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), an = Math.atan2(z, x);
    let f = 1 + (y < 1.05 ? 0.07 * Math.sin(an * 9 + Math.sin(an * 3) * 2) * (1.05 - y) : 0);
    let ny = y; if (y < 0.33) ny = y + Math.abs(Math.sin(an * 5.3) * 0.09 + Math.sin(an * 13.7) * 0.05) - 0.02;
    P.setXYZ(i, x * f, ny, z * f * 0.72);
  }
  dg.computeVertexNormals(); mesh(b, dg, dress);
  // 몸통 위: 쇄골이 드러난 목, 길고 가는 목
  const neck = grp(b, 0, 1.46, 0.0); neck.rotation.x = 0.35;
  cyl(neck, skin, 0.026, 0.036, 0.21, 0, 0.02, 0); for (const k of [-1, 1]) cyl(neck, skin, 0.007, 0.009, 0.2, k * 0.016, 0.02, 0.022, 6); // 불거진 목 힘줄
  // 팔: 어깨 높이가 서로 다르고(한쪽이 처짐), 손이 무릎 아래까지 내려온다. 손가락은 길고 구부러져 있다
  const arms = [];
  for (const k of [-1, 1]) {
    const sh = grp(b, k * 0.165, k === -1 ? 1.33 : 1.38, -0.01); sh.rotation.z = k * 0.12; sh.rotation.x = -(o.arm ?? 0) * (k === 1 ? 1 : 0.45) - 0.08;
    limb(sh, skin, 0.4, 0.036, 0.027);
    const el = grp(sh, 0, -0.39, 0); el.rotation.x = k === -1 ? 0.38 : -0.2 - (o.arm ?? 0) * 0.3; el.rotation.z = k === -1 ? -0.12 : 0; // 왼팔은 팔꿈치가 반대로 꺾여 있다
    limb(el, skin, 0.4, 0.026, 0.018);
    const hd = grp(el, 0, -0.39, 0.0); hd.rotation.x = 0.25; hd.rotation.y = k * 0.4;
    ball(hd, dirty, 0.03, 0, -0.035, 0, 0.55, 1.4, 0.4, 10);
    for (let f = 0; f < 5; f++) {
      const fg = grp(hd, (f - 2) * 0.011, -0.075, f === 0 ? 0.015 : 0); fg.rotation.z = (f - 2) * 0.09; fg.rotation.x = 0.3 + f * 0.07;
      capsule(fg, dirty, 0.006, f === 0 ? 0.06 : 0.15, 0, -0.08, 0); ball(fg, dirty, 0.0075, 0, -0.08, 0, 1, 1, 1, 6);
      const tip = grp(fg, 0, -0.16, 0); tip.rotation.x = 0.7; capsule(tip, dirty, 0.0055, 0.05, 0, -0.03, 0);
      if (f % 2) { const dr = cyl(tip, blood, 0.0035, 0.002, 0.05 + f * 0.02, 0, -0.07 - f * 0.01, 0, 5); dr.rotation.x = -0.7; } // 손끝에서 떨어지는 핏방울
    }
    arms.push(sh);
  }
  // 머리: 멀리 있을 때는 목이 꺾인 듯 앞으로 떨구고, 가까이 오면 고개를 옆으로 꺾은 채 카메라를 올려다본다
  const head = grp(neck, 0, 0.21, 0.02); head.rotation.z = (o.tilt ?? 0) + (o.eyes ? 0.42 : 0.25); head.rotation.x = o.eyes ? -0.42 : 0.6;
  const fm = new T.MeshStandardMaterial({ map: faceMap(), roughness: 0.45, color: 0xd0cfc6, emissive: 0xffffff, emissiveMap: faceMap(), emissiveIntensity: o.eyes ? 0.09 : 0.04 });
  mesh(head, skull(0.1), fm, 0, 0.1, 0).scale.set(0.8, 1.22, 0.95);
  const cap = mesh(head, new T.SphereGeometry(0.107, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.38), hairSolid, 0, 0.105, -0.008); cap.scale.set(0.86, 1.22, 1.0);
  const nape = mesh(head, new T.SphereGeometry(0.109, 20, 14, Math.PI * 0.75, Math.PI * 1.5, 0, Math.PI * 0.78), hairSolid, 0, 0.1, -0.012); nape.scale.set(0.9, 1.2, 1.02);
  // 머리카락: 정수리에서 어깨 아래까지 덮어 내리는 한 겹(몸 기준으로 곧게 늘어진다). 멀리 있을 때는 얼굴까지 덮고,
  // 고개를 들면 앞이 갈라져 얼굴이 드러난다
  g.updateMatrixWorld(true);
  const hc = b.worldToLocal(head.localToWorld(new T.Vector3(0, 0.1, 0)));
  // 안쪽 머리 덩어리(정수리~귀 아래, 빈틈으로 뒤가 비치지 않게)
  const prof = [[0.015, 0.125], [0.085, 0.095], [0.108, 0.03], [0.108, -0.05], [0.1, -0.1]].map(([r, y]) => new T.Vector2(r, y));
  const inner = mesh(b, o.eyes ? new T.LatheGeometry(prof, 24, Math.PI * 0.5, Math.PI) : new T.LatheGeometry(prof, 24), M('fighairin', { color: 0x050404, rough: 0.95, side: T.DoubleSide }), hc.x, hc.y, hc.z);
  inner.userData.noShadow = true;
  // 젖어 뭉친 머리 다발들: 머리 둘레에서 곧게 늘어지고 길이가 제각각이다
  let rs = o.eyes ? 5 : 3; const rr = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
  const N = 44;
  for (let i = 0; i < N; i++) {
    const phi = (i / N) * Math.PI * 2 + (rr() - 0.5) * 0.1, front = Math.cos(phi);
    if (o.eyes && front > 0.8) continue; // 고개를 들면 얼굴 앞이 갈라진다
    const L = (front > 0.5 ? 0.55 : 0.6) + rr() * 0.4, wd = (front > 0.5 ? 0.022 : 0.04) + rr() * 0.03 * (front > 0.5 ? 0.4 : 1);
    const mat = M('figclump' + (i % 6), { color: 0x9a9a9a, rough: 0.72, map: clumpTex(i % 6), side: T.DoubleSide }); mat.alphaTest = 0.45;
    const geo = new T.PlaneGeometry(wd, L); geo.translate(0, -L / 2, 0);
    const rad = 0.105 + rr() * 0.02;
    const m = mesh(b, geo, mat, hc.x + Math.sin(phi) * rad, hc.y + 0.02 - rr() * 0.05, hc.z + Math.cos(phi) * rad);
    m.rotation.order = 'YXZ'; m.rotation.set(-(0.08 + 0.2 * Math.abs(Math.sin(phi))) - (front > 0.5 && !o.eyes ? 0.1 : 0), phi, (rr() - 0.5) * 0.12);
    m.userData.noShadow = true;
  }
  if (o.eyes) {
    const gl = M('figglint3', { color: 0x000000, emissive: 0xf2f6ee, ei: 0.9 }); // 적외선 조명에 비친 눈
    for (const k of [-1, 1]) ball(head, gl, 0.0028, k * 0.033, 0.124, 0.092, 1, 0.8, 0.5, 8);
  }
  g.traverse((m) => { if (m.isMesh && !m.userData.noShadow) { m.castShadow = true; m.receiveShadow = true; } });
  g.userData.pose = { b, head, neck, arms, base: { hz: head.rotation.z, hy: head.rotation.y, hx: head.rotation.x, ax: arms.map((a) => a.rotation.x), bz: b.rotation.z } };
  return g;
}
// 걸음(단계)마다 자세를 조금씩 바꾼다: 같은 단계는 늘 같은 자세(캐시와 맞물림)
export function posture(g, n) {
  const P = g.userData.pose; if (!P) return;
  const h = (k) => { const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  P.head.rotation.z = P.base.hz + h(1) * 0.22; P.head.rotation.y = P.base.hy + h(2) * 0.3; P.head.rotation.x = P.base.hx + h(3) * 0.12;
  P.arms.forEach((a, i) => { a.rotation.x = P.base.ax[i] + h(4 + i) * 0.16; });
  P.b.rotation.z = P.base.bz + h(7) * 0.05;
}
// 점프 스케어용 얼굴 판: 렌즈 바로 앞에서 보이는 얼굴과 머리카락을 한 장으로 그린다(장면 조명·색보정·노이즈는 그대로 받는다)
function plateTex() {
  return plateT ||= ctex(512, 720, (c, w, h) => {
    let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const fx = 262, fy = 352, rx = 168, ry = 250, rot = -0.1;
    c.lineCap = 'round';
    // 젖은 머리 한 가닥: 위는 굵고 아래로 가늘어지며 물기에 살짝 번들거린다
    const strand = (x0, y0, len, wd, drift, a = 1, sheen = true) => {
      let x = x0, y = y0, px = x, py = y; const n = Math.ceil(len / 10);
      for (let i = 0; i < n; i++) {
        const t2 = i / n; x += drift + (r() - 0.5) * 2.2; y += 10;
        c.strokeStyle = `rgba(${4 + r() * 8},${3 + r() * 6},${3 + r() * 5},${a})`; c.lineWidth = Math.max(0.6, wd * (1 - t2 * 0.85));
        c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke();
        if (sheen && r() < 0.18) { c.strokeStyle = 'rgba(150,150,140,.18)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(px + 0.6, py); c.lineTo(x + 0.6, y); c.stroke(); }
        px = x; py = y;
      }
    };
    // 뒤로 늘어진 머리: 얼굴 둘레로 퍼지는 그림자 덩어리 + 수많은 가닥(사각형 없이)
    c.save(); c.translate(fx, fy + 20); c.scale(1, 1.38); // 가장자리 전에 어둠으로 사라지는 뒷머리(판 테두리가 보이지 않게)
    const back = c.createRadialGradient(0, -30, rx * 0.8, 0, 0, 248); back.addColorStop(0, 'rgba(6,5,4,.98)'); back.addColorStop(0.6, 'rgba(6,5,4,.8)'); back.addColorStop(1, 'rgba(6,5,4,0)');
    c.fillStyle = back; c.fillRect(-w, -h, w * 2, h * 2); c.restore();
    for (let i = 0; i < 700; i++) { const x = fx + (r() - 0.5) * rx * (2.0 + r() * 0.9), y0 = fy - ry * 0.9 + r() * 140; strand(x, y0, Math.min(h - 20 - y0, 300 + r() * 420), 1 + r() * 3, (x - fx) * 0.004, 0.9, false); }
    // 얼굴: 따로 그린 뒤 가장자리를 어둠 속으로 부드럽게 지운다(가면처럼 테두리가 보이지 않게)
    const fc = document.createElement('canvas'); fc.width = w; fc.height = h; const f = fc.getContext('2d');
    f.fillStyle = '#aaa69a'; f.fillRect(0, 0, w, h);
    drawFace(f, fx, fy - 20, rx * 0.92, ry * 0.6, true, 13);
    const sh = f.createRadialGradient(fx, fy - 10, rx * 0.35, fx, fy + 10, ry * 0.95); sh.addColorStop(0, 'rgba(8,6,6,0)'); sh.addColorStop(0.6, 'rgba(8,6,6,.25)'); sh.addColorStop(1, 'rgba(8,6,6,.95)');
    f.fillStyle = sh; f.fillRect(0, 0, w, h);
    f.globalCompositeOperation = 'destination-in';
    f.save(); f.translate(fx, fy + 10); f.scale(1, ry / rx);
    const mk2 = f.createRadialGradient(0, 0, rx * 0.6, 0, 0, rx); mk2.addColorStop(0, 'rgba(0,0,0,1)'); mk2.addColorStop(1, 'rgba(0,0,0,0)');
    f.fillStyle = mk2; f.fillRect(-rx, -rx, rx * 2, rx * 2); f.restore();
    c.save(); c.translate(fx, fy); c.rotate(rot); c.translate(-fx, -fy);
    c.drawImage(fc, 0, 0);
    // 앞머리: 정수리 가르마에서 양옆으로 갈라져 이마와 뺨을 덮고, 몇 가닥은 눈과 입을 가로지른다
    for (let i = 0; i < 230; i++) {
      const k = r() < 0.5 ? -1 : 1, x0 = fx + k * r() * 18, y0 = fy - ry * 0.98 + r() * 20;
      const spread = rx * (0.52 + r() * 0.7); let x = x0, y = y0, px = x, py = y; const wd = 1.4 + r() * 2.8;
      for (let q = 0; q < 70; q++) { // 가르마에서 머리 둥근 면을 따라 옆으로 흘렀다가 아래로 떨어진다
        const t2 = q / 70; y += 10; x += (x0 + k * spread - x) * 0.12 * (1 - t2) + (r() - 0.5) * 2;
        c.strokeStyle = `rgba(${4 + r() * 8},${3 + r() * 6},${3 + r() * 5},.97)`; c.lineWidth = Math.max(0.6, wd * (1 - t2 * 0.8));
        c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke(); px = x; py = y;
      }
    }
    for (let i = 0; i < 12; i++) strand(fx - rx * 0.62 + r() * rx * 0.3, fy - ry * 0.8 + r() * 40, 280 + r() * 300, 1 + r() * 2, 0.3 + r() * 0.4, 0.95); // 한쪽 눈만 가르는 가닥
    for (let i = 0; i < 5; i++) strand(fx + (r() - 0.3) * rx * 0.8, fy - ry * 0.7 + r() * 60, 200 + r() * 260, 0.8 + r() * 1.6, (r() - 0.5) * 0.8, 0.9);
    c.restore();
  });
}
export const faceImage = () => plateTex().image;
// 렌즈에 '쾅' 하고 붙는 손: 유리에 눌린 손바닥·손가락 끝만 적외선에 하얗게 뜨고, 나머지는 회색으로 가라앉는다.
// 비정상적으로 긴 손가락, 손끝과 손금에 엉긴 검붉은 피. 초점이 맞지 않게 미리 흐려 둔다
let handC = null, smearC = null;
export function handImage() {
  if (handC) return handC;
  const w = 560, h = 760, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  let s = 77; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // 손가락: [시작 x, 시작 y, 각도, 길이, 굵기]
  const F = [[188, 330, -0.42, 300, 46], [238, 300, -0.13, 380, 50], [292, 296, 0.04, 400, 50], [344, 310, 0.2, 360, 46], [400, 450, 0.95, 230, 54]];
  const tipOf = ([fx, fy, an, L]) => [fx + Math.sin(an) * L, fy - Math.cos(an) * L];
  const sil = (g, grow = 0) => {
    g.beginPath(); // 손바닥: 손가락 뿌리 쪽이 넓고 손목 쪽으로 좁아진다
    g.moveTo(160 - grow, 340); g.bezierCurveTo(150 - grow, 470, 170 - grow, 610, 230, 700 + grow); g.lineTo(350, 700 + grow);
    g.bezierCurveTo(420 + grow, 610, 430 + grow, 470, 380 + grow, 320); g.bezierCurveTo(330, 280, 220, 280, 160 - grow, 340); g.fill();
    g.lineCap = 'round';
    for (const f of F) { // 마디마다 불거졌다 가늘어지는 손가락
      const [fx, fy, an, L, wd] = f, n = 24;
      for (let i = 0; i < n; i++) {
        const t = i / n, t2 = (i + 1) / n, kn = 1 + 0.12 * (Math.exp(-((t - 0.38) ** 2) / 0.002) + Math.exp(-((t - 0.68) ** 2) / 0.002));
        g.lineWidth = (wd * (1 - t * 0.32) * kn) + grow * 2;
        g.beginPath(); g.moveTo(fx + Math.sin(an + t * 0.05) * L * t, fy - Math.cos(an) * L * t); g.lineTo(fx + Math.sin(an + t2 * 0.05) * L * t2, fy - Math.cos(an) * L * t2); g.stroke();
      }
    }
  };
  x.fillStyle = x.strokeStyle = 'rgba(90,95,88,.55)'; sil(x, 14);                       // 유리에서 떨어진 손 가장자리의 뿌연 그림자
  x.fillStyle = x.strokeStyle = '#8c9187'; sil(x);
  x.globalCompositeOperation = 'source-atop';
  const pad = (px, py, rx, ry, a) => { x.save(); x.translate(px, py); x.scale(1, ry / rx); const g = x.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(236,238,228,${a})`); g.addColorStop(0.6, `rgba(225,228,216,${a * 0.7})`); g.addColorStop(1, 'rgba(225,228,216,0)'); x.fillStyle = g; x.fillRect(-rx, -rx, rx * 2, rx * 2); x.restore(); };
  pad(290, 600, 120, 90, 0.95); pad(200, 470, 60, 80, 0.7); pad(390, 470, 55, 90, 0.75); pad(290, 380, 120, 50, 0.8); // 손바닥 두덩
  for (const f of F) { const [tx, ty] = tipOf(f); pad(tx, ty + 22, 30, 44, 1); const [fx, fy, an, L] = f; for (const t of [0.52, 0.8]) pad(fx + Math.sin(an) * L * t, fy - Math.cos(an) * L * t, 22, 26, 0.55); }
  x.strokeStyle = 'rgba(50,48,44,.6)'; x.lineCap = 'round'; // 손금·마디 주름
  for (const [a1, b1, c1, d1, e1, f1] of [[170, 420, 290, 470, 390, 400], [175, 480, 270, 540, 350, 520], [300, 690, 260, 560, 250, 400]]) { x.lineWidth = 3 + r() * 2; x.beginPath(); x.moveTo(a1, b1); x.quadraticCurveTo(c1, d1, e1, f1); x.stroke(); }
  for (const [fx, fy, an, L] of F) for (const t of [0.38, 0.68]) { const cx = fx + Math.sin(an) * L * t, cy = fy - Math.cos(an) * L * t; x.lineWidth = 2.5; for (let k = -1; k <= 1; k++) { x.beginPath(); x.moveTo(cx - 15, cy + k * 5); x.lineTo(cx + 15, cy + k * 5 - 2); x.stroke(); } }
  // 피: 손끝에서 아래로 끌린 자국, 손바닥에 엉긴 덩어리(채도 낮은 검붉은 색)
  const bc = () => `rgba(${34 + r() * 10},${14 + r() * 5},${11 + r() * 4},`;
  for (const f of F) {
    const [tx, ty] = tipOf(f); let px = tx + (r() - 0.5) * 8, py = ty + 10; const L = 60 + r() * 160;
    x.strokeStyle = bc() + '.9)'; x.lineWidth = 16 + r() * 10; x.beginPath(); x.moveTo(px, py);
    for (let yy = 0; yy < L; yy += 10) { px += (r() - 0.5) * 4; py += 10; x.lineTo(px, py); } x.stroke();
  }
  for (let i = 0; i < 9; i++) { const px = 200 + r() * 180, py = 420 + r() * 230, rad = 18 + r() * 40; x.save(); x.translate(px, py); x.rotate(r() * 3); x.scale(1, 0.4 + r() * 0.8); const g = x.createRadialGradient(0, 0, 0, 0, 0, rad); g.addColorStop(0, bc() + '.85)'); g.addColorStop(0.5, bc() + '.6)'); g.addColorStop(1, bc() + '0)'); x.fillStyle = g; x.fillRect(-rad, -rad, rad * 2, rad * 2); x.restore(); }
  for (let i = 0; i < 7; i++) { let px = 210 + r() * 160, py = 480 + r() * 120; x.strokeStyle = bc() + '.8)'; x.lineWidth = 4 + r() * 7; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 16; k++) { px += (r() - 0.5) * 3; py += 9; x.lineTo(px, py); } x.stroke(); }
  // 초점 밖: 한 번만 흐리게 구워 둔다
  const out = document.createElement('canvas'); out.width = w; out.height = h; const o = out.getContext('2d');
  o.filter = 'blur(5px)'; o.drawImage(c, 0, 0); o.filter = 'none';
  return (handC = out);
}
// 손이 미끄러져 내려가며 남긴 피 얼룩(렌즈에 한동안 남는다)
export function smearImage() {
  if (smearC) return smearC;
  const c = document.createElement('canvas'); c.width = 520; c.height = 900; const x = c.getContext('2d');
  let s = 91; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  x.filter = 'blur(4px)'; x.lineCap = 'round';
  for (const [u, wd] of [[-0.42, 34], [-0.17, 40], [0.08, 40], [0.32, 36]]) {
    let px = 260 + u * 300, py = 80 + r() * 40; const end = 560 + r() * 280;
    while (py < end) { const t = py / end; x.strokeStyle = `rgba(40,18,14,${0.7 * (1 - t * 0.6)})`; x.lineWidth = wd * (1 - t * 0.5); x.beginPath(); x.moveTo(px, py); px += (r() - 0.5) * 5; py += 12; x.lineTo(px, py); x.stroke(); }
  }
  const g = x.createRadialGradient(260, 380, 20, 260, 380, 190); g.addColorStop(0, 'rgba(40,18,14,.45)'); g.addColorStop(1, 'rgba(40,18,14,0)'); x.fillStyle = g; x.fillRect(0, 0, 520, 900);
  x.filter = 'none';
  for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(36,16,12,${0.45 + r() * 0.4})`; x.beginPath(); x.arc(r() * 520, 200 + r() * 650, 2 + r() * 7, 0, 7); x.fill(); }
  return (smearC = c);
}
export function facePlate(parent) {
  const t = plateTex();
  const m = new T.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.04, roughness: 0.7, depthWrite: false });
  const p = plane(parent, m, 0.4, 0.5625, 0, 0, 0); p.userData.noShadow = true; p.visible = false; p.renderOrder = 10;
  return p;
}

// 앉아 있는 사람(뒷모습): 감시실의 '당신'
export function seated(parent, x, z, ry = 0, o = {}) {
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
  const hair = M('hair', { color: 0x111010, rough: 0.9 });
  if (o.turn) { // 몸은 그대로 앉은 채 목만 뒤로 돌아가, 새까만 눈으로 카메라를 올려다본다
    const h = grp(g, 0, 1.36, 0.01); h.rotation.set(-0.35, Math.PI, 0.32);
    const fm = new T.MeshStandardMaterial({ map: faceMap(), roughness: 0.5, color: 0xb8b2a6, emissive: 0xffffff, emissiveMap: faceMap(), emissiveIntensity: 0.6 }); // 어둠 속에서 얼굴만 하얗게 뜬다
    mesh(h, skull(0.1), fm, 0, 0, 0).scale.set(0.92, 1.15, 1);
    const cap = mesh(h, new T.SphereGeometry(0.106, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.36), hair, 0, 0.03, -0.01); cap.scale.set(0.96, 1.1, 1);
    const nape = mesh(h, new T.SphereGeometry(0.108, 20, 14, Math.PI * 0.8, Math.PI * 1.4, 0, Math.PI * 0.7), hair, 0, 0.02, -0.01); nape.scale.set(0.96, 1.1, 1);
    for (const k of [-1, 1]) cyl(g, skin, 0.008, 0.01, 0.1, k * 0.025, 1.2, -0.03, 6); // 비틀린 목 힘줄
  } else {
    ball(g, skin, 0.1, 0, 1.36, 0.01, 0.92, 1.15, 1);
    ball(g, hair, 0.106, 0, 1.39, -0.01, 0.96, 1.1, 1);
  }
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
export function balloon(R, parent, x, y, z, k = 1) {
  const g = grp(parent, x, y, z), m = M('balloon', { color: 0x9a1a16, rough: 0.25 });
  g.scale.setScalar(k);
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

