// Can a track be driven with the gas held down and no brakes? node test/flatout.mjs track [paths per amount of lifting, 16] [amounts of lifting kept, 30]
// Searches ahead through the game's own physics: every 0.1 s it tries seven steering positions, with the gas and without, and keeps the best
// drives for each total time off the gas. All four wheels must stay on the road (or in the air over a jump) and every checkpoint must be passed.
// A drive it finds is proof that the track can be done that way. Finding none is strong evidence, not proof.
// The steering is written to out/flatout-<track>.json, one [steer, gas] for each 0.1 s.
import fs from 'fs'; import { buildPath, buildRoad, Collider, through } from '../js/track.js'; import { Car, DT } from '../js/physics.js'; import { Autopilot } from '../js/autopilot.js'; import { buildLand } from '../js/world.js'; import { THEMES } from '../js/themes.js'; import { Solids } from '../js/solids.js';
const id = process.argv[2] || 'tidebreaker', KEEP = +(process.argv[3] || 16), LEVELS = +(process.argv[4] || 30), HOLD = 20, PIECE = HOLD * DT;
const def = (await import(`../js/tracks/${id}.js`)).default, path = buildPath(def), road = buildRoad(path), col = new Collider(path, road), S = path.S, land = buildLand(path, def, THEMES[def.theme]), ground = (x, z) => land.h(x, z), gates = [...path.cps, path.finishI];
// the same road pieces in the same order, sorted into smaller squares: same results, several times faster
{ const all = new Set(); for (const l of col.grid.values()) for (const t of l) all.add(t); const order = [...all], Q = 1.5, P = 1.5; col.cell = Q; col.grid = new Map();
  for (const t of order) { const X = [0, t.e1[0], t.e2[0]], Z = [0, t.e1[2], t.e2[2]], r = (a, V, f, e) => Math.floor((a + f(...V) + e) / Q); for (let x = r(t.a[0], X, Math.min, -P); x <= r(t.a[0], X, Math.max, P); x++) for (let z = r(t.a[2], Z, Math.min, -P); z <= r(t.a[2], Z, Math.max, P); z++) { const k = x * 4096 + z, l = col.grid.get(k); if (l) l.push(t); else col.grid.set(k, [t]); } } }
// posts, gates, trees and the sides of raised roads, if test/solids.mjs has listed them
const solids = new Solids(), listed = `out/solids-${id}.json`; if (fs.existsSync(listed)) for (const o of JSON.parse(fs.readFileSync(listed, 'utf8'))) { const e = k => o.k === 2 ? o.ax.reduce((a, x, i) => a + Math.abs(x[k]) * o.h[i], 0) : o.r, P = o.k === 2 ? [o.c] : o.k === 0 ? [[o.x, 0, o.z]] : [o.a, o.b]; solids.put(o, [0, 2].map(k => Math.min(...P.map(p => p[k])) - e(k)), [0, 2].map(k => Math.max(...P.map(p => p[k])) + e(k))); } else console.log('no list of solid things: run node test/solids.mjs first');
const pilot = new Autopilot(path, 1), pilot2 = new Autopilot(path, 1, 7), steers = c => { const a = pilot.drive(c).steer, b = pilot2.drive(c).steer, t = x => Math.round(Math.max(-1, Math.min(1, x)) * 50) / 50; return new Set([t(a), t(b), t(a - .3), t(a + .3), t(a - .8), t(a + .8), 0]); };
const FLAT = ['p', 'v', 'q', 'w', 'R', 'susp', 'contact', 'wsurf', 'last', 'rise', 'n'];
const copy = c => { const d = Object.assign(Object.create(Car.prototype), c); for (const k of FLAT) d[k] = c[k].slice(); return d; };
const hit = {};
// drives one piece; false when the car leaves the road, crashes or misses a gate
function piece(c, n, inp) {
  for (let i = 0; i < HOLD; i++) {
    c.impact = 0; c.step(inp, path.pads); n.t += DT; if (solids.hit(c, ground)) { hit[Math.round(c.s / 10) * 10] = (hit[Math.round(c.s / 10) * 10] || 0) + 1; return false; } const o = S[Math.min(path.N - 1, Math.round(c.s / 2))], lip = o.lip; if (!lip && c.impact > .4 || c.flipped > .1 || c.wsurf.includes(6)) return false;
    if (!lip && !o.loop && !o.gap && Math.abs((c.p[0] - o.x) * o.r[0] + (c.p[1] - o.y) * o.r[1] + (c.p[2] - o.z) * o.r[2]) > o.w / 2 + 1.5) return false; // no short cuts through the air
    if (!o.loop && (c.p[1] < o.y - (o.gap ? 12 : 5) || c.p[1] < 0)) return false;
    if (through(path, gates[n.g], c.p) && ++n.g === gates.length) return true; if (c.s > gates[n.g] * 2 + 14) return false;
  }
  return c.R[4] > .25 || !!S[Math.round(c.s / 2)]?.loop || !!path.lip;
}
const c0 = new Car(col, ground), s0 = S[path.startI]; c0.s = s0.s; c0.reset([s0.x, s0.y, s0.z], s0.f, s0.u);
// how promising a drive is: how far and how fast, less what it would leave the road by in the next half second or so
function promise(c) {
  const T = .55, i = Math.min(path.N - 1, Math.round((c.s + c.speed * T) / 2)), o = S[i]; if (o.gap || o.loop || o.lip || !c.grounded) return c.s + c.speed * .3;
  let q = o, bd = 1e9; const x = c.p[0] + c.v[0] * T, z = c.p[2] + c.v[2] * T; for (let k = Math.max(0, i - 8); k <= Math.min(path.N - 1, i + 3); k++) { const d = (S[k].x - x) ** 2 + (S[k].z - z) ** 2; if (d < bd) { bd = d; q = S[k]; } }
  const u = Math.abs((x - q.x) * q.r[0] + (z - q.z) * q.r[2]); return c.s + c.speed * .3 - Math.max(0, u - q.w / 2 + 2.5) * 2.5;
}
let live = [{ c: c0, t: 0, g: 0, off: 0, up: null, inp: null }], best = null, far = {}; const began = Date.now(); let steps = 0;
for (let layer = 0; live.length && layer < 1700; layer++) {
  const by = new Map();
  for (const a of live) for (const gas of [1, 0]) for (const steer of steers(a.c)) {
    const off = a.off + (gas ? 0 : 1); if (best && off >= best.off) continue;
    const n = { c: copy(a.c), t: a.t, g: a.g, off, up: a, inp: [steer, gas] }; steps++; if (!piece(n.c, n, { steer, gas, brake: 0 })) continue;
    if (n.g === gates.length) { if (!best || off < best.off) best = n; continue; } far[off] = Math.max(far[off] || 0, n.c.s);
    if (!by.has(off)) by.set(off, []); by.get(off).push(n);
  }
  live = []; for (const off of [...by.keys()].sort((a, b) => a - b).slice(0, LEVELS)) {
    const seen = new Set(), L = by.get(off); for (const n of L) n.w = promise(n.c); L.sort((a, b) => b.w - a.w); let k = 0;
    for (const n of L) { const c = n.c, o = S[Math.min(path.N - 1, Math.round(c.s / 2))], h = Math.atan2(c.v[0] * o.r[0] + c.v[2] * o.r[2], c.v[0] * o.f[0] + c.v[2] * o.f[2]), key = [c.u / 2.5, h / .12, c.slip / .15, c.speed / 6].map(Math.round).join(); if (seen.has(key)) continue; seen.add(key); live.push(n); if (++k >= KEEP) break; }
  }
}
const secs = ((Date.now() - began) / 1000).toFixed(0), flat = far[0] || 0;
if (!best) console.log(`${id}: NO DRIVE FOUND. Farthest ${Math.max(...Object.values(far)) | 0} m of ${path.finishI * 2} m, flat out ${flat | 0} m (${secs} s, ${steps} pieces)`);
else {
  const way = []; for (let n = best; n.up; n = n.up) way.push({ s: n.up.c.s, u: n.up.c.u, v: n.up.c.speed * 3.6, inp: n.inp }); way.reverse(); const lifts = []; for (const w of way) if (!w.inp[1]) { const l = lifts.at(-1); if (l && w.s - l.b < 40) { l.b = w.s; l.n++; } else lifts.push({ a: w.s, b: w.s, n: 1, v: w.v }); }
  console.log(`${id}: ${best.off ? `finished with ${(best.off * PIECE).toFixed(2)} s off the gas` : 'FINISHED FLAT OUT'}, time ${best.t.toFixed(2)} s, gas held ${(100 - best.off / way.length * 100).toFixed(1)}%, no brakes. Medals ${def.medals.join('/')}. Never lifting gets to ${best.off ? (flat | 0) + ' m' : 'the finish'} of ${path.finishI * 2} m (${secs} s)`);
  for (const l of lifts) console.log(`  lifts ${(l.n * PIECE).toFixed(2)} s at ${l.a | 0} m, ${l.v | 0} km/h, x ${S[l.a / 2 | 0].x | 0} z ${S[l.a / 2 | 0].z | 0}`);
  fs.mkdirSync('out', { recursive: true }); fs.writeFileSync(`out/flatout-${id}.json`, JSON.stringify({ id, t: best.t, way: way.map(w => w.inp), line: way.map(w => [w.s, w.u, w.v].map(x => +x.toFixed(1))) }));
}
const H = Object.entries(hit).sort((a, b) => b[1] - a[1]).slice(0, 5); if (H.length) console.log('  drives lost to solid things, most at: ' + H.map(h => `${h[0]} m x${h[1]}`).join(', '));
