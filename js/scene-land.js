// 天空、太阳、山脉和戈壁。写给显卡的小程序（着色器），每个像素各算各的颜色。
// 山和地是真正的立体地形：先算一次每个像素看到哪里、朝向哪边，存起来；之后每一帧只重新打光。
const SceneLand = (() => {
  'use strict';
  const hex = h => `vec3(${[1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4))})`;
  const tone = (a, b, c) => `tone3(${hex(a)},${hex(b)},${hex(c)})`; // 荒凉的黄昏、长满后的暮色、花开时的霞光

  // 所有着色器都用得到的东西。画面高度算 1，宽度是 uA；HZ 是地平线的高度。
  const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform float uA,uT,uP,uG,uB,uW,uBloom,uReach,uZoom,uGust,uStill,uPx;
uniform vec3 uTree; uniform vec2 uSun;
const float HZ=.575, PI=3.14159265;
float sat(float x){return clamp(x,0.,1.);}
float ease(float x){x=sat(x);return x*x*(3.-2.*x);}
uint uh(uint x){x^=x>>16;x*=0x7feb352dU;x^=x>>15;x*=0x846ca68bU;x^=x>>16;return x;}
float h11(float n){return float(uh(floatBitsToUint(n+1.5)))/4294967295.;}
float h21(vec2 p){ivec2 i=ivec2(floor(p));return float(uh(uint(i.x)*1597334677U^uh(uint(i.y)*3812015801U+7U)))/4294967295.;}
vec2 h22(vec2 p){float a=h21(p);return vec2(a,h21(p+vec2(113.,57.)));}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
// 风沙从左往右吹过来，吹到哪里，哪里枯萎。返回 0（没吹到）到 1（吹过了）
float wilt(float x){return uW<=0.?0.:ease(uW*1.9-x/uA*.9);}
// 离树多远，决定光什么时候照到你、你什么时候开
float openAt(vec2 p,float jitter){
  if(uBloom<0.)return 0.;
  if(uStill>.5)return ease(uBloom/2.2);
  float far=sat(length((p-uTree.xy)*vec2(1.,1.5))/uReach);
  return sat((uBloom-.45-far*1.02-jitter*.1)/.63);
}
// 风：一阵一阵地从左边推过来，加上自己的轻轻晃动
float wind(float x,float ph){
  float t=uT,g=.5+.5*sin(x*2.3-t*.95+1.4*sin(t*.21+x*.8));g*=.55+.45*sin(t*.33-x*.7);
  float w=.05+.2*g+(.028+.03*g)*sin(t*1.9+ph)+.012*sin(t*4.7+ph*3.);
  float away=x-uTree.x;w+=uGust*(.5*sign(away)*exp(-abs(away)*.7)+.13*sin(t*15.+ph));
  return w*(1.-uStill)+.75*sin(PI*wilt(x))*(1.-uStill);
}
vec3 tone3(vec3 a,vec3 b,vec3 c){return mix(mix(a,b,uG),c,uB);}
`;
  const VERT = COMMON + `
out vec2 uv; void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=vec2(p.x*uA,1.-p.y);gl_Position=vec4(p*2.-1.,0,1);}`;

  // ---------- 地形（窗口大小变了才算一次） ----------
  const TERRAIN = COMMON + `
in vec2 uv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
vec3 noised(vec2 p){vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
  float a=h21(i),b=h21(i+vec2(1,0)),c=h21(i+vec2(0,1)),d=h21(i+vec2(1,1));
  return vec3(a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y,du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx));}
// 被雨水冲刷过的山：坡越陡，小起伏越少，于是有了山脊和冲沟
float eroded(vec2 p,int n){float a=0.,b=1.;vec2 d=vec2(0);for(int i=0;i<n;i++){vec3 q=noised(p);d+=q.yz;a+=b*q.x/(1.+dot(d,d));b*=.5;p=mat2(1.6,-1.2,1.2,1.6)*p;}return a;}
float rockAt(vec2 p){
  float h=0.;vec2 g=floor(p/1.7);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=g+vec2(i,j);float k=h21(c+31.);if(k>.34)continue;
    vec2 o=(c+.2+.6*h22(c))*1.7;float r=.05+.75*k*k*k*8.*.34+.09*h21(c+9.);
    vec2 q=(p-o)*vec2(.8+.4*h21(c+3.),1.);q+=.35*r*(vec2(vn(q*7./r*.35),vn(q*7./r*.35+9.))-.5);
    float s=r*r-dot(q,q);if(s>0.)h=max(h,sqrt(s)*(.62+.3*vn(p*9.)));}
  return h;}
float crackAt(vec2 p){ // 干裂的纹路：找最近的两块地皮的分界
  p+=.22*vec2(vn(p*2.3),vn(p*2.3+7.));vec2 n=floor(p),f=p-n,mg,mr;float md=8.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+h22(n+g)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}
  md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),r=g+h22(n+g)-f;if(dot(mr-r,mr-r)>1e-5)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}
  return md;}
float height(vec2 p,int n){
  float z=p.y,h=0.;
  if(z<34.)h+=(rockAt(p)+.05*(fbm(p*1.1,3)-.5))*(1.-smoothstep(20.,34.,z));
  float hill=smoothstep(9.,46.,z);
  h+=hill*(2.6*vn(p*vec2(.045,.05)+3.)+.9*vn(p*.13)+.28*fbm(p*.6,3)-1.1);
  float m=smoothstep(62.,125.,z);
  if(m>0.){float e=eroded(p*.0165+vec2(4.3,1.7),n);h+=m*(e*e*17.+e*7.-5.);
    float m2=smoothstep(170.,250.,z);if(m2>0.){float f=eroded(p*.0092+vec2(1.2,8.),n);h+=m2*(f*f*46.+4.);}}
  return h;}
void main(){
  vec3 d=vec3(uv.x-uA*.5,HZ-uv.y,1.);float t=1.7,h=0.,pt=t;bool hit=false;
  for(int i=0;i<330;i++){float y=1.+d.y*t;h=height(vec2(d.x,1.)*t,5);if(y<h){hit=true;break;}pt=t;t+=max(.0055*t,.42*(y-h));if(t>520.||(d.y>0.&&y>62.))break;}
  if(!hit){o0=vec4(0,0,0,-1);o1=vec4(0);return;}
  for(int i=0;i<7;i++){float m=.5*(t+pt);if(1.+d.y*m<height(vec2(d.x,1.)*m,5))t=m;else pt=m;}
  vec2 p=vec2(d.x,1.)*t;float e=max(.0012*t,.004);
  float c1=0.,c2=0.;
  if(t<26.){float f=1.-smoothstep(9.,26.,t),w=.006+.0016*t+.012*vn(p*5.);c1=(1.-smoothstep(w*.5,w+.02,crackAt(p*vec2(1.7,1.35))))*f;c2=(1.-smoothstep(w*.3,w+.03,crackAt(p*vec2(5.2,4.4)+5.)))*f*.55*smoothstep(.35,.6,vn(p*.8));}
  #define HF(q) (height(q,9))
  float h0=HF(p),hx=HF(p+vec2(e,0)),hz=HF(p+vec2(0,e));
  vec3 n=normalize(vec3(h0-hx,e,h0-hz));
  float r=.02*t+.05,avg=0.;for(int i=0;i<6;i++){float a=float(i)*1.047;avg+=height(p+r*vec2(cos(a),sin(a)),6);}
  float ao=clamp(.62+1.5*(h0-avg/6.)/r,.0,1.);
  // 朝光的方向，前面挡着的东西有多高。太阳越低，影子越长
  vec2 l=normalize(vec2(uTree.x>.5*uA?.82:.7,-.45));float hor=-1.;for(int i=1;i<22;i++){float s=(.006*t+.03)*pow(1.32,float(i));hor=max(hor,(height(p+l*s,5)-h0)/s);}
  float rock=t<34.?smoothstep(.012,.05,rockAt(p)):0.;
  o0=vec4(n,t);o1=vec4(max(c1,c2),ao,hor,rock);
}`;

  // ---------- 每一帧：给天空和地形上色、打光 ----------
  const LIGHT = COMMON + `
in vec2 uv; out vec4 o; uniform sampler2D uG0,uG1;
vec3 sky(vec2 q){
  float y=q.y/HZ;
  vec3 a=${tone('#6a4a58', '#2a1a40', '#8a4a8e')},b=${tone('#a07272', '#5b2c56', '#e2688c')},c=${tone('#d49c7c', '#a84a62', '#ffa684')},e=${tone('#f0c99c', '#e08a66', '#ffdca4')};
  vec3 s=mix(a,b,smoothstep(0.,.46,y));s=mix(s,c,smoothstep(.38,.8,y));s=mix(s,e,smoothstep(.72,1.02,y));
  vec2 d=(q-uSun)*vec2(1.,1.25);float r=length(d),k=mix(mix(.55,.5,uG),1.,uB);
  s+=k*(vec3(1.,.58,.32)*.30*exp(-r*3.8)+vec3(1.,.74,.46)*.34*exp(-r*11.)+vec3(1.,.85,.6)*.25*exp(-max(0.,r-.05)*38.));
  // 云：薄薄的几层，朝太阳的边缘被照亮
  float z=1./(HZ-q.y+.09);vec2 cp=vec2((q.x-uA*.5)*z*.55+uT*.006*(1.-uStill),z*.9);
  float n=fbm(cp*vec2(1.,1.7)+vec2(0,uT*.002),6),n2=fbm(cp*vec2(1.,1.7)+(uSun-q)*vec2(.16,-.2)*1.4+vec2(0,uT*.002),4);
  float cl=smoothstep(.47,.76,n)*smoothstep(0.,.12,HZ-q.y)*mix(.5,.85,uB);
  vec3 lit=mix(c,e,.38)+vec3(.15,.08,.07)*k,dark=mix(a,b,.55)*.95;
  s=mix(s,mix(dark,lit,sat(.5+(n-n2)*4.5+.25*exp(-r*2.5))),cl);
  // 天黑下来时的几颗星
  vec2 g=floor(q*95.),f=fract(q*95.)-.5;float st=h21(g+5.);
  s+=step(.985,st)*smoothstep(.16,.0,length(f-.5*(h22(g)-.5)))*sat(uG*2.4-1.35)*(1.-uB)*(1.-cl)*smoothstep(.36,.05,q.y)*(.5+.5*sin(uT*1.7+st*900.))*.8;
  float R=mix(.043,.074,uB),disc=smoothstep(R+.0018,R-.0018,length(q-uSun));
  vec3 sun=mix(vec3(1.5,1.28,.92),vec3(1.9,1.66,1.25),uB)*(1.06-.12*smoothstep(0.,R,length(q-uSun)));
  return mix(s,sun,disc*(1.-.45*cl));}
void main(){
  vec2 sz=vec2(textureSize(uG0,0)),q=uTree.xy-vec2(0,uTree.z*.45);vec2 v=q+(uv-q)/uZoom;
  vec2 tc=vec2(v.x/uA,1.-v.y);vec4 a=texture(uG0,tc),b=texture(uG1,tc);
  if(texelFetch(uG0,ivec2(clamp(tc,0.,.9999)*sz),0).w<0.){o=vec4(sky(v),1);return;}
  if(a.w<0.)a=texelFetch(uG0,ivec2(tc*sz),0);
  float t=a.w;vec3 n=normalize(a.xyz);vec2 p=vec2(v.x-uA*.5,1.)*t;
  float wl=wilt(v.x),G=ease(uP*(1.-wl)),B=uB*(1.-wl),near=1.-smoothstep(20.,60.,t);
  // 土和岩石
  float g1=fbm(p*vec2(2.6,3.4),5),g2=t<16.?vn(p*31.)*.6+vn(p*74.)*.4:.5,mt=smoothstep(55.,110.,t);
  vec3 soil=mix(vec3(.47,.31,.24),vec3(.76,.58,.45),smoothstep(.25,.72,g1));soil*=.84+.32*g2;
  float peb=t<12.?smoothstep(.79,.86,vn(p*17.+3.))*(1.-smoothstep(5.,12.,t)):0.;soil=mix(soil,vec3(.72,.55,.44)*(.7+.6*vn(p*60.)),peb*.7);
  vec3 stone=mix(vec3(.45,.33,.30),vec3(.72,.58,.49),fbm(p*5.+n.xz*2.,4));
  float sy=1.+(HZ-v.y)*t+3.2*fbm(p*.045,3),strata=mix(vn(vec2(sy*1.1,3.)),vn(vec2(sy*3.7,9.)),.35);
  vec3 mountain=mix(vec3(.34,.23,.27),vec3(.66,.46,.42),.45*strata+.55*fbm(p*.09,4));
  vec3 alb=mix(mix(soil,stone,b.w),mountain,mt);
  // 草从一小片一小片长开
  float flat_=smoothstep(.55,.86,n.y),patch_=.16+.7*fbm(p*.75+11.,4);
  float cover=smoothstep(patch_-.14,patch_+.16,G*1.24)*mix(flat_,.26*flat_*step(.01,G),mt)*(1.-b.w*.35);
  vec3 grassA=mix(vec3(.36,.36,.17),vec3(.25,.43,.24),G),grass=mix(grassA,vec3(.30,.47,.19),B)*(.68+.6*g1)*(.85+.3*g2);
  alb*=1.-.72*b.x*(1.-cover);alb=mix(alb,grass,cover*.93);
  // 远处山坡上的花海，光照到哪里开到哪里
  float o1=openAt(v,h21(p*2.)*2.)*(1.-wl);
  if(o1>0.&&t>5.){float zone=fbm(p*vec2(.055,.16)+2.,3);vec3 fl=zone<.4?vec3(.93,.36,.50):zone<.5?vec3(1.,.72,.62):zone<.58?vec3(1.,.80,.42):vec3(.78,.34,.62);
    vec2 gp=p*vec2(8.,5.)/(1.+t*.05);gp+=1.3*vec2(vn(gp*.7),vn(gp*.7+9.));vec2 gi=floor(gp);float k=h21(gi+4.),dots=smoothstep(.40,.16,length(fract(gp)-.5-.35*(h22(gi)-.5)))*step(.38,k);fl=mix(fl,k<.55?vec3(1.,.93,.88):k<.72?vec3(.95,.42,.52):k<.86?vec3(1.,.66,.44):vec3(.70,.46,.80),.55*(1.-smoothstep(20.,60.,t)));
    float soft=smoothstep(8.,44.,t);alb=mix(alb,fl*(.9+.35*g2),mix(dots,.62,soft)*o1*smoothstep(4.,8.,t)*mix(1.,flat_,.6)*(1.-mt*.6));}
  // 光：太阳越低越长的影子，天光补亮暗处
  float el=mix(mix(.62,.13,uG),.55,uB);vec3 L=normalize(vec3(uTree.x>.5*uA?.82:.7,el,-.45));
  float sh=smoothstep(b.z-.05,b.z+.14,el/.93),df=max(dot(n,L),0.);
  vec3 key=tone3(vec3(1.22,.98,.76),vec3(1.02,.60,.54),vec3(1.58,1.24,.94)),amb=tone3(vec3(.44,.36,.40),vec3(.66,.52,.70),vec3(.76,.62,.70));
  float ao=mix(1.,b.y,.75);
  vec3 c=alb*(key*df*sh*1.15+amb*ao*(.72+.28*n.y));
  c+=alb*key*.5*pow(sat(1.-dot(n,normalize(vec3(-(v.x-uA*.5),v.y-HZ,-1.)))),4.)*sh*mt; // 山脊的亮边
  float bz=near*sat((v.y-HZ)*4.);vec2 sg=(v-uTree.xy)*vec2(1.,5.);float shade=exp(-pow(length(sg)/(uTree.z*.4*max(.05,uP)),2.))*ease(uP*2.)*(1.-wl); // 树荫，光斑从叶缝里漏下来
  c*=1.-shade*.62*(1.-.45*smoothstep(.5,.7,vn(v*vec2(48.,130.)+uT*.12)))*bz;
  // 空气：越远越融进天边的颜色
  vec3 air=mix(${tone('#cf9a80', '#8c4462', '#ff9f84')},${tone('#f0c090', '#d8745f', '#ffd296')},exp(-2.6*abs(v.x-uSun.x)));
  c=mix(c,air,(1.-exp(-max(0.,t-7.)*mix(mix(.0052,.0068,uG),.0044,uB)))*.93);
  o=vec4(c,1);
}`;
  return { COMMON, VERT, TERRAIN, LIGHT, tone, hex };
})();
