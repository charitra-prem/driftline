// Festive scenery: strings of bulbs over the road, candy canes, decorated trees, cabins and presents for Christmas tracks,
// tents, garlands and a big wheel for fairground tracks. A theme switches it on with `decor`.
import { THREE, mat, solidVS, solidFS, Geo, lin, rng } from './gfx.js';
import { reach, section } from './track.js';
import { skin } from './world/skin.js';
const PL = [0.3, 0.04, 0], mix = (a, b, t) => a + (b - a) * t;
const LAMP_GAP = 13; // samples between light arches

// samples that carry a light arch, and how brightly each sample of road is lit by them
export function lampRows(path, th) {
  const { S, N } = path, rows = [], glow = new Float32Array(N); if (!th.decor) return { rows, glow };
  for (let i = path.startI + 12; i < N - 4; i += LAMP_GAP) if (!S[i].gap && !S[i].loop && !S[i + 1].gap) rows.push(i);
  for (const i of rows) for (let d = -8; d <= 8; d++) if (S[i + d]) glow[i + d] = Math.max(glow[i + d], Math.exp(-d * d / 14));
  return { rows, glow };
}

function bulbGeo() { const g = new Geo(), ic = new THREE.OctahedronGeometry(1, 0).attributes.position; for (let i = 0; i < ic.count; i += 3) for (let k = 0; k < 3; k++) { const q = [ic.getX(i + k), ic.getY(i + k), ic.getZ(i + k)]; g.i.push(g.v(...q, ...q, [1, 1, 1], [0.6, 0.05, 1])); } return g.build(); }
function roundBulb() { const g = new Geo(), p = new THREE.IcosahedronGeometry(1, 0).attributes.position; for (let i = 0; i < p.count; i++) g.i.push(g.v(p.getX(i), p.getY(i), p.getZ(i), p.getX(i), p.getY(i), p.getZ(i), [1, 1, 1], [.6, .05, 1])); return g.build(); }
const OCT = new THREE.OctahedronGeometry(1, 0).attributes.position, spark = (g, c, r, col) => { for (let i = 0; i < OCT.count; i++) { const q = [OCT.getX(i), OCT.getY(i), OCT.getZ(i)]; g.i.push(g.v(c[0] + q[0] * r, c[1] + q[1] * r, c[2] + q[2] * r, ...q, col, [.6, .05, 1])); } }; // a tiny light of 8 triangles
function ball(g, c, r, col, m = PL, seg = 10) { const rows = Math.ceil(seg * 0.7); for (let i = 0; i <= rows; i++) for (let j = 0; j <= seg; j++) { const a = i / rows * Math.PI, b = j / seg * 6.2832, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; const v = g.v(c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r, ...n, col, m); if (i && j) g.i.push(v - seg - 2, v - seg - 1, v - 1, v - 1, v - seg - 1, v); } }
function cone(g, y0, y1, r0, r1, col, m = PL, seg = 14, wob = 0) { if (typeof col === 'function') { for (let j = 0; j < seg; j++) { const P = (q, r, y) => [Math.cos(q / seg * 6.2832) * r, y, Math.sin(q / seg * 6.2832) * r]; g.quad(P(j + 1, r0, y0), P(j, r0, y0), P(j, r1, y1), P(j + 1, r1, y1), col(j), m); } return; } const k = g.count, s = (r0 - r1) / (y1 - y0), l = Math.hypot(1, s); for (let j = 0; j <= seg; j++) { const a = j / seg * 6.2832, c = Math.cos(a), d = Math.sin(a), w = 1 + wob * (j & 1 ? 1 : -1), q = col; g.v(c * r0 * w, y0 - (wob && j & 1 ? r0 * 0.12 : 0), d * r0 * w, c / l, s / l, d / l, q, m); g.v(c * r1, y1, d * r1, c / l, s / l, d / l, q, m); if (j) { const v = k + j * 2; g.i.push(v - 2, v - 1, v, v, v - 1, v + 1); } } }

const BULBS = ['#ff3b2e', '#ffc53a', '#38d66b', '#3aa0ff', '#ff6ad0'].map(h => lin(h));
const GIFTS = ['#a31f1c', '#1f5138', '#c79a3a', '#ece4d4', '#274468'].map(h => lin(h));
function xmasTree(far) {
  const g = new Geo(), green = lin('#1f6b45'), snow = lin('#eef5ff'), n = far ? 3 : 6, seg = far ? 8 : 16;
  g.tube([[0, -1, 0], [0, 2, 0]], 0.35, lin('#5b3b26'), PL, 6);
  for (let t = 0; t < n; t++) { const f = t / n, y = 1.3 + f * 7.6, r = 3.1 * (1 - f * 0.85), h = 3.5 * (1 - f * 0.4); cone(g, y, y + h, r, 0.05, green.map(v => v * (0.75 + f * 0.6)), [0.15, 0.03, 0], seg, far ? 0 : 0.07); cone(g, y + h * 0.42, y + h + 0.05, r * 0.6, 0.04, snow, [0.3, 0.04, 0], seg, far ? 0 : 0.12); }
  const m = far ? 12 : 46; for (let i = 0; i < m; i++) { const f = i / m, y = 1.5 + f * 9, r = 3.15 * (1 - f * 0.93), a = i * 2.4; ball(g, [Math.cos(a) * r, y - 0.1, Math.sin(a) * r], far ? 0.3 : 0.17, BULBS[i % 5], [0.6, 0.05, 1], far ? 4 : 6); }
  for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 1.5708; g.tube([[0, 11.7, 0], [Math.cos(a) * 0.9, 11.7 + Math.sin(a) * 0.9, 0]], [0.28, 0.03], lin('#ffd76a'), [0.5, 0.05, 1], 5); }
  return g.build();
}
// lights for a scanned tree, wound around its real outline: the widest leaf in each direction and height
function treeLights(tree, n, r, pal) {
  const g = new Geo(), H = tree.height, A = 10, B = 16, out = new Float32Array(A * B), p = tree.leaves.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = ((Math.atan2(z, x) / 6.2832 + 1) % 1 * A) | 0, b = Math.max(0, Math.min(B - 1, y / H * B | 0)); out[b * A + a] = Math.max(out[b * A + a], Math.hypot(x, z)); }
  for (let i = 0; i < n; i++) { const f = 1 - Math.sqrt((i + .5) / n), y = H * (.10 + .84 * f), a = i * 2.39996, R = (out[Math.min(B - 1, y / H * B | 0) * A + ((a / 6.2832 % 1) * A | 0)] || .3) * .9; spark(g, [Math.cos(a) * R, y, Math.sin(a) * R], r, pal[i % pal.length]); }
  for (const t of [0, Math.PI / 2]) for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 1.5708, c = Math.cos(a) * Math.cos(t), d = Math.cos(a) * Math.sin(t); g.tube([[0, H + .1, 0], [c * .75, H + .1 + Math.sin(a) * .75, d * .75]], [.17, .02], lin('#ffdf9a'), [.5, .05, 1], 4); }
  return g.build();
}
function cane() { const g = new Geo(), red = lin('#d8202c'), w = lin('#ffffff'), pts = []; for (let i = 0; i <= 16; i++) pts.push([0, i * 0.25 - 0.6, 0]); for (let i = 1; i <= 12; i++) { const a = i / 12 * 3.5; pts.push([0.75 - Math.cos(a) * 0.75, 3.4 + Math.sin(a) * 0.75, 0]); } for (let i = 0; i < pts.length - 1; i++) g.tube([pts[i], pts[i + 1]], 0.2, i & 1 ? red : w, [0.75, 0.06, i & 1 ? 0.06 : 0.12], 8); return g.build(); }
function present() { const g = new Geo(), w = [1, 1, 1], rib = lin('#fff3d0'); g.box([0, 0.9, 0], 1, 1, 1, w, [0.5, 0.05, 0]); g.box([0, 1.75, 0], 1.08, 0.2, 1.08, w.map(v => v * 0.85), [0.5, 0.05, 0]); for (const [a, b] of [[1.11, 0.18], [0.18, 1.11]]) g.box([0, 0.95, 0], a, 1.03, b, rib, [0.6, 0.06, 0]); for (const s of [-1, 1]) g.tube([[0, 1.95, 0], [s * 0.6, 2.5, 0], [s * 0.75, 2.05, 0], [0, 1.95, 0]], 0.1, rib, PL, 5); return g.build(); }
function snowman() { const g = new Geo(), s = lin('#f4f8ff'), k = lin('#1c1f28'); ball(g, [0, 0.8, 0], 1.05, s, PL, 14); ball(g, [0, 2.1, 0], 0.76, s, PL, 14); ball(g, [0, 3.1, 0], 0.54, s, PL, 14); g.tube([[0, 3.1, 0.5], [0, 3.05, 1.15]], [0.1, 0.01], lin('#ff7a1a'), PL, 6); for (const x of [-0.18, 0.18]) ball(g, [x, 3.25, 0.47], 0.07, k, PL, 5); g.tube([[0, 3.5, 0], [0, 3.56, 0]], 0.62, k, PL, 14); g.tube([[0, 3.5, 0], [0, 4.2, 0]], 0.4, k, PL, 14); cone(g, 4.2, 4.21, 0.4, 0.01, k); g.tube([[-0.4, 2.68, 0.3], [0, 2.6, 0.58], [0.4, 2.68, 0.3], [0, 2.7, -0.55], [-0.4, 2.68, 0.3]], 0.13, lin('#d8202c'), PL, 6); return g.build(); }
function cabin() {
  const g = new Geo(), log = lin('#7a4a2b'), log2 = lin('#643a20'), snow = lin('#f2f7ff'), warm = lin('#ffb347');
  for (let i = 0; i < 7; i++) g.box([0, i * 0.55 - 0.6, 0], 3.6 + (i & 1) * 0.12, 0.28, 2.8 + (i & 1) * 0.12, i & 1 ? log : log2, PL);
  for (const z of [-2.85, 2.85]) { const k = g.count; for (const [x, y] of [[-3.6, 3], [3.6, 3], [0, 5.9]]) g.v(x, y, z, 0, 0, Math.sign(z), log2, PL); z > 0 ? g.i.push(k, k + 1, k + 2) : g.i.push(k, k + 2, k + 1); }
  for (const s of [-1, 1]) { const n = [s * 0.62, 0.78, 0], R = [s * 0.78, -0.62, 0], c = [s * 2.05, 4.45, 0]; g.box(c, 2.75, 0.16, 3.6, log, PL, R, [0, 0, 1], 1, n); g.box(c.map((v, k) => v + n[k] * 0.34), 2.7, 0.24, 3.55, snow, [0.3, 0.04, 0], R, [0, 0, 1], 1, n); }
  for (const z of [-1, 1]) { for (const x of [-2, 2]) { g.box([x, 1.7, z * 2.97], 0.62, 0.62, 0.04, warm, [0.3, 0.04, 0.9]); g.box([x, 1.7, z * 3], 0.05, 0.66, 0.05, log2, PL); g.box([x, 1.7, z * 3], 0.66, 0.05, 0.05, log2, PL); } g.box([0, 1, z * 2.97], 0.6, 1.25, 0.06, lin('#b02a2a'), PL); }
  g.box([1.6, 5.6, -1], 0.5, 1.3, 0.5, lin('#8d8f98'), PL); g.box([1.6, 6.95, -1], 0.6, 0.14, 0.6, snow, PL); return g.build();
}
function tent(a, b) { const g = new Geo(); cone(g, -1, 3.2, 4.4, 4.4, j => j & 1 ? a : b, PL, 16); cone(g, 3.2, 6.6, 5, 0.25, j => j & 1 ? b : a, PL, 16); g.tube([[0, 6.4, 0], [0, 8, 0]], 0.08, lin('#e8d9a0'), PL, 5); ball(g, [0, 8, 0], 0.28, lin('#ffc53a'), [0.5, 0.05, 1], 6); return g.build(); }

function snowfall(group) {
  const n = 1500, r = rng(4), p = []; for (let i = 0; i < n * 3; i++) p.push(r() * 70); const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const m = mat({ transparent: true, vs: 'uniform float uTime;varying float vA;void main(){vec3 q=position+vec3(sin(uTime*.7+position.z)*.8-uTime*1.1,-uTime*2.2,cos(uTime*.5+position.x)*.8);vec3 w=mod(q-cameraPosition+35.,70.)-35.+cameraPosition;vec4 e=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*e;float d=-e.z;gl_PointSize=clamp(95./d,1.5,9.);vA=smoothstep(3.,9.,d)*smoothstep(35.,22.,d);}', fs: 'varying float vA;void main(){float a=smoothstep(.5,.15,length(gl_PointCoord-.5));gl_FragColor=vec4(enc(uAmb*.5+vec3(.45)),a*vA*.75);}' });
  const o = new THREE.Points(ge, m); o.frustumCulled = false; o.renderOrder = 65; o.userData.noShadow = true; group.add(o);
}

// Builds everything and returns the tiled instances for the distance culling in world.js, plus a tick for moving parts
export function decorate(path, land, th, def, group, Scatter, place, kit) {
  if (!th.decor) return { scat: [], firs: [], tick() {} };
  const { S, N } = path, xmas = th.decor === 'christmas', r = rng((def.seed || 7) * 77 + 3), scat = [], ticks = [], firs = [], L = th.look;
  const solid = L ? skin({ two: 1 }) : mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { TWOSIDE: 1 }, side: THREE.DoubleSide });
  const quiet = new THREE.Group(); quiet.userData.noShadow = true; group.add(quiet);
  const pal = L ? (xmas ? ['#ffd9a0', '#ff4030', '#ffd9a0', '#ffb347', '#46c884'] : ['#ffd9a0', '#ffb347', '#ff7a3c', '#ffd9a0', '#ff9a1f']).map(h => lin(h)) : xmas ? BULBS : ['#ff9a1f', '#ffd23a', '#ff5a2e', '#ffc53a', '#ff3f8a'].map(h => lin(h));
  const bulbs = L ? new Scatter([roundBulb(), bulbGeo()], solid, 90, 60, 330) : new Scatter([bulbGeo()], solid, 90, 0, 330), poleSets = [new Geo()], wireSets = [new Geo()], wire = lin('#20242e'), poleC = L ? lin('#2b3036') : xmas ? lin('#c9242e') : lin('#7a2fb0'), warm = lin('#ffd28a');
  const at = (o, x, y) => [0, 1, 2].map(k => [o.x, o.y, o.z][k] + o.r[k] * x + (k === 1 ? y : 0) + o.u[k] * 0), sag = (a, b, n, drop, size, f) => { for (let i = 0; i <= n; i++) { const t = i / n, c = 1 - (2 * t - 1) ** 2; f(mix(a[0], b[0], t), mix(a[1], b[1], t) - drop * c, mix(a[2], b[2], t), i); } };
  const bulb = L ? .125 : .17, tops = {};
  const { rows } = lampRows(path, th); let kc = 0;
  const TOP = 8.8, lampTop = (o, sd, lampOff) => { const l = o.lip?.[sd]; if (!(l && l.len > 0.5)) return [o.x + o.r[0] * sd * (o.w / 2 + lampOff), o.y + TOP, o.z + o.r[2] * sd * (o.w / 2 + lampOff)]; const [x, y] = section(o, sd * reach(o, sd)); return [0, 1, 2].map(k => [o.x, o.y, o.z][k] + o.r[k] * (x + sd * 2.3) + o.u[k] * y + (k === 1 ? 2.6 : 0)); };
  // the poles stand where a car running wide still misses them, closer only where another road leaves no room. Behind a tall wall they sit on its back
  for (const i of rows) {
    if (L && poleSets.at(-1).count > 9000) { poleSets.push(new Geo()); wireSets.push(new Geo()); } const poles = poleSets.at(-1), wires = wireSets.at(-1), firm = place.solids.from(poles, 'light pole'), o = S[i], e = {}; // in stretches, so that what is behind the camera is not drawn
    const open = [-1, 1].filter(sd => !(o.lip?.[sd]?.len > 0.5)), foot = (sd, off) => { const x = o.x + o.r[0] * sd * (o.w / 2 + off), z = o.z + o.r[2] * sd * (o.w / 2 + off); return [x, Math.min(o.y, land.h(x, z)) - 1, z]; }; let off = 0;
    for (const t of [7, 5.5, 4]) {
      const feet = open.map(sd => foot(sd, t)); if (feet.some(b => !place.free(b[0], b[2], .2, b[1], o.y + TOP + .2)) || (feet.length === 2 && [.15, .3, .5, .7, .85].some(q => !place.offRoad(mix(feet[0][0], feet[1][0], q), mix(feet[0][2], feet[1][2], q), .1, o.y + 5.9, o.y + TOP)))) continue;
      const a = lampTop(o, -1, t), b = lampTop(o, 1, t); let ok = place.airLine([a[0], a[1] - 2.4, a[2]], a, .2) && place.airLine([b[0], b[1] - 2.4, b[2]], b, .2); sag(a, b, 16, 1.6, 0, (x, y, z) => { ok &&= place.air(x, y - .3, z); }); if (ok) { off = t; break; } // else another road or a gate is in the way
    }
    if (!off) continue;
    for (const sd of [-1, 1]) {
      const t = e[sd] = lampTop(o, sd, off); if (open.includes(sd)) { const b = foot(sd, off); place.take('light pole', b[0], b[2], .2, b[1], t[1] + .2); firm.tube([b, t], [0.17, 0.11], poleC, [0.5, 0.05, 0], 7); }
      else { const h = [t[0], t[1] - 2.6, t[2]], w = h.map((v, k) => v - o.r[k] * sd * 1.9); firm.tube([w.map((v, k) => v - o.u[k] * .4), h, t], .12, poleC, PL, 6); }
      ball(poles, e[sd], L ? .24 : 0.34, warm, [0.5, 0.05, 1], L ? 6 : 8);
    }
    const wide = Math.hypot(e[1][0] - e[-1][0], e[1][2] - e[-1][2]), n = Math.round(wide / 1.5);
    let pr; sag(e[-1], e[1], n, 1.3, 0, (x, y, z, q) => { bulbs.add(x, y - 0.18, z, 0, bulb, pal[(q + kc) % 5]); if (pr) wires.tube([pr, [x, y, z]], 0.025, wire, PL, 3); pr = [x, y, z]; });
    for (const sd of [-1, 1]) { const p = tops[sd]; if (p && p.i === i - LAMP_GAP && !S.slice(p.i, i).some(q => q.gap)) { const len = Math.hypot(p.e[0] - e[sd][0], p.e[2] - e[sd][2]); // follow the road between two poles so no string cuts across a bend
      const nn = Math.max(4, Math.round(len / 2)); let q0; const line = []; for (let q = 0; q <= nn; q++) { const f = p.i + (i - p.i) * q / nn, a = S[Math.floor(f)], b = S[Math.min(N - 1, Math.floor(f) + 1)], t = f % 1, away = mix(p.off, off, q / nn), spot = s => { const ll = s.lip?.[sd]; const [x, y] = section(s, sd * reach(s, sd)); return ll ? [s.x + s.r[0] * (x + sd * 2.3) + s.u[0] * y, s.y + s.r[1] * x + s.u[1] * y + 2.6, s.z + s.r[2] * (x + sd * 2.3) + s.u[2] * y] : [s.x + s.r[0] * sd * (s.w / 2 + away), s.y + TOP, s.z + s.r[2] * sd * (s.w / 2 + away)]; }, A = spot(a), B = spot(b), y = mix(A[1], B[1], t), c = 1 - (2 * q / nn - 1) ** 2, P = [mix(A[0], B[0], t), y - c * 1.1, mix(A[2], B[2], t)]; if (q === 0) P.splice(0, 3, ...p.e); if (q === nn) P.splice(0, 3, ...e[sd]); line.push(P); } if (line.every(P => place.air(P[0], P[1] - .4, P[2]))) line.forEach((P, q) => { if (q && q < nn) bulbs.add(P[0], P[1] - 0.18, P[2], 0, bulb, pal[(q + kc) % 5]); if (q0) wires.tube([q0, P], 0.025, wire, PL, 3); q0 = P; }); } tops[sd] = { i, off, e: e[sd] }; }
    kc += 2;
  }
  // canes or lanterns on the inside of open corners and beside the start
  const canes = xmas ? new Scatter([cane()], solid, 120, 0, 500) : null; let last = -9;
  if (canes) for (let i = path.startI; i < N - 2; i++) { const o = S[i]; if (o.gap || o.loop || i - last < 4 || (Math.abs(o.k) < 1 / 90 && i > path.startI + 40)) continue; last = i; for (const sd of o.k ? [Math.sign(o.k)] : [-1, 1]) { if (o.lip?.[sd]) continue; const p = at(o, sd * (o.w / 2 + 6.5), 0); p[1] = land.h(p[0], p[2]) - .2; if (o.y - p[1] > 5 || land.nearRoad(p[0], p[2]) < 4.5 || [0, .75, 1.5].some(q => !place.air(p[0] + o.f[0] * q, p[1] + 3.8, p[2] + o.f[2] * q) || !place.air(p[0] - o.f[0] * q, p[1] + 3.8, p[2] - o.f[2] * q)) || !place.try('candy cane', p[0], p[2], .3, p[1], p[1] + 4.2)) continue; place.solids.post(p[0], p[2], .22, p[1] - 1, p[1] + 4.2, 'candy cane'); place.solids.rod([p[0], p[1] + 3.8, p[2]], [p[0] + o.f[0] * 1.5, p[1] + 3.8, p[2] + o.f[2] * 1.5], .4, 'candy cane'); canes.add(p[0], p[1], p[2], Math.atan2(-o.f[2], o.f[0]), 1, [1, 1, 1]); } }
  if (canes) { canes.build(group, 10, 'candy cane'); scat.push(canes); }
  // things on the ground
  const spread = (n, near, far, slope, f) => { let c = 0, t = 0; while (c < n && t++ < n * 60) { const o = S[(r() * N) | 0], a = r() * 6.283, d = near + r() * (far - near), x = o.x + Math.cos(a) * (d + o.w / 2), z = o.z + Math.sin(a) * (d + o.w / 2), h = land.h(x, z); if (land.nearRoad(x, z) < near || h < 3) continue; if (Math.abs(land.h(x + 3, z) - h) + Math.abs(land.h(x, z + 3) - h) > slope) continue; if (f(x, h, z, o)) c++; } };
  const face = (x, z, o) => Math.atan2(o.x - x, o.z - z);
  // `size` is the footprint's radius and `tall` the height at scale 1
  const put = (set, name, x, h, z, turn, s, size, tall, col, soft) => { if (!place.try(name, x, z, size * s, h - .5, h + tall * s, { keep: 1, soft: soft && soft * s })) return false; place.solids.post(x, z, size * s, h - 3, h + tall * s * .95, name); set.add(x, h, z, turn, s, col); return true; };
  if (xmas) {
    const fir = L && kit.trees.fir, trees = fir ? new Scatter([treeLights(fir, 80, .10, pal), treeLights(fir, 20, .19, pal)], solid, 110, 50, 650) : new Scatter([xmasTree(0), xmasTree(1)], solid, 110, 75, 1100), gifts = new Scatter([present()], solid, 100, 0, 230), men = new Scatter([snowman()], solid, 100, 0, 230), huts = new Scatter([cabin()], solid, 200, 0, 1300);
    const grow = (x, h, z, turn, s) => { if (fir) { s *= .78; firs.push([x, h, z, turn, s]); } if (!fir) place.solids.post(x, z, 2.2 * s, h - 1, h + 9 * s, 'decorated tree'); trees.add(x, h, z, turn, s, [1, 1, 1]); };
    if (def.landmark) { const [x, z, s] = def.landmark, h = land.h(x, z) - 1; place.take('giant tree', x, z, 3.2 * s, h, h + 12.6 * s, { soft: 2.6 * s }); grow(x, h, z, .4, s); }
    spread(150, 11, 46, 3.4, (x, h, z) => { const turn = r() * 6, s = .8 + r() * .9; if (!place.try('decorated tree', x, z, 3.2 * s, h - .8, h - .3 + 12.6 * s, { keep: 1, soft: 2.4 * s })) return false; grow(x, h - .3, z, turn, s); return true; }); spread(26, 16, 70, 1.6, (x, h, z, o) => put(huts, 'cabin', x, h - 0.3, z, face(x, z, o), 1.15 + r() * 0.3, 5.4, 7.2, [1, 1, 1])); spread(110, 9, 28, 3, (x, h, z) => put(gifts, 'present', x, h - 0.2, z, r() * 6, L ? .4 + r() * .7 : 0.7 + r() * 1.5, 1.6, 2.6, (L ? GIFTS : BULBS)[(r() * 5) | 0].map(v => v * 0.75))); spread(34, 9, 26, 2.4, (x, h, z, o) => put(men, 'snowman', x, h - 0.2, z, face(x, z, o), 0.9 + r() * 0.8, 1.2, 4.2, [1, 1, 1]));
    for (const [t, name] of [[trees, fir ? 'light bulb on a tree' : 'decorated tree'], [gifts, 'present'], [men, 'snowman'], [huts, 'cabin']]) { t.build(group, 10, name); scat.push(t); }
    if (!th.look) snowfall(quiet); // the new look has its own, in world/air.js
  } else {
    const cols = (L ? [['#9c2a22', '#e6dcc6'], ['#b9771f', '#e6dcc6'], ['#2b5f5c', '#e6dcc6'], ['#7a2440', '#d9a441']] : [['#e0312f', '#fff2d8'], ['#f39a1c', '#7a2fb0'], ['#1d8f8a', '#fff2d8'], ['#d92f7c', '#ffd23a']]).map(([a, b]) => new Scatter([tent(lin(a), lin(b))], solid, L ? 420 : 200, 0, 1300));
    for (const [x, z, s = 1, a = 0] of def.wheels || []) { const h = land.h(x, z), c = Math.cos(a), d = -Math.sin(a); place.put(place.box('big wheel', x, z, c, d, 28 * s, 5 * s, h + 3 * s, h + 60 * s, { set: 'wheel' })); place.put(place.box('big wheel', x, z, c, d, 14 * s, 7 * s, h - 8, h + 30 * s, { set: 'wheel' })); }
    spread(90, 12, 75, 2.2, (x, h, z) => put(cols[(r() * 4) | 0], 'tent', x, h - 0.3, z, r() * 6, 0.9 + r() * 0.9, 5.1, 8.3, [1, 1, 1])); for (const t of cols) { t.build(group, 10, 'tent'); scat.push(t); }
    for (const [x, z, s = 1, a = 0] of def.wheels || []) { // big wheels
      const w = new Geo(), f = new Geo(), R = 26, st = lin('#f2e6ff'), y = R + 5; for (const q of [-2.2, 2.2]) { const ring = []; for (let k = 0; k <= 40; k++) ring.push([Math.cos(k / 40 * 6.2832) * R, Math.sin(k / 40 * 6.2832) * R, q]); w.tube(ring, 0.28, st, PL, 5); for (let k = 0; k < 12; k++) { const b = k / 12 * 6.2832; w.tube([[0, 0, q], [Math.cos(b) * R, Math.sin(b) * R, q]], 0.16, st, PL, 4); } for (let k = 0; k < 96; k++) { const b = k / 96 * 6.2832; ball(w, [Math.cos(b) * R, Math.sin(b) * R, q * 1.2], 0.42, pal[k % 5], [0.5, 0.05, 1], 4); } for (let k = 0; k < 12; k++) for (let j = 1; j < 7; j++) { const b = k / 12 * 6.2832; ball(w, [Math.cos(b) * R * j / 7, Math.sin(b) * R * j / 7, q * 1.12], 0.3, pal[(j + k) % 5], [0.5, 0.05, 1], 4); } } for (let k = 0; k < 12; k++) { const b = (k + 0.5) / 12 * 6.2832; ball(w, [Math.cos(b) * R, Math.sin(b) * R, 0], 1.7, (L ? GIFTS : BULBS)[k % 5].map(v => v * 0.8), [0.5, 0.05, 0.15], 10); }
      for (const q of [-4, 4]) for (const x0 of [-13, 13]) { const c = Math.cos(a), d = Math.sin(a), W = (p, k, r) => [x + (p * c + r * d) * s, land.h(x, z) + k * s, z + (r * c - p * d) * s]; place.solids.rod(W(x0, -8, q * 1.5), W(0, y, q), .6 * s, 'big wheel'); f.tube([[x0, -8, q * 1.5], [0, y, q]], 0.6, lin(L ? '#aeb3b8' : '#7a2fb0'), PL, 7); } f.tube([[0, y, -4.4], [0, y, 4.4]], 0.9, lin(L ? '#a8322a' : '#ffd23a'), PL, 8);
      const g = new THREE.Group(), wm = new THREE.Mesh(w.build(), solid), fm = new THREE.Mesh(f.build(), solid); g.position.set(x, land.h(x, z), z); g.rotation.y = a; g.scale.setScalar(s); wm.position.y = y; wm.renderOrder = fm.renderOrder = 10; wm.userData.solid = fm.userData.solid = 'big wheel'; g.add(wm, fm); quiet.add(g); g.updateMatrixWorld(true); wm.userData.y = 1; ticks.push(t => { wm.rotation.z = t * 0.12; wm.updateMatrix(); }); }
  }
  for (const [set, name] of [[poleSets, 'light pole'], [wireSets, 'light bulb wire']]) for (const q of set) if (q.count) { const pm = new THREE.Mesh(q.build(), solid); pm.userData.solid = name; pm.renderOrder = 9; pm.frustumCulled = !!L; group.add(pm); }
  bulbs.build(quiet, 15, 'light bulb'); scat.push(bulbs);
  return { scat, firs, tick: t => { for (const f of ticks) f(t); } };
}
