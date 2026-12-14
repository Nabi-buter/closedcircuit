// 3D 장면을 굽는 렌더러. 방마다 장면을 한 번 만들고, 이상 현상에 따라 보이기/위치만 바꿔 다시 찍는다.
import { T, Rig, facePlate } from './kit.js';
import { figure, posture, stride } from './ghost.js';

export const W = 640, H = 360;
// 나이트메어: 카메라 방향(방 id → [좌우, 위아래] 라디안). 기본 방향에서 돌린 만큼
export const pans = new Map();
export const PAN = { yaw: 0.72, up: 0.14, down: 0.32 };
// 나이트메어 전용 물체(nm)는 나이트메어에서만 보인다(일반 밤 화면은 그대로)
export const mode = { nm: false };
export const panKey = (id) => { const p = pans.get(id); return p && (p[0] || p[1]) ? `|p${p[0].toFixed(3)},${p[1].toFixed(3)}` : ''; };
let renderer = null, env = null;
const built = new Map();

function init() {
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.outputColorSpace = T.SRGBColorSpace;
  const pm = new T.PMREMGenerator(renderer);
  env = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; pm.dispose();
}

function build(room) {
  const scene = new T.Scene(); scene.background = new T.Color(0x000000); scene.environment = env;
  const R = new Rig(scene), root = new T.Group(); scene.add(root);
  if (room.fog) scene.fog = new T.FogExp2(0x030403, room.fog);
  room.build(root, R);
  const objs = new Map(), extras = new Map();
  for (const o of room.objects) {
    const a = o.make(root, R, false), b = o.alt ? o.make(root, R, true) : null;
    if (b) b.visible = false;
    objs.set(o.id, [a, b, !!o.nm]);
  }
  for (const e of room.extras) { const g = e.make(root, R); g.visible = false; extras.set(e.id, g); }
  // 잠깐 비치는 그것(이상 현상과 별개)
  const ghost = figure(root, { eyes: true, tilt: 0.2 }); ghost.visible = false;
  const self = room.self ? room.self(root) : null; if (self) self.visible = false; // 고개가 돌아간 '당신'
  const figs = room.figures.map((f) => [figure(root, { tilt: f.tilt, h: f.h }), figure(root, { tilt: f.tilt, h: f.h, eyes: true, arm: f.arm })]);
  figs.flat().forEach((g) => (g.visible = false));
  // 점프 스케어 때만 켜는 렌즈 옆 보조광(적외선 조명처럼): 얼굴이 어둠에 묻히지 않게
  const scareLight = new T.PointLight(0xdde6da, 0, 2.5, 2); scene.add(scareLight);
  const plate = facePlate(scene);
  root.traverse((m) => { if (m.isMesh && !m.userData.noShadow) { m.castShadow = true; m.receiveShadow = true; } });
  const v = room.view, cam = new T.PerspectiveCamera(v.fov ?? 60, W / H, 0.05, 90);
  cam.position.set(...v.pos); cam.lookAt(new T.Vector3(...v.look));
  const q0 = cam.quaternion.clone();
  return { q0, scene, R, objs, extras, figs, ghost, self, cam, scareLight, plate };
}

// 굽기: 장면을 찍어 2D 캔버스(c)에 옮긴다
export function renderRoom(room, an, dark, c, glimpse = false) {
  if (!renderer) init();
  let b = built.get(room.id);
  if (!b) { b = build(room); built.set(room.id, b); }
  { // 카메라 방향: 기본 방향에서 좌우(세계 수직축)·위아래(카메라 가로축)로 돌린다
    const p = pans.get(room.id) || [0, 0];
    b.cam.quaternion.copy(b.q0);
    if (p[0] || p[1]) { b.cam.rotateOnWorldAxis(new T.Vector3(0, 1, 0), p[0]); b.cam.rotateX(p[1]); }
    b.cam.updateMatrixWorld();
  }
  for (const [id, [a, alt, nm]] of b.objs) {
    const miss = !!(an && an.kind === 'missing' && an.target === id), mv = !!(an && an.kind === 'moved' && an.target === id);
    a.visible = !miss && !(mv && alt) && (!nm || mode.nm); if (alt) alt.visible = mv;
  }
  // 색 변화(나이트메어): 물체의 재질을 같은 밝기의 다른 색으로 바꿔 찍는다
  for (const o of room.objects) if (o.tint) { const [a, alt] = b.objs.get(o.id); const on = !!(an && an.kind === 'color' && an.target === o.id); tint(a, on ? o.tint : 0); if (alt) tint(alt, on ? o.tint : 0); }
  // 크기 변화(나이트메어): 물체의 바닥 가운데를 중심으로 키우거나 줄인다
  for (const [id, [a, alt]] of b.objs) {
    const k = an && an.kind === 'size' && an.target === id ? an.k : 1;
    for (const g of [a, alt]) if (g) resize(g, k);
  }
  // 흔적(나이트메어): 그것이 지나간 길을 따라 난 발자국
  b.traces ||= (room.trails || room.figures).map((f) => footprints(b, room, f));
  b.traces.forEach((g, i) => (g.visible = !!(an && an.kind === 'trace' && an.target === i)));
  for (const [id, g] of b.extras) g.visible = !!(an && an.kind === 'extra' && an.target === id);
  b.figs.flat().forEach((g) => (g.visible = false));
  b.scareLight.intensity = 0; b.plate.visible = false; b.faceDim = 1;
  if (an && an.kind === 'scare') placeScare(room, b, an);
  else if (an && an.kind === 'figure' && b.figs[an.target]) {
    const f = room.figures[an.target], p = Math.round((an.p || 0) * 20) / 20, k = p * p;
    const g = b.figs[an.target][p > 0.45 ? 1 : 0];
    const x = f.from[0] + (f.to[0] - f.from[0]) * k, z = f.from[1] + (f.to[1] - f.from[1]) * k;
    g.position.set(x, room.ground ? room.ground(x, z) : 0, z);
    g.rotation.y = Math.atan2(b.cam.position.x - x, b.cam.position.z - z) + (f.turn ?? 0) * (1 - k);
    posture(g, Math.round(p * 20) + an.target * 7);
    g.visible = true;
  }
  if (!(an && an.kind === 'scare' && an.mode === 'face')) b.ghost.visible = false;
  if (b.self) b.self.visible = false;
  // 감시실 침입(나이트메어): 문이 조금씩 열리고, 그 틈으로 그것이 들어온다
  if (room.id === 'security') {
    const ip = an && an.kind === 'intrude' ? Math.round(an.p * 30) / 30 : 0, d = b.objs.get('door');
    const E = (a, c, x) => { const t = Math.min(1, Math.max(0, (x - a) / (c - a))); return t * t * (3 - 2 * t); };
    // 문: 먼저 한 뼘 열린 채 멈췄다가(틈으로 들여다본다), 들어올 때 천천히 반쯤 밀려 열린다
    if (d) d[0].traverse((o) => { if (o.userData.hinge) o.rotation.y = -(0.2 * E(0.05, 0.22, ip) + 0.55 * E(0.5, 0.68, ip)); });
    if (ip > 0.24) {
      const g = b.ghost, P = g.userData.pose;
      // 길: 문 밖 어둠(틈으로 반쯤 보인다) → 문턱 → 방 안 → 의자 뒤
      const path = [[2.75, -1.66], [2.5, -1.62], [1.9, -1.78], [0.42, -2.42]];
      const seg = ip < 0.5 ? [0, E(0.24, 0.44, ip)] : ip < 0.7 ? [1, E(0.5, 0.7, ip)] : [2, E(0.7, 0.94, ip)];
      const [ax, az] = path[seg[0]], [bx, bz] = path[seg[0] + 1], x = ax + (bx - ax) * seg[1], z = az + (bz - az) * seg[1];
      g.position.set(x, 0, z);
      const toCam = Math.atan2(b.cam.position.x - x, b.cam.position.z - z), walkDir = Math.atan2(bx - ax, bz - az);
      // 들여다볼 때는 몸을 비스듬히 하고 고개를 꺾는다 / 걸을 때는 가는 쪽을 보고 / 다 오면 천천히 카메라 쪽으로 돈다
      const walking = ip >= 0.5 && ip < 0.94;
      g.rotation.y = ip < 0.5 ? toCam - 0.9 : walking ? walkDir : walkDir + (toCam - walkDir) * E(0.94, 1, ip);
      if (P) { const t0 = P.tilt; P.tilt = ip < 0.5 ? 0.6 : ip < 0.94 ? 0.32 : 0.32 - 0.5 * E(0.94, 1, ip); posture(g, 3); P.tilt = t0; }
      if (walking) { let dist = 0; for (let i = 1; i < seg[0]; i++) dist += Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]); dist += Math.hypot(x - ax, z - az); stride(g, dist * 11.4, 1); g.position.y = -Math.abs(Math.sin(dist * 11.4)) * 0.025; }
      if (g.userData.pool) g.userData.pool.visible = false; // 방금 걸어 들어왔으니 발밑 피 웅덩이는 없다
      g.visible = true;
    }
  }
  if (glimpse === 'self' && b.self) { b.self.visible = true; const y = b.objs.get('you'); if (y) y[0].visible = false; }
  else if (glimpse && room.glimpse && !(an && an.kind === 'intrude')) { // 침입 중인 감시실은 그 모습이 이미 그것이다 // 지정된 자리에 서서 카메라를 올려다본다('near'면 카메라 바로 앞에)
    let [x, z] = room.glimpse; const g = b.ghost; if (g.userData.pool) g.userData.pool.visible = true;
    if (glimpse === 'near') {
      const f = new T.Vector3(); b.cam.getWorldDirection(f); f.y = 0; f.normalize();
      if (b.nearD == null) { // 머리가 화면 가운데 조금 아래에 오는 거리(카메라마다 높이·각도가 달라서 직접 찾는다)
        let best = 2.5, err = 9; const v = new T.Vector3(); b.cam.updateMatrixWorld();
        for (let d = 1.2; d < 7; d += 0.05) { v.set(b.cam.position.x + f.x * d, 1.72, b.cam.position.z + f.z * d).project(b.cam); const e = Math.abs(v.y + 0.4); if (e < err) { err = e; best = d; } }
        b.nearD = best;
      }
      const d = b.nearD;
      x = b.cam.position.x + f.x * d; z = b.cam.position.z + f.z * d;
    }
    g.position.set(x, room.ground ? room.ground(x, z) : 0, z);
    g.rotation.y = Math.atan2(b.cam.position.x - x, b.cam.position.z - z);
    posture(g, 3); g.visible = true;
  }
  b.R.set(!dark);
  if (b.faceDim < 1) { for (const [l] of b.R.L) l.intensity *= b.faceDim; for (const [m] of b.R.E) m.emissiveIntensity *= b.faceDim; }
  b.scene.environmentIntensity = (room.env ?? 0.12) * (dark ? 0.12 : 1) * b.faceDim;
  renderer.toneMappingExposure = room.exposure ?? 1;
  renderer.render(b.scene, b.cam);
  c.drawImage(renderer.domElement, 0, 0, W, H);
}

// 인물이 지금 카메라 방향의 화면 안에 있는가(나이트메어에서 '지켜보는' 판정)
export function inView(room, an) {
  const b = built.get(room.id), f = room.figures[an.target]; if (!b || !f) return true;
  const p = pans.get(room.id) || [0, 0], k = (an.p || 0) ** 2;
  const x = f.from[0] + (f.to[0] - f.from[0]) * k, z = f.from[1] + (f.to[1] - f.from[1]) * k, y = (room.ground ? room.ground(x, z) : 0) + 1.2;
  b.cam.quaternion.copy(b.q0); if (p[0] || p[1]) { b.cam.rotateOnWorldAxis(new T.Vector3(0, 1, 0), p[0]); b.cam.rotateX(p[1]); }
  b.cam.updateMatrixWorld(); const v = new T.Vector3(x, y, z).project(b.cam);
  return v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 1.05;
}
function resize(g, k) {
  const u = g.userData;
  if (!u.s0) { if (k === 1) return; u.s0 = g.scale.clone(); u.p0 = g.position.clone(); const bb = new T.Box3().setFromObject(g); if (bb.isEmpty()) return; u.piv = new T.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2); if (g.parent) g.parent.worldToLocal(u.piv); }
  g.scale.copy(u.s0).multiplyScalar(k);
  g.position.copy(u.piv).addScaledVector(u.p0.clone().sub(u.piv), k);
}
let printT = null;
function printTex() { // 맨발 자국 하나(검붉게 젖은)
  return (printT ||= (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = 'rgba(26,3,2,1)'; x.beginPath(); x.ellipse(32, 78, 15, 30, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(30, 116, 12, 11, 0, 0, 7); x.fill();
    [[16, 40, 6], [26, 34, 6], [36, 33, 5.5], [45, 37, 5], [52, 44, 4.5]].forEach(([px, py, r]) => { x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); });
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(40, 86, 5, 14, 0, 0, 7); x.fill();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })());
}
function footprints(b, room, f) {
  const g = new T.Group(); b.scene.add(g); g.visible = false;
  const m = new T.MeshStandardMaterial({ map: printTex(), transparent: true, roughness: 0.25, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  const [x0, z0] = f.from, [x1, z1] = f.to, L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(4, Math.floor((L - 0.6) / 0.5)), ang = Math.atan2(x1 - x0, z1 - z0);
  const sx = Math.cos(ang), sz = -Math.sin(ang); // 진행 방향의 옆
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n * (L - 0.6) / L, side = i % 2 ? 1 : -1;
    const x = x0 + (x1 - x0) * t + sx * side * 0.13, z = z0 + (z1 - z0) * t + sz * side * 0.13, y = (room.ground ? room.ground(x, z) : 0) + 0.006;
    const p = new T.Mesh(new T.PlaneGeometry(0.17, 0.34), m); p.rotation.set(-Math.PI / 2, 0, ang + Math.PI + (Math.random() - 0.5) * 0.25); p.position.set(x, y, z);
    p.material = m; g.add(p);
  }
  return g;
}
const _h = {}, _t = {};
function tint(g, col) {
  // 물건 전체가 어두우면(검은 휴지통 등) 어두운 부분도 색을 바꾼다. 밝은 부분이 있을 때만 바퀴·틈 같은 어두운 곳을 그대로 둔다
  let maxL = 0;
  if (col) g.traverse((m) => { if (m.isMesh && !Array.isArray(m.material) && m.material.color) { (m.userData.m0 || m.material).color.getHSL(_h); maxL = Math.max(maxL, _h.l); } });
  const darkCut = maxL > 0.15 ? 0.05 : -1;
  g.traverse((m) => {
    if (!m.isMesh || Array.isArray(m.material)) return;
    const u = m.userData;
    if (!u.m0) { if (!col) return; u.m0 = m.material; }
    if (!col) { m.material = u.m0; return; }
    const m0 = u.m0;
    if (m0.emissive && m0.emissiveIntensity > 0 && m0.emissive.getHex() !== 0) return; // 빛나는 부분(전등·화면)은 그대로
    if (!u.mt || u.mtc !== col) {
      u.mt = m0.clone(); u.mtc = col;
      const t = new T.Color(col); t.getHSL(_t); m0.color.getHSL(_h);
      // 아주 어두운 부분(바퀴·틈)은 그대로 두고, 나머지는 밝기를 거의 유지한 채 색만 바꾼다
      if (_h.l > darkCut) u.mt.color.setHSL(_t.h, Math.max(0.6, _t.s * 0.9), Math.min(0.6, Math.max(_h.l * 0.85, 0.22)));
    }
    m.material = u.mt;
  });
}
const FACE_UP = 0.035, FACE_FWD = 0.07, FACE_D = 0.23;
// 달려드는 세 장면: 거리, 화면 위아래·좌우 자리, 고개 숙임(tilt)·꺾임(roll), 조명, 방 밝기(가까운 얼굴에 노출이 맞춰져 둘레가 어두워진다)
const SCARE = [
  { d: 0.62, up: -0.07, side: 0.06, tilt: 0.1, roll: 0.12, light: 0.35, dim: 0.6 },
  { d: 0.36, up: -0.035, side: -0.035, tilt: -0.12, roll: -0.18, light: 0.4, dim: 0.42 },
  { d: 0.2, up: -0.012, side: 0.018, tilt: -0.3, roll: 0.46, light: 0.42, dim: 0.28 },
]; // 튀어나오는 얼굴: 머리 뼈에서 얼굴 가운데까지, 렌즈에서 얼굴까지
// 게임 오버 연출: 'behind'는 정해진 자리(감시실이면 의자 바로 뒤), 'face'는 렌즈 바로 앞
function placeScare(room, b, an) {
  if (an.mode === 'none') return; // 인물 없이(조명만 바꿀 때)
  const g = b.figs[0][1], cam = b.cam.position;
  if (an.mode === 'face') {
    const fwd = new T.Vector3(); b.cam.getWorldDirection(fwd);
    const up = new T.Vector3(0, 1, 0).applyQuaternion(b.cam.quaternion);
    b.scareLight.position.copy(cam).addScaledVector(up, -0.12); b.scareLight.intensity = 0.7;
    const gh = b.ghost;
    if (!gh.userData.pose) { // 모델을 못 불러왔으면 그림 얼굴 판
      b.plate.position.copy(cam).addScaledVector(fwd, 0.42).addScaledVector(up, -0.035);
      b.plate.quaternion.copy(b.cam.quaternion); b.plate.rotateZ(-0.09); b.plate.visible = true; return;
    }
    // 3D 모델이 렌즈로 달려든다(세 장면): 조금 떨어져 고개를 숙인 채 → 고개를 들며 다가오고 → 고개를 옆으로 꺾고 렌즈에 얼굴을 바짝 댄다
    const st = Math.max(0, Math.min(2, an.st ?? 2)), S = SCARE[st];
    const right = new T.Vector3(1, 0, 0).applyQuaternion(b.cam.quaternion);
    gh.position.set(0, 0, 0); gh.rotation.set(0, Math.atan2(-fwd.x, -fwd.z), 0); gh.quaternion.normalize();
    const t0 = gh.userData.pose.tilt; gh.userData.pose.tilt = S.tilt; posture(gh, 4); gh.userData.pose.tilt = t0;
    const P = gh.userData.pose, hp = new T.Vector3(), hq = new T.Quaternion();
    P.B('head').getWorldPosition(hp); P.B('head').getWorldQuaternion(hq);
    const face = hp.clone().add(new T.Vector3(0, FACE_UP, FACE_FWD).applyQuaternion(hq));
    const target = cam.clone().addScaledVector(fwd, S.d).addScaledVector(up, S.up).addScaledVector(right, S.side);
    gh.position.copy(target.clone().sub(face));
    // 고개(몸 전체)를 렌즈 축 둘레로 꺾는다: 얼굴 자리는 그대로
    const qr = new T.Quaternion().setFromAxisAngle(fwd, S.roll);
    gh.position.sub(target).applyQuaternion(qr).add(target); gh.quaternion.premultiply(qr);
    gh.visible = true;
    // 렌즈 옆 적외선 조명: 가까운 얼굴만 하얗게 뜨고 둘레는 금방 어두워진다
    b.scareLight.position.copy(cam).addScaledVector(up, -0.07).addScaledVector(right, 0.05);
    b.scareLight.intensity = S.light; b.scareLight.distance = 1.6; b.faceDim = S.dim;
    return;
  } else {
    const [x, z] = room.behind || room.figures[0].to;
    g.position.set(x, room.ground ? room.ground(x, z) : 0, z);
    g.rotation.y = Math.atan2(cam.x - x, cam.z - z) + 0.15;
  }
  g.visible = true;
}

// 그것의 얼굴을 정면 가까이서 찍은 그림(꺼진 모니터에 비치는 얼굴): 모델이 없으면 null
let portrait = null;
export function ghostPortrait() {
  if (portrait !== null) return portrait;
  if (!renderer) init();
  const sc = new T.Scene(); sc.background = new T.Color(0x000000);
  const g = figure(sc, { eyes: true, tilt: -0.15 }); if (!g.userData.pose) return null;
  posture(g, 4);
  const P = g.userData.pose, hp = new T.Vector3(), hq = new T.Quaternion(); P.B('head').getWorldPosition(hp); P.B('head').getWorldQuaternion(hq);
  const face = hp.clone().add(new T.Vector3(0, FACE_UP + 0.01, FACE_FWD).applyQuaternion(hq));
  const cam = new T.PerspectiveCamera(30, W / H, 0.02, 10); cam.position.set(face.x, face.y + 0.05, face.z + 0.5); cam.lookAt(face);
  const L = new T.PointLight(0xffffff, 1.6, 3, 2); L.position.set(face.x + 0.15, face.y + 0.25, face.z + 0.45); sc.add(L);
  const exp = renderer.toneMappingExposure; renderer.toneMappingExposure = 1; renderer.render(sc, cam); renderer.toneMappingExposure = exp;
  const c = document.createElement('canvas'); c.width = 512; c.height = 720; const cw = H * 512 / 720;   // 그림 얼굴 판과 같은 비율
  c.getContext('2d').drawImage(renderer.domElement, (W - cw) / 2, 0, cw, H, 0, 0, 512, 720);
  return (portrait = c);
}
// 렌즈에 '쾅' 하고 붙는 손(3D 모델의 오른손 손바닥): 렌즈 쪽 적외선 조명에 하얗게 뜨고, 초점이 안 맞아 뿌옇다.
// 손끝에서 아래로 끌린 피, 손바닥에 엉긴 피. 한 번만 만들어 두고, 모델이 없으면 null(그림 손을 쓴다)
let handC; const SIDE = 1;
export function ghostHand() {
  if (handC !== undefined) return handC;
  handC = null;
  const Wd = 560, Hd = 760;
  const sc = new T.Scene();
  const g = figure(sc, { eyes: true }); if (!g.userData.pose) return null;
  g.traverse((x) => { if (x.isMesh && x.name !== 'body') x.visible = false; });
  const hb = g.userData.pose.B('hand.R'); g.updateMatrixWorld(true);
  const hp = new T.Vector3(), hq = new T.Quaternion(); hb.getWorldPosition(hp); hb.getWorldQuaternion(hq);
  const c = hp.clone().add(new T.Vector3(0, 0.07, 0).applyQuaternion(hq));   // 손바닥 가운데
  const cam = new T.PerspectiveCamera(46, Wd / Hd, 0.01, 0.37); // 뒤쪽(반대 손·허벅지)은 잘라 낸다
  cam.position.copy(c).add(new T.Vector3(SIDE, 0, 0).applyQuaternion(hq).multiplyScalar(0.3));   // 손바닥 쪽
  cam.up.copy(new T.Vector3(0, 1, 0).applyQuaternion(hq)); cam.lookAt(c);           // 손가락이 위로
  const L = new T.PointLight(0xffffff, 0.42, 2, 2); L.position.copy(cam.position); sc.add(L);
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(Wd, Hd, false); r.setClearColor(0x000000, 0); r.toneMapping = T.ACESFilmicToneMapping; r.outputColorSpace = T.SRGBColorSpace;
  r.render(sc, cam);
  const raw = document.createElement('canvas'); raw.width = Wd; raw.height = Hd; const q = raw.getContext('2d');
  q.filter = 'grayscale(1) contrast(1.25) brightness(1.15)'; q.drawImage(r.domElement, 0, 0); q.filter = 'none';
  r.dispose(); r.forceContextLoss?.();
  // 손끝 찾기: 열마다 가장 위의 불투명 칸, 그중 깊게 솟은 곳
  const a = q.getImageData(0, 0, Wd, Hd).data, top = new Array(Wd).fill(Hd);
  for (let x = 0; x < Wd; x++) for (let y = 0; y < Hd; y++) if (a[(y * Wd + x) * 4 + 3] > 128) { top[x] = y; break; }
  const tips = [];
  for (let x = 12; x < Wd - 12; x++) { const y = top[x]; if (y >= Hd * 0.8 || y < 6) continue; let ok = true; for (let k = -24; k <= 24; k++) if (top[x + k] !== undefined && top[x + k] < y) { ok = false; break; } if (ok && !tips.some((t) => Math.abs(t[0] - x) < 30)) tips.push([x, y]); }
  let s = 31; const rn = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  q.globalCompositeOperation = 'source-atop';
  // 유리에 눌린 손바닥·손끝은 더 하얗게 뜬다
  const pad = (px, py, rx, ry, al) => { q.save(); q.translate(px, py); q.scale(1, ry / rx); const gr = q.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, `rgba(240,242,232,${al})`); gr.addColorStop(1, 'rgba(240,242,232,0)'); q.fillStyle = gr; q.fillRect(-rx, -rx, rx * 2, rx * 2); q.restore(); };
  pad(Wd * 0.5, Hd * 0.62, 150, 110, 0.45); for (const [tx, ty] of tips) pad(tx, ty + 22, 26, 36, 0.6);
  // 죽은 살: 푸르스름한 시반 얼룩과 손끝으로 갈수록 검게 썩어 들어간 손가락
  for (let i = 0; i < 14; i++) { const px = rn() * Wd, py = Hd * (0.3 + rn() * 0.65), rad = 20 + rn() * 50; q.save(); q.translate(px, py); q.scale(1, 0.5 + rn() * 0.8); const gr = q.createRadialGradient(0, 0, 0, 0, 0, rad); gr.addColorStop(0, 'rgba(70,74,92,.28)'); gr.addColorStop(1, 'rgba(70,74,92,0)'); q.fillStyle = gr; q.fillRect(-rad, -rad, rad * 2, rad * 2); q.restore(); }
  for (const [tx, ty] of tips) { const gr = q.createLinearGradient(0, ty, 0, ty + 95); gr.addColorStop(0, 'rgba(18,12,14,.95)'); gr.addColorStop(0.35, 'rgba(46,30,34,.6)'); gr.addColorStop(1, 'rgba(60,50,60,0)'); q.fillStyle = gr; q.fillRect(tx - 30, ty - 4, 60, 100); }
  // 손목과 손바닥 아래: 검게 비치는 굵은 핏줄
  q.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 4; i++) { let px = Wd * (0.35 + i * 0.1) + (rn() - 0.5) * 30, py = Hd; q.strokeStyle = 'rgba(40,40,58,.5)'; q.lineWidth = 3 + rn() * 3; q.beginPath(); q.moveTo(px, py); for (let k = 0; k < 9; k++) { px += (rn() - 0.5) * 22; py -= 22 + rn() * 10; q.lineTo(px, py); if (rn() < 0.25) { q.moveTo(px, py); q.lineTo(px + (rn() - 0.5) * 50, py - 30); q.moveTo(px, py); } } q.stroke(); }
  // 손바닥 가운데와 손목 위치(불투명한 칸에서 찾는다)
  let sx = 0, sy = 0, sn = 0, wx = 0, wn = 0;
  for (let y = Hd * 0.42 | 0; y < Hd * 0.72; y += 3) for (let x = 0; x < Wd; x += 3) if (a[(y * Wd + x) * 4 + 3] > 200) { sx += x; sy += y; sn++; }
  for (let x = 0; x < Wd; x += 2) if (a[((Hd * 0.9 | 0) * Wd + x) * 4 + 3] > 200) { wx += x; wn++; }
  const cx = sn ? sx / sn : Wd / 2, cy = sn ? sy / sn : Hd * 0.6, wxc = wn ? wx / wn : Wd / 2;
  const jagLine = (pts, w1, w2) => { // 벌어진 상처: 벌겋게 헌 가장자리, 검붉게 파인 가운데
    for (const [col, w] of [['rgba(118,34,28,.55)', w1], ['rgba(58,10,8,.95)', w2], ['rgba(10,2,2,1)', w2 * 0.4]]) {
      q.strokeStyle = col; q.lineWidth = w; q.lineCap = 'round'; q.lineJoin = 'round'; q.beginPath(); pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.stroke();
    }
  };
  const path = (x0, y0, x1, y1, n, amp) => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push([x0 + (x1 - x0) * t + (rn() - 0.5) * amp, y0 + (y1 - y0) * t + (rn() - 0.5) * amp]); } return p; };
  q.globalCompositeOperation = 'source-atop';
  // 손목: 손가락 자국처럼 거뭇한 멍과 깊게 파인 줄 자국
  for (let i = 0; i < 6; i++) { const px = wxc + (rn() - 0.5) * 120, py = Hd * (0.86 + rn() * 0.1), rad = 18 + rn() * 22; q.save(); q.translate(px, py); q.scale(1, 0.55); const gr = q.createRadialGradient(0, 0, 0, 0, 0, rad); gr.addColorStop(0, 'rgba(30,22,30,.55)'); gr.addColorStop(1, 'rgba(30,22,30,0)'); q.fillStyle = gr; q.fillRect(-rad, -rad, rad * 2, rad * 2); q.restore(); }
  // 손바닥을 비스듬히 가로지르는 깊게 베인 상처, 가운데를 꿰뚫은 구멍
  const gash = path(cx - 95, cy - 75, cx + 70, cy + 70, 22, 9).map(([x, y], i, A) => [x + Math.sin(i / (A.length - 1) * Math.PI) * 14, y]); jagLine(gash, 17, 7);
  jagLine(path(cx + 40, cy - 60, cx + 75, cy - 20, 6, 4), 8, 3);
  const HX = cx - 40, HY = cy + 50;
  { const gr = q.createRadialGradient(HX, HY, 0, HX, HY, 22); gr.addColorStop(0, 'rgba(4,0,0,1)'); gr.addColorStop(0.45, 'rgba(40,6,5,.95)'); gr.addColorStop(0.75, 'rgba(110,30,24,.6)'); gr.addColorStop(1, 'rgba(110,30,24,0)'); q.fillStyle = gr; q.beginPath(); q.arc(HX, HY, 22, 0, Math.PI * 2); q.fill(); }
  // 손가락: 손톱이 뜯겨 검붉게 엉긴 손끝, 마디를 가로지른 긁힌 자국
  for (const [tx, ty] of tips) { q.fillStyle = 'rgba(30,5,4,.95)'; q.beginPath(); q.ellipse(tx, ty + 14, 11, 16, 0, 0, Math.PI * 2); q.fill(); q.fillStyle = 'rgba(100,24,20,.5)'; q.beginPath(); q.ellipse(tx, ty + 26, 14, 10, 0, 0, Math.PI * 2); q.fill(); }
  for (let i = 0; i < 4; i++) { const px = cx - 120 + rn() * 200, py = Hd * (0.25 + rn() * 0.25), L = 60 + rn() * 60; q.strokeStyle = 'rgba(96,26,20,.55)'; q.lineWidth = 1.2 + rn() * 1.5; q.beginPath(); q.moveTo(px, py); q.quadraticCurveTo(px + L * 0.5, py + L * 0.25 + (rn() - 0.5) * 10, px + L, py + L * 0.55); q.stroke(); }
  // 상처에서 흘러내린 피
  for (const [[gx, gy], len0] of [[gash[20], 140], [gash[11], 40], [[HX, HY + 12], 90]]) {
    let px = gx + (rn() - 0.5) * 6, py = gy + 4; const len = len0 * (0.8 + rn() * 0.4); q.strokeStyle = `rgba(${40 + rn() * 15},${8 + rn() * 4},${6 + rn() * 4},.92)`; q.lineWidth = 5 + rn() * 7; q.lineCap = 'round'; q.beginPath(); q.moveTo(px, py);
    q.lineWidth = 3 + rn() * 4; let dx = (rn() - 0.5) * 3; for (let y = 0; y < len; y += 6) { dx = dx * 0.85 + (rn() - 0.5) * 2.4; px += dx; py += 6; q.lineTo(px, py); } q.stroke();
    q.fillStyle = q.strokeStyle; q.beginPath(); q.ellipse(px, py + 3, q.lineWidth * 0.7, q.lineWidth, 0, 0, Math.PI * 2); q.fill();
  }
  // 피: 손끝에서 끌려 내려간 자국, 손바닥의 엉긴 덩어리, 손금을 따라 번진 줄
  const bc = (al) => `rgba(${36 + rn() * 12},${12 + rn() * 5},${10 + rn() * 4},${al})`;
  // 손끝에서 끌려 내려간 자국은 두 손가락만: 하나는 길게 끌리고 하나는 짧게 번진다. 너비가 들쭉날쭉하고 옆으로 휜다
  const drag = [...tips].sort((u, v) => u[1] - v[1]).slice(0, 4).filter((_, i) => i === 0 || i === 2);
  drag.forEach(([tx, ty], i) => {
    let px = tx + (rn() - 0.5) * 6, py = ty + 8, dx = (rn() - 0.5) * 2; const len = i ? 60 : 210;
    for (let y = 0; y < len; y += 5) { dx += (rn() - 0.5) * 1.2; const w = (i ? 9 : 14) * (1 - y / len * 0.6) * (0.7 + 0.6 * Math.abs(Math.sin(y * 0.05 + i))); q.fillStyle = bc(0.75 + rn() * 0.15); q.beginPath(); q.ellipse(px, py, w, 4, 0, 0, Math.PI * 2); q.fill(); px += dx; py += 5; }
    q.fillStyle = bc(0.9); q.beginPath(); q.ellipse(px, py + 4, 7, 10, 0, 0, Math.PI * 2); q.fill();
  });
  for (let i = 0; i < 8; i++) { const px = Wd * (0.32 + rn() * 0.36), py = Hd * (0.5 + rn() * 0.28), rad = 16 + rn() * 38; q.save(); q.translate(px, py); q.rotate(rn() * 3); q.scale(1, 0.4 + rn() * 0.8); const gr = q.createRadialGradient(0, 0, 0, 0, 0, rad); gr.addColorStop(0, bc(0.85)); gr.addColorStop(0.55, bc(0.55)); gr.addColorStop(1, bc(0)); q.fillStyle = gr; q.fillRect(-rad, -rad, rad * 2, rad * 2); q.restore(); }
  // 손금을 따라 스며든 피: 곧은 줄이 아니라 손바닥 주름처럼 비스듬히 휘어진 가는 선
  for (let i = 0; i < 2; i++) { const y0 = cy + 30 + i * 46, sk = 0.35 + i * 0.2; q.strokeStyle = bc(0.3); q.lineWidth = 1.5 + rn() * 1.5; q.beginPath(); for (let k = 0; k <= 10; k++) { const x = cx - 90 + k * 15, y = y0 + (x - cx) * sk + Math.sin(k * 0.7 + i) * 7 + (rn() - 0.5) * 3; k ? q.lineTo(x, y) : q.moveTo(x, y); } q.stroke(); }
  q.globalCompositeOperation = 'source-over';
  // 손끝 너머로 길게 자라 깨진 검은 손톱: 유리를 긁는 갈고리처럼 살짝 휘었다
  tips.forEach(([tx, ty], i) => { const L = 34 + rn() * 30, bend = (rn() - 0.5) * 14, w = 9 + rn() * 4;
    q.fillStyle = 'rgba(26,20,18,.96)'; q.beginPath(); q.moveTo(tx - w, ty + 10); q.quadraticCurveTo(tx - w * 0.6 + bend * 0.5, ty - L * 0.5, tx + bend, ty - L); q.lineTo(tx + bend + 3, ty - L + 6 + (i % 2) * 5); q.quadraticCurveTo(tx + w * 0.6 + bend * 0.5, ty - L * 0.4, tx + w, ty + 10); q.closePath(); q.fill();
    q.strokeStyle = 'rgba(120,110,96,.35)'; q.lineWidth = 1.5; q.beginPath(); q.moveTo(tx - 2, ty + 4); q.quadraticCurveTo(tx + bend * 0.4, ty - L * 0.5, tx + bend, ty - L + 3); q.stroke(); });
  // 초점 밖: 뿌옇게 흐리고, 렌즈에 가까운 밝은 살이 번져 빛난다
  const out = document.createElement('canvas'); out.width = Wd; out.height = Hd; const o = out.getContext('2d');
  o.filter = 'blur(10px)'; o.globalAlpha = 0.55; o.drawImage(raw, 0, 0);
  o.filter = 'blur(3.5px)'; o.globalAlpha = 1; o.drawImage(raw, 0, 0); o.filter = 'none';
  return (handC = out);
}
// 손이 미끄러지며 렌즈에 남긴 핏자국: 손 모양 그대로 찍힌 손바닥 자국, 다섯 손가락이 아래로 끌린 줄, 군데군데 비어 있는 얼룩
let printC;
export function handPrint() {
  if (printC !== undefined) return printC;
  const h = ghostHand(); printC = null; if (!h) return null;
  const W = h.width, H = h.height, c = document.createElement('canvas'); c.width = W; c.height = Math.round(H * 1.7); const x = c.getContext('2d');
  const m = document.createElement('canvas'); m.width = W; m.height = H; const mx = m.getContext('2d');
  // 유리에 실제로 닿았던 곳(하얗게 눌린 손끝·손바닥 살)만 자국이 된다: 밝을수록 진하게
  mx.drawImage(h, 0, 0); const id = mx.getImageData(0, 0, W, H), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3, k = Math.max(0, Math.min(1, (l - 150) / 80)); d[i + 3] = d[i + 3] * k * k; d[i] = 62; d[i + 1] = 15; d[i + 2] = 11; }
  mx.putImageData(id, 0, 0);
  let s = 57; const rn = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // 아래로 끌린 자국: 손 모양을 조금씩 내리며 겹쳐 찍는다(뒤로 갈수록 옅게, 좌우로 조금 흔들리며)
  const N = 46; let dx = 0;
  for (let i = N; i >= 1; i--) { dx += (rn() - 0.5) * 1.2; x.globalAlpha = 0.025 + 0.05 * (1 - i / N); x.drawImage(m, dx, i * (H * 0.7 / N)); }
  x.globalAlpha = 0.7; x.drawImage(m, 0, 0); x.globalAlpha = 1;
  // 유리에 눌렸다 떨어진 자리라 군데군데 비고, 손금 자리에 줄이 남는다
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(0,0,0,${0.3 + rn() * 0.6})`; x.beginPath(); x.ellipse(rn() * W, rn() * H * 1.2, 3 + rn() * 14, 2 + rn() * 7, rn() * 3, 0, 7); x.fill(); }
  x.globalCompositeOperation = 'source-over';
  // 끌린 줄 끝에 맺힌 방울과 흘러내린 가는 줄기
  for (let i = 0; i < 9; i++) { let px = W * (0.2 + rn() * 0.6), py = H * (0.9 + rn() * 0.5); x.strokeStyle = 'rgba(50,14,10,.8)'; x.lineWidth = 2 + rn() * 4; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 10; k++) { px += (rn() - 0.5) * 3; py += 6 + rn() * 4; x.lineTo(px, py); } x.stroke(); x.fillStyle = 'rgba(50,14,10,.85)'; x.beginPath(); x.ellipse(px, py + 3, x.lineWidth * 0.8, x.lineWidth * 1.2, 0, 0, 7); x.fill(); }
  const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const ox = o.getContext('2d'); ox.filter = 'blur(3px)'; ox.drawImage(c, 0, 0);
  return (printC = o);
}
// 장면을 미리 만들고 모든 물체의 셰이더를 컴파일해 둔다(첫 화면 전환·첫 이상 현상 때 끊김 방지)
export async function prepare(room) {
  if (!renderer) init();
  let b = built.get(room.id);
  if (!b) { b = build(room); built.set(room.id, b); }
  const saved = [];
  b.scene.traverse((o) => { saved.push([o, o.visible]); o.visible = true; });
  if (renderer.compileAsync) await renderer.compileAsync(b.scene, b.cam); else renderer.compile(b.scene, b.cam);
  for (const [o, v] of saved) o.visible = v;
}
