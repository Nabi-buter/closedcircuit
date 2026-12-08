// CCTV 영상 렌더러: 장면 → 조명 → 색보정 → 노이즈/왜곡 → OSD
import { W, H, figure } from './draw.js';

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export class Feed {
  constructor() {
    this.buf = mk(W, H); this.b = this.buf.getContext('2d');
    this.dk = mk(W, H); this.d = this.dk.getContext('2d');
    this.noise = Array.from({ length: 6 }, () => {
      const c = mk(320, 180), x = c.getContext('2d'), im = x.createImageData(320, 180);
      for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = Math.random() * 200; }
      x.putImageData(im, 0, 0); return c;
    });
    this.dim = 0;
  }

  scene(room, an, t) {
    const c = this.b;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    room.base(c, t);
    const items = [];
    for (const o of room.objects) {
      if (an && an.kind === 'missing' && an.target === o.id) continue;
      const alt = !!(an && an.kind === 'moved' && an.target === o.id);
      items.push([alt && o.az != null ? o.az : o.z, () => o.draw(c, alt, t)]);
    }
    for (const e of room.extras) if (an && an.kind === 'extra' && an.target === e.id) items.push([e.z, () => e.draw(c, t)]);
    if (an && an.kind === 'figure') {
      const f = room.figures[an.target], p = an.p || 0, k = p * p;
      const y = f.y + (f.ny - f.y) * k;
      items.push([y, () => figure(c, f.x + (f.nx - f.x) * k, y, f.s + (f.ns - f.s) * k, { t, eyes: p > 0.45 })]);
    }
    items.sort((a, b) => a[0] - b[0]).forEach((i) => i[1]());

    // 조명: 어둠 레이어에 빛 웅덩이를 뚫는다
    const off = an && an.kind === 'light';
    const blink = off && Math.sin(t * 31) * Math.sin(t * 4.7) > 0.86;
    const d = this.d, dark = Math.min(0.95, room.dark + this.dim);
    d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, W, H);
    d.fillStyle = `rgba(3,5,4,${off && !blink ? 0.93 : dark})`; d.fillRect(0, 0, W, H);
    if (!off || blink) {
      d.globalCompositeOperation = 'destination-out';
      for (const L of room.lights) {
        const g = d.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
        g.addColorStop(0, 'rgba(0,0,0,.92)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        d.fillStyle = g; d.fillRect(0, 0, W, H);
      }
    }
    c.drawImage(this.dk, 0, 0);
    // 저채도 + 녹회색 톤
    c.globalCompositeOperation = 'saturation'; c.fillStyle = 'rgba(128,128,128,.7)'; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'multiply'; c.fillStyle = '#c3d0bc'; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
  }

  present(ctx, room, an, t, osd, opt = {}) {
    this.scene(room, an, t);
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
        ctx.drawImage(this.buf, 0, sy, W, sh, (off * cw) / W, (sy * ch) / H, cw, (sh * ch) / H + 1);
      }
    } else ctx.drawImage(this.buf, 0, 0, cw, ch);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    ctx.globalAlpha = Math.min(1, 0.11 + g * 0.6);
    ctx.drawImage(this.noise[(Math.random() * 6) | 0], 0, 0, cw, ch);
    ctx.globalAlpha = 1;
    const by = (((t * 0.07) % 1.3) - 0.15) * ch, bh = ch * 0.12;
    const gr = ctx.createLinearGradient(0, by - bh, 0, by + bh);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(230,255,230,.05)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, by - bh, cw, bh * 2);

    if (!opt.thumb) {
      const v = ctx.createRadialGradient(cw / 2, ch / 2, ch * 0.35, cw / 2, ch / 2, ch * 0.95);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, cw, ch);
    }
    if (osd) this.osd(ctx, cw, ch, room, osd, t);
    ctx.restore();
  }

  osd(ctx, cw, ch, room, o, t) {
    const fs = Math.round(ch * 0.042), pad = Math.round(ch * 0.04);
    ctx.font = `700 ${fs}px "Nanum Gothic Coding", monospace`;
    ctx.textBaseline = 'top';
    const txt = (s, x, y, al = 'left', col = '#e6ebe0') => {
      ctx.textAlign = al; ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillText(s, x + 2, y + 2); ctx.fillStyle = col; ctx.fillText(s, x, y);
    };
    txt(`${room.cam}  ${room.name}`, pad, pad);
    txt(o.date, cw - pad, pad, 'right');
    txt(o.time, cw - pad, pad + fs * 1.25, 'right');
    if (Math.floor(t * 1.4) % 2 === 0) { ctx.fillStyle = '#d23b2b'; ctx.beginPath(); ctx.arc(pad + fs * 0.4, ch - pad - fs * 0.5, fs * 0.32, 0, Math.PI * 2); ctx.fill(); }
    txt('REC', pad + fs, ch - pad - fs);
    txt(o.tag || 'SEWON B-WING', cw - pad, ch - pad - fs, 'right', 'rgba(230,235,224,.7)');
  }
}
