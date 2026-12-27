// The place behind the main menu: your car on a dark, polished floor under light tubes, with the chosen track on the big screen behind it.
// The walls, the tubes and the screen are one formula, room() below. The background, the reflections in the floor and those in the paint
// all use it, so they always agree. The car's own materials take their light from U, which is lent to the showroom for one picture.
import { THREE, U, Pass, mat } from '../gfx.js';
import { cam, post, r } from './core.js';
import { carV, shScene } from './carview.js';
import { fx, shC } from './load.js';
import { cardPic } from './pages.js';

// o: where from, d: which way, b: how blurred. Returns the light in rgb and how much it glows in a
const ROOM = /* glsl */`uniform sampler2D uPic,uOld;uniform float uSwap;
const vec3 LO=vec3(-9.5,0.,-16.),HI=vec3(9.5,5.6,19.);
float tube(float u,float gap,float w,float b){float k=abs(fract(u/gap)-.5)*gap;return smoothstep(w+b+.02,max(w-b,0.),gap*.5-k)*(w/(w+b*.55));}
vec4 room(vec3 o,vec3 d,float b){
 vec3 t3=max((LO-o)/d,(HI-o)/d);float t=min(t3.x,min(t3.y,t3.z));vec3 p=o+d*t;b*=t*.5;
 vec3 c=vec3(.006,.008,.013);float a=0.;
 if(t==t3.y){if(d.y>0.){float k=tube(p.z+abs(p.x)*.62,3.6,.13,b)*smoothstep(9.4,8.6,abs(p.x));c+=vec3(9.,9.6,10.6)*k;a=k;}else c*=.4;}
 else if(t==t3.x){float k=tube(p.z+abs(p.x)*.62+(5.6-p.y)*.62,3.6,.08,b)*smoothstep(.4,1.2,p.y);c+=vec3(9.,2.0,.55)*k*.8+vec3(.012,.012,.018);a=k;}
 else if(d.z<0.){vec2 q=(p.xy-vec2(0.,2.75))/vec2(6.4,2.05),e=abs(q);float in1=smoothstep(1.+b*.1,1.-b*.1-.002,e.x)*smoothstep(1.+b*.25,1.-b*.25-.004,e.y);
  vec2 s=q*vec2(.5,.5*.57)+.5;float l=log2(1.+b*46.);vec3 v=mix(textureLod(uOld,s,l).rgb,textureLod(uPic,s,l).rgb,uSwap);v=pow(v,vec3(2.2));c=mix(c,v*1.05,in1);}
 else {float k=smoothstep(6.5,4.,abs(p.x))*smoothstep(1.4,2.2,p.y)*smoothstep(5.4,4.8,p.y);c+=vec3(1.5,1.6,1.8)*k;}
 return vec4(c,a);}
`;
const pic = { uPic: { value: null }, uOld: { value: null }, uSwap: { value: 1 } };
let scene = null, twin = null, env = null, envPass = null, dirty = true, shown = '', spare = null; const own = {}, was = {}, KEYS = ['uSun', 'uSunCol', 'uAmb', 'uBounce', 'uFog', 'uEnv', 'uMS', 'uCarGlow', 'uWet', 'uRain', 'uSnow', 'uLamps', 'uFlood', 'uMist', 'uCar', 'uCarF', 'uHaze', 'uHazeSun'];
const V = (...a) => new THREE.Vector3(...a);
function make() {
  const c = document.createElement('canvas'); c.width = c.height = 4; spare = new THREE.CanvasTexture(c); pic.uPic.value = pic.uOld.value = spare;
  env = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  envPass = new Pass('uniform int uFace;\n' + ROOM + 'void main(){vec2 st=vUv*2.-1.;vec3 d;if(uFace==0)d=vec3(1,-st.y,-st.x);else if(uFace==1)d=vec3(-1,-st.y,st.x);else if(uFace==2)d=vec3(st.x,1,st.y);else if(uFace==3)d=vec3(st.x,-1,-st.y);else if(uFace==4)d=vec3(st.x,-st.y,1);else d=vec3(-st.x,-st.y,-1);gl_FragColor=vec4(room(vec3(0.,.8,0.),normalize(d+1e-5),.02).rgb,1.);}', { ...pic, uFace: { value: 0 } });
  Object.assign(own, { uSun: V(.42, .80, .43).normalize(), uSunCol: V(2.1, 2.05, 2), uAmb: V(.30, .33, .40), uBounce: V(.05, .055, .07), uFog: 0, uEnv: env.texture, uMS: new THREE.Matrix4().makeTranslation(9, 9, 9), uCarGlow: V(0, 0, 0), uWet: 0, uRain: 0, uSnow: 0, uLamps: .35, uFlood: 0, uMist: new THREE.Vector2(0, 10), uCar: V(0, .52, 0), uCarF: new THREE.Vector4(0, 0, -1, 0), uHaze: V(0, 0, 0), uHazeSun: V(0, 0, 0) });
  scene = new THREE.Scene(); const walls = new THREE.Mesh(new THREE.BoxGeometry(60, 60, 60), mat({ side: THREE.BackSide, depthWrite: false, uniforms: pic, vs: 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: ROOM + 'varying vec3 vW;void main(){vec3 d=normalize(vW-cameraPosition);vec4 c=room(cameraPosition,d,.0012);gl_FragColor=vec4(enc(c.rgb),c.a*.85);}' })); walls.renderOrder = -2;
  // the floor lies over an upside-down copy of the car and lets a little of it through
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(19, 35).rotateX(-Math.PI / 2).translate(0, 0, 1.5), mat({ transparent: true, depthWrite: true, uniforms: pic, vs: 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: ROOM + `varying vec3 vW;
   void main(){vec3 v=normalize(vW-cameraPosition),n=vec3(0.,1.,0.),d=reflect(v,n);float fr=.05+.75*pow(1.-sat(-v.y),4.);
    vec2 f=vec2(-uCarF.z,uCarF.x);vec2 q=vec2(dot(vW.xz,f),dot(vW.xz,uCarF.xz));float edge=length(max(abs(q)-vec2(.80,1.95),0.))-.1;float ao=mix(.05,1.,smoothstep(-.1,1.1,edge));
    // the car stands in the way of what the floor mirrors
    vec2 dl=vec2(dot(d.xz,f),dot(d.xz,uCarF.xz));vec3 o=vec3(q.x,vW.y-.5,q.y)/vec3(1.05,.52,2.3),e=vec3(dl.x,d.y,dl.y)/vec3(1.05,.52,2.3);float tc=max(-dot(o,e)/dot(e,e),0.);float gap=length(o+e*tc);float open=smoothstep(.75,1.25,gap);
    float grid=min(abs(fract(vW.x/3.2+.5)-.5),abs(fract(vW.z/3.2+.5)-.5))*3.2;float seam=1.-.5*smoothstep(.018,.004,grid);
    vec3 c=vec3(.020,.022,.027)*seam*(uSunCol*uSun.y*shadowC(vW)*exp(-dot(vW.xz,vW.xz)*.014)+uAmb)*ao;vec4 m=room(vW+vec3(0.,.001,0.),d,.022);c+=m.rgb*fr*open*seam;
    float mirror=.55*fr/(.05+fr)*smoothstep(9.,3.,length(vW.xz));gl_FragColor=vec4(enc(c),1.-.42*mirror*(1.-open*.6));}` })); floor.renderOrder = 3;
  twin = new THREE.Group(); twin.matrixAutoUpdate = false; scene.add(walls, twin, floor);
}
// the picture of a track for the big screen; the old one fades into it
function screen(id) {
  if (id === shown) return; const src = cardPic(id); if (!src) return; shown = id; const im = new Image(); im.onload = () => {
    if (shown !== id) return; const t = new THREE.Texture(im); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; if (pic.uOld.value !== spare) pic.uOld.value.dispose(); pic.uOld.value = pic.uPic.value; pic.uPic.value = t; pic.uSwap.value = pic.uOld.value === spare ? 1 : 0; dirty = true;
  }; im.src = src;
}
export const showroom = { shift: 0, lift: 0, near: 1, t: 0 }; // where the car sits on the picture: shift to the right, lift upwards (both in half pictures)
const YAW = 2.45, eye = V(), look = V();
// Draws the picture up to post.end. id: whose picture is on the screen
export function drawShowroom(dt, id) {
  if (!scene) make(); screen(id); const S = showroom, t = S.t += dt; if (pic.uSwap.value < 1) { pic.uSwap.value = Math.min(1, pic.uSwap.value + dt * 1.6); dirty = true; }
  const parent = carV.root.parent, vis = carV.root.visible, flames = fx.flames.map(f => f.visible), pos = carV.root.position.clone(), rot = carV.root.quaternion.clone(); fx.flames.forEach(f => { f.visible = false; });
  carV.root.visible = true; carV.root.position.set(0, .525, 0); carV.root.rotation.set(0, YAW, 0); carV.body.rotation.set(0, 0, 0); carV.brake.value = 0; carV.wheels.forEach((w, i) => { w.h.position.y = -.135; w.h.rotation.y = i < 2 ? .38 : 0; });
  for (const k of KEYS) was[k] = U[k].value; own.uCarF.set(-Math.sin(YAW), 0, -Math.cos(YAW), 0); for (const k of KEYS) U[k].value = own[k]; const time = U.uTime.value; U.uTime.value = 0;
  if (dirty) { U.uEnv.value = null; for (let i = 0; i < 6; i++) { envPass.u.uFace.value = i; envPass.render(r, env, i); } r.setRenderTarget(null); U.uEnv.value = env.texture; dirty = pic.uSwap.value < 1; }
  // a slow swing around the car, never far, so that the light runs over the paint
  const a = Math.sin(t * .16) * .34, D = (6.7 + .5 * Math.sin(t * .11 + 1)) / S.near; eye.set(Math.sin(a) * D, .95 + .35 * (1 + Math.sin(t * .13)) * .5, Math.cos(a) * D); look.set(0, .62, 0);
  const fov = cam.fov; cam.fov = 33; cam.up.set(0, 1, 0); cam.position.copy(eye); cam.lookAt(look); cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] = -S.shift; cam.projectionMatrix.elements[9] = -S.lift; cam.updateMatrixWorld();
  shScene.add(carV.root); carV.root.updateMatrixWorld(true); shC.fit(own.uCar, 4.2, 14); shC.render(r, shScene); scene.add(carV.root);
  if (!twin.children.length || twin.children[0].userData.of !== carV.root) { twin.clear(); const c = carV.root.clone(); c.userData.of = carV.root; twin.add(c); } { const c = twin.children[0]; c.position.copy(carV.root.position); c.quaternion.copy(carV.root.quaternion); const from = [], to = []; carV.root.traverse(o => from.push(o)); c.traverse(o => to.push(o)); to.forEach((o, i) => { const f = from[i]; if (!f) return; o.position.copy(f.position); o.quaternion.copy(f.quaternion); o.scale.copy(f.scale); o.visible = f.visible; o.renderOrder = -1; o.frustumCulled = false; }); }
  twin.matrix.makeScale(1, -1, 1); twin.matrixWorldNeedsUpdate = true;
  post.u.blur.value = 0; post.begin(); r.render(scene, cam);
  // and everything back as it was
  for (const k of KEYS) U[k].value = was[k]; U.uTime.value = time; if (parent) parent.add(carV.root); carV.root.visible = vis; carV.root.position.copy(pos); carV.root.quaternion.copy(rot); fx.flames.forEach((f, i) => { f.visible = flames[i]; }); cam.fov = fov; cam.updateProjectionMatrix();
}
