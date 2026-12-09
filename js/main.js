// 화면 흐름(타이틀 → 브리핑 → 근무 → 결과), 입력, HUD를 묶는 진입점.
import { NIGHTS, CATEGORIES, ENDING, FAIL_TEXT } from './config.js';
import { ROOMS } from './rooms.js';
import { Feed } from './feed.js';
import { Sound } from './audio.js';
import { Session } from './game.js';
import { load, save } from './save.js';

const $ = (s) => document.querySelector(s);
const data = load();
const snd = new Sound(); snd.vol = data.settings.volume;
const feed = new Feed();
const SPEED = Number(new URLSearchParams(location.search).get('speed')) || 1;

let mode = 'title'; // title | brief | play | report | pause | dying | result
let sess = null, nightN = 1, clock = 0, last = performance.now();
// 감시 카메라처럼 메인 화면은 초당 약 12장만 갱신한다(가끔 한 장씩 늦게)
let frameT = 0, frameGap = 0.08;
const frameDue = (dt, force) => { frameT += dt; if (!force && frameT < frameGap) return false; frameT = 0; frameGap = 0.07 + Math.random() * 0.04 + (Math.random() < 0.04 ? 0.12 : 0); return true; };
let glitch = 0, scan = null, flickT = 0, dying = null, thumbs = [], thumbI = 0, thumbT = 0, meterT = 0;
let jump = null; // 인물이 화면 앞에 튀어나오는 중: { cam, t }
let ghost = null; // 이상 현상과 별개로 잠깐 비치는 그것: { type: flash|thumb|look, cam, t, show }
let repCam = 0, repKind = null, toastTimer = null, titleFig = 0, titleNext = 9, onNext = null;

const feedCtx = $('#feed').getContext('2d');
const titleCtx = $('#title-bg').getContext('2d');

const pad = (v) => String(v).padStart(2, '0');
const hm = (h) => { const m = Math.floor(h * 60); return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
const hms = (h) => { const s = Math.floor(h * 3600); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`; };
const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// 화면 전환 때마다 모달·연출·확인 상태를 한 번에 정리한다
function resetOverlays() {
  $('#m-report').hidden = true; $('#m-pause').hidden = true; $('#scan').hidden = true;
  $('#btn-report').disabled = false; scan = null;
  clearTimeout(toastTimer); $('#toast').className = 'toast';
  flickT = 0; feed.dim = 0; document.body.classList.remove('flick'); ghost = null; jump = null;
  $('#s-game').classList.remove('shake'); $('#scare-flash').classList.remove('on');
  document.querySelectorAll('#cams .cam.dead').forEach((b) => b.classList.remove('dead'));
}
function show(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id)); }
function applySettings() {
  document.documentElement.style.setProperty('--bright', data.settings.bright);
  snd.setVol(data.settings.volume);
  for (const id of ['#set-vol', '#pause-vol']) $(id).value = data.settings.volume;
  $('#set-bright').value = data.settings.bright;
}

// ───────── 타이틀
const nextNight = () => (data.cleared ? 1 : Math.min(3, data.unlocked));
function renderTitle() {
  $('#btn-start').innerHTML = `근무 시작 <small>${NIGHTS[nextNight() - 1].name}</small>`;
  $('#night-list').innerHTML = NIGHTS.map((n) => {
    const rec = data.records[n.n], locked = n.n > data.unlocked;
    return `<button data-night="${n.n}" ${locked ? 'disabled' : ''}>${n.name}<span>${locked ? '잠김' : rec != null ? `최고 ${rec}점` : '기록 없음'}</span></button>`;
  }).join('');
}
function openPanel(id) { document.querySelectorAll('.panel').forEach((p) => { p.hidden = p.id !== id; }); }
$('#title-menu').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  snd.click();
  const act = b.dataset.act;
  if (act === 'start') startNight(nextNight());
  else openPanel('p-' + act);
});
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => openPanel(null)));
$('#night-list').addEventListener('click', (e) => { const b = e.target.closest('button[data-night]'); if (b && !b.disabled) startNight(+b.dataset.night); });
for (const id of ['#set-vol', '#pause-vol']) $(id).addEventListener('input', (e) => { data.settings.volume = +e.target.value; applySettings(); save(data); });
$('#set-bright').addEventListener('input', (e) => { data.settings.bright = +e.target.value; applySettings(); save(data); });
let resetArmed = false;
$('#btn-reset').addEventListener('click', (e) => {
  if (!resetArmed) { resetArmed = true; e.target.textContent = '한 번 더 누르면 초기화됩니다'; return; }
  Object.assign(data, { unlocked: 1, records: {}, cleared: false }); save(data); renderTitle();
  resetArmed = false; e.target.textContent = '기록이 초기화되었습니다';
});

// ───────── 브리핑
function reveal(box, lines, gap = 650) {
  box.innerHTML = lines.map((l) => `<p>${esc(l)}</p>`).join('');
  [...box.children].forEach((p, i) => setTimeout(() => p.classList.add('on'), 200 + i * gap));
}
// 브리핑을 읽는 동안 카메라(3D 장면)를 하나씩 연결한다. 처음 한 번만 오래 걸리고 이후 밤에는 바로 끝난다.
let ready = null, bootRooms = [], bootT = 0, bootI = 0, bootGlitch = 0;
const bootCtx = $('#boot-cam').getContext('2d');
function bootStatus(i, room) {
  const total = ROOMS.length, k = i + 1;
  $('#boot-bar').style.width = `${(k / total) * 100}%`;
  if (room.id === 'security') { $('#boot-line').textContent = `${room.cam} ${room.name} … 등록되지 않은 장치`; bootGlitch = 1.2; snd.static(0.4, 0.12); }
  else $('#boot-line').textContent = `${room.cam} ${room.name} … 연결됨`;
  $('#boot-sub').textContent = `카메라 ${k} / ${total}`;
  bootRooms.push(room); bootI = bootRooms.length - 1; bootT = 0.9;
}
function preloadAll() {
  if (!ready) ready = feed.preload(ROOMS, bootStatus).catch((e) => { console.error(e); });
  return ready;
}
function startNight(n) {
  nightN = n; openPanel(null);
  const cfg = NIGHTS[n - 1];
  $('#brief-date').textContent = `${cfg.date} · ${cfg.name}`;
  $('#brief-title').textContent = cfg.brief.title;
  reveal($('#brief-text'), cfg.brief.lines);
  mode = 'brief'; show('s-brief');
  const go = $('#btn-go'), first = !ready, t0 = performance.now();
  go.disabled = true; go.textContent = '카메라 연결 중…';
  if (!first) { $('#boot-line').textContent = '카메라 연결 확인'; $('#boot-sub').textContent = '이상 없음… 아마도.'; }
  preloadAll().then(() => {
    // 이야기를 읽을 틈을 조금 준다
    const wait = Math.max(0, (first ? 1200 : 400) - (performance.now() - t0));
    setTimeout(() => {
      if (mode !== 'brief') return;
      $('#boot-line').textContent = '모든 카메라 연결 완료';
      if (!first) $('#boot-sub').textContent = '';
      go.disabled = false; go.textContent = '근무 시작'; go.focus();
    }, wait);
  });
}
function briefFrame(dt) {
  if (!bootRooms.length) return;
  bootGlitch = Math.max(0, bootGlitch - dt);
  bootT -= dt;
  if (bootT <= 0) { bootT = 1.6; bootI = (bootI + 1) % bootRooms.length; }
  if (frameDue(dt, false)) {
    const r = bootRooms[bootI];
    feed.present(bootCtx, r, null, clock, { date: `20XX/${NIGHTS[nightN - 1].date}`, time: '23:58:' + String(Math.floor(clock) % 60).padStart(2, '0') }, { thumb: true, glitch: r.id === 'security' ? Math.max(0.35, bootGlitch) : bootGlitch });
  }
}
$('#btn-go').addEventListener('click', begin);

// ───────── 근무
const hooks = {
  msg(from, text) { addLog(from, text); snd.ping(); },
  sfx(id) { snd.play(id); },
  flicker(sec) { flickT = sec; document.body.classList.add('flick'); snd.static(0.8, 0.25); },
  camsChanged(ri) { buildCams(); if (mode === 'report') renderReport(); const i = sess.cams.indexOf(ri); $('#cams').children[i]?.classList.add('new'); snd.static(0.5, 0.2); },
  fail(reason, cam, sum) { startDying(reason, cam, sum); },
  win(sum) { finishNight(sum); },
  // 다른 화면에서 생긴 이상은 가끔 희미한 소리로 알려준다(어디서인지는 알려주지 않는다)
  // 깜짝 등장: flash(지금 보는 화면에 한순간), thumb(작은 화면에만 비치고 눌러 보면 없다), look(그 카메라를 보는 순간)
  ghost(e) {
    const others = sess.cams.filter((c) => c !== sess.room && sess.anoms.get(c)?.kind !== 'figure');
    const cam = e.cam ?? (e.ghost === 'thumb' ? others[Math.floor(Math.random() * others.length)] : sess.room);
    if (cam == null) return;
    ghost = { type: e.ghost, cam, t: e.ghost === 'flash' ? 0.3 : e.ghost === 'thumb' ? 9 : 45, show: 0, wait: 0 };
  },
  // 지켜보던 인물이 사라졌다(곧 튀어나온다). 아주 짧은 잡음만
  figureGone() { glitch = Math.max(glitch, 0.35); snd.static(0.18, 0.06); },
  // 인물이 화면 앞에 튀어나온다. 보고 있지 않던 화면이면 메인 화면을 잠깐 빼앗는다
  scare(cam) {
    jump = { cam, t: 0 }; glitch = 0.4;
    snd.scream(0, 1.25); snd.sting(); $('#s-game').classList.add('shake');
    addLog('시스템', `${ROOMS[cam].cam} 신호 간섭`);
  },
  spawned(an) { if (an.cam !== sess.room && Math.random() < 0.6) snd.cue(an.kind); },
};

function begin() {
  if ($('#btn-go').disabled) return;
  snd.init(); snd.click();
  sess = new Session(nightN, hooks, SPEED);
  resetOverlays(); dying = null; glitch = 1;
  $('#s-game').classList.remove('dying');
  $('#log').innerHTML = '';
  $('#night-label').textContent = `${sess.cfg.date} · ${sess.cfg.name}`;
  buildCams();
  addLog('시스템', '감시 시스템 가동. 카메라 6대 연결됨.');
  mode = 'play'; show('s-game'); snd.static(0.5, 0.18);
}

function buildCams() {
  $('#cams').innerHTML = sess.cams.map((ri, i) => `<button class="cam${i === sess.cur ? ' on' : ''}" data-i="${i}" aria-label="${ROOMS[ri].cam} ${ROOMS[ri].name}"><canvas width="256" height="144"></canvas><span>${ROOMS[ri].cam.replace('CAM ', '')} · ${ROOMS[ri].name}</span></button>`).join('');
  thumbs = [...$('#cams').querySelectorAll('canvas')].map((c) => c.getContext('2d'));
}
$('#cams').addEventListener('click', (e) => { const b = e.target.closest('.cam'); if (b) select(+b.dataset.i); });

function select(i) {
  if (!sess || mode !== 'play' || i < 0 || i >= sess.cams.length || i === sess.cur) return;
  sess.cur = i; glitch = 0.9; snd.switchCam();
  [...$('#cams').children].forEach((b, k) => b.classList.toggle('on', k === i));
}

function addLog(from, text) {
  const p = document.createElement('p');
  p.className = 'fresh' + (from === '발신자 불명' ? ' unk' : from === '시스템' ? ' sys' : '');
  p.innerHTML = `<time>${sess ? hm(sess.hour) : '00:00'}</time><b>${esc(from)}</b> ${esc(text)}`;
  const log = $('#log'); log.appendChild(p); log.scrollTop = log.scrollHeight;
}
function toast(msg, cls) {
  const t = $('#toast'); t.textContent = msg; t.className = `toast on ${cls}`;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = 'toast'; }, 2600);
}

// ───────── 보고
function openReport() {
  if (!sess || mode !== 'play' || scan) return;
  mode = 'report'; repCam = sess.cur; repKind = null; snd.paper();
  renderReport(); $('#m-report').hidden = false;
}
function renderReport() {
  $('#rep-cams').innerHTML = sess.cams.map((ri, i) => `<button data-c="${i}" aria-pressed="${i === repCam}">${ROOMS[ri].cam} ${ROOMS[ri].name}</button>`).join('');
  $('#rep-kinds').innerHTML = CATEGORIES.map((k, i) => `<button data-k="${k.id}" aria-pressed="${k.id === repKind}"><kbd>${i + 1}</kbd>${k.label}<small>${k.desc}</small></button>`).join('');
  $('#rep-send').disabled = !repKind;
}
function closeReport() { $('#m-report').hidden = true; if (mode === 'report') mode = 'play'; }
$('#rep-cams').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { repCam = +b.dataset.c; snd.write(0.22); renderReport(); } });
$('#rep-kinds').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { repKind = b.dataset.k; snd.write(0.3); renderReport(); } });
$('#rep-cancel').addEventListener('click', closeReport);
$('#rep-send').addEventListener('click', sendReport);
$('#btn-report').addEventListener('click', openReport);

function sendReport() {
  if (!repKind) return;
  closeReport();
  scan = { t: 2.2, cam: sess.cams[repCam], kind: repKind };
  const s = $('#scan'); s.hidden = false;
  const bar = s.querySelector('i'); bar.replaceWith(bar.cloneNode()); // 진행 막대 애니메이션 재시작
  $('#btn-report').disabled = true; snd.write(0.9); snd.static(0.4, 0.05);
}
function resolveScan() {
  const { cam, kind } = scan; scan = null;
  $('#scan').hidden = true; $('#btn-report').disabled = false;
  const room = ROOMS[cam];
  if (sess.report(cam, kind)) {
    toast(`${room.cam} 이상 현상 처리됨`, 'good'); snd.ok(); snd.static(0.3, 0.12);
    if (cam === sess.room) glitch = 1;
  } else {
    toast(`${room.cam}에서 보고된 이상을 찾지 못했습니다`, 'bad'); snd.bad(); glitch = Math.max(glitch, 0.5);
  }
}

// ───────── 일시 정지
function pause(on) {
  if (on && mode === 'play') { mode = 'pause'; $('#m-pause').hidden = false; snd.click(); }
  else if (!on && mode === 'pause') { mode = 'play'; $('#m-pause').hidden = true; }
}
$('#btn-resume').addEventListener('click', () => pause(false));
$('#btn-quit').addEventListener('click', () => { $('#m-pause').hidden = true; toTitle(); });
function toTitle() {
  resetOverlays(); sess = null; dying = null; mode = 'title'; snd.setTension(0);
  renderTitle(); show('s-title');
}

// ───────── 실패 / 완료
const SEC = ROOMS.findIndex((r) => r.id === 'security');
function startDying(reason, cam, sum) {
  resetOverlays();
  mode = 'dying'; $('#s-game').classList.add('dying');
  dying = { t: 0, reason, cam, sum, cues: {}, dead: 0, flash: 0 };
  snd.setTension(1); snd.static(1.4, 0.3); snd.riser(3.4);
}
// 게임 오버 연출: 화면 붕괴 → (그것이 보인 카메라) → 신호 끊김 → 감시실(당신만 보임) → 불이 깜빡 → 렌즈 앞에 얼굴 → 신호 없음
const once = (k, fn) => { if (!dying.cues[k]) { dying.cues[k] = true; fn(); } };
function dyingFrame(dt) {
  dying.t += dt;
  const t = dying.t, sec = ROOMS[SEC], osd = { date: `20XX/${sess.cfg.date}`, time: hms(sess.hour) };
  const game = $('#s-game'), flash = $('#scare-flash');
  if (t < 1.1) {
    // 다른 카메라들이 하나씩 꺼진다
    const cams = [...$('#cams').children], n = Math.floor(t / 0.16);
    cams.forEach((b, i) => { if (i < n && i !== sess.cur) b.classList.add('dead'); });
    feed.present(feedCtx, ROOMS[sess.room], sess.anoms.get(sess.room), clock, osdFor(null), { glitch: 0.25 + t * 0.6 });
  } else if (t < 2.3) {
    const fig = dying.reason === 'figure';
    const r = fig ? ROOMS[dying.cam] : ROOMS[sess.room];
    once('b', () => snd.static(0.6, 0.25));
    if (fig && t > 1.85 && t < 1.95) { once('sub', () => snd.cut()); feed.present(feedCtx, r, { kind: 'scare', mode: 'face' }, clock, osdFor(null), { glitch: 0.3 }); }
    else if (Math.random() < 0.55) { // 끊기는 화면
      const an = fig ? { kind: 'figure', target: 0, p: 1 } : { kind: 'light', target: 0 };
      feed.present(feedCtx, r, an, clock + Math.random() * 3, osdFor(null), { glitch: 0.15 + Math.random() * 0.45 });
    }
  } else if (t < 2.5) {
    once('cut', () => { snd.cut(); snd.static(0.3, 0.4); });
    feedCtx.fillStyle = '#000'; feedCtx.fillRect(0, 0, 1280, 720);
  } else if (t < 3.95) {
    // 감시실: 의자에 앉은 당신만 보인다. 잠깐의 정적 뒤 불이 깜빡이고…
    once('sec', () => snd.heartbeat());
    const dark = (t > 3.55 && t < 3.67) || t > 3.78;
    if (dark) once('flick', () => snd.cut());
    feed.present(feedCtx, sec, { kind: 'scare', mode: 'none', dark }, clock, osd, { glitch: dark ? 0.2 : 0.04 });
  } else if (t < 4.6) {
    once('jump', () => { snd.scream(); snd.sting(); game.classList.add('shake'); });
    flash.classList.toggle('on', Math.random() < 0.7);
    feed.present(feedCtx, sec, { kind: 'scare', mode: 'face' }, clock, osd, { glitch: 0.2 + Math.random() * 0.5 });
  } else {
    once('end', () => { game.classList.remove('shake'); flash.classList.remove('on'); });
    // 신호 없음
    feedCtx.fillStyle = '#000'; feedCtx.fillRect(0, 0, 1280, 720);
    if (Math.floor(t * 2.5) % 2 === 0) {
      feedCtx.font = '700 40px "Nanum Gothic Coding", monospace'; feedCtx.textAlign = 'center'; feedCtx.textBaseline = 'middle';
      feedCtx.fillStyle = '#cfd6c8'; feedCtx.fillText('신호 없음  NO SIGNAL', 640, 340);
      feedCtx.font = '700 22px "Nanum Gothic Coding", monospace'; feedCtx.fillStyle = '#b8402e'; feedCtx.fillText(`${sec.cam}  ${sec.name}`, 640, 392);
    }
    if (t > 6.2) {
      const [title, line] = FAIL_TEXT[dying.reason]; const sum = dying.sum, n = sum.n; dying = null;
      showResult({ head: `근무 일지 · ${NIGHTS[n - 1].date} · ${hm(sess.hour)} 기록 중단`, title, lines: [line], sum, next: () => startNight(n), nextLabel: '다시 근무' });
    }
  }
}
function showResult({ head, title, lines, sum, next, nextLabel }) {
  resetOverlays(); mode = 'result'; snd.setTension(0); show('s-result');
  $('#res-head').innerHTML = `<span>${esc(head)}</span><span>${esc(NIGHTS[sum.n - 1].name)}</span>`;
  $('#res-title').textContent = title;
  reveal($('#res-text'), lines, 900);
  const st = [['발견', sum.found], ['오보', sum.wrong], ['방치', sum.missed], ['점수', sum.score]];
  $('#res-stats').innerHTML = st.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('#res-next').textContent = nextLabel; onNext = next;
  setTimeout(() => $('#res-next').focus(), 60);
}
function finishNight(sum) {
  const n = sum.n;
  data.records[n] = Math.max(data.records[n] || 0, sum.score);
  if (n < 3) data.unlocked = Math.max(data.unlocked, n + 1); else data.cleared = true;
  save(data); snd.ok();
  if (n === 3) return showResult({ head: '근무 일지 · 최종', title: '06:00', lines: ENDING, sum, next: toTitle, nextLabel: '처음으로' });
  const comment = sum.missed === 0 && sum.wrong === 0 ? '흠잡을 데 없는 근무였다.' : sum.missed > 2 ? '처리하지 못한 것들이 아직 건물 안에 남아 있다.' : '무사히 아침을 맞았다.';
  showResult({ head: `근무 일지 · ${NIGHTS[n - 1].date}`, title: `${NIGHTS[n - 1].name} 근무 완료`, lines: ['06:00. 교대 시간이 되었다.', comment], sum, next: () => startNight(n + 1), nextLabel: '다음 밤' });
}
$('#res-next').addEventListener('click', () => { snd.click(); onNext && onNext(); });
$('#res-title-btn').addEventListener('click', () => { snd.click(); toTitle(); });

// ───────── 루프
function osdFor(an) {
  const h = an && an.kind === 'camera' && an.variant === 'clock' ? an.frozen : sess.hour;
  return { date: `20XX/${sess.cfg.date}`, time: hms(h) };
}
function gameFrame(dt) {
  if (sess) sess.hold = mode === 'report' || !!scan;
  if (mode === 'play' || mode === 'report') sess.update(dt);
  if (!sess || mode === 'result') return;
  glitch = Math.max(0, glitch - dt * 2.5);
  if (flickT > 0) { flickT -= dt; feed.dim = 0.25; if (flickT <= 0) { document.body.classList.remove('flick'); feed.dim = 0; } }
  if (scan && mode !== 'dying') { scan.t -= dt; if (scan.t <= 0) resolveScan(); }

  if (dying) { dyingFrame(dt); return; }

  const ri = sess.room;
  const an = sess.anoms.get(ri);
  const gl = ghostFrame(dt, ri, an);
  const view = (x) => (x && x.vanish != null ? null : x); // 사라진 인물은 그리지 않는다
  if (jump) { // 튀어나온 얼굴
    jump.t += dt;
    const flash = $('#scare-flash');
    if (jump.t < 0.85) {
      flash.classList.toggle('on', jump.t < 0.5 && Math.random() < 0.6);
      feed.present(feedCtx, ROOMS[jump.cam], { kind: 'scare', mode: 'face' }, clock, osdFor(null), { glitch: 0.15 + Math.random() * 0.45 });
    } else { jump = null; flash.classList.remove('on'); $('#s-game').classList.remove('shake'); glitch = 1; snd.static(0.5, 0.25); }
  }
  if (!jump && frameDue(dt, glitch > 0.6 || gl === 'start')) feed.present(feedCtx, ROOMS[ri], view(an), clock, osdFor(an), { glitch: scan ? Math.max(glitch, 0.12) : glitch, glimpse: !!gl });
  thumbT -= dt;
  if (thumbT <= 0 && thumbs.length) {
    thumbT = 0.07;
    const i = thumbI++ % thumbs.length, r = sess.cams[i];
    const tg = ghost && ghost.type === 'thumb' && ghost.cam === r && r !== ri;
    feed.present(thumbs[i], ROOMS[r], view(sess.anoms.get(r)), clock, null, { thumb: true, glitch: i === sess.cur ? glitch : tg ? 0.08 : 0, glimpse: tg });
  }
  $('#clock').textContent = hm(sess.hour);
  meterT -= dt;
  if (meterT <= 0) {
    meterT = 0.25;
    const v = Math.max(0, Math.ceil(sess.integrity));
    $('#integrity').textContent = `${v}%`; $('#integrity-bar').style.width = `${v}%`;
    $('#integrity').parentElement.parentElement.classList.toggle('warn', v <= 35);
  }
  snd.setTension(sess.tension);
}
// 깜짝 등장 진행. 메인 화면에 그것을 그려야 하면 true('start'는 막 나타난 순간)를 돌려준다
function ghostFrame(dt, ri, an) {
  if (!ghost) return false;
  const g = ghost;
  if (an && an.kind === 'figure' && g.cam === ri && !g.show) { g.wait += dt; if (g.wait > 6) ghost = null; return false; } // 다른 인물과 겹치지 않게
  if (g.type === 'thumb') {
    g.t -= dt;
    if (ri === g.cam) { ghost = null; glitch = 0.9; snd.static(0.3, 0.2); snd.breath(); return false; } // 눌러 보면 없다. 대신 등 뒤에서 숨소리
    if (g.t <= 0) ghost = null;
    return false;
  }
  if (g.type === 'look' && !g.show) { // 화면을 바꾸고 잡음이 가라앉은 뒤에 보인다
    g.t -= dt; if (g.t <= 0) { ghost = null; return false; }
    if (ri !== g.cam) { g.delay = 0; return false; }
    g.delay = (g.delay || 0) + dt; if (g.delay < 0.45) return false; g.show = 0.6;
  }
  if (g.type === 'flash' && !g.show) { if (ri !== g.cam) { g.cam = ri; } g.show = g.t; }
  if (g.show > 0) {
    const first = !g.started; g.started = true; g.show -= dt;
    if (first) { snd.glimpse(); return 'start'; }
    if (g.show <= 0 || ri !== g.cam) { ghost = null; glitch = 1; snd.cut(); snd.static(0.4, 0.25); return false; }
    return true;
  }
  return false;
}
function titleFrame(dt) {
  titleNext -= dt;
  if (titleNext <= 0) { titleFig = 0.22; titleNext = 14 + Math.random() * 12; }
  titleFig = Math.max(0, titleFig - dt);
  const an = titleFig > 0 ? { kind: 'figure', target: 0, p: 0.15 } : null;
  if (frameDue(dt, false)) feed.present(titleCtx, ROOMS[0], an, clock, null, { glitch: titleFig > 0 ? 0.5 : 0 });
}
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; clock += dt;
  snd.tick(dt);
  try {
    if (mode === 'title') titleFrame(dt);
    else if (mode === 'brief') briefFrame(dt);
    else if (sess && mode !== 'pause') gameFrame(dt);
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}

// ───────── 입력
window.addEventListener('pointerdown', () => snd.init(), { once: true });
window.addEventListener('keydown', (e) => {
  snd.init();
  const c = e.code, digit = /^Digit([1-9])$/.exec(c)?.[1] ?? /^Numpad([1-9])$/.exec(c)?.[1];
  if (mode === 'play') {
    if (digit) select(+digit - 1);
    else if (c === 'ArrowRight') select((sess.cur + 1) % sess.cams.length);
    else if (c === 'ArrowLeft') select((sess.cur - 1 + sess.cams.length) % sess.cams.length);
    else if (c === 'KeyR' || c === 'Space') { e.preventDefault(); openReport(); }
    else if (c === 'Escape') pause(true);
  } else if (mode === 'report') {
    if (digit && +digit <= CATEGORIES.length) { repKind = CATEGORIES[+digit - 1].id; snd.write(0.3); renderReport(); }
    else if (c === 'ArrowRight' || c === 'ArrowLeft') { repCam = (repCam + (c === 'ArrowRight' ? 1 : -1) + sess.cams.length) % sess.cams.length; snd.write(0.22); renderReport(); }
    else if (c === 'Enter') { e.preventDefault(); sendReport(); }
    else if (c === 'Escape') closeReport();
  } else if (mode === 'pause') {
    if (c === 'Escape') pause(false);
  } else if (mode === 'title') {
    if (c === 'Escape') openPanel(null);
  }
});
window.addEventListener('blur', () => pause(true));

applySettings(); renderTitle();
requestAnimationFrame(frame);
// 디버그/확장용 훅
window.__bs = { get sess() { return sess; }, get mode() { return mode; }, ROOMS };
