# Snowline visual direction

Snowline is an illustrated winter traverse. The scenery should read as broad, quiet shapes with moments of warmth from trail markers, cabin windows, and scarves. The attachment references showed how open sky, overlapping ridgelines, and a clean rideable edge communicate speed and scale. Snowline uses those compositional principles with its own snowfields, carved slate, and soft cloud bands.

| Element | Direction |
| --- | --- |
| Light | Pearl and muted lavender at dawn, clear blue by day, amber at golden hour, and cobalt at night. Tint every depth layer from the same atmosphere model. |
| Terrain | One clean snow edge aligned with the collision surface. Broad, curved snow shadows above broken slate. Reserve the sharpest breaks for places with gameplay consequences. |
| Distance | Keep the upper sky mostly open. Lower contrast as layers recede and leave room around the rider and next landing. |
| Rider | Make the stance readable at race scale. Lead with board angle and body weight, then use the scarf to carry momentum and identify the rider. |
| Settlements and forest | Cluster trees in irregular stands, leave exposed snow between them, and place buildings in small groups around the trail. Warm windows and a few human details should carry more weight than repeated props. |
| HUD | Use consistent type and a small set of shapes. Keep race position, time, and immediate hazards readable in portrait and landscape. |

## Terrain implementation

The PlayCanvas renderer shares the existing orthographic camera and terrain sampler. It triangulates only the visible snow surface and leaves the collision gaps open. Cliff faceting and atmospheric tint are visual geometry below the contact edge. The mesh and its vertex buffer belong to the renderer. The simulation remains the authority for course height, gaps, and rider positions.

The ravine walls use broad, broken slate faces with different profiles on either side. Short mineral seams follow world coordinates so they stay put as the camera moves. Contrast fades down into the valley haze. Canvas2D uses the same wall profiles. Checks across 288 generated courses covered 1,612 ravines. Each wall stayed within its half of the gap, and changing the viewport kept the visible profile fixed. Review a wide ravine with `dev/render.html?freeze=1&seed=42&near=chasm&dx=-165&start=day&weather=clear&speed=930`.

The cliff edge passed 486 pixel checks per renderer across day and night, three zoom levels, and race and rescue framing. The Canvas2D probe suppressed the falling particles so a bright flake could pass through the sampled wall without being counted as terrain.

A 240-frame High review with twelve riders approaching a wide ravine averaged 59.5 FPS after the change, compared with 60.0 before. The p95 frame interval changed from 16.7 to 16.8 ms. A full seven-rider fog sprint in emulated portrait WebKit averaged 30.0 FPS on Low with 60.0 Hz simulation, and all seven finish times matched the prior run.

The sky, terrain, sprite, and weather passes draw directly into one visible WebGL canvas. Draws behind the snow and on the riding line are batched separately so the snow covers foundations and distant foliage. The same orthographic view feeds the passes. The renderer requests multisampling from the browser to smooth sprite edges. A transparent Canvas2D layer draws labels above the world and takes over world rendering if WebGL is unavailable.

The sky mesh ends just below the sampled snow edge, leaving a margin for antialiasing. It keeps full-height coverage through chasms. The sky shader shades the first opaque silhouette it encounters, and deep snow and slate skip surface details once their contribution has faded. Both changes reuse the existing terrain samples and palette.

Sparse wind-carved rims give the open snowfields a shallow crest and a leeward shadow. Their position, size, and tilt come from the course seed and world position, so they stay fixed during camera movement. They fade before the riding edge and use the existing snow palette at each time of day.

The first acceptance pass measured the interpolated snow edge at quarter points along each visible segment near a chasm on seeds 7, 42, and 113. The maximum observed deviation was 0.026 CSS pixels. None of the sampled snow segments crossed a chasm. This is scene coverage, not an exhaustive bound on every generated course.

## Rider illustration

Cut-panel jackets, tinted goggles, layered bindings, and three kinds of headwear use a rider’s scarf color as the primary cue. The sprite pass takes the shared animated joints and board transform. Each scarf follows its existing cloth chain with a bright face, shaded underside, and split hem. When a rider projects to less than 25 CSS pixels, the board's top edge, jacket, and scarf gradually gain weight and contrast. The binding positions and board contact stay fixed. Takeoff powder uses soft elongated clouds and occasional angular flakes. PlayCanvas draws the shield, hovering feathers, and rescue balloon around the existing racer state. Sloping cloth panels, basket slats, and burner light make the rescue readable before the rider is set down.

The rider lowers their hips into a rising slope and extends off the lip. The flip pulls the knees in, then opens the stance and turns the head toward the landing. A heavy touchdown brings the hips down quickly, followed by a slower rise. On rails, the arms counter the board's pitch. After a fall, the rider braces behind the bindings and gets up through a crouch. The shared pose eases the hip, shoulder and hand positions before solving the elbows and knees, so the limbs keep their proportions and both boots stay planted. The Canvas2D fallback uses the same pose.

The scarf length eases as the rider gains speed or loses momentum. The cloth uses the actual collision surface at chasms and on snow, and the painted ribbon shares the same two faces and striped hem in PlayCanvas and Canvas2D. A check over 26,186 sampled frames across five seeded races at 30 and 60 FPS found no scarf vertices or edge midpoints below the snow. The longest link fell from 4.45 times its target length to 1.18 times. A twelve-rider desktop comparison averaged 60.0 FPS before and after in both renderers. A full seven-rider Low sprint in emulated iPhone WebKit checked 13,846 rider scarf states and averaged 30.0 FPS at 60.0 Hz simulation, with all finish times matching the baseline. Review the landing with `dev/render.html?freeze=1&seed=42&scen=flip&ramp=0&hold=560&speed=820&at=land:230&start=dawn&weather=clear&camzoom=1.65`.

On descent, the rider extends toward the projected contact and carries the balancing arm position into touchdown. The pose reads the slope ahead from the render view. Boost streaks flare behind the rider, leaving the board and shoulders visible as the knees compress. Across 38 landings on five seeded courses, the mean of the larger hand movement at the contact frame fell from 5.01 to 1.30 pose units at 60 FPS and from 7.56 to 2.65 at 30 FPS. Finish ticks matched in each replay. Review a backflip landing with `dev/render.html?freeze=1&seed=42&scen=flip&ramp=0&hold=560&speed=820&at=land:0&start=dawn&weather=snow`.

A 240-frame desktop review at High with twelve riders and repeated boost bursts averaged 60.0 FPS with a 16.8 ms p95 frame interval before and after the changes. A full seven-rider fog sprint in emulated portrait WebKit averaged 30.0 FPS on Low at 60.0 Hz simulation. The p95 frame interval was 35.0 ms with one gap above 50 ms, and the finish times matched the previous run.

On a raised grind line, the rider compresses on contact, then opens the arms to balance. The board center stays on the sampled line, and the sparks are thrown back from that same point across bunting cables and roofs. The flags lift as the followed rider passes, then settle without changing the rope's shape. Twelve seeded cable and roof replays at 30 and 60 FPS checked board contact and spark direction. A seven-rider Low sprint in emulated iPhone WebKit averaged 30.0 FPS at 60.0 Hz simulation, with all finish times matching the baseline. Review a cable catch with `dev/render.html?freeze=1&seed=7&scen=grind&line=0&at=grind:90&start=golden&weather=clear&camzoom=1.5`.

As the rescue balloon nears the far slope, the rider keeps one glove on the rope, brings the board parallel to the snow, and reaches out with the other arm. The released balloon begins drifting from the last tethered basket position. Across 12 rescues at each presentation rate, the mean basket movement on the first free frame fell from 38.4 to 2.2 world pixels at 60 FPS and from 35.2 to 4.3 at 30 FPS. A real rescue on seed 42 kept the balloon in frame on desktop, portrait, and landscape, including when following another rider. A full seven-rider Low storm sprint in emulated iPhone WebKit rendered 180 rescue rider frames at 30.0 FPS with 60.0 Hz simulation, a 35.0 ms p95 interval, and no gaps over 50 ms. All finish times matched the baseline. Review the approach with `dev/render.html?freeze=1&seed=42&length=sprint&near=chasm&mode=rescue&ru=2810&warm=3300&start=dawn&weather=clear`.

After a crash, the rider keeps tumbling while airborne, braces a glove in the snow during the slide, and brings their weight back over the board before control returns. Sliding powder starts at snow contact and thins as the rider rises. Both renderers use the same pose. In four seeded obstacle replays the mean peak head movement relative to the board around the return to control fell from 8.18 to 1.07 world pixels per frame at 60 FPS, and from 14.29 to 2.07 at 30 FPS. The unshielded log replay returned control after the original 66 physics ticks. A full seven-rider Low sprint in emulated iPhone WebKit rendered 132 crashed rider frames, including 20 during the rise, at 30.0 FPS and 60.0 Hz simulation. All finish times matched the baseline. Review the transition with `dev/render.html?freeze=1&seed=7&x=7840&start=golden&mode=crashslide&ct=950&camzoom=2.35&dpr=1`.

The followed rider leaves a short groove with a shaded cut and a bright rim in snow. Ice takes a thinner scratch. The groove follows the course surface and breaks at jumps, chasms, feather hover, and changes of the rider being watched. Landing pressure only affects marks laid down after contact. Continuous powder starts at the board's tail and stops while the feather lifts the board. Review the effect with `dev/render.html?freeze=1&seed=7&start=night&weather=snow&mode=land&x=7840&lt=250&impact=0.78&speed=780&camzoom=1.65`.

The powder trail now responds to slope curvature and speed. The board leaves a wider groove and throws fuller spray when the slope compresses under it. The trail thins over a crest, and the powder sits behind the rider in both renderers. Each rider carries their own emission rate. Matched-speed test curves emitted 213 particles under compression, 134 on a constant slope, and 74 over a crest in two seconds at both 30 and 60 FPS. Across 6,456 approach and run-out samples near chasm lips, no powder spawned inside the gap. The feather-hover control matched pixel for pixel. Review a loaded descent with `dev/render.html?freeze=1&seed=42&x=25276&speed=910&start=dusk&weather=clear&camzoom=1.9`.

The 240-frame desktop sample with twelve riders stayed at 60.0 FPS on High before and after, with a 16.7 ms p95 frame interval. The particle pool held 63 live particles at the end of the sample, down from 108 in the previous build.

The full seven-rider seed 113 dawn sprint presented carving powder on 1,573 frames. Emulated landscape iPhone WebKit averaged 30.0 FPS on Low at 60.0 Hz simulation, with a 35.0 ms p95 frame interval and no gaps over 50 ms. All finish times matched the offline race.

Landing powder now spreads along the slope behind the rider, with a few smaller crystals thrown higher on hard or sketchy touches. The spray begins close to the actual snow and fades as it returns to it. Ice keeps its chip effect. Checks at 505 seeded landing sites verified the spray's origin and how it scales with impact. The ice and ordinary carving control images matched pixel for pixel. A twelve-rider High comparison on the test Mac with repeated landing bursts averaged 60.0 FPS before and after over 240 frames. A full seven-rider Low storm sprint in emulated iPhone WebKit drew landing powder in 92 frames and averaged 30.0 FPS at 60.0 Hz simulation. All finish times matched the baseline. Review the powder with `dev/render.html?freeze=1&seed=42&scen=flip&ramp=0&hold=560&speed=820&at=land:140&start=dawn&weather=clear&camzoom=1.7`.

A moving 12-rider High benchmark on the Mac averaged 59.0 FPS before and after the track change, with a 16.8 ms p95 frame interval in both 240-frame samples. A seven-rider Low sprint in emulated portrait WebKit averaged 30.0 FPS at 60.0 Hz simulation, with a 36.0 ms p95 interval and two gaps above 50 ms. All finish times matched the earlier sprint. The track probe found no segments left in air or with endpoints off the sampled surface.

Rider shadows soften and spread as the board rises. They darken and tighten at touchdown, with the strongest cue under the followed rider. Both renderers clip the shadow to the sampled snow and leave ravines open. A replay of the seed 42 ravine jump checked the shadow triangles at takeoff and landing and found no shadow inside the gap. A twelve-rider High comparison over 240 frames averaged 60.0 FPS before and after the change on the test Mac. Review the descent with `dev/render.html?freeze=1&seed=42&scen=flip&ramp=0&hold=560&speed=820&at=land:-150&start=dawn&weather=clear&camzoom=1.4`.

On Low in emulated portrait WebKit, the seven-rider dusk storm sprint averaged 30.0 FPS at 60.0 Hz simulation. The p95 interval was 35.0 ms with one gap over 50 ms. All seven finish times matched the pre-shadow run.

The before-and-after head-motion check ran full bot races on seeds 7, 42, and 113 at 60 steps per second with the Canvas2D painter stubbed. The 99th-percentile change in head velocity relative to the board fell from 1.97, 2.55, and 1.50 to 1.48, 2.29, and 1.28 CSS px per frame squared at the test scale. The largest sampled board penetration rounded to 0.87 CSS pixels. A separate replay checked binding positions and limb lengths at 30 and 60 FPS.

The camera eases toward the vertical framing target as the board catches a rail or lands. It follows the rider's ordinary horizontal movement and absorbs the short position step at a respawn. Spectating glides between riders. In five full bot-race replays at 30 and 60 FPS, the peak change in the vertical camera step fell by 64–83%. Finish times and the fifth percentile of forward visibility matched the previous camera in all five cases.

When the slope drops steeply, the camera lowers its aim to show the run-out while keeping the rider clear of the HUD. It also zooms out sooner when acceleration shortens the view ahead. Across eight classic-course replays at 734 × 343 and 30 FPS, the terrain sample roughly one second ahead fell below 96% of the landscape frame in 255 of 17,797 approach frames, down from 2,944. At 393 × 659 and 60 FPS, portrait frames with less than 0.95 seconds of horizontal lead dropped from 2,779 to 857. The rider stayed between 21.5% and 76.5% of the screen height in every sampled ground, air, and grind frame. The quicker framing increased the average 99th-percentile vertical camera acceleration on landscape from 2.64 to 3.16 screen pixels per frame squared.

Review the ravine in landscape with `dev/render.html?freeze=1&dpr=1&length=classic&seed=113&x=18414&speed=801&start=dawn&weather=clear`. A full seven-rider Low storm sprint in emulated iPhone landscape WebKit averaged 30.0 FPS at 60.0 Hz simulation, with a 35.0 ms p95 frame interval and zero gaps over 50 ms. All seven finish times matched the baseline.

The twelve scarf colors map to twelve combinations of three headwear shapes and four hem patterns. The same kit follows each rider into the Canvas2D view. A small cream chevron identifies the local or followed rider when the pack closes in.

Nameplates use the animated rider positions. The layout reserves space for riders, the local chevron, and upcoming obstacles and chasm lips. It gives priority to nearby riders and keeps a little continuity as two riders trade places. Four names can appear on a narrow viewport and up to six on a wide viewport. A fine line keeps a raised or shifted plate tied to its rider. Off-screen names and gap times use the same plate style. Each edge has room for one marker, placed clear of the visible pack and course cues. Rider colors and kit patterns carry the rest of the pack.

One emulated portrait sprint used the game as host and eleven local-network clients driven by the normal race simulation. The host saw eleven live remote rider streams, twelve distinct colors, twelve progress markers, and twelve finishers in the standings. At the start, the countdown sits above the pack and names appear as racing begins. The local chevron stays visible through the countdown when the riders are close.

The start gate uses the finish arch's snow-capped timber and brass trim. Three lamps in the cloth count down with the HUD, turn green at GO, then return to their unlit faces. Both renderers draw the same geometry and cues. The HUD shows one numeral at a time. A twelve-rider portrait start checked the four active cues against the HUD across 234 frames and confirmed the GO badge cleared the rider and nameplates. On landscape screens the badge shifts right to leave the lamps visible. A full seven-rider storm sprint on Low in emulated landscape WebKit averaged 30.0 FPS at 60.0 Hz simulation, with a 35.0 ms p95 frame interval and two gaps over 50 ms. Every finish time matched the baseline. Review the amber lamps with `dev/render.html?freeze=1&seed=113&near=startGate&dx=-55&mode=idle&speed=0&start=golden&weather=clear&signal=2`.

An online sprint used the live shiftr MQTT broker and served the current build from a local `/snowline/` path. A portrait Chromium host on High and a landscape iPhone WebKit guest on Low rendered eleven remote riders each. Ten additional clients ran the same race simulation. All twelve finished and received identical standings. The browser clocks placed GO 3.2 ms apart, and both browsers entered the rematch countdown.

During a network interruption, the race HUD shows a persistent reconnect notice beneath the progress bar, leaving the bar and race announcements visible. Local riding and course progress continue. Live place and gaps reappear once the connection has fresh rider positions. Preview the status row on a narrow viewport with `dev/ui.html?shot=1&screen=hud&bg=night&conn=offline`.

In a twelve-rider online storm sprint on seed 1421494023, the landscape WebKit guest lost its live MQTT socket for about six seconds and kept riding. Eleven rider streams resumed. Every client received the same standings with twelve finishers, and both rendered browsers entered the rematch countdown. The portrait Chromium host averaged 60.0 FPS on High with a 17.7 ms p95 frame interval. The emulated landscape iPhone guest averaged 30.0 FPS on Low with a 35.0 ms p95 interval and one gap over 50 ms. Both simulated at 60.0 Hz. Separate layout checks covered desktop, portrait and landscape iPhone viewports, and 320 CSS pixel portrait with reduced motion.

## Scenery and course features

The start uses a composed opening in both renderers. Two uneven spruce stands frame the gate, a low trail lamp leads toward the first descent, and the snow around the first kicker stays open so the takeoff flag and coin arc read against the landscape. The stands vary with the course seed. A check across 288 courses found their silhouettes clear of the gate and first kicker and matched the previous scenery beyond the opening. The before-and-after captures on seed 2 showed the full gate silhouette against the mountains. Review dawn with `dev/render.html?freeze=1&seed=2&x=0&mode=idle&speed=0&signal=3&start=dawn&weather=clear` and the first kicker with `dev/render.html?freeze=1&seed=7&x=1098&speed=860&start=dusk&weather=snow`. A full seven-rider High sprint through a storm averaged 60.0 FPS on the test Mac, with a 17.5 ms p95 interval and no gaps over 50 ms. All finish times matched the baseline.

Spruce stands alternate mature trees, saplings, and open snow. Village groups use varied cabin roofs and timber fronts around a bellhouse, lantern, or stone viaduct. Glacial shelves, narrow seracs, split ridges, and icefalls give exposed passages distinct silhouettes. Adjacent glaciers in a ridge use different profiles. The mountains open up behind the villages and rise higher near the ice, with the relief and distant treeline blending over zone boundaries. Foundations extend below the snow so the terrain masks them.

At forest edges, small spruces step out into the clearing and the nearest trees inside the forest sit lower against the mountains. On the approach to a village, lamps lead toward the roofs before the first buildings come into view. The seeded placement leaves space around features, pickups, and landmarks. Across 288 courses, the review checked 1,051 edge saplings and 512 approach lamps for course-feature clearance, and verified that the Canvas2D placements repeated the previous layout. Review the dawn forest at `dev/render.html?freeze=1&seed=7&x=10095&start=dawn&weather=clear&speed=890` and the village at night at `dev/render.html?freeze=1&seed=7&x=17240&start=night&weather=snow&speed=830`. A full seven-rider High storm sprint passed both edges at 60.0 FPS on the test Mac, with a 17.9 ms p95 frame interval and no gaps over 50 ms. All finish times matched the baseline.

Village windows, trail lamps, and the finish arch cast small pools of amber light on the snow after dark. The light follows the sampled slope and breaks at chasms. It is drawn below the riders, tracks, and pickups. PlayCanvas shades strips along the sampled surface, and Canvas2D clips soft gradients to the same snow edge. The initial window-lighting comparison in daylight matched pixel for pixel. Review the village with `dev/render.html?freeze=1&seed=7&near=bellhouse&dx=-190&start=night&weather=clear&speed=870`.

Soft contact shadows anchor the gate posts, conifers, and cabin foundations to the snow. The shadows follow the sampled slope and stay on the same side of a ravine as their source. Foreground trees use the same depth offset as their artwork. Fog softens the shadows, and warm pools from lamps and windows draw over them at night. Review the layered trees with `dev/render.html?freeze=1&seed=7&x=11085&start=day&weather=clear&speed=850`.

The shadow placement check covered 408 ravines in 1,224 desktop, portrait, and landscape views on 72 seeded courses. Shadows anchored on the banks added no triangles inside the gaps. Two twelve-rider desktop samples presented at 60.0 FPS on High. Mean CPU draw time rose from 0.61 to 0.68 ms in the forest and from 0.55 to 0.67 ms in the village. A full seven-rider portrait WebKit sprint on Low averaged 30.0 FPS at 60.0 Hz simulation. Its 35.0 ms p95 frame interval included six gaps over 50 ms. All seven finish times matched the baseline.

The snow-light placement check covered 3,765 desktop, portrait, and landscape views across 96 courses. Two 240-frame desktop reviews with twelve riders averaged 60.0 FPS on High in the village and at the stormy finish, with p95 frame intervals of 16.8 and 16.7 ms. A full seven-rider night storm sprint in emulated portrait WebKit averaged 30.0 FPS on Low at 60.0 Hz simulation. The p95 frame interval was 36.0 ms, and all finish times matched the previous sprint.

Grindable roofs sit above timber galleries with stone foundations, differently lit windows, and doorways that warm the snow at night. The outer snow edge follows the existing grind line from end to end. PlayCanvas and Canvas2D share the gallery geometry. A check of 279 roofs across 576 generated courses found the painted edge and the grind line matched to floating-point precision. Review the village at night with `dev/render.html?freeze=1&seed=18&length=classic&x=13220&start=night&weather=snow&camzoom=1.13`.

The snowy village with twelve riders stayed at 60.0 FPS on High before and after the change in 240-frame Chrome samples on the test Mac. The p95 frame interval was 16.8 ms and mean CPU draw time rose from 0.68 to 0.74 ms. A scene without roofs matched pixel for pixel. A seeded race replay checked 119 visible roof-grind poses on desktop and in emulated phone portrait and landscape. The board center sat on the grind line in every sample.

A full seven-rider night fog sprint on seed 34 recorded two local roof catches and 35 visible grind poses. Every sampled board center sat on the roof edge. Emulated portrait iPhone WebKit averaged 30.0 FPS on Low at 60.0 Hz simulation, with a 35.0 ms p95 interval and zero gaps over 50 ms. Finish times matched the offline race. Recreate the run with `?net=local&auto=0.8&seed=34&length=sprint&startTime=night&weather=fog&bots=6` and start **Practice solo**.

PlayCanvas composes the added scenery from the existing seed, zone boundaries, terrain, and fixed course features. Building and ice placements keep clear of chasm lips, start and finish gates, and course markers. Viaducts sit in a low-contrast background layer beside the village groups, leaving their arches visible and the rideable snow line clear. Canvas2D shares the composed opening and uses the original small buildings and vegetation beyond it. Thirty generated courses across the three lengths repeated the same placements in a seeded replay.

Village viaducts have four masonry profiles with two to four arch openings, stone ribs, snow along the parapet, and end walls that step into the slope. The far ridges remain visible through the arches. PlayCanvas and Canvas2D share the artwork. The Canvas2D view includes a viaduct where its footprint clears nearby buildings in that renderer's village layout. Across 576 courses, all 2,101 PlayCanvas placements matched their previous anchors and stayed more than 105 world pixels from the nearest chasm. The Canvas2D layout used 1,489 of those sites. Review the two-span bridge at `dev/render.html?freeze=1&seed=5&length=sprint&x=6420&start=dawn&weather=clear&camzoom=1.12`.

A 240-frame desktop village check with twelve riders averaged 60.0 FPS on High before and after, with a 16.8 ms p95 frame interval. In the seven-rider seed 34 fog sprint, the first and second viaducts were in frame for 54 and 52 presentations. Emulated landscape iPhone WebKit averaged 30.0 FPS on Low at 60.0 Hz simulation, with a 35.0 ms p95 frame interval and no gaps over 50 ms. Finish times matched the offline race.

The glacier silhouette review sampled eighteen evenly spaced course positions across sprint, classic, and marathon, plus six glacier approaches and two portrait views. A separate deterministic comparison covered all 281 glaciers across 60 generated courses. The position and scale of each landmark stayed the same as its profile varied.

The four glacier forms use broad blue faces, narrow fractures, and sloping bands of compressed ice. Snow gathers along gentler shoulders, while deeper ice has a cooler tint. The larger planes stay legible at race distance. The art stays behind the rideable snow and uses the same course anchors. Checks across 454 landmarks on 96 courses verified repeatable geometry in day and night palettes. Review the split ridge in `dev/render.html?freeze=1&seed=42&x=10782&start=day&weather=clear&speed=850`.

A 240-frame desktop ridge review with twelve riders averaged 60.0 FPS on High. The p95 frame interval went from 16.7 to 16.8 ms. A full seven-rider dusk storm sprint in emulated portrait WebKit averaged 30.0 FPS on Low at 60.0 Hz simulation, with a 35.0 ms p95 frame interval. All finish times matched the preceding sprint.

PlayCanvas draws the ramps, obstacles, pickups, and exposed grind surfaces. The ramp and bunting art sample the riding surface and rope definitions used by the simulation. Destroyed obstacles and collected pickups use the same consumed set as the Canvas2D path. A spent campfire keeps its stones and loses its flames and glow. Distance markers use a small engraved alphabet on the GPU. Overtake ribbons, flying magnet coins, and impact rings share the sprite pass. The fixed-step race still supplies all triggers and collision geometry.

Shield impacts throw debris from the original obstacle's footprint. Logs split into long splinters, snowmen break into packed snow and a tumbling hat, and rocks and ice leave angular fragments. Solid pieces bounce against the sampled slope, come to rest, and fade. An unshielded crash throws powder around the rider and leaves the obstacle intact. Review a log impact with `dev/render.html?freeze=1&seed=113&x=17714.64&speed=530&event=smash&evframes=16&shield=1&start=golden&weather=clear&camzoom=1.45`.

Seeded rider simulations verified shield and unshielded hits against logs, snowmen, rocks, and spikes. The 12-rider desktop stress scene averaged 60.0 FPS with nine repeated impacts and a 16.7 ms p95 frame interval before and after the change. The full seven-rider portrait sprint matched its earlier finish times at 30.0 FPS on Low, with one presentation gap over 50 ms.

Campfire flames and embers lean with the wind. The stone ring follows the slope and stays after a shielded rider scatters the fuel. Glowing coals bounce, settle, and darken as the ash spreads. An unshielded rider crashes and leaves the fire burning. PlayCanvas and Canvas2D use the same shapes and fragments. Twenty shielded and unshielded collision replays at 30 and 60 FPS checked debris placement and settling across five fires. Review the impact with `dev/render.html?freeze=1&seed=7&x=24509.31&speed=530&event=smash&evframes=11&shield=1&start=dusk&weather=snow&camzoom=1.8`.

In the seed 12 storm sprint, the local rider broke through a campfire during a boost and all seven riders finished. Emulated portrait iPhone WebKit averaged 30.0 FPS on Low at 60.0 Hz simulation, with a 35.0 ms p95 frame interval and zero gaps over 50 ms. Finish times and rider statistics matched the offline race.

Freestanding kickers and chasm run-ups use the same packed-snow faces and timber edge in PlayCanvas and Canvas2D. A short yellow pennant marks the approach. Warmer chevrons lead to the taller takeoff pennant, and the timber ends at the generated lip. The rider-label clearance includes the takeoff pennant. Across 1,652 ramps generated from 192 courses, the largest midpoint deviation between the drawn face and the sampled course surface was 0.394 world pixels. Review a freestanding kicker with `dev/render.html?freeze=1&seed=42&mode=flip&ramp=2&pop=840&ft=-180&camzoom=1.22&start=dusk&weather=snow`.

Ground ice uses a frosted edge over a blue face and a deeper, irregular lower layer. The ice tapers at both ends and stays inside the rideable patch. PlayCanvas and Canvas2D share the geometry. A board riding or landing on ice throws short-lived angular chips. The snow keeps its powder. Across 70 ice patches found in 384 generated courses, the largest sampled deviation between the drawn top edge and the course surface was 0.006 world pixels. Review the approach with `dev/render.html?freeze=1&seed=2&near=ice&dx=-225&start=day&weather=clear&speed=1020`.

The 12-rider desktop ice review averaged 60.0 FPS before and after the change, with a 16.7 ms p95 frame interval in both short samples. A full seven-rider storm sprint in emulated portrait WebKit kept the same finish times. The local rider laid down 25 ice-grind track updates and emitted 120 ice chips on the crossing. Low quality averaged 30.0 FPS at a 60.0 Hz simulation rate, with one presentation gap over 50 ms.

The finish arch centers its checkered cloth and confetti on the timing line. The timber posts sit on independent terrain samples, and the cloth can tilt slightly on steep finishes. PlayCanvas and Canvas2D share the arch artwork. The distant beacon sits to the right and recedes as the riders approach, leaving the lantern-lit gate readable in front. Verify the approach in `dev/render.html?freeze=1&seed=113&length=sprint&near=finishArch&dx=-110&speed=950&start=dusk&weather=snow&ghosts=7`. The post and cloth geometry was checked across 192 courses and all three race lengths. The painted stripe follows the sampled snow under the arch. Its two checker columns meet at the timing coordinate, and the rows fade into the snow. A geometry check across 192 courses and four view scales measured a maximum 0.019 CSS pixel difference from the underlying course.

## Atmosphere and weather

The mountain ranges use asymmetric summits and shoulders with distinct heights and widths. The farthest range reads as a quiet silhouette. Middle and near ridges add broad shaded faces and broken rock seams, with contrast falling into the valley haze. The earlier fine texture drew attention across all three distances. The revised layering gives the rider, coin arcs, and village roofs clearer silhouettes at dawn, at night, and in fog.

The nearer two ranges have a continuous summit shadow above the snow line. Low spurs and narrower seams expose slate where the snow thins. The distant range stays a single silhouette, and valley haze softens the exposed faces. The shading is anchored to the parallax ranges so it moves with them. It uses two noise samples for the snow line and slate. Review the daylight ridge with `dev/render.html?freeze=1&seed=42&x=12527&start=day&weather=clear&speed=870` and the golden-hour ravine with `dev/render.html?freeze=1&seed=186&length=classic&x=21027&start=golden&weather=clear&speed=900`.

Seven before-and-after captures covered dawn, daylight, golden hour, fog, night, storm, and portrait snowfall. GPU timer queries on the test Mac measured the complete backdrop at 1.79 to 1.85 ms at the daylight ridge and 1.93 to 1.89 ms at the golden-hour ravine. Each value averages the median from two alternating runs with twelve riders on High at 1280 × 720 and DPR 1. The revised scenes presented 59.4 to 60.0 FPS in those samples.

The seven-rider seed 113 dawn sprint in emulated portrait WebKit presented at 30.0 FPS on Low at 60.0 Hz simulation. The p95 frame interval was 35.0 ms, with five gaps over 50 ms. All finish times matched the baseline.

The sky shader resolves the sun and moon, lit cloud bands, stars, the distant forest, and the finish beacon against the existing day and weather palette. Wind-driven flakes use three depths. Storms bring two overlapping cloud banks that drift at different speeds and leave the valley open beneath them. Lightning lights the nearby sky with a softer ambient lift. Reduced effects keeps the clouds and a faint distant bolt. The storm banks follow the existing weather fade so they can build and disperse during a race.

The sun and moon ease through the horizon and fade as they sink. The moon's halo stays cool through the warm part of twilight, and fog softens both discs. PlayCanvas and Canvas2D use the same positions and visibility. A replay sampled 444,090 points across 90 combinations of course length, starting light, and weather. Both bodies stayed invisible during all 255 off-screen path wraps. An isolated Canvas2D halo check over the former cutoff matched pixel for pixel across adjacent frames. Review the twilight composition with `dev/render.html?freeze=1&seed=7&length=sprint&x=9390&start=dusk&weather=clear&t=49000`.

Dawn and dusk cast a localized glow through the high clouds and distant ridges. Its center follows the low sun, lingers at the horizon after sunset, and fades into night. Fog broadens the light and storms soften it. Near ridges receive less light than far ridges, and the glow stays behind the rideable snow. Canvas2D shades the upper valley within the ridge silhouettes. A replay sampled 1,620,225 viewport frames across 75 combinations of race length, starting light, and weather. The glow stayed off in full daylight and deep night, and the highest change in strength between 60 FPS samples was 0.0038 on a 0–1 scale. Desktop day and night controls matched pixel for pixel. Review the dusk ravine with `dev/render.html?freeze=1&seed=186&length=classic&x=21027&start=dusk&weather=clear`.

A 240-frame desktop dusk review with twelve riders averaged 60.0 FPS on High before and after, with a 16.7 ms p95 frame interval. In the seven-rider seed 113 dawn sprint, the glow was present for 1,511 presentations and then faded out. Emulated portrait iPhone WebKit averaged 30.0 FPS on Low at 60.0 Hz simulation, with a 36.0 ms p95 frame interval and no gaps over 50 ms. All finish times matched the offline race.

A 240-frame Mac twilight review with twelve riders averaged 60.0 FPS on High. A full seven-rider dusk sprint in emulated portrait WebKit averaged 30.0 FPS on Low at 60.0 Hz simulation, with a 35.0 ms p95 frame interval and one gap over 50 ms. All finish times matched the preceding run.

Storms and stronger snowfall lift narrow ribbons of powder off the snow. They move with the prevailing wind, take their tilt from the slope, and loosen as they drift. The ribbons fade before ravine lips and draw beneath track marks, riders, and course markers. Sheltered stretches and Low quality use a lighter effect. The clear-weather and reduced-effects controls matched pixel for pixel. A placement check covered 97,632 views across 192 seeded courses in three viewport shapes and found no ribbon crossing a ravine. A 240-frame, twelve-rider storm comparison held 60.0 FPS before and after on the test Mac. A full seven-rider storm sprint on Low in emulated iPhone WebKit rendered the effect in 1,726 frames and averaged 30.0 FPS at 60.0 Hz simulation. All finish times matched the baseline. Review the ridge with `dev/render.html?freeze=1&seed=42&x=12527&start=dawn&weather=storm&t=7500&speed=850`.

Two seeded layers of surface mist drift down the course behind the rideable snow and nearby scenery. Their height follows the slope and eases into ravines between the two lips. Pickups, riders, and takeoff flags keep their contrast. PlayCanvas and Canvas2D use the same bank positions and weather palette. Low skips ambient mist and keeps the banks when the weather is foggy. A placement replay checked 16,170 ravine views over 192 generated courses and the mock course in desktop, portrait, and landscape layouts. Review the dusk approach with `dev/render.html?freeze=1&seed=7&x=9390&start=dusk&weather=fog&t=23000&speed=930&ghosts=5&spread=70`.

A 240-frame High-quality fog review on the Mac with twelve riders averaged 60.0 FPS with a 16.8 ms p95 frame interval before and after the new mist. A seven-rider fog sprint on seed 113 in emulated portrait iPhone WebKit averaged 30.0 FPS on Low with a 35.0 ms p95 frame interval, zero gaps over 50 ms, and a 60.0 Hz simulation rate. All seven finish times matched the same sprint in storm weather.

Precipitation uses instanced quads on the shared PlayCanvas device. The vertex shader locates seeded flakes in three moving grids and skips empty cells. The fragment shader shades each flake's small footprint. Storm streaks can extend across cell boundaries, and the screen effects pass still applies the lightning and vignette over the precipitation.

When the picture only needs edge shading, the screen-effects pass leaves the transparent centre out of the draw, covering about 73% of the viewport. It skips screen effects entirely when none are visible. Lightning and the boost pulse still use the full viewport, and speed streaks skip shader calculations outside their visible bounds. Across nineteen paired captures, every RGB channel was within one level on a 0–255 scale. The Low, lightning, and sampled boost-burst pairs matched pixel for pixel.

GPU timer queries with twelve riders measured the combined weather and screen-effects pass at 2.34 to 2.26 ms on High in the snowy forest and 0.97 to 0.88 ms on Low at the stormy finish. A continuous-boost run at that finish measured about 1.03 ms on both builds. Each value averages the median from two runs per build on the test Mac.

A full seven-rider night-storm sprint in emulated portrait WebKit averaged 30.0 FPS on Low at 60.0 Hz simulation. Snow rendered on all 1,854 frames. The game omitted the screen-effects draw on 354 frames and drew only the edges on 56 more. The p95 frame interval was 35.0 ms with two gaps over 50 ms, and all seven finish times matched the previous sprint.

The night and fog reviews exposed a continuous treeline and thin vertical streaks below the crowns. The PlayCanvas backdrop now places two wooded hills at different parallax depths. Crown height only changes the silhouette. Broad folds shade the hills, and the farther one is lighter in the valley haze. Each hill has stretches of open slope between clustered stands. Review the trees beyond the near lip with `dev/render.html?freeze=1&seed=7&x=9390&start=dusk&weather=fog&t=23000&speed=930`.

GPU timer queries on the test Mac measured the backdrop at about 1.36 to 1.37 ms in the snowy forest and 1.33 to 1.36 ms at the snowy finish. Each value averages the median from two runs at 1280 × 720 and DPR 1 with twelve riders. A separate 240-frame run at normal display timing averaged 60.0 FPS on High in the forest. The seven-rider fog sprint in emulated portrait WebKit averaged 30.0 FPS on Low with a 35.0 ms p95 frame interval and one gap over 50 ms. Its 60.0 Hz simulation produced the same finish times as the previous sprint.

The boost review showed streaks across most of the frame. Speed effects now stay in the rider’s wake. The same sampled race clock drives the PlayCanvas and Canvas2D renderers.

Near-camera spruces use three staggered branch profiles. Their spacing comes from the course seed, and forests admit more of them than settlements or exposed ridges. They fade before reaching riders, hazards, and nearby pickups. PlayCanvas draws the feathered silhouettes as sprite geometry, and Canvas2D uses the same profiles for its soft masks. Both paths draw snowfall in front of the spruces. A placement check covered 20,430 views across the three race lengths and desktop, portrait, and landscape layouts. Half the views included an eleven-rider pack around the local rider.

A full seven-rider High sprint through a storm averaged 60.0 FPS on the Mac, with an 18.4 ms p95 interval and zero gaps over 50 ms. The foreground was visible during 174 rendered frames, and all finish times matched the earlier sprint. Reproduce a foreground tree on the slope with `dev/render.html?freeze=1&seed=42&x=5380&speed=870&start=dawn&weather=fog&quality=high`.

## Race interface

The title sits over the live mountain. A soft violet scrim keeps the cream wordmark readable across the day cycle. Menu panels use warm snow and clay by day and slate and apricot at night. The scarf picker displays the selected color and switches to two rows in portrait. The lobby emphasizes the room code, QR, and occupied rider slots. A compact countdown leaves room around the starting line, and podium blocks carry each finisher’s name and time. Awards appear in two columns on phones. The ranking and its actions scroll together on small screens. A Hall of Fame save updates its status without rebuilding the podium or ranking.

In a race, the nearest-rider gaps have their own readouts under the timer, with room for both times even when names are long. The portrait progress track sits below those readouts for the whole race. On the label canvas, rider names, pointer lines, and off-screen arrows avoid the occupied HUD rectangles. The browser remeasures the rectangles when the layout changes, so positioning labels does not require a DOM read on every rendered frame.

Tricks and crash reasons appear above the speedometer, away from the course preview, rankings, and countdown. The shortest layouts show the latest event, short landscape layouts show two, and taller layouts show three. The combo row keeps the points and multiplier visible and shows the newest trick names that fit. The lower corner's measured HUD bounds grow with the event list so rider labels can give it room.

Banked points and the boost tier appear in their own status chip below the active combo. The chip also shows combos that award points without a boost. With twelve track markers, a score notice, a live combo, connection and tailwind chips, closing time, and a race announcement, desktop, portrait, landscape, and 320 × 432 reduced-motion checks found no overlap in 84 frames where both score messages were visible. The previous layout overlapped in all 84 matched frames. Preview the transition with `dev/ui.html?shot=1&screen=hud&bg=night&players=12&banked=1&live=1`.

Across 15 seeded races, the HUD received one notice for each of 222 banked combos, including four without a boost. A full seven-rider Low sprint in emulated landscape iPhone WebKit rendered both score messages together in 36 frames with no overlap. All seven finish times matched the baseline. The race averaged 30.0 FPS at 60.0 Hz simulation, with a 35.0 ms p95 frame interval and no gaps over 50 ms.

A HUD stress review combined twelve track markers, a three-trick combo, two power-ups, race notices, and three event messages. The event list stayed clear of the other HUD elements on desktop, emulated portrait and landscape, and a 320 × 432 viewport with reduced motion. A seven-rider storm sprint rotated from portrait to landscape mid-race. None of the rider names or off-screen arrows crossed the event list in the 377 frames when it was visible, and all seven finish times matched the previous sprint.

The progress track uses the same backing as the timer, with a separate color for the distance covered and an outlined pennant for every rider. The local pennant is larger and the finish flag sits beyond the end of the rail. On wide screens the track fits between the timer and the corner controls. On narrow screens the timer moves below the corner controls when its contents would overlap them.

Open the game for a live home, countdown, or HUD review. The UI harness supplies fixed data for crowded and sparse room states.

A twelve-rider results fixture with long names was checked at 320 CSS pixels, on emulated iPhone and Pixel viewports, and at 1280 × 720. Updating the save status preserved the podium and ranking nodes and their scroll positions. A separate complete portrait sprint exercised the host's save against an intercepted Hall of Fame response.

The local rider's result sits between the winner headline and the podium. It shows place, time, and score, with course completion in place of timing for a rider who did not finish. The summary was visible without scrolling for an eleventh-place finish on an emulated iPhone and a DNF at 320 CSS pixels. Review a crowded guest finish with `dev/ui.html?shot=1&screen=results&players=12&host=0&self=p10`.

All twelve riders finished in a local multiplayer sprint and received identical standings. The portrait host saw their third-place finish, and the landscape guest saw their tenth-place finish above the podium. The host started a rematch from results and both views reached the new countdown.

On short landscape screens the local ranking row keeps its highlight and leaves room for the rider's name. The “you” tag is still available to screen readers.

| Scene | Harness query |
| --- | --- |
| Night invite | `dev/ui.html?shot=1&screen=join&bg=night` |
| Full room | `dev/ui.html?shot=1&screen=lobby&players=12&bots=0&bg=golden` |
| Twelve-rider results | `dev/ui.html?shot=1&screen=results&players=12&bg=night` |
| Single finisher | `dev/ui.html?shot=1&screen=results&players=1&bg=day&saved=local` |

## Review scenes

Serve the repository as described in the README. Use `dev/render.html` with the following query strings. The harness freezes at a reproducible pose.

| Scene | Query string |
| --- | --- |
| Open slope at dawn | `?view=alpine&freeze=1&seed=7&x=7840&start=dawn&weather=clear&dpr=1` |
| Night jump over a chasm | `?view=alpine&freeze=1&seed=7&near=chasm&dx=-160&start=night&weather=clear&mode=air&air=85&dpr=1` |
| Spruce clearing at dawn | `?freeze=1&seed=7&x=11085&start=dawn&weather=clear&dpr=1` |
| Village viaduct at golden hour | `?freeze=1&seed=7&near=viaduct&dx=-197&start=golden&weather=clear&dpr=1` |
| Bellhouse in nighttime snow | `?freeze=1&seed=7&near=bellhouse&dx=-170&start=night&weather=snow&dpr=1` |
| Glacial ridge in daylight | `?freeze=1&seed=42&near=glacier&dx=-196&start=day&weather=clear&dpr=1` |
| Icefield descent in motion | `?seed=42&t=15000&rate=0.85&start=day&weather=snow&quality=high&dpr=1` |
| Sunset over the open ravine | `?freeze=1&seed=186&x=21027&start=dusk&weather=clear&dpr=1` |
| Forest into village | `?seed=7&t=26400&rate=0.7&start=golden&weather=clear&quality=high&dpr=1` |
| Golden light by the cabins | `?view=alpine&freeze=1&seed=7&near=hut&dx=-300&start=golden&weather=clear&dpr=1` |
| Portrait snowfall | `?view=alpine&freeze=1&seed=7&near=chasm&dx=-130&start=dusk&weather=snow&dpr=1` |
| Daylight fog | `?view=alpine&freeze=1&quality=medium&dpr=1&near=chasm&dx=-150&seed=42&start=day&weather=fog` |
| Dusk storm | `?view=alpine&freeze=1&quality=medium&dpr=1&near=chasm&dx=-150&seed=113&start=dusk&weather=storm` |
| Rider close-up | `?view=alpine&freeze=1&seed=7&x=7840&start=dawn&camzoom=2.4&dpr=1` |
| Landing compression | `?view=alpine&freeze=1&seed=7&x=7840&start=golden&mode=land&lt=80&impact=0.85&camzoom=2.2&dpr=1` |
| Camera through a rail catch | `?seed=7&length=sprint&t=8750&rate=0.75&start=golden&weather=clear&quality=high&dpr=1` |
| Backflip in motion | `?seed=7&start=golden&weather=clear&mode=flip&ramp=1&pop=840&ft=-500&rate=0.65&camzoom=2.1&t=16000&dpr=1` |
| Spotting touchdown | `?freeze=1&seed=7&start=golden&mode=flip&ramp=1&pop=840&ftl=-80&camzoom=2.25&dpr=1` |
| Braced crash slide | `?freeze=1&seed=7&x=7840&start=golden&mode=crashslide&ct=570&camzoom=2.35&dpr=1` |
| Twelve riders | `?view=alpine&freeze=1&seed=7&x=7840&start=day&ghosts=11&spread=24&markers=1&dpr=1` |
| High-speed portrait pack | `?freeze=1&seed=7&x=11085&speed=1050&weather=snow&start=dusk&ghosts=11&spread=80&markers=1&dpr=1` |
| Twelve riders on the approach to a chasm | `?freeze=1&seed=7&near=chasm&dx=-142&start=golden&weather=clear&ghosts=11&spread=30&markers=1&dpr=1` |
| Off-screen riders on both sides | `?freeze=1&seed=7&x=11085&start=dusk&weather=snow&ghosts=11&spread=165&markers=1&dpr=1` |
| Close pack in forest snow | `?freeze=1&seed=7&x=11085&start=dusk&weather=snow&ghosts=11&spread=42&markers=1&dpr=1` |
| Mill and foreground spruce | `?freeze=1&seed=7&x=6750&start=golden&weather=clear&dpr=1` |
| Village after dark | `?freeze=1&seed=7&x=20350&start=night&weather=clear&dpr=1` |
| Snowy finish approach | `?freeze=1&seed=113&x=57280&start=dusk&weather=snow&dpr=1` |
| Bunting and pickup line | `?freeze=1&seed=7&near=bunting&dx=-170&start=golden&dpr=1` |
| Blizzard and lightning | `?freeze=1&seed=113&near=spikes&dx=-120&start=dusk&weather=storm&t=35192&dpr=1` |
| Same strike with reduced effects | `?freeze=1&seed=113&near=spikes&dx=-120&start=dusk&weather=storm&t=35192&dpr=1&reduced=1` |
| Automatic storm building over the valley | `?freeze=1&seed=43&x=20000&start=golden&weather=auto&t=49000&dpr=1` |
| Storm descent in motion | `?seed=113&start=dusk&weather=storm&quality=high&t=31750&dpr=1` |
| Ground fog and rock | `?freeze=1&seed=42&near=rock&dx=-150&start=day&weather=fog&t=16000&dpr=1` |
| Rescue over a ravine | `?freeze=1&seed=7&near=chasm&mode=rescue&ru=850&start=dusk&dpr=1` |

Desktop Chrome at 1440 × 850 and WebKit in an emulated iPhone 15 rendered the review scenes. The first composition pass exposed straight cuts along the chasm walls and jagged snow edges. The second pass carved the stripe into facets below the lips and added subpixel coverage to the snow edge. The rider close-up showed coarse edges at the scenery resolution, which prompted antialiasing for sprites. The dense-pack capture prompted a tighter label layout, and the landing capture prompted softer powder. In the scenery review, pine canopies gained solid mids and sparse, asymmetrical frost. The finish cloth was leveled across the steep run-out, and the grindable lodge gained horizontal timber lines without changing its roof profile.

## Results and podium

As the rider crosses the line, the finish card rises from the lower part of the screen, leaving the rider, gate, and confetti visible above it. It moves to the corner when the camera follows another racer. The finish card was checked on desktop, portrait, landscape, and a 320 CSS pixel reduced-motion viewport. Review it with `dev/ui.html?shot=1&screen=finished`. A full desktop storm sprint averaged 60.0 FPS on High, with the finish stripe and rider above the card. All seven riders finished at the same times as the baseline.

The full ranking is part of the results page's scroll area. A compact layout fits the twelve-rider review screen and its rematch controls at 1280 × 720. Portrait and landscape phones scroll the page from the podium through the last rider to the actions. The scroll area starts below the fixed settings and audio controls. Finish times carry more weight than gaps and combo scores. The secondary ink has 6.0:1 contrast against the day panel and 7.6:1 against the night panel.

Review the full field at `dev/ui.html?shot=1&screen=results&players=12&bg=night`. Verify the first visible frame in WebKit with reduced motion enabled. Reduced motion and the in-game Reduce effects setting use a zero transition duration so the ranking inherits the night text color on that first frame.

## Frame pacing

The initial render harness run used 1280 × 720 at DPR 1 with Apple M5, headless Chrome and ANGLE Metal. It sampled 240 frames on seed 7 at dawn in clear weather. The pack checks used one local rider and 11 bots. This harness measures the cost of drawing at each graphics level with the race's presentation limiter bypassed.

| Renderer | Quality | Riders | Mean FPS | Frame interval p95 |
| --- | --- | ---: | ---: | ---: |
| PlayCanvas | High | 1 | 59.7 | 17.1 ms |
| PlayCanvas | Low | 12 | 58.8 | 17.2 ms |
| PlayCanvas | High | 12 | 60.0 | 17.2 ms |
| Canvas2D | High | 12 | 60.0 | 17.4 ms |

These are short warmed harness runs, with frame intervals limited by the display cadence. Shader startup, storms, and physical phone performance still need measurement.

A second 240-frame run framed the snowy finish approach on seed 113 with twelve riders. High averaged 60.0 FPS with a 17.5 ms p95 interval. Low averaged 55.6 FPS with a 17.6 ms p95 interval, including startup stalls. The run exercised a fixed camera pose with animated snow and riders. It was not a full-race device benchmark.

After the weather pass moved to WebGL, the same snowy finish harness averaged 60.0 FPS on High and 59.7 FPS on Low. Both reported a 17.6 ms p95 frame interval. The checks ran on the same desktop hardware and do not measure sustained thermal performance on phones.

After switching to direct WebGL presentation, Chrome and emulated iPhone WebKit rendered the weather review scenes. A mixed-renderer local room exchanged rider states, and a forced WebGL context loss switched to Canvas2D while the race continued. PlayCanvas resumed drawing when the context was restored. The same recovery succeeded on an emulated Pixel 7 rotated to landscape during a Low-quality storm race.

Low graphics now targets a 30 FPS presentation cadence. The race clock, input handling, and state transmission keep their existing rates. The next drawn frame receives any visual events from skipped frames and uses the elapsed time since the previous draw for secondary animation. The HUD follows world presentation to keep race markers and rider effects in sync.

The following live practice measurements used seed 7 at dusk with snow and six bots, after the countdown. Each sample ran for five to six seconds. Chrome's default headless display callback ran at 30 Hz on this machine. The comparison used `--disable-frame-rate-limit` to let the game's 60 FPS p5 loop supply callbacks above 30 Hz.

| Browser and renderer | Quality | Presented FPS | Frame interval p95 | Physics ticks/s |
| --- | --- | ---: | ---: | ---: |
| Chrome / PlayCanvas, comparison flags | High | 60.0 | 17.1 ms | 60.0 |
| Chrome / PlayCanvas, comparison flags | Low | 29.9 | 36.8 ms | 59.9 |
| Chrome / PlayCanvas, default | Low | 30.0 | 34.4 ms | 60.0 |
| Emulated iPhone WebKit / PlayCanvas | Low | 30.0 | 34.0 ms | 60.0 |
| Chrome / Canvas2D | Low | 30.0 | 34.3 ms | 60.0 |

Use `?seed=7&length=sprint&startTime=dusk&weather=snow&bots=6&fps=1`, select **Low** in graphics settings, and start a practice race to reproduce the scene. A separate three-rider Low sprint matched all finish times and rider stats from the same seed and settings simulated offline. A physical phone is still needed to measure sustained race performance and thermal throttling.

After the rider animation pass, the warmed twelve-rider snowy finish harness recorded 53.1 FPS and a 20.0 ms p95 frame interval on High. This 240-frame run used the same M5 Mac with Chrome's frame rate limit disabled. The CPU-side draw call averaged 0.58 ms. The full pack still needs a sustained 60 FPS check under real display timing.

After the scenery pass, a 240-frame High sample with twelve riders at the seed 7 forest clearing in dusk snowfall recorded 55.1 FPS and an 18.7 ms p95 interval on the same headless Chrome setup. The CPU-side draw call averaged 0.56 ms. This uses a different scene from the snowy finish sample.

The game and live review harness use a 60 Hz display clock. It follows native 60 Hz callbacks and assigns callbacks at other refresh rates to the nearest available slot. Low graphics presents every second slot in the game, using the same schedule for the world and HUD. Replays covered refresh rates from 30 to 240 Hz, uneven 60 Hz callbacks, and recovery after a long pause. The race simulation still advances in fixed 60 Hz steps.

Two alternating before-and-after runs per scene used Apple M5, Chrome ANGLE Metal, 1280 × 720 at DPR 1, High quality, snowfall, and twelve riders. With Chrome's headless frame-rate limit disabled, the reported pass timings are the mean of each pair's two median WebGL timer-query readings.

| Scene | Backdrop viewport coverage | Backdrop GPU time | Snow and cliff GPU time |
| --- | ---: | ---: | ---: |
| Seed 7 forest clearing | 100% → 62.0% | 1.93 → 1.01 ms | 1.95 → 1.27 ms |
| Seed 113 finish approach | 100% → 61.7% | 2.30 → 1.00 ms | 2.42 → 1.24 ms |

The timer-query runs presented about 53 to 57 FPS with irregular headless display callbacks. Sustained physical-phone performance remains unmeasured.

With normal Chrome display timing and GPU timing probes disabled, the 12-rider forest scene presented 240 frames at 60.0 FPS with a 16.8 ms p95 interval. A live seven-rider practice check also measured 60.0 FPS on High and 30.0 FPS on Low, with 60 simulation ticks per second at both settings.

The mountain illustration pass kept the median backdrop time within 0.01 ms of the previous shader in both snowy pack scenes. Two alternating Chrome runs per build at 1280 × 720 and DPR 1 measured about 1.43 ms at the forest and 1.41 ms at the finish. The timer-query runs used uncapped headless display callbacks.

In the same two scenes with daytime storm settings, the cloud banks and softened mountain crest shading added about 0.07 ms to the median backdrop pass on the test Mac. At the dusk lightning review frame, the mean grayscale value in the top 135 pixels of the 720p capture fell from 188 to 127 on a 0–255 scale. The course and rider remained visible in the storm recording.

A full High-quality practice sprint on seed 113 at dusk with a storm used normal Chrome display timing, 1280 × 720, and six bots. All seven riders finished. The racing interval recorded 3,672 presentations over 61.8 seconds, averaging 59.4 FPS with an 18.4 ms p95 interval. Simulation time advanced at the same rate as the wall clock.

Instanced precipitation reduced the complete weather pass from 3.01 to 2.57 ms in the snowy forest and from 3.01 to 2.59 ms at the stormy finish, with twelve riders in each scene. The values average the median GPU times from two alternating runs per build on the same Mac at 1280 × 720 and DPR 1. Nine paired screenshots, including portrait WebKit, lightning, and Low quality, differed by at most 0.003 per RGB channel on average on a 0–255 scale.

The snow rim detail added about 0.07 ms to the median terrain pass in both snowy twelve-rider scenes on the same Mac. The forest terrain pass went from 1.75 to 1.82 ms and the finish from 1.70 to 1.77 ms. Dawn, daylight, dusk, fog, storm, and night captures were reviewed in desktop Chrome and portrait WebKit.

The twelve-rider ridge harness with the updated glacier shapes used seed 42 at world position 12527, High quality, and snowfall. It presented 240 frames at 60.0 FPS with a 16.8 ms p95 interval on the test Mac.

### Full-race device profile

Open the game from a static server reachable by the test device. Add `?profile=1&net=local&auto=0.8&seed=113&length=marathon&startTime=dusk&weather=storm&bots=6`, select **High** in settings, then choose **Practice solo**. Repeat on **Auto** and **Low** with the same URL and orientation. Use `length=sprint` for a shorter smoke test. The results screen's **Race profile** panel includes rendered FPS, first and final thirds, p95 frame interval, gaps over 50 ms, simulation rate, viewport, actual world buffer size, renderer, and graphics levels. It uses the game's own race and clock and keeps the report in the current page.

Auto graphics can use the full PlayCanvas quality ladder when the current level misses its frame budget. Canvas2D keeps its existing sharpness floor unless its frame time exceeds twice the budget. Auto skips the two top settings' density-only step when the display gives them the same pixel density. A controlled 12-rider desktop run at an emulated phone viewport imposed a 24 ms delay per draw above 63% world resolution. Before the change, Auto stayed at 70% resolution and averaged 40.8 FPS in the final sample. It now reaches 55% and averages 60.0 FPS with the same load rule. This test simulates a resolution-dependent cost.

On Auto with no injected load, a full seven-rider storm sprint in emulated portrait iPhone WebKit stayed at High with a 393 × 659 world buffer. It averaged 60.0 FPS at 60.0 Hz simulation, with a 19.0 ms p95 frame interval and zero gaps over 50 ms. All finish times matched the previous sprint.

Use a foreground run with a fixed orientation for the sustained comparison. A tab switch, viewport change, graphics-mode change, or renderer fallback marks the report as mixed. Record the phone model and browser with the report, and compare the first and final thirds of each run for pacing changes as the device warms up.

The full-race smoke test finished all seven riders on the same seed in both browsers. Chrome on the test Mac averaged 59.4 FPS on High with a 17.1 ms p95 interval. Emulated portrait iPhone WebKit on Low averaged 29.6 FPS with a 50.0 ms p95 interval and 73 gaps over 50 ms. Both reported 60.0 Hz simulation. The WebKit result shows uneven presentation intervals despite the average being near 30 FPS. Physical phone performance remains unmeasured.

After locking the clock to native display timing, the emulated iPhone sprint averaged 30.0 FPS with a 36.0 ms p95 interval and zero gaps over 50 ms. All seven finish times matched the earlier sprint. A separate run on the old timer measured 35.0 ms p95 with two gaps over 50 ms, so the stutter was intermittent. Two captured browser timing sequences reproduced the difference, with intervals of 45 ms or more falling from 16 to 1 and from 39 to 5. The latter sequence includes pauses in the browser callbacks.

The High-quality Mac marathon finished all seven riders in 147.1 seconds. It averaged 59.7 FPS overall, 59.2 in the first third, and 60.0 in the final third. Its p95 frame interval was 18.1 ms, with zero gaps over 50 ms and a 60.0 Hz simulation rate.

### Cold renderer startup

The playable page hosts the Canvas2D layer directly. p5.js remains in the render review harness. A cold-cache Chromium check used a portrait viewport and a simulated Slow 4G connection with 562.5 ms latency and 1.44 Mbps download bandwidth. Across three alternating runs per build, median menu readiness improved from 11.32 s to 9.85 s and the first visible PlayCanvas frame from 13.25 s to 11.72 s. Transfer through that frame dropped from 706 KiB to 460 KiB. All 85 modules in the static startup graph are preloaded.

The interface uses local Fredoka and Nunito web fonts. On the previous build, holding the Google Fonts stylesheet left both Chromium and WebKit on the title screen. The bundled site loads the same families without an external font request. The link preview uses a PlayCanvas capture over the golden-hour village from `dev/render.html?freeze=1&seed=5&length=sprint&x=6420&start=golden&weather=clear&mode=air&air=125&angle=-27&speed=870&scarf=1&camzoom=1.18`.

To reproduce the startup check, hold the request for `lib/playcanvas-webgl.esm.js` and open `?profile=1&net=local&seed=113&length=sprint&startTime=dawn&weather=snow&bots=6&auto=0.8`. Enter **Alpine** and start practice before releasing the request. The previous loader kept the title screen open while the download was held. Desktop Chromium and emulated portrait iPhone WebKit now reach the race in Canvas2D and switch to PlayCanvas on release while the same race keeps running. Aborting the request or disabling WebGL 2 leaves the race playable, and `?view=canvas` skips the engine request entirely.

A desktop room check held the guest's engine request while both riders joined and started. Both clients received live remote rider updates on the same seed before the guest switched renderers. The seven-rider sprint matched all baseline finish times after the handoff in Chromium and portrait WebKit. The Low WebKit run averaged 30.0 FPS at 60.0 Hz simulation. The performance report flags a race with a mid-race renderer switch as a mixed run.

### GCP broker and 30-rider compatibility

The PlayCanvas build uses the same broker order, room-code mapping, and MQTT transport as the public build. An online sprint used a PlayCanvas host, a Canvas2D client from the published revision, and 28 simulated MQTT riders. Both rendered clients heard from all 29 peers at the 6 Hz crowded-room rate and received identical rankings for all 30 finishers. A separate five-second load sample on the GCP broker delivered all 26,100 expected state messages from 30 simulated clients, with 113 ms p95 delivery latency from this test location.

The 30-player roster and 36-rider results fixture were checked on desktop and in emulated portrait iPhone WebKit. The final row and the race actions were reachable in both layouts. A local countdown check added a thirteenth rider before GO, verified the rider's grid slot, and observed the change from 12 to 6 Hz. Physical-phone performance for a full crowded race remains unmeasured.
