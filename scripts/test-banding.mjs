// EDGE BANDING (owner 2026-12-29: "make sure it's in the right place", after Amina's narrow kitchen units had it on the wrong
// side): for every part of the furniture starters, look at its four edges in the 3D model, find the ones that can be seen
// from the room (drawers shut, and pulled out), and compare with the edges the cut list bands.
// Fails when an edge shows and is not banded, unless it is in BY_HAND with the reason. Banding a hidden edge is allowed.
// Run: node scripts/test-banding.mjs [starter] (add -v to list every part)
import { readFileSync } from 'node:fs'; import vm from 'node:vm';
const ctx={window:{}}; vm.createContext(ctx);
for (const f of ['js/smart/engine.js','js/smart/furniture.js']) vm.runInContext(readFileSync(f,'utf8'),ctx);
const F=ctx.window.SmartFurniture, V=process.argv.includes('-v'), one=process.argv.slice(2).find(a=>a!=='-v');
const BY_HAND=[[/^Drawer Base/,'standard: the base under a drawer box is never banded',/./],
  [/^Doubling Strip/,'doubled top edge, banded after gluing',/band the doubled top edge after gluing/],
  [/^Stair Side/,'front edge banded by the shop, steps sawn in the workshop',/band the other upright edges by hand/],
  [/^Panel.*\(Headboard\)/,'banded after the layers are glued and the corners rounded',/then band the sides and top/],
  [/^(Outer|Inner) Skin/,'bent, trimmed and banded in the workshop',/./],
  [/^Panel \((Left|Right) backer\)/,'under the mattress',/^/],[/^Back Panel/,'thin back',/^/]];
let failed=0;
for(const which of one?[one]:['bunk','bed','box']){ const st=F.STARTERS[which](), r=F.build({type:'furniture',shop:{},blocks:st.blocks});
const B=r.boxes.filter(b=>b.kind!=='contents'), SZ={x:'w',y:'h',z:'d'};
const wallZ=Math.max(...B.map(b=>b.z+b.d));
const M=B.map(b=>({b,lo:[b.x,b.y,b.z],hi:[b.x+b.w,b.y+b.h,b.z+b.d]}));
const dirs=[];const N=90;for(let i=0;i<N;i++){const y=1-2*(i+.5)/N,q=Math.sqrt(1-y*y),a=i*2.399963;dirs.push([q*Math.cos(a),y,q*Math.sin(a)]);}
const HL=[0,1,2].map(k=>Math.min(...M.map(m=>m.lo[k]))),HH=[0,1,2].map(k=>Math.max(...M.map(m=>m.hi[k])));const W=[-3000,0,-3000],X=[7000,3000,wallZ];
function esc(o,d,S){ // reaches 700 clear of the furniture hull before room wall/floor?
  let tm=1e9; for(let k=0;k<3;k++){ if(d[k]>1e-9) { if(k===2) tm=Math.min(tm,(X[2]-o[2])/d[2]); } else if(d[k]<-1e-9&&k===1) tm=Math.min(tm,-o[1]/d[1]); }
  for(const m of S){let a=1e-6,z=tm,hit=true;for(let k=0;k<3;k++){if(Math.abs(d[k])<1e-9){if(o[k]<=m.lo[k]||o[k]>=m.hi[k]){hit=false;break}}else{let p=(m.lo[k]-o[k])/d[k],q=(m.hi[k]-o[k])/d[k];if(p>q)[p,q]=[q,p];a=Math.max(a,p);z=Math.min(z,q);if(a>=z){hit=false;break}}}if(hit)return false;}
  if(tm>1e8)return true; const h=[0,1,2].map(k=>o[k]+d[k]*tm); return h[0]<HL[0]||h[0]>HH[0]||h[1]>HH[1]||h[2]<HL[2]; }
const groups={}; M.forEach((m,i)=>{const w=m.b.whole||'i'+i;(groups[w]=groups[w]||[]).push(m)});
const isD=b=>b.tag==='drawer';
const out={};
for(const g of Object.values(groups)){
  const c=g.find(m=>m.b.cut); if(!c) continue; const p=c.b;
  const lo=[0,1,2].map(k=>Math.min(...g.map(m=>m.lo[k]))),hi=[0,1,2].map(k=>Math.max(...g.map(m=>m.hi[k]))),e=[0,1,2].map(k=>hi[k]-lo[k]);
  const th=e.indexOf(Math.min(...e)), ax=[0,1,2].filter(k=>k!==th);
  const res=[]; 
  for(const k of ax) for(const s of [0,1]){ const o2=ax.find(q=>q!==k), len=e[o2]; let n=0,vc=0,vo=0;
    const drawerOpen=isD(p); const S1=M, S2=drawerOpen? g.concat(M.filter(m=>m.b.block===p.block&&isD(m.b)&&Math.abs((m.lo[0]+m.hi[0])/2-(lo[0]+hi[0])/2)<700&&Math.abs((m.lo[2]+m.hi[2])/2-(lo[2]+hi[2])/2)<700&&Math.abs(m.lo[1]-lo[1])<140)):M.filter(m=>!isD(m.b));
    const steps=24; for(let i=0;i<steps;i++){ const o=[0,0,0];o[k]=s?hi[k]+.6:lo[k]-.6;o[th]=(lo[th]+hi[th])/2+0.3;o[o2]=lo[o2]+len*(i+.5)/steps;
      if(o[1]<0||o[2]>wallZ) {n++;continue;} n++; if(dirs.some(d=>esc(o,d,S1)))vc++; if(dirs.some(d=>esc(o,d,S2)))vo++; }
    res.push({side:['x','y','z'][k]+(s?'+':'-'),len:Math.round(len),c:Math.round(100*vc/n),o:Math.round(100*vo/n)}); }
  const L=Math.max(p.cut[0],p.cut[1]), sh=Math.min(p.cut[0],p.cut[1]);
  const key=p.name+' '+sh+'x'+L; const vis=q=>Math.max(q.c,q.o);
  const lg=res.filter(q=>Math.abs(q.len-L)<=1),ss=res.filter(q=>!lg.includes(q));
  const need=[lg.filter(q=>vis(q)>=15).length,ss.filter(q=>vis(q)>=15).length],have=[(p.band.l>0)+(p.band.r>0),(p.band.t>0)+(p.band.b>0)];
  const line=(need.join()===have.join()?'  ':'! ')+key.padEnd(58)+' band L'+have[0]+' S'+have[1]+' | seen L'+need[0]+' S'+need[1]+' | '+res.map(q=>q.side+' '+q.len+':'+q.c+'/'+q.o).join('  ');
  if(need[0]>have[0]||need[1]>have[1]){const h=BY_HAND.find(q=>q[0].test(p.name)&&q[2].test(r.parts.find(x=>x.name===p.name).note||'')); if(!h){failed++;console.log('FAIL '+which+': raw edge shows on '+line.trim());}}
  out[line]=(out[line]||0)+1;
}
if(V)for(const [l,n] of Object.entries(out)) console.log(n+'x '+l);
  console.log(which+': '+Object.values(out).reduce((a,n)=>a+n,0)+' parts looked at');
}
console.log(failed?failed+' FAILED':'ALL PASS'); process.exit(failed?1:0);
