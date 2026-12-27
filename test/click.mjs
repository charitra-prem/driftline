// menus with a pointer, in a normal window
import {createRequire} from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; const {chromium}=createRequire('/opt/node-tools/node_modules/')('playwright');
const mt={'.js':'text/javascript','.html':'text/html','.woff2':'font/woff2'},seen=[]; const srv=http.createServer((q,s)=>{seen.push(q.url);const f=path.join('.',decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{s.writeHead(e?404:200,{'content-type':mt[path.extname(f)]||'application/octet-stream'});s.end(d)})}).listen(0);
const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1280,height:720}}); p.on('pageerror',e=>console.log('PE',e.stack)); await p.goto(`http://localhost:${srv.address().port}/index.html`); await p.waitForFunction('window.__game?.ready',null,{timeout:90000});
await p.evaluate('__game.manual=true;document.getElementById("flat").click();__n=0;__f=k=>{while(k--)__game.frame(__n+=16.7);return __game.state+" "+__game.page}'); await p.evaluate('__f(2)');
await p.mouse.click(200,466); console.log('settings:',await p.evaluate('__f(2)')); await p.mouse.click(200,20); console.log('outside:',await p.evaluate('__f(2)')); 
const back=await p.evaluate('(()=>{__game.page="main";return __f(1)})()'); await p.mouse.click(200,368); console.log('race:',back,'->',await p.evaluate('__f(2)'));
console.log('unversioned scripts:',seen.filter(u=>u.startsWith('/js')&&!u.includes('v=2')).join(' ')||'none'); process.exit(0);
