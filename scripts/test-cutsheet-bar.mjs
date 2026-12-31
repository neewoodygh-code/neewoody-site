// The bar at the top of the Cut Sheet (New, Open, Save, More), in a real browser, logged out (everything stays in that browser).
// Run: node scripts/test-cutsheet-bar.mjs [picture folder]   Needs Playwright; AXE=<axe.min.js> adds accessibility.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
const PORT = 8776, out = process.argv[2], U = `http://localhost:${PORT}/cut-sheet.html`;
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const server = createServer((q, a) => { const f = decodeURIComponent(q.url.split('?')[0]); readFile(new URL('..' + f, import.meta.url)).then(d => { a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); a.end(d); }, () => { a.writeHead(404); a.end(); }); }).listen(PORT);
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x).slice(0, 400))); };
process.on('uncaughtException', e => { console.log('STOPPED', e.stack.slice(0, 700), errors.join(' | '), says.join(' | ')); process.exit(1); });
const b = await chromium.launch(), errors = [], says = []; let answer = true;   // true = OK, false = Cancel, text = typed
let cloud = { v: 2, list: [] };
async function page({ w = 1440, member, init } = {}) {
  const c = await b.newContext({ viewport: { width: w, height: 900 } }), p = await c.newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', e => errors.push((e.stack || e.message).slice(0, 300)));
  p.on('dialog', d => { says.push(d.message()); answer === false ? d.dismiss() : d.accept(typeof answer === 'string' ? answer : d.type() === 'prompt' ? d.defaultValue() : undefined); });
  await p.route(/googletagmanager/, r => r.abort());
  await p.route(/localhost:8787|workers\.dev/, r => { const q = r.request(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, s = o => r.fulfill({ headers: h, contentType: 'application/json', body: JSON.stringify(o) }); if (q.method() === 'OPTIONS') return s({}); if (/cutsheets/.test(q.url())) { if (q.method() === 'PUT') cloud = q.postDataJSON().data; return s({ data: cloud }); } if (/\/me$/.test(q.url())) return s({ member: { name: 'Ama', phone: '233200000009' } }); return s({}); });
  if (member) await p.addInitScript(() => { if (location.protocol === 'http:') localStorage.setItem('nwd-concierge-token', btoa('233200000009.' + (Date.now() + 9e8)) + '.x'); });
  if (init) await p.addInitScript(init);
  await p.goto(U); await p.waitForTimeout(500); return p;
}
const T = (p, id) => p.textContent(id), wait = p => p.waitForTimeout(250), bar = async p => { await wait(p); return [await T(p, '#fName'), await T(p, '#fState'), await T(p, '#fCur')]; };
const is = async (p, want, m) => { const g = await bar(p); ok(JSON.stringify(g) === JSON.stringify(want), m, g); };
const add = (p, n, L, W, q = 1) => p.evaluate(([n, L, W, q]) => { parts = parts.filter(x => !isEmptyPart(x)); addRow(n, L, W, q, ''); renderParts(); renderAll(); save(); }, [n, L, W, q]);
const names = p => p.evaluate(() => parts.filter(x => !isEmptyPart(x)).map(x => x.name).join());
const start = async (p, proj, name, code) => { await p.click('#fNew'); if (proj !== undefined) await p.fill('#new-proj', proj); if (name) await p.fill('#new-name', name); if (code !== undefined) await p.fill('#new-code', code); await p.click('#newForm [type=submit]'); await wait(p); };
const more = async (p, id) => { await p.click('#fMore summary'); await p.click(id); await wait(p); };
const open = async (p, n) => { await p.click('#fOpen'); await p.click(`.fp-open:has-text("${n}")`); await wait(p); };
const store = p => p.evaluate(() => projStore().map(x => x.name + ': ' + x.lists.map(l => l.name + ' ' + l.data.parts.length).join(', ')).join(' | '));
const shot = (p, n) => out ? p.screenshot({ path: `${out}/${n}.png` }) : null;
const axe = async (p, n) => { if (!process.env.AXE) return; await p.evaluate(readFileSync(process.env.AXE, 'utf8')); const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] })).violations.map(x => x.id + ': ' + x.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', '))); ok(!v.length, 'accessibility, ' + n, v); };

const p = await page();
const whole = q => q.evaluate(() => [...document.querySelectorAll('.pt input.dim')].every(i => i.scrollWidth <= i.clientWidth));
await is(p, ['New cut list', '', ''], 'first visit');
await add(p, 'Side', 1800, 500, 2); await is(p, ['Unnamed cut list', 'Not saved yet', ''], 'parts typed');
// starting over keeps the unsaved one
await p.click('#fNew'); ok(await p.isVisible('#newWarn'), 'warned that it is not saved'); await shot(p, 'new'); await axe(p, 'new box'); await p.click('#newNo'); ok(await names(p) === 'Side', 'Cancel changes nothing');
await start(p, 'Mensah', 'Wardrobe', '18mm Oak'); await is(p, ['Wardrobe', '', 'Mensah'], 'new list with its names'); ok(await names(p) === '' && await p.inputValue('#s-code') === '18mm Oak', 'empty, with the board');
await p.click('.fp-toast button'); await wait(p); ok(await names(p) === 'Side', 'Undo brings the first one back');
await start(p, 'Mensah', 'Wardrobe', '18mm Oak'); await p.reload(); await wait(p); await more(p, '#fPrev'); ok(await names(p) === 'Side', 'and so does More, after a refresh');
// save, change, refresh
answer = 'Shoe rack'; await p.click('#fSave'); await is(p, ['Shoe rack', 'Saved', 'Loose cut lists'], 'Save asks for a name once'); answer = true;
await add(p, 'Shelf', 700, 300); await is(p, ['Shoe rack', 'Changes not saved', 'Loose cut lists'], 'a change shows'); ok(await whole(p), 'sizes show every digit'); await p.evaluate(() => scrollTo(0, 0)); await shot(p, 'bar');
says.length = 0; await p.click('#fSave'); await is(p, ['Shoe rack', 'Saved', 'Loose cut lists'], 'saved over the same list'); ok(!says.length, 'without questions', says);
await p.evaluate(() => { ebState[parts[0].id].r = 1; renderAll(); save(); }); ok((await bar(p))[1] === 'Changes not saved', 'an edge band is a change'); await p.click('#fSave');
await p.click('#upcm'); ok((await bar(p))[1] === 'Saved', 'cm on screen is not'); await p.click('#upmm');
await p.reload(); await is(p, ['Shoe rack', 'Saved', 'Loose cut lists'], 'refresh: still open, still saved');
// a saved list with changes is kept when another opens (as before), and an unsaved one is never lost
await start(p, 'Mensah', 'Wardrobe'); await add(p, 'Door', 2000, 400, 2); await p.click('#fSave'); await is(p, ['Wardrobe', 'Saved', 'Mensah'], 'second list');
await add(p, 'Rail', 700, 80); await open(p, 'Shoe rack'); ok(await names(p) === 'Side,Shelf' && /Wardrobe 2/.test(await store(p)), 'switching keeps the changes in the saved list', await store(p));
await start(p, 'Mensah', ''); await add(p, 'Loose bit', 300, 200); await open(p, 'Wardrobe'); ok(await names(p) === 'Door,Rail', 'opened over an unsaved list'); await p.click('.fp-toast button'); await wait(p); ok(await names(p) === 'Loose bit' && (await bar(p))[1] === 'Not saved yet', 'which Undo brings back');
// same name: asked, never written over
await p.fill('#s-listname', 'Wardrobe'); answer = false; says.length = 0; await p.click('#fSave'); await wait(p); ok(/already saved in Mensah/.test(says[0] || ''), 'same name: asked', says); ok(/Wardrobe \(copy\) 1/.test(await store(p)) && /Wardrobe 2/.test(await store(p)), 'Cancel keeps both', await store(p)); answer = true;
// copy, name, download, upload, clear, example
await open(p, 'Shoe rack'); await more(p, '#fCopy'); await is(p, ['Shoe rack (copy)', 'Saved', 'Loose cut lists'], 'a copy');
await more(p, '#fMeta'); ok(await p.evaluate(() => document.activeElement.id) === 's-listname', 'Name and project goes to the boxes'); await p.fill('#s-listname', 'Shoe rack B'); ok((await bar(p)).slice(0, 2).join() === 'Shoe rack B,Changes not saved', 'typing a new name'); await p.click('#fSave'); ok(/Shoe rack B 2, Shoe rack 2/.test(await store(p)), 'renamed, the first untouched', await store(p));
await p.click('#fMore summary'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#fDown')]); const file = JSON.parse(readFileSync(await dl.path(), 'utf8')); ok(file.tool === 'cutsheet' && file.data.list === 'Shoe rack B' && file.data.data.parts.length === 2, 'download');
answer = false; await p.click('#fMore summary'); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#fUp')]); file.data.list = 'From a phone'; await fc.setFiles({ name: 'a.nwd.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) }); await wait(p); await is(p, ['From a phone', 'Saved', 'Loose cut lists'], 'upload'); answer = true;
await add(p, 'Extra', 100, 100); await p.evaluate(() => clearAll()); ok(await names(p) === '' && /From a phone 2/.test(await store(p)), 'Clear leaves the saved list alone', await store(p)); await more(p, '#fPrev'); ok(await names(p) === 'Side,Shelf,Extra' && (await bar(p))[1] === 'Changes not saved', 'and can be undone');
await p.evaluate(() => loadExample()); await is(p, ['Wardrobe', 'Not saved yet', 'Example home'], 'example'); await more(p, '#fPrev'); ok(await names(p) === 'Side,Shelf,Extra', 'example can be undone');
await p.click('#fMore summary'); await shot(p, 'more'); await axe(p, 'page with the menu open'); await p.keyboard.press('Escape'); ok(!await p.evaluate(() => document.getElementById('fMore').open), 'Escape closes the menu');
await more(p, '#fAll'); ok(await p.isVisible('#projPage'), 'All cut lists'); await p.click('#projPage .ll-btn:has-text("+ New list")'); ok(await p.isVisible('#newDlg') && await p.inputValue('#new-proj') !== '', 'new list inside a project'); await p.click('#newNo');
// parts sent from the Smart Generator over an unsaved list
await start(p, '', ''); await add(p, 'Mine', 400, 400); await p.evaluate(() => localStorage.setItem('nwd-smart-handoff', JSON.stringify({ at: Date.now(), name: 'Kitchen', thick: 18, parts: [{ name: 'Back', L: 700, W: 500, qty: 1, code: 'Matte' }] }))); says.length = 0; await p.reload(); await wait(p); ok(await names(p) === 'Back' && says.length === 1, 'sent parts open as a new list, asked once', says); await more(p, '#fPrev'); ok(await names(p) === 'Mine', 'the unsaved list is kept');
// device storage full: asked before anything is lost
await p.evaluate(() => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'nwd-cutsheet-prev') throw new Error('full'); return s.call(this, k, v); }; }); answer = false; says.length = 0; await start(p, 'X', 'Y'); ok(await names(p) === 'Mine' && /storage is full/.test(says[0] || ''), 'storage full: can stay', says); answer = true;
await p.context().close();

// delete from the bar, with Undo
{ const d = await page(); await d.click('#fMore summary'); ok(await d.isHidden('#fDel'), 'nothing saved: no Delete'); await d.keyboard.press('Escape');
  await add(d, 'Keep', 500, 500); answer = 'One'; await d.click('#fSave'); answer = true; await add(d, 'Late', 400, 400); says.length = 0; await more(d, '#fDel');
  ok(await names(d) === '' && await store(d) === '' && (await bar(d))[0] === 'New cut list' && !says.length, 'deleted: gone from the store and the screen', [await names(d), await store(d), says]);
  await d.click('.fp-toast button'); await wait(d); await is(d, ['One', 'Saved', 'Loose cut lists'], 'Undo opens it again'); ok(await names(d) === 'Keep,Late', 'with the last changes', await names(d));
  await more(d, '#fDel'); await d.reload(); await wait(d); ok(await store(d) === '' && await names(d) === '', 'still gone after a refresh', [await store(d), await names(d)]); await d.context().close(); }
// a member: saved again on another device since
const m = await page({ member: true }); await add(m, 'A', 500, 500); await m.fill('#s-listname', 'Shared'); await m.click('#fSave'); await m.click('.mf-dlg .mf-go'); await m.waitForTimeout(1900); ok(cloud.list.length === 1, 'member: synced');
cloud.list[0].lists[0].savedAt += 5000; cloud.list[0].lists[0].data.parts[0].name = 'B'; await m.reload(); await m.waitForTimeout(700); ok(await names(m) === 'B' && (await bar(m))[1] === 'Saved', 'the newer copy from another device is shown', [await names(m), await bar(m)]);
// deleted here, still on the phone: it must not come back; put back with Undo it stays
{ const old = JSON.parse(JSON.stringify(cloud.list)); old[0].lists[0].savedAt = Date.now() - 1000; await more(m, '#fDel'); await m.waitForTimeout(400); const id = old[0].lists[0].id; ok(cloud.list.length === 0 && cloud.gone[id], 'member: the account hears of a delete at once', cloud);
  const ph = await page({ member: true, init: `if (location.protocol === 'http:' && !localStorage['nwd-cutsheet-projects']) localStorage['nwd-cutsheet-projects'] = ${JSON.stringify(JSON.stringify({ v: 2, list: old }))}` }); await ph.waitForTimeout(2300); ok(await store(ph) === '' && cloud.list.length === 0, 'a phone that still has it lets it go', [await store(ph), cloud.list.length]); await ph.context().close();
  await m.click('.fp-toast button'); await m.waitForTimeout(2300); ok(cloud.list.length === 1 && !cloud.gone[id], 'Undo reaches the account', cloud); await m.reload(); await m.waitForTimeout(700); ok(/Shared/.test(await store(m)), 'and stays after a refresh', await store(m)); }
await m.context().close();
// phone
const f = await page({ w: 375 }); await add(f, 'Side', 1800, 500); await wait(f); ok(await whole(f), 'phone: sizes show every digit'); await f.evaluate(() => scrollTo(0, 0)); ok(await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'phone: nothing wider than the screen'); await shot(f, 'phone'); await f.click('#fMore summary'); ok(await f.evaluate(() => { const r = document.querySelector('.fb-more > div').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), 'phone: the menu fits'); await axe(f, 'phone');
ok(!errors.length, 'no page errors', errors); await b.close(); server.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
