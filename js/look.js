// The new look's materials: photographed surfaces, scanned trees, lacquered car. Light, shadows and haze stay those of gfx.js.
import { cv, mat, NOISE, Pass, THREE, U } from './gfx.js';
// the sky picture in use: weather.js swaps it
export const PANO_U = { uPano: { value: null }, uPanoSun: { value: 0 }, uSunAz: { value: 0 }, uPanoPow: { value: 1 } };
const PANO = /* glsl */`uniform sampler2D uPano;uniform float uPanoSun,uSunAz,uPanoPow;
vec3 pano(vec3 d){vec2 q=vec2((atan(d.z,d.x)-uSunAz)/6.2831853+uPanoSun,asin(clamp(d.y,0.,1.))/1.5707963);vec3 c=min(textureLod(uPano,vec2(fract(q.x),clamp(q.y,.0006,.9994)),0.).rgb,vec3(.985));return c/(1.-c)*uPanoPow;}`;
export function skyDome(s) {
  const m = mat({ uniforms: s, vs: 'varying vec3 vD;void main(){vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.);vD=transpose(mat3(viewMatrix))*v.xyz;gl_Position=vec4(position.xy,1.,1.);}', depthWrite: false,
    fs: PANO + 'varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=pano(d);float sd=sat(dot(d,uSun));vec3 h=mix(uHaze,uHazeSun,pow(sat(dot(d,uSun)*.5+.5),6.)*.85);float air=sat(.9*exp(-max(d.y,0.)*mix(13.,3.2,sat((uFog-.0006)*700.)))+uMist.x*120.*exp(-max(d.y,0.)*7.));c=mix(c*vec3(.92,.98,1.04),h,air);gl_FragColor=vec4(enc(c),.25*pow(sd,90.));}' });
  m.depthFunc = THREE.LessEqualDepth; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 50; o.userData.noShadow = true; return o;
}
// The same sky as a cube with blurred copies, which is what everything shiny reflects.
let env;
export function skyEnv(r, s) {
  env ??= new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  const p = new Pass('uniform int uFace;uniform vec3 uHaze,uBounce;\n' + PANO + 'void main(){vec2 st=vUv*2.-1.;vec3 d;if(uFace==0)d=vec3(1,-st.y,-st.x);else if(uFace==1)d=vec3(-1,-st.y,st.x);else if(uFace==2)d=vec3(st.x,1,st.y);else if(uFace==3)d=vec3(st.x,-1,-st.y);else if(uFace==4)d=vec3(st.x,-st.y,1);else d=vec3(-st.x,-st.y,-1);d=normalize(d);vec3 c=mix(uBounce*.45,min(pano(d),vec3(12.*uPanoPow)),smoothstep(-.02,.03,d.y));gl_FragColor=vec4(c,1.);}', { ...s, uFace: { value: 0 }, uHaze: U.uHaze, uBounce: U.uBounce });
  U.uEnv.value = null; for (let i = 0; i < 6; i++) { p.u.uFace.value = i; p.render(r, env, i); } r.setRenderTarget(null); U.uEnv.value = env.texture; return env;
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
vec2 rings(vec3 p,float dist){if(uRain<=0.||dist>38.)return vec2(0.);vec2 g=vec2(0.);for(int i=0;i<2;i++){vec2 q=p.xz*(1.9+float(i)*.9)+float(i)*3.7,c=floor(q),f=fract(q)-.5;float h=hash1(c+float(i)*17.),t=fract(uTime*1.25+h*7.);vec2 o=f-(vec2(fract(h*31.),fract(h*57.))-.5)*.5;float r=length(o)+1e-4;g+=o/r*sin((r-t*.42)*46.)*smoothstep(.09,0.,abs(r-t*.42))*(1.-t);}return g*.30*uRain*smoothstep(38.,18.,dist);}
// floodlights mirrored in a shiny surface: long streaks towards the viewer
vec3 streaks(vec3 p,vec3 r,float gl,float fr){if(uFlood<=0.)return vec3(0.);if(r.y>.24||r.y<.05)return vec3(0.);float k=11./r.y;float a=lampAt(vec3(p.x+r.x*k,p.y,p.z+r.z*k));return uLampCol*uFlood*pow(a,9.)*fr*gl*gl*1.6*smoothstep(.24,.10,r.y);}
`;
// The road in every surface: 0 tarmac, 1 dirt, 2 ice, 3 grass, 4 neon, 5 wood. aS: across, along, half width, surface. aK: how much of a bend. aL: how far up a tall wall, light of festive lamps.
export const courseMat = (s, th) => mat({ uniforms: { ...s, uAcc: { value: cv(th.accent) }, uAcc2: { value: cv(th.accent2) }, uWood: { value: new THREE.Vector3(...(th.wood || [1.9, 1.62, 1.35])) }, uDirt: { value: new THREE.Vector3(...(th.dirt || [1.25, 1.02, .84])) }, uTint: { value: new THREE.Vector3(...(th.turf || [.62, .86, .36])) } },
  vs: 'attribute vec4 aS;attribute float aK;attribute vec2 aL;varying vec2 vL;varying vec3 vW,vN;varying vec4 vS;varying float vK;flat out int vF;void main(){vW=position;vN=normal;vS=aS;vK=aK;vL=aL;vF=int(aS.w+.5);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: SURF + WATER + /* glsl */`
varying vec2 vL;varying vec3 vW,vN;varying vec4 vS;varying float vK;flat in int vF;uniform vec3 uAcc,uAcc2,uWood,uDirt,uTint;
float ln(float x,float c,float w){float f=fwidth(x)*.8+1e-4;return smoothstep(w+f,w-f,abs(x-c))*min(1.,w/f+.35);}
float ruts(float u,float s){float t=0.;for(int i=0;i<3;i++){float o=(float(i)-1.)*2.7+sin(s*.021+float(i)*2.)*1.3;t=max(t,max(exp(-pow((u-o-.86)/.36,2.)),exp(-pow((u-o+.86)/.36,2.))));}return t;}
void main(){float u=vS.x,s=vS.y,hw=vS.z,au=abs(u),edge=hw-au;vec3 gn=normalize(vN),n=gn;float dist=length(vW-cameraPosition);
 vec3 T=normalize(dFdx(vW)*dFdy(u)-dFdy(vW)*dFdx(u)+1e-7),R=normalize(cross(T,n));float bend=sign(vK)*smoothstep(.004,.013,abs(vK)),ab=abs(bend);
 vec3 big=texture(uSurf,vec3(vec2(u,s)*.021+.3,2.)).rgb,mid=texture(uSurf,vec3(vec2(u*.11,s*.017),0.)).rgb;float m=dot(big,vec3(1.))*.9;
 vec3 c;float gl=.2,f0=.036,glow=0.,soak=1.,bump=.55,grip=ruts(u,s);vec3 em=vec3(0.);vec3 q;float ny=0.;
 if(vF==0||vF==4){vec2 uv=vec2(u,s)/2.4;vec3 a=col(uv,0.);q=texture(uSurfN,vec3(uv,0.)).rgb;
  c=vec3(dot(a,vec3(.36,.36,.28)))*vec3(.97,1.,1.05)*1.36;c*=.80+.25*m;c*=.86+.75*(mid.g-.05);
  float line=u-1.6*sin(s*.013)-bend*2.6;float rub=exp(-pow(line/2.1,2.));float lane=max(exp(-pow((line-.85)/.42,2.)),exp(-pow((line+.85)/.42,2.)));c*=1.-.24*rub-.20*lane*(.35+.65*ab);
  float mk=smoothstep(.62,.9,texture(uSurf,vec3(vec2(u*.23,s*.0061),1.)).g*1.25)*ab;c*=1.-.35*mk;c*=1.-.45*sat(ln(au,hw*.34,.018)+ln(abs(fract(s/38.)-.5)*38.,0.,.022));
  gl=.30+.28*(1.-q.b)+.10*rub;float wear=smoothstep(.10,.34,dot(a,vec3(1.))*2.+.10*m);
  if(vF==0){float w=1.05,pl=ln(edge,w+.16,.085);c=mix(c,vec3(.62,.62,.60)*(.75+.25*wear),pl*(.70+.28*wear));
   float gr=smoothstep(1.7,.3,edge+.55*(m-.8)+.3*(a.r*6.-.5))*(1.-ab);c=mix(c,col(uv*1.3,2.)*uDirt*.8,gr*.7);gl=mix(gl,.12,gr);
   float kb=step(edge,w)*ab;if(kb>0.){float st=fract(s/3.),f=fwidth(s/3.)+1e-4,ww=smoothstep(0.,f,st)*smoothstep(.5+f,.5,st)+smoothstep(1.-f,1.,st);vec3 kc=mix(vec3(.60,.60,.585),vec3(.50,.022,.014),ww)*(.60+.55*m)*(.72+.45*wear);float rib=fract(s*3.2),rk=1./(1.+dist*.06);kc*=1.-.14*rk*(1.-smoothstep(0.,.25,rib));ny=(rib-.5)*.35*rk;c=mix(c,kc,kb);gl=mix(gl,.38,kb);}}
  else{ // night-club stretch: dark tarmac with light strips along the edge
   c*=vec3(.30,.32,.40);gl=max(gl,.58);f0=.045;vec3 a2=mix(uAcc,uAcc2,.5+.5*sin(s*.012));float e=ln(edge,.55,.10),e2=ln(edge,1.0,.03),ar=fract((s+au*.9)/18.-uTime*.9),fw=fwidth(s/18.)+.004,ch=smoothstep(0.,fw,ar)*smoothstep(.075+fw,.075,ar)*smoothstep(3.4,3.2,au);
   em=a2*(e*2.4+e2*1.3)+a2*.16*exp(-max(edge-.55,0.)*.9)+uAcc*ch*.75*exp(-au*.12);glow=sat(e*.7+e2*.3+ch*.25);}}
 else if(vF==1){vec2 uv=vec2(u,s)/2.9;vec3 a=col(uv,2.),b=col(uv.yx*.31+.2,4.);q=texture(uSurfN,vec3(uv,2.)).rgb;float l=dot(a,vec3(.4,.4,.2));c=mix(a*1.15,vec3(l)*vec3(1.35,1.02,.74),.45)*uDirt*(.62+.55*m);
  c=mix(c,b*uDirt*.62,.40*sat((m-.75)*2.));float loose=smoothstep(2.8,.4,edge+(m-.8)*3.);c*=1.-grip*.30*(1.-loose);c=mix(c,c*1.28+.012,loose*.6);gl=.10+.14*grip;bump=1.25;ny=(q.g-.5)*.4;f0=.025;}
 else if(vF==2){vec2 uv=vec2(u,s)/6.5;vec3 a=col(uv,7.),b=col(uv*.37+.4,7.);q=texture(uSurfN,vec3(uv,7.)).rgb;float crack=sat(dot(a,vec3(1.1))-.10);c=mix(vec3(.10,.23,.31),vec3(.44,.60,.68),sat(crack*1.1+dot(b,vec3(.55))))*(.8+.3*m);
  float scr=texture(uSurf,vec3(vec2(u*.9,s*.021),6.)).r;c=mix(c,vec3(.62,.72,.78),.30*smoothstep(.60,.72,scr)*(.4+.6*grip));gl=.90-.25*smoothstep(.60,.72,scr);f0=.045;bump=.18;soak=0.;
  float sn=smoothstep(3.6,.8,edge+(m-.8)*3.5);vec3 w=col(vec2(u,s)/3.1,6.);c=mix(c,w*1.65*vec3(.95,1.,1.07),sn);gl=mix(gl,.22,sn);bump=mix(bump,.7,sn);q=mix(q,texture(uSurfN,vec3(vec2(u,s)/3.1,6.)).rgb,sn);
  float ln2=ln(abs(fract(s/24.)-.5)*24.,0.,.13)*(1.-sn);c=mix(c,vec3(.36,.05,.04),ln2*.55);}
 else if(vF==3){vec2 uv=vec2(u,s)*.31;vec3 a=col(uv,1.),b=col(uv.yx*.14+.4,1.);q=texture(uSurfN,vec3(uv,1.)).rgb;float l=dot(mix(a,b,.35),vec3(.3,.55,.15)),f=fwidth(s/16.)+1e-3,st=smoothstep(.25-f,.25+f,abs(fract(s/16.)-.5));
  c=l*uTint*mix(.92,1.25,st)*(.70+.40*m);float wear=sat(exp(-pow(u/3.6,2.))*1.1*sat(m*1.6-.75)+grip*.45*sat(m*1.5-.5));c=mix(c,col(uv*.9,2.)*uDirt*.75,wear*.85);float pl=ln(edge,1.15,.11);c=mix(c,vec3(.60)*(.55+l*2.6),pl*.85);gl=.10;bump=1.1;f0=.025;}
 else{vec2 uv=vec2(u,s)/2.6;vec3 a=col(uv,5.);q=texture(uSurfN,vec3(uv,5.)).rgb;float row=floor(s/2.6*13.),id=hash1(vec2(row,floor(u/3.1+.37*mod(row,3.))));c=a*uWood*(.72+.60*id)*(.78+.30*m);c*=1.-.16*grip;gl=.18+.30*(1.-q.b);bump=.9*sat(1.6-dist*.02);f0=.035;float pl=ln(edge,.75,.14);c=mix(c,uAcc*(.35+a.g*2.6),pl*.82);
  float lp=vL.x;if(lp>0.){float st=fract(s/12.+lp*.9),f=fwidth(s/12.)+.004,w=smoothstep(.25-f,.25+f,abs(st-.5));float b=ln(lp,.36,.012)+ln(lp,.97,.02),bd=ln(lp,.68,.05);c=mix(c,vec3(.66)*(.45+a.g*3.2),sat(b)*.8);c=mix(c,mix(vec3(.64),uAcc,w)*(.45+a.g*3.2),bd*.85);}}
 vec2 nn=vec2((q.r-.5)*2.,(q.g-.5)*2.)*bump*.55/(1.+dist*.03)+vec2(0.,ny);
 // wet: darker and shinier, with puddles where the road lies flat
 float pd=0.;if(uWet>0.&&soak>0.){pd=puddle(vW,gn,vF==1||vF==3?1.:.5+.5*grip)*(vF==3?.45:1.)*(vF==5?.6:1.);float w=uWet*(vF==1||vF==3?.65:1.);c*=1.-.42*w;gl=mix(gl,vF==1||vF==3?.50:.80,w);f0=max(f0,.03);nn*=1.-.45*w;c*=1.-.5*pd;gl=mix(gl,.97,pd);nn=mix(nn,rings(vW,dist),pd);}
 if(uSnow>0.&&vF!=2){float lay=uSnow*sat(smoothstep(4.2,.4,edge+(m-.8)*4.)+.62*sat((m-.62)*2.2)*(1.-.75*grip))*smoothstep(.55,.85,gn.y);if(vF==4)lay*=.5;vec3 w=col(vec2(u,s)/3.1,6.)*1.6*vec3(.96,1.,1.06);c=mix(c,w,lay);gl=mix(gl,.22,lay);em*=1.-lay;}
 n=normalize(n+R*nn.x+T*nn.y);float un=under(vW),ao=vF==4||vF==2?1.:mix(.78,1.,smoothstep(0.,1.2,edge));
 vec3 o=lit0(c,n,vW,gl,f0,un*ao,shadowS(vW,gn)*shadowC(vW)*mix(.4,1.,un))+em+c*vec3(1.5,.92,.42)*vL.y;
 if(gl>.45){vec3 v=normalize(cameraPosition-vW),r=reflect(-v,normalize(mix(gn,n,.5)));o+=streaks(vW,r,gl,f0+(1.-f0)*pow(1.-sat(dot(n,v)),5.));}
 gl_FragColor=vec4(enc(haze(o,vW)),glow);}` });

// The land. aN: metres to the nearest road edge. A theme's `ground` sets the two tints of what grows there, which picture it is and how much bare earth shows.
export const groundMat = (s, th) => { const g = th.ground || {}; return mat({ uniforms: { ...s, uT0: { value: new THREE.Vector3(...(g.t0 || [.60, .80, .36])) }, uT1: { value: new THREE.Vector3(...(g.t1 || [1, .94, .50])) }, uRk: { value: new THREE.Vector3(...(g.rock || [.98, .95, .92])) }, uEarth: { value: new THREE.Vector3(...(g.earth || [1.05, .98, .86])) }, uCfg: { value: new THREE.Vector4(g.layer ?? 1, g.bare ?? 0, g.woods ?? .75, th.snow ? 1 : 0) } },
  vs: 'attribute float aN;varying float vR;varying vec3 vW,vN;void main(){vW=position;vN=normal;vR=aN;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: SURF + WATER + /* glsl */`
varying vec3 vW,vN;varying float vR;uniform vec3 uT0,uT1,uRk,uEarth;uniform vec4 uCfg;
void main(){vec3 gn=normalize(vN),n=gn;float dist=length(vW-cameraPosition);vec2 p=vW.xz;float far=smoothstep(25.,140.,dist),L=uCfg.x;
 vec3 g1=col(p*.31,L),g2=col(p.yx*.043+.4,L),d1=col(p*.27,2.),mac=texture(uSurf,vec3(p*.0061,1.)).rgb,mc2=texture(uSurf,vec3(p.yx*.0017+.2,3.)).rgb;
 vec3 g=mix(g1,g2*1.02,.35+.45*far);float l=dot(g,vec3(.3,.55,.15));
 vec3 grass=l*mix(uT0,uT1,sat((mac.r-.42)*2.6+(mc2.g-.36)*1.6))*.80;grass*=.50+1.15*mac.g;
 float wood=smoothstep(260.,620.,dist)*smoothstep(.40,.50,mac.g*.5+mc2.r*.5);grass=mix(grass,vec3(.045,.075,.032),wood*uCfg.z);
 float verge=.85*smoothstep(3.2,.2,vR);float bare=sat(verge+uCfg.y+(mc2.r-.52)*1.5+(l-.22)*.9-.18);vec3 c=mix(grass,d1*uEarth,smoothstep(.25,.62,bare));
 float steep=smoothstep(.80,.62,gn.y+(mac.g-.5)*.25);if(steep>0.){vec3 w=abs(gn);w/=w.x+w.z+1e-3;vec3 r=w.x*col(vW.zy*.09,3.)+w.z*col(vW.xy*.09,3.);vec3 r2=w.x*col(vW.zy*.017,3.)+w.z*col(vW.xy*.017,3.);r=mix(r,r2*1.1,.35+.35*far);c=mix(c,r*uRk,steep);}
 float beach=smoothstep(3.3,1.7,vW.y+(mac.g-.45)*4.)*(1.-steep*.7);if(beach>0.){vec3 sd=mix(col(p*.23,4.),col(p.yx*.037,4.),.4*far+.2);c=mix(c,sd*vec3(1.5,1.36,1.12),beach);c*=mix(1.,.55,smoothstep(.75,.1,vW.y));}
 vec2 q=mix(texture(uSurfN,vec3(p*.31,L)).rg,texture(uSurfN,vec3(p*.09,3.)).rg,steep)-.5;q*=(1.-far)*1.5;float gl=.08,f0=.02,un=under(vW),ao=un*(.72+.5*sat(l*3.))*mix(.6,1.,smoothstep(-7.,1.,vR));
 if(uWet>0.){float pd=puddle(vW,gn,.35)*(1.-steep)*(1.-far)*(.35+.65*smoothstep(.25,.62,bare));c*=1.-.32*uWet;gl=mix(.08,.42,uWet);c*=1.-.45*pd;gl=mix(gl,.96,pd);f0=mix(f0,.03,pd);q=mix(q,rings(vW,dist),pd);}
 float sn=uSnow*smoothstep(.50,.78,gn.y+(mac.g-.45)*.7)*mix(1.,.45,verge)*smoothstep(.2,1.4,vW.y);if(sn>0.){vec3 w=mix(col(p*.23,6.),col(p.yx*.041,6.),.35+.4*far)*1.72*vec3(.96,1.,1.05);w*=.86+.28*mac.g;w=mix(w,vec3(.10,.14,.13),wood*uCfg.z*.7);c=mix(c,w,sn);gl=mix(gl,.20,sn);q=mix(q,(texture(uSurfN,vec3(p*.23,6.)).rg-.5)*(1.-far)*1.1,sn);}
 n=normalize(n+vec3(q.x,0.,-q.y));vec3 o=lit0(c,n,vW,gl,f0,ao,shadowS(vW,gn)*shadowC(vW));gl_FragColor=vec4(enc(haze(o,vW)),0.);}` }); };

const TREE_VS = /* glsl */`attribute float aAo;varying vec2 vU;varying vec3 vW,vN,vC;varying float vA;uniform float uTime;
void main(){vec4 p=instanceMatrix*vec4(position,1.);vec3 o=instanceMatrix[3].xyz;float k=smoothstep(1.,9.,position.y);p.x+=k*(.05*sin(uTime*1.1+o.x)+.025*sin(uTime*3.1+position.x*1.7+position.z));p.z+=k*.035*sin(uTime*1.3+o.z);
 vW=p.xyz;vN=normalize(mat3(instanceMatrix)*normal);vU=uv;vA=aAo;
 #ifdef USE_INSTANCING_COLOR
 vC=instanceColor;
 #else
 vC=vec3(1.);
 #endif
 gl_Position=projectionMatrix*viewMatrix*p;}`;
export function leafMat(t) {
  const m = mat({ uniforms: { uCards: { value: t.cards } }, side: THREE.DoubleSide, vs: TREE_VS, fs: /* glsl */`uniform sampler2D uCards;varying vec2 vU;varying vec3 vW,vN,vC;varying float vA;
  void main(){vec4 t=texture2D(uCards,vU,-.6);vec2 dx=dFdx(vU)*2048.,dy=dFdy(vU)*2048.;float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));float a=t.a*(1.+lod*.20);a=sat((a-.42)/max(fwidth(a),.08)+.5);if(a<.04)discard;
   vec3 c=t.rgb*t.rgb;float leaf=smoothstep(-.02,.03,c.g-c.r*.93);c=mix(c,c*vC*vec3(.60,.82,.80),leaf);vec3 n=normalize(vN),v=normalize(vW-cameraPosition);float sh=shadowS(vW,n);
   vec3 o=lit(c,n,vW,.12,.03,vA,sh*mix(.55,1.,vA));o+=c*vec3(.95,1.1,.35)*uSunCol*(.10+.55*pow(sat(dot(v,uSun)),3.))*sh*vA*leaf;gl_FragColor=vec4(enc(haze(o,vW)),a);}` });
  // the picture's alpha says how much of the pixel a leaf covers; what is written is 0, because alpha in the scene means glow
  Object.assign(m, { alphaToCoverage: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor }); return m;
}
export const leafShadow = t => new THREE.ShaderMaterial({ uniforms: { uCards: { value: t.cards } }, side: THREE.DoubleSide, colorWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D uCards;varying vec2 vU;void main(){if(texture2D(uCards,vU).a<.4)discard;gl_FragColor=vec4(1.);}' });
export const barkMat = t => mat({ uniforms: { uBark: { value: t.bark } }, vs: TREE_VS, fs: 'uniform sampler2D uBark;varying vec2 vU;varying vec3 vW,vN,vC;varying float vA;void main(){vec3 c=texture2D(uBark,vU).rgb;c*=c*1.15;vec3 n=normalize(vN);gl_FragColor=vec4(enc(haze(lit(c,n,vW,.12,.03,vA,shadowS(vW,n)),vW)),0.);}' });

// Paint under clear lacquer. The livery picture is looked up from above, or from the side where the panel faces sideways.
const LACQUER = /* glsl */`
vec3 coat(vec3 alb,vec3 n,float gl,float f0,float ao,float sh,float metal){vec3 v=normalize(cameraPosition-vW);float nl=sat(dot(n,uSun)),nv=sat(dot(n,v));vec3 r=reflect(-v,n),h=normalize(uSun+v);
 vec3 c=alb*(1.-.6*metal)*(uSunCol*nl*sh+ambient(n)*ao);float fr=f0+(max(gl*gl,f0)-f0)*pow(1.-nv,5.);vec3 e=textureLod(uEnv,r,(1.-gl)*6.5).rgb;float gnd=smoothstep(.05,-.08,r.y);e=mix(e,uBounce*.35+vec3(.02),gnd);e*=mix(.35,1.,ao);
 vec3 tint=mix(vec3(1.),alb*1.6,metal);c+=e*fr*tint*mix(1.25,1.,metal);float nh=sat(dot(n,h));c+=uSunCol*sh*nl*tint*(pow(nh,40.+1400.*gl*gl*gl)*(.2+9.*gl*gl*gl)*max(fr,.03)*4.+.05*pow(nh,24.)*gl);return c;}`;
export const paintMat = c => { const k = c.map, M = (a, b) => (a / k.size[b]).toFixed(6); return mat({ uniforms: { uLiv: { value: c.livery } }, vs: 'attribute float aAo,aBare;varying vec3 vW,vN,vL,vO;varying float vA,vB;void main(){vB=aBare;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;vO=normal;vL=position;vA=aAo;gl_Position=projectionMatrix*viewMatrix*w;}', fs: /* glsl */`
uniform sampler2D uLiv;varying vec3 vW,vN,vL,vO;varying float vA,vB;${LACQUER}
void main(){float x=(vL.z-(${k.z0.toFixed(4)}))*${M(k.px, 0)};vec2 a=vec2(x,1.-(vL.x*${M(k.px, 1)}+${M(k.top / 2, 1)})),b=vec2(x,1.-((${k.y1.toFixed(3)}-vL.y)*${M(k.px, 1)}+${M(k.top, 1)}+(vL.x<0.?${M(k.side, 1)}:0.)));
 vec2 dx=vec2(length(vec2(dFdx(x),dFdy(x))),0.),dy=vec2(0.,dx.x);vec4 t=textureGrad(uLiv,abs(normalize(vO).x)>.60?b:a,dx,dy);vec3 c=t.rgb*t.rgb*(.3*t.rgb+.7);c*=mix(1.,.60,sat((c.r-max(c.g,c.b))*4.));float w1=distance(vL.yz,vec2(-.13,-1.42))-.441,w2=distance(vL.yz,vec2(-.13,1.30))-.451,wl=min(w1,w2);float bare=max(smoothstep(.45,.55,vB),smoothstep(.0015,-.0015,wl)*step(.57,abs(vL.x)));c=mix(c,vec3(.011,.012,.014),bare);t.a=mix(t.a,0.,bare);
 vec3 n=normalize(vN);
 float sh=shadowS(vW,n)*shadowC(vW+n*.03);gl_FragColor=vec4(enc(haze(coat(c,n,mix(.45,.985,t.a),mix(.03,.055,t.a),vA,sh,0.),vW)),0.);}` }); };
export const trimMat = () => mat({ vertexColors: true, vs: 'attribute vec3 aMat;varying vec3 vW,vN,vC,vM;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;vC=color;vM=aMat;gl_Position=projectionMatrix*viewMatrix*w;}', fs: `varying vec3 vW,vN,vC,vM;${LACQUER}
void main(){vec3 n=normalize(vN);float sh=shadowS(vW,n)*shadowC(vW+n*.03);vec3 c=coat(vC,n,vM.x,vM.y,.75,sh,step(.2,vM.y));c+=vC*vM.z*3.2;gl_FragColor=vec4(enc(haze(c,vW)),vM.z*.75);}` });
export function newCar(c) {
  const root = new THREE.Group(), body = new THREE.Mesh(c.body, paintMat(c)), T = trimMat(), wheels = [[-.87, -1.42], [.87, -1.42], [-.91, 1.3], [.91, 1.3]].map(([x, z]) => { const h = new THREE.Group(), m = new THREE.Mesh(c.wheel, T); if (x < 0) m.rotation.y = Math.PI; if (z > 0) m.scale.set(1.08, 1.04, 1.04); h.position.set(x, -.13, z); h.add(m); root.add(h); return { h, m }; });
  root.add(body, new THREE.Mesh(c.trim, T)); root.traverse(o => { o.frustumCulled = false; o.renderOrder = 1; }); return { root, wheels, body };
}
export { NOISE };
