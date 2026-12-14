// 화면 흐름(타이틀 → 브리핑 → 근무 → 결과), 입력, HUD를 묶는 진입점.
import { NIGHTS, CATEGORIES, ENDING, NM_ENDING, FAIL_TEXT } from './config.js';
import { ROOMS } from './rooms.js';
import { Feed } from './feed.js';
import { Sound } from './audio.js';
import { Session } from './game.js';
import { load, save } from './save.js';
import { faceImage } from './kit.js';
import { ghostPortrait, pans, PAN, mode as viewMode, inView } from './world.js';
import { loadGhost, ghostReady } from './ghost.js';
loadGhost(); // 그것의 3D 모델(제목 화면 뒤 영상에도 나온다)

const $ = (s) => document.querySelector(s);
const data = load();
const snd = new Sound(); snd.vol = data.settings.volume;
// 음량: 전체와 소리 종류별
const VOLS = [['volume', '전체 음량'], ['fx', '효과음', '발소리·노크·문·잡음'], ['jump', '깜짝 놀람 소리', '비명·충격음'], ['ui', '인터페이스', '카메라 전환·보고서'], ['amb', '환경음', '형광등·환기 소리'], ['hb', '긴장감', '심장 박동·낮은 울림']];
for (const [k] of VOLS.slice(1)) snd.levels[k] = data.settings[k] ?? 1;
const feed = new Feed();
const SPEED = Number(new URLSearchParams(location.search).get('speed')) || 1;

let mode = 'title'; // title | brief | play | report | pause | dying | result
let sess = null, nightN = 1, clock = 0, last = performance.now();
// 감시 카메라처럼 메인 화면은 초당 약 12장만 갱신한다(가끔 한 장씩 늦게)
let frameT = 0, frameGap = 0.08;
const frameDue = (dt, force) => { frameT += dt; if (!force && frameT < frameGap) return false; frameT = 0; frameGap = 0.07 + Math.random() * 0.04 + (Math.random() < 0.04 ? 0.12 : 0); return true; };
let glitch = 0, scan = null, flickT = 0, dying = null, thumbs = [], thumbI = 0, thumbT = 0, meterT = 0;
let rawDt = 0; // 실제로 흐른 시간(느린 기기에서도 튀어나오는 장면 길이가 늘어지지 않게)
let jump = null; // 인물이 화면 앞에 튀어나오는 중: { cam, t }
let ghost = null; // 이상 현상과 별개로 잠깐 비치는 그것: { type: flash|thumb|look, cam, t, show }
let bo = null;      // 정전: { t, cues } 화면이 모두 꺼지고, 다시 켜지면 모든 카메라에 그것이 서 있다
let hand = null;    // 렌즈를 내려치는 손: { cam, t }
let smear = {};     // 카메라별 렌즈 피 얼룩: { a, x }
let osdMsg = null;  // 화면 글씨가 잠깐 바뀐다: { text, t }
let pending = [];   // 보고 중이면 끝날 때까지 미루는 큰 연출
// 숫자키는 카메라 번호(CAM 0n)로 고른다: 0은 감시실(CAM 00)
const camNo = (ri) => +ROOMS[ri].cam.replace('CAM ', '');
const camIndex = (d) => sess ? sess.cams.findIndex((ri) => camNo(ri) === +d) : -1;
const held = new Set(); // 누르고 있는 방향 키
const PANK = { KeyA: [1, 0], KeyD: [-1, 0], KeyW: [0, 1], KeyS: [0, -1] };
let panSnd = 0;
// 지금 보는 카메라를 돌린다(라디안). 0.01 단위로 끊어 같은 방향은 같은 그림을 다시 쓴다
function turn(dy, dp) { return turnRoom(ROOMS[sess.room].id, dy, dp); }
function turnRoom(id, dy, dp) {
  const p = pans.get(id) || [0, 0];
  const y = Math.max(-PAN.yaw, Math.min(PAN.yaw, p[0] + dy)), q = Math.max(-PAN.down, Math.min(PAN.up, p[1] + dp));
  const ny = y, nq = q;
  if (ny !== p[0] || nq !== p[1]) { pans.set(id, [ny, nq]); panSnd = 0.12; return true; }
  return false;
}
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
  bo = null; hand = null; smear = {}; osdMsg = null; pending = []; $('#s-game').classList.remove('off'); snd.duck(1);
  $('#s-game').classList.remove('shake'); $('#scare-flash').classList.remove('on');
  document.querySelectorAll('#cams .cam.dead').forEach((b) => b.classList.remove('dead'));
}
function show(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id)); }
function applySettings() {
  document.documentElement.style.setProperty('--bright', data.settings.bright);
  snd.setVol(data.settings.volume);
  for (const [k] of VOLS.slice(1)) snd.setLevel(k, data.settings[k] ?? 1);
  document.querySelectorAll('[data-mute]').forEach((b) => (b.textContent = data.settings.volume > 0 ? '모든 소리 끄기' : '소리 다시 켜기'));
  document.querySelectorAll('[data-vols] [data-b]').forEach((i) => { i.value = data.settings.bright; i.nextElementSibling.textContent = `${Math.round(data.settings.bright * 100)}%`; });
  document.querySelectorAll('[data-vols] input[data-k]').forEach((i) => { i.value = data.settings[i.dataset.k] ?? 1; i.nextElementSibling.textContent = `${Math.round(i.value * 100)}%`; });
}

// ───────── 타이틀
const nextNight = () => (data.cleared ? 1 : Math.min(3, data.unlocked));
function renderTitle() {
  $('#btn-start').innerHTML = `근무 시작 <small>${NIGHTS[nextNight() - 1].name}</small>`;
  // 순서: 첫째·둘째·마지막 밤 → 하드 → 나이트메어
  $('#night-list').innerHTML = [...NIGHTS].sort((a, b) => (a.hard ? 3.5 : a.n) - (b.hard ? 3.5 : b.n)).map((n) => {
    const rec = data.records[n.n], locked = n.nightmare ? !data.cleared : n.n > data.unlocked, cls = n.hard ? 'hd' : n.nightmare ? 'nm' : '';
    return `<button data-night="${n.n}" ${locked ? 'disabled' : ''}${cls ? ` class="${cls}"` : ''}>${n.name}<span>${locked ? (n.nightmare ? '잠김 · 마지막 밤을 마치면 열림' : '잠김') : rec != null ? `최고 ${rec}점` : '기록 없음'}</span></button>`;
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
// 음량 슬라이더(설정·일시 정지 화면 모두): 바꾸면 그 종류의 소리를 잠깐 들려준다
const PREVIEW = { volume: () => snd.knock(), fx: () => snd.knock(), jump: () => snd.sting(), ui: () => snd.switchCam(), amb: () => {}, hb: () => snd.heartbeat() };
let prevT = 0;
document.querySelectorAll('[data-vols]').forEach((box) => {
  box.innerHTML = VOLS.map(([k, l, d]) => `<label class="row vol"><span>${l}${d ? `<small>${d}</small>` : ''}</span><input type="range" min="0" max="1" step="0.05" data-k="${k}"><b></b></label>`).join('')
    + '<button class="ghost small" data-mute>모든 소리 끄기</button>'
    + '<label class="row vol bright"><span>화면 밝기<small>어두운 곳이 잘 안 보이면 올리세요</small></span><input type="range" min="0.7" max="1.5" step="0.05" data-b><b></b></label>';
  box.querySelector('[data-b]').addEventListener('input', (e) => { data.settings.bright = +e.target.value; applySettings(); save(data); });
  box.querySelectorAll('input[data-k]').forEach((i) => i.addEventListener('input', () => {
    snd.init(); data.settings[i.dataset.k] = +i.value; applySettings(); save(data);
    clearTimeout(prevT); prevT = setTimeout(() => PREVIEW[i.dataset.k](), 180);
  }));
  box.querySelector('[data-mute]').addEventListener('click', () => {
    snd.init(); const s = data.settings;
    if (s.volume > 0) { s.muted = s.volume; s.volume = 0; } else s.volume = s.muted || 0.8;
    applySettings(); save(data);
  });
});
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
let bootTotal = 7, bootBase = 0;
function bootStatus(i, room) {
  const total = bootTotal, k = bootBase + i + 1;
  $('#boot-bar').style.width = `${(k / total) * 100}%`;
  if (room.id === 'security') { $('#boot-line').textContent = `${room.cam} ${room.name} … 등록되지 않은 장치`; bootGlitch = 1.2; snd.static(0.4, 0.12); }
  else $('#boot-line').textContent = `${room.cam} ${room.name} … 연결됨`;
  $('#boot-sub').textContent = `카메라 ${k} / ${total}`;
  bootRooms.push(room); bootI = bootRooms.length - 1; bootT = 0.9;
}
// 일반 밤은 CAM 01~06과 감시실(CAM 00), 나이트메어는 CAM 07~09까지. 처음 필요할 때 한 번씩만 준비한다
const loaded = new Set();
function preloadAll(rooms) {
  const need = rooms.filter((r) => !loaded.has(r.id));
  if (!need.length) return ready || Promise.resolve();
  need.forEach((r) => loaded.add(r.id));
  ready = (ready || Promise.resolve()).then(() => { bootTotal = rooms.length; bootBase = rooms.length - need.length; return feed.preload(need, bootStatus); }).catch((e) => { console.error(e); });
  return ready;
}
const roomsFor = (cfg) => (cfg.nightmare ? ROOMS : ROOMS.filter((r) => !r.nm));
function startNight(n) {
  nightN = n; openPanel(null);
  const cfg = NIGHTS[n - 1];
  $('#brief-date').textContent = `${cfg.date} · ${cfg.name}`;
  $('#brief-title').textContent = cfg.brief.title;
  reveal($('#brief-text'), cfg.brief.lines);
  mode = 'brief'; show('s-brief'); $('#ref-big').hidden = true;
  viewMode.nm = !!cfg.nightmare; pans.clear(); document.body.classList.toggle('nightmare', viewMode.nm);
  const ck = $('#btn-check'); ck.disabled = true; chk = null;
  const list = roomsFor(cfg), go = $('#btn-go'), first = list.some((r) => !loaded.has(r.id)), t0 = performance.now();
  go.disabled = true; go.textContent = '카메라 연결 중…';
  if (!first) { $('#boot-line').textContent = '카메라 연결 확인'; $('#boot-sub').textContent = '이상 없음… 아마도.'; }
  preloadAll(list).then(() => {
    // 이야기를 읽을 틈을 조금 준다
    const wait = Math.max(0, (first ? 1200 : 400) - (performance.now() - t0));
    setTimeout(() => {
      if (mode !== 'brief') return;
      $('#boot-line').textContent = '모든 카메라 연결 완료';
      if (!first) $('#boot-sub').textContent = '';
      go.disabled = false; go.textContent = '근무 시작'; go.focus(); ck.disabled = false;
    }, wait);
  });
}
function briefFrame(dt) {
  if (chk && !$('#ref-big').hidden) return checkFrame(dt);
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

// 근무 시작 전 카메라 점검: 이상 현상이 없는 평소 화면을 카메라별로 살펴본다(감시실 제외).
// 나이트메어에서는 여기서도 카메라를 돌려 볼 수 있다
let chk = null; // { list, i }
function openCheck() {
  if ($('#btn-go').disabled || mode !== 'brief') return;
  const cfg = NIGHTS[nightN - 1];
  chk = { list: cfg.cams.filter((ri) => ROOMS[ri].id !== 'security'), i: chk?.i ?? 0 };
  chk.i = Math.min(chk.i, chk.list.length - 1);
  $('#chk-cams').innerHTML = chk.list.map((ri, k) => `<button data-k="${k}"><kbd>${camNo(ri)}</kbd>${ROOMS[ri].cam} ${ROOMS[ri].name}</button>`).join('');
  $('#chk-help').textContent = cfg.nightmare ? '← → 또는 숫자키: 카메라 바꾸기 · W A S D 또는 화면 끌기: 방향 돌리기 · Esc: 닫기' : '← → 또는 숫자키: 카메라 바꾸기 · Esc: 닫기';
  $('#ref-big').hidden = false; snd.switchCam(); chkSel(chk.i);
}
function chkSel(i) {
  if (!chk) return;
  chk.i = (i + chk.list.length) % chk.list.length; chk.g = 0.8;
  const bs = [...$('#chk-cams').children];
  bs.forEach((b, k) => b.setAttribute('aria-pressed', k === chk.i));
  if (bs.includes(document.activeElement)) bs[chk.i].focus({ preventScroll: true }); // 눌렀던 버튼의 포커스 테두리가 남지 않게
}
function closeCheck() { $('#ref-big').hidden = true; held.clear(); snd.servo && snd.servo(false); $('#btn-go').focus(); }
const chkCtx = $('#chk-view').getContext('2d');
function checkFrame(dt) {
  const ri = chk.list[chk.i], room = ROOMS[ri];
  let moved = false;
  if (viewMode.nm && held.size) { let a = 0, b = 0; for (const k of held) if (PANK[k]) { a += PANK[k][0]; b += PANK[k][1]; } if (a || b) moved = turnRoom(room.id, a * 0.85 * dt, b * 0.55 * dt); }
  panSnd = Math.max(0, panSnd - dt); snd.servo && snd.servo(panSnd > 0);
  chk.g = Math.max(0, chk.g - dt * 2.5);
  if (!frameDue(dt, moved || chk.g > 0.6)) return;
  const osd = { date: `20XX/${NIGHTS[nightN - 1].date}`, time: '23:58:' + String(Math.floor(clock) % 60).padStart(2, '0'), tag: '점검 · 정상 상태' };
  if (viewMode.nm) { const p = pans.get(room.id) || [0, 0]; osd.pan = [p[0], p[1], PAN.yaw]; }
  feed.present(chkCtx, room, null, clock, osd, { glitch: chk.g });
}
$('#btn-check').addEventListener('click', () => { snd.click(); openCheck(); });
$('#chk-close').addEventListener('click', closeCheck);
$('#chk-cams').addEventListener('click', (e) => { const b = e.target.closest('button[data-k]'); if (b) { snd.switchCam(); chkSel(+b.dataset.k); } });
{ // 점검 화면도 끌어서 돌린다(나이트메어)
  const cv = $('#chk-view'); let d = null;
  cv.addEventListener('pointerdown', (e) => { if (viewMode.nm && chk) { d = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', (e) => { if (!d || !chk) return; const r = cv.getBoundingClientRect(); turnRoom(ROOMS[chk.list[chk.i]].id, (e.clientX - d.x) / r.width * 1.6, -(e.clientY - d.y) / r.height * 0.9); d = { x: e.clientX, y: e.clientY }; });
  for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => { d = null; });
}
window.addEventListener('keydown', (e) => {
  if ($('#ref-big').hidden) return;
  const c = e.code, digit = /^(?:Digit|Numpad)([0-9])$/.exec(c)?.[1];
  if (c === 'Escape') closeCheck();
  else if (c === 'ArrowLeft' || c === 'ArrowRight') { snd.switchCam(); chkSel(chk.i + (c === 'ArrowRight' ? 1 : -1)); }
  else if (digit) { const k = chk.list.findIndex((ri) => camNo(ri) === +digit); if (k >= 0) { snd.switchCam(); chkSel(k); } }
  else if (PANK[c] && viewMode.nm) held.add(c);
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);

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
  // blackout(정전), hand(렌즈를 치는 손)은 보고 중이 아닐 때 시작한다. sub(한 장면만 비치는 얼굴), osd(화면 글씨), self(돌아보는 '당신')
  ghost(e) {
    if (e.ghost === 'blackout' || e.ghost === 'hand') { pending.push(e); return; }
    if (e.ghost === 'osd') { osdMsg = { text: e.text, t: 2.8 }; snd.static(0.25, 0.1); return; }
    if (e.ghost === 'sub') { ghost = { type: 'sub', cam: sess.room, t: 0.075, show: 0, wait: 0 }; return; }
    // 감시실 침입 중에는 감시실 연출(돌아보는 '당신', 의자 뒤의 그것)을 침입이 끝난 뒤로 미룬다
    if ((e.ghost === 'self' || e.ghost === 'look') && (e.cam ?? 6) === SEC && sess.intr) { e.wait = true; pending.push(e); return; }
    if (e.ghost === 'self') { ghost = { type: 'self', cam: e.cam ?? 6, t: 80, show: 0, wait: 0 }; return; }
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
  // 감시실 침입: 손잡이 소리 → (절반쯤) 문이 삐걱 열리고 기록이 남는다 → 끝까지 두면 들어와 튀어나온다
  intrude(st) {
    if (st === 'start') { snd.handle(); setTimeout(() => snd.handle(), 1600); }
    else if (st === 'mid') { snd.creak(1.8); addLog('시스템', 'CAM 00 감시실 출입문 열림 감지'); }
    else if (st === 'fail') { snd.creak(0.6); hooks.scare(SEC); addLog('시스템', '감시실 출입문 개방 상태로 방치됨'); }
  },
  secBusy() { return !!(ghost && ghost.cam === SEC) || !!bo; },
  spawned(an) { if (an.cam !== sess.room && Math.random() < 0.6) snd.cue(an.kind); },
  sees(an) { return !viewMode.nm || inView(ROOMS[an.cam], an); },
};

// 감시실 문 잠금(나이트메어)
function lockDoor() {
  if (!sess || mode !== 'play' || !sess.cfg.intrude) return;
  const ip = sess.intr ? sess.intr.p : 0, r = sess.lock();
  // 이미 안으로 들어온 뒤라면 문이 닫히는 순간 화면이 잡음으로 크게 튀고, 걷히면 그것은 없다
  if (r === 'ok') { snd.slam(); glitch = Math.max(glitch, ip > 0.45 ? 1 : 0.3); if (ip > 0.45) snd.switchCam(); addLog('시스템', '감시실 출입문 잠김'); toast('감시실 문을 잠갔습니다', 'good'); }
  else if (r === 'far') { snd.bad(); toast('문은 CAM 00 감시실 화면을 보면서만 잠글 수 있습니다', 'bad'); }
  else if (r === 'none') { snd.click(); toast('감시실 문은 이미 잠겨 있습니다', 'bad'); }
}
$('#btn-lock').addEventListener('click', lockDoor);
const shown = (r, an) => (r === SEC && sess.intr ? { kind: 'intrude', p: sess.intr.p } : an); // 침입 중인 감시실 화면
function begin() {
  if ($('#btn-go').disabled) return;
  snd.init(); snd.click();
  sess = new Session(nightN, hooks, SPEED);
  resetOverlays(); dying = null; glitch = 1;
  $('#s-game').classList.remove('dying');
  $('#log').innerHTML = '';
  $('#night-label').textContent = `${sess.cfg.date} · ${sess.cfg.name}`;
  buildCams(); $('#btn-lock').hidden = !sess.cfg.intrude;
  pans.clear(); held.clear();
  addLog('시스템', `감시 시스템 가동. 카메라 ${sess.cams.length}대 연결됨.${sess.cfg.nightmare ? ' 원격 방향 조절 사용 가능.' : ''}`);
  mode = 'play'; show('s-game'); snd.static(0.5, 0.18);
}

function buildCams() {
  $('#cams').innerHTML = sess.cams.map((ri, i) => `<button class="cam${i === sess.cur ? ' on' : ''}" data-i="${i}" aria-label="${ROOMS[ri].cam} ${ROOMS[ri].name}"><canvas width="256" height="144"></canvas><span>${ROOMS[ri].cam.replace('CAM ', '')} · ${ROOMS[ri].name}</span></button>`).join('');
  thumbs = [...$('#cams').querySelectorAll('canvas')].map((c) => c.getContext('2d'));
  $('#cams').classList.toggle('many', sess.cams.length > 8);
}
$('#cams').addEventListener('click', (e) => { const b = e.target.closest('.cam'); if (b) select(+b.dataset.i); });

function select(i) {
  if (!sess || mode !== 'play' || bo || i < 0 || i >= sess.cams.length || i === sess.cur) return;
  sess.cur = i; glitch = 0.9; snd.switchCam();
  const bs = [...$('#cams').children];
  bs.forEach((b, k) => b.classList.toggle('on', k === i));
  // 작은 화면을 눌러 고른 뒤 화살표로 옮기면 눌렀던 버튼에 포커스 테두리가 남아 테두리가 두 개가 된다: 포커스도 같이 옮긴다
  if (bs.includes(document.activeElement)) bs[i].focus({ preventScroll: true });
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
  if (!sess || mode !== 'play' || scan || bo) return;
  mode = 'report'; repCam = sess.cur; repKind = null; snd.paper();
  renderReport(); $('#m-report').hidden = false;
}
function renderReport() {
  $('#rep-cams').innerHTML = sess.cams.map((ri, i) => `<button data-c="${i}" aria-pressed="${i === repCam}">${ROOMS[ri].cam} ${ROOMS[ri].name}</button>`).join('');
  $('#rep-kinds').innerHTML = kinds().map((k, i) => `<button data-k="${k.id}" aria-pressed="${k.id === repKind}"><kbd>${i + 1}</kbd>${k.label}<small>${k.desc}</small></button>`).join('');
  $('#rep-send').disabled = !repKind;
}
const kinds = () => CATEGORIES.filter((k) => !k.nm || (sess && sess.cfg.nightmare));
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
    addLog('시스템', '오보 기록됨. 신호 감쇠가 빨라집니다.');
  }
}

// ───────── 일시 정지
let pauseFrom = 'play'; // 보고서를 쓰다가 멈추면(창 전환 등) 재개할 때 보고서로 돌아간다
function pause(on) {
  if (on && (mode === 'play' || mode === 'report')) { pauseFrom = mode; // 연출 중에 멈춰도 화면 흔들림·번쩍임이 멈춘 채 남지 않게(재개하면 다음 프레임에 다시 정해진다)
    mode = 'pause'; $('#m-pause').hidden = false; snd.click();
    $('#s-game').classList.remove('shake'); $('#scare-flash').classList.remove('on');
  }
  else if (!on && mode === 'pause') { mode = pauseFrom === 'report' && !$('#m-report').hidden ? 'report' : 'play'; $('#m-pause').hidden = true; }
}
$('#btn-resume').addEventListener('click', () => pause(false));
$('#btn-quit').addEventListener('click', () => { $('#m-pause').hidden = true; toTitle(); });
function toTitle() {
  resetOverlays(); sess = null; held.clear(); snd.servo && snd.servo(false);
  viewMode.nm = false; pans.clear(); document.body.classList.remove('nightmare'); dying = null; mode = 'title'; snd.setTension(0);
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
  if (n < 3) data.unlocked = Math.max(data.unlocked, n + 1); else if (n === 3) data.cleared = true;
  save(data); snd.ok();
  if (NIGHTS[n - 1].nightmare) return showResult({ head: '근무 일지 · 철거 전날', title: `${NIGHTS[n - 1].name} 근무 완료`, lines: NM_ENDING, sum, next: toTitle, nextLabel: '처음으로' });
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
  if ((mode === 'play' || mode === 'report') && !bo) sess.update(dt);
  if (!sess || mode === 'result') return;
  glitch = Math.max(0, glitch - dt * 2.5);
  if (flickT > 0) { flickT -= dt; feed.dim = 0.25; if (flickT <= 0) { document.body.classList.remove('flick'); feed.dim = 0; } }
  if (scan && mode !== 'dying') { scan.t -= Math.min(rawDt, 0.25); if (scan.t <= 0) resolveScan(); } // 확인 중 표시는 실제 시간으로(느린 기기에서 늘어지지 않게)

  if (dying) { dyingFrame(dt); return; }

  // 미뤄 둔 큰 연출 시작
  if (pending.length && mode === 'play' && !scan && !jump && !bo && !hand && !sess.intr) {
    const e = pending.shift();
    if (e.wait) { e.wait = false; hooks.ghost(e); }
    else if (e.ghost === 'blackout') { bo = { t: 0, cues: {} }; ghost = null; }
    else { hand = { cam: sess.room, t: 0 }; snd.slap(); glitch = Math.max(glitch, 0.55); $('#s-game').classList.add('shake'); }
  }
  if (bo) { blackoutFrame(dt); return; }
  for (const k in smear) { smear[k].a -= dt / 28; if (smear[k].a <= 0) delete smear[k]; }
  if (osdMsg) { osdMsg.t -= dt; if (osdMsg.t <= 0) osdMsg = null; }
  const ri = sess.room;
  let panned = false;
  if (sess.cfg.nightmare && mode === 'play' && held.size) { let a = 0, b = 0; for (const k of held) if (PANK[k]) { a += PANK[k][0]; b += PANK[k][1]; } if (a || b) panned = turn(a * 0.85 * dt, b * 0.55 * dt); }
  panSnd = Math.max(0, panSnd - dt); snd.servo && snd.servo(panSnd > 0);
  const an = sess.anoms.get(ri);
  const gl = ghostFrame(dt, ri, an);
  const view = (x) => (x && x.vanish != null ? null : x); // 사라진 인물은 그리지 않는다
  if (jump) { // 튀어나온 얼굴
    jump.t += rawDt;
    const flash = $('#scare-flash');
    if (jump.t < 0.85) {
      flash.classList.toggle('on', jump.t < 0.5 && Math.random() < 0.6);
      const st = jump.t < 0.07 ? 0 : jump.t < 0.15 ? 1 : 2; // 멀리서 → 다가오며 → 렌즈 앞(달려드는 세 장면)
      feed.present(feedCtx, ROOMS[jump.cam], { kind: 'scare', mode: 'face', st }, clock, osdFor(null), { glitch: (st < 2 ? 0.35 : 0.15) + Math.random() * 0.4 });
    } else { smear[jump.cam] = { a: 1, x: 0.3 + Math.random() * 0.4 }; jump = null; flash.classList.remove('on'); $('#s-game').classList.remove('shake'); glitch = 1; snd.static(0.5, 0.25); }
  }
  let hv = null;
  if (hand) { // 손바닥이 렌즈에 '쾅' 붙었다가, 떨면서 아래로 미끄러져 사라지고 피 얼룩이 남는다
    hand.t += dt; const t = hand.t;
    // 오른손이 '쾅' → 0.45초 뒤 왼손이 한 번 더 '쾅' → 둘 다 떨다가, 끼익 긁으며 아래로 미끄러진다
    if (t > 0.45 && !hand.s2) { hand.s2 = true; snd.slap(); glitch = Math.max(glitch, 0.5); $('#s-game').classList.add('shake'); }
    if (t > 1.25 && !hand.sq) { hand.sq = true; snd.squeak(1.3); }
    if (t > 1.25) smear[hand.cam] = { a: Math.max(smear[hand.cam]?.a ?? 0, Math.min(1, (t - 1.25) / 1.2)), x: 0.5, prints: hand.prints };
    if (t > 2.7 || ri !== hand.cam) hand = null;
    else {
      const one = (t0, x, rot, flip) => { const u = t - t0; if (u < 0) return null; const slide = u > 1.25 - t0 ? u - (1.25 - t0) : 0;
        return { s: u < 0.12 ? 1.28 - u * 2.3 : 1, a: slide ? Math.max(0, 1 - slide / 1.4) : 1, y: slide ? slide * (flip ? 0.33 : 0.4) : (Math.random() - 0.5) * 0.008, x: x + (slide ? 0 : (Math.random() - 0.5) * 0.006), rot, flip }; };
      hv = [one(0.45, 0.24, 0.26, true), one(0, 0.66, -0.12, false)].filter(Boolean); if (hv[1]) { hv[0].s *= 0.88; hv[0].y += 0.07; }
      // 붙어 있는 동안 경련하듯 움찔거리고, 유리를 누르며 손가락을 벌린다
      if (t < 1.25) for (const h of hv) { if (Math.random() < 0.12) h.rot += (Math.random() - 0.5) * 0.08; h.s *= 1 + Math.min(0.05, t * 0.04); }
      // 핏자국은 손이 미끄러지기 시작한 자리에 손 모양 그대로 남는다
      if (t <= 1.25 && hv.length === 2) hand.prints = hv.map((h) => ({ x: h.x, y: h.y, s: h.s, rot: h.rot, flip: h.flip }));
    }
  }
  // 화면 흔들림은 지금 벌어지는 연출에서 매 프레임 정한다(연출 도중 카메라를 바꿔도 흔들림이 남지 않게)
  $('#s-game').classList.toggle('shake', !!jump || (!!hand && (hand.t <= 0.18 || (hand.t > 0.45 && hand.t <= 0.6))));
  const sm = smear[ri], osd = osdFor(an);
  if (sess.cfg.nightmare) { const p = pans.get(ROOMS[ri].id) || [0, 0]; osd.pan = [p[0], p[1], PAN.yaw]; }
  if (osdMsg) osd.label = Math.random() < 0.88 ? osdMsg.text : `${ROOMS[ri].cam}  ▒▒▒`;
  const opt = { glitch: scan ? Math.max(glitch, 0.12) : glitch, glimpse: gl.draw || false, hand: hv, smear: sm ? sm.a : 0, smearX: sm ? sm.x : 0, prints: sm?.prints };
  if (gl.draw === 'self' && ghost) { const k = Math.min(1, (4.5 - ghost.show) / 3.2), e = k * k * (3 - 2 * k); opt.zoom = { s: 1 + e * 1.9, x: 0.5, y: 0.46 }; }
  if (gl.draw === 'sub') { feed.present(feedCtx, ROOMS[ri], { kind: 'scare', mode: 'face' }, clock, osd, { glitch: 0.1 }); frameT = 0; }
  else if (!jump && frameDue(dt, glitch > 0.6 || gl.start || !!hv || !!osdMsg || gl.draw === 'self' || (panned && frameT > 0.04))) feed.present(feedCtx, ROOMS[ri], shown(ri, view(an)), clock, osd, opt);
  thumbT -= dt;
  if (thumbT <= 0 && thumbs.length) {
    thumbT = 0.07;
    const i = thumbI++ % thumbs.length, r = sess.cams[i];
    const tg = ghost && ghost.type === 'thumb' && ghost.cam === r && r !== ri;
    const ts = smear[r];
    feed.present(thumbs[i], ROOMS[r], shown(r, view(sess.anoms.get(r))), clock, null, { thumb: true, glitch: i === sess.cur ? glitch : tg ? 0.08 : 0, glimpse: tg, smear: ts ? ts.a : 0, smearX: ts ? ts.x : 0, prints: ts?.prints });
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
// 깜짝 등장 진행. { draw: 메인 화면에 그릴 것(true=그것 | 'self' | 'sub'), start: 막 나타난 순간 }
function ghostFrame(dt, ri, an) {
  const no = { draw: false, start: false };
  if (!ghost) return no;
  const g = ghost;
  if (g.type === 'sub') { // 한 장면(약 0.07초)만 얼굴이 끼어든다. 소리 없이
    if (ri !== g.cam || an?.kind === 'figure') { ghost = null; return no; }
    g.t -= dt; if (g.t <= 0) { ghost = null; return no; }
    return { draw: 'sub', start: false };
  }
  if (an && an.kind === 'figure' && g.cam === ri && !g.show) { g.wait += dt; if (g.wait > 6) ghost = null; return no; } // 다른 인물과 겹치지 않게
  if (g.type === 'thumb') {
    g.t -= dt;
    if (ri === g.cam) { ghost = null; glitch = 0.9; snd.static(0.3, 0.2); snd.breath(); return no; } // 눌러 보면 없다. 대신 등 뒤에서 숨소리
    if (g.t <= 0) ghost = null;
    return no;
  }
  if ((g.type === 'look' || g.type === 'self') && !g.show) { // 화면을 바꾸고 잡음이 가라앉은 뒤에 보인다
    g.t -= dt; if (g.t <= 0) { ghost = null; return no; }
    if (ri !== g.cam) { g.delay = 0; return no; }
    g.delay = (g.delay || 0) + dt; if (g.delay < 0.45) return no; g.show = g.type === 'self' ? 4.5 : 0.6;
  }
  if (g.type === 'flash' && !g.show) { if (ri !== g.cam) { g.cam = ri; } g.show = g.t; }
  if (g.show > 0) {
    const first = !g.started; g.started = true; g.show -= dt;
    const draw = g.type === 'self' ? 'self' : true;
    if (first) { if (g.type === 'self') { snd.neck(); snd.setTension(0.9); } else snd.glimpse(); return { draw, start: true }; }
    if (g.show <= 0 || ri !== g.cam) {
      ghost = null; glitch = 1; snd.cut(); snd.static(0.4, 0.25);
      if (g.type === 'self') snd.breath(); // 화면에서 사라지자 바로 등 뒤에서
      return no;
    }
    return { draw, start: false };
  }
  return no;
}
// 꺼진 모니터 유리에 비치는 얼굴(좌우 반전·흑백·흐림)을 한 번만 만들어 둔다
let reflC = null;
function reflectImage() {
  if (reflC) return reflC;
  const img = ghostPortrait() || faceImage(), c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d');
  x.filter = 'blur(4px) grayscale(1) contrast(1.15) brightness(0.85)'; x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(img, 0, 0); x.filter = 'none'; x.setTransform(1, 0, 0, 1, 0, 0);
  // 유리에 비친 상은 가장자리가 어둠에 녹아든다(둥글게 흐려지는 테두리)
  const m = x.createRadialGradient(c.width / 2, c.height * 0.52, c.width * 0.12, c.width / 2, c.height * 0.52, c.width * 0.62);
  m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = m; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'source-over';
  return (reflC = c);
}
// 정전: 깜빡임 → 모든 화면이 꺼진다 → 어둠 속 등 뒤로 다가오는 발소리, 꺼진 모니터 유리에 비친 얼굴 → 전기가 돌아오면 모든 카메라에 그것이 서 있다
function blackoutFrame(dt) {
  bo.t += dt; const t = bo.t, game = $('#s-game'), ri = sess.room;
  const once2 = (k, fn) => { if (!bo.cues[k]) { bo.cues[k] = true; fn(); } };
  const black = (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, c.canvas.width, c.canvas.height); };
  const OFF = 0.75, ON = 5.4, END = 6.9;
  if (t < OFF) { // 형광등이 몇 번 떨린다
    once2('a', () => { document.body.classList.add('flick'); snd.static(0.4, 0.15); });
    if (t > 0.45) once2('pd', () => snd.powerDown());
    feed.dim = Math.random() < 0.5 ? 0.7 : 0.1;
    if (frameDue(dt, true)) feed.present(feedCtx, ROOMS[ri], sess.anoms.get(ri), clock, osdFor(null), { glitch: 0.3 });
    return;
  }
  if (t < ON) {
    once2('off', () => { document.body.classList.remove('flick'); feed.dim = 0; game.classList.add('off'); thumbs.forEach(black); snd.cut(); });
    if (t > OFF + 0.7) once2('steps', () => snd.stepsBehind(7, 0.5));
    if (t > OFF + 2.6) once2('hb', () => snd.heartbeat());
    if (t > OFF + 3.9) once2('br', () => snd.breath());
    // 꺼진 화면 사이 미리 굽기(다시 켜지는 순간 끊기지 않게)
    const k = Math.floor((t - OFF) / 0.35);
    if (k < sess.cams.length && !bo.cues['p' + k]) { bo.cues['p' + k] = true; const r = sess.cams[k]; feed.get(ROOMS[r], sess.anoms.get(r), clock, r === ri ? 'near' : true); }
    // 꺼진 모니터 유리: 희미한 반사광, 그리고 내 어깨 너머로 서서히 떠오르는 얼굴
    bo.dt = (bo.dt || 0) + dt; if (bo.dt < 0.06) return; bo.dt = 0;
    black(feedCtx);
    const W = 1280, H = 720, gl = feedCtx.createLinearGradient(0, 0, W, H);
    gl.addColorStop(0, 'rgba(60,66,60,.10)'); gl.addColorStop(0.45, 'rgba(20,22,20,.03)'); gl.addColorStop(1, 'rgba(40,44,40,.07)');
    feedCtx.fillStyle = gl; feedCtx.fillRect(0, 0, W, H);
    // 화면 앞에 앉은 내 머리와 어깨의 그림자
    feedCtx.fillStyle = 'rgba(0,0,0,.6)'; feedCtx.beginPath(); feedCtx.ellipse(W * 0.47, H * 0.62, 120, 150, 0, 0, 7); feedCtx.fill(); feedCtx.fillRect(W * 0.2, H * 0.82, W * 0.55, H * 0.2);
    const ra = t < 2.6 ? 0 : Math.min(1, (t - 2.6) / 2.2), wob = 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 3.1);
    if (ra > 0) { const img = reflectImage(); feedCtx.globalAlpha = ra * 0.26 * wob; feedCtx.drawImage(img, W * 0.42, -H * 0.12, W * 0.62, H * 1.3); feedCtx.globalAlpha = 1; }
    return;
  }
  if (t < END) { // 전기가 돌아오자 모든 화면에 그것이 서서 카메라를 올려다본다
    once2('on', () => { game.classList.remove('off'); snd.powerUp(); snd.sting(); snd.glimpse(); glitch = 0.8; thumbT = 0; });
    const g = Math.max(0.12, 0.8 - (t - ON) * 0.9);
    if (frameDue(dt, true)) feed.present(feedCtx, ROOMS[ri], sess.anoms.get(ri), clock, osdFor(null), { glitch: g * (Math.random() < 0.7 ? 1 : 0.2), glimpse: 'near' });
    thumbT -= dt;
    if (thumbT <= 0) { thumbT = 0.06; const i = thumbI++ % thumbs.length, r = sess.cams[i]; feed.present(thumbs[i], ROOMS[r], sess.anoms.get(r), clock, null, { thumb: true, glitch: 0.2, glimpse: true }); }
    return;
  }
  bo = null; glitch = 1; snd.cut(); snd.static(0.5, 0.25);
  thumbs.forEach((c, i) => { const r = sess.cams[i]; feed.present(c, ROOMS[r], sess.anoms.get(r), clock, null, { thumb: true }); });
  addLog('시스템', '전원 복구됨. 일부 영상 기록 손상.');
}
function titleFrame(dt) {
  titleNext -= dt;
  if (titleNext <= 0) { titleFig = 0.22; titleNext = 14 + Math.random() * 12; }
  titleFig = Math.max(0, titleFig - dt);
  const an = titleFig > 0 ? { kind: 'figure', target: 0, p: 0.15 } : null;
  if (ghostReady() && frameDue(dt, false)) feed.present(titleCtx, ROOMS[0], an, clock, null, { glitch: titleFig > 0 ? 0.5 : 0 });
}
function frame(now) {
  rawDt = Math.min(0.5, (now - last) / 1000); const dt = Math.min(0.1, rawDt); last = now; clock += dt;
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
  const c = e.code, digit = /^Digit([0-9])$/.exec(c)?.[1] ?? /^Numpad([0-9])$/.exec(c)?.[1];
  if (PANK[c] && sess && sess.cfg.nightmare) { held.add(c); if (mode === 'play') return; }
  if (mode === 'play') {
    if (digit) select(camIndex(digit));
    else if (c === 'ArrowRight') select((sess.cur + 1) % sess.cams.length);
    else if (c === 'ArrowLeft') select((sess.cur - 1 + sess.cams.length) % sess.cams.length);
    else if (c === 'KeyR' || c === 'Space') { e.preventDefault(); openReport(); }
    else if (c === 'KeyL') lockDoor();
    else if (c === 'Escape') pause(true);
  } else if (mode === 'report') {
    if (digit && +digit >= 1 && +digit <= kinds().length) { repKind = kinds()[+digit - 1].id; snd.write(0.3); renderReport(); }
    else if (c === 'ArrowRight' || c === 'ArrowLeft') { repCam = (repCam + (c === 'ArrowRight' ? 1 : -1) + sess.cams.length) % sess.cams.length; snd.write(0.22); renderReport(); }
    else if (c === 'Enter') { e.preventDefault(); sendReport(); }
    else if (c === 'Escape') closeReport();
  } else if (mode === 'pause') {
    if (c === 'Escape') pause(false);
  } else if (mode === 'title') {
    if (c === 'Escape') openPanel(null);
  }
});
window.addEventListener('keyup', (e) => held.delete(e.code));
window.addEventListener('blur', () => { held.clear(); pause(true); });
// 나이트메어: 메인 화면을 끌어서 카메라를 돌린다(터치·마우스)
let drag = null;
$('#feed').addEventListener('pointerdown', (e) => { if (sess && sess.cfg.nightmare && mode === 'play') { drag = { x: e.clientX, y: e.clientY }; $('#feed').setPointerCapture(e.pointerId); } });
$('#feed').addEventListener('pointermove', (e) => {
  if (!drag || !sess || mode !== 'play' || bo) return;
  const r = $('#feed').getBoundingClientRect(), dx = (e.clientX - drag.x) / r.width, dy = (e.clientY - drag.y) / r.height;
  drag = { x: e.clientX, y: e.clientY }; turn(dx * 1.6, -dy * 0.9);
});
for (const ev of ['pointerup', 'pointercancel']) $('#feed').addEventListener(ev, () => { drag = null; });

applySettings(); renderTitle();
requestAnimationFrame(frame);
// 디버그/확장용 훅
window.__bs = { get sess() { return sess; }, get mode() { return mode; }, get bo() { return bo; }, get scan() { return scan; }, ROOMS };
