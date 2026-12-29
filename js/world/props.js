// Trackside things: grandstands with their crowd, flags, balloons.
import { Geo, THREE, lin, mat, rng, solidFS, solidVS } from '../gfx.js';
import { Scatter } from './scatter.js';
import { Boards, skin } from './skin.js';
import { ULTRA } from '../quality.js';
import { stadium, wire } from './arena.js';
import { Signs, Things, paddock } from './paddock.js';
import { bends, trackside } from './trackside.js';
import { TONE, flags, stand as terrace } from './venue.js';

export function props(path, land, th, def, group, place, kit) {
  const { S, N } = path, r = rng(99), wht = lin(th.structure), acc = lin(th.accent), red = lin(th.accent2), dark = lin('#2a2f3a'), conc = lin('#b9bcc0'), PL = [0.3, 0.04, 0], g = new Geo(), people = [], L = th.look, boards = new Boards(), signs = ULTRA && new Signs(); /* for the camera-like picture */ boards.signs = signs;
  props.crowd = null;
  // grandstands: beside start, finish and any def.stands, set back so that a car running wide does not end up in the seats
  const stand = (i, sd, len = 40, rows = 7) => {
    const o = S[i], F = [o.f[0], 0, o.f[2]], l = Math.hypot(F[0], F[2]); F[0] /= l; F[2] /= l; const R = [-F[2] * sd, 0, F[0] * sd], y0 = o.y + 1.6, base = o.w / 2 + 15, deep = rows * 1.5; const P = (a, b, h) => [o.x + F[0] * a + R[0] * b, y0 + h, o.z + F[2] * a + R[2] * b];
    let gy = 1e9; for (const a of [-len / 2, len / 2]) for (const b of [base, base + deep]) { const q = P(a, b, 0); gy = Math.min(gy, land.h(q[0], q[2])); } const hh = Math.max(2, y0 - gy + 2), seat = acc.map(v => v * 0.8), step = conc.map(v => v * 0.8), face = Math.atan2(-R[0], -R[2]), mid = P(0, base + deep / 2, 0);
    if (!place.tryBox(place.box('grandstand', mid[0], mid[2], F[0], F[2], len / 2 + 1, deep / 2 + 2.4, y0 - hh - 1, y0 + 12.6 + Math.max(0, rows - 7) * .75), { keep: 2 })) return false;
    if (ULTRA && L) { // up to the boards on the roof, and from the wire fence in front, whose top leans over
      const h0 = y0 - hh - 1, h1 = y0 + rows * .75 + 8, b0 = base - 3.5, b1 = base + deep + 1.7, m = P(0, (b0 + b1) / 2, 0), t = P(0, base - 3.8, 0);
      place.solids.box([m[0], (h0 + h1) / 2, m[2]], F, [0, 1, 0], R, [len / 2 + 1.2, (h1 - h0) / 2, (b1 - b0) / 2], 'grandstand'); place.solids.box([t[0], y0 + 2.4, t[2]], F, [0, 1, 0], R, [len / 2, .4, .4], 'grandstand');
    } else { const h0 = y0 - hh - 1, h1 = y0 + 11.6; place.solids.box([mid[0], (h0 + h1) / 2, mid[2]], F, [0, 1, 0], R, [len / 2 + .6, (h1 - h0) / 2, deep / 2 + 1.7], 'grandstand'); }
    if (L) return void (ULTRA ? stadium : terrace)(g, boards, P, F, R, sd, len, rows, base, hh, r, (q, r) => people.push([...q, r(), face + (r() - .5) * .7]));
    for (let k = 0; k < rows; k++) {
      const d = base + k * 1.5, h = k * 0.75; g.box(P(0, d, h - 0.6), len / 2, 0.6, 0.75, step, PL, F, R);
      for (let b = 0; b < 4; b++) { const a = (b - 1.5) * len / 4, w = len / 8 - 0.55; g.box(P(a, d + 0.42, h + 0.42), w, 0.05, 0.24, seat, PL, F, R); g.box(P(a, d + 0.66, h + 0.66), w, 0.24, 0.04, seat, PL, F, R); // blocks of seats with stairs between them
        for (let u = -w + 0.4; u < w - 0.2; u += 0.8) if (r() < 0.62) people.push([...P(a + u + (r() - 0.5) * 0.2, d - 0.12, h), r(), face + (r() - 0.5) * 0.7]); }
    }
    g.box(P(0, base + deep / 2 - 0.75, -1.1 - hh / 2), len / 2, hh / 2, deep / 2, dark.map(v => v * 1.8), PL, F, R);
    g.box(P(0, base - 1.3, -0.1), len / 2, 0.75, 0.07, wht, PL, F, R); g.box(P(0, base - 1.38, 0.0), len / 2, 0.22, 0.05, acc, PL, F, R); g.box(P(0, base - 1.3, -1 - hh / 2), len / 2, hh / 2, 0.5, dark.map(v => v * 1.8), PL, F, R); // front wall
    for (let a = -len / 2; a <= len / 2 + 0.1; a += len / 4) g.tube([P(a, base + deep + 0.4, -hh), P(a, base + deep, 9.5), P(a, base + deep * 0.45, 11.6)], [0.36, 0.3, 0.2], wht, PL, 8);
    // canopy
    for (let a = 0; a < 10; a++) { const u0 = -len / 2 - 1 + (len + 2) * a / 10, u1 = u0 + (len + 2) / 10, c = a & 1 ? wht : acc; let pr; for (let b = 0; b <= 8; b++) { const t = b / 8, q = [base + deep + 1.5 - t * (deep + 1), 9.4 + 2.8 * Math.sin(t * 2.1)]; if (pr) { g.quad(P(u0, pr[0], pr[1]), P(u1, pr[0], pr[1]), P(u1, q[0], q[1]), P(u0, q[0], q[1]), c, [0.4, 0.04, 0]); g.quad(P(u0, q[0], q[1] - 0.12), P(u1, q[0], q[1] - 0.12), P(u1, pr[0], pr[1] - 0.12), P(u0, pr[0], pr[1] - 0.12), c, [0.2, 0.04, 0]); } pr = q; } }
  };
  const more = []; if (ULTRA && L) for (const q of bends(path)) if (q.turn > 1.1 && q.mid > path.startI + 110 && q.mid < N - 30 && more.length < 5 && (!more.length || q.mid - more.at(-1)[0] > 260)) more.push([q.mid, q.out, 34, 8]); // small stands outside the bigger bends
  const st = ULTRA && def.id === 'tidebreaker' ? [[path.startI + 40, 1, 72, 13], [path.startI + 66, -1, 60, 12], [path.finishI + 6, 1], [path.finishI - 22, -1]] : def.stands || [[path.startI + 10, -1], [path.startI + 36, 1], [path.finishI + 6, 1], [path.finishI - 22, -1], [path.finishI + 30, -1]]; for (const [i, sd, l, n] of [...st, ...more]) for (const [d, k] of [[0, 1], [8, 1], [-8, 1], [16, 1], [0, -1], [8, -1], [16, -1]]) if (stand(Math.max(2, Math.min(N - 3, i + d)), sd * k, l, n) !== false) break; // blocked: a little further on, or on the other side
  const all = ULTRA && L && (def.id === 'tidebreaker' ? paddock({ g, boards, path, land, place, kit, r, people, group, signs }) : { land, place, r, people, T: new Things(kit.things), S1: signs });
  const things = all && trackside({ all: { ...all, r: rng(4711) }, path, land, place, group, r: rng(4711), quiet: !!th.snow });
  if (ULTRA) signs.build(group, 'grandstand or flag');
  if (ULTRA) wire(group);
  // flags along start and finish
  const fl = []; for (const c of [path.startI, path.finishI]) for (let i = c - 20; i < c + 60; i += 7) { const o = S[Math.max(0, Math.min(N - 1, i))]; for (const sd of [-1, 1]) { const d = o.w / 2 + 8, x = o.x + o.r[0] * sd * d, z = o.z + o.r[2] * sd * d; if ((L && (i - c + 20) % 14) || !place.try('flag', x, z, .15, o.y - 3, o.y + 9)) continue; place.solids.post(x, z, .12, land.h(x, z) - 1, o.y + 9, 'flag'); if (L) { fl.push([x, Math.max(land.h(x, z) - 1, -6), z, o.y + 8, fl.length >> 1]); continue; } g.tube([[x, Math.max(land.h(x, z) - 1, -6), z], [x, o.y + 9, z]], 0.09, lin('#d8dde2'), [0.7, 0.3, 0], 6); fl.push([x, o.y + 9, z, (i / 7) & 1]); } }
  if (L) { flags(group, g, fl, { christmas: [TONE.red, lin('#1d4a34')], mela: [lin('#c65a12'), lin('#8c1f45'), lin('#c99512')] }[th.decor] || [TONE.red, TONE.black, TONE.blue]); boards.build(group, 'grandstand or flag'); }
  const sm = L ? skin({ two: 1 }) : mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { TWOSIDE: 1 }, side: THREE.DoubleSide }), me = new THREE.Mesh(g.build(), sm); me.frustumCulled = false; me.renderOrder = 9; me.userData.solid = 'grandstand or flag'; group.add(me);
  // flags cloth
  if (!L) { const p = [], c = [], q = [], ix = []; for (const [x, y, z, k] of fl) for (let a = 0; a <= 6; a++) for (let b = 0; b <= 1; b++) { p.push(x, y - b * (3.4 - a * 0.1), z); q.push(a / 6, b, x * 0.3 + z * 0.2); c.push(...(k ? acc : red)); if (a && b) { const v = p.length / 3 - 1; ix.push(v - 3, v - 2, v - 1, v - 1, v - 2, v); } } const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); ge.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); ge.setAttribute('aF', new THREE.Float32BufferAttribute(q, 3)); ge.setIndex(ix); const m = new THREE.Mesh(ge, mat({ vertexColors: true, side: THREE.DoubleSide, vs: 'attribute vec3 aF;uniform float uTime;varying vec3 vW,vC,vN;void main(){vec3 p=position;float t=aF.x,w=sin(uTime*6.+aF.z-t*5.);p.x+=t*1.7;p.z+=t*.7+w*t*.32;p.y+=cos(uTime*4.+aF.z-t*4.)*t*.12;vN=normalize(vec3(-.4-cos(uTime*6.+aF.z-t*5.)*.7,.15,1.));vC=color;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fs: 'varying vec3 vW,vC,vN;void main(){vec3 n=normalize(vN);if(dot(n,cameraPosition-vW)<0.)n=-n;gl_FragColor=vec4(enc(haze(lit(vC,n,vW,.2,.03,1.,1.)+vC*uSunCol*.12,vW)),0.);}' })); m.frustumCulled = false; m.renderOrder = 9; m.userData.noShadow = true; m.userData.cloth = true; group.add(m); }
  // crowd: a detailed person near the camera, a simple one farther off. Colours, pose and movement come from the CROWD part of the shader in gfx.js
  if (people.length) {
    const geos = [0, 1].map(far => {
      const G = new Geo(), W = [1, 1, 1], s = far ? 4 : L ? 6 : 8, m = (part, arm = 0) => [part, arm, 0], less = (a, ...no) => far && L ? a.filter((_, i) => !no.includes(i)) : a; // fewer rings on people far away
      const oval = (pts, part, seg = s) => { let k0; pts.forEach(([y, rx, rz, z = 0], i) => { const k = G.count, q = pts[Math.min(pts.length - 1, i + 1)], b = pts[Math.max(0, i - 1)], ny = (b[1] - q[1]) / ((q[0] - b[0]) || 1); for (let j = 0; j <= seg; j++) { const a = j / seg * 6.2832 + (far ? 0.785 : 0), c = Math.cos(a), d = Math.sin(a), l = Math.hypot(1, ny); G.v(c * rx, y, d * rz + z, c / l, ny / l, d / l, W, m(part)); if (i && j) { const v = G.count - 1; G.i.push(k0 + j - 1, v - 1, k0 + j, k0 + j, v - 1, v); } } k0 = k; }); };
      for (const q of [-1, 1]) {
        G.tube(less([[q * 0.1, 0.06, 0], [q * 0.105, 0.48, 0.015], [q * 0.095, 0.9, 0]], 1), less([0.055, 0.07, 0.095], 1), W, m(3), far ? 3 : L ? 4 : 6); if (!far) G.box([q * 0.1, 0.045, 0.05], 0.055, 0.045, 0.13, W, m(4));
        G.tube([[q * 0.2, 1.42, 0], [q * 0.235, 1.18, 0]], [0.062, 0.052], W, m(0, q), far ? 3 : L ? 4 : 6); G.tube(less([[q * 0.235, 1.18, 0], [q * 0.24, 0.93, 0.04], [q * 0.24, 0.83, 0.05]], 1), less([0.043, 0.036, 0.045], 1), W, m(1, q), far ? 3 : L ? 4 : 6);
      }
      oval(less([[0.84, 0.15, 0.105], [0.95, 0.165, 0.115], [1.12, 0.155, 0.105], [1.32, 0.205, 0.12], [1.43, 0.19, 0.1], [1.48, 0.07, 0.06]], 1, 4), 0);
      oval(less([[1.45, 0.055, 0.055], [1.53, 0.055, 0.06, 0.01], [1.56, 0.075, 0.085, 0.015], [1.62, 0.092, 0.105, 0.012], [1.7, 0.094, 0.108, 0.005], [1.77, 0.07, 0.08]], 2, 4), 1);
      oval(less([[1.6, 0.085, 0.07, -0.045], [1.66, 0.104, 0.1, -0.022], [1.72, 0.108, 0.118, -0.006], [1.78, 0.088, 0.1, -0.004], [1.825, 0.04, 0.045], [1.83, 0.001, 0.001]], 1, 3), 2);
      return G.build();
    });
    const cm = mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { CROWD: 1 }, side: THREE.DoubleSide }), sc = new Scatter(geos, cm, 22, L ? 24 : 48, 240), pal = (L ? ['#8e2f28', '#c9c5bb', '#b08a3a', '#2c5377', '#3d5f4d', '#23272f', '#6d7278', '#e3e0d8', '#54657a', '#4b3a34'] : ['#d8453c', '#f1efe9', '#e9b234', '#2f7fc4', '#3b8f68', '#3a4152', '#dd7a3a', th.accent, '#8fb7d6', '#7a4a8c']).map(h => lin(h));
    const crew = ULTRA && new Scatter(geos, mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { CROWD: 1, CALM: 1 }, side: THREE.DoubleSide }), 60, 60, 260); for (const [x, y, z, k, ry, col, calm] of people) (calm ? crew : sc).add(x, y, z, ry, 0.93 + k * 0.14, col || pal[(k * 97 % 1) * pal.length | 0]);
    const sub = new THREE.Group(); sub.userData.noShadow = true; sc.build(sub, 9, 'spectator'); group.add(sub); props.crowd = sc; if (crew) { crew.build(group, 9, 'spectator'); const u = sc.update.bind(sc); sc.update = (...a) => { u(...a); crew.update(...a); }; }
  }
  // hot-air balloons
  const bal = new THREE.Group(), many = th.decor === 'christmas' ? 0 : L ? 3 : 7, pals = [[acc, wht], [red, lin('#ffd24a')], [lin('#1c6fe0'), wht], [lin('#ff8a1f'), lin('#e2325a')], [lin('#2aa85c'), lin('#fff1a8')]]; for (let b = 0; b < many; b++) { const [c1, c2] = pals[b % 5], G = new Geo(), seg = 24, rings = 14; const pr = t => [Math.sin(Math.min(1, t * 1.02) * 2.72) ** 0.8 * 9.2 + 0.4 * (1 - t), 20 * (1 - (1 - Math.cos(t * 2.75)) / 1.93)]; for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) { const [R, y] = pr(i / rings), [R2, y2] = pr(Math.min(1, i / rings + 0.02)), a = j / seg * 6.2832, bul = 1 + 0.02 * Math.cos(a * 12), dy = y2 - y, dr = R2 - R, l = Math.hypot(dy, dr) || 1; const k = b % 2 && !L ? (i % 6 < 3) : ((j >> 1) & 1); G.v(Math.cos(a) * R * bul, y, Math.sin(a) * R * bul, Math.cos(a) * -dy / l, dr / l, Math.sin(a) * -dy / l, k ? c1 : c2, [0.35, 0.04, 0.02]); if (i && j) { const v = G.count - 1; G.i.push(v - seg - 2, v - seg - 1, v - 1, v - 1, v - seg - 1, v); } } G.box([0, -4.4, 0], 1, 0.8, 1, lin('#8a5a30'), PL); for (const x of [-0.9, 0.9]) for (const z of [-0.9, 0.9]) G.tube([[x, -3.6, z], [x * 1.3, 0.6, z * 1.3]], 0.05, dark, PL, 4); const a = b * 2.4 + 0.5, R = land.half * (0.45 + 0.55 * ((b * 7) % 5) / 5), m = new THREE.Mesh(G.build(), sm); m.position.set(land.cx + Math.cos(a) * R, 85 + (b * 37) % 60, land.cz + Math.sin(a) * R); m.userData.y = m.position.y; m.userData.noShadow = true; m.renderOrder = 14; bal.add(m); } bal.userData.noShadow = true; group.add(bal);
  return { tick: t => bal.children.forEach((m, i) => { m.position.y = m.userData.y + Math.sin(t * 0.25 + i * 2) * 3; m.rotation.y = t * 0.03 + i; }), crowd: props.crowd, things };
}
