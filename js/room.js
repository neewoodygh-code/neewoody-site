/* © 2015–2026 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see https://neewoodygh.com/terms */
/* A measured room (2026-12-28, owner: "draw walls and spaces while on a callout for measurements … hand over to smart
 * generator if inputs are done right"). Sums only, no page code: used by concierge/measure.html and smart-generator.html.
 * All sizes in mm. You go round the room to the right, facing each wall from inside:
 *   room = { v:1, h: ceiling, notes, walls: [wall] }
 *   wall = { len, mid, top (same wall measured at mid height and at the top), hl, hr (ceiling at its left and right end),
 *            diag (left end of this wall to the right end of the next), turn: 'r' inside corner | 'l' outside corner,
 *            open: no wall on this side, calc: worked out, not measured, items: [item] }
 *   item = { t, from: 'l'|'r', at (from that end of the wall to its near edge, or to its middle for a pipe or socket),
 *            w, top, sill, h, d, under, note }
 * Test: node scripts/test-room.mjs */
(function (root) {
  'use strict';
  // type: [name, plan letter, fields]; a type with no w is a point on the wall
  var T = {
    door: ['Door or opening', '', ['w', 'top']], window: ['Window', '', ['w', 'sill', 'top']],
    sink: ['Sink pipes', 'S', ['h']], dw: ['Dishwasher pipes', 'D', ['h']], wm: ['Washing machine pipes', 'W', ['h']],
    hob: ['Gas line or cooker switch', 'G', ['h']], dr: ['Dryer socket or vent', 'R', ['h']], socket: ['Socket or switch', 'E', ['h']],
    pillar: ['Pillar', '', ['w', 'd']], beam: ['Beam', '', ['w', 'd', 'under']], other: ['Something else', 'X', ['w', 'note']]
  };
  var F = { w: 'Width', top: 'Top, off the floor', sill: 'Bottom, off the floor', h: 'Height off the floor', d: 'How far it sticks out', under: 'Its underside, off the floor', note: 'What is it?' };
  var SVC = ['sink', 'dw', 'wm', 'hob', 'dr'], KIND = { kitchen: ['sink', 'dw', 'wm', 'hob'], laundry: ['sink', 'wm', 'dr'], wardrobe: [] };
  function n(v) { v = parseFloat(v); return isFinite(v) ? v : 0; }
  function has(v) { return v !== '' && v != null && isFinite(parseFloat(v)); }
  function wide(t) { return T[t][2].indexOf('w') >= 0; }
  function newWall() { return { len: '', mid: '', top: '', hl: '', hr: '', diag: '', turn: 'r', open: false, items: [] }; }
  function blank() { return { v: 1, h: '', notes: '', walls: [newWall()] }; }
  function newItem(t) { var o = { t: t, from: 'l', at: '' }; T[t][2].forEach(function (k) { o[k] = ''; }); return o; }
  // a file from somewhere else must have the right shape before the page draws it
  function clean(r) {
    if (!r || !Array.isArray(r.walls) || !r.walls.length || r.walls.length > 40) throw new Error('This file has no measured room in it.');
    var num = function (v) { return has(v) ? Math.max(0, Math.min(99999, parseFloat(v))) : ''; }, str = function (v, m) { return String(v == null ? '' : v).slice(0, m); };
    return { v: 1, h: num(r.h), notes: str(r.notes, 4000), walls: r.walls.map(function (w) {
      w = w || {}; var o = newWall();
      ['len', 'mid', 'top', 'hl', 'hr', 'diag'].forEach(function (k) { o[k] = num(w[k]); });
      o.turn = w.turn === 'l' ? 'l' : 'r'; o.open = !!w.open; if (w.calc) o.calc = true;
      o.items = (Array.isArray(w.items) ? w.items : []).slice(0, 40).filter(function (i) { return i && T.hasOwnProperty(i.t); }).map(function (i) {
        var q = newItem(i.t); q.from = i.from === 'r' ? 'r' : 'l'; q.at = num(i.at);
        T[i.t][2].forEach(function (k) { q[k] = k === 'note' ? str(i.note, 60) : num(i[k]); }); return q;
      });
      var ph = (Array.isArray(w.ph) ? w.ph : []).filter(function (p) { return p && /^[a-z0-9]{20}$/.test(p.k); }).slice(0, PHOTOS).map(function (p) { return { k: p.k, c: str(p.c, 120) }; });
      if (ph.length) o.ph = ph;   // photos of this wall: js/room-photos.js
      return o;
    }) };
  }
  var PHOTOS = 12;   // a wall
  function smallest(w) { return Math.min.apply(null, [w.len, w.mid, w.top].filter(function (v) { return n(v) > 0; }).map(n).concat(n(w.len) > 0 ? [] : [0])); }
  function leftOf(w, i) { var iw = wide(i.t) ? n(i.w) : 0; return i.from === 'r' ? n(w.len) - n(i.at) - iw : n(i.at); }
  function rightOf(w, i) { return leftOf(w, i) + (wide(i.t) ? n(i.w) : 0); }
  function ceilings(r, w) { return (w ? [w.hl, w.hr] : [].concat.apply([], r.walls.map(function (x) { return [x.hl, x.hr]; }))).concat([r.h]).filter(function (v) { return n(v) > 0; }).map(n); }
  function lowest(r, w) { var c = ceilings(r, w); return c.length ? Math.min.apply(null, c) : 0; }

  // ---------- the plan: each wall as a line, x right, y down, the room on the right hand side of the way you walk ----------
  var DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  function lines(r) {
    var x = 0, y = 0, d = 0;
    return r.walls.map(function (w) {
      var L = n(w.len), o = { x1: x, y1: y, d: d, x2: x + DIR[d][0] * L, y2: y + DIR[d][1] * L };
      x = o.x2; y = o.y2; d = (d + (w.turn === 'l' ? 3 : 1)) % 4; return o;
    });
  }
  var CLOSE = 20;   // mm: a room measured with a tape is allowed this much
  // does the last wall come back to where the first one started? gap = how far it misses, along and across
  function closing(r) {
    var l = lines(r), e = l[l.length - 1], d = (e.d + (r.walls[r.walls.length - 1].turn === 'l' ? 3 : 1)) % 4, full = r.walls.every(function (w) { return n(w.len) > 0; });
    var round = full && r.walls.length > 3 && d === 0;   // turned all the way round
    return { round: round, dx: e.x2, dy: e.y2, d: d, closed: round && Math.abs(e.x2) <= CLOSE && Math.abs(e.y2) <= CLOSE };
  }
  // the one or two walls still missing, worked out from the others; null when it can't be done
  function finish(r) {
    var c = closing(r); if (c.round || r.walls.length < 2 || !r.walls.every(function (w) { return n(w.len) > 0; })) return null;
    var along = -(c.dx * DIR[c.d][0] + c.dy * DIR[c.d][1]), p = DIR[(c.d + 1) % 4], across = -(c.dx * p[0] + c.dy * p[1]);
    var mk = function (L) { var w = newWall(); w.len = Math.round(L); w.calc = true; return w; };
    if (along < 50) return null;
    if (Math.abs(across) <= CLOSE && c.d === 3) return [mk(along)];
    if (across >= 50 && c.d === 2) return [mk(along), mk(across)];
    return null;
  }
  // the corner between a wall and the next one, from the diagonal: mm it runs out over 600 (+ opens, - closes); null = not measured
  function corner(r, i) {
    var w = r.walls[i], q = r.walls[i + 1] || (closing(r).closed ? r.walls[0] : null), a = n(w.len), b = q ? n(q.len) : 0, c = n(w.diag);
    if (!c || !a || !b || w.turn === 'l') return null;
    var cos = (a * a + b * b - c * c) / (2 * a * b); if (Math.abs(cos) > .5) return NaN;   // not a real corner: a wrong figure
    return Math.round(-600 * cos / Math.sqrt(1 - cos * cos));
  }
  function wname(i) { return 'Wall ' + (i + 1); }
  function iname(i) { return i.t === 'other' && i.note ? i.note : T[i.t][0]; }

  // ---------- checks while you are still there: [{ bad, wall, text }] ----------
  function check(r) {
    var out = [], add = function (bad, wall, text) { out.push({ bad: bad, wall: wall, text: text }); };
    r.walls.forEach(function (w, i) {
      var L = n(w.len), N = wname(i);
      if (!(L >= 50 && L <= 30000)) { add(true, i, has(w.len) ? N + ': ' + L + ' mm does not look like a wall. Check it.' : N + ' has no length yet.'); return; }
      var all = [w.len, w.mid, w.top].filter(function (v) { return n(v) > 0; }).map(n), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
      if (hi - lo > 100) add(true, i, N + ' differs by ' + (hi - lo) + ' mm between floor and top: measure it again.');
      else if (hi - lo >= 5) add(false, i, N + ' is ' + lo + ' mm at its narrowest and ' + hi + ' mm at its widest. The narrowest is used.');
      var c = ceilings(r, w); if (c.length > 1 && Math.max.apply(null, c) - Math.min.apply(null, c) > 300) add(true, i, N + ': its ceiling heights differ by more than 300 mm. Check them.');
      var k = corner(r, i);
      if (k !== null && k !== k) add(true, i, 'The diagonal at the end of ' + N + ' does not fit the two walls: measure it again.');
      else if (k && Math.abs(k) >= 5) add(false, i, 'The corner after ' + N + ' is not square: it ' + (k > 0 ? 'opens' : 'closes') + ' ' + Math.abs(k) + ' mm over 600 mm of depth.');
      var ok = [];
      w.items.forEach(function (it) {
        var nm = iname(it), miss = [];
        if (!has(it.at)) miss.push('where it is');
        T[it.t][2].forEach(function (q) { if (q !== 'note' && q !== 'h' && !(it.t === 'other') && !has(it[q])) miss.push(F[q].toLowerCase().replace(/, off the floor$/, ' height')); });
        if (miss.length) { add(true, i, N + ', ' + nm.toLowerCase() + ': still needs ' + miss.join(' and ') + '.'); return; }
        var a = leftOf(w, it), b = rightOf(w, it), H = lowest(r, w);
        if (a < -1 || b > L + 1) { add(true, i, N + ', ' + nm.toLowerCase() + ': goes ' + Math.round(a < 0 ? -a : b - L) + ' mm past the end of the wall.'); return; }
        if (it.t === 'window' && n(it.top) <= n(it.sill)) add(true, i, N + ', window: its top must be higher than its bottom.');
        if (H && Math.max(n(it.top), n(it.under), n(it.h)) > H) add(true, i, N + ', ' + nm.toLowerCase() + ': is higher than the ' + H + ' mm ceiling.');
        if (it.t === 'door' || it.t === 'window' || it.t === 'pillar') ok.push([a, b, nm.toLowerCase()]);
      });
      ok.sort(function (a, b) { return a[0] - b[0]; });
      for (var j = 1; j < ok.length; j++) if (ok[j][0] < ok[j - 1][1] - 1) add(true, i, N + ': the ' + ok[j - 1][2] + ' and the ' + ok[j][2] + ' overlap by ' + Math.round(ok[j - 1][1] - ok[j][0]) + ' mm.');
    });
    if (!ceilings(r).length) add(true, null, 'No ceiling height yet.');
    var c = closing(r);
    if (c.round && !c.closed) add(true, null, 'The walls do not meet: the last one misses the first corner by ' + [Math.abs(c.dx) > CLOSE ? Math.round(Math.abs(c.dx)) + ' mm along Wall 1' : '', Math.abs(c.dy) > CLOSE ? Math.round(Math.abs(c.dy)) + ' mm across the room' : ''].filter(Boolean).join(' and ') + '. Measure again before you leave.');
    if (r.walls.some(function (w) { return w.calc; })) add(false, null, r.walls.map(function (w, i) { return w.calc ? wname(i) : ''; }).filter(Boolean).join(' and ') + ': worked out from the other walls, not measured.');
    return out;
  }

  // ---------- handing over to the Smart Generator ----------
  // which chosen wall is the back, left and right as the Smart Generator sees a room; null when they don't meet
  function roles(r, sel) {
    var N = r.walls.length, loop = closing(r).closed, next = function (i) { return i + 1 < N ? i + 1 : loop ? 0 : -1; };
    var adj = function (a, b) { return next(a) === b && r.walls[a].turn !== 'l' && !r.walls[a].open && !r.walls[b].open; }, all = r.walls.map(function (w, i) { return i; });
    var door = function (i) { return r.walls[i].items.some(function (q) { return q.t === 'door'; }); };
    if (sel.length === 1) return { back: sel[0], shape: 'one' };
    if (sel.length === 2) for (var k = 0; k < 2; k++) {
      var a = sel[k], b = sel[1 - k];
      if (adj(a, b)) return smallest(r.walls[a]) >= smallest(r.walls[b]) ? { back: a, right: b, shape: 'L' } : { left: a, back: b, shape: 'L' };
    }
    if (sel.length === 2) {
      var m = []; [[0, 1], [1, 0]].forEach(function (o) { all.forEach(function (i) { if (adj(sel[o[0]], i) && adj(i, sel[o[1]])) m.push({ left: sel[o[0]], back: i, right: sel[o[1]], shape: 'two' }); }); });
      // seen from either end: take the end with the most wall before a door
      var clear = function (i, left) { var w = r.walls[i]; return w.items.reduce(function (a, q) { return q.t === 'door' ? Math.min(a, left ? n(w.len) - rightOf(w, q) : leftOf(w, q)) : a; }, n(w.len)); };
      var score = function (q) { return Math.min(clear(q.left, true), clear(q.right, false)) + (door(q.back) ? 0 : 1); };
      return m.sort(function (p, q) { return score(q) - score(p); })[0] || null;
    }
    if (sel.length === 3) { var mid = sel.filter(function (i) { var o = sel.filter(function (j) { return j !== i; }); return (adj(o[0], i) && adj(i, o[1])) || (adj(o[1], i) && adj(i, o[0])); });
      if (mid.length) { var B = mid.filter(function (i) { return !door(i); })[0]; if (B == null) B = mid[0]; var o2 = sel.filter(function (j) { return j !== B; }); return adj(o2[0], B) ? { left: o2[0], back: B, right: o2[1], shape: 'U' } : { left: o2[1], back: B, right: o2[0], shape: 'U' }; } }
    return null;
  }
  // o = { kind: kitchen | laundry | wardrobe, walls: [wall numbers from 0], ceil: wardrobes go up to the ceiling }
  // -> { stop: [what must be put right first], ask: [not recorded, fine if there is none], notes: [keep in mind], setup }
  function handover(r, o) {
    var stop = [], ask = [], notes = [], K = o.kind, ward = K === 'wardrobe', WN = { back: 'back wall', left: 'left wall', right: 'right wall' };
    var sel = (o.walls || []).filter(function (i, k, l) { return r.walls[i] && l.indexOf(i) === k; });
    if (!sel.length) return { stop: ['Choose the wall or walls that get units.'], ask: ask, notes: notes };
    if (sel.length > 3) return { stop: ['The Smart Generator takes up to three walls. Do the rest as a second design.'], ask: ask, notes: notes };
    if (sel.some(function (i) { return r.walls[i].open; })) return { stop: ['One of the walls you chose is marked as open, with no wall.'], ask: ask, notes: notes };
    var R = roles(r, sel); if (!R) return { stop: ['Choose walls that meet at inside corners, or two that face each other across one wall. Do the others as a second design.'], ask: ask, notes: notes };
    var used = R.shape === 'two' ? ['left', 'right'] : ['back', 'left', 'right'].filter(function (k) { return R[k] != null; }), need = ['back', 'left', 'right'].filter(function (k) { return R[k] != null; });
    check(r).forEach(function (c) { if (c.wall == null ? !/^No ceiling/.test(c.text) && c.bad : need.some(function (k) { return R[k] === c.wall; })) (c.bad ? stop : notes).push(c.text); });
    var H = lowest(r); if (!H) stop.push('No ceiling height yet.');
    if (stop.length) return { stop: stop, ask: ask, notes: notes };

    var su = { walls: { back: '', left: '', right: '' }, svc: {}, windows: [] }, min = ward ? { one: 400, back: 1500, side: 1000 } : { one: 1000, back: 1000, side: 1000 }, off = 0, whole = true;
    need.forEach(function (k) {
      var w = r.walls[R[k]], L = smallest(w), doors = w.items.filter(function (i) { return i.t === 'door'; }).map(function (i) { return [leftOf(w, i), rightOf(w, i)]; });
      if (k === 'back' && R.shape === 'one' && doors.length) {   // one wall with a door: the longest clear stretch
        var best = [0, 0], at = 0; doors.sort(function (a, b) { return a[0] - b[0]; }).concat([[L, L]]).forEach(function (d) { if (d[0] - at > best[1] - best[0]) best = [at, d[0]]; at = Math.max(at, d[1]); });
        off = best[0]; L = best[1] - best[0]; whole = false;
        notes.push(wname(R[k]) + ' has a door, so the design uses the clear ' + Math.round(L) + ' mm ' + (off ? 'from ' + Math.round(off) + ' mm on' : 'before it') + '.');
      } else if (k === 'back' && doors.length && R.shape !== 'two') notes.push('There is a door in ' + wname(R.back) + ', the back wall of this design: leave a gap for it from ' + Math.round(doors[0][0]) + ' to ' + Math.round(doors[0][1]) + ' mm.');
      else if (k !== 'back' && doors.length) {   // side walls stop at the door, measured from the back corner
        var near = Math.min.apply(null, doors.map(function (d) { return k === 'left' ? n(w.len) - d[1] : d[0]; }));
        if (near < min.side) stop.push('The door in ' + wname(R[k]) + ' is only ' + Math.max(0, Math.round(near)) + ' mm from the corner, so units do not fit there. Leave that wall out.');
        else { L = Math.min(L, near); notes.push('Units on the ' + WN[k] + ' (' + wname(R[k]) + ') stop at the door, ' + Math.round(L) + ' mm from the corner.'); }
      }
      var m = min[R.shape === 'one' ? 'one' : k === 'back' ? 'back' : 'side'];
      if (L < m) stop.push(wname(R[k]) + ' has ' + Math.round(L) + ' mm to use. The Smart Generator needs at least ' + m + ' mm there.');
      if (L > 12000) stop.push(wname(R[k]) + ' is longer than the 12000 mm the Smart Generator takes. Split it into two designs.');
      su.walls[k] = Math.floor(L);
    });
    if (stop.length) return { stop: stop, ask: ask, notes: notes };

    // everything on the walls, measured the way the Smart Generator does: back wall from its left end, side walls from the back corner
    var seen = {};
    used.forEach(function (k) {
      var w = r.walls[R[k]], L = su.walls[k];
      w.items.forEach(function (i) {
        var a = leftOf(w, i), b = rightOf(w, i), p = k === 'left' ? n(w.len) - b : a - (k === 'back' ? off : 0), e = p + (b - a), nm = iname(i), where = ' on the ' + WN[k];
        if (i.t === 'door') return;
        if (KIND[K].indexOf(i.t) >= 0) {
          if (seen[i.t]) { notes.push('There is more than one of these: ' + nm.toLowerCase() + '. Only the first is used.'); return; }
          if (p < -1 || p > L + 1) { ask.push(nm + where + ' is past the part being fitted, so it is not in the design.'); return; }
          seen[i.t] = 1; var at = Math.max(100, Math.min(L - 100, Math.round(p)));
          if (Math.abs(at - p) > 1) notes.push(nm + where + ' is ' + Math.round(p) + ' mm from the corner. The design uses ' + at + ' mm, the nearest it takes.');
          su.svc[i.t] = { on: true, wall: k, at: at };
        } else if (i.t === 'window' && !ward) {
          var s = Math.max(0, Math.round(p)), t = Math.min(L, Math.round(e)); if (t - s >= 100) su.windows.push({ wall: k, at: s, w: t - s, sill: n(i.sill), top: n(i.top) });
        } else if (e > 0 && p < L) notes.push(nm + where + (b > a ? ', from ' + Math.max(0, Math.round(p)) + ' to ' + Math.round(e) + ' mm' : ', ' + Math.round(p) + ' mm along') +
          (i.t === 'pillar' ? ', sticks out ' + n(i.d) + ' mm' : i.t === 'beam' ? ', underside ' + n(i.under) + ' mm off the floor' : i.t === 'window' ? ', ' + n(i.sill) + ' to ' + n(i.top) + ' mm off the floor' : n(i.h) ? ', ' + n(i.h) + ' mm off the floor' : '') + ': the design does not allow for it by itself.');
      });
    });
    KIND[K].forEach(function (t) { if (!seen[t] && (t === 'sink' || t === 'hob' || t === 'wm' && K === 'laundry')) ask.push('No ' + T[t][0].toLowerCase() + ' recorded on these walls. If there is one, add it now.'); });
    if (R.shape === 'one') {
      var i = R.back, N = r.walls.length, L0 = i > 0 ? i - 1 : closing(r).closed ? N - 1 : -1, R0 = i + 1 < N ? i + 1 : closing(r).closed ? 0 : -1;
      whole = whole && L0 >= 0 && R0 >= 0 && r.walls[L0].turn !== 'l' && r.walls[i].turn !== 'l' && !r.walls[L0].open && !r.walls[R0].open;   // wall to wall
    }
    su.layout = R.shape === 'one' ? (ward ? (whole ? 'builtin' : 'alone') : 'straight') : R.shape === 'U' ? 'U' : R.shape === 'two' ? (ward ? 'sides' : 'galley') : R.left != null ? 'Lleft' : 'Lright';
    if (ward) {
      var full = o.ceil || H < 2400;
      su.ceil = full; su.h = full ? H : 2400;
      if (H > 3400 && full) { su.ceil = false; su.h = 3400; notes.push('The ceiling is ' + H + ' mm. The Smart Generator goes up to 3400 mm.'); }
      if (!o.ceil && full) notes.push('The ceiling is ' + H + ' mm, so the wardrobe goes up to it.');
    } else if (H < 2750) { su.tallTop = Math.max(1200, H - 50); notes.push('The ceiling is ' + H + ' mm, so tall units are set to ' + su.tallTop + ' mm.'); if (H < 2240) notes.push('Wall cabinets normally reach 2220 mm: lower them in Setup.'); }
    else notes.push('Ceiling ' + H + ' mm.');
    if (!ward) su.ceil = H;   // how high the wall cabinets may go
    return { stop: stop, ask: ask, notes: notes, setup: su, roles: R };
  }
  // changes when a measurement changes, not when only the notes do
  function mark(r) { var s = JSON.stringify([r.h, r.walls], function (k, v) { return k === 'ph' ? undefined : v; }), h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }

  var api = { PHOTOS: PHOTOS, TYPES: T, FIELDS: F, SVC: SVC, blank: blank, clean: clean, newWall: newWall, newItem: newItem, wide: wide, num: n, leftOf: leftOf, rightOf: rightOf, lowest: lowest, lines: lines, DIR: DIR,
    closing: closing, finish: finish, corner: corner, check: check, roles: roles, handover: handover, mark: mark, smallest: smallest, itemName: iname };
  root.RoomPlan = api;
})(typeof window !== 'undefined' ? window : globalThis);
