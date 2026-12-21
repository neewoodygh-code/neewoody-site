/* © 2015–2026 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see https://neewoodygh.com/terms */
/* Smart Generator: Cabinets and Furniture (plan section 9, step 1 built 2026-12-21).
 *
 * Build from scratch with general BLOCKS placed by numbers: box, grid, deck, panel. Curves stay a workshop job
 * (owner 2026-12-21): a block can carry a workshop note ("round the top corners R150"), the generator only cuts rectangles.
 *
 * Same rules as the wardrobe and kitchen engine (js/smart/engine.js, which this file does NOT change): POSITIONS FIRST,
 * every part placed as a box in 3D (mm; x = left to right, y = floor up, z = front (0) to back), the cut list is read off
 * the placed parts and SmartEngine.clashes() lists parts that run into each other.
 *
 * Each block is built in its own frame (length along x, front face at z = 0) and turned to face front, back, left or
 * right. Its position (x, y, z) is the corner of its footprint nearest the left, the floor and the front.
 *
 * Joins inside a block follow the owner's own practice (his bed cut list, 2026-12-21):
 *  box   sides to the floor, top OVER the sides, bottom BETWEEN the sides sitting on the base, dividers between bottom and
 *        top; base grid = 2 long rails between the sides + cross rails between them (one lands under a centre divider)
 *  grid  2 long rails full length, cross rails between them (at both ends, or only inside when something else closes them)
 *  deck  one board
 *  panel one or two full layers; optional doubling strip behind its top edge (sits on whatever is under it)
 * Every part carries its own edge banding (p.band, {t,r,b,l} with l/r the long edges as in engine.edges); hidden parts
 * (grids, decks, backers) get none.
 *
 * Plain script: in a browser it sets window.SmartFurniture (needs window.SmartEngine for clashes and the viewer). */
(function (root) {
  'use strict';

  var FSHOP = { thick: 18, backThick: 3, board: [2440, 1220] };
  var FACING = ['front', 'back', 'left', 'right'];

  function R(n) { return Math.round(n); }
  function num(v, d) { v = parseFloat(v); return isFinite(v) ? v : d; }
  // nA edges of length a and nB edges of length b banded -> {t,r,b,l} (l/r = the long edges, t/b = the short ones)
  function eb(a, b, nA, nB) {
    var longN = a >= b ? nA : nB, shortN = a >= b ? nB : nA;
    return { t: shortN >= 1 ? 1 : 0, b: shortN >= 2 ? 1 : 0, r: longN >= 1 ? 1 : 0, l: longN >= 2 ? 1 : 0 };
  }
  var NONE = { t: 0, r: 0, b: 0, l: 0 };

  // The block's footprint from above, after turning: [across x, along z]
  function footprint(b, s) {
    var t = s.thick, L, D;
    if (b.kind === 'panel') { L = num(b.w, 0); D = t * (Math.max(1, num(b.layers, 1)) + (num(b.dbl, 0) > 0 ? 1 : 0)); }
    else if (b.kind === 'box') { L = num(b.w, 0); D = num(b.d, 0) + (b.back === 'thin' ? s.backThick : b.back === 'board' ? t : 0); }
    else { L = num(b.w, 0); D = num(b.d, 0); }
    var f = b.facing || 'front';
    return (f === 'left' || f === 'right') ? [D, L] : [L, D];
  }

  // Turn parts made in the block's own frame (length L along x, depth D along z, front at z = 0) and move them into place.
  function place(b, parts, L, D) {
    var f = b.facing || 'front', X = num(b.x, 0), Y = num(b.y, 0), Z = num(b.z, 0);
    return parts.map(function (p) {
      var q = {}, k; for (k in p) q[k] = p[k];
      if (f === 'back') { q.x = L - p.x - p.w; q.z = D - p.z - p.d; }
      else if (f === 'left') { q.x = p.z; q.w = p.d; q.z = L - p.x - p.w; q.d = p.w; }
      else if (f === 'right') { q.x = D - p.z - p.d; q.w = p.d; q.z = p.x; q.d = p.w; }
      q.x += X; q.y += Y; q.z += Z;
      return q;
    });
  }

  function makeBlock(b, s, warn) {
    var t = s.thick, out = [], nm = b.name || 'Block', note = b.note || '';
    function add(name, tag, x, y, z, w, h, d, cut, band, n2, kind) {
      var ext = { x: w, y: h, z: d };
      out.push({ name: name + ' (' + nm + ')', tag: tag, kind: kind || tag, x: x, y: y, z: z, w: w, h: h, d: d,
        cut: [R(ext[cut[0]]), R(ext[cut[1]])], band: band, note: [n2 || '', note].filter(Boolean).join('; '), block: nm });
    }
    var L = num(b.w, 0), H = num(b.h, 0), D = num(b.d, 0), Dfoot = D;

    if (b.kind === 'box') {
      var grid = b.base === 'grid', bh = grid ? num(b.baseH, 100) : 0, inL = L - 2 * t;
      var bays = Math.max(1, Math.round(num(b.bays, 1))), open = (inL - (bays - 1) * t) / bays;
      var innerH = H - bh - 2 * t, shelves = Math.max(0, Math.round(num(b.shelves, 0)));
      if (innerH < 50) { warn.push(nm + ': the base and the top leave no room inside. Make it taller or the base lower.'); return { parts: [], L: L, D: D }; }
      if (open < 80) warn.push(nm + ': the bays come out ' + R(open) + ' mm wide. Use fewer bays.');
      add('Side', 'carcass', 0, 0, 0, t, H - t, D, ['y', 'z'], eb(H - t, D, 1, 0), 'to the floor; the top sits on it');
      add('Side', 'carcass', L - t, 0, 0, t, H - t, D, ['y', 'z'], eb(H - t, D, 1, 0));
      add('Top', 'carcass', 0, H - t, 0, L, t, D, ['x', 'z'], eb(L, D, 1, 0), 'over the sides');
      add('Bottom', 'carcass', t, bh, 0, inL, t, D, ['x', 'z'], eb(inL, D, 1, 0), grid ? 'between the sides, on the base grid' : 'between the sides');
      for (var k = 1; k < bays; k++)
        add('Divider', 'carcass', t + k * open + (k - 1) * t, bh + t, 0, t, innerH, D, ['y', 'z'], eb(innerH, D, 1, 0), 'between the bottom and the top');
      if (shelves) for (var bi = 0; bi < bays; bi++) for (var si = 1; si <= shelves; si++)
        add('Shelf', 'shelf', t + bi * (open + t), bh + t + si * innerH / (shelves + 1) - t / 2, 0, open, t, D, ['x', 'z'], eb(open, D, 1, 0), 'fixed, between the sides and dividers');
      if (grid) {
        var cross = Math.max(0, Math.round(num(b.cross, Math.max(2, Math.round(inL / 350)))));
        add('Base Long Rail', 'frame', t, 0, 0, inL, bh, t, ['y', 'x'], NONE, 'between the sides');
        add('Base Long Rail', 'frame', t, 0, D - t, inL, bh, t, ['y', 'x'], NONE);
        for (var c = 1; c <= cross; c++)
          add('Base Cross Rail', 'frame', t + c * inL / (cross + 1) - t / 2, 0, t, t, bh, D - 2 * t, ['y', 'z'], NONE, 'between the long rails');
      }
      if (b.back === 'thin') { add('Back Panel', 'back', 0, bh, D, L, H - bh, s.backThick, ['x', 'y'], NONE, s.backThick + ' mm, nailed or screwed on from the back', 'back'); Dfoot = D + s.backThick; }
      else if (b.back === 'board') { add('Back Board', 'panel', 0, 0, D, L, H, t, ['x', 'y'], NONE, 'covers the back of the box'); Dfoot = D + t; }
    } else if (b.kind === 'grid') {
      var n = Math.max(0, Math.round(num(b.cross, 3))), ends = b.ends !== false && b.ends !== 'no';
      if (D < 3 * t) { warn.push(nm + ': too narrow for a grid.'); return { parts: [], L: L, D: D }; }
      add('Grid Long Rail', 'frame', 0, 0, 0, L, H, t, ['y', 'x'], NONE);
      add('Grid Long Rail', 'frame', 0, 0, D - t, L, H, t, ['y', 'x'], NONE);
      for (var g = 0; g < n; g++) {
        var gx = ends ? (n > 1 ? g * (L - t) / (n - 1) : (L - t) / 2) : (g + 1) * L / (n + 1) - t / 2;
        add('Grid Cross Rail', 'frame', gx, 0, t, t, H, D - 2 * t, ['y', 'z'], NONE, 'between the long rails');
      }
    } else if (b.kind === 'deck') {
      var bd = b.band === 'all' ? eb(L, D, 2, 2) : b.band === 'front' ? eb(L, D, 1, 0) : NONE;
      add('Deck', 'deck', 0, 0, 0, L, t, D, ['x', 'z'], bd);
    } else if (b.kind === 'panel') {
      var layers = Math.max(1, Math.min(3, Math.round(num(b.layers, 1)))), dh = num(b.dbl, 0);
      var pb = b.band === 'none' ? NONE : b.band === 'top' ? eb(L, H, 1, 0) : eb(L, H, 2, 2);
      for (var ly = 0; ly < layers; ly++)
        add(ly ? 'Panel, layer ' + (ly + 1) : 'Panel', 'panel', 0, 0, ly * t, L, H, t, ['x', 'y'], pb, ly ? 'glued and screwed behind layer ' + ly : '');
      if (dh > 0) {
        if (dh >= H) warn.push(nm + ': the doubling strip is as tall as the panel. Use a second layer instead.');
        add('Doubling Strip', 'panel', 0, H - dh, layers * t, L, dh, t, ['x', 'y'], NONE, 'glued behind the top ' + dh + ' mm; band the doubled top edge after gluing');
      }
      Dfoot = layers * t + (dh > 0 ? t : 0);
    }
    return { parts: place(b, out, L, Dfoot), L: L, D: Dfoot };
  }

  // The cut list, read off the placed parts: one row per part name and size (keeps each part's banding).
  function cutList(boxes) {
    var rows = {}, out = [];
    boxes.forEach(function (b) {
      if (!b.cut) return;
      var key = b.name + '|' + b.cut[0] + 'x' + b.cut[1];
      if (!rows[key]) { rows[key] = { name: b.name, tag: b.tag, a: b.cut[0], b: b.cut[1], qty: 0, note: b.note, band: b.band, block: b.block }; out.push(rows[key]); }
      rows[key].qty++;
    });
    return out;
  }

  // spec: { type: 'furniture', shop: { thick, backThick }, blocks: [ { kind, name, facing, x, y, z, w, h, d, ... } ] }
  function build(spec) {
    var s = {}, k, src = (spec && spec.shop) || {};
    for (k in FSHOP) s[k] = FSHOP[k];
    for (k in src) if (src[k] != null && src[k] !== '') s[k] = k === 'board' ? src[k] : num(src[k], FSHOP[k]);
    var boxes = [], warn = [], names = {};
    (spec.blocks || []).forEach(function (b) {
      if (names[b.name]) warn.push('Two blocks are called "' + b.name + '". Give each its own name so the parts can be told apart.');
      names[b.name] = 1;
      boxes = boxes.concat(makeBlock(b, s, warn).parts);
    });
    var BL = Math.max(s.board[0], s.board[1]), BW = Math.min(s.board[0], s.board[1]);
    cutList(boxes).forEach(function (p) {
      var lo = Math.max(p.a, p.b), sh = Math.min(p.a, p.b);
      if (lo > BL || sh > BW) warn.push(p.name + ' is ' + lo + ' × ' + sh + ', bigger than a ' + BL + ' × ' + BW + ' board: it has to be joined.');
    });
    var E = root.SmartEngine;
    return { boxes: boxes, parts: cutList(boxes), clashes: E ? E.clashes(boxes) : [], warnings: warn.filter(function (v, i, l) { return l.indexOf(v) === i; }) };
  }

  /* ---------------- Starters ----------------
   * BED: the owner's laminate bed with drawers (2026-12-21, plan section 9d), Ghana queen mattress 72 x 75 in.
   * x across the bed (1927), z from the foot (0) to the head, the footboard space (96) left at the foot: the curved
   * footboard is made in the workshop. Platforms face outwards (their bays open to the sides). */
  function bed() {
    var W = 1927, Lz = 1870, Z = 96;
    var plat = function (name, x, facing) { return { kind: 'box', name: name, facing: facing, x: x, y: 0, z: Z, w: Lz, h: 350, d: 600, base: 'grid', baseH: 100, cross: 5, bays: 2, shelves: 0, back: 'none', note: '' }; };
    var pan = function (name, x, h, facing, extra) { var p = { kind: 'panel', name: name, facing: facing, x: x, y: 0, z: Z, w: Lz, h: h, layers: 1, dbl: 0, band: 'none', note: '' }; for (var k in extra) p[k] = extra[k]; return p; };
    return { name: 'Bed with drawers (Ghana queen, 72 × 75 in)', blocks: [
      pan('Left bed side', 0, 450, 'left', { dbl: 100, band: 'all', note: 'drawer openings routed after fixing' }),
      plat('Left platform', 18, 'left'),
      pan('Left backer', 618, 350, 'right'),
      pan('Left support', 636, 232, 'right'),
      { kind: 'grid', name: 'Middle grid', facing: 'left', x: 636, y: 232, z: Z, w: Lz, h: 100, d: 655, cross: 7, ends: true, note: '' },
      { kind: 'deck', name: 'Middle top', facing: 'front', x: 636, y: 332, z: Z, w: 655, d: Lz, band: 'none', note: 'flush with the platform tops' },
      pan('Right support', 1273, 232, 'left'),
      pan('Right backer', 1291, 350, 'left'),
      plat('Right platform', 1309, 'right'),
      pan('Right bed side', W - 36, 450, 'right', { dbl: 100, band: 'all', note: 'drawer openings routed after fixing' }),
      { kind: 'panel', name: 'Headboard', facing: 'front', x: 0, y: 0, z: Z + Lz, w: W, h: 1200, layers: 2, dbl: 0, band: 'all', note: 'round the top corners in the workshop' }
    ] };
  }
  function boxOnly() {
    return { name: 'One box', blocks: [{ kind: 'box', name: 'Box 1', facing: 'front', x: 0, y: 0, z: 0, w: 1200, h: 720, d: 450, base: 'grid', baseH: 100, cross: 3, bays: 2, shelves: 1, back: 'thin', note: '' }] };
  }
  var STARTERS = { bed: bed, box: boxOnly };

  function blank(kind, i) {
    var n = { box: 'Box', grid: 'Grid', deck: 'Deck', panel: 'Panel' }[kind] + ' ' + i;
    if (kind === 'box') return { kind: 'box', name: n, facing: 'front', x: 0, y: 0, z: 0, w: 900, h: 720, d: 450, base: 'grid', baseH: 100, cross: 3, bays: 1, shelves: 1, back: 'thin', note: '' };
    if (kind === 'grid') return { kind: 'grid', name: n, facing: 'front', x: 0, y: 0, z: 0, w: 1200, h: 100, d: 450, cross: 4, ends: true, note: '' };
    if (kind === 'deck') return { kind: 'deck', name: n, facing: 'front', x: 0, y: 100, z: 0, w: 1200, d: 450, band: 'none', note: '' };
    return { kind: 'panel', name: n, facing: 'front', x: 0, y: 0, z: 0, w: 1200, h: 600, layers: 1, dbl: 0, band: 'all', note: '' };
  }

  var api = { FSHOP: FSHOP, FACING: FACING, build: build, cutList: cutList, footprint: footprint, STARTERS: STARTERS, blank: blank };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SmartFurniture = api;
})(typeof window !== 'undefined' ? window : this);
