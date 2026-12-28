// The measured room's sums (js/room.js): plan, closing, corners, checks and what is handed to the Smart Generator.
import '../js/room.js';
const R = globalThis.RoomPlan; let bad = 0;
const ok = (c, m, x) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c || x === undefined ? '' : ' ' + JSON.stringify(x))); };
const wall = (len, o) => ({ ...R.newWall(), len, ...o }), it = (t, at, o) => ({ ...R.newItem(t), at, ...o });
const room = (walls, h = 2900) => ({ v: 1, h, notes: '', walls });
const box = () => room([wall(4000), wall(3000), wall(4000), wall(3000)]);
ok(R.closing(box()).closed, 'four walls close'); let r = box(); r.walls[2].len = 3900; ok(!R.closing(r).closed && R.check(r).some(c => c.bad && /100 mm along Wall 1/.test(c.text)), 'a wall 100 short is caught', R.check(r));
r = box(); r.walls[2].len = 4015; ok(R.closing(r).closed, '15 mm out is a tape measure, not a mistake');
ok(R.finish(room([wall(4000), wall(3000)])).map(w => w.len).join() === '4000,3000', 'two walls: the other two worked out');
ok(R.finish(room([wall(4000), wall(3000), wall(4000)])).map(w => w.len).join() === '3000', 'three walls: the last worked out');
// an L-shaped room: outside corner after wall 3
const ell = [wall(5000), wall(4000), wall(2000), wall(1500, { turn: 'r' })]; ell[2].turn = 'r'; const L = room([wall(5000), wall(4000), wall(2000), wall(1500, { turn: 'l' }), wall(3000), wall(2500)]);
ok(R.closing(L).closed, 'L-shaped room with an outside corner closes', R.closing(L));
ok(R.finish(room(L.walls.slice(0, 5)))[0].len === 2500 && R.finish(room(L.walls.slice(0, 4))).map(w => w.len).join() === '3000,2500', 'and its last walls are worked out');
r = box(); r.walls[0].diag = 5000; ok(R.corner(r, 0) === 0, '3-4-5: square'); r.walls[0].diag = 5024; ok(R.corner(r, 0) > 5 && R.corner(r, 0) < 8, 'longer diagonal: the corner opens', R.corner(r, 0)); r.walls[0].diag = 9000; ok(Number.isNaN(R.corner(r, 0)), 'impossible diagonal is refused');
r = box(); r.walls[0].items = [it('window', 3500, { w: 900, sill: 1000, top: 2100 }), it('door', '', {})]; let c = R.check(r); ok(c.some(x => /400 mm past the end/.test(x.text)) && c.some(x => /door.*still needs where it is and width and top height/.test(x.text)), 'window past the wall and a half-filled door', c);
r = box(); r.walls[0].items = [it('window', 1000, { from: 'r', w: 900, sill: 1000, top: 2100 })]; ok(R.leftOf(r.walls[0], r.walls[0].items[0]) === 2100, 'measured from the right hand corner');
r.walls[0].items.push(it('door', 1500, { w: 800, top: 2100 })); ok(R.check(r).some(x => /overlap by 200 mm/.test(x.text)), 'door and window overlap');
// ---- handover: directions matter most ----
r = box(); // left wall = wall 4 (walked towards the back corner), back = wall 1, right = wall 2
r.walls[3].items = [it('sink', 700)]; r.walls[0].items = [it('hob', 1500), it('window', 2000, { w: 1000, sill: 1050, top: 2100 })]; r.walls[1].items = [it('dw', 900), it('door', 2000, { w: 900, top: 2100 })];
let h = R.handover(r, { kind: 'kitchen', walls: [0, 1, 3] }); ok(h.setup && h.setup.layout === 'U' && JSON.stringify(h.setup.walls) === '{"back":4000,"left":3000,"right":2000}', 'U: right wall stops at the door', h);
ok(h.setup.svc.sink.wall === 'left' && h.setup.svc.sink.at === 2300 && h.setup.svc.dw.at === 900 && h.setup.svc.hob.at === 1500, 'left wall is turned round (700 from its far end = 2300 from the corner), right wall is not', h.setup.svc);
ok(h.setup.windows[0].at === 2000 && h.setup.windows[0].wall === 'back', 'window carried');
h = R.handover(r, { kind: 'kitchen', walls: [0, 3] }); ok(h.setup.layout === 'Lleft', 'walls 1 and 4: L to the left', h.setup); h = R.handover(r, { kind: 'kitchen', walls: [0, 1] }); ok(h.setup.layout === 'Lright', 'walls 1 and 2: L to the right');
h = R.handover(r, { kind: 'kitchen', walls: [1, 3] }); ok(h.setup.layout === 'galley' && h.setup.walls.back === 4000 && h.setup.walls.left === 3000, 'facing walls: galley', h);
h = R.handover(r, { kind: 'wardrobe', walls: [1] }); ok(h.setup.layout === 'alone' && h.setup.walls.back === 2000 && h.setup.h === 2400 && !h.setup.ceil, 'wardrobe on a wall with a door: the clear stretch', h);
h = R.handover(r, { kind: 'wardrobe', walls: [0], ceil: true }); ok(h.setup.layout === 'builtin' && h.setup.ceil && h.setup.h === 2900 && h.notes.some(x => /^Window/.test(x)), 'wall to wall, up to the ceiling, window mentioned', h);
r.walls[0].mid = 3980; h = R.handover(r, { kind: 'wardrobe', walls: [0] }); ok(h.setup.walls.back === 3980, 'the narrowest measure is used'); r.walls[0].mid = '';
h = R.handover(r, { kind: 'laundry', walls: [2] }); ok(h.setup && h.ask.length === 2, 'nothing recorded: it asks', h);
h = R.handover(room([wall(4000)], ''), { kind: 'kitchen', walls: [0] }); ok(h.stop.length === 1 && !h.setup, 'no ceiling: stops', h);
ok(!R.handover(L, { kind: 'kitchen', walls: [3, 4] }).setup && !R.handover(box(), { kind: 'kitchen', walls: [0, 1, 2, 3] }).setup, 'outside corner and four walls are refused');
r = box(); r.walls[1].items = [it('door', 300, { w: 900, top: 2100 })]; ok(/only 300 mm from the corner/.test(R.handover(r, { kind: 'kitchen', walls: [0, 1] }).stop[0]), 'door too near the corner stops it');
r = box(); const m = R.mark(r); r.notes = 'x'; ok(R.mark(r) === m, 'notes do not change the mark'); r.walls[0].len = 4001; ok(R.mark(r) !== m, 'a size does');
let threw = false; try { R.clean({ walls: 'x' }); } catch { threw = true; } ok(threw && R.clean({ walls: [{ len: '3000', items: [{ t: '__proto__' }, { t: 'door', at: 5, w: 'x' }] }] }).walls[0].items.length === 1, 'a strange file is refused or cleaned');
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
