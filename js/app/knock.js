// Boards, flags, candy canes, presents and snowmen that the car knocks over. js/solids.js decides when, this shows them flying off and lying on the ground.
// Most of them are part of one big shape for the whole track, so only their own points in it are moved. They stand again when a run starts or goes on from a checkpoint.
import { THREE } from '../gfx.js';
import { land, world } from './load.js';

const V = THREE.Vector3, G = 25, _p = new V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _a = new V();
let flying = [], group = null;
const IN = { 'corner board': 'gate or board', flag: 'grandstand or flag' }; // the shape they are part of
export function watch() { if (group === world.group) return; flying = []; group = world.group; world.place.solids.knocked = fall; }
function fall(parts, v) {
  const o = parts.find(q => q.k === 2) || parts.find(q => q.k === 0) || parts[0], c = o.k === 2 ? new V(...o.c) : new V(o.x, 0, o.z), y0 = Math.max(land.h(c.x, c.z), Math.min(...parts.map(q => q.y0))), y1 = Math.max(...parts.map(q => q.y1)); c.y = (y0 + y1) / 2; const shapes = [], tall = (y1 - y0) / 2;
  const mine = o.k === 2 ? (x, y, z) => { const d = [x - o.c[0], y - c.y, z - o.c[2]], at = k => Math.abs(d[0] * o.ax[k][0] + d[2] * o.ax[k][2]); return at(0) < o.h[0] + .25 && at(2) < .5 && y < y1 + .4 && y > y0 - 6; } : (x, y, z) => Math.hypot(x - c.x, z - c.z) < o.r + .3 && y < y1 + .4 && y > y0 - 6;
  group.traverse(m => { if (!m.isMesh) return;
    if (m.isInstancedMesh) { if (m.userData.solid !== o.name) return; for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, _m); _p.setFromMatrixPosition(_m); if (Math.hypot(_p.x - c.x, _p.z - c.z) < .5) shapes.push({ m, i, was: _m.clone() }); } return; }
    if (IN[o.name] && (m.userData.solid === IN[o.name] || m.userData.cloth && o.name === 'flag')) { const P = m.geometry.attributes.position, a = P.array, at = []; for (let k = 0; k < P.count; k++) if (mine(a[k * 3], a[k * 3 + 1], a[k * 3 + 2])) at.push(k); if (at.length) shapes.push({ m, at, was: at.map(k => [a[k * 3], a[k * 3 + 1], a[k * 3 + 2]]) }); } });
  if (!shapes.length) return; const s = Math.hypot(v[0], v[2]) || 1, k = Math.min(1, s / 60);
  // pushed off low down by the front of the car: it goes along with the car, up a little, and turns over towards it
  flying.push({ shapes, c: c.clone(), p: c.clone(), v: new V(v[0] * .75, 3 + 6 * k, v[2] * .75), q: new THREE.Quaternion(), w: new V(-v[2] / s, .25, v[0] / s).multiplyScalar(2.5 + 5 * k), low: Math.min(.4, tall), tall, still: false });
}
export function knocks(dt) {
  watch(); for (const f of flying) { if (f.still) continue;
    f.v.y -= G * dt; f.p.addScaledVector(f.v, dt); const w = f.w.length(); if (w > .01) f.q.premultiply(_q.setFromAxisAngle(_a.copy(f.w).divideScalar(w), w * dt));
    // how far its lowest end hangs below its middle
    const up = Math.abs(_a.set(0, 1, 0).applyQuaternion(f.q).y), reach = f.low + (f.tall - f.low) * up, y = land.h(f.p.x, f.p.z) + reach;
    if (f.p.y < y) { f.p.y = y; const d = Math.exp(-6 * dt); if (f.v.y < 0) f.v.y *= -.2; f.v.x *= d; f.v.z *= d; f.w.multiplyScalar(up > .25 ? 1 : Math.exp(-9 * dt)); if (up < .25 && f.v.lengthSq() < .5) f.still = true; }
    show(f); }
}
function show(f, back) {
  for (const s of f.shapes) {
    if (s.at) { const P = s.m.geometry.attributes.position; s.at.forEach((k, i) => { const w = s.was[i]; if (back) P.setXYZ(k, ...w); else { _p.set(w[0], w[1], w[2]).sub(f.c).applyQuaternion(f.q).add(f.p); P.setXYZ(k, _p.x, _p.y, _p.z); } }); P.addUpdateRange(s.at[0] * 3, (s.at.at(-1) - s.at[0] + 1) * 3); P.needsUpdate = true; }
    else { if (back) _m.copy(s.was); else _m.makeTranslation(f.p.x, f.p.y, f.p.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(f.q)).multiply(new THREE.Matrix4().makeTranslation(-f.c.x, -f.c.y, -f.c.z)).multiply(s.was); s.m.setMatrixAt(s.i, _m); s.m.instanceMatrix.needsUpdate = true; }
  }
}
export function mend() { if (!world || group !== world.group) return; for (const f of flying) show(f, true); flying = []; world.place.solids.mend(); }
