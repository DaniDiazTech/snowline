/** Places cosmetic scenery around the course's fixed features and collision terrain. */
import { createRandom } from '../math/random.js';
import { lerp, lowerBound, smoothstep } from '../math/utils.js';
import { FeatureType } from '../contracts.js';
import { VIADUCT_HALF_WIDTH, viaductScale } from './ViaductArtwork.js';

const atX = (entry) => entry.x;
const VEGETATION = new Set(['pine', 'deadTree', 'shrub']);
const SETTLEMENT = new Set(['hut', 'windmill', 'pine', 'deadTree', 'shrub', 'ruin']);
const RIDGE_SCRUB = new Set(['deadTree', 'shrub', 'ruin']);
const FIXED = new Set(['startGate', 'finishArch', 'banner', 'pole']);
const DECOR_REACH = {
  pine: 72, deadTree: 47, shrub: 52, windmill: 92, ruin: 67, hut: 72, lantern: 28,
  bellhouse: 78, viaduct: 176, glacier: 142,
};
// Middle relief, near relief, near horizontal frequency, treeline crown height.
const PROFILES = {
  slopes: [1, 1, 1, 1],
  forest: [0.99, 0.89, 0.94, 1.38],
  village: [0.81, 0.77, 0.76, 0.58],
  ridge: [1.13, 1.27, 0.87, 0.4],
};
const zoneEnd = (zone) => zone.x1;
const PROFILE_FEATHER = 880;

export class TrailScenery {
  constructor(course) {
    this.zones = course.zones ?? [];
    const opening = composeOpening(course);
    this.items = compose(course, opening);
    const bridges = this.items.filter((item) => item.type === 'viaduct' && clearCanvasSite(item, opening));
    this.canvasItems = bridges.length ? [...opening, ...bridges].sort((a, b) => a.x - b.x || a.depth - b.depth) : opening;
    this.visible = [];
    this.profile = new Float32Array(4);
  }

  inView(x0, x1, detailed = true) {
    const items = detailed ? this.items : this.canvasItems;
    const out = this.visible;
    out.length = 0;
    for (let i = lowerBound(items, x0, atX); i < items.length && items[i].x <= x1; i++) out.push(items[i]);
    return out;
  }

  profileAt(x) {
    const zones = this.zones;
    const i = Math.min(zones.length - 1, lowerBound(zones, x, zoneEnd));
    const zone = zones[i];
    const current = PROFILES[zone?.biome] ?? PROFILES.slopes;
    this.profile.set(current);
    if (!zone) return this.profile;
    const left = zone.x0 + PROFILE_FEATHER - x;
    const right = x - (zone.x1 - PROFILE_FEATHER);
    const neighbor = left > right ? zones[i - 1] : zones[i + 1];
    const distance = Math.max(left, right);
    if (neighbor && distance > 0) {
      const blend = 0.5 * smoothstep(0, PROFILE_FEATHER, distance);
      const near = PROFILES[neighbor.biome] ?? PROFILES.slopes;
      for (let k = 0; k < current.length; k++) this.profile[k] = lerp(current[k], near[k], blend);
    }
    return this.profile;
  }
}

function clearCanvasSite(bridge, decor) {
  const radius = VIADUCT_HALF_WIDTH * viaductScale(bridge);
  return !decor.some((item) => (item.type === 'hut' || item.type === 'windmill' || item.type === 'ruin') &&
    Math.abs(item.x - bridge.x) < radius + DECOR_REACH[item.type] * item.scale);
}

/** Frame the gate with small stands and leave an open view down to the first kicker. */
function composeOpening(course) {
  const base = course.decor ?? [];
  const start = course.startX;
  if (!base.some((item) => item.type === 'startGate')) return base;
  const ramp = course.features.find((f) => f.type === FeatureType.RAMP && f.x >= start + 400 && f.x < start + 1450);
  const left = start - 460;
  const right = ramp ? (ramp.x1 ?? ramp.lipX ?? ramp.x) + 110 : start + 450;
  const items = base.filter((item) => {
    const reach = DECOR_REACH[item.type];
    if (!reach || item.roofLift != null) return true;
    return item.x + reach * item.scale < left || item.x - reach * item.scale > right;
  });
  const random = createRandom(course.seed ^ 0x57f1ab4c);
  for (const [offset, scale, depth] of [
    [-389, 0.83, 1.22], [-337, 1.22, 0.62], [-270, 0.57, 1.18],
    [256, 0.58, 1.25], [320, 1.06, 0.86], [373, 0.71, 1.32],
  ]) {
    items.push({ type: 'pine', x: start + offset + random.range(-12, 12),
      scale: scale * random.range(0.9, 1.1), depth, variant: random.int(0, 3) });
  }
  if (ramp && ramp.x - start > 700) {
    const x = start + (ramp.x - start) * 0.57;
    items.push({ type: 'lantern', x, scale: 0.84, depth: 0.49, variant: 0 });
  }
  return items.sort((a, b) => a.x - b.x || a.depth - b.depth);
}

function compose(course, base) {
  const zones = course.zones;
  if (!zones?.length) return base;
  const gaps = course.features.filter((feature) => feature.type === 'chasm');
  const fixed = base.filter((item) => FIXED.has(item.type) || item.roofLift != null);
  const icefields = [];
  const items = [];
  let z = 0;
  for (const item of base) {
    while (z < zones.length - 1 && item.x >= zones[z].x1) z++;
    const biome = zones[z].biome;
    const ambient = item.depth >= 0 && item.roofLift == null;
    if (ambient && biome === 'forest' && VEGETATION.has(item.type)) continue;
    if (ambient && biome === 'village' && SETTLEMENT.has(item.type)) continue;
    items.push(item);
  }

  for (let i = 0; i < zones.length; i++) {
    const zone = zones[i];
    const random = createRandom(course.seed ^ Math.imul(i + 1, 0x5bd1e995));
    let previousGlacier = -1;
    const put = (type, x, scale, depth, halfWidth) => {
      if (x - halfWidth <= zone.x0 || x + halfWidth >= zone.x1) return;
      if (x - halfWidth < course.startX + 340 || x + halfWidth > course.finishX - 380) return;
      if (gaps.some((gap) => x + halfWidth + 45 > gap.x0 && x - halfWidth - 45 < gap.x1)) return;
      if (fixed.some((item) => Math.abs(x - item.x) < halfWidth + 65)) return;
      let variant = random.int(0, 3);
      if (type === 'glacier') {
        if (variant === previousGlacier) variant = (variant + 1) % 4;
        previousGlacier = variant;
      }
      const item = { type, x, scale, depth, variant };
      items.push(item);
      if (type === 'glacier') icefields.push(item);
      return true;
    };

    if (zone.biome === 'forest') forest(zone, random, put);
    if (zone.biome === 'village') village(zone, random, put, course);
    if (zone.biome === 'ridge') glacier(zone, random, put);
  }
  const planted = items.filter((item) => item.depth < 0 || !RIDGE_SCRUB.has(item.type) ||
    !icefields.some((ice) => Math.abs(ice.x - item.x) < ice.scale * 130));
  softenZoneEdges(course, zones, planted);
  return planted
    .sort((a, b) => a.x - b.x || a.depth - b.depth);
}

/** Low saplings and trail lamps introduce the next stretch before its larger silhouettes arrive. */
function softenZoneEdges(course, zones, items) {
  for (let i = 1; i < zones.length; i++) {
    const left = zones[i - 1];
    const right = zones[i];
    if (left.biome === right.biome) continue;
    const forestSide = left.biome === 'forest' ? 1 : right.biome === 'forest' ? -1 : 0;
    if (!forestSide && right.biome !== 'village') continue;
    const edge = right.x0;
    const random = createRandom(course.seed ^ Math.imul(i, 0x31a629f));
    const tryPlace = (type, offset, scale, depth, reach) => {
      const x = edge + offset;
      if (x - reach < course.startX + 620 || x + reach > course.finishX - 520) return;
      if (course.featuresIn(x - reach - 38, x + reach + 38).length) return;
      for (const item of items) {
        // Foundations, flags and outlines need space even when their anchor is outside the edge.
        const pad = DECOR_REACH[item.type] ?? 48;
        if (Math.abs(item.x - x) < reach + pad * item.scale * (item.depth < 0 ? 1.12 : 0.9)) return;
      }
      items.push({ type, x, scale, depth, variant: random.int(0, 3) });
      return true;
    };

    if (right.biome === 'village') {
      for (const distance of [490, 225, 75]) {
        const offset = -distance + random.range(-26, 26);
        const scale = lerp(0.69, 0.94, 1 - distance / 540);
        if (!tryPlace('lantern', offset, scale, 0.52, 44)) tryPlace('lantern', offset - 54, scale, 0.52, 44);
      }
    }
    if (forestSide) {
      const near = random.range(45, 112);
      for (const distance of [near, near + 91, near + 245]) {
        const scale = lerp(0.51, 0.84, 1 - distance / 415) * random.range(0.89, 1.1);
        tryPlace('pine', distance * forestSide, scale, random.range(1.34, 1.58), 33);
      }
    }
  }
}

function forest(zone, random, put) {
  let stand = 0;
  for (let x = zone.x0 + random.range(150, 340); x < zone.x1 - 140; x += random.range(460, 730)) {
    const count = random.int(4, 7);
    const gap = random.range(46, 69);
    const mature = random.int(1, count - 2);
    for (let i = 0; i < count; i++) {
      const root = x + (i - count * 0.5) * gap + random.range(-15, 15);
      const juvenile = i === 0 || i === count - 1;
      const scale = i === mature ? random.range(1.2, 1.48) : juvenile ? random.range(0.51, 0.92) : random.range(0.8, 1.26);
      const depth = i === mature ? random.range(0.3, 0.7) : random.range(0.7, 1.6);
      const inside = smoothstep(36, 400, Math.min(root - zone.x0, zone.x1 - root));
      put('pine', root, scale * lerp(0.64, 1, inside), lerp(1.48, depth, inside), 39);
    }
    if (++stand % 3 === 0) x += random.range(260, 500);
  }
}

function village(zone, random, put, course) {
  let group = 0;
  for (let x = zone.x0 + random.range(430, 570); x < zone.x1 - 280; x += random.range(950, 1340)) {
    if (Math.abs(course.slopeAt(x)) > 0.47) continue;
    const center = group++;
    const side = random.chance(0.5) ? -1 : 1;
    if (center % 3 === 0) {
      const scale = random.range(0.94, 1.12);
      const preferred = x - side * 315;
      if (!put('viaduct', preferred, scale, 1.6, 170)) put('viaduct', x + side * 315, scale, 1.6, 170);
    }
    put(center % 3 === 1 ? 'bellhouse' : 'hut', x, random.range(1.02, 1.32), 0.56, 68);
    put('hut', x + side * random.range(104, 142), random.range(0.73, 0.93), 1.12, 54);
    put('hut', x - side * random.range(130, 162), random.range(0.72, 0.94), 0.92, 54);
    put('pine', x + side * random.range(185, 232), random.range(0.65, 1.05), 1.25, 28);
    if (center % 2 === 0) put('lantern', x - side * 219, 0.88, 0.5, 20);
  }
}

function glacier(zone, random, put) {
  for (let x = zone.x0 + random.range(620, 1320); x < zone.x1 - 390; x += random.range(1600, 2600)) {
    const scale = random.range(1.0, 1.53);
    put('glacier', x, scale, 1.6, 142 * scale);
  }
}
