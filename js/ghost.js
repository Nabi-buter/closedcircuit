// 정체불명의 인물(그것). 해부학적 단면을 이어 붙인 몸, 젖은 원피스, 중력에 따라 늘어진 1천여 가닥의 젖은 머리.
// 원시 도형을 쌓는 대신 단면(타원)을 따라 살을 붙이고(loft), 머리카락은 두피에서 자라 머리·어깨에 걸치며 흘러내리게 계산한다.
import { T, M, grp, mesh, ball, plane, cyl, ctex, faceMap, skinMap, dressMap, poolMap, skull } from './kit.js';

const TAU = Math.PI * 2;
let rs = 1; const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
const reseed = (n) => { rs = n; for (let i = 0; i < 4; i++) rnd(); };
const G = (x, s) => Math.exp(-(x * x) / (s * s));
// 번들에 BufferGeometry가 내보내져 있지 않아, 평면 도형을 빈 그릇으로 쓴다
const BA = new T.PlaneGeometry().attributes.position.constructor, Mat4 = new T.Group().matrix.constructor;
function geo(pos, uv, idx) {
  const g = new T.PlaneGeometry(); g.deleteAttribute('normal');
  g.setAttribute('position', new BA(pos, 3)); g.setAttribute('uv', new BA(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// 단면 이어 붙이기. rings: y가 커지는 순서 [{ y, rx, rz, x, z, f(a,t), dy(a) }], 각도 0 = 정면(+z), u=0이 정면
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

// 머리카락 텍스처: 띠 하나에 가는 가닥 여러 개. 끝은 들쭉날쭉 가늘어진다
let strandT = null;
function strandTex() {
  if (strandT) return strandT;
  strandT = ctex(64, 512, (c, w, h) => {
    let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    c.clearRect(0, 0, w, h); c.lineCap = 'round';
    for (let i = 0; i < 34; i++) {
      let x = 2 + r() * (w - 4); const L = h * (0.55 + r() * 0.45), wd = 2.2 + r() * 3.6, v = 6 + r() * 16;
      c.strokeStyle = `rgb(${v},${v * 0.9},${v * 0.8})`; c.lineWidth = wd; c.beginPath(); c.moveTo(x, 0);
      for (let y = 0; y < L; y += 10) { x += (r() - 0.5) * 1.6; c.lineTo(x, y); c.lineWidth = wd * (1 - (y / L) * 0.6); }
      c.stroke();
    }
    c.fillStyle = 'rgb(8,7,6)'; c.fillRect(8, 0, w - 16, h * 0.04);
  });
  strandT.generateMipmaps = false; strandT.minFilter = T.LinearFilter; // 멀리서도 가닥이 사라지지 않게(밉맵이 알파를 흐리면 다 빠진다)
  return strandT;
}

// 젖은 머리. head: 머리 그룹, b: 몸 그룹(머리카락은 몸 기준으로 늘어진다), near: 고개를 든 상태
function hair(b, head, near, seedN) {
  reseed(seedN);
  b.updateMatrixWorld(true);
  const toB = new Mat4().copy(b.matrixWorld).invert().multiply(head.matrixWorld), toH = new Mat4().copy(toB).invert();
  const HC = new T.Vector3(0, 0.1, 0), HR = new T.Vector3(0.084, 0.126, 0.104); // 머리 타원(머리 그룹 기준, 두피 바깥)
  const hcB = HC.clone().applyMatrix4(toB);
  const down = new T.Vector3(0, -1, 0);
  // 몸 충돌체(몸 그룹 기준): 어깨·가슴·등
  const bodies = [[new T.Vector3(0, 1.35, -0.005), new T.Vector3(0.19, 0.06, 0.1)], [new T.Vector3(0, 1.19, 0.0), new T.Vector3(0.16, 0.19, 0.13)], [new T.Vector3(0, 0.95, 0.0), new T.Vector3(0.16, 0.25, 0.14)], [new T.Vector3(0, 1.47, 0.0), new T.Vector3(0.05, 0.08, 0.05)]];
  const push = (p, c, r, m = 1.03) => { const q = p.clone().sub(c).divide(r), d = q.length(); if (d < m) p.copy(c).add(q.multiplyScalar(m / Math.max(d, 1e-4)).multiply(r)); };
  const hp = new T.Vector3();
  let faceFree = near;
  const rightB = new T.Vector3(1, 0, 0).transformDirection(toB); rightB.y = 0; rightB.normalize(); // 고개를 들면 얼굴 앞으로는 늘어지지 않게 양옆으로 비켜 흐른다
  const collide = (p) => {
    hp.copy(p).applyMatrix4(toH); const before = hp.clone(); push(hp, HC, HR, 1.0);
    if (!hp.equals(before)) p.copy(hp.clone().applyMatrix4(toB));
    if (faceFree && hp.z > -0.01 && hp.y > -0.12 && hp.y < 0.26 && Math.abs(hp.x) < 0.1) { // 얼굴 앞: 수평으로만 옆으로 비킨다(위로 뜨지 않게)
      const sgn = Math.sign(hp.x) || 1; p.addScaledVector(rightB, sgn * (0.1 - Math.abs(hp.x)) * (Math.sign(hp.x) === sgn ? 1 : 1));
    }
    for (const [c, r] of bodies) push(p, c, r);
  };
  const strands = [];
  // 무리(다발) 이끌 가닥: 두피 위치 → 두피를 따라 빗겨진 뒤 → 중력으로 늘어진다
  const lead = (th, ph, len) => {
    const dir = new T.Vector3(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph));
    let pH = HC.clone().add(dir.clone().multiply(HR));
    const front = Math.cos(ph), side = Math.sign(Math.sin(ph)) || 1;
    // 빗는 방향(머리 기준): 멀리서는 얼굴 쪽으로 쏟아지고, 고개를 들면 가르마에서 양옆·뒤로 갈라진다
    const comb = near ? new T.Vector3(side * (0.9 + front * 0.6), -1, -0.35 * (1 - front)).normalize() : new T.Vector3(0, -1, 0.75).normalize();
    const pts = [], n = 22, step = len / n; let p = pH.clone().applyMatrix4(toB), d = null, onScalp = true, travel = 0;
    pts.push(p.clone());
    for (let i = 1; i <= n; i++) {
      if (onScalp) { // 두피에 붙어서 빗겨진 방향으로 흐른다
        const nrm = pH.clone().sub(HC).divide(HR).normalize();
        const tg = comb.clone().sub(nrm.clone().multiplyScalar(comb.dot(nrm))).normalize();
        { const tb = tg.clone().transformDirection(toB); if (tb.y > -0.2) { tb.y = -0.2 - Math.abs(tb.y) * 0.5; tg.copy(tb.normalize().transformDirection(toH)); tg.sub(nrm.clone().multiplyScalar(tg.dot(nrm))).normalize(); } } // 위로 빗겨 올라가지 않게
        pH.add(tg.multiplyScalar(step)); const q = pH.clone().sub(HC).divide(HR); pH.copy(HC).add(q.normalize().multiply(HR).multiplyScalar(1.0 + i * 0.002));
        travel += step; p = pH.clone().applyMatrix4(toB);
        if (p.y < hcB.y - 0.025 - (near ? 0.03 : 0) || travel > 0.2) { onScalp = false; d = p.clone().sub(pts[pts.length - 1]).normalize().lerp(down, 0.75).normalize(); }
      } else { // 중력으로 늘어지며 머리·어깨·가슴에 걸친다
        d.lerp(down, 0.35).add(new T.Vector3((rnd() - 0.5) * 0.08, 0, (rnd() - 0.5) * 0.08)).normalize();
        p = p.clone().add(d.clone().multiplyScalar(step)); collide(p);
        d = p.clone().sub(pts[pts.length - 1]).normalize();
      }
      pts.push(p.clone());
    }
    return pts;
  };
  const clumps = near ? 150 : 165;
  for (let k = 0; k < clumps; k++) {
    const ph = rnd() * TAU, front = Math.cos(ph);
    const thMax = Math.PI * (0.34 + 0.36 * (1 - (front + 1) / 2));     // 머리선: 앞이마는 높게, 뒤는 목덜미까지
    const th = Math.sqrt(rnd()) * thMax * 0.95 + 0.04;
    if (near && front > 0.25 && Math.abs(Math.sin(ph)) < 0.75 && th > 0.22) continue; // 고개를 들면 얼굴 앞은 비운다(가르마)
    const len = 0.55 + rnd() * 0.35 + (front < -0.2 ? 0.1 : 0);
    const L = lead(th, ph, len), w0 = 0.032 + rnd() * 0.016;
    strands.push([L, w0]);
    const mem = 5 + Math.floor(rnd() * 4);
    for (let m = 0; m < mem; m++) { // 다발 안의 가닥: 뿌리는 조금씩 떨어져 있다가 끝에서 한데 모인다(젖은 머리)
      const off = new T.Vector3((rnd() - 0.5) * 0.03, (rnd() - 0.5) * 0.012, (rnd() - 0.5) * 0.03), cut = 0.7 + rnd() * 0.3, wave = rnd() * 6;
      const P = L.slice(0, Math.max(3, Math.floor(L.length * cut))).map((q, i, A) => { const t = i / (L.length - 1); return q.clone().add(off.clone().multiplyScalar(1 - 0.85 * Math.pow(t, 0.7))).add(new T.Vector3(Math.sin(wave + t * 9) * 0.003, 0, Math.cos(wave + t * 7) * 0.003)); });
      strands.push([P, w0 * (0.6 + rnd() * 0.5)]);
    }
  }
  if (near) { faceFree = false; for (const x of [-0.022, 0.03]) { // 얼굴을 가로질러 늘어진 몇 가닥
    const ph = x * 6, L = lead(0.18, ph, 0.62); strands.push([L, 0.014]);
  } }
  // 띠로 만들기: 머리 표면에 눕도록 폭 방향을 잡는다
  const pos = [], uv = [], idx = [];
  for (const [P, w0] of strands) {
    const n = P.length, base = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), tg = (i < n - 1 ? P[i + 1].clone().sub(P[i]) : P[i].clone().sub(P[i - 1])).normalize();
      const out = P[i].clone().sub(i < 6 ? hcB : new T.Vector3(0, P[i].y, 0)).normalize();
      const sd = new T.Vector3().crossVectors(tg, out).normalize().multiplyScalar(w0 * (1 - t * 0.55) / 2);
      pos.push(P[i].x - sd.x, P[i].y - sd.y, P[i].z - sd.z, P[i].x + sd.x, P[i].y + sd.y, P[i].z + sd.z);
      uv.push(0, 1 - t, 1, 1 - t);
      if (i < n - 1) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  const g = geo(pos, uv, idx);
  const m = M('fighair5', { color: 0xffffff, rough: 0.38, metal: 0.18, map: strandTex(), side: T.DoubleSide }); m.alphaTest = 0.45;
  const hm = mesh(b, g, m); hm.userData.noShadow = true;
  return hm;
}

// 손: 손바닥과 마디가 셋인 긴 손가락(끝이 안으로 굽는다). 손톱 끝에서 피가 떨어진다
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

// o.eyes: 고개를 든(가까이 온) 상태, o.tilt: 고개 꺾임, o.h: 키, o.arm: 팔을 앞으로 뻗는 정도
export function figure(parent, o = {}) {
  const g = grp(parent), b = grp(g); b.rotation.x = o.lean ?? 0.12; b.rotation.z = 0.035;
  g.scale.setScalar(o.h ? o.h / 1.85 : 1);
  const near = !!o.eyes;
  const dress = M('figdress5', { color: 0xf2f0ea, rough: 0.88, map: dressMap() }); dress.side = T.DoubleSide;
  const skin = M('figskin6', { color: 0x8a8c84, rough: 0.55, map: skinMap() });
  const dirty = M('figdirt3', { color: 0x3a2e29, rough: 0.4, map: skinMap() });
  const blood = M('figblood', { color: 0x1a0504, rough: 0.2 });
  // 발밑에 고인 피
  { const pm = new T.MeshStandardMaterial({ map: poolMap(), transparent: true, depthWrite: false, roughness: 0.15 }); const pl = plane(g, pm, 0.9, 0.9, 0.02, 0.004, 0.08, -Math.PI / 2); pl.userData.noShadow = true; pl.renderOrder = 1; }
  // 다리: 안짱다리로 선 깡마른 정강이, 흙 묻은 맨발(발가락까지)
  for (const k of [-1, 1]) {
    const lg = grp(b, k * 0.07, 0.56, 0.012); lg.rotation.z = k * 0.045; lg.rotation.x = 0.03;
    seg(lg, skin, 0.47, [[0, 0.045, 0.047], [0.08, 0.047, 0.05, 0.004], [0.16, 0.041, 0.043, 0.006], [0.32, 0.039, 0.046, -0.006], [0.55, 0.031, 0.034, -0.002], [0.82, 0.022, 0.024], [0.93, 0.021, 0.026], [1, 0.02, 0.022]]);
    const ft = grp(lg, 0, -0.475, 0); ft.rotation.y = -k * 0.3;
    const foot = ball(ft, dirty, 0.036, 0, -0.012, 0.045, 0.95, 0.55, 2.0, 14);
    for (let t = 0; t < 5; t++) ball(ft, dirty, 0.0085 - t * 0.0008, (t - 2) * 0.012 * -k * -1, -0.025, 0.112 - Math.abs(t - 1) * 0.006, 1, 0.8, 1.2, 6);
    ball(ft, dirty, 0.026, 0, -0.008, -0.022, 1, 0.9, 1.1, 10); // 뒤꿈치
  }
  // 원피스: 젖어서 몸에 붙고, 아래로 갈수록 주름이 깊어지며 밑단이 찢겨 있다
  const fold = (a, t) => {
    const lo = Math.pow(1 - t, 1.4);
    return 1 + lo * (0.07 * Math.sin(a * 9 + 1.3 * Math.sin(a * 3)) + 0.04 * Math.sin(a * 17 + 2) + 0.025 * Math.sin(a * 29)) - 0.06 * lo * G(Math.atan2(Math.sin(a), Math.cos(a)), 0.25) - 0.03 * (1 - lo) * G(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI, 0.6);
  };
  const hem = (a) => Math.abs(Math.sin(a * 5.3) * 0.07 + Math.sin(a * 13.7) * 0.035 + Math.sin(a * 2.1) * 0.03) - 0.02;
  const D = [[0.36, 0.205, 0.16], [0.42, 0.2, 0.155], [0.55, 0.188, 0.146], [0.7, 0.176, 0.138], [0.84, 0.168, 0.13], [0.96, 0.15, 0.114], [1.06, 0.146, 0.112], [1.16, 0.154, 0.12], [1.23, 0.158, 0.124], [1.3, 0.162, 0.108], [1.355, 0.17, 0.092], [1.385, 0.138, 0.08]];
  mesh(b, loft(D.map(([y, rx, rz], j) => ({ y, rx, rz, z: j >= 7 ? 0.004 : 0, f: fold, dy: j === 0 ? hem : j === 1 ? (a) => hem(a) * 0.4 : null })), 48), dress);
  // 드러난 목·쇄골·어깨(원피스 목선 위)
  mesh(b, loft([[1.25, 0.13, 0.085], [1.33, 0.15, 0.088], [1.37, 0.16, 0.078], [1.405, 0.12, 0.066], [1.43, 0.07, 0.055], [1.46, 0.045, 0.046]].map(([y, rx, rz]) => ({ y, rx, rz, f: (a) => 1 + 0.06 * G(Math.atan2(Math.sin(a), Math.cos(a)), 0.3) - 0.08 * G(Math.atan2(Math.sin(a), Math.cos(a)) - Math.PI, 0.5) })), 28), skin);
  // 목: 힘줄과 울대가 드러난 긴 목
  const neck = grp(b, 0, 1.445, 0.004); neck.rotation.x = near ? 0.2 : 0.42;
  mesh(neck, loft([[0, 0.044, 0.044], [0.05, 0.036, 0.038], [0.1, 0.034, 0.036], [0.15, 0.036, 0.038]].map(([y, rx, rz]) => ({ y, rx, rz, f: (a) => 1 + 0.08 * G(Math.atan2(Math.sin(a), Math.cos(a)), 0.25) })), 20), skin);
  for (const k of [-1, 1]) { const tn = cyl(neck, skin, 0.0065, 0.008, 0.15, k * 0.02, 0.075, 0.026, 6); tn.rotation.z = -k * 0.25; tn.rotation.x = -0.1; }
  // 팔: 한쪽 어깨가 처지고, 손이 무릎께까지 늘어진다. 왼팔은 팔꿈치가 반대로 꺾여 있다
  const arms = [];
  for (const k of [-1, 1]) {
    const sh = grp(b, k * 0.168, k === -1 ? 1.335 : 1.365, 0.012); sh.rotation.z = k * 0.1; sh.rotation.x = -(o.arm ?? 0) * (k === 1 ? 1 : 0.45) - 0.06;
    ball(sh, skin, 0.042, 0, -0.005, 0, 1, 1.05, 1, 14);
    seg(sh, skin, 0.3, [[0, 0.043, 0.044], [0.12, 0.04, 0.042], [0.4, 0.031, 0.035], [0.75, 0.026, 0.029], [0.92, 0.03, 0.028], [1, 0.027, 0.026]]);
    seg(sh, dress, 0.1, [[0, 0.047, 0.047], [0.6, 0.045, 0.046], [1, 0.043, 0.044]], 16); // 짧은 소매
    const el = grp(sh, 0, -0.3, 0); el.rotation.x = k === -1 ? 0.36 : -0.18 - (o.arm ?? 0) * 0.3; el.rotation.z = k === -1 ? -0.1 : 0;
    seg(el, skin, 0.27, [[0, 0.027, 0.027, -0.004], [0.06, 0.028, 0.03, -0.006], [0.18, 0.029, 0.025], [0.5, 0.022, 0.018], [0.85, 0.016, 0.012], [1, 0.018, 0.011]]);
    const hd = grp(el, 0, -0.272, 0); hd.rotation.x = 0.2; hd.rotation.y = k * 0.5;
    handMesh(hd, skin, dirty, blood, 1);
    arms.push(sh);
  }
  // 머리: 멀리 있을 때는 목이 꺾인 듯 떨구고, 가까이 오면 고개를 옆으로 꺾은 채 카메라를 올려다본다
  const head = grp(neck, 0, 0.15, 0.012); head.rotation.z = (o.tilt ?? 0) + (near ? 0.4 : 0.22); head.rotation.x = near ? -0.48 : 0.62;
  const fm = new T.MeshStandardMaterial({ map: faceMap(), roughness: 0.45, color: 0xc8c7be, emissive: 0xffffff, emissiveMap: faceMap(), emissiveIntensity: near ? 0.08 : 0.03 });
  mesh(head, skull(0.1), fm, 0, 0.1, 0).scale.set(0.8, 1.22, 0.95);
  const inner = ball(head, M('fighairin2', { color: 0x060505, rough: 0.9 }), 0.1, 0, 0.115, -0.012, 0.82, 1.2, 1.0, 20); // 두피(머리카락 사이로 속이 비치지 않게)
  inner.scale.set(0.84, 1.24, 1.0);
  { const P = inner.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), z = P.getZ(i); if (z > 0.02 && y < 0.05) P.setXYZ(i, P.getX(i) * 0.7, y, z * 0.3); } inner.geometry.computeVertexNormals(); } // 얼굴 쪽은 파낸다
  if (near) {
    const gl = M('figglint3', { color: 0x000000, emissive: 0xf2f6ee, ei: 0.9 });
    for (const k of [-1, 1]) ball(head, gl, 0.0028, k * 0.033, 0.124, 0.092, 1, 0.8, 0.5, 8);
  }
  g.updateMatrixWorld(true);
  hair(b, head, near, near ? 11 : 7);
  g.traverse((m) => { if (m.isMesh && !m.userData.noShadow) { m.castShadow = true; m.receiveShadow = true; } });
  g.userData.pose = { b, head, neck, arms, base: { hz: head.rotation.z, hy: head.rotation.y, hx: head.rotation.x, ax: arms.map((a) => a.rotation.x), bz: b.rotation.z } };
  return g;
}
// 걸음(단계)마다 자세를 조금씩 바꾼다. 머리카락은 몸에 붙어 있으므로 고개는 조금만, 팔과 몸은 더 크게
export function posture(g, n) {
  const P = g.userData.pose; if (!P) return;
  const h = (k) => { const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  P.head.rotation.z = P.base.hz + h(1) * 0.06; P.head.rotation.y = P.base.hy + h(2) * 0.08; P.head.rotation.x = P.base.hx + h(3) * 0.04;
  P.arms.forEach((a, i) => { a.rotation.x = P.base.ax[i] + h(4 + i) * 0.2; });
  P.b.rotation.z = P.base.bz + h(7) * 0.05;
}
