/* © 2015–2026 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see https://neewoodygh.com/terms */
/* My files (2026-11-23, owner: "member storage ... reached from your profile ... a folder structure of all your saves").
 * Shared by the Smart Generator and the profile page. Talks to concierge-api /api/files (migration 0036) and the
 * shared /api/clients registry. Folders are client > job. Members only; reads also work for lapsed members, saving
 * needs a paid membership (the server decides).
 * A downloaded file is {app:'neewoody-files', v:1, tool, name, data}; uploading one opens it again on any account.
 * Needs js/concierge.js first. Sets window.MyFiles. */
(function () {
  'use strict';
  var C = window.Concierge, APP = 'neewoody-files';
  function member() { return !!(C && C.tokenAlive && C.tokenAlive()); }
  function api(path, opt) { return C.api(path, opt); }

  var M = {
    member: member,
    list: function () { return api('/files').then(function (r) { return r.files || []; }); },
    get: function (id) { return api('/files/' + id).then(function (r) { return r.file; }); },
    create: function (o) { return api('/files', { method: 'POST', body: o }).then(function (r) { return r.file; }); },
    update: function (id, o) { return api('/files/' + id, { method: 'PUT', body: o }).then(function (r) { return r.file; }); },
    remove: function (id) { return api('/files/' + id, { method: 'DELETE' }); },
    clients: function () { return api('/clients').then(function (r) { return r.clients || []; }); },
    ensureClient: function (name) { return api('/clients', { method: 'POST', body: { name: name } }).then(function (r) { return r.client; }); },
    // message for an error code from the server
    err: function (e) {
      var c = (e && e.data && e.data.error) || (e && e.message) || '';
      if (/too_many_photos/.test(c)) return 'You have reached the most photos an account can hold (500). Remove some from your rooms first; the space is free again after about two weeks.';
      if (/too_many_files/.test(c)) return 'You have reached the most files an account can hold (300). Delete some first.';
      if (/file_too_large/.test(c)) return 'This file is too big to save (over 256 KB).';
      if (/quotes_too_large|data_too_large/.test(c)) return 'There is no room for more of these in your account. Delete some old ones in that tool first.';
      if (/too_many_cutlists/.test(c)) return 'You have reached the most wardrobe cut lists an account can hold. Delete some first.';
      if (/config_too_large/.test(c)) return 'This file is too big to save.';
      if (/payment_required|renew_required/.test(c)) return 'Saving needs an active membership. You can still open and download your files.';
      return (e && e.message) || 'Something went wrong. Check your connection and try again.';
    }
  };

  // ---------- projects (2026-12-24): "New quote" and the like on a project page open the tool with the project filled in ----------
  // p = {client_id, client, project}. The tool takes it once on load and, at the first save, files the save there with place().
  var PKEY = 'nwd-project-handoff';
  M.sendProject = function (tool, p) {
    try { localStorage.setItem(PKEY, JSON.stringify({ tool: tool, at: Date.now(), p: p })); return true; } catch (e) { return false; }
  };
  M.takeProject = function (tool) {
    try {
      var h = JSON.parse(localStorage.getItem(PKEY) || 'null'); if (!h || h.tool !== tool) return null;
      localStorage.removeItem(PKEY);
      return Date.now() - (h.at || 0) < 30 * 60 * 1000 && h.p && h.p.project ? h.p : null;
    } catch (e) { return null; }
  };
  M.place = function (tool, ref, p) { return api('/places', { method: 'PUT', body: { tool: tool, ref: String(ref), client_id: p.client_id || null, job: p.project } }); };

  // ---------- every tool's saves, and the projects they make (moved here from Home 2026-12-30, so Home and the Files
  // panel in every tool show the same projects). A project is a client + job folder; /api/projects adds stage and dates.
  M.STAGES = [['enquiry', 'Enquiry'], ['quoted', 'Quoted'], ['approved', 'Approved'], ['workshop', 'In the workshop'], ['installed', 'Installed'], ['paid', 'Paid'], ['lost', 'Did not go ahead']];
  M.TOOL = { room: 'Measured room', smart: 'Smart Generator', cutlist: 'Wardrobe cut list', cutsheet: 'Cut Sheet', quote: 'Job Pricing', invoice: 'Invoice' };
  // each tool opens the exact item from these (2026-11-24); the wardrobe cutlist was retired 2026-12-23 and opens in the Smart Generator
  var OPEN = { cutlist: '/smart-generator.html?m=wardrobe#cutlist=', cutsheet: '/cut-sheet.html#project=', quote: '/carpenter-pricing.html#quote=', invoice: '/invoice-generator.html#invoice=' };
  var FILE_AT = { room: '/concierge/measure.html#room=', smart: '/smart-generator.html#file=' };
  M.openHref = function (r) { return r.file ? (FILE_AT[r.tool] || FILE_AT.smart) + r.file.id : r.ref ? OPEN[r.tool] + encodeURIComponent(r.ref) : OPEN[r.tool].split('#')[0]; };
  M.ms = function (v) {
    if (!v) return 0; if (typeof v === 'number') return v;
    var d = new Date(String(v).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(String(v)) || String(v).indexOf('T') > 0 ? '' : 'Z'));
    return isNaN(d) ? 0 : +d;
  };
  function low(s) { return String(s || '').trim().toLowerCase(); }
  // o: { config: true } also loads the pricing settings; { cutsheets, quotes, invoices } = the open tool's own list, newer
  // than the account's. Never fails as a whole: what could not be loaded is named in `warn`.
  M.saves = function (o) {
    o = o || {};
    var names = ['My files', 'your clients', 'cutlists', 'Cut Sheet projects', 'Job Pricing quotes', 'invoices', 'your folders', 'your project details', 'your pricing settings', 'your materials'], none = Promise.resolve(null);
    var calls = [M.list(), M.clients(), api('/cutlists'), o.cutsheets ? none : api('/cutsheets'), o.quotes ? none : api('/pricing/quotes'), o.invoices ? none : api('/invoices'), api('/places'), api('/projects'), o.config ? api('/pricing/config') : none, o.config ? api('/materials') : none];   // config and materials: Home only
    return Promise.all(calls.map(function (p) { return p.then(function (v) { return { v: v }; }, function (e) { return { e: e }; }); })).then(function (res) {
      var V = function (i) { return res[i].v || null; }, data = function (i) { return ((V(i) || {}).data || {}).list || []; }, rows = [];
      var files = V(0) || [], clients = V(1) || [], quotes = o.quotes || (V(4) || {}).quotes || [], cutlists = (V(2) || {}).cutlists || [], byId = {}, byName = {}, places = {};
      clients.forEach(function (c) { byId[c.id] = c; byName[low(c.name)] = c; });
      ((V(6) || {}).places || []).forEach(function (p) { places[p.tool + ':' + p.ref] = p; });
      function folderOf(id, text) { if (id && byId[id]) return byId[id].name; var t = String(text || '').trim(); return t && byName[low(t)] ? byName[low(t)].name : t; }
      // a folder chosen in My files for an older tool's save wins over the tool's own client (the tool is never written)
      function old(tool, ref, folder, name, date, more) {
        ref = ref == null ? '' : String(ref);
        var p = ref && places[tool + ':' + ref], r = { tool: tool, ref: ref, own: folder, folder: folder, job: '', name: name, date: date };
        if (p) { r.place = p; r.folder = folderOf(p.client_id); r.job = p.job || ''; }
        rows.push(Object.assign(r, more));
      }
      files.forEach(function (f) { rows.push({ tool: f.tool, folder: folderOf(f.client_id), job: f.job || '', name: f.name, date: f.updated_at, file: f }); });
      cutlists.forEach(function (c) { old('cutlist', c.id, '', c.name, c.updated_at); });
      (o.cutsheets || data(3)).forEach(function (g) {
        var n = (g.lists || []).length;
        old('cutsheet', g.id, folderOf(g.clientId, g.name), (g.name || 'Project') + ': ' + n + ' cut list' + (n === 1 ? '' : 's'), g.updatedAt, { group: g });
      });
      quotes.forEach(function (q) { old('quote', q.id || q.refId, folderOf(q.clientId, q.client), (q.refId ? q.refId + ' ' : '') + (q.item || 'Quote'), q.updatedAt || q.createdAt, { q: q }); });
      (o.invoices || data(5)).forEach(function (e) {
        var kind = e.docType === 'quote' ? 'Quote' : e.docType === 'receipt' ? 'Receipt' : 'Invoice';
        old('invoice', e.savedId || e.number, folderOf(null, String(e.client || '').trim().split(/\r?\n/)[0]), kind + ' ' + (e.number || '') + (e.project ? ', ' + e.project : ''), e.savedAt, { inv: e });
      });
      rows.forEach(function (r) { r.t = M.ms(r.date); });
      return { files: files, clients: clients, quotes: quotes, cutlistCount: cutlists.length, projects: (V(7) || {}).projects || [], config: (V(8) || {}).config || null, materials: (V(9) || {}).materials || null, rows: rows,
        warn: names.filter(function (n, i) { return res[i].e; }).map(function (n) { return 'Could not load ' + n + ' just now.'; }),
        down: !!(res[1].e || res[6].e || res[7].e) };   // down: without these the projects would be wrong
    });
  };
  // everything a save can be found by, for Concierge.find: its client as filed and as written in the tool, project, number, lists
  M.hay = function (r) {
    var i = r.inv || {}, q = r.q || {}, g = r.group || {};
    return [r.name, r.folder, r.own, r.job, M.TOOL[r.tool], i.client, i.project, i.number, q.client, q.item, q.refId, q.notes, g.name].concat((g.lists || []).map(function (l) { return l.name; })).filter(Boolean).join(' \n');
  };
  // a project also by its client's number and the client written on its quotes and invoices
  M.projectHay = function (p, m) {
    var c = m.byId[p.cid] || {}, r = p.rec || {};
    return [p.name, p.client, r.address, r.notes, c.phone].concat(p.rows.map(function (x) { return [x.own, (x.inv || x.q || {}).client].join(' '); })).filter(Boolean).join(' \n');
  };
  M.clientHay = function (g) { return [g.name || 'No client', g.rec && g.rec.phone, g.rec && g.rec.notes].filter(Boolean).join(' \n'); };
  M.model = function (st) {
    var m = { projects: [], clients: [], byId: {} }, idOf = {}, map = {}, groups = {};
    (st.clients || []).forEach(function (c) { m.byId[c.id] = c; idOf[low(c.name)] = c.id; });
    function group(cid, name) {
      var k = cid ? 'c' + cid : 't' + low(name);
      return groups[k] || (groups[k] = { cid: cid, name: name, rec: m.byId[cid] || null, loose: [], projects: [], t: 0 });
    }
    function add(cid, name, rec) {
      var g = group(cid, cid ? m.byId[cid].name : ''), p = { id: rec ? rec.id : null, rec: rec, cid: cid, client: g.name, name: name, rows: [], t: rec ? M.ms(rec.updated_at) : 0 };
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
  };
  M.putIn = function (r, cid, job) {   // put one save in a folder (job '' = under the client, in no project)
    if (r.file) return M.update(r.file.id, { client_id: cid || null, job: job });
    return M.place(r.tool, r.ref, { client_id: cid, project: job });
  };
  // the same shape everywhere a tool is handed a project: { client_id, client, project }
  M.asProject = function (p) { return { client_id: p.cid || null, client: p.client || '', project: p.name }; };
  M.sameProject = function (a, b) { return !!(a && b && (a.client_id || 0) === (b.client_id || 0) && low(a.project) === low(b.project)); };
  M.projectLabel = function (p) { return (p.client ? p.client + ' › ' : '') + p.project; };
  M.newProject = function (clients, cid) {   // resolves { client_id, client, project, id } or null
    return M.projectDialog({ title: 'New project', clientId: cid, clients: clients || [], primary: 'Create project' }).then(function (d) {
      if (!d) return null; var c = d.newClient || (clients || []).filter(function (x) { return x.id === d.client_id; })[0];
      return api('/projects', { method: 'POST', body: { client_id: d.client_id, name: d.job } }).then(function (r) { return { client_id: d.client_id || null, client: c ? c.name : '', project: r.project.name, id: r.project.id }; });
    });
  };
  // the <option>s of a project list: by client, latest work first, finished ones left out unless chosen
  M.projectOptions = function (m, on) {
    var g = {}, keys = [];
    m.projects.slice().sort(function (a, b) { return b.t - a.t; }).forEach(function (p) {
      var sel = M.sameProject(M.asProject(p), on); if (!sel && p.rec && (p.rec.stage === 'paid' || p.rec.stage === 'lost')) return;
      var k = p.client || 'No client'; if (!g[k]) { g[k] = ''; keys.push(k); }
      g[k] += '<option value="' + m.projects.indexOf(p) + '"' + (sel ? ' selected' : '') + '>' + esc(p.name) + '</option>';
    });
    return keys.map(function (k) { return '<optgroup label="' + esc(k) + '">' + g[k] + '</optgroup>'; }).join('');
  };
  // Choose one of your projects, or make one. o: { title, primary, on, saves (what M.saves takes), name (ask for a name too),
  // nameLabel, none (text of a "no project" choice), check (text of a tick box), checked,
  // before / after (html round the boxes), ready(dialog), nameOptional, nameHint, secondary (a second button),
  // ask (nothing is chosen for them: they must pick a project or the `none` choice), folder false (no project list),
  // soft (a slow or missing connection opens it without the list; the answer then says noList),
  // quiet (asking uninvited, after a save: do nothing when there are no projects or they can't be loaded) }
  // resolves null (cancelled) or { action, project: {client_id, client, project} | null, name, checked, noList }
  M.pickProject = function (o) {
    addCss();
    var load = o.folder === false ? Promise.resolve({ down: true }) : M.saves(o.saves), noList = o.folder === false;
    if (o.soft) load = Promise.race([load, new Promise(function (r) { setTimeout(function () { r({ down: true }); }, 4000); })]);
    return load.then(function (st) {
      if (st.down && o.soft) noList = true;
      if (st.down && !noList) { if (o.quiet) return null; throw new Error('Your projects could not be loaded. Check your connection and try again.'); }
      var m = M.model(st), on = o.on; if (o.quiet && !m.projects.length) return null;
      var here = '';   // where it is now, when that is not one of the projects in the list (under a client only, say)
      if (on && (on.client_id || on.project) && !m.projects.some(function (p) { return M.sameProject(M.asProject(p), on); })) {
        var hc = on.client || (m.byId[on.client_id] || {}).name || ''; here = '<option value="on" selected>' + esc(on.project ? M.projectLabel({ client: hc, project: on.project }) : hc + ', not in a project') + '</option>';
      }
      return new Promise(function (done) {
        var d = document.createElement('dialog'); d.className = 'mf-dlg';
        d.innerHTML = '<form method="dialog" novalidate><h2>' + esc(o.title) + '</h2>' + (o.before || '') +
          (o.name != null ? '<label for="mf-name">' + esc(o.nameLabel || 'Name') + '</label><input id="mf-name" maxlength="80" value="' + esc(o.name) + '">' + (o.nameHint ? '<div class="mf-hint">' + esc(o.nameHint) + '</div>' : '') : '') +
          (noList ? '' : '<label for="mf-pp">Project</label><select id="mf-pp">' + (o.ask && !on ? '<option value="?" selected disabled>Choose a project…</option>' : '') + here + (o.none ? '<option value="">' + esc(o.none) + '</option>' : '') + M.projectOptions(m, on) + '<option value="new">A new project…</option></select>') + (o.after || '') +
          (o.check ? '<label class="mf-ck"><input type="checkbox" id="mf-pc"' + (o.checked ? ' checked' : '') + '> ' + esc(o.check) + '</label>' : '') +
          '<div class="mf-acts"><button type="submit" class="mf-go">' + esc(o.primary) + '</button>' + (o.secondary ? '<button type="button" data-a="secondary">' + esc(o.secondary) + '</button>' : '') + '<button type="button" data-a="cancel">Cancel</button></div><div class="mf-msg" role="status"></div></form>';
        document.body.appendChild(d); var sel = d.querySelector('#mf-pp'), nm = d.querySelector('#mf-name'), msg = d.querySelector('.mf-msg'), ck = d.querySelector('#mf-pc'), end = function (v) { d.close(); d.remove(); done(v); };
        d.addEventListener('cancel', function (e) { e.preventDefault(); end(null); }); d.querySelector('[data-a=cancel]').onclick = function () { end(null); };
        if (o.secondary) d.querySelector('[data-a=secondary]').onclick = function () { end({ action: 'secondary', name: '', project: null }); };
        d.querySelector('form').onsubmit = function (e) {
          e.preventDefault(); var v = sel ? sel.value : '', out = { action: 'primary', name: nm ? nm.value.trim() : '', checked: !!(ck && ck.checked), project: null, noList: noList };
          if (nm && !out.name && !o.nameOptional) { msg.textContent = 'Give it a name.'; nm.focus(); return; }
          if (v === '?') { msg.textContent = 'Choose a project first' + (o.none ? ', or "' + o.none + '".' : '.'); sel.focus(); return; }
          if (v === 'on') { out.project = on; return end(out); }
          if (v === '') return end(out); if (v !== 'new') { out.project = M.asProject(m.projects[+v]); return end(out); }
          M.newProject(st.clients, (on && on.client_id) || undefined).then(function (p) { if (p) { out.project = p; end(out); } }).catch(function (e) { msg.textContent = M.err(e); });
        };
        if (o.ready) o.ready(d);
        d.showModal(); (d.querySelector('input[type=radio]:checked') || nm || sel).focus();
      });
    });
  };

  // Which project each of a tool's saves is in, for tools whose saves live outside My files (invoices, quotes; 2026-12-31).
  // changed() runs whenever the answer may have changed. of(ref) = { client_id, client, project } or null.
  M.filer = function (tool, changed) {
    var at = {}, f = {
      of: function (ref) { return at[String(ref)] || null; },
      load: function () {
        return Promise.all([api('/places'), M.clients()]).then(function (r) {
          var names = {}; r[1].forEach(function (c) { names[c.id] = c.name; }); at = {};
          (r[0].places || []).forEach(function (p) { if (p.tool === tool && p.job) at[p.ref] = { client_id: names[p.client_id] ? p.client_id : null, client: names[p.client_id] || '', project: p.job }; });
          changed();
        });
      },
      set: function (ref, p) {   // p null: out of its project, back to where the tool itself puts it
        return (p ? M.place(tool, ref, p) : api('/places', { method: 'PUT', body: { tool: tool, ref: String(ref), reset: true } })).then(function () { if (p) at[String(ref)] = p; else delete at[String(ref)]; changed(); });
      },
      // ask, then file them: resolves null (cancelled) or { project } (null when taken out of its project)
      choose: function (refs, o) {
        var on = refs.length === 1 ? f.of(refs[0]) : null;
        return M.pickProject(Object.assign({ primary: 'Put in project', on: on, none: 'Not in a project' }, o)).then(function (v) {
          if (!v) return null;
          return refs.reduce(function (p, ref) { return p.then(function () { if (v.project || f.of(ref)) return f.set(ref, v.project); }); }, Promise.resolve()).then(function () { return v; });
        });
      }
    };
    return f;
  };

  // delete saved files, keeping a copy until the page closes: resolves { done, failed, undo }. If they can't be put back
  // (a lapsed membership can delete but not save), the copies are downloaded instead, so nothing is lost.
  M.removeUndo = async function (files) {
    var keep = [], failed = 0;
    for (var i = 0; i < files.length; i++) {
      try { var f = await M.get(files[i].id); await M.remove(f.id); keep.push(f); }
      catch (e) { failed++; }
    }
    return { done: keep.length, failed: failed, undo: async function () {
      for (var i = 0; i < keep.length; i++) {
        var f = keep[i];
        try { await M.create({ tool: f.tool, name: f.name, client_id: f.client_id, job: f.job || '', data: f.data }); }
        catch (e) { M.download(f.name, f.tool, f.data); alert('"' + f.name + '" could not be put back, so it was downloaded to this device instead. ' + M.err(e)); }
      }
    } };
  };
  M.copy = async function (file, more) {   // a copy of one saved file, beside it unless `more` says where
    var f = await M.get(file.id);
    return M.create(Object.assign({ tool: f.tool, name: (f.name.slice(0, 73) + ' (copy)'), client_id: f.client_id, job: f.job || '', data: f.data }, more));
  };
  // one line at the foot of the screen, with Undo when there is something to undo
  M.toast = function (text, undo) {
    addCss(); var o = document.querySelector('.mf-toast'); if (o) o.remove();
    var t = document.createElement('div'); t.className = 'mf-toast'; t.setAttribute('role', 'status'); t.innerHTML = '<span>' + esc(text) + '</span>';
    if (undo) { var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Undo'; b.onclick = function () { t.remove(); undo(); }; t.appendChild(b); }
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, undo ? 12000 : 4000);
  };

  // ---------- download and upload ----------
  M.download = function (name, tool, data) {
    var blob = new Blob([JSON.stringify({ app: APP, v: 1, tool: tool, name: name, data: data }, null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = String(name || 'file').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') + '.nwd.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  };
  M.readUpload = function (file) {
    return new Promise(function (res, rej) {
      if (!file) return rej(new Error('No file chosen.'));
      if (file.size > 300 * 1024) return rej(new Error('That file is too big to be a Neewoody file.'));
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var o = JSON.parse(fr.result);
          if (!o || o.app !== APP || !o.tool || !o.data) throw 0;
          res(o);
        } catch (e) { rej(new Error('That is not a Neewoody file (it should end in .nwd.json).')); }
      };
      fr.onerror = function () { rej(new Error('Could not read that file.')); };
      fr.readAsText(file);
    });
  };

  // choose files on this device (several at once): cb gets a list
  M.pickUploads = function (cb) {
    var i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.multiple = true; i.hidden = true; document.body.appendChild(i);
    i.oncancel = function () { i.remove(); };
    i.onchange = function () { var l = [].slice.call(i.files); i.remove(); if (l.length) cb(l); }; i.click();
  };

  // ---------- upload straight into a project (2026-12-31, owner: "we need the ability to upload files directly into projects") ----------
  // Every tool's downloaded file, from any page. Each becomes a NEW save in its own tool, filed in the project; nothing already
  // saved is replaced (a taken name gets " (2)", a taken invoice number "-2").
  // What an invoice comes to: the same sums as finalRange() in invoice-generator.html (scripts/test-upload.mjs compares them).
  M.invoiceRange = function (d) {
    var items = Array.isArray(d.items) ? d.items : [], secs = Array.isArray(d.sections) ? d.sections : [], ids = {}; secs.forEach(function (s) { ids[s.id] = 1; });
    var sum = function (f) { return items.filter(f).reduce(function (t, it) { return t + (+it.qty || 0) * (+it.unit || 0); }, 0); };
    var lo = sum(function (it) { return !it.sec || !ids[it.sec]; }), hi = lo;
    secs.forEach(function (s) {
      var of = function (o) { return sum(function (it) { return it.sec === s.id && it.opt === o.id; }); }, os = s.options || [], on = os.filter(function (o) { return o.id === s.chosen; })[0], t;
      if (s.kind !== 'options') { t = sum(function (it) { return it.sec === s.id; }); lo += t; hi += t; }
      else if (on) { t = of(on); lo += t; hi += t; }
      else if (os.length) { t = os.map(of); lo += Math.min.apply(null, t); hi += Math.max.apply(null, t); }
    });
    var off = function (n) { var v = +d.discountValue || 0; return n - Math.max(0, Math.min(d.discountType === 'percent' ? n * v / 100 : v, n)); };
    return { min: off(lo), max: off(hi) };
  };
  function free(name, taken, max) {   // the name, or "name (2)", "name (3)"
    var t = {}, n = name = String(name || '').trim().slice(0, max || 80) || 'File', i = 2; taken.forEach(function (x) { t[low(x)] = 1; });
    while (t[low(n)]) { var e = ' (' + i++ + ')'; n = name.slice(0, (max || 80) - e.length) + e; } return n;
  }
  function newId(c) { return c + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  // Three tools keep one list per member, read and written whole. `own` = the page's own list when that tool is the one open:
  // { kind, get(), set(list) }. Otherwise the account's list is read fresh, changed and sent back, and this device's copy gets the
  // same change, so a tab of that tool still open (it sends its whole list) cannot drop it.
  var LISTS = { cutsheet: ['/cutsheets', 'nwd-cutsheet-projects', 2], invoice: ['/invoices', 'nwd-invoice-list', 1], quote: ['/pricing/quotes'] };
  async function change(kind, own, fn, tell) {
    if (own && own.kind === kind) { var mine = (own.get() || []).slice(); mine = fn(mine) || mine; return own.set(mine); }
    var L = LISTS[kind], got = await api(L[0]), l;
    if (kind === 'quote') { l = got.quotes || []; await api(L[0], { method: 'PUT', body: { quotes: fn(l) || l } }); }
    else { var d = got.data && typeof got.data === 'object' ? got.data : { v: L[2] }; l = Array.isArray(d.list) ? d.list : []; d.list = fn(l) || l; await api(L[0], { method: 'PUT', body: { data: d } }); }
    try {
      if (kind === 'quote') { localStorage.setItem('nwd-quotes-changed', JSON.stringify(tell)); localStorage.removeItem('nwd-quotes-changed'); return; }   // an open Job Pricing tab hears this
      var raw = JSON.parse(localStorage.getItem(L[1]) || 'null'), here = kind === 'invoice' ? raw : raw && raw.list; here = Array.isArray(here) ? here : [];
      here = fn(here) || here; localStorage.setItem(L[1], JSON.stringify(kind === 'invoice' ? here : { v: 2, list: here }));
    } catch (e) { /* full or blocked: the account has it */ }
  }
  function good(o) {   // is it what its label says? (a damaged or edited file must not break a tool's list)
    var d = o.data, a = Array.isArray; if (!d || typeof d !== 'object' || a(d)) return false;
    if (o.tool === 'cutsheet') return !!(d.data && a(d.data.parts)); if (o.tool === 'invoice') return a(d.items); if (o.tool === 'room') return a(d.walls);
    if (o.tool === 'quote') return !!(d.jobType || d.tierId || d.refId); return o.tool === 'smart' || o.tool === 'cutlist';
  }
  // files: File objects. p: { client_id, client, project } ('' project = just the client's folder). own: see change().
  // name(o): another name for a file (optional). Resolves { done: [{ tool, ref, name, file }], bad: ['file: why'], undo }
  M.addUploads = async function (files, p, own) {
    var o = own && LISTS[own.kind] ? own.saves : null, st = await M.saves(o), done = [], bad = [], back = [], where = { client_id: p.client_id || null, client: p.client || '', project: p.project || '' }, filed = !!(where.project || where.client_id);
    if (st.down || st.warn.length) throw new Error('Your saves could not be checked, so nothing was added. Check your connection and try again.');
    var inside = st.rows.filter(function (r) { return low(r.job) === low(where.project) && low(r.folder) === low(where.client); });
    var names = function (t) { return inside.filter(function (r) { return r.tool === t; }).map(function (r) { return r.q ? r.q.item : r.name; }); }, put = function (t, ref) { return filed ? M.place(t, ref, where) : null; };
    var unplace = function (t, ref) { return filed ? api('/places', { method: 'PUT', body: { tool: t, ref: ref, reset: true } }).catch(function () {}) : null; };
    var numbers = st.rows.filter(function (r) { return r.inv; }).map(function (r) { return r.inv.number; }), refs = st.quotes.map(function (q) { return parseInt(String(q.refId || '').split('-').pop(), 10) || 0; }), me = null;
    // file it first, then save: if either fails nothing is left behind but an empty folder note, and that is taken away
    var keep = async function (t, ref, fn, gone, tell, noPlace) {
      if (!noPlace) await put(t, ref);
      try { await change(t, own, fn, tell); } catch (e) { if (!noPlace) await unplace(t, ref); throw e; }
      back.push(async function () { await change(t, own, gone, tell && { gone: ref }); if (!noPlace) await unplace(t, ref); });
    };
    var add = {
      file: async function (x) { var f = await M.create({ tool: x.tool, name: free(x.name, names(x.tool)), client_id: where.client_id, job: where.project, data: x.data }); back.push(function () { return M.remove(f.id); }); return { name: f.name, file: f }; },
      cutlist: async function (x) {   // saved by name in the account, so the name must be free everywhere
        var c = (await api('/cutlists', { method: 'POST', body: { name: free(x.name, st.rows.filter(function (r) { return r.tool === 'cutlist'; }).map(function (r) { return r.name; })), config: x.data } })).cutlist, rm = function () { return api('/cutlists/' + c.id, { method: 'DELETE' }); };
        try { await put('cutlist', c.id); } catch (e) { await rm(); throw e; }
        back.push(async function () { await rm(); await unplace('cutlist', c.id); }); return { ref: String(c.id), name: c.name, row: 1 };
      },
      quote: async function (x) {
        if (!me) me = (await api('/me')).member || {};
        var pre = String(me.business_name || me.name || 'My Workshop').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'JOB', n = Math.max.apply(null, [0].concat(refs)) + 1, now = new Date().toISOString();
        var q = Object.assign(JSON.parse(JSON.stringify(x.data)), { id: newId('q'), refId: pre + '-' + String(n).padStart(3, '0'), clientId: where.client_id, createdAt: now, updatedAt: now }); if (where.client) q.client = where.client;
        q.item = free(q.item || x.name, names('quote'), 200);
        await keep('quote', q.id, function (l) { return l.concat([q]); }, function (l) { return l.filter(function (y) { return y.id !== q.id; }); }, { add: q }); refs.push(n); return { ref: q.id, name: q.refId + ' ' + q.item, q: q };
      },
      invoice: async function (x) {
        var d = JSON.parse(JSON.stringify(x.data)), num = String(d.number || '').trim(), base = num, i = 2, t; delete d.fileIn; if (!d.currency) d.currency = 'GH₵';
        while (num && numbers.some(function (y) { return low(y) === low(num); })) num = base + '-' + i++;
        d.number = num; d.savedId = newId('i'); t = M.invoiceRange(d);
        var e = { savedId: d.savedId, number: num, docType: d.docType || 'invoice', client: d.client || '', project: d.project || '', date: d.date || '', total: t.min, totalMax: t.max, savedAt: Date.now(), data: d };
        await keep('invoice', e.savedId, function (l) { return [e].concat(l); }, function (l) { return l.filter(function (y) { return y.savedId !== e.savedId; }); }); numbers.push(num);
        return { ref: e.savedId, name: (e.docType === 'quote' ? 'Quote ' : e.docType === 'receipt' ? 'Receipt ' : 'Invoice ') + num };
      },
      cutsheet: async function (x) {   // into the project's own group of cut lists, or a new group for it
        var now = Date.now(), full = where.project ? (where.client ? where.client + ', ' : '') + where.project : where.client || String(x.data.project || '').trim().slice(0, 80) || 'Loose cut lists';
        var row = where.project ? inside.filter(function (r) { return r.group; })[0] : st.rows.filter(function (r) { return r.group && low(r.group.name) === low(full); })[0], g = row && row.group;
        var body = JSON.parse(JSON.stringify(x.data.data)), l = { id: newId('l'), name: free(x.data.list || x.name, ((g && g.lists) || []).map(function (y) { return y.name; })), savedAt: now, data: body };
        if (body.U && typeof body.U === 'object') { delete body.U.home; body.U.listName = l.name; }
        var head = g ? null : { id: newId('j'), name: full, updatedAt: now }; if (head && where.project) head.home = where; if (head && where.client_id) head.clientId = where.client_id;
        var id = g ? g.id : head.id, copy = g ? JSON.parse(JSON.stringify(g)) : head;
        var into = function (list) {
          var at = list.filter(function (y) { return y && y.id === id; })[0];
          if (!at) { at = Object.assign({}, copy, { lists: [] }); list.unshift(at); } at.lists = [l].concat(at.lists || []); at.updatedAt = Math.max(at.updatedAt || 0, now); return list;
        };
        await keep('cutsheet', id, into, function (list) { return list.filter(function (y) { if (y.id !== id) return true; y.lists = (y.lists || []).filter(function (z) { return z.id !== l.id; }); return y.lists.length; }); }, null, !!g || !where.project);
        if (g) { (g.lists = g.lists || []).unshift(l); } else { var r = { tool: 'cutsheet', ref: id, folder: where.client, job: where.project, name: full, group: Object.assign({}, head, { lists: [l] }) }; st.rows.push(r); inside.push(r); }
        return { ref: id, name: l.name, listed: 1 };
      }
    };
    for (var k = 0; k < files.length; k++) {
      try {
        var x = await M.readUpload(files[k]); if (!M.TOOL[x.tool]) throw new Error('it is from a tool this page does not know.'); if (!good(x)) throw new Error('the file is damaged or not complete.');
        var r = await (add[x.tool] || add.file)(x); r.tool = x.tool; done.push(r);
        if (!r.listed) { var line = { tool: r.tool, folder: where.client, job: where.project, name: r.name, q: r.q }; inside.push(line); st.rows.push(line); }
      } catch (e) { bad.push((files[k].name || 'A file') + ': ' + (e.data ? M.err(e) : e.message)); }
    }
    return { done: done, bad: bad, undo: async function () { for (var i = back.length; i--;) await back[i](); } };
  };

  // ---------- the folder dialog: name, client, job ----------
  var css = '.mf-dlg{margin:auto;border:none;border-radius:8px;padding:0;max-width:440px;width:calc(100% - 32px);color:#17130f;background:#f7f3ec;box-shadow:0 12px 40px rgba(0,0,0,.3)}' +
    '.mf-dlg::backdrop{background:rgba(23,19,15,.45)}.mf-dlg form{padding:1.2rem 1.3rem 1.3rem}.mf-dlg h2{font-size:1.15rem;font-weight:600;margin:0 0 .8rem}' +
    '.mf-dlg label{display:block;font-size:.85rem;font-weight:600;margin:.7rem 0 .3rem}.mf-dlg input,.mf-dlg select{width:100%;font:inherit;font-size:1rem;padding:.6rem .7rem;border:1px solid #c9c0b3;border-radius:5px;background:#fff;box-sizing:border-box}' +
    '.mf-dlg .mf-hint{font-size:.8rem;color:#554d43;margin-top:.3rem}.mf-dlg .mf-acts{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:1.1rem}' +
    '.mf-dlg button{font:inherit;font-size:.9rem;font-weight:600;padding:.6rem 1rem;border-radius:5px;cursor:pointer;border:1.5px solid #1f2f58;background:transparent;color:#1f2f58}' +
    '.mf-dlg button.mf-go{background:#1f2f58;color:#fff}.mf-dlg .mf-msg{min-height:1.2em;font-size:.85rem;margin-top:.6rem;color:#8a2a1a}' +
    '.mf-dlg .mf-list{max-height:50vh;overflow:auto;margin:.2rem 0 0;padding:0;list-style:none}.mf-dlg .mf-list li{margin:0}' +
    '.mf-dlg .mf-list button{display:block;width:100%;text-align:left;border:none;border-bottom:1px solid #e1d9cc;border-radius:0;padding:.6rem .2rem;color:#17130f;font-weight:500}' +
    '.mf-dlg .mf-list button:hover,.mf-dlg .mf-list button:focus{background:#efe9df}.mf-dlg .mf-grp{font-size:.8rem;font-weight:600;color:#554d43;margin:.8rem 0 .2rem}' +
    '.mf-dlg .mf-list small{display:block;color:#554d43;font-weight:400;font-size:.78rem}' +
    '.mf-dlg .mf-ck{display:flex;gap:.55rem;align-items:flex-start;font-weight:400;font-size:.92rem;line-height:1.4;margin-top:.9rem}.mf-dlg .mf-ck input{width:auto;margin:.2rem 0 0}' +
    '.mf-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:1rem;z-index:100;width:max-content;max-width:calc(100% - 2rem);box-sizing:border-box;background:#17130f;color:#fff;border-radius:6px;padding:.7rem .9rem;display:flex;gap:.9rem;align-items:center;font-size:.9rem;line-height:1.4}' +
    '.mf-toast button{font:inherit;font-weight:600;background:none;border:1px solid rgba(255,255,255,.5);color:#fff;border-radius:5px;padding:.4rem .8rem;cursor:pointer}';
  function addCss() { if (document.getElementById('mf-css')) return; var s = document.createElement('style'); s.id = 'mf-css'; s.textContent = css; document.head.appendChild(s); }
  M.css = addCss;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  M.esc = esc;

  // Name something and say where it goes: one list of your projects, "Client › Project" (2026-12-31, was a client box and a
  // typed project box, which let a client's name end up as a project). Takes {title, name, askName, clientId, job, clients,
  // primary, secondary} and what M.pickProject takes; resolves { action, name, client_id, job, newClient, noList } or null.
  M.folderDialog = function (o) {
    var names = {}; (o.clients || []).forEach(function (c) { names[c.id] = c.name; });
    return M.pickProject(Object.assign({ none: 'Not in a project' }, o, { name: o.askName === false ? null : o.name || '',
      on: o.clientId || o.job ? { client_id: o.clientId || null, client: names[o.clientId] || '', project: o.job || '' } : null })).then(function (r) {
      if (!r) return null; var p = r.project || {}, id = p.client_id || null;
      return { action: r.action, name: r.name, client_id: id, job: p.project || '', newClient: id && !names[id] && p.client ? { id: id, name: p.client } : undefined, noList: r.noList };
    });
  };
  // A project's own box: which client, and (unless askJob is false) its name. clientId 0 = known to have no client; null = not
  // chosen yet, and then "No client yet" has to be picked on purpose. A new client is created first.
  // resolves { client_id, job, newClient } or null (cancelled)
  M.projectDialog = function (o) {
    addCss();
    return new Promise(function (resolve) {
      var d = document.createElement('dialog'); d.className = 'mf-dlg';
      var cl = (o.clients || []).slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
      d.innerHTML = '<form method="dialog" novalidate><h2>' + esc(o.title) + '</h2>' +
        '<label for="mf-client">Client</label><select id="mf-client">' + (o.clientId == null ? '<option value="?" selected disabled>Choose a client…</option>' : '') +
        cl.map(function (c) { return '<option value="' + c.id + '"' + (+o.clientId === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') +
        '<option value="new">New client…</option><option value=""' + (o.clientId === 0 ? ' selected' : '') + '>No client yet</option></select>' +
        '<div id="mf-newwrap" hidden><label for="mf-new">New client name</label><input id="mf-new" maxlength="80"></div>' +
        (o.askJob === false ? '' : '<label for="mf-job">Project name</label><input id="mf-job" maxlength="80" placeholder="e.g. Kitchen, Laundry" value="' + esc(o.job || '') + '">') +
        '<div class="mf-acts"><button type="submit" class="mf-go">' + esc(o.primary || 'Save') + '</button><button type="button" data-a="cancel">Cancel</button></div><div class="mf-msg" role="status"></div></form>';
      document.body.appendChild(d);
      var sel = d.querySelector('#mf-client'), nw = d.querySelector('#mf-newwrap'), msg = d.querySelector('.mf-msg');
      sel.addEventListener('change', function () { nw.hidden = sel.value !== 'new'; if (!nw.hidden) d.querySelector('#mf-new').focus(); });
      function done(v) { d.close(); d.remove(); resolve(v); }
      d.addEventListener('cancel', function (e) { e.preventDefault(); done(null); });
      d.querySelector('[data-a=cancel]').onclick = function () { done(null); };
      d.querySelector('form').onsubmit = function (e) {
        e.preventDefault(); var jb = d.querySelector('#mf-job'), job = jb ? jb.value.trim() : '', b = d.querySelector('.mf-go');
        if (sel.value === '?') { msg.textContent = 'Choose the client, or "No client yet".'; sel.focus(); return; }
        if (sel.value === 'new' && !d.querySelector('#mf-new').value.trim()) { msg.textContent = 'Type the new client\'s name.'; d.querySelector('#mf-new').focus(); return; }
        if (jb && !job) { msg.textContent = 'Give the project a name.'; jb.focus(); return; }
        if (sel.value !== 'new') return done({ client_id: sel.value ? +sel.value : null, job: job });
        b.disabled = true; msg.textContent = 'Adding the client…';
        M.ensureClient(d.querySelector('#mf-new').value.trim()).then(function (c) { done({ client_id: c.id, job: job, newClient: c }); })
          .catch(function (e) { b.disabled = false; msg.textContent = M.err(e); });
      };
      if (o.ready) o.ready(d);
      d.showModal(); (o.clientId == null || o.askJob === false ? sel : d.querySelector('#mf-job')).focus();
    });
  };

  // pick one file from a list, grouped by client > job; resolves the file or null
  M.pickDialog = function (title, files, clients) {
    addCss();
    return new Promise(function (resolve) {
      var names = {}; (clients || []).forEach(function (c) { names[c.id] = c.name; });
      var groups = {};
      files.forEach(function (f) { var g = (names[f.client_id] || 'No client') + (f.job ? ' › ' + f.job : ''); (groups[g] = groups[g] || []).push(f); });
      var keys = Object.keys(groups).sort(function (a, b) { return (a.indexOf('No client') === 0) - (b.indexOf('No client') === 0) || a.localeCompare(b); });
      var d = document.createElement('dialog'); d.className = 'mf-dlg';
      d.innerHTML = '<form method="dialog"><h2>' + esc(title) + '</h2>' + (files.length ? keys.map(function (k) {
        return '<div class="mf-grp">' + esc(k) + '</div><ul class="mf-list">' + groups[k].map(function (f) {
          return '<li><button type="button" data-id="' + f.id + '">' + esc(f.name) + '<small>saved ' + esc(String(f.updated_at || '').slice(0, 16)) + '</small></button></li>'; }).join('') + '</ul>';
      }).join('') : '<p>You have no saved files here yet.</p>') + '<div class="mf-acts"><button type="button" data-a="cancel">Cancel</button></div></form>';
      document.body.appendChild(d);
      function done(v) { d.close(); d.remove(); resolve(v); }
      d.addEventListener('cancel', function (e) { e.preventDefault(); done(null); });
      d.querySelector('[data-a="cancel"]').onclick = function () { done(null); };
      d.querySelectorAll('[data-id]').forEach(function (b) { b.onclick = function () { done(files.filter(function (f) { return f.id === +b.dataset.id; })[0]); }; });
      d.showModal();
    });
  };

  window.MyFiles = M;
})();
