// 그것(정체불명의 여자): 3D 모델(assets/ghost.glb — MakeHuman(CC0) 인체를 tools/ghost/build_ghost.py로 손본 것)을 불러와 쓴다
// 모델에는 뼈대(hips-spine-chest-neck-head, 팔·다리)와 두 자세(far: 고개를 떨군, near: 올려다보는)가 들어 있고,
// 머리카락은 자세마다 따로 늘어뜨려 head 뼈(아래쪽은 목·가슴)에 붙어 있어 고개를 움직이면 같이 움직인다
import { T, M, plane, poolMap } from './kit.js';

let base = null, poses = null, mats = null;
const HEIGHT = 1.74, SIZE = 1.82; // 모델 키(머리 끝까지), 게임 안에서의 키(기존 모델과 같게)

// 모델에 든 재질(텍스처 포함)을 이름별로 게임 화면(적외선 CCTV)에 맞게 손본다
function materials(src) {
  if (mats) return mats;
  const get = (n) => src[n] || new T.MeshStandardMaterial();
  const skin = (ei) => { const m = get('skin').clone(); m.roughness = 0.55; m.metalness = 0; m.emissive = new T.Color(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = ei; return m; };
  const cut = (n, rough, metal = 0) => { const m = get(n).clone(); m.transparent = false; m.alphaTest = 0.5; m.depthWrite = true; m.side = T.DoubleSide; m.roughness = rough; m.metalness = metal; return m; };
  const dress = get('dress').clone(); dress.side = T.DoubleSide; dress.roughness = 0.9; dress.emissive = new T.Color(0xffffff); dress.emissiveMap = dress.map; dress.emissiveIntensity = 0.03;
  mats = {
    skinFar: skin(0.05), skinNear: skin(0.13), dress,
    hair: cut('hair', 0.68, 0.02), hairstrand: cut('hairstrand', 0.6, 0.03), lash: cut('lash', 0.8), brow: cut('brow', 0.8),
    eye: M('g4eye', { color: 0x010000, rough: 0.1, metal: 0.05 }), // 젖은 새까만 눈알(빛은 작게 한 점)
    teeth: get('teeth'), mouth: M('g4mouth', { color: 0x140404, rough: 0.5 }),
    blood: M('g4blood', { color: 0x1a0504, rough: 0.2 }),
    glint: M('g4glint', { color: 0x000000, emissive: 0xf2f6ee, ei: 0.55 }),
  };
  return mats;
}
let srcMats = {};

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
  g.scene.traverse((x) => { if (x.isMesh && x.material?.name) srcMats[x.material.name] = x.material; });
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
  const mt = materials(srcMats), near = !!o.eyes;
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
    x.material = n === 'skin' ? (near ? mt.skinNear : mt.skinFar) : n.startsWith('glint') ? mt.glint : mt[n] ?? mt.skinFar;
    if (n.startsWith('hair') || n === 'lash' || n === 'brow') x.castShadow = false; // 머리카락 그림자가 몸을 새까맣게 덮지 않게
  });
  // 발밑에 고인 피
  { const pm = new T.MeshStandardMaterial({ map: poolMap(), transparent: true, depthWrite: false, roughness: 0.15 }); const pl = plane(g, pm, 0.9, 0.9, 0.02, 0.004, 0.08, -Math.PI / 2); pl.userData.noShadow = true; pl.renderOrder = 1; g.userData.pool = pl; }
  const P = poses[near ? 'near' : 'far'] || {};
  const B = (n) => bones[n] || bones[n.replace('.', '')] || bones[n.replace('.', '_')]; // glTF 로더가 이름의 점을 뺀다
  const baseQ = new Map();
  for (const [name, b] of Object.entries(bones)) baseQ.set(b, (P[name] || b.quaternion).clone());
  g.userData.pose = { g, B, baseQ, tilt: o.tilt ?? 0, arm: o.arm ?? 0 };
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


// 걷는 자세: ph는 걸음 위상, a는 보폭(0이면 서 있음). 오른다리는 끌듯이 덜 움직인다(절뚝이는 걸음)
export function stride(g, ph, a = 1) {
  const P = g.userData.pose; if (!P || !a) return;
  const r = P.g, B = P.B, sL = Math.sin(ph), sR = Math.sin(ph + Math.PI);
  turn(r, B('thigh.L'), 'x', -sL * 0.34 * a);
  turn(r, B('shin.L'), 'x', Math.max(0, -Math.cos(ph)) * 0.55 * a);
  turn(r, B('thigh.R'), 'x', -sR * 0.16 * a);
  turn(r, B('shin.R'), 'x', Math.max(0, Math.cos(ph)) * 0.22 * a);
  turn(r, B('spine'), 'z', Math.sin(ph) * 0.06 * a); // 몸이 좌우로 기운다
  turn(r, B('upper_arm.L'), 'x', sR * 0.1 * a); turn(r, B('upper_arm.R'), 'x', sL * 0.06 * a); // 팔은 힘없이 흔들린다
  r.updateMatrixWorld(true);
}
