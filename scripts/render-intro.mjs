/**
 * Renders the site's opening pictures (public/intro/*.webp): a stone gatehouse
 * by lantern light, one leaf of its door, the fort at dawn behind it, and the
 * turning brass sphere of the page loader, as a strip of frames.
 * The scene is path traced on the graphics card in Edge, so there are no
 * outside pictures or licences. Sizes are in metres and match
 * components/shell/intro-screen.css. Run: node scripts/render-intro.mjs [samples]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const SAMPLES = Number(process.argv[2] ?? 160);
const ONLY = process.argv[3];
const SCALE = Number(process.env.INTRO_SCALE ?? 1);
const ANGLE = process.env.INTRO_ANGLE ?? 'vulkan';
const OUT = 'public/intro';

const SHADER = `#version 300 es
precision highp float;
uniform vec2 res; uniform int frame; uniform int mode; uniform float turn; out vec4 color;
uint seed;
float rnd(){ seed=seed*747796405u+2891336453u; uint w=((seed>>((seed>>28u)+4u))^seed)*277803737u; return float((w>>22u)^w)/4294967295.0; }
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec3(7.1,3.7,1.3); a*=.5; } return s; }
float box(vec3 p, vec3 b){ vec3 q=abs(p)-b; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.); }
/* Doorway outline: 4 wide, straight to 3.6, round to 5.6 */
float arch(vec2 p){ return p.y>3.6 ? length(p-vec2(0,3.6))-2. : max(abs(p.x)-2.,-p.y-1.); }
/* Coursed stone: distance to the joint, and which block */
float course(vec2 q, float rh, out vec2 id){ float r=floor(q.y/rh); float w=.72+.42*h1(r+7.); q.x+=h1(r)*3.; float c=floor(q.x/w);
  vec2 f=vec2(fract(q.x/w)*w,fract(q.y/rh)*rh); id=vec2(c,r); return min(min(f.x,w-f.x),min(f.y,rh-f.y)); }
float relief(vec2 q, float rh, vec3 p){ vec2 id; float d=course(q,rh,id); float n=vn(p*9.);
  return smoothstep(.0,.05,d+n*.018-.008)*.045+h2(id)*.03+n*.012+vn(p*31.)*.006; }

const float LX=2.98;
vec2 lantern(vec3 p){ /* x: metal, y: glass */
  p.x=abs(p.x)-LX; p-=vec3(0,3.35,.62); vec3 q=p;
  float t=.15+.05*clamp(q.y/.3+.5,0.,1.);
  float glass=box(q,vec3(t-.02,.27,t-.02));
  vec2 e=abs(q.xz)-t; float bars=max(max(abs(e.x),abs(e.y))-.014,abs(q.y)-.28);
  float mid=max(min(abs(q.x),abs(q.z))-.009,max(max(abs(q.x),abs(q.z))-t-.006,abs(q.y)-.27)); mid=max(mid,-(max(abs(q.x),abs(q.z))-t+.012));
  float cap=box(q-vec3(0,.30,0),vec3(.23,.018,.23)); 
  float roof=max(dot(vec2(max(abs(q.x),abs(q.z)),q.y-.5),normalize(vec2(.2,.23))),-(q.y-.3));
  float foot=box(q+vec3(0,.3,0),vec3(.18,.025,.18));
  float knob=length(q-vec3(0,.56,0))-.04;
  float arm=min(box(q-vec3(0,.78,-.3),vec3(.022,.03,.36)),box(q-vec3(0,.68,0),vec3(.012,.11,.012)));
  vec2 br=vec2(length(q.yz-vec2(.36,-.6))-.42,0); float curl=max(length(vec2(abs(br.x),q.x))-.018,-(q.z+.6)); curl=max(curl,.36-q.y);
  float plate=box(q-vec3(0,.62,-.6),vec3(.07,.3,.03));
  return vec2(min(min(min(bars,mid),min(cap,roof)),min(min(foot,knob),min(min(arm,curl),plate))),glass);
}
/* The leaf: x from the hinge side (-2.3) to the middle (0) */
vec2 leaf(vec3 p){
  float x=p.x+2.3; float pl=abs(fract(x/.287)-.5)*.287; float id=floor(x/.287);
  float grain=vn(vec3(p.x*26.+id*9.,p.y*1.3+id*5.,1.))*.6+vn(vec3(p.x*90.,p.y*3.5,id))*.4;
  float w=box(p-vec3(-1.15,2.9,-.1),vec3(1.15,3.3,.1))-.004; w-= -smoothstep(.122,.1435,pl)*.022+grain*.009+h1(id)*.008;
  float m=1e9;
  for(int i=0;i<3;i++){ float y=i==0?.75:i==1?2.55:4.25; vec3 q=p-vec3(-1.25,y,.02); m=min(m,box(q,vec3(1.08,.095,.018))-.006-vn(p*24.)*.004);
    vec3 r=vec3(mod(p.x,.287)-.1435,p.y-y,p.z-.045); m=min(m,length(r*vec3(1,1,1.5))-.036); }
  m=min(m,box(p-vec3(-.05,2.9,.02),vec3(.05,3.3,.03))-.005);
  /* Pointed brass bosses between the straps */
  float b=1e9; vec2 g=vec2(mod(p.x+.02,.574)-.287,mod(p.y-.05,.45)-.225); float cy=p.y;
  bool keep=abs(cy-.75)>.2&&abs(cy-2.55)>.2&&abs(cy-4.25)>.2;
  if(keep){ float r=length(g); b=max(r-.085,p.z-.022); b=min(b,max(dot(vec2(r,p.z-.15),normalize(vec2(.13,.055))),-p.z)); }
  /* Ring handle */
  vec3 k=p-vec3(-.42,1.95,.09); float ring=length(vec2(length(k.xy)-.17,k.z))-.021; 
  b=min(b,ring); b=min(b,max(length(k.xy-vec2(0,.19))-.085,abs(k.z+.05)-.03)); b=min(b,length(k-vec3(0,.18,-.01))-.045);
  vec2 res=vec2(w,5.); if(m<res.x) res=vec2(m,4.); if(b<res.x) res=vec2(b,8.); return res;
}
vec2 gate(vec3 p){
  float a=arch(p.xy);
  /* Wall, with corbels and a parapet */
  float up=smoothstep(8.1,8.5,p.y)*.0; 
  float w=box(p-vec3(0,3.,-1.4),vec3(16.,5.4,1.4));
  float par=box(p-vec3(0,9.,-1.1),vec3(16.,.75,1.5));
  float cx=mod(p.x+.4,.8)-.4; par=min(par,max(box(vec3(cx,p.y-8.,p.z-.12),vec3(.17,.36,.28)),dot(vec2(p.y-7.75,p.z-.1),normalize(vec2(-1.,.9)))-.1));
  float mx=mod(p.x+.95,1.9)-.95; par=min(par,box(vec3(mx,p.y-10.2,p.z+.0),vec3(.56,.62,.4)));
  w=min(w,par);
  if(w<.25) w-=relief(p.xy,.46,p)-.05;
  w=max(w,-a);
  vec2 r=vec2(w,1.);
  /* Dressed ring round the doorway */
  float ring=max(max(-a-.0,a-.52),max(p.z-.17,-1.6-p.z));
  if(ring<.2){ float s=p.y>3.6?atan(p.y-3.6,p.x)*2.3/.52:p.y/.62+.3*sign(p.x); float f=abs(fract(s)-.5); float g=smoothstep(.5,.46,f)*.028+h1(floor(s)+sign(p.x)*3.)*.012+vn(p*12.)*.012; 
    float bev=smoothstep(.0,.07,min(a,.52-a)+.03)*.03; ring-=g+bev-.05; }
  if(ring<r.x) r=vec2(ring,2.);
  float key=max(max(abs(p.x)-(.26+(p.y-5.9)*.18),abs(p.y-6.)-.5),p.z-.3); key=max(key,-.5-p.z)-vn(p*10.)*.012; if(key<r.x) r=vec2(key,2.);
  /* Round towers */
  vec3 t=vec3(abs(p.x)-7.9,p.y,p.z-.1); float tr=length(t.xz); float rad=2.45+.35*smoothstep(1.4,-.2,p.y); float tw=tr-rad;
  if(tw<.25) tw-=relief(vec2(atan(t.x,t.z)*2.45+20.,p.y),.46,p)-.05;
  float slit=max(abs(t.x)-.09,abs(p.y-6.6)-.75); slit=max(slit,-t.z); tw=max(tw,-max(slit,1.9-tr)); if(tw<r.x) r=vec2(tw,1.);
  /* Banners */
  vec3 b=vec3(abs(p.x)-4.72,p.y,p.z); float fold=sin(b.x*9.+sin(p.y*1.1)*.7)*.045*smoothstep(7.4,5.,p.y)+sin(p.y*2.3+b.x*3.)*.02;
  float end=3.5+.45*(1.-abs(b.x)/.5); float ban=max(max(abs(b.x)-.5,abs(b.z-.17-fold)-.012),max(p.y-7.05,end-p.y)); if(ban*.7<r.x) r=vec2(ban*.7,7.);
  float rod=max(length(vec2(p.y-7.08,p.z-.18))-.035,abs(b.x)-.62); if(rod<r.x) r=vec2(rod,8.);
  /* Cobbles */
  float g=p.y; if(g<.3){ vec2 c=p.xz*vec2(3.1,2.6); vec2 i=floor(c); float d1=9.,d2=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); vec2 k=o+.5+.38*(vec2(h2(i+o),h2(i+o+31.))*2.-1.)-fract(c); float d=dot(k,k); if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d; }
    g-=smoothstep(.0,.42,sqrt(d2)-sqrt(d1))*.05+vn(p*14.)*.006-.03+.03*vn(p*.7); }
  if(g<r.x) r=vec2(g,3.);
  if(abs(abs(p.x)-LX)<1.&&p.z<2.){ vec2 l=lantern(p); if(l.x<r.x) r=vec2(l.x,4.); if(l.y<r.x) r=vec2(l.y,6.); } 
  float door=p.z+1.2; if(a<.3&&door<r.x) r=vec2(door,9.);
  return r;
}
/* An armillary sphere. Half a turn brings every ring back to where it began, so the strip loops. */
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float hoop(vec3 p, float r, float w){ vec2 q=abs(vec2(length(p.xy)-r,p.z))-vec2(.022,w); return length(max(q,0.))+min(max(q.x,q.y),0.)-.012; }
vec2 sphere(vec3 p){
  float s=abs(length(p.xy)-1.03)-.03; s=max(s,abs(p.z)-.045)-.008; vec2 r=vec2(s,10.);
  vec3 f=p-vec3(0,-1.42,0); float base=length(max(abs(vec2(length(f.xz),f.y))-vec2(.42,.03),0.))-.03; base=min(base,length(max(abs(vec2(length(f.xz),f.y-.1))-vec2(.24,.03),0.))-.03);
  float stem=max(length(f.xz)-.05-.05*pow(abs(f.y-.22)/.2,2.),abs(f.y-.2)-.2); base=min(base,min(stem,length(f-vec3(0,.24,0))-.09)); if(base<r.x) r=vec2(base,10.);
  p.xy=rot(.41)*p.xy; float rod=max(length(p.xz)-.016,abs(p.y)-1.); rod=min(rod,length(vec3(p.x,abs(p.y)-1.,p.z))-.05); if(rod<r.x) r=vec2(rod,10.);
  vec3 a=p; a.xz=rot(turn*3.14159)*a.xz; float h=hoop(a,.86,.05); float notch=abs(fract(atan(a.y,a.x)*36./6.28318)-.5); h+=smoothstep(.42,.5,notch)*.006*step(.02,abs(a.z)); if(h<r.x) r=vec2(h,10.);
  h=hoop(a.xzy,.80,.035); if(h<r.x) r=vec2(h,10.);
  vec3 b=p; b.yz=rot(.5)*b.yz; b.xz=rot(-turn*3.14159+.9)*b.xz; b.xy=rot(.6)*b.xy; h=hoop(b,.63,.075); if(h<r.x) r=vec2(h,10.);
  h=length(vec3(abs(b.x)-.63,b.y,b.z))-.095; if(h<r.x) r=vec2(h,12.);
  h=length(p)-.27; if(h<r.x) r=vec2(h,11.); h=max(abs(length(p)-.275)-.012,abs(p.y)-.02); if(h<r.x) r=vec2(h,10.);
  return r;
}
vec3 studio(vec3 d){ vec3 c=mix(vec3(.10,.07,.05),vec3(.55,.55,.62),smoothstep(-.5,1.,d.y)); 
  c+=vec3(9.,7.6,5.8)*smoothstep(.80,.86,dot(d,normalize(vec3(-.6,.7,.55)))); c+=vec3(3.2,3.8,5.)*smoothstep(.9,.94,dot(d,normalize(vec3(.9,.15,.4)))); c+=vec3(4.,2.4,1.)*smoothstep(.86,.95,dot(d,normalize(vec3(.3,-.3,.9)))); return c; }
vec2 map(vec3 p){ return mode==1?leaf(p):mode==3?sphere(p):gate(p); }
vec2 march(vec3 ro, vec3 rd, float far){ float t=.002; for(int i=0;i<150;i++){ vec2 h=map(ro+rd*t); if(h.x<.0006*(1.+t*.3)) return vec2(t,h.y); t+=h.x*.75; if(t>far) break; } return vec2(-1.); }
vec3 nrm(vec3 p){ vec2 e=vec2(.0025,-.0025); return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x); }
vec3 sky(vec3 d){ float y=max(d.y,0.); vec3 c=mix(vec3(.16,.2,.34),vec3(.025,.045,.12),pow(y,.55)); float cl=smoothstep(.45,.8,fbm(vec3(d.xy/(.25+y)*1.2,2.))); return c*(1.+cl*.9); }
void surf(float m, vec3 p, inout vec3 n, out vec3 alb, out float rough, out float metal){
  float n1=fbm(p*1.1), n2=vn(p*22.); metal=0.; rough=.9;
  if(m<1.5||(m>1.5&&m<2.5)){ vec2 id; vec2 q=abs(p.x)>5.3&&p.z>.0?vec2(atan(abs(p.x)-7.9,p.z-.1)*2.45+20.,p.y):p.xy; course(q,.46,id); float k=m>1.5?.5:h2(id+3.);
    alb=mix(vec3(.25,.215,.17),vec3(.40,.34,.265),k)*(.62+.6*n1)*(.86+.28*n2); if(m>1.5) alb*=1.22;
    float streak=smoothstep(.45,.75,fbm(vec3(p.x*2.6,p.y*.22,1.)))*smoothstep(1.,7.,p.y); alb*=1.-.45*streak;
    float moss=smoothstep(.52,.72,fbm(p*1.7+4.))*smoothstep(2.6,.0,p.y); alb=mix(alb,vec3(.075,.085,.04),moss*.75); }
  else if(m<3.5){ alb=vec3(.13,.12,.105)*(.6+.8*n1)*(.8+.4*n2); rough=mix(.28,.75,smoothstep(.4,.6,fbm(p*.9+9.))); }
  else if(m<4.5){ alb=vec3(.10,.095,.09)*(.6+.8*n2); rough=.48; metal=.75; float rust=smoothstep(.55,.75,fbm(p*5.)); alb=mix(alb,vec3(.13,.055,.025),rust*.6); rough=mix(rough,.9,rust); }
  else if(m<5.5){ float id=floor((p.x+2.3)/.287); float gr=vn(vec3(p.x*26.+id*9.,p.y*1.3+id*5.,1.))*.6+vn(vec3(p.x*90.,p.y*3.5,id))*.4; alb=mix(vec3(.075,.034,.018),vec3(.235,.115,.055),gr)*(.7+.5*h1(id+2.))*(.7+.5*n1); rough=.62; alb*=mix(.55,1.,smoothstep(.0,1.,p.y)); }
  else if(m<7.5){ vec2 b=vec2(abs(p.x)-4.72,p.y); float end=3.5+.45*(1.-abs(b.x)/.5); float ed=min(min(.5-abs(b.x),p.y-end),7.05-p.y); alb=vec3(.27,.018,.03)*(.8+.35*n2); if(ed>.05&&ed<.1) alb=vec3(.55,.36,.10); vec2 c=vec2(abs(b.x),abs(b.y-5.6)); float dm=c.x/.26+c.y/.42; if(dm<1.&&dm>.82||dm<.55) alb=vec3(.55,.36,.10); rough=.95; }
  else if(m<9.){ alb=vec3(.72,.47,.17)*(.55+.6*fbm(p*7.)); rough=.34; metal=.9; }
  else if(m<10.5){ alb=vec3(.86,.60,.24)*(.8+.3*fbm(p*5.)); rough=.3; metal=1.; }
  else if(m<11.5){ float g=smoothstep(.62,.68,fbm(p*9.)); alb=mix(vec3(.02,.05,.24)*(.6+.9*fbm(p*6.+2.)),vec3(.8,.55,.2),g); rough=.2; metal=g; }
  else { alb=vec3(.36,.02,.04); rough=.2; metal=.1; }
}
float ggx(float nh, float a){ float a2=a*a; float d=nh*nh*(a2-1.)+1.; return a2/(3.14159*d*d); }
vec3 brdf(vec3 n, vec3 v, vec3 l, vec3 alb, float r, float m){ vec3 h=normalize(v+l); float nl=max(dot(n,l),0.),nv=max(dot(n,v),.02),nh=max(dot(n,h),0.),vh=max(dot(v,h),0.); float a=r*r; float k=(r+1.)*(r+1.)/8.;
  vec3 f0=mix(vec3(.04),alb,m); vec3 F=f0+(1.-f0)*pow(1.-vh,5.); float G=nl/(nl*(1.-k)+k)*nv/(nv*(1.-k)+k); return ((1.-F)*(1.-m)*alb/3.14159+F*min(ggx(nh,a),40.)*G/(4.*max(nl,.02)*nv))*nl; }
vec3 rdir(){ float z=rnd()*2.-1.,a=rnd()*6.28318; return vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z); }
const vec3 LAMP=vec3(1.,.50,.17)*15.;
const vec3 MOON=vec3(.33,.45,.8)*.62;
vec3 direct(vec3 p, vec3 n, vec3 v, vec3 alb, float r, float m){ vec3 L=vec3(0);
  float s=rnd()<.5?-1.:1.; vec3 lp=vec3(s*LX,3.32,.62+(mode==1?1.2:0.))+rdir()*.1; vec3 d=lp-p; float dl=length(d); d/=dl;
  if(dot(n,d)>0.){ vec2 h=march(p+n*.006,d,dl-.34); if(h.x<0.) L+=2.*LAMP*brdf(n,v,d,alb,r,m)/(dl*dl+.05); }
  vec3 md=normalize(vec3(-.55,.75,.62)+rdir()*.05); if(dot(n,md)>0.){ vec2 h=march(p+n*.006,md,24.); if(h.x<0.) L+=MOON*brdf(n,v,md,alb,r,m)*(mode==1?.35:1.); }
  return L; }
vec4 trace(vec3 ro, vec3 rd){ vec3 L=vec3(0),T=vec3(1); 
  for(int b=0;b<3;b++){ vec2 h=march(ro,rd,60.);
    if(mode==3&&h.x<0.){ if(b==0) return vec4(0); L+=T*studio(rd); break; }
    if(h.x<0.){ L+=T*sky(rd)*(b==0?1.:1.15); break; }
    vec3 p=ro+rd*h.x; bool gap=h.y>8.5&&h.y<9.5; if(b==0&&gap) return vec4(0); if(gap) break;
    if(h.y>5.5&&h.y<6.5){ vec3 q=vec3(abs(p.x)-LX,p.y-3.28,p.z-.62); float c=exp(-dot(q.xy,q.xy)*26.); L+=T*(b==0?mix(vec3(1.5,.55,.14),vec3(9.,5.6,2.4),c):LAMP*.0); break; }
    vec3 n=nrm(p),alb; float r,m; surf(h.y,p,n,alb,r,m); if(mode!=3) L+=T*direct(p,n,-rd,alb,r,m);
    if(rnd()<mix(.12,.7,m)+(r<.5?.25:0.)){ vec3 f=normalize(reflect(rd,n)+rdir()*r*r); if(dot(f,n)<=0.) break; T*=mix(vec3(.35),alb*1.1,m); rd=f; } else { T*=alb; rd=normalize(n+rdir()*.999); }
    ro=p+n*.008; }
  return vec4(min(L,vec3(12.)),1.); }

/* ---- The fort at dawn ---- */
float ter(vec2 p){ return fbm(vec3(p*.012,3.))*46.-24.+fbm(vec3(p*.06,8.))*6.; }
float twr(vec3 p, float r, float h){ float q=length(p.xz); float d=max(q-r,p.y-h); d=min(d,max(q-r*1.16,abs(p.y-h)-r*.22)); float a=atan(p.z,p.x)*8./6.28318; float c=abs(fract(a)-.5)*q*.78; d=min(d,max(max(abs(q-r*1.02)-r*.14,abs(p.y-h-r*.4)-r*.2),c-r*.2)); 
  float dome=max(length((p-vec3(0,h+r*.25,0))*vec3(1,.82,1))-r*.8,-(p.y-h)); d=min(d,dome); return min(d,max(length(p.xz)-.12*r*max(0.,1.-(p.y-h-r)/(r*1.5)),abs(p.y-h-r*1.6)-r*.9)); }
float fort(vec3 p){ p-=vec3(0,-3.,-150.); float d=1e9; vec3 q=vec3(abs(p.x),p.y,p.z);
  d=min(d,twr(q-vec3(12.,0,0),4.2,25.)); d=min(d,twr(q-vec3(34.,0,6.),5.,17.)); d=min(d,twr(q-vec3(58.,0,14.),4.,12.)); d=min(d,twr(p-vec3(0,0,-22.),7.5,34.)); d=min(d,twr(q-vec3(22.,0,-20.),3.4,27.));
  float w=box(p-vec3(0,5.,4.),vec3(58.,7.5,2.)); float c=abs(mod(p.x,2.4)-1.2)-.7; w=min(w,max(box(p-vec3(0,13.,4.),vec3(58.,.9,1.8)),c)); w=min(w,box(p-vec3(0,9.,-6.),vec3(24.,10.,5.))); 
  float ar=p.y>6.?length(p.xy-vec2(0,6.))-3.:abs(p.x)-3.; w=max(w,-max(ar,-p.z)); return min(d,w); }
vec3 dawnSky(vec3 d, vec3 s){ float m=max(dot(d,s),0.); float y=max(d.y,0.); vec3 c=mix(vec3(1.0,.52,.22),vec3(.36,.30,.42),smoothstep(0.,.22,y)); c=mix(c,vec3(.09,.13,.29),smoothstep(.14,.62,y)); c+=vec3(1.,.55,.2)*pow(m,7.)*.75+vec3(1.,.78,.45)*pow(m,60.)*1.8+vec3(1.,.9,.7)*smoothstep(.9992,.9996,m)*14.;
  vec2 u=d.xz/(y+.09); float a=fbm(vec3(u*.55,1.)+fbm(vec3(u*1.2,5.))*.6); float k=smoothstep(.48,.78,a)*smoothstep(.015,.12,y); float lit=smoothstep(.0,.25,a-fbm(vec3((u+vec2(0,-.35))*.55,1.)+fbm(vec3(u*1.2,5.))*.6)+.1);
  vec3 cc=mix(vec3(.20,.15,.24),vec3(1.5,.66,.34),lit*(.35+.65*pow(m,3.))); return mix(c,cc,k*.85); }
vec3 dawn(vec2 uv){ vec3 s=normalize(vec3(.02,.085,-1.)); vec3 ro=vec3(0,2.4,0),rd=normalize(vec3(uv.x,uv.y+.12,-1.25)); vec3 bg=dawnSky(rd,s); float t=1.; float hit=0.; 
  for(int i=0;i<260;i++){ vec3 p=ro+rd*t; float g=p.y-(ter(p.xz)*smoothstep(40.,260.,length(p.xz))-.5-smoothstep(4.,60.,t)*2.5); if(p.z>-130.) g=max(g,p.y+.2+2.*smoothstep(10.,60.,t)); float f=fort(p); float d=min(g*.5,f*.8); if(d<.0008*t){ hit=f*.8<g*.5?2.:1.; break; } t+=max(d,.0008*t); if(t>900.) break; }
  vec3 c=bg; if(hit>0.){ vec3 p=ro+rd*t; vec3 n; vec2 e=vec2(.02,0); if(hit>1.5) n=normalize(vec3(fort(p+e.xyy)-fort(p-e.xyy),fort(p+e.yxy)-fort(p-e.yxy),fort(p+e.yyx)-fort(p-e.yyx))); else n=normalize(vec3((vn(p*3.)-.5)*.5,1.,(vn(p*3.+9.)-.5)*.5));
    float rim=pow(max(1.-abs(dot(n,rd)),0.),3.); vec3 a=hit>1.5?vec3(.17,.12,.105)*(.7+.5*fbm(p*.9)):mix(vec3(.06,.06,.035),vec3(.10,.08,.05),fbm(p*.4)); c=a*(vec3(.32,.30,.42)*(.5+.5*n.y)+vec3(1.5,.75,.35)*max(dot(n,s),0.))+vec3(1.,.5,.2)*rim*.22; 
    if(hit>1.5){ vec3 q=p-vec3(0,-3.,-150.); if(n.z>.3&&abs(fract(q.y/5.5)-.5)<.13&&abs(fract(q.x/4.+.5)-.5)<.07&&h2(floor(vec2(q.x/4.+.5,q.y/5.5)))>.45) c=vec3(2.2,1.2,.45); }
    vec3 fog=mix(vec3(.46,.31,.33),vec3(1.35,.72,.34),pow(max(dot(rd,s),0.),5.)); float am=1.-exp(-t*.0026-max(0.,.00035*t*(6.-p.y))*(.5+fbm(p*.03))); c=mix(c,fog,clamp(am,0.,1.)); }
  /* Light through the haze */
  vec2 sp=vec2(.02,-.0137); vec2 dv=uv-sp; float ray=fbm(vec3(atan(dv.y,dv.x)*5.,1.,2.)); c+=vec3(1.,.62,.3)*.28*ray*exp(-length(dv)*2.4); return c; }

vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ uvec2 px=uvec2(gl_FragCoord.xy); seed=px.x*1973u+px.y*9277u+uint(frame)*26699u+1u; rnd(); rnd();
  vec2 uv=(gl_FragCoord.xy+vec2(rnd(),rnd())-.5)/res;
  if(mode==2){ vec2 q=(uv-.5)*vec2(res.x/res.y,1.); color=vec4(dawn(q),1.); return; }
  if(mode==1){ vec3 ro=vec3(mix(-2.3,0.,uv.x),mix(-.1,5.9,uv.y),3.); vec4 c=trace(ro,vec3(0,0,-1)); float a=arch(ro.xy); c.rgb*=mix(.22,1.,smoothstep(.02,-.85,a))*1.0; c.a=1.; color=c; return; }
  if(mode==3){ vec3 t3=vec3((uv.x-.5)*2.44,mix(-1.67,1.1,uv.y),0.),r3=vec3(0,.9,7.); color=trace(r3,normalize(t3-r3)); return; }
  vec3 tgt=vec3(mix(-15.,15.,uv.x),mix(-2.6,11.,uv.y),0.),ro=vec3(0,2.4,14.); color=trace(ro,normalize(tgt-ro)); }`;

const page = async (args) => {
  const { SHADER, w, h, mode, samples, tiles, exposure, crops, quality, frames = 1 } = args;
  const canvas = new OffscreenCanvas(w, h);
  const strip = new OffscreenCanvas(w * frames, h);
  const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('No float targets');
  gl.getExtension('EXT_float_blend');
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const compile = (fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 a; void main(){ gl_Position=vec4(a,0,1); }'], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  const p = compile(SHADER); gl.useProgram(p);
  gl.uniform2f(gl.getUniformLocation(p, 'res'), w, h); gl.uniform1i(gl.getUniformLocation(p, 'mode'), mode);
  const uf = gl.getUniformLocation(p, 'frame');
  const turn = gl.getUniformLocation(p, 'turn');
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.enable(gl.SCISSOR_TEST);
  const one = new Float32Array(4), started = performance.now();
  let post;
  for (let n = 0; n < frames; n++) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.useProgram(p); gl.uniform1f(turn, n / frames); gl.disable(gl.SCISSOR_TEST); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.enable(gl.SCISSOR_TEST);
  for (let f = 0; f < samples; f++) {
    gl.uniform1i(uf, f);
    for (let i = 0; i < tiles; i++) {
      gl.scissor(0, Math.floor(i * h / tiles), w, Math.ceil(h / tiles)); 
      gl.scissor(0, Math.floor(i * h / tiles), w, Math.floor((i + 1) * h / tiles) - Math.floor(i * h / tiles));
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, one);
    }
  }
  gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  post ??= compile(`#version 300 es
  precision highp float; uniform sampler2D t; uniform float n, e; out vec4 o;
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  void main(){ ivec2 q=ivec2(gl_FragCoord.xy); ivec2 s=textureSize(t,0); vec4 c=texelFetch(t,q,0)/n; vec3 bl=vec3(0); float w=0.;
    for(int y=-6;y<=6;y++)for(int x=-6;x<=6;x++){ float k=exp(-float(x*x+y*y)/14.); bl+=max(texelFetch(t,clamp(q+ivec2(x,y)*4,ivec2(0),s-1),0).rgb/n-1.1,0.)*k; w+=k; }
    vec3 l=(c.a>.001?c.rgb/c.a:vec3(0))+bl/w*.5; o=vec4(pow(aces(l*e),vec3(1./2.2)),c.a); o.rgb*=o.a; }`);
  gl.useProgram(post); gl.uniform1f(gl.getUniformLocation(post, 'n'), samples); gl.uniform1f(gl.getUniformLocation(post, 'e'), exposure);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  strip.getContext('2d').drawImage(canvas, n * w, 0);
  }
  const files = {};
  for (const [name, x, cw, ow] of crops) {
    const c = new OffscreenCanvas(ow, Math.round(h * ow / cw)); const ctx = c.getContext('2d'); ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(strip, x, 0, cw, h, 0, 0, c.width, c.height);
    const bytes = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality })).arrayBuffer());
    let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    files[name] = btoa(s);
  }
  return { files, gpu: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL), seconds: Math.round((performance.now() - started) / 1000) };
};

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', args: [`--use-angle=${ANGLE}`, '--ignore-gpu-blocklist', '--enable-gpu'] });
const JOBS = {
  gate: { w: 2400, h: 1088, mode: 0, samples: SAMPLES, tiles: 16, exposure: 1.25, quality: 0.74, crops: [['gate', 0, 2400, 2400], ['gate-tall', 780, 840, 840]] },
  door: { w: 460, h: 1200, mode: 1, samples: SAMPLES, tiles: 4, exposure: 1.25, quality: 0.76, crops: [['door', 0, 460, 460]] },
  dawn: { w: 1600, h: 1000, mode: 2, samples: Math.min(24, SAMPLES), tiles: 20, exposure: 0.42, quality: 0.72, crops: [['dawn', 0, 1600, 1600], ['dawn-tall', 500, 600, 600]] },
  sphere: { w: 176, h: 200, mode: 3, frames: 40, samples: SAMPLES * 3, tiles: 1, exposure: 0.42, quality: 0.72, crops: [['sphere', 0, 7040, 7040]] },
};
for (const [name, job] of Object.entries(JOBS)) {
  if (ONLY && ONLY !== name) continue;
  const tab = await browser.newPage(); tab.setDefaultTimeout(0);
  job.w = Math.round(job.w * SCALE); job.h = Math.round(job.h * SCALE); job.crops = job.crops.map(([n, x, a, b]) => [n, x * SCALE, a * SCALE, Math.round(b * SCALE)]);
  const { files, gpu, seconds } = await tab.evaluate(page, { SHADER, ...job });
  for (const [file, data] of Object.entries(files)) {
    const bytes = Buffer.from(data, 'base64'); await writeFile(`${OUT}/${file}.webp`, bytes);
    console.log(file, Math.round(bytes.length / 1024), 'KB', seconds, 's', gpu);
  }
  await tab.close();
}
await browser.close();
