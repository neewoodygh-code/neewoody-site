// For the browser tests: no web fonts, and one kept copy of the unpkg files (React, Babel), so a slow connection cannot fail a test.
import { readFile, writeFile } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
const have = {};
async function lib(url) {
  const f = join(tmpdir(), 'nwd-test-' + url.replace(/\W+/g, '_') + '.js');
  try { return await readFile(f); } catch { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const d = Buffer.from(await r.arrayBuffer()); await writeFile(f, d); return d; }
}
export async function offline(ctx) {
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ contentType: 'text/css', body: '' }));
  await ctx.route(/unpkg\.com/, async r => { const u = r.request().url(); r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: await (have[u] ||= lib(u)) }); });
}
