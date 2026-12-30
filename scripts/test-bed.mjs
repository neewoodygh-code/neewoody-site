// Cabinets and Furniture, steps 1 to 3 (plan section 9c): the owner's laminate bed with drawers (2026-12-21) built from
// blocks by js/smart/furniture.js must give HIS cut list part for part (his green sheet, cm turned into mm) plus the
// middle he described (backers, supports, grid, top), with no parts running into each other.
// The curved footboard is cut as rectangles and bent in the workshop (2026-12-23).
// Changed 2026-12-24 (owner): 3 bays, mid divs doubled, side mounts, L profile and one long hole; the bunk on hardwood posts.
// Run: node scripts/test-bed.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = { window: {} }; vm.createContext(ctx);
for (const f of ['js/smart/engine.js', 'js/smart/furniture.js']) vm.runInContext(readFileSync(f, 'utf8'), ctx, { filename: f });
const F = ctx.window.SmartFurniture;

// [what (a word in the part name), short, long, qty]
const EXPECT = [
  // the owner's green sheet
  ['Top', 600, 1870, 2],
  ['Bottom', 600, 1834, 2],
  ['Divider', 244, 600, 8],
  ['Side', 332, 600, 4],
  ['Base Long Rail', 70, 1834, 4],
  ['Base Cross Rail', 70, 564, 10],
  ['Panel', 450, 1870, 2],            // bed sides
  ['Doubling Strip', 100, 1870, 2],   // their top 10 cm doubled
  ['Panel', 1200, 1927, 2],           // headboard, two layers
  // the middle (owner's method)
  ['Panel', 350, 1870, 2],            // backers
  ['Panel', 232, 1870, 2],            // supports
  ['Grid Long Rail', 100, 1870, 2],
  ['Grid Cross Rail', 100, 619, 7],
  ['Deck', 655, 1870, 1],
  // one drawer in each of the 6 bays (587 wide): boxes 587 - 27, under the 58 profile (244 - 58 - 24 high), 550 runners;
  // fronts share the 1834 hole with 2 between them, 35 finger gap over them
  ['Drawer Front', 207, 608, 6],
  ['Drawer Base', 550, 560, 6],
  ['Drawer Box Front/Back', 150, 560, 12],
  ['Drawer Box Side', 150, 514, 12],
  // the curved footboard, 96 deep, as rectangles (plan 9d)
  ['Core Plate', 60, 1855, 2], ['Core Stud', 60, 314, 7], ['Corner Former', 60, 60, 4], ['Inner Skin', 450, 2080, 1], ['Outer Skin', 450, 2140, 1],
];

const st = F.STARTERS.bed();
const r = F.build({ type: 'furniture', shop: { thick: 18 }, blocks: st.blocks });
const got = {};
r.parts.forEach(p => {
  const kind = p.name.replace(/\s*\([^()]*\)$/, '').replace(/, layer \d+$/, '');
  const k = kind + '|' + Math.min(p.a, p.b) + 'x' + Math.max(p.a, p.b);
  got[k] = (got[k] || 0) + p.qty;
});
let failed = 0;
const want = {};
EXPECT.forEach(([kind, a, b, q]) => { const k = kind + '|' + a + 'x' + b; want[k] = (want[k] || 0) + q; });
for (const k of new Set([...Object.keys(want), ...Object.keys(got)])) {
  const ok = want[k] === got[k];
  if (!ok) failed++;
  console.log((ok ? 'ok   ' : 'FAIL ') + k.padEnd(34) + ' want ' + String(want[k] || 0).padStart(2) + '  got ' + String(got[k] || 0).padStart(2));
}
const pieces = r.parts.reduce((a, p) => a + p.qty, 0);
console.log('\n' + pieces + ' pieces, ' + r.parts.length + ' rows');
if (r.clashes.length) { failed++; console.log('CLASHES:\n  ' + r.clashes.join('\n  ')); } else console.log('no clashes');
if (r.warnings.length) console.log('warnings:\n  ' + r.warnings.join('\n  '));

// footprint check: the bed is 1927 wide and the platforms + middle + bed sides fill it exactly
const xs = r.boxes.map(b => [b.x, b.x + b.w]).flat();
const w = Math.round(Math.max(...xs) - Math.min(...xs));
if (w !== 1927) { failed++; console.log('FAIL bed width ' + w + ', want 1927'); } else console.log('bed width 1927');

// mattress space: inside the doubled rims 1855 across (Ghana queen 1829 + 26)
const strips = r.boxes.filter(b => /Doubling Strip/.test(b.name)).sort((a, b) => a.x - b.x);
const inside = Math.round(strips[1].x - (strips[0].x + strips[0].w));
if (inside !== 1855) { failed++; console.log('FAIL inside the rims ' + inside + ', want 1855'); } else console.log('inside the rims 1855 (mattress 1829)');

// one long opening in each bed side, the fronts flush in it, every joint over a doubled mid div, the finger gap clear
for (const side of ['Left', 'Right']) {
  const row = r.parts.find(p => p.name === 'Panel (' + side + ' bed side)');
  const panel = r.boxes.filter(b => b.name === 'Panel (' + side + ' bed side)');
  const fronts = r.boxes.filter(b => b.name === 'Drawer Front (' + side + ' platform)').sort((a, b) => a.z - b.z);
  const divs = r.boxes.filter(b => b.name === 'Divider (' + side + ' platform)');
  const joints = fronts.slice(1).every((f, i) => divs.some(d => d.z <= fronts[i].z + fronts[i].d && divs.some(e => e.z + e.d >= f.z && Math.abs(e.z - d.z) <= 18.1)));
  const good = row && /1 opening 1834 × 244, cut on the bench/.test(row.note) && fronts.length === 3 && fronts.every(f => f.w === 18 && f.x === panel[0].x && Math.abs(332 - f.y - f.h - 35) < .1) && joints;
  const gaps = fronts.slice(1).map((f, i) => f.z - fronts[i].z - fronts[i].d);
  if (!good || gaps.some(g => g < 2 || g > 3)) { failed++; console.log('FAIL ' + side + ' bed side: ' + (row && row.note) + ' joints ' + joints + ' gaps ' + gaps); } else console.log(side + ' bed side: one opening 1834 x 244, 3 fronts flush, joints over the mid divs, 35 finger gap');
  const prof = r.boxes.find(b => b.name === 'L profile (' + side + ' platform)'), dbx = r.boxes.filter(b => b.block === side + ' platform' && b.tag === 'drawer' && b.kind !== 'front');
  if (!prof || Math.max(...dbx.map(b => b.y + b.h)) > prof.y - 2) { failed++; console.log('FAIL ' + side + ': a drawer box meets the profile'); } else console.log(side + ' drawer boxes pass under the L profile');
}
const two = F.STARTERS.bed(); two.blocks.filter(b => b.kind === 'box').forEach(b => { b.bays = 2; b.divLayers = 1; b.hole = ''; });
const r2 = F.build({ shop: {}, blocks: two.blocks });
if (r2.warnings.filter(w => /spans 908 mm on one board/.test(w)).length !== 2) { failed++; console.log('FAIL the old 908 span is not flagged ' + r2.warnings); } else console.log('the old 2-bay platform is flagged: spans 908, will bend');
const runners = new Set(r.parts.filter(p => p.name.startsWith('Drawer Base')).map(p => (p.note.match(/(\d+) mm runners/) || [])[1]));
if (runners.size !== 1 || !runners.has('550')) { failed++; console.log('FAIL runners ' + [...runners]); } else console.log('runners 550 (22") side mount in the 600 deep platforms');
// the premium option: ADD concealed undermount, 18 mm side version: inside = 587 - 49 = 538, outside 574, 550 runners,
// inside length 540, sides 186 - 17 - 7 = 162, bottom and back raised 11, at least 27.5 floor to drawer bottom
const ru = F.build({ type: 'furniture', shop: { thick: 18, runner: 'under' }, blocks: st.blocks });
const has = (n, a, b, q) => ru.parts.filter(p => p.name.startsWith(n) && Math.min(p.a, p.b) === a && Math.max(p.a, p.b) === b).reduce((t, p) => t + p.qty, 0) === q;
const umOk = has('Drawer Box Front', 162, 574, 6) && has('Drawer Box Back', 151, 574, 6) && has('Drawer Box Side', 162, 540, 12) && has('Drawer Bottom, raised', 538, 540, 6) && !ru.clashes.length;
const plat = ru.boxes.find(b => b.name === 'Bottom (Left platform)'), dbot = ru.boxes.filter(b => b.name === 'Drawer Bottom, raised (Left platform)');
const clear = Math.min(...dbot.map(b => b.y)) - (plat.y + plat.h);
if (!umOk || clear < 27.5) { failed++; console.log('FAIL undermount option (floor clearance ' + clear + ')'); } else console.log('undermount option: boxes 574 / 538 inside, 550 runners, ' + clear + ' floor to drawer bottom, no clashes');

// step 3, the contents rule: the Ghana queen mattress (72 x 75 in = 1829 x 1905, R30 corners) inside the rims and
// between the footboard's skins (made in the workshop, left out of the cut list) and the headboard: 1855 x 1930,
// play 26 across and 25 along; the footboard's R60 inside corners clear (R72 is the most that would)
const m = r.contents.find(c => c.name === 'Mattress');
const mOk = m && m.inside[0] === 1855 && m.inside[1] === 1930 && m.play[0] === 26 && m.play[1] === 25 && m.rmax === 72 && m.fits;
if (!mOk) { failed++; console.log('FAIL mattress ' + JSON.stringify(m)); } else console.log('mattress 1829 x 1905: inside 1855 x 1930, play 26 / 25, R60 corners clear (max R72)');
const skins = r.boxes.filter(q => /Skin/.test(q.name)), reach = [Math.min(...skins.map(q => q.x)), Math.max(...skins.map(q => q.x + q.w)), Math.min(...skins.map(q => q.z)), Math.max(...skins.map(q => q.z + q.d))].map(Math.round).join();
if (reach !== '0,1927,0,96') { failed++; console.log('FAIL footboard outline ' + reach); } else console.log('footboard 1927 x 96, meets the bed sides at 96');
const thick = F.STARTERS.bed(); thick.blocks.find(b => b.kind === 'contents').h = 10;
const rt = F.build({ type: 'furniture', shop: { thick: 18 }, blocks: thick.blocks }), mt = rt.contents[0];
if (!mt.fits || mt.play[0] !== 26 || mt.play[1] !== 25 || rt.warnings.length !== r.warnings.length) { failed++; console.log('FAIL 10 in mattress ' + JSON.stringify(mt)); } else console.log('10 in thick mattress fits the same (play 26 / 25)');
const tooLong = F.STARTERS.bed(); tooLong.blocks.find(b => b.kind === 'contents').d = 78;
const rl = F.build({ type: 'furniture', shop: { thick: 18 }, blocks: tooLong.blocks });
if (!rl.warnings.some(w => /runs into Headboard/.test(w)) || !rl.warnings.some(w => /-51 mm of play front to back/.test(w))) { failed++; console.log('FAIL a 78 in mattress is not flagged'); } else console.log('a 72 x 78 mattress is flagged: runs into the headboard, -51 mm play');

// the bunk (2026-12-23): fits, bears, and is safe to the guard sizes
const bs = F.STARTERS.bunk(), bk = F.build({ type: 'furniture', shop: {}, blocks: bs.blocks }), bb = n => bs.blocks.find(b => b.name === n);
const yes = (c, m) => { if (!c) { failed++; console.log('FAIL bunk: ' + m); } else console.log('bunk: ' + m); };
yes(!bk.clashes.length && !bk.warnings.length, 'no clashes or warnings, ' + bk.parts.reduce((a, p) => a + p.qty, 0) + ' pieces ' + bk.clashes.slice(0, 3) + bk.warnings.slice(0, 3));
yes(bk.contents.every(c => c.fits && c.play.every(v => v == null || v >= 25 && v <= 27)), 'both mattresses fit with 25 to 27 play');
const all = bk.boxes.filter(q => q.kind !== 'contents'), ext = (a, d) => Math.max(...all.map(q => q[a] + q[d])) - Math.min(...all.map(q => q[a]));
yes(ext('x', 'w') <= 3550 && 3000 - bb('Upper mattress').y - 152 >= 900, `fits the client's room: ${ext('x', 'w')} long of 3550, ${ext('z', 'd')} out at the stairs, ${3000 - bb('Upper mattress').y - 152} to sit up under a 3000 ceiling`);
yes(bb('Upper mattress').d === 36 && bb('Lower mattress').d === 42, 'single on top, one and a half below');
const bx = n => bk.boxes.filter(q => q.block === n), um = bb('Upper mattress'), fg = bb('Front guard');
// every beam end rests on a post: some post part whose top is the beam's underside, under each end
for (const n of ['Front beam', 'Back beam']) {
  const bm = bx(n)[0], posts = bk.boxes.filter(q => / post, /.test(q.name));
  const rest = [bm.x, bm.x + bm.w - 36].every(x => posts.some(q => Math.abs(q.y + q.h - bm.y) < .1 && q.x === x && q.z <= bm.z && q.z + q.d >= bm.z + bm.d));
  yes(rest, n + ' sits on a post at both ends, 36 of bearing');
}
yes(bk.boxes.filter(q => / post, /.test(q.name) && q.y === 0).length === 4, 'four posts stand on the floor');
const rails = bx('Cross rail'), led = [bx('Front ledger')[0], bx('Back ledger')[0]], dk = bx('Upper deck')[0];
yes(rails.length === 7 && rails.every(q => led.every(l => Math.abs(l.y + l.h - q.y) < .1 && Math.min(q.z + q.d, l.z + l.d) - Math.max(q.z, l.z) > 35) && q.y + q.h === dk.y), 'seven cross rails lie on both ledgers, under the deck');
yes(rails.slice(1).every((q, i) => q.x - rails[i].x - 36 < 300), 'under 300 between the rails');
yes(!bk.parts.some(p => /post|beam|ledger|cross rail \(|^end rail/i.test(p.name.replace(/ \(.*/, ''))) && bk.loose.reduce((a, l) => a + l.qty, 0) === 42, 'timber and profile stay off the cut list, listed on their own');
yes(fg.y + fg.h - (um.y + um.h * 25.4) >= 130, 'guard rail ' + Math.round(fg.y + fg.h - um.y - um.h * 25.4) + ' over the mattress (130 at least)');
yes(fg.openH <= 75 && bb('Outer lining, stairs end').openW - 18 <= 380, 'slots 70 high, way in 380 wide');
// anchors (owner 2026-12-29): a part that only met thin edges has a cleat or rail flat against it AND against something solid
const flat = (n, m) => { let best = 0; for (const a of bx(n)) for (const b of bk.boxes.filter(q => q.block === m)) { const o = [['x', 'w'], ['y', 'h'], ['z', 'd']].map(([k, s]) => Math.min(a[k] + a[s], b[k] + b[s]) - Math.max(a[k], b[k])), i = o.findIndex(v => Math.abs(v) < .1); if (i >= 0 && o.every((v, j) => j === i || v >= 30)) best = Math.max(best, o.filter((v, j) => j !== i).reduce((p, v) => p * v, 1)); } return best; };
const anchors = [['End cap cleat, stairs end', 'End cap, stairs end', 'Front platform'], ['End cap cleat, shelf end', 'End cap, shelf end', 'Front platform'], ['Bookshelf base cleat, left', 'Bookshelf base front', 'Bookshelf base'], ['Bookshelf base cleat, right', 'Bookshelf base front', 'Bookshelf base'], ['Way in, cleat', 'Way in, closing strip', 'Outer lining, stairs end'], ['Bookshelf fixing rail, front', 'Outer lining, shelf end'], ['Bookshelf fixing rail, back', 'Outer lining, shelf end']];
for (let i = 1; i < 5; i++) anchors.push([`Shelf cleat ${i}, front side`, 'Bookshelf'], [`Shelf cleat ${i}, divider`, 'Bookshelf']);
for (const n of ['Tread cleat, step 4', 'Tread cleat, step 5', 'Tread cleat, step 6', 'Tread cleat, step 7', 'Tread cleat, step 8', 'Stair floor cleat', 'Front box back cleat', 'Back box back cleat', 'Tall riser cleat']) anchors.push([n, 'Stairs']);
yes(!/pocket screw/i.test(JSON.stringify(bs)), 'no pocket screws: the workshop has no jig');
const on = (a, b) => Math.abs(a.y + a.h - b.y) < 1 && Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 15 && Math.min(a.z + a.d, b.z + b.d) - Math.max(a.z, b.z) > 15;
yes([1, 2, 3, 4].every(i => ['front side', 'divider'].every(e => bx('Bookshelf').some(q => /^Shelf/.test(q.name) && on(bx(`Shelf cleat ${i}, ${e}`)[0], q)))) && [4, 5, 6, 7, 8].every(i => bx('Tread cleat, step ' + i).length === 2 && bx('Tread cleat, step ' + i).every(c => bk.boxes.some(q => /^Tread \(/.test(q.name) && on(c, q)))), 'every shelf and tread cleat sits right under its shelf or tread');
const loosePart = anchors.filter(([c, ...to]) => !to.every(m => flat(c, m) >= 3000));
yes(!loosePart.length, 'every cleat and fixing rail lies flat on what it holds ' + loosePart.map(a => a[0]));
yes(['front', 'back'].every((e, i) => { const q = bx('Bookshelf fixing rail, ' + e)[0], p = bx((i ? 'Back' : 'Front') + ' post, shelf end').filter(v => v.y + v.h > 1950)[0]; return Math.min(q.z + q.d, p.z + p.d) - Math.max(q.z, p.z) > 80 && q.y + 30 < p.y + p.h; }), 'both bookshelf fixing rails cross a post, so the screws reach hardwood');
const inWay = bk.boxes.filter(q => q.kind !== 'contents' && q.x < 681 && q.x + q.w > 600 && q.y + q.h > 1690 && q.y < 2000 && q.z + q.d > 1410 && q.z < 1775);
yes(!inWay.length, 'nothing stands in the way in from the stairs ' + inWay.map(q => q.name));
const tr = bk.boxes.filter(q => /^Tread \(/.test(q.name)), sd = bk.boxes.filter(q => /^Stair Side/.test(q.name));
yes(tr.length === 8 && tr.every(q => sd.filter(s => s.z === q.z && Math.abs(s.y + s.h - q.y) < .01).length === 2), 'every tread sits on both sides, ' + (1686 / 9).toFixed(1) + ' a step');
yes(Math.abs(tr.at(-1).z + tr.at(-1).d - 1800) < 1, 'the last tread ends at the wall, beside the way in');
// drawers under the first three steps (owner 2026-12-23)
const sb = bk.boxes.filter(q => q.block === 'Stairs'), dbase = sb.filter(q => /^Drawer Base/.test(q.name)), dfr = sb.filter(q => /^Drawer Front/.test(q.name));
yes(dbase.map(q => q.d).join() === '550,550,400' && dbase.every(q => q.w === 537) && dfr.length === 3, 'three stair drawers on 550, 550 and 400 side-mount runners, boxes 537 (564 - 27)');
yes(dfr.every((q, i) => q.z === i * 225 && q.w === 560), 'each front stands where the riser was, 2 clear all round');
yes(tr.slice(0, 3).every(q => sb.some(l => /^Tread Lower/.test(l.name) && l.z === q.z && Math.abs(l.y + l.h - q.y) < .01)), 'the three treads over drawers are doubled');
// pulled out in turn, no drawer meets another part
const pulled = [0, 1, 2].every(i => { const mv = sb.filter(q => q.tag === 'drawer' && q.y > 187.3 * i - 1 && q.y < 187.3 * (i + 1) - 1); return mv.length === 6 && mv.every(m => sb.every(o => mv.includes(o) || !(Math.min(m.x + m.w, o.x + o.w) - Math.max(m.x, o.x) > .5 && Math.min(m.y + m.h, o.y + o.h) - Math.max(m.y, o.y) > .5 && Math.min(m.z + m.d, o.z + o.d) - (Math.max(m.z - 600, o.z)) > .5 && o.z < m.z + m.d))); });
yes(pulled, 'every drawer slides out clear');
const many = F.build({ shop: { runner: 'under' }, blocks: [{ ...bb('Stairs'), drawers: 6 }] });
yes(many.warnings.some(w => /only the first 3/.test(w)) && !many.clashes.length, 'six asked for: three drawn and it says so; still side mount with undermount in Settings');
const names = new Set(bs.blocks.filter(b => b.kind !== 'contents').map(b => b.step));
yes([...names].every(n => bs.steps[n]) && F.STARTERS.bed().blocks.every(b => b.kind === 'contents' || F.STARTERS.bed().steps[b.step]), 'every build step has its instructions (both beds)');

// shapes of its own (2026-12-30): sloped top, single openings, band given as [edges of length w, edges of the other length]
const shaped = F.build({ blocks: [{ kind: 'panel', name: 'Rail', facing: 'right', x: 600, y: 0, z: 0, w: 800, h: 1500, layers: 1, dbl: 0, band: [0, 1], top: [[0, 900], [800, 1500]], cuts: [[300, 200, 100, 150]] }, { ...bb('Stairs'), cuts: [[1368, 800, 312, 395]] }] });
const railB = shaped.boxes.filter(q => /\(Rail\)/.test(q.name)), railA = railB.reduce((a, q) => a + q.h * q.d, 0), railP = shaped.parts.filter(q => /\(Rail\)/.test(q.name));
yes(railP.length === 1 && railP[0].qty === 1 && Math.max(railP[0].a, railP[0].b) === 1500 && Math.abs(railA - (800 * 1200 - 15000)) < 500, 'a sloped, cut-out panel is drawn to its shape and cut as one rectangle');
yes(railP[0].band.r === 1 && !railP[0].band.l && !railP[0].band.t && !railP[0].band.b, 'its banding is the one edge asked for');
const plainS = F.build({ blocks: [bb('Stairs')] }), stairPcs = q => q.parts.filter(p => /Stairs/.test(p.name)).reduce((a, p) => a + p.qty, 0);
yes(stairPcs(shaped) === stairPcs(plainS) && !shaped.boxes.some(q => /^Stair Side/.test(q.name) && q.x > 500 && q.z < 1600 && q.z + q.d > 1400 && q.y < 1100 && q.y + q.h > 900), 'an opening in the right stair side adds no part');

console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASS');
process.exit(failed ? 1 : 0);
