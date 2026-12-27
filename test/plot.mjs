import {buildPath,buildRoad} from '../js/track.js'; import fs from 'fs';
const def=(await import('../js/tracks/'+(process.argv[2]||'tidebreaker')+'.js')).default; const p=buildPath(def); const {S,N}=p; console.log('len',p.length.toFixed(0),'N',N,'cps',p.cps.map(i=>i*2).join(' '),'fin',p.finishI*2,'loop',p.loopRange,'pads',p.pads.map(q=>q.s+':'+q.k).join(' '));
let worst=[];for(let i=0;i<N;i+=2)for(let j=i+40;j<N;j+=2){if(S[i].loop&&S[j].loop)continue;const d=Math.hypot(S[i].x-S[j].x,S[i].z-S[j].z)-(S[i].w+S[j].w)/2;if(d<14&&Math.abs(S[i].y-S[j].y)<9)worst.push([d.toFixed(1),i*2,j*2,S[i].y.toFixed(1),S[j].y.toFixed(1)])}
console.log('near',worst.length,worst.slice(0,6));
const col=['#555','#a62','#6cf','#3a3','#c3f','#c96'];let o='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-480 -400 960 800" width="1200"><rect x="-480" y="-400" width="960" height="800" fill="#eee"/>';
for(let i=0;i<N-1;i++)if(!S[i].gap)o+=`<line x1="${S[i].x}" y1="${S[i].z}" x2="${S[i+1].x}" y2="${S[i+1].z}" stroke="${col[S[i].surf]}" stroke-width="${S[i].w}"/>`;
for(let i=0;i<N;i+=50)o+=`<text x="${S[i].x+10}" y="${S[i].z}" font-size="9">${i*2}/${S[i].y.toFixed(0)}</text>`;
for(const c of p.cps)o+=`<circle cx="${S[c].x}" cy="${S[c].z}" r="6" fill="red"/>`;for(const c of p.pads)o+=`<circle cx="${S[c.i].x}" cy="${S[c.i].z}" r="4" fill="${c.k>1?'orange':'yellow'}"/>`;
fs.writeFileSync('test/plan.svg',o+'</svg>');
