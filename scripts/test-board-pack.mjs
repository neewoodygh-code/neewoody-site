// How many boards: js/board-pack.js, and that price.js and the Cut Sheet's cut-count.js give the same number.
// Every layout is checked by hand sums: pieces inside the trimmed board, a saw cut between them, straight cuts only.
// Run: node scripts/test-board-pack.mjs
import { readFileSync } from 'node:fs'; import vm from 'node:vm';
const g = {}; g.window = g; vm.createContext(g);
for (const f of ['js/board-pack.js', 'js/cut-count.js', 'js/smart/price.js', 'js/smart/engine.js']) vm.runInContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), g, { filename: f });
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' ' + JSON.stringify(x))); };
const e = .01;
function saw(b, k) {   // can straight edge-to-edge cuts take this board apart?
  if (b.length < 2) return true;
  for (const [p, s] of [['x', 'l'], ['y', 'w']]) { const v = [...b].sort((a, c) => a[p] - c[p]); let end = v[0][p] + v[0][s];
    for (let i = 1; i < v.length; i++) { if (v[i][p] >= end + k - e) return saw(v.slice(0, i), k) && saw(v.slice(i), k); end = Math.max(end, v[i][p] + v[i][s]); } }
  return false;
}
function wrong(items, o, r) {
  const size = i => [i.l, i.w].sort((a, b) => a - b).join('x'), all = r.boards.flat();
  if (all.map(size).sort().join() !== items.map(size).sort().join()) return 'pieces lost';
  if (!o.rotate && all.map(i => i.l + 'x' + i.w).sort().join() !== items.map(i => i.l + 'x' + i.w).sort().join()) return 'grain turned';
  for (const b of r.boards) { const t = b.some(i => i.l > o.BL - 2 * o.trim || i.w > o.BW - 2 * o.trim) ? 0 : o.trim;
    for (const i of b) if (i.x < t - e || i.y < t - e || i.x + i.l > o.BL - t + e || i.y + i.w > o.BW - t + e) return 'off the board';
    if (!saw(b, o.kerf)) return 'not straight cuts'; }
  return '';
}
const O = { BL: 2440, BW: 1220, kerf: 4, trim: g.BoardPack.TRIM, rotate: false }, many = (n, l, w) => Array.from({ length: n }, () => ({ l, w }));
const n = (it, o = {}) => { const q = { ...O, ...o }, r = g.BoardPack.pack(it, q), w = wrong(it, q, r); if (w) ok(false, w, it.slice(0, 4)); return r.count; };
ok(n([]) === 0, 'nothing to cut, no boards'); ok(n(many(1, 2440, 1220)) === 1, 'a full-size piece takes an untrimmed board');
ok(n([...many(1, 2440, 600), ...many(1, 2440, 600)]) === 1, 'two full-length pieces share an untrimmed board');
ok(n(many(2, 2400, 607)) === 2 && n(many(2, 2400, 607), { trim: 0 }) === 1, 'the trim is taken off');
ok(n(many(10, 2400, 600)) === 5 && n(many(9, 2400, 400)) === 3 && n(many(8, 2400, 300)) === 2 && n(many(8, 1200, 600)) === 2, 'the everyday splits still fit: two 600s, three 400s, four 300s across'); ok(n(many(2, 1215, 1200)) === 2 && n(many(2, 1214, 1200)) === 1, 'the saw cut is counted');
ok(n(many(3, 1200, 800)) === 2 && n(many(3, 1200, 800), { rotate: true }) === 1, 'plain boards may turn pieces, grain may not');
const door = [...many(2, 760, 580), ...many(2, 580, 564), ...many(4, 564, 80), ...many(1, 756, 596)]; ok(n(door) === 1, 'the 600 door cabinet (2 before) fits one board');
let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
for (let j = 0; j < 400; j++) { const it = [], m = 3 + rnd() * 50; while (it.length < m) it.push(...many(1 + Math.floor(rnd() * 4), 80 + Math.round(rnd() * 2360), 60 + Math.round(rnd() * 1160))); n(it, { rotate: j % 3 === 0, trim: j % 4 ? 4 : 0 }); }
ok(!bad, '400 random jobs: every layout can really be sawn');
// one answer everywhere
const rows = door.map((d, i) => ({ id: 'p' + i, L: d.l, W: d.w, qty: 3 })), cs = g.CutCount.count([{ U: { boardPrice: 500 }, parts: rows, ebState: {} }]).lines.find(l => l.group === 'Boards').qty;
const pr = (b) => g.WardrobePrice.materials(rows.map((r, i) => ({ name: 'x', L: r.L, W: r.W, qty: 3, board: b && i % 2 ? 'Gloss' : '' }))); ok(cs === pr().boards, 'Cut Sheet and price list agree', [cs, pr().boards]);
const two = g.CutCount.count([{ U: {}, parts: rows.map((r, i) => ({ ...r, code: i % 2 ? 'Gloss' : 'Matte' })), ebState: {} }]).lines.reduce((a, l) => a + l.qty, 0); ok(two === pr(1).boards, 'two colours never share a board, in both', [two, pr(1).boards]);
ok(g.CutCount.sheetTrim('3 mm back panel', 18) === 0 && g.CutCount.sheetTrim('White', 3) === 0 && g.CutCount.sheetTrim('White', 18) === 4, 'back panel sheets are not trimmed');
ok(g.CutCount.packBoards([{ len: 2500, wid: 100 }], 2440, 1220, 4, false, 4).oversize.length === 1 && g.WardrobePrice.materials([{ name: 'x', L: 3000, W: 500, qty: 1 }]).oversize === 1, 'too-long parts are still reported');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
