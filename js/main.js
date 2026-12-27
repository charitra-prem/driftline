import { THREE, U, applyTheme, makeDetail, makeSky, skyMesh, ShadowMap } from './gfx.js';
import { THEMES } from './themes.js';
import { buildPath, buildRoad, Collider } from './track.js';
import { buildWorld, buildLand } from './world.js';
import { buildCar, ghostMaterial, LIVERIES } from './carmodel.js';
import { Car, DT, WHEELS } from './physics.js';
import { Autopilot } from './autopilot.js';
import { Post } from './post.js';
import { Fx } from './fx.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import * as report from './report.js';
import { Hud, raceHud, menu, menuAt, clearMenu, panel, fmt, PAL, MEDAL } from './hud.js';
import { TV } from './xr.js';
import { TRACKS, loadTrack } from './tracks/index.js';
import { mapIds, getMap, removeMap, addMap } from './mymaps.js';

const $ = id => document.getElementById(id), clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('driftline.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('driftline.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const W = 1920, H = 1080;
const cfg = Object.assign({ cam: 0, music: 35, sfx: 80, sens: 100, ghost: 1, livery: 'ember', size: 3.4, dist: 2.7, lift: 0, haptic: 75, track: TRACKS[0] }, store.get('cfg', {})); const save = () => store.set('cfg', cfg);
{ const t = new URLSearchParams(location.search).get('track'); if (t) cfg.track = t; }
const allTracks = () => [...TRACKS, ...mapIds()]; // ours first, then the player's own maps
if (!allTracks().includes(cfg.track)) cfg.track = TRACKS[0];

const canvas = $('view'), gl = canvas.getContext('webgl2', { xrCompatible: true, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
if (!gl) { $('status').textContent = 'This browser has no WebGL 2, which the game needs.'; throw new Error('no webgl2'); }
const r = new THREE.WebGLRenderer({ canvas, context: gl }); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.setClearColor(0, 1); r.info.autoReset = false; r.debug.checkShaderErrors = !!new URLSearchParams(location.search).get('debug');
const input = new Input(), snd = new Sound(), tv = new TV(r, gl); tv.size = cfg.size; tv.dist = cfg.dist; tv.lift = cfg.lift;
snd.vol = { sfx: cfg.sfx / 100, music: cfg.music / 100 }; input.sens = cfg.sens / 100; input.haptic = cfg.haptic / 100;
const post = new Post(r, W, H), out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
const cam = new THREE.PerspectiveCamera(70, W / H, .25, 7000); cam.matrixAutoUpdate = true;
let hud, scene, world, path, road, land, def, col, car, carV, ghostV, fx, shS, shC, shScene, pilot, skyT;
const g = { state: 'load', time: 0, menuSel: 0, page: 'main', t: 0, best: null, cpDone: 0, cpFrac: [], split: null, splitT: 0, count: null, goT: 0, hint: null, progress: 0, target: 0 };
window.__game = g;

// ---- loading a track ----
const wait = () => new Promise(f => setTimeout(f, 0));
async function load(id, note = () => {}) {
  g.state = 'load'; def = getMap(id) || await loadTrack(id); cfg.track = id; save(); const th = THEMES[def.theme];
  if (world) { world.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); }); skyT.env.dispose(); skyT.sky.dispose(); }
  applyTheme(th); if (!U.uDetail.value) makeDetail(r); note(.12); await wait(); skyT = await makeSky(r, th, wait); note(.3);
  path = buildPath(def); road = buildRoad(path); col = new Collider(path, road); note(.4); await wait(); land = buildLand(path, def, th); note(.55); await wait(); world = buildWorld(path, road, def, th, land); note(.8); await wait();
  scene = new THREE.Scene(); scene.add(world.group); shS ??= new ShadowMap(4096, U.uShS, U.uMS); shC ??= new ShadowMap(1024, U.uShC, U.uMC); const hide = []; world.group.traverse(o => { if (o.userData.noShadow && o.visible) { hide.push(o); o.visible = false; } }); shS.fit(new THREE.Vector3(land.cx, 12, land.cz), land.half * 1.1, 900); shS.render(r, scene); hide.forEach(o => { o.visible = true; }); note(.88); await wait();
  scene.add(skyMesh()); makeCarViews(); fx = new Fx(scene); fx.flames.forEach(f => carV.root.add(f)); car = new Car(col, (x, z) => land.h(x, z)); pilot = new Autopilot(path, .92);
  g.def = def; g.car = car; g.fx = fx; g.cpFrac = path.cps.map(i => frac(i * path.DS)); g.rec = store.get('best2.' + def.id, null); g.best = g.rec?.t ?? null; g.pace = null; g.target = targetMedal(); paceSim = null; if (cfg.ghost) startPace(); note(1);
}
const frac = s => clamp((s - path.startI * path.DS) / ((path.finishI - path.startI) * path.DS), 0, 1);
const medalOf = t => { const i = def.medals.findIndex(m => t <= m); return i < 0 ? 4 : i; };
const targetMedal = () => { if (!g.best) return 3; const m = medalOf(g.best); return m === 0 ? 4 : m - 1; };
function makeCarViews() {
  if (carV) scene.remove(carV.root); carV = buildCar(cfg.livery); scene.add(carV.root); shScene = new THREE.Scene(); shScene.matrixWorldAutoUpdate = false;
  if (!ghostV) { ghostV = buildCar('ghost'); const m = ghostMaterial(); ghostV.root.traverse(o => { if (o.isMesh) { o.material = m; o.renderOrder = 70; } }); ghostV.mat = m; } ghostV.root.visible = false; scene.add(ghostV.root); if (fx) { fx.flames.forEach(f => carV.root.add(f)); }
}

// ---- ghosts: position + rotation every 1/20 s ----
let paceSim = null; const GR = 10; // physics steps per sample
function startPace() { const c = new Car(col, (x, z) => land.h(x, z)); place(c, path.startI); paceSim = { c, p: new Autopilot(path, .72), d: [], n: 0 }; }
function stepPace(ms) { const s = paceSim, t0 = performance.now(); if (!s) return; while (performance.now() - t0 < ms) { for (let k = 0; k < GR; k++) { if (s.n % GR === 0) snap(s.d, s.c); s.c.step(s.p.drive(s.c), path.pads); s.n++; } if (s.c.s >= path.finishI * 2 || s.n > 200 * 200) { if (s.n < 200 * 200) g.pace = { t: s.n * DT, d: s.d }; paceSim = null; return; } } }
const snap = (d, c) => { for (let i = 0; i < 3; i++) d.push(Math.round(c.p[i] * 100) / 100); for (let i = 0; i < 4; i++) d.push(Math.round(c.q[i] * 1e4) / 1e4); };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3();
function showGhost(t) { const G = cfg.ghost === 0 ? null : cfg.ghost === 1 && g.rec?.d ? g.rec : g.pace; g.ghostProg = null; if (!G) { ghostV.root.visible = false; return; } const f = Math.max(0, t) / (GR * DT), n = G.d.length / 7, i = Math.min(n - 2, f | 0), k = clamp(f - i, 0, 1), a = i * 7, b = a + 7, d = G.d; if (i < 0) return; ghostV.root.visible = true; va.fromArray(d, a).lerp(vb.fromArray(d, b), k); qa.fromArray(d, a + 3); qb.fromArray(d, b + 3); qa.slerp(qb, k); ghostV.root.position.copy(va); ghostV.root.quaternion.copy(qa); const dd = va.distanceTo(carV.root.position); ghostV.mat.uniforms.uFade.value = clamp((dd - 2) / 8, .12, 1); ghostV.wheels.forEach((w, j) => w.h.position.set(WHEELS[j][0], -.135, WHEELS[j][1])); let s = 0; const m = g.gs || (g.gs = { G: null }); if (m.G !== G) { m.G = G; m.s = []; let last = path.startI; for (let q = 0; q < n; q += 5) { let bd = 1e9, bi = last; for (let e = Math.max(0, last - 5); e < Math.min(path.N, last + 45); e++) { const o = path.S[e], D = (o.x - d[q * 7]) ** 2 + (o.y - d[q * 7 + 1]) ** 2 + (o.z - d[q * 7 + 2]) ** 2; if (D < bd) { bd = D; bi = e; } } last = bi; m.s.push(frac(bi * 2)); } } s = m.s[Math.min(m.s.length - 1, (f / 5) | 0)]; g.ghostProg = s; }

// ---- run control ----
const prev = { p: [0, 0, 0], q: [0, 0, 0, 1] }; let acc = 0, ctl = { steer: 0, gas: 0, brake: 0 };
function place(c, i, v) { const o = path.S[i]; c.s = o.s; c.reset([o.x, o.y, o.z], o.f, o.u, v); }
function syncPrev() { prev.p = car.p.slice(); prev.q = car.q.slice(); }
function startRun(first) { place(car, path.startI); syncPrev(); g.state = 'count'; g.count = first ? 3 : 1.5; g.lastBeep = 99; g.time = 0; g.cpDone = 0; g.splits = []; g.split = null; g.splitT = 0; g.goT = 0; g.rec2 = []; g.steps = 0; g.saved = null; g.savedT = 0; g.hint = null; g.lost = 0; g.maxV = 0; fx.clear(); acc = 0; camS.init = false; input.flush(); g.result = null; }
function respawn(standing) { const s = g.saved; if (!s) { startRun(false); return; } if (standing) place(car, s.i); else { car.reset([0, 0, 0], [0, 0, -1], [0, 1, 0]); Object.assign(car, structuredClone(s.state)); car.axes(); } syncPrev(); fx.breakMarks(); g.lost = 0; g.hint = null; camS.init = false; g.lastResp = g.time; snd.ui(1); }
function saveState(i) { const { p, v, q, w, steer, drift, driftDir, driftT, slip, speed, surf, rpm, gear, s, u, load } = car; g.saved = { i, state: structuredClone({ p, v, q, w, steer, drift, driftDir, driftT, slip, speed, surf, rpm, gear, s, u, load, boost: 0, air: 0, offroad: 0, flipped: 0 }) }; }
function passGate(k) {
  const last = k >= path.cps.length; g.cpDone = k + 1; g.splits.push(g.time); const ref = g.rec?.s?.[k]; g.split = { t: g.time, d: ref != null ? g.time - ref : null, n: last ? 'Finish' : `Checkpoint ${k + 1} of ${path.cps.length}` }; g.splitT = 2.6;
  if (!last) { saveState(path.cps[k]); snd.checkpoint(ref == null || g.time <= ref); input.tap('checkpoint'); return; }
  const t = g.time, m = medalOf(t), pb = g.best == null || t < g.best; g.result = { t, m, pb, d: g.best != null ? t - g.best : null, v: g.maxV }; if (pb) { g.rec = { t, s: g.splits, d: g.rec2 }; g.best = t; store.set('best2.' + def.id, g.rec); } g.target = targetMedal(); g.state = 'finish'; g.finT = 0; g.menuSel = 0; g.gs = null; snd.finish(3 - m); fx.confetti(path.S[path.finishI + 4], path.S[path.finishI].w / 2 + 1); input.tap('finish'); input.settle();
}
function step() {
  const racing = g.state === 'race'; let c = ctl; if (g.state === 'title') c = pilot.drive(car); else if (g.state === 'finish') c = { steer: ctl.steer * .5, gas: 0, brake: .75 };
  if (racing && g.steps % GR === 0) snap(g.rec2, car); const s0 = car.s; car.step(c, path.pads); if (g.state === 'finish') { car.v[0] *= 1 - 1.3 * DT; car.v[2] *= 1 - 1.3 * DT; } if (racing) { g.steps++; g.time = g.steps * DT; g.maxV = Math.max(g.maxV, car.speed); }
  // gates count only when driven through in order, on or above the road
  if (racing) { const k = g.cpDone, gi = k < path.cps.length ? path.cps[k] : path.finishI, o = path.S[gi], dx = car.p[0] - o.x, dy = car.p[1] - o.y, dz = car.p[2] - o.z, a = dx * o.f[0] + dy * o.f[1] + dz * o.f[2]; if (a >= 0 && a < 6 && Math.abs(dx * o.r[0] + dy * o.r[1] + dz * o.r[2]) < o.w / 2 + 2 && dy > -4 && dy < 12) passGate(k); }
  if (g.state === 'title' && (car.s >= path.finishI * 2 - 10 || car.offroad > 1 || car.p[1] < -2)) { place(car, path.startI); syncPrev(); fx.clear(); }
  if (car.impact > .08) { snd.hit(car.impact); if (racing && car.impact > .14) input.tap('hit', car.impact); fx.burst([car.p[0], car.p[1] - .1, car.p[2]], car.v, 16 * car.impact); if (car.impact > .12) camS.calm = 1; car.impact = 0; }
  if (car.landed > .1) { snd.land(car.landed); if (racing && car.landed > .2) input.tap('land', car.landed); fx.land(car.p, car.surf, car.landed); car.landed = 0; }
  if (car.padT) { car.padT = 0; snd.boost(car.boostK); input.tap('boost'); } void s0;
}
function watchLost(dt) { // off the road, upside down or in the sea
  const o = path.S[clamp(Math.round(car.s / 2), 0, path.N - 1)], wet = car.p[1] < 1.1 && land.h(car.p[0], car.p[2]) < .3, off = car.offroad > .6 || car.flipped > .6 || (car.p[1] < o.y - 9 && !o.loop && !o.gap) || wet;
  g.lost = off ? g.lost + dt : 0; g.hint = off ? (input.session ? 'Press A to go back to the checkpoint' : 'Press R to go back to the checkpoint') : g.time < 7 && !g.best && g.state === 'race' ? [1, 2, 3].includes(car.surf) ? 'Loose ground slides by itself, just steer' : (input.session ? 'Drift above 190 km/h: steer first, then hold the left trigger' : 'Drift above 190 km/h: steer first, then hold down') : null; if (g.lost > (wet ? .7 : 4)) respawn(true);
}

// ---- camera ----
const camS = { side: new THREE.Vector3(), init: false, y: 0, vy: 0, t: new THREE.Vector3(), d: new THREE.Vector3(), u: new THREE.Vector3(0, 1, 0), p: new THREE.Vector3(), fov: 70, calm: 0, h: 0 }; const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3(), mL = new THREE.Matrix4();
// The same three views as Trackmania: 1 is farther back and does not swing when the car slides, 2 is low and close and turns with the car, 3 sits at the front.
const CAMS = [{ n: '1 Steady', d: 6.9, h: 2.1, look: 1.1, fov: 66, nose: 0 }, { n: '2 Close', d: 5.4, h: 1.6, look: .95, fov: 70, nose: 1 }, { n: '3 Front', d: 0, h: .74, fov: 80 }];
const TRACK = 7, ACC = 6; // how quickly the view follows, and how fast its turning may build up (rad/s²)
function camera(dt, P, Q) {
  const C = CAMS[cfg.cam % CAMS.length], fwd = v1.set(0, 0, -1).applyQuaternion(Q), up = v2.set(0, 1, 0).applyQuaternion(Q), sp = car.speed; camS.calm = Math.max(0, camS.calm - dt / 1.4); // after a hit the camera turns slowly instead of whipping round with the car
  if (g.state === 'title') { // slow helicopter shots around the demo car
    const k = Math.floor(g.t / 9) % 4, t = (g.t % 9) / 9, a = [2.4, .7, -1.2, 3.5][k] + t * .55, d = [8, 11, 7, 16][k], h = [2.2, 4.5, 1.2, 7][k]; const base = Math.atan2(fwd.x, fwd.z); v3.set(P.x + Math.sin(base + a) * d, P.y + h, P.z + Math.cos(base + a) * d); v3.y = Math.max(v3.y, land.h(v3.x, v3.z) + 1.2); cam.position.copy(v3); cam.up.set(0, 1, 0); cam.lookAt(P.x, P.y + .4, P.z); cam.fov = 46; cam.updateProjectionMatrix(); camS.init = false; return;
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

// ---- per-frame view of the car ----
const spin = [0, 0, 0, 0]; let lean = 0, dive = 0, brakeL = 0;
function poseCar(dt, al) {
  const P = carV.root.position.set(lerp(prev.p[0], car.p[0], al), lerp(prev.p[1], car.p[1], al), lerp(prev.p[2], car.p[2], al)); qa.fromArray(prev.q); qb.fromArray(car.q); carV.root.quaternion.copy(qa.slerp(qb, al)); const sp = car.vf || 0, c = g.state === 'title' ? pilot.out : ctl;
  lean = lerp(lean, clamp(car.steer * Math.min(1, car.speed / 40) * .035 - car.slip * .03, -.06, .06), 1 - Math.exp(-9 * dt)); dive = lerp(dive, (car.throttle * -.012 + (c.brake > .3 && car.speed > 5 ? .022 : 0) - (car.boost > 0 ? .018 : 0)), 1 - Math.exp(-8 * dt)); carV.body.rotation.set(-dive, 0, lean); carV.root.children[1].rotation.copy(carV.body.rotation);
  carV.wheels.forEach((w, i) => { const y = -.52 + .385 + clamp(car.susp[i], -.1, .13); w.h.position.set(WHEELS[i][0], lerp(w.h.position.y, y, .5), WHEELS[i][1]); const lock = i >= 2 && c.brake > .6 && car.speed > 8; spin[i] += lock ? 0 : (sp + (i >= 2 && car.throttle && car.speed < 18 ? 14 : 0)) * dt / .39; w.m.rotation.x = -spin[i]; w.h.rotation.y = i < 2 ? -clamp(car.steer * .42 * (1 - Math.min(.6, car.speed / 140)) + (car.drift ? car.slip * .8 : 0), -.6, .6) : 0; });
  brakeL = lerp(brakeL, c.brake > .1 ? 1 : 0, .4); carV.brake.value = brakeL; U.uCar.value.copy(P); const k = car.boost > 0 ? 1 : 0; U.uCarGlow.value.set(k * .9, k * (car.boostK > 1 ? .25 : .5), k * .1);
  const b = fx.blob, n = v1.set(...car.n), hgt = car.grounded ? 0 : 1; b.position.copy(P).addScaledVector(n, -.5); b.scale.set(2.5, 5, 1); v2.set(0, 0, 1).applyQuaternion(carV.root.quaternion); v2.addScaledVector(n, -v2.dot(n)).normalize(); v3.crossVectors(v2, n).negate(); mL.makeBasis(v3, v2.clone().negate(), n); b.quaternion.setFromRotationMatrix(mL); b.visible = !hgt; return P;
}

// ---- menus ----
const pct = v => v + '%'; const adj = (k, d, a, b, s = 1) => { cfg[k] = clamp(Math.round((cfg[k] + d * s) * 100) / 100, a, b); save(); };
const inVR = () => !!tv.session;
const PAGES = {
  main: () => [{ label: 'Race', go: () => startRun(true) }, { label: 'Track', value: def.name, adj: d => switchTrack(d) }, ...(getMap(cfg.track) ? [{ label: g.sure ? 'Press again to remove it' : 'Remove this map', go: dropMap }] : []), { label: 'Settings', go: () => { g.page = 'settings'; g.menuSel = 0; } }, { label: 'Controls', go: () => { g.page = 'controls'; g.menuSel = 0; } }, ...(inVR() ? [{ label: 'Leave headset view', go: () => tv.session?.end() }] : [])],
  settings: () => [
    { label: 'Camera', value: CAMS[cfg.cam].n, adj: d => { cfg.cam = (cfg.cam + d + CAMS.length) % CAMS.length; save(); } },
    { label: 'Ghost', value: ['Off', 'Your best run', 'Pace car'][cfg.ghost], adj: d => { cfg.ghost = (cfg.ghost + d + 3) % 3; save(); if (cfg.ghost && !g.pace && !paceSim) startPace(); } },
    { label: 'Steering', value: pct(cfg.sens), adj: d => { adj('sens', d, 50, 150, 10); input.sens = cfg.sens / 100; } },
    { label: 'Car colour', value: cfg.livery[0].toUpperCase() + cfg.livery.slice(1), adj: d => { const L = Object.keys(LIVERIES).filter(x => x !== 'ghost'); cfg.livery = L[(L.indexOf(cfg.livery) + d + L.length) % L.length]; save(); makeCarViews(); } },
    { label: 'Music', value: pct(cfg.music), adj: d => { adj('music', d, 0, 100, 5); snd.setVol('music', cfg.music / 100); } }, { label: 'Sound effects', value: pct(cfg.sfx), adj: d => { adj('sfx', d, 0, 100, 5); snd.setVol('sfx', cfg.sfx / 100); } },
    ...(inVR() ? [{ label: 'Vibration', value: cfg.haptic ? pct(cfg.haptic) : 'Off', adj: d => { adj('haptic', d, 0, 100, 25); input.haptic = cfg.haptic / 100; } }, { label: 'Screen size', value: cfg.size.toFixed(1) + ' m', adj: d => { adj('size', d, 1, 8, .2); tv.size = cfg.size; tv.place(); } }, { label: 'Screen distance', value: cfg.dist.toFixed(1) + ' m', adj: d => { adj('dist', d, .6, 9, .2); tv.dist = cfg.dist; tv.place(); } }, { label: 'Centre screen on me', go: () => { cfg.lift = tv.lift = 0; save(); g.recenter = true; } }] : []),
    { label: 'Back', go: () => { g.page = g.pausedPage || 'main'; g.menuSel = 0; } }],
  controls: () => [{ label: 'Back', go: () => { g.page = g.pausedPage || 'main'; g.menuSel = 0; } }],
  pause: () => [{ label: 'Resume', go: resume }, { label: 'Restart', go: () => { g.pausedPage = null; startRun(false); } }, { label: 'Settings', go: () => { g.page = 'settings'; g.menuSel = 0; } }, { label: 'Controls', go: () => { g.page = 'controls'; g.menuSel = 0; } }, { label: 'Quit to title', go: toTitle }],
  finish: () => [{ label: 'Race again', go: () => startRun(false) }, { label: 'Quit to title', go: toTitle }],
};
function pause() { if (g.state !== 'race' && g.state !== 'count') return; g.resumeTo = g.state; g.state = 'pause'; g.page = g.pausedPage = 'pause'; g.menuSel = 0; input.settle(); }
function resume() { g.state = g.resumeTo; g.pausedPage = null; input.flush(); }
function toTitle() { g.state = 'title'; g.page = 'main'; g.pausedPage = null; g.menuSel = 0; place(car, path.startI); syncPrev(); fx.clear(); ghostV.root.visible = false; g.t = 0; }
async function openTrack(id, row = 1) { g.loadP = 0; g.sure = false; await load(id, p => { g.loadP = p; }); toTitle(); g.menuSel = row; }
const switchTrack = d => { const T = allTracks(); return openTrack(T[(T.indexOf(cfg.track) + d + T.length) % T.length]); };
function dropMap() { if (!g.sure) { g.sure = true; return; } const id = cfg.track; try { localStorage.removeItem('driftline.best2.' + id); removeMap(id); } catch { /* storage is off */ } openTrack(TRACKS[0]); }
const uiTick = k => { snd.ui(k); input.tap('tick'); };
function menus() {
  const L = PAGES[g.state === 'finish' ? 'finish' : g.page](), n = L.length; if (input.take('up')) { g.menuSel = (g.menuSel + n - 1) % n; uiTick(0); } if (input.take('down')) { g.menuSel = (g.menuSel + 1) % n; uiTick(0); } g.menuSel = clamp(g.menuSel, 0, n - 1); const it = L[g.menuSel], ok = input.take('ok') | input.take('trig'), lf = input.take('left'), rt = input.take('right');
  if (it.adj && (lf || rt || ok)) { it.adj(lf ? -1 : 1); uiTick(1); } else if (ok && it.go) { uiTick(1); it.go(); } else if (input.take('back') | input.take('menu')) { if (g.state === 'pause' && g.page === 'pause') resume(); else if (g.page !== 'main' && g.state !== 'finish') { g.page = g.pausedPage || 'main'; g.menuSel = 0; } } input.take('restart'); input.take('respawn'); input.take('cam');
  return L;
}
// a mouse, a finger or a controller's pointer can press menu rows in the window
function point(e) {
  if (tv.session || !$('intro').hidden) return; const b = canvas.getBoundingClientRect(), k = Math.min(b.width / W, b.height / H), x = (e.clientX - b.left - (b.width - W * k) / 2) / k, y = (e.clientY - b.top - (b.height - H * k) / 2) / k;
  const i = menuAt(x, y); if (i >= 0) { g.menuSel = i; input.pressed.add('ok'); }
}
const HELP = () => inVR() ? [['Left stick', 'Steer'], ['Right stick up, or right trigger', 'Accelerate'], ['Right stick down, or left trigger', 'Brake'], ['Tap brake while turning', 'Drift. On tarmac this needs 190 km/h'], ['A', 'Back to checkpoint. Press twice to start from standstill'], ['B', 'Restart the run'], ['X', 'Change camera'], ['Y', 'Pause'], ['Hold a grip while paused', 'Move the screen. Stick: distance and size']] : [['Left and right arrows', 'Steer'], ['Up arrow', 'Accelerate'], ['Down arrow or Shift', 'Brake'], ['Tap brake while turning', 'Drift. On tarmac this needs 190 km/h'], ['R', 'Back to checkpoint. Press twice to start from standstill'], ['Backspace', 'Restart the run'], ['C', 'Change camera'], ['Escape', 'Pause']];
function drawUi() {
  const h = hud, P = PAL; h.begin(); clearMenu(); if (!tv.session && !$('intro').hidden) return; post.u.dim.value = lerp(post.u.dim.value, g.state === 'pause' || (g.state === 'title' && g.page !== 'main') ? .5 : 0, .2);
  if (g.state === 'load') { h.text('Building track', 960, 520, 72, { f: 0, al: 'c' }); h.rect(660, 560, 600, 12, P.white, .2, 6); h.rect(660, 560, Math.max(12, 600 * (g.loadP || 0)), 12, P.hot, 1, 6); return; }
  if (g.state === 'race' || g.state === 'count' || g.state === 'pause') raceHud(h, g);
  if (g.state === 'title') {
    if (g.page === 'main') { h.text('DRIFTLINE', 110, 292, 210, { f: 0 }); h.rect(118, 320, 470, 12, P.hot, 1, 0, .2); h.text(def.name, 112, 402, 64, { f: 0 }); h.text(def.blurb, 114, 450, 40, { c: P.white, a: .92 }); menu(h, PAGES.main(), g.menuSel, 110, 520, 560); const y = 948; let x = 112; def.medals.map((m, i) => [m, i]).reverse().forEach(([m, i]) => { h.rect(x, y, 30, 30, MEDAL[i][1], 1, 15); x += 42; x += h.text(fmt(m), x, y + 28, 38, { mono: 1 }) + 34; }); if (g.best) h.text('Your best  ' + fmt(g.best), 112, 1030, 44, { f: 0, c: P.yel }); }
  }
  if ((g.state === 'title' || g.state === 'pause') && g.page !== 'main') {
    const L = PAGES[g.page](), H = g.page === 'controls' ? 304 + HELP().length * 72 : 190 + L.length * 74, w = g.page === 'controls' ? 1600 : 860, x = 960 - w / 2, y = 540 - H / 2; panel(h, x, y, w, H); h.text({ settings: 'Settings', controls: 'Controls', pause: 'Paused' }[g.page], x + 54, y + 92, 84, { f: 0 }); if (g.page === 'controls') { HELP().forEach(([a, b], i) => { h.text(a, x + 56, y + 176 + i * 72, 42, { c: P.yel }); h.text(b, x + 610, y + 176 + i * 72, 42); }); menu(h, L, g.menuSel, x + 48, y + H - 100, 360); } else menu(h, L, g.menuSel, x + 48, y + 132, w - 106);
  }
  if (g.state === 'finish' && g.finT > .7) { const R = g.result, x = 1080, y = 200, a = MEDAL[R.m]; panel(h, x, y, 740, 660); h.text('Finish', x + 54, y + 98, 90, { f: 0 }); h.text(fmt(R.t), x + 52, y + 236, 142, { f: 0, mono: 1 }); if (R.pb) h.text(R.d == null ? 'First time set' : 'New best  ' + fmt(R.d, 1), x + 56, y + 296, 46, { c: P.good }); else h.text(fmt(R.d, 1) + ' to your best', x + 56, y + 296, 46, { c: P.bad }); h.rect(x + 56, y + 328, 64, 64, a[1], 1, 32); h.rect(x + 66, y + 338, 44, 44, P.ink, .25, 22); h.text(R.m < 4 ? a[0] + ' medal' : 'No medal yet', x + 142, y + 378, 56, { f: 0 }); h.text(R.m > 0 ? `${MEDAL[R.m - 1][0]} is ${fmt(def.medals[R.m - 1])}` : `Top speed ${Math.round(R.v * 3.6)} km/h`, x + 56, y + 446, 42, { c: P.dim }); menu(h, PAGES.finish(), g.menuSel, x + 48, y + 486, 630); }
  if (inVR() && (g.state === 'title' || g.state === 'pause' || (g.state === 'finish' && g.finT > .9)) && (tv.held || g.page === 'main' || g.page === 'pause' || g.state === 'finish')) {
    const t = tv.held ? 'Stick up or down: distance.  Left or right: size.' : 'Hold a grip button to move this screen', wd = h.width(t, 40) + 56; h.rect(960 - wd / 2, 984, wd, 64, tv.held ? P.hot : P.ink, .8, 12); h.text(t, 960, 1029, 40, { al: 'c' });
  }
}

// ---- frame ----
const perf = { last: 0, avg: 0, n: 0, good: 0 };
function frame(now, xf) {
  let dt = clamp((now - (perf.last || now)) / 1000, 0, .1); perf.last = now; if (g.fixedDt) dt = g.fixedDt; g.t += dt; const raw = input.read();
  if (g.state !== 'load') {
    ctl = raw; if (g.state === 'title' || g.state === 'pause' || (g.state === 'finish' && g.finT > .9)) { if (tv.held) input.settle(); menus(); }
    if (g.state === 'race' || g.state === 'count') { if (input.take('menu')) pause(); if (input.take('cam')) { cfg.cam = (cfg.cam + 1) % CAMS.length; save(); camS.init = false; } if (input.take('restart')) startRun(false); if (g.state === 'race' && input.take('respawn')) respawn(g.time - (g.lastResp ?? -9) < 1.2); if (g.bot) ctl = typeof g.bot === 'function' ? g.bot(car, pilot, g) : pilot.drive(car); }
    if (g.state !== 'race' && g.state !== 'count') input.flush(); else ['ok', 'back', 'trig', 'up', 'down', 'left', 'right', 'respawn'].forEach(k => input.take(k));
    if (g.state === 'finish') g.finT += dt; g.splitT -= dt; g.goT -= dt;
    if (g.state === 'count') { g.count -= dt; const n = Math.ceil(g.count); if (n < g.lastBeep && n > 0) { snd.beep(false); input.tap('count'); g.lastBeep = n; } if (g.count <= 0) { g.count = null; g.state = 'race'; g.goT = .8; snd.beep(true); input.tap('go'); } else { car.gas = ctl.gas; car.rpm += (.2 + .75 * ctl.gas - car.rpm) * Math.min(1, dt * 9); car.throttle = ctl.gas; } }
    const run = g.state === 'race' || g.state === 'title' || g.state === 'finish'; if (run) { acc += dt; let n = 0; while (acc >= DT && n++ < 24) { syncPrev(); step(); acc -= DT; } if (n >= 24) acc = 0; } if (g.state === 'race') { watchLost(dt); g.progress = frac(car.s); }
    else if (g.state === 'count') g.progress = 0;
    const al = run ? clamp(acc / DT, 0, 1) : 1, P = poseCar(run ? dt : 0, al); if (g.state === 'race' || g.state === 'count') showGhost(g.time); else if (g.state !== 'pause') ghostV.root.visible = false;
    if (g.state !== 'pause') camera(dt, P, carV.root.quaternion); carV.root.visible = cfg.cam !== 2 || g.state === 'title' || g.state === 'finish'; if (run) { fx.drive(car, dt); if (g.state === 'race' && car.drift && !g.wasDrift) input.tap('drift'); g.wasDrift = car.drift; } fx.update(run ? dt : 0, run ? car.boost : 0, car.boostK);
    snd.car(car, g.state === 'race' || g.state === 'count' || g.state === 'finish'); snd.music(g.state === 'race' ? clamp(car.speed / 90, .15, 1) : .2); stepPace(g.state === 'title' ? 3 : g.state === 'count' ? 1.5 : .7);
    U.uTime.value = g.t; cam.updateMatrixWorld(); world.update(cam.position, g.t);
    r.info.reset(); const keep = scene.children.indexOf(carV.root); void keep; shC.fit(P, 4.2, 14); shScene.add(carV.root); carV.root.updateMatrixWorld(true); fx.flames.forEach(f => { f.userData.v = f.visible; f.visible = false; }); shC.render(r, shScene); fx.flames.forEach(f => { f.visible = f.userData.v; }); scene.add(carV.root);
    const sp = clamp((car.speed - 55) / 70, 0, 1); post.u.blur.value = g.state === 'race' ? sp * .07 + (car.boost > 0 ? .03 : 0) : 0; post.begin(); r.render(scene, cam); post.end(out);
  } else { r.setRenderTarget(out); r.clear(); }
  if (hud) { drawUi(); hud.draw(r, out); }
  if (xf) { if (g.recenter) { tv.recenter(xf); g.recenter = false; } const ev = tv.grab(xf, dt, g.state === 'title' || g.state === 'pause' || (g.state === 'finish' && g.finT > .9)); if (ev) { input.tap('grab'); input.settle(); if (ev === 'drop') { cfg.size = Math.round(tv.size * 100) / 100; cfg.dist = Math.round(tv.dist * 100) / 100; cfg.lift = tv.lift; save(); } } tv.present(xf, out); tune(dt); } else toCanvas();
}
function toCanvas() { const w = canvas.width, h = canvas.height, s = Math.min(w / W, h / H), x = (w - W * s) / 2, y = (h - H * s) / 2; r.setRenderTarget(null); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, r.properties.get(out).__webglFramebuffer); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.blitFramebuffer(0, 0, W, H, x, y, x + W * s, y + H * s, gl.COLOR_BUFFER_BIT, gl.LINEAR); r.resetState(); }
// keep the headset at full rate: shrink the 3D picture a little when frames run long, grow it back when there is room
function tune(dt) { perf.avg += dt; if (++perf.n < 45) return; const ms = perf.avg / perf.n * 1000, want = 1000 / (tv.hz || 72); perf.avg = perf.n = 0; if (ms > want * 1.12) { post.scale = Math.max(.6, post.scale - .08); perf.good = 0; perf.cap = post.scale + .04; } else if (++perf.good > 12 && post.scale < 1) { post.scale = Math.min(1, post.scale + .04, (perf.cap ?? 1) + (perf.good > 60 ? .1 : 0)); perf.good = perf.good > 60 ? 0 : 6; } }
function size() { const d = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(innerWidth * d); canvas.height = Math.round(innerHeight * d); }
let raf = 0; const loop = t => { if (tv.session) return; raf = requestAnimationFrame(loop); if (!g.manual) frame(t); };

const showReport = () => { $('report').hidden = false; $('log').textContent = report.text(); $('send').href = report.link(); };
let entering = false;
async function enter(mode) {
  if (entering || tv.session) return; entering = true; const say = t => { $('status').textContent = t; }; let stage = '', drawn = 0, bad = 0, lastX = 0, err = null, s = null;
  // if no picture shows up, leave the headset view and say where it stopped
  const dog = setTimeout(() => { if (drawn) return; err ??= new Error('nothing was drawn'); report.log('STUCK while', stage); say(`The headset view got stuck while ${stage}. Try the other button, or reload the page.`); entering = false; s?.end().catch(() => {}); }, 12000);
  try {
    snd.start();
    s = await tv.enter(mode, W, H, () => { clearTimeout(dog); entering = false; report.log('left the headset view after', drawn, 'pictures'); showReport(); input.session = null; pause(); document.body.classList.remove('xr'); $('intro').hidden = false; if (err) say(`The headset view stopped while ${stage}: ${err.message}`); else say(''); perf.last = 0; post.scale = 1; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); }, t => { stage = t; report.log('start:', t); say('Starting: ' + t); });
    input.session = s; cancelAnimationFrame(raf); perf.last = 0; if (g.state === 'title') g.menuSel = 0;
    const xl = (t, f) => {
      if (tv.session !== s) return; s.requestAnimationFrame(xl);
      const c0 = performance.now(), d = lastX ? (t - lastX) / 1000 : 0; lastX = t;
      try { frame(t, f); report.tick(d, performance.now() - c0, () => `${g.state}, screen ${tv.layer ? 'layer' : 'drawn'}, ${tv.hz} Hz, detail ${post.scale.toFixed(2)}`); if (++drawn === 1) { report.log('first picture', { mode, visible: s.visibilityState, inputs: s.inputSources.length }); stage = 'playing'; clearTimeout(dog); document.body.classList.add('xr'); $('intro').hidden = true; } if (drawn === 3) g.recenter = true; if (drawn === 30) tv.setRate(); bad = 0; }
      catch (e) { console.error(e); if (bad < 3) report.log('ERROR in picture', e); err = e; if (tv.layer) { try { tv.useBase(s); } catch (e2) { err = e2; } } else if (++bad > 10) s.end().catch(() => {}); }
    };
    s.requestAnimationFrame(xl); s.addEventListener('visibilitychange', () => { if (s.visibilityState !== 'visible') pause(); });
  } catch (e) { clearTimeout(dog); entering = false; console.warn(e); report.log('ERROR while', stage, e); showReport(); say(`The headset view could not start while ${stage}: ${e.message}`); if (!tv.session) { cancelAnimationFrame(raf); perf.last = 0; raf = requestAnimationFrame(loop); } }
}
async function boot() {
  size(); addEventListener('resize', size); canvas.addEventListener('pointerdown', point); await Promise.all(['italic 800 40px "Barlow Condensed"', '600 40px "Barlow Condensed"'].map(f => document.fonts.load(f).catch(() => {}))); hud = new Hud(); const bar = $('bar'); await load(cfg.track, p => { g.loadP = p; bar.style.width = p * 100 + '%'; }); toTitle(); $('load').hidden = true; $('go').hidden = false;
  const s = await TV.support(); report.log('headset support', s, 'layers', typeof XRWebGLBinding !== 'undefined'); if (s.ar || s.vr) showReport(); $('room').hidden = !s.ar; $('dark').hidden = !s.vr; $('flat').hidden = s.ar || s.vr; // in a headset the joysticks only reach the game in the headset view
  $('status').textContent = s.ar || s.vr ? '' : 'Open this page in the Meta Quest browser to play on the big screen with your controllers.';
  $('room').onclick = () => enter('immersive-ar'); $('dark').onclick = () => enter('immersive-vr'); $('flat').onclick = () => { snd.start(); $('intro').hidden = true; canvas.focus(); input.flush(); }; 
  const file = $('file'), say = t => { $('status').textContent = t; }; $('map').onclick = () => file.click();
  file.onchange = async () => { const f = file.files[0]; file.value = ''; if (!f || g.adding) return; g.adding = true; const B = [...document.querySelectorAll('#go button')]; B.forEach(b => { b.disabled = true; }); try { const a = await addMap(f, say); report.log('map file', a.note); if (a.ok) { say('Building the track'); await openTrack(a.id); } say(a.text); } catch (e) { report.log('ERROR with a map file', e); say('Something went wrong with this map: ' + e.message); } B.forEach(b => { b.disabled = false; }); g.adding = false; };
  raf = requestAnimationFrame(loop); g.ready = true; report.log('ready');
}
Object.assign(g, { frame, input, cfg, store, api: { cam, startRun, enter, pause, get car() { return car; }, post, tv, r, out, get path() { return path; } } });
boot().catch(e => { console.error(e); report.log('ERROR while loading', e); showReport(); $('status').textContent = 'Something failed while loading: ' + e.message; });
