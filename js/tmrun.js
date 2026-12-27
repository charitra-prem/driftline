// Turns a recorded drive around a Trackmania map into one of our tracks. The drive gives the exact way through the map: every loop,
// wall and jump, how far the road leans, and what it is made of. The map's blocks then give the middle and the width of the road.
import { shape } from './tmmap.js';
const CELL = 32, UP = 8, DX = [0, -1, 0, 1], DZ = [1, 0, -1, 0], STEP = 2;
// Material numbers that the car's wheels report -> our surfaces
const MATTER = { 0: 'tarmac', 1: 'tarmac', 2: 'grass', 3: 'ice', 4: 'tarmac', 5: 'dirt', 6: 'dirt', 8: 'dirt', 14: 'wood', 16: 'tarmac', 17: 'dirt', 18: 'tarmac', 20: 'grass', 21: 'ice', 35: 'wood', 37: 'wood', 69: 'dirt', 74: 'ice', 75: 'tarmac', 76: 'grass', 77: 'neon', 79: 'tarmac' };
const THEME = { ice: 'whiteshore', dirt: 'redisland', wood: 'christmas' };
const DRIVEN = /^(Road|Open|SnowRoad|RallyRoad|RallyCastleRoad|DecoPlatform|DecoHill|TrackWallTo|Platform(?!.*Wall))/;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const upOf = ([x, y, z, w]) => [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)];
// Weighted average along a list, over about `r` entries each way
const soften = (A, r, W) => A.map((_, i) => { let a = 0, w = 0; for (let d = -Math.ceil(r * 2); d <= r * 2; d++) { const k = i + d; if (k < 0 || k >= A.length) continue; const g = Math.exp(-d * d / (r * r)) * (W ? W[k] : 1); a += A[k] * g; w += g; } return w > 1e-6 ? a / w : A[i]; });

// Which blocks stand in a column of the grid. Height of a block's road, in the units the car reports, is (its level - 8) * 8 + 2.
function columns(map) {
  const at = new Map();
  for (const b of map.blocks) {
    const special = /Special(Turbo|Boost|ReactorBoost)/.test(b.name); if (b.free || !(DRIVEN.test(b.name) || special) || /Pillar/.test(b.name)) continue;
    const s = shape(b.name.replace(/^(Open(?:Tech|Dirt|Ice|Grass))(?:Road|Zone)/, (_, k) => 'Platform' + k.slice(4)).replace(/^SnowRoad/, 'RoadWood')), c = /Curve(\d)/.exec(b.name), chic = /ChicaneX(\d)/.exec(b.name), n = c ? +c[1] || 1 : 1;
    let nx = n, nz = n; const len = chic ? +chic[1] : s?.len || (/X(\d)/.exec(b.name)?.[1] | 0) || 1; if (!c) { nx = DX[b.dir] ? len : chic ? 2 : 1; nz = DZ[b.dir] ? len : chic ? 2 : 1; }
    const e = { b, s, nx, nz, special, snow: /^SnowRoad/.test(b.name) ? UP : 0 };
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const q = (b.x + i) + ',' + (b.z + k); let l = at.get(q); if (!l) at.set(q, l = []); l.push(e); }
  }
  return (x, z) => at.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) || [];
}
const BENT = /Slope|Tilt|Loop|Wall|Hills|Wave|Ramp|Diag/; // blocks whose road is not simply flat
const level = e => (e.b.y - 8) * UP + 2 + e.snow;
// The road below a point of a flight -> its height, null for "there is a road, height unknown", undefined for no road
function below(at, p, deep) {
  let best; for (const e of at(p[0], p[2])) {
    if (e.special && !DRIVEN.test(e.b.name)) continue; const y0 = level(e), slope = BENT.test(e.b.name); if (p[1] < y0 - 1.5 || p[1] > y0 + deep) continue;
    let y = slope ? null : y0; const s = e.s; if (slope && s?.kind === 'line' && s.rise) { const d = e.b.dir, t = DX[d] ? (p[0] / CELL - e.b.x) / e.nx : (p[2] / CELL - e.b.z) / e.nz, f = clamp(DX[d] + DZ[d] > 0 ? t : 1 - t, 0, 1), h = /Start$/.test(e.b.name) ? f * f : /End$/.test(e.b.name) ? f * (2 - f) : f; y = y0 + (s.flip ? 1 - h : h) * s.rise * UP; if (p[1] < y - 1.5) continue; }
    if (best === undefined || (y ?? y0) > (best ?? -1e9)) best = y;
  }
  return best;
}
// Does the map say that the road leans here? Otherwise the lean is the car's own, on its springs.
const LEANS = /Tilt|Wall|Loop|Hills|Diag|Slope2?(?:Base\d?)?(?:Curve|Straight(?:Left|Right|X)|Start(?:Left|Right)|End(?:Left|Right)|Left|Right|U)/;
const leans = map => { const wide = new Map(); for (const b of map.blocks) if (!b.free && LEANS.test(b.name) && DRIVEN.test(b.name)) { const n = +(/Curve(\d)/.exec(b.name)?.[1] || /X(\d)/.exec(b.name)?.[1] || 1) || 1; for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const q = (b.x + i) + ',' + (b.z + k); let l = wide.get(q); if (!l) wide.set(q, l = []); l.push(level({ b, snow: 0 })); } } return p => (wide.get(Math.floor(p[0] / CELL) + ',' + Math.floor(p[2] / CELL)) || []).some(y => p[1] > y - 5 && p[1] < y + 26); };
// Standing on a block whose road is flat, whatever the car's own lean after a landing or in a slide
const onFlat = (at, p) => { const l = at(p[0], p[2]).filter(e => Math.abs(p[1] - level(e)) < 1.4); return l.length > 0 && l.every(e => !BENT.test(e.b.name)); };
// From a point on a closed road to the middle of that road, sideways only; null when the block does not say
function toMiddle(at, p, plane) {
  for (const e of at(p[0], p[2])) {
    const s = e.s, y0 = level(e); if (!s || s.plat || p[1] < y0 - 2 || p[1] > y0 + UP * ((s.rise || 0) + 0.7)) continue; const d = e.b.dir;
    if (s.kind === 'line' || s.kind === 'ramp') return DX[d] ? [0, (e.b.z + 0.5) * CELL - p[2]] : [(e.b.x + 0.5) * CELL - p[0], 0];
    if (s.kind === 'curve') { const k = (d + 1) % 4, cx = (DX[d] + DX[k] > 0 ? e.b.x + s.n : e.b.x) * CELL, cz = (DZ[d] + DZ[k] > 0 ? e.b.z + s.n : e.b.z) * CELL, ax = p[0] - cx, az = p[2] - cz, l = Math.hypot(ax, az) || 1, m = (CELL * s.n - CELL / 2 - l) / l; return Math.abs(m * l) < 13 ? [ax * m, az * m] : null; }
  }
  return null;
}

export function fromRun(map, run) {
  const at = columns(map), tilted = leans(map), n0 = run.t.length;
  // 1. the drive as points: position, up, in the air or not, surface
  let P = []; for (let i = 0; i < n0; i++) { const mat = {}; for (const m of run.surf[i]) { const s = MATTER[m]; if (s) mat[s] = (mat[s] || 0) + 1; } const s = Object.entries(mat).sort((a, b) => b[1] - a[1])[0]?.[0]; P.push({ t: run.t[i], p: run.p[i].slice(), u: upOf(run.q[i]), air: !run.ground[i], surf: s, v: run.v[i] }); }
  // a restart or a respawn shows as a leap: keep what follows the last one that happens before driving off, and stop at any later one
  for (let i = 1; i < P.length; i++) { const d = Math.hypot(...P[i].p.map((x, k) => x - P[i - 1].p[k])); if (d > 40 + P[i].v * 0.4) { if (P[i].t < 3) { P = P.slice(i); i = 0; } else P.length = i; } }
  const end = run.cps.at(-1); if (end) P = P.filter(o => o.t <= end + 0.06); if (P.length < 20) return { error: 'the recorded drive in this file is too short' };
  // 2. flights: where there is road underneath, the road goes there and the car merely left it for a moment
  const gaps = [];
  for (let i = 1; i < P.length - 1; i++) if (P[i].air) {
    let j = i; while (j < P.length - 1 && P[j].air) j++; if (j === P.length - 1) break; const dt = P[j].t - P[i - 1].t; let a = i, b = j - 1;
    if (dt > 0.32) {
      const flat = P[i - 1].u[1] > 0.6 && P[j].u[1] > 0.6; const fall = k => flat ? below(at, P[k].p, 30) : undefined; let y = P[i - 1].p[1]; const ys = [];
      for (; a <= b; a++) { const h = fall(a); if (h === undefined || (h !== null && Math.abs(h - y) > 4.5)) break; ys[a] = h; if (h !== null) y = h; }
      y = P[j].p[1]; for (; b >= a; b--) { const h = fall(b); if (h === undefined || (h !== null && Math.abs(h - y) > 4.5)) break; ys[b] = h; if (h !== null) y = h; }
      // unknown heights: a straight line between the known ones beside them
      const open = a <= b, arc = P.slice(i - 1, j + 1).map(o => o.p[1]), known = k => k < i || k >= j || typeof ys[k] === 'number'; for (let k = i; k < j; k++) if (typeof ys[k] === 'number') P[k].p[1] = Math.min(ys[k], P[k].p[1] + 0.5);
      for (let k = i; k < j; k++) if (ys[k] === null) { let l = k - 1, r = k + 1; while (!known(l) && l > i - 1 && !(open && l >= a && l <= b)) l--; while (!known(r) && r < j) r++; const f = (k - l) / (r - l), bad = open && ((l < a && r > b)); P[k].p[1] = bad ? Math.min(P[k].p[1], (k < a ? P[i - 1] : P[j]).p[1] + 2) : Math.min(P[k].p[1], mix(P[l].p[1], P[r].p[1], f)); }
      if (!open) for (let k = i; k <= j; k++) if (Math.abs(P[k].p[1] - P[k - 1].p[1] - arc[k - i + 1] + arc[k - i]) > 2) { for (let q = i; q < j; q++) P[q].p[1] = arc[q - i + 1]; break; } // a ledge: come down the way the car did
      if (open) { let l = 0; for (let k = a; k <= b + 1; k++) l += Math.hypot(P[k].p[0] - P[k - 1].p[0], P[k].p[2] - P[k - 1].p[2]); if (l > 9) { gaps.push([a, b + 1]); const d0 = arc[a - i] - P[a - 1].p[1], d1 = arc[b + 2 - i] - P[b + 1].p[1]; for (let k = a; k <= b; k++) { const f = (k - a + 1) / (b - a + 2); P[k].p[1] -= d0 * (1 - f) ** 2 + d1 * f ** 2; } } } // the arc starts and ends on the road
    }
    const u0 = P[i - 1].u, u1 = P[j].u; for (let k = i; k < j; k++) { P[k].u = norm(u0.map((x, q) => mix(x, u1[q], (k - i + 1) / (j - i + 1)))); P[k].surf = k <= (i + j) / 2 ? P[i - 1].surf : P[j].surf; }
    i = j;
  }
  for (const [a, b] of gaps) for (let k = a; k < b; k++) P[k].gap = true;
  // 3. towards the middle of the road, where the block says where that is
  const off = P.map(o => o.u[1] > 0.6 && !o.gap ? toMiddle(at, o.p) : null), W = off.map(o => o ? 1 : 0.12); const ox = soften(off.map(o => o ? o[0] : 0), 6, W), oz = soften(off.map(o => o ? o[1] : 0), 6, W);
  P.forEach((o, i) => { const q = off[i] ? 0.75 : 0; o.x = o.p[0] + mix(ox[i], off[i]?.[0] || 0, q); o.z = o.p[2] + mix(oz[i], off[i]?.[1] || 0, q); o.y = o.p[1]; o.lean = tilted(o.p) ? 1 : 0; o.flat = onFlat(at, o.p); o.w = off[i] ? 22 : at(o.p[0], o.p[2]).some(e => !e.s || e.s.plat) ? 29 : 25; });
  // 4. even steps along the way
  let R = [P[0]]; for (const o of P) { const l = R.at(-1); if (Math.hypot(o.x - l.x, o.y - l.y, o.z - l.z) > 1.4) R.push(o); } if (R.length < 12) return { error: 'the recorded drive in this file is too short' };
  const s = [0]; for (let i = 1; i < R.length; i++) s.push(s[i - 1] + Math.hypot(R[i].x - R[i - 1].x, R[i].y - R[i - 1].y, R[i].z - R[i - 1].z));
  const total = s.at(-1), N = Math.floor(total / STEP), Q = []; let j = 0; const cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i <= N; i++) { const q = i * STEP; while (j < R.length - 2 && s[j + 1] < q) j++; const t = clamp((q - s[j]) / (s[j + 1] - s[j]), 0, 1), a = R[Math.max(0, j - 1)], b = R[j], c = R[j + 1], d = R[Math.min(R.length - 1, j + 2)], o = { t: mix(b.t, c.t, t), u: norm(b.u.map((x, k) => mix(x, c.u[k], t))), surf: (t < 0.5 ? b : c).surf, gap: !!(b.gap || (c.gap && t > 0.5)), w: mix(b.w, c.w, t), lean: b.lean || c.lean, flat: b.flat && c.flat, v: mix(b.v, c.v, t) }; for (const k of 'xyz') o[k] = cat(a[k], b[k], c[k], d[k], t); Q.push(o); }
  for (let i = 1, l = Q[0].surf || 'tarmac'; i <= N; i++) l = Q[i].surf ??= l; Q[0].surf ??= Q[1].surf;
  for (let i = 1; i < N; ) { let k = i; while (k < N && Q[k].surf === Q[i].surf) k++; if (k - i < 9 && k < N) for (let q = i; q < k; q++) Q[q].surf = Q[i - 1].surf; i = k; } // a wheel on a kerb is not a new surface
  // a run-up before the start, a run-out after the finish
  const ahead = (o, q, m) => { const d = norm([q.x - o.x, 0, q.z - o.z]); return Array.from({ length: m }, (_, i) => ({ ...o, u: [0, 1, 0], gap: false, x: o.x + d[0] * STEP * (i + 1), z: o.z + d[2] * STEP * (i + 1), lone: true })); };
  const pre = ahead(Q[0], (o => ({ x: 2 * Q[0].x - o.x, z: 2 * Q[0].z - o.z }))(Q[6]), 17).reverse(), last = Q.at(-1), prev = Q.at(-7), post = ahead(last, { x: 2 * last.x - prev.x, z: 2 * last.z - prev.z }, 45), gy = clamp((last.y - prev.y) / 12, -0.5, 0.5); post.forEach((o, i) => { const x = Math.min(i, 20) * STEP; o.y += gy * (x - x * x / 80); });
  const L = [...pre, ...Q, ...post], M = L.length, first = pre.length, stop = first + Q.length - 1;
  // 5. smooth: a road does not have the car's twitches. Each side of a jump on its own.
  const part = []; for (let i = 0, k = 0; i < M; i++) { if (i && L[i].gap !== L[i - 1].gap) k++; part.push(k); }
  const run1 = (A, r) => { const out = A.slice(); for (let i = 0; i < M; ) { let k = i; while (k < M && part[k] === part[i]) k++; const c = A.slice(i, k), r2 = Math.min(r, (k - i) / 5); if (r2 > 0.6 && !L[i].gap) { const g = soften(c, r2); for (let q = i; q < k; q++) { const e = Math.min(q - i, k - 1 - q) / (2 * r2); out[q] = mix(A[q], g[q - i], clamp(e, 0, 1)); } } i = k; } return out; };
  const X = run1(L.map(o => o.x), 4), Y = run1(L.map(o => o.y), 3), Z = run1(L.map(o => o.z), 4);
  L.forEach((o, i) => { o.x = X[i]; o.y = Y[i]; o.z = Z[i]; }); const low = Math.min(...L.map(o => o.y)), cx = (Math.min(...X) + Math.max(...X)) / 2, cz = (Math.min(...Z) + Math.max(...Z)) / 2;
  // lean: the car rolls a little on its springs, so small leans are flattened
  const lean = L.map((o, i) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(M - 1, i + 1)], f = norm([b.x - a.x, b.y - a.y, b.z - a.z]), r = norm(cross(f, o.flat ? [0, 1, 0] : o.u)); o.f = f; o.r = r; o.un = cross(r, f); const flat = norm(cross(f, [0, 1, 0])), steep = Math.abs(f[1]) > 0.8 || o.un[1] < 0.25; o.wild = steep; const roll = Math.atan2(-r[1], Math.hypot(r[0], r[2])); return o.flat ? 0 : Math.sign(roll) * (o.lean ? Math.max(0, Math.abs(roll) - 0.05) : Math.abs(roll) * clamp((Math.abs(roll) - 0.2) / 0.15, 0, 1)); });
  const ls = soften(lean, 6), wild = soften(L.map(o => o.wild ? 1 : 0), 6), ux = [0, 1, 2].map(k => soften(L.map(o => o.un[k]), 3));
  L.forEach((o, i) => { const h = norm(cross(o.f, [0, 1, 0])), v = cross(h, o.f), a = o.lone ? 0 : ls[i], plain = v.map((x, k) => x * Math.cos(a) + h[k] * Math.sin(a)), full = norm([ux[0][i], ux[1][i], ux[2][i]]), w = clamp(wild[i] * 2, 0, 1); o.u = norm(plain.map((x, k) => mix(x, full[k], w))); o.loop = o.u[1] < 0.55 ? 1 : 0; });
  // width: never wider than the bend allows
  for (let i = 0; i < M; i++) { const a = L[Math.max(0, i - 4)], b = L[i], c = L[Math.min(M - 1, i + 4)], A = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), B = Math.hypot(c.x - b.x, c.y - b.y, c.z - b.z), C = Math.hypot(c.x - a.x, c.y - a.y, c.z - a.z), h = (A + B + C) / 2, area = Math.sqrt(Math.max(0, h * (h - A) * (h - B) * (h - C))), k = 4 * area / (A * B * C || 1); if (k > 1e-4 && !o3(L[i])) b.w = Math.min(b.w, Math.max(12, 1.7 / k)); }
  const ws = soften(L.map((o, i) => { let m = o.w; for (let d = -4; d <= 4; d++) m = Math.min(m, L[clamp(i + d, 0, M - 1)].w); return m; }), 5);
  // where the way crosses itself on the level there can be no barriers
  const open = new Uint8Array(M); for (let i = 0; i < M; i += 2) for (let k = i + 40; k < M; k += 2) { const a = L[i], b = L[k], dx = a.x - b.x, dz = a.z - b.z; if (dx * dx + dz * dz < ((ws[i] + ws[k]) / 2 + 3) ** 2 && Math.abs(a.y - b.y) < 5) for (const q of [i, k]) for (let d = -2; d <= 2; d++) open[clamp(q + d, 0, M - 1)] = 1; }
  // 6. pack it up
  const where = t => { let b = first; for (let i = first; i <= stop; i++) if (L[i].t <= t) b = i; return b; }, cps = []; if (run.cps.length > 1) for (const t of run.cps.slice(0, -1)) { const i = where(t); if (i > first + 10 && i < stop - 8 && i > (cps.at(-1) ?? 0) + 8) cps.push(i); }
  // pushes: where the drive gained more speed than the engine and the slope can give, there was a turbo. The pad takes the car to the same speed.
  const pads = []; for (let i = first + 4; i < stop - 10; i++) {
    const acc = k => (L[k + 2].v ** 2 - L[k - 2].v ** 2) / (4 * 2 * STEP) + 25 * L[k].f[1]; if (L[i].gap || L[i].v < 8 || acc(i) < 24) continue;
    let k = i; while (k < stop - 4 && acc(k) > 12 && L[k].t - L[i].t < 1.2) k++; const gain = (L[k].v - L[i].v) * 3.6; if (gain > 24) pads.push([Math.max(first + 4, i - 3), gain > 100 ? 2 : 1, Math.round(Math.min(L[k].v, 210) * 10) / 10, Math.round(clamp(L[k].t - L[i].t, 0.25, 1.2) * 100) / 100]); i = Math.max(i + 6, k);
  }
  const on = []; let was = ''; const tally = {}; L.forEach((o, i) => { tally[o.surf] = (tally[o.surf] || 0) + 1; const s = { surf: o.surf, wl: open[i] ? 0 : 1, wr: open[i] ? 0 : 1 }, k = JSON.stringify(s); if (k !== was) { on.push([i, s]); was = k; } });
  const holes = []; for (let i = 0; i < M; i++) if (L[i].gap && !L[i - 1]?.gap) { let k = i; while (L[k]?.gap) k++; holes.push([i, k]); }
  const top = Object.entries(tally).sort((a, b) => b[1] - a[1])[0][0], cm = x => Math.round(x * 100), name = (map.name || 'My map').replace(/\$([0-9a-fA-F]{3}|[a-zA-Z<>])/g, '').replace(/\$\$/g, '$').replace(/[^\x20-\x7e]/g, '').trim().slice(0, 26) || 'My map';
  const def = { id: 'tm-' + (map.uid || name).replace(/[^\w-]/g, '').slice(0, 40), name, theme: THEME[top] || 'coast', seed: 5, blurb: 'From your Trackmania map', medals: [], points: [], pads: [],
    line: { p: L.flatMap((o, i) => [cm(o.x - cx), cm(o.y - low + 9), cm(o.z - cz)]), u: L.flatMap(o => o.u.map(x => Math.round(x * 1000))), w: L.map((_, i) => Math.round(ws[i] * 10)), v: L.map(o => Math.round(o.v)), on, gaps: holes, cps, start: first, finish: stop, pads } };
  return { def, checkpoints: cps.length, author: run.cps.at(-1) || run.t.at(-1), gaps: holes.length, pads: pads.length, speeds: L.map(o => o.v) };
}
const o3 = o => o.gap;
