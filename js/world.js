// Turns path samples and a theme into the visible world. Each builder is in world/.
import { decorate } from './decor.js';
import { THREE } from './gfx.js';
import { air } from './world/air.js';
import { lamps } from './world/lamps.js';
import { landMeshes } from './world/land.js';
import { planting } from './world/planting.js';
import { props } from './world/props.js';
import { roadMeshes } from './world/road.js';
import { Scatter } from './world/scatter.js';
import { structures } from './world/structures.js';

export function buildWorld(path, road, def, th, land) {
  const group = new THREE.Group(); group.matrixAutoUpdate = false;
  roadMeshes(path, road, th, group, land.surf); structures(path, road, land, th, group); landMeshes(land, th, group, land.surf, path); if (land.surf) lamps(path, land, th, group); const sky = land.surf && air(group); const scat = planting(path, land, th, def, group), pr = props(path, land, th, def, group); if (pr.crowd) scat.push(pr.crowd); const deco = decorate(path, land, th, def, group, Scatter); scat.push(...deco.scat);
  group.traverse(o => { o.matrixAutoUpdate = o.parent && o.parent.children.includes(o) && o.userData.y !== undefined; if (!o.matrixAutoUpdate) o.updateMatrix(); });
  return { group, update: (cam, t) => { for (const s of scat) s.update(cam); pr.tick(t); deco.tick(t); sky?.(cam, t); } };
}
export { buildLand } from './world/land.js';
