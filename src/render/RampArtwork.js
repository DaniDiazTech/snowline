/** Packed snow and timber cues anchored to the generated kicker. */
import { mix } from './color.js';

export const TAKEOFF_FLAG = Object.freeze({ height: 47, width: 31 });

export function rampLayout(feature) {
  const lip = feature.lipX ?? feature.x1 ?? feature.x;
  const start = feature.x0 ?? lip - 140;
  return { lip, start, flagX: lip - Math.min(8, (lip - start) * 0.11) };
}

export function drawRamp(poly, feature, P, course) {
  const { lip, start, flagX } = rampLayout(feature);
  const run = lip - start;
  if (run <= 0) return;

  const height = Math.max(8, feature.size || 20);
  const surface = (x) => course.heightAt(x);
  const packed = mix(P.shade, P.shadeDeep, 0.44);
  const rim = mix(P.snow, P.haze, 0.17);
  const wood = mix(P.wood, P.bark, 0.38);
  const shadow = mix(P.bark, P.sil, 0.38);
  const signal = mix(P.festive[0], [237, 109, 63], 0.35);
  const depth = (x) => {
    const u = (x - start) / run;
    return 1 + height * u * (0.19 + 0.65 * u);
  };

  const samples = Math.ceil(run / 9);
  let a = start;
  let ya = surface(a);
  let da = depth(a);
  for (let i = 1; i <= samples; i++) {
    const u = i / samples;
    const b = i === samples ? lip : start + run * u;
    const yb = surface(b);
    const db = depth(b);
    const shoulder = 0.44 + u * 0.14;
    poly(packed, 0.06 + 0.43 * u, a, ya, b, yb, b, yb + db, a, ya + da);
    poly(rim, 0.12 + 0.35 * u, a, ya + da * 0.28, b, yb + db * 0.28,
      b, yb + db * shoulder, a, ya + da * shoulder);
    a = b;
    ya = yb;
    da = db;
  }

  // A short timber edge ends at the takeoff point and leaves the run-out clear.
  const deck = lip - Math.min(31, run * 0.23);
  let x0 = deck;
  let y0 = surface(x0);
  const planks = Math.ceil((lip - deck) / 5);
  for (let i = 1; i <= planks; i++) {
    const x1 = i === planks ? lip : deck + (lip - deck) * i / planks;
    const y1 = surface(x1);
    poly(shadow, 0.88, x0, y0 + 0.5, x1, y1 + 0.5, x1, y1 + 5.2, x0, y0 + 5.2);
    poly(wood, 1, x0, y0 + 0.5, x1, y1 + 0.5, x1, y1 + 2.7, x0, y0 + 2.7);
    x0 = x1;
    y0 = y1;
  }
  const brace = lip - Math.min(14, run * 0.10);
  const yBrace = surface(brace);
  const yLip = surface(lip);
  poly(shadow, 0.76, brace, yBrace + 5.2, lip, yLip + 5.2, lip, yLip + depth(lip) * 0.84,
    lip - 5, yLip + depth(lip) * 0.84);

  for (const u of [0.52, 0.63, 0.74]) {
    const left = start + u * run;
    const tip = left + Math.min(12, run * 0.072);
    const middle = (left + tip) / 2;
    const shoulder = surface(left) + 3;
    const point = surface(tip) + 6;
    const inset = surface(middle) + 6.5;
    poly(signal, 0.88, left, shoulder, middle, inset - 3.8, tip, point, middle, inset + 0.4);
    poly(signal, 0.88, middle, inset + 0.4, tip, point, middle, inset + 5.0, left, shoulder + 8);
  }

  const approach = start + Math.min(6, run * 0.09);
  drawRampFlag(poly, approach, surface(approach), 29, 21, mix(P.festive[1], rim, 0.17), P);
  drawRampFlag(poly, flagX, surface(flagX), TAKEOFF_FLAG.height, TAKEOFF_FLAG.width, signal, P);
}

function drawRampFlag(poly, x, y, height, width, cloth, P) {
  const top = y - height;
  const bend = Math.sin(P.t * 6.6 + x * 0.14) * (2 + 3 * P.wind);
  const tie = mix(P.sil, P.bark, 0.34);
  poly(tie, 1, x - 1.65, top - 2, x + 1.65, top - 2, x + 1.65, y + 3, x - 1.65, y + 3);
  const fold = x + width * 0.71;
  poly(cloth, 1, x + 1, top, fold, top + 1.5 + bend, x + width, top + 4.5 + bend, x + 1, top + 11.5);
  poly(mix(cloth, P.snow, 0.49), 0.93, x + 2, top + 1.9, fold, top + 3.3 + bend,
    fold - 3, top + 4.5 + bend, x + 2, top + 3.3);
}
