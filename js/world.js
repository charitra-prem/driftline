// Turns path samples and a theme into the visible world. Each builder is in world/.
import { decorate } from './decor.js';
import { THREE } from './gfx.js';
import { air } from './world/air.js';
import { look } from './world/grove.js';
import { lampSpots, lamps } from './world/lamps.js';
import { landMeshes } from './world/land.js';
import { Placement } from './world/placement.js';
import { planting } from './world/planting.js';
import { props } from './world/props.js';
import { roadMeshes } from './world/road.js';
import { Scatter } from './world/scatter.js';
import { structures } from './world/structures.js';

// kit: what trackside() in world/kit.js has loaded for the new look, or nothing
export function buildWorld(path, road, def, th, land, kit) {
  const group = new THREE.Group(); group.matrixAutoUpdate = false;
  const place = new Placement(path, land); // fixed things claim their spot first, plants last: whoever comes later makes room
  if (land.surf) for (const q of lampSpots(path, land)) place.take('floodlight', q.x, q.z, .45, q.y - 1, Math.max(q.o.y + 11, q.y + 9));
  roadMeshes(path, road, th, group, land.surf); landMeshes(land, th, group, land.surf, path); if (land.surf) lamps(path, land, th, group); const sky = land.surf && air(group); structures(path, road, land, th, group, place);
  const pr = props(path, land, th, def, group, place), deco = decorate(path, land, th, def, group, Scatter, place, kit), scat = [...planting(path, land, th, def, group, place, kit, deco.firs), ...deco.scat]; if (pr.crowd) scat.push(pr.crowd);
  group.traverse(o => { o.matrixAutoUpdate = o.parent && o.parent.children.includes(o) && o.userData.y !== undefined; if (!o.matrixAutoUpdate) o.updateMatrix(); });
  // all: show every tree in full, for the shadow pass. update: `at` is where the camera is, `cam` the camera itself, to skip what it can't see
  return { group, place, all: () => { for (const s of scat) s.all?.(); }, update: (at, t, cam) => { const moved = look(at, cam); for (const s of scat) s.update(at, cam, moved); pr.tick(t); deco.tick(t); sky?.(at, t); } };
}
export { trackside } from './world/kit.js';
export { buildLand } from './world/land.js';
