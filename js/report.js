// A small log of what happened on this device: start-up steps, errors and frame rate. It stays in the browser
// until the player chooses to send it, which opens a pre-filled GitHub issue they can read first.
const KEY = 'driftline.report', ISSUES = 'https://github.com/quite-a-character-chatty/driftline/issues/new';
export const VERSION = 78;
const t0 = performance.now(); let lines = [], older = '';
try { older = localStorage.getItem(KEY) || ''; } catch { /* storage is off */ }
const keep = () => { try { localStorage.setItem(KEY, lines.join('\n')); } catch { /* storage is off */ } };
export function log(...a) { if (lines.length > 140) lines.splice(20, 1); lines.push(((performance.now() - t0) / 1000).toFixed(1) + 's  ' + a.map(x => x instanceof Error ? `${x.name}: ${x.message}` : typeof x === 'string' ? x : JSON.stringify(x)).join(' ')); keep(); }
export const text = () => lines.join('\n') + (older ? '\n\n--- visit before this one ---\n' + older : '');
export const link = () => ISSUES + '?title=' + encodeURIComponent('Headset report') + '&body=' + encodeURIComponent('```\n' + text().slice(-3800) + '\n```');
addEventListener('error', e => log('ERROR', e.message, (e.filename || '').split('/').pop() + ':' + e.lineno)); addEventListener('unhandledrejection', e => log('ERROR', e.reason instanceof Error ? e.reason : String(e.reason)));
log('opened', 'version ' + VERSION, navigator.userAgent);
// frame times, summed up every five seconds while in the headset
let n = 0, sum = 0, worst = 0, cpu = 0;
export function tick(dt, ms, info) { n++; sum += dt; worst = Math.max(worst, dt); cpu += ms; if (sum < 5) return; log(`${(n / sum).toFixed(0)} fps, slowest ${(worst * 1000).toFixed(0)} ms, script ${(cpu / n).toFixed(1)} ms,`, info()); n = sum = worst = cpu = 0; }
