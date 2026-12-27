// Raises the version and rewrites the file list in index.html and lab.html, so no browser mixes old and new files. Run it last, just before pushing to main:
// node tools/version.mjs        next version
// node tools/version.mjs --list only refresh the file list (after adding or removing a file in js/)
import fs from 'fs'; import path from 'path';
process.chdir(path.join(import.meta.dirname, '..'));
const rep = 'js/report.js', s = fs.readFileSync(rep, 'utf8'), was = +s.match(/VERSION = (\d+)/)[1], v = process.argv.includes('--list') ? was : was + 1;
fs.writeFileSync(rep, s.replace(/VERSION = \d+/, `VERSION = ${v}`));
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : e.name.endsWith('.js') ? [`${d}/${e.name}`] : []);
const files = [...walk('js').filter(f => f !== 'js/main.js' && f !== 'js/labpage.js'), 'vendor/gbx.js'].sort();
for (const page of ['index.html', 'lab.html']) {
  const h = fs.readFileSync(page, 'utf8');
  fs.writeFileSync(page, h.replace(/<script type="importmap">.*?<\/script>/s, `<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(files.map(f => ['./' + f, `./${f}?v=${v}`])) })}</script>`).replace(/(js\/main\.js|js\/labpage\.js|img\/controls\.png)(\?v=\d+)?"/g, `$1?v=${v}"`));
}
console.log(`version ${v}, ${files.length} files`);
