// Presses every visible button once on the tool and member pages and lists the ones that throw an error or change nothing at all.
// LOCAL Worker on 8787 only (it creates and deletes things in the test member's account). Run: node scripts/review-buttons.mjs [page filter]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const PORT = 8785, U = `http://localhost:${PORT}`, API = 'http://localhost:8787/api', only = process.argv[2] || '', who = process.env.PHONE || '233200000001';
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2' };
const root = new URL('../dist/', import.meta.url), server = createServer((q, a) => { let f = decodeURIComponent(q.url.split('?')[0]).slice(1); if (!/\.\w+$/.test(f)) f += f.endsWith('/') || !f ? 'index.html' : '.html'; readFile(new URL(f, root)).then(d => { a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); a.end(d); }, () => { a.writeHead(404); a.end(); }); }).listen(PORT);
const T = (await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'content-type': 'application/json', origin: U }, body: JSON.stringify({ phone: who, pin: '13579' }) })).json()).token; if (!T) { console.log('no login'); process.exit(1); }
const tabs = ['directory', 'jobs', 'services', 'tools', 'safety', 'sourcing', 'academy', 'support'];
let list = [['cut-sheet visitor', '/cut-sheet.html', 0], ['cut-sheet member', '/cut-sheet.html', 1], ['invoices', '/invoice-generator.html', 1], ['pricing', '/carpenter-pricing.html', 1], ['measure', '/concierge/measure.html', 1], ['measure room', '/concierge/measure.html#new', 1], ['home', '/concierge/profile.html', 1], ['home edit', '/concierge/profile.html#profile', 1], ['home projects', '/concierge/profile.html#projects', 1], ['planner', '/wardrobe-planner', 0], ['estimator', '/wardrobe-estimator', 0], ['register', '/concierge/register', 0], ['hire', '/hire', 0], ['contact', '/contact', 0], ['wardrobes', '/wardrobes', 0], ['portfolio', '/portfolio', 0], ['homepage', '/', 0], ['admin', '/concierge/admin.html', 1],
  ...['wardrobe', 'kitchen', 'laundry', 'furniture'].map(m => ['smart ' + m, '/smart-generator.html?m=' + m + (m === 'wardrobe' ? '' : '#' + m), 1]), ['smart visitor', '/smart-generator.html?m=wardrobe', 0], ...tabs.map(t => ['directory ' + t, '/concierge/directory.html#' + t, 1])].filter(x => x[0].includes(only));
const b = await chromium.launch(), res = {};
async function sweep([name, path, mem]) {
  const c = await b.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true }); await c.route(/googletagmanager|google-analytics|ahrefs|wa\.me|paystack|\/api\/(lead|public|pay)/, r => r.abort());
  await c.addInitScript(t => { if (location.protocol === 'about:') return; localStorage.setItem('nwd-api-override', 'http://localhost:8787/api'); localStorage.setItem('nwd-changelog-seen', '999'); if (t) localStorage.setItem('nwd-concierge-token', t); window.print = () => { window.__p = 1; }; window.open = () => { window.__p = 1; return null; }; HTMLInputElement.prototype.click = new Proxy(HTMLInputElement.prototype.click, { apply(f, t, a) { if (t.type === 'file') { window.__p = 1; return; } return Reflect.apply(f, t, a); } }); }, mem ? T : '');
  const p = await c.newPage(); let last = '', did = 0; const out = res[name] = { n: 0, err: new Set(), none: new Set() };
  p.on('pageerror', e => out.err.add('"' + last + '": ' + e.message.slice(0, 160))); p.on('dialog', d => { did++; (name === 'admin' ? d.dismiss() : d.accept(d.defaultValue() || (d.type() === 'prompt' ? 'Test' : ''))).catch(() => {}); }); p.on('request', () => did++); p.on('download', () => did++); p.on('filechooser', () => did++);
  const go = async () => { last = 'page load'; await p.goto(U + '/404-none').catch(() => {}); await p.goto(U + path, { waitUntil: 'load' }); await p.waitForTimeout(/pricing/.test(path) ? 2600 : 1000); };
  await go(); const done = new Set(), end = Date.now() + 42000;
  while (Date.now() < end) {
    const t = await p.evaluate(seen => { const top = [...document.querySelectorAll('dialog[open]')].pop(), scope = top || document; for (const e of scope.querySelectorAll('button,summary,[role=button],[onclick]:not(input)')) { if (e.disabled || !e.checkVisibility({ visibilityProperty: true }) || !e.getClientRects().length) continue; const text = (e.innerText || e.getAttribute('aria-label') || e.title || '').trim().replace(/\s+/g, ' ').slice(0, 50), k = text.replace(/\d+/g, '#') + '|' + (e.id || String(e.className && e.className.baseVal !== undefined ? '' : e.className).slice(0, 30)); if (seen.includes(k) || /log ?out|sign out/i.test(text)) continue; document.querySelectorAll('[data-rv]').forEach(x => x.removeAttribute('data-rv')); e.setAttribute('data-rv', '1'); return { k, text: text || e.outerHTML.slice(0, 70) }; } return null; }, [...done]).catch(() => null);
    if (!t) { if (await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); if (d) d.close(); return !!d; }).catch(() => false)) continue; break; }
    done.add(t.k); last = t.text; out.n++; const at = p.url(); did = 0;
    const before = await p.evaluate(() => { window.__p = 0; window.__m = 0; if (window.__o) window.__o.disconnect(); const e = document.querySelector('[data-rv]'); window.__pressed = e.matches('[aria-pressed=true],[aria-selected=true],[aria-current],.on,.active,.current'); window.__o = new MutationObserver(l => { window.__m += l.filter(x => x.attributeName !== 'data-rv').length; }); window.__o.observe(document, { subtree: true, childList: true, attributes: true, characterData: true }); return [scrollY, document.activeElement === document.body]; });
    await p.evaluate(() => document.querySelector('[data-rv]').click()).catch(() => {}); await p.waitForTimeout(170);
    if (p.url().split('#')[0] !== at.split('#')[0]) { await go(); continue; }
    const after = await p.evaluate(() => ({ m: window.__m, p: window.__p, y: scrollY, on: window.__pressed })).catch(() => null);
    if (after && !after.m && !after.p && !did && after.y === before[0] && !after.on) { await p.waitForTimeout(500); if (!did && !(await p.evaluate(() => window.__m || window.__p || scrollY !== 0 && 0).catch(() => 1))) out.none.add(t.text); }
  }
  await c.close();
}
const q = [...list]; await Promise.all(Array.from({ length: 8 }, async () => { while (q.length) { const x = q.shift(); try { await sweep(x); } catch (e) { (res[x[0]] ||= { n: 0, err: new Set(), none: new Set() }).err.add('STOPPED ' + e.message.slice(0, 140)); } } }));
await b.close(); server.close();
for (const [n, r] of Object.entries(res)) { console.log(n + ': ' + r.n + ' pressed' + (r.err.size ? '\n   ERROR ' + [...r.err].join('\n   ERROR ') : '') + (r.none.size ? '\n   nothing happens: ' + [...r.none].join(' / ') : '')); }
process.exit(0);
