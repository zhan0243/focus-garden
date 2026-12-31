// 树、花、叶子和草。每一片花瓣、每一片叶子都是一小块会弯的面，花是真的一瓣一瓣打开的。
const ScenePlants = (() => {
  'use strict';
  const { COMMON, hex } = SceneLand;

  // ---------- 着色器：植物共用的部分 ----------
  const HEAD = COMMON + `
float grown(){return uP*1.22;}
vec4 place(vec2 q,float ground,float lz){vec2 f=uTree.xy-vec2(0,uTree.z*.45);q=f+(q-f)*uZoom;return vec4(q.x/uA*2.-1.,1.-2.*q.y,clamp(.9-(ground-.55)*2.6-lz,-.995,.995),1);}
// 树上的一点：q 是相对树根的位置，树高算 1。枝、叶、花都用它，所以风吹过来时一起动
float treeSize(){return uTree.z*mix(.12,1.,1.-pow(1.-sat(uP),2.4));}
vec2 treeAt(vec2 q){float s=treeSize(),y=max(q.y,0.),t=uT;
  float g=wind(uTree.x+q.x*uTree.z,0.)-.05;float w=(.030*g+.006*sin(t*1.1+q.x*3.)+.0035*sin(t*2.7+q.x*9.+q.y*5.)*(1.-uStill))*pow(y,1.5);
  return vec2(uTree.x+(q.x+w)*s,uTree.y-(q.y-.25*abs(w)+.004*sin(t*1.7+q.x*7.)*y*(1.-uStill))*s);}
float treeWilt(){return wilt(uTree.x);}
struct Plant{float x,v,s,g,w,wl,ph,h,lean;};
Plant plant(vec4 a,vec4 b){Plant p;p.x=a.x*uA;p.v=a.y;p.s=a.z;p.ph=b.y;p.lean=b.z;p.wl=wilt(p.x);
  p.g=b.x<0.?ease((uBloom+b.x)/1.05):ease((uP-b.x)/.36);p.g*=1.-ease((p.wl-.42)/.58);p.w=wind(p.x,p.ph);p.h=a.w*a.z*p.g;return p;}
vec2 stemAt(Plant p,float t){float b=p.lean*.32+p.w;return vec2(p.x+b*t*t*(.45+.55*t)*p.h+.05*sin(t*5.+p.ph)*p.h*t,p.v-p.h*(t-.2*b*b*t*t));}
`;
  const LIT = `
vec3 lit(vec3 alb,vec3 n,float thin,vec2 q){
  vec3 L=normalize(vec3(uSun.x-q.x,q.y-uSun.y+.12,-.32));float d=dot(n,L);
  vec3 key=tone3(vec3(1.25,1.0,.76),vec3(.94,.60,.54),vec3(1.32,1.08,.86)),amb=tone3(vec3(.62,.54,.56),vec3(.82,.68,.84),vec3(.92,.82,.87));
  float fill=.62+.38*dot(n,vec3(-.29,.80,.52));
  vec2 sg=(q-uTree.xy+vec2(0,.02))*vec2(1.,4.);float sh=exp(-pow(length(sg)/(uTree.z*.36*max(.05,uP)),2.))*ease(uP*2.)*step(uTree.y-.05,q.y);
  return alb*(key*(max(d,0.)*.62+max(-d,0.)*thin)*(1.-.7*sh)+amb*fill*(1.-.32*sh));}
vec3 brown(vec3 c,float wl){return mix(c,vec3(.46,.31,.20)*(.55+dot(c,vec3(.6))),ease(wl*2.6));}
float line_(float x){float w=fwidth(x),d=abs(fract(x)-.5);return smoothstep(.05+w,.0,d)*sat(1.2-w*2.6);}
`;

  // ---------- 树干和树枝 ----------
  const LIMB = [HEAD + `
layout(location=0) in vec3 aM; layout(location=1) in vec4 a0; layout(location=2) in vec4 a1; layout(location=3) in vec4 a2;
out vec3 vS; out vec2 vT; out vec2 vQ; out float vL,vG;
vec2 bz(float t){vec2 c=a0.zw;return mix(mix(a0.xy,c,t),mix(c,a1.xy,t),t);}
void main(){float wl=treeWilt(),gr=grown()*(1.-.99*ease((wl-.45)/.55));float k=sat((gr-a2.x)/(a2.y-a2.x));
  float t=aM.x*k,age=gr-mix(a2.x,a2.y,t);float r=mix(a1.z,a1.w,aM.x)*pow(sat(age*1.35+.002),.62);
  if(a2.z<.5)r*=1.+1.5*exp(-aM.x*7.)+.0*t; // 树根处张开，抓住地面
  vec2 q=bz(t),d=normalize(bz(min(t+.02,1.))-bz(max(t-.02,0.))+vec2(0,1e-5)),nrm=vec2(-d.y,d.x);
  q+=d*aM.y*r*.9;vec2 w=treeAt(q+nrm*aM.z*r);
  vG=ease(age*2.6+uP*.55-.1);vS=vec3(nrm*aM.z,aM.z);vT=vec2(aM.z,mix(a2.x,a2.y,t));vQ=w;vL=a2.w;
  gl_Position=k<=0.?vec4(2,2,2,1):place(w,uTree.y,a2.w*.004+.001);}`,
  HEAD + LIT + `
in vec3 vS; in vec2 vT; in vec2 vQ; in float vL,vG; out vec4 o;
void main(){float s=vT.x,z=sqrt(max(0.,1.-s*s)),a=asin(clamp(s,-1.,1.));
  // 树皮：竖着的裂缝，绕着树干弯过去
  vec2 p=vec2(a*2.6+.5*vn(vec2(vT.y*24.,vL)),vT.y*19.+vL*7.);float f=fbm(p*vec2(2.2,1.),4),cr=smoothstep(.50,.30,abs(f-.5)*3.2+.22*vn(p*vec2(5.,2.4)));
  float fine=vn(p*vec2(9.,5.)+3.);
  vec3 c=mix(vec3(.46,.31,.24),vec3(.24,.15,.13),cr);c*=.78+.44*fine;c=mix(c,vec3(.42,.46,.28),.35*smoothstep(.55,.75,vn(p*.9+8.))*uG);
  c=mix(vec3(.40,.50,.22)*(.85+.3*fine),c,vG);vec3 n=normalize(vec3(vS.xy*vec2(1.,-1.)+.35*(f-.5),z+.15));
  vec3 r=lit(brown(c,treeWilt()),n,.0,vQ);r*=.55+.5*z;r+=c*tone3(vec3(.9,.6,.35),vec3(.7,.35,.3),vec3(1.5,1.,.6))*pow(1.-z,3.)*.55*sat(.5+s*sign(uSun.x-vQ.x)+.4);o=vec4(r,1);}`];

  // ---------- 叶子：草地上的和树上的 ----------
  const LEAF = [HEAD + `
uniform int uMode;
layout(location=0) in vec2 aM; layout(location=1) in vec4 a0; layout(location=2) in vec4 a1; layout(location=3) in vec4 a2;
out vec2 vU; out vec3 vN; out vec2 vQ; out vec4 vC;
void main(){float u=aM.x,w=aM.y,len,wid,ang,droop,wl,gd,lz,sc;vec2 c;
  if(uMode==0){Plant p=plant(a0,a1);wl=p.wl;sc=ease((p.g-a2.x*.9)*2.6);c=stemAt(p,a2.x);
    len=a2.z*a0.z*sc;wid=a1.w;float sd=sign(a2.y);ang=mix(sd*.12,a2.y,sc)+p.w*.8+.10*sin(uT*2.3+p.ph+a2.x*9.)*(1.-uStill);droop=sd*(.75+.5*a2.w);gd=p.v;lz=.0035*(.4+a2.w);vC=vec4(h11(p.ph+a2.x),0.,1.,wl);}
  else{ // a0: x y 出生 角度   a1: 何时脱落 相位 明暗 大小
    wl=treeWilt();float gr=grown();sc=ease((gr-a0.z)*6.)*(1.-ease((gr-a1.x)*5.));sc*=1.-.30*uB;c=treeAt(a0.xy);float ph=a1.y;
    float fl=(sin(uT*3.1+ph*9.)*.13+sin(uT*7.3+ph*17.)*.05)*(1.-uStill)*(.5+2.*wind(c.x,ph));
    float d=ease((wl-.12-.4*h11(ph))/.45);c+=vec2(d*d*.42,-.10*d+.28*d*d)*(.6+h11(ph+3.));sc*=1.-d*d;
    len=a1.w*sc;wid=.40;ang=a0.w+fl+d*6.;droop=.55*sign(a0.w);gd=uTree.y;lz=.012*(a1.z-.35);vC=vec4(h11(ph),1.,a1.z,wl);}
  float m=ang+droop*w*.5,e=ang+droop*w;vec2 dir=vec2(sin(m),cos(m)),pr=vec2(cos(e),-sin(e));
  float hw=wid*len*pow(sin(PI*pow(min(w,.999),.72)),.85)*.5;
  hw*=.72+.28*cos(fract(a1.y*7.)*6.28+uT*.7*(1.-uStill)*float(uMode)); // 叶面有正有侧
  vec2 q=c+(dir*w*len+pr*u*hw)*vec2(1.,-1.);
  vN=normalize(vec3(pr*u*-.75+vec2(sin(e),cos(e))*(.25-.6*w),1.));vU=vec2(u,w);vQ=q;gl_Position=sc<.004?vec4(2,2,2,1):place(q,gd,lz+.0008*(1.-abs(u)));}`,
  HEAD + LIT + `
uniform int uMode; in vec2 vU; in vec3 vN; in vec2 vQ; in vec4 vC; out vec4 o;
void main(){float u=vU.x,w=vU.y;
  vec3 young=vec3(.62,.72,.30),old=mix(vec3(.18,.42,.20),vec3(.34,.52,.20),vC.x),c;
  if(vC.y>.5)old=mix(vec3(.14,.36,.20),vec3(.42,.60,.24),sat(vC.z*.8+.35*(vC.x-.5)));
  c=mix(young,old,ease(uP*1.5+.12*vC.x));c=mix(c,c*vec3(1.1,1.22,.95)+.02,uB);
  c*=.80+.32*w+.16*(vn(vec2(u*3.,w*9.)+vC.x*40.)-.5);
  float mid=smoothstep(.10+fwidth(u),.02,abs(u)),side=line_(w*7.-abs(u)*1.7); // 主脉和侧脉
  c=mix(c,c*1.45+vec3(.05,.07,.02),mid*.75);c=mix(c,c*1.24+.02,side*.6*(1.-mid));c*=1.-.18*smoothstep(.75,1.,abs(u));
  c=brown(c,vC.w);o=vec4(lit(c,normalize(vN*vec3(1,1,gl_FrontFacing?1.:1.)),1.05,vQ)*mix(.62,1.12,vC.y>.5?sat(vC.z):1.-.35*(1.-w)),1);}`];

  // ---------- 草 ----------
  const GRASS = [HEAD + `
layout(location=0) in vec2 aM; layout(location=1) in vec4 a0; layout(location=2) in vec4 a1; out vec4 vC; out vec2 vQ; out float vU,vF;
void main(){float x=a0.x*uA,v=a0.y,s=(v-HZ)/.425,z=1./(v-HZ);vec2 g=vec2(x-uA*.5,1.)*z;float wl=wilt(x);
  float patch_=.10+.7*fbm(g*.75+11.,4);float e=ease((uP*1.12-patch_-a1.x*.22)/.34)*(1.-ease((wl-.38)/.6));
  float t=aM.y,w=wind(x,a1.y),h=a0.z*s*e,b=a0.w*.8+w*1.35;vec2 q=vec2(x+b*t*t*h,v-h*t*(1.-.26*b*b*t));
  float wd=max(a1.w*s,.62*uPx)*(1.-t*t*.94)*sat(e*3.);q.x+=aM.x*wd;
  vC=vec4(a1.z,t,w,wl);vQ=q;vF=smoothstep(.14,.03,v-HZ);vU=aM.x;gl_Position=e<=.01?vec4(2,2,2,1):place(q,v,0.);}`,
  HEAD + LIT + `
in vec4 vC; in vec2 vQ; in float vU,vF; out vec4 o;
void main(){float t=vC.y;vec3 a=mix(vec3(.50,.50,.22),vec3(.17,.38,.21),uG),b=mix(vec3(.72,.66,.32),vec3(.44,.62,.30),uG);a=mix(a,vec3(.17,.40,.15),uB);b=mix(b,vec3(.60,.76,.28),uB);
  vec3 c=mix(mix(a*.62,mix(a,b,.5),vF),mix(b,mix(a,b,.6),vF),t*(.75+.5*vC.x))*(.86+.3*vC.x);c*=1.+.9*sat(vC.z-.12)*t; // 风压过去，草尖一闪一闪
  c*=1.-.14*abs(vU);o=vec4(lit(brown(c,vC.w),normalize(vec3(vU*.5+vC.z,.5,.8)),.9,vQ),1);}`];

  // ---------- 花茎 ----------
  const STEM = [HEAD + `
layout(location=0) in vec2 aM; layout(location=1) in vec4 a0; layout(location=2) in vec4 a1; out vec4 vC; out vec2 vQ;
void main(){Plant p=plant(a0,a1);vec2 q=stemAt(p,aM.y);q.x+=aM.x*max(.0030*p.s*mix(1.3,.75,aM.y)*sat(p.g*2.),.5*uPx);vC=vec4(aM.x,aM.y,p.wl,0);vQ=q;gl_Position=p.g<=.01?vec4(2,2,2,1):place(q,p.v,.001);}`,
  HEAD + LIT + `in vec4 vC; in vec2 vQ; out vec4 o; void main(){vec3 c=mix(vec3(.20,.36,.17),vec3(.42,.52,.24),vC.y);o=vec4(lit(brown(c,vC.z),normalize(vec3(vC.x,.1,.7)),.5,vQ),1);}`];

  // ---------- 花瓣 ----------
  const PETAL = [HEAD + `
uniform int uMode; // 0 草地上的花  1 树上的花  2 飘着的花瓣
layout(location=0) in vec2 aM; layout(location=1) in vec4 a0; layout(location=2) in vec4 a1;
layout(location=3) in vec4 a2; layout(location=4) in vec4 a3; layout(location=5) in vec4 a4; layout(location=6) in vec4 a5;
out vec2 vU; out vec3 vN; out vec2 vQ; out vec4 vC0,vC1; out vec4 vE;
mat3 rot(vec3 a,float r){float s=sin(r),c=cos(r),k=1.-c;return mat3(a.x*a.x*k+c,a.x*a.y*k+a.z*s,a.x*a.z*k-a.y*s,a.x*a.y*k-a.z*s,a.y*a.y*k+c,a.y*a.z*k+a.x*s,a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,a.z*a.z*k+c);}
void main(){float u=aM.x,w=aM.y,o,wl,gd,sc,ly=a2.y,seed=a5.w;vec2 c;vec3 n;float lz0=.002;
  if(uMode==0){Plant p=plant(a0,a1);wl=p.wl;c=stemAt(p,1.);o=a1.x<0.?sat((uBloom+a1.x-.28)/.95):openAt(vec2(p.x,p.v),h11(p.ph));
    sc=a0.z*ease(p.g*2.1-1.1);gd=p.v;n=normalize(vec3(p.lean*.5+.38*sin(p.ph*7.)+p.w*.9,.50+.12*sin(p.ph*3.),.80));}
  else if(uMode==1){wl=treeWilt();c=treeAt(a0.xy);float gr=grown();sc=a0.w*uTree.z*ease((gr-a0.z-.05)*4.5);gd=uTree.y;
    o=uBloom<0.?0.:uStill>.5?ease(uBloom/2.2):sat((uBloom-.45-min(1.,length(a0.xy-vec2(-.05,.55))*1.15)*.62-.12*h11(a1.y))/.6);
    float f=a1.y*6.283;n=normalize(vec3(.75*cos(f)+a0.x*.5,.55*sin(f*1.7)+.3,.85));n.xy+=.06*sin(uT*2.6+f*5.)*(1.-uStill);n=normalize(n);lz0=.012*(a1.z-.2)+.003;}
  else{ // 飘落：a0 随机位置  a1 随机速度
    float k=max(0.,uBloom-.45),t=k;o=1.;wl=0.;gd=.72+.42*a1.w;
    if(a1.x<.5){float kk=max(0.,k-a0.z*.35),far=(1.-exp(-2.3*kk))*(.35+a0.y)*uTree.z*1.05,a=a0.x*6.283;
      c=uTree.xy-vec2(0,uTree.z*.58)+vec2(cos(a)*(uTree.z*.24+far*1.5),sin(a)*(uTree.z*.13+far)-far*.28+.075*kk*kk);c.x+=.05*kk*kk+.03*sin(kk*3.+a1.y*9.);
      sc=sat(kk*7.)*(1.-ease((uBloom-2.45)/.55));}
    else if(a1.x<1.5){float kk=max(0.,k-a0.z*.5);c=vec2(a0.x*uA*1.2-.2*uA+.10*kk+.035*sin(kk*2.7+a1.y*9.),-.12-a0.y*.62+kk*(.34+.42*a1.z));sc=sat(kk*6.)*(1.-ease((uBloom-2.45)/.55));}
    else{float q=fract(uT*(.045+.03*a1.z)+a0.y);c=vec2(uTree.x+(a0.x-.62)*uTree.z*1.35+q*.34+.035*sin(q*17.+a1.y*9.),mix(uTree.y-uTree.z*.72,uTree.y+.17,q));gd=uTree.y+.17*a1.w;sc=ease(q*9.)*ease((1.-q)*9.)*ease((uBloom-2.6)/.8);}
    wl=wilt(c.x);sc*=(1.-wl)*a0.w*(1.-uStill);c.x+=wl*wl*.4;t=uT*1.2+k*2.4;
    n=rot(normalize(vec3(sin(a1.y*9.),cos(a1.y*5.),.4)),t*(1.+a1.z*1.6)+a1.y*30.)*vec3(0,0,1);lz0=.004;}
  float oo=sat(o*1.32-ly*.32),e=1.-pow(1.-oo,2.6);e+=.10*sin(PI*oo)*oo*step(.001,oo)*(1.-uStill);
  vec3 e1=normalize(cross(vec3(0.02,1,0),n)),e2=cross(n,e1);
  float fl=uMode==2?0.:ease((wl-.06-.42*h11(seed*31.+a2.x))/.42);
  float typ=a3.w,len=a2.z*sc,wid=a2.w;
  vec3 P,N;
  if(typ>8.5){ // 花心
    float a=u*PI,r=w*len*mix(.35,1.,e);vec3 d=e1*cos(a)+e2*sin(a);P=d*r+n*(len*a3.z*(1.-w*w)+len*.12);N=normalize(n+d*w*1.1);}
  else{
    float th=mix(typ>7.5?.30:.46-.05*ly,a3.x,e),cu=mix(typ>7.5?-.45:-.86,a3.y,e),md=th+cu*w*.5,en=th+cu*w;
    float grow=typ>7.5?mix(.8,1.,e):mix(.60,1.,e),r=len*w*grow;
    r*=1.-.10*typ*pow(w,6.)*(1.-u*u)+.05*sin(u*7.+seed*20.)*w*w;                       // 瓣尖的缺口和参差
    float hw=wid*len*grow*mix(.8,1.,e)*pow(max(0.,sin(PI*pow(min(w,.997),mix(1.75,1.25,step(7.5,typ))))),.72)+.02*len*(1.-w);
    float an=a2.x+.12*sin(seed*50.);vec3 R=e1*cos(an)+e2*sin(an),T=e2*cos(an)-e1*sin(an);
    P=R*r*sin(md)+n*(r*cos(md)+a3.z*u*u*hw+.05*len*sin(u*5.+seed*40.)*w*w*e+.012*len*ly)+T*u*hw;
    N=normalize(n*sin(en)-R*cos(en)-T*u*a3.z*1.5+T*.22*cos(u*5.+seed*40.)*w);}
  if(fl>0.){P=rot(normalize(vec3(.3,1.,.4)),fl*7.*(seed+.4))*P*(1.-fl*fl);c+=vec2(fl*fl*(.25+.4*seed),-.12*fl+.24*fl*fl);}
  vec2 q=c+P.xy*vec2(1.,-1.);vU=vec2(u,w);vN=N;vQ=q;vC0=a4;vC1=a5;
  float pulse=uMode==2?0.:sin(PI*sat(o))*step(0.,uBloom)*(1.-uStill)*(uMode==1?.12:1.);vE=vec4(typ,pulse,wl,uMode==1?a1.z:.75);
  gl_Position=sc<=.0002||(uMode==2&&uBloom<.45)?vec4(2,2,2,1):place(q,gd,lz0+P.z*.22);}`,
  HEAD + LIT + `
uniform int uMode; in vec2 vU; in vec3 vN; in vec2 vQ; in vec4 vC0,vC1; in vec4 vE; out vec4 o;
void main(){float u=vU.x,w=vU.y,seed=vC1.w,typ=vE.x;vec3 c;
  if(typ>8.5){float a=u*PI;vec2 p=vec2(cos(a),sin(a))*w*5.5;float d=length(fract(p+.5*step(1.,mod(p.yx,2.)))-.5);
    c=mix(vC1.rgb,vC0.rgb,smoothstep(.55,.15,d));c*=.62+.55*(1.-w)+.2*h21(floor(p*1.)+seed*9.);}
  else if(typ>7.5){c=mix(vec3(.24,.40,.18),vec3(.44,.56,.26),w)*(.85+.3*line_(u*2.5));}
  else{c=mix(vC0.rgb,vC1.rgb,smoothstep(.02,.92,w+.10*(vn(vec2(u*4.,w*3.)+seed*30.)-.5)));
    // 脉络从瓣根散开，到瓣尖变细
    float v=line_(u*3.5+.5)+.55*line_(u*8.+.25*sin(w*7.+seed*9.))*smoothstep(.2,.6,w);c=mix(c,mix(vC0.rgb,c,.35)*.94,sat(v)*vC0.a*(1.-.55*w));
    c*=.95+.10*vn(vec2(u*26.,w*5.)+seed*70.);c=mix(c,c*.9+.12,smoothstep(.72,1.,max(abs(u),w))*.55);c*=mix(.58,1.,smoothstep(0.,.42,w));}
  if(uMode==1){c*=mix(vec3(.66,.48,.62),vec3(.88,.80,.81),vE.w);}
  c=brown(c,vE.z);vec3 n=normalize(vN);if(n.z<0.)n=-n;
  vec3 r=lit(c,n,typ>7.5?.35:.72,vQ);r+=c*vE.y*vec3(.85,.62,.42)*(.4+.6*w);o=vec4(r,1);}`];

  // ---------- 每样东西长在哪 ----------
  const random = seed => { let a = seed * 7919 + 13; return () => (a = (a * 16807) % 2147483647) / 2147483647; };
  const mix = (a, b, t) => a + (b - a) * t;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const TAU = Math.PI * 2;

  // 树：一根枝分出更细的枝，一共七层
  function growTree() {
    const r = random(58), limbs = [], leaves = [], blooms = [], tips = [];
    const branch = (x, y, a, len, w, level, from, clump) => {
      const bend = (r() - 0.5) * (level ? 0.75 : 0.3), x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      const cx = x + Math.cos(a + bend) * len * 0.55, cy = y + Math.sin(a + bend) * len * 0.55, to = from + len, n = level === 0 ? 3 : level < 3 && r() < 0.35 ? 3 : 2;
      limbs.push({ x, y, cx, cy, x2, y2, w, w2: w * (level === 0 ? 0.74 : 0.7), from, to, level, z: r() });
      const at = t => { const u = 1 - t; return [u * u * x + 2 * u * t * cx + t * t * x2, u * u * y + 2 * u * t * cy + t * t * y2]; };
      if (level === 3) clump = { x: x2, y: y2, z: r() };
      if (level === 2 || level === 3) tips.push({ x: x2, y: y2 });
      const many = [9, 6, 6, 5, 5, 6, 8][level];
      for (let i = 0; i < many; i++) {
        const t = level ? 0.25 + 0.75 * (i + r() * 0.8) / many : 0.1 + 0.9 * i / many, [px, py] = at(Math.min(1, t)), side = i % 2 ? 1 : -1, out = Math.PI / 2 - a;
        leaves.push({ x: px, y: py, born: mix(from, to, t), a: out + side * (0.55 + r() * 0.7), fade: level < 5 ? 1 : 0, level, s: 0.7 + r() * 0.6, clump, ph: r() });
      }
      if (level >= 3) for (let i = 0; i < (level === 6 ? 7 : level === 3 ? 4 : 3); i++) {
        const t = r(), [px, py] = at(t), q = r() * TAU, d = Math.sqrt(r()) * 0.034;
        blooms.push({ x: px + Math.cos(q) * d, y: py + Math.sin(q) * d, born: mix(from, to, t), s: 0.7 + r() * 0.6, clump, ph: r() });
      }
      if (level === 6) return;
      for (let i = 0; i < n; i++) {
        let b = a + (i - (n - 1) / 2) * (level === 0 ? 1.05 : 0.92) / (n - 1) * (0.7 + r() * 0.6) + (r() - 0.5) * 0.16;
        b = mix(b, Math.PI / 2, b < 0.12 || b > 3.02 ? 0.4 : 0.035);
        branch(x2, y2, b, len * (0.72 + r() * 0.17), w * (n === 3 ? 0.58 : 0.66), level + 1, to, clump);
      }
    };
    branch(0, -0.012, Math.PI / 2 + 0.07, 0.25, 0.030, 0, 0);
    const top = Math.max(...blooms.map(b => b.y)), long = Math.max(...limbs.map(l => l.to));
    const shade = (p, c) => { const k = c ? (p.y - c.y) * 5.5 + (p.x - c.x) * 1.5 + c.z * 0.5 : 0.4; return Math.min(1, Math.max(0, 0.18 + k * 0.62 + (p.y / top - 0.6) * 0.5)); };
    return {
      limbs: limbs.flatMap(l => [l.x / top, l.y / top, l.cx / top, l.cy / top, l.x2 / top, l.y2 / top, l.w / top, l.w2 / top, l.from / long, l.to / long, l.level, l.z]),
      leaves: leaves.flatMap(l => [l.x / top, l.y / top, l.born / long, l.a, l.fade ? l.born / long + 0.36 + 0.1 * l.ph : 9, l.ph, l.level < 5 ? 0.5 : shade(l, l.clump), 0.024 * l.s, 0, 0, 0, 0]),
      blooms: blooms.map(b => ({ x: b.x / top, y: b.y / top, born: b.born / long, s: b.s, ph: b.ph, shade: shade(b, b.clump) })),
      tips: tips.map(t => ({ x: t.x / top, y: t.y / top })),
    };
  }

  const COLORS = [['#a81f4c', '#f0637f'], ['#d9502f', '#ffa277'], ['#f2c9a8', '#fff6ea'], ['#8c1f63', '#e069a4'], ['#e08a1e', '#ffd566'], ['#6a4bb0', '#b79af0'], ['#d9607a', '#ffd0cf']];
  // 每种花的花瓣：[第几圈, 每圈几瓣, 长, 宽, 张开角度, 卷曲, 凹凸, 缺口]
  const KINDS = [
    { rings: [[0, 13, 1, 0.17, 1.50, 0.30, 0.3, 1], [0.35, 13, 0.9, 0.16, 1.32, 0.25, 0.3, 1]], heart: [0.27, 0.42, '#ffcf4a', '#a8561c'] },                                       // 雏菊
    { rings: [[0, 3, 1, 0.62, 1.12, -0.25, 0.5, 0.4], [0.4, 3, 0.92, 0.60, 0.92, -0.3, 0.55, 0.4]], turn: 1.05, heart: [0.2, 0.7, '#e8c66a', '#2c1020'] },                         // 虞美人
    { rings: [[0, 8, 1, 0.40, 1.42, 0.1, 0.6, 0.8], [0.22, 7, 0.86, 0.38, 1.12, -0.15, 0.7, 0.8], [0.45, 6, 0.70, 0.36, 0.82, -0.4, 0.8, 0.6], [0.68, 5, 0.54, 0.34, 0.52, -0.6, 0.9, 0.4], [0.9, 3, 0.38, 0.36, 0.28, -0.7, 0.9, 0.2]], turn: 0.5, heart: [0.1, 0.8, '#ffe08a', '#c98a3a'] }, // 芍药
    { rings: [[0, 5, 1, 0.44, 1.32, 0.2, 0.35, 1.2]], heart: [0.13, 1.1, '#fff0a8', '#e0a030'] },                                                                                      // 五瓣小花
  ];
  // 一朵花拆成一瓣一瓣的数据
  function flower(out, plant, kind, colors, size, seed, light) {
    const k = KINDS[kind], [c0, c1] = colors.map(rgb), vein = kind === 2 ? 0.4 : 0.8;
    k.rings.forEach(([layer, n, len, wid, open, curl, cup, notch], i) => {
      for (let j = 0; j < n; j++) out.push(...plant, j * TAU / n + i * (k.turn || TAU / n / 2) + seed * 6, layer, len * size, wid, open, curl, cup, notch, ...c0, vein, ...c1.map(v => Math.min(1, v * (1 - 0.06 * i))), (seed * 7 + j * 0.137 + i * 0.31) % 1);
    });
    if (!light) for (let j = 0; j < 5; j++) out.push(...plant, j * TAU / 5 + 0.4, -0.25, size * 0.56, 0.24, 2.0, 0.5, 0.4, 8, 0, 0, 0, 0, 0, 0, 0, (seed + j * 0.2) % 1); // 花萼
    const [r, dome, a, b] = k.heart;
    out.push(...plant, 0, 0.3, r * size, 1, 0, 0, dome, 9, ...rgb(a), 0, ...rgb(b), seed);
  }

  function growMeadow() {
    const r = random(9), stems = [], leaves = [], petals = [], front = [], count = [];
    const add = (plant, kind, color, size, seed, out) => {
      stems.push(...plant);
      const n = 4 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) leaves.push(...plant.slice(0, 7), 0.24 + r() * 0.12, 0.05 + 0.66 * (i + r() * 0.6) / n, (i % 2 ? 1 : -1) * (0.5 + r() * 0.55), 0.042 * (1.15 - 0.5 * i / n) * (0.8 + r() * 0.4), r());
      flower(out, plant, kind, COLORS[color], size, seed);
    };
    for (let i = 0; i < 300; i++) {
      const d = r() ** 0.85, v = mix(0.665, 1.03, d), s = (v - 0.575) / 0.425, kind = Math.floor(r() * 4), roll = r();
      const color = roll < 0.24 ? 0 : roll < 0.4 ? 1 : roll < 0.56 ? 2 : roll < 0.7 ? 3 : roll < 0.82 ? 4 : roll < 0.9 ? 5 : 6;
      add([((i * 0.618034) % 1) * 1.08 - 0.04, v, s, 0.085 + r() * 0.085, 0.10 + r() * 0.52, r() * TAU, (r() - 0.5) * 1.6, 0], kind, color, (kind === 3 ? 0.030 : 0.039) * (0.85 + r() * 0.35), r(), petals);
      count.push([stems.length / 8, leaves.length / 12, petals.length / 24]);
    }
    const near = [[-0.005, 1.12, 0.20, 1, 0], [0.07, 1.13, 0.155, 2, 6], [0.15, 1.1, 0.105, 0, 2], [0.235, 1.09, 0.075, 3, 4], [0.80, 1.09, 0.08, 3, 2], [0.865, 1.11, 0.125, 1, 1], [0.935, 1.12, 0.165, 2, 3], [1.01, 1.12, 0.21, 0, 0]];
    const frontStems = stems.length / 8, frontLeaves = leaves.length / 12;
    near.forEach(([x, v, h, kind, color], i) => add([x, v, 2.15, h, -(0.85 + (i * 5 % 8) * 0.055), i * 1.7, (r() - 0.5) * 0.8, 0], kind, color, 0.033, r(), front));
    return { stems, leaves, petals, front, count, frontStems, frontLeaves };
  }

  function build() {
    const tree = growTree(), meadow = growMeadow(), r = random(77), grass = [], blossoms = [], drift = [];
    for (let i = 0; i < 16000; i++) { const d = r() ** 1.15; grass.push(r() * 1.04 - 0.02, mix(0.612, 1.09, d), 0.036 + r() * 0.05, r() - 0.5, r(), r() * TAU, r(), 0.0016 + r() * 0.0016); }
    const PINK = [['#a02a5c', '#e8809f'], ['#b83a6a', '#fbacc0'], ['#c44a76', '#ffc6d0'], ['#cc5c80', '#ffe0e0']];
    for (const b of tree.blooms) flower(blossoms, [b.x, b.y, b.born, 1, 0, b.ph, b.shade, 0], 3, PINK[Math.min(3, Math.floor(b.shade * 2.6 + b.ph * 1.3))], 0.0285 * b.s, b.ph, true);
    const FALL = [['#d9628a', '#ffd6dc'], ['#c74674', '#ffb3c2'], ['#b52a55', '#f27a92'], ['#e8a27e', '#fff0e2']];
    for (let i = 0; i < 1000; i++) {
      const c = FALL[Math.floor(r() ** 1.4 * 4)].map(rgb), kind = i < 60 ? 2 : i % 2, big = i > 940 ? 3.2 : 1;
      drift.push(r(), r(), r(), 1, kind, r(), r(), big > 1 ? 1 : r(), 0, 0, (0.010 + r() * 0.008) * big, 0.40, 1.25, 0.75, 0.35, 0.8, ...c[0], 0.8, ...c[1], r());
    }
    return { tree, meadow, grass, blossoms, drift };
  }

  return { LIMB, LEAF, GRASS, STEM, PETAL, HEAD, build };
})();
