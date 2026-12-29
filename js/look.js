// The new look's materials: photographed surfaces, scanned trees, lacquered car. Light, shadows and haze stay those of gfx.js.
import { cv, mat, NOISE, Pass, THREE, U } from './gfx.js';
import { LITE, ULTRA } from './quality.js';
import { skyNumbers } from './ultra.js';
import { FOOT } from './world/foot.js';
import { POOL } from './world/water.js';
// the sky picture in use: weather.js swaps it
export const PANO_U = { uPano: { value: null }, uPanoSun: { value: 0 }, uSunAz: { value: 0 }, uPanoPow: { value: 1 }, uTrip: { value: new THREE.Vector2() } };
const PANO = /* glsl */`uniform sampler2D uPano;uniform float uPanoSun,uSunAz,uPanoPow;
vec3 pano(vec3 d){vec2 q=vec2((atan(d.z,d.x)-uSunAz)/6.2831853+uPanoSun,asin(clamp(d.y,0.,1.))/1.5707963);vec3 c=min(textureLod(uPano,vec2(fract(q.x),clamp(q.y,.0006,.9994)),0.).rgb,vec3(.985));return c/(1.-c)*uPanoPow;}`;
export function skyDome(s) {
  const m = mat({ uniforms: s, vs: 'varying vec3 vD;void main(){vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.);vD=transpose(mat3(viewMatrix))*v.xyz;gl_Position=vec4(position.xy,1.,1.);}', depthWrite: false,
    fs: PANO + `varying vec3 vD;uniform vec2 uTrip;
void main(){vec3 d=normalize(vD),e=d;
 // on the trippy worlds the sky breathes: it sways slowly in long waves, and its colours wander
 if(uTrip.x>0.){float t=uTime*.16,k=uTrip.x*smoothstep(.02,.30,d.y);e=normalize(d+k*vec3(sin(d.y*9.+t*2.1+d.z*4.),.7*sin(d.x*7.-t*1.7+d.z*5.),cos(d.y*8.-t*1.9+d.x*4.)));}
 vec3 c=pano(e);if(uTrip.y>0.){float a=uTrip.y*3.*sin(uTime*.11+d.x*1.3+d.y*2.),l=dot(c,vec3(.333)),q=cos(a),w=sin(a)*.57735;c=max(c*q+c.brg*w-c.gbr*w+l*(1.-q),0.);}`+'float sd=sat(dot(d,uSun));vec3 h=mix(uHaze,uHazeSun,pow(sat(dot(d,uSun)*.5+.5),6.)*.85);float air=sat(.9*exp(-max(d.y,0.)*mix(13.,3.2,sat((uFog-.0006)*700.)))+uMist.x*120.*exp(-max(d.y,0.)*7.));c=mix(c*vec3(.92,.98,1.04),h,air);gl_FragColor=vec4(enc(c),.25*pow(sd,90.));}' });
  m.depthFunc = THREE.LessEqualDepth; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 50; o.userData.noShadow = true; return o;
}
// The same sky as a cube with blurred copies, which is what everything shiny reflects.
let env;
export function skyEnv(r, s) {
  env ??= new THREE.WebGLCubeRenderTarget(LITE ? 256 : 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  const p = new Pass('uniform int uFace;uniform vec3 uHaze,uBounce;\n' + PANO + 'void main(){vec2 st=vUv*2.-1.;vec3 d;if(uFace==0)d=vec3(1,-st.y,-st.x);else if(uFace==1)d=vec3(-1,-st.y,st.x);else if(uFace==2)d=vec3(st.x,1,st.y);else if(uFace==3)d=vec3(st.x,-1,-st.y);else if(uFace==4)d=vec3(st.x,-st.y,1);else d=vec3(-st.x,-st.y,-1);d=normalize(d);vec3 c=mix(uBounce*.45,min(pano(d),vec3(12.*uPanoPow)),smoothstep(-.02,.03,d.y));gl_FragColor=vec4(c,1.);}', { ...s, uFace: { value: 0 }, uHaze: U.uHaze, uBounce: U.uBounce });
  U.uEnv.value = null; for (let i = 0; i < 6; i++) { p.u.uFace.value = i; p.render(r, env, i); } r.setRenderTarget(null); U.uEnv.value = env.texture;
  if (ULTRA) window.__sky = skyNumbers(r, new Pass(PANO + 'void main(){float a=vUv.x*6.2831853,e=vUv.y*1.5707963;vec3 c=min(pano(vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e))),vec3(9.));gl_FragColor=vec4(c,1.);}', { ...s }), [.13, .125, .07]);
  return env;
}

const SURF = /* glsl */`uniform highp sampler2DArray uSurf,uSurfN;
vec3 col(vec2 u,float l){vec3 c=texture(uSurf,vec3(u,l)).rgb;return c*c;}
// soft shade under the car, which the sun's shadow map knows nothing about
float under(vec3 p){vec3 d=p-uCar;vec2 q=vec2(dot(d.xz,vec2(-uCarF.z,uCarF.x)),dot(d.xz,uCarF.xz));q=max(abs(q)-vec2(.72,1.75),0.);return mix(1.,.12+.88*smoothstep(0.,.75,length(q)),smoothstep(1.5,.6,abs(d.y)));}
`;
export const carF = U.uCarF;
// Tarmac with worn paint, kerbs in the bends and dirt gathering at the edges. aS: across, along, half width, how much of a bend.
export const roadMat = s => mat({ uniforms: { ...s }, vs: 'attribute vec4 aS;varying vec3 vW,vN;varying vec4 vS;void main(){vW=position;vN=normal;vS=aS;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: SURF + /* glsl */`
varying vec3 vW,vN;varying vec4 vS;
float ln(float x,float c,float w){float f=fwidth(x)*.8+1e-4;return smoothstep(w+f,w-f,abs(x-c))*min(1.,w/f+.35);}
void main(){float u=vS.x,s=vS.y,hw=vS.z,au=abs(u),edge=hw-au;vec3 n=normalize(vN);float dist=length(vW-cameraPosition);vec2 uv=vec2(u,s)/2.4;
 vec3 T=normalize(dFdx(vW)*dFdy(u)-dFdy(vW)*dFdx(u)+1e-7),R=normalize(cross(T,n));
 vec3 a=col(uv,0.),big=texture(uSurf,vec3(vec2(u,s)*.021+.3,2.)).rgb,mid=texture(uSurf,vec3(vec2(u*.11,s*.017),0.)).rgb;vec3 q=texture(uSurfN,vec3(uv,0.)).rgb;float m=dot(big,vec3(1.))*.9;
 vec3 c=vec3(dot(a,vec3(.36,.36,.28)))*vec3(1.02,1.,.985)*1.75;c*=.62+.5*m;c*=.8+1.05*(mid.g-.05);
 // rubber laid down where cars drive, and single dark marks into the bends
 float line=u-1.6*sin(s*.013)-vS.w*2.2;float rub=exp(-pow(line/2.1,2.));float lane=max(exp(-pow((line-.85)/.42,2.)),exp(-pow((line+.85)/.42,2.)));c*=1.-.24*rub-.20*lane*(.35+.65*abs(vS.w));
 float mk=smoothstep(.62,.9,texture(uSurf,vec3(vec2(u*.23,s*.0061),1.)).g*1.25)*abs(vS.w);c*=1.-.35*mk;
 float seam=ln(u,.0,.018)+ln(abs(fract(s/38.)-.5)*38.,0.,.022);c*=1.-.45*sat(seam);
 float gl=.30+.28*(1.-q.b)+.10*rub,wear=smoothstep(.10,.34,dot(a,vec3(1.))*2.+.10*m);
 float pl=ln(edge,.42,.075);c=mix(c,vec3(.62,.62,.60)*(.75+.25*wear),pl*(.70+.28*wear));
 // grit at the edge
 float gr=smoothstep(.9,.0,edge+.55*(m-.8)+.3*(a.r*6.-.5))*(1.-abs(vS.w)*.8);c=mix(c,col(uv*1.3,2.)*.95,gr*.75);gl=mix(gl,.12,gr);
 vec3 nn=vec3((q.rg-.5)*2.*.55/(1.+dist*.03),0.);
 if(edge<0.){float k=-edge;float on=step(.02,abs(vS.w));float st=fract(s/2.6);float f=fwidth(s/2.6)+1e-4;float w=smoothstep(.0,f,st)*smoothstep(.5+f,.5,st)+smoothstep(1.-f,1.,st);vec3 kc=mix(vec3(.60,.60,.585),vec3(.50,.022,.014),w)*(.60+.55*m)*(.72+.45*wear);float rib=fract(s*3.2);kc*=.86+.14*smoothstep(.0,.25,rib);nn.y+=on*(rib-.5)*.35/(1.+dist*.06);
  float kw=smoothstep(.86,.80,k)*on;vec3 dirt=col(uv*.8,2.)*vec3(1.1,1.02,.95);c=mix(dirt,kc,kw);gl=mix(.08,.36,kw);}
 n=normalize(n+R*nn.x+T*nn.y);float un=under(vW);vec3 o=lit(c,n,vW,gl,.036,un,shadowS(vW,normalize(vN))*shadowC(vW)*mix(.4,1.,un));gl_FragColor=vec4(enc(haze(o,vW)),0.);}` });

// Land: grass that breaks up into dry earth, and rock where it gets steep. aG: height above the road's level near it, bareness.
export const landMat = s => mat({ uniforms: { ...s }, vs: 'attribute float aG;varying float vG;varying vec3 vW,vN;void main(){vW=position;vN=normal;vG=aG;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: SURF + /* glsl */`
varying vec3 vW,vN;varying float vG;
void main(){vec3 n=normalize(vN);float dist=length(vW-cameraPosition);vec2 p=vW.xz;float far=smoothstep(25.,140.,dist);
 vec3 g1=col(p*.31,1.),g2=col(p.yx*.043+.4,1.),d1=col(p*.27,2.),mac=texture(uSurf,vec3(p*.0061,1.)).rgb,mc2=texture(uSurf,vec3(p.yx*.0017+.2,3.)).rgb;
 vec3 g=mix(g1,g2*1.02,.35+.45*far);float l=dot(g,vec3(.3,.55,.15));
 vec3 grass=l*mix(vec3(.60,.80,.36),vec3(1.0,.94,.50),sat((mac.r-.42)*2.6+(mc2.g-.36)*1.6))*.80;grass*=.50+1.15*mac.g;
 float wood=smoothstep(180.,420.,dist)*smoothstep(.40,.50,mac.g*.5+mc2.r*.5);grass=mix(grass,vec3(.045,.075,.032),wood*.75);float bare=sat(vG+(mc2.r-.52)*1.5+(l-.22)*.9-.18);vec3 c=mix(grass,d1*vec3(1.05,.98,.86),smoothstep(.25,.62,bare));
 float steep=smoothstep(.80,.62,n.y+(mac.g-.5)*.25);if(steep>0.){vec3 w=abs(n);w/=w.x+w.z+1e-3;vec3 r=w.x*col(vW.zy*.09,3.)+w.z*col(vW.xy*.09,3.);vec3 r2=w.x*col(vW.zy*.017,3.)+w.z*col(vW.xy*.017,3.);r=mix(r,r2*1.1,.35+.35*far);c=mix(c,r*vec3(.98,.95,.92),steep);}
 vec2 q=mix(texture(uSurfN,vec3(p*.31,1.)).rg,texture(uSurfN,vec3(p*.09,3.)).rg,steep)-.5;float k=(1.-far)*1.5;n=normalize(n+vec3(q.x,0.,-q.y)*k);
 float un=under(vW);vec3 o=lit(c,n,vW,.08,.02,un*(.72+.5*sat(l*3.)),shadowS(vW,normalize(vN))*shadowC(vW));gl_FragColor=vec4(enc(haze(o,vW)),0.);}` });

// ---- the real tracks ----
// Standing water: where it gathers, how the surface shines there, and rings from falling drops. Used by the road and the land.
const WATER = /* glsl */`
float puddle(vec3 p,vec3 n,float k){float a=texture(uSurf,vec3(p.xz*.017,2.)).g*1.5+texture(uSurf,vec3(p.zx*.0061+.37,3.)).g*.9;return uWet*smoothstep(.62-.16*k,.80-.16*k,a)*smoothstep(.955,.99,n.y);}

#ifdef LITE
vec2 rings(vec3 p,float dist){return vec2(0.);}
vec3 streaks(vec3 p,vec3 r,float gl,float fr){return vec3(0.);}
#else
vec2 rings(vec3 p,float dist){if(uRain<=0.||dist>38.)return vec2(0.);vec2 g=vec2(0.);for(int i=0;i<2;i++){vec2 q=p.xz*(1.9+float(i)*.9)+float(i)*3.7,c=floor(q),f=fract(q)-.5;float h=hash1(c+float(i)*17.),t=fract(uTime*1.25+h*7.);vec2 o=f-(vec2(fract(h*31.),fract(h*57.))-.5)*.5;float r=length(o)+1e-4;g+=o/r*sin((r-t*.42)*46.)*smoothstep(.09,0.,abs(r-t*.42))*(1.-t);}return g*.30*uRain*smoothstep(38.,18.,dist);}
// floodlights mirrored in a shiny surface: long streaks towards the viewer
vec3 streaks(vec3 p,vec3 r,float gl,float fr){if(uFlood<=0.)return vec3(0.);if(r.y>.24||r.y<.05)return vec3(0.);float k=11./r.y;float a=lampAt(vec3(p.x+r.x*k,p.y,p.z+r.z*k));return uLampCol*uFlood*pow(a,9.)*fr*gl*gl*1.6*smoothstep(.24,.10,r.y);}
#endif
`;
// Standing water that belongs to the track (world/water.js), whatever the weather: x damp margin, y water. z is how well the mirror picture fits here.
const POOLS = /* glsl */`uniform sampler2D uPud,uMir;uniform vec3 uPuds;uniform mat4 uMirM;uniform vec4 uMirP;
vec2 pool(vec3 p,vec3 n,float fine){float a=texture(uPud,p.xz/uPuds.y).r-(1.-uPuds.x)+(fine-.5)*.10;return vec2(smoothstep(-.17,.02,a),smoothstep(.0,.035,a))*smoothstep(.965,.985,n.y);}
vec3 mirror(vec3 p,vec2 wob,float blur){p-=uMirP.xyz*(dot(p,uMirP.xyz)+uMirP.w);vec4 q=uMirM*vec4(p,1.);vec2 u=q.xy/q.w+wob;vec3 c=vec3(0.);for(int i=0;i<4;i++)c+=texture(uMir,clamp(u+vec2(0.,(float(i)-1.5)*blur),.002,.998)).rgb;return c*.25;}
`;
// The road in every surface: 0 tarmac, 1 dirt, 2 ice, 3 grass, 4 neon, 5 wood. aS: across, along, half width, surface. aK: how much of a bend. aL: how far up a tall wall, light of festive lamps.
export const FRESH = { value: 0 }; // snow on the road itself, only while it snows
// What a shiny road mirrors besides the sky: the car, as a soft box with a light bar at the back, and the lit gate ahead. Worked out per pixel, so nothing is drawn twice.
const MIRROR = /* glsl */`uniform vec4 uGate,uGateF;uniform vec3 uCarP;
vec4 carIn(vec3 p,vec3 r,vec3 up){vec3 d=p-uCar;if(dot(d,d)>110.)return vec4(0.);vec3 F=uCarF.xyz,R=normalize(cross(F,up)),Y=cross(R,F),a=vec3(dot(d,R),dot(d,Y)+.04,dot(d,F)),b=vec3(dot(r,R),dot(r,Y),dot(r,F));b+=vec3(lessThan(abs(b),vec3(1e-3)))*2e-3;
 vec3 m=1./b,h=vec3(.98,.46,2.25),n=m*a,k=abs(m)*h,lo=-n-k,hi=-n+k;float t=max(max(lo.x,max(lo.y,lo.z)),0.),ch=min(hi.x,min(hi.y,hi.z))-t;if(ch<=0.)return vec4(0.);vec3 e=a+b*t;float soft=.18+.10*t;
 vec3 c=mix(vec3(.010),uCarP*1.3,smoothstep(-.22,.02,e.y))*(uAmb*1.2+uSunCol*.18+uLampCol*uFlood*.25);float back=smoothstep(-2.05,-2.2,e.z),bar=exp(-pow((e.y-.10)/(.07+.03*t),2.))*smoothstep(.95,.70,abs(e.x));c=mix(c,vec3(.012),back)+back*bar*vec3(1.9,.05,.03)*(.8+.7*uLamps+1.8*uCarF.w);return vec4(c,sat(ch/soft));}
vec3 gateIn(vec3 p,vec3 r,float gl){if(uGate.w<=0.)return vec3(0.);float dn=r.x*uGateF.x+r.z*uGateF.y;if(abs(dn)<.05)return vec3(0.);vec3 g=uGate.xyz-p;float t=(g.x*uGateF.x+g.z*uGateF.y)/dn;if(t<=0.||t>150.)return vec3(0.);vec3 q=r*t-g;float x=abs(q.x*uGateF.y-q.z*uGateF.x),s=1.+t*(1.-gl)*.7,w=min(uGate.w-.3,8.4);
 float sign=smoothstep(w+.4*s,w-.4*s,x)*exp(-pow(q.y/(1.1*s),2.))/s,mast=exp(-pow((x-uGate.w-.4)/(.22+.10*s),2.))*smoothstep(-uGateF.z,2.5-uGateF.z,q.y)*smoothstep(1.,-2.,q.y);
 return mix(vec3(.10,.52,1.),vec3(.95,.97,1.),uGateF.w)*(sign*.55+mast*1.5)*smoothstep(150.,90.,t);}
`;
const W0 = { stone: '.62,.80,.82', glow: '.03,.80,.80', moss: '.20,.62,.44', kerb: ['.10,.17,.17', '.012,.24,.25'] }; // Lagoon Nebula's colours
export const courseMat = (s, th) => { const W = th.road || W0; return mat({ defines: th.wild ? { WILD: 1 } : {}, uniforms: { ...s, ...POOL, uFresh: FRESH, uAcc: { value: cv(th.accent) }, uAcc2: { value: cv(th.accent2) }, uWood: { value: new THREE.Vector3(...(ULTRA ? [1.12, 1.07, 1.0] : th.wood || [1.66, 1.5, 1.32])) }, uDirt: { value: new THREE.Vector3(...(th.dirt || [1.02, .94, .84])) }, uTint: { value: new THREE.Vector3(...(th.turf || [.46, .66, .30])) } },
  vs: 'attribute vec4 aS;attribute float aK;attribute vec2 aL;varying vec2 vL;varying vec3 vW,vN;varying vec4 vS;varying float vK;flat out int vF;void main(){vW=position;vN=normal;vS=aS;vK=aK;vL=aL;vF=int(aS.w+.5);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: SURF + WATER + MIRROR + POOLS + /* glsl */`

#ifdef WILD
#define KERB vec3(${W.kerb[0]}),vec3(${W.kerb[1]}),ww
#else
#define KERB vec3(.60,.60,.585),vec3(.50,.022,.014),ww
#endif
varying vec2 vL;varying vec3 vW,vN;varying vec4 vS;varying float vK;flat in int vF;uniform vec3 uAcc,uAcc2,uWood,uDirt,uTint;uniform float uFresh;

#ifdef WILD
float fh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
float flowN(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(fh(i),fh(i+vec2(1.,0.)),f.x),mix(fh(i+vec2(0.,1.)),fh(i+1.),f.x),f.y);}
#endif
${W.head || ''}float ln(float x,float c,float w){float f=fwidth(x)*.8+1e-4;return smoothstep(w+f,w-f,abs(x-c))*min(1.,w/f+.35);}
float ruts(float u,float s){float t=0.;for(int i=0;i<3;i++){float o=(float(i)-1.)*2.7+sin(s*.021+float(i)*2.)*1.3;t=max(t,max(exp(-pow((u-o-.86)/.36,2.)),exp(-pow((u-o+.86)/.36,2.))));}return t;}
void main(){float u=vS.x,s=vS.y,hw=vS.z,au=abs(u),edge=hw-au;vec3 gn=normalize(vN),n=gn;float dist=length(vW-cameraPosition);
 vec3 T=normalize(dFdx(vW)*dFdy(u)-dFdy(vW)*dFdx(u)+1e-7),R=normalize(cross(T,n));float bend=sign(vK)*smoothstep(.004,.013,abs(vK)),ab=abs(bend);
 vec3 big=texture(uSurf,vec3(vec2(u,s)*.021+.3,2.)).rgb,mid=texture(uSurf,vec3(vec2(u*.11,s*.017),0.)).rgb;float m=dot(big,vec3(1.))*.9;
 vec3 c;float gl=.2,f0=.036,glow=0.,soak=1.,bump=.55,grip=ruts(u,s);vec3 em=vec3(0.);vec3 q;float ny=0.;
 if(vF==0||vF==4){vec2 uv=vec2(u,s)/2.4;vec3 a=col(uv,0.);q=texture(uSurfN,vec3(uv,0.)).rgb;
  c=vec3(dot(a,vec3(.36,.36,.28)))*vec3(.97,1.,1.05)*1.36;c*=.80+.25*m;c*=.86+.75*(mid.g-.05);
  
#ifdef ULTRA
  {vec3 a2=col(uv*2.73+.17,0.),a3=col(vec2(u,s)*.093+.4,0.);float g1=dot(a,vec3(.34)),g2=dot(a2,vec3(.34)),g3=dot(a3,vec3(.34)),g4=dot(col(uv*.43+.6,0.),vec3(.34)),g5=dot(col(uv*1.31+.2,0.),vec3(.34));c=vec3(1.05,1.,.93)*(.070+1.5*max(g1*.55+g2*.75-.055,-.03)*sat(1.3-dist*.02)+.10*(g3-.1)+.34*(g4-.1)+.42*(g5-.1)*sat(1.6-dist*.02))*(.80+.26*m)*1.2;q=mix(q,texture(uSurfN,vec3(uv*2.73+.17,0.)).rgb,.5);
   float lanes=sin(u*1.05+.7*sin(s*.004));c*=1.+.045*lanes;float pt=step(.86,hash1(floor(vec2(u/3.7+40.,s/17.))));c*=1.-.09*pt;}
#endif
  float line=u-1.6*sin(s*.013)-bend*2.6;float rub=exp(-pow(line/2.1,2.));float lane=max(exp(-pow((line-.85)/.42,2.)),exp(-pow((line+.85)/.42,2.)));c*=1.-${ULTRA ? '.30' : '.24'}*rub-.20*lane*(.35+.65*ab);
  float mk=smoothstep(.62,.9,texture(uSurf,vec3(vec2(u*.23,s*.0061),1.)).g*1.25)*ab;c*=1.-.35*mk;c*=1.-.45*sat(ln(au,hw*.34,.018)+ln(abs(fract(s/38.)-.5)*38.,0.,.022));
  gl=.30+.28*(1.-q.b)+.10*rub;float wear=smoothstep(.10,.34,dot(a,vec3(1.))*2.+.10*m);
  if(vF==0){float w=1.05,pl=ln(edge,w+.16,.085);c=mix(c,vec3(.62,.62,.60)*(.75+.25*wear),pl*(.70+.28*wear));
   float gr=smoothstep(1.7,.3,edge+.55*(m-.8)+.3*(a.r*6.-.5))*(1.-ab);c=mix(c,${ULTRA ? 'col(uv*1.3,9.)*vec3(.62,.58,.52)' : 'col(uv*1.3,2.)*uDirt*.8'},gr*.7);gl=mix(gl,.12,gr);
   float kb=step(edge,w)*ab;if(kb>0.){float st=fract(s/3.),f=fwidth(s/3.)+1e-4,ww=smoothstep(0.,f,st)*smoothstep(.5+f,.5,st)+smoothstep(1.-f,1.,st);vec3 kc=mix(KERB)*(.60+.55*m)*(.72+.45*wear);float rib=fract(s*3.2),rk=1./(1.+dist*.06);kc*=1.-.14*rk*(1.-smoothstep(0.,.25,rib));ny=(rib-.5)*.35*rk;c=mix(c,kc,kb);gl=mix(gl,.38,kb);}
#ifdef WILD
   // dark stone with moss along the edge; what is painted elsewhere shines here
   c*=vec3(${W.stone});float ms=smoothstep(3.4,.4,edge+(m-.8)*4.)*(1.-ab*.7);c=mix(c,dot(col(uv*.9,1.),vec3(.35,.5,.15))*vec3(${W.moss}),ms*.75);gl=mix(gl,.12,ms);float pulse=.72+.28*sin(s*.045-uTime*2.2),lp=vL.x,on=step(lp,.001);em=${W.drift ? `mix(vec3(${W.glow}),vec3(${W.drift}),.5+.5*sin(s*.021-uTime*.7))` : `vec3(${W.glow})`}*(pl*on*(.34+.30*ab)+(ln(lp,.36,.010)*.35+ln(lp,.68,.012)*.35*step(.5,fract(s/8.))+ln(lp,.97,.022)*.9)*step(.001,lp))*pulse;glow=sat(dot(em,vec3(.35)));${W.paint || ''}${W.bands ? `
   // painted: three bands of colour that run along each edge
   {float q=(edge+.35*sin(s*.09))/.72,f=fwidth(q)*.8;vec3 a=vec3(.90,.115,.09),b2=vec3(1.,.31,.055),d=vec3(1.,.62,.11);vec3 k=mix(a,b2,smoothstep(1.-f,1.+f,q));k=mix(k,d,smoothstep(2.-f,2.+f,q));float on2=smoothstep(3.+f,3.-f,q)*step(vL.x,.001);c=mix(c,k*(.62+.35*m),on2*.94);gl=mix(gl,.34,on2);}` : ''}
#endif
  }
  else{ // night-club stretch: dark tarmac with light strips along the edge
   c*=vec3(.30,.32,.40);gl=max(gl,.58);f0=.045;vec3 a2=${th.float ? '.5+.5*cos(6.2832*(s*.0042-uTime*.10+vec3(0.,.33,.67)));a2=a2*a2*1.25' : 'mix(uAcc,uAcc2,.5+.5*sin(s*.012))'};float e=ln(edge,.55,.10),e2=ln(edge,1.0,.03),ar=fract((s+au*.9)/18.-uTime*.9),fw=fwidth(s/18.)+.004,ch=smoothstep(0.,fw,ar)*smoothstep(.075+fw,.075,ar)*smoothstep(3.4,3.2,au);
   em=a2*(e*2.4+e2*1.3)+a2*.16*exp(-max(edge-.55,0.)*.9)+${th.float ? 'a2.gbr' : 'uAcc'}*ch*.75*exp(-au*.12);${th.float ? 'float rp=fract(s/9.-uTime*.35-abs(u)*.05),rf=fwidth(s/9.)*1.5;em+=a2.brg*.10*smoothstep(rf,.0,abs(rp-.5)-.03)*step(.55,edge)*step(vL.x,.001);{float lp=vL.x;em+=a2*(ln(lp,.36,.010)*1.2+ln(lp,.68,.007)*.45)*step(.001,lp);}' : ''}glow=sat(e*.7+e2*.3+ch*.25);}}
 else if(vF==1){vec2 uv=vec2(u,s)/2.9;vec3 a=col(uv,2.),b=col(uv.yx*.31+.2,4.);q=texture(uSurfN,vec3(uv,2.)).rgb;float l=dot(a,vec3(.4,.4,.2));c=mix(a*1.15,vec3(l)*vec3(1.35,1.02,.74),.45)*uDirt*(.62+.55*m);
  c=mix(c,b*uDirt*.62,.40*sat((m-.75)*2.));float loose=smoothstep(2.8,.4,edge+(m-.8)*3.);c*=1.-grip*.30*(1.-loose);c=mix(c,c*1.28+.012,loose*.6);gl=.10+.14*grip;bump=1.25;ny=(q.g-.5)*.4;f0=.025;}

#ifdef WILD
 else if(vF==2){ // a stream over smooth rock: the bed shows through, the current draws threads of foam along it. Slippery like ice
  vec2 bd=vec2(u,s)*.13;vec3 bed=col(bd+(texture(uSurfN,vec3(vec2(u*.10,s*.03-uTime*.10),2.)).rg-.5)*.05,3.);float k=dot(bed,vec3(.33));c=k*vec3(.26,.62,.62)*1.25;float t=uTime*.30;
  vec3 a=texture(uSurfN,vec3(vec2(u*.17+.06*sin(s*.11),s*.045-t),2.)).rgb,b=texture(uSurfN,vec3(vec2(u*.33+.4,s*.10-t*1.7),3.)).rgb;q=vec3((a.rg+b.rg)*.5,0.);
  // long threads of foam that wander, split and join, and break up where the water is quiet
  float calm=1./(1.+dist*.035);vec2 fp=vec2(u*.34,s*.030-t*.55);fp.x+=(flowN(vec2(u*.12,s*.021-t*.3))-.5)*2.6;float f1=flowN(fp),f2=flowN(vec2(u*1.5+f1*3.,s*.11-t*2.1)),f3=flowN(vec2(u*.16+7.,s*.016-t*.22)),e1=abs(f1-.5),e2=abs(flowN(fp*vec2(2.3,1.9)+9.)-.5),fz=fwidth(f1);
  float fo=smoothstep(.055+fz,.0,e1)*smoothstep(.34,.62,f3)*(.45+.75*f2)+.45*smoothstep(.045+fz*2.,.0,e2)*smoothstep(.42,.70,f2)*calm;fo+=smoothstep(2.6,.3,edge+(f1-.5)*4.)*(.35+.65*f2)*.8;fo=sat(fo);
  c=mix(c,vec3(.30,.62,.64)*(.55+.6*f2),fo*.80);em=vec3(.015,.21,.22)*(.16+.9*fo);glow=fo*.07;gl=mix(.90,.40,fo);f0=.03;bump=.80*calm+.10;soak=0.;float ms=smoothstep(1.5,.2,edge+(f1-.5)*3.);c=mix(c,bed*vec3(.30,.44,.44),ms);em*=1.-ms;}
#endif
 else if(vF==2){vec2 uv=vec2(u,s)/6.5;vec3 a=col(uv,7.),b=col(uv*.37+.4,7.);q=texture(uSurfN,vec3(uv,7.)).rgb;float crack=sat(dot(a,vec3(1.1))-.10);c=mix(vec3(.10,.23,.31),vec3(.44,.60,.68),sat(crack*1.1+dot(b,vec3(.55))))*(.40+.17*m);
  float scr=texture(uSurf,vec3(vec2(u*.9,s*.021),6.)).r;c=mix(c,vec3(.44,.52,.57),.30*smoothstep(.60,.72,scr)*(.4+.6*grip));gl=.90-.25*smoothstep(.60,.72,scr);f0=.045;bump=.18;soak=0.;
  float sn=smoothstep(3.6,.8,edge+(m-.8)*3.5);vec3 w=col(vec2(u,s)/3.1,6.);c=mix(c,w*.66*vec3(.92,1.,1.10),sn);gl=mix(gl,.22,sn);bump=mix(bump,.7,sn);q=mix(q,texture(uSurfN,vec3(vec2(u,s)/3.1,6.)).rgb,sn);
  float ln2=ln(abs(fract(s/24.)-.5)*24.,0.,.13)*(1.-sn);c=mix(c,vec3(.36,.05,.04),ln2*.55);}
 else if(vF==3){vec2 uv=vec2(u,s)*.31;vec3 a=col(uv,1.),b=col(uv.yx*.14+.4,1.);q=texture(uSurfN,vec3(uv,1.)).rgb;float l=dot(mix(a,b,.35),vec3(.3,.55,.15)),f=fwidth(s/16.)+1e-3,st=smoothstep(.25-f,.25+f,abs(fract(s/16.)-.5));
  ${ULTRA ? 'vec3 a2=col(uv*2.3+.3,8.),a3=col(uv*.55,8.);float f2=mix(dot(a2,vec3(.42)),dot(a3,vec3(.42)),.45);c=(f2*.75+l*.35)*vec3(.62,.74,.30)*mix(.94,1.10,st)*(.70+.40*m);q=mix(q,texture(uSurfN,vec3(uv*2.3+.3,8.)).rgb,.6);' : 'c=l*uTint*mix(.92,1.25,st)*(.70+.40*m);'}float wear=sat(exp(-pow(u/3.6,2.))*1.1*sat(m*1.6-.75)+grip*.45*sat(m*1.5-.5));c=mix(c,col(uv*.9,2.)*uDirt*.75,wear*.85);float pl=ln(edge,1.15,.11);c=mix(c,vec3(.60)*(.55+l*2.6),pl*.85);gl=.10;bump=1.1;f0=.025;}
 else{vec2 uv=vec2(u,s)/2.6;vec3 a=col(uv,5.);q=texture(uSurfN,vec3(uv,5.)).rgb;float row=floor(s/2.6*13.),id=hash1(vec2(row,floor(u/3.1+.37*mod(row,3.))));c=a*uWood*(.72+.60*id)*(.78+.30*m);c*=1.-.16*grip;gl=.18+.30*(1.-q.b);bump=.9*sat(1.6-dist*.02);f0=.035;float pl=ln(edge,.75,.14);c=mix(c,uAcc*(.35+a.g*2.6),pl*.82);
  float lp=vL.x;if(lp>0.){float st=fract(s/12.+lp*.9),f=fwidth(s/12.)+.004,w=smoothstep(.25-f,.25+f,abs(st-.5));float b=ln(lp,.36,.012)+ln(lp,.97,.02),bd=ln(lp,.68,.05);c=mix(c,vec3(.66)*(.45+a.g*3.2),sat(b)*.8);c=mix(c,mix(vec3(.64),uAcc,w)*(.45+a.g*3.2),bd*.85);}}
 vec2 nn=vec2((q.r-.5)*2.,(q.g-.5)*2.)*bump*.55/(1.+dist*.03)+vec2(0.,ny);
 // wet: darker and shinier, with puddles where the road lies flat
 float pd=0.;if(uWet>0.&&soak>0.){pd=puddle(vW,gn,vF==1||vF==3?1.:.5+.5*grip)*(vF==3?.45:1.)*(vF==5?.6:1.);float w=uWet*(vF==1||vF==3?.65:1.);c*=1.-.42*w;gl=mix(gl,vF==1||vF==3?.50:.80,w);f0=max(f0,.03);nn*=1.-.45*w;c*=1.-.5*pd;gl=mix(gl,.97,pd);nn=mix(nn,rings(vW,dist),pd);}
 vec2 wl=vec2(0.);if(uPuds.x>0.&&(vF==0||vF==4)){wl=pool(vW,gn,mid.g*.9+big.g*1.1)*(1.-uFresh);c*=1.-.34*wl.x*(1.-uWet);gl=mix(gl,max(gl,.55),wl.x);nn*=1.-.6*wl.x;c*=1.-.35*wl.y;gl=mix(gl,.97,wl.y);f0=mix(f0,.03,wl.y);nn=mix(nn,rings(vW,dist),wl.y);}
 if(uFresh>0.&&vF!=2){float lay=uFresh*sat(smoothstep(4.2,.4,edge+(m-.8)*4.)+.62*sat((m-.62)*2.2)*(1.-.75*grip))*smoothstep(.55,.85,gn.y);if(vF>=4)lay*=.5;vec3 w=col(vec2(u,s)/3.1,6.)*1.3*vec3(.94,1.,1.08);c=mix(c,w,lay);gl=mix(gl,.22,lay);em*=1.-lay;}
 n=normalize(n+R*nn.x+T*nn.y);float un=under(vW),ao=vF==4||vF==2?1.:mix(.78,1.,smoothstep(0.,1.2,edge));
#ifdef ULTRA
 // wet tarmac mirrors what stands around, smeared as far as it is rough: three rays, averaged
 if(gl>.45){vec3 v=normalize(vW-cameraPosition);float ro=1.-gl,j=grain();vec4 sum=vec4(0.);for(int i=0;i<RAYS;i++){float a=6.2832*fract(j+float(i)*.618),k=sqrt(fract(j*7.31+(float(i)+.5)/float(RAYS)))*ro*ro*1.6;vec3 h=normalize(mix(gn,n,.45)+R*cos(a)*k*.5+T*sin(a)*k);vec4 m=screenMirror(vW+gn*.03,reflect(v,h),ro);sum+=vec4(m.rgb*m.a,m.a);}gMir=vec4(sum.rgb/max(sum.a,.001),sum.a/float(RAYS)*smoothstep(.45,.7,gl));}
#endif
 vec3 o=lit0(c,n,vW,gl,f0,un*ao,shadowS(vW,gn)*shadowC(vW)*mix(.4,1.,un))+em+c*vec3(1.5,.92,.42)*vL.y*.30*uLamps;
 float mk=0.;vec3 mc=vec3(0.);
 if(gl>.45){vec3 v=normalize(cameraPosition-vW),r=reflect(-v,normalize(mix(gn,n,.5)));float fr=f0+(1.-f0)*pow(1.-sat(dot(n,v)),5.);o+=streaks(vW,r,gl,fr);
#ifndef LITE
  vec4 cr=carIn(vW,r,gn);
#ifdef WILD
  cr.rgb=min(cr.rgb,vec3(.16)); // the tail lamps would paint a red bar on road this dark
#endif
 vec3 sky=textureLod(uEnv,r,(1.-gl)*7.).rgb*fr;
  if(uPuds.z>0.&&wl.x>0.){float fit=smoothstep(1.3,.3,abs(dot(vW,uMirP.xyz)+uMirP.w));mk=fit*(1.-cr.a)*mix(.30*wl.x*wl.x,1.,wl.y)*sat(.24+fr*1.2);vec2 w=(texture(uSurfN,vec3(vW.xz*.11+uTime*.03,2.)).rg+texture(uSurfN,vec3(vW.zx*.17-uTime*.04,2.)).gr-1.)*.012;mc=mirror(vW,w+n.xz*.02*(1.-wl.y),mix(.030,.0016,wl.y));o=max(o-sky*fit*(1.-cr.a)*wl.x,0.);}
#ifdef ULTRA
  mk=0.;
#else
  if(cr.a>0.)o=mix(o,max(o-sky,o*.25)+cr.rgb*min(1.,fr*2.2+.05)*gl,cr.a);else if(mk<=0.)o+=gateIn(vW,r,gl)*fr*3.*gl*gl;
#endif
#endif
 }
 gl_FragColor=vec4(mix(enc(haze(o,vW)),mc,mk),glow);}` }); };

// The colour of a meadow, from a few metres to a hundred: fresh and dry stretches, hollows, the pattern of a real hillside seen from the air. The land and the blades of grass (world/lawn.js) both use it, so the blades grow out of ground of their own colour.
export const MEADOW = /* glsl */`uniform vec3 uT0,uT1;
vec3 meadow(vec2 p){vec3 a=TX(p*.0061,1.).rgb,b=TX(p.yx*.0017+.2,3.).rgb,h=TX(p*.0137+.3,10.).rgb,m=TX(p.yx*.047,1.).rgb;h*=h;float dry=sat((a.r-.50)*2.4+(b.g-.40)*2.+(m.r-.56)*1.1+.28);return mix(uT0,uT1,dry)*mix(.70,1.12,smoothstep(.36,.66,a.g))*mix(.74,1.16,smoothstep(.035,.13,h.g))*mix(.86,1.12,smoothstep(.40,.64,m.g));}
`;
// The land. aN: metres to the nearest road edge. A theme's `ground` sets the two tints of what grows there, which picture it is and how much bare earth shows.
// A land painted in bands of colour that follow its height, with a cream line between them; they creep uphill, slower than you notice
export const POSTER = /* glsl */`vec3 poster(float x){vec3 a=vec3(1.,.61,.107),b=vec3(1.,.305,.055),c=vec3(.89,.098,.089),d=vec3(.672,.054,.216),e=vec3(.195,.069,.392),g=vec3(.019,.305,.371);x=fract(x/6.)*6.;return x<1.?a:x<2.?b:x<3.?c:x<4.?d:x<5.?e:g;}`;
const BANDS = `{float bh=(vW.y+5.*sin(p.x*.013+1.)*cos(p.y*.011)+1.6*sin(p.x*.047+p.y*.031))/mix(3.4,9.,smoothstep(120.,900.,dist))-uTime*.045,bf=fract(bh),bw=clamp(fwidth(bh)*1.2,.002,.5);vec3 bc=mix(poster(floor(bh)),poster(floor(bh)+1.),smoothstep(1.-bw,1.,bf));float cl2=smoothstep(.09+bw,.09,min(bf,1.-bf)*2.)*(1.-smoothstep(.10,.45,bw));
 bc=mix(bc,vec3(1.,.86,.62),cl2);bc=mix(bc,vec3(1.,.82,.55),smoothstep(3.4,3.,vR+.5*sin(p.x*.4)*sin(p.y*.37)));c=bc*.74*(.90+.22*mac.g);steep=0.;}`;
// Streets seen from above: q in metres. Used for the ground under the lower city and for the one overhead
export const STREETS = /* glsl */`vec3 streets(vec2 p,float dist){const float B=62.;vec2 q=p/B,f=abs(fract(q)-.5)*B;float d=min(f.x,f.y),fw=max(fwidth(p.x),fwidth(p.y));bool along=f.x<f.y;float s=along?p.y:p.x,lane=(along?fract(q.x)-.5:fract(q.y)-.5)*B;vec2 id=floor(q+.5);float k=along?id.x:id.y,dir=lane>0.?1.:-1.;
  float road=smoothstep(9.+fw,9.-fw,d);vec3 e=vec3(.10,.05,.20)*road;float x=s*dir*.045-uTime*(.42+.13*sin(k*7.))+k*.37,h=fract(sin(floor(x)*91.7+k*13.1+dir)*437.5),t=fract(x),aw=sat(fwidth(x)*2.-.5);float car=mix(step(.35,h)*smoothstep(.0,.05,t)*smoothstep(.42,.10,t),.10,aw)*smoothstep(2.4+fw,2.0-fw*.5,abs(abs(lane)-4.4))*min(1.,3./(fw+.6));
  e+=(dir>0.?vec3(1.,.10,.12):vec3(1.,.86,.62))*car*2.2;e+=vec3(1.,.55,.20)*smoothstep(1.+fw,.4,abs(d-10.))*min(1.,1./(fw+.5))*(.35+.65*smoothstep(.3,.5,abs(fract(s/16.)-.5)))*.8;vec2 g=fract(q*6.)-.5;e+=vec3(.22,.12,.40)*step(9.,d)*.10*(.4+hash1(floor(q*6.)));return e;}\n`;
export const groundMat = (s, th) => { const g = th.ground || {}; return mat({ defines: th.wild ? { WILD: 1 } : {}, uniforms: { ...s, ...FOOT, uT0: { value: new THREE.Vector3(...(ULTRA ? [.36, .43, .19] : g.t0 || [.60, .80, .36])) }, uT1: { value: new THREE.Vector3(...(ULTRA ? [.60, .55, .30] : g.t1 || [1, .94, .50])) }, uRk: { value: new THREE.Vector3(...(g.rock || [.98, .95, .92])) }, uEarth: { value: new THREE.Vector3(...(g.earth || [1.05, .98, .86])) }, uCfg: { value: new THREE.Vector4(g.layer ?? 8, g.bare ?? 0, g.woods ?? .75, th.snow ? 1 : 0) } },
  vs: 'attribute float aN;varying float vR;varying vec3 vW,vN;void main(){vW=position;vN=normal;vR=aN;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: SURF + WATER + '#define TX(u,l) texture(uSurf,vec3(u,l))\n' + MEADOW + (g.bands ? POSTER : '') + (g.streets ? STREETS : '') + /* glsl */`
varying vec3 vW,vN;varying float vR;uniform vec3 uRk,uEarth,uFootB;uniform vec4 uCfg;uniform sampler2D uFoot;
${g.head || ''}void main(){${g.paint ? 'vec3 emG=vec3(0.);' : ''}vec3 gn=normalize(vN),n=gn;float dist=length(vW-cameraPosition);vec2 p=vW.xz;float far=smoothstep(25.,140.,dist),L=uCfg.x;
 bool lush=L>7.5;vec3 mac=texture(uSurf,vec3(p*.0061,1.)).rgb,mc2=texture(uSurf,vec3(p.yx*.0017+.2,3.)).rgb,cl=mc2,cm=mac,g2=lush?col(p.yx*.079+.4,8.):col(p.yx*.043+.4,L);
#ifndef LITE
 cl=texture(uSurf,vec3(p.yx*.027+.13,2.)).rgb;cm=texture(uSurf,vec3(p*.083,3.)).rgb;
#endif
 float steep=smoothstep(lush?.70:.84,lush?.44:.56,gn.y+(mac.g-.5)*.34+(cm.g-.45)*.35);
 // on a slope the picture is laid on from the side, so that it is not pulled into stripes
 vec3 sw=abs(gn);float side=smoothstep(.86,.72,gn.y);vec2 pv=sw.x>sw.z?vW.zy:vW.xy;vec3 g1=col(p*(lush?.36:.31),L);if(side>0.)g1=mix(g1,col(pv*.36,L),side);
 vec3 g=mix(g1,g2*1.02,.30+.40*far);float l=dot(g,vec3(.3,.55,.15));vec3 grass;
 if(lush){float k=l/.157;k=mix(k,k*k,.35*(1.-far));vec3 md=meadow(p);grass=md*.235*k;grass=mix(grass,g*dot(md,vec3(.42))*1.5,.30);l=.22*k;}
 else grass=l*mix(uT0,uT1,sat((mac.r-.42)*2.6+(mc2.g-.36)*1.6))*.80*(.50+1.15*mac.g);
 float wood=smoothstep(260.,620.,dist)*smoothstep(.40,.50,mac.g*.5+mc2.r*.5);grass=mix(grass,vec3(.045,.075,.032),wood*uCfg.z);
 // the edge of the road: gravel that gives way to grass in tongues, no ruled line
 float ed=vR+(cm.r-.5)*2.2+(g2.g-.19)*6.,verge=lush?smoothstep(1.5,.35,ed):.85*smoothstep(mix(1.9,3.0,smoothstep(.80,.96,gn.y)),.1,vR+(cm.r-.4)*1.6);
 float bare=sat(verge+uCfg.y+(mc2.r-.52)*1.5+(l-.22)*.9-.18);vec3 c=grass;if(bare>.2){vec3 d1=lush?mix(col(p*.42,9.)*vec3(.62,.60,.60),col(p*.27,2.)*uEarth,sat(uCfg.y*5.+.25)):col(p*.27,2.)*uEarth;c=mix(grass,d1,smoothstep(.25,.62,bare));}
 if(steep>0.){vec3 w=sw/(sw.x+sw.z+1e-3);vec3 r=w.x*col(vW.zy*.09,3.)+w.z*col(vW.xy*.09,3.);vec3 r2=w.x*col(vW.zy*.017,3.)+w.z*col(vW.xy*.017,3.);r=mix(r,r2*1.1,.35+.35*far);c=mix(c,r*uRk,steep);}
 float beach=smoothstep(3.3,1.7,vW.y+(mac.g-.45)*4.)*(1.-steep*.7);if(beach>0.){vec3 sd=mix(col(p*.23,4.),col(p.yx*.037,4.),.4*far+.2);c=mix(c,sd*vec3(1.12,1.32,1.46),beach);c*=mix(1.,.55,smoothstep(.75,.1,vW.y));}

#ifdef WILD
 c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(${g.wash || '.60,1.10,1.06'}),${(g.washed || .8).toFixed(2)});${g.bands ? BANDS : ''}${g.paint || ''}
#endif
 float hill=smoothstep(330.,900.,dist);if(hill>0.${g.bands || g.paint ? '&&false' : ''}){vec3 hn=mix(texture(uSurfN,vec3(p*.0031,3.)).rgb,texture(uSurfN,vec3(p.yx*.0093+.3,3.)).rgb,.4);float gu=smoothstep(.30,.62,mc2.g*.6+cl.g*.5);c=mix(c,mix(c*vec3(.55,.68,.50),mix(c,uRk*vec3(.30,.27,.23),smoothstep(.93,.72,gn.y+(gu-.5)*.2)),gu),hill);n=normalize(gn+vec3(hn.r-.5,0.,.5-hn.g)*hill*1.5);} // far hills: gullies, scree and woods in the folds
 vec2 q=mix(texture(uSurfN,vec3(p*(lush?.36:.31),L)).rg,texture(uSurfN,vec3(p*.09,3.)).rg,steep)-.5;q*=(1.-far)*1.5;float gl=.08,f0=.02,un=under(vW),ao=un*(.72+.5*sat(l*3.))*mix(.6,1.,smoothstep(-7.,1.,vR));
 vec2 fq=(p-uFootB.xy)*uFootB.z;float ft=max(abs(fq.x-.5),abs(fq.y-.5))<.5?texture(uFoot,fq).r:1.;ao*=ft;c*=mix(1.,ft,.45); // shade at the foot of trees, masts and stands
 if(uWet>0.){float pd=puddle(vW,gn,.35)*(1.-steep)*(1.-far)*(.35+.65*smoothstep(.25,.62,bare));c*=1.-.32*uWet;gl=mix(.08,.24,uWet);c*=1.-.45*pd;gl=mix(gl,.96,pd);f0=mix(f0,.03,pd);q=mix(q,rings(vW,dist),pd);}
 float sn=uSnow*smoothstep(.50,.78,gn.y+(mac.g-.45)*.7)*mix(1.,.45,verge)*smoothstep(.2,1.4,vW.y);if(sn>0.){vec3 w=mix(col(p*.23,6.),col(p.yx*.041,6.),.35+.4*far)*1.32*vec3(.94,1.,1.08);w*=.86+.28*mac.g;w=mix(w,vec3(.10,.14,.13),wood*uCfg.z*.7);c=mix(c,w,sn);gl=mix(gl,.20,sn);q=mix(q,(texture(uSurfN,vec3(p*.23,6.)).rg-.5)*(1.-far)*1.1,sn);}
 n=normalize(n+vec3(q.x,0.,-q.y));vec3 o=lit0(c,n,vW,gl,f0,ao,shadowS(vW,gn)*shadowC(vW))${g.paint ? '+emG' : ''};gl_FragColor=vec4(enc(haze(o,vW)),${g.paint ? 'sat(dot(emG,vec3(.12)))' : '0.'});}` }); };

// Trees. aTint is colour, and how much of the tree is shown: near and far version swap by fading through each other.
const TINT = `
#ifdef TINT
attribute vec4 aTint;
#define SETTINT vC=aTint.rgb;vF=aTint.a;
#elif defined(USE_INSTANCING_COLOR)
#define SETTINT vC=instanceColor;vF=1.;
#else
#define SETTINT vC=vec3(1.);vF=1.;
#endif
varying vec3 vC;varying float vF;uniform float uTime,uWind;`;
const TREE_VS = /* glsl */`attribute float aAo;varying vec2 vU;varying vec3 vW,vN;varying float vA;${TINT}
void main(){vec4 p=instanceMatrix*vec4(position,1.);vec3 o=instanceMatrix[3].xyz;float k=smoothstep(1.,9.,position.y)*uWind,gust=.7+.5*sin(uTime*.37+o.x*.02+o.z*.013);p.x+=k*gust*(.05*sin(uTime*1.1+o.x)+.02*(uWind-1.)+.025*sin(uTime*3.1+position.x*1.7+position.z));p.z+=k*gust*.035*sin(uTime*1.3+o.z);
 vW=p.xyz;vN=normalize(mat3(instanceMatrix)*normal);vU=uv;vA=aAo;SETTINT gl_Position=projectionMatrix*viewMatrix*p;}`;
// a fine fixed pattern decides which pixels go first while a tree fades
const FADE = 'float thin(){if(vF>=.999)return 1.;float h=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));return vF>0.?step(h,vF):step(1.+vF,h);}';
// what every leaf shows: the picture's own colour, tinted where it is green, with the sun shining through it from behind; snow settles on the upper leaves
const LEAF = `// snow lies in clumps on the boughs, more towards the top, and the green shows in between
  float boughs(vec3 n,vec3 p,float lum){float k=.5+.5*sin(p.x*2.1+p.y*1.7)*sin(p.z*2.4-p.y*2.3),j=.5+.5*sin(p.x*5.3-p.z*3.1+p.y*6.1);return uSnow*.88*smoothstep(.52,.80,.26+.24*n.y+.26*k+.14*j+.9*lum);}
  vec3 foliage(vec3 t,vec3 n,float ao,float lf){vec3 c=t*t;float leaf=smoothstep(-.02,.03,c.g-c.r*.93)*lf;c=mix(c,c*vC,leaf);vec3 v=normalize(vW-cameraPosition);float sh=shadowS(vW,n);
   float sn=boughs(n,vW,dot(t,vec3(.3))),gl=.12;c*=1.-.25*uWet;gl=mix(gl,.4,uWet);vec3 o=lit0(mix(c,vec3(.56,.61,.68),sn),n,vW,gl,.03,ao,sh*mix(.55,1.,ao));o+=c*vec3(.95,1.1,.35)*uSunCol*${ULTRA ? '(.16*sat(.5-dot(n,uSun))+.40*pow(sat(dot(v,uSun)),4.))' : '(.10+.55*pow(sat(dot(v,uSun)),3.))'}*sh*ao*leaf*(1.-.8*sn);return o;}`;
// the picture's alpha says how much of the pixel a leaf covers; what is written is 0, because alpha in the scene means glow
const cutout = m => Object.assign(m, { alphaToCoverage: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor });
export const leafMat = (t, defines = {}) => cutout(mat({ defines, uniforms: { uCards: { value: t.cards } }, side: THREE.DoubleSide, vs: TREE_VS, fs: /* glsl */`uniform sampler2D uCards;varying vec2 vU;varying vec3 vW,vN,vC;varying float vA,vF;${FADE}${LEAF}
  void main(){vec4 t=texture2D(uCards,vU,-.6);vec2 dx=dFdx(vU)*${LITE ? '1024.' : '2048.'},dy=dFdy(vU)*${LITE ? '1024.' : '2048.'};float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));float a=t.a*(1.+lod*.20);a=sat((a-.42)/max(fwidth(a),.08)+.5)*thin();if(a<.04)discard;
   gl_FragColor=vec4(enc(haze(foliage(t.rgb,normalize(vN),vA,1.),vW)),a);}` }));
// The whole tree as one picture that turns to the camera. It holds eight sides, and which way each spot faces, so sun and weather work on it as on a real one.
export const farMat = (t, defines = {}) => cutout(mat({ defines, uniforms: { uCards: { value: t.cards }, uSides: { value: t.sides }, uStrip: { value: t.strip } }, side: THREE.DoubleSide, vs: /* glsl */`
  varying vec2 vU,vS;varying vec3 vW,vR,vT;varying float vM;uniform float uSides;${TINT}
  void main(){vec3 o=instanceMatrix[3].xyz,d=cameraPosition-o;d.y=0.;vT=normalize(d);vR=vec3(vT.z,0.,-vT.x);float s=length(instanceMatrix[0].xyz),h=length(instanceMatrix[1].xyz),yaw=atan(instanceMatrix[2].x,instanceMatrix[2].z),a=(atan(vT.x,vT.z)-yaw)/6.2831853*uSides;a=mod(a,uSides);vS=vec2(floor(a),mod(floor(a)+1.,uSides));vM=smoothstep(.3,.7,fract(a));
   vW=o+vR*position.x*s+vec3(0.,position.y*h,0.);vW+=vR*smoothstep(1.,9.,position.y)*uWind*.05*sin(uTime*1.1+o.x);vU=uv;SETTINT gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, fs: /* glsl */`
  uniform sampler2D uCards;uniform float uSides,uStrip;varying vec2 vU,vS;varying vec3 vW,vR,vT,vC;varying float vM,vF;${FADE}${LEAF}
  void main(){vec2 u=clamp(vU,.004,.996),k=vec2(1./uSides,uStrip),dx=dFdx(vU)*k*.75,dy=dFdy(vU)*k*.75;vec2 p=(vec2(vS.x,1.)+u)*k,q=(vec2(vS.y,1.)+u)*k;vec4 A=textureGrad(uCards,p,dx,dy),B=textureGrad(uCards,q,dx,dy);float m=sat(vM*B.a/max(mix(A.a,B.a,vM),.02));
   float al=mix(A.a,B.a,vM);vec2 g=dx*${LITE ? '1024.' : '2048.'};float lod=max(0.,log2(length(g)+1e-5));float a=sat((al*(1.+.22*lod)-.38)/max(fwidth(al),.10)+.5)*thin();if(a<.04)discard;
   vec3 w=mix(textureGrad(uCards,p-vec2(0.,k.y),dx,dy).rgb,textureGrad(uCards,q-vec2(0.,k.y),dx,dy).rgb,m);vec2 e=w.rg*2.-1.;vec3 n=normalize(vR*e.x+vec3(0.,1.,0.)*e.y+vT*sqrt(max(.04,1.-dot(e,e))));
   gl_FragColor=vec4(enc(haze(foliage(mix(A.rgb,B.rgb,m),n,w.b,1.),vW)),a);}` }));
// The picture's rows are counted from the top in a scan and from the bottom here, hence 1 - v
export const twigMat = (pic, defines = {}) => cutout(mat({ defines, uniforms: { uCards: { value: pic } }, side: THREE.DoubleSide, vs: TREE_VS.replace('vU=uv', 'vU=vec2(uv.x,1.-uv.y)'), fs: /* glsl */`uniform sampler2D uCards;varying vec2 vU;varying vec3 vW,vN,vC;varying float vA,vF;${FADE}
  void main(){vec4 t=texture2D(uCards,vU,-.5);vec2 dx=dFdx(vU)*2048.,dy=dFdy(vU)*2048.;float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));float a=t.a*(1.+lod*.25);a=sat((a-.45)/max(fwidth(a),.08)+.5)*thin();if(a<.04)discard;
   vec3 c=t.rgb*t.rgb*vC,n=normalize(vN);float sh=shadowS(vW,n);vec3 o=lit0(c,n,vW,.42,.035,.25+.75*vA,sh);vec3 v=normalize(vW-cameraPosition);
   o+=c*vec3(1.05,1.25,.42)*sh*uSunCol*(.30*sat(.4-dot(n,uSun))+.45*pow(sat(dot(v,uSun)),4.)*vA);o+=c*vec3(1.,1.15,.5)*skyLight(-n)*.35*vA;gl_FragColor=vec4(enc(haze(o,vW)),a);}` }));
export const twigShadow = pic => new THREE.ShaderMaterial({ uniforms: { uCards: { value: pic } }, side: THREE.DoubleSide, colorWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D uCards;varying vec2 vU;void main(){if(texture2D(uCards,vU).a<.45)discard;gl_FragColor=vec4(1.);}' });
// scanned things: colour, relief and roughness from their pictures. nor holds the relief in rg and the roughness in b
export const thingMat = ({ pic, nor, leafy }) => { const m = mat({ uniforms: { uPic: { value: pic }, uNor: { value: nor } }, side: leafy ? THREE.DoubleSide : THREE.FrontSide, vs: `varying vec2 vU;varying vec3 vW,vN,vC;varying float vA;${leafy ? 'uniform float uTime,uWind;' : ''}void main(){vec4 p=instanceMatrix*vec4(position,1.);vU=vec2(uv.x,1.-uv.y);vN=mat3(instanceMatrix)*normal;vC=vec3(1.);
#ifdef USE_INSTANCING_COLOR
 vC=instanceColor;
#endif
 vA=${leafy ? '.45+.55*smoothstep(0.,.22,position.y)' : '1.'};${leafy ? 'p.x+=position.y*uWind*.06*sin(uTime*2.3+p.x*1.3+p.z);' : ''}vW=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`, fs: `uniform sampler2D uPic,uNor;varying vec2 vU;varying vec3 vW,vN,vC;varying float vA;void main(){vec4 t=texture2D(uPic,vU);float al=1.;${leafy ? 'al=sat((t.a-.45)/max(fwidth(t.a),.08)+.5);if(al<.04)discard;' : ''}
  vec3 n=normalize(vN),dx=dFdx(vW),dy=dFdy(vW),k=texture2D(uNor,vU).rgb;vec2 s=dFdx(vU),q=dFdy(vU);float d=s.x*q.y-s.y*q.x;vec3 T=(dx*q.y-dy*s.y)*sign(d),B=(dy*s.x-dx*q.x)*sign(d);if(!gl_FrontFacing${leafy ? '' : '&&false'})n=-n;vec2 e=k.xy*2.-1.;n=normalize(n+normalize(T+1e-6)*e.x+normalize(B+1e-6)*e.y);
  vec3 c=t.rgb*t.rgb*vC;float sh=shadowS(vW,normalize(vN));vec3 o=lit(c,n,vW,(1.-k.b)*.9,.04,vA,sh);${leafy ? 'o+=c*vec3(1.05,1.2,.45)*uSunCol*sh*.35*sat(.5-dot(n,uSun))+c*skyLight(-n)*.3;' : ''}gl_FragColor=vec4(enc(haze(o,vW)),${leafy ? 'al' : '0.'});}` }); return leafy ? cutout(m) : m; };
export const leafShadow = t => new THREE.ShaderMaterial({ uniforms: { uCards: { value: t.cards } }, side: THREE.DoubleSide, colorWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D uCards;varying vec2 vU;void main(){if(texture2D(uCards,vU).a<.4)discard;gl_FragColor=vec4(1.);}' });
export const barkMat = (t, defines = {}, scan = false) => mat({ defines, uniforms: { uBark: { value: t.bark } }, vs: scan ? TREE_VS.replace('vU=uv', 'vU=vec2(uv.x,1.-uv.y)') : TREE_VS, fs: `uniform sampler2D uBark;varying vec2 vU;varying vec3 vW,vN,vC;varying float vA,vF;${FADE}void main(){if(thin()<.5)discard;vec3 c=texture2D(uBark,vU).rgb;c*=c*1.15;vec3 n=normalize(vN);gl_FragColor=vec4(enc(haze(lit(c,n,vW,.12,.03,vA,shadowS(vW,n)),vW)),0.);}` });

export { NOISE };
