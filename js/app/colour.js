// Which colour your car has. In a group everyone has their own: a colour that a friend has cannot be chosen, and when two have the same one, ../net.js moves the one who joined later.
import * as net from '../net.js';
import { NAMES, isPaint, paintName } from '../paints.js';
import { makeCarViews } from './carview.js';
import { cfg, g, save } from './core.js';

const wear = c => { cfg.livery = c; save(); if (g.car) makeCarViews(); };
export function choose(c) { if (!isPaint(c) || net.driverOf(c)) return false; wear(c); net.useCar(c); return true; }
// the next colour that no friend has, one step forwards or back
export function nextCar(d) { let i = Math.max(0, NAMES.indexOf(cfg.livery)); for (let n = 0; n < NAMES.length; n++) { i = (i + d + NAMES.length) % NAMES.length; if (choose(NAMES[i])) return; } }
// `tell` shows a line to the player
export function startColour(tell) {
  if (!isPaint(cfg.livery)) wear(NAMES[0]); net.useCar(cfg.livery);
  net.onChange(({ my, moved }) => { // never in the middle of a run: the next change or the next look brings it
    if (my.car === cfg.livery || !isPaint(my.car)) return; const put = () => { if (g.state === 'race' || g.state === 'count') { setTimeout(put, 1000); return; } if (net.state.my.car === cfg.livery) return; wear(net.state.my.car); if (moved) tell(`${moved.name} already drives ${paintName(moved.car)}, so your car is now ${paintName(cfg.livery)}. You can change it in Friends or Settings.`); }; put();
  });
}
