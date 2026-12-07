/** Precipitation and camera effects over the PlayCanvas world. */
import {
  CULLFACE_NONE, DepthState, FRONTFACE_CCW, PRIMITIVE_TRIANGLES, RenderPass,
  SEMANTIC_POSITION, TYPE_FLOAT32, VertexBuffer, VertexFormat,
} from '../../lib/playcanvas-webgl.esm.js';
import { PREMULTIPLIED, ScreenPass } from './ScreenPass.js';
import { PrecipitationPass } from './PrecipitationPass.js';

const VIGNETTE_START = 0.36;

const FRAGMENT = `
varying vec2 vUv;
uniform vec4 uViewport; // CSS width, height, time, seed
uniform float uFlash;
uniform float uReduced;
uniform vec3 uPost;     // vignette, boost, pulse
uniform vec4 uRider;    // speed direction, rider position
uniform vec2 uBurst;    // age fraction, level
uniform vec3 uAccent;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec4 over(vec4 back, vec3 rgb, float a) {
  return vec4(rgb * a, a) + back * (1.0 - a);
}

float speedLines(vec2 pixel) {
  if (uPost.y < 0.008 || uReduced > 0.5) return 0.0;
  vec2 axis = uRider.xy;
  vec2 side = vec2(-axis.y, axis.x);
  vec2 p = pixel - uRider.zw;
  float along = dot(p, axis);
  float cross = dot(p, side);
  float distanceFromAxis = abs(cross);
  float bandEdge = uViewport.y * 0.34;
  float wakeStart = -uViewport.x * 0.22;
  float wakeEnd = uViewport.x * 0.66;
  if (distanceFromAxis <= 18.0 || distanceFromAxis >= bandEdge || along <= wakeStart || along >= wakeEnd) return 0.0;
  float safe = smoothstep(18.0, 70.0, distanceFromAxis);
  float band = 1.0 - smoothstep(uViewport.y * 0.14, bandEdge, distanceFromAxis);
  float wake = smoothstep(wakeStart, uViewport.x * 0.05, along)
    * (1.0 - smoothstep(uViewport.x * 0.25, wakeEnd, along));
  vec2 field = vec2(along - uViewport.z * (240.0 + uPost.y * 240.0), cross);
  vec2 cell = floor(field / vec2(220.0, 24.0));
  float r = hash(cell + uViewport.w);
  if (r < 0.68) return 0.0;
  vec2 q = fract(field / vec2(220.0, 24.0)) - vec2(0.5, 0.26 + 0.42 * r);
  float streak = (1.0 - smoothstep(0.018, 0.065, abs(q.y))) * (1.0 - smoothstep(0.06, 0.44, abs(q.x)));
  return streak * safe * band * wake * uPost.y * 0.22;
}

float impulse(vec2 p) {
  float u = uBurst.x;
  float level = uBurst.y;
  if (level < 0.5 || u < 0.0 || u >= 1.0 || uReduced > 0.5) return 0.0;
  vec2 offset = p - uRider.zw;
  float aft = dot(offset, uRider.xy);
  if (aft <= 22.0) return 0.0;
  float r = length(offset);
  float scale = clamp(min(uViewport.x, uViewport.y) / 830.0, 0.54, 1.0);
  float spread = (27.0 + u * (110.0 + 90.0 * level)) * scale;
  float len = (26.0 + 35.0 * level) * scale;
  if (r < spread * 0.72 - 2.0 || r > spread * 1.22 + len) return 0.0;
  float rayCount = 12.0 + 5.0 * level;
  float angle = (atan(offset.y, offset.x) + 3.14159265) * rayCount / 6.2831853;
  float ray = floor(angle);
  float seed = hash(vec2(ray, level));
  float thickness = (1.0 + level * 0.52) * rayCount / (max(18.0, r) * 6.2831853);
  float beam = 1.0 - smoothstep(thickness * 0.36, thickness, abs(fract(angle) - (0.26 + seed * 0.49)));
  float from = (27.0 + u * (110.0 + 90.0 * level)) * (0.72 + seed * 0.49) * scale;
  float shaft = smoothstep(from - 2.0, from + len * 0.12, r) * (1.0 - smoothstep(from + len * 0.1, from + len, r));
  float wake = smoothstep(22.0, 56.0, aft) * smoothstep(0.22, 0.59, aft / r);
  return beam * shaft * wake * (1.0 - u) * (1.0 - u) * 0.53;
}

void main(void) {
  vec2 pixel = vUv * uViewport.xy;
  vec4 color = vec4(0.0);
  color = over(color, vec3(1.0, 0.97, 0.9), max(speedLines(pixel), impulse(pixel)));
  vec2 q = vUv * 2.0 - 1.0;
  float edge = smoothstep(${VIGNETTE_START}, 1.8, dot(q, q));
  color = over(color, uAccent, edge * uPost.y * 0.19);
  color = over(color, vec3(0.045, 0.061, 0.11), edge * uPost.x);
  color = over(color, vec3(1.0, 0.944, 0.834), uPost.z * 0.19);
  color = over(color, vec3(0.89, 0.923, 1.0), uFlash);
  gl_FragColor = color;
}
`;

const POST_THRESHOLD = 0.001;

/** Keep the transparent centre of the vignette out of the rasterizer. */
class WeatherEdges extends RenderPass {
  constructor(device, shader) {
    super(device);
    this.init(null);
    this.shader = shader;
    const segments = 16;
    const radius = Math.sqrt(VIGNETTE_START) - 0.002;
    const bounds = Array.from({ length: segments }, (_, i) => {
      const a = Math.PI * 2 * i / segments;
      const x = Math.cos(a);
      const y = Math.sin(a);
      const m = Math.max(Math.abs(x), Math.abs(y));
      return { inner: [x * radius, y * radius], outer: [x / m, y / m] };
    });
    const vertices = new Float32Array(bounds.flatMap(({ inner, outer }, i) => {
      const next = bounds[(i + 1) % segments];
      return [...inner, ...outer, ...next.outer, ...inner, ...next.outer, ...next.inner];
    }));
    const format = new VertexFormat(device, [{ semantic: SEMANTIC_POSITION, components: 2, type: TYPE_FLOAT32 }]);
    this.buffer = new VertexBuffer(device, format, vertices.length / 2, { data: vertices });
    this.primitive = { type: PRIMITIVE_TRIANGLES, base: 0, count: vertices.length / 2, indexed: false };
  }

  execute() {
    const { device } = this;
    device.setDrawStates(PREMULTIPLIED, DepthState.NODEPTH, CULLFACE_NONE, FRONTFACE_CCW, null, null);
    device.setShader(this.shader);
    device.setVertexBuffer(this.buffer);
    device.draw(this.primitive);
  }
}

export class WeatherPass extends ScreenPass {
  constructor(device) {
    super(device, 'Snowline Weather', FRAGMENT, true);
    this.precipitation = new PrecipitationPass(device);
    this.edges = new WeatherEdges(device, this.shader);
  }

  render(atm, layout, seed, fx, burst) {
    const { w, h, t } = layout;
    const storm = atm.weather === 'storm' ? atm.weatherAmt : 0;
    const snow = atm.weather === 'snow' ? atm.weatherAmt : storm;
    const wind = (storm > 0 ? 26 + storm * 142 : 12 + snow * 39) * (fx.reduced ? 0.55 : 1);
    const weatherSeed = (seed >>> 0) % 997;
    this.precipitation.render(atm, layout, weatherSeed, snow, storm, wind, fx.reduced);
    const vignette = fx.vignette ? 0.10 + atm.night * 0.16 + storm * 0.075 : 0;
    const flash = fx.reduced ? 0 : atm.flash * 0.28;
    const boost = fx.boost < POST_THRESHOLD ? 0 : fx.boost;
    const pulse = fx.pulse < POST_THRESHOLD ? 0 : fx.pulse;
    const burstAge = burst ? (t - burst.t0) / (0.3 + 0.08 * burst.level) : -1;
    const activeBurst = !fx.reduced && burstAge >= 0 && burstAge < 1;
    const fullScreen = flash > 0 || pulse > 0 || (!fx.reduced && boost >= 0.008) || activeBurst;
    if (!fullScreen && !vignette && !boost) return;

    this.uniform('uViewport', [w, h, t, weatherSeed]);
    this.uniform('uFlash', flash);
    this.uniform('uReduced', fx.reduced ? 1 : 0);
    this.uniform('uPost', [vignette, boost, pulse]);
    this.uniform('uRider', [Math.cos(fx.dir), Math.sin(fx.dir), fx.rx, fx.ryy]);
    this.uniform('uBurst', activeBurst ? [burstAge, burst.level] : [0, 0]);
    this.color('uAccent', atm.accent);
    if (fullScreen) this.draw();
    else this.edges.render();
  }
}
