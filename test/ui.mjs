import {createRequire} from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; const require=createRequire('/opt/node-tools/node_modules/'); const {chromium}=require('playwright');
const root=path.resolve('.'),mt={'.js':'text/javascript','.html':'text/html','.woff2':'font/woff2'}; const srv=http.createServer((q,s)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{s.writeHead(e?404:200,{'content-type':mt[path.extname(f)]||'application/octet-stream'});s.end(d)})}).listen(0);
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1280,height:720}}); p.on('console',m=>{const t=m.text();if(!t.includes('GL Driver'))console.log('>',t.slice(0,600))});p.on('pageerror',e=>console.log('PE',e.stack));
await p.goto(`http://localhost:${srv.address().port}/index.html?debug=1`); await p.waitForFunction('window.__game?.ready',null,{timeout:120000}); await p.evaluate('__game.manual=true;for(let i=0;i<3;i++)__game.frame(i*16)');await p.screenshot({path:'out/u0.jpg',type:'jpeg',quality:90});
await p.evaluate('document.getElementById("flat").click()');await p.evaluate('__game.manual=true;__game.fixedDt=1/60;__n=0;__f=n=>{for(let i=0;i<n;i++)__game.frame(__n+=16.7);return document.getElementById("view").toDataURL("image/jpeg",.9)}');
const shot=async(n,k)=>fs.writeFileSync(`out/u${n}.jpg`,Buffer.from((await p.evaluate(`__f(${k})`)).split(',')[1],'base64'));
const K=async k=>{await p.keyboard.press(k);await p.evaluate('__f(1)')};
await shot(1,10);await K('ArrowDown');await K('ArrowRight');await p.waitForFunction('__game.state==="title"&&__game.api.car&&document.getElementById("view")',null,{timeout:60000});
for(let i=0;i<60;i++){if(await p.evaluate('__f(1);__game.state')==='title')break;await p.waitForTimeout(500)}
await shot(2,10);await K('ArrowDown');await K('Enter');await shot(3,10);await K('Escape');await K('ArrowDown');await K('ArrowDown');await K('ArrowDown');await K('Enter');await shot(4,10);
await b.close();srv.close();process.exit(0);
