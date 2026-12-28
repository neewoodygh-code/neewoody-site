/* © 2015–2026 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see neewoodygh.com/terms. */
/* Measure along the wall (2026-12-28, owner: "the problem was just data entry not being user friendly"). One question at a
 * time with our own number pad, over concierge/measure.html. The tape stays hooked in one corner: each thing is asked as
 * where it starts and where it ends, and saved the way the page always did (at = its nearest edge, w = width), so a room
 * can be changed here or in the boxes, whichever is easier. Every answer is saved as it is given.
 *   MeasureWalk.open({ data(), sel(), pick(i), snap(), changed(), trouble(), front(wall, o), photo(), closed(done) }, 'turn'?)   .draw() */
(function () {
  'use strict';
  var RP = window.RoomPlan, SU = window.SizeUnits, H = null, d = null, now = null, trail = [], byWidth = false, sure = '';
  var NAME = { door: 'door', window: 'window', sink: 'sink pipes', dw: 'dishwasher pipes', wm: 'washing machine pipes', hob: 'gas line or cooker switch', dr: 'dryer socket or vent', socket: 'socket or switch', pillar: 'pillar', beam: 'beam', other: 'thing' };
  var SHORT = { door: 'Door', window: 'Window', sink: 'Sink pipes', dw: 'Dishwasher pipes', wm: 'Washing machine', hob: 'Gas line or cooker', dr: 'Dryer', socket: 'Socket or switch', pillar: 'Pillar', beam: 'Beam', other: 'Something else' };   // on the buttons, three to a row
  // the sizes that make sense, in mm; outside them it asks once more (cm typed as mm is the usual slip)
  var SANE = { len: [300, 15000], mid: [300, 15000], wtop: [300, 15000], h: [1800, 6000], hl: [1800, 6000], hr: [1800, 6000], w: [30, 9000], 'door top': [1500, 4000], 'window top': [400, 5000], d: [10, 1500], under: [1500, 5000] };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function $(s) { return d.querySelector(s); }
  function wall() { return H.data().walls[H.sel()]; }
  function say(v) { return SU.n(v) + ' ' + SU.unit(); }
  function has(v) { return v !== '' && v != null; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // ---------- what is asked ----------
  function sides(it) { return it.from === 'r' ? ['right', 'left'] : ['left', 'right']; }   // the corner the tape is in, the far side
  function name(it) { return it.t === 'other' && it.note ? it.note : NAME[it.t]; }
  function ask(q) {
    var it = q.it, f = q.f, s = it && sides(it), n = it && name(it);
    if (!it) return { len: 'Left corner to right corner, at the floor', h: 'Floor to ceiling', mid: 'Left to right again, half way up the wall', wtop: 'Left to right again, at the top', hl: 'Floor to ceiling, at the left end', hr: 'Floor to ceiling, at the right end' }[f];
    if (f === 'at') return cap(s[0]) + ' corner to the ' + (RP.wide(it.t) ? s[0] + ' side' : 'middle') + ' of the ' + n;
    if (f === 'w') return byWidth ? 'How wide is the ' + n + '?' : cap(s[0]) + ' corner to the ' + s[1] + ' side of the ' + n;
    return { top: 'Floor to the top of the ' + n, sill: 'Floor to the bottom of the ' + n, h: 'Floor to the middle of the ' + n, d: 'How far does the ' + n + ' stick out from the wall?', under: 'Floor to the underside of the ' + n, note: 'What is it?' }[f];
  }
  function get(q) {
    var w = wall(), it = q.it;
    if (!it) return q.f === 'h' ? H.data().h : w[q.f === 'wtop' ? 'top' : q.f];
    return q.f === 'w' && !byWidth && has(it.w) ? RP.num(it.at) + RP.num(it.w) : it[q.f];
  }
  function put(q, v) {   // v in mm, '' or a text
    var w = wall(), it = q.it; H.snap();
    if (!it) { if (q.f === 'h') H.data().h = v; else w[q.f === 'wtop' ? 'top' : q.f] = v; if (q.f === 'len') delete w.calc; }
    else { if (w.items.indexOf(it) < 0) w.items.push(it); it[q.f] = q.f === 'w' && !byWidth && v !== '' ? v - RP.num(it.at) : v; }
    H.changed();
  }
  function needed(q) { return q.f === 'at' || q.f === 'w' || q.f === 'len'; }
  function after(q) {   // the next question, or the list or corner page
    var it = q.it, l;
    if (it) { l = ['at'].concat(RP.TYPES[it.t][2]); var k = l[l.indexOf(q.f) + 1]; return k ? { s: 'ask', it: it, f: k } : { s: 'list' }; }
    if (q.f === 'len' && !has(H.data().h)) return { s: 'ask', f: 'h' };
    l = ['mid', 'wtop', 'hl', 'hr']; k = l[l.indexOf(q.f) + 1]; return l.indexOf(q.f) >= 0 && k ? { s: 'ask', f: k } : { s: 'turn' };
  }
  function before(q) {   // figures given earlier for the same thing: one tap instead of typing 2100 again
    var out = [], add = function (v) { if (has(v) && RP.num(v) > 0 && out.indexOf(+v) < 0) out.push(+v); };
    if (q.it) { if (q.f !== 'at' && q.f !== 'w' && q.f !== 'note') H.data().walls.forEach(function (w) { w.items.forEach(function (i) { if (i !== q.it && i.t === q.it.t) add(i[q.f]); }); }); }
    else if (q.f === 'mid' || q.f === 'wtop') add(wall().len); else if (q.f === 'hl' || q.f === 'hr') add(H.data().h);
    return out.slice(-3).reverse();
  }
  function wrong(all) {   // what does not add up on this wall
    var r = H.data(), i = H.sel();
    if (!has(r.walls[i].len)) r = Object.assign({}, r, { walls: r.walls.map(function (w, k) { return k === i ? Object.assign({}, w, { len: 30000 }) : w; }) });   // no length yet: overlaps are still said at once
    return RP.check(r).filter(function (c) { return c.bad && (c.wall === H.sel() ? !/still needs|has no length/.test(c.text) : all && c.wall == null && /do not meet/.test(c.text)); }).map(function (c) { return SU.t(c.text); });
  }

  // ---------- the page ----------
  function to(s, keep) { if (now && !keep) trail.push(Object.assign({ wall: H.sel() }, now)); now = s; sure = ''; draw(); }
  function back() {
    var q = trail.pop(); if (!q) return done(false);
    if (q.it && q.f !== 'at' && wall().items.indexOf(q.it) < 0) return back();   // that thing was removed since
    H.pick(Math.min(q.wall, H.data().walls.length - 1)); now = q; sure = ''; draw();
  }
  function done(end) { now = null; trail = []; d._end = end; d.close(); }
  function draw(err) {
    if (!d || !d.open || !now) return;
    var w = wall(), i = H.sel(), q = now, h = '', bad = [];
    $('.mw-t').textContent = 'Wall ' + (i + 1); $('.mw-b').textContent = trail.length ? 'Back' : 'Close';
    d.dataset.s = q.s;
    if (q.s === 'list') {
      bad = wrong();
      h = '<h2 tabindex="-1">' + (has(w.len) ? 'Anything else on wall ' + (i + 1) + '?' : w.items.length ? 'Going right, what do you come to next?' : 'Face wall ' + (i + 1) + ' and hook the tape in its left corner. Going right, what do you come to first?') + '</h2>' +
        (w.items.length ? '<ul class="mw-has" aria-label="On this wall. Choose one to change it.">' + w.items.map(function (it, k) { var a = RP.leftOf(w, it), b = RP.rightOf(w, it), free = it.from === 'r' && !has(w.len); return '<li><button type="button" data-it="' + k + '">' + esc(cap(name(it))) + (has(it.at) && !free ? ' ' + SU.n(a) + (b > a ? ' to ' + SU.n(b) : '') : '') + '</button></li>'; }).join('') + '</ul>' : '') +
        '<div class="mw-things three">' + Object.keys(RP.TYPES).map(function (t) { return '<button type="button" data-t="' + t + '">' + SHORT[t] + '</button>'; }).join('') + '</div>' +
        '<label class="mw-open"><input type="checkbox"' + (w.open ? ' checked' : '') + '> No wall here, the room is open on this side</label>' +
        '<button type="button" class="mw-go" data-a="' + (has(w.len) ? 'turn' : 'len') + '">' + (has(w.len) ? 'Nothing else, wall done' : 'The right corner') + '</button>';
    } else if (q.s === 'turn') {
      bad = wrong(true); var c = RP.closing(H.data()), last = i === H.data().walls.length - 1, fin = last && RP.finish(H.data()), n = (w.ph || []).length;
      var side = function (t, a, svg) { return '<button type="button" data-turn="' + t + '" aria-pressed="' + (!last && w.turn === t) + '"><svg viewBox="0 0 34 26" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="' + svg + '"/></svg>' + a + '</button>'; };
      h = '<h2 tabindex="-1">' + (c.closed && last ? 'The walls meet all the way round.' : 'At the right corner, the next wall') + '</h2>' +
        (c.closed && last ? '' : '<div class="mw-turn">' + side('r', 'Comes towards you', 'M3 5h26v18') + side('l', 'Goes away from you', 'M3 21h24V3') + '</div>') +
        (fin ? '<button type="button" data-a="fin">Work out the last ' + (fin.length === 1 ? 'wall' : 'two walls') + ' for me</button>' : '') +
        '<div class="mw-things"><button type="button" data-a="list">Add something on this wall</button><button type="button" data-a="more">Width higher up, uneven ceiling</button>' +
        (w.ph && n >= RP.PHOTOS ? '' : '<button type="button" data-a="photo">Take a photo' + (n ? ' (' + n + ' so far)' : '') + '</button>') + '</div>' +
        '<button type="button" class="' + (c.closed && last ? 'mw-go' : '') + '" data-a="end">Finish measuring</button>';
    } else {
      var v = q.f === 'note' ? get(q) : has(get(q)) ? SU.n(get(q)) : '', text = q.f === 'note', it = q.it, wide = it && RP.wide(it.t), s = it && sides(it);
      h = '<h2 id="mwQ">' + esc(ask(q)) + '</h2><div class="mw-val"><input type="text" aria-labelledby="mwQ" autocomplete="off" ' + (text ? 'maxlength="60"' : 'inputmode="none" maxlength="7"') + ' enterkeyhint="next" value="' + esc(v) + '">' + (text ? '' : '<span>' + SU.unit() + '</span>') + '</div>' +
        '<div class="mw-opt">' + (text ? '' : before(q).map(function (x) { return '<button type="button" data-v="' + x + '">' + SU.n(x) + ' again</button>'; }).join('')) +
        (q.f === 'at' ? '<button type="button" data-a="side">Tape in the ' + s[1] + ' corner</button>' : '') + (q.f === 'w' ? '<button type="button" data-a="wide">' + (byWidth ? 'Measure from the corner' : 'Type its width instead') + '</button>' : '') +
        (it && wall().items.indexOf(it) >= 0 ? '<button type="button" class="mw-del" data-a="rm">Remove the ' + esc(name(it)) + '</button>' : '') + '</div>' +
        (text ? '<button type="button" class="mw-go" data-a="next">Next</button>' : '<div class="mw-pad" role="group" aria-label="Number pad">' +
          ['1', '2', '3', 'del', '4', '5', '6', 'skip', '7', '8', '9', 'next', '00', '0', '.'].map(function (k) {
            if (k === 'del') return '<button type="button" data-k="del" aria-label="Delete the last figure"><svg viewBox="0 0 28 20" width="28" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 2h17v16H9L2 10zM14 7l6 6M20 7l-6 6"/></svg></button>';
            if (k === 'skip') return '<button type="button" class="mw-s" data-a="skip"' + (needed(q) ? ' disabled' : '') + '>Skip</button>';
            if (k === 'next') return '<button type="button" class="mw-go" data-a="next">Next</button>';
            return '<button type="button" data-k="' + k + '"' + (k === '.' ? ' aria-label="Point"' : '') + '>' + k + '</button>';
          }).join('') + '</div>');
    }
    $('.mw-q').innerHTML = '<p class="mw-err" role="alert">' + esc([H.trouble(), err || bad.join(' ')].filter(Boolean).join(' ')) + '</p>' + h; picture();
    var f = $('.mw-val input'); if (f) { f.focus({ preventScroll: true }); f.select(); } else $('h2[tabindex]').focus({ preventScroll: true });
    d.querySelector('.mw-q').scrollTop = 0;
  }
  function typed() {   // mm, or null when the box holds no figure
    var s = $('.mw-val input').value.trim().replace(',', '.'); if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return null;
    return Math.round(parseFloat(s) * (SU.unit() === 'cm' ? 10 : 1) * 10) / 10;
  }
  function picture() {   // the wall so far, with a line where the figure being typed falls
    var w = wall(), q = now, o = { est: true, on: q.it }, v = q.s === 'ask' && q.f !== 'note' ? typed() : null;
    if (v && (q.f === 'at' || q.f === 'w' || q.f === 'len')) {
      if (q.f === 'w' && byWidth) v += RP.num(q.it.at);
      o.mark = q.it && q.it.from === 'r' ? (has(w.len) ? RP.num(w.len) - v : null) : v;
    }
    var box = $('.mw-pic'); box.innerHTML = ''; o.px = [box.clientWidth - 26, box.clientHeight - 8]; box.innerHTML = H.front(w, o);
  }
  function next(v) {
    var q = now, w = wall();
    if (q.f === 'note') { put(q, $('.mw-val input').value.trim().slice(0, 60)); return to(after(q)); }
    if (v == null) v = typed();
    if (v == null) { if (!needed(q) && !$('.mw-val input').value.trim()) return skip(); return draw('Type the size first' + (needed(q) ? '.' : ', or press Skip.')); }
    if (q.f === 'w' && !byWidth && v <= RP.num(q.it.at)) return no('That is not past its ' + sides(q.it)[0] + ' side, which is at ' + say(RP.num(q.it.at)) + '. Read the tape at its ' + sides(q.it)[1] + ' side, or press Type its width instead.');
    if (q.f === 'top' && q.it.t === 'window' && has(q.it.sill) && v <= RP.num(q.it.sill)) return no('The top must be higher than the bottom, which is at ' + say(RP.num(q.it.sill)) + '.');
    if (q.it && has(w.len) && (q.f === 'at' || q.f === 'w') && (q.f === 'w' && byWidth ? v + RP.num(q.it.at) : v) > RP.num(w.len) + 1) return no('That is past the end of the wall, which is ' + say(RP.num(w.len)) + ' long. Check it, or change the length of the wall first.');
    var real = q.f === 'w' && !byWidth ? v - RP.num(q.it.at) : v, r = q.it ? SANE[q.it.t + ' ' + q.f] || (q.f === 'h' ? null : SANE[q.f]) : SANE[q.f], key = q.f + v;
    if (r && (real < r[0] || real > r[1]) && sure !== key) { sure = key; return no((q.f === 'w' ? 'That makes it ' + say(real) + ' wide, very ' : say(real) + ' is very ') + (real < r[0] ? 'small' : 'big') + ' for this. If it is right, press Next again.'); }
    put(q, v); to(after(q));
  }
  function no(t) { var s = sure, v = $('.mw-val input').value; draw(t); sure = s; $('.mw-val input').value = v; $('.mw-val input').select(); picture(); }
  function skip() { var q = now; if (needed(q)) return; to(after(q)); }
  function corner(t) {   // on to the next wall
    var w = wall(), i = H.sel(), l = H.data().walls;
    if (w.turn !== t || i === l.length - 1) { H.snap(); w.turn = t; if (t === 'l') w.diag = ''; if (i === l.length - 1) l.push(RP.newWall()); H.changed(); }
    trail.push({ s: 'turn', wall: i }); now = null; H.pick(i + 1); to({ s: 'list' });
  }
  function click(e) {
    var b = e.target.closest('button'); if (!b || b.disabled || !now) return; var a = b.dataset.a, w = wall(), q = now, inp;
    if (b.dataset.k) {
      inp = $('.mw-val input'); var all = inp.selectionStart === 0 && inp.selectionEnd === inp.value.length && inp.value, v = all ? '' : inp.value, k = b.dataset.k;
      v = k === 'del' ? v.slice(0, -1) : k === '.' ? (v.indexOf('.') >= 0 ? v : (v || '0') + '.') : (v + k).slice(0, 7); inp.value = v; inp.focus({ preventScroll: true }); inp.setSelectionRange(v.length, v.length); sure = ''; picture(); return;
    }
    if (b.dataset.v) return next(+b.dataset.v);
    if (b.dataset.t) return to({ s: 'ask', it: RP.newItem(b.dataset.t), f: 'at' });
    if (b.dataset.it) return to({ s: 'ask', it: w.items[+b.dataset.it], f: 'at' });
    if (b.dataset.turn) return corner(b.dataset.turn);
    if (b.classList.contains('mw-b')) return back();
    if (b.classList.contains('mw-x') || a === 'end') return done(a === 'end');
    if (a === 'next') return next(); if (a === 'skip') return skip();
    if (a === 'len') return to({ s: 'ask', f: 'len' }); if (a === 'turn') return to({ s: 'turn' }); if (a === 'list') return to({ s: 'list' }); if (a === 'more') return to({ s: 'ask', f: 'mid' });
    if (a === 'photo') return H.photo();
    if (a === 'fin') { var l = RP.finish(H.data()); if (l) { H.snap(); H.data().walls = H.data().walls.concat(l); H.changed(); } return done(true); }
    if (a === 'side') { q.it.from = q.it.from === 'r' ? 'l' : 'r'; if (w.items.indexOf(q.it) >= 0) { var x = q.it; H.snap(); if (has(x.at) && has(w.len)) x.at = Math.max(0, Math.round((RP.num(w.len) - RP.num(x.at) - RP.num(x.w)) * 10) / 10); H.changed(); } return draw(); }
    if (a === 'wide') { byWidth = !byWidth; return draw(); }
    if (a === 'rm') { H.snap(); w.items.splice(w.items.indexOf(q.it), 1); H.changed(); trail = trail.filter(function (t) { return t.it !== q.it; }); if (trail.length && trail[trail.length - 1].s === 'list') trail.pop(); return to({ s: 'list' }, true); }
  }

  function make() {
    var s = document.createElement('style');
    s.textContent = '.mw{border:0;padding:0;margin:0;width:100%;max-width:none;height:100vh;height:100dvh;max-height:none;background:#f7f3ec;color:var(--espresso);font:400 1rem/1.4 var(--sans);overflow:hidden}.mw[open]{display:flex;flex-direction:column}.mw::backdrop{background:rgba(23,19,15,.6)}' +
      '.mw button{font:600 .95rem/1.25 var(--sans);color:var(--navy);background:#fff;border:1.5px solid var(--navy);border-radius:8px;padding:.5rem .7rem;min-height:46px;cursor:pointer;touch-action:manipulation}.mw button:disabled{opacity:.35;cursor:default}.mw button:focus-visible,.mw input:focus-visible{outline:3px solid var(--brass);outline-offset:1px}.mw h2:focus{outline:none}' +
      '.mw .mw-go,.mw button[aria-pressed=true]{background:var(--navy);color:#fff}.mw .mw-del{color:var(--err);border-color:var(--err)}' +
      '.mw-h{flex:none;display:flex;align-items:center;gap:.5rem;padding:.45rem .8rem;background:var(--navy);color:#fff}.mw-h b{font-weight:600;flex:1;text-align:center}.mw-h button{background:none!important;color:#fff!important;border-color:rgba(255,255,255,.5)!important;min-height:40px!important;padding:.35rem .7rem!important}.mw-h .su-u>span:first-child{display:none}.mw-h .su-u>span:last-child{background:none;border-color:rgba(255,255,255,.5)}.mw-h .su-u button{border:0!important;border-radius:0;min-width:0}.mw-h .su-u button[aria-pressed=true]{background:#fff!important;color:var(--navy)!important}' +
      '.mw-pic{flex:1 1 6rem;min-height:5.5rem;padding:.5rem .8rem 0}.mw-pic svg{display:block;width:100%;height:100%;max-height:none}' +
      '.mw-q{flex:0 1 auto;min-height:0;overflow:auto;padding:.4rem .8rem calc(.8rem + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:.5rem}.mw-q>*{flex:none}.mw h2{font-size:1.15rem;font-weight:600;line-height:1.3;margin:0}.mw-err{color:var(--err);font-weight:600;font-size:.95rem}.mw-err:empty{display:none}' +
      '.mw-things{display:grid;grid-template-columns:1fr 1fr;gap:.4rem}.mw .mw-things button{font-weight:500;text-align:left}.mw-things.three{grid-template-columns:repeat(3,1fr)}.mw .three button{font-size:.9rem;line-height:1.2;padding:.35rem .5rem;text-align:center}.mw-has{list-style:none;margin:0;padding:3px 0;display:flex;gap:.4rem;overflow-x:auto}.mw-has li{flex:none}.mw .mw-has button{border-color:var(--brass);color:var(--espresso);min-height:44px;white-space:nowrap}.mw-open{display:flex;align-items:center;gap:.6rem;min-height:40px;font-size:.95rem}.mw-open input{width:22px;height:22px}' +
      '.mw-turn{display:grid;grid-template-columns:1fr 1fr;gap:.5rem}.mw-turn button{display:flex;flex-direction:column;align-items:center;gap:.3rem;padding:.8rem .5rem}.mw-turn svg{width:44px;height:34px}' +
      '.mw-val{display:flex;align-items:baseline;gap:.6rem}.mw .mw-val input{flex:1;min-width:0;width:100%;font:600 1.7rem/1.2 var(--sans);color:var(--espresso);background:#fff;border:1.5px solid var(--navy);border-radius:8px;padding:.4rem .7rem;min-height:52px}.mw-val span{font-size:1.1rem;color:var(--stone)}.mw-opt{display:flex;flex-wrap:wrap;gap:.4rem}.mw .mw-opt button{font-weight:500;min-height:44px}.mw-opt:empty{display:none}' +
      '.mw-pad{display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:52px;gap:.4rem;user-select:none;-webkit-user-select:none}.mw .mw-pad button{font-size:1.35rem;min-height:0;padding:0;display:grid;place-items:center}.mw .mw-pad .mw-s{font-size:1rem}.mw .mw-pad .mw-go{font-size:1.1rem;grid-column:4;grid-row:3/5}.mw .mw-pad button:active{background:var(--bone-2)}.mw .mw-pad .mw-go:active{background:#2c3f70}' +
      '@media (max-width:340px){.mw-h{gap:.3rem;padding:.45rem .5rem}.mw-h button{padding:.35rem .5rem!important;font-size:.88rem!important;white-space:nowrap}.mw-h b{white-space:nowrap;font-size:.95rem}}@media (max-height:640px){.mw-pad{grid-auto-rows:46px;gap:.3rem}.mw-q{gap:.35rem}.mw h2{font-size:1.05rem}}@media (min-width:700px){.mw{margin:auto;width:32rem;height:min(100dvh - 2rem,52rem);border-radius:10px}}';
    document.head.appendChild(s);
    d = document.createElement('dialog'); d.className = 'mw'; d.setAttribute('aria-label', 'Measure along the wall');
    d.innerHTML = '<div class="mw-h"><button type="button" class="mw-b">Back</button><b class="mw-t"></b><span class="mw-u"></span><button type="button" class="mw-x">All details</button></div><div class="mw-pic"></div><div class="mw-q"></div>';
    document.querySelector('main').appendChild(d); SU.control($('.mw-u'));
    d.addEventListener('click', click); d.addEventListener('pointerdown', function (e) { if (e.target.closest('.mw-pad')) e.preventDefault(); });   // the box keeps the cursor
    d.addEventListener('mousedown', function (e) { if (e.target.closest('.mw-pad')) e.preventDefault(); });
    d.addEventListener('input', function (e) { if (e.target.closest('.mw-val')) { sure = ''; picture(); } });
    d.addEventListener('change', function (e) { if (e.target.closest('.mw-open')) { H.snap(); wall().open = e.target.checked; H.changed(); picture(); } });
    d.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.closest('.mw-val')) { e.preventDefault(); next(); } });
    d.addEventListener('cancel', function (e) { if (trail.length) { e.preventDefault(); back(); } });   // Esc and a phone's back button: one question back
    d.addEventListener('close', function () { now = null; trail = []; H.closed(!!d._end); d._end = false; });
  }
  window.MeasureWalk = {
    open: function (host, at) { H = host; if (!d) make(); trail = []; now = null; d._end = false; d.showModal(); to({ s: at || 'list' }); },
    draw: function () { if (d && d.open && now) draw(); }, isOpen: function () { return !!(d && d.open); }
  };
})();
