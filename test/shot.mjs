import {createRequire} from 'module'; const require=createRequire('/opt/node-tools/node_modules/'); const {chromium}=require('playwright');
const [,,url,out,w=1200,h=1000]=process.argv; const b=await chromium.launch(); const p=await b.newPage({viewport:{width:+w,height:+h}}); await p.goto(url); await p.screenshot({path:out}); await b.close();
