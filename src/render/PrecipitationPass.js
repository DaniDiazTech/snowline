/** One instanced quad per visible snow cell, with the flake shape inside the quad. */
import { ScreenPass } from './ScreenPass.js';
import { hex } from './color.js';

const LAYERS = [
  { cellSize: 32, depth: 0.49, ambient: 0.012, density: 0.17 },
  { cellSize: 57, depth: 0.98, ambient: 0.024, density: 0.34 },
  { cellSize: 83, depth: 1.67, ambient: 0, density: 0.22 },
];

const VERTEX = `
attribute vec2 aPosition;
uniform vec2 uSnowViewport;
uniform vec4 uSnowGrid;  // origin cell, columns, cell size
uniform vec4 uSnowLayer; // depth, occupancy, seed, tail length
uniform vec4 uSnowWind;  // drift and normalized wind axis
uniform float uSnowDiamond;
varying vec2 vAlongWind;
varying float vRadius;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main(void) {
  float instance = float(gl_InstanceID);
  vec2 cell = uSnowGrid.xy + vec2(mod(instance, uSnowGrid.z), floor(instance / uSnowGrid.z));
  float depth = uSnowLayer.x;
  if (hash(cell + vec2(uSnowLayer.z + depth * 67.4)) > uSnowLayer.y) {
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    return;
  }
  vec2 jitter = vec2(hash(cell + 3.8), hash(cell + 8.2)) * 0.6 + 0.2;
  vec2 center = (cell + jitter) * uSnowGrid.w - uSnowWind.xy;
  vRadius = (0.58 + hash(cell - 9.5) * 0.75) * (0.61 + depth);
  vAlongWind = aPosition * (vRadius + 0.65) * vec2(uSnowLayer.w, 1.0) * (1.0 + 0.32 * uSnowDiamond);

  vec2 wind = uSnowWind.zw;
  vec2 point = center + vAlongWind.x * wind + vAlongWind.y * vec2(wind.y, -wind.x);
  gl_Position = vec4(point / uSnowViewport * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}
`;

const FRAGMENT = `
uniform vec4 uSnowLayer;
uniform vec4 uSnowWind;
uniform vec4 uSnowInk;
uniform float uSnowDiamond;
varying vec2 vAlongWind;
varying float vRadius;

void main(void) {
  float d = length(vec2(vAlongWind.x / uSnowLayer.w, vAlongWind.y));
  float alpha = 1.0 - smoothstep(vRadius * 0.35, vRadius + 0.65, d);
  if (uSnowDiamond > 0.5) {
    vec2 wind = uSnowWind.zw;
    vec2 p = vAlongWind.x * wind + vAlongWind.y * vec2(wind.y, -wind.x);
    float diamond = abs(p.x + p.y * 0.24) + abs(p.y) * 0.85;
    alpha = mix(alpha, 1.0 - smoothstep(vRadius * 0.37, vRadius + 0.65, diamond), 0.54);
  }
  gl_FragColor = uSnowInk * alpha;
}
`;

export class PrecipitationPass extends ScreenPass {
  constructor(device) {
    super(device, 'Snowline Precipitation', FRAGMENT, true, VERTEX);
  }

  render(atm, layout, seed, snow, storm, wind, reduced) {
    const { w, h, t, camX, camY, baseScale, weatherScale } = layout;
    const horizontal = -wind * 0.46 - 12;
    const vertical = 18 + storm * 6;
    const length = Math.hypot(horizontal, vertical);
    const windX = horizontal / length;
    const windY = vertical / length;
    const gust = storm * (10 * Math.sin(t * 1.62 + 1) + 4 * Math.sin(t * 4.1));
    const xTravel = t * wind + gust + camX * baseScale * 0.52;
    const yTravel = camY * baseScale * 0.35;
    const color = hex(atm.snow);
    this.uniform('uSnowViewport', [w, h]);

    for (const { cellSize, depth, ambient, density } of LAYERS) {
      const coverage = (ambient + snow * density) * weatherScale;
      if (coverage <= 0) continue;
      const tail = 1 + storm * depth * 5.8;
      const diamond = storm < 0.12 && depth > 1.2 ? 1 : 0;
      const driftX = xTravel * depth + 8 * Math.sin(t * 0.92 + depth * 5);
      const driftY = yTravel * depth - t * (19 + 48 * depth) * (1 + 0.64 * storm);
      const margin = (1.33 * (0.61 + depth) + 0.65) * tail * (1 + 0.32 * diamond);
      const left = Math.floor((driftX - margin) / cellSize);
      const top = Math.floor((driftY - margin) / cellSize);
      const columns = Math.floor((driftX + w + margin) / cellSize) - left + 1;
      const rows = Math.floor((driftY + h + margin) / cellSize) - top + 1;
      const alpha = (0.47 + depth * 0.13) * (reduced ? 0.64 : 1);

      this.uniform('uSnowGrid', [left, top, columns, cellSize]);
      this.uniform('uSnowLayer', [depth, coverage, seed, tail]);
      this.uniform('uSnowWind', [driftX, driftY, windX, windY]);
      this.uniform('uSnowDiamond', diamond);
      this.uniform('uSnowInk', [color[0] * alpha / 255, color[1] * alpha / 255, color[2] * alpha / 255, alpha]);
      this.pass.numInstances = columns * rows;
      this.draw();
    }
  }
}
