// The game moved from its first address on github.io to charitraarora.com. A browser keeps names, times and maps per address, so whoever
// opens the old address is sent on with everything saved here, to the same place (invite, track). moved.html takes it in over there.
// It travels behind the # of the address, which browsers never send to a server. The copy here stays, so nothing is lost if it goes wrong.
const NEW = window.movedTo || 'https://charitraarora.com/driftline/', MOST = 1.4e6; // browsers refuse addresses above about 2 million letters
const rank = k => ['driftline.net', 'driftline.outbox', 'driftline.cfg', 'driftline.welcomed', 'driftline.pads'].includes(k) ? 0 : k.startsWith('driftline.best2.') ? 1 : k === 'driftline.maps' ? 2 : 3;
async function pack(o) {
  let b = new Blob([JSON.stringify(o)]), how = 'j'; if (window.CompressionStream) { b = await new Response(b.stream().pipeThrough(new CompressionStream('gzip'))).blob(); how = 'z'; }
  const url = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); }); return how + url.slice(url.indexOf(',') + 1).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function saved() {
  let L = []; try { L = Object.keys(localStorage).filter(k => k.startsWith('driftline.') && k !== 'driftline.report').sort((a, b) => rank(a) - rank(b)); } catch { /* storage is off */ }
  for (; L.length; L = L.slice(0, Math.floor(L.length * .8))) { const s = await pack(Object.fromEntries(L.map(k => [k, localStorage.getItem(k)]))); if (s.length < MOST) return s; }
  return '';
}
const page = document.documentElement; page.style.visibility = 'hidden';
try {
  const r = await fetch(NEW + 'moved.html', { cache: 'no-store', signal: AbortSignal.timeout?.(6000) }); if (!r.ok || !(await r.text()).includes('driftline-moved')) throw new Error('the new address does not answer');
  const s = await saved(); location.replace(NEW + (s ? 'moved.html' : '') + location.search + (s ? '#' + s : ''));
} catch (e) { console.warn('staying here:', e); page.style.visibility = ''; } // the game still works at this address
