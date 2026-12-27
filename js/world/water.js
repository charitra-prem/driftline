// Standing water on a track's tarmac: where it lies, and the picture it mirrors. A track asks for it with `puddles` (0 to 1, the part of the flat tarmac under water; see TRACKS.md).
// It is a look only: physics.js knows nothing about it, so grip is the same in the water and beside it.
import { THREE, U, rng } from '../gfx.js';
import { LITE, ULTRA } from '../quality.js';

const N = 128, TILE = 150, V3 = THREE.Vector3; // the pattern repeats every TILE metres
let pat = null, share = 0;
// uPuds: share of the tarmac under water, metres of one tile, 1 while there is a mirror picture. uMirP: the plane it was taken in.
export const POOL = { uPud: { value: null }, uPuds: { value: new V3(0, TILE, 0) }, uMir: { value: null }, uMirM: { value: new THREE.Matrix4() }, uMirP: { value: new THREE.Vector4(0, 1, 0, 0) } };

// A tile of soft blobs. Each value is the place of that spot from driest (0) to wettest (1), so that `puddles` is directly the share that is wet.
function pattern() {
  const r = rng(12), H = new Float32Array(N * N), layer = (n, k) => { const g = Float32Array.from({ length: n * n }, r), at = (i, j) => g[(j % n) * n + i % n]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * n, v = y / N * n, i = u | 0, j = v | 0, s = q => q * q * (3 - 2 * q), a = s(u - i), b = s(v - j); H[y * N + x] += k * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b); } };
  layer(5, 1.1); layer(13, 1); layer(29, .35); // stretches with and without water, sheets, ragged edges
  const ix = [...H.keys()].sort((a, b) => H[a] - H[b]); pat = new Uint8Array(N * N); ix.forEach((k, i) => { pat[k] = i / (N * N) * 255; });
  const t = new THREE.DataTexture(pat, N, N, THREE.RedFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; POOL.uPud.value = t;
}
export function setPuddles(k) { if (!pat) pattern(); share = k || 0; POOL.uPuds.value.set(share, TILE, 0); }
// How deep the car stands in it, 0 to 1: for the spray and the sound of the tyres
export function waterUnder(car) {
  if (!share || !car.grounded || (car.surf !== 0 && car.surf !== 4) || car.n[1] < .97) return 0;
  const f = v => { v = v / TILE * N; return ((Math.floor(v) % N) + N) % N; }; return pat[f(car.p[2]) * N + f(car.p[0])] / 255 > 1 - share ? 1 : 0;
}

// The mirror: sky, trees, far hills, stands without their people, and gates seen from below the road, at half size. Taken only when water lies ahead of the car.
const cam2 = new THREE.PerspectiveCamera(), P = new V3(), Q = new V3(), D = new V3(), up = new V3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q4 = new THREE.Vector4(), half = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); let rt = null, at = 0;
export function mirrorWorld(path, group) {
  if (LITE || !share) return null; group.traverse(o => { if (o.isMesh && [8, 9, 12, 13, 21].includes(o.renderOrder) && !(o.isInstancedMesh && o.renderOrder === 9)) o.layers.enable(1); }); cam2.layers.set(1); const { S, DS } = path; at = 0;
  rt ??= new THREE.WebGLRenderTarget(640, 360, { type: ULTRA ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); POOL.uMir.value = rt.texture;
  const dist = (i, c) => (S[i].x - c.x) ** 2 + (S[i].y - c.y) ** 2 + (S[i].z - c.z) ** 2;
  const nearest = c => { let b = at, d = dist(b, c); for (let k = -20; k <= 20; k++) { const i = Math.max(0, Math.min(S.length - 1, at + k)), e = dist(i, c); if (e < d) { d = e; b = i; } } if (d > 900) for (let i = 0; i < S.length; i += 2) { const e = dist(i, c); if (e < d) { d = e; b = i; } } return at = b; };
  const wetAhead = i => { for (let k = 0; k < 90 / DS; k += Math.max(1, 3 / DS | 0)) { const o = S[i + k]; if (!o) return false; if (o.gap || (o.surf !== 0 && o.surf !== 4) || o.u[1] < .955) continue; for (const e of [-.7, 0, .7]) { const x = o.x + o.r[0] * o.w / 2 * e, z = o.z + o.r[2] * o.w / 2 * e, f = v => { v = v / TILE * N; return ((Math.floor(v) % N) + N) % N; }; if (pat[f(z) * N + f(x)] / 255 > .97 - share) return true; } } return false; };
  return (r, scene, cam) => {
    const on = POOL.uPuds.value; on.z = 0; const car = U.uCar.value, i = nearest(car); if (!wetAhead(i)) return;
    // the plane of the road a little ahead of the car, gliding from one sample to the next
    const j = Math.min(S.length - 2, i + Math.round(9 / DS)), a = S[j], b = S[j + 1], o = S[i], f = o.f, t = Math.max(0, Math.min(1, .5 + ((car.x - o.x) * f[0] + (car.y - o.y) * f[1] + (car.z - o.z) * f[2]) / DS)), m = (x, y) => x + (y - x) * t;
    P.set(m(a.x, b.x), m(a.y, b.y), m(a.z, b.z)); up.set(m(a.u[0], b.u[0]), m(a.u[1], b.u[1]), m(a.u[2], b.u[2])).normalize(); if (up.y < .9) return; Q.setFromMatrixPosition(cam.matrixWorld); const h = Q.clone().sub(P).dot(up); if (h < .15) return;
    cam2.position.copy(Q).addScaledVector(up, -2 * h); cam.getWorldDirection(D); D.addScaledVector(up, -2 * D.dot(up)); cam2.up.set(0, 1, 0).applyQuaternion(cam.quaternion); cam2.up.addScaledVector(up, -2 * cam2.up.dot(up)); cam2.lookAt(D.add(cam2.position)); cam2.updateMatrixWorld(); cam2.projectionMatrix.copy(cam.projectionMatrix); cam2.matrixWorldInverse.copy(cam2.matrixWorld).invert();
    POOL.uMirM.value.copy(half).multiply(cam2.projectionMatrix).multiply(cam2.matrixWorldInverse); POOL.uMirP.value.set(up.x, up.y, up.z, -up.dot(P));
    // cut off everything below the road, by tilting the near side of what the camera sees (Lengyel's method)
    plane.setFromNormalAndCoplanarPoint(up, P).applyMatrix4(cam2.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant + .05); const e = cam2.projectionMatrix.elements; q4.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(q4)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
    cam2.projectionMatrixInverse.copy(cam2.projectionMatrix).invert(); r.setRenderTarget(rt); r.clear(); r.render(scene, cam2); on.z = 1;
  };
}
