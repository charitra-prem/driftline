// The game moved from its first address on github.io to charitraarora.com. A browser keeps names, times and maps per address, so they
// have to be carried over once per device. Whoever opens the old address is sent on with everything saved here, to the same place (invite,
// track). Whoever opens the new address for the first time is sent past the old one, which does the same. moved.html takes it in.
// It travels behind the # of the address, which browsers never send to a server. The copy at the old address stays, so nothing is lost if it goes wrong.
const NEW = 'https://charitraarora.com/driftline/', OLD = 'https://charitra-prem.github.io/driftline/', MOST = 1.4e6; // browsers refuse addresses above about 2 million letters
const rank = k => ['driftline.net', 'driftline.outbox', 'driftline.cfg', 'driftline.welcomed', 'driftline.pads'].includes(k) ? 0 : k.startsWith('driftline.best2.') ? 1 : k === 'driftline.maps' ? 2 : 3;
async function pack(o) {
  let b = new Blob([JSON.stringify(o)]), how = 'j'; if (window.CompressionStream) { b = await new Response(b.stream().pipeThrough(new CompressionStream('gzip'))).blob(); how = 'z'; }
  const url = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(b); }); return how + url.slice(url.indexOf(',') + 1).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function saved() {
  let L = []; try { L = Object.keys(localStorage).filter(k => k.startsWith('driftline.') && !['driftline.report', 'driftline.moved', 'driftline.asked'].includes(k)).sort((a, b) => rank(a) - rank(b)); } catch { /* storage is off */ }
  for (; L.length; L = L.slice(0, Math.floor(L.length * .8))) { const s = await pack(Object.fromEntries(L.map(k => [k, localStorage.getItem(k)]))); if (s.length < MOST) return s; }
  return '';
}
const page = document.documentElement, there = async (u, sign, ms) => { const r = await fetch(u, { cache: 'no-store', signal: AbortSignal.timeout?.(ms) }); if (!r.ok || !(await r.text()).includes(sign)) throw new Error('no answer from ' + u); };
page.style.visibility = 'hidden';
try {
  if (location.href.startsWith(NEW)) { // first time on this device: is there something at the old address? The number proves that the answer belongs to this question
    let n = 0; try { n = JSON.parse(localStorage.getItem('driftline.asked'))?.n || 0; } catch { /* unreadable */ } if (n >= 3) throw new Error('asked often enough');
    await there(OLD + 'moved.js', 'driftline-asks', 4000); const id = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('driftline.asked', JSON.stringify({ n: n + 1, id })); location.replace(OLD + location.search + '#driftline-asks=' + id);
  } else {
    const id = location.hash.match(/^#driftline-asks=([0-9a-f]{24})$/)?.[1] || ''; await there(NEW + 'moved.html', 'driftline-moved', 6000); location.replace(NEW + 'moved.html' + location.search + '#' + id + '.' + await saved());
  }
} catch (e) { console.warn('staying here:', e); page.style.visibility = ''; } // the game works at either address
