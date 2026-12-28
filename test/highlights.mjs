// Which moments are found in the computer driver's lap of every track, and whether they make sense: node test/highlights.mjs [track ids]
import assert from 'assert/strict'; import { Autopilot } from '../js/autopilot.js'; import { pack, unpack } from '../js/lap.js'; import { Car } from '../js/physics.js'; import { Replay, moments, reel } from '../js/replay.js'; import { Collider, buildPath, buildRoad } from '../js/track.js'; import { TRACKS, loadTrack } from '../js/tracks/index.js';
const ids = process.argv.slice(2), sea = () => -50;
function drive(path, col, skill, slow = () => false) { // -> the lap, and the real car every 1/20 s to compare with
  const c = new Car(col, sea), a = new Autopilot(path, skill), o = path.S[path.startI], d = [], real = []; c.s = o.s; c.reset([o.x, o.y, o.z], o.f, o.u); let n = 0;
  while (c.s < path.finishI * 2 && n < 24000) { if (n % 10 === 0) { d.push(...c.p.map(v => Math.round(v * 100) / 100), ...c.q.map(v => Math.round(v * 1e4) / 1e4)); real.push([c.speed, c.slip, !!c.grounded, c.p.slice()]); } const q = a.drive(c); c.step(slow(n / 200) ? { ...q, gas: 0 } : q, path.pads); n++; } return { t: n / 200, s: [], d, real };
}
for (const id of ids.length ? ids : TRACKS) {
  const path = buildPath(await loadTrack(id)), col = new Collider(path, buildRoad(path)), lap = drive(path, col, .9), two = drive(path, col, .9, t => t > 9 && t < 11), late = drive(path, col, .9, t => t > 3 && t < 4), t0 = performance.now(), rep = new Replay({ t: lap.t, d: unpack(pack(lap.d)) }, path, col, sea), L = moments(rep), film = reel(L), ms = performance.now() - t0;
  if (process.env.ALL) console.log(L.map(m => [m.kind, m.score.toFixed(0), m.from.toFixed(1), m.to.toFixed(1), m.value].join(" ")).join("\n"));
  console.log(`${id}: ${lap.t.toFixed(1)} s, found in ${ms.toFixed(0)} ms`); for (const m of film) console.log(`  ${m.from.toFixed(1).padStart(5)} to ${m.to.toFixed(1).padStart(5)}  ${m.label}  ${m.value}  ${m.sub}`);
  assert(film.length >= (lap.t < 20 ? 2 : 3), 'too few moments') /* a lap under 20 s has no room for more */; assert(film.every((m, i) => m.to > m.from + 3 && m.to <= rep.end + 1e-6 && (!i || m.from > film[i - 1].from)), 'moments out of order');
  let ds = 0, wrong = 0; lap.real.forEach(([sp, sl, gr], i) => { if (i < 3 || i > lap.real.length - 3) return; const c = rep.at(i / 20); ds = Math.max(ds, Math.abs(c.speed - sp)); if (!!c.grounded !== gr) wrong++; }); assert(ds < 12, `speed is ${ds} off`); assert(wrong < lap.real.length * .06, `${wrong} samples wrongly in the air or on the ground`);
  { const a = [], b = []; let jerk = 0; for (let t = 1; t < rep.end - 1; t += 1 / 60) { rep.pos(t, a); if (b.length) jerk = Math.max(jerk, Math.abs(Math.hypot(...a.map((v, k) => v - b[k])) * 60 - rep.value(rep.sp, t))); b.splice(0, 3, ...a); } assert(jerk < 14, `uneven movement, ${jerk} m/s`); }
  const Rl = new Replay(late, path, col, sea), R2 = new Replay(two, path, col, sea), pass = moments(R2, { rep: Rl, name: "Asha" }).filter(m => m.kind === 'pass'), won = moments(Rl, { rep: R2, name: 'Ben' }).filter(m => m.kind === 'pass'); console.log('  against a slower lap:', [...pass, ...won].map(m => `${m.label} at ${m.at.toFixed(1)}`).join(', ') || 'nobody passes');
  const put = [...lap.d.slice(0, 7 * 200), ...lap.d.slice(7 * 100)], R3 = new Replay({ t: put.length / 140, d: put }, path, col, sea); assert.equal(R3.cut.reduce((a, b) => a + b, 0), 1, 'going back to a checkpoint'); assert(moments(R3).every(m => m.to <= 199.5 / 20 || m.from >= 199.5 / 20), 'a moment runs through a restart from a checkpoint');
}
console.log('all good');
