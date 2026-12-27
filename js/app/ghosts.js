// Recorded laps: position and rotation 20 times a second, the pace car that is driven in the background, and showing a recording as a ghost.
import { Autopilot } from '../autopilot.js';
import { THREE } from '../gfx.js';
import { Car, DT, WHEELS } from '../physics.js';
import { carV, ghostV } from './carview.js';
import { cfg, clamp, g } from './core.js';
import { col, frac, land, path } from './load.js';
import { place } from './race.js';

let paceSim = null; export const stopPace = () => { paceSim = null; }, pacing = () => !!paceSim, GR = 10; // physics steps per sample
export function startPace() { const c = new Car(col, (x, z) => land.h(x, z)); place(c, path.startI); paceSim = { c, p: new Autopilot(path, .72), d: [], n: 0 }; }
export function stepPace(ms) { const s = paceSim, t0 = performance.now(); if (!s) return; while (performance.now() - t0 < ms) { for (let k = 0; k < GR; k++) { if (s.n % GR === 0) snap(s.d, s.c); s.c.step(s.p.drive(s.c), path.pads); s.n++; } if (s.c.s >= path.finishI * 2 || s.n > 200 * 200) { if (s.n < 200 * 200) g.pace = { t: s.n * DT, d: s.d }; paceSim = null; return; } } }
export const snap = (d, c) => { for (let i = 0; i < 3; i++) d.push(Math.round(c.p[i] * 100) / 100); for (let i = 0; i < 4; i++) d.push(Math.round(c.q[i] * 1e4) / 1e4); };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3();
export function showGhost(t) { const G = cfg.ghost === 0 ? null : cfg.ghost === 1 && g.rec?.d ? g.rec : g.pace; g.ghostProg = null; if (!G) { ghostV.root.visible = false; return; } const f = Math.max(0, t) / (GR * DT), n = G.d.length / 7, i = Math.min(n - 2, f | 0), k = clamp(f - i, 0, 1), a = i * 7, b = a + 7, d = G.d; if (i < 0) return; ghostV.root.visible = true; va.fromArray(d, a).lerp(vb.fromArray(d, b), k); qa.fromArray(d, a + 3); qb.fromArray(d, b + 3); qa.slerp(qb, k); ghostV.root.position.copy(va); ghostV.root.quaternion.copy(qa); const dd = va.distanceTo(carV.root.position); ghostV.mat.uniforms.uFade.value = clamp((dd - 2) / 8, .12, 1); ghostV.wheels.forEach((w, j) => w.h.position.set(WHEELS[j][0], -.135, WHEELS[j][1])); let s = 0; const m = g.gs || (g.gs = { G: null }); if (m.G !== G) { m.G = G; m.s = []; let last = path.startI; for (let q = 0; q < n; q += 5) { let bd = 1e9, bi = last; for (let e = Math.max(0, last - 5); e < Math.min(path.N, last + 45); e++) { const o = path.S[e], D = (o.x - d[q * 7]) ** 2 + (o.y - d[q * 7 + 1]) ** 2 + (o.z - d[q * 7 + 2]) ** 2; if (D < bd) { bd = D; bi = e; } } last = bi; m.s.push(frac(bi * 2)); } } s = m.s[Math.min(m.s.length - 1, (f / 5) | 0)]; g.ghostProg = s; }
export { qa, qb };
