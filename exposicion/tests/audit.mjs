import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const playwright = process.env.SNOWLINE_PLAYWRIGHT_PATH
  ? pathToFileURL(process.env.SNOWLINE_PLAYWRIGHT_PATH).href
  : 'playwright';
const { chromium, webkit } = await import(playwright);
const base = process.argv[2] ?? 'http://127.0.0.1:8102/exposicion/';
const modes = [
  [chromium, {}, { width: 1280, height: 720 }, 'chrome'],
  [webkit, {}, { width: 390, height: 844 }, 'webkit'],
];
for (const [engine, launch, viewport, name] of modes) {
  const browser = await engine.launch(launch);
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on('pageerror', (event) => errors.push(event.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
  });
  await page.addInitScript(() => {
    const prototype = CanvasRenderingContext2D.prototype;
    for (const method of [
      'moveTo',
      'lineTo',
      'arc',
      'translate',
      'rotate',
      'fillRect',
      'createRadialGradient',
      'createLinearGradient',
    ]) {
      const original = prototype[method];
      prototype[method] = function (...args) {
        for (const arg of args)
          if (typeof arg === 'number' && !Number.isFinite(arg))
            throw Error(
              'Invalid value in ' +
                method +
                ' on ' +
                this.canvas.closest('.slide')?.id,
            );
        return original.apply(this, args);
      };
    }
  });
  await page.goto(base);
  async function slide(id, demo = false) {
    await page.evaluate((id) => {
      location.hash = id;
    }, id);
    await page.locator('#' + id).waitFor({ state: 'visible' });
    if (demo)
      await page.waitForFunction(
        (id) =>
          document
            .querySelector('#' + id + ' canvas')
            .getContext('2d')
            .getImageData(27, 20, 1, 1).data[3] > 0,
        id,
      );
    await page.evaluate(() => document.fonts.ready);
  }
  const pixels = (id) =>
    page.locator('#' + id + ' canvas').evaluate((c) => c.toDataURL());
  const set = (id, value) => page.locator(id).fill(String(value));

  await slide('comparacion');
  await set('#compare-range', 0);
  assert(!(await page.locator('.tag-left').isVisible()));
  assert(await page.locator('.tag-right').isVisible());
  await set('#compare-range', 100);
  assert(await page.locator('.tag-left').isVisible());
  assert(!(await page.locator('.tag-right').isVisible()));
  const comparison = await page.locator('.compare-view').boundingBox();
  await page.mouse.move(
    comparison.x + comparison.width * 0.25,
    comparison.y + comparison.height * 0.32,
  );
  await page.mouse.down();
  await page.mouse.move(
    comparison.x + comparison.width * 0.75,
    comparison.y + comparison.height * 0.32,
  );
  await page.mouse.up();
  assert(
    Math.abs(Number(await page.locator('#compare-range').inputValue()) - 75) <=
      2,
  );

  await slide('perlin', true);
  for (const value of [0, 0.01, 0.99, 1, 1.01, 2, 3, 3.99]) {
    await set('#perlin-x', value);
    const readout = await page.locator('#perlin-value').innerText();
    assert.match(readout, /t = .*w = .*N =/);
    if (Number.isInteger(value))
      assert.match(readout, /t = 0,00.*w = 0,00.*N = 0,00/);
  }

  await slide('terreno', true);
  const seeds = await page
    .locator('#terreno select option')
    .evaluateAll((options) => options.map((o) => o.value));
  for (const seed of seeds) {
    await page.locator('#terreno select').selectOption(seed);
    const slope = await pixels('terreno');
    await page.getByRole('button', { name: 'Altura', exact: true }).click();
    assert.notEqual(slope, await pixels('terreno'));
    await slide('malla', true);
    assert.equal(await page.locator('#malla select').inputValue(), seed);
    await page.getByRole('button', { name: 'Contorno', exact: true }).click();
    const contour = await pixels('malla');
    await page.getByRole('button', { name: 'Triángulos', exact: true }).click();
    assert.notEqual(contour, await pixels('malla'));
    await slide('terreno', true);
    await page.getByRole('button', { name: 'Pendiente', exact: true }).click();
  }

  await slide('camara', true);
  for (const layers of [1, 2, 3, 4, 5, 6]) {
    await set('#layer-depth', layers);
    assert.equal(
      await page.locator('#layer-count').innerText(),
      layers + ' / 6',
    );
    await set('#layer-camera', 0);
    const start = await pixels('camara');
    await set('#layer-camera', 100);
    if (layers > 1) assert.notEqual(start, await pixels('camara'));
    else assert.equal(start, await pixels('camara'));
  }

  await slide('luz', true);
  for (const weather of ['clear', 'fog', 'snow', 'storm']) {
    await page.locator('#weather').selectOption(weather);
    await set('#time', 0);
    const dayPixels = await pixels('luz');
    const day = await page.locator('#clock-value').innerText();
    await set('#time', 100);
    assert.notEqual(dayPixels, await pixels('luz'));
    assert.notEqual(day, await page.locator('#clock-value').innerText());
    assert.match(await page.locator('#clock-value').innerText(), /^\d\d:\d\d$/);
  }
  const storm = await pixels('luz');
  await page.waitForTimeout(130);
  assert.notEqual(storm, await pixels('luz'));
  await slide('salto', true);
  if (viewport.width === 1280) {
    assert(
      await page
        .locator('.deck')
        .evaluate((deck) => deck.scrollHeight === deck.clientHeight),
    );
  }
  const hiddenStorm = await pixels('luz');
  await page.waitForTimeout(130);
  assert.equal(hiddenStorm, await pixels('luz'));

  const edge = Number(await page.locator('#jump-at').inputValue());
  const maximum = Number(await page.locator('#jump-at').getAttribute('max'));
  await set('#jump-at', 0);
  assert.match(
    await page.locator('#jump-status').innerText(),
    /antes del borde y cae/,
  );
  await set('#jump-at', edge);
  assert.match(
    await page.locator('#jump-status').innerText(),
    /limpio al otro lado/,
  );
  await set('#jump-at', maximum);
  assert.match(
    await page.locator('#jump-status').innerText(),
    /Caída al barranco/,
  );
  await set('#jump-at', edge);
  await set('#jump-hold', 43);
  await set('#jump-progress', 37);
  const interpolated = await pixels('salto');
  await page.locator('#jump-interpolation').uncheck();
  assert.notEqual(interpolated, await pixels('salto'));
  await page.getByRole('button', { name: 'Bufanda' }).click();
  assert.equal(
    await page
      .getByRole('button', { name: 'Bufanda' })
      .getAttribute('aria-pressed'),
    'true',
  );
  await page.getByRole('button', { name: 'Repetir' }).click();
  await page.waitForTimeout(170);
  await page.getByRole('button', { name: 'Pausar' }).click();
  const paused = await pixels('salto');
  await page.waitForTimeout(130);
  assert.equal(paused, await pixels('salto'));
  for (const start of [0, 1, edge - 12, edge, maximum - 5, maximum]) {
    await set('#jump-at', start);
    for (const duration of [1, 10, 25, 43]) {
      await set('#jump-hold', duration);
      assert(
        (await page.locator('#jump-status').innerText()).trim().length > 4,
      );
    }
  }
  await slide('corredores', true);
  for (const position of [0, 49, 50, 51, 100]) {
    await set('#overlap-progress', position);
    const before = await pixels('corredores');
    await page.locator('#switch-rider').click();
    assert.notEqual(before, await pixels('corredores'));
  }

  await slide('mqtt');
  for (const i of [0, 1, 2, 1, 0, 2, 0]) {
    await page.locator('.topic-switch button').nth(i).click();
    assert.equal(
      await page.locator('#mqtt-topic').innerText(),
      ['s/<id>', 'ctl', 'meta'][i],
    );
    assert.equal(
      await page.locator('#mqtt-subscription').innerText(),
      ['s/+', 'ctl', 'meta'][i],
    );
  }

  const mqttScreen = (id) =>
    page.locator('#mqtt-screen-' + id).evaluate((canvas) => canvas.toDataURL());
  await page.waitForFunction(() =>
    document.querySelector('#mqtt-packets').value.endsWith('tick 0'),
  );
  const [screenA, screenB] = await Promise.all([mqttScreen('a'), mqttScreen('b')]);
  await page.getByRole('button', { name: 'Un paquete' }).click();
  assert.match(await page.locator('#mqtt-packets').innerText(), /4 envíos · tick 10/);
  assert.notEqual(await mqttScreen('a'), screenA);
  assert.notEqual(await mqttScreen('b'), screenB);

  await slide('multijugador', true);
  await set('#network-progress', 49);
  const inOrder = await pixels('multijugador');
  await page.locator('#network-drop').check();
  assert.notEqual(inOrder, await pixels('multijugador'));
  await page.locator('#network-interpolation').uncheck();
  for (const when of [0, 10, 49, 55, 66, 100]) {
    await set('#network-progress', when);
    assert.equal(
      await page.locator('#network-time').innerText(),
      when * 15 + ' ms',
    );
  }
  await page.locator('#network-interpolation').check();
  await set('#network-progress', 0);
  await set('#network-progress', 100);
  await page.evaluate(() =>
    ['#perlin', '#salto', '#luz', '#malla'].forEach(
      (hash) => (location.hash = hash),
    ),
  );
  await page.locator('#malla canvas').waitFor({ state: 'visible' });
  assert.deepEqual(errors, []);
  console.log(
    name +
      ' OK — compare, Perlin, 3 terrain seeds, mesh, every camera layer and weather, jump edge cases, overlap, MQTT, packet loss',
  );
  await browser.close();
}
