/** Flat, premultiplied 2D artwork in painter's order on the shared PlayCanvas device. */
import {
  BUFFER_STREAM, CULLFACE_NONE, DepthState, FRONTFACE_CCW, PRIMITIVE_TRIANGLES,
  RenderPass, SEMANTIC_COLOR, SEMANTIC_POSITION, Shader, ShaderDefinitionUtils,
  TYPE_FLOAT32, VertexBuffer, VertexFormat,
} from '../../lib/playcanvas-webgl.esm.js';
import { PREMULTIPLIED } from './ScreenPass.js';

const VERTEX = `
attribute vec2 aPosition;
attribute vec4 aColor;
uniform vec2 uSpriteViewport;
varying vec4 vColor;
void main(void) {
  vColor = aColor;
  gl_Position = vec4(aPosition / uSpriteViewport * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}
`;

const FRAGMENT = `
varying vec4 vColor;
void main(void) {
  gl_FragColor = vColor;
}
`;

const FLOATS = 6;
const CIRCLE = Array.from({ length: 13 }, (_, i) => {
  const a = i * Math.PI / 6;
  return [Math.cos(a), Math.sin(a)];
});

export class SpriteBatch extends RenderPass {
  constructor(device) {
    super(device);
    this.init(null);
    this.shader = new Shader(device, ShaderDefinitionUtils.createDefinition(device, {
      name: 'Snowline Sprites',
      vertexCode: VERTEX,
      fragmentCode: FRAGMENT,
      attributes: { aPosition: SEMANTIC_POSITION, aColor: SEMANTIC_COLOR },
    }));
    this.format = new VertexFormat(device, [
      { semantic: SEMANTIC_POSITION, components: 2, type: TYPE_FLOAT32 },
      { semantic: SEMANTIC_COLOR, components: 4, type: TYPE_FLOAT32 },
    ]);
    this.primitive = { type: PRIMITIVE_TRIANGLES, base: 0, count: 0, indexed: false };
    this.data = new Float32Array(4096 * FLOATS);
  }

  begin(camera) {
    this.used = 0;
    this.camera = camera;
    this.space(0, 0);
    return this;
  }

  visible(x, y, radius) {
    const camera = this.camera;
    const sx = camera.sx(x);
    const sy = camera.sy(y);
    const r = radius * camera.scale;
    return sx + r >= 0 && sx - r <= camera.width && sy + r >= 0 && sy - r <= camera.height;
  }

  screen() {
    this.x = this.y = this.sine = 0;
    this.cosine = 1;
  }

  space(x, y, cosine = 1, sine = 0, scale = 1) {
    this.x = this.camera.sx(x);
    this.y = this.camera.sy(y);
    this.cosine = cosine * scale * this.camera.scale;
    this.sine = sine * scale * this.camera.scale;
  }

  /** Rebase the current space around a local point and turn its axes. */
  pivot(x, y, angle) {
    const { cosine, sine } = this;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    this.x += x * cosine - y * sine;
    this.y += x * sine + y * cosine;
    this.cosine = cosine * c - sine * s;
    this.sine = sine * c + cosine * s;
  }

  vertex(x, y, c, alpha) {
    if (this.used === this.data.length) {
      const larger = new Float32Array(this.data.length * 2);
      larger.set(this.data);
      this.data = larger;
    }
    const sx = this.x + x * this.cosine - y * this.sine;
    const sy = this.y + x * this.sine + y * this.cosine;
    this.data[this.used++] = sx;
    this.data[this.used++] = sy;
    this.data[this.used++] = c[0] / 255 * alpha;
    this.data[this.used++] = c[1] / 255 * alpha;
    this.data[this.used++] = c[2] / 255 * alpha;
    this.data[this.used++] = alpha;
  }

  /** Convex silhouette, coordinates alternate x and y. */
  poly(c, alpha, ...p) {
    for (let i = 2; i < p.length - 2; i += 2) {
      this.vertex(p[0], p[1], c, alpha);
      this.vertex(p[i], p[i + 1], c, alpha);
      this.vertex(p[i + 2], p[i + 3], c, alpha);
    }
  }

  rect(x, y, w, h, color, alpha = 1) {
    this.poly(color, alpha, x, y, x + w, y, x + w, y + h, x, y + h);
  }

  line(x, y, x1, y1, width, color, alpha = 1) {
    const dx = x1 - x;
    const dy = y1 - y;
    const scale = width / (2 * (Math.hypot(dx, dy) || 1));
    const nx = -dy * scale;
    const ny = dx * scale;
    this.poly(color, alpha, x + nx, y + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x - nx, y - ny);
  }

  oval(x, y, rx, ry, c, alpha = 1, edgeAlpha = alpha) {
    for (let i = 1; i < CIRCLE.length; i++) {
      this.vertex(x, y, c, alpha);
      this.vertex(x + CIRCLE[i - 1][0] * rx, y + CIRCLE[i - 1][1] * ry, c, edgeAlpha);
      this.vertex(x + CIRCLE[i][0] * rx, y + CIRCLE[i][1] * ry, c, edgeAlpha);
    }
  }

  arc(x, y, r, width, start, end, color, alpha = 1) {
    const n = Math.max(3, Math.ceil(Math.abs(end - start) * 3.7));
    const inner = Math.max(0, r - width / 2);
    const outer = r + width / 2;
    let cx = Math.cos(start);
    let cy = Math.sin(start);
    for (let i = 1; i <= n; i++) {
      const a = start + (end - start) * i / n;
      const c = Math.cos(a);
      const s = Math.sin(a);
      this.poly(color, alpha, x + cx * inner, y + cy * inner, x + cx * outer, y + cy * outer,
        x + c * outer, y + s * outer, x + c * inner, y + s * inner);
      cx = c;
      cy = s;
    }
  }

  execute() {
    const { device } = this;
    device.setDrawStates(PREMULTIPLIED, DepthState.NODEPTH, CULLFACE_NONE, FRONTFACE_CCW, null, null);
    device.setShader(this.shader);
    device.setVertexBuffer(this.buffer);
    device.draw(this.primitive);
  }

  draw({ w, h }) {
    if (!this.used) return;
    const { device, data, used } = this;
    if (!this.buffer || this.buffer.numVertices < used / FLOATS) {
      this.buffer?.destroy();
      this.buffer = new VertexBuffer(device, this.format, data.length / FLOATS, { usage: BUFFER_STREAM });
    }
    new Float32Array(this.buffer.lock(), 0, used).set(data.subarray(0, used));
    this.buffer.unlock(0, used * Float32Array.BYTES_PER_ELEMENT);
    this.primitive.count = used / FLOATS;
    device.scope.resolve('uSpriteViewport').setValue([w, h]);
    this.render();
  }
}
