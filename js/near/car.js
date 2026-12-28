// The car of the camera-like picture (?ultra=1). Shape and pictures come from tools/blender/car_near.py. Same functions as js/carmodel.js, which hands over to this file.
import { THREE, U, mat } from '../gfx.js';
import { texture } from '../assets.js';
import { PAINTS } from '../paints.js';

const at = f => new URL('../../assets/near/' + f, import.meta.url).href, RED = '.50,.040,.006'; // whatever has this colour in the files is repainted
let parts = null, wait = null, painted, trimmed;
export const loadCar = () => wait ??= read().then(p => { parts = p; }, e => { wait = null; throw e; });
async function read() {
  const [buf, livery, relief] = await Promise.all([fetch(at('car.bin')).then(q => q.arrayBuffer()), texture('near/car.webp', { aniso: 16 }), texture('near/car-n.webp', { aniso: 16 })]), b = new Uint8Array(buf), cut = b.indexOf(10), head = JSON.parse(new TextDecoder().decode(b.subarray(0, cut))), T = { int16: Int16Array, uint16: Uint16Array, uint32: Uint32Array, int8: Int8Array, uint8: Uint8Array }, out = { livery, relief, map: head.livery };
  for (const q of head.parts) {
    const get = k => q[k] && new T[q[k][2]](buf.slice(cut + 1 + q[k][0], cut + 1 + q[k][0] + q[k][1] * T[q[k][2]].BYTES_PER_ELEMENT)), two = q.name === 'body', n = q.p[1] / 3; const d = Object.fromEntries('pncmi'.split('').concat('ao', 'b').map(k => [k, get(k)]));
    const twin = (a, w, flip) => { if (!a) return null; if (!two) return a; const o = new a.constructor(a.length * 2); o.set(a); for (let i = 0; i < a.length; i++) o[a.length + i] = flip && i % w === 0 ? -a[i] : a[i]; return o; };
    const pos = twin(d.p, 3, true), nor = twin(d.n, 3, true), P = new Float32Array(pos.length); for (let i = 0; i < pos.length; i++) P[i] = pos[i] * head.scale;
    let ix = d.i; if (two) { const m = d.i.length; ix = new Uint32Array(m * 2); ix.set(d.i); for (let i = 0; i < m; i += 3) { ix[m + i] = d.i[i] + n; ix[m + i + 1] = d.i[i + 2] + n; ix[m + i + 2] = d.i[i + 1] + n; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true)); g.setIndex(new THREE.BufferAttribute(ix, 1));
    if (d.ao) { g.setAttribute('aAo', new THREE.BufferAttribute(twin(d.ao, 1), 1, true)); g.setAttribute('aBare', new THREE.BufferAttribute(twin(d.b, 1), 1, true)); }
    if (d.c) { g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(d.c, v => (v / 255) ** 2.2), 3)); g.setAttribute('aMat', new THREE.BufferAttribute(d.m, 3, true)); }
    out[q.name] = g;
  }
  return out;
}

const SKIN = /* glsl */`uniform vec3 uPaint;varying vec3 vW,vN,vL,vO;varying mat3 vR;uniform mat4 uWas; // uWas: from where a spot of the car is to where it was in the picture before
#define vP (uWas*vec4(vW,1.)).xyz
vec3 respray(vec3 c){const vec3 p=vec3(${RED});float k=sat((c.r-max(c.g,c.b))/(p.r-p.g));return max(c-k*p,0.)+k*uPaint;}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f*=f*(3.-2.*f);vec2 k=i.xy+i.z*37.;vec4 a=vec4(hash1(k*.013+.1),hash1((k+vec2(1,0))*.013+.1),hash1((k+vec2(0,1))*.013+.1),hash1((k+vec2(1,1))*.013+.1)),b;k+=37.;b=vec4(hash1(k*.013+.1),hash1((k+vec2(1,0))*.013+.1),hash1((k+vec2(0,1))*.013+.1),hash1((k+vec2(1,1))*.013+.1));vec4 m=mix(a,b,f.z);vec2 e=mix(m.xz,m.yw,f.x);return mix(e.x,e.y,f.y);}
// woven carbon: two sets of threads, each with its own shine. x: how light, y: which way it runs
vec2 twill(vec3 p,vec3 g){vec3 a=abs(g);vec2 q=(a.y>.6?p.xz:a.x>.6?p.zy:p.xy)*160.;float far=sat(1.3-2.6*max(fwidth(q.x),fwidth(q.y)));vec2 i=floor(q),f=fract(q)-.5;float over=step(2.,mod(i.x+i.y,4.));float t=over>.5?f.x:f.y;return vec2(1.+far*(.9*(1.-4.*t*t)-.6)*(over>.5?1.25:.75),(over-.5)*far);}
// drops on the panels: a push for the normal and how much of a drop is there
vec3 drop(vec2 p){vec2 i=floor(p),f=fract(p)-.5;float a=hash1(i+3.1),b=hash1(i+17.7);vec2 d=f-(vec2(a,b)-.5)*.5;float r=.10+.26*a*b,k=smoothstep(r,r*.55,length(d));return vec3(d/r*k*step(.35,b),k*step(.35,b));}
vec3 wetN(vec3 n,vec3 p,inout float gl){if(uWet<=0.)return n;float near=sat(1.6-length(cameraPosition-vW)*.09);vec3 an=abs(n);vec2 q=an.y>.6?p.xz:an.x>an.z?p.zy:p.xy;float run=uTime*uRain;vec3 a=drop(q*70.),b=drop(q*vec2(110.,44.)+vec2(0.,an.y>.6?-run*5.:run*4.)),d=a*.8+b*uRain;float k=near*uWet*smoothstep(-.35,.1,n.y);gl=mix(gl,max(gl,.90),uWet*.7);
 vec3 t=an.y>.6?vec3(d.x,0.,d.y):an.x>an.z?vec3(0.,d.y,d.x):vec3(d.xy,0.);return normalize(n+t*.5*k);}
// Paint under a clear coat. cl: how whole the coat is
vec3 coated(vec3 alb,vec3 n,vec3 nb,float gl,float cl,float ao,float sh){vec3 v=normalize(cameraPosition-vW);float nl=sat(dot(nb,uSun)),nv=max(dot(n,v),.02);
#ifdef ULTRA
 float ct;vec4 g=around(vP,ct);sh*=ct;float o=min(ao,g.a);vec3 sky=skyLight(nb)*o+g.rgb;
#else
 float o=ao;vec3 sky=ambient(nb)*o;
#endif
 vec3 r=reflect(-v,n);float fr=(.04+.96*pow(1.-nv,5.))*cl,ro=1.-gl;vec3 e=textureLod(uEnv,r,ro*(1.7-.7*ro)*7.).rgb;
#ifdef ULTRA
 vec4 m=screenMirror(vP+n*.05,r,ro);e=mix(e,m.rgb,m.a*.8*smoothstep(.12,-.10,r.y));
#endif
 // the coat; below it a base that is itself a little shiny
 vec3 c=alb*(uSunCol*nl*sh+sky+lampLight(vW,nb))*(1.-fr);vec3 h=normalize(uSun+v);float nh=sat(dot(n,h)),nb2=sat(dot(nb,h)),a=max(ro,.045);a*=a;float d=nh*nh*(a*a-1.)+1.;
 float open=sat(dot(r,nb)*4.+1.)*mix(1.,o,.8);c+=e*fr*open;c+=uSunCol*nl*sh*cl*min(a*a/(d*d)*.0125,24.);a=.13;d=nb2*nb2*(a-1.)+1.;c+=alb*uSunCol*nl*sh*(a/(d*d))*.18;c+=alb*textureLod(uEnv,reflect(-v,nb),4.6).rgb*.16*o;return c;}
`;
const VS = 'varying vec3 vW,vN,vL,vO;varying mat3 vR;void main(){vR=mat3(normalize(modelMatrix[0].xyz),normalize(modelMatrix[1].xyz),normalize(modelMatrix[2].xyz));SETvec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;vO=normal;vL=position;gl_Position=projectionMatrix*viewMatrix*w;}';
const paintMat = (c, paint) => { const k = c.map, M = (a, b) => (a / k.size[b]).toFixed(6); return mat({ uniforms: { ...paint, uLiv: { value: c.livery }, uRel: { value: c.relief } }, vs: 'attribute float aAo,aBare;varying float vA,vB;' + VS.replace('SET', 'vA=aAo;vB=aBare;'), fs: /* glsl */`
uniform sampler2D uLiv,uRel;uniform float uFlake;varying float vA,vB;${SKIN}
void main(){float x=(vL.z-(${k.z0.toFixed(4)}))*${M(k.px, 0)};vec2 a=vec2(x,1.-(vL.x*${M(k.px, 1)}+${M(k.top / 2, 1)})),b=vec2(x,1.-((${k.y1.toFixed(3)}-vL.y)*${M(k.px, 1)}+${M(k.top, 1)}+(vL.x<0.?${M(k.side, 1)}:0.)));
 vec3 o=normalize(vO);bool sd=o.x*sign(vL.x)>.60&&(abs(vL.x)>.5||vL.z<.7);vec2 dx=vec2(length(vec2(dFdx(x),dFdy(x))),0.),dy=vec2(0.,dx.x);dx*=.7;dy*=.7;vec4 t=textureGrad(uLiv,sd?b:a,dx,dy);vec3 rl=textureGrad(uRel,sd?b:a,dx,dy).rgb;vec3 c=respray(t.rgb*t.rgb*(.3*t.rgb+.7));float cl=t.a;
 // wheel arches, inside and below: bare carbon
 float w1=distance(vL.yz,vec2(-.13,-1.42))-.438,w2=distance(vL.yz,vec2(-.13,1.30))-.448,bare=max(smoothstep(.45,.55,vB),smoothstep(.0015,-.0015,min(w1,w2))*step(.57,abs(vL.x)));{float e=vL.z-(2.185-.11*vL.x*vL.x-.10*max(vL.y-.16,0.))+.052,f=fwidth(e);bare=max(bare,smoothstep(-f,f,e));}vec2 tw=twill(vL,normalize(cross(dFdx(vL),dFdy(vL))));
 float dirt=sat(rl.b*(1.-.4*uWet));c=mix(c,vec3(.020,.021,.023)*tw.x,bare);cl=mix(cl,.35,bare);
 // relief of gaps, bolts and rivets; the clear coat is never quite flat
 vec2 s=(rl.rg-.502)*2.;vec3 lp=sd?vec3(0.,s.y,-s.x):vec3(-s.y,0.,-s.x);vec3 wob=vec3(vn(vL*95.),vn(vL*95.+7.),vn(vL*95.+13.))-.5,big=vec3(vn(vL*9.),vn(vL*9.+7.),vn(vL*9.+13.))-.5;
 mat3 R=vR;vec3 nb=normalize(vN+R*lp*1.5*(1.-bare)),n=normalize(nb+R*(wob*.010+big*.022));
 // dust dulls the coat and lies on the colour
 float smear=.75+.5*vn(vL*vec3(14.,30.,4.)),du=sat(dirt*smear);vec3 dust=vec3(.105,.090,.074);c=mix(c,dust,du*du*.50*(1.-.5*bare));cl*=1.-.55*du;float gl=mix(.955,.55,sat(du*1.25));gl=mix(gl,.55+tw.y*.12,bare);n=wetN(n,vL,gl);c*=1.-.2*uWet;
 float sh=shadowS(vW,nb)*shadowC(vW+nb*.03);float fl=pow(sat(dot(nb,normalize(cameraPosition-vW))),3.);c*=1.+uFlake*.6*fl;
 gl_FragColor=vec4(enc(haze(coated(c,n,nb,gl,cl,vA,sh),vW)),0.);}` }); };
const trimMat = u => mat({ vertexColors: true, uniforms: { ...u }, vs: 'attribute vec3 aMat;varying vec3 vC,vM;' + VS.replace('SET', 'vC=color;vM=aMat;'), fs: /* glsl */`uniform float uBrake;varying vec3 vC,vM;${SKIN}
void main(){vec3 n=normalize(vN),c=vC;float gl=vM.x,f0=vM.y,glow=vM.z,red=step(.2,vC.r-vC.g),ao=.85;vec3 g=normalize(cross(dFdx(vL),dFdy(vL)));c=glow<.03?respray(c):c;float painted=step(.049,f0)*step(f0,.056)*step(.9,gl);
 if(f0>.063&&f0<.069&&dot(uPaint,vec3(.21,.72,.07))>.24)c=vec3(.012,.013,.016);
 float sh=shadowS(vW,n)*shadowC(vW+n*.03);vec3 o;float d=vn(vL*vec3(40.,40.,12.)),e=vn(vL*11.);
 if(f0>.2){ // metal: colour is what it mirrors. Dull film, streaks, fingerprints
   vec3 v=normalize(cameraPosition-vW);gl*=.82+.25*d;float ro=1.-gl;n=wetN(n,vL,gl);vec3 r=reflect(-v,n),h=normalize(uSun+v);float nl=sat(dot(n,uSun)),nh=sat(dot(n,h)),a=max(ro*ro,.02),q=nh*nh*(a*a-1.)+1.;vec3 f=c*1.7+(1.-c*1.7)*pow(1.-sat(dot(n,v)),5.)*.6;float oc=ao;
#ifdef ULTRA
   float ct;vec4 ar=around(vP,ct);oc=ar.a;sh*=ct;vec4 m=screenMirror(vP+n*.04,r,ro);vec3 en=mix(textureLod(uEnv,r,ro*(1.7-.7*ro)*7.).rgb,m.rgb,m.a*.8);o=ar.rgb*c;
#else
   vec3 en=textureLod(uEnv,r,ro*7.).rgb;o=vec3(0.);
#endif
   o+=en*f*oc+f*uSunCol*nl*sh*min(a*a/(q*q)*.25,12.)+c*.35*(skyL(n)*oc+uSunCol*nl*sh);o=mix(o,o*.55+vec3(.02,.017,.013)*oc,.35*e);}
 else if(painted>.5){vec3 nn=normalize(n+(vec3(vn(vL*95.),vn(vL*95.+7.),vn(vL*95.+13.))-.5)*.01);float du=.18+.25*e;float g2=mix(.95,.6,du);nn=wetN(nn,vL,g2);o=coated(mix(c,vec3(.105,.09,.074),du*du*.6),nn,n,g2,1.-.5*du,ao,sh);}
 else{ // carbon, plastic, rubber
   if(f0>.043&&f0<.049&&gl>.5&&gl<.6){vec2 w=twill(vL,g);c=vec3(.019,.020,.022)*w.x;gl=.60+w.y*.16-.22*e;f0=.05;c=mix(c,vec3(.085,.075,.062),.10+.16*d*e);
    n=wetN(n,vL,gl);o=coated(c,n,normalize(n+R3()*g*w.y*.02),gl,.75-.35*e,ao,sh);}
   else if(gl<.44&&f0>.025&&f0<.045&&vC.r<.2){ // tyre: dead black, grey where it rolls, with grit rubbed in
    float tread=smoothstep(.368,.383,length(vL.yz))*step(.16,abs(vL.x)*0.+1.),band=vn(vec3(vL.x*30.,1.,1.));float ang=atan(vL.z,vL.y);float grit=vn(vec3(vL.x*90.,ang*60.,3.)),line=vn(vec3(vL.x*130.,ang*2.5,9.));c=mix(vec3(.013,.013,.014),vec3(.040,.038,.036)*(.62+.45*grit+.45*line)*(.8+.35*band),tread);float sw=(1.-tread)*smoothstep(.25,.36,length(vL.yz));c=mix(c,vec3(.050,.045,.039),sw*.32*vn(vec3(length(vL.yz)*40.,ang*5.,2.)));gl=mix(.30,.13,tread);
    n=normalize(n+R3()*(vec3(grit,line,.5)-.5)*.10*tread);gl=mix(gl,.6,uWet*.7);o=lit0(c,n,vW,gl,.035,ao,sh);}
   else{c=mix(c,vec3(.09,.08,.066),.18*e*step(glow,.03));n=wetN(n,vL,gl);o=lit0(c,n,vW,gl,f0,ao,sh);}}
 // grille with six-sided holes is not used here. Lamps: as in js/carmodel.js, behind a clear cover
 float k=0.;if(glow>.03){float rain=step(.9905,glow)*step(glow,.9985);k=red>.5?mix(.8+.6*uLamps+1.9*uBrake,step(.05,uWet)*step(.5,fract(uTime*2.))*3.,rain):.75+.75*uLamps;o=mix(vC*.06,vC*3.2*k+vec3(.6,.03,.02)*(uBrake*red*(1.-rain)),sat(k*4.));}
 gl_FragColor=vec4(enc(haze(o,vW)),sat(k)*mix(.75,.45+.5*uBrake,red)*step(.03,glow));}`.replace('void main()', `mat3 R3(){return vR;}
vec3 skyL(vec3 n){return ambient(n);}
void main()`) });

const SPOT = [[-.87, -1.42], [.87, -1.42], [-.91, 1.3], [.91, 1.3]], paint = { uPaint: { value: new THREE.Vector3() }, uFlake: { value: 0 } }, brake = { value: 0 }, was = { value: new THREE.Matrix4() }, now = new THREE.Matrix4(), last = new THREE.Matrix4(); let seen = -1;
// the film curve at the end lifts colours, so the paint starts out darker and a little less pure
export function repaint(livery) { const [c, flake] = PAINTS[livery] || PAINTS.ember; const l = .21 * c[0] + .72 * c[1] + .07 * c[2]; paint.uPaint.value.set(...c.map(q => (q * .93 + l * .07) * .70)); U.uCarP.value.set(...c); paint.uFlake.value = flake; }
export function buildCar(livery = 'ember') {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); repaint(livery); painted ??= paintMat(parts, { ...paint, uWas: was }); trimmed ??= trimMat({ ...paint, uBrake: brake, uWas: was }); body.add(new THREE.Mesh(parts.body, painted), new THREE.Mesh(parts.trim, trimmed));
  const wheels = SPOT.map(([x, z]) => { const h = new THREE.Group(), side = new THREE.Group(), m = new THREE.Mesh(parts.wheel, trimmed); if (x < 0) side.rotation.y = Math.PI; if (z > 0) side.scale.set(1.08, 1.04, 1.04); h.position.set(x, -.13, z); side.add(m); h.add(side); root.add(h); return { h, m, k: x < 0 ? -1 : 1 }; });
  body.children[0].onBeforeRender = () => { const n = U.uFrame?.value; if (n === seen) return; last.copy(seen < 0 ? root.matrixWorld : now); now.copy(root.matrixWorld); seen = n; was.value.copy(now).invert().premultiply(last); };
  root.traverse(o => { o.frustumCulled = false; o.renderOrder = 1; }); return { root, wheels, body, brake };
}
