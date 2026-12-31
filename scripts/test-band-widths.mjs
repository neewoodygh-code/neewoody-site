// 18 mm edge band for single boards, 36 mm for doubled parts: counted, rolled and priced apart (GHS 200 and 300 a roll, owner 2026-12-31),
// in js/smart/price.js, the Cut Sheet, the Smart Generator and what both send to Job Pricing. Run: node scripts/test-band-widths.mjs [picture folder]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright'), PORT = 8798, U = `http://localhost:${PORT}/`, out = process.argv[2];
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2' };
const srv = createServer((q, a) => readFile(new URL('..' + decodeURIComponent(q.url.split('?')[0]), import.meta.url)).then(d => { a.writeHead(200, { 'content-type': TYPE[q.url.split('?')[0].split('.').pop()] || 'application/octet-stream' }); a.end(d); }, () => { a.writeHead(404); a.end(); })).listen(PORT);
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' ' + JSON.stringify(x))); };
const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1440, height: 1000 } }), p = await c.newPage(), errors = []; p.setDefaultTimeout(9000);
p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept()); await c.route(/googletagmanager|workers\.dev/, r => r.abort());
const band = l => l.filter(x => /^Edge band/.test(x.group)).map(x => [x.name, x.qty, x.price]).join(' | ');

await p.goto(U + 'smart-generator.html#furniture'); await p.waitForTimeout(600);
const m = await p.evaluate(() => WardrobePrice.materials([{ name: 'Shelf', L: 1000, W: 500, qty: 3, eb: { r: 1 } }, { name: 'Side', L: 2000, W: 500, qty: 60, eb: { r: 2, t: 1 } }]));
ok(m.lines.filter(l => l.group === 'Edge band').map(l => [l.name, l.qty, l.cost].join()).join('|') === 'Edge band 18 mm, 100 m roll,1,200|Edge band 36 mm, 100 m roll,2,600' && m.lines.find(l => /application/.test(l.group)).qty === 3, 'price list: 3 m of 18 is one roll, 150 m of 36 is two', m.lines);
await p.selectOption('#fStarter', 'bed'); await p.click('#fLoad'); await p.waitForTimeout(700); const sum = await p.innerText('#sum'); ok(/m of 18 mm edge band/.test(sum) && /m of 36 mm edge band/.test(sum), 'bed: both widths over the cut list', sum);
await p.evaluate(() => { const a = document.getElementById('ack'); if (!a.checked) a.click(); PricingHandoff.member = () => true; PricingHandoff.send = o => { window.__sent = o; }; document.getElementById('toPrice').click(); });
const smart = await p.evaluate(() => window.__sent.lines); ok(band(smart) === 'Edge band 18 mm, 100 m roll,1,200 | Edge band 36 mm, 100 m roll,1,300 | Edge banding application, per roll,2,500', 'bed to Job Pricing', band(smart));
await Promise.all([p.waitForURL(/cut-sheet/), p.click('#toSheet')]); await p.waitForTimeout(900);
const cs = async () => p.evaluate(() => { PricingHandoff.send = o => { window.__sent = o; }; priceJob(); return { l: window.__sent.lines, note: window.__sent.note, sum: document.getElementById('bsum').innerText.replace(/\s+/g, ' '), head: document.querySelector('.grp-meta').innerText, st: listStats(snapshot()).cost }; });
let r = await cs(); ok(band(r.l) === band(smart) && r.l.find(x => x.group === 'Boards').qty === smart.find(x => x.group === 'Boards').qty, 'the Cut Sheet says the same rolls and boards', [band(r.l), band(smart)]);
ok(/Edge banding 18 mm \([\d.]+ m · buy 1 roll\)/.test(r.sum) && /Edge banding 36 mm \([\d.]+ m · buy 1 roll\)/.test(r.sum) && /36 mm edge band/.test(r.head), 'both widths in Boards needed and on the sheet', r); if (out) await p.locator('#bsum').screenshot({ path: out + '/band.png' });
const q = await p.evaluate(() => { const t = { s: 0, d: 0 }; parts.forEach(x => { const e = ebState[x.id] || {}, dd = [e.t, e.r, e.b, e.l].includes(2); t[dd ? 'd' : 's'] += ((e.t ? 1 : 0) * x.W + (e.b ? 1 : 0) * x.W + (e.l ? 1 : 0) * x.L + (e.r ? 1 : 0) * x.L) * x.qty; }); return [t.s / 1000, t.d / 1000]; });
ok(r.sum.includes(`18 mm (${q[0].toFixed(1)} m`) && r.sum.includes(`36 mm (${q[1].toFixed(1)} m`), 'metres checked by hand sum', q);
const total = r.l.find(x => x.group === 'Boards').qty * 500 + q[0] * 7 + q[1] * 8; ok(Math.abs(r.st - total) < .01 && r.sum.includes('Estimated total GHS ' + Math.round(total).toLocaleString('en-US')), 'cost: 7 a metre for 18, 8 for 36', [r.st, total]);
await p.evaluate(() => { const i = document.getElementById('s-roll36'); i.value = 400; onSetting(); }); r = await cs(); ok(r.l.find(x => /36 mm/.test(x.name)).price === 400, 'your own 36 mm price is used');
await p.evaluate(() => { Object.values(ebState).forEach(e => ['t', 'r', 'b', 'l'].forEach(k => { if (e[k] === 2) e[k] = 1; })); renderAll(); }); r = await cs(); ok(!/36 mm/.test(r.sum + r.head + band(r.l)), 'nothing doubled: no 36 mm line', r);
ok(await p.evaluate(() => { const d = snapshot(); delete d.U.roll36Price; return listStats(d).cost > 0 && edgePerM(d.U, true) === 8; }), 'a list saved before this takes 300');
ok(!errors.length, 'no page errors', errors); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
