/* © 2015–2027 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see https://neewoodygh.com/terms */
/* How many boards a list of pieces needs. THE one packing method for every tool (2027-01-02): js/smart/price.js and
 * js/cut-count.js both call it, so the Smart Generator, planner, Cut Sheet, Job Pricing and projects always agree.
 * It lays the pieces out with straight, edge-to-edge saw cuts only (what a panel saw can do), several ways, and keeps the
 * layout that uses fewest boards. Grain runs along the board unless rotate is set.
 * TRIM: a 4 mm clean-up cut comes off every edge of an 18 mm board first. Not more: 1212 mm is left, which is exactly four
 * 300s with their saw cuts (and takes three 400s or two 600s). At 10 mm two 600s no longer fit and counts double. A piece too big for a trimmed board
 * but not for a whole one gets an untrimmed board. Back panel sheets are not trimmed: pass trim 0.
 * BoardPack.pack([{l, w}], {BL, BW, kerf, trim, rotate}) returns {count, boards: [[{x, y, l, w}]]}; every piece must fit a
 * whole board (callers take the too-big ones out first). Test: node scripts/test-board-pack.mjs. Plain script, no dependencies. */
(function (root) {
  'use strict';
  var TRIM = 4, E = 0.001, memo = {}, memoN = 0;
  var ORDER = [
    function (a, b) { return b.w - a.w || b.l - a.l; },
    function (a, b) { return b.l - a.l || b.w - a.w; },
    function (a, b) { return b.l * b.w - a.l * a.w || b.l - a.l; }
  ];
  var SCORE = [   // which free space suits a piece best (smallest wins)
    function (f, l, w) { return Math.min(f.l - l, f.w - w); },
    function (f, l, w) { return f.w - w; },
    function (f, l, w) { return f.l * f.w - l * w; }
  ];
  var ALONG = [   // after a piece is placed, is the first cut the one along the board?
    function (f, l, w) { return f.l - l < f.w - w; },
    function (f, l, w) { return f.l - l >= f.w - w; },
    function () { return true; }
  ];

  function layout(items, o, least, order, score, along, inTurn, stop) {
    var boards = [], free = [];
    items = items.slice().sort(order);
    for (var n = 0; n < items.length; n++) {
      var it = items[n], at = -1, bl, bw, best = Infinity;
      for (var pass = 0; pass < 2 && at < 0; pass++) {
        if (pass) {   // nothing open has room: a new board, trimmed if the piece allows it
          if (boards.length + 1 >= stop) return null;
          var t = fits(it, o, o.trim) ? o.trim : 0;
          boards.push([]); free.push({ b: boards.length - 1, x: t, y: t, l: o.BL - 2 * t, w: o.BW - 2 * t });
        }
        for (var i = 0; i < free.length; i++) for (var r = 0; r < (o.rotate ? 2 : 1); r++) {
          var f = free[i], l = r ? it.w : it.l, w = r ? it.l : it.w;
          if (l > f.l + E || w > f.w + E) continue;
          var s = score(f, l, w) + (inTurn ? f.b * 1e8 : 0);
          if (s < best) { best = s; at = i; bl = l; bw = w; }
        }
      }
      var g = free[at], a = along(g, bl, bw), rl = g.l - bl - o.kerf, rw = g.w - bw - o.kerf;
      free.splice(at, 1); boards[g.b].push({ x: g.x, y: g.y, l: bl, w: bw });
      if (rl >= least) free.push({ b: g.b, x: g.x + bl + o.kerf, y: g.y, l: rl, w: a ? bw : g.w });
      if (rw >= least) free.push({ b: g.b, x: g.x, y: g.y + bw + o.kerf, l: a ? g.l : bl, w: rw });
    }
    return boards;
  }
  function fits(it, o, t) {
    var L = o.BL - 2 * t + E, W = o.BW - 2 * t + E;
    return (it.l <= L && it.w <= W) || (o.rotate && it.w <= L && it.l <= W);
  }

  function pack(items, opt) {
    var o = { BL: opt.BL, BW: opt.BW, kerf: opt.kerf || 0, trim: opt.trim || 0, rotate: !!opt.rotate };
    if (!items.length) return { count: 0, boards: [] };
    var key = JSON.stringify(o) + items.map(function (i) { return i.l + 'x' + i.w; }).sort().join();
    if (memo[key]) return memo[key];
    var area = 0, least = Infinity, best = null;
    items.forEach(function (i) { area += i.l * i.w; least = Math.min(least, i.l, i.w); });
    var floor = Math.ceil(area / (o.BL * o.BW) - 1e-9);   // fewer than this is impossible, so stop looking there
    search: for (var q = 0; q < 2; q++) for (var a = 0; a < 3; a++) for (var s = 0; s < 3; s++) for (var c = 0; c < 3; c++) {
      var b = layout(items, o, least, ORDER[a], SCORE[s], ALONG[c], !q, best ? best.length : Infinity);
      if (b && (!best || b.length < best.length)) best = b;
      if (best.length <= floor) break search;
    }
    if (++memoN > 60) { memo = {}; memoN = 1; }
    return (memo[key] = { count: best.length, boards: best });
  }

  root.BoardPack = { pack: pack, TRIM: TRIM };
})(typeof window !== 'undefined' ? window : this);
