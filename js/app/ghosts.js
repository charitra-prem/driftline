// Recorded laps: position and rotation 20 times a second, the pace car that is driven in the background, and showing recordings as ghosts: your own best run or the pace car, and a friend's lap.
import { Autopilot } from '../autopilot.js';
import { buildCar, ghostMaterial, tintGhost } from '../carmodel.js';
import { THREE } from '../gfx.js';
import * as net from '../net.js';
import { PAINTS } from '../paints.js';
import { Car, DT, WHEELS } from '../physics.js';
import * as report from '../report.js';
import { carV, ghostV } from './carview.js';
import { cfg, clamp, g } from './core.js';
import { col, frac, land, path, scene } from './load.js';
import { place } from './race.js';

let paceSim = null; export const stopPace = () => { paceSim = null; }, pacing = () => !!paceSim, GR = 10; // physics steps per sample
export function startPace() { const c = new Car(col, (x, z) => land.h(x, z)); place(c, path.startI); paceSim = { c, p: new Autopilot(path, .72), d: [], n: 0 }; }
export function stepPace(ms) { const s = paceSim, t0 = performance.now(); if (!s) return; while (performance.now() - t0 < ms) { for (let k = 0; k < GR; k++) { if (s.n % GR === 0) snap(s.d, s.c); s.c.step(s.p.drive(s.c), path.pads); s.n++; } if (s.c.s >= path.finishI * 2 || s.n > 200 * 200) { if (s.n < 200 * 200) g.pace = { t: s.n * DT, d: s.d }; paceSim = null; return; } } }
export const snap = (d, c) => { for (let i = 0; i < 3; i++) d.push(Math.round(c.p[i] * 100) / 100); for (let i = 0; i < 4; i++) d.push(Math.round(c.q[i] * 1e4) / 1e4); };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3();
// one recording on one ghost car at time t. Returns how far along the track it is, 0 to 1. `G.m` remembers that for every fifth sample
function pose(V, G, t) {
  const f = Math.max(0, t) / (GR * DT), d = G.d, n = d.length / 7, i = Math.min(n - 2, f | 0), k = clamp(f - i, 0, 1), a = i * 7, b = a + 7; if (i < 0) return null;
  V.root.visible = true; va.fromArray(d, a).lerp(vb.fromArray(d, b), k); qa.fromArray(d, a + 3); qb.fromArray(d, b + 3); V.root.position.copy(va); V.root.quaternion.copy(qa.slerp(qb, k)); const dd = va.distanceTo(carV.root.position); V.mat.uniforms.uFade.value = clamp((dd - 2) / 8, .12, 1); V.wheels.forEach((w, j) => w.h.position.set(WHEELS[j][0], -.135, WHEELS[j][1]));
  if (along.get(V)?.d !== d) { const m = { d, s: [] }; let last = path.startI; for (let q = 0; q < n; q += 5) { let bd = 1e9, bi = last; for (let e = Math.max(0, last - 5); e < Math.min(path.N, last + 45); e++) { const o = path.S[e], D = (o.x - d[q * 7]) ** 2 + (o.y - d[q * 7 + 1]) ** 2 + (o.z - d[q * 7 + 2]) ** 2; if (D < bd) { bd = D; bi = e; } } last = bi; m.s.push(frac(bi * 2)); } along.set(V, m); }
  const S = along.get(V).s; return S[Math.min(S.length - 1, (f / 5) | 0)];
}
const along = new Map();
export function showGhost(t) { const G = cfg.ghost === 0 ? null : cfg.ghost === 1 && g.rec?.d ? g.rec : cfg.ghost === 1 && rival() ? null : g.pace; g.ghostProg = G ? pose(ghostV, G, t) : null; if (!G) ghostV.root.visible = false; if (net.online) { showRival(t); g.ghostProg ??= g.rivalProg; } }

// A friend's recorded lap, driven next to your own ghost with the name above it: the next friend up on this track's board, or the one picked with `race`.
// g.rival is that lap ({ t, s, d, name, player, run }) and g.rivalProg how far along the track it is.
let rivalV = null, tag = null, pick = null, want = '', stale = true; net.onChange(() => { stale = true; });
export function race(track, line) { pick = line ? { track, line } : null; stale = true; } // line: a row of net.times(track). Without one: the next friend up again
function choose() { // who to race, looked up while the countdown runs so that a ghost never changes during a lap
  const track = g.def.id, r = pick?.track === track ? net.times(track).find(r => r.player === pick.line.player) || pick.line : net.nextUp(track), key = track + ' ' + (r?.run || ''); stale = false; if (key === want) return; want = key; g.rival = null; if (r) net.lapOf(r).then(l => { if (want === key) { g.rival = l; if (!l) { want = ''; pick = null; } } });
}
const rival = () => net.online && want.startsWith(g.def.id + ' ') ? g.rival : null;
function makeRival(name, car) {
  if (!rivalV) { rivalV = buildCar('ghost'); rivalV.mat = ghostMaterial(); rivalV.root.traverse(o => { if (o.isMesh) { o.material = rivalV.mat; o.renderOrder = 70; } }); tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 512, height: 96 })), transparent: true, depthWrite: false })); tag.renderOrder = 71; tag.scale.set(4.8, .9, 1); tag.position.y = 1.9; rivalV.root.add(tag); }
  if (rivalV.root.parent !== scene) scene.add(rivalV.root); // every track has its own scene
  if (rivalV.car !== car) { rivalV.car = car; tintGhost(rivalV.mat, car); }
  if (tag.name !== name + car) { tag.name = name + car; const c = tag.material.map.image, x = c.getContext('2d'); x.clearRect(0, 0, 512, 96); x.font = '600 64px "Barlow Condensed"'; x.textAlign = 'center'; x.lineWidth = 10; x.lineJoin = 'round'; x.strokeStyle = '#070b14'; x.fillStyle = '#fff'; x.strokeText(name, 256, 70, 490); x.fillText(name, 256, 70, 490); const w = Math.min(490, x.measureText(name).width); x.fillStyle = PAINTS[car][2]; x.fillRect(256 - w / 2, 82, w, 9); tag.material.map.needsUpdate = true; }
}
// another lap beside the one in a replay, with its driver's name. Without a lap: none
export function showBeside(L, t) { if (!L) { if (rivalV) rivalV.root.visible = false; return; } makeRival(L.name, L.player && L.player !== net.state.my.id ? net.carOf(L.player) : cfg.livery); pose(rivalV, L, t); tag.material.opacity = rivalV.mat.uniforms.uFade.value; }
function showRival(t) {
  if (g.state === 'count' && (stale || !want.startsWith(g.def.id + ' '))) choose(); const G = cfg.ghost ? rival() : null; g.rivalProg = null; if (!G) { if (rivalV) rivalV.root.visible = false; return; }
  makeRival(G.name, net.carOf(G.player));
  g.rivalProg = pose(rivalV, G, t); tag.material.opacity = rivalV.mat.uniforms.uFade.value;
}
// race.js calls this at every finish. It must never throw or hold up the finish screen
export function lapDone(t) { if (!net.online) return; const lap = { track: g.def.id, t, s: g.splits.slice(), d: g.rec2, top: g.maxV }; setTimeout(() => { try { net.finished(lap); } catch (e) { report.log('ERROR while keeping a lap', e); } }, 0); }
export { qa, qb };
