// The trippy places (themes with `scenery`): a valley of giant mushrooms (bloom), light and crystals over a mirror sea (prism), striped hills from a poster (poster).
// The mushrooms, striped trees and flowers are planted by planting.js like any other tree; everything else is put up here.
import { Geo, THREE, lin, mat, rng } from '../gfx.js';
import { POSTER } from '../look.js';
import { LITE } from '../quality.js';
import { Grove } from './grove.js';
import { Shape, glows, jungle, spores } from './jungle.js';
import { mix } from './util.js';

const TAU = 6.2831853;
// A curved sheet given by at(a, v) -> [x, y, z], both 0 to 1. Its light comes from the sheet itself; `part` tells the material what it is
export function sheet(s, at, na, nv, part, flip = false) {
  const g = [], e = 1e-3; for (let i = 0; i <= nv; i++) { const row = []; for (let j = 0; j <= na; j++) { const a = j / na, v = i / nv, p = at(a, v), q = at(a + e, v), w = at(a - e, v), x = at(a, Math.min(1, v + e)), y = at(a, Math.max(0, v - e)), f = q.map((k, n) => k - w[n]), h = x.map((k, n) => k - y[n]); let n = [f[1] * h[2] - f[2] * h[1], f[2] * h[0] - f[0] * h[2], f[0] * h[1] - f[1] * h[0]], l = Math.hypot(...n); if (l < 1e-12) { n = [0, flip ? 1 : -1, 0]; l = 1; } row.push(s.v(p, n.map(k => k / l * (flip ? -1 : 1)), a, v, part)); } g.push(row); }
  for (let i = 0; i < nv; i++) for (let j = 0; j < na; j++) { const a = g[i][j], b = g[i][j + 1], c = g[i + 1][j], d = g[i + 1][j + 1]; if (flip) s.i.push(a, c, b, b, c, d); else s.i.push(a, b, c, b, d, c); }
}
// two shapes of one material as one, so that they are drawn together
export const join = (...gs) => { const s = new Shape(); for (const g of gs) { const n = s.a.length, A = g.attributes; for (const [k, l] of [['position', s.p], ['normal', s.n], ['uv', s.u], ['aAo', s.a]]) for (const v of A[k].array) l.push(v); for (const i of g.index.array) s.i.push(i + n); } return s.build(); };
export const turn = (r, y, a, x = 0) => [Math.cos(a * TAU) * r + x, y, Math.sin(a * TAU) * r];

// ---- mushrooms ----
// H: height of the rim, R: how wide, rs: stem, dome: how high the cap rises, sharp: 1 round, more is pointed, lean: how far the stem bends
function mushroom(seed, H, R, rs, dome, sharp, lean, far) {
  const stem = new Shape(), cap = new Shape(), seg = far ? 8 : 20, r = rng(seed), p1 = r() * 6, p2 = r() * 6, bend = y => lean * (Math.max(0, y) / H) ** 2, wob = a => 1 + .045 * Math.sin(a * TAU * 3 + p1) + .022 * Math.sin(a * TAU * 7 + p2), top = H + dome * .30;
  sheet(stem, (a, v) => { const y = -.6 + (top + .6) * v, t = Math.max(0, y / H); return turn(rs * (.86 + .75 * Math.exp(-t * 7) + .22 * t * t) * (1 + .05 * Math.sin(a * TAU * 5 + t * 4)), y, a, bend(y)); }, far ? 5 : 12, far ? 2 : 8, 0, true);
  if (!far) sheet(stem, (a, v) => { const y = H * .74 - v * rs * 1.1 * (1 + .15 * Math.sin(a * TAU * 6)), q = rs * (1.0 + 1.35 * v ** .7) * wob(a); return turn(q, y, a, bend(H * .74)); }, 16, 3, .25, false);
  sheet(cap, (a, v) => { const t = v * 1.72, k = Math.sin(Math.min(t, 1.5708)), w = 1 + (wob(a) - 1) * v; return turn(R * (t > 1.5708 ? 1 - (t - 1.5708) * .16 : k ** (1 / sharp ** .3)) * w, H + dome * Math.max(-.18, Math.cos(t)) ** 1 * (t < 1.5708 ? (1 + (sharp - 1) * .35 * (1 - v)) : 1), a, bend(H)); }, seg, far ? 4 : 10, 1, true);
  sheet(cap, (a, v) => { const w = wob(a), q = mix(R * .975 * w, rs * .9, v); return turn(q, H - dome * .145 + dome * .42 * v ** .6, a, bend(H)); }, seg, far ? 1 : 3, 2, true);
  return { stem: stem.build(), cap: cap.build() };
}
const mushMat = big => mat({ side: THREE.DoubleSide, vs: `attribute float aAo;attribute vec4 aTint;varying vec3 vW,vN,vC;varying vec2 vU;varying float vP,vF,vI;uniform float uTime;
  void main(){vec4 p=vec4(position,1.);vec3 o=instanceMatrix[3].xyz;vI=fract(sin(dot(o.xz,vec2(12.9898,78.233)))*43758.5453);float br=${big ? '.006' : '.018'}*sin(uTime*.9+vI*40.);p.y*=1.+br;p.xz*=1.-br*.8;p=instanceMatrix*p;vW=p.xyz;vN=mat3(instanceMatrix)*normal;vU=uv;vP=aAo;vC=aTint.rgb;vF=aTint.a;gl_Position=projectionMatrix*viewMatrix*p;}`, fs: /* glsl */`
  varying vec3 vW,vN,vC;varying vec2 vU;varying float vP,vF,vI;
  void main(){float dz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(vF>0.?vF<dz:dz<1.+vF)discard;vec3 n=normalize(vN),vd=normalize(cameraPosition-vW);if(!gl_FrontFacing)n=-n;float u=vU.x,v=vU.y,far=length(vW-cameraPosition);
   // five families: colour of the cap, of its spots, and of the light underneath
   vec3 A,B,G;float k=${big ? '.05' : 'vI*5.'};if(k<1.3){A=vec3(.62,.020,.13);B=vec3(1.,.62,.42);G=vec3(1.,.34,.06);}else if(k<2.4){A=vec3(.20,.035,.52);B=vec3(.35,.95,.90);G=vec3(.06,.80,.72);}else if(k<3.4){A=vec3(.86,.20,.025);B=vec3(1.,.80,.42);G=vec3(1.,.12,.42);}else if(k<4.3){A=vec3(.02,.26,.40);B=vec3(.75,.55,1.);G=vec3(.45,.16,1.);}else{A=vec3(.60,.10,.46);B=vec3(1.,.85,.75);G=vec3(1.,.50,.12);}
   vec3 c,em=vec3(0.);float gl=.35,ao=1.,beat=.72+.28*sin(uTime*1.1+vI*30.);
   if(vP<.5){float fib=.5+.5*sin(u*6.2832*${big ? '46.' : '18.'}+sin(v*9.)*1.5);c=mix(vec3(.46,.34,.42),vec3(.70,.58,.60),fib)*mix(.55,1.,smoothstep(.0,.35,v));if(vP>.1){c*=1.1;em=G*.10*v*beat;}else em=G*.16*smoothstep(.45,1.,v)*beat;ao=mix(1.,.55,smoothstep(.75,1.,v));}
   else if(vP<1.5){float str=.5+.5*sin(u*6.2832*${big ? '64.' : '24.'}+v*3.);c=mix(A*1.25,A*.62,smoothstep(.1,.95,v))*(.86+.20*str*v);
    // pale spots in rings, more of them towards the rim; each a low bump
    float rows=${big ? '11.' : '5.5'},q=v*rows,row=floor(q),num=max(3.,floor(row*${big ? '4.6' : '3.4'}+3.));vec2 g=vec2(u*num+row*.37,q);vec2 id=vec2(mod(floor(g.x),num),row),f=fract(g)-.5;float h1=hash1(id*.137+vI),h2=hash1(id*.291+vI+3.);f-=(vec2(h1,h2)-.5)*.34;float rr=(.20+.20*h2)*step(.22,h1),d=length(f*vec2(1.,.92)),fw=fwidth(q)+.02,sp=smoothstep(rr+fw,rr-fw*.5,d)*smoothstep(.5,.62,q)*step(.01,rr);
    c=mix(c,B*.62,sp);em=B*sp*.13*beat+G*pow(v,9.)*.55*beat;gl=mix(.62,.30,sp);n=normalize(n+sp*.25*vec3(f.x,0.,f.y));
    // thin rim: the light shines through
    em+=A*pow(1.-sat(dot(n,vd)),3.)*.35;}
   else{float bl=u*6.2832*${big ? '110.' : '30.'},bw=fwidth(bl),st=mix(.5+.5*sin(bl),.5,sat(bw*.55-.3)),wave=.60+.40*sin(v*7.+uTime*1.6+vI*20.);c=G*.10;em=G*(.10+.62*st*st)*wave*mix(.95,.42,v)*${big ? '.8' : '1.'};gl=.1;ao=.5;}
   vec3 o=lit(c*vC,n,vW,gl,.04,ao,shadowS(vW,n))+em*vC;gl_FragColor=vec4(enc(haze(o,vW)),sat(dot(em,vec3(.22))));}` });
const KINDS = { cap: [3, 5.6, 4.3, .74, 3.3, 1, .5], bell: [8, 7.4, 2.5, .40, 4.6, 1.5, 1.2], parasol: [5, 10.4, 5.4, .46, 1.9, 1.1, 1.0] };
let bloomed, painted;
export function bloomKit() {
  return bloomed ??= (() => { const m = mushMat(false), out = {}; for (const [k, a] of Object.entries(KINDS)) { const n = mushroom(...a, false), f = mushroom(...a, true); out[k] = { name: k, height: a[1] + a[4] * (1 + (a[5] - 1) * .35), wide: a[2] * 1.06 + a[6], low: a[1] - a[4] * .2, firm: .88, trunk: n.stem, near: [{ geo: join(n.stem, n.cap), mat: m }], farther: [{ geo: join(f.stem, f.cap), mat: m }] }; } return out; })();
}

// ---- trees and flowers of the poster ----
const posterMat = float => mat({ side: THREE.DoubleSide, vs: `attribute float aAo;attribute vec4 aTint;varying vec3 vW,vN,vC;varying vec2 vU;varying float vP,vF,vI;uniform float uTime;
  void main(){vec4 p=vec4(position,1.);vec3 o=instanceMatrix[3].xyz;vI=fract(sin(dot(o.xz,vec2(12.9898,78.233)))*43758.5453);float k=p.y*p.y*.0011;p.x+=k*sin(uTime*1.1+o.x*.05);p.z+=k*cos(uTime*.9+o.z*.05);p=instanceMatrix*p;${float ? 'p.y+=3.*sin(uTime*.4+vI*40.);' : ''}vW=p.xyz;vN=mat3(instanceMatrix)*normal;vU=uv;vP=aAo;vC=aTint.rgb;vF=aTint.a;gl_Position=projectionMatrix*viewMatrix*p;}`, fs: POSTER + /* glsl */`
  varying vec3 vW,vN,vC;varying vec2 vU;varying float vP,vF,vI;
  void main(){float dz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(vF>0.?vF<dz:dz<1.+vF)discard;vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float u=vU.x,v=vU.y,id=floor(vI*6.);vec3 cream=vec3(1.,.86,.62),c;float gl=.42;
   if(vP<.5)c=mix(cream,poster(id+3.),.12);
   else if(vP<1.5){float q=v*7.+u*2.-uTime*.16,f=fract(q),w=clamp(fwidth(v)*9.+.004,.004,.5),i=mod(floor(q),2.);c=mix(poster(id+i*2.),cream,smoothstep(.16+w,.16,min(f,1.-f)*2.)*(1.-smoothstep(.12,.5,w)));}
   else if(vP<2.5){float w=fwidth(v)*1.2+.004;c=mix(poster(id),cream,.0);c=mix(c,poster(id+1.),smoothstep(.62+w,.62-w,v));c=mix(c,cream,smoothstep(.045+w,.045,abs(v-.62)));gl=.25;}
   else if(vP<3.5)c=poster(id<.5||id>4.5?2.:0.)*.95;
   else{float q=u*2.+v*3.-uTime*.10,f=fract(q),w=clamp(fwidth(v)*3.+.006/(v+.05),.004,.5);c=mix(poster(id),cream,smoothstep(.5-w,.5+w,f)*(1.-smoothstep(1.-w,1.,f)));gl=.65;}
   vec3 o=lit(c*.80*vC,n,vW,gl,.04,.9,shadowS(vW,n));o+=c*uSunCol*.035*pow(sat(dot(normalize(vW-cameraPosition),uSun)*.5+.5),2.);gl_FragColor=vec4(enc(haze(o,vW)),0.);}` });
export function posterKit() {
  return painted ??= (() => {
    const m = posterMat(), out = {}, add = (k, height, wide, low, make) => { const l = [false, true].map(far => { const a = new Shape(), b = new Shape(); make(a, b, far); return [a.build(), b.build()]; }); out[k] = { name: k, height, wide, low, firm: k === 'ball' ? .86 : .92, trunk: l[0][0], near: [{ geo: join(...l[0]), mat: m }], farther: [{ geo: join(...l[1]), mat: m }] }; }, pole = (s, H, r, far) => sheet(s, (a, v) => turn(r * (1.25 - .5 * v), -.6 + (H + .6) * v, a), far ? 5 : 9, 2, 0, true);
    add('ball', 9.6, 3.15, 3.5, (a, b, far) => { pole(a, 4, .24, far); sheet(b, (q, v) => turn(3.05 * Math.sin(v * Math.PI), 6.55 - 3.05 * Math.cos(v * Math.PI), q), far ? 10 : 24, far ? 6 : 14, 1, true); });
    add('drop', 12.4, 2.3, 1.3, (a, b, far) => { pole(a, 2, .26, far); sheet(b, (q, v) => turn(2.2 * Math.sin(Math.PI * v ** .62) ** .9 * (1 - .18 * v) || 0, 1.3 + 11 * v, q), far ? 9 : 22, far ? 7 : 16, 1, true); });
    add('daisy', 9.0, 3.3, 5.0, (a, b, far) => { pole(a, 7, .17, far); const N = 9, T = 1.12, c = Math.cos(T), s = Math.sin(T), lay = ([x, y, z]) => [x * c + y * s, 7 - x * s + y * c, z]; for (let i = 0; i < N; i++) { const w = i / N * TAU; sheet(b, (q, v) => { const d = .55 + 2.5 * v, h = (q - .5) * 1.75 * Math.sin(Math.min(1, v * .92 + .10) * Math.PI) ** .55, y = .25 + .55 * v * v - .22 * (q - .5) ** 2; return lay([Math.cos(w) * d - Math.sin(w) * h, y, Math.sin(w) * d + Math.cos(w) * h]); }, far ? 1 : 3, far ? 2 : 5, 2, true); } sheet(b, (q, v) => lay(turn(.95 * Math.sin(v * 1.57), .15 + .55 * Math.cos(v * 1.57), q)), far ? 7 : 14, far ? 2 : 4, 3, true); });
    add('lolly', 10.4, 3.4, 3.6, (a, b, far) => { pole(a, 7, .22, far); for (const z of [-1, 1]) sheet(b, (q, v) => [Math.cos(q * TAU) * 3.3 * (v + .001), 7 + Math.sin(q * TAU) * 3.3 * (v + .001), z * (.55 * Math.sqrt(1 - v * v * .98))], far ? 12 : 28, far ? 2 : 5, 4, z > 0); });
    return out;
  })();
}
// A rainbow over the road: five painted bows, one inside the other, with their feet in the ground
function rainbow(g, o, land, place) {
  const P = (u, h, d) => [o.x + o.r[0] * u / Math.hypot(o.r[0], o.r[2]) + o.f[0] * d, o.y + h, o.z + o.r[2] * u / Math.hypot(o.r[0], o.r[2]) + o.f[2] * d], R0 = o.w / 2 + 7, T = 1.25, COL = ['#f25854', '#ff9642', '#ffcd5c', '#2696a4', '#7a4aa8'].map(h => lin(h, .85)), M = [.45, .04, 0], n = LITE ? 26 : 40, D = 1.3;
  for (const sd of [-1, 1]) { const m = sd * (R0 + 2.5 * T), c = P(m, 0, 0), y = land.h(c[0], c[2]); place.take('gate', c[0], c[2], 3.6, y - 2, o.y + 12); place.solids.box([c[0], (y + o.y) / 2 + 3, c[2]], o.r, [0, 1, 0], o.f, [2.5 * T, Math.abs(o.y - y) / 2 + 7, D], 'gate'); }
  COL.forEach((col, b) => { const a0 = R0 + b * T, a1 = a0 + T, at = t => { const w = t * Math.PI; return [Math.cos(w), Math.sin(w)]; }; for (let i = 0; i < n; i++) { const [c, s] = at(i / n), [e, f] = at((i + 1) / n), Q = (R, x, y, d) => P(x * R, y * R, d); g.quad(Q(a0, c, s, D), Q(a1, c, s, D), Q(a1, e, f, D), Q(a0, e, f, D), col, M); g.quad(Q(a1, c, s, -D), Q(a0, c, s, -D), Q(a0, e, f, -D), Q(a1, e, f, -D), col, M); if (b === 4) g.quad(Q(a1, c, s, D), Q(a1, c, s, -D), Q(a1, e, f, -D), Q(a1, e, f, D), col, M); if (!b) g.quad(Q(a0, c, s, -D), Q(a0, c, s, D), Q(a0, e, f, D), Q(a0, e, f, -D), col, M); }
    for (const sd of [-1, 1]) { const u = sd * (a0 + T / 2), c = P(u, 0, 0), y = Math.min(land.h(c[0], c[2]), o.y) - 3; g.box([c[0], (y + o.y) / 2, c[2]], T / 2, (o.y - y) / 2, D, col, M, [o.r[0], 0, o.r[2]], [o.f[0], 0, o.f[2]]); } });
}

// ---- crystals and rings ----
function crystal(seed, many) {
  const r = rng(seed), s = new Shape(), tri = (a, b, c, k) => { const e = b.map((v, i) => v - a[i]), f = c.map((v, i) => v - a[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n) || 1, m = n.map(v => v / l), i = [a, b, c].map((p, j) => s.v(p, m, j === 0 ? 0 : 1, j === 2 ? 1 : 0, k)); s.i.push(...i); };
  for (let q = 0; q < many; q++) {
    const L = q ? .35 + r() * .45 : 1, w = (q ? .10 + r() * .08 : .20), a = q * 2.4 + r(), lean = q ? .35 + r() * .5 : 0, base = q ? [Math.cos(a) * .10, -.25 + r() * .2, Math.sin(a) * .10] : [0, 0, 0], ax = [Math.sin(lean) * Math.cos(a), Math.cos(lean), Math.sin(lean) * Math.sin(a)]; let x = Math.abs(ax[1]) > .9 ? [1, 0, 0] : [0, 1, 0], d = x[0] * ax[0] + x[1] * ax[1] + x[2] * ax[2]; x = x.map((v, i) => v - ax[i] * d); d = Math.hypot(...x); x = x.map(v => v / d); const y = [ax[1] * x[2] - ax[2] * x[1], ax[2] * x[0] - ax[0] * x[2], ax[0] * x[1] - ax[1] * x[0]];
    const at = (h, R, t) => [0, 1, 2].map(i => base[i] + ax[i] * h * L + (x[i] * Math.cos(t) + y[i] * Math.sin(t)) * R), tip = at(1, 0, 0), end = at(-1, 0, 0), k = r(); for (let j = 0; j < 6; j++) { const t0 = j / 6 * TAU, t1 = (j + 1) / 6 * TAU, wob = i => w * (.82 + .36 * ((i * 7 + q * 3 + seed) % 6) / 6), A = at(-.55, wob(j), t0), B = at(-.55, wob((j + 1) % 6), t1), C = at(.52, wob(j) * .92, t0), D = at(.52, wob((j + 1) % 6) * .92, t1); tri(A, C, B, k); tri(B, C, D, k); tri(C, tip, D, k); tri(B, end, A, k); }
  } return s.build();
}
const crystalMat = float => mat({ vs: `attribute float aAo;attribute vec4 aTint;varying vec3 vW,vN,vL;varying float vI,vK,vF;varying vec2 vU;uniform float uTime;
  void main(){vec3 o=instanceMatrix[3].xyz;vI=fract(sin(dot(o.xz,vec2(12.9898,78.233)))*43758.5453);float a=${float ? 'uTime*(.10+.12*vI)*(vI>.5?1.:-1.)' : '0.'},c=cos(a),s=sin(a);mat3 R=mat3(c,0.,s,0.,1.,0.,-s,0.,c);vec4 p=instanceMatrix*vec4(R*position,1.);p.y+=${float ? 'sin(uTime*.5+vI*40.)*2.2' : '0.'};vW=p.xyz;vN=mat3(instanceMatrix)*(R*normal);vL=position;vK=aAo;vF=aTint.a;vU=uv;gl_Position=projectionMatrix*viewMatrix*p;}`, fs: /* glsl */`
  varying vec3 vW,vN,vL;varying float vI,vK,vF;varying vec2 vU;vec3 film(float x){return .5+.5*cos(6.2832*(x+vec3(0.,.33,.67)));}
  void main(){float dz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(vF>0.?vF<dz:dz<1.+vF)discard;vec3 n=normalize(vN),v=normalize(cameraPosition-vW);float nv=sat(dot(n,v)),fr=.06+.94*pow(1.-nv,4.);
   vec3 thin=film(nv*.9+vI+vK*.4+vL.y*.35+uTime*.03);thin*=thin;vec3 inner=textureLod(uEnv,refract(-v,n,.72),2.5).rgb*.9+textureLod(uEnv,refract(-v,-n,1.),4.).rgb*.25;
   vec3 o=inner*mix(vec3(.45,.40,.95),thin,.55)+textureLod(uEnv,reflect(-v,n),.5).rgb*fr*1.5;o+=thin*(.050+.40*pow(1.-nv,2.5))*vec3(.8,.6,1.15);o+=uSunCol*pow(sat(dot(n,normalize(uSun+v))),90.)*2.4;
   vec2 w=fwidth(vU)*1.4+.004;float ed=1.-smoothstep(0.,w.x,vU.x)*smoothstep(0.,w.y,vU.y);o+=thin*ed*.32*smoothstep(500.,60.,length(vW-cameraPosition));gl_FragColor=vec4(enc(haze(o,vW)),sat(dot(o,vec3(.12))));}` });
// Turning frames of light round the half-pipe and along the flight. aC: middle and size, aE, aG: the two directions the frame lies in
const RING_VS = `attribute vec4 aC;attribute vec3 aE,aG;attribute vec4 aQ;varying vec3 vW;varying float vH,vS;uniform float uTime;
  void main(){float n=aQ.z,a=aQ.x+uTime*(.16+.05*sin(aC.x))*aQ.w,s=n>0.?6.2832/n:1.,b=aQ.x-s*floor(aQ.x/s)-s*.5,r=aC.w*(n>0.?cos(s*.5)/cos(b):1.)+aQ.y*.38;vec3 d=aE*cos(a)+aG*sin(a);vW=aC.xyz+d*r+cross(aE,aG)*position.x;vH=aQ.x;vS=aC.x*.004+aC.z*.004;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
function rings(group, list) {
  const x = [], c = [], e = [], g = [], q = [], ix = []; list.forEach((k, m) => { const seg = 48, n = m % 3 === 2 ? 3 : 6; for (const [w, off] of [[1, 0], [.45, 4.5]]) { const b = x.length / 3; for (let i = 0; i <= seg; i++) for (const [ax, y] of [[-.38, 0], [0, 1], [.38, 0], [0, -1]]) { x.push(ax * w, 0, 0); c.push(...k.c, k.R + off); e.push(...k.r); g.push(...k.u); q.push(i / seg * TAU, y * w, n, (m & 1 ? 1 : -1) * (off ? -1.4 : 1)); } for (let i = 0; i < seg; i++) for (let j = 0; j < 4; j++) { const A = b + i * 4 + j, B = b + i * 4 + (j + 1) % 4; ix.push(A, B, A + 4, B, B + 4, A + 4); } } }); if (!ix.length) return;
  const G = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', x, 3], ['aC', c, 4], ['aE', e, 3], ['aG', g, 3], ['aQ', q, 4]]) G.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); G.setIndex(ix);
  const o = new THREE.Mesh(G, mat({ side: THREE.DoubleSide, vs: RING_VS, fs: `varying vec3 vW;varying float vH,vS;void main(){vec3 c=.5+.5*cos(6.2832*(vS+vH*.16-uTime*.12+vec3(0.,.33,.67)));c=c*c*1.35+.05;gl_FragColor=vec4(enc(haze(c,vW)),.55);}` })); o.frustumCulled = false; o.renderOrder = 10; o.userData.noShadow = true; group.add(o);
}

export function trip(path, land, th, def, group, place, kit, surf) {
  const { S, N } = path, r = rng((def.seed || 7) * 53);
  if (th.scenery === 'bloom') {
    // the giants: { x, z, how wide, height of the rim }. They stand first, the rest makes room
    const shine = [], G = []; for (const [x, z, R, y] of def.giants || []) {
      const h = land.h(x, z) - 2, H = y - h, rs = R * .115, m = mushMat(true), a = mushroom(11, H, R, rs, R * .36, 1.05, 0, false), g = new Grove('giant', [1, 2].map(() => [{ geo: join(a.stem, a.cap), mat: m }]), [900], 4000, H + R * .4); g.add(x, h, z, 0, 1, 1, [1, 1, 1]); G.push(g);
      for (let k = 0; k < 6; k++) { const y0 = h - 2 + k * H / 6, t = Math.max(0, (y0 - h) / H); place.solids.post(x, z, rs * (.93 + .75 * Math.exp(-t * 7) + .22 * t * t), y0, h + (k + 1) * H / 6, 'tree'); }
      place.take('tree', x, z, rs * 1.75, h - 2, h + H, { set: 'giant' }); place.take('tree', x, z, R * 1.08, y - R * .08, y + R * .42, { set: 'giant' }); for (let k = 0; k < 9; k++) { const w = k / 9 * TAU; shine.push([x + Math.cos(w) * R * .55, y - 4, z + Math.sin(w) * R * .55, R * .42, [.42, .13, .03, .30]]); } }
    const out = jungle(path, land, th, def, group, place, kit, surf); glows(group, shine); for (const g of G) g.build(group, 11); out.scat.push(...G); return out;
  }
  const scat = [], extra = [];
  if (th.scenery === 'poster') {
    // giants beside the road: { x, z, how many times the size of a common one }, flowers and lollipops by turns
    (def.giants || []).forEach(([x, z, s], i) => { const k = ['daisy', 'lolly', 'daisy', 'ball'][i % 4], t = kit.trees[k], h = land.h(x, z) - .4, top = h + t.height * s, R = t.wide * s; if (!place.try('tree', x, z, .9 * s, h - 1, h + t.low * s, { set: 'giant' + i }) || !place.try('tree', x, z, R, h + t.low * s, top, { set: 'giant' + i })) return; const o = S.reduce((b, q) => Math.hypot(q.x - x, q.z - z) < Math.hypot(b.x - x, b.z - z) ? q : b); extra.push([k, x, h, z, Math.atan2(o.x - x, o.z - z), s]); place.solids.post(x, z, .30 * s, h - 2, h + t.low * s, 'tree'); place.solids.post(x, z, k === 'ball' ? R * .86 : R * .5, h + t.low * s, top - R * .2, 'tree'); });
    // striped balloons in the air
    const m = posterMat(true), ball = new Shape(); sheet(ball, (q, v) => turn(Math.sin(v * Math.PI) * (v < .5 ? .75 + .25 * Math.sin(v * Math.PI) : 1), -1.15 * Math.cos(v * Math.PI), q), LITE ? 16 : 24, 14, 1, true); const geo = ball.build(), air = new Grove('balloon', [1, 2].map(() => [{ geo, mat: m }]), [240], 2600, 1);
    for (let n = 0, t = 0; n < (LITE ? 40 : 70) && t < 900; t++) { const s = 2.2 + r() ** 2.2 * 15, w = r() * TAU, d = land.half * (.05 + r() * 1.6), x = land.cx + Math.cos(w) * d, z = land.cz + Math.sin(w) * d; if (S.some((o, i) => i % 6 === 0 && Math.hypot(o.x - x, o.z - z) < 28 + s * 1.3)) continue; air.add(x, land.h(x, z) + 22 + s + r() * 75, z, r() * TAU, s, s, [1, 1, 1]); n++; } for (const q of air.items) q.h = 2.4 * q.m[5]; air.build(group, 11); scat.push(air);
    const g = new Geo(); for (const s of def.arches || []) rainbow(g, S[path.startI + s / 2 | 0], land, place); if (g.count) { const o = new THREE.Mesh(g.build(), mat({ vertexColors: true, vs: 'attribute vec3 aMat;varying vec3 vW,vN,vC;void main(){vW=position;vN=normal;vC=color;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: 'varying vec3 vW,vN,vC;void main(){vec3 n=normalize(vN);gl_FragColor=vec4(enc(haze(lit(vC,n,vW,.5,.045,1.,shadowS(vW,n)),vW)),0.);}' })); o.renderOrder = 8; o.userData.solid = 'gate or board'; o.frustumCulled = false; group.add(o); }
  }
  if (th.scenery === 'prism') {
    const L = []; for (let i = path.startI + 6; i < N - 6; i++) { const o = S[i], pipe = o.lip?.[-1] && o.lip?.[1] && o.lip[1].a > .9 && o.lip[-1].a > .9; if ((pipe && i % 14 === 0) || (o.gap && i % 9 === 0)) L.push({ c: [o.x + o.u[0] * 9, o.y + o.u[1] * 9, o.z + o.u[2] * 9], R: o.gap ? 34 : 42, r: o.r, u: o.u }); } rings(group, L);
    const kinds = [[4, 5], [9, 7], [13, 1]].map(([seed, n]) => crystal(seed, n)), air = crystalMat(true), sea = crystalMat(false), floats = kinds.map(g => new Grove('crystal', [1, 2].map(() => [{ geo: g, mat: air }]), [240], 2600, 1)), pillars = kinds.map(g => new Grove('crystal', [1, 2].map(() => [{ geo: g, mat: sea }]), [240], 3600, 1)), spot = (a, b, keep) => { for (let t = 0; t < 60; t++) { const w = r() * TAU, d = land.half * (a + r() * (b - a)), x = land.cx + Math.cos(w) * d, z = land.cz + Math.sin(w) * d; let near = 1e9; for (let i = 0; i < N; i += 6) near = Math.min(near, Math.hypot(S[i].x - x, S[i].z - z)); if (near > keep) return [x, z]; } };
    for (let n = 0; n < (LITE ? 60 : 110); n++) { const s = 6 + r() ** 2.2 * 30, p = spot(.05, 1.9, 40 + s * .8); if (p) { const k = (r() * 3) | 0; floats[k].add(p[0], 12 + s + r() * 95, p[1], r() * TAU, s, s * (.8 + r() * .6), [1, 1, 1]); } }
    for (let n = 0; n < 34; n++) { const s = 34 + r() * 60, p = spot(.1, 2.6, 60 + s * .5); if (p) { const k = (r() * 3) | 0; pillars[k].add(p[0], r() * 12, p[1], r() * TAU, s, s * (1.1 + r() * 1.3), [1, 1, 1]); } }
    for (const g of [...floats, ...pillars]) { for (const q of g.items) q.h = 2 * Math.hypot(q.m[4], q.m[5], q.m[6]); g.build(group, 11); scat.push(g); }
  }
  return { scat, extra, tick: spores(group, th.hue.spore) };
}
