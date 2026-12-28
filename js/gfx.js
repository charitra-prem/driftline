// Shared look: one light model, one tone curve, textures and sky generated on the GPU at load.
import * as THREE from '../vendor/three.module.min.js';
import { ULTRA_LIGHT, ULTRA_SHADOW, ULTRA_U } from './ultralight.js';
import { lite } from './quality.js';
export { THREE };
const C = h => new THREE.Color(h); // three converts sRGB hex to linear
const cv = (h, k = 1) => { const c = C(h); return new THREE.Vector3(c.r * k, c.g * k, c.b * k); };
export { cv };

export const U = {
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Vector3() }, uAmb: { value: new THREE.Vector3() }, uBounce: { value: new THREE.Vector3() },
  uHaze: { value: new THREE.Vector3() }, uHazeSun: { value: new THREE.Vector3() }, uFog: { value: 0.0006 }, uTime: { value: 0 },
  uEnv: { value: null }, uSky: { value: null }, uShS: { value: null }, uShC: { value: null }, uMS: { value: new THREE.Matrix4() }, uMC: { value: new THREE.Matrix4() },
  uDetail: { value: null }, uCar: { value: new THREE.Vector3() }, uCarGlow: { value: new THREE.Vector3() },
  // weather, set by weather.js, all 0 to 1: how wet things are, rain in the air, snow lying on things, how much lamps matter, floodlights on, wind (1 is normal)
  uWet: { value: 0 }, uRain: { value: 0 }, uSnow: { value: 0 }, uLamps: { value: 0 }, uFlood: { value: 0 }, uWind: { value: 1 }, uMist: { value: new THREE.Vector2(0, 10) },
  uGate: { value: new THREE.Vector4() }, uGateF: { value: new THREE.Vector4(0, 1, 9, 0) }, uCarP: { value: new THREE.Vector3(.32, .022, .004) }, // the gate ahead and the paint, for wet roads: middle of its sign and half its width; its direction x z, its height, white or blue
  uCarF: { value: new THREE.Vector4(0, 0, -1, 0) }, // where the car points, and its brake lights
  uLampT: { value: null }, uLampB: { value: new THREE.Vector4(0, 0, 1, 1) }, uLampCol: { value: new THREE.Vector3(1, .93, .8) }, // floodlight map, see world/lamps.js
  ...ULTRA_U,
};

export const COMMON = /* glsl */`
precision highp float; precision highp sampler2DShadow; precision highp sampler2DArray;
uniform vec3 uSun,uSunCol,uAmb,uBounce,uHaze,uHazeSun,uCar,uCarGlow; uniform float uFog,uTime; uniform samplerCube uEnv; uniform vec4 uCarF,uLampB; uniform float uWet,uRain,uSnow,uLamps,uFlood; uniform vec2 uMist; uniform vec3 uLampCol; uniform sampler2D uLampT; uniform sampler2DShadow uShS,uShC; uniform mat4 uMS,uMC;
float sat(float x){return clamp(x,0.,1.);}
float hash1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
#ifdef ULTRA
${ULTRA_SHADOW}
#else
float shadowS(vec3 wp,vec3 n){
  vec3 s=(uMS*vec4(wp+n*(.2+.3*(1.-sat(dot(n,uSun)))),1.)).xyz; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.) return 1.; s.z-=.00035;
#ifdef LITE
  const float t=.6/2048.; return .5*(texture(uShS,s+vec3(-t,-.4*t,0))+texture(uShS,s+vec3(t,.4*t,0)));
#else
  const float t=.8/4096.;
  return .25*(texture(uShS,s+vec3(-t,-.4*t,0))+texture(uShS,s+vec3(.4*t,-t,0))+texture(uShS,s+vec3(t,.4*t,0))+texture(uShS,s+vec3(-.4*t,t,0)));
#endif
}
#endif
float shadowC(vec3 wp){
  vec3 s=(uMC*vec4(wp,1.)).xyz; if(s.x<.01||s.y<.01||s.x>.99||s.y>.99||s.z>1.) return 1.; const float t=1.3/1024.; s.z-=.004;
#ifdef ULTRA
  float o=0.,a=grain()*6.2832;for(int i=0;i<6;i++)o+=texture(uShC,s+vec3(disk(i,6.,a)*2.4/1024.,0.));return o/6.;
#endif
  return .25*(texture(uShC,s+vec3(-t,-.4*t,0))+texture(uShC,s+vec3(.4*t,-t,0))+texture(uShC,s+vec3(t,.4*t,0))+texture(uShC,s+vec3(-.4*t,t,0)));
}
// Neutral curve that keeps colours saturated (after Khronos PBR Neutral)
vec3 tone(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float d=.24,np=1.-d*d/(p+d-.76);c*=np/p;float g=1.-1./(.05*(p-np)+1.);return mix(c,vec3(np),g);}
#ifdef ULTRA
vec3 enc(vec3 c){return min(max(c,0.),vec3(24.));} // the picture stays light until the very end, see ultra.js
vec3 ambient(vec3 n){return skyLight(n);}
#else
vec3 enc(vec3 c){c*=.84;float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,1.1),0.);return pow(max(tone(c),0.),vec3(1./2.2));}
vec3 ambient(vec3 n){return mix(uBounce,uAmb,.5+.5*n.y);}
#endif
vec3 haze(vec3 c,vec3 wp){vec3 v=wp-cameraPosition;float d=length(v);v/=d;float t=pow(d*uFog,1.35)*(1.-.35*sat(v.y*3.));
  if(uMist.x>0.){float y=v.y*d,k=y/uMist.y;t+=uMist.x*exp(-max(cameraPosition.y,0.)/uMist.y)*d*(abs(k)<.01?1.:(1.-exp(-clamp(k,-4.,30.)))/k);}float f=1.-exp(-t);vec3 h=mix(uHaze,uHazeSun,pow(sat(dot(v,uSun)*.5+.5),6.)*.85);return mix(c,h,f*.94);}
// Light of the floodlights along the road. The map holds two layers, because roads cross above each other: brightness and height, twice.
float lampAt(vec3 wp){vec2 q=(wp.xz-uLampB.xy)*uLampB.z;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)return 0.;vec4 t=textureLod(uLampT,q,0.);vec2 h=wp.y-t.yw*uLampB.w;vec2 k=t.xz*t.xz*smoothstep(11.,4.,-h)*smoothstep(30.,9.,h);return max(k.x,k.y);}
vec3 lampLight(vec3 wp,vec3 n){return uFlood>0.?uLampCol*(uFlood*lampAt(wp)*(.45+.55*sat(n.y))):vec3(0.);}
// The car's own headlights: two beams close together, seen as one from a few metres on
vec3 headLight(vec3 wp,vec3 n){if(uLamps<=0.)return vec3(0.);vec3 d=wp-uCar-uCarF.xyz*2.;float l=length(d)+.01;d/=l;float c=dot(d,uCarF.xyz);if(c<.6)return vec3(0.);
  float b=smoothstep(.80,.985,c)+.25*smoothstep(.6,.9,c);return vec3(1.,.96,.88)*(uLamps*b*(.30+.70*sat(dot(n,-d)))*10./(1.+l*l*.002)*smoothstep(1.,14.,l));}
#ifdef ULTRA
${ULTRA_LIGHT}
#else
// alb linear, gl gloss 0..1, f0 reflectance, ao, sh sun visibility. lit() adds the weather first; use lit0() where a material does its own.
vec3 lit0(vec3 alb,vec3 n,vec3 wp,float gl,float f0,float ao,float sh){
  vec3 v=normalize(cameraPosition-wp);float nl=sat(dot(n,uSun)),nv=sat(dot(n,v));
  vec3 c=alb*(uSunCol*nl*sh+ambient(n)*ao);
  float fr=f0+(max(gl,f0)-f0)*pow(1.-nv,5.);vec3 r=reflect(-v,n);
  c+=textureLod(uEnv,r,(1.-gl)*7.).rgb*fr*ao*mix(.55,1.,sh);
  vec3 h=normalize(uSun+v);float e=exp2(1.+gl*9.);c+=uSunCol*nl*sh*pow(sat(dot(n,h)),e)*(e+8.)*.04*fr*1.5;
  c+=alb*(lampLight(wp,n)+headLight(wp,n));
  vec3 cd=wp-uCar;c+=alb*uCarGlow*(6./(4.+dot(cd,cd)));
  return c;
}
#endif
float snowOn(vec3 n,vec3 wp){return uSnow*smoothstep(.30,.72,n.y+.16*sin(wp.x*1.7+wp.y*2.3)*sin(wp.z*1.9));}
vec3 lit(vec3 alb,vec3 n,vec3 wp,float gl,float f0,float ao,float sh){
  if(uWet>0.){float w=uWet*(.45+.55*sat(n.y));alb*=1.-.36*w;gl=mix(gl,max(gl,mix(.34,.76,smoothstep(.14,.32,gl))),w*.8);f0=max(f0,.025);}
  if(uSnow>0.){float s=snowOn(n,wp);alb=mix(alb,vec3(.58,.63,.70),s);gl=mix(gl,.25,s);}
  return lit0(alb,n,wp,gl,f0,ao,sh);
}
`;
export const NOISE = /* glsl */`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
`;

export function mat(o) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, ...(o.uniforms || {}) }, vertexShader: o.vs, fragmentShader: COMMON + o.fs, defines: lite(o.defines), side: o.side ?? THREE.FrontSide,
    transparent: !!o.transparent, depthWrite: o.depthWrite ?? !o.transparent, vertexColors: !!o.vertexColors, polygonOffset: !!o.offset, polygonOffsetFactor: o.offset || 0, polygonOffsetUnits: o.offset || 0,
    ...(o.transparent ? { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: o.add ? THREE.SrcAlphaFactor : THREE.SrcAlphaFactor, blendDst: o.add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: o.glow ? THREE.OneFactor : THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } : { blending: THREE.NoBlending }),
  });
}

// Generic solid material: vertex colour (rgb) with gloss/emissive in aMat (gloss, f0, glow)
export const solidVS = /* glsl */`
attribute vec3 aMat; varying vec3 vW,vN,vC,vM; varying vec3 vL;
#if defined(SWAY)||defined(CROWD)
uniform float uTime,uWind;
#endif
#ifdef CROWD
// people: aMat.x says which part (0 shirt, 1 skin, 2 hair, 3 trousers, 4 shoes), aMat.y is -1 or 1 on the arms. Every person gets their own colours, pose and rhythm.
vec3 pick(float k,vec3 a,vec3 b,vec3 c,vec3 d){return k<.25?a:k<.5?b:k<.75?c:d;}
#endif
void main(){vec4 p=vec4(position,1.);vec3 n=normal;vC=color;vM=aMat;vL=position;
#ifdef CROWD
  vec2 id=vec2(instanceMatrix[3].x,instanceMatrix[3].z);float ph=fract(sin(dot(id,vec2(12.9,78.2)))*437.5),p2=fract(ph*17.3),p3=fract(ph*61.7),beat=uTime*(3.2+1.6*p2)+ph*40.;
  float part=aMat.x;vec3 cs=pick(p2,vec3(.72,.44,.30),vec3(.50,.27,.16),vec3(.25,.12,.07),vec3(.80,.55,.42)),ch=pick(p3,vec3(.02,.014,.01),vec3(.06,.03,.015),vec3(.30,.17,.06),vec3(.015)),ct=pick(ph,vec3(.03,.05,.12),vec3(.04),vec3(.22,.17,.11),vec3(.08,.11,.17));
  vC=color*(part<.5?instanceColor:part<1.5?cs:part<2.5?ch:part<3.5?ct:vec3(.5));vM=vec3(part>1.5&&part<2.5?.35:.12,.03,0.);
  // arms turn at the shoulder: some hang, some wave, some are held up
  if(aMat.y!=0.){float up=
#ifdef CALM
   p3<.35?.10+.03*sin(beat*.2):p3<.7?(aMat.y>0.?.75:.12):.3;
#else
   p3<.5?.12:p3<.78?(aMat.y>0.?2.5+.35*sin(beat*1.6):.15):2.7+.22*sin(beat+aMat.y*.6);
#endif
   float ca=cos(up*aMat.y),sa=sin(up*aMat.y);vec2 c=vec2(aMat.y*.2,1.42),q=p.xy-c;p.xy=c+vec2(q.x*ca-q.y*sa,q.x*sa+q.y*ca);n.xy=vec2(n.x*ca-n.y*sa,n.x*sa+n.y*ca);}
  
#ifndef CALM
  p.x+=sin(beat*.5)*.035*p.y;if(p3>.78)p.y+=.10*abs(sin(beat));
#endif
#endif
#ifdef USE_INSTANCING
  p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
  #if defined(USE_INSTANCING_COLOR)&&!defined(CROWD)
  vC*=instanceColor;
  #endif
#endif
vec4 w=modelMatrix*p;
#ifdef SWAY
  float k=SWAY*uWind*position.y*position.y;w.x+=sin(uTime*1.3+w.x*.12+w.z*.1)*k;w.z+=cos(uTime*1.1+w.z*.13)*k*.7;
#endif
vW=w.xyz;vN=mat3(modelMatrix)*n;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const solidFS = /* glsl */`
varying vec3 vW,vN,vC,vM;varying vec3 vL;
#ifdef LEAF
uniform highp sampler2DArray uDetail;
#endif
void main(){vec3 n=normalize(vN);vec3 col=vC;
#ifdef LEAF
{vec3 a=abs(n);vec4 t=texture(uDetail,vec3((a.x>a.z?vL.zy:vL.xy)*.3+vL.y*.1,3.));float k=sat(1.4-length(vW-cameraPosition)*.006)*step(1.6,vL.y);col*=mix(1.,.45+1.15*t.r,k);n=normalize(n+vec3(t.b-.5,0.,t.a-.5)*1.1*k);}
#endif

#ifdef TWOSIDE
if(!gl_FrontFacing)n=-n;
#endif
float sh=shadowS(vW,n);
#ifdef CARSH
sh*=shadowC(vW);
#endif
vec3 c=lit(col,n,vW,vM.x,vM.y,1.,sh);
#ifdef LEAF
vec3 v=normalize(vW-cameraPosition);c+=col*uSunCol*pow(sat(dot(v,uSun)*.5+.5),3.)*.35*sh;
#endif
c+=vC*vM.z*3.;gl_FragColor=vec4(enc(haze(c,vW)),vM.z);}`;

// --- fullscreen helper --------------------------------------------------------
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const quadCam = new THREE.Camera();
export class Pass {
  constructor(fs, uniforms = {}, opts = {}) {
    this.m = new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, blending: opts.add ? THREE.AdditiveBlending : THREE.NoBlending, transparent: !!opts.add,
      vertexShader: 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;varying vec2 vUv;\n' + fs, defines: lite(opts.defines) });
    this.mesh = new THREE.Mesh(tri, this.m); this.mesh.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.u = uniforms;
  }
  render(r, target, layer) { r.setRenderTarget(target, layer); r.render(this.scene, quadCam); }
}

// --- detail textures: R tint, G gloss, BA normal -------------------------------
const DETAIL_FS = /* glsl */`
uniform int uL;
float hp(vec2 p,float per){p=mod(p,per);p=fract(p*vec2(.1031,.1130)+uFloatL()*.137);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.7+p.y);}
float vp(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hp(i,per),hp(i+vec2(1,0),per),f.x),mix(hp(i+vec2(0,1),per),hp(i+vec2(1,1),per),f.x),f.y);}
float fb(vec2 u,float per,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*vp(u*per,per);per*=2.;a*=.5;}return s;}
vec3 vor(vec2 u,float per){u*=per;vec2 i=floor(u),f=fract(u);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=vec2(hp(i+g,per),hp(i+g+57.,per));float d=length(g+o-f);if(d<a){b=a;a=d;id=o.x;}else b=min(b,d);}return vec3(a,b,id);}
// returns height, tint, gloss
vec3 H(vec2 u){
  if(uL==0){vec3 v=vor(u,64.);float g=fb(u,8.,5);float s=smoothstep(.5,.1,v.x);return vec3(s*.6+g*.4,.72+.28*g+.22*(v.z-.5)*s,.35+.25*s*g);}
  if(uL==1){float g=fb(u,6.,6),r=fb(u*vec2(1,1)+.3,3.,4);vec3 v=vor(u+g*.03,22.);float p=smoothstep(.42,.12,v.x)*step(.72,v.z);return vec3(g*.9+p*.6,.62+.6*g+.18*p-.2*r,.1);}
  if(uL==2){vec3 v=vor(u+.02*fb(u,8.,3),5.),w=vor(u+.4,13.);float c=smoothstep(.07,.0,v.y-v.x),c2=smoothstep(.05,0.,w.y-w.x)*.45;float g=fb(u,5.,5);return vec3(g*.25+c*.3,.72+.22*g+.5*c+.3*c2,.95-.5*c-.3*c2-.25*g);}
  if(uL==3){float a=fb(u*vec2(1.,1.),10.,5),b=vp(u*vec2(96.,32.),32.);float c=vp(u*vec2(128.,64.)+7.,64.);return vec3(b*.6+c*.5+a*.4,.55+.45*a+.35*b*c+.1*c,.12);}
  if(uL==4){vec2 q=u*vec2(16.,16.);vec2 f=abs(fract(q)-.5);float e=smoothstep(.43,.48,max(f.x,f.y));float g=fb(u,16.,3);return vec3(-e,.95+.1*g-.35*e,.9-.3*g-.4*e);}
  if(uL==5){float n=8.,r=floor(u.y*n);float id=hp(vec2(r,3.),n);float f=fract(u.y*n);float gap=smoothstep(.0,.05,f)*smoothstep(1.,.95,f);float g=fb(vec2(u.x*1.+id,u.y*8.),4.,5);float s=vp(vec2(u.x*6.+id*9.,u.y*128.),128.);return vec3(gap+.25*s,(.62+.35*id+.35*(g-.5)+.18*(s-.5))*(.35+.65*gap),.35*gap);}
  float a=fb(u,5.,6),v=vor(u,30.).x;return vec3(a+v*.3,.6+.55*a+.12*v,.1);
}
void main(){vec2 u=vUv;vec3 h=H(u);float e=1./512.;float k=uL==0?1.6:uL==1?3.2:uL==2?.8:uL==3?2.2:uL==4?1.2:uL==5?2.:3.;vec2 g=vec2(H(u+vec2(e,0.)).x-H(u-vec2(e,0.)).x,H(u+vec2(0.,e)).x-H(u-vec2(0.,e)).x)*k;
gl_FragColor=vec4(clamp(h.y*.5,0.,1.),h.z,clamp(-g*.5+.5,0.,1.));}`.replace(/uFloatL\(\)/g, 'float(uL)');
export function makeDetail(r) {
  const rt = new THREE.WebGLArrayRenderTarget(512, 512, 7, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping; rt.texture.anisotropy = 8;
  const p = new Pass(DETAIL_FS, { uL: { value: 0 } });
  for (let i = 0; i < 7; i++) { p.u.uL.value = i; p.render(r, rt, i); }
  r.setRenderTarget(null); U.uDetail.value = rt.texture;
}

// --- sky ------------------------------------------------------------------------
const SKY_FS = COMMON.replace('precision highp float;', '') + NOISE + /* glsl */`
uniform int uFace;uniform vec3 uZen,uMid,uHor,uHill;uniform float uCov;uniform float uLdr,uWhite,uStars;
float dens(vec3 p,int o){float h=p.y;float b=vn(p*vec3(.42,.0,.42)+vec3(3.1,0,8.7))*.6+vn(p*vec3(1.1,.4,1.1))*.4;float shp=smoothstep(0.,.18,h)*smoothstep(1.7,.25,h);float d=b-(1.-uCov*.86)+shp*.32-.18;if(o>0)d-=(1.-fbm(p*2.6))*.34*(1.-shp*.35);return sat(d*4.5)*step(0.,h);}
void main(){vec2 st=vUv*2.-1.;vec3 d;
 if(uFace==0)d=vec3(1,-st.y,-st.x);else if(uFace==1)d=vec3(-1,-st.y,st.x);else if(uFace==2)d=vec3(st.x,1,st.y);else if(uFace==3)d=vec3(st.x,-1,-st.y);else if(uFace==4)d=vec3(st.x,-st.y,1);else d=vec3(-st.x,-st.y,-1);
 d=normalize(d);float y=max(d.y,0.);float sd=dot(d,uSun);
 vec3 c=mix(uHor,uMid,1.-exp(-y*5.5));c=mix(c,uZen,1.-exp(-y*1.9));
 c+=uHazeSun*(.32*pow(sat(sd*.5+.5),8.)+.5*pow(sat(sd),60.)+.35*pow(sat(sd),12.)*exp(-y*3.));
 if(uStars>0.){vec3 g=d*190.,i=floor(g);float h=h31(i);float q=length(fract(g)-.5);c+=vec3(.85,.92,1.)*smoothstep(.42,.05,q)*step(.9925,h)*(.4+1.6*fract(h*917.))*uStars*smoothstep(.06,.4,d.y);}
 // cloud slab
 if(d.y>.015){float t0=1.15/d.y,t1=min(2.6/d.y,t0+9.);const int N=56;float st2=(t1-t0)/float(N),T=1.;vec3 L=vec3(0.);float j=hash1(gl_FragCoord.xy+float(uFace)*7.);
  for(int i=0;i<N;i++){float t=t0+(float(i)+j)*st2;vec3 p=d*t;p.y-=1.15;float q=dens(p,1);if(q>.01){float s=0.;for(int k=1;k<=4;k++)s+=dens(p+uSun*.13*float(k),k<3?1:0);float lt=exp(-s*.62);float pw=1.-exp(-q*3.);vec3 lc=uSunCol*(.24*lt+.05*lt*pw)+mix(uAmb,uHor,.4)*(.66+.36*sat(p.y));lc+=uSunCol*pow(sat(sd),10.)*lt*.25;float a=1.-exp(-q*st2*7.);L+=T*a*lc;T*=1.-a;if(T<.02)break;}}
  float fade=smoothstep(.015,.13,d.y);vec3 cc=L+c*T;c=mix(c,cc,fade);}
 // sun
 float sun=smoothstep(.99965,.99985,sd);float gl=sun*step(.02,d.y);c+=uSunCol*sun*(uLdr>.5?3.:16.);
 // far hills
 float az=atan(d.z,d.x);for(int i=0;i<3;i++){float f=float(i);float hh=.012+(.06-.016*f)*pow(fbm(vec3(az*(2.2+f*1.6)+f*9.,f*4.,1.)),1.6)*(1.+.3*f);float m=smoothstep(hh+.0016,hh-.0004,d.y);vec3 hc=mix(uHill,uHaze,.62-.2*f+sat(1.-d.y/hh)*.25);hc=mix(hc,vec3(1.),uWhite*.5*smoothstep(.5,1.,d.y/hh));c=mix(c,hc,m*smoothstep(-.02,.0,d.y));}
 if(d.y<0.)c=mix(uHaze,uBounce,sat(-d.y*2.5));
 gl_FragColor=uLdr>.5?vec4(enc(c),clamp(gl+.12*pow(sat(sd),40.),0.,1.)):vec4(c,1.);}`;
export async function makeSky(r, th, tick) {
  const uni = { ...U, uFace: { value: 0 }, uZen: { value: cv(th.zenith) }, uMid: { value: cv(th.mid) }, uHor: { value: cv(th.horizon) }, uHill: { value: cv(th.hills) }, uCov: { value: th.cloud }, uLdr: { value: 0 }, uWhite: { value: th.snow }, uStars: { value: th.stars || 0 } };
  const env = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  const sky = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.UnsignedByteType, depthBuffer: false });
  const p = new Pass(SKY_FS, uni); U.uEnv.value = null;
  for (let i = 0; i < 6; i++) { uni.uFace.value = i; uni.uLdr.value = 0; p.render(r, env, i); uni.uLdr.value = 1; p.render(r, sky, i); r.setRenderTarget(null); if (tick) await tick(); }
  U.uEnv.value = env.texture; U.uSky.value = sky.texture;
  return { env, sky };
}
export function skyMesh() {
  const m = new THREE.ShaderMaterial({ uniforms: { uSky: U.uSky }, depthWrite: false, depthFunc: THREE.LessEqualDepth, blending: THREE.NoBlending,
    vertexShader: 'varying vec3 vD;void main(){vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.);vD=transpose(mat3(viewMatrix))*v.xyz;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: 'precision highp float;varying vec3 vD;uniform samplerCube uSky;void main(){gl_FragColor=textureLod(uSky,vD,0.);}' });
  const s = new THREE.Mesh(tri, m); s.frustumCulled = false; s.renderOrder = 50; return s;
}
export function applyTheme(th) {
  U.uSun.value.set(...th.sun).normalize(); U.uSunCol.value.copy(cv(th.sunCol, th.sunPow)); U.uAmb.value.copy(cv(th.amb, th.ambPow)); U.uBounce.value.copy(cv(th.bounce, th.bouncePow));
  U.uHaze.value.copy(cv(th.haze)); U.uHazeSun.value.copy(cv(th.hazeSun)); U.uFog.value = th.fog;
}

// --- shadow maps ------------------------------------------------------------------
const depthMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
export class ShadowMap {
  constructor(size, uTex, uMat) {
    const d = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    this.rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: d, generateMipmaps: false, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.size = size;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 100); this.uTex = uTex; this.uMat = uMat;
  }
  // `tall`: how far things rise above the middle. With it the picture is as flat as a low sun sees the land, which makes the shadows sharper.
  fit(center, half, depth, tall = 0) { const c = this.cam, e = U.uSun.value.y, up = tall ? Math.min(half, half * e + tall * Math.sqrt(1 - e * e)) : half; c.left = -half; c.right = half; c.bottom = -up; c.top = up; c.near = 0.1; c.far = depth * 2; c.position.copy(center).addScaledVector(U.uSun.value, depth); c.up.set(0, 1, 0); c.lookAt(center); c.updateMatrixWorld(); c.updateProjectionMatrix(); }
  // `own`: let things draw their shadow with userData.shadow, so leaves keep their holes
  render(r, scene, own = false) {
    const bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
    const old = scene.overrideMaterial, swap = []; if (own) scene.traverse(o => { if (o.isMesh) { swap.push([o, o.material]); o.material = o.userData.shadow || depthMat; } }); else scene.overrideMaterial = depthMat; this.uTex.value = null; r.setRenderTarget(this.rt); r.clear(); r.render(scene, this.cam); scene.overrideMaterial = old; for (const [o, m] of swap) o.material = m; r.setRenderTarget(null);
    this.uMat.value.copy(bias).multiply(this.cam.projectionMatrix).multiply(this.cam.matrixWorldInverse); this.uTex.value = this.rt.depthTexture;
  }
}

// --- geometry builder ----------------------------------------------------------------
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; }
  get count() { return this.p.length / 3; }
  v(x, y, z, nx, ny, nz, c, m) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c.r ?? c[0], c.g ?? c[1], c.b ?? c[2]); this.m.push(m[0], m[1], m[2]); return this.count - 1; }
  quad(a, b, c, d, col, m = [0.3, 0.04, 0]) { // a b c d counter-clockwise
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...n) || 1; n = n.map(x => x / l);
    const k = this.count; for (const q of [a, b, c, d]) this.v(q[0], q[1], q[2], n[0], n[1], n[2], col, m); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  // box around centre with half sizes and axes; taper scales the top
  box(c, hx, hy, hz, col, m, R = [1, 0, 0], F = [0, 0, 1], taper = 1, Up = [0, 1, 0]) {
    if ((R[1] * Up[2] - R[2] * Up[1]) * F[0] + (R[2] * Up[0] - R[0] * Up[2]) * F[1] + (R[0] * Up[1] - R[1] * Up[0]) * F[2] < 0) F = F.map(v => -v); // axes given mirrored: without this the box is inside out
    const P = (a, b, d) => { const t = b > 0 ? taper : 1; return [0, 1, 2].map(i => c[i] + R[i] * a * hx * t + Up[i] * b * hy + F[i] * d * hz * t); };
    const q = [P(-1, -1, -1), P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1), P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)];
    this.quad(q[4], q[5], q[6], q[7], col, m); this.quad(q[1], q[0], q[3], q[2], col, m); this.quad(q[5], q[1], q[2], q[6], col, m); this.quad(q[0], q[4], q[7], q[3], col, m); this.quad(q[7], q[6], q[2], q[3], col, m); this.quad(q[0], q[1], q[5], q[4], col, m);
  }
  // swept tube through points
  tube(pts, r, col, m, seg = 8) {
    let pr; for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let f = b.map((x, k) => x - a[k]); let l = Math.hypot(...f); f = f.map(x => x / l);
      let u = Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]; let s = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]]; l = Math.hypot(...s); s = s.map(x => x / l); u = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]];
      const rr = Array.isArray(r) ? r[i] : r, k0 = this.count; for (let j = 0; j <= seg; j++) { const t = j / seg * Math.PI * 2, c = Math.cos(t), d = Math.sin(t), n = [0, 1, 2].map(q => s[q] * c + u[q] * d); this.v(pts[i][0] + n[0] * rr, pts[i][1] + n[1] * rr, pts[i][2] + n[2] * rr, ...n, col, m); }
      if (i) for (let j = 0; j < seg; j++) this.i.push(pr + j, k0 + j, pr + j + 1, pr + j + 1, k0 + j, k0 + j + 1); pr = k0;
    }
  }
  add(g, M, col) { // merge another Geo through a Matrix4
    const k = this.count, v = new THREE.Vector3(), N = new THREE.Matrix3().getNormalMatrix(M); for (let i = 0; i < g.count; i++) { v.fromArray(g.p, i * 3).applyMatrix4(M); this.p.push(v.x, v.y, v.z); v.fromArray(g.n, i * 3).applyMatrix3(N).normalize(); this.n.push(v.x, v.y, v.z); for (let j = 0; j < 3; j++) { this.c.push(g.c[i * 3 + j] * (col ? col[j] : 1)); this.m.push(g.m[i * 3 + j]); } } for (const q of g.i) this.i.push(q + k);
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.m, 3)); g.setIndex(this.i.length && this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); return g;
  }
}
export const lin = (h, k = 1) => { const c = C(h); return [c.r * k, c.g * k, c.b * k]; };
// deterministic random
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
