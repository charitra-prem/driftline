// Builds a track and everything in it. The other parts import `path`, `car`, `world` and so on from here and always see the track that is loaded now.
import { Autopilot } from '../autopilot.js';
import { Fx } from '../fx.js';
import { ShadowMap, THREE, U, applyTheme, makeDetail, makeSky, skyMesh } from '../gfx.js';
import { getMap } from '../mymaps.js';
import { Car } from '../physics.js';
import { THEMES } from '../themes.js';
import { Collider, buildPath, buildRoad } from '../track.js';
import { loadTrack } from '../tracks/index.js';
import { buildLand, buildWorld } from '../world.js';
import { carV, makeCarViews } from './carview.js';
import { cfg, clamp, g, r, save, store } from './core.js';
import { startPace, stopPace } from './ghosts.js';

let scene, world, path, road, land, def, col, car, fx, shS, shC, pilot, skyT;
const wait = () => new Promise(f => setTimeout(f, 0));
export async function load(id, note = () => {}) {
  g.state = 'load'; g.loadId = id; g.loadP = 0; def = getMap(id) || await loadTrack(id); cfg.track = id; save(); const th = THEMES[def.theme];
  if (world) { world.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); }); skyT.env.dispose(); skyT.sky.dispose(); }
  applyTheme(th); if (!U.uDetail.value) makeDetail(r); note(.12); await wait(); skyT = await makeSky(r, th, wait); note(.3);
  path = buildPath(def); road = buildRoad(path); col = new Collider(path, road); note(.4); await wait(); land = buildLand(path, def, th); note(.55); await wait(); world = buildWorld(path, road, def, th, land); note(.8); await wait();
  scene = new THREE.Scene(); scene.add(world.group); shS ??= new ShadowMap(4096, U.uShS, U.uMS); shC ??= new ShadowMap(1024, U.uShC, U.uMC); const hide = []; world.group.traverse(o => { if (o.userData.noShadow && o.visible) { hide.push(o); o.visible = false; } }); shS.fit(new THREE.Vector3(land.cx, 12, land.cz), land.half * 1.1, 900); shS.render(r, scene); hide.forEach(o => { o.visible = true; }); note(.88); await wait();
  scene.add(skyMesh()); makeCarViews(); fx = new Fx(scene); fx.flames.forEach(f => carV.root.add(f)); car = new Car(col, (x, z) => land.h(x, z)); pilot = new Autopilot(path, .92);
  g.def = def; g.car = car; g.fx = fx; g.cpFrac = path.cps.map(i => frac(i * path.DS)); g.rec = store.get('best2.' + def.id, null); g.best = g.rec?.t ?? null; g.pace = null; g.target = targetMedal(); stopPace(); if (cfg.ghost) startPace(); note(1);
}
export const frac = s => clamp((s - path.startI * path.DS) / ((path.finishI - path.startI) * path.DS), 0, 1);
export const medalOf = t => { const i = def.medals.findIndex(m => t <= m); return i < 0 ? 4 : i; };
export const targetMedal = () => { if (!g.best) return 3; const m = medalOf(g.best); return m === 0 ? 4 : m - 1; };
export { scene, world, path, land, def, col, car, fx, shC, pilot };
