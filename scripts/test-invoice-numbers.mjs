// Invoice numbers and the logo fallback, in a browser with a stand-in server (no Worker needed). Run: node scripts/test-invoice-numbers.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFile } from 'node:fs/promises';
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' ' + JSON.stringify(x))); };
const token = Buffer.from('233200000009.' + (Date.now() + 9e6)).toString('base64') + '.x', b = await chromium.launch(), errors = [];
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
async function start(me, list, draft) {
  const c = await b.newContext(), H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  await c.route('**/*', async r => { const u = new URL(r.request().url());
    if (u.pathname.startsWith('/api/')) { const p = u.pathname.slice(4), get = r.request().method() === 'GET'; return r.fulfill({ headers: H, json: !get ? { ok: true } : p === '/me' ? { member: { phone: '233200000009', status: 'approved', ...me } } : p === '/invoices' ? { data: { v: 1, list, settings: null } } : { places: [], clients: [], files: [], projects: [], quotes: [], cutlists: [], settings: null, data: null } }); }
    if (u.hostname !== 'x.test') return r.abort(); try { r.fulfill({ body: await readFile(new URL('..' + u.pathname, import.meta.url)), contentType: TYPE[u.pathname.split('.').pop()] }); } catch { r.fulfill({ status: 404 }); } });
  await c.addInitScript(([t, d]) => { localStorage.setItem('nwd-concierge-token', t); localStorage.setItem('nwd-api-override', 'http://x.test/api'); if (d && !localStorage.getItem('nwd-invoice-current')) localStorage.setItem('nwd-invoice-current', d); }, [token, draft && JSON.stringify(draft)]);
  const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => d.accept()); await p.goto('http://x.test/invoice-generator.html'); await p.waitForSelector('#app', { state: 'visible' }); await p.waitForTimeout(900); return p;
}
const num = p => p.inputValue('#f_number'), save = async p => { await p.click('[onclick="saveInvoice()"]'); await p.waitForTimeout(150); }, fresh = async p => { await p.click('[onclick="newInvoice()"]'); await p.waitForTimeout(100); };
const date = async (p, d) => { await p.fill('#f_date', d); await p.waitForTimeout(80); };
const old = (id, number) => ({ savedId: id, number, docType: 'invoice', client: 'A', project: '', date: '2026-09-18', total: 1, savedAt: 1, data: { savedId: id, number, docType: 'invoice', client: 'A', date: '2026-09-18', items: [], sections: [], currency: 'GH₵' } });

let p = await start({ role: 'member', name: 'Kofi', business_name: 'Kofi Works' }, []);
ok(/^KOF-\d{9}$/.test(await num(p)), 'a member: own initials', await num(p));
await date(p, '2026-09-18'); ok(await num(p) === 'KOF-309182026', 'made from the date', await num(p)); await save(p); await save(p); ok(await num(p) === 'KOF-309182026', 'saving again keeps it', await num(p));
await fresh(p); await date(p, '2026-09-18'); ok(await num(p) === 'KOF-309182026-2', 'second that day: -2', await num(p)); await save(p); await p.evaluate(() => { dupInvoice(getList()[0].savedId); }); await date(p, '2026-09-18'); ok(await num(p) === 'KOF-309182026-3', 'a copy: -3', await num(p)); await save(p);
await p.evaluate(() => loadInvoice(getList().find(e => e.number === 'KOF-309182026-2').savedId)); await date(p, '2026-09-19'); await date(p, '2026-09-18'); ok(await num(p) === 'KOF-309182026-2', 'date changed and back: same number', await num(p));
await fresh(p); await p.fill('#f_number', 'KOF-309182026'); await save(p); ok(/Another document/.test(await p.innerText('#toast')) && await num(p) === 'KOF-309182026', 'typed by hand: kept, but told about the repeat');
await fresh(p); await p.evaluate(() => onSetting('bizName', 'Zed & Sons')); ok((await num(p)).startsWith('ZED-'), 'follows the business name', await num(p)); ok(await p.evaluate(() => getList().every(e => e.number.startsWith('KOF-'))), 'saved ones are not renumbered');
await p.evaluate(() => { SETTINGS.logoOn = true; renderDoc(); }); ok(await p.locator('#doc .dh-brand img').count() === 0, 'no logo uploaded: Neewoody’s is not shown');
p = await start({ role: 'member', name: 'Kofi', business_name: 'Kofi Works' }, [], { ...old('', 'NWD-309182026').data, savedId: null, numberEdited: false }); ok(await num(p) === 'KOF-309182026', 'an unsaved draft from before is renumbered', await num(p));
p = await start({ role: 'admin', name: 'Owner', business_name: 'Neewoody' }, [old('a', 'NWD-309182026'), old('b', 'NWD-309182026')]); await date(p, '2026-09-18'); ok(await num(p) === 'NWD-309182026-2', 'the owner keeps NWD, and repeats already saved are counted', await num(p));
await p.evaluate(() => loadInvoice('b')); await save(p); ok(await num(p) === 'NWD-309182026', 'an old repeat keeps its number', await num(p)); await p.evaluate(() => { SETTINGS.logoOn = true; renderDoc(); }); ok(await p.locator('#doc .dh-brand img').count() === 1, 'the owner’s logo still shows');
ok(!errors.length, 'no page errors', errors); await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
