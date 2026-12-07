import { DEFAULT_SETTINGS, FeatureType, NET_SEND_HZ_CROWDED, SimEvent, TICK_MS, TICK_HZ } from '../src/contracts.js';
import { generateCourse } from '../src/world/Course.js';
import { RiderSim } from '../src/sim/RiderSim.js';
import { sampleAtmosphere, arcOf, expectedRaceS } from '../src/render/DayCycle.js';
import { Ghost } from '../src/core/Ghost.js';
import { PerlinNoise1D } from '../src/math/perlin.js';
import { lerp } from '../src/math/utils.js';

const settings = { ...DEFAULT_SETTINGS, startTime: 'day', weather: 'clear' };
const terrainSeed = document.querySelector('.terrain-seed').dataset.seeds.split(',').map(Number);
const courses = new Map();
const sky = { top: '#222c48', bottom: '#475778', snow: '#c3d6e6', rock: '#3f5472' };
const chalk = '#f2f5fa';
const peach = '#ffbc92';
const motion = matchMedia('(prefers-reduced-motion: reduce)');

function getCourse(seed) {
  if (!courses.has(seed)) courses.set(seed, generateCourse(seed, settings));
  return courses.get(seed);
}

function pitOf(course) {
  return course.features.find((feature) => feature.type === FeatureType.CHASM && feature.x1 - feature.x0 >= 200);
}

function pointsBetween(start, end, samples, pointAt) {
  return Array.from({ length: samples + 1 }, (_, index) => pointAt(lerp(start, end, index / samples)));
}

function line(ctx, points, color, width = 2, dash = []) {
  if (!points.length) return;
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function fill(ctx, points, color) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function circle(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
}

function label(ctx, text, x, y, color = chalk) {
  ctx.fillStyle = color;
  ctx.font = '800 19px Nunito, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

function gradient(ctx, top, bottom) {
  const { width, height } = ctx.canvas;
  const paint = ctx.createLinearGradient(0, 0, 0, height);
  paint.addColorStop(0, top);
  paint.addColorStop(1, bottom);
  ctx.fillStyle = paint;
  ctx.fillRect(0, 0, width, height);
}

function grid(ctx) {
  const { width, height } = ctx.canvas;
  gradient(ctx, sky.top, sky.bottom);
  for (let y = 64; y < height; y += 58) line(ctx, [[24, y], [width - 24, y]], '#c4dbfa26', 1);
}

function profile(course, pit, start, end, count) {
  return [
    pointsBetween(start, pit.x0, count, (x) => [x, x === pit.x0 ? pit.y0 : course.heightAt(x)]),
    pointsBetween(pit.x1, end, count, (x) => [x, x === pit.x1 ? pit.y1 : course.heightAt(x)]),
  ];
}

function transform(ctx, start, end, top, bottom) {
  const { width, height } = ctx.canvas;
  const sx = (x) => 34 + (x - start) / (end - start) * (width - 68);
  const sy = (y) => 54 + (y - top) / Math.max(1, bottom - top) * (height - 108);
  return ([x, y]) => [sx(x), sy(y)];
}

function drawBanks(ctx, banks, mesh = false) {
  const bottom = ctx.canvas.height + 1;
  for (const bank of banks) {
    fill(ctx, [...bank, [bank.at(-1)[0], bottom], [bank[0][0], bottom]], sky.rock);
    if (mesh) {
      const floor = bottom - 16;
      for (let index = 0; index < bank.length - 1; index += 1) {
        const point = bank[index];
        const next = bank[index + 1];
        line(ctx, [point, [point[0], floor], [next[0], floor], point], '#adcad7', 1.1);
      }
      line(ctx, [bank.at(-1), [bank.at(-1)[0], floor]], '#adcad7', 1.1);
    }
    line(ctx, bank, sky.snow, 5);
  }
}

function terrain(figure, ctx) {
  const selector = figure.querySelector('select');
  const buttons = [...figure.querySelectorAll('[data-view]')];
  let view = buttons.find((button) => button.getAttribute('aria-pressed') === 'true').dataset.view;
  for (const seed of terrainSeed) selector.append(new Option(seed, seed));

  function draw() {
    const course = getCourse(Number(selector.value));
    const pit = pitOf(course);
    const start = pit.x0 - 575;
    const end = pit.x1 + 430;
    const banks = profile(course, pit, start, end, view === 'mesh' ? 10 : 45);
    grid(ctx);
    if (view === 'slope') {
      const slopes = banks.map((bank) => bank.map(([x]) => {
        const safeX = x === pit.x0 ? x - 0.1 : x === pit.x1 ? x + 0.1 : x;
        return [x, -course.slopeAt(safeX)];
      }));
      const values = slopes.flat().map((point) => point[1]);
      const extent = Math.max(0.15, ...values.map(Math.abs));
      const project = transform(ctx, start, end, -extent * 1.15, extent * 1.15);
      line(ctx, [project([start, 0]), project([end, 0])], '#d5e8f783', 1, [5, 6]);
      for (const bank of slopes) line(ctx, bank.map(project), peach, 4);
      label(ctx, 'Pendiente', 35, 30);
      label(ctx, '0', 35, project([start, 0])[1] - 12);
    } else {
      const heights = banks.flat().map((point) => point[1]);
      const project = transform(ctx, start, end, Math.min(...heights) - 45, Math.max(...heights) + 145);
      drawBanks(ctx, banks.map((bank) => bank.map(project)), view === 'mesh');
      label(ctx, view === 'mesh' ? 'Triángulos' : 'Perfil de altura', 35, 30);
    }
    const [gap] = transform(ctx, start, end, 0, 1)([(pit.x0 + pit.x1) / 2, 0]);
    label(ctx, 'Barranco', gap - 41, ctx.canvas.height - 35);
  }

  selector.addEventListener('change', draw);
  buttons.forEach((button) => button.addEventListener('click', () => {
    view = button.dataset.view;
    buttons.forEach((item) => item.setAttribute('aria-pressed', item === button));
    draw();
  }));
  return draw;
}

const ridges = Array.from({ length: 5 }, (_, index) => new PerlinNoise1D(540 + index * 173));

function mountainScene(ctx, atm, camera, layerCount, now = 0) {
  const { width, height } = ctx.canvas;
  gradient(ctx, atm.skyTop, atm.skyBottom);
  const sun = atm.night > .55 ? atm.moonPos : atm.sunPos;
  if (sun.y < .9) {
    const x = sun.x * width;
    const y = sun.y * height;
    const glow = ctx.createRadialGradient(x, y, 10, x, y, 82);
    glow.addColorStop(0, atm.glow);
    glow.addColorStop(1, atm.glow + '00');
    circle(ctx, x, y, 82, glow);
    circle(ctx, x, y, 19, atm.night > .55 ? atm._moon : atm.sun);
  }

  const [middle, close] = atm.ridges.slice(2, 4);
  const layers = [
    { height: .45, speed: .035, amplitude: .46, color: atm.ridges[0] },
    { height: .58, speed: .12, amplitude: .42, color: middle },
    { height: .71, speed: .36, amplitude: .36, color: close },
    { height: .87, speed: .82, amplitude: .27, color: atm.snow },
    { height: .95, speed: 1.2, amplitude: .35, color: atm.snowShade },
  ];
  layers.slice(0, layerCount - 1).forEach((layer, index) => {
    const ridge = ridges[index];
    const yAt = (x) => {
      const world = (x + camera * layer.speed) / (165 - index * 10);
      return height * (layer.height + layer.amplitude * (ridge.noise(world) + .19 * ridge.noise(world * 3)));
    };
    const edge = pointsBetween(0, width, 85, (x) => [x, yAt(x)]);
    fill(ctx, [...edge, [width, height], [0, height]], layer.color);
    if (index === 3) {
      [80, 260, 525, 765, 950].forEach((root) => {
        const x = ((root - camera * .88) % 1040 + 1040) % 1040 - 35;
        const y = yAt(x) + 5;
        fill(ctx, [[x - 15, y], [x, y - 55], [x + 14, y]], atm.silhouette);
      });
    }
  });

  if (atm.weather === 'snow' || atm.weather === 'storm') {
    const storm = atm.weather === 'storm';
    for (let i = 0; i < (storm ? 115 : 62); i++) {
      const x = (i * 97.37 + now * (storm ? .31 : .055)) % width;
      const y = (i * 17.13 + now * .065) % height;
      if (storm) line(ctx, [[x, y], [x + 22, y + 7]], '#f2f5fd9b', 1.4);
      else circle(ctx, x, y, 1.1 + i % 3, '#f2f5fdbb');
    }
  }
  if (atm.flash > 0) {
    ctx.fillStyle = 'rgba(229,235,255,' + atm.flash * .25 + ')';
    ctx.fillRect(0, 0, width, height);
  }
}

function landscape(figure, ctx, mode) {
  const interactiveLayers = mode === 'layers';
  const layerInput = figure.querySelector('#layer-depth');
  const cameraInput = figure.querySelector('#layer-camera');
  const timeInput = figure.querySelector('#time');
  const weatherInput = figure.querySelector('#weather');
  const course = getCourse(terrainSeed[0]);
  let frame = 0;

  function draw(now = 0) {
    const weather = weatherInput?.value ?? 'clear';
    const climate = { ...course, settings: { ...settings, startTime: interactiveLayers ? 'day' : 'golden', weather } };
    const phase = lerp(.2, .84, Number(timeInput?.value ?? 25) / 100);
    const [, end] = arcOf(climate);
    const raceTime = expectedRaceS(climate) * 1000;
    const clock = raceTime * (1 + (phase - end) * 2.5 + 2.5);
    const atm = sampleAtmosphere(clock, climate);
    const layerCount = Number(layerInput?.value ?? 6);
    const camera = Number(cameraInput?.value ?? 30) * 10;
    mountainScene(ctx, atm, camera, layerCount, now);
  }

  function animate(now) {
    if (figure.closest('[hidden]') || motion.matches || !['snow', 'storm'].includes(weatherInput?.value)) {
      frame = 0;
      return;
    }
    draw(now);
    frame = requestAnimationFrame(animate);
  }

  function refresh() {
    draw();
    if (!frame && !motion.matches && ['snow', 'storm'].includes(weatherInput?.value)) frame = requestAnimationFrame(animate);
  }

  figure.querySelectorAll('input, select').forEach((control) => control.addEventListener('input', refresh));
  return refresh;
}

function runJump(course, snapshot, start, duration) {
  const sim = new RiderSim(course);
  sim.copyFrom(snapshot);
  const states = [{ ...sim.state }];
  let tookOff = false;
  let result = 'Sin aterrizaje';
  let impact = null;

  for (let tick = 0; tick < start + TICK_HZ * 3; tick++) {
    const events = sim.step({ held: tick >= start && tick < start + duration, assist: 0 });
    states.push({ ...sim.state });
    tookOff ||= events.some((event) => event.type === SimEvent.JUMP);
    const crash = events.find((event) => event.type === SimEvent.CRASH);
    const land = events.find((event) => event.type === SimEvent.LAND);
    const rescue = events.find((event) => event.type === SimEvent.RESCUE_START);
    if (crash || rescue || (land && tookOff)) {
      result = rescue ? 'Caída al barranco' : crash ? 'Caída al aterrizar' : land.data.clean ? 'Aterrizaje limpio' : 'Aterrizaje inestable';
      impact = land || crash ? states.at(-1) : null;
      break;
    }
  }
  return { states, result, impact };
}

// A short Verlet chain displays the anchor and the distance constraints.
function traceScarf(states) {
  const length = 5.5;
  const gravity = .18;
  const count = 16;
  const anchor = (state) => [state.x - 4, state.y - 20];
  const [x, y] = anchor(states[0]);
  const points = Array.from({ length: count }, (_, i) => ({ x: x - i * length, y, ox: x - i * length, oy: y }));
  return states.map((state) => {
    [points[0].x, points[0].y] = anchor(state);
    for (const point of points.slice(1)) {
      const { x, y } = point;
      point.x += (x - point.ox) * .92;
      point.y += (y - point.oy) * .92 + gravity;
      point.ox = x;
      point.oy = y;
    }
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 1; i < count; i++) {
        const a = points[i - 1];
        const b = points[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const scale = length / Math.max(.01, Math.hypot(dx, dy));
        b.x = a.x + dx * scale;
        b.y = a.y + dy * scale;
      }
    }
    return points.map((point) => [point.x, point.y]);
  });
}

function jump(figure, ctx) {
  const course = getCourse(terrainSeed[0]);
  const pit = pitOf(course);
  const snapshot = new RiderSim(course);
  const outset = pit.x0 - 440;
  snapshot.start();
  while (snapshot.state.x < outset && snapshot.state.tick < 4 * TICK_HZ * expectedRaceS(course)) {
    snapshot.step({ held: false, assist: 0 });
  }

  const approach = new RiderSim(course);
  approach.copyFrom(snapshot);
  const startInput = figure.querySelector('#jump-at');
  const holdInput = figure.querySelector('#jump-hold');
  const interpolate = figure.querySelector('#jump-interpolation');
  const scarf = figure.querySelector('#scarf-toggle');
  const status = figure.querySelector('#jump-status');
  while (approach.state.x < pit.x0 && approach.state.tick - snapshot.state.tick < TICK_HZ * 3) approach.step({ held: false, assist: 0 });
  const edgeTick = approach.state.tick - snapshot.state.tick;
  Object.assign(startInput, { min: 0, max: edgeTick + 4, value: Math.max(0, edgeTick - 5) });
  Object.assign(holdInput, { min: 1, max: 43, value: 1 });
  const early = runJump(course, snapshot, 0, 1);
  const edge = runJump(course, snapshot, Number(startInput.value), 1);
  const banks = profile(course, pit, outset - 60, pit.x1 + 430, 52);
  const terrain = banks.flat().map((point) => point[1]);
  const drawPoint = transform(ctx, outset - 60, pit.x1 + 430, Math.min(...terrain) - 290, Math.max(...terrain) + 65);
  const renderBanks = banks.map((bank) => bank.map(drawPoint));
  let attempt;
  let scarfTrace;
  let animation = 0;
  let position = 0;

  function draw() {
    grid(ctx);
    drawBanks(ctx, renderBanks);
    for (const [path, color, dash] of [[early, '#c4d8ed85', [5, 8]], [edge, '#c4d8ed', [3, 8]], [attempt, peach, []]]) {
      line(ctx, path.states.map(({ x, y }) => drawPoint([x, y])), color, path === attempt ? 3.6 : 2, dash);
    }
    const frame = Math.min(Math.floor(position), attempt.states.length - 1);
    const a = attempt.states[frame];
    const b = attempt.states[frame + 1] ?? a;
    const mix = interpolate.checked ? position - frame : 0;
    const [x, y] = drawPoint([lerp(a.x, b.x, mix), lerp(a.y, b.y, mix)]);
    const angleDelta = Math.atan2(Math.sin(b.angle - a.angle), Math.cos(b.angle - a.angle));
    const angle = a.angle + angleDelta * mix;
    const landing = attempt.impact;
    if (landing) {
      const [lx, ly] = drawPoint([landing.x, landing.y]);
      const tangent = course.slopeAt(landing.x);
      line(ctx, [[lx - 28, ly - 28 * tangent], [lx + 28, ly + 28 * tangent]], '#d2f3ba', 3);
      circle(ctx, lx, ly, 5, '#d2f3ba');
    }
    if (scarf.getAttribute('aria-pressed') === 'true') {
      const chain = scarfTrace[frame].map(drawPoint);
      line(ctx, chain, '#ec8491', 3);
      chain.forEach(([px, py], i) => circle(ctx, px, py, i === 0 ? 4.5 : 2.8, i === 0 ? chalk : '#ffaaa7'));
      label(ctx, 'Bufanda · 16 puntos', 35, 30);
    } else {
      label(ctx, 'Trayectoria', 35, 30);
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    line(ctx, [[-15, 0], [16, 0]], peach, 4);
    line(ctx, [[8, -2], [0, -11], [-4, -17], [-7, -9], [-5, -2]], chalk, 4);
    circle(ctx, -4, -22, 5, chalk);
    ctx.restore();
  }

  function update() {
    cancelAnimationFrame(animation);
    attempt = runJump(course, snapshot, Number(startInput.value), Number(holdInput.value));
    scarfTrace = traceScarf(attempt.states);
    position = attempt.states.length - 1;
    figure.querySelector('#jump-value').value = String(Number(startInput.value) - edgeTick) + ' ticks';
    figure.querySelector('#hold-value').value = Math.round(Number(holdInput.value) * TICK_MS) + ' ms';
    status.textContent = attempt.result;
    draw();
  }

  function play() {
    cancelAnimationFrame(animation);
    const startTime = performance.now();
    function frame(now) {
      if (figure.closest('[hidden]')) return;
      position = Math.min(attempt.states.length - 1, (now - startTime) / (TICK_MS * 4));
      draw();
      if (position < attempt.states.length - 1) animation = requestAnimationFrame(frame);
    }
    animation = requestAnimationFrame(frame);
  }

  [startInput, holdInput].forEach((control) => control.addEventListener('input', update));
  interpolate.addEventListener('input', draw);
  scarf.addEventListener('click', () => {
    scarf.setAttribute('aria-pressed', scarf.getAttribute('aria-pressed') !== 'true');
    draw();
  });
  figure.querySelector('#jump-play').addEventListener('click', play);
  return update;
}

function network(figure, ctx) {
  const ghost = new Ghost();
  const field = { heightAt: () => ctx.canvas.height };
  const progress = figure.querySelector('#network-progress');
  const smoothing = figure.querySelector('#network-interpolation');
  const interval = TICK_HZ / NET_SEND_HZ_CROWDED;
  const duration = TICK_HZ * 1.5;
  const waveCenter = ctx.canvas.height * .58;
  const waveHeight = ctx.canvas.height * .145;
  const wave = (tick) => waveCenter + waveHeight * Math.cos(tick / 14);
  const packets = pointsBetween(0, duration, duration / interval, (tick) => ({
    t: tick * TICK_MS, x: 82 + 8 * tick, y: wave(tick), vx: 8 * TICK_HZ,
    vy: -waveHeight / 14 * Math.sin(tick / 14) * TICK_HZ, angle: 0, mode: 'air',
  }));
  const points = (packet) => [packet.x, packet.y];

  function draw() {
    grid(ctx);
    const outline = packets.flatMap((packet, i) => {
      const to = packets[i + 1];
      return to ? pointsBetween(0, 1, 12, (t) => points(ghost.pose(packet, to, t, 0, field))) : [points(packet)];
    });
    label(ctx, 'Estados recibidos', 35, 33);
    line(ctx, outline, '#d7ebfa95', 3, [4, 8]);
    for (const [x, y] of packets.map(points)) {
      circle(ctx, x, y, 6, '#daebfa');
      line(ctx, [[x, y + 16], [x, ctx.canvas.height - 40]], '#d7ebfa42', 1);
    }
    const position = Number(progress.value) / 100 * (packets.length - 1);
    const index = Math.floor(position);
    const previous = packets[index];
    const next = packets[index + 1] ?? previous;
    const pose = smoothing.checked ? ghost.pose(previous, next, position - index, 0, field) : previous;
    circle(ctx, pose.x, pose.y, 14, '#151a2d');
    circle(ctx, pose.x, pose.y, 9, peach);
    label(ctx, 'Tiempo →', 35, ctx.canvas.height - 24);
  }

  [progress, smoothing].forEach((control) => control.addEventListener('input', draw));
  return draw;
}

function perlin(figure, ctx) {
  const noise = new PerlinNoise1D(terrainSeed[0]);
  const input = figure.querySelector('#perlin-x');
  const output = figure.querySelector('#perlin-value');
  const domain = Math.ceil(Number(input.max));
  const project = transform(ctx, 0, domain, -.65, .65);
  const plot = (x, y) => project([x, -y]);
  const trace = pointsBetween(0, domain, 180, (x) => plot(x, noise.noise(x)));
  const number = new Intl.NumberFormat('es', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function draw() {
    const x = Number(input.value);
    const cell = Math.floor(x);
    const t = x - cell;
    const g0 = noise.gradientAt(cell);
    const g1 = noise.gradientAt(cell + 1);
    const [left] = plot(cell, 0);
    const [right] = plot(cell + 1, 0);
    const { height } = ctx.canvas;
    grid(ctx);
    ctx.fillStyle = '#f7bd8624';
    ctx.fillRect(left, 48, right - left, height - 101);
    line(ctx, [plot(0, 0), plot(domain, 0)], '#edf4fb55');
    for (let i = 0; i <= domain; i++) {
      const [px, py] = plot(i, 0);
      line(ctx, [[px, 50], [px, height - 52]], '#ebf1ff45', 1, [4, 5]);
      circle(ctx, px, py, 5, chalk);
      label(ctx, String(i), px - 5, height - 27);
    }
    line(ctx, [plot(cell, 0), plot(cell + .74, .74 * g0)], '#8ad7ef', 2, [6, 6]);
    line(ctx, [plot(cell + .26, -.74 * g1), plot(cell + 1, 0)], '#a4dfa8', 2, [6, 6]);
    label(ctx, 'g₀', left + 10, 26, '#8ad7ef');
    label(ctx, 'g₁', right - 31, 26, '#a4dfa8');
    line(ctx, trace, peach, 4);
    const [px, py] = plot(x, noise.noise(x));
    line(ctx, [[px, height - 52], [px, py]], '#ffc191', 2, [3, 6]);
    circle(ctx, px, py, 8, peach);
    output.value = 't = ' + number.format(t);
  }

  input.addEventListener('input', draw);
  return draw;
}

function overlap(figure, ctx) {
  const input = figure.querySelector('#overlap-progress');
  const switchView = figure.querySelector('#switch-rider');
  const { width, height } = ctx.canvas;
  const startX = 55;
  const endX = width - 55;
  const trackY = (x) => 250 + x * .13 + 21 * Math.sin(x / 130);
  const lineA = (x) => trackY(x) - 97 * Math.sin(Math.PI * x / width) ** 8;
  const lineB = (x) => trackY(x) - 97 * Math.sin(Math.PI * x / width) ** 2;
  const local = peach;
  const remote = '#88d7ef';

  function markers(x, path, color, name, offset, ghost) {
    const y = path(x);
    ctx.globalAlpha = ghost ? .64 : 1;
    circle(ctx, x, y - 9, 13, color);
    line(ctx, [[x - 19, y + 5], [x + 19, y + 5]], color, 5);
    ctx.globalAlpha = 1;
    label(ctx, name, x + offset[0], y + offset[1], color);
  }

  function draw() {
    grid(ctx);
    const firstIsLocal = switchView.getAttribute('aria-pressed') !== 'true';
    const position = Number(input.value) / 100;
    const pathA = pointsBetween(startX, endX, 100, (x) => [x, lineA(x)]);
    const pathB = pointsBetween(startX, endX, 100, (x) => [x, lineB(x)]);
    const ground = pointsBetween(0, width, 80, (x) => [x, trackY(x)]);
    fill(ctx, [...ground, [width, height], [0, height]], sky.rock);
    line(ctx, ground, chalk, 5);
    line(ctx, pathA, firstIsLocal ? local : remote, 3, firstIsLocal ? [] : [4, 7]);
    line(ctx, pathB, firstIsLocal ? remote : local, 3, firstIsLocal ? [4, 7] : []);
    const crossing = width / 2;
    circle(ctx, crossing, lineA(crossing), 5, chalk);
    const front = lerp(startX, endX, position);
    // B starts ahead and moves more slowly, so the boards meet halfway.
    const other = lerp(startX + 118, endX - 118, position);
    markers(front, lineA, firstIsLocal ? local : remote, 'A', [-27, -27], !firstIsLocal);
    markers(other, lineB, firstIsLocal ? remote : local, 'B', [17, -27], firstIsLocal);
    label(ctx, firstIsLocal ? 'A · Física local     B · Fantasma' : 'B · Física local     A · Fantasma', 34, 36);
  }

  input.addEventListener('input', draw);
  switchView.addEventListener('click', () => {
    const other = switchView.getAttribute('aria-pressed') !== 'true';
    switchView.setAttribute('aria-pressed', other);
    switchView.textContent = other ? 'Vista de A' : 'Vista de B';
    draw();
  });
  return draw;
}

const initializers = { perlin, terrain, layers: landscape, atmosphere: landscape, jump, overlap, network };
const initialized = new WeakMap();

export function openDemo(slide) {
  const figure = slide.querySelector('[data-demo]');
  if (!figure) return;
  if (!initialized.has(figure)) {
    const context = figure.querySelector('canvas').getContext('2d');
    if (!context) return;
    const mode = figure.dataset.demo;
    initialized.set(figure, initializers[mode](figure, context, mode));
  }
  initialized.get(figure)();
}
