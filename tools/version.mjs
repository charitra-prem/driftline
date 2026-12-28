// Raises the version and rewrites the file list in index.html and lab.html, so no browser mixes old and new files. Run it last, just before pushing to main:
// node tools/version.mjs        next version
// node tools/version.mjs --list only refresh the file list (after adding or removing a file in js/)
import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
process.chdir(path.join(import.meta.dirname, '..'));
// phones load half-size copies of these, so a new or changed picture without its copy would break the game there
const half = JSON.parse(fs.readFileSync('assets/half/list.json', 'utf8')), old = ['ground', 'rocks', 'car', 'near', 'ultra', 'ultra/props', 'trees'].flatMap(d => fs.readdirSync('assets/' + d).map(f => `${d}/${f}`)).filter(f => f.endsWith('.webp') && !f.endsWith('-bark.webp') && !/^ultra\/(oak|ash|tall)-/.test(f) && half[f] !== crypto.createHash('sha1').update(fs.readFileSync('assets/' + f)).digest('hex').slice(0, 12));
if (old.length) { console.error(`run python3 tools/half.py first, these pictures have no fresh copy for phones: ${old.join(', ')}`); process.exit(1); }
for (const f of ['js', 'test', 'tools'].flatMap(d => fs.readdirSync(d, { recursive: true }).map(f => `${d}/${f}`)).concat('index.html', 'lab.html').filter(f => /\.(m?js|html|py)$/.test(f))) if (/^(<{7} |>{7} )/m.test(fs.readFileSync(f, 'utf8'))) { console.error(`unfinished merge in ${f}`); process.exit(1); }
const rep = 'js/report.js', s = fs.readFileSync(rep, 'utf8'), was = +s.match(/VERSION = (\d+)/)[1], v = process.argv.includes('--list') ? was : was + 1;
fs.writeFileSync(rep, s.replace(/VERSION = \d+/, `VERSION = ${v}`));
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : e.name.endsWith('.js') ? [`${d}/${e.name}`] : []);
const files = [...walk('js').filter(f => f !== 'js/main.js' && f !== 'js/labpage.js'), 'vendor/gbx.js'].sort();
for (const page of ['index.html', 'lab.html']) {
  const h = fs.readFileSync(page, 'utf8');
  fs.writeFileSync(page, h.replace(/<script type="importmap">.*?<\/script>/s, `<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(files.map(f => ['./' + f, `./${f}?v=${v}`])) })}</script>`).replace(/(js\/main\.js|js\/labpage\.js|img\/controls\.png)(\?v=\d+)?"/g, `$1?v=${v}"`));
}
console.log(`version ${v}, ${files.length} files`);
