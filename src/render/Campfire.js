import { hash01 } from './DayCycle.js';
import { mix } from './color.js';
import { PK } from './Particles.js';

const AMBER = [255, 186, 88];
const FLAME = [
  [[187, 63, 47], 1],
  [[247, 129, 54], 0.82],
  [AMBER, 0.62],
  [[255, 237, 181], 0.39],
];

export function drawCampfire(poly, glow, f, palette, course, spent) {
  const { x, id, size: r } = f;
  const y = course.heightAt(x);
  const grade = course.slopeAt(x);
  const floor = (offset) => y + grade * r * offset;
  const t = palette.t;
  const ash = mix(palette.bark, palette.rockDark, 0.56);
  poly(ash, 0.76, x - r * 1.02, floor(-1.02), x - r * 0.55, floor(-0.55) - r * 0.30,
    x + r * 0.51, floor(0.51) - r * 0.24, x + r, floor(1) + r * 0.13,
    x + r * 0.40, floor(0.40) + r * 0.30, x - r * 0.49, floor(-0.49) + r * 0.27);

  const rim = spent ? palette.rockLit : mix(palette.rockLit, AMBER, 0.36);
  const stone = (i) => {
    const sx = x + (i - 2) * r * 0.43;
    const sy = course.heightAt(sx) + (i % 2 === 0 ? 1 : -3);
    const w = r * (0.23 + hash01(id, i + 24) * 0.06);
    const h = r * (0.21 + hash01(id, i + 19) * 0.11);
    poly(palette.rockDark, 1, sx - w, sy, sx - w * 0.67, sy - h * 0.74, sx + w * 0.26, sy - h,
      sx + w, sy - h * 0.48, sx + w * 0.74, sy + 1, sx - w * 0.42, sy + 1);
    poly(rim, 1, sx - w * 0.67, sy - h * 0.74, sx + w * 0.26, sy - h,
      sx + w, sy - h * 0.48, sx - w * 0.08, sy - h * 0.47);
  };
  stone(1);
  stone(3);

  if (!spent) {
    const flicker = 0.8 + Math.sin(t * 13 + id) * 0.12 + Math.sin(t * 23) * 0.08;
    glow(x, y - r * 0.52, r * 4.4, (0.3 + 0.47 * palette.lights) * flicker, AMBER);
    poly(palette.bark, 1, x - r * 0.71, y - 2, x + r * 0.44, y - r * 0.52,
      x + r * 0.61, y - r * 0.31, x - r * 0.57, y + 1);
    poly(palette.wood, 1, x - r * 0.61, y - r * 0.43, x + r * 0.58, y - 3,
      x + r * 0.48, y + 1, x - r * 0.71, y - r * 0.26);
    const lean = -r * palette.wind * 0.55;
    for (const [i, [color, scale]] of FLAME.entries()) {
      const h = r * (1.42 + 0.26 * Math.sin(t * 10 + id + i * 2.5)) * scale;
      const tip = x + (lean + Math.sin(t * 7 + i * 1.6) * r * 0.29) * scale;
      const w = r * 0.63 * scale;
      poly(color, 1, x - w, y - 2, tip - w * 0.51, y - h * 0.56, tip, y - h);
      poly(color, 1, x - w, y - 2, tip, y - h, x + w, y - 2);
      poly(color, 1, tip, y - h, tip + w * 0.44, y - h * 0.52, x + w, y - 2);
    }
  }

  stone(0);
  stone(2);
  stone(4);
}

export function scatterCampfire(particles, f, course, riderSpeed) {
  const p = particles;
  const { x, size: r } = f;
  const y = course.heightAt(x);
  const carry = riderSpeed * 0.23;
  for (let i = 0; i < 7; i++) {
    const px = x + p.rand(-r * 0.65, r * 0.65);
    p.spawn(PK.COAL, px, course.heightAt(px) - p.rand(3, r * 0.47), carry + p.rand(-105, 116),
      p.rand(-215, -87), p.rand(0.72, 1.11), p.rand(2.9, 5.9), 13, 870, 0.68);
  }
  for (let i = 0; i < 20; i++) {
    p.spawn(PK.EMBER, x + p.rand(-r * 0.53, r * 0.53), y - p.rand(5, r * 1.37),
      carry + p.rand(-153, 159), p.rand(-212, -56), p.rand(0.38, 0.86), p.rand(2.0, 4.3), 3, 185, 2.2);
  }
  for (let i = 0; i < 7; i++) {
    p.spawn(PK.PUFF, x + p.rand(-r * 0.61, r * 0.61), y - p.rand(5, r * 0.93),
      carry * 0.49 + p.rand(-52, 36), p.rand(-82, -33), p.rand(0.44, 0.82), p.rand(5, 9), 15, -25, 2.8);
  }
}
