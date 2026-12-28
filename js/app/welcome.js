// The welcome of someone who opens a friend's link, or the game for the first time: a name, a car, and on to the track. How to play is one press away in every step.
// It begins while the track is still loading. Names come from other people: they are only ever set as text.
import { fmt } from '../hud.js';
import * as net from '../net.js';
import { freePaint, isPaint, paintName } from '../paints.js';
import { choose } from './colour.js';
import { $, cfg, g, store } from './core.js';
import { el, mark, name, swatches } from './friendspage.js';
import { dialog, race } from './startpage.js';

const { state } = net, { my } = state, D = $('welcome'), box = $('wbox'), wanted = new URLSearchParams(location.search).get('track');
let step = '', called = '', timer = 0, picked = false;
const known = () => { try { return Object.keys(localStorage).some(k => k.startsWith('driftline.best2.')); } catch { return false; } };
export function startWelcome() { if (net.online && (state.invite || (!my.name && !store.get('welcomed', 0) && !known()))) dialog('welcome'); }

const list = L => L.length < 2 ? L[0] || '' : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`;
// who invites, above every step
function calling() {
  if (!state.invite) return state.error && !state.board ? state.error : ''; const h = state.host, by = net.inviter()?.name; if (!h) return state.error || 'A friend invited you'; if (by) return `${by} invited you`; const M = h.members.map(m => m.name); return M.length ? `You are invited by ${list(M.length > 3 ? [...M.slice(0, 2), `${M.length - 2} others`] : M)}` : `You are invited to ${h.name}`;
}
const say = () => el('p', { className: 'say', role: 'status' }), title = textContent => el('h2', { id: 'wh', textContent }), help = () => el('button', { type: 'button', className: 'quiet small', textContent: 'How to play', onclick: () => dialog('drive') });
const later = text => el('button', { type: 'button', className: 'link', textContent: text, onclick: () => { skipped(); D.close(); } }); // the note comes first: the browser tells about the closing later, and by then the page may be gone
const skipped = () => { if (!state.invite) store.set('welcomed', 1); };
async function doing(b, s, go) { const t = b.textContent; b.disabled = true; b.textContent = 'One moment'; s.textContent = ''; try { await go(); } catch (e) { s.textContent = e.message; b.disabled = false; b.textContent = t; } }

let typed = '';
const STEPS = {
  name() {
    const i = el('input', { value: typed || my.name, maxLength: 20, autocomplete: 'nickname', spellcheck: false, required: true, enterKeyHint: 'next', oninput: () => { typed = i.value; } });
    return [title(state.invite ? 'What should friends call you?' : 'Welcome to Driftline'), state.invite ? null : el('p', { textContent: 'Race the ghosts of your friends, whenever you like. First, your name.' }), el('form', { onsubmit: e => { e.preventDefault(); typed = i.value.trim(); if (typed) go('car'); } }, el('label', {}, el('span', { textContent: 'Your name' }), i), el('button', { className: 'small', textContent: 'Next' })),
      el('div', { className: 'foot' }, help(), later(state.invite ? 'Not now' : 'Play without a name')), el('p', { className: 'fine', textContent: 'Everyone with your group\'s link sees your name, car and laps. You can delete them in Friends at any time.' })];
  },
  car() {
    if (!picked) { picked = true; if (net.driverOf(cfg.livery)) { const c = freePaint((state.host?.members || []).map(m => m.car).filter(isPaint)); if (c) choose(c); } }
    const cars = el('div', { className: 'cars', role: 'group', 'aria-label': 'Colour of your car' }), about = el('p', {}), s = say(), draw = () => { cars.replaceChildren(...swatches(() => { draw(); cars.querySelector('[aria-pressed=true]')?.focus(); })); about.textContent = `${paintName(cfg.livery)}. Friends see your ghost in this colour.${cars.querySelector(':disabled') ? ' The faded ones are taken.' : ''}`; }; draw();
    const b = el('button', { className: 'small', textContent: state.invite ? 'Join' : 'Done', onclick: () => doing(b, s, async () => { await net.enroll(typed || my.name); go('ready'); }) });
    return [title('Choose your car'), cars, about, s, el('div', { className: 'foot' }, b, help(), el('button', { type: 'button', className: 'link', textContent: 'Back', onclick: () => go('name') }))];
  },
  join() { const s = say(), b = el('button', { className: 'small', textContent: 'Join', onclick: () => doing(b, s, async () => { await net.enroll(); go('ready'); }) }); return [title(state.host?.name ? `Join ${state.host.name}` : 'Join your friends'), el('p', { textContent: `You race as ${my.name}.` }), s, el('div', { className: 'foot' }, b, help(), later('Not now'))]; },
  ready() {
    const id = net.isTrack(wanted) ? wanted : null, T = id ? net.times(id).filter(r => !r.me) : [], others = net.everyone(id || cfg.track).filter(r => !r.me), b = el('button', { className: 'small', textContent: '' });
    b.onclick = () => { D.close(); if (!id) dialog('tracks'); else if (!$('room').hidden) $('room').click(); else if (!$('dark').hidden) $('dark').click(); else race(); };
    const tick = () => { b.disabled = !g.ready; b.textContent = g.ready ? id ? 'Race' : 'Choose a track' : `Loading ${Math.round((g.loadP || 0) * 100)}%`; }; tick(); timer = setInterval(tick, 200);
    return [title(id ? name(id) : `You're in, ${my.name}`), id ? el('p', { textContent: T.length ? 'The times to beat. These cars race along with you.' : 'Nobody has a time here yet. Yours will be the first.' }) : others.length ? el('p', { textContent: `You race ${list(others.length > 5 ? [...others.slice(0, 4).map(r => r.name), `${others.length - 4} more`] : others.map(r => r.name))}. Their cars drive along on every track they have raced.` }) : el('p', { textContent: 'Pick a track and set a time. You can invite friends to beat it.' }),
      T.length ? el('div', { className: 'rivals' }, el('table', {}, el('tbody', {}, ...T.map(r => el('tr', {}, el('td', {}, mark(r.car), r.name), el('td', { textContent: fmt(r.ms / 1000) })))))) : null, el('div', { className: 'foot' }, b, help(), id ? later('Main menu') : null)];
  },
};
function go(to) { step = to; clearInterval(timer); called = calling(); D.classList.toggle('plain', to === 'name' || to === 'join'); D.classList.toggle('high', to === 'name'); box.replaceChildren(...[called ? el('p', { className: 'call', textContent: called }) : null, ...STEPS[to]()].filter(Boolean)); D.scrollTop = 0; if (to === 'car') box.querySelector('[aria-pressed=true]')?.focus(); else if (to === 'ready') box.querySelector('.foot button')?.focus(); }
export function drawWelcome() { document.body.classList.add('welcoming'); go(state.invite && my.name ? 'join' : my.name ? 'ready' : 'name'); }
D.addEventListener('close', () => { clearInterval(timer); step = ''; document.body.classList.remove('welcoming'); skipped(); });
// news about the group while a step is open: redrawn, except where the player may be typing, there only the line above changes
net.onChange(() => { if (!step) return; if (step === 'name') { const t = calling(), c = box.querySelector('.call'); if (t !== called) { called = t; if (c) c.textContent = t; else if (t) box.prepend(el('p', { className: 'call', textContent: t })); } } else if (step === 'ready' || (step === 'join' && !box.querySelector(':disabled'))) go(step); });
