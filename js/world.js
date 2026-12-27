// Turns path samples + a theme into the visible world: road, structures, landscape, planting, crowd.
import { THREE, U, mat, solidVS, solidFS, Geo, lin, cv, rng, NOISE } from './gfx.js';
import { SURF, bowl, reach } from './track.js';
import { decorate, lampRows } from './decor.js';
const { M4, V3 } = { M4: THREE.Matrix4, V3: THREE.Vector3 };
const sst = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;

// ---- 2D noise ----
function noise2(seed) {
  const r = rng(seed), P = new Uint8Array(512), Gx = new Float32Array(256), Gz = new Float32Array(256); for (let i = 0; i < 256; i++) { P[i] = i; const a = r() * 6.283; Gx[i] = Math.cos(a); Gz[i] = Math.sin(a); }
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0, t = P[i]; P[i] = P[j]; P[j] = t; } for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  const n = (x, z) => { const X = Math.floor(x), Z = Math.floor(z), fx = x - X, fz = z - Z, a = X & 255, b = Z & 255, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10); const g = (i, j, dx, dz) => { const h = P[P[(a + i) & 255] + ((b + j) & 255)]; return Gx[h] * dx + Gz[h] * dz; }; return mix(mix(g(0, 0, fx, fz), g(1, 0, fx - 1, fz), u), mix(g(0, 1, fx, fz - 1), g(1, 1, fx - 1, fz - 1), u), v) * 1.5; };
  return { n, fbm: (x, z, o = 5) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * n(x, z); x = x * 2.03 + 11.3; z = z * 2.03 + 5.7; a *= 0.5; } return s; } };
}

const STEP_DOWN = 0.6;
// ---- landscape height field, shaped to fit the road ----
export function buildLand(path, def, th) {
  const { S, N } = path; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const o of S) { x0 = Math.min(x0, o.x); x1 = Math.max(x1, o.x); z0 = Math.min(z0, o.z); z1 = Math.max(z1, o.z); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, half = Math.max(x1 - x0, z1 - z0) / 2 + 40, ext = half + 330, step = 5, W = Math.ceil(ext * 2 / step) + 1, H = new Float32Array(W * W), near = new Float32Array(W * W).fill(200);
  const nz = noise2(def.seed || 7), L = th.land, bx = i => cx - ext + i * step, X0 = cx - ext, Z0 = cz - ext;
  const buckets = new Map(), B = 50, key = (a, b) => a * 1000 + b; for (let i = 0; i < N; i += 2) { const o = S[i]; if (o.gap || (o.loop && o.u[1] < 0.8 && !path.flat)) continue; const k = key(Math.floor((o.x - X0) / B), Math.floor((o.z - Z0) / B)); let a = buckets.get(k); if (!a) buckets.set(k, a = []); a.push(o); }
  // how far below the road the ground lies: just a step, so a car that runs wide can drive back on, but deep under tall walls to leave room for their scaffolding
  { const want = S.map(o => o.loop ? 2.4 : o.lip ? L.hug || 2.4 : STEP_DOWN), R = 14; S.forEach((o, i) => { let a = 0; for (let d = -R; d <= R; d++) a += want[Math.max(0, Math.min(N - 1, i + d))]; o.dep = Math.max(want[i] === STEP_DOWN ? STEP_DOWN : 0, a / (2 * R + 1)); }); }
  const water = (def.water || []), sea = L.sea || [];
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = bx(i), z = Z0 + j * step; let h = L.base + L.amp * (nz.fbm(x * L.scale, z * L.scale) * 1.1 + 0.12); const rd = nz.fbm(x * L.scale * 2.3 + 40, z * L.scale * 2.3, 4); h += Math.max(0, h - L.base) * rd * 1.6;
    const wob = nz.fbm(x * 0.006 + 9, z * 0.006, 4) * 70; for (const [sx, sz, d] of sea) { const l = Math.hypot(sx, sz), q = ((x - cx) * sx + (z - cz) * sz) / l - d + wob; h = mix(h, -9, sst(-70, 30, q)); if (q > -70) h = Math.min(h, 9 - (q + 70) * 0.12 + rd * 3); }
    // the far rim falls away into the sea so the world has an edge you believe
    const rr = Math.hypot(x - cx, z - cz) + wob; h = mix(h, -10, sst(ext * 0.86, ext * 1.02, rr));
    for (const w of water) { let d = 1e9; for (let k = 0; k < w.pts.length - 1; k++) { const [ax, az] = w.pts[k], [qx, qz] = w.pts[k + 1], ex = qx - ax, ez = qz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t)); } d += wob * 0.12; h = mix(-7, h, sst(w.r * 0.55, w.r * 1.7, d)); }
    // road: never above it, hugging it on dirt and grass
    const gx = Math.floor((x - X0) / B), gz = Math.floor((z - Z0) / B); let cap = 1e9, hugW = 0, hugY = 0, nd = 200;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = buckets.get(key(gx + a, gz + b)); if (!l) continue; for (const o of l) {
      const dist = Math.hypot(x - o.x, z - o.z), d = dist - o.w / 2; nd = Math.min(nd, o.lip ? d - 14 : d); const own = !o.loop && (o.surf === SURF.dirt || o.surf === SURF.grass), tame = !o.loop && Math.abs(o.r[1]) < 0.5 && !(o.lip && d > -2);
      // height of the road surface at this side, carried on past its edge, so the ground meets both edges of a leaning road
      const lat = (x - o.x) * o.r[0] + (z - o.z) * o.r[2], side = tame ? o.r[1] * Math.max(-o.w / 2, Math.min(o.w / 2, lat)) : -Math.abs(o.r[1]) * o.w / 2, lift = tame && !path.flat && !o.bump ? Math.min(o.edge || 0, bowl(o.surf, Math.min(o.w / 2, Math.abs(lat)), o.w / 2, 0)) : 0, along = (x - o.x) * o.f[0] + (z - o.z) * o.f[2], rise = tame ? o.f[1] * Math.max(-14, Math.min(14, along)) : 0, ground = o.y + side + rise + lift - o.dep;
      const c = ground + Math.max(0, d - 5) * 0.62 + (tame ? Math.max(0, Math.abs(along) - 6) * 0.5 : 0); if (c < cap) cap = c; // the piece of road straight beside this spot decides, not the next bend
      if (!o.loop && Math.abs(along) < 6) { const w = (1 - sst(4, 42, d)) * (own || L.hug ? 1 : 1 - (o.surf === SURF.neon ? sst(12, 26, ground - h) : sst(26, 44, ground - h))); if (w > hugW) { hugW = w; hugY = ground; } }
    } }
    if (hugW > 0) h = mix(h, Math.max(hugY, -20), hugW * (h < -2 && hugY > 12 ? 0.0 : 1)); h = Math.min(h, cap);
    H[j * W + i] = h; near[j * W + i] = nd;
  }
  const sample = (A, x, z) => { const u = Math.max(0, Math.min(W - 1.001, (x - X0) / step)), v = Math.max(0, Math.min(W - 1.001, (z - Z0) / step)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i; return a + b <= 1 ? A[k] + (A[k + 1] - A[k]) * a + (A[k + W] - A[k]) * b : A[k + W + 1] + (A[k + W] - A[k + W + 1]) * (1 - a) + (A[k + 1] - A[k + W + 1]) * (1 - b); };
  return { H, near, W, step, X0, Z0, ext, cx, cz, half, h: (x, z) => sample(H, x, z), nearRoad: (x, z) => sample(near, x, z), nz };
}

function landMeshes(land, th, group) {
  const { W, H, step, X0, Z0, near } = land, CH = 30, vs = /* glsl */`attribute float aN;varying vec3 vW,vN;varying float vR;void main(){vW=position;vN=normal;vR=aN;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
  const m = mat({ vs, uniforms: { uG0: { value: cv(th.grass[0]) }, uG1: { value: cv(th.grass[1]) }, uG2: { value: cv(th.grass[2]) }, uC0: { value: cv(th.cliff[0]) }, uC1: { value: cv(th.cliff[1]) }, uSand: { value: cv(th.sand) }, uSnow: { value: th.snow } }, fs: NOISE + /* glsl */`
    varying vec3 vW,vN;varying float vR;uniform highp sampler2DArray uDetail;uniform vec3 uG0,uG1,uG2,uC0,uC1,uSand;uniform float uSnow;
    void main(){vec3 n=normalize(vN);vec4 a=texture(uDetail,vec3(vW.xz*.11,3.)),b=texture(uDetail,vec3(vW.xz*.013,6.)),d=texture(uDetail,vec3(vW.xz*.0021,6.));
     float mac=b.r*2.-.86,big=sat((d.r-.42)*6.+.5);vec3 g=mix(mix(uG2,uG0,sat(mac*2.2+.4)),uG1,big*.75);g*=.55+.95*a.r;
     float dist=length(vW-cameraPosition);
     vec3 cp=vW*vec3(.05,.16,.05);vec4 k=texture(uDetail,vec3(vec2(vW.x+vW.z,vW.y*2.2)*.045,6.));float band=.5+.5*sin(vW.y*1.9+k.r*9.);vec3 cl=mix(uC1,uC0,sat(k.r*1.1+band*.35-.1))*(.7+.6*k.r);
     float sl=n.y+(k.r-.45)*.16;float w=smoothstep(.86,.76,sl);vec3 c=mix(g,cl,w);
     float s=smoothstep(3.1,1.7,vW.y+(b.r-.42)*4.)*(1.-w*.6);c=mix(c,uSand*(.82+.4*a.r),s);c*=mix(1.,.62,smoothstep(.4,-.6,vW.y));
     vec2 nn=(mix(a.ba,k.ba,w)-.5)*(.9-.7*sat(dist/160.));n=normalize(n+vec3(nn.x,0.,nn.y));
     float ao=mix(.62,1.,smoothstep(-6.,7.,vR));float sh=shadowS(vW,n);
     vec3 o=lit(c,n,vW,mix(.12,.45,uSnow*(1.-w)),.02,ao,sh);
     vec3 v=normalize(vW-cameraPosition);o+=g*uSunCol*(1.-w)*(1.-s)*sh*.16*pow(1.-sat(-v.y),6.)*sat(dot(v,uSun)*.5+.6);
     gl_FragColor=vec4(enc(haze(o,vW)),0.);}` });
  m.uniforms.uDetail = U.uDetail;
  const nrm = (i, j) => { const a = H[j * W + Math.max(0, i - 1)], b = H[j * W + Math.min(W - 1, i + 1)], c = H[Math.max(0, j - 1) * W + i], d = H[Math.min(W - 1, j + 1) * W + i], x = (a - b) / (2 * step), z = (c - d) / (2 * step), l = Math.hypot(x, 1, z); return [x / l, 1 / l, z / l]; };
  for (let cj = 0; cj < W - 1; cj += CH) for (let ci = 0; ci < W - 1; ci += CH) {
    const nx = Math.min(CH, W - 1 - ci), nz = Math.min(CH, W - 1 - cj), p = [], n = [], r = [], ix = []; let hi = -99;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const a = ci + i, b = cj + j, h = H[b * W + a]; hi = Math.max(hi, h); p.push(X0 + a * step, h, Z0 + b * step); n.push(...nrm(a, b)); r.push(near[b * W + a]); }
    if (hi < -4) continue;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i; ix.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(r, 1)); g.setIndex(ix); const me = new THREE.Mesh(g, m); me.renderOrder = 20; group.add(me);
  }
  // sea
  const tex = new THREE.DataTexture(new Float32Array(H), W, W, THREE.RedFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true;
  const wg = new THREE.CircleGeometry(6000, 48); wg.rotateX(-Math.PI / 2); wg.translate(land.cx, 0, land.cz);
  const wm = mat({ vs: 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', uniforms: { uDetail: U.uDetail, uHt: { value: tex }, uOrg: { value: new THREE.Vector4(X0, Z0, step, W) }, uDeep: { value: cv(th.water[0]) }, uShal: { value: cv(th.water[1]) } }, fs: /* glsl */`
    varying vec3 vW;uniform highp sampler2DArray uDetail;uniform highp sampler2D uHt;uniform vec4 uOrg;uniform vec3 uDeep,uShal;
    float ht(vec2 p){p=(p-uOrg.xy)/uOrg.z;if(p.x<0.||p.y<0.||p.x>uOrg.w-2.||p.y>uOrg.w-2.)return -12.;ivec2 i=ivec2(p);vec2 f=fract(p);return mix(mix(texelFetch(uHt,i,0).r,texelFetch(uHt,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uHt,i+ivec2(0,1),0).r,texelFetch(uHt,i+ivec2(1,1),0).r,f.x),f.y);}
    void main(){float dist=length(vW-cameraPosition);float dp=-ht(vW.xz);vec2 t=vec2(uTime*.012,uTime*.009);
     vec2 a=texture(uDetail,vec3(vW.xz*.021+t,6.)).ba+texture(uDetail,vec3(vW.zx*.017-t*1.3,6.)).ba+texture(uDetail,vec3(vW.xz*.09+t*3.,6.)).ba*.6-1.3;
     float k=1./(1.+dist*.004);vec3 n=normalize(vec3(a.x*k*.75,1.,a.y*k*.75));
     vec3 c=mix(uShal,uDeep,smoothstep(.2,7.,dp))*(uSunCol*.2+uAmb*.45);vec3 v=normalize(cameraPosition-vW);float fr=.02+.98*pow(1.-sat(dot(n,v)),5.);fr*=mix(1.,.62,k);
     vec3 r=reflect(-v,n);r.y=abs(r.y)+.02;float sh=shadowS(vW,vec3(0,1,0));c*=mix(.62,1.,sh);c=mix(c,textureLod(uEnv,r,1.5).rgb,fr);
     vec3 h=normalize(uSun+v);c+=uSunCol*pow(sat(dot(n,h)),420.)*7.*sh;
     float foam=texture(uDetail,vec3(vW.xz*.07+t,2.)).r;float w=sin(dp*3.2+uTime*1.1+foam*5.);float f=smoothstep(1.5,.0,dp+foam*1.1-.5)*(.55+.45*w)+smoothstep(.32,.0,dp);c=mix(c,vec3(.95)*(uSunCol*.24+uAmb*.4),sat(f)*.85);
     gl_FragColor=vec4(enc(haze(c,vW)),0.);}` });
  const w = new THREE.Mesh(wg, wm); w.renderOrder = 30; w.frustumCulled = false; w.userData.noShadow = true; group.add(w);
}

// ---- road surface ----
function roadMeshes(path, road, th, group) {
  const { S, N } = path, { pos, nor, C } = road, LAT = C - 1, lamp = lampRows(path, th).glow;
  const m = mat({ uniforms: { uDetail: U.uDetail, uAcc: { value: cv(th.accent) }, uAcc2: { value: cv(th.accent2) }, uG0: { value: cv('#3f9a30') }, uG1: { value: cv('#6cb83c') } }, vs: 'attribute vec4 aS;attribute float aK;attribute vec2 aL;varying vec2 vL;varying vec3 vW,vN;varying vec4 vS;varying float vK;flat varying int vF;void main(){vW=position;vN=normal;vS=aS;vK=aK;vL=aL;vF=int(aS.w+.5);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}'.replace('flat varying int', 'flat out int'), fs: /* glsl */`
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
  for (let a = 0; a < N - 1; a += CH) {
    const p = [], n = [], s = [], k = [], l = [], ix = []; let c = 0;
    for (let i = a; i < Math.min(N - 1, a + CH); i++) { if (S[i].gap) continue; for (const e of [i, i + 1]) for (let j = 0; j < C; j++) { const q = (e * C + j) * 3; p.push(pos[q], pos[q + 1], pos[q + 2]); n.push(nor[q], nor[q + 1], nor[q + 2]); const u = road.U[e * C + j], sd = u < 0 ? -1 : 1, lp = S[e].lip?.[sd]; s.push(u, S[e].s, reach(S[e], sd), S[i].surf); k.push(S[e].bank / 13); l.push(lp ? Math.max(0, (Math.abs(u) - S[e].w / 2) / lp.len) * Math.min(1, lp.a * 1.5) : 0, lamp[e]); } for (let j = 0; j < LAT; j++) ix.push(c + j, c + j + 1, c + C + j, c + j + 1, c + C + j + 1, c + C + j); c += 2 * C; }
    if (!c) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1)); g.setAttribute('aL', new THREE.Float32BufferAttribute(l, 2)); g.setIndex(ix); const me = new THREE.Mesh(g, m); me.renderOrder = 5; group.add(me);
  }
  // boost pads
  const pm = mat({ transparent: true, glow: true, offset: -2, vs: 'attribute vec4 aS;varying vec3 vW;varying vec4 vS;void main(){vW=position+normal*.035;vS=aS;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}', fs: /* glsl */`varying vec3 vW;varying vec4 vS;
    void main(){float u=vS.x,t=vS.y,k=vS.z;float f=fract(t*3.+abs(u)*.75-uTime*2.6);float fw=fwidth(t*3.+abs(u)*.75)*1.5;float ch=smoothstep(0.,fw+.03,f)*smoothstep(.52+fw,.5,f);float b=max(smoothstep(.93,.96,abs(u)),max(smoothstep(.03,.015,t),smoothstep(.97,.985,t)));
    vec3 a=k>1.5?vec3(1.,.09,.04):vec3(1.,.62,.03),h=k>1.5?vec3(1.,.5,.2):vec3(1.,.95,.5);vec3 c=mix(a*.22,mix(a,h,ch*.3)*1.05,max(ch,b));float g=max(ch*.5,b*.7);gl_FragColor=vec4(enc(haze(c,vW)),.94);gl_FragColor.a=.94;}` });
  const p = [], n = [], s = [], ix = []; let c = 0;
  const at = (i, u) => { const c0 = i * C, e0 = road.U[c0], t = (u - e0) / (road.U[c0 + C - 1] - e0) * (C - 1), j = Math.max(0, Math.min(C - 2, Math.floor(t))), f = t - j, a = (i * C + j) * 3, b = a + 3; return [0, 1, 2].map(k => mix(pos[a + k], pos[b + k], f)).concat([0, 1, 2].map(k => mix(nor[a + k], nor[b + k], f))); };
  road.at = at;
  for (const pad of path.pads) { const n0 = Math.round(pad.len / 2); for (let r = 0; r <= n0; r++) for (let j = 0; j <= 8; j++) { const v = at(pad.i - (n0 >> 1) + r, pad.u + (j / 4 - 1) * pad.half); p.push(v[0], v[1], v[2]); n.push(v[3], v[4], v[5]); s.push(j / 4 - 1, r / n0, pad.k, 0); if (r && j) { const q = c + r * 9 + j; ix.push(q - 10, q - 9, q - 1, q - 9, q, q - 1); } } c += (n0 + 1) * 9; }
  if (c) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4)); g.setIndex(ix); const me = new THREE.Mesh(g, pm); me.frustumCulled = false; me.renderOrder = 60; me.userData.noShadow = true; group.add(me); }
}

// ---- walls, deck sides, supports, gates ----
function structures(path, road, land, th, group) {
  const { S, N } = path, { pos, nor, C } = road, LAT = C - 1, wht = lin(th.structure), acc = lin(th.accent), red = lin(th.accent2), dark = lin('#2a2f3a'), steel = lin('#7d8794'), conc = lin('#b9bcc0');
  const wood = lin('#a5703f'), wood2 = lin('#7b4e2a'), ice = lin('#bfe6f7'), snow = lin('#f4f9ff'), dirtA = lin('#d8d3c8'), nd = lin('#1a1d2b');
  const sm = mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { CARSH: 1 } }); const CH = 120, PL = [0.3, 0.04, 0];
  const E = (i, side, out, up) => { const o = S[i], k = (i * C + (side < 0 ? 0 : LAT)) * 3; if (o.lip?.[side]) { const m = k - side * 3, t = [0, 1, 2].map(a => pos[k + a] - pos[m + a]), l = Math.hypot(...t); return [0, 1, 2].map(a => pos[k + a] + t[a] / l * out + nor[k + a] * up); } return [0, 1, 2].map(a => pos[k + a] + o.r[a] * side * out + o.u[a] * up); };
  for (let a = 0; a < N - 1; a += CH) {
    const g = new Geo();
    for (let i = a; i < Math.min(N - 1, a + CH); i++) {
      const o = S[i]; if (o.gap) continue; const j = i + 1, sf = o.surf, corner = Math.abs(o.bank) > 0.1, alt = (i >> 1) & 1, th2 = sf === SURF.wood ? 0.7 : 1.25;
      const side = sf === SURF.wood ? wood2 : sf === SURF.dirt ? lin('#8a5a34') : sf === SURF.ice ? ice : sf === SURF.neon ? nd : sf === SURF.grass ? lin('#7a5b38') : wht;
      for (const sd of [-1, 1]) {
        const wall = sd < 0 ? o.wl : o.wr, q = (p1, p2, col, m) => sd < 0 ? g.quad(E(i, sd, ...p1), E(j, sd, ...p1), E(j, sd, ...p2), E(i, sd, ...p2), col, m) : g.quad(E(j, sd, ...p1), E(i, sd, ...p1), E(i, sd, ...p2), E(j, sd, ...p2), col, m);
        let outer = 0.35;
        if (wall) {
          outer = 0.5; let c1, c2, m1 = PL, m2 = PL, H = 1.05;
          if (sf === SURF.neon) { c1 = nd; c2 = (i % 40 < 20) ? acc : red; m1 = [0.8, 0.06, 0]; m2 = [0.3, 0.04, 0.85]; H = 0.95; }
          else if (sf === SURF.ice) { c1 = ice; c2 = snow; m1 = [0.85, 0.06, 0]; H = 0.9; }
          else if (sf === SURF.wood && th.decor) { const a = (i >> 1) % 2; c1 = a ? acc : wht; c2 = a ? wht : acc; H = 0.95; m1 = m2 = [0.5, 0.05, 0]; }
          else if (sf === SURF.wood) { c1 = alt ? wood : wood2; c2 = wood; H = 0.95; }
          else if (sf === SURF.dirt) { c1 = corner ? (alt ? red : dirtA) : dirtA; c2 = lin('#d9822b'); }
          else if (sf === SURF.grass) { c1 = wht; c2 = lin('#3f9a35'); }
          else { c1 = corner ? (alt ? red : wht) : wht; c2 = corner ? wht : acc; m1 = [0.5, 0.045, 0]; }
          q([0.02, -0.02], [0.1, H * 0.72], c1, m1); q([0.1, H * 0.72], [0.14, H], c2, m2); q([0.14, H], [outer - 0.04, H], sf === SURF.ice ? snow : c2, m2); q([outer - 0.04, H], [outer, -0.1], sf === SURF.neon ? nd : side, PL);
        } else q([0, 0], [outer, -0.05], sf === SURF.wood ? wood : side, PL);
        q([outer, -0.1], [outer, -th2 * 0.45], sf === SURF.tarmac ? acc : side, PL); q([outer, -th2 * 0.45], [outer - 0.9, -th2], side, PL);
      }
      // back of a tall wall: planks, ribs and scaffolding
      if (o.lip || S[j].lip) {
        const bk = (e, c, d) => { const k = (e * C + c) * 3; return [0, 1, 2].map(a => pos[k + a] - nor[k + a] * d); };
        for (let c = 0; c < LAT; c++) g.quad(bk(i, c, th2), bk(j, c, th2), bk(j, c + 1, th2), bk(i, c + 1, th2), sf === SURF.wood ? ((c + (i >> 2)) & 1 ? wood2 : wood.map(v => v * 0.8)) : dark, PL);
        if (i % 4 === 0) for (const sd of [-1, 1]) { const l = o.lip?.[sd]; if (!l || l.len < 2) continue; const c0 = sd < 0 ? 0 : LAT, rib = []; for (let c = 0; c <= 14; c += 2) rib.push(bk(i, c0 - sd * c, th2 + 0.25)); g.tube(rib, 0.26, wood2, PL, 5);
          const top = bk(i, c0, th2 + 0.5), foot = [top[0] + o.r[0] * sd * 1.2, 0, top[2] + o.r[2] * sd * 1.2]; let b = land.h(foot[0], foot[2]) - 1, blocked = false;
          for (let q = 0; q < N; q += 2) { const v = S[q]; if (v.y > o.y - 3 || v.gap) continue; const d = Math.hypot(v.x - foot[0], v.z - foot[2]); if (d < v.w / 2 + 2) blocked = true; else if (v.lip && d < v.w / 2 + 22) { const e = v.lip[sd]; if (e) b = Math.max(b, v.y + e.R * (1 - Math.cos(e.len / e.R))); } }
          if (!blocked && top[1] - b > 2) { foot[1] = b; g.tube([top, foot], 0.3, wood, PL, 6); const mid = bk(i, c0 - sd * 8, th2 + 0.4); if (mid[1] - b > 3) g.tube([mid, [foot[0], Math.max(b + 1, mid[1] - 9), foot[2]]], 0.18, wood2, PL, 5); g.tube([[mix(top[0], foot[0], 0.35), mix(top[1], b, 0.35), mix(top[2], foot[2], 0.35)], bk(i, c0 - sd * 6, th2 + 0.4)], 0.16, wood2, PL, 5); } }
        if (S[j].lip) continue;
      }
      // underside
      const A = E(i, -1, -0.5, -th2), B = E(i, 1, -0.5, -th2), D = E(j, -1, -0.5, -th2), F = E(j, 1, -0.5, -th2); const f = o.edge; for (const [v, w] of [[A, i], [B, i], [D, j], [F, j]]) for (let k = 0; k < 3; k++) v[k] -= S[w].u[k] * f * 0.9;
      g.quad(A, D, F, B, sf === SURF.wood ? wood2 : dark.map(x => x * 1.6), PL);
      // ends at gaps
      if (S[i + 1].gap || (i > 0 && S[i - 1].gap)) { const e = S[i + 1].gap ? j : i, a0 = E(e, -1, 0.35, 0.02), b0 = E(e, 1, 0.35, 0.02), a1 = E(e, -1, -0.5, -th2), b1 = E(e, 1, -0.5, -th2); S[i + 1].gap ? g.quad(a1, b1, b0, a0, red, [0.3, 0.04, 0.25]) : g.quad(b1, a1, a0, b0, red, [0.3, 0.04, 0.25]); }
    }
    if (g.count) { const me = new THREE.Mesh(g.build(), sm); me.renderOrder = 6; group.add(me); }
  }
  // supports
  const clear = (x, z, y) => { for (let i = 0; i < N; i += 2) { const o = S[i]; if (o.y < y - 3 && !o.gap && Math.hypot(o.x - x, o.z - z) < o.w / 2 + 2.5) return false; } return true; };
  const sg = new Geo();
  for (let i = 6; i < N - 2; i += 12) {
    const o = S[i]; if (o.gap || o.loop) continue; const F = [o.f[0], 0, o.f[2]], R = [-F[2], 0, F[0]], tim = o.surf === SURF.wood || o.surf === SURF.dirt;
    const off = o.w * 0.28; for (const sd of tim ? [-1, 1] : [-1, 1]) {
      const x = o.x + o.r[0] * off * sd, z = o.z + o.r[2] * off * sd, top = o.y + o.r[1] * off * sd - (tim ? 0.8 : 1.3), b = land.h(x, z) - 1; if (top - b < 2 || !clear(x, z, o.y)) continue;
      if (tim) { sg.box([x, (top + b) / 2, z], 0.28, (top - b) / 2, 0.28, wood2, PL, R, F); if (sd > 0) for (let y = top - 1; y > b + 3; y -= 5) { const l = [o.x - o.r[0] * off, y - 3, o.z - o.r[2] * off], r = [x, y, z]; sg.tube([l, r], 0.14, wood, PL, 5); } }
      else { sg.box([x, (top + b) / 2, z], 0.75, (top - b) / 2, 0.55, wht, PL, R, F, 1); sg.box([x, top - 0.7, z], 1.25, 0.35, 0.75, acc, PL, R, F); sg.box([x, Math.max(b + 1.2, 0.6), z], 1.15, 0.8, 0.95, conc, PL, R, F); }
    }
  }
  // loop frame
  if (path.loopRange) {
    const li = S.map((o, i) => i).filter(i => S[i].loop), top = li.reduce((a, b) => S[a].u[1] < S[b].u[1] ? a : b), o = S[top];
    for (const i of li) if (i % 6 === 0) { const q = S[i], e = q.w / 2 + 0.6, A = [0, 1, 2].map(k => q.x * (k === 0) + q.y * (k === 1) + q.z * (k === 2) - q.r[k] * e - q.u[k] * 1.5), B = A.map((v, k) => v + q.r[k] * e * 2); sg.tube([A, B], 0.3, acc, [0.5, 0.05, 0], 6); }
    for (const sd of [-1, 1]) for (const dx of [-1, 1]) { const zz = o.z + o.r[2] * sd * 23.5, xx = o.x, gy = land.h(xx + dx * 16, zz) - 1; sg.tube([[xx + dx * 16, gy, zz], [xx + dx * 6, o.y - 8, zz], [xx, o.y + 1.4, o.z + o.r[2] * sd * 9]], 0.7, wht, PL, 10); }
  }
  // gates
  const labels = document.createElement('canvas'); labels.width = 1024; labels.height = 512; const x = labels.getContext('2d'); x.fillStyle = '#05070c'; x.fillRect(0, 0, 1024, 512); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'italic 800 118px "Barlow Condensed", sans-serif';
  [['START', '#ffffff'], ['CHECKPOINT', '#49d8ff'], ['FINISH', '#ffffff']].forEach(([t, c], i) => { x.fillStyle = i === 1 ? '#02131d' : '#05070c'; x.fillRect(0, i * 128, 1024, 128); if (i !== 1) for (let a = 0; a < 6; a++) for (let b = 0; b < 3; b++) { x.fillStyle = (a + b) & 1 ? '#fff' : '#111'; x.fillRect(a * 42, i * 128 + b * 42.7, 42, 42.7); x.fillRect(1024 - 252 + a * 42, i * 128 + b * 42.7, 42, 42.7); } x.fillStyle = c; x.fillText(t, 512, i * 128 + 70); });
  const lt = new THREE.CanvasTexture(labels); lt.anisotropy = 8; lt.generateMipmaps = true; lt.minFilter = THREE.LinearMipmapLinearFilter;
  const scr = mat({ uniforms: { uT: { value: lt } }, side: THREE.DoubleSide, vs: 'attribute vec2 aUv;varying vec2 vT;varying vec3 vW;void main(){vT=aUv;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: 'varying vec2 vT;varying vec3 vW;uniform sampler2D uT;void main(){vec3 c=texture2D(uT,vT).rgb;c=pow(c,vec3(2.2))*1.5+vec3(.004);float g=max(c.r,max(c.g,c.b));gl_FragColor=vec4(enc(haze(c,vW)),sat(g*.35));}' });
  const sp = [], suv = [], six = []; const gg = new Geo();
  const gate = (i, row) => {
    const o = S[i], tall = Math.max(0, ...[-1, 1].map(q => { const l = o.lip?.[q]; return l ? l.R * (1 - Math.cos(l.len / l.R)) : 0; })), side = Math.max(0, ...[-1, 1].map(q => { const l = o.lip?.[q]; return l ? l.R * Math.sin(Math.min(1.57, l.len / l.R)) : 0; })), hw = o.w / 2 + 1.5 + side, H = 8.6 + tall, // stands outside a tall wall and above it
      base = (u, h, d = 0) => [0, 1, 2].map(k => [o.x, o.y, o.z][k] + o.r[k] * u + o.u[k] * h + o.f[k] * d), col = row === 1 ? lin('#39cfff') : lin('#ffffff'), body = row === 1 ? lin('#e9eef2') : wht, R = o.r, F = o.f, Up = o.u;
    for (const sd of [-1, 1]) { gg.box(base(sd * (hw + 0.5), H / 2 - 1), 0.7, H / 2 + 1, 1.0, body, [0.55, 0.05, 0], R, F, 1, Up); gg.box(base(sd * (hw - 0.24), H / 2 - 0.2), 0.06, H / 2 - 0.6, 0.28, row === 1 ? lin('#22b8ff') : row === 2 ? red : acc, [0.3, 0.04, 1], R, F, 1, Up); }
    gg.box(base(0, H + 0.95), hw + 1.6, 1.25, 1.05, dark, [0.55, 0.05, 0], R, F, 1, Up); gg.box(base(0, H + 2.35), hw + 1.6, 0.16, 1.12, col, [0.3, 0.04, row === 1 ? 1 : 0.3], R, F, 1, Up); gg.box(base(0, H - 0.4), hw + 1.2, 0.1, 0.3, col, [0.3, 0.04, 0.9], R, F, 1, Up);
    const w = Math.min(hw, 8.4); for (const d of [-1.09, 1.09]) { const k = sp.length / 3, s = d < 0 ? 1 : -1; sp.push(...base(-w * s, H - 0.1, d), ...base(w * s, H - 0.1, d), ...base(w * s, H + 2.0, d), ...base(-w * s, H + 2.0, d)); const v1 = 1 - row * 0.25, v0 = v1 - 0.25; suv.push(0, v0, 1, v0, 1, v1, 0, v1); six.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  };
  gate(path.startI + 5, 0); for (const c of path.cps) gate(c, 1); gate(path.finishI, 2);
  const sge = new THREE.BufferGeometry(); sge.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sge.setAttribute('aUv', new THREE.Float32BufferAttribute(suv, 2)); sge.setIndex(six); const sme = new THREE.Mesh(sge, scr); sme.renderOrder = 7; group.add(sme);
  // corner boards: arrows on the outside of tight bends
  const bp = [], bu = [], bix = []; let last = -99;
  for (let i = 8; i < N - 8; i++) {
    const o = S[i]; if (o.gap || o.loop || Math.abs(o.k) < 1 / 78 || i - last < 13 || o.lip?.[-Math.sign(o.k)]) continue; last = i; const sd = -Math.sign(o.k), d = o.w / 2 + 2.6, c = [o.x + o.r[0] * sd * d, o.y + o.r[1] * sd * d, o.z + o.r[2] * sd * d]; let f = [-(o.r[0] * sd * 0.75 + o.f[0] * 0.66), 0, -(o.r[2] * sd * 0.75 + o.f[2] * 0.66)]; const l = Math.hypot(f[0], f[2]); f = f.map(v => v / l); const r = [f[2], 0, -f[0]], W = 2.6, y0 = 0.9, y1 = 3.3; // face normal f
    const P = (a, y, e = 0) => [c[0] + r[0] * a + f[0] * e, c[1] + y, c[2] + r[2] * a + f[2] * e]; const k = bp.length / 3; bp.push(...P(-W, y0, 0.14), ...P(W, y0, 0.14), ...P(W, y1, 0.14), ...P(-W, y1, 0.14)); const s = Math.sign(o.k); bu.push(0, 0, s, 1, 0, s, 1, 1, s, 0, 1, s); bix.push(k, k + 1, k + 2, k, k + 2, k + 3);
    gg.box(P(0, (y0 + y1) / 2), W + 0.18, (y1 - y0) / 2 + 0.18, 0.12, dark, PL, r, f); for (const a of [-1.7, 1.7]) gg.box(P(a, y0 - 1.4, -0.05), 0.12, 1.5, 0.12, steel, PL, r, f);
  }
  if (bix.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(bu, 3)); g.setIndex(bix); const me = new THREE.Mesh(g, mat({ uniforms: { uA: { value: cv('#ffb400') } }, vs: 'attribute vec3 aB;varying vec3 vB,vW;void main(){vB=aB;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fs: 'varying vec3 vB,vW;uniform vec3 uA;void main(){float x=vB.x*3.*vB.z,y=abs(vB.y-.5);float t=fract(x-uTime*1.4+y*1.1*vB.z*vB.z);float w=fwidth(x+y)*1.2;float a=smoothstep(0.,w,t)*smoothstep(.5+w,.5,t)*step(y,.43)*step(.03,vB.x)*step(vB.x,.97);vec3 c=mix(vec3(.012,.012,.02),uA*1.15,a);gl_FragColor=vec4(enc(haze(c,vW)),a*.45);}' })); me.renderOrder = 7; group.add(me); }
  for (const g of [sg, gg]) if (g.count) { const me = new THREE.Mesh(g.build(), sm); me.renderOrder = 8; me.frustumCulled = false; group.add(me); }
}

// ---- planting and props ----
function blob(g, c, r, col, seed, sub = 2, squash = 0.85) {
  const ic = new THREE.IcosahedronGeometry(1, sub), p = ic.attributes.position, nz = rng(seed), o1 = nz() * 9, o2 = nz() * 9, k0 = g.count, map = new Map(); const idx = [];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`; let v = map.get(key); if (v === undefined) { const b = 1 + 0.13 * Math.sin(x * 5 + o1) * Math.sin(y * 6 + o2) + 0.09 * Math.sin(z * 7 + o1 * 2); const t = 0.5 + 0.5 * y, sh = 0.5 + 0.62 * t; v = g.v(c[0] + x * r * b, c[1] + y * r * b * squash, c[2] + z * r * b, x, y, z, col.map(q => q * sh), [0.15, 0.03, 0]); map.set(key, v); } idx.push(v); }
  for (const i of idx) g.i.push(i); void k0;
}
function treeGeos(lod) {
  const tr = lin('#6d4a30'), wh = [1, 1, 1], s = lod ? 1 : 2, A = new Geo(), B = new Geo(), seg = lod ? 5 : 8;
  A.tube([[0, -1, 0], [0.1, 2, 0], [0.25, 4.2, 0.1]], [0.42, 0.3, 0.2], tr.map(v => v), [0.15, 0.03, 0], seg);
  if (!lod) { A.tube([[0.1, 2.4, 0], [1.3, 4, 0.5]], [0.17, 0.1], tr, [0.15, 0.03, 0], 5); A.tube([[0.1, 2.8, 0], [-1.2, 4.2, -0.4]], [0.17, 0.1], tr, [0.15, 0.03, 0], 5); }
  const bl = lod ? [[0.1, 5.4, 0, 2.7]] : [[0.2, 6.2, 0, 2.1], [1.7, 4.9, 0.6, 1.65], [-1.5, 5, -0.5, 1.75], [0.2, 4.8, -1.7, 1.55], [-0.3, 5, 1.7, 1.6]]; bl.forEach((b, i) => blob(A, b, b[3], wh, i + 3, s));
  B.tube([[0, -1, 0], [0, 2.4, 0]], [0.32, 0.24], tr, [0.15, 0.03, 0], seg);
  const tiers = lod ? 3 : 5, sg = lod ? 7 : 12; for (let t = 0; t < tiers; t++) { const f = t / tiers, y = 1.5 + f * 7.2, r = 2.35 * (1 - f * 0.78), h = 3.4 * (1 - f * 0.35), k = B.count; for (let j = 0; j <= sg; j++) { const a = j / sg * 6.283 + t, w = lod ? 1 : 1 + 0.12 * (j & 1 ? 1 : -1), c = Math.cos(a), d = Math.sin(a); B.v(c * r * w, y - (j & 1 && !lod ? 0.35 : 0), d * r * w, c * 0.85, 0.45, d * 0.85, [0.62 + 0.3 * f, 0.62 + 0.3 * f, 0.62 + 0.3 * f], [0.15, 0.03, 0]); B.v(c * 0.06, y + h, d * 0.06, c * 0.5, 0.85, d * 0.5, [1.12, 1.12, 1.12], [0.15, 0.03, 0]); if (j) { const q = k + j * 2; B.i.push(q - 2, q - 1, q, q, q - 1, q + 1); } } }
  return [A.build(), B.build()];
}
const _m = new M4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _p = new V3(), _c = new THREE.Color();
class Scatter { // instances split into tiles, near tiles use the detailed mesh
  constructor(geos, mats, tile, lodDist, maxDist) { this.geos = geos; this.mats = mats; this.tile = tile; this.lodDist = lodDist; this.maxDist = maxDist; this.t = new Map(); this.list = []; }
  add(x, y, z, ry, s, col, sy = s, tilt = 0) { const k = Math.floor(x / this.tile) + ',' + Math.floor(z / this.tile); let a = this.t.get(k); if (!a) this.t.set(k, a = []); _e.set(tilt, ry, tilt * 0.6); a.push({ m: new M4().compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(s, sy, s)), c: col }); }
  build(group, order) {
    for (const a of this.t.values()) { const e = { c: new V3(), me: [] }; for (const o of a) e.c.add(_p.setFromMatrixPosition(o.m)); e.c.multiplyScalar(1 / a.length); this.geos.forEach((g, l) => { const me = new THREE.InstancedMesh(g, this.mats, a.length); a.forEach((o, i) => { me.setMatrixAt(i, o.m); me.setColorAt(i, _c.setRGB(...o.c)); }); me.computeBoundingSphere(); me.renderOrder = order; me.visible = l === this.geos.length - 1; group.add(me); e.me.push(me); }); this.list.push(e); }
  }
  update(cam) { for (const e of this.list) { const d = Math.hypot(e.c.x - cam.x, e.c.z - cam.z), l = d < this.lodDist ? 0 : 1; e.me.forEach((m, i) => { m.visible = d < this.maxDist && (e.me.length === 1 || i === l); }); } }
}
function planting(path, land, th, def, group) {
  const r = rng((def.seed || 7) * 31), { S, N } = path, scat = [], leaf = th.trees.leaf.map(h => lin(h));
  const lm = mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { SWAY: '.0022', LEAF: 1 } }), near = treeGeos(0), far = treeGeos(1);
  const kinds = [0, 1].map(i => new Scatter([near[i], far[i]], lm, 150, 165, 1500)); let n = 0, tries = 0; const E = land.ext * 0.9;
  while (n < th.trees.n && tries++ < 40000) {
    const x = land.cx + (r() * 2 - 1) * E, z = land.cz + (r() * 2 - 1) * E, d = land.nearRoad(x, z); if (d < 9) continue; const h = land.h(x, z); if (h < 2.6) continue; const sl = Math.abs(land.h(x + 3, z) - h) + Math.abs(land.h(x, z + 3) - h); if (sl > 2.6) continue;
    const cl = land.nz.fbm(x * 0.012, z * 0.012, 3); if (cl < -0.02 + r() * 0.12 - (d < 40 ? 0.12 : 0)) continue; const k = r() + land.nz.n(x * 0.008 + 50, z * 0.008) * 0.6 < th.trees.kinds[0] ? 0 : 1, s = 0.75 + r() * 0.75, a = leaf[(r() * 3) | 0], b = leaf[(r() * 3) | 0], t = r(); kinds[k].add(x, h - 0.2, z, r() * 6.3, s, a.map((v, i) => mix(v, b[i], t) * (0.85 + r() * 0.3)), s * (0.85 + r() * 0.4)); n++;
  }
  kinds.forEach(k => k.build(group, 12)); scat.push(...kinds);
  // rocks
  const rg = new Geo(), rl = new Geo(); for (const [g, sb] of [[rg, 2], [rl, 1]]) { const ic = new THREE.IcosahedronGeometry(1, sb), p = ic.attributes.position; const V = []; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const b = 0.8 + 0.28 * Math.round(2 * Math.sin(x * 3 + 1) * Math.cos(z * 3.3)) / 2 + 0.12 * Math.sin(y * 5 + x * 2); V.push([x * b, y * b * 0.8, z * b]); } for (let i = 0; i < V.length; i += 3) { const e = V[i + 1].map((q, k) => q - V[i][k]), f = V[i + 2].map((q, k) => q - V[i][k]); let nn = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...nn) || 1; nn = nn.map(q => q / l); for (let k = 0; k < 3; k++) g.i.push(g.v(...V[i + k], ...nn, [1, 1, 1].map(q => q * (0.8 + 0.25 * nn[1])), [0.2, 0.03, 0])); } }
  const rm = mat({ vs: solidVS, fs: solidFS, vertexColors: true }), rocks = new Scatter([rg.build(), rl.build()], rm, 170, 130, 900), rc = lin(th.cliff[0]).map((v, i) => mix(v, lin(th.cliff[1])[i], 0.4)); n = 0; tries = 0;
  while (n < 420 && tries++ < 20000) { const x = land.cx + (r() * 2 - 1) * E, z = land.cz + (r() * 2 - 1) * E, d = land.nearRoad(x, z); if (d < 8) continue; const h = land.h(x, z); if (h < -2.5) continue; const sl = Math.abs(land.h(x + 3, z) - h) + Math.abs(land.h(x, z + 3) - h); if (sl < 1.8 && r() > 0.06 && !(h < 2.5 && r() < 0.3)) continue; const s = 0.7 + r() * r() * 4.2; rocks.add(x, h - s * 0.25, z, r() * 6, s, rc.map(v => v * (0.8 + r() * 0.4)), s * (0.6 + r() * 0.6), r() * 0.6); n++; }
  rocks.build(group, 11); scat.push(rocks);
  // grass tufts beside the road
  if (def.tufts !== false) {
    const tg = new Geo(); for (let b = 0; b < 7; b++) { const a = b * 2.4, R = 0.1 + 0.3 * (b % 3) / 2, x = Math.cos(a) * R, z = Math.sin(a) * R, w = 0.055, H = 0.5 + 0.35 * ((b * 37) % 10) / 10, lx = Math.cos(a) * 0.24, lz = Math.sin(a) * 0.24, px = -Math.sin(a) * w, pz = Math.cos(a) * w, k = tg.count; tg.v(x - px, -0.1, z - pz, 0, 1, 0, [0.5, 0.5, 0.5], [0.1, 0.02, 0]); tg.v(x + px, -0.1, z + pz, 0, 1, 0, [0.5, 0.5, 0.5], [0.1, 0.02, 0]); tg.v(x + lx, H, z + lz, 0, 1, 0, [1.35, 1.35, 1.35], [0.1, 0.02, 0]); tg.i.push(k, k + 1, k + 2); }
    const tm = mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { SWAY: '.12' }, side: THREE.DoubleSide }), tufts = new Scatter([tg.build()], tm, 40, 0, 95), gc = th.grass.map(h => lin(h));
    for (let i = 0; i < N; i++) { const o = S[i]; if (o.gap || o.loop) continue; for (let k = 0; k < 14; k++) { const sd = r() < 0.5 ? -1 : 1, d = o.w / 2 + 1 + r() * r() * 24, x = o.x + o.r[0] * sd * d + (r() - 0.5) * 2, z = o.z + o.r[2] * sd * d + (r() - 0.5) * 2, h = land.h(x, z); if (h < 2.6 || o.y - h > 9 || land.nearRoad(x, z) < 0.6) continue; const sl = Math.abs(land.h(x + 2, z) - h) + Math.abs(land.h(x, z + 2) - h); if (sl > 1.7) continue; const s = 0.8 + r() * 1.1, g = gc[(r() * 3) | 0]; tufts.add(x, h, z, r() * 6, s, g.map(v => v * (0.9 + 0.4 * r()))); } }
    tufts.noShadow = true; const sub = new THREE.Group(); sub.userData.noShadow = true; tufts.build(sub, 13); group.add(sub); scat.push(tufts);
  }
  return scat;
}

function props(path, land, th, def, group) {
  const { S, N } = path, r = rng(99), wht = lin(th.structure), acc = lin(th.accent), red = lin(th.accent2), dark = lin('#2a2f3a'), conc = lin('#b9bcc0'), PL = [0.3, 0.04, 0], g = new Geo(), people = [];
  // grandstands: beside start, finish and any def.stands, set back so that a car running wide does not end up in the seats
  const stand = (i, sd, len = 40, rows = 7) => {
    const o = S[i], F = [o.f[0], 0, o.f[2]], l = Math.hypot(F[0], F[2]); F[0] /= l; F[2] /= l; const R = [-F[2] * sd, 0, F[0] * sd], y0 = o.y + 1.6, base = o.w / 2 + 15, deep = rows * 1.5; const P = (a, b, h) => [o.x + F[0] * a + R[0] * b, y0 + h, o.z + F[2] * a + R[2] * b];
    for (const a of [-len / 2, 0, len / 2]) for (const b of [base - 3, base + deep + 3]) { const q = P(a, b, 0); if (land.nearRoad(q[0], q[2]) < 6) return; } // another road is in the way
    let gy = 1e9; for (const a of [-len / 2, len / 2]) for (const b of [base, base + deep]) { const q = P(a, b, 0); gy = Math.min(gy, land.h(q[0], q[2])); } const hh = Math.max(2, y0 - gy + 2), seat = acc.map(v => v * 0.8), step = conc.map(v => v * 0.8), face = Math.atan2(-R[0], -R[2]);
    for (let k = 0; k < rows; k++) {
      const d = base + k * 1.5, h = k * 0.75; g.box(P(0, d, h - 0.6), len / 2, 0.6, 0.75, step, PL, F, R);
      for (let b = 0; b < 4; b++) { const a = (b - 1.5) * len / 4, w = len / 8 - 0.55; g.box(P(a, d + 0.42, h + 0.42), w, 0.05, 0.24, seat, PL, F, R); g.box(P(a, d + 0.66, h + 0.66), w, 0.24, 0.04, seat, PL, F, R); // blocks of seats with stairs between them
        for (let u = -w + 0.4; u < w - 0.2; u += 0.8) if (r() < 0.62) people.push([...P(a + u + (r() - 0.5) * 0.2, d - 0.12, h), r(), face + (r() - 0.5) * 0.7]); }
    }
    g.box(P(0, base + deep / 2 - 0.75, -1.1 - hh / 2), len / 2, hh / 2, deep / 2, dark.map(v => v * 1.8), PL, F, R);
    g.box(P(0, base - 1.3, -0.1), len / 2, 0.75, 0.07, wht, PL, F, R); g.box(P(0, base - 1.38, 0.0), len / 2, 0.22, 0.05, acc, PL, F, R); g.box(P(0, base - 1.3, -1 - hh / 2), len / 2, hh / 2, 0.5, dark.map(v => v * 1.8), PL, F, R); // front wall
    for (let a = -len / 2; a <= len / 2 + 0.1; a += len / 4) g.tube([P(a, base + deep + 0.4, -hh), P(a, base + deep, 9.5), P(a, base + deep * 0.45, 11.6)], [0.36, 0.3, 0.2], wht, PL, 8);
    // canopy
    for (let a = 0; a < 10; a++) { const u0 = -len / 2 - 1 + (len + 2) * a / 10, u1 = u0 + (len + 2) / 10, c = a & 1 ? wht : acc; let pr; for (let b = 0; b <= 8; b++) { const t = b / 8, q = [base + deep + 1.5 - t * (deep + 1), 9.4 + 2.8 * Math.sin(t * 2.1)]; if (pr) { g.quad(P(u0, pr[0], pr[1]), P(u1, pr[0], pr[1]), P(u1, q[0], q[1]), P(u0, q[0], q[1]), c, [0.4, 0.04, 0]); g.quad(P(u0, q[0], q[1] - 0.12), P(u1, q[0], q[1] - 0.12), P(u1, pr[0], pr[1] - 0.12), P(u0, pr[0], pr[1] - 0.12), c, [0.2, 0.04, 0]); } pr = q; } }
  };
  const st = def.stands || [[path.startI + 10, -1], [path.startI + 36, 1], [path.finishI + 6, 1], [path.finishI - 22, -1], [path.finishI + 30, -1]]; for (const [i, sd, l] of st) stand(Math.min(N - 3, i), sd, l);
  // flags along start and finish
  const fl = []; for (const c of [path.startI, path.finishI]) for (let i = c - 20; i < c + 60; i += 7) { const o = S[Math.max(0, Math.min(N - 1, i))]; for (const sd of [-1, 1]) { const d = o.w / 2 + 3, x = o.x + o.r[0] * sd * d, z = o.z + o.r[2] * sd * d; g.tube([[x, Math.max(land.h(x, z) - 1, -6), z], [x, o.y + 9, z]], 0.09, lin('#d8dde2'), [0.7, 0.3, 0], 6); fl.push([x, o.y + 9, z, (i / 7) & 1]); } }
  const sm = mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { TWOSIDE: 1 }, side: THREE.DoubleSide }), me = new THREE.Mesh(g.build(), sm); me.frustumCulled = false; me.renderOrder = 9; group.add(me);
  // flags cloth
  { const p = [], c = [], q = [], ix = []; for (const [x, y, z, k] of fl) for (let a = 0; a <= 6; a++) for (let b = 0; b <= 1; b++) { p.push(x, y - b * (3.4 - a * 0.1), z); q.push(a / 6, b, x * 0.3 + z * 0.2); c.push(...(k ? acc : red)); if (a && b) { const v = p.length / 3 - 1; ix.push(v - 3, v - 2, v - 1, v - 1, v - 2, v); } } const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); ge.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); ge.setAttribute('aF', new THREE.Float32BufferAttribute(q, 3)); ge.setIndex(ix); const m = new THREE.Mesh(ge, mat({ vertexColors: true, side: THREE.DoubleSide, vs: 'attribute vec3 aF;uniform float uTime;varying vec3 vW,vC,vN;void main(){vec3 p=position;float t=aF.x,w=sin(uTime*6.+aF.z-t*5.);p.x+=t*1.7;p.z+=t*.7+w*t*.32;p.y+=cos(uTime*4.+aF.z-t*4.)*t*.12;vN=normalize(vec3(-.4-cos(uTime*6.+aF.z-t*5.)*.7,.15,1.));vC=color;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fs: 'varying vec3 vW,vC,vN;void main(){vec3 n=normalize(vN);if(dot(n,cameraPosition-vW)<0.)n=-n;gl_FragColor=vec4(enc(haze(lit(vC,n,vW,.2,.03,1.,1.)+vC*uSunCol*.12,vW)),0.);}' })); m.frustumCulled = false; m.renderOrder = 9; m.userData.noShadow = true; group.add(m); }
  // crowd: a detailed person near the camera, a simple one farther off. Colours, pose and movement come from the CROWD part of the shader in gfx.js
  if (people.length) {
    const geos = [0, 1].map(far => {
      const G = new Geo(), W = [1, 1, 1], s = far ? 4 : 8, m = (part, arm = 0) => [part, arm, 0];
      const oval = (pts, part, seg = s) => { let k0; pts.forEach(([y, rx, rz, z = 0], i) => { const k = G.count, q = pts[Math.min(pts.length - 1, i + 1)], b = pts[Math.max(0, i - 1)], ny = (b[1] - q[1]) / ((q[0] - b[0]) || 1); for (let j = 0; j <= seg; j++) { const a = j / seg * 6.2832 + (far ? 0.785 : 0), c = Math.cos(a), d = Math.sin(a), l = Math.hypot(1, ny); G.v(c * rx, y, d * rz + z, c / l, ny / l, d / l, W, m(part)); if (i && j) { const v = G.count - 1; G.i.push(k0 + j - 1, v - 1, k0 + j, k0 + j, v - 1, v); } } k0 = k; }); };
      for (const q of [-1, 1]) {
        G.tube([[q * 0.1, 0.06, 0], [q * 0.105, 0.48, 0.015], [q * 0.095, 0.9, 0]], [0.055, 0.07, 0.095], W, m(3), far ? 3 : 6); if (!far) G.box([q * 0.1, 0.045, 0.05], 0.055, 0.045, 0.13, W, m(4));
        G.tube([[q * 0.2, 1.42, 0], [q * 0.235, 1.18, 0]], [0.062, 0.052], W, m(0, q), far ? 3 : 6); G.tube([[q * 0.235, 1.18, 0], [q * 0.24, 0.93, 0.04], [q * 0.24, 0.83, 0.05]], [0.043, 0.036, 0.045], W, m(1, q), far ? 3 : 6);
      }
      oval([[0.84, 0.15, 0.105], [0.95, 0.165, 0.115], [1.12, 0.155, 0.105], [1.32, 0.205, 0.12], [1.43, 0.19, 0.1], [1.48, 0.07, 0.06]], 0);
      oval([[1.45, 0.055, 0.055], [1.53, 0.055, 0.06, 0.01], [1.56, 0.075, 0.085, 0.015], [1.62, 0.092, 0.105, 0.012], [1.7, 0.094, 0.108, 0.005], [1.77, 0.07, 0.08]], 1);
      oval([[1.6, 0.085, 0.07, -0.045], [1.66, 0.104, 0.1, -0.022], [1.72, 0.108, 0.118, -0.006], [1.78, 0.088, 0.1, -0.004], [1.825, 0.04, 0.045], [1.83, 0.001, 0.001]], 2);
      return G.build();
    });
    const cm = mat({ vs: solidVS, fs: solidFS, vertexColors: true, defines: { CROWD: 1 }, side: THREE.DoubleSide }), sc = new Scatter(geos, cm, 22, 48, 240), pal = ['#d8453c', '#f1efe9', '#e9b234', '#2f7fc4', '#3b8f68', '#3a4152', '#dd7a3a', th.accent, '#8fb7d6', '#7a4a8c'].map(h => lin(h));
    for (const [x, y, z, k, ry] of people) sc.add(x, y, z, ry, 0.93 + k * 0.14, pal[(k * 97 % 1) * pal.length | 0]);
    const sub = new THREE.Group(); sub.userData.noShadow = true; sc.build(sub, 9); group.add(sub); props.crowd = sc;
  }
  // hot-air balloons
  const bal = new THREE.Group(), many = th.decor === 'christmas' ? 0 : 7, pals = [[acc, wht], [red, lin('#ffd24a')], [lin('#1c6fe0'), wht], [lin('#ff8a1f'), lin('#e2325a')], [lin('#2aa85c'), lin('#fff1a8')]]; for (let b = 0; b < many; b++) { const [c1, c2] = pals[b % 5], G = new Geo(), seg = 24, rings = 14; const pr = t => [Math.sin(Math.min(1, t * 1.02) * 2.72) ** 0.8 * 9.2 + 0.4 * (1 - t), 20 * (1 - (1 - Math.cos(t * 2.75)) / 1.93)]; for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) { const [R, y] = pr(i / rings), [R2, y2] = pr(Math.min(1, i / rings + 0.02)), a = j / seg * 6.2832, bul = 1 + 0.02 * Math.cos(a * 12), dy = y2 - y, dr = R2 - R, l = Math.hypot(dy, dr) || 1; const k = b % 2 ? (i % 6 < 3) : ((j >> 1) & 1); G.v(Math.cos(a) * R * bul, y, Math.sin(a) * R * bul, Math.cos(a) * -dy / l, dr / l, Math.sin(a) * -dy / l, k ? c1 : c2, [0.35, 0.04, 0.02]); if (i && j) { const v = G.count - 1; G.i.push(v - seg - 2, v - seg - 1, v - 1, v - 1, v - seg - 1, v); } } G.box([0, -4.4, 0], 1, 0.8, 1, lin('#8a5a30'), PL); for (const x of [-0.9, 0.9]) for (const z of [-0.9, 0.9]) G.tube([[x, -3.6, z], [x * 1.3, 0.6, z * 1.3]], 0.05, dark, PL, 4); const a = b * 2.4 + 0.5, R = land.half * (0.45 + 0.55 * ((b * 7) % 5) / 5), m = new THREE.Mesh(G.build(), sm); m.position.set(land.cx + Math.cos(a) * R, 85 + (b * 37) % 60, land.cz + Math.sin(a) * R); m.userData.y = m.position.y; m.userData.noShadow = true; m.renderOrder = 14; bal.add(m); } bal.userData.noShadow = true; group.add(bal);
  return { tick: t => bal.children.forEach((m, i) => { m.position.y = m.userData.y + Math.sin(t * 0.25 + i * 2) * 3; m.rotation.y = t * 0.03 + i; }), crowd: props.crowd };
}

export function buildWorld(path, road, def, th, land) {
  const group = new THREE.Group(); group.matrixAutoUpdate = false;
  roadMeshes(path, road, th, group); structures(path, road, land, th, group); landMeshes(land, th, group); const scat = planting(path, land, th, def, group), pr = props(path, land, th, def, group); if (pr.crowd) scat.push(pr.crowd); const deco = decorate(path, land, th, def, group, Scatter); scat.push(...deco.scat);
  group.traverse(o => { o.matrixAutoUpdate = o.parent && o.parent.children.includes(o) && o.userData.y !== undefined; if (!o.matrixAutoUpdate) o.updateMatrix(); });
  return { group, update: (cam, t) => { for (const s of scat) s.update(cam); pr.tick(t); deco.tick(t); } };
}
