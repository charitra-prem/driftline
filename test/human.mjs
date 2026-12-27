// A clumsy driver: reacts late, holds the stick imprecisely. Checks that the track forgives people.
import {buildPath,buildRoad,Collider} from '../js/track.js'; import {Car,DT} from '../js/physics.js'; import {Autopilot} from '../js/autopilot.js';
const def=(await import('../js/tracks/'+(process.argv[2]||'tidebreaker')+'.js')).default;const path=buildPath(def),road=buildRoad(path),col=new Collider(path,road);
for(const [lag,noise,skill] of [[.12,.15,.8],[.16,.2,.7],[.2,.25,.6],[.12,.2,.95]])for(const seed of [1,2]){let r=seed*7919;const rnd=()=>(r=r*16807%2147483647)/2147483647;const car=new Car(col,()=>-5),ap=new Autopilot(path,skill),st=path.S[path.startI];car.reset([st.x,st.y,st.z],st.f,st.u);car.s=st.s;const q=[];let t=0,hits=0,big=[],n=0,falls=0,lastcp=path.startI,cur={steer:0,gas:1,brake:0},nn=0;
for(;t<170;t+=DT,n++){const o=ap.drive(car);q.push({...o});if(n%40==0)nn=(rnd()*2-1)*noise;const u=q.length>lag/DT?q.shift():cur;cur=u;car.step({steer:Math.max(-1,Math.min(1,u.steer*.55+nn)),gas:u.gas,brake:u.brake},path.pads);if(car.impact>.15){hits++;if(car.impact>.5)big.push(car.s|0)}car.impact=0;
const i=Math.round(car.s/2);for(const c of path.cps)if(i>=c&&c>lastcp)lastcp=c;const e=path.S[Math.min(path.N-1,i)];if(car.p[1]<e.y-9&&!e.loop&&!e.gap||car.p[1]<0||car.flipped>1){falls++;big.push('F'+(car.s|0));const s=path.S[lastcp];car.s=s.s;car.reset([s.x,s.y,s.z],s.f,s.u);q.length=0;if(falls>12)break}
if(car.s>=path.finishI*2)break}
console.log(`lag ${lag} noise ${noise} skill ${skill}: ${t.toFixed(1)}s bumps ${hits} respawns ${falls}`,big.slice(0,14).join(' '))}
