/** The gallery is built under the same snow edge the board grinds. */
import { hash01 } from './DayCycle.js';
import { mix } from './color.js';

const WALLS = [[120, 77, 60], [104, 116, 115], [140, 96, 77]];
const STONE = [110, 110, 118];
const WINDOW = [255, 204, 126];

export function roofGalleryLayout(feature, course) {
  const { x0, x1, id } = feature;
  const run = x1 - x0;
  const inset = Math.min(11, run * 0.12);
  const left = x0 + inset;
  const right = x1 - inset;
  const bays = run > 231 ? 4 : 3;
  const width = (right - left) / bays;
  const entry = 1 + (bays === 4 && hash01(id, 55) > 0.54 ? 1 : 0);
  const x = left + width * (entry + 0.55);
  const y = course.grindY(feature, x) + 19;
  const leftY = course.heightAt(x - 10) + 1;
  const rightY = course.heightAt(x + 10) + 1;
  const door = Math.min(leftY, rightY) >= y + 28 ? { x, y, leftY, rightY } : null;
  return { left, right, bays, width, entry, door };
}

export function drawGrindRoof(poly, feature, P, course) {
  const { x0, x1, id } = feature;
  const run = x1 - x0;
  if (!(run > 36)) return;
  const { left, right, bays, width, entry, door } = roofGalleryLayout(feature, course);
  const roof = (x) => course.grindY(feature, x);
  const snow = (x) => course.heightAt(x);
  const variant = (id + Math.floor(x0 / 280)) % WALLS.length;
  const wall = mix(P.sil, WALLS[variant], 0.76 - P.night * 0.33);
  const shade = mix(wall, P.sil, 0.42);
  const stone = mix(P.sil, STONE, 0.53 - P.night * 0.24);
  const beam = mix(P.bark, P.sil, 0.49);
  const wornWood = mix(wall, P.wood, 0.34);
  const trim = mix(P.snow, P.shade, 0.37);
  const fascia = mix(P.bark, P.wood, 0.25);
  const stoneRim = mix(stone, wornWood, 0.26);

  for (let i = 0; i < bays; i++) {
    const a = left + i * width;
    const z = i === bays - 1 ? right : a + width;
    const face = i % 2 === 0 ? wall : mix(wall, shade, variant === 1 ? 0.36 : 0.20);
    for (let j = 0; j < 4; j++) {
      const x = a + (z - a) * j * 0.25;
      const next = a + (z - a) * (j + 1) * 0.25;
      const y = snow(x);
      const nextY = snow(next);
      const foot = Math.max(roof(x) + 16, y - 12);
      const nextFoot = Math.max(roof(next) + 16, nextY - 12);
      poly(face, 1, x, roof(x) + 7, next, roof(next) + 7, next, nextFoot, x, foot);
      if (y + 2 > foot && nextY + 2 > nextFoot) {
        poly(stone, 1, x, foot, next, nextFoot, next, nextY + 2, x, y + 2);
        poly(stoneRim, 1, x, foot, next, nextFoot, next, nextFoot + 2.2, x, foot + 2.2);
      }
    }

    for (const height of [17, 43]) {
      poly(wornWood, 0.54, a, roof(a) + height, z, roof(z) + height,
        z, Math.min(snow(z) - 3, roof(z) + height + 1.4),
        a, Math.min(snow(a) - 3, roof(a) + height + 1.4));
    }
    const seamY = roof(a) + 8;
    poly(beam, 1, a, seamY, a + 3.8, seamY + 1.1, a + 3.8, snow(a + 3.8) + 1, a, snow(a) + 1);
    if (variant !== 1) {
      poly(beam, 0.8, a + 3.8, seamY + 8, a + 12, seamY + 0.7,
        a + 16, seamY + 1.8, a + 3.8, seamY + 14);
    }

    const wx = a + width * (0.46 + hash01(id, i + 5) * 0.11);
    const wy = roof(wx) + 24;
    if (i === entry && door) drawEntrance(poly, door, P, beam, wornWood, stone, variant);
    else if (wy + 21 < snow(wx)) windowPane(poly, wx, wy, P, beam, wornWood, trim, variant, hash01(id, i + 18));
  }
  const yEnd = roof(right);
  poly(shade, 1, right - 13, roof(right - 13) + 9, right, yEnd + 8,
    right, snow(right) + 2, right - 13, snow(right - 13) + 2);
  poly(beam, 1, right - 3.8, yEnd + 8, right, yEnd + 8,
    right, snow(right) + 2, right - 3.8, snow(right - 3.8) + 1);

  const y0 = roof(x0);
  const y1 = roof(x1);
  poly(beam, 1, x0, y0 + 3, x1, y1 + 3, x1 - 1.8, y1 + 13, x0 + 3.6, y0 + 13);
  poly(fascia, 1, x0 + 0.8, y0 + 5, x1 - 0.4, y1 + 5, x1 - 1.8, y1 + 8, x0 + 2, y0 + 8);
  let a = x0;
  let ya = y0;
  let thickness = 3.4;
  for (let i = 1; i <= 7; i++) {
    const z = i === 7 ? x1 : x0 + run * i / 7;
    const yz = roof(z);
    const depth = i === 7 ? 3.2 : 3.5 + hash01(id, 40 + i) * 2.8;
    poly(P.snow, 1, a, ya, z, yz, z, yz + depth, a, ya + thickness);
    poly(trim, 0.84, a, ya + thickness * 0.66, z, yz + depth * 0.66,
      z, yz + depth, a, ya + thickness);
    a = z;
    ya = yz;
    thickness = depth;
  }
}

function drawEntrance(poly, { x, y, leftY, rightY }, P, post, wood, stone, variant) {
  const arch = variant === 1 ? stone : wood;
  poly(arch, 1, x - 7, y, x + 7, y, x + 12, y + 6, x + 12, rightY, x - 12, leftY, x - 12, y + 6);
  poly(post, 1, x - 6, y + 3, x + 6, y + 3, x + 9, y + 8, x + 9, rightY, x - 9, leftY, x - 9, y + 8);
  const glass = mix(mix(P.sil, P.haze, 0.32), WINDOW, P.lights * 0.86);
  poly(glass, 1, x - 5, y + 9, x + 5, y + 9, x + 5, y + 21, x - 5, y + 21);
  poly(post, 1, x - 0.7, y + 9, x + 0.7, y + 9, x + 0.7, y + 21, x - 0.7, y + 21);
  poly(wood, 1, x + 3.2, y + 24, x + 6, y + 24, x + 6, y + 25.8, x + 3.2, y + 25.8);
}

function windowPane(poly, x, y, P, beam, wood, rim, variant, seed) {
  const w = variant === 1 ? 11 : 14;
  const half = w / 2;
  const light = P.lights * (seed > 0.25 ? 1 : 0.24);
  const glass = mix(mix(P.sil, P.haze, 0.41), WINDOW, light * 0.94);
  if (light > 0.06) {
    poly(WINDOW, light * 0.17, x - half - 7, y + 1, x - half - 1, y - 4, x + half + 2, y - 4,
      x + half + 7, y + 1, x + half + 6, y + 19, x - half - 6, y + 19);
  }
  poly(beam, 1, x - half - 1.6, y - 1.5, x + half + 1.6, y - 1.5, x + half + 1.6, y + 15.5, x - half - 1.6, y + 15.5);
  poly(glass, 1, x - half, y + 1, x + half, y + 1, x + half, y + 14, x - half, y + 14);
  poly(beam, 0.89, x - 0.65, y + 1, x + 0.65, y + 1, x + 0.65, y + 14, x - 0.65, y + 14);
  poly(wood, 1, x - half - 2.4, y + 14.5, x + half + 2.4, y + 14.5, x + half + 2, y + 17, x - half - 2, y + 17);
  poly(rim, 0.74, x - half - 2, y + 14, x + half + 2, y + 14, x + half + 2, y + 15.4, x - half - 2, y + 15.4);
}
