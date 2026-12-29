// Writes js/boards.js: one score board for each built-in track, with the gates a lap has to pass.
// The board's id changes when the road of the track or the handling changes, so times are only compared when they were driven under the same conditions. The look of a track, its name and its medals don't matter.
// node tools/boards.mjs          write it. Do this after changing a track's road or the handling on purpose: those tracks start a new board, and the old times stay as history
// node tools/boards.mjs --check  fail when it is out of date
import fs from 'fs'; import { TRACKS } from '../js/tracks/index.js'; import { buildPath, buildRoad, Collider, gateTop } from '../js/track.js'; import { Car, DT } from '../js/physics.js';
const FILE = new URL('../js/boards.js', import.meta.url), round = (x, n = 2) => { const v = Math.round(x * 10 ** n) / 10 ** n; return v === 0 ? 0 : v; };
const hash = s => { let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 16777619); b = Math.imul(b, 33) ^ s.charCodeAt(i); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };

// The handling: fixed inputs on a made-up road with every surface, tall walls, a jump and turbo pads
const PROVING = { points: [{ x: 0, z: 0, y: 40 }, { x: 0, z: -40, y: 40, start: 1 }, { x: 0, z: -300, y: 36, r: 70 }, { x: 300, z: -300, y: 30, r: 60, on: { lipL: 9, lipR: 9 } },
  ...['dirt', 'ice', 'grass', 'neon', 'wood', 'tarmac'].map((surf, i) => ({ x: 300 + (i % 2 ? 0 : 140), z: -100 + i * 150, y: 27 - i * 2, r: 55, on: { surf, lipL: 0, lipR: 0 } })), { x: 300, z: 860, y: 16 }, { x: 300, z: 900, y: 18, gap: 1 }, { x: 300, z: 930, y: 14, gapEnd: 1 }, { x: 300, z: 1300, y: 12, finish: 1 }, { x: 300, z: 1340, y: 12 }],
  pads: [{ x: 0, z: -120, u: 0, k: 1 }, { x: 300, z: 1000, u: 0, k: 2 }] };
function handling() {
  const path = buildPath(PROVING), col = new Collider(path, buildRoad(path)), log = [];
  for (let i = path.startI; i < path.N - 20; i += 25) for (const v of [15, 45, 80]) { // from many places, so a fall in one run doesn't hide the rest
    const o = path.S[i], car = new Car(col, () => -50); car.s = o.s; car.reset([o.x, o.y, o.z], o.f, o.u, o.f.map(q => q * v));
    for (let n = 0; n < 500; n++) { const t = n * DT; car.step({ steer: Math.sin(t * 2.2 + i) * (n % 300 < 200 ? 1 : .4), gas: n % 400 < 330 ? 1 : 0, brake: n % 250 > 205 ? 1 : 0 }, path.pads); }
    log.push(...car.p.map(q => round(q)), round(car.speed));
  }
  return hash(log.join());
}
// Changes that leave a clean lap exactly as it was keep the boards: new handling -> the handling the boards were started with. Check first that the computer driver's laps in test/golden.mjs are unchanged.
const SAME = { xhzjad1dbdhhr: '1thboz4crwpsw' }; // version 72: wheels over the edge of the road, and crashes
const now = handling(), H = SAME[now] || now, out = {}; if (SAME[now]) console.log(`handling ${now} shares the boards of ${H}`);
for (const id of TRACKS) {
  const path = buildPath((await import(`../js/tracks/${id}.js`)).default), { S } = path, road = buildRoad(path); void road;
  const shape = [path.startI, path.finishI, path.cps, path.pads.map(p => [p.i, p.u, p.k, p.half]), S.map(o => [o.x, o.y, o.z, ...o.u, o.w, o.bump].map(v => round(v)).concat(o.surf, +o.gap, o.lip ? [-1, 1].map(s => o.lip[s] ? round(o.lip[s].len) : 0) : 0)), ...(path.guards?.length || path.ramps?.length ? [path.guards.map(g => [g.i0, g.L.concat(g.R).map(e => round(e[1]))]), path.ramps.map(q => [q.i0, q.i1, q.a, q.b, q.h])] : []), ...(S.some(o => o.rail) ? [S.map(o => +!!o.rail).join('')] : [])];
  const gates = [path.startI, ...path.cps, path.finishI].map(i => { const o = S[i], l = Math.max(0, ...[-1, 1].map(s => o.lip?.[s]?.R || 0)); return { p: [o.x, o.y, o.z].map(v => round(v)), f: o.f.map(v => round(v, 4)), r: o.r.map(v => round(v, 4)), half: round(o.w / 2 + 2 + l), top: round(Math.max(gateTop(path, i), 12 + l)) }; });
  out[id] = { board: `${id}-${hash(H + JSON.stringify(shape))}`, gates };
}
const text = '// Made by tools/boards.mjs, do not edit. The score server reads this file too: everything from the first to the last curly bracket is JSON.\nexport const BOARDS = ' + JSON.stringify(out).replace(/("[\w-]+":\{"board")/g, '\n$1') + ';\n';
const was = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : '', old = was ? JSON.parse(was.slice(was.indexOf('{'), was.lastIndexOf('}') + 1)) : {}, changed = TRACKS.filter(t => old[t]?.board !== out[t].board);
if (process.argv.includes('--check')) { console.log(text === was ? `score boards are up to date: ${TRACKS.length} tracks` : `score boards are out of date (${changed.join(', ') || 'gates'}): the road or the handling changed. If that was on purpose, run node tools/boards.mjs`); process.exit(text === was ? 0 : 1); }
fs.writeFileSync(FILE, text); console.log(changed.length ? 'new boards: ' + changed.join(', ') : 'no board changed');
