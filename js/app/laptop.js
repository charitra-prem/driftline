// Playing in a window on a laptop or desktop: full screen, the keys on the start page, the pointer that steps aside, and what happens when the computer is too slow.
import { LITE, isComputer } from '../quality.js';
import * as report from '../report.js';
import { $, canvas, cfg, g, input, save, tv } from './core.js';
import { pause } from './pages.js';
import { status } from './startpage.js';

const doc = document, root = doc.documentElement, live = () => $('intro').hidden && (g.state === 'race' || g.state === 'count');
const inFull = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement); // the second is Safari before 16.4
export const canFull = () => isComputer && !!(root.requestFullscreen || root.webkitRequestFullscreen);
// In full screen, browsers keep Escape for leaving it. Chrome and Edge hand it to the game on request (holding it still leaves); elsewhere leaving pauses the race
export async function fullscreen(on = !inFull()) {
  try { if (on) { await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen()); await navigator.keyboard?.lock?.(['Escape']); } else await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen()); } catch (e) { report.log('full screen', e); }
}
function changed() { const on = inFull(), b = $('fullb'); b.setAttribute('aria-pressed', on); b.title = (on ? 'Leave full screen' : 'Full screen') + ' (F)'; b.setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen'); if (!on && live()) { input.pressed.delete('menu'); pause(); } }

// Settings, Picture. The lighter picture is the one phones get; shaders are made for one or the other, so changing it opens the page again
export const pictureRows = () => [
  ...(canFull() ? [{ label: 'Full screen', value: inFull() ? 'On' : 'Off', adj: () => fullscreen() }] : []),
  { label: 'Picture', value: cfg.picture === 'light' ? 'Fast' : 'Full', adj: () => { cfg.picture = cfg.picture === 'light' ? 'full' : 'light'; save(); } },
  ...((cfg.picture === 'light') !== LITE ? [{ label: 'Reload to change the picture', go: () => location.reload() }] : [])];
export function tooSlow(ms) { // the picture is already as small as it gets and still not smooth
  if (LITE || cfg.picture || g.slow) return; g.slow = true; report.log('slow computer', ms.toFixed(0), 'ms a picture');
}
export function offerFast() { // on the start page after such a race
  if (!g.slow || cfg.picture) return; status('The game runs slowly here. '); const b = doc.createElement('button'); b.className = 'link'; b.textContent = 'Use the faster picture'; b.onclick = () => { cfg.picture = 'light'; save(); location.reload(); }; $('status').append(b);
}

// Moving over buttons with arrow keys or a controller: to the nearest one that way
export function nextTo(L, at, dir) {
  const across = dir === 'left' || dir === 'right', sign = dir === 'right' || dir === 'down' ? 1 : -1, a = at.getBoundingClientRect(), lo = across ? 'top' : 'left', hi = across ? 'bottom' : 'right', mid = r => across ? r.left + r.width / 2 : r.top + r.height / 2; let best = null, least = 1e9;
  for (const e of L) { if (e === at) continue; const r = e.getBoundingClientRect(), far = (mid(r) - mid(a)) * sign; if (far < 6) continue; const off = Math.max(0, r[lo] - a[hi], a[lo] - r[hi]), k = far + off * 3; if (k < least) { least = k; best = e; } } return best;
}
const WAY = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' };
export const things = box => [...box.querySelectorAll('button,a[href],input,select,summary')].filter(e => !e.disabled && e.offsetParent && e.type !== 'file');
function keys(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || tv.session) return; const at = doc.activeElement; if (at?.closest?.('input,select,textarea')) return;
  if (e.code === 'KeyF' && canFull() && !e.repeat) { e.preventDefault(); fullscreen(); return; }
  const D = [...doc.querySelectorAll('dialog[open]')].pop(); if ((!D && $('intro').hidden) || $('go').hidden) return;
  const L = things(D || $('intro')), first = D ? L.find(x => !x.classList.contains('close')) || L[0] : $('flat').hidden ? $('go').querySelector('button:not([hidden])') : $('flat'), dir = WAY[e.code], show = x => { x?.focus({ focusVisible: true }); x?.scrollIntoView({ block: 'nearest' }); };
  if (dir) { if (at?.id === 'log') return; e.preventDefault(); if (!L.includes(at)) show(first); else show(nextTo(L, at, dir)); } else if (e.code === 'Enter' && !D && !L.includes(at) && !e.repeat) { e.preventDefault(); first?.click(); }
}

let rest = 0; const seen = () => { rest = performance.now(); if (canvas.style.cursor === 'none') canvas.style.cursor = ''; };
export function watchPointer() { if (isComputer && live() && performance.now() - rest > 1500) canvas.style.cursor = 'none'; else if (canvas.style.cursor === 'none') canvas.style.cursor = ''; } // once per picture

export function setupLaptop() {
  doc.body.classList.toggle('computer', isComputer); if (!isComputer) return;
  $('fullb').hidden = !canFull(); $('fullb').onclick = () => fullscreen(); for (const k of ['fullscreenchange', 'webkitfullscreenchange']) addEventListener(k, changed); changed();
  addEventListener('keydown', keys); addEventListener('pointermove', seen); addEventListener('blur', () => { if (!tv.session) pause(); }); // another window came to the front: its keys don't reach the car any more
  report.log('computer', innerWidth + 'x' + innerHeight, 'at', devicePixelRatio, LITE ? 'fast picture' : 'full picture');
}
