// The road surface and the boost pads.
import { lampRows } from '../decor.js';
import { THREE, U, cv, mat } from '../gfx.js';
import { courseMat } from '../look.js';
import { reach } from '../track.js';
import { mix } from './util.js';

export function roadMeshes(path, road, th, group, surf) {
  const { S, N } = path, { pos, nor, C } = road, LAT = C - 1, lamp = lampRows(path, th).glow;
  const m = surf ? courseMat(surf, th) : mat({ uniforms: { uDetail: U.uDetail, uAcc: { value: cv(th.accent) }, uAcc2: { value: cv(th.accent2) }, uG0: { value: cv('#3f9a30') }, uG1: { value: cv('#6cb83c') } }, vs: 'attribute vec4 aS;attribute float aK;attribute vec2 aL;varying vec2 vL;varying vec3 vW,vN;varying vec4 vS;varying float vK;flat varying int vF;void main(){vW=position;vN=normal;vS=aS;vK=aK;vL=aL;vF=int(aS.w+.5);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}'.replace('flat varying int', 'flat out int'), fs: /* glsl */`
    varying vec2 vL;varying vec3 vW,vN;varying vec4 vS;varying float vK;flat in int vF;uniform highp sampler2DArray uDetail;uniform vec3 uAcc,uAcc2,uG0,uG1;
    float line(float x,float c,float w){float f=fwidth(x);return smoothstep(w+f,w-f,abs(x-c));}
    float aas(float x){float f=max(fwidth(x)*1.2,1e-4);float t=abs(fract(x)-.5);return smoothstep(.25-f,.25+f,t);}
    void main(){float u=vS.x,s=vS.y,hw=vS.z,au=abs(u);vec3 n=normalize(vN);float dist=length(vW-cameraPosition);
     vec2 uv=vF==5?vec2(u*.2,s*.2):vF==4?vec2(u,s)*.25:vF==2?vec2(u,s)*.1:vF==0?vec2(u,s)*.42:vec2(u,s)*.2;vec4 d=texture(uDetail,vec3(uv,float(vF)));vec4 q=texture(uDetail,vec3(vec2(u,s)*.028,6.));float mac=q.r*2.;
     vec3 fr=normalize(cross(n,vec3(0,0,1)));vec3 T=normalize(dFdx(vW)*dFdy(u)-dFdy(vW)*dFdx(u)+1e-7),R=cross(T,n);R=normalize(R);
     float nk=1./(1.+dist*.02);vec3 c;float gl=d.g,f0=.04,glow=0.;vec3 em=vec3(0.);float edge=hw-au;
     float curve=smoothstep(.006,.012,abs(vK));
     if(vF==0){c=vec3(.085,.092,.108)*(d.r*1.55)*(.72+.5*mac);float rub=exp(-pow((au-1.6)/.9,2.))*.35;c*=1.-rub*(.4+.6*curve);gl=.34+.25*rub+.18*(mac-.9);
       float seam=max(line(abs(fract(s/32.)-.5)*32.,0.,.05),line(au,0.,.035))*.5;c*=1.-seam;float pt=hash1(floor(vec2(u/4.5+20.,s/16.)));c*=.86+.26*pt;
       float am=mod(s,64.);float ay=am+au*1.2;float arw=smoothstep(0.,.12,ay-6.)*smoothstep(0.,.12,7.4-ay)*step(au,1.9)+step(au,.32)*smoothstep(0.,.1,am-1.)*smoothstep(0.,.1,6.2-am);c=mix(c,vec3(.7)*(.6+.55*d.r),sat(arw)*.72);
       float ln=line(edge,1.05,.11);c=mix(c,vec3(.78)*(.75+.35*d.r),ln);
       float cb=step(edge,.78)*curve;float st=aas(s*.25);vec3 cc=mix(vec3(.82),uAcc2*1.05,st);c=mix(c,cc*(.8+.3*d.r),cb);gl=mix(gl,.5,cb);
       c=mix(c,vec3(.16,.17,.19)*d.r*1.6,step(edge,.78)*(1.-curve));}
     else if(vF==1){vec3 a=vec3(.235,.105,.042),b=vec3(.46,.245,.105);c=mix(a,b,sat(d.r*1.5-.35+(mac-.85)*.6));float tr=0.;for(int i=0;i<3;i++){float o=(float(i)-1.)*2.7+sin(s*.021+float(i)*2.)*1.3;tr=max(tr,max(exp(-pow((u-o-.86)/.3,2.)),exp(-pow((u-o+.86)/.3,2.))));}c*=1.-.36*tr*(.6+.4*sin(s*22.)*smoothstep(60.,10.,dist));c*=mix(.72,1.,smoothstep(0.,1.6,edge));gl=.12;}
     else if(vF==2){c=mix(vec3(.10,.36,.56),vec3(.52,.74,.86),sat(d.r*1.7-.6));float sn=smoothstep(3.4,.6,edge+(d.r-.5)*3.+(mac-.8)*2.);c=mix(c,vec3(.68,.74,.82),sn);gl=mix(d.g,.25,sn);f0=.05;float rib=line(abs(fract(s/24.)-.5)*24.,0.,.16)*(1.-sn);c=mix(c,uAcc2,rib*.55);}
     else if(vF==3){float st=aas(s/16.);c=mix(uG0,uG1,st*.8+.1)*(.45+1.05*d.r)*(.8+.25*mac);float ln=line(edge,1.1,.14);c=mix(c,vec3(.9)*(.6+.5*d.r),ln);float wear=exp(-pow(u/3.4,2.))*.3*sat(mac*1.4-.7);c=mix(c,vec3(.36,.27,.13),wear);gl=.12;}
     else if(vF==4){c=vec3(.028,.032,.055)*d.r*2.;gl=d.g;f0=.05;float e=line(edge,.55,.13),e2=line(edge,.95,.04);float ar=fract((s+au*.9)/18.-uTime*.9);float ch=smoothstep(.0,.02,ar)*smoothstep(.09,.07,ar)*smoothstep(3.6,3.3,au);float grid=1.-smoothstep(.02,.05,abs(fract(u*.25+.5)-.5)*4.);
       vec3 a=mix(uAcc,uAcc2,.5+.5*sin(s*.012));em=a*(e*2.2+e2*1.2)+uAcc*ch*1.1*exp(-au*.12);glow=sat(e*.7+e2*.4+ch*.4);}
     else{c=vec3(.52,.30,.15)*d.r*1.9*(.8+.3*mac);gl=d.g;float ln=line(edge,.7,.16);c=mix(c,uAcc*(.5+.6*d.r),ln*.9);float ar=fract((s+au*.8)/20.);float ch=smoothstep(0.,.02,ar)*smoothstep(.12,.1,ar)*smoothstep(3.2,3.,au);c=mix(c,vec3(.85)*(.5+.5*d.r),ch*.7);
      float lp=vL.x;if(lp>.0){float k=smoothstep(0.,.08,lp);float st=aas(s/12.+lp*.9);c=mix(c,c*1.25+vec3(.02),k*.5);float b=line(lp,.36,.012)+line(lp,.97,.02);float ab=line(lp,.68,.05);c=mix(c,vec3(.86)*(.6+.5*d.r),sat(b)*.85);c=mix(c,mix(vec3(.86),uAcc,st)*(.6+.5*d.r),ab*.9);
       float w=fract((s-abs(lp-.52)*26.)/26.);float av=smoothstep(.0,.015,w)*smoothstep(.13,.115,w)*smoothstep(.09,.105,lp)*smoothstep(.31,.295,lp);c=mix(c,vec3(.95,.7,.12)*(.6+.5*d.r),av*.0);}}
     vec2 nn=(d.ba-.5)*nk*(vF==1?1.3:vF==2?.4:vF==3?.45:vF==4?.35:vF==0?.3:.8);n=normalize(n+R*nn.x+T*nn.y);
     float ao=vF==4||vF==2?1.:mix(.72,1.,smoothstep(0.,1.2,edge));float sh=shadowS(vW,n)*shadowC(vW);
     vec3 o=lit(c,n,vW,sat(gl)*(vF==0?1.:1.),f0,ao,sh)+em+c*vec3(1.5,.92,.42)*vL.y;gl_FragColor=vec4(enc(haze(o,vW)),glow);}` });
  const CH = 60;
  // a piece of road w columns wide that is flat across needs only two triangles
  const flat = (p, n, l, a, w, C) => { for (const r of [a, a + C]) for (let j = 1; j < w; j++) for (let k = 0; k < 3; k++) { const v = r + j, t = j / w, mid = (q, d, o) => Math.abs(q[v * d + o] - mix(q[r * d + o], q[(r + w) * d + o], t)); if (mid(p, 3, k) > .015 || mid(n, 3, k) > .02 || mid(l, 2, 0) > .004) return false; } return true; };
  for (let a = 0; a < N - 1; a += CH) {
    const p = [], n = [], s = [], k = [], l = [], ix = []; let c = 0;
    for (let i = a; i < Math.min(N - 1, a + CH); i++) { if (S[i].gap) continue; for (const e of [i, i + 1]) for (let j = 0; j < C; j++) { const q = (e * C + j) * 3; p.push(pos[q], pos[q + 1], pos[q + 2]); n.push(nor[q], nor[q + 1], nor[q + 2]); const u = road.U[e * C + j], sd = u < 0 ? -1 : 1, lp = S[e].lip?.[sd]; s.push(u, S[e].s, reach(S[e], sd), S[i].surf); k.push(S[e].bank / 13); l.push(lp ? Math.max(0, (Math.abs(u) - S[e].w / 2) / lp.len) * Math.min(1, lp.a * 1.5) : 0, lamp[e]); } for (let j = 0, w; j < LAT; j += w) { w = surf ? [4, 2, 1].find(q => q === 1 || j + q <= LAT && flat(p, n, l, c + j, q, C)) : 1; ix.push(c + j, c + j + w, c + C + j, c + j + w, c + C + j + w, c + C + j); } c += 2 * C; }
    if (!c) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1)); g.setAttribute('aL', new THREE.Float32BufferAttribute(l, 2)); g.setIndex(ix); const me = new THREE.Mesh(g, m); me.renderOrder = 5; group.add(me);
  }
  // boost pads
  const pm = mat({ transparent: true, glow: true, offset: -2, vs: 'attribute vec4 aS;varying vec3 vW;varying vec4 vS;void main(){vW=position+normal*.035;vS=aS;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', fs: /* glsl */`varying vec3 vW;varying vec4 vS;
    void main(){float u=vS.x,t=vS.y,k=vS.z;float f=fract(t*3.+abs(u)*.75-uTime*2.6);float fw=fwidth(t*3.+abs(u)*.75)*1.5;float ch=smoothstep(0.,fw+.03,f)*smoothstep(.52+fw,.5,f);float b=max(smoothstep(.93,.96,abs(u)),max(smoothstep(.03,.015,t),smoothstep(.97,.985,t)));
    vec3 a=k>1.5?vec3(1.,.09,.04):vec3(1.,.62,.03),h=k>1.5?vec3(1.,.5,.2):vec3(1.,.95,.5);
    if(k>2.5){a=k<3.5?vec3(.42,.10,1.):k<4.5?vec3(.42,.47,.54):k<5.5?vec3(.03,.85,.28):vec3(.05,.36,1.);h=mix(a,vec3(1.),.6);float x,q=(t-.5)*2.;
     if(k<3.5){x=fract(t*2.+abs(u)*.5-uTime*1.2);ch=smoothstep(0.,fw,x)*smoothstep(.3+fw,.3,x);} /* wide wings, pointing the way you drive */
     else if(k<4.5){x=fract((u+t*2.5)*2.);float f2=fwidth((u+t*2.5)*2.);ch=smoothstep(0.,f2,x)*smoothstep(.5+f2,.5,x);} /* hazard stripes */
     else if(k<5.5){x=fract(length(vec2(u,q))*2.2-uTime*1.6);float f2=fwidth(length(vec2(u,q))*2.2)*1.5;ch=smoothstep(0.,f2,x)*smoothstep(.45+f2,.45,x);} /* rings */
     else{float f2=fwidth(u);ch=smoothstep(.12+f2,.12,abs(abs(u)-.4));}} /* two rails */
    vec3 c=mix(a*${surf ? '.05' : '.22'},mix(a,h,ch*.3)*${th.wild ? '.36' : surf ? '.60' : '1.05'},max(ch,b));float g=max(ch*${surf ? '.16' : '.5'},b*${surf ? '.3' : '.7'});gl_FragColor=vec4(enc(haze(c,vW)),.94);gl_FragColor.a=.94;}` });
  const p = [], n = [], s = [], ix = []; let c = 0;
  const at = (i, u) => { const c0 = i * C, e0 = road.U[c0], t = (u - e0) / (road.U[c0 + C - 1] - e0) * (C - 1), j = Math.max(0, Math.min(C - 2, Math.floor(t))), f = t - j, a = (i * C + j) * 3, b = a + 3; return [0, 1, 2].map(k => mix(pos[a + k], pos[b + k], f)).concat([0, 1, 2].map(k => mix(nor[a + k], nor[b + k], f))); };
  road.at = at;
  for (const pad of path.pads) { const n0 = Math.round(pad.len / 2); for (let r = 0; r <= n0; r++) for (let j = 0; j <= 8; j++) { const v = at(pad.i - (n0 >> 1) + r, pad.u + (j / 4 - 1) * pad.half); p.push(v[0], v[1], v[2]); n.push(v[3], v[4], v[5]); s.push(j / 4 - 1, r / n0, pad.k, 0); if (r && j) { const q = c + r * 9 + j; ix.push(q - 10, q - 9, q - 1, q - 9, q, q - 1); } } c += (n0 + 1) * 9; }
  if (c) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4)); g.setIndex(ix); const me = new THREE.Mesh(g, pm); me.frustumCulled = false; me.renderOrder = 60; me.userData.noShadow = true; group.add(me); }
}
