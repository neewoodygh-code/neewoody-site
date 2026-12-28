/* © 2015–2026 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see neewoodygh.com/terms. */
/* Photos of a measured room (2026-12-28). A room only holds each photo's key and note: wall.ph = [{k, c}].
 * The picture is made smaller on the phone (which also drops the place and time a camera hides in it), kept in this
 * browser (IndexedDB) and sent to /api/photos/<key> when there is signal: a small copy (<key>-s) and the full one.
 * A photo is only forgotten here once the account has it. Used by concierge/measure.html and js/projects.js. */
(function () {
  'use strict';
  var C = window.Concierge, P = {}, KEEP = 60, urls = {}, db = null, me = '';
  try { me = atob(localStorage.getItem('nwd-concierge-token').split('.')[0]).split('.')[0]; } catch (e) {}
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

  // ---------- on this phone: meta = {id, k, up, at}, img = the bytes under id-s and id-f ----------
  function base() {
    return db || (db = new Promise(function (ok, no) {
      var r = indexedDB.open('nwd-room-photos', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('meta', { keyPath: 'id' }); r.result.createObjectStore('img'); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { db = null; no(r.error); };
    }));
  }
  async function tx(mode, fn) {   // fn uses the stores; what it returns (a request) is the answer once all is written
    var d = await base();
    return new Promise(function (ok, no) {
      var t = d.transaction(['meta', 'img'], mode), r = fn(t.objectStore('meta'), t.objectStore('img'));
      t.oncomplete = function () { ok(r && r.result); }; t.onerror = t.onabort = function () { no(t.error || new Error('storage')); };
    });
  }
  function mine() { return tx('readonly', function (m) { return m.getAll(); }).then(function (l) { return l.filter(function (x) { return x.id.indexOf(me + ':') === 0; }); }); }
  async function prune() {
    var l = (await mine()).filter(function (x) { return x.up; }).sort(function (a, b) { return b.at - a.at; }).slice(KEEP);
    if (l.length) await tx('readwrite', function (m, i) { l.forEach(function (x) { m.delete(x.id); i.delete(x.id + '-s'); i.delete(x.id + '-f'); }); });
  }

  // ---------- taking one in ----------
  function load(file) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), i = new Image();
      i.onload = function () { ok(i); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); };
      i.onerror = function () { URL.revokeObjectURL(u); no(new Error('That file could not be read as a photo.')); }; i.src = u;
    });
  }
  async function shrink(img, side, max) {
    for (var q = 0.78; ; q -= 0.12) {
      var f = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * f)); c.height = Math.max(1, Math.round(img.naturalHeight * f));
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      var b = await new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', Math.max(q, 0.4)); }); c.width = c.height = 0;
      if (!b) throw new Error('That photo could not be made smaller.');
      if (b.size <= max) return b.arrayBuffer();
      if (q <= 0.45) side *= 0.8;   // very busy picture: fewer dots
    }
  }
  P.add = async function (file) {   // gives its key; throws if the phone could not keep it
    var img = await load(file), full = await shrink(img, 1600, 380 * 1024), small = await shrink(img, 360, 45 * 1024);
    var k = [].map.call(crypto.getRandomValues(new Uint8Array(20)), function (n) { return (n % 36).toString(36); }).join(''), id = me + ':' + k;
    await tx('readwrite', function (m, i) { m.put({ id: id, k: k, up: false, at: Date.now() }); i.put(small, id + '-s'); i.put(full, id + '-f'); });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    return k;
  };

  // ---------- up to the account, one at a time ----------
  P.waiting = function () { return mine().then(function (l) { return l.filter(function (x) { return !x.up; }); }); };
  var sending = false;
  P.send = async function (tell) {   // tell(how many left, error or null) after each one
    if (sending || !navigator.onLine) return; sending = true; var left = 0, bad = null;
    try {
      for (var l = await P.waiting(); l.length && !bad; l = await P.waiting()) {
        var x = l[0]; left = l.length; if (tell) tell(left, null);
        try {
          for (var s of ['-s', '-f']) {
            var buf = await tx('readonly', function (m, i) { return i.get(x.id + s); });
            if (buf) await C.uploadPhoto('/photos/' + x.k + (s === '-s' ? '-s' : ''), new Blob([buf], { type: 'image/jpeg' }));
          }
          x.up = true; await tx('readwrite', function (m) { m.put(x); }); left--;
        } catch (e) { bad = e; }
      }
      if (!bad) await prune();
    } catch (e) { bad = e; }
    sending = false; if (tell) tell(left, bad);
  };

  // ---------- showing one ----------
  async function bytes(k, small) {
    var id = me + ':' + k, s = small ? '-s' : '-f', b = null;
    try { b = await tx('readonly', function (m, i) { return i.get(id + s); }); } catch (e) {}
    if (b) return new Blob([b], { type: 'image/jpeg' });
    var u = await C.authImageURL('/photos/' + k + (small ? '-s' : '')), r = await fetch(u).then(function (x) { return x.blob(); }); URL.revokeObjectURL(u);
    r.arrayBuffer().then(function (a) { return tx('readwrite', function (m, i) { m.put({ id: id, k: k, up: true, at: Date.now() }); i.put(a, id + s); }); }).catch(function () {});
    return r;
  }
  function why(e) { return /img_404/.test(e.message) ? 'This photo is not in your account. It may still be on the phone that took it.' : 'This photo needs signal to load.'; }
  P.thumbs = function (host) {   // fills every <img data-k> inside
    host.querySelectorAll('img[data-k]:not([src])').forEach(function (i) {
      var k = i.dataset.k; (urls[k] = urls[k] || bytes(k, true).then(URL.createObjectURL)).then(function (u) { i.src = u; }, function (e) { delete urls[k]; i.alt = why(e); i.parentNode.classList.add('off'); });
    });
  };
  P.thumb = function (x, i, label) {
    return '<li><button type="button" class="ph" data-ph="' + i + '" aria-label="' + esc('Open photo: ' + label + (x.c ? ', ' + x.c : '')) + '"><img data-k="' + esc(x.k) + '" alt=""></button>' + (x.c ? '<span>' + esc(x.c) + '</span>' : '') + '</li>';
  };

  // l = [{k, c, label}]; o.note(i, text) and o.remove(i) make it editable
  P.view = function (l, at, o) {
    P.css(); o = o || {}; var d = document.createElement('dialog'), n = 0, u = null, from = document.activeElement; d.className = 'phv'; d.setAttribute('aria-labelledby', 'phvT');
    d.innerHTML = '<div class="phv-h"><h2 id="phvT"></h2><button type="button" data-v="x">Close</button></div><div class="phv-p"><img alt=""><p role="status"></p></div>' +
      (o.note ? '<label for="phvN">Note on this photo</label><input id="phvN" type="text" maxlength="120" autocomplete="off" placeholder="Damp here, socket to move">' : '<p class="phv-c"></p>') +
      '<div class="phv-a">' + (l.length > 1 ? '<button type="button" data-v="p">Previous</button><button type="button" data-v="n">Next</button>' : '') + '<a data-v="s">Save a copy</a>' + (o.remove ? '<button type="button" data-v="r" class="del">Remove</button>' : '') + '</div>';
    document.body.appendChild(d); var q = function (s) { return d.querySelector(s); }, img = q('img'), msg = q('[role=status]'), inp = q('#phvN'), sv = q('a');
    function note() { if (inp && inp.value.trim() !== (l[at].c || '')) { l[at].c = inp.value.trim(); o.note(at, l[at].c); } }
    function show() {
      var x = l[at], me2 = ++n; q('h2').textContent = x.label + (l.length > 1 ? ' (' + (at + 1) + ' of ' + l.length + ')' : ''); img.hidden = sv.hidden = true; img.alt = x.c || x.label; msg.textContent = 'Loading…';
      if (inp) inp.value = x.c || ''; else q('.phv-c').textContent = x.c || '';
      bytes(x.k).then(function (b) { if (me2 !== n) return; if (u) URL.revokeObjectURL(u); u = URL.createObjectURL(b); img.src = sv.href = u; sv.download = x.label.replace(/[^\w -]+/g, '') + '.jpg'; img.hidden = sv.hidden = false; msg.textContent = ''; }, function (e) { if (me2 === n) msg.textContent = why(e); });
    }
    function step(k) { note(); at = (at + k + l.length) % l.length; show(); }
    d.onclick = function (e) {
      var b = e.target.closest('[data-v]'), v = b && b.dataset.v; if (v === 'x') d.close(); else if (v === 'p') step(-1); else if (v === 'n') step(1);
      else if (v === 'r') { var i = at; n++; at = -1; d.close(); o.remove(i); }
    };
    d.onkeydown = function (e) { if (e.target === inp) { if (e.key === 'Enter') d.close(); return; } if (l.length > 1 && e.key === 'ArrowLeft') step(-1); if (l.length > 1 && e.key === 'ArrowRight') step(1); };
    d.onclose = function () { if (at >= 0) note(); n++; if (u) URL.revokeObjectURL(u); d.remove(); if (o.closed) o.closed(); if (from && from.isConnected) from.focus({ preventScroll: true }); };
    d.showModal(); show();
  };
  P.css = function () {
    if (document.getElementById('ph-css')) return; var s = document.createElement('style'); s.id = 'ph-css';
    s.textContent = '.phs{list-style:none;margin:.6rem 0 0;padding:0;display:grid;gap:.6rem;grid-template-columns:repeat(auto-fill,minmax(6.5rem,1fr))}.phs li{min-width:0}.phs span{display:block;font-size:.8rem;line-height:1.35;color:#554d43;margin-top:.25rem;overflow-wrap:anywhere}' +
      '.ph{display:block;width:100%;aspect-ratio:1;padding:0;border:1px solid rgba(31,47,88,.25);border-radius:6px;overflow:hidden;background:#e6ded1;cursor:pointer}.ph img{display:block;width:100%;height:100%;object-fit:cover;font-size:.72rem;line-height:1.3;color:#17130f}.ph.off img{object-fit:contain;padding:.3rem;box-sizing:border-box}.ph:focus-visible{outline:3px solid #c49455;outline-offset:2px}' +
      '.phv{border:0;border-radius:8px;padding:1rem;margin:auto;width:calc(100% - 1.5rem);max-width:60rem;max-height:calc(100dvh - 1.5rem);box-sizing:border-box;background:#f7f3ec;color:#17130f;font-size:1rem}.phv::backdrop{background:rgba(23,19,15,.75)}.phv [hidden]{display:none!important}' +
      '.phv-h{display:flex;justify-content:space-between;align-items:center;gap:.8rem}.phv h2{font-size:1.05rem;font-weight:600;margin:0;min-width:0;overflow-wrap:anywhere}.phv-p{margin:.7rem 0;display:grid;place-items:center;min-height:12rem;background:#e6ded1;border-radius:6px}.phv-p img{display:block;max-width:100%;max-height:62dvh;border-radius:6px}.phv-p p{padding:0 1rem;text-align:center}.phv-p p:empty{display:none}.phv-c{overflow-wrap:anywhere}' +
      '.phv label{display:block;font-size:.85rem;font-weight:600;margin-bottom:.3rem}.phv input{width:100%;box-sizing:border-box;font:inherit;padding:.6rem .7rem;border:1px solid #b9ae9d;border-radius:6px;background:#fff}.phv-a{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.8rem}' +
      '.phv button,.phv a{font-family:inherit;font-size:.9rem;font-weight:600;line-height:1.4;padding:.6rem .9rem;min-height:44px;box-sizing:border-box;border:1.5px solid #1f2f58;border-radius:6px;background:#fff;color:#1f2f58;cursor:pointer;text-decoration:none}.phv .del{color:#9b3426;border-color:#9b3426}';
    document.head.appendChild(s);
  };
  window.RoomPhotos = P;
})();
