/** Contact shadows and warm pools of light on the sampled snow surface. */
import { mix, rgba } from './color.js';
import { FINISH_LAMP_OFFSET, FINISH_POST_OFFSETS } from './FinishArch.js';
import { START_GATE_POST_OFFSETS } from './StartGate.js';
import { roofGalleryLayout } from './RoofArtwork.js';
import { GrindKind } from '../contracts.js';

const AMBER = [255, 195, 116];
const FALL_OFF = [[1, 0.78], [14, 1], [34, 0.66], [58, 0.25], [94, 0]];
const SHADOW_FALL_OFF = [[1, 0], [15, 1], [38, 0.42], [89, 0]];
const SHADOW_RADIUS = new Map([['pine', 50], ['deadTree', 34], ['hut', 86], ['bellhouse', 87], ['windmill', 62]]);

export function drawSnowLight(ctx, batch, decor, features, terrain, course, cam, P, atmosphere, nearScenery) {
  batch?.screen();
  drawContactShadows(ctx, batch, decor, terrain, course, cam, P, atmosphere, nearScenery);
  if (P.lights < 0.02) return;
  const color = mix(P.snow, AMBER, 0.76);
  for (const feature of features) {
    if (feature.kind !== GrindKind.ROOF) continue;
    const { door } = roofGalleryLayout(feature, course);
    if (!door) continue;
    paintLight(ctx, batch, terrain, course, cam, { x: door.x, radius: 70, rise: cam.scale * 0.62, alpha: P.lights * 0.25, color });
  }
  for (const d of decor) {
    if (d.type === 'finishArch') {
      for (const side of [-1, 1]) {
        paintLight(ctx, batch, terrain, course, cam, {
          x: d.x + side * FINISH_LAMP_OFFSET, radius: 135, rise: cam.scale * 1.12, alpha: P.lights * 0.24, color,
        });
      }
      continue;
    }
    const lamp = d.type === 'lantern';
    if (!lamp && d.type !== 'bellhouse' && !(d.type === 'hut' && d.roofLift == null)) continue;
    const depth = d.depth ?? 0;
    const scale = (d.scale ?? 1) * (1 - Math.max(0, depth) * 0.19);
    const offset = lamp ? 11 : d.type === 'bellhouse' ? -39 : 0;
    const radius = scale * (lamp ? 113 : 106);
    const rise = (lamp ? 1.05 : 0.77) * scale * cam.scale;
    const sway = lamp ? 0.96 + 0.04 * Math.sin(P.t * 2.2 + d.x * 0.013) : 1;
    const alpha = P.lights * sway * (lamp ? 0.42 : 0.30);
    paintLight(ctx, batch, terrain, course, cam, { x: d.x + offset * scale, radius, rise, alpha, color });
  }
}

function drawContactShadows(ctx, batch, decor, terrain, course, cam, P, atmosphere, nearScenery) {
  // The contact stays under the trunk or wall, with a short skirt away from the sun.
  const cast = (0.5 - atmosphere.sunPos.x) * 0.36 * atmosphere._sunAlpha;
  const ambient = (1 - P.night * 0.52) * (1 - atmosphere._fog * 0.43);
  for (const d of decor) {
    const posts = d.type === 'startGate' ? START_GATE_POST_OFFSETS : d.type === 'finishArch' ? FINISH_POST_OFFSETS : null;
    if (posts) {
      for (const offset of posts) {
        const x = (d.type === 'startGate' ? course.startX : course.finishX) + offset;
        paintShadow(ctx, batch, terrain, course, cam, P.shadeDeep, x + 35 * cast, 35, 0.43, 0.39 * ambient);
      }
      continue;
    }
    const size = SHADOW_RADIUS.get(d.type);
    if (!size || d.roofLift != null || d.depth < 0) continue;
    const depth = Math.max(0, d.depth ?? 0);
    const scale = (d.scale ?? 1) * (1 - Math.min(1.6, depth) * 0.19);
    const radius = size * scale;
    const strength = (size < 55 ? 0.31 : 0.36) * ambient / (1 + depth * 0.65);
    paintShadow(ctx, batch, terrain, course, cam, P.shadeDeep,
      d.x + radius * cast, radius, scale * (size < 55 ? 0.36 : 0.49), strength);
  }
  for (const d of nearScenery) {
    const size = SHADOW_RADIUS.get(d.type);
    if (!size || d.roofLift != null) continue;
    const depth = -d.depth;
    const scale = (d.scale ?? 1) * (1 + depth * (batch ? 0.23 : 0.35));
    const radius = size * scale;
    const offset = batch ? 7 + depth * 20 : 10 + depth * 26;
    paintShadow(ctx, batch, terrain, course, cam, P.shadeDeep,
      d.x + radius * cast, radius, scale * 0.38, 0.39 * ambient, offset);
  }
}

function paintShadow(ctx, batch, terrain, course, cam, color, x, radius, rise, alpha, offset = 0) {
  if (terrain.chasms.some((gap) => x + radius > gap.x0 && x - radius < gap.x1)) return;
  paintLight(ctx, batch, terrain, course, cam, {
    x, radius, rise: rise * cam.scale, alpha, color, offset: offset * cam.scale, profile: SHADOW_FALL_OFF,
  });
}

function paintLight(ctx, batch, terrain, course, cam, light) {
  const { x, radius, rise } = light;
  const sx = cam.sx(x);
  const rx = cam.scale * radius;
  if (sx + rx <= 0 || sx - rx >= cam.width) return;
  const y = cam.sy(course.heightAt(x)) + (light.offset ?? 0);
  if (y < -rx - 94 * rise || y > cam.height + rx) return;
  if (batch) queueLight(batch, terrain, light);
  else drawLight(ctx, terrain, light, sx, y, rx, course.slopeAt(x));
}

function opacity(x, light) {
  const u = (x - light.x) / light.radius;
  const taper = Math.max(0, 1 - u * u);
  return light.alpha * taper * taper;
}

function queueLight(batch, { n, wx, sx, sy, pit }, light) {
  const { rise, color, offset = 0, profile = FALL_OFF } = light;
  const left = light.x - light.radius;
  const right = light.x + light.radius;
  for (let i = 1; i < n; i++) {
    const j = i - 1;
    if (wx[j] >= right) break;
    if (wx[i] <= left || pit[i] || pit[j]) continue;
    const a = opacity(wx[j], light);
    const b = opacity(wx[i], light);
    for (let k = 1; k < profile.length; k++) {
      const [y0, a0] = profile[k - 1];
      const [y1, a1] = profile[k];
      const top = y0 * rise + offset;
      const bottom = y1 * rise + offset;
      batch.vertex(sx[j], sy[j] + top, color, a * a0);
      batch.vertex(sx[j], sy[j] + bottom, color, a * a1);
      batch.vertex(sx[i], sy[i] + bottom, color, b * a1);
      batch.vertex(sx[j], sy[j] + top, color, a * a0);
      batch.vertex(sx[i], sy[i] + bottom, color, b * a1);
      batch.vertex(sx[i], sy[i] + top, color, b * a0);
    }
  }
}

function drawLight(ctx, { n, wx, sx, sy, pit }, light, x, y, rx, slope) {
  const { rise, alpha, color, offset = 0, profile = FALL_OFF } = light;
  const left = light.x - light.radius;
  const right = light.x + light.radius;
  const top = offset + rise;
  const bottom = offset + profile.at(-1)[0] * rise;
  ctx.save();
  ctx.beginPath();
  for (let i = 1; i < n; i++) {
    const j = i - 1;
    if (wx[j] >= right) break;
    if (wx[i] <= left || pit[i] || pit[j]) continue;
    ctx.moveTo(sx[j], sy[j] + top);
    ctx.lineTo(sx[i], sy[i] + top);
    ctx.lineTo(sx[i], sy[i] + bottom);
    ctx.lineTo(sx[j], sy[j] + bottom);
    ctx.closePath();
  }
  ctx.clip();
  // A contact shadow feathers into the snow on both sides of its darkest point.
  const isShadow = profile === SHADOW_FALL_OFF;
  ctx.transform(rx, slope * rx, 0, (isShadow ? 34 : 70) * rise, x, y + (isShadow ? 31 : 15) * rise);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0, rgba(color, alpha));
  glow.addColorStop(0.42, rgba(color, alpha * 0.70));
  glow.addColorStop(0.75, rgba(color, alpha * 0.24));
  glow.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}
