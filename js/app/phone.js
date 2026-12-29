// Playing outside the headset on a phone or tablet: the touch controls, full screen, keeping the screen awake, and starting with a paired gamepad.
import { isPhone } from '../quality.js';
import * as report from '../report.js';
import { $, canvas, cfg, g, input, save, snd } from './core.js';
import { nextTo, things } from './laptop.js';
import { pause, point } from './pages.js';

export { isPhone };
// How to steer: a joystick, as on a console, or arrows or tilting for who prefers those. The gas is always the player's own (Charitra: easing off it is part of driving).
cfg.by ??= 'stick'; delete cfg.touch; delete cfg.gas;
const REACH = 50, FULL = 24, box = $('touch'), knob = $('knob'), base = $('steer'), arrows = [$('left'), $('right')], pedals = { gas: $('gas'), brake: $('brake') }, held = new Map(); // held: finger -> what it does. FULL: degrees of tilt for full lock
const curve = d => { const a = Math.max(0, Math.abs(d) - .08) / .86; return Math.sign(d) * input.bend(a); }, mid = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; };
let tilt = 0, tilting = false;

// The whole left half steers and the whole right half works the pedals, so a thumb never has to hit a button exactly.
function steer() {
  const f = [...held.values()].find(q => q.steer); let on = 0;
  if (cfg.by === 'stick') { // the stick's middle is where the thumb went down, and comes along when the thumb goes too far; only left and right steer
    let dx = 0, dy = 0; if (f) { dx = f.x - f.ox; dy = f.y - f.oy; const l = Math.hypot(dx, dy); if (l > REACH) { f.ox += dx * (1 - REACH / l); f.oy += dy * (1 - REACH / l); dx *= REACH / l; dy *= REACH / l; } const r = box.getBoundingClientRect(); base.style.left = f.ox - r.left + 'px'; base.style.top = f.oy - r.top + 'px'; on = curve(dx / REACH); } else base.style.left = base.style.top = '';
    knob.style.transform = `translate(${dx}px,${dy}px)`; base.classList.toggle('on', !!f);
  } else if (cfg.by === 'tilt') on = curve(tilt / FULL);
  else { if (f) on = f.x < (mid(arrows[0]) + mid(arrows[1])) / 2 ? -1 : 1; arrows.forEach((a, k) => a.classList.toggle('on', on === (k ? 1 : -1))); }
  input.touch.steer = on;
}
function pedal() {
  let gas = 0, brake = 0; const a = mid(pedals.brake), b = mid(pedals.gas); for (const f of held.values()) if (!f.steer) { const k = (f.x - a) / (b - a); if (k < .62) brake = 1; if (k > .38) gas = 1; } // a thumb between the two presses both
  if (gas > input.touch.gas || brake > input.touch.brake) input.tap('tick'); input.touch.gas = gas; input.touch.brake = brake; pedals.gas.classList.toggle('on', !!gas); pedals.brake.classList.toggle('on', !!brake);
}
function letGo() { held.clear(); steer(); pedal(); input.touch.steer = 0; }
const down = e => {
  e.preventDefault(); input.mode = 'touch'; const b = e.target.closest('[data-key]'); if (b) { input.pressed.add(b.dataset.key); input.tap('tick'); return; }
  const left = e.clientX < innerWidth / 2; if (left && (cfg.by === 'tilt' || [...held.values()].some(o => o.steer))) return; try { box.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ }
  held.set(e.pointerId, { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, steer: left }); if (left) steer(); else pedal();
};
const move = e => { const f = held.get(e.pointerId); if (!f) return; f.x = e.clientX; f.y = e.clientY; if (f.steer) steer(); else pedal(); };
const up = e => { const f = held.get(e.pointerId); if (!f) return; held.delete(e.pointerId); if (f.steer) steer(); else pedal(); };

// Tilting: how far the phone is turned like a wheel from how it was held when the driving started, so it also works leaning over or lying down.
// `sky` is where the sky is, seen from the phone: x to its right edge, y to its top edge (left or right when held sideways), z out of the screen. iPhones ask the player first, and only on a touch.
let sky = null, face = null, straight = 0, side = 0;
const onTilt = e => { if (e.beta == null) return; const R = Math.PI / 180, b = e.beta * R, c = (e.gamma || 0) * R; sky = [-Math.cos(b) * Math.sin(c), Math.sin(b), Math.cos(b) * Math.cos(c)]; };
const turned = () => Math.atan2(sky[1], sky[0] * face[0] + sky[2] * face[1]), near = a => Math.atan2(Math.sin(a), Math.cos(a));
function wheel(fresh) { // fresh: take how the phone is held now as straight ahead. During the countdown it follows the hands softly
  if (!sky) return; const s = (screen.orientation?.angle ?? window.orientation ?? 90) === 90 ? 1 : -1;
  if (fresh || !face || s !== side) { side = s; const x = sky[0] + s * .5, l = Math.hypot(x, sky[2]) || 1; face = [x / l, sky[2] / l]; straight = turned(); } else if (g.state === 'count') straight += near(turned() - straight) * .1;
  tilt = near(turned() - straight) * 180 / Math.PI * s;
}
async function askTilt() {
  if (cfg.by !== 'tilt' || tilting) return; tilting = true;
  try { const ask = window.DeviceOrientationEvent?.requestPermission; if (ask && await ask.call(DeviceOrientationEvent) !== 'granted') throw new Error('not allowed'); addEventListener('deviceorientation', onTilt); } catch (e) { report.log('tilt', e); cfg.by = 'stick'; save(); tilting = false; }
}
const pick = (k, L) => d => { cfg[k] = L[(L.indexOf(cfg[k]) + d + L.length) % L.length]; save(); };
export const touchRows = () => [{ label: 'Steering', value: { stick: 'Joystick', arrows: 'Arrows', tilt: 'Tilt the phone' }[cfg.by], adj: pick('by', ['stick', 'arrows', 'tilt']) }];

// Safari on iPhones has no full screen for pages (WebKit bug 206854, still open), but puts its bars away when a page scrolls. So the
// page gets room to scroll and one swipe up is asked for. Everything on it is position:fixed, so nothing else moves.
const tuck = $('tuck'), tall = $('tall'), noFull = isPhone && !document.documentElement.requestFullscreen && !document.documentElement.webkitRequestFullscreen && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches;
// how much of the sideways screen's height the page has, whatever the page zoom is. Safari's own largest height (lvh) decides only in between
const share = () => innerHeight / innerWidth * Math.max(screen.width, screen.height) / Math.min(screen.width, screen.height), bars = () => { const k = share(); return k < .86 || (k < .95 && tall.offsetHeight - innerHeight > 24); };
let asking = false, skip = false, mine = false, moved = 0, since = 0; // skip: "Play like this", until the bars were gone once or the player was back on the start page. since: when the bars came
function askSwipe(on) { asking = on; tuck.hidden = !on; if (on) { tuck.classList.remove('stuck'); moved = 0; scrollTo(0, 0); mine = g.state === 'race' || g.state === 'count'; if (mine) pause(); report.log('asking for a swipe', innerWidth + 'x' + innerHeight, 'of', tall.offsetHeight); } else { report.log('swipe', bars() ? 'did not hide the bars' : 'hid the bars', innerHeight); if (mine && g.state === 'pause' && g.page === 'pause') input.pressed.add('menu'); mine = false; } }
function swipe(inGame) {
  if (!noFull) return; const now = performance.now(), low = !upright() && bars(); if (!low || !inGame) { skip = false; since = 0; } else since ||= now;
  const want = inGame && low && !skip && (asking || ($('sheet').hidden && !document.querySelector('dialog[open]')));
  // also in the middle of a race, which pauses: Safari can bring its bars back at any time
  if (!asking) { if (want && g.state !== 'load' && now - since > 400) askSwipe(true); } else if (!want) askSwipe(false); else if (moved && performance.now() - moved > 1200) tuck.classList.add('stuck');
}

// menus: a finger presses when it lifts, so that sliding can scroll the tracks
let tap = null;
function menuDown(e) {
  if (e.pointerType !== 'touch') { point(e); return; }
  if (isPhone && input.mode === 'pad' && (g.state === 'race' || g.state === 'count') && input.padReady) { if (performance.now() - input.used < 5000) return; aside = true; } // a hand on the glass while driving with a controller; after 5 s without the controller a tap brings the touch controls back
  input.mode = 'touch'; tap = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.clientY, slid: false };
}
function menuMove(e) { if (tap?.id !== e.pointerId) return; if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 14) tap.slid = true; if (tap.slid && g.page === 'tracks' && Math.abs(e.clientY - tap.at) > 60) { input.pressed.add(e.clientY < tap.at ? 'down' : 'up'); tap.at = e.clientY; } }
function menuUp(e) { if (tap?.id !== e.pointerId) return; const t = tap; tap = null; if (!t.slid) point(e); }

let turn = false, lock = null, shown = null, pads = 0, was = false, counting = false, aside = false; // aside: a controller is connected, but the player chose to touch
async function awake(on) { try { if (on && !lock) { lock = 'asking'; lock = await navigator.wakeLock?.request('screen') ?? null; lock?.addEventListener('release', () => { lock = null; }); } else if (!on && lock?.release) { const l = lock; lock = null; await l.release(); } } catch { lock = null; } }

// when the game takes over: fill the phone's screen and turn it sideways, where the browser allows that (iPhones don't)
export async function fill() { if (!isPhone) return; try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* the player turns the phone */ } }

const upright = () => isPhone && innerHeight > innerWidth;
// a controller on the page before the game: the stick moves over the buttons, the bottom button presses, the right one closes
function padNav() {
  if ($('pad').open || $('go').hidden) return; const D = [...document.querySelectorAll('dialog[open]')].pop(), at = document.activeElement, L = things(D || $('intro')), i = L.indexOf(at);
  const go = (dir, d) => { const e = i < 0 ? D ? L[0] : $('flat') : nextTo(L, at, dir) || L[(i + d + L.length) % L.length]; e?.focus({ focusVisible: true }); e?.scrollIntoView({ block: 'nearest' }); }; document.body.classList.toggle('bypad', true);
  if (input.take('up')) go('up', -1); else if (input.take('left')) go('left', -1); else if (input.take('down')) go('down', 1); else if (input.take('right')) go('right', 1); else if (input.take('ok')) (i < 0 ? D ? null : $('flat') : at)?.click(); else if (input.take('back')) D?.close();
}
export function watch() { // once per picture
  const inGame = $('intro').hidden, live = inGame && (g.state === 'race' || g.state === 'count');
  if (inGame && upright() && live) { pause(); turn = true; } if (!upright() || !inGame) turn = false; // the menus also work upright, driving doesn't
  // a connected controller takes the touch controls off the picture, also when the race was started or resumed with a finger
  const n = input.pads().length, p = isPhone && input.padReady; if (p) { if (n > pads || performance.now() - input.used < 300) aside = false; if (input.mode === 'touch' && !aside && live && (!was || n > pads || performance.now() - input.used < 300)) { input.mode = 'pad'; input.padId = p.id; } } if (live && cfg.by === 'tilt') wheel(!was || (g.state === 'count' && !counting)); counting = live && g.state === 'count'; was = live;
  const show = live && input.mode === 'touch' && !upright(); if (show !== shown) { shown = show; box.hidden = !show; box.dataset.steer = cfg.by; letGo(); } if (show) { steer(); pedal(); } swipe(inGame); $('turn').hidden = !(inGame && upright() && (turn || $('sheet').hidden)); $('noturn').hidden = !turn;
  if (!inGame) { // the page before the game: a gamepad's bottom button presses Race
    if (input.mode === 'pad') padNav();
    input.flush(); // the menu below must not hear the keys that press buttons on the page
  }
  if (n !== pads) { if (n < pads && input.mode === 'pad') { pause(); if (isPhone) input.mode = 'touch'; } pads = n; padNote(); }
}
// the controller button on the start page: there on phones and with a controller, marked when its buttons have to be set up first
export function padNote() { const p = input.pads()[0], b = $('padset'), todo = !!p && p.mapping !== 'standard' && !input.layouts[p.id], say = todo ? 'Set up the buttons of your controller' : 'Controller'; b.hidden = !p && !isPhone; b.classList.toggle('new', todo); b.setAttribute('aria-label', say); b.title = say; if (p) report.log('controller', p.id, p.mapping || 'no standard layout', p.buttons.length + ' buttons', p.axes.length + ' axes'); }

export function setupPhone() {
  document.body.classList.toggle('phone', isPhone); if (isPhone) input.mode = 'touch'; input.buzz = isPhone && !!navigator.vibrate; padNote();
  box.addEventListener('pointerdown', down); box.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(k, up);
  canvas.addEventListener('pointerdown', menuDown); canvas.addEventListener('pointermove', menuMove); canvas.addEventListener('pointerup', menuUp); canvas.addEventListener('pointercancel', () => { tap = null; });
  for (const k of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick']) for (const el of [box, canvas]) el.addEventListener(k, e => { if (isPhone) e.preventDefault(); }, { passive: false });
  document.addEventListener('click', e => { if (input.buzz && e.target.closest?.('button,a,summary')) input.tap('tick'); }, true);
  document.addEventListener('touchend', askTilt); $('noturn').onclick = () => { turn = false; }; document.addEventListener('pointerdown', () => document.body.classList.remove('bypad'));
  $('noswipe').onclick = () => { skip = true; askSwipe(false); }; addEventListener('scroll', () => { if (asking && scrollY > 60) moved = performance.now(); }, { passive: true }); document.documentElement.classList.toggle('scrolls', noFull);
  // phones cut the sound off after a call or a trip to another app: any touch or key brings it back
  for (const k of ['pointerup', 'keydown']) addEventListener(k, () => { if (snd.c && snd.c.state !== 'running') snd.c.resume().catch(() => {}); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); if (!input.session) pause(); snd.c && !input.session && snd.c.suspend().catch(() => {}); lock = null; } else { snd.c?.resume().catch(() => {}); if (isPhone && $('intro').hidden) awake(true); } });
  if (isPhone) report.log('phone', innerWidth + 'x' + innerHeight, 'at', devicePixelRatio, 'camera', cfg.cam);
}
export const playing = on => { if (isPhone) awake(on); };
