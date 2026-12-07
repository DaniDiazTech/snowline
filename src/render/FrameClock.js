const FRAME_MS = 1000 / 60;
const HALF_FRAME_MS = FRAME_MS / 2;
const VSYNC_TOLERANCE_MS = 0.6;

/** Keep the deadline independent of the display refresh rate. */
export function animateAt60(draw) {
  let deadline;
  let previous;
  let previousCallback;
  let displayInterval = FRAME_MS;
  let slot = -1;
  function frame(now) {
    requestAnimationFrame(frame);
    const gap = previousCallback === undefined ? FRAME_MS : now - previousCallback;
    previousCallback = now;
    if (gap > 0 && gap < FRAME_MS * 1.6) {
      displayInterval += (gap - displayInterval) * 0.06;
    }

    deadline ??= now;
    const late = now - deadline;
    // Lock to native 60 Hz. Other refresh rates use the nearest available slot.
    const nativeCadence = Math.abs(displayInterval - FRAME_MS) < VSYNC_TOLERANCE_MS && gap >= FRAME_MS * 0.7;
    if (!nativeCadence && late < -HALF_FRAME_MS) return;
    const passed = nativeCadence
      ? Math.max(1, Math.round(gap / FRAME_MS))
      : 1 + Math.floor((late + HALF_FRAME_MS) / FRAME_MS);
    deadline = nativeCadence || late > 4 * FRAME_MS ? now + FRAME_MS : deadline + passed * FRAME_MS;
    slot += passed;
    const elapsed = previous === undefined ? FRAME_MS : now - previous;
    previous = now;
    draw(elapsed, slot);
  }
  requestAnimationFrame(frame);
}
