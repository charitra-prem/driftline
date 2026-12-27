// Floodlights along the road. They stand there in every weather and shine when U.uFlood is up. Their light is a picture of the course from above, read by lampAt() in gfx.js.
import { lampRows } from '../decor.js';
import { reach, section } from '../track.js';

// Lit air around the lamps: one draw of soft discs that always face the camera. Thicker in rain, mist and snow, gone right in front of the camera, where it would cover the road.
function halos(at, group) {
  const p = [], q = [], ix = []; at.forEach(([x, y, z, s], i) => { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y, z); q.push(a, b, s); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }); if (!ix.length) return;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix);
  const m = mat({ transparent: true, add: true, vs: `attribute vec3 aQ;varying vec2 vQ;varying float vK;uniform float uFlood,uRain,uSnow;uniform vec2 uMist;void main(){vQ=aQ.xy;vec4 v=viewMatrix*vec4(position,1.);float d=-v.z,air=.30+.55*uRain+min(.5,uMist.x*90.)+.2*uSnow;
    vK=uFlood*air*smoothstep(9.,24.,d)*smoothstep(420.,160.,d);v.xy+=aQ.xy*aQ.z*(2.4+3.2*air);v.z+=.8;gl_Position=vK>.01?projectionMatrix*v:vec4(2.,2.,2.,1.);}`,
    fs: 'varying vec2 vQ;varying float vK;void main(){float r=length(vQ);if(r>1.)discard;float a=(1.-r)*(1.-r);gl_FragColor=vec4(uLampCol/max(uLampCol.x,uLampCol.y),(a*.34+a*a*a*a*.8)*vK);}' });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 64; o.userData.noShadow = true; group.add(o); return () => { o.visible = U.uFlood.value > 0; };
}
import { Geo, THREE, U, lin, mat, solidVS } from '../gfx.js';

const GAP = 22; // samples of 2 m between two masts
// Feet of the masts: x, z, y is the ground there, o the piece of road they light, sd the side they stand on
export function lampSpots(path, land) {
  const { S, N } = path, out = []; let side = 1;
  for (let i = 4; i < N - 4; i += GAP) {
    const o = S[i]; if (o.loop || o.gap) continue; side = -side; let done = false;
    for (const sd of [side, -side]) { if (done || o.lip?.[sd]) continue;
      for (const d of [9, 11, 7.5, 13]) { const x = o.x + o.r[0] * sd * (o.w / 2 + d), z = o.z + o.r[2] * sd * (o.w / 2 + d); if (land.nearRoad(x, z) < 6.5) continue; const y = land.h(x, z); if (o.y - y > 16 || y > o.y + 7) continue; out.push({ x, y, z, o, sd, d: o.w / 2 + d }); done = true; break; } }
  }
  return out;
}
export function lamps(path, land, th, group, solids) {
  if (th.decor) { bake(lampRows(path, th).rows.map(i => ({ o: path.S[i] })), land); return; } // the arches with bulbs light the road there
  const g = solids.from(new Geo(), 'floodlight'), steel = lin('#7f868e'), dark = lin('#23272e'), glow = [1, .95, .86], spots = lampSpots(path, land), air = [];
  for (const { x, y, z, o, sd } of spots) {
    const top = Math.max(o.y + 11, y + 9), R = [-o.r[0] * sd, 0, -o.r[2] * sd], l = Math.hypot(R[0], R[2]) || 1; R[0] /= l; R[2] /= l; const F = [-R[2], 0, R[0]], at = (a, h) => [x + R[0] * a, h, z + R[2] * a];
    g.tube([at(0, y - 1), at(0, y + 1.2), at(0, top)], [.19, .16, .09], steel, [.5, .25, 0], 7); g.box([x, y + .2, z], .42, .5, .42, lin('#8d8f90'), [.15, .03, 0], R, F); g.tube([at(-.1, top - .1), at(1.5, top + .25)], .06, steel, [.5, .25, 0], 5);
    air.push([...at(1.9, top), 1]); const up = [R[0] * -.34, .94, R[2] * -.34], ax = [R[0] * .94, .34, R[2] * .94]; // the head looks down at the road
    g.box(at(1.9, top + .2), .42, .09, 1.05, dark, [.4, .05, 0], ax, F, 1, up); for (const q of [-.7, 0, .7]) g.box(at(1.9, top + .2).map((v, k) => v - up[k] * .1 + F[k] * q), .30, .03, .27, glow, [.6, .05, 1], ax, F, 1, up);
  }
  // along a tall wall small lamps sit on its rail and light the wall
  const wall = []; for (let i = 5; i < path.N - 4; i += 10) for (const sd of [-1, 1]) {
    const s = path.S[i], l = s.lip?.[sd]; if (!l || l.len < 2 || s.loop || s.gap) continue; const [a, b] = section(s, sd * reach(s, sd)), P = k => [0, 1, 2].map(c => [s.x, s.y, s.z][c] + s.r[c] * (a + sd * 2.1) + s.u[c] * (b + k)), F = s.f || [-s.r[2], 0, s.r[0]], ax = s.r;
    g.tube([P(-.4).map((v, c) => v - s.r[c] * sd * 1.8), P(1)], .05, steel, [.5, .25, 0], 4); g.box(P(1.1), .28, .16, .6, dark, [.4, .05, 0], ax, F); g.box(P(.92), .2, .03, .5, glow, [.6, .05, 1], ax, F); air.push([...P(.9), .55]); wall.push({ o: { x: s.x + s.r[0] * a * .6, y: s.y, z: s.z + s.r[2] * a * .6 } });
  }
  if (!g.count) return; const m = mat({ vs: solidVS, vertexColors: true, fs: 'varying vec3 vW,vN,vC,vM,vL;void main(){vec3 n=normalize(vN);float on=vM.z*uFlood;vec3 c=lit(vC*mix(1.,.55,vM.z),n,vW,vM.x,vM.y,1.,shadowS(vW,n))+vC*on*4.;gl_FragColor=vec4(enc(haze(c,vW)),on);}' }), me = new THREE.Mesh(g.build(), m); me.renderOrder = 9; me.frustumCulled = false; group.add(me); bake([...spots, ...wall], land); return halos(air, group);
}
// brightness (as its root) and height, for the upper and the lower road where two cross
function bake(spots, land) {
  const W = 512, half = land.half + 70, x0 = land.cx - half, z0 = land.cz - half, step = half * 2 / W, RNG = 46, H = 100, px = new Uint8Array(W * W * 4), hi = new Float32Array(W * W).fill(-1e9), lo = new Float32Array(W * W).fill(1e9);
  const each = f => { for (const p of spots) { const { o } = p, i0 = Math.max(0, Math.floor((o.x - RNG - x0) / step)), i1 = Math.min(W - 1, Math.ceil((o.x + RNG - x0) / step)), j0 = Math.max(0, Math.floor((o.z - RNG - z0) / step)), j1 = Math.min(W - 1, Math.ceil((o.z + RNG - z0) / step)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d2 = ((x0 + (i + .5) * step) - o.x) ** 2 + ((z0 + (j + .5) * step) - o.z) ** 2; if (d2 < RNG * RNG) f(j * W + i, Math.exp(-d2 / 300) * Math.min(1, (RNG - Math.sqrt(d2)) / 10), o.y); } } };
  each((k, a, y) => { hi[k] = Math.max(hi[k], y); lo[k] = Math.min(lo[k], y); });
  const sum = new Float32Array(W * W * 4); each((k, a, y) => { const two = hi[k] - lo[k] > 8, up = !two || hi[k] - y <= y - lo[k], dn = !two || !up; if (up) { sum[k * 4] += a; sum[k * 4 + 1] += a * y; } if (dn) { sum[k * 4 + 2] += a; sum[k * 4 + 3] += a * y; } });
  for (let k = 0; k < W * W * 4; k += 2) if (sum[k] > 0) { px[k] = Math.min(255, Math.sqrt(Math.min(1, sum[k])) * 255); px[k + 1] = Math.max(0, Math.min(255, sum[k + 1] / sum[k] / H * 255)); }
  U.uLampT.value?.dispose(); const t = new THREE.DataTexture(px, W, W); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; U.uLampT.value = t; U.uLampB.value.set(x0, z0, 1 / (half * 2), H);
}
