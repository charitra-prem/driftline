// One frame: input, simulation, drawing, and putting the picture on the canvas or in the headset.
import { U } from '../gfx.js';
import { DT } from '../physics.js';
import { CAMS, camS, camera, v1, v2 } from './camera.js';
import { carV, ghostV, poseCar, shScene } from './carview.js';
import { $, H, W, cam, canvas, cfg, clamp, g, gl, input, out, post, r, save, snd, tv } from './core.js';
import { film, run as runFilm, shoot } from './film.js';
import { hideField, showGhost, stepPace } from './ghosts.js';
import { car, frac, fx, land, pilot, scene, shC, world } from './load.js';
import { drawUi, hud, menus, pause } from './pages.js';
import { tooSlow, watchPointer } from './laptop.js';
import { isPhone, watch } from './phone.js';
import { WEATHER } from '../weather.js';
import { watchInvite } from './invite.js';
import { getReady, wait } from './ready.js';
import { knocks } from './knock.js';
import { respawn, sim, startRun, step, syncPrev, watchLost } from './race.js';
import { ULTRA, isComputer } from '../quality.js';
import { NearShadows } from '../ultra.js';
import { drawShowroom } from './showroom.js';

export const near = g.near = ULTRA ? new NearShadows() : null; // the experiment's sharp shadows
const pace = { n: 0, at: 0, fps: 0 }; // the near-real test shows its speed
export const perf = { last: 0, avg: 0, n: 0, good: 0 };
export function frame(now, xf) {
  shape(!!xf);
  let dt = clamp((now - (perf.last || now)) / 1000, 0, .1); perf.last = now; if (g.fixedDt) dt = g.fixedDt; g.t += dt; g.pt += dt; const raw = input.read(); if (!tv.session) { watch(); watchInvite(); watchPointer(); }
  if (g.state !== 'load') {
    sim.ctl = raw; if (g.state === 'title' || g.state === 'pause' || (g.state === 'finish' && g.finT > .9)) { if (tv.held) input.settle(); menus(); }
    const shown = runFilm(dt); // a recorded lap is on, in the menus or as highlights
    if (g.state === 'race' || g.state === 'count') { if (input.take('menu')) pause(); if (input.take('cam')) { cfg.cam = (cfg.cam + 1) % CAMS.length; save(); camS.init = false; } if (input.take('restart')) startRun(false); if (g.state === 'race' && input.take('respawn')) respawn(g.time - (g.lastResp ?? -9) < 1.2); if (g.bot) sim.ctl = typeof g.bot === 'function' ? g.bot(car, pilot, g) : pilot.drive(car); }
    if (g.state !== 'race' && g.state !== 'count') input.flush(); else ['ok', 'back', 'trig', 'up', 'down', 'left', 'right', 'respawn'].forEach(k => input.take(k));
    if (g.state === 'finish') g.finT += dt; g.splitT -= dt; g.goT -= dt;
    if (g.state === 'count') { g.count -= dt; const n = Math.ceil(g.count); if (n < g.lastBeep && n > 0) { snd.beep(false); input.tap('count'); g.lastBeep = n; } if (g.count <= 0) { g.count = null; g.state = 'race'; g.goT = .8; snd.beep(true); input.tap('go'); } else { car.gas = sim.ctl.gas; car.rpm += (.2 + .75 * sim.ctl.gas - car.rpm) * Math.min(1, dt * 9); car.throttle = sim.ctl.gas; } }
    if (g.state === 'title' && !shown) { // the menus: no driving, just the car in its showroom
      snd.car(car, false); snd.music(.2); stepPace(g.rec ? 3 : 8); r.info.reset(); getReady(6); drawShowroom(dt, g.def.id); post.end(out);
    } else {
    const run = shown || g.state === 'race' || g.state === 'finish'; if (run && !(shown && g.state === 'title')) { sim.acc += dt; let n = 0; while (sim.acc >= DT && n++ < 24) { syncPrev(); step(); sim.acc -= DT; } if (n >= 24) sim.acc = 0; } if (g.state === 'race') { watchLost(dt); g.progress = frac(car.s); }
    else if (g.state === 'count') g.progress = 0;
    const al = run ? clamp(sim.acc / DT, 0, 1) : 1, P = poseCar(shown ? film.now.step : run ? dt : 0, shown ? 1 : al, shown), C = shown || car; if (g.state === 'race' || g.state === 'count') showGhost(g.time); else if (g.state !== 'pause') { ghostV.root.visible = false; if (!shown) hideField(); }
    if (shown) shoot(); else if (g.state !== 'pause') camera(dt, P, carV.root.quaternion); carV.root.visible = cfg.cam !== 2 || !!shown || g.state === 'finish'; if (run) { const q = shown ? film.now.step : dt; fx.drive(C, q); if (g.state === 'race' && car.drift && !g.wasDrift) input.tap('drift'); g.wasDrift = car.drift; if (g.state === 'race' && car.gear > g.wasGear) input.tap('gear'); g.wasGear = car.gear; } fx.update(shown ? film.now.step : run ? dt : 0, run ? C.boost : 0, C.boostK); if (run && !shown) knocks(dt);
    snd.car(C, shown ? !!film.show : g.state === 'race' || g.state === 'count' || g.state === 'finish'); snd.music(g.state === 'race' ? clamp(car.speed / 90, .15, 1) : .2); stepPace(g.state === 'title' ? 3 : g.state === 'count' ? 1.5 : .7);
    U.uTime.value = g.t; cam.updateMatrixWorld(); near?.update(r, world, cam.position, cam.getWorldDirection(v2).setY(0).normalize()); world.update(cam.position, g.t, cam);
    r.info.reset(); shC.fit(P, 4.2, 14); shScene.add(carV.root); carV.root.updateMatrixWorld(true); fx.flames.forEach(f => { f.userData.v = f.visible; f.visible = false; }); shC.render(r, shScene); fx.flames.forEach(f => { f.visible = f.userData.v; }); scene.add(carV.root);
    const sp = clamp((car.speed - 55) / 70, 0, 1); post.u.blur.value = g.state === 'race' ? (sp * .07 + (car.boost > 0 ? .03 : 0)) * (WEATHER[g.weather]?.blur || 1) : 0; if (!ULTRA) world.mirror?.(r, scene, cam); post.begin(cam, carV.root); r.render(scene, cam); post.end(out, carV.root);
    }
  } else { wait(); if (tv.session || $('intro').hidden) { r.setRenderTarget(out); r.clear(); } } // the start page keeps the last picture while a track is built
  if (ULTRA) { pace.n++; if (now - pace.at > 1000) { pace.fps = pace.at ? Math.round(pace.n * 1000 / (now - pace.at)) : 0; pace.n = 0; pace.at = now; } }
  if (hud) { drawUi(); if (ULTRA && g.state !== 'load') hud.text(`Near-real test, ${pace.fps} pictures a second`, 44, 1052, 26, { a: .8 }); hud.draw(r, out); }
  if (xf && !tv.session) return; // a menu row just ended the headset view
  if (xf) { if (g.recenter) { tv.recenter(xf); g.recenter = false; } const ev = tv.grab(xf, dt, g.state === 'title' || g.state === 'pause' || (g.state === 'finish' && g.finT > .9)); if (ev) { input.tap('grab'); input.settle(); if (ev === 'drop') { cfg.size = Math.round(tv.size * 100) / 100; cfg.dist = Math.round(tv.dist * 100) / 100; cfg.lift = tv.lift; save(); } } tv.present(xf, out); tune(dt); } else { toCanvas(); if (isPhone && $('intro').hidden) tune(dt, 60); else if (isComputer && g.state === 'race' && !g.manual) tune(dt, 60); }
}
// A phone is wider than 16:9 and a laptop's screen often taller, so the picture shows more to the sides, or above and below, instead of black bars.
// It is drawn squeezed into the same 1920x1080 and pulled into shape on the canvas; menus and numbers keep their shape in the middle (hud.wide, hud.tall).
let wide = 1; const zoom = k => k < 1 ? k : Math.max(1, k / 1.35); // very wide: crop instead of bending the edges
function shape(xr) {
  if (!xr && isPhone && (canvas.clientWidth !== size.w || canvas.clientHeight !== size.h)) size(); // iPhones tell the new size late after turning
  const k = !xr && (isPhone || isComputer) && $('intro').hidden ? clamp(canvas.width / canvas.height / (W / H), isPhone ? 1 : .72, 1.8) : 1; if (hud) { hud.wide = Math.max(1, k); hud.tall = Math.max(1, 1 / k); } if (k === wide) return; wide = k; cam.aspect = post.u.asp.value = W / H * k; cam.zoom = zoom(k);
  cam.updateProjectionMatrix();
}
function toCanvas() { const w = canvas.width, h = canvas.height, k = photo.on ? 1 : wide, X = W * Math.max(1, k), Y = H * Math.max(1, 1 / k), s = Math[$('intro').hidden || photo.on ? 'min' : 'max'](w / X, h / Y), x = (w - X * s) / 2, y = (h - Y * s) / 2; r.setRenderTarget(null); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, r.properties.get(out).__webglFramebuffer); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.blitFramebuffer(0, 0, W, H, x, y, x + X * s, y + Y * s, gl.COLOR_BUFFER_BIT, gl.LINEAR); r.resetState(); }
// keep the device at full rate: shrink the 3D picture a little when frames run long, grow it back when there is room
function tune(dt, hz = tv.hz || 72) { if (perf.fixed) return; perf.avg += dt; if (++perf.n < 45) return; const ms = perf.avg / perf.n * 1000, want = 1000 / hz; perf.avg = perf.n = 0; if (isComputer && !tv.session && ms > want * 1.12) { if (post.scale === 1) perf.from = ms; else if (post.scale <= .6) { // as small as it gets, and still not smooth
    if (ms > perf.from * .92) { perf.fixed = true; post.scale = 1; } // it made no difference: a battery saver holds the browser at 30 pictures a second, or the processor is the slow part
    if (ms > 25 && !(perf.fixed && Math.abs(ms - 33.3) < 1.5)) tooSlow(ms);
  } }
  if (perf.fixed) return; if (ms > want * 1.12) { post.scale = Math.max(.6, post.scale - .08); perf.good = 0; perf.cap = post.scale + .04; } else if (++perf.good > 12 && post.scale < 1) { post.scale = Math.min(1, post.scale + .04, (perf.cap ?? 1) + (perf.good > 60 ? .1 : 0)); perf.good = perf.good > 60 ? 0 : 6; } }
// a still picture of the track for its card: `a` ahead of the car (negative = behind), `b` to its right, `c` up, looking `far` ahead of it
export function photo(w, h, { a = -11, b = 5, c = 4.6, far = 12, up = 1, fov = 50 } = {}) {
  const P = carV.root.position, f = v1.set(0, 0, -1).applyQuaternion(carV.root.quaternion).setY(0).normalize(), s = v2.set(-f.z, 0, f.x), was = [cam.position.clone(), cam.quaternion.clone(), cam.fov, post.u.dim.value, post.u.blur.value];
  cam.position.copy(P).addScaledVector(f, a).addScaledVector(s, b); cam.position.y = Math.max(P.y + c, land.h(cam.position.x, cam.position.z) + 1); cam.up.set(0, 1, 0); cam.lookAt(P.x + f.x * far, P.y + up, P.z + f.z * far); cam.fov = fov; cam.zoom = 1; cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); near?.update(r, world, cam.position, cam.getWorldDirection(v2).setY(0).normalize());
  world.update(cam.position, g.t, cam); post.u.dim.value = post.u.blur.value = 0; carV.root.visible = true; shC.fit(P, 4.2, 14); shScene.add(carV.root); carV.root.updateMatrixWorld(true); shC.render(r, shScene); scene.add(carV.root); if (!ULTRA) world.mirror?.(r, scene, cam); post.begin(cam, carV.root); r.render(scene, cam); post.end(out, carV.root); photo.on = true; toCanvas(); photo.on = false;
  const k = Math.min(canvas.width / W, canvas.height / H), pic = document.createElement('canvas'); pic.width = w; pic.height = h; const x = pic.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(canvas, (canvas.width - W * k) / 2, (canvas.height - H * k) / 2, W * k, H * k, 0, 0, w, h);
  cam.position.copy(was[0]); cam.quaternion.copy(was[1]); cam.fov = was[2]; cam.aspect = W / H * wide; cam.zoom = zoom(wide); cam.updateProjectionMatrix(); post.u.dim.value = was[3]; post.u.blur.value = was[4]; return pic.toDataURL('image/jpeg', .84);
}
export function size() { const d = Math.min(2, devicePixelRatio || 1); size.w = canvas.clientWidth || innerWidth; size.h = canvas.clientHeight || innerHeight; canvas.width = Math.round(size.w * d); canvas.height = Math.round(size.h * d); }
let raf = 0; export const stopLoop = () => cancelAnimationFrame(raf), startLoop = () => { stopLoop(); perf.last = 0; raf = requestAnimationFrame(loop); };
const loop = t => { if (tv.session) return; raf = requestAnimationFrame(loop); if (!g.manual) frame(t); };
