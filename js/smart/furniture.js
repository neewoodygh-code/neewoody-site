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

  // gap: clearance round each drawer front (edges and between fronts); runGap: side-mount runners, box = opening - runGap
  // (the wardrobe engine's 27); drawer box sides = slot - 24 high on an 18 base, the slot's leftover split top and bottom
  // runner: 'side' = side mount, THE standard (owner 2026-12-21: "in Ghana undermounts are a premium option");
  // 'under' = ADD concealed undermount, 18 mm side version, the premium choice (same
  // rules as the kitchen engine's KSHOP: inside width = opening - 49, bottom raised 11, sides 17 up so the bottom's
  // underside clears the floor by 27.5, inside length = runner - 10, depth at least runner + 10)
  var FSHOP = { thick: 18, backThick: 3, board: [2440, 1220], gap: 2, runGap: 27, runner: 'side',
    umDeduct: 49, umRecess: 11, umShort: 10, umBelow: 17, umAbove: 7,
    // L (gola) profile under the top of a box, for fronts with no handles (owner 2026-12-24): its height, how far it goes back,
    // and the finger gap left over the front. Typical sizes until the bought one is measured.
    profH: 58, profD: 26, finger: 35,
    profClear: 15 };   // side-mount drawer box to the underside of the profile (owner 2026-12-29: 3 was too tight)
  var RUNNERS = [600, 550, 500, 450, 400, 350, 300, 250];   // side-mount runner lengths stocked (same as the engine)
  var UNDER = [550, 500, 450, 400, 350, 300, 250];          // ADD 18 mm undermount lengths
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
    else if (b.kind === 'stairs') { L = num(b.w, 0); D = Math.max(1, Math.round(num(b.steps, 8))) * num(b.going, 225); }
    else if (b.kind === 'contents') { var cs = contentsSize(b); return [cs.w, cs.d]; }
    else if (b.kind === 'timber') { L = num(b.n, 1) > 1 ? num(b.span, num(b.w, 0)) : num(b.w, 0); D = num(b.d, 0); }
    else { L = num(b.w, 0); D = num(b.d, 0); }
    var f = b.facing || 'front';
    return (f === 'left' || f === 'right') ? [D, L] : [L, D];
  }

  // CONTENTS (plan 9c step 3): what must fit inside (a mattress, a TV, an appliance). Sizes in inches or mm; never cut.
  var INCH = 25.4;
  function contentsSize(b) {
    var k = b.unit === 'mm' ? 1 : INCH;
    return { w: num(b.w, 0) * k, d: num(b.d, 0) * k, h: num(b.h, 0) * k, r: num(b.radius, 0) };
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

  function makeBlock(b, s, warn, coverT) {
    var t = s.thick, out = [], holes = [], nm = b.name || 'Block', note = b.note || '';
    function add(name, tag, x, y, z, w, h, d, cut, band, n2, kind) {
      var ext = { x: w, y: h, z: d };
      out.push({ name: name + ' (' + nm + ')', tag: tag, kind: kind || tag, x: x, y: y, z: z, w: w, h: h, d: d,
        cut: [R(ext[cut[0]]), R(ext[cut[1]])], band: band, note: [n2 || '', note].filter(Boolean).join('; '), block: nm });
    }
    var L = num(b.w, 0), H = num(b.h, 0), D = num(b.d, 0), Dfoot = D;

    if (b.kind === 'box') {
      var grid = b.base === 'grid', bh = grid ? num(b.baseH, 100) : 0, inL = L - 2 * t;
      var dt = t * (num(b.divLayers, 1) >= 2 ? 2 : 1), bays = Math.max(1, Math.round(num(b.bays, 1))), open = (inL - (bays - 1) * dt) / bays;
      // L profile: runs the whole length right under the top, let into the sides and dividers; behind an inset front when there is no panel
      var prof = b.profile === 'L', pH = prof ? s.profH : 0, pz = prof && !(coverT > 0) && b.fronts !== 'overlay' ? t : 0;
      var carc = function (name, x, y, h, band, n2) {
        add(name, 'carcass', x, y, 0, t, h, D, ['y', 'z'], band, [n2, prof ? 'notch the top front corner ' + s.profH + ' high × ' + R(pz + s.profD) + ' deep for the L profile' : ''].filter(Boolean).join('; '));
        if (!prof) return;
        var c = cutOut(out.pop(), [{ x: x, w: t, y: H - t - s.profH, h: s.profH, z: 0, d: pz + s.profD }], 'x'); out = out.concat(c.pieces);
      };
      var innerH = H - bh - 2 * t, shelves = Math.max(0, Math.round(num(b.shelves, 0)));
      if (innerH < 50) { warn.push(nm + ': the base and the top leave no room inside. Make it taller or the base lower.'); return { parts: [], L: L, D: D }; }
      if (open < 80) warn.push(nm + ': the bays come out ' + R(open) + ' mm wide. Use fewer bays.');
      carc('Side', 0, 0, H - t, eb(H - t, D, 1, 0), (num(b.y, 0) > 0 ? 'full height' : 'to the floor') + '; the top sits on it');
      carc('Side', L - t, 0, H - t, eb(H - t, D, 1, 0), prof ? (num(b.y, 0) > 0 ? 'full height' : 'to the floor') + '; the top sits on it' : '');
      add('Top', 'carcass', 0, H - t, 0, L, t, D, ['x', 'z'], eb(L, D, 1, 0), 'over the sides');
      add('Bottom', 'carcass', t, bh, 0, inL, t, D, ['x', 'z'], eb(inL, D, 1, 0), grid ? 'between the sides, on the base grid' : 'between the sides');
      for (var k = 1; k < bays; k++) for (var dl = 0; dl < dt / t; dl++)
        carc('Divider', t + k * open + (k - 1) * dt + dl * t, bh + t, innerH, eb(innerH, D, 1, 0), 'between the bottom and the top' + (dt > t ? '; glue in pairs, ' + dt + ' thick' : ''));
      if (prof) out.push({ name: 'L profile (' + nm + ')', tag: 'profile', kind: 'profile', x: 0, y: H - t - s.profH, z: pz, w: L, h: s.profH, d: s.profD, cut: null, block: nm,
        loose: { group: 'L profile, 3 m bars', size: s.profH + ' × ' + s.profD, len: R(L) }, note: 'right under the top, screwed to every side and divider' });
      var nd = Math.max(0, Math.round(num(b.drawers, 0)));
      if (nd && shelves) { warn.push(nm + ': bays with drawers get no shelves.'); shelves = 0; }
      if (shelves) for (var bi = 0; bi < bays; bi++) for (var si = 1; si <= shelves; si++)
        add('Shelf', 'shelf', t + bi * (open + dt), bh + t + si * innerH / (shelves + 1) - t / 2, 0, open, t, D, ['x', 'z'], eb(open, D, 1, 0), 'fixed, between the sides and dividers');
      // each bay's opening, a little in front of the box, so a panel in front can take its cut-outs from it
      // hole 'one' = one long opening the length of the box: the fronts run in it side by side and hide the dividers
      var one = b.hole === 'one' && coverT > 0;
      if (one) holes.push({ x: t, y: bh + t, z: -1, w: inL, h: innerH, d: 1 });
      else for (var hb = 0; hb < bays; hb++) holes.push({ x: t + hb * (open + dt), y: bh + t, z: -1, w: open, h: innerH, d: 1 });
      if (nd) {
        // DRAWERS (plan 9c step 2). Fronts: inset = inside the opening, flush with the box's front edges; overlay = over the
        // box face; a panel in front with cut-outs from this box (coverT) = inset in the panel, flush with its face.
        var g = s.gap, slotH = (innerH - pH) / nd, fr = b.fronts === 'overlay' ? 'overlay' : 'inset', inP = coverT > 0;
        var zF = inP ? -coverT : fr === 'inset' ? 0 : -t, zB = inP || fr === 'overlay' ? 0 : t;   // front face, drawer box start
        if (inP && coverT > t) warn.push(nm + ': the panel in front is ' + coverT + ' mm thick and the drawer fronts ' + t + ' mm. Fill behind the fronts or the box sits back from them.');
        var room = D - zB, UM = s.runner === 'under';
        var runner = UM ? UNDER.filter(function (r) { return r + 10 <= room && r - s.umShort + 2 * t <= room; })[0] : RUNNERS.filter(function (r) { return r <= room - 10; })[0];
        if (!runner) { warn.push(nm + ': ' + R(room) + ' mm is too shallow for drawer runners (shortest 250).'); runner = UM ? 250 : R(room - 10); }
        var bw = R(open - s.runGap), lift = prof ? s.profClear - 3 : 0, sideH = R(slotH - 24 - lift), FB = { t: 1, r: 1, b: 1, l: 1 };
        var inW = R(open - s.umDeduct), uW = inW + 2 * t, uL = runner - s.umShort + 2 * t, uH = R(slotH - s.umBelow - s.umAbove), rec = s.umRecess;
        if (UM && uH < 60) warn.push(nm + ': ' + nd + ' drawers in a ' + R(innerH) + ' mm bay leaves boxes ' + uH + ' mm high. Use fewer drawers.');
        if (sideH < 60) warn.push(nm + ': ' + nd + ' drawers in a ' + R(innerH) + ' mm bay leaves boxes ' + sideH + ' mm high. Use fewer drawers.');
        if (prof && nd > 1) warn.push(nm + ': an L profile only opens the top drawer. Use one drawer a bay, or a C profile between them (not drawn here).');
        var ow = one ? Math.floor((inL - (bays + 1) * g) / bays) : fr === 'overlay' && !inP ? (L - (bays + 1) * g) / bays : 0, topG = prof ? s.finger : g, og = one ? (inL - bays * ow) / (bays + 1) : g;
        if (one) for (var jd = 1; jd < bays; jd++) {   // each joint between two fronts must land on a divider
          var jx = t + jd * (ow + og), d0 = t + jd * open + (jd - 1) * dt;
          if (jx < d0 || jx + og > d0 + dt) warn.push(nm + ': the gap between two fronts misses the divider behind it. Use doubled dividers.');
        }
        for (var db = 0; db < bays; db++) {
          var ox = t + db * (open + dt);
          for (var dk = 0; dk < nd; dk++) {
            var sy = bh + t + dk * slotH, fnote = inP ? 'inset in the panel opening, flush with its face, ' + g + ' mm clear all round'
              : fr === 'inset' ? 'inset, flush with the box front, ' + g + ' mm clear all round' : 'overlay, ' + g + ' mm gaps';
            if (inP || fr === 'inset') {
              var fh = (innerH - topG - nd * g) / nd, fx = one ? t + og + db * (ow + og) : ox + g, fw = one ? ow : open - 2 * g;
              if (one) fnote = 'side by side in the long opening, flush with the panel, ' + g + ' gaps, joints over the dividers' + (bays > 1 ? '; the end boxes sit ' + Math.abs(R(og + ow / 2 - open / 2)) + ' off the middle of their fronts' : '');
              if (prof) fnote += '; ' + s.finger + ' finger gap over it';
              add('Drawer Front', 'drawer', fx, bh + t + g + dk * (fh + g), zF, fw, fh, t, ['x', 'y'], FB, fnote, 'front');
            } else {
              var faceH = H - bh, ofh = (faceH - (prof ? t + topG : g) - nd * g) / nd;
              add('Drawer Front', 'drawer', g + db * (ow + g), bh + g + dk * (ofh + g), zF, ow, ofh, t, ['x', 'y'], FB, fnote, 'front');
            }
            if (UM) {
              var ux = ox + (open - uW) / 2, uy = sy + s.umBelow;
              add('Drawer Box Front', 'drawer', ux, uy, zB, uW, uH, t, ['x', 'y'], eb(uW, uH, 1, 2), 'full box width; inside ' + inW + ' = opening ' + R(open) + ' - ' + s.umDeduct + '; locking devices under the front corners; ' + runner + ' mm undermount runners, 18 mm side version');
              add('Drawer Box Back', 'drawer', ux, uy + rec, zB + uL - t, uW, uH - rec, t, ['x', 'y'], eb(uW, uH - rec, 1, 2), rec + ' lower than the sides, flush at the top: the runners pass under it; hook holes 6 mm, 10 deep, 7 in from each side');
              add('Drawer Box Side', 'drawer', ux, uy, zB + t, t, uH, uL - 2 * t, ['z', 'y'], eb(uL - 2 * t, uH, 1, 0), 'between the front and back');
              add('Drawer Box Side', 'drawer', ux + uW - t, uy, zB + t, t, uH, uL - 2 * t, ['z', 'y'], eb(uL - 2 * t, uH, 1, 0));
              add('Drawer Bottom, raised', 'drawer', ux + t, uy + rec, zB + t, inW, t, uL - 2 * t, ['x', 'z'], NONE, 'between the sides, ' + rec + ' up from their bottom edge; the runner runs underneath');
              continue;
            }
            var by = sy + (slotH - lift - sideH - t) / 2, bx = ox + (open - bw) / 2;
            add('Drawer Base', 'drawer', bx, by, zB, bw, t, runner, ['x', 'z'], NONE, 'box outside size; ' + runner + ' mm runners (side mount, pair)' + (prof ? '; ' + s.profClear + ' clear under the L profile' : ''));
            add('Drawer Box Front/Back', 'drawer', bx, by + t, zB, bw, sideH, t, ['x', 'y'], eb(bw, sideH, 1, 2), 'full box width');
            add('Drawer Box Front/Back', 'drawer', bx, by + t, zB + runner - t, bw, sideH, t, ['x', 'y'], eb(bw, sideH, 1, 2));
            add('Drawer Box Side', 'drawer', bx, by + t, zB + t, t, sideH, runner - 2 * t, ['z', 'y'], eb(runner - 2 * t, sideH, 1, 0), 'between the box front and back');
            add('Drawer Box Side', 'drawer', bx + bw - t, by + t, zB + t, t, sideH, runner - 2 * t, ['z', 'y'], eb(runner - 2 * t, sideH, 1, 0));
          }
        }
      }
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
    } else if (b.kind === 'timber') {
      /* TIMBER (owner 2026-12-24: the bunk stands on hardwood 2x5 posts and beams, the laminate only covers them). Sizes are the
       * planed ones. n pieces set evenly over a span (n, span, along x). A notch (notchY up from its bottom, notchH, notchD deep
       * from its front) is where a beam's end sits. Never on the machine shop's cut list: listed on its own (r.loose). */
      var tn = Math.max(1, Math.round(num(b.n, 1))), sp = tn > 1 ? num(b.span, L) : L, dims = [L, H, D].sort(function (p, q) { return p - q; });
      if (tn > 1 && sp < tn * L) warn.push(nm + ': ' + tn + ' pieces do not fit in ' + R(sp) + ' mm.');
      for (var ti = 0; ti < tn; ti++) {
        var tp = { name: nm, tag: 'timber', kind: 'timber', x: tn > 1 ? ti * (sp - L) / (tn - 1) : 0, y: 0, z: 0, w: L, h: H, d: D, cut: null, note: note, block: nm };
        var tc = num(b.notchH, 0) > 0 && num(b.notchD, 0) > 0 ? cutOut(tp, [{ x: tp.x, w: L, y: num(b.notchY, 0), h: num(b.notchH, 0), z: 0, d: num(b.notchD, 0) }], 'x').pieces : [tp];
        tc[0].loose = { group: 'Hardwood, planed', size: R(dims[0]) + ' × ' + R(dims[1]), len: R(dims[2]) }; out = out.concat(tc);
      }
      return { parts: place(b, out, sp, D), holes: [], L: sp, D: D };
    } else if (b.kind === 'deck') {
      var bd = Array.isArray(b.band) ? eb(L, D, b.band[0], b.band[1]) : b.band === 'all' ? eb(L, D, 2, 2) : b.band === 'front' ? eb(L, D, 1, 0) : NONE;
      add('Deck', 'deck', 0, 0, 0, L, t, D, ['x', 'z'], bd);
    } else if (b.kind === 'contents') {
      // drawn see-through in 3D; the contents rule in build() measures the space round it
      var cs = contentsSize(b);
      out.push({ name: nm, tag: 'contents', kind: 'contents', x: 0, y: 0, z: 0, w: cs.w, h: cs.h, d: cs.d, cut: null, hardware: true, note: note, block: nm });
      return { parts: place({ facing: 'front', x: b.x, y: b.y, z: b.z }, out, cs.w, cs.d), holes: [], L: cs.w, D: cs.d };
    } else if (b.kind === 'panel') {
      var layers = Math.max(1, Math.min(3, Math.round(num(b.layers, 1)))), dh = num(b.dbl, 0);
      var pb = Array.isArray(b.band) ? eb(L, H, b.band[0], b.band[1]) : b.band === 'none' ? NONE : b.band === 'top' || b.band === 'bottom' ? eb(L, H, 1, 0) : eb(L, H, dh > 0 ? 1 : 2, 2);   // a doubled top edge comes bare: it is banded in one 36 strip after gluing
      for (var ly = 0; ly < layers; ly++)
        add(ly ? 'Panel, layer ' + (ly + 1) : 'Panel', 'panel', 0, 0, ly * t, L, H, t, ['x', 'y'], pb, ly ? 'glued and screwed behind layer ' + ly : dh > 0 && b.band !== 'none' ? 'top edge left bare, the banded long edge goes at the bottom' : '');
      if (dh > 0) {
        if (dh >= H) warn.push(nm + ': the doubling strip is as tall as the panel. Use a second layer instead.');
        add('Doubling Strip', 'panel', 0, H - dh, layers * t, L, dh, t, ['x', 'y'], pb === NONE ? NONE : eb(L, dh, 0, 2), 'glued behind the top ' + dh + ' mm; band the doubled top edge after gluing');
      }
      Dfoot = layers * t + (dh > 0 ? t : 0);
      // its own openings (openN of them, openW x openH, openY up from its bottom edge, openX from its left or evenly spaced)
      var on = Math.max(0, Math.round(num(b.openN, 0))), ow1 = num(b.openW, 0), oh1 = num(b.openH, 0);
      if (on && ow1 > 0 && oh1 > 0) {
        var gapX = num(b.openGap, (L - on * ow1) / (on + 1)), ox0 = num(b.openX, gapX);
        if (gapX < 0 || (on > 1 && gapX < 40)) warn.push(nm + ': ' + on + ' openings ' + R(ow1) + ' wide leave ' + R(gapX) + ' mm between them.');
        for (var oi = 0; oi < on; oi++) holes.push({ x: ox0 + oi * (ow1 + gapX), y: num(b.openY, 0), z: 0, w: ow1, h: oh1, d: Dfoot });
      }
      /* its own shape (2026-12-30, a client's bunk: a stair rail with a sloped top). Still cut as a rectangle, sawn in the workshop.
       * top: [[x, height], ...] along its length, from its left; cuts: [[x, y, w, h], ...] single openings of any size. */
      (b.cuts || []).forEach(function (c) { holes.push({ x: c[0], y: c[1], z: 0, w: c[2], h: c[3], d: Dfoot, shape: 1 }); });
      (b.top || []).forEach(function (q, i) {
        var p = b.top[i - 1]; if (!p || q[0] <= p[0]) return;
        var flat = p[1] === q[1], k = flat ? 1 : Math.ceil((q[0] - p[0]) / 12), sw = (q[0] - p[0]) / k;
        for (var j = 0; j < k; j++) { var hh = p[1] + (q[1] - p[1]) * (j + .5) / k; if (hh < H - .5) holes.push({ x: p[0] + j * sw, y: hh, z: 0, w: sw, h: H - hh, d: Dfoot, shape: 1 }); }
      });
    } else if (b.kind === 'stairs') {
      /* STAIRS (2026-12-23, bunk bed). w wide, climbing away from the front to a deck h off the floor: n treads, going deep,
       * n + 1 equal rises (the last one is the step up on to the deck). Made as one or more stepped boxes that fit a board:
       * the treads SIT ON the stepped sides, risers and tread bearers stand between them; the first riser and the back of each
       * box go to the floor. The sides are cut as rectangles and the steps sawn out in the workshop.
       * DRAWERS (owner 2026-12-23: "the first 3 from the bottom, side mounted"): the front of a drawer takes the place of that
       * step's riser and the box runs back under the steps behind it, inside the first stair box. With no riser or bearer to
       * carry it, that tread is doubled between the sides. Always side mount, whatever the runner setting. */
      var n = Math.max(1, Math.round(num(b.steps, 8))), go = num(b.going, 225), rise = H / (n + 1), inS = L - 2 * t, mods = 1;
      D = n * go; Dfoot = D;
      if (rise > 220) warn.push(nm + ': each step is ' + R(rise) + ' mm high, which is steep. Add steps to bring it under 220.');
      if (rise < 100 || go < 180) warn.push(nm + ': check the steps, ' + R(rise) + ' high and ' + R(go) + ' deep.');
      if (inS > 900) warn.push(nm + ': the treads span ' + R(inS) + ' mm between the sides. Add a middle support.');
      var B1 = Math.max(s.board[0], s.board[1]), B0 = Math.min(s.board[0], s.board[1]);
      function fitsBoard(m) { var per = Math.ceil(n / m), a = per * go, c = rise * n - t; return Math.max(a, c) <= B1 && Math.min(a, c) <= B0; }
      while (mods < n && !fitsBoard(mods)) mods++;
      var per1 = Math.min(n, Math.ceil(n / mods)), want = Math.max(0, Math.round(num(b.drawers, 0))), dn = want;
      var runnerAt = function (i) { var rm = (per1 - i) * go - 2 * t; return RUNNERS.filter(function (r) { return r <= 550 && r <= rm - 10; })[0]; };   // 550 at most: the size the other drawers use
      while (dn > 0 && (dn > per1 || !runnerAt(dn - 1))) dn--;
      if (dn < want) warn.push(nm + ': only the first ' + dn + ' steps are deep enough behind for a drawer, so ' + dn + ' are drawn, not ' + want + '.');
      if (dn && rise - 2 * t - 24 < 60) { warn.push(nm + ': the steps are too low for drawers.'); dn = 0; }
      for (var m0 = 0, m = 0; m0 < n; m++) {
        var m1 = Math.min(n, m0 + Math.ceil(n / mods)), tops = rise * m1 - t, ml = (m1 - m0) * go;
        [0, L - t].forEach(function (sx) {
          for (var i = m0; i < m1; i++) {
            add('Stair Side', 'carcass', sx, 0, i * go, t, rise * (i + 1) - t, go, ['z', 'y'], eb(ml, tops, 0, 1), 'mark and saw out the steps: ' + R(rise * 10) / 10 + ' up, ' + R(go) + ' in, the banded edge at the front; band the other upright edges by hand, the flat ones sit under the treads');
            out[out.length - 1].cut = i === m0 ? [R(ml), R(tops)] : null; out[out.length - 1].whole = ['s', nm, m, sx].join('|');
            if (sx && b.cuts) out = out.concat(cutOut(out.pop(), b.cuts.map(function (c) { return { x: sx, w: t, z: c[0], y: c[1], d: c[2], h: c[3] }; }), 'x').pieces);   // openings in the right side: [from the front, up, wide, high]
          }
        });
        for (var i = m0; i < m1; i++) {
          var y0 = i === m0 ? 0 : rise * i - t, yT = rise * (i + 1) - t;
          add('Tread', 'deck', 0, yT, i * go, L, t, go, ['x', 'z'], eb(L, go, 1, 2), 'sits on both sides');
          if (i < dn) {
            add('Tread Lower Layer', 'deck', t, yT - t, i * go, inS, t, go, ['x', 'z'], eb(inS, go, 1, 0), 'glued and screwed under the tread, between the sides');
            var sg = s.gap, lo = i ? rise * i : t, slot = yT - t - lo, rn = runnerAt(i), dw = R(inS - s.runGap), dh = R(slot - 24), dz = i * go + t, dx = (L - dw) / 2, dy = lo + (slot - dh - t) / 2;
            add('Drawer Front', 'drawer', t + sg, lo + sg, i * go, inS - 2 * sg, slot - 2 * sg, t, ['x', 'y'], { t: 1, r: 1, b: 1, l: 1 }, 'in place of the riser, ' + sg + ' mm clear all round; flush pull or finger slot only, nothing a foot can catch', 'front');
            add('Drawer Base', 'drawer', dx, dy, dz, dw, t, rn, ['x', 'z'], NONE, 'box outside size; ' + rn + ' mm runners (side mount, pair)');
            [0, rn - t].forEach(function (oz) { add('Drawer Box Front/Back', 'drawer', dx, dy + t, dz + oz, dw, dh, t, ['x', 'y'], eb(dw, dh, 1, 2), 'full box width'); });
            [0, dw - t].forEach(function (ox2) { add('Drawer Box Side', 'drawer', dx + ox2, dy + t, dz + t, t, dh, rn - 2 * t, ['z', 'y'], eb(rn - 2 * t, dh, 1, 0), 'between the box front and back'); });
            continue;
          }
          add('Riser', 'panel', t, y0, i * go, inS, yT - y0, t, ['x', 'y'], NONE, i === m0 ? 'to the floor' : 'between the sides, behind the tread below');
          if (i < m1 - 1) add('Tread Bearer', 'frame', t, yT - Math.min(100, yT), (i + 1) * go - t, inS, Math.min(100, yT), t, ['x', 'y'], NONE, 'between the sides, under the back of the tread');
        }
        add('Stair Back', 'panel', t, 0, m1 * go - t, inS, tops, t, ['x', 'y'], NONE, 'to the floor, carries the back of the last tread; keeps the box square');
        if (dn && m0 === 0) add('Stair Floor', 'carcass', t, 0, 0, inS, t, ml - t, ['x', 'z'], eb(inS, ml - t, 1, 0), 'on the floor between the sides, in front of the back; holds the bottom square under the drawers');
        m0 = m1;
      }
    } else if (b.kind === 'curve') {
      /* CURVED END (plan 9d, the bed's footboard). w across, h high, d deep = the outside radius of both front corners: two
       * kerfed skins round a core (plates top and bottom, studs, corner formers) whose top is deckH off the floor.
       * Curves stay a workshop job (owner 2026-12-21): every part here is the RECTANGLE it is cut from. In 3D the corners are
       * drawn in narrow slices (arc: the contents rule judges them by radius, not as boxes). */
      var core = D - 2 * t, dkh = num(b.deckH, 350), studs = Math.max(2, Math.round(num(b.studs, 7))), mid = L - 2 * D, q = Math.PI / 2;
      if (core < 20 || mid < 100) { warn.push(nm + ': make it at least ' + (2 * t + 20) + ' deep, and wider than its two corners.'); return { parts: [], holes: [], L: L, D: D }; }
      if (dkh > H) warn.push(nm + ': its core is taller than its skins.');
      var circ = function (r, x) { return r > D - x ? D - Math.sqrt(r * r - (D - x) * (D - x)) : D; };   // front of a circle of radius r centred at (D, D)
      var bend = function (name, tag, y, hh, r1, r0, z0, z1, cut, note2, straight, bd) {   // straight middle z0..z1 + both corners between radii r1 and r0
        var first = out.length;
        if (straight) add(name, tag, D, y, z0, mid, hh, z1 - z0, ['x', 'y'], NONE, note2);
        for (var side = straight ? 0 : straight === null ? 1 : 0; side < (straight === false ? 1 : 2); side++) for (var xa = D - r1; xa < D - .01; xa += t / 2) {
          var xb = Math.min(D, xa + t / 2), xm = (xa + xb) / 2, a = circ(r1, xm), c = r0 ? circ(r0, xm) : D;
          if (c - a < .5) continue;
          add(name, tag, side ? L - xb : xa, y, a, xb - xa, hh, c - a, ['x', 'y'], NONE, note2); out[out.length - 1].arc = true;
        }
        for (var o = first; o < out.length; o++) { out[o].cut = o === first ? cut : null; if (bd) out[o].band = bd; out[o].whole = ['b', nm, first].join('|'); }
      };
      var skin = function (r) { return mid + 2 * q * r; }, long = function (v) { return R((v + 100) / 10) * 10; };   // about 50 spare at each end (owner 2026-12-30)
      bend('Outer Skin', 'panel', 0, H, D, D - t, 0, t, [long(skin(D)), R(H)], 'finished ' + R(skin(D)) + ' round the outside, cut long and trimmed on the job; kerf the inside of each corner 10 mm apart, leaving 2 mm; test-bend an offcut first; the banded edge goes to the floor', true, eb(long(skin(D)), H, 1, 0));
      bend('Inner Skin', 'panel', 0, H, D - t, core, t, 2 * t, [long(skin(D - t)), R(H)], 'finished ' + R(skin(D - t)) + ', cut long and trimmed on the job; kerf the inside of each corner 8 mm apart, leaving 2 mm; fill the top of the kerfs before banding the doubled top edge', true);
      [0, dkh - t].forEach(function (py) { bend('Core Plate', 'frame', py, t, core, 0, 2 * t, D, [R(L - 4 * t), R(core)], 'round both front corners R' + R(core) + (py ? '; top flush with the deck' : '; on the floor'), true); });
      for (var st = 0; st < studs; st++) add('Core Stud', 'frame', D + st * (mid - t) / (studs - 1), t, 2 * t, t, dkh - 2 * t, core, ['y', 'z'], NONE, 'between the plates, one where each curve starts');
      [1, 2].forEach(function (f) { [false, null].forEach(function (sd) { bend('Corner Former', 'frame', t + f * (dkh - 2 * t) / 3 - t / 2, t, core, 0, 0, 0, [R(core), R(core)], 'quarter circle R' + R(core) + ', between the plates', sd); }); });
    }
    return { parts: place(b, out, L, Dfoot), holes: place(b, holes, L, Dfoot), L: L, D: Dfoot };
  }

  // CUT-OUTS (plan 9c step 2): a panel with cutFrom = a box's name gets that box's bay openings, routed through after
  // fixing with a flush-trim bit following the box. The machine shop still cuts the whole rectangle (one cut-list row);
  // in 3D the panel is drawn in pieces round the openings so the inset fronts sit in them without a clash.
  // whole: the slices of one part share it, so the 3D view and the exports show them as the one piece they are
  var SZ = { x: 'w', y: 'h', z: 'd' };
  function cutOut(part, holes, nA) {
    var uA = nA === 'x' ? 'z' : 'x', P = { u0: part[uA], u1: part[uA] + part[SZ[uA]], v0: part.y, v1: part.y + part.h }, O = [];
    holes.forEach(function (o) {
      // only a panel against the box's face (the hole is a 1 mm slice just in front of it) gets the opening
      if (Math.max(part[nA], o[nA]) - Math.min(part[nA] + part[SZ[nA]], o[nA] + o[SZ[nA]]) > 1) return;
      var r = { u0: Math.max(P.u0, o[uA]), u1: Math.min(P.u1, o[uA] + o[SZ[uA]]), v0: Math.max(P.v0, o.y), v1: Math.min(P.v1, o.y + o.h), shape: o.shape };
      if (r.u1 - r.u0 > .5 && r.v1 - r.v0 > .5) O.push(r);
    });
    if (!O.length) return { pieces: [part], n: 0, shaped: 0 };
    function cuts(a, b, k0, k1) { var l = [P[k0], P[k1]]; O.forEach(function (r) { l.push(r[k0], r[k1]); }); return l.filter(function (v, i, x) { return x.indexOf(v) === i; }).sort(function (p, q) { return p - q; }); }
    var us = cuts(0, 0, 'u0', 'u1'), vs = cuts(0, 0, 'v0', 'v1'), out = [];
    for (var j = 0; j < vs.length - 1; j++) {
      var run = null;
      for (var i = 0; i < us.length; i++) {
        var cu = i < us.length - 1 ? (us[i] + us[i + 1]) / 2 : null, cv = (vs[j] + vs[j + 1]) / 2;
        var keep = cu != null && !O.some(function (r) { return cu > r.u0 && cu < r.u1 && cv > r.v0 && cv < r.v1; });
        if (keep && run == null) run = us[i];
        if (!keep && run != null) {
          var q = {}, k; for (k in part) q[k] = part[k];
          q[uA] = run; q[SZ[uA]] = us[i] - run; q.y = vs[j]; q.h = vs[j + 1] - vs[j]; q.cut = null; out.push(q); run = null;
        }
      }
    }
    var wid = part.whole || ['c', part.name, part.x, part.y, part.z].join('|');
    out.forEach(function (q) { q.whole = wid; });
    out[0].cut = part.cut;   // the one piece that carries the whole rectangle into the cut list
    return { pieces: out, n: O.length, shaped: O.filter(function (r) { return r.shape; }).length, size: O.map(function (r) { return R(r.u1 - r.u0) + ' × ' + R(r.v1 - r.v0); }) };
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

  /* THE CONTENTS RULE (plan 9c step 3, 2026-12-21). From the middle of the contents, look left, right, to the front and
   * to the back for the nearest part at the contents' height (a part whose height range overlaps it), and up for the
   * nearest part over it. That gives the inside size; play = inside - contents. Warns when:
   *  - a part runs into the contents (it does not fit where it is placed)
   *  - the play across or along is under the clearance asked for (b.clear, mm, both sides together)
   *  - a side has nothing holding it (except the side named in b.open: 'front' for a niche, 'top' is always allowed)
   *  - the height over it is under its thickness + clearance
   *  - rounded inside corners of the frame round it (b.cornerR, at the front corners or all four) are too big for the
   *    contents' own corner radius. With the contents centred, the frame's curve (centre Ri in from both walls) clears
   *    the contents' corner (radius r, gx and gz from the walls) when hypot(Ri - r - gx, Ri - r - gz) <= Ri - r;
   *    for equal gaps g that is Ri <= r + g * sqrt2 / (sqrt2 - 1). */
  function contentsRule(b, boxes, warn) {
    var cs = contentsSize(b), nm = b.name || 'Contents', X = num(b.x, 0), Y = num(b.y, 0), Z = num(b.z, 0);
    var cx = X + cs.w / 2, cz = Z + cs.d / 2, y0 = Y, y1 = Y + cs.h, clear = num(b.clear, 25), open = b.open || 'none';
    var walls = boxes.filter(function (p) { return p.kind !== 'contents' && Math.min(p.y + p.h, y1) - Math.max(p.y, y0) > .5; });
    var into = walls.filter(function (p) {
      return !p.arc && Math.min(p.x + p.w, X + cs.w) - Math.max(p.x, X) > .5 && Math.min(p.z + p.d, Z + cs.d) - Math.max(p.z, Z) > .5;
    });
    into.map(function (p) { return p.block || p.name; }).filter(function (v, i, l) { return l.indexOf(v) === i; })
      .forEach(function (bn) { warn.push(nm + ' runs into ' + bn + ': it does not fit where it is placed.'); });
    function near(axis, centre, from, sign) {
      var other = axis === 'x' ? 'z' : 'x', oc = axis === 'x' ? cz : cx, sz = { x: 'w', z: 'd' }, best = null;
      walls.forEach(function (p) {
        if (!(p[other] <= oc && p[other] + p[sz[other]] >= oc)) return;
        var lo = p[axis], hi = p[axis] + p[sz[axis]];
        if (sign < 0 && hi <= centre + .5) best = best == null ? hi : Math.max(best, hi);
        if (sign > 0 && lo >= centre - .5) best = best == null ? lo : Math.min(best, lo);
      });
      return best;
    }
    var L = near('x', cx, X, -1), Rt = near('x', cx, X + cs.w, 1), F = near('z', cz, Z, -1), Bk = near('z', cz, Z + cs.d, 1);
    var over = null;
    boxes.forEach(function (p) {
      if (p.kind === 'contents' || p.y < y1 - .5) return;
      if (p.x <= cx && p.x + p.w >= cx && p.z <= cz && p.z + p.d >= cz) over = over == null ? p.y : Math.min(over, p.y);
    });
    var sides = { left: L, right: Rt, front: F, back: Bk }, label = { left: 'left', right: 'right', front: 'front', back: 'back' };
    Object.keys(sides).forEach(function (k) {
      if (sides[k] == null && open !== k) warn.push(nm + ': nothing holds it at the ' + label[k] + '. Add the part that closes that side (if it is made separately, add it as a block left out of the cut list).');
    });
    var inW = L != null && Rt != null ? R(Rt - L) : null, inD = F != null && Bk != null ? R(Bk - F) : null;
    var pw = inW != null ? R(inW - cs.w) : null, pd = inD != null ? R(inD - cs.d) : null;
    if (pw != null && pw < clear) warn.push(nm + ': only ' + pw + ' mm of play across (inside ' + inW + ', ' + nm.toLowerCase() + ' ' + R(cs.w) + '); you asked for ' + clear + '.');
    if (pd != null && pd < clear) warn.push(nm + ': only ' + pd + ' mm of play front to back (inside ' + inD + ', ' + nm.toLowerCase() + ' ' + R(cs.d) + '); you asked for ' + clear + '.');
    var inH = over != null ? R(over - Y) : null;
    if (inH != null && inH < cs.h + clear) warn.push(nm + ': only ' + inH + ' mm of height over its base; it is ' + R(cs.h) + ' thick and you asked for ' + clear + ' clear.');
    // rounded inside corners of the frame round it
    var Ri = num(b.cornerR, 0), rmax = null;
    if (Ri > 0 && pw != null && pd != null && pw >= 0 && pd >= 0) {
      var g = Math.min(pw, pd) / 2;
      rmax = Math.floor(cs.r + g * Math.SQRT2 / (Math.SQRT2 - 1));
      if (Ri > rmax) warn.push(nm + ': inside corners R' + Ri + ' are too round for its R' + cs.r + ' corners with this play; R' + rmax + ' is the most that clears. Make the corner tighter or the inside bigger.');
    }
    return { name: nm, size: [R(cs.w), R(cs.d), R(cs.h)], inside: [inW, inD, inH], play: [pw, pd], clear: clear, cornerR: Ri, rmax: rmax, corners: b.corners || 'front', fits: !into.length };
  }

  // spec: { type: 'furniture', shop: { thick, backThick }, blocks: [ { kind, name, facing, x, y, z, w, h, d, ... } ] }
  function build(spec) {
    var s = {}, k, src = (spec && spec.shop) || {};
    for (k in FSHOP) s[k] = FSHOP[k];
    for (k in src) if (src[k] != null && src[k] !== '') s[k] = k === 'board' || k === 'runner' ? src[k] : num(src[k], FSHOP[k]);
    var boxes = [], warn = [], names = {}, byName = {}, cover = {}, built = {}, skipped = {};
    (spec.blocks || []).forEach(function (b) {
      if (names[b.name]) warn.push('Two blocks are called "' + b.name + '". Give each its own name so the parts can be told apart.');
      names[b.name] = 1; byName[b.name] = b;
    });
    // a panel that takes cut-outs from a box puts that box's fronts in the panel, flush with its face
    (spec.blocks || []).forEach(function (b) {
      if (b.kind !== 'panel' || !b.cutFrom) return;
      var bx = byName[b.cutFrom];
      if (!bx || bx.kind !== 'box') { warn.push(b.name + ': takes its cut-outs from "' + b.cutFrom + '", which is not a box.'); return; }
      if ((bx.facing || 'front') !== (b.facing || 'front')) warn.push(b.name + ' faces ' + (b.facing || 'front') + ' and ' + bx.name + ' faces ' + (bx.facing || 'front') + ': the panel must face the same way as the box it covers.');
      cover[bx.name] = s.thick * Math.max(1, Math.round(num(b.layers, 1)));
    });
    (spec.blocks || []).forEach(function (b) { built[b.name] = makeBlock(b, s, warn, cover[b.name] || 0); });
    (spec.blocks || []).forEach(function (b) {
      var mb = built[b.name], parts = mb.parts;
      if (b.kind === 'panel' && mb.holes.length) {   // its own openings; whole rectangle in the cut list
        var cutOnce = [];
        parts.forEach(function (p) {
          if (/^Doubling/.test(p.name)) { cutOnce.push(p); return; }
          var c = cutOut(p, mb.holes, b.facing === 'left' || b.facing === 'right' ? 'x' : 'z');
          var on = c.n - c.shaped;
          var nt = [p.note, on ? (on > 1 ? on + ' openings ' : 'opening ') + c.size[0] + ', ' + R(num(b.openY, 0)) + ' up from the bottom edge, cut out in the workshop' : ''].filter(Boolean).join('; ');
          c.pieces.forEach(function (q) { q.note = nt; }); cutOnce = cutOnce.concat(c.pieces);
        });
        mb.parts = parts = cutOnce;
      }
      if (b.kind === 'panel' && b.cutFrom && built[b.cutFrom] && byName[b.cutFrom].kind === 'box') {
        var nA = b.facing === 'left' || b.facing === 'right' ? 'x' : 'z', sizes = null, n = 0;
        parts = [];
        mb.parts.forEach(function (p) {
          if (p.kind !== 'panel' || /^Doubling/.test(p.name)) { parts.push(p); return; }
          var c = cutOut(p, built[b.cutFrom].holes, nA);
          parts = parts.concat(c.pieces); if (c.n) { n = c.n; sizes = c.size; }
          if (c.n) p.note = [p.note, c.n + ' opening' + (c.n > 1 ? 's' : '') + ' ' + c.size[0] + (byName[b.cutFrom].hole === 'one' ? ', cut on the bench before fixing; check it against ' + b.cutFrom + '; band the top edge of the opening by hand, not the ends or the bottom' : ' routed after fixing (flush-trim bit following ' + b.cutFrom + ')')].filter(Boolean).join('; ');
          parts.forEach(function (q) { if (q.cut) q.note = p.note; });
        });
        if (!n) warn.push(b.name + ': ' + b.cutFrom + ' is not behind it, so it gets no openings. Check their positions.');
      }
      // made in the workshop or bought (a curved footboard, a steel frame): drawn and checked, never cut here
      if (b.skip) skipped[b.name] = 1;
      if (b.skip) parts.forEach(function (q) { q.cut = null; q.note = [q.note, 'not in the cut list: made separately'].filter(Boolean).join('; '); });
      boxes = boxes.concat(parts);
    });
    var contents = [];
    (spec.blocks || []).forEach(function (b) { if (b.kind === 'contents') contents.push(contentsRule(b, boxes, warn)); });
    // a bed top on one board bends when its supports are far apart (owner 2026-12-24: 908 was too much, 590 is fine)
    (spec.blocks || []).forEach(function (c) {
      if (c.kind !== 'contents' || !/mattress/i.test(c.name)) return;
      var cs = contentsSize(c);
      (spec.blocks || []).forEach(function (b) {
        if (b.kind !== 'box' || Math.abs(num(b.y, 0) + num(b.h, 0) - num(c.y, 0)) > 1) return;
        var fp = footprint(b, s), n = Math.max(1, Math.round(num(b.bays, 1))), op = (num(b.w, 0) - 2 * s.thick - (n - 1) * s.thick * (num(b.divLayers, 1) >= 2 ? 2 : 1)) / n;
        if (op > 700 && Math.min(num(b.x, 0) + fp[0], num(c.x, 0) + cs.w) > Math.max(num(b.x, 0), num(c.x, 0)) && Math.min(num(b.z, 0) + fp[1], num(c.z, 0) + cs.d) > Math.max(num(b.z, 0), num(c.z, 0)))
          warn.push(b.name + ': its top spans ' + R(op) + ' mm on one board under the ' + c.name.toLowerCase() + ', so it will bend. Add a bay (700 at most).');
      });
    });
    // a box's top sits over its sides, so its ends are raw board: band every end that no other part covers (2026-12-29)
    boxes.forEach(function (q) {
      if (!q.cut || !/^Top \(/.test(q.name) || byName[q.block].kind !== 'box') return;
      var f = byName[q.block].facing || 'front', side = f === 'left' || f === 'right', k = side ? 'z' : 'x', sz = side ? 'd' : 'w', o = side ? 'x' : 'z', oz = side ? 'w' : 'd';
      var raw = [q[k], q[k] + q[sz]].filter(function (at, hi) {
        var hid = boxes.reduce(function (a, p) {
          if (p === q || p.kind === 'contents' || Math.abs((hi ? p[k] : p[k] + p[sz]) - at) > 1.5) return a;
          return a + Math.max(0, Math.min(p[o] + p[oz], q[o] + q[oz]) - Math.max(p[o], q[o])) * Math.max(0, Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y));
        }, 0);
        return hid < .95 * q[oz] * q.h;
      }).length;
      if (raw) { q.band = eb(q[sz], q[oz], 1, raw); q.note = [q.note, 'band the front edge and ' + (raw > 1 ? 'both ends' : 'the end that shows')].filter(Boolean).join('; '); }
    });
    // timber and profiles: never sent to the machine shop, listed on their own
    var loose = [], lk = {};
    boxes.forEach(function (q) {
      if (!q.loose || skipped[q.block]) return;
      var key = [q.name, q.loose.size, q.loose.len].join('|');
      if (!lk[key]) loose.push(lk[key] = { group: q.loose.group, name: q.name, size: q.loose.size, len: q.loose.len, qty: 0, note: q.note, block: q.block });
      lk[key].qty++;
    });
    var BL = Math.max(s.board[0], s.board[1]), BW = Math.min(s.board[0], s.board[1]);
    cutList(boxes).forEach(function (p) {
      var lo = Math.max(p.a, p.b), sh = Math.min(p.a, p.b);
      if (lo > BL || sh > BW) warn.push(p.name + ' is ' + lo + ' × ' + sh + ', bigger than a ' + BL + ' × ' + BW + ' board: it has to be joined.');
    });
    var E = root.SmartEngine;
    return { boxes: boxes, parts: cutList(boxes), loose: loose, clashes: E ? E.clashes(boxes) : [], contents: contents, warnings: warn.filter(function (v, i, l) { return l.indexOf(v) === i; }) };
  }

  /* ---------------- Starters ----------------
   * BED: the owner's laminate bed with drawers (2026-12-21, plan section 9d), Ghana queen mattress 72 x 75 in.
   * x across the bed (1927), z from the foot (0) to the head, the footboard space (96) left at the foot: the curved
   * footboard is made in the workshop. Platforms face outwards (their bays open to the sides).
   * Changed 2026-12-24 (owner): 3 bays instead of 2 (the top spanned 908 and would bend), mid divs doubled, side-mount runners,
   * no handles: an L profile under the top and one long hole in each bed side, so the fronts hide the mid divs. Base 70, not 100,
   * to win back the height the profile takes. */
  function platform(step, name, facing, x, z, w) {
    return { kind: 'box', step: step, name: name, facing: facing, x: x, y: 0, z: z, w: w, h: 350, d: 600, base: 'grid', baseH: 70, cross: 5, bays: 3, divLayers: 2, shelves: 0, drawers: 1, fronts: 'inset', profile: 'L', hole: 'one', back: 'none', note: '' };
  }
  function bed() {
    var W = 1927, Lz = 1870, Z = 96;
    var B1 = 'Platforms', B2 = 'Middle', B3 = 'Bed sides and headboard', B4 = 'Footboard', steps = {};
    steps[B1] = ['Measure the L profile you bought before cutting the notches: the sizes here are for one 58 high and 26 deep.', 'Glue the mid divs in pairs, 36 thick. Notch the top front corner of every side and mid div for the profile.', 'Build both platforms: base grid, sides, bottom, mid divs, top. Check each is square.', 'Stand them side by side, bays facing out, with 691 mm between them. Screw a backer to the back of each.'];
    steps[B2] = ['Screw the supports to the backers, stood on the floor, so they carry the grid.', 'Drop the grid on to the supports and screw the middle top down. It must finish flush with the platform tops, at 350.'];
    steps[B3] = ['Cut the long hole in each bed side on the bench with a guide rail, and check it against its platform: the sides, bottom and top of the platform should sit flush with it. Band the top edge of the hole by hand: it shows in the finger gap. Leave its ends and bottom bare, or the fronts get tight.', 'Sand the laminate where the doubling strip sits on the platform top, then glue the strip to the bed side and to the top. Screw it from inside the bays as well. Band the doubled top edge once the glue is dry. This glue line is what stops the front edge of the top bending.', 'Fit the L profile right under the top, screwed to every side and mid div.', 'Glue the two headboard layers and round the top corners. Band the sides and top in one run, both layers together, then screw it to the platform ends.', 'Fit the runners and drawer boxes, then the fronts: 2 mm between them, 35 mm finger gap at the top. The end boxes sit about 13 mm off the middle of their fronts, so mark each one from its own box.'];
    steps[B4] = ['Round the front corners of both plates and cut the formers, all R60. Build the core: plates, studs, formers.', 'Kerf a test piece and bend it before touching the real skins. Bend the inner skin first, glue and clamp it, then the outer.', 'Trim both skins where the bed sides start, fill the top of the kerfs and band the doubled top edge.', 'Screw the footboard on from inside the end drawer bays, so it can come off for moving.'];
    var pan = function (name, x, h, facing, extra) { var p = { kind: 'panel', step: /backer/.test(name) ? B1 : /support/.test(name) ? B2 : B3, name: name, facing: facing, x: x, y: 0, z: Z, w: Lz, h: h, layers: 1, dbl: 0, band: 'none', note: '' }; for (var k in extra) p[k] = extra[k]; return p; };
    return { name: 'Bed with drawers (Ghana queen, 72 × 75 in)', steps: steps, blocks: [
      pan('Left bed side', 0, 450, 'left', { dbl: 100, band: 'all', cutFrom: 'Left platform' }),
      platform(B1, 'Left platform', 'left', 18, Z, Lz),
      pan('Left backer', 618, 350, 'right'),
      pan('Left support', 636, 232, 'right'),
      { kind: 'grid', step: B2, name: 'Middle grid', facing: 'left', x: 636, y: 232, z: Z, w: Lz, h: 100, d: 655, cross: 7, ends: true, note: '' },
      { kind: 'deck', step: B2, name: 'Middle top', facing: 'front', x: 636, y: 332, z: Z, w: 655, d: Lz, band: 'none', note: 'flush with the platform tops' },
      pan('Right support', 1273, 232, 'left'),
      pan('Right backer', 1291, 350, 'left'),
      platform(B1, 'Right platform', 'right', 1309, Z, Lz),
      pan('Right bed side', W - 36, 450, 'right', { dbl: 100, band: 'all', cutFrom: 'Right platform' }),
      { kind: 'panel', step: B3, name: 'Headboard', facing: 'front', x: 0, y: 0, z: Z + Lz, w: W, h: 1200, layers: 2, dbl: 0, band: 'bottom', note: 'the banded edge goes to the floor; glue the layers, round the top corners, then band the sides and top in one run, 36 wide' },
      // the curved footboard (plan 9d): outside R96, inside R60, its core flush with the deck; cut as rectangles, bent in the workshop
      { kind: 'curve', step: B4, name: 'Footboard', facing: 'front', x: 0, y: 0, z: 0, w: W, h: 450, d: Z, deckH: 350, studs: 7, note: '' },
      // Ghana queen 72 x 75 in, 8 or 10 in thick (owner 2026-12-22), R30 corners, on the deck, centred inside the rims and the footboard
      { kind: 'contents', name: 'Mattress', unit: 'in', x: 49, y: 350, z: 48, w: 72, d: 75, h: 8, radius: 30, clear: 25, open: 'none', cornerR: 60, corners: 'front', note: 'Ghana queen, 8 or 10 in thick' }
    ] };
  }
  /* BUNK (owner 2026-12-23, from a client's render; rebuilt his way 2026-12-24). Hardwood carries it, laminate covers it: four 2x5
   * posts (planed 36 x 120, measured by the owner) stand on the floor, flat inside two 72 thick end walls (18 + 36 + 18). The 2x5 beams sit on shoulders
   * cut in the posts (36 deep, 120 high, facing the room so they lift in from the front); bolts only stop them moving. Cross rails
   * lie on ledgers. The back post at the stairs stops under its beam, so the way in stays open.
   * x: stairs 0-600, end wall to 672, bed 1930 (75 in + 25) to 2602, end wall to 2674, bookshelf to 2974. z: front of the stairs 0,
   * lower bed from 654 (1146 deep), upper bed from 806 (994), the wall 1800. Lower 42 x 75 in, upper 36 x 75 x 6 in, room 3000
   * high, 3550 wide. Guard 162 over a 6 in mattress; slots 70 high; way in from the stairs 380 wide. */
  function bunk() {
    var mk = function (kind, step, name, facing, x, y, z, w, h, d, o) { var p = { kind: kind, step: step, name: name, facing: facing, x: x, y: y, z: z, w: w, note: '' }, k; if (h) p.h = h; if (d) p.d = d; for (k in o) p[k] = o[k]; return p; };
    var P = function (step, name, facing, x, y, z, w, h, o) { return mk('panel', step, name, facing, x, y, z, w, h, 0, Object.assign({ layers: 1, dbl: 0, band: 'all' }, o)); };
    var T = function (step, name, x, y, z, w, h, d, o) { return mk('timber', step, name, 'front', x, y, z, w, h, d, Object.assign({ n: 1 }, o)); };
    var S1 = 'End walls', S2 = 'Platforms', S3 = 'Beams and rails', S4 = 'Upper deck and guards', S5 = 'Bed side and drawers', S6 = 'Bookshelf', S7 = 'Stairs';
    var TT = 36, wall = 1800, ZF = 654, ZU = 806, A = 600, B = A + 36 + TT, IN = 1930, E = B + IN, G = E + 36 + TT;   // TT the planed timber's thickness
      // A-B and E-G the end walls
    var SB = (wall - ZU - 54) / 2;   // one bay of the bookshelf
    var ZP = ZU + 18, DW = wall - ZP, PX = A + 18, QX = E + 18, BY = 1548, DK = 1686;          // ZP front of the posts, BY shoulder, DK deck
    var notch = { notchY: BY, notchH: 120, notchD: TT, note: 'shoulder ' + TT + ' × 120 facing the room, its floor 1548 up: the beam sits on it' };
    var steps = {};
    steps[S1] = ['Use dry hardwood only, planed to 36 × 120. Check every length: if it is thicker or thinner, the 72 end walls change with it.', 'Cut the shoulders in the posts before anything is covered. The back post at the stairs has none: it stops at 1548 and the beam sits on top of it.', 'Lay the outer lining good face down, with the two posts and the end rail on it. Glue, then screw through the posts and the rail into the lining: 50 mm screws, every 150. No screw shows outside.', 'Last on each end wall, once the lower lining is on: glue the face strip over the front edges and the post, and clamp it on the bench until it sets. Sand its back first. It carries no weight, so it needs no screws.', 'Sand the laminate where the lower lining meets the posts. Glue it on, screw it below 500 off the floor (the platform and mattress hide those), and clamp it well above that. If you cannot clamp it, use screws with matching caps: this panel stops the bed swaying, so never leave it on weak glue.', 'Leave the two upper linings and the top strips until the deck is on.'];
    steps[S2] = ['Build the front platform: glue the mid divs in pairs, notch the sides and mid divs for the L profile, and check it is square.', 'Stand the back grid behind it and screw its top down level, at 350.', 'Stand the end walls against the two ends of the platforms and bolt them together from inside the bays.', 'Screw the lower back rail into the wall, below 540 off the floor so the mattress hides the screws.'];
    steps[S3] = ['Lay the ceiling panel on the two lower linings, good face down, and screw its ends down into their top edges.', 'Lift the front and back beams on to the shoulders from the room side. Fix each end with two M10 × 100 coach screws into the post.', 'Glue and screw a ledger inside each beam, flush with its bottom. Then hold the ceiling panel from above: 50 mm screws down through the ledgers, heads sunk 10 deep. Test one first so the point does not come through. Never screw it up from the bed.', 'Drop the seven cross rails on to the ledgers, evenly spaced, and screw each end down at an angle into the ledger.', 'Fix the back beam to the wall near both ends with steel angle brackets, above the ceiling panel where they do not show.'];
    steps[S4] = ['Rout the slots in both guard layers. Band the slots and the cut edges of the way in by hand, then sand every edge a child can reach smooth.', 'Before the deck goes on, stand the front guard against the beam and screw it from behind, through the beam, 45 mm screws, reaching in between the cross rails.', 'With the deck still on the floor, stand the back guard on its back edge and screw it from underneath. Lift the two on together and screw the deck to the beams and rails: the mattress hides those screws.', 'Glue the inner layer behind the guard with the slots lined up. Screw it from inside with 30 mm screws, no higher than 130 above the deck so the mattress hides them, and clamp the top through the slots.', 'At the way in, screw the cleat to the outer lining from inside, then screw through the cleat into the closing strip, 55 mm.', 'Stand the upper linings on the deck. Glue them to the posts and screw them no higher than 130 above the deck.', 'Glue the top strips on. Glue the sill too, and add two screws with matching caps, because it gets stepped on. Then screw the back guard into the wall, low down behind the mattress.'];
    steps[S5] = ['Screw a cleat to each end of the front platform, from inside the end bays, level with the underside of its top. Glue the end caps on and screw them from underneath, up through the cleats, 50 mm screws.', 'Cut the long hole in the bed side on the bench and check it against the platform. Band the top edge of the hole by hand: it shows in the finger gap. Leave its ends and bottom bare, or the fronts get tight. Screw the doubling strip to it from behind. Sand the laminate where the strip sits, glue the bed side to the platform front and the strip to the top, then screw up from inside the bays into the strip. Band the doubled top edge once the glue is dry.', 'Fit the L profile, runners and drawer boxes, then the fronts, screwed from inside the boxes: 2 mm between fronts, 35 mm finger gap at the top.'];
    steps[S6] = ['Every screw goes in straight: no pocket holes. Leave the top off the lower unit. Screw the long cleat inside the open side and down into the bottom, 60 mm screws. Screw the two short cleats inside the front corners, then the blank front from inside through them, 50 mm. It finishes in line with the drawer fronts.', 'Stand the lower unit against the end wall and screw it on from inside with 70 mm screws, into the posts: within 120 of the room wall, and between 865 and 965 out from it. Between the posts the end wall is hollow. Then fit its top and screw it only where the bookshelf will cover it.', 'Screw the four shelf cleats to the inside of the front side, and four to the back bay face of the divider, 30 mm screws, banded edges showing. Screw up through the bottom into the divider.', 'Front bay shelves first: glue them on their cleats and screw through the divider into their other ends. The back bay shelves then cover those screws: glue them on their cleats and screw through the back side, which goes against the wall.', 'Screw the back side to the bottom and glue the front side to it. Screw the top on from above.', 'Fit the two fixing rails under its top, banded edge down. Stand it on the lower unit, shelves facing out into the room, and screw through the rails and the lining into the posts, 70 mm screws with matching caps. This is what stops it tipping.'];
    steps[S7] = ['Mark the steps on each side panel and saw them out. Band the upright edges, the front one too. The flat ones sit under the treads.', 'Every screw goes in straight, from inside: no pocket holes. Screw the hardwood cleats to the inside of the side panels first, 50 mm screws where they are 36 thick, 60 where they are 45. Test one: the point must not come through the side.', 'Build each box from the lowest step up. Screw each tread from underneath, up through its two cleats, 60 mm. Screw the riser above it from behind into the back edge of the tread, 50 mm, and glue its top. Glue the bearers and screw them from behind into the ends of the cleats. The treads rest on the sides, so the screws only hold them down.', 'First three treads: glue the lower layer under each and screw up through it, 30 mm. The stair floor is screwed down through the short cleats behind the lowest drawer, and glued at the front.', 'Screw both backs on last, straight through their back faces into the upright cleats: the wall and the other box hide them. Leave the tall riser at the front of the back box off.', 'Stand the back box in place, reach in through its open front and screw it to the back post, 70 mm screws within 120 of the room wall. Then screw its tall riser on from the front into the upright cleats, below 700, where the front box covers the screws.', 'Push the front box up to it. Through the lowest drawer opening, screw it to the front post, 70 mm screws between 920 and 965 out from the room wall and below 180 off the floor, and to the back box through its back.', 'Fit the side-mount runners, slide in the three drawers (the lowest is the deepest), then screw on the fronts from inside with an even gap. Use flush pulls: a handle on a stair trips people. Fit the steel handrail (Hammerite black) on the open side.'];
    // CLEATS (owner 2026-12-29: no pocket-hole jig in the workshop): every hidden joint is a straight screw through a cleat or a covered face
    var shelfCleats = [], stairCleats = [], RS = DK / 9, up = function (name, y, z, h) { return T(S7, name, 18, y, z, 45, h, TT, { n: 2, span: 564, note: 'upright, screwed to the inside of both sides' }); };
    for (var sc = 1; sc <= 4; sc++) [['front side', ZU + 18], ['divider', ZU + 18 + SB + 18]].forEach(function (e) {
      shelfCleats.push(P(S6, 'Shelf cleat ' + sc + ', ' + e[0], 'front', G, 368 + sc * 1614 / 5 - 9 - 45, e[1], 270, 45, { note: 'under the end of the shelf, 30 back from its front edge' }));
    });
    for (var tc = 3; tc < 8; tc++) stairCleats.push(T(S7, 'Tread cleat, step ' + (tc + 1), 18, RS * (tc + 1) - 18 - 45, tc * 225 + 18, TT, 45, 189, { n: 2, span: 564, note: 'under the tread, one each side, screwed to the inside of the sides' }));
    stairCleats.push(T(S7, 'Stair floor cleat', 18, 18, 590, TT, 45, 250, { n: 2, span: 564, note: 'on the stair floor behind the lowest drawer, one each side' }),
      up('Front box back cleat', 63, 846, 300), up('Back box back cleat', 0, 1746, 1400), up('Tall riser cleat', 0, 918, 700));
    return { name: 'Bunk bed with stairs and bookshelf', steps: steps, blocks: [
      T(S1, 'Front post, stairs end', PX, 0, ZP, TT, 1982, 120, notch),
      T(S1, 'Back post, stairs end', PX, 0, wall - 120, TT, BY, 120, { note: 'stops under the beam, which sits on top of it' }),
      T(S1, 'Front post, shelf end', QX, 0, ZP, TT, 1982, 120, notch),
      T(S1, 'Back post, shelf end', QX, 0, wall - 120, TT, 1982, 120, notch),
      T(S1, 'End rail, stairs end', PX, BY, ZP + 120, TT, 120, DW - 240, { note: 'between the posts' }),
      T(S1, 'End rail, shelf end', QX, BY, ZP + 120, TT, 120, DW - 240, { note: 'between the posts' }),
      P(S1, 'Outer lining, stairs end', 'left', A, 0, ZP, DW, 2000, { openN: 1, openW: 398, openH: 314, openY: DK, openX: 0, band: 'top', note: 'screwed from inside, through the posts; the opening is the way in from the stairs, open at the top and at the wall; band its two cut edges by hand' }),
      P(S1, 'Lower lining, stairs end', 'right', B - 18, 0, ZP, DW, 1530, { band: 'none', note: 'glued to the posts, screws only below 500 off the floor' }),
      P(S1, 'Lower lining, shelf end', 'left', E, 0, ZP, DW, 1530, { band: 'none', note: 'glued to the posts, screws only below 500 off the floor' }),
      P(S1, 'Outer lining, shelf end', 'right', G - 18, 0, ZP, DW, 2000, { band: 'top', note: 'screwed from inside, through the posts' }),
      platform(S2, 'Front platform', 'front', B, ZF + 18, IN),
      { kind: 'grid', step: S2, name: 'Back platform grid', facing: 'front', x: B, y: 0, z: ZF + 618, w: IN, h: 332, d: wall - ZF - 618, cross: 7, ends: true, note: '' },
      { kind: 'deck', step: S2, name: 'Back platform top', facing: 'front', x: B, y: 332, z: ZF + 618, w: IN, d: wall - ZF - 618, band: 'none', note: 'level with the front platform' },
      P(S2, 'Lower back rail', 'front', B, 350, wall - 18, IN, 300, { band: 'top', note: 'keeps the mattress off the wall; screwed to the wall below 540, behind the mattress' }),
      { kind: 'deck', step: S3, name: 'Ceiling panel', facing: 'front', x: B - 18, y: 1530, z: ZP, w: IN + 36, d: DW, band: 'none', note: 'its ends lie on the lower linings, good face down; screwed from above, through the ledgers' },
      T(S3, 'Front beam', PX, BY, ZP, QX + TT - PX, 120, TT, { note: 'its ends sit on the posts' }),
      T(S3, 'Back beam', PX, BY, wall - 120, QX + TT - PX, 120, TT, { note: 'its ends sit on the posts' }),
      T(S3, 'Front ledger', B - 18, BY, ZP + TT, IN + 36, 45, TT, { note: 'glued and screwed inside the beam, flush with its bottom' }),
      T(S3, 'Back ledger', B - 18, BY, wall - 120 - TT, IN + 36, 45, TT, { note: 'glued and screwed inside the beam, flush with its bottom' }),
      T(S3, 'Cross rail', B - 18, BY + 45, ZP + TT, TT, 75, DW - 120 - TT, { n: 7, span: IN + 36, note: 'lies on the ledgers, level with the top of the beams; screwed down at an angle into them' }),
      { kind: 'deck', step: S4, name: 'Upper deck', facing: 'front', x: B - 18, y: 1668, z: ZP, w: IN + 36, d: DW, band: 'none', note: 'drill a few 25 mm holes so the mattress can breathe' },
      P(S4, 'Front guard', 'front', A, 1530, ZU, G - A, 470, { openN: 3, openW: 540, openH: 70, openY: 320, openX: 113, openGap: 114, note: 'covers the beam and the posts; screwed from behind, through the beam' }),
      P(S4, 'Front guard, inner layer', 'front', B, DK, ZP, IN, 314, { openN: 3, openW: 540, openH: 70, openY: 164, openX: 113 - 36 - TT, openGap: 114, note: 'glued behind the front guard, slots lined up; screws no higher than 130 above the deck' }),
      P(S4, 'Back guard', 'front', B, DK, wall - 18, IN, 314, { note: 'screwed from under the deck before the deck goes on, then to the wall behind the mattress' }),
      P(S4, 'Upper lining, stairs end', 'right', B - 18, DK, ZP, DW - 398, 314, { note: 'stands on the deck; glued to the posts, screws no higher than 130 above the deck' }),
      P(S4, 'Upper lining, shelf end', 'left', E, DK, ZP, DW, 314, { band: 'top', note: 'stands on the deck; glued to the posts, screws no higher than 130 above the deck' }),
      P(S4, 'Way in, closing strip', 'back', PX, 1668, wall - 416, TT, 314, { band: 'none', note: 'closes the end wall at the way in; screwed from inside, through its cleat' }),
      T(S4, 'Way in, cleat', PX, 1668, wall - 416 - 45, TT, 314, 45, { note: 'inside the end wall, behind the closing strip; screwed to the outer lining' }),
      { kind: 'deck', step: S4, name: 'Way in, sill', facing: 'front', x: PX, y: 1668, z: wall - 398, w: TT, d: 398, band: 'none', note: 'over the end rail and the beam, level with the deck; glued, plus two screws with caps' },
      { kind: 'deck', step: S4, name: 'Top strip, stairs end', facing: 'front', x: PX, y: 1982, z: ZP, w: TT, d: DW - 398, band: 'front', note: 'between the linings, over the post; glued, the banded end at the way in' },
      { kind: 'deck', step: S4, name: 'Top strip, shelf end', facing: 'front', x: QX, y: 1982, z: ZP, w: TT, d: DW, band: 'none', note: 'between the linings, over the posts; glued' },
      P(S5, 'Bed side', 'front', A, 0, ZF, G - A, 450, { dbl: 100, cutFrom: 'Front platform' }),
      T(S5, 'End cap cleat, stairs end', B - 45, 296, ZF + 18, 45, TT, ZU - ZF - 18, { note: 'screwed to the platform side from inside the bay' }),
      T(S5, 'End cap cleat, shelf end', E, 296, ZF + 18, 45, TT, ZU - ZF - 18, { note: 'screwed to the platform side from inside the bay' }),
      { kind: 'deck', step: S5, name: 'End cap, stairs end', facing: 'front', x: A, y: 332, z: ZF + 18, w: B - A, d: ZU - ZF - 18, band: 'none', note: 'fills the top in front of the end wall; screwed from underneath, through its cleat' },
      { kind: 'deck', step: S5, name: 'End cap, shelf end', facing: 'front', x: E, y: 332, z: ZF + 18, w: B - A, d: ZU - ZF - 18, band: 'none', note: 'fills the top in front of the end wall; screwed from underneath, through its cleat' },
      P(S1, 'Face strip, stairs end', 'front', A, 0, ZU, B - A, 1530, { note: 'covers the edge of the end wall; glued and clamped on the bench, no screws' }),
      P(S1, 'Face strip, shelf end', 'front', E, 0, ZU, G - E, 1530, { note: 'covers the edge of the end wall; glued and clamped on the bench, no screws' }),
      { kind: 'box', step: S6, name: 'Bookshelf base', facing: 'front', x: G, y: 0, z: ZF + 18, w: 300, h: 350, d: wall - ZF - 18, base: 'grid', baseH: 70, cross: 0, bays: 1, shelves: 0, drawers: 0, fronts: 'inset', back: 'none', note: '' },
      P(S6, 'Bookshelf base front', 'front', G, 0, ZF, 300, 350, { note: 'blank, in line with the drawer fronts; screwed from inside, through the cleats' }),
      T(S6, 'Bookshelf base cleat, left', G + 18, 88, ZF + 18, 45, 244, TT, { note: 'inside the front corner, screwed to the side' }),
      T(S6, 'Bookshelf base cleat, right', G + 300 - 18 - 45, 88, ZF + 18, 45, 244, TT, { note: 'inside the front corner, screwed to the side' }),
      T(S6, 'Bookshelf base cleat, long', G + 300 - 18 - TT, 88, ZF + 60, TT, 45, 1060, { note: 'along the bottom of the open side, screwed to both' }),
      P(S6, 'Bookshelf fixing rail, front', 'right', G, 1902, ZU + 18, SB, 80, { band: 'top', note: 'under the top, banded edge down; screwed through the lining into the post' }),
      P(S6, 'Bookshelf fixing rail, back', 'right', G, 1902, wall - 18 - SB, SB, 80, { band: 'top', note: 'under the top, banded edge down; screwed through the lining into the post' }),
      { kind: 'box', step: S6, name: 'Bookshelf', facing: 'right', x: G, y: 350, z: ZU, w: wall - ZU, h: 1650, d: 300, base: 'none', baseH: 0, cross: 0, bays: 2, shelves: 4, drawers: 0, fronts: 'inset', back: 'none', note: 'no screws through the front side: its shelves sit on cleats' },
      { kind: 'stairs', step: S7, name: 'Stairs', facing: 'front', x: 0, y: 0, z: 0, w: 600, h: DK, steps: 8, going: 225, drawers: 3, note: 'straight screws from inside through the cleats, none through the open side or the treads' },
      { kind: 'contents', name: 'Lower mattress', unit: 'in', x: B + 12, y: 350, z: ZF + 48, w: 75, d: 42, h: 8, radius: 30, clear: 25, open: 'none', cornerR: 0, corners: 'front', note: 'one and a half, 42 × 75 in' },
      { kind: 'contents', name: 'Upper mattress', unit: 'in', x: B + 12, y: DK, z: ZP + 31, w: 75, d: 36, h: 6, radius: 30, clear: 25, open: 'none', cornerR: 0, corners: 'front', note: 'single, 36 × 75 in, 6 in thick at most: a thicker one makes the guard rail too low' }
    ].concat(shelfCleats, stairCleats) };
  }
  function boxOnly() {
    return { name: 'One box', blocks: [{ kind: 'box', name: 'Box 1', facing: 'front', x: 0, y: 0, z: 0, w: 1200, h: 720, d: 450, base: 'grid', baseH: 100, cross: 3, bays: 2, shelves: 1, drawers: 0, fronts: 'inset', back: 'thin', note: '' }] };
  }
  var STARTERS = { bed: bed, bunk: bunk, box: boxOnly };

  function blank(kind, i) {
    var n = { box: 'Box', grid: 'Grid', deck: 'Deck', panel: 'Panel', contents: 'Contents', timber: 'Timber', stairs: 'Stairs', curve: 'Curved end' }[kind] + ' ' + i;
    if (kind === 'contents') return { kind: 'contents', name: n, unit: 'mm', x: 0, y: 0, z: 0, w: 600, d: 400, h: 400, radius: 0, clear: 25, open: 'front', cornerR: 0, corners: 'front', note: '' };
    if (kind === 'timber') return { kind: 'timber', name: n, facing: 'front', x: 0, y: 0, z: 0, w: 36, h: 1200, d: 120, n: 1, span: 0, notchY: 0, notchH: 0, notchD: 0, note: '' };
    if (kind === 'stairs') return { kind: 'stairs', name: n, facing: 'front', x: 0, y: 0, z: 0, w: 600, h: 1500, steps: 7, going: 225, drawers: 0, note: '' };
    if (kind === 'curve') return { kind: 'curve', name: n, facing: 'front', x: 0, y: 0, z: 0, w: 1200, h: 450, d: 96, deckH: 350, studs: 5, note: '' };
    if (kind === 'box') return { kind: 'box', name: n, facing: 'front', x: 0, y: 0, z: 0, w: 900, h: 720, d: 450, base: 'grid', baseH: 100, cross: 3, bays: 1, shelves: 1, drawers: 0, fronts: 'inset', back: 'thin', note: '' };
    if (kind === 'grid') return { kind: 'grid', name: n, facing: 'front', x: 0, y: 0, z: 0, w: 1200, h: 100, d: 450, cross: 4, ends: true, note: '' };
    if (kind === 'deck') return { kind: 'deck', name: n, facing: 'front', x: 0, y: 100, z: 0, w: 1200, d: 450, band: 'none', note: '' };
    return { kind: 'panel', name: n, facing: 'front', x: 0, y: 0, z: 0, w: 1200, h: 600, layers: 1, dbl: 0, band: 'all', cutFrom: '', note: '' };
  }

  var api = { FSHOP: FSHOP, RUNNERS: RUNNERS, UNDER: UNDER, FACING: FACING, build: build, cutList: cutList, footprint: footprint, STARTERS: STARTERS, blank: blank };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SmartFurniture = api;
})(typeof window !== 'undefined' ? window : this);
