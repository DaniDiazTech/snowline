/** Cut-paper scenery. Anchors and depth come from the generated course. */
import { hash01 } from './DayCycle.js';
import { mix } from './color.js';
import { drawGlacier } from './GlacierArtwork.js';
import { drawBellhouse } from './LandmarkArtwork.js';
import { drawViaduct, viaductPlacement } from './ViaductArtwork.js';
import { fillPolygon } from './canvas.js';
import { drawFinishArch, finishArchProfile } from './FinishArch.js';
import { drawStartGate, startGateProfile } from './StartGate.js';

const SPRUCE = [44, 72, 78];
const TIMBER = [112, 76, 64];
const ROOF = [95, 55, 58];
const CABIN_ROOFS = [ROOF, [81, 98, 114], [115, 68, 55]];
const CABIN_WALLS = [TIMBER, [158, 131, 112], [128, 80, 66]];
const STONE = [92, 98, 110];
const FIRELIGHT = [255, 207, 132];

function conifer(b, d, c, P) {
  const r = (n) => hash01(d.x * 100 | 0, n);
  const h = 103 + r(1) * 57;
  const narrow = d.variant % 3 === 1;
  const frost = d.variant % 3 !== 2;
  const tierCount = narrow ? 7 : 5;
  const bend = (r(2) - 0.5) * 16 + Math.sin(P.t * 0.84 + r(3) * 8) * (0.8 + P.wind * 2);
  const wood = mix(c.ink, TIMBER, c.color * 0.45);
  const needles = mix(c.ink, SPRUCE, c.color * 0.65);
  const shaded = mix(needles, c.ink, 0.56);
  const lit = mix(needles, P.haze, 0.11 * c.color);
  const powder = mix(c.snow, needles, 0.11 + (1 - c.color) * 0.23);
  b.poly(wood, 1, -3.7, 7, -2, -h * 0.58, bend * 0.34 + 3, -h * 0.58, 4.5, 7);
  for (let i = 0; i < tierCount; i++) {
    const u = i / tierCount;
    const x = bend * u * u;
    const y = -h * (0.1 + 0.77 * u);
    const w = (narrow ? 22 : 35) * (1 - 0.68 * u) * (0.75 + r(i + 12) * 0.42);
    const tip = x + bend * 0.14;
    const top = i === tierCount - 1 ? -h : y - h * (narrow ? 0.27 : 0.33);
    const l = x - w * (0.8 + r(25 + i) * 0.38);
    const rr = x + w * (0.81 + r(39 + i) * 0.4);
    const yl = y + w * (0.09 + r(50 + i) * 0.17);
    const yr = y + w * (0.11 + r(56 + i) * 0.2);
    const hem = y + w * (0.23 + r(i + 64) * 0.12);
    b.poly(shaded, 1, tip, top, l, yl, x - w * 0.36, hem - 1, x + w * 0.02, hem, x + w * 0.1, y - w * 0.21);
    b.poly(needles, 1, tip, top, x + w * 0.1, y - w * 0.21, x + w * 0.02, hem, x + w * 0.53, hem - 2, rr, yr);
    b.poly(lit, 1, tip, top, rr, yr, x + w * 0.54, y - w * 0.36);
    if (frost && r(i + 71) > 0.24) {
      const side = r(i + 78) > 0.72 ? 1 : -1;
      const edge = side > 0 ? rr : l;
      const edgeY = side > 0 ? yr : yl;
      const t = 0.41 + r(i + 80) * 0.32;
      const fx = tip + (edge - tip) * t;
      const fy = top + (edgeY - top) * t;
      const shell = w * (0.13 + r(i + 90) * 0.13);
      b.poly(powder, 1, fx, fy, edge - side * w * 0.15, edgeY - shell * 0.64,
        edge - side * w * 0.54, edgeY - shell * 0.5, fx - side * shell * 0.62, fy + shell * 0.76);
    }
  }
}

function snag(b, d, c) {
  const reach = 0.87 + hash01(d.x | 0, 1) * 0.33;
  const ink = mix(c.ink, TIMBER, 0.21 * c.color);
  b.poly(ink, 1, -6, 9, -3, -42, -7 * reach, -103, -2 * reach, -111, 4, -41, 5, 9);
  b.poly(mix(ink, c.snow, 0.16), 1, -3, -42, -7 * reach, -103, -2 * reach, -111, 0, -71);
  b.line(-1, -26, -25 * reach, -52, 6, ink);
  b.line(-14, -40, -35 * reach, -45, 3.4, ink);
  b.line(-2, -52, 21 * reach, -74, 4.8, ink);
  b.line(10, -63, 14, -83, 3.2, ink);
  b.line(-4, -74, -20 * reach, -88, 3.2, ink);
}

function scrub(b, d, c) {
  const r = hash01(d.x | 0, 3);
  const ink = mix(c.ink, SPRUCE, 0.35 * c.color);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * (15 + 5 * r);
    const h = (13 + 12 * hash01(d.x | 0, i + 10)) * (1 - Math.abs(i - 1.5) * 0.17);
    b.poly(ink, 1, x - 14, 5, x - 10, -h * 0.51, x + 3, -h, x + 12, -h * 0.54, x + 17, 5);
    b.poly(c.snow, 1, x - 10, -h * 0.51, x + 3, -h, x + 11, -h * 0.6, x - 2, -h * 0.45);
  }
}

function windowPane(b, c, P, x, y, w, h) {
  b.rect(x - 2, y - 1.7, w + 4, h + 3.7, c.ink);
  const glass = mix(mix(c.ink, P.haze, 0.32), FIRELIGHT, P.lights * 0.93);
  if (P.lights > 0.06) b.oval(x + w / 2, y + h / 2, w * 1.95, h * 1.7, FIRELIGHT, P.lights * 0.21, 0);
  b.rect(x, y, w, h, glass);
  b.rect(x + w * 0.47, y, 1.1, h, c.ink, 0.72);
  b.rect(x, y + h * 0.53, w, 1, c.ink, 0.66);
  b.rect(x - 2.5, y + h, w + 5, 1.5, c.snow);
}

function cabin(b, d, c, P, foundation) {
  const variant = d.variant % 3;
  const half = 38 + 7 * variant;
  const wall = -45 - variant * 5;
  const ridge = wall - (variant === 1 ? 25 : 35 + variant * 6);
  const eaves = half + 10;
  const roof = mix(c.ink, CABIN_ROOFS[variant], 0.69 * c.color);
  const planks = mix(c.ink, CABIN_WALLS[variant], 0.68 * c.color);
  const stone = mix(c.ink, STONE, 0.46 * c.color);
  const side = mix(c.ink, planks, 0.36);
  const chimney = 19 - variant * 7;

  b.rect(-half + 4, -6, 2 * half - 8, 7 + foundation, stone);
  b.rect(-half, wall, half + 14, 38 + variant * 5, planks);
  b.rect(14, wall, half - 14, 38 + variant * 5, side);
  b.poly(planks, 1, -half, wall, -8, ridge + 6, 14, wall);
  b.poly(side, 1, -8, ridge + 6, 14, wall, half, wall);
  for (let y = wall + 5; y < -9; y += 7) b.line(-half + 1, y, half - 1, y + 0.8, 0.8, c.ink, 0.32);
  b.rect(chimney, ridge - 7, 10, 29, stone);
  b.rect(chimney - 1.2, ridge - 9, 12.4, 3, c.snow);
  b.poly(roof, 1, -eaves, wall + 3, -8, ridge, 15, wall + 3);
  b.poly(mix(roof, c.ink, 0.45), 1, -8, ridge, eaves, wall + 3, 15, wall + 3);
  b.poly(c.snow, 1, -eaves - 1, wall - 0.5, -8, ridge - 4, -6, ridge + 3, -eaves + 4, wall + 4);
  b.poly(mix(c.snow, P.shade, 0.18), 1, -8, ridge - 4, eaves + 1, wall - 0.5, eaves - 4, wall + 3,
    5, ridge + 11, -6, ridge + 3);
  b.rect(-5, -27, 14, 23, side);
  b.rect(-2.8, -25, 9.8, 21, planks);
  b.rect(4, -16, 1.5, 2, c.snow);
  windowPane(b, c, P, -half + 11, wall + 12, 13, 12);
  windowPane(b, c, P, 23, wall + 16, 10, 12);
  if (variant === 2) windowPane(b, c, P, -11, wall - 15, 8, 8);
  if (variant === 1) {
    const beam = mix(planks, c.ink, 0.52);
    b.line(-half + 2, wall + 3, -half + 2, -7, 2.8, beam);
    b.line(-half + 2, -12, -18, wall + 4, 1.8, beam);
    b.line(14, wall + 3, 14, -7, 2.8, beam);
    b.line(15, -9, half - 2, wall + 6, 1.8, beam);
  }

  for (let i = 0; i < 4; i++) {
    const phase = P.t * 0.22 + i * 0.25 + hash01(d.x | 0, 1);
    const u = phase - Math.floor(phase);
    const x = chimney + 5 - u * (25 + 54 * P.wind) + Math.sin(9 * u + d.x) * 4 * u;
    const y = ridge - 13 - u * 72;
    b.oval(x, y, 3 + 14 * u, 3 + 9 * u, c.snow, 0.32 * (1 - u), 0);
  }
}

function mill(b, d, c, P, foundation) {
  const h = 130 + d.variant * 8;
  const stone = mix(c.ink, STONE, 0.62 * c.color);
  const light = mix(stone, P.haze, 0.23);
  const timber = mix(c.ink, TIMBER, 0.35 * c.color);
  b.poly(stone, 1, -24, foundation, -15, -h, 15, -h, 24, foundation);
  b.poly(light, 1, -24, foundation, -15, -h, -3, -h, -5, foundation);
  for (let y = -h + 10; y < -3; y += 11) {
    const w = 15 + (1 + y / h) * 8;
    b.line(-w, y, w, y + 1.5, 1, c.ink, 0.34);
  }
  b.poly(timber, 1, -22, -h + 4, -15, -h - 11, -3, -h - 23, 9, -h - 19, 19, -h + 4);
  b.poly(c.snow, 1, -20, -h - 5, -14, -h - 14, -3, -h - 25, 10, -h - 21, 17, -h - 6, -5, -h - 13);
  b.rect(-5, -25, 10, 25, c.ink);
  windowPane(b, c, P, 3, -h * 0.48, 7, 10);
  const turn = P.t * (0.48 + 0.44 * P.wind) + d.variant * 0.62;
  const y0 = -h + 7;
  const cloth = mix(c.snow, stone, 0.27);
  for (let i = 0; i < 4; i++) {
    const a = turn + i * Math.PI / 2;
    const x = Math.cos(a);
    const y = Math.sin(a);
    b.line(0, y0, x * 68, y0 + y * 68, 3.4, c.ink);
    b.poly(cloth, 1, 22 * x + 3 * y, y0 + 22 * y - 3 * x, 65 * x + 3 * y, y0 + 65 * y - 3 * x,
      65 * x - 13 * y, y0 + 65 * y + 13 * x, 22 * x - 10 * y, y0 + 22 * y + 10 * x);
    for (let k = 28; k < 65; k += 8) {
      b.line(x * k + 3 * y, y0 + y * k - 3 * x, x * k - 12 * y, y0 + y * k + 12 * x, 0.8, stone);
    }
  }
  b.oval(0, y0, 5, 5, timber);
}

function marker(b, c, P, x, h) {
  b.rect(x - 1.7, -h, 3.4, h + 7, c.ink);
  b.line(x, -h, x + 13, -h + 1, 2.6, c.ink);
  b.line(x + 11, -h, x + 11, -h + 7, 1.75, c.ink);
  const core = mix(c.snow, FIRELIGHT, 0.72);
  b.oval(x + 11, -h + 12, 32, 24, core, 0.12 + P.lights * 0.34, 0);
  b.poly(c.ink, 1, x + 4, -h + 9, x + 11, -h + 4, x + 18, -h + 9, x + 16, -h + 20, x + 6, -h + 20);
  b.poly(core, 1, x + 6, -h + 9, x + 16, -h + 9, x + 14, -h + 17, x + 8, -h + 17);
  b.line(x + 11, -h + 9, x + 11, -h + 17, 1.2, c.ink, 0.62);
}

function ruinedArch(b, d, c, foundation) {
  const slate = mix(c.ink, STONE, 0.63 * c.color);
  const s = d.variant % 3;
  const left = -31;
  const right = 28 + s * 5;
  b.poly(slate, 1, left - 9, foundation, left - 3, -66 + s * 5, left + 13, -73 + s * 6,
    left + 12, foundation);
  b.poly(mix(slate, c.ink, 0.44), 1, right - 10, foundation, right - 9, -55 - s * 7,
    right + 2, -57 - s * 7, right + 11, foundation);
  b.line(left + 3, -64 + s * 5, left + 20, -79, 13, slate);
  b.line(left + 20, -79, s * 5, -86, 12, slate);
  if (s === 1) b.line(s * 5, -86, right - 5, -58 - s * 7, 11, slate);
  b.line(left + 2, -72 + s * 5, left + 19, -85, 3, c.snow);
  b.line(left + 19, -85, s * 5, -91, 3, c.snow);
  for (let i = 0; i < 5; i++) {
    const y = -i * 12;
    b.line(left - 8 + i, y, left + 12, y + 1.5, 1.1, c.ink, 0.71);
    b.line(right - 10, y, right + 10 - i, y - 1, 1, c.ink, 0.54);
  }
}

function pennant(b, c, P, x, y, color, phase) {
  const curl = Math.sin(P.t * 4.8 + phase) * (3 + P.wind * 5);
  b.rect(x - 1.1, y - 2, 2.2, 38, c.ink);
  b.poly(color, 1, x + 0.7, y, x + 13, y + 2 + curl * 0.5, x + 23, y + 4 + curl,
    x + 11, y + 9 + curl * 0.4, x + 0.7, y + 11);
}

// The trail boards use a compact carved alphabet for metres remaining.
const DISTANCE_DIGITS = {
  '0': [[0,1,1,0,5,0,6,1,6,9,5,10,1,10,0,9,0,1]],
  '1': [[0.8,3,3.5,0,3.5,10], [0.8,10,6,10]],
  '2': [[0,2,1,0,5,0,6,2,6,4,0,9,0,10,6,10]],
  '5': [[6,0,0,0,0,4,4.8,4,6,5.5,6,8.5,4.8,10,0,10]],
  m: [[0,10,0,4,2.2,4,3.5,5.4,3.5,10], [3.5,5.4,4.7,4,6,4,7,5.4,7,10]],
};

function distanceBoard(b, d, c, P) {
  const ink = mix(P.sil, c.ink, 0.42);
  const wood = mix(c.ink, TIMBER, 0.72 * c.color);
  b.rect(-34, -92, 4.4, 102, wood);
  b.rect(30, -92, 4.4, 102, wood);
  b.rect(-49, -110, 98, 43, wood);
  b.rect(-44, -107, 88, 35, c.snow);
  b.poly(P.snow, 1, -51, -108, -48, -112, -11, -114, 44, -111, 51, -107, 23, -107, -31, -109);
  const message = String(d.variant) + 'm';
  for (let i = 0; i < message.length; i++) {
    const left = (i - message.length * 0.5) * 15.3 + 1;
    for (const path of DISTANCE_DIGITS[message[i]] ?? []) {
      for (let j = 2; j < path.length; j += 2) b.line(
        left + path[j - 2] * 1.66, -101 + path[j - 1] * 1.56,
        left + path[j] * 1.66, -101 + path[j + 1] * 1.56, 2.35, ink,
      );
    }
  }
  for (let i = 0; i < 14; i++) b.rect(-40 + i * 5.75, -80 + (i % 2) * 2.7, 5.1, 2.7, ink);
}

const ARTWORK = {
  pine: conifer, deadTree: snag, hut: cabin, windmill: mill, ruin: ruinedArch, shrub: scrub,
  glacier: drawGlacier, bellhouse: drawBellhouse,
};

export function isDistantLandmark(d) {
  return d.type === 'glacier' || d.type === 'viaduct';
}

export function isDistanceBoard(d) {
  return d.type === 'banner' && d.variant >= 50;
}

export function drawCanvasViaduct(ctx, d, P, course) {
  const placement = viaductPlacement(d, P, course);
  const { x, y, scale } = placement;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  drawViaduct((...path) => fillPolygon(ctx, ...path), d, P, placement);
  ctx.restore();
}

/** Return false only for scenery that still uses an existing Canvas2D draw path. */
export function drawSceneryArtwork(b, d, P, course) {
  if (d.type === 'viaduct') {
    const placement = viaductPlacement(d, P, course);
    const { x, y, scale } = placement;
    if (b.visible(x, y - 56 * scale, 227 * scale)) {
      b.space(x, y, 1, 0, scale);
      drawViaduct((...path) => b.poly(...path), d, P, placement);
    }
    return true;
  }
  if (d.type === 'finishArch') {
    const arch = finishArchProfile(course);
    if (b.visible(arch.x, arch.y - 90, 280)) {
      b.space(arch.x, arch.y);
      drawFinishArch((...path) => b.poly(...path), P, arch);
    }
    return true;
  }
  if (d.type === 'startGate') {
    const gate = startGateProfile(course);
    if (b.visible(gate.x, gate.y - 70, 200)) {
      b.space(gate.x, gate.y);
      drawStartGate((...path) => b.poly(...path), P, gate);
    }
    return true;
  }
  const draw = Object.prototype.hasOwnProperty.call(ARTWORK, d.type) ? ARTWORK[d.type] : null;
  if (!draw && d.type !== 'lantern' && d.type !== 'pole' && d.type !== 'banner') return false;
  if (d.type === 'hut' && d.roofLift != null) return true;
  if (d.type === 'pole' && course.featuresIn(d.x - 4, d.x + 4).some((f) =>
    f.kind === 'bunting' && (Math.abs(f.x0 - d.x) < 4 || Math.abs(f.x1 - d.x) < 4))) return true;

  const depth = d.depth || 0;
  const back = Math.max(0, Math.min(1.6, depth));
  const front = Math.max(0, -depth);
  const scale = (d.scale || 1) * (1 - back * 0.19 + front * 0.23);
  const board = isDistanceBoard(d);
  const wide = isDistantLandmark(d);
  const shelter = wide || d.type === 'hut' || d.type === 'windmill' || d.type === 'ruin' || d.type === 'bellhouse';
  const y = course.heightAt(d.x) + (back ? 5 + back * (shelter ? 5 : 13) : front ? 7 + front * 20 : 3);
  if (!b.visible(d.x, y - 48 * scale, 220 * scale)) return true;
  const night = P.night * 0.65;
  const ink = front ? mix(P.sil, P.deep, front * 0.44) : mix(P.sil, P.haze, 0.10 + back * 0.19);
  const snow = front ? mix(P.snow, P.shade, 0.27 + front * 0.22) : mix(P.snow, P.haze, 0.04 + back * 0.14);
  const c = { ink, snow, color: (1 - night) * (1 - Math.min(0.54, back * 0.24)) };
  const reach = (wide ? 148 : 66) * scale;
  const foundation = shelter ? Math.max(12,
    (Math.max(course.heightAt(d.x - reach), course.heightAt(d.x + reach)) - y) / scale + 12) : 0;
  b.space(d.x, y, 1, 0, scale);
  if (board) distanceBoard(b, d, c, P);
  else if (draw) draw(b, d, c, P, foundation);
  else if (d.type === 'lantern') marker(b, c, P, 0, 59);
  else pennant(b, c, P, 0, -91, P.festive[d.variant % P.festive.length], d.x * 0.14);
  return true;
}
