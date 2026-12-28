// Stone worktops: area sums, and the kitchen's stone lines arriving in Job Pricing. Run: node scripts/test-stone.mjs
// Needs Playwright. The Concierge API is faked in the browser; nothing leaves this computer.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), { chromium } = require('playwright');
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const g = {}; g.window = g; vm.runInNewContext(await readFile(new URL('../js/smart/price.js', import.meta.url), 'utf8'), g);
const WP = g.WardrobePrice, base = (o) => ({ kind: 'base', wall: 'back', at: 0, depth: 579, ...o });   // 579 + 3 back + 18 door = 600
const area = (runs, w = 4000) => WP.worktopArea({ type: 'kitchen', worktop: 900, room: { w }, runs });
const near = (a, b, m) => ok(Math.abs(a - b) < 0.011, `${m}: ${a} m² (want ${b})`);
near(area([base({ units: [{ type: 'base', w: 2000 }] })]), 1.2, 'straight 2 m');
near(area([base({ units: [{ type: 'base', w: 2000 }] }), base({ wall: 'left', at: 600, units: [{ type: 'base', w: 1000 }] })]), 1.8, 'L, second run after the corner');
near(area([base({ units: [{ type: 'cornerL', w: 1000, r: 1000, returnDepth: 579, side: 'left' }] })]), 0.84, 'L corner, square counted once');
near(area([base({ units: [{ type: 'cornerL', w: 1000, r: 1000, returnDepth: 579, side: 'right' }] })]), 0.84, 'L corner on the right');
near(area([base({ units: [{ type: 'base', w: 1000 }, { type: 'gap', name: 'dishwasher', w: 600 }, { type: 'gap', name: 'Fridge', w: 800 }, { type: 'tall', w: 600 }] })]), 0.96, 'dishwasher in, fridge and tall unit out');
near(area([{ kind: 'wall', wall: 'back', depth: 300, units: [{ type: 'wall', w: 1000 }] }]), 0, 'wall cabinets only');
near(area([{ kind: 'island', depth: 800, topW: 1200, ohEnd: 300, units: [{ type: 'base', w: 1700 }] }]), 2.4, 'island with overhang');
ok(WP.stoneLines({ runs: [base({ units: [{ type: 'base', w: 1000 }] })] }, 'none').length === 0, 'No stone gives no lines');

const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2' };
const srv = createServer((q, a) => { const f = decodeURIComponent(q.url.split('?')[0]); readFile(new URL('..' + f, import.meta.url)).then(d => { a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); a.end(d); }, () => { a.writeHead(404); a.end(); }); });
await new Promise(r => srv.listen(8772, r));
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), errors = [];
{ // the choice is kept with an ordinary kitchen (the #prampram links are never saved over it)
  const c = await b.newContext(), p = await c.newPage(); await p.route(/googletagmanager/, r => r.abort());
  await p.goto('http://localhost:8772/smart-generator.html#kitchen'); await p.click('[data-tab=setup]');
  ok(await p.inputValue('#k-stone') === 'standard', 'a new kitchen starts on standard stone');
  await p.selectOption('#k-stone', 'premium'); await p.waitForTimeout(400); await p.reload(); await p.waitForTimeout(400);
  ok(await p.inputValue('#k-stone') === 'premium', 'the choice is still there after a reload'); await c.close();
}
for (const [role, grade, slab, fab] of [['admin', 'standard', 900, 350], ['admin', 'premium', 1600, 500], ['member', 'standard', 0, 0]]) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await c.addInitScript(() => { if (location.protocol !== 'about:') localStorage.setItem('nwd-concierge-token', btoa('233200000000.' + (Date.now() + 9e8)) + '.x'); });
  await c.route(/googletagmanager|ahrefs/, r => r.abort());
  await c.route(/neewoodygh\.workers\.dev/, r => { const u = r.request().url(), m = { phone: '233200000000', name: 'Test', role, status: 'approved' };
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(/\/me$/.test(u) ? { ok: true, member: m, ...m } : { ok: true, config: null, quotes: [], clients: [], files: [] }) }); });
  const p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
  await p.goto('http://localhost:8772/smart-generator.html#prampram'); await p.waitForTimeout(1200);
  await p.click('[data-tab=setup]'); await p.selectOption('#k-stone', grade);
  await p.check('#ack'); let h = null;
  await p.exposeFunction('tookHandoff', x => { h = JSON.parse(x); });
  await p.evaluate(() => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'nwd-pricing-handoff') window.tookHandoff(v); return s.call(this, k, v); }; });
  await p.click('#toPrice'); await p.waitForURL(/carpenter-pricing/); await p.getByText('Stone material').first().waitFor();
  await p.waitForTimeout(500);
  const got = h.lines.filter(l => /^Stone/.test(l.group));
  const vals = await p.locator('input').evaluateAll(els => els.map(e => e.value));
  ok(got.length === 2 && got[0].qty === got[1].qty && got[0].qty > 3, `${role} ${grade}: sent ${got[0]?.qty} m²`);
  for (const l of got) { const i = vals.indexOf(l.name); ok(i >= 0, `${role} ${grade}: "${l.name}" is in the quote`); const near = vals.slice(i + 1, i + 3).map(Number); ok(near[0] === l.qty && near[1] === (/fabrication/.test(l.name) ? fab : slab), `${role} ${grade}: qty and price ${near.join(' × ')}`); }
  await c.close();
}
await b.close(); srv.close();
ok(!errors.length, 'no page errors ' + [...new Set(errors)].join(' | '));
console.log(bad ? bad + ' failed' : 'All passed'); process.exit(bad ? 1 : 0);
