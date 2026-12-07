/** Speed streaks, boost glow, vignette, and lightning over the course. */
import { clamp } from '../math/utils.js';
import { hash01 } from './DayCycle.js';
import { hex, rgba } from './color.js';

export class Effects {
  /** A short fan of speed lines in the rider's wake. */
  burstAt(level, t) {
    this.burst = { level, t0: t };
  }

  drawVignette(ctx, L, a) {
    const ex = L.w * 0.11;
    const ey = L.h * 0.14;
    const edge = (x0, y0, x1, y1, rx, ry, rw, rh) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, `rgba(0,0,0,${a})`);
      g.addColorStop(0.55, `rgba(0,0,0,${a * 0.25})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(rx, ry, rw, rh);
    };
    edge(0, 0, 0, ey, 0, 0, L.w, ey);
    edge(0, L.h, 0, L.h - ey, 0, L.h - ey, L.w, ey);
    edge(0, 0, ex, 0, 0, 0, ex, L.h);
    edge(L.w, 0, L.w - ex, 0, L.w - ex, 0, ex, L.h);
  }

  /** Boost streaks + warmth + vignette + flash. */
  drawPost(ctx, atm, P, L, fx) {
    const t = L.t;
    const boost = fx.boost;
    if (boost > 0.01) {
      // speed streaks: thin wind lines in a band around the rider, flowing backwards
      const vk = clamp(Math.min(L.w, L.h) / 900, 0.4, 1);
      const n = Math.round(boost * 16 * vk);
      const dir = fx.dir;
      const cx = Math.cos(dir);
      const sy = Math.sin(dir);
      const cy = fx.ry ?? L.h * 0.55;
      ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const life = 0.35 + 0.25 * hash01(i, 77);
        const cyc = Math.floor(t / life + hash01(i, 78));
        const u = (t / life + hash01(i, 78)) % 1;
        const y0 = cy + (hash01(i, 79 + cyc) - 0.5) * L.h * 0.5;
        const x = L.w * (1.05 - u * 1.3);
        const len = (50 + 110 * hash01(i, 80 + cyc)) * (0.7 + boost * 0.3) * (0.5 + 0.5 * vk);
        if (Math.abs(y0 - cy) < L.h * 0.05) continue; // keep the rider clear
        const a = Math.sin(u * Math.PI) * 0.16 * boost;
        ctx.strokeStyle = `rgba(255,255,255,${a})`;
        ctx.lineWidth = 1 + hash01(i, 81);
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x + cx * len, y0 + sy * len);
        ctx.stroke();
      }
      // warm edge glow (the "chromatic warmth")
      const warm = hex(atm.accent);
      const g = ctx.createRadialGradient(L.w * 0.4, L.h * 0.55, Math.min(L.w, L.h) * 0.35, L.w * 0.4, L.h * 0.55, Math.hypot(L.w, L.h) * 0.62);
      g.addColorStop(0, rgba(warm, 0));
      g.addColorStop(1, rgba(warm, 0.32 * boost));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, L.w, L.h);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (this.burst) {
      const age = t - this.burst.t0;
      const lv = this.burst.level;
      const dur = 0.3 + 0.08 * lv;
      if (age < 0 || age > dur) this.burst = null;
      else if (!fx.reduced) {
        const u = age / dur;
        const vk = clamp(Math.min(L.w, L.h) / 900, 0.4, 1);
        const n = Math.round((10 + 6 * lv) * (0.6 + 0.4 * vk));
        const r0 = (30 + u * (120 + 90 * lv)) * (0.55 + 0.45 * vk);
        const len = (36 + 34 * lv) * (1 - u * 0.5) * (0.55 + 0.45 * vk);
        ctx.lineCap = 'round';
        ctx.lineWidth = 1.2 + 0.6 * lv;
        const fade = (0.5 + 0.08 * lv) * (1 - u) * (1 - u);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + hash01(i, 61) * 0.4;
          const alignment = Math.cos(a - fx.dir);
          if (alignment <= 0.28) continue;
          const rr = r0 * (0.8 + 0.4 * hash01(i, 62));
          const start = Math.max(rr, 28 / alignment);
          if (start >= rr + len) continue;
          ctx.strokeStyle = `rgba(255,255,255,${fade * clamp((alignment - 0.28) * 3, 0, 1)})`;
          ctx.beginPath();
          ctx.moveTo(fx.rx + Math.cos(a) * start, fx.ryy + Math.sin(a) * start);
          ctx.lineTo(fx.rx + Math.cos(a) * (rr + len), fx.ryy + Math.sin(a) * (rr + len));
          ctx.stroke();
        }
      }
    }
    if (fx.pulse > 0.01) {
      ctx.fillStyle = `rgba(255,240,215,${0.22 * fx.pulse})`;
      ctx.fillRect(0, 0, L.w, L.h);
    }
    // vignette: four edge gradients (the centre is never touched — much cheaper than a full-screen image)
    if (fx.vignette !== false) {
      const va = clamp(0.2 + atm.night * 0.25 + (atm.weather === 'storm' ? 0.15 * atm.weatherAmt : 0) + boost * 0.1, 0, 0.7);
      this.drawVignette(ctx, L, va * 0.6);
    }
    if (atm.flash > 0.01 && !fx.reduced) {
      ctx.fillStyle = `rgba(235,240,255,${0.3 * atm.flash})`;
      ctx.fillRect(0, 0, L.w, L.h);
    }
    void P;
  }
}
