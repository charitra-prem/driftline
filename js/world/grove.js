// Draws thousands of trees or rocks. Near ones are full shapes, far ones simple; the two fade into each other. Only what the camera can see is sent to be drawn.
import { THREE } from '../gfx.js';
import { LITE } from '../quality.js';
import { M4, V3 } from './util.js';

const _q = new THREE.Quaternion(), _y = new V3(0, 1, 0), _p = new V3(), _s = new V3(), BAND = LITE ? 4 : 7; // the metres over which one fades into the other
const view = { box: new THREE.Frustum(), m: new M4(), p: new M4(), sp: new THREE.Sphere(), pos: new V3(1e9, 0, 0), dir: new V3(), was: new V3() };
export class Grove {
  // near and far: lists of { geo, mat, shadow } drawn for each one. cut: where near turns into far. max: beyond this nothing is drawn. name: for test/clip.mjs
  constructor(name, near, far, cut, max, height) { if (LITE) { cut *= .85; max *= .6; } Object.assign(this, { name, cut, max, height, parts: [near, far], items: [] }); }
  add(x, y, z, turn, s, sy, col) { this.items.push({ x, y, z, h: this.height * sy, m: new M4().compose(_p.set(x, y, z), _q.setFromAxisAngle(_y, turn), _s.set(s, sy, s)).elements, c: col }); }
  build(group, order) {
    const n = this.items.length; this.sets = []; if (!n) return;
    this.sets = this.parts.map((list, l) => list.map(({ geo, mat, shadow }) => {
      const o = new THREE.InstancedMesh(geo.clone(), mat, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
      o.frustumCulled = false; o.renderOrder = order + l; o.userData.solid = l ? '' : this.name; if (l) o.userData.noShadow = true; else if (shadow) o.userData.shadow = shadow; group.add(o); return o;
    })); this.all();
  }
  all() { const it = this.items; it.forEach((q, i) => this.put(0, i, q, 1)); this.show(0, it.length); this.show(1, 0); this.fresh = false; } // every one in full, as the pass for the sun's shadows needs it
  put(l, i, q, f) { for (const o of this.sets[l] || []) { o.instanceMatrix.array.set(q.m, i * 16); const a = o.geometry.attributes.aTint.array; a[i * 4] = q.c[0]; a[i * 4 + 1] = q.c[1]; a[i * 4 + 2] = q.c[2]; a[i * 4 + 3] = f; } }
  show(l, n) { for (const o of this.sets[l] || []) { o.count = n; o.visible = n > 0; for (const [a, k] of [[o.instanceMatrix, 16], [o.geometry.attributes.aTint, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * k); a.needsUpdate = true; } } }
  update(pos, cam, moved) {
    if (!this.items.length || (!moved && this.fresh)) return; this.fresh = true; const near = [], far = [], { cut, max } = this;
    for (const q of this.items) { const dx = q.x - pos.x, dz = q.z - pos.z, d = dx * dx + dz * dz; if (d > max * max) continue; if (cam) { view.sp.center.set(q.x, q.y + q.h / 2, q.z); view.sp.radius = q.h * .75; if (!view.box.intersectsSphere(view.sp)) continue; } q.d = Math.sqrt(d); if (q.d < cut + BAND) near.push(q); if (q.d > cut - BAND) far.push(q); }
    const by = (a, b) => a.d - b.d, mix = d => Math.max(0, Math.min(1, (d - cut + BAND) / (2 * BAND))); near.sort(by); far.sort(by); // nearest first, so that hidden ones cost little
    near.forEach((q, i) => this.put(0, i, q, 1 - mix(q.d))); far.forEach((q, i) => { const t = mix(q.d), out = Math.min(1, (max - q.d) / 40); this.put(1, i, q, t < 1 ? -t : out); }); this.show(0, near.length); this.show(1, far.length);
  }
}
// Has the camera moved enough to choose again? Call once per picture, before the groves.
export function look(pos, cam) {
  if (!cam) return true; view.dir.set(0, 0, -1).transformDirection(cam.matrixWorld); if (view.pos.distanceToSquared(pos) < 2.2 && view.dir.dot(view.was) > .9988 && view.fov === cam.fov) return false;
  view.pos.copy(pos); view.was.copy(view.dir); view.fov = cam.fov; view.p.copy(cam.projectionMatrix); view.p.elements[0] *= .9; view.p.elements[5] *= .9; view.m.copy(cam.matrixWorld).invert().premultiply(view.p); view.box.setFromProjectionMatrix(view.m); return true;
}
