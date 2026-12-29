// Gets a built track ready to be drawn. The first picture of a new track makes the graphics chip translate every shader and take in every
// texture and shape, which takes seconds on a phone. This does it in small steps behind the menu, or behind the loading screen for a player who is faster.
import { THREE } from '../gfx.js';
import { $, cfg, g, post, r, save, tv } from './core.js';
import { path, scene, world } from './load.js';
import { startRun } from './race.js';

const eye = new THREE.PerspectiveCamera(70, 16 / 9, .25, 7000); let job = null, next = null;
const leaves = () => { const L = []; scene.traverse(o => { if (o.isMesh || o.isPoints || o.isSprite) L.push(o); }); return L; };
function plan() {
  const o = path.S[path.startI], kinds = new Map(); eye.position.set(o.x - o.f[0] * 8, o.y + 3, o.z - o.f[2] * 8); eye.lookAt(o.x + o.f[0] * 20, o.y, o.z + o.f[2] * 20); eye.updateMatrixWorld();
  for (const m of leaves()) for (const t of [m.material].flat()) { const key = `${t.uuid} ${!!m.isInstancedMesh} ${!!m.instanceColor}`; if (!kinds.has(key)) kinds.set(key, m); }
  return { scene, shaders: [...kinds.values()], open: 0, draw: null, done: 0, all: kinds.size * 2 };
}
export const ready = () => job?.scene === scene && job.finished;
export const readiness = () => job?.scene === scene ? job.done / job.all : 0;
// one step per picture, for about ms milliseconds
export function getReady(ms) {
  if (!scene || ready()) return; if (job?.scene !== scene) job = plan(); const J = job, end = performance.now() + ms, was = r.getRenderTarget(); r.setRenderTarget(post.scene);
  while (J.shaders.length && performance.now() < end) { const m = J.shaders.pop(), ok = () => { J.open--; J.done++; }; J.open++; r.compileAsync(m, eye, scene).then(ok, ok); }
  if (!J.shaders.length && !J.open) { // all shaders are there: draw everything near the start once, a few things at a time, into a corner that is cleared again
    if (!J.draw) { world.update(eye.position, g.t, eye); J.draw = leaves().filter(o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; }); J.half = J.all / 2; J.n = J.draw.length || 1; }
    const S = post.scene; S.scissor.set(0, 0, 8, 8); S.scissorTest = true; eye.layers.set(5);
    while (J.draw.length && performance.now() < end) { const some = J.draw.splice(-6); const masks = some.map(o => o.layers.mask); some.forEach(o => o.layers.set(5)); r.setRenderTarget(S); r.render(scene, eye); some.forEach((o, i) => { o.layers.mask = masks[i]; }); J.done = J.half * (2 - J.draw.length / J.n); }
    S.scissorTest = false; // or the race would only be drawn in that corner
    if (!J.draw.length) J.finished = true;
  }
  r.setRenderTarget(was); if (J.finished && next) { const f = next; next = null; f(); }
}
// Calls go as soon as the track can be drawn, with the loading screen until then. from: how much of the bar building the track has filled already
export function whenReady(go, from = 0) {
  if (ready()) { go(); return; } g.state = 'load'; g.loadId = g.def.id; from0 = from; shown = false; next = () => { g.state = 'title'; if ($('intro').hidden || tv.session) go(); }; progress();
}
let from0 = 0, shown = false; const progress = () => { g.loadP = from0 + (1 - from0) * readiness(); };
// once per picture of the loading screen. The first one only shows it
export function wait() { if (!next) return; if (shown) getReady(40); shown = true; if (next) progress(); }
export const race = from => whenReady(() => { if ((cfg.drives || 0) < 4) { cfg.drives = (cfg.drives || 0) + 1; save(); } startRun(true); }, from);
