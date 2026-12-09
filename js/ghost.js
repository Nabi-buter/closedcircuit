// 그것(정체불명의 여자): Blender로 만든 3D 모델(assets/ghost.glb, tools/ghost/build_ghost.py)을 불러와 쓴다
// 모델에는 뼈대(hips-spine-chest-neck-head, 팔·다리)와 두 자세(far: 고개를 떨군, near: 올려다보는)가 들어 있고,
// 머리카락은 자세마다 따로 늘어뜨려 head 뼈(아래쪽은 목·가슴)에 붙어 있어 고개를 움직이면 같이 움직인다
import { T, M, grp, mesh, cyl, plane, ctex, faceMap, skinMap, dressMap, poolMap } from './kit.js';

const TAU = Math.PI * 2;
const BA = new T.PlaneGeometry().attributes.position.constructor;
function geo(pos, uv, idx) {
  const g = new T.PlaneGeometry(); g.deleteAttribute('normal');
  g.setAttribute('position', new BA(pos, 3)); g.setAttribute('uv', new BA(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function loft(rings, seg = 32) {
  const pos = [], uv = [], idx = [], n = rings.length;
  rings.forEach((r, j) => {
    const t = j / (n - 1);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * TAU, k = r.f ? r.f(a, t) : 1;
      pos.push((r.x ?? 0) + Math.sin(a) * r.rx * k, r.y + (r.dy ? r.dy(a) : 0), (r.z ?? 0) + Math.cos(a) * r.rz * k);
      uv.push(i / seg, t);
    }
  });
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  return geo(pos, uv, idx);
}
// 팔다리 한 마디: 원점에서 -y로 len만큼. secs: [t, rx, rz, (z 치우침)]
function seg(parent, m, len, secs, n = 18) {
  const rings = [];
  for (let i = 0; i < secs.length - 1; i++) { // 단면 사이를 부드럽게 채워 마디가 각져 보이지 않게
    const A = secs[i], B = secs[i + 1], k = 3;
    for (let q = 0; q < k; q++) { const u = q / k, e = u, L = (j, d = 0) => (A[j] ?? d) + ((B[j] ?? d) - (A[j] ?? d)) * e; rings.push({ y: -(A[0] + (B[0] - A[0]) * u) * len, rx: L(1), rz: L(2), z: L(3), x: L(4) }); }
  }
  const Z = secs[secs.length - 1]; rings.push({ y: -Z[0] * len, rx: Z[1], rz: Z[2], z: Z[3] ?? 0, x: Z[4] ?? 0 });
  rings.reverse();
  return mesh(parent, loft(rings, n), m);
}

// 손: 기존 코드 모델의 손 그대로(손바닥과 마디가 셋인 긴 손가락, 끝이 안으로 굽고 손톱 끝에서 피가 떨어진다)
function handMesh(parent, skin, dirty, blood, curl = 1) {
  const pl = seg(parent, dirty, 0.095, [[0, 0.02, 0.012], [0.35, 0.029, 0.013], [0.8, 0.034, 0.012], [1, 0.03, 0.009]], 14);
  for (let f = 0; f < 4; f++) {
    const len = [0.92, 1.05, 1, 0.82][f] * 1.25;
    let gp = grp(parent, (f - 1.5) * 0.016, -0.093, 0); gp.rotation.z = (f - 1.5) * 0.06;
    for (let k = 0; k < 3; k++) {
      const L = [0.048, 0.032, 0.026][k] * len, r = 0.0078 - k * 0.0012;
      gp.rotation.x = (k === 0 ? 0.25 : 0.42 + k * 0.08) * curl;
      seg(gp, dirty, L, [[0, r * 1.15, r * 1.1], [0.15, r, r * 0.95], [0.8, r * 0.85, r * 0.8], [1, r * 0.9, r * 0.85]], 8);
      const nx = grp(gp, 0, -L, 0); gp = nx;
    }
    if (f % 2) { const dr = cyl(gp, blood, 0.0032, 0.0018, 0.05 + f * 0.02, 0, -0.03 - f * 0.01, 0, 5); dr.rotation.x = -0.9; }
  }
  let th = grp(parent, 0.03, -0.025, 0.006); th.rotation.set(0.3, 0, -0.55);
  for (let k = 0; k < 2; k++) { const L = [0.045, 0.035][k]; seg(th, dirty, L, [[0, 0.01, 0.009], [1, 0.0075, 0.007]], 8); th = grp(th, 0, -L, 0); th.rotation.x = 0.4 * curl; }
  return pl;
}


let base = null, poses = null, mats = null, strandT = null;
const HAND_YAW = 0.5;
const HEIGHT = 1.74, SIZE = 1.82; // 모델 키(머리 끝까지), 게임 안에서의 키(기존 모델과 같게)

function strandTex() { // 머리카락 카드 한 장에 그린 젖은 가닥 여러 올(알파로 잘라낸다)
  if (strandT) return strandT;
  strandT = ctex(64, 512, (c, w, h) => {
    let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    c.clearRect(0, 0, w, h); c.lineCap = 'round';
    for (let i = 0; i < 30; i++) {
      let x = 3 + r() * (w - 6); const L = h * (0.6 + r() * 0.4), wd = 2.4 + r() * 3.8, v = 6 + r() * 16;
      c.strokeStyle = `rgb(${v},${v * 0.9},${v * 0.8})`; c.lineWidth = wd; c.beginPath(); c.moveTo(x, 0);
      for (let y = 0; y < L; y += 10) { x += (r() - 0.5) * 1.4; c.lineTo(x, y); c.lineWidth = wd * (1 - (y / L) * 0.6); }
      c.stroke();
    }
    c.fillStyle = 'rgb(8,7,6)'; c.fillRect(6, 0, w - 12, h * 0.05); // 뿌리 쪽은 빽빽하게
  });
  strandT.generateMipmaps = false; strandT.minFilter = T.LinearFilter; // 밉맵이 알파를 흐려 멀리서 가닥이 사라지지 않게
  strandT.flipY = false; strandT.needsUpdate = true; // 카드 UV는 glTF식(v=0이 뿌리 = 그림 위쪽)
  return strandT;
}

function materials() {
  if (mats) return mats;
  const hair = M('g3hair', { color: 0xffffff, rough: 0.36, metal: 0.18, map: strandTex(), side: T.DoubleSide }); hair.alphaTest = 0.45;
  const dress = M('g3dress', { color: 0xf2f0ea, rough: 0.88, map: dressMap() }); dress.side = T.DoubleSide;
  const face = (ei) => new T.MeshStandardMaterial({ map: faceMap(), roughness: 0.45, color: 0xc8c7be, emissive: 0xffffff, emissiveMap: faceMap(), emissiveIntensity: ei });
  mats = {
    skin: M('g3skin', { color: 0x8a8c84, rough: 0.55, map: skinMap() }),
    faceFar: face(0.05), faceNear: face(0.14),
    scalp: M('g3scalp', { color: 0x070605, rough: 0.6 }),
    dress, hair,
    eye: M('g3eye', { color: 0x020101, rough: 0.04, metal: 0.1 }), // 젖은 새까만 눈알
    mouth: M('g3mouth', { color: 0x120404, rough: 0.6 }),
    teeth: M('g3teeth', { color: 0x6a6253, rough: 0.5 }),
    hand: M('g3hand', { color: 0x7a7a70, rough: 0.5, map: skinMap() }), // 흙이 조금 묻은 손
    blood: M('g3blood', { color: 0x1a0504, rough: 0.2 }),
    glint: M('g3glint', { color: 0x000000, emissive: 0xf2f6ee, ei: 0.9 }),
  };
  return mats;
}

// 게임 시작 전에(카메라 연결 중) 한 번 불러 둔다
let loading = null, settled = false;
export const ghostReady = () => settled; // 불러오기가 끝났다(실패해도 true: 그것 없이라도 화면은 나와야 한다)
export function loadGhost() { return (loading ||= load().catch((e) => console.error('ghost model', e)).finally(() => { settled = true; })); }
async function load() {
  const g = await new T.GLTFLoader().loadAsync(new URL('../assets/ghost.glb', import.meta.url).href);
  poses = {};
  for (const clip of g.animations) { // 각 자세의 뼈 회전(첫 프레임)
    const q = {};
    for (const tr of clip.tracks) {
      const i = tr.name.lastIndexOf('.');
      if (tr.name.slice(i + 1) === 'quaternion') q[tr.name.slice(0, i)] = new T.Quaternion().fromArray(tr.values, 0);
    }
    poses[clip.name] = q;
  }
  base = g.scene;
}

const tmpQ = new T.Quaternion(), tmpP = new T.Quaternion(), AX = { x: new T.Vector3(1, 0, 0), y: new T.Vector3(0, 1, 0), z: new T.Vector3(0, 0, 1) };
// 뼈를 인물 기준 축(x: 앞으로 숙임, y: 돌림, z: 옆으로 꺾임)으로 더 돌린다
function turn(root, bone, ax, ang) {
  if (!bone || !ang) return;
  root.updateMatrixWorld(true);
  bone.parent.getWorldQuaternion(tmpP); root.getWorldQuaternion(tmpQ); tmpP.premultiply(tmpQ.invert()); // 인물 기준 부모 회전
  const d = new T.Quaternion().setFromAxisAngle(AX[ax], ang);
  bone.quaternion.premultiply(tmpP.clone().invert().multiply(d).multiply(tmpP));
}

// o.eyes: 고개를 든(가까이 온) 상태, o.tilt: 고개 꺾임, o.h: 키, o.arm: 팔을 앞으로 뻗는 정도
export function figure(parent, o = {}) {
  const g = new T.Group(); parent.add(g);
  if (!base) return g; // 모델을 못 불러왔으면 빈 자리
  const mt = materials(), near = !!o.eyes;
  g.scale.setScalar(((o.h ? o.h / 1.85 : 1) * SIZE) / HEIGHT);
  const m = T.cloneSkinned(base); g.add(m); // 모델은 +Z(카메라 쪽)를 바라본다
  const bones = {};
  m.traverse((x) => {
    if (x.isBone) bones[x.name] = x;
    if (!x.isMesh) return;
    const n = x.material.name;
    x.frustumCulled = false; x.castShadow = true; x.receiveShadow = true;
    if (x.name.startsWith('hair_far')) x.visible = !near;
    if (x.name.startsWith('hair_near')) x.visible = near;
    if (n.startsWith('glint')) { x.visible = near; x.castShadow = false; }
    x.material = n === 'face' ? (near ? mt.faceNear : mt.faceFar) : n.startsWith('glint') ? mt.glint : mt[n] ?? mt.skin;
    if (n === 'hair') x.castShadow = false; // 머리카락 그림자가 몸을 새까맣게 덮지 않게
  });
  // 발밑에 고인 피
  { const pm = new T.MeshStandardMaterial({ map: poolMap(), transparent: true, depthWrite: false, roughness: 0.15 }); const pl = plane(g, pm, 0.9, 0.9, 0.02, 0.004, 0.08, -Math.PI / 2); pl.userData.noShadow = true; pl.renderOrder = 1; }
  const P = poses[near ? 'near' : 'far'] || {};
  const B = (n) => bones[n] || bones[n.replace('.', '')] || bones[n.replace('.', '_')]; // glTF 로더가 이름의 점을 뺀다
  // 손: 손목(hand 뼈, +Y가 손끝 쪽)에 기존 손을 붙인다
  for (const k of [-1, 1]) {
    const hb = B(k === 1 ? 'hand.L' : 'hand.R'); if (!hb) continue;
    const hd = grp(hb, 0, 0, 0); hd.rotation.set(Math.PI, k * HAND_YAW, 0); hd.scale.setScalar(1.05);
    handMesh(hd, mt.hand, mt.hand, mt.blood, 1);
    hd.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } });
  }
  const order = ['hips', 'spine', 'chest', 'neck', 'head', 'shoulder.L', 'shoulder.R', 'upper_arm.L', 'upper_arm.R', 'forearm.L', 'forearm.R', 'hand.L', 'hand.R', 'thigh.L', 'thigh.R', 'shin.L', 'shin.R', 'foot.L', 'foot.R'];
  const baseQ = new Map();
  for (const [name, b] of Object.entries(bones)) baseQ.set(b, (P[name] || b.quaternion).clone());
  g.userData.pose = { g, B, order, baseQ, tilt: o.tilt ?? 0, arm: o.arm ?? 0 };
  posture(g, 0);
  return g;
}

// 걸음(단계)마다 자세를 조금씩 바꾼다. 머리카락이 head 뼈를 따라가므로 고개도 마음껏 움직인다
export function posture(g, n) {
  const P = g.userData.pose; if (!P) return;
  const h = (k) => { const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  for (const [b, q] of P.baseQ) b.quaternion.copy(q);
  const r = P.g, B = P.B;
  turn(r, B('spine'), 'z', h(7) * 0.05);
  turn(r, B('neck'), 'z', P.tilt * 0.4);
  turn(r, B('head'), 'z', P.tilt * 0.6 + h(1) * 0.12);
  turn(r, B('head'), 'y', h(2) * 0.16);
  turn(r, B('head'), 'x', h(3) * 0.08);
  turn(r, B('upper_arm.R'), 'x', -P.arm - h(4) * 0.12);
  turn(r, B('upper_arm.L'), 'x', -P.arm * 0.45 - h(5) * 0.12);
  turn(r, B('forearm.R'), 'x', -P.arm * 0.3);
  r.updateMatrixWorld(true);
}
