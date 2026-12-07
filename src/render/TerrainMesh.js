/** Orthographic snow and slate, tessellated from the visible collision surface. */
import {
  BUFFER_STREAM, CULLFACE_NONE, DepthState, FRONTFACE_CCW, PRIMITIVE_TRIANGLES,
  RenderPass, SEMANTIC_POSITION, SEMANTIC_TEXCOORD0, Shader, ShaderDefinitionUtils,
  TYPE_FLOAT32, VertexBuffer, VertexFormat,
} from '../../lib/playcanvas-webgl.esm.js';
import { hash01 } from './DayCycle.js';
import { CLIFF_FACE_SECTIONS, visitCliffFaces } from './CliffFaces.js';
import { hex } from './color.js';
import { PREMULTIPLIED } from './ScreenPass.js';

const VERTEX = `
attribute vec2 aPosition;
attribute vec4 aSurface;
uniform vec2 uViewport;
varying vec4 vSurface;
void main(void) {
  vSurface = aSurface;
  gl_Position = vec4(aPosition / uViewport * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}
`;

const FRAGMENT = `
varying vec4 vSurface;
uniform vec3 uSnow;
uniform vec3 uShade;
uniform vec3 uSkylight;
uniform vec3 uSlate;
uniform vec3 uMist;
uniform float uNight;
uniform float uTerrainSeed;

float ink(float x) {
  float i = floor(x);
  float f = fract(x);
  return mix(fract(sin(i * 37.17) * 417.61), fract(sin((i + 1.0) * 37.17) * 417.61),
             f * f * (3.0 - 2.0 * f));
}

vec2 driftRim(float x, float depth) {
  if (depth < 30.0 || depth > 276.0) return vec2(0.0);
  float cell = x / 364.0;
  float seed = fract(sin(floor(cell) * 79.37 + uTerrainSeed) * 17431.22);
  if (seed < 0.24) return vec2(0.0);
  float jitter = fract(seed * 13.7);
  float center = mix(0.30, 0.70, jitter);
  float u = (fract(cell) - center) / mix(0.11, 0.27, seed);
  if (abs(u) >= 1.0) return vec2(0.0);

  // Taper each wind-carved rim and bend it back into the slope.
  float span = 1.0 - u * u;
  float path = mix(54.0, 203.0, fract(seed * 7.9)) + u * mix(-23.0, 23.0, jitter) + u * u * 16.0;
  float d = depth - path;
  float falloff = smoothstep(30.0, 58.0, depth) * (1.0 - smoothstep(243.0, 276.0, depth));
  float crest = smoothstep(-10.0, -3.0, d) * (1.0 - smoothstep(-3.0, 0.0, d));
  float lee = smoothstep(-1.0, 4.5, d) * (1.0 - smoothstep(5.0, 22.0, d));
  return vec2(crest * 0.48, lee * 0.46) * span * span * falloff;
}

vec3 snowfield(float x, float z, float slope) {
  vec3 paper = mix(uSnow, uSkylight, 0.09 * (1.0 - uNight));
  float shoulder = smoothstep(-0.4, 0.42, slope);
  // The drift contours have fully faded at this depth.
  if (z >= 385.0) return mix(paper, uShade, 0.55 + shoulder * 0.24);
  // Broad shadows follow the terrain. Broken streaks taper out as the snow gets deeper.
  float fold = ink(x * 0.006);
  float wind = ink(x * 0.035 + z * 0.049);
  float veil = smoothstep(9.0, 385.0, z);
  float contour = z + 61.0 * fold + 6.0 * wind;
  float banks = smoothstep(36.0, 53.0, contour) - smoothstep(80.0, 148.0, contour);
  float drift = smoothstep(141.0, 198.0, contour) - smoothstep(200.0, 305.0, contour);
  float blue = veil * 0.55 + banks * fold * 0.27 + drift * 0.16;
  float lee = shoulder * smoothstep(3.0, 40.0, z);
  blue += lee * (0.12 + 0.12 * veil);
  vec3 color = mix(paper, uShade, clamp(blue, 0.0, 0.83));
  vec2 rim = driftRim(x, z) * (1.0 - uNight * 0.34);
  color = mix(color, mix(paper, uSnow, 0.35), rim.x);
  color = mix(color, uShade, rim.y);
  float lip = 1.0 - smoothstep(0.0, 5.0, z);
  float spindrift = smoothstep(0.63, 0.93, wind) * banks * (1.0 - veil) * 0.07;
  return mix(color, uSnow, lip * 0.8 + spindrift);
}

vec3 cliff(float x, float z, float worldY, float face) {
  if (z >= 470.0) return mix(mix(uSlate * 0.63, uShade, 0.22), uMist, 0.62);
  float bedding = worldY * 0.016 + x * 0.011 + ink(x * 0.019) * 0.57;
  float offset = (ink(floor(bedding) + uTerrainSeed) - 0.5) * 0.46;
  float seam = fract(bedding) - 0.5 - offset;
  float presence = smoothstep(0.22, 0.75, ink(x * 0.019 + floor(bedding) * 4.83));
  float cleft = smoothstep(-0.10, 0.0, seam) * (1.0 - smoothstep(0.0, 0.065, seam));
  float shelf = smoothstep(0.06, 0.15, seam) * (1.0 - smoothstep(0.15, 0.24, seam));
  float splits = (shelf * 0.065 - cleft * 0.09) * presence * (1.0 - smoothstep(62.0, 295.0, z));
  float stone = mix(face, 0.22, smoothstep(94.0, 470.0, z)) + splits;
  vec3 rock = mix(uSlate * 0.63, uShade, stone);
  float frost = 1.0 - smoothstep(2.0, 8.0 + 13.0 * ink(x * 0.09), z);
  rock = mix(rock, uSnow, frost * smoothstep(0.17, 0.32, face));
  return mix(rock, uMist, smoothstep(62.0, 470.0, z) * 0.62);
}

void main(void) {
  float x = vSurface.x;
  float depth = vSurface.y;
  // The third component holds slope for snow and the world-space rim height for rock.
  vec3 color = vSurface.w < 0.0 ? snowfield(x, depth, vSurface.z)
                               : cliff(x, depth, depth + vSurface.z, vSurface.w);
  float pixel = fwidth(depth) * 0.5;
  float coverage = vSurface.w < 0.0 ? smoothstep(-pixel, pixel, depth) : 1.0;
  gl_FragColor = vec4(color * coverage, coverage);
}
`;

const FLOATS = 6;
const FAR_RIM_STRIPS = 12;
const CLIFF_VERTICES = FAR_RIM_STRIPS * 6 + CLIFF_FACE_SECTIONS * 24;
const vertex = (semantic, components) => ({ semantic, components, type: TYPE_FLOAT32 });

export class TerrainMesh extends RenderPass {
  constructor(device) {
    super(device);
    this.init(null);
    this.shader = new Shader(device, ShaderDefinitionUtils.createDefinition(device, {
      name: 'Snowline Terrain',
      vertexCode: VERTEX,
      fragmentCode: FRAGMENT,
      attributes: { aPosition: SEMANTIC_POSITION, aSurface: SEMANTIC_TEXCOORD0 },
    }));
    this.format = new VertexFormat(device, [vertex(SEMANTIC_POSITION, 2), vertex(SEMANTIC_TEXCOORD0, 4)]);
    this.primitive = { type: PRIMITIVE_TRIANGLES, base: 0, count: 0, indexed: false };
  }

  execute() {
    const { device, buffer, shader, primitive } = this;
    device.setDrawStates(PREMULTIPLIED, DepthState.NODEPTH, CULLFACE_NONE, FRONTFACE_CCW, null, null);
    if (primitive.count) {
      device.setShader(shader);
      device.setVertexBuffer(buffer);
      device.draw(primitive);
    }
  }

  renderSurface(samples, course, cam, layout, atmosphere) {
    const { device } = this;
    const needed = samples.n * 6 + samples.chasms.length * CLIFF_VERTICES;
    if (!this.buffer || this.buffer.numVertices < needed) {
      this.buffer?.destroy();
      this.buffer = new VertexBuffer(device, this.format, Math.max(3072, needed * 2), { usage: BUFFER_STREAM });
      this.vertices = new Float32Array(this.buffer.lock());
    }
    this.cursor = 0;
    this.snow(samples, course, cam, layout, 1.5 * layout.h / device.canvas.height);
    this.cliffs(samples.chasms, course, cam, layout);
    this.primitive.count = this.cursor / FLOATS;
    this.buffer.unlock(0, this.cursor * Float32Array.BYTES_PER_ELEMENT);

    device.scope.resolve('uViewport').setValue([layout.w, layout.h]);
    this.color('uSnow', atmosphere.snow);
    this.color('uShade', atmosphere.snowShade);
    this.color('uSkylight', atmosphere.glow);
    this.color('uSlate', atmosphere.silhouette);
    this.color('uMist', atmosphere.skyBottom);
    device.scope.resolve('uNight').setValue(atmosphere.night);
    device.scope.resolve('uTerrainSeed').setValue((course.seed >>> 0) % 107);

    this.render();
  }

  color(name, value) {
    this.device.scope.resolve(name).setValue(hex(value).map((channel) => channel / 255));
  }

  point(x, y, line, worldX, surfaceValue, material, scale) {
    const { vertices } = this;
    let i = this.cursor;
    vertices[i++] = x;
    vertices[i++] = y;
    vertices[i++] = worldX;
    vertices[i++] = (y - line) / scale;
    vertices[i++] = surfaceValue;
    vertices[i++] = material;
    this.cursor = i;
  }

  strip(x0, y0, wx0, value0, x1, y1, wx1, value1, bottom, material, scale, bleed = 0) {
    this.point(x0, y0 - bleed, y0, wx0, value0, material, scale);
    this.point(x0, bottom, y0, wx0, value0, material, scale);
    this.point(x1, y1 - bleed, y1, wx1, value1, material, scale);
    this.point(x1, y1 - bleed, y1, wx1, value1, material, scale);
    this.point(x0, bottom, y0, wx0, value0, material, scale);
    this.point(x1, bottom, y1, wx1, value1, material, scale);
  }

  snow({ n, wx, sx, sy, pit }, course, cam, { h }, bleed) {
    for (let i = 1; i < n; i++) {
      const j = i - 1;
      if (pit[j] || pit[i]) continue;
      const bottom = Math.max(h + 2, sy[i], sy[j]);
      this.strip(sx[j], sy[j], wx[j], course.slopeAt(wx[j]),
                 sx[i], sy[i], wx[i], course.slopeAt(wx[i]), bottom, -1, cam.scale, bleed);
    }
  }

  cliffs(chasms, course, cam, { w, h }) {
    const k = cam.scale;
    for (const c of chasms) {
      const left = cam.sx(c.x0);
      const right = cam.sx(c.x1);
      if (right < 0 || left > w) continue;
      const wy0 = c.y0 ?? course.heightAt(c.x0 - 0.01);
      const wy1 = c.y1 ?? course.heightAt(c.x1 + 0.01);
      const y0 = cam.sy(wy0);
      const y1 = cam.sy(wy1);
      const bottom = Math.max(h + 2, y0, y1);
      const seed = course.seed ^ c.id;
      const rim = (i) => {
        const t = i / FAR_RIM_STRIPS;
        const hollow = Math.sin(t * Math.PI);
        return y0 + (y1 - y0) * t + hollow * (20 + hash01(seed, i) * 28) * k;
      };
      for (let i = 0; i < FAR_RIM_STRIPS; i++) {
        const a = i / FAR_RIM_STRIPS;
        const b = (i + 1) / FAR_RIM_STRIPS;
        const ya = rim(i);
        const yb = rim(i + 1);
        this.strip(left + (right - left) * a, ya, c.x0 + (c.x1 - c.x0) * a, cam.worldY(ya),
                   left + (right - left) * b, yb, c.x0 + (c.x1 - c.x0) * b, cam.worldY(yb),
                   bottom, 0.14, k);
      }
      const span = c.x1 - c.x0;
      this.face(cam, c.x0, wy0, span, 1, bottom, 0.38, seed);
      this.face(cam, c.x1, wy1, span, -1, bottom, 0.27, seed + 91);
    }
  }

  face(cam, wx, wy, span, dir, bottom, tone, seed) {
    const x = cam.sx(wx);
    const rim = cam.sy(wy);
    const k = cam.scale;
    const point = (offset, depth, shade) => {
      this.point(x + offset * dir * k, rim + depth * k, rim, wx + offset * dir, wy, shade, k);
    };
    visitCliffFaces(span, (bottom - rim) / k, seed, (d0, e0, c0, d1, e1, c1, turn) => {
      const light = tone + 0.19 * turn;
      const shadow = tone - 0.10 - 0.05 * turn;
      point(0, d0, tone);
      point(c0, d0, light);
      point(c1, d1, light);
      point(0, d0, tone);
      point(c1, d1, light);
      point(0, d1, tone);
      point(c0, d0, shadow);
      point(e0, d0, shadow - 0.038);
      point(e1, d1, shadow - 0.038);
      point(c0, d0, shadow);
      point(e1, d1, shadow - 0.038);
      point(c1, d1, shadow);
    });
  }
}
