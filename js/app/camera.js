// Where the picture is taken from.
import { THREE } from '../gfx.js';
import { cam, cfg, clamp, g, lerp, tv } from './core.js';
import { qa } from './ghosts.js';
import { car, land, path } from './load.js';

export const camS = { side: new THREE.Vector3(), init: false, y: 0, vy: 0, t: new THREE.Vector3(), d: new THREE.Vector3(), u: new THREE.Vector3(0, 1, 0), p: new THREE.Vector3(), fov: 70, calm: 0, h: 0 }; const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3(), mL = new THREE.Matrix4();
// The same three views as Trackmania: 1 is farther back and does not swing when the car slides, 2 is low and close and turns with the car, 3 sits at the front.
export const CAMS = [{ n: '1 Steady', d: 6.9, h: 2.1, look: 1.1, fov: 66, nose: 0 }, { n: '2 Close', d: 5.4, h: 1.6, look: .95, fov: 70, nose: 1 }, { n: '3 Front', d: 0, h: .74, fov: 80 }];
const TRACK = 7, ACC = 6; // how quickly the view follows, and how fast its turning may build up (rad/s²)
export function camera(dt, P, Q) {
  const C = CAMS[cfg.cam % CAMS.length], fwd = v1.set(0, 0, -1).applyQuaternion(Q), up = v2.set(0, 1, 0).applyQuaternion(Q), sp = car.speed; camS.calm = Math.max(0, camS.calm - dt / 1.4); // after a hit the camera turns slowly instead of whipping round with the car
  if (g.state === 'title') { // slow helicopter shots around the demo car
    const k = Math.floor(g.t / 9) % 4, t = (g.t % 9) / 9, a = [2.4, .7, -1.2, 3.5][k] + t * .55, d = [8, 11, 7, 16][k], h = [2.2, 4.5, 1.2, 7][k]; const base = Math.atan2(fwd.x, fwd.z); v3.set(P.x + Math.sin(base + a) * d, P.y + h, P.z + Math.cos(base + a) * d); v3.y = Math.max(v3.y, land.h(v3.x, v3.z) + 1.2); cam.position.copy(v3); cam.up.set(0, 1, 0); cam.lookAt(P.x, P.y + .4, P.z); if (innerWidth > innerHeight || tv.session) { cam.rotateY(.19); cam.rotateX(-.055); } cam.fov = 46; cam.updateProjectionMatrix(); camS.init = false; return;
  }
  if (g.state === 'finish') { const a = g.finT * .35 + 2.6, b = Math.atan2(fwd.x, fwd.z), k = Math.min(1, g.finT / 1.2), d = lerp(6, 7.5, k); v3.set(P.x + Math.sin(b + a) * d, P.y + 1.7, P.z + Math.cos(b + a) * d); if (k < 1) v3.lerpVectors(camS.p, v3, k * k * (3 - 2 * k)); cam.position.copy(v3); cam.up.set(0, 1, 0); cam.lookAt(P.x, P.y + .3, P.z); cam.fov = lerp(cam.fov, 52, Math.min(1, dt * 2)); cam.updateProjectionMatrix(); return; }
  const dir = v3.copy(fwd); if (sp > 6 && car.vf > -1) { const w = car.grounded ? .74 : .85, i = 1 / Math.max(1, Math.hypot(...car.v)); dir.set(lerp(fwd.x, car.v[0] * i, w), lerp(fwd.y, car.v[1] * i, w), lerp(fwd.z, car.v[2] * i, w)).normalize(); }
  const loop = path.S[clamp(Math.round(car.s / 2), 0, path.N - 1)].loop; if (!car.grounded) { up.lerp(new THREE.Vector3(0, 1, 0), .7).normalize(); }
  if (!loop && (camS.calm > 0 || up.y < .4)) { up.lerp(v4.set(0, 1, 0), up.y < .4 ? 1 : camS.calm).normalize(); dir.y *= 1 - .8 * camS.calm; if (dir.lengthSq() < .05) dir.copy(camS.d); dir.normalize(); }
  // Sit behind the way the car travels, with only a little of the road's own bend, so the view never turns into a corner before the car does.
  if (!loop && sp > 6) {
    const i0 = clamp(Math.round(car.s / 2), 0, path.N - 1), n = Math.max(3, Math.min(14, Math.round(sp * .19))); v4.set(0, 0, 0); for (let i = i0; i < Math.min(path.N, i0 + n) && !path.S[i].loop; i++) v4.add(v5.fromArray(path.S[i].f)); v4.normalize();
    const go = 1 / Math.max(1, Math.hypot(...car.v)), along = (v4.x * car.v[0] + v4.y * car.v[1] + v4.z * car.v[2]) * go; // not when driving backwards or across the road
    v5.set(car.v[0] * go, car.v[1] * go, car.v[2] * go); if (car.vf < -1) v5.copy(fwd); dir.copy(v5);
    // how far the nose is turned away from the direction of travel; the steady view lets it show up to 11 degrees and follows the rest
    const off = car.vf > -1 ? Math.atan2(v5.x * fwd.z - v5.z * fwd.x, v5.x * fwd.x + v5.z * fwd.z) : 0, follow = Math.sign(off) * (C.nose ? .85 * Math.abs(off) : Math.max(0, Math.abs(off) - .19)) * (1 - camS.calm), c = Math.cos(follow), q = Math.sin(follow);
    dir.lerp(v4, .35 * clamp((along - .3) / .4, 0, 1)); dir.set(dir.x * c - dir.z * q, dir.y, dir.x * q + dir.z * c);
    dir.y = lerp(dir.y, v5.y, .5) * .5 * (1 - .8 * camS.calm); if (dir.lengthSq() < .05) dir.copy(camS.d); dir.normalize();
  }
  // The picture is a screen in someone's room, so it stays steady: no shake, a level horizon, gentle zoom, bumps filtered out.
  if (!loop) up.set(0, 1, 0);
  if (!camS.init) { camS.side.set(0, 0, 0); camS.t.copy(dir); camS.d.copy(dir); camS.u.copy(up); camS.init = true; camS.fov = C.fov; camS.back = 0; camS.y = P.y; camS.vy = 0; camS.yaw = camS.aim = Math.atan2(dir.x, dir.z); camS.vyaw = camS.rate = 0; camS.loop = false; }
  const slow = 1 - .6 * camS.calm, ease = (v, to, rate) => v.lerp(to, 1 - Math.exp(-rate * dt)).normalize();
  if (loop) { camS.t.copy(dir); ease(camS.d, dir, 16); ease(camS.u, up, 14); } else {
    // left and right: keeps pace with a steady corner instead of trailing behind it, but starts and stops turning softly
    if (camS.loop || dt <= 0) { camS.yaw = camS.aim = Math.atan2(camS.d.x, camS.d.z); camS.vyaw = camS.rate = 0; }
    if (dt > 0) {
      const aim = Math.atan2(dir.x, dir.z), wrap = a => a - Math.round(a / 6.28319) * 6.28319, cap = 1.9 - .9 * Math.min(1, camS.calm * 1.5), W = TRACK * (1 - .5 * camS.calm);
      camS.rate = lerp(camS.rate, clamp(wrap(aim - camS.aim) / dt, -cap, cap), 1 - Math.exp(-12 * dt)); camS.aim = aim;
      const pull = clamp(W * W * wrap(aim - camS.yaw) + 2 * W * (camS.rate - camS.vyaw), -ACC, ACC); camS.vyaw = clamp(camS.vyaw + pull * dt, -cap, cap); camS.yaw += camS.vyaw * dt;
    }
    const y0 = lerp(camS.d.y, dir.y, 1 - Math.exp(-6 * slow * dt)), k = Math.sqrt(Math.max(.01, 1 - y0 * y0)); camS.d.set(Math.sin(camS.yaw) * k, y0, Math.cos(camS.yaw) * k); camS.t.copy(camS.d); ease(camS.u, up, 5);
  }
  camS.loop = loop;
  const boost = car.boost > 0 ? 1 : 0; camS.back = lerp(camS.back, boost * .5 + clamp(sp * .011, 0, 1.2), 1 - Math.exp(-2.5 * dt)); camS.fov = lerp(camS.fov, C.fov + clamp(sp * .08, 0, 8) + boost * 2, 1 - Math.exp(-2.5 * dt));
  // height: follows slopes and jumps without lag but irons out bumps, kerbs and landings
  if (dt > 0) { const th = Math.exp(-(loop ? 60 : 11) * dt), e = P.y - (camS.y + camS.vy * dt); if (Math.abs(e) > 2) { camS.y = P.y; camS.vy = 0; } else { camS.y += camS.vy * dt + (1 - th * th) * e; camS.vy += (1 - th) * (1 - th) * e / dt; } }
  const y = P.y + clamp(camS.y - P.y, -.45, .45);
  // tall curved walls: the horizon stays level, so the camera slides out from the wall instead of leaning with the car
  if (path.lip || camS.side.lengthSq() > 1e-6) { const m = Math.hypot(car.n[0], car.n[2]), k = path.lip && car.grounded ? clamp((m - .45) / .2, 0, 1) : 0; v4.set(car.n[0] * k, 0, car.n[2] * k); camS.side.lerp(v4, 1 - Math.exp(-4 * dt)); }
  if (C.d) { const D = C.d + camS.back; camS.p.set(P.x - camS.d.x * D + camS.u.x * C.h, y - camS.d.y * D + camS.u.y * C.h, P.z - camS.d.z * D + camS.u.z * C.h); camS.p.addScaledVector(camS.side, 2.2); const floor = land.h(camS.p.x, camS.p.z) + .5; if (camS.p.y < floor) camS.p.y = floor; cam.position.copy(camS.p); v1.set(P.x + camS.u.x * C.look + camS.d.x * 5, y + camS.u.y * C.look + camS.d.y * 5, P.z + camS.u.z * C.look + camS.d.z * 5); v1.addScaledVector(camS.side, .9); mL.lookAt(cam.position, v1, camS.u); cam.quaternion.setFromRotationMatrix(mL); }
  else { cam.position.copy(P).addScaledVector(up, C.h).addScaledVector(v1.set(0, 0, -1).applyQuaternion(Q), -.15); camS.p.copy(cam.position); qa.copy(Q); if (cam.quaternion.dot(qa) < 0) qa.set(-qa.x, -qa.y, -qa.z, -qa.w); cam.quaternion.slerp(qa, 1 - Math.exp(-(loop ? 30 : 14) * dt)); }
  cam.fov = camS.fov; cam.updateProjectionMatrix();
}
export { v1, v2, v3, mL };
