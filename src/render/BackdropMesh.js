/** Bounds the sky pass with the opaque snow edge, with full coverage at chasms. */
import {
  BlendState, BUFFER_STREAM, CULLFACE_NONE, DepthState, FRONTFACE_CCW, PRIMITIVE_TRIANGLES,
  RenderPass, SEMANTIC_POSITION, TYPE_FLOAT32, VertexBuffer, VertexFormat,
} from '../../lib/playcanvas-webgl.esm.js';

export class BackdropMesh extends RenderPass {
  constructor(device, shader) {
    super(device);
    this.init(null);
    this.shader = shader;
    this.format = new VertexFormat(device, [{ semantic: SEMANTIC_POSITION, components: 2, type: TYPE_FLOAT32 }]);
    this.primitive = { type: PRIMITIVE_TRIANGLES, base: 0, count: 0, indexed: false };
  }

  /** Returns false when the snow samples cannot establish full viewport coverage. */
  draw({ n, sx, sy, pit }, { w, h }) {
    if (n < 2 || sx[0] > 0 || sx[n - 1] < w) return false;
    const vertices = (n - 1) * 6;
    if (!this.buffer || this.buffer.numVertices < vertices) {
      this.buffer?.destroy();
      this.buffer = new VertexBuffer(this.device, this.format, Math.max(1024, vertices * 2), { usage: BUFFER_STREAM });
      this.points = new Float32Array(this.buffer.lock());
    }

    // Include the antialiased snow lip and a margin for the browser's framebuffer samples.
    const pad = Math.max(3, 3 * h / this.device.canvas.height);
    const points = this.points;
    for (let i = 1, j = 0; i < n; i++) {
      const left = (2 * sx[i - 1]) / w - 1;
      const right = (2 * sx[i]) / w - 1;
      const gap = pit[i - 1] || pit[i];
      // Leave the lower endpoints to GPU clipping so steep segments can cross the viewport edge.
      const a = gap ? -1 : 1 - (2 * Math.max(0, sy[i - 1] + pad)) / h;
      const b = gap ? -1 : 1 - (2 * Math.max(0, sy[i] + pad)) / h;
      points[j++] = left;
      points[j++] = 1;
      points[j++] = left;
      points[j++] = a;
      points[j++] = right;
      points[j++] = 1;
      points[j++] = right;
      points[j++] = 1;
      points[j++] = left;
      points[j++] = a;
      points[j++] = right;
      points[j++] = b;
    }
    this.primitive.count = vertices;
    this.buffer.unlock(0, vertices * 2 * Float32Array.BYTES_PER_ELEMENT);
    this.render();
    return true;
  }

  execute() {
    const { device } = this;
    device.setDrawStates(BlendState.NOBLEND, DepthState.NODEPTH, CULLFACE_NONE, FRONTFACE_CCW, null, null);
    device.setShader(this.shader);
    device.setVertexBuffer(this.buffer);
    device.draw(this.primitive);
  }
}
