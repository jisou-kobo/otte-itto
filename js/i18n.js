/* 日本語／英語の切り替え。日本語は index.html とコードに書いてある元の文をそのまま使う */
(function () {
'use strict';
const KEY = 'otte.lang';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pl = (n, one, many) => n + ' ' + (n === 1 ? one : many);
const FOLD_JA = { 2: '半分', 3: '3つ折り', 5: '5つ折り', 7: '7つ折り' };
const FOLD_EN = { 2: 'Half', 3: 'Thirds', 5: 'Fifths', 7: 'Sevenths' };

function detect() {
  try { const q = new URLSearchParams(location.search).get('lang'); if (q === 'ja' || q === 'en') return q; } catch (e) {}
  try { const s = localStorage.getItem(KEY); if (s === 'ja' || s === 'en') return s; } catch (e) {}
  const ls = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
  return String(ls[0] || '').toLowerCase().startsWith('ja') ? 'ja' : 'en';
}

/* ---------- index.html の英語（日本語は元の HTML） ---------- */
const HTML_EN = {
  brand: 'Otte Itto',
  tabStage: 'Stages', tabFree: 'Free play', tabLab: 'Lab', tabHow: 'How it works',
  lead: 'Fold a paper circle, cut, unfold. <span class="pc">Match the puzzle’s pattern.</span>',
  howStars: 'How to earn ★',
  starsHelp: '★ Match the puzzle (85% or more)　★★ Stay within the fold goal　★★★ Also stay within the cut goal and keep the paper in one piece<br><small>Saved when you tap “Unfold &amp; score”. Past daily puzzles can be opened from “Details” on the play screen.</small>',
  confirmYes: 'New sheet', confirmNo: 'Cancel',
  prevTitle: 'Unfolded preview', scoreLab: 'Match', freeInfo: 'Unfolded preview',
  toolP: 'Cut a shape', toolL: 'Straight cut', undo: 'Undo', reset: 'Reset', open: 'Unfold &amp; score', share: 'Share',
  details: 'Details',
  codeHelp: 'Folds and cuts can be exported and imported as text. Enter a date like <code>D 2026-12-08</code> and press “Import” to open that day’s puzzle.',
  export: 'Export', import: 'Import',
  codeEx: 'Example: F2 F2 F3 | P 0.2,0.1 0.8,0.1 0.5,0.3 ; L 0.9,0 0.6,0.25 out (F2 = Half, F3 = Thirds, P = shape, L = straight line)',
  bookH: 'Collection', bookNote: 'Up to 30 · tap one to load', save: 'Save this snowflake',
  copyLink: 'Copy link',
  makeQ: 'Make this a puzzle', mkHead: 'Make this a puzzle', mkGo: 'Create link',
  mkNote: 'Anyone who opens the link gets this shape as a puzzle.',
  labClear: '<span class="pc">Draw your own</span><span class="sp">Draw</span>', snapPc: 'Snap to grid', snapSp: 'Grid',
  labFold: 'Fold it', labGame: 'Play this shape as a puzzle',
  labPause: 'Pause', labBack: 'Step back', labFwd: 'Next step', labExit: 'Back to creases',
  labSlide: 'One piece at a time', labOnly: 'When folded, show only the inside (red)',
  labHint: 'Hint', labQuit: 'Quit challenge',
  labClaimH: 'Creases for this shape', labShow: 'Show',
  labIn: 'Skeleton (inside)', labOut: 'Skeleton (outside)', labPerp: 'Perpendiculars', labWave: 'Wavefront',
  labTime: 'Wavefront time', tEq: 't =',
  labNote: 'Drag vertices to move them. To draw your own, place points in order and tap the first one to close.',
  labDim1: 'The wavefront is the outline you get by moving every edge inward and outward at the same speed. The paths traced by its corners form the skeleton.',
  labDim2: '⚠ Only the positions of the creases are computed. <b>Mountain and valley folds (which layer ends up on top) are not.</b> What “Fold it” shows correctly is the final folded stack and the result of cutting and unfolding. The motion in between just illustrates the layers stacking up; it is not a real folding sequence. Perpendiculars can go on forever, so they stop after 100 bounces (30 while dragging).',
  h1: '<span class="n">1.</span> Folding is prime factorization',
  p1: 'Each time you fold in half, the number of layers doubles. One notch through two layers makes one point, so <b>points = layers ÷ 2</b>.<br>\n  Folding in half alone only gives 2, 4, 8, 16… layers. Six points need 12 = 2×2×3 layers, so at some point you need to <b>fold in thirds</b>. Five or seven points need folds in fifths or sevenths.<br>\n  Order doesn’t matter in multiplication, so F2 F2 F3 F2 and F2 F2 F2 F3 both give 24 layers.<br>\n  <span class="src">Source: <a href="https://moultano.wordpress.com/2026/05/01/cutting-snowflakes-and-prime-factorization/">moultano.wordpress.com</a></span>',
  h2: '<span class="n">2.</span> One straight cut (the fold-and-cut theorem)',
  p2: 'Fold a sheet flat in just the right way, and any pattern made of straight lines can be cut out with <b>a single straight cut</b> (Erik Demaine and others; there are two methods, the straight-skeleton method and the disk-packing method).<br>\n  Stage 6, “One-Cut Star”, is one of the simplest examples. To see where to fold an ordinary sheet of paper, <button class="txt" data-lab="五芒星">open it in the Fold-and-Cut Lab</button>.<br>\n  <span class="src">Source: <a href="https://erikdemaine.org/foldcut/">erikdemaine.org</a></span>',
  h3: '<span class="n">3.</span> From Japan, 300 years ago',
  p3: 'The oldest known publication is <b><i>Wakoku Chiekurabe</i> (1721)</b>, a Japanese puzzle book whose title means roughly “a contest of wits”. It includes a problem of cutting out a family crest with one cut. The idea turns up later in the story of Betsy Ross cutting a five-pointed star with a single snip (told in 1873; a legend that may or may not be true) and in Houdini’s <i>Paper Magic</i> (1922).<br>\n  <span class="src">Source: <a href="https://erikdemaine.org/foldcut/">erikdemaine.org</a></span>',
  h4: 'Reading the Fold-and-Cut Lab',
  p4: 'The <b>straight skeleton</b> (red = inside, blue = outside) is the path the corners trace as the polygon’s edges move at the same speed. <b>Perpendiculars</b> (green dotted lines) are creases that run from skeleton nodes at right angles to the edges; when one crosses the skeleton, it bends to stay at a right angle to the neighboring edge. The <b>wavefront</b> is the moving outline itself.<br>\n  Perpendiculars can go on forever, so they stop after 100 bounces (30 while dragging). A shape that hits this limit doesn’t get a complete set of creases.',
  h5: 'What “Fold it” gets right, and what is only an illustration',
  p5: 'The paper is split into pieces along the creases, and each piece is mirrored once for every crease it crosses to find where it lands when folded. Before showing a shape, we check that every route gives the same position and that all of the polygon’s edges line up on one straight line. Shapes that fail the check are not shown.<br>\n  <b>What is guaranteed is the final folded stack and the result of cutting and unfolding.</b> The motion in between is an illustration, not a real folding order. Mountain and valley folds (which layer is on top) are not computed, so we have not checked that real paper can be folded exactly this way.',
  h6: 'Is the paper in one piece?',
  p6: 'In real paper cutting, any bit that isn’t attached falls away, no matter how small. We paint the unfolded paper onto a grid and check two things.<br>\n  <b>Scraps</b>: a piece separated from the main sheet counts if it is larger than 4 grid pixels (at 400 px across, that is about 0.003% of the circle; anything smaller is treated as noise at the grid edges).<br>\n  <b>Necks</b>: whether any part comes loose when the paper’s edges are shaved slightly. A thin connection would tear in real paper.<br>\n  During play we check at 400 px across and shave 1% of the radius. <b>The stages and daily puzzles only use shapes with no scrap larger than 4 pixels at 400, 800 or 1200 px across</b>, and that stay in one piece when shaved by 1%, 2% and 3% (at 400 and 800 px).',
  h7: 'Daily puzzle',
  p7: 'The shape is determined by the date (version 4), and only shapes that pass the checks above are used. Type a date like <code>D 2026-12-08</code> in the code box to open that day’s puzzle.',
  h8: 'How this game simplifies things',
  p8: 'The paper is always a circle (it keeps clean symmetry even when folded in thirds or fifths). Folds only divide the paper radially from the center. The puzzles don’t use true fold-and-cut creases (that is what the Fold-and-Cut Lab is for).',
  h9: 'Fold sequence solver',
  solveLab: 'Points'
};
const ATTR_EN = {
  snd: 'Sound: off', back: 'Back to list', prevStage: 'Previous puzzle', nextStage: 'Next puzzle',
  prevBig: 'Tap to enlarge', prevAria: 'Unfolded preview', undo1: 'Undo', reset1: 'Start over',
  labPreset: 'Shape', mkName: 'Name (optional)', mkClose: 'Close', mkUrl: 'Puzzle link', labUndo: 'Undo last point', lang: 'Language: English (日本語に切り替え)', share: 'Share'
};

/* ---------- コードの中の文（[日本語, 英語]。関数なら vars を受け取る） ---------- */
const D = {
  title: ['折って一刀 ― 紙きり雪の結晶パズル', 'Otte Itto — fold-and-cut snowflake puzzle'],
  desc: ['丸い紙を折って、切って、開くと雪の結晶ができる。ブラウザで遊べる切り紙パズルと、一刀切りの定理を確かめる研究室。',
    'Fold a paper circle, cut it, and unfold it into a snowflake. A paper-cutting puzzle for the browser, plus a lab for the fold-and-cut theorem.'],
  langAria: ['言語：日本語（Switch to English）', 'Language: English (日本語に切り替え)'],
  foldName: [v => FOLD_JA[v.f], v => FOLD_EN[v.f]],
  // 折り
  'fold.only': ['折れるのは 半分・3つ折り・5つ折り・7つ折り だけです。', 'You can only fold in Half, Thirds, Fifths or Sevenths.'],
  'fold.first': [v => '最初は「半分」から。平らな丸い紙を、いきなり' + v.f + 'つ折りにはできません。',
    v => 'Start with “Half”. A flat circle can’t be folded into ' + FOLD_EN[v.f].toLowerCase() + ' right away.'],
  'fold.max': ['重なりは48枚まで。これ以上は厚くて切れません。', 'Up to 48 layers. Any thicker and it won’t cut.'],
  // コードの読み込み
  'code.center': ['中心を通る直線には out/in が使えません', 'out/in can’t be used for a line through the center'],
  'code.bar': ['区切りの | は1つだけです', 'Use only one “|” separator'],
  'code.fold': [v => `折りの「${v.t}」が読めません（F2・F3・F5・F7 と書きます）`, v => `Can’t read the fold “${v.t}” (write F2, F3, F5 or F7)`],
  'code.where': [v => `${v.i}番目の切り「${v.p}」`, v => `Cut ${v.i} “${v.p}”`],
  'code.head': [v => v.w + '：先頭は P（多角形）か L（直線）です', v => v.w + ': must start with P (polygon) or L (line)'],
  'code.pt': [v => `${v.w}：座標の「${v.p}」が読めません（x,y の形）`, v => `${v.w}: can’t read the coordinate “${v.p}” (use x,y)`],
  'code.poly3': [v => v.w + '：多角形は3点以上です', v => v.w + ': a polygon needs at least 3 points'],
  'code.line3': [v => v.w + '：直線は「L 点 点 捨てる側」の3つです', v => v.w + ': a line takes 3 items, “L point point side”'],
  'code.same': [v => v.w + '：直線の2点が同じです', v => v.w + ': the line’s two points are the same'],
  'code.foldFirst': ['切る前に折ってください', 'Fold before you cut'],
  'code.date': ['日付は D 2026-12-08 の形で', 'Write the date like D 2026-12-08'],
  'code.empty': ['コードが空です', 'The code box is empty'],
  'code.loaded': ['読み込みました', 'Loaded'],
  'code.fail': [v => '読み込めません：' + v.m, v => 'Couldn’t load: ' + v.m],
  // 盤面
  'board.back': ['タップで、折った紙にもどる', 'Tap to go back to the folded paper'],
  'board.first': ['まず「半分」で折ろう', 'Start by folding in Half'],
  'st.none': ['まだ折っていません', 'Not folded yet'],
  'st.count': [v => `折った回数 ${v.f} ・ とがり ${v.p}つ ・ 切った回数 ${v.c}`,
    v => `${pl(v.f, 'fold', 'folds')} · ${pl(v.p, 'point', 'points')} · ${pl(v.c, 'cut', 'cuts')}`],
  'btn.next': ['次のお題へ ›', 'Next puzzle ›'], 'btn.list': ['一覧へもどる', 'Back to list'],
  'btn.score': ['開いて採点', 'Unfold & score'], 'btn.open': ['開く', 'Unfold'],
  // 結果
  'res.clear': [v => `${v.s} クリア！`, v => `${v.s} Cleared!`],
  'res.miss': ['まだ一致していません。紙をタップしてもどり、直してみよう。', 'Not a match yet. Tap the paper to go back and adjust.'],
  'res.two': [v => `${v.n}回以内で折ると★★`, v => `Use at most ${pl(v.n, 'fold', 'folds')} for ★★`],
  'res.three': [v => `${v.n}回以内で切って、紙がバラバラにならなければ★★★`, v => `Use at most ${pl(v.n, 'cut', 'cuts')} and keep the paper in one piece for ★★★`],
  'res.toLab': ['ふつうの紙での星の一刀切りを、研究室で見る ›', 'See the one-cut star on ordinary paper in the Lab ›'],
  'res.points': [v => `とがりの数が合っていないかも。お題は${v.n}つです`, v => `The number of points may be off. The puzzle has ${v.n}.`],
  'res.mirror': ['形は合っていそう。左右を逆にして切ってみて', 'The shape looks right. Try cutting it mirrored.'],
  apart: [v => `紙が ${v.n} 片に分かれています（本物の切り紙ならこぼれ落ちます）`, v => `The paper is in ${v.n} pieces (with real paper, they would fall out)`],
  cheer: ['クリア！', 'Cleared!'],
  // 見出し
  stage: [v => v.ja, v => v.en],
  'head.daily': [v => `きょうのお題 ${v.d}`, v => `Today’s puzzle · ${v.e}`],
  'head.past': [v => `${v.d} のお題`, v => `Puzzle · ${v.e}`],
  'head.par': [v => `目標　${v.f}回折って${v.c}回切る`, v => `Goal: ${pl(v.f, 'fold', 'folds')}, ${pl(v.c, 'cut', 'cuts')}`],
  'help.prev': ['「開くとこうなる」の見かた：水色がお題の紙です。白く見える所は切り足りない所、暗い青は切りすぎた所。点線は、いま切っている場所です。',
    'Reading the preview: light blue is the puzzle’s paper. White areas still need cutting; dark blue areas are cut too much. The dashed line marks where you are cutting now.'],
  'help.best': [v => `<br>これまでの最高：そっくり度 ${v.p}%${v.m != null ? `・最少 ${v.m}手` : ''}`,
    v => `<br>Best so far: ${v.p}% match${v.m != null ? ` · fewest moves ${v.m}` : ''}`],
  'help.free': ['水色はありません（自由に遊ぶ）。点線は、いま切っている場所です。', 'No light blue here (free play). The dashed line marks where you are cutting now.'],
  // 操作
  'cf.half': ['切ったあとは折れません。新しい紙にして、半分から折り直しますか？', 'You can’t fold after cutting. Start a new sheet and fold it in Half?'],
  'cf.other': [v => `切ったあとは折れません。新しい紙では、最初に「半分」が要ります（${v.f}つ折りはそのあと）。`,
    v => `You can’t fold after cutting. A new sheet needs “Half” first (then ${FOLD_EN[v.f]}).`],
  'cf.yesHalf': ['新しい紙にして折る', 'New sheet & fold'], 'cf.yes': ['新しい紙にする', 'New sheet'],
  'cf.reset': ['最初からやり直しますか？ 折りも切りも消えます。', 'Start over? All folds and cuts will be cleared.'],
  'cf.yesReset': ['最初からにする', 'Start over'],
  'say.firstCut': ['紙の上を押して点を置き、最初の点をもう一度押すと切り抜けます', 'Tap the paper to place points. Tap the first point again to cut the shape out.'],
  'say.cut': ['切りました。よければ「開いて採点」', 'Cut! If it looks good, tap “Unfold & score”.'],
  'say.toolP': ['点を置いていき、最初の点を押すと切り抜けます', 'Place points, then tap the first point to cut out.'],
  'say.toolL': ['2点で線を引いて、捨てる側を押します', 'Tap 2 points to draw a line, then tap the side to throw away.'],
  'say.foldFirst': ['先に紙を折ってください', 'Fold the paper first'],
  'say.side': ['次に、捨てる側を押します', 'Now tap the side to throw away'],
  'say.newSheet': [v => `新しい紙です。まず「半分」、そのあと「${v.f}つ折り」`, v => `New sheet. First “Half”, then “${FOLD_EN[v.f]}”.`],
  // 一覧
  'daily.note': ['きょうのお題・毎日1問、日替わり', 'Daily puzzle · a new one every day'],
  'daily.name': [v => `${v.m}月${v.d}日のお題`, v => `${MON[v.m - 1]} ${v.d} puzzle`],
  'daily.btn': ['挑戦する', 'Play'],
  // 図鑑
  'book.empty': ['まだ空っぽです。開いた結晶をここに残せます', 'Nothing here yet. Save your unfolded snowflakes here.'],
  'book.del': ['削除', 'Delete'],
  'book.cutFirst': ['切ってから図鑑に入れてください', 'Cut something before saving it'],
  'book.full': ['図鑑は30個まで。どれか削除してください', 'The collection holds 30. Delete one first.'],
  'book.saved': ['図鑑に入れました', 'Saved to the collection'],
  // ソルバー
  'sv.range': ['1〜24の整数を入れてください', 'Enter a whole number from 1 to 24'],
  'sv.head': [v => `とがり ${v.n} → 重なり ${v.l}${v.f}`, v => `${pl(v.n, 'point', 'points')} → ${v.l} layers${v.f}`],
  'sv.no': [v => `${v.h} → この工房の折りボタン（2/3/5/7）では作れない`, v => `${v.h} → not possible with the fold buttons (2/3/5/7)`],
  'sv.ok': [v => `${v.h} → 最少の折り：${v.o}（${v.n}回）`, v => `${v.h} → fewest folds: ${v.o} (${pl(v.n, 'fold', 'folds')})`],
  'sv.play': [v => v.o + ' で自由に遊ぶ', v => 'Free play with ' + v.o],
  // シェア
  'sh.stage': [v => `折って一刀『${v.n}』を${v.s}でクリアしました（${v.f}回折って${v.c}回切る）`,
    v => `I cleared “${v.n}” in Otte Itto ${v.s} (${pl(v.f, 'fold', 'folds')}, ${pl(v.c, 'cut', 'cuts')})`],
  'sh.daily': [v => `折って一刀 ${v.m}月${v.d}日のお題を${v.s}でクリアしました`,
    v => v.today ? `I cleared today’s Otte Itto puzzle (${MON[v.m - 1]} ${v.d}) ${v.s}` : `I cleared the Otte Itto puzzle for ${MON[v.m - 1]} ${v.d} ${v.s}`],
  'sh.copied': ['リンクをコピーしました', 'Link copied'],
  'sh.copyFail': ['コピーできませんでした', 'Couldn’t copy the link'],
  // 自作のお題
  'cu.untitled': ['みんなのお題', 'Custom puzzle'],
  'cu.par': [v => `作った人の回数: ${v.f}回折って${v.c}回切る`, v => `Creator’s count: ${pl(v.f, 'fold', 'folds')}, ${pl(v.c, 'cut', 'cuts')}`],
  'cu.got': ['もらったお題', 'Puzzles from friends'],
  'cu.made': ['作ったお題', 'Your puzzles'],
  'cu.bad': ['このお題は開けません', 'This puzzle link can’t be opened'],
  'mk.err.read': ['お題のコードが読めません', 'The puzzle code can’t be read'],
  'mk.err.long': ['お題が長すぎます（コードは600文字まで）', 'The puzzle is too long (600 characters max)'],
  'mk.err.empty': ['折って切った形だけがお題にできます', 'Only a folded and cut design can be a puzzle'],
  'mk.err.folds': ['折りは5回までです', 'Up to 5 folds'],
  'mk.err.cuts': ['切りは6回までです', 'Up to 6 cuts'],
  'mk.err.pts': ['ひとつの形の点は12個までです', 'Each shape can have up to 12 points'],
  'mk.err.nothing': ['ほとんど切れていないので、お題にできません', 'Almost nothing is cut away, so it can’t be a puzzle'],
  'mk.err.apart': ['紙がバラバラになる形はお題にできません（離れた紙くずか、細いくびれがあります）', 'Designs that fall apart can’t be puzzles (there’s a loose scrap or a thin neck)'],
  'mk.made': ['お題のリンクができました', 'Puzzle link created'],
  'sh.made': [v => v.n ? `折って一刀でお題『${v.n}』を作りました。解けるかな？` : '折って一刀でお題を作りました。解けるかな？',
    v => v.n ? `I made an Otte Itto puzzle, “${v.n}” — can you solve it?` : 'I made an Otte Itto puzzle — can you solve it?'],
  'sh.custom': [v => v.n ? `折って一刀のお題『${v.n}』を${v.s}で解きました（${v.f}回折って${v.c}回切る）` : `折って一刀のみんなのお題を${v.s}で解きました（${v.f}回折って${v.c}回切る）`,
    v => v.n ? `I solved “${v.n}” in Otte Itto ${v.s} (${pl(v.f, 'fold', 'folds')}, ${pl(v.c, 'cut', 'cuts')})` : `I solved a custom Otte Itto puzzle ${v.s} (${pl(v.f, 'fold', 'folds')}, ${pl(v.c, 'cut', 'cuts')})`],
  // 研究室
  snd: [v => v.on ? '音：オン' : '音：オフ', v => v.on ? 'Sound: on' : 'Sound: off'],
  'lab.fail': [v => '計算できません：' + v.m, v => 'Can’t compute: ' + v.m],
  'lab.placing': [v => `点を順に置いて、最初の点を押すと閉じます（${v.n}点）`, v => `Place points in order, then tap the first one to close (${pl(v.n, 'point', 'points')})`],
  'lab.start': ['紙の上を押して、多角形の頂点を置いてください', 'Tap the paper to place the polygon’s corners'],
  'lab.max': ['頂点は40個までです', 'Up to 40 corners'],
  'lab.busy': ['計算中…', 'Calculating…'],
  'lab.claim.ok': ['<b>本物の一刀切り</b>：盤面の線で紙を折ると、多角形の辺がすべて一本の直線の上に重なります。そこをまっすぐ1回切れば、この形が切り出せます（Demaine–Demaine–Lubiw の直線骨格法）。',
    '<b>A true fold-and-cut</b>: Fold the paper along the lines on the board and every edge of the polygon lands on one straight line. One straight cut there cuts out this shape (the straight-skeleton method of Demaine, Demaine and Lubiw).'],
  'lab.claim.truncated': ['<b style="color:#ffb35a">垂線が100回で止まっているので、この折り線は完全ではありません</b>（止まった先が紙の中なら × を付けています）。',
    '<b style="color:#ffb35a">The perpendiculars stop after 100 bounces, so these creases are incomplete</b> (an × marks each one that stops inside the paper).'],
  'lab.claim.failed': ['<b style="color:#ffb35a">この折り線ではつじつまが合いませんでした</b>（計算の限界です。正しい折り線はあるはずです）。',
    '<b style="color:#ffb35a">These creases don’t fit together</b> (a limit of this calculation; correct creases should exist).'],
  'lab.claim.unknown': ['<b>直線骨格法の折り線</b>：この線で切り出せるかは、「折ってみる」で確かめられます。',
    '<b>Straight-skeleton creases</b>: Press “Fold it” to check whether these lines cut out the shape.'],
  'lab.claim.none': ['<b>直線骨格法の折り線</b>：多角形を描くと、一刀切りのための折り線を計算します。',
    '<b>Straight-skeleton creases</b>: Draw a polygon to compute the creases for a single straight cut.'],
  'lab.claimH': ['この形の折り線', 'Creases for this shape'],
  'lab.info': [v => `頂点 ${v.n} ／ 内側の骨格 ${v.a}本 ／ 外側 ${v.b}本 ／ 垂線 ${v.c}本`,
    v => `${pl(v.n, 'corner', 'corners')} / inner skeleton: ${v.a} / outer: ${v.b} / perpendiculars: ${v.c}`],
  'lab.noPerp': ['。垂線が0本なので、折り線は骨格だけです', '. There are no perpendiculars, so the creases are just the skeleton'],
  'lab.starNote': ['（中心から出る放射線10本。パズルのステージ6「一刀の星」と同じ折り方です。垂線が曲がる様子は「矢印」や「結晶のとがり」で見られます）',
    ' (10 rays from the center, the same folds as Stage 6 “One-Cut Star”. To see perpendiculars bend, try “Arrow” or “Crystal Spike”.)'],
  'lab.why.trunc': ['打ち切りがあるので、折り線が完全ではありません', 'Some lines were cut short, so the creases are incomplete'],
  'lab.why.fail': [v => '折った姿は出せません：' + v.r, v => 'Can’t show the folded paper: ' + v.r],
  'lab.step': [['① 折り線', '② たたむ', '③ 一刀', '④ 開く'], ['① Creases', '② Fold', '③ One cut', '④ Unfold']],
  'lab.hover': ['たたんだ姿か、この図を指すと、同じピースが光ります', 'Point at the folded paper or this diagram to light up matching pieces'],
  'lab.stats': [v => `ピース ${v.p} / 重なり最大 ${v.l} 枚 / 辺のずれ ${v.e}`, v => `${pl(v.p, 'piece', 'pieces')} / up to ${v.l} layers / edge error ${v.e}`],
  'lab.starStats': ['　｜　たたむと細いくさびになります。パズルのステージ6「一刀の星」（F2 F5）と同じ折り方です',
    '  |  It folds into a thin wedge, the same folds as Stage 6 “One-Cut Star” (F2 F5)'],
  'lab.dropped': ['形が抜けて、紙に穴が開きました', 'The shape drops out, leaving a hole in the paper'],
  'lab.legend': ['赤＝多角形の内側、白＝外側、金＝多角形の辺（上下の順は表していません）', 'Red = inside the polygon, white = outside, gold = its edges (layer order not shown)'],
  'lab.pause': ['一時停止', 'Pause'], 'lab.again': ['もう一度', 'Replay'], 'lab.play': ['再生', 'Play'],
  'lab.slider': [v => `② たたむ（手で1枚ずつ）　${v.k} / ${v.n} 枚`, v => `② Fold (one piece at a time)   ${v.k} / ${v.n}`],
  'lab.sliderNote': ['水色の実線＝いま移したピース、点線＝その元の場所。金の点線＝一直線 ℓ', 'Cyan solid = the piece just moved, dashed = where it was. Gold dashed = the line ℓ'],
  'lab.here': [v => `ここには ${v.n} 枚重なっています`, v => `${pl(v.n, 'layer', 'layers')} here`],
  'lab.where': ['このピースの、たたんだ先が光っています', 'Lit up: where this piece lands when folded'],
  'lab.game': [v => `一刀チャレンジ：たたんだ紙の上を、なぞって直線を1本引いてください。線の片側が切り落とされます。${v.below ? '下' : '右'}の図の形が抜ければ成功です。`,
    v => `One-Cut Challenge: drag across the folded paper to draw one straight line. Everything on one side is cut away. You win if the shape in the diagram ${v.below ? 'below' : 'on the right'} drops out.`],
  'lab.gameHover': ['金の線の内側がお題です。赤＝いまの線で抜ける所', 'The target is inside the gold outline. Red = what your line cuts out'],
  'lab.own': ['（自分の形）', '(Your own shape)'],
  'lab.notCut': ['紙が切れていません', 'The paper isn’t cut'],
  'lab.win': ['一刀で切り出せた！', 'Cut out in one snip!'],
  'lab.close': ['おしい。90.0%で★', 'So close! ★ at 90.0%'],
  'lab.best': [v => `　最高 ${v.p}%`, v => `  Best ${v.p}%`],
  'lab.gameTitle': ['一刀チャレンジ', 'One-Cut Challenge'],
  'lab.gameNote': ['直線を1本。どちら側が形になってもかまいません', 'One straight line. Either side can be the shape.']
};
const STAGE_EN = ['First Fold', 'Cross', 'Eight Ways', 'Three Petals', 'Snowflake', 'One-Cut Star', 'Twelve Petals', 'Trefoil Crest', 'Seven-Point Star', 'Big Crystal'];
const PRESET_EN = {
  '五芒星': 'Star', '正三角形': 'Triangle', '長方形': 'Rectangle', 'L字': 'L-shape', '家': 'House', '矢印': 'Arrow',
  '結晶のとがり': 'Crystal Spike', '菱の紋（オリジナル）': 'Diamond Crest (original)', 'うまく折れない例': 'A shape that won’t fold'
};
/* 計算部（skeleton.js / fold.js）の理由文 */
const CORE_EN = {
  '頂点は3つ以上必要です': 'needs at least 3 corners', '頂点は40個までです': 'up to 40 corners',
  '頂点がほかの辺や頂点に重なっています': 'a corner touches another edge or corner', '辺が交差しています': 'edges cross each other',
  '面積がありません': 'the shape has no area', 'イベントが終わりません': 'the events never finish',
  '波面をつなぎ直せません': 'couldn’t reconnect the wavefront', '面が閉じません': 'a face doesn’t close',
  '内側の波面が消えません': 'the inner wavefront never vanishes',
  '打ち切りがあるので、折り線が完全ではありません': 'some lines were cut short, so the creases are incomplete',
  '折り線をピースに分けられません': 'couldn’t split the creases into pieces', 'つながっていないピースがあります': 'some pieces aren’t connected'
};

let lang = detect();
const listeners = [];
function t(key, vars) {
  const e = D[key];
  if (!e) { console.warn('i18n: no key', key); return key; }
  const v = e[lang === 'en' ? 1 : 0];
  return typeof v === 'function' ? v(vars || {}) : v;
}
function core(msg) {
  if (lang !== 'en') return msg;
  if (CORE_EN[msg]) return CORE_EN[msg];
  const m = /^折り線のつじつまが合いません（ずれ (.*)）$/.exec(msg);
  return m ? `the creases don’t fit together (error ${m[1]})` : msg;
}
function apply() {
  const en = lang === 'en';
  document.documentElement.lang = lang;
  document.title = t('title');
  let md = document.querySelector('meta[name=description]');
  if (md) md.setAttribute('content', t('desc'));
  document.querySelectorAll('[data-i18n]').forEach(el => {
    if (el._ja == null) el._ja = el.innerHTML;
    const k = el.dataset.i18n;
    el.innerHTML = en && HTML_EN[k] != null ? HTML_EN[k] : el._ja;
  });
  document.querySelectorAll('[data-i18n-attr]').forEach(el => {
    if (!el._jaAttr) el._jaAttr = {};
    for (const pair of el.dataset.i18nAttr.split(',')) {
      const [a, k] = pair.split(':');
      if (!(a in el._jaAttr)) el._jaAttr[a] = el.getAttribute(a);
      el.setAttribute(a, en && ATTR_EN[k] != null ? ATTR_EN[k] : el._jaAttr[a]);
    }
  });
  const b = document.getElementById('lang');
  if (b) { b.classList.toggle('en', en); b.setAttribute('aria-label', t('langAria')); b.title = t('langAria'); }
}
function set(l) {
  if (l !== 'ja' && l !== 'en') return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch (e) {}
  apply();
  for (const f of listeners) { try { f(l); } catch (e) { console.error(e); } }
}
window.I18N = {
  get lang() { return lang; }, t, set, apply, core,
  onChange: f => listeners.push(f),
  stage: i => lang === 'en' ? STAGE_EN[i] : null,
  preset: n => lang === 'en' && PRESET_EN[n] ? PRESET_EN[n] : n,
  month: m => MON[m - 1]
};
window.tr = t;
apply();
})();
