// Highlights on the start page: whose best lap to watch, on every track that a friend has driven. Without friends' laps there is nothing to choose and your own plays at once.
import { fmt } from '../hud.js';
import * as net from '../net.js';
import { TRACKS } from '../tracks/index.js';
import { $, cfg, g } from './core.js';
import { el, mark, name } from './friendspage.js';
import { dialog, showBest, showRun } from './startpage.js';

const { state } = net, driven = id => net.times(id).filter(r => r.run), others = id => driven(id).some(r => !r.me);
export const choice = () => net.online && !!state.my.name && !!state.my.group && (!state.board || TRACKS.some(others));
export const films = () => { if (choice()) { dialog('films'); net.refresh(); } else showBest(); };
export const play = () => { const i = el('span', { className: 'play' }); i.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>'; return i; };
const row = (car, who, time, go) => el('button', { className: 'pickfilm', 'aria-label': `Watch ${who}${time ? ', ' + time : ''}`, onclick: () => { $('films').close(); go(); } }, mark(car), el('b', { textContent: who }), el('span', { textContent: time }), play());
export function drawFilms() {
  if (!$('films').open) return; const box = $('filmlist'), at = $('films').scrollTop, here = cfg.track, kids = [];
  for (const id of [here, ...TRACKS.filter(t => t !== here)]) {
    if (id !== here && !others(id)) continue; const L = driven(id), own = id === here && !L.some(r => r.me); // your lap on this track, even when the group does not have it
    kids.push(el('h3', { textContent: name(id) }), el('div', { className: 'filmrow' }, ...L.map(r => row(r.car, r.me ? 'You' : r.name, fmt(r.ms / 1000), () => showRun(id, r, 'films'))), own ? row(cfg.livery, g.rec ? 'You' : 'Pace car', g.rec ? fmt(g.rec.t) : '', () => showBest('films')) : null));
  }
  if (!state.board) kids.push(el('p', { className: 'say', textContent: state.error || 'Loading friends\' laps' })); box.replaceChildren(...kids); $('films').scrollTop = at;
}
net.onChange(drawFilms);
