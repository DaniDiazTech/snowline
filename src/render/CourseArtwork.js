/** Rideable features and pickups, drawn from their original course geometry. */
import { FeatureType, GrindKind, PickupKind } from '../contracts.js';
import { mix } from './color.js';
import { hash01 } from './DayCycle.js';
import { buntingWake, buntingWave, isGroundIce } from './FeatureRenderer.js';
import { drawIceSurface } from './IceArtwork.js';
import { drawRamp } from './RampArtwork.js';
import { drawGrindRoof } from './RoofArtwork.js';
import { drawCampfire } from './Campfire.js';

const WHITE = [255, 249, 228];
const AMBER = [255, 198, 103];
const STEEL = [66, 120, 161];

function snowContact(b, f, P, course, span, sink = 1) {
  const y = course.heightAt(f.x);
  const a = Math.atan(course.slopeAt(f.x));
  b.space(f.x, y + sink, Math.cos(a), Math.sin(a));
  b.oval(0, 3, span, Math.max(2.8, span * 0.11), P.shadeDeep, 0.39, 0);
}

function rock(b, f, P, course) {
  const r = f.size || 20;
  snowContact(b, f, P, course, r * 1.36, 2);
  const crest = r * (0.78 + hash01(f.id, 1) * 0.22);
  const l = -r * (1 + hash01(f.id, 2) * 0.15);
  const rr = r * (0.94 + hash01(f.id, 3) * 0.16);
  const notch = (hash01(f.id, 4) - 0.5) * r * 0.3;
  b.poly(P.rockDark, 1, l, 2, l * 0.76, -r * 0.55, notch, -crest, rr * 0.78, -r * 0.48, rr, 2);
  b.poly(P.rockLit, 1, l, 2, l * 0.76, -r * 0.55, notch, -crest, -r * 0.12, -r * 0.11);
  b.poly(P.snow, 1, l * 0.77, -r * 0.53, notch, -crest - 1.5, rr * 0.76, -r * 0.47,
    r * 0.19, -r * 0.52, -r * 0.18, -r * 0.43);
  b.line(r * 0.22, -r * 0.36, r * 0.63, 0, 1.1, P.rockLit, 0.65);
}

function log(b, f, P, course) {
  const w = f.w || 90;
  const h = f.h || 20;
  const r = h * 0.5;
  snowContact(b, f, P, course, w * 0.67);
  const bark = mix(P.bark, P.sil, 0.25);
  const pale = mix(P.wood, P.snow, 0.24);
  const end = w / 2 - r * 0.46;
  b.poly(bark, 1, -w / 2, -r * 0.5, -w / 2 + 4, -h + 1, end, -h, end, 1, -w / 2 + 5, 1);
  for (let i = 1; i <= 4; i++) {
    const y = -h + i * h / 5;
    const x = -w / 2 + 8 + hash01(f.id, i) * 17;
    b.line(x, y, Math.min(end - 3, x + w * (0.43 + hash01(f.id, i + 8) * 0.32)), y + (i % 2 ? 1 : -1),
      1.25, i % 2 ? P.wood : P.sil, 0.63);
  }
  const knotX = -w * 0.18 + hash01(f.id, 16) * 14;
  b.poly(bark, 1, knotX - 2, -h + 2, knotX + 3, -h - 6, knotX + 7, -h - 5, knotX + 7, -h + 2);
  b.oval(end, -r, r * 0.48, r, pale);
  b.oval(end, -r, r * 0.31, r * 0.7, P.bark);
  b.oval(end, -r, r * 0.24, r * 0.55, pale);
  b.oval(end - 0.4, -r, r * 0.11, r * 0.27, P.bark);
  for (const [a, z] of [[-0.46, -0.11], [-0.045, 0.39]]) {
    b.poly(P.snow, 1, a * w, -h + 2, a * w + 5, -h - 2, z * w - 3, -h - 2, z * w, -h + 1.4);
  }
}

function snowman(b, f, P, course) {
  const h = f.h || 56;
  const w = f.w || 26;
  snowContact(b, f, P, course, w * 0.67);
  b.space(f.x, course.heightAt(f.x) + 1.5);
  const mid = -h * 0.43;
  const head = -h * 0.68;
  const rim = -h * 0.8;
  const scarf = P.festive[(f.variant | 0) % P.festive.length];
  const shadow = mix(P.shade, P.snow, 0.36);
  b.line(-w * 0.25, mid, -w * 0.76, mid - 8, 1.5, P.bark);
  b.line(w * 0.26, mid, w * 0.67, mid - 11, 1.5, P.bark);
  for (const [y, r, x] of [[-h * 0.21, w * 0.48, 0], [mid, w * 0.37, 1], [head, w * 0.28, 2]]) {
    b.oval(x, y, r, r, shadow);
    b.oval(x - r * 0.13, y - r * 0.14, r * 0.86, r * 0.8, P.snow);
  }
  b.rect(2 - w * 0.32, rim, w * 0.63, 2.5, P.sil);
  b.poly(P.sil, 1, 2 - w * 0.2, rim + 0.5, 2 - w * 0.17, -h, 2 + w * 0.21, -h + 1, 2 + w * 0.21, rim + 0.5);
  b.rect(2 - w * 0.18, rim - 3, w * 0.37, 1.9, scarf);
  b.rect(2 - w * 0.24, head + w * 0.19, w * 0.51, 2.5, scarf);
  const fold = Math.sin(P.t * 6 + f.id) * 2;
  b.poly(scarf, 1, 1 - w * 0.24, head + w * 0.19, 4 - w * 0.24, head + w * 0.19,
    -w * 0.31 + fold, head + w * 0.55, -w * 0.42 + fold, head + w * 0.5);
  b.oval(1, head - 1, 1, 1, P.sil);
  b.oval(5, head - 1, 1, 1, P.sil);
  b.poly(P.festive[0], 1, 3, head + 0.5, 10, head + 1.5, 3, head + 3);
  b.oval(2, mid, 1.2, 1.2, P.sil);
  b.oval(2, mid + 5, 1.2, 1.2, P.sil);
}

function iceTeeth(b, f, P, course) {
  const w = f.w || 150;
  const h = f.h || 12;
  const n = Math.max(4, Math.round(w / 13));
  const base = mix(P.shadeDeep, STEEL, 0.58);
  const frost = mix(P.snow, [124, 210, 226], 0.53);
  b.space(0, 0);
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = f.x + (u - 0.5) * w;
    const y = course.heightAt(x) + 1.3;
    const dx = (hash01(f.id, i + 31) - 0.5) * 7;
    const top = y - h * (0.47 + hash01(f.id, i) * 0.39 + Math.sin(u * Math.PI) * 0.32);
    const r = 4.6 + hash01(f.id, i + 44) * 2.5;
    b.poly(base, 0.94, x - r, y, x + dx, top, x + r, y);
    b.poly(frost, 1, x - r, y, x + dx, top, x + dx * 0.18, y);
    if (i % 3 === 1) b.line(x - r * 0.74, y - 1, x + dx, top, 1, P.snow, 0.88);
  }
}

function cable(b, f, P, course) {
  const { x0, x1 } = f;
  for (const x of [x0, x1]) {
    const y = course.grindY(f, x);
    b.line(x, course.heightAt(x) + 6, x, y - 9, 4, P.bark);
    b.oval(x, y - 8, 2.4, 2.8, P.wood);
  }
  const span = Math.ceil((x1 - x0) / 9);
  for (let i = 0; i < span; i++) {
    const a = x0 + (x1 - x0) * i / span;
    const z = x0 + (x1 - x0) * (i + 1) / span;
    b.line(a, course.grindY(f, a), z, course.grindY(f, z), 1.95, P.sil);
  }
  for (let x = x0 + 12, i = 0; x < x1 - 8; x += 20, i++) {
    const a = course.grindY(f, x - 6);
    const z = course.grindY(f, x + 6);
    const wake = buntingWake(P, x);
    const wave = buntingWave(P, i, f.id, wake);
    const col = P.festive[(i + (f.variant | 0)) % P.festive.length];
    b.poly(col, 1, x - 6, a, x + 6, z, x + wave, (a + z) / 2 + 14 - wake * 5);
  }
}

function glaze(b, f, P, course) {
  if (isGroundIce(f, course)) {
    drawIceSurface((...path) => b.poly(...path), f, P, course);
    return;
  }
  const { x0, x1 } = f;
  const iceHeight = (x) => f.y0 + (f.y1 - f.y0) * (x - x0) / (x1 - x0);
  const ice = mix(P.snow, [102, 191, 218], 0.61);
  const base = mix(P.shade, STEEL, 0.45);
  for (const u of [0.15, 0.51, 0.84]) {
    const x = x0 + (x1 - x0) * u;
    const y = iceHeight(x);
    const y1 = course.heightAt(x) + 6;
    b.poly(base, 1, x - 7, y, x + 7, y, x + 10, y1, x - 10, y1);
  }
  const n = Math.ceil((x1 - x0) / 12);
  for (let i = 0; i < n; i++) {
    const a = x0 + (x1 - x0) * i / n;
    const z = x0 + (x1 - x0) * (i + 1) / n;
    const y = iceHeight(a);
    const yz = iceHeight(z);
    b.poly(i % 4 ? ice : mix(ice, base, 0.2), 1, a, y, z, yz, z, yz + 10, a, y + 10);
    b.line(a, y + 0.6, z, yz + 0.6, 1.4, P.snow);
    if (i % 3 === 0) b.line(a + 1, y + 8, z - 1, yz + 3, 1, P.snow, 0.58);
    if (i % 2 === 0) b.poly(ice, 0.95, a, y + 7, z, yz + 8, a + 3.7, y + 14 + hash01(f.id, i) * 9);
  }
}

export function drawGroundArtwork(b, f, P, course, consumed) {
  if (!Number.isFinite(f.x) || (f.x0 != null && !(Number.isFinite(f.x0) && Number.isFinite(f.x1)))) return;
  if (f.type === FeatureType.GRIND && !(Number.isFinite(f.y0) && Number.isFinite(f.y1))) return;
  const out = consumed.has(f.id);
  if (out && f.type !== FeatureType.CAMPFIRE) return;
  switch (f.type) {
    case FeatureType.ROCK: rock(b, f, P, course); break;
    case FeatureType.LOG: log(b, f, P, course); break;
    case FeatureType.SNOWMAN: snowman(b, f, P, course); break;
    case FeatureType.SPIKES: iceTeeth(b, f, P, course); break;
    case FeatureType.CAMPFIRE:
      b.space(0, 0);
      drawCampfire((...path) => b.poly(...path), (x, y, radius, alpha, color) => {
        b.oval(x, y, radius, radius * 0.64, color, alpha, 0);
      }, f, P, course, out);
      break;
    case FeatureType.RAMP:
      b.space(0, 0);
      drawRamp((...path) => b.poly(...path), f, P, course);
      break;
    case FeatureType.GRIND:
      b.space(0, 0);
      if (f.kind === GrindKind.BUNTING) cable(b, f, P, course);
      else if (f.kind === GrindKind.ROOF) drawGrindRoof((...path) => b.poly(...path), f, P, course);
      else glaze(b, f, P, course);
      break;
  }
}

export function drawPickupArtwork(b, f, P, consumed) {
  if (consumed.has(f.id) || !Number.isFinite(f.y) || !Number.isFinite(f.x)) return;
  const coin = f.kind === PickupKind.COIN;
  const y = f.y + Math.sin(P.t * (coin ? 2.6 : 2) + f.x * 0.024) * (coin ? 3 : 4);
  if (!b.visible(f.x, y, coin ? 20 : 38)) return;
  b.space(f.x, y);
  if (coin) {
    const spin = Math.cos(P.t * 3.2 + f.x * 0.013);
    const w = Math.max(0.18, Math.abs(spin));
    const gold = spin > 0 ? AMBER : [231, 157, 57];
    b.oval(0, 0, 18, 18, AMBER, 0.23 + P.lights * 0.27, 0);
    b.oval(0, 0, 8 * w, 8, [166, 99, 36]);
    b.oval(-0.7 * w, -0.6, 6.8 * w, 7, gold);
    b.poly(WHITE, 0.94, -3.2 * w, 2, 0, -3.4, 3.2 * w, 2, 0, 0.95);
    return;
  }
  const feather = f.kind === PickupKind.FEATHER;
  const color = feather ? [32, 154, 148] : [218, 71, 64];
  const r = 14.5 + Math.sin(P.t * 4 + f.id) * 0.7;
  b.oval(0, 0, 2.2 * r, 2.2 * r, color, 0.47, 0);
  b.oval(0, 0, r, r, WHITE);
  b.oval(0, 0, r - 1.7, r - 1.7, color);
  if (feather) {
    b.poly(WHITE, 1, -5, 5, -3, -2, 2, -6, 6, -7, 5, -1, 1, 4);
    b.line(-7, 7, 2.6, -2.5, 1.25, WHITE);
    b.line(-2.7, 2.6, 2.8, -2.7, 0.8, color);
  } else {
    b.line(-4.8, -6.1, -4.8, 1.5, 2.7, WHITE);
    b.line(4.8, -6.1, 4.8, 1.5, 2.7, WHITE);
    b.line(-4.8, 1.5, -2.8, 5.5, 2.7, WHITE);
    b.line(4.8, 1.5, 2.8, 5.5, 2.7, WHITE);
    b.line(-2.8, 5.1, 2.8, 5.1, 2.7, WHITE);
    b.line(-6.1, -3.7, -3.46, -3.7, 0.8, color);
    b.line(3.46, -3.7, 6.1, -3.7, 0.8, color);
  }
}
