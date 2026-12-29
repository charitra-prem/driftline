// Ground and water: the height field shaped to fit the road, and how it is drawn.
import { NOISE, THREE, U, cv, mat } from '../gfx.js';
import { groundMat } from '../look.js';
import { SURF, bowl } from '../track.js';
import { ULTRA } from '../quality.js';
import { mix, noise2, sst } from './util.js';

const STEP_DOWN = 0.6;
// ---- landscape height field, shaped to fit the road ----
export function buildLand(path, def, th) {
  const { S, N } = path; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const o of S) { x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); z0 = Math.min(z0, o.z); z1 = Math.max(z1, o.z); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, half = Math.max(x1 - x0, z1 - z0) / 2 + 40, ext = half + 330, step = 5, W = Math.ceil(ext * 2 / step) + 1, H = new Float32Array(W * W), near = new Float32Array(W * W).fill(200);
  const nz = noise2(def.seed || 7), L = def.stilts ? { ...th.land, hug: 0 } : th.land, bx = i => cx - ext + i * step, X0 = cx - ext, Z0 = cz - ext;
  const buckets = new Map(), B = 50, key = (a, b) => a * 1000 + b; for (let i = 0; i < N; i += 2) { const o = S[i]; if (o.gap || (o.loop && o.u[1] < 0.8 && !path.flat)) continue; const k = key(Math.floor((o.x - X0) / B), Math.floor((o.z - Z0) / B)); let a = buckets.get(k); if (!a) buckets.set(k, a = []); a.push(o); }
  // how far below the road the ground lies: just a step, so a car that runs wide can drive back on, but deep under tall walls to leave room for their scaffolding
  { const want = S.map(o => o.loop ? 2.4 : o.lip ? L.hug || 2.4 : STEP_DOWN), R = 14; S.forEach((o, i) => { let a = 0; for (let d = -R; d <= R; d++) a += want[Math.max(0, Math.min(N - 1, i + d))]; o.dep = Math.max(want[i] === STEP_DOWN ? STEP_DOWN : 0, a / (2 * R + 1)) + Math.abs(Math.sin(o.lean || 0)) * .9 + (def.sink || 0); }); }
  const water = (def.water || []), sea = (L.sea || []).map(([a, b, d]) => [a, b, def.shore ?? d]);
  // where the road jumps, themes with `valley` have the ground drop away, so no hill stands in the flight
  const holes = []; if (L.valley) for (let i = 0; i < N; i++) if (S[i].gap) { let a = 1; while (S[i - a]?.gap && S[i + a]?.gap) a++; holes.push([S[i], S[i].y - Math.min(L.valley, 1 + a * 1.4)]); }
  // mountains on the horizon: crests where the noise turns, with side ridges and gullies running down from them, finer the higher they are
  const peaks = (x, z) => {
    const wx = x + 260 * nz.fbm(x * .0011 + 3, z * .0011 + 8, 3), wz = z + 260 * nz.fbm(x * .0011 + 17, z * .0011 + 4, 3), big = Math.min(1, Math.max(0, .42 + 1.5 * nz.fbm(x * .00055 + 2, z * .00055 + 7, 3)));
    let h = 0, a = 1, f = .00125, w = 1, sum = 0; for (let o = 0; o < 5; o++) { let r = 1 - Math.min(1, Math.abs(nz.fbm(wx * f + o * 9.1, wz * f + o * 3.7, 1)) * 2.1); r *= r; h += r * a * w; sum += a; w = Math.min(1, r * 1.5 + .12); a *= .48; f *= 2.07; } return 60 + 560 * big * h / sum;
  };
  // the land before the road is laid into it; it goes on for ever, so the far hills use it too
  const wild = (x, z, hills = 1) => {
    let h = L.base + L.amp * (nz.fbm(x * L.scale, z * L.scale) * 1.1 + 0.12); const rd = nz.fbm(x * L.scale * 2.3 + 40, z * L.scale * 2.3, 4); h += Math.max(0, h - L.base) * rd * 1.6;
    for (const [hx, hz, R, up] of def.hills || []) h += up * Math.max(0, 1 - ((x - hx) ** 2 + (z - hz) ** 2) / (R * R));
    let shore = 0; const wob = nz.fbm(x * 0.006 + 9, z * 0.006, 4) * 70; for (const [sx, sz, d] of sea) { const l = Math.hypot(sx, sz), q = ((x - cx) * sx + (z - cz) * sz) / l - d + wob; h = mix(h, -9, sst(-70, 30, q)); shore = Math.max(shore, sst(-420, 60, q)); if (q > -70) h = Math.min(h, 9 - (q + 70) * 0.12 + rd * 3); }
    // the far rim falls away into the sea so the world has an edge you believe
    const rr = Math.hypot(x - cx, z - cz) + wob; if (th.look) { const far = hills * sst(half + 40, half + 620, rr), out = hills * sst(half + 500, half + 2600, rr); if (far > 0) h += (1 - (ULTRA ? shore * .5 : shore)) * (far * (ULTRA ? 3 : 1) * (16 + 74 * Math.max(0, nz.fbm(x * 0.0031 + 5, z * 0.0031, 4) + 0.3)) + out * (L.peaks ?? 1) * peaks(x, z)); } else h = mix(h, -10, sst(ext * 0.86, ext * 1.02, rr));
    for (const w of water) { let d = 1e9; for (let k = 0; k < w.pts.length - 1; k++) { const [ax, az] = w.pts[k], [qx, qz] = w.pts[k + 1], ex = qx - ax, ez = qz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t)); } d += wob * 0.12; h = mix(-7, h, sst(w.r * 0.55, w.r * 1.7, d)); }
    return h;
  };
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = bx(i), z = Z0 + j * step; const gx = Math.floor((x - X0) / B), gz = Math.floor((z - Z0) / B);
    let by = 200; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of buckets.get(key(gx + a, gz + b)) || []) by = Math.min(by, Math.hypot(x - o.x, z - o.z) - o.w / 2);
    let h = wild(x, z, sst(26, 40, by)); if (ULTRA && def.id === 'tidebreaker') for (const [a, b, w, d, up] of [[150, 420, 230, 120, 92], [430, 400, 160, 110, 70], [-330, 95, 120, 70, 26], [-60, 520, 260, 90, 60]]) h += sst(34, 120, by) * up * Math.exp(-(((x - a) / w) ** 2) - ((z - b) / d) ** 2) * (1 + .5 * nz.fbm(x * .012, z * .012, 3)); // the far hills keep away from the road: the ground a car can reach is the same in every look
    // road: never above it, hugging it on dirt and grass
    let cap = 1e9, hugW = 0, hugY = 0, nd = 200;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = buckets.get(key(gx + a, gz + b)); if (!l) continue; for (const o of l) {
      const dist = Math.hypot(x - o.x, z - o.z), d = dist - o.w / 2; nd = Math.min(nd, o.lip ? d - 14 : d); const own = !o.loop && (o.surf === SURF.dirt || o.surf === SURF.grass), tame = !o.loop && Math.abs(o.r[1]) < 0.5 && !(o.lip && d > -2);
      // height of the road surface at this side, carried on past its edge, so the ground meets both edges of a leaning road
      const lat = (x - o.x) * o.r[0] + (z - o.z) * o.r[2], side = tame ? o.r[1] * Math.max(-o.w / 2, Math.min(o.w / 2, lat)) : -Math.abs(o.r[1]) * o.w / 2, lift = tame && !path.flat && !o.bump ? Math.min(o.edge || 0, bowl(o.surf, Math.min(o.w / 2, Math.abs(lat)), o.w / 2, 0)) : 0, along = (x - o.x) * o.f[0] + (z - o.z) * o.f[2], rise = tame ? o.f[1] * Math.max(-14, Math.min(14, along)) : 0, ground = o.y + side + rise + lift - o.dep;
      const c = ground + Math.max(0, d - 5) * 0.62 + (tame ? Math.max(0, Math.abs(along) - 6) * 0.5 : 0); if (c < cap) cap = c; // the piece of road straight beside this spot decides, not the next bend
      if (!o.loop && Math.abs(along) < 6) { const w = (1 - sst(4, 42, d)) * (own || L.hug ? 1 : 1 - (o.surf === SURF.neon ? sst(12, 26, ground - h) : sst(26, 44, ground - h))); if (w > hugW) { hugW = w; hugY = ground; } }
    } }
    if (hugW > 0) h = mix(h, Math.max(hugY, -20), hugW * (h < -2 && hugY > 12 ? 0.0 : 1)); h = Math.min(h, cap);
    for (const [o, y] of holes) { const d = Math.hypot(x - o.x, z - o.z) - o.w / 2; if (d < 60) h = Math.min(h, y + Math.max(0, d) * .7); }
    H[j * W + i] = h; near[j * W + i] = nd;
  }
  const sample = (A, x, z) => { const u = Math.max(0, Math.min(W - 1.001, (x - X0) / step)), v = Math.max(0, Math.min(W - 1.001, (z - Z0) / step)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i; return a + b <= 1 ? A[k] + (A[k + 1] - A[k]) * a + (A[k + W] - A[k]) * b : A[k + W + 1] + (A[k + W] - A[k + W + 1]) * (1 - a) + (A[k + 1] - A[k + W + 1]) * (1 - b); };
  return { H, near, W, step, X0, Z0, ext, cx, cz, half, h: (x, z) => sample(H, x, z), nearRoad: (x, z) => sample(near, x, z), nz, wild };
}

export function landMeshes(land, th, group, surf, path) {
  const CH = 30, vs = /* glsl */`attribute float aN;varying vec3 vW,vN;varying float vR;void main(){vW=position;vN=normal;vR=aN;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
  if (surf) { const m = groundMat(surf, th), { uSurf, uT0, uT1 } = m.uniforms; land.look = { uSurf, uT0, uT1 }; newLand(land, th, group, m, path); } else oldLand(land, th, group, vs, CH);
  sea(land, th, group);
}
function oldLand(land, th, group, vs, CH) {
  const { W, H, step, X0, Z0, near } = land;
  const m = mat({ vs, uniforms: { uG0: { value: cv(th.grass[0]) }, uG1: { value: cv(th.grass[1]) }, uG2: { value: cv(th.grass[2]) }, uC0: { value: cv(th.cliff[0]) }, uC1: { value: cv(th.cliff[1]) }, uSand: { value: cv(th.sand) }, uWhite: { value: th.snow } }, fs: NOISE + /* glsl */`
    varying vec3 vW,vN;varying float vR;uniform highp sampler2DArray uDetail;uniform vec3 uG0,uG1,uG2,uC0,uC1,uSand;uniform float uWhite;
    void main(){vec3 n=normalize(vN);vec4 a=texture(uDetail,vec3(vW.xz*.11,3.)),b=texture(uDetail,vec3(vW.xz*.013,6.)),d=texture(uDetail,vec3(vW.xz*.0021,6.));
     float mac=b.r*2.-.86,big=sat((d.r-.42)*6.+.5);vec3 g=mix(mix(uG2,uG0,sat(mac*2.2+.4)),uG1,big*.75);g*=.55+.95*a.r;
     float dist=length(vW-cameraPosition);
     vec3 cp=vW*vec3(.05,.16,.05);vec4 k=texture(uDetail,vec3(vec2(vW.x+vW.z,vW.y*2.2)*.045,6.));float band=.5+.5*sin(vW.y*1.9+k.r*9.);vec3 cl=mix(uC1,uC0,sat(k.r*1.1+band*.35-.1))*(.7+.6*k.r);
     float sl=n.y+(k.r-.45)*.16;float w=smoothstep(.86,.76,sl);vec3 c=mix(g,cl,w);
     float s=smoothstep(3.1,1.7,vW.y+(b.r-.42)*4.)*(1.-w*.6);c=mix(c,uSand*(.82+.4*a.r),s);c*=mix(1.,.62,smoothstep(.4,-.6,vW.y));
     vec2 nn=(mix(a.ba,k.ba,w)-.5)*(.9-.7*sat(dist/160.));n=normalize(n+vec3(nn.x,0.,nn.y));
     float ao=mix(.62,1.,smoothstep(-6.,7.,vR));float sh=shadowS(vW,n);
     vec3 o=lit(c,n,vW,mix(.12,.45,uWhite*(1.-w)),.02,ao,sh);
     vec3 v=normalize(vW-cameraPosition);o+=g*uSunCol*(1.-w)*(1.-s)*sh*.16*pow(1.-sat(-v.y),6.)*sat(dot(v,uSun)*.5+.6);
     gl_FragColor=vec4(enc(haze(o,vW)),0.);}` });
  m.uniforms.uDetail = U.uDetail;
  const nrm = (i, j) => { const a = H[j * W + Math.max(0, i - 1)], b = H[j * W + Math.min(W - 1, i + 1)], c = H[Math.max(0, j - 1) * W + i], d = H[Math.min(W - 1, j + 1) * W + i], x = (a - b) / (2 * step), z = (c - d) / (2 * step), l = Math.hypot(x, 1, z); return [x / l, 1 / l, z / l]; };
  for (let cj = 0; cj < W - 1; cj += CH) for (let ci = 0; ci < W - 1; ci += CH) {
    const nx = Math.min(CH, W - 1 - ci), nz = Math.min(CH, W - 1 - cj), p = [], n = [], r = [], ix = []; let hi = -99;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const a = ci + i, b = cj + j, h = H[b * W + a]; hi = Math.max(hi, h); p.push(X0 + a * step, h, Z0 + b * step); n.push(...nrm(a, b)); r.push(near[b * W + a]); }
    if (hi < -4) continue;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; ix.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(r, 1)); g.setIndex(ix); const me = new THREE.Mesh(g, m); me.renderOrder = 20; group.add(me);
  }
}
function sea(land, th, group) {
  const { W, H, step, X0, Z0 } = land;
  const tex = new THREE.DataTexture(new Float32Array(H), W, W, THREE.RedFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true;
  const wg = new THREE.CircleGeometry(6000, 48); wg.rotateX(-Math.PI / 2); wg.translate(land.cx, 0, land.cz);
  const wm = mat({ vs: 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', uniforms: { uDetail: U.uDetail, uHt: { value: tex }, uOrg: { value: new THREE.Vector4(X0, Z0, step, W) }, uDeep: { value: cv(th.water[0]) }, uShal: { value: cv(th.water[1]) } }, fs: /* glsl */`
    varying vec3 vW;uniform highp sampler2DArray uDetail;uniform highp sampler2D uHt;uniform vec4 uOrg;uniform vec3 uDeep,uShal;
    float ht(vec2 p){p=(p-uOrg.xy)/uOrg.z;if(p.x<0.||p.y<0.||p.x>uOrg.w-2.||p.y>uOrg.w-2.)return -12.;ivec2 i=ivec2(p);vec2 f=fract(p);return mix(mix(texelFetch(uHt,i,0).r,texelFetch(uHt,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uHt,i+ivec2(0,1),0).r,texelFetch(uHt,i+ivec2(1,1),0).r,f.x),f.y);}
    void main(){float dist=length(vW-cameraPosition);float dp=-ht(vW.xz);vec2 t=vec2(uTime*.012,uTime*.009);
     vec2 a=texture(uDetail,vec3(vW.xz*.021+t,6.)).ba+texture(uDetail,vec3(vW.zx*.017-t*1.3,6.)).ba+texture(uDetail,vec3(vW.xz*.09+t*3.,6.)).ba*.6-1.3;
     float k=1./(1.+dist*.004);vec3 n=normalize(vec3(a.x*k*.75,1.,a.y*k*.75));
     vec3 c=mix(uShal,uDeep,smoothstep(.2,7.,dp))*(uSunCol*.2+uAmb*.45);vec3 v=normalize(cameraPosition-vW);float fr=.02+.98*pow(1.-sat(dot(n,v)),5.);fr*=mix(1.,.62,k);
     vec3 r=reflect(-v,n);r.y=abs(r.y)+.02;float sh=shadowS(vW,vec3(0,1,0));c*=mix(.62,1.,sh);c=mix(c,textureLod(uEnv,r,1.5).rgb,fr);
     vec3 h=normalize(uSun+v);c+=uSunCol*pow(sat(dot(n,h)),420.)*7.*sh;
     float foam=texture(uDetail,vec3(vW.xz*.07+t,2.)).r;float w=sin(dp*3.2+uTime*1.1+foam*5.);float f=smoothstep(1.5,.0,dp+foam*1.1-.5)*(.55+.45*w)+smoothstep(.32,.0,dp);c=mix(c,vec3(.95)*(uSunCol*.24+uAmb*.4),sat(f)*.85);
     gl_FragColor=vec4(enc(haze(c,vW)),0.);}` });
  const w = new THREE.Mesh(wg, wm); w.renderOrder = 30; w.frustumCulled = false; w.userData.noShadow = true; group.add(w);
}

// The new land: fine squares near the road, coarse ones farther off, and far hills all around it.
function newLand(land, th, group, m, path) {
  const { W, H, step, X0, Z0, near, wild, cx, cz, ext } = land, wide = W > 380 && !th.land.valley, big = th.land.valley || wide, CH = wide ? 60 : big ? 42 : 30, /* long tracks: bigger squares, or there would be too many to draw */ h = (i, j) => H[Math.max(0, Math.min(W - 1, j)) * W + Math.max(0, Math.min(W - 1, i))];
  const mesh = (p, n, r, ix, far) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(r, 1)); g.setIndex(ix); const o = new THREE.Mesh(g, m); o.renderOrder = far ? 21 : 20; if (far) o.userData.noShadow = true; group.add(o); };
  for (let cj = 0; cj < W - 1; cj += CH) for (let ci = 0; ci < W - 1; ci += CH) {
    const nx = Math.min(CH, W - 1 - ci), nz = Math.min(CH, W - 1 - cj); let hi = -99, nr = 999; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const k = (cj + j) * W + ci + i; hi = Math.max(hi, H[k]); nr = Math.min(nr, near[k]); } if (hi < -4) continue;
    const q = big && nr > 110 && nx % 3 === 0 && nz % 3 === 0 ? 3 : nr > 50 && nx % 2 === 0 && nz % 2 === 0 ? 2 : 1, A = nx / q, B = nz / q, p = [], n = [], r = [], ix = [], put = (i, j, dy = 0) => { const a = ci + i * q, b = cj + j * q, x = (h(a - q, b) - h(a + q, b)) / (2 * q * step), z = (h(a, b - q) - h(a, b + q)) / (2 * q * step), l = Math.hypot(x, 1, z); p.push(X0 + a * step, h(a, b) + dy, Z0 + b * step); n.push(x / l, 1 / l, z / l); r.push(near[b * W + a]); return p.length / 3 - 1; };
    for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) put(i, j); for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const k = j * (A + 1) + i; ix.push(k, k + A + 1, k + 1, k + 1, k + A + 1, k + A + 2); }
    if (q > 1) { const rim = []; for (let i = 0; i < A; i++) rim.push([i, 0]); for (let j = 0; j < B; j++) rim.push([A, j]); for (let i = A; i > 0; i--) rim.push([i, B]); for (let j = B; j > 0; j--) rim.push([0, j]); const low = rim.map(([i, j]) => put(i, j, -2.5)); rim.forEach(([i, j], k) => { const [i2, j2] = rim[(k + 1) % rim.length], a = j * (A + 1) + i, b = j2 * (A + 1) + i2, c = low[k], d = low[(k + 1) % rim.length]; ix.push(a, b, c, b, d, c); }); } // a skirt closes the seam towards finer squares
    mesh(p, n, r, ix);
  }
  // far hills: rings that start just inside the square and reach the horizon
  const SEG = 256, RI = 34, R0 = ext - 22, R1 = 5200, P = [], ring = (t, j) => { const k = 1 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))), f = j / RI, R = R0 * (R1 / R0) ** f * (k + (1 - k) * sst(0, .35, f)); return [cx + Math.cos(t) * R, cz + Math.sin(t) * R, R]; };
  for (let j = 0; j <= RI; j++) for (let i = 0; i <= SEG; i++) { const [x, z, R] = ring((i % SEG) / SEG * 6.2831853, j), e = 3 + R * .010, y = wild(x, z), a = wild(x - e, z) - wild(x + e, z), b = wild(x, z - e) - wild(x, z + e), l = Math.hypot(a, 2 * e, b); P.push([x, y - (j === 0 ? 3 : 0), z, a / l, 2 * e / l, b / l]); }
  for (let s = 0; s < 8; s++) { const p = [], n = [], r = [], ix = [], C = SEG / 8; let hi = -99; for (let j = 0; j <= RI; j++) for (let i = 0; i <= C; i++) { const v = P[j * (SEG + 1) + s * C + i]; p.push(v[0], v[1], v[2]); n.push(v[3], v[4], v[5]); r.push(200); hi = Math.max(hi, v[1]); if (i && j) { const k = j * (C + 1) + i; ix.push(k, k - 1, k - C - 1, k - 1, k - C - 2, k - C - 1); } } if (hi > -3) mesh(p, n, r, ix, true); }
  shoulders(land, path, m, mesh);
}
// how high that bank stands above the land, d metres from the edge of the road: grass grows on it
export function bankTop(land, o, sd, d) {
  if (d > 2.6 || o.gap || o.loop || o.lip?.[sd] || o.surf === SURF.neon) return -1e9; const hw = o.w / 2, y = o.y + o.r[1] * sd * hw, l = Math.hypot(o.r[0], o.r[2]) || 1, at = e => land.h(o.x + sd * (o.r[0] * hw + o.r[0] / l * e), o.z + sd * (o.r[2] * hw + o.r[2] / l * e)), drop = y - at(2.2); if (drop <= -.6 || drop >= 2.4) return -1e9;
  const foot = at(2.6), mid = mix(y - .05, foot, .55); return d < 1.5 ? mix(y - .03, mid, Math.max(0, d - .45) / 1.05) : mix(mid, foot - .12, (d - 1.5) / 1.1);
}
// a bank of earth from the edge of the road down to the land, so no side of the road deck shows where the two nearly meet
function shoulders(land, path, m, mesh) {
  const { S, N } = path; let p = [], n = [], r = [], ix = []; const flush = () => { if (ix.length) mesh(p, n, r, ix); p = []; n = []; r = []; ix = []; };
  for (const sd of [-1, 1]) { let was = false; for (let i = 0; i < N; i++) {
    const o = S[i], lift = path.flat ? 0 : Math.min(o.edge || 0, 9), hw = o.w / 2, E = [0, 1, 2].map(k => [o.x, o.y, o.z][k] + o.r[k] * sd * hw + o.u[k] * lift), R = [o.r[0] * sd, 0, o.r[2] * sd], l = Math.hypot(R[0], R[2]) || 1; R[0] /= l; R[2] /= l; const at = d => land.h(E[0] + R[0] * d, E[2] + R[2] * d), drop = E[1] - at(2.2), ok = !o.gap && !o.loop && !o.lip?.[sd] && o.surf !== SURF.neon && drop > -.6 && drop < 2.4;
    if (!ok) { was = false; continue; } if (!was && p.length > 9000) flush(); const k0 = p.length / 3; [[-.02, .004, .35, 0], [.45, -.03, .8, .3], [1.5, null, 1, 1.4], [2.6, null, 1, 2.6]].forEach(([d, dy, ny, a], q) => { const g = at(d), y = dy === null ? (q === 2 ? Math.max(g + .04, mix(E[1] - .05, at(2.6), .55)) : at(2.6) - .12) : Math.max(E[1] + dy, q ? g + .02 : -1e9); p.push(E[0] + R[0] * d, y, E[2] + R[2] * d); const s = Math.min(.6, Math.max(0, drop * .35)), L = Math.hypot(s, 1); n.push(R[0] * s / L, 1 / L, R[2] * s / L); r.push(a); });
    if (was) for (let q = 0; q < 3; q++) { const a = k0 - 4 + q, b = k0 + q; if (sd > 0) ix.push(a, a + 1, b, a + 1, b + 1, b); else ix.push(a, b, a + 1, a + 1, b, b + 1); } was = true; } flush(); }
}
