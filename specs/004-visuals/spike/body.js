// A figure grown from height, weight and build. Rest pose: standing at the origin (hips), x ahead, y up, z to his right; arms spread by 45 degrees.
const clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
export const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
const smax=(a,b,k)=>-smin(-a,-b,k);
const ell=(x,y,z,cx,cy,cz,rx,ry,rz)=>{const X=(x-cx)/rx,Y=(y-cy)/ry,Z=(z-cz)/rz,q=Math.sqrt(X*X+Y*Y+Z*Z);const g=Math.sqrt((X/rx)**2+(Y/ry)**2+(Z/rz)**2);return g<1e-6?-Math.min(rx,ry,rz):q*(q-1)/g};
const cap=(x,y,z,a,b,r1,r2)=>{const bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2],px=x-a[0],py=y-a[1],pz=z-a[2],t=clamp((px*bx+py*by+pz*bz)/(bx*bx+by*by+bz*bz),0,1);return Math.hypot(px-bx*t,py-by*t,pz-bz*t)-mix(r1,r2,t)};
// cm for a man of 178 cm. at | width, front, back | with muscle | with fat | for a woman
const T={
trunk:[[-.24,8.6,7,7,0,0,.3,2,1.5,1.4,.5,0,1.2],[-.1,15.6,9.6,9,.2,0,.3,3.6,2,2,1.1,-.4,2],[.05,16.8,10,10.4,.2,0,.4,5,5,2.2,1,-.8,.8],[.2,15.8,9.8,9.6,.2,0,.3,6,15,2,-.6,-1,-.6],[.36,14.2,9.6,8.8,.5,.2,.8,6.2,16,2.2,-1.9,-1.4,-1],[.52,14.7,10.4,9.9,2.2,.8,1.4,5.6,10,2.8,-2,-1,-1.2],[.68,15.8,11.4,11,3.2,2.4,2,4.4,5.6,2.8,-1.8,1,-1.4],[.82,15.6,10.2,10.6,3,2.4,2.4,3.4,3.6,2.8,-1.6,.3,-1.5],[.93,11.6,7.4,9,1.8,1,2,2.4,2,2.8,-1.4,-.6,-1.4],[1.02,7,6,7.2,1.9,1,1.9,2.6,2.2,3,-1,-.8,-1.1],[1.12,5.8,5.5,6.2,1.4,1,1.4,2.2,2.3,2.4,-1,-.8,-1],[1.35,5.6,5.6,6.2,1,.9,1.1,1.3,1.7,1.5,-1,-.8,-1]],
thigh:[[0,5.6,6,5.4,.5,.6,.3,1.2,1.1,1.2,-.3,-.3,-.3],[.15,5.9,6.2,5.8,1,1.4,.6,1.6,1.4,1.6,-.2,-.2,-.2],[.4,7.1,7.5,7,1.6,2.2,1.5,2.7,2.4,2.6,.1,-.2,0],[.7,8.3,8.6,8.6,1.7,2.2,2,3.6,3.2,3.5,.5,0,.4],[.92,8.6,9,7.7,1.1,1.4,.6,4,3.4,2.6,.9,0,1.3],[1.1,7.8,8.4,7,.6,.8,.3,3.6,3,2,.8,0,1.4]],
shin:[[-.05,3.5,3.7,4,.1,.1,.2,.5,.5,.6,-.3,-.3,-.3],[.2,3.8,3.8,4.2,.3,.2,.6,.8,.6,.9,-.3,-.3,-.3],[.5,5.1,4.5,6,.9,.5,1.5,1.4,.9,1.6,-.3,-.3,-.3],[.7,5.7,4.9,6.8,1.2,.6,1.9,1.6,1,1.8,-.3,-.3,-.3],[.88,5.5,5.4,5.8,.7,.5,.9,1.3,1,1.4,-.3,-.3,-.3],[1.02,5.5,5.9,5.3,.4,.5,.3,1.1,1,1.1,-.3,-.3,-.3]],
upper:[[-.05,5.4,5.6,5.6,1.2,1.4,1.2,1.5,1.4,1.5,-.9,-.9,-.9],[.25,5,5.2,5.2,1.9,2.4,2.4,2,1.8,2.1,-.8,-.8,-.8],[.5,4.7,5,4.9,1.7,2.7,2.6,1.9,1.6,2,-.8,-.9,-.8],[.8,4.2,4.2,4.2,.8,.9,1,1.3,1.2,1.4,-.7,-.7,-.7],[1.03,4.2,3.9,4.1,.5,.4,.5,1,.9,1,-.7,-.6,-.7]],
fore:[[-.03,4.2,4,4.1,.5,.5,.5,1,.9,1,-.7,-.6,-.7],[.18,4.5,4.6,4.4,1.1,1.3,1.1,1.1,1,1.1,-.8,-.8,-.8],[.42,3.8,4,3.8,.8,.9,.8,.8,.8,.8,-.6,-.6,-.6],[.68,2.9,2.4,2.4,.3,.2,.2,.4,.3,.3,-.4,-.3,-.3],[.74,2.8,2.2,2.2,.3,.2,.2,.4,.3,.3,-.4,-.3,-.3]]};
const N=80;
// Where fat goes: on a man to the trunk, on a woman to hips and thighs
const fatAt=(name,t,w)=>name=='trunk'?mix(mix(.5,1.12,ss(0,.2,t)),mix(1.55,.55,ss(.05,.4,t)),w):name=='thigh'?mix(.8,1.5,w*ss(0,.5,t)):name=='upper'?mix(1,1.1,w):1;
function loft(tab,k,m,f,w,thin,name){ // Catmull-Rom through the table, sampled
 const col=(r,i)=>Math.max(.8,(r[1+i]*thin+m*r[4+i]+(name=='trunk'&&i==1&&f>.8?.8+.3*(f-.8):f)*fatAt(name,r[0],w)*r[7+i]+w*r[10+i]))*k/100,lo=tab[0][0],hi=tab.at(-1)[0],o=[new Float64Array(N+1),new Float64Array(N+1),new Float64Array(N+1)];
 for(let j=0;j<=N;j++){const t=mix(lo,hi,j/N);let i=0;while(i<tab.length-2&&tab[i+1][0]<t)i++;const a=tab[Math.max(0,i-1)],b=tab[i],c=tab[i+1],d=tab[Math.min(tab.length-1,i+2)],u=(t-b[0])/(c[0]-b[0]),h=c[0]-b[0];for(let q=0;q<3;q++){const B=col(b,q),C=col(c,q),mb=a===b?C-B:(C-col(a,q))/(c[0]-a[0])*h,mc=d===c?C-B:(col(d,q)-B)/(d[0]-b[0])*h;o[q][j]=(2*u**3-3*u*u+1)*B+(u**3-2*u*u+u)*mb+(-2*u**3+3*u*u)*C+(u**3-u*u)*mc}}
 return{lo,hi,o}}
const sample=(L,t)=>{const f=clamp((t-L.lo)/(L.hi-L.lo),0,1)*N,i=Math.min(N-1,f|0),u=f-i;return[0,1,2].map(q=>L.o[q][i]+(L.o[q][i+1]-L.o[q][i])*u)};
/** Distance to a lofted limb: from A along unit axis a with length len; side s, ahead n. */
function dl(L,len,x,y,z,A,a,s,n){const px=x-A[0],py=y-A[1],pz=z-A[2],T=px*a[0]+py*a[1]+pz*a[2],t=T/len,f=clamp((t-L.lo)/(L.hi-L.lo),0,1)*N,i=Math.min(N-1,f|0),u=f-i,g=q=>q[i]+(q[i+1]-q[i])*u;
 const X=px*n[0]+py*n[1]+pz*n[2],Z=px*s[0]+py*s[1]+pz*s[2],w=g(L.o[0]),d=X>0?g(L.o[1]):g(L.o[2]),q=Math.hypot(X/d,Z/w),gr=Math.hypot(X/d/d,Z/w/w);
 let r=gr<1e-6?-Math.min(d,w):q*(q-1)/gr;const over=Math.max(L.lo*len-T,T-L.hi*len,0);return over>0?(r>0?Math.hypot(r,over):Math.max(r,over)):r}
const vol=(L,len)=>{let s=0;for(let i=0;i<N;i++)s+=Math.PI/2*L.o[0][i]*(L.o[1][i]+L.o[2][i]);return s*(L.hi-L.lo)/N*len};

export function grow({height:H,mass,muscle:m,woman=0,look}){
 const k=H/1.78,len={shin:.246*H,thigh:.245*H,torso:.29*H,upper:.172*H,fore:.2*H,foot:.152*H,head:.15*H};
 const make=(f)=>{const thin=f<0?1+.32*f:1,F=Math.max(0,f),L=Object.fromEntries(Object.entries(T).map(([n,t])=>[n,loft(t,k,m,F,woman,thin,n)]));
  const v=vol(L.trunk,len.torso)*.93+2*(vol(L.thigh,len.thigh)*.9+vol(L.shin,len.shin)+vol(L.upper,len.upper)*.92+vol(L.fore,len.fore))+(.0042+2*(.0004+.0011)+.0022+m*.0012)*k**3+F*.0012;return{L,kg:v*1010,f:F,thin}};
 let lo=-1,hi=3;for(let i=0;i<24;i++){const c=(lo+hi)/2;if(make(c).kg<mass)lo=c;else hi=c}
 const g=make((lo+hi)/2),{L,f,thin}=g;
 const hz=.092*k*(1+.05*woman)+.006*f,sz=(.176+.02*m+.002*f-.02*woman)*k*(.9+.1*thin),sy=len.torso-.05,legs=len.shin+len.thigh;
 const c45=Math.SQRT1_2,hk=(k**.35)*(1-.045*woman),face=len.torso+(len.head-.267*hk)*.9+(.069*H-.088)*.9,nape=face+.075*hk; // face: where the chin begins; nape: where the head turns on the neck
 // Share of the weight in each part, and the height of the centre of mass above the ground, from the figure itself
 const V={trunk:vol(L.trunk,len.torso)*.93+(.0022+m*.0012)*k**3+f*.0012,thighs:2*vol(L.thigh,len.thigh)*.9,shins:2*(vol(L.shin,len.shin)+.0011*k**3),arms:2*(vol(L.upper,len.upper)*.92+vol(L.fore,len.fore)+.0004*k**3),head:.0042*k**3},sum=Object.values(V).reduce((a,b)=>a+b);
 const mid=(l)=>{let a=0,b=0;for(let i=0;i<N;i++){const q=l.o[0][i]*(l.o[1][i]+l.o[2][i]);a+=q*mix(l.lo,l.hi,i/N);b+=q}return a/b},hipY=.07+legs,com=(V.trunk*(hipY+mid(L.trunk)*len.torso)+V.thighs*(.07+len.shin+mid(L.thigh)*len.thigh)+V.shins*(.05+mid(L.shin)*len.shin*.95)+V.arms*(hipY+sy-.27*H*.6)+V.head*(hipY+len.torso+.6*len.head))/sum;
 return{H,k,hk,face,nape,len,L,m,f,thin,woman,look,kg:g.kg,share:Object.fromEntries(Object.entries(V).map(([n,v])=>[n,v/sum])),com,hz,sz,sy,arm:s=>({A:[0,sy,s*sz],a:[0,-c45,s*c45],s:[0,c45,s*c45],n:[1,0,0]}),ankle:-legs}}

/** The bare body. part: 't' trunk, 'l' legs, 'a' arms. */
export function parts(B){const{L,len,k,f,m,woman}=B,U=[0,1,0],S=[0,0,1],X=[1,0,0],t0=[0,0,0];
 const trunk=(x,y,z)=>{const az=Math.abs(z);let d=dl(L.trunk,len.torso,x,y,z,t0,U,S,X);
  const sh=ell(x,y,az,-.004,B.sy-.002,B.sz-.012*k,(.055+.014*m+.007*f)*k,(.058+.014*m+.006*f)*k,(.056+.014*m+.007*f)*k);d=smin(d,sh,.075*k);
  d=smin(d,cap(x,y,az,[-.02*k,len.torso*1.05,.03*k],[-.014*k,B.sy+.004*k,B.sz-.035*k],(.028+.008*m+.004*f)*k,(.034+.007*m)*k),.06*k); // shoulders to neck
  if(m>.7&&!woman)d=smin(d,ell(x,y,az,.062*k+.01*m,len.torso*.735,.068*k,(.052+.01*m)*k,.058*k,.082*k),.03*k);                       // chest
  if(woman)d=smin(d,ell(x,y,az,.058*k,len.torso*.665,.062*k,.055*k,.052*k,.056*k),.045*k);
  d=smin(d,ell(x,y,az,-.038*k-.005*f,-.035*k,.064*k+.006*f,(.057+.003*m+(.003+.012*woman)*f+.013*woman)*k,(.07+.008*woman+(.01+.011*woman)*f)*k,(.068+(.01+.009*woman)*f+.003*woman)*k),.05*k);   // seat
  return d};
 const leg=(x,y,z)=>{const az=Math.abs(z);return Math.min(1,smin(dl(L.thigh,len.thigh,x,y,az,[0,-len.thigh,B.hz],U,S,X),dl(L.shin,len.shin,x,y,az,[0,-len.thigh-len.shin,B.hz],U,S,X),.006*k))};
 const arm=(x,y,z)=>{const q=B.arm(1),az=Math.abs(z);const E=[0,1,2].map(i=>q.A[i]+q.a[i]*len.upper);return smin(dl(L.upper,len.upper,x,y,az,q.A,q.a,q.s,q.n),dl(L.fore,len.fore,x,y,az,E,q.a,q.s,q.n),.006*k)};
 return{trunk,leg,arm,along:(x,y,z)=>{const q=B.arm(1);return(y-q.A[1])*q.a[1]+(Math.abs(z)-q.A[2])*q.a[2]}}}

const noise=(x,y,z)=>Math.sin(x*1.7+3*Math.sin(y*.9+z*1.3))*Math.sin(y*1.3+2*Math.sin(z*1.1+x*.7))*Math.sin(z*1.9+x*.4+1);
/** All pieces of him and what he wears: { sdf, box, step, color, … }. */
export function pieces(B){const P=parts(B),{k,len,f,m,look:o,woman}=B,H=B.H,LT=len.thigh,LL=LT+len.shin,out=[],add=(name,sdf,box,step,color,q={})=>out.push({name,sdf,box,step,color,...q});
 const wZ=B.sz+(len.upper+len.fore)*.75,big=.24*k+.09*f;
 // Skin: arms and neck, legs under short trousers
 if(o.sleeve<=0)add('bare',(x,y,z)=>Math.max(smin(P.trunk(x,y,z),P.arm(x,y,z),.05*k),P.along(x,y,z)-(len.upper+len.fore*.74),len.torso*.5-y-Math.max(0,Math.abs(z)-B.sz+.03)*3),[-big,B.sy-(len.upper+len.fore)*.76,-wZ,big,len.torso*1.05,wZ],.0095,o.skin,{rough:.55});
 else if(!o.moto)add('arms',(x,y,z)=>Math.max(P.arm(x,y,z),P.along(x,y,z)-(len.upper+len.fore*.74),.02-P.along(x,y,z)),[-.13,B.sy-(len.upper+len.fore)*.76,-wZ,.14,B.sy+.12,wZ],.0095,o.skin,{rough:.55});
 add('neck',(x,y,z)=>Math.max(P.trunk(x,y,z),len.torso*(o.sleeve>0?.9:1.02)-y),[-.12,len.torso*.88,-.13,.12,len.torso*1.34,.13],.0095,o.moto?o.glove:o.skin,{rough:.55,hard:'neck'});
 if(o.shorts)add('calves',(x,y,z)=>Math.max(P.leg(x,y,z),y+LT*.82,-LL+.02-y),[-.14,-LL,-.28,.14,-LT*.8,.28],.0095,o.skin,{rough:.55});
 // Top
 const lx=o.legs??.012,sleeve=o.sleeve*len.upper,ease=o.ease??.01;
 add('top',(x,y,z)=>{const q=P.along(x,y,z),t=y<.22&&o.sleeve>0?smin(P.trunk(x,y,z),P.leg(x,y,z)-lx*ss(.1,-.35,y)+.03*ss(.05,.22,y),.04*k):P.trunk(x,y,z),a=smax(P.arm(x,y,z),q-sleeve,.012);let d=o.sleeve>0?smin(t,a,.05*k):t;
   const low=ss(.3,-.05,y/len.torso),hang=o.sleeve>0?ss(.35,1,q/Math.max(.05,sleeve)):0;d-=ease+.012*low*(o.loose??1)+.011*hang*(o.loose??1);
   d+=(o.fold??.004)*noise(x*17,y*(13+9*low),z*15)*(.4+.6*low+.7*hang)+(o.fold??.004)*.6*Math.sin((y*1.1+Math.abs(z)*.5)*62+4*x)*ss(.5,.1,y/len.torso)*ss(.02,.12,Math.abs(z)-.02);
   d=smax(d,o.hem*len.torso-y+.01*Math.sin(z*9),.016);
   d=smax(d,y-len.torso*(o.sleeve>0?1.045:1.32)+x*(o.sleeve>0?.35:0),.014);if(o.sleeve<=0)d=smax(d,.088*k-Math.hypot(z,(y-len.torso*1.07)*(x>0?.6:.95)),.012);
   if(o.sleeve<=0){d=smax(d,Math.abs(z)-(B.sz-.04*k)-Math.max(0,.62*len.torso-y)*1.2,.014)}
   return d},[-big,o.hem*len.torso-.03,-(o.sleeve>0?B.sz+sleeve*.8+.08:big),big+.03,len.torso*1.12,o.sleeve>0?B.sz+sleeve*.8+.08:big],.0115,o.top,{rough:.9,pat:o.pattern??0,color2:o.top2});
 // Trousers
 const end=o.shorts?-LT*(o.shorts):-LL+.045;
 add('trousers',(x,y,z)=>{const kn=(y+LT)/.12;let l=P.leg(x,y,z)-lx*ss(.1,-.35,y)-(o.shorts?.018*ss(-.1,end,y):0);let d=smin(P.trunk(x,y,z)-(o.belt&&o.sleeve<=0?.017:.004),l,.03*k);
   const w=.7*(o.wrinkle??.0045);d+=w*noise(x*16,y*24,z*13)*ss(.05,-.2,y)+w*.55*Math.sin(y*62+x*26+2*Math.sin(z*26+y*9))*Math.exp(-kn*kn)+w*.8*Math.sin(y*85+x*28+2*Math.sin(z*31))*ss(end+.14,end+.02,y)*(o.shorts?0:1);
   d=smax(d,y-.17*len.torso,.012);if(y<-.06)d=smax(d,mix(-.07,.003+.02*ss(-.1,-.3,y),ss(-.06,-.12,y))-Math.abs(z),.012);return smax(d,end-y,.014)},[-.21-.05*f,end-.02,-.29-.05*f,.2+.09*f,.2*len.torso+.02,.29+.05*f],.0115,o.trousers,{rough:.88,pat:o.trousersPattern??0,color2:o.accent});
 if(o.belt)add('belt',(x,y,z)=>Math.max(P.trunk(x,y,z)-(o.sleeve<=0?.024:.011),Math.abs(y-.14*len.torso)-.017),[-big,.05,-big,big+.03,.14,big],.0095,o.belt,{rough:.5});
 // Shoes: the ankle is .055 behind the middle of the foot. y from the sole
 const ay=-LL-.07,F=len.foot*1.07,h0=-.055+.055-.0,heel=-len.foot*.44+.055-.006,toe=len.foot*.56+.055+.012,fw=(.047+.002*f)*k;
 const last=(x)=>{const t=(x-heel)/(toe-heel);return fw*(.74+.32*ss(.25,.72,t)-.05*t)};
 const plan=(x,az,off=0)=>{const w=last(x)+off,cx=clamp(x,heel+w*.9,toe-w*.95);return Math.hypot(x-cx,(az-B.hz-.004*ss(heel,toe,x)))-w};
 add('soles',(x,y,z)=>{const Y=y-ay;return Math.max(plan(x,Math.abs(z)),Math.abs(Y-.013-.012*ss(toe-.07,toe,x))-.0135)-.002},[heel-.03,ay-.01,-B.hz-.08,toe+.03,ay+.06,B.hz+.08],.0065,o.sole??'#e9e6de',{rough:.7});
 add('shoes',(x,y,z)=>{const Y=y-ay-.022,az=Math.abs(z),t=(x-heel)/(toe-heel),top=mix(.095,.034,ss(.25,.82,t));let d=smax(plan(x,az,-.003)+Math.max(0,Y)*.28,Y-top+ (az-B.hz)**2*9,.03);d=Math.max(d,-Y-.004);d=smin(d,cap(x,y,az,[-.006,ay+.06,B.hz],[-.004,ay+.125,B.hz],.043*k,.043*k),.03);d=Math.max(d,Y-.105);return d+.0016*Math.sin(x*190)*ss(.3,.45,t)*ss(.8,.6,t)*ss(.022,.01,Math.abs(az-B.hz))},[heel-.03,ay+.01,-B.hz-.09,toe+.03,ay+.15,B.hz+.09],.0075,o.shoe,{rough:.65});
 // Gloves
 const q=B.arm(1),W=len.upper+len.fore*.72,hs=k*(1+.07*m-.1*woman+.03*f),at=(u,s,n)=>[n,q.A[1]+q.a[1]*(W+u)+q.s[1]*s,q.A[2]+q.a[2]*(W+u)+q.s[2]*s];
 const Fg=[-1.5,-.5,.5,1.5].map((i,j)=>{const L=[.052,.063,.066,.056][j]*hs,x=i*.0185*hs;return[at(.082*hs,-.004,x),at(.082*hs+L*.55,-.013,x*1.03),at(.082*hs+L*.85,-.036*hs,x*1.02)]});
 const Th=[at(.02*hs,-.008,.03*hs),at(.062*hs,-.018,.055*hs),at(.095*hs,-.03,.054*hs)];
 add('gloves',(x,y,z)=>{const az=Math.abs(z),dy=y-q.A[1],dz=az-q.A[2],u=dy*q.a[1]+dz*q.a[2]-W,s=dy*q.s[1]+dz*q.s[2];if(u<-.09)return .1;
   let d=ell(u,s,x,.045*hs,-.002,0,.062*hs,.019*hs,.044*hs);d=smin(d,ell(u,s,x,-.012,0,0,.05,.024*hs,.031*hs),.03);
   for(const g of Fg){d=smin(d,Math.min(cap(x,y,az,g[0],g[1],.0105*hs,.0098*hs),cap(x,y,az,g[1],g[2],.0098*hs,.0088*hs)),.007)}
   d=smin(d,Math.min(cap(x,y,az,Th[0],Th[1],.0145*hs,.012*hs),cap(x,y,az,Th[1],Th[2],.012*hs,.0095*hs)),.012);return Math.max(d,-u-.045)},[-.09,at(.18*hs,0,0)[1]-.03,-at(.18*hs,0,0)[2]-.04,.09,at(-.05,0,0)[1]+.05,at(.18*hs,0,0)[2]+.04],.0058,o.glove,{rough:.7,mirror:1});
 // Head: y from the top of the trunk
 const{hk,face:y0}=B,jw=woman?Math.min(.3,o.jaw??1):o.jaw??1,ff=Math.min(1.6,f);
 const head=(x,y,z)=>{const X=x/hk-.012,Y=(y-y0)/hk,Z=Math.abs(z)/hk;let d=ell(X,Y,Z,-.012,.172,0,.099,.092,.076);
   d=smin(d,ell(X,Y,Z,.028,.118,0,.06,.072,.054+.006*ff),.05);d=smin(d,ell(X,Y,Z,.045,.072,0,.036+.006*jw,.024+.004*jw,.026+.013*jw+.008*ff),.035);  // face, chin
   d=smin(d,ell(X,Y,Z,.004,.092,.044+.006*jw,.036,.028,.014+.005*jw+.007*ff),.03);                                                     // corner of the jaw
   if(ff>.3)d=smin(d,ell(X,Y,Z,.028,.055,0,.045,.022*ff,.045),.03);                                                                       // double chin
   d=smin(d,ell(X,Y,Z,.07,.118,.03,.018,.017,.018+.003*ff),.025);                                                                        // cheeks
   d=smin(d,cap(X,Y,Z,[.083,.158,0],[.108,.12,0],.007,.0125),.014);d=smin(d,ell(X,Y,Z,.096,.115,.009,.011,.008,.009),.008);               // nose
   d=smin(d,ell(X,Y,Z,.082,.093,0,.012,.006,.021),.008);d=smin(d,ell(X,Y,Z,.081,.083,0,.011,.006,.018),.007);                            // lips
   d=smin(d,ell(X,Y,Z,.079,.163,.026,.012,.008,.024),.014);d=smax(d,-ell(X,Y,Z,.094,.146,.031,.018,.011,.017),.012);                      // brow, eyes
   d=smin(d,ell(X,Y,Z,-.012,.136,.079,.018,.03,.009),.008);return d*hk};
 // Full motorcycle gear: helmet, plates and boots, all laid over the suit
 function gear(){
  const mid=Math.max(0,ease),skin=(x,y,z)=>y<.22?smin(P.trunk(x,y,z),P.leg(x,y,z)+.03*ss(.05,.22,y),.04*k):P.trunk(x,y,z),plate=(d,t,...cuts)=>{let r=Math.max(d-t,-(d-t+.034));for(const c of cuts)r=smax(r,c,.008);return r};
  const shell=(X,Y,Z)=>{let d=ell(X,Y,Z,-.006,.168,0,.142,.13,.118);d=smin(d,ell(X,Y,Z,.052,.088,0,.098,.06,.08),.05);d=smin(d,ell(X,Y,Z,-.01,.09,0,.115,.075,.098),.05);return d},eye=(X,Y,Z)=>Math.max(Math.abs(Y-.153-.10*Math.max(0,.05-X))-.036,.028-X);
  const big=[-.2*hk,y0-.03,-.17*hk,.22*hk,y0+.34*hk,.17*hk],at=f=>(x,y,z)=>f(x/hk-.012,(y-y0)/hk,Math.abs(z)/hk,z/hk)*hk;
  add('helmet',at((X,Y,Z)=>{let d=shell(X,Y,Z);d=smax(d,.032-Y+.10*Math.max(0,-X),.012);d=smax(d,-eye(X,Y,Z),.008);return d}),big,.0074,o.helmet,{rough:.28,hard:'head'});
  add('visor',at((X,Y,Z)=>smax(shell(X,Y,Z)+.004,eye(X,Y,Z)-.005,.004)),big,.0074,'#0d1217',{rough:.06,hard:'head'});
  add('flash',at((X,Y,Z)=>{const d=shell(X,Y,Z);return Math.max(d-.0045,-(d+.014),Math.abs(Z-.036)-.011,.12-Y,X-.085)}),big,.0062,o.accent,{rough:.4,hard:'head'});
  add('collar',(x,y,z)=>smax(Math.max(P.trunk(x,y,z)-.022,-(P.trunk(x,y,z)-.004)),Math.abs(y-len.torso*1.05+x*.3)-.022,.012),[-.17,len.torso*.9,-.17,.17,len.torso*1.25,.17],.0095,o.plate,{rough:.8,hard:'neck'});
  const T=len.torso,w=B.sz/.183;
  add('chest',(x,y,z)=>{const d=P.trunk(x,y,z)-mid,az=Math.abs(z);return plate(d,.025,.0-x,(Math.hypot(az/(.15*w),(y-.65*T)/(.27*T))-1)*.15,.005-az)+.0015*Math.sin(y*85)},[-.04,.3*T,-.2*w,.3+.12*f,T,.2*w],.0095,o.plate,{rough:.5,on:'top'});
  add('spine',(x,y,z)=>{const d=skin(x,y,z)-mid,az=Math.abs(z);return plate(d,.028+.004*Math.sin(y*80),x+.02,Math.hypot(az/(.105*w),Math.max(0,Math.abs(y-.52*T)-.3*T)/.07)*.1-.1)},[-.32-.05*f,.04*T,-.17*w,0,T,.17*w],.0095,o.plate,{rough:.5,on:'top'});
  const q=B.arm(1),E=[0,1,2].map(i=>q.A[i]+q.a[i]*len.upper),r=(.086+.012*m+.01*f)*k,both=(x,y,z)=>smin(P.trunk(x,y,z),P.arm(x,y,z),.05*k)-mid;
  add('shoulders',(x,y,z)=>{const az=Math.abs(z);return plate(both(x,y,z),.024,Math.hypot(x,y-q.A[1]-.012,az-q.A[2]-.045)-r)},[-.14*k-.03,q.A[1]-.12*k,-q.A[2]-.2*k,.14*k+.03,q.A[1]+.14*k,q.A[2]+.2*k],.0095,o.plate,{rough:.5,on:'arms'});
  add('elbows',(x,y,z)=>{const az=Math.abs(z);return plate(P.arm(x,y,z)-mid,.024,Math.hypot((x+.03)*.9,(y-E[1])*.8,(az-E[2])*.8)-.066*k,x-.012)},[-.15,E[1]-.11,-E[2]-.12,.05,E[1]+.11,E[2]+.12],.0085,o.plate,{rough:.5,on:'arms'});
  add('cuffs',(x,y,z)=>{const u=P.along(x,y,z)-len.upper-len.fore*.63;return plate(P.arm(x,y,z)-mid,.016,Math.abs(u)-.03)},[-.11,E[1]-.3,-E[2]-.32,.11,E[1]+.03,E[2]+.32],.0085,o.accent,{rough:.6,on:'arms'});
  const leg=(x,y,z)=>P.leg(x,y,z)-lx,kx=sample(B.L.shin,1)[1]+lx;
  add('hips',(x,y,z)=>{const az=Math.abs(z);return plate(smin(P.trunk(x,y,z)-.004,leg(x,y,z),.03*k),.017,Math.hypot(x/.075,(y+.07)/.085)*.08-.08,B.hz+.03-az)},[-.12,-.2,-.32-.06*f,.13,.06,.32+.06*f],.0095,o.plate,{rough:.5,on:'trousers'});
  add('shins',(x,y,z)=>{const az=Math.abs(z);return plate(leg(x,y,z),.019,Math.abs(y+LT+len.shin*.45)-len.shin*.27,Math.abs(az-B.hz)-.047*k,.0-x)+.001*Math.sin(y*120)},[-.03,-LL+.05,-B.hz-.1,.17+.03*f,-LT-.03,B.hz+.1],.0085,o.plate,{rough:.5});
  add('boots',(x,y,z)=>{const d=leg(x,y,z);return smax(smax(d-.012,y+LL-.27*k,.012),-LL+.012-y,.01)+.0018*Math.sin(y*150)*ss(.01,.03,x)},[-.15,-LL,-B.hz-.13,.15,-LL+.3*k,B.hz+.13],.0085,o.shoe,{rough:.55});
  add('straps',(x,y,z)=>{const u=Math.min(Math.abs(y+LL-.1*k),Math.abs(y+LL-.18*k));return Math.max(plate(leg(x,y,z),.019,u-.011),-.02-x)},[-.05,-LL+.03,-B.hz-.13,.16,-LL+.24*k,B.hz+.13],.0085,o.plate,{rough:.4});
 }
 const hb=[-.13*hk,y0+.02,-.12*hk,.15*hk,y0+.29*hk,.12*hk];
 if(o.moto)gear();else{
 add('head',head,hb,.0062,o.skin,{rough:.5,hard:'head'});
 add('helmet',(x,y,z)=>{const X=x/hk-.012,Y=(y-y0)/hk,Z=z/hk,az=Math.abs(Z);let d=ell(X,Y,az,-.014,.178,0,.127,.112,.101);d=Math.abs(d+.011)-.011;d=smax(d,.166-Y+.32*(-X)*(X<0?.42:-.1)-.03*ss(.0,-.09,X)+0*az,.008);
   for(const u of[-.052,0,.052])d=smax(d,-(ell(X,Y,Z,.006,.272,u,.07,.026,.0085)),.006);
   d=smin(d,Math.max(ell(X,Y,az,.092,.182,0,.058,.013,.078),.05-X),.012);return d*hk},[-.17*hk,y0+.09,-.13*hk,.18*hk,y0+.32*hk,.13*hk],.0072,o.helmet,{rough:.3,hard:'head'});
 add('straps',(x,y,z)=>{const X=x/hk-.012,Y=(y-y0)/hk,Z=Math.abs(z)/hk;return Math.max(head(x,y,z)/hk-.004,Math.min(Math.abs(X-.018+.25*(Y-.06))-.0065,Math.abs(X+.03+.55*(Y-.1)-.02)-.005),Y-.19,.045-Y,.03-Z-(Y<.075?1:0))*hk},hb,.0055,'#22262b',{rough:.8,hard:'head'});
 add('glasses',(x,y,z)=>{const X=x/hk-.012,Y=(y-y0)/hk,Z=Math.abs(z)/hk;let d=ell(X,Y,Z,-.004,.15,0,.107,.3,.0835);d=Math.abs(d)-.0035;const h=mix(.0195,.007,ss(.045,-.01,X))-.007*ss(.012,0,Z);d=smax(d,Math.abs(Y-.15)-h,.004);return Math.max(d,-X-.012)*hk},hb,.005,o.glass??'#1a1f26',{rough:.12,hard:'head'});
 if(o.beard)add('beard',(x,y,z)=>{const X=x/hk-.012,Y=(y-y0)/hk,Z=Math.abs(z)/hk;return o.beard=='moustache'?ell(X,Y,Z,.094-.35*Z,.1025-.2*Z,.013,.013,.009,.027)*hk+.0012*Math.sin(z*900):Math.max(head(x,y,z)/hk-.0045-.0012*Math.sin(X*400)*Math.sin(Y*300),Y-.105-.6*Math.max(0,.03-X),Y>.0775&&Y<.099&&Z<.024?.01:-1,-.005-X)*hk},hb,.0055,o.hair,{rough:.95,hard:'head'});
 if(o.hair)add('hair',(x,y,z)=>{const X=x/hk-.012,Y=(y-y0)/hk,Z=Math.abs(z)/hk;let d=Math.max(ell(X,Y,Z,-.02,.165,0,.101,.097,.081)-.002,X-.012-.4*(Y-.15),(woman?.07:.1)-Y);if(woman){d=smin(d,cap(X,Y,Z,[-.108,.13,0],[-.15,.1,0],.02,.026),.02);d=smin(d,cap(X,Y,Z,[-.15,.1,0],[-.165,-.03,0],.027,.011),.02)}return d*hk+.0014*Math.sin(z*420+x*160)},[-.22*hk,y0-.07,-.12*hk,.08*hk,y0+.29*hk,.12*hk],.0066,o.hair,{rough:.75,hard:'head'});
 }
 // Pads on the knees and wrists
 if(o.pads)add('knees',(x,y,z)=>{const az=Math.abs(z),Y=(y+LT+.008)/k;const kx=sample(B.L.shin,1)[1]+lx;let d=smax(P.leg(x,y,z)-lx-.013,Math.hypot(Y*.92,(az-B.hz)/k*1.15)-.085,.014);d=smax(d,.004-x,.01);return smin(d,ell(x,y,az,kx+.002,-LT-.004,B.hz,.022,.05*k,.04*k),.008)},[-.02,-LT-.13,-B.hz-.12,.2+.03*f,-LT+.12,B.hz+.12],.0085,o.pads,{rough:.45});
 if(o.pack)add('pack',(x,y,z)=>{const c=[-(sample(B.L.trunk,.6)[2]+.045),len.torso*.56];const X=Math.abs(x-c[0]-.02*Math.sin((y-c[1])*6)+.1*Math.max(0,y-c[1]))-.036,Y=Math.abs(y-c[1])-.145*k,Z=Math.abs(z)-.095*k;return Math.hypot(Math.max(X,0),Math.max(Y,0),Math.max(Z,0))+Math.min(0,Math.max(X,Y,Z))-.03+.003*noise(x*20,y*16,z*14)},[-.42,-.03,-.19,.02,len.torso*.95,.19],.011,o.pack,{rough:.85,hard:'chest'});
 return{list:out,P}}

export const BONES=['pelvis','belly','chest','neck','head'],SIDE=['hipJ','thigh','kneeJ','shin','foot','shoulderJ','upper','elbowJ','fore','hand'];
export const bone=(n,s=-1)=>s<0?BONES.indexOf(n):5+s*SIDE.length+SIDE.indexOf(n);
export const WHEEL=25,CHASSIS=26,COUNT=27;
/** Which bones carry a point: pairs of bone and weight. */
export function weights(B,P,p,name,hard){const[x,y,z]=p,s=z>0?1:0,{len,k}=B,out=new Map(),put=(b,w)=>{if(w>.004)out.set(b,(out.get(b)??0)+w)};
 if(hard){put(BONES.indexOf(hard=='neck'?'neck':hard),1);if(hard=='neck'){out.clear();const a=len.torso*.9,b=B.nape,t=ss(a,mix(a,b,.62),y),h=ss(mix(a,b,.55),b+.03*k,y);put(2,1-t);put(3,t*(1-h));put(4,t*h)}return out}
 const chain=(c,W,lower,mid,upper,w)=>{const t=clamp(c/W,-1,1),a=ss(-1,0,t),b=ss(0,1,t);put(lower,w*(1-a));put(mid,w*(a-b));put(upper,w*b)};
 const trunkW=w=>{const t=y/len.torso,a=ss(.1,.42,t),b=ss(.4,.72,t),c=ss(.94,1.1,t);put(0,w*(1-a));put(1,w*(a-b));put(2,w*(b-c));put(3,w*c)};
 let arm=0;const q=P.along(x,y,z);
 if(['arms','gloves'].includes(name))arm=1;else if(name=='top'||name=='bare'){const dT=P.trunk(x,y,z),dA=P.arm(x,y,z);arm=ss(-.045,.03,dT-dA)*ss(-.03,.06,q)}
 if(arm>0){if(q<len.upper*.55){const t=ss(-.05*k,.1*k,q);if(name=='arms'){put(bone('shoulderJ',s),1-t);put(bone('upper',s),t)}else{put(bone('shoulderJ',s),arm*(1-t));put(bone('upper',s),arm*t)}}
  else if(q<len.upper+len.fore*.5)chain(len.upper-q,.075*k,bone('fore',s),bone('elbowJ',s),bone('upper',s),arm);
  else{const h=ss(len.upper+len.fore*.64,len.upper+len.fore*.74,q);put(bone('fore',s),arm*(1-h));put(bone('hand',s),arm*h)}}
 if(arm<1){const w=1-arm;if(name=='bare'||y>.075){trunkW(w)}else{
   const c=y+.02,t=ss(-.13*k,.075,c); // thigh .. hips
   const rw=.001+.03*ss(-.17,-.07,y),r=ss(-rw,rw,z),sides=y>-.2?[[1,r],[0,1-r]]:[[s,1]];
   if(y>-len.thigh*.6)for(const[q,u]of sides){const a=clamp(t*2,0,1),b=clamp(t*2-1,0,1);put(bone('thigh',q),w*u*(1-a));put(bone('hipJ',q),w*u*(a-b));if(b>0)put(0,w*u*b)}
   else if(['shoes','soles'].includes(name))put(bone('foot',s),w);
   else if(y>-len.thigh-len.shin*.6)chain(y+len.thigh,.075*k,bone('shin',s),bone('kneeJ',s),bone('thigh',s),w);
   else put(bone('shin',s),w)}}
 return out}

/** Surface nets. */
// How coarse each mesh is, against the finest that makes sense. Smooth parts stand more than thin or sharp ones.
const COARSE={top:1.5,trousers:1.7,arms:1.8,bare:1.7,calves:1.9,neck:1.7,head:1.35,helmet:1.45,hair:1.5,gloves:1.25,shoes:1.5,soles:1.4,knees:1.5,pack:1.9,belt:1.2,boots:1.6,chest:1.5,spine:1.5,shoulders:1.6,elbows:1.6,hips:1.6,shins:1.5,collar:1.4,cuffs:1.4,visor:1.3};
export const stepOf=(q,fine)=>q.step*(fine?1:COARSE[q.name]??1);
export function mesh(sdf,box,h){const n=[0,1,2].map(i=>Math.ceil((box[i+3]-box[i])/h)+2),[nx,ny,nz]=n,D=new Float32Array(nx*ny*nz),id=(i,j,l)=>i+nx*(j+ny*l),S=5;
 // Blocks that the surface cannot touch are filled with one value
 for(let l=0;l<nz;l+=S)for(let j=0;j<ny;j+=S)for(let i=0;i<nx;i+=S){const m=sdf(box[0]+(i+2)*h,box[1]+(j+2)*h,box[2]+(l+2)*h),far=Math.abs(m)>S*h*1.35+.006,l1=Math.min(nz,l+S),j1=Math.min(ny,j+S),i1=Math.min(nx,i+S);
  for(let c=l;c<l1;c++)for(let b=j;b<j1;b++)for(let a=i;a<i1;a++)D[id(a,b,c)]=far?m:sdf(box[0]+a*h,box[1]+b*h,box[2]+c*h)}
 const V=new Int32Array(nx*ny*nz).fill(-1),pos=[],tri=[];
 for(let l=0;l<nz-1;l++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let c=0,X=0,Y=0,Z=0;const at=(a,b,q)=>D[id(i+a,j+b,l+q)];
  for(let e=0;e<12;e++){const ax=e>>2,u=e&1,v=(e>>1)&1,A=ax==0?[0,u,v]:ax==1?[u,0,v]:[u,v,0],Bq=[...A];Bq[ax]=1;const a=at(...A),b=at(...Bq);if((a<0)===(b<0))continue;const t=a/(a-b);c++;X+=A[0]+(ax==0?t:0);Y+=A[1]+(ax==1?t:0);Z+=A[2]+(ax==2?t:0)}
  if(c){V[id(i,j,l)]=pos.length/3;pos.push(box[0]+(i+X/c)*h,box[1]+(j+Y/c)*h,box[2]+(l+Z/c)*h)}}
 const quad=(a,b,c,d,f)=>{if(a<0||b<0||c<0||d<0)return;f?tri.push(a,b,c,a,c,d):tri.push(a,c,b,a,d,c)};
 for(let l=1;l<nz-1;l++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const a=D[id(i,j,l)]<0;
  if(a!==D[id(i+1,j,l)]<0)quad(V[id(i,j-1,l-1)],V[id(i,j,l-1)],V[id(i,j,l)],V[id(i,j-1,l)],a);
  if(a!==D[id(i,j+1,l)]<0)quad(V[id(i-1,j,l-1)],V[id(i-1,j,l)],V[id(i,j,l)],V[id(i,j,l-1)],a);
  if(a!==D[id(i,j,l+1)]<0)quad(V[id(i-1,j-1,l)],V[id(i,j-1,l)],V[id(i,j,l)],V[id(i-1,j,l)],a)}
 const nor=new Float32Array(pos.length),e=h*.5;for(let i=0;i<pos.length;i+=3){const[x,y,z]=[pos[i],pos[i+1],pos[i+2]],a=sdf(x+e,y,z)-sdf(x-e,y,z),b=sdf(x,y+e,z)-sdf(x,y-e,z),c=sdf(x,y,z+e)-sdf(x,y,z-e),L=Math.hypot(a,b,c)||1;nor[i]=a/L;nor[i+1]=b/L;nor[i+2]=c/L}
 return{pos,nor,tri}}
