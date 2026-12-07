/** Background landmarks, drawn behind the rideable snow and the trail markers. */
import { mix } from './color.js';

const STONE = [111, 104, 115];
const TIMBER = [135, 92, 76];

export function drawBellhouse(batch, d, c, P, foundation) {
  const height = 120 + d.variant * 10;
  const wall = -height;
  const stone = mix(c.ink, STONE, 0.58 * c.color);
  const timber = mix(c.ink, TIMBER, 0.64 * c.color);
  const roof = mix(c.ink, TIMBER, 0.28 * c.color);
  batch.poly(stone, 1, -20, wall, 9, wall, 12, foundation, -23, foundation);
  batch.poly(mix(stone, c.ink, 0.28), 1, 9, wall, 23, wall + 6, 28, foundation, 12, foundation);
  batch.poly(timber, 1, -64, -44, -22, -48, -22, foundation, -64, foundation);
  batch.poly(roof, 1, -70, -42, -51, -73, -21, -65, -18, -43);
  batch.poly(c.snow, 1, -70, -42, -52, -75, -20, -67, -24, -62, -50, -68, -65, -41);
  batch.poly(roof, 1, -27, wall + 4, -5, wall - 39, 25, wall + 6, 6, wall + 9);
  batch.poly(c.snow, 1, -28, wall + 3, -6, wall - 41, 26, wall + 5, 15, wall + 1, -7, wall - 33, -23, wall + 4);
  batch.rect(-11, wall + 15, 15, 29, c.ink);
  batch.poly(c.ink, 1, -12, wall + 16, -5, wall + 8, 4, wall + 16);
  const bell = mix(timber, [241, 174, 96], 0.35 + P.lights * 0.35);
  batch.poly(bell, 1, -7, wall + 18, 0, wall + 18, 2, wall + 30, -9, wall + 30);
  batch.rect(-11, wall + 32, 15, 3.5, stone);
  batch.rect(-10, -26, 13, 32, c.ink);
  batch.rect(-53, -27, 13, 11, c.ink);
  batch.rect(-51, -25, 9, 7, mix(mix(timber, P.haze, 0.31), [255, 202, 127], P.lights * 0.83));
}
