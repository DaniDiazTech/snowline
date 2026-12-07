/** Visual board pressure and powder along the rideable snow. */
import { FeatureType } from '../contracts.js';
import { GRAVITY } from '../math/physics.js';
import { clamp, damp } from '../math/utils.js';
import { PK } from './Particles.js';

const SAMPLE = 36;

export function boardLoad(course, features, x, vx, grade = course.slopeAt(x)) {
  if (features.some((f) => f.type === FeatureType.CHASM && x - SAMPLE < f.x1 && x + SAMPLE > f.x0)) return 1;
  const change = (course.slopeAt(x + SAMPLE) - course.slopeAt(x - SAMPLE)) / (2 * SAMPLE);
  const downward = change * vx * vx / (1 + grade * grade);
  return clamp(1 - downward / GRAVITY, 0.24, 2);
}

export class CarveSpray {
  constructor() {
    this.states = new Map();
    this.frame = 0;
  }

  reset() {
    this.states.clear();
    this.frame = 0;
  }

  beginFrame() {
    this.frame++;
  }

  emit(particles, course, features, rider, speed, ground, skid, local, wind, dt) {
    const { x, vx, id } = rider;
    const grade = course.slopeAt(x);
    const tilt = Math.atan(grade);
    const ca = Math.cos(tilt);
    const sa = Math.sin(tilt);
    const tail = x - ca * 13;
    const tailY = course.heightAt(tail);
    const gap = features.find((f) => f.type === FeatureType.CHASM && tail - 4 < f.x1 && x + 2 > f.x0);
    if (gap && x > gap.x0 && x < gap.x1) return;
    const rear = !gap && Math.abs(tailY - (ground - sa * 13)) < 8;
    const originX = rear ? tail : x;
    // A discontinuity across a lip carries no local board pressure into the next frame.
    const measured = gap ? 0.55 : boardLoad(course, features, x, vx, grade);
    let state = this.states.get(id);
    if (!state) {
      state = { frame: -1, x, pressure: measured, fraction: 0 };
      this.states.set(id, state);
    }
    const continuous = this.frame - state.frame === 1 && Math.abs(x - state.x) < Math.abs(vx) * dt * 1.8 + 16;
    const pressure = continuous ? damp(state.pressure, measured, 12, dt) : measured;
    state.frame = this.frame;
    state.x = x;
    state.pressure = pressure;
    if (!continuous) state.fraction = 0;
    const effort = pressure + skid * 0.53;
    const rate = (local ? 24 + 34 * effort : 6 + 8 * effort) * clamp(speed / 740, 0, 1.3);
    const boost = 1 + (rider.boostLevel || 0) * 0.12;
    state.fraction += rate * boost * (0.64 + particles.budget * 0.36) * dt;
    while (state.fraction >= 1) {
      state.fraction--;
      const offset = gap ? 0 : particles.rand(-2, 2);
      const px = originX + offset;
      const y = course.heightAt(px) - particles.rand(1.5, 2.7);
      const grain = particles.rng.next() < 0.18;
      const trail = speed * particles.rand(0.10, 0.25) + pressure * particles.rand(11, 23);
      const lift = particles.rand(16, grain ? 88 : 47) * (0.67 + effort * 0.57);
      const lifespan = grain ? particles.rand(0.19, 0.31) : particles.rand(0.24, 0.43);
      const radius = grain ? particles.rand(0.82, 1.6) : particles.rand(2.3, 5.1) * (0.61 + 0.49 * effort);
      particles.spawn(PK.CARVE, px, y, -trail * ca + lift * sa - wind * 15, -trail * sa - lift * ca,
        lifespan, radius, !grain && particles.rng.next() < 0.27 ? 1 : 0, grain ? 460 : 260, 3.0, tilt);
    }
  }
}
