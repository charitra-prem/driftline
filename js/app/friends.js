// Friends inside the game: the board of each track, who beat you, whose ghost to race, and your place at the finish. How it looks is in ../screens.js, the data in ../net.js.
import { gap } from '../hud.js';
import * as net from '../net.js';
import { TRACKS } from '../tracks/index.js';
import { cfg, g, input } from './core.js';
import { race as raceGhost } from './ghosts.js';

export const online = net.online, named = () => !!net.state.my.name; export const ready = () => named() && !!net.state.my.group;
let track = null; const at = () => track ?? (TRACKS.includes(cfg.track) ? cfg.track : TRACKS[0]); const lines = () => net.everyone(at());
// the value next to "Friends" in the main menu
export const teaser = () => { if (!ready()) return ''; const n = net.news(); return n.length > 1 ? `${n.length} beat you` : n.length ? `${n[0].name} beat you` : ''; };
let shown = []; // the news on the open page: they stay while it is open, although they count as seen
export function open(id) { const n = net.news(); track = id ?? n[0]?.track ?? null; if (!track && !TRACKS.includes(cfg.track)) track = TRACKS[0]; shown = n; net.newsSeen(); net.refresh(); const i = lines().findIndex(r => r.player === (n[0] || net.nextUp(at()))?.player); return Math.max(0, i); }

// up and down pick a friend, left and right the track. `does`: { tick, race, back, page }
export function control(does) {
  if (!ready()) { if (input.take('ok') | input.take('trig')) { does.tick(1); does.page(); } else if (input.take('back') | input.take('menu')) { does.tick(0); does.back(); } return; }
  const L = lines(), turn = input.take('right') - input.take('left'), move = input.take('down') - input.take('up');
  if (turn) { track = TRACKS[(TRACKS.indexOf(at()) + turn + TRACKS.length) % TRACKS.length]; g.menuSel = Math.max(0, lines().findIndex(r => !r.me)); does.tick(0); } else if (move && L.length) { g.menuSel = Math.max(0, Math.min(L.length - 1, g.menuSel + move)); does.tick(0); }
  if (input.take('ok') | input.take('trig')) { const r = L[g.menuSel]; does.tick(1); choose(at(), r); does.race(at()); } else if (input.take('back') | input.take('menu')) { does.tick(0); does.back(); }
}
// race this friend's ghost. On your own line, or a friend without a time: the next friend up, as always
export function choose(id, r) { raceGhost(id, r?.run && !r.me ? r : null); if (r?.run && !r.me && cfg.ghosts !== 'friends') cfg.ghosts = 'friends'; }

export const view = names => ({ ready: ready(), named: named(), group: net.state.board?.name || net.state.my.groups.find(x => x.code === net.state.my.group)?.name || '', loading: !net.state.board && !net.state.error, error: net.state.error, id: at(), track: names[at()]?.name || at(), n: TRACKS.indexOf(at()), of: TRACKS.length, lines: lines(), sel: g.menuSel, news: shown.map(n => ({ ...n, on: names[n.track]?.name || n.track })) });
// the friend to beat on the track that is loaded
export const target = id => { const r = ready() ? net.nextUp(id) : null; return r && { name: r.name, t: r.ms / 1000 }; };

// The board at the finish. It uses the time just driven, so it is right at once and without a connection
export function finish(id, t) {
  if (!ready() || !net.state.board || !TRACKS.includes(id)) return null; const T = net.times(id), old = T.find(r => r.me), ms = Math.round(t * 1000), best = Math.min(ms, old?.ms ?? 1e12);
  const L = [...T.filter(r => !r.me), { me: true, name: net.state.my.name, ms: best }].sort((a, b) => a.ms - b.ms), i = L.findIndex(r => r.me), up = L[i - 1];
  return { group: net.state.board.name, lines: L.map((r, k) => ({ n: k + 1, name: r.name, me: !!r.me, lap: r.run && !r.me ? r : null, t: r.ms / 1000, car: r.me ? net.state.my.car : r.car })), at: i, say: L.length < 2 ? 'No friend has raced this yet' : up ? `${gap((ms - up.ms) / 1000)} behind ${up.name}` : 'You lead' };
}
