/** The finish cloth, posts, and celebration share the timing line's anchor. */
import { clamp, lerp, smoothstep } from '../math/utils.js';
import { mix, rgba } from './color.js';

const HALF_SPAN = 94;
export const FINISH_POST_OFFSETS = [-HALF_SPAN, HALF_SPAN];
export const FINISH_LAMP_OFFSET = HALF_SPAN - 14;
const CHECKS = 8;
const LIGHT = [255, 203, 123];
const LINE_HALF_WIDTH = 14;
const LINE_ROWS = [0.62, 0.54, 0.42, 0.27];

export function finishArchProfile(course) {
  const x = course.finishX;
  const y = course.heightAt(x);
  const leftGround = course.heightAt(x - HALF_SPAN) - y;
  const rightGround = course.heightAt(x + HALF_SPAN) - y;
  const tilt = clamp(rightGround - leftGround, -28, 28);
  const leftTop = Math.min(leftGround, rightGround - tilt) - 156;
  const rightTop = leftTop + tilt;
  return { x, y, leftGround, rightGround, leftTop, rightTop };
}

export function finishBeacon(course, camera, { w, h, camX, vshift }) {
  const distance = course.finishX - camX;
  const approach = 1 - Math.exp(-Math.max(0, distance) / 16000);
  const range = course.length * 0.65;
  const opacity = smoothstep(-1500, 0, distance)
    * (1 - smoothstep(range - 2500, range, distance))
    * (0.36 + 0.64 * smoothstep(480, 1500, distance));
  return {
    x: camera.anchorX + w * (0.31 + 0.29 * approach),
    y: h * 0.72 + vshift * 0.25,
    height: h * (0.15 + 0.09 * (1 - approach)),
    opacity,
  };
}

/** The two checker columns meet exactly at the official timing coordinate. */
export function drawFinishLine(ctx, batch, terrain, camera, P, finishX) {
  const center = camera.sx(finishX);
  const half = LINE_HALF_WIDTH * camera.scale;
  if (center < -half || center > camera.width + half) return;

  const dark = mix(P.sil, [109, 56, 54], 0.24);
  const light = mix(P.snow, [255, 228, 186], 0.23);
  const rowHeight = 12 * camera.scale;
  batch?.screen();
  for (let column = 0; column < 2; column++) {
    const left = center + (column - 1) * half;
    const right = left + half;
    const edge = finishLineEdge(terrain, left, right);
    if (edge.length < 2) continue;
    for (let row = 0; row < LINE_ROWS.length; row++) {
      const isDark = (row + column) % 2 === 0;
      const color = isDark ? dark : light;
      const alpha = LINE_ROWS[row] * (isDark ? 0.84 : 0.67);
      const top = 0.6 + row * rowHeight;
      const bottom = 0.6 + (row + 1) * rowHeight;
      if (batch) {
        for (let i = 1; i < edge.length; i++) {
          const [ax, ay] = edge[i - 1];
          const [bx, by] = edge[i];
          batch.poly(color, alpha, ax, ay + top, bx, by + top, bx, by + bottom, ax, ay + bottom);
        }
      } else {
        ctx.beginPath();
        ctx.moveTo(edge[0][0], edge[0][1] + top);
        for (const [x, y] of edge) ctx.lineTo(x, y + top);
        for (let i = edge.length - 1; i >= 0; i--) ctx.lineTo(edge[i][0], edge[i][1] + bottom);
        ctx.closePath();
        ctx.fillStyle = rgba(color, alpha);
        ctx.fill();
      }
    }
  }
}

function finishLineEdge({ n, sx, sy, pit }, left, right) {
  const edge = [];
  for (let i = 1; i < n && sx[i - 1] < right; i++) {
    if (sx[i] <= left) continue;
    const j = i - 1;
    if (pit[j] || pit[i]) return [];
    const span = sx[i] - sx[j];
    if (!edge.length) {
      const x = Math.max(left, sx[j]);
      edge.push([x, lerp(sy[j], sy[i], (x - sx[j]) / span)]);
    }
    const x = Math.min(right, sx[i]);
    edge.push([x, lerp(sy[j], sy[i], (x - sx[j]) / span)]);
  }
  return edge;
}

export function drawFinishArch(poly, P, arch) {
  const { x, y, leftGround, rightGround, leftTop, rightTop } = arch;
  const timber = mix(P.sil, [119, 77, 62], 0.35 - P.night * 0.14);
  const grain = mix(timber, P.snow, 0.23);
  const slate = mix(P.sil, P.haze, 0.28);
  const dark = mix(P.sil, [98, 49, 51], 0.44 - P.night * 0.22);
  const light = mix(P.snow, [255, 228, 186], 0.28);
  const trim = mix(light, [225, 140, 78], 0.54);
  const flame = mix(light, LIGHT, 0.55 + 0.35 * P.lights);

  for (const [px, ground, top, side] of [
    [-HALF_SPAN, leftGround, leftTop, 1], [HALF_SPAN, rightGround, rightTop, -1],
  ]) {
    poly(timber, 1, px - 6, top - 13, px + 6, top - 13, px + 8, ground + 11, px - 8, ground + 11);
    poly(grain, 1, px - 5, top - 10, px - 2, top - 10, px - 3, ground - 15, px - 6, ground - 15);
    poly(slate, 1, px - 13, ground + 12, px - 10, ground - 18, px + 9, ground - 20, px + 13, ground + 12);
    poly(light, 1, px - 11, ground - 17, px - 5, ground - 23, px + 10, ground - 21, px + 11, ground - 17);
    poly(grain, 1, px - 10, top - 14, px, top - 21, px + 10, top - 14, px + 8, top - 10, px - 8, top - 10);
    poly(light, 1, px - 10, top - 14, px - 1, top - 22, px + 5, top - 18, px + 10, top - 14);

    const lx = -side * FINISH_LAMP_OFFSET;
    const ly = top + 62;
    poly(timber, 1, px, ly - 20, lx, ly - 20, lx, ly - 17, px, ly - 17);
    poly(timber, 1, lx - side * 2, ly - 17, lx, ly - 17, lx, ly - 8, lx - side * 2, ly - 8);
    poly(dark, 1, lx - 7, ly - 5, lx, ly - 11, lx + 7, ly - 5, lx + 5, ly + 9, lx - 5, ly + 9);
    poly(flame, 1, lx - 4, ly - 4, lx + 4, ly - 4, lx + 3, ly + 5, lx - 3, ly + 5);
    P.glow(x + lx, y + ly, 52, P.lights * 0.54, LIGHT);

    const lift = Math.sin(P.t * 4.6 + side) * (2 + P.wind * 4);
    poly(trim, 1, px, top - 25, px + 14, top - 24 + lift, px + 24, top - 21 + lift,
      px + 13, top - 17 + lift, px, top - 15);
    poly(timber, 1, px - 1, top - 29, px + 1.5, top - 29, px + 1.5, top - 19, px - 1, top - 19);
  }

  const outer = HALF_SPAN - 4;
  const sag = 9 + P.wind * 2 + Math.sin(P.t * 3.6) * 1.8;
  for (let i = 0; i < CHECKS; i++) {
    const u0 = i / CHECKS;
    const u1 = (i + 1) / CHECKS;
    const x0 = -outer + 2 * outer * u0;
    const x1 = -outer + 2 * outer * u1;
    const y0 = leftTop + (rightTop - leftTop) * u0 + Math.sin(u0 * Math.PI) * sag;
    const y1 = leftTop + (rightTop - leftTop) * u1 + Math.sin(u1 * Math.PI) * sag;
    poly(dark, 1, x0, y0, x1, y1, x1, y1 + 30, x0, y0 + 30);
    const check = i % 2 ? 15 : 4;
    poly(light, 1, x0, y0 + check, x1, y1 + check, x1, y1 + check + 11, x0, y0 + check + 11);
    poly(trim, 1, x0, y0, x1, y1, x1, y1 + 2, x0, y0 + 2);
    poly(trim, 1, x0, y0 + 28, x1, y1 + 28, x1, y1 + 30, x0, y0 + 30);
  }
}
