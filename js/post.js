// Scene target (4x MSAA) -> bloom -> composite. The scene's alpha channel says how much each pixel glows.
import { THREE, Pass, U } from './gfx.js';
import { LITE } from './quality.js';
// The colour treatment of the finished picture. weather.js sets it: gs and gh tint the dark and the bright parts, gk is saturation, contrast, darkening towards the corners.
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PLAIN = { dark: [1, 1, 1], light: [1, 1, 1], sat: 1, con: .18, vig: .26 };
export const GRADE = { gs: { value: V3(1, 1, 1) }, gh: { value: V3(1, 1, 1) }, gk: { value: V3(1, .18, .26) } };
export function setGrade(g = {}) { const q = { ...PLAIN, ...g }; GRADE.gs.value.set(...q.dark); GRADE.gh.value.set(...q.light); GRADE.gk.value.set(q.sat, q.con, q.vig); }
// Sun shafts: where the sun stands in the picture and how strong they are. aimSun() runs once per picture that has a sky, and end() uses it up.
const SUN = { value: new THREE.Vector3(.5, .5, 0) }, _s = new THREE.Vector3(); let shafts = 0;
export const setShafts = k => { shafts = k || 0; };
export function aimSun(cam) {
  SUN.value.z = 0; if (LITE || !shafts || !cam) return; _s.copy(U.uSun.value).transformDirection(cam.matrixWorldInverse); if (_s.z > -.15) return;
  _s.multiplyScalar(100).applyMatrix4(cam.projectionMatrix); const x = _s.x * .5 + .5, y = _s.y * .5 + .5, off = Math.max(Math.abs(x - .5), Math.abs(y - .5)) - .5; SUN.value.set(x, y, shafts * Math.max(0, Math.min(1, 1 - off / .22)));
}
export class Post {
  constructor(r, w, h) {
    this.r = r; this.w = w; this.h = h; this.scale = 1;
    this.scene = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.lv = [4, 8, 16, 32].map(d => new THREE.WebGLRenderTarget(Math.ceil(w / d), Math.ceil(h / d), o)); this.up = [4, 8, 16].map(d => new THREE.WebGLRenderTarget(Math.ceil(w / d), Math.ceil(h / d), o));
    this.first = new Pass('uniform sampler2D t;uniform vec2 px;uniform float sc;vec4 s(vec2 o){vec4 c=texture2D(t,min(vUv*sc+o*px,vec2(sc)-px));return vec4(pow(c.rgb,vec3(2.2))*c.a,1.);}void main(){gl_FragColor=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.25;}', { t: { value: null }, px: { value: new THREE.Vector2(1 / w, 1 / h) }, sc: { value: 1 } });
    this.down = new Pass('uniform sampler2D t;uniform vec2 px;void main(){gl_FragColor=(texture2D(t,vUv)*4.+texture2D(t,vUv+px*vec2(-1,-1))+texture2D(t,vUv+px*vec2(1,-1))+texture2D(t,vUv+px*vec2(-1,1))+texture2D(t,vUv+px))*.125;}', { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.upP = new Pass('uniform sampler2D t,b;uniform vec2 px;void main(){vec4 c=texture2D(t,vUv)*4.;c+=(texture2D(t,vUv+vec2(px.x,0))+texture2D(t,vUv-vec2(px.x,0))+texture2D(t,vUv+vec2(0,px.y))+texture2D(t,vUv-vec2(0,px.y)))*2.;c+=texture2D(t,vUv+px)+texture2D(t,vUv-px)+texture2D(t,vUv+px*vec2(1,-1))+texture2D(t,vUv+px*vec2(-1,1));gl_FragColor=texture2D(b,vUv)+c/16.*.95;}', { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } });
    this.ray = LITE ? null : new THREE.WebGLRenderTarget(Math.ceil(w / 8), Math.ceil(h / 8), o); // the glow of the sun smeared away from it; whatever stands in front leaves a dark streak
    this.rayP = LITE ? null : new Pass('uniform sampler2D t;uniform vec3 sun;uniform float asp;void main(){vec2 d=(sun.xy-vUv)*.94;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),l=length(d*vec2(asp,1.));vec3 c=vec3(0.);for(int i=0;i<14;i++){vec2 q=vUv+d*(float(i)+j)/14.;vec2 e=(q-sun.xy)*vec2(asp,1.);c+=min(texture2D(t,q).rgb,vec3(.6))*smoothstep(.42,.05,length(e));}gl_FragColor=vec4(c/14.*smoothstep(1.25,.1,l),1.);}', { t: { value: this.lv[0].texture }, sun: SUN, asp: { value: w / h } });
    this.u = { rays: { value: this.ray?.texture }, sun: SUN, t: { value: this.scene.texture }, b: { value: this.up[0].texture }, sc: { value: 1 }, blur: { value: 0 }, px: { value: new THREE.Vector2(1 / w, 1 / h) }, vp: { value: new THREE.Vector2(.5, .56) }, dim: { value: 0 }, soft: { value: 0 }, asp: { value: w / h }, flash: { value: 0 }, ...GRADE };
    this.comp = new Pass(/* glsl */`uniform sampler2D t,b;uniform float sc,blur,dim,soft,asp,flash;uniform vec2 vp,px;uniform vec3 gs,gh,gk,sun;uniform sampler2D rays;
      void main(){vec2 d=(vUv-vp)*vec2(asp,1.);float r=length(d);vec3 c;vec2 car=(vUv-vec2(.5,.3))*vec2(asp*.9,1.);float k=blur*smoothstep(.22,1.05,r)*smoothstep(.16,.36,length(car));
       if(k>.002){c=vec3(0.);vec2 q=(vp-vUv)*k;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);for(int i=0;i<6;i++)c+=texture2D(t,(vUv+q*(float(i)+j)/6.)*sc).rgb;c/=6.;}else{c=texture2D(t,vUv*sc).rgb;
#ifdef LITE
        vec2 e=px*.8;vec3 q=(texture2D(t,vUv*sc+vec2(e.x,0.)).rgb+texture2D(t,vUv*sc-vec2(e.x,0.)).rgb+texture2D(t,vUv*sc+vec2(0.,e.y)).rgb+texture2D(t,vUv*sc-vec2(0.,e.y)).rgb)*.25;c=clamp(c+clamp((c-q)*.55,-.07,.07),0.,1.); // a phone's picture is stretched to a finer screen: bring the edges back
#endif
       }
       vec3 bl=texture2D(b,vUv).rgb;if(soft>0.)c=mix(c,pow(max(bl*.0+c,0.),vec3(1.)),1.);
       c=pow(c,vec3(2.2));c+=bl*.62;
#ifndef LITE
       if(sun.z>0.)c+=texture2D(rays,vUv).rgb*sun.z;
#endif
       c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c*=mix(gs,gh,smoothstep(.04,.72,l));c=max(mix(vec3(dot(c,vec3(.3,.59,.11))),c,gk.x),0.);c=min(c,1.);c=mix(c,c*c*(3.-2.*c),gk.y);
       c*=1.-gk.z*smoothstep(.55,1.25,length((vUv-.5)*vec2(asp*.72,1.1)));c=mix(c,vec3(.02,.03,.06),dim);c+=flash;c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;gl_FragColor=vec4(c,1.);}`, this.u);
  }
  begin() { const { r, scene, w, h, scale } = this; scene.viewport.set(0, 0, Math.round(w * scale), Math.round(h * scale)); scene.scissor.copy(scene.viewport); scene.scissorTest = scale < 1; r.setRenderTarget(scene); r.clear(); }
  end(target) {
    const { r, lv, up, scale } = this, f = this.first.u; f.t.value = this.scene.texture; f.sc.value = scale; this.first.render(r, lv[0]);
    for (let i = 1; i < 4; i++) { this.down.u.t.value = lv[i - 1].texture; this.down.u.px.value.set(1.5 / lv[i - 1].width, 1.5 / lv[i - 1].height); this.down.render(r, lv[i]); }
    let src = lv[3]; for (let i = 2; i >= 0; i--) { const u = this.upP.u; u.t.value = src.texture; u.b.value = lv[i].texture; u.px.value.set(1 / src.width, 1 / src.height); this.upP.render(r, up[i]); src = up[i]; }
    if (SUN.value.z > 0) this.rayP.render(r, this.ray); this.u.sc.value = scale; this.comp.render(r, target); SUN.value.z = 0;
  }
}
