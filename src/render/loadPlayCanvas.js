/** Use PlayCanvas by default, with Canvas2D available for comparison or WebGL failure. */
export async function loadPlayCanvas(params) {
  if (params.get('view') === 'canvas') return null;
  try {
    const { PlayCanvasStage } = await import('./PlayCanvasStage.js');
    return new PlayCanvasStage();
  } catch (error) {
    console.info('[Snowline] using Canvas2D rendering:', error.message);
    return null;
  }
}
