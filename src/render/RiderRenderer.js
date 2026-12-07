/**
 * Riders: a small stylised snowboarder + a long flowing scarf.
 *
 * Pose — a tiny skeleton in board-local coordinates (x forward, y down,
 * origin = contact point, bottom-centre of the board) blended from the mode:
 * upright carve with bent knees, tuck when crouch → 1, arms out in the air /
 * on a grind, flailing tumble when crashed, arm up when finished. The whole
 * figure is rotated by the board angle, so backflips just work.
 *
 * Scarf — per rider id a verlet chain (SEGMENTS points) anchored at the neck,
 * simulated in world space with air drag, gravity and a travelling ripple.
 * Drag against still air is what makes it stream behind at speed. Segment
 * length scales with RiderView.scarf (stub → long streamer). Chains of ids
 * that stop appearing are dropped.
 */
import { clamp, lerp, smoothstep as smooth, wrapAngle } from '../math/utils.js';
import { RiderMode } from '../contracts.js';
import { RIDER_HEIGHT } from '../math/physics.js';
import { hex, mix, rgba } from './color.js';
import { bendLimbs, landingReach, POSE_ANCHORS, riderPose } from './RiderPose.js';
import { drawPowerArtwork, drawRescueArtwork, drawRiderArtwork, drawScarfArtwork, riderKit } from './RiderArtwork.js';
import { fillPolygon } from './canvas.js';

const SEGMENTS = 16;
const SUBSTEP = 1 / 120;
const SCARF_LENGTH_STEP = 1 - Math.exp(-12 * SUBSTEP);
const TAU = Math.PI * 2;
/** The skeleton below is authored ~43.5 px board-to-head-top; scale it to the sim's rider height. */
const K = RIDER_HEIGHT / 43.5;

export class RiderRenderer {
  constructor() {
    this.scarves = new Map();
    /** per rider id: smoothed visual state (drawn angle, blended joints, landing/wobble timers, rescue) */
    this.vis = new Map();
    /** balloons released after a rescue, drifting away */
    this.departing = [];
    this.frame = 0;
    // scratch joint storage (no per-frame allocation)
    this.J = {};
    for (const k of ['f1', 'f2', 'k1', 'k2', 'h', 'n', 'hd', 'e1', 'e2', 'a1', 'a2']) this.J[k] = { x: 0, y: 0 };
  }

  reset() {
    this.scarves.clear();
    this.vis.clear();
    this.departing.length = 0;
    this.flares = new Map();
  }

  /** Landing feedback hook (local rider's LAND event): squash + lean-back, wobble when sketchy. */
  landed(id, impact, sketchy) {
    const vs = this.vis.get(id);
    if (!vs) return;
    vs.landAge = 0;
    vs.landK = clamp(impact, 0.15, 1);
    if (sketchy) vs.wobbleAge = 0;
  }

  /** Boost hit: the scarf flares long and bright for a moment. */
  flare(id, level) {
    if (!this.flares) this.flares = new Map();
    this.flares.set(id, { amt: 0.4 + 0.2 * level, t: 0 });
  }

  flareOf(id, dt) {
    const f = this.flares && this.flares.get(id);
    if (!f) return 0;
    f.amt *= Math.exp(-dt / 0.6);
    if (f.amt < 0.01) {
      this.flares.delete(id);
      return 0;
    }
    return f.amt;
  }

  /** Drops scarf state of riders not drawn for a while. Call once per frame after drawing. */
  sweep() {
    this.frame++;
    for (const [id, s] of this.scarves) if (this.frame - s.seen > 30) this.scarves.delete(id);
    for (const [id, s] of this.vis) if (this.frame - s.seen > 30) this.vis.delete(id);
  }

  /** Smoothed visual state of a rider (created on first sight). */
  visOf(v) {
    let vs = this.vis.get(v.id);
    if (!vs) {
      vs = {
        a: v.angle, prevTarget: v.angle, prevRaw: v.angle, omega: 0, rot: 0,
        tuck: 0, spot: 0, reach: 0, gaze: 0, takeoffAge: 9, baseA: v.angle, airW: 0,
        j: null, lift: 0, landAge: 9, landK: 0, wobbleAge: 9, recoveryAge: 9,
        grindAge: 9,
        crashAge: v.mode === RiderMode.CRASHED ? 0 : 9, crashSlide: 0, getUp: 0, load: 0, edge: 0, drive: 0,
        prevMode: v.mode, prevVx: v.vx, prevVy: v.vy, rescueAge: 9, setDown: 0, rescueRig: null, seen: 0,
      };
      this.vis.set(v.id, vs);
    }
    return vs;
  }

  draw(ctx, v, P, dt, batch = null, rail = null) {
    if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) return;
    const t = P.t;
    const vs = this.visOf(v);
    vs.seen = this.frame;
    const mode = v.mode;
    vs.landAge += dt;
    vs.wobbleAge += dt;
    vs.takeoffAge += dt;
    vs.recoveryAge += dt;
    if (rail) vs.grindAge = vs.prevMode === RiderMode.GRIND ? vs.grindAge + dt : 0;
    else vs.grindAge = 9;
    const angleStep = wrapAngle(v.angle - vs.prevRaw);
    if (dt > 0) {
      const continuous = Math.abs(angleStep) < Math.max(0.32, dt * 14);
      if (continuous) vs.omega += (angleStep / dt - vs.omega) * (1 - Math.exp(-dt * 14));
      if (mode === RiderMode.AIR && vs.prevMode === RiderMode.AIR && continuous) vs.rot = Math.max(0, vs.rot - angleStep);
      this.terrainPose(v, vs, dt, continuous ? angleStep / dt : 0);
    }
    vs.prevRaw = v.angle;
    vs.prevVx = v.vx;
    const leftSurface = vs.prevMode === RiderMode.GROUND || vs.prevMode === RiderMode.GRIND || vs.prevMode === RiderMode.IDLE;
    if (mode === RiderMode.AIR && leftSurface) {
      vs.takeoffAge = 0;
      vs.baseA = vs.a;
      vs.rot = 0;
      this.onTakeoff?.(v);
    }
    if ((vs.prevMode === RiderMode.AIR) && (mode === RiderMode.GROUND || mode === RiderMode.FINISHED) && vs.landAge > 0.25) {
      // touchdown seen without an event (ghosts): squash by how hard it came down
      vs.landAge = 0;
      vs.landK = clamp((vs.prevVy - 250) / 900, 0.2, 0.9);
    }
    if (mode === RiderMode.GROUND && (vs.prevMode === RiderMode.CRASHED || vs.prevMode === RiderMode.RESCUE)) vs.recoveryAge = 0;
    if (mode === RiderMode.CRASHED) {
      if (vs.prevMode !== RiderMode.CRASHED) vs.crashAge = 0;
      else vs.crashAge += dt;
      const surfaceAt = this.surfaceAt || this.groundAt;
      const clearance = surfaceAt ? surfaceAt(v.x) - v.y : 0;
      const contact = 1 - smooth(2, 17, clearance);
      const slide = contact * smooth(0.18, 0.42, vs.crashAge);
      vs.crashSlide += (slide - vs.crashSlide) * (1 - Math.exp(-dt * 24));
      vs.getUp = smooth(0.64, 1.09, vs.crashAge);
    } else {
      vs.crashAge = 9;
      vs.crashSlide = 0;
      vs.getUp = 0;
    }
    if (mode === RiderMode.RESCUE) {
      if (vs.prevMode !== RiderMode.RESCUE) vs.rescueAge = 0;
      else vs.rescueAge += dt;
      const clearance = this.surfaceAt ? this.surfaceAt(v.x) - v.y : Infinity;
      vs.setDown = smooth(1.72, 2.32, vs.rescueAge) * (1 - smooth(9, 107, clearance));
    } else {
      vs.setDown = 0;
      if (vs.rescueRig && this.departing.length < 16) {
        const { x, y, vx, vy } = vs.rescueRig;
        this.departing.push({ x, y, vx: clamp(vx, -140, 140), vy: clamp(vy, -42, 48), color: v.color, age: 0, ghost: !v.isLocal });
      }
      vs.rescueRig = null;
    }

    // tuck by flip phase (mirrors the sim): held → wind-up tuck; released → extend (< 120°),
    // risky (120–160°), tucked carry (160–275°), open up / spot the landing (last 85°)
    {
      const held = (v.crouch || 0) > 0.75;
      const deg = (vs.rot % TAU) * 180 / Math.PI;
      const w = Math.abs(vs.omega);
      let want = 0;
      if (mode === RiderMode.AIR) {
        if (held && (w > 0.5 || vs.rot > 0.1)) want = 0.55 + 0.45 * smooth(2, 7, w);
        else if (held) want = 0.45; // holding before the torque kicks in: crouched, ready
        else if (w > 1.2 || vs.rot > 0.3) {
          if (deg < 120) want = 0;
          else if (deg < 160) want = 0.5;
          else if (deg < 275) want = 1;
          else want = 1 - smooth(275, 330, deg);
        }
      }
      const spot = mode === RiderMode.AIR && !held ? Math.max(
        vs.rot > 0.3 ? smooth(261, 303, deg) : 0,
        smooth(80, 460, v.vy) * (1 - smooth(1.1, 2.4, w)),
      ) : 0;
      const reach = mode === RiderMode.AIR && !held ? landingReach(v, this.surfaceAt || this.groundAt, w) : 0;
      vs.spot += (spot - vs.spot) * (1 - Math.exp(-dt * 16));
      vs.tuck += (want - vs.tuck) * (1 - Math.exp(-dt * 14));
      vs.reach += (reach - vs.reach) * (1 - Math.exp(-dt * 18));
    }

    const J = this.J;
    const gaze = riderPose(J, v, vs, t);
    vs.gaze += (gaze - vs.gaze) * (this.noSmooth ? 1 : 1 - Math.exp(-dt * 17));
    const keys = POSE_ANCHORS;
    if (!vs.j) {
      vs.j = new Float32Array(keys.length * 2);
      for (let i = 0; i < keys.length; i++) {
        vs.j[i * 2] = J[keys[i]].x;
        vs.j[i * 2 + 1] = J[keys[i]].y;
      }
    } else {
      const response = vs.landAge < 0.11 ? 29 : mode === RiderMode.AIR ? 22 : 18;
      const k = this.noSmooth ? 1 : 1 - Math.exp(-dt * response);
      for (let i = 0; i < keys.length; i++) {
        const p = J[keys[i]];
        vs.j[i * 2] += (p.x - vs.j[i * 2]) * k;
        vs.j[i * 2 + 1] += (p.y - vs.j[i * 2 + 1]) * k;
        p.x = vs.j[i * 2];
        p.y = vs.j[i * 2 + 1];
      }
    }

    bendLimbs(J);

    // drawn angle: follow steady rotation without lag (predict by the target's own change),
    // and ease away any jump (snap to the slope at touchdown, mode changes) over ~70 ms
    let target = v.angle;
    if (rail) target += wrapAngle(rail.angle - target) * smooth(0.06, 0.22, vs.grindAge);
    if (mode === RiderMode.RESCUE) {
      const hang = 0.22 + Math.sin(t * 1.7 + 0.5) * 0.12;
      const slope = this.slopeAt ? Math.atan(this.slopeAt(v.x)) : v.angle;
      target = hang + wrapAngle(slope - hang) * vs.setDown;
    }
    if (vs.crashSlide > 0 && this.groundAt) {
      // sliding on the back: the board lies along the slope instead of following the tumble spin
      const along = Math.atan((this.groundAt(v.x + 10) - this.groundAt(v.x - 10)) / 20);
      target = v.angle + wrapAngle(along - v.angle) * vs.crashSlide;
    }
    let dTarget = wrapAngle(target - vs.prevTarget);
    if (Math.abs(dTarget) > Math.max(0.34, dt * 15)) dTarget = 0; // a jump, not a spin: let the easing handle it
    vs.a += dTarget;
    vs.a += wrapAngle(target - vs.a) * (this.noSmooth ? 1 : 1 - Math.exp(-dt * 15));
    vs.prevTarget = target;
    const ang = vs.a;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    // airborne rotation pivots about the centre of mass (≈ hip height), not the board: the
    // board is drawn where the body's spin puts it. The reference orientation follows the drawn
    // angle whenever the rider is not spinning, so take-off and touchdown line up exactly.
    const spinNow = smooth(1.2, 5.2, Math.abs(vs.omega));
    vs.airW += ((mode === RiderMode.AIR ? 1 : 0) - vs.airW) * (1 - Math.exp(-dt * (mode === RiderMode.AIR ? 12 : 30)));
    if (rail) vs.airW = 0;
    vs.baseA += wrapAngle(ang - vs.baseA) * (1 - Math.exp(-dt * 7 * (1 - spinNow)));
    let ox = 0;
    let oy = 0;
    if (vs.airW > 0.001 && !this.noSmooth) {
      const hC = COM_H * K;
      // contact' = contact + R(baseA)·(0,-h) − R(ang)·(0,-h)
      ox = (Math.sin(vs.baseA) - sa) * hC * vs.airW;
      oy = (-Math.cos(vs.baseA) + ca) * hC * vs.airW;
    }

    // ground contact: lift the drawn rider so the lowest board tip (or, tumbling, any limb)
    // rests on the snow line instead of cutting into it. Rises instantly, settles smoothly.
    let need = 0;
    if (this.groundAt && (mode !== RiderMode.RESCUE || vs.setDown > 0) && mode !== RiderMode.GRIND) {
      const pts = mode === RiderMode.CRASHED ? CONTACT_CRASH : CONTACT_BOARD;
      for (let i = 0; i < pts.length; i += 3) {
        let lx = pts[i];
        let ly = pts[i + 1];
        if (pts[i] === 999) {
          const p = J[CONTACT_JOINTS[pts[i + 1]]];
          lx = p.x;
          ly = p.y;
        }
        const wx = v.x + ox + (lx * ca - ly * sa) * K;
        const wy = v.y + oy + (lx * sa + ly * ca) * K + pts[i + 2] * K;
        // the TRUE surface (pit floor inside a gap), so a rider falling into a pit is not held up
        const pen = wy - ((this.surfaceAt ? this.surfaceAt(wx) : this.groundAt(wx)) + 0.5);
        if (pen > need) need = pen;
      }
      need = Math.min(need, 40);
    }
    vs.lift = this.noSmooth || rail ? 0 : need >= vs.lift ? need : vs.lift + (need - vs.lift) * (1 - Math.exp(-dt * 14));
    const X = v.x + ox;
    const Y = rail?.y ?? v.y + oy - vs.lift;
    vs.prevMode = mode;
    vs.prevVy = v.vy;

    if (mode === RiderMode.RESCUE) this.drawBalloon(ctx, v, vs, X, Y, J, ca, sa, P, batch);

    const ghost = !v.isLocal;
    // ghosts: a touch lighter than the local rider, but never below a minimum contrast with
    // the snow / haze behind them (fog, dusk on bright snow)
    const body = ghost ? this.ghostBody(P) : P.sil;
    // neck in world space (scarf anchor)
    const nx = X + (J.n.x * ca - J.n.y * sa) * K;
    const ny = Y + (J.n.x * sa + J.n.y * ca) * K;

    const boost = v.boostLevel || 0;
    const small = P.smallRider ?? 0;
    const kit = riderKit(v.color);
    const flare = this.flareOf(v.id, dt);
    this.curFlare = flare;
    const scarfCol = mix(mix(hex(v.color), P.sil, 0.12 + P.night * 0.2 - small * 0.08), [255, 255, 255], Math.min(0.7, (boost ? 0.12 + boost * 0.06 : 0) + flare * 0.6));
    const s = this.scarf(v, nx, ny, dt, t);
    this.t = t;
    this.flow = clamp(Math.hypot(v.vx, v.vy) / 1000 + Math.abs(vs.omega) * 0.1, 0, 1.6);
    this.phase = v.isLocal ? 0 : (v.id.length * 1.7) % 6.28;

    // at night a faint cool halo keeps the dark silhouette readable against dark ridges
    if (!batch && P.night > 0.3) {
      const hx = X + sa * 18;
      const hy = Y - ca * 18;
      const R = 46;
      const g = ctx.createRadialGradient(hx, hy, 4, hx, hy, R);
      const a = (P.night - 0.3) * (ghost ? 0.18 : 0.32);
      g.addColorStop(0, rgba(P.snow, a));
      g.addColorStop(1, rgba(P.snow, 0));
      ctx.fillStyle = g;
      ctx.fillRect(hx - R, hy - R, R * 2, R * 2);
    }
    // boost aura behind the rider
    if (!batch && boost && !ghost) P.glow(X - v.vx * 0.02, Y - 22, 46 + boost * 10, 0.22 + boost * 0.1, hex(v.color));

    if (batch) {
      if (batch.visible(X, Y, 240)) {
        if (P.night > 0.3 || (boost && !ghost)) {
          batch.space(X, Y);
          if (P.night > 0.3) batch.oval(sa * 18, -ca * 18, 45, 45, P.snow, (P.night - 0.3) * (ghost ? 0.27 : 0.38), 0);
          if (boost && !ghost) batch.oval(-v.vx * 0.02, -22, 46 + boost * 10, 42, scarfCol, 0.2 + boost * 0.066, 0);
        }
        batch.space(0, 0);
        drawScarfArtwork((...path) => batch.poly(...path), s, scarfCol, ghost, boost + flare * 4,
          this.phase, t, this.flow, kit.hem, small, this.surfaceAt || this.groundAt, v.pattern);
        batch.space(X, Y, ca, sa, K);
        drawRiderArtwork(batch, J, body, scarfCol, P, kit.hat, vs.gaze);
        if (v.shield || v.hover) drawPowerArtwork(batch, v, P);
      }
    } else {
      this.drawSilhouette(ctx, v, s, scarfCol, boost + flare * 4, X, Y, ang, body, J, vs.gaze, kit, small);
    }

    this.drawn = { x: X, y: Y, angle: ang, hx: X + (J.hd.x * ca - J.hd.y * sa) * K, hy: Y + (J.hd.x * sa + J.hd.y * ca) * K, pen: need };
    vs.headX = this.drawn.hx;
    vs.headY = this.drawn.hy;
    vs.boardX = X;
    vs.boardY = Y;
    if (!batch) this.drawPower(ctx, v, P);
    s.seen = this.frame;
  }

  terrainPose(v, vs, dt, turn) {
    const ground = v.mode === RiderMode.GROUND;
    const riding = ground || v.mode === RiderMode.GRIND;
    const speed = Math.abs(v.vx);
    const ahead = ground && this.slopeAt ? Math.atan(this.slopeAt(v.x + clamp(speed * 0.085, 16, 75))) : v.angle;
    const approach = smooth(0.015, 0.24, wrapAngle(v.angle - ahead)) * smooth(105, 500, speed);
    const load = ground ? Math.max(approach, smooth(0.5, 3.5, -turn) * 0.68) : 0;
    const k = 1 - Math.exp(-dt * 13);
    vs.load += (load - vs.load) * k;
    vs.edge += ((riding ? clamp(turn / 3.6, -1, 1) : 0) - vs.edge) * k;
    const drive = ground ? clamp((v.vx - vs.prevVx) / (dt * 630), -1, 1) : 0;
    vs.drive += (drive - vs.drive) * k;
  }

  drawPower(ctx, v, P) {
    if (v.shield) this.drawShield(ctx, v, P, !v.isLocal);
    if (v.hover) this.drawHover(ctx, v, P);
  }

  drawSilhouette(ctx, v, s, scarfCol, boost, X, Y, ang, body, J, gaze, kit, small) {
    const ghost = !v.isLocal;
    // scarf goes behind the body
    drawScarfArtwork((...path) => fillPolygon(ctx, ...path), s, scarfCol, ghost, boost,
      this.phase, this.t, this.flow, kit.hem, small, this.surfaceAt || this.groundAt, v.pattern);
    ctx.fillStyle = rgba(scarfCol, ghost ? 0.92 : 1);
    ctx.beginPath();
    ctx.arc(s.px[0], s.py[0] + 0.5, 3.2, 0, TAU);
    ctx.fill();

    ctx.save();
    ctx.translate(X, Y);
    ctx.rotate(ang);
    ctx.scale(K, K);
    // board
    ctx.fillStyle = rgba(body);
    ctx.beginPath();
    ctx.moveTo(-15.5, -4.2 - small);
    ctx.quadraticCurveTo(-17.5, -4.2 - small, -17, -1.6);
    ctx.quadraticCurveTo(-16, 0, -13, 0);
    ctx.lineTo(13, 0);
    ctx.quadraticCurveTo(16, 0, 17, -1.6);
    ctx.quadraticCurveTo(17.5, -4.2 - small, 15.5, -4.2 - small);
    ctx.closePath();
    ctx.fill();
    // a thin coloured stripe on the board for character
    ctx.fillStyle = rgba(scarfCol, ghost ? 0.6 : 0.9);
    ctx.fillRect(-11, -2.6, 22, 1.1);

    ctx.strokeStyle = rgba(body);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // legs
    ctx.lineWidth = 4.2 + small * 0.7;
    ctx.beginPath();
    ctx.moveTo(J.f1.x, J.f1.y);
    ctx.lineTo(J.k1.x, J.k1.y);
    ctx.lineTo(J.h.x, J.h.y);
    ctx.lineTo(J.k2.x, J.k2.y);
    ctx.lineTo(J.f2.x, J.f2.y);
    ctx.stroke();
    // torso (jacket: slightly wider)
    ctx.lineWidth = 7.2 + small * 1.4;
    ctx.strokeStyle = rgba(mix(body, scarfCol, small * 0.45));
    ctx.beginPath();
    ctx.moveTo(J.h.x, J.h.y);
    ctx.lineTo(J.n.x, J.n.y + 1);
    ctx.stroke();
    // arms
    ctx.lineWidth = 3.1 + small * 0.6;
    ctx.strokeStyle = rgba(body);
    ctx.beginPath();
    ctx.moveTo(J.n.x, J.n.y + 2);
    ctx.lineTo(J.e1.x, J.e1.y);
    ctx.lineTo(J.a1.x, J.a1.y);
    ctx.moveTo(J.n.x, J.n.y + 2);
    ctx.lineTo(J.e2.x, J.e2.y);
    ctx.lineTo(J.a2.x, J.a2.y);
    ctx.stroke();
    // head + beanie with a bobble
    ctx.translate(J.hd.x, J.hd.y);
    ctx.rotate(gaze);
    ctx.fillStyle = rgba(body);
    ctx.beginPath();
    ctx.arc(0, 0, 4.5 + small * 0.6, 0, TAU);
    ctx.fill();
    if (kit.hat === 0) {
      ctx.beginPath();
      ctx.arc(-1.6, -4.8, 1.9, 0, TAU);
      ctx.fill();
    } else if (kit.hat === 1) ctx.fillRect(1, -2.7, 5.9, 1.9);
    else ctx.fillRect(-4.7, -0.7, 1.9, 4.8);
    ctx.restore();
  }

  scarf(v, ax, ay, dt, t) {
    let s = this.scarves.get(v.id);
    const surface = this.surfaceAt || this.groundAt;
    const amt = clamp(v.scarf ?? 0, 0, 1);
    // in calm air (start line) the scarf is a shorter, lighter streamer
    const calmL = Math.max(0, 1 - clamp(Math.hypot(v.vx, v.vy) / 900, 0, 1.4) * 2);
    const targetLength = lerp(2.0, 7.2, amt) * (1 - 0.4 * calmL) * (1 + 0.6 * (this.curFlare || 0));
    if (!s || Math.hypot(ax - s.ax, ay - s.ay) > 260) {
      s = s || { px: new Float32Array(SEGMENTS), py: new Float32Array(SEGMENTS), ox: new Float32Array(SEGMENTS), oy: new Float32Array(SEGMENTS), acc: 0, seen: 0, ax, ay };
      s.length = targetLength;
      // lay it out trailing behind the velocity, pre-moving so it starts streaming
      const sp = Math.hypot(v.vx, v.vy);
      const dx = sp > 20 ? -v.vx / sp : -0.7;
      const dy = sp > 20 ? -v.vy / sp : 0.7;
      for (let i = 0; i < SEGMENTS; i++) {
        s.px[i] = ax + dx * s.length * i;
        s.py[i] = ay + dy * s.length * i + i * i * 0.05;
        s.ox[i] = s.px[i] - v.vx * SUBSTEP;
        s.oy[i] = s.py[i] - v.vy * SUBSTEP;
      }
      s.acc = 0;
      this.scarves.set(v.id, s);
    }
    // anchor moves linearly between the previous and the current neck position across substeps
    s.acc += Math.min(dt, 0.1);
    const steps = Math.floor(s.acc / SUBSTEP);
    s.acc -= steps * SUBSTEP;
    const pax = s.ax;
    const pay = s.ay;
    const sp = Math.hypot(v.vx, v.vy);
    const speedK = clamp(sp / 900, 0, 1.4);
    const drag = Math.exp(-5.5 * SUBSTEP);
    const boost = v.boostLevel || 0;
    // unit perpendicular to the flow (for the ripple)
    const fx = sp > 1 ? -v.vx / sp : -1;
    const fy = sp > 1 ? -v.vy / sp : 0;
    for (let k = 1; k <= steps; k++) {
      s.length += (targetLength - s.length) * SCARF_LENGTH_STEP;
      const u = k / steps;
      const sx = pax + (ax - pax) * u;
      const sy = pay + (ay - pay) * u;
      const tt = t - (steps - k) * SUBSTEP;
      s.px[0] = sx;
      s.py[0] = sy;
      s.ox[0] = sx;
      s.oy[0] = sy;
      for (let i = 1; i < SEGMENTS; i++) {
        const vx = (s.px[i] - s.ox[i]) * drag;
        const vy = (s.py[i] - s.oy[i]) * drag;
        s.ox[i] = s.px[i];
        s.oy[i] = s.py[i];
        const tip = i / SEGMENTS;
        const rip = Math.sin(tt * 15 - i * 0.62) * (900 + 1600 * speedK) * tip * (0.35 + speedK) * (1 + 0.16 * boost);
        // a light breeze when slow (start line): the scarf lifts and drifts back instead of hanging dead
        const breeze = calmL * (420 + 180 * Math.sin(tt * 1.7 + i * 0.4)) * (0.4 + tip);
        const ax2 = -fy * rip - breeze;
        const ay2 = fx * rip + 520 * (1 - 0.5 * speedK) * (1 - 0.85 * calmL) - calmL * 160 * Math.sin(tt * 2.3 - i * 0.5);
        s.px[i] += vx + ax2 * SUBSTEP * SUBSTEP;
        s.py[i] += vy + ay2 * SUBSTEP * SUBSTEP;
      }
      // the scarf never sinks into the snow
      if (surface) {
        for (let i = 1; i < SEGMENTS; i++) {
          const gy = surface(s.px[i]) - 1.8;
          if (s.py[i] > gy) {
            s.py[i] = gy;
            s.oy[i] = gy;
          }
        }
      }
      for (let it = 0; it < 3; it++) {
        for (let i = 1; i < SEGMENTS; i++) {
          const dx = s.px[i] - s.px[i - 1];
          const dy = s.py[i] - s.py[i - 1];
          const d = Math.hypot(dx, dy) || 0.0001;
          const diff = (d - s.length) / d;
          if (i === 1) {
            s.px[i] -= dx * diff;
            s.py[i] -= dy * diff;
          } else {
            s.px[i] -= dx * diff * 0.5;
            s.py[i] -= dy * diff * 0.5;
            s.px[i - 1] += dx * diff * 0.5;
            s.py[i - 1] += dy * diff * 0.5;
          }
        }
      }
    }
    if (steps === 0) {
      // frozen frame: keep the chain glued to the anchor without simulating
      const dx = ax - s.px[0];
      const dy = ay - s.py[0];
      if (dx || dy) for (let i = 0; i < SEGMENTS; i++) {
        s.px[i] += dx;
        s.py[i] += dy;
        s.ox[i] += dx;
        s.oy[i] += dy;
      }
    }
    settleScarf(s, surface);
    s.ax = ax;
    s.ay = ay;
    return s;
  }

  drawShield(ctx, v, P, ghost) {
    const t = P.t;
    const dir = Math.atan2(v.vy, v.vx);
    const cx = v.x + Math.sin(v.angle) * 16;
    const cy = v.y - Math.cos(v.angle) * 16;
    const R = 27 + Math.sin(t * 6) * 0.8;
    if (ghost) {
      // other riders: one faint arc, no fill
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, R, dir - 0.7, dir + 0.7);
      ctx.stroke();
      return;
    }
    // local rider: a soft warm crescent of light + one crisp arc with a travelling glint
    const g = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.12);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.85, `rgba(${P.accent[0] | 0},${P.accent[1] | 0},${P.accent[2] | 0},0.22)`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.12, dir - 1.1, dir + 1.1);
    ctx.lineTo(cx, cy);
    ctx.closePath();
    ctx.fill();
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      // tapered: three overlapping arcs, the central part brightest
      const span = 0.95 - k * 0.3;
      ctx.strokeStyle = `rgba(255,255,255,${0.22 + k * 0.18})`;
      ctx.lineWidth = 1.1 + k * 0.35;
      ctx.beginPath();
      ctx.arc(cx, cy, R, dir - span, dir + span);
      ctx.stroke();
    }
    const ga = dir - 0.8 + ((t * 1.6) % 1) * 1.6;
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ga) * R, cy + Math.sin(ga) * R, 1.6, 0, TAU);
    ctx.fill();
  }

  drawHover(ctx, v, P) {
    const t = P.t;
    const cx = v.x + Math.sin(v.angle) * 20;
    const cy = v.y - Math.cos(v.angle) * 20;
    // soft teal shimmer around the body
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 42);
    g.addColorStop(0, 'rgba(190,255,240,0.32)');
    g.addColorStop(0.6, 'rgba(160,240,225,0.12)');
    g.addColorStop(1, 'rgba(160,240,225,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, TAU);
    ctx.fill();
    // three little feathers orbiting slowly
    ctx.fillStyle = 'rgba(240,255,252,0.9)';
    for (let i = 0; i < 3; i++) {
      const a = t * 2.2 + (i * TAU) / 3;
      const fx = cx + Math.cos(a) * 26;
      const fy = cy + Math.sin(a) * 12;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(a + Math.PI / 2 + Math.sin(t * 5 + i) * 0.3);
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.quadraticCurveTo(3.5, -1, 0, 6);
      ctx.quadraticCurveTo(-3.5, -1, 0, -6);
      ctx.fill();
      ctx.restore();
    }
  }

  /**
   * Pit rescue: a little hot-air balloon in the rider's colour comes down on a rope;
   * the rider hangs from it (hands on the rope, board dangling), swaying gently.
   */
  drawBalloon(ctx, v, vs, X, Y, J, ca, sa, P, batch) {
    const t = P.t;
    // The rear glove keeps the rope when the front arm reaches out for balance.
    const grip = 0.5 * (1 - vs.setDown);
    const gx = lerp(J.a1.x, J.a2.x, grip);
    const gy = lerp(J.a1.y, J.a2.y, grip);
    const hx = X + (gx * ca - gy * sa) * K;
    const hy = Y + (gx * sa + gy * ca) * K;
    const e = Math.min(1, vs.rescueAge / 0.7);
    const ease = 1 - (1 - e) * (1 - e) * (1 - e);
    const rope = 34 + 43 * (1 - ease);
    const sway = Math.sin(t * 1.7) * 6;
    const bx = hx - sway;
    const by = hy - rope;
    const rig = vs.rescueRig ?? (vs.rescueRig = {});
    rig.x = bx;
    rig.y = by;
    rig.vx = v.vx;
    rig.vy = v.vy;
    if (batch) {
      drawRescueArtwork(batch, bx, by, hex(v.color), P, 1, !v.isLocal);
      batch.space(0, 0);
      batch.line(bx, by, hx, hy, 1, P.sil, 0.87);
      return;
    }
    drawBalloonAt(ctx, bx, by, v.color, P, 1, t, !v.isLocal);
    // rope from the basket to the hands
    ctx.strokeStyle = rgba(P.sil, 0.85);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo((bx + hx) / 2 + sway * 0.4, (by + hy) / 2, hx, hy);
    ctx.stroke();
  }

  /** Balloons that let go after a rescue: rise and drift away, fading. Call once per frame. */
  drawDeparting(ctx, P, dt, batch = null) {
    for (let i = this.departing.length - 1; i >= 0; i--) {
      const b = this.departing[i];
      b.age += dt;
      if (b.age > 3) {
        this.departing.splice(i, 1);
        continue;
      }
      const u = b.age / 3;
      const drift = 0.23 * (1 - Math.exp(-b.age / 0.23));
      const x = b.x + b.age * 26 + (b.vx - 26) * drift + Math.sin(b.age * 1.4) * 4;
      const y = b.y + b.vy * drift - b.age * (35 + b.age * 22);
      const alpha = (1 - u) * (1 - u);
      const scale = 1 - 0.25 * u;
      if (batch) drawRescueArtwork(batch, x, y, hex(b.color), P, alpha, b.ghost, scale);
      else drawBalloonAt(ctx, x, y, b.color, P, alpha, P.t, b.ghost, scale);
    }
  }

  /** Ghost body colour with a guaranteed luminance gap to the brightest backdrop (snow / haze). */
  ghostBody(P) {
    const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const bright = Math.max(lum(P.snow), lum(P.haze));
    let k = 0.3;
    let c = mix(P.sil, P.haze, k);
    while (k > 0 && bright - lum(c) < 110) {
      k -= 0.05;
      c = mix(P.sil, P.haze, Math.max(0, k));
    }
    return c;
  }
}

/** Limit the last stretch pass and keep its links out of the collision surface. */
function settleScarf(s, surface) {
  const reach = s.length * 1.18;
  for (let i = 1; i < SEGMENTS; i++) {
    const ax = s.px[i - 1];
    const ay = s.py[i - 1];
    const dx = s.px[i] - ax;
    const dy = s.py[i] - ay;
    const distance = Math.hypot(dx, dy);
    const scale = distance > reach ? reach / distance : 1;
    let x = ax + dx * scale;
    let y = ay + dy * scale;
    if (surface) {
      const top = surface(x) - 1.8;
      if (y > top) {
        if (Math.hypot(x - ax, top - ay) <= reach) y = top;
        else {
          // At a cliff lip, a vertical correction can stretch the cloth across the wall.
          let near = 0;
          let far = scale;
          for (let j = 0; j < 6; j++) {
            const middle = (near + far) * 0.5;
            if (ay + dy * middle <= surface(ax + dx * middle) - 1.8) near = middle;
            else far = middle;
          }
          x = ax + dx * near;
          y = Math.min(ay + dy * near, surface(x) - 1.8);
        }
        s.ox[i] += x - s.px[i];
        s.oy[i] = y;
      }
    }
    s.px[i] = x;
    s.py[i] = y;
  }
}

/** centre of mass above the board, in skeleton units (≈ hip height) */
const COM_H = 18;

/* contact probes (board-local, unscaled): [x, y, extra radius] triples; 999 = joint index */
const CONTACT_BOARD = [-17, 0, 0, 17, 0, 0, -12, 0, 0, 12, 0, 0];
const CONTACT_JOINTS = ['hd', 'h', 'k1', 'k2', 'a1', 'a2', 'n'];
const CONTACT_CRASH = [-17, 0, 0, 17, 0, 0, 999, 0, 4.5, 999, 1, 3, 999, 2, 2, 999, 3, 2, 999, 4, 1.5, 999, 5, 1.5, 999, 6, 3];


/** Hot-air balloon with its basket hanging at (bx, by). */
function drawBalloonAt(ctx, bx, by, color, P, alpha, t, ghost, k = 1) {
  if (alpha <= 0.01) return;
  const col = mix(mix(hex(color), P.sil, 0.12 + 0.25 * P.night), P.haze, ghost ? 0.25 : 0);
  const light = mix(col, [255, 255, 255], 0.38);
  const R = 26 * k;
  const cy = by - 14 * k - R * 1.15; // envelope centre
  ctx.save();
  ctx.globalAlpha = alpha;
  // envelope: round top tapering to the mouth
  ctx.beginPath();
  ctx.moveTo(bx - R * 0.32, cy + R * 1.0);
  ctx.bezierCurveTo(bx - R * 1.25, cy + R * 0.35, bx - R * 1.15, cy - R * 1.05, bx, cy - R * 1.05);
  ctx.bezierCurveTo(bx + R * 1.15, cy - R * 1.05, bx + R * 1.25, cy + R * 0.35, bx + R * 0.32, cy + R * 1.0);
  ctx.closePath();
  ctx.fillStyle = rgba(col);
  ctx.fill();
  // lighter gores (vertical stripes) + a soft lit side
  ctx.save();
  ctx.clip();
  ctx.fillStyle = rgba(light);
  for (const off of [-0.55, 0.05]) {
    ctx.beginPath();
    ctx.ellipse(bx + off * R, cy, R * 0.18, R * 1.3, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = rgba(P.shadeDeep || P.sil, 0.25);
  ctx.beginPath();
  ctx.ellipse(bx + R * 0.95, cy + R * 0.1, R * 0.55, R * 1.4, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // mouth band + suspension lines + basket
  ctx.fillStyle = rgba(P.sil);
  ctx.fillRect(bx - R * 0.34, cy + R * 0.98, R * 0.68, 2.2 * k);
  ctx.strokeStyle = rgba(P.sil, 0.8);
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(bx - R * 0.32, cy + R * 1.05);
  ctx.lineTo(bx - 5 * k, by - 7 * k);
  ctx.moveTo(bx + R * 0.32, cy + R * 1.05);
  ctx.lineTo(bx + 5 * k, by - 7 * k);
  ctx.stroke();
  ctx.fillStyle = rgba(mix([120, 80, 50], P.sil, 0.35 + 0.35 * P.night));
  ctx.fillRect(bx - 6 * k, by - 7 * k, 12 * k, 8 * k);
  // burner flame flickering in the mouth
  const fl = 0.7 + 0.3 * Math.sin(t * 17) * Math.sin(t * 7.3 + 1);
  ctx.fillStyle = `rgba(255,190,90,${0.9 * fl})`;
  ctx.beginPath();
  ctx.moveTo(bx - 2.5 * k, cy + R * 1.0);
  ctx.quadraticCurveTo(bx, cy + R * (0.55 - 0.25 * fl), bx + 2.5 * k, cy + R * 1.0);
  ctx.fill();
  if (P.glow) P.glow(bx, cy + R * 0.85, 34 * k, (0.25 + 0.6 * P.night) * fl * alpha);
  ctx.restore();
}
