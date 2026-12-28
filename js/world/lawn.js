// Dense grass beside the road, drawn in one go. Every tuft is a handful of bent blades that take the colour of the ground they grow from (MEADOW in look.js), dark at the root and lit through at the tip.
// The tufts lie in small squares. Close to the camera all of them stand; farther off fewer and wider ones, which fills the same ground with a tenth of the triangles.
import { COMMON, THREE, mat, rng } from '../gfx.js';
import { MEADOW } from '../look.js';
import { LITE, SMALL, ULTRA } from '../quality.js';

const TILE = 10, box = new THREE.Frustum(), M = new THREE.Matrix4(), ball = new THREE.Sphere(undefined, TILE), REACH = LITE ? [64, 46, 32, 21] : [60, 38, 26, 17]; // how far off each quarter of the tufts is still there
const VS = /* glsl */`attribute vec4 aB,iP;uniform highp sampler2DArray uSurf;uniform vec4 uReach;uniform vec3 uStraw;uniform float uWind,uFlowers;varying vec3 vC;
#define TX(u,l) textureLod(uSurf,vec3(u,l),3.)
${MEADOW}
// aB: across the blade -1 to 1, up the blade 0 to 1, number of the blade, flower or not. iP: foot of the tuft; which quarter it belongs to, and behind the point a random number
void main(){float q=floor(iP.w),r=fract(iP.w),r2=fract(r*57.31),r3=fract(r*191.7);vec3 o=iP.xyz;float d=distance(o,cameraPosition),far=q<.5?uReach.x:q<1.5?uReach.y:q<2.5?uReach.z:uReach.w,s=smoothstep(far,far*.72,d);
 float b=aB.z,t=aB.y,h1=hash1(vec2(b,r2)),h2=hash1(vec2(b+7.,r)),a=6.283*(r+b*.381),lean=6.283*h2;
 vec3 patchy=TX(o.xz*.047,1.).rgb;float tall=mix(.60,1.30,smoothstep(.42,.64,patchy.g)),
#ifdef ULTRA
 H=(.045+.085*h1*h1+.10*smoothstep(.93,1.,h2))*tall*(.5+.5*s),W=(.0032+.0022*h2+.00065*d)*s*(1.-.8*t*t),R=(.03+.42*sqrt(h1));
#else
 H=(.24+.34*h1)*tall*s,W=(.013+.009*h2)*(1.+d*.085)*s*(1.-.88*t*t),R=(.08+.42*sqrt(h1))*(.4+.6*s);
#endif

 vec3 p=o+vec3(cos(a)*R,-.03,sin(a)*R);float gust=sin(uTime*1.6+o.x*.21+o.z*.13)*.6+.4*sin(uTime*3.9+o.x*1.1+b),bend=H*(.35+.55*r3)*t*t;vec2 dir=vec2(cos(lean),sin(lean));p.y+=H*t*(1.-.22*t);p.xz+=dir*bend+vec2(1.,.4)*uWind*gust*.13*H*t*t;
 vec3 c=o-uCar;float push=smoothstep(2.1,.9,length(c.xz))*smoothstep(1.6,.6,abs(c.y));p.y-=push*t*H*.75;p.xz+=normalize(c.xz+1e-3)*push*t*H*.6; // the car presses it down
 vec3 V=cameraPosition-p;vec2 side=normalize(mix(vec2(-dir.y,dir.x),vec2(V.z,-V.x)/max(length(V.xz),.01),.65));p.xz+=side*aB.x*W;
 vec3 ground=mix(meadow(o.xz)*.235,uStraw,step(1e-3,uStraw.r)),
#ifdef ULTRA
 col=ground*mix(.62,1.25,t)*mix(.80,1.20,h2)*mix(vec3(1.),vec3(1.9,1.55,1.05),smoothstep(.80,.96,fract(h1*13.7))*.8);
#else
 col=ground*mix(.50,1.62,t)*mix(.78,1.22,r2)*mix(vec3(1.),vec3(1.22,1.06,.62),smoothstep(.72,1.,r3)*t);
#endif

 if(aB.w>.5){float on=step(r3,uFlowers)*step(.56,patchy.r)*step(q,1.5);vec2 e=vec2(aB.x,aB.y*2.-1.)*${ULTRA ? '.013*(1.+d*.05)' : '.030*(1.+d*.035)'}*s*on;p=o+vec3(cos(a)*R,${ULTRA ? '(.07+.08*h1)' : '(.34+.24*h1)*tall'}*s,sin(a)*R);vec3 x=normalize(vec3(V.z,0.,-V.x));p+=x*e.x+vec3(-V.x,length(V.xz),-V.z)/max(length(V),.1)*e.y;col=r2<.45?vec3(.80,.78,.70):r2<.75?vec3(.86,.60,.06):vec3(.42,.26,.66);t=1.;}
 vec3 n=normalize(vec3(dir.x*.22,1.,dir.y*.22)),v=normalize(-V);float sh=shadowS(o+vec3(0.,.2,0.),vec3(0.,1.,0.))*shadowC(p),wet=1.-.3*uWet;col*=wet;
 vec3 l=lit0(col,n,p,.10+.3*uWet*t,.02,mix(.55,1.,t),sh);l+=col*vec3(1.1,1.15,.35)*uSunCol*sh*t*(.12+.55*pow(sat(dot(v,uSun)),3.));l=mix(l,vec3(.62,.68,.76)*(uAmb*.8+uSunCol*.25*sh),uSnow*t*.55);
 vC=enc(haze(l,p));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
export class Lawn {
  // look: ground colours and the like, the same uniforms as the land's material has
  constructor(look, flowers = 0, straw = [0, 0, 0]) { this.look = look; this.flowers = flowers; this.straw = straw; this.tiles = new Map(); this.key = ''; this.r = rng(9); }
  // quarter: 0 is seen from farthest away, 3 only close by
  add(x, y, z, quarter) { const k = Math.floor(x / TILE) + ',' + Math.floor(z / TILE); let t = this.tiles.get(k); if (!t) this.tiles.set(k, t = { p: [[], [], [], []], y: 0, n: 0 }); t.n++; t.y += y; t.p[quarter].push(x, y, z, quarter + .001 + .998 * this.r()); }
  build(group, order) {
    this.list = [...this.tiles.entries()].map(([k, t], id) => { const [i, j] = k.split(',').map(Number); return { id, x: (i + .5) * TILE, y: t.y / t.n, z: (j + .5) * TILE, p: t.p.map(a => new Float32Array(a)) }; }); this.tiles = null; if (!this.list.length) return;
    let most = 0; for (const a of this.list) { let n = 0; for (const b of this.list) { const d = Math.hypot(a.x - b.x, a.z - b.z) - TILE * 1.5; for (let q = 0; q < 4; q++) if (d < REACH[q]) n += b.p[q].length; } most = Math.max(most, n); }
    const g = this.g = new THREE.InstancedBufferGeometry(), v = [], ix = []; for (let b = 0; b < (SMALL ? 12 : ULTRA ? 18 : 9); b++) { const k = v.length / 4; v.push(-1, 0, b, 0, 1, 0, b, 0, -1, .55, b, 0, 1, .55, b, 0, 0, 1, b, 0); ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); }
    if (this.flowers) { const k = v.length / 4; for (const [x, y] of [[-1, .5], [0, 0], [1, .5], [0, 1]]) v.push(x, y, 3, 1); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(v.length / 4 * 3), 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(v, 4)); g.setIndex(ix); this.a = new THREE.InstancedBufferAttribute(new Float32Array(most), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', this.a); g.instanceCount = 0;
    const o = new THREE.Mesh(g, mat({ vs: '#define IN_VS\n' + COMMON + VS, fs: 'varying vec3 vC;void main(){gl_FragColor=vec4(vC,0.);}', uniforms: { ...this.look, uReach: { value: new THREE.Vector4(...REACH) }, uStraw: { value: new THREE.Vector3(...this.straw) }, uFlowers: { value: this.flowers } }, side: THREE.DoubleSide })); o.frustumCulled = false; o.renderOrder = order; o.userData.noShadow = true; o.userData.solid = 'grass'; group.add(o);
  }
  update(at, cam, moved) {
    if (!this.g || (!moved && this.key)) return; const take = []; let key = '-'; if (cam) box.setFromProjectionMatrix(M.copy(cam.matrixWorld).invert().premultiply(cam.projectionMatrix));
    for (const t of this.list) { const d = Math.hypot(t.x - at.x, t.z - at.z) - TILE * .75; if (d > REACH[0]) continue; if (cam) { ball.center.set(t.x, t.y, t.z); if (!box.intersectsSphere(ball)) continue; } let n = 1; while (n < 4 && d < REACH[n]) n++; take.push([t, n, d]); key += t.id + 'abcd'[n - 1]; }
    if (key === this.key) return; this.key = key; take.sort((a, b) => a[2] - b[2]); const { a } = this; let n = 0;
    for (const [t, m] of take) for (let q = 0; q < m; q++) { if (n + t.p[q].length > a.array.length) break; a.array.set(t.p[q], n); n += t.p[q].length; }
    this.g.instanceCount = n / 4; a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true;
  }
}
