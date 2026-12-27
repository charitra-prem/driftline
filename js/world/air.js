// Rain and snow in the air: one set of see-through strips that wraps around the camera. They are few and thin, because see-through layers cost a headset the most.
import { THREE, mat, rng } from '../gfx.js';
import { FLAKES, RAIN } from '../weather.js';

const N = 1000, vel = new THREE.Vector3(), was = new THREE.Vector3(); let last = null;
export function air(group) {
  const r = rng(4), p = new Float32Array(N * 3), g = new THREE.InstancedBufferGeometry(); for (let i = 0; i < p.length; i++) p[i] = r(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 3)); g.instanceCount = N;
  const m = mat({ transparent: true, uniforms: { uVel: { value: vel }, uFall: RAIN, uFl: FLAKES }, side: THREE.DoubleSide, vs: /* glsl */`attribute vec3 aP;uniform vec3 uVel,uCar;uniform float uTime,uFl,uWind;uniform vec4 uCarF;varying vec2 vQ;varying float vA,vB;
    void main(){vec3 B=mix(vec3(46.,24.,46.),vec3(40.,20.,40.),uFl),v=uFl>.5?vec3(1.2*uWind+.7*sin(uTime*.6+aP.y*20.),-1.9-aP.x,.8*sin(uTime*.5+aP.x*30.)):vec3(1.6*uWind,-10.5-2.*aP.x,.7*uWind);vec3 f=-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]),c=cameraPosition+f*17.;
     vec3 base=aP*B+(uFl>.5?vec3(1.4*uTime,-(1.9+aP.x)*uTime,0.):v*uTime);vec3 w=mod(base-c+.5*B,B)-.5*B+c;vec3 rel=(v-uVel)*(uFl>.5?.007:.020);float L=length(rel);if(uFl>.5&&L<.05)rel=vec3(0.,.05,0.);
     vec3 e=normalize(w-cameraPosition);float d=distance(w,cameraPosition);vec3 s=normalize(cross(rel,e)+1e-5);float wd=(uFl>.5?.030+.030*aP.z:.008)+d*.00045;vec3 q=w-rel*position.y+s*position.x*wd;if(uFl>.5)q=w-(rel+normalize(rel)*wd)*(position.y-.5)+s*position.x*wd;
     vQ=vec2(position.x,position.y);vA=smoothstep(1.2,4.,d)*smoothstep(26.,14.,d);vB=aP.z;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
  fs: 'uniform float uFall,uFl;varying vec2 vQ;varying float vA,vB;void main(){float a=uFl>.5?smoothstep(1.,.35,length(vec2(vQ.x,vQ.y*2.-1.))):(1.-abs(vQ.x))*smoothstep(0.,.25,vQ.y)*smoothstep(1.,.6,vQ.y);vec3 c=uFl>.5?uAmb*.75+uSunCol*.25+vec3(.10):uAmb*.55+uHaze*.45;gl_FragColor=vec4(enc(c+uLampCol*uFlood*.12),a*vA*(uFl>.5?.85:.7*uFall));}' });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 66; o.userData.noShadow = true; o.visible = false; group.add(o); last = null;
  return (cam, t) => { o.visible = RAIN.value > 0 || FLAKES.value > 0; const dt = last == null ? 0 : t - last; if (dt > 0 && dt < .2 && was.distanceTo(cam) < 12) { const k = 1 - Math.exp(-14 * dt); vel.set(vel.x + ((cam.x - was.x) / dt - vel.x) * k, vel.y + ((cam.y - was.y) / dt - vel.y) * k, vel.z + ((cam.z - was.z) / dt - vel.z) * k); } else if (dt !== 0) vel.set(0, 0, 0); was.set(cam.x, cam.y, cam.z); last = t; };
}
