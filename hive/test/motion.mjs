// Follows every insect one frame at a time and reports the biggest step anyone took. Build first.
// node test/motion.mjs state seconds [none|hatch|grow|evolve|spend] [390x844]
import { open } from './shots.mjs'; const L=console.log;console.log=(...a)=>/GL Driver/.test(a.join(' '))||L(...a);
const [,,state='mid',secs='12',act='none',size='390x844']=process.argv,[width,height]=size.split('x').map(Number);
const e=await open(state,{width,height},async p=>{await p.waitForTimeout(1500);L(state,act,await p.evaluate(async([secs,act])=>{
 const f=app.field,d=f.dust,step=Field_step(f);function Field_step(f){const s=f.step.bind(f);f.step=()=>{};f.keepUp=()=>{};return dt=>{const n=f.dust.herds;s(dt)}}
 const Q=v=>v*6.283185307/65536,read=()=>{const out=new Map(),gl=d.gl;for(const [n,h] of d.herds){const s=h.side[h.now],rows=Math.ceil(h.count/1024);let U=h.U;if(!U||h.seenNow!==h.now||h.seenCount!==h.count){U=h.U=new Uint32Array(1024*rows*4);h.seenNow=h.now;h.seenCount=h.count;gl.bindFramebuffer(gl.FRAMEBUFFER,s.fb);gl.readPixels(0,0,1024,rows,gl.RGBA_INTEGER,gl.UNSIGNED_INT,U)}const F=new Float32Array(U.buffer),a=new Float32Array(h.count*4),b=new Float32Array(h.count*4);for(let i=0;i<h.count;i++){const k=i*4,g=Q(U[k+2]>>>16),v=(U[k+2]&65535)/128;a[k]=F[k]+h.sx+Math.cos(g)*v*h.owed;a[k+1]=F[k+1]+h.sy+Math.sin(g)*v*h.owed;a[k+2]=g;b[k+2]=((U[k+3]>>>3)&63)/63}out.set(n,{a,b,n:h.count})}gl.bindFramebuffer(gl.FRAMEBUFFER,null);return out};
 const DT=1/60,steps=Math.round(secs*60);let js=new Map(),gp=read(),worst=0,worstG=0,fast=0,total=0,nan=0,side=0,sideMax=0,spdMax=0,spdMaxG=0,popIn=0,popOut=0,far=0,handed=0;const note=[];const g=ENGINE.game;
 for(const b of f.bugs)js.set(b,[b.x,b.y,b.s]);
 for(let i=0;i<steps;i++){
  if(i===60){if(act==='hatch'){for(const n of ['meat','larva'])g.unit(n)._addCount(g.unit(n).count().times(3).plus(5000));app._stale=0;app.wait={};app.sample();const b=[...document.querySelectorAll('.egg.can')][0];(b.matches('button')?b:b.querySelector('button')).click()}
   if(act==='evolve'){const next=document.querySelector('.ready')||app.readyB;const n=CH(app.stage+1);g.unit(n)._setCount(3);app.sample()}
   if(act==='grow'){for(const n of ['drone','queen','nest','greaterqueen'])if(g.unit(n).count()>0)g.unit(n)._setCount(g.unit(n).count().times(40));app.sample()}
   if(act==='spend'){for(const n of ['queen','nest','greaterqueen','hive'])if(g.unit(n).count()>0)g.unit(n)._setCount(g.unit(n).count().dividedBy(30).ceil());app.sample()}}
  function CH(i){return ['drone','queen','nest','greaterqueen','hive','hivequeen','empress','prophet','goddess','pantheon'][i]}
  if(i%15===0)app.sample();step(DT);const now=new Map();
  for(const b of f.bugs){const w=js.get(b);if(w){const m=Math.hypot(b.x-w[0],b.y-w[1]);if(m>worst){worst=m;note[0]=b.g.name+' '+b.role+' size '+b.g.size.toFixed(0)+' v '+b.v.toFixed(0)+' step '+i+' t '+b.t.toFixed(1)+' far '+Math.hypot(b.x-f.hx,b.y-f.hy).toFixed(0)}if(!(m<1e9))nan++;}else if(b.s>.3)popIn++;now.set(b,[b.x,b.y,b.s])}
  for(const [b,w] of js)if(!now.has(b)&&w[2]>.15&&!b.gone)popOut++;const gone=[...js].filter(([b])=>b.gone).map(q=>q[0]);js=now;
  if(i%1===0){const q=read();for(const [n,h] of q){const w=gp.get(n);if(!w){for(let k=0;k<h.n;k++)if(h.b[k*4+2]>.2)popIn++;continue}const m=Math.min(h.n,w.n);for(let k=0;k<m;k++){const x=h.a[k*4],y=h.a[k*4+1],dx=x-w.a[k*4],dy=y-w.a[k*4+1],r=Math.hypot(dx,dy);total++;if(!(r<1e9))nan++;if(r>worstG){worstG=r;note[1]=n+' size '+f.groups.get(n)?.size.toFixed(1)}if(r>3)fast++;if(r>.05){const c=Math.cos(w.a[k*4+2]),s=Math.sin(w.a[k*4+2]),o=Math.abs(-s*dx+c*dy)/r;side+=o;far++;sideMax=Math.max(sideMax,o)}}for(let k=w.n;k<h.n;k++)if(h.b[k*4+2]>.2){if(gone.some(b=>Math.hypot(b.x-h.a[k*4],b.y-h.a[k*4+1])<6))handed++;else popIn++}for(let k=h.n;k<w.n;k++)if(w.b[k*4+2]>.15)popOut++}gp=q}
 }
 return JSON.stringify({steps,bugs:f.bugs.length,crowd:d.drawn,worstPagePx:+worst.toFixed(2),worstCrowdPx:+worstG.toFixed(2),who:note,movesOver3px:fast,ofMoves:total,nan,sidewaysMean:+(side/far).toFixed(4),sidewaysMax:+sideMax.toFixed(3),handedOver:handed,appearedFullSize:popIn,vanishedFullSize:popOut})},[+secs,act]))});if(e.length)L('ERR',e);
