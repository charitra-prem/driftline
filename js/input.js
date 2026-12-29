// Quest Touch controllers inside the headset session. Outside it: a gamepad paired to the phone or computer, touch (app/phone.js
// fills in `touch`) and a keyboard. `mode` is what the player used last, so the screens can name the right buttons.
const LAYOUTS = 'driftline.pads', clamp1 = v => Math.max(0, Math.min(1, v));
export const isSony = id => /playstation|dualsense|dualshock|sony|054c|^wireless controller/i.test(id || '');
// What the buttons are called on each device: ok, back, cam for the menus, the rest for the hints during a race
const NAMES = {
  quest: { ok: 'A', back: 'B', cam: 'X', respawn: 'Press A' },
  keys: { ok: 'Enter', back: 'Esc', cam: 'C', respawn: 'Press R' },
  touch: { ok: '>', back: '<', cam: 'x', respawn: 'Tap the flag' },
  sony: { ok: 'X', back: 'O', cam: 'Square', respawn: 'Press X' },
  pad: { ok: 'A', back: 'B', cam: 'X', respawn: 'Press A' },
};
export class Input {
  constructor() {
    this.k = new Set(); this.pressed = new Set(); this.prev = {}; this.session = null; this.sens = 1; this.nav = { x: 0, y: 0, t: 0 }; this.steer = 0; this.haptic = .75; this.queue = []; this.quiet = {}; this.until = 0; this.rank = 0;
    this.mode = 'keys'; this.touch = { steer: 0, gas: 0, brake: 0 }; this.buzz = false; this.padId = ''; this.used = -1e9; this.awake = {}; try { this.layouts = JSON.parse(localStorage.getItem(LAYOUTS)) || {}; } catch { this.layouts = {}; }
    addEventListener('keydown', e => { if (e.repeat || document.querySelector?.('dialog[open]')) return; /* a dialog, maybe with a name being typed, has the keyboard */ if (e.ctrlKey || e.metaKey || e.altKey) return; /* the browser's own shortcuts, such as reload */ const c = e.code; this.mode = 'keys'; this.k.add(c); const m = { Enter: 'ok', Space: 'ok', Escape: 'menu', Backspace: 'restart', KeyP: 'menu', KeyR: 'respawn', KeyC: 'cam', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' }[c]; if (m) { this.pressed.add(m); if (m !== 'ok' || document.activeElement === document.body) e.preventDefault(); } });
    addEventListener('keyup', e => { this.k.delete(e.code); if (/^Meta/.test(e.code)) this.k.clear(); /* Macs don't tell about keys let go while Command is down */ }); addEventListener('blur', () => this.k.clear());
  }
  // how far a stick pushed to a (0..1) turns the wheel. Below 50% only the middle of the stick gets calmer: pushed all the way it still steers as far as at 50%, or a drift could not be caught
  bend(a) { a = Math.min(1, a); const s = this.sens; return Math.min(1, Math.pow(a, 1.35) * (s < .5 ? s + (.5 - s) * a ** 4 : s)); }
  read() { // -> {steer, gas, brake}, plus this.pressed for one-shot buttons
    this.play(performance.now());
    const k = this.k, has = (...a) => a.some(x => k.has(x)); let steer = (has('ArrowRight', 'KeyD') ? 1 : 0) - (has('ArrowLeft', 'KeyA') ? 1 : 0), gas = has('ArrowUp', 'KeyW') ? 1 : 0, brake = has('ArrowDown', 'KeyS', 'Space', 'ShiftLeft', 'ShiftRight') ? 1 : 0; let nx = 0, ny = 0;
    if (this.session) for (const src of this.session.inputSources) {
      const gp = src.gamepad; if (!gp) continue; const L = src.handedness === 'left', ax = gp.axes.length >= 4 ? [gp.axes[2], gp.axes[3]] : [gp.axes[0] || 0, gp.axes[1] || 0], b = i => gp.buttons[i] ? gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0) : 0;
      if (L) { const x = ax[0], a = Math.max(0, Math.abs(x) - .1) / .84; if (a > 0) steer = Math.sign(x) * this.bend(a); brake = Math.max(brake, b(0) > .12 ? Math.min(1, b(0) * 1.15) : 0); this.edge('l4', b(4) > .5, 'cam'); this.edge('l5', b(5) > .5, 'menu'); nx += Math.abs(ax[0]) > .6 ? Math.sign(ax[0]) : 0; ny += Math.abs(ax[1]) > .6 ? Math.sign(ax[1]) : 0; }
      // the grips do nothing while driving: the middle fingers rest on them
      else { const y = -ax[1]; if (y > .15) gas = Math.max(gas, Math.min(1, (y - .15) / .55)); if (y < -.3) brake = Math.max(brake, Math.min(1, (-y - .3) / .4)); if (b(0) > .08) gas = Math.max(gas, Math.min(1, b(0) * 1.15)); this.edge('r4', b(4) > .5, 'ok', 'respawn'); this.edge('r5', b(5) > .5, 'back', 'restart'); this.edge('rt', b(0) > .6, 'trig'); nx += Math.abs(ax[0]) > .6 ? Math.sign(ax[0]) : 0; ny += Math.abs(ax[1]) > .6 ? Math.sign(ax[1]) : 0; }
    }
    else {
      const t = this.touch; if (t.steer) steer = t.steer; gas = Math.max(gas, t.gas); brake = Math.max(brake, t.brake);
      for (const gp of this.pads()) { const p = this.readPad(gp); if (p.steer) steer = p.steer; gas = Math.max(gas, p.gas); brake = Math.max(brake, p.brake); nx += p.nx; ny += p.ny; }
    }
    // stick as a d-pad for menus, with repeat
    const now = performance.now(), key = nx + ',' + ny; if (key === '0,0') this.lock = false; if (this.lock) this.nav.k = key; else if (key !== this.nav.k || (key !== '0,0' && now > this.nav.t)) { this.nav.t = now + (key === this.nav.k ? 140 : 380); this.nav.k = key; if (ny < 0) this.pressed.add('up'); if (ny > 0) this.pressed.add('down'); if (nx < 0) this.pressed.add('left'); if (nx > 0) this.pressed.add('right'); }
    return { steer: Math.max(-1, Math.min(1, steer)), gas, brake };
  }
  get names() { return NAMES[this.session ? 'quest' : this.mode === 'pad' && isSony(this.padId) ? 'sony' : this.mode]; }
  get padReady() { return this.pads().find(p => p.mapping === 'standard' || this.layouts[p.id]); } // one whose buttons are known
  pads() { try { return [...navigator.getGamepads()].filter(p => p && p.connected && p.buttons.length > 3); } catch { return []; } }
  // The buttons sit where they do on the Quest controllers: right trigger gas, left trigger brake, bottom button back to the
  // checkpoint, right one restart, left one camera, top one or Options pause. A layout the player set up (app/padsetup.js) wins.
  readPad(gp) {
    const own = this.layouts[gp.id], n = gp.index + ':', b = i => gp.buttons[i] ? gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0) : 0, ax = i => gp.axes[i] || 0;
    const of = c => c.b != null ? b(c.b) : clamp1((ax(c.a) - c.from) / (c.to - c.from)), get = (k, i) => own ? of(own[k]) : b(i);
    // some phones report a trigger as held down all the time: it counts only after it was seen released
    const pull = (k, i) => { const v = get(k, i); if (v < .5) this.awake[n + k] = true; return this.awake[n + k] && v > .08 ? Math.min(1, v * 1.15) : 0; };
    const x = own ? ax(own.steer.a) * Math.sign(own.steer.to - own.steer.from) : ax(0), y = own ? ax(own.down.a) * Math.sign(own.down.to - own.down.from) : ax(1), a = Math.max(0, Math.abs(x) - .1) / .84, dx = b(15) - b(14), dy = b(13) - b(12), std = !own || gp.mapping === 'standard';
    let steer = a > 0 ? Math.sign(x) * this.bend(a) : 0, gas = pull('gas', 7); const brake = pull('brake', 6); if (std && dx) steer = Math.sign(dx);
    if (gp.mapping === 'standard' && !own && ax(3) < -.15) gas = Math.max(gas, Math.min(1, (-ax(3) - .15) / .55));
    const keys = [['ok', get('ok', 0), 'ok', 'respawn'], ['back', get('back', 1), 'back', 'restart'], ['cam', get('cam', 2), 'cam'], ['menu', get('menu', 9), 'menu'], ...(own ? [] : [['top', b(3), 'menu']])], nx = Math.abs(x) > .6 ? Math.sign(x) : std ? Math.sign(dx) : 0, ny = Math.abs(y) > .6 ? Math.sign(y) : std ? Math.sign(dy) : 0;
    const busy = nx || ny || keys.some(k => k[1] > .5) || gas > .5; if (busy && !this.prev[n + 'busy']) { this.mode = 'pad'; this.padId = gp.id; } this.prev[n + 'busy'] = !!busy; if (busy || gas || brake || Math.abs(steer) > .3) this.used = performance.now();
    for (const [id, v, ...does] of keys) this.edge(n + id, v > .5, ...does); this.edge(n + 'gas', gas > .6, 'trig'); return { steer, gas, brake, nx, ny };
  }
  setLayout(id, L) { if (L) this.layouts[id] = L; else delete this.layouts[id]; this.awake = {}; try { localStorage.setItem(LAYOUTS, JSON.stringify(this.layouts)); } catch { /* private mode */ } }
  edge(id, on, ...names) { if (on && !this.prev[id]) names.forEach(n => this.pressed.add(n)); this.prev[id] = on; }
  take(n) { const h = this.pressed.has(n); this.pressed.delete(n); return h; }
  flush() { this.pressed.clear(); }
  settle() { this.pressed.clear(); this.lock = true; } // a stick still held from driving must not move a menu that just opened
  // Haptics are short taps with silence around them, never a held buzz. k (0..1) scales the ones that vary.
  tap(name, k = 1) {
    if ((!this.session && this.mode !== 'pad' && !(this.buzz && this.mode === 'touch')) || !this.haptic) return; const own = !this.session && this.mode === 'touch', now = performance.now(), T = TAPS[name] || PHONE[name]; if (now < (this.quiet[name] || 0) || (!own && !TAPS[name])) return; this.quiet[name] = now + (T.gap || 60); if (own) { this.knock(PHONE[name], T.vary ? .55 + .45 * k : 1, now); return; }
    this.queue = this.queue.filter(q => q.at > now + 400); for (const [at, str, ms] of T.p) this.queue.push({ at: now + at, str: Math.min(1, str * (T.vary ? .45 + .55 * k : 1) * this.haptic), ms }); this.play(now);
  }
  // The phone itself: browsers can only switch its motor on and off, so stronger means longer. The whole pattern goes out at once, which keeps its rhythm
  // when a picture comes late. A new one cuts off the old one, so a small tap is left out while a bigger one is still going.
  knock(T, k, now) {
    if (!T || (now < this.until && T.rank < this.rank)) return; const f = k * (.5 + this.haptic * .67), p = T.p.map((ms, i) => i % 2 ? ms : Math.max(10, Math.round(ms * f))); this.rank = T.rank; this.until = now + p.reduce((a, b) => a + b, 0);
    try { navigator.vibrate?.(p); } catch { /* no motor */ }
  }
  play(now) { if (!this.queue.length) return; this.queue = this.queue.filter(q => { if (q.at > now) return true; if (this.session) for (const s of this.session.inputSources) try { s.gamepad?.hapticActuators?.[0]?.pulse?.(q.str, q.ms); } catch { /* no motor */ } else this.shake(q); return false; }); }
  // the motors of a paired gamepad, which need longer to get going than the Quest's
  shake({ str, ms }) { try { if (this.mode === 'pad') for (const p of this.pads()) p.id === this.padId && p.vibrationActuator?.playEffect?.('dual-rumble', { duration: Math.max(30, ms * 2.5), strongMagnitude: str > .55 ? str : 0, weakMagnitude: str })?.catch?.(() => {}); } catch { /* no motor */ } }
}
// [start ms, strength, length ms]
const TAPS = {
  tick: { p: [[0, .22, 8]], gap: 40 }, grab: { p: [[0, .4, 12]] }, count: { p: [[0, .35, 12]] }, go: { p: [[0, .8, 22]] },
  drift: { p: [[0, .4, 12]], gap: 500 }, checkpoint: { p: [[0, .45, 12], [85, .6, 14]] }, finish: { p: [[0, .5, 14], [100, .5, 14], [210, .9, 26]] },
  boost: { p: [[0, .35, 10], [55, .5, 12], [110, .7, 16]], gap: 400 }, land: { p: [[0, .7, 16]], vary: 1, gap: 250 }, hit: { p: [[0, 1, 20], [48, .3, 14]], vary: 1, gap: 260 },
};
// The phone's own: milliseconds on, off, on... at 75%. Under about 15 a hand holding a phone hardly notices; over about 40 it turns from a knock into a buzz.
const PHONE = {
  tick: { p: [16], rank: 0 }, gear: { p: [14], rank: 0, gap: 300 }, count: { p: [20], rank: 1 }, go: { p: [40], rank: 2 }, drift: { p: [26], rank: 1 },
  checkpoint: { p: [20, 60, 30], rank: 2 }, boost: { p: [16, 45, 22, 45, 32], rank: 2 }, land: { p: [38], rank: 2 }, hit: { p: [50], rank: 3 }, finish: { p: [24, 80, 24, 90, 50], rank: 4 },
};
