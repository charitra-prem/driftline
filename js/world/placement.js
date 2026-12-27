// Who stands where. Everything that stands on the ground is registered here before it is built, so that nothing ends up on the road,
// under a bridge that is too low for it, or inside something else. Fixed things come first (gates, signs, supports, lamps), then stands and houses, then trees.
// test/clip.mjs checks the finished world against this list and against the real shapes.
import { Solids } from '../solids.js';
import { section, reach } from '../track.js';

const CELL = 24, UP = 5.6; // UP: free height above the road
export class Placement {
  constructor(path, land) {
    this.path = path; this.land = land; this.items = []; this.grid = new Map(); this.road = new Map(); this.solids = new Solids(); // what the car can't drive through (js/solids.js)
    path.S.forEach((o, i) => { // how far the road reaches to each side as seen from above, and how high its walls are
      const e = {}; for (const sd of [-1, 1]) { const [x, y] = section(o, sd * reach(o, sd)); e[sd] = [Math.abs(x) + (o.lip?.[sd] ? 1.2 : 0), Math.max(0, y)]; }
      const q = { o, e, i }, R = Math.max(e[-1][0], e[1][0]) + 2; this.each(o.x, o.z, R, k => { let a = this.road.get(k); if (!a) this.road.set(k, a = []); a.push(q); });
    });
  }
  each(x, z, r, f) { for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) f(a * 8192 + b); }
  // Does an upright cylinder at (x, z) from height y0 to y1 stay clear of the road and of the space cars need above it?
  offRoad(x, z, r, y0, y1, keep = 0) {
    const list = []; this.each(x, z, 0, k => { const a = this.road.get(k); if (a) list.push(a); }); const R = r + keep; if (R > 1) this.each(x, z, R, k => { const a = this.road.get(k); if (a && !list.includes(a)) list.push(a); });
    for (const a of list) for (const { o, e } of a) {
      const dx = x - o.x, dz = z - o.z, fl = Math.hypot(o.f[0], o.f[2]) || 1e-3;
      if (o.loop && o.u[1] < .8) { // inside or on a loop: keep out altogether
        const L = Math.hypot(dx * o.r[0] + dz * o.r[2]), A = Math.sqrt(Math.max(0, dx * dx + dz * dz - L * L)); if (L < o.w / 2 + 1.5 + R && A < 2 + R && y0 < o.y + 3) return false; continue;
      }
      const al = (dx * o.f[0] + dz * o.f[2]) / fl; if (Math.abs(al) > 1.1 + R) continue; const rx = -o.f[2] / fl, rz = o.f[0] / fl, lat = dx * rx + dz * rz, [w, h] = e[lat < 0 ? -1 : 1], c = Math.abs(o.r[0] * rx + o.r[2] * rz); if (Math.abs(lat) > (o.lip ? w : w * c + .1) + R) continue;
      const lean = Math.abs(o.r[1]) * w, lo = o.y - lean - (o.gap ? 8 : 2.2), hi = o.y + lean + h + (o.gap ? 10 : UP); if (y1 > lo && y0 < hi) return false;
    }
    return true;
  }
  // Is this one point clear of the space right above every road? For things that hang or lean, like strings of lights and braces.
  air(x, y, z) {
    let ok = true; this.each(x, z, 0, k => { for (const { o } of this.road.get(k) || []) { const d = [x - o.x, y - o.y, z - o.z], f = d[0] * o.f[0] + d[1] * o.f[1] + d[2] * o.f[2]; if (Math.abs(f) > 1.3) continue; const u = d[0] * o.r[0] + d[1] * o.r[1] + d[2] * o.r[2], v = d[0] * o.u[0] + d[1] * o.u[1] + d[2] * o.u[2]; if (v > -.2 && v < 4.8 && Math.abs(u) < o.w / 2 + .1) { ok = false; return; } } }); return ok;
  }
  airLine(a, b, r = 0) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])) + 1; for (let i = 0; i <= n; i++) { const p = [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * i / n); if (!this.air(...p) || (r && (!this.air(p[0] + r, p[1], p[2]) || !this.air(p[0] - r, p[1], p[2]) || !this.air(p[0], p[1], p[2] + r) || !this.air(p[0], p[1], p[2] - r)))) return false; } return true; }
  static apart(p, q) { // 2D separating axes for two rounded boxes; positive when they are apart
    const dx = q.x - p.x, dz = q.z - p.z; let best = Math.hypot(dx, dz) - Math.hypot(p.a, p.b) - Math.hypot(q.a, q.b) - p.r - q.r; if (p.a + p.b + q.a + q.b === 0) return best;
    const ax = [[p.ux, p.uz], [-p.uz, p.ux], [q.ux, q.uz], [-q.uz, q.ux]]; if (!(p.a + p.b) || !(q.a + q.b)) { const [B, C] = p.a + p.b ? [p, q] : [q, p], ex = C.x - B.x, ez = C.z - B.z, u = Math.abs(ex * B.ux + ez * B.uz) - B.a, v = Math.abs(-ex * B.uz + ez * B.ux) - B.b; return Math.hypot(Math.max(0, u), Math.max(0, v)) + Math.min(0, Math.max(u, v)) - p.r - q.r; }
    for (const [x, z] of ax) { const s = i => i.a * Math.abs(i.ux * x + i.uz * z) + i.b * Math.abs(-i.uz * x + i.ux * z) + i.r; best = Math.max(best, Math.abs(dx * x + dz * z) - s(p) - s(q)); } return best;
  }
  hits(it, gap = 0) { const seen = new Set(), out = []; this.each(it.x, it.z, Math.hypot(it.a, it.b) + it.r + gap, k => { for (const q of this.grid.get(k) || []) { if (seen.has(q)) continue; seen.add(q); if (q.y1 <= it.y0 || q.y0 >= it.y1 || (it.set && q.set === it.set)) continue; const soft = it.soft && q.soft; // two trees may touch with their outer twigs
    if (Placement.apart(soft ? { ...it, r: it.soft } : it, soft ? { ...q, r: q.soft } : q) < gap) out.push(q); } }); return out; }
  put(it) { this.items.push(it); this.each(it.x, it.z, Math.hypot(it.a, it.b) + it.r, k => { let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(it); }); return it; }
  // o: `soft` radius counted against other plants, `set` a group whose parts may touch, `keep` extra distance to the road, `gap` to other things
  make(name, x, z, r, y0, y1, o = {}) { return { name, x, z, r, y0, y1, a: 0, b: 0, ux: 1, uz: 0, soft: o.soft || 0, set: o.set }; }
  take(name, x, z, r, y0, y1, o) { return this.put(this.make(name, x, z, r, y0, y1, o)); }
  free(x, z, r, y0, y1, o = {}) { return this.offRoad(x, z, r, y0, y1, o.keep) && !this.hits(this.make('', x, z, r, y0, y1, o), o.gap).length; }
  // take the spot if it is free, and say whether it was
  try(name, x, z, r, y0, y1, o = {}) { if (!this.free(x, z, r, y0, y1, o)) return false; this.take(name, x, z, r, y0, y1, o); return true; }
  // a box: middle, direction of its length, half length and half depth
  box(name, x, z, ux, uz, a, b, y0, y1, o = {}) { const l = Math.hypot(ux, uz) || 1; return { ...this.make(name, x, z, 0, y0, y1, o), a, b, ux: ux / l, uz: uz / l }; }
  boxFree(it, o = {}) {
    const n = Math.max(1, Math.ceil(it.a / 1.5)), m = Math.max(1, Math.ceil(it.b / 1.5)); for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) { const p = i / n * it.a, q = j / m * it.b; if (!this.offRoad(it.x + it.ux * p - it.uz * q, it.z + it.uz * p + it.ux * q, .2, it.y0, it.y1, o.keep)) return false; } return !this.hits(it, o.gap).length;
  }
  tryBox(it, o) { if (!this.boxFree(it, o)) return false; this.put(it); return true; }
}
