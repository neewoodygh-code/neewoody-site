// Wardrobes and walk-ins (js/smart/walkin.js). Run: node scripts/test-walkin.mjs (needs nothing installed)
// 1. a design with one wardrobe gives exactly the wardrobe engine's parts and banding
// 2. every layout, front type, corner choice, dresser and island builds with no parts running into each other,
//    stays inside its walls, and the cut list counts every placed part
import { readFileSync } from 'node:fs';
const root = {};
for (const f of ['engine', 'walkin']) new Function('window', readFileSync(new URL('../js/smart/' + f + '.js', import.meta.url), 'utf8'))(root);
const E = root.SmartEngine, W = root.SmartWalkin;
let bad = 0, n = 0;
const fail = (l, m) => { bad++; console.log('FAIL ' + l + ': ' + m); };
const count = ps => ps.reduce((a, p) => a + p.qty, 0);

// 1. parity with the plain engine
const secs = [{ door: 'h1', zones: [{ type: 'hanging', h: 1200, n: 0 }] }, { door: 'h1', zones: [{ type: 'shelves', h: 900, n: 4 }] },
  { door: 'h2', zones: [{ type: 'shelves', h: 500, n: 2 }, { type: 'drawers', h: 400, n: 4 }] }, { door: 'sl', low: true, zones: [{ type: 'hanging', h: 0, n: 0 }] }];
for (const [units, k, shop] of [[1, 3, {}], [2, 4, {}], [2, 4, { sub: { mode: 'separate' } }], [1, 4, { backType: 'nailon', end: { type: 'extended' }, pelmet: { on: true, h: 80 } }]]) {
  const ss = secs.slice(0, k), sec = ss.map(q => ({ door: W.doorOf(q), zones: q.zones.map(z => ({ type: z.type, h: z.h, shelves: z.type === 'shelves' ? z.n : 0, drawers: z.type === 'drawers' ? z.n : 0 })) }));
  const a = E.build({ w: 2400, h: 2100, d: 580, units, sections: sec, shop });
  const b = W.build({ layout: 'alone', h: 2100, d: 580, room: { w: 2436 }, runs: [{ wall: 'back', at: 18, d: 580, endL: true, endR: true, blocks: [{ kind: 'ward', w: 2400, units, secs: ss }] }], shop });
  const key = (p, e) => [p.name, p.a, p.b, p.qty, [e.t, e.r, e.b, e.l].map(x => x ? 1 : 0).join('')].join('|');
  const A = a.parts.map(p => key(p, E.edges(p, shop))).sort(), B = b.parts.map(p => key(p, p.band)).sort();
  n++; if (A.join('\n') !== B.join('\n')) fail('parity ' + units + '/' + k, A.filter(x => !B.includes(x)).concat(['--']).concat(B.filter(x => !A.includes(x))).slice(0, 8).join('\n   '));
}

// 2. every combination
const show = process.argv.includes('--show');
for (const layout of Object.keys(W.LAYOUTS)) for (const fronts of ['hinged', 'sliding', 'open']) for (const corner of ['use', 'close']) for (const dresser of [null, 'drawers', 'vanity']) for (const island of ['', 'glass', 'board']) for (const nail of [0, 1]) {
  const room = !!W.LAYOUTS[layout].room; if ((!room && (corner === 'close' || island))) continue;
  const label = [layout, fronts, corner, dresser || '-', island || '-', nail ? 'nail-on' : 'inset'].join(' ');
  for (const [bw, sw, h, ceil] of [[4300, 3600, 2400, false], [4600, 4300, 2600, true]]) {
    const shop = nail ? { backType: 'nailon' } : {};
    const su = { layout, walls: { back: bw, left: sw, right: sw }, h, d: 580, ceil, fronts, corner, dresser: { on: !!dresser, w: dresser === 'vanity' ? 1400 : 1000, style: dresser }, island: {} };
    if (W.setupErrors(su).length) { fail(label, W.setupErrors(su).join(' ')); continue; }
    const runs = W.plan(su, shop);
    const D = { layout, h: W.heightOf(su), d: 580, ceil: ceil ? W.STD.ceilGap : 0, room: { w: bw, left: sw, right: sw }, runs, shop,
      island: island ? { on: true, w: 1200, d: 760, h: 900, top: island, back: dresser === 'vanity' ? 'none' : nail ? 'drawers' : 'shelves', turn: !!nail } : null };
    const r = W.build(D); n++;
    if (r.clashes.length) fail(label, r.clashes.slice(0, 4).join('; '));
    if (r.fix.length) fail(label, r.fix.join(' '));
    if (count(r.parts) !== r.boxes.filter(b => b.cut).length) fail(label, 'cut list and model disagree');
    for (const p of r.parts) if (!(p.a > 0 && p.b > 0) || !p.band) fail(label, 'bad part ' + JSON.stringify(p));
    const x0 = Math.min(...r.boxes.map(b => b.x)), x1 = Math.max(...r.boxes.map(b => b.x + b.w)), z0 = Math.min(...r.boxes.map(b => b.z)), z1 = Math.max(...r.boxes.map(b => b.z + b.d));
    if (x0 < -.5 || x1 > bw + .5) fail(label, `sticks out of the room across: ${x0}..${x1}`);
    if (room && (r.backZ - z0 > sw + .5)) fail(label, `sticks out past the side wall: ${r.backZ - z0}`);
    if (z1 > r.backZ + .5) fail(label, `goes into the back wall: ${z1} > ${r.backZ}`);
    if (show && bw === 4300 && !nail) console.log(label, count(r.parts), 'pcs', runs.map(q => q.wall + ':' + q.blocks.map(b => b.kind[0] + Math.round(b.w)).join('+')).join('  '), r.warnings.join(' / '));
  }
}
// 3. problems are caught
const small = W.build({ layout: 'U', h: 2300, d: 580, room: { w: 1900, left: 2500, right: 2500 }, runs: W.plan({ layout: 'U', walls: { back: 1900, left: 2500, right: 2500 }, h: 2300, d: 580, fronts: 'open', corner: 'close', dresser: {} }), shop: {} });
n++; if (!small.fix.some(f => /to walk/.test(f))) fail('narrow U', 'no walkway warning');
console.log(bad ? `\n${bad} problems in ${n} checks` : `All ${n} wardrobe and walk-in checks passed`);
process.exit(bad ? 1 : 0);
