# Snowline — architecture

A downhill **race** for up to 12 players. GitHub Pages serves plain ES modules without a build step. PlayCanvas draws sky, terrain, sprite, and weather passes directly into one visible WebGL 2 canvas. The browser frame clock targets 60 FPS. A native Canvas2D layer draws world-space labels and provides the full renderer fallback. Menus and the HUD use HTML and CSS.

`src/contracts.js` is the binding interface document. Read it first. Never change it;
if something is missing, report it back instead.

## Why there is no latency

Every client simulates **only its own rider**, locally, on a course that is a pure function of
`(seed, settings)`. Input is therefore instant. Other players are drawn as interpolated ghosts
from small state messages (12 Hz). Riders never collide. Race time is counted in simulation
ticks from each client's own GO, so network delay cannot change a result.

## Modules and ownership

| Path | Owns | May import |
| --- | --- | --- |
| `src/contracts.js` | constants + typedefs | — |
| `src/math/` | seeded RNG, noise, splines, helpers | — |
| `src/world/Course.js` | `generateCourse(seed, settings)` | math, contracts |
| `src/sim/` | `RiderSim`, `Bot`, net-state codec, sim tunables | world, math, contracts |
| `src/render/` | Camera, atmosphere, PlayCanvas passes, and Canvas2D fallback | math, contracts, vendored PlayCanvas (reads Course/RiderView only) |
| `src/audio/AudioEngine.js` | procedural WebAudio | contracts |
| `src/net/` | `Transport`, `Room`, clock sync | contracts |
| `src/store/WinnersStore.js` | hall of fame | contracts |
| `src/ui/` + `index.html` + `style.css` | DOM screens and HUD (pure views with callbacks) | contracts |
| `src/core/Game.js`, `src/main.js` | wiring / state machine | everything |

Rules
- `world`, `sim`, `math` must run in plain Node (no `window`, no p5) so they can be tested headlessly.
- The bootstrap and renderer own the canvas and frame loop. Only `net/Transport.js` knows the wire technology. UI modules own the rest of the DOM. Modules talk through the shapes in `contracts.js`.
- Determinism: world + sim use only the seeded RNG from `src/math`, never `Math.random()` or time.
- No new dependencies without a reason; anything third-party is vendored into `lib/`.
- Tests and scratch scripts live in `../snowline-tests/` (never inside `snowline/`).

## Flow

`home` → create / join room → `lobby` (code, share link, roster, host settings) → host starts →
`countdown` (synchronised GO) → `racing` → `results` (podium + ranking, winner stored) → back to `lobby`.
A solo "practice" run uses the same path without a Room (optionally with bots).

The entry point loads PlayCanvas in parallel with game setup. Canvas2D can draw immediately. When the WebGL stage is ready, it attaches to the existing renderer and becomes visible after presenting a successful frame. The same camera, renderer state, and race instance continue through the handoff. Auto quality starts a fresh timing sample for the new backend.

The game advances the fixed-step race, handles events, and sends network state before deciding whether to present a frame. Low graphics presents the world and HUD at 30 FPS. The game passes the elapsed presentation time and queued visual events to the renderer on the next draw. Race time stays based on 60 Hz simulation ticks.

The UI passes each keyboard or pointer edge and its browser timestamp to the race. The race consumes queued edges at fixed tick boundaries and preserves a press and release that arrive within the same tick as a one-tick tap.
