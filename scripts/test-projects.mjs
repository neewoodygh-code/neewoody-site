// Projects tab (Home): the server routes, then the real pages in a browser, against a LOCAL Worker with two throwaway members.
// 1. cd concierge-api; npx wrangler d1 migrations apply concierge --local --persist-to <short folder>; add members
//    233200000001 and 233200000002 (approved founders, PIN 13579)   2. npx wrangler dev --local --port 8787 --persist-to <same>
// 3. AXE=<axe.min.js> node scripts/test-projects.mjs [picture folder]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
const API = 'http://localhost:8787/api', PORT = 8771, U = `http://localhost:${PORT}/`, out = process.argv[2];
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const root = new URL('../', import.meta.url);
createServer((q, a) => { let f = decodeURIComponent(q.url.split('?')[0]).slice(1); if (!/\.\w+$/.test(f)) f += '.html'; readFile(new URL(f, root)).then(d => { a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); a.end(d); }, () => { a.writeHead(404); a.end(); }); }).listen(PORT);
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const call = async (t, path, method = 'GET', body) => { const r = await fetch(API + path, { method, headers: { 'content-type': 'application/json', origin: 'http://localhost:' + PORT, ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: body && JSON.stringify(body) }); return { s: r.status, ...(await r.json()) }; };
const login = async phone => (await call('', '/auth/login', 'POST', { phone, pin: '13579' })).token;
const A = await login('233200000001'), B = await login('233200000002'); if (!A || !B) { console.log('Could not log in the test members'); process.exit(1); }

// ---- clean start for a rerun, then the routes ----
for (const p of (await call(A, '/projects')).projects) await call(A, '/projects/' + p.id, 'DELETE');
for (const f of (await call(A, '/files')).files) await call(A, '/files/' + f.id, 'DELETE');
for (const c of (await call(A, '/clients')).clients) await call(A, '/clients/' + c.id, 'DELETE');
for (const p of (await call(A, '/places')).places) await call(A, '/places', 'PUT', { tool: p.tool, ref: p.ref, reset: true });
const c1 = (await call(A, '/clients', 'POST', { name: 'Mensah Residence' })).client, c2 = (await call(A, '/clients', 'POST', { name: 'Owusu Flats' })).client, cb = (await call(B, '/clients', 'POST', { name: 'Not yours' })).client;
ok((await call('', '/projects')).s === 401, 'no login: refused');
const p1 = await call(A, '/projects', 'POST', { client_id: c1.id, name: 'Kitchen' }); ok(p1.s === 201 && p1.project.stage === 'enquiry', 'project made');
ok((await call(A, '/projects', 'POST', { client_id: c1.id, name: 'kitchen' })).existed, 'same name and client: the same project comes back');
ok((await call(A, '/projects', 'POST', { client_id: c2.id, name: 'Kitchen' })).s === 201, 'same name, another client: allowed');
ok((await call(A, '/projects', 'POST', { client_id: cb.id, name: 'X' })).s === 400, "another member's client: refused");
const id = p1.project.id;
ok((await call(B, '/projects/' + id, 'PUT', { stage: 'paid' })).s === 404 && (await call(B, '/projects/' + id, 'DELETE')).s === 404 && !(await call(B, '/projects')).projects.some(x => x.id === id), 'another member cannot see, change or remove it');
ok((await call(A, '/projects/' + id, 'PUT', { stage: 'nope' })).s === 400 && (await call(A, '/projects/' + id, 'PUT', { due_date: '2026-13-40' })).s === 400 && (await call(A, '/projects/' + id, 'PUT', {})).s === 400, 'bad stage, bad date and empty change: refused');
const f1 = (await call(A, '/files', 'POST', { tool: 'smart', name: 'Kitchen v1', client_id: c1.id, job: 'kitchen', data: { a: 1 } })).file, f2 = (await call(A, '/files', 'POST', { tool: 'smart', name: 'Other', client_id: c2.id, job: 'Kitchen', data: { a: 1 } })).file;
await call(A, '/places', 'PUT', { tool: 'quote', ref: 'Q1', client_id: c1.id, job: 'Kitchen' });
const at = async () => { const f = (await call(A, '/files')).files, p = (await call(A, '/places')).places; return [f.find(x => x.id === f1.id), p.find(x => x.ref === 'Q1'), f.find(x => x.id === f2.id)]; };
await call(A, '/projects/' + id, 'PUT', { name: 'Main kitchen' }); let r = await at(); ok(r[0].job === 'Main kitchen' && r[1].job === 'Main kitchen' && r[2].job === 'Kitchen', 'rename takes its own saves along and nobody else\'s');
ok((await call(A, '/projects/' + id, 'PUT', { name: 'Kitchen', client_id: c2.id })).s === 409, 'move onto an existing project: refused');
await call(A, '/projects/' + id, 'PUT', { client_id: null }); r = await at(); ok(r[0].client_id === null && r[1].client_id === null, 'move to no client'); await call(A, '/projects/' + id, 'PUT', { client_id: c1.id }); r = await at(); ok(r[0].client_id === c1.id && r[1].client_id === c1.id, 'and back');
await call(A, '/projects/' + id, 'DELETE'); r = await at(); ok(r[0].job === '' && r[0].client_id === c1.id && r[1].job === '' && r[2].job === 'Kitchen', 'remove: the saves stay, under the client');
for (const f of [f1, f2]) await call(A, '/files/' + f.id, 'DELETE'); for (const p of (await call(A, '/projects')).projects) await call(A, '/projects/' + p.id, 'DELETE'); await call(A, '/places', 'PUT', { tool: 'quote', ref: 'Q1', reset: true });

// ---- the pages ----
const mat = n => [{ id: 'm01', name: 'Boards', on: true, qty: n, unitPrice: 500, subItems: [] }];
const quote = (i, o) => ({ id: 'QT' + i, refId: 'TES-00' + i, client: 'Mensah Residence', clientId: c1.id, item: 'Kitchen', jobType: 'cabinetry', status: 'draft', createdAt: '2026-12-01T10:00:00Z', tierId: 'standard', workshopDays: 5, siteDays: 2, crew: [{ id: 'a', roleId: 'hand', count: 1, days: null }], includeOwner: true, materials: mat(10), optionals: [], addOns: {}, logistics: {}, expenditure: [], notes: '', ...o });
const quotes = [quote(1, { status: 'accepted', expenditure: [{ id: 'e', category: 'materials', amount: 4200 }, { id: 'g', category: 'labour', amount: 800 }] }), quote(2, { item: 'Wardrobe', materials: mat(4) }), quote(3, { client: 'Owusu Flats', clientId: c2.id, item: 'TV wall' })];
await call(A, '/pricing/quotes', 'PUT', { quotes });
const inv = (n, type, total, paid, cur) => ({ savedId: 'INV' + n, number: 'N' + n, docType: type, client: 'Mensah Residence', project: '', date: '2026-12-02', total, totalMax: total, savedAt: Date.now(), data: { docType: type, currency: cur || 'GH₵', paid, client: 'Mensah Residence', items: [], sections: [], savedId: 'INV' + n, number: 'N' + n } });
await call(A, '/invoices', 'PUT', { data: { v: 1, settings: { updatedAt: 1, bizName: 'Test' }, list: [inv(1, 'invoice', 20000, 14000), inv(2, 'receipt', 14000, 14000), inv(3, 'invoice', 100, 0, 'USD')], counter: 1003 } });
await call(A, '/cutsheets', 'PUT', { data: { list: [] } });
await call(A, '/files', 'POST', { tool: 'smart', name: 'Old folder design', client_id: c2.id, job: 'TV room', data: { a: 1 } });

const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), errors = [], says = [];
const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } }), p = await ctx.newPage(); p.setDefaultTimeout(8000);
p.on('pageerror', e => errors.push(p.url().slice(0, 80) + ' ' + e.message.slice(0, 200))); p.on('dialog', d => { says.push(d.message()); d.accept(); });
process.on('uncaughtException', async e => { if (out) await p.screenshot({ path: out + '/stopped.png' }).catch(() => {}); console.log('STOPPED', e.message.slice(0, 700), errors.join(' | '), says.join(' | ')); process.exit(1); });
await ctx.route(/googletagmanager|ahrefs|neewoodygh\.workers\.dev/, r => r.abort());
await ctx.addInitScript(t => { if (location.protocol === 'about:') return; localStorage.setItem('nwd-concierge-token', t); localStorage.setItem('nwd-api-override', 'http://localhost:8787/api'); localStorage.setItem('nwd-changelog-seen', '9999'); }, A);
const shot = n => out ? p.screenshot({ path: `${out}/${n}.png`, fullPage: true }) : null;
const text = () => p.locator('#pjBody').innerText().then(t => t.replace(/\u00a0/g, ' ')), msg = t => p.waitForFunction(t => document.querySelector('#pjBody .pj-msg')?.textContent.includes(t), t);
const axe = async n => { if (!process.env.AXE) return; await p.evaluate(readFileSync(process.env.AXE, 'utf8')); const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] })).violations.map(x => x.id + ': ' + x.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', '))); ok(!v.length, 'accessibility, ' + n + (v.length ? ' ' + v.join(' | ') : '')); };
const home = async h => { await p.goto('about:blank'); await p.goto(U + 'concierge/profile.html' + h); await p.waitForSelector(h.startsWith('#p') || h.startsWith('#c') ? '#pjBody .pj-msg' : '#fList .fcrumb', { state: 'attached' }); };
await home('#projects');
ok(await p.locator('#projects').isVisible() && !(await p.locator('#home').isVisible()) && await p.locator('#goNav .active').innerText().then(t => /Projects/.test(t)), 'the tab opens, and Projects is marked in the side list');
ok(/TV room/.test(await text()) && /No stage yet/.test(await text()), 'a job folder nobody set up shows as a project'); await shot('list-start');
// a client: put the loose saves in a project
await p.click('.ftile:has-text("Mensah")'); await p.waitForSelector('[data-loose]'); ok(await p.locator('[data-loose]').count() === 5, 'the client shows every save not in a project'); await shot('client');
await p.fill('#pjPhone', '0244000000'); await p.click('[data-form=client] button'); await msg('Contact saved'); ok((await p.locator('.pj-links a').first().getAttribute('href')) === 'https://wa.me/233244000000', 'phone saved, WhatsApp link right'); await axe('client');
for (const n of ['TES-001', 'Invoice N1', 'Receipt N2', 'Invoice N3']) await p.check(`[aria-label^="Choose ${n}"]`);
await p.click('[data-act=put]'); await p.fill('#mf-job', 'Main kitchen'); await p.click('.mf-go'); await msg('4 saves put in Main kitchen');
let t = await text(); const calc = await p.evaluate(([q, c]) => QuoteCalc.calcQuote(q, c), [quotes[0], (await call(A, '/pricing/config')).config]);
ok(t.includes('GH₵ ' + Math.round(calc.quotedPrice).toLocaleString('en-US')) && /AGREED PRICE|Agreed price/i.test(t), 'agreed price = the accepted quote, ' + Math.round(calc.quotedPrice));
ok(/GH₵ 14,000[\s\S]*Of GH₵ 20,000 invoiced/.test(t) && /GH₵ 6,000/.test(t) && /GH₵ 5,000/.test(t) && /1 invoice in another currency/.test(t), 'paid 14,000 of 20,000, owed 6,000, spent 5,000; the receipt and the dollar invoice not added');
await p.click('[data-stage=workshop]'); await msg('Stage saved'); await p.fill('#pjAddr', 'East Legon, Accra'); await p.fill('#pjStart', '2026-12-01'); await p.fill('#pjDue', '2026-12-10'); await p.fill('#pjNotes', 'Gate code from the client <b>'); await p.click('[data-form=project] button'); await msg('Details saved');
t = await text(); ok(/Late/.test(t), 'past its promised date: marked late'); await shot('project'); await axe('project');
const h1 = await p.evaluate(() => location.hash); await home(h1); ok(await p.inputValue('#pjNotes') === 'Gate code from the client <b>' && await p.locator('[data-stage=workshop][aria-pressed=true]').count() === 1, 'everything is there after a reload');
await p.setViewportSize({ width: 375, height: 800 }); await p.waitForTimeout(200); ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 375, 'phone: no sideways scroll'); await shot('project-phone'); await p.setViewportSize({ width: 1440, height: 1000 });
// each tool, started from the project
await p.click('[data-start=quote]'); await p.waitForURL(/carpenter-pricing/); await p.waitForSelector('button:text-is("Setup")', { timeout: 20000 }); await p.waitForTimeout(500); await p.click('button:text-is("Save")'); await p.waitForTimeout(1200); await home(h1);
t = await text(); ok(/TES-004 Main kitchen/.test(t), 'new quote: saved into the project'); ok(t.includes('GH₵ ' + Math.round(calc.quotedPrice).toLocaleString('en-US')), 'a draft does not change the agreed price');
const priced = await p.evaluate(() => [...document.querySelectorAll('.pj-sec')].find(s => /^Price/.test(s.innerText)).innerText); ok(!/Invalid/.test(await p.innerText('body')), 'no broken dates');
await p.click('.pj-sec:has(h3:text-is("Costs")) a:has-text("TES-001")'); await p.waitForSelector('button:text-is("Actual Costs")', { timeout: 20000 }); await p.waitForTimeout(500); ok(/4,200/.test(await p.innerText('#root')), 'a cost opens the quote on Actual Costs');
await p.click('button:text-is("Summary")'); await p.waitForTimeout(400); const jp = await p.innerText('#root'); const whole = Math.round(calc.quotedPrice).toLocaleString('en-US'); ok(jp.replace(/\.\d\d/g, '').includes(Math.floor(calc.quotedPrice).toLocaleString('en-US')) && priced.includes(whole), 'Job Pricing shows the same price');
await home(h1); await p.click('[data-start=invoice]'); await p.waitForURL(/invoice-generator/); await p.waitForFunction(() => typeof INV !== 'undefined' && INV.project === 'Main kitchen' && syncReady); await p.evaluate(() => saveInvoice()); await p.waitForTimeout(2500);
ok(await p.evaluate(() => !JSON.stringify(getList()).includes('fileIn') && !INV.fileIn), 'the invoice itself carries no mark'); await home(h1); ok((await p.locator('.pj-sec:has(h3:text("Invoices")) .frow').count()) === 4, 'new invoice: saved into the project');
await p.click('[data-act=invoiceQuote]'); await p.waitForURL(/invoice-generator/); await p.waitForFunction(() => typeof INV !== 'undefined' && INV.fileIn && syncReady); ok(await p.evaluate(() => finalRange().min) === Math.round(calc.quotedPrice), 'invoice the agreed price: right amount');
await home(h1); await p.click('[data-start=cutsheet]'); await p.waitForURL(/cut-sheet/); await p.waitForFunction(() => typeof U !== 'undefined' && U.proj === 'Mensah Residence, Main kitchen'); await p.waitForTimeout(800);
await p.evaluate(() => { document.getElementById('s-listname').value = U.listName = 'Carcasses'; saveCurrentList(); }); await p.waitForTimeout(3500);
await p.evaluate(() => saveCurrentList()); await p.waitForTimeout(2500);
await home(h1); ok(/Mensah Residence, Main kitchen: 1 cut list/.test(await text()), 'new cut list: saved into the project'); ok((await call(A, '/clients')).clients.length === 2, 'and no stray client was made');
await p.click('[data-start=smart]'); await p.waitForURL(/smart-generator/); await p.waitForFunction(() => /Main kitchen/.test(document.getElementById('fCur').textContent)); await p.click('[data-wlay=Lisl]'); for (const [i, v] of [['back', 5000], ['left', 4200], ['h', 2405], ['d', 600]]) await p.fill('#ws-' + i, String(v)); await p.waitForTimeout(600);
await p.evaluate(() => document.getElementById('fSave').click()); await p.waitForSelector('#mf-job');
ok(await p.inputValue('#mf-job') === 'Main kitchen' && await p.inputValue('#mf-client') === String(c1.id), 'new design: the save box is filled in'); await p.fill('#mf-name', 'Kitchen design'); await p.click('.mf-go'); await p.waitForFunction(() => /Open: Kitchen design/.test(document.getElementById('fCur').textContent));
await p.evaluate(() => { const a = document.getElementById('ack'); if (a && !a.checked) a.click(); }); const btn = p.locator('button:has-text("Price this job"):visible').first();
if (await btn.count()) { await btn.click(); await p.waitForURL(/carpenter-pricing/); await p.waitForSelector('button:text-is("Materials")', { timeout: 20000 }); await p.waitForTimeout(600); await p.click('button:text-is("Save")'); await p.waitForTimeout(1200); await home(h1); ok(/TES-005/.test(await text()), 'Price this job from that design: the quote lands in the project too'); } else ok(false, 'Price this job button not found');
await p.click('a:has-text("Kitchen design")'); await p.waitForURL(/smart-generator/); await p.waitForFunction(() => /Open: Kitchen design/.test(document.getElementById('fCur').textContent)); await p.evaluate(() => { const a = document.getElementById('ack'); if (!a.checked) a.click(); }); await p.click('button:has-text("Send to the Cut Sheet"):visible'); await p.waitForURL(/cut-sheet/); await p.waitForFunction(() => typeof U !== 'undefined' && U.proj === 'Mensah Residence, Main kitchen'); await p.waitForTimeout(800); await p.evaluate(() => saveCurrentList()); await p.waitForTimeout(3000); ok((await call(A, '/clients')).clients.length === 2, 'design to Cut Sheet: same project, no stray client');
await home(h1); t = await text(); ok(/Kitchen design/.test(t), 'the design is in the project'); ok(/Main kitchen: 2 cut lists/.test(t), 'and its cut list joins the first one'); await shot('project-full');
// take out, rename, remove
const menu = async (n, b) => { await p.click(`.frow:has(.fname:has-text("${n}")) .fmore summary`); await p.click(`.frow:has(.fname:has-text("${n}")) .fmore button:text-is("${b}")`); }, toast = t => p.waitForFunction(t => document.querySelector('.mf-toast')?.textContent.includes(t), t), inPj = async () => (await text()).split('Costs\n')[0];
await menu('Receipt N2', 'Take out of this project'); await toast('out of this project'); ok(!/Receipt N2/.test(await p.locator('.pj-sec:has(h3:text("Invoices"))').innerText()), 'take out');
await p.click('.mf-toast button'); await msg('Put back'); ok(/Receipt N2/.test(await inPj()), 'undo puts it back'); await menu('Receipt N2', 'Take out of this project'); await toast('out of this project');
await menu('Kitchen design', 'Duplicate'); await toast('Copied'); ok(/Kitchen design \(copy\)/.test(await inPj()), 'duplicate');
says.length = 0; p.removeAllListeners('dialog'); p.on('dialog', d => { says.push(d.message()); d.type() === 'prompt' ? d.accept('Island only') : d.accept(); });
await menu('Kitchen design (copy)', 'Rename'); await toast('Renamed'); ok(/Island only/.test(await inPj()), 'rename one design');
await menu('Island only', 'Delete'); await toast('1 file deleted'); ok(!/Island only/.test(await inPj()), 'delete'); await p.click('.mf-toast button'); await p.waitForFunction(() => /Island only/.test(document.getElementById('pjBody').innerText)); ok(true, 'and undo brings it back');
await p.check('[aria-label="Choose Island only"]'); await p.check('[aria-label^="Choose Invoice N3"]'); ok(/2 ticked/.test(await p.innerText('.pj-bar')), 'ticking shows the bar'); await shot('project-ticked');
await p.setViewportSize({ width: 375, height: 800 }); ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 375, 'phone with the bar: no sideways scroll'); await p.locator('#pjBody .frow:has-text("Island only") .fmore summary').click(); ok(await p.evaluate(() => { const r = document.querySelector('.fmore[open] > div').getBoundingClientRect(); return r.left >= 0 && r.right <= 375; }), 'phone: the More menu stays on the screen'); await shot('project-ticked-phone'); await p.keyboard.press('Escape'); await p.setViewportSize({ width: 1440, height: 1000 }); await axe('project, ticked');
await p.click('.pj-bar [data-do=move]'); await p.fill('#mf-job', 'Laundry'); await p.click('.mf-go'); await toast('2 saves moved to Laundry'); ok(!/Island only|Invoice N3/.test(await inPj()), 'both moved'); const places = (await call(A, '/places')).places.find(x => x.ref === 'INV3'); ok(places && places.job === 'Laundry', 'an invoice moves by its folder only');
await p.click('.mf-toast button'); await msg('Put back'); ok(/Island only/.test(await inPj()) && /Invoice N3/.test(await inPj()), 'undo brings both back');
let dl = p.waitForEvent('download'); await menu('Island only', 'Download'); const path = await (await dl).path(); let fc = p.waitForEvent('filechooser'); await p.click('[data-act=upload]'); await (await fc).setFiles({ name: 'x.nwd.json', mimeType: 'application/json', buffer: readFileSync(path) }); await toast('1 file added'); ok(await p.locator('#pjBody .fname:text-is("Island only")').count() === 2, 'download, then upload into the project');
fc = p.waitForEvent('filechooser'); await p.click('[data-act=upload]'); await (await fc).setFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await p.waitForTimeout(500); ok(says.some(s => /Not added[\s\S]*not a Neewoody file/.test(s)), 'a wrong file is refused with the reason');
await p.click('[data-act=copyAll]'); await p.fill('#mf-job', 'Second flat'); await p.click('.mf-go'); await toast('3 files copied'); ok(/Second flat/.test(await p.innerText('.pj-head')) && /Kitchen design/.test(await text()) && !/TES-001/.test(await text()), 'copy a project: designs only'); ok((await call(A, '/files')).files.filter(f => f.job === 'Second flat').length === 3, 'saved in the new project');
await home('#files'); await p.fill('#fQ', 'island'); await p.locator('#fList .fmore summary').first().click(); await p.locator('#fList [data-f=del]').first().click(); await toast('Deleted'); let nf = (await call(A, '/files')).files.length; await p.click('.mf-toast button'); await p.waitForTimeout(900); ok((await call(A, '/files')).files.length === nf + 1, 'My files: delete has Undo');
await home(h1);
await p.click('[data-act=rename]'); await p.fill('#mf-job', 'Kitchen and pantry'); await p.click('.mf-go'); await msg('Saved'); t = await text(); ok(/Kitchen and pantry/.test(t) && /Kitchen design/.test(t) && /TES-001/.test(t), 'rename keeps its saves');
await p.click('text=All projects'); await p.waitForSelector('#pjQ'); await p.fill('#pjQ', 'pantry'); ok(await p.locator('.pj-row').count() === 1 && await p.evaluate(() => document.activeElement.id) === 'pjQ', 'search'); await p.fill('#pjQ', ''); await shot('list'); await axe('list');
await p.click('.pj-row:has-text("TV room")'); await p.waitForSelector('.pj-steps'); await p.click('[data-stage=paid]'); await msg('Stage saved'); ok(/^#project=\d+$/.test(await p.evaluate(() => location.hash)), 'first change on an old folder makes its record'); await p.click('text=All projects'); await p.waitForSelector('#pjQ'); ok(await p.locator('.pj-row:has-text("TV room")').count() === 0, 'paid projects leave the open list'); await p.selectOption('#pjStage', 'paid'); ok(await p.locator('.pj-row:has-text("TV room")').count() === 1, 'and are under Paid');
await home(h1); await p.click('[data-act=remove]'); await msg('Project removed'); ok(await p.locator('[data-loose]').count() >= 8 && (await call(A, '/pricing/quotes')).quotes.length === 5, 'remove: every save is back under the client');
await home('#files'); ok(await p.locator('#home').isVisible(), 'My files still opens'); await home('#profile'.replace('#profile', '')); await p.click('#tab-home'); await p.keyboard.press('ArrowRight'); ok(await p.locator('#projects').isVisible(), 'arrow keys move between tabs');
ok(!errors.length, 'no page errors ' + errors.join(' | ')); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); console.log('dialogs:', [...new Set(says)].map(s => s.slice(0, 110).replace(/\n/g, ' ')).join(' || ')); await b.close(); process.exit(bad ? 1 : 0);
