/** Locate the drawn cable or ridge under a board, without changing the race state. */
import { FeatureType, RiderMode } from '../contracts.js';
import { isGroundIce } from './FeatureRenderer.js';

export function grindContact(course, features, rider) {
  if (rider.mode !== RiderMode.GRIND) return null;
  const { x, y } = rider;
  let best = null;
  let distance = 18;
  for (const f of features) {
    if (f.type !== FeatureType.GRIND || x < f.x0 || x > f.x1 || isGroundIce(f, course)) continue;
    const height = course.grindY(f, x);
    const error = Math.abs(height - y);
    if (!(error < distance)) continue;
    const left = Math.max(f.x0, x - 2);
    const right = Math.min(f.x1, x + 2);
    const angle = Math.atan2(course.grindY(f, right) - course.grindY(f, left), right - left);
    best = { y: height, angle, kind: f.kind };
    distance = error;
  }
  return best;
}
