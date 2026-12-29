// Wardrobes and walk-ins on the page (smart-generator.html), in a real browser. Run: node scripts/test-walkin-page.mjs [picture folder]
// Needs Playwright (see test-smart-engine.mjs). Checks: every layout from a blank start, the Cut Sheet handoff counts,
// the assembly packs, old saved designs, old cutlists (parts and hand-set edge banding), the planner handoff, the print lock.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const PORT = 8767, out = process.argv[2], U = `http://localhost:${PORT}/smart-generator.html`;
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const server = createServer((q, a) => { const f = decodeURIComponent(q.url.split('?')[0]); readFile(new URL('..' + f, import.meta.url)).then(d => { a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); a.end(d); }, () => { a.writeHead(404); a.end(); }); }).listen(PORT);
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });   // the PC's graphics card: far quicker 3D pictures; falls back to software without one
const errors = [];
process.on('uncaughtException', e => { console.log('STOPPED', e.message.slice(0, 300), [...new Set(errors)].join(' | ')); process.exit(1); });
async function page(opt = {}) {
  const c = await b.newContext({ viewport: { width: opt.w || 1440, height: 900 } }), p = await c.newPage(); p.setDefaultTimeout(20000);
  p.on('pageerror', e => errors.push((e.stack || e.message).slice(0, 300))); p.on('dialog', d => d.accept());
  await p.route(/googletagmanager/, r => r.abort()); if (opt.init) await p.addInitScript(opt.init);
  await p.goto(U + (opt.q || '')); await p.waitForTimeout(500); return p;
}
const pieces = p => p.locator('#sum b').first().textContent().then(Number);
const shot = (p, n) => out ? p.screenshot({ path: `${out}/${n}.png`, fullPage: true }) : null;

const layouts = async list => {
const p = await page();
ok(await p.locator('#p-wsetup').isVisible() && (await p.locator('#ws-back').inputValue()) === '', 'a new user starts on a blank Setup');
await p.evaluate(() => { window.__packNoPrint = 1; localStorage.setItem('nwd-cutlist-print', '1'); });
await p.check('#ack', { force: true });
for (const [lay, name] of list) {
  await p.click('[data-tab=wsetup]'); await p.click(`[data-wlay=${lay}]`);
  await p.fill('#ws-back', '4300'); for (const w of ['left', 'right']) if (await p.locator('#ws-' + w).isVisible()) await p.fill('#ws-' + w, '3600');
  await p.fill('#ws-h', '2400');
  if (await p.locator('#ws-dr').isChecked() !== (lay !== 'alone')) await p.click('#ws-dr');
  await p.waitForTimeout(500);
  const n = await pieces(p), warn = await p.locator('#p-list .warns').first().textContent();
  ok(n > 30 && !/run into each other|Check these|Fix these/.test(warn), `${name}: ${n} pieces, ${warn.slice(0, 60)}`);
  await p.evaluate(() => document.getElementById('doPack').click()); await p.waitForFunction(() => document.body.classList.contains('pk'), null, { timeout: 60000 });
  const k = await p.evaluate(() => { document.body.classList.remove('pk'); return window.__pack; });
  ok(k.total === n && k.sorted === n && (k.sortedToUnits ?? k.sortedToSteps) === n && (k.inSteps ?? k.units + k.rest) === n, `${name}: pack adds up ${JSON.stringify(k)}`);
  await p.waitForTimeout(400); await shot(p, 'setup-' + lay);
  await p.click('[data-tab=design]'); await p.waitForTimeout(900); await shot(p, 'design-' + lay);
}
};
const edits = async () => { const p = await page(); await p.check('#ack', { force: true });
// edit by hand, reload, still there
await p.click('[data-tab=wsetup]'); await p.click('[data-wlay=U]'); await p.fill('#ws-back', '4300'); await p.fill('#ws-left', '3600'); await p.fill('#ws-right', '3600'); await p.waitForTimeout(400); await p.click('[data-tab=design]');
await p.click('#wRuns [data-bi="1"] .ku-open'); const wbox = p.locator('#wRuns [data-bi="1"] [data-k=w]'); await wbox.fill('700'); await p.waitForTimeout(400);
ok(/left over/.test(await p.locator('#wFit').textContent()), 'narrowing a unit shows what is left of the wall');
await p.click('[data-act=fit]'); await p.waitForTimeout(400); ok(/exactly/.test(await p.locator('#wFit').textContent()), 'Fit to the wall fills it');
const before = await pieces(p); await p.reload(); await p.waitForTimeout(700); ok(await pieces(p) === before, 'the design is still there after a reload');
await p.click('[data-tab=list]'); await p.waitForTimeout(300); ok(/GH₵/.test(await p.locator('#wPrice').textContent()), 'materials price shows'); await shot(p, 'list');
// two board names split the Cut Sheet
await p.click('[data-tab=settings]'); await p.fill('#c-cboard', 'White'); await p.fill('#c-fboard', 'Walnut'); await p.waitForTimeout(300); await shot(p, 'settings');
const n1 = await pieces(p); await Promise.all([p.waitForURL(/cut-sheet/), p.click('#toSheet')]); await p.waitForTimeout(800);
const cs = await p.evaluate(() => ({ q: parts.reduce((a, x) => a + (x.qty || 0), 0), codes: [...new Set(parts.map(x => x.code))] }));
ok(cs.q === n1 && cs.codes.length === 3, `Cut Sheet gets ${cs.q} of ${n1} pieces on boards ${cs.codes.join(', ')}`);

};
// drawers behind the door, showing in line, showing inside the opening
const drawers = async () => {
const p = await page(); await p.evaluate(() => { window.__packNoPrint = 1; localStorage.setItem('nwd-cutlist-print', '1'); }); await p.check('#ack', { force: true });
await p.click('[data-wlay=alone]'); await p.fill('#ws-back', '1272'); await p.fill('#ws-h', '2400'); await p.waitForTimeout(400); await p.click('[data-tab=design]');
const sec = p.locator('#wRuns [data-si="0"]'); if (!await sec.count()) await p.click('#wRuns .ku-open');
await sec.locator('[data-k=door]').selectOption('h1'); await sec.locator('[data-k=preset]').selectOption('hangdraw'); await p.waitForTimeout(400);
const fr = sec.locator('[data-k=front]'), names = () => p.locator('#cl').textContent(), n0 = await pieces(p);
ok(await fr.inputValue() === 'behind' && /Drawer Chest/.test(await names()), 'drawers under a door start behind it, in their own box');
for (const [v, d] of [['over', 'line'], ['in', 'inside']]) {
  await fr.selectOption(v); await p.waitForTimeout(700); const n = await pieces(p), t = await names(), w = await p.locator('#p-list .warns').first().textContent();
  ok(n === n0 - 7 && /Shelf, fixed/.test(t) && !/Drawer Chest \(Sec 1/.test(t) && !/run into each other|Check these/.test(w), `${v}: ${n0} -> ${n} pieces, no box, a fixed shelf`);
  await p.evaluate(() => document.getElementById('doPack').click()); await p.waitForFunction(() => document.body.classList.contains('pk'), null, { timeout: 60000 });
  const k = await p.evaluate(() => { document.body.classList.remove('pk'); return { ...window.__pack, t: document.getElementById('pack').textContent }; });
  ok(k.total === n && k.sorted === n && k.inSteps === n && /fixed shelves/.test(k.t) && /wardrobe sides/.test(k.t) && /Build the drawer chest/.test(k.t), `${v}: assembly pack adds up and says how`);
  await p.waitForTimeout(500); await shot(p, 'drawers-' + d);
}
await p.reload(); await p.waitForTimeout(700); if (!await sec.count()) { await p.click('[data-tab=design]'); await p.click('#wRuns .ku-open'); }
ok(await fr.inputValue() === 'in', 'the choice is kept after a reload');
await sec.locator('[data-k=door]').selectOption('sl'); await p.waitForTimeout(500); ok(!await fr.count() && /Drawer Chest \(Sec 1/.test(await names()), 'sliding doors: behind only');
await sec.locator('[data-k=door]').selectOption('none'); await p.waitForTimeout(500); ok(await fr.locator('option').count() === 2 && !/Drawer Chest \(Sec 1/.test(await names()), 'no door: the two showing choices');
await p.setViewportSize({ width: 375, height: 800 }); await p.waitForTimeout(300); ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'phone: no sideways scroll'); await shot(p, 'drawers-phone');
};
// print lock for visitors
const lock = async () => {
const lk = await page(); await lk.click('[data-wlay=builtin]'); await lk.fill('#ws-back', '2400'); await lk.waitForTimeout(400); await lk.check('#ack', { force: true });
await lk.evaluate(() => { window.print = () => { window.__printed = 1; }; }); await lk.click('#doPrint');
ok(await lk.locator('#follow').evaluate(d => d.open) && !(await lk.evaluate(() => window.__printed)), 'printing asks a visitor to follow first');

};
// a design saved before walk-ins existed: same parts as the plain engine
const olds = async () => {
const old = { w: 2400, h: 2100, d: 580, units: 2, secs: [{ door: 'h1', zones: [{ type: 'hanging', h: 0, n: 0 }] }, { door: 'h2', zones: [{ type: 'shelves', h: 0, n: 3 }, { type: 'drawers', h: 400, n: 3 }] }] };
const od = await page(); await od.setInputFiles('#fUpIn', { name: 'a.nwd.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'neewoody-files', v: 1, tool: 'smart', name: 'old', data: { mode: 'wardrobe', design: old } })) });
await od.waitForTimeout(700);
const engine = await od.evaluate(o => SmartEngine.build({ w: o.w, h: o.h, d: o.d, units: o.units, sections: o.secs.map(s => ({ door: { on: true, count: +s.door[1], type: 'hinged', bottom: 'full' }, zones: s.zones.map(z => ({ type: z.type, h: z.h, shelves: z.type === 'shelves' ? z.n : 0, drawers: z.type === 'drawers' ? z.n : 0 })) })) }).parts.reduce((a, q) => a + q.qty, 0), old);
ok(await pieces(od) === engine, `an old saved design opens with its ${engine} pieces`);

};
const cutlists = async () => {
// an old cutlist: parts and edge marks as saved
const cl = await b.newPage(); cl.on('dialog', d => d.accept()); await cl.goto(`http://localhost:${PORT}/${process.env.CUTLIST || 'docs/legacy/cutlist.html'}`); await cl.waitForTimeout(500);
const cfg = await cl.evaluate(() => { generate(); const k = Object.keys(ebState).find(k => /^carcass/.test(k)); ebState[k] = { t: 1, r: 2, b: 1, l: 1, gflip: true }; const r = calculate(); return { c: collectConfig(), n: r.parts.reduce((a, q) => a + q.qty, 0), rows: r.parts.map(q => [q.name, q.w, q.d, q.qty].join('|')).sort(), k, keys: Object.keys(ebState) }; });
const oc = await page(); await oc.setInputFiles('#fUpIn', { name: 'b.nwd.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'neewoody-files', v: 1, tool: 'cutlist', name: 'old', data: cfg.c })) });
await oc.waitForTimeout(700); ok(await pieces(oc) === cfg.n, `an old cutlist opens with its ${cfg.n} pieces`);
ok(/doubled, grain across/.test(await oc.locator('#cl').textContent()), 'its hand-set edge banding and grain come along');

};
const rest = async () => {
// the planner's handoff
const h = { at: Date.now(), design: { w: 1800, h: 2300, d: 600, units: 1, doorHandle: 100, secs: [{ zones: [{ type: 'hanging', h: 0 }], door: { on: true, count: 1, type: 'hinged', bottom: 'full' } }, { zones: [{ type: 'shelves', h: 0, shelves: 4 }], door: { on: true, count: 2, type: 'hinged', bottom: 'full' } }] } };
const pl = await page({ q: '?m=wardrobe', init: `if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem('nwd-planner-handoff',${JSON.stringify(JSON.stringify(h))})}` });
ok(await pl.locator('#p-list').isVisible() && /1800 × 2300 × 600/.test(await pl.locator('#pSpec').textContent()), 'a planner design opens on its cut list');

// phone
const ph = await page({ w: 375 }); await ph.click('[data-wlay=Lisl]'); await ph.fill('#ws-back', '4300'); await ph.fill('#ws-left', '3600'); await ph.waitForTimeout(600);
for (const t of ['wsetup', 'design', '3d', 'list', 'settings']) { await ph.click(`[data-tab="${t}"]`); await ph.waitForTimeout(500); const o = await ph.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(o <= 0, `phone ${t}: no sideways scroll (${o})`); await shot(ph, 'phone-' + t); }
// other modes still work
for (const [m, w] of [['#prampram', 479], ['#prampram-laundry', 38], ['#furniture', 0]]) { const q = await page({ q: m }); await q.waitForTimeout(600); const n = await pieces(q); ok(w ? n === w : n > 0, `${m}: ${n} pieces`); }
};
if (process.env.ONLY === 'drawers') await drawers(); else await Promise.all([layouts([['builtin', 'built-in'], ['alone', 'standalone'], ['U', 'U']]), layouts([['Lleft', 'L left'], ['Lright', 'L right'], ['Lisl', 'L with island'], ['sides', 'two sides']]), edits(), (async () => { await lock(); await olds(); await cutlists(); })(), rest(), drawers()]);
ok(!errors.length, 'no script errors ' + [...new Set(errors)].join(' | '));
await b.close(); server.close();
console.log(bad ? `\n${bad} failed` : '\nAll page checks passed'); process.exit(bad ? 1 : 0);
