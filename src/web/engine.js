/* ===== Drawing engine =====
   Also embedded as-is in exported web pages, so it must not depend on anything outside this function. */
function makeEngine(){
const {sin,cos,abs,sqrt,floor,min,max,PI,exp,atan2,hypot,pow}=Math,TAU=PI*2,c01=v=>v<0?0:v>1?1:v;
const hash=(a,b)=>{const s=sin(a*127.1+b*311.7)*43758.5453;return s-floor(s)};
const noise=(x,y)=>{const i=floor(x),j=floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);
 return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b};
const mod=(a,b)=>((a%b)+b)%b;
/* Sound: 16 bands, 30 steps a second, as text (one character per value), or {v} with the levels of this moment. Without music the bands idle gently. */
let SND=null;const band=(i,t)=>{if(!SND)return .3+.22*sin(t*2.1+i*1.7)+.16*sin(t*3.7+i*.9);if(SND.v)return SND.v[min(15,max(0,i|0))]/80;const n=SND.d.length/16;return (SND.d.charCodeAt((floor(mod(t,n/30)*30)%n)*16+min(15,max(0,i|0)))-40)/80};
const hear=(w,t)=>{if(!SND)return 0;const [a,b]=w==='bass'?[0,4]:w==='mid'?[4,10]:[10,16];let s=0;for(let i=a;i<b;i++)s+=band(i,t);return pow(s/(b-a),1.4)};
const wrap=a=>{a=(a+PI)%TAU;return (a<0?a+TAU:a)-PI};
const rgb=(r,g,b)=>(255<<24|b<<16|g<<8|r)>>>0;
const dim=(c,k)=>k>=1?c:rgb((c&255)*k,(c>>8&255)*k,(c>>16&255)*k);
const FUZZ="'`,\"";
/* Set by a layer for the current cell. gC: own character, gH: palette position, gL: light, gR: ready colour */
let gC=null,gH=-1,gL=-1,gR=null,cc=0,cr=0;
const put=(b,c,h,l)=>{gC=c;gH=h;gL=l;return b};
/* Shaded ellipse, used by the animals */
let Q=0;
function E(x,y,ex,ey,rx,ry,r,fl){let dx=x-ex,dy=y-ey;if(r){const c=cos(r),s=sin(r),t=dx*c+dy*s;dy=-dx*s+dy*c;dx=t}
 const u=dx/rx,v=dy/ry;let q=sqrt(u*u+v*v);if(fl)q+=fl*sin(atan2(v,u)*15+ex*31);if(q>=1)return -1;Q=q;return c01((.62-.26*u-.36*v)*(1-q*q*q*.4))}
const seg=(x,y,ax,ay,bx,by)=>{const vx=bx-ax,vy=by-ay,k=c01(((x-ax)*vx+(y-ay)*vy)/(vx*vx+vy*vy));return hypot(x-ax-vx*k,y-ay-vy*k)};
const rot3=(t,a,b)=>{const ca=cos(t*a),sa=sin(t*a),cb=cos(t*b),sb=sin(t*b);
 return (x,y,z)=>{const X=x*ca+z*sa,Z=-x*sa+z*ca;return [X,y*cb-Z*sb,y*sb+Z*cb]}};
const LX=-.45,LY=-.6,LZ=-.66;

/* Photos and video frames: read one picture (or one frame of a sheet) as shaded characters */
function pic(u,v,t,L,P){if(!P)return abs(u)<.9&&abs(v)<.6?put(.5,'?',.5,.6):-1;const k=max(P.w,P.h)/2,i=floor(u*k+P.w/2),j=floor(v*k+P.h/2);if(i<0||j<0||i>=P.w||j>=P.h)return -1;const o=((j+(P.y||0))*(P.W||P.w)+i+(P.x||0))*4,d=P.d;if(!(d[o+3]>=100))return -1;
  let b=(d[o]*.3+d[o+1]*.59+d[o+2]*.11)/255;b=c01((b-.5)*L.con+.5+L.lit);if(L.inv)b=1-b;if(b<L.cut)return -1;if(L.own)gR=rgb(d[o],d[o+1],d[o+2]);gH=b;gL=.4+b*.6;return b}

const T={
/* ---- Backdrops: x spans the scene width, y is -0.5..0.5 ---- */
sky:{n:'Sky',g:0,pal:['#2a0a4a','#c2388f','#ff9a4a'],p:[['cloud','Clouds',0,1,.05,.5],['glow','Glow',.2,1,.05,.6]],
 f(x,y,t,L){const v=y+.5,c=sin(x*3+t*.12+sin(y*14)*1.6)*sin(y*34+1.3);if(c>1-L.cloud*.8)return put(.5,c>.9?'=':'~',v*.9+.15,.6+L.glow*.4);
  gH=v;gL=.25+v*.75*L.glow+.1;return c01(v*v*L.glow+.06*sin(x*20+y*30+t*.4))}},
stars:{n:'Stars',g:0,pal:['#7a6cff','#ff9ed8','#fff3d0'],p:[['many','Count',.05,1,.05,.4],['tw','Twinkle',0,1,.05,.7]],
 f(x,y,t,L){const h=hash(cc,cr);if(h<1-L.many*.07)return 0;const w=1-L.tw*(.5+.5*sin(t*2.2+h*9e3));return w<.2?0:put(w,w>.75?'*':w>.45?'+':'.',hash(cr,cc),w)}},
sea:{n:'Sea',g:0,pal:['#3a1470','#d8468f','#ffb45e'],p:[['hz','Water level',-.4,.45,.01,.12],['wave','Wave size',.3,3,.1,1]],
 f(x,y,t,L,S){const d=(y-L.hz)/(.5-L.hz);if(d<0)return -1;const z=1/(d+.06),s=(.012+d*.05)*L.wave;
  const w=(sin(x/s+t*1.3+z*1.4)+.6*sin(x/(s*2.3)-t*.9+z*.8)+.3*sin(x/(s*.7)+t*2.1-z*2))/3.8+.5;
  let b=.25+w*.5-d*.15,h=.62-d*.5+w*.12,c=' .-~~=^'[min(6,w*7|0)];const g=S.glow;
  if(g){const a=abs(x-g.x),r=g.s*(.45+d*1.2);if(a<r*(.7+.3*sin(y*70+t*3))&&w>.3){const k=1-a/r;b=.6+.4*k;h=.7+.3*k;c=k>.6?'=':w>.6?'~':'-'}}
  if(d<.03&&c===' ')c='_';return put(b,c===' '?'.':c,h,b)}},
rain:{n:'Code rain',g:0,pal:['#4a1280','#ff4f9a','#ffe2c4'],p:[['many','Frequency',.1,1,.05,.7],['len','Trail length',.1,1,.05,.5]],
 f(x,y,t,L){const h=hash(cc,7);if(h>L.many)return 0;const sp=.18+hash(cc,3)*.4,p=((y+.5)-t*sp-h*9)%1.4,q=p>0?p-1.4:p,d=-q/(L.len*.9);
  if(d>1)return 0;const k=1-d;return put(k,'01<>/{}[]=+*#%&$?ABCDEFXYZ'[hash(cc,cr+floor(t*3+h*8))*26|0],d<.06?1:k*.7,.25+k*.75)}},
fire:{n:'Fire',g:0,pal:['#7a0c1c','#ff5a1f','#ffe28a'],p:[['h','Height',.2,1.3,.05,.75],['size','Flame size',.4,2.5,.1,1]],
 f(x,y,t,L){const k=(.5-y)/L.h,s=6/L.size;const n=noise(x*s,y*s*.8+t*2.6)*.6+noise(x*s*2.3+9,y*s*2+t*4.2)*.4;const b=c01((n+.55-k*1.15)*(1.15-k*.4));gH=b;gL=.3+b*.7;return b<.18?0:b}},
plasma:{n:'Colour flow',g:0,pal:['#5a1fb0','#ff3f8e','#ffb13c'],p:[['size','Pattern size',.3,3,.1,1],['full','Fill',.2,1,.05,.8]],
 f(x,y,t,L){const s=8/L.size,v=sin(x*s+t)+sin(y*s*1.2-t*.8)+sin((x+y)*s*.7+t*.6)+sin(hypot(x,y)*s*1.6-t*1.4);const b=v/8+.5;gH=b;gL=.35+b*.65;return c01(b*1.25*L.full)}},
fall:{n:'Falling',g:0,pal:['#ff5c8f','#ffd12e','#59d6ff'],p:[['kind','Kind','sel',['Snow','Rain','Confetti','Hearts'],0,0],['many','Amount',.05,1,.05,.4]],
 f(x,y,t,L){const k=+L.kind;for(let i=0;i<2;i++){const col=floor(cc/2)+(i?.5:0),h=hash(col,i+2),v=(k==1?1.1:.14+.1*i)*(1+h*.6);
   const row=cr-t*v*S0.rows,seedy=floor(row/14),r2=((row%14)+14)%14|0,h2=hash(col*3.1,seedy+i*50);
   if(h2<L.many*.55&&r2===(hash(col,seedy*1.7)*14|0)&&((cc+(k==1?0:(sin(t*1.3+h2*50)>0?1:0)))%2===0)){
    const c=k==1?(i?'|':'/'):k==0?(i?'*':'.'):k==2?'■●▲◆'[h2*997%4|0]:'♥';return put(1,c,k==2||k==3?h2*37%1:.75+h2,.6+.4*(1-i))}}return 0}},
hills:{n:'Mountains',g:0,pal:['#241044','#7b2f86','#ff8f70'],p:[['h','Height',.05,.8,.05,.35],['size','Width',.4,3,.1,1],['mv','Scroll speed',0,1,.05,0]],
 f(x,y,t,L){for(let k=0;k<3;k++){const s=(2+k*1.4)/L.size,X=x+t*L.mv*(.1+k*.12),top=.5-L.h*(1-k*.27)*(.45+.75*noise(X*s+k*20,k*7)+.12*noise(X*s*5,k));
   if(y>top){}else continue;let kk=k;for(let j=k+1;j<3;j++){const s2=(2+j*1.4)/L.size,X2=x+t*L.mv*(.1+j*.12);if(y>.5-L.h*(1-j*.27)*(.45+.75*noise(X2*s2+j*20,j*7)+.12*noise(X2*s2*5,j)))kk=j}
   const e=y-top<.025&&kk===k;return put(.5,e?'^':'.:#'[kk],e?.95:.75-kk*.33,e?.95:.75-kk*.12)}return -1}},
grass:{n:'Grass',g:0,pal:['#23501f','#5f9c34','#c6e06a'],p:[['h','Height',.05,.5,.01,.14],['wind','Wind',0,2,.1,1]],
 f(x,y,t,L){const h=hash(cc,cr),d=(y-.5+L.h)/L.h;if(d<0||h>.35+d)return -1;const s=sin(t*1.5*L.wind+x*9)*L.wind;return put(.6,h<.08&&d<.6?'*':s>.35?'/':s<-.35?'\\':h>.3?'|':',',h<.08&&d<.6?1:h*.9,.5+h*.5)}},
bars:{n:'Sound bars',g:0,pal:['#5a1fb0','#ff3f8e','#ffb13c'],p:[['h','Height',.1,1,.05,.6],['gap','Gap',0,.6,.05,.25],['mid','From the middle','ck',0,0,0]],
 f(x,y,t,L,S){const w=S.cols/S.rows/1.8/2,q=min(.999,abs(x)/w)*16,i=q|0;if(q-i<L.gap)return -1;const v=band(i,t)*L.h,d=L.mid?abs(y)*2:.5-y;if(d>v)return -1;return put(.6,v-d<.035?'=':null,d/L.h,.55+.45*d/v),.35+.6*d/L.h}},
swirl:{n:'Galaxy',g:0,pal:['#3b1a9e','#f04fa0','#ffe9b8'],p:[['arm','Arms',1,8,1,3],['tight','Twist',0,14,.5,6]],
 f(x,y,t,L){const r=hypot(x,y),a=atan2(y,x),b=c01((.5+.5*sin(a*L.arm+Math.log(r+.02)*L.tight-t*1.6))*exp(-r*1.5)*1.5);gH=1-r*1.3;gL=.3+b*.7;return b}},
/* ---- Objects: u,v are roughly -1..1 ---- */
sun:{n:'Sun',g:1,pal:['#ff3f8e','#ff8c3a','#ffe08a'],p:[['str','Stripes',0,1,.05,.6],['halo','Halo',0,1,.05,.6]],
 f(u,v,t,L){const r=hypot(u,v);if(r<.7){const s=((v/.12-t*.35)%1+1)%1;if(v>.05&&s<(v/.7)*L.str)return -1;gH=.95-(v+.7)*.6;gL=1;return r>.63?.75:.99}
  const b=(1-(r-.7)/.3)*L.halo*(.6+.4*sin(atan2(v,u)*12+t));gH=.25;gL=b;return r>1||b<.15?-1:b*.6}},
ring:{n:'Sound ring',g:1,pal:['#6b2bd9','#ff5a8a','#ffcf4a'],p:[['r','Inner size',.15,.7,.05,.4],['spin','Spin speed',0,2,.1,.3]],
 f(u,v,t,L){const r=hypot(u,v);if(r>1||r<L.r-.05)return -1;const a=abs(wrap((atan2(v,u)+t*L.spin)*2))/PI*7.99,d=(r-L.r)/(1-L.r);if(r<L.r)return put(.6,'o',0,.8);if(a%1<.22||d>max(band((a|0)*2,t),band((a|0)*2+1,t)))return -1;gH=d;gL=.6+.4*d;return .4+.55*d}},
moon:{n:'Moon',g:1,pal:['#6a62a8','#d9cff5','#fffbe6'],p:[['ph','Crescent',0,1.4,.05,.55]],
 f(u,v,t,L){const r=hypot(u,v);if(r>.9||hypot(u-L.ph,v+L.ph*.25)<.8&&L.ph>.02)return -1;const n=noise(u*4+3,v*4);gH=.5+.5*(1-n);return .55+.4*(1-n)}},
planet:{n:'Planet',g:1,pal:['#4b1d8f','#ff5f8f','#ffd08a'],p:[['ring','Ring',0,1,1,1]],
 f(u,v,t,L){const a=.38,x=u*cos(a)+v*sin(a),y=-u*sin(a)+v*cos(a),r=hypot(u,v),rr=hypot(x,y*3.6);
  if(L.ring&&rr<1&&rr>.74&&(y>0||r>.58))return put(.6,'=-='[rr*20%3|0],.9,.9);if(r>.58)return -1;const z=sqrt(.3364-r*r),l=c01((-u*.5-v*.6+z*.7)/.58);
  gH=.3+.6*noise(y*9+20,(x+t*.12)*1.5+5);gL=.25+l*.75;return .2+l*.7}},
ball:{n:'Ball',g:1,pal:['#c2185b','#ff9a3c','#fff0c0'],p:[['sq','Pattern',0,12,1,6]],
 f(u,v,t,L){const r2=u*u+v*v;if(r2>.81)return -1;const z=sqrt(.81-r2),l=c01((-u*.45-v*.6+z*.66)/.9),a=atan2(u,z)+t*.8,b=Math.asin(v/.9);
  gH=L.sq?((floor(a/PI*L.sq)+floor(b/PI*L.sq))&1?.9:.15):.6;gL=.25+l*.75;return .12+l*.85}},
cube:{n:'Cube',g:1,pal:['#7a2bd6','#ff4f93','#ffb547'],p:[['rx','Spin speed',0,3,.1,1]],
 pre:(L,t)=>rot3(t*L.rx,.9,.6),
 f(u,v,t,L,R){const o=R(u,v,-3),d=R(0,0,1),h=.56;let n=-1e9,f=1e9,ax=0;for(let i=0;i<3;i++){if(abs(d[i])<1e-6){if(abs(o[i])>h)return -1;continue}let a=(-h-o[i])/d[i],b=(h-o[i])/d[i];if(a>b){const q=a;a=b;b=q}if(a>n){n=a;ax=i}f=min(f,b)}
  if(n>f)return -1;const p=o.map((q,i)=>q+d[i]*n),e=p.filter((q,i)=>i!==ax&&abs(q)>h*.87).length;const l=abs(d[ax]);gH=ax/2;gL=e?1:.35+l*.6;return e?.98:.2+l*.5}},
donut:{n:'Donut',g:1,pal:['#6a22c9','#ff5a9c','#ffd98a'],p:[['fat','Thickness',.1,.4,.02,.27]],
 pre:(L,t)=>rot3(t,.8,1),
 f(u,v,t,L,R){if(u*u+v*v>1)return -1;const o=R(u,v,-1.2),d=R(0,0,1),r=L.fat,m=.92-r;let k=0;for(let i=0;i<26;i++){const x=o[0]+d[0]*k,y=o[1]+d[1]*k,z=o[2]+d[2]*k,q=hypot(x,z)-m,s=hypot(q,y)-r;
   if(s<.015){const w=hypot(x,z)||1,n=[q/r*x/w,y/r,q/r*z/w],lg=R(LX,LY,LZ),l=c01(n[0]*lg[0]+n[1]*lg[1]+n[2]*lg[2]);gH=.15+.85*l;gL=.3+.7*l;return .1+l*.88}k+=s;if(k>2.6)break}return -1}},
heart:{n:'Heart',g:1,pal:['#9c0f48','#ff3f78','#ffc2d1'],p:[['beat','Heartbeat',0,1,.05,.5]],
 f(u,v,t,L){const k=1+L.beat*.16*pow(abs(sin(t*2.6)),6),x=u*1.25/k,y=-(v-.08)*1.25/k+.05,a=x*x+y*y-.62,d=a*a*a-x*x*y*y*y;if(d>0)return -1;const l=c01(.6-u*.35-v*.4);gH=l;gL=.55+l*.45;return d>-.012?.7:.4+l*.6}},
star:{n:'Star',g:1,pal:['#ff6a3c','#ffc23c','#fff6cf'],p:[['pt','Points',3,12,1,5],['in','Sharpness',.2,.9,.05,.45]],
 f(u,v,t,L){const r=hypot(u,v),n=L.pt,a=abs(wrap((atan2(v,u)+PI/2)*n)/n),A=PI/n,ox=1-L.in*0,ix=1-L.in;const px=ix*cos(A),py=ix*sin(A),x=r*cos(a),y=r*sin(a),s=(x-ox)*py-y*(px-ox);if(s>0)return -1;gH=1-r;gL=.6+.4*(1-r);return 1-r*.6}},
flower:{n:'Flower',g:1,pal:['#ffb52e','#ff5f9e','#ffd3ea'],p:[['pt','Petals',3,12,1,6]],
 f(u,v,t,L){const r=hypot(u,v),a=atan2(v,u),R=.55+.42*abs(cos(a*L.pt/2));if(r<.24)return put(.9,'@',0,1);if(r>R)return -1;gH=.4+.6*r/R;gL=.55+.45*r/R;return .35+.5*r/R}},
butter:{n:'Butterfly',g:1,pal:['#6b2bd9','#ff5a8a','#ffcf4a'],p:[['flap','Wing speed',0,3,.1,1]],
 f(u,v,t,L){if(abs(u)<.045&&abs(v)<.42)return put(1,'#',0,.8);if(v<-.4&&v>-.62&&abs(abs(u)-(-v-.4)*.7)<.04)return put(1,u<0?'\\':'/',.9,.8);
  const w=.35+.65*abs(cos(t*4*L.flap)),x=abs(u)/w,a=hypot((x-.5)/.46,(v+.24)/.4),b=hypot((x-.38)/.34,(v-.36)/.33),q=min(a,b);if(q>1)return -1;gH=q>.82?.05:hypot(x-.55,v+.25)<.13||hypot(x-.4,v-.36)<.1?1:.55;gL=.6+.4*w;return q>.82?.9:.55}},
cloud:{n:'Cloud',g:1,pal:['#a78bd0','#f3c6e2','#ffffff'],p:[],
 f(u,v,t){let m=9;for(const [a,b,r] of [[-.55,.12,.36],[-.12,-.1,.46],[.36,-.02,.4],[.68,.18,.28]])m=min(m,hypot(u-a,(v-b)*1.1)/r);if(m>1+.05*sin(u*30+t)||v>.38)return -1;const l=c01(.75-v*.9);gH=l;gL=.6+l*.4;return .25+l*.55}},
tree:{n:'Tree',g:1,pal:['#5b3216','#3f8a3a','#b7dc5e'],p:[['kind','Kind','sel',['Pine','Round','Palm'],0,0],['wind','Wind',0,2,.1,.6]],
 f(u,v,t,L){const s=sin(t*1.3)*.06*L.wind*(1-v)/2,x=u-s;if(+L.kind===2){const q=x-.12*sin(v*2);for(let i=0;i<7;i++){const a=-PI/2+(i-3)*.62,dx=x+.08,dy=v+.52,r=hypot(dx,dy),w=abs(wrap(atan2(dy-r*r*.55,dx)-a));if(r<.85&&w*r<.07*(1.1-r)+.02)return put(.8,i<3?'\\':i>3?'/':'|',.6+r*.4,.9)}return abs(q)<.06&&v>-.5?put(.7,'%',0,.9):-1}
  if(abs(u)<.09&&v>(+L.kind?.2:.68))return put(.7,'|',0,.85);
  if(+L.kind){const r=hypot(x/.72,(v+.32)/.62)+.06*sin(atan2(v+.3,x)*9);if(r>1)return -1;const l=c01(.65-x*.5-(v+.3)*.5);gH=.4+l*.6;gL=.5+l*.5;return .3+l*.6}
  if(v>.7)return -1;const k=(v+1)/1.7*3,f=k%1,w=.12+floor(k)*.16+f*.34;if(k<0||abs(x)>w)return -1;const l=c01(.7-x/w*.4);gH=.35+l*.6*(1-f*.4);gL=.5+l*.5;return .35+l*.5*(1-f*.5)}},
puppy:{n:'Puppy',g:1,pal:['#8a4a14','#eaa03e','#ffedc2'],p:[['tilt','Head tilt',0,35,1,20],['wag','Tail speed',0,3,.1,1],['ton','Tongue out','ck',0,0,1]],
 pre(L,t){const a=L.tilt*PI/180*Math.tanh(sin(t*.8)*2.6),w=sin(t*8*L.wag),tl=[];let x=.32,y=.6,q=-.75+w*.42;for(let k=0;k<16;k++){tl.push([x,y,.1*(1-.03*k)]);q-=.06+w*.025;x+=cos(q)*.042;y+=sin(q)*.042}
  return {a,c:cos(-a),s:sin(-a),tl,w,bl:t%3.7>3.52,to:L.ton?.75+.25*sin(t*8):0}},
 f(u,v,t,L,P){const x=u,y=v;let s;const F=(s,a,b,edge)=>{if(Q>edge)return put(.5,FUZZ[hash(cc,cr)*4|0],a+s*b,.7+s*.3);gH=a+s*b;gL=.65+s*.35;return .4+s*.6};
  const lx=x,ly=y+.1,h=lx*P.c-ly*P.s,k=lx*P.s+ly*P.c-.1;
  if(k<.08&&k>-.95&&abs(h)<.62){const e=abs(h)-.13;
   if(E(e,k,0,-.47,.055,P.bl?.012:.055)>=0){if(P.bl)return put(1,'-',0,.25);if(hypot(h-(h<0?-.13:.13)-.015,k+.49)<.02)return put(1,'o',1,1);return put(1,'@',0,.16)}
   if(E(h,k,0,-.335,.07,.048)>=0)return put(1,'@',0,.16);
   if(P.to&&E(h,k,0,-.19+P.to*.03,.055,.075*P.to)>=0){gR=rgb(242,112,134);return put(1,'%',1,1)}
   if(abs(h)<.09&&abs(k+.255-4*h*h)<.014)return put(1,abs(h)<.015?'v':h<0?'\\':'/',0,.45);
   if((s=E(h,k,0,-.29,.19,.13))>=0)return F(s,.7,.3,2);
   if((s=E(h,k,-.33,-.37,.125,.26,.28-P.a*.65,.04))>=0||(s=E(h,k,.33,-.37,.125,.26,-.28-P.a*.65,.04))>=0)return F(s,.02,.45,.86);
   if((s=E(h,k,0,-.46,.34,.31,0,.025))>=0||(s=E(h,k,0,-.3,.3,.17,0,.03))>=0)return F(s,.28,.6,.9)}
  const X=abs(x);if((s=E(X,y,.152,.905,.12,.072))>=0)return y>.89&&abs(abs(X-.152)-.04)<.009?put(1,"'",0,.5):F(s,.6,.4,2);
  if(X>.06&&X<.23&&y>.36&&y<.88){Q=abs(X-.145)/.085;return Q>.86?put(.6,'|',.3,.6):F(.55-(x>0?.1:0),.35,.55,2)}
  if((s=E(x,y,0,-.06,.25,.15,0,.03))>=0)return F(s,.3,.55,2);if((s=E(x,y,0,.17,.22,.3,0,.06))>=0)return F(s,.62,.36,.88);
  if((s=E(x,y,P.w*.008,.38,.4,.46,0,.025))>=0)return F(s,.22,.6,.9);if((s=E(X,y,.33,.7,.21,.2,0,.03))>=0)return F(s,.2,.6,2);
  for(let i=15;i>=0;i--){const q=P.tl[i],d=hypot(x-q[0],y-q[1]);if(d<q[2]){Q=d/q[2];return F(c01(.6-.4*(y-q[1])/q[2]),.3,.6,.8)}}return -1}},
cat:{n:'Cat',g:1,pal:['#4a3a78','#a58be0','#fff0f6'],p:[['tail','Tail speed',0,3,.1,1],['look','Eye movement',0,1,.05,.7]],
 f(u,v,t,L){let s;const X=abs(u),lk=sin(t*.7)*.045*L.look,bl=t%4.3>4.12;const F=(s,a)=>{gH=a+s*.5;gL=.5+s*.5;return .3+s*.6};
  if(E(X-.17,v,0,-.42,.1,bl?.014:.085)>=0){if(bl)return put(1,'-',0,.4);return abs((u<0?u+.17:u-.17)-lk)<.03?put(1,'|',0,.15):put(1,'O',1,1)}
  if(X<.045&&abs(v+.29)<.03){gR=rgb(255,130,160);return put(1,'v',1,1)}
  if(X>.16&&X<.56&&abs(v+.27-(X-.16)*.12*(v>-.27?1:-1)-(v>-.27?.02:-.02))<.013)return put(1,'-',1,.95);
  const ex=X-.3,ey=v+.75;if(ey>-.2&&ey<.17&&abs(ex-.03)<(ey+.2)*.48){return abs(ex-.03)<(ey+.05)*.35?put(.6,'%',.7,.9):F(.4,.15)}
  if((s=E(u,v,0,-.4,.43,.34))>=0)return (v<-.55&&X<.16&&(X*20|0)%2)?put(.8,'"',0,.6):F(s,.25);
  if((s=E(X,v,.16,.86,.14,.09))>=0)return F(s,.5);if((s=E(u,v,0,.25,.19,.32))>=0)return F(s,.5);if((s=E(u,v,0,.42,.4,.5))>=0)return F(s,.15);
  for(let i=0;i<14;i++){const k=i/13,x=.34+k*.42+sin(t*1.8*L.tail+k*3)*.12*k,y=.8-k*k*.75;if(hypot(u-x,v-y)<.085)return F(.5,.15)}return -1}},
fish:{n:'Fish',g:1,pal:['#e0325c','#ff8a3c','#ffe9a8'],p:[['tail','Tail speed',0,3,.1,1]],
 f(u,v,t,L){const w=sin(t*6*L.tail),y=v+sin(u*3+t*6*L.tail)*.03;if(hypot(u-.52,y+.1)<.07)return put(1,'O',1,1);if(hypot(u-.52,y+.1)<.12)return put(1,'@',0,.3);
  const q=hypot((u-.2)/.68,y/.42);if(q<1){const sc=sin(u*26)*sin(y*26);const l=c01(.65-y);gH=u>.1&&u<.2||u<-.15&&u>-.25?.98:.2+l*.5;gL=.6+l*.4;return put(.5,abs(u-.32)<.02?')':sc>.45?'(':null,gH,gL),.4+l*.5}
  if(u<-.4&&u>-.95&&abs(y-w*.12*(-u-.4))<(-u-.36)*.75)return put(.8,'=',.15-u*.5,.9);if(y<-.3&&y>-.62&&u>-.2&&u<.35+y*.3+.15)return put(.8,'/',.2,.85);return -1}},
bubble:{n:'Bubbles',g:1,pal:['#4aa3ff','#b9a5ff','#ffffff'],p:[['many','Count',1,14,1,7]],
 f(u,v,t,L){for(let i=0;i<L.many;i++){const k=mod(t*(.12+hash(i,1)*.12)+hash(i,2),1),x=(hash(i,3)-.5)*1.5+sin(t*2+i)*.06,y=1-k*2,r=.05+hash(i,4)*.1,d=hypot(u-x,v-y);if(d<r)return put(.8,d>r*.55?'o':d<r*.2?'.':' ',.4+hash(i,5)*.6,1)}return -1}},
hearts:{n:'Floating hearts',g:1,pal:['#ff2f6d','#ff7fa6','#ffd0dc'],p:[['many','Count',1,20,1,9]],
 st(L,t,p,S){for(let i=0;i<L.many;i++){const k=mod(t*(.1+hash(i,1)*.12)+hash(i,2),1);p((hash(i,3)-.5)*2+sin(t*1.7+i)*.1,1-k*2,'♥',hash(i,4),1-k*.6)}}},
birds:{n:'Birds',g:1,pal:['#ff9ec4','#ffe0c8','#ffffff'],p:[['many','Count',1,20,1,7],['fly','Flight speed',0,2,.1,.6]],
 st(L,t,p){for(let i=0;i<L.many;i++){const x=mod(hash(i,1)+t*L.fly*(.04+hash(i,2)*.06),1)*2.6-1.3,y=(hash(i,3)-.5)*1.7+sin(t*.6+i)*.06,f=mod(t*(4+hash(i,4)*4)+i,4)|0;p(x,y,hash(i,5)>.45?['\\v/','-v-','/^\\','-v-'][f]:'v-^-'[f],.6+hash(i,6)*.4,1)}}},
/* ---- Create your own ---- */
draw:{n:'Drawing',g:2,pal:['#ff3f8e','#ffb13c','#7ee0ff'],p:[['wob','Wobble',0,1,.05,.25]],size:1,x:0,y:0,
 f(u,v,t,L,P,S){const w=L.wob*.012;if(w){const q=floor(t*7);u+=(noise(u*9+q*3,v*9)-.5)*w*2;v+=(noise(u*9,v*9+q*5)-.5)*w*2}
  const i=(u*200+240)|0,j=(v*200+240)|0;if(i<0||j<0||i>479||j>479)return -1;const k=P[j*480+i];if(!k)return -1;const c=String.fromCharCode(k&0xffff);return put(1,c,(k>>>16)/100,1)},pre:L=>ink(L)},
text:{n:'Text',g:2,pal:['#ff3f8e','#ff9a3c','#ffe58a'],p:[['txt','Your text','txt',0,0,'HELLO'],['font','Typeface','sel',['Bold','Script','Typewriter'],0,0],['flow','Colour flow',0,2,.1,.6],['wav','Ripple',0,1,.05,0]],size:.42,y:0,
 pre:L=>glyphs(L.txt,+L.font),
 f(u,v,t,L,P){v+=sin(u*4+t*3)*.12*L.wav;const i=((u*P.k+.5)*P.w)|0,j=((v*P.k*P.w/P.h+.5)*P.h)|0;if(i<0||j<0||i>=P.w||j>=P.h||P.d[j*P.w+i]<110)return -1;gH=.5+.5*sin(u*2.2+v-t*L.flow*2);gL=1;return .8+.15*sin(u*9+t)}},
photo:{n:'Photo',g:2,pal:['#5a1fa0','#ff4f93','#ffd08a'],p:[['own','Original colours','ck',0,0,1],['con','Contrast',.3,3,.1,1.2],['lit','Brightness',-.5,.5,.05,0],['cut','Remove dark areas',0,.9,.05,0],['inv','Invert','ck',0,0,0]],size:.45,y:0,
 pre:L=>photo(L.src),
 f:pic},
clip:{n:'Video',g:2,pal:['#5a1fa0','#ff4f93','#ffd08a'],p:[['lp','Playback','sel',['Repeat','Back and forth','Once'],0,0],['own','Original colours','ck',0,0,1],['con','Contrast',.3,3,.1,1.2],['lit','Brightness',-.5,.5,.05,0],['cut','Remove dark areas',0,.9,.05,0],['inv','Invert','ck',0,0,0]],size:.5,y:0,
 pre(L,t){const s=photo(L.src,1);if(!s)return null;const n=L.n,q=floor(t*L.cf),i=+L.lp===2?min(n-1,max(0,q)):+L.lp===1&&n>1?n-1-abs(n-1-mod(q,n*2-2)):mod(q,n);return {w:L.fw,h:L.fh,W:s.w,d:s.d,x:i%L.fc*L.fw,y:floor(i/L.fc)*L.fh}},
 f:pic},
ascii:{n:'ASCII sprite',g:2,pal:['#ff5a8a','#ffc23c','#fff3d0'],p:[['txt','Your characters','area',0,0,'  /\\_/\\\n ( o.o )\n  > ^ <\n---\n  /\\_/\\\n ( -.- )\n  > ^ <'],['fps','Frames per second',.2,10,.2,2]],size:.2,
 st(L,t,p){const f=String(L.txt).split(/\n-{3,}\n/),l=f[mod(floor(t*L.fps),f.length)].split('\n'),w=max(1,...l.map(q=>q.length));l.forEach((s,i)=>p(0,0,s,l.length<2?.5:i/(l.length-1),1,i-(l.length-1)/2,w))}}
};
const MOT={no:'Still',float:'Float',sway:'Sway',tilt:'Rock',spin:'Spin',pulse:'Pulse',jump:'Jump',orbit:'Orbit',cross:'Fly across',rise:'Rise',shake:'Shake'};
const RAMPS={'':'Original','@':'Classic','o':'Soft','b':'Blocks','d':'Dots','1':'01','x':'Custom'};
const RSET={'':" .:-=+*#%@",'@':" .:-=+*#%@",o:" .,:;ox%O0@",b:" ░▒▓█",d:" .·•●",'1':" 01"};

/* Caches */
const bufs=new WeakMap(),inks=new WeakMap(),gls=new Map(),phs=new Map(),luts=new Map();let S0={rows:50};
/* Hand drawing as a 480 x 480 grid. A stroke is a brush line, and may also be a filled outline (f) or
   one of: k 'f' flood fill, 'box' cleared area, 'px' pasted piece. live: still being dragged, redrawn from a saved copy. */
const DN=480;
function ink(L){const K=L.base||L;let c=inks.get(K);const st=L.st||(L.st=[]),n=st.length,m=n?st[n-1].p.length:0,lv=n&&st[n-1].live;
 if(!c||c.n>n||(c.n===n&&c.m>m))inks.set(K,c={n:0,m:0,b:new Int32Array(DN*DN)});else if(c.n===n&&c.m===m&&!lv)return c.b;
 const B=c.b,X=v=>v*200+240;
 for(let i=max(0,c.n-1);i<n;i++){const s=st[i],p=s.p,val=s.e?0:(s.c.charCodeAt(0)|(s.h*100|0)<<16),r=max(2,s.w*200);
  if(s.live){if(c.sv&&c.si===i)B.set(c.sv);else{c.sv=B.slice();c.si=i}}
  if(s.k==='box'){const [x,y,w,h]=p;for(let j=max(0,y);j<min(DN,y+h);j++)B.fill(0,j*DN+max(0,x),j*DN+max(0,min(DN,x+w)));continue}
  if(s.k==='px'){let q=0;const [w]=s.q;for(let a=0;a<s.r.length;a+=2){const v=s.r[a];for(let e=s.r[a+1];e--;q++)if(v){const x=p[0]+q%w,y=p[1]+floor(q/w);if(x>=0&&y>=0&&x<DN&&y<DN)B[y*DN+x]=v}}continue}
  if(s.k==='f'){flood(B,floor(X(p[0])),floor(X(p[1])),val);continue}
  if(s.f){let y0=DN,y1=0;for(let k=1;k<p.length;k+=2){y0=min(y0,X(p[k]));y1=max(y1,X(p[k]))}
   for(let y=max(0,Math.ceil(y0));y<=min(DN-1,y1);y++){const h=[];for(let k=0;k<p.length;k+=2){const g=(k+2)%p.length,ax=X(p[k]),ay=X(p[k+1]),bx=X(p[g]),by=X(p[g+1]);if((ay<=y)!==(by<=y))h.push(ax+(y-ay)/(by-ay)*(bx-ax))}h.sort((a,b)=>a-b);
    for(let k=0;k+1<h.length;k+=2)for(let x=max(0,Math.ceil(h[k]));x<=min(DN-1,h[k+1]);x++)B[y*DN+x]=val}}
  for(let k=(i===c.n-1&&!s.live&&!s.f?max(0,c.m-2):0);k<p.length;k+=2){const x1=p[k],y1=p[k+1],x0=k?p[k-2]:x1,y0=k?p[k-1]:y1,q=max(1,Math.ceil(hypot(x1-x0,y1-y0)*200/max(1,r*.4)));
   for(let j=0;j<=q;j++){const cx=X(x0+(x1-x0)*j/q),cy=X(y0+(y1-y0)*j/q);for(let y=max(0,Math.ceil(cy-r));y<=min(DN-1,cy+r);y++)for(let x=max(0,Math.ceil(cx-r));x<=min(DN-1,cx+r);x++)if((x-cx)*(x-cx)+(y-cy)*(y-cy)<=r*r)B[y*DN+x]=val}}}
 if(!lv)c.sv=null;c.n=n;c.m=m;return B}
function flood(B,x,y,val){if(x<0||y<0||x>=DN||y>=DN)return;const v=B[y*DN+x];if(v===val)return;const q=[x,y];
 while(q.length){y=q.pop();x=q.pop();let a=x;if(B[y*DN+a]!==v)continue;while(a>0&&B[y*DN+a-1]===v)a--;let up=0,dn=0;
  for(;a<DN&&B[y*DN+a]===v;a++){B[y*DN+a]=val;if(y>0){const u=B[(y-1)*DN+a]===v;if(u&&!up)q.push(a,y-1);up=u}if(y<DN-1){const u=B[(y+1)*DN+a]===v;if(u&&!dn)q.push(a,y+1);dn=u}}}}
function glyphs(txt,f){txt=String(txt||' ').slice(0,80);const key=f+txt;let g=gls.get(key);if(g)return g;
 const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true}),ft=['900 90px "Rubik Variable",Rubik,"Arial Black",Impact,sans-serif','italic 700 90px "Segoe Script","Brush Script MT","Snell Roundhand",cursive','700 90px "JetBrains Mono Variable","JetBrains Mono",Consolas,monospace'][f]||'';
 const ls=txt.split('\n');x.font=ft;const w=Math.ceil(max(20,...ls.map(l=>x.measureText(l).width)))+16,h=ls.length*96+16;c.width=w;c.height=h;x.font=ft;x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff';ls.forEach((l,i)=>x.fillText(l,w/2,i*96+60));
 const im=x.getImageData(0,0,w,h).data,d=new Uint8Array(w*h);for(let i=0;i<d.length;i++)d[i]=im[i*4+3];
 /* k: scale from glyph pixels to layer units */
 g={w,h,d,k:.5};if(gls.size>60)gls.clear();gls.set(key,g);return g}
function photo(src,full){if(!src)return null;let p=phs.get(src);if(p)return p.d?p:null;phs.set(src,p={});const im=new Image();im.onload=()=>{const c=document.createElement('canvas'),k=full?1:min(1,220/max(im.width,im.height));p.w=c.width=max(1,im.width*k|0);p.h=c.height=max(1,im.height*k|0);const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,p.w,p.h);p.d=x.getImageData(0,0,p.w,p.h).data};im.src=src;return null}
function lut(pal){const key=pal.join();let l=luts.get(key);if(l)return l;const c=pal.map(h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)||0));l=[];
 for(let i=0;i<40;i++){const q=i/39*(c.length-1),a=min(c.length-2,floor(q)),k=q-a;for(let b=0;b<12;b++){const m=.12+.88*b/11;{const q=[0,1,2].map(j=>(c[a][j]+(c[a+1][j]-c[a][j])*k)*m|0);l.push(rgb(...q))}}}
 if(luts.size>200)luts.clear();luts.set(key,l);return l}

/* Timeline: a keyframe holds the whole pose; e says how the layer arrives at it */
const KP=['x','y','size','rot','op'],EASE=[k=>k*k*(3-2*k),k=>k,k=>k<1?0:1,k=>{const q=k-1;return 1+2.7*q*q*q+1.7*q*q},k=>{const n=7.5625,d=2.75;return k<1/d?n*k*k:k<2/d?n*(k-=1.5/d)*k+.75:k<2.5/d?n*(k-=2.25/d)*k+.9375:n*(k-=2.625/d)*k+.984375}];
function at(L,t){const K=L.keys;if(!K||!K.length||L.base)return L;const o={...L,base:L};let i=0;while(i<K.length&&K[i].t<=t)i++;const a=K[max(0,i-1)],b=K[min(K.length-1,i)],k=a===b?0:EASE[b.e||0](c01((t-a.t)/(b.t-a.t)));for(const p of KP)o[p]=a[p]+(b[p]-a[p])*k;o.size=max(.01,o.size);return o}
const shown=(L,t)=>!L.hide&&max(0,t)>=(L.tin||0)&&(!L.tout||t<L.tout);
/* Where a layer is right now: base position, keyframes, motion, music */
function pose(L,t,asp){L=at(L,t);let x=L.x,y=L.y,s=L.size,r=(L.rot||0)*PI/180;const a=L.amp,w=t*L.rate*2,o=L.off||0;
 switch(L.mot){case'float':y+=sin(w+o)*.1*a;break;case'sway':x+=sin(w+o)*.25*a;break;case'tilt':r+=sin(w+o)*.5*a;break;case'spin':r+=w*.6*(a<0?-1:1);break;case'pulse':s*=1+sin(w*1.4+o)*.25*a;break;
 case'jump':y-=abs(sin(w*1.2+o))*.25*a;break;case'orbit':x+=cos(w+o)*.25*a;y+=sin(w+o)*.18*a;break;case'cross':{const W=asp+s*2.4;x=((x+asp/2+s*1.2+w*.12*a)%W+W)%W-asp/2-s*1.2;break}
 case'rise':{const H=1+s*2.4;y=((y+.5+s*1.2-w*.1*a)%H+H)%H-.5-s*1.2;break}case'shake':x+=(noise(t*9*L.rate,o)-.5)*.06*a;y+=(noise(o,t*9*L.rate)-.5)*.06*a;break}
 if(L.aud){const e=hear(L.aud,t)*(L.aa??1);switch(L.aw){case'size':s*=1+e*.55;break;case'jump':y-=e*.22;break;case'tilt':r+=e*.6*(floor(t*2)&1?1:-1);break;case'shake':x+=(noise(t*22,o)-.5)*.14*e;y+=(noise(o,t*22)-.5)*.14*e;break}}
 return {x,y,s,r}}

function cells(sc,t,cols,rows,asp,o){
 const n=cols*rows,C=new Array(n).fill(' '),K=new Uint32Array(n);const S={cols,rows,glow:null};S0=S;
 const ps=sc.layers.map(L=>{const d=T[L.t];if(!d||!shown(L,t))return null;return d.g?pose(o.still===L.id?{...L,mot:'no',keys:0,aud:''}:L,t,asp):{}});
 sc.layers.forEach((L,i)=>{if(ps[i]&&(L.t==='sun'||L.t==='moon'))S.glow=ps[i]});
 sc.layers.forEach((L,li)=>{const D=T[L.t],P=ps[li];if(!P)return;if(o.still!==L.id)L=at(L,t);const lu=lut(L.pal),rk=L.ramp||'',rs=rk==='x'?' '+(L.own_||'*'):RSET[rk]||RSET[''],own=!rk||L.t==='draw',lt=t*(L.sp??1),op=(L.op??1)*(L.aud&&(L.aw==='light'||!D.g)?c01(1-.8*min(1,L.aa??1)*(1-min(1,hear(L.aud,t)*1.3))):1);if(op<.02)return;
  const col=(h,l)=>lu[(c01(h)*39|0)*12+(c01(l*op)*11.99|0)];
  if(D.st){const s=P.s,put2=(u,v,str,h,l,dr=0,w)=>{const x=P.x+u*s*(L.t==='birds'?1.4:1),y=P.y+v*s;let c0=floor((x+asp/2)/asp*cols-(w||str.length)/2+.5);const r=Math.round((y+.5)*rows+dr-.5);if(r<0||r>=rows)return;
    for(let i=0;i<str.length;i++){const c=c0+i;if(str[i]===' '||c<0||c>=cols)continue;C[r*cols+c]=str[i];K[r*cols+c]=col(h,l)}};D.st(L,lt,put2,S);return}
  const pr=D.pre?D.pre(L,lt):null,full=!D.g;let c0=0,c1=cols-1,r0=0,r1=rows-1,cs=1,sn=0;
  if(!full){const e=P.s*(L.t==='draw'?1.7:L.t==='text'?1.6:1.45);c0=max(0,floor((P.x-e+asp/2)/asp*cols));c1=min(cols-1,Math.ceil((P.x+e+asp/2)/asp*cols));r0=max(0,floor((P.y-e+.5)*rows));r1=min(rows-1,Math.ceil((P.y+e+.5)*rows));cs=cos(-P.r)/P.s;sn=sin(-P.r)/P.s}
  for(let r=r0;r<=r1;r++){const y=(r+.5)/rows-.5;for(let c=c0;c<=c1;c++){const x=((c+.5)/cols-.5)*asp;gC=null;gH=-1;gL=-1;gR=null;cc=c;cr=r;let b;
    if(full)b=D.f(x,y,lt,L,S);else{const dx=x-P.x,dy=y-P.y;let u=dx*cs-dy*sn;const v=dx*sn+dy*cs;if(L.flip)u=-u;b=D.f(u,v,lt,L,pr,S)}
    if(b<0||b!==b)continue;let k=own&&gC!==null?gC:rs[max(full?0:1,min(rs.length-1,c01(b)*rs.length|0))];if(gC===' '||(full&&b===0))k=' ';if(k===' '&&full)continue;
    const i=r*cols+c;C[i]=k;K[i]=gR!==null?dim(gR,op):col(gH<0?b:gH,gL<0?.4+b*.6:gL)}}});
 return {C,K}}

/* o: cols, still (layer id shown without motion), text (return the characters), clear (no background),
   loop {a,d}: dissolve the end of the stretch that starts at a and lasts d into its beginning */
function render(ctx,sc,t,W,H,o={}){
 const cols=max(8,o.cols||sc.cols),cw=W/cols,rows=max(4,Math.round(H/(cw*1.8))),ch=H/rows,asp=W/H,{C,K}=cells(sc,t,cols,rows,asp,o);
 const lo=o.loop||(sc.loop&&sc.dur?{a:0,d:sc.dur}:null);if(lo){const f=min(1.5,lo.d*.25),q=(t-lo.a-lo.d+f)/f;if(q>0){const b=cells(sc,t-lo.d,cols,rows,asp,o);for(let i=0;i<C.length;i++)if(hash(i%cols+.5,floor(i/cols)+.5)<q){C[i]=b.C[i];K[i]=b.K[i]}}}
 /* Fast paint: white glyph mask, tinted by the cell colours in one go, over the background */
 let B=bufs.get(ctx.canvas);if(!B){const m=document.createElement('canvas'),k=document.createElement('canvas');bufs.set(ctx.canvas,B={m,k,x:m.getContext('2d',{willReadFrequently:true}),y:k.getContext('2d',{willReadFrequently:true})})}
 const {m,k,x,y}=B;if(m.width!==W||m.height!==H){m.width=W;m.height=H}else{x.globalCompositeOperation='source-over';x.clearRect(0,0,W,H)}
 if(k.width!==cols||k.height!==rows||!B.im){k.width=cols;k.height=rows;B.im=y.createImageData(cols,rows)}new Uint32Array(B.im.data.buffer).set(K);y.putImageData(B.im,0,0);
 const F='px "JetBrains Mono Variable","JetBrains Mono",ui-monospace,Consolas,Menlo,monospace';x.font='600 100'+F;const fs=cw/(x.measureText('M').width/100);x.font='600 '+fs+F;x.textAlign='left';x.textBaseline='middle';x.fillStyle='#fff';if('textRendering' in x)x.textRendering='geometricPrecision';
 for(let r=0;r<rows;r++){const Y=(r+.5)*ch;let c=0;while(c<cols){let q=C[r*cols+c];if(q===' '){c++;continue}if(q>'~'){x.textAlign='center';x.fillText(q,(c+.5)*cw,Y);x.textAlign='left';c++;continue}
  const c0=c;q='';while(c<cols&&c-c0<10&&C[r*cols+c]<='~')q+=C[r*cols+c++];x.fillText(q,c0*cw,Y)}}
 x.globalCompositeOperation='source-in';x.imageSmoothingEnabled=false;x.drawImage(k,0,0,W,H);
 if(o.clear)ctx.clearRect(0,0,W,H);else{ctx.fillStyle=sc.bg||'#000';ctx.fillRect(0,0,W,H)}ctx.drawImage(m,0,0);
 if(sc.glow){const g=B.g||(B.g=document.createElement('canvas')),gw=max(8,W/6|0),gh=max(8,H/6|0);if(g.width!==gw||g.height!==gh){g.width=gw;g.height=gh;B.z=g.getContext('2d',{willReadFrequently:true})}
  B.z.clearRect(0,0,gw,gh);B.z.filter='blur('+max(1,gw/110)+'px)';B.z.drawImage(m,0,0,gw,gh);ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=min(1,sc.glow);ctx.imageSmoothingEnabled=true;ctx.drawImage(g,0,0,W,H);if(sc.glow>.5){ctx.globalAlpha=sc.glow-.5;ctx.drawImage(g,0,0,W,H)}ctx.restore()}
 if(o.clear)ctx.globalCompositeOperation='destination-out';
 if(sc.scan){ctx.fillStyle='rgba(0,0,0,'+sc.scan*.6+')';const q=max(3,ch/4);for(let Y=0;Y<H;Y+=q)ctx.fillRect(0,Y,W,q*.4)}
 if(sc.vig){const g=ctx.createRadialGradient(W/2,H/2,min(W,H)*.3,W/2,H/2,hypot(W,H)*.52);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,'+sc.vig+')');ctx.fillStyle=g;ctx.fillRect(0,0,W,H)}
 ctx.globalCompositeOperation='source-over';
 if(o.text){const l=[];for(let r=0;r<rows;r++)l.push(C.slice(r*cols,r*cols+cols).join('').trimEnd());return l.join('\n')}}
return {T,MOT,RAMPS,RSET,render,pose,at,shown,ink,sound(e){SND=e||null}}}
