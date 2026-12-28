/* © 2015–2026 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see https://neewoodygh.com/terms */
/* Projects tab on Home (2026-12-24, owner: "turn Clients into a project management tab where each client opens into
 * everything made for them"; plan in docs/projects-and-business-plan.md). Step 1: over what is already saved.
 * A project IS a My files job folder (client + job name); /api/projects only adds stage, address, dates and notes, so a
 * job folder nobody has opened here still shows. Prices come from js/quote-calc.js, the same sums as Job Pricing.
 * Addresses: #projects · #project=<id> · #project=c<client id>/<name> (no record yet) · #client=<id> · #client=t/<name>
 * File tools (2026-12-28, owner: "move, remove and whatever handy thing you can think of"): a More menu on every save, tick
 * several to move, take out, download or delete them together, upload into a project, copy a whole project. Designs and
 * measured rooms (r.file, /api/files) can be renamed, copied, downloaded and deleted here; the older tools' saves only
 * change folder, their own data is never written. Everything that moves or deletes has Undo.
 * Needs concierge.js, my-files.js and quote-calc.js. The page calls Projects.init(...) once and Projects.render() after a load. */
(function () {
  'use strict';
  var C = window.Concierge, F = window.MyFiles, Q = window.QuoteCalc, E = F.esc, O, host;
  var STAGES = [['enquiry', 'Enquiry'], ['quoted', 'Quoted'], ['approved', 'Approved'], ['workshop', 'In the workshop'], ['installed', 'Installed'], ['paid', 'Paid'], ['lost', 'Did not go ahead']];
  var LABEL = {}; STAGES.forEach(function (s) { LABEL[s[0]] = s[1]; });
  var DONE = { paid: 1, lost: 1 };
  var QSTAT = { draft: 'Draft', sent: 'Sent', accepted: 'Accepted', declined: 'Declined' };
  var view = { q: '', stage: 'open' }, note = '';

  function low(s) { return String(s || '').trim().toLowerCase(); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function cedis(n) { return 'GH₵\u00a0' + Math.round(n).toLocaleString('en-US'); }
  function day(v) { return v ? new Date(v + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  // ---------- the model: projects and clients read off what is saved ----------
  function model() {
    var st = O.state(), m = { projects: [], clients: [], byId: {} }, idOf = {}, map = {}, groups = {};
    (st.clients || []).forEach(function (c) { m.byId[c.id] = c; idOf[low(c.name)] = c.id; });
    function group(cid, name) {
      var k = cid ? 'c' + cid : 't' + low(name);
      return groups[k] || (groups[k] = { cid: cid, name: name, rec: m.byId[cid] || null, loose: [], projects: [], t: 0 });
    }
    function add(cid, name, rec) {
      var g = group(cid, cid ? m.byId[cid].name : ''), p = { id: rec ? rec.id : null, rec: rec, cid: cid, client: g.name, name: name, rows: [], t: rec ? O.ms(rec.updated_at) : 0 };
      g.projects.push(p); m.projects.push(p); return p;
    }
    (st.projects || []).forEach(function (r) {
      var cid = m.byId[r.client_id] ? r.client_id : 0, p = add(cid, r.name, r), k = cid + '|' + low(r.name);
      if (!map[k]) map[k] = p;
    });
    (st.clients || []).forEach(function (c) { group(c.id, c.name); });
    (st.rows || []).forEach(function (r) {
      var cid = idOf[low(r.folder)] || 0, g;
      if (r.job) {
        var k = cid + '|' + low(r.job), p = map[k] || (map[k] = add(cid, r.job, null));
        p.rows.push(r); p.t = Math.max(p.t, r.t || 0); g = group(cid, p.client);
      } else { g = group(cid, cid ? m.byId[cid].name : r.folder); g.loose.push(r); }
      g.t = Math.max(g.t, r.t || 0);
    });
    m.clients = Object.keys(groups).map(function (k) { return groups[k]; });
    return m;
  }
  function stageOf(p) { return p.rec ? p.rec.stage : ''; }
  function late(p) { var s = stageOf(p); return !!(p.rec && p.rec.due_date && p.rec.due_date < today() && !DONE[s] && s !== 'installed'); }
  function href(p) { return '#project=' + (p.id ? p.id : 'c' + p.cid + '/' + encodeURIComponent(p.name)); }
  function clientHref(g) { return '#client=' + (g.cid ? g.cid : 't/' + encodeURIComponent(g.name)); }

  // Quoted = accepted quotes; with none accepted, every quote not declined. Invoiced and paid count invoices only
  // (a receipt repeats an invoice's payment). Other currencies are kept apart, never added to cedis.
  function sums(p) {
    if (p.sums) return p.sums;
    var cfg = O.state().config, qs = p.rows.filter(function (r) { return r.q; }), acc = qs.filter(function (r) { return r.q.status === 'accepted'; });
    var use = acc.length ? acc : qs.filter(function (r) { return r.q.status !== 'declined'; });
    var s = { quotes: qs.length, used: use, accepted: acc.length, quoted: 0, planned: 0, spent: 0, entries: 0, invoices: 0, invoiced: 0, paid: 0, owed: 0, other: 0 };
    use.forEach(function (r) { var c = Q.calcQuote(r.q, cfg); s.quoted += c.quotedPrice; s.planned += c.rawCost; });
    qs.forEach(function (r) { var a = Q.calcActual(r.q.expenditure || []); Object.keys(a).forEach(function (k) { s.spent += a[k]; }); s.entries += (r.q.expenditure || []).length; });
    p.rows.forEach(function (r) {
      if (!r.inv || kind(r.inv) !== 'invoice') return;
      var v = invoice(r.inv); if (!v.cedis) { s.other++; return; }
      s.invoices++; s.invoiced += v.total; s.paid += v.paid; s.owed += Math.max(0, v.total - v.paid);
    });
    return (p.sums = s);
  }
  function kind(e) { return e.docType || (e.data && e.data.docType) || 'invoice'; }
  function invoice(e) {
    var d = e.data || {}, cur = String(d.currency || 'GH₵').trim();
    return { total: +e.total || 0, paid: +d.paid || 0, cur: cur, cedis: /^(gh₵|ghs|gh¢|₵)$/i.test(cur) };
  }
  function money(v, n) { return v.cedis ? cedis(n) : v.cur + ' ' + Math.round(n).toLocaleString('en-US'); }

  // ---------- pieces ----------
  function chip(p) {
    var s = stageOf(p);
    return '<span class="pj-stage' + (s ? ' s-' + s : '') + '">' + E(s ? LABEL[s] : 'No stage yet') + '</span>' + (late(p) ? '<span class="pj-late">Late</span>' : '');
  }
  function projectRow(p, noClient) {
    var s = sums(p), bits = [];
    if (!noClient) bits.push(p.client || 'No client');
    if (s.quoted) bits.push((s.accepted ? 'Agreed ' : 'Quoted ') + cedis(s.quoted));
    if (s.owed) bits.push('Owed ' + cedis(s.owed));
    if (p.rec && p.rec.due_date) bits.push('Due ' + day(p.rec.due_date));
    bits.push(plural(p.rows.length, 'save'));
    return '<li><a class="pj-row" href="' + E(href(p)) + '"><span class="pj-n"><b>' + E(p.name) + '</b><small>' + E(bits.join(', ')) + '</small></span><span class="pj-tags">' + chip(p) + '</span></a></li>';
  }
  function byDue(a, b) {
    var x = (a.rec && a.rec.due_date) || '9999', y = (b.rec && b.rec.due_date) || '9999';
    return x < y ? -1 : x > y ? 1 : b.t - a.t;
  }
  function crumbs(list) {
    return '<nav class="fcrumb" aria-label="Projects">' + list.map(function (c, i) {
      return i === list.length - 1 ? '<strong>' + E(c[0]) + '</strong>' : '<a href="' + E(c[1]) + '">' + E(c[0]) + '</a><span class="sep">›</span>';
    }).join('') + '</nav>';
  }
  function saveRow(r, extra, left) {
    var link = O.openHref(r);
    return '<div class="frow">' + (left || '') + '<span class="ftool' + (r.file ? '' : ' old') + '">' + E(O.tools[r.tool] || r.tool) + '</span>' +
      '<span class="fmain"><a class="fname" href="' + E(link) + '">' + E(r.name) + '</a><span class="fpath">Saved ' + E(O.date(r.date)) + '</span></span>' + (extra || '') + '</div>';
  }

  // ---------- all projects ----------
  function drawList(m) {
    var n = { open: 0, all: m.projects.length };
    m.projects.forEach(function (p) { var s = stageOf(p); if (!DONE[s]) n.open++; if (s) n[s] = (n[s] || 0) + 1; });
    var q = low(view.q);
    var ps = m.projects.filter(function (p) {
      var s = stageOf(p);
      if (view.stage === 'open' ? DONE[s] : view.stage !== 'all' && s !== view.stage) return false;
      return !q || low(p.name + ' ' + p.client + ' ' + (p.rec ? p.rec.address : '')).indexOf(q) >= 0;
    }).sort(byDue);
    var cs = m.clients.filter(function (g) { return (g.projects.length || g.loose.length || g.rec) && (!q || low(g.name || 'no client').indexOf(q) >= 0); })
      .sort(function (a, b) { return (!a.name) - (!b.name) || b.t - a.t || a.name.localeCompare(b.name); });
    var h = '<div class="ftools"><input type="search" id="pjQ" placeholder="Search projects and clients" aria-label="Search projects and clients" value="' + E(view.q) + '">' +
      '<select id="pjStage" aria-label="Show projects at"><option value="open">Not finished (' + n.open + ')</option>' + STAGES.filter(function (s) { return n[s[0]]; }).map(function (s) {
        return '<option value="' + s[0] + '">' + s[1] + ' (' + n[s[0]] + ')</option>'; }).join('') + '<option value="all">All projects (' + n.all + ')</option></select></div>';
    if (!m.projects.length) h += '<p class="fempty">No projects yet. A project keeps one job together: its design, cut lists, price, invoices, dates and notes. Press New project, or open a client below and put what you have already saved into one.</p>';
    else if (!ps.length) h += '<p class="fempty">No projects match.</p>';
    else h += '<ul class="pj-list">' + ps.map(function (p) { return projectRow(p); }).join('') + '</ul>';
    if (cs.length) h += '<h2 class="fhead">Clients</h2><div class="fgrid">' + cs.map(function (g) {
      return '<a class="ftile' + (g.name ? '' : ' none') + '" href="' + E(clientHref(g)) + '"><span class="ftn">' + E(g.name || 'No client') + '</span><small>' +
        (g.projects.length ? plural(g.projects.length, 'project') : 'No projects yet') + '</small>' + (g.loose.length ? '<small>' + plural(g.loose.length, 'save') + ' not in a project</small>' : '') + '</a>';
    }).join('') + '</div>';
    return h;
  }

  // ---------- one client ----------
  function drawClient(g) {
    var c = g.rec, h = crumbs([['All projects', '#projects'], [g.name || 'No client', '']]);
    h += '<div class="pj-head"><h2>' + E(g.name || 'No client') + '</h2>' + (c && c.phone ? '<span class="pj-links"><a href="' + E(wa(c.phone)) + '" target="_blank" rel="noopener">WhatsApp</a><a href="tel:' + E(c.phone.replace(/[^\d+]/g, '')) + '">Call</a></span>' : '') + '</div>';
    h += '<h3 class="fhead">Projects</h3>' + (g.projects.length ? '<ul class="pj-list">' + g.projects.slice().sort(byDue).map(function (p) { return projectRow(p, true); }).join('') + '</ul>' : '<p class="fempty">No projects yet.</p>') +
      '<p class="pj-act"><button type="button" class="pbtn" data-act="new">New project</button></p>';
    if (g.loose.length) {
      h += '<h3 class="fhead">Saved, but not in a project</h3><p class="fnote">Tick what belongs together, choose the project, then press Put in project. Nothing changes inside the tools.</p>' +
        '<div class="flist">' + g.loose.slice().sort(function (a, b) { return b.t - a.t; }).map(function (r, i) {
          var can = r.file || r.ref;
          return saveRow(r, r.q ? '<span class="pj-amt">' + cedis(Q.calcQuote(r.q, O.state().config).quotedPrice) + '</span>' : '', can ? '<input type="checkbox" data-loose="' + O.state().rows.indexOf(r) + '" aria-label="Choose ' + E(r.name) + '">' : '');
        }).join('') + '</div>' +
        '<div class="pj-put"><select id="pjTo" aria-label="Project"><option value="new">A new project…</option>' + g.projects.map(function (p, i) { return '<option value="' + i + '"' + (i === 0 ? ' selected' : '') + '>' + E(p.name) + '</option>'; }).join('') +
        '</select><button type="button" class="pbtn" data-act="put">Put in project</button></div>';
    }
    if (c) h += '<h3 class="fhead">Contact</h3><form class="pj-form" data-form="client"><div class="pj-two"><div><label for="pjPhone">Phone or WhatsApp</label><input id="pjPhone" type="tel" maxlength="32" value="' + E(c.phone || '') + '"></div></div>' +
      '<label for="pjCNote">Notes about this client</label><textarea id="pjCNote" maxlength="500" rows="3">' + E(c.notes || '') + '</textarea><button type="submit" class="pbtn">Save contact</button></form>';
    return h;
  }
  function wa(phone) {
    var d = String(phone).replace(/\D/g, '');
    return C.waLink(d.length === 10 && d.charAt(0) === '0' ? '233' + d.slice(1) : d);
  }

  // ---------- one project ----------
  var NEW = { room: 'Measure a room', smart: 'New design', cutsheet: 'New cut list', quote: 'New quote', invoice: 'New invoice' };
  function section(title, rows, btns, empty) {
    return '<section class="pj-sec"><div class="pj-sh"><h3>' + title + '</h3><span>' + btns + '</span></div>' + (rows ? '<div class="flist">' + rows + '</div>' : '<p class="fempty">' + empty + '</p>') + '</section>';
  }
  function drawProject(p) {
    var r0 = p.rec || {}, s = sums(p), g = { cid: p.cid, name: p.client }, c = O.state().clients.filter(function (x) { return x.id === p.cid; })[0], st = stageOf(p);
    var newB = function (t) { return '<button type="button" class="pbtn" data-start="' + t + '">' + NEW[t] + '</button>'; };
    var row = function (r, extra) {   // a save with its tick box and More menu
      var i = O.state().rows.indexOf(r); if (!r.file && !r.ref) return saveRow(r, extra);
      var b = function (k, t, c) { return '<button type="button" data-do="' + k + '" data-r="' + i + '"' + (c ? ' class="' + c + '"' : '') + '>' + t + '</button>'; };
      return saveRow(r, (extra || '') + '<details class="fmore"><summary aria-label="More for ' + E(r.name) + '">More</summary><div>' +
        (r.file ? b('rename', 'Rename') + b('copy', 'Duplicate') : '') + b('move', 'Move to another project') + (r.file ? b('down', 'Download') : '') +
        '<button type="button" data-out="' + i + '">Take out of this project</button>' + (r.file ? b('del', 'Delete', 'del') : '') + '</div></details>',
        '<input type="checkbox" data-tick="' + i + '" aria-label="Choose ' + E(r.name) + '">');
    };
    var of = function (f) { return p.rows.filter(f).sort(function (a, b) { return b.t - a.t; }); };
    var h = crumbs([['All projects', '#projects'], [p.client || 'No client', clientHref(g)], [p.name, '']]);
    h += '<div class="pj-head"><h2>' + E(p.name) + '</h2><span class="pj-links">' + (late(p) ? '<span class="pj-late">Late</span>' : '') +
      (c && c.phone ? '<a href="' + E(wa(c.phone)) + '" target="_blank" rel="noopener">WhatsApp ' + E(p.client) + '</a>' : '') + '</span></div>';
    h += '<div class="pj-steps" role="group" aria-label="Stage">' + STAGES.map(function (x) {
      return '<button type="button" data-stage="' + x[0] + '" aria-pressed="' + (st === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';

    var tile = function (n, l, sub) { return '<div class="htile"><span class="n">' + n + '</span><span class="l">' + l + '</span><span class="m">' + sub + '</span></div>'; };
    if (s.quotes || s.invoices) h += '<div class="htiles pj-money" role="group" aria-label="Money">' +
      tile(cedis(s.quoted), s.accepted ? 'Agreed price' : 'Quoted', s.accepted ? plural(s.accepted, 'accepted quote') : s.used.length ? plural(s.used.length, 'quote') + ', none accepted yet' : 'No live quote') +
      tile(cedis(s.paid), 'Paid', s.invoices ? 'Of ' + cedis(s.invoiced) + ' invoiced' : 'No invoice yet') +
      tile(cedis(s.owed), 'Still owed', 'On saved invoices') +
      tile(cedis(s.spent), 'Spent so far', s.used.length ? 'Planned cost ' + cedis(s.planned) : 'No quote to compare with') + '</div>';
    if (s.other) h += '<p class="fsum">' + plural(s.other, 'invoice') + ' in another currency not counted above.</p>';

    h += section('Measurements', of(function (r) { return r.tool === 'room'; }).map(function (r) { return row(r); }).join(''), newB('room'), 'No room measured yet. Press this on site and go round the room wall by wall.');
    h += section('Design', of(function (r) { return r.tool === 'smart' || r.tool === 'cutlist'; }).map(function (r) { return row(r); }).join(''), newB('smart'), 'No design yet.');
    h += section('Cut lists', of(function (r) { return r.tool === 'cutsheet'; }).map(function (r) { return row(r); }).join(''), newB('cutsheet'), 'No cut list yet.');
    h += section('Price', of(function (r) { return r.q; }).map(function (r) {
      return row(r, '<span class="pj-amt">' + cedis(Q.calcQuote(r.q, O.state().config).quotedPrice) + '<small>' + E(QSTAT[r.q.status] || 'Draft') + '</small></span>');
    }).join(''), newB('quote'), 'No quote yet.');
    h += section('Invoices and payments', of(function (r) { return r.inv; }).map(function (r) {
      var v = invoice(r.inv), k = kind(r.inv);
      return row(r, '<span class="pj-amt">' + E(money(v, v.total)) + (k === 'invoice' ? '<small>' + (v.paid >= v.total && v.total ? 'Paid in full' : v.paid ? 'Paid ' + E(money(v, v.paid)) : 'Nothing paid yet') + '</small>' : '') + '</span>');
    }).join(''), (s.accepted ? '<button type="button" class="pbtn" data-act="invoiceQuote">Invoice the agreed price</button>' : '') + newB('invoice'), 'No invoice yet.');
    var qs = of(function (r) { return r.q; });
    h += '<section class="pj-sec"><div class="pj-sh"><h3>Costs</h3></div>' + (qs.length ? '<p class="fnote">What you really spent is entered on each quote, under Actual Costs.</p><div class="flist">' + qs.map(function (r) {
      var a = Q.calcActual(r.q.expenditure || []), t = Object.keys(a).reduce(function (x, k) { return x + a[k]; }, 0), k = (r.q.expenditure || []).length;
      return '<div class="frow"><span class="fmain"><a class="fname" href="' + E(O.openHref(r) + '&tab=costs') + '">' + E(r.name) + '</a><span class="fpath">' + (k ? plural(k, 'cost') + ' entered' : 'No costs entered yet') + '</span></span><span class="pj-amt">' + cedis(t) + '</span></div>';
    }).join('') + '</div>' : '<p class="fempty">Costs are entered on a quote. Make the quote first.</p>') + '</section>';

    h += '<section class="pj-sec"><div class="pj-sh"><h3>Details and notes</h3></div><form class="pj-form" data-form="project">' +
      '<label for="pjAddr">Site address</label><input id="pjAddr" maxlength="200" value="' + E(r0.address || '') + '">' +
      '<div class="pj-two"><div><label for="pjStart">Start date</label><input id="pjStart" type="date" value="' + E(r0.start_date || '') + '"></div><div><label for="pjDue">Promised date</label><input id="pjDue" type="date" value="' + E(r0.due_date || '') + '"></div></div>' +
      '<label for="pjNotes">Notes</label><textarea id="pjNotes" maxlength="4000" rows="5">' + E(r0.notes || '') + '</textarea><button type="submit" class="pbtn">Save details</button></form></section>';
    h += '<p class="pj-act"><button type="button" class="pbtn" data-act="rename">Rename or change client</button> <button type="button" class="pbtn" data-act="upload">Upload a file</button> <button type="button" class="pbtn" data-act="copyAll">Copy this project</button> <button type="button" class="pbtn del" data-act="remove">Remove this project</button></p>';
    h += '<div class="pj-bar" role="group" aria-label="With the ticked saves" hidden><b></b><button type="button" class="pbtn" data-do="move">Move</button><button type="button" class="pbtn" data-do="takeout">Take out</button><button type="button" class="pbtn" data-do="down">Download</button><button type="button" class="pbtn del" data-do="del">Delete</button><button type="button" class="pbtn" data-do="none">Clear</button></div>';
    return h;
  }

  // ---------- which page is open ----------
  var cur = null, curClient = null;
  function route(m) {
    cur = curClient = null;
    var x = location.hash.match(/^#(project|client)=(.+)$/); if (!x) return;
    var v = x[2], n; try { v = decodeURIComponent(v); } catch (e) {}
    if (x[1] === 'project') {
      if (/^\d+$/.test(v)) cur = m.projects.filter(function (p) { return p.id === +v; })[0] || null;
      else if ((n = v.match(/^c(\d+)\/(.*)$/))) cur = m.projects.filter(function (p) { return p.cid === +n[1] && low(p.name) === low(n[2]); })[0] || null;
    } else curClient = m.clients.filter(function (g) { return /^\d+$/.test(v) ? g.cid === +v : !g.cid && low(g.name) === low(v.replace(/^t\//, '')); })[0] || null;
  }
  function render() {
    if (!O || !O.state().rows) return;
    var m = model(); route(m);
    var missing = !cur && !curClient && /^#(project|client)=/.test(location.hash);
    host.innerHTML = (O.state().warn || []).map(function (w) { return '<p class="fwarn">' + E(w) + '</p>'; }).join('') +
      (missing ? '<p class="fwarn">That project or client is not in your account any more.</p>' : '') +
      (cur ? drawProject(cur) : curClient ? drawClient(curClient) : drawList(m)) + '<p class="pj-msg" role="status">' + E(note) + '</p>';
    var s = document.getElementById('pjStage'); if (s) { s.value = view.stage; if (s.selectedIndex < 0) { view.stage = s.value = 'open'; return render(); } }
  }
  function go(h) { if (location.hash === h) render(); else location.hash = h; }

  // ---------- changes ----------
  var busy = false;
  async function run(fn) {
    if (busy) return; busy = true; note = '';   // a message stays until the next change or link
    host.setAttribute('aria-busy', 'true');
    try { await fn(); } catch (e) { alert(message(e)); }
    busy = false; host.removeAttribute('aria-busy');
  }
  function message(e) {
    var c = e && e.data && e.data.error;
    if (c === 'project_exists') return 'That client already has a project with this name.';
    if (c === 'too_many_projects') return 'You have reached the most projects an account can hold (500).';
    if (c === 'invalid_date') return 'One of the dates is not a real date.';
    if (c === 'renew_required' || c === 'payment_required') return 'Changing projects needs an active membership. You can still open everything.';
    return F.err(e);
  }
  function put(rec) { var l = O.state().projects, i = l.map(function (x) { return x.id; }).indexOf(rec.id); if (i < 0) l.unshift(rec); else l[i] = rec; }
  // the project's record, made the first time something is changed on a folder that had none
  async function save(p, body) {
    if (!p.id) {
      var r = await C.api('/projects', { method: 'POST', body: Object.assign({ client_id: p.cid || null, name: p.name }, body) });
      if (r.existed) r = await C.api('/projects/' + r.project.id, { method: 'PUT', body: body });
      put(r.project); history.replaceState(null, '', '#project=' + r.project.id); return r.project;
    }
    var u = await C.api('/projects/' + p.id, { method: 'PUT', body: body }); put(u.project); return u.project;
  }
  async function file(r, cid, job) {   // put one save in a folder (job '' = under the client, in no project)
    if (r.file) return F.update(r.file.id, { client_id: cid || null, job: job });
    return C.api('/places', { method: 'PUT', body: { tool: r.tool, ref: r.ref, client_id: cid || null, job: job } });
  }
  // put saves back where they were: a file in its old folder, an older tool's save in its old place or its tool's own client
  function back(list) {
    var was = list.map(function (r) { return { r: r, f: r.file ? { client_id: r.file.client_id || null, job: r.file.job || '' } : null, p: r.place || null }; });
    return function () { return run(async function () {
      await each(was, function (w) {
        if (w.f) return F.update(w.r.file.id, w.f);
        return C.api('/places', { method: 'PUT', body: { tool: w.r.tool, ref: w.r.ref, client_id: w.p ? w.p.client_id || null : null, job: w.p ? w.p.job || '' : '', reset: !w.p } });
      });
      note = 'Put back.'; await O.reload();
    }); };
  }
  async function each(list, fn) {   // five at a time; how many failed
    var bad = 0; for (var i = 0; i < list.length; i += 5) await Promise.all(list.slice(i, i + 5).map(function (x) { return fn(x).catch(function () { bad++; }); })); return bad;
  }
  function what(rows) { return rows.length === 1 ? '"' + rows[0].name + '"' : plural(rows.length, 'save'); }
  function short(bad) { return bad ? ' ' + bad + ' could not be done: check your connection and try again.' : ''; }
  async function keepRec() { if (!cur.id) await save(cur, { stage: 'enquiry' }); }   // a project keeps its page when its last save leaves
  async function act(k, rows) {
    var files = rows.filter(function (r) { return r.file; }), left = rows.length - files.length, bad;
    if (k === 'rename') {
      var n = prompt('New name', rows[0].name); if (n == null || !(n = n.trim()) || n === rows[0].name) return;
      await F.update(rows[0].file.id, { name: n.slice(0, 80) }); await O.reload(); F.toast('Renamed.'); return;
    }
    if (k === 'move') {
      var d = await F.folderDialog({ title: 'Move ' + what(rows), askName: false, clientId: cur.cid, job: '', clients: O.state().clients, files: O.state().rows, primary: 'Move', jobLabel: 'Project name', needJob: true }); if (!d) return;
      if (d.newClient) O.state().clients.push(d.newClient);
      if ((d.client_id || 0) === cur.cid && low(d.job) === low(cur.name)) { alert('That is the project you are in.'); return; }
      await keepRec(); var undo = back(rows); bad = await each(rows, function (r) { return file(r, d.client_id, d.job); });
      await O.reload(); F.toast(what(rows) + ' moved to ' + d.job + '.' + short(bad), undo); return;
    }
    if (k === 'takeout') {
      await keepRec(); var un = back(rows); bad = await each(rows, function (r) { return file(r, cur.cid, ''); });
      await O.reload(); F.toast(what(rows) + (rows.length === 1 ? ' is' : ' are') + ' out of this project, still under ' + (cur.client || 'No client') + '.' + short(bad), un); return;
    }
    if (!files.length) { alert('Cut lists, quotes and invoices are ' + (k === 'del' ? 'deleted' : 'downloaded') + ' in their own tool: open one and press Files. Here you can move them or take them out of the project.'); return; }
    var skipped = left ? ' ' + plural(left, 'save') + ' from the other tools left as ' + (left === 1 ? 'it was' : 'they were') + '.' : '';
    if (k === 'copy') { await F.copy(files[0].file); await O.reload(); F.toast('Copied.'); return; }
    if (k === 'down') { for (var i = 0; i < files.length; i++) { var f = await F.get(files[i].file.id); F.download(f.name, f.tool, f.data); } F.toast(plural(files.length, 'file') + ' downloaded.' + skipped); return; }
    if (k === 'del') {
      if (files.length > 1 && !confirm('Delete ' + plural(files.length, 'file') + '?')) return;
      await keepRec(); var g = await F.removeUndo(files.map(function (r) { return r.file; }));
      await O.reload(); F.toast(plural(g.done, 'file') + ' deleted.' + short(g.failed) + skipped, g.done ? function () { run(async function () { await g.undo(); await O.reload(); }); } : null);
    }
  }
  function ticked() { return [].slice.call(host.querySelectorAll('[data-tick]:checked')).map(function (x) { return O.state().rows[+x.dataset.tick]; }); }
  function bar() { var b = host.querySelector('.pj-bar'), n = ticked().length; if (b) { b.hidden = !n; b.querySelector('b').textContent = n + ' ticked'; } }
  function upload() {
    var i = document.createElement('input'), at = { client_id: cur.cid || null, job: cur.name }; i.type = 'file'; i.accept = '.json,application/json'; i.multiple = true; i.hidden = true; document.body.appendChild(i);
    i.onchange = function () { var l = [].slice.call(i.files); i.remove(); if (l.length) run(async function () {
      var ok = 0, bad = [];
      for (var k = 0; k < l.length; k++) try {
        var o = await F.readUpload(l[k]); if (o.tool !== 'smart' && o.tool !== 'room') throw new Error('it is a file for ' + (O.tools[o.tool] || 'another tool') + ', open it from Files in that tool');
        await F.create({ tool: o.tool, name: String(o.name || 'File').slice(0, 80), client_id: at.client_id, job: at.job, data: o.data }); ok++;
      } catch (e) { bad.push(l[k].name + ': ' + (e.data ? F.err(e) : e.message)); }
      if (ok) { await O.reload(); F.toast(plural(ok, 'file') + ' added to ' + at.job + '.'); }
      if (bad.length) alert('Not added:\n\n' + bad.join('\n'));
    }); };
    i.click();
  }
  // the same job again (a second apartment, another block): its designs and measured rooms copied into a new project
  async function copyAll() {
    var rows = cur.rows.filter(function (r) { return r.file; }), left = cur.rows.length - rows.length, notes = cur.rec && cur.rec.notes;
    var d = await dialog('Copy "' + cur.name + '"', 'Make the copy', cur.cid, (cur.name.slice(0, 75) + ' copy')); if (!d) return;
    if (d.newClient) O.state().clients.push(d.newClient);
    var r = await C.api('/projects', { method: 'POST', body: { client_id: d.client_id, name: d.job, notes: notes || '' } });
    if (r.existed) { alert('That client already has a project called "' + d.job + '". Choose another name.'); return; }
    put(r.project); var bad = await each(rows, function (x) { return F.copy(x.file, { name: x.name, client_id: d.client_id || null, job: d.job }); });
    await O.reload(); go('#project=' + r.project.id);
    F.toast(plural(rows.length - bad, 'file') + ' copied.' + short(bad) + (left ? ' Cut lists, quotes and invoices stay with the first project.' : ''));
  }
  async function clientId(g) { return g.cid || (g.name ? (await F.ensureClient(g.name)).id : 0); }
  function dialog(title, primary, cid, name) {
    return F.folderDialog({ title: title, askName: false, clientId: cid, job: name || '', clients: O.state().clients, files: [], primary: primary, jobLabel: 'Project name', needJob: true });
  }
  async function create(g) {
    var cid = g ? await clientId(g) : 0;
    if (g && g.name && !g.cid) await O.reload();
    var d = await dialog('New project', 'Create project', cid); if (!d) return null;
    var r = await C.api('/projects', { method: 'POST', body: { client_id: d.client_id, name: d.job } });
    if (d.newClient) O.state().clients.push(d.newClient);
    put(r.project); if (r.existed) note = 'You already had this project, so it was opened.';
    return r.project;
  }

  function onClick(e) {
    if (e.target.closest('a')) note = '';
    var b = e.target.closest('button'); if (!b || !host.contains(b)) return;
    var menu = b.closest('.fmore'); if (menu) menu.open = false;
    if (b.dataset.stage) return run(async function () {
      var s = b.dataset.stage; await save(cur, { stage: s }); note = 'Stage saved: ' + LABEL[s] + '.'; render();
      var on = host.querySelector('[data-stage="' + s + '"]'); if (on) on.focus({ preventScroll: true });
    });
    if (b.dataset.start) return start(b.dataset.start);
    if (b.dataset.out) return run(function () { return act('takeout', [O.state().rows[+b.dataset.out]]); });
    if (b.dataset.do === 'none') { host.querySelectorAll('[data-tick]:checked').forEach(function (x) { x.checked = false; }); bar(); return; }
    if (b.dataset.do) return run(function () { return act(b.dataset.do, b.dataset.r ? [O.state().rows[+b.dataset.r]] : ticked()); });
    if (b.dataset.act === 'upload') return upload();
    if (b.dataset.act === 'copyAll') return run(copyAll);
    var a = b.dataset.act;
    if (a === 'new') return run(async function () { var p = await create(curClient); if (p) go('#project=' + p.id); });
    if (a === 'put') return run(async function () {
      var rows = [].slice.call(host.querySelectorAll('[data-loose]:checked')).map(function (x) { return O.state().rows[+x.dataset.loose]; });
      if (!rows.length) { alert('Tick at least one save first.'); return; }
      var to = document.getElementById('pjTo').value, cid, name, open;
      if (to === 'new') { var p = await create(curClient); if (!p) return; cid = p.client_id; name = p.name; open = '#project=' + p.id; }
      else { var t = curClient.projects[+to]; cid = t.cid; name = t.name; open = href(t); }
      var failed = 0;
      for (var i = 0; i < rows.length; i += 5) await Promise.all(rows.slice(i, i + 5).map(function (r) { return file(r, cid, name).catch(function () { failed++; }); }));
      note = plural(rows.length - failed, 'save') + ' put in ' + name + '.' + (failed ? ' ' + failed + ' could not be moved: try again.' : '');
      await O.reload(); go(open);
    });
    if (a === 'rename') return run(async function () {
      var d = await dialog('Rename or change client', 'Save', cur.cid, cur.name); if (!d) return;
      var rec = await save(cur, { name: d.job, client_id: d.client_id });
      note = 'Saved.'; history.replaceState(null, '', '#project=' + rec.id); await O.reload();
    });
    if (a === 'remove') return run(async function () {
      if (!confirm('Remove the project "' + cur.name + '"?\n\nIts stage, address, dates and notes are deleted. Its ' + plural(cur.rows.length, 'save') + ' stay safe under ' + (cur.client || 'No client') + '.')) return;
      var back = clientHref({ cid: cur.cid, name: cur.client }), p = cur;
      if (!p.id) p = { id: (await save(p, { stage: 'enquiry' })).id };
      await C.api('/projects/' + p.id, { method: 'DELETE' });
      history.replaceState(null, '', back); note = 'Project removed.'; await O.reload();
    });
    if (a === 'invoiceQuote') {
      var items = sums(cur).used.map(function (r) { return { desc: r.q.item || cur.name, qty: 1, unit: Math.round(Q.calcQuote(r.q, O.state().config).quotedPrice) }; });
      try { localStorage.setItem('nwd-invoice-handoff', JSON.stringify({ client: cur.client, project: cur.name, items: items, ts: Date.now() })); } catch (x) {}
      start('invoice');
    }
  }
  var URL_OF = { room: '/concierge/measure.html', smart: '/smart-generator.html', cutsheet: '/cut-sheet.html', quote: '/carpenter-pricing.html', invoice: '/invoice-generator.html' };
  function start(tool) {
    if (!F.sendProject(tool, { client_id: cur.cid || null, client: cur.client, project: cur.name })) { alert('This browser is blocking storage, so the project could not be passed on.'); return; }
    location.href = URL_OF[tool];
  }
  function onSubmit(e) {
    var f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
    var v = function (id) { return document.getElementById(id).value; };
    run(async function () {
      if (f.dataset.form === 'project') {
        if (v('pjStart') && v('pjDue') && v('pjDue') < v('pjStart')) { alert('The promised date is before the start date.'); return; }
        await save(cur, { address: v('pjAddr'), start_date: v('pjStart'), due_date: v('pjDue'), notes: v('pjNotes') }); note = 'Details saved.';
      } else {
        var c = (await C.api('/clients/' + curClient.cid, { method: 'PUT', body: { name: curClient.rec.name, phone: v('pjPhone'), notes: v('pjCNote') } })).client;
        O.state().clients = O.state().clients.map(function (x) { return x.id === c.id ? c : x; }); note = 'Contact saved.';
      }
      render();
    });
  }

  window.Projects = {
    // o: {host, newBtn, state(), reload(), openHref(row), date(v), ms(v), tools}
    init: function (o) {
      O = o; host = o.host;
      host.addEventListener('click', onClick); host.addEventListener('submit', onSubmit);
      host.addEventListener('input', function (e) {
        if (e.target.id !== 'pjQ') return; view.q = e.target.value; var at = e.target.selectionStart; render();
        var i = document.getElementById('pjQ'); i.focus(); try { i.setSelectionRange(at, at); } catch (x) {}
      });
      host.addEventListener('change', function (e) { if (e.target.dataset.tick != null) return bar(); if (e.target.id === 'pjStage') { view.stage = e.target.value; render(); document.getElementById('pjStage').focus(); } });
      o.newBtn.addEventListener('click', function () { run(async function () { var p = await create(curClient); if (p) go('#project=' + p.id); }); });
    },
    render: render,
    owns: function (h) { return /^#(projects$|project=|client=)/.test(h); }
  };
})();
