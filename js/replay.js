// A recorded lap, ready to be shown again: `at(t)` gives the car at any moment, with everything the picture and the sound need, worked out from
// where the recording says it was. `moments` finds the best parts of a lap. No drawing here, so test/highlights.mjs can run it without a browser.
import { GEARS, WHEELS } from './physics.js';
import { RATE } from './lap.js';

const TOP = .35, RIDE = .52, TRAVEL = .24, clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
export class Replay {
  constructor(lap, path, col, terrain) {
    const d = lap.d, n = this.n = Math.floor(d.length / 7), { S, N } = path; Object.assign(this, { lap, d, path, col, terrain, end: Math.min(lap.t, (n - 1) / RATE), hit: {} });
    const V = this.V = new Float32Array(n * 3), I = this.I = new Int32Array(n), cut = this.cut = new Uint8Array(n); // speed, place along the road, and 1 where the car was put back at a checkpoint
    this.sp = new Float32Array(n); this.slip = new Float32Array(n); this.up = new Float32Array(n); this.acc = new Float32Array(n); this.turn = new Float32Array(n); this.ground = new Uint8Array(n); this.boost = new Uint8Array(n); this.dist = new Float32Array(n);
    const far = (i, j) => Math.hypot(d[i * 7] - d[j * 7], d[i * 7 + 1] - d[j * 7 + 1], d[i * 7 + 2] - d[j * 7 + 2]);
    { const f = Array.from({ length: n - 1 }, (_, i) => far(i, i + 1)); for (let i = 0; i < n - 1; i++) if (f[i] > 11.5 || (f[i] > 2.5 && f[i] > 2 * Math.max(Math.min(f[i - 1] ?? 0, 11), Math.min(f[i + 1] ?? 0, 11)) + 1)) cut[i] = 1; }
    for (let i = 0; i < n; i++) { let a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); if (cut[a] && a < i) a = i; if (cut[i]) b = i; const T = (b - a) / RATE || 1; for (let k = 0; k < 3; k++) V[i * 3 + k] = (d[b * 7 + k] - d[a * 7 + k]) / T; this.sp[i] = Math.hypot(V[i * 3], V[i * 3 + 1], V[i * 3 + 2]); this.dist[i] = i ? this.dist[i - 1] + (cut[i - 1] ? 0 : far(i - 1, i)) : 0; }
    let at = path.startI; for (let i = 0; i < n; i++) {
      const wide = i && cut[i - 1], x = d[i * 7], y = d[i * 7 + 1], z = d[i * 7 + 2]; let best = 1e12, bi = at; for (let e = wide ? 0 : Math.max(0, at - 6); e < (wide ? N : Math.min(N, at + 12)); e++) { const o = S[e], q = (o.x - x) ** 2 + (o.y - y) ** 2 + (o.z - z) ** 2; if (q < best) { best = q; bi = e; } } I[i] = at = bi;
      const R = axes([d[i * 7 + 3], d[i * 7 + 4], d[i * 7 + 5], d[i * 7 + 6]]), v = [V[i * 3], V[i * 3 + 1], V[i * 3 + 2]], h = col.ray(x + R[3] * TOP, y + R[4] * TOP, z + R[5] * TOP, -R[3], -R[4], -R[5], TOP + RIDE + .3, this.hit); this.up[i] = R[4];
      this.ground[i] = h.hit ? 1 : R[4] > .3 && y - terrain(x, z) < .95 ? 2 : 0; const vf = -(v[0] * R[6] + v[1] * R[7] + v[2] * R[8]), vs = v[0] * R[0] + v[1] * R[1] + v[2] * R[2]; this.slip[i] = this.sp[i] > 4 && vf > 0 && this.ground[i] ? Math.atan2(vs, vf) : 0;
      if (h.hit) for (const p of path.pads || []) if (p.k < 3 && Math.abs(h.s - p.s) < p.len / 2 + this.sp[i] / RATE / 2 && Math.abs(h.u - p.u) < p.half + .6) for (let k = 0; k < 13 && i + k < n; k++) this.boost[i + k] = p.k > 1 ? 2 : 1;
    }
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2); if (cut[a] || cut[i] || cut[Math.max(0, i - 1)] || cut[b]) continue; this.acc[i] = (this.sp[b] - this.sp[a]) * RATE / (b - a || 1); const f = j => { const [x, y, z, w] = d.slice(j * 7 + 3, j * 7 + 7); return [-2 * (x * z + y * w), -1 + 2 * (x * x + y * y)]; }, A = f(a), B = f(b); this.turn[i] = -(A[1] * B[0] - A[0] * B[1]) * RATE / (b - a || 1); }
    this.c = { p: [0, 0, 0], v: [0, 0, 0], q: [0, 0, 0, 1], R: new Float64Array(9), n: [0, 1, 0], susp: [0, 0, 0, 0], contact: [0, 0, 0, 0], wsurf: [0, 0, 0, 0], wpos: [0, 1, 2, 3].map(() => [0, 0, 0]), s: 0, surf: 0, boost: 0, boostK: 0, scrape: 0, rpm: .3, gear: 1, impact: 0, landed: 0 };
  }
  // where the car is at time t: a smooth curve through the recorded places
  pos(t, out = [0, 0, 0]) {
    const { d, V, n } = this, f = clamp(t * RATE, 0, n - 1), i = Math.min(n - 2, f | 0), k = f - i, a = i * 7, b = a + 7; if (this.cut[i]) { for (let j = 0; j < 3; j++) out[j] = d[(k < 1 ? a : b) + j]; return out; }
    const k2 = k * k, k3 = k2 * k, h = 1 / RATE; for (let j = 0; j < 3; j++) out[j] = (2 * k3 - 3 * k2 + 1) * d[a + j] + (k3 - 2 * k2 + k) * h * V[i * 3 + j] + (3 * k2 - 2 * k3) * d[b + j] + (k3 - k2) * h * V[i * 3 + 3 + j]; return out;
  }
  axes(t) { const { d, n } = this, f = clamp(t * RATE, 0, n - 1), i = Math.min(n - 2, f | 0), k = this.cut[i] ? 0 : f - i, a = i * 7 + 3, b = a + 7, q = [0, 1, 2, 3]; let dot = 0; for (const j of q) dot += d[a + j] * d[b + j]; const v = q.map(j => d[a + j] * (1 - k) + d[b + j] * (dot < 0 ? -k : k)), l = Math.hypot(...v); return axes(v.map(x => x / l)); } // right, up and back of the car
  near(t) { return clamp(Math.round(t * RATE), 0, this.n - 1); }
  value(A, t) { const f = clamp(t * RATE, 0, this.n - 1), i = Math.min(this.n - 2, f | 0); return this.cut[i] ? A[i] : mix(A[i], A[i + 1], f - i); }
  along(t) { return this.value(this.I, t) * 2; } // metres along the road
  at(t, dt = 0) { // the car at time t, in the shape physics.js uses
    const { c, d, n } = this, f = clamp(t * RATE, 0, n - 1), i = Math.min(n - 2, f | 0), k = this.cut[i] ? 0 : f - i, j = Math.round(f); this.pos(t, c.p);
    { const a = i * 7 + 3, b = a + 7; let dot = 0, l = 0; for (let q = 0; q < 4; q++) dot += d[a + q] * d[b + q]; for (let q = 0; q < 4; q++) l += (c.q[q] = d[a + q] * (1 - k) + d[b + q] * (dot < 0 ? -k : k)) ** 2; l = Math.sqrt(l); for (let q = 0; q < 4; q++) c.q[q] /= l; }
    axes(c.q, c.R); const R = c.R; for (let q = 0; q < 3; q++) c.v[q] = mix(this.V[i * 3 + q], this.V[i * 3 + 3 + q], k);
    c.speed = this.value(this.sp, t); c.slip = this.value(this.slip, t); c.vf = -(c.v[0] * R[6] + c.v[1] * R[7] + c.v[2] * R[8]); const acc = this.value(this.acc, t); c.s = this.along(t);
    let hits = 0, nn = [0, 0, 0]; for (let w = 0; w < 4; w++) {
      const [lx, lz] = WHEELS[w], x = c.p[0] + R[0] * lx + R[6] * lz + R[3] * TOP, y = c.p[1] + R[1] * lx + R[7] * lz + R[4] * TOP, z = c.p[2] + R[2] * lx + R[8] * lz + R[5] * TOP, L = TOP + RIDE + TRAVEL * .5 + .06, h = this.col.ray(x, y, z, -R[3], -R[4], -R[5], L, this.hit); let g = 1e9, sf = 6, N = [0, 1, 0];
      if (h.hit) { g = h.t; sf = h.surf; N = [h.nx, h.ny, h.nz]; } else if (R[4] > .3) g = (y - this.terrain(x, z)) / R[4]; const on = g < L; c.contact[w] = on ? 1 : 0; c.susp[w] = on ? clamp(TOP + RIDE - g, -TRAVEL / 2, TRAVEL) : -TRAVEL / 2; c.wsurf[w] = on ? sf : -1; if (!on) continue;
      hits++; for (let q = 0; q < 3; q++) nn[q] += N[q]; c.wpos[w] = [x - R[3] * g, y - R[4] * g, z - R[5] * g]; if (w > 1 || hits === 1) c.surf = sf;
    }
    c.grounded = hits; if (hits) { const l = Math.hypot(...nn); c.n = nn.map(v => v / l); } const ab = Math.abs(c.slip); c.drift = hits > 0 && ab > .15; c.slipPow = hits && ab > .13 ? Math.min(1, ab / .5) * Math.min(1, c.speed / 25) : 0;
    c.steer = clamp(this.value(this.turn, t) / 1.6, -1, 1); c.throttle = c.gas = acc > -4 ? 1 : 0; c.brakeOn = acc < -9 && hits ? 1 : 0; c.boost = this.boost[j] ? .4 : 0; c.boostK = this.boost[j];
    let g = 1; while (g < 5 && c.speed > GEARS[g]) g++; c.gear = g; const lo = g > 1 ? GEARS[g - 1] * .62 : 0, want = clamp((c.speed - lo) / (GEARS[g] - lo), 0, 1.05) * .78 + .2 + (hits ? 0 : .12); c.rpm += (want - c.rpm) * (dt ? 1 - Math.exp(-12 * dt) : 1); return c;
  }
}
function axes([x, y, z, w], R = new Float64Array(9)) { R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y + z * w); R[2] = 2 * (x * z - y * w); R[3] = 2 * (x * y - z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z + x * w); R[6] = 2 * (x * z + y * w); R[7] = 2 * (y * z - x * w); R[8] = 1 - 2 * (x * x + y * y); return R; }

const kmh = v => Math.round(v * 3.6) + ' km/h';
// The best parts of a lap, best first: { kind, from, to, at, label, value, sub, score }. `from` and `to` are what to show, `at` the peak.
// other: { rep, name }, another lap that was driven at the same time, to find where one car passes the other.
export function moments(rep, other) {
  const { n, sp, slip, ground, up, I, cut, path, dist, end } = rep, S = path.S, out = [], T = i => i / RATE;
  const whole = (a, b) => { for (let i = a; i < b; i++) if (cut[i]) return false; return true; };
  const add = (kind, a, b, at, score, label, value, sub, lead = 1.6, tail = 1.2, size = 0) => { let from = Math.max(.25, T(a) - lead), to = Math.min(end, T(b) + tail); if (to - from > 9) { const m = clamp(T(at), from + 4.5, to - 4.5); from = m - 4.5; to = m + 4.5; } if (to - from < 4.6) { from = Math.max(.25, to - 4.6); to = Math.min(end, from + 4.6); }
    while (from < T(at) && !whole(rep.near(from), rep.near(T(at)))) from += .1; while (to > T(at) && !whole(rep.near(T(at)), rep.near(to))) to -= .1; if (to - from > 3) out.push({ kind, from, to, at: T(at), score, label, value, sub, size }); };
  // stretches where `is` holds, forgiving holes of up to `hole` samples
  const runs = (is, least, hole = 0) => { const L = []; let a = -1, last = -1; for (let i = 0; i <= n; i++) { const on = i < n && is(i); if (on && a < 0) a = i; if (on) last = i; if (a >= 0 && (i === n || i - last > hole)) { if (last - a + 1 >= least) L.push([a, last]); a = -1; } } return L; };
  const top = (A, a, b) => { let k = a; for (let i = a; i <= b; i++) if (Math.abs(A[i]) > Math.abs(A[k])) k = i; return k; };
  for (const [a, b] of runs(i => Math.abs(slip[i]) > .12 && sp[i] > 20 && ground[i] === 1, 18, 5)) { const m = dist[b] - dist[a], k = top(slip, a, b); if (m > 35) add('drift', a, b, k, 50 + Math.min(40, m * Math.min(.5, Math.abs(slip[k])) / 3), 'Drift', Math.round(m) + ' m', `${Math.round(Math.min(90, Math.abs(slip[k]) * 57.3))}° at ${kmh(sp[k])}`, 1.6, 1.2, m); }
  for (const [a, b] of runs(i => !ground[i] && !S[I[i]].loop, 11)) { const m = Math.hypot(rep.d[b * 7] - rep.d[a * 7], rep.d[b * 7 + 2] - rep.d[a * 7 + 2]); if (m > 25 && whole(a, b)) add('jump', a, b, (a + b) >> 1, 50 + Math.min(45, m / 5), 'Jump', Math.round(m) + ' m', `${T(b - a + 1).toFixed(1)} seconds in the air`, 1.8, 1.4, m); }
  for (const [a, b] of runs(i => S[I[i]].loop && up[i] < .5, 8, 8)) add('loop', a, b, top(sp, a, b), 74, 'Loop', kmh(sp[a]), 'going in', 1.4, 1.2);
  for (const [a, b] of runs(i => ground[i] && !S[I[i]].loop && up[i] < .62 && sp[i] > 15, 9, 5)) { const k = up.indexOf(Math.min(...up.slice(a, b + 1)), a), deg = Math.round(Math.acos(clamp(up[k], -1, 1)) * 57.3); add('wall', a, b, k, 55 + Math.min(30, deg / 3), 'Up the wall', deg + '°', `at ${kmh(sp[k])}`); }
  { const k = top(sp, 0, n - 1); add('speed', k, k, k, 58, 'Top speed', kmh(sp[k]), '', 3, 2); }
  { const G = []; for (let i = 20; i < n - 20; i++) if (ground[i] === 1 && up[i] > .62 && Math.abs(slip[i]) < .15 && !S[I[i]].loop) G.push([Math.abs(rep.turn[i]) * sp[i], i]); G.sort((a, b) => b[0] - a[0]); const at = []; for (const [g, i] of G) { if (g < 35 || at.length > 4) break; if (at.some(k => Math.abs(k - i) < 5 * RATE)) continue; add('bend', i, i, i, 48 - at.length, at.length ? 'Fast corner' : 'Fastest corner', kmh(sp[i]), `${(g / 9.81).toFixed(1)} g sideways`, 2.6, 2); at.push(i); } }
  if (other) { const o = other.rep, m = Math.min(end, o.end), D = t => rep.along(t) - o.along(t); let side = 0, from = 0; for (let t = 2; t < m - 1; t += .1) { const g = D(t), s = g > 3 ? 1 : g < -3 ? -1 : 0; if (!s || s === side) continue; if (side && t - from > 1.5) { const i = rep.near(t); add('pass', i, i, i, s > 0 ? 100 : 72, s > 0 ? `Past ${other.name}` : `${other.name} gets by`, kmh(sp[i]), '', 3, 3); } side = s; from = t; } }
  out.sort((a, b) => b.score - a.score); for (const [kind, label] of [['drift', 'Longest drift'], ['jump', 'Biggest jump']]) { const m = out.filter(m => m.kind === kind).sort((a, b) => b.size - a.size)[0]; if (m) m.label = label; }
  { const b = n - 1; const f = { kind: 'finish', from: Math.max(.25, end - 4.6), to: end, at: end, score: 40, label: 'Finish', value: '', sub: '' }; if (whole(rep.near(f.from), b)) out.push(f); } return out;
}
// a short film of one lap: at most `most` moments in the order they happened, and the finish unless something better happens there
export function reel(L, most = 5) {
  const pick = [], count = {}, fin = L.find(m => m.kind === 'finish'), clash = (a, b) => a.from < b.to - .6 && a.to > b.from + .6; for (const m of L) { if (m === fin || pick.length >= most || (count[m.kind] || 0) >= 2 || pick.some(p => clash(m, p)) || (fin && m.score < 62 && clash(m, fin))) continue; count[m.kind] = (count[m.kind] || 0) + 1; pick.push(m); }
  pick.sort((a, b) => a.from - b.from); if (fin && !pick.some(p => clash(fin, p))) pick.push(fin); return pick;
}
