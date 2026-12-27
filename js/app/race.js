// A run: start, checkpoints, finish, going back to a checkpoint, and one step of the simulation.
import { DT } from '../physics.js';
import { lostTime, through } from '../track.js';
import { camS } from './camera.js';
import { g, input, snd, store } from './core.js';
import { GR, lapDone, snap } from './ghosts.js';
import { car, def, fx, land, medalOf, path, pilot, targetMedal } from './load.js';

export const prev = { p: [0, 0, 0], q: [0, 0, 0, 1] }; export const sim = { acc: 0, ctl: { steer: 0, gas: 0, brake: 0 } }; // acc: time not simulated yet, ctl: what the player holds now
export function place(c, i, v) { const o = path.S[i]; c.s = o.s; c.reset([o.x, o.y, o.z], o.f, o.u, v); }
export function syncPrev() { prev.p = car.p.slice(); prev.q = car.q.slice(); }
export function startRun(first) { g.intro = first; place(car, path.startI); syncPrev(); g.state = 'count'; g.count = first ? 3 : 1.5; g.lastBeep = 99; g.time = 0; g.cpDone = 0; g.splits = []; g.split = null; g.splitT = 0; g.goT = 0; g.rec2 = []; g.steps = 0; g.saved = null; g.savedT = 0; g.hint = null; g.lost = 0; g.maxV = 0; fx.clear(); sim.acc = 0; camS.init = false; input.flush(); g.result = null; }
export function respawn(standing) { const s = g.saved; if (!s) { startRun(false); return; } if (standing) place(car, s.i); else { car.reset([0, 0, 0], [0, 0, -1], [0, 1, 0]); Object.assign(car, structuredClone(s.state)); car.axes(); } syncPrev(); fx.breakMarks(); g.lost = 0; g.hint = null; camS.init = false; g.lastResp = g.time; snd.ui(1); }
function saveState(i) { const { p, v, q, w, steer, drift, driftDir, driftT, slip, speed, surf, rpm, gear, s, u, load } = car; g.saved = { i, state: structuredClone({ p, v, q, w, steer, drift, driftDir, driftT, slip, speed, surf, rpm, gear, s, u, load, boost: 0, air: 0, offroad: 0, flipped: 0 }) }; }
function passGate(k) {
  const last = k >= path.cps.length; g.cpDone = k + 1; g.splits.push(g.time); const ref = g.rec?.s?.[k]; g.split = { t: g.time, d: ref != null ? g.time - ref : null, n: last ? 'Finish' : `Checkpoint ${k + 1} of ${path.cps.length}` }; g.splitT = 2.6;
  if (!last) { saveState(path.cps[k]); snd.checkpoint(ref == null || g.time <= ref); input.tap('checkpoint'); return; }
  const t = g.time, m = medalOf(t), pb = g.best == null || t < g.best; g.result = { s: g.splits.slice(), old: g.rec?.s, t, m, pb, d: g.best != null ? t - g.best : null, v: g.maxV }; lapDone(t); if (pb) { g.rec = { t, s: g.splits, d: g.rec2 }; g.best = t; store.set('best2.' + def.id, g.rec); } g.target = targetMedal(); g.state = 'finish'; g.finT = 0; g.menuSel = 0; g.gs = null; snd.finish(3 - m); fx.confetti(path.S[path.finishI + 4], path.S[path.finishI].w / 2 + 1); input.tap('finish'); input.settle();
}
export function step() {
  const racing = g.state === 'race'; let c = sim.ctl; if (g.state === 'title') c = pilot.drive(car); else if (g.state === 'finish') c = { steer: sim.ctl.steer * .5, gas: 0, brake: .75 };
  if (racing && g.steps % GR === 0) snap(g.rec2, car); const s0 = car.s; car.step(c, path.pads); if (g.state === 'finish') { car.v[0] *= 1 - 1.3 * DT; car.v[2] *= 1 - 1.3 * DT; } if (racing) { g.steps++; g.time = g.steps * DT; g.maxV = Math.max(g.maxV, car.speed); }
  // gates count only when driven through in order, on or above the road
  if (racing) { const k = g.cpDone; if (through(path, k < path.cps.length ? path.cps[k] : path.finishI, car.p)) passGate(k); }
  if (g.state === 'title' && (car.s >= path.finishI * 2 - 10 || car.offroad > 1 || car.p[1] < -2)) { place(car, path.startI + 9); syncPrev(); fx.clear(); }
  if (car.impact > .08) { snd.hit(car.impact); if (racing && car.impact > .14) input.tap('hit', car.impact); fx.burst([car.p[0], car.p[1] - .1, car.p[2]], car.v, 16 * car.impact); if (car.impact > .12) camS.calm = 1; car.impact = 0; }
  if (car.landed > .1) { snd.land(car.landed); if (racing && car.landed > .2) input.tap('land', car.landed); fx.land(car.p, car.surf, car.landed); car.landed = 0; }
  if (car.padT) { car.padT = 0; snd.boost(car.boostK); input.tap('boost'); } void s0;
}
export function watchLost(dt) { // off the road, upside down or in the sea
  const limit = lostTime(path, car, land), off = limit > 0;
  const next = path.cps[g.cpDone] ?? path.finishI, missed = g.state === 'race' && car.grounded && car.s > next * 2 + 30;
  g.lost = off ? g.lost + dt : 0; g.hint = missed && !off ? 'You missed a checkpoint. ' + (input.session ? 'Press A' : 'Press R') + ' to go back' : off ? (input.session ? 'Press A to go back to the checkpoint' : 'Press R to go back to the checkpoint') : g.time < 7 && !g.best && g.state === 'race' ? [1, 2, 3].includes(car.surf) ? 'Loose ground slides by itself, just steer' : (input.session ? 'Drift above 190 km/h: steer first, then hold the left trigger' : 'Drift above 190 km/h: steer first, then hold down') : null; if (off && g.lost > limit) respawn(true);
}
