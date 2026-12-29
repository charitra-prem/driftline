// More trippy places (themes with `scenery`): black and white patterns (op), two cities face to face (city), a glowing reef under water (deep), a desert full of eyes (eyes).
// Each has a kit of three or four things that js/world/planting.js spreads out like trees, and a builder for what is big, moves or hangs in the air.
import { Geo, THREE, lin, mat, rng } from '../gfx.js';
import { STREETS } from '../look.js';
import { LITE } from '../quality.js';
import { Grove } from './grove.js';
import { Shape, spores } from './jungle.js';
import { join, sheet, turn } from './trips.js';
import { mix } from './util.js';

const TAU = 6.2831853;
// ---- shared ----
// move: GLSL that may change p, the corner in its own space. aAo says which part a corner belongs to, vI is a number of its own for each copy
const VS = (move = '', after = '') => `attribute float aAo;attribute vec4 aTint;varying vec3 vW,vN,vC;varying vec2 vU;varying float vP,vF,vI;uniform float uTime;
  void main(){vec3 p=position,nn=normal,o=instanceMatrix[3].xyz;vI=fract(sin(dot(o.xz,vec2(12.9898,78.233)))*43758.5453);vP=aAo;vU=uv;${move}vec4 w=instanceMatrix*vec4(p,1.);vN=mat3(instanceMatrix)*nn;${after}vW=w.xyz;vC=aTint.rgb;vF=aTint.a;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS = (head, body) => head + /* glsl */`
  varying vec3 vW,vN,vC;varying vec2 vU;varying float vP,vF,vI;
  float sq(float x,float w){float f=fract(x);return mix(smoothstep(0.,w,f)*smoothstep(.5+w,.5,f)+smoothstep(1.-w,1.,f)*.5,.5,sat(w*2.6-.5));}
  void main(){float dz=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(vF>0.?vF<dz:dz<1.+vF)discard;vec3 n=normalize(vN),vd=normalize(cameraPosition-vW);if(!gl_FrontFacing)n=-n;float u=vU.x,v=vU.y;vec3 c=vec3(.5),em=vec3(0.);float gl=.35,ao=1.;
   ${body}
   vec3 o=lit(c*vC,n,vW,gl,.04,ao,shadowS(vW,n))+em;gl_FragColor=vec4(enc(haze(o,vW)),sat(dot(em,vec3(.2))));}`;
const thing = (move, body, head = '', after = '', more = {}) => mat({ side: THREE.DoubleSide, vs: VS(move, after), fs: FS(head, body), ...more });
const ball = (s, R, y, far, part = 1) => sheet(s, (a, v) => turn(R * Math.sin(v * Math.PI), y - R * Math.cos(v * Math.PI), a), far ? 10 : 26, far ? 6 : 16, part, true);
const pole = (s, H, r, far, part = 0) => sheet(s, (a, v) => turn(r * (1.25 - .5 * v), -.6 + (H + .6) * v, a), far ? 5 : 9, 2, part, true);
// a round tube through points
function limb(s, pts, r, seg, part) {
  const k = pts.length - 1, P = v => { const t = Math.min(k - 1e-6, v * k), i = t | 0, f = t - i; return pts[i].map((q, j) => mix(q, pts[i + 1][j], f)); };
  sheet(s, (a, v) => { const c = P(v), A = P(Math.max(0, v - .02)), B = P(Math.min(1, v + .02)); let d = B.map((q, j) => q - A[j]), l = Math.hypot(...d) || 1; d = d.map(q => q / l); let x = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; const y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]]; l = Math.hypot(...y); const e = y.map(q => q / l), g = [e[1] * d[2] - e[2] * d[1], e[2] * d[0] - e[0] * d[2], e[0] * d[1] - e[1] * d[0]], R = Array.isArray(r) ? mix(r[0], r[1], v) : r, ca = Math.cos(a * TAU) * R, sa = Math.sin(a * TAU) * R; return c.map((q, j) => q + e[j] * ca + g[j] * sa); }, seg, k, part, true);
}
// how far a shape reaches at each height, as cylinders [from, to, radius]: what the car runs into
function slices(geos, H) {
  const n = Math.max(3, Math.round(H / 1.1)), R = Array(n).fill(0), out = [], hit = (x, y, z) => { const k = Math.floor(y / H * n); if (k < n && y > -.3) R[Math.max(0, k)] = Math.max(R[Math.max(0, k)], Math.hypot(x, z)); };
  for (const g of geos) { const a = g.attributes.position, ix = g.index; if (!a?.count) continue; for (let i = 0; i < ix.count; i += 3) for (let e = 0; e < 3; e++) { const p = ix.getX(i + e), q = ix.getX(i + (e + 1) % 3); for (let t = 0; t < 1; t += .2) hit(mix(a.getX(p), a.getX(q), t), mix(a.getY(p), a.getY(q), t), mix(a.getZ(p), a.getZ(q), t)); } }
  R.forEach((v, k) => { const l = out.at(-1), a = k * H / n, b = (k + 1) * H / n; if (l && Math.abs(l[2] - v) < .18 * Math.max(l[2], .5)) { l[1] = b; l[2] = Math.max(l[2], v); } else if (v > .05) out.push([k ? a : -3, b, v]); }); return out;
}
function kitOf(m, list) {
  const out = {}; for (const [k, [height, wide, low, firm, make]] of Object.entries(list)) { const [n, f] = [false, true].map(far => { const s = new Shape(), t = new Shape(); make(s, t, far); return [s.build(), t.build()]; }); out[k] = { name: k, height, wide, low, firm, slices: slices(n, height * 1.02), trunk: n[0], near: [{ geo: join(...n), mat: m }], farther: [{ geo: join(...f), mat: m }] }; } return out;
}

// ---- black and white ----
const INK = 'const vec3 WH=vec3(.80,.79,.76),BK=vec3(.012,.012,.016),YE=vec3(1.,.60,.02),PK=vec3(1.,.06,.26);vec3 ink(float k,float id){return mix(id>.90?PK:id>.78?YE:BK,WH,k);}\n';
const opMat = () => thing('', `float w;
   if(vP<.5){float q=v*4.;w=fwidth(q);c=ink(sq(q,w),0.);}
   else if(vP<1.5){ /* a chequered ball, its squares swell and wander */ float a=u*10.+.9*sin(v*6.28+uTime*.35+vI*30.),b=v*10.+.5*sin(u*12.566+uTime*.28);float x=sq(a,fwidth(u)*10.+.004),y=sq(b,fwidth(v)*12.+.004);c=ink(x+y-2.*x*y,vI);gl=.62;}
   else if(vP<2.5){ /* a turning spiral */ float q=u*3.+v*4.5-uTime*(vI>.5?.22:-.22);c=ink(sq(q,fwidth(v)*5.+.006/(v+.05)),vI);gl=.5;}
   else{float q=v*9.+u-uTime*.12;c=ink(sq(q,fwidth(v)*9.+.004),vI);gl=.55;}`, INK);
let opK, deepK, eyeK, op;
export const opKit = () => opK ??= kitOf(op = opMat(), {
  orb: [6.6, 3.5, 0, .86, (s, b, far) => ball(b, 3.5, 3.1, far)],
  spire: [13, 3.2, 0, .6, (s, b, far) => sheet(b, (a, v) => turn(3.1 * (1 - v) ** 1.3 + .02, -.5 + 13.5 * v, a), far ? 7 : 18, far ? 3 : 10, 3, true)],
  wheel: [10.6, 3.7, 3, .5, (s, b, far) => { pole(s, 7, .26, far); for (const z of [-.12, .12]) sheet(b, (a, v) => [Math.cos(a * TAU) * 3.6 * (v + .001), 7 + Math.sin(a * TAU) * 3.6 * (v + .001), z * (1 + 1.5 * (1 - v))], far ? 14 : 34, far ? 1 : 3, 2, z > 0); }],
});

// ---- the reef ----
const GLOW = 'vec3 neon(float x){x=fract(x)*5.;return x<1.?vec3(1.,.16,.42):x<2.?vec3(1.,.42,.08):x<3.?vec3(.10,.95,.62):x<4.?vec3(.16,.45,1.):vec3(.72,.18,1.);}\n';
const deepMat = () => thing('if(vP>2.5&&vP<3.5){float k=max(p.y,0.);p.x+=k*.11*sin(uTime*.9+k*.32+o.x*.1+vI*9.);p.z+=k*.10*cos(uTime*.7+k*.27+o.z*.1);}else{float k=max(p.y,0.);p.x+=k*k*.0022*sin(uTime*1.1+o.x*.1);}', `vec3 G=neon(vI);float beat=.62+.38*sin(uTime*1.3+vI*40.);
   if(vP<.5){c=mix(vec3(.20,.10,.22),G*.55,.55+.45*v);em=G*.09*v*beat;gl=.2;}
   else if(vP<1.5){c=G*.50*(.6+.4*v);em=G*(.05+.55*smoothstep(.55,1.,v))*beat;}
   else if(vP<2.5){ /* the maze on a brain coral */ vec2 q=vec2(u*9.,v*5.);float m=sin(q.x*3.+2.*sin(q.y*2.7+vI*9.))+sin(q.y*5.+2.2*sin(q.x*2.1));float w=fwidth(m)*1.3+.05,k=smoothstep(-w,w,abs(m)-.35);c=mix(vec3(.05,.03,.07),G*.55,k);em=G*(1.-k)*.42*beat;gl=.3;}
   else{c=mix(vec3(.02,.16,.10),vec3(.10,.42,.16),v);em=mix(vec3(.0,.08,.06),G*.35,smoothstep(.75,1.,v))*.6;gl=.5;}`, GLOW);
const bush3 = (s, t, far, seed) => { const r = rng(seed), go = (p, d, L, R, k) => { const e = p.map((q, i) => q + d[i] * L); limb(k ? t : s, [p, e], [R, R * .68], far ? 3 : 5, k > 1 ? 1 : k ? .4 : 0); if (k >= (far ? 2 : 3)) return; for (let n = 0; n < 3; n++) { const a = n / 3 * TAU + r() * 1.6, q = .45 + r() * .35; let f = [d[0] + Math.cos(a) * q, d[1] * .9 + .18, d[2] + Math.sin(a) * q]; const l = Math.hypot(...f); go(e, f.map(v => v / l), L * (.66 + r() * .16), R * .66, k + 1); } }; go([0, -.6, 0], [0, 1, 0], 3, .46, 0); };
export const deepKit = () => deepK ??= kitOf(deepMat(), {
  branch: [8.2, 3.9, 1.6, .7, (s, t, far) => bush3(s, t, far, 5)],
  tubes: [7.4, 2.6, 0, .8, (s, t, far) => { const r = rng(12); for (let n = 0; n < (far ? 5 : 8); n++) { const a = n * 2.4, d = n ? .6 + r() * 1.1 : 0, H = 3 + r() * 4.4, R = .42 + r() * .34, x = Math.cos(a) * d, z = Math.sin(a) * d, lx = x * .35, lz = z * .35; sheet(n ? t : s, (q, v) => { const [X, y, Z] = turn(R * (.72 + .42 * v ** 3), -.5 + (H + .5) * v, q); return [X + x + lx * v, y, Z + z + lz * v]; }, far ? 5 : 11, far ? 2 : 5, 1, true); } }],
  brain: [3.4, 3.5, 0, .85, (s, t, far) => sheet(t, (a, v) => turn(3.4 * Math.sin(v * 1.75) * (1 + .04 * Math.sin(a * TAU * 5)), 3.2 * Math.cos(v * 1.75), a), far ? 10 : 24, far ? 5 : 11, 2, true)],
  kelp: [19, 1.7, 0, .4, (s, t, far) => { for (let n = 0; n < (far ? 3 : 6); n++) { const a = n * 2.4, d = n ? .5 + n * .13 : 0, H = 19 - n * 1.9, c = Math.cos(a), e = Math.sin(a); sheet(n ? t : s, (q, v) => { const w = (q - .5) * (1.3 * Math.sin(Math.min(1, v * 1.05 + .06) * 3.0) + .12), k = Math.sin(v * 14 + n) * .35; return [c * d + e * w + c * k, -.5 + H * v, e * d - c * w + e * k]; }, far ? 1 : 2, far ? 5 : 14, 3, true); } }],
});

// ---- the desert of eyes ----
const EYE = /* glsl */`vec3 iris(float x){return x<.25?vec3(.03,.42,.50):x<.5?vec3(.80,.26,.05):x<.75?vec3(.16,.42,.09):vec3(.42,.12,.62);}
  // q: across the eye, 1 at the rim of the iris. open: 0 shut to 1 wide open
  vec3 look(vec2 q,float id,float wide){float r=length(q),a=atan(q.y,q.x),f=fwidth(r)*1.3+.004;float pu=(.36+.10*sin(uTime*.6+id*30.))*wide;vec3 I=iris(id);float fib=.5+.5*sin(a*46.+4.*sin(a*7.+id*9.)+r*5.);vec3 k=mix(I*1.5,I*.45,smoothstep(.35,1.,r)*.8+.3*fib);k=mix(k,vec3(1.,.72,.20),.55*exp(-pow((r-pu-.08)/.10,2.)));k*=smoothstep(1.02,.86,r)*.9+.1;k=mix(k,vec3(.004),smoothstep(pu+f,pu-f,r));
   vec3 w=mix(vec3(.90,.84,.80),vec3(.85,.34,.30),smoothstep(1.4,3.2,r)*.5+.25*smoothstep(.93,1.,sin(a*9.+3.*sin(r*4.+a*3.)))*smoothstep(1.2,2.2,r));return mix(k,w,smoothstep(1.-f,1.+f,r));}
`;
// The eyeball (part 1) turns until it looks at the camera; `EB` is its middle
const FACE = 'if(vP>.5&&vP<1.5){vec3 C=vec3(0.,EB,0.),b=(instanceMatrix*vec4(C,1.)).xyz,z=normalize(cameraPosition-b),x=normalize(cross(vec3(0.,1.,0.),z)),y=cross(z,x);float k=length(instanceMatrix[0].xyz);vec3 l=position-C;w.xyz=b+(x*l.x+y*l.y+z*l.z)*k;vN=x*normal.x+y*normal.y+z*normal.z;vL3=l;}';
const eyeMat = EB => thing('vL3=vec3(0.);' + (EB < 1 ? 'p.y+=2.*sin(uTime*.4+vI*30.);' : ''), `
   if(vP<.5){c=mix(vec3(.80,.40,.36),vec3(.92,.56,.44),v);gl=.45;}
   else if(vP<1.5){vec3 l=normalize(vL3);vec2 q=l.xy*2.15;float bt=fract(uTime*.13+vI*7.),open=1.-smoothstep(.0,.03,bt)*smoothstep(.09,.05,bt);float lid=(1.-.55*q.x*q.x/4.6)*mix(.06,1.62,open);if(l.z>0.){c=look(q,fract(vI*3.7),1.);gl=.85;float e=abs(q.y+.1)-lid,f=fwidth(e)*1.2+.01;c=mix(c,vec3(.05,.02,.03),smoothstep(-.16-f,-.10,e));vec3 L=mix(vec3(.86,.42,.40),vec3(.50,.20,.46),step(0.,q.y)*.6);c=mix(c,L,smoothstep(-f,f,e));gl=mix(gl,.4,step(0.,e));}else c=vec3(.86,.42,.40);}
   else if(vP<2.5){c=mix(vec3(.16,.09,.10),vec3(.28,.17,.17),v);gl=.2;}
   else if(vP<3.5){ /* the face of a clock that hangs over a branch */ float r=v,a=u,f=fwidth(r)*1.3+.004;c=vec3(.88,.80,.62);float tk=abs(fract(a*12.+.5)-.5)/12.*6.283*r;c=mix(c,vec3(.03,.02,.05),smoothstep(.045,.03,tk)*smoothstep(.68,.70,r)*smoothstep(.90,.88,r));for(int i=0;i<2;i++){float h=fract(a+uTime*(i==0?.012:.09)+vI)-.5;c=mix(c,vec3(.03,.02,.05),smoothstep(.055,.035,abs(h)*6.283*r)*step(r,i==0?.45:.66));}c=mix(c,vec3(1.,.55,.10),smoothstep(.92-f,.92+f,r));gl=mix(.55,.8,step(.92,r));}
   else if(vP<4.5){c=vec3(.90,.84,.76);gl=.4;}
   else{ /* what shines out of a door that is ajar */ float q=v*5.-uTime*.25;c=vec3(.1);em=mix(vec3(.05,.55,.60),vec3(1.,.36,.30),.5+.5*sin(q*2.+u*3.))*1.1;}`, EYE + 'varying vec3 vL3;', FACE.replace('EB', EB.toFixed(2)), {});
const withL3 = m => { m.vertexShader = m.vertexShader.replace('attribute float aAo;', 'attribute float aAo;varying vec3 vL3;'); return m; };
const box = (s, x0, x1, y0, y1, z0, z1, part) => { const P = (a, b, c) => [a ? x1 : x0, b ? y1 : y0, c ? z1 : z0]; for (const [o, e, f, n] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0], [0, 0, 1]], [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, -1]], [[1, 0, 1], [0, 0, -1], [0, 1, 0], [1, 0, 0]], [[0, 0, 0], [0, 0, 1], [0, 1, 0], [-1, 0, 0]], [[0, 1, 1], [1, 0, 0], [0, 0, -1], [0, 1, 0]]]) { const i = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => s.v(P(...o.map((q, k) => q + e[k] * a + f[k] * b)), n, a, b, part)); s.i.push(i[0], i[1], i[2], i[0], i[2], i[3]); } };
export const eyeKit = () => eyeK ??= kitOf(withL3(eyeMat(7.9)), {
  stare: [9.9, 2.2, 5.8, .85, (s, t, far) => { limb(s, [[0, -.6, 0], [.5, 1.6, .1], [.1, 3.6, .3], [-.35, 5.2, .1], [0, 6.4, 0]], [.55, .30], far ? 5 : 10, 0); ball(t, 2, 7.9, far, 1); }],
  clock: [8.6, 3.4, 3.5, .5, (s, t, far) => { const n = far ? 4 : 7; limb(s, [[0, -.6, 0], [.2, 2.2, 0], [-.1, 4.6, .1], [.5, 6.6, .2], [.3, 8.6, .5]], [.50, .12], n, 2); limb(t, [[0, 5, .1], [1.4, 5.7, 0], [3.4, 5.6, .1]], [.26, .10], n, 2); limb(t, [[.1, 6, .1], [-1.2, 7, -.3], [-2.2, 7.1, -.2]], [.2, .06], n, 2); if (!far) limb(t, [[.4, 7, .2], [.9, 8, -.6], [1.7, 8.4, -1.1]], [.14, .04], 5, 2);
    // a disc laid over the branch: what reaches past it hangs down, longer than it should
    sheet(t, (a, v) => { const x = Math.cos(a * TAU) * v * 1.35, z = Math.sin(a * TAU) * v * 1.35, q = Math.abs(z), h = Math.max(0, q - .30); return [2.2 + x * (1 + .10 * h), 5.92 - h * (1 + .55 * h) + .06 * Math.sin(x * 3), Math.sign(z) * (Math.min(q, .30) + .10 * h)]; }, far ? 12 : 30, far ? 3 : 8, 3, true); }],
  door: [6.4, 2.1, 0, .7, (s, t, far) => { box(s, -1.75, -1.4, -.6, 6.2, -.3, .3, 4); box(t, 1.4, 1.75, -.6, 6.2, -.3, .3, 4); box(t, -1.75, 1.75, 5.85, 6.3, -.32, .32, 4); box(t, -1.4, 1.4, 0, 5.85, -.10, -.06, 5); const c = Math.cos(.9), e = Math.sin(.9), k = t.a.length; box(t, 0, 2.7, .05, 5.8, -.07, .07, 0); for (let i = k; i < t.a.length; i++) { const x = t.p[i * 3], z = t.p[i * 3 + 2]; t.p[i * 3] = -1.4 + x * c - z * e; t.p[i * 3 + 2] = .3 + x * e + z * c; const a = t.n[i * 3], b = t.n[i * 3 + 2]; t.n[i * 3] = a * c - b * e; t.n[i * 3 + 2] = a * e + b * c; } }],
});

// ---- things of one place, big or moving ----
// A great disc across the road with a hole to drive through. fs: GLSL that sets c and em from u (round) and v (0 at the hole, 1 at the rim)
function portals(group, path, land, place, list, head, fs) {
  if (!list?.length) return; const { S } = path, s = new Shape(), seg = LITE ? 56 : 84; for (const [at, R1] of list) {
    const o = S[path.startI + at / 2 | 0], l = Math.hypot(o.r[0], o.r[2]), R = [o.r[0] / l, 0, o.r[2] / l], F = [-R[2], 0, R[0]], R0 = o.w / 2 + 8, y = o.y + 5, P = (a, r, d) => { const x = Math.cos(a) * r, h = Math.sin(a) * r; return [o.x + R[0] * x + F[0] * d, y + h, o.z + R[2] * x + F[2] * d]; };
    for (const sd of [-1, 1]) sheet(s, (a, v) => P(a * TAU, mix(R0, R1, v), sd * (.15 + 1.5 * Math.sin(v * Math.PI))), seg, 5, sd < 0 ? 0 : 1, sd > 0);
    // solid in columns: from the ground up beside the hole, from the edge of the hole up above it
    const n = 2 * Math.round(R1 / 3.2), w = 2 * R1 / n; for (let k = 0; k < n; k++) { const u = (k + .5) * w - R1, a = Math.abs(u), h = Math.sqrt(R1 * R1 - (a - w / 2) ** 2), x = o.x + R[0] * u, z = o.z + R[2] * u, over = a + w / 2 < R0, g = over ? y + Math.sqrt(R0 * R0 - a * a) : Math.min(land.h(x, z) - 1, y - 1), half = over ? w / 2 : Math.min(w / 2, a + w / 2 - R0), m = u + Math.sign(u) * (w / 2 - half); if (!over) place.take('gate', x, z, w / 2 + .6, g, y + h, { set: 'portal' + at }); place.solids.box([o.x + R[0] * m, (g + y + h) / 2, o.z + R[2] * m], R, [0, 1, 0], F, [half, (y + h - g) / 2, 1.6], 'gate'); }
  }
  const m = new THREE.Mesh(s.build(), mat({ side: THREE.DoubleSide, vs: 'attribute float aAo;varying vec3 vW,vN;varying vec2 vU;varying float vP;void main(){vW=position;vN=normal;vU=uv;vP=aAo;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: head + `varying vec3 vW,vN;varying vec2 vU;varying float vP;float sq(float x,float w){float f=fract(x);return mix(smoothstep(0.,w,f)*smoothstep(.5+w,.5,f)+smoothstep(1.-w,1.,f)*.5,.5,sat(w*2.6-.5));}void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float u=vU.x,v=vU.y,gl=.5;vec3 c=vec3(.5),em=vec3(0.);${fs}vec3 o=lit(c,n,vW,gl,.04,1.,shadowS(vW,n))+em;gl_FragColor=vec4(enc(haze(o,vW)),sat(dot(em,vec3(.2))));}` })); m.frustumCulled = false; m.renderOrder = 9; m.userData.solid = 'gate or board'; group.add(m);
}
// Places in the air or on the ground that keep clear of the road
const finder = (path, land, r) => (a, b, keep) => { const { S, N } = path; for (let t = 0; t < 60; t++) { const w = r() * TAU, d = land.half * (a + r() * (b - a)), x = land.cx + Math.cos(w) * d, z = land.cz + Math.sin(w) * d; let near = 1e9; for (let i = 0; i < N; i += 6) near = Math.min(near, Math.hypot(S[i].x - x, S[i].z - z)); if (near > keep) return [x, z, near]; } };
const one = (name, geo, m, max = 2600) => new Grove(name, [1, 2].map(() => [{ geo, mat: m }]), [240], max, 1);
const high = g => { for (const q of g.items) q.h = 2.4 * Math.hypot(q.m[4], q.m[5], q.m[6]); return g; };
const single = f => { const s = new Shape(); f(s); return s.build(); };

function opWorld(path, land, def, group, place, r) {
  const { S, N } = path, spot = finder(path, land, r), g0 = new Geo(), beams = place.solids.from(g0, 'gate'), M = [.5, .04, 0];
  // a tunnel of square frames, each turned a little further than the last. They stand still, because the car can run into them
  for (const [a, b, every = 16, R = 27] of def.frames || []) for (let s = a, k = 0; s < b; s += every, k++) { const o = S[path.startI + s / 2 | 0], c = [o.x + o.u[0] * 5, o.y + o.u[1] * 5, o.z + o.u[2] * 5];
    for (const [q, w, t, col] of [[R, .34, k * .14, k & 1 ? [.80, .79, .76] : [.012, .012, .016]], [R + 4.5, .16, -k * .11, [1., .55, .02]]]) { const P = [0, 1, 2, 3, 4].map(n => { const e = Math.PI / 4 + t + n * Math.PI / 2, x = Math.cos(e) * q, y = Math.sin(e) * q; return [0, 1, 2].map(j => c[j] + o.r[j] * x + o.u[j] * y); });
      for (let n = 0; n < 4; n++) { beams.tube([P[n], P[n + 1]], w, col, M, 4); for (let v = 0; v <= 1; v += .06) { const [x, y, z] = [0, 1, 2].map(j => mix(P[n][j], P[n + 1][j], v)), h = land.h(x, z); if (y > h - 2 && y < h + 14) place.take('gate', x, z, 1.3, y - 1.5, y + 1.5, { set: 'frame' + s }); } } } }
  if (g0.count) { const o = new THREE.Mesh(g0.build(), mat({ vertexColors: true, vs: 'attribute vec3 aMat;varying vec3 vW,vC;void main(){vW=position;vC=color;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: 'varying vec3 vW,vC;void main(){gl_FragColor=vec4(enc(haze(vC,vW)),0.);}' })); o.renderOrder = 10; o.userData.solid = 'gate or board'; group.add(o); }
  portals(group, path, land, place, def.portals, INK, 'float q=u*4.+pow(v,.8)*2.2+uTime*(vP<.5?.10:-.10);c=ink(sq(q,fwidth(v)*3.+.012),0.);{float f=fwidth(v);c=mix(c,YE,max(smoothstep(.045+f,.045,v),smoothstep(.965-f,.965,v)));}');
  const fl = thing('p.y+=0.;', `float a=u*8.+.8*sin(v*6.28+uTime*.3+vI*30.),b=v*9.;float x=sq(a,fwidth(u)*8.+.004),y=sq(b,fwidth(v)*9.+.004);c=vI<.5?ink(x+y-2.*x*y,vI*2.):ink(sq(v*7.+u*2.-uTime*.15,fwidth(v)*7.+.004),fract(vI*7.));gl=.62;`, INK, 'w.y+=3.*sin(uTime*.35+vI*40.);'), g = one('ball', single(s => ball(s, 1, 0, false)), fl);
  for (let n = 0; n < (LITE ? 46 : 80); n++) { const q = 3 + r() ** 2.4 * 26, p = spot(.05, 1.8, 30 + q * 1.3); if (p) g.add(p[0], land.h(p[0], p[1]) + q + 14 + r() * 80, p[1], r() * TAU, q, q, [1, 1, 1]); }
  high(g).build(group, 11); return [g];
}

// Windows by the thousand: some dark, some lit, some that blink. id: a number for the whole house
const HOUSE = /* glsl */`vec3 lamp(float h){return h<.5?vec3(1.,.62,.26):h<.72?vec3(.45,.80,1.):h<.87?vec3(1.,.22,.62):vec3(.42,.30,1.);}\n`;
const houseMat = up => thing('vS3=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),0.);', `
   if(vP<.5){vec2 m=vec2((u-.5)*vS3.x*2.,v*vS3.y),cell=vec2(3.2,3.6),q=m/cell,i=floor(q),f=fract(q)-.5;vec2 fw=fwidth(q);float aw=sat(max(fw.x,fw.y)*1.5-.35);vec2 e=smoothstep(vec2(.34)+fw,vec2(.34)-fw,abs(f));float h=hash1(i*.173+vec2(vI*37.,floor(dot(n.xz,vec2(1.,2.3))*4.)*.31)),on=step(.46,h)*(.6+.4*step(.03,fract(h*91.+uTime*.05)));
     vec3 win=lamp(fract(vI*5.+h*.35))*(.25+1.1*fract(h*17.));c=mix(vec3(.030,.030,.055),vec3(.10,.07,.16),vI);em=win*mix(e.x*e.y*on,.20,aw)*.85;float edge=min(u,1.-u)*vS3.x*2.,ew=fwidth(edge);float trim=step(.62,vI)*smoothstep(.55+ew,.45,edge);em+=lamp(fract(vI*9.))*trim*1.1;float top=smoothstep(1.4,.9,(1.-v)*vS3.y);em+=lamp(fract(vI*3.))*top*step(.4,vI)*1.4;gl=.72;}
   else{c=vec3(.05,.045,.08);em=lamp(fract(vI*3.))*.05;}`, HOUSE + 'varying vec3 vS3;');
const withS3 = m => { m.vertexShader = m.vertexShader.replace('attribute float aAo;', 'attribute float aAo;varying vec3 vS3;'); return m; };
function cityWorld(path, land, def, group, place, r) {
  const { S, N } = path, TOP = def.sky || 210, B = 62, scat = [], bx = up => single(s => { for (let k = 0; k < 4; k++) { const a = k * TAU / 4, c = Math.cos(a), e = Math.sin(a), i = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([x, y]) => s.v([c - e * x, y * up, e + c * x], [c, 0, e], (x + 1) / 2, y, 0)); s.i.push(i[0], i[2], i[1], i[0], i[3], i[2]); } const i = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => s.v([x, up, z], [0, up, 0], 0, 0, 1)); s.i.push(i[0], i[2], i[1], i[0], i[3], i[2]); });
  const m = withS3(houseMat()), low = one('house', bx(1), m, 3400), hang = one('house', bx(-1), m, 3400), n = Math.ceil((land.half * 1.25 + 420) / B), cx = Math.round(land.cx / B), cz = Math.round(land.cz / B);
  // how close the road comes to a block, and how high it is there
  const near = (x, z, R) => { let lo = 1e9, hi = -1e9, d = 1e9; for (let i = 0; i < N; i += 3) { const o = S[i], q = Math.hypot(o.x - x, o.z - z) - o.w / 2 - (o.lip ? 16 : 0); d = Math.min(d, q); if (q < R + 13) { lo = Math.min(lo, o.y); hi = Math.max(hi, o.y + (o.lip ? 16 : 0)); } } return { lo, hi, d }; };
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const [dx, dz] of [[-.21, -.21], [.21, -.21], [-.21, .21], [.21, .21]]) {
    // between the middles of two streets, four plots to a block
    const x = (cx + i + .0 + dx) * B, z = (cz + j + .0 + dz) * B, far = Math.hypot(x - land.cx, z - land.cz) / land.half; if (far > 2.1) continue; const core = Math.max(0, 1 - far), q = near(x, z, 11), c = [1, 1, 1];
    if (r() < .86 - far * .22) { let s = 7 + r() * 4, h = 16 + r() ** 2.6 * (70 + 90 * core); if (q.lo < 1e8) { h = Math.min(h, q.lo - 9 - (def.low || 0)); s = Math.min(s, 9); } else if (q.d > 45 && r() < .16) h += 40 + r() * 45; if (h > 7) { low.add(x, -.5, z, 0, s, h, c); if (q.d < 90) { place.take('tree', x, z, s * 1.1, -1, h); place.solids.box([x, h / 2 - .5, z], [1, 0, 0], [0, 1, 0], [0, 0, 1], [s, h / 2, s], 'house'); } } }
    if (r() < .86 - far * .2) { const s = 7 + r() * 4; let h = 18 + r() ** 2.4 * (60 + 90 * core); if (q.hi > -1e8) h = Math.min(h, TOP - q.hi - 32); if (h > 7) { hang.add(x, TOP, z, 0, s, h, c); if (q.d < 90) place.solids.box([x, TOP - h / 2, z], [1, 0, 0], [0, 1, 0], [0, 0, 1], [s, h / 2, s], 'house'); } }
  }
  for (const q of hang.items) { q.y -= q.h; } low.build(group, 11); hang.build(group, 11); for (const o of hang.sets.flat()) { o.userData.noShadow = true; } scat.push(low, hang);
  const R = 5200, g = new THREE.PlaneGeometry(R * 2, R * 2, 1, 1); g.rotateX(Math.PI / 2); g.translate(land.cx, TOP, land.cz); const roof = new THREE.Mesh(g, mat({ side: THREE.DoubleSide, vs: 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: STREETS + 'varying vec3 vW;void main(){vec3 c=vec3(.016,.012,.034)+streets(vW.xz,distance(vW,cameraPosition));gl_FragColor=vec4(enc(haze(c,vW)),sat(dot(c,vec3(.12))));}' })); roof.frustumCulled = false; roof.renderOrder = 30; roof.userData.noShadow = true; group.add(roof);
  // cars that fly between the two, in lanes
  const K = LITE ? 220 : 420, a = new Float32Array(K * 4); for (let i = 0; i < K; i++) { const ax = r() < .5 ? 0 : 1, side = (Math.floor((r() * 2 - 1) * n * .8) + .5) * B; let y = 24 + r() * (TOP - 48); for (let t = 0; t < 8; t++) { let bad = false; for (let k = 0; k < N; k += 5) { const o = S[k]; if (Math.abs((ax ? o.x : o.z) - side) < 24 && Math.abs(o.y + 6 - y) < 15) bad = true; } if (!bad) break; y = 24 + r() * (TOP - 48); } a.set([side, y, r(), ax * 2 + (r() < .5 ? 0 : 1)], i * 4); }
  const fg = new THREE.InstancedBufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); fg.setIndex([0, 1, 2, 0, 2, 3]); fg.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); fg.instanceCount = K;
  const f = new THREE.Mesh(fg, mat({ transparent: true, add: true, side: THREE.DoubleSide, vs: `attribute vec4 aP;varying vec2 vQ;varying float vS,vA;varying vec3 vW;void main(){float L=${(land.half * 2.6).toFixed(1)},ax=step(1.5,aP.w),dir=mod(aP.w,2.)*2.-1.,s=(fract(aP.z+dir*uTime*(.012+.010*fract(aP.z*7.)))-.5)*L;vec3 C=vec3(${land.cx.toFixed(1)},0.,${land.cz.toFixed(1)}),p=ax>.5?vec3(aP.x,aP.y,C.z+s):vec3(C.x+s,aP.y,aP.x),x=ax>.5?vec3(0.,0.,dir):vec3(dir,0.,0.),e=normalize(p-cameraPosition),q=normalize(cross(x,e)+1e-4);float d=distance(p,cameraPosition);p+=x*position.x*7.+q*position.y*(.35+d*.0016);vQ=position.xy;vS=dot(x,e);vA=smoothstep(.0,.06,abs(abs(s/L)-.5));vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`.replace('attribute vec4 aP;', 'attribute vec4 aP;uniform float uTime;'), fs: 'varying vec2 vQ;varying float vS,vA;varying vec3 vW;void main(){float k=(1.-abs(vQ.y));k*=k;float t=vQ.x*.5+.5;vec3 c=mix(vec3(1.,.10,.10),vec3(1.,.88,.66),smoothstep(-.1,.1,-vS));gl_FragColor=vec4(c,vA*k*(.12+.9*pow(vS<0.?t:1.-t,3.))*1.2*exp(-distance(vW,cameraPosition)*.0012));}' })); f.frustumCulled = false; f.renderOrder = 63; f.userData.noShadow = true; group.add(f);
  return scat;
}

// A jellyfish: the bell opens and closes, long arms trail behind. Light comes out of it
const jelly = far => single(s => { sheet(s, (a, v) => turn(Math.sin(v * 1.9) * (1 + .05 * Math.cos(a * TAU * 8) * v), .75 * Math.cos(v * 1.9), a), far ? 12 : 28, far ? 5 : 10, 0, true); for (let n = 0; n < (far ? 7 : 14); n++) { const a = n / (far ? 7 : 14) * TAU, long = n % 3 === 0 ? 3.4 : 2.1, R = n % 3 === 0 ? .25 : .84; sheet(s, (q, v) => { const w = (q - .5) * (n % 3 === 0 ? .26 : .07) * (1 - .7 * v), c = Math.cos(a), e = Math.sin(a), k = n % 3 === 0 ? .06 * Math.sin(v * 26 + n) : 0; return [c * (R + k) - e * w, -.16 - long * v, e * (R + k) + c * w]; }, 1, far ? 5 : 14, 1 + n % 3 * .1, true); } });
const jellyMat = () => mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vs: VS('float t=uTime*(.9+.5*vI)*min(1.,9./length(instanceMatrix[0].xyz)+.25)+vI*40.,k=sin(t)*.5+.5,d=max(0.,-p.y);if(aAo<.5){p.xz*=1.-.20*k*smoothstep(.75,-.25,p.y);p.y*=1.+.18*k;}else{float q=.84;p.xz*=1.-.16*sin(t-d*1.3)*smoothstep(1.2,0.,d)*q;p.x+=.22*d*sin(t*.7-d*1.5+uv.x);p.z+=.22*d*cos(t*.6-d*1.3);}p.y+=.45*sin(t-.8);'), fs: GLOW + `varying vec3 vW,vN,vC;varying vec2 vU;varying float vP,vF,vI;void main(){vec3 n=normalize(vN),e=normalize(cameraPosition-vW);float f=1.-abs(dot(n,e)),u=vU.x,v=vU.y;vec3 G=neon(vI+.02*sin(uTime*.5)),H=neon(vI+.24),c;float a;
   if(vP<.5){float rib=pow(.5+.5*cos(u*6.2832*16.),10.)*smoothstep(.1,.5,v),org=smoothstep(.34,.20,abs(length(vec2(fract(u*4.)-.5,(v-.34)*2.6))-.22)*2.4)*.8;c=mix(G*.35,G*1.25+.25,pow(f,1.8))+H*rib*.55+vec3(1.,.8,.9)*org*.35+H*smoothstep(.90,1.,v)*1.1;a=.16+.62*pow(f,1.6)+.22*rib+.30*org+.5*smoothstep(.90,1.,v);}
   else{float w=smoothstep(.0,.25,.5-abs(u-.5));c=mix(H,G,v)*(1.05-.6*v);a=(1.-v)*(vP<1.05?.55:.75)*w;}
   gl_FragColor=vec4(enc(haze(c*vC,vW)),sat(a)*abs(vF));}` });
function whale(group, land, y, R) { // swims round above the reef
  const s = new Shape(), W = z => 8.5 * Math.max(.02, Math.sin(Math.PI * Math.min(1, (z + 40) / 92) ** .62)) ** .8; sheet(s, (a, v) => { const z = -40 + 90 * v, w = W(z), e = Math.sin(a * TAU); return [Math.cos(a * TAU) * w, e * w * (e < 0 ? .78 : .92) + 1.5 * (v - .5), z]; }, 22, 26, 0, true);
  for (const sd of [-1, 1]) { sheet(s, (a, v) => [sd * (6 + 20 * v), -3.5 - 6 * v * v, -16 + 13 * v + (a - .5) * 8 * (1 - .75 * v)], 3, 8, 1, sd < 0); sheet(s, (a, v) => [sd * 13 * v, .8 + 1.2 * v, 47 + 7 * v * v + (a - .5) * 8 * (1 - .8 * v ** 2)], 3, 5, 1, sd > 0); }
  const o = new THREE.Mesh(s.build(), mat({ side: THREE.DoubleSide, vs: `attribute float aAo;uniform float uTime;varying vec3 vW,vN,vL;varying float vP;void main(){vec3 p=position;float t=uTime*.55;p.y+=pow(max(0.,(p.z+20.)*.012),2.)*9.*sin(t-p.z*.03)+(aAo>.5&&abs(p.x)>6.&&p.z<20.?abs(p.x)*.22*sin(t*.8):0.);float a=uTime*.022,c=cos(a),s=sin(a);vec3 f=vec3(-s,0.,c),r=vec3(c,0.,s);vec3 C=vec3(${land.cx.toFixed(1)},${y.toFixed(1)},${land.cz.toFixed(1)})+r*${R.toFixed(1)};C.y+=6.*sin(uTime*.1);vW=C+r*p.x+vec3(0.,p.y,0.)-f*p.z;vN=r*normal.x+vec3(0.,normal.y,0.)-f*normal.z;vL=position;vP=aAo;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, fs: `varying vec3 vW,vN,vL;varying float vP;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float belly=smoothstep(.1,-.5,n.y)*step(vP,.5),g=.5+.5*sin(vL.x*3.2);vec3 c=mix(vec3(.030,.075,.15),vec3(.34,.46,.54)*(.75+.25*g),belly*smoothstep(16.,-4.,vL.z));vec3 q=vL*vec3(.42,.42,.30),i=floor(q),f=fract(q)-.5;float h=hash1(i.xy*1.7+i.z*3.1),s=smoothstep(.30,.10,length(f))*step(.70,h)*(1.-belly);vec3 em=mix(vec3(.05,.8,1.),vec3(.8,.25,1.),fract(h*7.))*s*(.6+.4*sin(uTime+h*50.))*1.1;gl_FragColor=vec4(enc(haze(lit(c,n,vW,.45,.04,1.,1.)+em,vW)),sat(dot(em,vec3(.2))));}` })); o.frustumCulled = false; o.renderOrder = 12; o.userData.noShadow = true; group.add(o);
}
function deepWorld(path, land, def, group, place, r) {
  const { S, N } = path, spot = finder(path, land, r), m = jellyMat(), J = new Grove('jelly', [[{ geo: jelly(false), mat: m }], [{ geo: jelly(true), mat: m }]], [150], 1500, 1);
  const put = (x, y, z, s) => { J.add(x, y, z, r() * TAU, s, s, [1, 1, 1]); };
  for (const [x, y, z, s] of def.jellies || []) put(x, y, z, s);
  for (let n = 0; n < (LITE ? 60 : 110); n++) { const s = 2.6 + r() ** 1.9 * 17, p = spot(.02, 1.4, 14 + s * 1.2); if (p) put(p[0], land.h(p[0], p[1]) + s * 3.2 + 5 + r() * 42, p[1], s); }
  for (let n = 0; n < 26; n++) { const i = path.startI + 60 + (r() * (N - path.startI - 90)) | 0, o = S[i], s = 2.5 + r() * 3.5; if (!o.lip) put(o.x + (r() - .5) * 30, o.y + 24 + s * 3 + r() * 18, o.z + (r() - .5) * 30, s); }
  for (const q of J.items) { q.h *= 7; q.y -= q.h * .6; } J.build(group, 60); for (const o of J.sets.flat()) { o.userData.noShadow = true; o.userData.solid = ''; }
  whale(group, land, 118, land.half * .62);
  // ribs of something very large, over the road
  const g = new Geo(), bone = lin('#e6dcc8'), M = [.35, .04, 0]; for (const [a, b, every = 15] of def.ribs || []) for (let s = a, k = 0; s <= b; s += every, k++) { const o = S[path.startI + s / 2 | 0], l = Math.hypot(o.r[0], o.r[2]), t = (s - a) / Math.max(1, b - a), H = mix(15, 21, Math.sin(t * Math.PI)), W = o.w / 2 + 6 + 3 * Math.sin(t * Math.PI); for (const sd of [-1, 1]) { const at = (u, h) => [o.x + o.r[0] / l * u * sd, o.y + h, o.z + o.r[2] / l * u * sd], pts = [], foot = at(W, 0), y = Math.min(land.h(foot[0], foot[2]) - 1.5 - o.y, 0); for (let i = 0; i <= 12; i++) { const v = i / 12, w = v * 1.62; pts.push(at(W * Math.cos(w) ** 1 * (1 + .10 * Math.sin(v * 3.14)), i ? H * Math.sin(w) ** .85 : y)); } g.tube(pts, pts.map((_, i) => .85 * (1 - .62 * (i / 12) ** 1.5)), bone, M, 9); place.take('gate', foot[0], foot[2], 1.3, o.y + y, o.y + H * .6, { set: 'rib' }); for (let i = 1; i < 5; i++) { const c = pts[i - 1].map((q, j) => (q + pts[i][j]) / 2); place.solids.post(c[0], c[2], 1.0, Math.min(pts[i - 1][1], pts[i][1]), Math.max(pts[i - 1][1], pts[i][1]), 'gate'); } } }
  if (g.count) { const o = new THREE.Mesh(g.build(), mat({ vertexColors: true, vs: 'attribute vec3 aMat;varying vec3 vW,vN,vC;void main(){vW=position;vN=normal;vC=color;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: 'varying vec3 vW,vN,vC;void main(){vec3 n=normalize(vN);float k=.5+.5*sin(vW.y*2.3+sin(vW.x*.9)*2.),r=pow(1.-sat(dot(n,normalize(cameraPosition-vW))),2.5);vec3 e=vec3(.05,.55,.60)*r*.5;gl_FragColor=vec4(enc(haze(lit(vC*(.75+.25*k),n,vW,.4,.04,1.,shadowS(vW,n))+e,vW)),0.);}' })); o.renderOrder = 8; o.userData.solid = 'gate or board'; o.frustumCulled = false; group.add(o); }
  // shoals of small fish that turn together
  const K = LITE ? 260 : 520, a = new Float32Array(K * 4), b = new Float32Array(K * 4); for (let q = 0, i = 0; q < 13; q++) { const p = spot(.05, 1, 22) || [land.cx, land.cz], y = land.h(p[0], p[1]) + 16 + r() * 30, R = 9 + r() * 14; for (let k = 0; k < K / 13; k++, i++) { if (i >= K) break; a.set([p[0], y + (r() - .5) * 9, p[1], R + (r() - .5) * 7], i * 4); b.set([q + r() * .9, r() * 1.9, q, .5 + r() * .5], i * 4); } }
  const fg = new THREE.InstancedBufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([1, 0, 0, 0, .34, 0, -.7, 0, 0, 0, -.34, 0, -1.25, .34, 0, -1.25, -.34, 0], 3)); fg.setIndex([0, 1, 2, 0, 2, 3, 2, 4, 5]); fg.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); fg.setAttribute('aQ', new THREE.InstancedBufferAttribute(b, 4)); fg.instanceCount = K;
  const f = new THREE.Mesh(fg, mat({ side: THREE.DoubleSide, vs: 'attribute vec4 aP,aQ;uniform float uTime;varying vec3 vW;varying float vQ,vL;void main(){float a=aQ.y+uTime*(mod(aQ.z,2.)<.5?.42:-.38),dir=mod(aQ.z,2.)<.5?1.:-1.;vec3 r=vec3(cos(a),0.,sin(a)),t=vec3(-r.z,0.,r.x)*dir;vec3 c=aP.xyz+r*aP.w+vec3(0.,2.*sin(a*2.+aQ.z),0.);float w=.25*sin(uTime*9.+aQ.x*30.-position.x*2.);vW=c+(t*position.x+vec3(0.,position.y,0.)+r*w*(1.-position.x)*.5)*aQ.w*1.7;vQ=aQ.z;vL=position.x;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', fs: GLOW + 'varying vec3 vW;varying float vQ,vL;void main(){vec3 c=neon(vQ*.27)*(.35+.5*sat(vL+.4));gl_FragColor=vec4(enc(haze(c,vW)),0.);}' })); f.frustumCulled = false; f.renderOrder = 13; f.userData.noShadow = true; group.add(f);
  return [J];
}

function eyeWorld(path, land, def, group, place, r) {
  const spot = finder(path, land, r); portals(group, path, land, place, def.portals, EYE, 'float a=u*6.2832;float r=mix(.42,3.05,v),op=(1.-.62*pow(abs(cos(a)),2.)*0.)*1.;vec2 q=vec2(cos(a),sin(a))*r;c=look(q,.12,.0);gl=.75;{float f=fwidth(v)*1.3;c=mix(c,vec3(.004),smoothstep(.05+f,.05,v));float L=smoothstep(.80-f,.80+f,v+.05*sin(a*2.+1.5708));c=mix(c,mix(vec3(.86,.38,.36),vec3(.52,.20,.44),step(0.,q.y)),L);c=mix(c,vec3(.04,.01,.03),smoothstep(.028+f,.028,abs(v+.05*sin(a*2.+1.5708)-.80)));}');
  const g = one('eye', single(s => { ball(s, 2, 0, false, 1); }), withL3(eyeMat(0))); for (let n = 0; n < (LITE ? 24 : 40); n++) { const s = 1.6 + r() ** 2 * 7, p = spot(.05, 1.7, 26 + s * 3); if (p) g.add(p[0], land.h(p[0], p[1]) + 16 + s * 2 + r() * 60, p[1], r() * TAU, s, s, [1, 1, 1]); } for (const q of g.items) { q.h = q.m[5] * 5; q.y -= q.h / 2; } g.build(group, 11);
  // stairs to nowhere
  const t = one('stair', single(s => { for (let i = 0; i < 9; i++) box(s, -1.6, 1.6, i * .5 - .25, i * .5 + .25, i * .9, i * .9 + .95, 4); }), eyeKit().door.near[0].mat); for (let n = 0; n < (LITE ? 14 : 26); n++) { const s = 1.4 + r() * 2.8, p = spot(.05, 1.5, 32 + s * 9); if (p) t.add(p[0], land.h(p[0], p[1]) + 14 + r() * 50, p[1], r() * TAU, s, s, [.95, .72 + r() * .2, .74 + r() * .2]); } for (const q of t.items) { q.h = q.m[5] * 22; q.y -= q.h / 3; } t.build(group, 11);
  return [g, t];
}

export const WORLDS = { op: opWorld, city: cityWorld, deep: deepWorld, eyes: eyeWorld };
export function wonder(path, land, th, def, group, place) {
  const r = rng((def.seed || 7) * 53), scat = WORLDS[th.scenery](path, land, def, group, place, r); return { scat, extra: [], tick: spores(group, th.hue.spore) };
}
