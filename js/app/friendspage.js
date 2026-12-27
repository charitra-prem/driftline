// Friends on the start page: choosing a name, making and joining groups, the invite link, the boards, and the line that says who invited or beat you.
// The styles are in index.html under "friends". Names come from other people: they are only ever set as text.
import { fmt } from '../hud.js';
import * as net from '../net.js';
import { NAMES, PAINTS, paintName } from '../paints.js';
import { TRACKS } from '../tracks/index.js';
import { choose as wear, startColour } from './colour.js';
import { $, cfg } from './core.js';
import { choose } from './friends.js';
import { ours } from './pages.js';
import { dialog, pickTrack, race, showRun, status } from './startpage.js';

const { state } = net, { my } = state;
const el = (tag, set = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(set)) if (k in e) e[k] = v; else e.setAttribute(k, v); e.append(...kids.filter(k => k != null)); return e; };
const name = id => ours[id]?.name || id, groupOf = code => my.groups.find(g => g.code === code);
let track = null, mode = '', board = null;

// a field with a button. `go(value)` may fail: the message then shows below
function ask({ label, button, value = '', most, hint, go, big, upper }) {
  const box = el('input', { value, maxLength: most, autocomplete: 'off', spellcheck: false, required: true, 'aria-label': label }), b = el('button', { textContent: button, className: big ? 'small' : 'quiet small' }), say = el('p', { className: 'say', role: 'status' }); if (upper) box.autocapitalize = 'characters'; if (hint) box.placeholder = hint;
  return el('form', { onsubmit: async e => { e.preventDefault(); const v = box.value.trim(); if (!v) return; b.disabled = true; say.textContent = ''; try { say.textContent = await go(v) || ''; } catch (x) { say.textContent = x.message; } b.disabled = false; } }, el('label', {}, el('span', { textContent: label }), box), b, say);
}
// a button that wants a second press
const twice = (text, go) => { const b = el('button', { className: 'link', textContent: text, onclick: async () => { if (!b.sure) { b.sure = true; b.textContent = 'Press again: ' + text.toLowerCase(); return; } b.disabled = true; try { await go(); } catch (e) { b.textContent = e.message; b.disabled = b.sure = false; } } }); return b; };
const codeIn = v => (v.match(/group=([a-z0-9]{8})/i)?.[1] || v).toUpperCase(); // a code or a whole link
const join = v => { const c = codeIn(v); if (!/^[A-Z0-9]{8}$/.test(c)) throw new Error('A code has 8 letters and numbers. You can also paste the whole link.'); return net.joinGroup(c).then(() => ''); };

function invite() {
  const b = el('button', { className: 'small', textContent: navigator.share ? 'Send the invite link' : 'Copy the invite link' }), url = el('input', { readOnly: true, value: net.inviteLink(track), 'aria-label': 'Invite link', onfocus: () => url.select() }), say = el('p', { className: 'say', role: 'status' });
  b.onclick = async () => { url.value = net.inviteLink(track); try { if (navigator.share) await navigator.share({ title: 'Driftline', text: `Race my ghost on ${name(track)}`, url: url.value }); else { await navigator.clipboard.writeText(url.value); say.textContent = 'Copied. Send it to a friend.'; } } catch (e) { if (e.name !== 'AbortError') { url.focus(); say.textContent = 'Copy the link from the box.'; } } };
  return el('div', { className: 'invite' }, el('div', { className: 'row' }, b, url), say);
}

const mark = car => { const i = el('i', { className: 'car' }); i.style.background = PAINTS[car][2]; return i; };
// your car: every colour, those of friends cannot be pressed
function drawCars() {
  cars.replaceChildren(...NAMES.map(c => { const by = net.driverOf(c), b = el('button', { type: 'button', disabled: !!by, title: by ? `${paintName(c)}: ${by.name}` : paintName(c), 'aria-label': by ? `${paintName(c)}, taken by ${by.name}` : paintName(c), 'aria-pressed': String(c === cfg.livery), onclick: () => { wear(c); drawCars(); cars.querySelector('[aria-pressed=true]').focus(); } }); b.style.background = PAINTS[c][2]; return b; }));
  const m = state.moved; said.textContent = m ? `${m.name} already drives ${paintName(m.car)}, so your car is now ${paintName(my.car)}.` : `Your car is ${paintName(cfg.livery)}. Friends see your ghost in this colour.`;
}
const cars = el('div', { className: 'cars', role: 'group', 'aria-label': 'Colour of your car' }), said = el('p', { className: 'say', role: 'status' }), yourCar = () => { drawCars(); return el('div', { className: 'yourcar' }, cars, said); };

function drawBoard() {
  const L = net.everyone(track), top = L[0]?.ms, seen = new Set(net.news().map(n => n.track));
  board.replaceChildren(
    el('div', { className: 'chips', role: 'group', 'aria-label': 'Track' }, ...TRACKS.map(id => el('button', { textContent: name(id), className: 'chip' + (seen.has(id) ? ' new' : ''), 'aria-pressed': String(id === track), onclick: () => { track = id; drawBoard(); board.querySelector('[aria-pressed=true]').focus(); } }))),
    L.length ? el('table', {}, el('tbody', {}, ...L.map((r, i) => el('tr', { className: r.me ? 'me' : '' }, el('td', { textContent: r.ms != null ? i + 1 : '' }), el('td', {}, mark(r.car), r.name + (r.me ? ' (you)' : '')), el('td', { textContent: r.ms == null ? 'No time yet' : fmt(r.ms / 1000) }), el('td', { textContent: i && r.ms != null ? fmt((r.ms - top) / 1000, 1) : '' }), el('td', {}, r.ms != null && !r.me ? el('button', { className: 'quiet small', textContent: 'Race', 'aria-label': `Race the ghost of ${r.name}`, onclick: () => raceThem(track, r) }) : null, r.run ? el('button', { className: 'link', textContent: 'Watch', 'aria-label': `Watch the highlights of ${r.name}`, onclick: () => { $('friends').close(); showRun(track, r); } }) : null)))))
      : el('p', { className: 'say', textContent: state.error || 'Loading the times' }),
    ...(L.length && state.error ? [el('p', { className: 'say', textContent: 'These times may be old. ' + state.error })] : []));
}
async function raceThem(id, r) { choose(id, r); $('friends').close(); if (id !== cfg.track) await pickTrack(id); if (id !== cfg.track) return; if ($('flat').hidden) status(`Next: the ghost of ${r.name}, ${fmt(r.ms / 1000)}`); else race(); }

const modeNow = () => !my.name ? 'name' + (state.host?.code || '') : !my.group ? 'group' : 'board' + my.group + my.groups.length + my.name;
export function drawFriends(fresh) {
  if (!$('friends').open) return; if (fresh) track = TRACKS.includes(cfg.track) ? cfg.track : TRACKS[0]; if (!fresh && mode === modeNow()) { if (board) { drawBoard(); drawCars(); } return; } mode = modeNow(); board = null; const box = $('fbody'), set = (...k) => box.replaceChildren(...k.filter(Boolean)), p = t => el('p', { textContent: t });
  if (!my.name) {
    const n = net.waiting(), from = state.host; $('friendsh').textContent = from ? `Join ${from.name}` : 'Race your friends'; return set(p(from ? `${from.members.length > 3 ? `${from.members.slice(0, 2).map(m => m.name).join(', ')} and ${from.members.length - 2} others race` : `${from.members.map(m => m.name).join(', ').replace(/, ([^,]*)$/, ' and $1') || 'Nobody'} race${from.members.length > 1 ? '' : 's'}`} here. Choose a name to see their times and race their ghosts.` : 'See each other\'s times on every track and race each other\'s ghosts, whenever you like. No account needed.'),
      ask({ label: 'Your name', button: from ? 'Join' : 'Save', most: 20, big: true, go: v => net.setName(v).then(() => '') }), el('p', { className: 'fine', textContent: `From then on, your name and every lap you finish go to Driftline's score server${n ? `, together with ${n === 1 ? 'the lap' : `the ${n} laps`} you have already driven` : ''}. Anyone with your group's link can see them. You can delete it all here at any time. Your own Trackmania maps are never sent.` }));
  }
  const code = ask({ label: 'Group code or link', button: 'Join', most: 300, upper: true, go: join });
  const make = ask({ label: 'Name of the group', button: 'Make a group', most: 30, big: !my.group, hint: 'Friday racers', go: v => net.makeGroup(v).then(() => '') });
  const me = [ask({ label: 'Your name', button: 'Change', value: my.name, most: 20, go: v => net.setName(v).then(() => { net.refresh(); return 'Saved.'; }) }), el('p', {}, twice('Delete me and all my laps', net.deleteMe))];
  if (!my.group) { $('friendsh').textContent = `Hello, ${my.name}`; return set(p('Make a group and send your friends the link, or join one of theirs.'), make, code, el('details', {}, el('summary', { textContent: 'Your name and data' }), ...me)); }
  $('friendsh').textContent = groupOf(my.group)?.name || 'Friends'; board = el('div', { className: 'board' });
  set(my.groups.length > 1 ? el('label', { className: 'which' }, el('span', { textContent: 'Group' }), el('select', { onchange: e => net.showGroup(e.target.value) }, ...my.groups.map(g => el('option', { value: g.code, textContent: g.name, selected: g.code === my.group })))) : null, board, yourCar(), invite(),
    el('details', {}, el('summary', { textContent: 'Your name, groups and data' }), ...me, el('h3', { textContent: 'Another group' }), make, code, el('p', {}, twice(`Leave ${groupOf(my.group)?.name || 'this group'}`, () => net.leaveGroup(my.group))))); drawBoard();
}

// the line on the start page: an invitation, or who beat you since you last looked
function drawCall() {
  const box = $('call'), n = net.news(), [a] = n; box.hidden = true; $('fbtn').classList.toggle('new', !!(a || state.invite)); const show = (text, button, go) => { box.hidden = false; box.replaceChildren(el('p', { textContent: text }), el('button', { className: 'small', textContent: button, onclick: go })); };
  if (state.invite && state.host) { const b = state.host.tracks?.[cfg.track]?.players?.[0]; show(b ? `${state.host.name}: ${b.name} drove ${fmt(b.ms / 1000)}` : `Join ${state.host.name}`, 'Join', () => my.name ? net.joinGroup(state.invite).catch(e => status(e.message)) : dialog('friends')); }
  else if (state.invite === null && state.error && !my.group) status(state.error);
  else if (a) show(n.length > 1 ? `${n.length} times beaten` : `${a.name} beat you on ${name(a.track)}`, n.length > 1 ? 'Show' : 'Race', () => { if (n.length > 1) { dialog('friends'); return; } net.newsSeen(); drawCall(); raceThem(a.track, a); });
}
export function startFriends() { if (!net.online) return; $('fbtn').hidden = false; startColour(status); net.onChange(() => { drawCall(); drawFriends(); }); drawCall(); $('friends').addEventListener('close', () => { net.newsSeen(); drawCall(); }); }
