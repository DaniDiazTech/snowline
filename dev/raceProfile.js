/** Collect submitted world frames during a race, with no GPU readback. */
import { Phase, TICK_MS } from '../src/contracts.js';
import { h } from '../src/ui/dom.js';

const format = (n) => n.toFixed(1);
const rate = (times) => times.length > 1 ? (times.length - 1) * 1000 / (times.at(-1) - times[0]) : 0;

export function installRaceProfile(game) {
  const renderer = game.renderer;
  const draw = renderer.draw.bind(renderer);
  let race;
  let active;
  let report;

  document.addEventListener('visibilitychange', () => {
    if (active && document.hidden) active.backgrounded = true;
  });

  renderer.draw = (frame) => {
    const painted = draw(frame);
    if (race !== game.race) {
      race = game.race;
      report?.remove();
      report = undefined;
      active = undefined;
    }
    if (frame.phase === Phase.RACING) {
      active ??= newRun(race);
      if (painted && !document.hidden) measure(active, renderer);
      else if (!document.hidden) active.skipped++;
    } else if (active) {
      if (frame.phase === Phase.RESULTS) {
        report = raceReport(active, game.lastResults);
        game.ui.results.el.querySelector('.results__card').append(report);
      }
      active = undefined;
    }
    return painted;
  };
}

function newRun(race) {
  return {
    race,
    frames: [],
    firstTick: race.tick,
    lastTick: race.tick,
    skipped: 0,
    backgrounded: document.hidden,
    viewports: new Set(),
    backends: new Set(),
    worldBuffers: new Set(),
    modes: new Set(),
    levels: new Set(),
  };
}

function measure(run, renderer) {
  if (!run.frames.length) run.firstTick = run.race.tick;
  run.frames.push(performance.now());
  run.lastTick = run.race.tick;
  run.viewports.add(`${renderer.width} × ${renderer.height} CSS px @ ${window.devicePixelRatio}×`);
  const playCanvas = renderer.gpu && !renderer.gpu.canvas.hidden;
  run.backends.add(playCanvas ? 'PlayCanvas' : 'Canvas2D');
  const canvas = playCanvas ? renderer.gpu.canvas : renderer.p.canvas;
  run.worldBuffers.add(`${canvas.width} × ${canvas.height}`);
  const quality = renderer.quality;
  run.modes.add(quality.mode);
  run.levels.add(`${quality.name} (${quality.pixelDensity.toFixed(2)}×)`);
}

function raceReport(run, results) {
  const { race, frames } = run;
  const elapsedMs = frames.length > 1 ? frames.at(-1) - frames[0] : 0;
  const firstThird = frames.filter((t) => t <= frames[0] + elapsedMs / 3);
  const finalThird = frames.filter((t) => t >= frames[0] + elapsedMs * 2 / 3);
  const gaps = frames.slice(1).map((time, i) => time - frames[i]).sort((a, b) => a - b);
  const fps = rate(frames);
  const finishers = results.ranking.filter((r) => r.timeMs >= 0).length;
  const notices = [
    run.backgrounded && 'The browser went into the background.',
    run.firstTick * TICK_MS > 500 && 'Sampling started after the opening half second.',
    run.viewports.size > 1 && 'Viewport changed during the race.',
    run.backends.size > 1 && 'Renderer changed during the race.',
    run.modes.size > 1 && 'Graphics setting changed during the race.',
    run.skipped > 0 && `${run.skipped} failed draw${run.skipped === 1 ? '' : 's'}.`,
  ].filter(Boolean);
  const metrics = elapsedMs > 0 ? [
    `${format(elapsedMs / 1000)} s · ${frames.length} rendered frames`,
    `${format(fps)} FPS overall · ${format(rate(firstThird))} in the first third · ${format(rate(finalThird))} in the final third`,
    `${format(gaps[Math.ceil(gaps.length * 0.95) - 1])} ms p95 · ${gaps.filter((gap) => gap > 50).length} gaps over 50 ms`,
    `${format((run.lastTick - run.firstTick) * 1000 / elapsedMs)} Hz simulation`,
  ] : ['Too few frames to measure.'];
  const text = [
    `Seed ${race.course.seed} · ${results.settings.length} · ${results.settings.startTime} · ${results.settings.weather}`,
    `${finishers}/${results.ranking.length} riders finished`,
    ...metrics,
    [...run.backends].join(' / '),
    [...run.viewports].join(' / '),
    `World buffer ${[...run.worldBuffers].join(' / ')} px`,
    `Graphics ${[...run.modes].join(' / ')} · ${[...run.levels].join(', ')}`,
    ...notices,
  ].join('\n');
  const title = notices.length ? 'Race profile · mixed run' : elapsedMs > 0 ? `Race profile · ${format(fps)} FPS` : 'Race profile';
  return h('details', { 'data-testid': 'race-profile', style: { 'margin-top': '16px' } },
    h('summary', {}, title),
    h('pre', { style: {
      'white-space': 'pre-wrap', 'overflow-wrap': 'anywhere', 'font-size': '12px',
      '-webkit-user-select': 'text', 'user-select': 'text',
    } }, text)
  );
}
