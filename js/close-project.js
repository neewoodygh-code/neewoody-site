/* © 2015–2026 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see https://neewoodygh.com/terms */
/* Closing a project (2027-01-02, step 2 of docs/projects-and-business-plan.md): every cost against the quote, and the profit.
 * What is already entered (materials bought on the project, Actual Costs on its quotes) is taken as it is; the form only asks
 * for what is not entered anywhere. The answers, the rates and the plan are kept with the project (projects.close_data,
 * migration 0041), so a closed job's profit does not move when rates change later. Totals are never stored: figures() works
 * them out, here and for anything that adds projects up. Used by js/projects.js. Sets window.CloseProject. */
(function () {
  'use strict';
  var F = window.MyFiles, Q = window.QuoteCalc, E = F && F.esc, H = null;
  var KEYS = ['labour', 'materials', 'logistics', 'overhead', 'other'];
  var NAME = { labour: 'Labour', materials: 'Materials', logistics: 'Transport', overhead: 'Running costs', other: 'Other' };
  var CREW = [['supervisor', 'Supervisor'], ['lead', 'Lead apprentice'], ['hand', 'Work hand'], ['trainee', 'Trainee'], ['owner', 'You']];
  function num(v) { v = +v; return isFinite(v) ? v : 0; }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  // ---------- the sums ----------
  // c: {price, days, day_rate, crew: {role: [days, rate]}, job_pay, transport, other, note, entered: {..}, invoiced, plan: null | {price, ..}}
  function figures(c) {
    var en = c.entered || {}, a = {}, own = 0, crew = 0;
    Object.keys(c.crew || {}).forEach(function (k) { var v = num(c.crew[k][0]) * num(c.crew[k][1]); crew += v; if (k === 'owner') own = v; });
    a.labour = num(en.labour) + crew + num(c.job_pay); a.materials = num(en.materials); a.logistics = num(en.logistics) + num(c.transport);
    a.overhead = num(en.overhead) + num(c.days) * num(c.day_rate); a.other = num(en.other) + num(c.other);
    function total(x, price) { var cost = KEYS.reduce(function (t, k) { return t + num(x[k]); }, 0); return { by: x, price: num(price), cost: cost, profit: num(price) - cost, margin: num(price) > 0 ? (num(price) - cost) / num(price) * 100 : 0 }; }
    return { actual: total(a, c.price), plan: c.plan ? total(c.plan, c.plan.price) : null, own: own };
  }
  // What the quote planned. Only from accepted quotes, or the one live quote: two open options added together are not a plan.
  function plan(rows, accepted, cfg) {
    if (!rows.length || (!accepted && rows.length > 1)) return null;
    var p = { price: 0, labour: 0, materials: 0, logistics: 0, overhead: 0, other: 0 };
    rows.forEach(function (q) { var c = Q.calcQuote(q, cfg); p.price += c.quotedPrice; p.labour += c.labour; p.materials += c.matAmt; p.logistics += c.logistics; p.overhead += c.overhead; });
    Object.keys(p).forEach(function (k) { p[k] = Math.round(p[k]); }); return p;
  }
  // person-days and working days the quote planned, to show beside each box
  function planDays(rows, cfg) {
    var d = { all: 0 }; rows.forEach(function (q) {
      var n = Q.calcQuote(q, cfg).effectiveDays; d.all += n;
      (q.crew || []).forEach(function (r) { d[r.roleId] = (d[r.roleId] || 0) + (r.count || 0) * (r.days || n); });
      if (q.includeOwner) d.owner = (d.owner || 0) + (q.ownerDays || n);
    }); return d;
  }
  function data(p) { try { return p.rec && p.rec.close_data ? JSON.parse(p.rec.close_data) : null; } catch (e) { return null; } }
  function result(p) { var c = p.rec && p.rec.closed_on ? data(p) : null; return c ? figures(c) : null; }
  function ready() { var s = H.state(); return !!s.materials && !(s.warn || []).length; }   // everything that holds a cost has loaded
  function entered(p) { var o = {}, s = H.sums(p); KEYS.forEach(function (k) { o[k] = Math.round(num(s.entered[k]) * 100) / 100; }); return o; }
  function moved(p, c) {   // what was entered, or invoiced, after the project was closed
    if (!ready()) return false; var n = entered(p);
    return KEYS.some(function (k) { return Math.abs(n[k] - num((c.entered || {})[k])) >= 0.5; }) || Math.abs(H.sums(p).invoiced - num(c.invoiced)) >= 0.5;
  }

  // ---------- on the project page ----------
  var OPEN = { approved: 1, workshop: 1, installed: 1, paid: 1 };
  function n0(v) { v = Math.round(v); return (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-US'); }
  function gap(v, up, down) { v = Math.round(v); return v ? n0(Math.abs(v)) + ' ' + (v > 0 ? up : down) : 'Same'; }
  function verdict(f) {
    var a = f.actual, t = a.profit < 0 ? 'This job lost ' + H.cedis(-a.profit) : 'This job made ' + H.cedis(a.profit) + (a.price ? ', ' + Math.round(a.margin) + '% of the price' : '');
    var d = f.plan ? Math.round(a.profit - f.plan.profit) : 0; return t + (f.plan ? d ? '. That is ' + H.cedis(Math.abs(d)) + (d > 0 ? ' more' : ' less') + ' than planned.' : ', as planned.' : '.');
  }
  function missing(f) {
    var l = ['labour', 'materials'].filter(function (k) { return !f.actual.by[k]; }); if (!l.length) return '';
    return 'No ' + l.join(' or ') + (l.length > 1 ? ' are' : l[0] === 'labour' ? ' is' : ' are') + ' counted, so the profit may look higher than it was.';
  }
  function table(f) {
    var a = f.actual, p = f.plan, row = function (t, k, act, pl, up, down, c) { return '<tr' + (c ? ' class="' + c + '"' : '') + '><th scope="row">' + t + '</th>' + (p ? '<td>' + n0(pl) + '</td>' : '') + '<td>' + n0(act) + '</td>' + (p ? '<td>' + gap(act - pl, up, down) + '</td>' : '') + '</tr>'; };
    return '<table class="cl-t"><caption>In GH₵</caption><thead><tr><td></td>' + (p ? '<th scope="col">Planned</th>' : '') + '<th scope="col">Actual</th>' + (p ? '<th scope="col">Difference</th>' : '') + '</tr></thead><tbody>' +
      row('Price', '', a.price, p && p.price, 'more', 'less', 'cl-b') +
      KEYS.filter(function (k) { return a.by[k] || (p && p.by[k]); }).map(function (k) { return row(NAME[k], k, a.by[k], p && num(p.by[k]), 'over', 'under'); }).join('') +
      row('Total cost', '', a.cost, p && p.cost, 'over', 'under', 'cl-b') + row(a.profit < 0 ? 'Loss' : 'Profit', '', a.profit, p && p.profit, 'more', 'less', 'cl-b') + '</tbody></table>';
  }
  function btn(k, t) { return '<button type="button" class="pbtn" data-cl="' + k + '">' + t + '</button>'; }
  function buttons(p) { return p.rec && p.rec.closed_on && data(p) ? btn('edit', 'Change the figures') + btn('reopen', 'Reopen') : OPEN[H.stage(p)] ? btn('close', 'Close this project') : ''; }
  function section(p) {
    var c = p.rec && p.rec.closed_on ? data(p) : null, st = H.stage(p); if (!c) return st === 'installed' || st === 'paid' ? '<p class="fnote"><b>Finished? Close the project to see what you made on it.</b></p>' : '';
    var f = figures(c), owed = H.sums(p).owed, m = missing(f);
    return '<div class="cl-r"><p class="cl-v">' + verdict(f) + '</p><p class="fnote">Closed ' + H.day(p.rec.closed_on) + '.' + (f.own ? ' Your own pay, ' + H.cedis(f.own) + ', is already taken out as labour.' : '') + (c.note ? ' Other costs: ' + E(c.note) + '.' : '') + '</p>' +
      (moved(p, c) ? '<p class="pj-hint"><span>Costs or invoices here have changed since you closed it. The figures below are still the old ones.</span>' + btn('edit', 'Check and update') + '</p>' : '') +
      (m ? '<p class="fwarn">' + m + '</p>' : '') + (owed ? '<p class="fwarn">' + H.cedis(owed) + ' is still owed. The profit is only yours once it is paid.</p>' : '') +
      table(f) + (f.plan ? '' : '<p class="fnote">No accepted quote in this project, so there is no plan to compare with.</p>') + '</div>';
  }

  // ---------- the form ----------
  function form(p) {
    var was = data(p), s = H.sums(p), cfg = H.state().config, en = entered(p), live = s.used.map(function (r) { return r.q; }), pl = plan(live, s.accepted, cfg), pd = pl ? planDays(live, cfg) : {}, mat = H.materials(p);
    var rates = Object.assign({}, Q.DEFAULT_OVERHEAD.labourRates, (cfg && cfg.labourRates) || {}); rates.owner = cfg && cfg.ownerRate != null ? cfg.ownerRate : Q.DEFAULT_OVERHEAD.ownerRate;
    var crew = (was && was.crew) || {}, rate = function (k) { return crew[k] && num(crew[k][0]) ? num(crew[k][1]) : num(rates[k]); };   // days already counted keep the rate they were counted at
    var dayRate = was && num(was.days) ? num(was.day_rate) : Q.calcOverheadDay(cfg), agreed = pl ? pl.price : 0, inv = Math.round(s.invoiced);
    var price = was && !(num(was.price) === Math.round(num(was.invoiced)) && inv !== num(was.price)) ? was.price : Math.max(s.accepted || !inv ? agreed : 0, inv) || '';
    var v = function (k) { return was && num(was[k]) ? was[k] : ''; };
    var box = function (id, label, val, hint, more) { return '<label for="cl-' + id + '">' + label + '</label><input id="cl-' + id + '" type="number" min="0" step="any" inputmode="decimal" value="' + val + '"' + (hint ? ' aria-describedby="cl-' + id + '-h"' : '') + (more || '') + '>' + (hint ? '<p class="mf-hint" id="cl-' + id + '-h">' + hint + '</p>' : ''); };
    var have = function (k) { return en[k] ? '<p class="cl-have">' + H.cedis(en[k]) + ' already entered' + (k === 'materials' ? '' : ' on the quote, under Actual Costs. Add only what is not there') + '.</p>' : ''; };
    var warn = []; if (mat.blank) warn.push(plural(mat.blank, 'purchase') + (mat.blank === 1 ? ' has' : ' have') + ' no price yet.'); if (mat.left) warn.push(plural(mat.left, 'item') + ' on the materials list ' + (mat.left === 1 ? 'is' : 'are') + ' not ticked off.');
    if (s.other) warn.push('An invoice in another currency is not in these figures. Put its value in the final price.');
    F.css(); return new Promise(function (done) {
      var d = document.createElement('dialog'); d.className = 'mf-dlg cl-dlg'; d.setAttribute('aria-labelledby', 'cl-h');
      d.innerHTML = '<form method="dialog"><h2 id="cl-h">' + (p.rec && p.rec.closed_on ? 'Change the figures' : 'Close "' + E(p.name) + '"') + '</h2><p>Put in what the job really took. Leave empty what does not apply. Clients never see this.</p>' +
        (warn.length ? '<div class="cl-w">' + warn.map(function (t) { return '<p>' + t + '</p>'; }).join('') + (mat.blank || mat.left ? '<p>Fill them in under Materials first if they cost you money.</p>' : '') + '</div>' : '') +
        box('price', 'Final price (GH₵)', price, [s.accepted && agreed ? 'Agreed ' + H.cedis(agreed) : '', inv ? 'invoiced ' + H.cedis(inv) : ''].filter(Boolean).join(', ').replace(/^i/, 'I'), ' required') +
        '<h3>Materials</h3>' + (have('materials') || '<p class="cl-have">Nothing entered under Materials on this project.</p>') +
        '<h3>Labour</h3>' + have('labour') + '<p class="mf-hint">Days worked, adding people together: two people for five days is 10.' + (cfg && cfg.labourRates ? '' : ' These are starting day rates; your own go in Settings.') + '</p><div class="cl-crew">' +
        CREW.map(function (c) { return '<div>' + box('c-' + c[0], c[1], crew[c[0]] && num(crew[c[0]][0]) ? crew[c[0]][0] : '', H.cedis(rate(c[0])) + ' a day' + (pd[c[0]] ? ', ' + plural(Math.round(pd[c[0]] * 10) / 10, 'day') + ' planned' : '')) + '</div>'; }).join('') + '</div>' +
        box('job', 'Workers paid by the job, not by the day (GH₵)', v('job_pay')) +
        '<h3>Transport and other costs</h3>' + have('logistics') + box('tr', 'Transport (GH₵)', v('transport')) + have('other') + box('ot', 'Anything else (GH₵)', v('other')) +
        '<label for="cl-note">What the other costs were for (optional)</label><input id="cl-note" maxlength="200" value="' + E((was && was.note) || '') + '">' +
        '<h3>Workshop running costs</h3>' + have('overhead') + box('days', 'Working days from start to finish', v('days'), 'Rent, power and tools come to ' + H.cedis(dayRate) + ' a day in your Settings.' + (pd.all ? ' ' + plural(pd.all, 'day') + ' planned.' : '')) +
        '<label for="cl-on">Date finished</label><input id="cl-on" type="date" required max="' + H.today() + '" value="' + E((p.rec && p.rec.closed_on) || H.today()) + '">' +
        '<div class="cl-live" role="status"></div><div class="mf-acts"><button type="submit" class="mf-go">' + (p.rec && p.rec.closed_on ? 'Save the figures' : 'Close the project') + '</button><button type="button">Cancel</button></div></form>';
      document.body.appendChild(d);
      var q = function (id) { return d.querySelector('#cl-' + id); }, val = function (id) { return Math.max(0, num(q(id).value)); }, end = function (x) { d.close(); d.remove(); done(x); };
      function read() {
        var o = { v: 1, price: val('price'), days: val('days'), day_rate: dayRate, crew: {}, job_pay: val('job'), transport: val('tr'), other: val('ot'), note: q('note').value.trim(), entered: en, invoiced: s.invoiced, plan: pl };
        CREW.forEach(function (c) { var n = val('c-' + c[0]); if (n) o.crew[c[0]] = [n, rate(c[0])]; }); return o;
      }
      function draw() {
        var f = figures(read()), a = f.actual, m = missing(f);
        d.querySelector('.cl-live').innerHTML = q('price').value === '' ? '<b>Costs ' + H.cedis(a.cost) + '</b><small>Enter the final price to see the profit.</small>' : '<b>' + (a.profit < 0 ? 'Loss ' + H.cedis(-a.profit) : 'Profit ' + H.cedis(a.profit)) + '</b><small>Costs ' + H.cedis(a.cost) + (f.plan ? ', planned ' + H.cedis(f.plan.cost) : '') + '. ' + m + '</small>';
      }
      d.addEventListener('input', draw); draw();
      d.addEventListener('cancel', function (e) { e.preventDefault(); end(null); });
      d.querySelector('.mf-acts button[type=button]').onclick = function () { end(null); };
      d.querySelector('form').onsubmit = function (e) { e.preventDefault(); end({ closed_on: q('on').value, close: read() }); };
      d.showModal(); d.scrollTop = 0; q('price').focus({ preventScroll: true });
    });
  }
  function click(k, p) {
    H.run(async function () {
      var on = p.rec && p.rec.closed_on, old = { closed_on: on || '', close: data(p) };
      if (k === 'reopen') { await H.save(p, { closed_on: '' }); H.redraw(); H.toast('Reopened. Your figures are kept for when you close it again.', again(p, old, 'Closed again.')); return; }
      if (!ready()) { alert('Some of this project\'s costs could not be loaded just now, so the profit would be wrong. Check your connection, refresh and try again.'); return; }
      var v = await form(p); if (!v) return; await H.save(p, v); H.redraw();
      H.toast(on ? 'Figures saved.' : 'Project closed.', again(p, old, on ? 'Put back.' : 'Opened again.'));
      var r = document.querySelector('#pjCosts'); if (r) r.scrollIntoView({ block: 'start' });
    });
  }
  function again(p, old, said) { return function () { H.run(async function () { await H.saveId(p, old); H.redraw(); H.toast(said); }); }; }

  window.CloseProject = { init: function (h) { H = h; }, figures: figures, plan: plan, data: data, result: result, section: section, buttons: buttons, click: click };
})();
