// Paints the sky of the otherworldly place: a glowing gas cloud, dark clouds before it, stars and a crescent moon.
// node tools/nebula.mjs <out.png>, then: python3 -c "from PIL import Image;Image.open('out.png').convert('RGB').save('assets/sky/nebula.webp',quality=90,method=6)"
// The picture is the upper half of the sky, 4096 x 1024, stored as c = L / (1 + L) like the photographed ones (tools/blender/ground.py). The moon stands at AT and H, which js/weather.js repeats.
import { createRequire } from 'module'; import fs from 'fs'; const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const [,, out = 'nebula.png', W = 4096] = process.argv, AT = .5, H = 21, TILE = 256;
const FS = `#version 300 es
precision highp float;out vec4 o;uniform vec2 off,size;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
const mat3 R=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fbm(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*n3(p);p=R*p*2.03+7.1;a*=.5;}return s;}
float ridge(vec3 p,int n){float a=.5,s=0.,w=1.;for(int i=0;i<n;i++){float r=1.-abs(n3(p)*2.-1.);r*=r;s+=a*r*w;w=clamp(r*1.6,0.,1.);p=R*p*2.07+3.7;a*=.52;}return s;}
vec3 warp(vec3 p,float k){return p+k*(vec3(fbm(p*.9+1.7,4),fbm(p*.9+9.2,4),fbm(p*.9+4.4,4))*2.-.95);}
void main(){vec2 q=(gl_FragCoord.xy+off)/size;float az=(q.x-${AT.toFixed(3)})*6.2831853,el=q.y*1.5707963;vec3 d=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));
 float me=${(H * Math.PI / 180).toFixed(5)};vec3 moon=vec3(cos(me),sin(me),0.);float md=dot(d,moon);
 // how much gas stands in each direction: a tall bank over the sea, thinner behind
 float front=.5+.5*cos(az),bank=mix(.34,1.,smoothstep(.10,.90,front));
 float lift=fbm(vec3(d.x*1.5,2.,d.z*1.5),4);float reach=mix(.62,1.55,smoothstep(.10,.85,front))*(.60+.95*lift);
 vec3 p=d*2.1+vec3(3.,1.,5.);vec3 w=warp(p,1.05),w2=warp(w*1.5+2.,.34);
 float body=fbm(w*1.25,7),fil=ridge(w2*1.05,8),wisp=ridge(w2*2.6+5.,6),knot=fbm(w2*3.1,6);
 float up=smoothstep(reach,reach*.10,el+.22*(body-.5));
 float g=smoothstep(.26,.72,body+.24*(up-.5))*up*bank;
 float puff=fbm(w2*1.9+3.,8);float bright=g*(.10+1.25*smoothstep(.30,.80,puff)+.62*pow(clamp(fil*1.2,0.,1.5),2.3)+.34*pow(wisp,2.))*(.55+.95*smoothstep(.32,.68,knot));
 float core=exp(-pow(length(vec2(az*.85,(el-.22)*1.7)),2.)*1.6);
 vec3 deep=vec3(.010,.050,.066),teal=vec3(.018,.40,.46),cyan=vec3(.10,1.05,1.10),pale=vec3(.75,1.55,1.60);
 vec3 c=mix(vec3(.0035,.0100,.0165),vec3(.006,.026,.036),smoothstep(1.2,.1,el));
 c+=deep*(1.2*up*bank+.5*body*bank);c+=teal*bright*1.5;c+=cyan*pow(bright,1.8)*(.62+1.7*core);c+=pale*pow(max(bright-.55,0.),1.7)*(.6+2.2*core);
 // light low over the sea
 c+=cyan*(.50*exp(-el*9.)*pow(front,2.)+.16*exp(-el*5.)*front)*(.65+.7*body);c+=teal*.40*core*(.5+body);
 // stars, fewer where the gas is thick
 float veil=clamp(1.-g*1.1,0.12,1.);for(int k=0;k<3;k++){float s=k==0?95.:k==1?170.:300.;vec3 e=d*s,i=floor(e);float h=h3(i+float(k)*37.);if(h>(k==0?.9955:k==1?.991:.985)){vec3 at=i+.5+.35*(vec3(h3(i+1.3),h3(i+5.1),h3(i+8.7))-.5);float r=length(e-at)/s*651.9;float m=pow(h3(i+3.3),7.)*(k==0?26.:k==1?8.:2.5)+.35;c+=mix(vec3(.62,.92,1.),vec3(1.,.96,.86),h3(i+2.2))*m*exp(-r*r*(k==0?.85:1.5))*veil*smoothstep(.02,.16,el);}}
 // dark clouds in front, with an edge that takes the light of the gas behind
 vec3 v=warp(d*2.7+vec3(11.,4.,2.),1.25);float da=fbm(v*1.15,7),place=smoothstep(.05,.6,el)*smoothstep(1.25,.5,el)*smoothstep(.1,.5,front)+.55*smoothstep(.55,.1,front);
 float dk=smoothstep(.535,.685,da+.10*(place-.62)+.05*(knot-.5)),rim=smoothstep(.515,.565,da+.10*(place-.62))*(1.-dk);
 vec3 dc=vec3(.0038,.0135,.0180)*(.6+1.6*knot)+teal*.10*pow(max(fil,0.),2.)*bank;c=mix(c,dc,dk*.93);c+=cyan*rim*.16*bank*(fil+.3);
 // the moon: a thin crescent, its dark side just there
 float a=acos(clamp(md,-1.,1.));vec3 mr=normalize(cross(vec3(0,1,0),moon)),mu=cross(moon,mr);vec2 m=vec2(dot(d,mr),dot(d,mu))/.058;float t=.55;m=mat2(cos(t),-sin(t),sin(t),cos(t))*m;float rr=length(m);
 float disc=smoothstep(1.02,.985,rr);vec3 nn=vec3(m,sqrt(max(0.,1.-rr*rr)));float lt=pow(clamp(dot(nn,normalize(vec3(-.93,-.18,-.32))),0.,1.),.7);c=mix(c,c*.75+vec3(.010,.05,.058),disc);c+=vec3(8.,11.5,11.8)*lt*disc*(.75+.5*n3(nn*9.));c+=vec3(.22,.95,1.)*(.30*exp(-a*13.)+.7*exp(-a*46.));
 c=max(c,0.);o=vec4(c/(1.+c)+(h3(vec3(gl_FragCoord.xy+off,1.))-.5)/255.,1.);}`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('console', m => console.log(m.text()));
const url = await p.evaluate(async ([FS, W, TILE]) => {
  const H = W / 4, c = new OffscreenCanvas(TILE, TILE), g = c.getContext('webgl2', { preserveDrawingBuffer: true }), pr = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}'], [g.FRAGMENT_SHADER, FS]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) console.log(g.getShaderInfoLog(h)); g.attachShader(pr, h); }
  g.linkProgram(pr); g.useProgram(pr); g.viewport(0, 0, TILE, TILE); const all = document.createElement('canvas'); all.width = W; all.height = H; const x = all.getContext('2d'); g.uniform2f(g.getUniformLocation(pr, 'size'), W, H);
  for (let j = 0; j < H; j += TILE) for (let i = 0; i < W; i += TILE) { g.uniform2f(g.getUniformLocation(pr, 'off'), i, j); g.drawArrays(g.TRIANGLES, 0, 3); x.drawImage(c, i, H - j - TILE); }
  return all.toDataURL('image/png');
}, [FS, +W, TILE]);
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await b.close();
