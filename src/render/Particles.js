/**
 * Pooled particles in world space (struct-of-arrays, no per-frame allocation).
 *
 * Kinds
 *   PUFF     snow spray / powder (soft disc that grows and fades)
 *   LANDING  low powder and crystals drawn behind the rider at touchdown
 *   CARVE    low powder rolling off the loaded tail of a board
 *   SPARKLE  four-point star (boost, pickups)
 *   SHARD    rock fragment (spinning triangle with gravity)
 *   SPARK    grind spark (short bright streak along its velocity)
 *   RING     expanding ring (pickup pop, landing)
 *   EMBER    campfire ember (rises, flickers)
 *   FEATHER  hover shimmer (small drifting leaf)
 * Uses its own seeded RNG so a harness run is reproducible.
 */
import { createRandom } from '../math/random.js';
import { tracePolygon } from './canvas.js';

export const PK = Object.freeze({ PUFF: 0, SPARKLE: 1, SHARD: 2, SPARK: 3, RING: 4, EMBER: 5, FEATHER: 6, CONFETTI: 7, HAT: 8, WOOD: 9, SNOW_CHUNK: 10, LANDING: 11, COAL: 12, CARVE: 13 });
const MAX = 1400;
const TAU = Math.PI * 2;
const CHUNK = {
  [PK.SHARD]: [[1, 0, -0.08, 0.72, -0.66, -0.32], [1, 0, -0.13, -0.04, -0.66, -0.32]],
  [PK.WOOD]: [[-1.68, -0.22, -0.6, -0.49, 1.66, -0.04, 0.86, 0.33, -0.72, 0.36],
    [-1.68, -0.22, -0.6, -0.49, 1.66, -0.04, 0.67, 0.11]],
  [PK.SNOW_CHUNK]: [[-0.94, 0.08, -0.56, -0.73, 0.28, -0.81, 0.92, -0.25, 0.71, 0.56, -0.24, 0.79],
    [-0.94, 0.08, -0.56, -0.73, 0.28, -0.81, 0.53, -0.2, -0.26, 0.31]],
  [PK.COAL]: [[-1.51, -0.16, -0.63, -0.53, 0.97, -0.42, 1.31, 0.14, 0.55, 0.48, -0.9, 0.38],
    [-1.27, 0.04, -0.65, -0.22, 0.9, -0.2, 0.64, 0.12, -0.29, 0.27]],
};
const HAT_HULL = [-1, 0.65, -0.62, -0.75, 0.62, -0.75, 1, 0.65];
const isGroundPowder = (kind) => kind === PK.LANDING || kind === PK.CARVE;

function contactDepth(points, angle, grade, size) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  let deepest = 0;
  for (let i = 0; i < points.length; i += 2) {
    deepest = Math.max(deepest, points[i] * (s - c * grade) + points[i + 1] * (c + s * grade));
  }
  return deepest * size;
}

function drawChunk(poly, kind, colors, colorIndex, life) {
  const [body, facet] = CHUNK[kind];
  const alpha = Math.min(1, life * 3);
  poly(colors[colorIndex], alpha, body);
  if (kind === PK.COAL) poly(colors[3], alpha * life * life * 0.74, facet);
  else poly(colors[0], alpha * (kind === PK.SNOW_CHUNK ? 0.83 : 0.41), facet);
}

export class Particles {
  constructor() {
    this.x = new Float32Array(MAX);
    this.y = new Float32Array(MAX);
    this.vx = new Float32Array(MAX);
    this.vy = new Float32Array(MAX);
    this.life = new Float32Array(MAX);
    this.max = new Float32Array(MAX);
    this.size = new Float32Array(MAX);
    this.rot = new Float32Array(MAX);
    this.vrot = new Float32Array(MAX);
    this.grav = new Float32Array(MAX);
    this.drag = new Float32Array(MAX);
    this.kind = new Uint8Array(MAX);
    this.settled = new Uint8Array(MAX);
    this.col = new Uint8Array(MAX); // 0 snow, 1 shade, 2 rock, 3 warm, 4 white, 5 gold, 6 player
    this.alive = 0; // number of live particles (packed at the front)
    this.groundPowderCount = 0;
    /** fraction of the pool usable (quality governor) */
    this.budget = 1;
    this.rng = createRandom(12345);
  }

  reset() {
    this.alive = 0;
    this.groundPowderCount = 0;
  }

  rand(a, b) {
    return a + (b - a) * this.rng.next();
  }

  spawn(kind, x, y, vx, vy, life, size, col = 0, grav = 0, drag = 1.5, tilt) {
    if (this.alive >= MAX * this.budget || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(vx) || !Number.isFinite(vy)) return;
    const i = this.alive++;
    this.kind[i] = kind;
    if (isGroundPowder(kind)) this.groundPowderCount++;
    this.settled[i] = 0;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.life[i] = life;
    this.max[i] = life;
    this.size[i] = size;
    this.rot[i] = tilt ?? this.rng.next() * TAU;
    this.vrot[i] = tilt == null ? this.rand(-8, 8) : 0;
    this.grav[i] = grav;
    this.drag[i] = drag;
    this.col[i] = col;
  }

  /** dt in seconds. Dead particles are swapped with the last live one. */
  update(dt, course = null) {
    for (let i = 0; i < this.alive; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        if (isGroundPowder(this.kind[i])) this.groundPowderCount--;
        this.copy(--this.alive, i);
        i--;
        continue;
      }
      if (this.settled[i]) continue;
      const d = Math.exp(-this.drag[i] * dt);
      this.vx[i] *= d;
      this.vy[i] = this.vy[i] * d + this.grav[i] * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.rot[i] += this.vrot[i] * dt;
      const kind = this.kind[i];
      if (course && (CHUNK[kind] || kind === PK.HAT)) this.contact(i, kind, course, dt);
      if (course && isGroundPowder(kind)) {
        const floor = course.heightAt(this.x[i]) - 0.55;
        if (this.y[i] > floor) {
          this.y[i] = floor;
          this.life[i] = Math.min(this.life[i], 0.12);
          this.vy[i] = Math.min(0, this.vy[i]);
        }
      }
    }
  }

  /** Heavy debris rebounds against the slope normal, then fades at rest. */
  contact(i, kind, course, dt) {
    const x = this.x[i];
    const floor = course.heightAt(x);
    const size = this.size[i];
    if (this.y[i] + size * 3 < floor) return;

    const grade = course.slopeAt(x);
    const crown = kind === PK.HAT ? 0.6 : 1;
    const hull = CHUNK[kind]?.[0] ?? HAT_HULL;
    const bottom = this.y[i] + contactDepth(hull, this.rot[i] * crown, grade, size);
    if (bottom < floor) return;
    const vx = this.vx[i];
    const vy = this.vy[i];
    if (bottom - floor > 20 + (Math.abs(vx) + Math.abs(vy)) * dt) {
      this.life[i] = 0;
      return;
    }
    const angle = Math.atan(grade);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const normal = vy * c - vx * s;
    if (normal < 72) {
      this.rot[i] = angle / crown;
      this.y[i] = floor - contactDepth(hull, angle, grade, size) - 0.25;
      this.life[i] = Math.min(this.life[i], 0.42);
      this.settled[i] = 1;
      return;
    }
    const tangent = (vx * c + vy * s) * 0.60;
    const bounce = normal * 0.31;
    this.y[i] -= bottom - floor + 0.25;
    this.vx[i] = tangent * c + bounce * s;
    this.vy[i] = tangent * s - bounce * c;
    this.vrot[i] *= 0.63;
  }

  copy(from, to) {
    this.x[to] = this.x[from];
    this.y[to] = this.y[from];
    this.vx[to] = this.vx[from];
    this.vy[to] = this.vy[from];
    this.life[to] = this.life[from];
    this.max[to] = this.max[from];
    this.size[to] = this.size[from];
    this.rot[to] = this.rot[from];
    this.vrot[to] = this.vrot[from];
    this.grav[to] = this.grav[from];
    this.drag[to] = this.drag[from];
    this.kind[to] = this.kind[from];
    this.settled[to] = this.settled[from];
    this.col[to] = this.col[from];
  }

  queuePowder(batch, colors) {
    batch.space(0, 0);
    for (let i = 0; i < this.alive; i++) {
      if (this.kind[i] !== PK.PUFF) continue;
      const x = this.x[i];
      const y = this.y[i];
      const u = this.life[i] / this.max[i];
      const r = this.size[i] * (1.85 - u * 0.85);
      const stretch = Math.min(1.6, 1 + Math.abs(this.vx[i]) / 860);
      if (!batch.visible(x, y, r * stretch)) continue;
      const alpha = Math.min(0.59, u * 0.91);
      const color = colors[this.col[i]];
      batch.oval(x, y, r * stretch, r * 0.82, color, alpha, 0);
      if (u > 0.65 && this.vrot[i] > 4) {
        const fleck = r * 0.38;
        batch.poly(color, alpha * 0.7, x - fleck, y, x + fleck * 0.6, y - fleck,
                   x + fleck, y + fleck * 0.45, x - fleck * 0.3, y + fleck * 0.58);
      }
    }
  }

  drawGroundPowder(ctx, batch, colors) {
    if (!this.groundPowderCount) return;
    for (let i = 0; i < this.alive; i++) {
      const kind = this.kind[i];
      if (!isGroundPowder(kind)) continue;
      const carve = kind === PK.CARVE;
      const x = this.x[i];
      const y = this.y[i];
      const u = this.life[i] / this.max[i];
      const radius = this.size[i] * (1.48 - u * 0.48);
      const rx = radius * (carve ? 2.14 : 1.94);
      const ry = radius * (carve ? 0.79 : 0.73);
      const alpha = carve ? Math.min(0.64, u * 0.78) : Math.min(0.70, u * 0.91);
      const angle = this.rot[i];
      const color = colors[this.col[i]];
      if (batch) {
        if (!batch.visible(x, y, rx)) continue;
        batch.space(x, y, Math.cos(angle), Math.sin(angle));
        batch.oval(0, 0, rx, ry, color, alpha, 0);
      } else {
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha * 0.23;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = alpha * 0.42;
        ctx.beginPath();
        ctx.ellipse(x, y, rx * 0.62, ry * 0.62, angle, 0, TAU);
        ctx.fill();
      }
    }
    if (!batch) ctx.globalAlpha = 1;
  }

  queueEffects(batch, colors) {
    for (let i = 0; i < this.alive; i++) {
      const kind = this.kind[i];
      if (kind === PK.PUFF || isGroundPowder(kind)) continue;
      const x = this.x[i];
      const y = this.y[i];
      const s = this.size[i];
      const u = this.life[i] / this.max[i];
      if (!batch.visible(x, y, s * 2 + 14)) continue;
      const color = colors[this.col[i]];
      const spin = this.rot[i];
      batch.space(x, y);
      switch (kind) {
        case PK.SPARKLE: {
          const r = s * (0.65 + 0.35 * Math.sin(u * 9));
          const a = Math.sin(u * Math.PI);
          batch.oval(0, 0, r * 1.26, r * 1.26, color, a * 0.24, 0);
          batch.poly(color, a, -r, 0, 0, -r * 0.24, r, 0, 0, r * 0.24);
          batch.poly(color, a, 0, -r, r * 0.24, 0, 0, r, -r * 0.24, 0);
          break;
        }
        case PK.SHARD:
        case PK.WOOD:
        case PK.COAL:
        case PK.SNOW_CHUNK: {
          batch.space(x, y, Math.cos(spin), Math.sin(spin), s);
          drawChunk((c, alpha, pts) => batch.poly(c, alpha, ...pts), kind, colors, this.col[i], u);
          break;
        }
        case PK.SPARK: {
          batch.space(0, 0);
          const a = Math.min(1, u * 2);
          batch.line(x, y, x - this.vx[i] * 0.033, y - this.vy[i] * 0.033, s, color, a);
          batch.oval(x, y, s * 1.15, s * 1.15, colors[4], a * 0.88, 0);
          break;
        }
        case PK.EMBER: {
          const a = u * (0.63 + 0.37 * Math.sin(spin * 3));
          batch.oval(0, 0, s * 1.8, s * 1.8, color, a * 0.35, 0);
          batch.poly(color, a, -s / 2, 0, 0, -s / 2, s / 2, 0, 0, s / 2);
          break;
        }
        case PK.RING:
          batch.arc(0, 0, s * (1 - u) + 4, 2 * u + 0.5, 0, TAU, color, u * 0.85);
          break;
        case PK.CONFETTI: {
          const w = Math.abs(Math.cos(spin * 2.3)) * s;
          batch.space(x, y, Math.cos(spin), Math.sin(spin));
          batch.rect(-w / 2, -s * 0.3, w, s * 0.6, color, Math.min(1, u * 3));
          break;
        }
        case PK.HAT: {
          const a = Math.min(1, u * 4);
          batch.space(x, y, Math.cos(spin * 0.6), Math.sin(spin * 0.6));
          batch.rect(-s, s * 0.35, s * 2, s * 0.3, color, a);
          batch.rect(-s * 0.62, -s * 0.75, s * 1.24, s * 1.12, color, a);
          break;
        }
        case PK.FEATHER: {
          const a = Math.sin(u * Math.PI) * 0.9;
          batch.space(x, y, Math.cos(spin * 0.3), Math.sin(spin * 0.3));
          batch.poly(color, a, -s, 0, -s * 0.32, -s * 0.34, s * 0.37, -s * 0.32,
            s, 0, s * 0.21, s * 0.23, -s * 0.58, s * 0.18);
          break;
        }
      }
    }
  }

  /** colors[] contains the CSS strings indexed by each particle's palette slot. */
  draw(ctx, colors) {
    const n = this.alive;
    // pass 1: puffs (most numerous) — grouped per colour index to limit state changes
    for (let c = 0; c < colors.length; c++) {
      ctx.fillStyle = colors[c];
      for (let i = 0; i < n; i++) {
        if (this.kind[i] !== PK.PUFF || this.col[i] !== c) continue;
        const u = this.life[i] / this.max[i];
        ctx.globalAlpha = Math.min(1, u * 1.6) * 0.7;
        const r = this.size[i] * (1.6 - u * 0.6);
        ctx.beginPath();
        ctx.arc(this.x[i], this.y[i], r, 0, TAU);
        ctx.fill();
      }
    }
    for (let i = 0; i < n; i++) {
      const k = this.kind[i];
      if (k === PK.PUFF || isGroundPowder(k)) continue;
      const u = this.life[i] / this.max[i];
      const x = this.x[i];
      const y = this.y[i];
      const s = this.size[i];
      ctx.fillStyle = colors[this.col[i]];
      if (k === PK.SPARKLE) {
        ctx.globalAlpha = Math.sin(u * Math.PI);
        const r = s * (0.6 + 0.4 * Math.sin(u * 9));
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.quadraticCurveTo(x, y, x, y + r);
        ctx.quadraticCurveTo(x, y, x - r, y);
        ctx.quadraticCurveTo(x, y, x, y - r);
        ctx.fill();
      } else if (CHUNK[k]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.rot[i]);
        ctx.scale(s, s);
        drawChunk((c, alpha, points) => {
          ctx.fillStyle = c;
          ctx.globalAlpha = alpha;
          tracePolygon(ctx, points);
          ctx.fill();
        }, k, colors, this.col[i], u);
        ctx.restore();
      } else if (k === PK.SPARK || k === PK.EMBER) {
        ctx.globalAlpha = k === PK.EMBER ? u * (0.6 + 0.4 * Math.sin(this.rot[i] * 3)) : Math.min(1, u * 2);
        if (k === PK.SPARK) {
          ctx.strokeStyle = colors[this.col[i]];
          ctx.lineWidth = s;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - this.vx[i] * 0.03, y - this.vy[i] * 0.03);
          ctx.stroke();
        } else {
          ctx.fillRect(x - s / 2, y - s / 2, s, s);
        }
      } else if (k === PK.RING) {
        ctx.globalAlpha = u * 0.9;
        ctx.strokeStyle = colors[this.col[i]];
        ctx.lineWidth = 2 * u + 0.5;
        ctx.beginPath();
        ctx.arc(x, y, s * (1 - u) + 4, 0, TAU);
        ctx.stroke();
      } else if (k === PK.CONFETTI) {
        ctx.globalAlpha = Math.min(1, u * 3);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.rot[i]);
        ctx.scale(Math.cos(this.rot[i] * 2.3), 1); // flutter: the paper flips
        ctx.fillRect(-s / 2, -s * 0.3, s, s * 0.6);
        ctx.restore();
      } else if (k === PK.HAT) {
        // the snowman's top hat, tumbling away
        ctx.globalAlpha = Math.min(1, u * 4);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.rot[i] * 0.6);
        ctx.fillRect(-s, s * 0.35, s * 2, s * 0.3);
        ctx.fillRect(-s * 0.62, -s * 0.75, s * 1.24, s * 1.12);
        ctx.restore();
      } else if (k === PK.FEATHER) {
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(this.rot[i] * 0.3);
        ctx.beginPath();
        ctx.ellipse(0, 0, s, s * 0.32, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }
}

