// The otherworldly place (themes with `wild`): palms, ferns and broad leaves, wet cliffs, floating islands, streams, waterfalls, glowing stalks and drifting spores.
// Shapes are made here; the leaves come from assets/jungle (tools/jungle.py) and the rock from the ground pictures.
import { texture } from '../assets.js';
import { Geo, THREE, lin, mat, rng, solidFS, solidVS } from '../gfx.js';
import { barkMat, leafMat, leafShadow } from '../look.js';
import { LITE } from '../quality.js';
import { Grove } from './grove.js';
import { Scatter } from './scatter.js';
import { mix, noise2 } from './util.js';

const T = { TINT: 1 }, TAU = 6.2831853;
class Shape { // corners with everything a leaf or rock material reads
  constructor() { this.p = []; this.n = []; this.u = []; this.a = []; this.i = []; }
  v(p, n, u, v, a = 1) { this.p.push(...p); this.n.push(...n); this.u.push(u, v); this.a.push(a); return this.a.length - 1; }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aAo', new THREE.Float32BufferAttribute(this.a, 1)); g.setIndex(this.i); return g; }
}
// Where each leaf lies on the picture: left, top, width, height in pixels
const LEAF = { palm: [[0, 0, 2048, 640], [0, 640, 2048, 640]], fern: [[6, 1284, 1012, 184], [1030, 1284, 1012, 184], [1030, 1476, 1012, 184]], broad: [[0, 1664, 1020, 384], [1028, 1664, 1020, 384]] };
// One leaf: grows from `at` towards `turn`, first rising at `rise` and bent down by `droop` along its length L; its two halves hang by `fold`
function leaf(s, pic, at, turn, rise, droop, L, wide, fold, seg, dark = .45, twist = 0) {
  const [x0, y0, w, h] = pic, c = Math.cos(turn), d = Math.sin(turn); let r = 0, y = 0, e = rise, prev;
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, U = (x0 + w * t) / 2048, row = [], tw = twist * t; if (i) { e = rise - droop * (t * .35 + t * t * .65); r += Math.cos(e) * L / seg; y += Math.sin(e) * L / seg; }
    for (const k of [-1, 0, 1]) { const f = fold * (.5 + .7 * t), a = k * wide / 2 * Math.cos(f), b = -Math.abs(k) * wide / 2 * Math.sin(f) + k * tw * wide * .4, up = [-Math.sin(e) * c * .7 - d * k * .45, Math.cos(e) + .25, -Math.sin(e) * d * .7 + c * k * .45], l = Math.hypot(...up); row.push(s.v([at[0] + c * r - d * a, at[1] + y + b, at[2] + d * r + c * a], up.map(q => q / l), U, 1 - (y0 + h * (.5 + k * .5)) / 2048, Math.min(1, dark + (1 - dark) * t * 1.5))); }
    if (prev) for (let k = 0; k < 2; k++) s.i.push(prev[k], row[k], prev[k + 1], prev[k + 1], row[k], row[k + 1]); prev = row;
  }
}
function stem(s, pts, rad, seg) { let pr; pts.forEach((p, i) => { const row = []; for (let j = 0; j <= seg; j++) { const a = j / seg * TAU, n = [Math.cos(a), .06, Math.sin(a)]; row.push(s.v([p[0] + n[0] * rad(i / (pts.length - 1)), p[1], p[2] + n[2] * rad(i / (pts.length - 1))], n, j / seg, p[1] * .32, .55 + .45 * Math.min(1, p[1] / 2))); } if (pr) for (let j = 0; j < seg; j++) s.i.push(pr[j], row[j], pr[j + 1], pr[j + 1], row[j], row[j + 1]); pr = row; }); }
function palm(seed, H, lean, n, far) {
  const r = rng(seed), wood = new Shape(), green = new Shape(), at = t => [lean * t * t, H * t - .6 * (1 - t), lean * .3 * Math.sin(t * 2.6)], q = far ? 3 : 9; stem(wood, Array.from({ length: q + 1 }, (_, i) => at(i / q)), t => .30 * (1 - .52 * t) + .20 * Math.exp(-t * 11) + (t > .93 ? .06 : 0), far ? 4 : 8);
  const top = at(1); for (let i = 0; i < n; i++) { const k = i / (n - 1), a = i * 2.39996 + r() * .5, rise = mix(1.32, -.42, k ** 1.15) + (r() - .5) * .22, L = mix(3.5, 5.0, Math.sin(k * 2.6)) * (.9 + r() * .2); leaf(green, LEAF.palm[i & 1], [top[0] + Math.cos(a) * .12, top[1] - .1 - k * .35, top[2] + Math.sin(a) * .12], a, rise, mix(1.25, 1.05, k) + r() * .5, L, L * .40, .25 + .55 * k + r() * .2, far ? 2 : 6, .38, (r() - .5) * .8); }
  return { wood: wood.build(), green: green.build() };
}
function tuft(seed, n, pics, L, wide, rise, droop, far, stalk = 0) { const r = rng(seed), s = new Shape(); for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * .6, k = i / n, l = L * (.7 + r() * .5); leaf(s, pics[i % pics.length], [Math.cos(a) * .05, stalk * r() * .5, Math.sin(a) * .05], a, mix(rise + .25, rise - .45, k) + (r() - .5) * .2, droop * (.8 + r() * .5), l, l * wide, .28, far ? 2 : 5, .30); } return s.build(); }
let kept;
export function jungleKit() {
  return kept ??= (async () => {
    const [cards, bark] = await Promise.all([texture('jungle/leaves.webp', { aniso: 4 }), texture('jungle/palm-bark.webp', { repeat: true })]), pic = { cards, bark }, lf = leafMat(pic, T), bm = barkMat(pic, T), shadow = leafShadow(pic), out = {};
    for (const [k, seed, H, lean, n] of [['palm', 3, 11.5, 1.6, 24], ['palmLean', 8, 9.5, 3.6, 21], ['palmTall', 5, 15.5, 2.4, 26]]) { const a = palm(seed, H, lean, n, false), b = palm(seed, H, lean, Math.round(n * .58), true); out[k] = { name: k, height: H + 3, wide: lean + 4.4, low: H - 2.6, trunk: a.wood, near: [{ geo: a.wood, mat: bm }, { geo: a.green, mat: lf, shadow }], farther: [{ geo: b.wood, mat: bm }, { geo: b.green, mat: lf }] }; }
    const small = (k, near, far, height, wide) => { out[k] = { name: k, height, wide, low: 0, near: [{ geo: near, mat: lf, shadow }], farther: [{ geo: far, mat: lf }] }; };
    small('broad', tuft(4, 9, LEAF.broad, 1.9, .40, 1.25, 1.9, false), tuft(4, 6, LEAF.broad, 1.9, .42, 1.25, 1.9, true), 1.9, 1.5); small('fern', tuft(9, 13, LEAF.fern, 1.25, .24, 1.05, 1.7, false), tuft(9, 8, LEAF.fern, 1.25, .30, 1.05, 1.7, true), .95, 1.1);
    return out;
  })();
}

// How far a rock reaches in RIM directions, storey by storey
const LAYERS = 4, RIM = 12;
function outline(geo, H) { const p = geo.attributes.position, out = Array.from({ length: LAYERS }, () => new Array(RIM).fill(.3)); for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i), p.getZ(i)), k = Math.floor(((Math.atan2(p.getZ(i), p.getX(i)) / TAU + 1) % 1) * RIM) % RIM, v = p.getY(i) / H * LAYERS; for (const l of new Set([Math.floor(v - .35), Math.floor(v + .35)])) if (out[l]) out[l][k] = Math.max(out[l][k], d); } return out; }

// ---- rock ----
// A standing rock: ledges, clefts and overhangs worked into a column. hang: a floating island, flat on top and pointed below. Height 0 to H, about R wide
function rock(seed, R, H, seg, rows, hang) {
  const nz = noise2(seed), rd = rng(seed * 7), s = new Shape(), cuts = Array.from({ length: hang ? 9 : 11 }, (_, i) => [i * 2.39996 + rd() * .7, .66 + rd() * .42, rd() * .42 - .06, .25 + rd() * .75, .10 + rd() * .22]), ridge = (a, y, f) => { const c = Math.cos(a) * f, d = Math.sin(a) * f; return 1 - Math.min(1, Math.abs(nz.fbm(c + y * .11 + 3, d - y * .07 + y * .05, 4)) * 2.6); };
  const P = (j, i) => { const v = i / rows, a = j / seg * TAU, y = H * v; let k = hang ? Math.min(1, .05 + 1.02 * v ** .62) * (v > .9 ? 1 - ((v - .9) / .1) ** 2 * .12 : 1) : (1.12 - .34 * v) * (v > .84 ? Math.sqrt(Math.max(0, 1 - ((v - .84) / .163) ** 2)) : 1);
    const big = nz.fbm(Math.cos(a) * 1.1 + 8, Math.sin(a) * 1.1 + v * 1.3, 3), cl = ridge(a, y, 1.9), fin = ridge(a, y * 2.2, 4.6), step = Math.abs(((v * (hang ? 4 : 6) + big * 1.4) % 1 + 1) % 1 - .5) * 2; let cut = 1.25; for (const [ca, cd, lean, upTo, shelf] of cuts) { const q = Math.cos(a - ca + big * .5); if (q > .12) cut = Math.min(cut, (cd - lean * v - (v > upTo ? shelf : 0)) / q); } // broken off along flat faces, with shelves where a face stops
    k = (hang ? k * mix(1, cut, .55) : Math.min(k * 1.06, Math.max(.16, cut) * (v > .84 ? k * 1.35 : 1.12))) * (1 + .30 * big + .24 * (cl - .55) + .12 * (fin - .5) + .10 * (step - .5) * (hang ? .6 : 1));
    return [[Math.cos(a) * R * k, y + (hang ? -H : 0) + nz.fbm(Math.cos(a) * 2 + v * 5, Math.sin(a) * 2, 3) * H * .07 * Math.min(1, (1 - v) * 6), Math.sin(a) * R * k], .30 + .70 * Math.min(1, Math.max(0, cl * .75 + fin * .35))]; };
  const g = []; for (let i = 0; i <= rows; i++) { g.push([]); for (let j = 0; j < seg; j++) g[i].push(P(j, i)); } const at = (i, j) => g[Math.max(0, Math.min(rows, i))][(j + seg) % seg][0], cap = [0, 1, 2].map(q => g[rows].reduce((a, b) => a + b[0][q], 0) / seg); if (hang) cap[1] = H * .03;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= seg; j++) { const a = at(i, j + 1), b = at(i, j - 1), c = i === rows ? cap : at(i + 1, j), d = at(i - 1, j), e = [0, 1, 2].map(q => a[q] - b[q]), f = [0, 1, 2].map(q => c[q] - d[q]), n = [f[1] * e[2] - f[2] * e[1], f[2] * e[0] - f[0] * e[2], f[0] * e[1] - f[1] * e[0]], l = Math.hypot(...n) || 1; s.v(at(i, j), n.map(q => q / l), 0, i / rows, g[i][j % seg][1]); }
  const k = s.v(cap, [0, 1, 0], 0, 1, .9); for (let j = 0; j < seg; j++) { for (let i = 0; i < rows; i++) { const a = i * (seg + 1) + j, b = a + seg + 1; s.i.push(a, b, a + 1, a + 1, b, b + 1); } s.i.push(rows * (seg + 1) + j, k, rows * (seg + 1) + j + 1); } return s.build();
}
const rockMat = (surf, th) => mat({ uniforms: { ...surf, uRk: { value: new THREE.Vector3(...th.ground.rock) }, uGreen: { value: new THREE.Vector3(...th.ground.t0) } }, vs: `attribute float aAo;attribute vec4 aTint;varying vec3 vW,vN,vC;varying float vA,vF,vH;void main(){vec4 p=instanceMatrix*vec4(position,1.);vW=p.xyz;vN=normalize(mat3(instanceMatrix)*normal);vA=aAo;vC=aTint.rgb;vF=aTint.a;vH=uv.y;gl_Position=projectionMatrix*viewMatrix*p;}`, fs: /* glsl */`
  uniform highp sampler2DArray uSurf,uSurfN;uniform vec3 uRk,uGreen;varying vec3 vW,vN,vC;varying float vA,vF,vH;vec3 tx(vec2 u,float l){vec3 c=texture(uSurf,vec3(u,l)).rgb;return c*c;}
  void main(){float h=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(vF>0.?vF<h:h<1.+vF)discard;vec3 gn=normalize(vN),n=gn,a=abs(gn);a=pow(a,vec3(3.));a/=a.x+a.y+a.z;float dist=length(vW-cameraPosition),near=smoothstep(70.,12.,dist);
   vec3 c=a.x*tx(vW.zy*.11,3.)+a.z*tx(vW.xy*.11,3.)+a.y*tx(vW.xz*.11,3.),b=a.x*tx(vW.zy*.023+.3,3.)+a.z*tx(vW.xy*.023+.3,3.)+a.y*tx(vW.xz*.023+.3,3.);c=mix(c,b*1.15,.42);
   #ifndef LITE
   if(near>0.){vec3 f=a.x*tx(vW.zy*.43,3.)+a.z*tx(vW.xy*.43,3.)+a.y*tx(vW.xz*.43,3.);c*=mix(1.,.45+2.3*dot(f,vec3(.33)),near*.75);}
   #endif
   vec2 q=a.x>a.z?vW.zy:vW.xy;vec2 e=(texture(uSurfN,vec3(q*.11,3.)).rg-.5)*1.5+(texture(uSurfN,vec3(q*.43,3.)).rg-.5)*near;n=normalize(gn+(a.x>a.z?vec3(0.,e.y,e.x):vec3(e.x,e.y,0.))*(1.-a.y*.6));
   float lum=dot(c,vec3(.33)),moss=smoothstep(.10,.62,n.y+(lum-.16)*1.6+.25*(vA-.6)+.12*sin(vW.x*.31+vW.z*.27)*sin(vW.y*.4+vW.x*.17));vec3 m=tx(vW.xz*.37+vW.y*.2,1.);m=vec3(dot(m,vec3(.35,.5,.15)));c=mix(vec3(dot(c,vec3(.35,.5,.15))),c,.18)*vec3(.88,1.04,1.06);c=mix(c*uRk*vC,m*uGreen*1.15,moss*.88);
   // water running down the clefts
   float x=(a.x>a.z?vW.z:vW.x),run=texture(uSurf,vec3(x*.19,vW.y*.012+uTime*.035,6.)).r*texture(uSurf,vec3(x*.53+3.,vW.y*.03+uTime*.11,3.)).g,wetr=smoothstep(.16,.34,run)*(1.-moss)*smoothstep(.6,.2,n.y)*smoothstep(.75,.40,vA);
   float gl=mix(mix(.30,.62,wetr),.12,moss);c*=1.-.35*wetr;vec3 o=lit(c,n,vW,gl,.045,vA*mix(.55,1.,smoothstep(0.,.10,vH)),shadowS(vW,gn));o+=vec3(.05,.42,.44)*wetr*.09;
   // the glow of the sky along every edge that stands against it
   vec3 v=normalize(cameraPosition-vW);float rim=pow(1.-sat(dot(n,v)),4.);o+=uHazeSun*rim*.10*vA*sat(dot(-v,uSun)*.6+.5);gl_FragColor=vec4(enc(haze(o,vW)),0.);}` });

// ---- running water ----
// aF: across -1 to 1, metres along, how steep it falls (0 stream, 1 waterfall), how much water
const flowMat = surf => mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...surf }, vs: 'attribute vec4 aF;varying vec4 vF;varying vec3 vW,vN;void main(){vF=aF;vW=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: /* glsl */`uniform highp sampler2DArray uSurf,uSurfN;varying vec4 vF;varying vec3 vW,vN;
  void main(){float u=vF.x,s=vF.y,f=vF.z;vec2 p=vec2(u*1.6,s*mix(.16,.055,f)),d=vec2(0.,uTime*mix(.42,.62,f));float a=texture(uSurf,vec3(p*vec2(.42,1.)-d,3.)).g,b=texture(uSurf,vec3(p*vec2(1.05,1.7)+.37-d*1.45,6.)).r,c=texture(uSurf,vec3(p*vec2(.23,.6)+.7-d*.7,2.)).g;
   float foam=smoothstep(.52,.86,a*.62+b*.42+c*.30-.22),edge=smoothstep(1.,.62,abs(u)+(a-.5)*.55),al=vF.w*edge*mix(.62+.38*foam,.10+.90*smoothstep(.22,.70,a*.55+b*.35+c*.25),f);if(al<.01)discard;
   vec3 v=normalize(cameraPosition-vW),n=normalize(vN+vec3(a-.5,0.,b-.5)*.8);if(dot(n,v)<0.)n=-n;float fr=.03+.97*pow(1.-sat(dot(n,v)),5.);vec3 o=vec3(.006,.050,.058)*(uAmb+uSunCol*.3)*2.+textureLod(uEnv,reflect(-v,n),2.).rgb*fr*.8;
   o+=vec3(.42,.95,1.)*(uAmb*1.15+uSunCol*.34)*foam*mix(.85,.95,f)+vec3(.02,.20,.21)*mix(.25,.55,f);gl_FragColor=vec4(enc(haze(o,vW)),al);}` });
class Flow { // ribbons of water: a list of points with the direction across, all in one draw
  constructor() { this.p = []; this.n = []; this.f = []; this.i = []; }
  ribbon(pts, cols = 4) { let s = 0, pr; pts.forEach((q, i) => { if (i) s += Math.hypot(...q.p.map((v, k) => v - pts[i - 1].p[k])); const row = []; for (let j = 0; j <= cols; j++) { const u = j / cols * 2 - 1; row.push(this.p.length / 3); this.p.push(...(q.on ? q.on(u) : q.p.map((v, k) => v + q.r[k] * u * q.w + (q.out ? q.out[k] * (1 - u * u) * q.w * .35 : 0)))); this.n.push(...(q.n || [0, 1, 0])); this.f.push(u, s + (q.s0 || 0), q.fall || 0, q.a ?? 1); } if (pr) for (let j = 0; j < cols; j++) this.i.push(pr[j], pr[j + 1], row[j], pr[j + 1], row[j + 1], row[j]); pr = row; }); }
  build(group, m, order) { if (!this.i.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(this.f, 4)); g.setIndex(this.i); const o = new THREE.Mesh(g, m); o.renderOrder = order; o.userData.noShadow = true; group.add(o); }
}
// Soft lights: spray at the foot of waterfalls and the shine round glowing stalks. Each is a small picture that turns to the camera
function glows(group, list) {
  if (!list.length) return; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(q => q.slice(0, 4))), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(q => q[4])), 4)); g.instanceCount = list.length;
  const o = new THREE.Mesh(g, mat({ transparent: true, add: true, depthWrite: false, vs: 'attribute vec4 aP,aC;varying vec2 vQ;varying vec4 vC;varying vec3 vW;void main(){vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vQ=position.xy;vC=aC;float d=distance(aP.xyz,cameraPosition);vW=aP.xyz+(r*position.x+u*position.y)*aP.w;vC.a*=smoothstep(aP.w*.6,aP.w*2.5,d)*smoothstep(420.,120.,d);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', fs: 'varying vec2 vQ;varying vec4 vC;varying vec3 vW;void main(){float r=length(vQ);if(r>1.)discard;gl_FragColor=vec4(vC.rgb,vC.a*pow(1.-r,2.2));}' })); o.frustumCulled = false; o.renderOrder = 64; o.userData.noShadow = true; group.add(o);
}
// Spores that hang in the air and shine; speed draws them out into streaks
function spores(group) {
  const N = LITE ? 260 : 520, r = rng(8), a = new Float32Array(N * 4); for (let i = 0; i < a.length; i++) a[i] = r(); const g = new THREE.InstancedBufferGeometry(), vel = new THREE.Vector3(), was = new THREE.Vector3(); let last = null; g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
  const o = new THREE.Mesh(g, mat({ transparent: true, add: true, side: THREE.DoubleSide, uniforms: { uVel: { value: vel } }, vs: /* glsl */`attribute vec4 aP;uniform vec3 uVel;uniform float uTime;varying vec2 vQ;varying float vA;void main(){vec3 B=vec3(70.,26.,70.),f=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]),c=cameraPosition+f*28.+vec3(0.,5.,0.),b=aP.xyz*B+vec3(sin(uTime*.4+aP.x*40.)*1.6,uTime*(.15+.35*aP.w),cos(uTime*.33+aP.z*40.)*1.6),w=mod(b-c+.5*B,B)-.5*B+c;
    float d=distance(w,cameraPosition);vec3 rel=-uVel*.011,e=normalize(w-cameraPosition),side,up;float L=length(rel);vec3 x=L>.02?rel/L:vec3(0.,1.,0.);side=normalize(cross(x,e)+1e-5);float s=(.022+.040*aP.w*aP.w)+d*.0009;vec3 q=w+x*position.y*(s+L*.5)+side*position.x*s;vQ=position.xy;vA=smoothstep(2.,6.,d)*smoothstep(42.,20.,d)*(.55+.45*sin(uTime*(1.+2.*aP.w)+aP.x*50.));gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, fs: 'varying vec2 vQ;varying float vA;void main(){float r=length(vQ);if(r>1.)discard;gl_FragColor=vec4(vec3(.55,1.,.98)*(1.-r*.4),vA*pow(1.-r,1.2)*.9);}' })); o.frustumCulled = false; o.renderOrder = 66; o.userData.noShadow = true; group.add(o);
  return (cam, t) => { const dt = last == null ? 0 : t - last; if (dt > 0 && dt < .2 && was.distanceTo(cam) < 12) { const k = 1 - Math.exp(-10 * dt); vel.set(mix(vel.x, (cam.x - was.x) / dt, k), mix(vel.y, (cam.y - was.y) / dt, k), mix(vel.z, (cam.z - was.z) / dt, k)); } else if (dt) vel.set(0, 0, 0); was.set(cam.x, cam.y, cam.z); last = t; };
}

// Gates: two leaning stones with a seam of light, and a bow of light between them. Same places and size as every other gate (world/structures.js), row 1 is a checkpoint
export function stoneGate(g, o, hw, foot, H, row) {
  const at = (u, h, d = 0) => [0, 1, 2].map(k => [o.x, o.y, o.z][k] + o.r[k] * u + o.u[k] * h + o.f[k] * d), dark = lin('#26383a'), light = row === 1 ? [.10, .85, .88] : [.80, 1, .98], R = [.42, .05, 0], G = [.3, .04, 1];
  for (const s of [-1, 1]) { const u = s * (hw[s] + .5), b = foot[s] - 1.2, top = H + 2.2 - (s < 0 ? 0 : .7), y = (b + top) / 2; g.box(at(u, y), .98, (top - b) / 2, .74, dark, R, o.r, o.f, .62, o.u); g.box(at(u + s * 1.15, b + (top - b) * .22), .5, (top - b) * .24, .6, dark, R, o.r, o.f, .5, o.u); for (const d of [-1, 1]) g.box(at(u - s * .10, y + .3, d * .62), .055, (top - b) / 2 - 1.3, .10, light, G, o.r, o.f, .6, o.u); }
  const n = 18, bow = k => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return at(mix(-hw[-1] - .4, hw[1] + .4, t), H + .2 + Math.sin(t * Math.PI) * 1.5 + k * .34 * Math.sin(t * Math.PI * 5), k * .24 * Math.cos(t * Math.PI * 5)); }); for (const k of [-1, 1]) g.tube(bow(k), row === 1 ? .075 : .11, light, G, 5);
}

// Everything that is not a plant. Returns what has to be updated, and palms for the tops of the islands (kind, x, y, z, turn, size)
export function jungle(path, land, th, def, group, place, kit, surf) {
  const { S, N } = path, r = rng((def.seed || 7) * 53), groves = [], extra = [], flow = new Flow(), shine = [], rm = rockMat(surf, th), sun = [th.sun[0], th.sun[2]].map(v => v / Math.hypot(th.sun[0], th.sun[2]));
  const cliffs = [[11, 6.5, 17], [23, 7.5, 13], [37, 5.2, 22]].map(([seed, R, H]) => { const g = new Grove('rock', [[{ geo: rock(seed, R, H, LITE ? 30 : 36, LITE ? 20 : 26), mat: rm }], [{ geo: rock(seed, R, H, 13, 9), mat: rm }]], [75], 2600, H); g.R = R; g.rim = outline(g.parts[0][0].geo, H); groves.push(g); return g; });
  const tone = () => { const b = .75 + r() * .5; return [b, b * (.97 + r() * .06), b]; }, foot = (x, z, R) => { let h = 1e9; for (let k = 0; k < 8; k++) h = Math.min(h, land.h(x + Math.cos(k * .785) * R, z + Math.sin(k * .785) * R)); return h; };
  const stand = (k, x, z, s, sy, set, keep = 0) => { const g = cliffs[k], R = g.R * s * 1.28, h = foot(x, z, R * .8) - 1.5, top = h + g.height * sy; if (!place.try('rock', x, z, R, h, top, { set, keep })) return null; const turn = r() * TAU; solid(g, x, h, z, turn, s, sy, land.nearRoad(x, z) < 90); g.add(x, h, z, turn, s, sy, tone()); return { x, z, h, top, R }; };
  // what the car can touch: for each storey a core and a ring of posts that follow the rock's own outline
  const solid = (g, x, h, z, turn, s, sy, near) => g.rim.forEach((rim, i) => {
    const y0 = i ? h + g.height * sy * i / LAYERS : h - 3, y1 = h + g.height * sy * (i + 1) / LAYERS - (i === LAYERS - 1 ? .5 : 0); if (!near) return i || place.solids.post(x, z, Math.max(...rim) * s, h - 3, h + g.height * sy * .9, 'rock');
    const core = Math.min(...rim), p = g.R * .30; place.solids.post(x, z, core * s, y0, y1, 'rock'); rim.forEach((q, j) => { const a = (j + .5) / RIM * TAU, d = Math.max(0, q - p), c = Math.cos(a) * d, e = Math.sin(a) * d; if (q > core * 1.02) place.solids.post(x + (c * Math.cos(turn) + e * Math.sin(turn)) * s, z + (e * Math.cos(turn) - c * Math.sin(turn)) * s, Math.min(p, q) * s + .35, y0, y1, 'rock'); }); });
  // Cliffs along the road, high on the side away from the light, so that the view towards it stays open
  for (let i = 8; i < N - 4; i += 3) { const o = S[i]; for (const sd of [-1, 1]) { const out = [o.r[0] * sd, o.r[2] * sd], open = out[0] * sun[0] + out[1] * sun[1]; if (o.lip || land.nz.fbm(i * .021 + sd * 9, 4.3, 2) < (open > .25 ? .10 : -.16)) continue; const k = (r() * 3) | 0, s = .62 + r() * .6, R = cliffs[k].R * s * 1.28, d = o.w / 2 + 7.5 + R + r() * 7, x = o.x + out[0] * d, z = o.z + out[1] * d; if (land.h(x, z) < 1.5) continue; const q = stand(k, x, z, s, s * (open > .25 ? .55 + r() * .3 : 1 + r() * .75), 'cliff', 6);
    // here and there water comes down the face that looks at the road
    if (q && open < .3 && r() < .30 && q.top - o.y > 9) { const e = [-out[0], 0, -out[1]], a = [-e[2], 0, e[0]], w = 1.1 + r() * 1.5, rim = q.R * .66, y0 = q.top - 1.6, y1 = Math.max(land.h(x + e[0] * (q.R + 1), z + e[2] * (q.R + 1)), 0) + .1, pts = []; for (let t = 0; t <= 9; t++) { const f = t / 9, dd = rim + (q.R * 1.04 - rim) * Math.min(1, f * 5) ** .5 + f * .5; pts.push({ p: [x + e[0] * dd, mix(y0, y1, f ** 1.25), z + e[2] * dd], r: a, w: w * (.8 + .5 * f), n: e, out: e, fall: 1, a: Math.min(1, f * 6 + .2) }); } flow.ribbon(pts); shine.push([x + e[0] * (q.R + 1.4), y1 + .9, z + e[2] * (q.R + 1.4), 4.2, [.10, .46, .48, .55]]); } } }
  // Tall needles of rock farther out and in the sea
  for (let n = 0, t = 0; n < 46 && t < 2600; t++) { const a = r() * TAU, d = land.half * (.35 + r() * 1.7), x = land.cx + Math.cos(a) * d, z = land.cz + Math.sin(a) * d, nr = Math.abs(x - land.cx) < land.ext && Math.abs(z - land.cz) < land.ext ? land.nearRoad(x, z) : 200, s = 1.1 + r() * 2.3; if (nr < 26 + s * 9) continue; if (stand((r() * 3) | 0, x, z, s, s * (1.2 + r() * 1.7), 'cliff', 14)) n++; }
  // Floating islands, some with a stream that falls into nothing
  const isles = [[71, 9, 13], [83, 7, 15]].map(([seed, R, H]) => { const g = new Grove('rock', [[{ geo: rock(seed, R, H, LITE ? 30 : 40, LITE ? 16 : 22, true), mat: rm }], [{ geo: rock(seed, R, H, 16, 9, true), mat: rm }]], [110], 2600, H * 2); g.R = R; groves.push(g); return g; });
  const isle = (x, y, z, s, falls = 0, k = (r() * 2) | 0) => { const g = isles[k], R = g.R * s; if (!place.try('rock', x, z, R * 1.25, y - g.height * .5 * s - 1, y + 14 * s, { keep: 2 })) return false; g.add(x, y, z, r() * TAU, s, s, tone()); for (let n = 0; n < 2 + s * 2.2; n++) { const a = r() * TAU, d = Math.sqrt(r()) * R * .55; extra.push([['palm', 'palmLean', 'palmTall'][(r() * 3) | 0], x + Math.cos(a) * d, y + .1, z + Math.sin(a) * d, r() * TAU, .55 + r() * .45]); }
    for (let n = 0; n < 5 + s * 4; n++) { const a = r() * TAU, d = R * (.5 + r() * .38); extra.push([r() < .5 ? 'fern' : 'broad', x + Math.cos(a) * d, y - .1, z + Math.sin(a) * d, r() * TAU, 1 + r() * 1.3]); }
    for (let n = 0; n < falls; n++) { const a = n * 2.4 + r() * 2, e = [Math.cos(a), 0, Math.sin(a)], c = [-e[2], 0, e[0]], L = 22 + r() * 34, w = (.9 + r() * 1.3) * s, pts = []; for (let t = 0; t <= 8; t++) { const f = t / 8; pts.push({ p: [x + e[0] * (R * .92 + f * 3), y - .3 - L * f ** 1.3, z + e[2] * (R * .92 + f * 3)], r: c, w: w * (.8 + .9 * f), n: e, out: e, fall: 1, a: Math.min(1, f * 6 + .2) * (1 - f) ** .7 }); } flow.ribbon(pts); } return true; };
  for (const [x, y, z, s, f] of def.isles || []) isle(x, y, z, s, f);
  for (let n = 0, t = 0; n < 16 && t < 700; t++) { const a = Math.atan2(sun[1], sun[0]) + (r() - .5) * (r() < .7 ? 2.6 : TAU), d = land.half * (.5 + r() * 1.5), x = land.cx + Math.cos(a) * d, z = land.cz + Math.sin(a) * d; if (isle(x, 48 + r() * 75, z, .7 + r() ** 2 * 2.6, r() < .6 ? 1 + (r() * 2 | 0) : 0)) n++; }
  // The pool in a well: { x, z, y, r, from } with a fall that drops into it from an island at height `from`
  for (const q of def.pools || []) { const rings = 5, seg = 40, k0 = flow.p.length / 3; for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) { const a = j / seg * TAU, d = q.r * i / rings; flow.p.push(q.x + Math.cos(a) * d, q.y, q.z + Math.sin(a) * d); flow.n.push(0, 1, 0); flow.f.push(i / rings * 1.0, -d * 1.4 + a * 3, 0, 1); if (i && j) { const v = k0 + i * (seg + 1) + j; flow.i.push(v - seg - 2, v - seg - 1, v - 1, v - seg - 1, v, v - 1); } }
    if (q.from) { isle(q.x, q.from, q.z, 1.25, 0, 0); const R = isles[0].R * 1.25; for (const [a, w] of [[.6, 2.4], [2.7, 1.7], [4.6, 2.9]]) { const e = [Math.cos(a), 0, Math.sin(a)], c = [-e[2], 0, e[0]], pts = []; for (let t = 0; t <= 12; t++) { const f = t / 12; pts.push({ p: [q.x + e[0] * (R * .93 + f * 1.4), mix(q.from - .3, q.y, f ** 1.2), q.z + e[2] * (R * .93 + f * 1.4)], r: c, w: w * (.8 + .7 * f), n: e, out: e, fall: 1, a: Math.min(1, f * 7 + .2) }); } flow.ribbon(pts, 5); shine.push([q.x + e[0] * (R + 1), q.y + 1.6, q.z + e[2] * (R + 1), 8, [.12, .55, .57, .7]]); } } shine.push([q.x, q.y + 1, q.z, q.r * 1.25, [.03, .24, .26, .6]]); }
  // Streams beside the road: from sample to sample, on one side
  for (const [from, to, sd, off, wide] of def.streams || []) { let pts = []; const end = () => { if (pts.length > 4) { pts.forEach((q, i) => { q.a = Math.min(1, i / 4, (pts.length - 1 - i) / 4); }); flow.ribbon(pts, 6); } pts = []; }; for (let i = path.startI + from / 2 | 0; i <= path.startI + to / 2; i++) { const o = S[i], w = wide * (.8 + .5 * Math.sin(i * .13) * Math.sin(i * .047)), d = o.w / 2 + off + Math.sin(i * .09) * 1.1, l = Math.hypot(o.r[0], o.r[2]), R = [o.r[0] / l * sd, 0, o.r[2] / l * sd], on = u => { const x = o.x + R[0] * (d + u * w), z = o.z + R[2] * (d + u * w); return [x, land.h(x, z) + .10 + .05 * (1 - u * u), z]; }; if (o.gap || o.y - land.h(o.x + R[0] * d, o.z + R[2] * d) > 5) { end(); continue; } pts.push({ p: on(0), on, fall: Math.min(.5, Math.abs(o.f[1]) * 3) }); } end(); }
  // Glowing stalks mark the outside of every bend, and stand in clumps between the ferns
  const sg = new Geo(), STEM = lin('#16403c'), BULB = [.16, .95, .92]; sg.tube([[0, -.3, 0], [.05, .55, 0], [.20, 1.15, .03], [.42, 1.42, .05]], [.045, .035, .025, .02], STEM, [.3, .04, 0], 4); { const p = new THREE.OctahedronGeometry(1, 1).attributes.position; for (let i = 0; i < p.count; i++) sg.i.push(sg.v(.46 + p.getX(i) * .11, 1.38 + p.getY(i) * .17, .05 + p.getZ(i) * .11, p.getX(i), p.getY(i), p.getZ(i), BULB, [.6, .05, 1])); }
  const stalks = new Scatter([sg.build()], mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { SWAY: '.03' } }), 60, 0, 260), sub = new THREE.Group(); sub.userData.noShadow = true;
  const stalk = (x, z, s, k) => { const h = land.h(x, z); if (h < 1.6 || !place.free(x, z, .25, h, h + 1.6 * s)) return; const a = r() * TAU; stalks.add(x, h, z, a, s, [1, 1, 1]); shine.push([x + Math.cos(a) * .46 * s, h + 1.38 * s, z - Math.sin(a) * .46 * s, 1.5 * s * k, [.05, .52, .50, .55]]); };
  for (let i = path.startI + 4; i < N - 2; i += 4) { const o = S[i]; if (o.gap || o.loop || o.lip || Math.abs(o.k) < .006) continue; const sd = o.k > 0 ? -1 : 1, d = o.w / 2 + 2.4, x = o.x + o.r[0] * sd * d, z = o.z + o.r[2] * sd * d; if (Math.abs(o.y - land.h(x, z)) < 5) stalk(x, z, 1.05, 1.15); }
  for (let n = 0; n < 420; n++) { const o = S[(r() * N) | 0], sd = r() < .5 ? -1 : 1, d = o.w / 2 + 5 + r() * 16, x = o.x + o.r[0] * sd * d, z = o.z + o.r[2] * sd * d; if (land.nearRoad(x, z) < 4) continue; for (let k = 0; k < 1 + r() * 4; k++) stalk(x + (r() - .5) * 2.4, z + (r() - .5) * 2.4, .5 + r() * .6, .8); }
  stalks.build(sub, 13); group.add(sub);
  // Ferns right up to the road
  const fern = new Grove('grass', [kit.trees.fern.near, kit.trees.fern.farther], [18], LITE ? 80 : 105, kit.trees.fern.height), broad = new Grove('bush', [kit.trees.broad.near, kit.trees.broad.farther], [26], 170, kit.trees.broad.height); groves.push(fern, broad);
  const green = () => { const t = r(), b = .70 + r() * .5; return [.26 * b, mix(.72, .95, t) * b, mix(.62, .72, t) * b]; };
  for (let n = 0, t = 0; n < (LITE ? 1500 : 3000) && t < 26000; t++) { const o = S[(r() * N) | 0], sd = r() < .5 ? -1 : 1, d = o.w / 2 + 2.6 + r() ** 1.7 * 26, x = o.x + o.r[0] * sd * d, z = o.z + o.r[2] * sd * d, h = land.h(x, z); if (o.gap || h < 2.2 || o.y - h > 14 || land.nearRoad(x, z) < 2.2 || land.nz.fbm(x * .05, z * .05, 2) < -.12 + r() * .2) continue; const big = r() < .22 && d > o.w / 2 + 6, s = big ? .8 + r() * .8 : .7 + r() * .9; if (!place.free(x, z, big ? 1.1 * s : .5, h, h + 1.6 * s, { keep: big ? 3 : 0 })) continue; if (big) { place.take('bush', x, z, 1.1 * s, h - .3, h + 1.7 * s, { soft: .5 * s }); place.solids.post(x, z, .55 * s, h - 2, h + 1.3 * s, 'bush'); broad.add(x, h - .06, z, r() * TAU, s, s * (.85 + r() * .4), green()); } else fern.add(x, h - .05, z, r() * TAU, s, s * (.8 + r() * .4), green()); n++; }
  for (const g of groves) g.build(group, 11); flow.build(group, flowMat(surf), 58); glows(group, shine); const drift = spores(group);
  return { scat: [...groves, stalks], extra, tick: drift };
}
