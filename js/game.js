// 한 밤의 근무 세션: 시간 진행, 스크립트 이벤트, 이상 현상 생성/판정, 승패.
import { NIGHTS } from './config.js';
import { ROOMS } from './rooms.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const SEC = ROOMS.findIndex((r) => r.id === 'security');

export class Session {
  constructor(n, hooks, speed = 1) {
    this.cfg = NIGHTS[n - 1]; this.n = n; this.hooks = hooks; this.speed = speed;
    this.t = 0; this.cams = [...this.cfg.cams]; this.cur = 0;
    this.anoms = new Map(); // roomIndex → anomaly
    this.next = this.cfg.grace;
    this.events = this.cfg.events.map((e) => ({ ...e }));
    this.forced = []; // 대본에 정해진(아직 나타나지 못한) 이상 현상
    this.stats = { found: 0, wrong: 0, spawned: 0 };
    this.integrity = 100; // 신호 무결성(%)
    // 감시실 침입(나이트메어): 그것이 감시실 문을 열고 들어온다. CAM 00을 보면서 문을 잠가야 한다
    this.intr = null; this.intrT = this.cfg.intrude ? this.cfg.intrude.first : Infinity; this.lockCd = 0;
    this.done = false;
  }
  get hour() { return Math.min(6, (this.t / this.cfg.duration) * 6); }
  get room() { return this.cams[this.cur]; }
  get I() { return { drain: 0.06, per: 0.3, restore: 11, wrong: 0.05, ...this.cfg.integrity }; }
  // 긴장도(심장 박동 등)는 무결성으로만 판단한다: 이상 현상이 생긴 순간을 소리로 들키지 않게
  get tension() { return Math.max(0, Math.min(1, (75 - this.integrity) / 60)); }

  update(dt) {
    if (this.done) return;
    this.t += dt * this.speed;
    const h = this.hour;
    for (const e of this.events) if (!e.done && h >= e.at) { e.done = true; this.fire(e); }
    this.next -= dt * this.speed;
    if (this.next <= 0) {
      this.spawn();
      const p = this.t / this.cfg.duration, [a, b] = this.cfg.spawn;
      this.next = rnd(a, b) * (1 - 0.35 * p);
    }
    // 정해진 이상 현상: 이미 다른 이상이 있는 카메라를 덮어쓰지 않는다(바르게 보고했는데 그 사이 바뀌어 오보가 되는 일이 없게)
    if (!this.hold) this.forced = this.forced.filter((f) => (this.anoms.has(f.cam) || (this.intr && f.cam === SEC) ? true : (this.spawn(f.cam, f.kind, f.target), false)));
    const lim = this.cfg.figureLimit, [w0, w1] = this.cfg.watchVanish ?? [1.5, 2.5];
    for (const an of [...this.anoms.values()]) {
      if (an.kind !== 'figure') continue;
      // 보고서를 쓰거나 보고를 확인하는 동안에는 멈춘다(바르게 보고했는데 그 사이 튀어나와 오보가 되는 일이 없게)
      if (this.hold) continue;
      const dts = dt * this.speed, watched = an.cam === this.room && (!this.hooks.sees || this.hooks.sees(an)); // 나이트메어: 카메라를 돌려 화면 밖에 두면 보지 않는 것
      if (an.vanish != null) { // 사라진 뒤 잠깐의 정적, 그리고 화면 앞에 튀어나온다
        an.vanish -= dts;
        if (an.vanish <= 0) this.scare(an, false);
        continue;
      }
      if (watched) { // 지켜보는 동안에는 다가오지 않는다. 대신 너무 오래 보고 있으면 사라진다
        an.w = (an.w ?? 0) + dts; an.wl ??= rnd(w0, w1);
        if (an.w >= an.wl) { an.vanish = rnd(0.9, 1.6); this.hooks.figureGone && this.hooks.figureGone(an); }
      } else if (lim) { // 보지 않는 사이에 다가온다(눈을 돌리면 지켜본 시간은 천천히 줄어든다)
        an.w = Math.max(0, (an.w ?? 0) - dts * 0.5);
        an.p = Math.min(1, an.p + dts / lim);
        if (an.p >= 1) this.scare(an, true);
      }
    }
    if (this.done) return;
    this.lockCd = Math.max(0, this.lockCd - dt);
    const C = this.cfg.intrude;
    if (C && !this.hold) {
      const dts = dt * this.speed;
      if (!this.intr) {
        this.intrT -= dts;
        if (this.intrT <= 0) { // 감시실에 다른 이상이 있으면 조금 뒤로 미룬다(문 이상과 겹치지 않게)
          if (this.anoms.has(SEC) || (this.hooks.secBusy && this.hooks.secBusy())) this.intrT = 6; // 감시실 연출과 겹치지 않게
          else { this.intr = { p: 0, mid: false }; this.hooks.intrude && this.hooks.intrude('start'); }
        }
      } else {
        this.intr.p = Math.min(1, this.intr.p + dts / C.time);
        if (this.intr.p > 0.55 && !this.intr.mid) { this.intr.mid = true; this.hooks.intrude && this.hooks.intrude('mid'); }
        if (this.intr.p >= 1) {
          this.intr = null; this.intrT = rnd(...C.every); this.stats.scares = (this.stats.scares ?? 0) + 1;
          this.integrity = Math.max(0, this.integrity - C.hit);
          this.hooks.intrude && this.hooks.intrude('fail');
        }
      }
    }
    // 신호 무결성: 평소에도 조금씩, 방치된 이상 현상 수에 비례해 더 빨리 떨어진다
    const I = this.I;
    this.integrity = Math.max(0, this.integrity - dt * this.speed * (I.drain + (this.wrongDrain ?? 0) + I.per * this.anoms.size));
    if (this.integrity <= 0) return this.fail('integrity', this.room);
    if (this.anoms.size >= this.cfg.maxActive) return this.fail('overload', this.room);
    if (this.t >= this.cfg.duration) { this.done = true; this.hooks.win(this.summary()); }
  }

  fire(e) {
    const k = this.hooks;
    if (e.msg) k.msg(e.msg[0], e.msg[1]);
    if (e.sfx) k.sfx(e.sfx);
    if (e.force) this.forced.push(e.force); // 그 카메라가 비고 보고 중이 아닐 때 나타난다(아래 update)
    if (e.flicker) k.flicker(e.flicker);
    if (e.ghost) k.ghost && k.ghost(e);
    if (e.addCam != null && !this.cams.includes(e.addCam)) { this.cams.push(e.addCam); k.camsChanged(e.addCam); }
  }

  // 방에서 가능한 이상 현상 후보를 종류별로 모은다
  options(ri) {
    const r = ROOMS[ri], o = {};
    const add = (kind, a) => { (o[kind] ||= []).push(a); };
    const nm = !!this.cfg.nightmare; // nm: 나이트메어에서만(카메라를 돌려야 보이는 곳)
    r.objects.forEach((x) => { if (x.nm && !nm) return; if (x.miss) add('missing', { target: x.id }); if (x.alt) add('moved', { target: x.id }); if (x.tint && nm) add('color', { target: x.id }); if (nm && x.size !== false && (x.miss || x.alt)) add('size', { target: x.id, k: Math.random() < 0.5 ? (this.cfg.sizeK ?? [1.4, 0.62])[0] : (this.cfg.sizeK ?? [1.4, 0.62])[1] }); });
    if (nm) (r.trails || r.figures).forEach((_, i) => add('trace', { target: i })); // 그것이 지나간 길을 따라 난 발자국
    r.extras.forEach((x) => { if (!x.nm || nm) add('extra', { target: x.id }); });
    r.figures.forEach((_, i) => add('figure', { target: i }));
    if (r.lights.length) add('light', { target: 0 });
    for (const v of ['mirror', 'tear', 'clock']) add('camera', { target: 0, variant: v });
    return o;
  }

  spawn(forceCam, forceKind, forceTarget) {
    let cam = forceCam;
    if (cam == null) {
      const free = this.cams.filter((c) => !this.anoms.has(c) && !(this.intr && c === SEC));
      if (!free.length) return;
      cam = pick(free);
      // 지금 보고 있는 화면에서 갑자기 바뀌는 일은 드물게
      if (cam === this.room && free.length > 1 && Math.random() < 0.85) cam = pick(free.filter((c) => c !== this.room));
    } else if (this.anoms.has(cam)) this.anoms.delete(cam);
    const opts = this.options(cam);
    let kind = forceKind;
    if (!kind) {
      const w = Object.entries(this.cfg.kinds).filter(([k]) => opts[k]);
      let r = Math.random() * w.reduce((s, x) => s + x[1], 0);
      kind = w[w.length - 1][0];
      for (const [k, v] of w) if ((r -= v) <= 0) { kind = k; break; }
    }
    if (!opts[kind]) return;
    const an = { cam, kind, ...(opts[kind].find((o) => forceTarget != null && o.target === forceTarget) || pick(opts[kind])), t0: this.t, p: 0 };
    if (an.variant === 'clock') an.frozen = this.hour;
    this.anoms.set(cam, an); this.stats.spawned++;
    this.hooks.spawned && this.hooks.spawned(an);
  }

  // 인물이 화면 앞에 튀어나온다: 게임 오버 대신 신호 무결성이 크게 떨어지고 그 인물은 사라진다
  scare(an, hijack) {
    this.anoms.delete(an.cam); this.stats.scares = (this.stats.scares ?? 0) + 1;
    this.integrity = Math.max(0, this.integrity - (this.cfg.scareHit ?? 30));
    this.hooks.scare && this.hooks.scare(an.cam, hijack);
  }
  report(cam, kind) {
    const an = this.anoms.get(cam);
    if (an && an.kind === kind) { this.anoms.delete(cam); this.stats.found++; this.integrity = Math.min(100, this.integrity + this.I.restore); return true; }
    // 오보는 무결성을 바로 깎지 않는다. 대신 그날 밤 기본 감소 속도가 빨라진다(쌓인다)
    this.stats.wrong++; this.wrongDrain = (this.wrongDrain ?? 0) + this.I.wrong; return false;
  }

  // 문 잠금: 침입 중이고 감시실(CAM 00)을 보고 있을 때만 잠긴다. 아무것도 없을 때 누르면 잠깐 다시 누를 수 없다
  lock() {
    if (this.lockCd > 0) return 'cool';
    if (!this.intr) { this.lockCd = 3; return 'none'; }
    if (this.room !== SEC) return 'far';
    this.intr = null; this.intrT = rnd(...this.cfg.intrude.every); this.stats.locks = (this.stats.locks ?? 0) + 1; return 'ok';
  }
  fail(reason, cam) { this.done = true; this.hooks.fail(reason, cam, this.summary()); }
  summary() {
    const s = this.stats, missed = this.anoms.size;
    return { n: this.n, ...s, missed, score: Math.max(0, s.found * 100 - s.wrong * 35 - missed * 60) };
  }
}
