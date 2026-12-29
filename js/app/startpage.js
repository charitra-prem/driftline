// The web page around the game: track cards, map files, dialogs.
import { fmt } from '../hud.js';
import { addMap } from '../mymaps.js';
import { isComputer } from '../quality.js';
import * as report from '../report.js';
import { $, canvas, cfg, g, input, snd, tv } from './core.js';
import { drawFilms } from './filmspage.js';
import { drawFriends } from './friendspage.js';
import { pacing, startPace } from './ghosts.js';
import { drawInvite } from './invite.js';
import { openPad } from './padsetup.js';
import { offerFast } from './laptop.js';
import { fill, isPhone, playing } from './phone.js';
import { cardList, cardPic, dropMap, forgetCards, openSettings, openTrack, watchBest, watchRun } from './pages.js';
import { race as start, whenReady } from './ready.js';
import { drawWelcome } from './welcome.js';

export const status = t => { $('status').textContent = t; }, dialog = (id, about) => { const d = $(id); if (!d.open) d.showModal(); if (id === 'tracks' && isComputer) $('cards').querySelector('[aria-pressed=true]')?.focus(); /* the arrow keys go on from there */ if (id === 'help') showReport(); if (id === 'maps') drawMaps(); if (id === 'pad') openPad(); if (id === 'films') drawFilms(); if (id === 'friends') drawFriends(true); if (id === 'invite') drawInvite(about); if (id === 'welcome') drawWelcome(); };
const showReport = () => { $('log').textContent = report.text(); $('send').href = report.link(); };
export const failed = t => { status(t + ' '); const b = document.createElement('button'); b.className = 'link'; b.textContent = 'See the report'; b.onclick = () => dialog('help'); $('status').append(b); };
const busy = on => { document.body.classList.toggle('busy', on); document.querySelectorAll('#menu button, #where, #cards button, #maps button:not(.close)').forEach(b => { b.disabled = on; }); };
export function startPage(open) { g.openNext = open; if (tv.session) tv.session.end().catch(() => {}); else { $('intro').hidden = false; playing(false); if (isPhone && document.fullscreenElement) document.exitFullscreen().catch(() => {}); atStart(); } }
export function atStart() { drawCards(); offerFast(); if (g.openNext) dialog(g.openNext); g.openNext = null; }
const medalName = m => ['author', 'gold', 'silver', 'bronze'][m];
export function drawCards() {
  forgetCards(); const add = document.createElement('button'), plus = document.createElement('div'), what = document.createElement('b'); add.className = 'card'; add.id = 'map'; plus.className = 'none'; plus.textContent = '+'; what.textContent = 'Trackmania map'; add.append(plus, what); add.onclick = () => dialog('maps');
  $('cards').replaceChildren(...cardList().map(c => {
    const b = document.createElement('button'), im = document.createElement('img'), n = document.createElement('b'), t = document.createElement('span'), src = cardPic(c.id); b.className = c.mine ? 'card mine' : 'card'; b.dataset.id = c.id; b.setAttribute('aria-pressed', c.id === cfg.track); im.alt = ''; if (src) im.src = src; else im.className = 'none'; n.textContent = c.name; t.textContent = c.best != null ? fmt(c.best) : ''; if (c.medal != null) t.className = 'medal ' + medalName(c.medal); b.append(im, n, t); b.onclick = () => pick(c.id); return b;
  }), add); const c = cardList().find(x => x.id === cfg.track); $('tname').textContent = c.name; $('best').textContent = c.best != null ? fmt(c.best) : '';
}
export const pickTrack = id => pick(id);
async function pick(id) { if (g.adding) return; if (id === cfg.track) { $('tracks').close(); return; } document.querySelectorAll('#cards button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.id === id); b.classList.toggle('loading', b.dataset.id === id); }); busy(true); status(''); try { await openTrack(id); } catch (e) { report.log('ERROR loading a track', e); failed('This track did not load: ' + e.message); } drawCards(); busy(false); $('tracks').close(); }
function drawMaps() {
  const L = cardList().filter(c => c.mine); $('mine').hidden = !L.length; $('mylist').replaceChildren(...L.map(c => { const li = document.createElement('li'), n = document.createElement('span'), b = document.createElement('button'); n.textContent = c.name; b.textContent = 'Remove'; b.className = 'link'; b.setAttribute('aria-label', 'Remove ' + c.name); b.onclick = async () => { if (!b.sure) { b.sure = true; b.textContent = 'Press again to remove'; return; } busy(true); await dropMap(c.id); drawCards(); busy(false); drawMaps(); }; li.append(n, b); return li; }));
}
export async function readMap(f) {
  if (!f || g.adding) return; g.adding = true; busy(true); const say = t => { status(t); $('mapsay').textContent = t; };
  try { const a = await addMap(f, say); report.log('map file', a.note); if (a.ok) { say('Building the track'); await openTrack(a.id); drawCards(); $('maps').close(); $('tracks').close(); } say(a.text); } catch (e) { report.log('ERROR with a map file', e); say('Something went wrong with this map: ' + e.message); }
  busy(false); drawMaps(); g.adding = false;
}

// The page steps aside for the game's own screens: the race, the settings, the highlights
export function leave() { snd.start(); $('intro').hidden = true; g.pt = 0; fill(); playing(true); canvas.focus(); input.flush(); }
export const race = () => { leave(); start(); }, settings = () => { leave(); openSettings(); };
// Highlights: they fill the window, and any press or their end brings the page back
async function show(start, page) { // page: a dialog to open again afterwards
  leave(); const back = () => { if (!tv.session && g.state === 'title') startPage(page); }; let ok = false; try { ok = await start(back); } catch (e) { report.log('ERROR in the highlights', e); } if (!ok) { back(); status('There is nothing to show from this lap.'); }
}
export const showBest = page => show(async done => { await new Promise(f => whenReady(f)); for (let i = 0; !g.rec && !g.pace && i < 100; i++) { if (!pacing()) startPace(); await new Promise(f => setTimeout(f, 100)); } return watchBest(done); }, page), showRun = (id, r, page) => show(done => watchRun(id, r, done), page);
