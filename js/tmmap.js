// Turns the block list of a Trackmania (2020) map into one of our tracks. Only the layout is used: which road blocks there are,
// where they stand and which way they face. It follows the road from the start through the checkpoints to the finish.
// Shapes below were worked out from how blocks join in a map; anything unknown ends the road there and is reported.
//
// Grid: a cell is 32 m wide and 8 m high. Directions: 0 = +z, 1 = -x, 2 = -z, 3 = +x (each is a quarter turn from the last).
const CELL = 32, UP = 8, DX = [0, -1, 0, 1], DZ = [1, 0, -1, 0], back = d => (d + 2) % 4;
const SURFACE = { Tech: 'tarmac', Dirt: 'dirt', Bump: 'tarmac', Ice: 'ice', Grass: 'grass', Plastic: 'neon', Wood: 'wood', Snow: 'ice', Water: 'tarmac' };
const THEME = { ice: 'whiteshore', dirt: 'redisland' };

// What a block does, from its name: its openings (cell, side, height) and how the road runs between them.
export function shape(name) {
  const m = /^(Road|Platform)(Tech|Dirt|Bump|Ice|Grass|Plastic|Wood|Snow|Water)(.*)$/.exec(name); if (!m) return null;
  const plat = m[1] === 'Platform'; let k = m[3]; const o = { plat, surf: SURFACE[m[2]], bump: m[2] === 'Bump' ? 0.8 : 0, len: 1, rise: 0 };
  let q; if ((q = /^To(?:Road|Platform)(Tech|Dirt|Bump|Ice|Grass|Plastic|Wood|Snow)$/.exec(k))) { o.to = SURFACE[q[1]]; return { ...o, kind: 'line' }; }
  if (k === 'Start') o.start = 1; else if (k === 'Finish') o.finish = 1; else if (k === 'Multilap') o.start = o.finish = 1;
  if (/^Checkpoint/.test(k)) o.cp = 1; if ((q = /^Special(Turbo2?|Boost2?|TurboRoulette)/.exec(k))) o.pad = /2|Roulette/.test(q[1]) ? 2 : 1;
  k = k.replace(/^(Checkpoint|Special[A-Za-z0-9]+?)(?=Slope|Tilt|$)/, '');
  if ((q = /^(Start|Finish|Multilap|Straight(?:X(\d))?|Base|TiltStraight|TiltTransition\d.*|TiltSwitch.*|Tilt(?:Left|Right)|NarrowStraight)?$/.exec(k)) && !(plat && /Tilt/.test(k))) { o.len = +q[2] || 1; return { ...o, kind: plat && !o.start ? 'open' : 'line' }; }
  if (/^Branch(TShaped|Cross|YShaped)$/.test(k)) return { ...o, kind: 'open' };
  if ((q = /^(?:Tilt)?Curve(\d)(?:Up|Down)?(?:Left|Right)?$/.exec(k)) && !plat) return { ...o, kind: 'curve', n: +q[1], tilt: /^Tilt/.test(k) };
  if ((q = /^ChicaneX(\d)(Left|Right)$/.exec(k)) && !plat) return { ...o, kind: 'chicane', len: +q[1], side: q[2] === 'Left' ? 1 : -1 };
  if ((q = /^Ramp(Low|Med|High|VeryHigh)$/.exec(k))) return { ...o, kind: 'ramp', rise: { Low: 0.15, Med: 0.3, High: 0.5, VeryHigh: 0.8 }[q[1]] };
  if ((q = /^Slope(Base|Start|End|Straight|UTop|UBottom)?(2)?(?:x1|2x1|Straight)?(Up|Down)?$/.exec(k)) || /^Slope/.test(k)) {
    if ((q = /^Slope(Base|Straight|Start|End)(2)?(?:(\d)x1)?$/.exec(k))) { const two = q[2] && !q[3]; return { ...o, kind: 'line', len: +q[3] || 1, rise: two ? 2 : 1, base: q[1] }; }
    if ((q = /^Slope(2)?(Straight|Start|End|Up|Down|Left|Right)?$/.exec(k))) { if (q[2] === 'Left' || q[2] === 'Right') return null; return { ...o, kind: 'line', rise: q[1] && !/Start|End/.test(q[2] || '') ? 2 : 1, flip: q[2] === 'Down', base: q[2] }; }
  }
  return null;
}

// Every way through a block: enter at one opening, leave by another.
// An opening is { x, y, z, d }: the cell just outside it is (x, z) + d, and the road surface there is at height y.
function ways(b) {
  const s = b.shape, d = b.dir, X = b.x, Y = b.y, Z = b.z, out = [];
  const two = (a, c, mid, more) => { out.push({ from: a, to: c, mid, ...more }); out.push({ from: c, to: a, mid: Array.isArray(mid) ? mid.slice().reverse() : mid, rev: 1, ...more }); };
  if (s.kind === 'line' || s.kind === 'ramp') { // along direction d, climbing towards d
    const n = s.len - 1, lo = { x: X + (DX[d] < 0 ? n : 0), z: Z + (DZ[d] < 0 ? n : 0), y: Y, d: back(d) }, hi = { x: lo.x + DX[d] * n, z: lo.z + DZ[d] * n, y: Y + (s.kind === 'ramp' ? 0 : s.rise), d };
    if (s.flip) { const t = lo.y; lo.y = hi.y; hi.y = t; }
    if (s.kind === 'ramp') { out.push({ from: lo, to: hi, mid: [], jump: s.rise }); out.push({ from: hi, to: lo, mid: [], land: 1, rev: 1 }); } else two(lo, hi, []);
  } else if (s.kind === 'curve') { // opens to d and d + 1; its centre is the corner between those two sides
    const n = s.n - 1, e = (d + 1) % 4, cx = DX[d] + DX[e] > 0 ? X + n : X, cz = DZ[d] + DZ[e] > 0 ? Z + n : Z, fx = 2 * X + n - cx, fz = 2 * Z + n - cz; // centre cell, far cell
    const at = k => DX[k] ? { x: cx, z: fz, y: Y, d: k } : { x: fx, z: cz, y: Y, d: k };
    two(at(d), at(e), [{ x: fx, z: fz, r: CELL * s.n - CELL / 2 }], { tilt: s.tilt });
  } else if (s.kind === 'chicane') { // shifts one cell sideways over its length
    const n = s.len - 1, l = (d + 3) % 4, L = s.side > 0 ? l : back(l), a = { x: DX[d] ? (DX[d] < 0 ? X + n : X) : (DX[L] < 0 ? X + 1 : X), z: DZ[d] ? (DZ[d] < 0 ? Z + n : Z) : (DZ[L] < 0 ? Z + 1 : Z), y: Y, d: back(d) };
    const c = { x: a.x + DX[d] * n + DX[L], z: a.z + DZ[d] * n + DZ[L], y: Y, d }; two(a, c, 'S');
  } else if (s.kind === 'open') for (let a = 0; a < 4; a++) for (let c = 0; c < 4; c++) if (a !== c) out.push({ from: { x: X, y: Y, z: Z, d: a }, to: { x: X, y: Y, z: Z, d: c }, mid: c === back(a) ? [] : [{ x: X, z: Z, r: CELL / 2 }], open: 1 });
  return out;
}

const key = o => o.x + ',' + o.y + ',' + o.z + ',' + o.d;
const meets = o => key({ x: o.x + DX[o.d], y: o.y, z: o.z + DZ[o.d], d: back(o.d) }); // the opening that would join this one

export function convert(map, check) {
  const blocks = [], unknown = {}; let road = 0;
  for (const b of map.blocks) {
    if (!/^(Road|Platform)/.test(b.name) || /Pillar|^PlatformBase/.test(b.name)) continue; road++;
    const s = shape(b.name); if (!s || b.free) { const n = b.free ? 'freely placed blocks' : b.name; unknown[n] = (unknown[n] || 0) + 1; continue; }
    blocks.push({ ...b, shape: s, id: blocks.length });
  }
  const doors = new Map(); for (const b of blocks) for (const w of ways(b)) { w.b = b; const k = key(w.from); let l = doors.get(k); if (!l) doors.set(k, l = []); l.push(w); }
  const fits = b => ways(b).map(w => ({ kind: b.shape.kind + (b.shape.tilt ? '+tilt' : '') + (b.shape.rise && b.shape.kind === 'line' ? '+slope' : ''), hi: b.shape.rise && w.to.y > w.from.y, ok: doors.has(meets(w.to)) })); // for checking shapes against a real map
  const next = w => {
    const l = doors.get(meets(w.to)); if (l?.length) return l;
    if (!w.jump) return []; // off a ramp: the next road straight ahead that faces us
    for (let n = 1; n <= 7; n++) for (const dy of [0, -1, 1, -2, -3, -4, -5, -6]) { const o = doors.get(key({ x: w.to.x + DX[w.to.d] * (n + 1), y: w.to.y + dy, z: w.to.z + DZ[w.to.d] * (n + 1), d: back(w.to.d) })); if (o?.length) return o.map(q => ({ ...q, over: n })); }
    return [];
  };
  if (check) return blocks.flatMap(fits);
  const starts = blocks.filter(b => b.shape.start); if (!starts.length) return { error: 'no start block that I can use', road, unknown };
  const cps = blocks.filter(b => b.shape.cp), wid = w => w.b.id + ':' + w.from.d + w.to.d + w.from.y;
  // shortest way from here to any block that fits, turning less where there is a choice
  const search = (from, want, used) => {
    const seen = new Set(), heap = [[0, from, null]]; let far = null;
    while (heap.length) {
      let bi = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[bi][0]) bi = i; const node = heap.splice(bi, 1)[0], [c, w] = node;
      if (seen.has(wid(w))) continue; seen.add(wid(w)); if (!far || c > far[0]) far = node;
      if (node[2] && want(w.b)) { const l = []; for (let n = node; n[2]; n = n[2]) l.push(n[1]); return { list: l.reverse() }; }
      for (const q of next(w)) { if (used.has(q.b.id) || seen.has(wid(q))) continue; heap.push([c + (q.b.shape.len || 1) * (q.b.shape.n || 1) + (q.open && q.mid.length ? 0.6 : 0) + (q.over || 0) * 1.5, q, node]); }
    }
    return { far };
  };
  let best = null;
  for (const st of starts) for (const w0 of ways(st)) {
    if (w0.rev) continue; w0.b = st; const list = [w0], used = new Set([st.id]), left = new Set(cps.map(b => b.id)); let w = w0, stuck = null;
    const go = r => { for (const q of r.list) { list.push(q); used.add(q.b.id); left.delete(q.b.id); } w = r.list.at(-1); };
    while (left.size) { const r = search(w, b => left.has(b.id), used); if (!r.list) { stuck = r.far; break; } go(r); }
    const r = search(w, b => b.shape.finish && b.id !== st.id, used); let done = false; if (r.list) { go(r); done = true; } else stuck = r.far;
    const score = (done ? 1000 : 0) + (cps.length - left.size) * 10 + list.length / 100; if (!best || score > best.score) best = { score, list, done, missed: left.size, stuck };
  }
  const info = { road, unknown, used: best.list.length, checkpoints: cps.length, missed: best.missed, done: best.done };
  if (!best.done) { const s = best.stuck?.[1]?.to; const near = s ? [...new Set(map.blocks.filter(b => /^(Road|Platform)/.test(b.name) && !shape(b.name) && Math.abs(b.x - s.x) < 3 && Math.abs(b.z - s.z) < 3 && Math.abs(b.y - s.y) < 3).map(b => b.name))] : []; return { error: 'the road from start to finish uses pieces that I cannot rebuild yet', ...info, near }; }
  return { def: layout(best.list, map), ...info };
}

// The road as points in driving order, in our own track format.
function layout(list, map) {
  const lowest = Math.min(...list.flatMap(w => [w.from.y, w.to.y])), H = y => (y - lowest) * UP + 9, P = [], pads = [];
  const mid = (x, z) => ({ x: x * CELL, z: z * CELL }), edge = o => ({ x: (o.x + DX[o.d] / 2) * CELL, z: (o.z + DZ[o.d] / 2) * CELL });
  const f0 = back(list[0].from.d), a0 = edge(list[0].from); // a little road before the start line
  P.push({ x: a0.x - DX[f0] * 34, z: a0.z - DZ[f0] * 34, y: H(list[0].from.y), g: 0, on: { surf: list[0].b.shape.surf, w: 22, wl: 1, wr: 1, bump: list[0].b.shape.bump } }); P.push({ ...a0, y: H(list[0].from.y), g: 0 });
  let last = P[0].on;
  list.forEach((w, i) => {
    const s = w.b.shape, a = edge(w.from), c = edge(w.to), y0 = H(w.from.y), y1 = H(w.to.y), nx = list[i + 1], here = P.at(-1);
    const surf = w.rev && s.to ? s.to : s.surf, on = { surf, w: s.plat ? 26 : 22, wl: 1, wr: 1, bump: s.bump };
    if (JSON.stringify(on) !== JSON.stringify(last)) { here.on = on; last = on; }
    // slope at the joint: the same on both sides, flat unless both pieces climb the same way
    const len = Math.hypot(c.x - a.x, c.z - a.z), gr = (w.to.y - w.from.y) * UP / len, steep = q => q && (q.b.shape.rise && q.b.shape.kind === 'line') ? (q.to.y - q.from.y) * UP / (CELL * q.b.shape.len) : 0, gn = steep(nx), g = gr * gn > 0 ? Math.sign(gr) * Math.min(Math.abs(gr), Math.abs(gn)) : 0;
    const flag = {}; if (i === 0) flag.start = 1; if (s.cp) flag.cp = 1; if (s.finish && i === list.length - 1) flag.finish = 1;
    if (w.mid === 'S') { const d = back(w.from.d), t = 0.24 * s.len * CELL; const r = 0.8 * t / Math.tan(Math.atan2(CELL, s.len * CELL - 2 * t) / 2); P.push({ x: a.x + DX[d] * t, z: a.z + DZ[d] * t, r: Math.min(r, 90), bank: 0.5 }, { x: c.x - DX[d] * t, z: c.z - DZ[d] * t, r: Math.min(r, 90), bank: 0.5 }); }
    else for (const m of w.mid) P.push({ ...mid(m.x, m.z), r: m.r - 0.05, bank: w.tilt ? 1.6 : 0.5 });
    if (Object.keys(flag).length || s.pad) { const m = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 }; if (!w.mid.length) { if (Object.keys(flag).length) P.push({ ...m, ...flag }); } else Object.assign(P.at(-1), flag); if (s.pad) pads.push({ ...m, u: 0, k: s.pad, half: 5 }); }
    if (w.jump && nx?.over) { P.push({ ...c, y: y1 + w.jump * 6, g: 0.1 + w.jump * 0.2, gap: 1 }); P.push({ ...edge(nx.from), y: H(nx.from.y) + 0.5, g: -0.1, gapEnd: 1 }); }
    else P.push({ ...c, y: y1, g });
  });
  const e = list.at(-1), d = e.to.d, c = edge(e.to); P.push({ x: c.x + DX[d] * 90, z: c.z + DZ[d] * 90, y: H(e.to.y), g: 0 });
  const n = {}; for (const w of list) n[w.b.shape.surf] = (n[w.b.shape.surf] || 0) + 1; const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0][0];
  const name = (map.name || 'My map').replace(/\$([0-9a-fA-F]{3}|[a-zA-Z<>])/g, '').replace(/\$\$/g, '$').replace(/[^\x20-\x7e]/g, '').trim().slice(0, 26) || 'My map';
  return { id: 'tm-' + (map.uid || name).replace(/[^\w-]/g, '').slice(0, 40), name, theme: THEME[top] || 'coast', seed: 5, blurb: 'From your Trackmania map', medals: [], points: P.map(p => ({ ...p, x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100 })), pads };
}
