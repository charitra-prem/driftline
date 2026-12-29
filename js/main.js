// Starts the game. The parts are in app/: core (shared state), load, race, ghosts, camera, carview, pages, startpage, headset, frame.
import { $, cam, canvas, cfg, g, input, out, post, r, snd, store, tv } from './app/core.js';
import { frame, photo, size, startLoop } from './app/frame.js';
import { film } from './app/film.js';
import { enter } from './app/headset.js';
import { car, changeWeather, load, path } from './app/load.js';
import { startFriends } from './app/friendspage.js';
import { cardPic, hover, hud, ours, pause, setHud, toTitle } from './app/pages.js';
import { setupLaptop } from './app/laptop.js';
import { isPhone, setupPhone } from './app/phone.js';
import { isComputer } from './quality.js';
import { setupPad } from './app/padsetup.js';
import { startRun } from './app/race.js';
import { ready } from './app/ready.js';
import { startWelcome } from './app/welcome.js';
import { dialog, drawCards, failed, race, readMap, settings, showBest, startPage, status } from './app/startpage.js';
import { films } from './app/filmspage.js';
import { Hud } from './hud.js';
import { getMap } from './mymaps.js';
import * as report from './report.js';
import { TRACKS, loadTrack } from './tracks/index.js';
import { TV } from './xr.js';

async function boot() {
  size(); addEventListener('resize', size); canvas.addEventListener('pointermove', hover); setupPhone(); setupPad(); setupLaptop();
  document.querySelectorAll('[data-open]').forEach(b => { b.onclick = () => dialog(b.dataset.open); }); document.querySelectorAll('dialog').forEach(d => { d.addEventListener('click', e => { if ((e.target === d && d.id !== 'welcome') || e.target.closest('.close')) d.close(); }); }); $('version').textContent = report.VERSION;
  $('poster').style.backgroundImage = `url("${ours[cfg.track] || TRACKS.includes(cfg.track) ? `img/tracks/${cfg.track}.jpg?v=${report.VERSION}` : cardPic(cfg.track) || ''}")`;
  await Promise.all([...['italic 800 40px "Barlow Condensed"', '600 40px "Barlow Condensed"'].map(f => document.fonts.load(f).catch(() => {})), ...TRACKS.map(async id => { ours[id] = await loadTrack(id); })]);
  startWelcome(); // while the track is still loading
  const s = isPhone ? { ar: false, vr: false } : await TV.support(), vr = s.ar || s.vr; setHud(new Hud()); hud.find = k => k === 'controls' ? `img/controls.png?v=${report.VERSION}` : cardPic(k); const bar = $('bar'); $('tname').textContent = (ours[cfg.track] || getMap(cfg.track))?.name || ''; await load(cfg.track, p => { g.loadP = p; bar.style.width = p * 100 + '%'; }); toTitle(); [...TRACKS, 'controls'].forEach(k => hud.picture(k, 0, 0, 1, 1)); drawCards();
  report.log('headset support', s, 'layers', typeof XRWebGLBinding !== 'undefined'); $('room').hidden = !s.ar; $('dark').hidden = s.ar || !s.vr; $('flat').hidden = vr && !isComputer; // in a headset the joysticks only reach the game in the headset view
  document.body.classList.toggle('headset', vr && !isComputer); if (isComputer) for (const k of ['room', 'dark']) { $(k).textContent = 'In a headset'; $('set').after($(k)); } // a computer with a headset plugged in: Race stays in the window
  $('load').hidden = true; document.querySelectorAll('#go,#icons,#where,#pickt,#reel,#set').forEach(e => { e.hidden = false; }); document.body.classList.add('ready');
  $('room').onclick = () => enter('immersive-ar'); $('reel').onclick = films; $('dark').onclick = () => enter('immersive-vr'); $('flat').onclick = race; $('set').onclick = settings;
  const file = $('file'); $('pick').onclick = () => file.click(); file.onchange = () => { const f = file.files[0]; file.value = ''; readMap(f); };
  addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); if (!$('intro').hidden) readMap(e.dataTransfer.files[0]); });
  startFriends(); startLoop(); g.ready = true; report.log('ready');
}
Object.assign(g, { frame, input, cfg, store, api: { cam, film, photo, changeWeather, startRun, ready, enter, pause, toTitle, startPage, get car() { return car; }, post, tv, r, out, get path() { return path; } } });
boot().catch(e => { console.error(e); report.log('ERROR while loading', e); $('load').hidden = true; failed('Something failed while loading: ' + e.message + '.'); });
