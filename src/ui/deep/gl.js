import { COUNT } from './body.js';

/** Colours are given as #rrggbb and used as light. */
export const light = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255) ** 2.2); };

const SKIN = `in vec3 p,n;in vec4 bi,bw;uniform vec4 B[${COUNT * 3}];uniform mat4 V;
vec4 row(int r){return B[int(bi.x)*3+r]*bw.x+B[int(bi.y)*3+r]*bw.y+B[int(bi.z)*3+r]*bw.z+B[int(bi.w)*3+r]*bw.w;}`;
const LIGHT = `uniform sampler2DShadow S;uniform mat4 L;uniform vec3 sun,eye,SUN,SKY,EARTH;
float lit(vec3 w,float nl){vec4 q=L*vec4(w,1.);vec3 s=q.xyz*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;float a=0.,b=.002+.004*(1.-nl);
for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)a+=texture(S,vec3(s.xy+vec2(i,j)*.0013,s.z-b));return a/9.;}
vec3 tone(vec3 c){c*=.5;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}`;
const NOISE = `float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
/** Broken rock: how far from a crack, and a number for each slab. */
const SLABS = `vec3 slabs(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=.15+.7*vec2(h2(i+g),h2(i+g+17.));float d=length(g+o-f);if(d<a){b=a;a=d;id=h2(i+g+5.);}else if(d<b)b=d;}return vec3(b-a,a,id);}`;

const TONE = `vec3 tone(vec3 c){c*=.5;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}`;
/** What is between the eye and things: haze that grows with the distance (place: where the eye is; sight: how far one sees; haze: its colour), and the light of the wheel's lamp (beam: its place, and 1 if it is on; aim: where it points). */
const AIR = `uniform vec3 haze,aim,place;uniform vec4 beam;uniform float sight;
vec3 air(vec3 c,vec3 W){float d=max(0.,length(W-place)-18.);return mix(c,haze,.98*(1.-exp(-d/sight)));}
vec3 lamp(vec3 W,vec3 n){if(beam.w<.5)return vec3(0.);vec3 v=W-beam.xyz;float d=length(v),c=dot(v/max(d,.01),aim),f=smoothstep(.72,.97,c)*smoothstep(0.,.5,d)/(1.+.035*d*d);return vec3(3.4,3.0,2.2)*f*(.45+.55*max(dot(n,-v/max(d,.01)),0.));}`;

export const SHADERS = {
  // Rider and wheel: skin, cloth and paint. pat 1: stripes, 2: a band on the chest, 3: lines along arms and legs
  body: [`${SKIN}in vec3 col;in vec2 mat;out vec3 W,N,C,R;out vec2 M;void main(){vec4 q=vec4(p,1.),a=row(0),b=row(1),c=row(2);W=vec3(dot(a,q),dot(b,q),dot(c,q));N=vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n));C=col;M=mat;R=p;gl_Position=V*vec4(W,1.);}`,
    `${LIGHT}in vec3 W,N,C,R;in vec2 M;uniform vec3 C2;uniform float pat;out vec4 o;float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.2,37.7)))*43758.5);}
void main(){vec3 n=normalize(N),v=eye,a=C;
if(pat>2.5)a=mix(C,C2,smoothstep(.013,.0105,abs(R.x+.006))*step(R.y>.12?.21:.115,abs(R.z)));
else if(pat>1.5)a=mix(C,C2,smoothstep(.006,.003,abs(R.y-.30)-.012));
else if(pat>.5)a=mix(C,C2,smoothstep(.31,.33,abs(fract(R.y*11.)-.5)));
float ao=M.x,ro=M.y,nl=dot(n,sun),w=ro>.5&&ro<.58?.22:.06,d=clamp((nl+w)/(1.+w),0.,1.),s=lit(W+n*.004,clamp(nl,0.,1.));
vec3 amb=mix(EARTH,SKY,n.y*.5+.5)*.95*ao,hv=normalize(sun+v);float g=exp2(10.-ro*9.),sp=pow(max(dot(n,hv),0.),g)*(g+8.)/25.*mix(.10,.02,ro),f=pow(1.-max(dot(n,v),0.),4.);
vec3 c=a*(amb+SUN*d*s*mix(.75,1.,ao))+SUN*sp*s*max(nl,0.)+SKY*f*(.10+.35*(1.-ro))*ao;if(w>.2)c+=a*vec3(.32,.09,.05)*clamp(.3-abs(nl),0.,1.)*s*.45;
c*=.985+.03*h(floor(R*700.))*step(.8,ro);o=vec4(tone(c),1.);}`],
  shadow: [`${SKIN}void main(){vec4 q=vec4(p,1.);gl_Position=V*vec4(dot(row(0),q),dot(row(1),q),dot(row(2),q),1.);}`, 'void main(){}'],
  // The ground. mat: 1 on the road and 0 beside it; 0 the top, 1 the cut in front, -1 the top of a cover; the pattern (LOOKS in places.js) or the cover (1 snow, 2 water, 3 grass).
  // On the cut the normal carries: height of the ground, height of the cover, which cover. seen: how far the ground under covers is known
  land: [`in vec3 p,n;in vec3 col;in vec4 mat;uniform mat4 V;out vec3 W,N,C;out vec4 M;void main(){W=p;N=n;C=col;M=mat;gl_Position=V*vec4(p,1.);}`,
    `${LIGHT}${NOISE}${SLABS}${AIR}in vec3 W,N,C;in vec4 M;uniform float seen,snowy,wet,time;uniform int side,base;uniform vec3 baseC;uniform vec3 none,low,top;out vec4 o;
vec3 grass(vec2 p,float f){vec3 g=mix(vec3(.095,.140,.050),vec3(.195,.222,.092),mix(ns(p*vec2(.8,.9)),.35+.5*ns(p*.11),f))*mix(.80+.30*ns(p*19.)+.10*ns(p*vec2(47.,31.)),1.,f);g=mix(g,vec3(.21,.20,.085),.7*f*smoothstep(.50,.62,ns(p*.021+3.)));g=mix(g,vec3(.060,.100,.045),.75*f*smoothstep(.52,.60,ns(p*.027+vec2(8.,1.))));return mix(g,vec3(.30,.27,.15),.45*smoothstep(.62,.85,ns(vec2(p.x*.45+7.,p.y*.6)))*(1.-f));}
vec3 look(int k,vec3 c,vec2 p,out float gl){gl=0.;float f=ns(p*23.),m=ns(p*vec2(2.6,3.1));
if(k==1){vec2 q=p*vec2(1.25,1.7)+.22*vec2(ns(p*3.),ns(p*3.+vec2(9.,0.)));vec3 s=slabs(q);return c*(.74+.22*s.z+.20*m+.20*f*ns(p*vec2(5.,6.)))*mix(.52,1.,smoothstep(.0,.055,s.x));}
if(k==2){vec3 s=slabs(p*vec2(13.,15.));return c*(.62+.62*s.z)*mix(.55,1.,smoothstep(0.,.16,s.x))*(.9+.2*m);}
if(k==3||k==8){vec3 s=slabs(p*vec2(5.,6.));float st=step(.86,s.z)*smoothstep(.30,.24,s.y);return mix(c*(.68+.34*m+.26*f),vec3(.20,.18,.155)*(.7+.4*f),st*.8)*(.62+.62*ns(p*vec2(7.,9.)));}
if(k==4)return grass(p,0.);
if(k==5)return c*(.62+.10*sin(p.x*21.+5.*ns(p*vec2(1.4,2.2)))+.30*ns(p*vec2(6.,8.))+.16*m+.16*f);
if(k==6){gl=.55+.3*m;return c*(.55+.5*m+.2*f);}
if(k==7){vec3 s=slabs(p*vec2(.9,1.3)+.3*ns(p*2.));gl=.85;return mix(vec3(.80,.90,.95),c*(.78+.25*m),smoothstep(0.,.018,s.x))*(.95+.08*f);}
if(k==9){float r=floor(p.x/.2);vec2 q=vec2(p.x/.2,p.y/.16+.5*mod(r,2.)),w=abs(fract(q)-.5);return c*(.75+.45*h2(floor(q)))*mix(.42,1.,smoothstep(.5,.40,max(w.x,w.y)))*(.9+.15*f);}
if(k==10)return c*(.6+.5*ns(vec2(p.x*46.,p.y*2.5))+.2*ns(vec2(p.x*9.,p.y*.8)));
if(k==11)return c*(.84+.14*m+.12*f);
if(k==12)return c*(.45+.5*slabs(p*17.).z+.2*f);
if(k==13)return c*(.6+.45*m+.3*f);
return c*(.80+.12*m+.22*f)*mix(.72,1.,smoothstep(.0,.03,abs(ns(p*vec2(.7,.9))-.52)+.012));}
void main(){vec3 n=normalize(N),a,see=normalize(place-W);float x=W.x,z=W.z,gl=0.,away=smoothstep(12.,60.,-z);vec2 p=vec2(x,z);
if(M.y>.5){float y=W.y,G=N.x,T=N.y,d=G-y,k=N.z,e=.03*(ns(vec2(x*6.,3.))-.5)+.012*(ns(vec2(x*31.,5.))-.5),g=ns(vec2(x*30.,y*30.)),q=ns(vec2(x*7.,y*11.));
float kn=k<.5||T<G+.002?1.:1.-smoothstep(-.10,.10,x-seen+.06*(ns(vec2(x*9.,y*14.))-.5));
vec3 earth=mix(vec3(.17,.105,.062)*(.8+.3*q+.2*g),vec3(.26,.235,.20),.8*smoothstep(.62,.7,ns(vec2(x*13.,y*17.)))),skin=C*(.62+.22*g+.16*q)*mix(.7,1.,smoothstep(0.,.02,abs(fract(x*1.1+.3*ns(vec2(x,1.)))-.5)));
vec3 day=mix(EARTH,SKY,.55)*1.15+SUN*.3,c=tone(mix(skin,earth,smoothstep(-.006,.006,d-.1+e))*(day+lamp(W,vec3(0.,.4,.9))*.5))*(1.+.35*smoothstep(.012,.0,d)),nil=none*(1.-.10*smoothstep(0.,2.5,d));
if(snowy>.5)c=mix(c,vec3(.86,.89,.92)*dot(day,vec3(.33)),.6*smoothstep(.016,.004,d+e*.3));float blade=ns(vec2(x*70.,y*3.));if(k>2.5&&y>T-.05+.11*blade)discard;
vec3 cov=k>2.5?vec3(.17,.25,.075)*(.55+.9*blade)*mix(.45,1.,smoothstep(.3,.0,T-y)):k>1.5?mix(vec3(.16,.30,.37),vec3(.07,.15,.20),smoothstep(0.,.1,T-y)):vec3(.80,.86,.93)*mix(1.,.72,smoothstep(0.,.14,T-y));cov=tone(cov*day);
vec3 A=d<0.?cov:mix(c,nil*(1.-.16*exp(-max(0.,d-.2)*7.)),smoothstep(.19,.23,d+e*1.6)),B=mix(cov,nil*(1.-.16*exp(-max(0.,T-y-.05)*7.)),smoothstep(.03,.12,T-y+e));
o=vec4(mix(B,A,kn),1.);return;}
if(M.y<-.5){if(M.z>1.5){n=normalize(n+vec3(.05*(ns(vec2(x*7.+time*.7,z*9.))-.5),0.,.05*(ns(vec2(x*8.,z*7.-time*.6))-.5)));a=vec3(.055,.095,.115);gl=1.1;}
else{a=vec3(.80,.85,.92)*(.94+.08*ns(p*vec2(3.,5.))+.04*ns(p*40.));float rut=(1.-smoothstep(.05,.085,abs(z+.01*ns(vec2(x*9.,2.)))))*step(x,seen);a*=1.-.38*rut;}}
else{float e=smoothstep(.35,.65,M.x+.55*(ns(p*4.)-.5)*(1.-abs(M.x*2.-1.)));vec3 r=look(int(M.z+.5),C,p,gl),s;float g0;
{int k=int(M.z+.5);if(M.x>.5&&(k==2||k==3||k==5||k==6||k==8)){vec2 q=p*vec2(9.,11.);float h=ns(q)+.5*ns(q*2.2),b=smoothstep(.05,.25,abs(z))*(k==2?.5:.9);n=normalize(n+b*vec3(h-ns(q+vec2(.3,0.))-.5*ns((q+vec2(.3,0.))*2.2),0.,h-ns(q+vec2(0.,.3))-.5*ns((q+vec2(0.,.3))*2.2)));}}
if(M.w<.5){float k=smoothstep(-.05,.05,M.w-.30*ns(p*vec2(4.,3.3))-.10*ns(p*17.));r=mix(look(base,baseC,p,g0),r,k);gl*=k;}
if(snowy>.5&&M.x>.2){float q=.55*ns(p*vec2(1.1,1.7))+.30*ns(p*4.3)+.15*ns(p*15.)+.17*smoothstep(.3,1.1,abs(z))-.13*(1.-smoothstep(0.,.35,abs(z)));int k=int(M.z+.5);float w=.10+.80*smoothstep(.50,.60,q);if(k==7||(k>9&&k<14))w*=.55;r=mix(r,vec3(.74,.79,.87),w);gl*=1.-w;}
if(side==14){s=look(0,vec3(.174,.184,.195),p,g0);if(z<-1.5){vec2 q=p/.8,f=abs(fract(q)-.5);s=vec3(.40,.38,.345)*(.88+.16*h2(floor(q)))*mix(1.,.7,smoothstep(.485,.495,max(f.x,f.y)));}if(z<-4.6)s=z>-4.72?vec3(.48,.47,.44):mix(grass(p,min(away,.6)),vec3(.20,.21,.19),smoothstep(-90.,-110.,z));if(z<-1.5&&z>-1.72)s=vec3(.48,.47,.44)*mix(.75,1.,smoothstep(.01,.02,abs(fract(x)-.5)));}
else if(side==4)s=grass(p,away);else{vec3 b=side==5?vec3(.55,.40,.17):vec3(.30,.235,.165);s=mix(look(side,b,p,g0),b*(.75+.4*ns(p*.13)),away);}
if(snowy>.5){float w=side==14?smoothstep(-1.5,-1.56,z):1.;s=mix(s,vec3(.80,.85,.92)*(.92+.12*mix(ns(p*vec2(1.4,2.)),ns(p*.09),away)),w);}
gl*=e;a=mix(s,r,e);if(side!=14&&snowy<.5)a=mix(a,vec3(.20,.16,.10),.45*(1.-abs(e*2.-1.)));
if(M.x>.5&&(M.z>4.5&&M.z<6.5))a*=1.-.35*(1.-smoothstep(.04,.07,abs(z+.01*ns(vec2(x*9.,2.)))))*step(x,seen)*step(seen-60.,x);
if(wet>.5){a*=.62;gl=max(gl,(side==14||M.x>.5?.42:.12)*(.5+.9*smoothstep(.35,.7,ns(p*vec2(.9,1.6)))));}}
float d=max(dot(n,sun),0.),s=lit(W,1.),f=pow(1.-max(dot(n,see),0.),4.)*(1.-away);vec3 L=mix(EARTH,SKY,n.y*.5+.5)+SUN*d*s+lamp(W,n);
vec3 hv=normalize(sun+see);vec3 c=tone(a*L+gl*(SUN*s*pow(max(dot(n,hv),0.),40.)*.25+lamp(W,n)*.12));c=mix(c,mix(low,top,.25)*(.9+.2*ns(p*vec2(2.,.6))),min(.8,gl*f*.75));
o=vec4(air(c,W),1.);}`],
  // Trees, houses, stones and signs. mat.x -1: painted with its colour, -2: shines by itself, -3: leaves, otherwise the place on the sheet of signs
  prop: [`in vec3 p,n;in vec3 col;in vec2 mat;uniform mat4 V;out vec3 W,N,C;out vec2 U;void main(){W=p;N=n;C=col;U=mat;gl_Position=V*vec4(p,1.);}`,
    `uniform sampler2D T;uniform vec3 sun,SUN,SKY,EARTH;uniform float snowy;in vec3 W,N,C;in vec2 U;out vec4 o;${TONE}${AIR}${NOISE}
void main(){if(U.x<-1.5&&U.x>-2.5){o=vec4(mix(C,air(C,W),.5),1.);return;}vec3 n=normalize(N),a=C;float wrap=.15;
if(U.x<-2.5){vec3 see=place-W;float d=length(see),f=1.-smoothstep(45.,140.,d);vec2 q=vec2(W.x+W.z*.8,W.y+W.z*.35);float s=.6*ns(q*5.5+ns(q*2.)*2.)+.4*ns(q*13.+3.);if(f>.05&&abs(dot(n,see/d))<.46*s*f)discard;a*=mix(1.,.55+.9*s,f);n=normalize(n+f*.55*(vec3(ns(q*9.+5.),ns(q*9.+11.),ns(q*9.+17.))-.5));wrap=.32;}
if(U.x>=0.){vec4 t=texture(T,U);if(t.a<.5)discard;a=pow(t.rgb,vec3(2.2));}
else if(snowy>.5)a=mix(a,vec3(.80,.85,.92),.88*smoothstep(.50,.66,n.y+.05*sin(W.x*5.+W.z*4.+W.y*3.)));
float d=max(dot(n,sun)*(1.-wrap)+wrap,0.);o=vec4(air(tone(a*(mix(EARTH,SKY,n.y*.5+.5)+SUN*d+lamp(W,n))),W),1.);}`],
  // Soft dark or light spots: shadows of trees, dust, spokes that blur
  soft: [`in vec3 p;in vec4 col;in vec2 mat;uniform mat4 V;uniform vec3 place;uniform float sight;out vec4 C;out vec2 U;void main(){C=col;C.a*=exp(-max(0.,length(p-place)-18.)/sight);U=mat;gl_Position=V*vec4(p,1.);}`,
    'in vec4 C;in vec2 U;out vec4 o;void main(){float r=length(U);o=vec4(C.rgb,C.a*(1.-smoothstep(.35,1.,r)));}'],
  // The painted distance at the horizon: sky, sun or moon, clouds and rows of hills, mountains, woods or houses.
  // win: what the screen covers, m at 16 m: half width, half height, and how far its middle is from the horizon and from where the camera looks; kind: 0 hills, 1 mountains, 2 forest, 3 city; disc: place and size of sun or moon
  sky: ['in vec3 p;uniform vec3 tx,ty;out vec2 u;void main(){u=vec2(dot(tx,vec3(p.xy,1.)),dot(ty,vec3(p.xy,1.)));gl_Position=vec4(p.xy,.999,1.);}',
    `${NOISE}in vec2 u;uniform vec4 win;uniform vec3 top,low,far,disc,glow;uniform float clouds,fog,stars,share,snowy,time;uniform int kind;out vec4 o;
float fb(vec2 p){return ns(p)*.5+ns(p*2.1+3.)*.27+ns(p*4.3+7.)*.15+ns(p*8.7)*.08;}
float peak(float s){float i=floor(s),f=fract(s);return mix(.30+.70*h2(vec2(i,3.)),.30+.70*h2(vec2(i+1.,3.)),f)+.10*abs(fract(s*3.3)-.5)+.05*abs(fract(s*8.1)-.5);}
void main(){float x=u.x*win.x+win.z,e=u.y*win.y+win.w;vec3 c=mix(low,top,1.-exp(-max(e,0.)/2.4));
if(stars>.5){vec2 q=vec2(x,e)*7.,i=floor(q);float r=h2(i);if(r>.93)c+=vec3(.8,.85,.9)*smoothstep(.10,.03,length(fract(q)-.5-.3*(vec2(h2(i+3.),h2(i+7.))-.5)))*(.4+.6*h2(i+9.))*smoothstep(.2,1.4,e);}
if(disc.z>0.){float r=length(vec2(x,e)-disc.xy);c+=glow*.30*exp(-r*r*.5)*(1.-fog);c=mix(c,glow,smoothstep(disc.z+.02,disc.z,r));}
vec2 q=vec2(x*.52/(1.+.13*max(e,0.))+time*.004,log(max(e,0.)+.9)*2.1);float f=fb(q),up=fb(q+vec2(-.05,.16)),cv=smoothstep(.60-.22*clouds,.84-.16*clouds,f);
vec3 cl=mix(low*.80,min(low*1.12+.02,vec3(1.)),clamp((f-up)*3.2+.62,0.,1.));c=mix(c,cl,cv*smoothstep(.05,.9,e)*min(.95,.55+.35*clouds)*(1.-fog));
vec3 mist=mix(low,far,1.-fog);
for(int i=0;i<3;i++){float k=float(i),s=x*(.20+.09*k)+k*7.3,h,a;vec3 b=mix(low,far,(.50+.25*k)*(1.-fog));
if(kind==1&&i<2){h=(3.1-1.5*k)*(peak(s*(1.25+.5*k)+k*5.)-.22);a=smoothstep(0.,.02,h-e);float cap=smoothstep(.42,.54,e/(2.7-1.2*k)+.16*(ns(vec2(s*22.,e*9.))-.5));b=mix(b,mix(b,vec3(1.),.75*max(share,.25)),cap*(1.-fog));}
else if(kind==3){float w=s*(5.4-.6*k),j=floor(w),v=h2(vec2(j,k+3.)),g=fract(w);h=(.35+1.15*v*v)*(1.-.22*k)*step(g,.93)+.08*step(.6,h2(vec2(j,9.)))*step(abs(g-.4),.08);a=smoothstep(0.,.012,h-e);
vec2 m=vec2(g*(4.+2.*floor(v*3.)),(h-e)*7.),W=abs(fract(m)-.5);if(max(W.x-.02,W.y)<.26&&g<.93&&m.y>.6)b=mix(b,step(h2(floor(m)+j*7.)+.001,(1.-share)*.6)>.5?vec3(.95,.78,.45):b*.9,.6*(1.-fog));}
else{h=(kind==2?.75:.62)-.18*k+(.30-.05*k)*(sin(s*2.2+k)+.5*sin(s*5.1+k*2.)+.2*sin(s*13.+k));if(kind==2||k>.5)h+=(kind==2?.16:.05)*ns(vec2(s*(kind==2?60.:90.),k));a=smoothstep(.0,.02,h-e);}
if(snowy>.5)b=mix(b,low*1.02,.35);c=mix(c,b,a);}
c=mix(c,mist,smoothstep(.02,-.03,e));o=vec4(c,1.);}`],
};
export const PLACES = { p: 0, n: 1, bi: 2, bw: 3, col: 4, mat: 5 };

/** Compiles one of the programs. Returns null if the browser cannot. */
export function program(gl, [vertex, fragment]) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, `#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n${src}`); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null; }
    gl.attachShader(p, s);
  }
  for (const [name, i] of Object.entries(PLACES)) gl.bindAttribLocation(p, i, name);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(p)); return null; }
  const at = {};
  return { p, at: (name) => (name in at ? at[name] : (at[name] = gl.getUniformLocation(p, name))) };
}

/** Puts a mesh on the graphics card. data: { p: [numbers, 3], … } by the names in PLACES; index: triangles, or none for a plain list. */
export function upload(gl, data, index = null) {
  const v = gl.createVertexArray(), made = [];
  gl.bindVertexArray(v);
  for (const [name, [numbers, size]] of Object.entries(data)) {
    const b = gl.createBuffer(); made.push(b);
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, numbers instanceof Float32Array ? numbers : new Float32Array(numbers), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(PLACES[name]); gl.vertexAttribPointer(PLACES[name], size, gl.FLOAT, false, 0, 0);
  }
  if (index) { const b = gl.createBuffer(); made.push(b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(index), gl.STATIC_DRAW); }
  gl.bindVertexArray(null);
  const n = index ? index.length : data.p[0].length / 3;
  return {
    n,
    draw() { gl.bindVertexArray(v); if (index) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, 0); else gl.drawArrays(gl.TRIANGLES, 0, n); },
    free() { gl.deleteVertexArray(v); made.forEach((b) => gl.deleteBuffer(b)); },
  };
}
