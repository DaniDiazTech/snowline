import { DEFAULT_SETTINGS, NET_SEND_HZ_CROWDED, TICK_HZ, TICK_MS } from '../src/contracts.js';
import { Ghost } from '../src/core/Ghost.js';
import { encodeNetState } from '../src/sim/netState.js';
import { RiderSim } from '../src/sim/RiderSim.js';
import { generateCourse } from '../src/world/Course.js';

const ticksPerPacket = TICK_HZ / NET_SEND_HZ_CROWDED;
const replayTicks = TICK_HZ * 7;
const palettes = ['#a8403b', '#155d91'];
const course = generateCourse(42, { ...DEFAULT_SETTINGS, length: 'sprint' });
const jumpWindows = [[37, 69, 175, 201], [61, 87, 215, 240]];

function drawScreen(ctx, self, peer, index) {
  const { width, height } = ctx.canvas;
  const origin = self.x - width * .3;
  const baseline = course.heightAt(self.x);
  const screenY = (y) => height * .73 + (y - baseline) * .5;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#6da3cc');
  sky.addColorStop(1, '#edf0f6');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.beginPath();
  ctx.moveTo(0, height * .61);
  for (let x = 0; x <= width; x += 5) {
    const distant = x + origin * .12;
    const ridge = Math.abs(Math.sin(distant / 61)) + .42 * Math.abs(Math.sin(distant / 27));
    ctx.lineTo(x, height * (.64 - .28 * ridge));
  }
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.fillStyle = '#91b1c8';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 4) ctx.lineTo(x, screenY(course.heightAt(origin + x)));
  ctx.lineTo(width, height);
  ctx.fillStyle = '#f5f8fc';
  ctx.fill();

  function drawRider(state, riderIndex, remote) {
    if (!state) return;
    ctx.save();
    ctx.globalAlpha = remote ? .58 : 1;
    ctx.translate(state.x - origin, screenY(state.y));
    ctx.rotate(Math.atan2(Math.sin(state.angle) * .5, Math.cos(state.angle)));
    ctx.strokeStyle = palettes[riderIndex];
    ctx.fillStyle = palettes[riderIndex];
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.moveTo(-2, -1);
    ctx.lineTo(0, -12);
    ctx.lineTo(-8, -7);
    ctx.lineTo(-15, -8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(1, -15, 3.5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }

  drawRider(peer, 1 - index, true);
  drawRider(self, index, false);
  ctx.font = '700 11px Nunito, sans-serif';
  ctx.fillStyle = '#132c47';
  ctx.fillText(index === 0 ? 'A local · B remoto' : 'B local · A remoto', 9, 15);
}

export function mountMqttRace() {
  const slide = document.querySelector('#mqtt');
  const topology = slide.querySelector('.mqtt-topology');
  const screens = ['a', 'b'].map((id) => slide.querySelector('#mqtt-screen-' + id).getContext('2d'));
  if (screens.some((context) => !context)) return () => {};
  const play = slide.querySelector('#mqtt-play');
  const step = slide.querySelector('#mqtt-step');
  const monitor = slide.querySelector('#mqtt-packets');
  let riders;
  let ghosts;
  let tick;
  let packets;
  let frame = 0;
  let lastTime;
  let pendingTime = 0;

  function send() {
    const now = tick * TICK_MS;
    riders.forEach((rider, index) => ghosts[1 - index].push(encodeNetState(rider.state), now));
    packets++;
    monitor.value = 's/A ⇄ Mosquitto ⇄ s/B · ' + (2 * packets) + ' envíos · tick ' + tick;
    topology.classList.toggle('packet-even', packets % 2 === 0);
  }

  function reset() {
    riders = [new RiderSim(course), new RiderSim(course)];
    ghosts = [new Ghost(), new Ghost()];
    tick = 0;
    packets = 0;
    riders.forEach((rider) => rider.start());
    send();
  }

  function draw() {
    screens.forEach((context, index) => drawScreen(context, riders[index].state, ghosts[index].sample(tick * TICK_MS, course), index));
  }

  function advance() {
    if (tick >= replayTicks) reset();
    tick++;
    riders.forEach((rider, index) => {
      const [first, release, second, end] = jumpWindows[index];
      const held = (tick >= first && tick < release) || (tick >= second && tick < end);
      rider.step({ held, assist: 0 });
    });
    if (tick % ticksPerPacket === 0) send();
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    play.textContent = 'Reproducir';
  }

  function animate(now) {
    if (slide.hidden || topology.dataset.activeTopic !== 'state') {
      pause();
      return;
    }
    pendingTime += Math.min(100, now - lastTime);
    lastTime = now;
    while (pendingTime >= TICK_MS) {
      pendingTime -= TICK_MS;
      advance();
    }
    draw();
    frame = requestAnimationFrame(animate);
  }

  play.addEventListener('click', () => {
    if (frame) pause();
    else {
      lastTime = performance.now();
      pendingTime = 0;
      play.textContent = 'Pausar';
      frame = requestAnimationFrame(animate);
    }
  });
  step.addEventListener('click', () => {
    pause();
    const count = ticksPerPacket - tick % ticksPerPacket;
    for (let i = 0; i < count; i++) advance();
    draw();
  });
  reset();
  draw();
  return pause;
}
