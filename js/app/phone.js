// Playing outside the headset on a phone or tablet: the touch controls, full screen, keeping the screen awake, and starting with a paired gamepad.
import * as report from '../report.js';
import { $, canvas, cfg, g, input, save, snd } from './core.js';
import { pause, point } from './pages.js';

// Phones that can show things in the room also say they support a headset view, so the browser's name has to decide.
export const isPhone = matchMedia('(pointer: coarse)').matches && !/OculusBrowser|Quest|\bVR\b|Pico|Wolvic/i.test(navigator.userAgent);
// How to steer (arrows, slide, tilt) and who holds the gas (auto, pedal), as phone racing games offer it. Arrows with automatic gas is
// what GRID Autosport's touch mode does, and Asphalt steers by pressing the left or right side too.
cfg.touch ??= 'arrows'; cfg.gas ??= 'auto';
const REACH = 58, FULL = 24, box = $('touch'), knob = $('knob'), bar = $('steer'), arrows = [$('left'), $('right')], pedals = { gas: $('gas'), brake: $('brake') }, held = new Map(); // held: finger -> what it does. FULL: degrees of tilt for full lock
const curve = d => { const a = Math.max(0, Math.abs(d) - .06) / .94; return Math.sign(d) * Math.min(1, a ** 1.35 * input.sens); }, mid = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; };
let tilt = 0, tilting = false, braked = 0;

// The whole left half steers and the whole right half works the pedals, so a thumb never has to hit a button exactly.
function steer() {
  const f = [...held.values()].find(q => q.steer); let on = 0;
  if (cfg.touch === 'slide') { if (f) { f.mid = Math.max(f.x - REACH, Math.min(f.x + REACH, f.mid)); on = curve((f.x - f.mid) / REACH); knob.style.transform = `translateX(${f.x - f.mid}px)`; } else knob.style.transform = ''; bar.classList.toggle('on', !!f); }
  else if (cfg.touch === 'tilt') on = curve(tilt / FULL);
  else { if (f) on = f.x < (mid(arrows[0]) + mid(arrows[1])) / 2 ? -1 : 1; arrows.forEach((a, k) => a.classList.toggle('on', on === (k ? 1 : -1))); }
  input.touch.steer = on;
}
function pedal() {
  const F = [...held.values()].filter(q => !q.steer), auto = cfg.gas === 'auto'; let gas = 0, brake = 0;
  if (auto) brake = F.length ? 1 : 0; else { const a = mid(pedals.brake), b = mid(pedals.gas); for (const f of F) { const k = (f.x - a) / (b - a); if (k < .62) brake = 1; if (k > .38) gas = 1; } } // a thumb between the two presses both
  // automatic gas lets go for a real stop, but stays on through a drift, where the brake only starts the slide
  braked = brake ? braked || performance.now() : 0; if (auto) gas = brake && !g.car?.drift && performance.now() - braked > 250 ? 0 : 1;
  input.touch.gas = gas; input.touch.brake = brake; pedals.gas.classList.toggle('on', !!gas); pedals.brake.classList.toggle('on', !!brake);
}
function letGo() { held.clear(); braked = 0; steer(); pedal(); Object.assign(input.touch, { steer: 0, gas: 0, brake: 0 }); }
const down = e => {
  e.preventDefault(); input.mode = 'touch'; const b = e.target.closest('[data-key]'); if (b) { input.pressed.add(b.dataset.key); input.tap('tick'); return; }
  const left = e.clientX < innerWidth / 2; if (left && (cfg.touch === 'tilt' || [...held.values()].some(o => o.steer))) return; try { box.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ }
  held.set(e.pointerId, { x: e.clientX, mid: e.clientX, steer: left }); if (left && cfg.touch === 'slide') { const r = box.getBoundingClientRect(); bar.style.left = Math.max(90, e.clientX - r.left) + 'px'; } if (left) steer(); else { pedal(); input.tap('tick'); }
};
const move = e => { const f = held.get(e.pointerId); if (!f) return; f.x = e.clientX; if (f.steer) steer(); else pedal(); };
const up = e => { const f = held.get(e.pointerId); if (!f) return; held.delete(e.pointerId); if (f.steer) steer(); else pedal(); };

// tilting: how far the phone is turned like a wheel, whatever angle it is held at. iPhones ask the player first, and only on a touch.
const onTilt = e => { if (e.beta == null) return; const way = screen.orientation?.angle ?? window.orientation ?? 90; tilt = Math.asin(Math.sin(e.beta * Math.PI / 180)) * 180 / Math.PI * (way === 90 ? 1 : -1); };
async function askTilt() {
  if (cfg.touch !== 'tilt' || tilting) return; tilting = true;
  try { const ask = window.DeviceOrientationEvent?.requestPermission; if (ask && await ask.call(DeviceOrientationEvent) !== 'granted') throw new Error('not allowed'); addEventListener('deviceorientation', onTilt); } catch (e) { report.log('tilt', e); cfg.touch = 'arrows'; save(); tilting = false; }
}
const pick = (k, L) => d => { cfg[k] = L[(L.indexOf(cfg[k]) + d + L.length) % L.length]; save(); };
export const touchRows = () => [{ label: 'Steering', value: { arrows: 'Arrows', slide: 'Slide', tilt: 'Tilt the phone' }[cfg.touch], adj: pick('touch', ['arrows', 'slide', 'tilt']) }, { label: 'Gas', value: cfg.gas === 'auto' ? 'Automatic' : 'Pedal', adj: pick('gas', ['auto', 'pedal']) }];

// Safari on iPhones has no full screen for pages (WebKit bug 206854, still open), but puts its bars away when a page scrolls. So the
// page gets room to scroll and one swipe up is asked for. Everything on it is position:fixed, so nothing else moves.
const tuck = $('tuck'), tall = $('tall'), noFull = isPhone && !document.documentElement.requestFullscreen && !document.documentElement.webkitRequestFullscreen && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches;
const bars = () => tall.offsetHeight - innerHeight > 24; let asking = false, skip = false, mine = false, moved = 0;
function askSwipe(on) { asking = on; tuck.hidden = !on; if (on) { tuck.classList.remove('stuck'); moved = 0; scrollTo(0, 0); mine = g.state === 'race' || g.state === 'count'; if (mine) pause(); report.log('asking for a swipe', innerWidth + 'x' + innerHeight, 'of', tall.offsetHeight); } else { report.log('swipe', bars() ? 'did not hide the bars' : 'hid the bars', innerHeight); if (mine && g.state === 'pause' && g.page === 'pause') input.pressed.add('menu'); mine = false; } }
function swipe(inGame) {
  if (!noFull || skip) return; const want = inGame && !upright() && bars(), live = g.state === 'race' || g.state === 'count';
  if (!asking) { if (want && g.state !== 'load' && !(live && g.time > 0)) askSwipe(true); } else if (!want) askSwipe(false); else if (moved && performance.now() - moved > 1200) tuck.classList.add('stuck');
}

// menus: a finger presses when it lifts, so that sliding can scroll the tracks
let tap = null;
function menuDown(e) { if (e.pointerType !== 'touch') { point(e); return; } input.mode = 'touch'; tap = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.clientY, slid: false }; }
function menuMove(e) { if (tap?.id !== e.pointerId) return; if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 14) tap.slid = true; if (tap.slid && g.page === 'tracks' && Math.abs(e.clientY - tap.at) > 60) { input.pressed.add(e.clientY < tap.at ? 'down' : 'up'); tap.at = e.clientY; } }
function menuUp(e) { if (tap?.id !== e.pointerId) return; const t = tap; tap = null; if (!t.slid) point(e); }

let lock = null, shown = null, pads = 0;
async function awake(on) { try { if (on && !lock) { lock = 'asking'; lock = await navigator.wakeLock?.request('screen') ?? null; lock?.addEventListener('release', () => { lock = null; }); } else if (!on && lock?.release) { const l = lock; lock = null; await l.release(); } } catch { lock = null; } }

// when the game takes over: fill the phone's screen and turn it sideways, where the browser allows that (iPhones don't)
export async function fill() { if (!isPhone) return; try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* the player turns the phone */ } }

const upright = () => isPhone && innerHeight > innerWidth;
export function watch() { // once per picture
  const inGame = $('intro').hidden, live = inGame && (g.state === 'race' || g.state === 'count');
  if (inGame && upright() && live) pause();
  const show = live && input.mode === 'touch' && !upright(); if (show !== shown) { shown = show; box.hidden = !show; box.dataset.steer = cfg.touch; box.dataset.gas = cfg.gas; letGo(); } if (show) { steer(); pedal(); } swipe(inGame); $('turn').hidden = !(inGame && upright());
  if (!inGame) { // the page before the game: a gamepad's bottom button presses Race
    input.nav.k = '0,0'; if (input.mode === 'pad' && input.pressed.has('ok') && !document.querySelector('dialog[open]') && !$('go').hidden && !$('flat').disabled) $('flat').click(); if (input.mode === 'pad') input.flush();
  }
  const n = input.pads().length; if (n !== pads) { if (n < pads && input.mode === 'pad') { pause(); if (isPhone) input.mode = 'touch'; } pads = n; padNote(); }
}
// the controller button on the start page: there on phones and with a controller, marked when its buttons have to be set up first
export function padNote() { const p = input.pads()[0], b = $('padset'), todo = !!p && p.mapping !== 'standard' && !input.layouts[p.id], say = todo ? 'Set up the buttons of your controller' : 'Controller'; b.hidden = !p && !isPhone; b.classList.toggle('new', todo); b.setAttribute('aria-label', say); b.title = say; if (p) report.log('controller', p.id, p.mapping || 'no standard layout', p.buttons.length + ' buttons', p.axes.length + ' axes'); }

export function setupPhone() {
  document.body.classList.toggle('phone', isPhone); if (isPhone) input.mode = 'touch'; input.buzz = isPhone && !!navigator.vibrate; padNote();
  box.addEventListener('pointerdown', down); box.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(k, up);
  canvas.addEventListener('pointerdown', menuDown); canvas.addEventListener('pointermove', menuMove); canvas.addEventListener('pointerup', menuUp); canvas.addEventListener('pointercancel', () => { tap = null; });
  for (const k of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick']) for (const el of [box, canvas]) el.addEventListener(k, e => { if (isPhone) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchend', askTilt); $('noswipe').onclick = () => { skip = true; askSwipe(false); }; addEventListener('scroll', () => { if (asking && scrollY > 60) moved = performance.now(); }, { passive: true }); document.documentElement.classList.toggle('scrolls', noFull);
  // phones cut the sound off after a call or a trip to another app: any touch or key brings it back
  for (const k of ['pointerup', 'keydown']) addEventListener(k, () => { if (snd.c && snd.c.state !== 'running') snd.c.resume().catch(() => {}); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); if (!input.session) pause(); snd.c && !input.session && snd.c.suspend().catch(() => {}); lock = null; } else { snd.c?.resume().catch(() => {}); if (isPhone && $('intro').hidden) awake(true); } });
  if (isPhone) report.log('phone', innerWidth + 'x' + innerHeight, 'at', devicePixelRatio, 'camera', cfg.cam);
}
export const playing = on => { if (isPhone) awake(on); };
