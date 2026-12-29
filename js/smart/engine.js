/* © 2015–2026 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see https://neewoodygh.com/terms */
/* Smart Generator engine (step 2 of docs/tools/smart-cutlist-plan.md, started 2026-11-19).
 *
 * POSITIONS FIRST: every part is placed as a box in 3D (mm; x = left to right, y = floor up,
 * z = carcass front (0) to back), and the cut list is READ OFF those boxes. The cut list and the
 * 3D model therefore cannot disagree, which is the trap the wardrobe cutlist fell into (sizes first,
 * positions fitted on afterwards). clashes() lists parts that run into each other.
 *
 * Construction rules follow the owner's standard as settled in the wardrobe cutlist (2026-11-17..19):
 * full-overlay doors split shared dividers; inset back in a groove (member's depth, 1 mm play);
 * drawer boxes = opening - runner gap (27), front/back full width, sides between, base under;
 * drawers behind a door go in a separate chest (set back 80, 60 fillers, face strip = gap + overlap,
 * fronts between the strips with 3 mm gaps); subframe gridwork between full-height sides (or a
 * separate plinth under box units), mid-rails sandwiched, set back shortens the frame, glued face.
 *
 * Plain script: in a browser it sets window.SmartEngine. (The repo's package.json is "type":"module", so Node
 * treats this file as ESM; tests load it in a browser page, see scripts/test-smart-engine.mjs.)
 * No UI here. Same box shape as js/cutlist-3d.js, so Cutlist3D.mount(host, boxes) can show it. */
(function (root) {
  'use strict';

  var SHOP = {                      // the standard; a member's own values override these
    thick: 18, backType: 'inset', backThick: 3, groove: 8,
    shelfClear: 2, shelfSetback: 50, edgeClear: 2, doorGap: 2, topGap: 2, botGap: 2, doorThick: 18,
    runGap: 27, boxSetback: 100,
    chest: { set: 80, gap: 60, over: 9, fgap: 3 },
    sub: { mode: 'built', h: 100, style: 'setback', setback: 60, thick: 18, gap: 3, midRails: 'auto' },
    end: { type: 'flush', left: true, right: true, thick: 18, extendH: 50, extendD: 0, scribe: 30 },
    pelmet: { on: false, h: 80 }
  };
  var RUNNERS = [600, 550, 500, 450, 400, 350, 300, 250];

  function R(n) { return Math.round(n); }
  function floor(n) { return Math.floor(n + 1e-9); }
  function isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }
  function merge(a, b) {            // deep copy of a with b's values laid over it
    var o = {}, k; b = b || {};
    for (k in a) o[k] = isObj(a[k]) ? merge(a[k], b[k]) : (b[k] !== undefined ? b[k] : a[k]);
    for (k in b) if (!(k in a)) o[k] = b[k];
    return o;
  }
  function autoMidRails(uw) {
    if (uw <= 700) return 2; if (uw <= 900) return 3; if (uw <= 1200) return 4;
    if (uw <= 1600) return 5; if (uw <= 2000) return 6; if (uw <= 2400) return 7;
    return Math.ceil(uw / 350) + 1;
  }

  // One wardrobe unit run. spec: { w, h, d, units, sections:[{zones:[{type,h,shelves,drawers}], door:{on,count,type,bottom}}],
  // shop: overrides of SHOP }. Zones are listed top to bottom (as in the cutlist); they are STACKED FROM THE BOTTOM
  // at their real heights and the top zone takes whatever height is left, so a drawer chest sits on the carcass bottom.
  // A drawers zone may carry front (owner 2026-12-29): 'behind' = the separate chest behind a door; 'over' = no chest, the
  // drawers run on the section's own sides and their fronts lie in line with the doors; 'in' = the same, with the fronts
  // set inside the opening. With 'over' and 'in' a fixed shelf closes the space above (and below), and the doors cover
  // only the other spaces. Without front (designs from before): a chest if the section has a door, overlay fronts if not.
  function wardrobe(spec) {
    var s = merge(SHOP, spec.shop || {});
    var t = s.thick, w = spec.w, h = spec.h, d = spec.d, U = spec.units || 1;
    var secs = spec.sections || [], n = secs.length;
    var sub = s.sub, sep = sub.mode === 'separate', tkH = sub.h, tk = sub.thick;
    var boxes = [], warn = [];

    function add(name, tag, kind, x, y, z, bw, bh, bd, cut, note) {
      // cut = [first, second] axes ('x','y','z') naming the panel's two cut sizes in cut-list order
      var ext = { x: bw, y: bh, z: bd };
      boxes.push({ name: name, tag: tag, kind: kind || tag, x: x, y: y, z: z, w: bw, h: bh, d: bd,
        cut: [R(ext[cut[0]]), R(ext[cut[1]])], note: note || '' });
    }

    var carcH = h - tkH, innerH = carcH - 2 * t;
    var panelD = s.backType === 'inset' ? d - s.backThick : d;
    var unitW = w / U, spu = Math.ceil(n / U), divs = spu - 1;
    var openW = (unitW - 2 * t - divs * t) / spu;
    var topBotW = R(unitW - 2 * t);
    var grooveIn = Math.max(0, s.groove - 1);
    var setb = sub.style === 'setback' ? sub.setback : 0;
    var midN = sub.midRails === 'auto' ? autoMidRails(unitW) : sub.midRails;
    var railL = sep ? R(unitW) : topBotW;
    var sideH = sep ? R(carcH) : R(h), sideY = h - sideH;

    function shows(sc, z) {          // 'over' | 'in' | '' (a chest, or a design from before the choice)
      if (z.type !== 'drawers' || !(z.drawers > 0) || (z.front !== 'over' && z.front !== 'in' && z.front !== 'behind')) return '';
      if (!(sc.door && sc.door.on)) return z.front === 'in' ? 'in' : 'over';
      return z.front === 'behind' || sc.door.type === 'sliding' ? '' : z.front;   // sliding doors cover the whole height
    }
    function hasFront(sc) { return !!sc && ((sc.door && sc.door.on) || sc.zones.some(function (z) { return z.type === 'drawers' && z.drawers > 0 && shows(sc, z) !== 'in'; })); }
    function edgeOv(si, side) {      // how far a front covers the panel on that side
      var nb = si + side;
      if (nb < 0 || nb >= n) return t - s.edgeClear;
      if (Math.floor(si / spu) !== Math.floor(nb / spu)) return t - s.edgeClear;
      return hasFront(secs[nb]) ? (t - s.doorGap) / 2 : t - s.edgeClear;
    }
    function span(si) { return openW + edgeOv(si, -1) + edgeOv(si, 1); }

    for (var u = 0; u < U; u++) {
      var x0 = u * unitW;
      // carcass: sides (to the floor, or on the plinth), top and bottom between them, dividers between top and bottom
      add('Side Panel', 'carcass', '', x0, sideY, 0, t, sideH, d, ['y', 'z'], sep ? 'box side, stands on the plinth' : 'full height to the floor, screwed to the subframe from inside');
      add('Side Panel', 'carcass', '', x0 + unitW - t, sideY, 0, t, sideH, d, ['y', 'z']);
      add('Top Panel', 'carcass', '', x0 + t, h - t, 0, topBotW, t, R(panelD), ['x', 'z']);
      add('Bottom Panel', 'carcass', '', x0 + t, tkH, 0, topBotW, t, R(panelD), ['x', 'z'], 'sits on the subframe, between the sides');
      for (var k = 1; k <= divs; k++) add('Internal Divider', 'carcass', '', x0 + t + k * openW + (k - 1) * t, tkH + t, 0, t, R(innerH), R(panelD), ['y', 'z']);
      if (s.backType === 'inset') add('Back Panel (Inset groove ' + s.backThick + 'mm)', 'carcass', 'back', x0 + t - grooveIn, tkH + t - grooveIn, panelD, R(topBotW + 2 * grooveIn), R(innerH + 2 * grooveIn), s.backThick, ['x', 'y'], s.groove + 'mm groove, 1mm play each side');
      else add('Back Panel (Nail-on ' + s.backThick + 'mm)', 'carcass', 'back', x0, tkH, d, R(unitW), R(carcH), s.backThick, ['x', 'y']);
      // subframe gridwork: face at the set back, front rail behind it, mid-rails sandwiched, back rail at the back
      var rx = x0 + (unitW - railL) / 2, mrLen = R(d - (setb + tk) - 2 * tk);
      add('Subframe Face Panel (Toe Kick)', 'frame', '', rx, 0, setb, railL, R(tkH - sub.gap), tk, ['x', 'y'], 'glued to the front rail (or screwed from inside) to hide the rail screws');
      add('Subframe Front Rail', 'frame', '', rx, 0, setb + tk, railL, tkH, tk, ['x', 'y']);
      add('Subframe Back Rail', 'frame', '', rx, 0, d - tk, railL, tkH, tk, ['x', 'y']);
      for (var m = 0; m < midN; m++) {
        var mx = midN > 1 ? rx + m * (railL - tk) / (midN - 1) : rx + railL / 2;
        add('Subframe Mid-Rail', 'frame', '', mx, 0, setb + 2 * tk, tk, tkH, mrLen, ['z', 'y']);
      }
    }

    secs.forEach(function (sec, si) {
      var sn = 'Sec ' + (si + 1), u = Math.floor(si / spu), j = si % spu;
      var sx = u * unitW + t + j * (openW + t), lov = edgeOv(si, -1);
      var floorY = tkH + t, ceilY = h - t;
      // stack zones from the bottom at their real heights; the top zone takes what is left
      var zs = sec.zones.slice(), y = floorY, regions = [], sh = zs.map(function (z) { return shows(sec, z); }), fixed = [], nFix = 0;
      for (var zi = zs.length - 1; zi >= 0; zi--) {
        var zh = zi === 0 ? ceilY - y : Math.min(zs[zi].h, ceilY - y);
        regions[zi] = { y: y, h: zh }; y += zh;
        if (zi > 0 && (sh[zi] || sh[zi - 1])) {   // drawers that show: a fixed shelf between them and the next space
          add('Shelf, fixed (' + sn + ')', 'shelf', '', sx, y, 0, R(openW), t, R(panelD), ['x', 'z'], 'screwed through the sides, front edge flush: closes the drawers off and ties the sides together');
          fixed[zi] = y; y += t; nFix++;       // fixed[i] = the shelf on top of space i
        }
      }
      // where a front ends at the shelf on top of space i: both sides have fronts = they share its edge, one side = covers it
      var D0 = sec.door || {}, doorOn = !!D0.on && D0.type !== 'sliding';
      function covers(i) { return sh[i] === 'over' || (!sh[i] && doorOn); }
      function topOf(i) { return i === 0 ? h - s.topGap : covers(i - 1) ? fixed[i] + (t - s.doorGap) / 2 : fixed[i] + t - s.topGap; }
      function botOf(i) {
        if (i === zs.length - 1) return !sh[i] && D0.on && D0.bottom !== 'panel' ? s.botGap : tkH + s.botGap;   // drawers never cover the toe kick (owner 2026-12-29)
        return covers(i + 1) ? fixed[i + 1] + (t + s.doorGap) / 2 : fixed[i + 1] + s.botGap;
      }
      var sumZ = zs.reduce(function (a, z) { return a + (z.h || 0); }, 0) + nFix * t;
      if (sumZ > innerH + 1) warn.push(sn + ': zones add up to ' + sumZ + 'mm but the inside is ' + R(innerH) + 'mm tall');

      zs.forEach(function (z, zi) {
        var rg = regions[zi];
        if (z.type === 'shelves' && z.shelves > 0) {
          for (var i = 1; i <= z.shelves; i++)
          {
            // adjustable shelves are cut full width and trimmed when fitted (owner 2026-12-16, as in kitchens): the 3D
            // box keeps the clearance, the cut size does not
            add('Shelf (' + sn + ')', 'shelf', '', sx + s.shelfClear, rg.y + i * rg.h / (z.shelves + 1) - t / 2, s.shelfSetback, R(openW - 2 * s.shelfClear), t, R(d - s.shelfSetback), ['x', 'z'], 'adjustable: cut the full opening width, then trim ' + s.shelfClear + ' off each end when fitting');
            boxes[boxes.length - 1].cut = [R(openW), R(d - s.shelfSetback)];
          }
        } else if (z.type === 'hanging') {
          boxes.push({ name: 'Hanging rail', tag: 'hw', kind: 'hw', x: sx + 15, y: rg.y + rg.h - 70, z: d / 2 - 12, w: openW - 30, h: 25, d: 25, cut: null, hardware: true });
        } else if (z.type === 'drawers' && z.drawers > 0) {
          var nd = z.drawers, zH = z.h || rg.h;   // the top space has no height of its own: it takes the rest
          if (sh[zi]) {
            // drawers that show: boxes on the section's own sides, 6 clear under and over each one
            var over = sh[zi] === 'over', g = s.chest.fgap, inD = over ? panelD : panelD - t;
            var run = RUNNERS.filter(function (L) { return L <= inD - 10; })[0], bwS = R(openW - s.runGap);
            var fw = over ? floor(span(si)) : floor(openW - 2 * g), hi = over ? topOf(zi) : 0, lo = over ? botOf(zi) : 0;
            var step = over ? rg.h / nd : (rg.h - g) / nd, bhS = R(over ? step - 30 : step - g - 6 - t);
            if (!run) { warn.push(sn + ': too shallow for drawer runners (the shortest are 250 mm).'); run = R(Math.max(100, inD - 10)); }
            if (openW < 250) warn.push(sn + ': only ' + R(openW) + ' mm wide inside, too narrow for drawers.');
            if (bhS < 50) { warn.push(sn + ': the drawers come out too shallow. Use fewer drawers or give them more height.'); bhS = Math.max(10, bhS); }
            for (var c = 0; c < nd; c++) {
              if (over) {   // the lowest front covers the bottom panel's edge and stops above the toe kick, the top one goes up to the shelf
                var f0 = c === 0 ? lo : rg.y + c * step + s.doorGap / 2, f1 = c === nd - 1 ? hi : rg.y + (c + 1) * step - s.doorGap / 2;
                add('Drawer Front (' + sn + ')', 'drawer', 'front', sx - lov, f0, -s.doorThick, fw, floor(f1 - f0), s.doorThick, ['x', 'y'], 'in line with the doors, screwed on from inside the box');
                box(sx + (openW - bwS) / 2, rg.y + c * step + 6, 0, bwS, bhS, run);
              } else {
                add('Drawer Front (' + sn + ')', 'drawer', 'front', sx + g, rg.y + g + c * step, 0, fw, floor(step - g), t, ['x', 'y'], 'set inside the opening, ' + g + 'mm clear all round');
                box(sx + (openW - bwS) / 2, rg.y + g + c * step + 3, t, bwS, bhS, run);
              }
            }
          } else if (sec.door && sec.door.on) {
            // drawers behind a door: their own chest, set back from the front
            var C = s.chest, chH = R(zH), chW = R(openW - 2 * C.gap), chD = R(panelD - C.set);
            var cx = sx + C.gap, cz = C.set, inW = chW - 2 * t, fsW = R(C.gap + C.over);
            var cfW = floor(openW - 2 * fsW - 2 * C.fgap), slot = chH / nd, cfH = R(R(chH / nd) - s.doorGap);
            var runner = RUNNERS.filter(function (L) { return L <= chD - 10; })[0] || R(chD - 10);
            var bw = R(inW - s.runGap), bh = R((chH - 2 * t) / nd - 24), cn = 'Drawer Chest (' + sn + ')';
            add(cn + ' Side', 'drawer', '', cx, rg.y, cz, t, chH, chD, ['y', 'z'], 'chest set back ' + C.set + 'mm from the carcass front');
            add(cn + ' Side', 'drawer', '', cx + chW - t, rg.y, cz, t, chH, chD, ['y', 'z']);
            add(cn + ' Top/Bottom', 'drawer', '', cx + t, rg.y, cz, R(inW), t, chD, ['x', 'z'], 'between the chest sides');
            add(cn + ' Top/Bottom', 'drawer', '', cx + t, rg.y + chH - t, cz, R(inW), t, chD, ['x', 'z']);
            add(cn + ' Filler Strip', 'drawer', '', sx, rg.y, cz, R(C.gap), chH, t, ['y', 'x'], 'screwed to the outside front of each chest side');
            add(cn + ' Filler Strip', 'drawer', '', sx + openW - C.gap, rg.y, cz, R(C.gap), chH, t, ['y', 'x']);
            add(cn + ' Face Strip', 'drawer', '', sx, rg.y, cz - t, fsW, chH, t, ['y', 'x'], 'glued to the filler, overlaps the chest side by ' + C.over + 'mm');
            add(cn + ' Face Strip', 'drawer', '', sx + openW - fsW, rg.y, cz - t, fsW, chH, t, ['y', 'x']);
            for (var a = 0; a < nd; a++) {
              add('Drawer Front (' + sn + ', inside)', 'drawer', 'front', sx + fsW + C.fgap, rg.y + a * slot + s.doorGap / 2, cz - t, cfW, cfH, t, ['x', 'y'], C.fgap + 'mm clear of the face strips');
              box(cx + (chW - bw) / 2, rg.y + t + a * (chH - 2 * t) / nd + 6, cz, bw, bh, runner);
            }
          } else {
            // outside drawers: overlay fronts the same width as a door here
            var oh = zH / nd, bw2 = R(openW - s.runGap), bh2 = R(R(oh) - 24), bd2 = R(d - s.boxSetback);
            var dfW = floor(span(si)), dfH = R(R(oh) - s.doorGap);
            for (var b = 0; b < nd; b++) {
              add('Drawer False Front (' + sn + ')', 'drawer', 'front', sx - lov, rg.y + b * oh + s.doorGap / 2, -s.doorThick, dfW, dfH, s.doorThick, ['x', 'y'], 'full overlay, same width as a single door here');
              box(sx + (openW - bw2) / 2, rg.y + b * oh + 6, 0, bw2, bh2, bd2);
            }
          }
        }
      });
      function box(bx, by, bz, bw, bh, bl) {   // base under, front and back full width, sides between
        add('Drawer Base (' + sn + ')', 'drawer', '', bx, by, bz, bw, t, bl, ['x', 'z'], 'box outside size');
        add('Drawer Box Front/Back (' + sn + ')', 'drawer', '', bx, by + t, bz, bw, bh, t, ['x', 'y'], 'full box width');
        add('Drawer Box Front/Back (' + sn + ')', 'drawer', '', bx, by + t, bz + bl - t, bw, bh, t, ['x', 'y']);
        add('Drawer Box Side (' + sn + ')', 'drawer', '', bx, by + t, bz + t, t, bh, R(bl - 2 * t), ['z', 'y'], 'between the box front and back');
        add('Drawer Box Side (' + sn + ')', 'drawer', '', bx + bw - t, by + t, bz + t, t, bh, R(bl - 2 * t), ['z', 'y']);
      }

      // doors
      var dr = sec.door || {};
      if (dr.on) {
        var nDoor = dr.count || 1;
        if (dr.type !== 'sliding') {
          var dW = floor((span(si) - (nDoor > 1 ? s.doorGap * (nDoor - 1) : 0)) / nDoor);
          // one set of doors over each stretch of spaces without drawers that show (usually the whole height)
          for (var e = zs.length - 1; e >= 0; e--) {
            if (sh[e]) continue;
            var dY = botOf(e); while (e > 0 && !sh[e - 1]) e--;
            var dH = nFix ? floor(topOf(e) - dY) : R(topOf(e) - dY);
            if (dH < 100) warn.push(sn + ': only ' + dH + ' mm is left for the door next to the drawers. Make the drawers lower or leave the door out.');
            if (dH > 0) for (var q = 0; q < nDoor; q++) add('Door (' + sn + ')', 'door', 'door', sx - lov + q * (dW + s.doorGap), dY, -s.doorThick, dW, dH, s.doorThick, ['x', 'y'], nFix ? 'stops at the drawers' : '');
          }
          if (zs.every(function (z, i) { return sh[i]; })) warn.push(sn + ': the drawers fill the whole section, so no door is made for it.');
        } else {
          var lH = dr.bottom === 'panel' ? R(carcH - 20) : R(h - 20), lW = R(openW * 0.55), lY = dr.bottom === 'panel' ? tkH + 10 : 10;
          for (var p = 0; p < Math.max(2, nDoor); p++) add('Sliding Door Leaf (' + sn + ')', 'door', 'door', p % 2 ? sx + openW - lW : sx, lY, -s.doorThick * (1 + p % 2), lW, lH, s.doorThick, ['x', 'y']);
        }
      }
    });

    // applied end panels and pelmet
    var E = s.end;
    if (E.type !== 'none') {
      var eH = R(h + (E.type === 'extended' ? E.extendH : 0));
      var eD = R(d + s.doorThick + s.shelfClear + (E.type === 'extended' ? E.extendD : 0) + (E.type === 'scribing' ? E.scribe : 0));
      if (E.left) add('Left Applied End Panel', 'panel', '', -E.thick, 0, d - eD, E.thick, eH, eD, ['y', 'z']);
      if (E.right) add('Right Applied End Panel', 'panel', '', w, 0, d - eD, E.thick, eH, eD, ['y', 'z']);
    }
    if (s.pelmet.on) add('Top Pelmet', 'carcass', '', 0, h, -s.doorThick, R(w), R(s.pelmet.h), t, ['x', 'y']);

    return { boxes: boxes, warnings: warn };
  }

  // The cut list, read off the placed parts: one row per part name and size.
  function cutList(boxes) {
    var rows = {}, out = [];
    boxes.forEach(function (b) {
      if (!b.cut) return;
      var key = b.name + '|' + b.cut[0] + 'x' + b.cut[1];
      if (!rows[key]) { rows[key] = { name: b.name, tag: b.tag, a: b.cut[0], b: b.cut[1], qty: 0, note: b.note, kit: b.kit, finish: b.finish }; out.push(rows[key]); }
      rows[key].qty++;
      if (!rows[key].note && b.note) rows[key].note = b.note;
    });
    return out;
  }

  // Parts that run into each other by more than 0.5 mm (the inset back sits in its groove, so it is left out).
  function clashes(boxes) {
    var B = boxes.filter(function (b) { return !b.hardware && b.kind !== 'back'; }), list = [];
    for (var i = 0; i < B.length; i++) for (var j = i + 1; j < B.length; j++) {
      var a = B[i], b = B[j];
      var ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y), oz = Math.min(a.z + a.d, b.z + b.d) - Math.max(a.z, b.z);
      if (ox > .5 && oy > .5 && oz > .5) list.push(a.name + ' / ' + b.name);
    }
    return list.filter(function (v, i, a) { return a.indexOf(v) === i; });
  }

  // Boxes in the shape js/cutlist-3d.js draws (p = the part's cut-list row).
  function forViewer(boxes) {
    var rows = {};
    cutList(boxes).forEach(function (r) { rows[r.name + '|' + r.a + 'x' + r.b] = r; });
    return boxes.map(function (b) {
      var r = b.cut ? rows[b.name + '|' + b.cut[0] + 'x' + b.cut[1]] : null;
      return { x: b.x, y: b.y, z: b.z, w: b.w, h: b.h, d: b.d, tag: b.tag, kind: b.kind, name: b.name, p: r ? { name: r.name, w: r.a, d: r.b, qty: r.qty } : null,
        whole: b.whole, loose: b.loose };   // whole: slices of one part; loose: timber or a profile, listed on its own
    });
  }

  // Edge banding as standard, so members take off what a job does not need instead of adding it.
  // Same rules as cutlist.html ebDefault (part names match it): {t,r,b,l}, 1 = band that edge. The box is drawn
  // the machine-shop way, length (the longer size, along the grain) on the right, so l/r are the long edges
  // and t/b the short ones.
  // shop (optional) = the spec's shop settings; the toe kick depends on them (owner 2026-11-20): flush with the doors
  // = banded all round; set back = only its bottom long edge, so dragging on the floor doesn't chip the laminate.
  // The rules below are written for a part whose front edge (cut[0], p.a) is the longer size, so it lands on the long
  // edge. In a narrow unit or section the front is the SHORTER size (a 564 bottom 580 deep, a 372 shelf 550 deep), so the
  // marks turn a quarter: the band goes on the 564 edge, not the 580 one (owner 2026-11-29, Amina's C, D, G, A).
  // Kitchens and wardrobes alike; cutlist.html ebDefault does the same (the parity test compares the two).
  function edges(p, shop) {
    var e = edgesRaw(p, shop);
    return (p.a < p.b) ? { t: e.r, r: e.t, b: e.l, l: e.b } : e;
  }
  function edgesRaw(p, shop) {
    var n = p.name.toLowerCase(), E = function (t, r, b, l) { return { t: t, r: r, b: b, l: l }; };
    if (n.indexOf('toe kick') !== -1) {
      var sub = merge(SHOP, shop || {}).sub;
      return (sub.style === 'flush' || !(sub.setback > 0)) ? E(1, 1, 1, 1) : E(0, 1, 0, 0);
    }
    if (p.kit) {   // kitchens: banding as the owner marks it on his own cut sheets (2026-11-24)
      if (n.indexOf('ceiling filler support') !== -1) return E(0, 0, 0, 0);    // hidden behind the filler
      if (n.indexOf('ceiling filler') !== -1) return E(0, 1, 0, 0);           // bottom edge only: the top is scribed
      if (p.tag === 'panel' || n.indexOf('filler strip') !== -1) return E(1, 1, 1, 1);   // panels and strips all round
      if (p.tag === 'frame' && n.indexOf('vertical back rail') === -1 && n.indexOf('rail') !== -1) return E(0, 1, 0, 1);   // rails: both long edges
    }
    if (p.tag === 'door' || n.indexOf('false front') !== -1 || n.indexOf('blind panel') !== -1 || /drawer front/.test(n)) return E(1, 1, 1, 1);
    if (n.indexOf('face strip') !== -1) return E(0, 1, 0, 0);   // inner long edge only: back on the carcass, bottom on the carcass, top under the shelf (owner 2026-11-20)
    if (n.indexOf('filler strip') !== -1) return E(0, 0, 0, 0);                // hidden behind the face strip
    if (n.indexOf('island top panel') !== -1) return E(0, 0, 0, 0);            // under the quartz, never seen
    if (/chest .*top\/bottom/.test(n)) return E(0, 1, 0, 0);                    // front edge (the long one)
    if (/chest .*side/.test(n)) return E(0, 1, 0, 0);                         // front edge = the chest height (turned by edges() when shorter)
    // Drawer box parts (owner 2026-11-30, a 504 x 210 side had its band on the 210 end): l/r are the LONG edges, so the
    // side gets its top long edge (its ends are hidden by the box front and back) and the front/back its top long edge
    // plus both ends (they show on the sides of the box). These were written as if t were the top long edge.
    if (n.indexOf('drawer box front') !== -1 || n.indexOf('drawer box back') !== -1 || n.indexOf('front/back') !== -1) return E(1, 1, 1, 0);
    if (n.indexOf('drawer box side') !== -1) return E(0, 1, 0, 0);
    if (n.indexOf('vertical back rail') !== -1) return E(0, 1, 0, 0);          // L corner back rails: the inner long edge shows (owner 2026-11-24)
    if (n.indexOf('drawer base') !== -1 || n.indexOf('back panel') !== -1 || p.tag === 'frame') return E(0, 0, 0, 0);
    if (n.indexOf('side panel') !== -1 || p.tag === 'panel') return E(1, 0, 1, 1);
    if (n.indexOf('top panel') !== -1 || n.indexOf('bottom panel') !== -1 || n.indexOf('divider') !== -1) return E(0, 1, 0, 0);
    if (p.tag === 'shelf' || n.indexOf('pelmet') !== -1) return E(0, 1, 0, 0);
    return E(0, 0, 0, 0);
  }

  /* ---------------- KITCHENS (step 3, started 2026-11-21; owner's rules in plan section 4a-k) ----------------
   * Base units stand on adjustable legs (10 cm standard; 4 legs up to 800 wide, 6 over, 8 under an L corner).
   * A 2 cm riser under the 2 cm slab puts the doubled 4 cm edge flush with the carcass top, so
   * carcass top = worktop - 40 and base sides = worktop - 40 - legs.
   * Base units: sides, bottom between them, NO top panel: 4 rails of 80 mm (2 flat at the top front and back,
   * 2 upright at the back, top and bottom: they square the box and are what it is screwed to the wall through).
   * Wall units: sides, top and bottom between them, 2 upright back rails (top and bottom), shelves set back 20.
   * Backs are screwed on from the back (applied side panels get +5 mm to cover them); the sink unit has no back.
   * Handles (owner 2026-11-21: a choice per kitchen): K.handle 'jprofile' = every door and drawer front is shortened by
   * the profile height (base: profile on top;
   * wall: on the bottom). L corner units: top/bottom/shelves are one piece routed out of a rectangle blank; 4 vertical back rails (200 wide: one at each leg end, two making an L in the back corner) instead of horizontal back rails.
   * Toe kick: bought in 3 m lengths (one long board per run), set back 80; it is hardware, not on the cut list.
   * Spec: { type:'kitchen', worktop:900, room:{w}, runs:[{name, wall:'back'|'left'|'right', at, depth, kind:'base'|'wall',
   *   bottom, height, units:[...]}], shop }. Unit types: 'base' (drawers:[h top to bottom] or doors:n), 'sink',
   *   'panel' (18 mm side panel between units), 'filler', 'cornerL' (back leg w, return r, returnDepth), 'wall'.
   * Tall units, the island and the laundry (owner's answers 2026-11-23):
   *  - Board size is a setting (K.board: '4x8' 2440 x 1220 standard; '4x9' and '6x9' usually only come in chipboard).
   *    A tall box stays within the board: on 10 cm legs that is 2300 for 4x8 (240 overall). Taller units (Amina's
   *    A and K go to 270) are TWO STACKED BOXES; the lower one holds the appliances.
   *  - 'tall' unit: zones listed bottom to top, {k:'drawer'|'oven'|'micro'|'cubby'|'shelves', h (0 = the rest),
   *    n (drawers side by side, or shelves), rows, cols, open}; {k:'split'} starts the upper box. Fixed shelves
   *    between zones. Cubbies and shelves sit behind doors; u.fold = one 2-leaf folding door over all of them,
   *    full height (owner: one fold, full height).
   *  - island run: {kind:'island', x, z, axis:'z'|'x', depth, top (underside of the quartz, 1100), units}; units
   *    stand on legs with a toe kick all round (owner), carcass = top - 10 cm gloss band - legs; 'slide' units
   *    are back to back pairs (u.name and u.name2) with bottom-rolling sliding doors (owner).
   *  - laundry: a base run with carcTop (top of the carcass under the board) and units with frontTop (doors stop
   *    under the worktop lip); run.items = bought items (welded frame, moisture-resistant board). */
  var KSHOP = { cornerPost: 200, handle: 'jprofile', sinkRail: 80, legH: 100, edgeDrop: 40, jH: 35, rail: 80, toeSet: 80, toeLen: 3000, wallShelfSet: 20, baseShelfSet: 50, panelExtra: 7, backThick: 3,
    board: '4x8', tallTop: 2700, bandH: 100, slideTrack: 15, slideOverlap: 30, ovenW: 560, ovenH: 600,
    // owner 2026-11-23: drawer boxes sit lower than their fronts; Accra sliding tracks (flat bottom, bigger top) need the
    // carcass set back by the track depth; pulls go at hand height; island top panel = the quartz less its doubled edge
    drawerDrop: 50, drawerMin: 80, slideD: 50, slideBot: 10, slideTop: 30, reach: 1800, edgeW: 80,
    cornerFill: 80,
    // TRAINED ON THE OWNER'S OWN CUT SHEETS (Amina's kitchen, 2026-11-24):
    //  sinkRail 80   the flat rails under a sink are cut 80 like the rest and trimmed on site to clear the bowl
    //  panelExtra 7  applied panels 7 deeper than cabinet + door (covers the 3 mm back, the rest is scribe)
    //  kEdge/kGap    doors and fronts: 2 off each outer edge, 3 between (a 600 door is 596). Owner 2026-11-30: was 2.5 / 5 to
    //                allow for a shop adding the edge band on top; fronts that rub are trimmed on site (spindle moulder),
    //                big gaps can't be fixed
    //  adjFull       adjustable shelves cut the same size as the fixed ones, trimmed when fitted (a 2-4 mm
    //                difference can't be seen, so staff would mix them up)
    //  tallBase      'plinth' = tall units' sides run to the floor with a built-in plinth (no legs); 'legs'
    //  panelJoint    tall end panels longer than the board join at 'board' (2400) or at the 'box' joint
    //  shelfWhole    a shelf over 800 stays one piece on a centre divider cut in pieces between the shelves
    //  cubbyRebate   cubby shelves run across in one piece; dividers run through them with a halving joint
    //  fillScribe / fillSupport  ceiling fillers cut 20 over the gap to scribe, with an 80 carcass-board strip behind
    //  island frame  (run.frame) carcasses on a 100 grid frame, a 100 frame on top under the quartz with gloss
    //                band covers, a drawer unit facing the end between two gloss side panels, sliding units
    //                391 deep back to back on one 18 mm back with inset doors
    //  cornerBack false  L corners have no 3 mm back: the 4 vertical back rails are the back (L blanks 982 x 782)
    //  spareRails true   one spare rail cut for a hob unit and a mid stiffening rail for each tall unit, fitted if needed
    cornerBack: false, spareRails: true,
    kEdge: 2, kGap: 3, adjFull: true, tallBase: 'plinth', panelJoint: 'board', shelfWhole: true, cubbyRebate: true,
    fillScribe: 20, fillSupport: 80, islandDrawerD: 580, frameGap: 350, slideInD: 91, slideInTrack: 20, slideInOverlap: 96,
    // drawer runners (owner 2026-11-23: "drawer box logic will switch according to drawer type"): 'side' = side mount
    // (the owner's box: front/back full width, sides between, base under; box = opening - runner gap) or 'under' =
    // undermount, Blum TANDEM/MOVENTO rules (Knape & Vogt the same; Temax sells 16 and 18 mm side versions): inside
    // width = opening - 42, sides 16 mm max, bottom raised 13 from the bottom edge of the sides, back sits on the
    // bottom, box length = nominal runner length - 10, about 14 mm under the box and 7 over it
    // TEMAX sheet for 18 mm sides (owner sent it 2026-11-24): box OUTSIDE = opening - 10 (5 each side), so the inside
    // = opening - 46 (Blum's 42 is for 16 mm sides: the same 5 mm a side). Back full height, both bottom corners
    // notched 30 wide x 12-13 high for the tracks, hook holes 5-6 mm, 11 up and 7 in from each side's inner face;
    // bottom raised 12-13 between the sides. Rails 5 back from the cabinet front (overlay fronts).
    // ADD Hardware sheet (owner 2026-12-21: "the runners for Amina's kitchen turned out to be for 16 mm ply"; the new
    // supplier sends ADD full-extension concealed slides in the 18 mm side version: THE undermount system; owner the same
    // day: "in Ghana undermounts are a premium option, side mounts are the standard", so 'side' stays the default):
    // inside width = cabinet inside width - 49 (+0/-1), so the box outside = opening - 13 (6.5 each side); sides 19 max;
    // bottom raised at most 11 in the sides; at least 27.5 from the cabinet floor to the underside of the drawer bottom
    // (sides 16.5 up, rounded to 17); inside length = runner - 10; cabinet depth at least runner + 10 (+ an inset front);
    // lengths 250 to 550 in 50s; first screw 37 from the cabinet front (+ an inset front); countersunk or Euro screws,
    // never pan-head; back hook holes 6 mm, 10 deep, 7 in from the sides; 34 kg; height adjusts 0-3 mm.
    runner: 'side', umSide: 18,   // owner: 18 mm sides only, Ghana has no 16 mm laminate board
    umDeduct: 49, umRecess: 11, umShort: 10, umBelow: 17, umAbove: 7 };
  var UNDER = [550, 500, 450, 400, 350, 300, 250];   // ADD 18 mm undermount lengths stocked   // undermount nominal lengths   // blind corners (owner 2026-11-23): the run that meets a blind unit starts with an 80 mm filler
  var BOARDS = { '4x8': [2440, 1220], '4x9': [2745, 1220], '6x9': [2745, 1830] };
  function boardOf(K) { return BOARDS[K.board] || BOARDS['4x8']; }

  function kitchen(spec) {
    var s = merge(merge(SHOP, { backType: 'nailon', edgeClear: KSHOP.kEdge, doorGap: KSHOP.kGap }), spec.shop || {}), K = merge(KSHOP, spec.kshop || {});
    var JP = K.handle !== 'bar', t = s.thick, bt = K.backThick, J = JP ? K.jH : 0, gap = s.doorGap, ec = s.edgeClear, DT = s.doorThick;
    var W = (spec.room && spec.room.w) || 4000, WT = spec.worktop || 900;
    var carcTop = WT - K.edgeDrop, baseSideH = carcTop - K.legH;
    var boxes = [], warn = [], hw = {}, hwBy = {}, curU = '';   // hwBy: the same tallies per unit, for the assembly pack (2026-11-29)
    function tally(k, n) { hw[k] = (hw[k] || 0) + n; var u = hwBy[curU] = hwBy[curU] || {}; u[k] = (u[k] || 0) + n; }
    // J-profile pieces are kept by front width so the handover can count 3 m lengths (owner 2026-11-23: profiles are sold in 3 m lengths)
    var jPieces = [];
    function handle(n, mm) { tally(JP ? 'J-profile handle (cut to front width)' : 'Handles or knobs (one per front)', n); if (JP && mm) for (var i = 0; i < n; i++) jPieces.push(Math.round(mm)); }
    var BD = boardOf(K), tallMax = BD[0] - 140;   // 2440 board: 2300 box on 10 cm legs (owner: 240 overall max)
    var extra = [];   // parts that are not placed in 3D (ceiling fillers)
    var CF = Math.max.apply(null, [0].concat(spec.runs.map(function (r) { return r.ceilingFiller || 0; })));   // gap over tall units too
    function ceilingFiller(nm, len, gapH) {
      var fh = gapH + K.fillScribe, left = len;
      while (left > 0) {
        var piece = R(Math.min(BD[0] - 40, left));
        extra.push({ name: 'Ceiling Filler (' + nm + ')', tag: 'panel', kit: 1, a: piece, b: fh, qty: 1, note: 'cut ' + K.fillScribe + ' taller than the ' + gapH + ' gap: scribe the top to the ceiling on site; band the bottom edge only; joins over a unit side' });
        if (K.fillSupport) extra.push({ name: 'Ceiling Filler Support (' + nm + ')', tag: 'frame', kit: 1, a: piece, b: K.fillSupport, qty: 1, note: 'carcass board, hidden behind the filler: screw it to the cabinet tops, then the filler to it' });
        left -= piece;
      }
    }

    // islands become one sub-run per unit (back-to-back pairs give two), each facing its own side
    var runs = [], islands = [];
    spec.runs.forEach(function (run) {
      if (run.kind === 'wall' && run.units.some(function (u) { return u.rise > 0; })) {
        // u.rise: a wall cabinet that starts higher than its run (over a built-in hood), with the same top (2026-12-23).
        // Each stretch at one height is built as a run of its own; the parts keep the run's name.
        var rx = run.at || 0, seg = null;
        run.units.forEach(function (u) {
          var ri = u.rise > 0 ? u.rise : 0;
          if (!seg || seg.rise !== ri) { seg = merge(run, { at: rx, bottom: run.bottom + ri, height: run.height - ri, units: [] }); seg.rise = ri; runs.push(seg); }
          seg.units.push(u); rx += u.type === 'panel' ? t : u.w;
        });
        return;
      }
      if (run.kind !== 'island') { runs.push(run); return; }
      // run.frame (the owner's island, 2026-11-24): carcasses on a 100 grid frame with a 100 frame on top (the quartz sits
      // on it, gloss covers round it); the island starts 20 in from run.x/z so the gloss panels and faces finish there
      var FR = !!run.frame, D = run.depth || 800, a = FR ? 20 : 0, iTop = (run.top || 1100) - (FR ? K.bandH : t), outA = DT, outB = DT;   // carcass top = under the top panel / frame
      run.units.forEach(function (u, ui) {
        var nm = u.name || ('Island ' + (ui + 1)), c = { wall: 'island', kind: 'base', isl: true, frame: FR, carcTop: iTop, ix: run.x || 0, iz: run.z || 0, axis: run.axis || 'z', D: D, at: a, name: (run.name || 'Island') + ', ' + nm };
        if (FR && u.type !== 'slide') {
          // the drawer unit faces the end of the island: a run of its own turned across it, between two gloss side panels
          var ud = u.d || K.islandDrawerD, offW = (D - u.w) / 2, alongZ = (run.axis || 'z') === 'z';
          runs.push(merge(c, { axis: alongZ ? 'x' : 'z', face: alongZ ? 'b' : 'a', ix: (run.x || 0) + (alongZ ? offW : a), iz: (run.z || 0) + (alongZ ? a : offW),
            at: 0, depth: ud, noBack: true, sidePanels: true, units: [merge(u, { name: nm })] }));
          a += ud; return;
        }
        if (u.type === 'slide') {
          var half = FR ? (D - t) / 2 : (D - 2 * bt) / 2;   // frame: back to back on one 18 mm back
          runs.push(merge(c, { face: 'a', depth: half, noBack: FR, shareBack: FR, units: [merge(u, { name: nm })] }));
          runs.push(merge(c, { face: 'b', depth: half, noBack: FR, units: [merge(u, { name: u.name2 || nm + ' (other side)' })] }));
        } else {
          runs.push(merge(c, { face: u.face || 'a', depth: D - bt, units: [merge(u, { name: nm, cover: true })] }));
        }
        a += u.w || 600;
      });
      islands.push({ run: run, L: a, D: D, iTop: iTop, outA: outA, outB: outB, F0: FR ? 20 : 0 });
    });

    runs.forEach(function (run) {
      var wall = run.wall || 'back', base = (run.kind || 'base') === 'base';
      var dC = run.depth, Dr = dC + bt;                       // carcass depth (client's own), + back
      var rTop = run.carcTop || carcTop;                       // laundry and island set their own carcass top
      var yBot = base ? (run.frame ? K.bandH : K.legH) : run.bottom, H = base ? rTop - yBot : run.height, yTop = yBot + H;
      // map a box from run-local (x along the run, y up, z = carcass front 0 .. wall Dr) to the room
      // (X along the back wall from the left wall, Y up, Z = out from the back wall; walls at X = 0, X = W, Z = 0)
      function put(name, tag, kind, x, y, z, bw, bh, bd, cut, note, extra) {
        var ext = { x: bw, y: bh, z: bd }, o = { name: name, tag: tag, kind: kind || tag, y: y, h: bh,
          cut: cut ? [R(ext[cut[0]]), R(ext[cut[1]])] : null, note: note || '', run: run.name, kit: 1 };
        var a = run.at || 0, off = run.off || 0;    // off = stand-off from the wall (the slack hidden behind the L corners)
        if (wall === 'back') { o.x = a + x; o.w = bw; o.z = off + Dr - z - bd; o.d = bd; }
        else if (wall === 'left') { o.x = off + Dr - z - bd; o.w = bd; o.z = a + x; o.d = bw; }
        else if (wall === 'island') {   // z = 0 is this unit's front; face b units look the other way
          var lz = run.face === 'b' ? run.D - z - bd : z, lx = a + x;
          if (run.axis === 'x') { o.x = run.ix + lx; o.w = bw; o.z = run.iz + run.D - lz - bd; o.d = bd; }
          else { o.x = run.ix + lz; o.w = bd; o.z = run.iz + lx; o.d = bw; }
        }
        else { o.x = W - off - Dr + z; o.w = bd; o.z = a + x; o.d = bw; }
        if (extra) for (var k in extra) o[k] = extra[k];
        boxes.push(o); return o;
      }
      function hwBox(name, x, y, z, bw, bh, bd) { put(name, 'hw', 'hw', x, y, z, bw, bh, bd, null, '', { hardware: true }); }
      function legs(x0, bw, n) { tally('Cabinet legs ' + K.legH / 10 + ' cm (sets of 4)', n); }
      // drawer box height (base + sides): lower than the front by K.drawerDrop, never under K.drawerMin, never over the space
      function drawerBox(frontH, room) { return Math.min(Math.max(K.drawerMin, R(frontH - K.drawerDrop)), R(room)); }
      // one drawer box in an opening ow wide starting at ox; inner = usable depth behind the front edge
      function drawerBoxParts(lbl, ox, ow, by, z0, boxH, inner) {
        if (K.runner === 'under') {
          // owner 2026-11-30: the runner needs NL - 10 CLEAR INSIDE the box (between box front and back), so the box is
          // NL - 10 + both 18 mm ends overall, and that whole box must fit the depth (was NL - 10 overall: runner didn't fit)
          var st = K.umSide;
          var NL = UNDER.filter(function (L) { return L + 10 <= inner && L - K.umShort + 2 * st <= inner; })[0];
          if (!NL) { warn.push('Drawers' + lbl + ': no undermount runner fits ' + R(inner) + ' mm of depth.'); NL = UNDER[UNDER.length - 1]; }
          var inW2 = R(ow - K.umDeduct), W2 = inW2 + 2 * st, L2 = NL - K.umShort + 2 * st, bx2 = ox + (ow - W2) / 2;
          var by2 = by + (K.umBelow - 5), H2 = R(boxH - (K.umBelow - 5) - (K.umAbove - 5)), bt2 = t, rec = K.umRecess;
          var nt = st !== t ? ' (' + st + ' mm board)' : '';
          put('Drawer Box Front' + nt + lbl, 'drawer', '', bx2, by2, z0, W2, H2, st, ['x', 'y'], 'full box width; inside width ' + inW2 + ' = opening ' + R(ow) + ' - ' + K.umDeduct + '; locking devices screw under the front corners');
          // owner 2026-11-30: no notches; the whole back is cut rec (13) lower than the sides so the tracks pass under it
          put('Drawer Box Back' + nt + lbl, 'drawer', '', bx2, by2 + rec, z0 + L2 - st, W2, H2 - rec, st, ['x', 'y'], rec + ' lower than the sides, flush at the top: the tracks pass under it (no notches); hook holes 6 mm, 10 deep, 7 in from the inner face of each side (set the height off the runner on the first drawer)');
          put('Drawer Box Side' + nt + lbl, 'drawer', '', bx2, by2, z0 + st, st, H2, L2 - 2 * st, ['z', 'y'], 'between the front and back');
          put('Drawer Box Side' + nt + lbl, 'drawer', '', bx2 + W2 - st, by2, z0 + st, st, H2, L2 - 2 * st, ['z', 'y']);
          put('Drawer Bottom, raised' + lbl, 'drawer', '', bx2 + st, by2 + rec, z0 + st, inW2, bt2, L2 - 2 * st, ['x', 'z'], 'between the sides, ' + rec + ' up from their bottom edge; the runner runs underneath');
          tally('Undermount runners ' + NL + ' mm, 18 mm side version (pair, with locking devices)', 1);
          if (st > 16) warn.push('Undermount drawers: order runners made for ' + st + ' mm drawer sides (ADD 18 mm version: inside width = opening - 49). Runners for 16 mm sides will not fit these boxes. Fix them with countersunk or Euro screws, not pan-head, first screw 37 from the cabinet front.');
          return;
        }
        var runner = RUNNERS.filter(function (L) { return L <= inner - 10; })[0] || R(inner - 10), bw = R(ow - s.runGap), bx = ox + (ow - bw) / 2;
        put('Drawer Base' + lbl, 'drawer', '', bx, by, z0, bw, t, runner, ['x', 'z'], 'box outside size');
        put('Drawer Box Front/Back' + lbl, 'drawer', '', bx, by + t, z0, bw, boxH - t, t, ['x', 'y'], 'full box width; box ' + boxH + ' high overall');
        put('Drawer Box Front/Back' + lbl, 'drawer', '', bx, by + t, z0 + runner - t, bw, boxH - t, t, ['x', 'y']);
        put('Drawer Box Side' + lbl, 'drawer', '', bx, by + t, z0 + t, t, boxH - t, runner - 2 * t, ['z', 'y'], 'between the box front and back');
        put('Drawer Box Side' + lbl, 'drawer', '', bx + bw - t, by + t, z0 + t, t, boxH - t, runner - 2 * t, ['z', 'y']);
        tally('Drawer runners ' + runner + ' mm (side mount, pair)', 1);
      }
      // Accra sliding doors (owner 2026-11-23): a flat track below, a bigger track above, two overlapping leaves inside the
      // depth the carcass was set back by (zf), so the side panels stay flush with the doors
      function slidePair(lbl, xx, fw, y0, h, zf) {
        var sw = floor((fw + K.slideOverlap) / 2), sh = R(h - K.slideBot - K.slideTop);
        put('Sliding Door' + lbl, 'door', 'door', xx, y0 + K.slideBot, zf - DT - 2, sw, sh, DT, ['x', 'y'], 'back track; leaves overlap ' + K.slideOverlap);
        put('Sliding Door' + lbl, 'door', 'door', xx + fw - sw, y0 + K.slideBot, zf - 2 * DT - 6, sw, sh, DT, ['x', 'y'], 'front track');
        tally('Sliding door tracks, flat bottom and top track (set for 2 doors)', 1);
        tally('Flush pull for sliding doors', 2);
      }
      // one door front, shortened by the J-profile on the given edge
      function doorFront(nm, lbl, xx, ww, lo, hi, jEdge, note, z0) {
        var h = R(hi - lo - J), yF = JP && jEdge === 'bottom' ? lo + J : lo;
        put(nm + lbl, 'door', 'door', xx, yF, z0 == null ? -DT : z0, ww, h, DT, ['x', 'y'], (JP ? 'shortened by the ' + J + ' mm J-profile (' + jEdge + ')' : '') + (note ? (JP ? '; ' : '') + note : ''));
        handle(1, ww);
        return h;
      }
      // DOOR TYPES (owner 2026-11-23; size ranges from Blum AVENTOS, Grass Kinvaro and Sugatsune data):
      //  'hinged'    cup hinges, the usual for base, wall and tall units
      //  'liftHinge' lift-up flap on hinges at the top, held by a gas or mechanical spring stay; single flaps about 350-600 high
      //  'liftFree'  hingeless lift fitting (parallel lift or up-and-over); up to about 800
      //  'liftFold'  bi-fold lift: two horizontal panels hinged together; cabinets about 480-1040 high
      //  'drop'      drop-down on bottom hinges with a soft-down stay (TV units); 'dropFree' the same without a stay
      //  'slide'     Accra sliding tracks (the carcass is set back, see slidePair)
      // Lift-ups follow the shelves behind them: one lift-up door per shelf space (lines = shelf centre lines).
      function doorSet(ty, un, lbl, xx, fw, lo, hi, lines, o) {
        o = o || {};
        if (ty === 'slide') { slidePair(lbl, xx, fw, lo, hi - lo, o.zf || 0); return; }
        if (ty === 'liftHinge' || ty === 'liftFree') {
          var cuts = (lines || []).filter(function (c) { return c > lo + 100 && c < hi - 100; }).sort(function (a, b) { return a - b; }), b0 = lo, bands = [];
          cuts.forEach(function (c) { bands.push([b0, c - gap / 2]); b0 = c + gap / 2; });
          bands.push([b0, hi]);
          var mx = ty === 'liftFree' ? 800 : 600;
          bands.forEach(function (bd) {
            var h = doorFront('Lift-up Door', lbl, xx, fw, bd[0], bd[1], 'bottom', 'opens upwards' + (bands.length > 1 ? '; one per shelf space' : ''));
            if (ty === 'liftFree') tally('Lift-up fitting, hingeless (set)', 1);
            else { tally('Hinges (pair, soft close)', 1); tally('Lift-up stay, gas or mechanical spring (pair)', 1); }
            if (h > mx) warn.push(un + ': lift-up door ' + h + ' high; ' + (ty === 'liftFree' ? 'hingeless lifts' : 'single lift-ups on a stay') + ' usually go up to about ' + mx + '. Use a bi-fold lift, or add a shelf to split it.');
          });
          if (bands.length > 1) warn.push(un + ': ' + bands.length + ' lift-up doors, one per shelf space: fix those shelves at the door joints.');
          if (JP && bands[0][0] + J > K.reach) warn.push(un + ': the lowest lift-up pull is at ' + R(bands[0][0] + J) + ', above reach (' + K.reach + ').');
          return;
        }
        if (ty === 'liftFold') {   // split at the shelf nearest the middle, else the middle
          var mid = (lo + hi) / 2, near = (lines || []).filter(function (c) { return c > lo + 150 && c < hi - 150; }).sort(function (a, b) { return Math.abs(a - mid) - Math.abs(b - mid); })[0], m2 = near == null ? mid : near;
          var uh = R(hi - m2 - gap / 2);
          put('Bi-fold Lift Door, upper panel' + lbl, 'door', 'door', xx, m2 + gap / 2, -DT, fw, uh, DT, ['x', 'y'], 'hinged to the lower panel; no handle');
          doorFront('Bi-fold Lift Door, lower panel', lbl, xx, fw, lo, m2 - gap / 2, 'bottom', 'pull on the bottom edge');
          tally('Bi-fold lift-up fitting (set)', 1); tally('Hinges (pair, soft close)', 1);
          if (hi - lo < 480 || hi - lo > 1040) warn.push(un + ': bi-fold lifts usually suit fronts 480 to 1040 high; this one is ' + R(hi - lo) + '.');
          return;
        }
        var nd = o.n || 1, dw = floor((fw - gap * (nd - 1)) / nd);
        for (var q = 0; q < nd; q++) {
          if (ty === 'drop' || ty === 'dropFree') {
            var hd = doorFront('Drop-down Door', lbl, xx + q * (dw + gap), dw, lo, hi, 'top', 'hinged at the bottom' + (ty === 'drop' ? '; soft-down stay' : '; no stay'));
            tally('Drop-down flap hinges (pair)', 1);
            if (ty === 'drop') tally('Soft-down stay (choose by door height x weight)', 1);
            if (hd > 600 && q === 0) warn.push(un + ': drop-down door ' + hd + ' high; drop-downs (soft-down stays) suit short flaps such as TV units.');
          } else {
            var hh = doorFront('Door', lbl, xx + q * (dw + gap), dw, lo, hi, o.edge || 'top');
            tally('Hinges (pair, soft close)', hh > 2000 ? 3 : hh > 900 ? 2 : 1);
          }
        }
      }

      var x = 0, frontLen = 0, tallJoint = 0;   // tallJoint: where the last tall unit's boxes meet (its end panel joins there)
      run.units.forEach(function (u, ui) {
        var w = u.w, un = u.name || ('Unit ' + (ui + 1)), lbl = ' (' + un + ')'; curU = un;
        if (u.type === 'panel') {          // 18 mm side panel between units: floor to carcass top, covers the back (+5)
          var pd = dC + DT + K.panelExtra + (u.extraD || 0), ph = u.h || (base ? rTop : H);   // u.h: beside a tall unit, or a wall end panel up to the ceiling; u.extraD: scribe allowance
          var pnote = 'cabinet + door + ' + K.panelExtra + ' deep (covers the ' + bt + ' mm back, the rest is scribe)' + (u.extraD ? '; ' + u.extraD + ' more to scribe to an uneven wall' : '');
          if (u.h && base && ph > BD[0]) {   // longer than the board: two pieces (owner: joined at 2400, a board length; or at the box joint)
            var jy = K.panelJoint === 'box' ? (tallJoint || R(ph / 2)) : BD[0] - 40;
            put('End Panel, tall, lower piece' + lbl, 'panel', '', x, 0, -DT, t, jy, pd, ['y', 'z'], 'floor to ' + R(jy) + ', joined there to the upper piece; ' + pnote);
            put('End Panel, tall, upper piece' + lbl, 'panel', '', x, jy, -DT, t, ph - jy, pd, ['y', 'z'], R(jy) + ' to ' + ph + '; ' + pnote);
          } else put((u.h ? (base ? 'End Panel, tall' : 'End Panel') : (ui === 0 || ui === run.units.length - 1 ? 'End Panel' : 'Side Panel between units')) + lbl, 'panel', '', x, 0, -DT, t, ph, pd, ['y', 'z'],
            (u.h ? (base ? 'floor to ' + ph : ph + ' long: runs up past the cabinet to cover the ceiling filler; scribe the top to the ceiling') : 'floor to the carcass top') + '; ' + pnote);
          if (!base) boxes[boxes.length - 1].y = yBot;
          x += t; frontLen += t; return;
        }
        if (u.type === 'filler') {         // a strip in the line of the fronts (e.g. over a base side panel)
          put('Filler Strip' + lbl, 'panel', '', x, yBot, -DT, w, H, DT, ['y', 'x'], 'in line with the doors');
          x += w; frontLen += w; return;
        }
        if (u.type === 'gap') { x += w; return; }
        if (u.type === 'cornerL') { cornerL(u, un); x += w; frontLen += w - dC; return; }
        if (u.type === 'tall') { tall(u, un); x += w; frontLen += w; return; }

        // ---- straight carcass (base / sink / wall) ----
        var SI = u.type === 'slide' && run.frame;   // owner's island sliding unit: full depth, top panel, doors inset in front of the shelves
        var inW = w - 2 * t, zf = ((u.type === 'slide' && !SI) || (u.doorType === 'slide' && !u.drawers)) ? K.slideD : 0, dd = dC - zf;   // sliding: carcass set back for the tracks
        put('Side Panel' + lbl, 'carcass', '', x, yBot, zf, t, H, dd, ['y', 'z'], zf ? 'set back ' + zf + ' for the sliding tracks' : '');
        put('Side Panel' + lbl, 'carcass', '', x + w - t, yBot, zf, t, H, dd, ['y', 'z']);
        put('Bottom Panel' + lbl, 'carcass', '', x + t, yBot, zf, inW, t, dd, ['x', 'z'], 'between the sides');
        if (base && u.hob) {
          // under a hob (owner 2026-11-21): the front rail turns upright, the flat back rail is left out and the upright
          // back rail comes up to the top, so the hob body has the whole depth between them
          put('Top Rail, upright front (hob)' + lbl, 'frame', '', x + t, yTop - K.rail, 0, inW, K.rail, t, ['x', 'y'], 'stood on edge under the hob');
          put('Back Rail, upright top (hob)' + lbl, 'frame', '', x + t, yTop - K.rail, dC - t, inW, K.rail, t, ['x', 'y'], 'raised to the top; no flat back rail under the hob');
          put('Back Rail, upright bottom' + lbl, 'frame', '', x + t, yBot + t, dC - t, inW, K.rail, t, ['x', 'y']);
          if (K.spareRails) extra.push({ name: 'Spare Rail' + lbl, tag: 'frame', kit: 1, a: R(inW), b: K.rail, qty: 1, note: 'contingency: one more rail for the hob unit, fitted only if it needs stiffening' });
          if (!run.frame) tally('Cabinet legs ' + K.legH / 10 + ' cm', w > 800 ? 6 : 4);
        } else if (base && !SI) {
          var rw = u.type === 'sink' ? K.sinkRail : K.rail, rn = u.type === 'sink' && K.sinkRail >= K.rail ? 'cut ' + rw + ' like the other rails; trim on site to clear the sink' : '';
          put('Top Rail, flat front' + lbl, 'frame', '', x + t, yTop - t, zf, inW, t, rw, ['x', 'z'], rn);
          put('Top Rail, flat back' + lbl, 'frame', '', x + t, yTop - t, dC - rw, inW, t, rw, ['x', 'z'], rn);
          put('Back Rail, upright top' + lbl, 'frame', '', x + t, yTop - t - K.rail, dC - t, inW, K.rail, t, ['x', 'y'], 'squares the box; screw through it to the wall');
          put('Back Rail, upright bottom' + lbl, 'frame', '', x + t, yBot + t, dC - t, inW, K.rail, t, ['x', 'y']);
          if (!run.frame) tally('Cabinet legs ' + K.legH / 10 + ' cm', w > 800 ? 6 : 4);
        } else if (SI) {
          put('Top Panel' + lbl, 'carcass', '', x + t, yTop - t, 0, inW, t, dC, ['x', 'z'], 'between the sides; the band frame sits on it');
        } else {
          put('Top Panel' + lbl, 'carcass', '', x + t, yTop - t, zf, inW, t, dd, ['x', 'z'], 'between the sides');
          put('Back Rail, upright top' + lbl, 'frame', '', x + t, yTop - t - K.rail, dC - t, inW, K.rail, t, ['x', 'y'], 'hang the unit through this');
          put('Back Rail, upright bottom' + lbl, 'frame', '', x + t, yBot + t, dC - t, inW, K.rail, t, ['x', 'y']);
        }
        if (run.shareBack) put('Island Shared Back' + lbl, 'carcass', '', x, yBot, dC, w, H, t, ['x', 'y'], 'one 18 mm board (carcass colour) between the two units back to back; it squares both');
        else if (run.noBack) { /* its back is the next unit's side */ }
        else if (u.type !== 'sink') put('Back Panel (screwed on, ' + bt + 'mm)' + lbl, 'carcass', 'back', x, yBot, dC, w, H, bt, ['x', 'y']);
        else warn.push(un + ': sink unit, no back panel (open for the pipes)');
        if (SI) boxes.filter(function (b) { return b.run === run.name && /^Side Panel/.test(b.name); }).forEach(function (b) { b.note = 'gloss: the sliding doors show it'; b.finish = 'gloss'; });
        if (run.sidePanels) {   // owner's island drawer unit: gloss panels on both sides, 20 past the carcass so the faces sit between them
          put('Island Side Panel' + lbl, 'panel', '', x - t, yBot, -20, t, H, dC + 20, ['y', 'z'], 'gloss; 20 past the carcass front so the drawer faces sit between the two panels');
          put('Island Side Panel' + lbl, 'panel', '', x + w, yBot, -20, t, H, dC + 20, ['y', 'z']);
        }

        // shelves (adjustable, on pins)
        // the count is what gets cut; u.shelfAt (mm above the inside bottom) places them exactly for the 3D and drawings.
        // Over 800 inside, the shelves get a centre divider (owner 2026-11-23, rule C1).
        var nSh = u.shelves || 0, set = base ? K.baseShelfSet : K.wallShelfSet, halves = nSh && inW > 800 && u.type !== 'blind' ? 2 : 1, hw2 = (inW - (halves - 1) * t) / halves;
        var sz = SI ? K.slideInD : zf, sdd = dd - (SI ? K.slideInD : 0), whole = halves > 1 && K.shelfWhole;   // SI: shelves stop behind the inset doors
        var shelfLines = [], sys = [];
        for (var i = 1; i <= nSh; i++) {
          var sat = u.shelfAt && u.shelfAt[i - 1] != null ? u.shelfAt[i - 1] : null;
          sys.push(sat != null ? yBot + t + sat : yBot + t + i * (H - 2 * t) / (nSh + 1) - t / 2);
        }
        if (whole) {   // owner 2026-11-24: the shelf runs over a centre divider cut in pieces between the shelves
          var dv0 = [yBot + t].concat(sys.map(function (v) { return v + t; })), dv1 = sys.concat([yTop - t]), dvd = SI ? sdd : dd - t;
          dv0.forEach(function (y0, k) { put('Divider, centre' + lbl, 'carcass', '', x + t + (inW - t) / 2, y0, sz, t, dv1[k] - y0, dvd, ['y', 'z'], 'one piece per space: the shelves run over it in one length'); });
          sys.forEach(function (sy) { shelfLines.push(sy + t / 2); put('Shelf, fixed' + lbl, 'shelf', '', x + t, sy, sz, inW, t, sdd, ['x', 'z'], 'one piece across, on the centre divider' + (SI ? '; set back ' + K.slideInD + ' for the inset sliding doors' : '')); });
        } else {
          if (halves > 1) put('Divider, centre' + lbl, 'carcass', '', x + t + hw2, yBot + t, zf, t, H - 2 * t, dd - t, ['y', 'z'], 'fixed between bottom and top; carries the shelves');
          sys.forEach(function (sy, ii) {       // u.fixed = how many of the lowest shelves are fixed (through the sides)
            shelfLines.push(sy + t / 2);
            var sat2 = u.shelfAt && u.shelfAt[ii] != null;
            for (var hv = 0; hv < halves; hv++) {
              var sx = x + t + hv * (hw2 + t);
              if (ii + 1 <= (u.fixed || 0)) put('Shelf, fixed' + lbl, 'shelf', '', sx, sy, zf, hw2, t, dd, ['x', 'z'], 'fixed through the sides (confirmat or dowel)');
              else {
                var so = put('Shelf, adjustable' + lbl, 'shelf', '', sx + s.shelfClear, sy, zf + set, hw2 - 2 * s.shelfClear, t, R(dd - set), ['x', 'z'], s.shelfClear + ' mm clearance each side, set back ' + set + (sat2 ? '' : '; placed on site'));
                if (K.adjFull) { so.cut = [R(hw2), R(dd)]; so.note = 'adjustable: cut the same size as the fixed shelf, then trim ' + s.shelfClear + ' off each end and ' + set + ' off the back when fitting (so it never gets mixed up with a fixed one)'; }
              }
            }
          });
        }
        if (nSh && hw2 > 800 && u.type !== 'blind' && !whole) warn.push(un + ': shelf spans ' + R(hw2) + ' mm, over 800 (check C1)');

        // fronts: full overlay, J-profile shortens every front
        var fW = w - 2 * ec, fY = yBot + s.botGap, fH = (u.frontTop ? u.frontTop - yBot : H) - s.botGap - s.topGap;   // laundry: doors stop under the lip
        if (u.type === 'blind') {
          // BLIND CORNER, the standard corner (owner 2026-11-23; base units 1000 or 1200, wall units the same rule): the
          // blind part sits behind the run that meets it = that run's depth + its back + its door + the 80 mm corner
          // filler. An 18 mm blind panel is fixed on the front over it; the door(s) cover the open part.
          // u.side = the blind end (where the corner is); u.otherD = the other run's depth (default: this run's).
          var blind = (u.otherD || dC) + bt + DT + K.cornerFill, left = (u.side || 'left') === 'left';
          var bpW = R(blind - ec - gap / 2), opW = R(w - blind - ec - gap / 2), opX = left ? x + blind + gap / 2 : x + ec, bH = R(fH - J);
          if (opW < 250) warn.push(un + ': only ' + opW + ' left for the door beside the ' + R(blind) + ' blind part; use the 1200 width.');
          put('Blind Panel' + lbl, 'panel', '', left ? x + ec : x + w - blind + gap / 2, base ? fY : fY + J, -DT, bpW, bH, DT, ['x', 'y'], 'fixed on the carcass front over the blind part (' + R(blind) + ' = the other run ' + R(blind - K.cornerFill - DT) + ' + its door ' + DT + ' + ' + K.cornerFill + ' filler)');
          doorSet(u.doorType || 'hinged', un, lbl, opX, opW, fY, fY + fH, shelfLines, { n: u.doors || (opW > 600 ? 2 : 1), edge: base ? 'top' : 'bottom' });
          if (base && u.fitting) tally((u.fitting === 'lemans' ? 'LeMans corner pull-out' : 'Magic corner pull-out') + ' (' + un + ')', 1);
        } else if (SI) {   // owner's island: two doors inset between the top and bottom panels, in front of the shelves
          var siw = floor((inW + K.slideInOverlap) / 2), sih = R(H - 2 * t - K.slideInTrack), siy = yBot + t + K.slideInTrack / 2;
          put('Sliding Door, inset' + lbl, 'door', 'door', x + t, siy, 10, siw, sih, DT, ['x', 'y'], 'inset between the top and bottom panels on a ' + K.slideInTrack + ' mm track set; the two doors overlap ' + K.slideInOverlap);
          put('Sliding Door, inset' + lbl, 'door', 'door', x + t + inW - siw, siy, 10 + DT + 4, siw, sih, DT, ['x', 'y']);
          tally('Sliding door tracks, inset (set for 2 doors)', 1); tally('Flush pull for sliding doors', 2);
        } else if (u.type === 'slide') {
          slidePair(lbl, x + ec, fW, fY, fH, zf);
        } else if (u.drawers) {
          var sum = u.drawers.reduce(function (a, b) { return a + b; }, 0), yy = yTop - s.topGap;
          var runner = RUNNERS.filter(function (L) { return L <= dC - t - 10; })[0] || R(dC - t - 10);
          // 2026-11-30 (owner: check every front is less the 35 mm handle before cutting): the stack now runs from the
          // same bottom and top lines as the doors beside it (botGap / topGap), with one gap between fronts. Before, each
          // slot also lost half a gap at both ends, so drawer stacks sat 2.5 mm in from the doors' lines top and bottom.
          var avail = fH - (u.drawers.length - 1) * gap;   // each drawer keeps its share (front + its J-profile)
          u.drawers.forEach(function (dh, di) {      // listed top to bottom
            var ex = avail * dh / sum - J, frH = R(ex), sTop = yy, sBot = yy - ex - J, frY = sBot;
            put('Drawer Front' + lbl, 'drawer', 'front', x + ec, base ? frY : frY + J, -DT, floor(fW), frH, DT, ['x', 'y'], JP ? 'shortened by the ' + J + ' mm J-profile' : '');
            handle(1, floor(fW));
            var by = Math.max(sBot + 15, yBot + t + 5), cap = (di === 0 && base) ? yTop - (u.hob ? K.rail : t) - 5 : sTop - 5;   // under a hob the top box clears the upright front rail
            drawerBoxParts(lbl, x + t, inW, by, 0, drawerBox(frH, cap - by), dC - t);
            yy = sBot - gap;
          });
        } else if (u.type !== 'sink' && u.doorType && u.doorType !== 'hinged') {
          doorSet(u.doorType, un, lbl, x + ec, fW, fY, fY + fH, shelfLines, { n: u.doors || (w > 600 ? 2 : 1), zf: zf });
        } else {
          var nd = u.doors || (w > 600 ? 2 : 1), dW = floor((fW - gap * (nd - 1)) / nd), dH = R(fH - J);
          for (var q = 0; q < nd; q++) {
            put('Door' + lbl, 'door', 'door', x + ec + q * (dW + gap), base ? fY : fY + J, -DT, dW, dH, DT, ['x', 'y'], JP ? 'shortened by the ' + J + ' mm J-profile (' + (base ? 'top' : 'bottom') + ')' : '');
            handle(1, dW);
            tally('Hinges (pair, soft close)', dH > 900 ? 2 : 1);
          }
        }
        if (u.cover) {   // island: the back of a one-sided unit shows, so it gets a cover panel
          put('Island Back Cover' + lbl, 'panel', '', x, yBot, dC + bt, w, H, t, ['y', 'x'], 'covers the back of the unit on the other side of the island');
        }
        if (u.hob && base) {
          var railGap = dC - 2 * t;
          if (u.hob.d > railGap) warn.push(un + ': hob cut-out ' + u.hob.d + ' mm deep but only ' + railGap + ' mm between the upright rails.');
        }
        if (u.sinkCut && base) {
          var g2 = dC - 2 * K.sinkRail;
          warn.push(un + ': sink cut-out ' + u.sinkCut.w + ' x ' + u.sinkCut.d + ' between top rails ' + g2 + ' mm apart' + (u.sinkCut.d > g2 ? ': TOO DEEP, move the rails' : (g2 - u.sinkCut.d < 20 ? ': only ' + (g2 - u.sinkCut.d) + ' mm to spare' + (K.sinkRail >= K.rail ? ' (the flat rails are trimmed on site to clear the sink)' : '') : '')));
        }
        if (u.note) warn.push(un + ': ' + u.note);
        x += w; frontLen += w;
      });

      // L corner: back leg (u.w along the run) and return (u.r along the side wall, u.returnDepth deep)
      function cornerL(u, un) {
        var bt = K.cornerBack ? K.backThick : 0;   // owner 2026-11-24: no back on an L corner, the vertical rails are its back
        var lbl = ' (' + un + ')', Lb = u.w, Lr = u.r, dR = u.returnDepth || dC, side = u.side || 'left';
        var M = function (xx, ww) { return side === 'left' ? xx : x + Lb - (xx - x) - ww; };   // mirror inside the unit
        var x0 = x, zR0 = Dr - Lr;                               // return runs from z = Dr - Lr (into the room) to the wall
        var Hh = H, y0 = yBot, y1 = yTop;
        var putM = function (n, tg, k, xx, y, z, ww, hh, dd, cut, note, ex) { return put(n, tg, k, M(xx, ww), y, z, ww, hh, dd, cut, note, ex); };
        // ends
        putM('Side Panel, end' + lbl, 'carcass', '', x0 + Lb - t, y0, 0, t, Hh, dC, ['y', 'z']);
        putM('Side Panel, return end' + lbl, 'carcass', '', x0 + bt, y0, zR0 + bt, dR, Hh, t, ['y', 'x']);
        // L pieces: one blank each, routed; the return part is drawn but not cut separately
        // one rectangle the size of the L (owner 2026-11-24: the rectangle, not a square); the L is cut out in the workshop
        var bL = R(Lb - t - bt), bR = R(Lr - t - bt), blank = [Math.max(bL, bR), Math.min(bL, bR)];
        // ins: shelves stop t short of the backs in the drawing (they are notched round the vertical back rails)
        function Lpiece(nm, y, note, ins) {
          ins = ins || 0;
          var o = putM(nm + lbl, 'carcass', '', x0 + bt + ins, y, 0, Lb - t - bt - ins, t, dC - ins, ['x', 'z'], note);
          o.cut = blank;
          putM(nm + ' (return part)' + lbl, 'carcass', 'Lpart', x0 + bt + ins, y, zR0 + bt + t, dR - ins, t, -zR0 - bt - t, null, '');
        }
        Lpiece('L Bottom, routed', y0, 'shop cuts a ' + blank[0] + ' x ' + blank[1] + ' rectangle; cut the L out of it in the workshop, inner corner out (back leg ' + R(dC) + ' deep, return ' + R(dR) + ' deep); band the two inner front edges by hand');
        if (base) {
          // owner 2026-11-24: a base L corner gets a full L top instead of rails (it also holds the carousel pole)
          Lpiece('L Top, routed', y1 - t, 'same blank as the bottom; a full top instead of rails on an L corner' + (u.carousel ? '; fix the carousel pole to it' : ''));
          tally('Cabinet legs ' + K.legH / 10 + ' cm', 8);
          if (u.carousel) { hwBox('Corner carousel' + lbl, x0 + bt + 40, y0 + 60, 40, Math.min(520, dR - 60), H - 140, Math.min(520, dR - 60)); tally('Corner carousel (' + un + ')', 1); }
        } else {
          Lpiece('L Top, routed', y1 - t, 'same blank as the bottom');
        }
        for (var i = 1; i <= (u.shelves || 0); i++) Lpiece('L Shelf, routed', y0 + t + i * (Hh - 2 * t) / ((u.shelves || 0) + 1) - t / 2, 'routed L, fixed (one piece); notch it round the 4 vertical back rails', t);
        // 4 VERTICAL back rails (owner 2026-11-24), between the bottom and the top panel / top rails: one at the back
        // of each leg's end, and two making an L in the back corner. They square the L and are screwed to the wall.
        var vH = Hh - 2 * t, vW = K.cornerPost, vn = 'Vertical Back Rail' + lbl, vnote = 'screw through to the wall';
        putM(vn, 'frame', '', x0 + Lb - t - vW, y0 + t, dC - t, vW, vH, t, ['y', 'x'], 'at the end of the back leg; ' + vnote);
        putM(vn, 'frame', '', x0 + bt, y0 + t, dC - t, vW, vH, t, ['y', 'x'], 'back corner, along the back leg; ' + vnote);
        putM(vn, 'frame', '', x0 + bt, y0 + t, dC - t - vW, t, vH, vW, ['y', 'z'], 'back corner, along the return (makes the L with the one beside it); ' + vnote);
        putM(vn, 'frame', '', x0 + bt, y0 + t, zR0 + bt + t, t, vH, vW, ['y', 'z'], 'at the end of the return; ' + vnote);
        if (bt) {
          putM('Back Panel (screwed on, ' + bt + 'mm)' + lbl, 'carcass', 'back', x0, y0, dC, Lb, Hh, bt, ['x', 'y']);
          putM('Back Panel, return (screwed on, ' + bt + 'mm)' + lbl, 'carcass', 'back', x0, y0, zR0, bt, Hh, dC - zR0, ['z', 'y']);
        }
        // bi-fold pair across the inside corner
        var fY = y0 + s.botGap + (base ? 0 : J), fH = R(Hh - s.botGap - s.topGap - J);
        var aW = R(-zR0 - bt - ec), bW = R(Lb - bt - dR - DT - gap - ec);
        putM('Bi-fold Door, return leaf' + lbl, 'door', 'door', x0 + bt + dR, fY, zR0 + bt + ec, DT, fH, aW, ['z', 'y'], 'bi-fold, hinged to the next leaf');
        putM('Bi-fold Door, front leaf' + lbl, 'door', 'door', x0 + bt + dR + DT + gap, fY, -DT, bW, fH, DT, ['x', 'y'], 'bi-fold; hinge side as agreed');
        handle(1, aW); handle(1, bW); tally('Bi-fold hinges (set)', 1);
      }

      // TALL unit (owner 2026-11-23): zones bottom to top, in one box or two stacked boxes, on legs.
      // Doors are chosen per box (u.boxDoors[i], else u.doorType): 'hinged' (cup hinges, the usual), 'liftHinge'
      // (lift-up on hinges with a gas or mechanical spring stay), 'liftFree' (lift-up fitting without hinges), 'slide'
      // (Accra sliding: flat bottom track, bigger top track; that box's carcass is set back by the track depth, the
      // side panels stay full depth). u.fold = one folding pair over every door zone (a customer's special request).
      // The microwave flap is a lift-up (u.lift: 'liftHinge' or 'liftFree'). Shelves: the count is what matters for
      // cutting; z.at (mm above the bottom of the space) places them exactly for the 3D and drawings.
      function tall(u, un) {
        var w = u.w, lbl = ' (' + un + ')', x0 = x, inW = w - 2 * t, top = u.top || spec.tallTop || K.tallTop, HT = top - K.legH;
        var zs = (u.zones || [{ k: 'shelves', h: 0, n: 4 }]).map(function (z) { return merge(z, {}); });
        var groups = [[]];
        zs.forEach(function (z) { if (z.k === 'split') groups.push([]); else groups[groups.length - 1].push(z); });
        groups = groups.filter(function (g) { return g.length; });
        if (groups.length === 1 && HT > tallMax) {   // too tall for one box: split before the first open-ended zone
          var g0 = groups[0], lo0 = [], used = 2 * t;
          for (var i = 0; i < g0.length - 1; i++) { var need = (g0[i].h || 0) + (lo0.length ? t : 0); if (!g0[i].h || used + need > tallMax) break; lo0.push(g0[i]); used += need; }
          if (lo0.length && lo0.length < g0.length) groups = [lo0, g0.slice(lo0.length)];
        }
        var bh = groups.map(function (g, gi) {
          if (gi === groups.length - 1) return 0;
          return 2 * t + (g.length - 1) * t + g.reduce(function (a2, z) { return a2 + (z.h || 0); }, 0);
        });
        bh[bh.length - 1] = HT - bh.reduce(function (a2, b2) { return a2 + b2; }, 0);
        if (groups.length > 1) warn.push(un + ': ' + top + ' tall, made as ' + groups.length + ' stacked boxes (' + bh.map(R).join(' + ') + ') ' + (K.tallBase === 'plinth' ? 'on a ' + K.legH + ' built-in plinth' : 'on ' + K.legH + ' legs'));
        bh.forEach(function (h, gi) { if (h > tallMax) warn.push(un + ': box ' + (gi + 1) + ' is ' + R(h) + ' tall; a ' + K.board + ' board (' + BD[0] + ') only allows about ' + tallMax + ' on legs. Split it or use a longer board.'); });
        function isDoorZone(z) { return (z.k === 'cubby' || z.k === 'shelves') && !z.open; }
        var boxType = groups.map(function (g, gi) { return u.fold ? 'fold' : ((u.boxDoors || [])[gi] || u.doorType || 'hinged'); });

        var y = K.legH, fronts = [], doorZones = [];
        groups.forEach(function (g, gi) {
          var Hb = bh[gi], yb = y, ye = y + Hb, box = groups.length > 1 ? (gi === 0 ? ', lower box' : ', upper box') : '';
          var zf = boxType[gi] === 'slide' && g.some(isDoorZone) ? K.slideD : 0, dd = dC - zf;   // sliding: carcass set back
          var hasOven = g.some(function (z) { return z.k === 'oven'; });
          var PL = K.tallBase === 'plinth' && gi === 0, sy0 = PL ? 0 : yb, sh0 = PL ? Hb + K.legH : Hb;   // built-in plinth: sides to the floor
          put('Side Panel' + box + lbl, 'carcass', '', x0, sy0, zf, t, sh0, dd, ['y', 'z'], (zf ? 'set back ' + zf + ' for the sliding tracks' : '') + (PL ? (zf ? '; ' : '') + 'down to the floor: the plinth is built in (no legs)' : ''));
          put('Side Panel' + box + lbl, 'carcass', '', x0 + w - t, sy0, zf, t, sh0, dd, ['y', 'z']);
          if (PL) {
            put('Plinth Rail, front' + lbl, 'frame', '', x0 + t, K.legH - K.rail, K.toeSet, inW, K.rail, t, ['x', 'y'], 'upright under the bottom panel, set back ' + K.toeSet + ' for the toe kick');
            put('Plinth Rail, back' + lbl, 'frame', '', x0 + t, K.legH - K.rail, dC - t, inW, K.rail, t, ['x', 'y'], 'upright under the bottom panel');
          }
          put('Bottom Panel' + box + lbl, 'carcass', '', x0 + t, yb, zf, inW, t, dd, ['x', 'z'], 'between the sides');
          put('Top Panel' + box + lbl, 'carcass', '', x0 + t, ye - t, zf, inW, t, dd, ['x', 'z'], 'between the sides' + (gi < groups.length - 1 ? '; the upper box sits on it, screw the two boxes together' : ''));
          put('Back Rail, upright top' + box + lbl, 'frame', '', x0 + t, ye - t - K.rail, dC - t, inW, K.rail, t, ['x', 'y'], 'screw through it to the wall');
          put('Back Rail, upright bottom' + box + lbl, 'frame', '', x0 + t, yb + t, dC - t, inW, K.rail, t, ['x', 'y']);
          put('Back Panel (screwed on, ' + bt + 'mm)' + box + lbl, 'carcass', 'back', x0, yb, dC, w, Hb, bt, ['x', 'y'], hasOven ? 'cut a vent opening behind the oven' : '');
          var inner = Hb - 2 * t - (g.length - 1) * t, fixedSum = g.reduce(function (a2, z) { return a2 + (z.h || 0); }, 0);
          var rest = g.filter(function (z) { return !z.h; }), spare = inner - fixedSum;
          if (rest.length) rest.forEach(function (z) { z.h = spare / rest.length; });
          else if (Math.abs(spare) > 1) g[g.length - 1].h += spare;
          var yy = yb + t;
          g.forEach(function (z, zi) {
            var zb = yy, zt = yy + z.h;
            var lo = zi === 0 ? (gi === 0 ? yb + s.botGap : yb + gap / 2) : zb - t / 2 + gap / 2;
            var hi = zi === g.length - 1 ? (gi === groups.length - 1 ? ye - s.topGap : ye - gap / 2) : zt + t / 2 - gap / 2;
            if (z.k === 'drawer') {
              var n = z.n || 1, sw = (inW - (n - 1) * t) / n, runner = RUNNERS.filter(function (L) { return L <= dd - t - 10; })[0] || R(dd - t - 10);
              var frontH = hi - lo - J, boxH = drawerBox(frontH, z.h - 10);
              for (var q = 1; q < n; q++) put('Divider, drawer row' + lbl, 'carcass', '', x0 + t + q * sw + (q - 1) * t, zb, zf, t, z.h, dd - t, ['y', 'z'], 'fixed between the shelves; stops at the back rails');
              for (q = 0; q < n; q++) drawerBoxParts(lbl, x0 + t + q * (sw + t), sw, zb + 5, zf, boxH, dd - t);
              fronts.push({ k: 'drawer', lo: lo, hi: hi, n: n });
            } else if (z.k === 'oven') {
              if (inW < K.ovenW) warn.push(un + ': oven niche only ' + R(inW) + ' wide inside; a 60 built-in oven needs ' + K.ovenW + '.');
              if (z.h < K.ovenH - 0.5) warn.push(un + ': oven niche only ' + R(z.h) + ' high; it needs ' + K.ovenH + '.');
              warn.push(un + ': vent the back behind the oven (cut the back panel); the unit is only ' + dC + ' deep.');
            } else if (z.k === 'micro') {
              fronts.push({ k: 'flap', lo: lo, hi: hi });
            } else if (z.k === 'cubby') {
              var rows = z.rows || 2, cols = z.cols || 3, cw = (inW - (cols - 1) * t) / cols, rl = [];
              for (var r2 = 1; r2 < rows; r2++) rl.push(zb + r2 * (z.h - (rows - 1) * t) / rows + (r2 - 1) * t);
              if (K.cubbyRebate) {   // owner 2026-11-24: shelves across in one piece, dividers through them, halving joints
                rl.forEach(function (ry) { put('Shelf, cubby' + lbl, 'shelf', '', x0 + t, ry, zf, inW, t, dd - t, ['x', 'z'], 'one piece across; halving joint (rebate) where each divider crosses it'); });
                for (var c3 = 1; c3 < cols; c3++) {
                  var dx = x0 + t + c3 * cw + (c3 - 1) * t, p0s = [zb].concat(rl.map(function (v) { return v + t; })), p1s = rl.concat([zb + z.h]);
                  p0s.forEach(function (p0, k) {   // drawn in pieces round the shelf, cut as one
                    var o = put('Divider, cubbies' + lbl, 'carcass', k ? 'Lpart' : '', dx, p0, zf, t, p1s[k] - p0, dd - t, k ? null : ['y', 'z'], k ? '' : 'one piece ' + R(z.h) + ' high through the cubby shelf: halving joint (rebate) where they cross; stops at the back rail');
                    if (!k) o.cut = [R(z.h), R(dd - t)];
                  });
                }
              } else {
                for (var c2 = 1; c2 < cols; c2++) put('Divider, cubbies' + lbl, 'carcass', '', x0 + t + c2 * cw + (c2 - 1) * t, zb, zf, t, z.h, dd - t, ['y', 'z'], 'fixed; stops at the back rails');
                for (c2 = 0; c2 < cols; c2++) rl.forEach(function (ry) { put('Shelf, cubby' + lbl, 'shelf', '', x0 + t + c2 * (cw + t), ry, zf, cw, t, dd - t, ['x', 'z'], 'fixed between the dividers'); });
              }
              var cl = [];
              for (r2 = 1; r2 < rows; r2++) cl.push(zb + r2 * (z.h - (rows - 1) * t) / rows + (r2 - 1) * t + t / 2);
              if (!z.open) doorZones.push({ lo: lo, hi: hi, box: gi, lines: cl });
            } else {   // shelves, adjustable: the count is what gets cut; z.at places them (mm above the bottom of the space)
              var nS = z.n == null ? 2 : z.n, set = K.baseShelfSet, sl = [];
              for (var i2 = 1; i2 <= nS; i2++) {
                var at = z.at && z.at[i2 - 1] != null ? z.at[i2 - 1] : null, sy = at != null ? zb + at : zb + i2 * z.h / (nS + 1) - t / 2;
                sl.push(sy + t / 2);
                var tso = put('Shelf, adjustable' + lbl, 'shelf', '', x0 + t + s.shelfClear, sy, zf + set, inW - 2 * s.shelfClear, t, R(dd - set), ['x', 'z'], s.shelfClear + ' mm clearance each side, set back ' + set + (at != null ? '' : '; placed on site'));
                if (K.adjFull) { tso.cut = [R(inW), R(dd)]; tso.note = 'adjustable: cut the same size as the fixed shelves, then trim ' + s.shelfClear + ' off each end and ' + set + ' off the back when fitting (so it never gets mixed up with a fixed one)'; }
              }
              if (!z.open) doorZones.push({ lo: lo, hi: hi, box: gi, lines: sl });
            }
            yy = zt;
            if (zi < g.length - 1) { put('Shelf, fixed' + lbl, 'shelf', '', x0 + t, yy, zf, inW, t, dd, ['x', 'z'], 'fixed through the sides (confirmat or dowel)'); yy += t; }
          });
          y = ye;
          if (gi === 0 && groups.length > 1) tallJoint = ye;
        });
        // door groups: neighbouring shelf/cubby zones in one box share doors; a fold runs over all of them
        var dg = [];
        doorZones.forEach(function (d) {
          var last = dg[dg.length - 1];
          if (last && (u.fold || last.box === d.box) && d.lo - last.hi < t + 2 * gap + 1) { last.lines = last.lines.concat([(last.hi + d.lo) / 2], d.lines || []); last.hi = d.hi; }
          else dg.push({ lo: d.lo, hi: d.hi, box: d.box, lines: (d.lines || []).slice() });
        });
        var fW = w - 2 * ec;
        // the J-profile goes on an edge within reach (owner: at hand height): the top edge while it is under K.reach,
        // else the bottom edge; u.pull forces one
        function edgeFor(lo, hi, prefer) {
          if (!JP) return 'top';
          var p = u.pull || prefer;
          if (p === 'bottom' && lo + J <= K.reach) return 'bottom';
          if (p === 'top' && hi <= K.reach) return 'top';
          if (hi <= K.reach) return 'top';
          if (lo + J <= K.reach) return 'bottom';
          warn.push(un + ': no edge of a ' + R(hi - lo) + ' front starting at ' + R(lo) + ' is within reach (' + K.reach + '); use a knob or handle there.');
          return 'bottom';
        }
        function front(nm, k, xx, ww, lo, hi, jEdge, note, z0) {
          var h = R(hi - lo - J), yF = JP && jEdge === 'bottom' ? lo + J : lo;
          put(nm + lbl, k === 'door' ? 'door' : 'drawer', k === 'door' ? 'door' : 'front', xx, yF, z0 == null ? -DT : z0, ww, h, DT, ['x', 'y'], (JP ? 'shortened by the ' + J + ' mm J-profile (' + jEdge + ')' : '') + (note ? (JP ? '; ' : '') + note : ''));
          handle(1, ww);
          return h;
        }
        function lift(kind, h) {
          if (kind === 'liftFree') tally('Lift-up fitting, hingeless (set)', 1);
          else { tally('Hinges (pair, soft close)', 1); tally('Lift-up stay, gas or mechanical spring (pair)', 1); }
          if (h > 900) warn.push(un + ': lift-up door ' + R(h) + ' tall: check the fitting takes that size and weight.');
        }
        fronts.forEach(function (f) {
          if (f.k === 'drawer') { var fw2 = floor((fW - (f.n - 1) * gap) / f.n), e1 = edgeFor(f.lo, f.hi, 'top'); for (var q = 0; q < f.n; q++) front('Drawer Front', 'front', x0 + ec + q * (fw2 + gap), fw2, f.lo, f.hi, e1); }
          else lift(u.lift || 'liftHinge', front('Lift-up Flap', 'door', x0 + ec, fW, f.lo, f.hi, edgeFor(f.lo, f.hi, 'bottom'), 'opens upwards'));
        });
        dg.forEach(function (d) {
          var ty = u.fold ? 'fold' : boxType[d.box], e2 = edgeFor(d.lo, d.hi);
          if (ty === 'fold') {
            var lw = floor((fW - gap) / 2);
            front('Folding Door Leaf', 'door', x0 + ec, lw, d.lo, d.hi, e2, 'folds in two');
            front('Folding Door Leaf', 'door', x0 + ec + lw + gap, lw, d.lo, d.hi, e2, 'folds in two');
            tally('Folding door system (180 degree, 2 leaves)', 1);
            if (d.hi - d.lo > 2000) warn.push(un + ': folding leaves ' + R(d.hi - d.lo) + ' tall: check the fitting takes that height and weight.');
          } else if (ty === 'liftHinge' || ty === 'liftFree' || ty === 'liftFold') {
            doorSet(ty, un, lbl, x0 + ec, fW, d.lo, d.hi, d.lines);
          } else if (ty === 'slide') {
            slidePair(lbl, x0 + ec, fW, d.lo, d.hi - d.lo, K.slideD);
          } else {
            var nd = u.doors || (w > 600 ? 2 : 1), dw = floor((fW - gap * (nd - 1)) / nd);
            for (var q = 0; q < nd; q++) {
              var dh = front('Door', 'door', x0 + ec + q * (dw + gap), dw, d.lo, d.hi, e2);
              tally('Hinges (pair, soft close)', dh > 2000 ? 3 : dh > 900 ? 2 : 1);
            }
          }
        });
        if (K.tallBase !== 'plinth') tally('Cabinet legs ' + K.legH / 10 + ' cm', w > 800 ? 6 : 4);
        if (CF > 0) ceilingFiller('over ' + un, w + 2 * t, CF);
        if (K.spareRails) extra.push({ name: 'Mid Stiffening Rail' + lbl, tag: 'frame', kit: 1, a: R(inW), b: K.rail, qty: 1, note: 'spare: fit it across the back at mid height only if the box needs stiffening' });   // the same ceiling gap as the wall cabinets, across the unit and its panels
        if (u.note) warn.push(un + ': ' + u.note);
      }

      curU = '';
      if (base && !run.isl && frontLen > 0) tally('Toe kick 3 m (' + run.name + ')', Math.ceil(frontLen / K.toeLen));
      (run.items || []).forEach(function (it) { tally(it, 1); });
    });

    // island ends and the gloss band under the quartz (owner: 10 cm band; legs and a toe kick all round)
    islands.forEach(function (I) {
      var run = I.run, nm = ' (' + (run.name || 'Island') + ')', L = I.L, D = I.D, A0 = -I.outA, B1 = D + I.outB;
      function iput(name, tag, lx, y, lz, bw, bh, bd, cut, note) {   // island-local: lx along, lz across from side a's fronts
        var ext = { x: bw, y: bh, z: bd }, o = { name: name, tag: tag, kind: tag, y: y, h: bh, cut: [R(ext[cut[0]]), R(ext[cut[1]])], note: note || '', run: run.name, kit: 1 };
        if ((run.axis || 'z') === 'x') { o.x = (run.x || 0) + lx; o.w = bw; o.z = (run.z || 0) + D - lz - bd; o.d = bd; }
        else { o.x = (run.x || 0) + lz; o.w = bd; o.z = (run.z || 0) + lx; o.d = bw; }
        boxes.push(o);
      }
      if (run.frame) {   // the owner's island (2026-11-24)
        var F0 = I.F0, Lf = L - F0, fH = K.bandH, top = run.top || 1100, nx = Math.ceil(Lf / K.frameGap) + 1;
        [[0, 'base frame, ' + fH + ' high, under the cabinets (the toe kick covers it)'], [I.iTop, 'band frame, ' + fH + ' high, on the cabinets: the quartz sits on it']].forEach(function (fr) {
          iput('Island Frame Rail, long' + nm, 'frame', F0, fr[0], t, Lf, fH, t, ['x', 'y'], fr[1]);
          iput('Island Frame Rail, long' + nm, 'frame', F0, fr[0], D - 2 * t, Lf, fH, t, ['x', 'y'], fr[1]);
          for (var k = 0; k < nx; k++) iput('Island Frame Rail, cross' + nm, 'frame', F0 + k * (Lf - t) / (nx - 1), fr[0], 2 * t, t, fH, D - 4 * t, ['z', 'y'], 'between the long rails, about every ' + K.frameGap);
        });
        iput('Island Band Cover, long' + nm, 'panel', F0, I.iTop, 0, Lf, fH, t, ['x', 'y'], 'gloss band under the quartz, on the band frame');
        iput('Island Band Cover, long' + nm, 'panel', F0, I.iTop, D - t, Lf, fH, t, ['x', 'y'], 'gloss band under the quartz, on the band frame');
        iput('Island Band Cover, end' + nm, 'panel', 0, I.iTop, 0, t, fH, D, ['z', 'y'], 'gloss; laps over the ends of the two long covers, above the drawer faces');
        iput('Island End Panel' + nm, 'panel', L, 0, 0, t, top, D, ['y', 'z'], 'gloss; floor to the quartz: covers the end of both frames, the band and the units');
        tally('Toe kick 3 m (' + (run.name || 'Island') + ', all round)', Math.ceil((2 * Lf + 2 * D) / K.toeLen));
        return;
      }
      iput('Island End Panel' + nm, 'panel', -t, 0, A0, t, I.iTop, B1 - A0, ['y', 'z'], 'floor to the top panel');
      iput('Island End Panel' + nm, 'panel', L, 0, A0, t, I.iTop, B1 - A0, ['y', 'z'], 'floor to the top panel');
      // the quartz sits on one panel the size of the top less its doubled edge on every side (owner 2026-11-23)
      var e = run.edge == null ? K.edgeW : run.edge, ohS = run.ohStart || 0, ohE = run.ohEnd || 0, Wt = run.topW || (B1 - A0), Lt = L + ohS + ohE;
      iput('Island Top Panel' + nm, 'panel', -ohS + e, I.iTop, (D - Wt) / 2 + e, Lt - 2 * e, t, Wt - 2 * e, ['x', 'z'], 'the quartz top (' + Lt + ' x ' + Wt + ') less its ' + e + ' doubled edge all round; screw it down onto the carcasses');
      tally('Toe kick 3 m (' + (run.name || 'Island') + ', all round)', Math.ceil((2 * L + 2 * D) / K.toeLen));
    });

    // ceiling fillers (scribed on site) over every wall run: parts only, not placed in 3D
    spec.runs.forEach(function (run) {
      if ((run.kind || 'base') === 'base' || !run.ceilingFiller) return;
      // an L corner's fronts run along both legs: back leg less the return's depth, plus the return less this run's depth
      ceilingFiller(run.name, run.units.reduce(function (a, u) { return a + (u.type === 'gap' ? 0 : u.type === 'panel' ? t : u.type === 'cornerL' ? u.w + u.r - (u.returnDepth || run.depth) - run.depth : u.w); }, 0), run.ceilingFiller);
    });
    // every cut part must fit the chosen board
    cutList(boxes).concat(extra).forEach(function (p) {
      var L = Math.max(p.a, p.b), Wd = Math.min(p.a, p.b);
      if (L > BD[0] || Wd > BD[1]) warn.push(p.name + ' is ' + L + ' x ' + Wd + ', bigger than a ' + K.board + ' board (' + BD[0] + ' x ' + BD[1] + ').');
    });
    return { boxes: boxes, warnings: warn, hardware: hw, hardwareByUnit: hwBy, extra: extra, jPieces: jPieces };
  }

  function build(spec) {
    if (spec && spec.type === 'kitchen') {
      var k = kitchen(spec);
      return { boxes: k.boxes, parts: cutList(k.boxes).concat(k.extra), clashes: clashes(k.boxes), warnings: k.warnings.filter(function (v, i, l) { return l.indexOf(v) === i; }), hardware: k.hardware, hardwareByUnit: k.hardwareByUnit, jPieces: k.jPieces };
    }
    var m = wardrobe(spec);   // wardrobes
    return { boxes: m.boxes, parts: cutList(m.boxes), clashes: clashes(m.boxes), warnings: m.warnings };
  }

  // Which board a kitchen part is cut from (owner 2026-11-24, the colour split): 'gloss' = what shows (doors, drawer faces,
  // panels, fillers, covers, and parts marked gloss), 'back' = the thin backs, 'matte' = everything inside.
  function finishOf(p) {
    if (p.finish) return p.finish;
    var n = String(p.name).toLowerCase();
    if (n.indexOf('back panel') !== -1) return 'back';
    if (p.tag === 'door' || p.tag === 'panel' || /drawer (false )?front/.test(n)) return 'gloss';
    return 'matte';
  }

  var api = { finishOf: finishOf, SHOP: SHOP, KSHOP: KSHOP, BOARDS: BOARDS, build: build, cutList: cutList, clashes: clashes, forViewer: forViewer, edges: edges };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SmartEngine = api;
})(typeof window !== 'undefined' ? window : this);
