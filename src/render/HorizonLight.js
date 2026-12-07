/** Low-angle sunlight scatters through the valley as dawn and dusk pass. */
import { clamp, smoothstep } from '../math/utils.js';
import { hex, mix, rgba } from './color.js';

export function horizonLight(atmosphere, aspect) {
  const { hour, sunPos, weather, weatherAmt } = atmosphere;
  const morning = smoothstep(4.55, 5.65, hour) * (1 - smoothstep(6.35, 8.6, hour));
  const evening = smoothstep(15.8, 17.24, hour) * (1 - smoothstep(19.2, 21.12, hour));
  const storm = weather === 'storm' ? weatherAmt : 0;
  const fog = atmosphere._fog ?? 0;
  const strength = (morning + evening) * (1 - storm * 0.86) * (1 - fog * 0.20);
  if (strength <= 0) return null;
  const color = mix(mix(hex(atmosphere.glow), [255, 172, 119], 0.24), hex(atmosphere.sun), 0.39);
  return {
    x: sunPos.x,
    y: 0.26 + Math.min(sunPos.y, 0.54) * 0.61,
    radiusX: clamp(aspect * 0.43, 0.34, 0.73) + fog * 0.17,
    radiusY: 0.40 + fog * 0.085,
    strength,
    color,
  };
}

export function drawHorizonLight(ctx, light, { w, h }, amount) {
  if (!light) return;
  const { x, y, radiusX, radiusY, strength, color } = light;
  ctx.save();
  ctx.translate(x * w, y * h);
  ctx.scale(radiusX * h, radiusY * h);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const r of [0, 0.25, 0.5, 0.75, 1]) {
    const taper = 1 - r * r;
    glow.addColorStop(r, rgba(color, strength * amount * taper * taper));
  }
  ctx.fillStyle = glow;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}
