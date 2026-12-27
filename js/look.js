// The new look's materials: photographed surfaces, scanned trees, lacquered car. Light, shadows and haze stay those of gfx.js.
import { mat, NOISE, Pass, THREE, U } from './gfx.js';
const PANO = /* glsl */`uniform sampler2D uPano;uniform float uPanoSun,uSunAz;
vec3 pano(vec3 d){vec2 q=vec2((atan(d.z,d.x)-uSunAz)/6.2831853+uPanoSun,asin(clamp(d.y,0.,1.))/1.5707963);vec3 c=min(textureLod(uPano,vec2(fract(q.x),clamp(q.y,.0006,.9994)),0.).rgb,vec3(.985));return c/(1.-c);}`;
export function skyDome(s) {
  const m = mat({ uniforms: s, vs: 'varying vec3 vD;void main(){vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.);vD=transpose(mat3(viewMatrix))*v.xyz;gl_Position=vec4(position.xy,1.,1.);}', depthWrite: false,
    fs: PANO + 'varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=pano(d);float sd=sat(dot(d,uSun));vec3 h=mix(uHaze,uHazeSun,pow(sat(dot(d,uSun)*.5+.5),6.)*.85);c=mix(c*vec3(.92,.98,1.04),h,.9*exp(-max(d.y,0.)*13.));gl_FragColor=vec4(enc(c),.25*pow(sd,90.));}' });
  m.depthFunc = THREE.LessEqualDepth; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 50; o.userData.noShadow = true; return o;
}
// The same sky as a cube with blurred copies, which is what everything shiny reflects.
export function skyEnv(r, s) {
  const env = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  const p = new Pass('uniform int uFace;uniform vec3 uHaze,uBounce;\n' + PANO + 'void main(){vec2 st=vUv*2.-1.;vec3 d;if(uFace==0)d=vec3(1,-st.y,-st.x);else if(uFace==1)d=vec3(-1,-st.y,st.x);else if(uFace==2)d=vec3(st.x,1,st.y);else if(uFace==3)d=vec3(st.x,-1,-st.y);else if(uFace==4)d=vec3(st.x,-st.y,1);else d=vec3(-st.x,-st.y,-1);d=normalize(d);vec3 c=mix(uBounce*.45,min(pano(d),vec3(12.)),smoothstep(-.02,.03,d.y));gl_FragColor=vec4(c,1.);}', { ...s, uFace: { value: 0 }, uHaze: U.uHaze, uBounce: U.uBounce });
  U.uEnv.value = null; for (let i = 0; i < 6; i++) { p.u.uFace.value = i; p.render(r, env, i); } r.setRenderTarget(null); U.uEnv.value = env.texture; return env;
}

const SURF = /* glsl */`uniform highp sampler2DArray uSurf,uSurfN;uniform vec4 uCarF;
vec3 col(vec2 u,float l){vec3 c=texture(uSurf,vec3(u,l)).rgb;return c*c;}
// soft shade under the car, which the sun's shadow map knows nothing about
float under(vec3 p){vec3 d=p-uCar;vec2 q=vec2(dot(d.xz,vec2(-uCarF.z,uCarF.x)),dot(d.xz,uCarF.xz));q=max(abs(q)-vec2(.72,1.75),0.);return mix(1.,.12+.88*smoothstep(0.,.75,length(q)),smoothstep(1.5,.6,abs(d.y)));}
`;
export const carF = { value: new THREE.Vector4(0, 0, -1, 0) };
// Tarmac with worn paint, kerbs in the bends and dirt gathering at the edges. aS: across, along, half width, how much of a bend.
export const roadMat = s => mat({ uniforms: { ...s, uCarF: carF }, vs: 'attribute vec4 aS;varying vec3 vW,vN;varying vec4 vS;void main(){vW=position;vN=normal;vS=aS;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: SURF + /* glsl */`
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
export const landMat = s => mat({ uniforms: { ...s, uCarF: carF }, vs: 'attribute float aG;varying float vG;varying vec3 vW,vN;void main(){vW=position;vN=normal;vG=aG;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: SURF + /* glsl */`
varying vec3 vW,vN;varying float vG;
void main(){vec3 n=normalize(vN);float dist=length(vW-cameraPosition);vec2 p=vW.xz;float far=smoothstep(25.,140.,dist);
 vec3 g1=col(p*.31,1.),g2=col(p.yx*.043+.4,1.),d1=col(p*.27,2.),mac=texture(uSurf,vec3(p*.0061,1.)).rgb,mc2=texture(uSurf,vec3(p.yx*.0017+.2,3.)).rgb;
 vec3 g=mix(g1,g2*1.02,.35+.45*far);float l=dot(g,vec3(.3,.55,.15));
 vec3 grass=l*mix(vec3(.60,.80,.36),vec3(1.0,.94,.50),sat((mac.r-.42)*2.6+(mc2.g-.36)*1.6))*.80;grass*=.50+1.15*mac.g;
 float wood=smoothstep(180.,420.,dist)*smoothstep(.40,.50,mac.g*.5+mc2.r*.5);grass=mix(grass,vec3(.045,.075,.032),wood*.75);float bare=sat(vG+(mc2.r-.52)*1.5+(l-.22)*.9-.18);vec3 c=mix(grass,d1*vec3(1.05,.98,.86),smoothstep(.25,.62,bare));
 float steep=smoothstep(.80,.62,n.y+(mac.g-.5)*.25);if(steep>0.){vec3 w=abs(n);w/=w.x+w.z+1e-3;vec3 r=w.x*col(vW.zy*.09,3.)+w.z*col(vW.xy*.09,3.);vec3 r2=w.x*col(vW.zy*.017,3.)+w.z*col(vW.xy*.017,3.);r=mix(r,r2*1.1,.35+.35*far);c=mix(c,r*vec3(.98,.95,.92),steep);}
 vec2 q=mix(texture(uSurfN,vec3(p*.31,1.)).rg,texture(uSurfN,vec3(p*.09,3.)).rg,steep)-.5;float k=(1.-far)*1.5;n=normalize(n+vec3(q.x,0.,-q.y)*k);
 float un=under(vW);vec3 o=lit(c,n,vW,.08,.02,un*(.72+.5*sat(l*3.)),shadowS(vW,normalize(vN))*shadowC(vW));gl_FragColor=vec4(enc(haze(o,vW)),0.);}` });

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
