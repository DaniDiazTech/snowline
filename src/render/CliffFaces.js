/** Vertical sections of broken slate, measured down and inward from a chasm lip. */
import { hash01 } from './DayCycle.js';
import { lerp } from '../math/utils.js';

const DEPTHS = [15, 44, 89, 151, 238, 359, 515];
const PROFILE = [0.38, 0.66, 0.59, 0.93, 0.81, 1, 0.9];
const POSITION = [0.1, 0.23, 0.31, 0.43, 0.5, 0.62, 0.71];
export const CLIFF_FACE_SECTIONS = DEPTHS.length + 1;

export function visitCliffFaces(span, bottom, seed, visit) {
  const mass = (0.95 + 0.10 * hash01(seed, 7)) * (span < 120 ? 0.43 : span > 200 ? 0.31 : 0.35);
  const ridge = lerp(0.44, 0.72, hash01(seed, 51));
  let depth = 0;
  let edge = 0;
  let crease = 0;
  for (let i = 0; i <= DEPTHS.length; i++) {
    const last = i === DEPTHS.length;
    const nextDepth = last ? Math.max(depth + 1, bottom) : DEPTHS[i] * lerp(0.86, 1.14, hash01(seed, i + 9));
    const nextEdge = last ? edge : span * mass * (PROFILE[i] + (hash01(seed, i + 26) - 0.5) * 0.19);
    const nextCrease = last ? crease : nextEdge * lerp(ridge - 0.12, ridge + 0.12, hash01(seed, i + 38));
    const turn = last ? 0.5 : lerp(POSITION[i], hash01(seed, i + 67), 0.64);
    visit(depth, edge, crease, nextDepth, nextEdge, nextCrease, turn);
    if (nextDepth >= bottom) break;
    depth = nextDepth;
    edge = nextEdge;
    crease = nextCrease;
  }
}
