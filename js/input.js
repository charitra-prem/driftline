// Quest Touch controllers (inside the headset session) and a keyboard for trying it on a computer.
export class Input {
  constructor() {
    this.k = new Set(); this.pressed = new Set(); this.prev = {}; this.session = null; this.sens = 1; this.nav = { x: 0, y: 0, t: 0 }; this.steer = 0; this.haptic = .75; this.queue = []; this.quiet = {};
    addEventListener('keydown', e => { if (e.repeat) return; const c = e.code; this.k.add(c); const m = { Enter: 'ok', Space: 'ok', Escape: 'menu', Backspace: 'restart', KeyR: 'respawn', KeyC: 'cam', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[c]; if (m) { this.pressed.add(m); if (m !== 'ok' || document.activeElement === document.body) e.preventDefault(); } });
    addEventListener('keyup', e => this.k.delete(e.code)); addEventListener('blur', () => this.k.clear());
  }
  read() { // -> {steer, gas, brake}, plus this.pressed for one-shot buttons
    this.play(performance.now());
    const k = this.k, has = (...a) => a.some(x => k.has(x)); let steer = (has('ArrowRight', 'KeyD') ? 1 : 0) - (has('ArrowLeft', 'KeyA') ? 1 : 0), gas = has('ArrowUp', 'KeyW') ? 1 : 0, brake = has('ArrowDown', 'KeyS', 'ShiftLeft', 'ShiftRight') ? 1 : 0; let nx = 0, ny = 0;
    if (this.session) for (const src of this.session.inputSources) {
      const gp = src.gamepad; if (!gp) continue; const L = src.handedness === 'left', ax = gp.axes.length >= 4 ? [gp.axes[2], gp.axes[3]] : [gp.axes[0] || 0, gp.axes[1] || 0], b = i => gp.buttons[i] ? gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0) : 0;
      if (L) { const x = ax[0], a = Math.max(0, Math.abs(x) - .1) / .84; if (a > 0) steer = Math.sign(x) * Math.min(1, Math.pow(Math.min(1, a), 1.35) * this.sens); brake = Math.max(brake, b(0) > .12 ? Math.min(1, b(0) * 1.15) : 0, b(1) > .5 ? 1 : 0); this.edge('l4', b(4) > .5, 'cam'); this.edge('l5', b(5) > .5, 'menu'); nx += Math.abs(ax[0]) > .6 ? Math.sign(ax[0]) : 0; ny += Math.abs(ax[1]) > .6 ? Math.sign(ax[1]) : 0; }
      // the right grip does nothing while driving: the middle finger rests on it
      else { const y = -ax[1]; if (y > .15) gas = Math.max(gas, Math.min(1, (y - .15) / .55)); if (y < -.3) brake = Math.max(brake, Math.min(1, (-y - .3) / .4)); if (b(0) > .08) gas = Math.max(gas, Math.min(1, b(0) * 1.15)); this.edge('r4', b(4) > .5, 'ok', 'respawn'); this.edge('r5', b(5) > .5, 'back', 'restart'); this.edge('rt', b(0) > .6, 'trig'); nx += Math.abs(ax[0]) > .6 ? Math.sign(ax[0]) : 0; ny += Math.abs(ax[1]) > .6 ? Math.sign(ax[1]) : 0; }
    }
    // stick as a d-pad for menus, with repeat
    const now = performance.now(), key = nx + ',' + ny; if (key === '0,0') this.lock = false; if (this.lock) this.nav.k = key; else if (key !== this.nav.k || (key !== '0,0' && now > this.nav.t)) { this.nav.t = now + (key === this.nav.k ? 140 : 380); this.nav.k = key; if (ny < 0) this.pressed.add('up'); if (ny > 0) this.pressed.add('down'); if (nx < 0) this.pressed.add('left'); if (nx > 0) this.pressed.add('right'); }
    return { steer: Math.max(-1, Math.min(1, steer)), gas, brake };
  }
  edge(id, on, ...names) { if (on && !this.prev[id]) names.forEach(n => this.pressed.add(n)); this.prev[id] = on; }
  take(n) { const h = this.pressed.has(n); this.pressed.delete(n); return h; }
  flush() { this.pressed.clear(); }
  settle() { this.pressed.clear(); this.lock = true; } // a stick still held from driving must not move a menu that just opened
  // Haptics are short taps with silence around them, never a held buzz. k (0..1) scales the ones that vary.
  tap(name, k = 1) {
    if (!this.session || !this.haptic) return; const now = performance.now(), T = TAPS[name]; if (now < (this.quiet[name] || 0)) return; this.quiet[name] = now + (T.gap || 60);
    this.queue = this.queue.filter(q => q.at > now + 400); for (const [at, str, ms] of T.p) this.queue.push({ at: now + at, str: Math.min(1, str * (T.vary ? .45 + .55 * k : 1) * this.haptic), ms }); this.play(now);
  }
  play(now) { if (!this.queue.length) return; this.queue = this.queue.filter(q => { if (q.at > now) return true; if (this.session) for (const s of this.session.inputSources) try { s.gamepad?.hapticActuators?.[0]?.pulse?.(q.str, q.ms); } catch { /* no motor */ } return false; }); }
}
// [start ms, strength, length ms]
const TAPS = {
  tick: { p: [[0, .22, 8]], gap: 40 }, grab: { p: [[0, .4, 12]] }, count: { p: [[0, .35, 12]] }, go: { p: [[0, .8, 22]] },
  drift: { p: [[0, .4, 12]], gap: 500 }, checkpoint: { p: [[0, .45, 12], [85, .6, 14]] }, finish: { p: [[0, .5, 14], [100, .5, 14], [210, .9, 26]] },
  boost: { p: [[0, .35, 10], [55, .5, 12], [110, .7, 16]], gap: 400 }, land: { p: [[0, .7, 16]], vary: 1, gap: 250 }, hit: { p: [[0, 1, 20], [48, .3, 14]], vary: 1, gap: 260 },
};
