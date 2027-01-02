// The materials list on a project: the server routes, then the real pages, against a LOCAL Worker (set up as in test-projects.mjs).
// Uses members 233200000004 and 233200000005 (PIN 13579), so it can run beside the others, but NOT beside test-upload.mjs (members 3 to 6). AXE=<axe.min.js> node scripts/test-materials.mjs [picture folder]
import { createRequire } from 'node:module';
import { offline } from './test-net.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
const API = 'http://localhost:8787/api', PORT = 8784, U = `http://localhost:${PORT}/`, out = process.argv[2];
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const root = new URL('../', import.meta.url);
createServer((q, a) => { let f = decodeURIComponent(q.url.split('?')[0]).slice(1); if (!/\.\w+$/.test(f)) f += '.html'; readFile(new URL(f, root)).then(d => { a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); a.end(d); }, () => { a.writeHead(404); a.end(); }); }).listen(PORT);
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c || x === undefined ? '' : ' >> ' + JSON.stringify(x).slice(0, 700))); };
const call = async (t, path, method = 'GET', body) => { const r = await fetch(API + path, { method, headers: { 'content-type': 'application/json', origin: 'http://localhost:' + PORT, ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: body && JSON.stringify(body) }); return { s: r.status, ...(await r.json().catch(() => ({}))) }; };
const login = async phone => (await call('', '/auth/login', 'POST', { phone, pin: '13579' })).token;
const A = await login('233200000004'), B = await login('233200000005'); if (!A || !B) { console.log('Could not log in the test members'); process.exit(1); }
const mats = async () => (await call(A, '/materials')).materials;
for (const m of await mats()) await call(A, '/materials/' + m.id, 'DELETE');
for (const x of (await call(A, '/projects')).projects) await call(A, '/projects/' + x.id, 'DELETE');
for (const f of (await call(A, '/files')).files) await call(A, '/files/' + f.id, 'DELETE');
for (const x of (await call(A, '/places')).places) await call(A, '/places', 'PUT', { tool: x.tool, ref: x.ref, reset: true });
for (const c of (await call(A, '/clients')).clients) await call(A, '/clients/' + c.id, 'DELETE');

// ---- routes ----
const c1 = (await call(A, '/clients', 'POST', { name: 'Mensah' })).client, cb = (await call(B, '/clients', 'POST', { name: 'Not yours' })).client, at = { client_id: c1.id, job: 'Kitchen' };
const pr = (await call(A, '/projects', 'POST', { client_id: c1.id, name: 'Kitchen' })).project;
ok((await call('', '/materials')).s === 401, 'no login: refused');
const m1 = await call(A, '/materials', 'POST', { ...at, kind: 'buy', name: 'Glue', qty: 2, amount: 80, bought_on: '2026-12-30' }); ok(m1.s === 201 && m1.material.amount === 80, 'a purchase is kept');
const no = async (o, w) => ok((await call(A, '/materials', 'POST', { ...at, kind: 'buy', name: 'X', qty: 1, ...o })).s === 400, 'refused: ' + w);
await no({ qty: 0 }, 'none bought'); await no({ qty: 'two' }, 'words for a number'); await no({ amount: -5 }, 'a negative price'); await no({ bought_on: '2026-02-30' }, 'a date that does not exist'); await no({ kind: 'x' }, 'unknown kind'); await no({ name: ' ' }, 'no name'); await no({ job: '' }, 'no project'); await no({ client_id: cb.id }, "another member's client");
const id = m1.material.id; ok((await call(B, '/materials/' + id, 'PUT', { qty: 9 })).s === 404 && (await call(B, '/materials/' + id, 'DELETE')).s === 404 && !(await call(B, '/materials')).materials.length, 'another member cannot see, change or remove it');
await call(B, '/materials/move', 'PUT', { ids: [id], client_id: null, job: 'Mine' }); ok((await mats())[0].job === 'Kitchen', 'or move it');
await call(A, '/projects/' + pr.id, 'PUT', { name: 'Main kitchen' }); ok((await mats())[0].job === 'Main kitchen', 'renaming the project takes purchases along');
await call(A, '/materials/' + id, 'DELETE');

// ---- the pages ----
const list = (id, name, parts, eb) => ({ id, name, savedAt: Date.now(), data: { U: { code: 'White', thick: 18, bl: 2440, bw: 1220, kerf: 4, grain: 1, boardPrice: 500, backPrice: 200, rollPrice: 200, roll36Price: 300, applyPrice: 500, rollLen: 100 }, parts, ebState: eb, seq: 9 } });
const P = (id, L, W, qty, code) => ({ id, name: 'Part ' + id, L, W, qty, code: code || '' });
let lists = [list('la', 'Carcasses', [P(1, 2400, 600, 4), P(2, 800, 700, 2, '3 mm back panel')], { 1: { l: 1 } }), list('lb', 'Doors', [P(1, 2400, 600, 1)], { 1: { l: 2 } })];
const sheets = () => call(A, '/cutsheets', 'PUT', { data: { v: 2, list: [{ id: 'g1', name: 'Mensah', clientId: c1.id, updatedAt: Date.now(), lists }] } });
await sheets(); await call(A, '/places', 'PUT', { tool: 'cutsheet', ref: 'g1', client_id: c1.id, job: 'Main kitchen' });
await call(A, '/pricing/quotes', 'PUT', { quotes: [] }); await call(A, '/invoices', 'PUT', { data: { v: 1, settings: {}, list: [] } });
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), errors = [], says = [];
const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } }), p = await ctx.newPage(); p.setDefaultTimeout(8000); p.setDefaultNavigationTimeout(30000);
p.on('pageerror', e => errors.push(p.url().slice(0, 80) + ' ' + e.message.slice(0, 200))); p.on('dialog', d => { says.push(d.message()); d.accept(); });
process.on('uncaughtException', async e => { if (out) await p.screenshot({ path: out + '/stopped.png' }).catch(() => {}); console.log('STOPPED', e.message.slice(0, 700), errors.join(' | '), says.join(' | ')); process.exit(1); });
await offline(ctx); await ctx.route(/googletagmanager|ahrefs|neewoodygh\.workers\.dev/, r => r.abort());
await ctx.addInitScript(t => { if (location.protocol === 'about:') return; localStorage.setItem('nwd-concierge-token', t); localStorage.setItem('nwd-api-override', 'http://localhost:8787/api'); localStorage.setItem('nwd-changelog-seen', '9999'); window.open = u => { window.opened = u; }; window.print = () => { window.printed = true; }; }, A);
const shot = (n, s) => out ? (s ? p.locator(s) : p).screenshot({ path: `${out}/${n}.png` }) : null;
const axe = async n => { if (!process.env.AXE) return; await p.evaluate(readFileSync(process.env.AXE, 'utf8')); const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] })).violations.map(x => x.id + ': ' + x.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', '))); ok(!v.length, 'accessibility, ' + n, v); };
const home = async (h = '#project=' + pr.id) => { await p.goto('about:blank'); await p.goto(U + 'concierge/profile.html' + h); await p.waitForSelector('#pjMat h3'); await p.waitForFunction(() => !/Counting/.test(document.getElementById('pjMat').textContent)); };
const text = () => p.locator('#pjMat').innerText().then(t => t.replace(/\u00a0/g, ' ')), has = t => p.waitForFunction(t => document.getElementById('pjMat').innerText.replace(/\u00a0/g, ' ').includes(t), t);
const row = n => p.locator('.mt-row', { hasText: n }), save = () => p.click('.mf-dlg .mf-go');
const need = async () => Object.fromEntries((await p.locator('.mt-row').allInnerTexts()).map(t => t.split('\n').filter(Boolean)).map(l => [l[0], +(l[1].match(/Need ([\d.]+)/) || [])[1]]));
await home(); let n = await need();
ok(n['Board White, 2440 × 1220 × 18 mm'] === 3 && n['Back panel, 3 mm back panel, 2440 × 1220'] === 1 && n['Edge band 18 mm, 100 m roll'] === 1 && n['Edge band 36 mm, 100 m roll'] === 1 && n['Edge banding application, per roll'] === 2, 'counted from both cut lists, doubled part as two', n);
ok(/Draft\. It becomes/.test(await text()) && !(await p.locator('[data-mt=buy]').count()), 'a draft until Approved: nothing to tick off'); ok(!/About GH₵/.test(await text()), "no prices from anyone else's list for a member"); await shot('draft'); await axe('draft');
// approve, buy part, then the rest
await p.click('#pjMat [data-stage=approved]'); await p.waitForSelector('[data-mt=buy]'); ok(/ready to buy from/.test(await p.innerText('.pj-msg')), 'approving says the list is ready');
await row('Board White').locator('[data-mt=buy]').click(); ok(await p.inputValue('#mt-qty') === '3', 'the form starts with what is left'); await shot('buy'); await axe('buying form'); await p.fill('#mt-qty', '2'); await p.fill('#mt-amt', '1000'); await p.fill('#mt-sup', 'Kwame Boards'); await save(); await has('1 more to buy');
ok(/About GH₵ 500 to buy, at the price last paid/.test(await row('Board White').innerText().then(t => t.replace(/\u00a0/g, ' '))) && /GH₵ 1,000 spent/.test(await text()), 'part bought: what is left, at the price paid', await text());
await row('Board White').locator('[data-mt=buy]').click(); await p.fill('#mt-amt', ''); await save(); await p.waitForFunction(() => /✓ Bought/.test(document.getElementById('pjMat').innerText)); ok(/some prices not entered/.test(await text()), 'an empty price is said, not counted as nothing');
await row('Board White').locator('[data-mt=edit]').nth(1).click(); await p.fill('#mt-amt', '520'); await save(); await has('GH₵ 1,520 spent'); ok(/Spent so far/.test(await p.innerText('.pj-money')) && /1,520/.test(await p.innerText('.pj-money')), 'the price filled in later, and Spent so far follows');
// the cut list grows, then shrinks
lists[0].data.parts[0].qty = 8; await sheets(); await home(); ok(/2 more to buy/.test(await row('Board White').innerText()), 'cut list grew: 2 more to buy', await text());
lists[0].data.parts[0].qty = 2; await sheets(); await home(); ok(/1 extra/.test(await row('Board White').innerText()), 'cut list shrank: 1 extra, the purchase untouched', await text());
lists[0].data.parts[0].qty = 4; await sheets(); await home();
// undo, remove
await row('Edge band 18').locator('[data-mt=buy]').click(); await p.fill('#mt-amt', '200'); await save(); await p.click('.mf-toast button'); await p.waitForFunction(() => /Put back/.test(document.querySelector('.mf-toast')?.textContent)); ok((await mats()).filter(m => m.kind === 'buy').length === 2, 'Undo takes a tick away');
await row('Board White').locator('[data-mt=edit]').nth(1).click(); await p.click('[data-x=del]'); await has('1 more to buy'); await p.click('.mf-toast button'); await has('GH₵ 1,520 spent'); ok(true, 'a purchase removed and put back');
// typed items and things bought off the list
await p.click('[data-mt=add]'); await p.fill('#mt-name', 'Wood glue, 5 litres'); await p.fill('#mt-qty', '2'); await save(); await has('Wood glue'); await p.click('[data-mt=other]'); await p.fill('#mt-name', 'Lunch for the shopper <b>'); await p.fill('#mt-qty', '1'); await p.fill('#mt-amt', '60'); await save(); await has('Bought, not on the list'); ok(/Lunch for the shopper <b>/.test(await text()), 'an item typed in, and a purchase that was not on the list');
await p.click('[data-mt=other]'); await p.fill('#mt-name', '  '); await p.fill('#mt-qty', '1'); await save(); ok(await p.locator('.mf-dlg').isVisible(), 'a blank name is not taken'); await p.keyboard.press('Escape');
// leave a cut list out
await p.click('.mt-src summary'); await p.selectOption('[data-ms="cut:lb"]', 'off'); await p.waitForFunction(() => !/36 mm/.test(document.querySelector('#pjMat .flist').innerText)); await home(); n = await need(); ok(!n['Edge band 36 mm, 100 m roll'] && n['Board White, 2440 × 1220 × 18 mm'] === 2, 'a cut list left out stays out after a refresh', n);
await p.click('.mt-src summary'); await p.selectOption('[data-ms="cut:lb"]', 'all'); await p.waitForFunction(() => /36 mm/.test(document.querySelector('#pjMat .flist').innerText)); await shot('list'); await p.screenshot({ path: (out || '.') + '/list-full.png', fullPage: true }).catch(() => {}); await axe('list');
// send (one glue bought first, so something left to buy has a price)
await row('Wood glue').locator('[data-mt=buy]').click(); await p.fill('#mt-qty', '1'); await p.fill('#mt-amt', '45'); await save(); await has('Need 2, bought 1');
await p.click('[data-mt=send]'); await shot('send'); await axe('send'); await p.check('#mt-pr'); await p.click('[data-x=wa]'); let wa = decodeURIComponent((await p.evaluate(() => window.opened)).split('text=')[1]);
ok(/^\*Materials: Main kitchen\*/.test(wa) && /1 × Wood glue, 5 litres \(about GH₵ 45\)/.test(wa) && !/Board White/.test(wa) && !/Mensah/.test(wa) && !/DRAFT/.test(wa), 'WhatsApp: only what is left, no client name', wa);
await p.click('[data-mt=send]'); await p.selectOption('#mt-what', 'all'); await p.click('[data-x=pr]'); ok(await p.evaluate(() => window.printed && /Board White/.test(document.getElementById('mtPrint').textContent)), 'print: the whole list'); await p.emulateMedia({ media: 'print' }); ok(await p.evaluate(() => { const v = [...document.body.children].filter(e => getComputedStyle(e).display !== 'none'); return v.length === 1 && v[0].id === 'mtPrint'; }), 'only the list is on the paper'); await shot('print'); if (out) await p.pdf({ path: out + '/list.pdf', format: 'A4' }).catch(() => {}); await p.emulateMedia({ media: 'screen' }); await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
await p.setViewportSize({ width: 375, height: 800 }); await p.waitForTimeout(200); ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 375, 'phone: no sideways scroll'); await shot('phone', '#pjMat'); await p.setViewportSize({ width: 1440, height: 1000 });
// remove the project and undo; join with another
says.length = 0; const before = (await mats()).length; await p.click('[data-act=remove]'); await p.waitForFunction(() => /1 project removed/.test(document.querySelector('.mf-toast')?.textContent)); ok(says.some(s => /GH₵.1,625/.test(s)) && (await mats()).every(m => m.job === ''), 'removing a project says what was spent on it', says);
await p.click('.mf-toast button'); await p.waitForFunction(() => /Put back/.test(document.querySelector('.mf-toast')?.textContent)); ok((await mats()).length === before && (await mats()).every(m => m.job === 'Main kitchen' && m.client_id === c1.id), 'Undo brings the purchases back');
const p2 = (await call(A, '/projects', 'POST', { client_id: c1.id, name: 'Second' })).project; await call(A, '/materials', 'POST', { client_id: c1.id, job: 'Second', kind: 'buy', name: 'Hinges, pair', qty: 4, amount: 60 });
await p.goto('about:blank'); await p.goto(U + 'concierge/profile.html#projects'); await p.waitForSelector('.pj-item'); const it = p.locator('.pj-item', { hasText: 'Second' }); await it.locator('.fmore summary').click(); await it.locator('[data-pj=join], [data-pj=merge]').click(); await p.waitForSelector('#pjPick'); await p.click('.mf-go'); await p.waitForFunction(() => /joined with/.test(document.querySelector('.mf-toast')?.textContent)); ok((await mats()).filter(m => m.name === 'Hinges, pair')[0].job === 'Main kitchen', 'joining two projects joins their purchases');
await p.click('.mf-toast button'); await p.waitForFunction(() => /Put back/.test(document.querySelector('.mf-toast')?.textContent)); ok((await mats()).filter(m => m.name === 'Hinges, pair')[0].job === 'Second', 'and Undo parts them again');
// the Cut Sheet says the same numbers
await p.goto(U + 'cut-sheet.html#project=g1'); await p.waitForFunction(() => window.CutCount && typeof parts !== 'undefined' && parts.some(x => x.L)); const cs = await p.evaluate(() => { let got; PricingHandoff.send = h => { got = h; }; priceJob(); return { l: got.lines, n: got.note, b: document.getElementById('bsum').innerText }; }); ok(cs.l.length && cs.l.every(l => l.qty > 0 && l.price > 0) && /edge band/.test(cs.n), 'Price this job in the Cut Sheet still counts', cs);
// a design made in the Smart Generator carries its materials
await p.goto(U + 'smart-generator.html'); await p.waitForSelector('#fNew'); await p.click('#fNew'); await p.check('[name=nd-kind][value=furniture]'); await p.selectOption('#nd-from', 'bed'); await p.fill('#mf-name', 'Queen bed'); await p.waitForFunction(() => document.querySelectorAll('#mf-pp option').length > 2); await p.selectOption('#mf-pp', { label: 'Main kitchen' }); await p.click('.mf-go'); await p.waitForTimeout(600); await p.click('#fSave'); await p.waitForTimeout(300); if (await p.locator('.mf-dlg .mf-go').count()) await p.click('.mf-dlg .mf-go'); await p.waitForFunction(() => document.getElementById('fState').textContent === 'Saved');
const f = (await call(A, '/files')).files[0], d = (await call(A, '/files/' + f.id)).file.data; ok(d.buy && d.buy.some(l => l.group === 'Boards') && d.buy.some(l => /runners/.test(l.name)), 'the design is saved with its materials', d.buy);
says.length = 0; await p.click('#fSave'); await p.waitForTimeout(900); ok(!says.length, 'saving again asks nothing', says);
await home('#project=' + (await call(A, '/projects')).projects.find(x => x.name === 'Main kitchen').id); n = await need(); ok(Object.keys(n).some(k => /runners/.test(k)) && !Object.keys(n).some(k => /^Laminate board/.test(k)), 'on the project: hardware from the design, boards from the cut lists', n);
await p.click('.mt-src summary'); await p.selectOption('[data-ms^="smart:"]', 'all'); await p.waitForFunction(() => /Laminate board/.test(document.getElementById('pjMat').innerText)); ok(true, 'or its boards too, when chosen');
await call(A, '/files/' + f.id, 'PUT', { data: { mode: d.mode, design: d.design } }); await home('#project=' + (await call(A, '/projects')).projects.find(x => x.name === 'Main kitchen').id); await p.click('.mt-src summary'); ok(/Not counted yet\. Open it and press Save once/.test(await text()), 'an older design says what to do');
ok(!errors.length, 'no page errors', errors); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); await b.close(); process.exit(bad ? 1 : 0);
