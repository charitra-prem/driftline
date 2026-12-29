// Loads the scanned trees and rocks a place needs, before its world is built. Returns null for places still in the old look.
import { texture, things, tree, treeNear } from '../assets.js';
import { mat, THREE } from '../gfx.js';
import { barkMat, farMat, leafMat, leafShadow, thingMat, twigMat, twigShadow } from '../look.js';
import { SMALL, ULTRA } from '../quality.js';
import { jungleKit } from './jungle.js';
import { bloomKit, posterKit } from './trips.js';
import { deepKit, eyeKit, opKit } from './wonders.js';

// What grows where: share of all trees, size range, colour range (multiplies the green), how thick the wood is. `under` are bushes between and beside the trees. `grass` is how thick the grass beside the road is, 1 is lush; `flowers` how many tufts bear one where they grow; `straw` a colour for dry stalks in snow.
const WOODS = {
  green: { n: 2500, rock: [.52, .72, .98], grass: 1, flowers: .13, trees: { tall: [.22, .75, 1.05], ash: [.40, .8, 1.35], oak: [.38, .85, 1.45] }, under: { bush: [1100, .55, 1.15] }, tint: [[.56, .80, .58], [.86, .96, .66]] },
  dry: { n: 420, grass: .7, flowers: .12, trees: { quiver: [.55, .7, 1.25], oak: [.45, .55, .95] }, under: { bush: [1300, .5, 1.1] }, tint: [[.95, .86, .60], [1.25, 1.05, .70]] },
  cold: { n: 1500, grass: .12, straw: [.20, .17, .10], trees: { spruce: [.62, .75, 1.45], fir: [.38, .8, 1.2] }, under: {}, tint: [[.42, .66, .62], [.62, .84, .74]] },
  jungle: { n: 1250, close: .75, rock: [.30, .42, .42], grass: .35, flowers: 0, trees: { palm: [.4, .75, 1.25], palmLean: [.32, .8, 1.3], palmTall: [.28, .7, 1.15] }, under: {}, tint: [[.26, .70, .62], [.40, .86, .72]] },
  bloom: { n: 780, close: .72, rock: [.46, .34, .58], grass: .5, flowers: 0, trees: { cap: [.42, .55, 1.5], bell: [.33, .55, 1.4], parasol: [.25, .6, 1.35] }, under: {}, tint: [[.9, .9, .9], [1.1, 1.1, 1.1]] },
  poster: { n: 820, close: .66, bare: 1, grass: 0, trees: { ball: [.26, .7, 1.45], drop: [.26, .7, 1.5], daisy: [.26, .8, 1.6], lolly: [.22, .7, 1.5] }, under: {}, tint: [[.95, .95, .95], [1.05, 1.05, 1.05]] },
  op: { n: 520, close: .62, bare: 1, grass: 0, trees: { orb: [.40, .5, 2.1], spire: [.28, .6, 1.8], wheel: [.32, .8, 1.7] }, under: {}, tint: [[1, 1, 1], [1, 1, 1]] },
  deep: { n: 1250, close: .72, bare: 1, grass: 0, trees: { branch: [.36, .7, 2.6], tubes: [.24, .7, 2.6], brain: [.14, .5, 2.4], kelp: [.26, .8, 1.8] }, under: {}, tint: [[.9, .9, .9], [1.1, 1.1, 1.1]] },
  eyes: { n: 640, close: .68, bare: 1, grass: 0, trees: { stare: [.44, .7, 1.8], clock: [.34, .8, 1.6], door: [.22, .9, 1.5] }, under: {}, tint: [[.95, .95, .95], [1.05, 1.05, 1.05]] },
  city: { n: 0, bare: 1, grass: 0, trees: {}, under: {}, tint: [[1, 1, 1], [1, 1, 1]] },
  prism: { n: 0, bare: 1, grass: 0, trees: {}, under: {}, tint: [[1, 1, 1], [1, 1, 1]] },
  fair: { n: 620, grass: .6, flowers: .3, trees: { ash: [.55, .8, 1.3], oak: [.45, .8, 1.3] }, under: { bush: [500, .5, 1] }, tint: [[.80, .84, .55], [1.1, 1, .66]] },
};
if (ULTRA) Object.assign(WOODS.green, { rock: [.62, .62, .60], n: 5200, hills: 26000, flowers: .05, trees: { tall: [.16, .75, 1.0], ash: [.30, .8, 1.35], oak: [.24, .85, 1.45], spruce: [.18, .8, 1.5], fir: [.12, .9, 1.3] }, tint: [[.62, .70, .56], [.86, .88, .68]] });
const TWIGS = ['ash', 'oak', 'tall'], PLACES = { coast: 'green', redisland: 'dry', whiteshore: 'cold', snowday: 'cold', christmas: 'cold', mela: 'fair', otherworld: 'jungle', bloom: 'bloom', poster: 'poster', prism: 'prism', op: 'op', deep: 'deep', eyes: 'eyes', city: 'city' }, KITS = { poster: posterKit, op: opKit, deep: deepKit, eyes: eyeKit, prism: () => ({}), city: () => ({}) };
const kept = new Map(), T = { TINT: 1 }; let rocks, odds;
// the scanned things of the camera-like picture, with their materials
async function trove() { const t = await things(); for (const k in t) for (const p of t[k].parts) { p.mat = thingMat(p); if (p.leafy) p.shadow = twigShadow(p.pic); } return t; }
async function kind(name) { const t = await tree(name), lf = leafMat(t, T), shadow = leafShadow(t); if (ULTRA && !SMALL && TWIGS.includes(name)) t.real = (await treeNear(name)).map(p => p.leaves ? { geo: p.geo, mat: twigMat(p.pic, T), shadow: twigShadow(p.pic) } : { geo: p.geo, mat: barkMat({ bark: p.pic }, T, true) }); return { ...t, near: [...(t.trunk ? [{ geo: t.trunk, mat: barkMat(t, T) }] : []), { geo: t.leaves, mat: lf, shadow }], farther: [{ geo: t.far, mat: farMat(t, T) }] }; }
async function stones() {
  const [list, pic] = await Promise.all([fetch(new URL('../../assets/rocks/rocks.json', import.meta.url)).then(q => q.json()), texture('rocks/rocks.webp', { aniso: 4 })]);
  const m = mat({ uniforms: { uPic: { value: pic } }, vs: 'attribute vec4 aTint;varying vec3 vW,vN,vC;varying vec2 vU;varying float vF,vY;void main(){vec4 p=instanceMatrix*vec4(position,1.);vW=p.xyz;vN=mat3(instanceMatrix)*normal;vC=aTint.rgb;vF=aTint.a;vY=position.y;vU=uv;gl_Position=projectionMatrix*viewMatrix*p;}', fs: `uniform sampler2D uPic;varying vec3 vW,vN,vC;varying vec2 vU;varying float vF,vY;
    void main(){float h=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(vF>0.?vF<h:h<1.+vF)discard;vec3 c=texture2D(uPic,vU).rgb;c*=c*vC;vec3 n=normalize(vN);gl_FragColor=vec4(enc(haze(lit(c,n,vW,.16,.03,.55+.45*smoothstep(.0,.5,vY),shadowS(vW,n)),vW)),0.);}` });
  return list.map(lods => { const [near, farther] = lods.map(d => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2)); g.setIndex(d.i); return [{ geo: g, mat: m }]; }); near[0].geo.computeBoundingBox(); const b = near[0].geo.boundingBox; return { near, farther, height: b.max.y, wide: Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) }; });
}
export async function trackside(th, place) {
  if (!th.look) return null; const w = WOODS[PLACES[place] || 'green']; if (th.wild) { rocks ??= stones(); return { woods: w, trees: KITS[th.scenery] ? KITS[th.scenery]() : th.scenery ? { ...await jungleKit(), ...bloomKit() } : await jungleKit(), rocks: await rocks }; } const names = [...Object.keys(w.trees), ...Object.keys(w.under)];
  for (const [k, p] of kept) if (!names.includes(k)) { kept.delete(k); p.then(t => { t.cards.dispose(); t.bark?.dispose(); }); } // a headset has little memory: keep only this place's trees
  for (const k of names) if (!kept.has(k)) kept.set(k, kind(k)); rocks ??= stones(); const out = {}; for (const k of names) out[k] = await kept.get(k); if (ULTRA) odds ??= trove(); return { woods: w, trees: out, rocks: await rocks, things: await odds };
}
