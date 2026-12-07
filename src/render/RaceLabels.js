import { clamp, smoothstep } from '../math/utils.js';

const FONT = '650 11px system-ui, -apple-system, "Segoe UI", sans-serif';
const PLATE = 'rgba(22, 25, 40, 0.84)';
const SNOW = '#fff5e7';
const HUD_MARGIN = 5;

export class RaceLabels {
  constructor() {
    this.previous = new Set();
    this.placed = [];
    this.localMark = null;
    this.metrics = new Map();
    this.edges = [null, null];
  }

  reset() {
    this.previous.clear();
    this.metrics.clear();
    this.placed.length = 0;
    this.localMark = null;
    this.edges.fill(null);
  }

  draw(ctx, subject, others, poses, cam, hazards, { namesVisible = true, markers, bounds = [], dt = 0 } = {}) {
    const { width, height } = cam;
    const compact = width <= 600;
    const top = compact ? 112 : 68;
    const maxNames = compact ? 4 : width < 1000 ? 5 : 6;
    const self = project(subject, poses, cam);
    const rivals = [];
    const candidates = [null, null];
    for (const v of others) {
      if (v.id === subject.id) continue;
      const p = project(v, poses, cam);
      const left = p.body.x - p.body.w / 2;
      const right = p.body.x + p.body.w / 2;
      if (right < -6 || left > width + 6) {
        const index = right < 0 ? 0 : 1;
        const distance = index === 0 ? -right : left - width;
        const priority = distance - (this.edges[index]?.id === v.id ? 14 : 0);
        if (!candidates[index] || priority < candidates[index].priority) {
          candidates[index] = { ...p, priority };
        }
        continue;
      }
      if (p.y < -24 || p.y > height + 36) continue;
      p.distance = Math.hypot(p.x - self.x, p.y - self.y);
      p.priority = p.distance - (this.previous.has(v.id) ? 14 : 0);
      rivals.push(p);
    }
    rivals.sort((a, b) => a.priority - b.priority || a.v.id.localeCompare(b.v.id));
    this.placed.length = 0;
    const markRange = this.localMark ? 136 : 116;
    this.localMark = null;
    ctx.font = FONT;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

    if (self.x > 12 && self.x < width - 12 && self.y > top + 16 && self.y < height - 10 &&
        rivals.some((p) => p.distance < markRange)) {
      const mark = { x: self.x, y: self.y - 14, w: 18, h: 12 };
      if (!overHud(mark, bounds)) {
        this.localMark = mark;
        drawPlayerMark(ctx, mark);
      }
    }

    this.previous.clear();
    if (!namesVisible) {
      this.edges.fill(null);
      return;
    }
    for (const p of rivals) {
      if (this.placed.length >= maxNames) break;
      if (p.distance < 47 || !p.v.name) continue;
      let m = this.metrics.get(p.v.id);
      if (m?.name !== p.v.name) {
        m = { name: p.v.name, width: Math.ceil(ctx.measureText(p.v.name).width) + 25 };
        this.metrics.set(p.v.id, m);
      }
      if (m.width + 12 > width) continue;
      const x = clamp(p.x, m.width / 2 + 6, width - m.width / 2 - 6);
      for (let row = 0; row < 2; row++) {
        const y = p.y - 19 - row * 20;
        const box = { x, y, w: m.width, h: 18 };
        if (y - 9 < top || y + 9 > height - 15 || overHazard(box, hazards) || overHud(box, bounds)) continue;
        if (overlap(box, self.body) || rivals.some((r) => r !== p && overlap(box, r.body)) ||
            this.placed.some((tag) => overlap(box, tag) || overlap(box, tag.stem))) continue;
        if (this.localMark && overlap(box, this.localMark)) continue;
        const root = clamp(p.x, x - m.width / 2 + 7, x + m.width / 2 - 7);
        const stem = { x: (root + p.x) / 2, y: (y + 9 + p.y - 7) / 2, w: Math.abs(root - p.x), h: p.y - y - 16 };
        if (overHazard(stem, hazards) || overHud(stem, bounds) || this.placed.some((tag) => overlap(stem, tag))) continue;
        this.placed.push({ ...box, id: p.v.id, stem });
        this.previous.add(p.v.id);
        drawName(ctx, p, m.name, box, root, smoothstep(37, 72, p.distance));
        break;
      }
    }
    this.placeEdges(ctx, candidates, self, rivals, { width, height, top, hazards, bounds, markers, dt });
  }

  placeEdges(ctx, candidates, self, rivals, { width, height, top, hazards, bounds, markers, dt }) {
    const occupied = [self.body, ...rivals.map((r) => r.body)];
    if (this.localMark) occupied.push(this.localMark);
    for (const tag of this.placed) occupied.push(tag, tag.stem);
    for (let i = 0; i < this.edges.length; i++) {
      const candidate = candidates[i];
      const previous = this.edges[i];
      this.edges[i] = null;
      if (!candidate?.v.name) continue;
      const { v } = candidate;
      const side = i === 0 ? -1 : 1;
      const gap = markers?.find((m) => m.id === v.id && Number.isFinite(m.gapS))?.gapS;
      const suffix = gap === undefined ? '' : `  ${gap >= 0 ? '+' : '−'}${Math.abs(gap).toFixed(1)}s`;
      const label = fitText(ctx, v.name, suffix, width * 0.46 - 31);
      if (!label) continue;
      const w = Math.ceil(ctx.measureText(label).width) + 31;
      const x = side < 0 ? 8 + w / 2 : width - 8 - w / 2;
      const minY = top + 12;
      const maxY = Math.min(height * 0.72, height - (side < 0 ? 96 : 30));
      if (minY > maxY) continue;
      const anchor = clamp(candidate.y - 24, minY, maxY);
      const sameRider = previous?.id === v.id;
      const last = sameRider && Math.abs(previous.y - anchor) <= 32 ? previous.y : anchor;
      const h = 21;
      const stops = [anchor, last, anchor - 26, anchor + 26, anchor - 52, anchor + 52, minY, maxY];
      for (const rect of bounds) {
        if (!acrossHud(x, w, rect)) continue;
        stops.push(rect.top - h / 2 - HUD_MARGIN, rect.bottom + h / 2 + HUD_MARGIN);
      }
      for (const box of occupied) {
        if (Math.abs(x - box.x) >= (w + box.w) / 2 + 3) continue;
        const clearance = (h + box.h) / 2 + 2.5;
        stops.push(box.y - clearance, box.y + clearance);
      }
      stops.sort((a, b) => Math.abs(a - anchor) - Math.abs(b - anchor));
      for (const y of stops) {
        const box = { x, y, w, h };
        if (y < minY || y > maxY || overHazard(box, hazards) || overHud(box, bounds) ||
            occupied.some((other) => overlap(box, other))) continue;
        const from = sameRider ? previous.alpha : 0;
        const alpha = from + (1 - from) * (1 - Math.exp(-dt * 12));
        this.edges[i] = { ...box, id: v.id, alpha };
        drawEdge(ctx, label, v.color, box, side, alpha);
        break;
      }
    }
  }
}

function project(v, poses, cam) {
  const pose = poses.get(v.id);
  const x = cam.sx(pose?.headX ?? v.x);
  const y = cam.sy(pose?.headY ?? v.y - 32);
  const boardX = cam.sx(pose?.boardX ?? v.x);
  const boardY = cam.sy(pose?.boardY ?? v.y);
  return {
    v, x, y,
    body: {
      x: (x + boardX) / 2, y: (y + boardY) / 2,
      w: Math.abs(x - boardX) + 24, h: Math.abs(y - boardY) + 14,
    },
  };
}

function overlap(a, b) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 3 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + 2;
}

function acrossHud(x, w, rect) {
  return x + w / 2 > rect.left - HUD_MARGIN && x - w / 2 < rect.right + HUD_MARGIN;
}

function overHud({ x, y, w, h }, bounds) {
  return bounds.some((rect) => acrossHud(x, w, rect) &&
    y + h / 2 > rect.top - HUD_MARGIN && y - h / 2 < rect.bottom + HUD_MARGIN);
}

function overHazard(box, hazards) {
  const left = box.x - box.w / 2 - 5;
  const right = box.x + box.w / 2 + 5;
  const top = box.y - box.h / 2;
  const bottom = box.y + box.h / 2;
  for (let i = 0; hazards && i < hazards.n; i++) {
    if (left < hazards.r[i] && right > hazards.l[i] && top < hazards.bottom[i] && bottom > hazards.top[i]) return true;
  }
  return false;
}

function drawPlayerMark(ctx, { x, y }) {
  ctx.save();
  ctx.strokeStyle = PLATE;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.fillStyle = SNOW;
  ctx.beginPath();
  ctx.moveTo(x - 5.5, y - 3.5);
  ctx.lineTo(x + 5.5, y - 3.5);
  ctx.lineTo(x, y + 3.5);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

function drawName(ctx, p, name, box, root, alpha) {
  const { x, y, w, h } = box;
  const left = Math.round(x - w / 2);
  const mid = Math.round(y);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(22, 25, 40, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(root, mid + h / 2);
  ctx.lineTo(p.x, p.y - 7);
  ctx.stroke();
  ctx.fillStyle = PLATE;
  ctx.beginPath();
  ctx.roundRect(left, mid - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = p.v.color;
  ctx.beginPath();
  ctx.arc(left + 9, mid, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = SNOW;
  ctx.fillText(name, left + 16, mid);
  ctx.restore();
}

function fitText(ctx, name, suffix, maxWidth) {
  if (ctx.measureText(name + suffix).width <= maxWidth) return name + suffix;
  const chars = Array.from(name);
  while (chars.length > 1) {
    chars.pop();
    const label = chars.join('') + '…' + suffix;
    if (ctx.measureText(label).width <= maxWidth) return label;
  }
  return '';
}

function drawEdge(ctx, label, color, { x, y, w, h }, side, alpha) {
  const left = x - w / 2;
  const arrow = x + side * (w / 2 - 9);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = PLATE;
  ctx.beginPath();
  ctx.roundRect(left, y - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(arrow - side * 4, y - 4);
  ctx.lineTo(arrow, y);
  ctx.lineTo(arrow - side * 4, y + 4);
  ctx.stroke();
  ctx.fillStyle = SNOW;
  ctx.fillText(label, left + (side < 0 ? 20 : 10), y);
  ctx.restore();
}
