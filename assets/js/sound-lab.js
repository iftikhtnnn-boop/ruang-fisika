/* ==========================================================================
   Ruang Fisika — Sound Frequency Lab (Sound Studio)
   Eksperimen: Frequency Explorer, Ultrasonic Echo, Bat Echolocation,
   Infrasound Explorer, Hearing Comparison, Frequency Mission.

   Prinsip fisika yang dipakai:
   - Kategori: infrasonik < 20 Hz; audiosonik 20–20.000 Hz; ultrasonik > 20.000 Hz.
   - Periode: T = 1 / f.
   - Jarak dari waktu pantul: s = v × t / 2, dengan v = 343 m/s (udara ± 20 °C).
   ========================================================================== */
(function () {
  "use strict";

  var V = 343;
  var FE_WINDOW = 0.25;                 /* jendela waktu osiloskop (detik) */
  var FE_MIN = 1, FE_MAX = 40000;
  var AUDIO_MIN = 50, AUDIO_MAX = 8000; /* rentang audio aman simulasi */
  var CORE = ["frequency-explorer", "ultrasonic-echo", "bat-echolocation", "infrasound-explorer", "hearing-comparison", "audiosonic-explorer"];
  var LAB = CORE.concat(["frequency-comparison", "frequency-mission"]);
  var STORE_KEY = "rfSoundLab.v1";
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  /* ---------- Helper dasar ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function roundTo(v, dp) { var m = Math.pow(10, dp); return Math.round(v * m) / m; }
  function num(v, dp) {
    dp = dp === undefined ? 2 : dp;
    return Number(v).toLocaleString("id-ID", { maximumFractionDigits: dp, minimumFractionDigits: 0 });
  }
  function fmtFixed(v, dp) { return Number(v).toFixed(dp).replace(".", ","); }
  function fmtInt(n) { return Math.round(n).toLocaleString("id-ID"); }
  function fmtFreq(f) { return fmtInt(f) + " Hz"; }

  /* Periode T = 1/f → { v, u } */
  function fmtPeriod(sec) {
    if (sec >= 1) return { v: num(sec, sec >= 10 ? 1 : 2), u: "s" };
    var ms = sec * 1000;
    if (ms >= 100) return { v: num(ms, 1), u: "ms" };
    if (ms >= 1) return { v: num(ms, 2), u: "ms" };
    var us = sec * 1e6;
    return { v: num(us, us >= 10 ? 1 : 2), u: "µs" };
  }

  /* Waktu dalam milidetik → { v, u } */
  function fmtMs(ms) {
    if (ms >= 100) return { v: num(ms, 1), u: "ms" };
    if (ms >= 1) return { v: num(ms, 2), u: "ms" };
    var us = ms * 1000;
    return { v: num(us, us >= 10 ? 1 : 2), u: "µs" };
  }

  /* Panjang gelombang λ = v/f → { v, u } */
  function fmtLambda(f) {
    var l = V / f;
    if (l >= 1) return { v: num(l, 2), u: "m" };
    if (l >= 0.01) return { v: num(l * 100, 2), u: "cm" };
    return { v: num(l * 1000, 2), u: "mm" };
  }

  function fmtCycles(c) {
    if (c >= 100) return fmtInt(c);
    if (c >= 10) return num(c, 1);
    return num(c, 2);
  }

  /* Kategori bunyi berdasarkan batas frekuensi yang tepat */
  function classify(f) {
    if (f < 20) {
      return { id: "infra", name: "Infrasonik", range: "< 20 Hz", label: "Infrasonik · < 20 Hz", color: "#a78bfa", soft: "rgba(167,139,250,.14)" };
    }
    if (f > 20000) {
      return { id: "ultra", name: "Ultrasonik", range: "> 20.000 Hz", label: "Ultrasonik · > 20.000 Hz", color: "#fbbf24", soft: "rgba(251,191,36,.14)" };
    }
    return { id: "audio", name: "Audiosonik", range: "20–20.000 Hz", label: "Audiosonik · 20–20.000 Hz", color: "#22d3ee", soft: "rgba(34,211,238,.14)" };
  }

  function updateRangeFill(input) {
    var min = parseFloat(input.min || "0");
    var max = parseFloat(input.max || "100");
    var val = parseFloat(input.value);
    var pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    input.style.setProperty("--fill", clamp(pct, 0, 100).toFixed(1) + "%");
  }

  /* ---------- Canvas helper ---------- */
  function CanvasView(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.w = 0;
    this.h = 0;
    this.dpr = 1;
  }
  CanvasView.prototype.resize = function () {
    var rect = this.canvas.getBoundingClientRect();
    var w = Math.round(rect.width);
    var h = Math.round(rect.height);
    if (w < 2 || h < 2) return false;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w === this.w && h === this.h && dpr === this.dpr) return false;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  };

  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawPill(ctx, text, x, y, options) {
    options = options || {};
    var font = options.font || '600 10px "JetBrains Mono", monospace';
    ctx.save();
    ctx.font = font;
    var padX = options.padX || 8;
    var padY = options.padY || 5;
    var w = ctx.measureText(text).width + padX * 2;
    var h = (options.h || 22);
    var bx = x - w / 2;
    if (options.align === "left") bx = x;
    if (options.align === "right") bx = x - w;
    bx = clamp(bx, 6, ctx.canvas.clientWidth - w - 6);
    roundRectPath(ctx, bx, y, w, h, 6);
    ctx.fillStyle = options.bg || "rgba(2,6,23,.72)";
    ctx.fill();
    if (options.stroke) { ctx.strokeStyle = options.stroke; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.fillStyle = options.color || "#e2e8f0";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, bx + padX, y + h / 2 + 0.5);
    ctx.restore();
  }

  /* ---------- Web Audio aman (opsional, hanya pada rentang aman) ---------- */
  var Tone = (function () {
    var ctx = null, osc = null, voice = null, supported = !!(window.AudioContext || window.webkitAudioContext);

    function ensure() {
      if (ctx || !supported) return ctx;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
        voice = ctx.createGain();
        voice.gain.value = 0;
        voice.connect(ctx.destination);
        osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = 440;
        osc.connect(voice);
        osc.start();
      } catch (err) {
        supported = false;
        ctx = null;
      }
      return ctx;
    }

    return {
      supported: function () { return supported; },
      /* amp = amplitudo target (0–0.2). active=false → senyapkan dengan halus. */
      update: function (freq, amp, active) {
        if (!supported) return;
        if (!active && !ctx) return;
        var c = ensure();
        if (!c) return;
        if (c.state === "suspended") {
          try { c.resume(); } catch (err) { /* abaikan */ }
        }
        if (!osc || !voice) return;
        var now = c.currentTime;
        if (active) {
          osc.frequency.setTargetAtTime(clamp(freq, 20, 20000), now, 0.012);
          voice.gain.setTargetAtTime(clamp(amp, 0, 0.2), now, 0.035);
        } else {
          voice.gain.setTargetAtTime(0, now, 0.025);
        }
      },
      mute: function () {
        if (ctx && voice) {
          try { voice.gain.setTargetAtTime(0, ctx.currentTime, 0.02); } catch (err) { /* abaikan */ }
        }
      }
    };
  })();

  /* ---------- Nada representasi (infrasonik/ultrasonik → rentang dengar) ----------
     Audio ini BUKAN bunyi asli: frekuensinya digeser ke rentang pendengaran
     manusia dan selalu diberi label jelas di antarmuka. */
  var repTone = null;
  function getRepTone() {
    if (repTone) return repTone;
    var supported = !!(window.AudioContext || window.webkitAudioContext);
    var ctx = null, osc = null, gain = null, timer = 0;

    function ensure() {
      if (ctx || !supported) return ctx;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch (err) { ctx = null; }
      return ctx;
    }

    function stop() {
      if (timer) { clearTimeout(timer); timer = 0; }
      if (osc) { try { osc.stop(); } catch (err) {} try { osc.disconnect(); } catch (err2) {} osc = null; }
      if (gain) { try { gain.disconnect(); } catch (err3) {} gain = null; }
    }

    repTone = {
      supported: supported,
      play: function (freq, dur) {
        var c = ensure();
        if (!c) return false;
        if (c.state === "suspended") c.resume().catch(function () {});
        stop();
        dur = dur || 1.5;
        osc = c.createOscillator();
        gain = c.createGain();
        osc.type = "sine";
        osc.frequency.value = clamp(freq, 80, 5000);
        var t = c.currentTime;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.09, t + 0.05);
        gain.gain.setValueAtTime(0.09, t + dur - 0.1);
        gain.gain.linearRampToValueAtTime(0, t + dur);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(t);
        osc.stop(t + dur + 0.05);
        timer = setTimeout(stop, (dur + 0.1) * 1000);
        return true;
      },
      stop: stop
    };
    return repTone;
  }

  /* ---------- Dekorasi gelombang SVG di landing ---------- */
  function initDecorativeWaves() {
    $$("svg[data-wave-cycles]").forEach(function (svg) {
      var cycles = parseFloat(svg.getAttribute("data-wave-cycles")) || 4;
      var dur = svg.getAttribute("data-wave-dur") || "2.6s";
      var color = svg.getAttribute("data-wave-color") || "#22d3ee";
      var W = 420, H = 92, amp = 22, cy = 46;
      var lambda = W / cycles;
      var perCycle = cycles > 12 ? 10 : 20;
      var step = lambda / perCycle;
      var x0 = -lambda, x1 = W + lambda;
      var d = "";
      var i = 0;
      for (var x = x0; x <= x1 + 0.01; x += step, i++) {
        var y = cy - amp * Math.sin(2 * Math.PI * x / lambda);
        d += (i === 0 ? "M" : " L") + x.toFixed(1) + " " + y.toFixed(1);
      }
      svg.innerHTML =
        '<g class="sf-wave-loop" style="--wave-len:' + lambda.toFixed(2) + 'px;--wave-dur:' + dur + '">' +
        '<path class="sf-wave-path" d="' + d + '" stroke="' + color + '"/></g>';
    });
  }

  /* ==========================================================================
     EKSPERIMEN 01 — FREQUENCY EXPLORER
     ========================================================================== */
  function initFrequencyExplorer() {
    var canvas = $("#feCanvas");
    if (!canvas) return null;
    var view = new CanvasView(canvas);

    var els = {
      pill: $("#feCatPill"), freqBig: $("#feFreqBig"), catText: $("#feCatText"),
      slider: $("#feSlider"), sliderOut: $("#feSliderOut"), marker: $("#feBandMarker"),
      input: $("#feInput"), apply: $("#feApply"), hint: $("#feInputHint"),
      start: $("#feStart"), pause: $("#fePause"), reset: $("#feReset"),
      audioToggle: $("#feAudioToggle"), audioState: $("#feAudioState"), audioNote: $("#feAudioNote"),
      volume: $("#feVolume"), volumeOut: $("#feVolumeOut"),
      canvasTag: $("#feCanvasTag"), canvasCat: $("#feCanvasCat"), stageBadge: $("#feStageBadge"),
      stageStatus: $("#feStageStatus"),
      outFreq: $("#feOutFreq"), outPeriod: $("#feOutPeriod"), outPeriodCalc: $("#feOutPeriodCalc"),
      outCat: $("#feOutCat"), outCatRange: $("#feOutCatRange"),
      outLambda: $("#feOutLambda"), outLambdaCalc: $("#feOutLambdaCalc")
    };

    var state = {
      freq: 100,
      playing: false,
      phase: 0,
      audioOn: false,
      volume: parseFloat(els.volume.value) || 30
    };

    var DEFAULT_HINT = "Rentang 1–40.000 Hz. Nilai di luar rentang akan disesuaikan otomatis.";

    function freqToSlider(f) { return 1000 * Math.log(f) / Math.log(FE_MAX); }
    function sliderToFreq(v) { return Math.pow(FE_MAX, v / 1000); }
    function isSafeAudio(f) { return f >= AUDIO_MIN && f <= AUDIO_MAX; }

    function setHint(msg, isError) {
      els.hint.textContent = msg;
      els.hint.classList.toggle("is-error", !!isError);
      els.input.classList.toggle("is-error", !!isError);
    }

    function syncAudio() {
      var inRange = isSafeAudio(state.freq);
      var active = state.audioOn && state.playing && inRange && state.volume > 0 && Tone.supported();
      var amp = 0.18 * (state.volume / 100) * (state.freq > 4000 ? 0.55 : 1);

      els.audioState.classList.remove("is-on", "is-warn");
      if (!Tone.supported()) {
        els.audioState.textContent = "Tidak didukung";
        els.audioState.classList.add("is-warn");
      } else if (!state.audioOn) {
        els.audioState.textContent = "Mati";
      } else if (!inRange) {
        els.audioState.textContent = "Di luar rentang";
        els.audioState.classList.add("is-warn");
      } else if (state.volume <= 0) {
        els.audioState.textContent = "Volume 0%";
        els.audioState.classList.add("is-warn");
      } else if (!state.playing) {
        els.audioState.textContent = "Siap";
      } else {
        els.audioState.textContent = "Aktif · " + fmtFreq(state.freq);
        els.audioState.classList.add("is-on");
      }

      els.audioNote.classList.remove("is-warn");
      if (!Tone.supported()) {
        els.audioNote.textContent = "Browser ini tidak mendukung Web Audio API. Simulasi visual tetap berjalan penuh.";
      } else if (state.audioOn && !inRange) {
        els.audioNote.classList.add("is-warn");
        els.audioNote.textContent = "Frekuensi " + fmtFreq(state.freq) + " berada di luar rentang audio aman simulasi (50–8.000 Hz). Tidak ada suara yang dipaksakan — gelombang tetap dianimasikan sebagai simulasi visual.";
      } else if (state.audioOn && state.playing && state.volume > 0) {
        els.audioNote.textContent = "Audio aktif pada " + fmtFreq(state.freq) + " · volume " + Math.round(state.volume) + "%. Audio hanya keluar pada rentang aman 50–8.000 Hz dengan volume rendah.";
      } else if (state.audioOn) {
        els.audioNote.textContent = "Suara simulasi siap pada " + fmtFreq(state.freq) + " · volume " + Math.round(state.volume) + "%. Tekan Mulai untuk mendengarkan; audio dibatasi pada rentang aman 50–8.000 Hz.";
      } else {
        els.audioNote.textContent = "Audio hanya keluar pada rentang aman 50–8.000 Hz. Di luar itu, gelombang tetap dianimasikan sebagai simulasi visual.";
      }

      Tone.update(state.freq, amp, active);
    }

    function syncUI(options) {
      options = options || {};
      var f = state.freq;
      var cat = classify(f);
      var per = fmtPeriod(1 / f);
      var lam = fmtLambda(f);
      var cycles = f * FE_WINDOW;

      els.freqBig.textContent = fmtInt(f);
      els.sliderOut.textContent = fmtFreq(f);
      els.slider.value = String(Math.round(freqToSlider(f)));
      els.marker.style.left = (freqToSlider(f) / 10).toFixed(2) + "%";
      els.slider.setAttribute("aria-valuetext", fmtFreq(f) + ", " + cat.name);
      updateRangeFill(els.slider);

      if (!options.keepInput) els.input.value = String(f);

      els.catText.textContent = cat.label;
      els.pill.textContent = cat.name;
      els.pill.classList.remove("sf-pill--audio", "sf-pill--violet", "sf-pill--ultra");
      els.pill.classList.add(cat.id === "infra" ? "sf-pill--violet" : (cat.id === "ultra" ? "sf-pill--ultra" : "sf-pill--audio"));

      els.canvasTag.textContent = fmtFreq(f) + " · " + fmtCycles(cycles) + " gelombang dalam 0,25 s";
      els.canvasCat.textContent = cat.name;
      els.canvasCat.style.color = cat.color;

      els.outFreq.innerHTML = fmtInt(f) + " <em>Hz</em>";
      els.outPeriod.innerHTML = per.v + " <em>" + per.u + "</em>";
      els.outPeriodCalc.textContent = "1 ÷ " + fmtInt(f) + " Hz";
      els.outCat.textContent = cat.name;
      els.outCatRange.textContent = cat.range;
      els.outLambda.innerHTML = lam.v + " <em>" + lam.u + "</em>";
      els.outLambdaCalc.textContent = "λ = v/f · v = 343 m/s";

      els.stageStatus.textContent = state.playing ? "Simulasi berjalan" : "Siap dijalankan";
      els.start.disabled = state.playing;
      els.pause.disabled = !state.playing;

      syncAudio();
    }

    function setFreq(value, options) {
      options = options || {};
      var f = clamp(Math.round(value), FE_MIN, FE_MAX);
      state.freq = f;
      if (!options.keepHint) setHint(DEFAULT_HINT, false);
      syncUI({ keepInput: options.keepInput });
    }

    function applyInput(silent) {
      var raw = els.input.value.trim().replace(",", ".");
      if (raw === "") {
        if (silent) { els.input.value = String(state.freq); return; }
        setHint("Masukkan angka frekuensi, misalnya 440.", true);
        els.input.focus();
        return;
      }
      var val = Number(raw);
      if (!isFinite(val)) {
        if (silent) { els.input.value = String(state.freq); return; }
        setHint("Masukkan angka yang valid, misalnya 440 atau 20000.", true);
        els.input.focus();
        return;
      }
      var rounded = Math.round(val);
      if (rounded < FE_MIN || rounded > FE_MAX) {
        var clamped = clamp(rounded, FE_MIN, FE_MAX);
        state.freq = clamped;
        syncUI();
        setHint("Frekuensi disesuaikan ke batas rentang 1–40.000 Hz (" + fmtFreq(clamped) + ").", false);
        els.input.value = String(clamped);
        return;
      }
      state.freq = rounded;
      syncUI();
      setHint(DEFAULT_HINT, false);
    }

    function start() {
      applyInput(true);
      if (state.playing) return;
      state.playing = true;
      syncUI();
      markDone("frequency-explorer");
    }

    function pause() {
      if (!state.playing) return;
      state.playing = false;
      syncUI();
    }

    function reset() {
      state.playing = false;
      state.phase = 0;
      state.freq = 100;
      setHint(DEFAULT_HINT, false);
      syncUI();
    }

    function draw() {
      var ctx = view.ctx, w = view.w, h = view.h;
      if (!w || !h) return;
      var f = state.freq;
      var cat = classify(f);
      var padL = 14, padR = 14, top = 42, bottom = 28;
      var plotW = w - padL - padR;
      var plotH = h - top - bottom;
      var cy = top + plotH / 2;
      var amp = plotH * 0.37;

      ctx.clearRect(0, 0, w, h);

      /* grid waktu: 5 kotak × 0,05 s */
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(148,163,184,.10)";
      for (var g = 0; g <= 5; g++) {
        var gx = padL + (g / 5) * plotW;
        ctx.beginPath();
        ctx.moveTo(gx, top - 8);
        ctx.lineTo(gx, top + plotH + 4);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(148,163,184,.09)";
      [0.25, 0.75].forEach(function (frac) {
        var gy = top + plotH * frac;
        ctx.beginPath();
        ctx.moveTo(padL, gy);
        ctx.lineTo(padL + plotW, gy);
        ctx.stroke();
      });
      /* sumbu tengah (setimbang) */
      ctx.strokeStyle = "rgba(148,163,184,.28)";
      ctx.beginPath();
      ctx.moveTo(padL, cy);
      ctx.lineTo(padL + plotW, cy);
      ctx.stroke();

      /* label sumbu waktu */
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = "rgba(148,163,184,.72)";
      ctx.textBaseline = "alphabetic";
      for (var k = 0; k <= 5; k++) {
        var tx = padL + (k / 5) * plotW;
        var label = (k === 5) ? "0,25 s" : (k === 0 ? "0" : fmtFixed(k * 0.05, 2));
        if (k === 0) ctx.textAlign = "left";
        else if (k === 5) ctx.textAlign = "right";
        else ctx.textAlign = "center";
        ctx.fillText(label, tx, h - 8);
      }

      /* gelombang */
      var phaseC = f < 20 ? state.phase : 0; /* infrasonik bergerak real-time; audiosonik/ultrasonik ter-trigger */
      var cycles = f * FE_WINDOW;
      var cpp = cycles / plotW;

      if (cpp <= 0.24) {
        /* mode garis: sampel tiap piksel, cukup untuk < ~7 siklus per pixel? (di sini ≤ 0.24 siklus/px) */
        var xs = [], ys = [];
        var step = cpp > 0.06 ? 1 : 2;
        for (var x = 0; x <= plotW; x += step) {
          var t = (x / plotW) * FE_WINDOW;
          var y = cy - amp * Math.sin(2 * Math.PI * (f * t + phaseC));
          xs.push(padL + x);
          ys.push(y);
        }
        if (xs[xs.length - 1] < padL + plotW) {
          var tEnd = FE_WINDOW;
          xs.push(padL + plotW);
          ys.push(cy - amp * Math.sin(2 * Math.PI * (f * tEnd + phaseC)));
        }
        var grad = ctx.createLinearGradient(0, top, 0, top + plotH);
        grad.addColorStop(0, cat.soft);
        grad.addColorStop(0.5, "rgba(2,6,23,0)");
        grad.addColorStop(1, cat.soft);
        ctx.beginPath();
        ctx.moveTo(xs[0], cy);
        for (var a = 0; a < xs.length; a++) ctx.lineTo(xs[a], ys[a]);
        ctx.lineTo(xs[xs.length - 1], cy);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        for (var b = 0; b < xs.length; b++) {
          if (b === 0) ctx.moveTo(xs[b], ys[b]);
          else ctx.lineTo(xs[b], ys[b]);
        }
        ctx.lineWidth = 2.6;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.strokeStyle = cat.color;
        ctx.shadowColor = cat.color;
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.restore();
      } else {
        /* mode amplop min–maks per kolom piksel (frekuensi tinggi) */
        var sub = clamp(Math.ceil(cpp * 3), 4, 20);
        var dt = FE_WINDOW / (plotW * sub);
        ctx.save();
        ctx.fillStyle = cat.color;
        ctx.globalAlpha = 0.8;
        var topPts = [], botPts = [];
        for (var col = 0; col <= plotW; col++) {
          var t0 = (col / plotW) * FE_WINDOW;
          var mn = 1, mx = -1;
          for (var s = 0; s < sub; s++) {
            var v = Math.sin(2 * Math.PI * (f * (t0 + s * dt) + phaseC));
            if (v < mn) mn = v;
            if (v > mx) mx = v;
          }
          var yTop = cy - amp * mx;
          var yBot = cy - amp * mn;
          ctx.fillRect(padL + col, yTop, 1.2, Math.max(1, yBot - yTop));
          topPts.push(yTop);
          botPts.push(yBot);
        }
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = cat.color;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (var c2 = 0; c2 <= plotW; c2 += 2) {
          if (c2 === 0) ctx.moveTo(padL + c2, topPts[c2]);
          else ctx.lineTo(padL + c2, topPts[c2]);
        }
        ctx.stroke();
        ctx.beginPath();
        for (var c3 = 0; c3 <= plotW; c3 += 2) {
          if (c3 === 0) ctx.moveTo(padL + c3, botPts[c3]);
          else ctx.lineTo(padL + c3, botPts[c3]);
        }
        ctx.stroke();
        ctx.restore();

        /* penanda kepadatan gelombang */
        ctx.save();
        ctx.font = '9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = "rgba(226,232,240,.7)";
        ctx.textAlign = "left";
        ctx.fillText("tiap piksel ≈ " + num(cpp, cpp < 1 ? 2 : 1) + " siklus", padL + 4, top + plotH - 6);
        ctx.restore();
      }
    }

    /* Event */
    els.slider.addEventListener("input", function () {
      setFreq(sliderToFreq(parseFloat(els.slider.value)));
    });
    els.apply.addEventListener("click", function () { applyInput(false); });
    els.input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); applyInput(false); }
    });
    $$("[data-fe-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setFreq(parseFloat(btn.getAttribute("data-fe-preset")));
      });
    });
    els.start.addEventListener("click", start);
    els.pause.addEventListener("click", pause);
    els.reset.addEventListener("click", reset);

    els.audioToggle.addEventListener("change", function () {
      state.audioOn = els.audioToggle.checked;
      syncUI();
    });
    els.volume.addEventListener("input", function () {
      state.volume = parseFloat(els.volume.value);
      els.volumeOut.textContent = Math.round(state.volume) + "%";
      updateRangeFill(els.volume);
      syncUI();
    });

    if (!Tone.supported()) {
      els.audioToggle.disabled = true;
    }

    updateRangeFill(els.volume);
    els.volumeOut.textContent = Math.round(state.volume) + "%";
    syncUI();

    return {
      resize: function () { if (view.resize()) draw(); },
      activate: function () { view.resize(); syncUI(); draw(); },
      frame: function (now, dt) {
        if (state.playing && state.freq < 20) {
          state.phase = (state.phase + dt * state.freq) % 1;
        }
        draw();
      },
      leave: function () {
        if (state.playing) {
          state.playing = false;
          syncUI();
        } else {
          Tone.mute();
        }
      },
      setFreq: function (f) { setFreq(f); },
      syncAudio: function () { syncAudio(); }
    };
  }

  /* ==========================================================================
     EKSPERIMEN 02 — ULTRASONIC ECHO
     s = v × t / 2, t = 2d / v, v = 343 m/s
     Animasi memperlambat waktu ±160× agar pulsa dapat diamati.
     ========================================================================== */
  function initUltrasonicEcho() {
    var canvas = $("#ueCanvas");
    if (!canvas) return null;
    var view = new CanvasView(canvas);
    var ECHO_SLOW = 160;

    var els = {
      slider: $("#ueSlider"), sliderOut: $("#ueSliderOut"), sliderValue: $("#ueSliderValue"),
      distanceBadge: $("#ueDistanceBadge"),
      start: $("#ueStart"), reset: $("#ueReset"),
      calcLine: $("#ueCalcLine"), timer: $("#ueTimer"), status: $("#ueStatus"), stageNote: $("#ueStageNote"),
      outT: $("#ueOutT"), outS: $("#ueOutS"), outD: $("#ueOutD"),
      freqSlider: $("#ueFreqSlider"), freqValue: $("#ueFreqValue"), freqPill: $("#ueFreqPill"),
      freqCanvasTag: $("#ueFreqCanvasTag"), freqPeriodTag: $("#ueFreqPeriodTag"),
      repBtn: $("#ueRepBtn"), repState: $("#ueRepState")
    };

    var state = {
      d: parseFloat(els.slider.value) || 2,
      freq: parseFloat(els.freqSlider ? els.freqSlider.value : 40000) || 40000,
      playing: false,
      progress: 0,
      elapsed: 0,
      done: false,
      time: 0
    };

    function totalSec() { return 2 * state.d / V; }
    function totalMs() { return totalSec() * 1000; }
    function animDuration() { return Math.max(0.45, totalSec() * ECHO_SLOW); }

    function fmtTime(ms) {
      if (state.playing && !state.done) return "t = " + (ms >= 100 ? num(ms, 1) : num(ms, 2)) + " ms";
      if (state.done) return "t = " + num(ms, 2) + " ms";
      return "t = 0,00 ms";
    }

    function renderIdleData() {
      var d = state.d;
      els.outD.innerHTML = fmtFixed(d, 2) + " <em>m</em>";
      els.outT.innerHTML = "— <em>ms</em>";
      els.outS.innerHTML = "— <em>m</em>";
      els.timer.textContent = "t = 0,00 ms";
      els.status.textContent = "Siap";
      els.distanceBadge.textContent = "siap diukur";
      els.calcLine.innerHTML = "Tekan <strong>Mulai Eksperimen</strong> untuk mengukur waktu pantul.";
      els.sliderOut.textContent = fmtFixed(d, 1);
      els.sliderValue.textContent = fmtFixed(d, 1) + " m";
      els.slider.setAttribute("aria-valuetext", fmtFixed(d, 1) + " meter");
      updateRangeFill(els.slider);
      els.stageNote.textContent = "skala waktu animasi diperlambat ±" + ECHO_SLOW + "×";
    }

    function updateTimer(ms) {
      els.timer.textContent = fmtTime(ms);
    }

    /* ---------- Frekuensi ultrasonik & nada representasi ---------- */
    var freqView = els.freqSlider ? new CanvasView($("#ueFreqCanvas")) : null;
    var FREQ_WINDOW = 0.0001; /* 0,1 ms */

    function syncFreqUI() {
      var f = state.freq;
      var per = fmtPeriod(1 / f);
      if (els.freqValue) els.freqValue.textContent = fmtInt(f) + " Hz";
      if (els.freqPill) els.freqPill.textContent = "Ultrasonik · " + num(f / 1000, f % 1000 === 0 ? 0 : 1) + " kHz";
      if (els.freqCanvasTag) els.freqCanvasTag.textContent = fmtInt(f) + " Hz · " + fmtCycles(f * FREQ_WINDOW) + " siklus dalam 0,1 ms";
      if (els.freqPeriodTag) els.freqPeriodTag.textContent = "T = " + per.v + " " + per.u;
      if (els.repState) {
        var rep = Math.round(clamp(f / 20, 1000, 4000));
        els.repState.textContent = "Representasi " + fmtInt(rep) + " Hz · bukan ultrasonik asli";
      }
      updateRangeFill(els.freqSlider);
    }

    function drawFreqWave() {
      if (!freqView) return;
      var ctx = freqView.ctx, w = freqView.w, h = freqView.h;
      if (!w || !h) return;
      var cycles = state.freq * FREQ_WINDOW;
      ctx.clearRect(0, 0, w, h);
      var pad = 8, cy = h / 2, amp = h / 2 - pad;
      ctx.strokeStyle = "rgba(148,163,184,.2)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();
      for (var g = 1; g < 5; g++) {
        var gx = (g / 5) * w;
        ctx.strokeStyle = "rgba(148,163,184,.08)";
        ctx.beginPath(); ctx.moveTo(gx, 4); ctx.lineTo(gx, h - 4); ctx.stroke();
      }
      ctx.beginPath();
      var pts = Math.max(180, Math.round(w * 1.5));
      for (var i = 0; i <= pts; i++) {
        var u = i / pts;
        var y = cy - amp * Math.sin(2 * Math.PI * cycles * u);
        var x = u * w;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2;
      ctx.shadowColor = "rgba(251,191,36,.6)";
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    if (els.freqSlider) {
      els.freqSlider.addEventListener("input", function () {
        state.freq = parseFloat(els.freqSlider.value) || 40000;
        syncFreqUI();
        drawFreqWave();
      });
    }
    if (els.repBtn) {
      els.repBtn.addEventListener("click", function () {
        var rep = clamp(state.freq / 20, 1000, 4000);
        if (getRepTone().play(rep, 1.5)) {
          els.repState.textContent = "Memutar representasi " + fmtInt(rep) + " Hz (±1,5 s) · bukan ultrasonik asli";
        } else {
          els.repState.textContent = "Browser ini tidak mendukung audio representasi.";
        }
      });
    }

    function finish() {
      state.done = true;
      state.playing = false;
      state.progress = 1;
      var tMs = totalMs();
      var d = state.d;
      els.start.disabled = false;
      els.start.innerHTML = '<span data-icon="rotate-ccw"></span> Ukur Lagi';
      if (window.RF) window.RF.initIcons(els.start);
      els.status.textContent = "Gema diterima";
      els.timer.textContent = "t = " + num(tMs, 2) + " ms";
      els.outT.innerHTML = num(tMs, 2) + " <em>ms</em>";
      els.outS.innerHTML = fmtFixed(d, 2) + " <em>m</em>";
      els.outD.innerHTML = fmtFixed(d, 2) + " <em>m</em>";
      els.distanceBadge.textContent = "gema diterima · terukur";
      els.calcLine.innerHTML =
        "s = (343 × " + fmtFixed(tMs / 1000, 4).replace(".", ",") + ") ÷ 2 = <strong>" + fmtFixed(d, 2) + " m</strong>";
    }

    function start() {
      state.playing = true;
      state.done = false;
      state.progress = 0;
      state.elapsed = 0;
      els.start.disabled = true;
      els.status.textContent = "Memancarkan pulsa…";
      els.timer.textContent = "t = 0,00 ms";
      els.outT.innerHTML = "— <em>ms</em>";
      els.outS.innerHTML = "— <em>m</em>";
      els.distanceBadge.textContent = "mengukur…";
      els.calcLine.innerHTML = "Pulsa ultrasonik sedang menempuh jarak pergi-pulang…";
      markDone("ultrasonic-echo");
    }

    function reset() {
      state.playing = false;
      state.progress = 0;
      state.done = false;
      els.start.disabled = false;
      els.start.innerHTML = '<span data-icon="play"></span> Mulai Eksperimen';
      if (window.RF) window.RF.initIcons(els.start);
      renderIdleData();
    }

    els.slider.addEventListener("input", function () {
      state.d = clamp(parseFloat(els.slider.value) || 2, 0.5, 5);
      reset();
    });
    els.start.addEventListener("click", start);
    els.reset.addEventListener("click", reset);

    function drawScene(ts) {
      var ctx = view.ctx, w = view.w, h = view.h;
      if (!w || !h) return;
      var d = state.d;
      var groundY = h * 0.76;
      var sensorX = clamp(w * 0.14, 56, 92);
      var objectX = w * (0.32 + 0.5 * ((d - 0.5) / 4.5));
      var objectY = groundY - 6;
      var beamY = groundY - 48;

      /* latar */
      var bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#07182b");
      bg.addColorStop(0.7, "#081426");
      bg.addColorStop(1, "#040b15");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      /* grid halus */
      ctx.strokeStyle = "rgba(148,163,184,.055)";
      ctx.lineWidth = 1;
      for (var gx = 0; gx < w; gx += 36) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, groundY); ctx.stroke();
      }
      for (var gy = 0; gy < groundY; gy += 36) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
      }

      /* lantai */
      var floor = ctx.createLinearGradient(0, groundY, 0, h);
      floor.addColorStop(0, "#132238");
      floor.addColorStop(1, "#060d18");
      ctx.fillStyle = floor;
      ctx.fillRect(0, groundY, w, h - groundY);
      ctx.strokeStyle = "rgba(56,189,248,.25)";
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(w, groundY); ctx.stroke();

      /* rel gelombang */
      ctx.strokeStyle = "rgba(148,163,184,.14)";
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(sensorX + 28, beamY);
      ctx.lineTo(objectX, beamY);
      ctx.stroke();
      ctx.setLineDash([]);

      /* benda pemantul */
      var objW = clamp(w * 0.075, 42, 64);
      var objH = clamp(h * 0.29, 74, 108);
      ctx.save();
      ctx.translate(objectX, objectY);
      ctx.shadowColor = "rgba(251,191,36,.35)";
      ctx.shadowBlur = 22;
      var objGrad = ctx.createLinearGradient(0, -objH, objW, 0);
      objGrad.addColorStop(0, "#fde68a");
      objGrad.addColorStop(0.45, "#f59e0b");
      objGrad.addColorStop(1, "#b45309");
      ctx.fillStyle = objGrad;
      roundRectPath(ctx, 0, -objH, objW, objH, 8);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255,255,255,.35)";
      ctx.lineWidth = 1.2;
      roundRectPath(ctx, 0.6, -objH + 0.6, objW - 1.2, objH - 1.2, 8);
      ctx.stroke();
      /* garis pusat pemantul */
      ctx.strokeStyle = "rgba(120,53,15,.45)";
      ctx.lineWidth = 2;
      for (var li = 1; li <= 3; li++) {
        ctx.beginPath();
        ctx.moveTo(8, -objH + li * objH / 4);
        ctx.lineTo(objW - 8, -objH + li * objH / 4);
        ctx.stroke();
      }
      /* label benda */
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.fillStyle = "#fde68a";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("BENDA PEMANTUL", 0, -objH - 12);
      ctx.fillStyle = "rgba(226,232,240,.62)";
      ctx.font = '9.5px "JetBrains Mono", monospace';
      ctx.fillText("jarak " + fmtFixed(d, 1) + " m", 0, -objH - 27);
      ctx.restore();

      /* sensor ultrasonik (sumber + penerima) */
      var sw = 50, sh = 38;
      ctx.save();
      ctx.translate(sensorX, groundY);
      /* dudukan */
      ctx.fillStyle = "#0f2338";
      roundRectPath(ctx, -10, -sh - 34, 16, 34, 3);
      ctx.fill();
      /* badan sensor */
      var bodyGrad = ctx.createLinearGradient(-sw, -sh - 34, 0, -34);
      bodyGrad.addColorStop(0, "#164e63");
      bodyGrad.addColorStop(1, "#0e7490");
      ctx.fillStyle = bodyGrad;
      ctx.shadowColor = "rgba(34,211,238,.4)";
      ctx.shadowBlur = 18;
      roundRectPath(ctx, -sw, -sh - 34, sw, sh, 9);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(103,232,249,.6)";
      ctx.lineWidth = 1.3;
      roundRectPath(ctx, -sw + 0.6, -sh - 33.4, sw - 1.2, sh - 1.2, 9);
      ctx.stroke();
      /* "mata" transduser */
      var pulseHint = state.playing ? 0.75 + 0.25 * Math.sin(state.time * 14) : 0.65;
      ctx.fillStyle = "rgba(34,211,238," + pulseHint + ")";
      ctx.beginPath(); ctx.arc(-2, -sh / 2 - 34, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#06202d";
      ctx.beginPath(); ctx.arc(-2, -sh / 2 - 34, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#bae6fd";
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("SENSOR", -sw + 8, -sh - 42);
      ctx.fillStyle = "rgba(148,163,184,.85)";
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.fillText("40 kHz", -sw + 8, -sh - 12);
      ctx.restore();

      /* garis ukur jarak */
      var dimY = groundY + 25;
      ctx.strokeStyle = "rgba(148,163,184,.5)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sensorX, dimY); ctx.lineTo(objectX, dimY);
      ctx.moveTo(sensorX, dimY - 5); ctx.lineTo(sensorX, dimY + 5);
      ctx.moveTo(objectX, dimY - 5); ctx.lineTo(objectX, dimY + 5);
      ctx.stroke();
      drawPill(ctx, "d = " + fmtFixed(d, 1) + " m", (sensorX + objectX) / 2, dimY - 11, {
        align: "center", color: "#e2e8f0", bg: "rgba(2,6,23,.82)", stroke: "rgba(148,163,184,.28)", padX: 7, h: 20
      });

      /* gelombang & pulsa */
      var startX = sensorX + 8;
      var endX = objectX + 2;
      var span = Math.max(20, endX - startX);

      function drawRings(cx, color, alpha, maxR, count) {
        ctx.save();
        for (var r = 0; r < count; r++) {
          var rr = 12 + r * (maxR / count);
          ctx.beginPath();
          ctx.arc(cx, beamY, rr, -0.62, 0.62);
          ctx.strokeStyle = color;
          ctx.globalAlpha = alpha * (1 - r / (count + 0.6));
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();
      }

      if (state.playing || state.done) {
        var p = state.progress;
        var traveled = p * 2 * span;
        var outbound = traveled <= span;
        var px = outbound ? startX + traveled : endX - (traveled - span);
        var pulseColor = outbound ? "#22d3ee" : "#fbbf24";

        /* jalur gelombang yang sudah dilewati (jejak) */
        ctx.save();
        var trailLen = Math.min(80, span * 0.38);
        if (outbound) {
          var g1 = ctx.createLinearGradient(px - trailLen, 0, px, 0);
          g1.addColorStop(0, "rgba(34,211,238,0)");
          g1.addColorStop(1, "rgba(34,211,238,.85)");
          ctx.strokeStyle = g1;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(Math.max(startX, px - trailLen), beamY);
          ctx.lineTo(px, beamY);
          ctx.stroke();
        } else {
          var g2 = ctx.createLinearGradient(px, 0, px + trailLen, 0);
          g2.addColorStop(0, "rgba(251,191,36,.85)");
          g2.addColorStop(1, "rgba(251,191,36,0)");
          ctx.strokeStyle = g2;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(px, beamY);
          ctx.lineTo(Math.min(endX, px + trailLen), beamY);
          ctx.stroke();
        }
        ctx.restore();

        if (!state.done) {
          /* cincin gelombang di sekitar pulsa */
          drawRings(px, pulseColor, 0.6, 46, 4);
          /* pulsa utama */
          ctx.save();
          ctx.shadowColor = pulseColor;
          ctx.shadowBlur = 22;
          ctx.fillStyle = "#fff";
          ctx.beginPath(); ctx.arc(px, beamY, 5.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = pulseColor;
          ctx.beginPath(); ctx.arc(px, beamY, 10.5, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 0.3;
          ctx.beginPath(); ctx.arc(px, beamY, 17, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          drawPill(ctx, outbound ? "PULSA PERGI →" : "← GEMA KEMBALI", clamp(px, 62, w - 62), beamY - 68, {
            align: "center", color: outbound ? "#a5f3fc" : "#fde68a",
            bg: "rgba(2,6,23,.74)", stroke: outbound ? "rgba(34,211,238,.4)" : "rgba(251,191,36,.4)", padX: 7, h: 20
          });
        } else {
          /* pantulan terakhir: kilau di benda dan sensor */
          ctx.save();
          ctx.globalAlpha = 0.7;
          ctx.strokeStyle = "#fbbf24";
          ctx.lineWidth = 2;
          for (var k = 0; k < 3; k++) {
            ctx.beginPath();
            ctx.arc(endX, beamY, 9 + k * 7, 0, Math.PI * 2);
            ctx.globalAlpha = 0.45 - k * 0.12;
            ctx.stroke();
          }
          ctx.restore();
          ctx.save();
          ctx.globalAlpha = 0.75;
          ctx.strokeStyle = "#34d399";
          ctx.lineWidth = 2;
          for (var m = 0; m < 3; m++) {
            ctx.beginPath();
            ctx.arc(sensorX + 6, beamY, 9 + m * 7, -0.9, 0.9);
            ctx.globalAlpha = 0.55 - m * 0.15;
            ctx.stroke();
          }
          ctx.restore();
          drawPill(ctx, "GEMA DITERIMA ✓", sensorX + 74, beamY - 68, {
            align: "center", color: "#a7f3d0", bg: "rgba(2,6,23,.8)",
            stroke: "rgba(52,211,153,.45)", padX: 8, h: 20
          });
        }
      } else {
        /* siaga: riak lembut dari sensor */
        var idlePhase = (state.time * 0.55) % 1;
        ctx.save();
        for (var q = 0; q < 3; q++) {
          var ph = (idlePhase + q / 3) % 1;
          var rr2 = 14 + ph * 58;
          ctx.beginPath();
          ctx.arc(sensorX + 4, beamY, rr2, -0.6, 0.6);
          ctx.strokeStyle = "rgba(34,211,238," + (0.38 * (1 - ph)) + ")";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();
        drawPill(ctx, " TEKAN MULAI UNTUK MEMANCARKAN PULSA ", w / 2, beamY - 68, {
          align: "center", color: "#94a3b8", bg: "rgba(2,6,23,.55)", stroke: "rgba(148,163,184,.2)", padX: 10, h: 22
        });
      }
    }

    reset();

    return {
      resize: function () {
        view.resize();
        if (freqView) freqView.resize();
        drawFreqWave();
      },
      activate: function () {
        view.resize();
        if (freqView) freqView.resize();
        renderIdleData();
        syncFreqUI();
        drawFreqWave();
      },
      frame: function (now, dt) {
        state.time += dt;
        if (state.playing) {
          state.elapsed += dt;
          var p = clamp(state.elapsed / animDuration(), 0, 1);
          state.progress = p;
          updateTimer(p * totalMs());
          if (p >= 0.5 && els.status.textContent.indexOf("kembali") === -1) {
            els.status.textContent = "Gema memantul kembali…";
          }
          if (p >= 1) finish();
        }
        drawScene(now);
      },
      leave: function () {
        getRepTone().stop();
        if (state.playing) reset();
      }
    };
  }

  /* ==========================================================================
     EKSPERIMEN 03 — BAT ECHOLOCATION
     t = 2d / v → d = v × t / 2; v = 343 m/s.
     Animasi diperlambat ±110×; serangga dapat diseret atau diatur slider.
     ========================================================================== */
  function initBatEcholocation() {
    var canvas = $("#batCanvas");
    if (!canvas) return null;
    var view = new CanvasView(canvas);
    var BAT_SLOW = 110;
    var D_MIN = 1, D_MAX = 8, REST = 0.8;

    var els = {
      slider: $("#batSlider"), sliderOut: $("#batSliderOut"), sliderValue: $("#batSliderValue"),
      info: $("#batEchoInfo"), start: $("#batStart"), pause: $("#batPause"), reset: $("#batReset"),
      calcLine: $("#batCalcLine"), timer: $("#batTimer"), status: $("#batStatus"), stageNote: $("#batStageNote"),
      outD: $("#batOutD"), outT: $("#batOutT"), outS: $("#batOutS")
    };

    var state = {
      d: parseFloat(els.slider.value) || 3,
      playing: false,
      paused: false,
      phase: "idle",        /* idle | out | back | rest */
      phaseT: 0,
      time: 0,
      measured: false,
      chirp: 0,
      dragging: false,
      dragOffset: 0
    };

    var stars = [];
    for (var si = 0; si < 46; si++) {
      stars.push({
        x: ((si * 73 + 11) % 97) / 97,
        y: (((si * 47 + 7) % 59) / 59) * 0.62,
        r: 0.55 + ((si * 13) % 7) / 9,
        p: ((si * 29) % 60) / 10
      });
    }

    function totalMs() { return (2 * state.d / V) * 1000; }
    function durOne() { return Math.max(0.16, (state.d / V) * BAT_SLOW); }

    function geom() {
      var w = view.w, h = view.h;
      var batX = clamp(w * 0.19, 76, 150);
      var minX = Math.max(batX + 58, w * 0.34);
      var maxX = Math.max(minX + 40, w - 42);
      var batY = h * 0.52;
      var insectY = h * 0.42;
      var insectX = minX + ((state.d - D_MIN) / (D_MAX - D_MIN)) * (maxX - minX);
      return { batX: batX, batY: batY, insectX: insectX, insectY: insectY, minX: minX, maxX: maxX };
    }

    function updateRange() {
      els.sliderOut.textContent = fmtFixed(state.d, 1);
      els.sliderValue.textContent = fmtFixed(state.d, 1) + " m";
      els.slider.value = state.d.toFixed(1);
      els.outD.innerHTML = fmtFixed(state.d, 2) + " <em>m</em>";
      var tMs = totalMs();
      els.outT.innerHTML = fmtFixed(tMs, 2) + " <em>ms</em>";
      els.calcLine.innerHTML = "Untuk d = " + fmtFixed(state.d, 1) + " m: t = 2 × " + fmtFixed(state.d, 1) +
        " ÷ 343 ≈ " + fmtFixed(tMs, 2) + " ms.";
      els.slider.setAttribute("aria-valuetext", fmtFixed(state.d, 1) + " meter");
      canvas.setAttribute("aria-valuenow", state.d.toFixed(1));
      canvas.setAttribute("aria-valuetext", fmtFixed(state.d, 1) + " meter");
      updateRangeFill(els.slider);
    }

    function setStartButton(label, icon, disabled) {
      els.start.innerHTML = '<span data-icon="' + icon + '"></span> ' + label;
      els.start.disabled = !!disabled;
      if (window.RF) window.RF.initIcons(els.start);
    }

    function syncButtons() {
      if (!state.playing) {
        setStartButton("Mulai", "play", false);
        els.pause.disabled = true;
      } else if (state.paused) {
        setStartButton("Lanjutkan", "play", false);
        els.pause.disabled = true;
      } else {
        setStartButton("Berjalan…", "activity", true);
        els.pause.disabled = false;
      }
    }

    function clearResult() {
      state.measured = false;
      els.outS.innerHTML = "— <em>m</em>";
    }

    function startEmission() {
      state.phase = "out";
      state.phaseT = 0;
      state.chirp += 1;
      clearResult();
      els.timer.textContent = "t = 0,00 ms";
      els.status.textContent = "Memancarkan chirp";
      els.info.textContent = "chirp ultrasonik dipancarkan →";
    }

    function onEchoReceived() {
      state.phase = "rest";
      state.phaseT = 0;
      state.measured = true;
      var tMs = totalMs();
      els.outS.innerHTML = fmtFixed(state.d, 2) + " <em>m</em>";
      els.timer.textContent = "t = " + fmtFixed(tMs, 2) + " ms";
      els.status.textContent = "Gema diterima";
      els.info.textContent = "gema kembali · s = v × t / 2 = " + fmtFixed(state.d, 2) + " m";
    }

    function startOrResume() {
      if (state.playing && state.paused) {
        state.paused = false;
        syncButtons();
        els.status.textContent = state.phase === "out" ? "Memancarkan chirp" : (state.phase === "back" ? "Menunggu gema" : "Gema diterima");
        els.info.textContent = state.phase === "out" ? "chirp ultrasonik dipancarkan →" : (state.phase === "back" ? "gema kembali ←" : "gema diterima");
        return;
      }
      if (state.playing) return;
      state.playing = true;
      state.paused = false;
      startEmission();
      syncButtons();
      markDone("bat-echolocation");
    }

    function pause() {
      if (!state.playing || state.paused) return;
      state.paused = true;
      syncButtons();
      els.status.textContent = "Dijeda";
      els.info.textContent = "animasi dijeda · tekan Lanjutkan";
    }

    function reset() {
      state.playing = false;
      state.paused = false;
      state.phase = "idle";
      state.phaseT = 0;
      state.chirp = 0;
      state.dragging = false;
      canvas.classList.remove("is-dragging");
      clearResult();
      els.timer.textContent = "t = 0,00 ms";
      els.status.textContent = "Siap";
      els.info.textContent = "chirp ultrasonik siap dipancarkan";
      syncButtons();
    }

    function restartForDistance() {
      if (state.playing) {
        state.phase = "out";
        state.phaseT = 0;
        state.chirp += 1;
        clearResult();
        if (state.paused) {
          els.timer.textContent = "t = 0,00 ms";
          els.status.textContent = "Dijeda";
          els.info.textContent = "animasi dijeda · tekan Lanjutkan";
        } else {
          els.timer.textContent = "t = 0,00 ms";
          els.status.textContent = "Memancarkan chirp";
          els.info.textContent = "chirp ultrasonik dipancarkan →";
        }
      } else {
        state.phase = "idle";
        state.phaseT = 0;
        clearResult();
        els.timer.textContent = "t = 0,00 ms";
        els.status.textContent = "Siap";
        els.info.textContent = "chirp ultrasonik siap dipancarkan";
      }
    }

    function setDistance(value) {
      var d = clamp(Math.round(value * 10) / 10, D_MIN, D_MAX);
      if (Math.abs(d - state.d) < 0.0001) {
        updateRange();
        return;
      }
      state.d = d;
      updateRange();
      restartForDistance();
      markDone("bat-echolocation");
    }

    /* ---------- Interaksi slider, tombol, seret, keyboard ---------- */
    els.slider.addEventListener("input", function () {
      setDistance(parseFloat(els.slider.value));
    });
    els.start.addEventListener("click", startOrResume);
    els.pause.addEventListener("click", pause);
    els.reset.addEventListener("click", reset);

    function eventToClientX(e) {
      if (e.touches && e.touches.length) return e.touches[0].clientX;
      return e.clientX;
    }

    function pointerToDistance(clientX, useOffset) {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width) return state.d;
      var x = (clientX - rect.left) * (view.w / rect.width) + (useOffset ? state.dragOffset : 0);
      var g = geom();
      var frac = (x - g.minX) / (g.maxX - g.minX);
      return D_MIN + frac * (D_MAX - D_MIN);
    }

    function dragStart(clientX) {
      var rect = canvas.getBoundingClientRect();
      var px = (clientX - rect.left) * (view.w / rect.width);
      var g = geom();
      var insectWidth = 70 * clamp(view.h / 330, 0.72, 1.05);
      state.dragOffset = Math.abs(px - g.insectX) <= insectWidth ? (g.insectX - px) : 0;
      state.dragging = true;
      canvas.classList.add("is-dragging");
      setDistance(pointerToDistance(clientX, true));
    }

    canvas.addEventListener("pointerdown", function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      try { canvas.focus({ preventScroll: true }); } catch (err) { canvas.focus(); }
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (err2) { /* abaikan */ }
      }
      dragStart(e.clientX);
    });
    canvas.addEventListener("pointermove", function (e) {
      if (!state.dragging) return;
      e.preventDefault();
      setDistance(pointerToDistance(e.clientX, true));
    });
    function dragEnd(e) {
      if (!state.dragging) return;
      state.dragging = false;
      canvas.classList.remove("is-dragging");
      if (e && e.pointerId !== undefined && canvas.releasePointerCapture) {
        try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
      }
    }
    canvas.addEventListener("pointerup", dragEnd);
    canvas.addEventListener("pointercancel", dragEnd);
    canvas.addEventListener("lostpointercapture", function () {
      state.dragging = false;
      canvas.classList.remove("is-dragging");
    });

    /* Fallback sentuh untuk browser lama tanpa Pointer Events */
    if (!window.PointerEvent) {
      canvas.addEventListener("touchstart", function (e) {
        if (!e.touches.length) return;
        e.preventDefault();
        dragStart(e.touches[0].clientX);
      }, { passive: false });
      canvas.addEventListener("touchmove", function (e) {
        if (!state.dragging || !e.touches.length) return;
        e.preventDefault();
        setDistance(pointerToDistance(e.touches[0].clientX, true));
      }, { passive: false });
      canvas.addEventListener("touchend", function () { dragEnd(); });
      canvas.addEventListener("touchcancel", function () { dragEnd(); });
    }

    canvas.addEventListener("keydown", function (e) {
      var step = e.shiftKey ? 0.5 : 0.1;
      var next = null;
      if (e.key === "ArrowRight" || e.key === "ArrowUp") next = state.d + step;
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") next = state.d - step;
      else if (e.key === "Home") next = D_MIN;
      else if (e.key === "End") next = D_MAX;
      if (next === null) return;
      e.preventDefault();
      setDistance(next);
    });

    /* ---------- Menggambar ilustrasi malam ---------- */
    function drawStars(ctx, w, h) {
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        var tw = 0.45 + 0.4 * Math.sin(state.time * 1.7 + s.p);
        ctx.globalAlpha = clamp(tw, 0.15, 0.9);
        ctx.fillStyle = i % 7 === 0 ? "#fde68a" : "#e0f2fe";
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function drawMoon(ctx, w, h) {
      var mx = w * 0.84, my = h * 0.22, r = clamp(h * 0.072, 15, 22);
      var glow = ctx.createRadialGradient(mx, my, r * 0.3, mx, my, r * 4.2);
      glow.addColorStop(0, "rgba(254,240,138,.38)");
      glow.addColorStop(0.45, "rgba(251,191,36,.12)");
      glow.addColorStop(1, "rgba(251,191,36,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(mx, my, r * 4.2, 0, Math.PI * 2); ctx.fill();
      var moon = ctx.createLinearGradient(mx - r, my - r, mx + r, my + r);
      moon.addColorStop(0, "#fef9c3");
      moon.addColorStop(1, "#fbbf24");
      ctx.fillStyle = moon;
      ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(180,83,9,.16)";
      ctx.beginPath(); ctx.arc(mx - r * 0.28, my - r * 0.22, r * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + r * 0.3, my + r * 0.2, r * 0.18, 0, Math.PI * 2); ctx.fill();
    }

    function drawBackground(ctx, w, h) {
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#050a1f");
      g.addColorStop(0.5, "#0e0a2a");
      g.addColorStop(0.82, "#24113f");
      g.addColorStop(1, "#0b0a1b");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      drawStars(ctx, w, h);
      drawMoon(ctx, w, h);

      /* perbukitan jauh */
      ctx.fillStyle = "rgba(36, 20, 72, .72)";
      ctx.beginPath();
      ctx.moveTo(0, h * 0.76);
      ctx.bezierCurveTo(w * 0.16, h * 0.68, w * 0.3, h * 0.74, w * 0.46, h * 0.71);
      ctx.bezierCurveTo(w * 0.64, h * 0.67, w * 0.78, h * 0.75, w, h * 0.69);
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
      ctx.fill();

      /* pepohonan siluet */
      ctx.fillStyle = "rgba(8, 8, 24, .85)";
      var trees = [0.07, 0.13, 0.62, 0.68, 0.93];
      for (var t = 0; t < trees.length; t++) {
        var tx = trees[t] * w;
        var th = (t % 2 === 0 ? 1 : 0.78) * h * 0.24;
        var ty = h * 0.82;
        ctx.beginPath();
        ctx.moveTo(tx, ty - th);
        ctx.lineTo(tx + th * 0.26, ty);
        ctx.lineTo(tx - th * 0.26, ty);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(tx - 2, ty - 4, 4, h * 0.07);
      }

      /* tanah */
      var groundY = h * 0.82;
      var gg = ctx.createLinearGradient(0, groundY, 0, h);
      gg.addColorStop(0, "#15112c");
      gg.addColorStop(1, "#070812");
      ctx.fillStyle = gg;
      ctx.fillRect(0, groundY, w, h - groundY);
      ctx.strokeStyle = "rgba(167,139,250,.28)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.bezierCurveTo(w * 0.3, groundY - 6, w * 0.7, groundY + 5, w, groundY - 3);
      ctx.stroke();
    }

    function drawBat(ctx, x, y, scale, flap) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      /* sayap kiri & kanan */
      function wing(mirror) {
        ctx.save();
        if (mirror) ctx.scale(-1, 1);
        var lift = flap * 9;
        var tip = -10 - lift;
        ctx.beginPath();
        ctx.moveTo(-7, -5);
        ctx.bezierCurveTo(-18, -17 - lift * 0.4, -34, -19 - lift * 0.8, -54, tip);
        ctx.bezierCurveTo(-45, 3 - lift * 0.5, -39, 13 - lift * 0.28, -32, 6 - lift * 0.2);
        ctx.bezierCurveTo(-28, 17 - lift * 0.1, -22, 14, -18, 8);
        ctx.bezierCurveTo(-14, 17, -9, 13, -7, 7);
        ctx.closePath();
        var wg = ctx.createLinearGradient(-54, tip, -6, 8);
        wg.addColorStop(0, "#4c1d95");
        wg.addColorStop(0.65, "#2e1065");
        wg.addColorStop(1, "#1e1b4b");
        ctx.fillStyle = wg;
        ctx.shadowColor = "rgba(167,139,250,.42)";
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(196,181,253,.7)";
        ctx.lineWidth = 1.3;
        ctx.stroke();
        /* tulang sayap */
        ctx.strokeStyle = "rgba(196,181,253,.3)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-9, -1);
        ctx.quadraticCurveTo(-28, -9 - lift * 0.5, -48, tip + 3);
        ctx.moveTo(-12, 2);
        ctx.quadraticCurveTo(-22, 9, -32, 6 - lift * 0.2);
        ctx.moveTo(-11, 3);
        ctx.quadraticCurveTo(-15, 10, -18, 8);
        ctx.stroke();
        ctx.restore();
      }
      wing(false);
      wing(true);

      /* badan */
      var body = ctx.createLinearGradient(0, -22, 0, 18);
      body.addColorStop(0, "#5b21b6");
      body.addColorStop(0.55, "#3b0764");
      body.addColorStop(1, "#1e1b4b");
      ctx.fillStyle = body;
      ctx.shadowColor = "rgba(167,139,250,.45)";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.ellipse(0, 0, 9.5, 15.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      /* bulu dada */
      ctx.strokeStyle = "rgba(216,180,254,.28)";
      ctx.lineWidth = 1;
      for (var f = 0; f < 3; f++) {
        ctx.beginPath();
        ctx.arc(0, 2 + f * 4, 5.4 - f * 0.9, 0.25, Math.PI - 0.25);
        ctx.stroke();
      }
      /* kepala */
      ctx.fillStyle = "#4c1d95";
      ctx.beginPath(); ctx.arc(0, -16, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(196,181,253,.55)";
      ctx.lineWidth = 1.1;
      ctx.stroke();
      /* telinga */
      ctx.fillStyle = "#3b0764";
      ctx.beginPath(); ctx.moveTo(-7, -20); ctx.lineTo(-5, -34); ctx.lineTo(-1, -23); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(7, -20); ctx.lineTo(5, -34); ctx.lineTo(1, -23); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(196,181,253,.5)";
      ctx.beginPath(); ctx.moveTo(-6, -21); ctx.lineTo(-5, -31); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, -21); ctx.lineTo(5, -31); ctx.stroke();
      /* mata */
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath(); ctx.arc(-3.2, -17, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(3.2, -17, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#1e1b4b";
      ctx.beginPath(); ctx.arc(-3.2, -17, 0.65, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(3.2, -17, 0.65, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawInsect(ctx, x, y, scale) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      /* aura & cincin petunjuk seret */
      var glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
      glow.addColorStop(0, "rgba(253,224,71,.4)");
      glow.addColorStop(0.5, "rgba(251,191,36,.13)");
      glow.addColorStop(1, "rgba(251,191,36,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = "rgba(253,230,138,.45)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.arc(0, 0, 25, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      var flut = Math.sin(state.time * 24) * 0.28;
      /* sayap kiri */
      ctx.save();
      ctx.rotate(-0.55 + flut);
      ctx.fillStyle = "rgba(253,224,71,.52)";
      ctx.strokeStyle = "rgba(254,249,195,.8)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(-8, -3, 11, 5.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
      /* sayap kanan */
      ctx.save();
      ctx.rotate(0.55 - flut);
      ctx.fillStyle = "rgba(253,224,71,.52)";
      ctx.strokeStyle = "rgba(254,249,195,.8)";
      ctx.beginPath(); ctx.ellipse(8, -3, 11, 5.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();

      /* badan */
      ctx.fillStyle = "#fbbf24";
      ctx.strokeStyle = "#fef3c7";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(0, 2, 5.2, 10.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(120,53,15,.5)";
      for (var s = 0; s < 3; s++) {
        ctx.beginPath();
        ctx.ellipse(0, 0 + s * 4.2, 4.4 - s * 0.5, 1.1, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      /* kepala */
      ctx.fillStyle = "#fde68a";
      ctx.beginPath(); ctx.arc(0, -9.5, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fef9c3";
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(-2, -12.5); ctx.quadraticCurveTo(-5, -17, -7, -18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2, -12.5); ctx.quadraticCurveTo(5, -17, 7, -18); ctx.stroke();
      ctx.restore();
    }

    function drawPulse(ctx, px, py, angle, color, strength) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      for (var i = 0; i < 5; i++) {
        var r = 9 + i * 9;
        ctx.beginPath();
        ctx.arc(0, 0, r, -0.56, 0.56);
        ctx.strokeStyle = color;
        ctx.globalAlpha = strength * (0.72 - i * 0.13);
        ctx.lineWidth = 2.2 - i * 0.18;
        ctx.lineCap = "round";
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(0, 0, 3.1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawScene() {
      var ctx = view.ctx, w = view.w, h = view.h;
      if (!w || !h) return;
      var g = geom();
      var scale = clamp(h / 330, 0.72, 1.05);
      var insectY = g.insectY + Math.sin(state.time * 2.4) * h * 0.018;
      var dimY = h * 0.77;
      var active = state.playing && !state.paused;

      ctx.clearRect(0, 0, w, h);
      drawBackground(ctx, w, h);

      /* jalur & pulsa chirp */
      var bx = g.batX + 14, by = g.batY - 4;
      var ix = g.insectX, iy = insectY;
      var outAngle = Math.atan2(iy - by, ix - bx);
      var backAngle = Math.atan2(by - iy, bx - ix);

      ctx.strokeStyle = "rgba(148,163,184,.16)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 6]);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ix, iy); ctx.stroke();
      ctx.setLineDash([]);

      if (state.phase === "out" || state.phase === "back") {
        var p = clamp(state.phaseT / durOne(), 0, 1);
        var px, py, ang, col, label;
        if (state.phase === "out") {
          px = bx + (ix - bx) * p;
          py = by + (iy - by) * p;
          ang = outAngle; col = "#22d3ee"; label = "chirp";
          /* jejak gelombang */
          ctx.save();
          var og = ctx.createLinearGradient(bx, by, px, py);
          og.addColorStop(0, "rgba(34,211,238,0)");
          og.addColorStop(1, "rgba(34,211,238,.55)");
          ctx.strokeStyle = og; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(px, py); ctx.stroke();
          ctx.restore();
        } else {
          px = ix + (bx - ix) * p;
          py = iy + (by - iy) * p;
          ang = backAngle; col = "#fbbf24"; label = "gema";
          ctx.save();
          var rg = ctx.createLinearGradient(ix, iy, px, py);
          rg.addColorStop(0, "rgba(251,191,36,0)");
          rg.addColorStop(1, "rgba(251,191,36,.6)");
          ctx.strokeStyle = rg; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(ix, iy); ctx.lineTo(px, py); ctx.stroke();
          ctx.restore();
        }
        drawPulse(ctx, px, py, ang, col, state.paused ? 0.38 : 0.92);
        drawPill(ctx, label, px, py - (ang >= 0 ? 50 : 44), {
          align: "center", color: col === "#22d3ee" ? "#a5f3fc" : "#fde68a",
          bg: "rgba(2,6,23,.76)", stroke: col === "#22d3ee" ? "rgba(34,211,238,.38)" : "rgba(251,191,36,.38)",
          padX: 6, h: 18, font: '600 9px "JetBrains Mono", monospace'
        });
      } else if (state.phase === "rest" && state.playing) {
        /* riak gema tiba di kelelawar */
        var fade = clamp(1 - state.phaseT / REST, 0, 1);
        ctx.save();
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 2;
        for (var rr = 0; rr < 3; rr++) {
          ctx.globalAlpha = fade * (0.6 - rr * 0.17);
          ctx.beginPath();
          ctx.arc(g.batX, g.batY - 4, 22 + rr * 12 + state.phaseT * 24, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      /* karakter */
      var flap = Math.sin(state.time * (active ? 11 : 5)) * (active ? 0.95 : 0.65);
      drawBat(ctx, g.batX, g.batY, scale, flap);
      drawInsect(ctx, g.insectX, insectY, scale);

      /* label kelelawar */
      ctx.save();
      ctx.font = '600 9px "JetBrains Mono", monospace';
      ctx.fillStyle = "rgba(196,181,253,.82)";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText("KELELAWAR", g.batX, g.batY + 42 * scale);
      ctx.restore();

      /* garis jarak */
      var lineY = dimY;
      var x1 = g.batX + 10, x2 = g.insectX;
      ctx.strokeStyle = "rgba(226,232,240,.42)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x1, lineY); ctx.lineTo(x2, lineY);
      ctx.moveTo(x1, lineY - 5); ctx.lineTo(x1, lineY + 5);
      ctx.moveTo(x2, lineY - 5); ctx.lineTo(x2, lineY + 5);
      ctx.stroke();
      drawPill(ctx, "d = " + fmtFixed(state.d, 1) + " m", (x1 + x2) / 2, lineY - 11, {
        align: "center", color: "#fef3c7", bg: "rgba(2,6,23,.86)", stroke: "rgba(251,191,36,.35)",
        padX: 8, h: 20, font: '600 10px "JetBrains Mono", monospace'
      });

      /* petunjuk seret di dekat serangga */
      if (!state.playing || state.paused) {
        var hintY = Math.min(lineY - 44, insectY + 46 * scale);
        drawPill(ctx, "SERET SERANGGA", g.insectX, hintY, {
          align: "center", color: "#fde68a", bg: "rgba(2,6,23,.72)", stroke: "rgba(253,224,71,.32)",
          padX: 7, h: 19, font: '600 8.5px "JetBrains Mono", monospace'
        });
      }
    }

    /* ---------- Loop fisika ---------- */
    function updateTimerText() {
      if (!state.playing) {
        els.timer.textContent = "t = 0,00 ms";
        return;
      }
      var tTotal = totalMs();
      var t = 0;
      if (state.phase === "out") t = clamp(state.phaseT / durOne(), 0, 1) * tTotal * 0.5;
      else if (state.phase === "back") t = tTotal * 0.5 + clamp(state.phaseT / durOne(), 0, 1) * tTotal * 0.5;
      else if (state.phase === "rest") t = tTotal;
      els.timer.textContent = "t = " + fmtFixed(t, 2) + " ms";
    }

    updateRange();
    reset();

    return {
      resize: function () { view.resize(); },
      activate: function () {
        view.resize();
        updateRange();
        if (!state.playing) reset();
      },
      frame: function (now, dt) {
        state.time += dt;
        if (state.playing && !state.paused) {
          if (state.phase === "out") {
            state.phaseT += dt;
            if (state.phaseT >= durOne()) {
              state.phaseT -= durOne();
              state.phase = "back";
              els.status.textContent = "Menunggu gema";
              els.info.textContent = "gema kembali ←";
            }
          } else if (state.phase === "back") {
            state.phaseT += dt;
            if (state.phaseT >= durOne()) {
              onEchoReceived();
            }
          } else if (state.phase === "rest") {
            state.phaseT += dt;
            if (state.phaseT >= REST) {
              startEmission();
            }
          }
        }
        updateTimerText();
        drawScene();
      },
      leave: function () {
        state.dragging = false;
        canvas.classList.remove("is-dragging");
        if (state.playing) reset();
      }
    };
  }

  /* ==========================================================================
     EKSPERIMEN 04 — INFRASOUND EXPLORER
     Rentang 1–19,9 Hz (seluruhnya < 20 Hz). T = 1/f. Tanpa audio.
     ========================================================================== */
  function initInfrasoundExplorer() {
    var canvas = $("#infCanvas");
    if (!canvas) return null;
    var view = new CanvasView(canvas);
    var INF_MIN = 1, INF_MAX = 19.9;

    var els = {
      slider: $("#infSlider"), sliderOut: $("#infSliderOut"), sliderValue: $("#infSliderValue"),
      catText: $("#infCatText"), start: $("#infStart"), pause: $("#infPause"), reset: $("#infReset"),
      canvasTag: $("#infCanvasTag"), stageStatus: $("#infStageStatus"),
      outFreq: $("#infOutFreq"), outPeriod: $("#infOutPeriod"), periodCalc: $("#infPeriodCalc"), outHuman: $("#infOutHuman"),
      rings: $$("#infElephantRings .sf-inf-ring"), elephantStatus: $("#infElephantStatus"),
      repBtn: $("#infRepBtn"), repState: $("#infRepState")
    };

    var state = {
      freq: 8,
      playing: false,
      phase: 0,       /* fase gelombang dalam siklus */
      ringPhase: 0,
      time: 0
    };

    function periodSec() { return 1 / state.freq; }

    function setStartButton(label, disabled) {
      els.start.innerHTML = '<span data-icon="play"></span> ' + label;
      els.start.disabled = !!disabled;
      if (window.RF) window.RF.initIcons(els.start);
    }

    function syncUI() {
      var f = state.freq;
      var per = fmtPeriod(periodSec());
      var fTxt = fmtFixed(f, 1);

      els.sliderOut.textContent = fTxt;
      els.sliderValue.textContent = fTxt + " Hz";
      els.slider.value = f.toFixed(1);
      els.slider.setAttribute("aria-valuetext", fTxt + " hertz, infrasonik");
      updateRangeFill(els.slider);

      els.catText.textContent = "Infrasonik · di bawah 20 Hz";
      els.canvasTag.textContent = fTxt + " Hz · " + num(f, f % 1 === 0 ? 0 : 1) + " gelombang dalam 1 s";
      els.outFreq.innerHTML = fTxt + " <em>Hz</em>";
      els.outPeriod.innerHTML = per.v + " <em>" + per.u + "</em>";
      els.periodCalc.textContent = "1 ÷ " + fTxt + " Hz";
      els.outHuman.textContent = "Tidak";
      els.outHuman.nextElementSibling.textContent = "di bawah batas ± 20 Hz";

      els.stageStatus.textContent = state.playing ? "Simulasi berjalan" : "Siap dijalankan";
      els.pause.disabled = !state.playing;
      if (state.playing) {
        setStartButton("Berjalan", true);
      } else if (state.phase !== 0) {
        setStartButton("Lanjutkan", false);
      } else {
        setStartButton("Mulai", false);
      }

      els.elephantStatus.textContent =
        "Saat ini: " + fTxt + " Hz → satu getaran setiap " + per.v + " " + per.u +
        ". Gelombang ungu pada ilustrasi melambangkan getaran infrasonik yang menjalar ke gajah lain.";

      var rep = Math.round(clamp(f * 40, 80, 800));
      els.repState.textContent = "Representasi " + fmtInt(rep) + " Hz · bukan bunyi infrasonik asli";
    }

    function setFreq(val) {
      var f = clamp(parseFloat(val) || 8, INF_MIN, INF_MAX);
      state.freq = roundTo(f, 1);
      syncUI();
    }

    function start() {
      if (state.playing) return;
      state.playing = true;
      syncUI();
      markDone("infrasound-explorer");
    }

    function pause() {
      if (!state.playing) return;
      state.playing = false;
      syncUI();
    }

    function reset() {
      state.playing = false;
      state.phase = 0;
      state.ringPhase = 0;
      state.freq = 8;
      syncUI();
    }

    els.slider.addEventListener("input", function () { setFreq(els.slider.value); });
    $$("[data-inf-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setFreq(btn.getAttribute("data-inf-preset"));
      });
    });
    els.start.addEventListener("click", start);
    els.pause.addEventListener("click", pause);
    els.reset.addEventListener("click", reset);
    if (els.repBtn) {
      els.repBtn.addEventListener("click", function () {
        var rep = clamp(state.freq * 40, 80, 800);
        if (getRepTone().play(rep, 1.5)) {
          els.repState.textContent = "Memutar representasi " + fmtInt(rep) + " Hz (±1,5 s) · bukan infrasonik asli";
        } else {
          els.repState.textContent = "Browser ini tidak mendukung audio representasi.";
        }
      });
    }

    function drawWave() {
      var ctx = view.ctx, w = view.w, h = view.h;
      if (!w || !h) return;
      var f = state.freq;
      var padL = 14, padR = 14, top = 42, bottom = 28;
      var plotW = w - padL - padR;
      var plotH = h - top - bottom;
      var cy = top + plotH / 2;
      var amp = plotH * 0.37;

      ctx.clearRect(0, 0, w, h);

      /* grid vertikal 0,1 s */
      ctx.lineWidth = 1;
      for (var g = 0; g <= 10; g++) {
        ctx.strokeStyle = g % 5 === 0 ? "rgba(148,163,184,.16)" : "rgba(148,163,184,.07)";
        var gx = padL + (g / 10) * plotW;
        ctx.beginPath();
        ctx.moveTo(gx, top - 8);
        ctx.lineTo(gx, top + plotH + 4);
        ctx.stroke();
      }
      /* grid horizontal */
      ctx.strokeStyle = "rgba(148,163,184,.08)";
      [0.2, 0.8].forEach(function (frac) {
        var gy = top + plotH * frac;
        ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(padL + plotW, gy); ctx.stroke();
      });
      /* sumbu tengah */
      ctx.strokeStyle = "rgba(148,163,184,.26)";
      ctx.beginPath(); ctx.moveTo(padL, cy); ctx.lineTo(padL + plotW, cy); ctx.stroke();

      /* label sumbu waktu */
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = "rgba(148,163,184,.72)";
      ctx.textBaseline = "alphabetic";
      var labels = ["0", "0,25", "0,5", "0,75", "1 s"];
      for (var k = 0; k < labels.length; k++) {
        var tx = padL + (k / 4) * plotW;
        ctx.textAlign = k === 0 ? "left" : (k === 4 ? "right" : "center");
        ctx.fillText(labels[k], tx, h - 8);
      }

      /* penanda satu periode T = 1/f */
      var periodW = plotW / f;
      var showLabel = periodW >= 46;
      ctx.fillStyle = "rgba(167,139,250,.12)";
      ctx.fillRect(padL, top - 8, Math.max(4, Math.min(plotW, periodW)), plotH + 12);
      ctx.strokeStyle = "rgba(196,181,253,.5)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(padL + Math.min(plotW, periodW), top - 8);
      ctx.lineTo(padL + Math.min(plotW, periodW), top + plotH + 4);
      ctx.stroke();
      ctx.setLineDash([]);
      if (showLabel) {
        var ptxt = "T = " + fmtPeriod(periodSec()).v + " " + fmtPeriod(periodSec()).u;
        var lx = padL + Math.min(plotW, periodW) + 8;
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = "#c4b5fd";
        ctx.textAlign = "left";
        var pillW = ctx.measureText("1 periode").width + 16;
        if (lx + pillW < w - 8) {
          ctx.fillText("1 periode = " + ptxt, lx, top + 3);
        }
      }

      /* gelombang y = A sin(2π(f t + φ)) pada jendela 1 detik */
      var points = Math.max(180, Math.round(plotW * 2));
      var xs = [], ys = [];
      for (var i = 0; i <= points; i++) {
        var t = i / points; /* detik, jendela 0–1 s */
        var y = cy - amp * Math.sin(2 * Math.PI * (f * t + state.phase));
        xs.push(padL + t * plotW);
        ys.push(y);
      }
      /* isi area */
      var grad = ctx.createLinearGradient(0, top, 0, top + plotH);
      grad.addColorStop(0, "rgba(167,139,250,.26)");
      grad.addColorStop(0.5, "rgba(124,58,237,0)");
      grad.addColorStop(1, "rgba(167,139,250,.26)");
      ctx.beginPath();
      ctx.moveTo(xs[0], cy);
      for (var a = 0; a < xs.length; a++) ctx.lineTo(xs[a], ys[a]);
      ctx.lineTo(xs[xs.length - 1], cy);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      /* garis gelombang */
      ctx.save();
      var stroke = ctx.createLinearGradient(padL, 0, padL + plotW, 0);
      stroke.addColorStop(0, "#a78bfa");
      stroke.addColorStop(0.5, "#c4b5fd");
      stroke.addColorStop(1, "#8b5cf6");
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.8;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.shadowColor = "rgba(167,139,250,.75)";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      for (var b = 0; b < xs.length; b++) {
        if (b === 0) ctx.moveTo(xs[b], ys[b]);
        else ctx.lineTo(xs[b], ys[b]);
      }
      ctx.stroke();
      ctx.restore();

      /* nilai puncak & lembah kecil sebagai penanda amplitudo */
      ctx.save();
      ctx.strokeStyle = "rgba(196,181,253,.22)";
      ctx.setLineDash([3, 5]);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL, cy - amp); ctx.lineTo(padL + plotW, cy - amp); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(padL, cy + amp); ctx.lineTo(padL + plotW, cy + amp); ctx.stroke();
      ctx.restore();
    }

    function updateRings() {
      if (!els.rings.length) return;
      for (var i = 0; i < els.rings.length; i++) {
        var ring = els.rings[i];
        if (state.playing) {
          var p = (state.ringPhase + i / els.rings.length) % 1;
          ring.setAttribute("r", (20 + p * 132).toFixed(1));
          ring.setAttribute("opacity", (0.5 * (1 - p)).toFixed(3));
        } else {
          var baseR = [26, 70, 118][i] || 26;
          var baseO = [0.5, 0.3, 0.16][i] || 0.2;
          ring.setAttribute("r", String(baseR));
          ring.setAttribute("opacity", String(baseO));
        }
      }
    }

    updateRangeFill(els.slider);
    setFreq(8);

    return {
      resize: function () { view.resize(); drawWave(); },
      activate: function () {
        view.resize();
        syncUI();
        updateRings();
        drawWave();
      },
      frame: function (now, dt) {
        state.time += dt;
        if (state.playing) {
          state.phase = (state.phase + dt * state.freq) % 1;
          state.ringPhase = (state.ringPhase + dt * (0.2 + 0.28 * (state.freq / INF_MAX))) % 1;
        }
        updateRings();
        drawWave();
      },
      leave: function () {
        getRepTone().stop();
        if (state.playing) {
          state.playing = false;
          syncUI();
        }
      }
    };
  }

  /* ==========================================================================
     EKSPERIMEN - AUDIOSONIC EXPLORER
     Rentang 20–20.000 Hz. T = 1/f; audio opsional dengan pembatas volume.
     ========================================================================== */
  function initAudiosonicExplorer() {
    var canvas = $("#auCanvas");
    if (!canvas) return null;
    var view = new CanvasView(canvas);
    var AU_MIN = 20, AU_MAX = 20000, AU_WINDOW = 0.1;
    var AUDIO_LO = 30, AUDIO_HI = 15000;

    var els = {
      slider: $("#auSlider"), sliderOut: $("#auSliderOut"), freqBig: $("#auFreqBig"), noteName: $("#auNoteName"), catPill: $("#auCatPill"),
      amp: $("#auAmp"), ampOut: $("#auAmpOut"), vol: $("#auVol"), volOut: $("#auVolOut"),
      play: $("#auPlay"), pause: $("#auPause"), reset: $("#auReset"),
      canvasTag: $("#auCanvasTag"), canvasCat: $("#auCanvasCat"), stageStatus: $("#auStageStatus"),
      outFreq: $("#auOutFreq"), outPeriod: $("#auOutPeriod"), periodCalc: $("#auPeriodCalc"), outCat: $("#auOutCat"), outLambda: $("#auOutLambda"),
      audioNote: $("#auAudioNote")
    };

    var state = {
      freq: 440,
      playing: false,
      amp: parseFloat(els.amp.value) || 40,
      vol: parseFloat(els.vol.value) || 35,
      phase: 0
    };

    function sliderToFreq(v) { return AU_MIN * Math.pow(AU_MAX / AU_MIN, v / 1000); }
    function freqToSlider(f) { return 1000 * Math.log(f / AU_MIN) / Math.log(AU_MAX / AU_MIN); }

    function noteName(f) {
      var names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
      var midi = Math.round(69 + 12 * Math.log(f / 440) / Math.LN2);
      if (midi < 12 || midi > 126) return "di luar nada standar";
      return names[midi % 12] + (Math.floor(midi / 12) - 1);
    }

    function audioAmp(f) {
      var base = 0.13 * (state.amp / 100) * (state.vol / 100);
      if (f > 8000) base *= 0.35;
      if (f < 60) base *= 0.6;
      return base;
    }

    function audioActive() {
      return state.playing && state.vol > 0 && state.amp > 0 &&
        state.freq >= AUDIO_LO && state.freq <= AUDIO_HI && Tone.supported();
    }

    function syncAudio() {
      var inRange = state.freq >= AUDIO_LO && state.freq <= AUDIO_HI;
      if (!Tone.supported()) {
        els.audioNote.textContent = "Browser ini tidak mendukung Web Audio API. Visualisasi tetap berjalan.";
      } else if (!inRange) {
        els.audioNote.textContent = "Frekuensi " + fmtFreq(Math.round(state.freq)) + " berada di luar rentang audio aman simulasi (" + fmtFreq(AUDIO_LO) + "–" + fmtFreq(AUDIO_HI) + "). Gelombang tetap divisualisasikan tanpa memaksakan suara.";
      } else if (!state.playing) {
        els.audioNote.textContent = "Audio siap. Tekan Putar untuk mendengarkan nada " + fmtFreq(Math.round(state.freq)) + ".";
      } else if (state.vol <= 0 || state.amp <= 0) {
        els.audioNote.textContent = "Volume atau amplitudo 0%: tidak ada suara.";
      } else {
        els.audioNote.textContent = "Memutar " + fmtFreq(Math.round(state.freq)) + " · amplitudo " + fmtInt(state.amp) + "% · volume " + fmtInt(state.vol) + "%.";
      }
      Tone.update(state.freq, audioAmp(state.freq), audioActive());
    }

    function syncUI() {
      var f = state.freq;
      var cat = classify(f);
      var per = fmtPeriod(1 / f);
      var lam = fmtLambda(f);
      var cycles = f * AU_WINDOW;

      els.freqBig.textContent = fmtInt(Math.round(f));
      els.sliderOut.textContent = fmtFreq(Math.round(f));
      els.slider.value = String(Math.round(freqToSlider(f)));
      els.slider.setAttribute("aria-valuetext", fmtFreq(Math.round(f)) + ", " + cat.name);
      els.noteName.textContent = "Nada terdekat: " + noteName(f);
      updateRangeFill(els.slider);

      els.ampOut.textContent = fmtInt(state.amp) + "%";
      els.volOut.textContent = fmtInt(state.vol) + "%";
      els.catPill.textContent = cat.name;
      els.canvasTag.textContent = fmtFreq(Math.round(f)) + " · " + fmtCycles(cycles) + " gelombang dalam 0,1 s";
      els.canvasCat.textContent = cat.name;
      els.outFreq.innerHTML = fmtInt(Math.round(f)) + " <em>Hz</em>";
      els.outPeriod.innerHTML = per.v + " <em>" + per.u + "</em>";
      els.periodCalc.textContent = "1 ÷ " + fmtInt(Math.round(f)) + " Hz";
      els.outCat.textContent = cat.name;
      els.outLambda.innerHTML = lam.v + " <em>" + lam.u + "</em>";
      els.stageStatus.textContent = state.playing ? "Nada diputar" : "Siap dijalankan";
      els.play.disabled = state.playing;
      els.pause.disabled = !state.playing;
      syncAudio();
    }

    function setFreq(f) {
      state.freq = clamp(f, AU_MIN, AU_MAX);
      syncUI();
    }

    function start() {
      if (state.playing) return;
      state.playing = true;
      syncUI();
      markDone("audiosonic-explorer");
    }

    function pause() {
      if (!state.playing) return;
      state.playing = false;
      syncUI();
    }

    function reset() {
      state.playing = false;
      state.phase = 0;
      state.freq = 440;
      state.amp = 40;
      state.vol = 35;
      els.amp.value = "40";
      els.vol.value = "35";
      syncUI();
    }

    els.slider.addEventListener("input", function () { setFreq(sliderToFreq(parseFloat(els.slider.value))); });
    els.amp.addEventListener("input", function () { state.amp = parseFloat(els.amp.value); syncUI(); });
    els.vol.addEventListener("input", function () { state.vol = parseFloat(els.vol.value); syncUI(); });
    els.play.addEventListener("click", start);
    els.pause.addEventListener("click", pause);
    els.reset.addEventListener("click", reset);
    $$("[data-au-preset]").forEach(function (btn) {
      btn.addEventListener("click", function () { setFreq(parseFloat(btn.getAttribute("data-au-preset"))); });
    });

    function draw() {
      var ctx = view.ctx, w = view.w, h = view.h;
      if (!w || !h) return;
      var f = state.freq;
      var cycles = f * AU_WINDOW;
      var padL = 14, padR = 14, top = 42, bottom = 28;
      var plotW = w - padL - padR;
      var plotH = h - top - bottom;
      var cy = top + plotH / 2;
      var amp = plotH * 0.37;

      ctx.clearRect(0, 0, w, h);

      ctx.lineWidth = 1;
      for (var g = 0; g <= 5; g++) {
        ctx.strokeStyle = g % 5 === 0 ? "rgba(148,163,184,.16)" : "rgba(148,163,184,.07)";
        var gx = padL + (g / 5) * plotW;
        ctx.beginPath();
        ctx.moveTo(gx, top - 8);
        ctx.lineTo(gx, top + plotH + 4);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(148,163,184,.09)";
      [0.25, 0.75].forEach(function (frac) {
        var gy = top + plotH * frac;
        ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(padL + plotW, gy); ctx.stroke();
      });
      ctx.strokeStyle = "rgba(148,163,184,.28)";
      ctx.beginPath(); ctx.moveTo(padL, cy); ctx.lineTo(padL + plotW, cy); ctx.stroke();

      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillStyle = "rgba(148,163,184,.72)";
      ctx.textBaseline = "alphabetic";
      var labels = ["0", "0,025", "0,05", "0,075", "0,1 s"];
      for (var k = 0; k < labels.length; k++) {
        var tx = padL + (k / 4) * plotW;
        ctx.textAlign = k === 0 ? "left" : (k === 4 ? "right" : "center");
        ctx.fillText(labels[k], tx, h - 8);
      }

      var pxPerCycle = plotW / Math.max(cycles, 1e-9);
      if (pxPerCycle >= 4) {
        ctx.save();
        var stroke = ctx.createLinearGradient(padL, 0, padL + plotW, 0);
        stroke.addColorStop(0, "#22d3ee");
        stroke.addColorStop(1, "#67e8f9");
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.6;
        ctx.lineJoin = "round";
        ctx.shadowColor = "rgba(34,211,238,.65)";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        for (var x = 0; x <= plotW; x += 1) {
          var y = cy - amp * Math.sin(2 * Math.PI * (x / pxPerCycle + state.phase));
          if (x === 0) ctx.moveTo(padL + x, y); else ctx.lineTo(padL + x, y);
        }
        ctx.stroke();
        ctx.restore();
      } else {
        var grad = ctx.createLinearGradient(0, cy - amp, 0, cy + amp);
        grad.addColorStop(0, "rgba(34,211,238,.05)");
        grad.addColorStop(0.5, "rgba(34,211,238,.42)");
        grad.addColorStop(1, "rgba(34,211,238,.05)");
        ctx.fillStyle = grad;
        ctx.fillRect(padL, cy - amp, plotW, amp * 2);
        ctx.strokeStyle = "rgba(103,232,249,.55)";
        ctx.setLineDash([3, 4]);
        ctx.beginPath(); ctx.moveTo(padL, cy - amp); ctx.lineTo(padL + plotW, cy - amp); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(padL, cy + amp); ctx.lineTo(padL + plotW, cy + amp); ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = "rgba(165,243,252,.9)";
        ctx.textAlign = "right";
        ctx.fillText("amplop · siklus sangat rapat", padL + plotW - 6, cy + 3);
        ctx.textAlign = "left";
      }
    }

    return {
      resize: function () { view.resize(); draw(); },
      activate: function () {
        view.resize();
        syncUI();
        draw();
      },
      frame: function (now, dt) {
        if (state.playing) state.phase = (state.phase + dt * state.freq * AU_WINDOW * 4) % 1;
        draw();
      },
      leave: function () {
        if (state.playing) {
          state.playing = false;
          syncUI();
        }
        Tone.mute();
      }
    };
  }

  /* ==========================================================================
     EKSPERIMEN - FREQUENCY COMPARISON
     Tiga kategori pada skala waktu yang sama. Tidak ada audio.
     ========================================================================== */
  function initFrequencyComparison() {
    var canvas = $("#freqCmpCanvas");
    if (!canvas) return null;
    var view = new CanvasView(canvas);

    var ROWS = [
      { id: "infra", name: "Infrasonik", f: 10, color: "#a78bfa", soft: "rgba(167,139,250," },
      { id: "audio", name: "Audiosonik", f: 1000, color: "#22d3ee", soft: "rgba(34,211,238," },
      { id: "ultra", name: "Ultrasonik", f: 40000, color: "#fbbf24", soft: "rgba(251,191,36," }
    ];

    var state = { cats: { infra: true, audio: true, ultra: true }, win: 1 };

    function windowLabel() {
      if (state.win >= 1) return "1 s";
      if (state.win === 0.1) return "0,1 s";
      if (state.win === 0.01) return "0,01 s";
      return "0,001 s";
    }

    function syncUI() {
      var vis = ROWS.filter(function (r) { return state.cats[r.id]; });
      $("#freqCmpTag").textContent = vis.length
        ? vis.map(function (r) { return fmtInt(r.f) + " Hz"; }).join(" · ")
        : "tidak ada kategori dipilih";
      $("#cmpWindowTag").textContent = "jendela " + windowLabel();
      $("#freqCmpStatus").textContent = vis.length
        ? vis.length + " kategori · " + windowLabel()
        : "pilih minimal satu kategori";
    }

    function draw() {
      var ctx = view.ctx, w = view.w, h = view.h;
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);
      var rows = ROWS.filter(function (r) { return state.cats[r.id]; });
      if (!rows.length) {
        ctx.font = '12px "JetBrains Mono", monospace';
        ctx.fillStyle = "rgba(148,163,184,.8)";
        ctx.textAlign = "center";
        ctx.fillText("Pilih minimal satu kategori untuk membandingkan.", w / 2, h / 2);
        ctx.textAlign = "left";
        return;
      }
      var padL = 14, padR = 14, top = 40, bottom = 26;
      var plotW = w - padL - padR;
      var rowH = (h - top - bottom) / rows.length;
      var unit = state.win >= 1 ? "s" : "ms";
      var scale = unit === "s" ? 1 : 1000;

      for (var g = 0; g <= 4; g++) {
        var gx = padL + (g / 4) * plotW;
        ctx.strokeStyle = g === 0 || g === 4 ? "rgba(148,163,184,.18)" : "rgba(148,163,184,.09)";
        ctx.beginPath();
        ctx.moveTo(gx, top - 6);
        ctx.lineTo(gx, h - bottom + 4);
        ctx.stroke();
        if (g === 0 || g === 4 || g === 2) {
          var val = state.win * g / 4 * scale;
          var label = g === 0 ? "0" : num(val, val >= 10 ? 0 : 2) + (g === 4 ? " " + unit : "");
          ctx.font = '9px "JetBrains Mono", monospace';
          ctx.fillStyle = "rgba(148,163,184,.7)";
          ctx.textAlign = g === 0 ? "left" : (g === 4 ? "right" : "center");
          ctx.fillText(label, gx, h - 6);
        }
      }
      ctx.textAlign = "left";

      rows.forEach(function (row, idx) {
        var cy = top + rowH * idx + rowH / 2;
        var amp = Math.min(rowH * 0.29, 32);
        var cycles = row.f * state.win;
        var pxPerCycle = plotW / Math.max(cycles, 1e-9);

        ctx.strokeStyle = "rgba(148,163,184,.16)";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(padL, cy); ctx.lineTo(padL + plotW, cy); ctx.stroke();

        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.fillStyle = row.color;
        ctx.fillText(row.name.toUpperCase() + " · " + fmtInt(row.f) + " Hz", padL + 2, cy - amp - 7);

        if (pxPerCycle >= 3) {
          ctx.beginPath();
          for (var x = 0; x <= plotW; x += 1) {
            var y = cy - amp * Math.sin(2 * Math.PI * x / pxPerCycle);
            if (x === 0) ctx.moveTo(padL + x, y); else ctx.lineTo(padL + x, y);
          }
          ctx.strokeStyle = row.color;
          ctx.lineWidth = 2;
          ctx.stroke();
        } else {
          var grad = ctx.createLinearGradient(0, cy - amp, 0, cy + amp);
          grad.addColorStop(0, row.soft + ".06)");
          grad.addColorStop(0.5, row.soft + ".5)");
          grad.addColorStop(1, row.soft + ".06)");
          ctx.fillStyle = grad;
          ctx.fillRect(padL, cy - amp, plotW, amp * 2);
          ctx.strokeStyle = row.soft + ".6)";
          ctx.setLineDash([3, 4]);
          ctx.beginPath(); ctx.moveTo(padL, cy - amp); ctx.lineTo(padL + plotW, cy - amp); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(padL, cy + amp); ctx.lineTo(padL + plotW, cy + amp); ctx.stroke();
          ctx.setLineDash([]);
        }

        var per = fmtPeriod(1 / row.f);
        ctx.font = '9px "JetBrains Mono", monospace';
        ctx.fillStyle = "rgba(148,163,184,.85)";
        ctx.fillText("T = " + per.v + " " + per.u + " · " + fmtCycles(cycles) + " siklus", padL + 2, cy + amp + 12);
      });
    }

    $$("#cmpToggles [data-cmp-cat]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-cmp-cat");
        state.cats[id] = !state.cats[id];
        b.classList.toggle("is-active", state.cats[id]);
        b.setAttribute("aria-pressed", String(state.cats[id]));
        syncUI();
        draw();
        markDone("frequency-comparison");
      });
    });
    $$("#cmpWindow [data-cmp-win]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.win = parseFloat(b.getAttribute("data-cmp-win"));
        $$("#cmpWindow [data-cmp-win]").forEach(function (o) { o.classList.toggle("is-active", o === b); });
        syncUI();
        draw();
        markDone("frequency-comparison");
      });
    });

    return {
      resize: function () { view.resize(); draw(); },
      activate: function () { view.resize(); syncUI(); draw(); },
      frame: function () {},
      leave: function () {}
    };
  }

  /* ==========================================================================
     EKSPERIMEN 05 — HEARING COMPARISON
     Skala logaritmik 1 Hz–200 kHz; data perkiraan dari literatur pendengaran.
     ========================================================================== */
  function initHearingComparison() {
    var plot = $("#sfChartPlot");
    var card = $("#sfSpeciesCard");
    if (!plot || !card) return null;

    var AXIS_MIN = 1, AXIS_MAX = 200000;
    var LOG_SPAN = Math.log(AXIS_MAX / AXIS_MIN);

    var SPECIES = [
      {
        id: "human", name: "Manusia", latin: "Homo sapiens", icon: "user",
        low: 20, high: 20000, rangeText: "20 Hz – 20 kHz",
        color: "#0891b2", soft: "rgba(6, 182, 212, 0.1)",
        gradient: "linear-gradient(90deg, #0891b2, #22d3ee)",
        tags: ["Audiosonik"],
        desc: "Telinga manusia paling peka pada frekuensi sekitar 1.000–4.000 Hz, wilayah yang penting untuk memahami percakapan. Musik, suara alam, dan sebagian besar bunyi sehari-hari berada di rentang audiosonik 20–20.000 Hz.",
        extra: "Batas pendengaran berubah menurut usia: kemampuan mendengar frekuensi tinggi perlahan menurun. Pada kondisi ideal dan pengujian khusus, manusia bahkan dapat merespons sekitar 12 Hz–28 kHz, meski bunyi di luar rentang normal itu tidak selalu terdengar jelas."
      },
      {
        id: "dog", name: "Anjing", latin: "Canis lupus familiaris", icon: "heart",
        low: 67, high: 45000, rangeText: "± 67 Hz – 45 kHz",
        color: "#d97706", soft: "rgba(245, 158, 11, 0.11)",
        gradient: "linear-gradient(90deg, #d97706, #fbbf24)",
        tags: ["Audiosonik", "Ultrasonik"],
        desc: "Anjing mendengar bunyi berfrekuensi lebih tinggi daripada manusia, termasuk sebagian wilayah ultrasonik. Kepekaan pada perbedaan nada dan bunyi bernada tinggi membantu komunikasi, kewaspadaan, serta respons terhadap panggilan atau peluit.",
        extra: "Rentang ini bervariasi menurut ras dan usia. Anjing ras kecil tertentu dapat mendengar hingga di atas 45 kHz, sedangkan batas atas pada anjing yang lebih tua dapat menurun. Angka 45 kHz adalah perkiraan umum, bukan patokan untuk semua anjing."
      },
      {
        id: "elephant", name: "Gajah", latin: "Loxodonta & Elephas", icon: "layers",
        low: 16, high: 12000, rangeText: "± 16 Hz – 12 kHz",
        color: "#6d28d9", soft: "rgba(124, 58, 237, 0.09)",
        gradient: "linear-gradient(90deg, #6d28d9, #a78bfa)",
        tags: ["Infrasonik", "Audiosonik"],
        desc: "Gajah berkomunikasi dengan gemuruh bernada rendah. Selain telinga, reseptor getaran di kaki dan belalai membantu mereka menangkap getaran tanah yang berkaitan dengan panggilan jarak jauh.",
        extra: "Gajah Afrika memakai infrasonik hingga sekitar 5 Hz dan dapat mendeteksi gemuruh tersebut dari jarak jauh. Rentang ± 16 Hz–12 kHz di sini adalah perkiraan umum untuk gajah; batas bawah dapat lebih rendah pada gajah Afrika dan bervariasi antarindividu."
      },
      {
        id: "bat", name: "Kelelawar", latin: "Ordo Chiroptera", icon: "compass",
        low: 1000, high: 200000, rangeText: "± 1 kHz – 200 kHz*",
        color: "#9333ea", soft: "rgba(147, 51, 234, 0.1)",
        gradient: "linear-gradient(90deg, #9333ea, #e879f9)",
        tags: ["Audiosonik", "Ultrasonik"],
        desc: "Kelelawar pemakan serangga memancarkan chirp ultrasonik lalu mendengarkan gemanya untuk menentukan jarak, arah, dan gerakan mangsa. Pendengaran mereka sangat terlatih pada frekuensi tinggi.",
        extra: "*Rentang antarspecies sangat lebar. Sebagian kelelawar dapat mendengar hingga sekitar 200 kHz, sementara frekuensi paling sensitif banyak spesies berada di sekitar 15–90 kHz. Tidak semua kelelawar memakai rentang yang sama."
      },
      {
        id: "dolphin", name: "Lumba-lumba", latin: "Tursiops truncatus", icon: "waves",
        low: 150, high: 150000, rangeText: "± 150 Hz – 150 kHz",
        color: "#0d9488", soft: "rgba(20, 184, 166, 0.1)",
        gradient: "linear-gradient(90deg, #0d9488, #2dd4bf)",
        tags: ["Audiosonik", "Ultrasonik"],
        desc: "Lumba-lumba hidung botol berkomunikasi dengan siulan dan klik berfrekuensi tinggi, serta memakai ekolokasi di air untuk mengenali lingkungan dan mangsa. Pendengarannya sangat baik di wilayah ultrasonik.",
        extra: "Rentang lumba-lumba hidung botol diperkirakan sekitar 150 Hz–150 kHz; sebagian sumber menyebut hingga ± 160 kHz. Di air, bunyi merambat jauh lebih cepat daripada di udara (± 1.500 m/s), sehingga gema ekologis dapat kembali dengan cepat."
      }
    ];

    /* Posisi 0–100% pada sumbu logaritmik 1 Hz–200 kHz */
    function pct(freq) {
      return clamp((Math.log(freq / AXIS_MIN) / LOG_SPAN) * 100, 0, 100);
    }

    function fmtMultiplier(ratio) {
      if (ratio >= 10) return fmtInt(ratio) + "×";
      return num(ratio, ratio < 1 ? 1 : 1) + "×";
    }

    function ratioSentence(low, high) {
      var lo = low / 20, hi = high / 20000;
      var topText, lowText;
      if (Math.abs(hi - 1) < 0.001) topText = "20 kHz (acuan)";
      else if (hi > 1) topText = "± " + fmtMultiplier(hi) + " lebih tinggi";
      else topText = "± " + fmtMultiplier(Math.round(hi * 100) / 100).replace("×", "×") + " batas manusia";
      if (Math.abs(lo - 1) < 0.001) lowText = "20 Hz (acuan)";
      else if (lo > 1) lowText = "± " + fmtMultiplier(lo) + " lebih tinggi";
      else lowText = fmtInt(low) + " Hz (lebih rendah)";
      return { top: topText, low: lowText };
    }

    function renderChart() {
      var html = "";
      /* zona frekuensi */
      html += '<div class="sf-zone-layer" aria-hidden="true">';
      html += '<div class="sf-zone sf-zone--infra" style="left:0%;width:' + pct(20).toFixed(2) + '%"></div>';
      html += '<div class="sf-zone sf-zone--audio" style="left:' + pct(20).toFixed(2) + '%;width:' + (pct(20000) - pct(20)).toFixed(2) + '%"></div>';
      html += '<div class="sf-zone sf-zone--ultra" style="left:' + pct(20000).toFixed(2) + '%;width:' + (100 - pct(20000)).toFixed(2) + '%"></div>';
      html += '<div class="sf-human-line" style="left:' + pct(20).toFixed(2) + '%"><em>20 Hz</em></div>';
      html += '<div class="sf-human-line sf-human-line--hi" style="left:' + pct(20000).toFixed(2) + '%"><em>20 kHz</em></div>';
      html += "</div>";

      /* baris spesies */
      html += '<div class="sf-rows" role="group" aria-label="Pilih makhluk untuk membandingkan pendengaran">';
      SPECIES.forEach(function (sp) {
        var left = pct(sp.low), width = pct(sp.high) - left;
        html += '<button class="sf-row" type="button" data-species="' + sp.id + '" aria-pressed="false" title="Lihat detail ' + sp.name + '">' +
          '<span class="sf-row-label"><b>' + sp.name + '</b><small>' + sp.rangeText + '</small></span>' +
          '<span class="sf-row-track"><span class="sf-bar" style="--l:' + left.toFixed(2) + '%;--w:' + width.toFixed(2) + '%;--g:' + sp.gradient + '"></span></span>' +
          "</button>";
      });
      html += "</div>";

      /* sumbu logaritmik */
      var ticks = [
        { f: 1, label: "1 Hz", cls: "is-first" },
        { f: 20, label: "20 Hz", cls: "" },
        { f: 1000, label: "1 kHz", cls: "" },
        { f: 20000, label: "20 kHz", cls: "sf-tick-sm" },
        { f: 200000, label: "200 kHz", cls: "is-last" }
      ];
      html += '<div class="sf-axis" aria-hidden="true">';
      ticks.forEach(function (t) {
        html += '<span class="' + t.cls + '" style="left:' + pct(t.f).toFixed(2) + '%">' + t.label + "</span>";
      });
      html += "</div>";

      plot.innerHTML = html;
    }

    function renderCard(sp) {
      var rel = ratioSentence(sp.low, sp.high);
      card.style.setProperty("--sp-color", sp.color);
      card.style.setProperty("--sp-soft", sp.soft);
      var tags = sp.tags.map(function (t) {
        var cls = t === "Infrasonik" ? "sf-tag--violet" : (t === "Ultrasonik" ? "sf-tag--amber" : "sf-tag--cyan");
        return '<span class="sf-tag ' + cls + '">' + t + "</span>";
      }).join("");
      card.innerHTML =
        '<div class="sf-sp-head">' +
          '<span class="sf-sp-icon" data-icon="' + sp.icon + '"></span>' +
          '<div class="sf-sp-title"><h3>' + sp.name + '</h3><span>' + sp.latin + "</span></div>" +
        "</div>" +
        '<div class="sf-sp-range">' + sp.rangeText + "</div>" +
        '<div class="sf-sp-tags">' + tags + "</div>" +
        '<div class="sf-sp-block"><h4>Cara mendengar &amp; memakai bunyi</h4><p>' + sp.desc + "</p></div>" +
        '<div class="sf-sp-block"><h4>Yang perlu diketahui</h4><p>' + sp.extra + "</p></div>" +
        '<div class="sf-sp-compare">' +
          '<div class="sf-sp-stat"><span>Batas atas</span><strong>' + rel.top + "</strong></div>" +
          '<div class="sf-sp-stat"><span>Batas bawah</span><strong>' + rel.low + "</strong></div>" +
        "</div>";
      if (window.RF) window.RF.initIcons(card);
    }

    function select(id, isUser) {
      var sp = SPECIES.filter(function (s) { return s.id === id; })[0];
      if (!sp) return;
      $$(".sf-row", plot).forEach(function (row) {
        var active = row.getAttribute("data-species") === id;
        row.classList.toggle("is-active", active);
        row.setAttribute("aria-pressed", String(active));
      });
      renderCard(sp);
      if (isUser) markDone("hearing-comparison");
    }

    renderChart();
    $$(".sf-row", plot).forEach(function (row) {
      row.addEventListener("click", function () {
        select(row.getAttribute("data-species"), true);
      });
    });
    select("human", false);

    return {
      activate: function () {
        var active = plot.querySelector(".sf-row.is-active");
        select(active ? active.getAttribute("data-species") : "human", false);
      }
    };
  }

  /* ==========================================================================
     EKSPERIMEN 06 — FREQUENCY MISSION (KUIS)
     ========================================================================== */
  function initFrequencyMission() {
    var root = $("#sfQuiz");
    if (!root) return null;

    var els = {
      counter: $("#sfQuizCounter"), score: $("#sfQuizScore"), bar: $("#sfQuizBar"), dots: $("#sfQuizDots"),
      card: $("#sfQuizCard"), tag: $("#sfQuizTag"), question: $("#sfQuizQuestion"), context: $("#sfQuizContext"),
      options: $("#sfQuizOptions"), feedback: $("#sfQuizFeedback"), fbIcon: $("#sfQuizFbIcon"),
      fbTitle: $("#sfQuizFbTitle"), fbText: $("#sfQuizFbText"), next: $("#sfQuizNext"), hint: $("#sfQuizHint"),
      result: $("#sfQuizResult"), resultBadge: $("#sfQuizResultBadge"), resultScore: $("#sfQuizResultScore"),
      resultPercent: $("#sfQuizResultPercent"), resultTitle: $("#sfQuizResultTitle"), resultText: $("#sfQuizResultText"),
      review: $("#sfQuizReview"), repeat: $("#sfQuizRepeat")
    };

    var LETTERS = ["A", "B", "C", "D"];

    var QUESTIONS = [
      {
        tag: "Kategori frekuensi",
        q: "Bunyi dengan frekuensi 10 Hz termasuk ke dalam kategori apa?",
        context: "Ingat batas audiosonik: 20 Hz sampai 20.000 Hz.",
        options: ["Audiosonik", "Infrasonik", "Ultrasonik", "Bukan gelombang bunyi"],
        answer: 1,
        explain: "10 Hz berada di bawah batas audiosonik 20 Hz, sehingga termasuk <strong>infrasonik</strong>. Infrasonik mencakup semua frekuensi bunyi di bawah 20 Hz."
      },
      {
        tag: "Periode gelombang",
        q: "Berapa periode gelombang bunyi yang berfrekuensi 1.000 Hz?",
        context: "Gunakan hubungan antara periode dan frekuensi: T = 1/f.",
        options: ["0,001 ms", "0,1 ms", "1 ms", "1.000 ms"],
        answer: 2,
        explain: "T = 1/f = 1 ÷ 1.000 Hz = 0,001 s. Karena 1 s = 1.000 ms, maka T = <strong>1 ms</strong>. Semakin tinggi frekuensi, semakin pendek periodenya."
      },
      {
        tag: "Ekolokasi kelelawar",
        q: "Mengapa kelelawar memanfaatkan gelombang ultrasonik untuk ekolokasi?",
        context: "Hubungkan frekuensi tinggi dengan panjang gelombang dan kemampuan membedakan objek.",
        options: [
          "Karena bunyi ultrasonik tidak dapat dipantulkan oleh benda",
          "Karena panjang gelombangnya pendek sehingga mampu “meraba” objek kecil",
          "Karena bunyi ultrasonik merambat lebih cepat daripada bunyi audiosonik",
          "Karena telinga manusia lebih peka terhadap bunyi ultrasonik"
        ],
        answer: 1,
        explain: "Frekuensi tinggi menghasilkan panjang gelombang pendek (λ = v/f). Gelombang pendek memberi resolusi spasial lebih halus sehingga gema dari serangga kecil dapat dibedakan. Di udara yang sama, kecepatan semua bunyi tetap sekitar 343 m/s."
      },
      {
        tag: "Hitung jarak dari gema",
        q: "Sensor ultrasonik menerima gema setelah 20 ms. Jika v = 343 m/s, berapa jarak sensor ke benda pemantul?",
        context: "Waktu 20 ms = 0,02 s. Jangan lupa bahwa gelombang menempuh jarak pergi-pulang.",
        options: ["3,43 m", "6,86 m", "1,72 m", "17,15 m"],
        answer: 0,
        explain: "s = (v × t) ÷ 2 = (343 × 0,02) ÷ 2 = 6,86 ÷ 2 = <strong>3,43 m</strong>. Angka 6,86 m adalah jarak total pergi-pulang; jarak satu arahnya harus dibagi dua."
      },
      {
        tag: "Batas pendengaran manusia",
        q: "Mengapa manusia normal tidak dapat mendengar bunyi infrasonik?",
        context: "Pikirkan hubungan antara frekuensi bunyi dan batas pendengaran telinga manusia.",
        options: [
          "Karena bunyi infrasonik tidak dapat merambat di udara",
          "Karena frekuensinya berada di bawah batas pendengaran manusia, sekitar 20 Hz",
          "Karena infrasonik selalu berupa gelombang seismik di dalam bumi",
          "Karena amplitudo bunyi infrasonik selalu nol"
        ],
        answer: 1,
        explain: "Telinga manusia normalnya merespons sekitar 20–20.000 Hz. Getaran di bawah 20 Hz terlalu lambat untuk menggetarkan koklea secara efektif. Infrasonik tetap dapat merambat di udara dan dapat dideteksi dengan mikrobarometer; gelombang seismik adalah gelombang mekanik yang berbeda."
      },
      {
        tag: "Perbandingan hewan",
        q: "Hewan berikut yang memanfaatkan infrasonik untuk komunikasi jarak jauh adalah…",
        context: "Ingat ilustrasi dua gajah di savana pada eksperimen Infrasound Explorer.",
        options: ["Gajah", "Kelelawar", "Lumba-lumba", "Manusia"],
        answer: 0,
        explain: "<strong>Gajah</strong> memakai gemuruh infrasonik berfrekuensi sangat rendah untuk berkomunikasi jarak jauh. Kelelawar dan lumba-lumba justru banyak memanfaatkan ultrasonik untuk ekolokasi."
      }
    ];

    var state = { idx: 0, answers: [], locked: false, finished: false };

    function scoreCount() {
      return state.answers.reduce(function (acc, a) { return acc + (a && a.correct ? 1 : 0); }, 0);
    }

    function setNextButton(label) {
      els.next.innerHTML = label + ' <span data-icon="arrow-right"></span>';
      if (window.RF) window.RF.initIcons(els.next);
    }

    function buildDots() {
      var html = "";
      for (var i = 0; i < QUESTIONS.length; i++) html += '<span class="sf-quiz-dot"></span>';
      els.dots.innerHTML = html;
    }

    function refreshHeader() {
      var answered = state.answers.filter(function (a) { return !!a; }).length;
      els.counter.textContent = state.finished ? "Selesai · " + QUESTIONS.length + " soal" : "Soal " + (state.idx + 1) + " dari " + QUESTIONS.length;
      els.score.textContent = "Skor " + scoreCount();
      els.bar.style.width = ((answered / QUESTIONS.length) * 100).toFixed(1) + "%";
      var dots = $$(".sf-quiz-dot", els.dots);
      dots.forEach(function (dot, i) {
        dot.classList.remove("is-correct", "is-wrong", "is-current");
        if (state.answers[i]) dot.classList.add(state.answers[i].correct ? "is-correct" : "is-wrong");
        else if (i === state.idx && !state.finished) dot.classList.add("is-current");
      });
    }

    function renderQuestion() {
      var q = QUESTIONS[state.idx];
      state.locked = false;
      els.card.hidden = false;
      els.result.hidden = true;
      els.feedback.hidden = true;
      els.feedback.classList.remove("is-correct", "is-wrong");
      els.next.hidden = true;
      setNextButton("Soal Berikutnya");
      els.hint.hidden = false;
      els.tag.textContent = q.tag;
      els.question.textContent = q.q;
      if (q.context) {
        els.context.hidden = false;
        els.context.textContent = q.context;
      } else {
        els.context.hidden = true;
        els.context.textContent = "";
      }

      var html = "";
      q.options.forEach(function (opt, i) {
        html += '<button class="sf-option" type="button" data-opt="' + i + '">' +
          '<span class="sf-option-key">' + LETTERS[i] + "</span>" +
          '<span class="sf-option-text">' + opt + "</span></button>";
      });
      els.options.innerHTML = html;
      $$(".sf-option", els.options).forEach(function (btn) {
        btn.addEventListener("click", function () { choose(parseInt(btn.getAttribute("data-opt"), 10)); });
      });
      refreshHeader();
    }

    function choose(optIndex) {
      if (state.locked || state.finished) return;
      var q = QUESTIONS[state.idx];
      if (optIndex < 0 || optIndex >= q.options.length) return;
      state.locked = true;
      var correct = optIndex === q.answer;
      state.answers[state.idx] = { selected: optIndex, correct: correct };

      $$(".sf-option", els.options).forEach(function (btn, i) {
        btn.disabled = true;
        if (i === q.answer) btn.classList.add("is-correct");
        else if (i === optIndex) btn.classList.add("is-wrong");
        else btn.classList.add("is-dim");
      });

      els.feedback.hidden = false;
      els.feedback.classList.remove("is-correct", "is-wrong");
      els.feedback.classList.add(correct ? "is-correct" : "is-wrong");
      els.fbIcon.innerHTML = '<span data-icon="' + (correct ? "check-circle" : "x") + '"></span>';
      if (window.RF) window.RF.initIcons(els.fbIcon);
      els.fbTitle.textContent = correct ? "Tepat sekali!" : "Belum tepat";
      els.fbText.innerHTML = (correct ? "" : "<strong>Jawaban benar: " + LETTERS[q.answer] + ".</strong> ") + q.explain;

      els.hint.hidden = true;
      var isLast = state.idx === QUESTIONS.length - 1;
      setNextButton(isLast ? "Lihat Hasil" : "Soal Berikutnya");
      els.next.hidden = false;
      refreshHeader();
      try { els.next.focus({ preventScroll: true }); } catch (err) { els.next.focus(); }
    }

    function next() {
      if (!state.locked || state.finished) return;
      if (state.idx === QUESTIONS.length - 1) {
        showResult();
        return;
      }
      state.idx += 1;
      renderQuestion();
      var first = $(".sf-option", els.options);
      if (first) {
        try { first.focus({ preventScroll: true }); } catch (err) { first.focus(); }
      }
    }

    function showResult() {
      state.finished = true;
      state.locked = false;
      var total = QUESTIONS.length;
      var score = scoreCount();
      var pct = Math.round((score / total) * 100);
      els.card.hidden = true;
      els.result.hidden = false;

      els.resultBadge.textContent = score === total ? "Sempurna · Misi selesai" : "Misi selesai";
      els.resultScore.textContent = String(score);
      els.resultPercent.textContent = pct + "% benar · " + score + " dari " + total + " soal";
      var title, text;
      if (score === total) {
        title = "Luar biasa! Semua jawaban tepat.";
        text = "Kamu memahami kategori frekuensi, hubungan T = 1/f, prinsip gema s = v × t / 2, serta cara kelelawar dan gajah memanfaatkan bunyi.";
      } else if (score >= 4) {
        title = "Kerja bagus! Pemahamanmu sudah kuat.";
        text = "Tinjau kembali pembahasan soal yang terlewat, lalu coba eksperimen terkait untuk memperdalam konsepnya.";
      } else if (score >= 2) {
        title = "Terus eksplorasi, kamu hampir sampai.";
        text = "Buka lagi Frequency Explorer, Ultrasonic Echo, dan Infrasound Explorer untuk melihat langsung bagaimana frekuensi dan waktu pantul memengaruhi hasil.";
      } else {
        title = "Tidak masalah — ayo coba lagi!";
        text = "Kunjungi kembali eksperimen di Sound Studio, amati gelombang dan waktu gema, lalu ulangi tantangan ini. Setiap percobaan membantumu lebih paham.";
      }
      els.resultTitle.textContent = title;
      els.resultText.textContent = text;

      var review = "";
      QUESTIONS.forEach(function (q, i) {
        var ans = state.answers[i];
        var ok = ans && ans.correct;
        var chosen = ans ? LETTERS[ans.selected] + ". " + q.options[ans.selected] : "Tidak dijawab";
        review += '<div class="sf-review-row' + (ok ? "" : " is-wrong") + '">' +
          '<span class="sf-review-mark"><span data-icon="' + (ok ? "check" : "x") + '"></span></span>' +
          "<span><b>Soal " + (i + 1) + ":</b> " + (ok
            ? "Jawabanmu " + chosen + " — sudah benar."
            : "Jawabanmu " + chosen + " — belum tepat. Jawaban benar: <b>" + LETTERS[q.answer] + ". " + q.options[q.answer] + "</b>.") +
          "</span></div>";
      });
      els.review.innerHTML = review;
      if (window.RF) window.RF.initIcons(els.review);

      refreshHeader();
      markDone("frequency-mission");
      try { els.repeat.focus({ preventScroll: true }); } catch (err) { els.repeat.focus(); }
    }

    function restart() {
      state.idx = 0;
      state.answers = [];
      state.locked = false;
      state.finished = false;
      els.feedback.hidden = true;
      els.next.hidden = true;
      renderQuestion();
      var first = $(".sf-option", els.options);
      if (first) {
        try { first.focus({ preventScroll: true }); } catch (err) { first.focus(); }
      }
    }

    els.next.addEventListener("click", next);
    els.repeat.addEventListener("click", restart);

    buildDots();
    renderQuestion();

    return {
      activate: function () {
        if (!state.finished) refreshHeader();
      },
      reset: restart
    };
  }

  /* ==========================================================================
     PROGRES, ROUTER HASH, DAN INISIALISASI
     ========================================================================== */
  var modules = {};
  var completed = loadProgress();
  var pendingFreq = null;
  var currentPanel = null;
  var isLabView = false;
  var rafStarted = false;
  var lastTs = 0;

  function loadProgress() {
    var out = {};
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          LAB.forEach(function (id) { if (parsed[id]) out[id] = true; });
        }
      }
    } catch (err) { /* localStorage tidak tersedia */ }
    return out;
  }

  function saveProgress() {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(completed)); } catch (err) { /* abaikan */ }
  }

  function syncProgressUI() {
    var coreDone = CORE.filter(function (id) { return !!completed[id]; }).length;
    var allCore = coreDone === CORE.length;

    var progressText = $("#sfProgressText");
    if (progressText) {
      progressText.textContent = allCore
        ? "Semua " + CORE.length + " eksperimen inti selesai"
        : coreDone + " dari " + CORE.length + " eksperimen selesai";
      progressText.classList.toggle("is-all", allCore);
    }

    var dots = $("#sfProgressDots");
    if (dots) {
      dots.innerHTML = CORE.map(function (id) {
        return '<span class="sf-progress-dot' + (completed[id] ? " is-done" : "") + '"></span>';
      }).join("");
    }

    $$(".sf-tab[data-sf-tab]").forEach(function (tab) {
      var done = !!completed[tab.getAttribute("data-sf-tab")];
      tab.classList.toggle("is-done", done);
      tab.setAttribute("title", done ? "Eksperimen sudah dicoba" : "");
    });

    $$("[data-preview-id]").forEach(function (card) {
      card.classList.toggle("is-done", !!completed[card.getAttribute("data-preview-id")]);
    });

    var quizNote = $("#sfQuizProgressNote");
    if (quizNote) {
      quizNote.textContent = "Progres eksperimen " + coreDone + "/" + CORE.length;
    }
  }

  function markDone(id) {
    if (LAB.indexOf(id) === -1) return;
    if (completed[id]) return;
    completed[id] = true;
    saveProgress();
    syncProgressUI();
  }

  function panelTopOffset(element) {
    var header = $(".site-header");
    var offset = header ? header.offsetHeight + 4 : 0;
    var y = element.getBoundingClientRect().top + (window.pageYOffset || document.documentElement.scrollTop || 0) - offset;
    return Math.max(0, y);
  }

  function showLab(id, scroll) {
    var landing = $("#sfLanding");
    var lab = $("#sfLab");
    if (!landing || !lab || LAB.indexOf(id) === -1) return;

    if (currentPanel && currentPanel !== id && modules[currentPanel] && modules[currentPanel].leave) {
      modules[currentPanel].leave();
    }
    isLabView = true;
    currentPanel = id;

    landing.hidden = true;
    landing.classList.remove("is-active");
    lab.hidden = false;
    lab.classList.add("is-active");

    $$(".sf-panel[data-panel]").forEach(function (panel) {
      var active = panel.getAttribute("data-panel") === id;
      panel.hidden = !active;
      panel.classList.toggle("is-active", active);
    });
    $$(".sf-tab[data-sf-tab]").forEach(function (tab) {
      var active = tab.getAttribute("data-sf-tab") === id;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    });

    var mod = modules[id];
    if (mod && mod.activate) mod.activate();

    if (id === "frequency-explorer" && pendingFreq !== null && modules["frequency-explorer"] && modules["frequency-explorer"].setFreq) {
      modules["frequency-explorer"].setFreq(pendingFreq);
    }
    pendingFreq = null;

    if (scroll) {
      window.scrollTo(0, panelTopOffset(lab));
    }
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(function () {
        if (isLabView && currentPanel === id && modules[id] && modules[id].resize) modules[id].resize();
      }).catch(function () { /* abaikan */ });
    }
  }

  function showLanding(hash, scroll) {
    if (currentPanel && modules[currentPanel] && modules[currentPanel].leave) modules[currentPanel].leave();
    isLabView = false;
    currentPanel = null;

    var landing = $("#sfLanding");
    var lab = $("#sfLab");
    if (lab) {
      lab.hidden = true;
      lab.classList.remove("is-active");
    }
    if (landing) {
      landing.hidden = false;
      landing.classList.add("is-active");
    }

    var target = null;
    if (hash) {
      try { target = document.getElementById(hash); } catch (err) { target = null; }
      if (target && (!landing || !landing.contains(target))) target = null;
    }
    if (target) {
      if (scroll) window.scrollTo(0, panelTopOffset(target));
    } else if (scroll && (hash === "beranda" || hash === "" || hash === "sound-studio")) {
      window.scrollTo(0, 0);
    }
  }

  function routeFromHash(scroll) {
    var raw = (window.location.hash || "").replace(/^#/, "");
    var hash = raw.toLowerCase();
    if (LAB.indexOf(hash) !== -1) {
      showLab(hash, scroll !== false);
    } else {
      showLanding(raw, scroll !== false);
    }
  }

  function initRouter() {
    var tabs = $$(".sf-tab[data-sf-tab]");

    tabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () {
        var id = tab.getAttribute("data-sf-tab");
        if (window.location.hash === "#" + id) showLab(id, true);
        else window.location.hash = id;
      });
      tab.addEventListener("keydown", function (e) {
        var nextIndex = null;
        if (e.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
        else if (e.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") nextIndex = 0;
        else if (e.key === "End") nextIndex = tabs.length - 1;
        if (nextIndex === null) return;
        e.preventDefault();
        var nextTab = tabs[nextIndex];
        nextTab.focus();
        var id = nextTab.getAttribute("data-sf-tab");
        if (window.location.hash === "#" + id) showLab(id, true);
        else window.location.hash = id;
      });
    });

    $$("a[data-preset-hz]").forEach(function (link) {
      link.addEventListener("click", function () {
        var f = parseFloat(link.getAttribute("data-preset-hz"));
        if (isFinite(f)) pendingFreq = f;
      });
    });

    $$(".sf-exp-card[href^='#'], .sf-cat-card[href^='#']").forEach(function (link) {
      link.addEventListener("click", function () {
        var id = link.getAttribute("href").replace(/^#/, "");
        if (LAB.indexOf(id) !== -1 && window.location.hash === "#" + id) showLab(id, true);
      });
    });

    window.addEventListener("hashchange", function () { routeFromHash(true); });
    window.addEventListener("popstate", function () { routeFromHash(true); });
    window.addEventListener("resize", function () {
      if (isLabView && currentPanel && modules[currentPanel] && modules[currentPanel].resize) {
        modules[currentPanel].resize();
      }
    });
    window.addEventListener("orientationchange", function () {
      if (isLabView && currentPanel && modules[currentPanel] && modules[currentPanel].resize) {
        modules[currentPanel].resize();
      }
    });
  }

  function startLoop() {
    if (rafStarted) return;
    rafStarted = true;
    function tick(ts) {
      window.requestAnimationFrame(tick);
      if (document.hidden) { lastTs = ts; return; }
      var dt = lastTs ? Math.min(0.05, Math.max(0, (ts - lastTs) / 1000)) : 0;
      lastTs = ts;
      if (!isLabView || !currentPanel) return;
      var mod = modules[currentPanel];
      if (mod && mod.frame) mod.frame(ts, dt);
    }
    window.requestAnimationFrame(tick);
  }

  function initSoundLab() {
    initDecorativeWaves();
    modules["frequency-explorer"] = initFrequencyExplorer();
    modules["ultrasonic-echo"] = initUltrasonicEcho();
    modules["bat-echolocation"] = initBatEcholocation();
    modules["infrasound-explorer"] = initInfrasoundExplorer();
    modules["audiosonic-explorer"] = initAudiosonicExplorer();
    modules["hearing-comparison"] = initHearingComparison();
    modules["frequency-comparison"] = initFrequencyComparison();
    modules["frequency-mission"] = initFrequencyMission();

    syncProgressUI();
    initRouter();
    routeFromHash(false);
    if (isLabView) {
      /* deep link: pastikan kanvas sudah terukur dan halaman berada di panel lab */
      var lab = $("#sfLab");
      if (lab) window.scrollTo(0, panelTopOffset(lab));
    }
    startLoop();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSoundLab);
  } else {
    initSoundLab();
  }
})();
