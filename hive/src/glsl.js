// ---------------------------------------------------------------- shaders: every world is painted by code
const VS_FULL = `#version 300 es
in vec2 aQ; out vec2 vP; void main(){ vP=aQ*2.; gl_Position=vec4(aQ*2.,0.,1.); }`;
const GL_LIB = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n*3.7+17.1));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(.8,.6,-.6,.8)*p*2.03+vec2(17.3,9.1);a*=.5;}return s;}
vec4 vo(vec2 p){vec2 n=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),o=h2(n+g);float d=length(g+o-f);if(d<a){b=a;a=d;id=n+g;}else if(d<b)b=d;}return vec4(a,b,id);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float ps(float x,float n){return floor(x*n+.5)/n;}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
vec3 hue(vec3 c,float a){const vec3 k=vec3(.57735);float s=sin(a),o=cos(a);return c*o+cross(k,c)*s+k*dot(k,c)*(1.-o);}
`;
// Each world is its own small program, built the first time the camera gets near it. All of them in one program is
// what Direct3D compiles worst: it expands every branch, and never came back on a machine that builds each one in 0.1 s.
const WORLD_SRC = `#version 300 es
precision highp float; in vec2 vP; out vec4 o;
uniform vec2 uAsp,uPan; uniform float uT,uF,uHue,uR,uTop,uEdge,uFade; 
const vec3 INK=vec3(.17,.08,.21);
${GL_LIB}
float ink(float d,float w){float a=fwidth(d);return 1.-ss(w-a,w+a,abs(d));}
float cov(float d){float a=fwidth(d)+1e-5;return ss(-a,a,d);}
vec3 leafy(vec2 p,float sd){float A0=length(vec2(dFdx(p.x),dFdy(p.y)))*1.1;
  vec3 c=mix(vec3(.24,.14,.13),vec3(.33,.20,.15),ps(fb(p*3.+sd),5.));
  for(int L=0;L<4;L++){float fl=float(L);vec2 q=rot(fl*1.13+sd)*p*(1.25+fl*.12)+fl*7.31+sd;vec2 n=floor(q);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=n+vec2(i,j),r=h2(g+fl*31.7);if(r.x<.32)continue;vec2 d=rot(r.y*6.283)*(q-g-.5-(r-.5)*.7);float len=.5+.28*r.x,x=d.x/len;if(abs(x)>1.06)continue;
      float w=.27*(1.-x*x)*(1.-.3*x)*(1.+.05*sin(d.x*70.)),e=w-abs(d.y);float a=A0*1.4;
      c*=1.-.34*ss(-.055,-.005,e);if(e<-.02)continue;
      float hh=fract(r.x*7.7+r.y);vec3 k=hh<.3?vec3(.80,.47,.22):hh<.55?vec3(.66,.33,.21):hh<.8?vec3(.74,.58,.29):vec3(.47,.49,.25);k*=.86+.22*ps(vn(d*9.+r*20.),3.);
      float v=abs(d.y),sv=abs(fract((d.x+v*.75)*8.)-.5);k=mix(k,k*.72,(1.-ss(.05,.05+a*9.,sv))*.8);k=mix(k,k*.55,1.-ss(.008,.008+a,v));
      c=mix(c,INK,ss(-.016-a,-.016+a,e));c=mix(c,k,ss(0.,a,e));}}
  return c;}
vec3 lawn(vec2 p){float n=ps(fb(p*1.9),6.);vec3 c=mix(vec3(.20,.33,.20),vec3(.42,.54,.25),n);
  for(int L=0;L<3;L++){vec2 q=rot(float(L)*.5-.4)*p*vec2(8.,3.6)+float(L)*13.;vec2 g=floor(q),f=fract(q)-.5;float r=h1(g+float(L));f.x+=(r-.5)*.6+f.y*f.y*(r-.5)*1.6;float w=.10*(.5-f.y)*1.5;float e=w-abs(f.x);float a=fwidth(f.x);if(r>.35&&abs(f.y)<.47){c=mix(c,INK*1.3,ss(-.05-a,-.05+a,e)*.55);c=mix(c,mix(vec3(.36,.52,.22),vec3(.64,.70,.32),r),ss(-a,a,e));}}
  vec2 q=p*1.9+3.;vec2 g=floor(q);vec2 r=h2(g);vec2 f=q-g-.3-r*.4;if(r.x>.66){float a=atan(f.y,f.x),R=length(f),k=.17*(.72+.28*cos(a*7.+r.y*6.));float e=k-R;c=mix(c,INK,cov(e+.018));c=mix(c,r.y>.5?vec3(.97,.93,.85):vec3(.93,.62,.71),cov(e));c=mix(c,vec3(.95,.72,.25),cov(.05-R));}
  return c;}
vec3 canopy(vec2 p){vec2 q=p*3.3;vec4 v=vo(q);float b=vn(v.zw*3.1);vec3 c=b<.33?vec3(.20,.38,.29):b<.66?vec3(.29,.47,.27):vec3(.42,.53,.25);float l=1.-v.x*1.15+.16*vn(q*7.)-.08;c*=.62+.55*ps(l,4.);c=mix(c,INK,1.-ss(.03,.08,v.y-v.x));
  float rd=abs(p.y+.42+.24*sin(p.x*1.5+.4))-.085;c=mix(c,INK,cov(-(rd-.022)));c=mix(c,vec3(.80,.68,.47)*(.93+.1*ps(vn(p*14.),3.)),cov(-rd));c=mix(c,vec3(.93,.86,.68),cov(-(abs(rd+.085)-.006))*step(.4,fract(p.x*5.)));
  vec2 h=p*1.35+vec2(.2,2.4);vec2 g=floor(h),r=h2(g+4.);if(r.x>.62){vec2 f=rot((r.y-.5)*1.2)*(h-g-.5);vec2 d=vec2(.24,.17)-abs(f);float e=min(d.x,d.y);c*=1.-.35*cov(min(vec2(.24,.17)-abs(f-vec2(.035,-.045)),vec2(9.)).x<0.||(.17-abs(f.y+.045))<0.?-1.:1.);c=mix(c,INK,cov(e+.018));vec3 k=r.y>.5?vec3(.78,.36,.28):vec3(.47,.48,.62);c=mix(c,k*(f.y>0.?1.12:.84),cov(e));}
  return c;}
vec3 town(vec2 p){vec2 q=rot(.32)*p*2.1+.22*vec2(fb(p*1.4),fb(p*1.4+7.));vec2 s=vec2(1.,1.5);vec2 g=floor(q*s);float off=h1(vec2(g.y,3.))*.8;vec2 u=q*s;u.x+=off;g=floor(u);vec2 f=fract(u);float r=h1(g*1.7+2.);
  vec3 c=r<.24?vec3(.83,.71,.38):r<.46?vec3(.55,.63,.31):r<.64?vec3(.72,.57,.36):r<.82?vec3(.40,.53,.32):vec3(.90,.82,.53);float st=r<.5?f.x:f.y;c*=.93+.09*step(.5,fract(st*13.));vec2 e2=min(f,1.-f)/s;float e=min(e2.x,e2.y);c=mix(c,vec3(.27,.36,.22),1.-ss(.012,.022,e));
  float t=fb(p*1.15+4.3);if(t>.52){vec2 h=rot(.32)*p*11.;vec2 hg=floor(h),hf=fract(h)-.5,hr=h2(hg);vec3 k=vec3(.78,.72,.62);float hs=.30+.08*hr.x;float he=hs-max(abs(hf.x),abs(hf.y)*1.2);k=mix(k,INK,cov(he+.07));k=mix(k,(hr.y<.5?vec3(.82,.42,.31):hr.y<.75?vec3(.92,.84,.70):vec3(.50,.53,.66))*(hf.y>0.?1.08:.86),cov(he));c=mix(c,INK,cov(t-.52));c=mix(c,k,cov(t-.527));}
  float rv=abs(p.x*.72+p.y*.36-.42+.24*sin(p.y*2.1)+.09*sin(p.y*5.3+1.))-.085;c=mix(c,INK,cov(-(rv-.02)));c=mix(c,vec3(.36,.62,.74)*(1.+.12*ps(sin(p.y*26.+vn(p*9.)*9.+uT)*.5+.5,2.)),cov(-rv));return c;}
float mh(vec2 p){float r=0.,a=.55;for(int i=0;i<4;i++){r+=a*(1.-abs(2.*vn(p)-1.));p=mat2(.8,.6,-.6,.8)*p*2.1+3.7;a*=.45;}return r;}
vec3 mount(vec2 p){vec2 q=p*1.15+vec2(2.3,5.1);float h=mh(q),l=mh(q+vec2(.035,.035))-h;float t=ps(h,11.);vec3 c=t<.45?vec3(.30,.55,.65):t<.55?vec3(.42,.55,.33):t<.66?vec3(.62,.62,.38):t<.77?vec3(.70,.56,.40):t<.88?vec3(.60,.50,.50):vec3(.96,.95,.93);c*=1.+clamp(-l*5.,-.3,.24);float f=h*11.+.5;c=mix(c,INK,(1.-ss(.4,1.3,abs(fract(f-.5)-.5)/fwidth(f)))*.75);return c;}
vec3 land(vec2 p,float cl){float h=fb(p*1.05+vec2(3.1,7.9))+.12*fb(p*5.);float s=.545;vec3 c;if(h<s){float d=ps((s-h)*5.,4.);c=mix(vec3(.38,.68,.76),vec3(.15,.32,.56),clamp(d,0.,1.));}else{float d=(h-s)*6.;c=d<.35?vec3(.80,.74,.48):d<.95?vec3(.45,.60,.33):d<1.3?vec3(.62,.57,.36):vec3(.93,.92,.90);}
  c=mix(c,INK,ink(h-s,.006));if(cl>0.){float k=fb(p*vec2(1.3,2.)+vec2(uT*.012,0.)+.8*fb(p*2.1+uT*.01));c*=1.-.25*cov(fb((p+vec2(.05,-.05))*vec2(1.3,2.)+vec2(uT*.012,0.)+.8*fb((p+vec2(.05,-.05))*2.1+uT*.01))-.86)*cl;c=mix(c,vec3(.98,.97,.94),cov(k-.86)*.94*cl);}return c;}
vec3 stars(vec2 p,vec3 c,float den){for(int L=0;L<3;L++){float s=5.+float(L)*7.;vec2 q=p*s+float(L)*9.;vec2 g=floor(q),r=h2(g);if(r.x>den)continue;vec2 f=q-g-.14-r*.72;float R=length(f),z=.07+.10*r.y,tw=.75+.25*sin(uT*(1.+r.y*3.)+r.x*40.);float e=(R>z*1.7?-1.:0.)+z*tw-min(R*1.25,sqrt(abs(f.x*f.y)+.0004)*2.2+R*.35);c=mix(c,r.y<.5?vec3(1.,.95,.8):r.y<.8?vec3(.75,.86,1.):vec3(1.,.72,.62),cov(e));}return c;}
vec3 space(vec2 p){float n=ps(fb(p*1.2+3.),6.);vec3 c=mix(vec3(.08,.06,.19),vec3(.21,.12,.33),n);return stars(p,c,.30);}
vec3 planet(vec2 p){float r=length(p);vec3 c=space(p*1.2);vec2 m=p-1.18*vec2(cos(uT*.05+.5),sin(uT*.05+.5)*.62);float mr=length(m);c=mix(c,INK,cov(.125-mr));c=mix(c,vec3(.84,.82,.77)*(m.x+m.y>-.05?1.:.6)*(vn(m*22.)>.62?.82:1.),cov(.112-mr));float R=.80;c=mix(c,vec3(.45,.75,.92),cov(R+.055+.0*r-r)*.5);if(r<R+.02){float z=sqrt(max(0.,R*R-r*r));vec3 k=land(p*1.75/(.45+z),1.);float l=dot(vec3(p,z)/R,normalize(vec3(-.45,.5,.75)));k*=.42+.66*ps(clamp(l,0.,1.)*1.1,4.);k=mix(k,k*vec3(.6,.55,1.),1.-ss(.0,.35,l));c=mix(c,INK,cov(R+.014-r));c=mix(c,k,cov(R-r));}return c;}
vec3 solar(vec2 p){vec3 c=space(p*.9+2.);vec2 S=vec2(-.60,.20);vec2 q=p-S;q.y*=1.55;float r=length(q),a=atan(q.y,q.x);float gl=.62-length(p-S);c=mix(c,vec3(.45,.20,.36),cov(gl)*.55);c=mix(c,vec3(.72,.33,.32),cov(gl-.17)*.6);float R0=length(vec2(-S.x,-S.y*1.55));
  for(int i=0;i<7;i++){float fi=float(i),k=R0*(.52+fi*.24+fi*fi*.02);c=mix(c,vec3(.72,.66,.86),ink(r-k,.0035)*.8);if(i==2)continue;float w=uT*.22/(1.+fi*.8)+fi*2.3;vec2 P=S+vec2(cos(w),sin(w)/1.55)*k;float z=.024+.022*h1(vec2(fi,2.))+(i==4?.035:0.)+(i==5?.02:0.),d=length(p-P);if(i==5){vec2 v=rot(.4)*(p-P);float g=length(v*vec2(1.,3.2));c=mix(c,INK,cov(.030-abs(g-.105)));c=mix(c,vec3(.93,.80,.55),cov(.018-abs(g-.105)));}c=mix(c,INK,cov(z+.012-d));vec3 K=i==0?vec3(.72,.66,.62):i==1?vec3(.93,.76,.47):i==3?vec3(.85,.42,.29):i==4?vec3(.90,.70,.52):i==5?vec3(.95,.84,.60):vec3(.47,.72,.90);c=mix(c,K*((p-P).x*S.x+(p-P).y*S.y>0.?1.:.62),cov(z-d));}
  vec2 u=p-S;float d=length(u),an=atan(u.y,u.x),fl=.235+.03*sin(an*11.+uT*.8)+.02*sin(an*7.-uT);c=mix(c,INK,cov(fl+.014-d));c=mix(c,vec3(.98,.60,.24),cov(fl-d));c=mix(c,vec3(1.,.83,.36),cov(.19-d));c=mix(c,vec3(1.,.95,.70),cov(.12-length(u-vec2(-.03,.04)))*.7);return c;}
vec3 nebula(vec2 p){vec2 w=p+.5*vec2(fb(p*1.1+uT*.01),fb(p*1.1+4.));float a=ps(fb(w*1.4),7.),b=ps(fb(w*1.7+9.),7.);vec3 c=vec3(.09,.07,.21);c=mix(c,vec3(.45,.16,.42),ss(.42,.75,a));c=mix(c,vec3(.13,.40,.50),ss(.45,.8,b)*.85);c=mix(c,vec3(.96,.62,.38),ss(.66,.85,a*b*1.9)*.8);return stars(p*1.0,c,.55);}
vec3 galaxy(vec2 p){float r=length(p),a=atan(p.y,p.x);vec3 c=stars(p*1.3+4.,vec3(.07,.05,.17),.2);float s=.5+.5*sin(2.*a+8.5*log(r+.07)-uT*.12+2.2*fb(p*3.));float d=exp(-r*1.25)*(.30+1.05*s)+.10*(fb(p*7.)-.45);float k=ps(clamp(d*1.25,0.,1.),9.);c=mix(c,vec3(.23,.17,.52),ss(.10,.22,k));c=mix(c,vec3(.36,.36,.80),ss(.24,.4,k));c=mix(c,vec3(.68,.58,.93),ss(.42,.6,k));c=mix(c,vec3(.98,.82,.80),ss(.62,.8,k));c=mix(c,vec3(1.,.95,.75),ss(.8,.95,k)+cov(.13-r));if(d>.14)c=stars(p*2.1,c,.35);c=mix(c,vec3(.93,.42,.55),cov(.045-vo(p*9.).x)*step(.6,s)*step(r,1.1));return c;}
vec3 gal1(vec2 f,vec3 c,vec2 r,float z){f=rot(r.x*6.283+uT*.03)*f;f.y*=1.3+r.y*1.6;float R=length(f)/z,a=atan(f.y,f.x);if(R>1.2)return c;float s=.5+.5*sin(2.*a+5.*log(R+.1));vec3 k=r.y<.35?vec3(.98,.80,.56):r.y<.7?vec3(.60,.62,.96):vec3(.94,.56,.72);float e=(1.-R)*(.55+.7*s);c=mix(c,k*.55,cov(e-.10));c=mix(c,k,cov(e-.34));return mix(c,vec3(1.,.96,.84),cov(.2-R));}
vec3 cluster(vec2 p){vec3 c=mix(vec3(.06,.05,.15),vec3(.17,.10,.28),ps(fb(p*1.3),5.));for(int L=0;L<3;L++){float s=6.5-float(L)*2.2;vec2 q=rot(float(L))*p*s+float(L)*5.;vec2 g=floor(q);vec2 r=h2(g+float(L)*3.);if(r.x>.62)continue;c=gal1(q-g-.3-r.yx*.4,c,h2(r*9.),.28);}return c;}
vec3 web(vec2 p){vec2 w=p*1.5+.35*vec2(fb(p*2.),fb(p*2.+5.));vec4 v=vo(w);float e=v.y-v.x;vec4 v2=vo(w*2.6+3.);float e2=v2.y-v2.x;float f=max(1.-e*3.2,(1.-e2*4.)*.55*ss(.7,.0,e));f+=.35*(fb(p*9.)-.5);f=ps(clamp(f,0.,1.),7.);vec3 c=vec3(.06,.04,.15);c=mix(c,vec3(.24,.12,.42),ss(.05,.3,f));c=mix(c,vec3(.58,.21,.60),ss(.35,.6,f));c=mix(c,vec3(.96,.55,.56),ss(.62,.85,f));c=mix(c,vec3(1.,.90,.63),ss(.85,1.,f));float pu=fract(e*2.-uT*.15+h1(v.zw));return c+vec3(.10,.06,.03)*step(.94,pu)*step(.3,f);}
vec3 bubble(vec2 p){vec2 q=p*1.55+vec2(uT*.01,0.);vec4 v=vo(q);vec3 c=mix(vec3(.13,.07,.24),vec3(.25,.12,.36),ps(fb(p*2.),5.));vec2 r=h2(v.zw+3.);float R=min(.46,v.y*.5+.02)*(.72+.3*r.x);vec2 g=v.zw+h2(v.zw);vec2 f=q-g;float d=length(f),a=atan(f.y,f.x);if(d<R+.04){vec3 k=.5+.5*cos(6.283*(r.y+vec3(0.,.33,.67))+a+uT*.1);vec3 in_=mix(vec3(.10,.07,.22),k*.55,.45);vec4 w=vo(f*9.+r*9.);in_=mix(in_,mix(k,vec3(1.,.9,.7),.5),(1.-ss(.03,.12,w.y-w.x))*.75);in_=mix(in_,mix(k,vec3(1.),.35),ss(R*.72,R*.98,d)*.8);c=mix(c,INK,cov(R+.018-d));c=mix(c,in_,cov(R-d));c=mix(c,vec3(1.),cov(.022-abs(d-R*.78))*step(1.6,a)*step(a,2.6));}return c;}
vec3 folds(vec2 p){vec2 w=p+.42*vec2(fb(p*1.7+uT*.02),fb(p*1.7+5.-uT*.015));float s=sin(fb(w*1.9)*21.+uT*.12);float k=ps(s*.5+.5,5.);vec3 c=mix(vec3(.50,.17,.33),vec3(.95,.66,.66),k);c=mix(c,INK,1.-ss(.03,.13,abs(s+.93)));vec4 v=vo(p*6.);c=mix(c,vec3(1.,.94,.72),cov(.10-v.x)*step(.72,h1(v.zw))*(.5+.5*sin(uT*3.+v.z*4.)));return c;}
vec3 eggs(vec2 p){vec2 q=p*2.;vec4 v=vo(q);vec2 r=h2(v.zw+1.);vec2 g=v.zw+h2(v.zw);vec2 f=q-g;float d=length(f),R=min(.5,v.y*.5+.01);vec3 c=vec3(.28,.12,.18);float b=.5+.5*sin(uT*.8+r.x*30.);vec3 k=mix(vec3(.93,.60,.27),vec3(.98,.82,.50),ps(1.-d/R+.3*(f.y-f.x),4.));k=mix(k,vec3(.55,.20,.25),cov(.15+.02*b-length(rot(r.y*6.+uT*.2)*f*vec2(1.,1.9)))*.85);c=mix(c,INK,cov(R+.03-d));c=mix(c,k,cov(R-d));c=mix(c,vec3(1.,.97,.86),cov(.05-length(f-vec2(-.13,.15)*R*2.)));return c;}
vec3 mandala(vec2 p){float r=length(p),a=atan(p.y,p.x)+.05*uT;float n=12.;float f=abs(fract(a/6.283*n)-.5)*2.;float w=sin(r*17.-uT*.7+f*4.);float w2=sin(r*29.+f*9.+uT*.5);vec3 c=mix(vec3(.05,.13,.20),vec3(.10,.30,.36),ps(.5+.5*w,4.));c=mix(c,vec3(.72,.27,.38),cov(w*w2-.42));c=mix(c,vec3(.97,.78,.38),ink(w+.6*w2,.10));c=mix(c,vec3(.98,.92,.72),cov(.06-abs(length(vec2(f*.5*r,fract(r*2.7-uT*.05)-.5)*vec2(1.6,1.))-.16)));return c;}
vec3 flesh(vec2 p){vec2 w=p+.35*vec2(fb(p*1.5+uT*.03),fb(p*1.5+3.));float s=ps(fb(w*1.7),7.);vec3 c=mix(vec3(.42,.13,.24),vec3(.80,.42,.40),s);vec4 v=vo(w*2.6);c=mix(c,vec3(.33,.09,.21),1.-ss(.02,.09,v.y-v.x));c=mix(c,vec3(.95,.66,.52),cov(.13+.02*sin(uT*1.3+v.z*3.)-v.x)*.8);return c*(1.1-.25*length(p));}
vec3 aurora(vec2 p){vec3 c=stars(p,mix(vec3(.05,.08,.20),vec3(.08,.20,.31),ps(.5-p.y*.4,5.)),.35);for(int i=0;i<4;i++){float fi=float(i);float x=p.x*1.2+.5*sin(p.y*1.3+uT*.11+fi*1.9)+.25*fb(vec2(p.x*2.+fi*5.,uT*.05))-1.6+fi*.95;float b=exp(-x*x*9.)*(.55+.45*sin(p.y*3.+uT*.3+fi));b*=.75+.25*sin(x*60.+fb(p*3.)*8.);c=mix(c,i%2==0?vec3(.32,.86,.70):vec3(.45,.62,.95),ps(clamp(b,0.,1.),5.)*.62);}return c;}
vec3 plasma(vec2 p){vec2 w=p*1.6;vec4 v=vo(w+.2*vec2(sin(uT*.2+p.y*2.),cos(uT*.17+p.x*2.)));float n=ps(fb(p*2.+uT*.03),6.);vec3 c=mix(vec3(.22,.10,.38),vec3(.52,.26,.68),n);c=mix(c,INK,cov(.24-v.x));c=mix(c,mix(vec3(.63,.33,.80),vec3(.93,.58,.80),h1(v.zw)),cov(.215-v.x));c=mix(c,vec3(1.,.9,1.),cov(.035-length(vec2(v.x-.12,0.)))*.0);return c;}
vec3 creep(vec3 c,vec2 p,float R,bool ball){if(R<.02)return c;float r=length(p);if(ball&&r>.8)return c;float n=fb(p*2.2+3.),e=R*(.62+.75*n)-r+min(R,.6)*.10*sin(atan(p.y,p.x)*9.+n*9.+uT*.25);float over=ss(2.2,4.5,R);if(e<-.05)return c;
  float lum=dot(c,vec3(.35,.5,.15));vec4 v=vo(p*3.6+.12*sin(uT*.6+p.yx*4.));float vein=1.-ss(.04,.14,v.y-v.x);vec3 b=mix(vec3(.27,.09,.35),vec3(.50,.14,.42),ps(vn(p*4.5),4.));b*=.62+.75*lum;b=mix(b,vec3(.90,.36,.52),vein*(.62+.38*sin(uT*1.6+v.z*2.+v.w)));b=mix(b,vec3(1.,.80,.50),cov(.055+.016*sin(uT*2.+v.z)-v.x)*step(.62,h1(v.zw)));
  float k=mix(.93,max(vein*.72,.30),over);c=mix(c,INK,cov(e+.022));return mix(c,b,cov(e)*k+(1.-k)*0.);}
`;
const WORLDS = ['leafy(p,0.)', 'lawn(p)', 'canopy(p)', 'town(p)', 'mount(p)', 'land(p,1.)', 'planet(p)', 'solar(p)', 'nebula(p)', 'galaxy(p)', 'cluster(p)', 'web(p)', 'bubble(p)', 'folds(p)', 'eggs(p)', 'mandala(p)', 'leafy(p,3.)'], ORGAN_WORLDS = ['', 'flesh(p)', 'aurora(p)', 'plasma(p)'];
// the last worlds are earlier ones under a different sun
const ALIEN = { 16: [16, 2.4], 17: [2, 2.0], 18: [4, -1.9], 19: [6, 2.6], 20: [9, 1.9], 21: [11, 2.4], 22: [11, 2.4] };
// what fills the screen for the moment before a world is ready
const BASE = [[0.40, 0.26, 0.17], [0.32, 0.43, 0.23], [0.25, 0.36, 0.22], [0.52, 0.48, 0.28], [0.44, 0.49, 0.41], [0.38, 0.53, 0.50], [0.13, 0.09, 0.24], [0.15, 0.09, 0.25], [0.19, 0.13, 0.30], [0.18, 0.13, 0.32], [0.12, 0.08, 0.22], [0.20, 0.10, 0.29], [0.19, 0.10, 0.29], [0.72, 0.42, 0.50], [0.55, 0.32, 0.22], [0.14, 0.20, 0.27], [0.24, 0.18, 0.30]], ORGAN_BASE = [0, [0.55, 0.25, 0.30], [0.12, 0.24, 0.34], [0.38, 0.18, 0.52]];
// uTop is 1 for the nearer of the two worlds being crossed between: it is drawn second and dissolves at its edge
const worldFS = (call, organ) => WORLD_SRC + (organ ? `void main(){vec2 p=vP*uAsp-uPan;vec3 c=${call};o=vec4(max(c,0.),1.)*uFade;}` : `void main(){vec2 q=vP*uAsp-uPan,p=q*exp2(3.*(uF-1.+uTop));float A=1.;
  if(uF>=.001){vec2 a=q*exp2(3.*uF);float ra=length(a)*(1.+.5*(fb(a*1.2)-.48));A=(1.-ss(2.05,2.5,ra))*(1.-ss(.55,.97,uF));}
  vec3 c=${call};if(uHue!=0.)c=max(hue(c,uHue),0.);c=max(creep(c,p,uR,${call === 'planet(p)'}),0.);
  if(uTop<.5){o=vec4(c,1.)*uFade;return;}
  float e=A>.02&&A<.98?uEdge*.35*(1.-abs(A*2.-1.)):0.;o=vec4(c*A*(1.-e)+INK*e,1.-(1.-A)*(1.-e))*uFade;}`);
const VS_BUG = `#version 300 es
precision highp float; in vec2 aQ; out vec2 vU; out float vS; out vec2 vQ;
uniform vec2 uRes,uCen,uCur,uAt; uniform float uT,uSize,uSpace,uPush,uThin,uSeed,uSpin,uCour,uDir,uSuck,uCurR,uRot,uLife,uCols,uRows,uCell,uMode,uKick,uFrames,uRad; uniform int uSkip;
${GL_LIB}
vec2 slot(float i,float t,float a1,float a2,float a3){
  float a=i*2.399963+uSeed,r=uSpace*uSize*sqrt(i+.15);r*=.92+.16*a1;
  if(uMode>1.5){ // carried around like trophies
    a=i*2.399963+uSeed+t*.05;r=uPush*(1.12+.95*sqrt((i+.5)/max(uCols,1.)))+sin(t*.9+i)*uSize*.12;return vec2(cos(a),sin(a)*.86)*r;}
  if(a3<uCour){float ph=fract(t*(.05+.05*a1)+a2);ph=uDir>0.?ph:1.-ph;float R=uRes.y*uRad;r=mix(uPush*.55,R,ph);float arm=floor(a2*7.)/7.*6.2832;a=arm+(a1-.5)*.5+sin(ph*5.+arm*3.)*.35+uSeed;return vec2(cos(a),sin(a))*r;}
  float band=mod(floor(r/(uSize*5.)),2.)*2.-1.;a+=band*t*uSpin/(.35+r/uRes.y);
  vec2 w=uSize*.55*vec2(sin(t*(.35+a1*.6)+a2*6.283),cos(t*(.3+a2*.6)+a1*6.283));
  float rr=sqrt(r*r+uPush*uPush);rr*=1.-.80*uSuck*(.5+.5*a1);a+=uSuck*uSuck*4.*(1.-min(1.,r/uRes.y))+uSuck*a1;rr*=1.+uKick*(.4+a2);
  return vec2(cos(a),sin(a))*rr+w;}
void main(){float i=float(gl_InstanceID+uSkip);float a1=h1(vec2(i*.731,uSeed+1.3)),a2=h1(vec2(i*.377+4.,uSeed*1.7)),a3=h1(vec2(i*.519+9.,uSeed*.7+3.));
  vec2 p,d;float sz=uSize*(.82+.36*a1);
  if(uMode<.5){p=uAt;d=vec2(cos(uRot),sin(uRot));sz=uSize;}
  else{p=slot(i,uT,a1,a2,a3);d=slot(i,uT+.06,a1,a2,a3)-p;p+=uAt;
    vec2 c=p-uCur;float l=length(c)+.001;p+=c/l*uCurR*.55*exp(-l*l/(uCurR*uCurR));
    if(uThin>0.&&a3>=uCour){float m=vn(p/(uSize*8.)+uSeed)*.65+vn(p/(uSize*2.7)+9.)*.35;sz*=smoothstep(uThin,uThin+.07,m);}
    if(uMode>1.5||uLife<.5)d=vec2(1.,0.);
    }
  d=normalize(d+vec2(1e-5,0.));vec2 q=aQ*sz*1.12;vec2 w=vec2(d.x*q.x-d.y*q.y,d.y*q.x+d.x*q.y);
  vec2 s=uCen+p+w;gl_Position=vec4(s/uRes*2.,0.,1.);
  vQ=aQ;vec2 uv=vec2(aQ.x+.5,.5-aQ.y);float fr=floor(mod(uT*uLife*8.+a2*uFrames,uFrames));
  if(uCell<0.)vU=uv;else{float cell=uCell+fr;vec2 g=vec2(mod(cell,32.),floor(cell/32.));vU=(g+mix(vec2(.02),vec2(.98),uv))/vec2(32.,uRows);}vS=a1;}`;
const FS_BUG = `#version 300 es
precision highp float; in vec2 vU,vQ; in float vS; out vec4 o; uniform sampler2D uTex; uniform float uA,uDark,uCos,uGhost,uGlow,uT,uBite; uniform vec2 uRes; uniform vec3 uTint;
${GL_LIB}
void main(){vec4 c=texture(uTex,vU);if(c.a<.01)discard;vec3 k=c.rgb/c.a;if(uBite>0.){vec2 b=vQ*5.+vS*9.;vec2 g=floor(b);float m=9.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 n=g+vec2(i,j);vec2 r=h2(n+3.);float on=step(r.x*.55+length((n+.5)/5.)*.0+(.62-length(vQ))*.75,uBite);m=min(m,length(n+r-b)-.62*on+(1.-on)*9.);}if(m<0.)discard;k=mix(vec3(.72,.12,.22),k,smoothstep(.0,.16,m));}k*=1.-uDark*(.5+.5*vS);
  if(uCos>0.){float l=dot(k,vec3(.3,.55,.15));vec2 q=gl_FragCoord.xy/uRes.y*3.;float n=fb(q*1.3+uT*.03);vec3 s=mix(vec3(.10,.07,.26),vec3(.62,.24,.62),smoothstep(.35,.75,n));s=mix(s,vec3(.25,.62,.78),smoothstep(.45,.8,fb(q*1.7+5.)));vec2 g=floor(q*22.);float st=step(.965,h1(g))*smoothstep(.35,.1,length(fract(q*22.)-.5));s=s*(.45+l*1.15)+st*vec3(1.,.95,.8);float ln=1.-smoothstep(.10,.24,l);s=mix(s,vec3(1.,.87,.62),ln*.92);k=mix(k,s,uCos);}
  if(uGhost>0.){float l=dot(k,vec3(.33));k=mix(k,vec3(.17,.08,.21)+l*.16,uGhost);}
  k=mix(k,uTint,uGlow*(.35+.65*dot(k,vec3(.33))));o=vec4(k,1.)*c.a*uA;}`;
const FS_POST = `#version 300 es
precision highp float; in vec2 vP; out vec4 o; uniform sampler2D uTex; uniform vec2 uRes,uCen; uniform vec4 uWv[3]; uniform float uKal,uWarp,uChg,uFlash,uT,uFren; uniform vec3 uFlashC;
void main(){vec2 px=(vP*.5+.5)*uRes;vec2 d=px-uCen;float sh=0.;
  for(int i=0;i<3;i++){if(uWv[i].z<=0.)continue;float l=length(d),x=(l-uWv[i].x)/uWv[i].y;float g=exp(-x*x);px-=d/(l+.001)*g*uWv[i].z;sh+=g*uWv[i].z*.0045;}
  if(uKal>0.){vec2 q=px-uCen;float a=atan(q.y,q.x)+uT*.6*uKal,r=length(q);float n=6.2832/8.;a=abs(mod(a,n)-n*.5);vec2 f=uCen+vec2(cos(a),sin(a))*r*(1.-.25*uKal);px=mix(px,f,smoothstep(0.,.35,uKal));}
  vec2 uv=clamp(px/uRes,.001,.999);vec3 c=texture(uTex,uv).rgb;
  if(uWarp>0.){vec3 s=c;for(int i=1;i<9;i++){float k=1.-float(i)*.030*uWarp;s+=texture(uTex,(uCen+(px-uCen)*k)/uRes).rgb;}c=mix(c,s/9.*1.12,min(1.,uWarp*1.4));}
  float r=length(d)/uRes.y;c*=1.-(.30+.42*uChg)*smoothstep(.45,1.15,r);c=mix(c,vec3(.17,.08,.21),uChg*.30*smoothstep(.22,.6,r));c+=sh*vec3(1.,.85,.6);float pu=.5+.5*sin(uT*9.);c=mix(c,vec3(.86,.12,.20),uFren*(.34+.20*pu)*smoothstep(.42,1.05,r));c*=1.+uFren*.06*pu;c=mix(c,uFlashC,uFlash);o=vec4(c,1.);}`;
