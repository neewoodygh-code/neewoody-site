// The design bar on the Smart Generator (New, Open, Save, More), in a real browser with a pretend account (nothing leaves
// this PC). Run: node scripts/test-files-bar.mjs [picture folder]   Needs Playwright; AXE=<axe.min.js> adds accessibility.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
const PORT = 8774, out = process.argv[2], U = `http://localhost:${PORT}/smart-generator.html`;
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const server = createServer((q, a) => { const f = decodeURIComponent(q.url.split('?')[0]); readFile(new URL('..' + f, import.meta.url)).then(d => { a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); a.end(d); }, () => { a.writeHead(404); a.end(); }); }).listen(PORT);
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x).slice(0, 400))); };
const b = await chromium.launch(), errors = [], says = [];
// the pretend account
const db = { files: [], clients: [{ id: 7, name: 'Mensah Residence' }], projects: [{ id: 1, client_id: 7, name: 'Ground floor', stage: 'enquiry' }, { id: 2, client_id: 7, name: 'Annex', stage: 'enquiry' }], n: 100 };
const api = async r => {
  const q = r.request(), path = new URL(q.url()).pathname.replace(/^\/api/, ''), m = q.method(), body = q.postDataJSON?.() || {}, h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const send = (o, s = 200) => r.fulfill({ status: s, headers: h, contentType: 'application/json', body: JSON.stringify(o) });
  if (m === 'OPTIONS') return send({}); const id = +(path.match(/^\/files\/(\d+)/) || [])[1], f = db.files.find(x => x.id === id), at = () => new Date().toISOString();
  if (path === '/clients') { if (m === 'POST') { const c = { id: ++db.n, name: body.name }; db.clients.push(c); return send({ client: c }); } return send({ clients: db.clients }); }
  if (path === '/projects') { if (m === 'POST') { const x = { id: ++db.n, stage: 'enquiry', ...body }; db.projects.push(x); return send({ project: x }); } return send({ projects: db.projects }); }
  if (path === '/files') { if (m === 'POST') { const x = { id: ++db.n, updated_at: at(), ...body }; db.files.push(x); return send({ file: { ...x, data: undefined } }); } return send({ files: db.files.map(x => ({ ...x, data: undefined })) }); }
  if (id) { if (!f) return send({ error: 'not_found' }, 404); if (m === 'PUT') Object.assign(f, body, { updated_at: at() }); if (m === 'DELETE') db.files = db.files.filter(x => x !== f); return send({ file: m === 'GET' ? f : { ...f, data: undefined } }); }
  return send({ cutlists: [] });
};
async function page(member, w = 1440, init) {
  const c = await b.newContext({ viewport: { width: w, height: 900 } }), p = await c.newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => errors.push((e.stack || e.message).slice(0, 300))); p.on('dialog', d => { says.push(d.message()); d.accept(); });
  await p.route(/googletagmanager/, r => r.abort()); await p.route(/localhost:8787|workers\.dev/, api);
  if (member) await p.addInitScript(() => { if (location.protocol === 'http:') localStorage.setItem('nwd-concierge-token', btoa('233200000009.' + (Date.now() + 9e8)) + '.x'); });
  if (init) await p.addInitScript(init); await p.goto(U); await p.waitForTimeout(700); return p;
}
process.on('uncaughtException', e => { console.log('STOPPED', e.message.slice(0, 600), errors.join(' | '), says.join(' | ')); process.exit(1); });
const name = p => p.innerText('#fName'), state = p => p.innerText('#fState'), cur = p => p.textContent('#fCur'), wait = p => p.waitForTimeout(450);
const start = async (p, k, o = {}) => { await p.click('#fNew'); await p.waitForSelector('.mf-dlg[open]'); await p.check(`[name=nd-kind][value=${k}]`); if (o.name) await p.fill('#mf-name', o.name); if (o.job) await p.selectOption('#mf-pp', { label: o.job }); if (o.from) await p.selectOption('#nd-from', o.from); if (o.std) await p.selectOption('#nd-std', '1'); };
const put = p => p.evaluate(() => { const o = document.getElementById('mf-pp').selectedOptions[0]; return (o.parentNode.label ? o.parentNode.label + ' › ' : '') + o.textContent; });
let told = false; const none = async p => { if (await p.inputValue('#mf-pp') !== '?') return; if (!told) { told = true; await p.click('.mf-go'); ok(/Choose a project first/.test(await p.innerText('.mf-msg')), 'a first save in no project has to be said'); } await p.selectOption('#mf-pp', ''); };
const go = async p => { await p.click('.mf-dlg .mf-go'); await wait(p); };
const more = async (p, id) => { await p.click('#fMore summary'); await p.click(id); };
const shot = (p, n) => out ? p.screenshot({ path: `${out}/${n}.png` }) : null;
const axe = async (p, n) => { if (!process.env.AXE) return; await p.waitForTimeout(400); /* buttons fade between colours */ await p.evaluate(readFileSync(process.env.AXE, 'utf8')); const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] })).violations.map(x => x.id + ': ' + x.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', '))); ok(!v.length, 'accessibility, ' + n, v); };
const kitchen = async (p, w) => { await p.fill('#su-back', String(w)); await wait(p); };

const p = await page(true);
ok(await name(p) === 'New wardrobe' && await state(p) === '', 'first visit: an empty wardrobe', [await name(p), await state(p)]);
// a kitchen for a client, named, saved once with the folders filled in, then saved again without questions
await start(p, 'kitchen', { name: 'Main kitchen', job: 'Ground floor' }); await shot(p, 'new-dialog'); await axe(p, 'new design box'); ok(await p.isHidden('#nd-start') && await p.isHidden('#nd-cons') && await p.isHidden('#nd-warn'), 'only the questions that matter are asked'); await go(p);
ok(await name(p) === 'Main kitchen' && /Mensah Residence › Ground floor/.test(await cur(p)) && await p.isVisible('#p-setup'), 'new kitchen: named, for the client, on Setup');
await kitchen(p, 3600); ok(await state(p) === 'Not saved yet', 'typing a size: not saved yet', await state(p)); await shot(p, 'bar');
await p.click('#fSave'); await p.waitForSelector('#mf-pp'); ok(await p.inputValue('#mf-name') === 'Main kitchen' && await put(p) === 'Mensah Residence › Ground floor', 'first save: everything is filled in'); await p.click('.mf-go'); await p.waitForFunction(() => document.getElementById('fState').textContent === 'Saved');
await kitchen(p, 3800); ok(await state(p) === 'Changes not saved', 'a change shows');
await p.click('#fSave'); await p.waitForFunction(() => document.getElementById('fState').textContent === 'Saved'); ok(db.files.length === 1 && db.files[0].data.design.setup.walls.back === 3800 && await p.locator('.mf-dlg').count() === 0, 'save again: straight over the same file');
// a refresh, and another kind, never lose track
await p.reload(); await p.waitForTimeout(800); ok(await name(p) === 'Main kitchen' && await state(p) === 'Saved', 'refresh: the file is still open and still saved', [await name(p), await state(p)]);
await p.click('.mode [data-mode=wardrobe]'); await wait(p); await p.click('[data-wlay=builtin]'); await wait(p); for (const [i, v] of [['back', 2400], ['h', 2405]]) await p.fill('#ws-' + i, String(v)); await wait(p);
ok(await name(p) === 'Unnamed wardrobe' && await state(p) === 'Not saved yet', 'the wardrobe is its own design', [await name(p), await state(p)]);
await p.click('#cSave'); await p.waitForSelector('#mf-name'); await p.fill('#mf-name', 'Master wardrobe'); await none(p); await p.click('.mf-go'); await p.waitForFunction(() => document.getElementById('fState').textContent === 'Saved'); ok(db.files.length === 2 && db.files[0].data.mode === 'kitchen' && db.files[1].data.mode === 'wardrobe', 'saving it leaves the kitchen file alone');
await p.reload(); await p.waitForTimeout(800); ok(await state(p) === 'Saved', 'wardrobe after a refresh: saved', await state(p));
await p.fill('#ws-back', '2500'); await wait(p); ok(await state(p) === 'Changes not saved', 'wardrobe change shows');
// start over with unsaved changes: warned, kept, and back again
await start(p, 'wardrobe'); ok(/Master wardrobe\) has changes that are not saved/.test(await p.innerText('#nd-warn')), 'warned before starting over'); await shot(p, 'new-warn'); await go(p);
ok(await name(p) === 'New wardrobe' && await p.inputValue('#ws-back') === '' && await p.evaluate(() => !JSON.parse(localStorage['nwd-smart-wardrobe']).runs.length), 'a really empty wardrobe');
await p.click('.fp-toast button, .mf-toast button'); await wait(p); ok(await name(p) === 'Master wardrobe' && await p.inputValue('#ws-back') === '2500' && await state(p) === 'Changes not saved', 'Undo brings it back as it was', [await name(p), await state(p)]);
await start(p, 'wardrobe'); await go(p); await p.reload(); await p.waitForTimeout(700); await more(p, '#fPrev'); await wait(p); ok(await p.inputValue('#ws-back') === '2500', 'and so does More, even after a refresh');
await start(p, 'wardrobe'); await p.click('#nd-save'); await p.waitForFunction(() => document.querySelector('.mf-dlg[open] #nd-warn')?.hidden); ok(db.files[1].data.design.setup.walls.back === 2500, 'Save it first: saved, and the box comes back'); await go(p); ok(await p.evaluate(() => !document.querySelector('.fp-toast button')), 'nothing to undo when it was saved');
// open from the panel, a copy, name and folder, changed elsewhere, deleted elsewhere
await p.click('#fOpen'); await p.click('.fp-open:has-text("Main kitchen")'); await wait(p); ok(await name(p) === 'Main kitchen' && await state(p) === 'Saved' && await p.inputValue('#su-back') === '3800', 'Open', [await name(p), await state(p)]);
await more(p, '#fCopy'); await p.waitForSelector('#mf-name'); ok(await p.inputValue('#mf-name') === 'Main kitchen (copy)', 'a copy gets its own name'); await p.click('.mf-go'); await p.waitForFunction(() => /copy/.test(document.getElementById('fName').textContent)); await kitchen(p, 4100); await p.click('#fSave'); await p.waitForFunction(() => document.getElementById('fState').textContent === 'Saved'); ok(db.files.length === 3 && db.files[0].data.design.setup.walls.back === 3800 && db.files[2].data.design.setup.walls.back === 4100, 'and the first one stays as it was');
await more(p, '#fMeta'); await p.waitForSelector('#mf-name'); await p.fill('#mf-name', 'Option two'); await p.click('.mf-go'); await p.waitForFunction(() => document.getElementById('fName').textContent === 'Option two'); ok(db.files[2].name === 'Option two' && db.files[2].data, 'name and folder');
db.files[2].data = { ...db.files[2].data, design: { ...db.files[2].data.design, worktop: 950 } }; says.length = 0; await kitchen(p, 4200); await p.click('#fSave'); await p.waitForFunction(() => document.getElementById('fState').textContent === 'Saved'); ok(says.some(s => /changed on another device/.test(s)), 'changed on another device: asked first', says);
db.files = db.files.filter(f => f.name !== 'Option two'); await kitchen(p, 4300); await p.click('#fSave'); await p.waitForSelector('#mf-name'); await none(p); await p.click('.mf-go'); await p.waitForFunction(() => document.getElementById('fState').textContent === 'Saved'); ok(db.files.some(f => f.name === 'Option two'), 'deleted elsewhere: saved as a new file');
// furniture: a starter never lands on the open file; empty start; settings back to standard
await start(p, 'furniture', { from: 'box', name: 'Side table' }); await go(p); ok(await name(p) === 'Side table' && await p.locator('#fBlocks .ku').count() === 1, 'furniture from a starter, with the name');
await p.click('#fSave'); await p.waitForSelector('#mf-name'); await none(p); await p.click('.mf-go'); await p.waitForFunction(() => document.getElementById('fState').textContent === 'Saved'); const n = db.files.length; await p.click('[data-tab=fdesign]'); await p.selectOption('#fStarter', 'bed'); await p.click('#fLoad'); await wait(p); ok(!/Side table/.test(await name(p)) && db.files.length === n, 'another starter is a new design, not a change to the saved file');
await p.reload(); await p.waitForTimeout(700); await p.click('.mode [data-mode=kitchen]'); await p.evaluate(() => { const e = document.getElementById('k-thick'); e.value = 16; e.dispatchEvent(new Event('change', { bubbles: true })); }); await wait(p); await start(p, 'kitchen'); ok(await p.isVisible('#nd-cons'), 'settings that are not standard: asked'); await p.selectOption('#nd-std', '1'); await go(p); ok(await p.inputValue('#k-thick') === '18', 'back to standard');
await start(p, 'laundry', { name: 'Utility' }); await go(p); ok(await name(p) === 'Utility' && await p.innerText('.mode [aria-pressed=true]') === 'Laundry', 'laundry'); await p.click('.mode [data-mode=kitchen]'); await wait(p); ok(await name(p) !== 'Utility', 'which leaves the kitchen its own name');
// upload over something unsaved
await kitchen(p, 3000); await p.setInputFiles('#fUpIn', { name: 'a.nwd.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'neewoody-files', v: 1, tool: 'smart', name: 'From a phone', data: db.files[0].data })) }); await wait(p); ok(await name(p) === 'From a phone' && await state(p) === 'Not saved yet', 'upload', [await name(p), await state(p)]); await p.click('.fp-toast button'); await wait(p); ok(await p.inputValue('#su-back') === '3000', 'and undo');
await p.click('#fMore summary'); await shot(p, 'more'); await axe(p, 'page with the menu open'); await p.keyboard.press('Escape'); ok(!await p.evaluate(() => document.getElementById('fMore').open), 'Escape closes the menu');
// arriving from a project page: asked what to make, in that project
await p.evaluate(() => localStorage.setItem('nwd-project-handoff', JSON.stringify({ tool: 'smart', at: Date.now(), p: { client_id: 7, client: 'Mensah Residence', project: 'Annex' } }))); await p.reload(); await p.waitForSelector('.mf-dlg[open]'); ok(await p.innerText('.mf-dlg h2') === 'New design for Mensah Residence › Annex' && await put(p) === 'Mensah Residence › Annex', 'from a project: the box opens with it filled in'); await p.check('[value=wardrobe]'); await go(p); ok(/For Mensah Residence › Annex/.test(await cur(p)), 'and the design belongs to it');
// the client and the project made in one go from the save box (a client's name used to end up as a project, 2026-12-31)
{ const m = await page(true, 375); await start(m, 'wardrobe', { name: 'Hall wardrobe' }); await go(m); await m.evaluate(() => document.getElementById('fSave').click()); await m.waitForSelector('#mf-pp'); await shot(m, 'save-phone'); await axe(m, 'save box'); await m.selectOption('#mf-pp', 'new'); await m.click('.mf-go'); await m.waitForSelector('#mf-client'); await m.fill('#mf-job', 'Hall'); await m.selectOption('#mf-client', 'new'); await m.fill('#mf-new', 'Mash'); await shot(m, 'project-phone'); await axe(m, 'new project box'); await m.click('dialog:has(#mf-client) .mf-go'); await m.waitForFunction(() => document.getElementById('fState').textContent === 'Saved');
  const c = db.clients.find(x => x.name === 'Mash'), f = db.files.at(-1); ok(c && f.client_id === c.id && f.job === 'Hall' && db.projects.some(x => x.client_id === c.id && x.name === 'Hall') && /Mash › Hall/.test(await cur(m)), 'a new client and project from the save box', f); await m.context().close(); }
// delete the open design from the bar, with Undo
{ const d = await page(true), n0 = db.files.length; await start(d, 'furniture', { name: 'Doomed' }); await go(d); await d.evaluate(() => { document.getElementById('fSave').click(); }); await d.waitForSelector('#mf-pp'); await d.selectOption('#mf-pp', { label: 'Not in a project' }); await go(d); await d.waitForTimeout(500);
  ok(db.files.length === n0 + 1 && await state(d) === 'Saved', 'a design to delete', [db.files.length, await state(d)]); await d.click('#fMore summary'); await shot(d, 'delete'); await d.click('#fDel'); await d.waitForTimeout(600);
  ok(db.files.length === n0 && await name(d) === 'New furniture' && /Deleted "Doomed"/.test(await d.innerText('.fp-toast')), 'deleted, and off the screen', [db.files.length, await name(d)]);
  await d.click('.fp-toast button'); await d.waitForTimeout(700); ok(db.files.length === n0 + 1 && await name(d) === 'Doomed' && await state(d) === 'Saved', 'Undo opens it again', [db.files.length, await name(d), await state(d)]); await d.context().close(); }
// phone, visitor, a design from before this change, the owner's job link
const q = await page(false, 375); ok(await p.evaluate(() => 1) && await q.evaluate(() => document.documentElement.scrollWidth) <= 375, 'phone: no sideways scroll'); await shot(q, 'phone'); await q.click('#fMore summary'); ok(await q.evaluate(() => { const r = document.querySelector('#fMore > div').getBoundingClientRect(); return r.left >= 0 && r.right <= 375; }), 'phone: the menu stays on the screen'); await q.keyboard.press('Escape');
await start(q, 'kitchen', { name: 'Try-out' }); ok(await q.locator('#mf-pp').count() === 0 && await q.evaluate(() => { const r = document.querySelector('.mf-dlg').getBoundingClientRect(); return r.right <= 375; }), 'visitor: no folders asked'); await shot(q, 'phone-dialog'); await go(q); ok(await name(q) === 'Try-out', 'visitor can start a design'); await axe(q, 'phone');
const old = await page(true, 1440, () => { if (location.protocol === 'http:' && !localStorage['nwd-smart-docs']) { localStorage['nwd-smart-mode'] = 'furniture'; localStorage['nwd-smart-furniture'] = JSON.stringify({ name: 'Old one', blocks: [{ kind: 'panel', name: 'P', w: 500, h: 400, x: 0, y: 0, z: 0 }] }); } });
ok(await name(old) === 'Old one' && await state(old) === 'Not saved yet', 'a design from before this change is seen as not saved', [await name(old), await state(old)]); await start(old, 'furniture'); ok(await old.isVisible('#nd-warn'), 'and is not lost'); await go(old); ok(await old.locator('#fBlocks .ku').count() === 0, 'empty furniture');
await old.goto('about:blank'); await old.goto(U + '#prampram'); await old.waitForTimeout(1500); ok(/\d/.test(await old.innerText('#sum')) && await state(old) === 'Not saved yet', 'the owner\'s job link still opens'); await start(old, 'kitchen'); await go(old); ok(await name(old) === 'New kitchen', 'and a new kitchen can be started from it');
ok(!errors.length, 'no page errors', errors); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); await b.close(); server.close(); process.exit(bad ? 1 : 0);
