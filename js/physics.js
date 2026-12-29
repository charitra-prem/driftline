// Arcade car: a real rigid body on four sprung wheel rays, with a hand-shaped tyre model on top.
// Runs at a fixed 200 Hz so a run is repeatable whatever the frame rate.
export const DT = 1 / 200;
const G = 25;
export const WHEELS = [[-0.86, -1.42], [0.86, -1.42], [-0.9, 1.3], [0.9, 1.3]]; // x, z (front is -z): FL FR RL RR
const TOP = 0.35, RIDE = 0.52, TRAVEL = 0.24;
// Edges: a wheel that meets ground much higher than where it was, like the road beside the grass, climbs up to it in a moment instead of being thrown up.
// STEP: what counts as an edge (m, more when fast), CLIMB: how fast it goes up (m/s), REACH: how far above itself a wheel beside the road finds the road. Higher edges are walls, see solids.js.
const STEP = 0.1, CLIMB = 5, REACH = 0.3, SAG = 0.07, h2 = { hit: false }; // SAG: how much a side that hangs over the edge sinks (m)

// Tuned against published measurements of Trackmania's Stadium car (test/handling.mjs prints both side by side).
// Per surface: pull = engine multiplier, grip = share of the road's cornering limit, slide = cornering accel (m/s²) at full
// drift angle, scrub = speed lost while sideways, ang = slide angle at full lock (deg), bite = how fast sideways motion
// is killed, drag = rolling loss, brake. auto = slides by itself when asked for more than its grip.
const D = Math.PI / 180;
export const TYRE = [
  { pull: 1.0, grip: 1, slide: 114, scrub: 34, auto: 0, ang: 23, bite: 14, drag: 0, brake: 25 }, // tarmac
  { pull: 0.9, grip: 0.25, slide: 84, scrub: 18, auto: 1, ang: 21, bite: 7, drag: 0.4, brake: 11 }, // dirt
  { pull: 0.62, grip: 0.05, slide: 27, scrub: 4, auto: 1, ang: 32, bite: 2.4, drag: 0.1, brake: 7 }, // ice
  { pull: 0.55, grip: 0.15, slide: 58, scrub: 14, auto: 1, ang: 19, bite: 5, drag: 0.4, brake: 2.2 }, // grass
  { pull: 1.1, grip: 1, slide: 116, scrub: 44, auto: 0, ang: 22, bite: 18, drag: 0, brake: 26 }, // neon
  { pull: 1.0, grip: 1, slide: 116, scrub: 50, auto: 0, ang: 20, bite: 20, drag: 0.2, brake: 28 }, // wood
  { pull: 0.5, grip: 0.1, slide: 30, scrub: 9, auto: 1, ang: 28, bite: 4, drag: 6, brake: 14 }, // landscape, off the road
];
const curve = (T, v) => { if (v <= T[0][0]) return T[0][1]; for (let i = 1; i < T.length; i++) if (v < T[i][0]) { const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]); } return T[T.length - 1][1]; };
// all speeds in m/s. Engine: strong, then 11, then a long steady 7 that keeps pulling at the top end
const ENG = [[0, 16], [27, 16], [30, 11], [54, 11], [58, 7], [109, 7], [114, 5.5], [160, 5.5], [200, 0]], engine = v => curve(ENG, Math.abs(v));
// fastest turn at full lock (rad/s): the car turns by a steering push, not by its front wheels, so the rate falls slowly with speed
const TURN = [[0, 2.6], [28, 2.4], [42, 2.15], [56, 1.9], [89, 1.48], [136, 1.39], [166, 1.33]];
// cornering limit on road (m/s²)
const LIMIT = [[28, 320], [56, 300], [83, 268], [111, 240], [139, 220]];
export const cornering = (v, surf) => { const T = TYRE[surf] || TYRE[0]; return Math.max(Math.min(v * curve(TURN, v), curve(LIMIT, v) * T.grip), T.auto ? T.slide * 0.85 : 0); };
const FULL = 14; // slide angle (deg) at which the tyres push their hardest
// Road drift, as the Trackmania guides describe it: steer into the corner, then press the brake above 191 km/h. Braking first and
// steering later only grips, unless the two come together or the brake is held through a landing. A tap is remembered for 0.3 s. Letting go of the stick for a moment just as you brake starts one at lower speeds too (a "neo" slide).
// The slide lasts while the brake is held and fades out after it is released; another tap makes it longer.
const DRIFT_FROM = 191 / 3.6, NEO_FROM = 90 / 3.6, WIND = 0.12, FADE = 0.75, AUTO_FROM = 598 / 3.6;
// Speedslide: hold a fast corner on hard road without braking and the tyres start to slide a few degrees along the curve, leaving marks.
// The car keeps its line. Above 400 km/h the slide pulls a steady 10 m/s², more than the engine alone, unless the steering is too sharp.
const GLIDE_FROM = 185 / 3.6, GLIDE_FULL = 245 / 3.6, GLIDE_GAIN = 400 / 3.6, GLIDE_AFTER = 0.25;
// Special pads: they act from the moment the car drives over one until their time is up, a turbo pad ends them early, and nothing else about the car changes.
// 3 reactor: takes most of the weight off, for long floating jumps. 4 engine off: the car rolls freely and still steers and slides.
// 5 springboard: throws the car up. 6 cruise: holds the speed it came with, whatever the pedals say.
const SPECIAL = { 3: 1.8, 4: 3, 5: 0.6, 6: 3 }, FLOAT = 0.72 * G, SPRING = 13;
export const GEARS = [0, 28.3, 45, 65.3, 95, 150];

const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export class Car {
  constructor(collider, terrainH) {
    this.col = collider; this.terrainH = terrainH || (() => -1e3);
    this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.w = [0, 0, 0];
    this.R = new Float64Array(9); this.susp = [0, 0, 0, 0]; this.contact = [0, 0, 0, 0]; this.wsurf = [0, 0, 0, 0]; this.last = [0, 0, 0, 0]; this.rise = [0, 0, 0, 0];
    this.wpos = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]]; this.hit = { hit: false }; this.n = [0, 1, 0];
    this.reset([0, 0, 0], [0, 0, -1], [0, 1, 0]);
  }
  reset(p, f, u, v) {
    this.p = [p[0] + u[0] * (RIDE + 0.02), p[1] + u[1] * (RIDE + 0.02), p[2] + u[2] * (RIDE + 0.02)];
    this.v = v ? v.slice() : [0, 0, 0]; this.w = [0, 0, 0];
    const r = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]];
    this.q = quatFromAxes(r, u, [-f[0], -f[1], -f[2]]);
    Object.assign(this, { steer: 0, drift: false, hold: 0, glide: 0, steerT: 0, steerDir: 0, freeT: 1, armed: 0, pressed: false, pressT: 9, landT: 9, rev: false, caught: false, ease: 0, icy: 0, slip: 0, boost: 0, boostA: 0, boostK: 0, speed: 0, surf: 0, grounded: 0, air: 0, rpm: 0, gear: 1, shift: 0, s: this.s ?? 0, u: 0, offroad: 0, impact: 0, scrape: 0, landed: 0, brakeOn: 0, gas: 0, load: G, flipped: 0, padT: 0, fx: 0, fxT: 0, fxV: 0, slipPow: 0, throttle: 0, stun: 0, edge: 0, tip: 0 }); this.last.fill(0); this.rise.fill(0);
    this.axes();
  }
  axes() {
    const [x, y, z, w] = this.q, R = this.R;
    R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y + z * w); R[2] = 2 * (x * z - y * w); // right
    R[3] = 2 * (x * y - z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z + x * w); // up
    R[6] = 2 * (x * z + y * w); R[7] = 2 * (y * z - x * w); R[8] = 1 - 2 * (x * x + y * y); // back
  }
  // what the hands do, on the ground and in the air: how long the stick has pointed one way, and whether the brake asks for a slide
  hands(dirS, press) {
    const dt = DT; this.pressT = press && !this.pressed ? 0 : this.pressT + dt;
    if (dirS && dirS === this.steerDir) { this.steerT += dt; this.freeT = 0; }
    else if (dirS) { this.steerDir = dirS; this.steerT = 0; this.freeT = 0; this.armed = press && this.pressT < 0.12 ? 1 : 0; } // stick and brake together
    else { this.freeT += dt; if (this.freeT > 0.3) { this.steerDir = 0; this.steerT = 0; } }
    if (press && !this.pressed) this.armed = this.steerDir ? (this.freeT > 0.02 ? 2 : 1) : 0; // 1: braked while steering, 2: braked just after letting go of the stick
    if (!press && this.pressT > 0.3) this.armed = 0; // a short tap is remembered for a moment
    this.pressed = press;
  }
  special(pad, nx, ny, nz) {
    const v = this.v; this.padId = pad; this.padWait = 1; this.padT = 1; this.boostK = this.fx = pad.k; this.fxT = pad.time || SPECIAL[pad.k]; this.fxV = this.speed; if (pad.k !== 5) return;
    const up = (pad.up || SPRING) - (v[0] * nx + v[1] * ny + v[2] * nz); v[0] += nx * up; v[1] += ny * up; v[2] += nz * up;
  }
  // steer -1..1 (right +), gas 0..1, brake 0..1
  step(input, pads) {
    const dt = DT, p = this.p, v = this.v, w = this.w, R = this.R;
    // steering slew: quick, but not instant
    const st = clamp(input.steer, -1, 1), rate = 20; // full lock in 50 ms
    this.steer += clamp(st - this.steer, -rate * dt, rate * dt); this.gas = input.gas; this.brakeOn = input.brake;
    const rx = R[0], ry = R[1], rz = R[2], ux = R[3], uy = R[4], uz = R[5], bx = R[6], by = R[7], bz = R[8];
    let ax = 0, ay = -G, az = 0, tx = 0, ty = 0, tz = 0, hits = 0, nx = 0, ny = 0, nz = 0, surfVote = null, deep = 0, roadS = -1, roadU = 0, push = 0;
    const K = 118, C = 9.5, step = STEP + 0.0015 * this.speed; // fast on a curved wall the ground also comes up quickly
    for (let i = 0; i < 4; i++) {
      const lx = WHEELS[i][0], lz = WHEELS[i][1];
      const ox = rx * lx + bx * lz, oy = ry * lx + by * lz, oz = rz * lx + bz * lz; // lever arm at body height
      const wx = p[0] + ox + ux * TOP, wy = p[1] + oy + uy * TOP, wz = p[2] + oz + uz * TOP, L = TOP + RIDE + TRAVEL * 0.5;
      const h = this.col.ray(wx, wy, wz, -ux, -uy, -uz, L, this.hit);
      let t = 1e9, hnx, hny, hnz, sf;
      if (h.hit) { t = h.t; hnx = h.nx; hny = h.ny; hnz = h.nz; sf = h.surf; }
      else if (uy > 0.3) { // landscape height field
        const ty0 = this.terrainH(wx, wz), d = (wy - ty0) / uy;
        if (d < L) { t = d; const e = 0.8; hnx = (this.terrainH(wx - e, wz) - this.terrainH(wx + e, wz)) / (2 * e); hnz = (this.terrainH(wx, wz - e) - this.terrainH(wx, wz + e)) / (2 * e); const l = Math.hypot(hnx, 1, hnz); hnx /= l; hny = 1 / l; hnz /= l; sf = 6; }
        if (sf === 6 && this.col.ray(wx + ux * REACH, wy + uy * REACH, wz + uz * REACH, -ux, -uy, -uz, REACH, this.hit).hit) { h.t -= REACH; t = h.t; hnx = h.nx; hny = h.ny; hnz = h.nz; sf = h.surf; } // the road beside it, just out of reach
      }
      if (t > L) { this.contact[i] = 0; this.susp[i] += (-TRAVEL * 0.5 - this.susp[i]) * 0.06; this.wsurf[i] = -1; this.last[i] = -TRAVEL * 0.5; this.rise[i] = 0; continue; }
      let c = TOP + RIDE - t; // + compressed
      const vx = v[0] + w[1] * oz - w[2] * oy, vy = v[1] + w[2] * ox - w[0] * oz, vz = v[2] + w[0] * oy - w[1] * ox;
      const vn = vx * hnx + vy * hny + vz * hnz;
      const jump = c - this.last[i] + vn * dt; this.last[i] = c; if (jump > step) { this.rise[i] += jump; this.edge = 0.25; } else if (jump < -step) this.rise[i] = 0;
      if (this.rise[i] > 0) { this.rise[i] = Math.max(0, this.rise[i] - Math.min(CLIMB, this.rise[i] / 0.07 + 0.2) * dt); c -= this.rise[i]; }
      let F = G / 4 + K * c - C * vn; if (c > TRAVEL * 0.6) F += (c - TRAVEL * 0.6) * 900; if (F < 0) F = 0;
      ax += hnx * F; ay += hny * F; az += hnz * F;
      const fx = ux * F, fy = uy * F, fz = uz * F; tx += oy * fz - oz * fy; ty += oz * fx - ox * fz; tz += ox * fy - oy * fx;
      if (c > TRAVEL) deep = Math.max(deep, c - TRAVEL);
      hits++; nx += hnx; ny += hny; nz += hnz; push += F; this.susp[i] = clamp(c, -TRAVEL * 0.5, TRAVEL); this.contact[i] = 1; this.wsurf[i] = sf;
      const wp = this.wpos[i], tt = Math.max(0, t); wp[0] = wx - ux * tt; wp[1] = wy - uy * tt; wp[2] = wz - uz * tt;
      if (surfVote === null || i >= 2) surfVote = sf; if (h.hit && sf < 6) { roadS = h.s; roadU = h.u; }
    }
    // One side over the edge of a raised road. While the middle of the car is above the road it rests on its floor, a little tilted. Once the middle is past the edge it tips and slides off.
    let tip = 0;
    const side = this.col.path?.S[Math.round(roadS / 2)]; if (hits && hits < 4 && surfVote < 6 && (!side || Math.abs(roadU) > side.w / 2 - 3)) for (const a of [0, 2]) { // only at the sides, not at the end of a ramp
      const l = this.contact[a], i = l ? a + 1 : a, j = l ? a : a + 1; if (this.contact[i] || !this.contact[j] || this.wsurf[j] > 5) continue;
      const lx = WHEELS[i][0], lz = WHEELS[i][1], ox = rx * lx + bx * lz, oy = ry * lx + by * lz, oz = rz * lx + bz * lz, wx = p[0] + ox + ux * TOP, wy = p[1] + oy + uy * TOP, wz = p[2] + oz + uz * TOP; if (this.col.ray(wx, wy, wz, -ux, -uy, -uz, 3, h2).hit) continue; // just a wheel in the air
      const g = this.col.ray(p[0] + bx * lz + ux * TOP, p[1] + by * lz + uy * TOP, p[2] + bz * lz + uz * TOP, -ux, -uy, -uz, 3, h2); if (!g.hit) { tip++; this.edge = 0.25; continue; }
      const q = this.wpos[j], k = ux * g.nx + uy * g.ny + uz * g.nz, t = ((wx - q[0]) * g.nx + (wy - q[1]) * g.ny + (wz - q[2]) * g.nz) / Math.max(k, 0.3), c = TOP + RIDE - t - SAG, vx = v[0] + w[1] * oz - w[2] * oy, vy = v[1] + w[2] * ox - w[0] * oz, vz = v[2] + w[0] * oy - w[1] * ox, F = Math.min(120, Math.max(0, G / 4 + K * c - C * (vx * g.nx + vy * g.ny + vz * g.nz)));
      ax += g.nx * F; ay += g.ny * F; az += g.nz * F; const fx = ux * F, fy = uy * F, fz = uz * F; tx += oy * fz - oz * fy; ty += oz * fx - ox * fz; tz += ox * fy - oy * fx; push += F; this.edge = 0.25;
    }
    if (tip) this.tip = Math.min(1, this.tip + dt * 5); else if (this.tip) this.tip = hits ? Math.max(0, this.tip - dt * 5) : this.tip;
    this.load += (push - this.load) * 0.1;
    // bump stop
    if (hits) {
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; this.n[0] = nx; this.n[1] = ny; this.n[2] = nz;
      if (deep > 0) { p[0] += nx * deep * 0.6; p[1] += ny * deep * 0.6; p[2] += nz * deep * 0.6; const vn = v[0] * nx + v[1] * ny + v[2] * nz; if (vn < 0) { v[0] -= nx * vn; v[1] -= ny * vn; v[2] -= nz * vn; } }
      if (this.air > 0.22) { const vn = -(v[0] * nx + v[1] * ny + v[2] * nz); this.landed = Math.max(0.15, Math.min(1, vn / 24)); }
    }
    const wasAir = this.air; this.grounded = hits; this.air = hits ? 0 : this.air + dt;
    if (roadS >= 0) { this.s = roadS; this.u = roadU; }
    else { const S = this.col.path?.S; if (S) { let i = Math.round(this.s / 2); const far = o => (o.x - p[0]) ** 2 + (o.z - p[2]) ** 2 + (o.y - p[1]) ** 2; while (i < S.length - 2 && far(S[i + 1]) < far(S[i])) i++; this.s = Math.max(this.s, i * 2); } } // in the air: keep up with the road below
    if (hits) this.surf = surfVote; this.offroad = hits && surfVote === 6 ? this.offroad + dt : hits ? 0 : this.offroad;
    // torque -> spin (per unit mass inertia)
    const iR = 1 / 1.5, iU = 1 / 2.2, iB = 1 / 0.9;
    let wr = w[0] * rx + w[1] * ry + w[2] * rz, wu = w[0] * ux + w[1] * uy + w[2] * uz, wb = w[0] * bx + w[1] * by + w[2] * bz;
    const tr = tx * rx + ty * ry + tz * rz, tb = tx * bx + ty * by + tz * bz;
    wr += tr * iR * dt; wb += tb * iB * dt;

    // --- tyres ---------------------------------------------------------------
    const T = TYRE[this.surf] || TYRE[0]; let vmag = Math.hypot(v[0], v[1], v[2]); this.throttle = 0;
    if (hits >= 1 && this.stun > 0) { // just after a crash: the tyres have let go, the car slides and turns the way the crash threw it
      const sp = vmag, k = Math.max(0, 1 - 8 * dt / Math.max(sp, 0.1)); v[0] *= k; v[2] *= k; wu *= Math.exp(-1.5 * dt); const kd = Math.exp(-7 * dt); wr *= kd; wb *= kd; this.drift = false; this.glide = 0; this.slip = 0; this.speed = sp; this.vf = -(v[0] * bx + v[1] * by + v[2] * bz); this.slipPow = Math.min(1, sp / 20);
      wr += ((uy * nz - uz * ny) * rx + (uz * nx - ux * nz) * ry + (ux * ny - uy * nx) * rz) * 46 * dt; wb += ((uy * nz - uz * ny) * bx + (uz * nx - ux * nz) * by + (ux * ny - uy * nx) * bz) * 46 * dt;
    } else if (hits >= 1) {
      const load = clamp(this.load / G, 0, 3.2), tyres = this.surf === 2 ? (this.icy = 1) : (this.icy = this.surf === 3 ? 0 : Math.max(0, this.icy - dt)), cold = this.surf === 2 ? 1 : 1 - 0.45 * tyres, grip = cold * (0.35 + 0.65 * Math.min(load, 1)) * (1 + 0.42 * Math.max(0, load - 1)) * Math.min(1, hits / 2) * (1 - 0.9 * this.tip);
      // axes in the contact plane
      let d = -(bx * nx + by * ny + bz * nz), fx = -bx - nx * d, fy = -by - ny * d, fz = -bz - nz * d, l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
      const sx = fy * nz - fz * ny, sy = fz * nx - fx * nz, sz = fx * ny - fy * nx; // right
      let vf = v[0] * fx + v[1] * fy + v[2] * fz, vs = v[0] * sx + v[1] * sy + v[2] * sz; const sp = Math.hypot(vf, vs);
      const s = this.steer, as = Math.abs(s), rev = this.rev = vf < -0.5 && (sp < 10 || this.rev || vf < -0.85 * sp);
      // slip: angle from travel direction to nose, + when the nose points left of travel (car slides right)
      let beta = sp > 3 && !rev ? Math.atan2(vs, vf) : 0; this.slip = beta;
      // enter a drift: brake while turning at speed; loose surfaces slide by themselves; so does landing sideways
      const dirS = as > 0.4 ? Math.sign(s) : 0, press = input.brake > 0.3;
      if (dirS && this.landT < 0.15 && press && !this.drift && this.armed !== 2) this.armed = 1; this.landT += dt; // a brake still held from the air counts as pressed on landing
      this.hands(dirS, press); if (this.armed === 1 && sp < DRIFT_FROM && this.freeT > 0.02) this.armed = 2;
      if (!this.drift && hits >= 3 && !rev) {
        const go = d => { this.drift = true; this.driftDir = d; this.driftT = 0; this.hold = 1; this.caught = false; }, side = () => { go(-Math.sign(beta)); this.hold = 0.5; this.caught = true; }; // caught: thrown into this slide by a sideways landing or a bump, not asked for
        if (this.landT < 0.15 && Math.abs(beta) > 0.42) side();
        else if (!T.auto && this.armed === 1 && this.steerT > WIND && dirS && sp > DRIFT_FROM) { go(dirS); this.armed = 0; }
        else if (!T.auto && this.armed === 2 && dirS === this.steerDir && dirS && sp > NEO_FROM) { go(dirS); this.armed = 0; }
        else if (!T.auto && as > 0.9 && sp > AUTO_FROM) go(Math.sign(s));
        else if (T.auto && press && as > 0.25 && sp > 14) go(Math.sign(s));
        else if (T.auto && as > 0.3 && sp > 20 && as * sp * curve(TURN, sp) > curve(LIMIT, sp) * T.grip * grip) go(Math.sign(s));
        else if (Math.abs(beta) > 0.42) side();
      }
      const ab = Math.abs(beta), road = !T.auto;
      if (this.drift) {
        this.driftT += dt; this.hold = !road || input.brake > 0.3 ? 1 : Math.max(0, this.hold - dt / FADE);
        const letgo = as < 0.18 || this.hold <= 0 || Math.sign(s) !== this.driftDir;
        if (sp < 12 || rev || (letgo && ab < 0.12 && this.driftT > 0.12)) this.drift = false;
      }
      const glideTo = road && !this.drift && !rev && hits >= 3 && !press && input.gas > 0.3 && as > 0.5 && this.steerT > GLIDE_AFTER ? clamp((sp - GLIDE_FROM) / (GLIDE_FULL - GLIDE_FROM), 0, 1) : 0;
      this.glide += clamp(glideTo - this.glide, -5 * dt, 3 * dt); const glide = this.glide * clamp((ny - 0.8) / 0.15, 0, 1); // on steep walls only the marks
      // how hard the path can bend
      const top = curve(TURN, sp), against = this.drift && this.caught && as > 0.4 && Math.sign(s) !== this.driftDir, A = this.drift ? Math.min(T.slide, sp * 2.2) * grip * (against ? 0.45 : 1) : curve(LIMIT, sp) * T.grip * grip;
      let yaw; // desired yaw rate about the road normal, + = left
      if (this.drift) {
        const same = Math.sign(s) === this.driftDir;
        const want = -this.driftDir * (same ? (T.ang * D) * (0.35 + 0.65 * as) * this.hold : 0); // slip we steer towards
        // nose left of travel means beta > 0
        const ease = road && same && !this.caught ? 0.75 * clamp(1 - this.driftT / 0.35, 0, 1) : 0, bend = A * Math.max(ease, clamp(ab / (FULL * D), 0, 1)) / Math.max(sp, 8), dir = ease && ab < 0.15 ? -this.driftDir : Math.sign(beta);
        yaw = dir * bend + clamp((want - beta) * (same ? 4.5 : against ? 7 : 5), against ? -3 : -1.5, against ? 3 : 1.5); // caught and steering out of it: let the car come round quickly
        // wind-up: slower to start the slide than to hold it
        if (this.driftT < 0.15 && !ease) yaw *= 0.55 + 3 * this.driftT; this.ease = ease;
      } else {
        yaw = -s * Math.min(top, sp / 5.5, A * 0.96 / Math.max(sp, 1)) * Math.sign(vf) * Math.min(1, Math.abs(vf));
      }
      wu += (yaw - wu) * (1 - Math.exp(-(this.drift ? 15 : 22) * dt));
      // turn the velocity towards the nose
      if (sp > 0.3) {
        if (sp < 6 || rev) { const k = Math.exp(-20 * dt); v[0] -= sx * vs * (1 - k); v[1] -= sy * vs * (1 - k); v[2] -= sz * vs * (1 - k); }
        else {
          const g = this.drift ? Math.max(this.ease, clamp(ab / (FULL * D), 0, 1)) : clamp(ab / (2.5 * D), 0, 1);
          let turn = Math.min(A * g * dt / sp, ab * (1 - Math.exp(-(this.drift ? 30 : (T.bite + (6 - T.bite) * Math.min(1, glide)) * 4) * dt)));
          turn *= Math.sign(beta); // towards nose
          const c = Math.cos(turn), q = Math.sin(turn); const nf = vf * c + vs * q, ns = vs * c - vf * q;
          const loss = Math.min(sp, T.scrub * (1 - glide) * Math.sin(ab) * (ab > 0.05 ? 1 : 0) * Math.min(1.3, grip) * dt), kk = (sp - loss) / sp;
          const df = nf * kk - vf, ds = ns * kk - vs; vf += df; vs += ds;
          v[0] += fx * df + sx * ds; v[1] += fy * df + sy * ds; v[2] += fz * df + sz * ds;
        }
      }
      // engine, brakes, drag
      let a = 0; const slid = this.drift ? clamp(ab / (FULL * D), 0, 1) : 0; // the more it slides, the more the engine becomes a flat 10
      if (this.fx === 6 && vf > 1) a = clamp((this.fxV - vf) * 6, -60, 60);
      else if (this.fx === 4 && input.gas > 0.02) a = 0;
      else if (input.gas > 0.02 && vf > -1) { const fast = glide * clamp((sp - GLIDE_GAIN) * 0.2, 0, 1) * (1 - 0.6 * clamp((as - 0.85) / 0.15, 0, 1)), flat = Math.max(slid, fast); a += (engine(sp) * (1 - flat) + 10 * flat) * T.pull * input.gas * (this.shift > 0 ? 0.6 : 1); this.throttle = input.gas; }
      else if (input.gas > 0.02) a += 34;
      if (input.brake > 0.02 && this.fx !== 6) { if (vf > 1) a -= T.brake * input.brake * (this.drift ? 0.12 : 1); else if (input.gas < 0.1 && vf > -16 && (rev || sp < 6)) a -= 13 * input.brake; }
      const lift = 1 - Math.min(1, input.gas * 1.5); // off the gas the car slows a lot: 1 + 30% of its speed each second
      a -= Math.sign(vf) * (T.drag + Math.max(0, sp - 95) * 0.03 + lift * (1 + 0.3 * sp * (T.auto && this.surf === 2 ? 0.25 : 1)) + (this.surf === 5 ? 0 : as * sp * 0.012)) * Math.min(1, Math.abs(vf));
      ax += fx * a; ay += fy * a; az += fz * a;
      // slope pulls less than reality, so hills stay fun
      const gn = G * ny; ax += (nx * -gn + 0) * 0; ay += 0; const along = -G * fy; ax -= fx * along * 0.35; ay -= fy * along * 0.35; az -= fz * along * 0.35;
      // hold the body to the road
      const ex = uy * nz - uz * ny, ey = uz * nx - ux * nz, ez = ux * ny - uy * nx;
      wr += (ex * rx + ey * ry + ez * rz) * 46 * (1 - 0.6 * this.tip) * dt; wb += (ex * bx + ey * by + ez * bz) * 46 * (1 - 0.6 * this.tip) * dt; const kd = Math.exp(-7 * dt); wr *= kd; wb *= kd;
      // aero: presses on when fast (keeps crests and loops glued)
      const df = Math.min(9, sp * sp * 0.0016); ax -= nx * df; ay -= ny * df; az -= nz * df;
      this.slipPow = this.drift || ab > 0.15 ? Math.min(1, ab / 0.5) * Math.min(1, sp / 25) : input.brake > 0.3 && sp > 10 ? 0.5 * input.brake : 0;
      this.slipPow = Math.max(this.slipPow, this.glide * (sp > GLIDE_GAIN ? 0.42 : 0.26)); this.speed = sp; this.vf = vf;
    } else {
      this.slipPow = 0; this.glide = 0; this.speed = vmag; this.drift = false; this.slip = 0; this.landT = 0; this.rev = false; this.hands(Math.abs(this.steer) > 0.4 ? Math.sign(this.steer) : 0, input.brake > 0.3);
      const vx = v[0], vz = v[2];
      if (input.brake > 0.3) { const k = Math.exp(-9 * dt); wr *= k; wu *= k; wb *= k; } // air brake: stop rotating
      else { const k = Math.exp(-0.5 * dt); wr *= k; wb *= k; wu += (-this.steer * 0.5 - wu) * 1.6 * dt; }
      // gentle self-righting: nose follows the flight path, roll returns to level
      const sp = Math.max(vmag, 1), tyv = clamp(v[1] / sp, -0.7, 0.7);
      const pitchErr = tyv - -by; wr += (pitchErr * 9 - wr * 4) * dt * Math.min(1, this.air * 2.5); wb += (-ry * 16 - wb * 5) * dt * Math.min(1, this.air * 2.5);
      ax -= vx * 0.03; az -= vz * 0.03;
    }
    // boost pads: each gives one push, not one for every moment spent on it
    this.padWait = (this.padWait || 0) - dt;
    if (pads && hits && roadS >= 0) for (const pad of pads) if (Math.abs(roadS - pad.s) < pad.len / 2 && Math.abs(roadU - pad.u) < pad.half + 0.6 && (this.padId !== pad || this.padWait <= 0)) { if (pad.k > 2) { this.special(pad, nx, ny, nz); continue; } this.fx = 0; this.boost = pad.k > 1 ? 0.9 : 0.65; this.boostA = pad.k > 1 ? 42 : 32; this.boostTo = pad.to || 0; if (pad.to) this.boost = pad.time; this.boostK = pad.k; this.padId = pad; this.padT = 1; this.padWait = 1; }
    if (this.boost > 0) { this.boost -= dt; if (this.boostTo) { const a = clamp((this.boostTo - this.speed) / Math.max(this.boost, 0.08), 0, 320); ax -= bx * a; ay -= by * a; az -= bz * a; } } // a pad from a recorded drive brings the car to the speed it gave there
    if (this.boost > 0 && !this.boostTo) { const a = this.boostA * clamp(this.boost * 2.5, 0, 1) * clamp((135 - this.speed) / 40, 0, 1); if (hits) { ax -= bx * a; ay -= by * a; az -= bz * a; } }

    if (this.stun > 0) this.stun -= dt;
    if (this.fx) { if (this.fx === 3) ay += FLOAT; this.fxT -= dt; if (this.fxT <= 0) this.fx = 0; }
    v[0] += ax * dt; v[1] += ay * dt; v[2] += az * dt;
    p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
    if (this.edge > 0) this.edge -= dt;
    // body against walls and road
    this.scrape = Math.max(0, this.scrape - dt * 6);
    for (let i = 0; i < 6; i++) {
      const lx = i < 4 ? WHEELS[i][0] * 0.82 : 0, lz = i < 4 ? Math.sign(WHEELS[i][1]) * 1.75 : i === 4 ? 0.1 : 1.6, ly = i < 4 ? 0.3 : 0.62, r = i < 4 ? 0.34 : 0.3;
      const ox = rx * lx + ux * ly + bx * lz, oy = ry * lx + uy * ly + by * lz, oz = rz * lx + uz * ly + bz * lz;
      this.col.sphere(p[0] + ox, p[1] + oy, p[2] + oz, r, (cx, cy, cz, dep, wall) => {
        if (!wall && this.edge > 0 && dep > r + 0.1) return; // beside or under the road, not on it
        const e = !wall && this.edge > 0 ? Math.min(dep * 0.7, CLIMB * dt) : Math.min(dep, 0.5) * 0.7; p[0] += cx * e; p[1] += cy * e; p[2] += cz * e;
        const vn = v[0] * cx + v[1] * cy + v[2] * cz; if (vn >= 0) return;
        const j = -vn * (wall ? 1.12 : 1.05); v[0] += cx * j; v[1] += cy * j; v[2] += cz * j;
        if (wall) { const t0 = Math.hypot(v[0], v[1], v[2]); if (t0 > 3) { const k = Math.sqrt(t0 * t0 + 0.4 * vn * vn) / t0; v[0] *= k; v[1] *= k; v[2] *= k; } } // a glancing wall turns you more than it stops you
        const vt = Math.hypot(v[0], v[1], v[2]), los = Math.min(0.5, (wall ? 0.13 : hits > 2 ? 0 : 0.3) * -vn / Math.max(vt, 1) + (wall ? 0.0006 : hits > 2 ? 0 : 0.002)); v[0] *= 1 - los; v[1] *= 1 - los; v[2] *= 1 - los;
        if (-vn > 2.5 && (wall || hits < 3)) this.impact = Math.max(this.impact, Math.min(1, -vn / 22)); this.scrape = 1;
        if (wall) { // glance off: swing the nose along the wall
          const dn = -(bx * cx + by * cy + bz * cz); if (dn < 0) { const dirU = (cx * rx + cy * ry + cz * rz) > 0 ? -1 : 1; wu += dirU * Math.min(1.6, -dn * 6) * 0.5; }
          this.drift = this.drift && Math.abs(vn) < 6;
        } else { const k = 0.9; wr = wr * k + (oz * 0) ; wb *= k; }
      });
    }
    if (p[1] < this.terrainH(p[0], p[2]) + 0.2) { p[1] = this.terrainH(p[0], p[2]) + 0.2; if (v[1] < 0) v[1] = 0; v[0] *= 0.995; v[2] *= 0.995; }
    // integrate rotation
    w[0] = rx * wr + ux * wu + bx * wb; w[1] = ry * wr + uy * wu + by * wb; w[2] = rz * wr + uz * wu + bz * wb;
    const wl = Math.hypot(w[0], w[1], w[2]); if (wl > 14) { w[0] *= 14 / wl; w[1] *= 14 / wl; w[2] *= 14 / wl; }
    const q = this.q, hx = w[0] * dt / 2, hy = w[1] * dt / 2, hz = w[2] * dt / 2, [qx, qy, qz, qw] = q;
    q[0] += hx * qw + hy * qz - hz * qy; q[1] += hy * qw + hz * qx - hx * qz; q[2] += hz * qw + hx * qy - hy * qx; q[3] -= hx * qx + hy * qy + hz * qz;
    const ql = Math.hypot(...q); q[0] /= ql; q[1] /= ql; q[2] /= ql; q[3] /= ql; this.axes();
    this.flipped = R[4] < 0.25 && vmag < 6 ? this.flipped + dt : 0;
    // gearbox (sound, HUD and a small dip in drive on each upshift)
    this.shift -= dt; const g = this.gear;
    if (g < 5 && this.speed > GEARS[g]) { this.gear++; this.shift = 0.09; } else if (g > 1 && this.speed < GEARS[g - 1] * 0.86) this.gear--;
    const lo = this.gear > 1 ? GEARS[this.gear - 1] * 0.62 : 0; const target = clamp((this.speed - lo) / (GEARS[this.gear] - lo), 0, 1.05) * 0.78 + 0.2;
    this.rpm += ((hits ? target : Math.min(1.08, target + 0.2 * input.gas)) - this.rpm) * 0.06; void wasAir;
  }
}
export function quatFromAxes(r, u, b) {
  const m00 = r[0], m10 = r[1], m20 = r[2], m01 = u[0], m11 = u[1], m21 = u[2], m02 = b[0], m12 = b[1], m22 = b[2], t = m00 + m11 + m22; let s;
  if (t > 0) { s = 0.5 / Math.sqrt(t + 1); return [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, 0.25 / s]; }
  if (m00 > m11 && m00 > m22) { s = 2 * Math.sqrt(1 + m00 - m11 - m22); return [0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
  if (m11 > m22) { s = 2 * Math.sqrt(1 + m11 - m00 - m22); return [(m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s]; }
  s = 2 * Math.sqrt(1 + m22 - m00 - m11); return [(m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s];
}
