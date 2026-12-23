// The mm / cm switch (js/smart/size-units.js) in every tool. Run: npm run build && node scripts/test-units-page.mjs [picture folder]
// Needs Playwright and dist/ (the planner and estimator are Astro pages). Types the same design in mm and in cm and checks
// that the tools hold the same millimetres, that switching back and forth changes nothing, and that every size box follows.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const PORT = 8770, out = process.argv[2], U = `http://localhost:${PORT}/`;
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const root = new URL('../dist/', import.meta.url);
const server = createServer((q, a) => { let f = decodeURIComponent(q.url.split('?')[0]).slice(1); if (!/\.\w+$/.test(f)) f += '.html'; readFile(new URL(f, root)).then(d => { a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); a.end(d); }, () => { a.writeHead(404); a.end(); }); }).listen(PORT);
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), errors = [];
process.on('uncaughtException', e => { console.log('STOPPED', e.message.slice(0, 500), [...new Set(errors)].join(' | ')); process.exit(1); });
async function page(q, w = 1440) {
  const c = await b.newContext({ viewport: { width: w, height: 900 } }), p = await c.newPage(); p.setDefaultTimeout(15000);
  p.on('pageerror', e => errors.push((e.stack || e.message).slice(0, 300))); p.on('dialog', d => d.accept());
  await p.route(/googletagmanager|unpkg|ahrefs/, r => r.abort()); await p.goto(U + q); await p.waitForTimeout(600); return p;
}
const shot = (p, n) => out ? p.screenshot({ path: `${out}/${n}.png`, fullPage: true }) : null;
const unit = async (p, u) => { await p.click(`.su-u [data-u=${u}]`); await p.waitForTimeout(500); };
const store = (p, k) => p.evaluate(k => localStorage.getItem(k), k);
const list = p => p.evaluate(() => document.getElementById('cl').textContent);
const shown = (p, s) => p.locator(s).first().inputValue();   // read outside the page's own scripts = what is on screen
await Promise.all([
  (async () => { // wardrobe with the showcase island: the owner's report
    const go = async (u, k) => { const p = await page('smart-generator?m=wardrobe'); if (u === 'cm') await unit(p, 'cm'); await p.click('[data-tab=wsetup]'); await p.click('[data-wlay=Lisl]');
      for (const [id, v] of [['back', 5000], ['left', 4200], ['h', 2405], ['d', 600]]) await p.fill('#ws-' + id, String(v / k));
      for (const [i, v] of [['w', 1400], ['d', 750], ['h', 905]]) await p.fill('#si-' + i, String(v / k)); await p.waitForTimeout(600); return p; };
    const a = await go('mm', 1), c = await go('cm', 10);
    ok(await store(a, 'nwd-smart-wardrobe') === await store(c, 'nwd-smart-wardrobe') && await list(a) === await list(c), 'wardrobe + island: typed in cm = typed in mm'); await shot(c, 'cm-wardrobe-setup');
    ok(await shown(c, '#si-w') === '140' && /\(cm\)/.test(await c.locator('[for=ws-back]').textContent()), 'island boxes show cm');
    if (await c.locator('#ws-dr').isChecked() === false) await c.click('#ws-dr'); await c.waitForTimeout(400); ok(+(await shown(c, '#ws-drw')) <= 200, 'dresser width in cm: ' + await shown(c, '#ws-drw'));
    const before = await store(c, 'nwd-smart-wardrobe');
    await c.click('[data-tab=design]'); await c.locator('#wRuns .ku-open').nth(0).click(); await c.waitForTimeout(400); await shot(c, 'cm-wardrobe-design');
    ok(/ cm/.test(await c.locator('[data-wlab]').first().textContent()) && /\(cm\)/.test(await c.locator('.zh').first().textContent()), 'design tab in cm');
    await unit(c, 'mm'); await unit(c, 'cm'); await unit(c, 'mm'); ok(await store(c, 'nwd-smart-wardrobe') === before, 'switching back and forth changes nothing'); ok(/^\d{3,4}$/.test(await shown(c, '#wRuns [data-k=w]')), 'and mm shows again');
    await c.locator('#wPills button').last().click(); await unit(c, 'cm'); ok(await shown(c, '#di-w') === '140' && +(await shown(c, '#di-n')) < 10, 'island on the design tab: length 140 cm, drawer count untouched'); await shot(c, 'cm-island-design');
    await c.reload(); await c.waitForTimeout(600); ok(await c.evaluate(() => SizeUnits.unit()) === 'cm', 'the choice is remembered');
  })(),
  (async () => { // kitchen
    const go = async (u, k) => { const p = await page('smart-generator#kitchen'); if (u === 'cm') await unit(p, 'cm'); await p.click('[data-lay=U]');
      for (const [id, v] of [['back', 4300], ['left', 3205], ['right', 3200], ['wh', 1200]]) await p.fill('#su-' + id, String(v / k));
      await p.check('#sv-sink'); await p.fill('#sv-sink-at', String(2000 / k)); await p.click('#addWin'); await p.fill('#su-win-0-at', String(1500 / k)); await p.fill('#su-win-0-w', String(1000 / k)); await p.selectOption('#su-win-0-over', '1'); await p.waitForTimeout(700); return p; };
    const a = await go('mm', 1), c = await go('cm', 10); await shot(c, 'cm-kitchen-setup');
    ok(await store(a, 'nwd-smart-kitchen') === await store(c, 'nwd-smart-kitchen') && await list(a) === await list(c), 'kitchen: typed in cm = typed in mm');
    ok(/55 cm high, from 215 to 270 cm/.test(await c.locator('#su-win-0-hint').textContent()), 'window line in cm'); ok(await shown(c, '#k-wt') === '90', 'worktop 90');
    ok(/Back wall 430</.test(await c.locator('#planBig').innerHTML()), 'plan in cm');
    await c.fill('#su-left', '32'); await c.click('#su-right'); await c.waitForTimeout(200); await c.fill('#sv-sink-at', '900'); await c.click('#su-right'); await c.waitForTimeout(300); ok(/10 to 420 cm/.test(await c.locator('#sv-sink-err').textContent()), 'errors in cm: ' + await c.locator('#sv-sink-err').textContent());
    await c.fill('#su-left', '320.5'); await c.fill('#sv-sink-at', '200'); await c.waitForTimeout(400); await c.click('[data-tab=runs]'); await c.waitForTimeout(400); await shot(c, 'cm-kitchen-runs');
    ok(await shown(c, '#k0-r-depth') === '56' && +(await shown(c, '#kRuns [data-k=shelves]')) < 6, 'runs: depth 56, shelf counts untouched');
    const s0 = await store(c, 'nwd-smart-kitchen'); for (const i of await c.locator('#runPills button').all()) { await i.click(); await unit(c, 'mm'); await unit(c, 'cm'); } ok(await store(c, 'nwd-smart-kitchen') === s0, 'every run: switching changes nothing');
    await c.locator('#runPills button').first().click(); const wi = c.locator('#kRuns [data-k=w][type=number]').first(); await wi.fill('55.5'); await c.waitForTimeout(500); ok(/"w":555[,}]/.test(await store(c, 'nwd-smart-kitchen')), '55.5 cm is held as 555 mm');
    const g = c.locator('#kRuns [data-k=dMode]').first(); if (await g.count()) { await g.selectOption('custom'); await c.waitForTimeout(500); ok(+(await shown(c, '#kRuns [data-k=dh0]')) < 80 && / cm\./.test(await c.locator('.dfr').first().textContent()), 'drawer fronts in cm: ' + await c.locator('.dfr').first().textContent()); }
    ok(await shown(c, '#k-thick') === '18', 'settings stay in mm');
  })(),
  (async () => { // the owner's job: tall-unit insides, L corners, shelf lists
    const p = await page('smart-generator#prampram'), n0 = await list(p); await p.click('[data-tab=runs]'); const ins = [];
    for (let i = 0; i < await p.locator('#runPills button').count(); i++) { await p.locator('#runPills button').nth(i).click(); if (await p.locator('[data-k=zones]').count()) { const m = await shown(p, '[data-k=zones]'); await unit(p, 'cm'); const c = await shown(p, '[data-k=zones]'); ins.push([m, c]); await p.locator('[data-k=zones]').first().press('End'); await p.locator('[data-k=zones]').first().type(' '); await p.waitForTimeout(500); await shot(p, 'cm-tall'); ok(await list(p) === n0, 'tall unit re-typed in cm: same cut list (' + m + ' -> ' + c + ')'); await unit(p, 'mm'); ok((await shown(p, '[data-k=zones]')).trim() === m.trim(), 'and back the same'); } }
    ok(ins.length > 0, 'a tall unit was checked');
  })(),
  (async () => { // furniture
    const p = await page('smart-generator#furniture'); const s0 = await store(p, 'nwd-smart-furniture'), n0 = await list(p); await unit(p, 'cm'); await shot(p, 'cm-furniture');
    const r = await p.evaluate(() => [...document.querySelectorAll('#fBlocks input[type=number]')].map(e => [e.dataset.fk, e._su || false]));
    ok(r.some(x => x[1]) && r.every(x => !/^(cross|bays|shelves|drawers|layers|studs|steps|openN)$/.test(x[0]) || !x[1]), 'sizes follow, counts do not');
    const u = p.locator('[data-fk=unit]').first(); if (await u.count()) { const id = await u.getAttribute('id'), w = '#' + id.replace('unit', 'w'); ok(await shown(p, w) === '72', 'mattress stays 72 inches'); await u.selectOption('mm'); await p.waitForTimeout(400); ok(await shown(p, w) === '182.9' && /Across \(cm\)/.test(await p.locator(`[for=${id.replace('unit', 'w')}]`).textContent()), 'and becomes 182.9 cm'); await u.selectOption('in'); await p.waitForTimeout(400); }
    await unit(p, 'mm'); ok(await store(p, 'nwd-smart-furniture') === s0 || (await list(p)) === n0, 'same cut list after switching');
    await p.selectOption('#fStarter', 'bunk'); await p.click('#fLoad'); await p.waitForTimeout(500); const m = await list(p); await unit(p, 'cm'); ok(await list(p) === m && /cm/.test(await p.locator('[data-fsz]').first().textContent()), 'bunk: same cut list, sizes line in cm');
  })(),
  (async () => { // homeowner planner and price estimator
    const p = await page('wardrobe-planner'); const wa = await p.locator('#wp-diy').textContent(); await p.locator('#wp-units [data-u=cm]').click(); await p.waitForTimeout(400); await shot(p, 'cm-planner');
    ok(await shown(p, '#wp-w') === '240' && await p.locator('#wp-diy').textContent() === wa && /240 × 240 × 60 cm/.test(await p.locator('#wp-sum').textContent()), 'planner: 240 cm, same price'); ok(/240 x 240 x 60 cm/.test(decodeURIComponent(await p.locator('#wp-wa').getAttribute('href'))), 'WhatsApp message in cm');
    await p.fill('#wp-w', '30'); await p.waitForTimeout(400); ok(/between 60 and 600 cm/.test(await p.locator('#wp-msg').textContent()), 'planner error in cm');
    const e = await page('wardrobe-estimator', 375); await e.fill('#est-width', '2400'); await e.fill('#est-height', '2400'); await e.click('#est-calculate-btn'); const r = await e.locator('#est-range-display').textContent();
    await e.locator('#est-units [data-u=cm]').click(); await e.waitForTimeout(300); ok(await shown(e, '#est-width') === '240' && await e.locator('#est-range-display').textContent() === r && /240 cm W/.test(await e.locator('#est-summary').textContent()), 'estimator: same price in cm ' + r); await shot(e, 'cm-estimator');
    await e.waitForTimeout(200);     ok(await e.evaluate(() => document.documentElement.scrollWidth) <= 375, 'estimator phone: no sideways scroll');
    const c = await e.context().newPage(); await c.goto(U + 'cut-sheet'); await c.waitForTimeout(500); ok(await c.locator('#upcm.active').count() === 1, 'a new Cut Sheet opens in the unit chosen elsewhere');
    await c.click('#upmm'); ok(await c.evaluate(() => localStorage.getItem('nwd-units')) === 'mm', 'and the Cut Sheet switch sets the shared choice');
  })(),
  (async () => { const p = await page('smart-generator#kitchen', 375); await unit(p, 'cm'); await p.click('[data-lay=U]'); await shot(p, 'cm-phone'); ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 375, 'generator phone: no sideways scroll'); })(),
]);
ok(!errors.length, 'no script errors ' + [...new Set(errors)].join(' | '));
await b.close(); server.close(); console.log(bad ? bad + ' FAILED' : 'All unit checks passed'); process.exit(bad ? 1 : 0);
