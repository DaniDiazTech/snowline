/** Slow mist banks behind the riding surface and the near course cues. */
import { clamp, lerp } from '../math/utils.js';
import { hash01 } from './DayCycle.js';
import { surfaceY } from './TerrainRenderer.js';
import { mix, rgba } from './color.js';

const LAYERS = [
  { spacing: 1670, drift: 15, lift: 0.108, spread: 0.09, weight: 0.82 },
  { spacing: 1280, drift: 27, lift: 0.055, spread: 0.065, weight: 1 },
];

export class SurfaceMist {
  constructor() {
    this.banks = [];
  }

  layout(cam, layout, course, chasms, atmosphere, ambient) {
    const out = this.banks;
    out.length = 0;
    const fog = atmosphere._fog ?? 0;
    if (!ambient && fog < 0.015) return out;

    const { w, h, t } = layout;
    const left = cam.worldX(0);
    const right = cam.worldX(w);
    const strength = (ambient ? 0.034 : 0) + fog * 0.38;
    for (let layer = 0; layer < LAYERS.length; layer++) {
      const { spacing, drift, lift, spread, weight } = LAYERS[layer];
      const offset = t * drift;
      const from = Math.floor((left - offset) / spacing) - 1;
      const to = Math.floor((right - offset) / spacing) + 1;
      for (let cell = from; cell <= to; cell++) {
        const key = course.seed ^ Math.imul(cell, 0x165667b1) ^ Math.imul(layer + 1, 0x27d4eb2d);
        const worldX = spacing * (cell + lerp(0.16, 0.84, hash01(key, 51))) + offset;
        const rx = cam.scale * spacing * lerp(0.42, 0.68, hash01(key, 52));
        const x = cam.sx(worldX);
        if (x + rx < 0 || x - rx > w) continue;

        // A bank's anchor follows the visible slope and sinks into a ravine.
        // Sampling across the pit mouth avoids a jump from the lip to its collision floor.
        const sampleX = clamp(worldX, left, right);
        const pit = chasms.find((f) => sampleX > f.x0 && sampleX < f.x1);
        const u = pit ? (sampleX - pit.x0) / (pit.x1 - pit.x0) : 0;
        const ground = pit ? surfaceY(course, sampleX) : course.heightAt(sampleX);
        const pool = pit ? Math.sin(u * Math.PI) * h * (0.07 + fog * 0.08) : 0;
        const ry = h * (spread + fog * 0.018) * lerp(0.7, 1.24, hash01(key, 53));
        const tilt = pit ? 0 : clamp(Math.atan(course.slopeAt(sampleX)) * 0.21, -0.135, 0.16);
        const breathe = Math.sin(t * 0.81 + hash01(key, 54) * Math.PI * 2);
        const y = cam.sy(ground) + pool - h * lift + ry * breathe * 0.11;
        if (y + ry + rx * Math.abs(tilt) < 0 || y - ry - rx * Math.abs(tilt) > h) continue;
        const opacity = strength * weight * lerp(0.64, 1, hash01(key, 55)) * (0.9 + breathe * 0.1);
        out.push({ x, y, rx, ry, tilt, opacity, layer });
      }
    }
    return out;
  }

  queue(batch, P, banks) {
    const colors = mistColors(P);
    for (const b of banks) {
      batch.screen();
      batch.pivot(b.x, b.y, b.tilt);
      batch.oval(0, 0, b.rx, b.ry, colors[b.layer], b.opacity, 0);
    }
  }

  draw(ctx, P, banks) {
    const colors = mistColors(P);
    for (const b of banks) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.tilt);
      ctx.scale(b.rx, b.ry);
      const col = colors[b.layer];
      const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      fade.addColorStop(0, rgba(col, b.opacity));
      fade.addColorStop(0.46, rgba(col, b.opacity * 0.56));
      fade.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = fade;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
  }
}

function mistColors(P) {
  return [mix(P.haze, P.snow, 0.25), mix(P.haze, P.snow, 0.58)];
}
