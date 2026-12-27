import {Car,DT,TYRE} from '../js/physics.js';
// flat infinite pad
const mk=surf=>({ray(ox,oy,oz,dx,dy,dz,L,o){const t=oy/-dy;o.hit=t<L&&t>0;o.t=t;o.surf=surf;o.nx=0;o.ny=1;o.nz=0;o.s=-1;o.u=0;return o},sphere(){}});
for(const [surf,v0] of [[0,65],[0,95],[1,50],[2,45],[4,70]])for(const tap of [0,.2]){const c=new Car(mk(surf));c.reset([0,0,0],[0,0,-1],[0,1,0],[0,0,-v0]);let log=[],hd=0,px=0,pz=0,t=0,rel=0;
for(;t<4;t+=DT){const st=t<2?-1:0;c.step({steer:st,gas:1,brake:t<tap?1:0});if(Math.round(t/DT)%50==0)log.push(`${t.toFixed(2)}:${(c.speed*3.6).toFixed(0)}/${(c.slip*57).toFixed(0)}/${(Math.atan2(-c.v[0],-c.v[2])*57).toFixed(0)}`);if(t>2&&!rel&&Math.abs(c.slip)<.05)rel=t-2}
console.log(['tar','dirt','ice','grass','neon'][surf],v0*3.6,'tap',tap,'recover',rel.toFixed(2),'\n  t:kmh/slip/pathdeg ',log.join(' '))}
