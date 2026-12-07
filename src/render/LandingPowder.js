/** Emit a low sheet and a few loose crystals from the board's contact with the slope. */
import { FeatureType } from '../contracts.js';
import { PK } from './Particles.js';

export function emitLandingPowder(particles, course, rider, impact, sketchy) {
  const tilt = Math.atan(course.slopeAt(rider.x));
  const ca = Math.cos(tilt);
  const sa = Math.sin(tilt);
  const speed = Math.max(0, rider.vx * ca + rider.vy * sa);
  const push = sketchy ? 1.22 : 1;
  const loose = Math.round((7 + 13 * impact) * push);
  const total = loose + Math.round((4 + 12 * impact) * push);
  const gaps = course.featuresIn(rider.x - 24, rider.x + 24).filter((f) => f.type === FeatureType.CHASM);
  for (let i = 0; i < total; i++) {
    const crystal = i >= loose;
    const nose = i % 5 === 0;
    const x = rider.x + ca * particles.rand(nose ? 5 : -16, nose ? 16 : 3);
    if (gaps.some((f) => x > f.x0 && x < f.x1)) continue;
    const y = course.heightAt(x) - particles.rand(1.2, 3.5);
    const along = speed * (nose ? particles.rand(0.1, 0.34) : -particles.rand(0.07, 0.27));
    const height = particles.rand(19, crystal ? 145 : 77) * (0.44 + 0.72 * impact) * push;
    const life = crystal ? particles.rand(0.16, 0.35) : particles.rand(0.24, 0.52);
    const size = crystal ? particles.rand(0.75, 1.6) : particles.rand(2, 4.9) * (0.72 + 0.42 * impact);
    particles.spawn(PK.LANDING, x, y, along * ca + height * sa, along * sa - height * ca,
      life, size, !crystal && i % 4 === 1 ? 1 : 0, crystal ? 610 : 330, 2.9, tilt);
  }
}
