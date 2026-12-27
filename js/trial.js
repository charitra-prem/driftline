// Test drives a track with the computer driver. Its best time sets the medals. In a track made from a recorded drive, a jump that a
// careful driver cannot clear is filled in: the road then follows the same arc through the air, so it still lifts a fast car.
// Where the driver slides off the side, it learns to go slower there; the road stays as it is.
import { buildPath, buildRoad, Collider } from './track.js';
import { Car, DT } from './physics.js';
import { Autopilot } from './autopilot.js';

const wait = () => new Promise(f => setTimeout(f, 0));
async function drive(path, col, ap) {
  const car = new Car(col, () => -50), st = path.S[path.startI], end = path.finishI * path.DS, most = path.length / 9; car.s = st.s; car.reset([st.x, st.y, st.z], st.f, st.u); let t = 0, n = 0, seen = car.s, at = 0, left = car.s, side = false;
  while (t < most) {
    car.step(ap.drive(car), path.pads); t += DT; if (car.grounded) { left = car.s; side = Math.abs(car.u) > path.S[Math.min(path.N - 1, Math.round(car.s / path.DS))].w / 2 - 2.5; } if (car.s > seen + 1) { seen = car.s; at = t; } if (car.s >= end) return { t, seen, done: true };
    if (t - at > 6 || car.offroad > 1 || car.p[1] < path.S[Math.min(path.N - 1, Math.round(car.s / path.DS))].y - 25) break; if (++n % 4000 === 0) await wait();
  }
  return { t, seen, left, side };
}
// Rounds off the ups and downs of a stretch
function ease(l, a, b) {
  const N = l.p.length / 3, Y = Array.from({ length: N }, (_, i) => l.p[i * 3 + 1]), R = 12; a = Math.max(l.start + 2, a); b = Math.min(l.finish, b);
  for (let i = a; i <= b; i++) { let y = 0, w = 0; for (let d = -R * 2; d <= R * 2; d++) { const g = Math.exp(-d * d / (R * R)); y += Y[Math.max(0, Math.min(N - 1, i + d))] * g; w += g; } const e = Math.min(1, (i - a) / 12, (b - i) / 12); l.p[i * 3 + 1] = Math.round(Y[i] + (y / w - Y[i]) * e); }
}
// Learn from it: take the way up to the place where the car slid off more slowly
function slow(l, at) { for (let i = Math.max(0, at - 45); i < Math.min(l.v.length, at + 8); i++) l.v[i] = Math.max(11, Math.round(l.v[i] * (1 - .16 * Math.min(1, (i - at + 45) / 15)))); }
export async function trial(def, skills = [1, 0.85, 0.65]) {
  let filled = 0, eased = 0, slowed = 0, path, best, far, fails;
  for (let round = 0; round < 70; round++) {
    path = buildPath(def); const col = new Collider(path, buildRoad(path)); best = null; far = 0; fails = []; let again = false;
    for (const skill of def.line ? skills.slice().reverse() : skills) {
      const r = await drive(path, col, new Autopilot(path, skill)); far = Math.max(far, r.seen / (path.finishI * path.DS)); if (r.done) { if (best === null || r.t < best) best = r.t; if (!def.line && skill <= 0.85) break; continue; }
      fails.push({ skill, s: Math.round(r.seen), left: Math.round(r.left) });
      if (!def.line) continue; const g = def.line.gaps.findIndex(([a, b]) => a * path.DS <= r.seen + 20 && r.left < b * path.DS + 60); if (g >= 0) { def.line.gaps.splice(g, 1); filled++; again = true; break; }
      if (r.side) { if (slowed < 40) { slow(def.line, Math.round(r.left / path.DS)); slowed++; again = true; break; } continue; } // slid off the side
      if (eased < 8 && r.seen - r.left > 40) { ease(def.line, Math.round(r.left / path.DS) - 12, Math.round(r.seen / path.DS) + 25); eased++; again = true; break; } // flew off a crest and missed the road
    }
    if (!again) break;
  }
  return { best, far, filled, eased, slowed, fails, length: path.length, checkpoints: path.cps.length };
}
