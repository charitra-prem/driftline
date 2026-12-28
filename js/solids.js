// What the car can't pass through: posts, tree trunks, stands, boards, and raised roads from the side and from below.
// js/world/ registers the shapes while it builds them. hit(car) runs after each step of physics.js and only acts when the car's body touches one,
// so driving on the road is exactly what it is without this file. test/solid.mjs checks both.
const SCRAPE = .45, CELL = 8, HALF = [1.02, .62, 2.2], LIFT = .3; // SCRAPE: friction along what it hits; half the car's body, and how far its middle is above car.p
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export class Solids {
  constructor() { this.list = []; this.grid = new Map(); }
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
      let best = 1e9, n = null; const d = [C[0] - o.c[0], C[1] - o.c[1], C[2] - o.c[2]], s = o.slab; if (s && dot(d, o.ax[1]) > o.h[1] - (Math.abs(o.ax[1][1]) < .6 ? 0 : .45)) return null; // on or above the road: that is for physics.js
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
    if (u > w) return [-Math.sign(x || 1), 0, r - u]; const k = r < .8 && Math.abs(vz) > 3 ? .35 * clamp(x / HALF[0], -1, 1) : 0, l = Math.hypot(k, 1); return [-k / l, -Math.sign(z || 1) / l, (r - w) * l];
  }
  // wedged between several things: free it from each in turn, a few times over
  hit(car, ground) { let n = 0; for (let i = 0; i < 4; i++) { const k = this.once(car, ground); n += k; if (k < 2) break; } return n; }
  once(car, ground) {
    const near = this.grid.get(Math.floor(car.p[0] / CELL) * 8192 + Math.floor(car.p[2] / CELL)); if (!near) return 0; const R = car.R, A = [[R[0], R[1], R[2]], [R[3], R[4], R[5]], [R[6], R[7], R[8]]], p = car.p, v = car.v; let n = 0;
    for (const o of near) {
      const C = [p[0] + R[3] * LIFT, p[1] + R[4] * LIFT, p[2] + R[5] * LIFT]; if (C[1] - 2.4 > o.y1 || C[1] + 2.4 < o.y0) continue; const tall = Math.abs(R[1]) * HALF[0] + Math.abs(R[4]) * HALF[1] + Math.abs(R[7]) * HALF[2]; if (C[1] - tall > o.y1 || C[1] + tall < o.y0) continue;
      let q = this.touch(o, C, A, v); if (!q) continue;
      if (o.k === 0 && v[1] < 0 && o.y1 - C[1] + tall < .4 && o.y1 > ground(p[0], p[2]) + .5) q = { n: [0, 1, 0], d: o.y1 - C[1] + tall }; // came down on top of it
      if (q.n[1] < -.5 && p[1] < ground(p[0], p[2]) + 1.1) { const l = Math.hypot(v[0], v[2]); if (l > .5) q = { n: [-v[0] / l, 0, -v[2] / l], d: Math.min(.5, l * .006) }; } // no room below: it is stuck under something and goes back
      if (Math.abs(q.n[1]) < .6) { const l = Math.hypot(q.n[0], q.n[2]); q = { n: [q.n[0] / l, 0, q.n[2] / l], d: q.d / l }; } // a leaning car is not lifted or pressed down
      const up = v[1]; n++; const m = Math.min(q.d, .8); for (let k = 0; k < 3; k++) p[k] += q.n[k] * m; const vn = dot(v, q.n); if (vn >= 0) continue;
      // Heavy, not springy: all speed into the thing is gone, and what is left scrapes along it. The harder the hit, the more of that goes too. The nose turns a little along the surface.
      const speed = Math.hypot(...v), t = v.map((x, k) => x - q.n[k] * vn), slide = Math.hypot(...t), head = -vn / Math.max(speed, .1), left = slide > .01 ? Math.max(0, slide - SCRAPE * -vn) * (1 - .35 * head * head) / slide : 0; for (let k = 0; k < 3; k++) v[k] = t[k] * left; if (v[1] > 0) v[1] = Math.min(v[1], Math.max(0, up)); // never thrown up
      const x = dot(q.n, A[0]), z = dot(q.n, A[2]), arm = z > .3 ? -1 : z < -.3 ? 1 : 0, spin = clamp(arm * x * -vn * .05, -.8, .8); // z > 0: pushed back, so the nose was hit
      for (let k = 0; k < 3; k++) car.w[k] = car.w[k] * .8 + A[1][k] * spin; if (vn < -2.5) { car.impact = Math.max(car.impact, Math.min(1, -vn / 22)); car.drift = false; } car.scrape = 1;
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
