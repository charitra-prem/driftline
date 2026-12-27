// Shade where things meet the ground: one picture of the course from above, made once from the list of everything that stands there (placement.js) and read by the land's material.
import { THREE } from '../gfx.js';

export const FOOT = { uFoot: { value: null }, uFootB: { value: new THREE.Vector3(0, 0, 1) } }; // left edge, top edge, 1 / size in metres
export function footShade(place, land, W = 2048) {
  const half = land.half + 70, x0 = land.cx - half, z0 = land.cz - half, step = half * 2 / W, px = new Uint8Array(W * W).fill(255);
  for (const t of place.items) {
    const h = land.h(t.x, t.z), tall = t.y1 - h; if (t.y0 > h + .6 || tall < .4) continue; // hangs in the air or is buried
    const tree = /tree/.test(t.name), r = tree ? .3 : t.r, R = tree ? 1.8 : Math.max(1, Math.min(3.4, tall * .28)), crown = tree ? t.r * 1.2 : 0, out = Math.max(R, crown), far = Math.hypot(t.a, t.b) + r + out; // a tree's own radius is its crown: dark at the trunk, a breath of shade below the leaves
    const i0 = Math.max(0, Math.floor((t.x - far - x0) / step)), i1 = Math.min(W - 1, Math.ceil((t.x + far - x0) / step)), j0 = Math.max(0, Math.floor((t.z - far - z0) / step)), j1 = Math.min(W - 1, Math.ceil((t.z + far - z0) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = x0 + (i + .5) * step - t.x, dz = z0 + (j + .5) * step - t.z, u = Math.max(0, Math.abs(dx * t.ux + dz * t.uz) - t.a), v = Math.max(0, Math.abs(-dx * t.uz + dz * t.ux) - t.b), d = Math.max(0, Math.hypot(u, v) - r);
      const a = Math.max(0, 1 - d / R), b = crown ? Math.max(0, 1 - d / crown) : 0, k = j * W + i; px[k] = Math.min(px[k], 255 * (1 - .58 * a * a) * (1 - .20 * b * (2 - b))); // the darkest wins, so a wood does not turn black
    }
  }
  FOOT.uFoot.value?.dispose(); const t = new THREE.DataTexture(px, W, W, THREE.RedFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; FOOT.uFoot.value = t; FOOT.uFootB.value.set(x0, z0, 1 / (half * 2));
}
