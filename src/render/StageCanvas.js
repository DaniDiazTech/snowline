/** Hosts the label layer and the Canvas2D fallback at the current display density. */
export class StageCanvas {
  constructor(parent, width, height, density) {
    this.canvas = document.createElement('canvas');
    this.drawingContext = this.canvas.getContext('2d');
    this.density = density;
    this.resize(width, height);
    parent.append(this.canvas);
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.resizeBuffer();
  }

  pixelDensity(density = this.density) {
    if (this.density !== density) {
      this.density = density;
      this.resizeBuffer();
    }
    return this.density;
  }

  resizeBuffer() {
    const width = Math.max(1, Math.floor(this.width * this.density));
    const height = Math.max(1, Math.floor(this.height * this.density));
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
  }
}
