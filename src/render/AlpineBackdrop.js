/** PlayCanvas render pass for the distant alpine ranges. The race camera supplies parallax. */
import { ScreenPass } from './ScreenPass.js';
import { BackdropMesh } from './BackdropMesh.js';
import { finishBeacon } from './FinishArch.js';
import { horizonLight } from './HorizonLight.js';

const FRAGMENT = `
uniform vec2 uFramebuffer;
uniform vec4 uView;
uniform vec4 uAir;
uniform vec3 uHaze;
uniform vec3 uSnow;
uniform vec3 uLight;
uniform vec3 uCloud;
uniform vec3 uFar;
uniform vec3 uMiddle;
uniform vec3 uNear;
uniform vec3 uWoods;
uniform vec3 uSkyTop;
uniform vec3 uSkyMid;
uniform vec3 uSunColor;
uniform vec3 uMoonColor;
uniform vec3 uMoonGlow;
uniform vec4 uSun;
uniform vec4 uMoon;
uniform vec4 uSky; // CSS-pixel coverage, stars, storm, flash
uniform vec4 uBeacon; // horizontal location, base, height, opacity
uniform vec4 uLand; // middle and near relief, near horizontal frequency, tree crown height
uniform vec4 uHorizon; // center and inverse ellipse radii, in screen heights
uniform vec4 uHorizonColor; // light color and strength

float hash(float p) {
  return fract(sin(p * 127.1) * 43758.5453);
}

float noise(float p) {
  float i = floor(p);
  float f = fract(p);
  return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
}

vec2 peakAt(float x, float tile) {
  float summit = tile + (hash(tile + 47.0) - 0.5) * 0.24;
  float form = hash(tile + 12.0);
  float breadth = hash(tile + 61.0);
  bool left = x < summit;
  float width = left ? mix(0.47, 0.83, form) : mix(0.46, 0.82, breadth);
  float shoulder = left ? mix(0.27, 0.67, breadth) : mix(0.24, 0.53, form);
  float shoulderHeight = mix(0.40, 0.79, breadth);
  float side = abs(x - summit) / width;
  float face = side < shoulder
    ? mix(1.0, shoulderHeight, side / shoulder)
    : shoulderHeight * (1.0 - side) / (1.0 - shoulder);
  float height = mix(0.62, 1.0, form);
  return vec2(max(0.0, face) * height, x - summit);
}

vec3 ridge(float x, float floorLine, float relief, float distanceFade) {
  float tile = floor(x);
  vec2 a = peakAt(x, tile);
  vec2 b = peakAt(x, tile + 1.0);
  vec2 mass = a.x > b.x ? a : b;
  float fracture = noise(x * 17.0) * (0.087 - 0.08 * distanceFade);
  if (distanceFade < 0.7) fracture += noise(x * 41.0) * (0.043 - 0.04 * distanceFade);
  float dominant = smoothstep(0.0, 0.17, abs(a.x - b.x));
  return vec3(floorLine - relief * (mass.x + fracture), mass.y, dominant);
}

vec4 rangeAt(vec2 p, vec3 base, float shift, float floorLine, float relief, float distanceFade, float light) {
  // The tallest summit can extend another 0.13 relief units with its broken edge.
  if (p.y < floorLine - 1.13 * relief - uView.w) return vec4(0.0);
  float x = p.x + shift;
  vec3 ridgeLine = ridge(x, floorLine, relief, distanceFade);
  float depth = p.y - ridgeLine.x;
  if (depth < -uView.w) return vec4(0.0);
  float mask = smoothstep(-uView.w, uView.w, depth);
  float falloff = clamp(depth / relief, 0.0, 1.0);
  float haze = distanceFade * 0.64 + 0.40 * smoothstep(0.10, 0.88, falloff) + uAir.x * 0.38;
  vec3 color = base * vec3(0.88, 0.92, 0.98);
  if (distanceFade < 0.7) {
    // A summit throws one broad shadow. Lower spurs interrupt the snow line.
    float seam = noise((x + depth * 0.91) * 43.0);
    float spur = noise((x + depth * 0.63) * 16.0 + seam * 0.24);
    float crest = 1.0 - smoothstep(-0.004, 0.006, ridgeLine.y + depth * 0.47);
    float lowerFace = smoothstep(0.39, 0.51, spur);
    float crestWeight = ridgeLine.z * (1.0 - smoothstep(0.12, 0.52, falloff));
    float face = mix(lowerFace, crest, crestWeight);
    float snowLine = 0.39 + 0.23 * spur - 0.11 * seam - 0.09 * face;
    float exposed = falloff - snowLine;
    float rock = smoothstep(-0.014, 0.026, exposed);
    float stratum = smoothstep(0.48, 0.66, spur * 0.61 + seam * 0.39);
    vec3 snowLight = mix(base, mix(uSnow, uLight, 0.23), 0.81 - 0.52 * distanceFade);
    vec3 snowShade = mix(base * vec3(0.79, 0.88, 1.01), uSnow, 0.33);
    vec3 snow = mix(snowLight, snowShade, face * 0.79);
    vec3 slate = mix(base * vec3(0.94, 0.95, 0.99), base * vec3(0.66, 0.73, 0.91), face * 0.56 + stratum * 0.25);
    color = mix(snow, slate, rock * (0.90 - 0.71 * distanceFade));
  }
  vec3 veil = mix(uHaze, uSkyMid, distanceFade * 0.25);
  color = mix(color, veil, clamp(haze, 0.0, 0.93));
  // Scattering lifts far ranges first. Nearby rock keeps its weight.
  color = mix(color, uHorizonColor.rgb, light * (0.11 + distanceFade * 0.56));
  return vec4(color * mask, mask);
}

// Stretched density bands give high clouds broken edges and longer downwind trails.
float wisp(vec2 p, float altitude, float seed) {
  float y = p.y - altitude;
  if (abs(y) > 0.085) return 0.0;
  float x = p.x + seed;
  float drift = 0.024 * noise(x * 2.4) + 0.009 * noise(x * 12.0);
  float edge = abs(y - drift);
  float streak = noise(x * 4.0 + y * 34.0);
  float detail = noise(x * 13.0 - y * 128.0);
  float envelope = 1.0 - smoothstep(0.0, 0.045, edge);
  return smoothstep(0.35, 0.77, (streak * 0.74 + detail * 0.26) * envelope);
}

vec3 stormDeck(vec3 sky, vec2 p, float scroll, float seed) {
  float y = p.y + p.x * 0.045;
  if (uSky.z < 0.005 || y >= 0.665) return sky;
  // Overlapping cloud bands roll downwind at different speeds. The valley stays open below.
  float x = p.x + scroll * 0.008 + uAir.z * 0.022 + seed;
  float skirt = 0.29 + 0.23 * noise(x * 1.38) + 0.045 * noise(x * 5.13);
  float bank = 0.10 + 0.20 * noise((x + uAir.z * 0.018) * 2.08 + 13.0)
             + 0.06 * noise(x * 6.6 + 9.1);
  float overcast = (1.0 - smoothstep(-0.02, 0.10, y - skirt)) * uSky.z;
  float front = (1.0 - smoothstep(-0.016, 0.085, y - bank)) * uSky.z;
  vec3 underside = mix(uSkyTop, uHaze, 0.26) * vec3(0.74, 0.76, 0.88);
  vec3 lid = mix(uSkyTop * vec3(0.52, 0.59, 0.75), uCloud, 0.11);
  sky = mix(sky, underside, overcast * 0.80);
  return mix(sky, lid, front * 0.86);
}

vec4 composite(vec4 back, vec4 front) {
  return front + back * (1.0 - front.a);
}

float starField(vec2 p) {
  vec2 grid = p * 30.0;
  vec2 cell = floor(grid);
  float tag = cell.x + cell.y * 47.0 + uAir.y * 17.3;
  float phase = hash(tag);
  if (phase < 0.52) return 0.0;
  vec2 offset = vec2(hash(tag + 11.3), hash(tag - 51.7)) * 0.66 + 0.17;
  vec2 q = (fract(grid) - offset) / 30.0;
  float d = abs(q.x) + abs(q.y);
  float radius = mix(0.47, 1.65, phase * phase * phase * phase) * uSky.x;
  float star = 1.0 - smoothstep(radius * 0.26, radius + uView.w * 0.55, d);
  float shimmer = 0.66 + 0.34 * sin(uAir.z * (0.82 + phase * 1.2) + tag);
  return star * shimmer * (1.0 - smoothstep(0.22, 0.54, p.y));
}

vec3 disc(vec3 sky, vec2 p, vec4 body, vec3 color, bool moon) {
  if (body.w < 0.005) return sky;
  vec2 center = vec2((body.x - 0.5) * uView.x, body.y);
  vec2 q = (p - center) / body.z;
  float d = length(q);
  float glow = (1.0 - smoothstep(1.0, moon ? 5.0 : 7.7, d)) * 0.27;
  glow += (1.0 - smoothstep(0.89, 2.8, d)) * 0.28;
  vec3 aura = moon ? uMoonGlow : uLight;
  float haze = 1.0 - uAir.x * 0.50;
  sky = mix(sky, aura, glow * body.w * haze * (1.0 - uSky.z * 0.77));
  float alpha = 1.0 - smoothstep(1.0 - uView.w / body.z, 1.0 + uView.w / body.z, d);
  if (moon && d < 1.0 + uView.w / body.z) {
    float rock = noise(q.x * 9.0 + q.y * 14.0) * 0.083;
    vec2 a = (q - vec2(-0.31, -0.24)) * vec2(1.0, 0.73);
    vec2 b = (q - vec2(0.22, 0.28)) * vec2(1.43, 0.76);
    float maria = 1.0 - smoothstep(0.16, 0.4, length(a) + rock);
    maria += 0.65 * (1.0 - smoothstep(0.11, 0.33, length(b) + rock));
    color = mix(color, uSkyMid, maria * 0.115);
  }
  return mix(sky, color, alpha * body.w * haze * (1.0 - uSky.z * 0.82));
}

float shootingStar(vec2 p) {
  float slot = floor(uAir.z / 9.0);
  float seed = uAir.y + slot * 61.0;
  if (hash(seed + 43.0) > 0.44) return 0.0;
  float age = mod(uAir.z, 9.0) - hash(seed + 21.7) * 7.6;
  if (age < 0.0 || age > 0.94) return 0.0;
  vec2 from = vec2((hash(seed) - 0.5) * uView.x * 0.67, 0.075 + hash(seed + 3.0) * 0.15);
  vec2 direction = normalize(vec2(-1.0, 0.46));
  vec2 head = from + direction * age * 0.28;
  vec2 q = p - head;
  float along = dot(q, direction);
  float across = abs(dot(q, vec2(-direction.y, direction.x)));
  if (along > 0.0 || along < -0.11) return 0.0;
  return (1.0 - smoothstep(uSky.x * 0.24, uSky.x * 1.35, across))
    * smoothstep(-0.11, -0.03, along) * sin(age * 3.342);
}

float flock(vec2 p) {
  float slot = floor(uAir.z / 24.0);
  float seed = uAir.y * 57.0 + slot * 37.0;
  if (hash(seed) > 0.54 || uSky.z > 0.19 || uAir.w > 0.6) return 0.0;
  float age = mod(uAir.z, 24.0) / 24.0;
  vec2 center = vec2(uView.x * (0.63 - age * 1.26), 0.17 + hash(seed + 7.0) * 0.23);
  if (abs(p.x - center.x) > 0.14 || abs(p.y - center.y) > 0.045) return 0.0;
  float silhouette = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    vec2 q = p - center - vec2((fi - 2.0) * 0.044, (hash(seed + fi * 8.0) - 0.5) * 0.055);
    float wing = sin(uAir.z * 5.1 + fi * 1.53);
    float span = 0.0085 + hash(seed + fi * 11.0) * 0.004;
    float arc = (wing * 0.51 - 0.21) * abs(q.x) + abs(q.x) * abs(q.x) * 12.0;
    float feather = (1.0 - smoothstep(uSky.x * 0.25, uSky.x * 1.08, abs(q.y - arc)))
      * (1.0 - smoothstep(span * 0.54, span, abs(q.x)));
    silhouette = max(silhouette, feather);
  }
  return silhouette * 0.63;
}

vec3 lightning(vec2 p, vec3 sky) {
  if (uSky.z < 0.15 || uSky.w < 0.065 || p.y < 0.16 || p.y > 0.55) return sky;
  float slot = floor(uAir.z / 1.9);
  float seed = uAir.y + slot * 17.3;
  float y = (p.y - 0.16) / 0.38;
  float x = (hash(seed) - 0.5) * uView.x * 0.75 + y * 0.24;
  float stepY = y * 17.0;
  float delta = mix(hash(floor(stepY) + seed + 38.0), hash(floor(stepY) + seed + 39.0), fract(stepY));
  float line = abs(p.x - x - (delta - 0.5) * 0.095);
  float taper = smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.72, 1.0, y));
  float glow = 1.0 - smoothstep(0.0, 0.14, line);
  float bolt = 1.0 - smoothstep(uSky.x * 0.6, uSky.x * 2.2, line);
  float light = taper * (glow * glow * 0.24 + bolt * 0.76) * uSky.w;
  return mix(sky, vec3(0.92, 0.945, 1.0), light);
}

vec3 skyAt(vec2 p, float light) {
  vec3 sky = mix(uSkyTop, uSkyMid, smoothstep(-0.08, 0.43, p.y));
  sky = mix(sky, uHaze, smoothstep(0.29, 0.76, p.y));
  sky = mix(sky, uHorizonColor.rgb, light * 0.74);
  if (uSky.y > 0.01 && p.y < 0.54) {
    float stars = starField(p + vec2(uView.y * 0.002, 0.0));
    sky = mix(sky, vec3(1.0, 0.964, 0.85), max(stars, shootingStar(p)) * uSky.y);
  }
  sky = disc(sky, p, uSun, uSunColor, false);
  sky = disc(sky, p, uMoon, uMoonColor, true);
  return sky;
}

float pineCrown(float x, float grove) {
  // Leave breathing room between stands, then vary the spacing inside each stand.
  float cell = floor(x);
  float tree = hash(cell + 119.35);
  float distanceFromTrunk = abs(fract(x) - mix(0.35, 0.65, hash(cell + 14.2)));
  float width = mix(0.17, 0.34, hash(cell + 22.8));
  float spacing = smoothstep(0.34, 0.71, tree * 0.44 + grove * 0.63);
  float u = distanceFromTrunk / width;
  float taper = max(1.0 - u * 1.67, (1.0 - u) * 0.61);
  return mix(0.011, 0.045, tree) * grove * spacing * max(0.0, taper) * uLand.w;
}

vec4 woodedHill(vec2 p, float x, float floorLine, float relief, float haze, float crownScale) {
  float reach = 0.045 * uLand.w * crownScale + uView.w;
  if (p.y < floorLine - reach) return vec4(0.0);
  float hill = noise(x * 1.8);
  float fold = noise(x * 4.31 + 24.0);
  float ground = floorLine + relief * (hill * 0.72 + fold * 0.28);
  float depth = p.y - ground;
  if (depth < -reach) return vec4(0.0);
  float crown = 0.0;
  if (depth < uView.w) {
    float grove = smoothstep(0.36, 0.73, noise(x * 2.8 + 43.7));
    float crownsX = x * 43.0 + fold * 2.5;
    crown = pineCrown(crownsX, grove) * crownScale;
  }
  float alpha = smoothstep(-uView.w, uView.w, depth + crown);
  // Shade the whole hill from its slope. Crown height only affects the silhouette.
  float foot = smoothstep(0.02, 0.29, depth);
  float veil = haze + foot * (0.58 - haze * 0.52) + uAir.x * 0.29 + 0.08 * fold;
  return vec4(mix(uWoods, uHaze, min(veil, 0.93)) * alpha, alpha);
}

vec4 forestAt(vec2 p) {
  float nearX = p.x * 1.24 + uView.y * 0.19 + uAir.y;
  vec4 front = woodedHill(p, nearX, 0.682 + uView.z * 0.54, 0.111, 0.16, 0.95);
  if (front.a >= 1.0) return front;
  float farX = p.x * 1.11 + uView.y * 0.128 + uAir.y + 18.72;
  vec4 back = woodedHill(p, farX, 0.623 + uView.z * 0.46, 0.104, 0.47, 0.54);
  return composite(back, front);
}

vec3 beaconAt(vec2 p, vec3 scene) {
  float h = uBeacon.z;
  float dx = p.x - uBeacon.x;
  float dy = (uBeacon.y - p.y) / max(h, 0.01);
  if (uBeacon.w < 0.013 || abs(dx) > h * 0.3 || dy < 0.0 || dy > 1.25) return scene;
  float x = dx / h;
  float width = mix(0.149, 0.041, clamp(dy, 0.0, 1.0));
  float legs = 1.0 - smoothstep(0.004, 0.008, abs(abs(x) - width));
  float brace = 1.0 - smoothstep(0.004, 0.009, abs(abs(x) - abs(fract(dy * 5.0) * 2.0 - 1.0) * width));
  float deck = step(abs(x), 0.086) * step(0.96, dy) * step(dy, 1.0);
  float hut = step(abs(x), 0.056) * step(0.996, dy) * step(dy, 1.074 - abs(x) * 0.47);
  float post = step(abs(x), 0.005) * step(1.05, dy) * step(dy, 1.23);
  float mast = 1.18 + sin(x * 58.0 + uAir.z * 4.0) * x * 0.11;
  float flag = step(0.01, x) * step(x, 0.155) * step(mast - 0.043, dy) * step(dy, mast);
  float tower = max(max(legs, brace * 0.89) * step(dy, 0.962), max(max(deck, hut), post));
  vec3 ink = mix(uWoods, uNear, 0.29);
  scene = mix(scene, ink, tower * uBeacon.w);
  scene = mix(scene, vec3(0.72, 0.23, 0.21), flag * uBeacon.w * (0.9 - uAir.w * 0.4));
  float bulb = length(vec2(x, dy - 1.025));
  float glow = (1.0 - smoothstep(0.013, 0.10, bulb)) * (0.52 + 0.18 * sin(uAir.z * 5.0));
  glow += 1.0 - smoothstep(0.012, 0.02, bulb);
  return mix(scene, vec3(1.0, 0.835, 0.55), min(1.0, glow) * uBeacon.w * (0.45 + uAir.w * 0.55));
}

vec4 visibleSky(vec2 p, float scroll, float seed, float light) {
  vec2 cloudPos = p + vec2(scroll * 0.009 - uAir.z * 0.008, 0.0);
  float cloud = wisp(cloudPos, 0.19, seed)
               + 0.62 * wisp(cloudPos * vec2(0.8, 1.0), 0.34, seed + 7.6)
               + 0.45 * wisp(cloudPos, 0.52, seed + 17.4);
  cloud = min(0.56, cloud * 0.52) * (1.0 - 0.55 * uAir.w) * (1.0 - 0.76 * uSky.z);
  vec3 sky = mix(skyAt(p, light), mix(uCloud, uHorizonColor.rgb, light * 0.43), cloud);
  sky = stormDeck(sky, p, scroll, seed);
  sky = mix(sky, uWoods * 0.52, flock(p));
  sky = lightning(p, sky);
  sky = mix(sky, vec3(0.75, 0.81, 0.95), uSky.w * 0.28 * (1.0 - smoothstep(0.39, 0.84, p.y)));
  return vec4(sky, 1.0);
}

vec4 mountainsAt(vec2 p, float scroll, float lift, float seed, float light) {
  // Shade through a silhouette only where its coverage is incomplete.
  vec4 color = rangeAt(vec2(p.x * 1.12 * uLand.z, p.y - lift * 0.4), uNear,
                       seed + 0.65 + scroll * 0.088, 0.77, 0.26 * uLand.y, 0.14, light);
  if (color.a < 1.0) color = composite(rangeAt(vec2(p.x * 0.91, p.y - lift * 0.25), uMiddle,
                       seed + 0.17 + scroll * 0.038, 0.68, 0.43 * uLand.x, 0.42, light), color);
  if (color.a < 1.0) color = composite(rangeAt(vec2(p.x * 0.7, p.y - lift * 0.15), uFar,
                       seed + 0.48 + scroll * 0.014, 0.57, 0.34, 0.76, light), color);
  if (color.a < 1.0) color = composite(visibleSky(p, scroll, seed, light), color);
  return color;
}

void main(void) {
  // Keep sky pixels stable as the snow mask's triangles move beneath them.
  vec2 uv = vec2(gl_FragCoord.x, uFramebuffer.y - gl_FragCoord.y) / uFramebuffer;
  vec2 p = vec2((uv.x - 0.5) * uView.x, uv.y);
  float lift = uView.z;
  vec4 color = forestAt(p);
  float light = 0.0;
  if (uHorizonColor.w > 0.0) {
    vec2 offset = (p - uHorizon.xy) * uHorizon.zw;
    float taper = max(0.0, 1.0 - dot(offset, offset));
    light = uHorizonColor.w * taper * taper;
    color.rgb = mix(color.rgb, uHorizonColor.rgb * color.a, light * 0.13);
  }
  if (color.a < 1.0) {
    vec4 mountains = mountainsAt(p, uView.y, lift, uAir.y, light);
    color = composite(vec4(beaconAt(p, mountains.rgb), 1.0), color);
  }
  float mist = (0.28 + uAir.x * 0.24) * smoothstep(0.57 + lift * 0.3, 1.05, p.y);
  gl_FragColor = vec4(mix(color.rgb, uHaze, mist), 1.0);
}
`;

export class AlpineBackdrop extends ScreenPass {
  constructor(device) {
    super(device, 'Snowline Alpine', FRAGMENT);
    this.mesh = new BackdropMesh(device, this.shader);
  }

  render(atmosphere, layout, course, camera, reduced, profile, terrain) {
    const { w, h, camX, baseScale, vshift, t } = layout;
    const a = atmosphere;
    const storm = a.weather === 'storm' ? a.weatherAmt : 0;
    const { width, height } = this.device.canvas;
    this.uniform('uFramebuffer', [width, height]);
    this.uniform('uView', [w / h, camX * baseScale / h, vshift / h, 0.8 / height]);
    this.uniform('uLand', profile);
    this.uniform('uAir', [a._fog ?? 0, (course.seed >>> 0) % 113, t, a.night]);
    this.uniform('uSky', [1 / h, a.stars, storm, a.flash * (reduced ? 0.18 : 0.68)]);
    this.uniform('uSun', [a.sunPos.x, a.sunPos.y, a._sunR, a._sunAlpha]);
    this.uniform('uMoon', [a.moonPos.x, a.moonPos.y, 0.05, a._moonAlpha]);
    const light = horizonLight(a, w / h);
    if (light) {
      this.uniform('uHorizon', [(light.x - 0.5) * w / h, light.y, 1 / light.radiusX, 1 / light.radiusY]);
      this.uniform('uHorizonColor', [...light.color.map((channel) => channel / 255), light.strength]);
    } else {
      this.uniform('uHorizonColor', [0, 0, 0, 0]);
    }
    const beacon = finishBeacon(course, camera, layout);
    this.uniform('uBeacon', [(beacon.x - w * 0.5) / h, beacon.y / h, beacon.height / h, beacon.opacity]);
    this.color('uHaze', a.skyBottom);
    this.color('uSkyTop', a.skyTop);
    this.color('uSkyMid', a.skyMid);
    this.color('uSunColor', a.sun);
    this.color('uMoonColor', a._moon);
    this.color('uMoonGlow', a._moonGlow);
    this.color('uSnow', a.snow);
    this.color('uLight', a.glow);
    this.color('uCloud', a._cloud);
    this.color('uFar', a.ridges[1]);
    this.color('uMiddle', a.ridges[2]);
    this.color('uNear', a.ridges[3]);
    this.color('uWoods', a.ridges[4]);
    if (!this.mesh.draw(terrain, layout)) this.draw();
  }
}
