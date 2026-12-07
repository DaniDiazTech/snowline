/** One presented backbuffer for all world passes. The host canvas sits above it for labels. */
import { WebglGraphicsDevice } from '../../lib/playcanvas-webgl.esm.js';
import { AlpineBackdrop } from './AlpineBackdrop.js';
import { SpriteBatch } from './SpriteBatch.js';
import { TerrainMesh } from './TerrainMesh.js';
import { WeatherPass } from './WeatherPass.js';

export class PlayCanvasStage {
  constructor() {
    const canvas = document.createElement('canvas');
    const options = { alpha: false, depth: false, stencil: false };
    // Let the browser resolve its default multisampled framebuffer at presentation.
    const gl = canvas.getContext('webgl2', { ...options, antialias: true });
    if (!gl) throw new Error('WebGL 2 is unavailable');
    const device = new WebglGraphicsDevice(canvas, { ...options, gl, antialias: false });
    try {
      this.backdrop = new AlpineBackdrop(device);
      this.terrain = new TerrainMesh(device);
      this.sprites = new SpriteBatch(device);
      this.weather = new WeatherPass(device);
    } catch (error) {
      device.destroy();
      throw error;
    }
    this.device = device;
    this.canvas = canvas;
    this.shaders = [this.backdrop.shader, this.terrain.shader, this.sprites.shader, this.weather.shader, this.weather.precipitation.shader];
    this.pixel = new Uint8Array(4);
    this.frameActive = false;
    this.show(false);
  }

  attach(labels) {
    this.canvas.className = 'snowline-world';
    this.canvas.setAttribute('aria-hidden', 'true');
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none' });
    labels.style.position = 'relative';
    labels.before(this.canvas);
  }

  begin(width, height) {
    const { device, canvas, shaders } = this;
    if (!canvas.isConnected || device.contextLost || shaders.some((shader) => shader.failed)) {
      this.show(false);
      return false;
    }
    if (width !== canvas.width || height !== canvas.height) device.setResolution(width, height);
    device.frameStart();
    this.frameActive = true;
    // Validate every pass before any painter mutates the visual state. A failed link can
    // use the Canvas2D path immediately, including the first frame after context restore.
    for (const shader of shaders) {
      if (shader.ready) continue;
      device.setShader(shader);
      device.activateShader();
      if (device.contextLost || shader.failed || !shader.ready) {
        this.finish(false);
        return false;
      }
    }
    return true;
  }

  finish(present) {
    if (!this.frameActive) return;
    this.frameActive = false;
    this.device.frameEnd();
    this.show(present && !this.device.contextLost);
  }

  show(visible) {
    if (this.canvas.hidden === !visible) return;
    this.canvas.hidden = !visible;
    this.canvas.style.display = visible ? '' : 'none';
  }

  /** Profiling only. Synchronize with world rendering when collecting pass timings. */
  sync() {
    const { gl } = this.device;
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, this.pixel);
  }
}
