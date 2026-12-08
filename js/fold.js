/* 折り線で紙を平らにたたんだ姿を計算する（DOM なし）。
 * 紙を折り線でピースに分け、根のピースから「折り線を越えるたびに鏡映1回」で変換を広げる。
 * 山折り・谷折り（どの紙が上か）は扱わない。
 */
(function (root) {
'use strict';
const S = typeof module !== 'undefined' && module.exports ? require('./skeleton.js') : root.Skeleton;
const TOL = 3e-9, EPS = 1e-8, WIDE = [-10, -10, 11, 11], MAX_BOUNCE = 100;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const len = a => Math.hypot(a[0], a[1]);

/* 変換 [a,b,c,d,e,f] : (x,y) → (ax+cy+e, bx+dy+f)。canvas の transform と同じ並び */
const I = [1, 0, 0, 1, 0, 0];
const apply = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
function reflection(a, b) {
  const d = sub(b, a), l = len(d), x = d[0] / l, y = d[1] / l;
  const m = [x * x - y * y, 2 * x * y, 2 * x * y, y * y - x * x, 0, 0];
  const q = apply(m, a);
  m[4] = a[0] - q[0]; m[5] = a[1] - q[1];
  return m;
}

/* 線分を長方形 box の中に切り取る */
function clip(a, b, box) {
  let t0 = 0, t1 = 1;
  const d = sub(b, a);
  for (const [p, q] of [[-d[0], a[0] - box[0]], [d[0], box[2] - a[0]], [-d[1], a[1] - box[1]], [d[1], box[3] - a[1]]]) {
    if (Math.abs(p) < 1e-14) { if (q < -EPS) return null; continue; }
    const r = q / p;
    if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
  }
  if (t1 - t0 <= 1e-12) return null;
  return [[a[0] + d[0] * t0, a[1] + d[1] * t0], [a[0] + d[0] * t1, a[1] + d[1] * t1]];
}

/* 平面の折り線全部（紙の外の節点から出て、紙に戻ってくる垂線も含める） */
function creaseLines(sk, maxBounce = MAX_BOUNCE) {
  const perp = S.perpendiculars(sk, WIDE, maxBounce);
  return { perp, truncated: perp.filter(l => l.bounces > maxBounce) };
}

/* 線分の集まりを平面グラフにして、面（ピース）を取り出す */
function arrange(segs) {
  const pts = [], cells = new Map();
  const pid = p => {
    const x = Math.round(p[0] * 1e8), y = Math.round(p[1] * 1e8);
    for (let i = x - 1; i <= x + 1; i++) for (let j = y - 1; j <= y + 1; j++)
      for (const k of cells.get(i + ',' + j) || []) if (len(sub(pts[k], p)) < TOL) return k;
    const key = x + ',' + y;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(pts.length);
    pts.push(p);
    return pts.length - 1;
  };
  for (const s of segs) { pid(s.a); pid(s.b); }
  // 交点
  for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
    const s = segs[i], t = segs[j], d = sub(s.b, s.a), e = sub(t.b, t.a), den = cross(d, e);
    if (Math.abs(den) < 1e-12) continue;
    const r = sub(t.a, s.a), u = cross(r, e) / den, v = cross(r, d) / den;
    if (u > -1e-9 && u < 1 + 1e-9 && v > -1e-9 && v < 1 + 1e-9) pid([s.a[0] + d[0] * u, s.a[1] + d[1] * u]);
  }
  // 各線分を、乗っている点で分ける。同じ辺は1本にまとめる（切る線 > 紙の端 > 折り線）
  const rank = { crease: 0, border: 1, cut: 2 }, edges = new Map();
  for (const s of segs) {
    const d = sub(s.b, s.a), l = len(d), on = [];
    pts.forEach((p, k) => {
      const r = sub(p, s.a), x = dot(r, d) / l;
      if (x > -TOL && x < l + TOL && Math.abs(cross(d, r)) / l < TOL) on.push([x, k]);
    });
    on.sort((p, q) => p[0] - q[0]);
    for (let i = 0; i + 1 < on.length; i++) {
      const a = on[i][1], b = on[i + 1][1];
      if (a === b) continue;
      const key = Math.min(a, b) + ',' + Math.max(a, b), old = edges.get(key);
      if (!old || rank[s.type] > rank[old.type]) edges.set(key, { a, b, type: s.type, line: [s.a, s.b], edge: s.edge });
    }
  }
  const nb = pts.map(() => []);
  for (const e of edges.values()) { nb[e.a].push(e.b); nb[e.b].push(e.a); }
  nb.forEach((list, k) => list.sort((i, j) =>
    Math.atan2(pts[i][1] - pts[k][1], pts[i][0] - pts[k][0]) - Math.atan2(pts[j][1] - pts[k][1], pts[j][0] - pts[k][0])));
  const faces = [], owner = new Map(), seen = new Set();
  for (let u0 = 0; u0 < pts.length; u0++) for (const v0 of nb[u0]) {
    if (seen.has(u0 + '>' + v0)) continue;
    const loop = [], half = [];
    let u = u0, v = v0;
    while (!seen.has(u + '>' + v)) {
      seen.add(u + '>' + v); loop.push(u); half.push(u + '>' + v);
      const list = nb[v], w = list[(list.indexOf(u) + list.length - 1) % list.length];
      u = v; v = w;
    }
    if (S.area(loop.map(k => pts[k])) > 1e-17) {
      for (const h of half) owner.set(h, faces.length);
      faces.push(loop);
    }
  }
  return { pts, edges: [...edges.values()], faces, owner };
}

function fold(sk, box = [0, 0, 1, 1]) {
  const { perp, truncated } = creaseLines(sk);
  if (truncated.length) return { ok: false, reason: '打ち切りがあるので、折り線が完全ではありません', truncated: true };
  const P = sk.polygon, n = P.length, segs = [];
  const add = (a, b, type, edge) => {
    const c = clip(a, b, box);
    if (c && len(sub(c[0], c[1])) > TOL) segs.push({ a: c[0], b: c[1], type, edge });
  };
  for (const s of [sk.inner, sk.outer]) {
    for (const e of s.arcs) add(s.nodes[e.a].p, s.nodes[e.b].p, 'crease');
    for (const r of s.rays) { const p = s.nodes[r.a].p; add(p, [p[0] + r.dir[0] * 50, p[1] + r.dir[1] * 50], 'crease'); }
  }
  for (const l of perp) for (let i = 0; i + 1 < l.pts.length; i++) add(l.pts[i], l.pts[i + 1], 'crease');
  P.forEach((a, i) => add(a, P[(i + 1) % n], 'cut', i));
  const [x0, y0, x1, y1] = box, B = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  B.forEach((a, i) => add(a, B[(i + 1) % 4], 'border'));
  const g = arrange(segs);
  const polys = g.faces.map(f => f.map(k => g.pts[k]));

  const adj = g.faces.map(() => []);
  for (const e of g.edges) {
    const f = g.owner.get(e.a + '>' + e.b), h = g.owner.get(e.b + '>' + e.a);
    if (f === undefined || h === undefined) continue;
    const m = e.type === 'crease' ? reflection(e.line[0], e.line[1]) : I;
    adj[f].push({ to: h, m, e }); adj[h].push({ to: f, m, e });
  }
  // 根：多角形の1本目の辺に接する内側のピース（辺の左側が内側）
  let rootFace = -1;
  for (const e of g.edges) if (e.type === 'cut' && e.edge === 0) {
    const same = dot(sub(g.pts[e.b], g.pts[e.a]), sub(P[1], P[0])) > 0;
    rootFace = g.owner.get(same ? e.a + '>' + e.b : e.b + '>' + e.a);
    break;
  }
  if (rootFace === undefined || rootFace < 0) return { ok: false, reason: '折り線をピースに分けられません' };
  const d = sub(P[1], P[0]), ang = -Math.atan2(d[1], d[0]);
  const rot = [Math.cos(ang), Math.sin(ang), -Math.sin(ang), Math.cos(ang), 0, 0];
  const T = new Array(polys.length).fill(null), parity = new Array(polys.length).fill(false);
  T[rootFace] = rot;
  // 内外は「切る線を越えると入れ替わる」で決める
  const inside = new Array(polys.length).fill(false);
  inside[rootFace] = true;
  const queue = [rootFace];
  for (let i = 0; i < queue.length; i++) {
    const f = queue[i];
    for (const { to, m, e } of adj[f]) {
      if (T[to]) continue;
      T[to] = mul(T[f], m);
      inside[to] = e.type === 'cut' ? !inside[f] : inside[f];
      parity[to] = e.type === 'crease' ? !parity[f] : parity[f];
      queue.push(to);
    }
  }
  if (queue.length !== polys.length) return { ok: false, reason: 'つながっていないピースがあります' };
  // 整合：どの道順でも同じ変換になるか
  let error = 0;
  polys.forEach((poly, f) => {
    for (const { to, m } of adj[f]) {
      const want = mul(T[f], m);
      for (const p of polys[to]) error = Math.max(error, len(sub(apply(T[to], p), apply(want, p))));
    }
  });
  const lineY = apply(rot, P[0])[1];
  // 辺のずれと、内外の分かれ方
  let edgeError = 0, sideError = 0;
  for (const e of g.edges) if (e.type === 'cut') for (const h of [e.a + '>' + e.b, e.b + '>' + e.a]) {
    const f = g.owner.get(h);
    if (f !== undefined) for (const k of [e.a, e.b]) edgeError = Math.max(edgeError, Math.abs(apply(T[f], g.pts[k])[1] - lineY));
  }
  const pieces = polys.map((poly, f) => {
    const folded = poly.map(p => apply(T[f], p));
    for (const q of folded) sideError = Math.max(sideError, inside[f] ? lineY - q[1] : q[1] - lineY);
    return { poly, T: T[f], folded, inside: inside[f], flipped: parity[f], depth: 0 };
  });
  queue.forEach((f, i) => pieces[f].depth = i / queue.length);
  const out = { ok: true, pieces, lineY, error, edgeError, sideError, rot };
  if (Math.max(error, edgeError, sideError) > 1e-6) {
    out.ok = false;
    out.reason = `折り線のつじつまが合いません（ずれ ${Math.max(error, edgeError, sideError).toExponential(1)}）`;
  }
  return out;
}

/* 重なりの最大枚数（各ピースの頂点の近くを調べる） */
function maxLayers(pieces) {
  const boxes = pieces.map(p => {
    const xs = p.folded.map(q => q[0]), ys = p.folded.map(q => q[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  });
  let best = 0;
  const done = new Set();
  for (const p of pieces) {
    const c = p.folded.reduce((a, q) => [a[0] + q[0] / p.folded.length, a[1] + q[1] / p.folded.length], [0, 0]);
    for (const v of p.folded) {
      const s = [v[0] + (c[0] - v[0]) * 0.013, v[1] + (c[1] - v[1]) * 0.017];
      const key = s[0].toFixed(5) + ',' + s[1].toFixed(5);
      if (done.has(key)) continue;
      done.add(key);
      let k = 0;
      pieces.forEach((q, i) => {
        const b = boxes[i];
        if (s[0] >= b[0] && s[0] <= b[2] && s[1] >= b[1] && s[1] <= b[3] && S.inPolygon(s, q.folded)) k++;
      });
      best = Math.max(best, k);
    }
  }
  return best;
}

const api = { fold, creaseLines, maxLayers, apply, mul, MAX_BOUNCE };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Fold = api;
})(this);
