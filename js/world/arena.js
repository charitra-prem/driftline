// Grandstands for the camera-like picture (?ultra=1): every seat, a steel frame, a roof on trusses and the fence in front. Same call as stand() in venue.js.
import { THREE, lin, mat } from '../gfx.js';
import { BRANDS } from './paddock.js';
import { TONE, truss } from './venue.js';

const ROUGH = [.22, .035, 0], METAL = [.50, .10, 0], PAINT = [.45, .05, 0], GREY = lin('#6f757a'), DARK = lin('#24282c'), SEATS = [lin('#2c3e57'), lin('#39424c'), lin('#7c8288')];
export const fence = [];
export function stadium(g, boards, P, F, R, sd, len, rows, base, hh, r, sit) {
  const deep = rows * 1.5, back = base + deep, up = rows * .75, q = -sd, box = (a, b, h, x, y, z, c, m = ROUGH) => g.box(P(a, b, h), x, y, z, c, m, F, R), bays = Math.round(len / 6), aisles = [...Array(Math.round(len / 14) + 1).keys()].map(i => (i / Math.round(len / 14) - .5) * (len - 1.6));
  for (let k = 0; k < rows; k++) {
    const d = base + k * 1.5, h = k * .75; box(0, d, h - .14, len / 2, .14, .78, TONE.slab); box(0, d - .74, h - .45, len / 2, .32, .06, TONE.slab.map(v => v * .8));
    for (const x of aisles) { box(x, d - .46, h + .19, .6, .19, .28, TONE.concrete); if (k % 2) g.tube([P(x + .66, d, h), P(x + .66, d, h + .95), P(x + .66, d - 1.4, h + .2)], .022, TONE.steel, METAL, 4); }
    for (let a = -len / 2 + .5; a < len / 2 - .3; a += .56) { if (aisles.some(x => Math.abs(x - a) < .92)) continue; const c = SEATS[r() < .06 ? 2 : (Math.floor(a / 9 + 50) + (k > rows / 2 ? 1 : 0)) & 1]; box(a, d + .36, h + .42, .23, .025, .21, c, PAINT); box(a, d + .57, h + .66, .23, .22, .025, c, PAINT); if (r() < .55) sit(P(a + (r() - .5) * .12, d + .1, h), r); }
  }
  box(0, base - 1.25, -.7 - hh / 2, len / 2, hh / 2 + .75, .14, TONE.concrete); box(0, base - 1.0, -.62, len / 2, .10, .5, TONE.slab); // front wall and walkway
  const n = Math.round(len / 7), w = len / n; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * w, A = a - q * (w / 2 - .06), B = a + q * (w / 2 - .06), b = base - 1.42; boards.signs.put(BRANDS[(i * 5 + 1) % BRANDS.length], P(A, b, -.42), P(B, b, -.42), P(B, b, .66), P(A, b, .66)); }
  for (const h of [.5, .8, 1.1]) g.tube([P(-len / 2, base - 1.2, h), P(len / 2, base - 1.2, h)], .022, TONE.steel, METAL, 4);
  // steel under and behind the terrace, open to look through
  const rt = up + 4.2, tip = base - 1.6, roof = t => [back + 1.6 - t * (back + 1.6 - tip), rt + t * 1.9];
  for (let i = 0; i <= bays; i++) {
    const a = -len / 2 + i * len / bays, y0 = -hh; for (const [b, top, rr] of [[back + .5, rt, .16], [base + deep * .55, up * .55 - .3, .13], [base + deep * .2, up * .2 - .3, .13]]) g.tube([P(a, b, y0), P(a, b, top)], rr, GREY, METAL, 6);
    g.tube([P(a, base - .6, -.5), P(a, back + .3, up - .5)], .15, GREY, METAL, 5); g.tube([P(a, back + .5, y0 + .4), P(a, base + deep * .55, up * .55 - .8)], .07, GREY, METAL, 4); g.tube([P(a, back + .5, up * .5), P(a, base + deep * .55, y0 + .4)], .07, GREY, METAL, 4);
    const [b0, h0] = roof(-.02), [b1, h1] = roof(1); truss(g, P(a, b0, h0 - .75), P(a, b1 + .3, h1 - .45), [0, 1, 0], F, .55, .16, TONE.steel, 1.9, .055); g.tube([P(a, back + .5, up + .8), P(a, ...roof(.34).map((v, k) => v - k * 1.3))], .09, TONE.steel, METAL, 5);
    if (i < bays) { const a2 = a + len / bays; for (const h of [y0 + 3, up * .5, up]) g.tube([P(a, back + .5, h), P(a2, back + .5, h)], .06, GREY, METAL, 4); if (i % 3 === 0) { g.tube([P(a, back + .5, y0), P(a2, back + .5, up * .5)], .05, GREY, METAL, 4); g.tube([P(a2, back + .5, y0), P(a, back + .5, up * .5)], .05, GREY, METAL, 4); } }
  }
  for (let t = .04; t < 1; t += .135) { const [b, h] = roof(t); g.tube([P(-len / 2 - .8, b, h - .1), P(len / 2 + .8, b, h - .1)], .06, TONE.steel, METAL, 4); }
  { const [b0, h0] = roof(-.03), [b1, h1] = roof(1), l = len / 2 + 1.2, m = Math.round(len / .9), c = lin('#a9aeb0'); for (let i = 0; i < m; i++) { const u0 = -l + 2 * l * i / m, u1 = u0 + 2 * l / m, um = u0 + (u1 - u0) * .6, e = q > 0 ? [u0, um, u1] : [u1, um, u0], Q = (x, y, z, s) => g.quad(P(x, b1, h1 + z), P(y, b1, h1 + z), P(y, b0, h0 + z), P(x, b0, h0 + z), c.map(v => v * s), PAINT); Q(e[0], e[1], .07, 1); Q(e[1], e[2], .02, .62); }
    const e = q * l; g.quad(P(e, b1, h1), P(-e, b1, h1), P(-e, b0, h0), P(e, b0, h0), lin('#7d8283'), ROUGH); box(0, b1 - .05, h1 - .12, l, .30, .06, lin('#d5d5d0'), PAINT); box(0, b1 - .08, h1 - .34, l, .05, .07, TONE.red, PAINT);
    for (let i = 0; i < bays; i++) { const a = -len / 2 + (i + .5) * len / bays; g.tube([P(a, b1 + .8, h1 - .5), P(a, b1 + .8, h1 - 1.1)], .03, DARK, METAL, 4); box(a, b1 + .8, h1 - 1.2, .28, .16, .2, DARK, METAL); }
    // printed boards standing on the roof
    const k = Math.round(len / 13); for (let i = 0; i < k; i++) { const a = (i - (k - 1) / 2) * len / k, W = 4.6, A = a - q * W, B = a + q * W, bb = b1 + 1.2, y = h1 + .5; boards.signs.put(BRANDS[(i * 5 + 3) % BRANDS.length], P(A, bb, y), P(B, bb, y), P(B, bb, y + 1.15), P(A, bb, y + 1.15)); box(a, bb + .12, y + .57, W + .06, .62, .06, DARK, PAINT); for (const s of [-.7, .7]) g.tube([P(a + s * W, bb + .16, y + .9), P(a + s * W, bb + 1.6, h1 - .2)], .05, GREY, METAL, 4); } }
  // the fence between the seats and the track, leaning over at the top
  const fb = base - 3.4, m = Math.round(len / 3), y0 = -hh + .5; for (let i = 0; i <= m; i++) { const a = -len / 2 + i * len / m; g.tube([P(a, fb, y0 - 1.5), P(a, fb, 1.9), P(a, fb - .75, 2.7)], .055, GREY, METAL, 6); }
  for (const [b, h] of [[fb, .55], [fb, 1.25], [fb, 1.9], [fb - .75, 2.7]]) g.tube([P(-len / 2, b, h), P(len / 2, b, h)], .018, TONE.steel, METAL, 3); box(0, fb + .15, y0 - .55, len / 2, 1.0, .14, TONE.concrete);
  fence.push([P(-len / 2, fb, y0 + .4), P(len / 2, fb, y0 + .4), P(len / 2, fb, 1.9), P(-len / 2, fb, 1.9), len, 1.5 - y0], [P(-len / 2, fb, 1.9), P(len / 2, fb, 1.9), P(len / 2, fb - .75, 2.7), P(-len / 2, fb - .75, 2.7), len, 1.1]);
}
// All the wire of a track in one draw. Thin wires fade into a grey veil with distance instead of flickering.
export function wire(group) {
  const p = [], u = [], ix = []; for (const [a, b, c, d, l, h] of fence.splice(0)) { const k = p.length / 3; p.push(...a, ...b, ...c, ...d); u.push(0, 0, l, 0, l, h, 0, h); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); } if (!ix.length) return;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  const o = new THREE.Mesh(g, mat({ transparent: true, side: THREE.DoubleSide, vs: 'varying vec2 vU;varying vec3 vW;void main(){vU=uv;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: 'varying vec2 vU;varying vec3 vW;void main(){vec2 q=vec2(vU.x+vU.y,vU.x-vU.y)*12.;vec2 f=fwidth(q)+1e-4,d=abs(fract(q)-.5),l=clamp((.055+f*.5-(.5-d))/f,0.,1.)*min(vec2(1.),.11/f+.0);l=mix(l,vec2(.10),smoothstep(.5,1.2,f));float a=max(l.x,l.y);gl_FragColor=vec4(enc(haze(vec3(.23,.24,.25)*(uSunCol*.35*shadowS(vW,vec3(0.,1.,0.))+skyLight(vec3(0.,.6,.8))),vW)),a);}' })); o.renderOrder = 40; o.frustumCulled = false; o.userData.noShadow = true; o.userData.solid = ''; group.add(o);
}
// Beams under a bridge: main girders along it and cross beams between them. at(i, across, up): a point under the deck
export function girders(g, at, n, width) {
  for (let i = 0; i < n - 1; i++) for (const k of [-.78, -.28, .28, .78]) { const a = k * width / 2, f = (e, x, y) => at(e, a + x, y); for (const [x0, x1, y0, y1] of [[-.28, .28, -1.25, -1.18], [-.03, .03, -1.18, 0]]) { const c = [f(i, x0, y0), f(i, x1, y0), f(i + 1, x1, y0), f(i + 1, x0, y0)], t = [f(i, x0, y1), f(i, x1, y1), f(i + 1, x1, y1), f(i + 1, x0, y1)]; g.quad(c[0], c[3], c[2], c[1], GREY, PAINT); g.quad(t[0], t[1], t[2], t[3], GREY, PAINT); g.quad(c[1], c[2], t[2], t[1], GREY, PAINT); g.quad(c[3], c[0], t[0], t[3], GREY, PAINT); } }
  for (let i = 0; i < n; i += 3) g.tube([at(i, -.78 * width / 2, -.6), at(i, .78 * width / 2, -.6)], .11, GREY, PAINT, 5);
}
