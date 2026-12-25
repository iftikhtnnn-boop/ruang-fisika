/* ==========================================================================
   Ruang Fisika — Physics Multiplayer Lab 2.0
   mp-board.js — Papan penelitian kolaboratif (whiteboard) berbasis canvas.
   Item tersimpan di room.board.items (koordinat ternormalisasi 0..1) dan
   disinkronkan real-time lewat RFMP.Rooms. Mendukung: sketsa pena, sketsa
   gelombang, catatan, rumus, tabel (sel dapat diedit), grafik dari data
   percobaan nyata, penghapus, undo, redo, dan bersihkan papan.
   ========================================================================== */
(function () {
  "use strict";
  var Core = window.RFMP;
  if (!Core) return;

  var COLORS = {
    cyan: "#22d3ee", amber: "#fbbf24", emerald: "#34d399",
    violet: "#a78bfa", rose: "#fb7185", slate: "#e2e8f0"
  };
  var MONO = "'JetBrains Mono', Consolas, monospace";
  var SANS = "Inter, 'Segoe UI', system-ui, sans-serif";

  function hexA(hex, a) {
    var h = String(hex || "#22d3ee").replace("#", "");
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    var n = parseInt(h, 16);
    if (!isFinite(n)) n = 0x22d3ee;
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }
  function round4(v) { return Math.round(v * 10000) / 10000; }
  function rr(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
  function normBox(a, b) {
    return {
      x: Math.max(0.01, Math.min(a.x, b.x)), y: Math.max(0.01, Math.min(a.y, b.y)),
      w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y)
    };
  }
  function distToSeg(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay;
    var len2 = dx * dx + dy * dy;
    var t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
    var cx = ax + t * dx, cy = ay + t * dy;
    return Math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
  }

  function createBoard(opts) {
    opts = opts || {};
    var canvas = opts.canvas;
    if (!canvas) return null;
    var ctx = canvas.getContext("2d");
    var state = {
      w: 0, h: 0, dpr: 1, room: null, tool: "pen", color: "cyan", strokeW: 3,
      drawing: null, eraseGesture: false, textLayout: {}, pointerId: null
    };
    var undoStack = [], redoStack = [], raf = null, destroyed = false;

    function room() { return state.room; }
    function items() { return (state.room && state.room.board && state.room.board.items) || []; }
    function canBoard() { return !!(state.room && state.room.mission); }
    function notifyChange() { if (typeof opts.onChange === "function") { try { opts.onChange(); } catch (e) {} } }
    function reportError(res) {
      if (res && res.error && typeof opts.onError === "function") { try { opts.onError(res.error); } catch (e) {} }
    }

    /* ---------- geometri teks & tabel ---------- */
    function textFont(it, h) {
      var base = (it.size || (it.style === "formula" ? 0.058 : 0.044)) * h;
      base = Math.max(12, Math.min(h * 0.11, base));
      return (it.style === "formula" ? "600 " : "500 ") + base.toFixed(1) + "px " + (it.style === "formula" ? MONO : SANS);
    }
    function wrapLines(c, text, maxW) {
      var out = [];
      String(text || "").split(/\r?\n/).forEach(function (raw) {
        var words = raw.split(/\s+/).filter(Boolean);
        if (!words.length) { out.push(""); return; }
        var line = "";
        words.forEach(function (w) {
          var test = line ? line + " " + w : w;
          if (c.measureText(test).width > maxW && line) { out.push(line); line = w; }
          else line = test;
        });
        if (line) out.push(line);
      });
      return out.length ? out : [""];
    }
    function textLayoutFor(it, w, h) {
      var fs = textFont(it, h);
      ctx.save();
      ctx.font = fs;
      var maxW = Math.max(90, (it.w || (it.style === "formula" ? 0.5 : 0.34)) * w);
      var lines = wrapLines(ctx, it.text || "", maxW);
      ctx.restore();
      var lineH = fs * 1.42;
      var padX = 10, padY = it.style === "formula" ? 7 : 9;
      var tw = 0;
      ctx.save(); ctx.font = fs;
      lines.forEach(function (ln) { var m = ctx.measureText(ln).width; if (m > tw) tw = m; });
      ctx.restore();
      tw = Math.max(36, tw);
      var bw = tw + padX * 2, bh = lines.length * lineH + padY * 2 - (lineH - fs) * 0.92;
      var x = Math.max(6, Math.min(it.x * w, w - bw - 6));
      var y = Math.max(6, Math.min(it.y * h, h - bh - 6));
      return { x: x, y: y, w: bw, h: bh, fs: fs, lines: lines, lineH: lineH, padX: padX, padY: padY };
    }
    function tableGeom(it, w, h) {
      var x = it.x * w, y = it.y * h, bw = it.w * w, bh = it.h * h;
      var cols = Math.max(1, it.cols || 3), rows = Math.max(1, it.rows || 3);
      var headerH = Math.min(bh * 0.34, Math.max(24, (bh / rows) * 1.05));
      var bodyTotal = Math.max(1, bh - headerH);
      var bodyH = rows > 1 ? bodyTotal / (rows - 1) : bodyTotal;
      return { x: x, y: y, w: bw, h: bh, cols: cols, rows: rows, colW: bw / cols, headerH: headerH, bodyH: bodyH };
    }
    function tableCellRect(g, r, ci) {
      var cy = r === 0 ? g.y : g.y + g.headerH + (r - 1) * g.bodyH;
      var ch = r === 0 ? g.headerH : g.bodyH;
      return { x: g.x + ci * g.colW, y: cy, w: g.colW, h: ch };
    }

    /* ---------- gambar latar ---------- */
    function drawBackground(c, w, h) {
      var g = c.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#071a30"); g.addColorStop(1, "#0a2140");
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      var rg = c.createRadialGradient(w * 0.18, h * 0.12, 4, w * 0.18, h * 0.12, w * 0.6);
      rg.addColorStop(0, "rgba(34,211,238,0.08)"); rg.addColorStop(1, "rgba(34,211,238,0)");
      c.fillStyle = rg; c.fillRect(0, 0, w, h);
      var rg2 = c.createRadialGradient(w * 0.9, h * 0.9, 4, w * 0.9, h * 0.9, w * 0.55);
      rg2.addColorStop(0, "rgba(124,58,237,0.10)"); rg2.addColorStop(1, "rgba(124,58,237,0)");
      c.fillStyle = rg2; c.fillRect(0, 0, w, h);
      var gap = Math.max(24, Math.round(w / 36));
      c.fillStyle = "rgba(148,163,184,0.16)";
      for (var x = gap; x < w; x += gap) {
        for (var y = gap; y < h; y += gap) c.fillRect(x, y, 1.5, 1.5);
      }
      c.strokeStyle = "rgba(34,211,238,0.18)"; c.lineWidth = 1;
      c.strokeRect(8.5, 8.5, w - 17, h - 17);
    }

    /* ---------- gambar tiap jenis item ---------- */
    function drawStroke(c, it, w, h, alpha) {
      var pts = it.points || [];
      if (!pts.length) return;
      c.save();
      c.globalAlpha = alpha === undefined ? 1 : alpha;
      c.strokeStyle = COLORS[it.color] || COLORS.cyan;
      c.lineWidth = Math.max(1.4, (it.w || 0.006) * h);
      c.lineCap = "round"; c.lineJoin = "round";
      c.beginPath();
      c.moveTo(pts[0][0] * w, pts[0][1] * h);
      if (pts.length === 1) c.lineTo(pts[0][0] * w + 0.6, pts[0][1] * h + 0.6);
      for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0] * w, pts[i][1] * h);
      c.stroke();
      c.restore();
    }
    function drawWaveItem(c, it, w, h, alpha) {
      var x = it.x * w, y = it.y * h, bw = it.w * w, bh = it.h * h;
      if (bw < 8 || bh < 8) return;
      var col = COLORS[it.color] || COLORS.cyan;
      var cycles = Math.max(1, Math.min(10, it.cycles || 3));
      c.save();
      c.globalAlpha = alpha === undefined ? 1 : alpha;
      c.fillStyle = "rgba(5,18,36,0.62)"; rr(c, x, y, bw, bh, 10); c.fill();
      c.strokeStyle = "rgba(148,163,184,0.3)"; c.lineWidth = 1; c.setLineDash([4, 4]); c.stroke(); c.setLineDash([]);
      var cy = y + bh / 2, amp = Math.max(5, bh * 0.3);
      c.strokeStyle = "rgba(148,163,184,0.3)"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(x + 8, cy); c.lineTo(x + bw - 8, cy); c.stroke();
      // panah arah rambat
      c.beginPath(); c.moveTo(x + bw - 24, cy); c.lineTo(x + bw - 9, cy);
      c.moveTo(x + bw - 14, cy - 4); c.lineTo(x + bw - 9, cy); c.lineTo(x + bw - 14, cy + 4); c.stroke();
      c.beginPath();
      for (var px = 8; px <= bw - 8; px += 2) {
        var yy = cy + Math.sin(((px - 8) / Math.max(1, bw - 16)) * Math.PI * 2 * cycles) * amp;
        if (px === 8) c.moveTo(x + px, yy); else c.lineTo(x + px, yy);
      }
      c.strokeStyle = col; c.lineWidth = 2.2; c.lineJoin = "round"; c.stroke();
      // panah amplitudo
      c.strokeStyle = hexA(col, 0.85); c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(x + 12, cy); c.lineTo(x + 12, cy - amp);
      c.moveTo(x + 9, cy - amp + 5); c.lineTo(x + 12, cy - amp); c.lineTo(x + 15, cy - amp + 5); c.stroke();
      if (bw > 130 && bh > 40) {
        c.font = "600 10px " + MONO; c.fillStyle = col; c.textAlign = "left"; c.textBaseline = "alphabetic";
        c.fillText((it.label || "sketsa gelombang") + " · " + cycles + " siklus", x + 20, y + 16);
      }
      c.restore();
    }
    function drawTextItem(c, it, w, h, alpha) {
      var L = textLayoutFor(it, w, h);
      state.textLayout[it.id] = L;
      var col = COLORS[it.color] || COLORS.cyan;
      var isFormula = it.style === "formula";
      c.save();
      c.globalAlpha = alpha === undefined ? 1 : alpha;
      c.fillStyle = isFormula ? "rgba(5,18,36,0.88)" : "rgba(10,28,50,0.84)";
      rr(c, L.x, L.y, L.w, L.h, isFormula ? 8 : 10); c.fill();
      c.strokeStyle = isFormula ? hexA(col, 0.62) : "rgba(148,163,184,0.36)";
      c.lineWidth = isFormula ? 1.5 : 1; c.stroke();
      c.font = L.fs; c.textBaseline = "alphabetic"; c.textAlign = "left";
      c.fillStyle = isFormula ? "#f8fafc" : "#e2e8f0";
      var ty = L.y + L.padY + L.fs;
      L.lines.forEach(function (ln, i) { c.fillText(ln, L.x + L.padX, ty + i * L.lineH); });
      c.restore();
    }
    function drawTableItem(c, it, w, h, alpha) {
      var g = tableGeom(it, w, h);
      if (g.w < 10 || g.h < 10) return;
      var accent = COLORS[it.color] || COLORS.cyan;
      c.save();
      c.globalAlpha = alpha === undefined ? 1 : alpha;
      c.fillStyle = "rgba(5,18,34,0.92)"; rr(c, g.x, g.y, g.w, g.h, 10); c.fill();
      c.save(); rr(c, g.x, g.y, g.w, g.h, 10); c.clip();
      c.fillStyle = hexA(accent, 0.16); c.fillRect(g.x, g.y, g.w, g.headerH);
      c.restore();
      var fs = Math.max(9.5, Math.min(13.5, Math.min(g.colW * 0.15, g.headerH * 0.42)));
      c.textBaseline = "middle"; c.textAlign = "left";
      var cells = it.cells || [];
      for (var r = 0; r < g.rows; r++) {
        for (var ci = 0; ci < g.cols; ci++) {
          var rc = tableCellRect(g, r, ci);
          var val = (cells[r] && cells[r][ci]) || "";
          if (r > 0) {
            c.strokeStyle = "rgba(148,163,184,0.2)"; c.lineWidth = 1;
            c.beginPath(); c.moveTo(rc.x, rc.y + 0.5); c.lineTo(rc.x + rc.w, rc.y + 0.5); c.stroke();
          }
          if (ci > 0) {
            c.strokeStyle = "rgba(148,163,184,0.2)"; c.lineWidth = 1;
            c.beginPath(); c.moveTo(rc.x + 0.5, rc.y); c.lineTo(rc.x + 0.5, rc.y + rc.h); c.stroke();
          }
          c.save();
          c.beginPath(); c.rect(rc.x + 4, rc.y, Math.max(0, rc.w - 8), rc.h); c.clip();
          c.fillStyle = r === 0 ? "#f8fafc" : "#dbe7f5";
          c.font = (r === 0 ? "700 " : "500 ") + fs.toFixed(1) + "px " + SANS;
          c.fillText(String(val), rc.x + 7, rc.y + rc.h / 2 + 0.5);
          c.restore();
        }
      }
      c.strokeStyle = "rgba(148,163,184,0.42)"; c.lineWidth = 1;
      rr(c, g.x, g.y, g.w, g.h, 10); c.stroke();
      c.beginPath(); c.moveTo(g.x, g.y + g.headerH + 0.5); c.lineTo(g.x + g.w, g.y + g.headerH + 0.5);
      c.strokeStyle = hexA(accent, 0.55); c.lineWidth = 1.4; c.stroke();
      c.restore();
    }
    function drawGraphItem(c, it, w, h, alpha) {
      var x = it.x * w, y = it.y * h, bw = it.w * w, bh = it.h * h;
      if (bw < 20 || bh < 20) return;
      c.save();
      c.globalAlpha = alpha === undefined ? 1 : alpha;
      c.fillStyle = "#0a1930"; rr(c, x, y, bw, bh, 12); c.fill();
      c.save(); rr(c, x, y, bw, bh, 12); c.clip();
      var baseW = 600, baseH = Math.max(170, Math.min(520, Math.round(baseW * bh / bw)));
      c.translate(x, y);
      c.scale(bw / baseW, bh / baseH);
      try { Core.Chart.paint(c, baseW, baseH, state.room || {}); } catch (e) {}
      c.restore();
      c.strokeStyle = "rgba(148,163,184,0.45)"; c.lineWidth = 1.2; rr(c, x + 0.5, y + 0.5, bw - 1, bh - 1, 12); c.stroke();
      c.restore();
    }
    function drawItem(c, it, w, h, alpha) {
      if (!it) return;
      if (it.type === "stroke") drawStroke(c, it, w, h, alpha);
      else if (it.type === "wave") drawWaveItem(c, it, w, h, alpha);
      else if (it.type === "text") drawTextItem(c, it, w, h, alpha);
      else if (it.type === "table") drawTableItem(c, it, w, h, alpha);
      else if (it.type === "graph") drawGraphItem(c, it, w, h, alpha);
    }

    /* ---------- preview saat menggambar ---------- */
    function shapeBox(d, defW, defH) {
      var b = normBox(d.start, d.cur || d.start);
      if (b.w < 0.1 || b.h < 0.1) {
        return {
          x: Math.max(0.01, Math.min(0.985 - defW, d.start.x)),
          y: Math.max(0.01, Math.min(0.985 - defH, d.start.y)),
          w: defW, h: defH
        };
      }
      return { x: b.x, y: b.y, w: Math.min(b.w, Math.max(0.05, 0.99 - b.x)), h: Math.min(b.h, Math.max(0.05, 0.99 - b.y)) };
    }
    function drawPreview(c, w, h) {
      var d = state.drawing;
      if (!d) return;
      var col = COLORS[state.color] || COLORS.cyan;
      if (state.tool === "pen" && d.points && d.points.length) {
        c.save();
        c.strokeStyle = col; c.lineWidth = state.strokeW; c.lineCap = "round"; c.lineJoin = "round";
        c.beginPath(); c.moveTo(d.points[0][0] * w, d.points[0][1] * h);
        for (var i = 1; i < d.points.length; i++) c.lineTo(d.points[i][0] * w, d.points[i][1] * h);
        if (d.points.length === 1) c.lineTo(d.points[0][0] * w + 0.8, d.points[0][1] * h);
        c.stroke(); c.restore();
      } else if (state.tool === "wave") {
        var b = shapeBox(d, 0.44, 0.28);
        drawWaveItem(c, { x: b.x, y: b.y, w: b.w, h: b.h, color: state.color, cycles: 3, label: "gelombang" }, w, h, 0.72);
      } else if (state.tool === "table" && d.moved) {
        var bt = shapeBox(d, 0.42, 0.34);
        drawTableItem(c, {
          x: bt.x, y: bt.y, w: bt.w, h: bt.h, cols: 3, rows: 3, color: state.color,
          cells: [["Besaran", "Nilai", "Satuan"], ["", "", ""], ["", "", ""]]
        }, w, h, 0.68);
      } else if (state.tool === "graph" && d.moved) {
        var bg = shapeBox(d, 0.46, 0.44);
        c.save(); c.globalAlpha = 0.78;
        drawGraphItem(c, { x: bg.x, y: bg.y, w: bg.w, h: bg.h }, w, h, 0.85);
        c.restore();
      } else if (state.tool === "note" || state.tool === "formula") {
        var gx = Math.min(d.start.x * w, w - 132), gy = Math.min(d.start.y * h, h - 44);
        c.save();
        c.strokeStyle = hexA(col, 0.75); c.setLineDash([5, 4]); c.lineWidth = 1.4;
        rr(c, gx, gy, 124, 34, 8); c.stroke(); c.setLineDash([]);
        c.font = "600 11px " + SANS; c.fillStyle = col; c.textAlign = "left"; c.textBaseline = "alphabetic";
        c.fillText("klik untuk menulis " + (state.tool === "formula" ? "rumus…" : "catatan…"), gx, Math.max(13, gy - 6));
        c.restore();
      }
    }

    function draw() {
      if (destroyed || !ctx) return;
      measure();
      if (state.w < 10 || state.h < 10) return;
      var w = state.w, h = state.h;
      ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      drawBackground(ctx, w, h);
      state.textLayout = {};
      var list = items();
      list.forEach(function (it) { drawItem(ctx, it, w, h, 1); });
      if (!list.length && !state.drawing) {
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(226,232,240,0.8)";
        ctx.font = "600 " + Math.max(13, Math.round(Math.min(w * 0.03, 18))) + "px " + SANS;
        ctx.fillText("Papan penelitian masih kosong", w / 2, h / 2 - 12);
        ctx.fillStyle = "rgba(148,163,184,0.8)";
        ctx.font = "500 " + Math.max(11, Math.round(Math.min(w * 0.021, 13))) + "px " + SANS;
        ctx.fillText("Pilih alat di atas, lalu gambar gelombang, tulis catatan/rumus,", w / 2, h / 2 + 12);
        ctx.fillText("atau sisipkan tabel dan grafik dari data percobaan.", w / 2, h / 2 + 30);
        ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      }
      drawPreview(ctx, w, h);
    }
    function scheduleDraw() {
      if (raf || destroyed) return;
      raf = requestAnimationFrame(function () { raf = null; draw(); });
    }

    /* ---------- hit test ---------- */
    function hitItem(it, px, py, w, h) {
      if (!it) return false;
      if (it.type === "stroke") {
        var pts = it.points || [];
        var tol = Math.max(8, (it.w || 0.006) * h + 5);
        if (!pts.length) return false;
        if (pts.length === 1) {
          var dx0 = pts[0][0] * w - px, dy0 = pts[0][1] * h - py;
          return Math.sqrt(dx0 * dx0 + dy0 * dy0) <= tol;
        }
        for (var i = 1; i < pts.length; i++) {
          if (distToSeg(px, py, pts[i - 1][0] * w, pts[i - 1][1] * h, pts[i][0] * w, pts[i][1] * h) <= tol) return true;
        }
        return false;
      }
      var x, y, bw, bh;
      if (it.type === "text") {
        var L = state.textLayout[it.id] || (state.textLayout[it.id] = textLayoutFor(it, w, h));
        x = L.x; y = L.y; bw = L.w; bh = L.h;
        return px >= x - 2 && px <= x + bw + 2 && py >= y - 2 && py <= y + bh + 2;
      }
      x = it.x * w; y = it.y * h; bw = it.w * w; bh = it.h * h;
      return px >= x - 3 && px <= x + bw + 3 && py >= y - 3 && py <= y + bh + 3;
    }
    function hitAt(p) {
      var list = items();
      var px = p.x * state.w, py = p.y * state.h;
      for (var i = list.length - 1; i >= 0; i--) {
        if (hitItem(list[i], px, py, state.w, state.h)) return list[i];
      }
      return null;
    }
    function clone(v) { return JSON.parse(JSON.stringify(v)); }

    /* ---------- aksi & riwayat (undo/redo lokal) ---------- */
    function pushUndo(op) {
      undoStack.push(op);
      if (undoStack.length > 40) undoStack.shift();
      redoStack = [];
      notifyChange();
    }
    function addItem(item) {
      if (!canBoard()) return { ok: false, error: "Pilih kasus terlebih dahulu sebelum menggunakan papan." };
      if (typeof opts.addItem !== "function") return { ok: false, error: "Papan belum terhubung ke ruangan." };
      var res = opts.addItem(item);
      if (res && res.ok) { pushUndo({ type: "add", item: clone(res.item || item) }); scheduleDraw(); }
      else reportError(res);
      return res || { ok: false };
    }
    function removeItem(id) {
      var it = items().find(function (x) { return x.id === id; });
      if (!it) return { ok: false };
      var res = opts.removeItems([id]);
      if (res && res.ok) { pushUndo({ type: "remove", item: clone(it) }); scheduleDraw(); }
      else reportError(res);
      return res || { ok: false };
    }
    function applyUndo(op) {
      if (op.type === "add") return opts.removeItems([op.item.id]);
      if (op.type === "remove") return opts.addItem(clone(op.item));
      if (op.type === "clear") {
        var result = { ok: true };
        op.items.forEach(function (it) {
          var r = opts.addItem(clone(it));
          if (!r || !r.ok) result = r || { ok: false, error: "Sebagian item gagal dipulihkan." };
        });
        return result;
      }
      if (op.type === "update") return opts.updateItem(op.id, clone(op.before));
      return { ok: false };
    }
    function applyRedo(op) {
      if (op.type === "add") return opts.addItem(clone(op.item));
      if (op.type === "remove") return opts.removeItems([op.item.id]);
      if (op.type === "clear") return opts.clearBoard();
      if (op.type === "update") return opts.updateItem(op.id, clone(op.after));
      return { ok: false };
    }
    function undo() {
      var op = undoStack[undoStack.length - 1];
      if (!op) return;
      var res = applyUndo(op);
      if (res && res.ok) { undoStack.pop(); redoStack.push(op); notifyChange(); scheduleDraw(); }
      else reportError(res);
    }
    function redo() {
      var op = redoStack[redoStack.length - 1];
      if (!op) return;
      var res = applyRedo(op);
      if (res && res.ok) { redoStack.pop(); undoStack.push(op); notifyChange(); scheduleDraw(); }
      else reportError(res);
    }
    function clearAll() {
      if (!canBoard()) { reportError({ error: "Pilih kasus terlebih dahulu sebelum menggunakan papan." }); return; }
      var before = clone(items());
      if (!before.length) return;
      var res = opts.clearBoard();
      if (res && res.ok) { pushUndo({ type: "clear", items: before }); scheduleDraw(); }
      else reportError(res);
    }
    function updateItem(id, patch, before) {
      if (typeof opts.updateItem !== "function") return { ok: false };
      var res = opts.updateItem(id, patch);
      if (res && res.ok && before) { pushUndo({ type: "update", id: id, before: clone(before), after: clone(patch) }); scheduleDraw(); }
      else if (!res || !res.ok) reportError(res);
      return res || { ok: false };
    }
    function eraseAt(p) {
      var it = hitAt(p);
      if (!it) return;
      removeItem(it.id);
    }

    /* ---------- pointer ---------- */
    function evPos(ev) {
      var r = canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(1, (ev.clientX - r.left) / Math.max(1, r.width))),
        y: Math.max(0, Math.min(1, (ev.clientY - r.top) / Math.max(1, r.height)))
      };
    }
    function simplify(pts) {
      if (!pts || pts.length <= 1) return pts || [];
      var out = [pts[0]];
      for (var i = 1; i < pts.length; i++) {
        var last = out[out.length - 1];
        if (Math.abs(pts[i][0] - last[0]) + Math.abs(pts[i][1] - last[1]) >= 0.0025) out.push(pts[i]);
      }
      if (out.length === 1 && pts.length > 1) out.push(pts[pts.length - 1]);
      return out;
    }
    function onDown(ev) {
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      if (state.drawing || state.eraseGesture) return;
      if (!canBoard()) { reportError({ error: "Pilih kasus terlebih dahulu sebelum menggunakan papan." }); return; }
      var p = evPos(ev);
      try { canvas.setPointerCapture(ev.pointerId); } catch (e) {}
      state.pointerId = ev.pointerId;
      if (state.tool === "eraser") {
        state.eraseGesture = true;
        eraseAt(p);
        scheduleDraw();
        ev.preventDefault();
        return;
      }
      if (state.tool === "pen") {
        state.drawing = { tool: "pen", points: [[round4(p.x), round4(p.y)]], start: p, cur: p, moved: false };
      } else {
        state.drawing = { tool: state.tool, points: [], start: p, cur: p, moved: false };
      }
      scheduleDraw();
      ev.preventDefault();
    }
    function onMove(ev) {
      if (state.eraseGesture) {
        eraseAt(evPos(ev));
        ev.preventDefault();
        return;
      }
      var d = state.drawing;
      if (!d) return;
      var p = evPos(ev);
      if (d.tool === "pen") {
        var last = d.points[d.points.length - 1];
        var dx = (p.x - last[0]) * state.w, dy = (p.y - last[1]) * state.h;
        if (dx * dx + dy * dy >= 4) {
          d.points.push([round4(p.x), round4(p.y)]);
          if (d.points.length > 900) d.points.shift();
          d.moved = true;
        }
      } else {
        d.cur = p;
        if (Math.abs(p.x - d.start.x) + Math.abs(p.y - d.start.y) > 0.005) d.moved = true;
      }
      scheduleDraw();
      ev.preventDefault();
    }
    function finalize(d) {
      if (d.tool === "pen") {
        var pts = simplify(d.points || []);
        if (pts.length < 1) return;
        addItem({
          type: "stroke", points: pts, color: state.color,
          w: Math.round((state.strokeW / Math.max(240, state.h || 400)) * 100000) / 100000
        });
      } else if (d.tool === "wave") {
        var b = shapeBox(d, 0.44, 0.28);
        addItem({
          type: "wave", x: round4(b.x), y: round4(b.y), w: round4(b.w), h: round4(b.h),
          color: state.color, cycles: 3, label: "sketsa gelombang"
        });
      } else if (d.tool === "table") {
        var bt = shapeBox(d, 0.42, 0.34);
        addItem({
          type: "table", x: round4(bt.x), y: round4(bt.y), w: round4(bt.w), h: round4(bt.h),
          cols: 3, rows: 3, color: state.color,
          cells: [["Besaran", "Nilai", "Satuan"], ["", "", ""], ["", "", ""]]
        });
      } else if (d.tool === "graph") {
        var bg = shapeBox(d, 0.46, 0.44);
        addItem({ type: "graph", x: round4(bg.x), y: round4(bg.y), w: round4(bg.w), h: round4(bg.h) });
      } else if (d.tool === "note" || d.tool === "formula") {
        var isFormula = d.tool === "formula";
        var label = isFormula ? "Tulis rumus fisika (contoh: v = λ · f, T = 1/f)" : "Tulis catatan / hipotesis (contoh: Hipotesis: ...)";
        var txt = window.prompt(label, "");
        if (txt && String(txt).trim()) {
          addItem({
            type: "text", style: isFormula ? "formula" : "note",
            x: round4(Math.min(0.95, Math.max(0.01, d.start.x))),
            y: round4(Math.min(0.94, Math.max(0.015, d.start.y))),
            text: String(txt).trim().slice(0, 220), color: state.color,
            w: isFormula ? 0.5 : 0.34
          });
        }
      }
    }
    function onUp(ev) {
      if (state.eraseGesture) {
        state.eraseGesture = false;
        try { canvas.releasePointerCapture(ev.pointerId); } catch (e) {}
        scheduleDraw();
        return;
      }
      var d = state.drawing;
      if (!d) return;
      state.drawing = null;
      try { canvas.releasePointerCapture(ev.pointerId); } catch (e) {}
      finalize(d);
      scheduleDraw();
      ev.preventDefault();
    }
    function onCancel(ev) {
      state.eraseGesture = false;
      state.drawing = null;
      try { canvas.releasePointerCapture(ev.pointerId); } catch (e) {}
      scheduleDraw();
    }
    function onDblClick(ev) {
      if (!canBoard()) return;
      var p = evPos(ev);
      var it = hitAt(p);
      if (!it) return;
      if (it.type === "text") {
        var next = window.prompt("Ubah teks:", it.text || "");
        if (next === null) return;
        next = String(next).trim().slice(0, 220);
        if (!next || next === it.text) return;
        updateItem(it.id, { text: next }, { text: it.text });
      } else if (it.type === "table") {
        var g = tableGeom(it, state.w, state.h);
        var px = p.x * state.w, py = p.y * state.h;
        if (px < g.x || px > g.x + g.w || py < g.y || py > g.y + g.h) return;
        var ci = Math.floor((px - g.x) / Math.max(1, g.colW));
        ci = Math.max(0, Math.min(g.cols - 1, ci));
        var ri = py <= g.y + g.headerH ? 0 : 1 + Math.floor((py - g.y - g.headerH) / Math.max(1, g.bodyH));
        ri = Math.max(0, Math.min(g.rows - 1, ri));
        var cells = clone(it.cells || []);
        for (var r = 0; r < g.rows; r++) {
          if (!Array.isArray(cells[r])) cells[r] = [];
          for (var cc = 0; cc < g.cols; cc++) if (cells[r][cc] === undefined) cells[r][cc] = "";
        }
        var cur = cells[ri][ci] || "";
        var nextVal = window.prompt("Isi sel tabel (baris " + (ri + 1) + ", kolom " + (ci + 1) + "):", cur);
        if (nextVal === null) return;
        nextVal = String(nextVal).trim().slice(0, 48);
        if (nextVal === cur) return;
        var beforeCells = clone(it.cells || []);
        cells[ri][ci] = nextVal;
        updateItem(it.id, { cells: cells }, { cells: beforeCells });
      } else if (it.type === "wave") {
        var nl = window.prompt("Label sketsa gelombang:", it.label || "sketsa gelombang");
        if (nl === null) return;
        nl = String(nl).trim().slice(0, 60);
        if (!nl || nl === it.label) return;
        updateItem(it.id, { label: nl }, { label: it.label || "sketsa gelombang" });
      }
    }

    /* ---------- ukuran & event ---------- */
    function measure() {
      var rect = canvas.getBoundingClientRect();
      if (rect.width < 10) return false;
      var w = Math.round(rect.width), h = Math.round(rect.height || 380);
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w === state.w && h === state.h && dpr === state.dpr) return false;
      state.w = w; state.h = h; state.dpr = dpr;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      return true;
    }
    function onResize() { measure(); scheduleDraw(); }

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onCancel);
    canvas.addEventListener("dblclick", onDblClick);
    window.addEventListener("resize", onResize);
    var ro = null;
    if ("ResizeObserver" in window) {
      try { ro = new ResizeObserver(function () { onResize(); }); ro.observe(canvas); } catch (e) { ro = null; }
    }
    canvas.style.touchAction = "none";
    canvas.style.cursor = "crosshair";

    function setRoom(room) {
      if (room && state.room && state.room.code !== room.code) {
        undoStack = []; redoStack = []; state.drawing = null; state.eraseGesture = false; notifyChange();
      }
      state.room = room || null;
      scheduleDraw();
    }
    function setTool(tool) {
      state.tool = tool || "pen";
      state.drawing = null;
      canvas.style.cursor = "crosshair";
      scheduleDraw();
    }
    function setColor(color) { if (COLORS[color]) state.color = color; }
    function setStrokeW(px) { state.strokeW = Math.max(1.5, Math.min(10, Number(px) || 3)); }
    function insertText(text, style) {
      if (!text) return { ok: false };
      var n = items().filter(function (x) { return x.type === "text"; }).length;
      return addItem({
        type: "text", style: style === "formula" ? "formula" : "note",
        x: round4(0.06 + (n % 3) * 0.2), y: round4(0.08 + (n % 5) * 0.13),
        text: String(text).slice(0, 220), color: state.color,
        w: style === "formula" ? 0.5 : 0.34
      });
    }
    function destroy() {
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("dblclick", onDblClick);
      window.removeEventListener("resize", onResize);
      if (ro) { try { ro.disconnect(); } catch (e) {} }
    }

    measure();
    draw();
    return {
      setRoom: setRoom, setTool: setTool, setColor: setColor, setStrokeW: setStrokeW,
      getTool: function () { return state.tool; }, getColor: function () { return state.color; },
      undo: undo, redo: redo, clear: clearAll,
      canUndo: function () { return undoStack.length > 0; },
      canRedo: function () { return redoStack.length > 0; },
      insertText: insertText, addItem: addItem, removeItem: removeItem,
      redraw: scheduleDraw, destroy: destroy
    };
  }

  window.RFMP.createBoard = createBoard;
})();
