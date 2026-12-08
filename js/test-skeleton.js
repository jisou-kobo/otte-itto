// node out/js/test-skeleton.js
const S = require('./skeleton.js');
let pass = 0; const fails = [];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = a => Math.hypot(...a);
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const ok = (c, m) => { if (!c) throw new Error(m); };
function test(name, P, extra) {
  try {
    const sk = S.compute(P), Q = sk.polygon, n = Q.length;
    for (const [side, s] of [['内', sk.inner], ['外', sk.outer]]) {
      // 節点は接する面の辺の直線から時刻ぶんの距離
      const check = (k, faces) => {
        const nd = s.nodes[k];
        for (const f of faces) {
          const a = Q[f], d = sub(Q[(f + 1) % n], a);
          const dist = Math.abs(cross(d, sub(nd.p, a))) / len(d);
          ok(Math.abs(dist - nd.t) < 1e-6, `${side}:等距離でない ${dist - nd.t}`);
        }
      };
      for (const a of s.arcs) { check(a.a, a.faces); check(a.b, a.faces); }
      for (const r of s.rays) check(r.a, r.faces);
      // 骨格の辺どうし（半直線は長さ10で）は端点以外で交わらない
      const segs = s.arcs.map(a => [s.nodes[a.a].p, s.nodes[a.b].p]).concat(s.rays.map(r => {
        const p = s.nodes[r.a].p; return [p, [p[0] + r.dir[0] * 10, p[1] + r.dir[1] * 10]];
      }));
      for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
        const [a, b] = segs[i], [c, d] = segs[j];
        const s1 = cross(sub(b, a), sub(c, a)) / len(sub(b, a)), s2 = cross(sub(b, a), sub(d, a)) / len(sub(b, a));
        const s3 = cross(sub(d, c), sub(a, c)) / len(sub(d, c)), s4 = cross(sub(d, c), sub(b, c)) / len(sub(d, c));
        const e = 1e-7;
        ok(!((s1 > e && s2 < -e || s1 < -e && s2 > e) && (s3 > e && s4 < -e || s3 < -e && s4 > e)), side + ':骨格が交差');
        // 片方の端が他方の途中に乗る／重なるのも不可
        for (const [p, u, v] of [[a, c, d], [b, c, d], [c, a, b], [d, a, b]])
          ok(!(S.segDist(p, u, v) < 1e-7 && len(sub(p, u)) > 1e-6 && len(sub(p, v)) > 1e-6), side + ':骨格が途中で接触');
      }
    }
    for (const nd of sk.inner.nodes) if (nd.t > 1e-9) ok(S.inPolygon(nd.p, Q), '内側の節点が外にある');
    ok(sk.inner.faces.length === n, '面の数');
    const total = sk.inner.faces.reduce((a, f) => { const x = S.area(f); ok(x > 0, '面の面積が0以下'); return a + x; }, 0);
    ok(Math.abs(total - S.area(Q)) < 1e-6, `面積の合計が違う ${total - S.area(Q)}`);
    // 垂線のどの区間も、どれかの元の辺に垂直（曲がり方が正しい）
    for (const l of S.perpendiculars(sk)) for (let i = 0; i + 1 < l.pts.length; i++) {
      const d = sub(l.pts[i + 1], l.pts[i]);
      if (len(d) < 1e-3) continue;
      ok(Q.some((a, k) => { const e = sub(Q[(k + 1) % n], a); return Math.abs(d[0] * e[0] + d[1] * e[1]) / len(d) / len(e) < 1e-5; }), '垂線がどの辺にも垂直でない');
    }
    for (const t of [0.001, 0.02, 0.1]) { S.wavefront(sk.inner, t); S.wavefront(sk.outer, t); }
    if (extra) extra(sk);
    pass++;
  } catch (e) { fails.push({ name, error: e.message, P }); }
}
const regular = (n, r = 0.4) => Array.from({ length: n }, (_, i) => {
  const a = Math.PI / 2 + 2 * Math.PI * i / n; return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)];
});
test('正三角形', regular(3), sk => {
  ok(sk.inner.arcs.length === 3, '3本でない');
  const top = sk.inner.nodes.filter(x => x.t > 0);
  ok(top.length === 1 && Math.abs(top[0].t - 0.2) < 1e-6, '内接円の半径でない');
});
test('長方形2x1', [[0, 0], [2, 0], [2, 1], [0, 1]], sk => {
  const inner = sk.inner.nodes.filter(x => x.t > 0);
  ok(inner.length === 2 && sk.inner.arcs.length === 5, `節点${inner.length} 辺${sk.inner.arcs.length}`);
  ok(Math.abs(len(sub(inner[0].p, inner[1].p)) - 1) < 1e-6, '中央の長さ');
});
for (let n = 3; n <= 12; n++) test('正' + n + '角形', regular(n), sk => {
  const inner = sk.inner.nodes.filter(x => x.t > 0);
  ok(inner.length === 1 && len(sub(inner[0].p, [0.5, 0.5])) < 1e-6, '中心の1点でない');
});
test('L字', [[0.1, 0.1], [0.9, 0.1], [0.9, 0.5], [0.5, 0.5], [0.5, 0.9], [0.1, 0.9]]);
test('五芒星', Array.from({ length: 10 }, (_, i) => {
  const a = Math.PI / 2 + Math.PI * i / 5, r = i % 2 ? 0.1528 : 0.4;
  return [0.5 + r * Math.cos(a), 0.5 + r * Math.sin(a)];
}));
test('十字', [[2,0],[3,0],[3,2],[5,2],[5,3],[3,3],[3,5],[2,5],[2,3],[0,3],[0,2],[2,2]].map(p => [p[0] / 5, p[1] / 5]));
test('コの字', [[0,0],[5,0],[5,1],[1,1],[1,4],[5,4],[5,5],[0,5]].map(p => [p[0] / 5, p[1] / 5]));
test('くし形', [[0,0],[7,0],[7,3],[6,3],[6,1],[5,1],[5,3],[4,3],[4,1],[3,1],[3,3],[2,3],[2,1],[1,1],[1,3],[0,3]].map(p => [p[0] / 7, p[1] / 7]));
// ランダムな単純多角形（乱数は固定）
let seed = Number(process.env.SEED || 12345);
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
function randomPoly(n, grid) {
  for (;;) {
    let P = Array.from({ length: n }, () => [rnd(), rnd()].map(v => grid ? Math.round(v * grid) / grid : v));
    // 2-opt で交差をほどく
    for (let it = 0; it < 500; it++) {
      let swapped = false;
      for (let i = 0; i < n && !swapped; i++) for (let j = i + 2; j < n; j++) {
        const a = P[i], b = P[i + 1], c = P[j], d = P[(j + 1) % n];
        if (cross(sub(b, a), sub(c, a)) * cross(sub(b, a), sub(d, a)) < 0 && cross(sub(d, c), sub(a, c)) * cross(sub(d, c), sub(b, c)) < 0) {
          P = P.slice(0, i + 1).concat(P.slice(i + 1, j + 1).reverse(), P.slice(j + 1)); swapped = true; break;
        }
      }
      if (!swapped) break;
    }
    if (!S.validate(P)) return P;
  }
}
// 直角だけの形（格子上の同時イベントが多い）
function skyline(k) {
  const P = [[0, 0]];
  P.push([k / 10, 0]);
  let prev = 0;
  const hs = Array.from({ length: k }, () => { let h; do h = 1 + Math.floor(rnd() * 5); while (h === prev); return prev = h; });
  for (let i = k - 1; i >= 0; i--) P.push([(i + 1) / 10, hs[i] / 10], [i / 10, hs[i] / 10]);
  return P;
}
const N = Number(process.env.N || 100);
for (let i = 0; i < N; i++) test('乱数' + i, randomPoly(5 + i % 11, 0));
for (let i = 0; i < N; i++) test('格子' + i, randomPoly(5 + i % 11, i % 2 ? 8 : 40));
for (let i = 0; i < N / 2; i++) test('直角' + i, skyline(2 + i % 8));
console.log(`通過 ${pass} / ${pass + fails.length}`);
for (const f of fails.slice(0, 8)) console.log(f.name, f.error, JSON.stringify(f.P));
const by = {};
for (const f of fails) by[f.error.replace(/ [-0-9.e]+$/, '')] = (by[f.error.replace(/ [-0-9.e]+$/, '')] || 0) + 1;
if (fails.length) console.log(by);
process.exitCode = fails.length ? 1 : 0;
