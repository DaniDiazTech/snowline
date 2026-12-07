/**
 * Entry point: builds the stage, renderer, audio, UI and Game,
 * then hands every frame to Game.
 *
 * URL parameters
 *   ?room=CODE   prefill the join code (this is what the share link uses)
 *   ?net=local   play across tabs of one browser with no internet (BroadcastChannel)
 *   ?auto=0.8    a bot drives your rider (automated tests)
 *   ?seed= ?length= ?weather= ?startTime= ?bots=   practice-run overrides
 *   ?view=canvas  use Canvas2D for comparison
 *   ?fps=1       frame rate + render quality in a corner
 *   ?profile=1   report frame pacing after a full race
 *   ?tutorial=1  force the first-run how-to and hints (=0 hides them)
 */
import { Game } from './core/Game.js';
import { Renderer } from './render/Renderer.js';
import { AudioEngine } from './audio/AudioEngine.js';
import { UI } from './ui/UI.js';
import { generateCourse } from './world/Course.js';
import { DEFAULT_SETTINGS } from './contracts.js';
import { loadPlayCanvas } from './render/loadPlayCanvas.js';
import { animateAt60 } from './render/FrameClock.js';
import { StageCanvas } from './render/StageCanvas.js';

const params = new URLSearchParams(window.location.search);
const profile = params.get('profile') === '1' ? await import('../dev/raceProfile.js') : null;

const canvas = new StageCanvas(document.getElementById('stage'), innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2));
const renderer = new Renderer(canvas, generateCourse(1, DEFAULT_SETTINGS));
// The label canvas can draw the entire scene while WebGL loads.
loadPlayCanvas(params).then((stage) => {
  if (stage) renderer.attachPlayCanvas(stage);
});
const game = new Game({ renderer, audio: new AudioEngine(), params });
game.start(new UI(document.getElementById('ui'), game.handlers));
profile?.installRaceProfile(game);

window.addEventListener('resize', () => {
  canvas.resize(innerWidth, innerHeight);
  game.resize();
});

// Read-only hook for automated tests and the browser console.
window.snowline = { snapshot: () => game.debugSnapshot() };
if (params.has('debug')) window.snowline.game = game;
document.body.classList.add('is-ready');
const boot = document.getElementById('boot');
if (boot) {
  boot.style.opacity = '0';
  boot.style.pointerEvents = 'none';
  setTimeout(() => boot.remove(), 520);
}
animateAt60((elapsed, slot) => game.frame(elapsed, slot));
