// Quest Touch controllers (inside the headset session) and a keyboard for trying it on a computer.
export class Input {
  constructor() {
    this.k = new Set(); this.pressed = new Set(); this.prev = {}; this.session = null; this.sens = 1; this.nav = { x: 0, y: 0, t: 0 }; this.steer = 0;
    addEventListener('keydown', e => { if (e.repeat) return; const c = e.code; this.k.add(c); const m = { Enter: 'ok', Space: 'ok', Escape: 'menu', Backspace: 'restart', KeyR: 'respawn', KeyC: 'cam', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[c]; if (m) { this.pressed.add(m); if (m !== 'ok' || document.activeElement === document.body) e.preventDefault(); } });
    addEventListener('keyup', e => this.k.delete(e.code)); addEventListener('blur', () => this.k.clear());
  }
  read() { // -> {steer, gas, brake}, plus this.pressed for one-shot buttons
    const k = this.k, has = (...a) => a.some(x => k.has(x)); let steer = (has('ArrowRight', 'KeyD') ? 1 : 0) - (has('ArrowLeft', 'KeyA') ? 1 : 0), gas = has('ArrowUp', 'KeyW') ? 1 : 0, brake = has('ArrowDown', 'KeyS', 'ShiftLeft', 'ShiftRight') ? 1 : 0; let nx = 0, ny = 0;
    if (this.session) for (const src of this.session.inputSources) {
      const gp = src.gamepad; if (!gp) continue; const L = src.handedness === 'left', ax = gp.axes.length >= 4 ? [gp.axes[2], gp.axes[3]] : [gp.axes[0] || 0, gp.axes[1] || 0], b = i => gp.buttons[i] ? gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0) : 0;
      if (L) { const x = ax[0], a = Math.max(0, Math.abs(x) - .1) / .84; if (a > 0) steer = Math.sign(x) * Math.min(1, Math.pow(Math.min(1, a), 1.35) * this.sens); brake = Math.max(brake, b(0) > .12 ? Math.min(1, b(0) * 1.15) : 0, b(1) > .5 ? 1 : 0); this.edge('l4', b(4) > .5, 'cam'); this.edge('l5', b(5) > .5, 'menu'); nx += Math.abs(ax[0]) > .6 ? Math.sign(ax[0]) : 0; ny += Math.abs(ax[1]) > .6 ? Math.sign(ax[1]) : 0; }
      else { const y = -ax[1]; if (y > .15) gas = Math.max(gas, Math.min(1, (y - .15) / .55)); if (y < -.3) brake = Math.max(brake, Math.min(1, (-y - .3) / .4)); if (b(0) > .08) gas = Math.max(gas, Math.min(1, b(0) * 1.15)); if (b(1) > .5) brake = 1; this.edge('r4', b(4) > .5, 'ok', 'respawn'); this.edge('r5', b(5) > .5, 'back', 'restart'); this.edge('rt', b(0) > .6, 'trig'); nx += Math.abs(ax[0]) > .6 ? Math.sign(ax[0]) : 0; ny += Math.abs(ax[1]) > .6 ? Math.sign(ax[1]) : 0; }
    }
    // stick as a d-pad for menus, with repeat
    const now = performance.now(), key = nx + ',' + ny; if (key === '0,0') this.lock = false; if (this.lock) this.nav.k = key; else if (key !== this.nav.k || (key !== '0,0' && now > this.nav.t)) { this.nav.t = now + (key === this.nav.k ? 140 : 380); this.nav.k = key; if (ny < 0) this.pressed.add('up'); if (ny > 0) this.pressed.add('down'); if (nx < 0) this.pressed.add('left'); if (nx > 0) this.pressed.add('right'); }
    return { steer: Math.max(-1, Math.min(1, steer)), gas, brake };
  }
  edge(id, on, ...names) { if (on && !this.prev[id]) names.forEach(n => this.pressed.add(n)); this.prev[id] = on; }
  take(n) { const h = this.pressed.has(n); this.pressed.delete(n); return h; }
  flush() { this.pressed.clear(); }
  settle() { this.pressed.clear(); this.lock = true; } // a stick still held from driving must not move a menu that just opened
  rumble(str, ms, hand) { if (!this.session || str < .02) return; for (const s of this.session.inputSources) { if (hand && s.handedness !== hand) continue; const h = s.gamepad?.hapticActuators?.[0]; try { h?.pulse?.(Math.min(1, str), ms); } catch { /* no motor */ } } }
}
