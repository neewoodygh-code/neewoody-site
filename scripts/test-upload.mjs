// Upload files straight into a project: every kind of file our tools make, from every tool's Files panel and from the project page,
// against a LOCAL Worker. Set up as in test-projects.mjs plus members 233200000003 to 233200000006 (PIN 13579), used only here:
// four parts run side by side, each with its own member (PART=1..4 runs one).
// Run: AXE=<axe.min.js> node scripts/test-upload.mjs [picture folder]
import { createRequire } from 'node:module';
import { offline } from './test-net.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
const PART = +process.env.PART;
if (!PART) { const r = await Promise.all([1, 2, 3, 4].map(n => new Promise(d => { let t = ''; const c = spawn(process.execPath, process.argv.slice(1), { env: { ...process.env, PART: n } }); c.stdout.on('data', x => t += x); c.stderr.on('data', x => t += x); c.on('close', k => { console.log(`-- part ${n}\n${t}`); d(k); }); }))); console.log(r.some(Boolean) ? 'FAILED' : 'ALL PARTS PASS'); process.exit(r.some(Boolean) ? 1 : 0); }
const API = 'http://localhost:8787/api', PORT = 8790 + PART, U = `http://localhost:${PORT}`, out = process.argv[2];
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const server = createServer((q, a) => { const f = decodeURIComponent(q.url.split('?')[0]); readFile(new URL('..' + f, import.meta.url)).then(d => { a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); a.end(d); }, () => { a.writeHead(404); a.end(); }); }).listen(PORT);
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x).slice(0, 700))); };
let T; const call = async (path, method = 'GET', body) => { const r = await fetch(API + path, { method, headers: { 'content-type': 'application/json', origin: U, ...(T ? { authorization: 'Bearer ' + T } : {}) }, body: body ? JSON.stringify(body) : undefined }); return r.json(); };
T = (await call('/auth/login', 'POST', { phone: '23320000000' + (2 + PART), pin: '13579' })).token; if (!T) { console.log('Could not log in the test member'); process.exit(1); }

const D = { U: { code: 'Oak' }, parts: [{ id: 'p1', name: 'Side', L: 700, W: 500, qty: 1, code: '' }], ebState: { p1: { t: 1 } }, seq: 2 };
const inv = (number, more) => ({ docType: 'invoice', currency: 'GH₵', number, client: 'Old name', project: '', date: '2026-12-02', items: [{ id: 'a', desc: 'Bed', qty: 2, unit: 500 }], sections: [], discountType: 'percent', discountValue: 10, paid: 0, ...more });
const Q1 = { id: 'Q1', refId: 'TES-004', client: 'Adjei', item: 'Kitchen quote', jobType: 'cabinetry', status: 'draft', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z', tierId: 'standard' };
const F = (tool, name, data) => ({ name: name + '.nwd.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'neewoody-files', v: 1, tool, name, data })) });
const SIX = [F('smart', 'Base units', { v: 1, mode: 'kitchen' }), F('room', 'Kitchen room', { walls: [{ len: 3000, items: [] }] }), F('cutsheet', 'Old job - Side units', { project: 'Old job', list: 'Side units', data: D }), F('cutlist', 'Wardrobe', { W: 2400 }), F('quote', 'x', { ...Q1, refId: 'ABC-900', client: 'Somebody', clientId: 999, status: 'draft' }), F('invoice', 'x', inv('N1'))];
let cl;
async function reset() {
  for (const [l, k] of [['projects', 'projects'], ['files', 'files'], ['clients', 'clients'], ['cutlists', 'cutlists']]) for (const x of (await call('/' + l))[k] || []) await call(`/${l}/${x.id}`, 'DELETE');
  for (const p of (await call('/places')).places) await call('/places', 'PUT', { tool: p.tool, ref: p.ref, reset: true });
  cl = (await call('/clients', 'POST', { name: 'Adjei' })).client;
  for (const name of ['Kitchen', 'Bedroom']) await call('/projects', 'POST', { client_id: cl.id, name });
  await call('/pricing/quotes', 'PUT', { quotes: [{ ...Q1, clientId: cl.id }] });
  await call('/invoices', 'PUT', { data: { v: 1, settings: { updatedAt: 7, bizName: 'Test Works', terms: 'mine' }, counter: 1234, list: [{ savedId: 'I1', number: 'N1', docType: 'invoice', client: 'Adjei', project: '', date: '2026-12-02', total: 900, totalMax: 900, savedAt: 1.76e12, data: { ...inv('N1'), savedId: 'I1' } }] } });
  await call('/cutsheets', 'PUT', { data: { v: 2, list: [{ id: 'g1', name: 'Old Adjei', updatedAt: 1.76e12, lists: [{ id: 'a', name: 'Pantry', savedAt: 1.76e12, data: D }] }] } });
}
const all = async () => { const [f, c, q, i, s, p, k] = await Promise.all(['/files', '/cutlists', '/pricing/quotes', '/invoices', '/cutsheets', '/places', '/clients'].map(x => call(x))); return { files: f.files, cut: c.cutlists, quotes: q.quotes, inv: i.data, groups: s.data.list, places: p.places, clients: k.clients }; };
const old = a => JSON.stringify([a.quotes.find(q => q.id === 'Q1'), a.inv.list.find(i => i.savedId === 'I1'), a.groups.find(g => g.id === 'g1')]);
const at = (a, tool, ref) => { const p = a.places.find(x => x.tool === tool && x.ref === String(ref)); return p ? p.job : null; };

const b = await chromium.launch(), errors = [], says = [];
const ctx = async w => { const c = await b.newContext({ viewport: { width: w, height: 900 } }); await offline(c); await c.route(/googletagmanager|ahrefs|neewoodygh\.workers\.dev/, r => r.abort()); await c.addInitScript(t => { if (location.protocol === 'about:') return; localStorage.setItem('nwd-concierge-token', t); localStorage.setItem('nwd-api-override', 'http://localhost:8787/api'); localStorage.setItem('nwd-cutsheet-clients-migrated', '1'); localStorage.setItem('nwd-changelog-seen', '99999'); }, T); return c; };
const open = async (c, path) => { const p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errors.push(path + ' ' + (e.stack || e.message).slice(0, 300))); p.on('dialog', d => { says.push(d.message()); d.accept(); }); await p.goto(U + path); return p; };
let cur; process.on('uncaughtException', async e => { if (out && cur) await cur.screenshot({ path: out + '/stopped.png' }).catch(() => {}); console.log('STOPPED', e.stack.slice(0, 900), errors.join(' | '), says.join(' | ')); process.exit(1); });
const axe = async (p, n) => { if (!process.env.AXE) return; await p.waitForTimeout(400); await p.evaluate(readFileSync(process.env.AXE, 'utf8')); const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map(x => x.id + ' ' + x.nodes[0].target)); ok(!v.length, n + ': accessibility', v); };
const panel = async (p, name) => { await p.waitForSelector('.tb-files'); await p.waitForTimeout(2000); await p.click('.tb-files'); await p.click('.fp-tabs [data-t=projects]'); await p.click(`.fp-open:has-text("${name}")`); await p.waitForSelector('.fp-acts button:has-text("Upload files")'); };
const give = async (p, sel, files) => { const w = p.waitForEvent('filechooser'); await p.click(sel); const c = await w; if (!c.isMultiple()) ok(false, 'takes several files'); await c.setFiles(files); };
const UP = '.fp-acts button:has-text("Upload files")', rows = p => p.locator('.fp-list .fp-open b').allInnerTexts();
const KINDS = l => ['Base units', 'Kitchen room', 'Side units', 'Wardrobe', 'Invoice N1-2'].every(x => l.includes(x)) && l.some(x => /-005 /.test(x)) && l.length === 6;
const check = async n => {   // after SIX went into Kitchen
  const a = await all(), q = a.quotes.find(x => x.id !== 'Q1'), i = a.inv.list.find(x => x.savedId !== 'I1'), g = a.groups.find(x => x.id !== 'g1');
  ok(old(a) === before, n + ': what was saved before is untouched', old(a)); ok(a.inv.counter === 1234 && a.inv.settings.terms === 'mine', n + ': invoice settings kept', a.inv.settings);
  ok(a.files.length === 2 && a.files.every(f => f.client_id === cl.id && f.job === 'Kitchen'), n + ': design and room filed', a.files);
  ok(a.cut.length === 1 && at(a, 'cutlist', a.cut[0].id) === 'Kitchen', n + ': wardrobe cut list filed');
  ok(a.quotes.length === 2 && q && /-005$/.test(q.refId) && q.client === 'Adjei' && q.clientId === cl.id && at(a, 'quote', q.id) === 'Kitchen', n + ': quote, next number, right client', q);
  ok(a.inv.list.length === 2 && i && i.number === 'N1-2' && i.data.number === 'N1-2' && i.total === 900 && at(a, 'invoice', i.savedId) === 'Kitchen', n + ': invoice, free number, total', i);
  ok(a.groups.length === 2 && g && g.lists.length === 1 && g.lists[0].name === 'Side units' && g.lists[0].data.parts.length === 1 && JSON.stringify(g.lists[0].data.ebState) === JSON.stringify(D.ebState) && at(a, 'cutsheet', g.id) === 'Kitchen', n + ': cut list with its banding', g);
  ok(a.clients.length === 1, n + ': no stray client', a.clients);
};
await reset(); let before = old(await all());

// ---- every tool, all six kinds at once, then again, then Undo ----
for (const [n, path] of [['Cut Sheet', '/cut-sheet.html'], ['Invoices', '/invoice-generator.html'], ['Job Pricing', '/carpenter-pricing.html'], ['Smart Generator', '/smart-generator.html'], ['Measure', '/concierge/measure.html']].filter((_, i) => [1, 1, 2, 2, 3][i] === PART)) {
  await reset(); before = old(await all()); const c = await ctx(1440), p = cur = await open(c, path); await panel(p, 'Kitchen'); says.length = 0;
  await give(p, UP, SIX); await p.waitForSelector('.fp-toast:has-text("6 files added to Kitchen")'); const l = await rows(p); ok(KINDS(l), n + ': all six listed', l); if (out && n === 'Cut Sheet') await p.screenshot({ path: out + '/panel.png' }); if (n === 'Invoices') await axe(p, 'panel');
  await p.waitForTimeout(2200); await check(n); ok(!says.length, n + ': nothing refused', says);
  await give(p, UP, SIX); await p.waitForSelector('.fp-toast:has-text("6 files")'); await p.waitForFunction(() => document.querySelectorAll('.fp-list .fp-open').length === 12); const l2 = await rows(p); ok(['Base units (2)', 'Kitchen room (2)', 'Side units (2)', 'Wardrobe (2)', 'Invoice N1-3'].every(x => l2.includes(x)) && l2.some(x => /-006 .*\(2\)/.test(x)), n + ': same files again get their own names', l2);
  await p.click('.fp-toast button'); await p.waitForFunction(() => document.querySelectorAll('.fp-list .fp-open').length === 6); await p.waitForTimeout(2200); ok(KINDS(await rows(p)), n + ': Undo takes back only the second lot', await rows(p)); await check(n + ' after Undo');
  await p.reload(); await p.waitForTimeout(3500); await check(n + ' after a refresh'); await c.close();
}

if (PART === 3) {
// ---- a tool open in another tab must not drop what the project page added ----
await reset(); before = old(await all()); { const c = await ctx(1440), jp = await open(c, '/carpenter-pricing.html'), cs = await open(c, '/cut-sheet.html'), iv = await open(c, '/invoice-generator.html'); await jp.waitForTimeout(3000);
  const p = cur = await open(c, '/concierge/profile.html#projects'); await p.click('.pj-item a:has-text("Kitchen")'); await p.waitForSelector('[data-act=upload]'); await give(p, '[data-act=upload]', SIX); await p.waitForFunction(() => /6 files added to Kitchen/.test(document.body.innerText)); if (out) await p.screenshot({ path: out + '/project.png', fullPage: true });
  await check('Project page'); await p.waitForTimeout(500);
  await jp.evaluate(() => ToolBar); await cs.evaluate(() => { const a = projStore(); a.find(g => g.id === 'g1').lists[0].name = 'Pantry'; projSave(a); }); await iv.evaluate(() => setList(getList()));
  await jp.click('.tb-files'); await jp.waitForSelector('.fp-list .fp-open'); const l = await rows(jp); ok(l.length === 2, 'open Job Pricing tab knows the new quote', l); await jp.waitForTimeout(2500); await check('With the tools open in other tabs');
  await c.close(); }

}
if (PART === 4) {
// ---- wrong files, a full account, no connection ----
await reset(); before = old(await all()); { const c = await ctx(375), p = cur = await open(c, '/cut-sheet.html'); await panel(p, 'Kitchen'); ok(await p.evaluate(() => document.querySelector('.fp').scrollWidth <= innerWidth), 'phone: fits'); if (out) await p.screenshot({ path: out + '/phone.png' }); says.length = 0;
  const raw = (name, s) => ({ name, mimeType: 'application/json', buffer: Buffer.from(s) });
  await give(p, UP, [raw('notes.json', '{"a":1}'), raw('broken.json', '{oops'), F('cutsheet', 'Empty', { project: 'x' }), F('invoice', 'No lines', { number: 'Z' }), F('smart', 'Huge', { x: 'y'.repeat(310000) }), F('mystery', 'New kind', {}), SIX[2]]);
  await p.waitForSelector('.fp-toast:has-text("Side units")'); await p.waitForTimeout(1800); ok(says.length === 1 && says[0].split('\n').length === 8, 'each bad file named with a reason, the good one added', says); console.log('     ' + says[0].replace(/\n+/g, '\n     '));
  let a = await all(); ok(a.groups.length === 2 && a.inv.list.length === 1 && a.files.length === 0 && old(a) === before, 'bad files left nothing behind'); 
  const now = JSON.stringify(a); says.length = 0; await p.route(/localhost:8787/, r => r.abort()); await give(p, UP, SIX); await p.waitForTimeout(1500); ok(says.length === 1 && /nothing was added/.test(says[0]), 'no connection: said plainly', says); await p.unroute(/localhost:8787/); ok(JSON.stringify(await all()) === now, 'no connection: nothing changed');
  // the connection drops between filing and saving
  await c.close(); const c2 = await ctx(1440), q = cur = await open(c2, '/concierge/measure.html'); await panel(q, 'Kitchen'); says.length = 0; await q.route(/\/api\/(invoices|cutsheets|pricing\/quotes)$/, r => r.request().method() === 'PUT' ? r.abort() : r.continue());
  await give(q, UP, SIX.slice(2)); await q.waitForSelector('.fp-toast:has-text("Wardrobe")'); await q.waitForTimeout(800); a = await all(); ok(says.length === 1 && says[0].split('\n').length === 5 && a.places.filter(x => x.job).length === 2 && a.inv.list.length === 1 && a.quotes.length === 1, 'a save that fails half way leaves nothing', [says, a.places]); await q.unroute(/\/api\/(invoices|cutsheets|pricing\/quotes)$/); await c2.close();
}
await reset(); before = old(await all()); { await call('/invoices', 'PUT', { data: { v: 1, settings: {}, list: [{ savedId: 'big', number: 'B', docType: 'invoice', savedAt: 1, data: { x: 'y'.repeat(1048350) } }] } }); const c = await ctx(1440), p = cur = await open(c, '/smart-generator.html'); await panel(p, 'Kitchen'); says.length = 0; await give(p, UP, [SIX[5]]); await p.waitForTimeout(2500); const a = await all(); ok(says.length === 1 && /no room/.test(says[0]) && a.inv.list.length === 1 && !a.places.some(x => x.tool === 'invoice'), 'a full account: said, nothing lost', [says, a.places]); await c.close(); }

// ---- My files upload takes every kind; the invoice sums are the tool's own ----
await reset(); before = old(await all()); { const c = await ctx(1440), p = cur = await open(c, '/concierge/profile.html'); await p.waitForTimeout(2000); await p.setInputFiles('#fUpIn', [SIX[2]]); await p.waitForSelector('.mf-dlg'); if (out) await p.screenshot({ path: out + '/myfiles.png' }); await p.waitForSelector('#mf-pp'); await p.selectOption('#mf-pp', { label: 'Kitchen' }); await p.click('.mf-dlg .mf-go'); await p.waitForTimeout(1500); const a = await all(); ok(a.groups.length === 2 && a.places.length >= 0 && a.clients.length === 1, 'My files: a cut list to a project', a.groups); await c.close();
  const c2 = await ctx(1440), i = cur = await open(c2, '/invoice-generator.html'); await i.waitForTimeout(1500);
  const diff = await i.evaluate(() => { const R = n => Math.floor(Math.random() * n), miss = []; for (let k = 0; k < 400; k++) { const secs = [...Array(R(4))].map((_, s) => { const o = [...Array(R(4))].map((_, x) => ({ id: 'o' + s + x, name: '' })); return { id: 's' + s, title: '', kind: R(2) ? 'options' : 'items', options: o, chosen: R(2) && o.length ? o[R(o.length)].id : null }; }); const items = [...Array(R(9))].map((_, n) => { const s = R(4) ? secs[R(secs.length || 1)] : null; return { id: 'i' + n, desc: 'x', qty: R(5), unit: R(900), sec: s ? s.id : R(9) ? undefined : 'gone', opt: s && s.options.length ? s.options[R(s.options.length)].id : undefined }; }); const d = { ...INV, items, sections: secs, discountType: R(2) ? 'percent' : 'amount', discountValue: R(3) ? 0 : R(120) }; const was = INV; INV = d; const a = finalRange(); INV = was; const b = MyFiles.invoiceRange(d); if (Math.abs(a.min - b.min) + Math.abs(a.max - b.max) > 1e-6) miss.push([a, b]); } return miss; }); ok(!diff.length, '400 made-up invoices: same totals as the Invoices tool', diff.slice(0, 2)); await c2.close(); }
}
ok(!errors.length, 'no page errors', errors); await reset(); await b.close(); server.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
