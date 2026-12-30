// The project page: stage suggestion, Add a client, one line per cut list, Invoiced box. Stand-in server, no Worker needed.
// AXE=<axe.min.js> node scripts/test-project-page.mjs [picture folder]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFile } from 'node:fs/promises'; import { readFileSync } from 'node:fs';
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); }, out = process.argv[2];
const token = Buffer.from('233200000009.' + (Date.now() + 9e6)).toString('base64') + '.x', b = await chromium.launch(), errors = [];
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const D = { U: { code: 'Oak' }, parts: [{ id: 'p1', name: 'Side', L: 700, W: 500, qty: 1, code: '' }], ebState: {}, seq: 2 };
let db; const fresh = o => db = { projects: [{ id: 1, client_id: null, name: 'Beds job', stage: 'enquiry' }], clients: [], places: [['cutsheet', 'g1'], ['invoice', 'i1']].map(x => ({ tool: x[0], ref: x[1], client_id: null, job: 'Beds job' })), quotes: [], log: [],
  invoices: [{ savedId: 'i1', number: 'T-1', docType: 'invoice', client: 'Ama Boateng\nOsu', project: 'Beds', total: 37000, savedAt: 1.79e12, data: { docType: 'invoice', currency: 'GH₵', paid: 0 } }],
  groups: [{ id: 'g1', name: 'Beds job', updatedAt: 1.79e12, lists: [{ id: 'a', name: 'Bed', savedAt: 1.78e12, data: D }, { id: 'b', name: 'Bunk <bed>', savedAt: 1.79e12, data: D }] }], ...o };
const c = await b.newContext({ viewport: { width: 1440, height: 1000 } }), H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const low = s => String(s).toLowerCase(), same = (r, p) => (r.client_id || null) === (p.client_id || null) && low(r.job) === low(p.name);
await c.route('**/*', async r => { const q = r.request(), u = new URL(q.url()), m = q.method();
  if (u.pathname.startsWith('/api/')) { const p = u.pathname.slice(4), body = q.postData() ? JSON.parse(q.postData()) : {}; let j = {};
    if (m === 'OPTIONS') return r.fulfill({ headers: H, status: 204 }); if (m !== 'GET') db.log.push(m + ' ' + p + ' ' + q.postData());
    if (p === '/me') j = { member: { phone: '233200000009', name: 'Kofi', role: 'member', status: 'approved', is_founder: 1 } };
    else if (p === '/clients') { if (m === 'POST') { const x = { id: db.clients.length + 5, name: body.name }; db.clients.push(x); j = { client: x }; } else j = { clients: db.clients }; }
    else if (p === '/projects') { if (m === 'POST') { const x = { id: db.projects.length + 1, stage: 'enquiry', ...body }; db.projects.push(x); j = { project: x }; } else j = { projects: db.projects }; }
    else if (/^\/projects\/\d+$/.test(p)) { const x = db.projects.find(y => y.id === +p.slice(10)), mine = db.places.filter(y => same(y, x)); Object.assign(x, body); mine.forEach(y => { y.client_id = x.client_id; y.job = x.name; }); j = { project: x }; }   // as updateProject on the server: its saves move with it
    else j = { files: [], cutlists: [], places: db.places, quotes: db.quotes, jobs: [], notifications: [], config: null, settings: null, data: p === '/invoices' ? { v: 1, list: db.invoices, settings: null } : p === '/cutsheets' ? { v: 2, list: db.groups } : null };
    return r.fulfill({ headers: H, json: j }); }
  if (u.hostname !== 'x.test') return r.abort(); try { r.fulfill({ body: await readFile(new URL('..' + u.pathname, import.meta.url)), contentType: TYPE[u.pathname.split('.').pop()] }); } catch { r.fulfill({ status: 404 }); } });
await c.addInitScript(t => { if (location.protocol === 'about:') return; localStorage.setItem('nwd-concierge-token', t); localStorage.setItem('nwd-api-override', 'http://x.test/api'); localStorage.setItem('nwd-changelog-seen', '9999'); }, token);
const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept());
const go = async h => { await p.goto('about:blank'); await p.goto('http://x.test/concierge/profile.html' + h); await p.waitForSelector('#pjBody h2'); }, txt = s => p.innerText(s).then(t => t.replace(/\u00a0/g, ' '));
const shot = n => out ? p.screenshot({ path: `${out}/${n}.png` }) : null, axe = async n => { if (!process.env.AXE) return; await p.evaluate(readFileSync(process.env.AXE, 'utf8')); const v = await p.evaluate(async () => (await axe.run('#pjBody', { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] })).violations.map(x => x.id + ': ' + x.nodes[0].html.slice(0, 120))); ok(!v.length, 'accessibility: ' + n, v); };
process.on('uncaughtException', async e => { await shot('stopped'); console.log('STOPPED', e.message.slice(0, 500), errors.join(' | ')); process.exit(1); });

fresh(); await go('#project=1'); await shot('page'); await axe('project page');
ok(/^GH₵ 37,000\s+Invoiced\s+1 invoice, no quote/.test(await txt('.pj-money .htile')), 'first box: Invoiced', await txt('.pj-money .htile'));
ok((await p.locator('.pj-cuts a').allInnerTexts()).join() === 'Bunk <bed>,Bed', 'each cut list has its own line, newest first'); const link = await p.getAttribute('.pj-cuts li:nth-child(2) a', 'href');
ok(/has an invoice/.test(await txt('.pj-hint')) && !db.log.some(x => /^\w+ \/(projects|places)/.test(x)) && await p.getAttribute('[data-stage=enquiry]', 'aria-pressed') === 'true', 'suggests Approved, changes nothing by itself');
await p.click('.pj-hint [data-stage]'); await p.waitForSelector('.pj-steps [data-stage=approved][aria-pressed=true]'); ok(db.projects[0].stage === 'approved' && await p.locator('.pj-hint').count() === 0, 'one press moves it');
await p.click('[data-act=addClient]'); ok(await p.inputValue('#mf-new') === 'Ama Boateng' && await p.isVisible('#mf-new'), 'Add a client: the name on the invoice is filled in'); await shot('client'); await p.click('.mf-go'); await p.waitForSelector('.pj-head:not(:has([data-act=addClient]))');
ok(db.projects[0].client_id === 5 && db.places.every(x => x.client_id === 5) && await p.locator('.pj-cuts a').count() === 2 && /Ama Boateng/.test(await txt('.fcrumb')) && /GH₵ 37,000/.test(await txt('.pj-money')), 'the client is set and everything came along');
await p.setViewportSize({ width: 375, height: 800 }); ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 375, 'phone: no sideways scroll');
fresh({ projects: [], clients: [{ id: 5, name: 'ama boateng' }] }); db.places.forEach(x => x.client_id = null); await go('#projects'); await p.click('.pj-item a'); await p.waitForSelector('.pj-steps, .fwarn').catch(() => {});
ok(await p.locator('[data-act=addClient]').count() === 1, 'a folder with no record and no client opens', await txt('#pjBody'));
await p.click('[data-act=hintOff]'); ok(await p.locator('.pj-hint').count() === 0, 'Not now hides the suggestion'); await shot('phone'); await go(new URL(p.url()).hash); ok(await p.locator('.pj-hint').count() === 0, 'and it stays hidden');
await p.click('[data-act=addClient]'); ok(await p.inputValue('#mf-client') === '5', 'a client you already have is chosen'); await p.click('.mf-go'); await p.waitForSelector('.pj-head:not(:has([data-act=addClient]))'); ok(db.projects.length === 1 && db.places.every(x => x.client_id === 5) && await p.locator('.pj-cuts a').count() === 2, 'a folder with no record: its saves come along too', db.log);
const Q = s => [{ id: 'q1', refId: 'T-9', client: 'Ama', item: 'Bed', status: s, jobType: 'cabinetry', tierId: 'standard', workshopDays: 1, siteDays: 0, crew: [], materials: [{ id: 'm', name: 'B', on: true, qty: 1, unitPrice: 100, subItems: [] }] }], pl = [{ tool: 'quote', ref: 'q1', client_id: null, job: 'Beds job' }], hint = () => p.locator('.pj-hint').count().then(n => n ? txt('.pj-hint') : '');
fresh({ quotes: Q('draft'), places: pl }); await go('#project=1'); ok(await hint() === '' && /Quoted/.test(await txt('.pj-money')), 'a draft quote suggests nothing');
fresh({ quotes: Q('sent'), places: pl }); await go('#project=1'); ok(/Move it to Quoted/i.test(await hint()), 'a sent quote: Quoted'); fresh({ quotes: Q('accepted'), places: pl }); await go('#project=1'); ok(/Move it to Approved/i.test(await hint()) && /Agreed price/.test(await txt('.pj-money')), 'an accepted quote: Approved');
fresh(); db.projects[0].stage = 'workshop'; await go('#project=1'); ok(await hint() === '', 'never suggests going back'); db.projects[0].stage = 'lost'; await go('#project=1'); ok(await hint() === '', 'nor on a job that did not go ahead');
db.projects[0].stage = 'installed'; await go('#project=1'); ok(await hint() === '', 'installed, money still owed: nothing'); db.invoices[0].data.paid = 37000; await go('#project=1'); ok(/Move it to Paid/i.test(await hint()), 'installed and paid in full: Paid');
await p.goto('http://x.test' + link); await p.waitForFunction(() => window.U && U.listName === 'Bed').catch(() => {}); ok(await p.evaluate(() => U.listName) === 'Bed', 'the link opens that exact cut list', await p.evaluate(() => U.listName));
ok(!errors.length, 'no page errors', errors); await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
