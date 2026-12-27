// Playing outside the headset on a phone or tablet: the touch controls, full screen, keeping the screen awake, and starting with a paired gamepad.
import * as report from '../report.js';
import { $, canvas, cfg, g, input, snd } from './core.js';
import { pause, point } from './pages.js';

// Phones that can show things in the room also say they support a headset view, so the browser's name has to decide.
export const isPhone = matchMedia('(pointer: coarse)').matches && !/OculusBrowser|Quest|\bVR\b|Pico|Wolvic/i.test(navigator.userAgent);
const REACH = 58, box = $('touch'), knob = $('knob'), pad = $('steer'), pedals = { gas: $('gas'), brake: $('brake') }, held = new Map(); // held: finger -> what it does

// steering: put the left thumb down anywhere on the left half and slide. The middle is where it went down, and follows a thumb that goes too far.
function steerTo(f, x) { f.mid = Math.max(x - REACH, Math.min(x + REACH, f.mid)); const d = (x - f.mid) / REACH, a = Math.max(0, Math.abs(d) - .06) / .94; input.touch.steer = Math.sign(d) * Math.min(1, a ** 1.35 * input.sens); knob.style.transform = `translateX(${d * REACH}px)`; }
// pedals: a finger is wide, so one thumb between the two presses both, and sliding from one to the other works
function pedal() {
  for (const k in pedals) { const r = pedals[k].getBoundingClientRect(); let on = 0; for (const f of held.values()) if (!f.steer && f.x > r.left - 16 && f.x < r.right + 16 && f.y > r.top - 16 && f.y < r.bottom + 16) on = 1; input.touch[k] = on; pedals[k].classList.toggle('on', !!on); }
}
function letGo() { held.clear(); Object.assign(input.touch, { steer: 0, gas: 0, brake: 0 }); knob.style.transform = ''; pad.classList.remove('on'); for (const k in pedals) pedals[k].classList.remove('on'); }
const down = e => {
  e.preventDefault(); input.mode = 'touch'; const b = e.target.closest('[data-key]'); if (b) { input.pressed.add(b.dataset.key); input.tap('tick'); return; }
  try { box.setPointerCapture(e.pointerId); } catch { /* the finger is gone already */ } const f = { x: e.clientX, y: e.clientY, mid: e.clientX, steer: e.clientX < innerWidth / 2 }; if (f.steer && [...held.values()].some(o => o.steer)) return; held.set(e.pointerId, f);
  if (f.steer) { const r = box.getBoundingClientRect(); pad.style.left = Math.max(90, f.x - r.left) + 'px'; pad.classList.add('on'); steerTo(f, f.x); } else pedal();
};
const move = e => { const f = held.get(e.pointerId); if (!f) return; f.x = e.clientX; f.y = e.clientY; if (f.steer) steerTo(f, f.x); else pedal(); };
const up = e => { const f = held.get(e.pointerId); if (!f) return; held.delete(e.pointerId); if (f.steer) { input.touch.steer = 0; knob.style.transform = ''; pad.classList.remove('on'); } else pedal(); };

// menus: a finger presses when it lifts, so that sliding can scroll the tracks
let tap = null;
function menuDown(e) { if (e.pointerType !== 'touch') { point(e); return; } input.mode = 'touch'; tap = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.clientY, slid: false }; }
function menuMove(e) { if (tap?.id !== e.pointerId) return; if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 14) tap.slid = true; if (tap.slid && g.page === 'tracks' && Math.abs(e.clientY - tap.at) > 60) { input.pressed.add(e.clientY < tap.at ? 'down' : 'up'); tap.at = e.clientY; } }
function menuUp(e) { if (tap?.id !== e.pointerId) return; const t = tap; tap = null; if (!t.slid) point(e); }

let lock = null, shown = null, pads = 0;
async function awake(on) { try { if (on && !lock) { lock = 'asking'; lock = await navigator.wakeLock?.request('screen') ?? null; lock?.addEventListener('release', () => { lock = null; }); } else if (!on && lock?.release) { const l = lock; lock = null; await l.release(); } } catch { lock = null; } }

// after Play: fill the phone's screen and turn it sideways, where the browser allows that (iPhones don't)
export async function fill() { if (!isPhone) return; try { await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* the player turns the phone */ } }

const upright = () => isPhone && innerHeight > innerWidth;
export function watch() { // once per picture
  const inGame = $('intro').hidden, live = inGame && (g.state === 'race' || g.state === 'count');
  if (inGame && upright() && live) pause();
  const show = live && input.mode === 'touch' && !upright(); if (show !== shown) { shown = show; box.hidden = !show; letGo(); } $('turn').hidden = !(inGame && upright());
  if (!inGame) { // the page before the game: a gamepad's bottom button presses Play
    input.nav.k = '0,0'; if (input.mode === 'pad' && input.pressed.has('ok') && !document.querySelector('dialog[open]') && !$('go').hidden && !$('flat').disabled) $('flat').click(); if (input.mode === 'pad') input.flush();
  }
  const n = input.pads().length; if (n !== pads) { if (n < pads && input.mode === 'pad') { pause(); if (isPhone) input.mode = 'touch'; } pads = n; padNote(); }
}
export function padNote() { const p = input.pads()[0], el = $('padnote'); el.hidden = !p && !isPhone; $('padname').textContent = p ? 'Controller connected.' : 'Touch, or a Bluetooth controller paired to this phone.'; $('padset').textContent = p && p.mapping !== 'standard' && !input.layouts[p.id] ? 'Set up its buttons' : 'Controller setup'; if (p) report.log('controller', p.id, p.mapping || 'no standard layout', p.buttons.length + ' buttons', p.axes.length + ' axes'); }

export function setupPhone() {
  document.body.classList.toggle('phone', isPhone); if (isPhone) input.mode = 'touch'; input.buzz = isPhone && !!navigator.vibrate; padNote();
  box.addEventListener('pointerdown', down); box.addEventListener('pointermove', move); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(k, up);
  canvas.addEventListener('pointerdown', menuDown); canvas.addEventListener('pointermove', menuMove); canvas.addEventListener('pointerup', menuUp); canvas.addEventListener('pointercancel', () => { tap = null; });
  for (const k of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'dblclick']) for (const el of [box, canvas]) el.addEventListener(k, e => { if (isPhone) e.preventDefault(); }, { passive: false });
  // phones cut the sound off after a call or a trip to another app: any touch or key brings it back
  for (const k of ['pointerup', 'keydown']) addEventListener(k, () => { if (snd.c && snd.c.state !== 'running') snd.c.resume().catch(() => {}); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); if (!input.session) pause(); snd.c && !input.session && snd.c.suspend().catch(() => {}); lock = null; } else { snd.c?.resume().catch(() => {}); if (isPhone && $('intro').hidden) awake(true); } });
  if (isPhone) report.log('phone', innerWidth + 'x' + innerHeight, 'at', devicePixelRatio, 'camera', cfg.cam);
}
export const fullScreenTip = () => isPhone && !document.documentElement.requestFullscreen && !navigator.standalone ? 'For a bigger picture: Share, then Add to Home Screen, and play from there.' : '';
export const playing = on => { if (isPhone) awake(on); };
