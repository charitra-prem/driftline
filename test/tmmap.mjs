// Lays out blocks the way a Trackmania map stores them and checks that they come back as a road that can be driven.
import { convert, shape } from '../js/tmmap.js'; import { buildPath, buildRoad, Collider } from '../js/track.js'; import { Car, DT } from '../js/physics.js'; import { Autopilot } from '../js/autopilot.js';
const DX = [0, -1, 0, 1], DZ = [1, 0, -1, 0];
// a small builder: drives a cursor over the grid and stores each block as the file would (lowest corner cell, direction)
export function lay(steps) {
  let x = 20, y = 10, z = 20, d = 3; const B = []; const put = (name, cells, dir, yy = y) => B.push({ name, x: Math.min(...cells.map(c => c[0])), z: Math.min(...cells.map(c => c[1])), y: yy, dir }), step = (n = 1) => { x += DX[d] * n; z += DZ[d] * n; };
  for (const s of steps.split(' ')) { let q;
    if ((q = /^(\w+?)Curve(\d)([LR])$/.exec(s))) { const n = +q[2], right = q[3] === 'R', nd = (d + (right ? 1 : 3)) % 4, c = [[x, z], [x + DX[d] * (n - 1) + DX[nd] * (n - 1), z + DZ[d] * (n - 1) + DZ[nd] * (n - 1)]], a = (d + 2) % 4; put(q[1] + 'Curve' + n, c, (a + 1) % 4 === nd ? a : nd); [x, z] = c[1]; d = nd; step(); }
    else if ((q = /^(\w+):down$/.exec(s))) { const S = shape(q[1]), n = S.len; y -= S.rise; put(q[1], [[x, z], [x + DX[d] * (n - 1), z + DZ[d] * (n - 1)]], (d + 2) % 4); step(n); }
    else if ((q = /^gap(\d)$/.exec(s))) step(+q[1]);
    else { const S = shape(s), n = S.len, e = S.kind === 'chicane' ? (d + (S.side > 0 ? 3 : 1)) % 4 : 0, k = S.kind === 'chicane' ? 1 : 0; const c = [[x, z], [x + DX[d] * (n - 1) + DX[e] * k, z + DZ[d] * (n - 1) + DZ[e] * k]]; put(s, c, d); [x, z] = c[1]; if (S.kind === 'line') y += S.rise; step(); } }
  return { name: '$f00Test $o1', uid: 'test', blocks: B };
}
export const TESTS = {
  corners: 'RoadTechStart RoadTechStraight RoadTechCurve2R RoadTechStraight RoadTechCurve1L RoadTechStraight RoadTechCurve3L RoadTechCheckpoint RoadTechCurve2R RoadTechChicaneX2Left RoadTechStraight RoadTechChicaneX3Right RoadTechCurve4R RoadTechStraight RoadTechFinish',
  hills: 'RoadTechStart RoadTechStraight RoadTechSlopeStart2x1 RoadTechSlopeStraight RoadTechSlopeEnd2x1 RoadTechCurve3R RoadTechStraight RoadTechSlopeBase2x1:down RoadTechCheckpoint RoadTechSlopeBase:down RoadTechCurve2R RoadTechStraight RoadTechFinish',
  mixed: 'RoadDirtStart RoadDirtStraight RoadDirtCurve2L RoadDirtStraight RoadDirtToRoadTech RoadTechSpecialTurbo RoadTechStraight RoadTechCheckpoint RoadTechCurve4R RoadTechStraight PlatformTechBase PlatformTechBase PlatformTechCheckpoint PlatformTechBase RoadTechStraight RoadIceStraight RoadIceCurve3R RoadIceStraight RoadTechStraight RoadTechFinish',
  crossing: 'RoadTechStart RoadTechStraight RoadTechStraight RoadTechStraight RoadTechSlopeBase2x1 RoadTechCurve2R RoadTechStraight RoadTechCurve2R RoadTechCheckpoint RoadTechStraight RoadTechStraight RoadTechCurve2R RoadTechStraight RoadTechStraight RoadTechStraight RoadTechStraight RoadTechStraight RoadTechFinish',
  steep: 'RoadTechStart RoadTechStraight PlatformTechSlope2Start PlatformTechSlope2Straight PlatformTechSlope2End RoadTechStraight RoadTechCurve1R RoadTechCurve1L RoadTechCheckpoint RoadBumpStraight RoadBumpCurve3R RoadTechStraight RoadTechTiltCurve2L RoadTechStraight RoadTechFinish',
  jump: 'RoadTechStart RoadTechStraight RoadTechStraight RoadTechStraight RoadTechStraight RoadTechRampLow gap1 RoadTechStraight RoadTechStraight RoadTechCheckpoint RoadTechCurve3L RoadTechStraight RoadTechFinish',
};
if (process.argv[1].endsWith('tmmap.mjs')) for (const [n, t] of Object.entries(TESTS)) {
  const r = convert(lay(t)); if (!r.def) { console.log(n, 'FAILED', JSON.stringify(r)); continue; }
  const path = buildPath(r.def), col = new Collider(path, buildRoad(path)), kinds = r.used + ' of ' + t.split(' ').filter(s => !/^gap/.test(s)).length + ' blocks, checkpoints ' + path.cps.length + '/' + r.checkpoints + ', ' + path.length.toFixed(0) + ' m';
  for (const skill of [0.7, 1]) { const car = new Car(col, () => -5), ap = new Autopilot(path, skill), st = path.S[path.startI]; car.reset([st.x, st.y, st.z], st.f, st.u); car.s = st.s; let T = 0, hits = 0, fell = 0; for (; T < 90 && car.s < path.finishI * 2; T += DT) { car.step(ap.drive(car), path.pads); if (car.impact > 0.15) hits++; car.impact = 0; if (car.p[1] < 1) { fell = 1; break; } } console.log(`${n}: ${kinds}; skill ${skill}: ${fell ? 'FELL OFF at ' + (car.s | 0) : T >= 90 ? 'NOT FINISHED at ' + (car.s | 0) : 'finished in ' + T.toFixed(1) + ' s'}, wall hits ${hits}`); }
}
