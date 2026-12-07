/** Short ribbons of loose snow moving downwind along the visible slope. */
import { hash01 } from './DayCycle.js';
import { mix, rgba } from './color.js';
import { lerp, smoothstep } from '../math/utils.js';
import { FeatureType } from '../contracts.js';

const SPACING = 530;

export function drawSnowDrift(ctx, batch, course, cam, features, P, quality, reduced) {
  const wind = smoothstep(0.12, 0.87, P.wind);
  if (wind < 0.025 || reduced) return;

  const left = cam.worldX(0);
  const right = cam.worldX(cam.width);
  const color = mix(P.snow, [249, 248, 255], 0.58);
  for (let cell = Math.floor(left / SPACING) - 1; cell <= Math.floor(right / SPACING) + 1; cell++) {
    const key = course.seed ^ Math.imul(cell, 0x41c64e6d);
    const period = lerp(3.7, 5.9, hash01(key, 35));
    const cycle = P.t / period + hash01(key, 36);
    const pass = Math.floor(cycle);
    const age = cycle - pass;
    const fade = smoothstep(0.07, 0.27, age) * (1 - smoothstep(0.61, 0.95, age));
    if (fade < 0.03) continue;

    const x = SPACING * (cell + lerp(0.9, 0.11, age));
    const radius = lerp(79, 127, hash01(key, pass + 41)) * lerp(0.82, 1.2, age);
    const reach = radius * 1.24 + 14;
    if (x + reach <= left || x - reach >= right) continue;
    let gap = Math.min(x - course.minX, course.maxX - x) - reach;
    for (const f of features) {
      if (f.type === FeatureType.CHASM) gap = Math.min(gap, Math.max(f.x0 - x, x - f.x1) - reach);
    }
    const edge = smoothstep(0, 80, gap);
    if (edge <= 0) continue;

    const zone = course.zones?.find((z) => z.x0 <= x && x < z.x1);
    const sheltered = zone?.biome === 'forest' || zone?.biome === 'village';
    const opacity = wind * edge * fade * lerp(0.58, 1, quality) * (sheltered ? 0.21 : 0.34);
    const lift = lerp(2, 13, age);
    const depth = lerp(5.5, 10, hash01(key, pass + 83));
    ribbon(ctx, batch, course, cam, color, x, radius, lift, depth, opacity);
    if (quality > 0.6) ribbon(ctx, batch, course, cam, color, x + radius * 0.52, radius * 0.64,
      lift + depth * 0.9, depth * 0.48, opacity * 0.44);
  }
}

function ribbon(ctx, batch, course, cam, color, x, radius, lift, depth, opacity) {
  const left = course.heightAt(x - radius);
  const right = course.heightAt(x + radius);
  const ground = course.heightAt(x);
  const bend = Math.abs((left + right) * 0.5 - ground);
  const alpha = opacity * (1 - smoothstep(9, 27, bend));
  if (alpha < 0.012) return;
  const tilt = Math.atan2(right - left, radius * 2);
  const cx = cam.sx(x);
  const cy = cam.sy(ground - lift);
  const rx = radius * cam.scale;
  const ry = Math.max(1.7, depth * cam.scale);
  const extent = Math.abs(Math.sin(tilt)) * rx + ry;
  if (cy + extent <= 0 || cy - extent >= cam.height) return;
  if (batch) {
    batch.screen();
    batch.pivot(cx, cy, tilt);
    batch.oval(0, 0, rx, ry, color, alpha, 0);
    return;
  }
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.scale(rx, ry);
  const fade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  fade.addColorStop(0, rgba(color, alpha));
  fade.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = fade;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}
