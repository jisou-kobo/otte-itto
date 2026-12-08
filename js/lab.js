/* 一刀研究室：多角形を描くと、直線骨格と垂線（折り線の位置）を計算して見せる */
(function(){
'use strict';
const cv=document.getElementById('lab'), g=cv.getContext('2d'), el=id=>document.getElementById(id);
const SIZE=536, ORG=(600-SIZE)/2;                // 紙は盤面の約90%の正方形。紙の座標は [0,1]^2・y上向き
const toS=p=>[ORG+p[0]*SIZE, ORG+(1-p[1])*SIZE];
const PRESETS=Object.assign({},LabPresets,{
  // 乱数テスト（約8万形）で見つかった、今の計算では折り線のつじつまが合わない形のひとつ
  'うまく折れない例':[[9,36],[4,25],[5,19],[10,25],[10,32],[17,19],[10,21],[6,17],[14,10],[11,5],[30,12],[22,21],[19,22],[22,32],[16,32]].map(([x,y])=>[x/40,y/40])
});
let quickMs=0, msgFn=null, statsFn=null, resultFn=null;
function setMsg(f){msgFn=f;el('labMsg').textContent=f?f():''}
function setStats(f){statsFn=f;el('labStats').textContent=f?f():''}
let pts=[], closed=false, name='五芒星', result=null, drag=-1, down=null;

function compute(){
  stopFold();result=null;
  let msg=null;
  if(closed){
    try{
      const quick=drag>=0, max=quick?30:Fold.MAX_BOUNCE;
      const sk=Skeleton.compute(pts), all=Fold.creaseLines(sk,max);
      // 紙の外の節点から出て紙に入る垂線もあるので、平面全体で計算して、紙にかかるものを数える
      const perp=all.perp.filter(l=>l.pts.some((p,i)=>i&&crossesPaper(l.pts[i-1],p)));
      result={sk,perp,quick,truncated:all.truncated,fold:null,tmax:Math.max(.2,...sk.inner.nodes.map(n=>n.t))};
      if(!quick&&!all.truncated.length)result.fold=Fold.fold(sk);
    }catch(e){result=null;const m=e.message;msg=()=>tr('lab.fail',{m:I18N.core(m)})}
  }else{const n=pts.length;msg=()=>n?tr('lab.placing',{n}):tr('lab.start')}
  setMsg(msg);
  explain();
  draw();
}
function crossesPaper(a,b){
  let t0=0,t1=1;
  for(const [p,q] of [[a[0]-b[0],a[0]],[b[0]-a[0],1-a[0]],[a[1]-b[1],a[1]],[b[1]-a[1],1-a[1]]]){
    if(!p){if(q<0)return false;continue}
    if(p<0)t0=Math.max(t0,q/p);else t1=Math.min(t1,q/p);
  }
  return t1-t0>1e-9;
}
/* 説明は形の名前ではなく計算結果から作る */
/* 説明は3つの状態（成功・打ち切り・不成立）で出し分ける。確かめる前は言い切らない */
function state(){
  if(!result)return 'none';
  if(result.truncated.length)return result.quick?'unknown':'truncated';
  if(!result.fold)return 'unknown';
  return result.fold.ok?'ok':'failed';
}
const CLAIMS=st=>tr('lab.claim.'+st);
function explain(){
  const st=state();
  const m=/^<b>([^<]*)<\/b>[：:] ?(.*)$/.exec(CLAIMS(st));
  el('labClaimH').textContent=m?m[1]:tr('lab.claimH');el('labClaim').innerHTML=m?m[2]:CLAIMS(st);
  let t='';
  if(result){
    const {sk,perp}=result;
    t=tr('lab.info',{n:pts.length,a:sk.inner.arcs.length,b:sk.outer.arcs.length+sk.outer.rays.length,c:perp.length});
    if(!perp.length){
      t+=tr('lab.noPerp');
      if(name==='五芒星')t+=tr('lab.starNote');
    }
  }
  el('labInfo').textContent=t;
  el('labFold').disabled=!result||st==='truncated';
  el('labWhy').textContent=st==='truncated'?tr('lab.why.trunc'):st==='failed'?tr('lab.why.fail',{r:I18N.core(result.fold.reason)}):'';
  el('labGame').hidden=st!=='ok';
}
function line(list,color,width,dash=[]){
  g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.beginPath();
  for(const l of list)l.map(toS).forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));
  g.stroke();g.setLineDash([]);
}
function segments(s){
  return s.arcs.map(a=>[s.nodes[a.a].p,s.nodes[a.b].p]).concat(s.rays.map(r=>{const p=s.nodes[r.a].p;return [p,[p[0]+r.dir[0]*3,p[1]+r.dir[1]*3]]}));
}
function draw(){
  if(anim){drawFold();return}
  g.clearRect(0,0,600,600);
  g.fillStyle='#fbf5e9';g.fillRect(ORG,ORG,SIZE,SIZE);
  g.save();g.beginPath();g.rect(ORG,ORG,SIZE,SIZE);g.clip();
  if(el('labSnap').checked){
    g.fillStyle='#d8d0bd';
    for(let i=0;i<=40;i++)for(let j=0;j<=40;j++){const p=toS([i/40,j/40]);g.fillRect(p[0]-1,p[1]-1,2,2)}
  }
  const t=el('labT').value/1000*(result?result.tmax:.2);
  el('labTv').textContent=t.toFixed(3);
  if(result){
    const {sk,perp}=result;
    if(el('labPerp').checked){
      line(perp.map(l=>l.pts),'#1f9d5c',1.3,[5,3]);
      for(const l of result.truncated){
        const q=toS(l.pts[l.pts.length-1]);g.strokeStyle='#c0261a';g.lineWidth=2.5;g.beginPath();
        g.moveTo(q[0]-5,q[1]-5);g.lineTo(q[0]+5,q[1]+5);g.moveTo(q[0]+5,q[1]-5);g.lineTo(q[0]-5,q[1]+5);g.stroke();
      }
    }
    if(el('labOut').checked)line(segments(sk.outer),'#2f7fe0',2);
    if(el('labIn').checked)line(segments(sk.inner),'#e0402f',2);
    if(el('labWave').checked&&t>0){
      for(const s of [sk.inner,sk.outer])line(Skeleton.wavefront(s,t).map(l=>l.concat([l[0]])),'#9a3fd0',2.5);
    }
  }
  if(pts.length)line([closed?pts.concat([pts[0]]):pts],'#17203f',3.5);
  g.restore();
  pts.forEach((p,i)=>{const q=toS(p);g.beginPath();g.arc(q[0],q[1],!closed&&i===0?9:5,0,Math.PI*2);g.fillStyle=!closed&&i===0?'#7fb8ff':'#17203f';g.fill();g.strokeStyle='#fff';g.lineWidth=1.5;g.stroke()});
}
/* ---------- 折ってみる ---------- */
const ENDS=[.8,2.8,4.0,6.4];                       // 折り線・たたむ・一刀・開く の終わりの時刻（秒）
const NAMES=()=>tr('lab.step');
let anim=null, raf=0;
function stopFold(){
  if(!anim)return;
  cancelAnimationFrame(raf);raf=0;anim=null;
  el('labPlayer').hidden=true;el('labSlide').hidden=true;el('labMiniBox').hidden=true;setStats(null);resultFn=null;
  el('labGameBox').hidden=true;el('labResult').hidden=true;el('labOnlyBox').hidden=true;
}
const mid=l=>l.reduce((a,p)=>[a[0]+p[0]/l.length,a[1]+p[1]/l.length],[0,0]);
function startFold(){
  if(!result||result.truncated.length)return false;
  stopFold();
  const r=result.fold||(result.fold=Fold.fold(result.sk));
  if(!r.ok){explain();return false}
  const P=result.sk.polygon;
  const pieces=r.pieces.map(p=>{
    const c=mid(p.poly), cuts=[];
    p.poly.forEach((a,i)=>{
      const b=p.poly[(i+1)%p.poly.length], m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      if(P.some((u,k)=>Skeleton.segDist(m,u,P[(k+1)%P.length])<1e-7))cuts.push([a,b]);
    });
    return {...p,c,end:Fold.apply(p.T,c),phi:Math.atan2(p.T[1],p.T[0]),cuts};
  });
  const xs=pieces.flatMap(p=>p.folded.map(q=>q[0])), ys=pieces.flatMap(p=>p.folded.map(q=>q[1]));
  const box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  const scale=Math.min(520/(box[2]-box[0]),480/(box[3]-box[1]),SIZE*1.6);
  const view1={s:scale,x:300-scale*(box[0]+box[2])/2,y:300+scale*(box[1]+box[3])/2};
  const view0={s:SIZE,x:ORG,y:ORG+SIZE};
  const layers=Fold.maxLayers(pieces);
  anim={r,pieces,view0,view1,box,layers,t:0,playing:true,last:null,slider:null,hl:null,hlFrom:'',screen:[],game:null};
  el('labPlayer').hidden=false;el('labSlide').hidden=false;el('labMiniBox').hidden=false;el('labOnlyBox').hidden=false;
  el('labK').max=pieces.length;el('labK').value=0;el('labHover').textContent=HOVER_HELP();
  const star=name==='五芒星';
  setStats(()=>tr('lab.stats',{p:pieces.length,l:layers,e:r.edgeError.toExponential(0)})+(star?tr('lab.starStats'):''));
  draw();raf=requestAnimationFrame(tick);
  return true;
}
function tick(now){
  if(!anim)return;
  if(anim.playing){
    const before=anim.t;
    if(anim.last!=null)anim.t=Math.min(ENDS[3],anim.t+Math.min(.1,(now-anim.last)/1000));
    if(before<ENDS[1]&&anim.t>=ENDS[1])snip();
    if(anim.t>=ENDS[3])anim.playing=false;
  }
  anim.last=now;draw();
  raf=anim.playing?requestAnimationFrame(tick):0;
}
function setTime(t,playing){
  if(!anim)return;
  cancelAnimationFrame(raf);anim.t=t;anim.playing=playing;anim.slider=null;anim.game=null;el('labGameBox').hidden=true;el('labResult').hidden=true;el('labOnlyBox').hidden=false;el('labSlide').hidden=false;el('labPlayer').hidden=false;anim.last=null;draw();
  raf=playing?requestAnimationFrame(tick):0;
}
const clamp=v=>Math.max(0,Math.min(1,v)), ease=v=>v*v*(3-2*v);
const PAPER_C=[251,245,233], ROSE=[232,92,78], GOLD='#ffc83d', CYAN='#35e0ff';
const rgba=(c,a)=>`rgba(${c.join(',')},${a})`;
const HOVER_HELP=()=>tr('lab.hover');
function path(ctx,l){ctx.beginPath();l.forEach((q,i)=>i?ctx.lineTo(...q):ctx.moveTo(...q));ctx.closePath()}
/* ピースを s（0=元の位置、1=折った位置）まで動かす。target は折った位置の向きと重心 */
function pose(p,s,end,phi,S){
  const cx=p.c[0]+(end[0]-p.c[0])*s, cy=p.c[1]+(end[1]-p.c[1])*s;
  const cs=Math.cos(phi*s), sn=Math.sin(phi*s), k=p.flipped?Math.cos(Math.PI*s):1;
  // 位置は直線で、向きは回転で補間。裏返るピースは縦を cos で縮めて板がめくれるように見せる
  const map=q=>{const x=q[0]-p.c[0],y=(q[1]-p.c[1])*k;return S([cx+cs*x-sn*y,cy+sn*x+cs*y])};
  return {p,map,pts:p.poly.map(map)};
}
function edges(list,color,width){
  g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.beginPath();
  for(const m of list)for(const [a,b] of m.p.cuts){g.moveTo(...m.map(a));g.lineTo(...m.map(b))}
  g.stroke();
}
function highlight(){
  if(!anim.hl)return;
  const n=anim.hl.size;
  for(const i of anim.hl){
    const m=anim.screen[i];path(g,m.pts);
    g.fillStyle=`rgba(53,224,255,${Math.max(.05,.45/n)})`;g.fill();g.strokeStyle=CYAN;g.lineWidth=n>6?1:2;g.stroke();
  }
}
function label(title,note){
  g.fillStyle='#cfe0ff';g.font='bold 18px sans-serif';g.fillText(title,14,26);
  g.font='12px sans-serif';g.fillStyle='#9fb0d8';g.fillText(note,14,590);
}
function drawMini(){
  const c=el('labMini'), m=c.getContext('2d'), W=c.width, S=p=>[4+p[0]*(W-8),4+(1-p[1])*(W-8)];
  m.clearRect(0,0,W,W);
  anim.pieces.forEach((p,i)=>{
    path(m,p.poly.map(S));
    m.fillStyle=anim.hl&&anim.hl.has(i)?CYAN:p.inside?'#f0a79d':'#fbf5e9';m.fill();
    m.strokeStyle='rgba(90,100,130,.55)';m.lineWidth=.7;m.stroke();
  });
  m.strokeStyle='#b97f00';m.lineWidth=2.5;path(m,result.sk.polygon.map(S));m.stroke();
}
function drawFold(){
  if(anim.game){drawGame();return}
  if(anim.slider!=null){drawSlider();drawMini();return}
  const {pieces,view0,view1,t,r,layers}=anim;
  const stage=t<ENDS[0]?0:t<ENDS[1]?1:t<ENDS[2]?2:3;
  const from=stage?ENDS[stage-1]:0, u=clamp((t-from)/(ENDS[stage]-from));
  // f：たたみ具合（0=開いた紙、1=たたみ終わり）
  const f=stage===0?0:stage===1?u:stage===2?1:1-clamp(u/.65);
  const drop=stage===3?ease(clamp((u-.7)/.3)):0;
  const cutDone=stage===3?1:stage===2?clamp(u/.8):0;
  const z=ease(f), V={s:view0.s+(view1.s-view0.s)*z,x:view0.x+(view1.x-view0.x)*z,y:view0.y+(view1.y-view0.y)*z};
  const S=p=>[V.x+p[0]*V.s,V.y-p[1]*V.s];
  g.clearRect(0,0,600,600);
  const many=layers>12, k=ease(clamp(f*1.4-.2));
  // 重なりが多いときは塗りを薄くして輪郭線を主にする。切ったあとは少し濃くする
  const thin=Math.min(.45,(many?1.1:2)/layers)*(1+.7*cutDone*f);
  const alpha=stage===0?1:1-(1-thin)*k;
  const moved=pieces.map(p=>pose(p,ease(clamp((f-.4*p.depth)/.6)),p.end,p.phi,S));
  anim.screen=moved;
  const only=el('labOnly').checked&&f>.9;
  for(const m of moved){
    if(only&&!m.p.inside)continue;
    const color=stage>0&&m.p.inside?ROSE:PAPER_C;
    g.save();
    if(m.p.inside&&drop){g.translate(0,drop*drop*260);g.globalAlpha=1-drop}
    path(g,m.pts);g.fillStyle=rgba(color,alpha);g.fill();
    if(alpha>.97){g.strokeStyle=rgba(color,1);g.lineWidth=1;g.stroke()}
    g.restore();
  }
  // ピースの境目
  if(stage<3||f>0){
    g.lineWidth=.8;
    for(const m of moved){
      if(only&&!m.p.inside)continue;
      g.strokeStyle=k>.5?rgba(m.p.inside&&stage>0?[255,150,135]:[255,255,255],many?.4:.3):'rgba(110,125,160,.45)';
      path(g,m.pts);g.stroke();
    }
  }
  if(stage===2){
    const y=S([0,r.lineY])[1], x=600*ease(clamp(u/.8));
    g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=1;g.setLineDash([6,5]);g.beginPath();g.moveTo(0,y);g.lineTo(600,y);g.stroke();g.setLineDash([]);
    edges(moved,GOLD,6);
    g.strokeStyle='#fff';g.lineWidth=2;g.shadowColor='#bfe0ff';g.shadowBlur=14;g.beginPath();g.moveTo(0,y);g.lineTo(x,y);g.stroke();g.shadowBlur=0;
    if(u<.8){g.fillStyle='#fff';g.beginPath();g.moveTo(x+14,y);g.lineTo(x-4,y-7);g.lineTo(x-4,y+7);g.fill()}
  }else if(drop<1)edges(moved,drop?`rgba(255,200,61,${1-drop})`:GOLD,stage===1&&u>.8?6:3.5);
  highlight();
  label(NAMES()[stage],drop===1?tr('lab.dropped'):tr('lab.legend'));
  el('labPause').textContent=anim.playing?tr('lab.pause'):t>=ENDS[3]?tr('lab.again'):tr('lab.play');
  drawMini();
}
/* 手で1枚ずつ：根のピースは動かさず、幅優先の順に k 枚目までを折った位置へ */
function drawSlider(){
  const {pieces,r,layers}=anim, n=pieces.length, k=anim.slider;
  const ang=Math.atan2(r.rot[1],r.rot[0]), cs=Math.cos(ang), sn=Math.sin(ang);
  const back=q=>[cs*q[0]+sn*q[1],-sn*q[0]+cs*q[1]];
  const ends=pieces.map(p=>p.folded.map(back));
  const xs=[0,1].concat(ends.flatMap(l=>l.map(q=>q[0]))), ys=[0,1].concat(ends.flatMap(l=>l.map(q=>q[1])));
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const sc=Math.min(540/(x1-x0),520/(y1-y0)), S=p=>[300+sc*(p[0]-(x0+x1)/2),300-sc*(p[1]-(y0+y1)/2)];
  const order=p=>Math.round(p.depth*n);
  anim.screen=pieces.map(p=>pose(p,order(p)<k?1:0,back(p.end),p.phi-ang,S));
  g.clearRect(0,0,600,600);
  const placed=anim.screen.filter(m=>order(m.p)<k), rest=anim.screen.filter(m=>order(m.p)>=k);
  for(const m of rest){
    path(g,m.pts);g.fillStyle=rgba(m.p.inside?ROSE:PAPER_C,k?.5:1);g.fill();
    g.strokeStyle='rgba(110,125,160,.6)';g.lineWidth=.8;g.stroke();
  }
  const a=Math.min(.55,(layers>12?1.6:2.2)/layers);
  for(const m of placed){
    path(g,m.pts);g.fillStyle=rgba(m.p.inside?ROSE:PAPER_C,a);g.fill();
    g.strokeStyle=m.p.inside?'rgba(255,150,135,.7)':'rgba(255,255,255,.55)';g.lineWidth=1;g.stroke();
  }
  const P=result.sk.polygon, d=[P[1][0]-P[0][0],P[1][1]-P[0][1]], l=Math.hypot(...d);
  const far=t=>S([P[0][0]+d[0]/l*t,P[0][1]+d[1]/l*t]);
  g.strokeStyle=GOLD;g.lineWidth=1;g.setLineDash([7,6]);g.beginPath();g.moveTo(...far(-3));g.lineTo(...far(3));g.stroke();g.setLineDash([]);
  edges(rest,'rgba(255,200,61,.8)',2);edges(placed,GOLD,5);
  // いま動いた1枚と、元あった場所
  const last=anim.screen.find(m=>order(m.p)===k-1);
  if(last&&k>1){
    path(g,last.p.poly.map(S));g.strokeStyle=CYAN;g.lineWidth=1.5;g.setLineDash([5,4]);g.stroke();g.setLineDash([]);
    path(g,last.pts);g.lineWidth=2.5;g.stroke();
  }
  highlight();
  label(tr('lab.slider',{k,n}),tr('lab.sliderNote'));
  el('labPause').textContent=tr('lab.play');
}
function setSlider(k){
  if(!anim)return;
  cancelAnimationFrame(raf);raf=0;anim.playing=false;anim.game=null;anim.slider=Math.max(0,Math.min(anim.pieces.length,k));
  el('labK').value=anim.slider;draw();
}
el('labK').oninput=()=>setSlider(+el('labK').value);
/* ピースを調べる */
function hover(set,from){
  if(!anim||anim.game)return;
  anim.hl=set.length?new Set(set):null;anim.hlFrom=from;
  el('labHover').textContent=!set.length?HOVER_HELP():from==='main'?tr('lab.here',{n:set.length}):tr('lab.where');
  if(!anim.playing)draw();
}
function hoverMain(e){
  if(!anim||anim.game)return;
  const q=evPos(e);
  hover(anim.screen.map((m,i)=>Skeleton.inPolygon(q,m.pts)?i:-1).filter(i=>i>=0),'main');
}
function hoverMini(e){
  if(!anim||anim.game)return;
  const c=el('labMini'), b=c.getBoundingClientRect();
  const x=(e.clientX-b.left)*c.width/b.width, y=(e.clientY-b.top)*c.height/b.height;
  const p=[(x-4)/(c.width-8),1-(y-4)/(c.width-8)];
  const i=anim.pieces.findIndex(m=>Skeleton.inPolygon(p,m.poly));
  hover(i<0?[]:[i],'mini');
}
for(const [c,fn] of [[cv,hoverMain],[el('labMini'),hoverMini]]){
  c.addEventListener('pointermove',fn);c.addEventListener('pointerdown',fn);
  c.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hover([],'')});
}
/* ---------- 一刀チャレンジ：たたんだ紙に直線を1本引く ---------- */
const GN=140;
function startGame(){
  if(!startFold())return false;
  cancelAnimationFrame(raf);raf=0;anim.playing=false;anim.hl=null;
  const samples=[];
  const boxes=anim.pieces.map(p=>{const x=p.poly.map(q=>q[0]),y=p.poly.map(q=>q[1]);return [Math.min(...x),Math.max(...x),Math.min(...y),Math.max(...y)]});
  for(let j=0;j<GN;j++)for(let i=0;i<GN;i++){
    const q=[(i+.5)/GN,1-(j+.5)/GN];
    const k=anim.pieces.findIndex((p,n)=>{const b=boxes[n];return q[0]>=b[0]&&q[0]<=b[1]&&q[1]>=b[2]&&q[1]<=b[3]&&Skeleton.inPolygon(q,p.poly)});
    if(k<0)continue;                  // ピースの境目に乗った点は数えない（別のピースで写すと紙の外に飛ぶ）
    const p=anim.pieces[k];
    const f=Fold.apply(p.T,q);
    // ちょうど辺の上の点は内外が決まらないので数えない
    if(Math.abs(f[1]-anim.r.lineY)>1e-9)samples.push({i,j,f,inside:p.inside});
  }
  // 切る線で隣り合うピースは1枚にまとめて描く（継ぎ目が ℓ の位置を教えてしまうため）
  const groups=new Map(), creases=[];
  const key=([a,b])=>[a,b].map(p=>p.map(v=>v.toFixed(7)).join()).sort().join('|');
  const owner=new Map(), up=anim.pieces.map((_,i)=>i), find=i=>up[i]===i?i:(up[i]=find(up[i]));
  anim.pieces.forEach((p,i)=>p.cuts.forEach(c=>{const k=key(c);if(owner.has(k))up[find(i)]=find(owner.get(k));else owner.set(k,i)}));
  anim.pieces.forEach((p,i)=>{
    const r=find(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(p.folded);
    const cut=new Set(p.cuts.map(key));
    p.poly.forEach((a,j)=>{const n=(j+1)%p.poly.length;if(!cut.has(key([a,p.poly[n]])))creases.push([p.folded[j],p.folded[n]])});
  });
  anim.game={samples,side:1,drop:0,line:null,hint:false,score:null,groups:[...groups.values()],creases};
  el('labPlayer').hidden=true;el('labSlide').hidden=true;el('labOnlyBox').hidden=true;el('labGameBox').hidden=false;
  setStats(()=>tr('lab.game',{below:el('labSide').offsetTop>el('labLeft').offsetTop+20}));
  el('labHover').textContent=tr('lab.gameHover');
  draw();
  return true;
}
const foldedScreen=()=>{const V=anim.view1;return p=>[V.x+p[0]*V.s,V.y-p[1]*V.s]};
/* 吸いつきの幅（盤面600pxの座標）。タッチか狭い画面では、画面上の8px。ほかは盤面の4px */
let touched=false;
cv.addEventListener('pointerdown',e=>{touched=e.pointerType==='touch'},true);
const snapWidth=()=>touched||innerWidth<500?8*600/(cv.getBoundingClientRect().width||600):4;
/* 引いた線を、折った紙の座標の直線 n・p = c にする */
function gameLine(){
  const L=anim.game.line, V=anim.view1;
  if(!L||Math.hypot(L[1][0]-L[0][0],L[1][1]-L[0][1])<20)return null;
  // 両端が ℓ の近くなら ℓ に吸いつける（指やマウスの1pxのずれで★が落ちないように）
  const yl=V.y-anim.r.lineY*V.s;
  if(L.every(q=>Math.abs(q[1]-yl)<=snapWidth()+.01))return [0,1,anim.r.lineY];
  const [a,b]=L.map(q=>[(q[0]-V.x)/V.s,(V.y-q[1])/V.s]);
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]), n=[-(b[1]-a[1])/len,(b[0]-a[0])/len];
  return [n[0],n[1],n[0]*a[0]+n[1]*a[1]];
}
const isCut=(s,l,side)=>(l[0]*s.f[0]+l[1]*s.f[1]-l[2])*side>0;
/* 一刀で紙は2つに分かれる。どちら側が形になってもよいので、高いほうを採る */
function gameScore(){
  const l=gameLine();
  if(!l)return null;
  // 線が紙を切り分けていない（片側が空で、もう片側が紙全体）なら0点
  const all=anim.game.samples.length, one=anim.game.samples.filter(s=>isCut(s,l,1)).length;
  const other=anim.game.samples.filter(s=>isCut(s,l,-1)).length;
  anim.game.miss=!one||!other||one===all||other===all;
  if(anim.game.miss)return 0;
  let best=-1;
  for(const side of [1,-1]){
    let I=0,U=0;
    for(const s of anim.game.samples){
      const cut=isCut(s,l,side);
      if(cut&&s.inside)I++;
      if(cut||s.inside)U++;
    }
    const v=U?I/U:0;
    if(v>best){best=v;anim.game.side=side}
  }
  return best;
}
const starsOf=v=>v>=.99?3:v>=.95?2:v>=.9?1:0;
const pct=v=>(Math.floor(v*1000+1e-9)/10).toFixed(1);
/* 記録は形（頂点の座標）ごと */
const BOOK='otte.lab';
let book={};try{book=JSON.parse(localStorage.getItem(BOOK))||{}}catch(e){}
function shapeKey(list){
  let h=2166136261;
  for(const ch of list.map(p=>p.map(v=>v.toFixed(4)).join()).join(';'))h=Math.imul(h^ch.charCodeAt(0),16777619);
  return (h>>>0).toString(36);
}
const starText3=n=>'★'.repeat(n)+'☆'.repeat(3-n);
function listPresets(){
  const v=el('labPreset').value;
  el('labPreset').innerHTML=`<option value="" hidden>${tr('lab.own')}</option>`+Object.entries(PRESETS).map(([n,l])=>{const r=book[shapeKey(l)];return `<option value="${n}">${I18N.preset(n)}${r&&r.stars?' '+'★'.repeat(r.stars):''}</option>`}).join('');
  el('labPreset').value=v;
}
function finish(){
  const G=anim.game, v=G.score=gameScore();
  if(v==null){draw();return}
  const stars=starsOf(v), key=shapeKey(pts), old=book[key]||{iou:0,stars:0};
  book[key]={iou:Math.max(old.iou,v),stars:Math.max(old.stars,stars)};
  try{localStorage.setItem(BOOK,JSON.stringify(book))}catch(e){}
  listPresets();
  const box=el('labResult');
  const miss=G.miss, best=book[key].iou;
  resultFn=()=>`<b>${pct(v)}%</b> <span class="stars">${starText3(stars)}</span><br>${miss?tr('lab.notCut'):stars?tr('lab.win'):tr('lab.close')}<small>${tr('lab.best',{p:pct(best)})}</small>`;
  box.innerHTML=resultFn();
  box.hidden=false;
  // 引いた線を隠さないよう、線が上のほうなら帯は下に出す
  const low=(G.line[0][1]+G.line[1][1])/2<300;
  box.style.top=low?'auto':'40px';box.style.bottom=low?'30px':'auto';
  snip();
  // 成功したら、開いた図で形が抜け落ちる
  cancelAnimationFrame(raf);G.drop=0;
  if(stars){
    let t0=null;
    const step=now=>{
      if(!anim||anim.game!==G||G.score==null)return;
      t0=t0??now;G.drop=clamp((now-t0-300)/900);draw();
      if(G.drop<1)raf=requestAnimationFrame(step);
    };
    raf=requestAnimationFrame(step);
  }
  draw();
  if(el('labMini').getBoundingClientRect().bottom>innerHeight)el('lab').scrollIntoView({block:'start',behavior:'smooth'});
}
function drawGame(){
  const S=foldedScreen(), G=anim.game;
  g.clearRect(0,0,600,600);
  const a=Math.min(.4,2/anim.layers);
  g.fillStyle=rgba(PAPER_C,a);
  for(const group of G.groups){
    g.beginPath();
    for(const poly of group){poly.map(S).forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));g.closePath()}
    g.fill();
  }
  g.strokeStyle='rgba(255,255,255,.3)';g.lineWidth=.8;g.beginPath();
  for(const [p,q] of G.creases){g.moveTo(...S(p));g.lineTo(...S(q))}
  g.stroke();
  if(G.hint){
    // この帯の中に両端が入るように引くと、ℓ に吸いつく
    const y=S([0,anim.r.lineY])[1], w=snapWidth();
    g.fillStyle='rgba(255,200,61,.4)';g.fillRect(0,y-w,600,w*2);
  }
  if(G.line){
    const [p,q]=G.line, d=[q[0]-p[0],q[1]-p[1]], n=Math.hypot(...d)||1;
    g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(p[0]-d[0]/n*900,p[1]-d[1]/n*900);g.lineTo(p[0]+d[0]/n*900,p[1]+d[1]/n*900);g.stroke();
  }
  label(tr('lab.gameTitle'),tr('lab.gameNote'));
  // 開いた図：お題の輪郭と、抜ける所
  const c=el('labMini'), m=c.getContext('2d'), W=c.width, k=(W-8)/GN, l=gameLine();
  m.clearRect(0,0,W,W);m.fillStyle='#fbf5e9';m.fillRect(4,4,W-8,W-8);
  if(l&&!(G.score!=null&&G.miss)){
    if(G.drop){m.fillStyle='#131e42';for(const s of G.samples)if(isCut(s,l,G.side))m.fillRect(4+s.i*k,4+s.j*k,k+.5,k+.5)}
    m.save();m.globalAlpha=1-G.drop*.85;m.translate(0,G.drop*G.drop*W*.45);m.fillStyle='#e85c4e';
    for(const s of G.samples)if(isCut(s,l,G.side))m.fillRect(4+s.i*k,4+s.j*k,k+.5,k+.5);
    m.restore();
  }
  m.strokeStyle='#b97f00';m.lineWidth=2.5;path(m,result.sk.polygon.map(p=>[4+p[0]*(W-8),4+(1-p[1])*(W-8)]));m.stroke();
}
{
  let from=null;
  cv.addEventListener('pointerdown',e=>{if(anim&&anim.game){from=evPos(e);cv.setPointerCapture(e.pointerId);cancelAnimationFrame(raf);anim.game.line=null;anim.game.score=null;anim.game.drop=0;el('labResult').hidden=true;draw()}});
  cv.addEventListener('pointermove',e=>{
    if(!anim||!anim.game||!from)return;
    const q=evPos(e);
    if(Math.hypot(q[0]-from[0],q[1]-from[1])>8){anim.game.line=[from,q];anim.game.score=null;draw()}
  });
  for(const ev of ['pointerup','pointercancel'])cv.addEventListener(ev,()=>{
    if(anim&&anim.game&&from)finish();
    from=null;
  });
}
el('labGame').onclick=startGame;
el('labOnly').onchange=()=>{if(anim)draw()};
/* 紙を切る短い音（初めはオフ） */
let sound=false, audio=null;
function snip(){
  if(!sound)return;
  try{
    audio=audio||new AudioContext();audio.resume();
    const n=Math.floor(audio.sampleRate*.16), buf=audio.createBuffer(1,n,audio.sampleRate), d=buf.getChannelData(0);
    for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3)*(i%700<420?1:.3);
    const src=audio.createBufferSource(), f=audio.createBiquadFilter(), gain=audio.createGain();
    src.buffer=buf;f.type='highpass';f.frequency.value=2200;gain.gain.value=.25;
    src.connect(f).connect(gain).connect(audio.destination);src.start();
  }catch(e){}
}
window.Snip=snip;
function sndLabel(){const b=el('snd'),t=tr('snd',{on:sound});b.classList.toggle('on',sound);b.title=t;b.setAttribute('aria-label',t)}
el('snd').onclick=()=>{sound=!sound;sndLabel();snip()};
el('labHint').onclick=()=>{if(anim&&anim.game){anim.game.hint=true;draw()}};
el('labQuit').onclick=()=>{stopFold();draw()};
el('labFold').onclick=startFold;
el('labPause').onclick=()=>{if(anim)setTime(anim.t>=ENDS[3]?0:anim.t,!anim.playing)};
el('labBack').onclick=()=>{if(anim)setTime(Math.max(0,...ENDS.filter(e=>e<anim.t-.05)),false)};
el('labFwd').onclick=()=>{if(anim)setTime(ENDS.find(e=>e>anim.t+.05)??ENDS[3],false)};
el('labExit').onclick=()=>{stopFold();draw()};
function load(n){
  name=PRESETS[n]?n:'五芒星';pts=PRESETS[name].map(p=>p.slice());closed=true;
  el('labPreset').value=name;compute();
}
function evPos(e){
  const r=cv.getBoundingClientRect();
  return [(e.clientX-r.left)*600/r.width,(e.clientY-r.top)*600/r.height];
}
function paper(q){
  let p=[(q[0]-ORG)/SIZE,1-(q[1]-ORG)/SIZE].map(v=>Math.max(0,Math.min(1,v)));
  return el('labSnap').checked?p.map(v=>Math.round(v*40)/40):p;
}
const near=(q,p,r)=>{const s=toS(p);return Math.hypot(s[0]-q[0],s[1]-q[1])<r};
cv.addEventListener('pointerdown',e=>{
  if(e.button||anim)return;
  const q=evPos(e), touch=e.pointerType==='touch'?24:12;
  if(closed){
    drag=pts.findIndex(p=>near(q,p,touch));
    if(drag>=0){cv.setPointerCapture(e.pointerId);e.preventDefault()}
    return;
  }
  if(pts.length>=3&&near(q,pts[0],touch)){closed=true;compute();return}
  const p=paper(q);
  if(pts.some(o=>Math.hypot(o[0]-p[0],o[1]-p[1])<.012)){
    if(pts.length>=3){closed=true;compute()}      // 同じ所を二度押し＝閉じる
    return;
  }
  if(pts.length>=40){setMsg(()=>tr('lab.max'));return}
  pts.push(p);compute();
});
cv.addEventListener('pointermove',e=>{
  if(drag<0)return;
  const p=paper(evPos(e));
  if(p[0]===pts[drag][0]&&p[1]===pts[drag][1])return;
  pts[drag]=p;name='';el('labPreset').value='';
  const t0=performance.now();compute();quickMs=performance.now()-t0;
});
for(const ev of ['pointerup','pointercancel'])cv.addEventListener(ev,()=>{
  if(drag<0)return;
  drag=-1;
  // 重い形（ドラッグ中の計算の3倍が0.2秒を超えそうなとき）は、先に「計算中…」を出す
  if(quickMs*3<200){compute();return}
  setMsg(()=>tr('lab.busy'));
  requestAnimationFrame(()=>setTimeout(compute,0));
});
listPresets();
el('labPreset').onchange=e=>load(e.target.value);
el('labClear').onclick=()=>{pts=[];closed=false;name='';el('labPreset').value='';compute()};
el('labUndo').onclick=()=>{name='';if(closed)closed=false;else pts.pop();el('labPreset').value='';compute()};
for(const id of ['labSnap','labIn','labOut','labPerp','labWave'])el(id).onchange=draw;
el('labT').oninput=()=>{el('labWave').checked=true;draw()};
load('五芒星');
I18N.onChange(()=>{
  sndLabel();listPresets();
  el('labMsg').textContent=msgFn?msgFn():'';
  explain();
  if(anim){
    el('labStats').textContent=statsFn?statsFn():'';
    el('labHover').textContent=anim.game?tr('lab.gameHover'):HOVER_HELP();
    if(!el('labResult').hidden&&resultFn)el('labResult').innerHTML=resultFn();
  }
  draw();
});
window.Lab={
  open(n,play){if(n)load(n);else draw();if(play)startFold()},
  startFold, setTime, setSlider, startGame, record:()=>book[shapeKey(pts)]||null, ends:ENDS, claimState:state,
  /* 確認用：ℓ の位置の線を画面座標で返す */
  answerLine:()=>{const y=foldedScreen()([0,anim.r.lineY])[1];return [[100,y],[500,y]]},
  gameScore:()=>anim&&anim.game&&anim.game.score,
  hovered:()=>anim&&anim.hl?anim.hl.size:0,
  foldState:()=>anim&&{t:anim.t,playing:anim.playing,pieces:anim.pieces.length,layers:anim.layers,edgeError:anim.r.edgeError},
  presets:Object.keys(PRESETS), load, toScreen:toS,
  state:()=>({pts:pts.map(p=>p.slice()),closed,ok:!!result,perp:result?result.perp.length:0,truncated:result?result.truncated.length:0,why:el('labWhy').textContent,info:el('labInfo').textContent,claim:el('labClaim').textContent,msg:el('labMsg').textContent})
};
})();
