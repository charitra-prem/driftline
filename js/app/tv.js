// The cameras of a replay, as television would place them: on a tripod beside the road, on a crane, from a helicopter, from a car alongside, and on the
// car itself. Each camera is a plain function of time, so nothing swings after the car or shakes. A place from which the car would be hidden is not used.
import { THREE } from '../gfx.js';
import { reach, section } from '../track.js';
import { cam, clamp, lerp } from './core.js';
import { col, land, path, world } from './load.js';

const ASP = 16 / 9, LONG = 4.7, tmp = [0, 0, 0], tm2 = [0, 0, 0], look = new THREE.Vector3();
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// place and direction of travel, averaged over a moment so that bumps and quick turns of the car don't reach the camera
function mean(rep, t, w, out) { out[0] = out[1] = out[2] = 0; for (let i = -3; i <= 3; i++) { rep.pos(clamp(t + i / 3 * w, 0, rep.end), tmp); for (let k = 0; k < 3; k++) out[k] += tmp[k] / 7; } return out; }
function way(rep, t, w) { rep.pos(clamp(t - w, 0, rep.end), tmp); const x = tmp[0], z = tmp[2]; rep.pos(clamp(t + w, 0, rep.end), tmp); const dx = tmp[0] - x, dz = tmp[2] - z, l = Math.hypot(dx, dz); if (l > .5) return [dx / l, dz / l]; const i = rep.near(t) * 7, [qx, qy, qz, qw] = [3, 4, 5, 6].map(k => rep.d[i + k]); return [-2 * (qx * qz + qy * qw), 2 * (qx * qx + qy * qy) - 1]; } // standing still: where the nose points

// Does anything stand between a and b? Ground, road decks and tall walls, and everything that placement.js knows
function blocked(a, b) {
  const D = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...D), n = Math.max(2, Math.ceil(l / 2.5)), tris = new Set();
  for (let i = 0; i < n; i++) { const k = i / n, x = a[0] + D[0] * k, y = a[1] + D[1] * k, z = a[2] + D[2] * k; if (l * (1 - k) > 3 && land.h(x, z) > y - .15) return true; if (l * (1 - k) > 4 && i % 2 === 0 && world.place.hits(world.place.make('', x, z, .3, y - .3, y + .3)).length) return true; const L = i % 3 === 0 && col.near(x, z); if (L) for (const t of L) if (!t.wall) tris.add(t); }
  for (const { a: o, e1, e2 } of tris) { // the line against each piece of road, from both sides
    const px = D[1] * e2[2] - D[2] * e2[1], py = D[2] * e2[0] - D[0] * e2[2], pz = D[0] * e2[1] - D[1] * e2[0], det = e1[0] * px + e1[1] * py + e1[2] * pz; if (Math.abs(det) < 1e-9) continue; const sx = a[0] - o[0], sy = a[1] - o[1], sz = a[2] - o[2], u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue;
    const qx = sy * e1[2] - sz * e1[1], qy = sz * e1[0] - sx * e1[2], qz = sx * e1[1] - sy * e1[0], v = (D[0] * qx + D[1] * qy + D[2] * qz) / det; if (v < 0 || u + v > 1) continue; const t = (e2[0] * qx + e2[1] * qy + e2[2] * qz) / det; if (t > 0 && t * l < l - 1.2) return true;
  } return false;
}
const clear = p => p[1] > land.h(p[0], p[2]) + .5 && !world.place.hits(world.place.make('', p[0], p[2], .8, p[1] - .8, p[1] + .8)).length;
// how much of the time the car can't be seen from this camera, 0 to 1
function hidden(rep, c, a, b) {
  let bad = 0; const p = [0, 0, 0], see = k => { const t = lerp(a, b, k), s = c.at(t), R = rep.axes(t); rep.pos(t, p); for (let q = 0; q < 3; q++) p[q] += R[3 + q] * .5; return clear(s.p) && !blocked(s.p, p) ? 0 : 1; };
  for (let i = 0; i < 6; i++) bad += see((i + .5) / 6); if (bad > 1) return bad / 6; bad = 0; for (let i = 0; i <= 18; i++) bad += see(i / 18); return bad / 19;
}
// the fastest this camera has to turn, in degrees per second. Looking almost straight up or down counts as too fast: the picture would spin there
function whip(c, a, b) { let most = 0, was = null; for (let t = a; t <= b; t += 1 / 24) { const { p, l } = c.at(t), v = [0, 1, 2].map(k => l[k] - p[k]), m = Math.hypot(...v), n = v.map(x => x / m); if (Math.abs(n[1]) > .85) return 999; if (was) most = Math.max(most, Math.acos(Math.min(1, n[0] * was[0] + n[1] * was[1] + n[2] * was[2]))); was = n; } return most * 57.3 * 24; }

// beside the road, turning with the car and zooming as it comes and goes. `ahead`: which part of the way the car has done when it passes
function tripod(rep, a, b, { ahead, side, away, high, frac = .2 }) {
  const o = path.S[clamp(Math.round(lerp(rep.along(a), rep.along(b), ahead) / 2), 0, path.N - 1)], [x, h] = section(o, side * reach(o, side)), X = x + side * away, p = [o.x + o.r[0] * X, 0, o.z + o.r[2] * X]; p[1] = Math.max(o.y + o.r[1] * x + o.u[1] * h * (o.lip ? 1 : 0) + high, land.h(p[0], p[2]) + 1.3);
  return { name: 'tripod', at(t) { const q = mean(rep, t, .08, tm2), d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); return { p, l: [q[0], q[1] + .2, q[2]], fov: clamp(2 * Math.atan(LONG / (2 * frac * (d + 5) * ASP)) * 57.3, 13, 48) }; } };
}
// moving with the car: a metres in front of it, b to its right, c above it. From one place to another during the shot
function rolling(rep, a, b, from, to, { fov = 40, up = .35, front = 0, w = .45 } = {}) {
  return { name: 'rolling', at(t) { const k = smooth((t - a) / (b - a)), q = mean(rep, t, .1, tm2), y = mean(rep, t, .3, [0, 0, 0])[1], [fx, fz] = way(rep, t, w), A = lerp(from[0], to[0], k), B = lerp(from[1], to[1], k), C = lerp(from[2], to[2], k), p = [q[0] + fx * A - fz * B, y + C, q[2] + fz * A + fx * B]; p[1] = Math.max(p[1], land.h(p[0], p[2]) + .6); return { p, l: [q[0] + fx * front, q[1] + up, q[2] + fz * front], fov }; } };
}
// on the car, behind the driver's head. It leans with the car, so it is only for loops, and for places where every other camera is blocked
const onboard = rep => ({ name: 'onboard', at(t) { const p = rep.pos(t), u = [0, 0, 0], f = [0, 0, 0]; for (let i = -2; i <= 2; i++) { const R = rep.axes(clamp(t + i * .05, 0, rep.end)); for (let k = 0; k < 3; k++) { u[k] += R[3 + k] / 5; f[k] -= R[6 + k] / 5; } } const at = [0, 1, 2].map(k => p[k] + u[k] * 1.55 - f[k] * 3.4); return { p: at, l: at.map((v, k) => v + f[k] * 8 - u[k] * .9), fov: 62, u }; } });
const PLACES = []; for (const [away, high] of [[3.5, 1.1], [6, 2.6], [10, 5], [16, 9], [24, 15]]) for (const ahead of [.55, .8, 1, 1.15, .3]) PLACES.push({ away, high, ahead });
// Cameras for a clip: [{ from, to, at }]. kind says what happens in it, turn is a number that makes clips after each other differ
export function cameras(rep, m, turn = 0) {
  const { from, to, kind } = m, dur = to - from, cut = kind === 'jump' ? clamp((m.at - from) / dur + .12, .45, .68) : kind === 'finish' ? .42 : .5 + .08 * (turn % 3 - 1), mid = from + dur * cut, out = [], S = turn % 2 ? 1 : -1;
  const o = path.S[clamp(Math.round(rep.along(m.at) / 2), 0, path.N - 1)], outside = o.k ? -Math.sign(o.k) : S;
  const roll = { // the same shot from the other side is tried when something is in the way
    side: s => [[1.5, 6.2 * s, 1], [-1, 5.8 * s, .85], { fov: 56 }], quarter: s => [[-6.5, 3.4 * s, 1.5], [-3, 6 * s, 1.1], { fov: 54, front: 1 }], nose: s => [[7.5, 1.6 * s, .9], [6.4, -1.2 * s, .8], { fov: 48 }], front: s => [[9, 5 * s, 2.2], [6.5, 4.4 * s, 1.1], { fov: 38 }],
    heli: s => [[-15, 11 * s, 13], [4, 15 * s, 15], { fov: 36, front: 2, w: .9 }], chase: s => [[-10, 1.2 * s, 2.7], [-7.6, -.8 * s, 2], { fov: 50, front: 5, w: .5 }] };
  function moving(names, a, b) { let best = null; if (names[0] === 'onboard') return onboard(rep); for (const n of [...names, 'heli', 'chase', 'nose', 'quarter']) for (const s of [S, -S]) { const [f, g, x] = roll[n](s), c = rolling(rep, a, b, f, g, x); c.name = n; const h = hidden(rep, c, a, b) + (whip(c, a, b) > 130 ? .11 : 0); if (h === 0) return c; if (!best || h < best.h) { best = c; c.h = h; } } return best.h > .12 ? onboard(rep) : best; }
  function fixed(a, b, frac) { let best = null; for (const q of PLACES) for (const s of [outside, -outside]) { if (kind === 'wall' && q.high < 4 && s === outside) continue; const c = tripod(rep, a, b, { ...q, side: s, frac }), p = c.at(a).p; if (!clear(p) || !world.place.offRoad(p[0], p[2], .5, p[1] - .5, p[1] + .5)) continue; const h = hidden(rep, c, a, b); if (h < .06 && whip(c, a, b) < 100) return c; if (h < .16 && whip(c, a, b) < 115 && (!best || h < best.h)) { best = c; c.h = h; } } return best; }
  const second = { drift: ['quarter', 'nose'], jump: ['side', 'quarter'], loop: ['onboard'], wall: ['nose', 'chase'], speed: ['side', 'nose'], bend: turn % 2 ? ['nose', 'side'] : ['quarter', 'side'], pass: ['chase', 'front'], finish: ['front', 'side'] }[kind] || ['side'];
  const first = turn % 4 === 3 && kind !== 'jump' ? moving(['heli'], from, mid) : fixed(from, mid, kind === 'loop' ? .1 : .2) || moving(['heli'], from, mid);
  if (kind === 'finish' || kind === 'pass') { out.push({ ...moving(second, from, mid), from, to: mid }); const f = fixed(mid, to, .2) || moving(['heli'], mid, to); out.push({ ...f, from: mid, to }); } else { out.push({ ...first, from, to: mid }); out.push({ ...moving(second, mid, to), from: mid, to }); } return out;
}
// puts the game's camera there. shift: how far the car is moved to the right, as a part of half the picture, to leave room for words
export function aim(shots, t, shift = 0) {
  const s = shots.find(s => t < s.to) || shots.at(-1), { p, l, fov, u } = s.at(t); cam.position.set(...p); cam.up.set(...(u || [0, 1, 0])); cam.lookAt(look.set(...l)); if (shift) cam.rotateY(Math.atan(shift * Math.tan(fov / 114.6) * ASP)); cam.up.set(0, 1, 0); cam.fov = fov; cam.updateProjectionMatrix(); return s;
}
