# Snowline — architecture

An Alto's-Adventure-style downhill **race** for up to 30 players in a Kahoot-style room.
Static site (GitHub Pages), **p5.js instance mode + plain ES modules, no build step**, same
conventions as the sibling projects `../2d-arcade` and `../spot-on` (look at them for style:
small classes, JSDoc headers, `src/<area>/<File>.js`, DOM/CSS for all UI, canvas only for the world).

`src/contracts.js` is the binding interface document. Read it first. It can change, but only on
purpose: every module depends on it, so a change there updates all its consumers in the same commit and
the commit message says what moved (example: the 30-player change raised `MAX_PLAYERS`, added
`NET_SEND_HZ_CROWDED` and the colour-slot helpers, and touched net, core, render, ui and store together).
Keep it to constants, typedefs and tiny pure helpers.

## Why there is no latency

Every client simulates **only its own rider**, locally, on a course that is a pure function of
`(seed, settings)`. Input is therefore instant. Other players are drawn as interpolated ghosts
from small state messages (12 Hz; 6 Hz with more than 12 humans). Riders never collide. Race time is
counted in simulation ticks from each client's own GO, so network delay cannot change a result.

## Modules and ownership

| Path | Owns | May import |
| --- | --- | --- |
| `src/contracts.js` | constants, typedefs, tiny pure helpers (colour slots) | — |
| `src/math/` | seeded RNG, noise, splines, helpers | — |
| `src/world/Course.js` | `generateCourse(seed, settings)` | math, contracts |
| `src/sim/` | `RiderSim`, `Bot`, net-state codec, sim tunables | world, math, contracts |
| `src/render/` | `Renderer`, `sampleAtmosphere`, particles, weather | math, contracts (reads Course/RiderView only) |
| `src/audio/AudioEngine.js` | procedural WebAudio | contracts |
| `src/net/` | `Transport`, `Room`, clock sync, broker list (`brokers.js`) | contracts |
| `src/store/WinnersStore.js` | hall of fame | contracts |
| `src/ui/` + `index.html` + `style.css` | DOM screens and HUD (pure views with callbacks) | contracts |
| `src/core/Game.js`, `src/main.js` | wiring / state machine | everything |
| `server/gcp-startup.sh` | setup of our own MQTT broker (Mosquitto + Caddy on a GCP VM) | — (not loaded by the site) |
| `dev/` | harness pages for render, UI, audio and network | anything |

Rules
- `world`, `sim`, `math` must run in plain Node (no `window`, no p5) so they can be tested headlessly.
- Only `render` touches p5. Only `net/Transport.js` knows the wire technology. Only `ui` touches the DOM
  (besides the canvas). Modules talk through the shapes in `contracts.js`.
- Determinism: world + sim use only the seeded RNG from `src/math`, never `Math.random()` or time.
- No new dependencies without a reason; anything third-party is vendored into `lib/`.
- Tests and scratch scripts live in `../snowline-tests/` (never inside `snowline/`).

## Flow

`home` → create / join room → `lobby` (code, share link, roster, host settings) → host starts →
`countdown` (synchronised GO) → `racing` → `results` (podium + ranking, winner stored) → back to `lobby`.
A solo "practice" run uses the same path without a Room (optionally with bots).

## Network and room size

- **Brokers** (`src/net/brokers.js`, best first): our own Mosquitto `wss://35-209-53-43.sslip.io` (GCP project
  `snowline-mqtt-84rhg`, e2-micro, Caddy on 443 with a Let's Encrypt certificate, ACL limited to the
  `snowline-q7x4/#` topics), then the public shiftr.io, mosquitto.org and HiveMQ as automatic fallback.
  Creating a room connects to all of them in parallel and keeps the first in the list that answers.
- **Who may use our broker**: Caddy only proxies WebSocket handshakes whose `Origin` is
  `https://danidiaztech.github.io` or `http://localhost` / `http://127.0.0.1` (any port); everything else
  gets 403, so other websites cannot use it (the game itself then falls back to a public broker). A
  non-browser client can forge `Origin`, so this is not authentication. A new domain for the site (a fork,
  a custom domain) must be added to the regexp in `server/gcp-startup.sh` and the script rerun.
- **Room codes**: the first character picks the broker (`alphabetIndex % BROKERS.length`), so every client
  must ship the same list; reordering or adding a broker changes which broker a code points to.
- **Up to 30 humans** (`MAX_PLAYERS`) plus up to 6 bots; rankings and finish lists accept 36 rows.
- **Send rate**: 12 Hz, or `NET_SEND_HZ_CROWDED` (6 Hz) above `CROWDED_PLAYERS` (12) humans, so broker load
  (n·(n−1)·Hz messages/s) stays near 5 k msgs/s with 30 riders. `Ghost` adapts its playback delay to the
  sample spacing it sees (110 ms at 12 Hz, ≈ 215 ms at 6 Hz).
- **Scarves**: a player's `colorIndex` is a slot 0..35 = 12 colours × 3 patterns (solid, stripes, dots);
  use `playerColor()` / `scarfPattern()` / `colorSlot()` from `contracts.js`, never index `PLAYER_COLORS`
  with a `colorIndex` directly. Slots 0-11 are the original solid colours.
- **Rendering**: remote riders off screen are not drawn and their Verlet scarves are not simulated.
- **Server setup**: `server/gcp-startup.sh` is the VM's startup script (rerun it on the VM with
  `sudo google_metadata_script_runner startup`). Debian's Mosquitto 2.0.11 needs the extra loopback
  `listener 1883` or a websockets-only config exits on start.
