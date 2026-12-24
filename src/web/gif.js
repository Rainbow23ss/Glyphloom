/* Small animated GIF encoder: one shared palette of up to 256 colours, LZW per frame. */
function makeGif(w,h,delay,clear){
 const out=[],b16=v=>out.push(v&255,v>>8&255),str=s=>{for(const c of s)out.push(c.charCodeAt(0))};let map=null,pal=null;const chunks=[];
 const flush=()=>{chunks.push(new Uint8Array(out));out.length=0};
 const key=(d,i)=>(d[i]>>3)<<10|(d[i+1]>>3)<<5|d[i+2]>>3;
 return {
  /* samples: a few frames of RGBA that cover the colours used */
  palette(samples){const n=new Uint32Array(32768),s=[new Float64Array(32768),new Float64Array(32768),new Float64Array(32768)];
   for(const d of samples)for(let i=0;i<d.length;i+=4){if(clear&&d[i+3]<110)continue;const k=key(d,i);n[k]++;s[0][k]+=d[i];s[1][k]+=d[i+1];s[2][k]+=d[i+2]}
   /* median cut, so rare but distinct colours survive */
   const all=[];for(let k=0;k<32768;k++)if(n[k])all.push({n:n[k],c:s.map(q=>q[k]/n[k])});let bx=[all];
   while(bx.length<(clear?255:256)){let best=-1,bs=0,ax=0;bx.forEach((b,i)=>{if(b.length<2)return;for(let a=0;a<3;a++){let lo=255,hi=0,w=0;for(const q of b){lo=Math.min(lo,q.c[a]);hi=Math.max(hi,q.c[a]);w+=q.n}const v=(hi-lo)*Math.pow(w,.25);if(v>bs){bs=v;best=i;ax=a}}});if(best<0)break;const b=bx[best].sort((p,q)=>p.c[ax]-q.c[ax]),m=b.length>>1;bx.splice(best,1,b.slice(0,m),b.slice(m))}
   pal=bx.map(b=>{let w=0;const c=[0,0,0];for(const q of b){w+=q.n;for(let a=0;a<3;a++)c[a]+=q.c[a]*q.n}return c.map(v=>Math.round(v/w))});while(pal.length<256)pal.push([0,0,0]);map=new Int16Array(32768).fill(-1);
   str('GIF89a');b16(w);b16(h);out.push(0xf7,0,0);for(const c of pal)out.push(...c);out.push(0x21,0xff,11);str('NETSCAPE2.0');out.push(3,1,0,0,0);flush()},
  index(d){const r=new Uint8Array(w*h);for(let i=0,j=0;j<r.length;i+=4,j++){if(clear&&d[i+3]<110){r[j]=255;continue}const k=key(d,i);let m=map[k];if(m<0){let bd=1e9;for(let p=0;p<(clear?255:256);p++){const c=pal[p],q=(c[0]-d[i])**2*2+(c[1]-d[i+1])**2*4+(c[2]-d[i+2])**2*3;if(q<bd){bd=q;m=p}}map[k]=m}r[j]=m}return r},
  frame(ix){out.push(0x21,0xf9,4,clear?9:4);b16(delay);out.push(clear?255:0,0,0x2c);b16(0);b16(0);b16(w);b16(h);out.push(0,8);
   let bits=9,next=258,acc=0,na=0,blk=[],cur=ix[0];const T=new Int32Array(1<<20).fill(-1);
   const put=c=>{acc|=c<<na;na+=bits;while(na>=8){blk.push(acc&255);acc>>=8;na-=8;if(blk.length===255){out.push(255,...blk);blk=[]}}};
   put(256);for(let i=1;i<ix.length;i++){const p=ix[i],k=cur<<8|p;if(T[k]>=0){cur=T[k];continue}put(cur);if(next<4096){T[k]=next++;if(next-1===1<<bits&&bits<12)bits++}else{put(256);T.fill(-1);next=258;bits=9}cur=p}
   put(cur);put(257);if(na)blk.push(acc&255);if(blk.length)out.push(blk.length,...blk);out.push(0);flush()},
  end(){out.push(0x3b);flush();return new Blob(chunks,{type:'image/gif'})}}}
