/* 直線骨格（straight skeleton）と一刀切りの垂線。DOM に触らない純粋な計算。
 *
 * 方法：波面を時間で進めるイベント法。次のイベント時刻まで進めたら、その瞬間の波面を
 * 「点の重なり・点が辺に乗る・辺が往復で重なる」の3つについて一括で整理し、
 * 角度順で輪をつなぎ直す。同時に起きるイベントや1点への集中も同じ手順で扱える。
 */
(function (root) {
'use strict';
const EPS = 1e-8, FAR = 50, TAU = Math.PI * 2;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const len = a => Math.hypot(a[0], a[1]);
const at = (v, t) => [v.p[0] + v.v[0] * (t - v.t), v.p[1] + v.v[1] * (t - v.t)];

function area(P) {
  let s = 0;
  for (let i = 0; i < P.length; i++) s += cross(P[i], P[(i + 1) % P.length]);
  return s / 2;
}
function segDist(p, a, b) {
  const d = sub(b, a), l2 = dot(d, d);
  const k = l2 ? Math.max(0, Math.min(1, dot(sub(p, a), d) / l2)) : 0;
  return len(sub(p, [a[0] + d[0] * k, a[1] + d[1] * k]));
}
function inPolygon(p, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
/* 単純多角形でなければ理由を返す */
function validate(P) {
  const n = P.length;
  if (n < 3) return '頂点は3つ以上必要です';
  if (n > 40) return '頂点は40個までです';
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const a = P[i], b = P[(i + 1) % n];
    if (j === i || j === (i + 1) % n) continue;
    if (segDist(P[j], a, b) < 1e-6) return '頂点がほかの辺や頂点に重なっています';
    const c = P[j], d = P[(j + 1) % n];
    if ((j + 1) % n === i) continue;
    const s1 = cross(sub(b, a), sub(c, a)), s2 = cross(sub(b, a), sub(d, a));
    const s3 = cross(sub(d, c), sub(a, c)), s4 = cross(sub(d, c), sub(b, c));
    if (s1 * s2 < 0 && s3 * s4 < 0) return '辺が交差しています';
  }
  if (Math.abs(area(P)) < 1e-6) return '面積がありません';
  return null;
}

function velocity(na, nb) {
  const d = cross(na, nb);
  if (Math.abs(d) < 1e-11) return [na[0], na[1]];
  return [(nb[1] - na[1]) / d, (na[0] - nb[0]) / d];
}

/* P の左側へ縮んでいく波面を追う。反時計回りなら内側、時計回りなら外側の骨格 */
function simulate(P) {
  const n = P.length;
  const E = P.map((a, i) => {
    const d = sub(P[(i + 1) % n], a), l = len(d), u = [d[0] / l, d[1] / l], nm = [-u[1], u[0]];
    return { d: u, n: nm, c: dot(nm, a) };
  });
  const vertex = (a, b, p, t) => ({ a, b, p, t, v: velocity(E[a].n, E[b].n) });
  const nodes = [], arcs = [], rays = [], snapshots = [];
  function node(p, t) {
    for (let i = 0; i < nodes.length; i++)
      if (len(sub(nodes[i].p, p)) < 1e-7 && Math.abs(nodes[i].t - t) < 1e-7) return i;
    nodes.push({ p, t });
    return nodes.length - 1;
  }
  function arc(p, tp, q, tq, a, b) {
    if (a === b || len(sub(p, q)) < 1e-7) return;
    const i = node(p, tp), j = node(q, tq);
    if (i !== j) arcs.push({ a: i, b: j, faces: [a, b] });
  }
  // 輪の i 番目の頂点は辺 a（手前）と辺 b（次）の間。辺 b は i → i+1
  let loops = [P.map((p, i) => vertex((i + n - 1) % n, i, p, 0))];
  P.forEach(p => node(p, 0));
  let now = 0;
  snapshots.push({ t: 0, loops });

  for (let step = 0; loops.length; step++) {
    if (step > 6 * n + 50) throw new Error('イベントが終わりません');
    // 次のイベント時刻
    let T = Infinity;
    for (const L of loops) {
      const m = L.length;
      for (let i = 0; i < m; i++) {
        const u = L[i], w = L[(i + 1) % m], e = E[u.b];
        const pu = at(u, now), pw = at(w, now);
        const l = dot(sub(pw, pu), e.d), rate = dot(sub(w.v, u.v), e.d);
        if (rate < -1e-10) { const t = now - l / rate; if (t > now + 1e-10 && t < T) T = t; }
        for (let k = 0; k < m; k++) {
          if (k === i || k === (i + 1) % m) continue;
          const r = L[k], pr = at(r, now);
          const s = dot(e.n, pr) - e.c - now, sr = dot(e.n, r.v) - 1;
          if (sr > -1e-10) continue;
          const t = now - s / sr;
          if (!(t > now + 1e-10 && t < T)) continue;
          const q = at(r, t), qu = at(u, t), qw = at(w, t);
          const x = dot(sub(q, qu), e.d), xl = dot(sub(qw, qu), e.d);
          if (x > -EPS && x < xl + EPS) T = t;
        }
      }
    }
    if (T === Infinity) break;
    now = T;

    // その瞬間の点をまとめる
    const pts = [], old = [];
    const pid = p => {
      for (let i = 0; i < pts.length; i++) if (len(sub(pts[i], p)) < 1e-7) return i;
      pts.push(p); old.push([]);
      return pts.length - 1;
    };
    const ids = loops.map(L => L.map(v => { const i = pid(at(v, T)); old[i].push(v); return i; }));
    const event = new Set();
    old.forEach((o, i) => { if (o.length > 1) event.add(i); });
    // 辺に乗った点で辺を分ける
    let segs = [];
    loops.forEach((L, li) => L.forEach((u, i) => {
      const A = ids[li][i], B = ids[li][(i + 1) % L.length];
      if (A === B) return;
      const a = pts[A], d = sub(pts[B], a), l = len(d), mid = [];
      pts.forEach((p, k) => {
        if (k === A || k === B) return;
        const r = sub(p, a), x = dot(r, d) / l;
        if (x > 0 && x < l && Math.abs(cross(d, r)) / l < 1e-7) { mid.push([x, k]); event.add(k); }
      });
      mid.sort((p, q) => p[0] - q[0]);
      let prev = A;
      for (const [, k] of mid) { segs.push({ e: u.b, from: prev, to: k }); prev = k; }
      segs.push({ e: u.b, from: prev, to: B });
    }));
    // 往復で重なった辺は、つぶれて骨格の辺（尾根）になる
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (!s) continue;
      const j = segs.findIndex((r, k) => k !== i && r && r.from === s.to && r.to === s.from);
      if (j < 0) continue;
      arc(pts[s.from], T, pts[s.to], T, s.e, segs[j].e);
      event.add(s.from); event.add(s.to);
      segs[i] = segs[j] = null;
    }
    segs = segs.filter(Boolean);
    // 消える頂点の通り道を骨格に記録
    for (const i of event) for (const v of old[i]) arc(v.p, v.t, pts[i], T, v.a, v.b);
    // 輪をつなぎ直す（内側＝左を保つ向きで、角度順に次の辺を選ぶ）
    const out = pts.map(() => []);
    segs.forEach(s => out[s.from].push(s));
    const used = new Set();
    for (const s of segs) {
      const P0 = pts[s.to], back = sub(pts[s.from], P0), ref = Math.atan2(back[1], back[0]);
      let best = null, bd = Infinity;
      for (const r of out[s.to]) {
        const d = sub(pts[r.to], P0);
        let cw = (ref - Math.atan2(d[1], d[0])) % TAU;
        if (cw <= 1e-9) cw += TAU;
        if (cw < bd) { bd = cw; best = r; }
      }
      if (!best || used.has(best)) throw new Error('波面をつなぎ直せません');
      used.add(best); s.next = best;
    }
    const next = [], seen = new Set();
    for (const s0 of segs) {
      if (seen.has(s0)) continue;
      const cyc = [];
      for (let s = s0; !seen.has(s); s = s.next) { seen.add(s); cyc.push(s); }
      next.push(cyc.map((s, i) => {
        const prev = cyc[(i + cyc.length - 1) % cyc.length], k = s.from;
        if (!event.has(k)) return old[k][0];
        return vertex(prev.e, s.e, pts[k], T);
      }));
    }
    loops = next;
    snapshots.push({ t: T, loops });
  }
  // 残った輪は無限に広がる（外側のみ）
  for (const L of loops) for (const v of L) {
    if (v.a === v.b) continue;
    const q = at(v, now + 1), d = sub(q, at(v, now)), l = len(d);
    rays.push({ a: node(v.p, v.t), dir: [d[0] / l, d[1] / l], faces: [v.a, v.b] });
  }
  return { nodes, arcs, rays, snapshots, E, unbounded: loops.length > 0 };
}

/* 時刻 t の波面（多角形の配列） */
function wavefront(sim, t) {
  let s = sim.snapshots[0];
  for (const x of sim.snapshots) if (x.t <= t) s = x;
  return s.loops.map(L => L.map(v => at(v, t)));
}

/* 元の辺ごとの面。外側の無限の面は FAR の長さで閉じる */
function facesOf(P, sim) {
  const n = P.length;
  return P.map((_, i) => {
    const pts = sim.nodes.map(x => x.p), links = [];
    for (const a of sim.arcs) if (a.faces.includes(i)) links.push([a.a, a.b]);
    const far = [];
    for (const r of sim.rays) if (r.faces.includes(i)) {
      const p = pts[r.a];
      pts.push([p[0] + r.dir[0] * FAR, p[1] + r.dir[1] * FAR]);
      links.push([r.a, pts.length - 1]); far.push(pts.length - 1);
    }
    if (far.length === 2) links.push(far);
    const find = p => sim.nodes.findIndex(x => x.t === 0 && len(sub(x.p, p)) < 1e-7);
    const start = find(P[(i + 1) % n]), goal = find(P[i]);
    const used = new Array(links.length).fill(false), path = [goal];
    // goal → (元の辺) → start → 骨格をたどって goal
    const walk = cur => {
      path.push(cur);
      if (cur === goal) return true;
      for (let k = 0; k < links.length; k++) {
        if (used[k] || (links[k][0] !== cur && links[k][1] !== cur)) continue;
        used[k] = true;
        if (walk(links[k][0] === cur ? links[k][1] : links[k][0])) return true;
        used[k] = false;
      }
      path.pop();
      return false;
    };
    if (!walk(start)) throw new Error('面が閉じません');
    path.pop();
    return path.map(k => pts[k]);
  });
}

/* 反時計回りにそろえて、内側と（必要なら）外側を計算する */
function compute(input, opts = {}) {
  const why = validate(input);
  if (why) throw new Error(why);
  const P = area(input) > 0 ? input.slice() : input.slice().reverse();
  const n = P.length;
  const inner = simulate(P);
  if (inner.unbounded) throw new Error('内側の波面が消えません');
  inner.faces = facesOf(P, inner);
  let outer = null;
  if (opts.outer !== false) {
    const Q = P.slice().reverse();
    outer = simulate(Q);
    const f = facesOf(Q, outer);
    const back = k => ((n - 2 - k) % n + n) % n;       // Q の辺番号 → P の辺番号
    outer.faces = P.map((_, i) => f[back(i)]);         // back は自分自身が逆写像
    for (const a of outer.arcs.concat(outer.rays)) a.faces = a.faces.map(back);
    outer.E = P.map((_, i) => outer.E[back(i)]);
  }
  return { polygon: P, inner, outer };
}

/* 骨格の節点から、接する面の元の辺へ垂直に折り線をのばす。骨格を越えるときは隣の面の辺に垂直になるよう曲がる */
function perpendiculars(sk, box = [0, 0, 1, 1], maxBounce = 30) {
  const P = sk.polygon, n = P.length;
  const walls = [];
  P.forEach((a, i) => walls.push({ a, b: P[(i + 1) % n], bend: false }));
  for (const s of [sk.inner, sk.outer]) {
    if (!s) continue;
    for (const e of s.arcs) walls.push({ a: s.nodes[e.a].p, b: s.nodes[e.b].p, bend: true });
    for (const r of s.rays) {
      const p = s.nodes[r.a].p;
      walls.push({ a: p, b: [p[0] + r.dir[0] * FAR, p[1] + r.dir[1] * FAR], bend: true });
    }
  }
  const [x0, y0, x1, y1] = box;
  const border = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  border.forEach((a, i) => walls.push({ a, b: border[(i + 1) % 4], stop: true }));
  const ends = [];
  for (const w of walls) ends.push(w.a, w.b);

  function trace(p, d) {
    const line = [p];
    let bounces = 0, last = null;       // 直前に当たった線は除く（ごく近い2本目を読み飛ばさないため）
    for (let guard = 0; guard < 400; guard++) {
      let best = Infinity, hit = null;
      for (const w of walls) {
        if (w === last) continue;
        const e = sub(w.b, w.a), den = cross(d, e);
        if (Math.abs(den) < 1e-12) continue;
        const r = sub(w.a, p), t = cross(r, e) / den, u = cross(r, d) / den;
        if (t > 1e-10 && u >= -1e-9 && u <= 1 + 1e-9 && t < best) { best = t; hit = w; }
      }
      if (!hit) break;
      p = [p[0] + d[0] * best, p[1] + d[1] * best];
      line.push(p);
      last = hit;
      // 多角形の頂点にちょうど当たったら、角の二等分線を越えて隣の面へ続く
      const k = hit.stop ? -1 : P.findIndex(q => len(sub(q, p)) < 1e-8);
      if (k >= 0) {
        if (++bounces > maxBounce) break;
        const v = P[k], x = sub(P[(k + n - 1) % n], v), y = sub(P[(k + 1) % n], v), lx = len(x), ly = len(y);
        let u = [x[0] / lx + y[0] / ly, x[1] / lx + y[1] / ly];
        if (len(u) < 1e-9) u = [-y[1], y[0]];
        const l = len(u), c = 2 * (d[0] * u[0] + d[1] * u[1]) / l;
        p = v; line[line.length - 1] = v; last = null;
        d = [d[0] - c * u[0] / l, d[1] - c * u[1] / l];
        continue;
      }
      if (hit.stop || ends.some(q => len(sub(q, p)) < 1e-8)) break;   // 紙の端か節点
      if (hit.bend) {
        if (++bounces > maxBounce) break;
        // 骨格の線を越えて隣の面へ。線に沿う成分だけが反転し、隣の面の辺に垂直になる
        const e = sub(hit.b, hit.a), l = len(e), u = [e[0] / l, e[1] / l], k = 2 * dot(d, u);
        d = [d[0] - k * u[0], d[1] - k * u[1]];
      }
    }
    return { pts: line, bounces };
  }

  const lines = [];
  for (const s of [sk.inner, sk.outer]) {
    if (!s) continue;
    s.nodes.forEach((nd, k) => {
      if (nd.t <= 1e-9) return;
      if (nd.p[0] < x0 || nd.p[0] > x1 || nd.p[1] < y0 || nd.p[1] > y1) return;
      const faces = new Set();
      for (const a of s.arcs) if (a.a === k || a.b === k) a.faces.forEach(f => faces.add(f));
      for (const r of s.rays) if (r.a === k) r.faces.forEach(f => faces.add(f));
      for (const f of faces) {
        for (const sign of [-1, 1]) {
          const d = [s.E[f].n[0] * sign, s.E[f].n[1] * sign];
          const probe = [nd.p[0] + d[0] * 1e-6, nd.p[1] + d[1] * 1e-6];
          if (inPolygon(probe, s.faces[f])) lines.push(trace(nd.p, d));
        }
      }
    });
  }
  return lines;
}

const api = { compute, perpendiculars, wavefront, validate, area, inPolygon, segDist };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Skeleton = api;
})(this);
