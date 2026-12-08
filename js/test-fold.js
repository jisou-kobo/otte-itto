// node out/js/test-fold.js   （SEED=2 N=500 で乱数と個数を変える）
const S = require('./skeleton.js'), F = require('./fold.js'), PRESETS = require('./presets.js');
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], cross = (a, b) => a[0] * b[1] - a[1] * b[0];
let pass = 0, skipped = 0, worst = 0, maxPieces = 0;
const fails = [];
function test(name, P) {
  let r;
  try {
    const sk = S.compute(P);
    r = F.fold(sk);
    if (r.truncated) { skipped++; return 'skip'; }
    if (!r.pieces) throw new Error(r.reason);
    const bad = [];
    if (r.error > 1e-7) bad.push('道順で変換が違う');
    if (r.edgeError > 1e-7) bad.push('辺が一直線でない');
    if (r.sideError > 1e-7) bad.push('内外が分かれない');
    // 辺の両端の移り先を、ピースとは独立に確かめる
    const Q = sk.polygon;
    for (let i = 0; i < Q.length; i++) {
      const m = [(Q[i][0] + Q[(i + 1) % Q.length][0]) / 2, (Q[i][1] + Q[(i + 1) % Q.length][1]) / 2];
      const near = r.pieces.filter(p => p.poly.some((a, k) => S.segDist(m, a, p.poly[(k + 1) % p.poly.length]) < 1e-7));
      if (!near.length || near.some(p => Math.abs(F.apply(p.T, m)[1] - r.lineY) > 1e-7)) { bad.push('辺の中点が線に乗らない'); break; }
    }
    const total = r.pieces.reduce((a, p) => a + S.area(p.poly), 0);
    const inner = r.pieces.reduce((a, p) => a + (p.inside ? S.area(p.poly) : 0), 0);
    if (Math.abs(total - 1) > 1e-7) bad.push('紙の面積が合わない');
    if (Math.abs(inner - Math.abs(S.area(P))) > 1e-7) bad.push('内側の面積が合わない');
    for (const p of r.pieces) {
      const c = p.poly.reduce((a, q) => [a[0] + q[0] / p.poly.length, a[1] + q[1] / p.poly.length], [0, 0]);
      const convexOk = p.poly.every((a, k) => cross(sub(p.poly[(k + 1) % p.poly.length], a), sub(c, a)) > 0);
      if (convexOk && S.inPolygon(c, Q) !== p.inside) { bad.push('内外の判定が違う'); break; }
    }
    if (bad.length) throw new Error(bad.join('・'));
    worst = Math.max(worst, r.error, r.edgeError, r.sideError);
    maxPieces = Math.max(maxPieces, r.pieces.length);
    pass++;
    return 'ok';
  } catch (e) {
    fails.push({ name, error: e.message, P });
    return 'fail';
  }
}
const result = {};
for (const [name, P] of Object.entries(PRESETS)) result[name] = test(name, P);
console.log('プリセット', result);
// 以前は折れなかった形（節点のすぐ脇の骨格線を読み飛ばしていた）
const OLD = {
  r3の確かめ7頂点: [[31.262,33.572],[10.651,8.289],[23.567,25.271],[9.782,10.829],[8.579,23.337],[8.011,31.273],[9.249,24.172]].map(([x, y]) => [x / 40, y / 40]),
  r3の折れない例: [[0.8987518571311384,0.6508955771806163],[0.7910662665455911,0.15975242222647762],[0.4091732943007599,0.20408919197697623],[0.11264670156531348,0.16893125924697672],[0.5671447435706597,0.8439168993122489],[0.16524602140544264,0.7906992621210865],[0.7069393004323073,0.8669711679066398],[0.5893859206183748,0.84777416956973],[0.844081846971103,0.8748351421090007],[0.3804060855323478,0.3821547319563826]]
};
for (const [name, P] of Object.entries(OLD)) console.log(name, test(name, P));
let seed = Number(process.env.SEED || 12345);
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
// 紙の中の単純多角形（交差は 2-opt でほどく）。3個に1個は 1/40 の方眼に乗せる
function randomPoly(n, grid) {
  for (;;) {
    let P = Array.from({ length: n }, () => [0.1 + 0.8 * rnd(), 0.1 + 0.8 * rnd()].map(v => grid ? Math.round(v * grid) / grid : v));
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
const N = Number(process.env.N || 500), base = { pass, skipped, fail: fails.length };
for (let i = 0; i < N; i++) test('乱数' + i, randomPoly(4 + i % 9, i % 3 === 2 ? 40 : 0));
console.log(`乱数 ${N}：通過 ${pass - base.pass} ／ 失敗 ${fails.length - base.fail} ／ 打ち切りで除外 ${skipped - base.skipped}`);
console.log(`通ったものの最大のずれ ${worst.toExponential(1)}、ピース最大 ${maxPieces}`);
const by = {};
for (const f of fails) by[f.error] = (by[f.error] || 0) + 1;
if (fails.length) { console.log(by); for (const f of fails.slice(0, 5)) console.log(f.name, f.error, JSON.stringify(f.P)); }
process.exitCode = fails.length ? 1 : 0;
