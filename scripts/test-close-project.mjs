// Closing a project and its profit (2027-01-02): the server rules, then the real page, against a LOCAL Worker (set up as in
// test-projects.mjs, plus member 233200000008, PIN 13579). Can run beside the others. The expected figures were worked out by hand.
// AXE=<axe.min.js> node scripts/test-close-project.mjs [picture folder]
import { createRequire } from 'node:module';
import { offline } from './test-net.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises'; import { readFileSync } from 'node:fs';
const API = 'http://localhost:8787/api', PORT = 8785, U = `http://localhost:${PORT}`, out = process.argv[2];
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
createServer((q, a) => { const f = decodeURIComponent(q.url.split('?')[0]); readFile(new URL('..' + f, import.meta.url)).then(d => { a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); a.end(d); }, () => { a.writeHead(404); a.end(); }); }).listen(PORT);
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c || x === undefined ? '' : ' >> ' + JSON.stringify(x).slice(0, 600))); };
let T = ''; const call = async (path, method = 'GET', body) => { const r = await fetch(API + path, { method, headers: { 'content-type': 'application/json', origin: U, ...(T ? { authorization: 'Bearer ' + T } : {}) }, body: body && JSON.stringify(body) }); return { s: r.status, ...(await r.json().catch(() => ({}))) }; };
T = (await call('/auth/login', 'POST', { phone: '233200000008', pin: '13579' })).token; if (!T) { console.log('Could not log in the test member'); process.exit(1); }
for (const k of ['materials', 'projects', 'files', 'clients']) for (const x of (await call('/' + k))[k]) await call(`/${k}/${x.id}`, 'DELETE');
for (const x of (await call('/places')).places) await call('/places', 'PUT', { tool: x.tool, ref: x.ref, reset: true });

// ---- the job ---- 10 days planned: overhead 100 a day, 2 hands at 100, you at 300, materials 5000, transport 500 = 11,500; x1.5 = 17,250
const cfg = { billableDays: 20, ownerRate: 300, labourRates: { supervisor: 200, lead: 150, hand: 100, trainee: 50 }, tierMults: { standard: 1.5 }, running: [{ id: 'r', name: 'Rent', amount: 2000 }], capital: [] };
const quote = { id: 'K1', refId: 'T-1', client: 'Ama Test', item: 'Kitchen', jobType: 'cabinetry', status: 'accepted', tierId: 'standard', workshopDays: 6, siteDays: 4, crew: [{ id: 'c', roleId: 'hand', count: 2, days: null }], includeOwner: true, materials: [{ id: 'm', name: 'Boards', on: true, qty: 10, unitPrice: 500, subItems: [] }], optionals: [], addOns: {}, logistics: { primary: 500 }, expenditure: [{ id: 'e1', category: 'labour', amount: 400, date: '2026-12-01', desc: 'x' }, { id: 'e2', category: 'logistics', amount: 200, date: '2026-12-01', desc: 'y' }], createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', notes: '' };
await call('/pricing/config', 'PUT', { config: cfg }); await call('/pricing/quotes', 'PUT', { quotes: [quote] });
const inv = total => call('/invoices', 'PUT', { data: { v: 1, settings: { updatedAt: 1 }, counter: 2, list: [{ savedId: 'V1', number: 'V-1', docType: 'invoice', client: 'Ama Test', project: 'Kitchen', date: '2026-12-02', total, totalMax: total, savedAt: Date.now(), data: { docType: 'invoice', currency: 'GH₵', paid: 10000, client: 'Ama Test', project: 'Kitchen', items: [], sections: [] } }] } });
await inv(18000);
const cl = (await call('/clients', 'POST', { name: 'Ama Test' })).client, at = { client_id: cl.id, job: 'Kitchen' };
const pr = (await call('/projects', 'POST', { client_id: cl.id, name: 'Kitchen', stage: 'workshop' })).project, other = (await call('/projects', 'POST', { client_id: cl.id, name: 'Shelf', stage: 'installed' })).project;
for (const x of [['quote', 'K1'], ['invoice', 'V1']]) await call('/places', 'PUT', { tool: x[0], ref: x[1], ...at });
await call('/materials', 'POST', { ...at, kind: 'buy', name: 'Boards', qty: 10, amount: 4800 }); await call('/materials', 'POST', { ...at, kind: 'buy', name: 'Glue', qty: 1 });

// ---- server ----
const P = '/projects/' + pr.id, rec = async () => (await call('/projects')).projects.find(x => x.id === pr.id);
ok(pr.closed_on === '' && pr.close_data === '', 'a new project is open');
ok((await call(P, 'PUT', { closed_on: '2026-12-30' })).s === 400, 'refused: closed without figures');
for (const [w, o] of [['a negative price', { price: -1 }], ['words for a number', { price: 'ten' }], ['no price', { days: 2 }], ['a list', []], ['bad labour', { price: 1, crew: { hand: 5 } }], ['a negative cost inside', { price: 1, entered: { labour: -4 } }]]) ok((await call(P, 'PUT', { closed_on: '2026-12-30', close: o })).s === 400, 'refused: ' + w);
ok((await call(P, 'PUT', { closed_on: 'soon', close: { price: 1 } })).s === 400, 'refused: a date that is not one'); ok((await rec()).closed_on === '', 'nothing was stored by those');

// ---- the page ----
const b = await chromium.launch(), errors = [], says = [], c = await b.newContext({ viewport: { width: 1440, height: 1000 } }); await offline(c);
await c.addInitScript(t => { if (location.protocol === 'about:') return; localStorage.setItem('nwd-concierge-token', t); localStorage.setItem('nwd-api-override', 'http://localhost:8787/api'); localStorage.setItem('nwd-changelog-seen', '9999'); }, T);
const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { says.push(d.message()); d.accept(); });
const shot = (n, full) => out ? p.screenshot({ path: `${out}/close-${n}.png`, fullPage: !!full }) : null, txt = s => p.innerText(s).then(t => t.replace(/\u00a0/g, ' ').replace(/\s+/g, ' '));
process.on('uncaughtException', async e => { await shot('stopped').catch(() => {}); console.log('STOPPED', e.stack.slice(0, 600), errors.join(' | '), says.join(' | ')); process.exit(1); });
const axe = async (n, s) => { if (!process.env.AXE) return; await p.evaluate(readFileSync(process.env.AXE, 'utf8')); const v = await p.evaluate(async s => (await axe.run(s, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] })).violations.map(x => x.id + ': ' + x.nodes[0].html.slice(0, 140)), s); ok(!v.length, 'accessibility: ' + n, v); };
const go = async h => { await p.goto('about:blank'); await p.goto(U + '/concierge/profile.html' + h); await p.waitForSelector('#pjBody h2'); }, toast = async () => { await p.waitForFunction(() => !document.querySelector('#pjBody[aria-busy]')); await p.waitForTimeout(250); }, undo = async () => { await p.getByRole('button', { name: 'Undo' }).last().click(); await toast(); };
await go('#project=' + pr.id); await p.click('[data-cl=close]'); await p.waitForSelector('.cl-dlg'); await shot('form');
ok(await p.inputValue('#cl-price') === '18000' && /Agreed GH₵ 17,250, invoiced GH₵ 18,000/.test(await txt('#cl-price-h')), 'the price is filled in, agreed and invoiced shown', await txt('#cl-price-h'));
const form = await txt('.cl-dlg'); ok(/1 purchase has no price yet/.test(form), 'says a purchase has no price'); ok(/GH₵ 4,800 already entered/.test(form) && /GH₵ 400 already entered on the quote/.test(form) && /GH₵ 200 already entered on the quote/.test(form), 'shows what is already entered');
ok(/GH₵ 100 a day, 20 days planned/.test(await txt('#cl-c-hand-h')) && /10 days planned/.test(await txt('#cl-c-owner-h')) && /GH₵ 100 a day in your Settings. 10 days planned/.test(await txt('#cl-days-h')), 'planned days beside each box', form);
for (const [k, v] of Object.entries({ 'c-hand': 24, 'c-owner': 12, job: 500, tr: 450, ot: 150, days: 12 })) await p.fill('#cl-' + k, String(v)); await p.fill('#cl-note', 'Security <b>');
ok(/Profit GH₵ 4,300 Costs GH₵ 13,700, planned GH₵ 11,500/.test(await txt('.cl-live')), 'the profit is worked out as you type', await txt('.cl-live')); await axe('form', '.cl-dlg');
await p.click('.cl-dlg .mf-go'); await p.waitForSelector('.cl-v'); await toast(); await shot('result', true); await axe('closed project', '#pjBody');
ok(await txt('.cl-v') === 'This job made GH₵ 4,300, 24% of the price. That is GH₵ 1,450 less than planned.', 'the result in words', await txt('.cl-v'));
const rows = (await p.locator('.cl-t tbody tr').allInnerTexts()).map(t => t.replace(/\s+/g, ' ').trim());
ok(rows.join('|') === 'Price 17,250 18,000 750 more|Labour 5,000 6,900 1,900 over|Materials 5,000 4,800 200 under|Transport 500 650 150 over|Running costs 1,000 1,200 200 over|Other 0 150 150 over|Total cost 11,500 13,700 2,200 over|Profit 5,750 4,300 1,450 less', 'every line against the quote', rows);
ok(/Your own pay, GH₵ 3,600/.test(await txt('.cl-r')) && /GH₵ 8,000 is still owed/.test(await txt('.cl-r')) && /Security <b>/.test(await txt('.cl-r')), 'own pay, money owed and the note'); ok(/GH₵ 4,300 Profit/.test(await txt('.pj-money')), 'Profit in the money boxes');
ok((await rec()).stage === 'workshop', 'the stage is left alone');
await p.setViewportSize({ width: 375, height: 800 }); ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 375, 'phone: no sideways scroll'); await p.locator('#pjCosts').scrollIntoViewIfNeeded(); await shot('phone');
await p.click('[data-cl=edit]'); await p.waitForSelector('.cl-dlg'); ok(await p.evaluate(() => { const d = document.querySelector('.cl-dlg'); return d.scrollWidth <= d.clientWidth && d.getBoundingClientRect().right <= 375; }), 'phone: the form fits'); await shot('phone-form'); ok(await p.inputValue('#cl-c-hand') === '24' && await p.inputValue('#cl-note') === 'Security <b>', 'the answers come back to change'); await p.click('.cl-dlg .mf-acts button[type=button]'); await p.setViewportSize({ width: 1440, height: 1000 });
// rates change later: a closed job does not move, and days already counted keep their rate
await call('/pricing/config', 'PUT', { config: { ...cfg, ownerRate: 900, labourRates: { ...cfg.labourRates, hand: 500 }, running: [{ id: 'r', name: 'Rent', amount: 9000 }] } }); await go('#project=' + pr.id); ok(/made GH₵ 4,300/.test(await txt('.cl-v')) && await p.locator('#pjCosts .pj-hint').count() === 0, 'new rates do not change a closed job');
await p.click('[data-cl=edit]'); ok(/Profit GH₵ 4,300/.test(await txt('.cl-live')), 'nor when its figures are opened again', await txt('.cl-live')); await p.click('.cl-dlg .mf-acts button[type=button]'); await call('/pricing/config', 'PUT', { config: cfg });
// a cost and a bigger invoice after closing
await call('/materials', 'POST', { ...at, kind: 'buy', name: 'Handles', qty: 4, amount: 300 }); await inv(18500); await go('#project=' + pr.id);
ok(/have changed since you closed it/.test(await txt('#pjCosts')) && /made GH₵ 4,300/.test(await txt('.cl-v')), 'later changes are pointed out, the result is not changed by itself'); await p.click('#pjCosts .pj-hint [data-cl]'); ok(await p.inputValue('#cl-price') === '18500' && /Profit GH₵ 4,500/.test(await txt('.cl-live')), 'Check and update brings them in', await txt('.cl-live'));
await p.click('.cl-dlg .mf-go'); await p.waitForFunction(() => /4,500/.test(document.querySelector('.cl-v').innerText)); await toast(); ok(await p.locator('#pjCosts .pj-hint').count() === 0, 'and the notice goes'); await undo(); ok(/made GH₵ 4,300/.test(await txt('.cl-v')), 'Undo puts the old figures back');
// list, join, remove with Undo, reopen
await p.evaluate(() => { location.hash = '#projects'; }); await p.waitForSelector('.pj-item'); ok(/Closed, profit GH₵ 4,300/.test(await txt('.pj-list')), 'the list shows the profit', await txt('.pj-list'));
await p.evaluate(() => { location.hash = ''; }); await go('#project=' + other.id); ok(/Finished\? Close the project/.test(await txt('#pjCosts')), 'an installed job is invited to close');
await go('#project=' + pr.id); await p.click('[data-act=remove]'); await toast(); ok(/closing figures are deleted/.test(says.at(-1)) && !(await rec()), 'removing says the closing figures go', says.at(-1)); await undo(); const back = (await call('/projects')).projects.find(x => x.name === 'Kitchen'); ok(back && back.closed_on && JSON.parse(back.close_data).crew.hand[0] === 24, 'Undo brings the closed project back whole', back);
await go('#project=' + back.id); await p.click('[data-cl=reopen]'); await p.waitForSelector('[data-cl=close]'); await toast(); ok(/Spent so far/.test(await txt('.pj-money')) && await p.locator('.cl-v').count() === 0, 'Reopen'); await p.click('[data-cl=close]'); ok(await p.inputValue('#cl-c-owner') === '12', 'the answers are kept for closing again'); await p.click('.cl-dlg .mf-acts button[type=button]'); await undo(); ok(/made GH₵ 4,300/.test(await txt('.cl-v')), 'Undo closes it again');
// a loss, and a job with no quote
await go('#project=' + other.id); await p.click('[data-cl=close]'); ok(/Enter the final price/.test(await txt('.cl-live')), 'no quote, no invoice: asks for the price'); await p.fill('#cl-price', '1000'); ok(/No labour or materials are counted/.test(await txt('.cl-live')), 'warns when labour and materials are empty'); await p.fill('#cl-tr', '1400'); await p.click('.cl-dlg .mf-go'); await p.waitForSelector('.cl-v'); ok(await txt('.cl-v') === 'This job lost GH₵ 400.' && /no plan to compare/.test(await txt('.cl-r')) && /GH₵ 400 Loss/.test(await txt('.pj-money')), 'a loss is called a loss', await txt('.cl-r')); await toast(); await undo(); ok((await call('/projects')).projects.find(x => x.id === other.id).close_data === '', 'Undo of a first closing leaves nothing behind');
// closing must not go by figures that did not load
await c.route('**/api/materials', r => r.abort()); await go('#project=' + other.id); await p.click('[data-cl=close]'); await toast(); ok(/could not be loaded/.test(says.at(-1)) && await p.locator('.cl-dlg').count() === 0, 'refuses to close when costs did not load', says.at(-1));
ok(!errors.length, 'no page errors', errors); await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
