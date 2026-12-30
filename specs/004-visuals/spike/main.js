import {grow,pieces,weights,mesh,stepOf,bone,BONES,WHEEL,CHASSIS,COUNT} from './body.js';
import {Simulator} from '/tmp/p/src/sim/simulator.js';import {configure,defaults} from '/tmp/p/src/sim/config.js';import {applyPreset} from '/tmp/p/src/sim/presets.js';
const $=q=>document.querySelector(q),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),Q=new URLSearchParams(location.search);
const hex=c=>{const n=parseInt(c.slice(1),16);return[n>>16,n>>8&255,n&255].map(v=>(v/255)**2.2)};
export const WHO={
 max:{ru:'Макс',en:'Max',height:1.95,mass:115,muscle:1.45,woman:0,wheel:'offroad',look:{skin:'#bd8765',top:'#23272d',top2:'#23272d',sleeve:0,hem:.1,ease:.008,loose:0,fold:.002,trousers:'#59604a',legs:.02,wrinkle:.0055,belt:'#26221d',shoe:'#2b2f34',sole:'#d9d4c8',glove:'#1d2125',helmet:'#17191c',hair:'#2b2019',beard:'full',jaw:1.9,pads:'#1b1e22'}},
 boris:{ru:'Борис',en:'Boris',height:1.76,mass:110,muscle:.25,woman:0,wheel:'cityPlus',look:{skin:'#dba585',top:'#2f7f86',top2:'#e9e2cf',pattern:1,sleeve:.8,hem:-.1,ease:.012,loose:1,fold:.004,trousers:'#a58e67',shorts:.86,legs:.02,wrinkle:.004,shoe:'#7a8087',sole:'#eeeae0',glove:'#2a2d31',helmet:'#d8452e',hair:'#6d6259',beard:'moustache',jaw:.6,pads:'#24282d'}},
 lena:{ru:'Лена',en:'Lena',height:1.6,mass:45,muscle:.35,woman:1,wheel:'cityPlus',look:{skin:'#d9a07c',top:'#e2574c',top2:'#f5efe6',pattern:2,sleeve:.62,hem:-.12,ease:.006,loose:.6,fold:.002,trousers:'#262b3a',legs:.003,wrinkle:.0014,shoe:'#f0ede6',sole:'#e2574c',glove:'#262b3a',helmet:'#f2efe8',hair:'#5a3420',jaw:.25,pads:'#e9e5dc'}},
 bob:{ru:'Боб',en:'Bob',height:1.78,mass:75,muscle:.35,woman:0,wheel:'cityPlus',look:{skin:'#cf9670',top:'#c8412c',top2:'#c8412c',sleeve:.75,hem:-.1,ease:.011,loose:1,fold:.004,trousers:'#2f4d6c',legs:.013,wrinkle:.0048,belt:'#2a2320',shoe:'#3a4047',sole:'#e9e6de',glove:'#22262b',helmet:'#f0ede4',hair:'#3a2a20',jaw:1,pads:'#20242a',pack:'#51664c'}},
 own:{ru:'Свой',en:'Yours',height:1.78,mass:75,muscle:.35,woman:0,wheel:'cityPlus',look:{moto:1,skin:'#8a7a6c',top:'#2c3238',top2:'#c3d034',pattern:3,sleeve:1.83,hem:-.07,ease:.013,loose:.5,fold:.0035,trousers:'#2c3238',trousersPattern:3,legs:.017,wrinkle:.0045,belt:'#1a1d21',shoe:'#1d2125',sole:'#3b4249',glove:'#1d2125',helmet:'#e4e6e4',accent:'#c3d034',plate:'#5f6a73',pads:'#5f6a73'}}};
const c=$('canvas'),gl=c.getContext('webgl2',{antialias:true,preserveDrawingBuffer:true});if(!gl){document.body.textContent='WebGL 2?'}
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,'#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n'+s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
const prog=(v,f)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,v));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,f));['p','n','bi','bw','col','mat','r'].forEach((a,i)=>gl.bindAttribLocation(p,i,a));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u=new Proxy({},{get:(o,k)=>o[k]??=gl.getUniformLocation(p,k)});return{p,u}};
const SKIN=`in vec3 p,n;in vec4 bi,bw;uniform vec4 B[${COUNT*3}];uniform mat4 V;vec4 row(int r){return B[int(bi.x)*3+r]*bw.x+B[int(bi.y)*3+r]*bw.y+B[int(bi.z)*3+r]*bw.z+B[int(bi.w)*3+r]*bw.w;}`;
const LIGHT=`uniform sampler2DShadow S;uniform mat4 L;uniform vec3 sun,eye;const vec3 SUN=vec3(3.1,2.62,2.0),SKY=vec3(.50,.66,.86),EARTH=vec3(.36,.33,.24);
float lit(vec3 w,float nl){vec4 q=L*vec4(w,1.);vec3 s=q.xyz*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;float a=0.,b=.002+.004*(1.-nl);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)a+=texture(S,vec3(s.xy+vec2(i,j)*.0013,s.z-b));return a/9.;}
vec3 tone(vec3 c){c*=.5;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}`;
const body=prog(SKIN+`in vec3 col;in vec4 mat;out vec3 W,N,C,R;out vec4 M;void main(){vec4 q=vec4(p,1.),a=row(0),b=row(1),c=row(2);W=vec3(dot(a,q),dot(b,q),dot(c,q));N=vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n));C=col;M=mat;R=p;gl_Position=V*vec4(W,1.);}`,
LIGHT+`in vec3 W,N,C,R;in vec4 M;uniform vec3 C2;uniform float pat,plain;out vec4 o;float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.2,37.7)))*43758.5);}
void main(){vec3 n=normalize(N),v=eye,a=C;if(pat>.5&&pat<1.5){float s=abs(fract(R.y*11.)-.5);a=mix(C,C2,smoothstep(.31,.33,s));}else if(pat>2.5){float s=smoothstep(.013,.0105,abs(R.x+.006))*step(R.y>.12?.21:.115,abs(R.z));a=mix(C,C2,s);}else if(pat>1.5){a=mix(C,C2,smoothstep(.0,.004,abs(R.z)-.0)*0.+smoothstep(.006,.003,abs(R.y-.30)-.012));}
if(plain>.5)a=vec3(.5);
float ao=M.x,ro=M.y,nl=dot(n,sun),w=ro>.5&&ro<.58?.22:.06,d=clamp((nl+w)/(1.+w),0.,1.),s=lit(W+n*.004,clamp(nl,0.,1.));
vec3 amb=mix(EARTH,SKY,n.y*.5+.5)*.95*ao;vec3 hv=normalize(sun+v);float g=exp2(10.-ro*9.),sp=pow(max(dot(n,hv),0.),g)*(g+8.)/25.*mix(.10,.02,ro);
float f=pow(1.-max(dot(n,v),0.),4.);vec3 c=a*(amb+SUN*d*s*mix(.75,1.,ao))+SUN*sp*s*max(nl,0.)+SKY*f*(.10+.35*(1.-ro))*ao;if(w>.2)c+=a*vec3(.32,.09,.05)*clamp(.3-abs(nl),0.,1.)*s*.45;
c*=.985+.03*h(floor(R*700.))*step(.8,ro);o=vec4(tone(c),1.);}`);
const dark=prog(SKIN+`void main(){vec4 q=vec4(p,1.);gl_Position=V*vec4(dot(row(0),q),dot(row(1),q),dot(row(2),q),1.);}`,`void main(){}`);
const land=prog(`in vec3 p,n;in vec3 col;uniform mat4 V;out vec3 W,N,C;void main(){W=p;N=n;C=col;gl_Position=V*vec4(p,1.);}`,LIGHT+`in vec3 W,N,C;out vec4 o;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 n=normalize(N);float z=W.z,x=W.x;vec3 a;if(n.y<.2)a=mix(vec3(.17,.095,.05),vec3(.10,.055,.03),ns(vec2(x*3.,W.y*9.)))*(.8+.4*ns(vec2(x*20.,W.y*20.)));else{float e=smoothstep(.0,.05,abs(z)-1.05+.05*(ns(vec2(x*6.,z))-.5));vec3 r=vec3(.25,.245,.235)*(.82+.2*ns(vec2(x*2.,z*2.))+.2*h(floor(vec2(x,z)*90.)));r=mix(r,vec3(.72,.7,.62),smoothstep(.045,.035,abs(z+.0)-.0)*step(fract(x/2.4),.42)*0.+smoothstep(.03,.02,abs(abs(z)-.93)));vec3 g=mix(vec3(.12,.17,.06),vec3(.23,.27,.11),ns(vec2(x*1.1,z*1.3)))*(.84+.28*ns(vec2(x*23.,z*23.)));a=mix(r,g,e);}
float d=max(dot(n,sun),0.),s=lit(W,1.);o=vec4(tone(a*(mix(EARTH,SKY,n.y*.5+.5)+SUN*d*s)),1.);}`);
const sky=prog(`in vec3 p;out vec2 u;void main(){u=p.xy;gl_Position=vec4(p.xy,.999,1.);}`,`in vec2 u;uniform vec4 cam;out vec4 o;void main(){float y=u.y*.5+.5;vec3 c=mix(vec3(.90,.87,.76),vec3(.40,.62,.80),smoothstep(.25,1.,y));for(int i=0;i<3;i++){float k=float(i),x=u.x*cam.x*(1.5+k)+cam.y*(.012+.02*k)*(1.+k)+k*7.;float h=cam.z+.30-.085*k+.055*(sin(x*.6+k)+.5*sin(x*1.37+k*2.)+.22*sin(x*3.1));c=mix(c,mix(vec3(.62,.72,.74),vec3(.42,.58,.46),k*.5),smoothstep(.0,.004,h-y));}o=vec4(c,1.);}`);
// Shadow map
const SM=1024,st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,st);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,SM,SM,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,st,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
const buf=(i,data,n,type=gl.FLOAT)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,false,0,0);return b};
function gpu({pos,nor,tri},bi,bw,color,rough,ao){const n=pos.length/3,v=gl.createVertexArray();gl.bindVertexArray(v);const C=hex(color),col=new Float32Array(n*3),mat=new Float32Array(n*4);for(let i=0;i<n;i++){col.set(C,i*3);mat[i*4]=ao?ao[i]:1;mat[i*4+1]=rough}
 const bs=[buf(0,new Float32Array(pos),3),buf(1,nor,3),buf(2,bi,4),buf(3,bw,4),buf(4,col,3),buf(5,mat,4)];const e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(tri),gl.STATIC_DRAW);gl.bindVertexArray(null);return{v,n:tri.length,verts:n,free(){gl.deleteVertexArray(v);[...bs,e].forEach(b=>gl.deleteBuffer(b))}}}
// The rider: meshes
let man=null;const cache=new Map();
function dress(who){const key=JSON.stringify(who);if(cache.has(key))return cache.get(key);const t0=performance.now(),B=grow(who),{list,P}=pieces(B),G=[];
 const all=(x,y,z)=>Math.min(P.trunk(x,y,z),P.leg(x,y,z),P.arm(x,y,z));
 for(const q of list){const m=mesh(q.sdf,q.box,stepOf(q,Q.has('fine'))),n=m.pos.length/3;if(!n)continue;const bi=new Float32Array(n*4),bw=new Float32Array(n*4),ao=new Float32Array(n),head=q.hard=='head';
  for(let i=0;i<n;i++){const p=[m.pos[i*3],m.pos[i*3+1],m.pos[i*3+2]],w=[...weights(B,P,p,q.on??q.name,q.hard)].sort((a,b)=>b[1]-a[1]).slice(0,4),s=w.reduce((a,b)=>a+b[1],0)||1;w.forEach(([b,v],k)=>{bi[i*4+k]=b;bw[i*4+k]=v/s});
   let a=0;const N=[m.nor[i*3],m.nor[i*3+1],m.nor[i*3+2]];for(const[h,f]of head?[[.012,.6],[.03,.4]]:[[.02,.35],[.05,.35],[.1,.3]]){const d=Math.min(all(p[0]+N[0]*h,p[1]+N[1]*h,p[2]+N[2]*h),q.sdf(p[0]+N[0]*h,p[1]+N[1]*h,p[2]+N[2]*h));a+=f*clamp(d/h,0,1)}ao[i]=.42+.58*a}
  G.push({...gpu(m,bi,bw,q.color,q.rough,ao),pat:q.pat??0,c2:hex(q.color2??q.color),name:q.name})}
 const r={B,G,ms:performance.now()-t0,verts:G.reduce((s,g)=>s+g.verts,0)};cache.set(key,r);if(cache.size>8){const k=cache.keys().next().value;cache.get(k).G.forEach(g=>g.free());cache.delete(k)}return r}
// The wheel: meshes from the simulator's own numbers
function build(sim){const E=sim.cfg.euc,r=sim.cfg.wheel.radius,G=[],cy=-E.comY,add=(sdf,box,h,color,rough,b,pat)=>{const m=mesh(sdf,box,h*(Q.has('fine')?1:1.45)),n=m.pos.length/3,bi=new Float32Array(n*4),bw=new Float32Array(n*4);for(let i=0;i<n;i++){bi[i*4]=b;bw[i*4]=1}const ao=new Float32Array(n);for(let i=0;i<n;i++){const y=m.pos[i*3+1];ao[i]=b==CHASSIS?clamp(.6+(y-cy)*1.4,.45,1):.9}G.push({...gpu(m,bi,bw,color,rough,ao),pat:0,c2:[0,0,0]})};
 const tw=.024*E.tyreInch*.5+.004,knob=E.tread=='offroad'?.011:E.tread=='road'?0:.003,q=E.tyreInch*.0254*.5;
 add((x,y,z)=>{const R=Math.hypot(x,y),a=Math.atan2(y,x);let d=(Math.hypot((R-(r-q))/q,z/tw)-1)*Math.min(q,tw);const n=knob>.005?26:44;d+=knob*ssm(.3,.7,Math.abs(((a/6.2832*n+(z>0?.5:0))%1+1)%1-.5)*2)*ssm(-.6,.2,(R-(r-q))/q);return d},[-r-.02,-r-.02,-tw-.02,r+.02,r+.02,tw+.02],.0085,'#191c1f',.85,WHEEL);
 const rm=r-2*q+.012;add((x,y,z)=>{const R=Math.hypot(x,y),a=Math.atan2(y,x);let d=Math.max(Math.abs(R-rm+.014)-.014,Math.abs(z)-tw*.8);d=Math.min(d,Math.max(R-sim.cfg.motor.fitted*.32,Math.abs(z)-tw*.72));const w=Math.abs(Math.atan2(Math.sin(a*5),Math.cos(a*5)))/5*R;return Math.min(d,Math.max(R-rm,Math.abs(z)-tw*.55,w-.016))},[-r,-r,-.08,r,r,.08],.0075,'#aab4ba',.35,WHEEL);
 const ww=Math.max(.96*r,.19),t=E.top,arch=.72*r,hw=.082,poly=[];{const q2=(a,b,c)=>{for(let i=1;i<=6;i++){const u=i/6;poly.push([0,1].map(k=>(1-u)**2*a[k]+2*u*(1-u)*b[k]+u*u*c[k]))}};poly.push([-ww,.02],[-.98*ww,.43*t]);q2([-.98*ww,.43*t],[-.83*ww,.96*t],[-.42*ww,t]);poly.push([.42*ww,t]);q2([.42*ww,t],[.83*ww,.96*t],[.98*ww,.43*t]);poly.push([ww,.02])}
 const sd=(x,y)=>{let d=1e9,s=1;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j],ex=b[0]-a[0],ey=b[1]-a[1],wx=x-a[0],wy=y-a[1],u=clamp((wx*ex+wy*ey)/(ex*ex+ey*ey),0,1);d=Math.min(d,(wx-ex*u)**2+(wy-ey*u)**2);const c1=y>=a[1],c2=y<b[1],c3=ex*wy>ey*wx;if((c1&&c2&&c3)||(!c1&&!c2&&!c3))s=-s}return s*Math.sqrt(d)};
 const shell=(x,Y,z,g=0)=>{const y=Y-cy,a=sd(x,y)+.03,b=Math.abs(z)-hw+.03+.02*ssm(.7*t,t,y);let d=Math.min(Math.max(a,b),0)+Math.hypot(Math.max(a,0),Math.max(b,0))-.03+g;d=Math.max(d,arch-Math.hypot(x,y-.02)+.0);return Math.max(d,-Math.max(Math.abs(z)-tw-.012,Math.hypot(x,y)-r-.014))};
 const bx=[-ww-.03,cy-.02,-hw-.03,ww+.05,cy+t+.03,hw+.03],band=(x,Y)=>Math.abs((Y-cy)-(.60*t+.30*x))-.055*t/.33;
 add((x,y,z)=>Math.max(shell(x,y,z),-band(x,y)+.004),bx,.0082,'#e3a02c',.38,CHASSIS);add((x,y,z)=>Math.max(shell(x,y,z,.004),band(x,y)),bx,.0085,'#262b30',.6,CHASSIS);
 add((x,y,z)=>Math.hypot(Math.max(0,Math.abs(x-ww*.93)-.012),Math.max(0,Math.abs(y-cy-.55*t)-.018),Math.max(0,Math.abs(z)-.032))-.012,[ww*.93-.04,cy+.55*t-.05,-.06,ww*.93+.05,cy+.55*t+.05,.06],.006,'#fff4cf',.1,CHASSIS);
 add((x,y,z)=>{const Y=y-cy-t+.004;return Math.max(Math.hypot(Math.max(0,Math.abs(x)-.06),Y-.016*(1-(x/.09)**2),Math.max(0,Math.abs(z)-.012))-.009,-1)},[-.09,cy+t-.02,-.05,.09,cy+t+.04,.05],.006,'#1d2125',.6,CHASSIS);
 if(E.pads)for(const s of[1,-1]){const lo=E.padHeight-sim.padHalf,hi=E.padHeight+sim.padHalf;add((x,Y,z)=>{const y=Y-cy,u=(y-lo)/(hi-lo),f=sim.padFace(s,lo)+(sim.padFace(s,hi)-sim.padFace(s,lo))*u,az=Math.abs(z);const a=Math.abs((x-f)*s-.021)-.011,b=Math.abs(y-(lo+hi)/2)-sim.padHalf+.012,q=Math.abs(az-hw-.045)-.05;return Math.hypot(Math.max(a,0),Math.max(b,0),Math.max(q,0))+Math.min(0,Math.max(a,b,q))-.01},[Math.min(sim.padFace(s,lo),sim.padFace(s,hi))-.06,cy+lo-.02,-hw-.12,Math.max(sim.padFace(s,lo),sim.padFace(s,hi))+.06,cy+hi+.02,hw+.12],.0085,'#1c2024',.8,CHASSIS)}
 add((x,Y,z)=>{const y=Y-cy-E.pedalY+.015,az=Math.abs(z),m=(E.pedalFront+E.pedalRear)/2,l=(E.pedalFront-E.pedalRear)/2;const a=Math.abs(x-m)-l+.025,b=Math.abs(az-hw-.068)-.062+.02;let d=Math.hypot(Math.max(Math.hypot(Math.max(a,0),Math.max(b,0))-.02,0),Math.max(Math.abs(y)-.009,0))-.004;d=Math.min(d,Math.max(Math.abs(x)-.035,Math.abs(y-.03)-.05,Math.abs(az-hw-.004)-.009));return d},[E.pedalRear-.03,cy+E.pedalY-.05,-hw-.16,E.pedalFront+.03,cy+E.pedalY+.09,hw+.16],.0075,'#5b666e',.45,CHASSIS);
 return G}
const ssm=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
// Bones: from the 2D bodies of the simulation to frames in space
const v3=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],len=a=>Math.hypot(...a),nrm=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]},cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const frame=(a,side=[0,0,1])=>{const d=dt(side,a),s=nrm([side[0]-a[0]*d,side[1]-a[1]*d,side[2]-a[2]*d]);return[cr(a,s),a,s]};  // ahead, along, side
const M=new Float32Array(COUNT*12);
function set(b,rest,O0,now,O1,stretch=1){for(let r=0;r<3;r++){const R=[0,1,2].map(k=>now[0][r]*rest[0][k]+stretch*now[1][r]*rest[1][k]+now[2][r]*rest[2][k]);M.set([...R,O1[r]-dt(R,O0)],b*12+r*4)}}
const UP=frame([0,1,0]);
function pose(sim,B){const R=sim.rider,L=B.len,P=(b,at)=>{const p=b.toWorld(0,at);return[p.x,p.y]},g=(p,z)=>[p[0],p[1],z];
 const hip=P(R.torso,R.torso.lo),nk=P(R.torso,R.torso.hi),tilt=-R.torso.a,th=R.legs.map(l=>-l.thigh.a),flex=clamp(tilt-(th[0]+th[1])/2,0,1.7);
 // The back bends: hips tilt less than the chest
 const e=.30*ssm(.15,1.5,flex)*(.7+.3*tilt),ang=[tilt-e*1.25,tilt-e*.15,tilt+e*.95],part=[.27,.31,.42],pts=[[0,0]];ang.forEach((a,i)=>{const q=pts[i];pts.push([q[0]+Math.sin(a)*part[i],q[1]+Math.cos(a)*part[i]])});
 const E=pts[3],k=L.torso/Math.hypot(...E),turn=Math.atan2(E[0],E[1])-tilt,cs=Math.cos(turn),sn=Math.sin(turn),at=pts.map(([x,y])=>[hip[0]+k*(x*cs-y*sn),hip[1]+k*(x*sn+y*cs)]),A=ang.map(a=>a-turn),dir=a=>[Math.sin(a),Math.cos(a),0],F=A.map(a=>frame(dir(a)));let y=0;
 part.forEach((q,i)=>{set(i,UP,[0,y*L.torso,0],F[i],g(at[i],0));y+=q});
 const ha=clamp(-R.head.a*.6,-.35,.4),na=A[2]*.52+ha*.48,nb=L.torso*.96,nl=B.nape-nb,nx=[at[3][0]-Math.sin(A[2])*L.torso*.04,at[3][1]-Math.cos(A[2])*L.torso*.04];
 set(3,UP,[0,nb,0],frame(dir(na)),g(nx,0));set(4,UP,[0,B.nape,0],frame(dir(ha)),[nx[0]+Math.sin(na)*nl,nx[1]+Math.cos(na)*nl,0]);
 const hw=.082+.068,fz=hw,c0=Math.cos(sim.chassis.a);
 R.legs.forEach((l,i)=>{const s=i?1:-1,K=P(l.thigh,l.thigh.lo),An=P(l.shin,l.shin.lo),Z=[s*B.hz*1.02,s*(fz+.012+.012*B.f),s*fz],h3=g(hip,Z[0]),k3=g(K,Z[1]),a3=g(An,Z[2]),t=v3(h3,k3),q=v3(k3,a3),ft=frame(nrm(t)),fs=frame(nrm(q));
  const rk=[0,-L.thigh,s*B.hz],ra=[0,-L.thigh-L.shin,s*B.hz],b=n=>bone(n,i);
  set(b('thigh'),UP,rk,ft,k3,len(t)/L.thigh);set(b('shin'),UP,ra,fs,a3,len(q)/L.shin);set(b('kneeJ'),UP,rk,frame(nrm([0,1,2].map(j=>ft[1][j]+fs[1][j]))),k3);
  set(b('hipJ'),UP,[0,0,s*B.hz],frame(nrm([0,1,2].map(j=>ft[1][j]+F[0][1][j]))),h3);
  const f=l.foot,u=[-Math.sin(f.a),Math.cos(f.a),0];set(b('foot'),UP,ra,frame(u),a3)});
 // Arms hang from where the shoulders have moved to
 const sy=B.sy,sh2=[at[2][0]+Math.sin(A[2])*(sy-(1-part[2])*L.torso),at[2][1]+Math.cos(A[2])*(sy-(1-part[2])*L.torso)];
 R.arms.forEach((a,i)=>{const s=i?1:-1,q=B.arm(s),S0=P(a.upper,a.upper.lo),D=[sh2[0]-S0[0],sh2[1]-S0[1]],au=a.upper.a,af=a.fore.a,ease=.42*(1-ssm(1.5,2.2,Math.abs(au))),u1=au*(1-ease)-.10*ease*Math.min(1,Math.max(0,au)*2),f1=au+(af-au)-(au-u1)*.55,sp=.21+.05*B.m+.13*B.f+.5*ease*ssm(.3,1.1,au),El=[S0[0]+Math.sin(u1)*L.upper*Math.cos(sp*.7),S0[1]-Math.cos(u1)*L.upper*Math.cos(sp*.7)],H=[El[0]+Math.sin(f1)*L.fore,El[1]-Math.cos(f1)*L.fore],out=sp*L.upper,S=g(sh2,s*B.sz),E3=[El[0]+D[0],El[1]+D[1],s*(B.sz+out)],H3=[H[0]+D[0],H[1]+D[1],s*(B.sz+out*.8)];
  const rf=[q.n,q.a,q.s],rs=s<0?[q.n,q.a,[0,-q.a[2]*-1,q.a[1]*-1]]:0;const rest=frame(q.a),Er=[0,1,2].map(j=>q.A[j]+q.a[j]*L.upper),W0=[0,1,2].map(j=>q.A[j]+q.a[j]*(L.upper+L.fore*.72));
  const u=v3(E3,S),f=v3(H3,E3),fu=frame(nrm(u)),ff=frame(nrm(f)),b=n=>bone(n,i),wr=[0,1,2].map(j=>E3[j]+f[j]*.72);
  set(b('upper'),rest,q.A,fu,S,len(u)/L.upper);set(b('fore'),rest,Er,ff,E3,len(f)/L.fore);set(b('elbowJ'),rest,Er,frame(nrm([0,1,2].map(j=>fu[1][j]+ff[1][j]))),E3);
  const dn=nrm([ff[1][0]+.10,ff[1][1]+.05,ff[1][2]]);set(b('hand'),rest,W0,frame(dn),wr);
  // the shoulder goes half of the way with the arm
  const half=(c)=>{const mid=nrm([0,1,2].map(j=>c[1][j]));return mid};const cf=F[2],toRest=v=>[dt(v,cf[0]),dt(v,cf[1]),dt(v,cf[2])],loc=toRest(fu[1]),mid=nrm([0,1,2].map(j=>loc[j]+rest[1][j])),wv=[0,1,2].map(r=>cf[0][r]*mid[0]+cf[1][r]*mid[1]+cf[2][r]*mid[2]);
  const rs0=frame(rest[1]),nw=(()=>{const z=[0,1,2].map(r=>cf[2][r]);return frame(nrm(wv),z)})();set(b('shoulderJ'),rs0,q.A,nw,S)});
 const W=sim.wheel,C=sim.chassis,rot=a=>[[Math.cos(a),Math.sin(a),0],[-Math.sin(a),Math.cos(a),0],[0,0,1]],I=[[1,0,0],[0,1,0],[0,0,1]];set(WHEEL,I,[0,0,0],rot(W.a),[W.x,W.y,0]);set(CHASSIS,I,[0,0,0],rot(C.a),[C.x,C.y,0]);
}
// Ground
// The road in pieces of 8 m that are made once and kept while they are near
const LONG=8,CUTS=64,road3={sim:null,parts:new Map()};
function piece(sim,k){const st=LONG/CUTS,Z=[-14,-1.35,-.7,0,.7,1.35,2.6],h=x=>sim.terrain.height(x),P=new Float32Array((CUTS*(Z.length-1)*6+CUTS*6)*3),N=new Float32Array(P.length);let n=0;
 const xs=Array.from({length:CUTS+3},(_,i)=>[(k*CUTS+i-1)*st,h((k*CUTS+i-1)*st)]),pt=(x,y,z,a,b,c)=>{P[n]=x;P[n+1]=y;P[n+2]=z;N[n]=a;N[n+1]=b;N[n+2]=c;n+=3};
 const at=xs.map(([x,y],i)=>{const d=((xs[i+1]??xs[i])[1]-(xs[i-1]??xs[i])[1]),l=Math.hypot(d,2*st);return[x,y,-d/l,2*st/l]}),v=(q,z)=>pt(q[0],q[1]-(Math.abs(z)>1.2?.03:0),z,q[2],q[3],0),z=Z.at(-1);
 for(let i=1;i<=CUTS;i++){const a=at[i],b=at[i+1];for(let j=0;j<Z.length-1;j++){v(a,Z[j]);v(a,Z[j+1]);v(b,Z[j]);v(b,Z[j]);v(a,Z[j+1]);v(b,Z[j+1])}
  for(const[q,d]of[[a,0],[a,7],[b,0],[b,0],[a,7],[b,7]])pt(q[0],q[1]-.03-d,z,0,0,1)}
 const va=gl.createVertexArray();gl.bindVertexArray(va);const bs=[buf(0,P,3),buf(1,N,3)];gl.bindVertexArray(null);gl.disableVertexAttribArray(4);return{va,n:n/3,free(){gl.deleteVertexArray(va);bs.forEach(b=>gl.deleteBuffer(b))}}}
function ground(sim,x0,x1){const R=road3;if(R.sim!==sim){R.parts.forEach(p=>p.free());R.parts.clear();R.sim=sim}const a=Math.floor(x0/LONG),b=Math.floor(x1/LONG),out=[];for(let k=a;k<=b;k++){let p=R.parts.get(k);if(!p)R.parts.set(k,p=piece(sim,k));out.push(p)}
 for(const[k,p]of R.parts)if(k<a-2||k>b+2){p.free();R.parts.delete(k)}return out}
const qv=gl.createVertexArray();gl.bindVertexArray(qv);buf(0,new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3);gl.bindVertexArray(null);
// Ride
const ROADS={flat:{ground:'road',roughness:0,obstacles:false},bumps:{roughness:.45,obstacles:true,seed:'spike'},climb:{ground:'stone',roughness:0,obstacles:false,track:[['road',14],['road',40,20],['road',14],['road',40,-20],['road',300]]}};
let who=structuredClone(WHO.bob),id='bob',wheelName='cityPlus',road='flat',sim,wheelG,yaw=15,pit=15,zoom=1,demo=true,mouse=null,auto=0,fellAt=0,cam={x:0,y:0},ru=!(navigator.language||'').startsWith('en'),plain=false,stopped=false;
function ride(){const T=ROADS[road],{height,mass}=who;sim=new Simulator(applyPreset(configure({terrain:T,rider:{height,mass,awareness:0}},defaults()),wheelName));wheelG?.forEach(g=>g.free());wheelG=build(sim);fellAt=0;auto=0;cam.x=sim.wheel.x;cam.y=sim.wheel.y}
function show(){man=dress(who);const bmi=who.mass/who.height**2;$('#info').textContent=`${man.ms.toFixed(0)} ms`}
const script=t=>{const s=t%22;const e=clamp(.1*((s<16?4.6:1.2)-sim.speed)+.03,-.2,.24);if(s>5&&s<7.2)return[e,-.3*ssm(5,5.8,s)*(1-ssm(6.6,7.2,s))];if(s>9&&s<9.75)return[.03,-.3*ssm(9,9.5,s)];if(s>=9.75&&s<10.05)return[.03,road=='flat'?.35:0];if(s>12&&s<15&&road=='flat')return[e,-.12+.12*Math.cos((s-12)*6.28)];return[e,road=='climb'?-.18:0]};
function matrices(w,h){const a=yaw*Math.PI/180,b=pit*Math.PI/180,sc=h/(2.75/zoom)*(w<h*.8?.62:1),r=[Math.cos(a),0,Math.sin(a)],f=[-Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)],u=cr(f,r),ox=2*sc/w,oy=2*sc/h,C=[cam.x,cam.y,0];
 const cx=(yaw>60||w<h*.8)?0:-.22,cy=w<h*.8?.24:-.12;return{V:new Float32Array([r[0]*ox,u[0]*oy,-f[0]/20,0,r[1]*ox,u[1]*oy,-f[1]/20,0,r[2]*ox,u[2]*oy,-f[2]/20,0,-dt(r,C)*ox+cx,-dt(u,C)*oy+cy,dt(f,C)/20,1]),f,r,u,sc,cx,cy}}
const SUNV=nrm([-.42,.80,.55]);
let sharp=2,slowFor=0; // the picture gets less sharp while a device cannot keep up
function draw(){const d=Math.min(stopped?2:sharp,devicePixelRatio||1),w=innerWidth,h=innerHeight;if(c.width!=Math.round(w*d)||c.height!=Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
 pose(sim,man.B);const K=matrices(w,h);
 const s=frame(SUNV,[0,0,1]),sc=1/2.1,C=[cam.x-.2,cam.y+.45,0],Lm=new Float32Array([s[0][0]*sc,s[2][0]*sc,-s[1][0]/12,0,s[0][1]*sc,s[2][1]*sc,-s[1][1]/12,0,s[0][2]*sc,s[2][2]*sc,-s[1][2]/12,0,-dt(s[0],C)*sc,-dt(s[2],C)*sc,dt(s[1],C)/12,1]);
 const all=[...wheelG,...man.G];gl.enable(gl.DEPTH_TEST);
 gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,SM,SM);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(dark.p);gl.uniform4fv(dark.u.B,M);gl.uniformMatrix4fv(dark.u.V,false,Lm);for(const g of all){gl.bindVertexArray(g.v);gl.drawElements(gl.TRIANGLES,g.n,gl.UNSIGNED_INT,0)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,c.width,c.height);gl.clearColor(.8,.9,.9,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.depthMask(false);gl.useProgram(sky.p);gl.uniform4f(sky.u.cam,w/h,cam.x+yaw*.3,Math.sin(pit*.0175)*.25,0);gl.bindVertexArray(qv);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true);
 const lights=p=>{gl.uniform3fv(p.u.sun,SUNV);gl.uniform3fv(p.u.eye,K.f);gl.uniformMatrix4fv(p.u.V,false,K.V);gl.uniformMatrix4fv(p.u.L,false,Lm);gl.uniform1i(p.u.S,0);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,st)};
 const half=w/K.sc/2/Math.max(.35,Math.cos(yaw*.0175))+4,n=ground(sim,cam.x-half,cam.x+half+2);gl.useProgram(land.p);lights(land);for(const q of n){gl.bindVertexArray(q.va);gl.drawArrays(gl.TRIANGLES,0,q.n)}
 gl.useProgram(body.p);lights(body);gl.uniform4fv(body.u.B,M);gl.uniform1f(body.u.plain,plain?1:0);for(const g of all){gl.uniform1f(body.u.pat,g.pat);gl.uniform3fv(body.u.C2,g.c2);gl.bindVertexArray(g.v);gl.drawElements(gl.TRIANGLES,g.n,gl.UNSIGNED_INT,0)}
 $('#ring').style.display=mouse&&!sim.fallen?'block':'none';if(mouse){$('#ring').style.left=mouse[0]+'px';$('#ring').style.top=mouse[1]+'px'}}
function pick(px,py){const K=matrices(innerWidth,innerHeight),X=((px/innerWidth*2-1-K.cx)*innerWidth/2)/K.sc,Y=((1-py/innerHeight*2-K.cy)*innerHeight/2)/K.sc;// in the plane z = 0
 const x=X/K.r[0],y=(Y-x*K.u[0])/K.u[1];return{x:x+cam.x-sim.wheel.x,y:y+cam.y-sim.groundAt()}}
let last=performance.now(),owed=0,frames=0,since=last;
function step(dts){owed=Math.min(.05,owed+dts);if(mouse)sim.input.chest=pick(...mouse);else if(demo&&!sim.fallen){auto+=dts;const[x,y]=window.hold&&auto>window.hold[2]?window.hold:script(auto);sim.input.chest={x:sim.stand.x+x,y:sim.stand.y+y}}else sim.input.chest=null;
 while(owed>=sim.cfg.dt){sim.step();owed-=sim.cfg.dt}const f=sim.fallen?sim.rider.torso:sim.wheel;cam.x+=sim.fallen?(f.x-cam.x)*Math.min(1,dts*4):f.x-cam.x;cam.y+=((sim.fallen?f.y-.1:f.y+.45+(zoom>1.2&&!stopped?.55*Math.min(1,zoom-1):0))-cam.y)*Math.min(1,dts*6);if(sim.fallen&&!fellAt)fellAt=sim.t;if(fellAt&&sim.t-fellAt>4)ride()}
function loop(now){const d=Math.min(.05,(now-last)/1000);last=now;if(!stopped){step(d);draw()}frames++;if(now-since>1000){slowFor=frames<45&&!document.hidden?slowFor+1:0;if(slowFor>2&&sharp>1){sharp-=.5;slowFor=0}$('#fps').textContent=`${frames} fps · ${(sim.speed*3.6).toFixed(0)} km/h${sharp<2&&devicePixelRatio>sharp?` · ×${sharp}`:''}`;frames=0;since=now}requestAnimationFrame(loop)}
// Panel
const tx={ru:{h:'Рост',m:'Вес',k:'Мышцы',w:'Женская фигура',wheel:'Колесо',road:'Дорога',flat:'Ровно',bumps:'Кочки',climb:'Горка 20°',view:'Камера',side:'Сбоку',front:'Спереди',near:'Ближе',demo:'Показ',hint:'Зажмите мышь и ведите: точка — место его груди',cm:'см',kg:'кг'},en:{h:'Height',m:'Weight',k:'Muscle',w:'Woman',wheel:'Wheel',road:'Road',flat:'Flat',bumps:'Bumps',climb:'20° hill',view:'Camera',side:'Side',front:'Front',near:'Closer',demo:'Demo',hint:'Hold the mouse and move: the point is where the chest goes',cm:'cm',kg:'kg'}};
function panel(){const t=tx[ru?'ru':'en'],b=(on,label,f,off)=>{const e=document.createElement('button');e.textContent=label;e.className=on?'on':'';e.disabled=!!off;e.onclick=()=>{f();panel()};return e},row=(q,...es)=>$(q).replaceChildren(...es);
 row('#who',...Object.entries(WHO).map(([k,w])=>b(k==id,ru?w.ru:w.en,()=>{if(id!='own'||k!='own')who=structuredClone(w);id=k;if(id!='own')wheelName=w.wheel;show();ride()})));
 row('#wheels',...['city','cityPlus','offroad','road'].map(k=>b(k==wheelName,{city:'City',cityPlus:'City+',offroad:'Offroad',road:'Road'}[k],()=>{wheelName=k;ride()})));
 row('#roads',...['flat','bumps','climb'].map(k=>b(k==road,t[k],()=>{road=k;ride()})));
 const V=(y,p)=>()=>{yaw=y;pit=p};row('#cams',b(yaw==15&&pit==15,'15° / 15°',V(15,15)),b(yaw==0,t.side,V(0,0)),b(yaw==-60,t.front,V(-60,10)),b(yaw==55,ru?'Сзади':'Behind',V(55,12)),b(zoom>1.2,t.near,()=>zoom=zoom>1.2?1:1.7),b(demo,t.demo,()=>demo=!demo));
 for(const[k,l,u,m]of[['height',t.h,t.cm,100],['mass',t.m,t.kg,1],['muscle',t.k,'%',62.5]]){$('#'+k).value=who[k];$(`#${k}L`).textContent=l;$(`#${k}V`).textContent=`${Math.round(who[k]*m)} ${u}`}row('#sex',b(!who.woman,ru?'Мужчина':'Male',()=>{who.woman=0;show();ride()}),b(!!who.woman,ru?'Женщина':'Female',()=>{who.woman=1;show();ride()}));$('#hint').textContent=t.hint;$('#lang').textContent=ru?'EN':'RU'}
let later;for(const k of['height','mass','muscle'])$('#'+k).oninput=e=>{who[k]=+e.target.value;panel();clearTimeout(later);later=setTimeout(()=>{show();ride()},180)};
$('#lang').onclick=()=>{ru=!ru;panel()};
c.onpointerdown=e=>{mouse=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId);demo=false;panel()};c.onpointermove=e=>{if(mouse)mouse=[e.clientX,e.clientY]};c.onpointerup=c.onpointercancel=()=>mouse=null;c.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.5,4)};
window.spike={go(o){window.hold=o.hold;if(o.who){id=o.who;who=structuredClone(WHO[o.who]);wheelName=who.wheel}Object.assign(who,o.set??{});if(o.wheel)wheelName=o.wheel;road=o.road??road;yaw=o.yaw??15;pit=o.pit??15;zoom=o.zoom??1;show();ride();stopped=true;demo=true;const n=(o.t??3)*60;for(let i=0;i<n;i++)step(1/60);plain=!!o.plain;cam.y+=o.up??0;cam.x+=o.fwd??0;draw();panel();return{x:sim.wheel.x,fallen:sim.fallen,ms:man.ms,v:man.verts}},draw,get sim(){return sim}};
show();ride();panel();requestAnimationFrame(loop);
