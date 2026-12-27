// Trees, rocks and grass.
import { Geo, THREE, lin, mat, rng, solidFS, solidVS } from '../gfx.js';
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
export function planting(path, land, th, def, group) {
  const r = rng((def.seed || 7) * 31), { S, N } = path, scat = [], leaf = th.trees.leaf.map(h => lin(h));
  const lm = mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { SWAY: '.0022', LEAF: 1 } }), near = treeGeos(0), far = treeGeos(1);
  const kinds = [0, 1].map(i => new Scatter([near[i], far[i]], lm, 150, 165, 1500)); let n = 0, tries = 0; const E = land.ext * 0.9;
  while (n < th.trees.n && tries++ < 40000) {
    const x = land.cx + (r() * 2 - 1) * E, z = land.cz + (r() * 2 - 1) * E, d = land.nearRoad(x, z); if (d < 9) continue; const h = land.h(x, z); if (h < 2.6) continue; const sl = Math.abs(land.h(x + 3, z) - h) + Math.abs(land.h(x, z + 3) - h); if (sl > 2.6) continue;
    const cl = land.nz.fbm(x * 0.012, z * 0.012, 3); if (cl < -0.02 + r() * 0.12 - (d < 40 ? 0.12 : 0)) continue; const k = r() + land.nz.n(x * 0.008 + 50, z * 0.008) * 0.6 < th.trees.kinds[0] ? 0 : 1, s = 0.75 + r() * 0.75, a = leaf[(r() * 3) | 0], b = leaf[(r() * 3) | 0], t = r(); kinds[k].add(x, h - 0.2, z, r() * 6.3, s, a.map((v, i) => mix(v, b[i], t) * (0.85 + r() * 0.3)), s * (0.85 + r() * 0.4)); n++;
  }
  kinds.forEach(k => k.build(group, 12)); scat.push(...kinds);
  // rocks
  const rg = new Geo(), rl = new Geo(); for (const [g, sb] of [[rg, 2], [rl, 1]]) { const ic = new THREE.IcosahedronGeometry(1, sb), p = ic.attributes.position; const V = []; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const b = 0.8 + 0.28 * Math.round(2 * Math.sin(x * 3 + 1) * Math.cos(z * 3.3)) / 2 + 0.12 * Math.sin(y * 5 + x * 2); V.push([x * b, y * b * 0.8, z * b]); } for (let i = 0; i < V.length; i += 3) { const e = V[i + 1].map((q, k) => q - V[i][k]), f = V[i + 2].map((q, k) => q - V[i][k]); let nn = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...nn) || 1; nn = nn.map(q => q / l); for (let k = 0; k < 3; k++) g.i.push(g.v(...V[i + k], ...nn, [1, 1, 1].map(q => q * (0.8 + 0.25 * nn[1])), [0.2, 0.03, 0])); } }
  const rm = mat({ vs: solidVS, fs: solidFS, vertexColors: true }), rocks = new Scatter([rg.build(), rl.build()], rm, 170, 130, 900), rc = lin(th.cliff[0]).map((v, i) => mix(v, lin(th.cliff[1])[i], 0.4)); n = 0; tries = 0;
  while (n < 420 && tries++ < 20000) { const x = land.cx + (r() * 2 - 1) * E, z = land.cz + (r() * 2 - 1) * E, d = land.nearRoad(x, z); if (d < 8) continue; const h = land.h(x, z); if (h < -2.5) continue; const sl = Math.abs(land.h(x + 3, z) - h) + Math.abs(land.h(x, z + 3) - h); if (sl < 1.8 && r() > 0.06 && !(h < 2.5 && r() < 0.3)) continue; const s = 0.7 + r() * r() * 4.2; rocks.add(x, h - s * 0.25, z, r() * 6, s, rc.map(v => v * (0.8 + r() * 0.4)), s * (0.6 + r() * 0.6), r() * 0.6); n++; }
  rocks.build(group, 11); scat.push(rocks);
  // grass tufts beside the road
  if (def.tufts !== false) {
    const tg = new Geo(); for (let b = 0; b < 7; b++) { const a = b * 2.4, R = 0.1 + 0.3 * (b % 3) / 2, x = Math.cos(a) * R, z = Math.sin(a) * R, w = 0.055, H = 0.5 + 0.35 * ((b * 37) % 10) / 10, lx = Math.cos(a) * 0.24, lz = Math.sin(a) * 0.24, px = -Math.sin(a) * w, pz = Math.cos(a) * w, k = tg.count; tg.v(x - px, -0.1, z - pz, 0, 1, 0, [0.5, 0.5, 0.5], [0.1, 0.02, 0]); tg.v(x + px, -0.1, z + pz, 0, 1, 0, [0.5, 0.5, 0.5], [0.1, 0.02, 0]); tg.v(x + lx, H, z + lz, 0, 1, 0, [1.35, 1.35, 1.35], [0.1, 0.02, 0]); tg.i.push(k, k + 1, k + 2); }
    const tm = mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { SWAY: '.12' }, side: THREE.DoubleSide }), tufts = new Scatter([tg.build()], tm, 40, 0, 95), gc = th.grass.map(h => lin(h));
    for (let i = 0; i < N; i++) { const o = S[i]; if (o.gap || o.loop) continue; for (let k = 0; k < 14; k++) { const sd = r() < 0.5 ? -1 : 1, d = o.w / 2 + 1 + r() * r() * 24, x = o.x + o.r[0] * sd * d + (r() - 0.5) * 2, z = o.z + o.r[2] * sd * d + (r() - 0.5) * 2, h = land.h(x, z); if (h < 2.6 || o.y - h > 9 || land.nearRoad(x, z) < 0.6) continue; const sl = Math.abs(land.h(x + 2, z) - h) + Math.abs(land.h(x, z + 2) - h); if (sl > 1.7) continue; const s = 0.8 + r() * 1.1, g = gc[(r() * 3) | 0]; tufts.add(x, h, z, r() * 6, s, g.map(v => v * (0.9 + 0.4 * r()))); } }
    tufts.noShadow = true; const sub = new THREE.Group(); sub.userData.noShadow = true; tufts.build(sub, 13); group.add(sub); scat.push(tufts);
  }
  return scat;
}
