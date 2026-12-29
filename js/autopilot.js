// A simple driver that follows the middle-ish of the road. Used to check that a track can be finished,
// to set medal times, and to drive the car behind the title screen.
import { cornering } from './physics.js';
import { section } from './track.js';
export class Autopilot {
  constructor(path, skill = 1, margin = 3.6) { // margin: how far the line stays from the edges
    this.path = path; this.skill = skill; const { S, N } = path;
    // racing line: relaxed towards minimum curvature inside the road
    const off = new Float32Array(N), px = S.map(o => o.x), pz = S.map(o => o.z);
    const lim = i => Math.max(0, S[i].w / 2 - margin), room = (path.guards?.length || path.ramps?.length) ? S.map((o, i) => { let a = -lim(i), b = lim(i); for (let d = -4; d <= 4; d++) { const f = S[Math.max(0, Math.min(N - 1, i + d))].free; if (f) { a = Math.max(a, f[0] + Math.min(2.4, margin)); b = Math.min(b, f[1] - Math.min(2.4, margin)); } } return a > b ? [(a + b) / 2, (a + b) / 2] : [a, b]; }) : null; // room: what the blocks on the road leave free
    for (let it = 0; it < 900; it++) for (let i = 3; i < N - 3; i++) {
      if (S[i].loop || S[i].gap) { continue; }
      const a = i - 3, b = i + 3, ax = px[a] + S[a].r[0] * off[a], az = pz[a] + S[a].r[2] * off[a], bx = px[b] + S[b].r[0] * off[b], bz = pz[b] + S[b].r[2] * off[b];
      const mx = (ax + bx) / 2 - px[i], mz = (az + bz) / 2 - pz[i], t = mx * S[i].r[0] + mz * S[i].r[2];
      off[i] += ((room ? Math.max(room[i][0], Math.min(room[i][1], t)) : Math.max(-lim(i), Math.min(lim(i), t))) - off[i]) * 0.5;
    }
    this.off = off;
    this.X = S.map((o, i) => [o.x + o.r[0] * off[i], o.y + o.r[1] * off[i], o.z + o.r[2] * off[i]]);
    // tall lips: ride the wall instead of the flat road
    if (path.lip) {
      const out = S.map(o => -Math.sign(o.k)), wide = 9; // which side is the outside of the bend, eased in and out so the line sways from wall to wall
      for (let i = 0; i < N; i++) for (const side of [-1, 1]) {
        const o = S[i], l = o.lip?.[side]; if (!l) continue; let c = 0; for (let d = -wide; d <= wide; d++) if (out[Math.max(0, Math.min(N - 1, i + d))] === side) c++; if (!c) continue;
        const q = Math.min(l.a, c / (2 * wide + 1) * 1.15), t = q * q * (3 - 2 * q), [x, h] = section(o, off[i] + (side * (o.w / 2 + l.len * .7) - off[i]) * t); this.X[i] = [0, 1, 2].map(k => [o.x, o.y, o.z][k] + o.r[k] * x + o.u[k] * h);
      }
    }
    const vmax = new Float32Array(N).fill(150);
    for (let i = 6; i < N - 6; i++) {
      const a = this.X[i - 6], b = this.X[i], c = this.X[i + 6]; const A = Math.hypot(b[0] - a[0], b[2] - a[2]), B = Math.hypot(c[0] - b[0], c[2] - b[2]), C = Math.hypot(c[0] - a[0], c[2] - a[2]);
      const cr = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])), k = S[i].loop ? 0 : 2 * cr / (A * B * C + 1e-6);
      const wall = S[i].lip?.[S[i].k > 0 ? -1 : 1]; if (wall && wall.a > .1) continue; // the wall holds the car at any speed
      if (k > 0.002) { let v = 150; while (v > 12 && v * v * k > cornering(v, S[i].surf) * (path.flat && S[i].surf > 0 && S[i].surf < 4 ? .3 : .8) * skill * (1 + Math.abs(S[i].bank) * .5)) v -= 1; vmax[i] = v; }
    }
    if (path.v) for (let i = 0; i < N; i++) { let m = 0; for (let d = -3; d <= 3; d++) m = Math.max(m, path.v[Math.max(0, Math.min(N - 1, i + d))]); vmax[i] = Math.min(vmax[i], Math.max(12, m * (.9 + .2 * skill) + 2)); } // no faster than the person who drove the map
    const dec = [30, 16, 7, 11, 30, 32]; for (let i = N - 2; i >= 0; i--) vmax[i] = Math.min(vmax[i], Math.sqrt(vmax[i + 1] ** 2 + 2 * dec[S[i].surf] * 2));
    this.vmax = vmax; this.out = { steer: 0, gas: 1, brake: 0 };
  }
  drive(car) {
    const { N, S } = this.path, i = Math.max(0, Math.min(N - 1, Math.round(car.s / 2))), v = car.speed, R = car.R;
    const la = Math.min(N - 1, i + Math.round((7 + v * 0.26) / 2)), t = this.X[la], dx = t[0] - car.p[0], dy = t[1] - car.p[1], dz = t[2] - car.p[2];
    const f = -(dx * R[6] + dy * R[7] + dz * R[8]), r = dx * R[0] + dy * R[1] + dz * R[2];
    let a = Math.atan2(r, Math.max(f, 1)); if (car.drift) a += 0.55 * -car.slip; // aim with the direction of travel when sliding
    const o = this.out; o.steer = Math.max(-1, Math.min(1, a * (S[i].loop ? 3.2 : 4.2)));
    const lim = this.vmax[Math.min(N - 1, i + Math.round(v * 0.05))]; o.gas = v < lim + 1 ? 1 : 0; o.brake = v > lim + 5 ? 1 : 0; if (!car.grounded) { o.brake = 0; o.steer = 0; o.gas = 1; } else if (o.brake && !car.drift && S[i].surf !== 1 && Math.abs(o.steer) > .38 && v > 53) o.brake = 0; // a brake press while steering starts a slide: just let go of the gas
    if (this.path.flat && car.grounded && !S[i].loop && v > 12) { // open road without a bowl: look where the car is sliding to and save it before the edge
      const T = .75, V = car.v, j = Math.min(N - 1, i + Math.round(v * T / 2)); let q = S[j], bd = 1e9; const x = car.p[0] + V[0] * T, z = car.p[2] + V[2] * T; for (let n = Math.max(0, j - 4); n <= Math.min(N - 1, j + 2); n++) { const d = (S[n].x - x) ** 2 + (S[n].z - z) ** 2; if (d < bd) { bd = d; q = S[n]; } }
      const u = (x - q.x) * q.r[0] + (z - q.z) * q.r[2], room = q.w / 2 - 2.5, over = Math.abs(u) - room;
      if (over > 0) { o.gas = 0; o.brake = 0; o.steer = Math.max(-1, Math.min(1, o.steer - Math.sign(u) * Math.min(1, over / 6))); }
    }
    return o;
  }
}
