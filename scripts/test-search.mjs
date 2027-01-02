// Search, the Clients tab and My invoices (2027-01-02), in a browser against a LOCAL Worker. Set up as in test-projects.mjs, plus an
// admin 233200000007 (PIN 13579) and members 'Mensah Kofi' / M.K. Interiors (233244111222), 'Ebenezer Owusu-Ansah' / Zoë Wood Craft
// (233244111333). Run: node scripts/test-search.mjs [picture folder]
import { createRequire } from 'node:module';
import { offline } from './test-net.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const API = 'http://localhost:8787/api', PORT = 8797, U = `http://localhost:${PORT}`, out = process.argv[2];
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const server = createServer((q, a) => { const f = decodeURIComponent(q.url.split('?')[0]); readFile(new URL('..' + f, import.meta.url)).then(d => { a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); a.end(d); }, () => { a.writeHead(404); a.end(); }); }).listen(PORT);
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x).slice(0, 500))); };
let T; const call = async (path, method = 'GET', body) => (await fetch(API + path, { method, headers: { 'content-type': 'application/json', origin: U, ...(T ? { authorization: 'Bearer ' + T } : {}) }, body: body ? JSON.stringify(body) : undefined })).json();
T = (await call('/auth/login', 'POST', { phone: '233200000007', pin: '13579' })).token; if (!T) { console.log('Could not log in the test admin'); process.exit(1); }
for (const k of ['projects', 'files', 'clients']) for (const x of (await call('/' + k))[k] || []) await call(`/${k}/${x.id}`, 'DELETE');
for (const p of (await call('/places')).places) await call('/places', 'PUT', { tool: p.tool, ref: p.ref, reset: true });
const zoe = (await call('/clients', 'POST', { name: 'Zoe' })).client, adj = (await call('/clients', 'POST', { name: 'Adjei' })).client;
await call('/projects', 'POST', { client_id: adj.id, name: 'Bunk bed' });
await call('/pricing/quotes', 'PUT', { quotes: [{ id: 'Q1', refId: 'TST-001', client: 'Zoe', clientId: zoe.id, item: 'Sideboard', jobType: 'cabinetry', status: 'draft', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', tierId: 'standard', workshopDays: 5, siteDays: 2, crew: [], includeOwner: true, materials: [], optionals: [], addOns: {}, logistics: {}, expenditure: [], notes: '' }] });
const inv = (id, number, client, project, total, t, cur = 'GH₵', max = total) => ({ savedId: id, number, docType: 'invoice', client, project, date: '2026-12-02', total, totalMax: max, savedAt: t, data: { docType: 'invoice', currency: cur, client, project, date: '2026-12-02', items: [{ id: 'i', desc: project, qty: 1, unit: total }], sections: [], savedId: id, number } });
await call('/invoices', 'PUT', { data: { v: 1, settings: { updatedAt: 1 }, list: [inv('I1', 'A-1', 'Kwame', 'Beds', 12000, 1.764e12), inv('I2', 'A-2', 'Araba\nTema', 'Fitted Furniture', 15500, 1.763e12), inv('I3', 'A-3', 'Kwame', 'Wardrobe', 900, 1.76e12, '$'), inv('I4', 'A-4', 'Adjei', 'Bed frame', 20000, 1.761e12, 'GH₵', 45000)], counter: 1001 } });
await call('/places', 'PUT', { tool: 'invoice', ref: 'I4', client_id: adj.id, job: 'Bunk bed' });

const b = await chromium.launch(), errors = [], says = []; let answer;
const ctx = async w => { const c = await b.newContext({ viewport: { width: w, height: 900 } }); await offline(c); await c.route(/googletagmanager|ahrefs|neewoodygh\.workers\.dev/, r => r.abort()); await c.addInitScript(t => { if (location.protocol === 'about:') return; localStorage.setItem('nwd-concierge-token', t); localStorage.setItem('nwd-api-override', 'http://localhost:8787/api'); }, T); return c; };
const open = async (c, path) => { const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errors.push(path + ' ' + (e.stack || e.message).slice(0, 300))); p.on('dialog', d => { says.push(d.message()); d.accept(answer || d.defaultValue()); }); await p.goto(U + path); return p; };
let cur; process.on('uncaughtException', async e => { if (out && cur) await cur.screenshot({ path: out + '/stopped.png' }).catch(() => {}); console.log('STOPPED', e.stack.slice(0, 900), errors.join(' | '), says.join(' | ')); process.exit(1); });
const shot = (p, n) => out ? p.screenshot({ path: `${out}/${n}.png` }) : null, wait = (p, t = 300) => p.waitForTimeout(t);
const rows = p => p.locator('.fp-list .fp-open b').allInnerTexts(), title = p => p.innerText('#fp-title'), find = async (p, t) => { await p.fill('.fp-tools input', t); await wait(p, 150); return (await rows(p)).join(); };
const C = await ctx(1440);

// ---- My invoices ----
let p = cur = await open(C, '/invoice-generator.html'); await p.waitForSelector('#igProjPick:visible'); await wait(p, 900);
await p.click('.ig-actions button:has-text("My invoices")'); await p.waitForSelector('.fp-grp.cl'); await wait(p, 700);
ok((await p.locator('.fp-grp.cl').allInnerTexts()).join() === 'Kwame 2,Araba 1,Adjei 1', 'My invoices by client, latest first', await p.locator('.fp-grp.cl').allInnerTexts());
ok((await rows(p)).join() === 'Beds,Wardrobe,Fitted Furniture,Bed frame', 'each client\'s documents under the name', await rows(p));
const am = await p.locator('.fp-amt').allInnerTexts(); ok(/12,000/.test(am[0]) && /^\$ 900/.test(am[1]) && /20,000 – .*45,000/.test(am[3]), 'amounts, each in its own currency', am); await shot(p, 'invoices');
await p.locator('.fp-row:has-text("A-3") .fp-more').click(); await shot(p, 'invoice-menu'); await p.click('.fp-pop .del'); await p.waitForSelector('.fp-toast'); await wait(p); ok((await rows(p)).length === 3, 'delete'); await p.click('.fp-toast button'); await wait(p); ok((await rows(p)).length === 4, 'Undo');
// ---- Zoe, from the Invoices tab: her quote is in another tool and in no project ----
ok(await find(p, 'zoe') === 'Zoe,TST-001 Sideboard', 'zoe: the client and the quote', await rows(p)); await shot(p, 'zoe');
ok(await p.locator('a.fp-open:has-text("Sideboard")').getAttribute('href') === '/carpenter-pricing.html#quote=Q1', 'the quote opens in Job Pricing');
ok(await find(p, 'sideboard ZOË') === 'TST-001 Sideboard', 'any order, any accent', await rows(p)); ok(await find(p, 'araba') === 'Araba,Invoice A-2, Fitted Furniture', 'a client only written on an invoice', await rows(p));
ok(await find(p, 'adjei') === 'Adjei,Bunk bed,Invoice A-4, Bed frame', 'client, project and invoice', await rows(p)); ok(await find(p, 'sidebord') === 'TST-001 Sideboard' && /closest/.test(await p.innerText('.fp-msg')), 'a slip of the finger'); ok(await find(p, 'qqq') === '' && /Nothing matches/.test(await p.innerText('.fp-msg')), 'nothing: said so');
await find(p, 'zoe'); await p.click('.fp-open:has-text("Zoe") >> nth=0'); ok(await title(p) === 'Zoe' && (await rows(p)).join() === 'TST-001 Sideboard', 'the client opens', [await title(p), await rows(p)]); await shot(p, 'client');
// ---- Clients tab ----
await p.click('.fp-tabs [data-t=clients]'); await wait(p, 700); ok((await rows(p)).sort().join() === 'Adjei,Araba,Kwame,Zoe', 'every client', await rows(p)); await shot(p, 'clients');
await p.click('.fp-open:has-text("Adjei")'); ok((await rows(p)).join() === 'Bunk bed', 'a client shows its projects'); await p.click('.fp-open:has-text("Bunk bed")'); ok((await rows(p)).join() === 'Invoice A-4, Bed frame', 'a project shows its saves', await rows(p)); ok(await p.innerText('.fp-acts button >> nth=0') === '‹ Adjei', 'back goes to the client'); await p.click('.fp-acts button >> nth=0'); ok(await title(p) === 'Adjei', 'back at the client'); await p.click('.fp-acts button >> nth=0'); ok(await title(p) === 'Clients', 'back at all clients');
await p.click('.fp-open:has-text("Araba")'); await p.click('.fp-acts button:has-text("New project")'); await p.fill('#mf-job', 'House'); await p.click('.mf-dlg .mf-go'); await wait(p, 900); ok(await title(p) === 'House' && (await call('/clients')).clients.some(c => c.name === 'Araba'), 'a project for a client written on an invoice', await title(p));
await p.click('.fp-acts button >> nth=0'); ok(await title(p) === 'Araba' && (await rows(p)).join() === 'House,Invoice A-2, Fitted Furniture', 'under that client', await rows(p)); await p.click('.fp-put'); await p.selectOption('#mf-pp', { label: 'House' }); await p.click('.mf-dlg .mf-go'); await p.waitForSelector('.fp-toast'); ok((await rows(p)).join() === 'House', 'its invoice goes in');
answer = 'New Person'; await p.click('.fp-acts button >> nth=0'); await p.click('.fp-acts button:has-text("New client")'); await wait(p, 900); ok(await title(p) === 'New Person', 'New client', await title(p)); answer = null;
await p.click('.fp-tabs [data-t=projects]'); await wait(p, 700); ok((await rows(p)).sort().join() === 'Bunk bed,House,Not in a project', 'Projects tab', await rows(p)); await p.close();
// ---- the other tools ----
for (const [path, word] of [['/cut-sheet.html', 'cut list'], ['/smart-generator.html', 'design'], ['/carpenter-pricing.html', 'quote'], ['/concierge/measure.html', 'room']]) { p = cur = await open(C, path); await p.waitForSelector('.tb-files'); await wait(p, 900); await p.click('.tb-files'); await wait(p, 900); ok(await find(p, 'zoe') === 'Zoe,TST-001 Sideboard', 'zoe from ' + word, await rows(p)); await p.fill('.fp-tools input', ''); await p.selectOption('.fp-tools select', 'client'); await p.close(); }
// ---- Home ----
p = cur = await open(C, '/concierge/profile.html'); await p.waitForSelector('#fList .ftile'); if (await p.isVisible('dialog[open]')) await p.keyboard.press('Escape'); await p.fill('#fQ', 'zoe'); ok(await p.locator('#fList .fname').innerText() === 'TST-001 Sideboard', 'Home, My files'); await p.goto(U + '/concierge/profile.html#projects'); await p.waitForSelector('#pjQ'); await p.fill('#pjQ', 'zoe'); await wait(p); ok(/Zoe/.test(await p.innerText('#pjBody .fgrid')) && await p.locator('#pjBody .fname').count() === 1, 'Home, Projects'); await shot(p, 'home'); await p.close();
// ---- admin and the directory ----
p = cur = await open(C, '/concierge/admin.html'); await p.waitForSelector('#memBody tr', { state: 'attached' }); const who = async t => { await p.evaluate(v => { const i = document.getElementById('memSearch'); i.value = v; i.dispatchEvent(new Event('input')); }, t); return p.locator('#memBody tr').evaluateAll(r => r.map(x => (x.textContent.match(/Mensah Kofi|Ebenezer|Akosua|Test \d/) || ['?'])[0]).join()); };
for (const [t, w] of [['kofi mensah', 'Mensah Kofi'], ['mk interiors', 'Mensah Kofi'], ['0244111222', 'Mensah Kofi'], ['+233 24 411 1222', 'Mensah Kofi'], ['zoe', 'Ebenezer'], ['woodcraft', 'Ebenezer'], ['owusu ansah', 'Ebenezer'], ['ebeneezer', 'Ebenezer'], ['akosua boateng', 'Akosua'], ['zzzz', '']]) { const g = await who(t); ok(g === w, 'admin: ' + t, g); } await p.close();
p = cur = await open(C, '/concierge/directory.html'); await wait(p, 1500); ok(await p.evaluate(() => !!Concierge.find), 'directory loads'); await p.close();
// ---- phone ----
p = cur = await open(await ctx(375), '/invoice-generator.html'); await p.waitForSelector('#igProjPick:visible'); await wait(p, 900); await p.click('.ig-actions button:has-text("My invoices")'); await wait(p, 900); ok(await p.evaluate(() => document.querySelector('.fp').scrollWidth <= innerWidth && [...document.querySelectorAll('.fp-row')].every(r => r.scrollWidth <= r.clientWidth + 1)), 'phone: fits'); await shot(p, 'phone');
ok(!errors.length, 'no page errors', errors); await b.close(); server.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
