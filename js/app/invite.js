// Inviting friends: the button during a race, and the dialog with the two links, one to a track and one to the whole game.
// A link leads into a group. Who has none yet gets one here, so all that is asked for is a name.
import { fmt } from '../hud.js';
import * as net from '../net.js';
import { TRACKS } from '../tracks/index.js';
import { $, canvas, cfg, g, input, tv } from './core.js';
import { ask, el, name } from './friendspage.js';
import { pause } from './pages.js';
import { dialog, startPage } from './startpage.js';

const { my } = net.state, now = $('invitenow'), shares = () => !!navigator.share;
let live = null, track = null;
// from the game's own menus. In the headset view nothing can be typed or shared, so there it is on the start page
export const openInvite = () => { if (tv.session) startPage('invite'); else dialog('invite'); };
export function watchInvite() { // once per picture
  if (document.querySelector('dialog[open]')) input.flush(); // the game's menu below must not hear what is meant for the dialog
  const on = net.online && $('intro').hidden && (g.state === 'race' || g.state === 'count'); if (on !== live) { live = on; now.hidden = !on; }
}
now.onclick = () => { pause(); openInvite(); };
$('invite').addEventListener('close', () => { if ($('intro').hidden) { canvas.focus(); input.flush(); } });

const words = id => { if (!id) return 'Race me in Driftline'; const best = net.times(id).find(r => r.me)?.ms ?? (id === cfg.track && g.best ? g.best * 1000 : null); return best ? `I drove ${fmt(best / 1000)} on ${name(id)}. Can you beat my ghost?` : `Race me on ${name(id)}`; };
function link(id, title, about) { // one link: what it opens, and buttons to send and copy it
  const url = net.inviteLink(id), say = el('span', { role: 'status' }), show = () => { const i = el('input', { readOnly: true, value: url, 'aria-label': title }); if (!box.querySelector('input')) box.append(i); box.querySelector('input').select(); };
  const copy = async () => { try { await navigator.clipboard.writeText(url); say.textContent = 'Copied. Paste it in a message.'; } catch { say.textContent = 'Copy the link below.'; show(); } };
  const send = async () => { try { await navigator.share({ title: 'Driftline', text: words(id), url }); } catch (e) { if (e.name !== 'AbortError') copy(); } };
  const box = el('div', { className: 'send' }, el('div', {}, el('b', { textContent: title }), el('span', { textContent: about })), shares() ? el('button', { className: 'small', textContent: 'Send', 'aria-label': `Send: ${title}`, onclick: send }) : null, el('button', { className: shares() ? 'quiet small' : 'small', textContent: 'Copy link', 'aria-label': `Copy the link: ${title}`, onclick: copy }), say); return box;
}
export async function drawInvite(about = cfg.track) {
  track = TRACKS.includes(about) ? about : null; const box = $('ibody'), p = (textContent, className = '') => el('p', { textContent, className });
  if (!my.name) { box.replaceChildren(p('Your friends race your best laps, whenever they like. What should they call you?'), ask({ label: 'Your name', button: 'Next', most: 20, big: true, go: v => net.setName(v).then(() => { drawInvite(about); return ''; }) }), p('Your name, your car\'s colour and the laps you finish are then shared with everyone who has your group\'s link. You can delete them in Friends at any time.', 'fine')); return; }
  if (!my.group) { const w = p('Making your links'); box.replaceChildren(w); try { await net.myGroup(); } catch (e) { box.replaceChildren(p(e.message, 'say'), el('button', { className: 'small', textContent: 'Try again', onclick: () => drawInvite(about) })); return; } }
  const G = my.groups.find(x => x.code === my.group);
  box.replaceChildren(...[my.groups.length > 1 ? el('label', {}, el('span', { textContent: 'Group' }), el('select', { onchange: e => { net.showGroup(e.target.value); drawInvite(about); } }, ...my.groups.map(x => el('option', { value: x.code, textContent: x.name, selected: x.code === my.group })))) : null,
    track ? link(track, `Race me on ${name(track)}`, 'Opens this track') : p('A map from your own file is only on this device, so friends can\'t open it.'), link(null, 'The whole game', 'All tracks to choose from'),
    p(`Friends choose a name and a car, and join your group, ${G?.name}. Anyone with a link can join.`, 'fine')].filter(Boolean));
}
