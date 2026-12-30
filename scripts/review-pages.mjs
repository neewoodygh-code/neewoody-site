// Broad check of every page in dist/ (run `npm run build` first): script errors, missing files, dead links and #targets, buttons that call
// a function that does not exist, sideways scroll at 375 and 1440. Logged out, then as the test member against a LOCAL Worker on 8787
// (phone and PIN as in test-projects.mjs; skipped without it). Run: node scripts/review-pages.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const D = fileURLToPath(new URL('../dist/', import.meta.url)).replace(/\\/g, '/'), PORT = 8784, U = `http://localhost:${PORT}`, API = 'http://localhost:8787/api';
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', woff2: 'font/woff2', mp4: 'video/mp4', pdf: 'application/pdf', json: 'application/json', ico: 'image/x-icon' };
const redirects = readFileSync(D + '_redirects', 'utf8').split('\n').map(l => l.trim().split(/\s+/)).filter(l => l[0] && l[0][0] === '/' && l[1]);
const file = path => { path = decodeURIComponent(path.split(/[?#]/)[0]); const c = path.endsWith('/') ? [path + 'index.html'] : [path, path + '.html', path + '/index.html']; return c.find(x => /\.\w+$/.test(x) && existsSync(D + x.slice(1))); };
const moved = path => redirects.find(r => r[0].endsWith('*') ? path.startsWith(r[0].slice(0, -1)) : r[0] === path);
const server = createServer((q, a) => { const f = file(q.url); if (!f) { a.writeHead(404); return a.end(); } readFile(D + f.slice(1)).then(d => { a.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); a.end(d); }); }).listen(PORT);
const pages = (await readdir(D, { recursive: true })).map(f => f.replace(/\\/g, '/')).filter(f => f.endsWith('.html') && !/^(dispatch|pricing|admin|google|\w{30}\.html)/.test(f));
let T = ''; try { T = (await (await fetch(API + '/auth/login', { method: 'POST', headers: { 'content-type': 'application/json', origin: U }, body: JSON.stringify({ phone: '233200000001', pin: '13579' }) })).json()).token || ''; } catch (e) {}
const b = await chromium.launch(), found = new Map(), links = new Map(), ids = new Map();
const note = (page, what) => { const k = what; if (!found.has(k)) found.set(k, new Set()); found.get(k).add(page); };
async function visit(member, w, list) {
  const c = await b.newContext({ viewport: { width: w, height: 900 } }); await c.route(/googletagmanager|google-analytics|ahrefs|cloudflareinsights/, r => r.abort());
  await c.addInitScript(t => { if (location.protocol === 'about:') return; localStorage.setItem('nwd-api-override', 'http://localhost:8787/api'); if (t) localStorage.setItem('nwd-concierge-token', t); }, member ? T : '');
  const p = await c.newPage(); let at = '';
  p.on('pageerror', e => note(at, 'script error: ' + e.message.slice(0, 200))); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) note(at, 'console: ' + m.text().slice(0, 200)); });
  p.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url()) && !(r.status() === 401 && !member)) note(at, r.status() + ' ' + r.url().replace(U, '').slice(0, 160)); }); p.on('dialog', d => d.dismiss());
  while (list.length) { const f = list.shift(); at = (member ? 'member ' : '') + w + ' ' + f;
    try { await p.goto(U + '/' + f, { waitUntil: 'load', timeout: 20000 }); } catch (e) { note(at, 'did not load: ' + e.message.slice(0, 80)); continue; }
    await p.waitForTimeout(700); if (!p.url().startsWith(U)) continue;
    const r = await p.evaluate(() => {
      const bad = new Set(); document.querySelectorAll('*').forEach(e => { for (const a of e.attributes) if (/^on/.test(a.name)) { try { new Function(a.value); } catch (x) { bad.add('handler does not parse: ' + a.value.slice(0, 80)); } for (const m of a.value.replace(/'[^']*'|"[^"]*"/g, '').matchAll(/(?:^|[^.\w$])([A-Za-z_$][\w$]*)\s*\(/g)) if (!/^(if|for|function|return|switch|while|typeof)$/.test(m[1])) { let t; try { t = eval('typeof ' + m[1]); } catch (x) { t = '?'; } if (t !== 'function') bad.add('button calls a missing function: ' + m[1]); } } });
      document.querySelectorAll('img').forEach(i => { if (i.complete && !i.naturalWidth && i.getAttribute('src') && i.loading !== 'lazy') bad.add('picture not shown: ' + i.getAttribute('src').slice(0, 100)); });
      if (document.documentElement.scrollWidth > innerWidth + 1) bad.add('scrolls sideways at ' + innerWidth + ' by ' + (document.documentElement.scrollWidth - innerWidth));
      return { bad: [...bad], links: [...document.querySelectorAll('a[href]')].map(a => a.href), src: [...document.querySelectorAll('img[src],source[src],video[src],video[poster]')].map(i => i.src || i.poster), ids: [...document.querySelectorAll('[id]')].map(e => e.id), title: document.title }; });
    r.bad.forEach(x => note(at, x)); if (!r.title) note(at, 'no title'); ids.set(f, new Set([...(ids.get(f) || []), ...r.ids]));
    [...r.links, ...r.src].forEach(h => { if (h.startsWith(U)) { const k = h.slice(U.length); if (!links.has(k)) links.set(k, at); } else if (/^https?:\/\/(www\.)?neewoodygh\.com/.test(h)) { const k = h.replace(/^https?:\/\/(www\.)?neewoodygh\.com/, '') || '/'; if (!links.has(k)) links.set(k, at); } else if (/^(#|javascript:|undefined|https?:\/\/undefined)/.test(h) || /undefined|null$|NaN/.test(h)) note(at, 'odd link ' + h.slice(0, 80)); }); }
  await c.close();
}
const a = [...pages], m = [...pages], phone = [...pages], priv = pages.filter(f => /concierge|generator|cut-sheet|pricing|tools/.test(f));
await Promise.all([visit(0, 1440, a), visit(0, 1440, a), visit(0, 375, phone), visit(0, 375, phone), ...(T ? [visit(1, 1440, priv), visit(1, 375, [...priv])] : [])]);
for (const [h, from] of links) { const [path, hash] = h.split('#'), f = file(path || '/'); if (!f) { if (!moved(path.split('?')[0])) note(from, 'dead link ' + h.slice(0, 120)); } else if (hash && f.endsWith('.html') && !/^\/(concierge\/|smart|cut-sheet|carpenter|invoice)/.test(f) && ids.has(f.slice(1)) && !ids.get(f.slice(1)).has(decodeURIComponent(hash))) note(from, 'link to a missing place on the page ' + h); }
await b.close(); server.close();
console.log(pages.length + ' pages, ' + links.size + ' links and files' + (T ? ', logged out and as a member' : ', logged out only')); for (const [k, v] of found) console.log('- ' + k + '   [' + v.size + '] ' + [...v].slice(0, 4).join(', '));
process.exit(found.size ? 1 : 0);
