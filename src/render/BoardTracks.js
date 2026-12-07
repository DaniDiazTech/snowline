/** Short grooves stamped into the snow by the rider the camera follows. */
import { clamp } from '../math/utils.js';
import { FeatureType, RiderMode } from '../contracts.js';
import { onGroundIce } from './FeatureRenderer.js';
import { mix } from './color.js';
import { fillPolygon } from './canvas.js';
import { boardLoad } from './CarveSpray.js';

const LIFETIME = 0.92;
const CAPACITY = 128;

export class BoardTracks {
  constructor() {
    this.segments = Array.from({ length: CAPACITY }, () => ({}));
    this.reset();
  }

  reset() {
    this.first = 0;
    this.count = 0;
    this.clock = 0;
    this.riderId = null;
    this.lastX = null;
    this.startX = 0;
    this.impact = 0;
    this.landedAt = 0;
  }

  interrupt(id, impact = 0) {
    if (this.riderId !== id) return;
    this.lastX = null;
    this.impact = impact;
    this.landedAt = this.clock;
  }

  update(v, course, features, dt) {
    this.clock += dt;
    while (this.count && this.clock - this.segments[this.first].time >= LIFETIME) {
      this.first = (this.first + 1) % CAPACITY;
      this.count--;
    }
    if (this.riderId !== v.id) {
      this.riderId = v.id;
      this.interrupt(v.id);
    }
    const { x, y } = v;
    const ground = course.heightAt(x);
    const iceRide = v.mode === RiderMode.GRIND && onGroundIce(course, features, x);
    if ((v.mode !== RiderMode.GROUND && v.mode !== RiderMode.FINISHED && !iceRide) || v.hover ||
        Math.abs(v.vx) < 24 || Math.abs(y - ground) > 4) {
      this.lastX = null;
      return;
    }

    const from = this.lastX;
    this.lastX = x;
    if (from === null) {
      this.startX = x;
      return;
    }
    const travel = x - from;
    if (travel < 0 || travel > 72 || features.some((f) => f.type === FeatureType.CHASM && from < f.x1 && x > f.x0)) {
      this.startX = x;
      return;
    }
    if (travel < 2) {
      this.lastX = from;
      return;
    }
    const count = Math.ceil(travel / 12);
    const landing = this.impact * Math.max(0, 1 - (this.clock - this.landedAt) / 0.38);
    const bend = Math.max(0, (boardLoad(course, features, x, v.vx) - 1) * 0.46);
    const pressure = Math.max(landing, bend);

    let x0 = from;
    let y0 = course.heightAt(from);
    for (let i = 1; i <= count; i++) {
      const x1 = i === count ? x : from + (travel * i) / count;
      const y1 = course.heightAt(x1);
      const mid = (x0 + x1) / 2;
      const seg = this.segments[(this.first + this.count) % CAPACITY];
      seg.x0 = x0;
      seg.y0 = y0;
      seg.x1 = x1;
      seg.y1 = y1;
      seg.time = this.clock;
      seg.pressure = pressure;
      seg.taper0 = clamp((x0 - this.startX) / 39, 0.2, 1);
      seg.taper1 = clamp((x1 - this.startX) / 39, 0.2, 1);
      seg.ice = onGroundIce(course, features, mid);
      if (this.count === CAPACITY) this.first = (this.first + 1) % CAPACITY;
      else this.count++;
      x0 = x1;
      y0 = y1;
    }
  }

  draw(ctx, batch, palette, scale) {
    if (!this.count) return;
    const groove = mix(palette.shade, palette.sil, 0.43);
    const rim = mix(palette.snow, [255, 244, 223], 0.32);
    const scratch = mix(palette.snow, [180, 221, 239], 0.58);
    const thickness = clamp(0.65 / scale, 1.35, 2.6);
    batch?.space(0, 0);
    for (let i = 0; i < this.count; i++) {
      const s = this.segments[(this.first + i) % CAPACITY];
      const fade = 1 - (this.clock - s.time) / LIFETIME;
      if (s.ice) {
        fillBand(ctx, batch, s, scratch, 0.49 * fade, 0.8, thickness * 0.66);
      } else {
        const width = thickness + s.pressure * 2.6;
        fillBand(ctx, batch, s, groove, (0.33 + s.pressure * 0.24) * fade, 0.65, width);
        fillBand(ctx, batch, s, rim, (0.44 + s.pressure * 0.29) * fade, 0.65 + width, thickness * 0.68 + s.pressure);
      }
    }
  }
}

function fillBand(ctx, batch, s, color, opacity, depth, thickness) {
  const { x0, y0, x1, y1 } = s;
  const left = y0 + depth * s.taper0;
  const right = y1 + depth * s.taper1;
  const lowerLeft = left + thickness * s.taper0;
  const lowerRight = right + thickness * s.taper1;
  if (batch) {
    batch.poly(color, opacity, x0, left, x1, right, x1, lowerRight, x0, lowerLeft);
  } else {
    fillPolygon(ctx, color, opacity, x0, left, x1, right, x1, lowerRight, x0, lowerLeft);
  }
}
