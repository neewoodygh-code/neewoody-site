/* © 2015–2026 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see https://neewoodygh.com/terms */
/* The materials list on a project page (2026-12-31, owner: "tick off what materials have already been bought ... at how
 * much"; rules in docs/projects-and-business-plan.md). Used by js/projects.js on Home.
 * NEEDED is counted fresh every time: boards and edge band from the project's cut lists (js/cut-count.js), hardware from the
 * `buy` list the Smart Generator keeps in each saved design, plus what was typed in. BOUGHT is /api/materials (migration
 * 0040) and never changes by itself, so a changed cut list shows "2 more to buy" and loses nothing.
 * A draft until the project is Approved. Sets window.Materials. */
(function () {
  'use strict';
  var C = window.Concierge, F = window.MyFiles, E = F.esc, H = null, designs = {}, open = false;
  var CUT = { 'Boards': 1, 'Back panels': 1, 'Edge band': 1, 'Edge banding application': 1 };
  var GROUPS = ['Boards', 'Back panels', 'Edge band', 'Edge banding application', 'Fixtures', 'Stone material', 'Stone fabrication', 'Added by you', 'Bought, not on the list'];
  var TITLE = { 'Fixtures': 'Hardware and fixings', 'Edge band': 'Edge band', 'Edge banding application': 'Edge banding', 'Added by you': 'Other items' };
  var LIVE = { approved: 1, workshop: 1, installed: 1, paid: 1 };
  function low(s) { return String(s || '').trim().toLowerCase(); }
  function r2(n) { return Math.round(n * 100) / 100; }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  // ---------- what is stored for a project ----------
  function all() { return H.state().materials || []; }
  function mine(p) {   // a client that was deleted counts as no client, as everywhere in My files
    var ids = {}; H.state().clients.forEach(function (c) { ids[c.id] = 1; });
    return all().filter(function (m) { return m.job && low(m.job) === low(p.name) && (ids[m.client_id] ? m.client_id : 0) === (p.cid || 0); });
  }
  function buys(p) { return mine(p).filter(function (m) { return m.kind === 'buy'; }); }
  function paid(p) { return buys(p).reduce(function (t, m) { return t + (m.amount || 0); }, 0); }

  // ---------- which saves are counted ----------
  function dkey(r) { return r.file.id + ' ' + r.file.updated_at; }
  function sources(p) {
    var own = {}, l = [], cuts = 0; mine(p).forEach(function (m) { if (m.kind === 'src') own[m.name] = m; });
    p.rows.forEach(function (r) {
      if (r.tool === 'cutsheet') ((r.group && r.group.lists) || []).forEach(function (x) {
        if (!x.data) return; var k = 'cut:' + x.id, m = own[k] && own[k].mode === 'off' ? 'off' : 'all'; if (m === 'all') cuts++;
        l.push({ key: k, name: x.name || 'Cut list', what: 'Cut list', cut: x.data, mode: m });
      });
    });
    p.rows.forEach(function (r) {
      if (r.tool === 'cutlist') l.push({ name: r.name, what: 'Wardrobe cut list', old: true, row: r });
      if (r.tool !== 'smart' || !r.file) return; var k = 'smart:' + r.file.id, d = designs[dkey(r)];
      l.push({ key: k, name: r.name, what: 'Design', row: r, buy: d, mode: (own[k] && own[k].mode) || (cuts ? 'hw' : 'all') });
    });
    return l;
  }

  // ---------- the list: [{name, group, need, bought, paid, blank, price, item, buys}] ----------
  function lines(p, src) {
    var by = {}, out = [];
    function at(name, group) { var k = low(name); return by[k] || (out.push(by[k] = { name: name, group: group, need: 0, bought: 0, paid: 0, price: 0, buys: [] }), by[k]); }
    function need(l) { var x = at(l.name, l.group); x.need = r2(x.need + l.qty); if (!x.price) x.price = l.price || 0; }
    CutCount.count(src.filter(function (s) { return s.cut && s.mode === 'all'; }).map(function (s) { return s.cut; })).lines.forEach(need);
    src.forEach(function (s) {   // a design's boards and edge band are the cut list's job; a kitchen's toe kick is bought, not cut
      if (s.buy && s.mode !== 'off') s.buy.forEach(function (l) { if (l.qty > 0 && (s.mode === 'all' || !CUT[l.group] || /^Toe kick/.test(l.name))) need(l); });
    });
    mine(p).forEach(function (m) { if (m.kind === 'item') { need({ name: m.name, group: 'Added by you', qty: m.qty }); at(m.name).item = m; } });
    buys(p).forEach(function (m) { var x = at(m.name, 'Bought, not on the list'); x.buys.push(m); x.bought = r2(x.bought + m.qty); x.paid += m.amount || 0; if (m.amount == null) x.blank = true; });
    // what one costs: the price last paid for it on any project; the owner's own prices only on the owner's account
    var last = {}; all().forEach(function (m) { if (m.kind === 'buy' && m.amount > 0 && m.qty > 0) { var k = low(m.name), o = last[k]; if (!o || (m.bought_on || '') >= (o.bought_on || '')) last[k] = m; } });
    out.forEach(function (x) { var m = last[low(x.name)]; x.was = !!m; x.price = m ? m.amount / m.qty : H.admin() ? x.price : 0; x.left = Math.max(0, r2(x.need - x.bought)); });
    return out.sort(function (a, b) { return GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group); });
  }

  // ---------- drawing ----------
  var shown = [];
  function row(x, i, live) {
    var over = x.need && x.bought > x.need ? r2(x.bought - x.need) : 0, done = x.need && !x.left;
    var b = function (k, t, c) { return '<button type="button" class="' + (c || 'pbtn') + '" data-mt="' + k + '" data-i="' + i + '" aria-label="' + E(t + ': ' + x.name) + '">' + t + '</button>'; };
    return '<div class="mt-row"><span class="mt-n"><b>' + E(x.name) + '</b><small>' +
      (x.need ? 'Need ' + x.need + (x.bought ? ', bought ' + x.bought : '') : 'Bought ' + x.bought) + (x.price && x.left ? '. About ' + H.cedis(x.price * x.left) + ' to buy' + (x.was ? ', at the price last paid' : '') : '') + '</small></span>' +
      '<span class="mt-q ' + (over ? 'mt-over' : done ? 'mt-ok' : '') + '">' + (over ? over + ' extra' : done ? '✓ Bought' : x.bought && x.left ? x.left + ' more to buy' : '') + '</span>' +
      (live && x.left ? b('buy', x.bought ? 'Buy the rest' : 'Tick off') : '') + (x.item ? b('item', 'Change', 'mt-link') : '') +
      (x.buys.length ? '<ul class="mt-buys">' + x.buys.map(function (m) {
        return '<li><span>' + m.qty + (m.amount == null ? ', price not entered' : m.amount ? ' for ' + H.cedis(m.amount) : ', already had it') + (m.supplier ? ', ' + E(m.supplier) : '') + (m.bought_on ? ', ' + H.day(m.bought_on) : '') + '</span><button type="button" data-mt="edit" data-id="' + m.id + '" aria-label="Change this purchase of ' + E(x.name) + '">Change</button></li>'; }).join('') + '</ul>' : '') + '</div>';
  }
  function section(p) {
    var head = function (b) { return '<section class="pj-sec"><div class="pj-sh"><h3>Materials</h3><span>' + b + '</span></div>'; };
    if (!H.state().materials) return head('') + '<p class="fempty">The materials list could not be loaded just now. Check your connection and refresh.</p></section>';
    var src = sources(p), live = !!LIVE[H.stage(p)], g = ''; shown = lines(p, src);
    var btn = function (k, t) { return '<button type="button" class="pbtn" data-mt="' + k + '">' + t + '</button>'; };
    var need = shown.filter(function (x) { return x.need; }), done = need.filter(function (x) { return !x.left; }).length, spent = paid(p);
    var toBuy = shown.reduce(function (t, x) { return t + x.left * x.price; }, 0), noPrice = shown.some(function (x) { return x.left && !x.price; }), blank = shown.some(function (x) { return x.blank; });
    var h = head((need.length ? btn('send', 'Send or print') : '') + btn('add', 'Add an item') + btn('other', 'Enter a purchase'));
    if (!shown.length) h += '<p class="fempty">' + (src.some(function (s) { return s.row && s.buy === undefined && !s.old; }) ? 'Counting…' : 'Save a cut list or a design in this project and its materials are listed here.') + '</p>';
    else {
      if (!live) h += '<p class="pj-hint"><span>' + (H.stage(p) === 'lost' ? 'This project did not go ahead, so nothing here needs buying.' : 'Draft. It becomes the list to buy from when the project is Approved.') + '</span>' + (H.stage(p) === 'lost' ? '' : '<button type="button" class="pbtn" data-stage="approved">Move it to Approved</button>') + '</p>';
      h += '<p class="fnote">' + (need.length ? done + ' of ' + plural(need.length, 'item') + ' bought. ' : '') + (spent ? H.cedis(spent) + ' spent' + (blank ? ', some prices not entered' : '') + '. ' : blank ? 'Some prices not entered. ' : '') + (toBuy ? 'About ' + H.cedis(toBuy) + ' still to spend' + (noPrice ? ', not counting items with no price yet' : '') + '.' : '') + '</p>';
      h += '<div class="flist">' + shown.map(function (x, i) { var t = x.group !== g ? '<h4 class="mt-g">' + (TITLE[x.group] || x.group) + '</h4>' : ''; g = x.group; return t + row(x, i, live); }).join('') + '</div>';
    }
    if (src.length) h += '<details class="mt-src"' + (open ? ' open' : '') + '><summary>What this is counted from (' + src.length + ')</summary><p class="fnote">Leave out an old version or an option the client did not choose. Boards and edge band come from cut lists; designs add the hardware.</p><ul>' + src.map(function (s, i) {
      var name = '<span>' + E(s.name) + ' <small>' + s.what + '</small></span>', link = s.row ? E(F.openHref(s.row)) : '';
      if (s.old) return '<li>' + name + '<span>Not counted. <a href="' + link + '">Open it</a> and save it as a design.</span></li>';
      if (s.row && s.buy === null) return '<li>' + name + '<span>Not counted yet. <a href="' + link + '">Open it</a> and press Save once.</span></li>';
      if (s.row && s.buy === undefined) return '<li>' + name + '<span>Counting…</span></li>';
      if (s.row && s.buy === false) return '<li>' + name + '<span>Could not be loaded. Refresh to try again.</span></li>';
      return '<li>' + name + '<select data-ms="' + E(s.key) + '" aria-label="Count ' + E(s.name) + '">' + (s.cut ? [['all', 'Counted'], ['off', 'Left out']] : [['hw', 'Hardware only'], ['all', 'Boards and hardware'], ['off', 'Left out']]).map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === s.mode ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></li>';
    }).join('') + '</ul></details>';
    var big = CutCount.count(src.filter(function (s) { return s.cut && s.mode === 'all'; }).map(function (s) { return s.cut; })).big;
    if (big) h += '<p class="fwarn">' + plural(big, 'part') + ' bigger than the board ' + (big === 1 ? 'is' : 'are') + ' not counted. Check the cut list.</p>';
    return h + '</section>';
  }
  function redraw() { var d = document.querySelector('#pjMat details'); if (d) open = d.open; H.redraw(); }

  // designs keep their materials inside the file, so each is fetched once (null = saved before 2026-12-31, false = failed)
  async function load(p) {
    var want = p.rows.filter(function (r) { return r.tool === 'smart' && r.file && designs[dkey(r)] === undefined; }); if (!want.length) return;
    await Promise.all(want.map(function (r) { return F.get(r.file.id).then(function (f) { designs[dkey(r)] = Array.isArray(f.data && f.data.buy) ? f.data.buy : null; }, function () { designs[dkey(r)] = false; }); }));
    var box = document.getElementById('pjMat'); if (!box || H.current() !== p) return;
    var d = box.querySelector('details'), f = document.activeElement; if (d) open = d.open;
    if (!box.contains(f)) box.innerHTML = section(p); else redraw();
  }

  // ---------- changes ----------
  function where(p) { return { client_id: p.cid || null, job: p.name }; }
  function put(m) { var l = H.state().materials, i = l.map(function (x) { return x.id; }).indexOf(m.id); if (i < 0) l.push(m); else l[i] = m; }
  function drop(id) { H.state().materials = all().filter(function (m) { return m.id !== id; }); }
  async function make(p, o) { await H.keep(p); var r = await C.api('/materials', { method: 'POST', body: Object.assign(where(p), o) }); put(r.material); return r.material; }
  async function change(id, o) { var r = await C.api('/materials/' + id, { method: 'PUT', body: o }); put(r.material); }
  async function del(p, m) {
    await C.api('/materials/' + m.id, { method: 'DELETE' }); drop(m.id); redraw();
    H.toast((m.kind === 'buy' ? 'Purchase removed: ' : 'Taken off the list: ') + m.name + '.', function () {
      H.run(async function () { await make(p, { kind: m.kind, name: m.name, qty: m.qty, amount: m.amount, supplier: m.supplier, bought_on: m.bought_on, mode: m.mode }); redraw(); H.toast('Put back.'); });
    });
  }
  function choose(sel, p) {
    var key = sel.dataset.ms, v = sel.value, cur = mine(p).filter(function (m) { return m.kind === 'src' && m.name === key; })[0];
    H.run(async function () {
      try { if (cur) await change(cur.id, { mode: v }); else await make(p, { kind: 'src', name: key, mode: v }); }
      finally { open = true; H.redraw(); var s = document.querySelector('[data-ms="' + CSS.escape(key) + '"]'); if (s) s.focus({ preventScroll: true }); }
    });
  }

  // one small form for buying, changing a purchase and typing an item; resolves the values, 'del', or null
  function form(title, o) {
    F.css(); return new Promise(function (done) {
      var d = document.createElement('dialog'), sup = {}, nm = {}; d.className = 'mf-dlg';
      all().forEach(function (m) { if (m.supplier) sup[m.supplier] = 1; }); shown.forEach(function (x) { nm[x.name] = 1; });
      var opts = function (id, l) { return '<datalist id="' + id + '">' + Object.keys(l).map(function (v) { return '<option value="' + E(v) + '">'; }).join('') + '</datalist>'; };
      d.setAttribute('aria-labelledby', 'mt-t');
      d.innerHTML = '<form method="dialog"><h2 id="mt-t">' + E(title) + '</h2>' +
        (o.askName ? '<label for="mt-name">Item</label><input id="mt-name" maxlength="160" required list="mt-names" autocomplete="off" value="' + E(o.name || '') + '">' + (o.buy ? opts('mt-names', nm) : '') : '<p>' + E(o.name) + '</p>') +
        '<label for="mt-qty">How many</label><input id="mt-qty" type="number" min="0.01" step="any" inputmode="decimal" required value="' + (o.qty || '') + '">' +
        (o.buy ? '<label for="mt-amt">Paid in total (GH₵)</label><input id="mt-amt" type="number" min="0" step="any" inputmode="decimal" value="' + (o.amount == null ? '' : o.amount) + '" aria-describedby="mt-h"><p id="mt-h">Enter 0 if you already had it. Leave it empty to fill in later.</p>' +
          '<label for="mt-day">Date</label><input id="mt-day" type="date" value="' + E(o.bought_on || '') + '">' +
          '<label for="mt-sup">Bought from (optional)</label><input id="mt-sup" maxlength="120" list="mt-sups" autocomplete="off" value="' + E(o.supplier || '') + '">' + opts('mt-sups', sup) : '') +
        '<div class="mf-acts"><button type="submit" class="mf-go">Save</button>' + (o.id ? '<button type="button" data-x="del">' + (o.buy ? 'Remove this purchase' : 'Take it off the list') + '</button>' : '') + '<button type="button" data-x="">Cancel</button></div></form>';
      document.body.appendChild(d); var end = function (v) { d.close(); d.remove(); done(v); }, q = function (i) { return d.querySelector('#mt-' + i); };
      d.addEventListener('cancel', function (e) { e.preventDefault(); end(null); });
      d.addEventListener('click', function (e) { var b = e.target.closest('[data-x]'); if (b) end(b.dataset.x || null); });
      d.querySelector('form').onsubmit = function (e) {
        e.preventDefault(); var v = { qty: +q('qty').value }; if (o.askName) { v.name = q('name').value.trim(); if (!v.name) { q('name').value = ''; q('name').reportValidity(); return; } }
        if (o.buy) { v.amount = q('amt').value === '' ? null : +q('amt').value; v.bought_on = q('day').value; v.supplier = q('sup').value.trim(); }
        end(v);
      };
      d.showModal(); (q(o.askName ? 'name' : o.buy && !o.id ? 'amt' : 'qty')).focus();
    });
  }
  function click(b, p) {
    var k = b.dataset.mt, x = shown[+b.dataset.i];
    if (k === 'send') return send(p);
    H.run(async function () {
      var m = k === 'edit' ? all().filter(function (y) { return y.id === +b.dataset.id; })[0] : k === 'item' ? x.item : null, v;
      if (m) {
        v = await form(m.kind === 'buy' ? 'Change this purchase' : 'Change this item', Object.assign({}, m, { buy: m.kind === 'buy', askName: true })); if (!v) return;
        if (v === 'del') return del(p, m); await change(m.id, v);
      } else if (k === 'add') { v = await form('Add an item to the list', { askName: true, qty: 1 }); if (!v) return; await make(p, Object.assign({ kind: 'item' }, v)); }
      else {
        v = await form('What did you buy?', { buy: true, name: x && x.name, askName: k === 'other', qty: x && x.left, bought_on: H.today() }); if (!v) return;
        if (!v.name) v.name = x.name; m = await make(p, Object.assign({ kind: 'buy' }, v));
        redraw(); H.toast(m.name + ': ' + m.qty + ' ticked off.', function () { H.run(async function () { await C.api('/materials/' + m.id, { method: 'DELETE' }); drop(m.id); redraw(); H.toast('Put back.'); }); }); return;
      }
      redraw(); H.toast('Saved.');
    });
  }

  // ---------- the list for whoever goes shopping: WhatsApp or paper. No client name, address or prices unless asked for ----------
  function send(p) {
    F.css(); var d = document.createElement('dialog'), live = !!LIVE[H.stage(p)], some = shown.some(function (x) { return x.left && x.price; }); d.className = 'mf-dlg'; d.setAttribute('aria-labelledby', 'mt-s');
    d.innerHTML = '<form method="dialog"><h2 id="mt-s">Send or print the list</h2>' + (live ? '' : '<p>The project is not Approved yet, so the list is marked as a draft.</p>') +
      '<label for="mt-what">What to put on it</label><select id="mt-what"><option value="left">What is still to buy</option><option value="all">The whole list</option></select>' +
      (some ? '<label style="display:flex;gap:.5rem;align-items:center"><input type="checkbox" id="mt-pr" style="width:20px;height:20px">Show expected prices</label>' : '') +
      '<div class="mf-acts"><button type="button" class="mf-go" data-x="wa">Send on WhatsApp</button><button type="button" data-x="pr">Print or save as PDF</button><button type="button" data-x="">Cancel</button></div></form>';
    document.body.appendChild(d); var end = function () { d.close(); d.remove(); };
    d.addEventListener('cancel', function (e) { e.preventDefault(); end(); });
    d.querySelector('form').onsubmit = function (e) { e.preventDefault(); };
    d.onclick = function (e) {
      var b = e.target.closest('[data-x]'); if (!b) return; var k = b.dataset.x; if (!k) return end();
      var whole = d.querySelector('#mt-what').value === 'all', pr = d.querySelector('#mt-pr'), money = !!(pr && pr.checked);
      var l = shown.filter(function (x) { return whole ? x.need : x.left; }).map(function (x) { var n = whole ? x.need : x.left; return { name: x.name, group: x.group, n: n, cost: money && x.price ? n * x.price : 0 }; });
      if (!l.length) { alert('Everything on the list is bought.'); return; }
      end(); (k === 'wa' ? whatsapp : print)(p, l, live, money);
    };
    d.showModal(); d.querySelector('select').focus();
  }
  function sum(l) { return l.reduce(function (t, x) { return t + x.cost; }, 0); }
  function whatsapp(p, l, live, money) {
    var t = '*Materials: ' + p.name + '*\n' + (live ? '' : 'DRAFT, do not buy yet\n'), g = '';
    l.forEach(function (x) { if (x.group !== g) { g = x.group; t += '\n*' + (TITLE[g] || g) + '*\n'; } t += x.n + ' × ' + x.name + (x.cost ? ' (about ' + H.cedis(x.cost) + ')' : '') + '\n'; });
    if (money && sum(l)) t += '\nAbout ' + H.cedis(sum(l)) + ' in all' + (l.some(function (x) { return !x.cost; }) ? ', not counting items with no price' : '');
    window.open('https://wa.me/?text=' + encodeURIComponent(t.replace(/\u00a0/g, ' ').trim()), '_blank', 'noopener');
  }
  function print(p, l, live, money) {
    var o = document.getElementById('mtPrint'); if (o) o.remove(); o = document.createElement('div'); o.id = 'mtPrint';
    var biz = ((H.state().config || {}).brand || {}).name, g = '';
    o.innerHTML = '<h1>Materials: ' + E(p.name) + '</h1><p>' + (biz ? E(biz) + ', ' : '') + H.day(H.today()) + (live ? '' : '. <b>Draft, do not buy yet</b>') + '</p><table><thead><tr><th></th><th>Item</th><th class="r">How many</th>' + (money ? '<th class="r">Expected</th>' : '') + '<th class="r">Paid (GH₵)</th></tr></thead><tbody>' +
      l.map(function (x) { var t = x.group !== g ? '<tr><td colspan="' + (money ? 5 : 4) + '"><b>' + E(TITLE[x.group] || x.group) + '</b></td></tr>' : ''; g = x.group; return t + '<tr><td><span class="box"></span></td><td>' + E(x.name) + '</td><td class="r">' + x.n + '</td>' + (money ? '<td class="r">' + (x.cost ? H.cedis(x.cost) : '') + '</td>' : '') + '<td style="width:28mm"></td></tr>'; }).join('') +
      (money && sum(l) ? '<tr><td></td><td><b>About, for the priced items</b></td><td></td><td class="r"><b>' + H.cedis(sum(l)) + '</b></td><td></td></tr>' : '') + '</tbody></table><p style="margin-top:5mm">Keep the receipts with this sheet.</p>';
    document.body.appendChild(o); document.body.classList.add('mt-printing');
    window.addEventListener('afterprint', function () { document.body.classList.remove('mt-printing'); }, { once: true });
    window.print();
  }

  window.Materials = {
    init: function (h) { H = h; }, section: section, load: load, click: click, choose: choose, paid: paid,
    any: function (p) { return lines(p, sources(p)).some(function (x) { return x.left; }); },
    todo: function (p) {   // for closing: items not bought yet, purchases with no price
      return { left: lines(p, sources(p)).filter(function (x) { return x.left; }).length, blank: buys(p).filter(function (m) { return m.amount == null; }).length };
    },
    ids: function (p) { return mine(p).map(function (m) { return m.id; }); },
    move: async function (ids, cid, job) { if (ids.length) await C.api('/materials/move', { method: 'PUT', body: { ids: ids, client_id: cid || null, job: job } }); }
  };
})();
