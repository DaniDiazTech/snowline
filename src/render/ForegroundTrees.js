/** Soft spruce silhouettes in a near parallax layer shared by both renderers. */
import { FeatureType } from '../contracts.js';
import { clamp, lerp, smoothstep } from '../math/utils.js';
import { hash01 } from './DayCycle.js';
import { colorDistance, mix, rgba } from './color.js';
import { makeCanvas } from './canvas.js';

const SPACING = 2600;
const PARALLAX = 1.87;
const MASK_WIDTH = 256;
const MASK_HEIGHT = 460;
const MASK_SCALE = 400;
const MASK_PAD = 20;
const FOREST_DENSITY = { forest: 0.64, slopes: 0.28, village: 0.22, ridge: 0.085 };
const PROFILES = [
  spruceProfile(6, 0.92, 14),
  spruceProfile(7, 0.82, 36),
  spruceProfile(5, 1.08, 57),
];

export class ForegroundTrees {
  constructor() {
    this.instances = [];
    this.masks = [];
    this.tints = [];
    this.ink = null;
  }

  layout(cam, { w, h }, course, rider, others, hazards, features, consumed) {
    const out = this.instances;
    out.length = 0;
    const scale = cam.scale * PARALLAX;
    const compact = clamp(Math.min(w, h) / 850, 0.36, 1);
    const height = h * lerp(0.67, 1.04, compact);
    const half = height * 0.31;
    const x0 = cam.x + (-half - cam.anchorX) / scale;
    const x1 = cam.x + (w + half - cam.anchorX) / scale;
    const near = rider.x + Math.max(280, Math.abs(rider.vx) * 1.15);
    const seed = course.seed | 0;

    for (let cell = Math.floor(x0 / SPACING); cell <= Math.ceil(x1 / SPACING); cell++) {
      const key = seed ^ Math.imul(cell, 0x45d9f3b);
      const root = (cell + hash01(key, 81) * 0.76 + 0.12) * SPACING;
      if (root < course.startX + 750 || root > course.finishX - 480) continue;
      const zone = course.zones?.find((z) => root >= z.x0 && root < z.x1);
      const density = FOREST_DENSITY[zone?.biome] ?? FOREST_DENSITY.slopes;
      if (hash01(key, 82) > density * lerp(0.71, 1, compact)) continue;
      const size = height * lerp(0.78, 1.08, hash01(key, 83));
      const x = cam.anchorX + (root - cam.x) * scale;
      const width = size * 0.29;
      if (x + width < 0 || x - width > w) continue;

      // Keep the tree in the periphery and out of the rider's immediate path.
      let gap = Math.min(x - width - Math.min(265, w * 0.55),
        Math.abs(x - cam.sx(rider.x)) - width - lerp(40, 99, compact));
      for (const other of others) gap = Math.min(gap, Math.abs(x - cam.sx(other.x)) - width - 27);
      for (let i = 0; hazards && i < hazards.n; i++) {
        gap = Math.min(gap, Math.max(hazards.l[i] - (x + width), (x - width) - hazards.r[i]) - 27);
      }
      for (const f of features) {
        if (f.type !== FeatureType.PICKUP || f.x < rider.x - 45 || f.x > near || consumed.has(f.id)) continue;
        gap = Math.min(gap, Math.abs(x - cam.sx(f.x)) - width - 12);
      }
      const alpha = lerp(0.39, 0.65, compact) * smoothstep(0, lerp(33, 121, compact), gap);
      if (alpha < 0.012) continue;
      const y = h - size * lerp(0.70, 0.86, hash01(key, 84));
      out.push({ x, y, size, alpha, variant: Math.floor(hash01(key, 85) * PROFILES.length) });
    }
    return out;
  }

  queue(batch, P, trees) {
    batch.screen();
    const ink = treeInk(P);
    for (const tree of trees) {
      const profile = PROFILES[tree.variant];
      for (let i = 1; i < profile.length; i++) {
        const a = profile[i - 1];
        const b = profile[i];
        const y0 = tree.y + tree.size * a.y;
        const y1 = tree.y + tree.size * b.y;
        const l0 = tree.x + tree.size * a.left;
        const l1 = tree.x + tree.size * b.left;
        const r0 = tree.x + tree.size * a.right;
        const r1 = tree.x + tree.size * b.right;
        const soft0 = tree.size * a.feather;
        const soft1 = tree.size * b.feather;
        const a0 = tree.alpha * a.opacity;
        const a1 = tree.alpha * b.opacity;
        strip(batch, ink, y0, y1, l0 - soft0, l0, l1 - soft1, l1, 0, a0, 0, a1);
        strip(batch, ink, y0, y1, l0, r0, l1, r1, a0, a0, a1, a1);
        strip(batch, ink, y0, y1, r0, r0 + soft0, r1, r1 + soft1, a0, 0, a1, 0);
      }
    }
  }

  draw(ctx, P, trees) {
    if (!trees?.length) return;
    const ink = treeInk(P);
    if (!this.ink || colorDistance(this.ink, ink) > 4) {
      this.ink = ink;
      this.tints.length = 0;
    }
    for (const { x, y, size, alpha, variant } of trees) {
      const mask = this.masks[variant] ?? (this.masks[variant] = makeMask(PROFILES[variant]));
      const image = this.tints[variant] ?? (this.tints[variant] = tintMask(mask, this.ink));
      const s = size / MASK_SCALE;
      ctx.globalAlpha = alpha;
      ctx.drawImage(image, x - s * MASK_WIDTH / 2, y - s * MASK_PAD, s * MASK_WIDTH, s * MASK_HEIGHT);
    }
    ctx.globalAlpha = 1;
  }
}

function treeInk(P) {
  return mix(mix(P.sil, P.deep, 0.35), P.haze, 0.12);
}

function spruceProfile(tiers, breadth, seed) {
  const side = (salt) => {
    const edge = [[0, 0.003]];
    for (let i = 1; i <= tiers; i++) {
      const t = i / tiers;
      const y = 0.08 + 0.78 * t + (hash01(seed, salt + i) - 0.5) * 0.046;
      const width = breadth * (0.027 + 0.175 * t) * lerp(0.81, 1.13, hash01(seed, salt + 2 * tiers + i));
      edge.push([y - 0.034, width * 0.56], [y, width], [y + 0.022, width * 0.49]);
    }
    edge.push([0.96, 0.024], [1.10, 0.032]);
    return edge;
  };
  const left = side(5);
  const right = side(31);
  const ys = [...new Set([...left, ...right].map(([y]) => y))].sort((a, b) => a - b);
  return ys.map((y) => {
    const sway = 0.022 * Math.sin(y * 2.8 + seed) * y;
    return {
      y, left: sway - edgeAt(left, y), right: sway + edgeAt(right, y),
      opacity: smoothstep(0, 0.12, y), feather: lerp(0.019, 0.031, y),
    };
  });
}

function edgeAt(edge, y) {
  for (let i = 1; i < edge.length; i++) {
    const [b, wb] = edge[i];
    if (y > b) continue;
    const [a, wa] = edge[i - 1];
    return lerp(wa, wb, (y - a) / (b - a));
  }
  return edge.at(-1)[1];
}

function makeMask(profile) {
  const mask = makeCanvas(MASK_WIDTH, MASK_HEIGHT);
  const ctx = mask.getContext('2d');
  ctx.shadowColor = '#fff';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 5000;
  ctx.fillStyle = '#fff';
  const x = MASK_WIDTH / 2 - 5000;
  ctx.beginPath();
  ctx.moveTo(x, MASK_PAD);
  for (const p of profile) ctx.lineTo(x + p.left * MASK_SCALE, MASK_PAD + p.y * MASK_SCALE);
  for (let i = profile.length - 1; i >= 0; i--) {
    const p = profile[i];
    ctx.lineTo(x + p.right * MASK_SCALE, MASK_PAD + p.y * MASK_SCALE);
  }
  ctx.closePath();
  ctx.fill();
  return mask;
}

function tintMask(mask, color) {
  const image = makeCanvas(mask.width, mask.height);
  const ctx = image.getContext('2d');
  ctx.drawImage(mask, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = rgba(color);
  ctx.fillRect(0, 0, mask.width, mask.height);
  return image;
}

function strip(batch, ink, y0, y1, l0, r0, l1, r1, a0, b0, a1, b1) {
  batch.vertex(l0, y0, ink, a0);
  batch.vertex(r0, y0, ink, b0);
  batch.vertex(l1, y1, ink, a1);
  batch.vertex(l1, y1, ink, a1);
  batch.vertex(r0, y0, ink, b0);
  batch.vertex(r1, y1, ink, b1);
}
