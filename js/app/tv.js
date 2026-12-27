// The cameras of a replay, as television would place them: on a tripod beside the road, on a crane, from a helicopter, from a car alongside, and fixed
// to the car, low by a wheel or in front of the nose. A clip cuts between them the way a game's cinematic camera does. Each camera is a plain function of time, so nothing swings after the car or shakes. A place from which the car would be hidden is not used.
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
function blocked(a, b, end = 1.2) { // end: how close to b nothing counts any more
  const D = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...D), n = Math.max(2, Math.ceil(l / 2.5)), tris = new Set();
  for (let i = 0; i < n; i++) { const k = i / n, x = a[0] + D[0] * k, y = a[1] + D[1] * k, z = a[2] + D[2] * k; if (l * (1 - k) > 3 && land.h(x, z) > y - .15) return true; if (l * (1 - k) > 4 && i % 2 === 0 && world.place.hits(world.place.make('', x, z, .3, y - .3, y + .3)).length) return true; const L = i % 3 === 0 && col.near(x, z); if (L) for (const t of L) if (!t.wall || end < 1) tris.add(t); }
  for (const { a: o, e1, e2 } of tris) { // the line against each piece of road, from both sides
    const px = D[1] * e2[2] - D[2] * e2[1], py = D[2] * e2[0] - D[0] * e2[2], pz = D[0] * e2[1] - D[1] * e2[0], det = e1[0] * px + e1[1] * py + e1[2] * pz; if (Math.abs(det) < 1e-9) continue; const sx = a[0] - o[0], sy = a[1] - o[1], sz = a[2] - o[2], u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) continue;
    const qx = sy * e1[2] - sz * e1[1], qy = sz * e1[0] - sx * e1[2], qz = sx * e1[1] - sy * e1[0], v = (D[0] * qx + D[1] * qy + D[2] * qz) / det; if (v < 0 || u + v > 1) continue; const t = (e2[0] * qx + e2[1] * qy + e2[2] * qz) / det; if (t > 0 && t * l < l - end) return true;
  } return false;
}
const clear = (p, low) => p[1] > land.h(p[0], p[2]) + (low ? .12 : .45) && !world.place.hits(world.place.make('', p[0], p[2], low ? .3 : .8, p[1] - (low ? .1 : .4), p[1] + .8)).length;
// how much of the time the car can't be seen from this camera, 0 to 1
function hidden(rep, c, a, b) {
  let bad = 0; const p = [0, 0, 0], see = k => { const t = lerp(a, b, k), s = c.at(t), R = rep.axes(t); rep.pos(t, p); for (let q = 0; q < 3; q++) p[q] += R[3 + q] * .5; return clear(s.p, c.low) && !blocked(s.p, p, c.low ? .3 : 1.2) ? 0 : 1; };
  for (let i = 0; i < 6; i++) bad += see((i + .5) / 6); if (bad > 1) return bad / 6; bad = 0; for (let i = 0; i <= 18; i++) bad += see(i / 18); return bad / 19;
}
// the fastest this camera has to turn, in degrees per second. Looking almost straight up or down counts as too fast: the picture would spin there
function whip(c, a, b) { let most = 0, was = null; for (let t = a; t <= b; t += 1 / 24) { const { p, l, u } = c.at(t), v = [0, 1, 2].map(k => l[k] - p[k]), m = Math.hypot(...v), n = v.map(x => x / m); if (!u && Math.abs(n[1]) > .85) return 999; if (was) most = Math.max(most, Math.acos(Math.min(1, n[0] * was[0] + n[1] * was[1] + n[2] * was[2]))); was = n; } return most * 57.3 * 24; }

// beside the road, turning with the car and zooming as it comes and goes. `ahead`: which part of the way the car has done when it passes
function tripod(rep, a, b, { ahead, side, away, high, frac = .2 }) {
  const o = path.S[clamp(Math.round(lerp(rep.along(a), rep.along(b), ahead) / 2), 0, path.N - 1)], [x, h] = section(o, side * reach(o, side)), X = x + side * away, p = [o.x + o.r[0] * X, 0, o.z + o.r[2] * X]; p[1] = Math.max(o.y + o.r[1] * x + o.u[1] * h * (o.lip ? 1 : 0) + high, land.h(p[0], p[2]) + .6);
  return { name: 'tripod', at(t) { const q = mean(rep, t, .08, tm2), d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); return { p, l: [q[0], q[1] + .2, q[2]], fov: clamp(2 * Math.atan(LONG / (2 * frac * (d + 5) * ASP)) * 57.3, 13, 48) }; } };
}
// moving with the car: a metres in front of it, b to its right, c above it. From one place to another during the shot
function rolling(rep, a, b, from, to, { fov = 40, up = .35, front = 0, w = .45 } = {}) {
  return { name: 'rolling', at(t) { const k = smooth((t - a) / (b - a)), q = mean(rep, t, .1, tm2), y = mean(rep, t, .3, [0, 0, 0])[1], [fx, fz] = way(rep, t, w), A = lerp(from[0], to[0], k), B = lerp(from[1], to[1], k), C = lerp(from[2], to[2], k), p = [q[0] + fx * A - fz * B, y + C, q[2] + fz * A + fx * B]; p[1] = Math.max(p[1], land.h(p[0], p[2]) + .6); return { p, l: [q[0] + fx * front, q[1] + up, q[2] + fz * front], fov }; } };
}
// fixed to the car, so it leans and flips with it: at = [right, up, back] from the middle of the car, to = where it looks. These also work upside down
function mount(rep, name, at, to, fov) { return { name, low: true, at(t) { const p = rep.pos(t), M = Array(9).fill(0); for (let i = -2; i <= 2; i++) { const R = rep.axes(clamp(t + i * .05, 0, rep.end)); for (let k = 0; k < 9; k++) M[k] += R[k] / 5; } const put = o => [0, 1, 2].map(k => p[k] + M[k] * o[0] + M[3 + k] * o[1] + M[6 + k] * o[2]); return { p: put(at), l: put(to), fov, u: M.slice(3, 6) }; } }; }
// around the car during the shot, from angle g to h: 0 is in front of it, a quarter turn beside it
function orbit(rep, a, b, g, h, far, high) { return { name: 'orbit', at(t) { const k = smooth((t - a) / (b - a)), q = mean(rep, t, .1, tm2), [fx, fz] = way(rep, t, .6), A = lerp(g, h, k), c = Math.cos(A) * far, s = Math.sin(A) * far, p = [q[0] + fx * c - fz * s, q[1] + high, q[2] + fz * c + fx * s]; p[1] = Math.max(p[1], land.h(p[0], p[2]) + .6); return { p, l: [q[0], q[1] + .15, q[2]], fov: 46 }; } }; }
// straight down from a drone, the way ahead is up
function above(rep, a, b) { return { name: 'above', at(t) { const k = smooth((t - a) / (b - a)), q = mean(rep, t, .12, tm2), [fx, fz] = way(rep, t, .8); return { p: [q[0] - fx * .4, q[1] + lerp(12, 17, k), q[2] - fz * .4], l: [q[0] - fx * .3, q[1], q[2] - fz * .3], fov: 46, u: [fx, 0, fz] }; } }; }

const PLACES = []; for (const [away, high] of [[2, .5], [3.5, 1.1], [6, 2.6], [10, 5], [16, 9], [24, 15]]) for (const ahead of [.6, .8, 1, .4]) PLACES.push({ away, high, ahead });
// Which cameras suit the start of a clip, the moment itself and the end. The one behind the car, which the player sees all the time, is only the last resort
const START = ['road', 'above', 'wheel', 'front', 'heli', 'nose'], END = ['nose', 'orbit', 'wheel', 'side', 'road', 'heli'];
const MOMENT = { drift: ['orbit', 'road', 'above', 'wheel'], jump: ['road', 'side', 'nose', 'orbit'], loop: ['nose', 'wheel'], wall: ['road', 'nose', 'orbit', 'wheel'], speed: ['wheel', 'road', 'nose', 'side'], bend: ['above', 'orbit', 'road', 'wheel'], pass: ['road', 'front', 'above', 'heli'], finish: ['road', 'front', 'orbit'] };
let used = []; export const fresh = () => { used = []; }; // the cameras of the last shots, so that no angle comes back soon
// Cameras for a clip: [{ from, to, name, at }], three that cut from one to the next. m.kind says what happens in it, turn is a number that makes clips after each other differ
export function cameras(rep, m, turn = 0) {
  const { from, to, kind } = m, dur = to - from, least = Math.min(1.1, dur / 4), c1 = from + clamp(m.at - from - .9, least, Math.max(least, dur - 2.4)), c2 = clamp(c1 + 1.8, c1 + least, to - least), S = turn % 2 ? 1 : -1, out = [];
  const o = path.S[clamp(Math.round(rep.along(m.at) / 2), 0, path.N - 1)], outside = o.k ? -Math.sign(o.k) : S;
  const make = { // each for one side of the car
    wheel: s => mount(rep, 'wheel', [1.95 * s, -.12, 3.1], [.7 * s, .12, -5], 58), nose: s => mount(rep, 'nose', [1.3 * s, -.2, -4.6], [0, .22, 0], 50),
    side: (s, a, b) => rolling(rep, a, b, [1.8, 5.6 * s, .7], [-1.2, 5 * s, .55], { fov: 52, up: .1 }), front: (s, a, b) => rolling(rep, a, b, [11, 3.6 * s, 1.5], [7, 2.4 * s, .7], { fov: 34 }), heli: (s, a, b) => rolling(rep, a, b, [14, 12 * s, 11], [2, 16 * s, 13], { fov: 34, front: 1, w: .9 }),
    chase: (s, a, b) => rolling(rep, a, b, [-9, 2.4 * s, 2.6], [-7, -2 * s, 1.6], { fov: 50, front: 3 }), orbit: (s, a, b) => orbit(rep, a, b, .25 * s, 2 * s, 6.2, .75), above: (s, a, b) => above(rep, a, b) };
  const flat = (a, b) => { for (let i = 0; i <= 8; i++) if (rep.axes(lerp(a, b, i / 8))[4] < .82) return false; return true; }; // from above a car on a steep wall is only a line
  const tries = (n, a, b) => n === 'above' && !flat(a, b) ? [] : n === 'road' ? PLACES.flatMap(q => [outside, -outside].filter(s => !(kind === 'wall' && q.high < 4 && s === outside)).map(s => () => { const c = tripod(rep, a, b, { ...q, side: s, frac: .27 }), p = c.at(a).p; return clear(p) && world.place.offRoad(p[0], p[2], .5, p[1] - .5, p[1] + .5) ? Object.assign(c, { name: 'road' }) : null; })) : (n === 'above' ? [S] : [S, -S]).map(s => () => Object.assign(make[n](s, a, b), { name: n }));
  function pick(names, a, b) {
    const old = (x, y) => used.lastIndexOf(x) - used.lastIndexOf(y), L = [...new Set([...names].sort(old).concat([...START, ...END, 'chase'].filter(n => n !== used.at(-1)).sort(old)))]; let best = null, least = 9; // the others only when none of names can see the car
    for (const n of L) for (const f of tries(n, a, b)) { const c = f(); if (!c) continue; const w = whip(c, a, b), wild = w > 130 && !c.low; if (wild && n === 'road') continue; const h = hidden(rep, c, a, b); if (h < .04 && !wild) return c; const q = h + (wild ? .1 + w / 2000 : 0); if (q < least) { least = q; best = c; c.h = h; } }
    return best;
  }
  for (const [names, a, b] of [[START, from, c1], [MOMENT[kind] || START, c1, c2], [kind === 'loop' ? ['wheel', 'nose', 'side'] : END, c2, to]]) { const c = pick(names.filter(n => n !== used.at(-1)), a, b); used.push(c.name); if (used.length > 12) used.shift(); out.push({ ...c, from: a, to: b }); } return out;
}
// puts the game's camera there. shift: how far the car is moved to the right, as a part of half the picture, to leave room for words
export function aim(shots, t, shift = 0) {
  const s = shots.find(s => t < s.to) || shots.at(-1), { p, l, fov, u } = s.at(t); cam.position.set(...p); cam.up.set(...(u || [0, 1, 0])); cam.lookAt(look.set(...l)); if (shift) cam.rotateY(Math.atan(shift * Math.tan(fov / 114.6) * ASP)); cam.up.set(0, 1, 0); cam.fov = fov; cam.updateProjectionMatrix(); return s;
}
