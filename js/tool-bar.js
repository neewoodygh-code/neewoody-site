/* © 2015–2026 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see https://neewoodygh.com/terms */
/* The tool bar (2026-11-24, owner: "tool traversal and file management need work… access should be quick and seamless.
 * Every tool should have user friendly file management").
 * One slim bar under the header of every tool: Home · Tools ▾ (jump straight to any other tool) · Files.
 * Files opens one side panel, the same in every tool, over the work: Save, search, newest first or A to Z, and per item
 * Open, Rename, Duplicate, Move to a folder, Download, Delete (with Undo). Each tool keeps its own storage and
 * registers an adapter:
 *   ToolBar.files({ title, noun, member: true, list(), open(item), save(), upload(), rename(item, name),
 *                   duplicate(item), move(item), download(item), remove(item) -> Promise<undo fn | null>, current() })
 * list() resolves [{ id, name, where, updated }]. Leave out what a tool can't do; the menu only shows what it can.
 * Projects tab (2026-12-30, owner: "clicking my projects should give a list of actual projects, not just cut sheets"): members
 * get a second tab with the real projects from Home (js/my-files.js groups them), each opening to everything saved in it. What
 * belongs to this tool opens here, the rest in its own tool. Adapter: kind (its name in MyFiles.TOOL), tab (label of its own
 * tab), one ('cut list', for "New cut list here"), saves() (its own newest list, see MyFiles.saves), openRow(row, sub).
 * Clients tab and one search (2027-01-02, owner: "clients would actually come before projects" and "typing a client's name doesn't bring up
 * anything associated with them"): a client opens to its projects, then what is saved for it in no project. Typing in Search looks
 * through clients, projects and every tool's saves whichever tab is open. Adapter: sort:'client' starts its own tab grouped by
 * client; list() items may carry client, short (the name under its client), detail (the small line) and amount.
 * ToolBar.openFiles('projects' or 'clients') opens that tab, ToolBar.openFiles({client_id, client, project}) one project.
 * What belongs to this tool has the same ⋯ menu there as in its own tab (Rename, Move, Delete...), matched to list() by id: itemId.
 * ToolBar.remove(item) deletes one, with Undo, from a button of the tool's own.
 * Upload files (2026-12-31) in an open project takes every tool's downloaded file, see MyFiles.addUploads; the three tools that
 * keep one whole list also give setSaves(list), used to add to the list on screen.
 * A tool that keeps its own file screen for now registers { screen: fn } and Files opens that.
 * Page: <body data-tool="measure|cutsheet|smart|pricing|invoices">. Needs nothing else (works before concierge.js). */
(function () {
  'use strict';
  var TOOLS = [
    ['measure', 'Measure a room', '/concierge/measure.html', 'Walls, windows and pipes on site (members)'],
    ['smart', 'Smart Generator', '/smart-generator.html', 'Wardrobes, walk-ins, kitchens, furniture'],
    ['cutsheet', 'Cut Sheet', '/cut-sheet.html', 'Any parts to a machine-shop sheet'],
    ['pricing', 'Job Pricing', '/carpenter-pricing.html', 'Price a job (members)'],
    ['invoices', 'Invoices', '/invoice-generator.html', 'Invoices, quotes, receipts (members)']
  ];
  function token() { try { return localStorage.getItem('nwd-concierge-token') || ''; } catch (e) { return ''; } }
  function member() {
    var t = token(); if (!t) return false;
    try { var exp = Number(atob(t.split('.')[0]).split('.')[1]); return isFinite(exp) && exp > Date.now(); } catch (e) { return false; }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function h(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs || {}) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }

  var css =
    '.tb{display:flex;align-items:center;gap:.25rem;padding:.35rem clamp(.6rem,4vw,2.5rem);background:#f7f3ec;border-bottom:1px solid #ddd3c4;font:500 .9rem/1.3 Manrope,system-ui,sans-serif;color:#17130f;position:relative;z-index:30}' +
    '.tb a,.tb button{font:inherit;color:inherit;background:none;border:0;border-radius:5px;padding:.5rem .7rem;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:.4rem;min-height:40px}' +
    '.tb a:hover,.tb button:hover,.tb [aria-expanded=true]{background:#e9e1d4}.tb a:focus-visible,.tb button:focus-visible{outline:2px solid #1f2f58;outline-offset:1px}' +
    '.tb svg{width:18px;height:18px;flex:none}.tb .tb-files{margin-left:auto;background:#1f2f58;color:#fff;font-weight:600}.tb .tb-files:hover{background:#2c3f70}' +
    '.tb-menu{position:absolute;top:calc(100% + 4px);left:clamp(.6rem,4vw,2.5rem);background:#fff;border:1px solid #ddd3c4;border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.18);padding:.35rem;min-width:270px;z-index:40}' +
    '.tb-menu a{display:flex;flex-direction:column;align-items:flex-start;gap:0;padding:.55rem .7rem;width:100%;box-sizing:border-box}.tb-menu a small{color:#554d43;font-weight:400;font-size:.78rem}' +
    '.tb-menu a[aria-current]{background:#efe9df}.tb-menu hr{border:0;border-top:1px solid #e6ddd0;margin:.3rem 0}' +
    // the Files panel
    '.fp{position:fixed;inset:0 0 0 auto;width:min(440px,100%);max-width:100%;height:100%;max-height:100%;margin:0;border:0;padding:0;background:#f7f3ec;color:#17130f;box-shadow:-10px 0 40px rgba(0,0,0,.25);font:400 .95rem/1.45 Manrope,system-ui,sans-serif}' +
    '.fp::backdrop{background:rgba(23,19,15,.35)}.fp-in{display:flex;flex-direction:column;height:100%}' +
    '.fp-head{display:flex;align-items:center;gap:.5rem;padding:.9rem 1rem .6rem;border-bottom:1px solid #e1d9cc}.fp-head h2{font-size:1.05rem;font-weight:700;margin:0;flex:1}' +
    '.fp button{font:inherit;cursor:pointer}.fp-x{background:none;border:0;font-size:1.6rem;line-height:1;padding:.2rem .5rem;border-radius:5px}.fp-x:hover{background:#e9e1d4}' +
    '.fp-acts{display:flex;flex-wrap:wrap;gap:.45rem;padding:.7rem 1rem 0}.fp-acts button{border:1.5px solid #1f2f58;background:transparent;color:#1f2f58;border-radius:5px;padding:.5rem .85rem;font-weight:600;font-size:.88rem}' +
    '.fp-acts button.go{background:#1f2f58;color:#fff}.fp-cur{padding:.45rem 1rem 0;font-size:.82rem;color:#554d43;min-height:1.2em}' +
    '.fp-tools{display:flex;gap:.45rem;padding:.6rem 1rem;border-bottom:1px solid #e1d9cc}.fp-tools input,.fp-tools select{font:inherit;font-size:.92rem;padding:.5rem .6rem;border:1px solid #c9c0b3;border-radius:5px;background:#fff;min-width:0}.fp-tools input{flex:1}' +
    '.fp-list{flex:1;overflow:auto;padding:.2rem 0 1rem;margin:0;list-style:none}.fp-grp{font-size:.75rem;font-weight:700;letter-spacing:.02em;color:#554d43;padding:.8rem 1rem .25rem}' +
    '.fp-row{display:flex;align-items:center;border-bottom:1px solid #e6ddd0}.fp-open{flex:1;min-width:0;text-align:left;background:none;border:0;padding:.65rem .5rem .65rem 1rem;color:inherit}' +
    '.fp-open:hover,.fp-open:focus-visible{background:#efe9df}.fp-open b{display:block;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fp-open small{display:block;color:#554d43;font-size:.78rem}' +
    '.fp-more{background:none;border:0;padding:.55rem .8rem;margin-right:.4rem;border-radius:5px;font-size:1.2rem;line-height:1;color:#554d43}.fp-more:hover,.fp-more[aria-expanded=true]{background:#e9e1d4}' +
    '.fp-pop{position:fixed;background:#fff;border:1px solid #ddd3c4;border-radius:8px;box-shadow:0 10px 30px rgba(0,0,0,.2);padding:.3rem;z-index:5;min-width:190px}.fp-pop button{display:block;width:100%;text-align:left;background:none;border:0;padding:.55rem .75rem;border-radius:5px}' +
    '.fp-pop button:hover,.fp-pop button:focus-visible{background:#efe9df}.fp-pop .del{color:#8a2a1a}' +
    '.fp-tabs{display:flex;gap:.3rem;padding:.6rem 1rem 0}.fp-tabs[hidden]{display:none}.fp-tabs button{flex:1;border:0;border-bottom:3px solid transparent;background:none;padding:.5rem .4rem;font-weight:600;color:#554d43}.fp-tabs button:hover{background:#efe9df}.fp-tabs button[aria-pressed=true]{color:#1f2f58;border-color:#1f2f58}' +
    '.fp-list a.fp-open{text-decoration:none;box-sizing:border-box}.fp-in button.fp-put{border:1px solid #1f2f58;background:none;color:#1f2f58;border-radius:5px;padding:.4rem .6rem;margin:0 .8rem 0 .3rem;font-size:.8rem;font-weight:600;flex:none}' +
    '.fp-amt{float:right;font-weight:600;margin-left:.6rem;color:#1f2f58;font-size:.9rem;white-space:nowrap}.fp-grp.cl{font-size:.92rem;color:#17130f;background:#efe9df;padding:.5rem 1rem;margin-top:.6rem}.fp-grp.cl small{font-weight:400;font-size:.78rem;color:#554d43}' +
    '.fp-acts a{display:inline-flex;align-items:center;color:#1f2f58;font-weight:600;font-size:.88rem;padding:.5rem .3rem}.fp-in :focus-visible{outline:2px solid #1f2f58;outline-offset:-2px}' +
    '.fp-msg{padding:1rem;color:#554d43}.fp-toast{position:absolute;left:1rem;right:1rem;bottom:1rem;background:#17130f;color:#fff;border-radius:6px;padding:.7rem .9rem;display:flex;gap:.8rem;align-items:center;font-size:.9rem}' +
    '.fp-toast button{margin-left:auto;background:none;border:1px solid rgba(255,255,255,.5);color:#fff;border-radius:5px;padding:.35rem .7rem;font-weight:600}' +
    '@media (max-width:520px){.tb .tb-lbl{display:none}.tb .tb-files .tb-lbl{display:inline}}' +
    '@media print{.tb,.fp{display:none!important}}';
  var IC = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    tools: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
    files: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/></svg>'
  };

  var me = document.body.getAttribute('data-tool') || '', adapter = null, bar, menuBtn, menu;
  var TB = window.ToolBar = {
    member: member,
    files: function (a) { adapter = a; },
    openFiles: function (at) { openFiles(at); },
    toast: function (text, undo) { showToast(text, undo); },
    remove: function (f) { return del(f); },
    // pick a .nwd.json file from the device and hand it to cb (used by every tool's Upload)
    pickFile: function (cb) {
      var i = h('input', { type: 'file', accept: '.json,application/json', hidden: '' }); document.body.appendChild(i);
      i.onchange = function () { var f = i.files[0]; i.remove(); if (f) cb(f); }; i.click();
    }
  };

  function build() {
    if (document.getElementById('nw-toolbar')) return;
    var st = h('style', { id: 'tb-css' }); st.textContent = css; document.head.appendChild(st);
    var m = member();
    bar = h('nav', { class: 'tb', id: 'nw-toolbar', 'aria-label': 'Tools' });
    bar.innerHTML =
      '<a href="' + (m ? '/concierge/profile.html' : '/concierge/') + '" aria-label="' + (m ? 'Home' : 'Carpentry Concierge') + '">' + IC.home + '<span class="tb-lbl">' + (m ? 'Home' : 'Carpentry Concierge') + '</span></a>' +
      '<button type="button" class="tb-tools" aria-label="Tools: jump to another tool" aria-haspopup="true" aria-expanded="false" aria-controls="tb-menu">' + IC.tools + '<span class="tb-lbl">Tools</span> ▾</button>' +
      '<button type="button" class="tb-files">' + IC.files + '<span class="tb-lbl">Files</span></button>';
    menu = h('div', { class: 'tb-menu', id: 'tb-menu', hidden: '' });
    menu.innerHTML = TOOLS.map(function (t) {
      return '<a href="' + t[2] + '"' + (t[0] === me ? ' aria-current="page"' : '') + '>' + esc(t[1]) + '<small>' + esc(t[3]) + '</small></a>';
    }).join('') + '<hr><a href="' + (m ? '/concierge/directory.html#tools' : '/tools') + '">All tools<small>' + (m ? 'Your member tools' : 'Free tools and what membership adds') + '</small></a>' +
      (m ? '<a href="/concierge/profile.html#files">My files<small>Everything you have saved, by client</small></a>' : '');
    bar.appendChild(menu);
    var head = document.querySelector('.app-head');
    if (head && head.parentNode) head.parentNode.insertBefore(bar, head.nextSibling); else document.body.insertBefore(bar, document.body.firstChild);
    menuBtn = bar.querySelector('.tb-tools');
    menuBtn.addEventListener('click', function () { setMenu(menu.hidden); });
    document.addEventListener('click', function (e) { if (!menu.hidden && !bar.contains(e.target)) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
    bar.querySelector('.tb-files').addEventListener('click', function () { openFiles(); });
  }
  function setMenu(on) { menu.hidden = !on; menuBtn.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) menu.querySelector('a').focus(); }

  // ---------------- the Files panel ----------------
  var dlg, listEl, curEl, qEl, sortEl, items = [], toastT, tab = 'own', at = null, pj = null, ownL = null, cl = null;   // at: the project (or 'loose') open; cl: the client open, { cid, name }; pj: what was loaded for it
  function hasProjects() { return !!(member() && window.MyFiles && MyFiles.saves && adapter && adapter.kind); }
  function openFiles(to) {
    if (!adapter) { location.href = member() ? '/concierge/profile.html#files' : '/concierge/login.html'; return; }
    if (adapter.screen) { adapter.screen(); return; }
    if (!dlg) makePanel();
    tab = to && hasProjects() ? (to === 'clients' ? to : 'projects') : 'own'; at = to && to.project ? to : null; cl = null; qEl.value = ''; sortEl.value = tab === 'own' && adapter.sort || 'new';
    if (!dlg.open) dlg.showModal();
    refresh();
  }
  function makePanel() {
    dlg = h('dialog', { class: 'fp', 'aria-labelledby': 'fp-title' });
    dlg.innerHTML = '<div class="fp-in"><div class="fp-head"><h2 id="fp-title"></h2><button type="button" class="fp-x" aria-label="Close">×</button></div>' +
      '<div class="fp-tabs" role="group" aria-label="Show"><button type="button" data-t="clients">Clients</button><button type="button" data-t="projects">Projects</button><button type="button" data-t="own"></button></div>' +
      '<div class="fp-acts"></div><div class="fp-cur" role="status"></div>' +
      '<div class="fp-tools"><input type="search" placeholder="Search" aria-label="Search"><select aria-label="Sort"><option value="new">Newest first</option><option value="az">A to Z</option><option value="client">By client</option></select></div>' +
      '<ul class="fp-list" aria-live="polite"></ul></div>';
    document.body.appendChild(dlg);
    listEl = dlg.querySelector('.fp-list'); curEl = dlg.querySelector('.fp-cur'); qEl = dlg.querySelector('input'); sortEl = dlg.querySelector('select');
    dlg.querySelector('.fp-x').onclick = function () { dlg.close(); };
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    qEl.addEventListener('input', redraw); sortEl.addEventListener('change', redraw);
    dlg.querySelectorAll('.fp-tabs button').forEach(function (b) { b.onclick = function () { tab = b.dataset.t; at = cl = null; qEl.value = ''; sortEl.value = tab === 'own' && adapter.sort || 'new'; refresh(); }; });
  }
  function acts() {
    var a = dlg.querySelector('.fp-acts'); a.innerHTML = '';
    function add(label, fn, go) { var b = h('button', { type: 'button', class: go ? 'go' : '' }, esc(label)); b.onclick = fn; a.appendChild(b); }
    if (adapter.save) add('Save', function () { dlg.close(); Promise.resolve(adapter.save()).then(function () { }); }, true);
    if (adapter.upload) add('Upload a file', function () { dlg.close(); adapter.upload(); });
    (adapter.more || []).forEach(function (m) { add(m[0], function () { dlg.close(); m[1](); }); });
    dlg.querySelector('#fp-title').textContent = adapter.title || 'Files';
    var c = adapter.current && adapter.current();
    curEl.textContent = c ? 'Open now: ' + c : '';
  }
  function redraw() {   // typing looks everywhere, whichever tab is open
    tabsNow(); if (pj && qEl.value.trim()) drawFound(); else if (tab === 'own') { acts(); draw(); } else drawProjects();
  }
  function tabsNow() {
    dlg.querySelectorAll('.fp-tabs button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.t === tab ? 'true' : 'false'); });
    var o = sortEl.querySelector('[value=client]'); o.hidden = o.disabled = tab !== 'own'; if (o.hidden && sortEl.value === 'client') sortEl.value = 'new';
  }
  function refresh() {
    var tabs = dlg.querySelector('.fp-tabs'); tabs.hidden = !hasProjects(); if (tabs.hidden) tab = 'own';
    tabs.querySelector('[data-t=own]').textContent = adapter.tab || adapter.title || 'Files';
    tabsNow(); qEl.placeholder = tabs.hidden ? 'Search' : 'Search everything'; qEl.setAttribute('aria-label', qEl.placeholder);
    var old = dlg.querySelector('.fp-pop'); if (old) old.remove();
    if (tab !== 'own') return loadProjects();
    acts();
    if (adapter.member && !member()) {
      dlg.querySelector('.fp-acts').innerHTML = ''; curEl.textContent = '';
      dlg.querySelector('.fp-tools').hidden = true;
      listEl.innerHTML = '<li class="fp-msg">Saving and opening your ' + esc(adapter.noun || 'file') + 's is for Carpentry Concierge members. <a href="/concierge/login.html?next=' + encodeURIComponent(location.pathname) + '">Log in or join</a>.</li>';
      return;
    }
    dlg.querySelector('.fp-tools').hidden = false;
    listEl.innerHTML = '<li class="fp-msg">Loading…</li>';
    ownL = Promise.resolve(adapter.list()); if (hasProjects()) loadProjects(true);   // for Search
    ownL.then(function (l) { items = l || []; if (tab === 'own') redraw(); })
      .catch(function (e) { if (tab !== 'own') return; listEl.innerHTML = '<li class="fp-msg">' + esc((e && e.message) || 'Could not load your files.') + '</li>'; });
  }
  function draw() {
    var q = qEl.value.trim(), az = sortEl.value === 'az', by = !q && sortEl.value === 'client', g0 = {};
    var l = seek([[items, function (f) { return [f.name, f.where, f.client, f.detail].filter(Boolean).join(' \n'); }]]).lists[0].slice();
    var who = function (f) { return String(f.client || '').trim(); };
    if (by) l.forEach(function (f) { var k = who(f).toLowerCase(), g = g0[k] = g0[k] || { n: 0, t: '' }; g.n++; if (String(f.updated || '') > g.t) g.t = String(f.updated || ''); });
    l.sort(by ? function (a, b) {   // the client worked on last comes first; no client at the end
      var x = who(a).toLowerCase(), y = who(b).toLowerCase(); return x === y ? String(b.updated || '').localeCompare(String(a.updated || '')) : (!x) - (!y) || g0[y].t.localeCompare(g0[x].t) || x.localeCompare(y);
    } : function (a, b) { return az ? String(a.name).localeCompare(String(b.name)) : String(b.updated || '').localeCompare(String(a.updated || '')); });
    if (!l.length) { listEl.innerHTML = '<li class="fp-msg">' + (q ? 'Nothing matches "' + esc(q) + '".' : 'Nothing saved yet. Use Save to keep this ' + esc(adapter.noun || 'file') + '.') + '</li>'; return; }
    var html = '', last = null;
    l.forEach(function (f, i) {
      var g = by ? who(f).toLowerCase() : az ? (f.where || '') : (i < 5 && !q ? 'Recent' : (q ? 'Found' : 'Older'));
      if (g !== last) { html += by ? '<li class="fp-grp cl">' + esc(who(f) || 'No client') + ' <small>' + g0[g].n + '</small></li>' : '<li class="fp-grp">' + esc(g || 'No folder') + '</li>'; last = g; }
      html += '<li class="fp-row"><button type="button" class="fp-open" data-i="' + items.indexOf(f) + '">' + (f.amount ? '<span class="fp-amt">' + esc(f.amount) + '</span>' : '') + '<b>' + esc(by && f.short || f.name) + '</b><small>' +
        esc(f.detail || [f.where, f.updated ? 'saved ' + String(f.updated).slice(0, 16).replace('T', ' ') : ''].filter(Boolean).join(' · ')) + '</small></button>' +
        '<button type="button" class="fp-more" data-i="' + items.indexOf(f) + '" aria-label="More for ' + esc(f.name) + '" aria-haspopup="true" aria-expanded="false">⋯</button></li>';
    });
    listEl.innerHTML = html;
    listEl.querySelectorAll('.fp-open').forEach(function (b) { b.onclick = function () { var f = items[+b.dataset.i]; dlg.close(); adapter.open(f); }; });
    listEl.querySelectorAll('.fp-more').forEach(function (b) { b.onclick = function () { pop(b, items[+b.dataset.i]); }; });
  }
  function seek(sets) { return window.Concierge && Concierge.findIn ? Concierge.findIn(sets, qEl.value) : { lists: sets.map(function (s) { return s[0]; }), near: false }; }
  // ---------------- the Clients and Projects tabs: the real projects, and everything saved in each ----------------
  function n(x, w) { return x + ' ' + w + (x === 1 ? '' : 's'); }
  function when(t) { return t ? 'saved ' + new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : ''; }
  function loadProjects(quiet) {   // quiet: the tool's own tab is showing, this is only for Search
    if (!quiet) { dlg.querySelector('.fp-tools').hidden = false; dlg.querySelector('#fp-title').textContent = tab === 'clients' ? 'Clients' : 'Projects'; curEl.textContent = ''; }
    if (quiet) { /* the list is on its way */ } else if (pj) redraw(); else { dlg.querySelector('.fp-acts').innerHTML = ''; listEl.innerHTML = '<li class="fp-msg">Loading your ' + tab + '…</li>'; }
    if (!quiet) ownL = Promise.resolve(adapter.list()); ownL.catch(function () { });   // said when a menu is opened
    return MyFiles.saves(adapter.saves ? adapter.saves() : null).then(function (st) {
      if (st.down) throw new Error('Your projects could not be loaded. Check your connection and try again.');
      pj = MyFiles.model(st); pj.st = st; if (tab !== 'own' || qEl.value.trim()) redraw();
    }).catch(function (e) { if (tab !== 'own') { pj = null; dlg.querySelector('.fp-acts').innerHTML = ''; listEl.innerHTML = '<li class="fp-msg">' + esc(e.message || 'Could not load your projects.') + '</li>'; } });
  }
  // what the lines of the list open and do; filled while a list is being drawn, wired up by show()
  var open = [], puts = [];
  function row(o, name, small, end) {   // one line that opens something: here (a button) or in its own tool (a link)
    var i = open.push(o) - 1, t = '<b>' + esc(name) + '</b><small>' + esc(small.filter(Boolean).join(' · ')) + '</small>';
    return '<li class="fp-row">' + (o.href ? '<a class="fp-open" href="' + esc(o.href) + '">' + t + '</a>' : '<button type="button" class="fp-open" data-i="' + i + '">' + t + '</button>') + (end || '') + '</li>';
  }
  function put(r, text, label) { return '<button type="button" class="fp-put" data-r="' + (puts.push(r) - 1) + '" aria-label="' + esc(label) + '">' + text + '</button>'; }
  function isMine(r) { return r.tool === adapter.kind || (r.tool === 'cutlist' && adapter.kind === 'smart'); }
  function dots(r, l) {   // the tool's own menu for a save
    var id = r.group ? (l ? r.ref + '|' + l.id : '') : r.file ? r.file.id : r.q ? r.q.id : r.inv ? r.inv.savedId : 'c' + r.ref;
    return isMine(r) && id ? '<button type="button" class="fp-more" data-id="' + esc(id) + '" aria-label="More for ' + esc(l ? l.name : r.name) + '" aria-haspopup="true" aria-expanded="false">⋯</button>' : '';
  }
  // a save. how: '' in its project, 'put' in no project yet, 'found' by Search. A group of cut lists shows each of its lists
  function save(r, how) {
    var word = MyFiles.TOOL[r.tool] || '', lists = r.group && how !== 'put' ? r.group.lists || [] : [], path = how === 'found' ? [r.folder || 'No client', r.job].filter(Boolean).join(' › ') : '';
    if (lists.length) {
      var l0 = how === 'found' ? Concierge.find(lists, qEl.value, function (l) { return l.name; }) : null; if (l0 && l0.hits.length && !l0.near) lists = l0.hits;
      return lists.map(function (l) { return row(isMine(r) ? { r: r, sub: l } : { href: '/cut-sheet.html#list=' + encodeURIComponent(r.ref + '|' + l.id) }, l.name, [how && word, path, l.savedAt ? when(l.savedAt) : ''], dots(r, l)); }).join('');
    }
    var end = how === 'put' ? put(r, 'Put in a project', 'Put ' + r.name + ' in a project') + dots(r) : dots(r) || (how ? '' : put(r, 'Move', 'Move ' + r.name + ' to another project'));
    return row(isMine(r) ? { r: r } : { href: MyFiles.openHref(r) }, r.name, [how && word, how === 'put' && !cl ? r.folder : path, when(r.t)], end);
  }
  function stageName(p) { var s = p.rec && MyFiles.STAGES.filter(function (x) { return x[0] === p.rec.stage; })[0]; return s ? s[1] : ''; }
  function projectLine(x, noClient) {
    var c = x.rows.reduce(function (k, r) { return k + (r.group ? (r.group.lists || []).length : 1); }, 0);
    return row({ p: x }, x.name, [noClient ? '' : x.client || 'No client', stageName(x), c ? n(c, 'save') : 'nothing saved yet']);
  }
  function clientLine(g) {
    return row({ c: g }, g.name || 'No client', [g.projects.length ? n(g.projects.length, 'project') : '', g.loose.length ? n(g.loose.length, 'save') + ' not in a project' : '', g.projects.length || g.loose.length ? when(g.t) : 'nothing saved yet']);
  }
  function grp(t, html) { return html ? '<li class="fp-grp">' + esc(t) + '</li>' + html : ''; }
  function order(a, b) { return sortEl.value === 'az' ? a.name.localeCompare(b.name) : (b.t || 0) - (a.t || 0); }
  function isClient(g, c) { return c.cid ? g.cid === c.cid : !g.cid && g.name.toLowerCase() === c.name.toLowerCase(); }
  function done(x) { return !!(x.rec && (x.rec.stage === 'paid' || x.rec.stage === 'lost')); }
  // Search: clients, projects and every tool's saves
  function drawFound() {
    open = []; puts = [];
    var f = seek([[pj.clients, MyFiles.clientHay], [pj.projects, function (p) { return MyFiles.projectHay(p, pj); }], [pj.st.rows, MyFiles.hay]]), l = f.lists.map(function (x) { return x.slice().sort(order); });
    var html = grp('Clients', l[0].map(clientLine).join('')) + grp('Projects', l[1].map(function (p) { return projectLine(p); }).join('')) + grp('Saves', l[2].map(function (r) { return save(r, 'found'); }).join(''));
    dlg.querySelector('#fp-title').textContent = 'Search'; curEl.textContent = html ? '' : 'Looked through your clients, projects and everything saved in the tools.';
    if (!html) html = '<li class="fp-msg">Nothing matches "' + esc(qEl.value.trim()) + '".</li>'; else if (f.near) html = '<li class="fp-msg">Nothing is spelled exactly like "' + esc(qEl.value.trim()) + '". These are the closest.</li>' + html;
    show(html, [], null);
  }
  function drawProjects() {
    if (!pj) return;
    open = []; puts = [];
    var html = '', acts = [], title = dlg.querySelector('#fp-title'), loose = [], page; pj.clients.forEach(function (g) { loose = loose.concat(g.loose); });
    var p = at && at !== 'loose' && pj.projects.filter(function (x) { return MyFiles.sameProject(MyFiles.asProject(x), at); })[0], g = cl && pj.clients.filter(function (x) { return isClient(x, cl); })[0];
    if (at && at !== 'loose' && !p) at = null; if (!g) cl = null;
    var back = function (label, fn) { acts.push(['‹ ' + label, function () { fn(); qEl.value = ''; redraw(); var f = dlg.querySelector('.fp-list .fp-open'); if (f) f.focus(); }]); };
    if (at) back(g ? g.name || 'No client' : 'All projects', function () { at = null; }); else if (g) back('All clients', function () { cl = null; });
    if (p) {
      title.textContent = p.name; page = ['project=' + (p.id || 'c' + p.cid + '/' + encodeURIComponent(p.name)), 'Project page'];
      curEl.textContent = [p.client, p.rec ? stageName(p) : 'No stage yet', p.rec && p.rec.address].filter(Boolean).join(' · ');
      acts.push(['New ' + (adapter.one || 'file') + ' here', function () { startIn(p); }, true]);
      acts.push(['Upload files', function () { uploadTo(MyFiles.asProject(p)); }]);
      Object.keys(MyFiles.TOOL).forEach(function (t) { html += grp(MyFiles.TOOL[t], p.rows.filter(function (r) { return r.tool === t; }).sort(order).map(function (r) { return save(r, ''); }).join('')); });
      if (!html) html = '<li class="fp-msg">Nothing saved in this project yet.</li>';
    } else if (at === 'loose') {
      title.textContent = 'Not in a project'; curEl.textContent = 'Put in a project only changes where it is listed. Nothing changes inside the tools.';
      html = loose.slice().sort(order).map(function (r) { return save(r, 'put'); }).join('') || '<li class="fp-msg">Everything is in a project.</li>';
    } else if (g) {
      title.textContent = g.name || 'No client'; curEl.textContent = (g.rec && g.rec.phone) || ''; page = ['client=' + (g.cid || 't/' + encodeURIComponent(g.name)), 'Client page'];
      acts.push(['New project', function () { newProject(g); }, true]);
      html = grp('Projects', g.projects.slice().sort(function (a, b) { return done(a) - done(b) || order(a, b); }).map(function (x) { return projectLine(x, true); }).join('')) +
        grp('Saved, but not in a project', g.loose.slice().sort(order).map(function (r) { return save(r, 'put'); }).join('')) || '<li class="fp-msg">Nothing for this client yet. Press New project to start one.</li>';
    } else if (tab === 'clients') {
      title.textContent = 'Clients'; curEl.textContent = ''; page = ['projects', 'Clients and projects page'];
      acts.push(['New client', newClient, true]);
      html = pj.clients.filter(function (x) { return x.rec || x.projects.length || x.loose.length; }).sort(function (a, b) { return (!a.name) - (!b.name) || order(a, b) || a.name.localeCompare(b.name); }).map(clientLine).join('') || '<li class="fp-msg">No clients yet. Press New client to add the first one.</li>';
    } else {
      title.textContent = 'Projects'; curEl.textContent = ''; page = ['projects', 'Projects page'];
      acts.push(['New project', function () { newProject(null); }, true]);
      [['', pj.projects.filter(function (x) { return !done(x); })], ['Finished', pj.projects.filter(done)]].forEach(function (s) {
        var l = s[1].sort(order).map(function (x) { return projectLine(x); }).join(''); html += s[0] ? grp(s[0], l) : l;
      });
      if (!html) html = '<li class="fp-msg">No projects yet. Press New project to make the first one.</li>';
      if (loose.length) html += grp('Saved, but not in a project', row({ loose: 1 }, 'Not in a project', [n(loose.length, 'save')]));
    }
    show(html, acts, page);
  }
  // pj = null: the list on screen does not have the new one yet
  function newProject(g) {   // for a client only written on an invoice, the client is added first, as on Home
    var made = null;
    (g && g.name && !g.cid ? MyFiles.ensureClient(g.name).then(function (c) { made = c; }) : Promise.resolve()).then(function () {
      return MyFiles.newProject(pj.st.clients.concat(made || []), g ? (made ? made.id : g.cid || 0) : undefined);
    }).then(function (x) { if (x) at = x; if (cl) cl = x ? (x.client_id ? { cid: x.client_id, name: x.client } : { cid: 0, name: '' }) : made ? { cid: made.id, name: made.name } : cl; if (x || made) { pj = null; return loadProjects(); } }).catch(fail);
  }
  function newClient() {
    var name = prompt("The client's name"); if (name == null || !(name = name.trim())) return;
    MyFiles.ensureClient(name).then(function (c) { cl = { cid: c.id, name: c.name }; pj = null; return loadProjects(); }).catch(fail);
  }
  function show(html, acts, page) {
    var box = dlg.querySelector('.fp-acts'), refocus = box.contains(document.activeElement);
    if (pj.st.warn.length) html = '<li class="fp-msg">' + esc(pj.st.warn.join(' ')) + '</li>' + html;
    listEl.innerHTML = html; box.innerHTML = '';
    acts.forEach(function (a) { var b = h('button', { type: 'button', class: a[2] ? 'go' : '' }, esc(a[0])); b.onclick = a[1]; box.appendChild(b); });
    if (page) box.appendChild(h('a', { href: '/concierge/profile.html#' + page[0] }, page[1]));
    if (refocus && box.firstChild) box.firstChild.focus();
    listEl.querySelectorAll('button.fp-open').forEach(function (b) { b.onclick = function () {
      var o = open[+b.dataset.i];
      if (o.r) { dlg.close(); adapter.openRow(o.r, o.sub); return; }
      if (o.c) { tab = 'clients'; cl = { cid: o.c.cid, name: o.c.name }; at = null; }
      else { if (tab === 'own' || qEl.value.trim()) { tab = 'projects'; cl = null; } at = o.loose ? 'loose' : MyFiles.asProject(o.p); }
      qEl.value = ''; redraw(); listEl.scrollTop = 0; dlg.querySelector('.fp-acts').firstChild.focus();
    }; });
    listEl.querySelectorAll('.fp-more').forEach(function (b) { b.onclick = function () {
      ownL.then(function (l) {
        var f = l.filter(function (x) { return String(x.id) === b.dataset.id; })[0]; if (!f) throw new Error('That one is no longer here. Close Files and open it again.');
        if (b.isConnected) pop(b, f, at && at !== 'loose' && 'Move to another project');
      }).catch(fail);
    }; });
    listEl.querySelectorAll('.fp-put').forEach(function (b) { b.onclick = function () {
      var r = puts[+b.dataset.r], home = r.job && pj.projects.filter(function (p) { return p.rows.indexOf(r) >= 0; })[0], from = home ? MyFiles.asProject(home) : null;
      MyFiles.pickProject({ title: from ? 'Move "' + r.name + '"' : 'Put "' + r.name + '" in a project', primary: from ? 'Move' : 'Put in project', on: from, none: from && 'Not in a project', saves: adapter.saves ? adapter.saves() : null }).then(function (v) {
        if (!v || MyFiles.sameProject(v.project, from)) return;
        return MyFiles.putIn(r, v.project ? v.project.client_id : from.client_id, v.project ? v.project.project : '').then(function () {
          if (adapter.placed) adapter.placed(r, v.project); return loadProjects();
        }).then(function () { showToast(v.project ? 'Put in ' + v.project.project + '.' : 'Taken out of ' + from.project + '.'); });
      }).catch(fail);
    }; });
  }
  function own() {   // the open tool's list, for MyFiles.addUploads
    if (!adapter.setSaves) return null; var k = { cutsheet: 'cutsheets', quote: 'quotes', invoice: 'invoices' }[adapter.kind];
    return { kind: adapter.kind, saves: adapter.saves(), get: function () { return adapter.saves()[k]; }, set: adapter.setSaves };
  }
  function uploadTo(p) {
    MyFiles.pickUploads(function (l) {
      var b = dlg.querySelectorAll('.fp-acts button'), off = function (v) { b.forEach(function (x) { x.disabled = v; }); }; off(true); curEl.textContent = 'Adding ' + n(l.length, 'file') + '…';
      var placed = function (r, to) { if (adapter.placed && r.tool === adapter.kind) adapter.placed(r, to); };
      MyFiles.addUploads(l, p, own()).then(function (r) {
        r.done.forEach(function (x) { placed(x, p); });
        return loadProjects().then(function () {
          if (r.done.length) showToast((r.done.length === 1 ? '"' + r.done[0].name + '"' : n(r.done.length, 'file')) + ' added to ' + p.project + '.', function () { return r.undo().then(loadProjects); });
          if (r.bad.length) alert('Not added:\n\n' + r.bad.join('\n'));
        });
      }).catch(function (e) { off(false); drawProjects(); fail(e); });
    });
  }
  function startIn(p) {   // the same hand-over as "New ..." on the project page
    if (adapter.startIn) { dlg.close(); adapter.startIn(MyFiles.asProject(p)); return; }
    if (!MyFiles.sendProject(adapter.kind, MyFiles.asProject(p))) { alert('This browser is blocking storage, so the project could not be passed on.'); return; }
    dlg.close(); history.replaceState(null, '', location.pathname); location.reload();
  }
  function del(f) {
    var again = function () { if (dlg && dlg.open) refresh(); };
    return Promise.resolve(adapter.remove(f)).then(function (undo) {
      again(); showToast('Deleted "' + f.name + '".', undo ? function () { return Promise.resolve(undo()).then(again); } : null);
    }).catch(fail);
  }
  function pop(btn, f, moveLabel) {
    var old = dlg.querySelector('.fp-pop'); if (old) { old.remove(); if (old._for === btn) return; }
    var p = h('div', { class: 'fp-pop', role: 'menu' }); p._for = btn;
    var opts = [["Open", function () { dlg.close(); adapter.open(f); }]];
    if (adapter.rename) opts.push(['Rename', function () {
      var n = prompt('New name', f.name); if (n == null || !(n = n.trim()) || n === f.name) return;
      run(adapter.rename(f, n), 'Renamed');
    }]);
    if (adapter.duplicate) opts.push(['Duplicate', function () { run(adapter.duplicate(f), 'Copied'); }]);
    if (adapter.move) opts.push([moveLabel || adapter.moveLabel || 'Move to a folder', function () { run(adapter.move(f), ''); }]);
    if (adapter.download) opts.push(['Download', function () { run(adapter.download(f), '', true); }]);
    if (adapter.remove) opts.push(['Delete', function () { del(f); }, 'del']);
    opts.forEach(function (a) { var b = h('button', { type: 'button', role: 'menuitem', class: a[2] || '' }, esc(a[0])); b.onclick = function () { p.remove(); btn.setAttribute('aria-expanded', 'false'); a[1](); }; p.appendChild(b); });
    dlg.appendChild(p);
    var r = btn.getBoundingClientRect(), pr = p.getBoundingClientRect();
    p.style.top = Math.min(r.bottom + 4, innerHeight - pr.height - 8) + 'px';
    p.style.left = Math.max(8, r.right - pr.width) + 'px';
    btn.setAttribute('aria-expanded', 'true'); p.querySelector('button').focus();
    p.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); p.remove(); btn.setAttribute('aria-expanded', 'false'); btn.focus(); } });
  }
  function run(pr, done, quiet) {
    Promise.resolve(pr).then(function (v) { if (v === false) return; if (!quiet) refresh(); if (done) showToast(done + '.'); }).catch(fail);
  }
  function fail(e) { alert((window.MyFiles && e && e.data ? MyFiles.err(e) : (e && e.message)) || 'Something went wrong. Check your connection and try again.'); }
  function showToast(text, undo) {
    var host = dlg && dlg.open ? dlg : document.body, t = h('div', { class: 'fp-toast', role: 'status' }, '<span>' + esc(text) + '</span>');
    if (host === document.body) t.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:1rem;right:auto;z-index:100;max-width:calc(100% - 2rem)';
    if (undo) { var b = h('button', { type: 'button' }, 'Undo'); b.onclick = function () { t.remove(); undo().catch(fail); }; t.appendChild(b); }
    var o = document.querySelector('.fp-toast'); if (o) o.remove();
    host.appendChild(t); clearTimeout(toastT); toastT = setTimeout(function () { t.remove(); }, undo ? 8000 : 3000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
