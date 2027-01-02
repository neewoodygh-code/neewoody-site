/* © 2015–2026 Neewoody Custom Woodwork, Accra. All rights reserved. Not licensed for copying, rebranding or resale;
 * see https://neewoodygh.com/terms */
/* Counting what a cut list needs, moved word for word out of cut-sheet.html (2026-12-31) so the materials list on a project
 * says the same number of boards and rolls as the Cut Sheet. Sets window.CutCount.
 * count(lists) with lists = the Cut Sheet's saved data [{U, parts, ebState}] returns
 * {lines: [{group, name, qty, price}], bands: {s, d} in mm, big: parts larger than the board, not counted}.
 * Boards are packed by js/board-pack.js (load it first), list by list (each is cut on its own); edge band is added up over all the lists, then rounded to rolls. */
window.CutCount = (function () {
'use strict';
function isDbl(e){ e=e||{}; return e.t===2||e.r===2||e.b===2||e.l===2; }
function cutN(p,e){ return p.qty*(isDbl(e)?2:1); }
function isBackCode(c){ return /\bback\b/i.test(c||''); }
function addBand(b,p,e){ var v=e.gflip?p.W:p.L, h=e.gflip?p.L:p.W, mm=((e.t?h:0)+(e.b?h:0)+(e.l?v:0)+(e.r?v:0))*p.qty; b[isDbl(e)?'d':'s']+=mm; }
function bandRolls(mm,rl){ return Math.ceil(mm/1000/rl); }
function sheetTrim(code, thick){ return isBackCode(code) || (thick>0 && thick<=6) ? 0 : BoardPack.TRIM; }   // thin back panel sheets are not trimmed
function packBoards(items, BL, BW, kerf, allowRotate, trim){   // items: {len along the board, wid across}
  var oversize=[], place=[];
  items.forEach(function(it){
    var fits=(it.len<=BL && it.wid<=BW) || (allowRotate && it.wid<=BL && it.len<=BW);
    if(fits) place.push({l:it.len, w:it.wid}); else oversize.push(it);
  });
  return {count:BoardPack.pack(place, {BL:BL, BW:BW, kerf:kerf, trim:trim, rotate:allowRotate}).count, oversize:oversize};
}

function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }
function count(lists) {
  var lines = [], by = {}, rolls = {}, all = { s: 0, d: 0 }, big = 0;
  function add(group, name, qty, price) { var k = group + '|' + name.toLowerCase(); if (by[k]) by[k].qty += qty; else lines.push(by[k] = { group: group, name: name, qty: qty, price: price }); }
  lists.forEach(function (d) {
    var u = d.U || {}, eb = d.ebState || {}, BL = u.bl || 2440, BW = u.bw || 1220, kerf = u.kerf != null ? u.kerf : 4, rl = u.rollLen > 0 ? u.rollLen : 100;
    var b = { s: 0, d: 0 }, codes = [], map = {};
    (d.parts || []).forEach(function (p) {
      if (!(p.L > 0 && p.W > 0)) return;
      var c = (p.code && p.code.trim()) || (u.code || '').trim() || 'Board', e = eb[p.id] || {};
      if (!map[c]) { map[c] = []; codes.push(c); }
      addBand(b, p, e);
      for (var i = 0; i < cutN(p, e); i++) map[c].push({ len: e.gflip ? p.W : p.L, wid: e.gflip ? p.L : p.W });
    });
    codes.forEach(function (c) {
      var pk = packBoards(map[c], BL, BW, kerf, u.grain === '0' || u.grain === 0, sheetTrim(c, u.thick)); big += pk.oversize.length; if (!pk.count) return;
      if (isBackCode(c)) add('Back panels', 'Back panel, ' + c + ', ' + BL + ' × ' + BW, pk.count, num(u.backPrice, 200));
      else add('Boards', (/^board$/i.test(c) ? 'Board' : 'Board ' + c) + ', ' + BL + ' × ' + BW + (u.thick ? ' × ' + u.thick + ' mm' : ''), pk.count, num(u.boardPrice, 0));
    });
    var r = rolls[rl] || (rolls[rl] = { s: 0, d: 0, u: u }); r.s += b.s; r.d += b.d; all.s += b.s; all.d += b.d;
  });
  Object.keys(rolls).forEach(function (rl) {
    var r = rolls[rl], a = bandRolls(r.s, +rl), w = bandRolls(r.d, +rl);
    if (a) add('Edge band', 'Edge band 18 mm, ' + rl + ' m roll', a, num(r.u.rollPrice, 0));
    if (w) add('Edge band', 'Edge band 36 mm, ' + rl + ' m roll', w, num(r.u.roll36Price, 300));
    if (a + w) add('Edge banding application', 'Edge banding application, per roll', a + w, num(r.u.applyPrice, 0));
  });
  return { lines: lines, bands: all, big: big };
}

return { packBoards: packBoards, sheetTrim: sheetTrim, isDbl: isDbl, cutN: cutN, isBackCode: isBackCode, addBand: addBand, bandRolls: bandRolls, count: count };
})();
