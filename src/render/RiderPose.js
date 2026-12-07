/** The rider's pose in board-local coordinates. Boots stay planted in the bindings. */
import { RiderMode } from '../contracts.js';
import { clamp, lerp, smoothstep } from '../math/utils.js';
import { GRAVITY } from '../math/physics.js';

export const POSE_ANCHORS = ['f1', 'f2', 'h', 'n', 'hd', 'a1', 'a2'];
const REAR_LEG = { thigh: 10.8, shin: 10.7 };
const FRONT_LEG = { thigh: 10.5, shin: 10.5 };
// Board-local anchors for the low slide and the crouch out of it.
const SLIDE = [
  ['h', -10.3, -4.5, -1.7, -13.5],
  ['n', -21, -8, 4.2, -23.4],
  ['hd', -26.3, -10, 7, -27.6],
  ['a1', -28, 0, -8.8, -14.2],
  ['a2', -12, -19, 13.4, -17.7],
];

/** Read the slope under the landing arc without moving the board or the rider. */
export function landingReach(view, surfaceAt, spin) {
  const falling = smoothstep(55, 290, view.vy);
  const opening = 1 - smoothstep(2.8, 7, spin);
  if (!surfaceAt || falling * opening === 0 || view.hover) return 0;
  const ahead = 0.15;
  const ground = surfaceAt(view.x + view.vx * ahead);
  const height = ground - (view.y + (view.vy + GRAVITY * ahead * 0.5) * ahead);
  return (1 - smoothstep(5, 75, height)) * falling * opening;
}

export function riderPose(J, v, s, t) {
  const mode = v.mode;
  const air = mode === RiderMode.AIR;
  const grind = mode === RiderMode.GRIND;
  const idle = mode === RiderMode.IDLE;
  const rescue = mode === RiderMode.RESCUE;
  const crash = mode === RiderMode.CRASHED;
  const finished = mode === RiderMode.FINISHED;
  const ground = mode === RiderMode.GROUND;
  const setDown = rescue ? s.setDown : 0;
  const catchLoad = grind ? 1 - smoothstep(0.015, 0.33, s.grindAge) : 0;
  const takeoff = air ? 1 - smoothstep(0, 0.065, s.takeoffAge) : 0;
  const extension = air ? smoothstep(0.012, 0.079, s.takeoffAge) * (1 - smoothstep(0.11, 0.24, s.takeoffAge)) : 0;
  const impact = s.landK * smoothstep(0, 0.065, s.landAge) * (1 - smoothstep(0.08, 0.56, s.landAge));
  const settle = Math.max(impact, 0.62 * (1 - smoothstep(0, 0.42, s.recoveryAge)));
  const wobble = 1 - smoothstep(0, 0.43, s.wobbleAge);
  const reach = air || ground ? s.reach : 0;

  let flex = clamp(v.crouch || 0, 0, 1);
  if (air) {
    flex = 0.16 + 0.78 * s.tuck + 0.22 * takeoff - (0.4 - 0.28 * s.tuck) * extension - 0.12 * s.spot;
    flex = lerp(flex, -0.21, reach * 0.86);
  } else if (grind) flex = 0.59 + 0.11 * s.edge + 0.31 * catchLoad;
  else if (ground) flex = Math.max(flex, 0.17 + 0.7 * s.load, 0.22 + 0.78 * settle);
  else if (idle || finished) flex = 0.08;
  else if (rescue) flex = lerp(0.08, 0.48, setDown);
  else if (crash) flex = 0.76;
  flex = clamp(flex, -0.26, 1);

  // The board carries the feet. Moving the hip changes how the knees bear weight.
  set(J.f1, -7.5, -3);
  set(J.f2, 7.5, -3);
  const weight = ground ? s.drive * 2 - s.edge * 1.5 : 0;
  const hipX = -1.8 + weight + 3 * flex - settle * 1.7 + reach * 2.6;
  const hipY = Math.max(-21 + 8.8 * flex, hipLimit(hipX, J.f1, REAR_LEG), hipLimit(hipX, J.f2, FRONT_LEG));
  set(J.h, hipX, hipY);
  let lean = 0.13 + 0.51 * Math.max(0, flex) + settle * 0.2 + s.spot * 0.16;
  if (ground) lean += 0.11 * s.drive - 0.13 * s.edge + Math.sin(s.wobbleAge * 23) * 0.21 * wobble;
  if (air) lean += -0.14 * extension + 0.19 * reach;
  if (grind) lean += 0.17 + catchLoad * 0.24;
  if (crash) lean = 0.85 + Math.sin(s.crashAge * 13) * 0.15;
  if (finished) lean = 0.035;
  if (rescue) lean = lerp(0.035, 0.46, setDown);
  const torso = 12.4 - 1.3 * flex;
  set(J.n, J.h.x + Math.sin(lean) * torso, J.h.y - Math.cos(lean) * torso);
  const gaze = clamp(0.23 * lean + s.spot * 0.4 + s.load * 0.1 + reach * 0.09 + clamp(s.omega * 0.023, -0.18, 0.18), -0.32, 0.55);
  set(J.hd, J.n.x + Math.sin(lean * 0.58 + gaze) * 5.1 + 0.6, J.n.y - Math.cos(lean * 0.58 + gaze) * 5.1);

  // Hand targets lead the gesture. Elbows bend after the targets have been blended.
  let ax = -10 + 3 * flex;
  let ay = 6.8 + 2 * flex;
  let bx = 9.8 - 2 * flex;
  let by = 5.5 + 2.8 * flex;
  if (ground) {
    ax -= 3 * s.load;
    ay += 2 * s.edge;
    bx += 2.8 * s.load;
    by -= 2.4 * s.edge;
    const brace = settle * (0.55 + 0.45 * wobble);
    ax -= 5 * brace;
    ay += 3.8 * brace;
    bx += 4 * brace;
    by -= 7.5 * brace;
    ax += Math.cos(s.wobbleAge * 15) * 4 * wobble;
    ay += Math.sin(s.wobbleAge * 15) * 5 * wobble;
  } else if (air) {
    const grab = smoothstep(0.32, 0.96, s.tuck) * (1 - 0.8 * s.spot);
    ax = lerp(-13 - 2.6 * extension, J.h.x - J.n.x - 6, grab);
    ay = lerp(-2 - 1.7 * extension + 2.4 * takeoff + 1.4 * s.spot, J.h.y - J.n.y + 8, grab);
    bx = lerp(12.5 + 1.3 * s.spot, J.h.x - J.n.x + 5.8, grab);
    by = lerp(-3 - 2.7 * s.spot + 1.8 * takeoff, J.h.y - J.n.y + 7.5, grab);
  } else if (grind) {
    ax = -14.8 - 2.4 * catchLoad;
    ay = 4 + 4.2 * s.edge + 6 * catchLoad;
    bx = 13.2 + 2.2 * catchLoad;
    by = -2 - 4.5 * s.edge - 4.3 * catchLoad;
  } else if (rescue) {
    ax = lerp(-1.8, -5.2, setDown);
    ay = lerp(-14.6, -11.2, setDown);
    bx = lerp(2, 10.5, setDown);
    by = lerp(-15.6, 5.8, setDown);
  } else if (crash) {
    ax = -5 + Math.cos(s.crashAge * 11) * 5;
    ay = Math.sin(s.crashAge * 11) * 9;
    bx = 6 + Math.sin(s.crashAge * 13) * 5;
    by = -3 + Math.cos(s.crashAge * 13) * 8;
  } else if (finished) {
    ax = -8;
    ay = 7;
    bx = 5;
    by = -13.5 + Math.sin(t * 6) * 1.3;
  } else if (idle) {
    ax = -3.5;
    ay = 10.5;
    bx = 5;
    by = 10;
  }
  const shoulder = J.n.y + 2;
  set(J.a1, J.n.x + lerp(ax, -12, reach), shoulder + lerp(ay, 2.1, reach));
  set(J.a2, J.n.x + lerp(bx, 13.5, reach), shoulder + lerp(by, 5.6, reach));
  if (s.crashSlide > 0) {
    for (const [joint, x, y, upX, upY] of SLIDE) {
      const point = J[joint];
      // The rear glove trails in the snow until the rider's weight is back over the board.
      const lift = joint === 'a1' ? smoothstep(0.34, 1, s.getUp) : s.getUp;
      set(point, lerp(point.x, lerp(x, upX, s.getUp), s.crashSlide), lerp(point.y, lerp(y, upY, lift), s.crashSlide));
    }
  }
  return gaze;
}

/** Solve the bends after easing the hip, shoulders and hands so sleeves and legs keep their length. */
export function bendLimbs(J) {
  hinge(J.k1, J.h.x, J.h.y, J.f1, REAR_LEG.thigh, REAR_LEG.shin, 1, false);
  hinge(J.k2, J.h.x, J.h.y, J.f2, FRONT_LEG.thigh, FRONT_LEG.shin, 1, false);
  hinge(J.e1, J.n.x, J.n.y + 2, J.a1, 8.7, 8, 1, true);
  hinge(J.e2, J.n.x, J.n.y + 2, J.a2, 8.9, 8, -1, true);
}

function hipLimit(x, foot, leg) {
  const reach = leg.thigh + leg.shin - 0.12;
  return foot.y - Math.sqrt(Math.max(0, reach * reach - (x - foot.x) ** 2));
}

function hinge(out, x, y, end, upper, lower, side, freeEnd) {
  const dx = end.x - x;
  const dy = end.y - y;
  const distance = Math.hypot(dx, dy);
  const length = clamp(distance, Math.abs(upper - lower) + 0.01, upper + lower - 0.08);
  const ux = distance > 0.001 ? dx / distance : 0;
  const uy = distance > 0.001 ? dy / distance : 1;
  if (freeEnd) set(end, x + ux * length, y + uy * length);
  const along = (length * length + upper * upper - lower * lower) / (2 * length);
  const bend = Math.sqrt(Math.max(0, upper * upper - along * along)) * side;
  set(out, x + ux * along + uy * bend, y + uy * along - ux * bend);
}

function set(point, x, y) {
  point.x = x;
  point.y = y;
}
