// The car: an original low open-fender prototype, modelled in code by lofting cross-sections.
import { THREE, U, mat, Geo, lin } from './gfx.js';
const G = [0.92, 0.05, 0], MATTE = [0.25, 0.04, 0], CARB = [0.72, 0.045, 0], GLASS = [0.99, 0.08, 0];

// sections: [z, halfWidth, yBottom, yTop, squareness, x offset]; col(z, angle, x, y) -> [rgb, mat]
function loft(g, sec, col, seg = 28, sub = 5, sx = 1) {
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const rows = []; for (let i = 0; i < sec.length - 1; i++) for (let k = 0; k < sub; k++) { const a = sec[Math.max(0, i - 1)], b = sec[i], c = sec[i + 1], d = sec[Math.min(sec.length - 1, i + 2)]; rows.push(b.map((_, q) => cr(a[q] ?? 0, b[q] ?? 0, c[q] ?? 0, d[q] ?? 0, k / sub))); } rows.push(sec[sec.length - 1]);
  const P = rows.map(([z, w, y0, y1, n, x = 0]) => { const r = []; for (let j = 0; j < seg; j++) { const a = j / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / n, px = Math.sign(c) * Math.abs(c) ** e * Math.max(w, 0.001), py = (y0 + y1) / 2 + Math.sign(s) * Math.abs(s) ** e * (y1 - y0) / 2; r.push([(px + x) * sx, py, z]); } return r; });
  const R = P.length, k0 = g.count, at = (i, j) => P[Math.max(0, Math.min(R - 1, i))][(j + seg) % seg];
  for (let i = 0; i < R; i++) for (let j = 0; j < seg; j++) {
    const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1), e = b.map((v, q) => v - a[q]), f = d.map((v, q) => v - c[q]); let n = [f[1] * e[2] - f[2] * e[1], f[2] * e[0] - f[0] * e[2], f[0] * e[1] - f[1] * e[0]].map(v => v * sx); const l = Math.hypot(...n) || 1; n = n.map(v => v / l);
    const [cc, m] = col(P[i][j][2], j / seg, P[i][j][0] * sx, P[i][j][1], n); g.v(...P[i][j], ...n, cc, m);
  }
  const tri = (a, b, c) => sx > 0 ? g.i.push(a, b, c) : g.i.push(a, c, b);
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < seg; j++) { const a = k0 + i * seg + j, b = k0 + i * seg + (j + 1) % seg, c = a + seg, d = b + seg; tri(a, b, c); tri(b, d, c); }
  for (const [i, dir] of [[0, 1], [R - 1, -1]]) { const m = P[i].reduce((s, p) => s.map((v, q) => v + p[q] / seg), [0, 0, 0]), nz = dir > 0 ? -1 : 1, [cc, mm] = col(m[2], 0.25, m[0], m[1], [0, 0, nz]), k = g.v(...m, 0, 0, nz, cc, mm); const q0 = g.count; for (let j = 0; j < seg; j++) g.v(...P[i][j], 0, 0, nz, cc, mm); for (let j = 0; j < seg; j++) dir > 0 ? tri(k, q0 + (j + 1) % seg, q0 + j) : tri(k, q0 + j, q0 + (j + 1) % seg); }
}

export const LIVERIES = { ember: ['#ff4a1c', '#ffffff', '#10131c'], azure: ['#0f8fff', '#ffffff', '#10131c'], lime: ['#9be11d', '#10131c', '#10131c'], ghost: ['#cfe9ff', '#7fb8ff', '#26405f'] };
export function buildCar(livery = 'ember') {
  const [A, B, D] = LIVERIES[livery].map(h => lin(h)), blk = lin('#0b0d12'), carb = lin('#14171e'), g = new Geo();
  const wht = [0.9, 0.95, 1], body = (z, a, x, y, n) => {
    if (n[1] < -0.55) return [carb, CARB];     if (z < -1.72 && y < -0.08) return [carb, CARB];
    if (z > 1.86) return [carb, CARB]; return [A, G];
  };
  // tub
  loft(g, [[-2.28, 0.10, -0.24, -0.16, 2.4], [-2.12, 0.33, -0.27, -0.055, 2.6], [-1.7, 0.45, -0.3, 0.09, 2.7], [-1.1, 0.52, -0.31, 0.24, 2.7], [-0.5, 0.64, -0.31, 0.35, 2.8], [0.2, 0.74, -0.31, 0.41, 2.9], [0.8, 0.74, -0.3, 0.41, 2.9], [1.35, 0.62, -0.27, 0.37, 2.7], [1.8, 0.46, -0.2, 0.30, 2.6], [2.02, 0.36, -0.13, 0.25, 2.6]], body, 36, 5);
  // canopy
  const gl = lin('#05070d'); loft(g, [[-0.98, 0.10, 0.10, 0.24, 2.1], [-0.75, 0.29, 0.10, 0.39, 2.2], [-0.35, 0.41, 0.1, 0.62, 2.3], [0.1, 0.44, 0.1, 0.715, 2.3], [0.55, 0.41, 0.1, 0.7, 2.3], [0.95, 0.3, 0.1, 0.6, 2.2], [1.45, 0.14, 0.1, 0.45, 2.1], [1.75, 0.05, 0.1, 0.33, 2]], (z, a, x, y) => { const ax = Math.abs(x); if (z > 0.72 || (ax < 0.055 && z > -0.2) || y < 0.36 + (z < -0.3 ? (z + 0.3) * 0.4 : 0) || (Math.abs(z - 0.28) < 0.05 && y > 0.4)) return [A, G]; return [gl, GLASS]; }, 32, 7);
  // roof intake and spine fin
  loft(g, [[0.02, 0.13, 0.68, 0.84, 3], [0.3, 0.14, 0.62, 0.86, 3], [0.9, 0.08, 0.5, 0.78, 2.6], [1.5, 0.025, 0.36, 0.66, 2.2], [1.92, 0.012, 0.28, 0.62, 2]], (z) => [z < 0.04 ? blk : z < 0.2 ? carb : A, z < 0.04 ? MATTE : G], 18, 4);
  for (const s of [-1, 1]) {
    // side pods
    loft(g, [[-0.62, 0.17, -0.24, 0.1, 3.4, 0.76], [-0.35, 0.23, -0.29, 0.17, 3.2, 0.76], [0.2, 0.25, -0.31, 0.2, 3, 0.77], [0.75, 0.21, -0.3, 0.18, 3, 0.74], [1.05, 0.1, -0.26, 0.12, 2.6, 0.66]], (z, a, x, y, n) => z < -0.6 ? [blk, MATTE] : n[1] < -0.5 || y < -0.2 ? [carb, CARB] : [A, [0.93, 0.05, 0]], 22, 5, s);
    // fenders wrap the wheels
    for (const [wz, r, x, w, a0, a1] of [[-1.42, 0.47, 0.87, 0.19, 0.42, 2.75], [1.3, 0.5, 0.91, 0.21, 0.32, 2.62]]) {
      const n = 16, k0 = g.count, prof = [[-1, -0.012], [-0.97, 0.03], [-0.6, 0.055], [0, 0.065], [0.6, 0.055], [0.97, 0.03], [1, -0.012]], c0 = -0.13;
      for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n, taper = 1 - 0.28 * Math.abs(i / n * 2 - 1) ** 3, lift = 0.05 * Math.sin(Math.PI * i / n); for (const [u, h] of prof) { const R = r + h + lift, cy = Math.sin(t) * R + c0, cz = wz - Math.cos(t) * R; const nx = u * 0.75, q = Math.sqrt(1 - nx * nx); g.v(s * (x + u * w * taper), cy, cz, s * nx, Math.sin(t) * q, -Math.cos(t) * q, Math.abs(u + 0.6 * 0) < 0.3 && i > 2 && i < n - 1 ? A : A, G); } }
      const m = prof.length; for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = k0 + i * m + j, b = a + 1, c = a + m, d = c + 1; s > 0 ? g.i.push(a, c, b, b, c, d) : g.i.push(a, b, c, b, d, c); }
      // liner
      for (let i = 0; i < n; i++) { const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n, f = (t, u) => [s * (x + u * w * 0.95), Math.sin(t) * (r - 0.012) + c0, wz - Math.cos(t) * (r - 0.012)]; s > 0 ? g.quad(f(t0, 1), f(t0, -1), f(t1, -1), f(t1, 1), blk, MATTE) : g.quad(f(t0, -1), f(t0, 1), f(t1, 1), f(t1, -1), blk, MATTE); }
    }
    // suspension arms, headlight blade, tail light, exhaust, mirrors, floor edge
    for (const [z, y] of [[-1.55, -0.02], [-1.3, -0.16], [1.18, -0.14], [1.42, 0.02]]) g.tube([[s * 0.38, y + 0.04, z * 0.98], [s * 0.82, y - 0.08, z]], 0.024, carb, CARB, 6);
    g.box([s * 0.3, -0.045, -2.0], 0.13, 0.014, 0.05, [1, 0.97, 0.9], [0.5, 0.05, 1], [0.93, 0, s * 0.36], [-s * 0.36, 0, 0.93]);
    g.box([s * 0.87, 0.2, -1.84], 0.10, 0.012, 0.03, [1, 0.97, 0.9], [0.5, 0.05, 0.9]);
    g.tube([[s * 0.17, 0.09, 1.8], [s * 0.17, 0.1, 2.12]], 0.082, lin('#6d7178'), [0.85, 0.5, 0], 14); { const k = g.count, hot = lin('#5a1c08'), hm = [0.1, 0.04, 0.1]; g.v(s * 0.17, 0.1, 2.09, 0, 0, 1, hot, hm); for (let q = 0; q <= 14; q++) { const a = q / 14 * 6.2832; g.v(s * 0.17 + Math.cos(a) * 0.07, 0.1 + Math.sin(a) * 0.07, 2.121, 0, 0, 1, blk, MATTE); if (q) g.i.push(k, k + q, k + q + 1); } }
    g.tube([[s * 0.5, 0.36, -0.42], [s * 0.72, 0.44, -0.38]], 0.018, carb, CARB, 6); loft(g, [[-0.47, 0.03, 0.41, 0.49, 2.4, 0.79], [-0.4, 0.08, 0.39, 0.51, 2.6, 0.79], [-0.32, 0.08, 0.39, 0.51, 3, 0.79]], z => [z > -0.33 ? blk : B, G], 14, 3, s);
    g.box([s * 0.8, -0.33, 0.15], 0.3, 0.022, 1.0, carb, CARB); g.box([s * 1.08, -0.29, 0.2], 0.014, 0.06, 0.8, B, G);
  }
  // splitter, dive planes, diffuser
  g.box([0, -0.335, -1.98], 0.98, 0.016, 0.34, carb, CARB); g.box([0, -0.322, -2.31], 0.96, 0.02, 0.014, B, G); for (const s of [-1, 1]) { g.box([s * 0.985, -0.25, -1.98], 0.012, 0.1, 0.3, A, G); for (const y of [-0.2, -0.1]) g.box([s * 0.8, y, -1.93], 0.15, 0.01, 0.12, carb, CARB, [1, 0, 0], [0, -0.35, 0.93]); }
  for (let i = -3; i <= 3; i++) g.box([i * 0.17, -0.245, 1.93], 0.009, 0.055, 0.23, carb, CARB); g.box([0, -0.2, 1.9], 0.66, 0.012, 0.32, carb, CARB, [1, 0, 0], [0, 0.32, 0.95]);
  // rear wing
  { const y = 0.79, z = 2.0, W = 0.97, foil = [[-0.21, 0.0], [-0.17, 0.034], [-0.05, 0.042], [0.1, 0.03], [0.21, 0.052], [0.21, 0.044], [0.08, -0.002], [-0.08, -0.018], [-0.18, -0.016]]; const n = foil.length; for (let k = 0; k < n; k++) { const a = foil[k], b = foil[(k + 1) % n]; for (let e = 0; e < 8; e++) { const x0 = -W + e * W / 4, x1 = x0 + W / 4, up = k < 4; g.quad([x1, y + a[1], z + a[0]], [x0, y + a[1], z + a[0]], [x0, y + b[1], z + b[0]], [x1, y + b[1], z + b[0]], up && (e === 0 || e === 7) ? B : up ? A : carb, G); } }
    for (const s of [-1, 1]) { g.box([s * W, y - 0.05, z], 0.013, 0.15, 0.27, B, G); g.box([s * (W + 0.014), y - 0.1, z], 0.004, 0.035, 0.27, A, G); g.box([s * 0.36, 0.52, 1.86], 0.016, 0.28, 0.1, carb, CARB, [1, 0, 0], [0, 0.1, 0.995], 0.8, [0, 0.97, 0.24]); } }
  const M = mat({ vertexColors: true, uniforms: { uA: { value: new THREE.Vector3(...A) }, uB: { value: new THREE.Vector3(...B) } }, vs: 'attribute vec3 aMat;varying vec3 vW,vN,vC,vM,vL;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;vC=color;vM=aMat;vL=position;gl_Position=projectionMatrix*viewMatrix*w;}', fs: /* glsl */`
    varying vec3 vW,vN,vC,vM,vL;uniform vec3 uA,uB;
    void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);float nl=sat(dot(n,uSun)),nv=sat(dot(n,v));float sh=shadowS(vW,n)*shadowC(vW+n*.03);vec3 alb=vC;
     if(vM.x>.9&&vM.x<.96&&distance(vC,uA)<.02){float ax=abs(vL.x),w=fwidth(ax)+1e-4,o=.17-vL.z*.012;float st=smoothstep(o+w,o-w,ax)*smoothstep(.05-w,.05+w,ax)*step(ax,.24);
       float q=vL.z+vL.y*1.1,w2=fwidth(q)+1e-4;float sl=smoothstep(.0,w2,q-.02)*smoothstep(w2,0.,q-.2)+smoothstep(0.,w2,q-.28)*smoothstep(w2,0.,q-.34);sl*=step(.924,vM.x);alb=mix(alb,uB,sat(max(st*step(vM.x,.9245),sl)));}
     float ao=mix(.45,1.,sat(vL.y*1.6+.75))*mix(.75,1.,sat(n.y*.5+.6));vec3 am=ambient(n);vec3 c=alb*(uSunCol*nl*sh+am*ao);
     float fr=vM.y+(vM.x*vM.x-vM.y)*pow(1.-nv,4.5)*.8;vec3 r=reflect(-v,n);vec3 e=textureLod(uEnv,r,(1.-vM.x)*7.).rgb;e=mix(e,vec3(.06,.065,.075)+uBounce*.12,smoothstep(.06,-.1,r.y));
     vec3 h=normalize(uSun+v);c+=e*fr*ao*1.15+uSunCol*sh*nl*(pow(sat(dot(n,h)),900.)*9.+pow(sat(dot(n,h)),60.)*.12)*vM.x;
     c+=alb*pow(nv,2.)*.05*step(.9,vM.x);c+=vC*vM.z*2.2;gl_FragColor=vec4(enc(haze(c,vW)),vM.z*.8);}` });
  const root = new THREE.Group(), bodyM = new THREE.Mesh(g.build(), M); root.add(bodyM);
  // tail light bar on its own material so it can flare under braking
  const tl = new Geo(); tl.box([0, 0.245, 2.03], 0.3, 0.014, 0.02, [1, 0.03, 0.02], MATTE); for (const s of [-1, 1]) { tl.box([s * 0.9, 0.24, 1.73], 0.13, 0.016, 0.03, [1, 0.03, 0.02], MATTE); tl.box([s * 0.42, 0.21, 2.0], 0.014, 0.05, 0.03, [1, 0.03, 0.02], MATTE); }
  const TM = mat({ vertexColors: true, uniforms: { uB: { value: 0 } }, vs: 'attribute vec3 aMat;varying vec3 vC;void main(){vC=color;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}', fs: 'varying vec3 vC;uniform float uB;void main(){gl_FragColor=vec4(enc(vC*(.7+uB*1.6)+vec3(uB*.25)),.35+.65*uB);}' }); root.add(new THREE.Mesh(tl.build(), TM));
  // wheels
  const wg = new Geo(), R = 0.385, wd = 0.165, prof = [[-1, 0.62], [-1.0, 0.72], [-0.98, 0.86], [-0.86, 0.965], [-0.6, 1], [0.6, 1], [0.86, 0.965], [0.98, 0.86], [1.0, 0.72], [1, 0.62]], sg = 40, tyre = lin('#14151a');
  { const k0 = wg.count, m = prof.length; for (let i = 0; i <= sg; i++) { const t = i / sg * 6.28318, c = Math.cos(t), s = Math.sin(t); prof.forEach(([x, r], j) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(m - 1, j + 1)], dx = (b[0] - a[0]) * wd, dr = (b[1] - a[1]) * R, l = Math.hypot(dx, dr), nr = dx / l, nx = -dr / l; wg.v(x * wd, r * R * s, r * R * c, nx, nr * s, nr * c, tyre, [0.35, 0.04, 0]); }); } for (let i = 0; i < sg; i++) for (let j = 0; j < m - 1; j++) { const a = k0 + i * m + j, b = a + 1, c = a + m, d = c + 1; wg.i.push(a, b, c, b, d, c); } }
  for (const s of [-1, 1]) { const X = s * wd * 0.72, rim = lin('#c4cbd6'), rm = [0.88, 0.55, 0]; for (let k = 0; k < 10; k++) { const a = (k >> 1) / 5 * 6.2832 + (k & 1 ? 0.14 : -0.14), c = Math.cos(a), q = Math.sin(a); wg.box([X, c * 0.13, q * 0.13], 0.016, 0.115, 0.017, rim, rm, [1, 0, 0], [0, -q, c], 0.9, [0, c, q]); } const pts = [], pt2 = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.2832; pts.push([X, Math.cos(a) * 0.243, Math.sin(a) * 0.243]); } wg.tube(pts, 0.022, A, G, 6); wg.tube([[X - s * 0.02, 0, 0], [X + s * 0.03, 0, 0]], [0.055, 0.035], rim, rm, 12); void pt2; }
  { const pts = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * 6.2832; pts.push([0, Math.cos(a) * 0.12, Math.sin(a) * 0.12]); } wg.tube(pts, 0.075, lin('#50555f'), [0.7, 0.4, 0], 6); }
  const wgeo = wg.build(), WM = mat({ vertexColors: true, vs: 'attribute vec3 aMat;varying vec3 vW,vN,vC,vM,vL;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;vC=color;vM=aMat;vL=position;gl_Position=projectionMatrix*viewMatrix*w;}', fs: 'varying vec3 vW,vN,vC,vM,vL;void main(){vec3 n=normalize(vN);float sh=shadowS(vW,n)*shadowC(vW+n*.03);gl_FragColor=vec4(enc(haze(lit(vC,n,vW,vM.x,vM.y,.75,sh),vW)),0.);}' });
  const wheels = [0, 1, 2, 3].map(i => { const h = new THREE.Group(), m = new THREE.Mesh(wgeo, WM); if (i >= 2) m.scale.set(1.12, 1.05, 1.05); h.add(m); root.add(h); return { h, m }; });
  root.traverse(o => { o.renderOrder = 1; o.frustumCulled = false; });
  return { root, wheels, brake: TM.uniforms.uB, body: bodyM };
}
export function ghostMaterial() { return mat({ transparent: true, vs: 'varying vec3 vW,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}', uniforms: { uFade: { value: 1 } }, fs: 'varying vec3 vW,vN;uniform float uFade;void main(){vec3 v=normalize(cameraPosition-vW);float f=pow(1.-abs(dot(normalize(vN),v)),2.);gl_FragColor=vec4(enc(mix(vec3(.12,.45,.95),vec3(.6,.9,1.),f)),(.08+.55*f)*uFade);}' }); }
