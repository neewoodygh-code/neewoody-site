// Cabinets and Furniture, step 1 (plan section 9c): the owner's laminate bed with drawers (2026-12-21) built from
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

console.log(failed ? '\n' + failed + ' FAILED' : '\nALL PASS');
process.exit(failed ? 1 : 0);
