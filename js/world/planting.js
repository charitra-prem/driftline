// Trees, rocks and grass.
import { Geo, THREE, lin, mat, rng, solidFS, solidVS } from '../gfx.js';
import { LITE, SMALL, ULTRA } from '../quality.js';
import { Grove } from './grove.js';
import { bankTop } from './land.js';
import { Lawn } from './lawn.js';
import { Scatter } from './scatter.js';
import { mix } from './util.js';

function blob(g, c, r, col, seed, sub = 2, squash = 0.85) {
  const ic = new THREE.IcosahedronGeometry(1, sub), p = ic.attributes.position, nz = rng(seed), o1 = nz() * 9, o2 = nz() * 9, k0 = g.count, map = new Map(); const idx = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`; let v = map.get(key); if (v === undefined) { const b = 1 + 0.13 * Math.sin(x * 5 + o1) * Math.sin(y * 6 + o2) + 0.09 * Math.sin(z * 7 + o1 * 2); const t = 0.5 + 0.5 * y, sh = 0.5 + 0.62 * t; v = g.v(c[0] + x * r * b, c[1] + y * r * b * squash, c[2] + z * r * b, x, y, z, col.map(q => q * sh), [0.15, 0.03, 0]); map.set(key, v); } idx.push(v); }
  for (const i of idx) g.i.push(i); void k0;
}
function treeGeos(lod) {
  const tr = lin('#6d4a30'), wh = [1, 1, 1], s = lod ? 1 : 2, A = new Geo(), B = new Geo(), seg = lod ? 5 : 8;
  A.tube([[0, -1, 0], [0.1, 2, 0], [0.25, 4.2, 0.1]], [0.42, 0.3, 0.2], tr.map(v => v), [0.15, 0.03, 0], seg);
  if (!lod) { A.tube([[0.1, 2.4, 0], [1.3, 4, 0.5]], [0.17, 0.1], tr, [0.15, 0.03, 0], 5); A.tube([[0.1, 2.8, 0], [-1.2, 4.2, -0.4]], [0.17, 0.1], tr, [0.15, 0.03, 0], 5); }
  const bl = lod ? [[0.1, 5.4, 0, 2.7]] : [[0.2, 6.2, 0, 2.1], [1.7, 4.9, 0.6, 1.65], [-1.5, 5, -0.5, 1.75], [0.2, 4.8, -1.7, 1.55], [-0.3, 5, 1.7, 1.6]]; bl.forEach((b, i) => blob(A, b, b[3], wh, i + 3, s));
  B.tube([[0, -1, 0], [0, 2.4, 0]], [0.32, 0.24], tr, [0.15, 0.03, 0], seg);
  const tiers = lod ? 3 : 5, sg = lod ? 7 : 12; for (let t = 0; t < tiers; t++) { const f = t / tiers, y = 1.5 + f * 7.2, r = 2.35 * (1 - f * 0.78), h = 3.4 * (1 - f * 0.35), k = B.count; for (let j = 0; j <= sg; j++) { const a = j / sg * 6.283 + t, w = lod ? 1 : 1 + 0.12 * (j & 1 ? 1 : -1), c = Math.cos(a), d = Math.sin(a); B.v(c * r * w, y - (j & 1 && !lod ? 0.35 : 0), d * r * w, c * 0.85, 0.45, d * 0.85, [0.62 + 0.3 * f, 0.62 + 0.3 * f, 0.62 + 0.3 * f], [0.15, 0.03, 0]); B.v(c * 0.06, y + h, d * 0.06, c * 0.5, 0.85, d * 0.5, [1.12, 1.12, 1.12], [0.15, 0.03, 0]); if (j) { const q = k + j * 2; B.i.push(q - 2, q - 1, q, q, q - 1, q + 1); } } }
  return [A.build(), B.build()];
}
// Grass on everything that is not too steep, within some 20 m of the road. Looked at metre by metre, then filled with tufts, the densest where cars pass
function grass(path, land, group, place, w) {
  const { S, N } = path, r = rng(77), lawn = new Lawn(land.look, w.flowers, w.straw), seen = new Set(), C = 1.25, near = LITE ? 11 : 13, reach = LITE ? 22 : 26, steep = (x, z, h) => Math.max(Math.abs(land.h(x + 1, z) - h), Math.abs(land.h(x, z + 1) - h));
  for (let i = 0; i < N; i++) {
    const o = S[i]; if (o.gap || o.loop) continue;
    for (const sd of [-1, 1]) for (let e = .5; e < reach; e += C * .7) {
      const d = o.w / 2 + e, i0 = Math.round((o.x + o.r[0] * sd * d) / C), j0 = Math.round((o.z + o.r[2] * sd * d) / C), k = i0 * 65536 + j0; if (seen.has(k)) continue; seen.add(k);
      const x = i0 * C, z = j0 * C, h = land.h(x, z), out = Math.max(e - .4, .1); if (h < 2.4 || o.y - h > 14 || steep(x, z, h) > 1.7 || !place.offRoad(x, z, .3, h, h + .5) || place.hits(place.make('', x, z, .3, h, h + .5)).some(q => !/tree|bush/.test(q.name)) || !place.air(x, h + .9, z)) continue;
      const many = w.grass * (LITE ? 1 : SMALL ? 1.1 : ULTRA ? 1.9 : .8) * C * C * (.55 + .9 * Math.max(0, Math.min(1, .5 + 1.4 * land.nz.fbm(x * .06, z * .06, 2)))) * Math.min(1, .35 + out * .5) * Math.min(1, (reach + 2 - out) / 8);
      for (const [q, k] of out < near ? [[0, .9], [1, 1.1], [2, 1.7], [3, 2.6]] : [[0, .9], [1, 1.1]]) for (let n = many * k + r(); n >= 1; n--) { const u = x + (r() - .5) * C, v = z + (r() - .5) * C, side = ((u - o.x) * o.r[0] + (v - o.z) * o.r[2]) * sd - o.w / 2; if (side > .5) lawn.add(u, Math.max(land.h(u, v), bankTop(land, o, sd, side)), v, q); }
    }
  }
  lawn.build(group, 15); return lawn;
}
// The new look: scanned trees, bushes, boulders and thin grass
function scanned(path, land, def, group, place, kit, firs = [], extra = []) {
  const r = rng((def.seed || 7) * 31), { S, N } = path, E = land.ext * 0.9, w = kit.woods, out = [], [t0, t1] = w.tint, steep = (x, z, h) => Math.abs(land.h(x + 3, z) - h) + Math.abs(land.h(x, z + 3) - h);
  const tint = () => { const t = r(), b = .82 + r() * .36; return t0.map((v, i) => mix(v, t1[i], t) * b); }, groves = {}; for (const [k, t] of Object.entries(kit.trees)) groves[k] = new Grove(k === 'bush' ? 'bush' : 'tree', t.real ? [t.real, t.near, t.farther] : [t.near, t.farther], t.real ? [48, 170] : [k === 'bush' ? 45 : ULTRA ? 130 : 66], k === 'bush' ? 420 : 1700, t.height);
  // solid for the car: the trunk, and the whole crown where its branches start low
  const stems = {}, stem = k => stems[k] ??= (() => { const a = kit.trees[k].trunk?.attributes.position; let R = .22; if (a) for (let i = 0; i < a.count; i++) if (a.getY(i) > .3 && a.getY(i) < 5) R = Math.max(R, Math.hypot(a.getX(i), a.getZ(i))); return R; })(); // how far the lowest 5 m of a trunk reach, leaning or forked
  const trunk = (k, x, z, h, s, sy) => { const t = kit.trees[k], top = h + t.height * sy; if (t.slices) { for (const [a, b, R] of t.slices) place.solids.post(x, z, R * s, h + a * sy, h + b * sy, 'tree'); return; } if (k === 'bush') return place.solids.post(x, z, t.wide * s * .75, h - 3, h + t.height * sy * .85, 'bush'); place.solids.post(x, z, stem(k) * s, h - 3, h + 5 * sy, 'tree'); place.solids.post(x, z, Math.max(.22, t.height * .045) * s, h + 5 * sy, top, 'tree'); const low = t.low * sy; place.solids.post(x, z, t.wide * s * (t.firm || (low < 1.8 ? .6 : .57)), low < 1.8 ? h - 3 : h + low, top - t.height * sy * .2, 'tree'); };
  const plant = (k, x, z, h, s) => { const t = kit.trees[k], R = t.wide * s, sy = s * (.9 + r() * .22); if (!place.try(k === 'bush' ? 'bush' : 'tree', x, z, R, h - .5, h + t.height * sy, { soft: R * (k === 'bush' ? .55 : .62), keep: k === 'bush' ? 1.5 : 2.5 })) return false; trunk(k, x, z, h, s, sy); groves[k].add(x, h - .12 * s, z, r() * 6.283, s, sy, tint()); return true; };
  const pick = x => { let a = x; for (const [k, v] of Object.entries(w.trees)) if ((a -= v[0]) < 0) return k; return Object.keys(w.trees)[0]; };
  for (const [x, y, z, turn, s] of firs) { trunk('fir', x, z, y, s, s); groves.fir.add(x, y, z, turn, s, s, [.44, .68, .60]); } // the decorated ones; js/decor.js found their places and hangs the lights
  for (const [k, x, y, z, turn, s] of extra) groves[k].add(x, y, z, turn, s, s, tint()); // on the floating islands of js/world/jungle.js
  for (let n = 0, tries = 0; n < w.n && tries < (ULTRA ? 90000 : 40000); tries++) {
    const by = r() < (w.close || .45), o = S[(r() * N) | 0], q = (o.w / 2 + 10 + r() ** (w.close ? 2 : 1.3) * 110) * (r() < .5 ? -1 : 1), x = by ? o.x + o.r[0] * q : land.cx + (r() * 2 - 1) * E, z = by ? o.z + o.r[2] * q : land.cz + (r() * 2 - 1) * E, d = land.nearRoad(x, z), h = land.h(x, z); if (d < 9 || h < 2.6 || steep(x, z, h) > (ULTRA ? 5 : 2.6)) continue;
    if (land.nz.fbm(x * 0.012, z * 0.012, 3) < -(ULTRA ? .20 : .02) + r() * 0.12 - (d < 40 ? 0.10 : 0)) continue; const k = pick((r() + Math.max(0, Math.min(1, .5 + land.nz.n(x * .009 + 50, z * .009) * 1.6))) / 2), [, a, b] = w.trees[k]; if (plant(k, x, z, h, a + r() ** 1.4 * (b - a))) n++; // woods of one kind that run into each other
  }
  for (const [k, [want, a, b]] of Object.entries(w.under)) for (let n = 0, tries = 0; n < want && tries < 30000; tries++) {
    const near = r() < .55, o = S[(r() * N) | 0], q = (o.w / 2 + 9 + r() * 38) * (r() < .5 ? -1 : 1), x = near ? o.x + o.r[0] * q : land.cx + (r() * 2 - 1) * E, z = near ? o.z + o.r[2] * q : land.cz + (r() * 2 - 1) * E, h = land.h(x, z); if (h < 2.4 || land.nearRoad(x, z) < 8 || steep(x, z, h) > 3.4 || land.nz.fbm(x * .03 + 9, z * .03, 2) < -.05 + r() * .2) continue; if (plant(k, x, z, h, a + r() * (b - a))) n++;
  }
  // the woods on the hills behind, far enough from the road that nobody drives there
  if (w.hills) for (let n = 0, tries = 0; n < w.hills && tries < w.hills * 6; tries++) {
    const a = r() * 6.283, R = land.half * .4 + r() ** 1.35 * 1400, x = land.cx + Math.cos(a) * R, z = land.cz + Math.sin(a) * R, d = land.nearRoad(x, z); if (d < 34) continue; const h = land.h(x, z); if (h < 5 || steep(x, z, h) > 6) continue; if (land.nz.fbm(x * .0052 + 7, z * .0052, 4) < -.24 + r() * .14) continue;
    const con = land.nz.fbm(x * .004 + 30, z * .004, 3) + (r() - .5) * .5 > -.08, k = con ? (r() < .7 ? 'spruce' : 'fir') : r() < .5 ? 'oak' : 'ash', s = con ? .8 + r() * .8 : .6 + r() * .55; groves[k].add(x, h - .3, z, r() * 6.283, s, s * (.85 + r() * .3), tint().map(v => v * .72)); n++;
  }
  const stones = kit.rocks.map(t => new Grove('rock', [t.near, t.farther], [55], 700, t.height));
  for (let n = 0, tries = 0; n < (w.bare ? 0 : 520) && tries < 24000; tries++) {
    const x = land.cx + (r() * 2 - 1) * E, z = land.cz + (r() * 2 - 1) * E, h = land.h(x, z); if (h < -2 || land.nearRoad(x, z) < 10) continue; const sl = steep(x, z, h); if (sl < 1.8 && r() > .10 && !(h < 2.6 && r() < .4)) continue;
    const k = (r() * 3) | 0, t = kit.rocks[k], s = .5 + r() ** 3 * 2.6, sy = s * (.7 + r() * .5); if (!place.try('rock', x, z, t.wide * s, h - s, h + t.height * sy, { soft: t.wide * s * .7, keep: 1.5 })) continue; place.solids.post(x, z, t.wide * s, h - 3, h + t.height * sy * .95 - .22 * s, 'rock'); stones[k].add(x, h - .22 * s - sl * .12 * s, z, r() * 6.283, s, sy, (w.rock || [1, 1, 1]).map(v => v * (.85 + r() * .25))); n++;
  }
  for (const g of [...Object.values(groves), ...stones]) { g.build(group, 12); out.push(g); }
  if (def.tufts !== false && w.grass) out.push(grass(path, land, group, place, w));
  return out;
}
export function planting(path, land, th, def, group, place, kit, firs, extra) {
  if (kit) return scanned(path, land, def, group, place, kit, firs, extra);
  const r = rng((def.seed || 7) * 31), { S, N } = path, scat = [], leaf = th.trees.leaf.map(h => lin(h));
  const lm = mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { SWAY: '.0022', LEAF: 1 } }), near = treeGeos(0), far = treeGeos(1);
  const kinds = [0, 1].map(i => new Scatter([near[i], far[i]], lm, 150, 165, 1500)); let n = 0, tries = 0; const E = land.ext * 0.9;
  while (n < th.trees.n && tries++ < 40000) {
    const x = land.cx + (r() * 2 - 1) * E, z = land.cz + (r() * 2 - 1) * E, d = land.nearRoad(x, z); if (d < 10) continue; const h = land.h(x, z); if (h < 2.6) continue; const sl = Math.abs(land.h(x + 3, z) - h) + Math.abs(land.h(x, z + 3) - h); if (sl > 2.6) continue;
    const cl = land.nz.fbm(x * 0.012, z * 0.012, 3); if (cl < -0.02 + r() * 0.12 - (d < 40 ? 0.12 : 0)) continue; const k = r() + land.nz.n(x * 0.008 + 50, z * 0.008) * 0.6 < th.trees.kinds[0] ? 0 : 1, s = 0.75 + r() * 0.75, R = (k ? 2.5 : 3.4) * s; if (!place.try('tree', x, z, R, h - .5, h + 11 * s, { soft: R * .7, keep: 1 })) continue; const a = leaf[(r() * 3) | 0], b = leaf[(r() * 3) | 0], t = r(); place.solids.post(x, z, .45 * s, h - 3, h + 11 * s, 'tree'); if (k) place.solids.post(x, z, 1.5 * s, h - 3, h + 5 * s, 'tree'); kinds[k].add(x, h - 0.2, z, r() * 6.3, s, a.map((v, i) => mix(v, b[i], t) * (0.85 + r() * 0.3)), s * (0.85 + r() * 0.4)); n++;
  }
  kinds.forEach(k => k.build(group, 12, 'tree')); scat.push(...kinds);
  // rocks
  const rg = new Geo(), rl = new Geo(); for (const [g, sb] of [[rg, 2], [rl, 1]]) { const ic = new THREE.IcosahedronGeometry(1, sb), p = ic.attributes.position; const V = []; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const b = 0.8 + 0.28 * Math.round(2 * Math.sin(x * 3 + 1) * Math.cos(z * 3.3)) / 2 + 0.12 * Math.sin(y * 5 + x * 2); V.push([x * b, y * b * 0.8, z * b]); } for (let i = 0; i < V.length; i += 3) { const e = V[i + 1].map((q, k) => q - V[i][k]), f = V[i + 2].map((q, k) => q - V[i][k]); let nn = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...nn) || 1; nn = nn.map(q => q / l); for (let k = 0; k < 3; k++) g.i.push(g.v(...V[i + k], ...nn, [1, 1, 1].map(q => q * (0.8 + 0.25 * nn[1])), [0.2, 0.03, 0])); } }
  const rm = mat({ vs: solidVS, fs: solidFS, vertexColors: true }), rocks = new Scatter([rg.build(), rl.build()], rm, 170, 130, 900), rc = lin(th.cliff[0]).map((v, i) => mix(v, lin(th.cliff[1])[i], 0.4)); n = 0; tries = 0;
  while (n < 420 && tries++ < 20000) { const x = land.cx + (r() * 2 - 1) * E, z = land.cz + (r() * 2 - 1) * E, d = land.nearRoad(x, z); if (d < 10) continue; const h = land.h(x, z); if (h < -2.5) continue; const sl = Math.abs(land.h(x + 3, z) - h) + Math.abs(land.h(x, z + 3) - h); if (sl < 1.8 && r() > 0.06 && !(h < 2.5 && r() < 0.3)) continue; const s = 0.7 + r() * r() * 4.2; if (!place.try('rock', x, z, s * 1.15, h - s, h + s, { soft: s * .8, keep: 1 })) continue; place.solids.post(x, z, s * .9, h - 3, h + s * .6, 'rock'); rocks.add(x, h - s * 0.25, z, r() * 6, s, rc.map(v => v * (0.8 + r() * 0.4)), s * (0.6 + r() * 0.6), r() * 0.6); n++; }
  rocks.build(group, 11, 'rock'); scat.push(rocks);
  // grass tufts beside the road
  if (def.tufts !== false) {
    const tg = new Geo(); for (let b = 0; b < 7; b++) { const a = b * 2.4, R = 0.1 + 0.3 * (b % 3) / 2, x = Math.cos(a) * R, z = Math.sin(a) * R, w = 0.055, H = 0.5 + 0.35 * ((b * 37) % 10) / 10, lx = Math.cos(a) * 0.24, lz = Math.sin(a) * 0.24, px = -Math.sin(a) * w, pz = Math.cos(a) * w, k = tg.count; tg.v(x - px, -0.1, z - pz, 0, 1, 0, [0.5, 0.5, 0.5], [0.1, 0.02, 0]); tg.v(x + px, -0.1, z + pz, 0, 1, 0, [0.5, 0.5, 0.5], [0.1, 0.02, 0]); tg.v(x + lx, H, z + lz, 0, 1, 0, [1.35, 1.35, 1.35], [0.1, 0.02, 0]); tg.i.push(k, k + 1, k + 2); }
    const tm = mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { SWAY: '.12' }, side: THREE.DoubleSide }), tufts = new Scatter([tg.build()], tm, 40, 0, 95), gc = th.grass.map(h => lin(h));
    for (let i = 0; i < N; i++) { const o = S[i]; if (o.gap || o.loop) continue; for (let k = 0; k < 14; k++) { const sd = r() < 0.5 ? -1 : 1, d = o.w / 2 + 1 + r() * r() * 24, x = o.x + o.r[0] * sd * d + (r() - 0.5) * 2, z = o.z + o.r[2] * sd * d + (r() - 0.5) * 2, h = land.h(x, z); if (h < 2.6 || o.y - h > 9 || land.nearRoad(x, z) < 0.6 || !place.free(x, z, .9, h, h + .8) || !place.airLine([x, h + .6, z], [x, h + 1.7, z], 1.25)) continue; const sl = Math.abs(land.h(x + 2, z) - h) + Math.abs(land.h(x, z + 2) - h); if (sl > 1.7) continue; const s = 0.8 + r() * 1.1, g = gc[(r() * 3) | 0]; tufts.add(x, h, z, r() * 6, s, g.map(v => v * (0.9 + 0.4 * r()))); } }
    tufts.noShadow = true; const sub = new THREE.Group(); sub.userData.noShadow = true; tufts.build(sub, 13, 'grass'); group.add(sub); scat.push(tufts);
  }
  return scat;
}
