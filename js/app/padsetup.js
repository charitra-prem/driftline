// Teaching the game a gamepad: phones don't all agree on which button of a PlayStation controller is which. The player presses each
// one when asked, and the answer is kept on this device for this kind of controller (input.setLayout).
import * as report from '../report.js';
import { $, input } from './core.js';
import { padNote } from './phone.js';

// stick: only a stick counts
const STEPS = [['steer', 'Push the left stick to the right', 1], ['down', 'Pull the left stick down', 1], ['gas', 'Accelerate: R2, the right trigger'], ['brake', 'Brake: L2, the left trigger'], ['ok', 'Select, and back to the checkpoint: Cross or A'], ['back', 'Back, and restart the run: Circle or B'], ['cam', 'Change the camera: Square or X'], ['menu', 'Pause: Options or Menu']];
let at = -1, id = null, got = {}, rest = null, wait = null, raf = 0;
const snap = p => ({ b: p.buttons.map(b => Math.max(b.value, b.pressed ? 1 : 0)), a: [...p.axes] });
const read = (p, c) => c.b != null ? snap(p).b[c.b] : (p.axes[c.a] - c.from) / (c.to - c.from), same = (c, d) => c.b != null ? c.b === d.b : c.a === d.a && Math.sign(c.to - c.from) === Math.sign(d.to - d.from);

function find(p, stick) { // what moved most since nothing was pressed
  const s = snap(p); let best = null, far = .6; s.a.forEach((v, i) => { const d = Math.abs(v - rest.a[i]); if (d > far) { far = d; best = { a: i, from: rest.a[i], to: v > rest.a[i] ? 1 : -1 }; } });
  if (!stick) { const i = s.b.findIndex((v, k) => v - rest.b[k] > .5); if (i >= 0) best = { b: i }; } return best;
}
function show() {
  const p = input.pads().find(q => q.id === id) || input.pads()[0], on = at >= 0; $('padstart').hidden = on || !p; $('padskip').hidden = !on; $('padreset').hidden = on || !p || !input.layouts[p.id];
  $('padsay').textContent = on ? `${at + 1} of ${STEPS.length}. ${STEPS[at][1]}` : !p ? 'No controller found yet. Pair it in the Bluetooth settings of this device, then press any button on it.' : input.layouts[p.id] ? 'Your own buttons are saved for this controller.' : p.mapping === 'standard' ? 'Controller found, and its buttons are known. Set them up only if something is wrong.' : 'Controller found, but this browser does not know its buttons. Set them up once.';
  const c = p && input.readPad(p); $('padlive').textContent = c && !on ? `Steering ${Math.round(c.steer * 100)}   Gas ${Math.round(c.gas * 100)}   Brake ${Math.round(c.brake * 100)}` : ''; return p;
}
function stop() { at = -1; id = null; got = {}; wait = rest = null; }
function tick() {
  if (!$('pad').open) { stop(); input.flush(); return; } raf = requestAnimationFrame(tick); const p = show(); input.flush(); if (at < 0) return; if (!p || p.id !== id) { stop(); return; }
  if (wait) { if (read(p, wait) > .35) return; wait = null; rest = snap(p); return; } // until it is let go
  const c = find(p, STEPS[at][2]); if (!c || Object.values(got).some(d => same(c, d))) return; got[STEPS[at][0]] = c; wait = c; input.pressed.clear();
  if (++at === STEPS.length) { input.setLayout(id, got); report.log('controller set up', id, got); stop(); padNote(); }
}
export function setupPad() {
  $('padstart').onclick = () => { const p = input.pads()[0]; if (!p) return; stop(); id = p.id; at = 0; rest = snap(p); }; $('padskip').onclick = stop;
  $('padreset').onclick = () => { const p = input.pads()[0]; if (p) input.setLayout(p.id, null); padNote(); }; $('pad').addEventListener('close', padNote);
}
export const openPad = () => { cancelAnimationFrame(raf); stop(); tick(); };
