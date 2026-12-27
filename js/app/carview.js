// The visible car and the ghost: which model, and how body and wheels move.
import { buildCar, ghostMaterial } from '../carmodel.js';
import { THREE, U } from '../gfx.js';
import { WHEELS } from '../physics.js';
import { mL, v1, v2, v3 } from './camera.js';
import { cfg, clamp, g, lerp } from './core.js';
import { qa, qb } from './ghosts.js';
import { car as driven, fx, pilot, scene } from './load.js';
import { prev, sim } from './race.js';

export let carV, ghostV, shScene;
export function makeCarViews() {
  if (carV) scene.remove(carV.root); carV = buildCar(cfg.livery); scene.add(carV.root); shScene = new THREE.Scene(); shScene.matrixWorldAutoUpdate = false;
  if (!ghostV) { ghostV = buildCar('ghost'); const m = ghostMaterial(); ghostV.root.traverse(o => { if (o.isMesh) { o.material = m; o.renderOrder = 70; } }); ghostV.mat = m; } ghostV.root.visible = false; scene.add(ghostV.root); if (fx) { fx.flames.forEach(f => carV.root.add(f)); }
}

const spin = [0, 0, 0, 0]; let lean = 0, dive = 0, brakeL = 0;
// shown: a car out of a recording (js/replay.js) instead of the one that is being driven
export function poseCar(dt, al, shown) {
  const car = shown || driven, from = shown || prev, P = carV.root.position.set(lerp(from.p[0], car.p[0], al), lerp(from.p[1], car.p[1], al), lerp(from.p[2], car.p[2], al)); qa.fromArray(from.q); qb.fromArray(car.q); carV.root.quaternion.copy(qa.slerp(qb, al)); const sp = car.vf || 0, c = shown ? { brake: shown.brakeOn } : g.state === 'title' ? pilot.out : sim.ctl;
  lean = lerp(lean, clamp(car.steer * Math.min(1, car.speed / 40) * .035 - car.slip * .03, -.06, .06), 1 - Math.exp(-9 * dt)); dive = lerp(dive, (car.throttle * -.012 + (c.brake > .3 && car.speed > 5 ? .022 : 0) - (car.boost > 0 ? .018 : 0)), 1 - Math.exp(-8 * dt)); carV.body.rotation.set(-dive, 0, lean);
  carV.wheels.forEach((w, i) => { const y = -.52 + .385 + clamp(car.susp[i], -.1, .13); w.h.position.set(WHEELS[i][0], lerp(w.h.position.y, y, .5), WHEELS[i][1]); const lock = i >= 2 && c.brake > .6 && car.speed > 8; spin[i] += lock ? 0 : (sp + (i >= 2 && car.throttle && car.speed < 18 ? 14 : 0)) * dt / .39; w.m.rotation.x = -spin[i] * w.k; w.h.rotation.y = i < 2 ? -clamp(car.steer * .42 * (1 - Math.min(.6, car.speed / 140)) + (car.drift ? car.slip * .8 : 0), -.6, .6) : 0; });
  brakeL = lerp(brakeL, c.brake > .1 ? 1 : 0, .4); carV.brake.value = brakeL; U.uCar.value.copy(P); v1.set(0, 0, -1).applyQuaternion(carV.root.quaternion); U.uCarF.value.set(v1.x, v1.y, v1.z, brakeL); const k = car.boost > 0 ? 1 : 0; U.uCarGlow.value.set(k * .9, k * (car.boostK > 1 ? .25 : .5), k * .1);
  const b = fx.blob, n = v1.set(...car.n), hgt = car.grounded ? 0 : 1; b.position.copy(P).addScaledVector(n, -.5); b.scale.set(2.5, 5, 1); v2.set(0, 0, 1).applyQuaternion(carV.root.quaternion); v2.addScaledVector(n, -v2.dot(n)).normalize(); v3.crossVectors(v2, n).negate(); mL.makeBasis(v3, v2.clone().negate(), n); b.quaternion.setFromRotationMatrix(mL); b.visible = !hgt; return P;
}
