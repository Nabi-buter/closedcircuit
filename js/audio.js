// 절차적 사운드: 외부 파일 없이 Web Audio로 생성한다.
export class Sound {
  constructor() { this.ac = null; this.vol = 0.8; this.tension = 0; this.hb = 0; }

  init() {
    if (this.ac) { this.ac.resume && this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ac = new AC(); } catch (e) { return; }
    const ac = this.ac, len = ac.sampleRate * 2;
    this.master = ac.createGain(); this.master.gain.value = this.vol; this.master.connect(ac.destination);
    this.nb = ac.createBuffer(1, len, ac.sampleRate);
    const d = this.nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.bb = ac.createBuffer(1, len, ac.sampleRate);
    const b = this.bb.getChannelData(0); let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
    this.ambient();
  }

  ambient() {
    const ac = this.ac;
    const room = ac.createBufferSource(); room.buffer = this.bb; room.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
    const g = ac.createGain(); g.gain.value = 0.55; room.connect(lp).connect(g).connect(this.master); room.start();
    for (const [f, v] of [[60, 0.03], [120, 0.018], [180, 0.009], [300, 0.004]]) {
      const o = ac.createOscillator(); o.frequency.value = f; const gg = ac.createGain(); gg.gain.value = v; o.connect(gg).connect(this.master); o.start();
    }
    const w = ac.createOscillator(); w.frequency.value = 7600; const wg = ac.createGain(); wg.gain.value = 0.002; w.connect(wg).connect(this.master); w.start();
    this.tg = ac.createGain(); this.tg.gain.value = 0;
    const tl = ac.createBiquadFilter(); tl.type = 'lowpass'; tl.frequency.value = 360; tl.connect(this.tg).connect(this.master);
    for (const f of [55, 55.7, 77.8]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(tl); o.start(); }
  }

  setVol(v) { this.vol = v; if (this.master) this.master.gain.setTargetAtTime(v, this.ac.currentTime, 0.05); }
  setTension(x) { this.tension = x; if (this.tg) this.tg.gain.setTargetAtTime(x * x * 0.08, this.ac.currentTime, 0.8); }
  tick(dt) {
    if (!this.ac || this.tension < 0.55) return;
    this.hb -= dt;
    if (this.hb <= 0) { this.heartbeat(); this.hb = 1.3 - this.tension * 0.6; }
  }

  out(node, t, a, peak, dec) {
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
    node.connect(g).connect(this.master);
  }
  noise(dur, { type = 'bandpass', f = 1800, q = 0.7, peak = 0.3, a = 0.005, at = 0, f2 } = {}) {
    if (!this.ac) return;
    const ac = this.ac, t = ac.currentTime + at, s = ac.createBufferSource(); s.buffer = this.nb;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + dur);
    s.connect(fl); this.out(fl, t, a, peak, dur); s.start(t, Math.random()); s.stop(t + a + dur + 0.05);
  }
  tone(f, dur, { type = 'sine', peak = 0.2, a = 0.005, at = 0, slide } = {}) {
    if (!this.ac) return;
    const ac = this.ac, t = ac.currentTime + at, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + a + dur);
    this.out(o, t, a, peak, dur); o.start(t); o.stop(t + a + dur + 0.05);
  }

  click() { this.tone(1900, 0.025, { type: 'square', peak: 0.04 }); this.noise(0.12, { f: 3200, peak: 0.1 }); }
  static(d = 0.35, peak = 0.2) { this.noise(d, { f: 2600, q: 0.3, peak }); }
  ping() { this.tone(880, 0.22, { peak: 0.06 }); this.tone(1320, 0.3, { peak: 0.05, at: 0.09 }); }
  ok() { this.tone(520, 0.15, { peak: 0.06 }); this.tone(780, 0.25, { peak: 0.05, at: 0.1 }); }
  bad() { this.tone(110, 0.32, { type: 'square', peak: 0.05 }); this.tone(104, 0.32, { type: 'square', peak: 0.04 }); }
  heartbeat() { this.tone(58, 0.16, { peak: 0.35, slide: 40 }); this.tone(52, 0.2, { peak: 0.25, at: 0.22, slide: 36 }); }
  knock() { for (let i = 0; i < 3; i++) { this.noise(0.16, { type: 'lowpass', f: 200, q: 3, peak: 0.9, at: 1 + i * 0.34 }); this.tone(72, 0.14, { peak: 0.3, at: 1 + i * 0.34 }); } }
  steps() { for (let i = 0; i < 8; i++) this.noise(0.1, { type: 'lowpass', f: 260, q: 1.5, peak: 0.25 + i * 0.05, at: i * 0.62 + Math.random() * 0.08 }); }
  ring() { for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) { this.tone(440, 0.4, { peak: 0.04, at: r * 2.2 + k * 0.5, a: 0.01 }); this.tone(480, 0.4, { peak: 0.04, at: r * 2.2 + k * 0.5, a: 0.01 }); } }
  whisper() { for (let i = 0; i < 5; i++) this.noise(0.35, { f: 2400 + Math.random() * 1600, q: 6, peak: 0.12, at: i * 0.3, f2: 1200 }); }
  sting() {
    this.noise(1.6, { type: 'lowpass', f: 6000, q: 0.5, peak: 0.6, f2: 200 });
    for (const f of [61, 64.7, 92, 131]) this.tone(f, 2.4, { type: 'sawtooth', peak: 0.12, a: 0.02 });
  }
  // 지켜보는 화면 속 인물이 한 걸음 다가올 때: 둔탁한 발소리 하나
  step() { this.noise(0.12, { type: 'lowpass', f: 180, q: 1.8, peak: 0.32 }); this.tone(64, 0.1, { peak: 0.12 }); }
  // 게임 오버: 점점 차오르는 저음 + 고음 긁힘
  riser(d = 2) {
    for (const f of [41, 43.5, 58]) this.tone(f, d, { type: 'sawtooth', peak: 0.1, a: d * 0.9, slide: f * 1.5 });
    this.noise(d, { f: 400, q: 4, peak: 0.12, a: d * 0.9, f2: 3200 });
  }
  // 점프 스케어: 찢어지는 비명 같은 소음 + 몸을 울리는 저음
  scream() {
    this.noise(1.3, { f: 2600, q: 3, peak: 0.85, a: 0.008, f2: 900 });
    this.noise(1.0, { f: 5200, q: 6, peak: 0.45, a: 0.008, f2: 1800 });
    this.noise(1.6, { type: 'lowpass', f: 900, q: 0.7, peak: 0.9, a: 0.005, f2: 80 });
    for (const f of [740, 783, 1046, 1108]) this.tone(f, 0.9, { type: 'sawtooth', peak: 0.07, a: 0.01, slide: f * 0.55 });
    for (const f of [36, 38]) this.tone(f, 1.8, { type: 'square', peak: 0.25, a: 0.01, slide: 28 });
  }
  cut() { this.noise(0.05, { f: 3000, q: 0.4, peak: 0.5 }); }
  cue(kind) {
    const at = 0.2 + Math.random() * 0.6;
    if (kind === 'figure') for (let i = 0; i < 4; i++) this.noise(0.09, { type: 'lowpass', f: 220, q: 1.5, peak: 0.12, at: at + i * 0.7 });
    else if (kind === 'light') { for (let i = 0; i < 3; i++) this.tone(120, 0.06, { type: 'sawtooth', peak: 0.05, at: at + i * 0.13 }); }
    else if (kind === 'camera') this.noise(0.25, { f: 4200, q: 2, peak: 0.08, at });
    else if (kind === 'moved') { this.tone(190, 0.9, { type: 'triangle', peak: 0.035, at, a: 0.2, slide: 140 }); this.noise(0.6, { f: 900, q: 8, peak: 0.05, at, f2: 600 }); }
    else { this.noise(0.2, { type: 'lowpass', f: 300, q: 2, peak: 0.25, at }); this.tone(90, 0.15, { peak: 0.1, at }); }
  }
  play(id) { if (typeof this[id] === 'function') this[id](); }
}
