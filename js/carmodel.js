// The car: its shape and paint come from tools/blender/car.py (see ASSETS.md), its materials, colours and lamps are here.
import { carParts } from './assets.js';
import { THREE, U, mat } from './gfx.js';
import { ULTRA } from './quality.js';
import { PAINTS } from './paints.js';

export { PAINTS as LIVERIES };
const near = ULTRA ? await import('./near/car.js') : null; // the car of the camera-like picture: other shape and materials, same functions
const light = !ULTRA && typeof location !== 'undefined' && /[?&]near\b/.test(location.search); // ?near: its shape made light for the Quest and phones, drawn with the materials below
const RED = '.50,.040,.006'; // PAINT in car.py. Whatever has this colour in the files is repainted

const LACQUER = /* glsl */`uniform vec3 uPaint;
// woven carbon, close by only: how much lighter the thread is, and how much glossier
vec2 weave(vec3 p){vec3 an=abs(normalize(cross(dFdx(p),dFdy(p))));vec2 q=(an.y>.6?p.xz:an.x>.6?p.zy:p.xy)*62.;float k=.6*sat(1.2-4.*max(fwidth(q.x),fwidth(q.y)));vec2 f=fract(q);float over=step(.5,fract((floor(q.x)+floor(q.y))*.5));float w=over>.5?f.x*(1.-f.x):f.y*(1.-f.y);return vec2(1.+k*(w*7.-.6),k*(w-.12)*.35);}
// a grille with six-sided holes: 1 on the wire, 0 in a hole, and in between where the holes get too small to see
float holes(vec2 p){p*=38.;vec2 r=vec2(1.,1.732),a=mod(p,r)-r*.5,b=mod(p-r*.5,r)-r*.5,g=abs(dot(a,a)<dot(b,b)?a:b);float d=max(g.x,dot(g,vec2(.5,.866))),w=fwidth(p.x)+fwidth(p.y);return mix(smoothstep(.40-w*.5,.40+w*.5,d),.36,sat(w*1.6-.55));}
vec3 respray(vec3 c){const vec3 p=vec3(${RED});float k=sat((c.r-max(c.g,c.b))/(p.r-p.g));return max(c-k*p,0.)+k*uPaint;}
// drops that sit on the panels and, where it is steep, run down (at speed: back). Gives a push for the normal and how much of a drop is there
vec3 cell(vec2 p){vec2 i=floor(p),f=fract(p)-.5;float a=hash1(i+3.1),b=hash1(i+17.7);vec2 d=f-(vec2(a,b)-.5)*.5;float r=.10+.26*a*b;float k=smoothstep(r,r*.55,length(d));return vec3(d/r*k*step(.35,b),k*step(.35,b));}
vec3 coat(vec3 alb,vec3 n,vec3 p,float gl,float f0,float ao,float sh,float metal){
 float dist=length(cameraPosition-vW);vec3 v=(cameraPosition-vW)/dist;
 if(uSnow>0.){float s=sat((n.y-.72)*5.)*sat(ao*1.4-.3)*uSnow*(.6+.4*sin(p.x*17.+sin(p.z*11.))*sin(p.z*13.+p.x*5.));alb=mix(alb,vec3(.75,.80,.88),s*.20);gl=mix(gl,.35,s*.35);}
 if(uWet>0.){float near=sat(1.6-dist*.09);vec3 an=abs(n);if(near>0.){vec2 q=an.y>.6?p.xz:an.x>an.z?p.zy:p.xy;float run=uTime*uRain;vec3 a=cell(q*46.),b=cell(q*vec2(74.,30.)+vec2(0.,an.y>.6?-run*5.:run*4.));vec3 d=a*.8+b*uRain;float k=near*uWet*smoothstep(-.35,.1,n.y);
   vec3 t=an.y>.6?vec3(d.x,0.,d.y):an.x>an.z?vec3(0.,d.y,d.x):vec3(d.xy,0.);n=normalize(n+t*.55*k);}
  alb*=1.-.22*uWet*(1.-metal);gl=mix(gl,max(gl,.93),uWet*.85);f0=max(f0,.035);}
 float nl=sat(dot(n,uSun)),nv=sat(dot(n,v));vec3 r=reflect(-v,n),h=normalize(uSun+v);
#ifdef ULTRA
 // colour under a clear coat: the coat mirrors like glass, more the flatter it is looked at
 {float ct;vec4 g=around(vW,ct);sh*=ct;float o=min(ao,g.a),co=smoothstep(.75,.95,gl);vec3 c=alb*(1.-.7*metal)*(uSunCol*nl*sh+skyLight(n)*o+g.rgb+lampLight(vW,n));float fr=f0+(1.-f0)*pow(1.-nv,5.)*mix(gl*gl,1.,co);vec3 e=textureLod(uEnv,r,(1.-gl)*7.).rgb;vec4 m=screenMirror(vW+n*.05,r,1.-gl);e=mix(e,m.rgb,m.a*.9);
  vec3 tn=mix(vec3(1.),alb*1.6,metal);c=c*(1.-fr)+e*fr*tn*mix(1.,o,.7);float nh=sat(dot(n,h)),a=max(1.-gl,.05);a*=a;float d=nh*nh*(a*a-1.)+1.;c+=uSunCol*nl*sh*tn*min(a*a/(d*d)*.25*(f0+.02),30.);float b2=.16;d=nh*nh*(b2-1.)+1.;c+=alb*uSunCol*nl*sh*(b2/(d*d))*.10*co;return c;}
#endif

 vec3 c=alb*(1.-.6*metal)*(uSunCol*nl*sh+ambient(n)*ao*1.3+lampLight(vW,n));float fr=f0+(max(gl*gl,f0)-f0)*.62*pow(1.-nv,5.);vec3 e=textureLod(uEnv,r,(1.-gl)*6.5).rgb;float gnd=smoothstep(.05,-.08,r.y);e=mix(e,uBounce*.35+(uAmb+uBounce)*.012,gnd);e*=mix(.35,1.,ao);
 vec3 tint=mix(vec3(1.),alb*1.6,metal);c+=e*fr*tint*mix(1.25,1.,metal);float nh=sat(dot(n,h));c+=uSunCol*sh*nl*tint*(pow(nh,40.+1400.*gl*gl*gl)*(.2+9.*gl*gl*gl)*max(fr,.03)*4.+.05*pow(nh,24.)*gl);return c;}`;
const paintMat = (c, paint) => { const k = c.map, M = (a, b) => (a / k.size[b]).toFixed(6); return mat({ uniforms: { ...paint, uLiv: { value: c.livery } }, vs: 'attribute float aAo,aBare;varying vec3 vW,vN,vL,vO;varying float vA,vB;void main(){vB=aBare;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;vO=normal;vL=position;vA=aAo;gl_Position=projectionMatrix*viewMatrix*w;}', fs: /* glsl */`
uniform sampler2D uLiv;uniform float uFlake;varying vec3 vW,vN,vL,vO;varying float vA,vB;${LACQUER}
void main(){float x=(vL.z-(${k.z0.toFixed(4)}))*${M(k.px, 0)};vec2 a=vec2(x,1.-(vL.x*${M(k.px, 1)}+${M(k.top / 2, 1)})),b=vec2(x,1.-((${k.y1.toFixed(3)}-vL.y)*${M(k.px, 1)}+${M(k.top, 1)}+(vL.x<0.?${M(k.side, 1)}:0.)));
 // the picture is looked up from above, or from the side where the panel faces outwards
 vec2 dx=vec2(length(vec2(dFdx(x),dFdy(x))),0.),dy=vec2(0.,dx.x);vec4 t=textureGrad(uLiv,normalize(vO).x*sign(vL.x)>.60&&(abs(vL.x)>.5||vL.z<.7)?b:a,dx,dy);vec3 c=t.rgb*t.rgb*(.3*t.rgb+.7);c=respray(c);
${ULTRA ? 'c*=mix(vec3(1.),vec3(.66,.42,.5),step(.2,c.r-c.g));' : ''}
 float w1=distance(vL.yz,vec2(-.13,-1.42))-.441,w2=distance(vL.yz,vec2(-.13,1.30))-.451,wl=min(w1,w2);float bare=max(smoothstep(.45,.55,vB),smoothstep(.0015,-.0015,wl)*step(.57,abs(vL.x)));vec2 wv=weave(vL);${k.tail ? 'float ed=vL.z-(2.133-.11*vL.x*vL.x-.10*max(vL.y-.16,0.)),ew=fwidth(ed);bare=max(bare,smoothstep(-ew,ew,ed));' : ''}c=mix(c,vec3(.013,.014,.016)*wv.x,bare);t.a=mix(t.a,.2+wv.y,bare);
 vec3 n=normalize(vN);float sh=shadowS(vW,n)*shadowC(vW+n*.03);c*=1.+uFlake*pow(sat(dot(n,normalize(cameraPosition-vW))),3.)*t.a;
#ifndef LITE
 // metal flakes: grains that each lean a little differently and flash when they face the sun, a lamp above or the camera. Only while a grain is bigger than a pixel
 {vec3 q=vL*260.;float px=max(length(dFdx(q)),length(dFdy(q))),on=sat(1.5-px)*t.a;if(on>0.){vec3 i=floor(q);float a=hash1(i.xy+i.z*7.3),b=hash1(i.zy+i.x*3.7+11.);vec3 v=normalize(cameraPosition-vW),f=normalize(n+(vec3(a,b,fract(a*7.+b*3.))-.5)*.75);
  float s=pow(sat(dot(f,normalize(v+uSun))),70.)*sh*2.2+pow(sat(dot(f,normalize(v+vec3(0.,1.,0.)))),50.)*.55;c+=(c*1.6+.02)*s*on*(.5+uFlake*3.);}}
#endif
 gl_FragColor=vec4(enc(haze(coat(c,n,vL,mix(.45,.985,t.a),mix(.03,.055,t.a),vA,sh,0.),vW)),0.);}` }); };
const trimMat = u => mat({ vertexColors: true, uniforms: { ...u }, vs: 'attribute vec3 aMat;varying vec3 vW,vN,vC,vM,vL;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;vC=color;vM=aMat;vL=position;gl_Position=projectionMatrix*viewMatrix*w;}', fs: `uniform float uBrake;varying vec3 vW,vN,vC,vM,vL;${LACQUER}
void main(){vec3 n=normalize(vN),c0=vC;float gl=vM.x,f0=vM.y,glow=vM.z,red=step(.2,vC.r-vC.g);if(glow<.03)c0=respray(vC);
 if(f0>.043&&f0<.047&&gl>.5&&gl<.6){vec2 w=weave(vL);c0*=w.x;gl+=w.y;}
 if(f0>.063&&f0<.069&&dot(uPaint,vec3(.21,.72,.07))>.24)c0=vec3(.012,.013,.016); // letters on light paint
 float hole=0.;if(f0>.057&&f0<.061){hole=1.-holes(vL.xy);c0*=1.-hole;gl*=1.-hole;}
 float sh=shadowS(vW,n)*shadowC(vW+n*.03);vec3 c=coat(c0,n,vL,gl,f0,.75,sh,step(.2,f0))*(1.-.92*hole);
 // lamps: white ones in front, red ones behind that flare under braking, and the rain light (.996 to .999) that blinks in the wet
 float g=0.;if(glow>.03){float rain=step(.9905,glow)*step(glow,.9985);g=red>.5?mix(.8+.6*uLamps+1.9*uBrake,step(.05,uWet)*step(.5,fract(uTime*2.))*3.,rain):.75+.75*uLamps;c=mix(vC*.06,vC*3.2*g+vec3(.6,.03,.02)*(uBrake*red*(1.-rain)),sat(g*4.));}
 gl_FragColor=vec4(enc(haze(c,vW)),sat(g)*mix(.75,.45+.5*uBrake,red)*step(.03,glow));}` });
// See-through, in the colour of a friend's car, or pale ice for your own best run and the pace car
export const ghostMaterial = () => mat({ transparent: true, vs: 'varying vec3 vW,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}', uniforms: { uFade: { value: 1 }, uTint: { value: new THREE.Vector3(.42, .68, .95) }, uSolid: { value: .08 } }, fs: 'varying vec3 vW,vN;uniform float uFade,uSolid;uniform vec3 uTint;void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW);float f=pow(1.-abs(dot(n,v)),2.);gl_FragColor=vec4(enc(mix(uTint*(.75+.45*n.y),mix(uTint*1.3,vec3(1.),.35),f)),(uSolid+(.63-uSolid)*f)*uFade);}' });
export function tintGhost(m, livery) { const [c] = PAINTS[livery] || PAINTS.ember, k = .62 / Math.max(.25, ...c); m.uniforms.uTint.value.set(...c).multiplyScalar(k); m.uniforms.uSolid.value = .34; }

let parts = null, wait = null; export const loadCar = () => wait ??= Promise.all([carParts(light ? 'near/light/' : 'car/'), near?.loadCar()]).then(p => p[0]).then(p => { parts = p; }, e => { wait = null; throw e; });
const SPOT = [[-.87, -1.42], [.87, -1.42], [-.91, 1.3], [.91, 1.3]], paint = { uPaint: { value: new THREE.Vector3() }, uFlake: { value: 0 } }, brake = { value: 0 }; let painted, trimmed;
// every car on the picture shares one paint; this changes it at once
export function repaint(livery) { if (near) { near.repaint(livery); return; } const [c, flake] = PAINTS[livery] || PAINTS.ember; paint.uPaint.value.set(...c); U.uCarP.value.set(...c); paint.uFlake.value = flake; }
// 'ghost' is one light shape without separate wheels. Call loadCar first. body holds everything that leans, wheels[i].h is moved and steered, wheels[i].m turns
export function buildCar(livery = 'ember') {
  if (near && livery !== 'ghost') return near.buildCar(livery);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); let wheels;
  if (livery === 'ghost') { body.add(new THREE.Mesh(parts.ghost, ghostMaterial())); wheels = SPOT.map(() => ({ h: new THREE.Object3D(), m: new THREE.Object3D() })); }
  else {
    repaint(livery); painted ??= paintMat(parts, paint); trimmed ??= trimMat({ ...paint, uBrake: brake }); body.add(new THREE.Mesh(parts.body, painted), new THREE.Mesh(parts.trim, trimmed));
    wheels = SPOT.map(([x, z]) => { const h = new THREE.Group(), side = new THREE.Group(), m = new THREE.Mesh(parts.wheel, trimmed); if (x < 0) side.rotation.y = Math.PI; if (z > 0) side.scale.set(1.08, 1.04, 1.04); h.position.set(x, -.13, z); side.add(m); h.add(side); root.add(h); return { h, m, k: x < 0 ? -1 : 1 }; });
  }
  root.traverse(o => { o.frustumCulled = false; o.renderOrder = 1; }); return { root, wheels, body, brake };
}
