// Kitchen wall cabinets with their own layout, windows and the extractor, on the page. Run: node scripts/test-uppers-page.mjs [picture folder]
// Needs Playwright. Builds kitchens in Setup and checks where the wall cabinets land, that nothing clashes, the Runs switches,
// that old kitchens are left alone, and the phone width.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const PORT = 8768, out = process.argv[2], U = `http://localhost:${PORT}/smart-generator.html`;
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const server = createServer((q, a) => { const f = decodeURIComponent(q.url.split('?')[0]); readFile(new URL('..' + f, import.meta.url)).then(d => { a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); a.end(d); }, () => { a.writeHead(404); a.end(); }); }).listen(PORT);
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), errors = [];
process.on('uncaughtException', e => { console.log('STOPPED', e.message.slice(0, 400), [...new Set(errors)].join(' | ')); process.exit(1); });
async function page(q = '#kitchen', w = 1440) {
  const c = await b.newContext({ viewport: { width: w, height: 900 } }), p = await c.newPage(); p.setDefaultTimeout(15000);
  p.on('pageerror', e => errors.push((e.stack || e.message).slice(0, 300))); p.on('dialog', d => d.accept());
  await p.route(/googletagmanager/, r => r.abort()); await p.goto(U + q); await p.waitForTimeout(500); return p;
}
const shot = (p, n) => out ? p.screenshot({ path: `${out}/${n}.png`, fullPage: true }) : null;
const state = p => p.evaluate(() => JSON.parse(localStorage.getItem('nwd-smart-kitchen')));
const pieces = p => p.locator('#sum b').first().textContent().then(Number);
// waits up to 5 s for the count to settle on n, so a busy computer does not fail it
const comes = async (p, n) => { for (let i = 0; i < 50; i++) { if (await pieces(p) === n) { await p.waitForTimeout(300); return await pieces(p) === n; } await p.waitForTimeout(100); } console.log('     got ' + await pieces(p) + ', wanted ' + n); return false; };
const warns = p => p.locator('#p-list .warns').first().textContent();
const W = { back: 4300, left: 3200, right: 3200 };
async function setup(p, o) {
  await p.click('[data-tab=setup]'); await p.click(`[data-lay=${o.lay}]`);
  for (const w of ['back', 'left', 'right']) if (await p.locator('#su-' + w).isVisible()) await p.fill('#su-' + w, String((o.walls || W)[w]));
  for (const [k, v] of Object.entries(o.svc || {})) { await p.check('#sv-' + k); await p.selectOption(`#sv-${k}-wall`, v[0]); await p.fill(`#sv-${k}-at`, String(v[1])); }
  for (const [w, m] of Object.entries(o.up || {})) { await p.selectOption('#su-up-' + w, Array.isArray(m) ? 'part' : m); if (Array.isArray(m)) { await p.fill(`#su-up-${w}-from`, String(m[0])); await p.fill(`#su-up-${w}-to`, String(m[1])); } }
  if (o.high) await p.fill('#su-wh', String(o.high));
  if (o.fuel) await p.selectOption('#su-hdf', o.fuel); if (o.hood) await p.selectOption('#su-hd', o.hood);
  for (const [i, w] of (o.win || []).entries()) { await p.click('#addWin'); await p.selectOption(`#su-win-${i}-wall`, w[0]); for (const [k, v] of [['at', w[1]], ['w', w[2]], ['sill', w[3]], ['top', w[4]]]) await p.fill(`#su-win-${i}-${k}`, String(v)); if (w[5]) await p.selectOption(`#su-win-${i}-over`, '1'); }
  await p.waitForTimeout(500);
}
const uppers = (s, wall) => { const r = s.runs.find(r => r.kind === 'wall' && r.wall === wall); if (!r) return null; let x = r.at || 0; return r.units.map(u => { const w = u.type === 'panel' ? 18 : u.w, o = { ...u, a: x, b: x + w }; x += w; return o; }); };
const solid = us => (us || []).filter(u => u.type !== 'gap');
async function kase(name, o, check) {
  const p = await page(); await setup(p, o); const s = await state(p), t = await warns(p);
  ok(s.runs.length && !/run into each other|Fix these|could not build/.test(t), `${name}: builds, no clashes (${await pieces(p)} pieces) ${/run into/.test(t) ? t.slice(0, 300) : ''}`);
  for (const w of ['back', 'left', 'right']) { const us = uppers(s, w); if (us) ok(us[0].a >= 0 && us.at(-1).b <= W[w] + .5 && us.every(u => u.type === 'gap' || u.type === 'panel' || u.type === 'filler' || u.w >= 250), `${name}: ${w} ${us.map(u => (u.type === 'wall' ? '' : u.type + ' ') + Math.round(u.b - u.a)).join(' | ')}`); }
  await check(s, p, t); await shot(p, name.replace(/\W+/g, '-')); await p.context().close();
}
const base = { sink: ['back', 2000], hob: ['right', 1800] };
const clear = (us, a, c) => solid(us).every(u => u.b <= a + .5 || u.a >= c - .5);
await Promise.all([
  kase('U base, L uppers', { lay: 'U', svc: { sink: base.sink }, up: { right: 'none' } }, s => {
    const bk = uppers(s, 'back'); ok(!uppers(s, 'right') && bk[0].type === 'blind' && bk.at(-1).type === 'wall' && bk.at(-1).b === 4300, 'corner only on the left, none on the right');
    ok(s.runs.filter(r => r.kind === 'base').length === 3, 'base runs still a U'); }),
  kase('Back wall none', { lay: 'U', svc: { sink: base.sink }, up: { back: 'none' } }, s => { ok(!uppers(s, 'back') && uppers(s, 'left')[0].a === 0 && uppers(s, 'left')[0].type !== 'filler', 'side uppers go right into the corner'); }),
  kase('Part of a wall', { lay: 'Lleft', svc: { sink: base.sink }, up: { back: [1500, 3500] } }, s => { const u = uppers(s, 'back'); ok(u[0].type === 'panel' && u[0].a === 1500 && u.at(-1).type === 'panel' && Math.abs(u.at(-1).b - 3500) < 1, 'open ends finished with end panels at 1500 and 3500'); ok(uppers(s, 'left')[0].a === 0, 'left uppers reach the corner'); }),
  kase('Window over the sink', { lay: 'U', svc: { sink: base.sink }, win: [['back', 1500, 1000, 1050, 2100]] }, s => { const u = uppers(s, 'back'); ok(clear(u, 1450, 2550) && u.some(x => x.type === 'gap' && x.name === 'window'), 'nothing within 50 mm of the window'); ok(u.filter(x => x.type === 'panel').length === 2, 'an end panel each side of it'); }),
  kase('Low window', { lay: 'straight', svc: { sink: base.sink }, win: [['back', 1500, 1000, 1000, 1400]] }, s => ok(!uppers(s, 'back').some(u => u.type === 'gap'), 'uppers carry on over a low window')),
  kase('Window at the corner', { lay: 'Lright', svc: {}, win: [['back', 3300, 900, 1050, 2100]] }, s => { ok(clear(uppers(s, 'back'), 3250, 4250), 'back uppers stop before it'); ok(!uppers(s, 'back').some(u => u.type === 'blind'), 'no blind corner there'); }),
  kase('Chimney hood', { lay: 'U', svc: base }, s => { const r = s.runs.find(r => r.kind === 'base' && r.wall === 'right'); let x = r.at, h; r.units.forEach(u => { if (u.hobD > 0) h = [x, x + u.w]; x += u.type === 'panel' ? 18 : u.w; }); ok(clear(uppers(s, 'right'), h[0], h[1]) && uppers(s, 'right').some(u => u.name === 'hood space' && u.a === h[0] && u.b === h[1]), `clear over the hob ${h}`); }),
  kase('Built-in hood gas', { lay: 'U', svc: base, hood: 'built' }, (s, p, t) => { const u = uppers(s, 'right').filter(u => u.rise > 0); ok(u.length === 1 && u[0].rise === 300 && u[0].w === 600, 'one raised cabinet, 300 up over gas'); ok(!/It needs/.test(t), 'no clearance warning'); }),
  kase('Built-in hood electric', { lay: 'straight', svc: { hob: ['back', 2200] }, fuel: 'electric', hood: 'built' }, s => ok(uppers(s, 'back').filter(u => u.rise === 200).length === 1, 'raised 200 over electric')),
  kase('No extractor', { lay: 'straight', svc: { hob: ['back', 2200] }, hood: 'none' }, (s, p, t) => { ok(solid(uppers(s, 'back')).length === uppers(s, 'back').length, 'uppers run through'); ok(/over the hob and starts 600 mm above the worktop. It needs 750/.test(t), 'warned: 600 is too low over gas'); }),
  kase('Galley', { lay: 'galley', svc: { hob: ['left', 1500] }, up: { right: 'none' }, win: [['left', 2300, 500, 1000, 2000]] }, s => ok(!uppers(s, 'right') && clear(uppers(s, 'left'), 2250, 2850), 'left only, window clear')),
  // over a window: raised by top + 50 - 1500, same top line, end panels on the full-height neighbours
  kase('Over the window', { lay: 'U', high: 1200, svc: { sink: base.sink }, win: [['back', 1500, 1000, 1050, 2100, 1]] }, async (s, p, t) => {
    const u = uppers(s, 'back'), o = u.filter(x => x.rise > 0), i = u.indexOf(o[0]);
    ok(o.length && o.every(x => x.rise === 650) && o[0].a === 1450 && o.at(-1).b === 2550 && !u.some(x => x.type === 'gap'), `raised 650 from 1450 to 2550, no gap: ${o.map(x => x.w)}`);
    ok(u[i - 1].type === 'panel' && !u[i - 1].rise && u[i + o.length].type === 'panel', 'full-height end panel each side'); ok(!/covers the window/.test(t), 'no warning');
    ok(/550 mm high, from 2150 to 2700/.test(await p.locator('#su-win-0-hint').textContent()), 'Setup says how high they are');
    ok(/Over window 1/.test(await p.locator('#p-list').textContent()), 'in the cut list'); await p.click('[data-tab="3d"]'); await p.waitForTimeout(1500); await shot(p, 'over-3d'); }),
  kase('Over an ordinary window', { lay: 'straight', svc: { sink: base.sink }, win: [['back', 1500, 1000, 1050, 2100, 1]] }, async (s, p) => {   // owner 2026-12-28: it did not fill the space
    const r = () => state(p).then(k => k.runs.find(q => q.kind === 'wall').height), hint = () => p.locator('#su-win-0-hint').textContent();
    ok(await r() === 950 && uppers(s, 'back').some(u => u.rise === 650) && !solid(uppers(s, 'back')).every(u => !u.rise), 'filled: 300 mm cabinets above it'); ok(/now 950 mm high instead of 720 mm/.test(await hint()), 'and says all of them are higher');
    await p.fill('#su-win-0-top', '2200'); await p.locator('#su-win-0-top').blur(); await p.waitForTimeout(400); ok(await r() === 1050, 'a higher window: higher again');
    await p.selectOption('#su-win-0-over', ''); await p.waitForTimeout(400); ok(await r() === 720 && uppers(await state(p), 'back').some(u => u.name === 'window'), 'Stop each side puts the height back');
    await p.evaluate(() => { const k = JSON.parse(localStorage['nwd-smart-kitchen']); k.setup.ceil = 2400; k.edited = false; localStorage['nwd-smart-kitchen'] = JSON.stringify(k); }); await p.reload(); await p.waitForTimeout(500); await p.click('[data-tab=setup]');
    await p.selectOption('#su-win-0-over', '1'); await p.waitForTimeout(400); ok(await r() === 720 && /measured ceiling is 2400 mm, so there is no room/.test(await hint()), 'no room under a low ceiling: says why');
    await p.fill('#su-win-0-top', '2090'); await p.locator('#su-win-0-top').blur(); await p.waitForTimeout(400); ok(await r() === 850, 'just enough under the ceiling: goes no higher than 50 mm below it');
    await p.evaluate(() => { const k = JSON.parse(localStorage['nwd-smart-kitchen']); k.edited = true; localStorage['nwd-smart-kitchen'] = JSON.stringify(k); }); await p.reload(); await p.waitForTimeout(500); await p.click('[data-tab=setup]'); ok(/changed the runs by hand/.test(await hint()), 'hand-changed runs: says to rebuild');
  }),
  kase('Over, back corner', { lay: 'Lleft', high: 1200, svc: {}, win: [['back', 100, 1400, 1050, 2100, 1]] }, s => { const u = uppers(s, 'back'), l = uppers(s, 'left'); ok(u[0].type === 'blind' && u[0].rise === 650 && l[0].type === 'panel' && !l[0].rise, 'raised corner cabinet; the side run is finished with an end panel'); }),
  kase('Over, side corner', { lay: 'U', high: 1200, svc: {}, win: [['left', 100, 1200, 1050, 2100, 1]] }, s => { const l = uppers(s, 'left'); ok(uppers(s, 'back')[0].type === 'blind' && !uppers(s, 'back')[0].rise && l[0].type === 'filler' && l[0].rise === 650, 'full corner cabinet, raised filler and cabinets on the side'); }),
  kase('Over to the wall', { lay: 'straight', high: 1200, svc: {}, win: [['back', 3200, 900, 1050, 2100, 1]] }, s => { const u = uppers(s, 'back'); ok(u.at(-1).rise === 650 && u.at(-1).b === 4300, 'the narrow strip by the wall joins the raised cabinets'); }),
  kase('Over two windows', { lay: 'straight', high: 1200, svc: {}, win: [['back', 800, 900, 1050, 2100, 1], ['back', 1900, 900, 1050, 2000, 1]] }, s => { const u = uppers(s, 'back'); ok(!u.some(x => x.type === 'gap') && u.filter(x => x.type === 'wall' && x.a < 2850 && x.b > 750).every(x => x.rise >= 550), 'both kept clear'); }),
  kase('One over, one open', { lay: 'straight', high: 1200, svc: {}, win: [['back', 600, 700, 1050, 2100, 1], ['back', 2500, 800, 1050, 2100]] }, s => { const u = uppers(s, 'back'); ok(u.some(x => x.rise === 650) && clear(u, 2450, 3350), 'one carries on, one stops'); }),
  kase('Over with hoods', { lay: 'straight', high: 1200, hood: 'built', svc: { hob: ['back', 1000] }, win: [['back', 1800, 1000, 1050, 2100, 1]] }, s => { const u = uppers(s, 'back'); ok(u.some(x => x.rise === 300) && u.some(x => x.rise === 650), 'hood cabinet and window cabinets on one wall'); }),
  kase('Hob under the window', { lay: 'straight', high: 1200, hood: 'chimney', svc: { hob: ['back', 2000] }, win: [['back', 1500, 1000, 1050, 2100, 1]] }, s => ok(uppers(s, 'back').some(x => x.name === 'hood space'), 'the chimney still gets its space')),
  kase('Over at a part end', { lay: 'straight', high: 1200, svc: {}, up: { back: [1000, 3000] }, win: [['back', 800, 900, 1050, 2100, 1]] }, s => { const u = uppers(s, 'back'); ok(u[0].type === 'panel' && u[0].rise === 650 && u[0].a === 1000, 'the open end above the window gets a short end panel'); }),
  (async () => { // Runs switches
    const p = await page(); await setup(p, { lay: 'straight', svc: { sink: base.sink } }); const n = await pieces(p);
    await p.click('[data-tab=runs]'); await p.locator('#runPills button', { hasText: 'wall cabinets' }).click();
    await p.locator('[data-gap]').nth(1).click(); await p.waitForTimeout(400); const g = await pieces(p); await shot(p, 'runs-gap'); ok(g < n, `Turn into a gap: ${n} to ${g}`);
    await p.click('[data-ungap]'); await p.waitForTimeout(400); ok(await comes(p, n), 'Bring the cabinet back');
    await p.click('[data-hide]'); await p.waitForTimeout(400); const h = await pieces(p); await shot(p, 'runs-off'); ok(h < g && !/upper/.test(await p.locator('#p-list').textContent()), `run switched off: ${h}, no uppers in the list`);
    await p.reload(); await p.waitForTimeout(500); ok(await pieces(p) === h, 'still off after a reload');
    await p.click('[data-tab=runs]'); await p.locator('#runPills button', { hasText: 'wall cabinets' }).click(); await p.click('[data-hide]'); await p.waitForTimeout(400); ok(await comes(p, n), 'switched back on: same pieces');
    // a hand change onto a window is warned about, not moved
    await p.click('[data-tab=setup]'); await p.click('#addWin'); await p.fill('#su-win-0-at', '1500'); await p.fill('#su-win-0-w', '900'); await p.waitForTimeout(400);
    ok(/covers the window on the back wall/.test(await p.locator('#planBig').textContent()) && await comes(p, n), 'hand-changed kitchen: window warned about, nothing moved');
  })(),
  (async () => { // typing: focus stays, bad entries explained
    const p = await page('#kitchen', 375); await setup(p, { lay: 'U', svc: base, up: { back: [1000, 3000] }, hood: 'built', win: [['left', 1500, 900, 1050, 2100]] });
    await p.locator('#su-win-0-w').click(); await p.keyboard.press('Control+A'); await p.keyboard.type('9000'); ok(await p.evaluate(() => document.activeElement.id) === 'su-win-0-w', 'cursor stays in the box while typing');
    await p.keyboard.press('Tab'); await p.waitForTimeout(200); ok(/within the 3200 mm wall/.test(await p.locator('#su-win-0-err').textContent()) && await p.locator('#su-next').isDisabled(), 'a window longer than its wall is explained');
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 375, 'phone: no sideways scroll'); await shot(p, 'phone');
    await p.click('[data-delwin="0"]'); await p.waitForTimeout(300); ok(!(await p.locator('#su-next').isDisabled()), 'removing the window clears it');
  })(),
  (async () => { for (const [q, n] of [['#prampram', 479], ['#prampram-laundry', 38]]) { const p = await page(q); await p.waitForTimeout(400); ok(await pieces(p) === n && !/over the hob and starts|chimney hood goes/.test(await warns(p)), `${q} still ${n} pieces, no new hood warnings`); } })(),
  (async () => { // a kitchen saved before today, hob on, no hood setting
    const p = await page(); await setup(p, { lay: 'U', svc: base, hood: 'none' }); const n = await pieces(p);
    await p.evaluate(() => { const k = JSON.parse(localStorage.getItem('nwd-smart-kitchen')); delete k.setup.up; delete k.setup.windows; delete k.setup.hood; localStorage.setItem('nwd-smart-kitchen', JSON.stringify(k)); });
    await p.reload(); await p.waitForTimeout(500); await p.click('[data-tab=setup]'); await p.fill('#su-bd', '561'); await p.fill('#su-bd', '560'); await p.waitForTimeout(400);
    ok(await pieces(p) === n && !/over the hob and starts/.test(await warns(p)), 'an older saved kitchen rebuilds with the same pieces and no new warning');
  })(),
]);
{ // a measured room opened while another kitchen is on screen: its own sizes stay (2026-12-28, the old boxes were read back in)
  const p = await page(); await setup(p, { lay: 'straight', svc: { sink: base.sink }, win: [['back', 900, 800, 1000, 1900]] });
  await p.evaluate(() => { const r = RoomPlan.blank(), w = r.walls[0], add = (t, o) => w.items.push(Object.assign(RoomPlan.newItem(t), o)); r.h = 2700; w.len = 4000; add('window', { at: 1400, w: 1200, sill: 1050, top: 2100 }); add('sink', { at: 2100, h: 450 }); const h = RoomPlan.handover(r, { kind: 'kitchen', walls: [0] }); localStorage.setItem('nwd-room-handoff', JSON.stringify({ at: Date.now(), setup: h.setup, room: { file: 0, name: 'T', mark: 'x', notes: h.notes } })); });
  await p.reload(); await p.waitForTimeout(500); await p.selectOption('#su-win-0-over', '1'); await p.waitForTimeout(400); const s = (await state(p)).setup, o = s.windows[0];
  ok(o.at === 1400 && o.w === 1200 && o.top === 2100 && s.svc.sink.at === 2100 && s.ceil === 2700, 'a measured room keeps its own window and pipes ' + JSON.stringify([o, s.svc.sink])); ok(uppers(await state(p), 'back').some(u => u.rise === 650), 'and the space above its window is filled'); await shot(p, 'from-room'); await p.context().close();
}
ok(!errors.length, 'no script errors ' + [...new Set(errors)].join(' | '));
await b.close(); server.close(); console.log(bad ? bad + ' FAILED' : 'All upper cabinet checks passed'); process.exit(bad ? 1 : 0);
