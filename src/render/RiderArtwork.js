/** Alpine kit, drawn from the smoothed pose in board-local coordinates. */
import { mix } from './color.js';
import { lerp } from '../math/utils.js';
import { PLAYER_COLORS } from '../contracts.js';

const STEEL = [54, 70, 85];
const LINING = [246, 226, 198];
const HEMS = [[], [3], [3, 6], [3, 5, 7]];
const KITS = new Map(PLAYER_COLORS.map((color, i) => [color, { hat: i % 3, hem: HEMS[Math.floor(i / 3)] }]));

export function riderKit(color) {
  return KITS.get(color) ?? KITS.get(PLAYER_COLORS[0]);
}

function scarfTrim(color) {
  const value = 0.21 * color[0] + 0.72 * color[1] + 0.07 * color[2];
  return mix(color, value > 158 ? STEEL : LINING, 0.7);
}

function limb(batch, a, b, atA, atB, color) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  batch.poly(color, 1, a.x + nx * atA, a.y + ny * atA, b.x + nx * atB, b.y + ny * atB,
             b.x - nx * atB, b.y - ny * atB, a.x - nx * atA, a.y - ny * atA);
}

function boot(batch, p, base, binding) {
  batch.poly(base, 1, p.x - 2.8, p.y - 4.4, p.x + 1.7, p.y - 4.2, p.x + 3.6, p.y - 0.5,
             p.x + 3.6, p.y + 0.7, p.x - 2.9, p.y + 0.7);
  batch.poly(binding, 1, p.x - 0.9, p.y - 2.4, p.x + 1.9, p.y - 2.4, p.x + 2.4, p.y - 1.3, p.x - 0.7, p.y - 1.3);
}

function leg(batch, hip, knee, foot, weight, color, bootColor, binding) {
  limb(batch, hip, knee, 3 * weight, 2.4 * weight, color);
  batch.oval(knee.x, knee.y, 2.4 * weight, 2.4 * weight, color);
  limb(batch, knee, foot, 2.45 * weight, 1.7 * weight, color);
  boot(batch, foot, bootColor, binding);
}

function arm(batch, shoulder, elbow, mitten, cloth, cuff, glove) {
  limb(batch, shoulder, elbow, 2.7, 1.96, cloth);
  batch.oval(elbow.x, elbow.y, 1.95, 1.95, cloth);
  limb(batch, elbow, mitten, 1.96, 1.45, cloth);
  batch.oval(mitten.x, mitten.y, 1.8, 1.9, cuff);
  batch.oval(mitten.x + 0.65, mitten.y + 0.45, 1.55, 1.65, glove);
}

export function drawRiderArtwork(batch, J, body, accent, P, headwear, gaze) {
  const small = P.smallRider ?? 0;
  const dark = mix(body, STEEL, 0.2);
  const pants = mix(body, P.haze, 0.24 - small * 0.12);
  const shell = mix(accent, P.sil, 0.36 - small * 0.22);
  const sunlit = mix(shell, P.snow, 0.18);
  const shaded = mix(shell, body, 0.54);
  const cream = mix(LINING, P.snow, 0.36);
  const glass = mix(P.snow, accent, 0.32);

  // Reinforce the top of the board at small sizes. The bottom edge stays on the contact line.
  const deck = -2 - small * 1.1;
  batch.poly(dark, 1, -13.7, deck, 13.4, deck, 13.4, 0, -13.7, 0);
  batch.poly(dark, 1, -17, -3.5 - small, -15, -3.65 - small, -13.1, deck, -13.1, 0, -16.1, -1.25);
  batch.poly(dark, 1, 12.8, deck, 15.1, -3.7 - small, 17, -4.15 - small, 16, -1.35, 12.8, 0);
  batch.poly(accent, 1, -11.8, -1.65, 11.9, -1.65, 12.7, -0.8, -11.2, -0.8);
  leg(batch, J.h, J.k2, J.f2, 0.9 + small * 0.19, body, dark, pants);
  leg(batch, J.h, J.k1, J.f1, 1 + small * 0.19, pants, dark, cream);

  const shoulder = { x: J.n.x, y: J.n.y + 2 };
  arm(batch, shoulder, J.e1, J.a1, shaded, cream, body);

  // The shell widens at the shoulders and wraps around the bent hip.
  const dx = J.h.x - J.n.x;
  const dy = J.h.y - J.n.y;
  const len = Math.hypot(dx, dy) || 1;
  const width = 1 + small * 0.2;
  const rx = dy / len * width;
  const ry = -dx / len * width;
  const topX = J.n.x - dx * 0.1;
  const topY = J.n.y - dy * 0.1;
  batch.poly(shell, 1, topX - rx * 4.5, topY - ry * 4.5, topX + rx * 3.6, topY + ry * 3.6,
             J.h.x + rx * 3.6, J.h.y + ry * 3.6 + 2.2, J.h.x - rx * 4.1, J.h.y - ry * 4.1 + 1);
  batch.poly(sunlit, 1, topX - rx * 4.5, topY - ry * 4.5, topX + rx * 3.6, topY + ry * 3.6,
             topX + dx * 0.34 + rx * 3.6, topY + dy * 0.34 + ry * 3.6,
             topX + dx * 0.25 - rx * 4.2, topY + dy * 0.25 - ry * 4.2);
  limb(batch, { x: topX + rx * 1.9, y: topY + ry * 1.9 + 1 },
       { x: J.h.x + rx * 1.5, y: J.h.y + ry * 1.5 + 1 }, 0.36, 0.36, shaded);
  arm(batch, shoulder, J.e2, J.a2, shell, cream, body);
  batch.oval(J.n.x - 0.6, J.n.y - 0.2, 3.8, 2.2, accent);

  batch.pivot(J.hd.x, J.hd.y, gaze);
  batch.oval(-0.6, 0.1, 4.5 + small * 0.65, 4.7 + small * 0.55, dark);
  batch.poly(cream, 1, 0.8, -1.8, 4, -1.7, 4.7, 0.6,
             3.2, 3.3, 0.9, 3.6);
  if (headwear === 0) {
    batch.poly(shell, 1, -4.9, 0.6, -5.2, -2.3, -3.4, -5.8,
               0.5, -6.4, 3.1, -4, 3.7, -1.8);
    batch.oval(-2, -6.3, 1.6, 1.6, cream);
  } else if (headwear === 1) {
    batch.poly(sunlit, 1, -5.5, 1.3, -5.8, -2, -3.9, -5.1,
               0.3, -5.8, 4.1, -3.8, 4.4, -1.1);
  } else {
    batch.poly(shaded, 1, -5.8, 1.9, -5.9, -2.1, -3.3, -5.9,
               0.8, -6.1, 3.8, -2.9, 3.9, -1.4);
    batch.oval(-2.6, 0.3, 1.5, 2.5, sunlit);
  }
  batch.poly(body, 1, -3.3, -1.2, 4.5, -2.3, 4.9, 0.1, -3.2, 0.6);
  batch.poly(glass, 1, 0.8, -1.4, 4.3, -1.8, 4.5, -0.5, 1, -0.2);
}

/** Two painted faces and a split hem follow the existing scarf chain. */
export function drawScarfArtwork(poly, s, accent, ghost, boost, phase, time, speed, hem, small, surface, pattern) {
  const alpha = ghost ? 0.92 : 1;
  const shade = mix(accent, STEEL, 0.25);
  const sheen = mix(accent, LINING, 0.28);
  const trim = scarfTrim(accent);
  const hemShade = mix(trim, STEEL, 0.22);
  const count = s.px.length;
  const patterned = pattern === 'stripes' || pattern === 'dots';
  let previous;
  for (let i = 0; i < count; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(count - 1, i + 1);
    const dx = s.px[b] - s.px[a];
    const dy = s.py[b] - s.py[a];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const u = i / (count - 1);
    const wave = Math.sin(time * 12 - i * 0.82 + phase);
    const width = (3 - u * 1.55) * (0.79 + 0.21 * wave) * (1 + 0.55 * small);
    const bend = wave * u * (1.3 + speed * 2 + 0.18 * boost);
    const x = s.px[i] + nx * bend;
    const y = s.py[i] + ny * bend;
    const row = { x, y, lx: x - nx * width, ly: y - ny * width, rx: x + nx * width, ry: y + ny * width };
    if (surface) {
      row.y = Math.min(row.y, surface(x) - 0.4);
      row.ly = Math.min(row.ly, surface(row.lx) - 0.4);
      row.ry = Math.min(row.ry, surface(row.rx) - 0.4);
    }
    if (previous) {
      const band = hem.includes(count - i);
      if (i === count - 1) {
        const notchX = (previous.x + x) * 0.5;
        const notchY = Math.min((previous.y + row.y) * 0.5, surface ? surface(notchX) - 0.4 : Infinity);
        poly(sheen, alpha, previous.lx, previous.ly, row.lx, row.ly, notchX, notchY, previous.x, previous.y);
        poly(shade, alpha, previous.x, previous.y, notchX, notchY, row.rx, row.ry, previous.rx, previous.ry);
      } else {
        poly(band ? trim : accent, alpha, previous.lx, previous.ly, row.lx, row.ly, row.x, row.y, previous.x, previous.y);
        poly(band ? hemShade : shade, alpha, previous.x, previous.y, row.x, row.y, row.rx, row.ry, previous.rx, previous.ry);
        if (patterned && i >= 2 && i % 2 === (pattern === 'stripes' ? 1 : 0)) {
          scarfMark(poly, previous, row, pattern, trim, alpha);
        }
      }
    }
    previous = row;
  }
}

const STRIPE = [[0.24, 0.06], [0.72, 0.06], [0.72, 0.94], [0.24, 0.94]];
const DOT = [[0.20, 0.5], [0.32, 0.29], [0.68, 0.29], [0.80, 0.5], [0.68, 0.71], [0.32, 0.71]];

function scarfMark(poly, a, b, pattern, ink, alpha) {
  const coords = [];
  for (const [along, across] of pattern === 'stripes' ? STRIPE : DOT) {
    coords.push(
      lerp(lerp(a.lx, a.rx, across), lerp(b.lx, b.rx, across), along),
      lerp(lerp(a.ly, a.ry, across), lerp(b.ly, b.ry, across), along)
    );
  }
  poly(ink, alpha * 0.91, ...coords);
}

/** Rescue balloon with tapered cloth panels and a wicker basket. */
export function drawRescueArtwork(b, x, y, color, P, alpha, ghost, scale = 1) {
  if (alpha <= 0.01 || !b.visible(x, y - 44 * scale, 51 * scale)) return;
  b.space(x, y, 1, 0, scale);
  const fabric = mix(mix(color, P.sil, 0.1 + P.night * 0.25), P.haze, ghost ? 0.24 : 0);
  const grain = mix(fabric, LINING, 0.39);
  const dark = mix(fabric, P.sil, 0.32);
  const profile = [[-72, 1], [-70, 12], [-65, 21], [-58, 26], [-50, 27], [-40, 24], [-32, 17], [-25, 9], [-23, 8]];
  for (let panel = 0; panel < 7; panel++) {
    const a = Math.sin((panel / 7 - 0.5) * Math.PI);
    const z = Math.sin(((panel + 1) / 7 - 0.5) * Math.PI);
    const tint = panel % 2 ? grain : fabric;
    const front = mix(tint, dark, Math.max(0, (a + z) * 0.29));
    for (let i = 1; i < profile.length; i++) {
      const [y0, w0] = profile[i - 1];
      const [y1, w1] = profile[i];
      const col = mix(front, P.sil, Math.max(0, (i - 4) * 0.035));
      b.poly(col, alpha, a * w0, y0, z * w0, y0, z * w1, y1, a * w1, y1);
    }
  }
  const heat = [250, 176, 89];
  const flick = 0.73 + 0.27 * Math.sin(P.t * 18) * Math.sin(P.t * 7.3);
  b.oval(0, -23, 30, 25, heat, alpha * (0.16 + 0.37 * P.night) * flick, 0);
  b.poly(heat, alpha * flick, -3, -22, 0, -31 - 3 * flick, 3, -22);
  b.rect(-8, -24, 16, 2.3, dark, alpha);
  b.line(-6.9, -22, -5, -8, 0.95, P.sil, alpha);
  b.line(6.9, -22, 5, -8, 0.95, P.sil, alpha);
  const wicker = mix([153, 105, 67], P.sil, 0.31 + P.night * 0.3);
  b.poly(wicker, alpha, -7, -8, 7, -8, 5.6, 0, -5.6, 0);
  b.rect(-7.2, -8.5, 14.4, 1.9, dark, alpha);
  b.line(-6, -4.5, 6, -4.5, 0.9, dark, alpha * 0.76);
  b.line(-5.7, -2.5, 5.7, -2.5, 0.9, dark, alpha * 0.76);
}

export function drawPowerArtwork(b, v, P) {
  b.space(v.x + Math.sin(v.angle) * 17, v.y - Math.cos(v.angle) * 17);
  if (v.hover) {
    const mint = [191, 239, 226];
    b.oval(0, -1, 42, 35, mint, v.isLocal ? 0.29 : 0.18, 0);
    for (let i = 0; i < 3; i++) {
      const a = P.t * 2.2 + i * Math.PI * 2 / 3;
      const x = Math.cos(a) * 25;
      const y = Math.sin(a) * 15;
      b.poly(mint, 0.9, x - 4.2, y + 2.4, x - 1.1, y - 2.1, x + 4.8, y - 4.6,
        x + 2.7, y + 0.4, x + 0.4, y + 2.5);
    }
  }
  if (v.shield) {
    const dir = Math.atan2(v.vy, v.vx);
    const r = 27 + 0.8 * Math.sin(P.t * 6);
    if (v.isLocal) {
      b.arc(0, 0, r - 1, 10, dir - 1.04, dir + 1.04, P.accent, 0.22);
      b.arc(0, 0, r + 1, 1.7, dir - 0.91, dir + 0.91, LINING, 0.86);
      b.arc(0, 0, r + 4, 0.9, dir - 0.71, dir + 0.71, LINING, 0.51);
      const a = dir - 0.73 + ((P.t * 1.5) % 1) * 1.46;
      b.oval(Math.cos(a) * (r + 1), Math.sin(a) * (r + 1), 1.6, 1.6, LINING, 1);
    } else {
      b.arc(0, 0, r, 1.3, dir - 0.71, dir + 0.71, LINING, 0.38);
    }
  }
}
