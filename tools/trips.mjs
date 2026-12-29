// Paints the skies of the trippy places: `spores` over the mushroom valley, `prism` over the mirror sea, `poster` over the striped hills.
// node tools/trips.mjs <name> <out.png> [width], then: python3 -c "from PIL import Image;Image.open('out.png').convert('RGB').save('assets/sky/<name>.webp',quality=90,method=6)"
// Like tools/nebula.mjs: the upper half of the sky, stored as c = L / (1 + L). The sun stands at AT and at the height H, which js/weather.js repeats.
import { createRequire } from 'module'; import fs from 'fs'; const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const [,, name = 'spores', out = name + '.png', W = 4096] = process.argv, AT = .5, TILE = 256, H = { spores: 16, prism: 20, poster: 17, op: 24, city: 11, deep: 52, eyes: 21 }[name];
const HEAD = `#version 300 es
precision highp float;out vec4 o;uniform vec2 off,size;const float PI=3.14159265;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
const mat3 R=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fbm(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*n3(p);p=R*p*2.03+7.1;a*=.5;}return s;}
vec3 warp(vec3 p,float k){return p+k*(vec3(fbm(p*.9+1.7,3),fbm(p*.9+9.2,3),fbm(p*.9+4.4,3))*2.-.95);}
vec3 dirOf(float az,float el){return vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));}
// where d lies on a round picture around the direction c, 1 at the angular radius r
vec2 disc(vec3 d,vec3 c,float r){vec3 x=normalize(cross(vec3(0,1,0),c)),y=cross(c,x);return vec2(dot(d,x),dot(d,y))/sin(r)*(dot(d,c)>0.?1.:99.);}
vec3 stars(vec3 d,float veil){vec3 c=vec3(0.);for(int k=0;k<3;k++){float s=k==0?95.:k==1?170.:300.;vec3 e=d*s,i=floor(e);float h=h3(i+float(k)*37.);if(h>(k==0?.9945:k==1?.990:.983)){vec3 at=i+.5+.35*(vec3(h3(i+1.3),h3(i+5.1),h3(i+8.7))-.5);float r=length(e-at)/s*651.9;c+=mix(vec3(.75,.85,1.),vec3(1.,.90,.86),h3(i+2.2))*(pow(h3(i+3.3),7.)*(k==0?26.:k==1?8.:2.5)+.35)*exp(-r*r*(k==0?.85:1.5))*veil;}}return c;}
`;
const SKY = {
  // marbled gas in violet, magenta and amber, a ringed planet and its moon
  spores: `vec3 sky(vec3 d,float az,float el){
   float front=.5+.5*cos(az);vec3 p=d*vec3(1.5,2.7,1.5)+vec3(4.,2.,7.),w=warp(p,1.5),w2=warp(w*1.2+3.,.9);
   float f=fbm(w2*.9,6),band=sin((f*7.5+w2.y*1.5+w.x*.7)*PI),thin=sin((f*23.+w2.x*2.5)*PI),line=pow(1.-abs(band),5.),hair=pow(1.-abs(thin),7.),body=smoothstep(-.7,.9,band);
   float up=smoothstep(1.35,.05,el),k=smoothstep(.30,.68,f+.10*front);
   vec3 night=mix(vec3(.013,.006,.040),vec3(.055,.012,.105),smoothstep(1.2,.1,el)),vio=vec3(.17,.035,.44),mag=vec3(.66,.045,.40),amb=vec3(1.35,.42,.08),mint=vec3(.04,.66,.70);
   vec3 c=night;float g=(.25+.75*up)*(.45+.75*front);
   c+=vio*body*k*1.2*g;float t2=smoothstep(.38,.62,fbm(w*1.3+20.,4));c+=mix(mag,mint*.55,t2)*pow(body,2.)*k*(.35+.85*exp(-el*2.6))*g;c+=mix(mag,amb,smoothstep(.25,.0,el-.15*front)*.7+.3*k)*line*(.45+.7*k)*g;c+=mint*hair*smoothstep(.45,.62,f)*.60*g;c*=.72+.55*fbm(w2*5.,4);
   c+=mix(mag,amb,.45)*(.95*exp(-el*8.)*pow(front,1.5)+.20*exp(-el*4.));c+=stars(d,(1.-.8*k*body)*smoothstep(.05,.3,el));
   // the planet: banded, lit from the left, with a ring
   vec3 pc=dirOf(-.55,.50);vec2 q=disc(d,pc,.235);float r=length(q);mat2 t=mat2(cos(.42),-sin(.42),sin(.42),cos(.42));vec2 a=t*q;
   vec2 e=vec2(a.x,a.y*4.3);float rr=length(e),ring=smoothstep(1.28,1.33,rr)*smoothstep(2.12,2.06,rr)*(.55+.45*sin(rr*46.)*sin(rr*17.+1.))*(1.-.85*smoothstep(.035,.0,abs(rr-1.78)-.02));
   if(r<1.02){vec3 n=vec3(a,sqrt(max(0.,1.-r*r)));float b=a.y*3.2+.22*fbm(vec3(a*2.6,3.),4)*2.+.12*sin(a.x*3.),st=.5+.5*sin(b*5.2),s2=.5+.5*sin(b*13.+1.);vec3 pl=mix(mix(vec3(.95,.30,.16),vec3(.95,.66,.34),st),vec3(.55,.08,.36),s2*.45);float lt=pow(clamp(dot(n,normalize(vec3(-.72,.38,.55))),0.,1.),.8);float sh=1.-.55*smoothstep(.10,.0,abs(a.y+.13-.05*a.x*a.x)-.05);pl=pl*(lt*1.55*sh+.030)+vec3(.9,.16,.50)*pow(1.-n.z,3.)*.34;c=mix(c,pl,smoothstep(1.01,.985,r));}
   float before=smoothstep(-.01,.01,-a.y);c=mix(c,vec3(1.25,.70,.62)*(.5+.5*smoothstep(1.3,-1.2,a.x)),ring*.80*(r<1.?before:1.));c+=vec3(.75,.12,.42)*.24*exp(-max(r-1.,0.)*3.2);
   vec2 m=disc(d,dirOf(.62,.30),.045);float mr=length(m);if(mr<1.05){vec3 n=vec3(m,sqrt(max(0.,1.-mr*mr)));c=mix(c,vec3(.45,1.05,.95)*(pow(clamp(dot(n,normalize(vec3(-.8,.3,.4))),0.,1.),.7)*(.6+.5*fbm(n*4.,4))+.03),smoothstep(1.03,.95,mr));}c+=vec3(.05,.40,.36)*.5*exp(-mr*1.1);
   return c;}`,
  // a kaleidoscope: ten mirrored fields of liquid light in deep space, around a dark star with a ring of fire
  prism: `vec3 film(float x){x=fract(x)*4.;vec3 a=vec3(.10,.16,1.),b=vec3(.62,.10,1.),c=vec3(1.,.16,.50),d=vec3(.08,.90,1.);float f=smoothstep(0.,1.,fract(x));return x<1.?mix(a,b,f):x<2.?mix(b,c,f):x<3.?mix(c,d,f):mix(d,a,f);}
   vec3 sky(vec3 d,float az,float el){const float N=10.;float s=2.*PI/N,a=mod(az+s*.5,s)-s*.5;float m=sqrt(a*a+.00004)*N/PI,y=el*1.75;
   // each field is mirrored again on its diagonals, so petals open one above the other
   vec2 q=vec2(m,y);for(int i=0;i<3;i++){float k=.44+.10*float(i);q=abs(q-vec2(k,k*.9));q=mat2(.80,-.60,.60,.80)*q;}
   vec3 w=warp(vec3(q*2.1,2.),.55);float f=fbm(w*1.5,6),r1=pow(1.-abs(sin(f*15.+length(q)*5.)),9.),r2=pow(1.-abs(sin(f*31.-length(q)*9.)),16.),body=smoothstep(.36,.66,f);
   float low=exp(-el*1.25),fade=smoothstep(1.52,.75,el);vec3 c=mix(vec3(.003,.003,.012),vec3(.018,.010,.052),exp(-el*2.));
   float hue=el*.62+f*.55+.06*length(q);c+=film(hue)*body*.17*(.3+low)*fade;c+=film(hue+.12)*r1*.80*(.25+low)*fade;c+=film(hue+.45)*r2*body*.50*(.2+low)*fade;c+=vec3(1.)*pow(r1*body,3.)*.8*low;
   c+=stars(d,1.-.7*body)*.9;c+=mix(vec3(.55,.10,.95),vec3(.06,.55,.95),.5+.5*cos(az*2.))*(.55*exp(-el*13.)+.16*exp(-el*4.5));
   vec3 bc=dirOf(0.,${(20 * Math.PI / 180).toFixed(4)});vec2 b=disc(d,bc,.17);float r=length(b),an=atan(b.y,b.x);c*=mix(1.,.12+.88*smoothstep(1.,3.2,r),1.);
   float sw=fbm(vec3(cos(an+r*2.2)*2.4,sin(an+r*2.2)*2.4,r*2.4),6);vec3 hot=mix(vec3(1.,.78,.95),mix(vec3(1.,.14,.52),vec3(.20,.12,1.),smoothstep(1.5,2.9,r)),smoothstep(1.02,1.45,r));c+=hot*smoothstep(1.00,1.10,r)*exp(-(r-1.05)*1.75)*(.25+4.2*pow(sw,2.2))*1.7;
   vec2 e=mat2(cos(.30),-sin(.30),sin(.30),cos(.30))*b;e.y*=6.5;float er=length(e),dk=smoothstep(1.35,1.6,er)*smoothstep(3.6,2.2,er)*(.55+.45*sin(er*19.));
   c+=vec3(1.,.95,1.)*exp(-pow((r-1.05)/.028,2.))*4.;c*=mix(1.,smoothstep(.97,1.02,r),step(r,1.03));c+=mix(vec3(1.4,.75,.95),vec3(.45,.25,1.4),smoothstep(1.6,3.2,er))*dk*(r<1.1&&e.y>0.?0.:1.)*1.1;
   return c;}`,
  // a poster from 1969: a sun in rings, wavy rays, clouds with bands
  poster: `vec3 L(float a,float b,float c){return pow(vec3(a,b,c)/255.,vec3(2.2));}
   vec3 pal(float x){x=fract(x)*6.;vec3 a[7];a[0]=L(255.,205.,92.);a[1]=L(255.,150.,66.);a[2]=L(242.,88.,84.);a[3]=L(214.,66.,128.);a[4]=L(122.,74.,168.);a[5]=L(38.,150.,164.);a[6]=a[0];int i=int(x);float f=fract(x),w=.07;return mix(a[i],a[i+1],smoothstep(1.-w,1.,f));}
   vec3 sky(vec3 d,float az,float el){vec3 sc=dirOf(0.,${(17 * Math.PI / 180).toFixed(4)});float an=acos(clamp(dot(d,sc),-1.,1.));vec3 x=normalize(cross(vec3(0,1,0),sc)),y=cross(sc,x);float th=atan(dot(d,y),dot(d,x));
   vec3 base=mix(L(255.,226.,178.),mix(L(120.,208.,206.),L(36.,112.,160.),smoothstep(.35,1.3,el)),smoothstep(.02,.50,el));
   // rays that sway, wider with distance
   float sway=th+.22*sin(an*5.2-.6)+.06*sin(an*13.);float ray=sin(sway*16.),rw=fwidth(sway*16.)+.02;float on=smoothstep(-rw,rw,ray);vec3 rc=mix(L(255.,196.,120.),mix(L(255.,142.,110.),L(196.,88.,150.),smoothstep(.7,1.9,an)),smoothstep(.2,.9,an));
   vec3 c=mix(base,rc,on*mix(.85,.34,smoothstep(.25,2.6,an)));
   // the sun
   float R=.30,k=an/R;if(k<1.){float n=(1.-k)*5.;c=pal(.02+floor(n)/6.);float f=fract(n);c=mix(L(255.,240.,206.),c,smoothstep(.0,.03,f-.10));if(k<.2)c=L(255.,246.,220.)*1.9;}else c=mix(L(255.,240.,206.),c,smoothstep(1.,1.012,k-.025));
   c+=L(255.,220.,150.)*.55*exp(-max(an-R,0.)*4.5);
   // clouds: rounded heaps with bands along their edge
   for(int l=0;l<3;l++){float fl=float(l),F=(5.+fl*3.),u=az/(2.*PI)*F*2.+fl*3.7,top=0.;for(int j=-1;j<=1;j++){float i=floor(u)+float(j),m=mod(i,F*2.);float h=h3(vec3(m,fl,3.)),q=h3(vec3(m,fl,9.));vec2 g=vec2((u-i-.5-.5*(q-.5))/(.62+.35*h),0.);float ht=(.05+.15*h)*(1.1-.25*fl);top=max(top,ht*sqrt(max(0.,1.-g.x*g.x)));}
    top+=.022*(2.-fl)+.010;float in_=top-el;if(in_>-.002){float n=in_/.017;vec3 cc=n<1.?L(255.,244.,220.):n<2.?mix(L(255.,170.,120.),L(120.,205.,200.),fl*.5):n<3.?mix(L(242.,100.,100.),L(60.,160.,176.),fl*.5):n<4.?mix(L(200.,70.,130.),L(52.,110.,160.),fl*.5):mix(L(120.,70.,160.),L(70.,78.,150.),fl*.5);c=mix(c,cc,smoothstep(-.001,.001,in_));}}
   c*=.96+.08*n3(d*420.);return c;}`,
  // black and white: a spiral that turns into waves, with a yellow sun in its eye
  op: `vec3 sky(vec3 d,float az,float el){vec3 sc=dirOf(0.,${(24 * Math.PI / 180).toFixed(4)});float an=acos(clamp(dot(d,sc),-1.,1.));vec3 x=normalize(cross(vec3(0,1,0),sc)),y=cross(sc,x);float th=atan(dot(d,y),dot(d,x));
   float px=2.*PI/4096.;float ph=7.*th+15.*log(an+.03)+1.3*sin(an*6.);float gr=sqrt(49./pow(max(sin(an),.02),2.)+pow(15./(an+.03)+7.8,2.))*px/PI;float v=sin(ph),w=clamp(gr*PI*.9,.004,.08);float k=smoothstep(-w,w,v);
   // a second set of waves turns the pattern over where it crosses, like two sheets laid on each other
   float ph2=cos(an*9.)*3.+3.*th,g2=sin(ph2)*.5+.62*sin(an*4.2+1.),k2=smoothstep(-1.,1.,g2/clamp(fwidth(g2),.0004,.03));k=mix(k,1.-k,k2);vec3 c=mix(vec3(.012),vec3(.92,.91,.88),k);
   float R=.135,q=an/R;c=mix(vec3(.92,.91,.88)*1.05,c,smoothstep(1.55,1.56,q));c=mix(vec3(.012),c,smoothstep(1.30,1.31,q));vec3 ye=vec3(1.7,.95,.03);c=mix(ye,c,smoothstep(1.,1.012,q));return c;}`,
  // the strip of dusk that shows between the two cities; higher up the other city hides it
  city: `vec3 sky(vec3 d,float az,float el){float f=pow(.5+.5*cos(az),2.);vec3 c=mix(vec3(1.5,.42,.16),vec3(.85,.10,.30),smoothstep(.0,.16,el))*(.25+.95*f);c=mix(c,vec3(.16,.035,.28),smoothstep(.10,.42,el));c=mix(c,vec3(.02,.012,.06),smoothstep(.4,1.1,el));
   float cl=fbm(vec3(cos(az)*5.,el*38.,sin(az)*5.),6);c+=mix(vec3(1.4,.36,.14),vec3(.5,.06,.36),smoothstep(.05,.3,el))*smoothstep(.50,.72,cl)*.7*(.2+f)*smoothstep(.5,.1,el);vec3 sc=dirOf(0.,${(11 * Math.PI / 180).toFixed(4)});float an=acos(clamp(dot(d,sc),-1.,1.));
   c+=vec3(1.6,.55,.20)*exp(-an*5.)*.9;float bars=smoothstep(.0,.012,abs(fract((el-.10)*26.)-.5)-mix(.02,.42,smoothstep(.31,.08,el)));c=mix(c,mix(vec3(6.,2.6,.7),vec3(5.,.7,.8),smoothstep(.27,.10,el)),smoothstep(.1405,.139,an)*max(bars,.0));return c;}`,
  // looking up from the sea floor: the surface as a round window full of ripples, and rays that come down from it
  deep: `vec3 sky(vec3 d,float az,float el){float up=smoothstep(.0,1.45,el);vec3 c=mix(vec3(.004,.040,.095),vec3(.020,.24,.42),pow(up,1.5));vec3 p=vec3(d.xz/max(d.y,.12)*2.6,0.);vec3 w=warp(p*.8,.9);float r=0.,a=.6;for(int i=0;i<4;i++){r+=a*pow(1.-abs(2.*fbm(w*(1.+float(i)*.9)+float(i)*5.,4)-1.),7.);a*=.62;}
   float win=smoothstep(.75,1.12,el+.05*fbm(p*2.,3));c+=vec3(.20,.85,1.05)*r*(.05+.95*win)*smoothstep(.25,.9,el);c=mix(c,c+vec3(.18,.55,.70),win);
   float ray=0.;for(int i=0;i<3;i++){float k=float(i);ray+=pow(max(0.,fbm(vec3(cos(az+k)*3.2+k*4.,sin(az+k)*3.2,1.+k),4)-.32)*2.2,2.2);}c+=vec3(.05,.34,.48)*ray*smoothstep(1.35,.15,el)*smoothstep(-.1,.35,el)*.75;
   vec3 sc=dirOf(0.,${(52 * Math.PI / 180).toFixed(4)});float an=acos(clamp(dot(d,sc),-1.,1.));c+=vec3(.55,1.05,1.1)*exp(-an*4.6)*1.4;c+=vec3(.20,.75,.95)*pow(max(h3(floor(d*210.))-.9965,0.)*285.,2.)*.30;return c;}`,
  // evening colours round an eye as large as a mountain
  eyes: `vec3 sky(vec3 d,float az,float el){vec3 c=mix(vec3(1.05,.52,.26),vec3(.95,.30,.28),smoothstep(.0,.22,el));c=mix(c,vec3(.52,.24,.42),smoothstep(.18,.50,el));c=mix(c,vec3(.06,.27,.36),smoothstep(.42,.95,el));c=mix(c,vec3(.015,.09,.16),smoothstep(.9,1.5,el));
   vec3 w=warp(vec3(cos(az)*2.,el*7.,sin(az)*2.),.7);float cl=smoothstep(.46,.66,fbm(w*vec3(1.3,1.5,1.3),6))*smoothstep(.02,.12,el)*smoothstep(1.1,.55,el);vec3 cc=mix(vec3(1.25,.62,.40),vec3(.75,.30,.44),smoothstep(.2,.7,el));c=mix(c,cc,cl*.75);
   vec3 sc=dirOf(0.,${(21 * Math.PI / 180).toFixed(4)});vec2 q=disc(d,sc,.185);float lx=q.x/3.3;float f=.012;
   if(dot(d,sc)>0.){float tp=1.62*(1.-lx*lx)*(1.+.12*q.x*.2),lo=-1.18*(1.-lx*lx);float in_=min(tp-q.y,q.y-lo);
    // lashes and folds of the lid
    float a2=atan(q.y+1.4,q.x);float out_=q.y-tp;if(abs(lx)<1.05&&out_>0.){float ls=sin(q.x*11.-q.y*q.x*1.6),lh=(1.1-.5*lx*lx)*(.75+.25*sin(q.x*3.7+1.));float lw=.62+.38*clamp(out_/lh,0.,1.);if(out_<lh)c=mix(c,vec3(.035,.012,.05),smoothstep(lw-.06,lw,ls));float fold=abs(out_-.42*(1.-lx*lx)-.05);c=mix(c,vec3(.42,.12,.22),smoothstep(.05,.02,fold)*.8);}
    if(in_>0.){float r=length(q),a=atan(q.y,q.x);vec3 wh=mix(vec3(1.35,1.18,1.02),vec3(.95,.45,.40),smoothstep(1.2,3.4,abs(q.x)));wh*=.62+.38*smoothstep(0.,.55,in_);float ve=pow(1.-abs(2.*fbm(vec3(q*1.7,4.),5)-1.),14.)*smoothstep(1.2,2.8,abs(q.x));wh=mix(wh,vec3(.9,.10,.08),ve*.7);
     float fib=fbm(vec3(cos(a)*7.,sin(a)*7.,r*1.3),5),f2=pow(1.-abs(sin(a*38.+fib*9.)),3.);vec3 I=mix(vec3(.95,.58,.10),mix(vec3(.02,.55,.55),vec3(.02,.16,.42),smoothstep(.62,1.05,r)),smoothstep(.42,.72,r+.25*(fib-.5)));I*=.45+1.1*fib+.5*f2;I*=smoothstep(1.13,.98,r)*.95+.05;vec3 e=mix(I,wh,smoothstep(1.10,1.14,r));e=mix(vec3(.004),e,smoothstep(.40,.43,r));e+=vec3(3.2)*smoothstep(.17,.13,length(q-vec2(-.42,.50)))+vec3(1.)*smoothstep(.09,.06,length(q-vec2(.40,-.42)));c=mix(vec3(.05,.015,.05),e,smoothstep(.0,.07,in_));}
    c+=vec3(1.,.45,.18)*.35*exp(-max(length(q*vec2(.45,.8))-1.2,0.)*1.6)*step(in_,0.);}
   return c*.92;}`,
}[name];
const FS = HEAD + SKY + `void main(){vec2 q=(gl_FragCoord.xy+off)/size;float az=(q.x-${AT.toFixed(3)})*2.*PI,el=q.y*PI*.5;vec3 c=max(sky(dirOf(az,el),az,el),0.);o=vec4(c/(1.+c)+(h3(vec3(gl_FragCoord.xy+off,1.))-.5)/255.,1.);}`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('console', m => console.log(m.text()));
const url = await p.evaluate(async ([FS, W, TILE]) => {
  const H = W / 4, c = new OffscreenCanvas(TILE, TILE), g = c.getContext('webgl2', { preserveDrawingBuffer: true }), pr = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}'], [g.FRAGMENT_SHADER, FS]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) console.log(g.getShaderInfoLog(h)); g.attachShader(pr, h); }
  g.linkProgram(pr); g.useProgram(pr); g.viewport(0, 0, TILE, TILE); const all = document.createElement('canvas'); all.width = W; all.height = H; const x = all.getContext('2d'); g.uniform2f(g.getUniformLocation(pr, 'size'), W, H);
  for (let j = 0; j < H; j += TILE) for (let i = 0; i < W; i += TILE) { g.uniform2f(g.getUniformLocation(pr, 'off'), i, j); g.drawArrays(g.TRIANGLES, 0, 3); x.drawImage(c, i, H - j - TILE); }
  return all.toDataURL('image/png');
}, [FS, +W, TILE]);
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await b.close();
