// How light behaves in the camera-like picture (ULTRA in quality.js). GLSL that gfx.js puts into every material, and the values it needs; ultra.js fills them for each picture.
// Everything that is not the sun comes from the sky picture itself, so another sky (dusk, storm, a glowing one) lights the whole place by itself.
import * as THREE from '../vendor/three.module.min.js';

const M4 = THREE.Matrix4, V4 = THREE.Vector4;
export const ULTRA_U = {
  uSH: { value: Array.from({ length: 9 }, () => new THREE.Vector3(.4, .4, .4)) }, // light of the sky by direction, as nine numbers per colour
  uShN0: { value: null }, uShN1: { value: null }, uMN0: { value: new M4() }, uMN1: { value: new M4() }, uNear: { value: new V4(1, 1, 0, 0) }, // sharp shadow maps around the camera: metres across, twice; depth range; ready or not
  uGI: { value: null }, uGIz: { value: null }, uPrev: { value: null }, uPVP: { value: new M4() }, uGIon: { value: 0 }, uFrame: { value: 0 }, uCarWas: { value: new M4() }, uTexel: { value: 1 / 4096 }, // shade in corners and light thrown back by lit surfaces, taken from the picture before. uCarWas: from where a spot of the car is to where it was then
};
export const ULTRA_SHADOW = /* glsl */`
uniform vec3 uSH[9];uniform highp sampler2D uShN0,uShN1,uGI,uGIz,uPrev;uniform mat4 uMN0,uMN1,uPVP,uCarWas;uniform vec4 uNear;uniform float uGIon,uFrame,uTexel;
vec3 skyLight(vec3 n){return max(uSH[0]+uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x+uSH[4]*(n.x*n.y)+uSH[5]*(n.y*n.z)+uSH[6]*(3.*n.z*n.z-1.)+uSH[7]*(n.x*n.z)+uSH[8]*(n.x*n.x-n.y*n.y),0.);}
#ifdef IN_VS
float grain(){return .5;}
const int TAPS=5;
#else
float grain(){return fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*uFrame,vec2(.06711056,.00583715))));}
#ifdef SMALL
const int TAPS=8,RAYS=1;
#else
const int TAPS=14,RAYS=3;
#endif
#endif
float hidden(highp sampler2D t,vec3 s){return step(s.z,textureLod(t,s.xy,0.).r+.00001);}
vec2 disk(int i,float n,float a){float r=sqrt((float(i)+.5)/n),t=float(i)*2.399963+a;return r*vec2(cos(t),sin(t));}
// Sun shadow with a soft edge that widens the farther away the thing is that throws it. The edge is never narrower than the grain of the map, which would show as steps
float softSun(highp sampler2D t,vec3 s,float size,float range){
  float a=grain()*6.2832,z=0.,k=0.,g=1.35*uTexel,w=max(.35/size,g*1.2);for(int i=0;i<8;i++){float d=textureLod(t,s.xy+disk(i,8.,a)*w,0.).r;if(d<s.z){z+=d;k+=1.;}}
  if(k<.5)return 1.;float gap=(s.z-z/k)*range,r=max(clamp(gap*.011,.012,.5)/size,g),o=0.;for(int i=0;i<TAPS;i++)o+=hidden(t,s+vec3(disk(i,float(TAPS),a+1.)*r,0.));return o/float(TAPS);
}
float shadowS(vec3 wp,vec3 n){
  // how far to step off the surface: at least the width of the soft edge, or a sloping surface would shade itself. Between two maps the picture changes over bit by bit, not along a line
  float sl=1.-sat(dot(n,uSun)),j=grain(),g0=uNear.x*uTexel*1.35,g1=uNear.y*uTexel*1.35;
  if(uNear.w>0.){vec3 s=(uMN0*vec4(wp+n*max(.03+.05*sl,g0*(.5+.9*sl)),1.)).xyz,e=abs(s-.5);if(max(e.x,e.y)<mix(.41,.485,j))return softSun(uShN0,s-vec3(0.,0.,.03/uNear.z),uNear.x,uNear.z);
    s=(uMN1*vec4(wp+n*max(.10+.16*sl,g1*(.5+.9*sl)),1.)).xyz;e=abs(s-.5);if(max(e.x,e.y)<mix(.40,.485,j))return softSun(uShN1,s-vec3(0.,0.,.10/uNear.z),uNear.y,uNear.z);}
  vec3 s=(uMS*vec4(wp+n*(.2+.3*sl),1.)).xyz;if(s.x<0.||s.y<0.||s.x>1.||s.y>1.)return 1.;s.z-=.00035;
  float o=0.;for(int i=0;i<4;i++)o+=texture(uShS,s+vec3(disk(i,4.,j*6.2832)*1.5*uTexel,0.));return .25*o;
}
`;
export const ULTRA_LIGHT = /* glsl */`
// rgb: light thrown back by what stands around, a: how open this spot is, ct: shade from small things towards the sun
vec4 gMir=vec4(0.); // set before lit0: what a shiny surface mirrors instead of the sky, and how surely
// the car takes its shade along: on and near it, what counts is where the car was in the picture before, not where the ground was
vec3 before(vec3 p){vec3 d=p-uCar;vec2 q=max(abs(vec2(dot(d.xz,vec2(-uCarF.z,uCarF.x)),dot(d.xz,uCarF.xz)))-vec2(1.3,2.9),0.);float k=smoothstep(1.6,0.,length(q))*smoothstep(3.,1.5,abs(d.y));return k>0.?mix(p,(uCarWas*vec4(p,1.)).xyz,k):p;}
vec4 around(vec3 wp,out float ct){ct=1.;wp=before(wp);if(uGIon<.5)return vec4(0.,0.,0.,1.);vec4 q=uPVP*vec4(wp,1.);vec2 u=q.xy/q.w*.5+.5;if(q.w<.1||u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec4(0.,0.,0.,1.);
  vec2 z=textureLod(uGIz,u,0.).xy;float tl=.012+.0012*q.w,k=smoothstep(3.*tl,tl,abs(z.x/q.w-1.));vec4 g=textureLod(uGI,u,0.);
  if(k>.99){ // that shade was worked out at half size: look a little beside the spot, another way in every picture, so its squares melt together
    float a=grain()*6.2832;vec2 y=textureLod(uGIz,u+vec2(cos(a),sin(a))*.7/vec2(textureSize(uGIz,0)),0.).xy;ct=abs(y.x/q.w-1.)<tl?y.y:z.y;return g;}
  // something stood in front of this spot a moment ago, usually the car: take the light of the nearest spots that were seen
  vec4 s=g*k;float w=k,c=z.y*k;for(int i=0;i<12;i++){float r=.010+.0045*float(i),h=float(i)*2.4+grain()*6.28;vec2 e=u+r*vec2(cos(h)*.6,sin(h));vec2 y=textureLod(uGIz,e,0.).xy;float t=smoothstep(.12,.05,abs(y.x/q.w-1.))*(1.-k)/(r*r);s+=textureLod(uGI,e,0.)*t;c+=y.y*t;w+=t;}
  if(w<.02)return vec4(0.,0.,0.,1.);ct=c/w;return s/w;}
#ifndef IN_VS
// What a shiny surface mirrors, looked up in the picture before: follow the reflected ray until it goes behind something. a: how sure
vec4 screenMirror(vec3 p,vec3 r,float blur){if(uGIon<.5)return vec4(0.);float j=grain(),t=.25,s=.35,was=0.;for(int i=0;i<34;i++){float a=t+s*j;vec4 q=uPVP*vec4(p+r*a,1.);vec2 u=q.xy/q.w*.5+.5;if(q.w<.1||u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec4(0.);float z=textureLod(uGIz,u,0.).x,b=q.w-z;
   if(b>.02&&b<s*1.6+q.w*.03){float lo=was,hi=a;for(int k=0;k<5;k++){float m=.5*(lo+hi);vec4 e=uPVP*vec4(p+r*m,1.);vec2 w=e.xy/e.w*.5+.5;if(e.w>textureLod(uGIz,w,0.).x)hi=m;else lo=m;}q=uPVP*vec4(p+r*hi,1.);u=q.xy/q.w*.5+.5;vec2 e=smoothstep(vec2(0.),vec2(.08),min(u,1.-u));return vec4(min(textureLod(uPrev,u,0.).rgb,vec3(6.)),e.x*e.y);}
   was=a;t+=s;s*=1.17;}return vec4(0.);}
#endif
// alb linear, gl gloss 0..1, f0 reflectance, ao, sh sun visibility
vec3 lit0(vec3 alb,vec3 n,vec3 wp,float gl,float f0,float ao,float sh){
  vec3 v=normalize(cameraPosition-wp);float nl=sat(dot(n,uSun)),nv=max(dot(n,v),.03),ct;vec4 g=around(wp,ct);sh*=ct;float o=min(ao,g.a);
  vec3 a3=max(vec3(o),((o*(2.0404*alb-.3324)+(-4.7951*alb+.6417))*o+(2.7552*alb+.6903))*o); // light that reaches a corner by way of its own walls takes on their colour
  vec3 c=alb*(uSunCol*nl*sh+skyLight(n)*a3+g.rgb);
  float ro=clamp(1.-gl,.04,1.),a=ro*ro;vec3 r=reflect(-v,n);vec4 r4=ro*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(r4.x*r4.x,exp2(-9.28*nv))*r4.x+r4.y;vec2 ab=vec2(-1.04,1.04)*a4+r4.zw;
  vec3 en=mix(textureLod(uEnv,r,ro*(1.7-.7*ro)*7.).rgb,gMir.rgb,gMir.a);c+=en*max(f0*ab.x+ab.y,0.)*sat(pow(nv+o,exp2(-16.*a-1.))-1.+o);
  vec3 h=normalize(uSun+v);float nh=sat(dot(n,h)),d=nh*nh*(a*a-1.)+1.,D=a*a/(d*d+1e-6),V=.25/mix(nl*nv+.001,1.,a),F=f0+(1.-f0)*pow(1.-sat(dot(v,h)),5.);c+=uSunCol*nl*sh*min(D*V*F,40.);
  c+=alb*(lampLight(wp,n)+headLight(wp,n));vec3 cd=wp-uCar;c+=alb*uCarGlow*(6./(4.+dot(cd,cd)));
  return c;
}
`;
