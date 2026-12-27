// The player's own Trackmania maps. A file is read here in the browser, its road is rebuilt as one of our tracks, and only that
// small rebuilt track is kept, in this browser's storage. Nothing is uploaded.
import { convert } from './tmmap.js';
import { buildPath, buildRoad, Collider } from './track.js';
import { Car, DT } from './physics.js';
import { Autopilot } from './autopilot.js';

const KEY = 'driftline.maps', MOST = 30;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
let maps = read();
const keep = () => localStorage.setItem(KEY, JSON.stringify(maps));
export const mapIds = () => maps.map(m => m.id);
export const getMap = id => maps.find(m => m.id === id);
export function removeMap(id) { maps = maps.filter(m => m.id !== id); keep(); }

const wait = () => new Promise(f => setTimeout(f, 0));
// Lets the computer driver try the road. Its best time sets the medals; if it never arrives, the player is told.
async function measure(def) {
  const path = buildPath(def), col = new Collider(path, buildRoad(path)); let best = null, far = 0;
  for (const skill of [1, 0.85, 0.65]) {
    const car = new Car(col, () => -50), ap = new Autopilot(path, skill), st = path.S[path.startI], end = path.finishI * path.DS, most = path.length / 9; car.reset([st.x, st.y, st.z], st.f, st.u); car.s = st.s; let t = 0, n = 0, seen = car.s, at = 0;
    while (t < most) { car.step(ap.drive(car), path.pads); t += DT; if (car.s > seen + 1) { seen = car.s; at = t; } if (car.s >= end || t - at > 6 || car.p[1] < path.S[Math.min(path.N - 1, Math.round(seen / path.DS))].y - 40) break; if (++n % 4000 === 0) await wait(); }
    far = Math.max(far, seen / end); if (car.s >= end && (best === null || t < best)) best = t; if (best !== null && skill <= 0.85) break;
  }
  return { best, far, length: path.length, checkpoints: path.cps.length };
}

const some = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, c]) => c > 1 ? `${n} (${c})` : n).join(', ');
// -> { ok, id, text, note }: text is for the player, note is for the report
export async function addMap(file, say = () => {}) {
  say('Reading the map'); await wait(); if (file.size > 60e6) return { text: 'That file is too large to be a map.', note: 'too large ' + file.size };
  let map; try { const { readMap } = await import('../vendor/gbx.js'); map = readMap(new Uint8Array(await file.arrayBuffer())); } catch (e) { return { text: `I can't read this file: ${e.message}. Pick a file that ends in .Map.Gbx.`, note: 'unreadable: ' + e.message }; }
  if (map.setting && !/Stadium|^\d+x\d+|Base|Screen/i.test(map.setting)) say('This is not a Stadium map, so parts may be missing');
  const c = convert(map), info = { blocks: map.blocks.length, road: c.road, used: c.used, checkpoints: c.checkpoints, missed: c.missed, unknown: some(c.unknown), near: c.near };
  if (!c.def) return { text: `I can't rebuild this map yet: ${c.error}${c.near?.length ? ` (${c.near.slice(0, 3).join(', ')})` : ''}. Maps made of ordinary road blocks work best.`, note: ['not rebuilt', info] };
  if (c.missed > c.checkpoints / 2) return { text: `I can only rebuild a small part of this map: the road to ${c.missed} of its ${c.checkpoints} checkpoints uses pieces I don't know yet${info.unknown ? `, such as ${info.unknown.split(', ').slice(0, 2).join(' and ')}` : ''}. Maps made of ordinary road blocks work best.`, note: ['too little of it', info] };
  say('Test driving it'); await wait(); let m; try { m = await measure(c.def); } catch (e) { return { text: 'This map confuses the track builder: ' + e.message, note: ['builder failed', e.message, info] }; }
  const t = m.best ?? m.length / 38, up = x => Math.round(x * 10) / 10; c.def.medals = [up(t), up(t * 1.07), up(t * 1.2), up(t * 1.5)];
  maps = [c.def, ...maps.filter(x => x.id !== c.def.id)].slice(0, MOST); try { keep(); } catch { return { text: 'This browser has no room left to save the map. Remove one of your maps first.', note: 'storage full' }; }
  const miss = c.missed ? ` ${c.missed} of ${c.checkpoints} checkpoints are left out, because the road to them uses pieces I can't rebuild yet.` : '', bad = m.best === null ? ` My test driver got ${Math.round(m.far * 100)}% of the way, so one part may be too hard.` : '';
  return { ok: 1, id: c.def.id, text: `${c.def.name} is ready: ${(m.length / 1000).toFixed(1)} km, ${m.checkpoints} checkpoint${m.checkpoints === 1 ? '' : 's'}.${miss}${bad}`, note: ['rebuilt', info, { best: m.best, far: m.far }] };
}
