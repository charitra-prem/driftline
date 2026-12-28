// The material of built things in the new look: concrete, steel, paint and planks, with grain, water stains and dirt near the ground. Colours come from the shapes themselves.
import { THREE, mat, solidVS } from '../gfx.js';

const FS = /* glsl */`varying vec3 vW,vN,vC,vM,vL;uniform highp sampler2DArray uDetail;
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 a=abs(n);vec2 q=a.y>.6?vW.xz:a.x>a.z?vW.zy:vW.xy;
 float dist=length(vW-cameraPosition),k=sat(1.5-dist*.012);vec4 g=texture(uDetail,vec3(q*.42,6.)),b=texture(uDetail,vec3(q*.047,6.));float run=texture(uDetail,vec3(vec2(q.x*.33,q.y*.022),6.)).r;
 float rough=1.-smoothstep(.35,.6,vM.x);vec3 c=vC*mix(1.,(.62+.80*g.r)*(.70+.62*b.r),.35+.65*rough);if(a.y<.5)c*=1.-.30*rough*smoothstep(.9,.6,vC.b)*smoothstep(.40,.62,run);
#ifdef CARSH
 // bridges and other big concrete: cast in panels of 4 m, stained below the joints, moss and damp in the low parts of the grain
 float grey=smoothstep(.10,.03,max(vC.r,max(vC.g,vC.b))-min(vC.r,min(vC.g,vC.b)))*rough;if(grey>0.){float x=a.x>a.z?q.x:a.y>.6?q.x+q.y:q.x,f=fwidth(x*.25)+1e-4,j=abs(fract(x*.25)-.5),jl=smoothstep(.006+f,.0,.5-j)*sat(1.3-f*9.);vec4 w=texture(uDetail,vec3(q*.013+.31,6.));
  c*=mix(1.,.66+.72*w.r,grey);c=mix(c,c*vec3(.62,.66,.50),grey*sat((b.r-.44)*2.6+(w.r-.5)*2.)*.7);c*=1.-grey*(.55*jl+.22*smoothstep(.10,.0,.5-j)*sat(run*1.6));c=mix(c,c*vec3(.86,.70,.52),grey*smoothstep(.56,.74,run)*.55);}
#endif
 n=normalize(n+(a.y>.6?vec3(g.b-.5,0.,g.a-.5):a.x>a.z?vec3(0.,g.a-.5,g.b-.5):vec3(g.b-.5,g.a-.5,0.))*.55*k*rough);
 float sh=shadowS(vW,normalize(vN));
#ifdef CARSH
 sh*=shadowC(vW);
#endif
 vec3 o=lit(c*(1.-.75*step(.5,vM.z)),n,vW,vM.x*(.75+.5*g.r),vM.y,1.,sh);float on=vM.z*(.55+.45*uLamps);o+=vC*on*mix(1.4,2.6,uLamps);gl_FragColor=vec4(enc(haze(o,vW)),on*.55);}`;
export const skin = (o = {}) => mat({ vs: solidVS, fs: FS, vertexColors: true, side: o.two ? THREE.DoubleSide : THREE.FrontSide, defines: o.car ? { CARSH: 1 } : {} });

// Painted and printed boards. One picture holds every text, so all boards of a track are one draw. `led` boards shine, printed ones only catch light.
const ROWS = [['START', 'led'], ['CHECKPOINT', 'led'], ['FINISH', 'led'], ['DRIFTLINE', '#c3271b', '#f4f1ea'], ['FULL SEND', '#f4f1ea', '#15181d'], ['HOLD THE LINE', '#15181d', '#f4f1ea'], ['LIFT IS FOR WINGS', '#1d4f8c', '#f4f1ea'], ['', '#b3201a', '#f1eee6']];
export const PRINTS = [3, 4, 5, 6];
let pic;
function picture() {
  if (pic) return pic; const c = document.createElement('canvas'), W = 1024, h = 128; c.width = W; c.height = h * 8; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
  ROWS.forEach(([t, a, b], i) => {
    const led = a === 'led'; x.fillStyle = led ? '#050608' : a; x.fillRect(0, i * h, W, h); x.font = 'italic 800 104px "Barlow Condensed", sans-serif'; x.fillStyle = led ? (i === 1 ? '#8fe3ff' : '#ffffff') : b; x.fillText(t, W / 2, i * h + h / 2 + 7);
    if (led && i !== 1) for (let p = 0; p < 6; p++) for (let q = 0; q < 3; q++) { x.fillStyle = (p + q) & 1 ? '#fff' : '#0b0c0e'; x.fillRect(p * 42, i * h + q * 42.7, 42, 42.7); x.fillRect(W - 252 + p * 42, i * h + q * 42.7, 42, 42.7); }
    if (led && i === 1) { x.fillStyle = '#8fe3ff'; for (const s of [-1, 1]) for (let p = 0; p < 3; p++) { const u = W / 2 + s * (300 + p * 46); x.beginPath(); x.moveTo(u, i * h + 34); x.lineTo(u - s * 24, i * h + 64); x.lineTo(u, i * h + 94); x.lineTo(u - s * 13, i * h + 94); x.lineTo(u - s * 37, i * h + 64); x.lineTo(u - s * 13, i * h + 34); x.fill(); } }
    if (i === 7) { x.fillStyle = b; for (let p = 0; p < 12; p++) { const u = p * 278 / 3 + 14, y = i * h; x.beginPath(); x.moveTo(u, y); x.lineTo(u + 34, y); x.lineTo(u + 68, y + h / 2); x.lineTo(u + 34, y + h); x.lineTo(u, y + h); x.lineTo(u + 34, y + h / 2); x.fill(); } return; } // chevrons: three of them are 278 wide
    if (!led) { x.fillStyle = b; x.fillRect(0, i * h + 6, W, 5); x.fillRect(0, i * h + h - 11, W, 5); }
  });
  pic = new THREE.CanvasTexture(c); pic.anisotropy = 8; pic.generateMipmaps = true; pic.minFilter = THREE.LinearMipmapLinearFilter; return pic;
}
export class Boards {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  // corners a b c d counter-clockwise seen from the front, starting bottom left. u0, u1: which part of the row, for the chevrons
  add(row, a, b, c, d, [u0, u1] = [0, 1]) { const k = this.p.length / 3, e = b.map((v, q) => v - a[q]), f = d.map((v, q) => v - a[q]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n), v1 = 1 - row / 8, v0 = v1 - 1 / 8; this.p.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) this.n.push(n[0] / l, n[1] / l, n[2] / l); const g = row < 3 ? 1 : row === 7 ? -1 : 0; // -1: road sign foil, which throws headlights back
    this.u.push(u0, v0, g, u1, v0, g, u1, v1, g, u0, v1, g); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  build(group, solid) {
    if (!this.i.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(this.u, 3)); g.setIndex(this.i);
    const m = mat({ uniforms: { uT: { value: this.pic || picture() } }, vs: 'attribute vec3 aUv;varying vec3 vT,vW,vN;void main(){vT=aUv;vW=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: `varying vec3 vT,vW,vN;uniform sampler2D uT;void main(){vec3 c=texture2D(uT,vT.xy).rgb;c*=c;vec3 n=normalize(vN);float dist=length(vW-cameraPosition);vec3 o;float gw=0.;
      if(vT.z>.5){vec2 q=fract(vT.xy*vec2(170.,170.))-.5;float dots=mix(1.,smoothstep(.55,.25,length(q))*1.7,sat(1.6-dist*.03));o=c*dots*mix(1.55,1.9,uLamps)+lit(vec3(.012),n,vW,.6,.04,1.,shadowS(vW,n));gw=max(c.r,max(c.g,c.b))*mix(.10,.32,uLamps);}
      else {o=lit(c*.8,n,vW,.3,.035,1.,shadowS(vW,n));if(vT.z<-.5)o+=c*headLight(vW,n)*1.6;}gl_FragColor=vec4(enc(haze(o,vW)),gw);}` });
    const o = new THREE.Mesh(g, m); o.renderOrder = 9; o.frustumCulled = false; o.userData.solid = solid; o.userData.noShadow = true; group.add(o);
  }
}
