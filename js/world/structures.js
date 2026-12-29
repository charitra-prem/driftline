// What holds the road up and stands on it: deck sides, tall walls, supports, loop frame, gates, corner boards.
import { Geo, THREE, cv, lin, mat, solidFS, solidVS } from '../gfx.js';
import { GUARD_H, SURF, onRoad, rampH } from '../track.js';
import { ULTRA } from '../quality.js';
import { girders } from './arena.js';
import { Boards, skin } from './skin.js';
import { stoneGate } from './jungle.js';
import { mix } from './util.js';
import { TONE, chevrons, gate as truss } from './venue.js';

export function structures(path, road, land, th, group, place) {
  const T = th.tones || { a: '#2f4345', b: '#223436', c: '#1fbdb8', wood: '#2c4042', wood2: '#1b2b2e' }, { S, N } = path, { pos, nor, C } = road, LAT = C - 1, L = th.look, wht = th.wild ? lin(T.a) : L ? TONE.concrete : lin(th.structure), acc = th.wild ? lin(T.b) : L ? TONE.slab : lin(th.accent), red = th.wild ? lin(T.c) : L ? TONE.red : lin(th.accent2), dark = L ? TONE.dark : lin('#2a2f3a'), steel = lin('#7d8794'), conc = L ? TONE.slab : lin('#b9bcc0'), boards = new Boards(), gates = [];
  // Gates stand where the track says, so they claim their feet first. The masts keep well away from the road, outside a tall wall and above it;
  // where another road leaves no room they come closer, and at the last resort they hang beside their own road.
  const sizes = new Map(), wallOf = (o, q, f) => { const l = o.lip?.[q]; return l ? f(l) : 0; };
  for (const i of [path.startI + 5, ...path.cps, path.finishI]) {
    const o = S[i], H = 8.6 + Math.max(0, ...[-1, 1].map(q => wallOf(o, q, l => l.R * (1 - Math.cos(l.len / l.R))))), hw = {}, foot = {};
    for (const sd of [-1, 1]) {
      const side = wallOf(o, sd, l => l.R * Math.sin(Math.min(1.57, l.len / l.R))), offs = L && !o.loop ? (side > 1 ? [3, 2] : [7, 5.5, 4, 3]) : [], P = (u, h) => [0, 1, 2].map(k => [o.x, o.y, o.z][k] + o.r[k] * u + o.u[k] * h); hw[sd] = o.w / 2 + 1.5 + side; foot[sd] = -.75;
      for (const off of offs) { const u = sd * (o.w / 2 + off + side + .5); let h = 6, p; while (h > -60 && (p = P(u, h))[1] > land.h(p[0], p[2])) h -= .25; const top = P(u, H); if (h > 4 || h <= -60 || !place.offRoad(p[0], p[2], 1, p[1], top[1] + 2.4, .4) || !place.offRoad(top[0], top[2], 1, p[1], top[1] + 2.4, .4) || place.hits(place.make('', p[0], p[2], 1.2, p[1] - 1.3, top[1] + 2.4)).length) continue; hw[sd] = o.w / 2 + off + side; foot[sd] = h; break; }
      const u = sd * (hw[sd] + .5), a = P(u, foot[sd]), b = P(u, H + 2.3); place.take('gate', a[0], a[2], 1.2, Math.min(a[1], b[1]) - 1.3, b[1]); place.solids.box([0, 1, 2].map(k => (a[k] + b[k]) / 2), o.r, o.u, o.f, [.72, (H + 2.3 - foot[sd]) / 2 + .5, .72], 'gate'); if (L) place.solids.box(P(u, foot[sd] - .2), o.r, o.u, o.f, [.95, 1.25, .95], 'gate');
    }
    place.solids.box([0, 1, 2].map(k => [o.x, o.y, o.z][k] + o.r[k] * (hw[1] - hw[-1]) / 2 + o.u[k] * (H + 1)), o.r, o.u, o.f, [(hw[1] + hw[-1]) / 2 + 1, 1.35, 1], 'gate'); sizes.set(i, { o, hw, H, foot });
  }
  const wood = lin(th.wild ? T.wood : '#a5703f'), wood2 = lin(th.wild ? T.wood2 : '#7b4e2a'), ice = lin('#bfe6f7'), snow = lin('#f4f9ff'), dirtA = lin('#d8d3c8'), nd = lin('#1a1d2b');
  const sm = L ? skin({ car: 1 }) : mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { CARSH: 1 } }); const CH = 120, PL = [0.3, 0.04, 0];
  const E = (i, side, out, up) => { const o = S[i], k = (i * C + (side < 0 ? 0 : LAT)) * 3; if (o.lip?.[side]) { const m = k - side * 3, t = [0, 1, 2].map(a => pos[k + a] - pos[m + a]), l = Math.hypot(...t); return [0, 1, 2].map(a => pos[k + a] + t[a] / l * out + nor[k + a] * up); } return [0, 1, 2].map(a => pos[k + a] + o.r[a] * side * out + o.u[a] * up); };
  for (let a = 0; a < N - 1; a += CH) {
    const g = place.solids.from(new Geo(), 'wall support');
    for (let i = a; i < Math.min(N - 1, a + CH); i++) {
      const o = S[i]; if (o.gap) continue; const j = i + 1, sf = o.surf, corner = Math.abs(o.bank) > 0.1, alt = (i >> 1) & 1, th2 = sf === SURF.wood ? 0.7 : 1.25;
      const side = sf === SURF.wood ? wood2 : th.wild ? acc : L && sf !== SURF.neon ? (sf === SURF.ice ? TONE.concrete : TONE.slab) : sf === SURF.dirt ? lin('#8a5a34') : sf === SURF.ice ? ice : sf === SURF.neon ? nd : sf === SURF.grass ? lin('#7a5b38') : wht;
      for (const sd of [-1, 1]) {
        const wall = sd < 0 ? o.wl : o.wr, q = (p1, p2, col, m) => sd < 0 ? g.quad(E(i, sd, ...p1), E(j, sd, ...p1), E(j, sd, ...p2), E(i, sd, ...p2), col, m) : g.quad(E(j, sd, ...p1), E(i, sd, ...p1), E(i, sd, ...p2), E(j, sd, ...p2), col, m);
        let outer = 0.35;
        if (wall) {
          outer = 0.5; let c1, c2, m1 = PL, m2 = PL, H = 1.05;
          if (sf === SURF.neon) { c1 = nd; c2 = (i % 40 < 20) ? acc : red; m1 = [0.8, 0.06, 0]; m2 = [0.3, 0.04, 0.85]; H = 0.95; }
          else if (sf === SURF.ice) { c1 = ice; c2 = snow; m1 = [0.85, 0.06, 0]; H = 0.9; }
          else if (sf === SURF.wood && th.decor) { const a = (i >> 1) % 2; c1 = a ? acc : wht; c2 = a ? wht : acc; H = 0.95; m1 = m2 = [0.5, 0.05, 0]; }
          else if (sf === SURF.wood) { c1 = alt ? wood : wood2; c2 = wood; H = 0.95; }
          else if (sf === SURF.dirt) { c1 = corner ? (alt ? red : dirtA) : dirtA; c2 = lin('#d9822b'); }
          else if (sf === SURF.grass) { c1 = wht; c2 = lin('#3f9a35'); }
          else { c1 = corner ? (alt ? red : wht) : wht; c2 = corner ? wht : acc; m1 = [0.5, 0.045, 0]; }
          q([0.02, -0.02], [0.1, H * 0.72], c1, m1); q([0.1, H * 0.72], [0.14, H], c2, m2); q([0.14, H], [outer - 0.04, H], sf === SURF.ice ? snow : c2, m2); q([outer - 0.04, H], [outer, -0.1], sf === SURF.neon ? nd : side, PL);
        } else q([0, 0], [outer, -0.05], sf === SURF.wood ? wood : side, PL);
        q([outer, -0.1], [outer, -th2 * 0.45], sf === SURF.tarmac ? acc : side, PL); q([outer, -th2 * 0.45], [outer - 0.9, -th2], side, PL);
      }
      // back of a tall wall: planks, ribs and scaffolding
      if (o.lip || S[j].lip) {
        const bk = (e, c, d) => { const k = (e * C + c) * 3; return [0, 1, 2].map(a => pos[k + a] - nor[k + a] * d); };
        const cs = L ? 2 : 1; for (let c = 0; c < LAT; c += cs) g.quad(bk(i, c, th2), bk(j, c, th2), bk(j, Math.min(LAT, c + cs), th2), bk(i, Math.min(LAT, c + cs), th2), sf === SURF.wood ? ((c + (i >> 2)) & 1 ? wood2 : wood.map(v => v * 0.8)) : dark, PL);
        if (i % 4 === 0) for (const sd of [-1, 1]) { const l = o.lip?.[sd]; if (!l || l.len < 2) continue; const c0 = sd < 0 ? 0 : LAT, rib = []; for (let c = 0; c <= 14; c += 2) rib.push(bk(i, c0 - sd * c, th2 + 0.25)); g.tube(rib, 0.26, wood2, PL, L ? 4 : 5);
          const top = bk(i, c0, th2 + 0.5), foot = [top[0] + o.r[0] * sd * 1.2, 0, top[2] + o.r[2] * sd * 1.2]; let b = land.h(foot[0], foot[2]) - 1, blocked = false;
          for (let q = 0; q < N; q += 2) { const v = S[q]; if (v.y > o.y - 3 || v.gap) continue; const d = Math.hypot(v.x - foot[0], v.z - foot[2]); if (d < v.w / 2 + 5) blocked = true; else if (v.lip && d < v.w / 2 + 22) { const e = v.lip[sd]; if (e) b = Math.max(b, v.y + e.R * (1 - Math.cos(e.len / e.R))); } }
          if (!blocked && !th.float && top[1] - b > 2 && place.offRoad(foot[0], foot[2], .3, b, Math.min(top[1], o.y) - 2.5) && !place.hits(place.make('', foot[0], foot[2], .35, b, top[1], { set: 'wall' })).length) { place.take('wall support', foot[0], foot[2], .35, b, top[1], { set: 'wall' }); foot[1] = b; g.tube([top, foot], 0.3, wood, PL, 6); const mid = bk(i, c0 - sd * 8, th2 + 0.4); if (mid[1] - b > 3) { const low = [foot[0], Math.max(b + 1, mid[1] - 9), foot[2]]; if (place.airLine(mid, low, .3)) g.tube([mid, low], 0.18, wood2, PL, 5); } g.tube([[mix(top[0], foot[0], 0.35), mix(top[1], b, 0.35), mix(top[2], foot[2], 0.35)], bk(i, c0 - sd * 6, th2 + 0.4)], 0.16, wood2, PL, 5); } }
        if (S[j].lip) continue;
      }
      // underside
      const A = E(i, -1, -0.5, -th2), B = E(i, 1, -0.5, -th2), D = E(j, -1, -0.5, -th2), F = E(j, 1, -0.5, -th2); const f = o.edge; for (const [v, w] of [[A, i], [B, i], [D, j], [F, j]]) for (let k = 0; k < 3; k++) v[k] -= S[w].u[k] * f * 0.9;
      g.quad(A, D, F, B, sf === SURF.wood ? wood2 : th.wild ? acc : L ? TONE.slab : dark.map(x => x * 1.6), PL);
      // ends at gaps
      if (S[i + 1].gap || (i > 0 && S[i - 1].gap)) { const e = S[i + 1].gap ? j : i, a0 = E(e, -1, 0.35, 0.02), b0 = E(e, 1, 0.35, 0.02), a1 = E(e, -1, -0.5, -th2), b1 = E(e, 1, -0.5, -th2); S[i + 1].gap ? g.quad(a1, b1, b0, a0, red, [0.3, 0.04, 0.25]) : g.quad(b1, a1, a0, b0, red, [0.3, 0.04, 0.25]); }
    }
    if (g.count) { const me = new THREE.Mesh(g.build(), sm); me.renderOrder = 6; me.userData.hard = 'raised road'; group.add(me); }
  }
  // blocks on the road: the edge that curves in, and islands. Painted in broad bands, with a pale top so that they are seen from far away
  if (path.guards?.length) {
    const g = new Geo(), H = GUARD_H, [c1, c2, top] = (path.blocks || [th.wild ? th.accent2 : '#d8321f', '#f3efe6', th.wild ? '#fffaf0' : '#e9e6dd']).map(c => lin(c)), M = [.5, .05, th.wild ? path.blocks ? .5 : .12 : 0];
    for (const q of path.guards) { const n = q.L.length, P = (e, h, inn = 0) => { const p = onRoad(road, e[0], e[1] + inn), u = S[e[0]].u; return p.map((v, k) => v + u[k] * h); };
      for (let k = 0; k < n - 1; k++) { const w0 = q.R[k][1] - q.L[k][1], w1 = q.R[k + 1][1] - q.L[k + 1][1], b0 = Math.min(.28, w0 * .3), b1 = Math.min(.28, w1 * .3), h0 = H * Math.min(1, .04 + w0 / 1.5), h1 = H * Math.min(1, .04 + w1 / 1.5), col = (q.i0 + k >> 1) & 1 ? c1 : c2;
        const l0 = q.L[k], l1 = q.L[k + 1], r0 = q.R[k], r1 = q.R[k + 1]; g.quad(P(l0, -.2), P(l1, -.2), P(r1, -.2), P(r0, -.2), c2, M); g.quad(P(l1, -.2), P(l0, -.2), P(l0, h0, b0), P(l1, h1, b1), col, M); g.quad(P(r0, -.2), P(r1, -.2), P(r1, h1, -b1), P(r0, h0, -b0), col, M); g.quad(P(l1, h1, b1), P(l0, h0, b0), P(r0, h0, -b0), P(r1, h1, -b1), top, M); }
      const cap = (l, r, f) => { const w = r[1] - l[1], b = Math.min(.28, w * .3), h = H * Math.min(1, .04 + w / 1.5), v = [P(l, -.2), P(r, -.2), P(r, h, -b), P(l, h, b)]; g.quad(...(f ? [v[1], v[0], v[3], v[2]] : v), c1, M); }; cap(q.L[0], q.R[0], false); cap(q.L[n - 1], q.R[n - 1], true); }
    const me = new THREE.Mesh(g.build(), sm); me.renderOrder = 7; me.userData.hard = 'block on the road'; group.add(me);
  }
  // jump ramps on the road: striped across, with solid sides
  if (path.ramps?.length) {
    const g = new Geo(), c1 = lin(th.wild ? th.accent2 : '#2b6fd6'), c2 = lin('#f3efe6'), M = [.6, .05, th.wild ? .12 : 0], P = (i, u, h) => onRoad(road, i, u).map((v, k) => v + S[i].u[k] * h);
    for (const q of path.ramps) { for (let i = q.i0; i < q.i1; i++) { const h = rampH(q, i) + .02, k = rampH(q, i + 1) + .02, col = i & 1 ? c1 : c2; g.quad(P(i + 1, q.a, k), P(i, q.a, h), P(i, q.b, h), P(i + 1, q.b, k), col, M); g.quad(P(i + 1, q.a, -.1), P(i, q.a, -.1), P(i, q.a, h), P(i + 1, q.a, k), c1, M); g.quad(P(i, q.b, -.1), P(i + 1, q.b, -.1), P(i + 1, q.b, k), P(i, q.b, h), c1, M); }
      const i = q.i1, h = q.h; g.quad(P(i, q.b, -.1), P(i, q.a, -.1), P(i, q.a, h), P(i, q.b, h), c1, M); }
    const me = new THREE.Mesh(g.build(), sm); me.renderOrder = 7; me.userData.hard = 'ramp on the road'; group.add(me);
  }
  // steel beams where the road is a bridge
  if (ULTRA) { const bg = new Geo(); for (let i = 0, run = []; i < N; i++) { const o = S[i], on = !o.gap && !o.loop && !o.lip && o.surf !== SURF.wood && o.y - land.h(o.x, o.z) > 4.2; if (on) run.push(o); if ((!on || i === N - 1) && run.length) { if (run.length > 4) { const q = run; girders(bg, (k, a, y) => [0, 1, 2].map(c => [q[k].x, q[k].y, q[k].z][c] + q[k].r[c] * a + q[k].u[c] * (y - 1.2 - (q[k].edge || 0) * .9)), q.length, q[0].w); } run = []; } }
    if (bg.count) { const me = new THREE.Mesh(bg.build(), sm); me.renderOrder = 8; me.frustumCulled = false; group.add(me); } }
  // supports
  const clear = (x, z, y) => { for (let i = 0; i < N; i += 2) { const o = S[i]; if (o.y < y - 3 && !o.gap && Math.hypot(o.x - x, o.z - z) < o.w / 2 + 6) return false; } return true; };
  const sg = place.solids.from(new Geo(), 'support');
  for (let i = 6; !th.float && i < N - 2; i += 12) {
    const o = S[i]; if (o.gap || o.loop) continue; const F = [o.f[0], 0, o.f[2]], R = [-F[2], 0, F[0]], tim = o.surf === SURF.wood || o.surf === SURF.dirt;
    const off = o.w * 0.28; for (const sd of tim ? [-1, 1] : [-1, 1]) {
      const x = o.x + o.r[0] * off * sd, z = o.z + o.r[2] * off * sd, top = o.y + o.r[1] * off * sd - (tim ? 0.8 : 1.3), b = land.h(x, z) - 1; if (top - b < 2 || !clear(x, z, o.y) || !place.offRoad(x, z, tim ? .3 : 1.25, b, top - 2.5) || place.hits(place.make('', x, z, tim ? .3 : 1.25, b, top)).length) continue; place.take('support', x, z, tim ? .3 : 1.25, b, top);
      if (tim) { sg.box([x, (top + b) / 2, z], 0.28, (top - b) / 2, 0.28, wood2, PL, R, F); if (sd > 0) for (let y = top - 1; y > b + 3; y -= 5) { const l = [o.x - o.r[0] * off, y - 3, o.z - o.r[2] * off], r = [x, y, z]; if (place.airLine(l, r, .3)) sg.tube([l, r], 0.14, wood, PL, 5); } }
      else { sg.box([x, (top + b) / 2, z], 0.75, (top - b) / 2, 0.55, wht, PL, R, F, 1); sg.box([x, top - 0.7, z], 1.25, 0.35, 0.75, acc, PL, R, F); sg.box([x, Math.max(b + 1.2, 0.6), z], 1.15, 0.8, 0.95, conc, PL, R, F); }
    }
  }
  // loop frame
  if (path.loopRange && !th.float) {
    const li = S.map((o, i) => i).filter(i => S[i].loop), top = li.reduce((a, b) => S[a].u[1] < S[b].u[1] ? a : b), o = S[top];
    for (const i of li) if (i % 6 === 0) { const q = S[i], end = sd => { for (let e = q.w / 2 + 0.6; ; e -= .4) { const p = [q.x, q.y, q.z].map((v, k) => v + q.r[k] * e * sd - q.u[k] * 1.5); if (e < q.w / 4 || place.airLine(p, p, 1.8)) return p; } }, A = end(-1), B = end(1); sg.tube([A, B], 0.3, acc, [0.5, 0.05, 0], 6); }
    for (const sd of [-1, 1]) {
      const leg = (d, dx) => { const zz = o.z + o.r[2] * sd * d, gy = land.h(o.x + dx * 16, zz) - 1; return [[o.x + dx * 16, gy, zz], [o.x + dx * 6, o.y - 8, zz], [o.x + dx * 1.5, o.y + 2.2, o.z + o.r[2] * sd * (o.w / 2 + 2.5)], [o.x, o.y + 2.2, o.z + o.r[2] * sd * 9]]; /* over the edge of the lane, not through it */ }, far = [23.5, 26, 29, 32, 35].find(d => [-1, 1].every(dx => { const [a, b] = leg(d, dx); return place.airLine(a, b, 3); })) || 35; // clear of the lanes in and out
      for (const dx of [-1, 1]) { const p = leg(far, dx); place.take('loop frame', p[0][0], p[0][2], .8, p[0][1], o.y, { set: 'loop' }); sg.tube(p, 0.7, wht, PL, 10); }
    }
  }
  // gates
  const labels = document.createElement('canvas'); labels.width = 1024; labels.height = 512; const x = labels.getContext('2d'); x.fillStyle = '#05070c'; x.fillRect(0, 0, 1024, 512); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 800 118px "Barlow Condensed", sans-serif';
  [['START', '#ffffff'], ['CHECKPOINT', '#49d8ff'], ['FINISH', '#ffffff']].forEach(([t, c], i) => { x.fillStyle = i === 1 ? '#02131d' : '#05070c'; x.fillRect(0, i * 128, 1024, 128); if (i !== 1) for (let a = 0; a < 6; a++) for (let b = 0; b < 3; b++) { x.fillStyle = (a + b) & 1 ? '#fff' : '#111'; x.fillRect(a * 42, i * 128 + b * 42.7, 42, 42.7); x.fillRect(1024 - 252 + a * 42, i * 128 + b * 42.7, 42, 42.7); } x.fillStyle = c; x.fillText(t, 512, i * 128 + 70); });
  const lt = new THREE.CanvasTexture(labels); lt.anisotropy = 8; lt.generateMipmaps = true; lt.minFilter = THREE.LinearMipmapLinearFilter;
  const scr = mat({ uniforms: { uT: { value: lt } }, side: THREE.DoubleSide, vs: 'attribute vec2 aUv;varying vec2 vT;varying vec3 vW;void main(){vT=aUv;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: 'varying vec2 vT;varying vec3 vW;uniform sampler2D uT;void main(){vec3 c=texture2D(uT,vT).rgb;c=pow(c,vec3(2.2))*1.5+vec3(.004);float g=max(c.r,max(c.g,c.b));gl_FragColor=vec4(enc(haze(c,vW)),sat(g*.35));}' });
  const sp = [], suv = [], six = []; const gg = new Geo();
  const gate = (i, row) => {
    const { o, hw: sides, H, foot } = sizes.get(i), hw = sides[1]; if (L) { const y = H + 1; gates.push({ p: [0, 1, 2].map(k => [o.x, o.y, o.z][k] + o.u[k] * y), w: (sides[1] + sides[-1]) / 2, h: H, f: o.f, white: row !== 1 }); return th.wild ? stoneGate(gg, o, sides, foot, H, row, th.tones) : truss(gg, boards, o, sides, foot, H, row); } const
      base = (u, h, d = 0) => [0, 1, 2].map(k => [o.x, o.y, o.z][k] + o.r[k] * u + o.u[k] * h + o.f[k] * d), col = row === 1 ? lin('#39cfff') : lin('#ffffff'), body = row === 1 ? lin('#e9eef2') : wht, R = o.r, F = o.f, Up = o.u;
    for (const sd of [-1, 1]) { gg.box(base(sd * (hw + 0.5), H / 2 - 1), 0.7, H / 2 + 1, 1.0, body, [0.55, 0.05, 0], R, F, 1, Up); gg.box(base(sd * (hw - 0.24), H / 2 - 0.2), 0.06, H / 2 - 0.6, 0.28, row === 1 ? lin('#22b8ff') : row === 2 ? red : acc, [0.3, 0.04, 1], R, F, 1, Up); }
    gg.box(base(0, H + 0.95), hw + 1.6, 1.25, 1.05, dark, [0.55, 0.05, 0], R, F, 1, Up); gg.box(base(0, H + 2.35), hw + 1.6, 0.16, 1.12, col, [0.3, 0.04, row === 1 ? 1 : 0.3], R, F, 1, Up); gg.box(base(0, H - 0.4), hw + 1.2, 0.1, 0.3, col, [0.3, 0.04, 0.9], R, F, 1, Up);
    const w = Math.min(hw, 8.4); for (const d of [-1.09, 1.09]) { const k = sp.length / 3, s = d < 0 ? 1 : -1; sp.push(...base(-w * s, H - 0.1, d), ...base(w * s, H - 0.1, d), ...base(w * s, H + 2.0, d), ...base(-w * s, H + 2.0, d)); const v1 = 1 - row * 0.25, v0 = v1 - 0.25; suv.push(0, v0, 1, v0, 1, v1, 0, v1); six.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  };
  gate(path.startI + 5, 0); for (const c of path.cps) gate(c, 1); gate(path.finishI, 2);
  if (six.length) { const sge = new THREE.BufferGeometry(); sge.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sge.setAttribute('aUv', new THREE.Float32BufferAttribute(suv, 2)); sge.setIndex(six); const sme = new THREE.Mesh(sge, scr); sme.renderOrder = 7; group.add(sme); }
  // corner boards: arrows on the outside of tight bends
  const bp = [], bu = [], bix = []; let last = -99;
  for (let i = 8; !th.wild && i < N - 8; i++) {
    const o = S[i]; if (o.gap || o.loop || Math.abs(o.k) < 1 / 78 || i - last < 13 || o.lip?.[-Math.sign(o.k)]) continue; const sd = -Math.sign(o.k), spot = d => { const x = o.x + o.r[0] * sd * d, z = o.z + o.r[2] * sd * d; return [x, Math.max(o.y - 1.5, Math.min(o.y + 3.5, land.h(x, z))), z]; }; let c, f = [-(o.r[0] * sd * 0.75 + o.f[0] * 0.66), 0, -(o.r[2] * sd * 0.75 + o.f[2] * 0.66)]; const l = Math.hypot(f[0], f[2]); f = f.map(v => v / l); const r = [f[2], 0, -f[0]], W = 3.1, y0 = 1.1, y1 = 3.96; // face normal f; big, because they stand far enough out that a car running wide misses them
    if (![11, 9, 13].some(d => { c = spot(o.w / 2 + d); return land.nearRoad(c[0], c[2]) > 6 && place.tryBox(place.box('corner board', c[0], c[2], r[0], r[2], W + .2, .3, Math.min(c[1] - 1, land.h(c[0], c[2]) - .5), c[1] + y1 + .2)); })) continue; last = i; const legs = Math.max(0, c[1] - land.h(c[0], c[2])); place.solids.box([c[0], c[1] + y1 / 2 - .1, c[2]], r, [0, 1, 0], f, [W + .1, y1 / 2 + .1, .2], 'corner board'); // the next sample is tried instead
    const P = (a, y, e = 0) => [c[0] + r[0] * a + f[0] * e, c[1] + y, c[2] + r[2] * a + f[2] * e]; if (L) { chevrons(gg, boards, P, W, y0, y1, Math.sign(o.k), r, f, legs, place.solids); continue; } const k = bp.length / 3; bp.push(...P(-W, y0, 0.14), ...P(W, y0, 0.14), ...P(W, y1, 0.14), ...P(-W, y1, 0.14)); const s = Math.sign(o.k); bu.push(0, 0, s, 1, 0, s, 1, 1, s, 0, 1, s); bix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    gg.box(P(0, (y0 + y1) / 2), W + 0.18, (y1 - y0) / 2 + 0.18, 0.12, dark, PL, r, f); for (const a of [-1.7, 1.7]) gg.box(P(a, y0 - 1.4, -0.05), 0.12, 1.5, 0.12, steel, PL, r, f);
  }
  if (bix.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(bu, 3)); g.setIndex(bix); const me = new THREE.Mesh(g, mat({ uniforms: { uA: { value: cv('#ffb400') } }, vs: 'attribute vec3 aB;varying vec3 vB,vW;void main(){vB=aB;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: 'varying vec3 vB,vW;uniform vec3 uA;void main(){float x=vB.x*3.*vB.z,y=abs(vB.y-.5);float t=fract(x-uTime*1.4+y*1.1*vB.z*vB.z);float w=fwidth(x+y)*1.2;float a=smoothstep(0.,w,t)*smoothstep(.5+w,.5,t)*step(y,.43)*step(.03,vB.x)*step(vB.x,.97);vec3 c=mix(vec3(.012,.012,.02),uA*1.15,a);gl_FragColor=vec4(enc(haze(c,vW)),a*.45);}' })); me.renderOrder = 7; group.add(me); }
  for (const g of [sg, gg]) if (g.count) { const me = new THREE.Mesh(g.build(), sm); me.userData.solid = g === sg ? 'support' : 'gate or board'; me.renderOrder = 8; me.frustumCulled = false; group.add(me); }
  boards.build(group, 'gate or board');
  return gates; // for their reflection on a wet road
}
