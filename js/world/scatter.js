// Many copies of one thing, split into tiles so that near ones are detailed and far ones simple.
import { THREE } from '../gfx.js';
import { M4, V3 } from './util.js';

const _m = new M4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _p = new V3(), _c = new THREE.Color();
export class Scatter { // instances split into tiles, near tiles use the detailed mesh
  constructor(geos, mats, tile, lodDist, maxDist) { this.geos = geos; this.mats = mats; this.tile = tile; this.lodDist = lodDist; this.maxDist = maxDist; this.t = new Map(); this.list = []; }
  add(x, y, z, ry, s, col, sy = s, tilt = 0) { const k = Math.floor(x / this.tile) + ',' + Math.floor(z / this.tile); let a = this.t.get(k); if (!a) this.t.set(k, a = []); _e.set(tilt, ry, tilt * 0.6); a.push({ m: new M4().compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(s, sy, s)), c: col }); }
  build(group, order, solid = '') { // solid: what these are, for test/clip.mjs
    for (const a of this.t.values()) { const e = { c: new V3(), me: [] }; for (const o of a) e.c.add(_p.setFromMatrixPosition(o.m)); e.c.multiplyScalar(1 / a.length); this.geos.forEach((g, l) => { const me = new THREE.InstancedMesh(g, this.mats, a.length); a.forEach((o, i) => { me.setMatrixAt(i, o.m); me.setColorAt(i, _c.setRGB(...o.c)); }); me.computeBoundingSphere(); me.renderOrder = order; me.userData.solid = solid; me.visible = l === this.geos.length - 1; group.add(me); e.me.push(me); }); this.list.push(e); }
  }
  update(cam) { for (const e of this.list) { const d = Math.hypot(e.c.x - cam.x, e.c.z - cam.z), l = d < this.lodDist ? 0 : 1; e.me.forEach((m, i) => { m.visible = d < this.maxDist && (e.me.length === 1 || i === l); }); } }
}
