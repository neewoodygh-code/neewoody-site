// Furniture on the page: the bunk and the bed with drawers (packs, reload, Cut Sheet), and editing stairs, curved ends and openings.
// Run: node scripts/test-furniture-page.mjs [folder for the files] [picture folder]   (AXE=path to axe.min.js adds the accessibility check)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
const PORT = 8769, out = process.argv[2], pics = process.argv[3], AXE = process.env.AXE, U = `http://localhost:${PORT}/smart-generator.html`;
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const server = createServer((q, a) => { const f = decodeURIComponent(q.url.split('?')[0]); readFile(new URL('..' + f, import.meta.url)).then(d => { a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); a.end(d); }, () => { a.writeHead(404); a.end(); }); }).listen(PORT);
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), errors = [];
process.on('uncaughtException', e => { console.log('STOPPED', e.message.slice(0, 400), [...new Set(errors)].join(' | ')); process.exit(1); });
async function page(q = '#kitchen', w = 1440) {
  const c = await b.newContext({ viewport: { width: w, height: 900 } }), p = await c.newPage(); p.setDefaultTimeout(15000);
  p.on('pageerror', e => errors.push((e.stack || e.message).slice(0, 300))); p.on('dialog', d => d.accept(d.defaultValue()));
  await p.route(/googletagmanager/, r => r.abort()); await p.goto(U + q); await p.waitForTimeout(500); return p;
}
const pieces = p => p.locator('#sum b').first().textContent().then(Number);
const shot = (p, n) => pics ? p.screenshot({ path: `${pics}/${n}.png` }) : null;
const axe = async (p, n) => { if (!AXE) return; await p.evaluate(await readFile(AXE, 'utf8')); const v = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] }).then(r => r.violations.map(v => v.id + ' ' + v.nodes[0].html.slice(0, 120)))); ok(!v.length, n + ': accessibility ' + v.join(' | ')); };
await Promise.all([
  ...[['bunk', 139, 'Bunk bed'], ['bed', 101, 'Laminate bed']].map(async ([k, want, file]) => {
    const p = await page('#furniture'); await p.evaluate(() => { window.__packNoPrint = 1; localStorage.setItem('nwd-cutlist-print', '1'); });
    await p.selectOption('#fStarter', k); await p.click('#fLoad'); await p.waitForTimeout(700); await p.check('#ack', { force: true });
    const n = await pieces(p); ok(n === want, `${k}: ${n} pieces`);
    ok(!/Check these|Fix these|run into/.test(await p.locator('#p-list .warns').first().textContent().catch(() => '')), k + ': nothing to fix');
    const lo = await p.locator('#hw').textContent(); ok(k === 'bed' ? /2 bars of 3 m/.test(lo) && !/Hardwood/.test(lo) : /36 × 120: \d/.test(lo) && /1 bar of 3 m/.test(lo), k + ': timber and profiles listed: ' + (lo.match(/(36 × |\d+ bar)[^,]*?(m\b)/g) || []).join(' | '));
    await axe(p, k + ' desktop');
    if (out) await writeFile(`${out}/${file}.nwd.json`, JSON.stringify({ app: 'neewoody-files', v: 1, tool: 'smart', name: file, data: { mode: 'furniture', design: JSON.parse(await p.evaluate(() => localStorage.getItem('nwd-smart-furniture'))) } }));   // the format of Download file (members only)
    await p.click('[data-tab="3d"]'); await p.waitForTimeout(1500); if (pics) await p.locator('#v3d').screenshot({ path: `${pics}/${k}-3d.png` });
    // a part with openings, a notch or steps shows as the one piece it is cut from (owner 2026-12-29)
    const j = await p.evaluate(() => {
      const d = JSON.parse(localStorage.getItem('nwd-smart-furniture')), r = SmartFurniture.build({ type: 'furniture', shop: {}, blocks: d.blocks }), vb = SmartEngine.forViewer(r.boxes), g = Cutlist3D.joined(vb), vol = b => b.w * b.h * b.d;
      const dot = (n, c) => n[0] * c[0] + n[1] * c[1] + n[2] * c[2], X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], area = q => { const u = q[1].map((v, i) => v - q[0][i]), w = q[3].map((v, i) => v - q[0][i]); return X(u, w); };
      const off = g.filter(b => b.slices && Math.abs(Cutlist3D.shell(b).faces.reduce((s, f) => s + dot(area(f[1]), f[1][0]) / 3, 0) / b.slices.reduce((s, x) => s + vol(x), 0) - 1) > .001).map(b => b.name);
      const dae = new DOMParser().parseFromString(Cutlist3D.toDAE(vb, 't'), 'text/xml');
      return { cut: g.filter(b => b.p).length, stray: g.filter(b => !b.p && !b.loose && b.kind !== 'contents').map(b => b.name), off, joined: g.filter(b => b.slices).length, dae: !dae.querySelector('parsererror') && !/Hanging rail/.test(dae.documentElement.textContent + [...dae.querySelectorAll('node')].map(x => x.getAttribute('name'))), guard: g.filter(b => /\(Front guard\)/.test(b.name)).map(b => Cutlist3D.about(b)) };
    });
    ok(j.cut === n && !j.stray.length && !j.off.length && j.joined > 3 && j.dae, `${k}: the 3D shows ${j.cut} whole pieces, ${j.joined} of them with cut-outs, no loose strips ${j.stray} ${j.off}`);
    if (k === 'bunk') ok(j.guard.length === 1 && /2074 × 470/.test(j.guard[0]) && !/hardware/.test(j.guard[0]), 'bunk front guard is one piece: ' + j.guard);
    await p.evaluate(() => document.getElementById('doPack').click()); await p.waitForFunction(() => document.body.classList.contains('pk'), null, { timeout: 60000 });
    const c = await p.evaluate(() => window.__pack); ok(c.total === n && c.inSteps === n && c.sorted === n && c.sortedToSteps === n, `${k}: pack adds up ${JSON.stringify(c)}`);
    const order = await p.evaluate(() => [...document.querySelectorAll('#pack h2')].map(h => h.firstChild.textContent)); ok(order.join() === (k === 'bed' ? 'Sorting sheet,Platforms,Middle,Bed sides and headboard,Footboard' : 'Sorting sheet,End walls,Platforms,Beams and rails,Upper deck and guards,Bed side and drawers,Bookshelf,Stairs'), k + ': steps in building order: ' + order);
    if (out) await p.pdf({ path: `${out}/${file} - assembly pack.pdf`, preferCSSPageSize: true, printBackground: true });
    await p.evaluate(() => document.body.classList.remove('pk'));
    const st = await p.evaluate(() => localStorage.getItem('nwd-smart-furniture')); await p.reload(); await p.waitForTimeout(500); ok(await pieces(p) === n && await p.evaluate(() => localStorage.getItem('nwd-smart-furniture')) === st, k + ': the same after a reload');
    await Promise.all([p.waitForURL(/cut-sheet/), p.click('#toSheet')]); await p.waitForTimeout(900);
    const cs = await p.evaluate(() => ({ q: parts.reduce((a, x) => a + (x.qty ? cutN(x, ebState[x.id]) : 0), 0), s: document.getElementById('bsum') && document.getElementById('bsum').innerText })); ok(await p.evaluate(() => parts.some(x => isDbl(ebState[x.id]))), k + ': parts glued in pairs go to the shop as doubled, not banded one by one'); ok(cs.q === n, `${k}: Cut Sheet gets ${cs.q} pieces. ${String(cs.s).replace(/\s+/g, ' ').slice(0, 260)}`);
    if (out) await p.pdf({ path: `${out}/${file} - cut sheet.pdf`, preferCSSPageSize: true, printBackground: true });
  }),
  (async () => { // editing the new blocks, on a phone
    const p = await page('#furniture', 375); await p.selectOption('#fStarter', 'empty'); await p.click('#fLoad');
    await p.click('[data-fadd=stairs]'); await p.waitForTimeout(300); ok(await pieces(p) > 15, 'a new stairs block builds: ' + await pieces(p));
    await p.fill('#fb0-drawers', '2'); await p.waitForTimeout(300); ok(/Tread Lower Layer/.test(await p.locator('#p-list').textContent()), 'stairs take drawers'); await p.fill('#fb0-steps', '4'); await p.waitForTimeout(300); ok(/steep/.test(await p.locator('.warnbox').first().textContent()), 'steep stairs are flagged');
    await p.click('[data-fadd=curve]'); await p.waitForTimeout(300); await p.click('[data-fadd=panel]'); await p.fill('#fb2-openN', '2'); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.activeElement.id) === 'fb2-openN', 'cursor stays when the opening boxes appear');
    await p.fill('#fb2-openW', '300'); await p.fill('#fb2-openH', '100'); await p.fill('#fb2-openY', '200'); await p.waitForTimeout(300);
    ok(/2 openings 300 × 100/.test(await p.locator('#p-list').textContent()), 'openings noted in the cut list');
    await p.click('[data-fadd=timber]'); await p.waitForTimeout(300); ok(/36 × 120/.test(await p.locator('#hw').textContent()), 'a timber block is listed on its own');
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 375, 'phone: no sideways scroll'); await axe(p, 'phone');
  })(),
]);
ok(!errors.length, 'no script errors ' + [...new Set(errors)].join(' | '));
await b.close(); server.close(); console.log(bad ? bad + ' FAILED' : 'All furniture page checks passed'); process.exit(bad ? 1 : 0);
