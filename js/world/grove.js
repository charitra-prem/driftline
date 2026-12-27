// Draws thousands of trees or rocks. Near ones are full shapes, far ones simple; the two fade into each other. Only what the camera can see is sent to be drawn.
import { THREE } from '../gfx.js';
import { LITE } from '../quality.js';
import { M4, V3 } from './util.js';

const _q = new THREE.Quaternion(), _y = new V3(0, 1, 0), _p = new V3(), _s = new V3(), BAND = LITE ? 4 : 7; // the metres over which one fades into the other
const view = { box: new THREE.Frustum(), m: new M4(), p: new M4(), sp: new THREE.Sphere(), pos: new V3(1e9, 0, 0), dir: new V3(), was: new V3() };
export class Grove {
  // levels: from close by to far away, each a list of { geo, mat, shadow } drawn for one tree. cuts: where one level turns into the next. max: beyond this nothing is drawn. name: for test/clip.mjs
  constructor(name, levels, cuts, max, height) { if (LITE) { cuts = cuts.map(c => c * .85); max *= .6; } Object.assign(this, { name, cuts, max, height, parts: levels, items: [] }); }
  add(x, y, z, turn, s, sy, col) { this.items.push({ x, y, z, h: this.height * sy, m: new M4().compose(_p.set(x, y, z), _q.setFromAxisAngle(_y, turn), _s.set(s, sy, s)).elements, c: col }); }
  build(group, order) {
    const all = this.items.length, last = this.parts.length - 1; this.sets = []; if (!all) return;
    const n = l => l === last || last === 1 ? all : Math.min(all, 700); // the closest level is only ever needed for a few
    this.sets = this.parts.map((list, l) => list.map(({ geo, mat, shadow }) => {
      const o = new THREE.InstancedMesh(geo.clone(), mat, n(l)); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(n(l) * 4), 4).setUsage(THREE.DynamicDrawUsage));
      o.frustumCulled = false; o.renderOrder = order + l; o.userData.solid = l === last - 1 ? this.name : ''; if (l === last) o.userData.noShadow = true; else if (shadow) o.userData.shadow = shadow; group.add(o); return o;
    })); this.all();
  }
  // every one in full, as the pass for the sun's shadows needs it; or only those within R of p, the closest with all their twigs
  all(p, R) {
    if (!this.sets.length) return; const last = this.sets.length - 1, k = this.parts.map(() => 0), room = l => this.sets[l][0].instanceMatrix.count; this.fresh = false;
    for (const q of this.items) { const d = p ? Math.hypot(q.x - p.x, q.z - p.z) : 1e9; if (p && d > R) continue; const l = last > 1 && d < 60 && k[0] < room(0) ? 0 : last - 1; if (l < last && k[l] < room(l)) this.put(l, k[l]++, q, 1); } k.forEach((n, l) => this.show(l, n));
  }
  put(l, i, q, f) { for (const o of this.sets[l] || []) { o.instanceMatrix.array.set(q.m, i * 16); const a = o.geometry.attributes.aTint.array; a[i * 4] = q.c[0]; a[i * 4 + 1] = q.c[1]; a[i * 4 + 2] = q.c[2]; a[i * 4 + 3] = f; } }
  show(l, n) { for (const o of this.sets[l] || []) { o.count = n; o.visible = n > 0; for (const [a, k] of [[o.instanceMatrix, 16], [o.geometry.attributes.aTint, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * k); a.needsUpdate = true; } } }
  update(pos, cam, moved) {
    if (!this.items.length || (!moved && this.fresh)) return; this.fresh = true; const { cuts, max } = this, last = cuts.length, lists = this.parts.map(() => []);
    for (const q of this.items) { const dx = q.x - pos.x, dz = q.z - pos.z, d = dx * dx + dz * dz; if (d > max * max) continue; if (cam) { view.sp.center.set(q.x, q.y + q.h / 2, q.z); view.sp.radius = q.h * .75; if (!view.box.intersectsSphere(view.sp)) continue; } q.d = Math.sqrt(d); for (let l = 0; l <= last; l++) if (q.d > (l ? cuts[l - 1] : -1e9) - BAND && q.d < (l < last ? cuts[l] : 1e9) + BAND) lists[l].push(q); }
    const mix = (d, cut) => Math.max(0, Math.min(1, (d - cut + BAND) / (2 * BAND)));
    lists.forEach((L, l) => { L.sort((a, b) => a.d - b.d); const n = Math.min(L.length, this.sets[l][0].instanceMatrix.count); // nearest first, so that hidden ones cost little
      for (let i = 0; i < n; i++) { const q = L[i], t = l ? mix(q.d, cuts[l - 1]) : 1, out = l < last ? 1 - mix(q.d, cuts[l]) : Math.min(1, (max - q.d) / 40); this.put(l, i, q, t < 1 ? -t : out); } this.show(l, n); });
  }
}
// Has the camera moved enough to choose again? Call once per picture, before the groves.
export function look(pos, cam) {
  if (!cam) return true; view.dir.set(0, 0, -1).transformDirection(cam.matrixWorld); if (view.pos.distanceToSquared(pos) < 2.2 && view.dir.dot(view.was) > .9988 && view.fov === cam.fov) return false;
  view.pos.copy(pos); view.was.copy(view.dir); view.fov = cam.fov; view.p.copy(cam.projectionMatrix); view.p.elements[0] *= .9; view.p.elements[5] *= .9; view.m.copy(cam.matrixWorld).invert().premultiply(view.p); view.box.setFromProjectionMatrix(view.m); return true;
}
