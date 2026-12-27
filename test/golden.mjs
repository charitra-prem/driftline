// Locks the car's handling. Drives fixed inputs and the computer driver on every built-in track and compares where the car ends up with
// test/golden.json. It fails when handling or the shape of a track changes, on purpose or not.
// It also fails when js/boards.js is out of date, because then old and new times would share a score board: see tools/boards.mjs.
// node test/golden.mjs          compare
// node test/golden.mjs --write  store new numbers: only after Charitra has agreed to a handling change, or for a new or edited track
import { spawnSync } from 'child_process'; import fs from 'fs'; import { TRACKS } from '../js/tracks/index.js';
import { buildPath, buildRoad, Collider } from '../js/track.js'; import { Car, DT } from '../js/physics.js'; import { Autopilot } from '../js/autopilot.js';
const FILE = new URL('golden.json', import.meta.url), STEPS = 60 / DT;
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(16).padStart(8, '0'); };
// gas, long bends, brake taps while turning, coasting and hard braking: every part of the handling model
const script = t => ({ steer: Math.sin(t * .9) * (t % 7 < 4 ? 1 : .4), gas: t % 9 < 7 ? 1 : 0, brake: t % 5 > 4.2 || t % 13 > 12 ? 1 : 0 });
const got = {};
for (const id of TRACKS) {
  const path = buildPath((await import(`../js/tracks/${id}.js`)).default), col = new Collider(path, buildRoad(path));
  for (const kind of ['driver', 'script']) {
    const car = new Car(col, () => -50), ap = new Autopilot(path, .9), log = []; let n = 0, end = null; const put = i => { const o = path.S[i]; car.s = o.s; car.reset([o.x, o.y, o.z], o.f, o.u, kind === 'script' ? o.f.map(v => v * 55) : undefined); }; put(path.startI); let gate = 0; const G = [path.startI, ...path.cps];
    for (; n < STEPS; n++) {
      car.step(kind === 'driver' ? ap.drive(car) : script(n * DT), path.pads);
      if (n % 50 === 0) log.push(car.p.map(v => v.toFixed(3)).join(), car.speed.toFixed(3));
      if (car.s >= path.finishI * 2) { end = n * DT; break; }
      if (car.offroad > 1 || car.p[1] < -20) put(G[gate++ % G.length]);
    }
    got[`${id} ${kind}`] = { hash: hash(log.join(';')), end: end && +end.toFixed(3), last: log.at(-2) + ' ' + log.at(-1) };
  }
}
if (process.argv.includes('--write')) { fs.writeFileSync(FILE, JSON.stringify(got, null, 1) + '\n'); console.log('stored', Object.keys(got).length, 'runs'); process.exit(0); }
const want = JSON.parse(fs.readFileSync(FILE)); let bad = 0;
for (const k of new Set([...Object.keys(want), ...Object.keys(got)])) if (want[k]?.hash !== got[k]?.hash) { bad++; console.log('CHANGED', k, '\n  was', JSON.stringify(want[k]), '\n  now', JSON.stringify(got[k])); }
console.log(bad ? `${bad} runs changed: the handling or a track is not what it was` : `handling unchanged: ${Object.keys(want).length} runs match`); const boards = spawnSync(process.execPath, [new URL('../tools/boards.mjs', import.meta.url).pathname, '--check'], { stdio: 'inherit' }).status; process.exit(bad || boards ? 1 : 0);
