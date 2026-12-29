// What the car can't pass through: posts, tree trunks, stands, boards, and raised roads from the side and from below.
// js/world/ registers the shapes while it builds them. hit(car) runs after each step of physics.js and only acts when the car's body touches one,
// so driving on the road is exactly what it is without this file. test/solid.mjs checks both.
import { DT } from './physics.js';
const CELL = 8, HALF = [1.02, .62, 2.2], LIFT = .3; // half the car's body, and how far its middle is above car.p
// A crash: SCRAPE is friction along what it hits (less on thin things, the car slips round them), TURN how hard the car is to turn (for each kg, m²),
// BACK the part of the speed that comes back from a wall, at most BACK_MAX m/s. DAZE: for how long the tyres have no grip after the hardest crash (s)
const SCRAPE = .28, SCRAPE_THIN = .1, TURN = 1.95, BACK = .12, BACK_MAX = 4, DAZE = .55;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// Light things give way when they are hit harder than GIVE m/s: the car goes on, that many m/s slower. js/app/knock.js throws them aside in the picture.
const LIGHT = { 'corner board': 7, flag: 4, 'candy cane': 4, present: 3, snowman: 5 }, GIVE = 5;
// Bushes: the car ploughs through, slowed by this much (m/s²). It takes about 80 km/h to come out on the other side of a bush
const LEAVES = 90;
export class Solids {
  constructor() { this.list = []; this.grid = new Map(); this.down = []; } // down: light things that were knocked over in this run
  // everything stands again
  mend() { for (const o of this.down) o.down = false; this.down.length = 0; }
  // o and what belongs to it, like the legs of a board. knocked(parts, velocity of the car) shows it
  knock(o, v) { const m = q => q.k === 0 ? [q.x, q.z] : q.k === 1 ? [(q.a[0] + q.b[0]) / 2, (q.a[2] + q.b[2]) / 2] : [q.c[0], q.c[2]], a = m(o), far = o.name === 'corner board' ? 4.3 : o.name === 'candy cane' ? 2 : .1, all = this.list.filter(q => q.name === o.name && Math.hypot(m(q)[0] - a[0], m(q)[1] - a[1]) < far); for (const q of all) { q.down = true; this.down.push(q); } this.knocked?.(all, v.slice()); }
  put(o, lo, hi) { // lo and hi: the shape's extent seen from above
    const e = 2.6; this.list.push(o); for (let x = Math.floor((lo[0] - e) / CELL); x <= Math.floor((hi[0] + e) / CELL); x++) for (let z = Math.floor((lo[1] - e) / CELL); z <= Math.floor((hi[1] + e) / CELL); z++) { const k = x * 8192 + z; let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(o); } return o;
  }
  // an upright post or trunk
  post(x, z, r, y0, y1, name = '') { return this.put({ k: 0, name, x, z, r, y0, y1 }, [x - r, z - r], [x + r, z + r]); }
  // a rod between any two points; upright ones become posts
  rod(a, b, r, name = '') {
    if (Math.hypot(a[0] - b[0], a[2] - b[2]) < Math.abs(a[1] - b[1]) * .12) return this.post((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, r + Math.hypot(a[0] - b[0], a[2] - b[2]) / 2, Math.min(a[1], b[1]), Math.max(a[1], b[1]), name);
    return this.put({ k: 1, name, a, b, r, y0: Math.min(a[1], b[1]) - r, y1: Math.max(a[1], b[1]) + r }, [Math.min(a[0], b[0]) - r, Math.min(a[2], b[2]) - r], [Math.max(a[0], b[0]) + r, Math.max(a[2], b[2]) + r]);
  }
  // a box: middle, three axes of length 1, half sizes. slab: a piece of road, seen from its top: { ends: [left, right, back, front] that are open }
  box(c, X, Y, Z, h, name = '', slab = null) {
    const e = k => Math.abs(X[k]) * h[0] + Math.abs(Y[k]) * h[1] + Math.abs(Z[k]) * h[2]; return this.put({ k: 2, name, c, ax: [X, Y, Z], h, slab, y0: c[1] - e(1), y1: c[1] + e(1) }, [c[0] - e(0), c[2] - e(2)], [c[0] + e(0), c[2] + e(2)]);
  }
  // hands back a shape builder (Geo in gfx.js) whose boxes and tubes are solid too
  from(g, name) {
    const me = this; return { g, get count() { return g.count; }, build: () => g.build(), quad: (...a) => g.quad(...a), v: (...a) => g.v(...a),
      box(c, hx, hy, hz, col, m, R = [1, 0, 0], F = [0, 0, 1], t = 1, Up = [0, 1, 0]) { me.box(c, R, Up, F, [hx, hy, hz], name); return g.box(c, hx, hy, hz, col, m, R, F, t, Up); },
      tube(p, r, ...a) { for (let i = 0; i < p.length - 1; i++) me.rod(p[i], p[i + 1], Array.isArray(r) ? (r[i] + r[i + 1]) / 2 : r, name); return g.tube(p, r, ...a); } };
  }
  // The deepest touch between the car and one shape: direction that frees the car, and how far. null when apart
  touch(o, C, A, v) {
    if (o.k === 2) {
      let best = 1e9, n = null; const d = [C[0] - o.c[0], C[1] - o.c[1], C[2] - o.c[2]], s = o.slab; if (s && dot(d, o.ax[1]) + LIFT * (1 - dot(A[1], o.ax[1])) > o.h[1] - (Math.abs(o.ax[1][1]) < .6 ? 0 : .2)) return null; // on or above the road: that is for physics.js
      for (let i = 0; i < 6; i++) {
        const own = i > 2, a = own ? A[i - 3] : o.ax[i], p = dot(d, a); let R = own ? HALF[i - 3] : o.h[i]; for (let k = 0; k < 3; k++) R += own ? Math.abs(dot(o.ax[k], a)) * o.h[k] : Math.abs(dot(A[k], a)) * HALF[k];
        const pen = R - Math.abs(p); if (pen <= 0) return null; if (own && s) continue; if (s && (i === 1 ? p > 0 : !s[(i === 0 ? 0 : 2) + (p > 0 ? 1 : 0)])) continue;
        if (pen < best) { best = pen; n = p < 0 ? [-a[0], -a[1], -a[2]] : a; }
      }
      return n && { n, d: best };
    }
    let lx, lz, d;
    if (o.k === 0) { // against the car's outline as seen from above
      const f = Math.hypot(A[2][0], A[2][2]); if (f < .2) return null; const bx = A[2][0] / f, bz = A[2][2] / f, dx = o.x - C[0], dz = o.z - C[2]; lx = dx * bz - dz * bx; lz = dx * bx + dz * bz;
      const u = Math.abs(lx) - HALF[0], w = Math.abs(lz) - HALF[2]; if (u > o.r || w > o.r || (u > 0 && w > 0 && u * u + w * w > o.r * o.r)) return null;
      const n = this.away(lx, lz, u, w, o.r, v[0] * bx + v[2] * bz); return { n: [n[0] * bz + n[1] * bx, 0, -n[0] * bx + n[1] * bz], d: n[2] };
    }
    const P = q => { const e = [q[0] - C[0], q[1] - C[1], q[2] - C[2]]; return [dot(e, A[0]), dot(e, A[1]), dot(e, A[2])]; }, a = P(o.a), b = P(o.b), at = t => [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * t), D = t => { const q = at(t), e = [0, 1, 2].map(k => Math.abs(q[k]) - HALF[k]), m = Math.max(...e); return m < 0 ? m : Math.hypot(...e.map(x => Math.max(0, x))); };
    let t0 = 0, t1 = 1; for (let i = 0; i < 16; i++) { const p = t0 + (t1 - t0) / 3, q = t1 - (t1 - t0) / 3; if (D(p) < D(q)) t1 = q; else t0 = p; } const t = (t0 + t1) / 2; d = D(t); if (d >= o.r) return null;
    const q = at(t), e = [0, 1, 2].map(k => Math.abs(q[k]) - HALF[k]); let n; if (e[1] > Math.max(e[0], e[2])) n = [0, -Math.sign(q[1] || 1), 0]; else { const w = this.away(q[0], q[2], e[0], e[2], o.r, dot(v, A[2])); n = [w[0], 0, w[1]]; d = o.r - w[2]; }
    return { n: [0, 1, 2].map(k => A[0][k] * n[0] + A[1][k] * n[1] + A[2][k] * n[2]), d: o.r - d };
  }
  // a thin thing at (x, z) in the car's own frame: straight on it stops the car, off centre the nose slides round it
  away(x, z, u, w, r, vz) {
    if (u > 0 && w > 0) { const l = Math.hypot(u, w); return [-Math.sign(x) * u / l, -Math.sign(z) * w / l, r - l]; }
    if (u > w) return [-Math.sign(x || 1), 0, r - u]; const k = r < 1.4 && Math.abs(vz) > 3 ? (x < 0 ? -1 : 1) * (.45 + .35 * Math.min(1, Math.abs(x) / HALF[0])) : 0, l = Math.hypot(k, 1); return [-k / l, -Math.sign(z || 1) / l, (r - w) * l];
  }
  // Where on the car it was hit, sideways and lengthways from its middle
  spot(o, n, C, A) {
    return [0, 2].map(k => { const a = A[k], H = HALF[k], e = q => (q[0] - C[0]) * a[0] + (q[1] - C[1]) * a[1] + (q[2] - C[2]) * a[2]; let lo, hi;
      if (o.k === 0) lo = hi = (o.x - C[0]) * a[0] + (o.z - C[2]) * a[2]; else if (o.k === 1) { lo = Math.min(e(o.a), e(o.b)); hi = Math.max(e(o.a), e(o.b)); } else { const m = e(o.c), w = Math.abs(dot(o.ax[0], a)) * o.h[0] + Math.abs(dot(o.ax[1], a)) * o.h[1] + Math.abs(dot(o.ax[2], a)) * o.h[2]; lo = m - w; hi = m + w; }
      lo = clamp(lo, -H, H); hi = clamp(hi, -H, H); return (lo + hi) / 2 + clamp(-dot(n, a) / .2, -1, 1) * (hi - lo) / 2; });
  }
  // The crash itself. The thing stands still and the car is heavy: speed straight into it is lost, speed along it stays, less some friction. A hit off the middle
  // turns the car instead of stopping it. Everything grows with the speed, and the car never comes back from a wall like a ball.
  crash(car, o, n, C, A) {
    const v = car.v, w = car.w, U = A[1], [x, z] = this.spot(o, n, C, A), r = A[0].map((t, k) => t * x + A[2][k] * z), spin = dot(w, U), arm = (r[1] * n[2] - r[2] * n[1]) * U[0] + (r[2] * n[0] - r[0] * n[2]) * U[1] + (r[0] * n[1] - r[1] * n[0]) * U[2];
    const speed = Math.hypot(...v), vn = dot(v, n) + spin * arm; if (vn >= 0) return; const road = o.name === 'road', thin = o.k === 0 ? o.r < 1.4 : o.k === 1, back = road || vn > -4 ? 0 : Math.min(BACK * -vn, BACK_MAX);
    const light = LIGHT[o.name], gives = light && vn < -GIVE, J = gives ? Math.min(light, -vn) : (back - vn) / (1 + arm * arm / TURN), t = v.map((q, k) => q - n[k] * dot(v, n)), slide = Math.hypot(...t), rub = slide > .01 ? Math.min(1, (thin || road ? SCRAPE_THIN : SCRAPE) * J / slide) : 0, up = v[1];
    for (let k = 0; k < 3; k++) v[k] += n[k] * J - t[k] * rub; if (v[1] > 0) v[1] = Math.min(v[1], Math.max(0, up)); // never thrown up
    const now = Math.hypot(...v); if (now > speed) for (let k = 0; k < 3; k++) v[k] *= speed / now;
    const turn = clamp(spin + J * arm / TURN, -6, 6) - spin; for (let k = 0; k < 3; k++) w[k] += U[k] * turn; car.scrape = 1;
    if (J > 2.5 || gives) { car.impact = Math.max(car.impact, Math.min(1, J / 22)); if (gives) { this.knock(o, v); return; } car.drift = false; if (!road && J > 5) car.stun = Math.max(car.stun, DAZE * Math.min(1, J / 45)); }
  }
  // wedged between several things: free it from each in turn, a few times over
  hit(car, ground) { let n = 0; for (let i = 0; i < 12; i++) { const k = this.once(car, ground); n += k; if (k < 2) break; } return n; }
  once(car, ground) {
    const near = this.grid.get(Math.floor(car.p[0] / CELL) * 8192 + Math.floor(car.p[2] / CELL)); if (!near) return 0; const R = car.R, A = [[R[0], R[1], R[2]], [R[3], R[4], R[5]], [R[6], R[7], R[8]]], p = car.p, v = car.v; let n = 0;
    for (const o of near) {
      if (o.down) continue;
      const C = [p[0] + R[3] * LIFT, p[1] + R[4] * LIFT, p[2] + R[5] * LIFT]; if (C[1] - 2.4 > o.y1 || C[1] + 2.4 < o.y0) continue; const tall = Math.abs(R[1]) * HALF[0] + Math.abs(R[4]) * HALF[1] + Math.abs(R[7]) * HALF[2]; if (C[1] - tall > o.y1 || C[1] + tall < o.y0) continue;
      let q = this.touch(o, C, A, v); if (!q) continue;
      if (o.name === 'bush') { const l = Math.hypot(v[0], v[2]), m = Math.max(0, 1 - LEAVES * DT / Math.max(l, .1)); if (l > 3) { v[0] *= m; v[2] *= m; car.scrape = 1; } continue; }
      if (o.k === 0 && v[1] < 0 && o.y1 - C[1] + tall < .4 && o.y1 > ground(p[0], p[2]) + .5) q = { n: [0, 1, 0], d: o.y1 - C[1] + tall }; // came down on top of it
      if (q.n[1] < -.5 && p[1] < ground(p[0], p[2]) + 1.1) { const l = Math.hypot(v[0], v[2]); if (l > .5) q = { n: [-v[0] / l, 0, -v[2] / l], d: Math.min(.5, l * .006) }; } // no room below: it is stuck under something and goes back
      if (Math.abs(q.n[1]) < .6) { const l = Math.hypot(q.n[0], q.n[2]); q = { n: [q.n[0] / l, 0, q.n[2] / l], d: q.d / l }; } // a leaning car is not lifted or pressed down
      const side = o.name === 'road'; n++; const m = Math.min(q.d, side ? .15 : .8); for (let k = 0; k < 3; k++) p[k] += q.n[k] * m; // beside a road the car is moved off gently
      this.crash(car, o, q.n, C, A);
    }
    return n;
  }
}
// The road itself: boxes under its surface, bent along with tall walls. Nothing is added above it
export function roadSolids(solids, path, road, wood) {
  const { S, N } = path, { pos, nor, C } = road, P = k => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]], Q = k => [nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]];
  for (let i = 0; i < N - 1; i++) {
    const o = S[i]; if (o.gap || S[i + 1].gap) continue; const row = i * C, th = o.surf === wood ? .7 : 1.25;
    for (let a = 0; a < C - 1;) { // columns that lie in one plane make one box
      let b = a + 1; const n0 = Q(row + a); while (b < C - 1 && dot(n0, Q(row + b + 1)) > .985) b++;
      const p = P(row + a), q = P(row + b), p2 = P(row + C + a), q2 = P(row + C + b), mid = [0, 1, 2].map(k => (p[k] + q[k] + p2[k] + q2[k]) / 4), X = [0, 1, 2].map(k => q[k] - p[k] + q2[k] - p2[k]), F = [0, 1, 2].map(k => p2[k] - p[k] + q2[k] - q[k]), lx = Math.hypot(...X), x = X.map(t => t / lx), fd = dot(F, x), f0 = F.map((t, k) => t - x[k] * fd), lf = Math.hypot(...f0), f = f0.map(t => t / lf), y = [f[2] * x[1] - f[1] * x[2], f[0] * x[2] - f[2] * x[0], f[1] * x[0] - f[0] * x[1]]; if (dot(y, n0) < 0) y.forEach((t, k) => { y[k] = -t; });
      const deep = o.lip ? th : th + clamp(dot([mid[0] - o.x, mid[1] - o.y, mid[2] - o.z], o.u), 0, o.edge || 0) * .9; // the underside is flat, also where the edges of the road curve up (structures.js)
      solids.box(mid.map((t, k) => t - y[k] * deep / 2), x, y, f, [lx / 4 + (a === 0 && b === C - 1 ? .3 : .1), deep / 2, lf / 4 + .05], 'road', [a === 0, b === C - 1, i === 0 || S[i - 1].gap, i >= N - 2 || S[i + 2]?.gap]); a = b;
    }
  }
}
