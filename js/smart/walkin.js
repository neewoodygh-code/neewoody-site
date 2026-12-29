/* © 2015–2026 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see https://neewoodygh.com/terms */
/* Smart Generator: Wardrobes and walk-ins (2026-12-23, owner: "like with kitchens, ability to select orientation at the
 * start. Built in, standalone, L, U, L with island (showcase island) as well as ability to add dresser integrations").
 *
 * A design is a room with RUNS (one per wall); a run is a line of BLOCKS:
 *   ward     one or more carcasses, built by the wardrobe engine (js/smart/engine.js, unchanged): { w, units, secs }
 *   corner   a carcass that goes on behind the run on the next wall (blind corner): { w, side: 'left'|'right', secs: [one] }
 *   dresser  drawers or a dressing table under a counter, a mirror over it, an optional bridge cabinet up to the wardrobe
 *            height: { w, d, h, style: 'drawers'|'vanity', cols, n, mirror, bridge, bdoors }
 *   filler   a strip in the line of the fronts: { w, wall: true (scribed to a wall) | false (in an inner corner) }
 *   gap      space left for a door, a window or a pillar: { w }
 * plus an optional showcase ISLAND.
 * A design with one ward block and nothing else gives exactly the wardrobe engine's parts, names included
 * (scripts/test-walkin.mjs proves it), so designs saved before this file existed cut the same.
 *
 * Runs: the back wall is listed left to right as you face it; side walls from the back corner outwards.
 * World frame for the 3D: x = left to right, y = floor up, z = towards the back wall (its face is at z = the back run's
 * depth), the same way round as the single wardrobe.
 * Positions first, as everywhere in the generator: the cut list is read off the placed parts.
 *
 * FIRST FIGURES, for the owner to correct: 80 corner filler (his kitchen rule), 500 open part of a corner, 30 wall filler
 * cut 20 wider, 900 walkway (his kitchen rule), dresser 850 high and 500 deep, dressing table 760 high, island 900 high.
 * Plain script: window.SmartWalkin (needs window.SmartEngine). */
(function (root) {
  'use strict';
  var E = root.SmartEngine;
  var STD = { cornerFill: 80, access: 500, fill: 30, scribe: 20, ceilGap: 50, walk: 900, over: 20, glass: 10 };
  var RUNNERS = [600, 550, 500, 450, 400, 350, 300, 250];
  var BOARD = [2440, 1220];
  var NONE = { t: 0, r: 0, b: 0, l: 0 }, ALL = { t: 1, r: 1, b: 1, l: 1 };

  // layouts: which walls carry a run. room = the walls meet, so corners and walkways matter
  var LAYOUTS = {
    builtin: { name: 'Built-in', walls: ['back'] },
    alone: { name: 'Standalone', walls: ['back'] },
    Lleft: { name: 'L, left', walls: ['back', 'left'], room: 1 },
    Lright: { name: 'L, right', walls: ['back', 'right'], room: 1 },
    U: { name: 'U', walls: ['back', 'left', 'right'], room: 1 },
    sides: { name: 'Two sides', walls: ['left', 'right'], room: 1 }
  };
  // what can go inside a section, in plain words; ih = the inside height
  var PRESETS = {
    long: ['Long hanging', function () { return [{ type: 'hanging', h: 0, n: 0 }]; }],
    double: ['Double hanging', function (ih) { return [{ type: 'hanging', h: 0, n: 0 }, { type: 'hanging', h: R(ih / 2), n: 0 }]; }],
    hangdraw: ['Hanging, drawers below', function () { return [{ type: 'hanging', h: 0, n: 0 }, { type: 'drawers', h: 600, n: 3 }]; }],
    hangshelf: ['Hanging, shelves below', function () { return [{ type: 'hanging', h: 0, n: 0 }, { type: 'shelves', h: 700, n: 1 }]; }],
    shelves: ['Shelves', function (ih) { return [{ type: 'shelves', h: 0, n: Math.max(3, R(ih / 350) - 1) }]; }],
    shelfdraw: ['Shelves, drawers below', function () { return [{ type: 'shelves', h: 0, n: 3 }, { type: 'drawers', h: 600, n: 3 }]; }],
    shoes: ['Shoe shelves', function (ih) { return [{ type: 'shelves', h: 0, n: Math.max(4, R(ih / 200) - 1) }]; }]
  };
  var CYCLE = ['long', 'shelfdraw', 'double', 'shelves', 'hangdraw', 'long', 'shoes', 'double'];

  function R(n) { return Math.round(n); }
  function num(v, d) { v = parseFloat(v); return isFinite(v) ? v : d; }
  function merge(a, b) {
    var o = {}, k; b = b || {};
    for (k in a) o[k] = a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? merge(a[k], b[k]) : (b[k] !== undefined ? b[k] : a[k]);
    for (k in b) if (!(k in a)) o[k] = b[k];
    return o;
  }

  /* ---------------- Sections: the page's short form -> the engine's ----------------
   * { door: 'none' | 'h1'..'h6' | 'sl', low: true = stops above the toe kick, zones: [{type, h, n}] } */
  function doorOf(s) {
    var c = String(s.door || 'none'), m = c.match(/^h(\d)/);
    return { on: c !== 'none', count: m ? +m[1] : 1, type: c === 'sl' ? 'sliding' : 'hinged', bottom: s.low ? 'panel' : 'full' };
  }
  function secOf(s, noDoor) {
    return { door: noDoor ? { on: false, count: 1, type: 'hinged', bottom: 'full' } : doorOf(s), zones: s.zones.map(function (z) {
      return { type: z.type, h: num(z.h, 0), shelves: z.type === 'shelves' ? num(z.n, 0) : 0, drawers: z.type === 'drawers' ? num(z.n, 0) : 0, front: z.front }; }) };
  }
  // spaces somebody has just chosen: drawers behind the door if there is one, otherwise showing in line with the fronts
  function fronted(zones, door) { zones.forEach(function (z) { if (z.type === 'drawers' && !z.front) z.front = door === 'none' ? 'over' : 'behind'; }); return zones; }
  // how far a run's fronts stand out from its carcasses
  function proud(run) {
    var p = 0;
    run.blocks.forEach(function (b) {
      (b.secs || []).forEach(function (s) {
        if (s.door === 'sl') p = Math.max(p, 36); else if (s.door !== 'none') p = Math.max(p, 18);
        if (s.zones.some(function (z) { return z.type === 'drawers' && z.n > 0 && z.front !== 'in'; })) p = Math.max(p, 18);
      });
    });
    return p;
  }
  function hasDoors(run) { return run.blocks.some(function (b) { return (b.secs || []).some(function (s) { return s.door !== 'none'; }); }); }
  function runLen(run) { return run.blocks.reduce(function (a, b) { return a + num(b.w, 0); }, 0); }

  /* ---------------- build(design): design = { h, d, ceil, room: {w, left, right}, runs, island, shop, bandOver } ---------------- */
  function build(D) {
    var s = merge(E.SHOP, D.shop || {}), t = s.thick, bt = s.backType === 'inset' ? 0 : s.backThick, H = num(D.h, 2100);
    var boxes = [], warn = [], fix = [], bought = [], blocks = [], room = D.room || {}, W = num(room.w, 0);
    var runs = (D.runs || []).filter(function (r) { return r.blocks.length; }), isl = D.island && D.island.on ? D.island : null;
    var by = {}; runs.forEach(function (r) { by[r.wall] = r; });
    var dep = function (r) { return num(r.d, num(D.d, 580)) + bt; };
    var out = function (r) { return r ? dep(r) + proud(r) : 0; };          // wall to the face of the fronts
    var backZ = by.back ? dep(by.back) : 0;
    var real = [];
    runs.forEach(function (r) { r.blocks.forEach(function (b) { if (b.kind !== 'filler' && b.kind !== 'gap') real.push(b); }); });
    var single = real.length === 1 && !isl && real[0].kind === 'ward', nLet = 0, nDr = 0, slideW = 0;

    // put a part (in the run's own frame) into the room
    function placer(run) {
      return function (b) {
        var q = {}, k; for (k in b) q[k] = b[k];
        q.out = run.wall === 'back' ? [0, 1] : [run.wall === 'left' ? 1 : -1, 0];   // which way it faces, for the 3D
        if (run.wall === 'back') { q.x = run._x + b.x; q.z = b.z; return q; }
        var dp = dep(run), al = num(run.at, 0) + (b.x);                    // along the wall, from the back corner
        q.w = b.d; q.d = b.w; q.z = backZ - al - b.w;
        q.x = run.wall === 'left' ? dp - b.z - b.d : W - dp + b.z;
        return q;
      };
    }
    function maker(place, x0, z0, nm, info) {
      return function (name, tag, kind, x, y, z, w, h, d, cut, band, note, cutSize) {
        var ext = { x: w, y: h, z: d }, c = cut ? (cutSize || [R(ext[cut[0]]), R(ext[cut[1]])]) : null;
        var b = { name: name + (nm ? ' (' + nm + ')' : ''), tag: tag, kind: kind || tag, x: x0 + x, y: y, z: z0 + z, w: w, h: h, d: d, cut: c, note: note || '', block: info.name };
        if (!cut) b.hardware = true;
        else b.band = band || E.edges({ name: name, tag: tag, a: c[0], b: c[1] }, s);
        boxes.push(place(b));
      };
    }

    runs.forEach(function (run) {
      run._x = num(run.at, 0);
      var place = placer(run), x = 0, dp = dep(run), rd = num(run.d, num(D.d, 580)), last = run.blocks.length - 1, tall = [];
      run.blocks.forEach(function (b, bi) {
        var w = num(b.w, 0), nm = '', info = { run: run, ri: D.runs.indexOf(run), bi: bi, kind: b.kind, name: '', x: x, w: w };
        if (b.kind === 'ward' || b.kind === 'corner') { info.name = b.name || (nLet < 26 ? String.fromCharCode(65 + nLet) : 'W' + (nLet + 1)); nLet++; }
        else if (b.kind === 'dresser') { nDr++; info.name = b.name || 'Dresser' + (nDr > 1 ? ' ' + nDr : ''); }
        else if (b.kind === 'filler') info.name = 'Fillers'; else info.name = 'Gap';
        nm = single ? '' : info.name;
        blocks.push(info);
        if (b.kind === 'ward' || b.kind === 'corner') {
          var isC = b.kind === 'corner', L = bi === 0 && !!run.endL, Rt = bi === last && !!run.endR, sh = merge(s, {});
          sh.end = merge(s.end, { type: (L || Rt) && !isC ? (s.end.type === 'none' ? 'flush' : s.end.type) : 'none', left: L, right: Rt });
          var secs = isC ? b.secs.slice(0, 1) : b.secs;
          if (isC && secs[0].zones.some(function (z) { return z.type === 'drawers' && z.n > 0; })) warn.push(info.name + ': drawers cannot open in a corner unit. Use hanging or shelves there.');
          var r = E.build({ w: w, h: H, d: rd, units: isC ? 1 : Math.max(1, num(b.units, 1)), sections: secs.map(function (q) { return secOf(q, isC); }), shop: sh });
          r.warnings.forEach(function (q) { warn.push((nm ? nm + ', ' : '') + q); });
          r.boxes.forEach(function (q) {
            var p = {}, k; for (k in q) p[k] = q[k];
            p.x += x; p.block = info.name;
            var m = String(q.name).match(/\(Sec (\d+)/); if (m) p.sec = +m[1];
            if (q.cut) p.band = E.edges({ name: q.name, tag: q.tag, a: q.cut[0], b: q.cut[1] }, sh);
            if (nm && q.cut) p.name = /\(Sec /.test(q.name) ? q.name.replace('(Sec ', '(' + nm + ', Sec ') : q.name + ' (' + nm + ')';
            boxes.push(place(p));
          });
          b.secs.forEach(function (q) { if (q.door === 'sl' && !isC) slideW += w / b.secs.length; });
          if (isC) corner(run, b, info, x, w, nm, place);
          tall.push([x, x + w]);
        } else if (b.kind === 'filler') {
          var put = maker(place, x, 0, '', info), dr = hasDoors(run), wall = b.wall !== false;
          put(wall ? 'Side Filler' : 'Corner Filler', 'panel', '', 0, 0, dr ? -18 : 0, w, H, t, ['y', 'x'], wall ? { t: 0, r: 1, b: 0, l: 0 } : { t: 0, r: 1, b: 0, l: 1 },
            wall ? 'shows ' + R(w) + '; cut ' + STD.scribe + ' wider, scribe it to the wall and trim' : 'closes the inner corner so doors and drawers clear the other run; screw a batten to the carcass side behind it',
            [R(H), R(w + (wall ? STD.scribe : 0))]);
          tall.push([x, x + w]);
        } else if (b.kind === 'dresser') {
          dresser(run, b, info, maker(place, x, 0, nm, info), w, dp, rd);
          if (num(b.bridge, 0) > 0) tall.push([x, x + w]);
        }
        x += w;
      });
      // up to the ceiling: a filler over everything that reaches the wardrobe height
      var gapH = num(D.ceil, 0);
      if (gapH > 0 && tall.length) {
        var segs = []; tall.forEach(function (q) { var l = segs[segs.length - 1]; if (l && Math.abs(l[1] - q[0]) < 1) l[1] = q[1]; else segs.push([q[0], q[1]]); });
        var dd = hasDoors(run), cut0 = 0, cut1 = 1e9;
        if (run.wall === 'back') {   // behind a side run it is never seen
          if (by.left) cut0 = out(by.left) - (dd ? 18 : 0) - run._x;
          if (by.right) cut1 = W - out(by.right) + (dd ? 18 : 0) - run._x;
        }
        var pf = maker(place, 0, 0, '', { name: 'Fillers' });
        segs.forEach(function (q) {
          var a = Math.max(q[0], cut0), e = Math.min(q[1], cut1), n = Math.ceil((e - a) / 2400);
          for (var i = 0; i < n; i++) pf('Ceiling Filler', 'panel', '', a + i * (e - a) / n, H, dd ? -18 : 0, (e - a) / n, gapH, t, ['x', 'y'], { t: 0, r: 1, b: 0, l: 0 },
            'cut ' + STD.scribe + ' taller than the ' + R(gapH) + ' gap: scribe the top to the ceiling, band the bottom edge only', [R((e - a) / n), R(gapH + STD.scribe)]);
        });
      }
    });

    // A corner unit runs on behind the neighbour: what shows is the part past the neighbour's fronts
    function corner(run, b, info, x, w, nm, place) {
      var left = b.side !== 'right', other = by[left ? 'left' : 'right'], door = b.secs[0].door !== 'none';
      var from = left ? run._x + x : W - (run._x + x + w);                 // this unit's start, from the wall it hides against
      var blind = (other ? out(other) : 0) + (door ? STD.cornerFill : 0) - from, open = w - blind;
      info.blind = R(blind); info.open = R(open);
      if (!other) { warn.push(info.name + ' is a corner unit but there is no run on the ' + (left ? 'left' : 'right') + ' wall.'); return; }
      if (open < 400) fix.push('Corner ' + info.name + ': only ' + R(open) + ' mm is left open to reach into it. Make it at least ' + R(blind + 400) + ' wide.');
      if (!door) return;
      var put = maker(place, x, 0, nm, info), ec = s.edgeClear, g = s.doorGap, y = b.secs[0].low ? s.sub.h + s.botGap : s.botGap, h = H - s.topGap - y;
      var m = String(b.secs[0].door).match(/^h(\d)/), n = Math.min(2, m ? +m[1] : 1);
      put('Blind Panel', 'panel', '', left ? ec : open + g / 2, y, -18, blind - ec - g / 2, h, 18, ['y', 'x'], ALL, 'fixed on the carcass front, over the part behind the other run (screw it on before the other run goes in)');
      var dw = Math.floor((open - ec - g / 2 - (n - 1) * g) / n), x0 = left ? blind + g / 2 : ec;
      for (var i = 0; i < n; i++) put('Door', 'door', 'door', x0 + i * (dw + g), y, -18, dw, h, 18, ['x', 'y'], ALL);
    }

    // A chest: sides to the floor, bottom between them on a set-back frame, two flat rails on top (the counter is screwed up
    // from below through them), thin back behind. fronts: overlay. z = 0 is the carcass front.
    function chest(put, o) {
      var sub = s.sub, tk = sub.h, set = sub.style === 'setback' ? sub.setback : 0, inL = o.w - 2 * t, cols = Math.max(1, o.cols), ow = (inL - (cols - 1) * t) / cols;
      put('Side Panel', 'carcass', '', o.x, 0, 0, t, o.H, o.D, ['y', 'z'], null, 'to the floor');
      put('Side Panel', 'carcass', '', o.x + o.w - t, 0, 0, t, o.H, o.D, ['y', 'z']);
      put('Bottom Panel', 'carcass', '', o.x + t, tk, 0, inL, t, o.D, ['x', 'z']);
      put('Top Rail', 'frame', '', o.x + t, o.H - t, 0, inL, t, 80, ['x', 'z'], { t: 0, r: 1, b: 0, l: 0 }, 'flat, between the sides; the top is screwed on from below through it');
      put('Top Rail', 'frame', '', o.x + t, o.H - t, o.D - 80, inL, t, 80, ['x', 'z'], { t: 0, r: 1, b: 0, l: 0 });
      for (var k = 1; k < cols; k++) put('Internal Divider', 'carcass', '', o.x + t + k * ow + (k - 1) * t, tk + t, 0, t, o.H - tk - 2 * t, o.D, ['y', 'z']);
      put('Back Panel (' + s.backThick + 'mm)', 'carcass', 'back', o.x, tk, o.D, o.w, o.H - tk, s.backThick, ['x', 'y'], NONE, 'nailed or screwed on from the back');
      put('Subframe Face Panel (Toe Kick)', 'frame', '', o.x + t, 0, set, inL, tk - sub.gap, t, ['x', 'y'], null, 'glued to the front rail');
      put('Subframe Front Rail', 'frame', '', o.x + t, 0, set + t, inL, tk, t, ['x', 'y']);
      put('Subframe Back Rail', 'frame', '', o.x + t, 0, o.D - t, inL, tk, t, ['x', 'y']);
      var mr = o.D - set - 3 * t, nm = Math.max(2, Math.ceil(inL / 350));
      for (var m = 0; m < nm; m++) put('Subframe Mid-Rail', 'frame', '', o.x + t + m * (inL - t) / (nm - 1), 0, set + 2 * t, t, tk, mr, ['z', 'y']);
      if (o.kind === 'shelves') {
        for (var c = 0; c < cols; c++) for (var i = 1; i <= o.n; i++)
          put('Shelf', 'shelf', '', o.x + t + c * (ow + t) + 1, tk + t + i * (o.H - tk - 2 * t) / (o.n + 1) - t / 2, 20, ow - 2, t, o.D - 20, ['x', 'z'], null, 'adjustable: cut the full opening width, trim when fitting', [R(ow), R(o.D - 20)]);
        return;
      }
      // drawers: fronts over the carcass face, a shallower one on top when there are three or more
      var n = Math.max(1, o.n), y0 = tk + s.botGap, tot = o.H - s.topGap - y0 - (n - 1) * s.doorGap, sh = [], sum = 0;
      for (var a = 0; a < n; a++) { sh.push(a === n - 1 && n > 2 ? .7 : 1); sum += sh[a]; }
      var fw = Math.floor((o.w - 2 * s.edgeClear - (cols - 1) * s.doorGap) / cols);
      for (var j = 0; j < cols; j++) {
        var y = y0;
        for (var q = 0; q < n; q++) {
          var fh = Math.floor(tot * sh[q] / sum), lo = Math.max(y, tk + t), hi = Math.min(y + fh, o.H - t);
          put('Drawer Front', 'drawer', 'front', o.x + s.edgeClear + j * (fw + s.doorGap), y, -18, fw, fh, 18, ['x', 'y'], ALL, 'over the carcass face');
          drawer(put, o.x + t + j * (ow + t), lo, ow, hi - lo, o.D, o.what);
          y += fh + s.doorGap;
        }
      }
    }
    // one drawer box in an opening ow wide and h high: base under, front and back full width, sides between
    function drawer(put, x, y, ow, h, depth, what) {
      var run = RUNNERS.filter(function (L) { return L <= depth - 10; })[0], bw = R(ow - s.runGap), bh = R(h - 30), bx = x + (ow - bw) / 2;
      if (!run) { warn.push(what + ': too shallow for drawer runners (shortest 250).'); return; }
      if (bh < 50) { warn.push(what + ': the drawers come out too shallow. Use fewer drawers or make it higher.'); return; }
      put('Drawer Base', 'drawer', '', bx, y + 6, 0, bw, t, run, ['x', 'z'], null, 'box outside size; ' + run + ' mm runners');
      put('Drawer Box Front/Back', 'drawer', '', bx, y + 6 + t, 0, bw, bh, t, ['x', 'y'], null, 'full box width');
      put('Drawer Box Front/Back', 'drawer', '', bx, y + 6 + t, run - t, bw, bh, t, ['x', 'y']);
      put('Drawer Box Side', 'drawer', '', bx, y + 6 + t, t, t, bh, run - 2 * t, ['z', 'y'], null, 'between the box front and back');
      put('Drawer Box Side', 'drawer', '', bx + bw - t, y + 6 + t, t, t, bh, run - 2 * t, ['z', 'y']);
    }

    function dresser(run, b, info, put0, w, dp, rd) {
      var vanity = b.style === 'vanity', dd = Math.min(num(b.d, 500), rd + bt), Hc = num(b.h, vanity ? 760 : 850), z0 = dp - dd, cH = Hc - t, cD = dd - s.backThick, br = num(b.bridge, 0);
      var put = function (name, tag, kind, x, y, z, a, h, d, cut, band, note, cs) { put0(name, tag, kind, x, y, z0 + z, a, h, d, cut, band, note, cs); };
      if (w < 400) { fix.push(info.name + ': make it at least 400 wide.'); return; }
      if (!vanity) chest(put, { x: 0, w: w, H: cH, D: cD, cols: num(b.cols, w > 900 ? 2 : 1), n: num(b.n, 3), kind: 'drawers', what: info.name });
      else {
        var two = w >= 1300, pw = Math.max(300, Math.min(num(b.pw, 400), two ? (w - 600) / 2 : w - 600 - t)), kx = two ? pw : t, kw = w - pw - kx;
        if (kw < 550) warn.push(info.name + ': only ' + R(kw) + ' mm of knee space. 600 or more is comfortable.');
        chest(put, { x: w - pw, w: pw, H: cH, D: cD, cols: 1, n: num(b.n, 3), kind: 'drawers', what: info.name });
        if (two) chest(put, { x: 0, w: pw, H: cH, D: cD, cols: 1, n: num(b.n, 3), kind: 'drawers', what: info.name });
        else put('Support Side Panel', 'carcass', '', 0, 0, 0, t, cH, dd, ['y', 'z'], null, 'carries the other end of the counter');
        // a shallow drawer over the knees, and a rail below it at the wall to keep the legs square
        put('Drawer Front', 'drawer', 'front', kx + s.edgeClear, cH - s.topGap - 110, -18, kw - 2 * s.edgeClear, 110, 18, ['x', 'y'], ALL, 'shallow drawer over the knee space');
        drawer(put, kx, cH - s.topGap - 110, kw, 110, cD, info.name);
        put('Knee Rail', 'frame', '', kx, cH - 260, dd - t, kw, 120, t, ['x', 'y'], { t: 0, r: 1, b: 0, l: 1 }, 'at the wall, screwed through both sides; screw it to the wall too');
      }
      put('Counter Top', 'panel', '', 0, cH, -18 - 2, w, t, dd + 20, ['x', 'z'], null, 'covers the drawer fronts; screwed from below, no screws on show');
      var topY = br > 0 ? H - br : Math.min(H, Hc + num(b.mirrorH, 1100));
      if (br > 0 && H - br - Hc < 500) warn.push(info.name + ': only ' + R(H - br - Hc) + ' mm between the counter and the cabinet above. Make the cabinet lower or leave it out.');
      if (b.mirror !== false && topY - Hc > 200) {
        var np = w > BOARD[1] && topY - Hc > BOARD[1] ? Math.ceil(w / BOARD[1]) : 1;   // too big for one board: join it behind the mirror
        for (var mp = 0; mp < np; mp++) put('Mirror Backing', 'panel', '', mp * w / np, Hc, dd - t, w / np, topY - Hc, t, ['x', 'y'], ALL, 'stands on the counter, screwed to the wall; the mirror is glued to it' + (np > 1 ? ' and hides the join' : ''));
        put('Mirror', 'hw', 'hw', 20, Hc + 20, dd - t - 5, w - 40, topY - Hc - 40, 5, null);
        bought.push('Mirror ' + R(w - 40) + ' × ' + R(topY - Hc - 40) + ' mm, polished edges');
      }
      if (br > 0) {
        var D2 = dp - s.backThick, by0 = H - br, bays = w > 1000 ? 2 : 1, inL = w - 2 * t, ow = (inL - (bays - 1) * t) / bays, p = put0;
        p('Bridge Side Panel', 'carcass', '', 0, by0, 0, t, br, D2, ['y', 'z'], null, 'screwed through into the wardrobe beside it');
        p('Bridge Side Panel', 'carcass', '', w - t, by0, 0, t, br, D2, ['y', 'z']);
        p('Bridge Top Panel', 'carcass', '', t, H - t, 0, inL, t, D2, ['x', 'z']);
        p('Bridge Bottom Panel', 'carcass', '', t, by0, 0, inL, t, D2, ['x', 'z']);
        if (bays > 1) p('Internal Divider, bridge', 'carcass', '', t + ow, by0 + t, 0, t, br - 2 * t, D2, ['y', 'z']);
        p('Back Panel, bridge (' + s.backThick + 'mm)', 'carcass', 'back', 0, by0, D2, w, br, s.backThick, ['x', 'y'], NONE, 'nailed or screwed on from the back');
        for (var i = 0; i < bays; i++) p('Bridge Wall Rail', 'frame', '', t + i * (ow + t), H - t - 80, D2 - t, ow, 80, t, ['x', 'y'], { t: 0, r: 1, b: 0, l: 0 }, 'inside at the back, under the top: screw through it into the wall');
        if (b.bdoors) {
          var nd = bays * (ow > 600 ? 2 : 1), fw = Math.floor((w - 2 * s.edgeClear - (nd - 1) * s.doorGap) / nd);
          for (var j = 0; j < nd; j++) p('Door, bridge', 'door', 'door', s.edgeClear + j * (fw + s.doorGap), by0 + s.botGap, -18, fw, br - s.botGap - s.topGap, 18, ['x', 'y'], ALL);
        }
        var L = run.blocks[info.bi - 1], Rb = run.blocks[info.bi + 1];
        if (!(L && L.kind !== 'gap' && L.kind !== 'dresser') || !(Rb && Rb.kind !== 'gap' && Rb.kind !== 'dresser')) warn.push(info.name + ': the cabinet above has no wardrobe on one side to screw into. Fix its wall rails well, or put the dresser between two wardrobes.');
      }
    }

    // The showcase island: a chest with a glass top so the top drawers are the display, shelves or drawers behind
    if (isl) (function () {
      var glass = isl.top !== 'board', ov = glass ? 0 : STD.over, topT = glass ? STD.glass : t, iw = num(isl.w, 1200), id = num(isl.d, 700), h = num(isl.h, 900), bH = h - topT;
      var fw = isl.turn ? id : iw, fd = isl.turn ? iw : id;                // footprint across the room, and out from the back wall
      var lf = by.left ? out(by.left) : 0, rf = W - (by.right ? out(by.right) : 0), bf = by.back ? out(by.back) : 0;
      var len = Math.max(by.left ? num(room.left, 0) : 0, by.right ? num(room.right, 0) : 0);
      var px = isl.x === '' || isl.x == null ? R((lf + rf - fw) / 2) : num(isl.x, 0);
      var pz = isl.z === '' || isl.z == null ? R(bf + Math.max(STD.walk, (len - bf - fd) / 2)) : num(isl.z, 0);
      var info = { ri: -1, bi: 0, kind: 'island', name: 'Island', foot: [px, pz, fw, fd] }; blocks.push(info);
      var place = function (b) {
        var q = {}, k; for (k in b) q[k] = b[k];
        var f = /, back side/.test(b.name) ? -1 : 1; q.out = isl.turn ? [-f, 0] : [0, f];
        if (!isl.turn) { q.x = px + b.x; q.z = backZ - pz - fd + b.z; }
        else { q.x = px + b.z; q.z = backZ - pz - fd + b.x; q.w = b.d; q.d = b.w; }
        return q;
      };
      var put = maker(place, ov, ov, 'Island', info), bw = iw - 2 * ov, bd = id - 2 * ov, L = bw - 2 * t, th = s.backThick;
      var mode = isl.back || 'shelves', cols = num(isl.cols, L > 900 ? 2 : 1), n = num(isl.n, 3);
      var room2 = mode === 'none' ? bd - 18 - th - t : bd - 18 - 2 * th - (mode === 'drawers' ? 18 : 0);
      var D2 = mode === 'none' ? 0 : mode === 'drawers' ? R(room2 / 2) : Math.max(250, Math.min(320, R(room2 / 2))), D1 = room2 - D2;
      if (D1 < 260 || (mode === 'drawers' && D2 < 260)) { fix.push('Island: ' + id + ' deep is too shallow for ' + (mode === 'none' ? 'drawers' : 'both sides') + '. Make it deeper or use one side only.'); return; }
      var A = function (name, tag, kind, x, y, z, w, hh, d, cut, band, note, cs) { put(name, tag, kind, x, y, 18 + z, w, hh, d, cut, band, note, cs); };
      var B = function (name, tag, kind, x, y, z, w, hh, d, cut, band, note, cs) { put(name + ', back side', tag, kind, bw - x - w, y, bd - (mode === 'drawers' ? 18 : 0) - z - d, w, hh, d, cut, band, note, cs); };
      chest(A, { x: t, w: L, H: bH, D: D1, cols: cols, n: n, kind: 'drawers', what: 'Island' });
      if (mode !== 'none') chest(B, { x: t, w: L, H: bH, D: D2, cols: cols, n: mode === 'drawers' ? n : num(isl.nb, 2), kind: mode, what: 'Island, back side' });
      else put('Rear Board', 'panel', '', t, 0, bd - t, L, bH, t, ['x', 'y'], ALL, 'finished back of the island');
      put('Applied End Panel', 'panel', '', 0, 0, 0, t, bH, bd, ['y', 'z'], ALL, 'covers the end of the island, fronts included');
      put('Applied End Panel', 'panel', '', bw - t, 0, 0, t, bH, bd, ['y', 'z'], ALL);
      if (glass) {
        put('Glass top', 'contents', 'contents', 0, bH, 0, bw, topT, bd, null);
        bought.push('Toughened glass top ' + R(bw) + ' × ' + R(bd) + ' × ' + STD.glass + ' mm, polished edges (island)');
        bought.push('Velvet or felt inserts for the top drawers (island)');
      } else put('Top Board', 'panel', '', -ov, bH, -ov, iw, t, id, ['x', 'z'], ALL, STD.over + ' over the body all round; screwed from below');
      // walkways round it
      var gaps = [['left', px - lf], ['right', rf - px - fw], ['back', pz - bf]];
      if (len) gaps.push(['front', len - pz - fd]);
      gaps.forEach(function (g) {
        if (g[1] < 0) fix.push('The island runs into the ' + g[0] + (g[0] === 'front' ? ' of the room' : ' side') + ' by ' + R(-g[1]) + ' mm.');
        else if (g[1] < STD.walk) (g[0] === 'front' ? warn : fix).push('Only ' + R(g[1]) + ' mm to walk at the ' + g[0] + ' of the island. Leave at least ' + STD.walk + '.');
      });
      info.gaps = gaps;
    })();

    // ---- the room: do the runs fit, can you walk between them ----
    var L0 = { back: W, left: num(room.left, 0), right: num(room.right, 0) };
    runs.forEach(function (r) {
      var len = L0[r.wall], used = num(r.at, 0) + runLen(r) + (r.endR ? s.end.thick : 0);
      if (len && used > len + .5) fix.push('The ' + r.wall + ' run is ' + R(used - len) + ' mm longer than its wall (' + R(used) + ' on ' + R(len) + ').');
      if (r.wall !== 'back') return;                       // a back run that goes into a corner needs a corner unit there
      [['left', by.left ? dep(by.left) - num(r.at, 0) : 0, r.blocks[0]], ['right', by.right ? num(r.at, 0) + runLen(r) - (W - dep(by.right)) : 0, r.blocks[r.blocks.length - 1]]].forEach(function (q) {
        if (q[1] > .5 && q[2].kind !== 'corner') fix.push('The back run goes ' + R(q[1]) + ' mm behind the ' + q[0] + ' run. Shorten it, or make the unit at that end a corner unit.');
      });
    });
    if (LAYOUTS[D.layout] && LAYOUTS[D.layout].room && !isl) {
      var a = by.left ? out(by.left) : 0, c = by.right ? out(by.right) : 0, clear = W - a - c, dr = runs.some(hasDoors);
      if (clear < STD.walk) fix.push('Only ' + R(clear) + ' mm to walk ' + (a && c ? 'between the two sides' : 'beside the run') + '. Leave at least ' + STD.walk + '.');
      else if (a && c && dr && clear < 1100 && !runs.some(function (r) { return r.blocks.some(function (b) { return (b.secs || []).some(function (q) { return q.door === 'sl'; }); }); }))
        warn.push(R(clear) + ' mm between the two sides: hinged doors will swing into the walkway. Open fronts or sliding doors suit it better.');
    }
    // ---- one-off practical checks ----
    var dMin = 1e9; runs.forEach(function (r) { if (r.blocks.some(function (b) { return (b.secs || []).some(function (q) { return q.zones.some(function (z) { return z.type === 'hanging'; }); }); })) dMin = Math.min(dMin, num(r.d, num(D.d, 580))); });
    if (dMin < 530) warn.push('Clothes on hangers need about 550 of depth; this is ' + dMin + '. Use a pull-out rail across the depth, or make it deeper.');
    if (num(D.ceil, 0) > 0 && runs.length && s.sub.mode !== 'separate') {
      var rdm = Math.max.apply(null, runs.map(function (r) { return num(r.d, num(D.d, 580)); })), diag = Math.sqrt(H * H + rdm * rdm);
      if (diag > H + num(D.ceil, 0)) warn.push('A carcass this tall and deep cannot be tilted up under this ceiling (it needs ' + R(diag) + ' mm). Build it standing, or use a separate plinth.');
    }
    var parts = cutList(boxes, D.bandOver), seen = {};
    parts.forEach(function (p) {
      var lo = Math.max(p.a, p.b), sh = Math.min(p.a, p.b), k = p.name.replace(/ \([^()]*\)$/, '');
      if ((lo > BOARD[0] || sh > BOARD[1]) && !seen[k]) { seen[k] = 1; warn.push(k + ' is ' + lo + ' × ' + sh + ', bigger than a ' + BOARD[0] + ' × ' + BOARD[1] + ' board. ' + (lo > BOARD[0] && H > BOARD[0] ? 'Lower the wardrobe or it has to be joined.' : 'Use more carcasses, or it has to be joined.')); }
    });
    runs.forEach(function (r) { delete r._x; });
    var uniq = function (v, i, l) { return l.indexOf(v) === i; };
    return { boxes: boxes, parts: parts, clashes: E.clashes(boxes), warnings: warn.filter(uniq), fix: fix.filter(uniq), bought: bought, blocks: blocks, single: single, slideW: R(slideW), backZ: backZ };
  }

  // One row per part name, size and banding. bandOver: marks carried over from an old cutlist, by tag and size.
  function cutList(boxes, over) {
    var rows = {}, out = [];
    boxes.forEach(function (b) {
      if (!b.cut) return;
      var key = b.name + '|' + b.cut[0] + 'x' + b.cut[1];
      if (!rows[key]) {
        var o = over && over[b.tag + '_' + b.cut[0] + 'x' + b.cut[1]];
        rows[key] = { name: b.name, tag: b.tag, a: b.cut[0], b: b.cut[1], qty: 0, note: b.note, block: b.block, sec: b.sec || 0, band: o || b.band };
        out.push(rows[key]);
      }
      rows[key].qty++;
      if (!rows[key].note && b.note) rows[key].note = b.note;
    });
    return out;
  }

  // boxes in the shape js/cutlist-3d.js draws, and where to look from: the open side of the room, from higher up
  function viewer(r) {
    var rows = {}; r.parts.forEach(function (p) { rows[p.name + '|' + p.a + 'x' + p.b] = p; });
    return r.boxes.map(function (b) {
      var p = b.cut && rows[b.name + '|' + b.cut[0] + 'x' + b.cut[1]];
      return { x: b.x, y: b.y, z: b.z, w: b.w, h: b.h, d: b.d, tag: b.tag, kind: b.kind, name: b.name, out: b.out, block: b.block, sec: b.sec, p: p ? { name: p.name, w: p.a, d: p.b, qty: p.qty } : null };
    });
  }
  var VIEW = { Lleft: [.6, .75, .9], Lright: [-.6, .75, .9], U: [.12, 1, 1], sides: [.12, 1, 1] };

  /* ---------------- plan(setup): the answers on the Setup tab -> runs ----------------
   * setup: { layout, walls: {back, left, right}, h, d, ceil: true = h is the ceiling, fronts: 'hinged'|'sliding'|'open',
   *          corner: 'use'|'close', dresser: {on, wall, w, style, mirror, bridge}, island: {on, ...} } */
  function plan(su, shop) {
    var LY = LAYOUTS[su.layout], s = merge(E.SHOP, shop || {}), t = s.thick, bt = s.backType === 'inset' ? 0 : s.backThick;
    var d = num(su.d, 580), dp = d + bt, W = num(su.walls.back, 0), H = heightOf(su), open = su.fronts === 'open', slide = su.fronts === 'sliding';
    var DT = open ? 0 : slide ? 36 : 18, ih = H - s.sub.h - 2 * t, cyc = 0;
    var has = function (w) { return LY.walls.indexOf(w) >= 0; }, use = su.corner !== 'close', CF = STD.cornerFill;
    function sec(w) {
      var dk = open ? 'none' : slide ? 'sl' : w > 620 ? 'h2' : 'h1'; return { door: dk, zones: fronted(PRESETS[CYCLE[cyc++ % CYCLE.length]][1](ih), dk) };
    }
    function secs(w, units) {
      var per = Math.max(1, slide ? R(w / units / 900) : R(w / units / 550)), l = [], ow = w / units / per;
      for (var i = 0; i < units * per; i++) l.push(sec(ow)); return l;
    }
    function wards(L, whole) {
      L = Math.floor(L); if (L < 300) return L >= 20 ? [{ kind: 'filler', w: L, wall: true }] : [];
      if (whole) { var u = Math.min(4, Math.ceil(L / 1200)); return [{ kind: 'ward', w: L, units: u, secs: secs(L, u) }]; }
      var n = Math.ceil(L / 1100), base = Math.floor(L / n), o = [];
      for (var i = 0; i < n; i++) { var w = i === n - 1 ? L - base * (n - 1) : base; o.push({ kind: 'ward', w: w, units: 1, secs: secs(w, 1) }); }
      return o;
    }
    var dr = su.dresser || {}, drWall = LY.walls.indexOf(dr.wall) >= 0 ? dr.wall : LY.walls[0];
    function fill(wall, L, whole) {
      if (!dr.on || wall !== drWall) return wards(L, whole);
      var w = Math.min(num(dr.w, 1000), L), rest = L - w, b = dresserBlock(su, w, d);
      if (rest < 300) { b.w = Math.floor(L); b.bridge = 0; return [b]; }
      if (rest < 800) { b.bridge = 0; return wards(rest).concat([b]); }
      return wards(Math.floor(rest / 2)).concat([b], wards(Math.ceil(rest / 2)));
    }
    var runs = [];
    if (has('back')) {
      var a = 0, z = W, pre = [], post = [], alone = su.layout === 'alone', ends = alone && su.ends !== false;
      function side(wall, list) {                         // what the back run meets at this end; returns how much it uses
        if (alone) return ends ? s.end.thick : 0;
        if (!has(wall)) { list.push({ kind: 'filler', w: STD.fill, wall: true }); return 0; }
        if (use) {
          var gap = 10, w = dp + DT + (open ? 0 : CF) + STD.access - gap;
          list.push({ kind: 'corner', w: w, side: wall, secs: [{ door: open ? 'none' : 'h1', zones: PRESETS.double[1](ih) }] });
          return gap;
        }
        var f = Math.max(18, DT); list.push({ kind: 'filler', w: f + CF, wall: false }); return dp;
      }
      a = side('left', pre); z = W - side('right', post);
      var usedW = pre.concat(post).reduce(function (q, b) { return q + b.w; }, 0);
      runs.push({ wall: 'back', at: a, d: d, endL: ends, endR: ends, blocks: pre.concat(fill('back', z - a - usedW, !LY.room), post) });
    }
    ['left', 'right'].forEach(function (w) {
      if (!has(w)) return;
      var L = num(su.walls[w], 0), at = 0, pre = [], end = !open;
      if (has('back')) { var cf = !open || !use; at = dp + (cf ? Math.max(18, DT) : 0); if (cf) pre.push({ kind: 'filler', w: CF, wall: false }); }
      else pre.push({ kind: 'filler', w: STD.fill, wall: true });
      var used = at + pre.reduce(function (q, b) { return q + b.w; }, 0) + (end ? s.end.thick : 0);
      runs.push({ wall: w, at: at, d: d, endL: false, endR: end, blocks: pre.concat(fill(w, L - used, false)) });
    });
    return runs;
  }
  function dresserBlock(su, w, d) {
    var dr = su.dresser || {}, v = dr.style === 'vanity';
    return { kind: 'dresser', w: Math.floor(w), d: Math.min(500, d), h: v ? 760 : 850, style: v ? 'vanity' : 'drawers', cols: w > 900 ? 2 : 1, n: 3, mirror: dr.mirror !== false, bridge: dr.bridge === false ? 0 : 400, bdoors: su.fronts !== 'open' };
  }
  function heightOf(su) { return su.ceil ? num(su.h, 2400) - STD.ceilGap : num(su.h, 2400); }
  // is there enough on the Setup tab to build? -> list of plain sentences
  function setupErrors(su) {
    var LY = LAYOUTS[su.layout], e = [], nm = { back: LY && LY.room ? 'back wall' : 'width', left: 'left wall', right: 'right wall' };
    if (!LY) return ['Choose a layout.'];
    var need = LY.walls.slice(); if (need.indexOf('back') < 0) need.unshift('back');
    need.forEach(function (w) {
      var v = num(su.walls[w], 0), min = LY.room ? (w === 'back' ? 1500 : 1000) : 400;
      if (!v) e.push('Enter the ' + (su.layout === 'sides' && w === 'back' ? 'width between the side walls' : nm[w]) + '.');
      else if (v < min) e.push('The ' + nm[w] + ' should be at least ' + min + ' mm for this layout.');
      else if (v > 12000) e.push('The ' + nm[w] + ' is too long: 12000 mm at most.');
    });
    var h = num(su.h, 0), d = num(su.d, 0);
    if (!(h >= 1000 && h <= 3400)) e.push('The height should be between 1000 and 3400 mm.');
    if (!(d >= 300 && d <= 900)) e.push('The depth should be between 300 and 900 mm.');
    if (su.layout === 'U' && num(su.walls.back, 0) && num(su.walls.back, 0) < 2 * d + 36 + STD.walk) e.push('A U needs a back wall of at least ' + (2 * d + 36 + STD.walk) + ' mm at this depth, to leave ' + STD.walk + ' mm to walk in.');
    return e;
  }

  // An old cutlist ({ S, ebState }, saved in saved_cutlists or a .nwd.json file) -> a design plus the settings it was made with
  function fromCutlist(cfg) {
    var S = cfg.S || {}, end = S.spType && S.spType !== 'none', eT = num(S.spThick, 18), L = end && num(S.spL, 1) > 0, Rt = end && num(S.spR, 1) > 0, w = num(S.w, 2400);
    var secs = (S.secs || []).map(function (q) {
      var dr = q.door || {};
      return { door: !dr.on ? 'none' : dr.type === 'sliding' ? 'sl' : 'h' + Math.max(1, Math.min(6, num(dr.count, 1))), low: dr.bottom === 'panel',
        zones: q.zones.map(function (z) { return { type: z.type, h: num(z.h, 0), n: num(z.type === 'drawers' ? z.drawers : z.type === 'shelves' ? z.shelves : 0, 0) }; }) };
    });
    var band = {}, eb = cfg.ebState || {}, any = false;
    Object.keys(eb).forEach(function (k) { var e = eb[k] || {}; band[k] = { t: num(e.t, 0), r: num(e.r, 0), b: num(e.b, 0), l: num(e.l, 0), gflip: !!e.gflip }; any = true; });
    var mode = S.sfMode === 'separate' ? 'separate' : 'built';
    return {
      design: { setup: { layout: 'alone', walls: { back: w + (L ? eT : 0) + (Rt ? eT : 0), left: '', right: '' }, h: num(S.h, 2100), d: num(S.d, 580), ceil: false,
        fronts: secs.some(function (q) { return q.door !== 'none'; }) ? 'hinged' : 'open', corner: 'use', ends: L || Rt, dresser: { on: false }, island: { on: false } },
        runs: [{ wall: 'back', at: L ? eT : 0, d: num(S.d, 580), endL: L, endR: Rt, blocks: [{ kind: 'ward', w: w, units: num(S.modUnits, 1), secs: secs }] }], island: { on: false }, edited: true, bandOver: any ? band : null },
      cons: { 'c-thick': S.thick, 'c-back': S.backType, 'c-bthick': S.backThick, 'c-groove': S.groove, 'c-edge': S.overlay, 'c-dgap': S.dgap, 'c-run': S.runGap, 'c-tkh': S.tkH,
        'c-tks': S.tkStyle === 'flush' ? 0 : S.tkSetback, 'c-sub': mode, 'c-clear': S.clear, 'c-topg': S.topgap, 'c-botg': S.botgap, 'c-doorth': S.doorThick,
        'c-chset': S.chSet, 'c-chgap': S.chGap, 'c-chover': S.chOver, 'c-chfg': S.chFGap, 'c-tkth': S.tkThick, 'c-tkgap': S.tkGap, 'c-mid': S.tkMrMode === 'manual' ? S.tkMrQty : '',
        'c-end': S.spType === 'none' ? 'flush' : S.spType, 'c-eth': S.spThick, 'c-exh': S.spEH, 'c-exd': S.spED, 'c-scr': S.spSW, 'c-pel': S.pelEn ? S.pelH : 0 }
    };
  }

  var api = { fronted: fronted, STD: STD, LAYOUTS: LAYOUTS, PRESETS: PRESETS, VIEW: VIEW, build: build, viewer: viewer, plan: plan, setupErrors: setupErrors, heightOf: heightOf, dresserBlock: dresserBlock, fromCutlist: fromCutlist, doorOf: doorOf, runLen: runLen };
  root.SmartWalkin = api;
})(typeof window !== 'undefined' ? window : this);
