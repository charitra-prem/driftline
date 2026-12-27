// Small helpers shared by the builders.
import { THREE, rng } from '../gfx.js';

export const M4 = THREE.Matrix4, V3 = THREE.Vector3;
export const sst = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const mix = (a, b, t) => a + (b - a) * t;
// ---- 2D noise ----
export function noise2(seed) {
  const r = rng(seed), P = new Uint8Array(512), Gx = new Float32Array(256), Gz = new Float32Array(256); for (let i = 0; i < 256; i++) { P[i] = i; const a = r() * 6.283; Gx[i] = Math.cos(a); Gz[i] = Math.sin(a); }
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0, t = P[i]; P[i] = P[j]; P[j] = t; } for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const n = (x, z) => { const X = Math.floor(x), Z = Math.floor(z), fx = x - X, fz = z - Z, a = X & 255, b = Z & 255, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10); const g = (i, j, dx, dz) => { const h = P[P[(a + i) & 255] + ((b + j) & 255)]; return Gx[h] * dx + Gz[h] * dz; }; return mix(mix(g(0, 0, fx, fz), g(1, 0, fx - 1, fz), u), mix(g(0, 1, fx, fz - 1), g(1, 1, fx - 1, fz - 1), u), v) * 1.5; };
  return { n, fbm: (x, z, o = 5) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * n(x, z); x = x * 2.03 + 11.3; z = z * 2.03 + 5.7; a *= 0.5; } return s; } };
}
