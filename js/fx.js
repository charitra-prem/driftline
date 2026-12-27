// Smoke, dust, snow, sparks, confetti, tyre marks, exhaust flames, contact shadow
import { THREE, U, COMMON, mat } from './gfx.js';
import { waterUnder } from './world/water.js';
const MAXP = 520, MAXS = 900;
export class Fx {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.a = new Float32Array(MAXP * 4); this.b = new Float32Array(MAXP * 4); this.c = new Float32Array(MAXP * 4); for (const [n, k] of [['iA', this.a], ['iB', this.b], ['iC', this.c]]) { const at = new THREE.InstancedBufferAttribute(k, 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, at); }
    const m = new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertexShader: /* glsl */`attribute vec4 iA,iB,iC;varying vec2 vQ;varying vec4 vC;varying float vT,vS;varying vec3 vW; // iA pos,size  iB rgb,alpha  iC vel dir xyz * stretch, type+rot
        void main(){vQ=position.xy;vC=iB;vT=floor(iC.w);float r=fract(iC.w)*6.2832;vS=r;vec4 v=viewMatrix*vec4(iA.xyz,1.);vec2 q=position.xy;if(vT==1.){vec3 d=mat3(viewMatrix)*iC.xyz;vec2 dir=normalize(d.xy+1e-5);v.xyz+=d*position.y*.5;v.xy+=vec2(-dir.y,dir.x)*q.x*iA.w;}else{if(vT==2.)q.y*=cos(uTime*9.+r*7.);float c=cos(r),s=sin(r);v.xy+=mat2(c,s,-s,c)*q*iA.w;}vC.a*=clamp((-v.z-1.5)*.22,0.,1.);vW=iA.xyz;gl_Position=projectionMatrix*v;}`.replace('attribute vec4 iA', 'uniform float uTime;attribute vec4 iA'),
      fragmentShader: COMMON + /* glsl */`varying vec2 vQ;varying vec4 vC;varying float vT,vS;varying vec3 vW;
        void main(){if(vT==1.){float a=(1.-vQ.x*vQ.x)*(1.-abs(vQ.y));gl_FragColor=vec4(enc(vC.rgb*2.)*a*vC.a,0.);return;}
         if(vT==2.){gl_FragColor=vec4(enc(vC.rgb*(uSunCol*.35+uAmb))*vC.a,vC.a);return;}
         float r=length(vQ);float n=sin(vQ.x*4.+vS*3.)*sin(vQ.y*4.7+vS*5.)*.16+sin(vQ.x*9.+vS)*sin(vQ.y*8.)*.07;float a=1.-smoothstep(.15,1.,r+n);a*=vC.a;if(a<.004)discard;
         float l=.62+.38*sat(vQ.y*.6+.4-n);vec3 c=vC.rgb*(uSunCol*.3*l+uAmb*.75);gl_FragColor=vec4(enc(haze(c,vW))*a,a);}` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 80; this.g = g; g.instanceCount = 0; scene.add(this.mesh); this.P = [];
    // tyre marks
    const sg = new THREE.BufferGeometry(); this.sp = new Float32Array(MAXS * 12); this.sc = new Float32Array(MAXS * 16); sg.setAttribute('position', new THREE.BufferAttribute(this.sp, 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('aC', new THREE.BufferAttribute(this.sc, 4).setUsage(THREE.DynamicDrawUsage)); const ix = new Uint16Array(MAXS * 6); for (let i = 0; i < MAXS; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6); sg.setIndex(new THREE.BufferAttribute(ix, 1)); sg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.skid = new THREE.Mesh(sg, mat({ transparent: true, offset: -1, side: THREE.DoubleSide, vs: 'attribute vec4 aC;varying vec4 vC;varying vec3 vW;void main(){vC=aC;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: 'varying vec4 vC;varying vec3 vW;void main(){gl_FragColor=vec4(enc(haze(vC.rgb*(uSunCol*.4*shadowS(vW,vec3(0,1,0))+uAmb),vW)),vC.a);}' })); this.skid.frustumCulled = false; this.skid.renderOrder = 61; scene.add(this.skid); this.si = 0; this.last = [null, null, null, null]; this.sg = sg;
    // exhaust flames
    const fg = new THREE.ConeGeometry(0.06, 1, 14, 6, true); fg.rotateX(Math.PI / 2); fg.translate(0, 0, 0.5);
    this.fm = mat({ transparent: true, add: true, glow: true, side: THREE.DoubleSide, uniforms: { uK: { value: 0 }, uCol: { value: new THREE.Vector3(1, .5, .12) } }, vs: 'uniform float uK,uTime;varying float vT;varying vec3 vN,vV;void main(){vT=position.z;vec3 p=position;float w=1.+.5*sin(vT*3.1)+.12*sin(uTime*90.+vT*14.);p.xy*=w*(.8+.5*uK);p.z*=.25+uK*1.7*(1.+.12*sin(uTime*71.));vec4 v=viewMatrix*modelMatrix*vec4(p,1.);vN=mat3(viewMatrix)*mat3(modelMatrix)*normal;vV=v.xyz;gl_Position=projectionMatrix*v;}', fs: 'uniform vec3 uCol;uniform float uK;varying float vT;varying vec3 vN,vV;void main(){float f=abs(dot(normalize(vN),normalize(vV)));float a=pow(1.-vT,1.4)*f;vec3 c=mix(uCol,vec3(.7,.85,1.),pow(1.-vT,5.)*.8);gl_FragColor=vec4(c*2.,a*sat(uK*1.6));}' });
    this.flames = [-.205, .205].map(x => { const f = new THREE.Mesh(fg, this.fm); f.position.set(x, -.030, 2.20); f.renderOrder = 82; f.frustumCulled = false; return f; });
    // contact shadow
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat({ transparent: true, offset: -3, uniforms: { uK: { value: 1 } }, vs: 'varying vec2 vQ;void main(){vQ=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}', fs: 'varying vec2 vQ;uniform float uK;void main(){vec2 q=abs(vQ);float a=smoothstep(1.,.35,q.x)*smoothstep(1.,.55,q.y);gl_FragColor=vec4(0.,0.,.01,a*.62*uK);}' })); this.blob.renderOrder = 62; this.blob.frustumCulled = false; scene.add(this.blob); this.acc = 0;
  }
  spawn(o) { if (this.P.length >= MAXP) this.P.shift(); this.P.push(o); }
  clear() { this.P.length = 0; this.last.fill(null); this.sc.fill(0); this.sg.attributes.aC.needsUpdate = true; }
  breakMarks() { this.last.fill(null); }
  // colour of what the tyres throw up, per surface
  static DUST = [[[.86, .88, .93], .6, 1.1], [[.80, .55, .33], .8, 1.3], [[.92, .97, 1.05], .8, 1.0], [[.52, .52, .26], .6, .85], [[.55, .8, .95], .3, .8], [[.62, .46, .3], .3, .8], [[.36, .33, .16], .5, 1.1]];
  static MARK = [[.012, .012, .014, .62], [.05, .02, .008, .5], [.75, .85, .95, .55], [.10, .07, .03, .5], [.0, .0, .0, .5], [.08, .04, .02, .55], [.1, .07, .03, .4]];
  drive(car, dt) { // called once per frame
    const R = car.R, v = car.v, sp = car.speed, slip = car.slipPow, sf = car.surf; this.acc += dt;
    const thr = sf === 1 || sf === 6 ? Math.max(slip, Math.min(.45, sp / 120)) : sf === 2 ? Math.max(slip, Math.min(.18, sp / 400)) : slip; const [c, al, sz] = Fx.DUST[sf] || Fx.DUST[0];
    if (car.grounded && thr > .08 && sp > 5) { const n = Math.min(4, (thr * dt * 210) + Math.random()) | 0; for (let k = 0; k < n; k++) { const w = car.wpos[2 + (Math.random() < .5 ? 0 : 1)], j = () => Math.random() - .5; this.spawn({ p: [w[0] + j() * .3, w[1] + .12, w[2] + j() * .3], v: [v[0] * .5 + j() * 2.8 + car.n[0] * 1.5, v[1] * .5 + .8 + Math.random() * 1.6 + car.n[1] * .6, v[2] * .5 + j() * 2.8 + car.n[2] * 1.5], s: .42 * sz, g: (1.9 + 1.3 * Math.random()) * sz, c: c.map(x => x * (.85 + Math.random() * .3)), a: al * Math.min(1, thr * 1.5), t: 0, l: .55 + Math.random() * .6, k: 0, r: Math.random(), drag: 1.8, grav: -.4 }); } }
    // spray behind the wheels on a wet road
    const pool = waterUnder(car), wet = Math.max(U.uWet.value, pool); if (wet > .3 && car.grounded && sp > 14 && [0, 4, 5].includes(sf)) { const k = Math.min(1, sp / 75) * wet; for (let n = Math.min(2, k * dt * 95 + Math.random()) | 0; n > 0; n--) { const w = car.wpos[2 + (Math.random() < .5 ? 0 : 1)], j = () => Math.random() - .5; this.spawn({ p: [w[0] + j() * .3, w[1] + .1, w[2] + j() * .3], v: [v[0] * .62 + j() * 2.2, v[1] * .6 + 1 + Math.random() * 1.8, v[2] * .62 + j() * 2.2], s: .3, g: 3.4, c: [.62, .67, .72], a: .20 * k, t: 0, l: .45 + Math.random() * .35, k: 0, r: Math.random(), drag: 1.5, grav: 1.5 }); } }
    if (car.scrape > .4 && sp > 12) for (let k = 0; k < 2; k++) { const s = Math.random() < .5 ? -1 : 1; this.spark([car.p[0] + R[0] * s * .9 - R[6] * (Math.random() * 3 - 1.5), car.p[1] + R[1] * s * .9 - .15, car.p[2] + R[2] * s * .9 - R[8] * (Math.random() * 3 - 1.5)], v); }
    // marks
    for (let i = 0; i < 4; i++) {
      const on = car.contact[i] && car.wsurf[i] < 6 && (slip > .12 || (sf === 1 || sf === 3) && sp > 10) && (i > 1 || slip > .3); if (!on) { this.last[i] = null; continue; }
      const w = car.wpos[i], l = this.last[i]; if (l && Math.hypot(w[0] - l[0], w[1] - l[1], w[2] - l[2]) < .45) continue; const n = car.n; let d = l ? [w[0] - l[0], w[1] - l[1], w[2] - l[2]] : [v[0], v[1], v[2]]; const dl = Math.hypot(...d) || 1; if (l && dl > 6) { this.last[i] = null; continue; } d = d.map(x => x / dl);
      const wd = .1 + .045 * Math.min(1, slip), s = [d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]], A = [0, 1, 2].map(k => w[k] + n[k] * .02 - s[k] * wd), B = [0, 1, 2].map(k => w[k] + n[k] * .02 + s[k] * wd), M = Fx.MARK[sf] || Fx.MARK[0], a = M[3] * Math.min(1, .25 + slip * 1.1);
      if (l) { const q = this.si++ % MAXS; this.sp.set([...l[3], ...l[4], ...A, ...B], q * 12); const c1 = [M[0], M[1], M[2]]; this.sc.set([...c1, l[5], ...c1, l[5], ...c1, a, ...c1, a], q * 16); for (const [at, st, n2] of [['position', 12, 12], ['aC', 16, 16]]) { const b = this.sg.attributes[at]; b.addUpdateRange(q * st, n2); b.needsUpdate = true; } }
      this.last[i] = [w[0], w[1], w[2], A, B, l ? a : 0];
    }
  }
  spark(p, v) { this.spawn({ p: p.slice(), v: [v[0] * .6 + (Math.random() - .5) * 8, v[1] * .6 + Math.random() * 5, v[2] * .6 + (Math.random() - .5) * 8], s: .018, g: 0, c: [1, .62 + Math.random() * .3, .2], a: 1, t: 0, l: .25 + Math.random() * .35, k: 1, r: 0, drag: .6, grav: 14 }); }
  burst(p, v, n = 14) { for (let i = 0; i < n; i++) this.spark(p, v); }
  confetti(o, w) { const C = [[1, .25, .1], [0, .7, .85], [1, .8, .1], [.95, .95, .95], [.9, .15, .4], [.3, .8, .3]]; for (let i = 0; i < 170; i++) { const s = i & 1 ? 1 : -1, r = Math.random; this.spawn({ p: [o.x + o.r[0] * s * w + o.f[0] * r() * 8, o.y + 1 + r() * 3, o.z + o.r[2] * s * w + o.f[2] * r() * 8], v: [-o.r[0] * s * (3 + r() * 9) + o.f[0] * (12 + r() * 22), 6 + r() * 12, -o.r[2] * s * (3 + r() * 9) + o.f[2] * (12 + r() * 22)], s: .09 + r() * .06, g: 0, c: C[(r() * 6) | 0], a: 1, t: 0, l: 3 + r() * 2, k: 2, r: r(), drag: 1.5, grav: 5 }); } }
  land(p, sf, k) { const [c, al] = Fx.DUST[sf] || Fx.DUST[0]; for (let i = 0; i < 16 * k; i++) { const a = Math.random() * 6.28, s = 3 + Math.random() * 5; this.spawn({ p: [p[0] + Math.cos(a), p[1] - .4, p[2] + Math.sin(a)], v: [Math.cos(a) * s, .8, Math.sin(a) * s], s: .4, g: 2.6, c, a: al * .8, t: 0, l: .7, k: 0, r: Math.random(), drag: 2.4, grav: 0 }); } }
  update(dt, boost, boostK) {
    let n = 0; const P = this.P; for (let i = 0; i < P.length; i++) { const p = P[i]; p.t += dt; if (p.t > p.l) continue; P[n++] = p; } P.length = n;
    for (let i = 0; i < n; i++) { const p = P[i], k = Math.exp(-p.drag * dt), f = p.t / p.l; p.v[1] -= p.grav * dt; for (let q = 0; q < 3; q++) { p.v[q] *= k; p.p[q] += p.v[q] * dt; } p.s += p.g * dt; const j = i * 4, a = p.a * (p.k === 0 ? (1 - f) * Math.min(1, p.t * 12) : f > .7 ? (1 - f) / .3 : 1); this.a.set([p.p[0], p.p[1], p.p[2], p.s], j); this.b.set([p.c[0], p.c[1], p.c[2], a], j); this.c.set([p.v[0] * .03, p.v[1] * .03, p.v[2] * .03, p.k + Math.min(.999, p.r)], j); }
    this.g.instanceCount = n; for (const k of ['iA', 'iB', 'iC']) { const at = this.g.attributes[k]; at.clearUpdateRanges(); at.addUpdateRange(0, Math.max(4, n * 4)); at.needsUpdate = n > 0; }
    this.fm.uniforms.uK.value += ((boost > 0 ? 1 : 0) - this.fm.uniforms.uK.value) * Math.min(1, dt * 12); this.fm.uniforms.uCol.value.set(1, boostK > 1 ? .22 : .55, boostK > 1 ? .08 : .1); this.flames.forEach(f => { f.visible = this.fm.uniforms.uK.value > .02; });
  }
}
