// The web page around the game: track cards, map files, dialogs.
import { fmt } from '../hud.js';
import { addMap } from '../mymaps.js';
import * as report from '../report.js';
import { $, cfg, g, tv } from './core.js';
import { drawFriends } from './friendspage.js';
import { openPad } from './padsetup.js';
import { playing } from './phone.js';
import { cardList, cardPic, dropMap, forgetCards, openTrack } from './pages.js';

export const status = t => { $('status').textContent = t; }, dialog = id => { const d = $(id); if (!d.open) d.showModal(); if (id === 'help') showReport(); if (id === 'maps') drawMaps(); if (id === 'pad') openPad(); if (id === 'friends') drawFriends(true); };
const showReport = () => { $('log').textContent = report.text(); $('send').href = report.link(); };
export const failed = t => { status(t + ' '); const b = document.createElement('button'); b.className = 'link'; b.textContent = 'See the report'; b.onclick = () => dialog('help'); $('status').append(b); };
const busy = on => { document.body.classList.toggle('busy', on); document.querySelectorAll('#go button, #cards button, #maps button:not(.close)').forEach(b => { b.disabled = on; }); };
export function startPage(open) { g.openNext = open; if (tv.session) tv.session.end().catch(() => {}); else { $('intro').hidden = false; playing(false); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); atStart(); } }
export function atStart() { drawCards(); if (g.openNext) dialog(g.openNext); g.openNext = null; }
const medalName = m => ['author', 'gold', 'silver', 'bronze'][m];
export function drawCards() {
  forgetCards(); const box = $('cards'), at = box.scrollLeft; box.replaceChildren(...cardList().map(c => {
    const b = document.createElement('button'), im = document.createElement('img'), n = document.createElement('b'), t = document.createElement('span'), src = cardPic(c.id); b.className = 'card'; b.dataset.id = c.id; b.setAttribute('aria-pressed', c.id === cfg.track); im.alt = ''; if (src) im.src = src; else im.className = 'none'; n.textContent = c.name; t.textContent = c.best != null ? fmt(c.best) : c.mine ? 'My map' : 'Not raced yet'; if (c.medal != null) t.className = 'medal ' + medalName(c.medal); b.append(im, n, t); b.onclick = () => pick(c.id); return b;
  })); box.scrollLeft = at; const c = cardList().find(x => x.id === cfg.track); $('blurb').textContent = `${c.name}: ${c.blurb}`;
}
export const pickTrack = id => pick(id);
async function pick(id) { if (id === cfg.track || g.adding) return; document.querySelectorAll('#cards button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.id === id); b.classList.toggle('loading', b.dataset.id === id); }); busy(true); status(''); try { await openTrack(id); } catch (e) { report.log('ERROR loading a track', e); failed('This track did not load: ' + e.message); } drawCards(); busy(false); $('cards').querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); }
function drawMaps() {
  const L = cardList().filter(c => c.mine); $('mine').hidden = !L.length; $('mylist').replaceChildren(...L.map(c => { const li = document.createElement('li'), n = document.createElement('span'), b = document.createElement('button'); n.textContent = c.name; b.textContent = 'Remove'; b.className = 'link'; b.setAttribute('aria-label', 'Remove ' + c.name); b.onclick = async () => { if (!b.sure) { b.sure = true; b.textContent = 'Press again to remove'; return; } busy(true); await dropMap(c.id); drawCards(); busy(false); drawMaps(); }; li.append(n, b); return li; }));
}
export async function readMap(f) {
  if (!f || g.adding) return; g.adding = true; busy(true); const say = t => { status(t); $('mapsay').textContent = t; };
  try { const a = await addMap(f, say); report.log('map file', a.note); if (a.ok) { say('Building the track'); await openTrack(a.id); drawCards(); $('cards').scrollLeft = 1e5; if ($('maps').open) $('maps').close(); } say(a.text); } catch (e) { report.log('ERROR with a map file', e); say('Something went wrong with this map: ' + e.message); }
  busy(false); drawMaps(); g.adding = false;
}
