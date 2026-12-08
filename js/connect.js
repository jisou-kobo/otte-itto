/* 開いた紙がひとつながりかを調べる（DOM なし）。長さはすべて紙の半径に対する割合。
 *  1) 紙くず：削らずに数えて、本体以外の紙片が格子の4画素を超えれば不合格（許すのは格子のゆらぎだけ）
 *  2) くびれ：半径の r だけ削ってから数えて、本体以外の紙片が円の0.05%を超えれば不合格
 *     （幅が 2r 以下のつなぎ目が切れる。とがりが削れて消えるだけなら問題にしない）
 * 作る側（お手本・きょうのお題）はくびれを r=1%・2%・3%・直径400と800で、紙くずを直径400・800・1200で調べ、遊ぶ側は r=1% で直径400。
 */
(function (root) {
'use strict';
const TAU = Math.PI * 2, SCRAP = 0.0005, SPECK = 4, PLAY = 0.01, BUILD = 0.03;

/* L: 重なりの枚数。polys: くさび [0, 2π/L] の座標の「消す多角形」。size: 紙の直径（画素） */
function raster(L, polys, size = 400) {
  const R = size / 2, N = size + 2, paper = new Uint8Array(N * N), th = TAU / L;
  const boxes = polys.map(p => [Math.min(...p.map(q => q[0])), Math.max(...p.map(q => q[0])), Math.min(...p.map(q => q[1])), Math.max(...p.map(q => q[1]))]);
  let disk = 0, cut = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5 - N / 2) / R, y = (N / 2 - j - 0.5) / R, r = Math.hypot(x, y);
    if (r > 1) continue;
    disk++;
    let gone = false;
    if (L > 1 && polys.length) {
      // この点が、くさびのどの点の写しかを求める
      let a = Math.atan2(y, x) % (2 * th);
      if (a < 0) a += 2 * th;
      if (a > th) a = 2 * th - a;
      const u = r * Math.cos(a), v = r * Math.sin(a);
      for (let k = 0; k < polys.length && !gone; k++) {
        const b = boxes[k];
        if (u < b[0] || u > b[1] || v < b[2] || v > b[3]) continue;
        const p = polys[k];
        // canvas の塗り（nonzero）と同じ巻き数で判定する
        let w = 0;
        for (let m = 0, n = p.length - 1; m < p.length; n = m++)
          if ((p[m][1] > v) !== (p[n][1] > v) && u < (p[n][0] - p[m][0]) * (v - p[m][1]) / (p[n][1] - p[m][1]) + p[m][0]) w += p[m][1] > v ? 1 : -1;
        gone = w !== 0;
      }
    }
    if (gone) cut++; else paper[j * N + i] = 1;
  }
  return { paper, N, R, disk, holeRatio: cut / disk };
}

/* 紙でない所までの距離の2乗（Felzenszwalb–Huttenlocher） */
function distance2(mask, N) {
  const BIG = 1e12, d = new Float64Array(N * N);
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? BIG : 0;
  const f = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
  const line = (start, step) => {
    for (let q = 0; q < N; q++) f[q] = d[start + q * step];
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < N; q++) {
      let s;
      for (;;) {
        s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k]));
        if (s > z[k]) break;
        k--;
      }
      v[++k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < N; q++) {
      while (z[k + 1] < q) k++;
      d[start + q * step] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
  };
  for (let x = 0; x < N; x++) line(x, N);
  for (let y = 0; y < N; y++) line(y * N, 1);
  return d;
}

/* 上下左右のつながり */
function components(a, N) {
  const label = new Int32Array(a.length), sizes = [0], stack = new Int32Array(a.length);
  let main = 0;
  for (let s = 0; s < a.length; s++) {
    if (!a[s] || label[s]) continue;
    const id = sizes.length;
    let n = 0, top = 0;
    label[s] = id; stack[top++] = s;
    while (top) {
      const i = stack[--top];
      n++;
      if (a[i - 1] && !label[i - 1]) { label[i - 1] = id; stack[top++] = i - 1; }
      if (a[i + 1] && !label[i + 1]) { label[i + 1] = id; stack[top++] = i + 1; }
      if (a[i - N] && !label[i - N]) { label[i - N] = id; stack[top++] = i - N; }
      if (a[i + N] && !label[i + N]) { label[i + N] = id; stack[top++] = i + N; }
    }
    sizes.push(n);
    if (!main || n > sizes[main]) main = id;
  }
  return { label, sizes, main };
}
const bigOthers = (c, min) => c.sizes.map((n, i) => i).filter(i => i && i !== c.main && c.sizes[i] > min);

/* 返り値：ok／scraps（紙くずの数）／necks（くびれで分かれた数）／pieces／fallen（こぼれ落ちる画素に紙片番号） */
function analyze(L, polys, opts = {}) {
  const { size = 400, r = PLAY, neck = false } = opts;
  const { paper, N, R, disk, holeRatio } = raster(L, polys, size);
  const min = SCRAP * disk, all = components(paper, N), fallen = new Int32Array(N * N);
  const scraps = bigOthers(all, SPECK);
  let pieces = 0;
  for (const id of scraps) {
    pieces++;
    for (let i = 0; i < fallen.length; i++) if (all.label[i] === id) fallen[i] = pieces;
  }
  // くびれは本体の中だけで調べる
  const body = new Uint8Array(N * N);
  for (let i = 0; i < body.length; i++) body[i] = all.main && all.label[i] === all.main ? 1 : 0;
  const d2 = distance2(body, N);
  const shrink = t => { const a = new Uint8Array(N * N), lim = (t * R) * (t * R); for (let i = 0; i < a.length; i++) a[i] = d2[i] > lim ? 1 : 0; return a; };
  const core = components(shrink(r), N), parts = bigOthers(core, min);
  if (parts.length) {
    // 削った本体と各紙片を紙の中で同じ速さで広げ戻して、どこが落ちるかを決める
    const own = Int32Array.from(core.label), queue = new Int32Array(N * N);
    let head = 0, tail = 0;
    for (let i = 0; i < own.length; i++) {
      if (own[i] && own[i] !== core.main && !parts.includes(own[i])) own[i] = 0;
      if (own[i]) queue[tail++] = i;
    }
    while (head < tail) {
      const i = queue[head++];
      for (const k of [i - 1, i + 1, i - N, i + N]) if (body[k] && !own[k]) { own[k] = own[i]; queue[tail++] = k; }
    }
    parts.forEach((id, n) => { for (let i = 0; i < own.length; i++) if (own[i] === id) fallen[i] = pieces + n + 1; });
  }
  const out = { scrapArea: Math.max(0, ...scraps.map(i => all.sizes[i])) / disk, ok: !scraps.length && !parts.length && !!all.main, scraps: scraps.length, necks: parts.length, pieces: 1 + scraps.length + parts.length, holeRatio, fallen, size: N, radius: R };
  if (neck) {
    // いちばん細いつなぎ目の幅（半径の%）。削る量を0.5%ずつ増やして、分かれる所を探す
    out.minNeck = 16;                    // 16 は「16%以上」
    for (let t = 0.005; t <= 0.08; t += 0.005) if (bigOthers(components(shrink(t), N), min).length) { out.minNeck = Math.round(t * 200) - 1; break; }
  }
  return out;
}

/* 作る側の厳しい判定。3%削ると丸ごと消える小さな出っ張りは3%だけでは見逃すので、1%と2%でも調べる */
const scrapFree = (L, polys) => [400, 800, 1200].every(size => {
  const { paper, N } = raster(L, polys, size), c = components(paper, N);
  return !!c.main && !bigOthers(c, SPECK).length;
});
/* 版3の判定（円の0.05%以下の紙くずを見逃していた）。版4はこれに紙くずの検査を足したもの */
const legacyV3 = (L, polys) => [400, 800].every(size => {
  // 塗りと距離の計算は直径ごとに1回で済ませる
  const { paper, N, R, disk } = raster(L, polys, size), min = SCRAP * disk, all = components(paper, N);
  if (!all.main || bigOthers(all, min).length) return false;
  const body = new Uint8Array(N * N);
  for (let i = 0; i < body.length; i++) body[i] = all.label[i] === all.main ? 1 : 0;
  const d2 = distance2(body, N), a = new Uint8Array(N * N);
  return [BUILD, PLAY, 0.02].every(r => {
    const lim = (r * R) * (r * R);
    for (let i = 0; i < a.length; i++) a[i] = d2[i] > lim ? 1 : 0;
    return !bigOthers(components(a, N), min).length;
  });
});

const buildOk = (L, polys) => legacyV3(L, polys) && scrapFree(L, polys);

/* きょうのお題 版2の判定。版2と同じ形の日を見分けて★を引き継ぐためだけに残す */
function legacyV2(L, polys) {
  const { paper, N, holeRatio } = raster(L, polys, 400);
  const erode = a => { const b = new Uint8Array(a.length); for (let i = N; i < a.length - N; i++) b[i] = a[i] & a[i - 1] & a[i + 1] & a[i - N] & a[i + N]; return b; };
  const c = components(erode(erode(paper)), N), total = c.sizes.reduce((a, b) => a + b, 0);
  return { ok: !!total && c.sizes[c.main] / total >= 0.98, holeRatio };
}

const api = { analyze, buildOk, scrapFree, legacyV2, legacyV3, PLAY, BUILD };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Connect = api;
})(this);
