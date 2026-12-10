// 절차적 사운드: 외부 파일 없이 Web Audio로 생성한다.
export class Sound {
  constructor() {
    this.ac = null; this.vol = 0.8; this.tension = 0; this.hb = 0;
    // 소리 종류별 음량: fx(효과음) jump(깜짝 놀람) ui(인터페이스) amb(환경음) hb(긴장감·심장 박동)
    this.levels = { fx: 1, jump: 1, ui: 1, amb: 1, hb: 1 };
    // 종류마다 따로 묶인 출력(bus)으로 보낸다: 그 소리를 내는 동안만 출력 대상을 바꾼다
    const BUS = { ui: ['switchCam', 'paper', 'write', 'click', 'ping', 'ok', 'bad', 'servo'], jump: ['scream', 'sting', 'slap'], hb: ['heartbeat'] };
    for (const [bus, names] of Object.entries(BUS)) for (const n of names) {
      const f = this[n]; if (typeof f !== 'function') continue;
      this[n] = (...a) => { if (!this.ac) return; const m = this.master; this.master = this.bus[bus]; try { return f.apply(this, a); } finally { this.master = m; } };
    }
  }

  init() {
    if (this.ac) { this.ac.resume && this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ac = new AC(); } catch (e) { return; }
    const ac = this.ac, len = ac.sampleRate * 2;
    this.main = ac.createGain(); this.main.gain.value = this.vol;
    // 리미터: 비명과 효과음이 겹쳐도 찢어지지 않게
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -8; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2;
    this.main.connect(lim).connect(ac.destination);
    this.bus = {}; for (const k of Object.keys(this.levels)) { const g = ac.createGain(); g.gain.value = this.levels[k]; g.connect(this.main); this.bus[k] = g; }
    this.master = this.bus.fx; // 따로 정하지 않은 소리는 효과음
    this.nb = ac.createBuffer(1, len, ac.sampleRate);
    const d = this.nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.bb = ac.createBuffer(1, len, ac.sampleRate);
    const b = this.bb.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
    // 작은 방 잔향(합성 임펄스): 노크·발소리·비명이 공간에서 울리게
    const rl = Math.floor(ac.sampleRate * 1.8), ir = ac.createBuffer(2, rl, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const x = ir.getChannelData(ch); for (let i = 0; i < rl; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 3.2); }
    this.rev = ac.createConvolver(); this.rev.buffer = ir;
    const rg = ac.createGain(); rg.gain.value = 0.5; this.rev.connect(rg).connect(this.main);
    this.ambient();
  }

  ambient() {
    const ac = this.ac, M = this.master;
    this.amb = ac.createGain(); this.amb.connect(this.bus.amb); this.master = this.amb; // 정전 때 한꺼번에 끊을 수 있게 방 소리는 따로 묶는다
    const room = ac.createBufferSource(); room.buffer = this.bb; room.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
    const g = ac.createGain(); g.gain.value = 0.55; room.connect(lp).connect(g).connect(this.master); room.start();
    for (const [f, v] of [[60, 0.03], [120, 0.018], [180, 0.009], [300, 0.004]]) {
      const o = ac.createOscillator(); o.frequency.value = f; const gg = ac.createGain(); gg.gain.value = v; o.connect(gg).connect(this.master); o.start();
    }
    const w = ac.createOscillator(); w.frequency.value = 7600; const wg = ac.createGain(); wg.gain.value = 0.002; w.connect(wg).connect(this.master); w.start();
    this.tg = ac.createGain(); this.tg.gain.value = 0;
    const tl = ac.createBiquadFilter(); tl.type = 'lowpass'; tl.frequency.value = 360; tl.connect(this.tg).connect(this.bus.hb); // 긴장 저음은 '긴장감'으로
    for (const f of [55, 55.7, 77.8]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(tl); o.start(); }
    this.master = M;
  }
  // 방 소리(형광등 웅웅거림·환기)를 줄이거나 되살린다
  duck(v, tc = 0.05) { if (this.amb) this.amb.gain.setTargetAtTime(v, this.ac.currentTime, tc); }

  setVol(v) { this.vol = v; if (this.main) this.main.gain.setTargetAtTime(v, this.ac.currentTime, 0.05); }
  setLevel(k, v) { this.levels[k] = v; if (this.bus && this.bus[k]) this.bus[k].gain.setTargetAtTime(v, this.ac.currentTime, 0.05); }
  setTension(x) { this.tension = x; if (this.tg) this.tg.gain.setTargetAtTime(x * x * 0.08, this.ac.currentTime, 0.8); }
  tick(dt) {
    if (!this.ac || this.tension < 0.55) return;
    this.hb -= dt;
    if (this.hb <= 0) { this.heartbeat(); this.hb = 1.3 - this.tension * 0.6; }
  }

  // ───────── 기본 도구
  // 소리(node)에 엔벨로프를 걸어 출력한다. rev: 잔향으로 보내는 양
  out(node, t, a, peak, dec, rev = 0) {
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
    node.connect(g).connect(this.master);
    if (rev) { const r = this.ac.createGain(); r.gain.value = rev * (this.master.gain ? this.master.gain.value : 1); g.connect(r).connect(this.rev); } // 잔향도 그 종류의 음량을 따른다
  }
  noise(dur, { type = 'bandpass', f = 1800, q = 0.7, peak = 0.3, a = 0.005, at = 0, f2, rev = 0 } = {}) {
    if (!this.ac) return;
    const ac = this.ac, t = ac.currentTime + at, s = ac.createBufferSource(); s.buffer = this.nb;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + dur);
    s.connect(fl); this.out(fl, t, a, peak, dur, rev); s.start(t, Math.random()); s.stop(t + a + dur + 0.05);
  }
  // lp: 저역 통과(작은 스피커·벽 너머 느낌), slide: 끝 주파수
  tone(f, dur, { type = 'sine', peak = 0.2, a = 0.005, at = 0, slide, lp, rev = 0, detune = 0 } = {}) {
    if (!this.ac) return;
    const ac = this.ac, t = ac.currentTime + at, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + a + dur);
    let n = o;
    if (lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; fl.Q.value = 0.5; o.connect(fl); n = fl; }
    this.out(n, t, a, peak, dur, rev); o.start(t); o.stop(t + a + dur + 0.05);
  }

  // ───────── 인터페이스: 삐 소리 대신 기계식 딸깍임·무전 잡음
  // 카메라 전환: 딸깍 + 아주 옅은 화면 노이즈
  switchCam() { this.click(); this.noise(0.2, { f: 3600, q: 0.6, peak: 0.03, a: 0.01 }); this.noise(0.12, { type: 'highpass', f: 7000, peak: 0.012, at: 0.02 }); }
  // 보고서: 종이 넘기는 소리, 펜으로 적는 소리
  paper() { this.noise(0.22, { type: 'lowpass', f: 1800, q: 0.6, peak: 0.07, a: 0.03 }); this.noise(0.12, { f: 4200, q: 0.8, peak: 0.025, at: 0.05 }); }
  write(dur = 0.5) {
    let at = 0;
    while (at < dur) {
      const d = 0.05 + Math.random() * 0.11;
      this.noise(d, { f: 2800 + Math.random() * 2600, q: 1.2 + Math.random(), peak: 0.035 + Math.random() * 0.045, a: 0.008 + Math.random() * 0.02, at });
      this.noise(d * 0.8, { type: 'lowpass', f: 600, q: 0.7, peak: 0.012, at });
      at += d + 0.015 + Math.random() * 0.05;
    }
  }
  click() { this.noise(0.018, { type: 'highpass', f: 2500, q: 0.7, peak: 0.07 }); this.noise(0.03, { f: 1400, q: 4, peak: 0.05 }); }
  static(d = 0.35, peak = 0.2) { this.noise(d, { f: 3000, q: 0.5, peak: peak * 0.7 }); this.noise(d * 0.6, { type: 'highpass', f: 6000, peak: peak * 0.25 }); }
  // 메시지 수신: 짧은 무전 잡음(스켈치) + 작은 스피커로 나오는 낮은 신호음 하나
  ping() {
    this.noise(0.06, { f: 1900, q: 1.4, peak: 0.07 });
    this.tone(760, 0.12, { type: 'triangle', peak: 0.035, at: 0.06, lp: 1600, a: 0.01 });
  }
  // 바른 보고: 신호가 잡히며 지직거림이 가라앉고, 장비 릴레이가 '철컥'
  ok() {
    this.noise(0.4, { f: 4200, q: 0.8, peak: 0.06, a: 0.01, f2: 700 });
    this.noise(0.05, { type: 'lowpass', f: 220, q: 1, peak: 0.3, at: 0.32 });
    this.noise(0.025, { f: 2600, q: 3, peak: 0.06, at: 0.32 });
  }
  // 오보: 낮게 '부-' 하는 오류음 두 번
  bad() { for (const at of [0, 0.24]) this.tone(150, 0.16, { type: 'square', peak: 0.045, lp: 600, at, a: 0.01 }); }
  heartbeat() { this.tone(58, 0.16, { peak: 0.35, slide: 40 }); this.tone(52, 0.2, { peak: 0.25, at: 0.22, slide: 36 }); }

  // ───────── 건물 소리
  // 문 두드리는 소리: 나무판 울림 + 낮은 쿵, 간격은 사람 손처럼 조금씩 다르게
  knock() {
    let at = 1;
    for (let i = 0; i < 3; i++) {
      this.noise(0.07, { f: 280, q: 2.5, peak: 0.7, at, rev: 0.35 }); this.tone(105, 0.09, { peak: 0.3, at, slide: 70, rev: 0.3 });
      at += 0.28 + Math.random() * 0.08;
    }
  }
  // 복도 발소리: 뒤꿈치 쿵 + 바닥 긁힘, 점점 가까워진다
  footstep(at, peak, rev = 0.4) {
    this.noise(0.08, { type: 'lowpass', f: 380, q: 1, peak, at, rev });
    this.noise(0.05, { f: 2400, q: 1, peak: peak * 0.18, at: at + 0.03, rev });
  }
  steps() { for (let i = 0; i < 8; i++) this.footstep(i * 0.6 + Math.random() * 0.07, 0.12 + i * 0.035); }
  ring() { for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) for (const f of [440, 480]) this.tone(f, 0.4, { peak: 0.035, at: r * 2.2 + k * 0.5, a: 0.01, lp: 2200, rev: 0.25 }); }
  whisper() { for (let i = 0; i < 5; i++) this.noise(0.35, { f: 2400 + Math.random() * 1600, q: 6, peak: 0.1, at: i * 0.3, f2: 1200, rev: 0.4 }); }
  // 공포 효과음: 폭발음 대신 날카롭게 긁는 현악 화음
  sting() {
    for (const [f, d] of [[233, 0], [247, 8], [262, -6], [349, 4], [370, -10], [494, 6]]) this.tone(f, 1.9, { type: 'sawtooth', peak: 0.035, a: 0.015, lp: 2600, detune: d, rev: 0.3 });
    this.tone(46, 1.6, { peak: 0.22, a: 0.02, slide: 38 });
  }
  cue(kind) {
    const at = 0.2 + Math.random() * 0.6;
    if (kind === 'figure') for (let i = 0; i < 4; i++) this.footstep(at + i * 0.7, 0.07, 0.6);
    else if (kind === 'light') { for (let i = 0; i < 3; i++) this.tone(120, 0.06, { type: 'sawtooth', peak: 0.04, at: at + i * 0.13, lp: 700 }); }
    else if (kind === 'camera') this.noise(0.25, { f: 4200, q: 2, peak: 0.06, at });
    else if (kind === 'moved') { // 문 경첩 삐걱임
      const ac = this.ac; if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(62, t); o.frequency.linearRampToValueAtTime(78, t + 0.4); o.frequency.linearRampToValueAtTime(55, t + 0.9);
      const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 1100; fl.Q.value = 9; o.connect(fl);
      this.out(fl, t, 0.15, 0.06, 0.8, 0.4); o.start(t); o.stop(t + 1.1);
    } else { this.noise(0.12, { type: 'lowpass', f: 260, q: 1, peak: 0.12, at, rev: 0.5 }); this.noise(0.08, { type: 'lowpass', f: 300, q: 1, peak: 0.06, at: at + 0.17, rev: 0.5 }); }
  }
  // 감시실 문손잡이를 누가 밖에서 돌린다: 금속 걸쇠가 덜컥거리고 문짝이 틀에 부딪힌다
  handle() {
    let at = 0.3;
    for (let i = 0; i < 7; i++) {
      this.noise(0.03, { f: 2300 + Math.random() * 600, q: 5, peak: 0.16, at, rev: 0.15 });
      this.noise(0.05, { type: 'lowpass', f: 240, q: 1, peak: i % 3 === 2 ? 0.35 : 0.12, at: at + 0.01, rev: 0.2 });
      at += i === 3 ? 0.55 : 0.09 + Math.random() * 0.06;
    }
  }
  // 바로 뒤에서 들리는 느린 숨(잔향 없이 가깝게)
  breath() {
    for (const [at, d] of [[0, 1.1], [1.6, 1.4]]) {
      this.noise(d, { f: 900, q: 0.9, peak: 0.09, a: d * 0.45, at });
      this.noise(d * 0.8, { type: 'highpass', f: 3500, peak: 0.02, a: d * 0.4, at });
    }
  }
  // 화면 속에 잠깐 비친 순간: 크지 않게 '쿵' 하고 현이 짧게 긁힌다
  glimpse() {
    this.tone(48, 0.7, { peak: 0.3, a: 0.01, slide: 36 });
    this.noise(0.06, { type: 'lowpass', f: 300, q: 1, peak: 0.25 });
    for (const [f, d] of [[466, 0], [494, 9], [523, -7]]) this.tone(f, 0.9, { type: 'sawtooth', peak: 0.022, a: 0.01, lp: 3000, detune: d, rev: 0.4 });
  }
  // 지켜보는 화면 속 인물이 한 걸음 다가올 때
  step() { this.footstep(0, 0.3, 0.25); }
  // 게임 오버: 낮은 드론이 점점 밝아지며 차오른다
  riser(d = 2) {
    const ac = this.ac; if (!ac) return; const t = ac.currentTime;
    const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 2; fl.frequency.setValueAtTime(180, t); fl.frequency.exponentialRampToValueAtTime(2400, t + d);
    for (const [f, dt] of [[41, 0], [41, 12], [61.7, -8]]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; o.connect(fl); o.start(t); o.stop(t + d + 0.2); }
    this.out(fl, t, d * 0.9, 0.16, 0.25);
    this.noise(d, { f: 500, q: 3, peak: 0.06, a: d * 0.9, f2: 3500 });
  }
  cut() { this.noise(0.05, { f: 3000, q: 0.4, peak: 0.45 }); }

  // ───────── 비명: 성대(톱니파) → 목소리 공명(포먼트) → 찢어지는 왜곡 → 방 잔향
  scream(at = 0, dur = 1.9) {
    const ac = this.ac; if (!ac) return; const t = ac.currentTime + at;
    if (!this.dist) { const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(x * 5); } this.dist = c; }
    const ws = ac.createWaveShaper(); ws.curve = this.dist; ws.oversample = '4x';
    const bus = ac.createGain(); bus.gain.value = 0.32;
    // 높은 비명 모음('이-아')의 공명대
    for (const [f, q, g] of [[1350, 6, 1], [2500, 8, 0.85], [3600, 9, 0.6], [5200, 10, 0.35]]) {
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(f * 1.08, t); bp.frequency.linearRampToValueAtTime(f * 0.92, t + dur); bp.Q.value = q;
      const gg = ac.createGain(); gg.gain.value = g * 2.4; bus.connect(bp).connect(gg).connect(ws);
    }
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 600; ws.connect(hp);
    const pk = ac.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 3200; pk.Q.value = 1.2; pk.gain.value = 6; hp.connect(pk);
    const env = ac.createGain();
    env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(0.8, t + 0.03); env.gain.setValueAtTime(0.8, t + dur * 0.6); env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    pk.connect(env).connect(this.master);
    const r = ac.createGain(); r.gain.value = 0.3; env.connect(r).connect(this.rev);
    // 음높이: 순식간에 날카롭게 치솟아 떨리다가 갈라지며 내려온다
    const lfo = ac.createOscillator(); lfo.frequency.value = 9; const lg = ac.createGain(); lg.gain.value = 70; lfo.connect(lg);
    const jit = ac.createOscillator(); jit.type = 'square'; jit.frequency.value = 37; const jg = ac.createGain(); jg.gain.value = 30; jit.connect(jg);
    const voices = [[0, 'sawtooth', 1], [16, 'sawtooth', 1], [-13, 'sawtooth', 1], [1200, 'triangle', 0.35]];
    for (const [d, type, v] of voices) {
      const o = ac.createOscillator(); o.type = type; o.detune.value = d; const og = ac.createGain(); og.gain.value = v;
      o.frequency.setValueAtTime(820, t); o.frequency.exponentialRampToValueAtTime(1900, t + 0.07);
      o.frequency.linearRampToValueAtTime(1720, t + dur * 0.55); o.frequency.exponentialRampToValueAtTime(1150, t + dur);
      lg.connect(o.frequency); jg.connect(o.frequency); o.connect(og).connect(bus); o.start(t); o.stop(t + dur + 0.05);
    }
    lfo.start(t); jit.start(t); lfo.stop(t + dur + 0.05); jit.stop(t + dur + 0.05);
    // 갈라지는 숨소리(높은 대역)
    const s = ac.createBufferSource(); s.buffer = this.nb; const nh = ac.createBiquadFilter(); nh.type = 'highpass'; nh.frequency.value = 2500;
    const ng = ac.createGain(); ng.gain.value = 0.7; s.connect(nh).connect(ng).connect(bus); s.start(t, Math.random()); s.stop(t + dur);
  }
  // 정전: 형광등 안정기가 '퉁' 하고 꺼지며 웅웅거림이 아래로 꺼져 내려간다
  powerDown() {
    if (!this.ac) return;
    this.noise(0.08, { type: 'lowpass', f: 200, q: 1, peak: 0.5, rev: 0.4 });
    this.tone(120, 0.9, { type: 'sawtooth', peak: 0.08, slide: 30, lp: 500, a: 0.005 });
    this.tone(60, 1.2, { peak: 0.12, slide: 22 });
    this.noise(0.3, { f: 5000, q: 1, peak: 0.05, f2: 800 });
    this.duck(0, 0.15);
  }
  // 전기가 돌아온다: 릴레이 '철컥' → 안정기가 떨며 켜지고 방 소리가 되살아난다
  powerUp() {
    if (!this.ac) return;
    this.noise(0.04, { type: 'lowpass', f: 260, q: 1, peak: 0.45, rev: 0.3 }); this.noise(0.02, { f: 3000, q: 3, peak: 0.12 });
    for (let i = 0; i < 4; i++) this.tone(120, 0.06, { type: 'sawtooth', peak: 0.05, at: 0.08 + i * 0.09 + Math.random() * 0.04, lp: 900 });
    this.tone(40, 0.6, { peak: 0.1, slide: 60, at: 0.1, a: 0.2 });
    this.ac && this.amb.gain.setTargetAtTime(1, this.ac.currentTime + 0.4, 0.3);
  }
  // 손바닥이 렌즈를 '쾅' 친다: 둔탁한 충격 + 젖은 살갗 소리 + 플라스틱 하우징 울림
  slap() {
    this.noise(0.12, { type: 'lowpass', f: 220, q: 1.2, peak: 0.9 });
    this.tone(70, 0.35, { peak: 0.5, slide: 38, a: 0.002 });
    this.noise(0.07, { f: 1400, q: 1.2, peak: 0.35, a: 0.002 });
    this.noise(0.25, { f: 900, q: 6, peak: 0.08, at: 0.01, rev: 0.4 });
  }
  // 녹슨 경첩이 천천히 삐걱이며 문이 열린다
  creak(dur = 1.6) {
    const ac = this.ac; if (!ac) return; const t = ac.currentTime;
    for (let i = 0; i < 3; i++) { const o = ac.createOscillator(); o.type = 'sawtooth'; const f0 = 180 + i * 70 + Math.random() * 40; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 1.5, t + dur * 0.4); o.frequency.linearRampToValueAtTime(f0 * 0.8, t + dur);
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900 + i * 400; bp.Q.value = 6; o.connect(bp); this.out(bp, t, dur * 0.3, 0.05, dur, 0.35); o.start(t); o.stop(t + dur + 0.1); }
  }
  // 문을 쾅 닫고 잠금쇠를 돌린다
  slam() {
    this.noise(0.18, { type: 'lowpass', f: 180, q: 1, peak: 1 });
    this.tone(55, 0.4, { peak: 0.5, slide: 35, a: 0.002 });
    this.noise(0.04, { f: 3200, q: 4, peak: 0.25, at: 0.32 }); this.noise(0.05, { f: 2200, q: 5, peak: 0.22, at: 0.4 });
  }
  // 손이 렌즈를 긁으며 미끄러져 내려간다
  squeak(dur = 1.2) {
    const ac = this.ac; if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(700, t); o.frequency.linearRampToValueAtTime(520, t + dur * 0.4); o.frequency.linearRampToValueAtTime(820, t + dur);
    const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 2200; fl.Q.value = 5; o.connect(fl);
    this.out(fl, t, 0.1, 0.03, dur); o.start(t); o.stop(t + dur + 0.1);
    this.noise(dur, { f: 1800, q: 2, peak: 0.04, a: 0.1 });
  }
  // 어둠 속, 등 뒤에서 다가오는 맨발 발소리(잔향 없이 점점 가깝게, 마지막 한 걸음은 바로 뒤)
  stepsBehind(n = 6, gap = 0.55) {
    for (let i = 0; i < n; i++) {
      const at = i * gap * (1 - i * 0.04), p = 0.05 + (i / (n - 1)) * 0.28;
      this.noise(0.07, { type: 'lowpass', f: 320, q: 1, peak: p, at, rev: 0.12 * (1 - i / n) });
      this.noise(0.04, { f: 1500, q: 1.5, peak: p * 0.25, at: at + 0.02 });
    }
  }
  // 목이 돌아가는 소리: 뼈가 뚝뚝 꺾이고 낮게 그르렁거린다
  neck() {
    for (let i = 0; i < 5; i++) this.noise(0.015, { f: 1800 + Math.random() * 1500, q: 3, peak: 0.25, at: i * 0.07 + Math.random() * 0.03 });
    const ac = this.ac; if (!ac) return; const t = ac.currentTime + 0.3;
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(70, t + 1.6);
    const lfo = ac.createOscillator(); lfo.frequency.value = 23; const lg = ac.createGain(); lg.gain.value = 18; lfo.connect(lg).connect(o.frequency);
    const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 600; fl.Q.value = 2; o.connect(fl);
    this.out(fl, t, 0.3, 0.12, 1.4, 0.2); o.start(t); lfo.start(t); o.stop(t + 1.8); lfo.stop(t + 1.8);
  }
  // 나이트메어: 카메라를 돌리는 동안 나는 작은 모터 소리(지잉)
  servo(on) {
    if (!this.ac) return;
    if (!this.sv) {
      const o = this.ac.createOscillator(), o2 = this.ac.createOscillator(), f = this.ac.createBiquadFilter(), g = this.ac.createGain();
      o.type = 'sawtooth'; o.frequency.value = 118; o2.type = 'square'; o2.frequency.value = 237; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.2; g.gain.value = 0;
      o.connect(f); o2.connect(f); f.connect(g); g.connect(this.master); o.start(); o2.start(); this.sv = { g, on: false };
    }
    if (this.sv.on === on) return; this.sv.on = on;
    this.sv.g.gain.setTargetAtTime(on ? 0.018 : 0, this.ac.currentTime, on ? 0.02 : 0.06);
    if (!on) this.noise(0.03, { f: 1800, q: 3, peak: 0.03 }); // 멈출 때 '탁'
  }
  play(id) { if (typeof this[id] === 'function') this[id](); }
}
