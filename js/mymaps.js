// The player's own Trackmania maps. A file is read here in the browser, its road is rebuilt as one of our tracks, and only that
// small rebuilt track is kept, in this browser's storage. Nothing is uploaded.
import { convert } from './tmmap.js';
import { fromRun } from './tmrun.js';
import { trial } from './trial.js';

const KEY = 'driftline.maps', MOST = 30;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
let maps = read();
const keep = () => localStorage.setItem(KEY, JSON.stringify(maps));
export const mapIds = () => maps.map(m => m.id);
export const getMap = id => maps.find(m => m.id === id);
export function removeMap(id) { maps = maps.filter(m => m.id !== id); keep(); }

const wait = () => new Promise(f => setTimeout(f, 0));
const some = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n, c]) => c > 1 ? `${n} (${c})` : n).join(', ');
// -> { ok, id, text, note }: text is for the player, note is for the report
export async function addMap(file, say = () => {}) {
  say('Reading the map'); await wait(); if (file.size > 60e6) return { text: 'That file is too large to be a map.', note: 'too large ' + file.size };
  let map, run; try { const { readFile } = await import('../vendor/gbx.js'); ({ map, run } = await readFile(new Uint8Array(await file.arrayBuffer()))); } catch (e) { return { text: `I can't read this file: ${e.message}. Pick a file that ends in .Map.Gbx or .Replay.Gbx.`, note: 'unreadable: ' + e.message }; }
  const from = run ? fromRun(map, run) : null; if (from?.def) return finish(from.def, say, { blocks: map.blocks.length, run: from.author, jumps: from.gaps });
  const c = convert(map), info = { blocks: map.blocks.length, road: c.road, used: c.used, checkpoints: c.checkpoints, missed: c.missed, unknown: some(c.unknown), near: c.near }, hint = 'A replay of this map will work: it shows me the way through.';
  if (!c.def) return { text: `This map has no recorded drive in it, and I can't find the road on my own: ${c.error}${c.near?.length ? ` (${c.near.slice(0, 3).join(', ')})` : ''}. ${hint}`, note: ['not rebuilt', info] };
  if (c.missed > c.checkpoints / 2) return { text: `This map has no recorded drive in it, and I can only find a small part of the road: ${c.missed} of its ${c.checkpoints} checkpoints are missing. ${hint}`, note: ['too little of it', info] };
  return finish(c.def, say, info, c.missed ? ` ${c.missed} of ${c.checkpoints} checkpoints are left out, because the road to them uses pieces I can't rebuild yet.` : '');
}
async function finish(def, say, info, miss = '') {
  say('Test driving it'); await wait(); let m; try { m = await trial(def); } catch (e) { return { text: 'This map confuses the track builder: ' + e.message, note: ['builder failed', e.message, info] }; }
  const t = m.best ?? m.length / 38, up = x => Math.round(x * 10) / 10; def.medals = [up(t), up(t * 1.07), up(t * 1.2), up(t * 1.5)];
  maps = [def, ...maps.filter(x => x.id !== def.id)].slice(0, MOST); try { keep(); } catch { return { text: 'This browser has no room left to save the map. Remove one of your maps first.', note: 'storage full' }; }
  const bad = m.best === null ? ` My test driver got ${Math.round(m.far * 100)}% of the way, so one part may be too hard.` : '';
  return { ok: 1, id: def.id, text: `${def.name} is ready: ${(m.length / 1000).toFixed(1)} km, ${m.checkpoints} checkpoint${m.checkpoints === 1 ? '' : 's'}.${miss}${bad}`, note: ['rebuilt', info, { best: m.best, far: m.far }] };
}
