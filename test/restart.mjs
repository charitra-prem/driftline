// Starts from standstill at every checkpoint, the way the game puts you back, and checks that a slow, clumsy driver reaches the next one.
import {buildPath,buildRoad,Collider} from '../js/track.js'; import {Car,DT} from '../js/physics.js'; import {Autopilot} from '../js/autopilot.js';
const def=(await import('../js/tracks/'+(process.argv[2]||'tidebreaker')+'.js')).default;const path=buildPath(def),road=buildRoad(path),col=new Collider(path,road),S=path.S;
const gates=[path.startI,...path.cps,path.finishI];let bad=0;
for(let g=0;g<gates.length-1;g++){let ok=0,n=0;const why=[];for(const [lag,noise,skill] of [[.12,.15,.8],[.2,.25,.6],[.16,.2,.7]])for(const seed of [1,2,3,4]){n++;let r=seed*7919;const rnd=()=>(r=r*16807%2147483647)/2147483647;const car=new Car(col,()=>-5),ap=new Autopilot(path,skill),st=S[gates[g]];car.reset([st.x,st.y,st.z],st.f,st.u);car.s=st.s;const q=[];let cur={steer:0,gas:1,brake:0},nn=0,t=0,k=0;
for(;t<60;t+=DT,k++){q.push({...ap.drive(car)});if(k%40==0)nn=(rnd()*2-1)*noise;if(q.length>lag/DT)cur=q.shift();car.step({steer:Math.max(-1,Math.min(1,cur.steer*.55+nn)),gas:cur.gas,brake:cur.brake},path.pads);const o=S[Math.min(path.N-1,Math.round(car.s/2))];if(car.p[1]<o.y-9&&!o.loop&&!o.gap||car.p[1]<0||car.flipped>1){why.push('off '+(car.s|0));break}if(car.s>=gates[g+1]*2){ok++;break}}if(t>=60)why.push('stuck '+(car.s|0))}
if(ok<n/2)bad++;console.log(`from ${gates[g]*2} to ${gates[g+1]*2}: ${ok} of ${n} make it`,why.join(', '))}
process.exit(bad?1:0);
