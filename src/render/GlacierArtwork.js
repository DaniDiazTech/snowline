/** Layers of snow and compressed ice behind the riding surface. */
import { lerp } from '../math/utils.js';
import { hash01 } from './DayCycle.js';
import { mix } from './color.js';

const ICE_BLUE = [81, 161, 188];
const ICE_DEPTH = [44, 112, 145];
const FORMS = [
  [[-145, 0.11], [-128, 0.36], [-111, 0.56], [-51, 0.61], [-8, 0.55], [43, 0.58], [83, 0.49], [122, 0.42], [144, 0.14]],
  [[-93, 0.1], [-77, 0.37], [-54, 0.56], [-36, 0.98], [-15, 0.67], [12, 1.18], [27, 0.47], [57, 0.58], [90, 0.09]],
  [[-143, 0.13], [-120, 0.4], [-91, 0.84], [-61, 0.71], [-23, 0.18], [19, 0.17], [49, 0.83], [83, 0.97], [142, 0.1]],
  [[-136, 0.11], [-120, 0.92], [-83, 1.08], [-52, 0.85], [-12, 0.72], [44, 0.51], [72, 0.35], [104, 0.41], [143, 0.09]],
];

export function drawGlacier(batch, d, c, P, foundation) {
  const seed = Math.round(d.x * 100);
  const ice = mix(mix(P.shade, ICE_BLUE, 0.18 + c.color * 0.49), P.haze, 0.18);
  const crest = mix(c.snow, ice, 0.35);
  const depth = mix(ice, ICE_DEPTH, 0.29 * c.color);
  const shadow = mix(depth, c.ink, 0.29);
  const foot = Math.max(foundation, 34);
  const height = 117 + 21 * hash01(seed, 56);
  const flip = hash01(seed, 81) < 0.5 ? -1 : 1;
  const nodes = FORMS[d.variant % FORMS.length].map(([x, crown], i) => ({
    x: (x + (i === 0 ? 0 : (hash01(seed, i + 20) - 0.5) * 7)) * flip,
    y: -18 - crown * (height + (i === 0 ? 0 : 17 * (hash01(seed, i) - 0.5))),
  }));
  const pitch = (hash01(seed, 61) - 0.5) * 0.29;
  const bandAt = (node) => Math.max(node.y + 20, -height * 0.31 + node.x * pitch + 5 * Math.sin(node.x * 0.04));

  for (let i = 1; i < nodes.length; i++) {
    const a = nodes[i - 1];
    const b = nodes[i];
    const shelfA = bandAt(a);
    const shelfB = bandAt(b);
    strip(batch, a, b, a.y, b.y, shelfA, shelfB, crest, ice);
    strip(batch, a, b, shelfA, shelfB, foot, foot, ice, depth);

    // Broad faces tilt in different directions. Snow gathers on the gentler shelves.
    const shoulder = lerp(0.22, 0.75, hash01(seed, i + 10));
    const x = lerp(a.x, b.x, shoulder);
    const y = lerp(a.y, b.y, shoulder);
    const elbow = lerp(x, b.x, 0.42);
    batch.poly(shadow, 0.44, b.x, b.y, x, y, elbow, lerp(y, foot, 0.52));
    batch.poly(shadow, 0.29, b.x, b.y, elbow, lerp(y, foot, 0.52), lerp(elbow, b.x, 0.85), foot, b.x, foot);

    const slope = Math.abs((b.y - a.y) / (b.x - a.x));
    const cap = lerp(6, 15, hash01(seed, i + 83)) / (1 + slope * slope * 1.5);
    batch.poly(c.snow, 0.74, a.x, a.y, b.x, b.y, b.x, b.y + cap * 0.72, x, y + cap, a.x, a.y + cap * 0.57);
    strip(batch, a, b, shelfA, shelfB, shelfA + 10, shelfB + 10, crest, ice, 0.26, 0);
    strip(batch, a, b, shelfA + 17, shelfB + 17, shelfA + 29, shelfB + 29, shadow, depth, 0.28, 0);

    if (i > 1 && i < nodes.length - 1 && hash01(seed, i + 46) > 0.45) {
      const start = lerp(0.23, 0.61, hash01(seed, i + 23));
      const middle = start + 0.16;
      crack(batch, a, b, foot, start, middle, shadow, crest);
    }
  }
}

function strip(batch, a, b, ya, yb, ba, bb, upper, lower, alpha = 1, baseAlpha = alpha) {
  batch.vertex(a.x, ya, upper, alpha);
  batch.vertex(b.x, yb, upper, alpha);
  batch.vertex(b.x, bb, lower, baseAlpha);
  batch.vertex(a.x, ya, upper, alpha);
  batch.vertex(b.x, bb, lower, baseAlpha);
  batch.vertex(a.x, ba, lower, baseAlpha);
}

function crack(batch, a, b, foot, begin, step, shadow, frost) {
  const ax = lerp(a.x, b.x, begin);
  const ay = lerp(lerp(a.y, b.y, begin), foot, 0.12);
  const bx = lerp(a.x, b.x, step);
  const by = lerp(lerp(a.y, b.y, step), foot, 0.40);
  const cx = lerp(a.x, b.x, step - 0.05);
  const cy = lerp(lerp(a.y, b.y, step - 0.05), foot, 0.61);
  batch.line(ax, ay, bx, by, 3.2, shadow, 0.55);
  batch.line(bx, by, cx, cy, 1.7, shadow, 0.30);
  batch.line(ax + 2, ay + 2, bx + 2, by, 1.5, frost, 0.34);
}
