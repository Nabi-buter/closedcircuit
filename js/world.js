// 3D 장면을 굽는 렌더러. 방마다 장면을 한 번 만들고, 이상 현상에 따라 보이기/위치만 바꿔 다시 찍는다.
import { T, Rig, facePlate } from './kit.js';
import { figure, posture } from './ghost.js';

export const W = 640, H = 360;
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
    objs.set(o.id, [a, b]);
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
  return { scene, R, objs, extras, figs, ghost, self, cam, scareLight, plate };
}

// 굽기: 장면을 찍어 2D 캔버스(c)에 옮긴다
export function renderRoom(room, an, dark, c, glimpse = false) {
  if (!renderer) init();
  let b = built.get(room.id);
  if (!b) { b = build(room); built.set(room.id, b); }
  for (const [id, [a, alt]] of b.objs) {
    const miss = !!(an && an.kind === 'missing' && an.target === id), mv = !!(an && an.kind === 'moved' && an.target === id);
    a.visible = !miss && !(mv && alt); if (alt) alt.visible = mv;
  }
  for (const [id, g] of b.extras) g.visible = !!(an && an.kind === 'extra' && an.target === id);
  b.figs.flat().forEach((g) => (g.visible = false));
  b.scareLight.intensity = 0; b.plate.visible = false;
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
  b.ghost.visible = false; if (b.self) b.self.visible = false;
  if (glimpse === 'self' && b.self) { b.self.visible = true; const y = b.objs.get('you'); if (y) y[0].visible = false; }
  else if (glimpse && room.glimpse) { // 지정된 자리에 서서 카메라를 올려다본다('near'면 카메라 바로 앞에)
    let [x, z] = room.glimpse; const g = b.ghost;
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
  b.scene.environmentIntensity = (room.env ?? 0.12) * (dark ? 0.12 : 1);
  renderer.toneMappingExposure = room.exposure ?? 1;
  renderer.render(b.scene, b.cam);
  c.drawImage(renderer.domElement, 0, 0, W, H);
}

// 게임 오버 연출: 'behind'는 정해진 자리(감시실이면 의자 바로 뒤), 'face'는 렌즈 바로 앞
function placeScare(room, b, an) {
  if (an.mode === 'none') return; // 인물 없이(조명만 바꿀 때)
  const g = b.figs[0][1], cam = b.cam.position;
  if (an.mode === 'face') {
    // 렌즈 바로 앞을 가득 채우는 얼굴 판(카메라를 정면으로 본다)
    const fwd = new T.Vector3(); b.cam.getWorldDirection(fwd);
    const up = new T.Vector3(0, 1, 0).applyQuaternion(b.cam.quaternion);
    b.plate.position.copy(cam).addScaledVector(fwd, 0.42).addScaledVector(up, -0.035);
    b.plate.quaternion.copy(b.cam.quaternion); b.plate.rotateZ(-0.09);
    b.plate.visible = true;
    b.scareLight.position.copy(cam).addScaledVector(up, -0.12); b.scareLight.intensity = 0.7;
    return;
  } else {
    const [x, z] = room.behind || room.figures[0].to;
    g.position.set(x, room.ground ? room.ground(x, z) : 0, z);
    g.rotation.y = Math.atan2(cam.x - x, cam.z - z) + 0.15;
  }
  g.visible = true;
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
