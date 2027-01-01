// The red telephone: it rings, turns, goes clear as glass while a number is checked, and its cord runs down into the twelve cables.
// The phone is our own 3D model, drawn ahead of time in 41 turns. Here each frame is placed on a canvas and moved by springs.
const P0=globalThis.WPU_PHONE||(k=>Array.from({length:41},(_,i)=>`/phone/${k}${String(i).padStart(2,'0')}.webp`));
const FR=P0('r'),GL=P0('g'),GM=P0('m'),CD=P0('c'),JK=globalThis.WPU_JACK||'/phone/jack.webp',CORD=[[0.3617,0.9754,-4.4],[0.3565,0.9754,-4.0],[0.3514,0.9754,-3.6],[0.3465,0.9755,-3.2],[0.3417,0.9755,-2.9],[0.3372,0.9757,-2.5],[0.3328,0.9751,-2.2],[0.3287,0.9753,-1.8],[0.3247,0.9755,-1.4],[0.321,0.975,-1.1],[0.3175,0.9753,-0.8],[0.3143,0.9757,-0.4],[0.3113,0.9752,-0.1],[0.3086,0.9756,0.3],[0.3061,0.9752,0.6],[0.3039,0.9756,0.9],[0.3019,0.9752,1.2],[0.3003,0.9756,1.6],[0.2989,0.9753,1.9],[0.2978,0.9757,2.2],[0.297,0.9754,2.5],[0.2965,0.9758,2.9],[0.2963,0.9754,3.2],[0.2963,0.975,3.5],[0.2968,0.9754,3.9],[0.2975,0.9758,4.2],[0.2985,0.9753,4.5],[0.2999,0.9757,4.9],[0.3015,0.9752,5.2],[0.3035,0.9755,5.6],[0.3057,0.9757,5.9],[0.3082,0.9751,6.2],[0.3111,0.9753,6.6],[0.3143,0.9754,7.0],[0.3178,0.9755,7.4],[0.3215,0.9756,7.7],[0.3255,0.9756,8.1],[0.3298,0.9756,8.5],[0.3344,0.9755,8.8],[0.3392,0.9754,9.2],[0.3442,0.9752,9.6]];
const $=s=>document.querySelector(s),L=$('#l1'),st=$('.stage'),cv=$('#rd'),cx=cv.getContext('2d');
export const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const im=FR.map((u,i)=>{const m=new Image();m.onload=()=>{m.ok=1;last=-1;wake()};if(i===20)m.src=u;return m});
const rest=()=>{FR.forEach((u,i)=>{if(i!==20)im[i].src=u});if(!navigator.connection?.saveData)setTimeout(()=>warm(),1800)};document.readyState==='complete'?rest():addEventListener('load',rest);
// yaw: how far the phone is turned. rot: how far it swings on its cord. dx, dy: where it hangs.
let aim=0,lean=0,yaw=0,vy=0,ty=0,rot=0,vr=0,tr=0,dx=0,vx=0,tx=0,dy=0,vd=0,td=0,last=-1,drag=null,ringT=0,raf=0,t0=0;
// ---- red phone, and the same phone in clear glass ----
const SW=()=>st.offsetWidth,gc=$('#gc'),gx=gc.getContext('2d'),small=()=>innerWidth<=800;
const lz=(src,i,a)=>a[i]||(a[i]=(()=>{const m=new Image();m.onload=()=>{m.ok=1;last=-1;wake()};m.src=src[i];return m})()),gl=[],cd=[],gm=[],MP=[];
const near=(a,f)=>{for(let k=0;k<8;k++){if(a[f+k]&&a[f+k].ok)return a[f+k];if(a[f-k]&&a[f-k].ok)return a[f-k]}};
const warm=()=>{if(!gl.length)FR.forEach((_,i)=>{lz(GL,i,gl);lz(GM,i,gm);lz(CD,i,cd)})};
function bend(f){if(MP[f])return MP[f];const m=gm[f];if(!m||!m.ok)return;const n=m.width,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(m,0,0);const d=g.getImageData(0,0,n,n).data,o=new Int16Array(n*n*2);
 for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){const i=(y*n+x)*4,k=(y*n+x)*2;if(d[i]===128&&d[i+1]===128){o[k]=32767;continue}
  for(let q=0;q<2;q++){const j=i+q;o[k+q]=(d[j]*4+(d[j-4]+d[j+4]+d[j-n*4]+d[j+n*4])*2+d[j-4-n*4]+d[j+4-n*4]+d[j-4+n*4]+d[j+4+n*4])*4-8160}}
 return MP[f]={n,o}}
// what stands behind the glass: the page's colour and its headline
const bk=document.createElement('canvas'),bg=bk.getContext('2d',{willReadFrequently:true});let bkey='',bpx=null,bw=0,bh=0,hA=1,hY=0;
function behind(){const done=L.classList.contains('done'),h=done?$('.ans'):$('h1'),cs=getComputedStyle(L).backgroundColor,key=[cs,h.textContent,hA.toFixed(2),innerWidth,innerHeight].join();if(key===bkey)return;bkey=key;
 bw=L.offsetWidth;bh=Math.min(L.offsetHeight,1400);if(bk.width!==bw||bk.height!==bh){bk.width=bw;bk.height=bh}
 bg.globalAlpha=1;bg.fillStyle=cs;bg.fillRect(0,0,bw,bh);const H=getComputedStyle(h),fs=parseFloat(H.fontSize);bg.font=`800 ${fs}px Bric`;try{bg.fontStretch='condensed';bg.letterSpacing=H.letterSpacing}catch(e){}
 bg.fillStyle=H.color;bg.globalAlpha=hA;bg.textBaseline='alphabetic';const top=L.getBoundingClientRect().top;
 h.querySelectorAll('i').forEach(l=>{const r=l.getBoundingClientRect(),w=bg.measureText(l.textContent).width||1;bg.save();bg.translate(r.left,r.top-top+r.height*.5+fs*.335);bg.scale(r.width/w,1);bg.fillText(l.textContent,0,0);bg.restore()});
 bpx=new Uint32Array(bg.getImageData(0,0,bw,bh).data.buffer)}
const tc=document.createElement('canvas'),tx2=tc.getContext('2d');let Q=small()?640:1000,slow=0;
function pose2(){const W=SW(),a=rot*Math.PI/180,O=getComputedStyle(st).transformOrigin.split(' ').map(parseFloat),c=Math.cos(a),s=Math.sin(a),X=st.offsetLeft+O[0]+dx*W/100,Y=st.offsetTop+O[1]+dy*W/100;
 return{W,c,s,X,Y,O,at:(u,v)=>{const x=u*W-O[0],y=v*W-O[1];return[X+x*c-y*s,Y+x*s+y*c]}}}
function glass(f,fine){gx.clearRect(0,0,1000,1000);if(wipe<=.001)return;const t=performance.now(),M=bend(f);if(!M){const c=near(cd,f);if(c)gx.drawImage(c,0,0,1000,1000);return}behind();
 const N=fine?1000:Q,{n,o}=M,P=pose2(),A=P.c*P.W,B=P.s*P.W,ex=P.X-P.O[0]*P.c+P.O[1]*P.s,ey=P.Y-P.O[0]*P.s-P.O[1]*P.c;if(tc.width!==N)tc.width=tc.height=N;
 const D=tx2.createImageData(N,N),out=new Uint32Array(D.data.buffer),k=n/N,R=.6/8160*2*.5;
 for(let y=0;y<N;y++){const my=y*k-.5,iy=my<1?1:my>n-3?n-3:my|0,fy=Math.max(0,Math.min(1,my-iy));for(let x=0;x<N;x++){const mx=x*k-.5,ix=mx<1?1:mx>n-3?n-3:mx|0,i=(iy*n+ix)*2;const q=o[i];if(q===32767)continue;const b=o[i+2],c=o[i+n*2],d=o[i+n*2+2],fx=Math.max(0,Math.min(1,mx-ix));let U,V;
   if(b===32767||c===32767||d===32767){U=q;V=o[i+1]}else{U=(q*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy;V=(o[i+1]*(1-fx)+o[i+3]*fx)*(1-fy)+(o[i+n*2+1]*(1-fx)+o[i+n*2+3]*fx)*fy}
   const u=x/N+U*R,v=y/N+V*R;let px=u*A-v*B+ex,py=u*B+v*A+ey;px=px<0?0:px>bw-2?bw-2:px;py=py<0?0:py>bh-2?bh-2:py;
   const jx=px|0,jy=py|0,gx_=((px-jx)*16)|0,gy_=((py-jy)*16)|0,j=jy*bw+jx,w3=gx_*gy_,w1=gx_*16-w3,w2=gy_*16-w3,w0=256-w1-w2-w3,a=bpx[j],b1=bpx[j+1],c1=bpx[j+bw],d1=bpx[j+bw+1];
   out[y*N+x]=(((((a&0xff00ff)*w0+(b1&0xff00ff)*w1+(c1&0xff00ff)*w2+(d1&0xff00ff)*w3)>>>8)&0xff00ff)|((((a>>>8&255)*w0+(b1>>>8&255)*w1+(c1>>>8&255)*w2+(d1>>>8&255)*w3)>>>8)<<8)|0xff000000)>>>0}}
 tx2.putImageData(D,0,0);gx.drawImage(tc,0,0,1000,1000);gx.globalCompositeOperation='destination-in';gx.drawImage(im[f].ok?im[f]:near(im,f),0,0,1000,1000);gx.globalCompositeOperation='source-over';
 const g=near(gl,f),c=near(cd,f);if(g)gx.drawImage(g,0,0,1000,1000);if(c)gx.drawImage(c,0,0,1000,1000);
 const ms=performance.now()-t;if(!fine&&ms>15){if(++slow>3&&Q>520){Q=Q>700?700:520;slow=0}}else slow=0}
let wipe=0,wT=0,wV=.001,wA=null;
function wipeTo(v,ms,wait=0){if(v)warm();clearTimeout(wipeTo.h);wipeTo.h=setTimeout(()=>{if(calm){wipe=v;wA=null;last=-1;wake();return}wA={a:wipe,b:v,t:performance.now(),ms};wake()},wait)}
function paint(fine){const f=Math.max(0,Math.min(40,Math.round((yaw+36)/1.8)));
 if(wA){const k=Math.min(1,(performance.now()-wA.t)/wA.ms),e=k<.5?2*k*k:1-2*(1-k)*(1-k);wipe=wA.a+(wA.b-wA.a)*e;if(k===1)wA=null}
 if(hW){const k=Math.min(1,(performance.now()-hW)/520);hA=calm?1:1-Math.pow(1-k,3);if(k===1)hW=0;$('.ans').style.opacity=hA}
 if(f!==last&&im[f].ok){cx.clearRect(0,0,1000,1000);cx.drawImage(im[f],0,0,1000,1000);last=f}
 st.style.setProperty('--w',(-12+wipe*126).toFixed(2)+'%');
 st.style.transform=`translate(${dx.toFixed(2)}%,${dy.toFixed(2)}%) rotate(${rot.toFixed(3)}deg)`;$('.s').style.opacity=1-.62*wipe;$('.s').style.transform=`translate(${(-yaw*.12).toFixed(2)}%,0)`;
 glass(f,fine);if(typeof board==='function')board()}
let hW=0;
function step(t){const d=Math.max(.004,Math.min(.032,(t-t0)/1000||.016));t0=t;
 lean+=(aim-lean)*Math.min(1,d*1.8);for(let k=0;k<2;k++){const h=d/2,sp=(x,v,g,K,C)=>v+(K*(g-x)-C*v)*h;
  if(!drag){vy=sp(yaw,vy,ty+lean,70,7.5);yaw+=vy*h}yaw=Math.max(-36,Math.min(36,yaw));
  vr=sp(rot,vr,tr,62,4.2);rot+=vr*h;if(!drag&&rot<base.r-4){rot=base.r-4;vr*=-.3}vx=sp(dx,vx,tx,48,9);dx+=vx*h;vd=sp(dy,vd,td,48,8);dy+=vd*h}
 let r=0;if(ringT>t){r=Math.sin(t*.075)*1.5;rot+=r}paint();rot-=r;
 raf=(drag||wA||hW||gT||lT||bdirty||ringT>t||Math.abs(vy)+Math.abs(ty+lean-yaw)*4+Math.abs(aim-lean)*4+Math.abs(vr)+Math.abs(tr-rot)*4+Math.abs(vx)+Math.abs(vd)+Math.abs(tx-dx)+Math.abs(td-dy)>.12)?requestAnimationFrame(step):(paint(1),0)}
function wake(){if(calm){yaw=ty;rot=tr;dx=tx;dy=td;paint();return}if(!raf){t0=performance.now();raf=requestAnimationFrame(step)}}
function ring(ms,kick=1){L.classList.add('ring');ringT=performance.now()+ms;if(kick)vr+=48;wake();clearTimeout(ring.h);ring.h=setTimeout(()=>L.classList.remove('ring'),ms)}
st.addEventListener('pointerdown',e=>{drag={x:e.clientX,y0:yaw,m:0,lx:e.clientX,lt:e.timeStamp,v:0};st.setPointerCapture(e.pointerId);L.classList.add('moved');wake()});
st.addEventListener('pointermove',e=>{if(!drag)return;const w=(e.clientX-drag.x)/st.clientWidth;drag.m=Math.max(drag.m,Math.abs(e.clientX-drag.x));const was=yaw;yaw=Math.max(-36,Math.min(36,drag.y0+w*130));const dt=Math.max(8,e.timeStamp-drag.lt);drag.v=(yaw-was)/dt*1000;drag.lt=e.timeStamp;tr=base.r+w*10;wake()});
const up=()=>{if(!drag)return;const g=drag;drag=null;tr=base.r;vy=Math.max(-240,Math.min(240,g.v));if(g.m<6){ring(900);vy=110}wake()};
st.addEventListener('pointerup',up);st.addEventListener('pointercancel',up);
st.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();ring(900);vy=150}if(e.key==='ArrowLeft')ty=Math.max(-36,ty-9),wake();if(e.key==='ArrowRight')ty=Math.min(36,ty+9),wake()});
if(!calm&&matchMedia('(hover:hover)').matches)addEventListener('pointermove',e=>{if(drag||scrollY>innerHeight*.25)return;aim=(e.clientX/innerWidth-.6)*9;wake()},{passive:true});
const pose={ask:()=>({y:0,r:0,x:0,d:0}),look:()=>small()?{y:-12,r:-3,x:-6,d:1}:{y:-14,r:-3,x:-18,d:-3},bad:()=>small()?{y:26,r:11,x:2,d:-9}:{y:24,r:9,x:-1,d:-6},ok:()=>small()?{y:-30,r:-3,x:5,d:-9}:{y:-28,r:-3,x:5,d:-4}};
pose.no=pose.look;let base=pose.ask();const go=p=>{base=pose[p]();ty=base.y;tr=base.r;tx=base.x;td=base.d;wake()};
// the glass bends what is behind its edge, where the browser can do it (Chrome); elsewhere it stays plain frosted glass
function lens(){if(!/Chrome\//.test(navigator.userAgent)||small())return;const el=L.classList.contains('done')?$('.panel:not([hidden])'):$('#form .glass');if(!el)return;document.querySelectorAll('.glass').forEach(g=>g.classList.remove('lens'));
 const w=Math.round(el.offsetWidth),h=Math.round(el.offsetHeight);if(!w)return;const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),D=g.createImageData(w,h),R=Math.min(34,h/2),B=30;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const qx=Math.abs(x+.5-w/2)-w/2+R,qy=Math.abs(y+.5-h/2)-h/2+R,ax=Math.max(qx,0),ay=Math.max(qy,0),l=Math.hypot(ax,ay),d=R-l-Math.min(Math.max(qx,qy),0);let nx=0,ny=0;if(qx>0||qy>0){nx=l?ax/l:0;ny=l?ay/l:0}else if(qx>qy)nx=1;else ny=1;const f=d<B?Math.pow(1-d/B,2.2):0,i=(y*w+x)*4;D.data[i]=128-Math.sign(x-w/2)*nx*f*127;D.data[i+1]=128-Math.sign(y-h/2)*ny*f*127;D.data[i+2]=128;D.data[i+3]=255}
 g.putImageData(D,0,0);const m=$('#lgm');m.setAttribute('href',c.toDataURL());m.setAttribute('width',w);m.setAttribute('height',h);el.classList.add('lens')}
addEventListener('resize',()=>{fit();go(state);clearTimeout(lens.h);lens.h=setTimeout(lens,150)});document.fonts.ready.then(lens);
// ---- the cord runs down the page and becomes twelve cables ----
const sb=$('#sb'),cb=$('#cb'),bx=cb.getContext('2d'),jk=new Image();jk.onload=()=>{jk.ok=1;bdirty=1;wake()};jk.src=JK;
const NM=['United','Delta','Southwest','British Airways','Frontier','Breeze','Copa','Cathay Pacific','Iberia','Expedia','Priceline','JustFly'],PAL=[['#E8212B','#7D0712'],['#FFF1E4','#B98A80'],['#FF8FA6','#A83A52'],['#FF5B4D','#9A1F1B'],['#FFC6D0','#B5697A'],['#B8142C','#56050F']];
const co=NM.map((n,i)=>{const b=document.createElement('button');b.type='button';b.className='co';b.innerHTML=`<span>${n}</span><small></small>`;b.setAttribute('aria-pressed','false');sb.append(b);return b});
let seen=calm?1:0,G=null,hot=-1,bdirty=1,grow=calm?1:0,gT=0,lT=0,bpr=1,src=$('#src');const sway=NM.map(()=>({x:0,y:0,vx:0,vy:0})),glow=NM.map(()=>0),gv=NM.map(()=>0),pulse=NM.map(()=>0);let near_=-1;
// the 60-second test keeps both its columns clear of the cord, wherever the phone hangs at this window size
function clear_(){const t=$('#test60 .two'),q=t.style;q.cssText='';if(small())return;const W=sb.offsetWidth,x=Math.min(W*.66,st.offsetLeft+SW()*.297+46),r=SW()*.0378,l=t.offsetLeft+parseFloat(getComputedStyle(t).paddingLeft);
 if(x<460){q.paddingLeft=Math.max(22,x+64)+'px';q.gridTemplateColumns='minmax(0,1fr)'}else{const c=x-2*r-96-l;q.gridTemplateColumns=c+'px minmax(0,1fr)';q.columnGap=x+64-l-c+'px'}}
function lay(){clear_();const W=sb.offsetWidth,T=sb.offsetTop,H=sb.offsetHeight,m=small(),L0=L.offsetTop+L.offsetHeight,rs=$('#result'),far=rs&&!rs.hidden,up=m?0:far?$('#test60').offsetHeight+30:T-L0+240;bpr=Math.min(devicePixelRatio||1,2);cb.style.top=T-up+'px';cb.style.width=W+'px';cb.style.height=H+up+'px';cb.width=W*bpr;cb.height=(H+up)*bpr;
 const rest=st.offsetLeft+SW()*.297,S=m?[64,440]:[Math.min(W*.66,rest+46),270],J=NM.map((_,i)=>m?[178,540+i*52]:[W*((i%2?.144:.065)+.158*(i>>1)),i%2?826:622]);
 G={W,H,up,m,S,J,w:m?8:13,js:m?40:92,ss:m?84:150};
 J.forEach((p,i)=>{co[i].style.left=p[0]+(m?26:0)+'px';co[i].style.top=p[1]+(m?0:44)+'px'});src.style.left=S[0]+(m?46:88)+'px';src.style.top=S[1]-34+'px';bdirty=1;wake()}
const ctrl=i=>{const{S,J,m}=G,j=J[i],q=sway[i];if(m)return[[S[0]-6+i*1.1,S[1]+14],[S[0]-26+i*1.5+q.x,j[1]-40+q.y],[j[0]-96+q.x,j[1]+q.y*.6],[j[0]-2,j[1]]];const ddx=j[0]-S[0];return[[S[0]+ddx*.012,S[1]+16],[S[0]+ddx*.22+q.x,S[1]+(j[1]>700?226:300)+q.y],[j[0]+q.x*.9,(j[1]>700?326:376)+q.y],[j[0],j[1]>700?500:j[1]-2]]};
const bz=(p,t)=>{const u=1-t,a=u*u*u,b=3*u*u*t,c=3*u*t*t,d=t*t*t;return[a*p[0][0]+b*p[1][0]+c*p[2][0]+d*p[3][0],a*p[0][1]+b*p[1][1]+c*p[2][1]+d*p[3][1]]};
function line(pts,w,c,ox=0,oy=0){bx.lineWidth=w;bx.strokeStyle=c;bx.beginPath();pts.forEach((p,i)=>i?bx.lineTo(p[0]+ox,p[1]+oy):bx.moveTo(p[0]+ox,p[1]+oy));bx.stroke()}
function cable(i,g){const p=ctrl(i),n=34,k=Math.max(0,Math.min(1,g*1.55-i*.05)),pts=[];if(k<=0)return;const j=G.J[i],far=!G.m&&j[1]>700;for(let t=0;t<=n;t++){const u=t/n*k;if(!far)pts.push(bz(p,u));else if(u<.64)pts.push(bz(p,u/.64));else{const v=(u-.64)/.36;pts.push([j[0]+sway[i].x*.35*Math.sin(v*Math.PI),500+(j[1]-502)*v])}}G.p[i]=pts;
 const[a,b]=PAL[i%6],d=glow[i],w=G.w*(1+.2*d);bx.globalAlpha=.16;line(pts,w*1.5,'#120004',w*.7,w*1.3);line(pts,w*.9,'#120004',w*.7,w*1.3);bx.globalAlpha=1;line(pts,w,b);line(pts,w*.72,a,-w*.07,-w*.08);bx.globalAlpha=.55;line(pts,w*.17,'#fff',-w*.16,-w*.2);
 if(d>.01){bx.globalAlpha=Math.min(1,d);bx.shadowColor='#FFD9DF';bx.shadowBlur=16*bpr*d;line(pts,w*.34,'#FFF6F2');bx.shadowBlur=0}bx.globalAlpha=1}
const mix=(a,b,t)=>`rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t))})`;
function coil(){const P=pose2(),f=Math.max(0,Math.min(40,Math.round((yaw+36)/1.8))),c=CORD[f],o=sb.offsetTop-G.up,ang=(c[2]-0)*Math.PI/180,e=P.at(c[0]-Math.tan(ang)*.06,c[1]-.06),b=P.at(c[0],c[1]);e[1]-=sb.offsetTop;b[1]-=sb.offsetTop;if(e[1]<-G.up-200){e[0]=G.S[0]-34;e[1]=-G.up-60;b[0]=e[0]+2;b[1]=e[1]+50}
 const S=G.S,l=Math.hypot(b[0]-e[0],b[1]-e[1])||1,ux=(b[0]-e[0])/l,uy=(b[1]-e[1])/l,p=[e,[e[0]+ux*190,e[1]+uy*190],[S[0],S[1]-190],[S[0],S[1]]],W=P.W,R0=W*.0378,PT=W*.0303,SWD=W*.0236;
 const n=260,pt=[];let th=0,run=[],back=[],front=[],pr=null,len=0;
 for(let i=0;i<=n;i++){const t=i/n,q=bz(p,t),q2=bz(p,Math.min(1,t+.002)),q0=bz(p,Math.max(0,t-.002)),dl=pr?Math.hypot(q[0]-pr[0],q[1]-pr[1]):0;pr=q;len+=dl;let hx=q2[0]-q0[0],hy=q2[1]-q0[1];const hl=Math.hypot(hx,hy)||1;hx/=hl;hy/=hl;
  const z=Math.max(0,Math.min(1,(t-.20)/.58)),r=R0*(1-z*z*(3-2*z)),pi=PT*(1+z*z*z*9);const m=Math.max(1,Math.ceil(dl/pi*18));
  for(let k=1;k<=m;k++){th+=2*Math.PI*dl/pi/m;const s=Math.sin(th),c2=Math.cos(th),X=q[0]-hy*c2*r+hx*s*r*.24,Y=q[1]+hx*c2*r+hy*s*r*.24,fr=s>=-.18||r<2;if(!run.length||run.fr!==fr){const last_=run[run.length-1];run=[];run.fr=fr;run.r=r;run.w=SWD+(G.w*1.15-SWD)*z;if(last_)run.push(last_);(fr?front:back).push(run)}run.push([X,Y])}}
 back.forEach(s=>line(s,s.w,mix([232,33,43],[108,6,16],Math.min(1,s.r/10))));front.forEach(s=>{line(s,s.w*1.02,'#A00D1A');line(s,s.w*.84,'#E8212B',-s.w*.03,-s.w*.05);bx.globalAlpha=.5;line(s,s.w*.46,'#FF4B50',-s.w*.06,-s.w*.12);bx.globalAlpha=.6;line(s.length>6?s.slice(Math.floor(s.length*.18),Math.ceil(s.length*.62)):s,s.w*.15,'#FFC4CB',-s.w*.12,-s.w*.22);bx.globalAlpha=1})}
function board(){if(!G)return;const r=sb.getBoundingClientRect();if(r.top-G.up>innerHeight+20||r.bottom<-20)return;const now=performance.now();
 if(!seen&&r.top<innerHeight*(G.m?.6:.55)){seen=1;gT=now}if(gT){grow=Math.min(1,(now-gT)/1500);grow=1-Math.pow(1-grow,2.2);if(now-gT>1500){gT=0;grow=1;NM.forEach((_,i)=>{pulse[i]=now+250+i*75});lT=now}bdirty=1}
 // Each wire fades its own light in and out. A wire the cursor only flies past has no time to light up, so nothing ever flashes.
 if(lT){let on=0;const d=Math.min(.04,(now-lT)/1000);lT=now;for(let i=0;i<12;i++){const t=i===hot||i===near_||(now>pulse[i]&&now<pulse[i]+420)?1:0,k=t>glow[i]?46:22;if(calm){glow[i]=t;continue}gv[i]+=(k*(t-glow[i])-2*Math.sqrt(k)*gv[i])*d;glow[i]=Math.max(0,glow[i]+gv[i]*d);if(Math.abs(t-glow[i])+Math.abs(gv[i])>.01||now<pulse[i]+420)on=1;else{glow[i]=t;gv[i]=0}}if(!on)lT=0;bdirty=1}
 for(const q of sway){q.vx+=(-150*q.x-5.2*q.vx)*.016;q.vy+=(-150*q.y-5.2*q.vy)*.016;q.x+=q.vx*.016;q.y+=q.vy*.016;if(Math.abs(q.x)+Math.abs(q.y)+Math.abs(q.vx)+Math.abs(q.vy)>.4)bdirty=1;else q.x=q.y=q.vx=q.vy=0}
 const key=[rot,dx,dy,yaw].map(v=>v.toFixed(1)).join();if(key!==bkey2){bkey2=key;bdirty=1}if(!bdirty)return;bdirty=0;
 bx.setTransform(bpr,0,0,bpr,0,0);bx.clearRect(0,0,G.W,G.H+G.up);bx.translate(0,G.up);bx.lineCap=bx.lineJoin='round';G.p=[];
 if(jk.ok){G.J.forEach((j,i)=>{const k=G.js*1.32;bx.drawImage(jk,j[0]-k/2,j[1]-k/2,k,k)});bx.globalAlpha=1;const k=G.ss*1.32;bx.drawImage(jk,G.S[0]-k/2,G.S[1]-k/2,k,k)}
 [...NM.keys()].sort((a,b)=>glow[a]-glow[b]).forEach(i=>cable(i,grow));if(!G.m)coil();else{const y=G.S[1],q=[[G.W-26,y-140],[G.W-26,y-38],[G.S[0]+120,y-50],G.S],l=[[G.W-26,-14]];for(let t=0;t<=40;t++)l.push(bz(q,t/40));line(l,G.w*1.7,'#7D0712');line(l,G.w*1.25,'#E8212B',-1,-1);bx.globalAlpha=.55;line(l,2,'#FFC4CB',-3,-3);bx.globalAlpha=1}}
let bkey2='';
/** Keep one company's wire lit, or none. */
export function pick(i){hot=i===hot?-1:i;sb.classList.toggle('dim',hot>=0);co.forEach((b,k)=>{b.classList.toggle('hot',k===hot);b.setAttribute('aria-pressed',k===hot)});lT||=performance.now();bdirty=1;wake();pick.then?.(hot,co)}
co.forEach((b,i)=>{b.onclick=()=>pick(i);b.onpointerenter=e=>{if(e.pointerType==='mouse'){over(i);if(!calm)sway[i].vx+=(i%2?1:-1)*150}}});sb.addEventListener('keydown',e=>{if(e.key==='Escape'&&hot>=0)pick(hot)});
// the wire under the cursor moves with it, and lights up softly
const over=i=>{if(i===near_)return;near_=i;co.forEach((b,k)=>b.classList.toggle('near',k===i));lT||=performance.now();bdirty=1;wake()};let lp=null;
sb.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||!G||!G.p)return;const r=sb.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,v=lp?[x-lp[0],y-lp[1]]:[0,0];lp=[x,y];if(e.target.closest('button'))return;let bi=-1,bd=G.m?16:20;G.p.forEach((p,i)=>p&&p.forEach(q=>{const d=Math.hypot(q[0]-x,q[1]-y);if(d<bd){bd=d;bi=i}}));
 if(bi>=0&&!calm){const q=sway[bi],l=Math.hypot(...v)||1,k=Math.min(26,l)/l;q.vx=Math.max(-420,Math.min(420,q.vx+v[0]*k*13));q.vy=Math.max(-340,Math.min(340,q.vy+v[1]*k*8))}over(bi)},{passive:true});sb.addEventListener('pointerleave',()=>{lp=null;over(-1)});
addEventListener('scroll',wake,{passive:true});addEventListener('resize',lay);document.fonts.ready.then(lay);lay();


// ---- what the rest of the page may ask of the telephone ----
let state='ask';
function fit(){const a=$('.ans');if(!a.textContent)return;a.style.fontSize='100px';const w=Math.max(...[...a.querySelectorAll('i')].map(x=>x.offsetWidth)),m=small();a.style.fontSize=Math.min((m?innerWidth-44:innerWidth*.6)/w*100,innerWidth*(m?.164:.122),m?999:innerHeight*.205).toFixed(1)+'px'}
/** Ring, and turn to glass, while the answer is on its way. */
export function dial(){L.classList.add('moved','see');L.classList.remove('done','ok','no');state='ask';ring(1150);wipeTo(1,950,350);clearTimeout(dial.h);dial.h=setTimeout(()=>go('look'),350)}
/** kind: 'bad', 'ok' or 'no' (we can't tell). Two short lines. */
export function answer(kind,one,two){clearTimeout(dial.h);state=kind;L.classList.remove('see','ok','no','ring');L.classList.add('done');if(kind!=='bad')L.classList.add(kind);const a=$('.ans');a.replaceChildren();[one,two].forEach((t,k)=>{if(k)a.append(document.createElement('br'));const e=document.createElement('i');e.textContent=t;a.append(e)});
 if(wipe<1)wipeTo(1,500);fit();hW=performance.now();go(kind);if(kind==='ok')vr+=30;else if(kind==='bad'){vr+=90;vy+=110}document.fonts.ready.then(()=>{fit();lens()})}
export function hangUp(){state='ask';L.classList.remove('done','ok','no','see');wipeTo(0,600);go('ask');lens()}
export const relay=()=>{lay();lens()};
paint();
