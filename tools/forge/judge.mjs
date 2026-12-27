// Races a track without a browser and says how good it is. Every number in `score` is a rule of taste; tools/forge/README.md tells where each one came from.
import { buildPath, buildRoad, Collider, through } from '../../js/track.js'; import { Car, DT } from '../../js/physics.js'; import { Autopilot } from '../../js/autopilot.js';
// the same road pieces in the same order, sorted into smaller squares: same results, several times faster
export function quick(col) {
  const all = new Set(); for (const l of col.grid.values()) for (const t of l) all.add(t); const Q = 1.5, P = 1.5; col.cell = Q; col.grid = new Map();
  for (const t of all) { const X = [0, t.e1[0], t.e2[0]], Z = [0, t.e1[2], t.e2[2]], r = (a, V, f, e) => Math.floor((a + f(...V) + e) / Q); for (let x = r(t.a[0], X, Math.min, -P); x <= r(t.a[0], X, Math.max, P); x++) for (let z = r(t.a[2], Z, Math.min, -P); z <= r(t.a[2], Z, Math.max, P); z++) { const k = x * 4096 + z, l = col.grid.get(k); if (l) l.push(t); else col.grid.set(k, [t]); } }
  return col;
}
// places where two pieces of road are too close: beside each other, or crossing without enough height for a car in between
export function clashes(path) {
  const { S, N } = path; let n = 0, over = 0, lastOver = -99; for (let i = 0; i < N; i += 4) for (let j = i + 45; j < N; j += 4) { if (S[i].loop && S[j].loop) continue; const reach = o => o.w / 2 + (o.lip ? 13 : 0), dx = S[i].x - S[j].x, dz = S[i].z - S[j].z, d = Math.sqrt(dx * dx + dz * dz) - reach(S[i]) - reach(S[j]), dy = Math.abs(S[i].y - S[j].y), up = 11 + (S[i].lip || S[j].lip ? 9 : 0); if (d < 13 && dy < up) n++; else if (d < -10 && dy >= up && i - lastOver > 20) { over++; lastOver = i; } }
  return { n, over };
}
export function drive(path, col, { skill = .85, lag = 0, noise = 0, seed = 1, from = path.startI, to = path.finishI, most = 100, limit = 1e9, ap = null } = {}) {
  let r = seed * 7919; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, S = path.S, car = new Car(col, () => -50), o = S[from]; ap ||= new Autopilot(path, skill, lag ? 6.5 : 3.6); car.s = o.s; car.reset([o.x, o.y, o.z], o.f, o.u);
  const gates = [...path.cps, path.finishI].filter(i => i > from && i <= to), q = [], log = []; let g = 0, t = 0, n = 0, nn = 0, cur = { steer: 0, gas: 1, brake: 0 };
  const T = { ok: false, t: 0, log, gas: 0, brake: 0, drift: 0, air: 0, wall: 0, why: '' };
  if (car.p.some(Number.isNaN)) { T.far = 0; T.why = 'broken'; return T; }
  for (; t < most; t += DT, n++) {
    if (!(car.s >= 0)) { T.why = 'broken'; T.far = 0; return T; } const a = ap.drive(car); if (lag) { q.push({ ...a }); if (n % 40 === 0) nn = (rnd() * 2 - 1) * noise; if (q.length > lag / DT) cur = q.shift(); car.step({ ...cur, steer: Math.max(-1, Math.min(1, cur.steer * .9 + nn)) }, path.pads); } else car.step(a, path.pads);
    const c = S[Math.min(path.N - 1, Math.round(car.s / 2))], onWall = !!c.lip && car.grounded && car.n[1] < .8; T.gas += a.gas ? DT : 0; T.brake += a.brake ? DT : 0; T.drift += car.drift ? DT : 0; T.air += car.grounded ? 0 : DT; T.wall += onWall ? DT : 0;
    if (n % 20 === 0) log.push({ s: car.s, v: car.speed, st: Math.abs(car.steer), air: !car.grounded, wall: onWall, drift: car.drift, fx: car.fx, boost: car.boost > 0, y: car.p[1], u: car.u, w: c.w });
    if (gates[g] !== undefined && through(path, gates[g], car.p)) { if (++g === gates.length) { T.ok = true; break; } }
    if (car.p[1] < c.y - (c.gap ? 16 : 9) && !c.loop || car.p[1] < -20 || car.flipped > 1 || car.s > gates[g] * 2 + 30 || (car.offroad > .3)) { T.why = `off at ${car.s | 0}`; break; }
    if (n > 1200 && car.speed < 3) { T.why = `stuck at ${car.s | 0}`; break; }
  }
  T.t = t; T.far = car.s; return T;
}
const bell = (x, a, b, soft) => x < a ? Math.max(0, 1 - (a - x) / soft) : x > b ? Math.max(0, 1 - (x - b) / soft) : 1;
export function judge(def, marks = [], { easy = 0, time = [34, 52], deep = true } = {}) {
  const warn = console.warn; let tight = 0; console.warn = () => { tight++; }; let path; try { path = buildPath(def); } finally { console.warn = warn; } const parts = {}, bad = clashes(path); const X = path.S.map(o => o.x), Z = path.S.map(o => o.z), span = Math.max(Math.max(...X) - Math.min(...X), Math.max(...Z) - Math.min(...Z));
  if (tight || bad.n || span > 880) return { score: -100 - tight * 5 - Math.min(200, bad.n) * .4 - Math.max(0, span - 880) * .1, why: `tight ${tight}, clashes ${bad.n}, span ${span | 0}` };
  const col = quick(new Collider(path, buildRoad(path))), main = drive(path, col, { skill: .9 }); if (!main.ok) return { score: -60 + 50 * main.far / (path.finishI * 2), why: main.why, path };
  // can others finish it? steady slow, fast, and two with human reactions
  const rest = (easy ? [1, 2, 3, 4, 5, 6].map(seed => ({ skill: seed % 2 ? .6 : .75, lag: seed < 3 ? .15 : .2, noise: seed < 5 ? .12 : .18, seed })) : [{ skill: .72 }, { skill: 1 }, { skill: .75, lag: .1, noise: .06 }, { skill: .75, lag: .1, noise: .06, seed: 2 }, { skill: .85, lag: .14, noise: .1, seed: 3 }]).map(o => drive(path, col, o)); const fair = rest.reduce((a, r) => a + (r.ok ? 1 : .6 * r.far / (path.finishI * 2)), 0) / rest.length;
  // from a standstill at every checkpoint
  let stuck = 0; if (deep) { const G = [path.startI, ...path.cps, path.finishI]; for (let i = 1; i < G.length - 1; i++) for (const o of [{ skill: .72 }, { skill: .6, lag: .08, noise: .06 }]) if (!drive(path, col, { ...o, from: G[i], to: G[i + 1], most: 40 }).ok) stuck++; }
  const L = main.log, T = main.t, busy = l => l.air || l.wall || l.drift || l.fx || l.boost || l.st > .35; let dull = 0, run = 0, dulls = 0; for (const l of L) { if (busy(l)) { if (run > 15) dulls += run - 15; run = 0; } else dull = Math.max(dull, ++run); } // tenths of a second with nothing going on
  const kinds = new Set(marks.map(m => m.kind).filter(k => k !== 'straight')), surfs = new Set(path.S.map(o => o.surf)), tricks = ['float', 'spring', 'roll', 'cruise'].filter(k => kinds.has(k)).length, V = L.map(l => l.v), mean = V.reduce((a, b) => a + b, 0) / V.length, waves = Math.sqrt(V.reduce((a, b) => a + (b - mean) ** 2, 0) / V.length), hill = Math.max(...path.S.map(o => o.y)) - Math.min(...path.S.map(o => o.y));
  let same = 0; for (let i = 1; i < marks.length; i++) if (marks[i].kind === marks[i - 1].kind) same++; const plain = marks.filter(m => m.kind === 'straight').length, turning = path.S.reduce((a, o) => a + (o.loop ? 0 : Math.abs(o.k) * 2), 0) * 57.3, usual = marks.slice(1).filter((m, i) => m.kind !== 'straight' && marks.slice(0, i + 1).some(q => q.kind === m.kind)).length;
  parts.fair = (easy ? 70 : 45) * fair; parts.restart = -5 * stuck; parts.length = 18 * bell(T, ...time, 12); parts.gas = 10 * bell(main.gas / T, .93, 1, .2) - 8 * main.brake / T * 5; parts.air = 7 * bell(main.air, 2.5, 8, 2.5); parts.wall = 6 * bell(main.wall, 2, 9, 2); parts.drift = 8 * bell(main.drift, 3, 11, 3); parts.dull = -.5 * dulls - (dull > 25 ? 3 : 0);
  parts.kinds = 2.2 * Math.min(6, kinds.size) + 3 * Math.min(3, tricks) - 2 * same - 1.5 * Math.max(0, plain - 1) - usual; parts.surfs = 1.5 * Math.min(3, surfs.size); parts.speed = 6 * bell(mean * 3.6, 230, 320, 80) + 3 * bell(waves * 3.6, 45, 110, 40); parts.turn = 10 * bell(turning, easy ? 360 : 900, easy ? 1100 : 1900, easy ? 250 : 600); parts.cross = 2.5 * Math.min(3, bad.over); parts.hill = 3 * bell(hill, 16, 60, 16);
  return { score: Object.values(parts).reduce((a, b) => a + b, 0), parts, t: T, gas: main.gas / T, brake: main.brake, air: main.air, wall: main.wall, drift: main.drift, dull: dull / 10, turning, mean: mean * 3.6, stuck, fair, kinds: [...kinds], over: bad.over, others: rest.map(r => r.ok ? r.t.toFixed(1) : r.why), path };
}
