// Highlights: recorded laps shown again in the game itself through the cameras in tv.js. `film.now` is the clip on screen.
// `watch` shows the best of one lap from first to last. Behind the results the clips of the lap just driven follow each other without an end.
import { LIVERIES, repaint } from '../carmodel.js';
import * as net from '../net.js';
import * as report from '../report.js';
import { Replay, moments, reel } from '../replay.js';
import { aim, cameras } from './tv.js';
import { cfg, clamp, g, input, snd } from './core.js';
import { showBeside } from './ghosts.js';
import { col, fx, land, path } from './load.js';

export const film = { now: null, show: null, shift: 0, wipe: 0 }; // show: the highlights being watched. wipe: 0 none, up to 1 closing over the picture, up to 2 opening again
const WIPE = .32, SLOW = .4; let turn = 0, ready = new Map(), place = null, friends = [], asked = '', stale = true; net.onChange(() => { stale = true; });

// a lap made ready for showing: { rep, name, me, pace, livery, lap }
function prepare(lap, who) { let x = ready.get(lap.d); if (!x) { ready.set(lap.d, x = { rep: new Replay(lap, path, col, land.h), lap }); if (ready.size > 8) ready.delete(ready.keys().next().value); } return Object.assign(x, who); }
const mine = lap => prepare(lap, { name: net.state.my.name || 'You', me: true, livery: cfg.livery });
function theirs(l) { const L = Object.keys(LIVERIES).filter(x => x !== cfg.livery); let h = 0; for (const c of l.player || l.name) h = (h * 31 + c.charCodeAt(0)) >>> 0; return prepare(l, { name: l.name, me: false, livery: L[h % L.length] }); }
// the friend to show next to your own best lap: the closest one ahead, or the fastest
export const friend = () => { askFriends(); const L = friends.filter(l => g.best != null && l.t < g.best).sort((a, b) => b.t - a.t); return L[0] || friends[0] || null; };
const usable = l => l?.d?.length > 700;
function askFriends() {
  if (!stale) return; stale = false; const id = g.def.id, T = net.online ? net.times(id).filter(r => !r.me && r.run).slice(0, 3) : [], key = id + T.map(r => r.run); if (key === asked) return; asked = key; friends = []; for (const r of T) net.lapOf(r).then(l => { if (asked === key && usable(l)) friends.push(l); });
}
const clipOf = (x, m, i) => ({ ...m, x, t: m.from, shots: cameras(x.rep, m, i), slow: m.kind === 'jump' || m.kind === 'drift' || m.kind === 'pass' ? [m.at - .35, m.at + .45] : null });
let seen = [];
function nextBack() { // a clip of the lap just driven, not one of the last few
  const lap = { t: g.result?.t, d: g.rec2 }; if (!g.result || !usable(lap)) return null; const x = mine(lap), key = m => m.kind + m.from.toFixed(1), all = (x.list ??= moments(x.rep)).filter(m => m.kind !== 'finish').slice(0, 8);
  if (!all.length) return null; let free = all.filter(m => !seen.includes(key(m))); if (!free.length) { seen = seen.slice(-1); free = all.filter(m => !seen.includes(key(m))); } if (!free.length) free = all; const m = free[turn * 7 % Math.min(3, free.length)]; seen.push(key(m)); return clipOf(x, m, turn++);
}
function cut(c) { film.now = c; fx.clear(); if (c) film.now.age = 0; }

// Watch the best of one lap. lap: { t, d, name?, player? } on the track that is loaded, beside: another lap to show as a ghost. done is called at the end
export function watch(lap, beside, done) {
  if (!usable(lap)) return false; const other = usable(beside) ? beside : null, x = lap.player && lap.player !== net.state.my.id ? theirs(lap) : lap === g.pace ? prepare(lap, { name: 'Pace car', pace: true, me: false, livery: cfg.livery }) : mine(lap), y = other && (other.player ? theirs(other) : mine(other));
  const list = reel(moments(x.rep, y && { rep: y.rep, name: y.name })); if (!list.length) return false; film.show = { x, list, i: 0, end: 0, done, beside: other && { ...other, name: y.name }, by: other ? lap.t - other.t : null }; cut(clipOf(x, list[0], turn++)); input.flush(); report.log('highlights', list.length, 'clips'); return true;
}
export function stop() { const s = film.show; film.show = null; film.wipe = 0; cut(null); repaint(cfg.livery); showBeside(null); input.settle(); s?.done?.(); }
export const forget = () => { film.now = film.show = null; film.wipe = 0; ready.clear(); friends = []; asked = ''; stale = true; seen = []; };

// Once per picture. Returns the recorded car to draw, or null when there is no film now
export function run(dt) {
  if (place !== path) { place = path; const s = film.show; forget(); s?.done?.(); }
  const on = film.show || (g.state === 'finish' && g.finT > 5); if (!on) { if (film.now) { cut(null); film.wipe = 0; repaint(cfg.livery); } return null; }
  if (film.show?.end) { film.show.end += dt; if (film.show.end > 4.5) { stop(); return null; } } if (!film.now) { cut(nextBack()); if (!film.now) return null; film.now.age = WIPE; }
  let c = film.now; const rate = c.slow ? 1 - (1 - SLOW) * clamp(Math.min(c.t - c.slow[0], c.slow[1] - c.t) / .15, 0, 1) : 1, step = film.show?.end ? 0 : dt * rate; c.t += step; c.age += dt; c.rate = rate;
  const left = (c.to - c.t) / rate; film.wipe = film.show?.end ? 0 : left < WIPE ? 1 - Math.max(0, left) / WIPE : c.age < WIPE ? 1 + c.age / WIPE : 0;
  if (c.t >= c.to) { const s = film.show; if (!s) cut(nextBack() || c); else if (++s.i < s.list.length) cut(clipOf(s.x, s.list[s.i], turn++)); else { s.end = .001; c.t = c.to; } c = film.now; film.wipe = film.show?.end ? 0 : 1; }
  repaint(c.x.livery); showBeside(film.show?.beside, c.t); const car = c.x.rep.at(Math.min(c.t, c.x.rep.end), step); c.car = car; if (film.show && car.boostK && !c.boosted) snd.boost(car.boostK); c.boosted = car.boostK; c.step = step; return car;
}
export const shoot = () => { const c = film.now, s = aim(c.shots, c.t, film.show ? 0 : film.shift); if (c.shot !== s) { c.shot = s; } };
