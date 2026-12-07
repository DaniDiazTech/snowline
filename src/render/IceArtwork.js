/** Ground ice follows the riding surface and stays inside the feature endpoints. */
import { smoothstep } from '../math/utils.js';
import { hash01 } from './DayCycle.js';
import { mix } from './color.js';

export function drawIceSurface(poly, f, P, course) {
  const { x0, x1 } = f;
  const run = x1 - x0;
  if (run <= 0) return;

  const phase = hash01(f.id, 81) * Math.PI * 2;
  const glass = mix(P.snow, [77, 166, 198], 0.71 - P.night * 0.17);
  const core = mix(glass, P.sil, 0.33 + P.night * 0.12);
  const frost = mix(P.snow, [194, 232, 238], 0.28);
  const thickness = (x) => {
    const u = (x - x0) / run;
    const taper = 0.20 + 0.80 * Math.min(smoothstep(0, 0.10, u), smoothstep(0, 0.107, 1 - u));
    return (17 + 3.8 * Math.sin(u * 15 + phase) + 2.6 * Math.sin(u * 37 - phase)) * taper;
  };

  let left = x0;
  let top = course.heightAt(left);
  let depth = thickness(left);
  const samples = Math.ceil(run / 11);
  for (let i = 1; i <= samples; i++) {
    const u = i / samples;
    const right = i === samples ? x1 : x0 + run * u;
    const edge = course.heightAt(right);
    const next = thickness(right);
    const glint = 0.10 + 0.17 * (0.5 + 0.5 * Math.sin(u * 20 + phase));
    const face = mix(glass, frost, glint);

    poly(core, 1, left, top + depth * 0.55, right, edge + next * 0.55, right, edge + next * 0.86, left, top + depth * 0.86);
    poly(core, 0.47, left, top + depth * 0.86, right, edge + next * 0.86, right, edge + next, left, top + depth);
    poly(face, 1, left, top, right, edge, right, edge + next * 0.55, left, top + depth * 0.55);
    poly(frost, 0.88, left, top, right, edge, right, edge + next * 0.15, left, top + depth * 0.15);
    left = right;
    top = edge;
    depth = next;
  }

  // Thin seams inside the sheet cue glass without adding hazards to the riding edge.
  for (let i = 0, x = x0 + 30 + hash01(f.id, 90) * 28; x < x1 - 38; i++, x += 56 + hash01(f.id, 100 + i) * 62) {
    const width = 12 + hash01(f.id, 125 + i) * 15;
    const mid = x + width * 0.55;
    const end = x + width;
    const y0 = course.heightAt(x) + thickness(x) * 0.31;
    const y1 = course.heightAt(mid) + thickness(mid) * 0.66;
    const y2 = course.heightAt(end) + thickness(end) * 0.54;
    poly(frost, 0.74, x, y0, mid, y1 - 0.8, mid, y1 + 0.8);
    poly(frost, 0.74, mid, y1 - 0.8, end, y2, mid, y1 + 0.8);
  }
}
