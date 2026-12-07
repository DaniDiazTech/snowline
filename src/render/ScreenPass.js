/** Fullscreen PlayCanvas shader shared by the sky and the screen effects. */
import {
  BLENDEQUATION_ADD, BLENDMODE_ONE, BLENDMODE_ONE_MINUS_SRC_ALPHA, BlendState,
  RenderPassShaderQuad, Shader, ShaderDefinitionUtils, SEMANTIC_POSITION,
} from '../../lib/playcanvas-webgl.esm.js';
import { hex } from './color.js';

export const PREMULTIPLIED = new BlendState(true, BLENDEQUATION_ADD, BLENDMODE_ONE, BLENDMODE_ONE_MINUS_SRC_ALPHA);

const VERTEX = `
attribute vec2 aPosition;
varying vec2 vUv;
void main(void) {
  vUv = aPosition * vec2(0.5, -0.5) + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

export class ScreenPass {
  constructor(device, name, fragment, transparent = false, vertex = VERTEX) {
    this.device = device;
    this.shader = new Shader(device, ShaderDefinitionUtils.createDefinition(device, {
      name,
      vertexCode: vertex,
      fragmentCode: fragment,
      attributes: { aPosition: SEMANTIC_POSITION },
    }));
    this.pass = new RenderPassShaderQuad(device);
    this.pass.init(null);
    this.pass.shader = this.shader;
    if (transparent) this.pass.blendState = PREMULTIPLIED;
  }

  uniform(name, value) {
    this.device.scope.resolve(name).setValue(value);
  }

  color(name, value) {
    this.uniform(name, hex(value).map((channel) => channel / 255));
  }

  draw() {
    this.pass.render();
  }
}
