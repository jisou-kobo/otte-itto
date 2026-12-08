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
  if(![2,3,5,7].includes(f))return tr('fold.only');
  if(!folds.length&&f!==2)return tr('fold.first',{f});
  if(layers(folds)*f>48)return tr('fold.max');
  return null;
}
function sideSign(a,b,p){return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])}
function lineSidePoint(a,b,side){
  if(Array.isArray(side))return side;
  const o=sideSign(a,b,[0,0]);
  if(Math.abs(o)<1e-6)throw new Error(tr('code.center'));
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
  if(parts.length>2)throw new Error(tr('code.bar'));
  const [fs,cs='']=parts;
  const folds=[];
  for(const t of fs.replace(/F\s*(\d+)/g,' F$1 ').trim().split(/\s+/).filter(Boolean)){
    const m=/^F(\d+)$/.exec(t); if(!m)throw new Error(tr('code.fold',{t}));
    const e=foldError(folds,+m[1]); if(e)throw new Error(e);
    folds.push(+m[1]);
  }
  const cuts=[];
  cs.split(';').map(s=>s.trim()).filter(Boolean).forEach((part,i)=>{
    const where=tr('code.where',{i:i+1,p:part.length>30?part.slice(0,30)+'…':part});
    const m=/^([PL])\s*(.*)$/.exec(part);
    if(!m)throw new Error(tr('code.head',{w:where}));
    const type=m[1], t=m[2].trim().split(/\s+/).filter(Boolean);
    const point=w=>{const a=w.split(',');
      if(a.length!==2||!a.every(v=>v!==''&&Number.isFinite(+v)&&Math.abs(+v)<=20))throw new Error(tr('code.pt',{w:where,p:w}));
      return a.map(v=>r3(+v))};
    if(type==='P'){if(t.length<3)throw new Error(tr('code.poly3',{w:where}));cuts.push({type,pts:t.map(point)})}
    else{
      if(t.length!==3)throw new Error(tr('code.line3',{w:where}));
      const c={type,pts:[point(t[0]),point(t[1])],side:(t[2]==='OUT'||t[2]==='IN')?t[2].toLowerCase():point(t[2])};
      if(Math.hypot(c.pts[0][0]-c.pts[1][0],c.pts[0][1]-c.pts[1][1])<.002)throw new Error(tr('code.same',{w:where}));
      cutPoly(c); cuts.push(c);
    }
  });
  if(cuts.length&&!folds.length)throw new Error(tr('code.foldFirst'));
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
const CUSTOM=STAGES.length+1;    // targets のもう1つの枠を、リンクでもらった（作った）お題に使う
let customName='', customUrl='';
const recKey=i=>i===DAILY?DAILY_KEY+dailyDate:i===CUSTOM?'C:'+targets[CUSTOM].hash:i+1;
/* 自作のお題の記録は別のキーに（コードのハッシュごと） */
const CUST=(()=>{const v=load('otte.custom',{});return {got:Array.isArray(v.got)?v.got:[],made:Array.isArray(v.made)?v.made:[],rec:v.rec&&typeof v.rec==='object'?v.rec:{}}})();
const saveCust=()=>store('otte.custom',CUST);
const getRec=i=>i===CUSTOM?CUST.rec[targets[CUSTOM].hash]:records[recKey(i)];
function setRec(i,r){if(i===CUSTOM){CUST.rec[targets[CUSTOM].hash]=r;saveCust()}else{records[recKey(i)]=r;store('otte.records',records)}}
function openDaily(date){
  if(!validDate(date))throw new Error(tr('code.date'));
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
    const top=c.getBoundingClientRect().top+scrollY, below=id==='lab'?190:mq.matches?$('info').offsetHeight+$('controls').offsetHeight+40:24;
    const w=Math.min(600,c.parentElement.parentElement.clientWidth,Math.max(280,innerHeight-top-below))+'px';
    c.style.width=w;if(id==='board')$('boardWrap').style.width=w;
  }
}
addEventListener('resize',fitBoards);
function stopAnim(){cancelAnimationFrame(anim);anim=0}
function clearTransient(){closeMake();stopAnim();pending=[];hover=null;opened=false;lastResult=null;$('confirm').hidden=true;hideCheer();$('boardWrap').classList.remove('opened')}

let fitCache=null;
function fitView(L){              // くさびを盤面いっぱいに置く大きさと位置
  if(fitCache&&fitCache.L===L)return fitCache;
  const th=TAU/L, W=board.width, H=board.height, half=th/2, w=2*Math.sin(Math.min(half,Math.PI/2));
  const R=1.15, s=Math.min((W-20)/(w*R),(H-20)/(R+.07)), rot=Math.PI/2-half;
  return fitCache={L,s,ox:W/2,oy:H/2+s*(R-.07)/2,rot,c:Math.cos(rot),n:Math.sin(rot)};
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
    bg.fillStyle='#7f8db5';bg.font='14px sans-serif';bg.fillText(tr('board.back'),16,H-16);
    return;
  }
  const v=view();
  if(v.L===1){
    drawPaper(bg,W,paperCanvas(W,1,[],0));
    bg.fillStyle='#47506e';bg.font='bold 24px sans-serif';bg.textAlign='center';
    bg.fillText(tr('board.first'),W/2,H/2);bg.textAlign='left';return;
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
  path(bg,sp);bg.strokeStyle='#cfc4ad';bg.lineWidth=2;bg.stroke();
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
    pg.strokeStyle='#7fb8ff';pg.lineWidth=3;pg.setLineDash([10,8]);pg.stroke();pg.restore();
  }
}
function updateStatus(){
  const L=layers(st.folds);
  $('status').textContent=L===1?tr('st.none'):tr('st.count',{f:st.folds.length,p:L/2,c:st.cuts.length});
  document.querySelectorAll('[data-f]').forEach(b=>{
    const f=+b.dataset.f, e=foldError(st.folds,f);
    // 最初の F3 などは理由を見せるため押せるままにする
    b.disabled=!!e&&st.folds.length>0; b.title=e||'';
  });
  $('toolP').classList.toggle('on',tool==='P');$('toolL').classList.toggle('on',tool==='L');
  $('toolP').disabled=$('toolL').disabled=L===1;
  const nextUp=mode==='stage'&&opened&&lastResult&&lastResult.stars>0;
  $('open').disabled=!nextUp&&(L===1||(mode==='stage'&&!st.cuts.length));
  $('open').textContent=nextUp?(stage<STAGES.length-1?tr('btn.next'):tr('btn.list')):mode==='stage'?tr('btn.score'):tr('btn.open');
  $('share').hidden=!nextUp;if(!nextUp&&shareBtn===$('share'))closeShare();
  $('makeQ').hidden=!(mode==='free'&&opened&&st.cuts.length);
}
const pctOf=v=>Math.floor(v*1000+1e-6)/10;      // 表示も合否も記録も小数1桁切り捨て
const passed=v=>pctOf(v)>=85;
function updateResult(){
  const el=$('result');
  $('score').hidden=mode!=='stage';$('freeInfo').hidden=mode==='stage';
  if(mode!=='stage'){el.innerHTML='';return}
  const t=targets[stage], v=score(stage), L=layers(st.folds), pc=Math.floor(pctOf(v));
  $('scoreNum').textContent=pc+'%';
  $('meterBar').style.width=pc+'%';$('meterBar').classList.toggle('ok',passed(v));
  let html='';
  if(lastResult){
    html+=lastResult.stars?`<span class="clr">${tr('res.clear',{s:'★'.repeat(lastResult.stars)})}</span>`:tr('res.miss');
    if(lastResult.stars===1)html+=`<br><small>${tr('res.two',{n:t.parF})}</small>`;
    if(lastResult.stars===2)html+=`<br><small>${tr('res.three',{n:t.parC})}</small>`;
    if(!lastResult.conn.ok&&st.cuts.length)html+=`<br><span class="warn">${apartText(lastResult.conn)}</span>`;
  }
  if(stage===5&&lastResult?.stars)html+=`<br><button class="txt" id="toLab">${tr('res.toLab')}</button>`;
  if(st.cuts.length&&!passed(v)){
    if(L!==t.L)html+=`${html?'<br>':''}${tr('res.points',{n:t.L/2})}`;
    else if(passed(iouMask(t.mask,mask(L,st.cuts,TAU/L))))html+=`${html?'<br>':''}${tr('res.mirror')}`;
  }
  el.innerHTML=html;
  if($('toLab'))$('toLab').onclick=()=>openLab('五芒星',true);
}
/* ---------- 画面まわり ---------- */
const foldName=f=>tr('foldName',{f:+f});
function foldIcon(f){            // 丸い紙を f つに分けて、1つ分を塗った小さな絵
  const r=12,c=15,seg=TAU/f,a0=-Math.PI/2,P=a=>`${(c+r*Math.cos(a)).toFixed(2)} ${(c+r*Math.sin(a)).toFixed(2)}`;
  let lines='';for(let i=0;i<f;i++)lines+=`M${c} ${c}L${P(a0+i*seg)}`;
  return `<svg viewBox="0 0 30 30"><circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke-width="1.2" stroke-dasharray="2 2"/>`+
    `<path class="pp" d="M${c} ${c}L${P(a0)}A${r} ${r} 0 ${seg>Math.PI?1:0} 1 ${P(a0+seg)}Z"/><path class="ln" d="${lines}" stroke-width="1" fill="none"/></svg>`;
}
function foldLabels(){document.querySelectorAll('[data-f]').forEach(b=>{b.innerHTML=foldIcon(+b.dataset.f)+foldName(b.dataset.f)})}
foldLabels();
const mq=matchMedia('(max-width:760px)');
mq.addEventListener('change',fitBoards);
$('prev').onclick=()=>{          // 押すと大きく見る
  const v=document.createElement('div');v.id='veil';
  const c=document.createElement('canvas');c.width=c.height=680;c.getContext('2d').drawImage(prev,0,0);
  v.append(c);v.onclick=()=>v.remove();document.body.append(v);
};
let cheerT=0;
function hideCheer(){clearTimeout(cheerT);const c=$('cheer');c.hidden=true;c.classList.remove('fade');c.innerHTML=''}
function cheer(n){               // クリアのごほうび：★がぽんと出て、雪が少し舞う
  const c=$('cheer');hideCheer();
  let h=`<div class="cs">${[0,1,2].map(i=>`<span class="${i<n?'':'off'}" style="animation-delay:${.1+i*.18}s">★</span>`).join('')}</div><div class="ct">${tr('cheer')}</div>`;
  const H=c.parentElement.clientHeight;
  for(let i=0;i<14;i++)h+=`<span class="fl" style="left:${(Math.random()*96).toFixed(1)}%;font-size:${(10+Math.random()*12).toFixed(0)}px;animation-duration:${(1.8+Math.random()*1.4).toFixed(2)}s;animation-delay:${(Math.random()*.9).toFixed(2)}s;--dx:${(Math.random()*60-30).toFixed(0)}px;--h:${H}px">❄</span>`;
  c.innerHTML=h;c.hidden=false;
  cheerT=setTimeout(()=>{c.classList.add('fade');cheerT=setTimeout(hideCheer,700)},2600);
}
function render(){drawBoard();drawPreview();updateStatus();updateResult();updateHead();fitBoards()}
const starText=n=>'★'.repeat(n)+'☆'.repeat(3-n);
const stageName=i=>I18N.stage(i)||STAGES[i].name;
function enDate(d,year){const [y,m,dd]=d.split('-').map(Number);return `${I18N.month(m)} ${dd}${year?', '+y:''}`}
const starHtml=n=>'★'.repeat(n)+(n<3?`<span class="no">${'☆'.repeat(3-n)}</span>`:'');
function updateHead(){
  if(mode!=='stage')return;
  const t=targets[stage];
  $('stageName').textContent=stage===DAILY?tr('head.daily',{d:dailyDate,e:enDate(dailyDate)}):stage===CUSTOM?customName||tr('cu.untitled'):`${stage+1}. ${stageName(stage)}`;
  if(stage===DAILY&&dailyDate!==today())$('stageName').textContent=tr('head.past',{d:dailyDate,e:enDate(dailyDate,true)});
  $('parText').textContent=tr(stage===CUSTOM?'cu.par':'head.par',{f:t.parF,c:t.parC});
  $('stageStars').innerHTML=starHtml(getRec(stage)?.stars||0);
  const r=getRec(stage);
  $('prevHelp').innerHTML=tr('help.prev')+(r?tr('help.best',{p:pctOf(r.iou).toFixed(1),m:r.moves}):'');
}

/* ---------- 操作 ---------- */
function fold(f){
  if(st.cuts.length){
    pendingFold=f;
    $('confirmText').textContent=f===2?tr('cf.half'):tr('cf.other',{f});
    $('yes').textContent=f===2?tr('cf.yesHalf'):tr('cf.yes');
    $('confirm').hidden=false;fitBoards();return false;
  }
  const e=foldError(st.folds,f);
  if(e){say(e);return false}
  clearTransient();st.folds.push(f);say(mode==='stage'&&stage===0?tr('say.firstCut'):'');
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
function askReset(){
  if(!st.folds.length&&!st.cuts.length)return;
  pendingFold=-1;$('confirmText').textContent=tr('cf.reset');$('yes').textContent=tr('cf.yesReset');$('confirm').hidden=false;
}
function addCut(c){st.cuts.push(c);pending=[];lastResult=null;say(tr('say.cut'));render()}
function setTool(t){if(opened)clearTransient();tool=t;pending=[];say(t==='P'?tr('say.toolP'):tr('say.toolL'));render()}
const connectivity=(neck=false)=>Connect.analyze(layers(st.folds),st.cuts.map(cutPoly),{r:Connect.PLAY,neck});
const apartText=c=>tr('apart',{n:Math.max(2,c.pieces)});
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
  const r=getRec(stage)||{stars:0,iou:0,moves:null};
  r.stars=Math.max(r.stars,stars);r.iou=Math.max(r.iou,v);
  if(stars){const m=st.folds.length+st.cuts.length;r.moves=r.moves==null?m:Math.min(r.moves,m)}
  setRec(stage,r);
  lastResult={stars,iou:v,conn};
}
function openPaper(){
  if(layers(st.folds)===1)return;
  if(window.Snip&&st.cuts.length)Snip();
  stopAnim();pending=[];hover=null;opened=true;
  if(mode==='stage')judge();
  openConn=connectivity();
  say(mode==='free'&&!openConn.ok?apartText(openConn):'');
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
  if(layers(st.folds)===1){say(tr('say.foldFirst'));return}
  const p=evPoint(e);
  if(tool==='P'){
    if(pending.length>=3&&dist(p,pending[0])<12){closePoly();return}
    if(!pending.length||dist(p,pending[pending.length-1])>10)pending.push(p);
    else if(dbl){closePoly();return}                 // ダブルクリック／ダブルタップ
  }else{
    if(pending.length<2){if(!pending.length||dist(p,pending[0])>6)pending.push(p);if(pending.length===2)say(tr('say.side'))}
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
$('undo').onclick=undo;$('reset').onclick=askReset;
$('toolP').onclick=()=>setTool('P');$('toolL').onclick=()=>setTool('L');
$('open').onclick=()=>{if(mode==='stage'&&opened&&lastResult&&lastResult.stars>0){stage<STAGES.length-1?show('stage',stage+1):show('list');return}openPaper()};
$('yes').onclick=()=>{reset();if(pendingFold===-1)return;if(pendingFold===2)fold(2);else say(tr('say.newSheet',{f:pendingFold}))};
$('no').onclick=()=>{$('confirm').hidden=true};
$('export').onclick=()=>{$('code').value=toCode(st.folds,st.cuts);$('code').select()};
$('import').onclick=()=>{if(!$('code').value.trim()){say(tr('code.empty'));return}try{applyCode($('code').value,false);say(tr('code.loaded'))}catch(e){say(tr('code.fail',{m:e.message}))}};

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
  $('listMsg').hidden=true;$('listView').hidden=m!=='list';$('howView').hidden=m!=='how';
  $('playView').hidden=m!=='stage'&&m!=='free';$('labView').hidden=m!=='lab';
  $('tabStage').classList.toggle('on',m==='list'||m==='stage');
  $('tabFree').classList.toggle('on',m==='free');$('tabLab').classList.toggle('on',m==='lab');$('tabHow').classList.toggle('on',m==='how');
  $('stageBar').hidden=m!=='stage';$('playView').classList.toggle('stg',m==='stage');$('bookArea').hidden=m!=='free';$('code').value='';
  if(m==='list')drawList();
  if(m==='stage'||m==='free'){
    const k=m==='free'?'free':'s'+recKey(stage);
    st=saved[k]||(saved[k]={folds:[],cuts:[]});
    if(m==='stage'){$('prevStage').disabled=stage===0||stage>=DAILY;$('nextStage').disabled=stage>=STAGES.length-1}
    else{$('prevHelp').textContent=tr('help.free');drawBook()}
    render();
  }
}
function drawList(){
  const list=$('list');list.innerHTML='';drawCustom();
  const date=today(), t=daily(date), box=$('daily'), [y,mo,dd]=date.split('-').map(Number);
  box.innerHTML='';box.append(paperCanvas(224,t.L,t.cuts,viewRot(t.L)));
  box.insertAdjacentHTML('beforeend',`<div class="dt"><div class="note">${tr('daily.note')}</div><div class="dname">${tr('daily.name',{m:mo,d:dd})}</div><div class="stars">${starHtml(records[DAILY_KEY+date]?.stars||0)}</div></div><button class="main dbtn">${tr('daily.btn')}</button><span class="chev">›</span>`);
  box.onclick=()=>openDaily(date);box.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openDaily(date)}};
  STAGES.forEach((s,i)=>{
    const b=document.createElement('button');b.className='card';b.dataset.stage=i+1;
    b.append(paperCanvas(300,targets[i].L,targets[i].cuts,viewRot(targets[i].L)));
    b.insertAdjacentHTML('beforeend',`<span class="nm">${i+1}. ${stageName(i)}</span><span class="stars">${starHtml(records[i+1]?.stars||0)}</span>`);
    b.onclick=()=>show('stage',i);list.append(b);
  });
}
$('howStars').onclick=()=>{$('starsHelp').hidden=!$('starsHelp').hidden};
function drawBook(){
  const el=$('book');el.innerHTML=book.length?'':`<div class="empty">${tr('book.empty')}</div>`;
  book.forEach((code,i)=>{
    let p;try{p=parseCode(code)}catch(e){return}
    const d=document.createElement('div');d.className='bk';const c=paperCanvas(200,layers(p.folds),p.cuts,viewRot(layers(p.folds)));
    c.title=code;c.onclick=()=>{applyCode(code,false);$('code').value=code};
    const x=document.createElement('button');x.className='x';x.textContent='×';x.title=tr('book.del');x.setAttribute('aria-label',tr('book.del'));
    x.onclick=()=>{book.splice(i,1);store('otte.book',book);drawBook()};
    d.append(c,x);el.append(d);
  });
}
$('save').onclick=()=>{
  if(!st.cuts.length){say(tr('book.cutFirst'));return}
  if(book.length>=30){say(tr('book.full'));return}
  book.unshift(toCode(st.folds,st.cuts));store('otte.book',book);drawBook();say(tr('book.saved'));
};
$('tabStage').onclick=()=>show('list');$('tabFree').onclick=()=>show('free');$('tabHow').onclick=()=>show('how');
$('back').onclick=()=>show('list');
$('tabLab').onclick=()=>openLab();
function openLab(preset,play){show('lab');fitBoards();Lab.open(preset,play);fitBoards()}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-lab]');if(b)openLab(b.dataset.lab)});   // 言語を切り替えると作り直されるので委ねる

/* ---------- 折り列ソルバー ---------- */
function solve(n){
  if(!Number.isInteger(n)||n<1||n>24)return {ok:false,text:tr('sv.range'),orders:[]};
  const f=[];let m=2*n;
  for(let p=2;m>1;p++)while(m%p===0){f.push(p);m/=p}
  const head=tr('sv.head',{n,l:2*n,f:f.length>1?' = '+f.join('×'):''});
  if(f.some(p=>p>7))return {ok:false,text:tr('sv.no',{h:head}),orders:[]};
  const orders=new Set();
  const perm=(done,rest)=>{if(!rest.length)orders.add(done.map(x=>'F'+x).join(' '));
    rest.forEach((x,i)=>perm(done.concat(x),rest.slice(0,i).concat(rest.slice(i+1))))};
  perm([2],f.slice(1));
  const list=[...orders];
  return {ok:true,text:tr('sv.ok',{h:head,o:list[0],n:f.length}),orders:list};
}
function showSolve(){
  const r=solve(Number($('solveN').value)), out=$('solveOut');
  out.innerHTML=`<p><b>${r.text}</b></p>`;
  for(const o of r.orders){
    const b=document.createElement('button');b.textContent=tr('sv.play',{o});b.style.margin='0 6px 6px 0';
    b.onclick=()=>{show('free');clearTransient();st.folds=parseCode(o).folds;st.cuts=[];render()};
    out.append(b);
  }
}
$('solveN').oninput=showSolve;showSolve();
/* つまみより左を塗る */
document.querySelectorAll('input[type=range]').forEach(r=>{const u=()=>r.style.setProperty('--p',(r.value-r.min)/((r.max-r.min)||1)*100+'%');r.addEventListener('input',u);new MutationObserver(u).observe(r,{attributes:true});u()});
$('prevStage').onclick=()=>show('stage',stage-1);$('nextStage').onclick=()=>show('stage',stage+1);

/* ---------- シェア（自動では投稿しない。開くのは投稿画面まで） ---------- */
const SITE='https://jisou-kobo.github.io/otte-itto/';
function shareData(){
  if(mode!=='stage'||!lastResult||!lastResult.stars)return null;
  const s=starText(lastResult.stars);
  if(stage===DAILY){
    const [,m,d]=dailyDate.split('-').map(Number);
    return {text:tr('sh.daily',{m,d,s,today:dailyDate===today()}),url:SITE+'#d='+dailyDate};
  }
  if(stage===CUSTOM)return {text:tr('sh.custom',{n:customName,s,f:st.folds.length,c:st.cuts.length}),url:customUrl};
  return {text:tr('sh.stage',{n:stageName(stage),s,f:st.folds.length,c:st.cuts.length}),url:SITE+'#s='+(stage+1)};
}
/* スマホ（指で触る端末）は OS の共有シート、パソコンはリンクの小窓。小窓は押したボタンの上に出す */
const touchOnly=()=>matchMedia('(hover:none) and (pointer:coarse)').matches;
let shareCur=null, shareBtn=null;
function startShare(d,btn){
  if(!d)return;
  if(!$('shareMenu').hidden&&shareBtn===btn){closeShare();return}
  if(navigator.share&&touchOnly()){
    navigator.share({title:document.title,text:d.text,url:d.url}).catch(e=>{if(e&&e.name!=='AbortError')openShareMenu(d,btn)});
    return;
  }
  openShareMenu(d,btn);
}
function openShareMenu(d,btn){
  closeShare();shareCur=d;shareBtn=btn;btn.parentElement.append($('shareMenu'));
  const enc=encodeURIComponent, both=d.text+'\n'+d.url;
  $('shX').href=`https://x.com/intent/post?text=${enc(d.text)}&url=${enc(d.url)}`;
  $('shThreads').href=`https://www.threads.net/intent/post?text=${enc(both)}`;
  $('shLine').href=`https://social-plugins.line.me/lineit/share?url=${enc(d.url)}`;
  $('shBsky').href=`https://bsky.app/intent/compose?text=${enc(both)}`;
  $('shareMenu').hidden=false;btn.setAttribute('aria-expanded','true');
}
function closeShare(){$('shareMenu').hidden=true;if(shareBtn)shareBtn.setAttribute('aria-expanded','false')}
function copyText(text){
  const fallback=()=>{const a=document.createElement('textarea');a.value=text;a.setAttribute('readonly','');a.style.position='fixed';a.style.opacity='0';document.body.append(a);a.select();
    let ok=false;try{ok=document.execCommand('copy')}catch(e){}a.remove();return ok};
  if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(text).then(()=>true,()=>fallback());
  return Promise.resolve(fallback());
}
const copied=ok=>say(tr(ok?'sh.copied':'sh.copyFail'));
$('share').onclick=()=>startShare(shareData(),$('share'));
$('shareMenu').addEventListener('click',e=>{if(e.target.closest('a'))setTimeout(closeShare,0)});
$('shCopy').onclick=()=>{const d=shareCur;closeShare();if(d)copyText(d.url).then(copied)};
document.addEventListener('pointerdown',e=>{if(!$('shareMenu').hidden&&!e.target.closest('#shareMenu,.shbtn'))closeShare()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('shareMenu').hidden){closeShare();if(shareBtn)shareBtn.focus()}});

/* ---------- 自作のお題（リンクで渡す。サーバーなし） ----------
 * URL：#q=<コード>&n=<名前>。コードは読みやすいまま縮める：「 | 」→「~」、空白と「 ; 」→「_」、先頭の 0. → .
 * 例：F2 F2 F3 | P 0.2,0.1 0.8,0.1 0.5,0.3 ; L 0.9,0 0.6,0.25 out → F2_F2_F3~P_.2,.1_.8,.1_.5,.3_L_.9,0_.6,.25_out */
const LIM={folds:5,cuts:6,pts:12,len:600};
function packCode(code){
  const z=t=>t.replace(/(^|[ ,])(-?)0\.(?=\d)/g,'$1$2.');
  const [f,c]=code.split(' | ');
  return z(f).replace(/ /g,'_')+(c?'~'+z(c).replace(/ ; /g,'_').replace(/ /g,'_'):'');
}
function unpackCode(q){
  if(typeof q==='string'&&q.length>LIM.len)throw new Error('long');
  if(typeof q!=='string'||!q||!/^[A-Za-z0-9_.,~-]+$/.test(q))throw new Error('format');
  const parts=q.split('~');if(parts.length>2)throw new Error('format');
  return parts[0].replace(/_/g,' ')+(parts.length>1?' | '+parts[1].replace(/_(?=[PLpl]_)/g,' ; ').replace(/_/g,' '):'');
}
const cleanName=n=>Array.from(String(n||'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g,'').trim()).slice(0,16).join('').trim();
const hashCode=c=>{let h=2166136261;for(const ch of c)h=Math.imul(h^ch.charCodeAt(0),16777619);return (h>>>0).toString(36)};
function checkCustom(code){
  if(typeof code!=='string'||code.length>LIM.len)return {err:'long'};
  let p;try{p=parseCode(code)}catch(e){return {err:'read'}}
  if(!p.folds.length||!p.cuts.length)return {err:'empty'};
  if(p.folds.length>LIM.folds)return {err:'folds'};
  if(p.cuts.length>LIM.cuts)return {err:'cuts'};
  if(p.cuts.some(c=>c.pts.length>LIM.pts))return {err:'pts'};
  const canon=toCode(p.folds,p.cuts);
  if(canon.length>LIM.len)return {err:'long'};
  const L=layers(p.folds), c=Connect.analyze(L,p.cuts.map(cutPoly),{r:Connect.PLAY});
  if(c.holeRatio<.005)return {err:'nothing'};
  if(!c.ok)return {err:'apart'};
  return {ok:true,p,L,code:canon,hash:hashCode(canon)};
}
const customLink=(code,name)=>SITE+'#q='+packCode(code)+(name?'&n='+encodeURIComponent(name):'');
function remember(list,code,name,h){
  const i=list.findIndex(x=>x.h===h);if(i>=0)list.splice(i,1);
  list.unshift({c:code,n:name,h,t:Date.now()});list.length=Math.min(list.length,20);saveCust();
}
function openCustom(code,name,mine){
  const v=checkCustom(code);
  if(!v.ok){badCustom(v.err);return false}
  name=cleanName(name);
  show('list');
  targets[CUSTOM]={name,code:v.code,hash:v.hash,folds:v.p.folds,cuts:v.p.cuts,L:v.L,parF:v.p.folds.length,parC:v.p.cuts.length,mask:mask(v.L,v.p.cuts)};
  customName=name;customUrl=customLink(v.code,name);
  if(!mine&&!CUST.made.some(x=>x.h===v.hash))remember(CUST.got,v.code,name,v.hash);
  show('stage',CUSTOM);return true;
}
function badCustom(err){
  show('list');
  const m=$('listMsg');m.textContent=tr('cu.bad');
  if(err&&err!=='format'){const sm=document.createElement('small');sm.textContent=tr('mk.err.'+err);m.append(sm)}
  m.hidden=false;scrollTo(0,0);
}
function drawCustom(){
  const area=$('customArea');area.innerHTML='';
  for(const [k,list] of [['got',CUST.got],['made',CUST.made]]){
    if(!list.length)continue;
    const sec=document.createElement('section');sec.className='csec';
    const head=document.createElement('div');head.className='bhead';
    const h=document.createElement('h2');h.textContent=tr(k==='got'?'cu.got':'cu.made');head.append(h);
    const grid=document.createElement('div');grid.className='clist';
    list.forEach((it,i)=>{
      let p;try{p=parseCode(it.c)}catch(e){return}
      const L=layers(p.folds), w=document.createElement('div');w.className='cwrap';
      const b=document.createElement('button');b.className='card';
      const nm=document.createElement('span');nm.className='nm';nm.textContent=it.n||tr('cu.untitled');
      const sr=document.createElement('span');sr.className='stars';sr.innerHTML=starHtml(CUST.rec[it.h]?.stars||0);
      b.append(paperCanvas(300,L,p.cuts,viewRot(L)),nm,sr);
      b.onclick=()=>openCustom(it.c,it.n,k==='made');
      const x=document.createElement('button');x.className='x';x.textContent='×';x.title=x.ariaLabel=tr('book.del');x.setAttribute('aria-label',tr('book.del'));
      x.onclick=()=>{list.splice(i,1);saveCust();drawCustom()};
      w.append(b,x);grid.append(w);
    });
    sec.append(head,grid);area.append(sec);
  }
}
/* 自由に遊ぶ：開いた形をお題にする */
let made=null;
function closeMake(){if($('makePanel').hidden)return;$('makePanel').hidden=true;if(shareBtn===$('mkShare'))closeShare()}
$('makeQ').onclick=()=>{
  if(!$('makePanel').hidden){closeMake();return}
  const v=checkCustom(toCode(st.folds,st.cuts));
  if(!v.ok){say(tr('mk.err.'+v.err));return}
  made=v;$('mkOut').hidden=true;$('mkForm').hidden=false;$('mkName').value='';$('makePanel').hidden=false;
  $('makePanel').scrollIntoView({block:'nearest',behavior:'smooth'});$('mkName').focus({preventScroll:true});
};
function createLink(){
  if(!made)return;
  const name=cleanName($('mkName').value);$('mkName').value=name;
  const url=customLink(made.code,name);
  remember(CUST.made,made.code,name,made.hash);
  made.name=name;made.url=url;
  $('mkUrl').value=url;$('mkOut').hidden=false;$('mkForm').hidden=true;say(tr('mk.made'));
  $('makePanel').scrollIntoView({block:'nearest',behavior:'smooth'});
}
$('mkGo').onclick=createLink;
$('mkName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();createLink()}});
$('mkUrl').onfocus=()=>$('mkUrl').select();
$('mkCopy').onclick=()=>{if(made&&made.url)copyText(made.url).then(copied)};
$('mkShare').onclick=()=>{if(made&&made.url)startShare({text:tr('sh.made',{n:made.name}),url:made.url},$('mkShare'))};
$('mkClose').onclick=closeMake;

/* ---------- 言語 ---------- */
$('lang').onclick=()=>I18N.set(I18N.lang==='en'?'ja':'en');
I18N.onChange(()=>{
  foldLabels();closeShare();closeMake();$('listMsg').hidden=true;$('confirm').hidden=true;hideCheer();say('');
  if(mode==='list')drawList();
  if(mode==='stage'||mode==='free'){if(mode==='free'){$('prevHelp').textContent=tr('help.free');drawBook()}render()}
  showSolve();
});

/* ---------- 直接開く：#s=6（ステージ）・#d=2026-12-08（その日のお題） ---------- */
function openFromHash(){
  const h=location.hash, s=/^#s=(\d+)$/.exec(h), d=/^#d=(\d{4}-\d\d-\d\d)$/.exec(h);
  let done=false;
  if(/^#q=/.test(h)){
    // 開けても開けなくても、アドレス欄からは消す（再読み込みしても「もらったお題」に残っている）
    let code=null,name='',err='format';
    try{const q=new URLSearchParams(h.slice(1));code=unpackCode(q.get('q'));name=q.get('n')||''}catch(e){if(e.message==='long')err='long'}
    if(code==null)badCustom(err);else openCustom(code,name,false);
    done=true;
  }
  if(s&&+s[1]>=1&&+s[1]<=STAGES.length){show('stage',+s[1]-1);done=true}
  else if(d&&validDate(d[1])){openDaily(d[1]);done=true}
  if(done)try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}
}
addEventListener('hashchange',openFromHash);

window.game={
  applyCode, openStage:id=>show('stage',id-1), open:openPaper, fold,
  iou:id=>score(id-1), exportCode:()=>toCode(st.folds,st.cuts),
  record:id=>records[id]||null, connectivity:()=>{const c=connectivity(true);return {ok:c.ok,scraps:c.scraps,necks:c.necks,pieces:c.pieces,minNeck:c.minNeck}}, buildOk:()=>Connect.buildOk(layers(st.folds),st.cuts.map(cutPoly)), dailyInfo:d=>{const t=daily(d);return {code:t.code,spare:t.spare,sameV2:t.sameV2,sameV3:t.sameV3}}, daily:d=>daily(d).code, openDaily, stages:STAGES,
  state:()=>JSON.parse(JSON.stringify(st)),
  toScreen:p=>view().to(p), solve, shareData,
  custom:{pack:packCode,unpack:unpackCode,check:c=>{const v=checkCustom(c);return v.ok?{ok:true,code:v.code}:v},link:customLink,open:openCustom,store:()=>JSON.parse(JSON.stringify(CUST))}
};
show('list');
openFromHash();
