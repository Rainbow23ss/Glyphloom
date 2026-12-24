/* Reads videos, animated pictures and music. Everything stays on this computer. */
const CLIP={side:200,max:240};
/* → {dur,w,h,at(t) → something drawable, close()} or null when the picture has a single frame */
async function openClip(file){
 if(/^image\//.test(file.type)){const d=new ImageDecoder({data:await file.arrayBuffer(),type:file.type});await d.tracks.ready;await d.completed;const n=Math.min(600,d.tracks.selectedTrack.frameCount);if(n<2)return null;
  const fr=[];let t=0,w,h;for(let i=0;i<n;i++){const {image:m}=await d.decode({frameIndex:i});w=m.displayWidth;h=m.displayHeight;const k=Math.min(1,CLIP.side/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));c.getContext('2d').drawImage(m,0,0,c.width,c.height);const s=(m.duration||0)/1e6;fr.push({t,c});t+=s<.015?.1:s;m.close()}
  d.close();return {dur:t,w,h,at:async x=>{let i=fr.length-1;while(i&&fr[i].t>x+1e-4)i--;return fr[i].c},close(){}}}
 const v=document.createElement('video'),u=URL.createObjectURL(file),once=(n,ms)=>new Promise((ok,no)=>{const e=setTimeout(()=>no(Error('timeout')),ms);v.addEventListener(n,()=>{clearTimeout(e);ok()},{once:true});v.addEventListener('error',()=>{clearTimeout(e);no(Error('format'))},{once:true})});
 v.muted=true;v.preload='auto';v.playsInline=true;v.src=u;await once('loadeddata',15000);
 const go=async t=>{if(Math.abs(v.currentTime-t)<.002)return v;const p=once('seeked',8000);v.currentTime=t;await p;return v};
 if(!Number.isFinite(v.duration)){await go(1e7);await go(0)}
 if(!v.videoWidth)throw Error('format');
 return {dur:v.duration,w:v.videoWidth,h:v.videoHeight,at:t=>go(Math.min(Math.max(0,v.duration-.02),t)),close(){v.removeAttribute('src');v.load();URL.revokeObjectURL(u)}}}
/* All chosen frames side by side in one picture → layer fields, or null when stopped */
async function clipSheet(s,from,len,fps,tick){const n=Math.max(1,Math.min(CLIP.max,Math.round(len*fps))),k=Math.min(1,CLIP.side/Math.max(s.w,s.h)),fw=Math.max(8,Math.round(s.w*k)),fh=Math.max(8,Math.round(s.h*k)),fc=Math.min(n,Math.floor(4000/fw)),c=document.createElement('canvas');c.width=fw*fc;c.height=fh*Math.ceil(n/fc);const x=c.getContext('2d');
 for(let i=0;i<n;i++){x.drawImage(await s.at(from+i/fps),i%fc*fw,Math.floor(i/fc)*fh,fw,fh);if(tick(i/n)===false)return null}
 return {src:c.toDataURL('image/webp',.75),n,cf:fps,fw,fh,fc}}

/* Music → 16 loudness bands, 30 times a second, written as text for the drawing engine */
async function hearMusic(buf){const a=await new OfflineAudioContext(1,1,22050).decodeAudioData(buf),N=1024,n=Math.max(1,Math.floor(a.duration*30)),x=new Float32Array(a.length);for(let c=0;c<a.numberOfChannels;c++){const d=a.getChannelData(c);for(let i=0;i<x.length;i++)x[i]+=d[i]/a.numberOfChannels}
 const win=Float32Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N)),re=new Float32Array(N),im=new Float32Array(N),edge=Array.from({length:17},(_,i)=>Math.round(40*Math.pow(225,i/16)/(22050/N)));for(let i=1;i<17;i++)edge[i]=Math.max(edge[i],edge[i-1]+1);
 const v=new Float32Array(n*16);
 for(let f=0;f<n;f++){const o=Math.round(f*735)-N/2;for(let i=0;i<N;i++){re[i]=(x[o+i]||0)*win[i];im[i]=0}fft(re,im);
  for(let b=0;b<16;b++){let m=0;for(let k=edge[b];k<edge[b+1]&&k<N/2;k++)m=Math.max(m,re[k]*re[k]+im[k]*im[k]);v[f*16+b]=Math.max(Math.sqrt(m),f?v[(f-1)*16+b]*.86:0)}
  if(f%600===599)await new Promise(r=>setTimeout(r))}
 const top=[];for(let b=0;b<16;b++){const s=[];for(let f=0;f<n;f+=3)s.push(v[f*16+b]);s.sort((p,q)=>p-q);top.push(s[Math.floor((s.length-1)*.97)])}const loud=Math.max(...top,1e-6);
 let d='';for(let i=0;i<v.length;i++)d+=String.fromCharCode(40+Math.round(80*Math.min(1,Math.pow(v[i]/Math.max(top[i&15],loud*.02),.8))));return {d,dur:a.duration}}
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let l=2;l<=n;l<<=1){const a=-2*Math.PI/l,wr=Math.cos(a),wi=Math.sin(a),h=l>>1;for(let i=0;i<n;i+=l){let cr=1,ci=0;for(let k=i;k<i+h;k++){const p=k+h,tr=re[p]*cr-im[p]*ci,ti=re[p]*ci+im[p]*cr;re[p]=re[k]-tr;im[p]=im[k]-ti;re[k]+=tr;im[k]+=ti;const q=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=q}}}}
