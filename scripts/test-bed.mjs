// Cabinets and Furniture, steps 1 to 3 (plan section 9c): the owner's laminate bed with drawers (2026-12-21) built from
// blocks by js/smart/furniture.js must give HIS cut list part for part (his green sheet, cm turned into mm) plus the
// middle he described (backers, supports, grid, top), with no parts running into each other.
// The curved footboard is a workshop job and is not in the generator.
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
  ['Divider', 214, 600, 2],
  ['Side', 332, 600, 4],
  ['Base Long Rail', 100, 1834, 4],
  ['Base Cross Rail', 100, 564, 10],
  ['Panel', 450, 1870, 2],            // bed sides
  ['Doubling Strip', 100, 1870, 2],   // their top 10 cm doubled
  ['Panel', 1200, 1927, 2],           // headboard, two layers
  // the middle (owner's method)
  ['Panel', 350, 1870, 2],            // backers
  ['Panel', 232, 1870, 2],            // supports
  ['Grid Long Rail', 100, 1870, 2],
  ['Grid Cross Rail', 100, 619, 7],
  ['Deck', 655, 1870, 1],
  // step 2: one drawer in each of the 4 bays, inset 18 mm fronts in the bed sides' openings (2 mm clear all round),
  // side-mount boxes (the standard, owner 2026-12-21) = opening 908 - 27, sides 214 - 24 high, on 550 (22") runners
  ['Drawer Front', 210, 904, 4],
  ['Drawer Base', 550, 881, 4],
  ['Drawer Box Front/Back', 190, 881, 8],
  ['Drawer Box Side', 190, 514, 8],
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

// step 2: the openings routed in each bed side are the platform's bays, 214 x 908, and the fronts sit flush in them
for (const side of ['Left', 'Right']) {
  const row = r.parts.find(p => p.name === 'Panel (' + side + ' bed side)');
  if (!row || !/2 openings 908 × 214 routed/.test(row.note)) { failed++; console.log('FAIL ' + side + ' bed side openings: ' + (row && row.note)); }
  else console.log(side + ' bed side: 2 openings 908 x 214 routed after fixing');
  const panel = r.boxes.filter(b => b.name === 'Panel (' + side + ' bed side)');
  const fronts = r.boxes.filter(b => b.name === 'Drawer Front (' + side + ' platform)');
  const flush = fronts.every(f => f.w === 18 && f.x === panel[0].x);
  if (!flush || fronts.length !== 2) { failed++; console.log('FAIL ' + side + ' fronts not flush with the bed side'); } else console.log(side + ' fronts: 18 mm, flush with the bed side face');
}
const runners = new Set(r.parts.filter(p => p.name.startsWith('Drawer Base')).map(p => (p.note.match(/(\d+) mm runners/) || [])[1]));
if (runners.size !== 1 || !runners.has('550')) { failed++; console.log('FAIL runners ' + [...runners]); } else console.log('runners 550 (22") side mount in the 600 deep platforms');
// the premium option: ADD concealed undermount, 18 mm side version: inside = 908 - 49 = 859, outside 895, 550 runners,
// inside length 540, sides 214 - 17 - 7 = 190, bottom and back raised 11, at least 27.5 floor to drawer bottom
const ru = F.build({ type: 'furniture', shop: { thick: 18, runner: 'under' }, blocks: st.blocks });
const has = (n, a, b, q) => ru.parts.filter(p => p.name.startsWith(n) && Math.min(p.a, p.b) === a && Math.max(p.a, p.b) === b).reduce((t, p) => t + p.qty, 0) === q;
const umOk = has('Drawer Box Front', 190, 895, 4) && has('Drawer Box Back', 179, 895, 4) && has('Drawer Box Side', 190, 540, 8) && has('Drawer Bottom, raised', 540, 859, 4) && !ru.clashes.length;
const plat = ru.boxes.find(b => b.name === 'Bottom (Left platform)'), dbot = ru.boxes.filter(b => b.name === 'Drawer Bottom, raised (Left platform)');
const clear = Math.min(...dbot.map(b => b.y)) - (plat.y + plat.h);
if (!umOk || clear < 27.5) { failed++; console.log('FAIL undermount option (floor clearance ' + clear + ')'); } else console.log('undermount option: boxes 895 / 859 inside, 550 runners, ' + clear + ' floor to drawer bottom, no clashes');

// step 3, the contents rule: the Ghana queen mattress (72 x 75 in = 1829 x 1905, R30 corners) inside the rims and
// between the footboard's skins (made in the workshop, left out of the cut list) and the headboard: 1855 x 1930,
// play 26 across and 25 along; the footboard's R60 inside corners clear (R72 is the most that would)
const m = r.contents.find(c => c.name === 'Mattress');
const mOk = m && m.inside[0] === 1855 && m.inside[1] === 1930 && m.play[0] === 26 && m.play[1] === 25 && m.rmax === 72 && m.fits;
if (!mOk) { failed++; console.log('FAIL mattress ' + JSON.stringify(m)); } else console.log('mattress 1829 x 1905: inside 1855 x 1930, play 26 / 25, R60 corners clear (max R72)');
if (r.parts.some(p => /Footboard/.test(p.name))) { failed++; console.log('FAIL the workshop footboard is in the cut list'); } else console.log('workshop footboard drawn and checked, not in the cut list');
const thick = F.STARTERS.bed(); thick.blocks.find(b => b.kind === 'contents').h = 10;
const rt = F.build({ type: 'furniture', shop: { thick: 18 }, blocks: thick.blocks }), mt = rt.contents[0];
if (!mt.fits || mt.play[0] !== 26 || mt.play[1] !== 25 || rt.warnings.length !== r.warnings.length) { failed++; console.log('FAIL 10 in mattress ' + JSON.stringify(mt)); } else console.log('10 in thick mattress fits the same (play 26 / 25)');
const tooLong = F.STARTERS.bed(); tooLong.blocks.find(b => b.kind === 'contents').d = 78;
const rl = F.build({ type: 'furniture', shop: { thick: 18 }, blocks: tooLong.blocks });
if (!rl.warnings.some(w => /runs into Headboard/.test(w)) || !rl.warnings.some(w => /-51 mm of play front to back/.test(w))) { failed++; console.log('FAIL a 78 in mattress is not flagged'); } else console.log('a 72 x 78 mattress is flagged: runs into the headboard, -51 mm play');

console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASS');
process.exit(failed ? 1 : 0);
