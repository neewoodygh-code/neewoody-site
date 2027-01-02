// Wardrobe drawers: behind the door, showing in line with the doors, showing inside the opening. Run: node scripts/test-drawers.mjs
import { readFileSync } from 'node:fs';
const root = {};
for (const f of ['smart/engine', 'smart/walkin', 'board-pack', 'smart/price']) new Function('window', readFileSync(new URL('../js/' + f + '.js', import.meta.url), 'utf8'))(root);
const E = root.SmartEngine, W = root.SmartWalkin, P = root.WardrobePrice;
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL ' + m); } };
const D = (h, front, q = 3) => ({ type: 'drawers', h, drawers: q, front }), H = h => ({ type: 'hanging', h }), S = (h, q = 2) => ({ type: 'shelves', h, shelves: q });
const door = (c, bottom = 'full', type = 'hinged') => ({ on: !!c, count: c || 1, type, bottom });
const mk = (sections, o = {}) => E.build({ w: 1236, h: 2400, d: 580, units: 1, ...o, sections });
const T = 18, by = (r, re) => r.boxes.filter(b => re.test(b.name)), cut = r => r.parts.reduce((a, p) => a + p.qty, 0);

// every mix: no clashes, the cut list counts every part, fronts never overlap and never reach outside the wardrobe
const stacks = { below: f => [H(0), D(600, f)], above: f => [D(0, f, 4), S(1200)], middle: f => [H(0), D(500, f), S(500)], two: f => [H(0), D(300, f, 1), D(600, f)], mixed: f => [H(0), D(300, 'over', 1), D(600, 'in')], chestToo: f => [H(0), D(300, f, 1), D(500, 'behind')], all: f => [D(0, f, 6)] };
for (const [k, st] of Object.entries(stacks)) for (const f of ['over', 'in', 'behind', undefined]) for (const c of [0, 1, 2]) for (const bottom of ['full', 'panel']) for (const type of ['hinged', 'sliding'])
  for (const o of [{}, { units: 2 }, { shop: { backType: 'nailon', sub: { mode: 'separate' } } }, { d: 400, w: 700 }]) {
    const l = [k, f, c, bottom, type, JSON.stringify(o)].join(' '), r = mk([{ zones: st(f), door: door(c, bottom, type) }, { zones: [H(0)], door: door(1) }], o);
    ok(!r.clashes.length, l + ': ' + r.clashes.slice(0, 3).join('; ')); ok(cut(r) === r.boxes.filter(b => b.cut).length, l + ': counts');
    ok(by(r, /^Drawer (False )?Front/).every(b => b.y >= 100), l + ': a drawer front covers the toe kick');
    ok(r.parts.every(p => p.a > 0 && p.b > 0), l + ': sizes');
    const fr = r.boxes.filter(b => b.kind === 'door' || b.kind === 'front'); ok(fr.every(b => b.y >= 0 && b.y + b.h <= 2400 && b.x >= 0 && b.x + b.w <= (o.w || 1236)), l + ': front outside the wardrobe');
  }

// showing, in line: fronts and door make one even line from the floor gap to the top, with the door gap between them
for (const bottom of ['full', 'panel']) {
  const r = mk([{ zones: [H(0), D(600, 'over')], door: door(1, bottom) }, { zones: [H(0)], door: door(1, bottom) }]);
  const col = by(r, /^(Door|Drawer Front) \(Sec 1/).sort((a, b) => a.y - b.y), full = by(r, /^Door \(Sec 2/)[0];
  ok(col.length === 4 && !by(r, /Chest|Filler|Face Strip/).length, 'in line: 3 drawers and a door, no chest');
  ok(col.every(b => b.w === full.w && b.z === full.z && b.x === col[0].x), 'in line: same width and face as the door next to it');
  ok(col[0].y === 102 && full.y === (bottom === 'full' ? 2 : 102) && Math.abs(col[3].y + col[3].h - full.y - full.h) < 1, 'in line: starts above the toe kick, ends with the door next to it (' + bottom + ')');
  for (let i = 1; i < 4; i++) { const g = col[i].y - col[i - 1].y - col[i - 1].h; ok(g >= 2 && g < 3, 'in line: gap ' + g); }
  const sh = by(r, /^Shelf, fixed/)[0], b0 = by(r, /Drawer Base/)[0], op = sh.w;
  ok(by(r, /^Shelf, fixed/).length === 1 && sh.y === 118 + 600 && b0.w === op - 27 && b0.d === 550, `in line: shelf on top of the drawers, box ${b0.w} in ${op}, runner ${b0.d}`);
  // each box stays behind its own front, or it would catch on the next one
  by(r, /Drawer Base/).forEach((q, i) => { const s = by(r, /Drawer Box Side/)[2 * i], f = col[i]; ok(q.y >= f.y && s.y + s.h <= f.y + f.h, 'box ' + (i + 1) + ' behind its own front'); });
}
// inside the opening
const r2 = mk([{ zones: [H(0), D(600, 'in')], door: door(1) }, { zones: [H(0)], door: door(0) }]), f2 = by(r2, /^Drawer Front/), s2 = by(r2, /^Shelf, fixed/)[0], d2 = by(r2, /^Door \(Sec 1/)[0];
ok(f2.every(b => b.z === 0 && b.w === Math.floor(s2.w - 6)) && f2[0].y - 118 === 3 && Math.abs(s2.y - f2[2].y - f2[2].h - 3) < 1, 'inside: 3 mm all round, face flush with the sides');
ok(by(r2, /Drawer Base/)[0].z === 18 && by(r2, /Drawer Base/)[0].d === 500, 'inside: box behind the front, 500 runner');
ok(d2.y === s2.y + 2, 'inside: the door above covers the shelf edge');
// a chest as before when it is asked for, when nothing is said, and always behind sliding doors
const key = r => r.parts.map(p => [p.name, p.a, p.b, p.qty].join('|')).join('\n');
const old = mk([{ zones: [H(0), D(600)], door: door(1) }]); ok(key(old) === key(mk([{ zones: [H(0), D(600, 'behind')], door: door(1) }])) && by(old, /Chest/).length, 'behind = the chest, unchanged');
const slid = [{ zones: [H(0), D(600)], door: door(2, 'full', 'sliding') }]; ok(key(mk(slid)) === key(mk([{ zones: [H(0), D(600, 'over')], door: door(2, 'full', 'sliding') }])), 'sliding doors always get the chest');
const open = mk([{ zones: [H(0), D(600)], door: door(0) }]); ok(by(open, /False Front/).length === 3 && !by(open, /fixed/).length, 'an old open design keeps its parts');
ok(E.finishOf({ name: 'Drawer False Front (Sec 1)', tag: 'drawer' }) === 'gloss' && E.finishOf({ name: 'Drawer Front (Sec 1)', tag: 'drawer' }) === 'gloss', 'fronts go with the door board');
// warnings
ok(/too shallow for drawer runners/.test(mk([{ zones: [D(0, 'in')], door: door(0) }], { d: 260 }).warnings.join()), 'warns: no runner fits');
ok(/come out too shallow/.test(mk([{ zones: [H(0), D(300, 'over', 5)], door: door(1) }]).warnings.join()), 'warns: too many drawers');
ok(/too narrow/.test(mk([{ zones: [H(0), D(300, 'in', 2)], door: door(0) }], { w: 270 }).warnings.join()), 'warns: too narrow');
ok(/no door is made/.test(mk([{ zones: [D(0, 'over', 6)], door: door(1) }]).warnings.join()), 'says when no door is left');
// through the walk-in builder: banding and price follow
const wk = f => W.build({ h: 2400, d: 580, room: { w: 1236 }, runs: [{ wall: 'back', at: 0, d: 580, blocks: [{ kind: 'ward', w: 1236, units: 1, secs: [{ door: 'h1', zones: [{ type: 'hanging', h: 0, n: 0 }, { type: 'drawers', h: 600, n: 3, front: f }] }, { door: 'h1', zones: [{ type: 'hanging', h: 0, n: 0 }] }] }] }], shop: {} });
const cost = r => P.materials(r.parts.map(p => ({ name: p.name, tag: p.tag, L: Math.max(p.a, p.b), W: Math.min(p.a, p.b), qty: p.qty, eb: p.band })), { doorHandle: 30, drawerHandle: 30, railRuns: [], slidingWidth: 0 });
const a = wk('behind'), b = wk('over'), hd = r => cost(r).lines.find(l => /Drawer handle/.test(l.item)).qty, rn = r => cost(r).lines.filter(l => /runners/.test(l.item)).reduce((t, l) => t + l.qty, 0);
ok(hd(a) === 3 && hd(b) === 3 && rn(a) === 3 && rn(b) === 3, 'price: 3 handles and 3 pairs of runners either way');
const fb = b.parts.find(p => /^Drawer Front/.test(p.name)).band, sb = b.parts.find(p => /^Shelf, fixed/.test(p.name)); ok(fb.t && fb.r && fb.b && fb.l, 'fronts banded all round');
ok([sb.band.t, sb.band.r, sb.band.b, sb.band.l].filter(Boolean).length === 1, 'fixed shelf banded on the front edge only');
console.log(`behind the door ${cut(a)} pieces, showing ${cut(b)} pieces; fronts ${b.parts.filter(p => /^Drawer Front/.test(p.name)).map(p => p.a + ' x ' + p.b).join(', ')}`);
console.log(bad ? `\n${bad} of ${n} failed` : `All ${n} drawer checks passed`); process.exit(bad ? 1 : 0);
