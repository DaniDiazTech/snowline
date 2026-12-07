/** Snow-capped masonry on the far side of the village. */
import { hash01 } from './DayCycle.js';
import { mix } from './color.js';

const STONE = [121, 111, 117];
const PROFILES = [
  { spans: [81, 108, 81], rise: [42, 52, 42], deck: -111 },
  { spans: [88, 96, 86], rise: [38, 44, 39], deck: -107 },
  { spans: [126, 144], rise: [51, 56], deck: -112 },
  { spans: [61, 70, 73, 66], rise: [33, 38, 39, 31], deck: -103 },
];

export const VIADUCT_HALF_WIDTH = 155;
const DEPTH = 1.6;

export function viaductScale(item) {
  return item.scale * (1 - DEPTH * 0.19);
}

export function viaductPlacement(d, P, course) {
  const scale = viaductScale(d);
  const x = d.x;
  const y = course.heightAt(x) + 13;
  const reach = VIADUCT_HALF_WIDTH * scale;
  const base = Math.max(76, (Math.max(course.heightAt(x - reach), course.heightAt(x + reach)) - y) / scale + 12);
  const ink = mix(P.sil, P.haze, 0.10 + DEPTH * 0.19);
  const snow = mix(P.snow, P.haze, 0.04 + DEPTH * 0.14);
  const tint = (1 - P.night * 0.65) * (1 - DEPTH * 0.24);
  return { x, y, scale, base, ink, snow, tint };
}

export function drawViaduct(poly, item, P, { base, ink, snow, tint }) {
  const { spans, rise, deck } = PROFILES[item.variant];
  const stone = mix(mix(ink, STONE, 0.63 * tint), P.haze, 0.20);
  const mortar = mix(stone, P.shade, 0.25);
  const recess = mix(stone, ink, 0.48);
  const pale = mix(stone, snow, 0.32);
  const frost = mix(snow, stone, 0.55);
  const seed = item.x | 0;
  const spring = deck + 70;

  // Piers carry a series of independent arches. The openings show the far ridge.
  let start = -135;
  for (const [j, span] of spans.entries()) {
    const end = start + span;
    const left = start + 7;
    const right = end - 7;
    const crown = rise[j];
    const steps = span >= 100 ? 12 : 10;
    let x = left;
    let y = spring;
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const nextX = left + (right - left) * u;
      const nextY = spring - Math.sin(Math.PI * u) * crown;
      const block = i % 3 === 0 ? pale : mortar;
      poly(stone, 1, x, deck + 8, nextX, deck + 8, nextX, nextY, x, y);
      poly(recess, 1, x, y - 1, nextX, nextY - 1, nextX + 1.9, nextY + 3.4, x + 1.9, y + 3.4);
      poly(block, 1, x + 0.5, y - 6.8, nextX - 0.4, nextY - 6.8, nextX - 0.4, nextY - 1.1, x + 0.5, y - 1.1);
      x = nextX;
      y = nextY;
    }
    poly(stone, 1, start - 7, deck + 5, start + 7, deck + 5, start + 13, base, start - 13, base);
    poly(recess, 0.55, start + 3, spring + 2, start + 7, spring, start + 13, base, start + 7, base);
    poly(pale, 0.76, start - 9, spring + 3, start + 9, spring + 3, start + 9, spring + 6.1, start - 9, spring + 6.1);
    const seamX = start + span * (0.24 + hash01(seed, j + 9) * 0.12);
    poly(mortar, 0.47, seamX - 10, deck + 15, seamX + 13, deck + 15, seamX + 13, deck + 16.2, seamX - 10, deck + 16.2);
    start = end;
  }

  // End walls step down into the snow instead of leaving a free-standing deck.
  poly(recess, 1, 128, deck + 7, 140, deck + 7, 154, deck + 28, 154, base, 125, base);
  poly(stone, 1, -154, deck + 28, -140, deck + 7, -128, deck + 7, -124, base, -154, base);
  poly(pale, 0.72, 139, deck + 21, 151, deck + 32, 152, deck + 34, 139, deck + 24);
  poly(mortar, 1, -143, deck + 1, 143, deck + 1, 143, deck + 10, -143, deck + 10);
  poly(recess, 0.63, -141, deck + 8, 141, deck + 8, 141, deck + 10.5, -141, deck + 10.5);

  let x = -143;
  let y = deck - 2.7;
  for (let k = 1; k <= 8; k++) {
    const next = k === 8 ? 143 : -143 + 286 * k / 8;
    const crest = deck - 1.8 - hash01(seed, k + 31) * 4;
    poly(frost, 0.92, x, y, next, crest, next, deck + 3.2, x, deck + 3.2);
    x = next;
    y = crest;
  }
  for (const x of [-135, 0, 135]) {
    poly(stone, 1, x - 3.2, deck - 9, x + 3.2, deck - 9, x + 3.2, deck + 3.2, x - 3.2, deck + 3.2);
    poly(frost, 0.93, x - 4.3, deck - 10.4, x + 4.3, deck - 10.4,
      x + 3.5, deck - 8.5, x - 3.5, deck - 8.5);
  }
}
