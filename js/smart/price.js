/* © 2015–2026 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see https://neewoodygh.com/terms */
/* Materials price for a wardrobe's parts (owner's prices, 2026-11-20). Used by the homeowner planner
 * (src/pages/wardrobe-planner.astro), the cutlist (cutlist.html) and anything else that has a parts list.
 * "The more you build the more price shows": every part, edge, screw and handle is counted from the parts.
 *
 * WardrobePrice.materials(parts, opt) with parts = [{name, tag, L, W, qty, eb:{t,r,b,l}}] (L = the longer size,
 * along the grain; eb = edge banding, l/r the long edges, 2 = doubled; dbl = doubled part: cut as 2 singles, 36 mm band) and opt = {doorHandle: 0|30|60|100, drawerHandle: 0|30|60|100}.
 * opt also takes railRuns (hanging rail lengths, mm) and slidingWidth (mm of sliding doors).
 * Returns {lines:[{item, qty, cost, note, group, name, unit}] (group/name/unit feed Job Pricing, js/pricing-handoff.js), total, unpriced:[], boards, bandM, band36M (of which 36 mm)}.
 * Screw counts are an estimate from the joints (see SCREWS) with 10% spare, rounded up to whole boxes.
 * Plain script; sets window.WardrobePrice. */
(function (root) {
  'use strict';
  var P = {
    board: 500, boardL: 2440, boardW: 1220, kerf: 4,   // 18 mm laminate board 2440 x 1220
    bandRoll: 200, bandRoll36: 300, bandApply: 500, rollM: 100,   // edge band, roll of 100 m: 18 mm for single boards, 36 mm for doubled parts (owner 2026-12-31); application per roll
    screwBox: 60, screwsPerBox: 100,                    // 2" assembly screws and 1¼" external-panel screws, same price
    handle: { 30: 30, 60: 50, 100: 75 },                // handle length in cm: price
    hingePair: 15,                                      // a pair of hinges
    runner: { 12: 35, 14: 45, 16: 55 },                 // a pair of runners: 12", 14", 16" to 22"
    rail: 120, railM: 3000,                             // hanging rail, 3 m length, comes with 2 pairs of brackets
    back: 200,                                          // thin back panel board 2440 x 1220
    track: 750, trackM: 3048,                           // sliding door track set, 10 ft
    // stone worktops per square metre (owner 2026-12-28): the stone, and cutting and polishing it
    stone: { standard: { slab: 900, fab: 350 }, premium: { slab: 1600, fab: 500 } }
  };

  // Worktop area of a kitchen spec (the same spec SmartEngine.build takes), in square metres. Base runs from the wall to
  // the door faces, corners counted once, appliance spaces under the worktop included; tall units and the fridge left out.
  // Islands: the full top with its overhangs. Net area: no waste, splashback or waterfall ends.
  function worktopArea(spec) {
    var K = spec.kshop || {}, bt = K.backThick || 3, t = (spec.shop && spec.shop.thick) || 18, W = (spec.room && spec.room.w) || 4000, WT = spec.worktop || 900, R = [], isl = 0;
    (spec.runs || []).forEach(function (r) {
      if (r.kind === 'island') {
        var L = r.frame ? 20 : 0;
        r.units.forEach(function (u) { L += r.frame && u.type !== 'slide' ? (u.d || 580) : (u.w || 600); });
        isl += (L + (r.frame ? t : 0) + (r.ohStart || 0) + (r.ohEnd || 0)) * (r.topW || (r.depth || 800) + 2 * t);
        return;
      }
      if ((r.kind || 'base') !== 'base') return;
      var x = +r.at || 0, D = (r.off || 0) + r.depth + bt + t;
      function add(a, b, d) {   // along the wall a..b, out from the wall 0..d
        R.push(r.wall === 'left' ? [0, a, d, b] : r.wall === 'right' ? [W - d, a, W, b] : [a, 0, b, d]);
      }
      r.units.forEach(function (u) {
        var w = u.type === 'panel' ? t : +u.w || 0;
        if (u.type !== 'tall' && !(u.type === 'panel' && u.h > WT) && !(u.type === 'gap' && /fridge|freezer/i.test(u.name || ''))) {
          add(x, x + w, D);
          if (u.type === 'cornerL') { var rd = (u.returnDepth || r.depth) + bt + t; add(u.side === 'right' ? x + w - rd : x, u.side === 'right' ? x + w : x + rd, (r.off || 0) + u.r); }
        }
        x += w;
      });
    });
    var xs = [], zs = [], a = 0, num = function (p, q) { return p - q; };
    R.forEach(function (q) { xs.push(q[0], q[2]); zs.push(q[1], q[3]); }); xs.sort(num); zs.sort(num);
    for (var i = 1; i < xs.length; i++) for (var j = 1; j < zs.length; j++) {
      var cx = (xs[i] + xs[i - 1]) / 2, cz = (zs[j] + zs[j - 1]) / 2;
      if (R.some(function (q) { return cx > q[0] && cx < q[2] && cz > q[1] && cz < q[3]; })) a += (xs[i] - xs[i - 1]) * (zs[j] - zs[j - 1]);
    }
    return Math.round((a + isl) / 1e4) / 100;
  }
  // the two stone lines for Job Pricing (js/pricing-handoff.js); grade = 'standard' | 'premium', anything else = none
  function stoneLines(spec, grade) {
    var s = P.stone[grade], m2 = s ? worktopArea(spec) : 0;
    return m2 > 0 ? [{ group: 'Stone material', name: 'Stone worktop, ' + grade + ', per m²', qty: m2, price: s.slab },
      { group: 'Stone fabrication', name: 'Stone fabrication, ' + grade + ', per m²', qty: m2, price: s.fab }] : [];
  }

  // Guillotine shelf packing, first-fit decreasing, grain fixed (length along the board): the same method as
  // the Cut Sheet's packBoards(), so the board count here matches what the Cut Sheet says.
  function packCount(items, bl, bw) {
    var BL = bl || P.boardL, BW = bw || P.boardW, k = P.kerf, boards = [], over = 0;
    // a part longer (or wider) than a board has to be made from joined pieces: count those pieces so the price
    // still grows with the wardrobe, and report how many parts need joining
    var list = [];
    items.forEach(function (it) {
      if (it.L <= BL && it.W <= BW) { list.push(it); return; }
      over++;
      var nl = Math.ceil(it.L / BL), nw = Math.ceil(it.W / BW);
      for (var i = 0; i < nl * nw; i++) list.push({ L: Math.min(BL, Math.ceil(it.L / nl)), W: Math.min(BW, Math.ceil(it.W / nw)) });
    });
    list = list.sort(function (x, y) { return Math.max(y.L, y.W) - Math.max(x.L, x.W); });
    list.forEach(function (it) {
      for (var i = 0; i < boards.length; i++) if (fit(boards[i], it)) return;
      var nb = { shelves: [], usedY: 0 }; boards.push(nb); fit(nb, it);
    });
    function fit(bd, it) {
      for (var s = 0; s < bd.shelves.length; s++) { var sh = bd.shelves[s]; if (it.W <= sh.h && sh.x + it.L + k <= BL) { sh.x += it.L + k; return true; } }
      var add = (bd.usedY ? k : 0) + it.W;
      if (bd.usedY + add <= BW) { bd.usedY += add; bd.shelves.push({ h: it.W, x: it.L }); return true; }
      return false;
    }
    return { count: boards.length, oversize: over };
  }

  function is(p, re) { return re.test(p.name.toLowerCase()); }
  // Screws per piece, by joint: [2-inch assembly screws, 1¼-inch screws for fixing outside panels from inside]
  function screwsFor(p) {
    if (is(p, /back panel/)) return [0, 0];
    if (is(p, /side panel/)) return [4, 0];                                  // to the subframe from inside
    if (is(p, /top panel|bottom panel|divider|^shelf/)) return [8, 0];       // 4 each end, screwed through the sides
    if (is(p, /mid-rail/)) return [4, 0];
    if (is(p, /front rail|back rail/)) return [4, 0];
    if (is(p, /toe kick/)) return [0, 6];                                    // or glued
    if (is(p, /chest .*top\/bottom/)) return [8, 0];
    if (is(p, /chest .*side/)) return [4, 0];
    if (is(p, /filler strip/)) return [4, 0];
    if (is(p, /face strip/)) return [0, 4];
    if (is(p, /drawer box front\/back/)) return [3, 0];                     // the sides screw into front and back
    if (is(p, /drawer box side/)) return [3, 0];
    if (is(p, /drawer base/)) return [8, 0];
    if (is(p, /drawer front|false front/)) return [0, 4];                    // through the box front from inside
    if (is(p, /end panel/)) return [0, 10];
    if (is(p, /pelmet/)) return [0, 6];
    if (is(p, /top rail|knee rail|wall rail/)) return [4, 0];                // walk-ins and dressers (js/smart/walkin.js)
    if (is(p, /blind panel|rear board|mirror backing|counter top|top board/)) return [0, 8];
    if (is(p, /^(side|corner|ceiling) filler/)) return [0, 6];
    return [0, 0];
  }

  function materials(parts, opt) {
    opt = opt || {};
    var lines = [], unpriced = [], boardItems = [], backItems = [], sides = [], bandMM = 0, band36 = 0, s2 = 0, s1 = 0, doors = 0, fronts = 0;
    parts.forEach(function (p) {
      var q = p.qty || 1, L = Math.max(p.L, p.W), W = Math.min(p.L, p.W), e = p.eb || {};
      if (is(p, /back panel/)) { for (var j = 0; j < q; j++) backItems.push({ L: L, W: W }); return; }  // thin back board, its own sheets
      var two = p.dbl || e.l === 2 || e.r === 2 || e.t === 2 || e.b === 2;
      for (var i = 0; i < q * (two ? 2 : 1); i++) boardItems.push({ L: L, W: W });   // doubled (two boards glued into one), 2 singles a part
      var mm = (((e.l ? 1 : 0) + (e.r ? 1 : 0)) * L + ((e.t ? 1 : 0) + (e.b ? 1 : 0)) * W) * q; bandMM += mm; if (two) band36 += mm;
      var sc = screwsFor(p); s2 += sc[0] * q; s1 += sc[1] * q;
      if (p.tag === 'door') doors += q;
      if (is(p, /drawer front|false front/)) fronts += q;
      if (is(p, /drawer box side/)) for (var k = 0; k < q; k++) sides.push(L);
    });
    var BL = opt.board ? opt.board[0] : P.boardL, BW = opt.board ? opt.board[1] : P.boardW;   // opt.board: [length, width] (kitchen board-size setting)
    var pk = packCount(boardItems, BL, BW);
    lines.push({ group: 'Boards', name: 'Laminate board ' + BL + ' × ' + BW, unit: P.board, item: pk.count + ' laminate board' + (pk.count === 1 ? '' : 's') + ', ' + BL + ' × ' + BW, qty: pk.count, cost: pk.count * P.board, note: 'GH₵' + P.board + ' a board' + (pk.oversize ? '; ' + pk.oversize + ' part' + (pk.oversize > 1 ? 's are' : ' is') + ' longer than a board and must be joined (or split the wardrobe into more carcasses)' : '') });
    var bandM = Math.ceil(bandMM / 1000), rolls = 0;
    [['18', bandMM - band36, P.bandRoll], ['36', band36, P.bandRoll36]].forEach(function (b) {
      var m = Math.ceil(b[1] / 1000), n = Math.ceil(m / P.rollM); if (!n) return; rolls += n;
      lines.push({ group: 'Edge band', name: 'Edge band ' + b[0] + ' mm, 100 m roll', unit: b[2], item: 'Edge band ' + b[0] + ' mm (' + m + ' m)', qty: n, cost: n * b[2], note: n + ' roll' + (n > 1 ? 's' : '') + ' of ' + P.rollM + ' m, GH₵' + b[2] + ' a roll' + (b[0] === '36' ? ', for doubled parts' : '') });
    });
    if (rolls) {
      lines.push({ group: 'Edge banding application', name: 'Edge banding application, per roll', unit: P.bandApply, item: 'Edge banding application', qty: rolls, cost: rolls * P.bandApply, note: 'GH₵' + P.bandApply + ' a roll' });
    }
    var b2 = Math.ceil(s2 * 1.1 / P.screwsPerBox), b1 = Math.ceil(s1 * 1.1 / P.screwsPerBox);
    if (b2) lines.push({ group: 'Fixtures', name: '2" screws, box of 100', unit: P.screwBox, item: '2" screws, assembly', qty: b2, cost: b2 * P.screwBox, note: 'about ' + s2 + ' screws, boxes of ' + P.screwsPerBox });
    if (b1) lines.push({ group: 'Fixtures', name: '1¼" screws, box of 100', unit: P.screwBox, item: '1¼" screws, outside panels', qty: b1, cost: b1 * P.screwBox, note: 'about ' + s1 + ' screws, boxes of ' + P.screwsPerBox });
    var dh = P.handle[opt.doorHandle], fh = P.handle[opt.drawerHandle == null ? 30 : opt.drawerHandle];
    if (doors && dh) lines.push({ group: 'Fixtures', name: 'Door handle, ' + opt.doorHandle + ' cm', unit: dh, item: 'Door handles, ' + opt.doorHandle + ' cm', qty: doors, cost: doors * dh, note: 'GH₵' + dh + ' each' });
    if (fronts && fh) lines.push({ group: 'Fixtures', name: 'Drawer handle, ' + (opt.drawerHandle == null ? 30 : opt.drawerHandle) + ' cm', unit: fh, item: 'Drawer handles, ' + (opt.drawerHandle == null ? 30 : opt.drawerHandle) + ' cm', qty: fronts, cost: fronts * fh, note: 'GH₵' + fh + ' each' });
    // hardware (owner's prices 2026-11-20)
    var hinged = parts.filter(function (p) { return p.tag === 'door' && !is(p, /sliding/); });
    var hinges = hinged.reduce(function (n, p) { var h = Math.max(p.L, p.W); return n + (p.qty || 1) * (h > 1500 ? 4 : h > 900 ? 3 : 2); }, 0);
    if (hinges) { var hp = Math.ceil(hinges / 2); lines.push({ group: 'Fixtures', name: 'Hinges, pair', unit: P.hingePair, item: 'Hinges', qty: hp, cost: hp * P.hingePair, note: hinges + ' hinges (2 to 4 a door by height), GH₵' + P.hingePair + ' a pair' }); }
    // runners: one pair per drawer, length from the drawer box side (the longest stocked size that fits)
    var rn = {};
    for (var si = 0; si < sides.length; si += 2) {   // two sides make one drawer, one pair of runners
      var inch = Math.floor(sides[si] / 25.4), size = inch >= 16 ? 16 : inch >= 14 ? 14 : 12; rn[size] = (rn[size] || 0) + 1; }
    Object.keys(rn).forEach(function (sz) {
      var label = sz === '16' ? '16" to 22"' : sz + '"';
      lines.push({ group: 'Fixtures', name: 'Drawer runners ' + label + ', pair', unit: P.runner[sz], item: 'Drawer runners, ' + label, qty: rn[sz], cost: rn[sz] * P.runner[sz], note: rn[sz] + ' pair' + (rn[sz] > 1 ? 's' : '') + ', GH₵' + P.runner[sz] + ' a pair' });
    });
    // hanging rails: each rail cut from 3 m lengths; each length brings 2 pairs of brackets (one pair per rail)
    var runs = (opt.railRuns || []).filter(function (x) { return x > 0; }).sort(function (a, b) { return b - a; }), bins = [];
    runs.forEach(function (len) { for (var b = 0; b < bins.length; b++) if (bins[b] + len <= P.railM) { bins[b] += len; return; } bins.push(len); });
    var railLen = Math.max(bins.length, Math.ceil(runs.length / 2));
    if (railLen) lines.push({ group: 'Fixtures', name: 'Hanging rail, 3 m with brackets', unit: P.rail, item: 'Hanging rail, 3 m with brackets', qty: railLen, cost: railLen * P.rail, note: runs.length + ' rail' + (runs.length > 1 ? 's' : '') + ' cut from ' + railLen + ' length' + (railLen > 1 ? 's' : '') + ', GH₵' + P.rail + ' each' });
    if (backItems.length) { var bk = packCount(backItems).count; lines.push({ group: 'Back panels', name: 'Back panel board 2440 × 1220', unit: P.back, item: 'Back panel board, 2440 × 1220', qty: bk, cost: bk * P.back, note: bk + ' sheet' + (bk > 1 ? 's' : '') + ', GH₵' + P.back + ' a sheet' }); }
    if (opt.slidingWidth > 0) { var ts = Math.ceil(opt.slidingWidth / P.trackM); lines.push({ group: 'Fixtures', name: 'Sliding door track set, 10 ft', unit: P.track, item: 'Sliding door track, 10 ft set', qty: ts, cost: ts * P.track, note: ts + ' set' + (ts > 1 ? 's' : '') + ' for ' + Math.round(opt.slidingWidth) + ' mm, GH₵' + P.track + ' a set' }); }
    var total = lines.reduce(function (t, l) { return t + l.cost; }, 0);
    return { lines: lines, total: total, unpriced: unpriced, boards: pk.count, oversize: pk.oversize, bandM: bandM, band36M: Math.ceil(band36 / 1000) };
  }

  // "We make and install it" price range for the wardrobe estimator page. Since 2026-11-27 it starts from
  // the same per-metre rate the website shows (src/prices.js, wardrobe.from: keep PER_M in step with it),
  // with a 1.2 m minimum for the fixed set-up and fitting time. The range runs from that price up to +20%.
  var EST = {
    PER_M: 9000, MIN_W: 1200, SPREAD: 0.20, H: 2400, D: 600,
    TYPE: { hinged: 1.00, sliding: 1.15, open: 0.82 }, DOORS: { 2: 1.00, 3: 1.00, 4: 1.00, 5: 1.05, 6: 1.10 },
    INTERIOR: { basic: 0.90, standard: 1.00, premium: 1.20 }, FINISH: { laminate: 1.00, painted: 1.10, veneer: 1.20, gloss: 1.25 },
    LOCATION: { central: 1.00, outer: 1.08, outside: null }
  };
  function estimate(i) {
    if (i.location === 'outside') return null;
    var base = EST.PER_M * Math.max(i.widthMm, EST.MIN_W) / 1000;
    base *= Math.max(i.heightMm, EST.H) / EST.H; base *= Math.max(i.depthMm, EST.D) / EST.D;
    var mid = base * EST.TYPE[i.type] * (EST.DOORS[i.doors] || (i.doors > 6 ? 1.10 : 1.00)) * EST.INTERIOR[i.interior] * EST.FINISH[i.finish] * EST.LOCATION[i.location];
    return { low: Math.round(mid / 500) * 500, high: Math.round(mid * (1 + EST.SPREAD) / 500) * 500 };
  }

  root.WardrobePrice = { PRICES: P, EST: EST, materials: materials, packCount: packCount, estimate: estimate, worktopArea: worktopArea, stoneLines: stoneLines };
})(typeof window !== 'undefined' ? window : this);
