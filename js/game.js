// 한 밤의 근무 세션: 시간 진행, 스크립트 이벤트, 이상 현상 생성/판정, 승패.
import { NIGHTS } from './config.js';
import { ROOMS } from './rooms.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class Session {
  constructor(n, hooks, speed = 1) {
    this.cfg = NIGHTS[n - 1]; this.n = n; this.hooks = hooks; this.speed = speed;
    this.t = 0; this.cams = [...this.cfg.cams]; this.cur = 0;
    this.anoms = new Map(); // roomIndex → anomaly
    this.next = this.cfg.grace;
    this.events = this.cfg.events.map((e) => ({ ...e }));
    this.stats = { found: 0, wrong: 0, spawned: 0 };
    this.integrity = 100; // 신호 무결성(%)
    this.done = false;
  }
  get hour() { return Math.min(6, (this.t / this.cfg.duration) * 6); }
  get room() { return this.cams[this.cur]; }
  get I() { return { drain: 0.06, per: 0.3, restore: 11, wrong: 10, ...this.cfg.integrity }; }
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
    const lim = this.cfg.figureLimit;
    for (const an of this.anoms.values()) {
      if (an.kind !== 'figure') continue;
      // 지켜보고 있으면 더 빨리 다가온다
      if (lim) an.p = Math.min(1, an.p + (dt * this.speed / lim) * (an.cam === this.room ? this.cfg.watchMul ?? 2.4 : 1));
      if (lim && an.p >= 1) return this.fail('figure', an.cam);
    }
    // 신호 무결성: 평소에도 조금씩, 방치된 이상 현상 수에 비례해 더 빨리 떨어진다
    const I = this.I;
    this.integrity = Math.max(0, this.integrity - dt * this.speed * (I.drain + I.per * this.anoms.size));
    if (this.integrity <= 0) return this.fail('integrity', this.room);
    if (this.anoms.size >= this.cfg.maxActive) return this.fail('overload', this.room);
    if (this.t >= this.cfg.duration) { this.done = true; this.hooks.win(this.summary()); }
  }

  fire(e) {
    const k = this.hooks;
    if (e.msg) k.msg(e.msg[0], e.msg[1]);
    if (e.sfx) k.sfx(e.sfx);
    if (e.force) this.spawn(e.force.cam, e.force.kind);
    if (e.flicker) k.flicker(e.flicker);
    if (e.ghost) k.ghost && k.ghost(e);
    if (e.addCam != null && !this.cams.includes(e.addCam)) { this.cams.push(e.addCam); k.camsChanged(e.addCam); }
  }

  // 방에서 가능한 이상 현상 후보를 종류별로 모은다
  options(ri) {
    const r = ROOMS[ri], o = {};
    const add = (kind, a) => { (o[kind] ||= []).push(a); };
    r.objects.forEach((x) => { if (x.miss) add('missing', { target: x.id }); if (x.alt) add('moved', { target: x.id }); });
    r.extras.forEach((x) => add('extra', { target: x.id }));
    r.figures.forEach((_, i) => add('figure', { target: i }));
    if (r.lights.length) add('light', { target: 0 });
    for (const v of ['mirror', 'tear', 'clock']) add('camera', { target: 0, variant: v });
    return o;
  }

  spawn(forceCam, forceKind) {
    let cam = forceCam;
    if (cam == null) {
      const free = this.cams.filter((c) => !this.anoms.has(c));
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
    const an = { cam, kind, ...pick(opts[kind]), t0: this.t, p: 0 };
    if (an.variant === 'clock') an.frozen = this.hour;
    this.anoms.set(cam, an); this.stats.spawned++;
    this.hooks.spawned && this.hooks.spawned(an);
  }

  report(cam, kind) {
    const an = this.anoms.get(cam);
    if (an && an.kind === kind) { this.anoms.delete(cam); this.stats.found++; this.integrity = Math.min(100, this.integrity + this.I.restore); return true; }
    this.stats.wrong++; this.integrity = Math.max(0, this.integrity - this.I.wrong); return false;
  }

  fail(reason, cam) { this.done = true; this.hooks.fail(reason, cam, this.summary()); }
  summary() {
    const s = this.stats, missed = this.anoms.size;
    return { n: this.n, ...s, missed, score: Math.max(0, s.found * 100 - s.wrong * 35 - missed * 60) };
  }
}
