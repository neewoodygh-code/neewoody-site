/* Millimetres or centimetres, one switch for every size box (2026-12-23, owner: "in any tool, we should be able to
 * switch from mm to cm"). © Neewoody Custom Woodwork. All rights reserved.
 *
 * The tools keep working in millimetres. In cm, a size box SHOWS centimetres, but its .value still reads and writes
 * millimetres to every script (the property is wrapped on the box itself), so no tool can mix the two up.
 *   SizeUnits.init({ root, size: function (input) -> false | true | 'list' | 'zones', change: function () })
 *   SizeUnits.control(el)   the mm | cm switch       .unit()  'mm' | 'cm'      .n(mm)  the number to show
 *   .t(text)   sizes written "… mm" in a sentence, in the chosen unit (under 50 mm stays in mm: gaps, boards)
 *   .lab(text) a label with (mm) in it
 * Boxes added later (redrawn lists) are picked up by themselves. The choice is kept on the device (nwd-units). */
(function (root) {
  var KEY = 'nwd-units', unit = 'mm', opts = [], own = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value'), ctls = [];
  try { unit = localStorage.getItem(KEY) === 'cm' ? 'cm' : 'mm'; } catch (e) {}
  function r(v, d) { var k = Math.pow(10, d); return Math.round(v * k + 1e-7) / k; }
  function show(v) { return unit === 'cm' ? r(v / 10, 2) : v; }
  function back(v) { return unit === 'cm' ? r(v * 10, 1) : v; }
  function each(s, f) { return String(s).replace(/\d+(?:\.\d+)?/g, function (m) { return f(+m); }); }
  // a tall unit's insides ("drawer 300 x2, cubby 400 2x3, shelves 4 h300 at 300 600"): only the sizes change, never the counts
  function zones(s, f) {
    return String(s).split(/([,|])/).map(function (tok) {
      if (/^\s*shel/i.test(tok)) {
        var p = tok.split(/(\bat\b)/i);
        return p[0].replace(/(h\s*)(\d+(?:\.\d+)?)/i, function (m, a, b) { return a + f(+b); }) + (p[1] || '') + (p[2] ? each(p[2], f) : '');
      }
      return tok.replace(/^(\s*[a-z]+\s*)(\d+(?:\.\d+)?)(?![\d.]*x)/i, function (m, a, b) { return a + f(+b); });
    }).join('');
  }
  function conv(v, kind, f) {
    if (v === '' || v == null) return '';
    if (kind === 'zones') return zones(v, f); if (kind === 'list') return each(v, f);
    return isFinite(v) ? String(f(+v)) : String(v);
  }
  function attrs(el) {
    if (el._su !== true) return;
    ['min', 'max', 'placeholder'].forEach(function (a) {
      var k = '_su_' + a; if (el[k] === undefined) el[k] = el.getAttribute(a);
      if (el[k] != null && el[k] !== '') el.setAttribute(a, each(el[k], show));
    });
    if (el._su_im === undefined) el._su_im = el.getAttribute('inputmode');
    if (unit === 'cm') { el.setAttribute('inputmode', 'decimal'); el.setAttribute('step', 'any'); }
    else { el.removeAttribute('step'); if (el._su_im) el.setAttribute('inputmode', el._su_im); }
  }
  function words(node) {   // the box's label, or a marked line (data-units)
    [].forEach.call(node.childNodes, function (t) {
      if (t.nodeType !== 3 || !/\bmm\b/.test(t._su || t.data)) return;
      if (!t._su) t._su = t.data;
      var d = unit === 'cm' ? (/\d\s*mm\b/.test(t._su) ? api.t(t._su) : api.lab(t._su)) : t._su; if (t.data !== d) t.data = d;
    });
  }
  function labels(el) { [].forEach.call(el.labels || [], words); }
  function adopt(el, kind) {
    var mm = own.get.call(el); el._su = kind;
    Object.defineProperty(el, 'value', { configurable: true,
      get: function () { return conv(own.get.call(el), kind, back); },
      set: function (v) { own.set.call(el, conv(v, kind, show)); } });
    if (unit === 'cm') { el.value = mm; attrs(el); labels(el); }
  }
  function scan(o, node) {
    if (node.nodeType !== 1) return;
    [].forEach.call(node.tagName === 'INPUT' ? [node] : node.querySelectorAll('input'), function (el) {
      if (el._su || !/^(number|text)$/.test(el.type)) return;
      var k = o.size(el); if (k) adopt(el, k);
    });
    if (unit === 'cm') [].forEach.call(node.querySelectorAll('[data-units]'), words);
  }
  function boxes(o) { return [].filter.call(o.root.querySelectorAll('input'), function (el) { return el._su; }); }
  function set(u) {
    u = u === 'cm' ? 'cm' : 'mm'; if (u === unit) return;
    var was = opts.map(function (o) { return boxes(o).map(function (el) { return [el, el.value]; }); });
    unit = u; try { localStorage.setItem(KEY, u); } catch (e) {}
    was.forEach(function (l) { l.forEach(function (q) { q[0].value = q[1]; attrs(q[0]); labels(q[0]); }); });
    opts.forEach(function (o) { [].forEach.call(o.root.querySelectorAll('[data-units]'), words); if (o.change) o.change(); });
    paint();
  }
  function paint() {
    document.body.setAttribute('data-sizes', unit);
    ctls.forEach(function (c) { [].forEach.call(c.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.u === unit)); }); });
  }
  var NUM = '\\d+(?:\\.\\d+)?', RUN = new RegExp('(' + NUM + '(?:(?: × | x | · | to | and )' + NUM + ')*)( ?)mm\\b', 'g');
  var api = {
    unit: function () { return unit; }, set: set,
    n: function (v) { return unit === 'cm' ? r(v / 10, 1) : Math.round(v); },
    t: function (s) {
      if (unit !== 'cm' || s == null) return s;
      return String(s).replace(RUN, function (m, l, sp) { return l.match(/\d+(?:\.\d+)?/g).every(function (v) { return +v < 50; }) ? m : each(l, show) + sp + 'cm'; });
    },
    lab: function (s) { return unit === 'cm' ? String(s).replace(/\bmm\b/g, 'cm') : s; },
    init: function (o) {
      opts.push(o); scan(o, o.root); document.body.setAttribute('data-sizes', unit);
      new MutationObserver(function (l) { l.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { if (n.isConnected) scan(o, n); }); }); }).observe(o.root, { childList: true, subtree: true });
    },
    control: function (el) {
      if (!document.getElementById('su-css')) {
        var st = document.createElement('style'); st.id = 'su-css';
        st.textContent = '.su-u{display:inline-flex;align-items:center;gap:.6rem;font:500 var(--t-small,.95rem) var(--sans,sans-serif);color:var(--stone,#554d43)}.su-u>span:last-child{display:inline-flex;border:1px solid var(--hair,#d9d0c2);border-radius:8px;overflow:hidden;background:#fff}' +
          '.su-u button{font:inherit;color:var(--espresso,#17130f);background:none;border:0;padding:.55rem 1rem;min-width:3.2rem;cursor:pointer}.su-u button+button{border-left:1px solid var(--hair,#d9d0c2)}.su-u button[aria-pressed="true"]{background:var(--navy,#17130f);color:#fff}.su-u button:focus-visible{outline:2px solid var(--brass,#c49455);outline-offset:-3px}@media print{.su-u{display:none}}';
        document.head.appendChild(st);
      }
      el.classList.add('su-u'); el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Sizes in');
      el.innerHTML = '<span aria-hidden="true">Sizes in</span><span><button type="button" data-u="mm" aria-label="Millimetres">mm</button><button type="button" data-u="cm" aria-label="Centimetres">cm</button></span>';
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-u]'); if (b) set(b.dataset.u); });
      ctls.push(el); paint();
    }
  };
  root.SizeUnits = api;
})(window);
