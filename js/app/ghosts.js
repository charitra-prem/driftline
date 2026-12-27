// Recorded laps: position and rotation 20 times a second, the pace car that is driven in the background, and showing recordings as ghosts: your own best run or the pace car, and a friend's lap.
import { Autopilot } from '../autopilot.js';
import { buildCar, ghostMaterial, tintGhost } from '../carmodel.js';
import { THREE } from '../gfx.js';
import * as net from '../net.js';
import { PAINTS } from '../paints.js';
import { LITE } from '../quality.js';
import { Car, DT, WHEELS } from '../physics.js';
import * as report from '../report.js';
import { carV, ghostV } from './carview.js';
import { cam, cfg, clamp, g } from './core.js';
import { col, frac, land, path, scene } from './load.js';
import { place } from './race.js';

let paceSim = null; export const stopPace = () => { paceSim = null; }, pacing = () => !!paceSim, GR = 10; // physics steps per sample
export function startPace() { const c = new Car(col, (x, z) => land.h(x, z)); place(c, path.startI); paceSim = { c, p: new Autopilot(path, .72), d: [], n: 0 }; }
export function stepPace(ms) { const s = paceSim, t0 = performance.now(); if (!s) return; while (performance.now() - t0 < ms) { for (let k = 0; k < GR; k++) { if (s.n % GR === 0) snap(s.d, s.c); s.c.step(s.p.drive(s.c), path.pads); s.n++; } if (s.c.s >= path.finishI * 2 || s.n > 200 * 200) { if (s.n < 200 * 200) g.pace = { t: s.n * DT, d: s.d }; paceSim = null; return; } } }
export const snap = (d, c) => { for (let i = 0; i < 3; i++) d.push(Math.round(c.p[i] * 100) / 100); for (let i = 0; i < 4; i++) d.push(Math.round(c.q[i] * 1e4) / 1e4); };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3();
// How far along the track a recording is, 0 to 1, for every fifth sample. It never goes back, so `reached` can look a time up in it
const ways = new WeakMap();
function wayOf(d) {
  let s = ways.get(d); if (s) return s; s = []; let last = path.startI, far = 0;
  for (let q = 0, n = d.length / 7; q < n; q += 5) { let bd = 1e9, bi = last; for (let e = Math.max(0, last - 5); e < Math.min(path.N, last + 45); e++) { const o = path.S[e], D = (o.x - d[q * 7]) ** 2 + (o.y - d[q * 7 + 1]) ** 2 + (o.z - d[q * 7 + 2]) ** 2; if (D < bd) { bd = D; bi = e; } } last = bi; s.push(far = Math.max(far, frac(bi * 2))); }
  ways.set(d, s); return s;
}
const STEP = 5 * GR * DT; // seconds between two entries of wayOf
const wayAt = (d, t) => { const s = wayOf(d), f = clamp(t / STEP, 0, s.length - 1), i = Math.min(s.length - 1, f | 0); return s[i] + ((s[i + 1] ?? s[i]) - s[i]) * (f - i); };
// when this lap was as far along the track as p
function reached(L, p) { const s = wayOf(L.d); let a = 0, b = s.length - 1; if (p >= s[b]) return L.t; while (a < b) { const m = (a + b) >> 1; if (s[m] < p) a = m + 1; else b = m; } return a ? (a - 1 + (p - s[a - 1]) / (s[a] - s[a - 1])) * STEP : 0; }

// one recording on one ghost car at time t. Returns how far along the track it is, 0 to 1. thin: how much is left of a ghost that is on top of your own car
function pose(V, G, t, thin = .12) {
  const f = Math.max(0, t) / (GR * DT), d = G.d, n = d.length / 7, i = Math.min(n - 2, f | 0), k = clamp(f - i, 0, 1), a = i * 7, b = a + 7; if (i < 0) return null;
  V.root.visible = true; va.fromArray(d, a).lerp(vb.fromArray(d, b), k); qa.fromArray(d, a + 3); qb.fromArray(d, b + 3); V.root.position.copy(va); V.root.quaternion.copy(qa.slerp(qb, k)); V.far = va.distanceTo(carV.root.position); V.mat.uniforms.uFade.value = clamp((V.far - 2) / 8, thin, 1);
  return wayAt(d, t);
}
export function showGhost(t) { const G = cfg.ghost === 0 ? null : cfg.ghost === 1 && g.rec?.d ? g.rec : cfg.ghost === 1 && field.length ? null : g.pace; g.ghostProg = G ? pose(ghostV, G, t) : null; if (!G) ghostV.root.visible = false; if (net.online) showField(t); }

// The field: friends' recorded laps, each a ghost in the colour of its driver with the name above it, and where everyone stands.
// field: [{ player, name, car, run, lap }], lap once it has arrived. g.rival is the lap of the one to beat: the next friend up on this track's board, or the one picked with `race`. g.standing are the lines for hud.js.
const MOST = 11, DRAWN = LITE ? 5 : 8; // friends raced at once, and how many of them are drawn: those closest to you
let field = [], asked = '', round = 0, pick = null, stale = true, looked = -9; net.onChange(() => { stale = true; });
export function race(track, line) { pick = line ? { track, line } : null; stale = true; } // line: a row of net.times(track). Without one: the next friend up again
export const recall = () => { stale = true; asked = ''; };
function choose() { // who to race. Looked up while the countdown runs, so that the field never changes during a lap; only laps that are still on their way come in later
  const track = g.def.id, T = net.times(track), L = T.filter(r => !r.me && r.run), up = pick?.track === track ? L.find(r => r.player === pick.line.player) || pick.line : net.nextUp(track); stale = false;
  let list = cfg.crowd === 'off' ? [] : cfg.crowd === 'one' ? [up] : L; if (list.length > MOST) { const me = T.findIndex(r => r.me), at = clamp((me < 0 ? L.length : me) - 6, 0, L.length - MOST); list = L.slice(at, at + MOST); if (up && !list.some(r => r.player === up.player)) list[0] = up; }
  list = list.filter(Boolean); const key = [track, up?.run, ...list.map(r => r.run)].join(); if (key === asked) { for (const f of field) f.car = net.carOf(f.player); return; } asked = key; g.rival = null; const old = field, now = ++round;
  field = list.map(r => ({ player: r.player, name: r.name, car: net.carOf(r.player), run: r.run, t: r.ms / 1000, lap: old.find(o => o.run === r.run)?.lap || null }));
  for (const [i, f] of field.entries()) { const got = l => { if (round !== now) return; f.lap = l; if (f.run === up?.run) g.rival = l; if (!l) asked = key + '!'; /* the next look asks again */ }; if (f.lap) got(f.lap); else net.lapOf(list[i]).then(got); }
}
const pool = [], tagW = 4.8;
function view(i) { // the i-th ghost car and its name
  if (!pool[i]) {
    const V = pool[i] = buildCar('ghost'); V.mat = ghostMaterial(); V.root.traverse(o => { if (o.isMesh) { o.material = V.mat; o.renderOrder = 70; o.frustumCulled = true; } });
    V.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 512, height: 96 })), transparent: true, depthWrite: false })); V.tag.renderOrder = 71; V.lift = 0;
  }
  const V = pool[i]; if (V.root.parent !== scene) scene.add(V.root, V.tag); return V; // every track has its own scene
}
function dress(V, name, car) {
  if (V.car !== car) { V.car = car; tintGhost(V.mat, car); V.mat.uniforms.uSolid.value = .6; } if (V.tag.name === name + car) return; V.tag.name = name + car;
  const c = V.tag.material.map.image, x = c.getContext('2d'); x.clearRect(0, 0, 512, 96); x.font = '600 64px "Barlow Condensed"'; x.textAlign = 'center'; x.lineWidth = 10; x.lineJoin = 'round'; x.strokeStyle = '#070b14'; x.fillStyle = '#fff'; x.strokeText(name, 256, 70, 490); x.fillText(name, 256, 70, 490); const w = V.wide = Math.min(490, x.measureText(name).width); x.fillStyle = PAINTS[car][2]; x.fillRect(256 - w / 2, 82, w, 9); V.tag.material.map.needsUpdate = true;
}
const hide = from => { for (let i = from; i < pool.length; i++) { pool[i].root.visible = pool[i].tag.visible = false; } };
// The names stand above the cars, stay readable far away, and move up where they would cover each other. It uses the camera of the picture before
const eye = new THREE.Vector3();
function names(n) {
  const put = []; for (const V of pool.slice(0, n)) { eye.copy(V.root.position).applyMatrix4(cam.matrixWorldInverse); V.z = -eye.z; V.x = eye.x / V.z; V.y = eye.y / V.z; } const s = V => Math.min(V.z, 60 + (V.z - 60) * .4) / (LITE ? 11 : 16); // nearly the same size on the picture at every distance
  for (const V of pool.slice(0, n).sort((a, b) => a.z - b.z)) {
    const T = V.tag, k = s(V); V.mat.uniforms.uFade.value *= clamp((V.z - 3) / 7, .15, 1); T.visible = V.root.visible && V.z > 5; // a ghost between the camera and your car must not hide it
    if (!T.visible) continue; const h = .8 * k / V.z, w = (V.wide / 512 * tagW * k / V.z) / 2 + .01; let y = V.y + (1.1 + .75 * k) / V.z, base = y;
    for (let again = true, q = 0; again && q < 20; q++) { again = false; for (const o of put) if (Math.abs(o.x - V.x) < o.w + w && Math.abs(o.y - y) < (o.h + h) / 2) { y = o.y + (o.h + h) / 2 + .001; again = true; } }
    put.push({ x: V.x, y, w, h }); const lift = (y - base) * V.z; V.lift += (lift - V.lift) * .2; T.scale.set(tagW * k, .9 * k, 1); T.position.copy(V.root.position); T.position.y += 1.1 + .75 * k + V.lift; T.material.opacity = V.fade * clamp((V.far - 3) / 6, 0, 1) * clamp((V.z - 5) / 5, 0, 1);
  }
}
// another lap beside the one in a replay, with its driver's name. Without a lap: none
export function showBeside(L, t) { hide(L ? 1 : 0); if (!L) return; const V = view(0); dress(V, L.name, L.player && L.player !== net.state.my.id ? net.carOf(L.player) : cfg.livery); V.fade = 1; pose(V, L, t); names(1); }
export const hideField = () => hide(0);
function showField(t) {
  if (stale && (g.state === 'count' || !field.length) || !asked.startsWith(g.def.id + ',')) choose();
  const me = g.progress || 0, on = field.filter(f => f.lap?.d?.length > 14); for (const f of on) f.at = wayAt(f.lap.d, t);
  const L = on.length > DRAWN ? [...on].sort((a, b) => Math.abs(a.at - me) - Math.abs(b.at - me)).slice(0, DRAWN) : on, thin = .16 / Math.max(1, L.length); hide(L.length);
  L.forEach((f, i) => { const V = view(i); dress(V, f.name, f.car); pose(V, f.lap, t, thin); V.fade = clamp(1.5 - (t - f.lap.t), 0, 1); V.mat.uniforms.uFade.value *= V.fade; if (!V.fade) V.root.visible = false; }); names(L.length); // whoever has finished fades away
  g.marks = on.map(f => ({ at: f.at, car: f.car })); if (Math.abs(t - looked) > .25 || !t) { looked = t; g.standing = standing(t, me, on); }
}
// One line per friend and one for you, in the order in which everyone came past the place where you are now. gap: seconds they are ahead of you, below zero behind. At the start: by best time
function standing(t, me, on) {
  const board = net.everyone(g.def.id); if (cfg.crowd === 'off' || !board.some(r => !r.me)) return null; const going = g.state === 'race' && me > .004;
  const L = on.map(f => ({ name: f.name, car: f.car, t: f.t, gap: going ? t - reached(f.lap, me) : null })), you = { me: true, name: net.state.my.name || 'You', car: cfg.livery, t: g.best, gap: going ? 0 : null };
  L.push(you); L.sort(going ? (a, b) => b.gap - a.gap : (a, b) => (a.t ?? 1e9) - (b.t ?? 1e9)); const rest = (cfg.crowd === 'all' ? board : field.map(f => board.find(r => r.player === f.player)).filter(Boolean)).filter(r => !r.me && !on.some(f => f.player === r.player)).map(r => ({ name: r.name, car: r.car, n: 0, t: r.ms != null ? r.ms / 1000 : null, gap: null })); // their lap is not here: only the time
  if (!going) { L.push(...rest); L.sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9)); } L.forEach((r, i) => { r.n = going || r.t != null ? i + 1 : 0; }); return going ? [...L, ...rest] : L;
}
// race.js calls this at every finish. It must never throw or hold up the finish screen
export function lapDone(t) { if (!net.online) return; const lap = { track: g.def.id, t, s: g.splits.slice(), d: g.rec2, top: g.maxV }; setTimeout(() => { try { net.finished(lap); } catch (e) { report.log('ERROR while keeping a lap', e); } }, 0); }
export { qa, qb };
