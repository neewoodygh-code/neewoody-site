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
 * Organising (2026-12-28, owner: "I still dont see ability to organise under the projects tab"): the list itself is arranged
 * by stage, client, date or name; each project has its stage and a More menu there; tick several to set a stage, change
 * client or remove; saves not in a project are listed under it; clients can be added, renamed and removed when empty.
 * Closing a project and its profit: js/close-project.js.
 * Needs concierge.js, my-files.js, quote-calc.js, cut-count.js, materials.js and close-project.js. The page calls Projects.init(...) once and Projects.render() after a load. */
(function () {
  'use strict';
  var C = window.Concierge, F = window.MyFiles, Q = window.QuoteCalc, E = F.esc, O, host;
  var STAGES = F.STAGES;
  var LABEL = {}; STAGES.forEach(function (s) { LABEL[s[0]] = s[1]; });
  var DONE = { paid: 1, lost: 1 };
  var QSTAT = { draft: 'Draft', sent: 'Sent', accepted: 'Accepted', declined: 'Declined' };
  var BY = [['stage', 'Arrange by stage'], ['client', 'Arrange by client'], ['due', 'Promised date first'], ['new', 'Latest work first'], ['name', 'A to Z']];
  var view = { q: '', stage: 'open', by: 'stage', loose: false }, note = '', last = null;
  try { var by0 = localStorage.getItem('nwd-projects-by'); if (BY.some(function (b) { return b[0] === by0; })) view.by = by0; } catch (e) {}

  function low(s) { return String(s || '').trim().toLowerCase(); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function cedis(n) { return 'GH₵\u00a0' + Math.round(n).toLocaleString('en-US'); }
  function day(v) { return v ? new Date(v + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  function model() { return F.model(O.state()); }   // js/my-files.js: the Files panel in the tools shows the same projects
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
    s.bought = window.Materials ? Materials.paid(p) : 0; s.spent = s.bought; s.entered = { materials: s.bought };   // entered: what has been spent, by kind
    use.forEach(function (r) { var c = Q.calcQuote(r.q, cfg); s.quoted += c.quotedPrice; s.planned += c.rawCost; });
    qs.forEach(function (r) { var a = Q.calcActual(r.q.expenditure || []); Object.keys(a).forEach(function (k) { s.spent += a[k]; s.entered[k] = (s.entered[k] || 0) + a[k]; }); s.entries += (r.q.expenditure || []).length; });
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
  function projectRow(p, noClient) {
    var s = sums(p), bits = [], i = last.projects.indexOf(p), st = stageOf(p);
    var b = function (k, t, c) { return '<button type="button" data-pj="' + k + '" data-p="' + i + '"' + (c ? ' class="' + c + '"' : '') + '>' + t + '</button>'; };
    if (!noClient) bits.push(p.client || 'No client');
    if (s.quoted) bits.push((s.accepted ? 'Agreed ' : 'Quoted ') + cedis(s.quoted)); else if (s.invoiced) bits.push('Invoiced ' + cedis(s.invoiced));
    var res = CloseProject.result(p); if (res) bits.push('Closed, ' + made(res));
    if (s.owed) bits.push('Owed ' + cedis(s.owed));
    if (p.rec && p.rec.due_date) bits.push('Due ' + day(p.rec.due_date));
    bits.push(plural(p.rows.length, 'save'));
    return '<li class="pj-item"><input type="checkbox" data-pt="' + i + '" aria-label="Choose ' + E(p.name) + ', ' + E(p.client || 'no client') + '"><a class="pj-row" href="' + E(href(p)) + '"><span class="pj-n"><b>' + E(p.name) + '</b><small>' + E(bits.join(', ')) + '</small></span></a>' +
      '<span class="pj-tools">' + (late(p) ? '<span class="pj-late">Late</span>' : '') + '<select class="pj-st" data-ps="' + i + '" aria-label="Stage of ' + E(p.name) + '">' + stageOpts(st, st ? '' : 'No stage yet') + '</select>' +
      '<details class="fmore"><summary aria-label="More for ' + E(p.name) + '">More</summary><div>' + b('rename', 'Rename') + b('client', 'Change client') + b('merge', 'Join with another project') + b('copy', 'Copy this project') + b('remove', 'Remove', 'del') + '</div></details></span></li>';
  }
  function made(f) { var n = f.actual.profit; return (n < 0 ? 'loss ' : 'profit ') + cedis(Math.abs(n)); }
  function stageOpts(on, first) {
    return (first ? '<option value="">' + first + '</option>' : '') + STAGES.map(function (x) { return '<option value="' + x[0] + '"' + (on === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('');
  }
  // the project lists on the front page and on a client, with one bar for the ticked ones
  function projectBlock(groups, noClient) {
    return '<div class="pj-block">' + groups.map(function (g) { return (g[0] ? '<h2 class="pj-gh">' + E(g[0]) + ' <small>' + g[1].length + '</small></h2>' : '') + '<ul class="pj-list">' + g[1].map(function (p) { return projectRow(p, noClient || g[2]); }).join('') + '</ul>'; }).join('') +
      '<div class="pj-bar" role="group" aria-label="With the ticked projects" hidden><b></b><select data-bs aria-label="Set the stage of the ticked projects">' + stageOpts('', 'Set stage…') + '</select><button type="button" class="pbtn" data-pj="client">Change client</button><button type="button" class="pbtn del" data-pj="remove">Remove</button><button type="button" class="pbtn" data-do="none">Clear</button></div></div>';
  }
  // saves that are in no project, with the same menu and bar as inside one
  function looseBlock(rows, path) {
    var l = rows.slice().sort(function (a, b) { return b.t - a.t; }), n = view.loose ? l.length : 6;
    return '<div class="pj-block"><div class="flist">' + l.slice(0, n).map(function (r) { return itemRow(r, r.q ? '<span class="pj-amt">' + cedis(Q.calcQuote(r.q, O.state().config).quotedPrice) + '</span>' : '', path); }).join('') + '</div>' +
      (l.length > n ? '<p class="pj-act"><button type="button" class="pbtn" data-act="allLoose">Show all ' + l.length + '</button></p>' : '') + savesBar(false) + '</div>';
  }
  function savesBar(inside) {
    var b = function (k, t, c) { return '<button type="button" class="pbtn' + (c || '') + '" data-do="' + k + '">' + t + '</button>'; };
    return '<div class="pj-bar" role="group" aria-label="With the ticked saves" hidden><b></b>' + b('move', inside ? 'Move' : 'Put in a project') + (inside ? b('takeout', 'Take out') : '') + b('down', 'Download') + b('del', 'Delete', ' del') + b('none', 'Clear') + '</div>';
  }
  function itemRow(r, extra, path) {   // a save with its tick box and More menu
    var i = O.state().rows.indexOf(r); if (!r.file && !r.ref) return saveRow(r, extra, '', path);
    var b = function (k, t, c) { return '<button type="button" data-do="' + k + '" data-r="' + i + '"' + (c ? ' class="' + c + '"' : '') + '>' + t + '</button>'; };
    return saveRow(r, (extra || '') + '<details class="fmore"><summary aria-label="More for ' + E(r.name) + '">More</summary><div>' +
      (r.file ? b('rename', 'Rename') + b('copy', 'Duplicate') : '') + b('move', r.job ? 'Move to another project' : 'Put in a project') + (r.file ? b('down', 'Download') : '') +
      (r.job ? '<button type="button" data-out="' + i + '">Take out of this project</button>' : '') + (r.file ? b('del', 'Delete', 'del') : '') + '</div></details>',
      '<input type="checkbox" data-tick="' + i + '" aria-label="Choose ' + E(r.name) + '">', path);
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
  function saveRow(r, extra, left, path) {
    var link = O.openHref(r);
    return '<div class="frow">' + (left || '') + '<span class="ftool' + (r.file ? '' : ' old') + '">' + E(O.tools[r.tool] || r.tool) + '</span>' +
      '<span class="fmain"><a class="fname" href="' + E(link) + '">' + E(r.name) + '</a><span class="fpath">' + (path ? E(r.folder || 'No client') + ', saved ' : 'Saved ') + E(O.date(r.date)) + '</span></span>' + (extra || '') + '</div>';
  }

  // ---------- all projects ----------
  function drawList(m) {
    var n = { open: 0, all: m.projects.length };
    m.projects.forEach(function (p) { var s = stageOf(p); if (!DONE[s]) n.open++; if (s) n[s] = (n[s] || 0) + 1; });
    var q = low(view.q), hidden = 0, hit = C.findIn([[m.projects, function (p) { return F.projectHay(p, m); }], [O.state().rows.filter(function (r) { return !r.job; }), F.hay],
      [m.clients.filter(function (g) { return g.projects.length || g.loose.length || g.rec; }), F.clientHay]], view.q);
    var ps = hit.lists[0].filter(function (p) {
      var s = stageOf(p);
      if (view.stage === 'open' ? DONE[s] : view.stage !== 'all' && s !== view.stage) { hidden++; return false; }
      return true;
    }).sort(view.by === 'new' ? function (a, b) { return b.t - a.t; } : view.by === 'name' ? function (a, b) { return a.name.localeCompare(b.name); } : byDue);
    var groups = [['', ps]];
    if (view.by === 'stage') groups = STAGES.concat([['', 'No stage yet']]).map(function (x) { return [x[1], ps.filter(function (p) { return stageOf(p) === x[0]; })]; });
    if (view.by === 'client') groups = m.clients.slice().sort(function (a, b) { return (!a.name) - (!b.name) || a.name.localeCompare(b.name); }).map(function (g) { return [g.name || 'No client', ps.filter(function (p) { return p.cid === g.cid && p.client === g.name; }), true]; });
    groups = groups.filter(function (g) { return g[1].length; });
    var loose = hit.lists[1];
    var cs = hit.lists[2]
      .sort(function (a, b) { return (!a.name) - (!b.name) || b.t - a.t || a.name.localeCompare(b.name); });
    var h = '<div class="ftools"><input type="search" id="pjQ" placeholder="Search projects and clients" aria-label="Search projects and clients" value="' + E(view.q) + '">' +
      '<select id="pjStage" aria-label="Show projects at"><option value="open">Not finished (' + n.open + ')</option>' + STAGES.filter(function (s) { return n[s[0]]; }).map(function (s) {
        return '<option value="' + s[0] + '">' + s[1] + ' (' + n[s[0]] + ')</option>'; }).join('') + '<option value="all">All projects (' + n.all + ')</option></select>' +
      '<select id="pjBy" aria-label="Arrange projects">' + BY.map(function (b) { return '<option value="' + b[0] + '"' + (view.by === b[0] ? ' selected' : '') + '>' + b[1] + '</option>'; }).join('') + '</select></div>';
    if (hit.near) h += '<p class="fempty">Nothing is spelled exactly like that. These are the closest.</p>';
    if (!m.projects.length) h += '<p class="fempty">No projects yet. A project keeps one job together: its design, cut lists, price, invoices, dates and notes. Measure a room to start one on site, press New project, or tick what you have already saved below and put it in one.</p>';
    else if (!ps.length) h += '<p class="fempty">No projects match' + (q && hidden ? ' at this stage, but ' + hidden + (hidden === 1 ? ' other does' : ' others do') + '. Choose All projects to see ' + (hidden === 1 ? 'it' : 'them') : '') + '.</p>';
    else h += projectBlock(groups);
    if (loose.length) h += '<h2 class="fhead">Not in a project (' + loose.length + ')</h2>' + looseBlock(loose, true);
    h += '<h2 class="fhead">Clients</h2>' + (cs.length ? '' : '<p class="fempty">' + (q ? 'No clients match.' : 'No clients yet.') + '</p>') + '<div class="fgrid">' + cs.map(function (g) {
      return '<a class="ftile' + (g.name ? '' : ' none') + '" href="' + E(clientHref(g)) + '"><span class="ftn">' + E(g.name || 'No client') + '</span><small>' +
        (g.projects.length ? plural(g.projects.length, 'project') : 'No projects yet') + '</small>' + (g.loose.length ? '<small>' + plural(g.loose.length, 'save') + ' not in a project</small>' : '') + '</a>';
    }).join('') + '</div><p class="pj-act"><button type="button" class="pbtn" data-act="newClient">New client</button></p>';
    return h;
  }

  // ---------- one client ----------
  function drawClient(g) {
    var c = g.rec, h = crumbs([['All projects', '#projects'], [g.name || 'No client', '']]);
    h += '<div class="pj-head"><h2>' + E(g.name || 'No client') + '</h2>' + (c && c.phone ? '<span class="pj-links"><a href="' + E(wa(c.phone)) + '" target="_blank" rel="noopener">WhatsApp</a><a href="tel:' + E(c.phone.replace(/[^\d+]/g, '')) + '">Call</a></span>' : '') + '</div>';
    h += '<h3 class="fhead">Projects</h3>' + (g.projects.length ? projectBlock([['', g.projects.slice().sort(byDue)]], true) : '<p class="fempty">No projects yet.</p>') +
      '<p class="pj-act"><button type="button" class="pbtn" data-act="new">New project</button></p>';
    if (g.loose.length) h += '<h3 class="fhead">Saved, but not in a project</h3><p class="fnote">Tick what belongs together and press Put in a project. Nothing changes inside the tools.</p>' + looseBlock(g.loose);
    if (c) h += '<h3 class="fhead">Client details</h3><form class="pj-form" data-form="client"><div class="pj-two"><div><label for="pjCName">Name</label><input id="pjCName" maxlength="80" required value="' + E(c.name) + '"></div><div><label for="pjPhone">Phone or WhatsApp</label><input id="pjPhone" type="tel" maxlength="32" value="' + E(c.phone || '') + '"></div></div>' +
      '<label for="pjCNote">Notes about this client</label><textarea id="pjCNote" maxlength="500" rows="3">' + E(c.notes || '') + '</textarea><button type="submit" class="pbtn">Save client</button></form>' +
      (g.projects.length || g.loose.length ? '<p class="fnote">A client can be removed once it has no projects or saves.</p>' : '<p class="pj-act"><button type="button" class="pbtn del" data-act="delClient">Remove this client</button></p>');
    return h;
  }
  function wa(phone) {
    var d = String(phone).replace(/\D/g, '');
    return C.waLink(d.length === 10 && d.charAt(0) === '0' ? '233' + d.slice(1) : d);
  }

  // ---------- one project ----------
  // The stage the saved work has reached, when the project's own stage is behind it. Only ever suggested, never set by itself.
  function ahead(p, s) {
    var st = stageOf(p) || 'enquiry', at = STAGES.map(function (x) { return x[0]; }), to = null, why; if (DONE[st]) return null;
    if (st === 'installed') { if (s.invoiced && !s.owed && !s.other) { to = 'paid'; why = 'Every invoice here is paid in full.'; } }
    else if (s.invoices || s.other) { to = 'approved'; why = 'This job has an invoice.'; }
    else if (s.accepted) { to = 'approved'; why = 'The client accepted the quote.'; }
    else if (p.rows.some(function (r) { return r.q && r.q.status === 'sent'; })) { to = 'quoted'; why = 'A quote was sent.'; }
    return to && at.indexOf(to) > at.indexOf(st) && hintsOff()[hintKey(p)] !== to ? { to: to, why: why } : null;
  }
  function hintKey(p) { return String(p.id || 'c' + p.cid + '/' + low(p.name)); }
  function hintsOff() { try { return JSON.parse(localStorage.getItem('nwd-stage-hints')) || {}; } catch (e) { return {}; } }
  // the client's name as written on this project's invoices or quotes, for a project with no client yet
  function writtenClient(p) {
    var n = ''; p.rows.slice().sort(function (a, b) { return !!b.inv - !!a.inv || b.t - a.t; }).some(function (r) { return (n = String((r.inv || r.q || {}).client || '').trim().split(/\n/)[0].trim().slice(0, 80)); }); return n;
  }
  function cutRow(r) {   // a Cut Sheet save holds several cut lists: each opens by itself
    var l = ((r.group && r.group.lists) || []).slice().sort(function (a, b) { return (b.savedAt || 0) - (a.savedAt || 0); });
    return itemRow(r) + (l.length ? '<ul class="pj-cuts">' + l.map(function (x) {
      return '<li><a href="/cut-sheet.html#list=' + E(encodeURIComponent(r.ref + '|' + x.id)) + '">' + E(x.name || 'Cut list') + '</a>' + (x.savedAt ? '<small>Saved ' + E(O.date(x.savedAt)) + '</small>' : '') + '</li>'; }).join('') + '</ul>' : '');
  }
  var NEW = { room: 'Measure a room', smart: 'New design', cutsheet: 'New cut list', quote: 'New quote', invoice: 'New invoice' };
  function section(title, rows, btns, empty) {
    return '<section class="pj-sec"><div class="pj-sh"><h3>' + title + '</h3><span>' + btns + '</span></div>' + (rows ? '<div class="flist">' + rows + '</div>' : '<p class="fempty">' + empty + '</p>') + '</section>';
  }
  function drawProject(p) {
    var r0 = p.rec || {}, s = sums(p), g = { cid: p.cid, name: p.client }, c = O.state().clients.filter(function (x) { return x.id === p.cid; })[0], st = stageOf(p);
    var newB = function (t) { return '<button type="button" class="pbtn" data-start="' + t + '">' + NEW[t] + '</button>'; };
    var row = itemRow;
    var of = function (f) { return p.rows.filter(f).sort(function (a, b) { return b.t - a.t; }); };
    var h = crumbs([['All projects', '#projects'], [p.client || 'No client', clientHref(g)], [p.name, '']]);
    h += '<div class="pj-head"><h2>' + E(p.name) + '</h2><span class="pj-links">' + (late(p) ? '<span class="pj-late">Late</span>' : '') +
      (c && c.phone ? '<a href="' + E(wa(c.phone)) + '" target="_blank" rel="noopener">WhatsApp ' + E(p.client) + '</a>' : '') + (p.cid ? '' : '<button type="button" class="pbtn" data-act="addClient">Add a client</button>') + ' <button type="button" class="pbtn" data-act="upload">Upload files</button></span></div>';
    h += '<div class="pj-steps" role="group" aria-label="Stage">' + STAGES.map(function (x) {
      return '<button type="button" data-stage="' + x[0] + '" aria-pressed="' + (st === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
    var up = ahead(p, s);
    if (up) h += '<p class="pj-hint"><span>' + up.why + '</span><button type="button" class="pbtn" data-stage="' + up.to + '">Move it to ' + LABEL[up.to] + '</button><button type="button" class="pbtn" data-act="hintOff" data-to="' + up.to + '">Not now</button></p>';

    var tile = function (n, l, sub) { return '<div class="htile"><span class="n">' + n + '</span><span class="l">' + l + '</span><span class="m">' + sub + '</span></div>'; };
    var res = CloseProject.result(p), closed = !!res;
    if (s.quotes || s.invoices || s.bought || closed) h += '<div class="htiles pj-money" role="group" aria-label="Money">' +
      (!s.used.length && s.invoices ? tile(cedis(s.invoiced), 'Invoiced', plural(s.invoices, 'invoice') + ', no quote') :
      tile(cedis(s.quoted), s.accepted ? 'Agreed price' : 'Quoted', s.accepted ? plural(s.accepted, 'accepted quote') : s.used.length ? plural(s.used.length, 'quote') + ', none accepted yet' : 'No live quote')) +
      tile(cedis(s.paid), 'Paid', s.invoices ? 'Of ' + cedis(s.invoiced) + ' invoiced' : 'No invoice yet') +
      tile(cedis(s.owed), 'Still owed', 'On saved invoices') +
      (closed ? tile(cedis(Math.abs(res.actual.profit)), res.actual.profit < 0 ? 'Loss' : 'Profit', 'Price ' + cedis(res.actual.price) + ', costs ' + cedis(res.actual.cost)) :
      tile(cedis(s.spent), 'Spent so far', s.used.length ? 'Planned cost ' + cedis(s.planned) : 'No quote to compare with')) + '</div>';
    if (s.other) h += '<p class="fsum">' + plural(s.other, 'invoice') + ' in another currency not counted above.</p>';

    h += section('Measurements', of(function (r) { return r.tool === 'room'; }).map(function (r) { return row(r); }).join(''), newB('room'), 'No room measured yet. Press this on site and go round the room wall by wall.');
    h += '<div id="pjPhotos"></div>';
    h += section('Design', of(function (r) { return r.tool === 'smart' || r.tool === 'cutlist'; }).map(function (r) { return row(r); }).join(''), newB('smart'), 'No design yet.');
    h += section('Cut lists', of(function (r) { return r.tool === 'cutsheet'; }).map(cutRow).join(''), newB('cutsheet'), 'No cut list yet.');
    h += '<div id="pjMat">' + Materials.section(p) + '</div>';
    h += section('Price', of(function (r) { return r.q; }).map(function (r) {
      return row(r, '<span class="pj-amt">' + cedis(Q.calcQuote(r.q, O.state().config).quotedPrice) + '<small>' + E(QSTAT[r.q.status] || 'Draft') + '</small></span>');
    }).join(''), newB('quote'), 'No quote yet.');
    h += section('Invoices and payments', of(function (r) { return r.inv; }).map(function (r) {
      var v = invoice(r.inv), k = kind(r.inv);
      return row(r, '<span class="pj-amt">' + E(money(v, v.total)) + (k === 'invoice' ? '<small>' + (v.paid >= v.total && v.total ? 'Paid in full' : v.paid ? 'Paid ' + E(money(v, v.paid)) : 'Nothing paid yet') + '</small>' : '') + '</span>');
    }).join(''), (s.accepted ? '<button type="button" class="pbtn" data-act="invoiceQuote">Invoice the agreed price</button>' : '') + newB('invoice'), 'No invoice yet.');
    var qs = of(function (r) { return r.q; });
    h += '<section class="pj-sec" id="pjCosts"><div class="pj-sh"><h3>Costs and profit</h3><span>' + CloseProject.buttons(p) + '</span></div>' + CloseProject.section(p) + (qs.length || s.bought ? '<p class="fnote">' + (closed ? 'What was entered along the way:' : 'Materials you buy are entered under Materials above. Labour, transport and anything else go on the quote, under Actual Costs, or all at once when you close the project.') + '</p>' +
      (s.bought && qs.some(function (r) { return (r.q.expenditure || []).some(function (e) { return e.category === 'materials' && +e.amount; }); }) ? '<p class="fwarn">This project has materials entered here and also on a quote, under Actual Costs. Both are added up, so check that nothing is in twice.</p>' : '') +
      '<div class="flist">' + (s.bought ? '<div class="frow"><span class="fmain"><b class="fname">Materials bought</b><span class="fpath">From the materials list</span></span><span class="pj-amt">' + cedis(s.bought) + '</span></div>' : '') + qs.map(function (r) {
      var a = Q.calcActual(r.q.expenditure || []), t = Object.keys(a).reduce(function (x, k) { return x + a[k]; }, 0), k = (r.q.expenditure || []).length;
      return '<div class="frow"><span class="fmain"><a class="fname" href="' + E(O.openHref(r) + '&tab=costs') + '">' + E(r.name) + '</a><span class="fpath">' + (k ? plural(k, 'cost') + ' entered' : 'No costs entered yet') + '</span></span><span class="pj-amt">' + cedis(t) + '</span></div>';
    }).join('') + '</div>' : closed ? '' : '<p class="fempty">No costs entered yet.</p>') + '</section>';

    h += '<section class="pj-sec"><div class="pj-sh"><h3>Details and notes</h3></div><form class="pj-form" data-form="project">' +
      '<label for="pjAddr">Site address</label><input id="pjAddr" maxlength="200" value="' + E(r0.address || '') + '">' +
      '<div class="pj-two"><div><label for="pjStart">Start date</label><input id="pjStart" type="date" value="' + E(r0.start_date || '') + '"></div><div><label for="pjDue">Promised date</label><input id="pjDue" type="date" value="' + E(r0.due_date || '') + '"></div></div>' +
      '<label for="pjNotes">Notes</label><textarea id="pjNotes" maxlength="4000" rows="5">' + E(r0.notes || '') + '</textarea><button type="submit" class="pbtn">Save details</button></form></section>';
    h += '<p class="pj-act"><button type="button" class="pbtn" data-act="rename">Rename or change client</button> <button type="button" class="pbtn" data-act="copyAll">Copy this project</button> <button type="button" class="pbtn del" data-act="remove">Remove this project</button></p>';
    h += savesBar(true);
    return h;
  }

  // ---------- photos taken in Measure a room, loaded after the page is up ----------
  var roomData = {};   // file id + when it was saved > its walls, so the page can be drawn again without asking again
  async function photos(p) {
    var box = document.getElementById('pjPhotos'), rooms = p.rows.filter(function (r) { return r.tool === 'room'; }).sort(function (a, b) { return a.name.localeCompare(b.name); }); if (!box || !rooms.length || !window.RoomPhotos) return;
    var l = [], bad = await each(rooms, async function (r) { var k = r.file.id + ' ' + r.file.updated_at; if (!roomData[k]) roomData[k] = ((await F.get(r.file.id)).data || {}).walls || []; });
    if (!box.isConnected) return;
    rooms.forEach(function (r) { (roomData[r.file.id + ' ' + r.file.updated_at] || []).forEach(function (w, i) { (w.ph || []).forEach(function (x) { l.push({ k: x.k, c: x.c, label: r.name + ', wall ' + (i + 1) }); }); }); });
    box.innerHTML = '<section class="pj-sec"><div class="pj-sh"><h3>Photos</h3></div>' + (l.length ? '<ul class="phs">' + l.map(function (x, i) { return RoomPhotos.thumb({ k: x.k, c: x.label + (x.c ? ': ' + x.c : '') }, i, 'photo ' + (i + 1)); }).join('') + '</ul>' : bad ? '' : '<p class="fempty">No photos yet. Open a room above and take them wall by wall.</p>') + (bad ? '<p class="fempty">Some photos could not be loaded. Check your connection.</p>' : '') + '</section>';
    RoomPhotos.css(); RoomPhotos.thumbs(box);
    box.onclick = function (e) { var b = e.target.closest('[data-ph]'); if (b) RoomPhotos.view(l, +b.dataset.ph); };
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
    var m = last = model(); route(m);
    if (O.measure) O.measure.href = '/concierge/measure.html#new' + (curClient && curClient.cid ? '=c' + curClient.cid : '');
    var missing = !cur && !curClient && /^#(project|client)=/.test(location.hash);
    host.innerHTML = (O.state().warn || []).map(function (w) { return '<p class="fwarn">' + E(w) + '</p>'; }).join('') +
      (missing ? '<p class="fwarn">That project or client is not in your account any more.</p>' : '') +
      (cur ? drawProject(cur) : curClient ? drawClient(curClient) : drawList(m)) + '<p class="pj-msg" role="status">' + E(note) + '</p>';
    if (cur) { photos(cur); Materials.load(cur); }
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
  function find(cid, name, not) { return last.projects.filter(function (p) { return p !== not && p.cid === (cid || 0) && low(p.name) === low(name); })[0]; }
  function put(rec) { var l = O.state().projects, i = l.map(function (x) { return x.id; }).indexOf(rec.id); if (i < 0) l.unshift(rec); else l[i] = rec; }
  // the project's record, made the first time something is changed on a folder that had none
  async function save(p, body) {
    if (!p.id) {
      // a new name or client goes in as a change after the record exists: that is what takes the saves along
      var moves = 'name' in body || 'client_id' in body, r = await C.api('/projects', { method: 'POST', body: Object.assign({}, moves ? {} : body, { client_id: p.cid || null, name: p.name }) });
      if (r.existed || moves) r = await C.api('/projects/' + r.project.id, { method: 'PUT', body: body });
      put(r.project); if (p === cur) history.replaceState(null, '', '#project=' + r.project.id); return r.project;
    }
    var u = await C.api('/projects/' + p.id, { method: 'PUT', body: body }); put(u.project); return u.project;
  }
  function file(r, cid, job) { return F.putIn(r, cid, job); }
  // put saves back where they were: a file in its old folder, an older tool's save in its old place or its tool's own client
  function where(list) {
    var was = list.map(function (r) { return { r: r, f: r.file ? { client_id: r.file.client_id || null, job: r.file.job || '' } : null, p: r.place || null }; });
    return function () { return each(was, function (w) {
      if (w.f) return F.update(w.r.file.id, w.f);
      return C.api('/places', { method: 'PUT', body: { tool: w.r.tool, ref: w.r.ref, client_id: w.p ? w.p.client_id || null : null, job: w.p ? w.p.job || '' : '', reset: !w.p } });
    }); };
  }
  function undo(fn) {   // one Undo for everything: run it, load again, say so (and say how many would not go back)
    return function () { return run(async function () { var bad = await fn(); note = 'Put back.' + (bad ? short(bad) : ''); await O.reload(); F.toast(note); }); };
  }
  function back(list) { return undo(where(list)); }

  // ---------- whole projects: stage, client, join, remove ----------
  function named(ps) { return ps.length === 1 ? '"' + ps[0].name + '"' : plural(ps.length, 'project'); }
  async function setStage(ps, s) {
    var was = ps.map(function (p) { return { id: 0, p: p, s: stageOf(p) || 'enquiry' }; });
    var bad = await each(was, async function (w) { w.id = (await save(w.p, { stage: s })).id; }), did = was.filter(function (w) { return w.id; });
    await O.reload(); var on = ps.length === 1 && last.projects.indexOf(find(ps[0].cid, ps[0].name)), el = on !== false && host.querySelector('[data-ps="' + on + '"]'); if (el) el.focus({ preventScroll: true });
    F.toast((did.length === 1 ? '"' + did[0].p.name + '"' : plural(did.length, 'project')) + ': ' + LABEL[s] + '.' + short(bad), undo(function () { return each(did, function (w) { return C.api('/projects/' + w.id, { method: 'PUT', body: { stage: w.s } }); }); }));
  }
  async function rename(p, cid, name) {   // true when done
    if (name === p.name && cid === p.cid) return false;
    var same = find(cid, name, p); if (same) { if (!confirm('That client already has a project called "' + same.name + '". Join the two together?')) return false; return merge(p, same); }
    var was = { name: p.name, client_id: p.cid || null }, rec = await save(p, { name: name, client_id: cid || null });
    await O.reload(); F.toast('Saved.', undo(function () { return each([was], function (w) { return C.api('/projects/' + rec.id, { method: 'PUT', body: w }); }); })); return true;
  }
  async function toClient(ps) {
    var nm = !ps[0].cid && ps.length === 1 ? writtenClient(ps[0]) : '', has = O.state().clients.filter(function (c) { return low(c.name) === low(nm); })[0];
    var d = await F.projectDialog({ title: 'Which client is ' + named(ps) + ' for?', askJob: false, clientId: ps[0].cid || (has && has.id) || null,
      ready: function (x) { if (!nm || has) return; x.querySelector('#mf-client').value = 'new'; x.querySelector('#mf-newwrap').hidden = false; x.querySelector('#mf-new').value = nm; }, clients: O.state().clients, primary: 'Save' }); if (!d) return;
    if (d.newClient) O.state().clients.push(d.newClient);
    var cid = d.client_id || 0, taken = {}, clash = 0;
    var go = ps.filter(function (p) { if (p.cid === cid) return false; var k = low(p.name); if (find(cid, p.name, p) || taken[k]) { clash++; return false; } return (taken[k] = true); });
    var was = go.map(function (p) { return { id: 0, p: p, c: p.cid || null }; });
    var bad = await each(was, async function (w) { w.id = (await save(w.p, { client_id: cid || null })).id; }), did = was.filter(function (w) { return w.id; });
    await O.reload(); if (did.length) F.toast(named(did.map(function (w) { return w.p; })) + ' moved.' + short(bad), undo(function () { return each(did, function (w) { return C.api('/projects/' + w.id, { method: 'PUT', body: { client_id: w.c } }); }); })); else if (bad) alert(short(bad).trim());
    if (clash) alert(plural(clash, 'project') + ' not moved: that client already has a project with the same name. Rename it first, or join the two.');
  }
  // what it takes to bring a removed project back: its record, then its saves in it
  function restore(p) {
    var r = p.rec, rows = where(p.rows), mats = Materials.ids(p);
    return async function () {
      if (r) await C.api('/projects', { method: 'POST', body: { client_id: p.cid || null, name: r.name, stage: r.stage, address: r.address, start_date: r.start_date, due_date: r.due_date, notes: r.notes, closed_on: r.closed_on || '', close: CloseProject.data(p) } });
      if (await rows()) throw new Error('some saves');
      await Materials.move(mats, p.cid, p.name);
    };
  }
  async function gone(p, cid, job) {   // its saves go to cid/job first; the record is only deleted when every one of them arrived
    if (await each(p.rows, function (r) { return file(r, cid, job); })) throw new Error('some saves');
    if (job) await Materials.move(Materials.ids(p), cid, job);
    if (p.id) await C.api('/projects/' + p.id, { method: 'DELETE' });
  }
  async function merge(p, into) {
    var shut = [p, into].filter(function (x) { return x.rec && x.rec.closed_on; })[0];
    if (shut) { alert('"' + shut.name + '" is closed, and its profit would be wrong after joining. Reopen it first.'); return false; }
    var r = p.rec || {}, had = into.rec && { address: into.rec.address, notes: into.rec.notes }, bring = restore(p), add = {}, t = into.rec || {};
    if (r.address && !t.address) add.address = r.address;
    if (r.notes && String(t.notes || '').indexOf(r.notes) < 0) add.notes = (t.notes ? t.notes + '\n' : '') + r.notes;
    if (r.start_date && !t.start_date) add.start_date = r.start_date; if (r.due_date && !t.due_date) add.due_date = r.due_date;
    if (had) { had.start_date = t.start_date; had.due_date = t.due_date; }
    var rec = Object.keys(add).length ? await save(into, add) : into.rec;
    if (await each([p], function (x) { return gone(x, into.cid, into.name); })) { await O.reload(); alert('Not everything could be moved, so "' + p.name + '" is still there. Check your connection and try again.'); return false; }
    if (p === cur) history.replaceState(null, '', href(rec ? { id: rec.id } : into));
    await O.reload(); F.toast('"' + p.name + '" joined with "' + into.name + '".', undo(function () { return each([1], async function () { await bring(); if (had && rec) await C.api('/projects/' + rec.id, { method: 'PUT', body: had }); }); })); return true;
  }
  async function removeProjects(ps) {
    var n = ps.reduce(function (t, p) { return t + p.rows.length; }, 0);
    var paid = ps.reduce(function (t, p) { return t + Materials.paid(p); }, 0);
    if (!confirm('Remove ' + (ps.length === 1 ? 'the project "' + ps[0].name + '"' : plural(ps.length, 'project')) + '?\n\nThe stage, address, dates' + (ps.some(function (p) { return CloseProject.data(p); }) ? ', notes and closing figures' : ' and notes') + ' are deleted. ' + (paid ? 'The materials you ticked off as bought (' + cedis(paid) + ') go with ' + (ps.length === 1 ? 'it' : 'them') + '. ' : '') + (n ? plural(n, 'save') + (n === 1 ? ' stays' : ' stay') + ' safe under the client, not in a project.' : 'Nothing is saved in ' + (ps.length === 1 ? 'it.' : 'them.')))) return;
    var home = cur && clientHref({ cid: cur.cid, name: cur.client }), did = [];
    var bad = await each(ps, async function (p) { var r = restore(p); await gone(p, p.cid, ''); did.push(r); });
    if (home && did.length) history.replaceState(null, '', home);
    await O.reload(); if (did.length) F.toast(plural(did.length, 'project') + ' removed.' + short(bad), undo(function () { return each(did, function (f) { return f(); }); })); else alert(short(bad).trim());
  }
  // choose a project from a list, or make a new one: { cid, name } or null
  function pick(title, primary, not, cid, noNew) {
    F.css(); return new Promise(function (done) {
      var d = document.createElement('dialog'), l = last.projects.filter(function (p) { return p !== not; }), g = {}; d.className = 'mf-dlg';
      l.forEach(function (p) { var k = p.client || 'No client'; (g[k] = g[k] || []).push(p); });
      var first = l.filter(function (p) { return p.cid === cid; })[0], names = Object.keys(g).sort(function (a, b) { return a.localeCompare(b); });
      d.innerHTML = '<form method="dialog"><h2>' + E(title) + '</h2><label for="pjPick">Project</label><select id="pjPick">' + (noNew ? '' : '<option value="new">A new project…</option>') + names.map(function (k) {
        return '<optgroup label="' + E(k) + '">' + g[k].map(function (p) { return '<option value="' + last.projects.indexOf(p) + '"' + (p === first ? ' selected' : '') + '>' + E(p.name) + '</option>'; }).join('') + '</optgroup>'; }).join('') +
        '</select><div class="mf-acts"><button type="submit" class="mf-go">' + primary + '</button><button type="button">Cancel</button></div></form>';
      document.body.appendChild(d); var end = function (v) { d.close(); d.remove(); done(v); };
      d.addEventListener('cancel', function (e) { e.preventDefault(); end(null); }); d.querySelector('button[type=button]').onclick = function () { end(null); };
      d.querySelector('form').onsubmit = function (e) { e.preventDefault(); var v = d.querySelector('select').value; end(v === 'new' ? 'new' : last.projects[+v]); };
      d.showModal(); d.querySelector('select').focus();
    }).then(async function (v) {
      if (v !== 'new') return v; var g = last.clients.filter(function (x) { return x.cid === cid; })[0], r = await create(curClient || (cid ? g : null)); return r && { cid: r.client_id || 0, name: r.name, id: r.id };
    });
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
      var to = await pick((cur ? 'Move ' : 'Put ') + what(rows) + (cur ? ' to' : ' in'), cur ? 'Move' : 'Put in project', cur, cur ? cur.cid : curClient ? curClient.cid : low(rows[0].folder) ? (O.state().clients.filter(function (c) { return low(c.name) === low(rows[0].folder); })[0] || { id: 0 }).id : 0); if (!to) return;
      if (cur) await keepRec(); var un0 = back(rows); bad = await each(rows, function (r) { return file(r, to.cid, to.name); });
      await O.reload(); F.toast(what(rows) + (cur ? ' moved to ' : ' put in ') + to.name + '.' + short(bad), un0); return;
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
      if (cur) await keepRec(); var g = await F.removeUndo(files.map(function (r) { return r.file; }));
      await O.reload(); F.toast(plural(g.done, 'file') + ' deleted.' + short(g.failed) + skipped, g.done ? function () { run(async function () { await g.undo(); await O.reload(); }); } : null);
    }
  }
  function ticked() { return [].slice.call(host.querySelectorAll('[data-tick]:checked')).map(function (x) { return O.state().rows[+x.dataset.tick]; }); }
  function chosen() { return [].slice.call(host.querySelectorAll('[data-pt]:checked')).map(function (x) { return last.projects[+x.dataset.pt]; }); }
  function bar() { host.querySelectorAll('.pj-bar').forEach(function (b) { var n = b.parentNode.querySelectorAll('[data-tick]:checked, [data-pt]:checked').length; b.hidden = !n; b.querySelector('b').textContent = n + ' ticked'; }); }
  function upload() {   // every tool's downloaded file: js/my-files.js puts each in its own tool and in this project
    var to = F.asProject(cur);
    F.pickUploads(function (l) { run(async function () {
      var r = await F.addUploads(l, to); await O.reload();
      if (r.done.length) F.toast((r.done.length === 1 ? '"' + r.done[0].name + '"' : plural(r.done.length, 'file')) + ' added to ' + to.project + '.', function () { run(async function () { await r.undo(); await O.reload(); }); });
      if (r.bad.length) alert('Not added:\n\n' + r.bad.join('\n'));
    }); });
  }
  // the same job again (a second apartment, another block): its designs and measured rooms copied into a new project
  async function copyAll(p) {
    var rows = p.rows.filter(function (r) { return r.file; }), left = p.rows.length - rows.length, notes = p.rec && p.rec.notes;
    var d = await dialog('Copy "' + p.name + '"', 'Make the copy', p.cid, (p.name.slice(0, 75) + ' copy')); if (!d) return;
    if (d.newClient) O.state().clients.push(d.newClient);
    var r = await C.api('/projects', { method: 'POST', body: { client_id: d.client_id, name: d.job, notes: notes || '' } });
    if (r.existed) { alert('That client already has a project called "' + d.job + '". Choose another name.'); return; }
    put(r.project); var bad = await each(rows, function (x) { return F.copy(x.file, { name: x.name, client_id: d.client_id || null, job: d.job }); });
    await O.reload(); go('#project=' + r.project.id);
    F.toast(plural(rows.length - bad, 'file') + ' copied.' + short(bad) + (left ? ' Cut lists, quotes and invoices stay with the first project.' : ''));
  }
  async function clientId(g) { return g.cid || (g.name ? (await F.ensureClient(g.name)).id : 0); }
  function dialog(title, primary, cid, name) {
    return F.projectDialog({ title: title, clientId: cid, job: name || '', clients: O.state().clients, primary: primary });
  }
  async function create(g) {
    var cid = g ? await clientId(g) : null;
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
      var s = b.dataset.stage; await save(cur, { stage: s }); note = 'Stage saved: ' + LABEL[s] + '.' + (s === 'approved' && Materials.any(cur) ? ' The materials list is ready to buy from.' : ''); render(); if (s === 'approved' && Materials.any(cur)) F.toast(note);
      var on = host.querySelector('[data-stage="' + s + '"]'); if (on) on.focus({ preventScroll: true });
    });
    if (b.dataset.start) return start(b.dataset.start);
    if (b.dataset.mt) return Materials.click(b, cur);
    if (b.dataset.cl) return CloseProject.click(b.dataset.cl, cur);
    if (b.dataset.out) return run(function () { return act('takeout', [O.state().rows[+b.dataset.out]]); });
    if (b.dataset.do === 'none') { b.closest('.pj-bar').parentNode.querySelectorAll('[data-tick]:checked, [data-pt]:checked').forEach(function (x) { x.checked = false; }); bar(); return; }
    if (b.dataset.pj) return run(async function () {
      var k = b.dataset.pj, ps = b.dataset.p ? [last.projects[+b.dataset.p]] : chosen(), p = ps[0];
      if (k === 'client') return toClient(ps); if (k === 'remove') return removeProjects(ps); if (k === 'copy') return copyAll(p);
      if (k === 'rename') { var n = prompt('Project name', p.name); if (n != null && (n = n.trim().slice(0, 80))) await rename(p, p.cid, n); return; }
      if (last.projects.length < 2) { alert('There is no other project to join it with.'); return; }
      var to = await pick('Join "' + p.name + '" with', 'Join', p, p.cid, true); if (to && confirm('Everything in "' + p.name + '" goes into "' + to.name + '", its notes too, and "' + p.name + '" is removed.')) await merge(p, to);
    });
    if (b.dataset.do) return run(function () { return act(b.dataset.do, b.dataset.r ? [O.state().rows[+b.dataset.r]] : ticked()); });
    if (b.dataset.act === 'addClient') return run(function () { return toClient([cur]); });
    if (b.dataset.act === 'hintOff') { var off = hintsOff(); off[hintKey(cur)] = b.dataset.to; try { localStorage.setItem('nwd-stage-hints', JSON.stringify(off)); } catch (x) {} render(); var at = host.querySelector('[data-stage]'); if (at) at.focus({ preventScroll: true }); return; }
    if (b.dataset.act === 'upload') return upload();
    if (b.dataset.act === 'copyAll') return run(function () { return copyAll(cur); });
    var a = b.dataset.act;
    if (a === 'new') return run(async function () { var p = await create(curClient); if (p) go('#project=' + p.id); });
    if (a === 'allLoose') { view.loose = true; return render(); }
    if (a === 'newClient') return run(async function () {
      var n = prompt('Name of the new client'); if (n == null || !(n = n.trim())) return;
      var c = await F.ensureClient(n.slice(0, 80)); if (!O.state().clients.some(function (x) { return x.id === c.id; })) O.state().clients.push(c); go('#client=' + c.id);
    });
    if (a === 'delClient') return run(async function () {
      if (!confirm('Remove "' + curClient.name + '"? The phone number and notes go with it.')) return;
      await C.api('/clients/' + curClient.cid, { method: 'DELETE' }); history.replaceState(null, '', '#projects'); await O.reload(); F.toast('Client removed.');
    });
    if (a === 'rename') return run(async function () {
      var d = await dialog('Rename or change client', 'Save', cur.cid, cur.name); if (!d) return;
      if (d.newClient) O.state().clients.push(d.newClient); await rename(cur, d.client_id || 0, d.job);
    });
    if (a === 'remove') return run(function () { return removeProjects([cur]); });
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
        var g = curClient, name = v('pjCName').trim(); if (!name) { alert('Give the client a name.'); return; }
        if (O.state().clients.some(function (x) { return x.id !== g.cid && low(x.name) === low(name); })) { alert('You already have a client called "' + name + '". Tick this client\'s projects and saves and move them there instead.'); return; }
        // invoices and older saves find their client by its name: pin them to this client before the name changes
        if (low(name) !== low(g.name) && await each(g.loose.filter(function (r) { return !r.file && r.ref && !r.place; }), function (r) { return file(r, g.cid, ''); })) { alert('The name was not changed: check your connection and try again.'); return; }
        await C.api('/clients/' + g.cid, { method: 'PUT', body: { name: name, phone: v('pjPhone'), notes: v('pjCNote') } }); note = 'Client saved.'; return O.reload();
      }
      render();
    });
  }

  Materials.init({
    state: function () { return O.state(); }, stage: stageOf, admin: function () { return O.admin && O.admin(); }, cedis: cedis, day: day, today: today, run: run,
    keep: async function (p) { if (!p.id) await save(p, { stage: 'enquiry' }); }, redraw: function () { render(); }, toast: function (t, un) { F.toast(t, un); },
    current: function () { return cur; }
  });
  CloseProject.init({
    state: function () { return O.state(); }, stage: stageOf, sums: sums, materials: function (p) { return Materials.todo(p); }, cedis: cedis, day: day, today: today, run: run, save: save,
    saveId: async function (p, body) { var r = await C.api('/projects/' + (find(p.cid, p.name) || p).id, { method: 'PUT', body: body }); put(r.project); },
    redraw: function () { render(); }, toast: function (t, un) { F.toast(t, un); }
  });

  window.Projects = {
    // o: {host, newBtn, measure: the link that starts a project by measuring, state(), reload(), openHref(row), date(v), ms(v), tools}
    init: function (o) {
      O = o; host = o.host;
      host.addEventListener('click', onClick); host.addEventListener('submit', onSubmit);
      host.addEventListener('input', function (e) {
        if (e.target.id !== 'pjQ') return; view.q = e.target.value; var at = e.target.selectionStart; render();
        var i = document.getElementById('pjQ'); i.focus(); try { i.setSelectionRange(at, at); } catch (x) {}
      });
      host.addEventListener('change', function (e) { if (e.target.dataset.ms) return Materials.choose(e.target, cur); if (e.target.dataset.tick != null || e.target.dataset.pt != null) return bar(); var s = e.target.value, ps = e.target.dataset.ps != null ? [last.projects[+e.target.dataset.ps]] : e.target.dataset.bs != null ? chosen() : null; if (ps) return s ? run(function () { return setStage(ps, s); }) : null; if (e.target.id === 'pjBy') { view.by = s; try { localStorage.setItem('nwd-projects-by', s); } catch (x) {} render(); document.getElementById('pjBy').focus(); return; } if (e.target.id === 'pjStage') { view.stage = e.target.value; render(); document.getElementById('pjStage').focus(); } });
      o.newBtn.addEventListener('click', function () { run(async function () { var p = await create(curClient); if (p) go('#project=' + p.id); }); });
    },
    render: render,
    owns: function (h) { return /^#(projects$|project=|client=)/.test(h); }
  };
})();
