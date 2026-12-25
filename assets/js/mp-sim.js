/* ==========================================================================
   Ruang Fisika — Physics Multiplayer Lab 2.0
   mp-sim.js — Simulator gelombang & bunyi berbasis hubungan fisika yang benar:
     • Gelombang transversal & longitudinal: T = 1/f, λ = v/f, v = λ·f
     • Interferensi dua sumber: superposisi & resultan amplitudo
     • Bunyi: medium (udara 343, air 1480, baja 5000 m/s), nada, osiloskop
   ========================================================================== */
(function () {
  "use strict";
  var Core = window.RFMP;
  if (!Core) return;

  function createSim(canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext("2d");
    var state = { w: 320, h: 200, dpr: 1, t: 0, last: performance.now(), running: false, staticMode: !!opts.staticMode };
    var params = Core.defaultParams(opts.experiment || "transversal");
    var experiment = Core.EXPERIMENTS[opts.experiment] ? opts.experiment : "transversal";
    var animId = null, destroyed = false;
    var audioCtx = null, oscNode = null, gainNode = null, audioTimer = null;

    var C = {
      cyan: "#22d3ee", cyanSoft: "rgba(34,211,238,0.35)", violet: "#a78bfa", violetSoft: "rgba(167,139,250,0.35)",
      amber: "#fbbf24", emerald: "#34d399", rose: "#fb7185", ink: "#e2e8f0", muted: "rgba(148,163,184,0.8)",
      mono: "'JetBrains Mono', Consolas, monospace", sans: "Inter, 'Segoe UI', sans-serif"
    };
    function rr(c, x, y, w, h, r) {
      r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
      c.beginPath();
      c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
      c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
      c.closePath();
    }
    function txt(c, s, x, y, font, color, align) {
      c.font = font; c.fillStyle = color; c.textAlign = align || "left"; c.textBaseline = "alphabetic";
      c.fillText(s, x, y);
      c.textAlign = "left";
    }
    function chip(c, label, x, y, color) {
      c.font = "600 10.5px " + C.mono;
      var w = c.measureText(label).width + 14;
      c.fillStyle = "rgba(6,20,38,0.72)";
      rr(c, x, y - 13, w, 20, 6); c.fill();
      c.strokeStyle = color; c.lineWidth = 1; c.stroke();
      c.fillStyle = color; c.textBaseline = "middle"; c.fillText(label, x + 7, y - 2.5);
      c.textBaseline = "alphabetic";
      return w;
    }
    function background(c, w, h) {
      var g = c.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#07182c"); g.addColorStop(1, "#0a1f3a");
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      // glowing ambient blobs
      var rg = c.createRadialGradient(w * 0.2, h * 0.2, 4, w * 0.2, h * 0.2, w * 0.55);
      rg.addColorStop(0, "rgba(34,211,238,0.10)"); rg.addColorStop(1, "rgba(34,211,238,0)");
      c.fillStyle = rg; c.fillRect(0, 0, w, h);
      var rg2 = c.createRadialGradient(w * 0.85, h * 0.85, 4, w * 0.85, h * 0.85, w * 0.5);
      rg2.addColorStop(0, "rgba(124,58,237,0.12)"); rg2.addColorStop(1, "rgba(124,58,237,0)");
      c.fillStyle = rg2; c.fillRect(0, 0, w, h);
      c.strokeStyle = "rgba(148,163,184,0.08)"; c.lineWidth = 1;
      var gs = 32;
      for (var x = gs; x < w; x += gs) { c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, h); c.stroke(); }
      for (var y = gs; y < h; y += gs) { c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(w, y + 0.5); c.stroke(); }
    }
    function bracket(c, x1, x2, y, color, label, labelAbove) {
      c.strokeStyle = color; c.fillStyle = color; c.lineWidth = 1.5; c.setLineDash([]);
      c.beginPath(); c.moveTo(x1, y - 5); c.lineTo(x1, y + 5); c.moveTo(x2, y - 5); c.lineTo(x2, y + 5); c.stroke();
      c.beginPath(); c.moveTo(x1, y); c.lineTo(x2, y); c.stroke();
      if (label) {
        c.font = "600 10.5px " + C.mono;
        c.textAlign = "center";
        c.fillText(label, (x1 + x2) / 2, labelAbove === false ? y + 17 : y - 8);
        c.textAlign = "left";
      }
    }

    /* ---------- Gelombang transversal ---------- */
    function drawTransversal(c, w, h, res) {
      var f = res.frequency || 2, lam = res.wavelength || 2, A = res.amplitude || 1.2, v = res.speed || 4;
      var padL = Math.max(46, w * 0.07), padR = 18, padT = 40, padB = Math.max(40, h * 0.16);
      var pw = w - padL - padR, ph = h - padT - padB;
      var cy = padT + ph / 2;
      var spanM = lam * 4;                     // 4 panjang gelombang penuh di layar
      var pxPerM = pw / spanM;
      var lamPx = lam * pxPerM;
      var ampPx = Math.min(ph * 0.4, (A / 2) * ph * 0.42);
      var phaseAt = function (xM) { return 2 * Math.PI * (xM / lam - f * state.t); };

      // sumbu & referensi
      c.strokeStyle = "rgba(148,163,184,0.28)"; c.lineWidth = 1; c.setLineDash([5, 6]);
      c.beginPath(); c.moveTo(padL, cy); c.lineTo(padL + pw, cy); c.stroke(); c.setLineDash([]);
      // label jarak (meter)
      var tickEvery = Math.max(1, Math.round(spanM / 8));
      for (var m = 0; m <= spanM + 0.001; m += tickEvery) {
        var tx = padL + m * pxPerM;
        c.strokeStyle = "rgba(148,163,184,0.18)"; c.beginPath(); c.moveTo(tx, padT); c.lineTo(tx, padT + ph); c.stroke();
        txt(c, Core.fmt(m, 0) + " m", tx + 3, padT + ph + 13, "500 9px " + C.mono, "rgba(148,163,184,0.7)");
      }
      // envelope amplitudo
      c.strokeStyle = "rgba(251,191,36,0.45)"; c.lineWidth = 1.2; c.setLineDash([4, 5]);
      c.beginPath(); c.moveTo(padL, cy - ampPx); c.lineTo(padL + pw, cy - ampPx);
      c.moveTo(padL, cy + ampPx); c.lineTo(padL + pw, cy + ampPx); c.stroke(); c.setLineDash([]);
      // bracket amplitudo di kiri
      bracket(c, padL - 12, padL - 12, cy, C.amber, "");
      c.strokeStyle = C.amber; c.beginPath(); c.moveTo(padL - 12, cy - ampPx); c.lineTo(padL - 12, cy + ampPx); c.stroke();
      c.beginPath(); c.moveTo(padL - 17, cy - ampPx); c.lineTo(padL - 7, cy - ampPx); c.moveTo(padL - 17, cy + ampPx); c.lineTo(padL - 7, cy + ampPx); c.stroke();
      c.save(); c.translate(padL - 20, cy); c.rotate(-Math.PI / 2);
      txt(c, "A = " + Core.fmt(A, 1) + " m", 0, 6, "600 10px " + C.mono, C.amber, "center"); c.restore();

      // gelombang utama
      var wave = function (phaseShift, ampMul) {
        c.beginPath();
        for (var px = 0; px <= pw; px += 2) {
          var y = cy + Math.sin(phaseAt(px / pxPerM) + (phaseShift || 0)) * ampPx * (ampMul || 1);
          if (px === 0) c.moveTo(padL + px, y); else c.lineTo(padL + px, y);
        }
      };
      // bayangan halus
      wave(-0.35, 0.96);
      c.strokeStyle = "rgba(34,211,238,0.16)"; c.lineWidth = 7; c.lineJoin = "round"; c.stroke();
      wave(0, 1);
      c.strokeStyle = "rgba(34,211,238,0.35)"; c.lineWidth = 7; c.stroke();
      c.save();
      c.strokeStyle = C.cyan; c.lineWidth = 2.6; c.lineJoin = "round"; c.lineCap = "round";
      c.shadowColor = "rgba(34,211,238,0.85)"; c.shadowBlur = 13; c.stroke(); c.restore();

      // partikel medium di x tetap (bergetar naik-turun)
      var probeX = padL + pw * 0.22;
      var probeY = cy + Math.sin(phaseAt((probeX - padL) / pxPerM)) * ampPx;
      c.strokeStyle = "rgba(251,191,36,0.4)"; c.setLineDash([3, 4]); c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(probeX, padT); c.lineTo(probeX, padT + ph); c.stroke(); c.setLineDash([]);
      c.beginPath(); c.arc(probeX, probeY, 5.5, 0, Math.PI * 2); c.fillStyle = C.amber; c.fill();
      c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = 1.5; c.stroke();
      // panah arah getar
      txt(c, "partikel bergetar", probeX + 9, padT + 14, "600 9.5px " + C.sans, "rgba(251,191,36,0.95)");

      // bracket panjang gelombang (antar puncak berurutan)
      var crestM = lam * (0.25 + f * state.t);
      var crestPx = ((crestM % lam) + lam) % lam * pxPerM;
      var x1 = padL + crestPx;
      var x2 = x1 + lamPx;
      if (x2 > padL + pw - 4) { x1 -= (x2 - (padL + pw - 4)); x2 = padL + pw - 4; }
      if (x2 - x1 > 24) bracket(c, x1, x2, padT + ph + 24, C.amber, "λ = " + Core.fmt(lam, 2) + " m", false);

      txt(c, "GELOMBANG TRANSVERSAL", padL, 22, "700 11px " + C.sans, "rgba(226,232,240,0.95)");
      txt(c, "v = λ · f = " + Core.fmt(v, 1) + " m/s", w - padR, 22, "600 10.5px " + C.mono, "rgba(148,163,184,0.9)", "right");
      chip(c, "f = " + Core.fmt(f, 1) + " Hz", padL, h - 10, C.cyan);
      chip(c, "T = " + Core.fmt(res.period, 2) + " s", padL + 104, h - 10, C.amber);
      chip(c, "λ = " + Core.fmt(lam, 2) + " m", padL + 218, h - 10, C.emerald);
    }

    /* ---------- Gelombang longitudinal ---------- */
    function drawLongitudinal(c, w, h, res) {
      var f = res.frequency || 2, lam = res.wavelength || 2, A = res.amplitude || 1.2, v = res.speed || 4;
      var padL = Math.max(46, w * 0.07), padR = 18, padT = 40, padB = Math.max(44, h * 0.17);
      var pw = w - padL - padR, ph = h - padT - padB;
      var cy = padT + ph / 2;
      var spanM = lam * 3.2;
      var pxPerM = pw / spanM;
      var lamPx = lam * pxPerM;
      var ampPx = Math.min(16, ph * 0.1 + A * 6);

      // pita kepadatan (kompresi/rarefaksi)
      var bandW = 5;
      for (var bx = 0; bx < pw; bx += bandW) {
        var xM = bx / pxPerM;
        var phase = 2 * Math.PI * (xM / lam - f * state.t);
        var comp = -Math.cos(phase); // >0 = rapat (kompresi)
        var a = 0.05 + Math.max(0, comp) * 0.24;
        c.fillStyle = comp >= 0 ? "rgba(34,211,238," + a.toFixed(3) + ")" : "rgba(167,139,250," + (a * 0.7).toFixed(3) + ")";
        c.fillRect(padL + bx, padT + 6, bandW + 0.5, ph - 12);
      }
      // garis referensi
      c.strokeStyle = "rgba(148,163,184,0.25)"; c.setLineDash([5, 6]);
      c.beginPath(); c.moveTo(padL, cy); c.lineTo(padL + pw, cy); c.stroke(); c.setLineDash([]);
      // gelombang kepadatan halus ( kurva cos )
      c.beginPath();
      for (var px = 0; px <= pw; px += 2) {
        var phs = 2 * Math.PI * ((px / pxPerM) / lam - f * state.t);
        var y = cy - Math.cos(phs) * (ph * 0.26);
        if (px === 0) c.moveTo(padL + px, y); else c.lineTo(padL + px, y);
      }
      c.strokeStyle = "rgba(34,211,238,0.28)"; c.lineWidth = 1.6; c.stroke();

      // partikel medium (bergetar sejajar arah rambat)
      var count = Math.max(26, Math.min(52, Math.round(pw / 12)));
      for (var i = 0; i <= count; i++) {
        var x0 = (i / count) * spanM;
        var phi = 2 * Math.PI * (x0 / lam - f * state.t);
        var dx = Math.sin(phi) * ampPx;
        var pxp = padL + (x0 * pxPerM) + dx;
        var dens = -Math.cos(phi);
        var rad = 2.4 + Math.max(0, dens) * 2.6;
        var alpha = 0.55 + Math.max(0, dens) * 0.45;
        c.beginPath(); c.arc(pxp, cy, rad, 0, Math.PI * 2);
        c.fillStyle = dens >= 0 ? "rgba(34,211,238," + alpha.toFixed(2) + ")" : "rgba(167,139,250," + (alpha * 0.9).toFixed(2) + ")";
        c.fill();
      }
      // panah arah rambat
      var ax = padL + pw - 74, ay = padT + 14;
      c.strokeStyle = "rgba(226,232,240,0.75)"; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + 46, ay); c.moveTo(ax + 40, ay - 4); c.lineTo(ax + 46, ay); c.lineTo(ax + 40, ay + 4); c.stroke();
      txt(c, "arah rambat", ax + 23, ay - 8, "600 9px " + C.sans, "rgba(226,232,240,0.75)", "center");
      // label kompresi/rarefaksi
      var compPh = ((0.5 + f * state.t) % 1 + 1) % 1; // posisi kompresi x/λ
      var compX = padL + compPh * lamPx;
      var rarePh = ((0.5 + f * state.t + 0.5) % 1 + 1) % 1;
      var rareX = padL + rarePh * lamPx;
      c.strokeStyle = "rgba(34,211,238,0.7)"; c.lineWidth = 1.2; c.setLineDash([3, 4]);
      c.beginPath(); c.moveTo(compX, padT + 6); c.lineTo(compX, padT + ph - 6); c.stroke(); c.setLineDash([]);
      txt(c, "rapat", compX, padT + 16, "700 9.5px " + C.sans, "rgba(34,211,238,0.95)", "center");
      txt(c, "renggang", rareX, padT + 16, "700 9.5px " + C.sans, "rgba(167,139,250,0.95)", "center");

      // bracket λ dari dua pusat kompresi berurutan
      var c1 = padL + (((0.5 + f * state.t) % 1 + 1) % 1) * lamPx;
      var c2 = c1 + lamPx;
      if (c2 > padL + pw - 4) { c1 -= (c2 - (padL + pw - 4)); c2 = padL + pw - 4; }
      if (c2 - c1 > 24) bracket(c, c1, c2, padT + ph + 22, C.amber, "λ = " + Core.fmt(lam, 2) + " m", false);

      txt(c, "GELOMBANG LONGITUDINAL", padL, 22, "700 11px " + C.sans, "rgba(226,232,240,0.95)");
      txt(c, "v = λ · f = " + Core.fmt(v, 1) + " m/s", w - padR, 22, "600 10.5px " + C.mono, "rgba(148,163,184,0.9)", "right");
      chip(c, "f = " + Core.fmt(f, 1) + " Hz", padL, h - 10, C.cyan);
      chip(c, "T = " + Core.fmt(res.period, 2) + " s", padL + 104, h - 10, C.amber);
      chip(c, "λ = " + Core.fmt(lam, 2) + " m", padL + 218, h - 10, C.emerald);
    }

    /* ---------- Interferensi dua sumber ---------- */
    function drawInterference(c, w, h, res) {
      var f1 = res.freq1 || 2, f2 = res.freq2 || 2, a1 = res.amp1 || 1, a2 = res.amp2 || 1;
      var pd = res.phaseDiff || 0, v = res.speed || 4;
      var padL = 20, padR = 20, top = 36, bottomChips = 28;
      var scopeH = Math.max(46, Math.min(72, h * 0.22));
      var mainTop = top, mainH = Math.max(60, h - bottomChips - scopeH - mainTop - 12);
      var s1x = w * 0.3, s2x = w * 0.7, sy = mainTop + mainH * 0.5;
      var lam1 = v / f1, lam2 = v / f2;
      var pxPerM = Core.clamp(54 / Math.max(0.3, (lam1 + lam2) / 2), 12, 46);
      var lam1px = lam1 * pxPerM, lam2px = lam2 * pxPerM;

      // area gelombang (clip)
      c.save();
      c.beginPath(); c.rect(padL, mainTop, w - padL - padR, mainH); c.clip();
      var maxR = Math.sqrt(Math.pow(w, 2) + Math.pow(mainH, 2));
      function rings(sx, syc, lamPx, f, color, phaseOffset) {
        var vb = state.t * v * pxPerM + phaseOffset * lamPx;
        var base = ((vb % lamPx) + lamPx) % lamPx;
        for (var r = base; r < maxR; r += lamPx) {
          if (r < 6) continue;
          var alpha = Math.max(0.05, 0.55 - r / (maxR * 1.7));
          c.beginPath(); c.arc(sx, syc, r, 0, Math.PI * 2);
          c.strokeStyle = color.replace("ALPHA", alpha.toFixed(2)); c.lineWidth = 1.6; c.stroke();
        }
      }
      rings(s1x, sy, lam1px, f1, "rgba(34,211,238,ALPHA)", 0);
      rings(s2x, sy, lam2px, f2, "rgba(167,139,250,ALPHA)", pd / 360);
      // titik uji di tengah kedua sumber
      var d1 = Math.abs(s2x - s1x) / 2 / pxPerM, d2 = d1;
      var w1 = a1 * Math.sin(2 * Math.PI * (f1 * state.t - d1 / lam1));
      var w2 = a2 * Math.sin(2 * Math.PI * (f2 * state.t - d2 / lam2) + pd * Math.PI / 180);
      var sum = w1 + w2;
      var probeX = (s1x + s2x) / 2;
      var pr = 5 + Math.min(14, Math.abs(sum) / Math.max(0.001, a1 + a2) * 10);
      c.beginPath(); c.arc(probeX, sy, pr, 0, Math.PI * 2);
      c.fillStyle = Math.abs(sum) > (a1 + a2) * 0.6 ? "rgba(52,211,153,0.85)" : "rgba(251,191,36,0.85)";
      c.fill(); c.strokeStyle = "rgba(255,255,255,0.9)"; c.lineWidth = 1.5; c.stroke();
      c.restore();

      // sumber
      function source(sx, color, label) {
        c.beginPath(); c.arc(sx, sy, 8, 0, Math.PI * 2); c.fillStyle = color; c.fill();
        c.strokeStyle = "rgba(255,255,255,0.7)"; c.lineWidth = 1.5; c.stroke();
        c.beginPath(); c.arc(sx, sy, 13 + Math.sin(state.t * 5) * 2, 0, Math.PI * 2);
        c.strokeStyle = color.replace("1)", "0.35)"); c.lineWidth = 1.2; c.stroke();
        var lx = sx < w / 2 ? sx - 4 : sx + 4;
        txt(c, label, lx, sy - 18, "700 10px " + C.mono, color, sx < w / 2 ? "right" : "left");
      }
      source(s1x, "rgba(34,211,238,1)", "S1");
      source(s2x, "rgba(167,139,250,1)", "S2");
      if (s1x - 16 > padL) {
        txt(c, "f1=" + Core.fmt(f1, 1) + "Hz", s1x - 18, sy + 22, "500 9px " + C.mono, "rgba(34,211,238,0.85)", "right");
        txt(c, "A1=" + Core.fmt(a1, 1), s1x - 18, sy + 35, "500 9px " + C.mono, "rgba(148,163,184,0.8)", "right");
        txt(c, "f2=" + Core.fmt(f2, 1) + "Hz", s2x + 18, sy + 22, "500 9px " + C.mono, "rgba(167,139,250,0.9)");
        txt(c, "A2=" + Core.fmt(a2, 1), s2x + 18, sy + 35, "500 9px " + C.mono, "rgba(148,163,184,0.8)");
      }
      // titik uji label
      txt(c, "titik uji", probeX, sy - 20, "600 9px " + C.sans, "rgba(226,232,240,0.75)", "center");

      // strip resultan
      var iy = h - bottomChips - scopeH - 2, ix = padL, iw = w - padL - padR, ih = scopeH;
      c.fillStyle = "rgba(4,14,28,0.68)"; rr(c, ix, iy, iw, ih, 10); c.fill();
      c.strokeStyle = "rgba(148,163,184,0.22)"; c.lineWidth = 1; c.stroke();
      var mid = iy + ih / 2 + 4, ampH = (ih - 20) / 2;
      c.strokeStyle = "rgba(148,163,184,0.28)"; c.setLineDash([4, 5]);
      c.beginPath(); c.moveTo(ix + 8, mid); c.lineTo(ix + iw - 8, mid); c.stroke(); c.setLineDash([]);
      c.beginPath();
      var N = 96;
      for (var i = 0; i <= N; i++) {
        var xx = ix + 8 + (i / N) * (iw - 16);
        var extra = ((i / N) - 0.5) * 2.2; // variasi posisi di sekitar garis sumber
        var dd1 = Math.sqrt(Math.pow(extra, 2) + 0.0001) * 2 + d1;
        var dd2 = Math.sqrt(Math.pow(extra, 2) + 0.0001) * 2 + d2;
        var v1 = a1 * Math.sin(2 * Math.PI * (f1 * state.t - dd1 / lam1));
        var v2 = a2 * Math.sin(2 * Math.PI * (f2 * state.t - dd2 / lam2) + pd * Math.PI / 180);
        var val = (v1 + v2) / Math.max(0.001, a1 + a2);
        var yy = mid - Core.clamp(val, -1.2, 1.2) * (ampH * 0.82);
        if (i === 0) c.moveTo(xx, yy); else c.lineTo(xx, yy);
      }
      c.strokeStyle = C.emerald; c.lineWidth = 2; c.lineJoin = "round"; c.stroke();
      txt(c, "Resultan gelombang (profil ruang)", ix + 10, iy + 13, "600 9.5px " + C.sans, "rgba(226,232,240,0.82)");

      txt(c, "INTERFERENSI DUA SUMBER", padL, 21, "700 11px " + C.sans, "rgba(226,232,240,0.95)");
      txt(c, res.coherent ? ("Δφ = " + Core.fmt(pd, 0) + "° · " + res.superposition) : "frekuensi tidak sama (tidak koheren)", w - padR, 21, "600 10px " + C.mono, res.coherent ? (Math.abs(pd - 180) < 10 ? C.amber : C.cyan) : C.rose, "right");
      chip(c, "f1 = " + Core.fmt(f1, 1) + " Hz", padL, h - 9, C.cyan);
      chip(c, "f2 = " + Core.fmt(f2, 1) + " Hz", padL + 106, h - 9, C.violet);
      chip(c, "Ares = " + Core.fmt(res.amplitudeResultant, 2), padL + 212, h - 9, C.emerald);
      chip(c, "Δφ = " + Core.fmt(pd, 0) + "°", padL + 334, h - 9, C.amber);
      chip(c, "v = " + Core.fmt(v, 1) + " m/s", padL + 420, h - 9, "rgba(203,213,225,0.9)");
    }

    /* ---------- Bunyi ---------- */
    function drawSound(c, w, h, res) {
      var f = res.frequency || 440, A = res.amplitude || 0.6, v = res.speed || 343, lam = res.wavelength || v / f;
      var padL = 16, padR = 16, top = 36, bottomChips = 28;
      var scopeH = Math.max(50, Math.min(74, h * 0.26));
      var tubeTop = top + 2, tubeH = Math.max(44, h - bottomChips - scopeH - tubeTop - 12);
      var cyT = tubeTop + tubeH / 2;
      var spkX = padL + 4, spkW = 34, coneX = padL + 44;
      var tubeX0 = padL + 56, tubeX1 = w - padR, tubeW = tubeX1 - tubeX0;
      // skala waktu visual agar tetap nyaman ditonton (bukan skala real-time 1:1)
      var vf = Core.clamp(f / 160, 0.55, 4.2);
      var spanLam = 3.2, lamPx = tubeW / spanLam, pxPerM = lamPx / lam;

      // speaker
      c.fillStyle = "rgba(15,32,56,0.95)"; rr(c, spkX, cyT - 24, spkW, 48, 8); c.fill();
      c.strokeStyle = "rgba(148,163,184,0.35)"; c.lineWidth = 1; c.stroke();
      c.beginPath(); c.arc(spkX + spkW / 2, cyT, 8, 0, Math.PI * 2);
      c.fillStyle = "rgba(34,211,238,0.25)"; c.fill(); c.strokeStyle = "rgba(34,211,238,0.7)"; c.lineWidth = 1.4; c.stroke();
      var vib = Math.sin(2 * Math.PI * vf * state.t) * (3 + A * 5);
      c.fillStyle = "rgba(251,191,36,0.9)";
      c.beginPath();
      c.moveTo(spkX + spkW, cyT - 17); c.lineTo(coneX + vib, cyT - 26); c.lineTo(coneX + vib, cyT + 26); c.lineTo(spkX + spkW, cyT + 17);
      c.closePath(); c.fill();
      c.strokeStyle = "rgba(255,255,255,0.35)"; c.lineWidth = 1; c.stroke();

      // tabung medium
      c.save();
      rr(c, tubeX0, tubeTop, tubeW, tubeH, 10); c.clip();
      c.fillStyle = "rgba(4,14,28,0.6)"; c.fillRect(tubeX0, tubeTop, tubeW, tubeH);
      var barW = 3;
      for (var bx = 0; bx < tubeW; bx += barW) {
        var xM = bx / pxPerM;
        var ph = 2 * Math.PI * (xM / lam - vf * state.t);
        var p = Math.sin(ph);
        var dens = 0.5 + 0.5 * p;
        var bh = tubeH * (0.3 + 0.55 * A * dens);
        var alpha = 0.10 + dens * 0.55;
        c.fillStyle = p >= 0 ? "rgba(34,211,238," + alpha.toFixed(3) + ")" : "rgba(167,139,250," + (alpha * 0.75).toFixed(3) + ")";
        c.fillRect(tubeX0 + bx, cyT - bh / 2, barW + 0.6, bh);
      }
      // partikel medium bergetar sejajar rambat
      var dots = Math.max(14, Math.round(tubeW / 22));
      for (var i = 0; i <= dots; i++) {
        var x0 = (i / dots) * (tubeW - 12) + 6;
        var ph2 = 2 * Math.PI * ((x0 / pxPerM) / lam - vf * state.t);
        var dx = Math.sin(ph2) * (4 + A * 7);
        c.beginPath(); c.arc(tubeX0 + x0 + dx, cyT, 2.3, 0, Math.PI * 2);
        c.fillStyle = "rgba(251,191,36,0.85)"; c.fill();
      }
      c.restore();
      c.strokeStyle = "rgba(148,163,184,0.28)"; c.lineWidth = 1;
      rr(c, tubeX0, tubeTop, tubeW, tubeH, 10); c.stroke();

      // bracket λ antar pusat kompresi
      var phaseComp = (((vf * state.t) % 1) + 1) % 1;
      var c1 = tubeX0 + Math.min(tubeW - 4, Math.max(0, phaseComp * lamPx + lamPx * 0.0));
      var c2 = c1 + lamPx;
      if (c2 > tubeX1 - 4) { c1 -= (c2 - (tubeX1 - 4)); c2 = tubeX1 - 4; }
      if (c2 - c1 > 20) bracket(c, c1, c2, tubeTop + tubeH + 9, C.amber, "λ = " + Core.fmt(lam, 2) + " m", true);

      // osiloskop
      var ix = padL, iw = w - padL - padR, iy = h - bottomChips - scopeH - 2, ih = scopeH;
      c.fillStyle = "rgba(4,14,28,0.72)"; rr(c, ix, iy, iw, ih, 10); c.fill();
      c.strokeStyle = "rgba(148,163,184,0.22)"; c.lineWidth = 1; c.stroke();
      var mid = iy + ih / 2 + 5, ampH = (ih - 22) / 2;
      c.strokeStyle = "rgba(148,163,184,0.26)"; c.setLineDash([4, 5]);
      c.beginPath(); c.moveTo(ix + 8, mid); c.lineTo(ix + iw - 8, mid); c.stroke(); c.setLineDash([]);
      // gelombang sinus (4 siklus)
      c.beginPath();
      for (var sx = 0; sx <= iw - 16; sx += 2) {
        var frac = sx / (iw - 16);
        var yy = mid - Math.sin(2 * Math.PI * (frac * 4 - vf * state.t * 0.25)) * ampH * (0.25 + A * 0.75);
        if (sx === 0) c.moveTo(ix + 8 + sx, yy); else c.lineTo(ix + 8 + sx, yy);
      }
      c.save(); c.strokeStyle = C.emerald; c.lineWidth = 2; c.lineJoin = "round";
      c.shadowColor = "rgba(52,211,153,0.8)"; c.shadowBlur = 10; c.stroke(); c.restore();
      txt(c, "Osiloskop — bentuk gelombang bunyi", ix + 10, iy + 13, "600 9.5px " + C.sans, "rgba(226,232,240,0.82)");
      var pitchColor = res.pitch.level === "Tinggi" ? C.rose : (res.pitch.level === "Sedang" ? C.cyan : C.violet);
      txt(c, "Nada " + res.pitch.level + " (" + res.pitch.note + ")", ix + iw - 10, iy + 13, "700 10px " + C.mono, pitchColor, "right");

      txt(c, "STASIUN BUNYI", padL, 21, "700 11px " + C.sans, "rgba(226,232,240,0.95)");
      txt(c, (res.mediumLabel || "Udara") + " · v = " + Core.fmt(v, 0) + " m/s", w - padR, 21, "600 10.5px " + C.mono, "rgba(148,163,184,0.9)", "right");
      chip(c, "f = " + Core.fmt(f, 0) + " Hz", padL, h - 9, C.cyan);
      chip(c, "T = " + Core.fmt(res.period, 4) + " s", padL + 104, h - 9, C.amber);
      chip(c, "λ = " + Core.fmt(lam, 2) + " m", padL + 224, h - 9, C.emerald);
      chip(c, "A = " + Core.fmt(A, 2), padL + 338, h - 9, C.violet);
    }

    function drawCurrent(c, w, h) {
      var exp = experiment;
      if (exp === "sound") drawSound(c, w, h, Core.computeResults(params, "sound"));
      else if (exp === "interference") drawInterference(c, w, h, Core.computeResults(params, "interference"));
      else if (exp === "longitudinal") drawLongitudinal(c, w, h, Core.computeResults(params, "longitudinal"));
      else drawTransversal(c, w, h, Core.computeResults(params, "transversal"));
    }

    /* ---------- Ukuran, loop, audio ---------- */
    function measure() {
      var rect = canvas.getBoundingClientRect();
      if (rect.width < 10) return;
      var w = Math.round(rect.width), h = Math.round(rect.height || 220);
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w === state.w && h === state.h && state.dpr === dpr) return;
      state.w = w; state.h = h; state.dpr = dpr;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    function draw() {
      if (!ctx || state.w < 10 || state.h < 10) return;
      ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
      background(ctx, state.w, state.h);
      drawCurrent(ctx, state.w, state.h);
    }
    function frame(now) {
      if (destroyed) return;
      var dt = Math.min((now - state.last) / 1000, 0.05);
      state.last = now;
      measure();
      if (state.running) state.t += dt;
      draw();
      animId = requestAnimationFrame(frame);
    }
    function setRoom(r) {
      if (!r) return;
      var exp = Core.EXPERIMENTS[r.experiment] ? r.experiment : "transversal";
      if (exp !== experiment) state.t = 0;
      experiment = exp;
      params = Object.assign(Core.defaultParams(exp), r.params || {});
      params.experiment = exp;
      state.running = !!params.running;
    }
    function setStatic(p, exp, running) {
      var e = Core.EXPERIMENTS[exp] ? exp : "transversal";
      if (e !== experiment) state.t = 0;
      experiment = e;
      params = Object.assign(Core.defaultParams(e), p || {});
      params.experiment = e;
      state.running = running !== false;
    }
    function snapshot() {
      var off = document.createElement("canvas");
      off.width = 880; off.height = 440;
      var octx = off.getContext("2d");
      var oldCtx = ctx, ow = state.w, oh = state.h, od = state.dpr;
      ctx = octx; state.w = 880; state.h = 440; state.dpr = 1;
      background(ctx, state.w, state.h);
      drawCurrent(ctx, state.w, state.h);
      ctx = oldCtx; state.w = ow; state.h = oh; state.dpr = od;
      var url = "";
      try { url = off.toDataURL("image/jpeg", 0.82); } catch (e) {}
      return { dataUrl: url, width: 880, height: 440, experiment: experiment, params: JSON.parse(JSON.stringify(params)) };
    }
    function playPitch() {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === "suspended" && audioCtx.resume) audioCtx.resume();
        stopPitch();
        var r = Core.computeResults(params, "sound");
        var f = Core.clamp(r.frequency || 440, 60, 2000);
        var a = Core.clamp(r.amplitude || 0.6, 0.15, 1);
        oscNode = audioCtx.createOscillator();
        gainNode = audioCtx.createGain();
        oscNode.type = "sine"; oscNode.frequency.value = f;
        var now = audioCtx.currentTime;
        gainNode.gain.setValueAtTime(0.0001, now);
        gainNode.gain.linearRampToValueAtTime(0.1 * a, now + 0.05);
        gainNode.gain.setValueAtTime(0.1 * a, now + 1.0);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
        oscNode.connect(gainNode); gainNode.connect(audioCtx.destination);
        oscNode.start(now); oscNode.stop(now + 1.3);
        audioTimer = setTimeout(function () { oscNode = null; gainNode = null; }, 1500);
        return true;
      } catch (e) { return false; }
    }
    function stopPitch() {
      try {
        if (audioTimer) { clearTimeout(audioTimer); audioTimer = null; }
        if (oscNode) { try { oscNode.stop(); } catch (e1) {} try { oscNode.disconnect(); } catch (e2) {} }
        if (gainNode) { try { gainNode.disconnect(); } catch (e3) {} }
      } catch (e) {}
      oscNode = null; gainNode = null;
    }
    function destroy() {
      destroyed = true;
      if (animId) cancelAnimationFrame(animId);
      stopPitch();
    }

    if ("ResizeObserver" in window) { try { new ResizeObserver(function () { measure(); draw(); }).observe(canvas); } catch (e) {} }
    window.addEventListener("resize", function () { measure(); draw(); });
    measure();
    animId = requestAnimationFrame(frame);
    return {
      setRoom: setRoom, setStatic: setStatic, snapshot: snapshot,
      playPitch: playPitch, stopPitch: stopPitch, destroy: destroy, draw: draw,
      getParams: function () { return params; }, getExperiment: function () { return experiment; }
    };
  }

  window.RFMP.createSim = createSim;
})();

