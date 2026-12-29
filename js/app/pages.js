// Menus and what each row does, the track list, and which screen is drawn when. How they look is in ../screens.js.
import { highlights, wipe } from '../broadcast.js';
import { PAL, clearMenu, hitAt, raceHud } from '../hud.js';
import * as net from '../net.js';
import { getMap, removeMap } from '../mymaps.js';
import { paintName } from '../paints.js';
import * as report from '../report.js';
import * as screens from '../screens.js';
import { THEMES } from '../themes.js';
import { FIRST, TRACKS } from '../tracks/index.js';
import { WEATHER } from '../weather.js';
import { CAMS } from './camera.js';
import { ghostV } from './carview.js';
import { nextCar } from './colour.js';
import { $, H, W, allTracks, canvas, cfg, clamp, g, input, lerp, post, save, snd, store, tv } from './core.js';
import { photo } from './frame.js';
import * as film from './film.js';
import { choice } from './filmspage.js';
import * as friends from './friends.js';
import { pacing, startPace } from './ghosts.js';
import { openInvite } from './invite.js';
import { isPhone, touchRows } from './phone.js';
import { pictureRows } from './laptop.js';
import { isComputer } from '../quality.js';
import { car, changeWeather, def, frac, fx, load, path } from './load.js';
import { place, startRun, syncPrev } from './race.js';
import { race as start, ready, whenReady } from './ready.js';
import { sheet } from './sheet.js';
import { showroom } from './showroom.js';
import { startPage } from './startpage.js';

export let hud; export const setHud = h => { hud = h; }, forgetCards = () => { cards = null; };
const pct = v => v + '%'; const adj = (k, d, a, b, s = 1) => { cfg[k] = clamp(Math.round((cfg[k] + d * s) * 100) / 100, a, b); save(); };
const inVR = () => !!tv.session;
const go = (page, sel = 0) => { g.page = page; g.menuSel = sel; g.pt = 0; g.sure = null; }, back = () => { go(g.pausedPage || 'main'); if (g.home) { g.home = false; if (!inVR()) startPage(); } }; // g.home: opened from the start page, so it goes back there
export const openSettings = () => { g.home = true; go('settings'); };
const openTracks = () => { cards = null; go('tracks', Math.max(0, allTracks().indexOf(cfg.track))); g.top = Math.max(0, Math.floor(g.menuSel / screens.COLS) - 1); };
const openFriends = () => go('friends', friends.open());
// phones and computers have one main menu, the start page; in the headset it is drawn in the game
const flat = () => (isPhone || isComputer) && !inVR(), home = open => { toTitle(); if (flat()) startPage(open); };
const TABS = {
  Driving: () => [
    ...weatherRow(),
    { label: 'Camera', value: CAMS[cfg.cam].n, adj: d => { cfg.cam = (cfg.cam + d + CAMS.length) % CAMS.length; save(); } },
    { label: 'Ghost cars', value: { friends: friends.ready() ? 'Friends' : 'My best run', best: 'My best run', off: 'Off' }[cfg.ghosts], adj: d => { const L = friends.ready() ? ['friends', 'best', 'off'] : ['friends', 'off']; cfg.ghosts = L[(Math.max(0, L.indexOf(cfg.ghosts)) + d + L.length) % L.length]; save(); if (cfg.ghosts !== 'off' && !g.pace && !pacing()) startPace(); } },
    { label: 'Steering', value: pct(cfg.sens), bar: (cfg.sens - 10) / 140, adj: d => { adj('sens', d, 10, 150, 10); input.sens = cfg.sens / 100; } },
    { label: 'Car colour', value: paintName(cfg.livery), adj: nextCar }],
  Touch: () => touchRows(),
  Sound: () => [
    { label: 'Music', value: pct(cfg.music), bar: cfg.music / 100, adj: d => { adj('music', d, 0, 100, 5); snd.setVol('music', cfg.music / 100); } }, { label: 'Sound effects', value: pct(cfg.sfx), bar: cfg.sfx / 100, adj: d => { adj('sfx', d, 0, 100, 5); snd.setVol('sfx', cfg.sfx / 100); } },
    ...(inVR() || input.mode === 'pad' || input.buzz ? [{ label: 'Vibration', value: pct(cfg.haptic), bar: cfg.haptic / 100, adj: d => { adj('haptic', d, 0, 100, 25); input.haptic = cfg.haptic / 100; if (input.buzz) input.tap('go'); } }] : [])],
  Picture: () => pictureRows(),
  Screen: () => [{ label: 'Size', value: cfg.size.toFixed(1) + ' m', adj: d => { adj('size', d, 1, 8, .2); tv.size = cfg.size; tv.place(); } }, { label: 'Distance', value: cfg.dist.toFixed(1) + ' m', adj: d => { adj('dist', d, .6, 9, .2); tv.dist = cfg.dist; tv.place(); } }, { label: 'Centre it in front of me', go: () => { cfg.lift = tv.lift = 0; save(); g.recenter = true; } }],
  Help: () => [{ label: 'How to drive', go: () => go('controls') }, { label: 'Report a problem', value: 'On the start page', go: () => startPage('help') }, { label: 'Version', value: String(report.VERSION), info: 1 }],
};
const tabs = () => Object.keys(TABS).filter(t => t === 'Screen' ? inVR() : t === 'Picture' ? isComputer && !inVR() : t !== 'Touch' || isPhone);
// Weather: the track's own, one that the player picks for every track, or a new one each time a track loads
const skies = () => ['track', ...(THEMES[def.theme].weathers || []), 'surprise'], skyName = () => { const w = WEATHER[g.weather].name; return cfg.weather === 'surprise' ? 'Surprise me' : skies().includes(cfg.weather) && cfg.weather !== 'track' ? w : `Auto: ${w}`; };
const weatherRow = () => THEMES[def?.theme]?.weathers && g.weather ? [{ label: 'Weather', value: skyName(), adj: d => { const L = skies(), i = Math.max(0, L.indexOf(cfg.weather)); changeWeather(L[(i + d + L.length) % L.length]); } }] : [];
const inviteRow = () => friends.online ? [{ label: 'Invite friends', main: true, go: openInvite }] : [];
const PAGES = {
  main: () => [{ label: 'Race', go: () => start() }, { label: 'Tracks', go: openTracks }, ...(friends.online ? [{ label: 'Friends', value: friends.teaser(), go: openFriends }] : []), { label: 'Highlights', go: () => { if (!inVR() && choice()) { startPage('films'); return; } waiting = !ready() || !watchBest(); if (waiting && !g.pace && !pacing()) startPace(); } }, { label: 'Settings', go: () => go('settings') }, { label: 'Exit', go: () => startPage() }],
  settings: () => [{ adj: d => { g.tab = (g.tab + d + tabs().length) % tabs().length; }, go: () => { g.menuSel = 1; } }, ...TABS[tabs()[Math.min(g.tab, tabs().length - 1)]](), { label: 'Back', go: back }],
  controls: () => [{ label: 'Back', go: back }],
  pause: () => [{ label: 'Resume', go: resume }, { label: 'Restart', go: () => { g.pausedPage = null; startRun(false); } }, ...inviteRow(), { label: 'Settings', go: () => go('settings') }, { label: 'How to drive', go: () => go('controls') }, { label: 'Quit to menu', go: () => home() }],
  finish: () => [{ label: 'Race again', go: () => startRun(false) }, ...inviteRow(), { label: 'Next track', value: info(nextTrack())?.name, go: () => race(nextTrack()) }, { label: 'All tracks', go: () => { if (flat()) home('tracks'); else { toTitle(); openTracks(); } } }, { label: 'Main menu', go: () => home() }],
};
export function pause() { if (g.state !== 'race' && g.state !== 'count') return; g.resumeTo = g.state; g.state = 'pause'; g.pausedPage = 'pause'; go('pause'); input.settle(); }
function resume() { g.state = g.resumeTo; g.pausedPage = null; input.flush(); }
export function toTitle() { g.state = 'title'; g.pausedPage = null; go('main'); place(car, path.startI + 9); syncPrev(); fx.clear(); ghostV.root.visible = false; g.t = 0; }

// names, medals, best times and pictures of every track, for the pickers
const ours = {}, info = id => ours[id] || getMap(id), nextTrack = () => { const T = allTracks(); return T[(T.indexOf(cfg.track) + 1) % T.length]; };
let cards = null;
export const cardList = () => cards ??= allTracks().map(id => { const d = info(id), best = store.get('best2.' + id, null)?.t ?? null, m = best == null ? -1 : d.medals.findIndex(x => best <= x); return { id, name: d.name, blurb: d.blurb || 'From your own file', medals: d.medals, best, medal: m < 0 ? null : m, mine: !ours[id] }; });
export const cardPic = id => ours[id] ? `img/tracks/${id}.jpg?v=${report.VERSION}` : store.get('pic.' + id, null);
export async function openTrack(id, part = 1) { await load(id, p => { g.loadP = p * part; }); toTitle(); if (!ours[id] && !cardPic(id) && !tv.session) { store.set('pic.' + id, photo(480, 270)); hud.forget(id); } cards = null; }
const BUILD = .6; // how much of the loading bar is building the track; the rest is getting it ready to draw
async function race(id) { if (id !== cfg.track) { await openTrack(id, BUILD); start(BUILD); } else start(); }
export async function dropMap(id) { try { localStorage.removeItem('driftline.best2.' + id); localStorage.removeItem('driftline.pic.' + id); removeMap(id); } catch { /* storage is off */ } hud.forget(id); cards = null; if (id === cfg.track) await openTrack(FIRST); }

let busyRun = false; const uiTick = k => { snd.ui(k); input.tap('tick'); };
function trackMenu() {
  const L = cardList(), n = L.length + 1, C = screens.COLS, was = g.menuSel; let i = Math.min(was, n - 1);
  if (input.take('left')) i = Math.max(0, i - 1); if (input.take('right')) i = Math.min(n - 1, i + 1); if (input.take('up') && i >= C) i -= C; if (input.take('down') && Math.floor(i / C) < Math.floor((n - 1) / C)) i = Math.min(n - 1, i + C);
  if (i !== was) { g.menuSel = i; g.sure = null; uiTick(0); } const row = Math.floor(i / C); g.top = clamp(g.top || 0, row - 1, row); const c = L[i];
  if (input.take('ok') | input.take('trig')) { uiTick(1); if (c) race(c.id); else startPage('maps'); }
  else if (input.take('cam') && c?.mine) { uiTick(1); if (g.sure === c.id) dropMap(c.id).then(() => { openTracks(); }); else g.sure = c.id; }
  else if (input.take('back') | input.take('menu')) { uiTick(0); back(); }
}
// highlights: of the lap just driven, of the best one, or of a friend's lap ({ run } from the board)
const lastLap = () => ({ t: g.result.t, d: g.rec2 });
export function watchBest(done) { return film.watch(g.state === 'finish' ? lastLap() : g.rec?.d?.length > 700 ? g.rec : g.pace, g.state === 'finish' ? g.rival : film.friend(), done); }
export async function watchRun(id, r, done) { const other = id !== cfg.track; if (other) await openTrack(id, BUILD); await new Promise(f => whenReady(f, other ? BUILD : 0)); const state = g.state, lap = await net.lapOf(r); return !!lap && g.state === state && film.watch(lap, r.me ? film.friend() : g.rec, done); }
let waiting = false; // Highlights were chosen before the pace car had finished the first lap to show
export function menus() {
  if (waiting) { if (g.state !== 'title' || g.page !== 'main' || input.pressed.size) waiting = false; else if (ready() && watchBest()) { waiting = false; return; } }
  if (film.film.show) { if (['ok', 'trig', 'back', 'menu', 'cam'].filter(k => input.take(k)).length) { uiTick(0); film.stop(); } input.flush(); return; }
  if (input.pressed.has('cam')) { if ((g.state === 'title' && g.page === 'main') || g.state === 'finish') { input.take('cam'); if (watchBest()) uiTick(1); } else if (g.state === 'title' && g.page === 'friends') { const v = friends.view(ours), r = v.lines[g.menuSel]; input.take('cam'); if (v.ready && r?.run && !busyRun) { uiTick(1); busyRun = true; watchRun(v.id, r, () => go('friends', friends.open(v.id))).then(ok => { if (!ok) go('friends', friends.open(v.id)); }).finally(() => { busyRun = false; }); } } }
  if (g.state === 'title' && g.page === 'tracks') trackMenu(); else if (g.state === 'title' && g.page === 'friends') friends.control({ tick: uiTick, race, back, page: () => startPage('friends') }); else {
    const L = PAGES[g.state === 'finish' ? 'finish' : g.page](), n = L.length, move = d => { do g.menuSel = (g.menuSel + d + n) % n; while (L[g.menuSel].info); uiTick(0); }; g.menuSel = clamp(g.menuSel, 0, n - 1); if (input.take('up')) move(-1); if (input.take('down')) move(1);
    const it = L[g.menuSel], ok = input.take('ok') | input.take('trig'), lf = input.take('left'), rt = input.take('right');
    if (it.adj && (lf || rt || (ok && !it.go))) { it.adj(lf ? -1 : 1); uiTick(1); } else if (ok && it.go) { uiTick(1); it.go(); }
    else if (input.take('back') | input.take('menu')) { if (g.state === 'pause' && g.page === 'pause') resume(); else if (g.page !== 'main' && g.state !== 'finish') { uiTick(0); back(); } }
  } input.take('restart'); input.take('respawn'); input.take('cam');
}
// a mouse, a finger or a controller's pointer can press everything on the picture in the window
function spot(e) { if (tv.session || !$('intro').hidden) return null; const b = canvas.getBoundingClientRect(), k = Math.min(b.width / W, b.height / H); return hitAt((e.clientX - b.left - (b.width - W * k) / 2) / k, (e.clientY - b.top - (b.height - H * k) / 2) / k); }
export function point(e) { const t = spot(e); if (!t) return; if (t.k) input.pressed.add(t.k); else if (t.tab != null) { g.tab = t.tab; g.menuSel = 0; uiTick(1); } else { g.menuSel = t.i; input.pressed.add(t.d ? t.d < 0 ? 'left' : 'right' : 'ok'); } }
export function hover(e) { const t = spot(e); canvas.style.cursor = t ? 'pointer' : ''; if (t?.i != null && e.pointerType === 'mouse' && t.i !== g.menuSel) { g.menuSel = t.i; g.sure = null; } }

const KEYS = [['Arrow keys or W A S D', 'Steer, accelerate and brake'], ['Space or Shift', 'Brake as well, for drifting with your thumb'], ['Tap brake while turning', 'Drift. On tarmac this needs 190 km/h'], ['R', 'Back to checkpoint. Twice: from standstill'], ['Backspace', 'Restart the run'], ['C', 'Change camera'], ['F', 'Full screen'], ['Escape or P', 'Pause']];
const touchKeys = () => [[{ stick: 'Joystick', arrows: 'Left and right arrows', tilt: 'Tilt the phone' }[cfg.by], cfg.by === 'tilt' ? 'Steer. How you hold it at the start is straight ahead' : 'Steer'], ['Right pedal', 'Accelerate'], ['Left pedal', 'Brake'], ['Tap brake while turning', 'Drift. On tarmac this needs 190 km/h'], ['Thumb between both', 'Gas and brake together'], ['Flag', 'Back to checkpoint. Twice: from standstill'], ['Round arrow', 'Restart the run']];
const padKeys = () => { const s = input.names.ok === 'X', n = input.names; return [['Left stick', 'Steer'], [s ? 'R2' : 'Right trigger', 'Accelerate'], [s ? 'L2' : 'Left trigger', 'Brake'], ['Tap brake while turning', 'Drift. On tarmac this needs 190 km/h'], [n.ok, 'Back to checkpoint. Twice: from standstill'], [n.back, 'Restart the run'], [n.cam, 'Change camera'], [s ? 'Options' : 'Menu', 'Pause']]; };
const TIPS = ['Steer first, then tap the brake: the car slides and keeps its speed.', 'Dirt, grass and ice slide by themselves. Just steer.', 'Go back to a checkpoint twice in a row to start from standstill.', 'The see-through cars are ghosts: the best laps of your friends, or your own. Drive right through them.'];
const onFilm = (s, c) => ({ clip: c, i: s.i, list: s.list, end: s.end, name: c.x.name, time: Math.max(0, c.t), total: c.x.lap.t, by: s.by, vs: s.beside?.name, speed: c.car?.speed || 0, frac: frac(c.car?.s ?? 0), marks: s.list.map(m => frac(c.x.rep.along(m.at))), def });
// phones show these pages as a sheet (sheet.js) instead of drawing them on the picture
const sheetPage = () => !isPhone || inVR() || !$('intro').hidden || film.film.show ? null : g.state === 'finish' ? g.finT > .9 ? 'finish' : null : (g.state === 'pause' || g.state === 'title') && ['pause', 'settings', 'controls'].includes(g.page) ? g.page : null;
function drawSheet() {
  const F = film.film; if (isPhone && !inVR() && $('intro').hidden && F.show && F.now) { sheet({ page: 'film', items: [], ...onFilm(F.show, F.now), close: film.stop }); return true; }
  const page = sheetPage(); if (!page) { sheet(null); return false; } const T = tabs();
  sheet({ page, def, items: PAGES[page](), fresh: () => PAGES[page](), sel: g.menuSel, back, tabs: T, tab: Math.min(g.tab, T.length - 1), time: g.time, result: g.result, friends: page === 'finish' ? friends.finish(def.id, g.result.t) : null, keys: page === 'controls' ? input.mode === 'pad' ? padKeys() : touchKeys() : null, watch: r => r.me ? watchBest() : watchRun(def.id, r.lap), more: page === 'finish' ? [['Highlights', () => watchBest()]] : null }); return true;
}
export function drawUi() {
  const onSheet = drawSheet(), h = hud; h.begin(); clearMenu(); const D = post.u.dim; if (!tv.session && !$('intro').hidden) { const w = innerWidth / innerHeight, f = Math.min(1, w / (W / H)); D.value = 0; showroom.near = Math.min(1, .14 + f); showroom.shift = w > 1.2 ? .3 : 0; showroom.lift = w > 1.2 ? 0 : .3; return; }
  showroom.near = 1; showroom.shift = .3; showroom.lift = 0; D.value = lerp(D.value, g.state === 'pause' ? .5 : g.state === 'title' && g.page !== 'main' ? .45 : 0, .2);
  if (g.state === 'load') { const d = info(g.loadId) || {}; screens.loading(h, { id: g.loadId, name: d.name || 'Driftline', blurb: d.blurb || '', p: g.loadP || 0, tip: TIPS[allTracks().indexOf(g.loadId) % TIPS.length] }); return; }
  if (film.film.show) { D.value = 0; const s = film.film.show, c = film.film.now; if (c) { highlights(h, { ...onFilm(s, c), bare: onSheet, hints: [[input.names.back, 'Close', 'ok']] }); wipe(h, film.film.wipe); } return; }
  const vr = inVR(), OK = input.names.ok, NO = input.names.back, both = [[OK, 'Select', 'ok'], [NO, 'Back', 'menu']], base = { def, best: g.best, sel: g.menuSel, pt: g.pt };
  if (g.state === 'count' && g.intro) screens.starting(h, { def, group: !!g.standing, a: clamp(g.count * 2, 0, 1) });
  if (g.state === 'race' || g.state === 'count' || (g.state === 'pause' && g.page === 'pause')) raceHud(h, g, input.mode === 'touch' && !vr);
  if ((g.state === 'race' || g.state === 'count') && !g.hint && !(g.splitT > 0) && isComputer && !vr && input.mode === 'keys' && !g.bot && (cfg.drives || 0) <= 3 && g.time < 5) screens.keyLine(h, clamp((5 - g.time) * 2, 0, 1));
  if (g.state === 'finish') wipe(h, film.film.wipe); if (g.state === 'finish' && !isPhone) screens.results(h, { ...base, result: g.result, friends: friends.finish(def.id, g.result.t), t: g.finT, items: PAGES.finish(), hints: [[input.names.cam, 'Highlights', 'cam'], both[0]] });
  else if (!onSheet && (g.state === 'title' || g.state === 'pause')) {
    if (g.page === 'main') screens.title(h, { ...base, items: PAGES.main() });
    if (g.page === 'pause') screens.paused(h, { ...base, time: g.time, items: PAGES.pause() });
    if (g.page === 'settings') screens.settings(h, { ...base, items: PAGES.settings(), tabs: tabs(), tab: Math.min(g.tab, tabs().length - 1), hints: both });
    if (g.page === 'controls') screens.controls(h, { ...base, vr, keys: input.mode === 'touch' ? touchKeys() : input.mode === 'pad' ? padKeys() : KEYS, hints: [both[1]] });
    if (g.page === 'friends') { const v = friends.view(ours); screens.friends(h, { ...base, ...v, hints: v.ready ? [...(input.mode === 'touch' && !vr ? [] : [[vr || input.mode === 'pad' ? 'Stick' : '< >', 'Track']]), [OK, v.lines[g.menuSel]?.run && !v.lines[g.menuSel].me ? 'Race this ghost' : 'Race', 'ok'], ...(v.lines[g.menuSel]?.run ? [[input.names.cam, 'Watch', 'cam']] : []), both[1]] : [[OK, 'Open the start page', 'ok'], both[1]] }); }
    if (g.page === 'tracks') { const L = [...cardList(), { add: 1, name: 'Add a Trackmania map', blurb: 'Opens the start page' }], c = L[Math.min(g.menuSel, L.length - 1)]; screens.tracks(h, { ...base, cards: L, top: g.top || 0, addText: vr ? 'Leaves the headset view, so you can pick a map file on the start page' : 'Pick a map file on the start page', hints: [[OK, c.add ? 'Open' : 'Race', 'ok'], ...(c.mine ? [[input.names.cam, g.sure === c.id ? 'Press again to remove' : 'Remove', 'cam']] : []), [NO, 'Back', 'menu']] }); }
  }
  if (vr && (tv.held || (g.state === 'title' && g.page === 'main' && g.t < 10) || (g.state === 'pause' && g.page === 'pause'))) {
    const t = tv.held ? 'Stick up or down: distance.  Left or right: size.' : 'Hold a grip button to move this screen', wd = h.width(t, 36) + 52; h.rect(960 - wd / 2, 992, wd, 58, tv.held ? PAL.hot : PAL.ink, .85, 12); h.text(t, 960, 1033, 36, { al: 'c', sh: 0 });
  }
}
export { ours };
