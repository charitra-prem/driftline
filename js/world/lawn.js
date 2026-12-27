// Thick grass beside the road in one draw. The tufts lie in small squares; only the squares the camera can see are sent to be drawn, and farther ones with fewer tufts.
import { THREE, mat, solidFS } from '../gfx.js';

const TILE = 16, box = new THREE.Frustum(), M = new THREE.Matrix4(), ball = new THREE.Sphere(undefined, TILE * .9);
const VS = /* glsl */`attribute vec3 aMat;attribute vec4 iP,iC;uniform float uTime,uWind,uFar;varying vec3 vW,vN,vC,vM,vL;
void main(){float d=distance(iP.xyz,cameraPosition),more=step(1.5,iC.w),s=(iC.w-1.5*more)*(1.-smoothstep(uFar-14.,uFar,d))*(1.-more*smoothstep(uFar*.42,uFar*.55,d));float a=iP.w,c=cos(a),e=sin(a);
 vec3 p=position*s;p.xz=vec2(p.x*c+p.z*e,p.z*c-p.x*e);float h=max(position.y,0.);p.xz+=vec2(1.,.4)*uWind*h*h*s*(.22*sin(uTime*1.7+iP.x*.22+iP.z*.13)+.10*sin(uTime*4.3+iP.x*1.3));
 vW=iP.xyz+p;vN=normal;vC=color*iC.rgb;vM=aMat;vL=position;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`;
export class Lawn {
  constructor(geo, far) { this.geo = geo; this.far = far; this.tiles = new Map(); this.key = ''; }
  // size below 1.5. Every second tuft of a square is one of those that are left out farther off; the shader shrinks them before they go
  add(x, y, z, turn, size, c) { const k = Math.floor(x / TILE) + ',' + Math.floor(z / TILE); let t = this.tiles.get(k); if (!t) this.tiles.set(k, t = { p: [[], []], c: [[], []], y: 0, n: 0 }); const m = t.n++ & 1; t.y += y; t.p[m].push(x, y, z, turn); t.c[m].push(...c, size + 1.5 * m); }
  build(group, order) {
    this.list = [...this.tiles.entries()].map(([k, t], id) => { const [i, j] = k.split(',').map(Number); return { id, x: (i + .5) * TILE, y: t.y / t.n, z: (j + .5) * TILE, p: t.p.map(a => new Float32Array(a)), c: t.c.map(a => new Float32Array(a)) }; }); this.tiles = null; if (!this.list.length) return;
    let most = 0; for (const a of this.list) { let n = 0; for (const b of this.list) if (Math.hypot(a.x - b.x, a.z - b.z) < this.far + TILE * 1.5) n += b.p[0].length + b.p[1].length; most = Math.max(most, n); }
    const g = this.g = new THREE.InstancedBufferGeometry(); for (const k in this.geo.attributes) g.setAttribute(k, this.geo.attributes[k]); g.setIndex(this.geo.index); for (const k of ['iP', 'iC']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(most), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
    const o = new THREE.Mesh(g, mat({ vs: VS, fs: solidFS, vertexColors: true, uniforms: { uFar: { value: this.far } }, side: THREE.DoubleSide })); o.frustumCulled = false; o.renderOrder = order; o.userData.noShadow = true; o.userData.solid = 'grass'; group.add(o);
  }
  update(at, cam, moved) {
    if (!this.g || (!moved && this.key)) return; const { far } = this, take = []; let key = '-'; if (cam) box.setFromProjectionMatrix(M.copy(cam.matrixWorld).invert().premultiply(cam.projectionMatrix));
    for (const t of this.list) { const d = Math.hypot(t.x - at.x, t.z - at.z); if (d > far + TILE * .7) continue; if (cam) { ball.center.set(t.x, t.y, t.z); ball.radius = TILE; if (!box.intersectsSphere(ball)) continue; } const all = d < far * .55 + TILE * .7; take.push([t, all, d]); key += t.id + (all ? 'a' : 'b'); }
    if (key === this.key) return; this.key = key; take.sort((a, b) => a[2] - b[2]); const { iP, iC } = this.g.attributes; let n = 0;
    for (const [t, all] of take) for (let m = 0; m < (all ? 2 : 1); m++) { if (n + t.p[m].length > iP.array.length) break; iP.array.set(t.p[m], n); iC.array.set(t.c[m], n); n += t.p[m].length; }
    this.g.instanceCount = n / 4; for (const a of [iP, iC]) { a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; }
  }
}
