import {buildPath,buildRoad,Collider,SURF_NAMES} from '../js/track.js'; import {Car,DT} from '../js/physics.js'; import {Autopilot} from '../js/autopilot.js';
const id=process.argv[2]||'tidebreaker',verbose=process.argv[4]; const def=(await import('../js/tracks/'+id+'.js')).default;
const path=buildPath(def),road=buildRoad(path),col=new Collider(path,road);
for(const skill of (process.argv[3]||'0.8,1,1.15').split(',').map(Number)){
const car=new Car(col,()=>-5),ap=new Autopilot(path,skill),st=path.S[path.startI];car.s=st.s;car.reset([st.x,st.y,st.z],st.f,st.u);
let t=0,last=-1,hits=0,maxv=0,fall=0,cp=0,log=[],airt=0,driftT=0;
for(;t<200;t+=DT){car.step(ap.drive(car),path.pads);maxv=Math.max(maxv,car.speed);if(car.impact>0.1){hits++;log.push(`  hit ${car.impact.toFixed(2)} s=${car.s.toFixed(0)} u=${car.u.toFixed(1)} v=${(car.speed*3.6).toFixed(0)}`);}car.impact=0;if(!car.grounded)airt+=DT;if(car.drift)driftT+=DT;
 if(car.landed>0.5)log.push(`  land ${car.landed.toFixed(2)} s=${car.s.toFixed(0)}`);car.landed=0;
 const k=Math.floor(car.s/100);if(k!==last&&verbose){last=k;log.push(`s=${car.s.toFixed(0)} t=${t.toFixed(1)} v=${(car.speed*3.6).toFixed(0)} u=${car.u.toFixed(1)} y=${car.p[1].toFixed(1)} up=${car.R[4].toFixed(2)} ${SURF_NAMES[car.surf]} slip=${(car.slip*57).toFixed(0)}`);}
 const i=Math.round(car.s/2),o=path.S[i];if(car.p[1]<-3||car.offroad>1||car.p.some(isNaN)){log.push(`FELL s=${car.s.toFixed(0)} u=${car.u.toFixed(1)} v=${(car.speed*3.6).toFixed(0)} p=${car.p.map(x=>x.toFixed(0))}`);fall=1;break;}
 if(car.s>=path.finishI*2)break;}
console.log(`skill ${skill} ${fall?'FELL':'time '+t.toFixed(2)} max ${(maxv*3.6).toFixed(0)}km/h hits ${hits} air ${airt.toFixed(1)}s drift ${driftT.toFixed(1)}s`);if(verbose||fall)console.log(log.slice(-(verbose?200:12)).join('\n'));}
