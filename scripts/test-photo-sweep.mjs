// The weekly clean-up of room photos (concierge-api sweepRoomPhotos), run on a pretend store: node scripts/test-photo-sweep.mjs
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../concierge-api/src/index.js', import.meta.url)), worker = (await import('data:text/javascript;base64,' + src.toString('base64'))).default;
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' ' + JSON.stringify(x))); };
const K = c => c.repeat(20), DAY = 86400000, A = '233200000001', B = '233200000002', R = new Map(), P = 'concierge/photos/';
const put = (k, days) => { for (const s of ['', '-s']) R.set(P + k + s, { uploaded: new Date(Date.now() - days * DAY), v: 'x' }); };
let rooms = [], broken = false;
const env = { MEDIA: {
  list: async ({ prefix, cursor }) => { const l = [...R].filter(([k]) => k.startsWith(prefix)).sort(), i = +cursor || 0; return { objects: l.slice(i, i + 3).map(([key, o]) => ({ key, uploaded: o.uploaded })), truncated: l.length > i + 3, cursor: String(i + 3) }; },
  get: async k => R.has(k) ? { text: async () => R.get(k).v } : null, put: async (k, v) => { R.set(k, { uploaded: new Date(), v }); }, delete: async k => { for (const x of [].concat(k)) R.delete(x); }
}, DB: { prepare: q => { const s = { bind: () => s, run: async () => ({}), first: async () => null, all: async () => { if (/member_files WHERE tool = 'room'/.test(q)) { if (broken) throw new Error('down'); return { results: rooms }; } return { results: [] }; } }; return s; } } };
const week = async () => { const w = []; await worker.scheduled({ cron: '0 3 * * SUN' }, env, { waitUntil: x => w.push(x) }); await Promise.all(w); }, has = k => R.has(P + k) && R.has(P + k + '-s');
const room = (phone, ...k) => ({ member_phone: phone, data: JSON.stringify({ walls: [{ ph: k.map(x => ({ k: x, c: '' })) }] }) });
put(`${A}/${K('a')}`, 90); put(`${A}/${K('b')}`, 90); put(`${A}/${K('c')}`, 3); put(`${B}/${K('a')}`, 90); R.set('concierge/members/1.jpg', { uploaded: new Date(0), v: 'x' }); rooms = [room(A, K('a'))];
await week(); ok([`${A}/${K('a')}`, `${A}/${K('b')}`, `${A}/${K('c')}`, `${B}/${K('a')}`].every(has), 'first week unused: nothing is deleted', [...R.keys()]);
rooms = [room(A, K('a')), room(B, K('a'))]; await week(); ok(has(`${A}/${K('a')}`) && has(`${B}/${K('a')}`), 'in use, or used again (Undo): kept'); ok(!R.has(P + `${A}/${K('b')}`) && !R.has(P + `${A}/${K('b')}-s`), 'unused two weeks running and old: both copies go'); ok(has(`${A}/${K('c')}`), 'a new photo not in a room yet: kept');
rooms = [room(A, K('a'))]; await week(); broken = true; const e = console.error; console.error = () => {}; await week(); console.error = e; ok(has(`${B}/${K('a')}`), 'the database does not answer: nothing is deleted'); broken = false; await week(); ok(!R.has(P + `${B}/${K('a')}`) && has(`${A}/${K('a')}`), "another member's key of the same name does not protect it");
ok(R.has('concierge/members/1.jpg'), 'other pictures are never touched'); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
