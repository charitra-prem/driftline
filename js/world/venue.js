// The new look of what a race track is built from: truss gates with LED screens, chevron boards, grandstands and banner flags.
// They fill the same footprints as the old ones, so what stands where does not depend on the look.
import { THREE, lin, mat } from '../gfx.js';
import { PRINTS } from './skin.js';

export const TONE = { concrete: lin('#aaa79e'), slab: lin('#8b8982'), steel: lin('#8d949b'), dark: lin('#33383e'), black: lin('#15171a'), red: lin('#b4271c'), white: lin('#dedbd2'), blue: lin('#23466f') };
const ROUGH = [.22, .035, 0], METAL = [.52, .12, 0], PAINT = [.45, .05, 0], add = (a, ...m) => a.map((v, k) => v + m.reduce((s, [d, w]) => s + d[k] * w, 0));

// a square lattice mast or beam from a to b: four chords and one diagonal per side and bay. X and Y are the directions across it, hx and hy half its width
export function truss(g, a, b, X, Y, hx, hy, col, bay = 1.5, r = .075) {
  const L = Math.hypot(...b.map((v, k) => v - a[k])), n = Math.max(1, Math.round(L / bay)), at = (t, sx, sy) => add(a.map((v, k) => v + (b[k] - v) * t), [X, sx * hx], [Y, sy * hy]), Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const q of Q) g.tube([at(0, ...q), at(1, ...q)], r, col, METAL, 5);
  for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) { const p = Q[s], q = Q[(s + 1) % 4], e = i & 1 ? [q, p] : [p, q]; g.tube([at(i / n, ...e[0]), at((i + 1) / n, ...e[1])], r * .55, col, METAL, 3); }
}
// row 0 start, 1 checkpoint, 2 finish
// hw: from the middle of the road to each mast (-1 left, 1 right), foot: how high above the road's plane its ground is
export function gate(g, boards, o, hw, foot, H, row) {
  const R = o.r, U = o.u, F = o.f, c = [o.x, o.y, o.z], at = (u, h, d = 0) => add(c, [R, u], [U, h], [F, d]), tone = row === 1 ? TONE.dark : TONE.steel, lamp = row === 1 ? lin('#39bfff') : lin('#ffffff'), wrap = row === 1 ? TONE.black : row === 2 ? TONE.red : TONE.blue;
  for (const s of [-1, 1]) {
    const u = s * (hw[s] + .5), b = foot[s], y = Math.max(b, -1.5); g.box(at(u, b - .2), .95, 1.25, .95, TONE.concrete, ROUGH, R, F, 1, U); truss(g, at(u, b + 1), at(u, H + 2.3), R, F, .52, .52, tone, b < -8 ? 2.6 : 1.45);
    g.box(at(u, y + 3), .66, 1.75, .66, wrap, PAINT, R, F, 1, U); g.box(at(u, y + 4.81), .7, .06, .7, TONE.white, PAINT, R, F, 1, U); // banner round the foot
    const l0 = y + 5.2, l1 = H - .1; if (l1 > l0 + 1) for (const d of [-1, 1]) g.box(at(u - s * .1, (l0 + l1) / 2, d * .6), .07, (l1 - l0) / 2, .03, lamp, [.3, .04, 1], R, F, 1, U); // a strip of light up each mast
  }
  truss(g, at(-hw[-1], H + 1), at(hw[1], H + 1), U, F, 1.05, .62, tone, 1.9);
  const w = Math.min(hw[-1], hw[1], 9) - .3; for (const s of [1, -1]) { const d = -.98 * s; g.box(at(0, H + 1, d * .88), w + .14, 1.12, .1, TONE.black, PAINT, R, F, 1, U); boards.add(row, at(-w * s, H - .02, d), at(w * s, H - .02, d), at(w * s, H + 2.02, d), at(-w * s, H + 2.02, d)); }
  for (let q = -2; q <= 2; q++) g.box(at(q * w * .42, H - .32), .32, .1, .22, lamp, [.3, .04, 1], R, F, 1, U); // lamps that light the road below
}
// P(a, y, e): a along the board, y up, e towards the driver. s: 1 when the bend goes to the driver's right
// legs: how far the ground is below the board's foot
export function chevrons(g, boards, P, W, y0, y1, s, r, f, legs, solids) {
  boards.add(7, P(-W, y0, .14), P(W, y0, .14), P(W, y1, .14), P(-W, y1, .14), s > 0 ? [0, 278 / 1024] : [278 / 1024, 0]);
  g.box(P(0, (y0 + y1) / 2, .04), W + .05, (y1 - y0) / 2 + .05, .07, TONE.steel, METAL, r, f); for (const a of [-1.9, 1.9]) { const h = (y1 + legs + .8) / 2, c = P(a, y1 - h, -.1); g.box(c, .07, h, .07, TONE.steel, METAL, r, f); if (legs > .1) solids.post(c[0], c[2], .1, c[1] - h, c[1] + h, 'corner board'); }
}
// P(a, b, h): a along the road, b away from it, h up. Calls sit(x, y, z) for every spectator
export function stand(g, boards, P, F, R, sd, len, rows, base, hh, r, sit) {
  const deep = rows * 1.5, back = base + deep, seat = [TONE.blue, lin('#59636c')], box = (a, b, h, x, y, z, c, m = ROUGH) => g.box(P(a, b, h), x, y, z, c, m, F, R);
  for (let k = 0; k < rows; k++) { const d = base + k * 1.5, h = k * .75; box(0, d, h - .6, len / 2, .6, .75, TONE.slab);
    for (let b = 0; b < 4; b++) { const a = (b - 1.5) * len / 4, w = len / 8 - .55, c = seat[(b + (k > 4)) & 1]; box(a, d + .42, h + .42, w, .04, .22, c, PAINT); box(a, d + .64, h + .64, w, .22, .035, c, PAINT); for (let u = -w + .4; u < w - .2; u += .8) if (r() < .72) sit(P(a + u + (r() - .5) * .2, d - .12, h), r); } }
  box(0, base + deep / 2 - .75, -1.1 - hh / 2, len / 2, hh / 2, deep / 2, TONE.slab); box(0, base - 1.25, -.7 - hh / 2, len / 2, hh / 2 + .75, .12, TONE.concrete); // body and front wall
  const n = Math.round(len / 9), w = len / n, q = -sd; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * w, A = a - q * (w / 2 - .06), B = a + q * (w / 2 - .06), b = base - 1.40; boards.add(PRINTS[(i * 3 + 1) % PRINTS.length], P(A, b, -.42), P(B, b, -.42), P(B, b, .66), P(A, b, .66)); }
  for (const h of [.95, 1.2]) g.tube([P(-len / 2, base - 1.2, h), P(len / 2, base - 1.2, h)], .03, TONE.steel, METAL, 4); // handrail
  // back wall, steel frame and a thin roof that hangs forward
  box(0, back + .15, rows * .375 + 1.2, len / 2, rows * .375 + 1.9, .08, TONE.dark); const top = t => [base + deep + 1.2 - t * (deep + 1.4), 9.1 + t * 2.3];
  for (let i = 0; i <= 4; i++) { const a = -len / 2 + i * len / 4; g.tube([P(a, back + .45, -hh), P(a, back + .45, 9.1)], .17, TONE.steel, METAL, 6); const [b0, h0] = top(0), [b1, h1] = top(1); g.tube([P(a, b0, h0 - .16), P(a, b1, h1 - .16)], .13, TONE.steel, METAL, 5); g.tube([P(a, back + .45, 6.3), P(a, ...top(.42).map((v, k) => v - k * .2))], .1, TONE.steel, METAL, 5); }
  { const [b0, h0] = top(0), [b1, h1] = top(1), l = len / 2 + 1, m = Math.round(len / 2.5), c = TONE.white, lo = TONE.steel.map(v => v * .7); for (let i = 0; i < m; i++) { const u0 = -l + 2 * l * i / m, u1 = u0 + 2 * l / m, um = u0 + (u1 - u0) * .84, e = q > 0 ? [u0, um, u1] : [u1, u0 + (u1 - u0) * .16, u0], Q = (x, y, z, col, m2) => g.quad(P(x, b1, h1 + z), P(y, b1, h1 + z), P(y, b0, h0 + z), P(x, b0, h0 + z), col, m2); Q(e[0], e[1], .1, c, PAINT); Q(e[1], e[2], .14, c.map(v => v * .72), PAINT); }
    const e = q * l; g.quad(P(e, b1, h1), P(-e, b1, h1), P(-e, b0, h0), P(e, b0, h0), lo, ROUGH); box(0, b1, h1 - .05, l, .32, .05, TONE.red, PAINT); for (let i = 0; i < 8; i++) box((i - 3.5) * len / 8, b1 + .5, h1 - .22, .5, .04, .12, lin('#fff1d8'), [.3, .04, 1]); }
}
// upright banner flags: one draw for all cloths, the poles go into the shared mesh. at: list of [x, foot, z, top, number]
export function flags(group, g, at, cols) {
  const p = [], c = [], q = [], ix = [], W = 1.05, L = 4.6, nx = 4, ny = 6;
  for (const [x, y0, z, y1, k] of at) { g.tube([[x, y0, z], [x, y1, z]], [.075, .045], TONE.steel, METAL, 6); const k0 = p.length / 3; for (let b = 0; b <= ny; b++) for (let a = 0; a <= nx; a++) { p.push(x, y1 - .1 - b / ny * L + (a / nx) * .25, z); q.push(a / nx * W, b / ny, x * .3 + z * .2); const e = b > 0 && b < 2 ? TONE.white : cols[k % cols.length]; c.push(...e); if (a && b) { const v = k0 + b * (nx + 1) + a; ix.push(v - nx - 2, v - nx - 1, v - 1, v - 1, v - nx - 1, v); } } }
  if (!ix.length) return; const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); ge.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); ge.setAttribute('aF', new THREE.Float32BufferAttribute(q, 3)); ge.setIndex(ix);
  const m = new THREE.Mesh(ge, mat({ vertexColors: true, side: THREE.DoubleSide, vs: `attribute vec3 aF;uniform float uTime,uWind;varying vec3 vW,vC,vN;void main(){float t=aF.x,g=.35+.65*min(uWind,2.),s=uTime*3.4+aF.z-t*3.2+aF.y*1.8,w=sin(s)*.17*g*t;vec2 d=normalize(vec2(.92,.38)),e=vec2(-d.y,d.x);vec3 p=position;p.xz+=d*t+e*(w+.10*t*t);
    vec2 n=normalize(e+d*cos(s)*.55*g);vN=vec3(n.x,.08*sin(s),n.y);vC=color;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fs: `varying vec3 vW,vC,vN;void main(){vec3 n=normalize(vN),v=cameraPosition-vW;if(dot(n,v)<0.)n=-n;float sh=shadowS(vW,n);gl_FragColor=vec4(enc(haze(lit(vC,n,vW,.2,.03,1.,sh)+vC*uSunCol*.28*sat(-dot(n,uSun))*sh,vW)),0.);}` }));
  m.frustumCulled = false; m.renderOrder = 9; m.userData.noShadow = true; m.userData.cloth = true; group.add(m);
}
