/** Soft rider shadows on the sampled snow. A ravine has no surface to receive one. */
import { RiderMode } from '../contracts.js';
import { clamp, smoothstep } from '../math/utils.js';
import { rgba } from './color.js';

const PROFILE = [[0, 0.18], [0.25, 1], [0.55, 0.48], [1, 0]];

export function drawRiderShadows(ctx, batch, terrain, course, cam, palette, subject, local, others) {
  batch?.screen();
  const color = palette.shadeDeep;
  const peerStrength = 0.23 / (1 + others.length * 0.1);
  for (const rider of others) {
    if (rider !== subject) paint(ctx, batch, terrain, course, cam, color, rider, peerStrength);
  }
  if (local !== subject) paint(ctx, batch, terrain, course, cam, color, local, peerStrength);
  paint(ctx, batch, terrain, course, cam, color, subject, 0.49);
}

function paint(ctx, batch, terrain, course, cam, color, rider, strength) {
  const { x, y, mode } = rider;
  if (!Number.isFinite(x) || !Number.isFinite(y) || mode === RiderMode.RESCUE) return;
  const center = cam.sx(x);
  if (center < -58 || center > cam.width + 58) return;

  // Use the nearest lip briefly as the board and its shadow part ways.
  const gap = terrain.chasms.find((c) => x > c.x0 && x < c.x1);
  const surfaceX = gap ? (x - gap.x0 < gap.x1 - x ? gap.x0 - 0.01 : gap.x1 + 0.01) : x;
  const surface = course.heightAt(surfaceX);
  if (y > surface + 12) return;
  const height = Math.max(0, surface - y);
  const air = smoothstep(0, 155, height);
  const radius = clamp((25 + 28 * air) * cam.scale, 14, 58);
  const depth = clamp((12 + 17 * air) * cam.scale, 6, 34);
  const alpha = strength * (1 - 0.61 * air) * (1 - smoothstep(130, 235, height));
  const surfaceY = cam.sy(surface);
  if (alpha < 0.01 || Math.abs(surfaceX - x) * cam.scale >= radius ||
      surfaceY < -depth - radius || surfaceY > cam.height + radius) return;

  const { n, sx, sy, pit } = terrain;
  const left = center - radius;
  const right = center + radius;
  if (!batch) {
    ctx.save();
    ctx.beginPath();
  }
  for (let i = 1; i < n && sx[i - 1] < right; i++) {
    const j = i - 1;
    if (sx[i] <= left || pit[i] || pit[j]) continue;
    const x0 = Math.max(left, sx[j]);
    const x1 = Math.min(right, sx[i]);
    const slope = (sy[i] - sy[j]) / (sx[i] - sx[j]);
    const y0 = sy[j] + (x0 - sx[j]) * slope + 0.7;
    const y1 = sy[j] + (x1 - sx[j]) * slope + 0.7;
    if (batch) {
      const a0 = opacity(x0, center, radius, alpha);
      const a1 = opacity(x1, center, radius, alpha);
      for (let k = 1; k < PROFILE.length; k++) {
        const [z0, s0] = PROFILE[k - 1];
        const [z1, s1] = PROFILE[k];
        batch.vertex(x0, y0 + z0 * depth, color, a0 * s0);
        batch.vertex(x0, y0 + z1 * depth, color, a0 * s1);
        batch.vertex(x1, y1 + z1 * depth, color, a1 * s1);
        batch.vertex(x0, y0 + z0 * depth, color, a0 * s0);
        batch.vertex(x1, y1 + z1 * depth, color, a1 * s1);
        batch.vertex(x1, y1 + z0 * depth, color, a1 * s0);
      }
    } else {
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1, y1 + depth);
      ctx.lineTo(x0, y0 + depth);
      ctx.closePath();
    }
  }
  if (!batch) {
    ctx.clip();
    const slope = course.slopeAt(surfaceX);
    const centerY = surfaceY + slope * (center - cam.sx(surfaceX));
    ctx.transform(radius, slope * radius, 0, depth * 0.65, center, centerY + depth * 0.32);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    shadow.addColorStop(0, rgba(color, alpha));
    shadow.addColorStop(0.45, rgba(color, alpha * 0.63));
    shadow.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = shadow;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
}

function opacity(x, center, radius, alpha) {
  const u = (x - center) / radius;
  const taper = 1 - u * u;
  return alpha * taper * taper;
}
