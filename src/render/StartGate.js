/** The countdown lanterns are set into the cloth over the starting line. */
import { clamp, lerp } from '../math/utils.js';
import { mix } from './color.js';

export const START_GATE_POST_OFFSETS = [-38, 128];
const [LEFT, RIGHT] = START_GATE_POST_OFFSETS;
const AMBER = [255, 190, 101];
const GREEN = [150, 236, 175];

export function startGateProfile(course) {
  const x = course.startX;
  const y = course.heightAt(x);
  const leftGround = course.heightAt(x + LEFT) - y;
  const rightGround = course.heightAt(x + RIGHT) - y;
  const tilt = clamp(rightGround - leftGround, -24, 24);
  const top = Math.min(leftGround, rightGround - tilt) - 133;
  return { x, y, leftGround, rightGround, top, tilt };
}

export function drawStartGate(poly, P, gate) {
  const { x, y, leftGround, rightGround, top, tilt } = gate;
  const timber = mix(P.sil, [122, 75, 55], 0.44 - 0.2 * P.night);
  const lightWood = mix(timber, P.snow, 0.28);
  const stone = mix(P.sil, P.haze, 0.29);
  const cloth = mix(P.sil, [112, 52, 62], 0.43 - 0.17 * P.night);
  const brass = mix(P.snow, [204, 128, 67], 0.58);
  const snow = mix(P.snow, [255, 236, 201], 0.19);

  for (const [px, ground, roof, phase, flag] of [
    [LEFT, leftGround, top, 0, P.festive[0]], [RIGHT, rightGround, top + tilt, 1.6, P.festive[3]],
  ]) {
    poly(timber, 1, px - 6, roof - 9, px + 6, roof - 9, px + 7, ground + 9, px - 7, ground + 9);
    poly(lightWood, 1, px - 5, roof - 7, px - 2, roof - 7, px - 2, ground - 15, px - 6, ground - 15);
    poly(stone, 1, px - 11, ground + 8, px - 8, ground - 16, px + 8, ground - 14, px + 11, ground + 8);
    poly(snow, 1, px - 9, ground - 15, px - 5, ground - 19, px + 8, ground - 17, px + 9, ground - 14);
    poly(snow, 1, px - 9, roof - 8, px - 6, roof - 13, px + 6, roof - 13, px + 9, roof - 8);
    poly(timber, 1, px - 1.5, roof - 36, px + 1.5, roof - 36, px + 1.5, roof - 12, px - 1.5, roof - 12);
    const lift = Math.sin(P.t * 4.7 + phase) * (2.4 + P.wind * 5);
    poly(flag, 1, px + 1, roof - 35, px + 15, roof - 33 + lift * 0.55, px + 29, roof - 30 + lift,
      px + 15, roof - 25 + lift * 0.4, px + 1, roof - 23);
  }

  const sag = 9 + 2 * P.wind + Math.sin(P.t * 3.4) * 1.5;
  const rail = (u) => top + tilt * u + Math.sin(u * Math.PI) * sag;
  for (let i = 0; i < 10; i++) {
    const u0 = i / 10;
    const u1 = (i + 1) / 10;
    const ax = lerp(LEFT + 4, RIGHT - 4, u0);
    const bx = lerp(LEFT + 4, RIGHT - 4, u1);
    const ay = rail(u0);
    const by = rail(u1);
    poly(cloth, 1, ax, ay, bx, by, bx, by + 32, ax, ay + 32);
    poly(brass, 1, ax, ay + 2, bx, by + 2, bx, by + 4, ax, ay + 4);
    poly(brass, 1, ax, ay + 27, bx, by + 27, bx, by + 29, ax, ay + 29);
  }

  const go = P.startSignal === 'GO';
  const flame = go ? GREEN : AMBER;
  for (let i = 0; i < 3; i++) {
    const u = 0.28 + i * 0.22;
    const px = lerp(LEFT + 4, RIGHT - 4, u);
    const py = rail(u) + 15.5;
    const lit = go || i < P.startSignal;
    poly(brass, 1, px, py - 10, px + 9, py, px, py + 10, px - 9, py);
    const glass = lit ? flame : mix(P.sil, brass, 0.32);
    poly(glass, 1, px, py - 7, px + 6, py, px, py + 7, px - 6, py);
    if (lit) {
      poly(snow, 0.84, px, py - 6, px + 3, py - 1, px, py + 1, px - 3, py - 1);
      P.glow(x + px, y + py, 32, 0.23 + P.lights * 0.2, flame);
    }
  }
}
