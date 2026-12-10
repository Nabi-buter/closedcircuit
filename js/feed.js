// CCTV 영상 렌더러.
// 1) 굽기(bake): 3D 장면을 찍고 색보정+흐림까지 한 장으로 만들어 캐시(정적 장면이므로 매 프레임 다시 찍을 필요가 없다)
// 2) 출력(present): 광각 왜곡 → 반전/찢김 → 노이즈 → 롤링 바 → 비네팅 → OSD
import { W, H, renderRoom, prepare, ghostHand, handPrint, ghostPortrait, panKey, mode } from './world.js';
import { tex } from './tex.js';
import { handImage, smearImage } from './kit.js';
import { loadGhost } from './ghost.js';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const MAX_CACHE = 48;

export class Feed {
  constructor() {
    this.cache = new Map();
    this.dk = mk(W, H); this.d = this.dk.getContext('2d');
    this.half = mk(W / 2, H / 2); this.hc = this.half.getContext('2d');
    this.ta = mk(W, H); this.tac = this.ta.getContext('2d');
    this.db = mk(W, H); this.dbc = this.db.getContext('2d');
    this.noise = Array.from({ length: 8 }, () => {
      const c = mk(320, 180), x = c.getContext('2d'), im = x.createImageData(320, 180);
      for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (Math.random() - 0.5) * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
      x.putImageData(im, 0, 0); return c;
    });
    this.zc = mk(W, H); this.zx = this.zc.getContext('2d');
    this.dim = 0;
  }

  // 캐시 키: 같은 모습이면 같은 키. 인물은 접근 정도를 20단계로 끊어 굽는다(조금씩 '움직인' 것처럼 보인다)
  key(room, an, t, gl) { return this.key0(room, an, t) + (gl ? '|g' + gl : '') + panKey(room.id) + (mode.nm ? '|N' : ''); }
  key0(room, an, t) {
    if (!an || an.kind === 'camera') return room.id;
    if (an.kind === 'light') return Math.sin(t * 31) * Math.sin(t * 4.7) > 0.86 ? room.id : room.id + '|dark';
    if (an.kind === 'scare') return `${room.id}|scare:${an.mode}${an.mode === 'face' ? ':' + (an.st ?? 2) : ''}${an.dark ? '|dark' : ''}`;
    if (an.kind === 'intrude') return `${room.id}|in:${Math.round(an.p * 12)}`;
    if (an.kind === 'figure') return `${room.id}|f${an.target}:${Math.round((an.p || 0) * 20)}:${an.p > 0.45 ? 'e' : ''}`;
    return `${room.id}|${an.kind}:${an.target}${an.k ? ':' + an.k : ''}`;
  }
  get(room, an, t, gl = false) {
    const k = this.key(room, an, t, gl);
    let img = this.cache.get(k);
    if (img) { this.cache.delete(k); this.cache.set(k, img); return img; }
    img = this.bake(room, an, k.includes('|dark'), gl);
    this.cache.set(k, img);
    if (this.cache.size > MAX_CACHE) this.cache.delete(this.cache.keys().next().value);
    return img;
  }

  // 방마다 장면 준비 → 기본 화면 굽기. onStep(i, room)으로 진행을 알린다(사이사이 화면이 멈추지 않게 한 프레임씩 쉰다)
  async preload(rooms, onStep) {
    const breath = () => new Promise((r) => requestAnimationFrame(() => r()));
    await loadGhost(); // 그것의 3D 모델
    try { ghostHand(); handPrint(); ghostPortrait(); } catch (e) { console.error(e); } // 렌즈에 붙는 손·모니터에 비치는 얼굴 그림을 미리 만든다
    for (let i = 0; i < rooms.length; i++) {
      await prepare(rooms[i]); await breath();
      this.get(rooms[i], null, 0); await breath();
      onStep && onStep(i, rooms[i]);
    }
  }

  bake(room, an, dark, gl = false) {
    const cv = mk(W, H), c = cv.getContext('2d');
    renderRoom(room, an, dark, c, gl);
    // 렌즈 얼룩 / 노출 불균일
    c.globalCompositeOperation = 'overlay'; c.globalAlpha = 0.45; c.drawImage(tex('grime'), 0, 0, W, H); c.globalAlpha = 1;
    // 저채도 + 녹회색 톤, 살짝 대비
    c.globalCompositeOperation = 'saturation'; c.fillStyle = 'rgba(128,128,128,.72)'; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'multiply'; c.fillStyle = '#c4d0bc'; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'soft-light'; c.fillStyle = 'rgba(40,40,40,.35)'; c.fillRect(0, 0, W, H);
    // 저해상도 감시 카메라처럼 디테일을 뭉갠다
    c.globalCompositeOperation = 'source-over';
    this.hc.clearRect(0, 0, W / 2, H / 2); this.hc.drawImage(cv, 0, 0, W / 2, H / 2);
    c.globalAlpha = an && an.kind === 'scare' && an.mode === 'face' ? 0.2 : 0.55; // 점프 스케어는 또렷하게
    c.drawImage(this.half, 0, 0, W, H); c.globalAlpha = 1;
    return cv;
  }

  // 광각 렌즈(배럴) 왜곡: 세로·가로 띠를 두 번 다시 그려 근사한다
  barrel(src, k = 0.14) {
    const a = this.tac, b = this.dbc;
    a.clearRect(0, 0, W, H); b.clearRect(0, 0, W, H);
    for (let x = 0; x < W; x += 2) {
      const dx = (x + 1 - W / 2) / (W / 2), sc = (1 + k) / (1 + k * dx * dx), h = H * sc;
      a.drawImage(src, x, 0, 2, H, x, (H - h) / 2, 2, h);
    }
    const k2 = k * 0.75;
    for (let y = 0; y < H; y += 2) {
      const dy = (y + 1 - H / 2) / (H / 2), sc = (1 + k2) / (1 + k2 * dy * dy), w = W * sc;
      b.drawImage(this.ta, 0, y, W, 2, (W - w) / 2, y, w, 2);
    }
    return this.db;
  }

  present(ctx, room, an, t, osd, opt = {}) {
    let src = this.get(room, an, t, opt.glimpse || false);
    if (!opt.thumb) src = this.barrel(src);
    if (opt.zoom && opt.zoom.s > 1.001) { // 카메라가 저절로 당겨진다(디지털 줌)
      const z = opt.zoom, sw = W / z.s, sh = H / z.s, sx = Math.min(W - sw, Math.max(0, z.x * W - sw / 2)), sy = Math.min(H - sh, Math.max(0, z.y * H - sh / 2));
      this.zx.drawImage(src, sx, sy, sw, sh, 0, 0, W, H); src = this.zc;
    }
    const cw = ctx.canvas.width, ch = ctx.canvas.height;
    const cam = an && an.kind === 'camera' ? an.variant : null;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cw, ch);
    if (cam === 'mirror') { ctx.translate(cw, 0); ctx.scale(-1, 1); }
    let g = opt.glitch || 0;
    if (cam === 'tear') g = Math.max(g, Math.random() < 0.35 ? 0.7 : 0.18);
    if (g > 0.03) {
      const n = 14;
      for (let i = 0; i < n; i++) {
        const sy = (i * H) / n, sh = H / n, off = Math.random() < g ? (Math.random() - 0.5) * g * 70 : 0;
        ctx.drawImage(src, 0, sy, W, sh, (off * cw) / W, (sy * ch) / H, cw, (sh * ch) / H + 1);
      }
    } else ctx.drawImage(src, 0, 0, cw, ch);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // 가끔 한 줄이 옆으로 밀리는 신호 잡음
    if (!opt.thumb && Math.random() < 0.08) { const y = Math.random() * ch, h = 2 + Math.random() * 6; ctx.drawImage(ctx.canvas, 0, y, cw, h, (Math.random() - 0.5) * 16, y, cw, h); }
    // 렌즈에 남은 피 얼룩 / 렌즈에 붙은 손(초점이 안 맞아 뿌옇다)
    const pr = opt.smear > 0 && opt.prints ? handPrint() : null;
    if (pr) for (const h of opt.prints) { // 손이 있던 자리에 손 모양 그대로 남은 핏자국
      const hw = cw * 0.58 * h.s, hh = hw * (pr.width ? (pr.height / 1.7) / pr.width : 1);
      ctx.save(); ctx.globalAlpha = Math.min(1, opt.smear) * 0.8; ctx.translate(cw * h.x, ch * (0.5 + h.y)); ctx.rotate(h.rot || 0); if (h.flip) ctx.scale(-1, 1);
      ctx.drawImage(pr, -hw / 2, -hh * 0.55, hw, hh * 1.7); ctx.restore();
    } else if (opt.smear > 0) { const sm = smearImage(), sx = opt.smearX ?? 0.6; ctx.globalAlpha = Math.min(1, opt.smear) * 0.7; ctx.drawImage(sm, cw * (sx - 0.22), -ch * 0.05 + (1 - Math.min(1, opt.smear)) * ch * 0.05, cw * 0.44, ch * 1.05); ctx.globalAlpha = 1; }
    if (opt.hand) for (const h of [].concat(opt.hand)) { // 손 하나 또는 둘(둘째는 왼손: 좌우를 뒤집는다)
      const hi = ghostHand() || handImage(), hw = cw * 0.58 * h.s, hh = hw * (hi.height / hi.width);
      ctx.save(); ctx.globalAlpha = h.a;
      ctx.translate(cw * h.x, ch * (0.5 + h.y)); ctx.rotate(h.rot || 0); if (h.flip) ctx.scale(-1, 1); ctx.drawImage(hi, -hw / 2, -hh * 0.55, hw, hh); ctx.restore();
    }
    if (this.dim) { ctx.fillStyle = `rgba(0,0,0,${this.dim})`; ctx.fillRect(0, 0, cw, ch); }
    // 노출 미세 흔들림
    if (!opt.thumb) { ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; ctx.fillRect(0, 0, cw, ch); }

    // 센서 노이즈(어두운 곳에서 더 거칠다)
    const nz = this.noise[(Math.random() * this.noise.length) | 0];
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = Math.min(1, (opt.thumb ? 0.12 : 0.17) + g * 0.6); ctx.drawImage(nz, 0, 0, cw, ch);
    ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.025 + g * 0.2; ctx.drawImage(nz, 0, 0, cw, ch);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    const by = (((t * 0.07) % 1.3) - 0.15) * ch, bh = ch * 0.12;
    const gr = ctx.createLinearGradient(0, by - bh, 0, by + bh);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(230,255,230,.05)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, by - bh, cw, bh * 2);

    if (!opt.thumb) {
      const v = ctx.createRadialGradient(cw / 2, ch / 2, ch * 0.3, cw / 2, ch / 2, ch * 0.98);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.7, 'rgba(0,0,0,.25)'); v.addColorStop(1, 'rgba(0,0,0,.8)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, cw, ch);
    }
    if (osd) this.osd(ctx, cw, ch, room, osd, t);
    ctx.restore();
  }

  osd(ctx, cw, ch, room, o, t) {
    const fs = Math.round(ch * 0.042), pad = Math.round(ch * 0.045);
    ctx.font = `700 ${fs}px "Nanum Gothic Coding", monospace`;
    ctx.textBaseline = 'top';
    const txt = (s, x, y, al = 'left', col = '#e6ebe0') => {
      ctx.textAlign = al; ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillText(s, x + 2, y + 2); ctx.fillStyle = col; ctx.fillText(s, x, y);
    };
    txt(o.label ?? `${room.cam}  ${room.name}`, pad, pad, 'left', o.label ? '#e8d8d0' : undefined);
    txt(o.date, cw - pad, pad, 'right');
    txt(o.time, cw - pad, pad + fs * 1.25, 'right');
    if (Math.floor(t * 1.4) % 2 === 0) { ctx.fillStyle = '#d23b2b'; ctx.beginPath(); ctx.arc(pad + fs * 0.4, ch - pad - fs * 0.5, fs * 0.32, 0, Math.PI * 2); ctx.fill(); }
    txt('REC', pad + fs, ch - pad - fs);
    txt(o.tag || 'SEWON B-WING', cw - pad, ch - pad - fs, 'right', 'rgba(230,235,224,.7)');
    if (o.pan) { // 나이트메어: 카메라 방향(PTZ) 표시
      const [yw, pt] = o.pan, bw = cw * 0.18, bx = cw / 2 - bw / 2, by = ch - pad - fs * 0.45, k = -yw / o.pan[2];
      ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(bx - 2, by - 2, bw + 4, 6);
      ctx.fillStyle = 'rgba(230,235,224,.55)'; ctx.fillRect(bx, by, bw, 2); ctx.fillRect(cw / 2 - 1, by - 4, 2, 10);
      ctx.fillStyle = '#e6ebe0'; ctx.fillRect(cw / 2 + k * bw / 2 - 3, by - 6, 6, 14);
      const deg = (r) => `${r > 0.004 ? '+' : r < -0.004 ? '−' : ' '}${String(Math.round(Math.abs(r) * 57.3)).padStart(2, '0')}°`;
      ctx.font = `700 ${Math.round(fs * 0.8)}px "Nanum Gothic Coding", monospace`;
      txt(`PAN ${deg(-yw)}  TILT ${deg(pt)}`, cw / 2, by - fs * 1.25, 'center', 'rgba(230,235,224,.8)');
    }
  }
}
