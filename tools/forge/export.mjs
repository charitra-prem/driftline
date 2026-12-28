// Turns a row the loop found into a track file. node tools/forge/export.mjs out/forge/stunt-13.json 0 '{"id":"my-track","name":"My Track","theme":"coast","weather":"night","blurb":"One line","seed":5}'
// It only writes js/tracks/<id>.js. Medals are measured here; add the id to js/tracks/index.js by hand.
import fs from 'fs'; import { lay } from './pieces.mjs'; import { drive, quick } from './judge.mjs'; import { buildPath, buildRoad, Collider } from '../../js/track.js';
const [, , file, n, more] = process.argv, info = JSON.parse(more), g = JSON.parse(fs.readFileSync(file, 'utf8'))[+n].g, l = lay(g), show = o => `{ ${Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'object' ? show(v) : typeof v === 'string' ? `'${v}'` : v}`).join(', ')} }`;
const path = buildPath({ points: l.points, pads: l.pads }), col = quick(new Collider(path, buildRoad(path))), best = Math.min(...[.8, .9, 1, 1.1].map(skill => drive(path, col, { skill })).filter(r => r.ok).map(r => r.t)), r = x => Math.round(x * 2) / 2;
const { id, name, theme, weather, blurb, seed, ...rest } = info; fs.writeFileSync(`js/tracks/${id}.js`, `// ${name}: ${blurb}. Found by the loop in tools/forge.
export default {
  id: '${id}', name: '${name}', theme: '${theme}', weather: '${weather}', seed: ${seed}, blurb: '${blurb}',${Object.entries(rest).map(([k, v]) => ` ${k}: ${JSON.stringify(v)},`).join('')}
  medals: [${[r(best * 1.0), r(best * 1.06), r(best * 1.18), r(best * 1.5)].join(', ')}],
  points: [
${l.points.map(p => '    ' + show(p) + ',').join('\n')}
  ],
  pads: [${l.pads.map(show).join(', ')}],
};
`); console.log(id, 'best', best.toFixed(2), 's,', l.marks.map(m => m.kind).join(' '));
