// The circuit: one point-to-point course described as a polyline with filleted corners.
// Everything else (road mesh, walls, collision, scenery placement) derives from the samples built here.

// Track data lives in js/tracks/*.js; see TRACKS.md for the format.

export const SURF = { tarmac: 0, dirt: 1, ice: 2, grass: 3, neon: 4, wood: 5 };
export const SURF_NAMES = ['Tarmac', 'Dirt', 'Ice', 'Grass', 'Neon', 'Wood'];
const { dirt: DIRT, ice: ICE, grass: GRASS, neon: NEON, tarmac: TARMAC } = SURF;

const DS = 2, TILT_BLEND = 7;
const lerp = (a, b, t) => a + (b - a) * t, mix = lerp;
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

export function buildPath(def) {
  if (def.line) return linePath(def.line);
  const P = def.points.map(p => p.on?.surf ? { ...p, on: { ...p.on, surf: SURF[p.on.surf] } } : p), PADS = def.pads;
  // 1. plan path: dense points {x,z,h heading,k curvature} plus keys at each polyline point
  const raw = []; const keys = []; let len = 0;
  const push = (x, z, h, k, extra) => { raw.push({ x, z, h, k, s: len, ...extra }); };
  const line = (x0, z0, x1, z1) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.5)), h = Math.atan2(x1 - x0, -(z1 - z0));
    for (let i = 1; i <= n; i++) { len += L / n; push(lerp(x0, x1, i / n), lerp(z0, z1, i / n), h, 0); }
  };
  let cx = P[0].x, cz = P[0].z;
  push(cx, cz, Math.atan2(P[1].x - cx, -(P[1].z - cz)), 0); keys.push({ s: 0, p: P[0] });
  for (let i = 1; i < P.length; i++) {
    const p = P[i];
    if (p.loop) {
      line(cx, cz, p.x, p.z); keys.push({ s: len, p });
      // clothoid loop: curvature ramps in and out so the entry is not a wall
      const dx = Math.sign(P[i + 1].x - p.x), kmax = 1 / p.loop.r, ramp = 0.32;
      const total = 2 * Math.PI / (kmax * (1 - ramp)), n = Math.ceil(total / 0.25), d = total / n;
      let a = 0, lx = 0, ly = 0; const s0 = len;
      for (let j = 1; j <= n; j++) {
        const t = (j - 0.5) / n, kk = kmax * Math.min(1, t / ramp, (1 - t) / ramp);
        a += kk * d / 2; lx += Math.cos(a) * d; ly += Math.sin(a) * d; a += kk * d / 2;
        len += d;
        push(p.x + dx * lx, p.z + dx * p.loop.shift * smooth(j / n), dx > 0 ? Math.PI / 2 : -Math.PI / 2, 0,
          { ly, la: a, loop: 1 });
      }
      cx = p.x + dx * lx; cz = p.z + dx * p.loop.shift;
      keys.push({ s: len, p: { y: p.y, g: 0 } });
      raw.loopRange = [s0, len];
      continue;
    }
    if (!p.r) { line(cx, cz, p.x, p.z); cx = p.x; cz = p.z; keys.push({ s: len, p }); continue; }
    const q = P[i + 1];
    let ax = p.x - cx, az = p.z - cz, al = Math.hypot(ax, az); ax /= al; az /= al;
    let bx = q.x - p.x, bz = q.z - p.z, bl = Math.hypot(bx, bz); bx /= bl; bz /= bl;
    const cross = ax * bz - az * bx, ang = Math.atan2(cross, ax * bx + az * bz); // + = right turn (x east, z south)
    const t = p.r * Math.tan(Math.abs(ang) / 2);
    if (t > al + 0.01 || t > bl) console.warn('corner too tight', i, t.toFixed(1), al.toFixed(1), bl.toFixed(1));
    line(cx, cz, p.x - ax * t, p.z - az * t);
    const sx = p.x - ax * t, sz = p.z - az * t, sg = Math.sign(ang), nx = -az * sg, nz = ax * sg;
    const ox = sx + nx * p.r, oz = sz + nz * p.r, aL = Math.abs(ang) * p.r, n = Math.ceil(aL / 0.5), h0 = Math.atan2(ax, -az);
    const sMid = len + aL / 2;
    for (let j = 1; j <= n; j++) {
      const f = ang * j / n, c = Math.cos(f), s = Math.sin(f), rx = sx - ox, rz = sz - oz;
      len += aL / n;
      push(ox + rx * c - rz * s, oz + rx * s + rz * c, h0 + f, sg / p.r, { bm: p.bank ?? 1 });
    }
    keys.push({ s: sMid, p });
    cx = p.x + bx * t; cz = p.z + bz * t;
  }
  // 2. height profile: PCHIP with optional explicit grades
  const K = keys.filter(k => k.p.y !== undefined), n = K.length, m = new Array(n);
  for (let i = 0; i < n; i++) {
    if (K[i].p.g !== undefined) { m[i] = K[i].p.g; continue; }
    if (i === 0 || i === n - 1) { m[i] = 0; continue; }
    const d0 = (K[i].p.y - K[i - 1].p.y) / (K[i].s - K[i - 1].s), d1 = (K[i + 1].p.y - K[i].p.y) / (K[i + 1].s - K[i].s);
    m[i] = d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1);
  }
  let ki = 0;
  const height = s => {
    while (ki < n - 2 && s > K[ki + 1].s) ki++;
    while (ki > 0 && s < K[ki].s) ki--;
    const a = K[ki], b = K[ki + 1], h = b.s - a.s, t = Math.max(0, Math.min(1, (s - a.s) / h)), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a.p.y + (t3 - 2 * t2 + t) * h * m[ki] + (-2 * t3 + 3 * t2) * b.p.y + (t3 - t2) * h * m[ki + 1];
  };
  // 3. uniform samples
  const N = Math.floor(len / DS) + 1, S = []; let j = 0;
  for (let i = 0; i < N; i++) {
    const s = i * DS; while (j < raw.length - 2 && raw[j + 1].s < s) j++;
    const a = raw[j], b = raw[j + 1], t = (s - a.s) / (b.s - a.s || 1);
    const loop = a.loop && b.loop;
    S.push({
      s, x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), y: height(s) + lerp(a.ly || 0, b.ly || 0, t),
      h: lerp(a.h, b.h, t), k: b.k, bm: b.bm ?? 1, loop: loop ? 1 : 0, la: loop ? lerp(a.la, b.la, t) : 0,
    });
  }
  // bank: smoothed curvature
  const R = 9, kb = S.map(o => o.k * o.bm), ks = S.map((_, i) => {
    let a = 0, w = 0; for (let d = -R; d <= R; d++) { const q = kb[Math.max(0, Math.min(N - 1, i + d))], g = Math.exp(-d * d / (R * R * 0.4)); a += q * g; w += g; } return a / w;
  });
  // lean of the road that has nothing to do with a bend: `tilt` in degrees, right side down is +
  const lean = new Float64Array(N); { let e = 0, cur = 0, any = false; const T = S.map((_, i) => { while (e < keys.length && Math.round(keys[e].s / DS) <= i) { const t = keys[e++].p.on?.tilt; if (t !== undefined) { cur = t * Math.PI / 180; any = true; } } return cur; }), box = A => A.map((_, i) => { let a = 0; for (let d = -TILT_BLEND; d <= TILT_BLEND; d++) a += A[Math.max(0, Math.min(N - 1, i + d))]; return a / (2 * TILT_BLEND + 1); }); if (any) box(box(T)).forEach((v, i) => { lean[i] = S[i].lean = v; }); }
  // 4. frames
  for (let i = 0; i < N; i++) {
    const o = S[i], p = S[Math.max(0, i - 1)], q = S[Math.min(N - 1, i + 1)];
    let fx = q.x - p.x, fy = q.y - p.y, fz = q.z - p.z, l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l;
    let ux = 0, uy = 1, uz = 0;
    if (o.loop) { ux = -Math.sin(o.la) * Math.sin(o.h); uy = Math.cos(o.la); uz = Math.sin(o.la) * Math.cos(o.h); }
    let rx = fy * uz - fz * uy, ry = fz * ux - fx * uz, rz = fx * uy - fy * ux; l = Math.hypot(rx, ry, rz); rx /= l; ry /= l; rz /= l;
    ux = ry * fz - rz * fy; uy = rz * fx - rx * fz; uz = rx * fy - ry * fx;
    const bank = o.loop ? 0 : Math.max(-0.4, Math.min(0.4, ks[i] * 10)) + lean[i], c = Math.cos(bank), s = Math.sin(bank);
    // right turn (+k): right side drops
    o.f = [fx, fy, fz]; o.bank = bank;
    o.r = [rx * c - ux * s, ry * c - uy * s, rz * c - uz * s];
    o.u = [ux * c + rx * s, uy * c + ry * s, uz * c + rz * s];
  }
  // 5. attributes
  let cur = { surf: TARMAC, w: 18, wl: 0, wr: 0, bump: 0, lipL: 0, lipR: 0 }, gap = false; const events = keys.map(k => ({ i: Math.round(k.s / DS), p: k.p })).sort((a, b) => a.i - b.i);
  let e = 0; const cps = []; let startI = 0, finishI = N - 1;
  for (let i = 0; i < N; i++) {
    while (e < events.length && events[e].i <= i) {
      const p = events[e].p; if (p.on) cur = { ...cur, ...p.on }; if (p.gap) gap = true; if (p.gapEnd) gap = false;
      if (p.cp) cps.push(i); if (p.start) startI = i; if (p.finish) finishI = i; e++;
    }
    Object.assign(S[i], cur); S[i].gap = gap; S[i].wl = S[i].wr = 0;
  }
  const w = S.map(o => o.w); for (let i = 0; i < N; i++) { let a = 0, c = 0; for (let d = -6; d <= 6; d++) { const q = i + d; if (q >= 0 && q < N && S[q].gap === S[i].gap) { a += w[q]; c++; } } S[i].w = a / c; }
  const lip = lips(S);
  rails(S);
  const nearest = (x, z, u) => { let b = 0, bd = 1e9; for (let i = 0; i < N; i++) { if (S[i].loop) continue; const d = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  const pads = (PADS || []).map(p => { const i = nearest(p.x, p.z); return { s: i * DS, i, u: p.u, k: p.k, len: 14, half: p.half || 3.4, ...(p.time && { time: p.time }), ...(p.up && { up: p.up }) }; }).sort((a, b) => a.s - b.s);
  const guards = narrows(S, def, nearest), ramps = (def.ramps || []).map(b => { const i = nearest(b.x, b.z), n = Math.max(2, Math.round((b.len || 16) / DS / 2)), h = (b.w || 8) / 2, u = b.u || 0; return { i0: Math.max(1, i - n), i1: Math.min(N - 2, i + n), a: u - h, b: u + h, h: b.h || 1.5, way: b.way }; });
  for (const q of ramps) if (q.way !== 0) for (let i = q.i0; i <= q.i1; i++) S[i].free = [q.a + .6, q.b - .6];
  return { S, N, DS, guards, ramps, blocks: def.blocks, length: len, startI, finishI, cps, pads, loopRange: raw.loopRange, lip, lat: lip ? 28 : LAT };
}

// Things on the road that you steer past. `bites`: the edge curves into the road from one side and back out. `islands`: a pointed or round block in the middle of the road.
// Each becomes one closed outline of [sample, distance from the middle], walked so that the outside is on its left. o.free is the stretch that is left for a car, for the computer driver.
export const GUARD_H = 1.9;
function narrows(S, def, nearest) {
  const out = [], N = S.length, add = (i0, i1, face) => { const a = [], b = []; for (let i = i0; i <= i1; i++) { const [l, r] = face(i, (i - i0) / (i1 - i0)); a.push([i, l]); b.push([i, r]); } out.push({ i0, i1, L: a, R: b }); };
  for (const b of def.bites || []) { const i = nearest(b.x, b.z), n = Math.round((b.len || 36) / DS / 2), sd = b.side; add(Math.max(1, i - n), Math.min(N - 2, i + n), (k, t) => { const e = S[k].w / 2 + 1.3, d = t % 1 ? e - 1 - (b.in || 8) * (.5 - .5 * Math.cos(2 * Math.PI * t)) ** .8 : e - .02; return sd < 0 ? [-e, -d] : [d, e]; }); out.at(-1).side = sd; }
  for (const b of def.islands || []) { const i = nearest(b.x, b.z), n = Math.max(2, Math.round((b.len || 24) / DS / 2)); add(Math.max(1, i - n), Math.min(N - 2, i + n), (k, t) => { const h = (b.w || 5) / 2 * Math.sqrt(Math.sin(Math.PI * Math.max(.02, Math.min(.98, t)))), u = b.u || 0; return [u - h, u + h]; }); Object.assign(out.at(-1), { way: b.way, over: b.over, top: 1 }); }
  // the free stretch at each sample: past an island on its wider side, or the side named by `way`
  for (const g of out) { let side = 0; if (g.over) continue; for (let i = g.i0; i <= g.i1; i++) { const o = S[i], h = o.w / 2, l = g.L[i - g.i0][1], r = g.R[i - g.i0][1]; o.free ??= [-h, h]; if (l <= -h) o.free[0] = Math.max(o.free[0], r); else if (r >= h) o.free[1] = Math.min(o.free[1], l); else { side ||= g.way || (l + h > h - r ? -1 : 1); if (side < 0) o.free[1] = Math.min(o.free[1], l); else o.free[0] = Math.max(o.free[0], r); } } }
  return out;
}

// A track given as a dense line instead of corner points, one entry every 2 m: `p` positions in cm, `u` which way is up in thousandths,
// `w` widths in tenths of a metre, `on` changes of surface and barriers, `gaps` jumps. Made from recorded drives, see js/tmrun.js.
function linePath(l) {
  const N = l.p.length / 3, S = []; let cur = {}, e = 0; const clampI = i => Math.max(0, Math.min(N - 1, i)), gap = new Uint8Array(N); for (const [a, b] of l.gaps) gap.fill(1, a, b);
  for (let i = 0; i < N; i++) { while (e < l.on.length && l.on[e][0] <= i) { const o = l.on[e++][1]; cur = { ...cur, ...o, surf: SURF[o.surf] }; } S.push({ s: i * DS, x: l.p[i * 3] / 100, y: l.p[i * 3 + 1] / 100, z: l.p[i * 3 + 2] / 100, bump: 0, lipL: 0, lipR: 0, lip: null, ...cur, w: l.w[i] / 10, gap: !!gap[i], bm: 1, la: 0 }); }
  for (let i = 0; i < N; i++) {
    const o = S[i], p = S[clampI(i - 1)], q = S[clampI(i + 1)]; let f = [q.x - p.x, q.y - p.y, q.z - p.z], n = Math.hypot(...f); f = f.map(x => x / n); const v = [l.u[i * 3], l.u[i * 3 + 1], l.u[i * 3 + 2]];
    let r = [f[1] * v[2] - f[2] * v[1], f[2] * v[0] - f[0] * v[2], f[0] * v[1] - f[1] * v[0]]; n = Math.hypot(...r); r = r.map(x => x / n);
    o.f = f; o.r = r; o.u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; o.loop = o.u[1] < 0.55 ? 1 : 0; o.h = Math.atan2(f[0], -f[2]); o.bank = o.loop ? 0 : Math.asin(Math.max(-1, Math.min(1, -r[1])));
  }
  for (let i = 0; i < N; i++) { const a = S[clampI(i - 3)], b = S[clampI(i + 3)]; let d = b.h - a.h; d = Math.atan2(Math.sin(d), Math.cos(d)); S[i].k = S[i].loop ? 0 : d / (Math.max(1, b.s - a.s)); }
  rails(S);
  const pads = (l.pads || []).map(([i, k, to, time]) => ({ s: i * DS, i, u: 0, k, to, time, len: 14, half: Math.min(6, S[i].w / 2 - 2) }));
  return { S, N, DS, length: (N - 1) * DS, startI: l.start, finishI: l.finish, cps: l.cps, pads, loopRange: null, lip: false, lat: LAT, flat: true, v: l.v };
}

// Tall lips: beyond its flat part the road can curl up into a wall you ride, like a quarter pipe. `lipL` and `lipR` are the height
// in metres. The wall is a circular arc of fixed radius, and it grows out of the road edge and shrinks back into it over about 40 m.
const LIP_BLEND = 11, LIP_STEEP = 1.42; // samples, radians at the top
function lips(S) {
  const N = S.length; let any = false; for (const o of S) o.lip = null;
  for (const [side, key] of [[-1, 'lipL'], [1, 'lipR']]) {
    if (!S.some(o => o[key])) continue; any = true;
    const box = A => A.map((_, i) => { let a = 0; for (let d = -LIP_BLEND; d <= LIP_BLEND; d++) a += A[Math.max(0, Math.min(N - 1, i + d))]; return a / (2 * LIP_BLEND + 1); });
    const amt = box(box(S.map(o => o[key] ? 1 : 0)));
    let H = 0; const fwd = S.map(o => (H = o[key] || H)); H = 0; for (let i = N - 1; i >= 0; i--) { H = S[i][key] || H; const h = Math.max(fwd[i] && amt[i] ? fwd[i] : 0, 0) || H; if (amt[i] < 0.004 || S[i].loop) continue;
      const R = Math.max(9, h / (1 - Math.cos(LIP_STEEP))), full = R * Math.acos(1 - h / R); (S[i].lip ??= {})[side] = { a: amt[i], R, len: amt[i] * full }; }
  }
  return any;
}
// Roads are open at the sides, unless a track asks for guardrails with `rail: 1`. A tall wall always has one, along its top.
function rails(S) { for (const o of S) { const r = o.rail && !o.gap && !o.loop; o.wl = o.lip?.[-1] || r ? 1 : 0; o.wr = o.lip?.[1] || r ? 1 : 0; } }
// How far the road reaches from its middle on one side, measured along the surface
export const reach = (o, side) => o.w / 2 + (o.lip?.[side]?.len || 0);
// Cross-section: surface distance u from the middle -> [sideways, up] in the road's own frame
export function section(o, u, bowlH = 0) {
  const side = u < 0 ? -1 : 1, l = o.lip?.[side], d = Math.abs(u) - o.w / 2; if (!l || d <= 0) return [u, bowlH];
  const t = d / l.R; return [side * (o.w / 2 + l.R * Math.sin(t)), bowlH + l.R * (1 - Math.cos(t))];
}

// Height of the road above its flat plane at lateral offset u: bowls on dirt, ice and neon
export function bowl(surf, u, hw, bump) {
  const t = Math.abs(u) / hw;
  if (bump) return bump * (1 - t * t); // rounded 'sausage' road: pushes you outwards
  if (surf === ICE) return 2.2 * Math.pow(t, 3.2);
  if (surf === DIRT) return 0.9 * Math.pow(t, 4) ;
  if (surf === NEON) return 0.7 * Math.pow(t, 4);
  if (surf === GRASS) return 0.55 * Math.pow(t, 4);
  return 0;
}

export const LAT = 12; // lateral strips (path.lat is the number a path uses: more when it has tall lips)
// Road surface grid: position and normal for each (row, column)
export function buildRoad(path) {
  const { S, N } = path, LAT = path.lat || 12, C = LAT + 1;
  const pos = new Float32Array(N * C * 3), nor = new Float32Array(N * C * 3), U = new Float32Array(N * C);
  const across = (o, t) => mix(-reach(o, -1), reach(o, 1), t);
  // blend the bowl height between surfaces
  const bh = S.map((o, i) => { const v = new Float32Array(C); if (path.flat) return v; let c = 0; for (let d = -8; d <= 8; d++) { const q = S[i + d]; if (!q || (q.gap !== o.gap)) continue; c++; for (let j = 0; j < C; j++) { if (!path.lip) { v[j] += o.loop ? 0 : bowl(q.surf, (j / LAT - 0.5) * q.w, q.w / 2, q.bump); continue; } const u = across(o, j / LAT), l = o.lip?.[u < 0 ? -1 : 1]; v[j] += o.loop ? 0 : bowl(q.surf, Math.max(-1, Math.min(1, u / (o.w / 2))) * q.w / 2, q.w / 2, q.bump) * (1 - (l?.a || 0)); } } for (let j = 0; j < C; j++) v[j] /= c; return v; });
  for (let i = 0; i < N; i++) {
    const o = S[i]; o.edge = bh[i][0];
    for (let j = 0; j < C; j++) {
      const u = path.lip ? across(o, j / LAT) : (j / LAT - 0.5) * o.w, [x, h] = section(o, u, bh[i][j]), k = (i * C + j) * 3;
      U[i * C + j] = u;
      pos[k] = o.x + o.r[0] * x + o.u[0] * h; pos[k + 1] = o.y + o.r[1] * x + o.u[1] * h; pos[k + 2] = o.z + o.r[2] * x + o.u[2] * h;
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < C; j++) {
    const ia = i > 0 && S[i - 1].gap === S[i].gap ? i - 1 : i, ib = i < N - 1 && S[i + 1].gap === S[i].gap ? i + 1 : i, ja = Math.max(0, j - 1), jb = Math.min(LAT, j + 1);
    const a = (ia * C + j) * 3, b = (ib * C + j) * 3, c = (i * C + ja) * 3, d = (i * C + jb) * 3;
    const fx = pos[b] - pos[a], fy = pos[b + 1] - pos[a + 1], fz = pos[b + 2] - pos[a + 2], rx = pos[d] - pos[c], ry = pos[d + 1] - pos[c + 1], rz = pos[d + 2] - pos[c + 2];
    let nx = ry * fz - rz * fy, ny = rz * fx - rx * fz, nz = rx * fy - ry * fx; const l = Math.hypot(nx, ny, nz) || 1, k = (i * C + j) * 3;
    nor[k] = nx / l; nor[k + 1] = ny / l; nor[k + 2] = nz / l;
  }
  return { pos, nor, U, C };
}

// The spot on the road's surface at sample i, u metres right of the middle
export function onRoad(road, i, u) { const { pos, U, C } = road, a = i * C; let j = 0; while (j < C - 2 && U[a + j + 1] < u) j++; const t = (u - U[a + j]) / (U[a + j + 1] - U[a + j]), k = (a + j) * 3; return [0, 1, 2].map(q => pos[k + q] + (pos[k + 3 + q] - pos[k + q]) * t); }

// A jump ramp that stands on the road (`ramps` in a track): how high it is at sample i. It starts flat and ends in a straight drop
export const rampH = (q, i) => q.h * ((i - q.i0) / (q.i1 - q.i0)) ** 1.4;

export const WALL_H = 1.15;
// Triangle soup with a grid for wheel rays and body contacts
export class Collider {
  constructor(path, road) {
    this.path = path; this.tris = []; this.grid = new Map(); this.cell = 10;
    const { S, N } = path, { pos, nor, U, C } = road, LAT = C - 1;
    const v = k => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]], n = k => [nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]];
    for (let i = 0; i < N - 1; i++) {
      if (S[i].gap) continue;
      for (let j = 0; j < LAT; j++) {
        const a = i * C + j, b = a + 1, c = a + C, d = c + 1, i1 = S[i + 1].gap;
        if (i1) { /* lip: last strip before a gap still belongs to the ramp */ }
        this.add(v(a), v(b), v(c), n(a), n(b), n(c), S[i].surf, [S[i].s, S[i].s, S[i + 1].s], [U[a], U[b], U[c]], 0);
        this.add(v(b), v(d), v(c), n(b), n(d), n(c), S[i].surf, [S[i].s, S[i + 1].s, S[i + 1].s], [U[b], U[d], U[c]], 0);
      }
      for (const side of [-1, 1]) {
        if (!(side < 0 ? S[i].wl : S[i].wr)) continue;
        const e0 = i * C + (side < 0 ? 0 : LAT), e1 = e0 + C, A = v(e0), B = v(e1), H = 2.2; // taller than drawn, so a hop does not clear it
        if (S[i].lip?.[side] || S[i + 1].lip?.[side]) { // rail along the top of a tall lip: stands on the wall and pushes back down it
          const m = side < 0 ? 1 : -1, dn = e => { const a = v(e), b = v(e + m), d = b.map((x, q) => x - a[q]), l = Math.hypot(...d); return d.map(x => x / l); }, na = dn(e0), nb = dn(e1), up0 = n(e0), up1 = n(e1), A2 = A.map((x, q) => x + up0[q] * H), B2 = B.map((x, q) => x + up1[q] * H);
          this.add(A, B, A2, na, nb, na, 9, [0, 0, 0], [0, 0, 0], 1); this.add(B, B2, A2, nb, nb, na, 9, [0, 0, 0], [0, 0, 0], 1); continue;
        }
        const A2 = A.map((x, q) => x + S[i].u[q] * H), B2 = B.map((x, q) => x + S[i + 1].u[q] * H);
        const nn = S[i].r.map(x => -x * side), nb = S[i + 1].r.map(x => -x * side);
        this.add(A, B, A2, nn, nb, nn, 9, [0, 0, 0], [0, 0, 0], 1); this.add(B, B2, A2, nb, nb, nn, 9, [0, 0, 0], [0, 0, 0], 1);
      }
    }
    for (const g of path.guards || []) this.guard((i, u) => onRoad(road, i, u), S, g);
    for (const q of path.ramps || []) this.ramp((i, u, h) => { const p = onRoad(road, i, u), n = S[i].u; return p.map((x, k) => x + n[k] * h); }, S, q);
  }
  // the blocks on the road (path.guards): upright walls, seen from outside. Each side pushes out only what is nearer to it than to the other side, or a car at a thin end would be held inside; the slanted ends of a curved edge only push towards the road
  guard(at, S, g) {
    const H = g.top ? GUARD_H : 2.8, line = (P, sd) => { for (let k = 0; k < P.length - 1; k++) { const tip = g.side && (!k || k === P.length - 2); if (tip && sd === g.side) continue; const [i, u] = P[k], [j, w] = P[k + 1], half = tip ? .7 : Math.min(1.6, (g.R[k][1] - g.L[k][1] + g.R[k + 1][1] - g.L[k + 1][1]) / 4), A = at(i, u), B = at(j, w), up = S[i].u, t = [0, 1, 2].map(q => B[q] - A[q]); let n = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l * sd);
      const A0 = A.map((x, q) => x - up[q] * .3), B0 = B.map((x, q) => x - S[j].u[q] * .3), A2 = A.map((x, q) => x + up[q] * H), B2 = B.map((x, q) => x + S[j].u[q] * H); this.add(A0, B0, A2, n, n, n, 9, [0, 0, 0], [0, 0, 0], 1, half); this.add(B0, B2, A2, n, n, n, 9, [0, 0, 0], [0, 0, 0], 1, half); } };
    line(g.L, -1); line(g.R, 1); const e = (a, b, sd) => { const A = at(a[0], a[1] - .3), B = at(b[0], b[1] + .3), up = S[a[0]].u, n = S[a[0]].f.map(x => x * sd), A2 = A.map((x, q) => x + up[q] * H), B2 = B.map((x, q) => x + up[q] * H); this.add(A, B, A2, n, n, n, 9, [0, 0, 0], [0, 0, 0], 1); this.add(B, B2, A2, n, n, n, 9, [0, 0, 0], [0, 0, 0], 1); }; if (Math.abs(g.L[0][1] - g.R[0][1]) > .3) { e(g.L[0], g.R[0], -1); e(g.L.at(-1), g.R.at(-1), 1); }
    // blocks have a flat top, so a car that comes down on one drives off it again
    if (g.top) for (let k = 0; k < g.L.length - 1; k++) { const P = (q, j) => at(...q).map((x, c) => x + S[j].u[c] * H), i = g.i0 + k, a = P(g.L[k], i), b = P(g.R[k], i), c = P(g.L[k + 1], i + 1), d = P(g.R[k + 1], i + 1), n = S[i].u, s = [i * 2, i * 2, i * 2 + 2]; this.add(a, b, c, n, n, n, 0, s, [g.L[k][1], g.R[k][1], g.L[k + 1][1]], 0); this.add(b, d, c, n, n, n, 0, [i * 2, i * 2 + 2, i * 2 + 2], [g.R[k][1], g.R[k + 1][1], g.L[k + 1][1]], 0); }
  }
  ramp(at, S, q) {
    const Z = [0, 0, 0], back = Math.min(1.6, (q.b - q.a) / 2);
    for (let i = q.i0; i < q.i1; i++) { const h = rampH(q, i), k = rampH(q, i + 1), a = at(i, q.a, h), b = at(i, q.b, h), c = at(i + 1, q.a, k), d = at(i + 1, q.b, k), sl = (k - h) / 2, n = S[i].u.map((x, j) => x - S[i].f[j] * sl), l = Math.hypot(...n), m = n.map(x => x / l), sf = S[i].surf;
      this.add(a, b, c, m, m, m, sf, [i * 2, i * 2, i * 2 + 2], [q.a, q.b, q.a], 0); this.add(b, d, c, m, m, m, sf, [i * 2, i * 2 + 2, i * 2 + 2], [q.b, q.b, q.a], 0);
      for (const [u, t, o, sd] of [[q.a, a, c, -1], [q.b, b, d, 1]]) { const n = S[i].r.map(x => x * sd), g = at(i, u, -.1), e = at(i + 1, u, -.1); this.add(g, e, t, n, n, n, 9, Z, Z, 1, back); this.add(e, o, t, n, n, n, 9, Z, Z, 1, back); } }
    const i = q.i1, n = S[i].f, a = at(i, q.a, 0), b = at(i, q.b, 0), c = at(i, q.a, q.h), d = at(i, q.b, q.h); this.add(a, b, c, n, n, n, 9, Z, Z, 1); this.add(b, d, c, n, n, n, 9, Z, Z, 1);
  }
  add(a, b, c, na, nb, nc, surf, s, u, wall, back = 1.6) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let g = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...g); if (l < 1e-6) return;
    g = g.map(x => x / l); if (g[0] * na[0] + g[1] * na[1] + g[2] * na[2] < 0) g = g.map(x => -x);
    const t = { a, e1, e2, na, nb, nc, g, surf, s, u, wall, back }, pad = 2.5, q = this.cell;
    const x0 = Math.floor((Math.min(a[0], b[0], c[0]) - pad) / q), x1 = Math.floor((Math.max(a[0], b[0], c[0]) + pad) / q);
    const z0 = Math.floor((Math.min(a[2], b[2], c[2]) - pad) / q), z1 = Math.floor((Math.max(a[2], b[2], c[2]) + pad) / q);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x * 4096 + z; let arr = this.grid.get(k); if (!arr) this.grid.set(k, arr = []); arr.push(t); }
  }
  near(x, z) { return this.grid.get(Math.floor(x / this.cell) * 4096 + Math.floor(z / this.cell)); }
  // Ray (o, unit d, max L) against drivable triangles
  ray(ox, oy, oz, dx, dy, dz, L, out) {
    const list = this.near(ox, oz); out.hit = false; if (!list) return out; let best = L;
    for (let i = 0; i < list.length; i++) {
      const t = list[i]; if (t.wall) continue;
      const g = t.g, dn = dx * g[0] + dy * g[1] + dz * g[2]; if (dn > -0.15) continue;
      const ax = ox - t.a[0], ay = oy - t.a[1], az = oz - t.a[2], h = -(ax * g[0] + ay * g[1] + az * g[2]) / dn; if (h < -0.05 || h > best) continue;
      const px = ax + dx * h, py = ay + dy * h, pz = az + dz * h, e1 = t.e1, e2 = t.e2;
      const d11 = e1[0] * e1[0] + e1[1] * e1[1] + e1[2] * e1[2], d12 = e1[0] * e2[0] + e1[1] * e2[1] + e1[2] * e2[2], d22 = e2[0] * e2[0] + e2[1] * e2[1] + e2[2] * e2[2];
      const p1 = px * e1[0] + py * e1[1] + pz * e1[2], p2 = px * e2[0] + py * e2[1] + pz * e2[2], D = d11 * d22 - d12 * d12;
      const v = (d22 * p1 - d12 * p2) / D, w = (d11 * p2 - d12 * p1) / D; if (v < -0.002 || w < -0.002 || v + w > 1.002) continue;
      const q = 1 - v - w; best = h; out.hit = true; out.t = h; out.surf = t.surf;
      out.nx = t.na[0] * q + t.nb[0] * v + t.nc[0] * w; out.ny = t.na[1] * q + t.nb[1] * v + t.nc[1] * w; out.nz = t.na[2] * q + t.nb[2] * v + t.nc[2] * w;
      out.s = t.s[0] * q + t.s[1] * v + t.s[2] * w; out.u = t.u[0] * q + t.u[1] * v + t.u[2] * w;
    }
    return out;
  }
  // One-sided sphere contacts; calls cb(nx,ny,nz,depth,wall)
  sphere(x, y, z, r, cb) {
    const list = this.near(x, z); if (!list) return;
    for (let i = 0; i < list.length; i++) {
      const t = list[i], g = t.g, ax = x - t.a[0], ay = y - t.a[1], az = z - t.a[2], d = ax * g[0] + ay * g[1] + az * g[2];
      if (d > r || d < (t.wall ? -t.back : -0.5)) continue;
      const px = ax - g[0] * d, py = ay - g[1] * d, pz = az - g[2] * d, e1 = t.e1, e2 = t.e2;
      const d11 = e1[0] * e1[0] + e1[1] * e1[1] + e1[2] * e1[2], d12 = e1[0] * e2[0] + e1[1] * e2[1] + e1[2] * e2[2], d22 = e2[0] * e2[0] + e2[1] * e2[1] + e2[2] * e2[2];
      const p1 = px * e1[0] + py * e1[1] + pz * e1[2], p2 = px * e2[0] + py * e2[1] + pz * e2[2], D = d11 * d22 - d12 * d12;
      const v = (d22 * p1 - d12 * p2) / D, w = (d11 * p2 - d12 * p1) / D; if (v < -0.01 || w < -0.01 || v + w > 1.01) continue;
      const q = 1 - v - w; let nx = t.na[0] * q + t.nb[0] * v + t.nc[0] * w, ny = t.na[1] * q + t.nb[1] * v + t.nc[1] * w, nz = t.na[2] * q + t.nb[2] * v + t.nc[2] * w; const l = Math.hypot(nx, ny, nz);
      cb(nx / l, ny / l, nz / l, r - d, t.wall);
    }
  }
}

// How high above the road the gate at sample i still counts: far up, because a fast car can fly over it after a jump, but not as high as another road that crosses above.
const HIGH = 60, tops = new WeakMap();
export function gateTop(path, i) {
  let m = tops.get(path); if (!m) tops.set(path, m = {}); if (m[i] !== undefined) return m[i];
  const o = path.S[i], half = o.w / 2 + 2 + Math.max(0, ...[-1, 1].map(s => o.lip?.[s]?.R || 0)); let top = HIGH;
  for (const q of path.S) { const x = q.x - o.x, y = q.y - o.y, z = q.z - o.z; if (y > 5 && y - 5 < top && Math.abs(x * o.f[0] + z * o.f[2]) < q.w / 2 + 8 && Math.abs(x * o.r[0] + z * o.r[2]) < half + q.w / 2) top = y - 5; }
  return m[i] = Math.max(12, top);
}
// Has the car just gone through the gate at sample i? Counts across the whole road, up a tall wall too.
export function through(path, i, p) {
  const o = path.S[i], x = p[0] - o.x, y = p[1] - o.y, z = p[2] - o.z, a = x * o.f[0] + y * o.f[1] + z * o.f[2], u = x * o.r[0] + y * o.r[1] + z * o.r[2], l = o.lip?.[u < 0 ? -1 : 1];
  return a >= 0 && a < 6 && Math.abs(u) < o.w / 2 + 2 + (l ? l.R : 0) && y > -4 && y < Math.max(gateTop(path, i), 12 + (l ? l.R : 0));
}

// Is the car off the course? 0 when all is well, otherwise the seconds it may stay lost before it is put back at the checkpoint.
// Little time when it has fallen or is in the water, more when it is on ground from which it can drive back.
export function lostTime(path, car, land) {
  const { S, N } = path, i0 = Math.max(0, Math.min(N - 1, Math.round(car.s / 2))), [x, y, z] = car.p; let o = S[i0], bd = 1e9; const on = S[i0];
  if (y < 1.1 && land.h(x, z) < 0.3) return 0.5;
  if (car.flipped > 0.6) return 1.2;
  if (!(car.offroad > 0.2) && !(y < on.y - 9 && !on.loop && !on.gap)) return 0;
  for (let i = Math.max(0, i0 - 40); i < Math.min(N, i0 + 60); i++) { const d = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (d < bd) { bd = d; o = S[i]; } }
  return y < o.y - 3 || bd > 60 * 60 ? 1 : 5;
}
