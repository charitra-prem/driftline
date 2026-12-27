// The score server on this computer, with an empty database that is thrown away: the same Worker and migrations as online, run by wrangler.
// node local.mjs  starts it next to the game and prints the address to open
import { spawn, spawnSync } from 'child_process'; import fs from 'fs'; import http from 'http'; import os from 'os'; import path from 'path';
const here = import.meta.dirname, root = path.join(here, '..'), bin = path.join(here, 'node_modules/wrangler/bin/wrangler.js'), env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1', CLOUDFLARE_CF_FETCH_ENABLED: 'false' };
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
export async function start(o) { for (let i = 0; ; i++) try { return await once(o); } catch (e) { if (i > 2 || !/already in use/.test(e.message)) throw e; } } // another test may have taken the port in between
async function once({ quiet = true } = {}) {
  const files = {}, web = http.createServer((q, s) => { const f = decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'), send = d => { s.writeHead(d ? 200 : 404, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); s.end(d); }; if (files[f]) send(files[f]); else fs.readFile(path.join(root, path.normalize(f)), (e, d) => send(e ? null : d)); }); // files: replaced by a test
  await new Promise(f => web.listen(0, '127.0.0.1', f)); const game = `http://127.0.0.1:${web.address().port}/`, data = fs.mkdtempSync(path.join(os.tmpdir(), 'driftline-')), free = http.createServer(); await new Promise(f => free.listen(0, '127.0.0.1', f)); const port = free.address().port; await new Promise(f => free.close(f));
  const m = spawnSync(process.execPath, [bin, 'd1', 'migrations', 'apply', 'driftline', '--local', '--persist-to', data], { cwd: here, env, encoding: 'utf8' }); if (m.status) throw new Error(m.stdout + m.stderr);
  const dev = spawn(process.execPath, [bin, 'dev', '--ip', '127.0.0.1', '--port', port, '--persist-to', data, '--var', 'GAME:' + game, '--var', 'ASK_AGAIN:1000'], { cwd: here, env, stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; for (const s of [dev.stdout, dev.stderr]) s.on('data', d => { out += d; if (!quiet) process.stdout.write(d); });
  const url = `http://127.0.0.1:${port}`, stop = () => { dev.kill(); web.close(); web.closeAllConnections(); fs.rmSync(data, { recursive: true, force: true }); };
  for (let i = 0; ; i++) { if (i > 120 || dev.exitCode !== null) { stop(); throw new Error('the server did not start\n' + out); } try { await fetch(url); break; } catch { await new Promise(f => setTimeout(f, 250)); } }
  return { url, game, files, stop, log: () => out, sql: q => JSON.parse(spawnSync(process.execPath, [bin, 'd1', 'execute', 'driftline', '--local', '--persist-to', data, '--json', '--command', q], { cwd: here, env, encoding: 'utf8' }).stdout)[0].results };
}
if (process.argv[1] === import.meta.filename) { const s = await start({ quiet: false }); console.log(`\nOpen ${s.game}?server=${s.url}`); process.on('SIGINT', () => { s.stop(); process.exit(0); }); }
