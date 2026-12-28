// The picture as a camera would take it (ULTRA in quality.js, ?ultra=1): bright values are kept to the end, corners darken, lit things throw their colour on what is near them, edges are smoothed over several pictures, and a lens and film finish it.
// Same handling as Post in post.js, which it replaces.
import { THREE, Pass, U } from './gfx.js';
import { GRADE } from './post.js';
import { SMALL } from './quality.js';

const M4 = THREE.Matrix4, V2 = THREE.Vector2, V3 = THREE.Vector3;
const POS = 'uniform highp sampler2D z;uniform mat4 iv;uniform vec2 nf;float lz(float d){return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}vec3 vp(vec2 u,float d){vec4 p=iv*vec4(vec3(u,d)*2.-1.,1.);return p.xyz/p.w;}float dz(vec2 u){return textureLod(z,u,0.).r;}uniform float fr;float ign(vec2 p){return fract(52.9829189*fract(dot(p+5.588238*fr,vec2(.06711056,.00583715))));}\n';
export const LENS = { exp: { value: 1.08 }, dof: { value: 1 }, focus: { value: 7 }, grain: { value: 1 } };
const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = i / b | 0; } return r; };

const AIR = SMALL ? 12 : 22; // steps through the hazy air
export class UltraPost {
  constructor(r, w, h) {
    this.r = r; this.w = w; this.h = h; this.scale = 1; this.n = 0; const H = THREE.HalfFloatType, L = THREE.LinearFilter, N = THREE.NearestFilter;
    const d = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); d.minFilter = d.magFilter = N;
    this.scene = new THREE.WebGLRenderTarget(w, h, { samples: SMALL ? 0 : 4, type: H, minFilter: L, magFilter: L, generateMipmaps: false, depthTexture: d });
    const T = (w, h, f = L, o = {}) => new THREE.WebGLRenderTarget(Math.ceil(w), Math.ceil(h), { type: H, depthBuffer: false, minFilter: f, magFilter: f, generateMipmaps: false, ...o });
    this.zc = T(w / 2, h / 2, N, { format: THREE.RGFormat }); this.gi = [T(w / 2, h / 2), T(w / 2, h / 2)]; this.hist = [T(w, h), T(w, h)]; this.sharp = T(w, h);
    this.lv = [2, 4, 8, 16, 32, 64].map(k => T(w / k, h / k)); this.up = [2, 4, 8, 16, 32].map(k => T(w / k, h / k)); this.vol = [T(w / 2, h / 2), T(w / 2, h / 2)];
    const at = { z: { value: d }, iv: { value: new M4() }, nf: { value: new V2(.25, 7000) }, fr: U.uFrame }, px = { value: new V2(1 / w, 1 / h) }; this.at = at; this.pm = { value: new M4() }; this.sunV = { value: new V3() }; this.wv = { value: new M4() };
    // how far away each spot is, and whether something small and near stands between it and the sun
    this.zP = new Pass(POS + `uniform vec3 sun;uniform mat4 pm;void main(){float d=dz(vUv);vec3 p=vp(vUv,d);float far=-p.z,s=1.;if(d<1.&&far<90.){float L=.12+far*.018,j=ign(gl_FragCoord.xy);p-=p/far*far*.0015;for(int i=0;i<14;i++){vec3 q=p+sun*L*(float(i)+j+.3)/14.;vec4 c=pm*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)break;float b=-q.z-lz(dz(u));if(b>.002*far&&b<.10+.012*far){s=mix(.12,1.,smoothstep(.55,1.,(float(i)+j)/14.));break;}}s=mix(s,1.,smoothstep(50.,90.,far));}gl_FragColor=vec4(far,s,0.,1.);}`, { ...at, sun: this.sunV, pm: this.pm });
    // horizon search in three directions around every spot: open sky seen (a) and light coming from what blocks it (rgb)
    this.aoP = new Pass(POS + `uniform highp sampler2D zc;uniform sampler2D c;uniform vec2 px;uniform float pr;
      vec3 at(vec2 u){float f=textureLod(zc,u,0.).x;vec3 r=vp(u,.5);return r/-r.z*f;}
      void main(){vec3 P=at(vUv);float f=-P.z;if(f>400.){gl_FragColor=vec4(0.,0.,0.,1.);return;}vec2 e=px*2.;vec3 l=at(vUv-vec2(e.x,0.)),r=at(vUv+vec2(e.x,0.)),b=at(vUv-vec2(0.,e.y)),t=at(vUv+vec2(0.,e.y));
       vec3 X=abs(l.z-P.z)<abs(r.z-P.z)?P-l:r-P,Y=abs(b.z-P.z)<abs(t.z-P.z)?P-b:t-P,n=normalize(cross(X,Y)),V=normalize(-P);float R=1.6+f*.045,rad=clamp(R*pr/f,.01,.24),j=ign(gl_FragCoord.xy),j2=fract(j*7.13+.31);vec3 gi=vec3(0.);float ao=0.;const int S=${SMALL ? 2 : 3},K=${SMALL ? 5 : 7};
       for(int i=0;i<S;i++){float a=(float(i)+j)*3.14159/float(S);vec2 dr=vec2(cos(a),sin(a));vec3 D=vec3(dr,0.),ax=normalize(cross(D,V)),T=normalize(cross(V,ax)),pn=n-ax*dot(n,ax);float ln=length(pn)+1e-4,g=sign(dot(pn,T))*acos(clamp(dot(pn,V)/ln,-1.,1.));
        for(int s=0;s<2;s++){float sg=s==0?-1.:1.,hz=-1.;hz=cos(clamp(g+sg*1.5708,-1.5708,1.5708));hz=min(hz,.0)+(-0.);float h0=cos(g+sg*1.5708);float H=h0;
         for(int k=0;k<K;k++){float q=(float(k)+j2)/float(K);q=q*q+.006;vec2 u=vUv+dr*sg*q*rad*vec2(px.x/px.y,1.);if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)break;vec3 w=at(u)-P;float dl=length(w);vec3 wn=w/dl;float fall=sat2(1.-pow(dl/R,2.)),cs=mix(h0,dot(wn,V),fall);
          if(cs>H){vec3 col=min(textureLod(c,u,2.).rgb,vec3(4.));gi+=col*(cs-H)*max(dot(n,wn),0.)*ln*fall;H=cs;}}
         float h=sg*acos(clamp(H,-1.,1.));h=g+clamp(h-g,-1.5708,1.5708);ao+=ln*(cos(g)+2.*h*sin(g)-cos(2.*h-g))*.25;}}
       ao/=float(S);gl_FragColor=vec4(gi*(1.6/float(S)),clamp(ao,0.,1.));}`.replace(/sat2\(/g, 'clamp01(').replace('vec3 at(vec2 u)', 'float clamp01(float x){return clamp(x,0.,1.);}\n      vec3 at(vec2 u)'), { ...at, zc: { value: this.zc.texture }, c: { value: this.scene.texture }, px, pr: { value: 1 } });
    this.blP = new Pass('uniform sampler2D t,zc;uniform vec2 d;void main(){float z=textureLod(zc,vUv,0.).x,w=0.;vec4 s=vec4(0.);for(int i=-4;i<=4;i++){vec2 u=vUv+d*float(i);float q=textureLod(zc,u,0.).x,k=exp(-float(i*i)*.09-abs(q-z)/(z*.012+.02));s+=textureLod(t,u,0.)*k;w+=k;}gl_FragColor=s/w;}', { t: { value: null }, zc: { value: this.zc.texture }, d: { value: new V2() } });
    // sunlight caught by the air, with the shadows of trees and bridges in it
    this.volP = new Pass(POS + `uniform highp sampler2D s1;uniform mat4 m1,wv;uniform vec3 sun,sc;uniform float den;void main(){vec3 p=vp(vUv,min(dz(vUv),.99995));float L=min(length(p),120.);vec3 d=normalize(p);float j=ign(gl_FragCoord.xy),o=0.,c=dot(d,sun),ph=mix(.08,.0796*(1.-.55)/pow(1.55-1.48*c,1.5),.85);
      for(int i=0;i<${AIR};i++){float a=(float(i)+j)/${AIR}.,t=a*a*L;vec4 w=wv*vec4(d*t,1.);vec3 q=(m1*w).xyz;float v=1.;if(max(abs(q.x-.5),abs(q.y-.5))<.49)v=step(q.z-.0004,textureLod(s1,q.xy,0.).r);o+=v*2.*a*L/${AIR}.*exp(-max(w.y-6.,0.)*.03);}gl_FragColor=vec4(sc*o*ph*den,1.);}`, { ...at, s1: U.uShN1, m1: U.uMN1, wv: this.wv, sun: this.sunV, sc: U.uSunCol, den: { value: .0016 } });
    // smooths edges by adding up pictures that are each shifted by a part of a pixel
    this.taP = new Pass(POS + `uniform sampler2D c,hi;uniform mat4 wv,pv,carNow,carWas;uniform vec2 px,jit;uniform float on;vec3 k(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 uk(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.004);}
      void main(){vec4 m=vec4(0.),m2=vec4(0.),x=vec4(0.);float w=0.,dn=1.;vec2 du=vUv;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 o=vec2(i,j)*px;vec4 s=textureLod(c,vUv+o,0.);s.rgb=k(s.rgb);m+=s;m2+=s*s;float d=dz(vUv+o);if(d<dn){dn=d;du=vUv+o;}vec2 q=vec2(i,j)-jit;float g=exp(-2.29*dot(q,q));x+=s*g;w+=g;}
       x/=w;m/=9.;vec4 sd=sqrt(max(m2/9.-m*m,0.));vec4 p=wv*vec4(vp(vUv,dn),1.);vec3 l=(carNow*p).xyz;if(abs(l.x)<1.25&&abs(l.y)<.9&&abs(l.z)<2.8)p=carWas*vec4(l,1.);vec4 q=pv*vec4(p.xyz,1.);vec2 u=q.xy/q.w*.5+.5;
       if(on<.5||u.x<0.||u.y<0.||u.x>1.||u.y>1.){gl_FragColor=vec4(uk(x.rgb),x.a);return;}vec2 e=vec2(1.)/px,f=u*e-.5,fl=floor(f);f-=fl;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),wm=w1+w2,a=(fl-.5)*px,b=(fl+.5+w2/wm)*px,cc=(fl+2.5)*px;
       vec4 h=textureLod(hi,vec2(b.x,a.y),0.)*wm.x*w0.y+textureLod(hi,vec2(a.x,b.y),0.)*w0.x*wm.y+textureLod(hi,b,0.)*wm.x*wm.y+textureLod(hi,vec2(cc.x,b.y),0.)*w3.x*wm.y+textureLod(hi,vec2(b.x,cc.y),0.)*wm.x*w3.y;h/=wm.x*w0.y+w0.x*wm.y+wm.x*wm.y+w3.x*wm.y+wm.x*w3.y;h=max(h,0.);h.rgb=k(h.rgb);
       h=clamp(h,m-sd*1.35,m+sd*1.35);float mv=length((u-vUv)*e);vec4 o=mix(h,x,mix(.07,.16,min(mv*.1,1.)));gl_FragColor=vec4(uk(o.rgb),o.a);}`, { ...at, c: { value: this.scene.texture }, hi: { value: null }, wv: this.wv, pv: { value: new M4() }, carNow: { value: new M4() }, carWas: { value: new M4() }, px, jit: { value: new V2() }, on: { value: 0 } });
    // out of focus: only what is very near or far away, as with a wide lens that is set on the car
    this.dofP = new Pass(POS + `uniform sampler2D c,vo;uniform vec2 px;uniform float dof,focus;float coc(float f){return clamp(5.5*max(focus*.55/f-1.,0.)*dof,0.,9.);}
      void main(){float f=lz(dz(vUv)),r=coc(f);vec4 s=textureLod(c,vUv,0.);if(r>.6){float a=ign(gl_FragCoord.xy)*6.283,w=1.;s.rgb=min(s.rgb,vec3(14.));for(int i=0;i<26;i++){float q=sqrt((float(i)+.5)/26.),t=float(i)*2.39996+a;vec2 u=vUv+q*r*vec2(cos(t),sin(t))*px;float g=lz(dz(u)),k=g<f-.3?smoothstep(q*r-1.,q*r+1.,coc(g)):1.;s+=min(textureLod(c,u,0.),vec4(14.))*k;w+=k;}s/=w;}s.rgb+=textureLod(vo,vUv,0.).rgb;gl_FragColor=s;}`, { ...at, c: { value: null }, vo: { value: this.vol[0].texture }, px, dof: LENS.dof, focus: LENS.focus });
    this.first = new Pass('uniform sampler2D t;uniform vec2 px;void main(){vec4 s=vec4(0.);float w=0.;for(int i=0;i<4;i++){vec4 c=textureLod(t,vUv+(vec2(i&1,i>>1)*2.-1.)*px,0.);c.rgb=min(c.rgb,vec3(30.))+c.rgb*c.a*2.;float k=1./(1.+max(c.r,max(c.g,c.b)));s+=c*k;w+=k;}gl_FragColor=vec4(s.rgb/w,1.);}', { t: { value: null }, px });
    this.down = new Pass('uniform sampler2D t;uniform vec2 px;void main(){gl_FragColor=(texture2D(t,vUv)*4.+texture2D(t,vUv+px*vec2(-1,-1))+texture2D(t,vUv+px*vec2(1,-1))+texture2D(t,vUv+px*vec2(-1,1))+texture2D(t,vUv+px))*.125;}', { t: { value: null }, px: { value: new V2() } });
    this.upP = new Pass('uniform sampler2D t,b;uniform vec2 px;void main(){vec4 c=texture2D(t,vUv)*4.;c+=(texture2D(t,vUv+vec2(px.x,0))+texture2D(t,vUv-vec2(px.x,0))+texture2D(t,vUv+vec2(0,px.y))+texture2D(t,vUv-vec2(0,px.y)))*2.;c+=texture2D(t,vUv+px)+texture2D(t,vUv-px)+texture2D(t,vUv+px*vec2(1,-1))+texture2D(t,vUv+px*vec2(-1,1));gl_FragColor=mix(texture2D(b,vUv),c/16.,.62);}', { t: { value: null }, b: { value: null }, px: { value: new V2() } });
    this.u = { t: { value: this.sharp.texture }, b: { value: this.up[0].texture }, sc: { value: 1 }, blur: { value: 0 }, px, vp: { value: new V2(.5, .56) }, dim: { value: 0 }, soft: { value: 0 }, asp: { value: w / h }, flash: { value: 0 }, fr: U.uFrame, ...GRADE, exp: LENS.exp, grn: LENS.grain };
    this.comp = new Pass(/* glsl */`uniform sampler2D t,b;uniform float blur,dim,asp,flash,exp,fr,grn;uniform vec2 vp,px;uniform vec3 gs,gh,gk;
      // film curve after Troy Sobotka's AgX, as in three.js: strong light fades to white instead of turning into a pure colour
      vec3 film(vec3 c){c=mat3(.6274,.0691,.0164,.3293,.9195,.0880,.0433,.0113,.8956)*c;c=mat3(.856627153,.137318973,.111898213,.0951212405,.761241991,.0767994186,.0482516061,.101439036,.811302368)*c;c=clamp((log2(max(c,1e-10))+12.47393)/(4.026069+12.47393),0.,1.);
       vec3 x=c*c,q=x*x;c=15.5*q*x-40.14*q*c+31.96*q-6.868*x*c+.4298*x+.1191*c-.00232;
       float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.+.55*gk.y+.26));c=max(l*0.+mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.22+.45*(gk.x-1.)),0.);
       c=mat3(1.1271005818,-.1413297635,-.1413297635,-.1106066431,1.1578237022,-.1106066431,-.0164939387,-.0164939387,1.2519364066)*c;c=pow(max(c,0.),vec3(2.2));return clamp(mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187)*c,0.,1.);}
      float hsh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+fr*1.7)*43758.5453);}
      void main(){vec2 d=(vUv-vp)*vec2(asp,1.);float r=length(d);vec2 car=(vUv-vec2(.5,.3))*vec2(asp*.9,1.);float k=blur*1.35*smoothstep(.16,1.05,r)*smoothstep(.16,.36,length(car));vec2 cn=vUv-.5;vec2 ca=cn*dot(cn,cn)*.0022;vec3 c;
       if(k>.002){c=vec3(0.);vec2 q=(vp-vUv)*k;float j=hsh(gl_FragCoord.xy);for(int i=0;i<12;i++)c+=textureLod(t,vUv+q*(float(i)+j)/12.,0.).rgb;c/=12.;}
       else{c=vec3(textureLod(t,vUv+ca,0.).r,textureLod(t,vUv,0.).g,textureLod(t,vUv-ca,0.).b);vec3 s=(textureLod(t,vUv+vec2(px.x,0.),0.).rgb+textureLod(t,vUv-vec2(px.x,0.),0.).rgb+textureLod(t,vUv+vec2(0.,px.y),0.).rgb+textureLod(t,vUv-vec2(0.,px.y),0.).rgb)*.25;c=max(c+clamp((c-s)*.9,-.22*c-.01,.22*c+.01),0.);}
       c=mix(c,textureLod(b,vUv,0.).rgb,.055);float vg=1.-gk.z*.9*smoothstep(.35,1.25,length(cn*vec2(asp*.72,1.1)));c*=exp*vg;c=film(c);c=pow(c,vec3(1./2.2));
       float l=dot(c,vec3(.3,.59,.11));c*=mix(mix(vec3(1.),gs,.5),mix(vec3(1.),gh,.7),smoothstep(.04,.72,l));c+=(hsh(gl_FragCoord.xy)+hsh(gl_FragCoord.xy+7.)-1.)*.016*grn*(1.-.6*l);c=mix(c,vec3(.02,.03,.06),dim)+flash;gl_FragColor=vec4(c+(hsh(gl_FragCoord.yx)-.5)/255.,1.);}`, this.u);
    this.off = {}; this.was = new M4(); this.now = new M4(); this.cam = null; this.keep = [new M4(), new M4()];
  }
  begin(cam, car) {
    const { r, scene } = this; this.n++; U.uFrame.value = this.n % 64; this.cam = cam; scene.scissorTest = false; r.setRenderTarget(scene); r.clear(); if (!cam) return; if (car) { if (this.carM) U.uCarWas.value.copy(car.matrixWorld).invert().premultiply(this.carM); else U.uCarWas.value.identity(); }
    this.now.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()); this.keep[0].copy(cam.projectionMatrix); this.keep[1].copy(cam.projectionMatrixInverse);
    const i = this.n % 16 + 1, j = this.taP.u.jit.value.set(halton(i, 2) - .5, halton(i, 3) - .5); cam.projectionMatrix.elements[8] -= j.x * 2 / this.w; cam.projectionMatrix.elements[9] -= j.y * 2 / this.h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  // car: where it stands, so that its own movement can be followed from picture to picture
  end(target, car) {
    const { r, lv, up, cam, at, taP } = this, [A, B] = this.gi; let src = this.scene;
    if (cam) {
      at.iv.value.copy(cam.projectionMatrixInverse); at.nf.value.set(cam.near, cam.far); this.pm.value.copy(cam.projectionMatrix); this.wv.value.copy(cam.matrixWorld); this.sunV.value.copy(U.uSun.value).transformDirection(cam.matrixWorldInverse);
      const off = this.off; this.zP.render(r, this.zc); this.aoP.u.pr.value = cam.projectionMatrix.elements[5] * .5; this.aoP.render(r, A); const b = this.blP.u; b.t.value = A.texture; b.d.value.set(2 / this.w, 0); this.blP.render(r, B); b.t.value = B.texture; b.d.value.set(0, 2 / this.h); this.blP.render(r, A);
      if (U.uNear.value.w && !off.vol) { this.volP.render(r, this.vol[1]); b.t.value = this.vol[1].texture; b.d.value.set(2 / this.w, 0); this.blP.render(r, B); b.t.value = B.texture; b.d.value.set(0, 2 / this.h); this.blP.render(r, this.vol[0]); }
      const u = taP.u; u.carWas.value.copy(this.carM || this.now); if (car) { u.carNow.value.copy(car.matrixWorld).invert(); this.carM = (this.carM || new M4()).copy(car.matrixWorld); } u.pv.value.copy(this.was); u.hi.value = this.hist[0].texture; taP.render(r, this.hist[1]); this.hist.reverse(); u.on.value = off.taa ? 0 : 1;
      this.dofP.u.c.value = this.hist[0].texture; this.dofP.render(r, this.sharp); src = this.sharp;
      U.uGI.value = A.texture; U.uGIz.value = this.zc.texture; U.uPVP.value.copy(this.now); U.uPrev.value = this.hist[0].texture; U.uGIon.value = off.gi ? 0 : 1; this.was.copy(this.now); cam.projectionMatrix.copy(this.keep[0]); cam.projectionMatrixInverse.copy(this.keep[1]);
    } else { taP.u.on.value = 0; U.uGIon.value = 0; }
    this.u.t.value = src.texture; this.first.u.t.value = src.texture; this.first.render(r, lv[0]);
    for (let i = 1; i < 6; i++) { this.down.u.t.value = lv[i - 1].texture; this.down.u.px.value.set(1.5 / lv[i - 1].width, 1.5 / lv[i - 1].height); this.down.render(r, lv[i]); }
    let s = lv[5]; for (let i = 4; i >= 0; i--) { const u = this.upP.u; u.t.value = s.texture; u.b.value = lv[i].texture; u.px.value.set(1 / s.width, 1 / s.height); this.upP.render(r, up[i]); s = up[i]; }
    this.comp.render(r, target);
  }
}

// Two sharp shadow maps around the camera. What stands still is drawn into them again only after the camera has gone some way.
const HALF = SMALL ? [42, 120] : [42, 170], DEEP = 260, depth = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }), BIAS = new M4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
export class NearShadows {
  constructor(size = SMALL ? 2048 : 4096) {
    this.size = size; U.uTexel.value = 1 / size; this.rt = HALF.map(() => { const d = new THREE.DepthTexture(size, size, THREE.FloatType); d.minFilter = d.magFilter = THREE.NearestFilter; return new THREE.WebGLRenderTarget(size, size, { depthTexture: d, format: THREE.RedFormat, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); });
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, DEEP * 2); this.at = HALF.map(() => new V3(1e9, 0, 0)); this.sun = new V3();
  }
  reset() { this.at.forEach(a => a.setX(1e9)); }
  update(r, world, p, dir) {
    if (this.sun.distanceTo(U.uSun.value) > 1e-4) { this.sun.copy(U.uSun.value); this.reset(); } let done = false;
    HALF.forEach((h, i) => {
      const c = new V3().copy(p).addScaledVector(dir, h * .62); if (c.distanceTo(this.at[i]) < h * .22) return; this.at[i].copy(c); if (!done || SMALL) { done = true; world.all(SMALL ? c : p, SMALL ? h * 1.25 : 420); U.uShN0.value = U.uShN1.value = null; }
      const cam = this.cam; cam.left = cam.bottom = -h; cam.right = cam.top = h; cam.position.copy(c).addScaledVector(U.uSun.value, DEEP); cam.up.set(0, 1, 0); cam.lookAt(c); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const swap = [], hide = []; world.group.traverse(o => { if (!o.isMesh) return; if (o.userData.noShadow) { if (o.visible) { hide.push(o); o.visible = false; } return; } swap.push([o, o.material]); o.material = o.userData.shadow || depth; });
      r.setRenderTarget(this.rt[i]); r.clear(); r.render(world.group, cam); for (const [o, m] of swap) o.material = m; hide.forEach(o => { o.visible = true; });
      U['uMN' + i].value.copy(BIAS).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    });
    if (done) { r.setRenderTarget(null); U.uShN0.value = this.rt[0].depthTexture; U.uShN1.value = this.rt[1].depthTexture; U.uNear.value.set(HALF[0] * 2, HALF[1] * 2, DEEP * 2, 1); }
  }
}

// The light of a sky picture by direction, as nine numbers per colour. `pass` draws the picture unrolled; the ground throws back `floor` of what falls on it.
export function skyNumbers(r, pass, floor) {
  const W = 128, H = 32, rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), px = new Float32Array(W * H * 4); pass.render(r, rt); r.readRenderTargetPixels(rt, 0, 0, W, H, px); r.setRenderTarget(null); rt.dispose();
  const L = Array.from({ length: 9 }, () => [0, 0, 0]), up = [0, 0, 0], Y = (x, y, z) => [.282095, .488603 * y, .488603 * z, .488603 * x, 1.092548 * x * y, 1.092548 * y * z, .315392 * (3 * z * z - 1), 1.092548 * x * z, .546274 * (x * x - y * y)], put = (x, y, z, c, w) => Y(x, y, z).forEach((v, k) => { for (let q = 0; q < 3; q++) L[k][q] += v * c[q] * w; });
  const each = f => { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const e = (j + .5) / H * Math.PI / 2, a = (i + .5) / W * Math.PI * 2, w = Math.cos(e) * (Math.PI / 2 / H) * (Math.PI * 2 / W); f(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), (j * W + i) * 4, w); } };
  each((x, y, z, k, w) => { const c = [px[k], px[k + 1], px[k + 2]]; put(x, y, z, c, w); for (let q = 0; q < 3; q++) up[q] += c[q] * y * w / Math.PI; });
  const sun = U.uSunCol.value, s = Math.max(U.uSun.value.y, 0), g = floor.map((f, q) => f * (up[q] + sun.getComponent(q) * s)); each((x, y, z, k, w) => put(x, -y, z, g, w));
  const K = [.282095, ...Array(3).fill(.488603 * 2 / 3), 1.092548 / 4, 1.092548 / 4, .315392 / 4, 1.092548 / 4, .546274 / 4]; U.uSH.value.forEach((v, k) => v.set(...L[k].map(q => q * K[k]))); return { up, ground: g };
}
