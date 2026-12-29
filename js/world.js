// Turns path samples and a theme into the visible world. Each builder is in world/.
import { decorate } from './decor.js';
import { THREE, U } from './gfx.js';
import { aimSun } from './post.js';
import { ULTRA } from './quality.js';
import { air } from './world/air.js';
import { look } from './world/grove.js';
import { footShade } from './world/foot.js';
import { lampSpots, lamps } from './world/lamps.js';
import { jungle } from './world/jungle.js';
import { trip } from './world/trips.js';
import { WORLDS, wonder } from './world/wonders.js';
import { landMeshes } from './world/land.js';
import { roadSolids } from './solids.js';
import { SURF } from './track.js';
import { Placement } from './world/placement.js';
import { planting } from './world/planting.js';
import { props } from './world/props.js';
import { roadMeshes } from './world/road.js';
import { Scatter } from './world/scatter.js';
import { structures } from './world/structures.js';
import { mirrorWorld, setPuddles } from './world/water.js';

// The lit gate the camera is driving towards, which a wet road mirrors (courseMat in look.js)
const _f = new THREE.Vector3();
function nextGate(gates, at, cam) {
  let best = null, bd = 140; if (cam && U.uWet.value > .1) { cam.getWorldDirection(_f); for (const q of gates) { const dx = q.p[0] - at.x, dz = q.p[2] - at.z, d = Math.hypot(dx, dz); if (d < bd && dx * _f.x + dz * _f.z > -4) { bd = d; best = q; } } }
  if (best) { U.uGate.value.set(...best.p, best.w); U.uGateF.value.set(best.f[0], best.f[2], best.h, best.white ? 1 : 0); } else U.uGate.value.w = 0;
}
// kit: what trackside() in world/kit.js has loaded for the new look, or nothing
export function buildWorld(path, road, def, th, land, kit) {
  const group = new THREE.Group(); group.matrixAutoUpdate = false;
  const place = new Placement(path, land); // fixed things claim their spot first, plants last: whoever comes later makes room
  roadSolids(place.solids, path, road, SURF.wood);
  if (land.surf && !th.wild) for (const q of lampSpots(path, land)) place.take('floodlight', q.x, q.z, .45, q.y - 1, Math.max(q.o.y + 11, q.y + 9));
  roadMeshes(path, road, th, group, land.surf); landMeshes(land, th, group, land.surf, path); const halo = land.surf && !th.wild && lamps(path, land, th, group, place.solids); const sky = land.surf && air(group); const gates = structures(path, road, land, th, group, place);
  const wild = th.wild && land.surf && kit ? (WORLDS[th.scenery] ? wonder : th.scenery ? trip : jungle)(path, land, th, def, group, place, kit, land.surf) : null, pr = th.wild ? { tick() {} } : props(path, land, th, def, group, place, kit), deco = decorate(path, land, th, def, group, Scatter, place, kit), scat = [...planting(path, land, th, def, group, place, kit, deco.firs, wild?.extra), ...deco.scat, ...(wild?.scat || [])]; if (pr.crowd) scat.push(pr.crowd); if (pr.things) scat.push(pr.things);
  if (land.surf) footShade(place, land); setPuddles(land.surf && (ULTRA && U.uWet.value < .1 ? 0 : def.puddles)); /* the camera-like sunny day is dry */ const mirror = land.surf && mirrorWorld(path, group);
  group.traverse(o => { o.matrixAutoUpdate = o.parent && o.parent.children.includes(o) && o.userData.y !== undefined; if (!o.matrixAutoUpdate) o.updateMatrix(); });
  // all: show every tree in full, for the shadow pass. update: `at` is where the camera is, `cam` the camera itself, to skip what it can't see
  // mirror: takes the picture that standing water on the road shows; call before the picture itself
  return { group, place, mirror, all: (p, R) => { for (const s of scat) s.all?.(p, R); }, update: (at, t, cam) => { const moved = look(at, cam); for (const s of scat) s.update(at, cam, moved); pr.tick(t); deco.tick(t); if (sky) sky(at, t); if (wild) wild.tick(at, t); if (halo) halo(); if (land.surf) { nextGate(gates, at, cam); aimSun(cam); } } };
}
export { trackside } from './world/kit.js';
export { buildLand } from './world/land.js';
