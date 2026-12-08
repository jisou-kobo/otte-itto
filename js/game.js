"use strict";
const TAU=Math.PI*2, BG='#131e42', PAPER='#fbf5e9';
const $=id=>document.getElementById(id);

const STAGES=[
 {name:'はじめの一枚',code:'F2 | P -0.76,0 0,0.92 0.76,0'},
 {name:'十字',code:'F2 F2 | P 0.24,0.24 1.045,0.274 0.774,0.774 0.274,1.045'},
 {name:'八方',code:'F2 F2 F2 | P 0.5,0 1.038,0.358 1.092,-0.076 ; P 0.17,0.17 0.54,0.23 0.65,0.65 0.23,0.54'},
 {name:'三つ花',code:'F2 F3 | P 0.15,0.26 0.932,0.566 0.747,0.801 0.497,0.976 ; P 0.22,0 0.464,0.124 0.74,0 0.464,-0.124'},
 {name:'六花（ろっか）',code:'F2 F2 F3 | P 0.22,0.125 0.52,0.125 0.56,0.46 0.4,0.43 ; P 0.62,0.12 0.82,0.12 1.054,0.276 0.82,0.72 ; P 0.93,0 1.095,-0.08 1.095,0.08'},
 {name:'一刀の星',code:'F2 F5 | L 0.94,0 0.29,0.211 out'},
 {name:'十二の花',code:'F2 F2 F3 F2 | P 0.52,0.139 1.095,0.02 1.0,0.43 ; P 0.18,0 0.34,0.042 0.46,0 0.34,-0.042'},
 {name:'三つ葉の紋',code:'F2 F3 | L 0.97,0 0.35,0.606 out ; P 0.2,0 0.417,0.194 0.72,0 0.417,-0.194 ; P 0.065,0.113 0.377,0.328 0.41,0.71 0.095,0.491'},
 {name:'七つ星',code:'F2 F7 | L 0.94,0 0.469,0.226 out'},
 {name:'大きな結晶',code:'F2 F2 F3 | L 1,0 0.693,0.4 out ; P 0.17,0.05 0.34,0.05 0.45,0.23 0.32,0.2 ; P 0.44,0.05 0.57,0.05 0.82,0.41 0.68,0.44 0.56,0.25 ; P 0.71,0.05 0.83,0.05 1,0.27 0.93,0.36'}
];

/* ---------- 保存 ---------- */
function load(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v??d}catch(e){return d}}
function store(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
const records=load('otte.records',{});
let book=load('otte.book',[]);

/* ---------- モデル ---------- */
const layers=folds=>folds.reduce((a,b)=>a*b,1);
const r3=v=>Math.round(v*1000)/1000;
const pt=p=>r3(p[0])+','+r3(p[1]);
function foldError(folds,f){
  if(![2,3,5,7].includes(f))return '折れるのは 半分・3つ折り・5つ折り・7つ折り だけです。';
  if(!folds.length&&f!==2)return '最初は「半分」から。平らな丸い紙を、いきなり'+f+'つ折りにはできません。';
  if(layers(folds)*f>48)return '重なりは48枚まで。これ以上は厚くて切れません。';
  return null;
}
function sideSign(a,b,p){return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])}
function lineSidePoint(a,b,side){
  if(Array.isArray(side))return side;
  const o=sideSign(a,b,[0,0]);
  if(Math.abs(o)<1e-6)throw new Error('中心を通る直線には out/in が使えません');
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  let n=[-dy/len,dx/len];               // sideSign が正になる向き
  const want=side==='out'?-Math.sign(o):Math.sign(o);
  return [(a[0]+b[0])/2+n[0]*want*.1,(a[1]+b[1])/2+n[1]*want*.1];
}
/* 切りを「消す多角形」にする */
function cutPoly(c){
  if(c.type==='P')return c.pts;
  const [a,b]=c.pts, s=lineSidePoint(a,b,c.side);
  const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
  const u=[dx/len,dy/len], k=Math.sign(sideSign(a,b,s))||1, n=[-u[1]*k,u[0]*k], B=6;
  const p=[a[0]-u[0]*B,a[1]-u[1]*B], q=[a[0]+u[0]*B,a[1]+u[1]*B];
  return [p,q,[q[0]+n[0]*B,q[1]+n[1]*B],[p[0]+n[0]*B,p[1]+n[1]*B]];
}
/* 全角・大文字小文字・空白のゆれをそろえる */
function normalizeCode(code){
  return String(code).normalize('NFKC').toUpperCase().replace(/[、，]/g,',').replace(/\s*,\s*/g,',');
}
function parseDate(code){
  const m=/^\s*D\s*(\d{4})\s*[-\/.年]?\s*(\d{1,2})\s*[-\/.月]?\s*(\d{1,2})\s*日?\s*$/.exec(normalizeCode(code));
  return m?`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`:null;
}
function parseCode(code){
  const parts=normalizeCode(code).split('|');
  if(parts.length>2)throw new Error('区切りの | は1つだけです');
  const [fs,cs='']=parts;
  const folds=[];
  for(const t of fs.replace(/F\s*(\d+)/g,' F$1 ').trim().split(/\s+/).filter(Boolean)){
    const m=/^F(\d+)$/.exec(t); if(!m)throw new Error(`折りの「${t}」が読めません（F2・F3・F5・F7 と書きます）`);
    const e=foldError(folds,+m[1]); if(e)throw new Error(e);
    folds.push(+m[1]);
  }
  const cuts=[];
  cs.split(';').map(s=>s.trim()).filter(Boolean).forEach((part,i)=>{
    const where=`${i+1}番目の切り「${part.length>30?part.slice(0,30)+'…':part}」`;
    const m=/^([PL])\s*(.*)$/.exec(part);
    if(!m)throw new Error(where+'：先頭は P（多角形）か L（直線）です');
    const type=m[1], t=m[2].trim().split(/\s+/).filter(Boolean);
    const point=w=>{const a=w.split(',');
      if(a.length!==2||!a.every(v=>v!==''&&Number.isFinite(+v)&&Math.abs(+v)<=20))throw new Error(`${where}：座標の「${w}」が読めません（x,y の形）`);
      return a.map(v=>r3(+v))};
    if(type==='P'){if(t.length<3)throw new Error(where+'：多角形は3点以上です');cuts.push({type,pts:t.map(point)})}
    else{
      if(t.length!==3)throw new Error(where+'：直線は「L 点 点 捨てる側」の3つです');
      const c={type,pts:[point(t[0]),point(t[1])],side:(t[2]==='OUT'||t[2]==='IN')?t[2].toLowerCase():point(t[2])};
      if(Math.hypot(c.pts[0][0]-c.pts[1][0],c.pts[0][1]-c.pts[1][1])<.002)throw new Error(where+'：直線の2点が同じです');
      cutPoly(c); cuts.push(c);
    }
  });
  if(cuts.length&&!folds.length)throw new Error('切る前に折ってください');
  return {folds,cuts};
}
function toCode(folds,cuts){
  let s=folds.map(f=>'F'+f).join(' ');
  if(cuts.length)s+=' | '+cuts.map(c=>c.type==='P'?'P '+c.pts.map(pt).join(' '):'L '+c.pts.map(pt).join(' ')+' '+(Array.isArray(c.side)?pt(c.side):c.side)).join(' ; ');
  return s;
}

/* ---------- 展開の描画 ---------- */
function path(g,pts){g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath()}
/* くさび [0,θ]。辺の継ぎ目に線が残らないよう pad だけ外へ広げる */
function wedgePoints(th,pad){
  const R=1.1, d=pad/Math.sin(th/2), ax=-Math.cos(th/2)*d, ay=-Math.sin(th/2)*d;
  const pts=[[ax,ay]];
  for(let i=0;i<=24;i++){const a=th*i/24;pts.push([ax+R*Math.cos(a),ay+R*Math.sin(a)])}
  return pts;
}
/* g は紙の座標系（半径1、y上向き）に設定済み。count 個の像だけ切る */
function eraseImages(g,L,polys,unit,count=L){
  const th=TAU/L;
  for(let i=0;i<count;i++){
    const j=i>>1;
    g.save();
    g.rotate(2*j*th);
    if(i&1){g.rotate(th);g.scale(1,-1);g.rotate(-th)}   // 角度θの直線で鏡映
    path(g,wedgePoints(th,.6*unit));g.clip();
    g.globalCompositeOperation='destination-out';
    g.fillStyle=g.strokeStyle='#000';g.lineWidth=unit;g.lineJoin='round';
    for(const p of polys){path(g,p);g.fill();g.stroke()}
    g.restore();
  }
}
const viewRot=L=>L>2?Math.PI/2:0;     // くさびの辺（角度0）が真上＝とがりが上を向く
function paperCanvas(size,L,cuts,rot,count){
  const c=document.createElement('canvas');c.width=c.height=size;
  const g=c.getContext('2d',{willReadFrequently:size<=200});
  const R=size/2*.94;
  g.translate(size/2,size/2);g.scale(R,-R);g.rotate(rot);
  g.fillStyle=PAPER;g.beginPath();g.arc(0,0,1,0,TAU);g.fill();
  if(L>1&&cuts.length)eraseImages(g,L,cuts.map(cutPoly),1/R,count);
  return c;
}
function drawPaper(g,size,paper){
  g.save();g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=size*.025;g.shadowOffsetY=size*.01;
  g.drawImage(paper,0,0,size,size);g.restore();
}
/* お題の「残る紙」を水色で、自分の紙（白）に重ねる */
function drawOverlay(g,size,target){
  const t=document.createElement('canvas');t.width=t.height=size;
  const x=t.getContext('2d');x.drawImage(target,0,0,size,size);
  x.globalCompositeOperation='source-in';x.fillStyle='#49b6ff';x.fillRect(0,0,size,size);
  g.save();g.globalAlpha=.45;g.drawImage(t,0,0);g.restore();
}

/* ---------- 採点 ---------- */
const N=200;
function mask(L,cuts,rot=0){
  const d=paperCanvas(N,L,cuts,rot).getContext('2d').getImageData(0,0,N,N).data;
  const R=N/2*.94, hole=new Uint8Array(N*N), inside=new Uint8Array(N*N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=y*N+x;
    if(Math.hypot(x+.5-N/2,y+.5-N/2)<R-1){inside[i]=1;if(d[i*4+3]<128)hole[i]=1}
  }
  return {hole,inside};
}
/* 切り取った所どうしの IoU。お題の過半が切り取りなら、残った紙どうしで比べる（甘くなりすぎるため） */
function iouMask(t,m){
  let th=0,ti=0;for(let i=0;i<N*N;i++){th+=t.hole[i];ti+=t.inside[i]}
  const keep=th>ti/2; let I=0,U=0;
  for(let i=0;i<N*N;i++){
    if(!t.inside[i])continue;
    const a=keep?1-t.hole[i]:t.hole[i], b=keep?1-m.hole[i]:m.hole[i];
    I+=a&b;U+=a|b;
  }
  return U?I/U:0;
}
const targets=STAGES.map(s=>{const p=parseCode(s.code),L=layers(p.folds);
  return {...p,L,parF:p.folds.length,parC:p.cuts.length,mask:mask(L,p.cuts)}});
/* ---------- きょうのお題 ---------- */
const DAILY=STAGES.length;      // targets の最後の枠を、開いている日のお題に使う
let dailyDate='';
const today=()=>{const d=new Date();return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(v=>String(v).padStart(2,'0')).join('-')};
function validDate(t){const d=new Date(t+'T00:00:00Z');return /^\d{4}-\d\d-\d\d$/.test(t)&&!isNaN(d)&&d.toISOString().slice(0,10)===t}
const dailyCache={};
function daily(date){
  if(dailyCache[date])return dailyCache[date];
  let h=2166136261;for(const ch of 'otte'+date)h=Math.imul(h^ch.charCodeAt(0),16777619);
  const rnd=()=>{h=(h+0x6D2B79F5)|0;let t=Math.imul(h^(h>>>15),1|h);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296};
  const pick=a=>a[Math.floor(rnd()*a.length)];
  let v2=null, v3=null;                // 版2・版3なら選ばれていた形
  for(let tries=0;tries<50;tries++){
    const folds=pick([[2,3],[2,2,2],[2,5],[2,2,3],[2,3,2],[2,7],[2,2,2,2],[2,3,3],[2,2,5],[2,2,2,3]]);
    const th=TAU/layers(folds), polar=(a,r)=>[r3(r*Math.cos(a)),r3(r*Math.sin(a))];
    const cuts=[];
    for(let k=pick([1,2]);k>0;k--){
      const pts=Array.from({length:pick([3,4])},()=>polar((rnd()*1.3-.15)*th,.15+rnd()*.93));
      const c=pts.reduce((a,p)=>[a[0]+p[0]/pts.length,a[1]+p[1]/pts.length],[0,0]);
      pts.sort((a,b)=>Math.atan2(a[1]-c[1],a[0]-c[0])-Math.atan2(b[1]-c[1],b[0]-c[0]));
      cuts.push({type:'P',pts});
    }
    // 針のように細い切りは遊びにくいので作り直す
    const thin=cuts.some(c=>{let A=0,P=0;c.pts.forEach((p,i)=>{const q=c.pts[(i+1)%c.pts.length];A+=p[0]*q[1]-p[1]*q[0];P+=Math.hypot(q[0]-p[0],q[1]-p[1])});return 2*Math.PI*Math.abs(A)/(P*P)<.3});
    if(rnd()<.4)cuts.push({type:'L',pts:[polar(0,.65+rnd()*.33),polar(th,.65+rnd()*.33)],side:'out'});
    // 版4：4画素を超える紙くずが無く（直径400・800・1200）、つなぎ目が太いこと。50回で作れなければ穏やかな予備の形にする
    if(thin)continue;
    const L=layers(folds), polys=cuts.map(cutPoly), old=Connect.legacyV2(L,polys);
    if(old.holeRatio<.08||old.holeRatio>.95)continue;
    if(v2===null&&old.ok)v2=toCode(folds,cuts);
    if(!Connect.legacyV3(L,polys))continue;
    if(v3===null)v3=toCode(folds,cuts);
    if(Connect.scrapFree(L,polys))return finishDaily(date,folds,cuts,false,v2,v3);
  }
  return finishDaily(date,[2,2,3],[{type:'P',pts:[[.45,0],[1.1,-.3],[1.1,.3]]}],true,v2,v3);
}
function finishDaily(date,folds,cuts,spare,v2,v3){
  const code=toCode(folds,cuts), sameV2=code===v2, sameV3=code===v3;
  // 版3か版2と同じ形の日は、その★を引き継ぐ
  const old=(sameV3&&records['Dv3:'+date])||(sameV2&&records['Dv2:'+date]);
  if(old&&!records[DAILY_KEY+date]){records[DAILY_KEY+date]={...old};store('otte.records',records)}
  return dailyCache[date]={name:'お題 '+date,code,sameV2,sameV3,folds,cuts,spare,L:layers(folds),parF:folds.length,parC:cuts.length,mask:mask(layers(folds),cuts)};
}
const DAILY_KEY='Dv4:';              // お題の版ごとに記録を分ける（旧版の記録は残す）
const recKey=i=>i===DAILY?DAILY_KEY+dailyDate:i+1;
function openDaily(date){
  if(!validDate(date))throw new Error('日付は D 2026-12-08 の形で');
  show('list');                     // 先に今の紙をしまう
  dailyDate=date;targets[DAILY]=daily(date);show('stage',DAILY);
}
function score(i){
  const t=targets[i];
  if(!st.cuts.length)return 0;
  return iouMask(t.mask,mask(layers(st.folds),st.cuts));
}

/* ---------- 状態 ---------- */
let mode='list', stage=0;
let st={folds:[],cuts:[]};
let tool='P', pending=[], hover=null, opened=false, anim=0, openCount=0, pendingFold=0, lastResult=null, openConn=null;
const saved={};   // ステージ／自由 ごとの作業中の紙

const board=$('board'), bg=board.getContext('2d');
const prev=$('prev'), pg=prev.getContext('2d');

function say(t){$('msg').textContent=t||'';fitBoards()}
/* 盤面は窓の高さに収める */
function fitBoards(){
  for(const id of ['board','lab']){
    const c=document.getElementById(id);
    if(!c.offsetParent)continue;
    const top=c.getBoundingClientRect().top+scrollY, below=id==='lab'?225:mq.matches?$('below').offsetHeight+14:10;
    const w=Math.min(600,c.parentElement.parentElement.clientWidth,Math.max(280,innerHeight-top-below))+'px';
    c.style.width=w;if(id==='board')$('boardWrap').style.width=w;
  }
}
addEventListener('resize',fitBoards);
function stopAnim(){cancelAnimationFrame(anim);anim=0}
function clearTransient(){stopAnim();pending=[];hover=null;opened=false;lastResult=null;$('confirm').hidden=true;hideCheer();$('boardWrap').classList.remove('opened')}

/* スマホで右上に重ねた「開くとこうなる」の場所（盤面の座標）。無ければ null */
function dockRect(){
  const b=$('prevBox');
  if(!b.classList.contains('dock')||b.classList.contains('big')||!board.offsetParent)return null;
  const r=board.getBoundingClientRect(), q=b.getBoundingClientRect(), k=board.width/r.width;
  if(!r.width)return null;
  return [(q.left-r.left)*k,(q.top-r.top)*k,(q.right-r.left)*k,(q.bottom-r.top)*k].map(Math.round);
}
let fitCache=null;
/* くさびの置き場所と大きさ。重ねた絵があれば、それに紙がかからない一番大きい置き方を探す */
function fitView(L){
  const th=TAU/L, W=board.width, H=board.height, box=dockRect(), key=L+'|'+box;
  if(fitCache&&fitCache.key===key)return fitCache;
  const half=th/2, w=2*Math.sin(Math.min(half,Math.PI/2));
  const R=1.15, s0=Math.min((W-20)/(w*R),(H-20)/(R+.07)), rot=Math.PI/2-half, c=Math.cos(rot), n=Math.sin(rot);
  let f={key,s:s0,ox:W/2,oy:H/2+s0*(R-.07)/2,rot,c,n};
  if(box&&L>1){
    const P=[];
    for(let i=0;i<=64;i++){const a=th*i/64;P.push([1.1*Math.cos(a),1.1*Math.sin(a)])}
    if(L>2)for(let i=0;i<=20;i++){P.push([1.1*i/20,0]);P.push([1.1*i/20*Math.cos(th),1.1*i/20*Math.sin(th)])}
    const Q=P.map(([x,y])=>[x*c-y*n,x*n+y*c]);
    const xs=Q.map(q=>q[0]), ys=Q.map(q=>q[1]), x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys);
    const pad=8, hit=(ox,oy,sc)=>Q.some(([X,Y])=>{const u=ox+X*sc, v=oy-Y*sc;return u>box[0]-pad&&u<box[2]+pad&&v>box[1]-pad&&v<box[3]+pad});
    search:for(let k=1;k>=.55;k-=.02){
      const sc=s0*k, oy=H-10+y0*sc;
      for(const ox of [W/2-(x0+x1)/2*sc, 10-x0*sc]){if(!hit(ox,oy,sc)){f={key,s:sc,ox,oy,rot,c,n};break search}}
    }
  }
  return fitCache=f;
}
function view(){                     // くさび座標 ⇔ 画面
  const L=layers(st.folds), th=TAU/L, {s,ox,oy,rot,c,n}=fitView(L);
  return {L,th,s,rot,ox,oy,
    to:p=>[ox+(p[0]*c-p[1]*n)*s, oy-(p[0]*n+p[1]*c)*s],
    from:q=>{const x=(q[0]-ox)/s,y=(oy-q[1])/s;return [x*c+y*n,-x*n+y*c]}};
}
/* 辺の近くはぴったり吸いつける */
function snap(p){
  const v=view(), tol=8/v.s;
  if(Math.hypot(p[0],p[1])<tol)return [0,0];
  for(const a of [0,v.th]){
    const u=[Math.cos(a),Math.sin(a)], k=p[0]*u[0]+p[1]*u[1];
    if(k>0&&Math.abs(u[0]*p[1]-u[1]*p[0])<tol)return [r3(u[0]*k),r3(u[1]*k)];
  }
  return [r3(p[0]),r3(p[1])];
}
const dist=(a,b)=>{const v=view();return Math.hypot(a[0]-b[0],a[1]-b[1])*v.s};

/* ---------- 描画 ---------- */
function drawBoard(){
  const W=board.width,H=board.height;
  bg.clearRect(0,0,W,H);
  if(opened){
    const L=layers(st.folds), rot=viewRot(mode==='stage'?targets[stage].L:L);
    drawPaper(bg,W,paperCanvas(W,L,st.cuts,rot,openCount));
    if(openConn&&!openConn.ok&&openCount>=L)drawFallen(bg,W,openConn,rot);
    bg.fillStyle='#9fb0d8';bg.font='14px sans-serif';bg.fillText('タップで、折った紙にもどる',14,H-14);
    return;
  }
  const v=view();
  if(v.L===1){
    drawPaper(bg,W,paperCanvas(W,1,[],0));
    bg.fillStyle='#47506e';bg.font='bold 24px sans-serif';bg.textAlign='center';
    bg.fillText('まず「半分」で折ろう',W/2,H/2);bg.textAlign='left';return;
  }
  const sector=[];
  if(v.L>2)sector.push([0,0]);
  for(let i=0;i<=64;i++){const a=v.th*i/64;sector.push([Math.cos(a),Math.sin(a)])}
  const sp=sector.map(v.to);
  // 重なりの厚み
  bg.fillStyle='#8f8a7e';
  for(let k=Math.min(5,Math.floor(v.L/2));k>0;k--){path(bg,sp.map(p=>[p[0]+k*2,p[1]+k*2]));bg.fill()}
  path(bg,sp);bg.fillStyle=PAPER;bg.fill();
  // 切り取る部分（灰色の斜線）
  const hatch=document.createElement('canvas');hatch.width=hatch.height=10;
  const h=hatch.getContext('2d');h.fillStyle='#8d93a6';h.fillRect(0,0,10,10);
  h.strokeStyle='#4d546b';h.lineWidth=2;h.beginPath();h.moveTo(0,10);h.lineTo(10,0);h.moveTo(-5,5);h.lineTo(5,-5);h.moveTo(5,15);h.lineTo(15,5);h.stroke();
  bg.save();path(bg,sp);bg.clip();bg.fillStyle=bg.createPattern(hatch,'repeat');
  for(const c of st.cuts){path(bg,cutPoly(c).map(v.to));bg.fill()}
  bg.restore();
  path(bg,sp);bg.strokeStyle='#e9a33b';bg.lineWidth=2;bg.stroke();
  // 引いた線
  bg.lineWidth=1.5;bg.strokeStyle='#d0342c';bg.setLineDash([6,4]);
  for(const c of st.cuts){
    if(c.type==='P'){path(bg,c.pts.map(v.to));bg.stroke()}
    else longLine(v,c.pts[0],c.pts[1]);
  }
  bg.setLineDash([]);
  // 作図中
  if(pending.length){
    bg.strokeStyle='#ff5a4f';bg.lineWidth=2;
    if(tool==='L'&&pending.length===2)longLine(v,pending[0],pending[1]);
    else if(tool==='L'&&hover)longLine(v,pending[0],hover);
    else{
      bg.beginPath();pending.concat(hover?[hover]:[]).map(v.to).forEach((p,i)=>i?bg.lineTo(...p):bg.moveTo(...p));bg.stroke();
    }
    pending.forEach((p,i)=>{const q=v.to(p);bg.beginPath();bg.arc(q[0],q[1],i||tool==='L'?4:8,0,TAU);bg.fillStyle='#ff5a4f';bg.fill()});
  }
  if(hover){const q=v.to(hover);bg.beginPath();bg.arc(q[0],q[1],3,0,TAU);bg.fillStyle='#ff5a4f';bg.fill()}
}
function longLine(v,a,b){
  const d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d<1e-4)return;
  const u=[(b[0]-a[0])/d,(b[1]-a[1])/d];
  bg.beginPath();bg.moveTo(...v.to([a[0]-u[0]*4,a[1]-u[1]*4]));bg.lineTo(...v.to([a[0]+u[0]*4,a[1]+u[1]*4]));bg.stroke();
}
/* 作図中の形も含めた「いま閉じたら」の切り */
function tentative(){
  const h=hover;
  if(tool==='P'){const pts=pending.concat(h?[h]:[]);return pts.length>=3?[{type:'P',pts}]:[]}
  if(pending.length===2&&h&&Math.abs(sideSign(pending[0],pending[1],h))>1e-3)return [{type:'L',pts:pending,side:h}];
  return [];
}
function drawPreview(){
  const W=prev.width, L=layers(st.folds);
  const rot=viewRot(mode==='stage'?targets[stage].L:L);
  pg.clearRect(0,0,W,W);
  drawPaper(pg,W,paperCanvas(W,L,st.cuts.concat(L>1?tentative():[]),rot));
  if(mode==='stage')drawOverlay(pg,W,paperCanvas(W,targets[stage].L,targets[stage].cuts,rot));
  if(L>1){        // いま切っているくさびの場所
    const R=W/2*.94, th=TAU/L;
    pg.save();pg.translate(W/2,W/2);pg.beginPath();if(L>2)pg.moveTo(0,0);pg.arc(0,0,R,-rot-th,-rot);pg.closePath();
    pg.strokeStyle='#e9a33b';pg.lineWidth=3;pg.setLineDash([10,8]);pg.stroke();pg.restore();
  }
}
function updateStatus(){
  const L=layers(st.folds);
  $('status').textContent=L===1?'まだ折っていません':
    `折った回数 ${st.folds.length} ・ とがり ${L/2}つ ・ 切った回数 ${st.cuts.length}`;
  document.querySelectorAll('[data-f]').forEach(b=>{
    const f=+b.dataset.f, e=foldError(st.folds,f);
    // 最初の F3 などは理由を見せるため押せるままにする
    b.disabled=!!e&&st.folds.length>0; b.title=e||'';
  });
  $('toolP').classList.toggle('on',tool==='P');$('toolL').classList.toggle('on',tool==='L');
  $('toolP').disabled=$('toolL').disabled=L===1;
  $('open').disabled=L===1||(mode==='stage'&&!st.cuts.length);
  $('open').textContent=mode==='stage'?'開いて採点':'開く';
}
const pctOf=v=>Math.floor(v*1000+1e-6)/10;      // 表示も合否も記録も小数1桁切り捨て
const passed=v=>pctOf(v)>=85;
function updateResult(){
  const el=$('result');
  el.hidden=mode!=='stage';
  if(mode!=='stage')return;
  const t=targets[stage], v=score(stage), L=layers(st.folds);
  const pc=Math.floor(pctOf(v));
  $('chip').textContent=st.cuts.length?`そっくり度 ${pc}%`:'';$('chip').style.visibility=st.cuts.length?'':'hidden';
  let html=`お題とのそっくり度 <b style="font-size:22px">${pc}%</b> <small>（85%でクリア）</small><div class="meter"><i class="${passed(v)?'ok':''}" style="width:${pc}%"></i><u></u></div>`;
  if(lastResult){
    html+=lastResult.stars?`<br><span class="stars">${'★'.repeat(lastResult.stars)}${'☆'.repeat(3-lastResult.stars)}</span> クリア！`
      :'<br>まだ一致していません。もどって直そう。';
    if(lastResult.stars===1)html+=`<br><small>${t.parF}回以内で折ると★★</small>`;
    if(lastResult.stars===2)html+=`<br><small>${t.parC}回以内で切って、紙がバラバラにならなければ★★★</small>`;
    if(!lastResult.conn.ok&&st.cuts.length)html+=`<br><b style="color:#ffb35a">✂ ${apartText(lastResult.conn)}</b>`;
  }
  if(stage===5&&lastResult?.stars)html+='<br><button class="link" id="toLab">研究室で、ふつうの紙の星の一刀切りを見る →</button>';
  if(st.cuts.length&&!passed(v)){
    if(L!==t.L)html+=`<br>💡 とがりの数が合っていないかも。お題は${t.L/2}つです`;
    else if(passed(iouMask(t.mask,mask(L,st.cuts,TAU/L))))html+='<br>💡 形は合っていそう。左右を逆にして切ってみて';
  }
  el.innerHTML=html;
  if($('toLab'))$('toLab').onclick=()=>openLab('五芒星',true);
}
/* ---------- 画面まわり ---------- */
const FOLD_NAME={2:'半分',3:'3つ折り',5:'5つ折り',7:'7つ折り'};
function foldIcon(f){            // 丸い紙を f つに分けて、1つ分を塗った小さな絵
  const r=12,c=15,seg=TAU/f,a0=-Math.PI/2,P=a=>`${(c+r*Math.cos(a)).toFixed(2)} ${(c+r*Math.sin(a)).toFixed(2)}`;
  let lines='';for(let i=0;i<f;i++)lines+=`M${c} ${c}L${P(a0+i*seg)}`;
  return `<svg viewBox="0 0 30 30"><circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="#7d8bb5" stroke-width="1.2" stroke-dasharray="2 2"/>`+
    `<path d="M${c} ${c}L${P(a0)}A${r} ${r} 0 ${seg>Math.PI?1:0} 1 ${P(a0+seg)}Z" fill="#fbf5e9"/><path d="${lines}" stroke="#e9a33b" stroke-width="1" fill="none"/></svg>`;
}
document.querySelectorAll('[data-f]').forEach(b=>{b.innerHTML=foldIcon(+b.dataset.f)+FOLD_NAME[b.dataset.f]});
const mq=matchMedia('(max-width:760px)');
function placePrev(){            // スマホは「開くとこうなる」を紙の右上に小さく重ねる
  const box=$('prevBox');
  // PCは紙を大きく左に、「開くとこうなる」と操作は右の列に
  if(mq.matches){if(box.parentElement!==$('boardWrap'))$('boardWrap').append(box);box.classList.add('dock');$('boardWrap').after($('below'))}
  else{if(box.parentElement!==$('right'))$('right').prepend(box);box.classList.remove('dock','big');box.after($('below'))}
}
mq.addEventListener('change',()=>{placePrev();fitBoards()});placePrev();
$('prevBox').onclick=()=>{if(mq.matches){$('prevBox').classList.toggle('big');drawBoard()}};
let cheerT=0;
function hideCheer(){clearTimeout(cheerT);const c=$('cheer');c.hidden=true;c.classList.remove('fade');c.innerHTML=''}
function cheer(n){               // クリアのごほうび：★がぽんと出て、雪が少し舞う
  const c=$('cheer');hideCheer();
  let h=`<div class="cs">${[0,1,2].map(i=>`<span class="${i<n?'':'off'}" style="animation-delay:${.1+i*.18}s">★</span>`).join('')}</div><div class="ct">クリア！</div>`;
  const H=c.parentElement.clientHeight;
  for(let i=0;i<14;i++)h+=`<span class="fl" style="left:${(Math.random()*96).toFixed(1)}%;font-size:${(10+Math.random()*12).toFixed(0)}px;animation-duration:${(1.8+Math.random()*1.4).toFixed(2)}s;animation-delay:${(Math.random()*.9).toFixed(2)}s;--dx:${(Math.random()*60-30).toFixed(0)}px;--h:${H}px">❄</span>`;
  c.innerHTML=h;c.hidden=false;
  cheerT=setTimeout(()=>{c.classList.add('fade');cheerT=setTimeout(hideCheer,700)},2600);
}
function render(){drawBoard();drawPreview();updateStatus();updateResult();updateHead();fitBoards()}
const starText=n=>'★'.repeat(n)+'☆'.repeat(3-n);
function updateHead(){
  if(mode!=='stage')return;
  const t=targets[stage];
  $('stageName').textContent=stage===DAILY?`きょうのお題 ${dailyDate}`:`${stage+1}. ${STAGES[stage].name}`;
  if(stage===DAILY&&dailyDate!==today())$('stageName').textContent=`${dailyDate} のお題`;
  $('parText').textContent=`目標：${t.parF}回折って${t.parC}回切る`;
  $('stageStars').textContent=starText(records[recKey(stage)]?.stars||0);
  const r=records[recKey(stage)];
  $('prevTitle').innerHTML='<b>開くとこうなる</b>';
  $('prevHelp').innerHTML=`「開くとこうなる」の見かた：水色がお題の紙です。白く見える所は切り足りない所、暗い青は切りすぎた所。点線は、いま切っている場所です。${r?`<br>これまでの最高：そっくり度 ${pctOf(r.iou).toFixed(1)}%${r.moves!=null?`・最少 ${r.moves}手`:''}`:''}`;
}

/* ---------- 操作 ---------- */
function fold(f){
  if(st.cuts.length){
    pendingFold=f;
    $('confirmText').textContent=f===2?'切ったあとは折れません。新しい紙にして、半分から折り直しますか？':`切ったあとは折れません。新しい紙では、最初に「半分」が要ります（${f}つ折りはそのあと）。`;
    $('yes').textContent=f===2?'新しい紙にして折る':'新しい紙にする';
    $('confirm').hidden=false;fitBoards();return false;
  }
  const e=foldError(st.folds,f);
  if(e){say(e);return false}
  clearTransient();st.folds.push(f);say(mode==='stage'&&stage===0?'紙の上を押して点を置き、最初の点をもう一度押すと切り抜けます':'');
  render();return true;
}
function undo(){
  if(opened){clearTransient()}
  else if(pending.length)pending.pop();
  else if(st.cuts.length){st.cuts.pop();lastResult=null}
  else st.folds.pop();
  $('confirm').hidden=true;say('');render();
}
function reset(){clearTransient();st.folds=[];st.cuts=[];say('');render()}
function addCut(c){st.cuts.push(c);pending=[];lastResult=null;say('切りました。よければ「開いて採点」');render()}
function setTool(t){if(opened)clearTransient();tool=t;pending=[];say(t==='P'?'点を置いていき、最初の点を押すと切り抜けます':'2点で線を引いて、捨てる側を押します');render()}
const connectivity=(neck=false)=>Connect.analyze(layers(st.folds),st.cuts.map(cutPoly),{r:Connect.PLAY,neck});
const apartText=c=>`紙が ${Math.max(2,c.pieces)} 片に分かれています（本物の切り紙ならこぼれ落ちます）`;
/* こぼれ落ちる紙片（紙くずと、細いくびれの先）を灰色にして点線で囲む */
function drawFallen(g,size,c,rot){
  const N2=c.size, off=document.createElement('canvas');off.width=off.height=N2;
  const x=off.getContext('2d'), img=x.createImageData(N2,N2), f=c.fallen;
  for(let i=2*N2;i<N2*N2-2*N2;i++){
    const l=f[i];
    if(!l)continue;
    const edge=[1,2,N2,2*N2].some(k=>f[i-k]!==l||f[i+k]!==l);
    const dash=((i%N2)+Math.floor(i/N2))%12<8;
    img.data.set(edge&&dash?[60,66,84,255]:[150,156,170,235],i*4);
  }
  x.putImageData(img,0,0);
  const k=size/2*.94/c.radius;
  g.save();g.translate(size/2,size/2);g.rotate(-rot);g.drawImage(off,-N2*k/2,-N2*k/2,N2*k,N2*k);g.restore();
}
function judge(){
  const t=targets[stage], v=score(stage);
  let stars=0;
  const conn=connectivity();
  if(passed(v)){stars=1;if(st.folds.length<=t.parF){stars=2;if(st.cuts.length<=t.parC&&conn.ok)stars=3}}
  const r=records[recKey(stage)]||{stars:0,iou:0,moves:null};
  r.stars=Math.max(r.stars,stars);r.iou=Math.max(r.iou,v);
  if(stars){const m=st.folds.length+st.cuts.length;r.moves=r.moves==null?m:Math.min(r.moves,m)}
  records[recKey(stage)]=r;store('otte.records',records);
  lastResult={stars,iou:v,conn};
}
function openPaper(){
  if(layers(st.folds)===1)return;
  if(window.Snip&&st.cuts.length)Snip();
  stopAnim();pending=[];hover=null;opened=true;
  if(mode==='stage')judge();
  openConn=connectivity();
  if(mode==='free'&&!openConn.ok)say(apartText(openConn));
  const L=layers(st.folds), step=Math.min(40,900/L), t0=performance.now();
  openCount=0;render();
  $('boardWrap').classList.add('opened');
  board.classList.remove('bloom');void board.offsetWidth;board.classList.add('bloom');
  const won=mode==='stage'&&lastResult&&lastResult.stars;
  const tick=now=>{
    openCount=Math.min(L,Math.max(0,Math.floor((now-t0)/step)));drawBoard();
    anim=openCount<L?requestAnimationFrame(tick):0;
    if(!anim&&won)cheer(lastResult.stars);
  };
  anim=requestAnimationFrame(tick);
}
function evPoint(e){
  const r=board.getBoundingClientRect();
  return snap(view().from([(e.clientX-r.left)*board.width/r.width,(e.clientY-r.top)*board.height/r.height]));
}
function closePoly(){
  if(tool!=='P'||pending.length<3)return;
  addCut({type:'P',pts:pending.slice()});
}
let lastTap=0;
board.addEventListener('pointerdown',e=>{
  if(e.button)return;
  const dbl=e.timeStamp-lastTap<350;lastTap=e.timeStamp;
  if(opened){clearTransient();render();return}
  if(layers(st.folds)===1){say('先に紙を折ってください');return}
  const p=evPoint(e);
  if(tool==='P'){
    if(pending.length>=3&&dist(p,pending[0])<12){closePoly();return}
    if(!pending.length||dist(p,pending[pending.length-1])>10)pending.push(p);
    else if(dbl){closePoly();return}                 // ダブルクリック／ダブルタップ
  }else{
    if(pending.length<2){if(!pending.length||dist(p,pending[0])>6)pending.push(p);if(pending.length===2)say('次に、捨てる側を押します')}
    else if(Math.abs(sideSign(pending[0],pending[1],p))>1e-3){hover=null;addCut({type:'L',pts:pending.slice(),side:p});return}
  }
  render();
});
board.addEventListener('pointermove',e=>{
  if(opened||layers(st.folds)===1)return;
  hover=evPoint(e);drawBoard();drawPreview();
});
board.addEventListener('pointerleave',()=>{if(!opened&&hover){hover=null;drawBoard();drawPreview()}});
document.addEventListener('keydown',e=>{
  if((mode!=='stage'&&mode!=='free')||['TEXTAREA','INPUT','SELECT'].includes(e.target.tagName))return;
  if(e.key==='Enter'&&tool==='P'&&pending.length>=3){e.preventDefault();closePoly()}
  if(e.key==='Escape'){pending=[];render()}
  if(e.key==='Backspace'){e.preventDefault();undo()}
});

document.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>fold(+b.dataset.f));
$('undo').onclick=undo;$('reset').onclick=reset;
$('toolP').onclick=()=>setTool('P');$('toolL').onclick=()=>setTool('L');
$('open').onclick=openPaper;
$('yes').onclick=()=>{reset();if(pendingFold===2)fold(2);else say(`新しい紙です。まず「半分」、そのあと「${pendingFold}つ折り」`)};
$('no').onclick=()=>{$('confirm').hidden=true};
$('export').onclick=()=>{$('code').value=toCode(st.folds,st.cuts);$('code').select()};
$('import').onclick=()=>{if(!$('code').value.trim()){say('コードが空です');return}try{applyCode($('code').value,false);say('読み込みました')}catch(e){say('読み込めません：'+e.message)}};

function applyCode(code,doJudge=true){
  const day=parseDate(code);
  if(day){openDaily(day);return}
  const p=parseCode(code);
  if(mode!=='stage'&&mode!=='free')show('free');
  clearTransient();st.folds=p.folds;st.cuts=p.cuts;
  if(doJudge&&mode==='stage'&&p.folds.length)judge();
  render();
}

/* ---------- 画面 ---------- */
function show(m,i){
  if(mode==='stage')saved['s'+recKey(stage)]=st; else if(mode==='free')saved.free=st;
  clearTransient();say('');
  mode=m;if(i!=null)stage=i;tool='P';
  $('listView').hidden=m!=='list';$('howView').hidden=m!=='how';
  $('playView').hidden=m!=='stage'&&m!=='free';$('labView').hidden=m!=='lab';
  $('tabStage').classList.toggle('on',m==='list'||m==='stage');
  $('tabFree').classList.toggle('on',m==='free');$('tabLab').classList.toggle('on',m==='lab');$('tabHow').classList.toggle('on',m==='how');
  $('stageBar').hidden=m!=='stage';$('bookArea').hidden=m!=='free';$('code').value='';
  if(m==='list')drawList();
  if(m==='stage'||m==='free'){
    const k=m==='free'?'free':'s'+recKey(stage);
    st=saved[k]||(saved[k]={folds:[],cuts:[]});
    if(m==='stage'){$('prevStage').disabled=stage===0||stage===DAILY;$('nextStage').disabled=stage>=STAGES.length-1}
    else{$('prevTitle').innerHTML='<b>開くとこうなる</b>';$('prevHelp').textContent='水色はありません（自由に遊ぶ）。点線は、いま切っている場所です。';drawBook()}
    render();
  }
}
function drawList(){
  const list=$('list');list.innerHTML='';
  const date=today(), t=daily(date), box=$('daily');box.innerHTML='';
  const c=paperCanvas(160,t.L,t.cuts,viewRot(t.L));c.style.width='72px';
  const d=document.createElement('button');d.className='card';d.id='dailyBtn';
  d.append(c);d.insertAdjacentHTML('beforeend',`<span><b>きょうのお題</b> <small>${date}</small><br><span class="stars">${starText(records[DAILY_KEY+date]?.stars||0)}</span></span>`);
  d.onclick=()=>openDaily(date);box.append(d);
  box.insertAdjacentHTML('beforeend','<small>毎日1問、日替わりのお題です。</small>');
  STAGES.forEach((s,i)=>{
    const b=document.createElement('button');b.className='card';b.dataset.stage=i+1;
    const c=paperCanvas(340,targets[i].L,targets[i].cuts,viewRot(targets[i].L));
    b.append(c);
    b.insertAdjacentHTML('beforeend',`<div>${i+1}. ${s.name}</div><div class="stars">${starText(records[i+1]?.stars||0)}</div>`);
    b.onclick=()=>show('stage',i);list.append(b);
  });
}
function drawBook(){
  const el=$('book');el.innerHTML=book.length?'':'<small>まだ空っぽです</small>';
  book.forEach((code,i)=>{
    let p;try{p=parseCode(code)}catch(e){return}
    const d=document.createElement('div'), c=paperCanvas(200,layers(p.folds),p.cuts,viewRot(layers(p.folds)));
    c.title=code;c.onclick=()=>{applyCode(code,false);$('code').value=code};
    const x=document.createElement('button');x.textContent='削除';
    x.onclick=()=>{book.splice(i,1);store('otte.book',book);drawBook()};
    d.append(c,x);el.append(d);
  });
}
$('save').onclick=()=>{
  if(!st.cuts.length){say('切ってから図鑑に入れてください');return}
  if(book.length>=30){say('図鑑は30個まで。どれか削除してください');return}
  book.unshift(toCode(st.folds,st.cuts));store('otte.book',book);drawBook();say('図鑑に入れました');
};
$('tabStage').onclick=()=>show('list');$('tabFree').onclick=()=>show('free');$('tabHow').onclick=()=>show('how');
$('back').onclick=()=>show('list');
$('tabLab').onclick=()=>openLab();
function openLab(preset,play){show('lab');fitBoards();Lab.open(preset,play);fitBoards()}
document.querySelectorAll('[data-lab]').forEach(b=>b.onclick=()=>openLab(b.dataset.lab));

/* ---------- 折り列ソルバー ---------- */
function solve(n){
  if(!Number.isInteger(n)||n<1||n>24)return {ok:false,text:'1〜24の整数を入れてください',orders:[]};
  const f=[];let m=2*n;
  for(let p=2;m>1;p++)while(m%p===0){f.push(p);m/=p}
  const head=`とがり ${n} → 重なり ${2*n}${f.length>1?' = '+f.join('×'):''}`;
  if(f.some(p=>p>7))return {ok:false,text:`${head} → この工房の折りボタン（2/3/5/7）では作れない`,orders:[]};
  const orders=new Set();
  const perm=(done,rest)=>{if(!rest.length)orders.add(done.map(x=>'F'+x).join(' '));
    rest.forEach((x,i)=>perm(done.concat(x),rest.slice(0,i).concat(rest.slice(i+1))))};
  perm([2],f.slice(1));
  const list=[...orders];
  return {ok:true,text:`${head} → 最少の折り：${list[0]}（${f.length}回）`,orders:list};
}
function showSolve(){
  const r=solve(Number($('solveN').value)), out=$('solveOut');
  out.innerHTML=`<p><b>${r.text}</b></p>`;
  for(const o of r.orders){
    const b=document.createElement('button');b.textContent=o+' で自由に遊ぶ';b.style.margin='0 6px 6px 0';
    b.onclick=()=>{show('free');clearTransient();st.folds=parseCode(o).folds;st.cuts=[];render()};
    out.append(b);
  }
}
$('solveN').oninput=showSolve;showSolve();
$('prevStage').onclick=()=>show('stage',stage-1);$('nextStage').onclick=()=>show('stage',stage+1);

window.game={
  applyCode, openStage:id=>show('stage',id-1), open:openPaper, fold,
  iou:id=>score(id-1), exportCode:()=>toCode(st.folds,st.cuts),
  record:id=>records[id]||null, connectivity:()=>{const c=connectivity(true);return {ok:c.ok,scraps:c.scraps,necks:c.necks,pieces:c.pieces,minNeck:c.minNeck}}, buildOk:()=>Connect.buildOk(layers(st.folds),st.cuts.map(cutPoly)), dailyInfo:d=>{const t=daily(d);return {code:t.code,spare:t.spare,sameV2:t.sameV2,sameV3:t.sameV3}}, daily:d=>daily(d).code, openDaily, stages:STAGES,
  state:()=>JSON.parse(JSON.stringify(st)),
  toScreen:p=>view().to(p), solve
};
show('list');
