/* ==========================================================================
   Ruang Fisika - Sound Studio
   Laboratorium audio digital: Live Sound, Sound Library, Sound Generator,
   Live Analysis, Compare Sound, Sound Challenge.
   Semua visualisasi dan angka berasal dari Web Audio API (audio nyata).
   ========================================================================== */
(function () {
  "use strict";

  var RF = window.RF || null;

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }

  function initIcons(root) { if (RF && RF.initIcons) RF.initIcons(root || document); }

  /* Angka gaya Indonesia: 1.234,5 */
  function fmt(v, decimals) {
    if (v === null || v === undefined || !isFinite(v)) return "—";
    var d = decimals === undefined ? 2 : decimals;
    var s = Math.abs(v).toFixed(d);
    var parts = s.split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    var out = parts[0] + (parts[1] ? "," + parts[1] : "");
    return (v < 0 ? "-" : "") + out;
  }

  function fmtHz(f) {
    if (f === null || f === undefined || !isFinite(f)) return "—";
    if (f >= 1000) return fmt(f / 1000, f >= 10000 ? 1 : 2) + " kHz";
    return fmt(f, f < 100 ? 1 : 0) + " Hz";
  }

  function fmtTime(sec) {
    if (sec === null || sec === undefined || !isFinite(sec)) return "0:00";
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function updateRangeFill(input) {
    if (!input) return;
    var min = parseFloat(input.min || "0");
    var max = parseFloat(input.max || "100");
    var v = parseFloat(input.value || "0");
    var pct = max > min ? ((v - min) / (max - min)) * 100 : 0;
    input.style.setProperty("--fill", pct.toFixed(2) + "%");
  }

  /* ==========================================================================
     AUDIO ENGINE
     ========================================================================== */
  var AudioCtxClass = window.AudioContext || window.webkitAudioContext;
  var engine = { ctx: null, master: null };

  function webAudioSupported() { return !!AudioCtxClass; }

  function ensureAudio() {
    if (!AudioCtxClass) return null;
    if (!engine.ctx) {
      try {
        engine.ctx = new AudioCtxClass();
        engine.master = engine.ctx.createGain();
        engine.master.gain.value = 0.85;
        engine.master.connect(engine.ctx.destination);
      } catch (err) {
        engine.ctx = null;
        return null;
      }
    }
    if (engine.ctx.state === "suspended") {
      var p = engine.ctx.resume();
      if (p && p.catch) p.catch(function () {});
    }
    return engine.ctx;
  }

  function sampleRate() { return engine.ctx ? engine.ctx.sampleRate : 44100; }

  function makeAnalyser(fft) {
    var ctx = ensureAudio();
    if (!ctx) return null;
    var an = ctx.createAnalyser();
    an.fftSize = fft || 4096;
    an.smoothingTimeConstant = 0.55;
    return an;
  }

  function timeData(analyser) {
    var arr = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(arr);
    return arr;
  }

  function freqData(analyser) {
    var arr = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(arr);
    return arr;
  }

  function peakOf(arr) {
    var p = 0;
    for (var i = 0; i < arr.length; i++) { var v = Math.abs(arr[i]); if (v > p) p = v; }
    return p;
  }

  function rmsOf(arr) {
    var s = 0;
    for (var i = 0; i < arr.length; i++) s += arr[i] * arr[i];
    return Math.sqrt(s / Math.max(1, arr.length));
  }

  /* Puncak spektrum dengan interpolasi parabolik. */
  function dominantPeak(fd, sr, fftSize) {
    var best = -Infinity, idx = -1, i;
    for (i = 2; i < fd.length - 1; i++) {
      if (fd[i] > best) { best = fd[i]; idx = i; }
    }
    if (idx < 1 || !isFinite(best) || best < -92) return null;
    var a = fd[idx - 1], b = fd[idx], c = fd[idx + 1];
    var denom = a - 2 * b + c;
    var delta = denom ? 0.5 * (a - c) / denom : 0;
    if (!isFinite(delta) || Math.abs(delta) > 0.5) delta = 0;
    var binHz = sr / fftSize;
    var f = (idx + delta) * binHz;
    if (f < 30) return null;
    var sum = 0, n = 0;
    for (i = 2; i < fd.length; i++) { sum += Math.max(fd[i], -120); n++; }
    var mean = n ? sum / n : -120;
    return { freq: f, db: b, prominence: b - mean };
  }

  /* Seberapa periodik sinyal (dari kestabilan jarak zero-crossing naik). */
  function periodicScore(td) {
    var crossings = [], i;
    for (i = 1; i < td.length; i++) {
      if (td[i - 1] < 0 && td[i] >= 0) crossings.push(i);
    }
    if (crossings.length < 5) return 0;
    var intervals = [];
    for (var k = 1; k < crossings.length; k++) intervals.push(crossings[k] - crossings[k - 1]);
    var mean = 0;
    for (k = 0; k < intervals.length; k++) mean += intervals[k];
    mean /= intervals.length;
    if (mean <= 0) return 0;
    var vari = 0;
    for (k = 0; k < intervals.length; k++) { var d = intervals[k] - mean; vari += d * d; }
    var std = Math.sqrt(vari / intervals.length);
    return clamp(1 - std / mean, 0, 1);
  }

  function classifyShape(td, rms, peak) {
    if (rms < 0.0025) return "Hening";
    var crest = peak / Math.max(rms, 1e-6);
    if (crest < 1.22) return "Kotak";
    if (crest < 1.55) return "Sinusoidal";
    if (crest < 1.92) return "Segitiga / gigi";
    return "Kompleks";
  }

  /* ==========================================================================
     FFT UNTUK BUFFER OFFLINE (compare & challenge)
     ========================================================================== */
  function nextPow2(n) { var p = 1; while (p < n) p <<= 1; return p; }

  function fftRadix2(re, im) {
    var n = re.length, i, j, bit, t, len, k;
    for (i = 1, j = 0; i < n; i++) {
      bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }
    for (len = 2; len <= n; len <<= 1) {
      var ang = -2 * Math.PI / len;
      var wRe = Math.cos(ang), wIm = Math.sin(ang);
      for (i = 0; i < n; i += len) {
        var curRe = 1, curIm = 0;
        for (k = 0; k < len / 2; k++) {
          var uRe = re[i + k], uIm = im[i + k];
          var vRe = re[i + k + len / 2] * curRe - im[i + k + len / 2] * curIm;
          var vIm = re[i + k + len / 2] * curIm + im[i + k + len / 2] * curRe;
          re[i + k] = uRe + vRe; im[i + k] = uIm + vIm;
          re[i + k + len / 2] = uRe - vRe; im[i + k + len / 2] = uIm - vIm;
          var nRe = curRe * wRe - curIm * wIm;
          curIm = curRe * wIm + curIm * wRe;
          curRe = nRe;
        }
      }
    }
  }

  /* Analisis satu AudioBuffer: puncak spektrum, RMS, bentuk. */
  function analyzeBuffer(buffer) {
    var data = buffer.getChannelData(0);
    var sr = buffer.sampleRate;
    var N = Math.min(8192, nextPow2(data.length));
    if (N < 256) return { freq: null, rms: 0, peak: 0, h3: null, duration: buffer.duration };

    /* jendela paling keras */
    var bestOff = 0, bestE = -1;
    var step = Math.max(1, Math.floor(N / 4));
    for (var off = 0; off + N <= data.length; off += step) {
      var e = 0;
      for (var i = 0; i < N; i += 16) e += data[off + i] * data[off + i];
      if (e > bestE) { bestE = e; bestOff = off; }
    }

    var re = new Float64Array(N), im = new Float64Array(N);
    var sumSq = 0, peak = 0;
    for (i = 0; i < N; i++) {
      var v = data[bestOff + i] || 0;
      sumSq += v * v;
      if (Math.abs(v) > peak) peak = Math.abs(v);
      var win = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
      re[i] = v * win;
    }
    fftRadix2(re, im);

    var half = N / 2;
    var mag = new Float64Array(half);
    for (i = 0; i < half; i++) mag[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]);

    var binHz = sr / N;
    var minBin = Math.max(1, Math.ceil(30 / binHz));
    var bestI = -1, bestM = -1;
    for (i = minBin; i < half - 1; i++) {
      if (mag[i] > bestM) { bestM = mag[i]; bestI = i; }
    }
    var freq = null;
    if (bestI > 0 && bestM > 0) {
      var a = mag[bestI - 1], b = mag[bestI], c = mag[bestI + 1];
      var denom = a - 2 * b + c;
      var delta = denom ? 0.5 * (a - c) / denom : 0;
      if (!isFinite(delta) || Math.abs(delta) > 0.5) delta = 0;
      freq = (bestI + delta) * binHz;
    }

    function bandEnergy(f) {
      var bin = Math.round(f / binHz), sum = 0, cnt = 0;
      for (var k = Math.max(1, bin - 2); k <= Math.min(half - 1, bin + 2); k++) { sum += mag[k] * mag[k]; cnt++; }
      return cnt ? sum / cnt : 0;
    }
    var h3 = null;
    if (freq) {
      var e1 = bandEnergy(freq), e3 = bandEnergy(3 * freq);
      h3 = e1 > 0 ? Math.sqrt(e3 / e1) : 0;
    }

    var full = 0, count = 0;
    for (i = 0; i < data.length; i += 4) { full += data[i] * data[i]; count++; }
    var fullRms = Math.sqrt(full / Math.max(1, count));

    var winRms = Math.sqrt(sumSq / N);
    return {
      freq: freq,
      rms: fullRms,
      peak: peak,
      h3: h3,
      duration: buffer.duration,
      sampleRate: sr,
      fftSize: N,
      spectrum: mag,
      periodic: periodicScore(data.subarray(bestOff, bestOff + N)) > 0.62,
      shape: classifyShape(data.subarray(bestOff, bestOff + N), winRms, peak)
    };
  }

  /* ==========================================================================
     CANVAS
     ========================================================================== */
  function CanvasView(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.w = 0;
    this.h = 0;
    this.resize();
  }

  CanvasView.prototype.resize = function () {
    if (!this.canvas) return;
    var rect = this.canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(rect.width));
    var h = Math.max(1, Math.round(rect.height));
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  var canvasViews = [];
  function view(canvas) {
    if (!canvas) return null;
    var v = new CanvasView(canvas);
    canvasViews.push(v);
    return v;
  }

  function drawBackdrop(ctx, w, h) {
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#07182b");
    g.addColorStop(0.72, "#081426");
    g.addColorStop(1, "#040b15");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(148,163,184,.06)";
    ctx.lineWidth = 1;
    for (var x = 0; x < w; x += 36) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (var y = 0; y < h; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  }

  function drawWave(ctx, w, h, td, color, opts) {
    opts = opts || {};
    var pad = opts.pad === undefined ? 10 : opts.pad;
    var cy = h / 2;
    var amp = (h / 2 - pad);
    ctx.save();
    ctx.strokeStyle = "rgba(148,163,184,.22)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();

    if (!td) {
      ctx.strokeStyle = "rgba(148,163,184,.35)";
      ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    ctx.beginPath();
    var n = td.length;
    for (var i = 0; i < n; i++) {
      var x = (i / (n - 1)) * w;
      var y = cy - clamp(td[i], -1, 1) * amp;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = opts.lineWidth || 1.8;
    ctx.lineJoin = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  var SPEC_FMIN = 20, SPEC_FMAX = 20000;
  var SPEC_TICKS = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];

  function specTickLabel(f) {
    if (f >= 1000) return (f / 1000) + "k";
    return String(f);
  }

  function drawSpectrum(ctx, w, h, fd, sr, fftSize, color) {
    ctx.save();
    var padB = 16, padT = 8;
    var plotH = h - padB - padT;
    var fmax = Math.min(SPEC_FMAX, sr / 2);
    var logMin = Math.log(SPEC_FMIN), logSpan = Math.log(fmax) - logMin;

    ctx.strokeStyle = "rgba(148,163,184,.12)";
    ctx.lineWidth = 1;
    SPEC_TICKS.forEach(function (f) {
      if (f > fmax) return;
      var x = ((Math.log(f) - logMin) / logSpan) * w;
      ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + plotH); ctx.stroke();
      ctx.fillStyle = "rgba(148,163,184,.72)";
      ctx.font = '9px "JetBrains Mono", monospace';
      ctx.textAlign = f === SPEC_FMIN ? "left" : "center";
      ctx.fillText(specTickLabel(f), clamp(x, 10, w - 12), h - 4);
    });

    if (!fd) {
      ctx.strokeStyle = "rgba(148,163,184,.35)";
      ctx.setLineDash([4, 6]);
      ctx.beginPath(); ctx.moveTo(0, padT + plotH); ctx.lineTo(w, padT + plotH); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    var binHz = sr / fftSize;
    var grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
    grad.addColorStop(0, color);
    grad.addColorStop(1, "rgba(15,23,42,0)");

    ctx.beginPath();
    ctx.moveTo(0, padT + plotH);
    var started = false;
    for (var x = 0; x <= w; x += 1) {
      var f = Math.exp(logMin + (x / w) * logSpan);
      var bin = f / binHz;
      var i0 = Math.floor(bin), frac = bin - i0;
      var db = -120;
      if (i0 + 1 < fd.length) db = fd[i0] * (1 - frac) + fd[i0 + 1] * frac;
      var norm = clamp((db + 100) / 80, 0, 1);
      var y = padT + plotH - norm * plotH;
      if (!started) { ctx.lineTo(x, y); started = true; } else ctx.lineTo(x, y);
    }
    ctx.lineTo(w, padT + plotH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.beginPath();
    for (x = 0; x <= w; x += 1) {
      f = Math.exp(logMin + (x / w) * logSpan);
      bin = f / binHz;
      i0 = Math.floor(bin); frac = bin - i0;
      db = -120;
      if (i0 + 1 < fd.length) db = fd[i0] * (1 - frac) + fd[i0 + 1] * frac;
      norm = clamp((db + 100) / 80, 0, 1);
      y = padT + plotH - norm * plotH;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  /* ==========================================================================
     SOUND GENERATOR
     ========================================================================== */
  var gen = {
    running: false, freq: 440, amp: 60, wave: "sine", vol: 45,
    osc: null, ampGain: null, volGain: null, analyser: null
  };

  var GEN_WAVE_NAMES = { sine: "Sine Wave", square: "Square Wave", triangle: "Triangle Wave" };

  function genAmpValue() { return (gen.amp / 100) * 0.3; }
  function genVolValue() { return (gen.vol / 100) * 0.9; }

  function genStart() {
    var ctx = ensureAudio();
    if (!ctx) { setMsg("sgStatus", "Browser ini tidak mendukung Web Audio API.", true); return; }
    libraryStop();
    genStop(true);
    var osc = ctx.createOscillator();
    var ampG = ctx.createGain();
    var volG = ctx.createGain();
    var an = ctx.createAnalyser();
    an.fftSize = 4096;
    an.smoothingTimeConstant = 0.4;
    osc.type = gen.wave;
    osc.frequency.value = gen.freq;
    ampG.gain.value = genAmpValue();
    volG.gain.value = genVolValue();
    osc.connect(ampG);
    ampG.connect(volG);
    volG.connect(an);
    an.connect(engine.master);
    osc.start();
    gen.osc = osc;
    gen.ampGain = ampG;
    gen.volGain = volG;
    gen.analyser = an;
    gen.running = true;
    syncGenUI();
    syncChallengeButtons();
  }

  function genStop(silent) {
    if (gen.osc) {
      try { gen.osc.stop(); } catch (err) {}
      try { gen.osc.disconnect(); } catch (err2) {}
    }
    if (gen.ampGain) { try { gen.ampGain.disconnect(); } catch (err3) {} }
    if (gen.volGain) { try { gen.volGain.disconnect(); } catch (err4) {} }
    if (gen.analyser) { try { gen.analyser.disconnect(); } catch (err5) {} }
    gen.osc = null;
    gen.ampGain = null;
    gen.volGain = null;
    gen.analyser = null;
    gen.running = false;
    if (!silent) {
      syncGenUI();
      syncChallengeButtons();
    }
  }

  function genUpdate() {
    if (!gen.running || !gen.osc || !engine.ctx) return;
    var t = engine.ctx.currentTime;
    gen.osc.type = gen.wave;
    gen.osc.frequency.setTargetAtTime(gen.freq, t, 0.01);
    gen.ampGain.gain.setTargetAtTime(genAmpValue(), t, 0.02);
    gen.volGain.gain.setTargetAtTime(genVolValue(), t, 0.02);
  }

  function periodText(f) {
    if (!f || !isFinite(f)) return { v: "—", u: "ms" };
    var T = 1 / f;
    if (T >= 1) return { v: fmt(T, 3), u: "s" };
    if (T >= 0.1) return { v: fmt(T * 1000, 1), u: "ms" };
    return { v: fmt(T * 1000, 2), u: "ms" };
  }

  function syncGenUI() {
    if (!$("#sgFreqBig")) return;
    $("#sgFreqBig").textContent = fmt(gen.freq, 0);
    $("#sgWaveLabel").textContent = GEN_WAVE_NAMES[gen.wave] || gen.wave;
    $("#sgFreqOut").textContent = fmt(gen.freq, 0) + " Hz";
    $("#sgAmpOut").textContent = fmt(gen.amp, 0) + "%";
    $("#sgVolOut").textContent = fmt(gen.vol, 0) + "%";
    $("#sgOutFreq").innerHTML = fmt(gen.freq, 0) + " <em>Hz</em>";
    var per = periodText(gen.freq);
    $("#sgOutPeriod").innerHTML = per.v + " <em>" + per.u + "</em>";
    $("#sgOutAmp").innerHTML = fmt(gen.amp, 0) + " <em>%</em>";
    $("#sgOutWave").textContent = (GEN_WAVE_NAMES[gen.wave] || "").replace(" Wave", "");
    $("#sgPlay").disabled = gen.running;
    $("#sgStop").disabled = !gen.running;
    $("#sgStageTag").textContent = gen.running ? "berbunyi" : "diam";
    $("#sgFootState").textContent = gen.running
      ? "memutar " + fmt(gen.freq, 0) + " Hz · " + (GEN_WAVE_NAMES[gen.wave] || gen.wave)
      : "belum diputar";
    $("#sgStatus").textContent = gen.running
      ? "Nada " + fmt(gen.freq, 0) + " Hz sedang diputar. Ubah slider dan gelombangnya langsung berubah."
      : "Generator siap. Tekan Putar untuk mulai.";
    $$("[data-sg-wave]").forEach(function (b) {
      var active = b.getAttribute("data-sg-wave") === gen.wave;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    updateRangeFill($("#sgFreq"));
    updateRangeFill($("#sgAmp"));
    updateRangeFill($("#sgVol"));
  }

  /* ==========================================================================
     LIVE SOUND / MIKROFON
     ========================================================================== */
  var mic = {
    active: false, stream: null, source: null, analyser: null,
    recorder: null, chunks: [], recState: "idle",
    startedAt: 0, pausedAt: 0, pausedTotal: 0, elapsed: 0, timerId: null
  };

  var lastRecord = null;
  var recordings = [];
  var recCounter = 0;
  var playback = { source: null, gain: null, analyser: null, active: false, audio: null };

  function micSupported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }
  function recorderSupported() { return !!window.MediaRecorder; }

  function secureForMic() {
    if (location.protocol === "file:") return false;
    if (window.isSecureContext) return true;
    var h = location.hostname;
    return h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "";
  }

  function micErrorText(err) {
    var name = err && err.name ? err.name : "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
      return "Izin mikrofon ditolak atau diblokir browser. Ubah izin situs di pengaturan browser, lalu coba lagi. Sementara itu, kamu bisa memakai <button type=\"button\" class=\"ss-inline-link\" data-goto-tab=\"sound-library\">Sound Library</button> atau <button type=\"button\" class=\"ss-inline-link\" data-goto-tab=\"sound-generator\">Sound Generator</button>.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError" || name === "OverconstrainedError") {
      return "Tidak ada mikrofon yang terdeteksi di perangkat ini. Coba <button type=\"button\" class=\"ss-inline-link\" data-goto-tab=\"sound-library\">Sound Library</button> atau <button type=\"button\" class=\"ss-inline-link\" data-goto-tab=\"sound-generator\">Sound Generator</button>.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "Mikrofon sedang dipakai aplikasi lain atau tidak dapat dibuka. Tutup aplikasi lain yang memakai mikrofon, lalu coba lagi.";
    }
    return "Mikrofon tidak dapat diakses (" + (name || "kesalahan tidak diketahui") + "). Coba <button type=\"button\" class=\"ss-inline-link\" data-goto-tab=\"sound-library\">Sound Library</button> atau <button type=\"button\" class=\"ss-inline-link\" data-goto-tab=\"sound-generator\">Sound Generator</button>.";
  }

  function micStart(done) {
    if (mic.active) { if (done) done(true); return; }
    if (!micSupported()) {
      setMsg("lsMsg", "Browser ini tidak mendukung akses mikrofon (MediaDevices). Gunakan Sound Library atau Sound Generator.", true);
      if (done) done(false);
      return;
    }
    if (!secureForMic()) {
      setMsg("lsMsg", "Akses mikrofon hanya bekerja di HTTPS atau localhost. Buka situs lewat alamat aman, atau gunakan Sound Library / Sound Generator.", true);
      if (done) done(false);
      return;
    }
    setMsg("lsMsg", "Meminta izin mikrofon…", false);
    navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    }).then(function (stream) {
      var ctx = ensureAudio();
      mic.stream = stream;
      if (ctx) {
        mic.source = ctx.createMediaStreamSource(stream);
        mic.analyser = ctx.createAnalyser();
        mic.analyser.fftSize = 4096;
        mic.analyser.smoothingTimeConstant = 0.5;
        mic.source.connect(mic.analyser);
      }
      mic.active = true;
      setMsg("lsMsg", "Mikrofon aktif. Bicara, bertepuk tangan, atau bersiul untuk melihat waveform-nya.", false);
      syncMicUI();
      if (done) done(true);
    }).catch(function (err) {
      setMsg("lsMsg", micErrorText(err), true);
      initIcons($("#lsMsg"));
      syncMicUI();
      if (done) done(false);
    });
  }

  function micStop() {
    if (mic.stream) {
      mic.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (err) {} });
    }
    if (mic.source) { try { mic.source.disconnect(); } catch (err2) {} }
    mic.stream = null;
    mic.source = null;
    mic.analyser = null;
    mic.active = false;
    syncMicUI();
  }

  function micTimerStart() {
    micTimerStop();
    mic.timerId = window.setInterval(function () {
      $("#lsTimer").textContent = timerText(recElapsed());
    }, 100);
  }

  function micTimerStop() {
    if (mic.timerId) { window.clearInterval(mic.timerId); mic.timerId = null; }
  }

  function timerText(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    var tenth = Math.floor((sec * 10) % 10);
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s + "," + tenth;
  }

  function recElapsed() {
    if (mic.recState === "recording") return (performance.now() - mic.startedAt - mic.pausedTotal) / 1000;
    if (mic.recState === "paused") return (mic.pausedAt - mic.startedAt - mic.pausedTotal) / 1000;
    return mic.elapsed || 0;
  }

  function pickRecMime() {
    if (!window.MediaRecorder) return "";
    var list = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
    for (var i = 0; i < list.length; i++) {
      try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (err) {}
    }
    return "";
  }

  function decodeAudio(arrayBuffer) {
    var ctx = ensureAudio();
    return new Promise(function (resolve, reject) {
      if (!ctx) { reject(new Error("Web Audio tidak tersedia")); return; }
      var maybe = ctx.decodeAudioData(arrayBuffer, resolve, reject);
      if (maybe && maybe.then) maybe.then(resolve, reject);
    });
  }

  function micToggleRecord() {
    if (!mic.active) {
      micStart(function (ok) { if (ok) micToggleRecord(); });
      return;
    }
    if (mic.recState === "recording" || mic.recState === "paused") return;
    if (!recorderSupported()) {
      setMsg("lsMsg", "Browser ini tidak mendukung perekaman (MediaRecorder). Waveform tetap bisa diamati.", true);
      return;
    }
    var mime = pickRecMime();
    try {
      mic.recorder = mime ? new MediaRecorder(mic.stream, { mimeType: mime }) : new MediaRecorder(mic.stream);
    } catch (err) {
      setMsg("lsMsg", "Perekaman tidak dapat dimulai di perangkat ini.", true);
      return;
    }
    mic.chunks = [];
    mic.recorder.ondataavailable = function (e) { if (e.data && e.data.size) mic.chunks.push(e.data); };
    mic.recorder.onstop = finalizeRecording;
    mic.recorder.start();
    mic.recState = "recording";
    mic.startedAt = performance.now();
    mic.pausedTotal = 0;
    mic.elapsed = 0;
    micTimerStart();
    setMsg("lsMsg", "Merekam… tekan Jeda untuk berhenti sementara atau Stop untuk menyelesaikan.", false);
    syncMicUI();
  }

  function micTogglePause() {
    if (!mic.recorder) return;
    if (mic.recorder.state === "recording") {
      try { mic.recorder.pause(); } catch (err) {}
      mic.pausedAt = performance.now();
      mic.recState = "paused";
      setMsg("lsMsg", "Perekaman dijeda. Tekan Lanjutkan untuk meneruskan.", false);
    } else if (mic.recorder.state === "paused") {
      try { mic.recorder.resume(); } catch (err) {}
      mic.pausedTotal += performance.now() - mic.pausedAt;
      mic.recState = "recording";
      setMsg("lsMsg", "Merekam lagi…", false);
    }
    syncMicUI();
  }

  function micStopAll() {
    if (mic.recorder && mic.recorder.state !== "inactive") {
      try { mic.recorder.stop(); } catch (err) {}
    }
    micStop();
    micTimerStop();
    stopPlayback();
    if (mic.recState !== "idle") {
      mic.recState = "idle";
      syncMicUI();
    }
  }

  function finalizeRecording() {
    var chunks = mic.chunks.slice();
    mic.chunks = [];
    var mime = (mic.recorder && mic.recorder.mimeType) || "audio/webm";
    mic.elapsed = recElapsed();
    mic.recorder = null;
    mic.recState = "idle";
    micTimerStop();
    if (!chunks.length) {
      setMsg("lsMsg", "Tidak ada data rekaman yang tersimpan.", true);
      syncMicUI();
      return;
    }
    var blob = new Blob(chunks, { type: mime });
    var reader = new FileReader();
    reader.onloadend = function () {
      decodeAudio(reader.result).then(function (buffer) {
        recCounter += 1;
        var rec = { id: recCounter, blob: blob, buffer: buffer, duration: buffer.duration, label: "Rekaman " + recCounter + " · " + fmt(buffer.duration, 1) + " s" };
        recordings.unshift(rec);
        if (recordings.length > 6) recordings.pop();
        lastRecord = rec;
        mic.elapsed = buffer.duration;
        setMsg("lsMsg", "Rekaman selesai (" + fmt(buffer.duration, 1) + " s). Putar ulang atau kirim ke Compare Sound.", false);
        $("#lsTimer").textContent = timerText(buffer.duration);
        syncMicUI();
        refreshCompareSources();
      }).catch(function () {
        var url = URL.createObjectURL(blob);
        lastRecord = { blob: blob, buffer: null, duration: mic.elapsed, url: url };
        setMsg("lsMsg", "Rekaman tersimpan, tetapi tidak bisa didekode untuk analisis. Pemutaran dasar tetap tersedia.", true);
        syncMicUI();
        refreshCompareSources();
      });
    };
    reader.readAsArrayBuffer(blob);
  }

  function stopPlayback() {
    var src = playback.source, audio = playback.audio;
    playback.source = null;
    playback.gain = null;
    playback.analyser = null;
    playback.active = false;
    playback.audio = null;
    if (src) { try { src.stop(); } catch (err) {} try { src.disconnect(); } catch (err2) {} }
    if (audio) { try { audio.pause(); } catch (err3) {} }
  }

  function micReplay() {
    if (!lastRecord) return;
    if (playback.active) { stopPlayback(); syncMicUI(); return; }
    var ctx = ensureAudio();
    var vol = parseFloat($("#lsVol").value || "60") / 100;
    if (lastRecord.buffer && ctx) {
      if (mic.active) micStop();
      libraryStop();
      stopPlayback();
      var src = ctx.createBufferSource();
      src.buffer = lastRecord.buffer;
      var gain = ctx.createGain();
      gain.gain.value = vol * 0.8;
      var an = ctx.createAnalyser();
      an.fftSize = 2048;
      src.connect(gain);
      gain.connect(an);
      an.connect(engine.master);
      src.onended = function () {
        if (playback.source === src) {
          playback.source = null;
          playback.gain = null;
          playback.analyser = null;
          playback.active = false;
          syncMicUI();
        }
      };
      src.start();
      playback = { source: src, gain: gain, analyser: an, active: true, audio: null };
      setMsg("lsMsg", "Memutar ulang rekaman terakhir…", false);
    } else if (lastRecord.url) {
      stopPlayback();
      var audio = new Audio(lastRecord.url);
      audio.volume = clamp(vol, 0, 1);
      audio.play().catch(function () {});
      audio.onended = function () { playback.active = false; playback.audio = null; syncMicUI(); };
      playback = { source: null, gain: null, analyser: null, active: true, audio: audio };
      setMsg("lsMsg", "Memutar ulang rekaman (tanpa analisis)…", false);
    }
    syncMicUI();
  }

  function micSendToCompare() {
    if (!lastRecord) return;
    comparePrefill("a", "recording");
    showTab("compare-sound");
  }

  function syncMicUI() {
    if (!$("#lsStart")) return;
    var recording = mic.recState === "recording";
    var paused = mic.recState === "paused";
    $("#lsStart").disabled = mic.active;
    $("#lsRecord").disabled = !mic.active || recording || paused;
    $("#lsPause").disabled = !(recording || paused);
    $("#lsStop").disabled = !(mic.active || recording || paused || playback.active);
    $("#lsReplay").disabled = !lastRecord;
    $("#lsToCompare").disabled = !lastRecord;
    $("#lsPause").innerHTML = paused
      ? '<span data-icon="play"></span> Lanjutkan'
      : '<span data-icon="pause"></span> Jeda';
    initIcons($("#lsPause"));
    $("#lsRecord").innerHTML = recording ? '<i class="ss-rec-dot"></i> Merekam…' : '<i class="ss-rec-dot"></i> Rekam';

    var pill = $("#lsStatusPill");
    pill.classList.remove("is-active", "is-rec", "is-warn");
    if (recording) { pill.classList.add("is-rec"); pill.innerHTML = '<span class="ss-pill-dot"></span> Merekam'; }
    else if (paused) { pill.classList.add("is-warn"); pill.innerHTML = '<span class="ss-pill-dot"></span> Dijeda'; }
    else if (mic.active) { pill.classList.add("is-active"); pill.innerHTML = '<span class="ss-pill-dot"></span> Mikrofon aktif'; }
    else { pill.innerHTML = '<span class="ss-pill-dot"></span> Mikrofon nonaktif'; }

    $("#lsStageTag").textContent = recording ? "merekam" : (paused ? "dijeda" : (mic.active ? "mikrofon aktif" : (playback.active ? "memutar rekaman" : "menunggu izin")));
    $("#lsOutState").textContent = !micSupported() ? "Tidak didukung" : (!recorderSupported() ? "Mic saja" : (mic.active ? (recording ? "Merekam" : (paused ? "Dijeda" : "Aktif")) : "Menunggu"));
    $("#lsOutDur").innerHTML = lastRecord ? fmt(lastRecord.duration, 2) + " <em>s</em>" : "— <em>s</em>";
    $("#lsRecState").textContent = recording || paused
      ? (recording ? "merekam…" : "dijeda")
      : (lastRecord ? "rekaman terakhir " + fmt(lastRecord.duration, 1) + " s" : "belum ada rekaman");
    $("#lsPlayState").textContent = playback.active ? "memutar rekaman" : "tidak ada pemutaran";
    $("#lsEmpty").hidden = mic.active || playback.active;
    updateRangeFill($("#lsVol"));
  }

  /* ==========================================================================
     SET MESSAGE & MODUL LIVE SOUND
     ========================================================================== */
  function setMsg(id, html, warn) {
    var el = $("#" + id);
    if (!el) return;
    el.innerHTML = html;
    el.classList.toggle("is-warn", !!warn);
  }

  var liveView = null;
  var liveTextAt = 0;

  var liveSoundModule = {
    activate: function () {
      if (!liveView) liveView = view($("#lsWave"));
      else liveView.resize();
      syncMicUI();
    },
    leave: function () {
      if (mic.active || mic.recState !== "idle") micStopAll();
      else stopPlayback();
    },
    frame: function (dt, now) {
      if (!liveView) return;
      var td = null, color = "#22d3ee";
      if (mic.active && mic.analyser) {
        td = timeData(mic.analyser);
      } else if (playback.active && playback.analyser) {
        td = timeData(playback.analyser);
        color = "#fbbf24";
      }
      var ctx = liveView.ctx, w = liveView.w, h = liveView.h;
      drawBackdrop(ctx, w, h);
      drawWave(ctx, w, h, td, color);

      if (td && now - liveTextAt > 180) {
        liveTextAt = now;
        var peak = peakOf(td), rms = rmsOf(td);
        var level = clamp(rms * 320, 0, 100);
        $("#lsLevelFill").style.width = level.toFixed(1) + "%";
        $("#lsLevelText").textContent = Math.round(level) + "%";
        $("#lsOutAmp").innerHTML = fmt(peak * 100, 0) + " <em>%</em>";
        var an = mic.active ? mic.analyser : playback.analyser;
        var dom = an ? dominantPeak(freqData(an), sampleRate(), an.fftSize) : null;
        $("#lsOutFreq").innerHTML = dom ? fmt(dom.freq, 0) + " <em>Hz</em>" : "— <em>Hz</em>";
      } else if (!td) {
        $("#lsLevelFill").style.width = "0%";
        $("#lsLevelText").textContent = "0%";
        $("#lsOutFreq").innerHTML = "— <em>Hz</em>";
        $("#lsOutAmp").innerHTML = "— <em>%</em>";
      }
    }
  };

  /* ==========================================================================
     SOUND LIBRARY
     ========================================================================== */
  var LIB_BASE = "assets/audio/library/";

  var LIBRARY = [
    { id: "hujan", name: "Hujan", cat: "alam", file: "hujan.wav", dur: 6.00, desc: "Rintik air dan tetesan di permukaan." },
    { id: "ombak", name: "Ombak Laut", cat: "alam", file: "ombak.wav", dur: 8.00, desc: "Debur ombak yang naik-turun." },
    { id: "angin", name: "Angin", cat: "alam", file: "angin.wav", dur: 7.00, desc: "Hembusan angin yang berubah arah." },
    { id: "petir", name: "Petir", cat: "alam", file: "petir.wav", dur: 6.50, desc: "Kelebat kilat lalu gemuruh panjang." },
    { id: "burung", name: "Kicau Burung", cat: "alam", file: "kicau-burung.wav", dur: 5.00, desc: "Siulan pendek berfrekuensi tinggi." },
    { id: "ayam", name: "Ayam Berkokok", cat: "alam", file: "ayam.wav", dur: 3.20, desc: "Kokok bersusun dengan nada menurun." },
    { id: "kucing", name: "Kucing Mengeong", cat: "alam", file: "kucing.wav", dur: 2.70, desc: "Ngeong dengan nada naik lalu turun." },
    { id: "anjing", name: "Anjing Menggonggong", cat: "alam", file: "anjing.wav", dur: 2.40, desc: "Gonggongan pendek berulang." },
    { id: "jangkrik", name: "Jangkrik", cat: "alam", file: "jangkrik.wav", dur: 4.50, desc: "Cit-cit tinggi berirama." },
    { id: "katak", name: "Katak", cat: "alam", file: "katak.wav", dur: 3.40, desc: "Krokok rendah berdenyut." },
    { id: "bel", name: "Bel Sekolah", cat: "lingkungan", file: "bel-sekolah.wav", dur: 5.60, desc: "Bel listrik berdentang berulang." },
    { id: "kendaraan", name: "Kendaraan Lewat", cat: "lingkungan", file: "kendaraan.wav", dur: 5.00, desc: "Mesin mendekat lalu menjauh." },
    { id: "tepuk", name: "Tepuk Tangan", cat: "lingkungan", file: "tepuk-tangan.wav", dur: 4.80, desc: "Banyak tepukan bertumpuk." },
    { id: "percakapan", name: "Percakapan", cat: "lingkungan", file: "percakapan.wav", dur: 5.50, desc: "Murmur beberapa suara manusia." },
    { id: "siulan", name: "Siulan", cat: "lingkungan", file: "siulan.wav", dur: 3.20, desc: "Siulan manusia dengan nada berayun." },
    { id: "gitar", name: "Gitar", cat: "musik", file: "gitar.wav", dur: 5.50, desc: "Petikan senar bergantian." },
    { id: "piano", name: "Piano", cat: "musik", file: "piano.wav", dur: 5.50, desc: "Nada piano berurutan." }
  ];

  var CAT_NAMES = { alam: "Alam", lingkungan: "Lingkungan", musik: "Musik" };

  var LIB_ICONS = {
    hujan: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M18 32a8 8 0 0 1 1.6-15.8A10 10 0 0 1 39 18a8 8 0 0 1 7 14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M22 40l-2 7M30 40l-2 7M38 40l-2 7M46 40l-2 7" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" opacity=".65"/></svg>',
    ombak: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M8 36c6-9 12-9 18 0s12 9 18 0 8-6 12-2" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><path d="M8 47c6-9 12-9 18 0s12 9 18 0 8-6 12-2" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" opacity=".55"/><path d="M18 22c4-5 8-5 12 0s8 5 12 0" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity=".35"/></svg>',
    angin: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M10 24h24a6 6 0 1 0-6-6" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><path d="M10 36h32a6 6 0 1 1-6 6" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" opacity=".7"/><path d="M10 48h18" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" opacity=".45"/></svg>',
    petir: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M20 30a7.5 7.5 0 0 1 1.5-14.8A9.5 9.5 0 0 1 40 17a7.5 7.5 0 0 1 6 13" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M35 28 26 42h7l-4 13 12-17h-7l4-10z" fill="currentColor" opacity=".85"/></svg>',
    burung: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M14 40c7-11 18-13 26-6l7-4-2 8c1 7-4 12-12 12-9 0-16-4-19-10z" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><circle cx="39" cy="33" r="1.9" fill="currentColor"/><path d="M46 22c-2-6 2-10 8-10M52 12v6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity=".65"/></svg>',
    bel: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M32 12c-8 0-12 6-12 14v8l-4 6h32l-4-6v-8c0-8-4-14-12-14z" stroke="currentColor" stroke-width="2.7" stroke-linejoin="round"/><path d="M27 44a5 5 0 0 0 10 0" stroke="currentColor" stroke-width="2.7" stroke-linecap="round"/><path d="M32 6v4M18 16l-4-3M46 16l4-3" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity=".6"/></svg>',
    kendaraan: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M10 44v-8l7-13h17l8 13h6a4 4 0 0 1 4 4v4" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><path d="M22 25v10M17 35h22" stroke="currentColor" stroke-width="2.2" opacity=".45"/><circle cx="20" cy="44" r="6" stroke="currentColor" stroke-width="2.6"/><circle cx="46" cy="44" r="6" stroke="currentColor" stroke-width="2.6"/><path d="M10 36h6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity=".6"/></svg>',
    tepuk: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M18 40c-4-7 0-15 8-18l6 8-8 12c-2 3-5 1-6-2z" fill="currentColor" opacity=".16" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M46 40c4-7 0-15-8-18l-6 8 8 12c2 3 5 1 6-2z" fill="currentColor" opacity=".16" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M32 12v8M22 14l3 7M42 14l-3 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity=".7"/></svg>',
    percakapan: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M12 16h24a6 6 0 0 1 6 6v8a6 6 0 0 1-6 6H26l-8 8v-8h-6a6 6 0 0 1-6-6v-8a6 6 0 0 1 6-6z" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><path d="M34 34h16a6 6 0 0 1 6 6v5a6 6 0 0 1-6 6h-3v7l-7-7h-6a6 6 0 0 1-6-6v-5" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" opacity=".6"/></svg>',
    gitar: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M50 8l6 6M44 16l6 6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M32 24c-6-3-13 1-13 8 0 3-1 5-4 7-5 4-5 11 0 15s11 5 15 0c2-3 4-4 7-4 7 0 11-7 8-13-1-4-6-8-13-13z" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/><circle cx="27" cy="42" r="4.5" stroke="currentColor" stroke-width="2.4"/><path d="M33 24l17-17" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" opacity=".55"/></svg>',
    piano: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><rect x="9" y="20" width="46" height="28" rx="5" stroke="currentColor" stroke-width="2.6"/><path d="M18.5 20v28M27 20v28M35.5 20v28M44 20v28" stroke="currentColor" stroke-width="1.6" opacity=".4"/><rect x="14" y="20" width="6" height="16" rx="2" fill="currentColor"/><rect x="22.5" y="20" width="6" height="16" rx="2" fill="currentColor"/><rect x="31" y="20" width="6" height="16" rx="2" fill="currentColor"/><rect x="39.5" y="20" width="6" height="16" rx="2" fill="currentColor"/></svg>',
    ayam: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><circle cx="32" cy="35" r="12" stroke="currentColor" stroke-width="2.6"/><path d="M25 24c-2-6 2-9 7-9s9 3 7 9" fill="currentColor" opacity=".3" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M44 33l8-2-7 6" fill="currentColor" opacity=".55" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="37" cy="31" r="1.9" fill="currentColor"/><path d="M30 47c-1 4 2 7 6 7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity=".6"/></svg>',
    kucing: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M19 27 16 14l12 6M45 27l3-13-12 6" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><ellipse cx="32" cy="37" rx="14" ry="12" stroke="currentColor" stroke-width="2.6"/><circle cx="26" cy="34" r="1.8" fill="currentColor"/><circle cx="38" cy="34" r="1.8" fill="currentColor"/><path d="M32 39l-2.5 2.5h5z" fill="currentColor"/><path d="M12 38h8M12 44h8M52 38h-8M52 44h-8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".55"/></svg>',
    anjing: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><ellipse cx="32" cy="34" rx="12" ry="11" stroke="currentColor" stroke-width="2.6"/><path d="M21 24c-6 1-8 9-6 15 1 4 5 4 7 0" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><path d="M43 24c6 1 8 9 6 15-1 4-5 4-7 0" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><circle cx="27" cy="32" r="1.8" fill="currentColor"/><circle cx="37" cy="32" r="1.8" fill="currentColor"/><ellipse cx="32" cy="38" rx="3" ry="2.2" fill="currentColor"/><path d="M32 40v3M29 45c2 1.5 4 1.5 6 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".6"/></svg>',
    jangkrik: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><ellipse cx="28" cy="38" rx="11" ry="6.5" transform="rotate(-18 28 38)" stroke="currentColor" stroke-width="2.5"/><circle cx="40" cy="32" r="4.5" stroke="currentColor" stroke-width="2.4"/><path d="M43 28l7-7M44 31l9-3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M22 42l-7 6M27 44l-4 8M33 43l2 9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity=".7"/><path d="M14 30c3-3 6-3 9 0M10 36c3-3 6-3 9 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".5"/></svg>',
    katak: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><ellipse cx="32" cy="39" rx="15" ry="11" stroke="currentColor" stroke-width="2.6"/><circle cx="24" cy="27" r="6" stroke="currentColor" stroke-width="2.4"/><circle cx="40" cy="27" r="6" stroke="currentColor" stroke-width="2.4"/><circle cx="24" cy="27" r="2" fill="currentColor"/><circle cx="40" cy="27" r="2" fill="currentColor"/><path d="M24 42c3 4 13 4 16 0" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M13 44l-4 4M51 44l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".5"/></svg>',
    siulan: '<svg viewBox="0 0 64 64" fill="none" aria-hidden="true"><path d="M20 46V26l18-4v18" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><ellipse cx="16" cy="46" rx="5" ry="4.2" fill="currentColor" opacity=".75"/><ellipse cx="34" cy="42" rx="5" ry="4.2" fill="currentColor" opacity=".75"/><path d="M48 26c4 4 4 12 0 16M53 21c6 7 6 19 0 26" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".55"/></svg>'
  };

  var libCache = {};
  var libMeta = {};
  var libFilter = "all";
  var lib = {
    id: null, buffer: null, source: null, gain: null, analyser: null,
    playing: false, paused: false, startedAt: 0, offset: 0, duration: 0, volumes: {},
    lastTd: null, lastFd: null, stopFlag: false
  };

  function findLib(id) {
    for (var i = 0; i < LIBRARY.length; i++) if (LIBRARY[i].id === id) return LIBRARY[i];
    return null;
  }

  function libraryVolume(id) {
    return lib.volumes[id] === undefined ? 70 : lib.volumes[id];
  }

  function loadLibraryBuffer(id) {
    if (libCache[id]) return Promise.resolve(libCache[id]);
    var entry = findLib(id);
    if (!entry) return Promise.reject(new Error("suara tidak ditemukan"));
    return fetch(LIB_BASE + entry.file).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.arrayBuffer();
    }).then(function (arr) {
      return decodeAudio(arr);
    }).then(function (buffer) {
      libCache[id] = buffer;
      return buffer;
    });
  }

  function analyzeLibrary(id) {
    if (libMeta[id]) return Promise.resolve(libMeta[id]);
    return loadLibraryBuffer(id).then(function (buffer) {
      var meta = analyzeBuffer(buffer);
      meta.name = (findLib(id) || {}).name || id;
      libMeta[id] = meta;
      return meta;
    });
  }

  function setLibStatus(text, warn) {
    var el = $("#libStatus");
    if (!el) return;
    el.textContent = text;
    el.classList.toggle("is-warn", !!warn);
  }

  function syncLibraryCards() {
    $$("[data-lib-card]").forEach(function (card) {
      var id = card.getAttribute("data-lib-card");
      var isCurrent = lib.id === id;
      var playing = isCurrent && lib.playing && !lib.paused;
      var paused = isCurrent && lib.paused;
      card.classList.toggle("is-playing", playing);
      card.classList.toggle("is-paused", paused);
      var btn = $("[data-lib-play]", card);
      if (btn) {
        btn.innerHTML = playing
          ? '<span data-icon="pause"></span> Pause'
          : (paused ? '<span data-icon="play"></span> Lanjut' : '<span data-icon="play"></span> Play');
        initIcons(btn);
      }
      var st = $(".lib-state", card);
      if (st) st.textContent = playing ? "diputar" : (paused ? "dijeda" : "siap");
      var stopBtn = $("[data-lib-stop]", card);
      if (stopBtn) stopBtn.disabled = !isCurrent;
    });
    var entry = lib.id ? findLib(lib.id) : null;
    var now = $("#libNowPlaying");
    if (now) now.textContent = entry ? "Sedang diputar: " + entry.name : "Pilih salah satu suara di bawah.";
  }

  function stopLibrarySource() {
    if (lib.source) {
      lib.stopFlag = true;
      try { lib.source.onended = null; } catch (err) {}
      try { lib.source.stop(); } catch (err2) {}
      try { lib.source.disconnect(); } catch (err3) {}
      lib.source = null;
    }
    if (lib.gain) { try { lib.gain.disconnect(); } catch (err4) {} lib.gain = null; }
    if (lib.analyser) { try { lib.analyser.disconnect(); } catch (err5) {} lib.analyser = null; }
  }

  function libraryStart(id, offset) {
    var ctx = ensureAudio();
    if (!ctx) { setLibStatus("Web Audio tidak didukung di browser ini.", true); return; }
    genStop();
    loadLibraryBuffer(id).then(function (buffer) {
      stopLibrarySource();
      var src = ctx.createBufferSource();
      src.buffer = buffer;
      var gain = ctx.createGain();
      gain.gain.value = libraryVolume(id) / 100 * 0.8;
      var an = ctx.createAnalyser();
      an.fftSize = 4096;
      an.smoothingTimeConstant = 0.6;
      src.connect(gain);
      gain.connect(an);
      an.connect(engine.master);
      lib.id = id;
      lib.buffer = buffer;
      lib.source = src;
      lib.gain = gain;
      lib.analyser = an;
      lib.playing = true;
      lib.paused = false;
      lib.startedAt = ctx.currentTime;
      lib.offset = offset || 0;
      lib.duration = buffer.duration;
      lib.stopFlag = false;
      src.onended = function () {
        if (lib.source === src && !lib.stopFlag) {
          lib.playing = false;
          lib.paused = false;
          lib.id = null;
          lib.source = null;
          lib.analyser = null;
          lib.lastTd = null;
          lib.lastFd = null;
          syncLibraryCards();
          setLibStatus("Pemutaran selesai.", false);
        }
      };
      src.start(0, lib.offset);
      var entry = findLib(id);
      setLibStatus("Memutar " + (entry ? entry.name : id) + "…", false);
      lib.lastTd = null;
      lib.lastFd = null;
      syncLibraryCards();
    }).catch(function (err) {
      setLibStatus("Audio tidak dapat dimuat (" + (err && err.message ? err.message : "file tidak ditemukan") + ").", true);
    });
  }

  function libCurrentTime() {
    if (!lib.playing || !engine.ctx) return lib.offset;
    return clamp(lib.offset + (engine.ctx.currentTime - lib.startedAt), 0, lib.duration);
  }

  function libraryPause() {
    if (!lib.playing || lib.paused) return;
    lib.offset = libCurrentTime();
    stopLibrarySource();
    lib.playing = false;
    lib.paused = true;
    syncLibraryCards();
    setLibStatus("Dijeda. Tekan play untuk melanjutkan.", false);
  }

  function libraryResume() {
    if (!lib.paused || !lib.id) return;
    var id = lib.id, off = lib.offset;
    lib.paused = false;
    libraryStart(id, off);
  }

  function libraryPlay(id) {
    if (lib.id === id && lib.playing && !lib.paused) { libraryPause(); return; }
    if (lib.id === id && lib.paused) { libraryResume(); return; }
    libraryStart(id, 0);
  }

  function libraryStop() {
    if (!lib.playing && !lib.paused) return;
    stopLibrarySource();
    lib.playing = false;
    lib.paused = false;
    lib.id = null;
    lib.lastTd = null;
    lib.lastFd = null;
    syncLibraryCards();
    setLibStatus("Pemutaran dihentikan.", false);
  }

  function renderLibraryGrid() {
    var grid = $("#libGrid");
    if (!grid) return;
    var html = "";
    LIBRARY.forEach(function (entry) {
      if (libFilter !== "all" && entry.cat !== libFilter) return;
      html += '<article class="lib-card" data-lib-card="' + entry.id + '">' +
        '<span class="lib-art lib-art--' + entry.cat + '">' + (LIB_ICONS[entry.id] || "") + '</span>' +
        '<div class="lib-card-head"><h3>' + entry.name + '</h3><span class="lib-cat">' + CAT_NAMES[entry.cat] + '</span></div>' +
        '<p class="lib-desc">' + entry.desc + '</p>' +
        '<div class="lib-meta"><span class="lib-dur"><span data-icon="clock"></span>' + fmtTime(entry.dur) + '</span><span class="lib-state">siap</span></div>' +
        '<div class="lib-actions">' +
          '<button class="btn btn-primary btn-sm lib-play" type="button" data-lib-play="' + entry.id + '"><span data-icon="play"></span> Play</button>' +
          '<button class="btn btn-outline btn-sm lib-stop" type="button" data-lib-stop="' + entry.id + '" aria-label="Hentikan ' + entry.name + '" disabled><span data-icon="x"></span></button>' +
          '<button class="btn btn-outline btn-sm lib-analyze" type="button" data-lib-analyze="' + entry.id + '"><span data-icon="activity"></span> Analisis</button>' +
        '</div>' +
        '<div class="lib-vol"><span data-icon="volume-2"></span>' +
          '<input type="range" min="0" max="100" step="1" value="' + libraryVolume(entry.id) + '" data-lib-vol="' + entry.id + '" aria-label="Volume ' + entry.name + '">' +
        '</div>' +
        '</article>';
    });
    grid.innerHTML = html;
    initIcons(grid);
    $$("[data-lib-play]", grid).forEach(function (btn) {
      btn.addEventListener("click", function () { libraryPlay(btn.getAttribute("data-lib-play")); });
    });
    $$("[data-lib-analyze]", grid).forEach(function (btn) {
      btn.addEventListener("click", function () { analyzeInLab(btn.getAttribute("data-lib-analyze")); });
    });
    $$("[data-lib-stop]", grid).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-lib-stop");
        if (lib.id === id) libraryStop();
      });
    });
    $$("[data-lib-vol]", grid).forEach(function (input) {
      updateRangeFill(input);
      input.addEventListener("input", function () {
        var id = input.getAttribute("data-lib-vol");
        lib.volumes[id] = parseFloat(input.value);
        updateRangeFill(input);
        if (lib.id === id && lib.gain && engine.ctx) {
          lib.gain.gain.setTargetAtTime(lib.volumes[id] / 100 * 0.8, engine.ctx.currentTime, 0.03);
        }
      });
    });
    var count = $("#libCount");
    if (count) count.textContent = grid.children.length + " suara";
    syncLibraryCards();
  }

  var libWaveView = null, libSpecView = null, libTextAt = 0;

  var libraryModule = {
    activate: function () {
      if (!libWaveView) libWaveView = view($("#libWave"));
      else libWaveView.resize();
      if (!libSpecView) libSpecView = view($("#libSpec"));
      else libSpecView.resize();
      syncLibraryCards();
    },
    leave: function () {},
    frame: function (dt, now) {
      if (!libWaveView || !libSpecView) return;
      if (lib.analyser) {
        lib.lastTd = timeData(lib.analyser);
        lib.lastFd = freqData(lib.analyser);
      }
      var alpha = lib.playing && !lib.paused ? 1 : 0.35;
      var wctx = libWaveView.ctx;
      drawBackdrop(wctx, libWaveView.w, libWaveView.h);
      wctx.globalAlpha = alpha;
      drawWave(wctx, libWaveView.w, libWaveView.h, lib.lastTd, "#22d3ee");
      wctx.globalAlpha = 1;
      var sctx = libSpecView.ctx;
      drawBackdrop(sctx, libSpecView.w, libSpecView.h);
      sctx.globalAlpha = alpha;
      drawSpectrum(sctx, libSpecView.w, libSpecView.h, lib.lastFd, sampleRate(), 4096, "#a78bfa");
      sctx.globalAlpha = 1;

      if (lib.playing) {
        var cur = libCurrentTime();
        $("#libProgress").style.width = clamp(cur / Math.max(0.001, lib.duration), 0, 1) * 100 + "%";
        $("#libTime").textContent = fmtTime(cur) + " / " + fmtTime(lib.duration);
      } else if (!lib.paused) {
        $("#libProgress").style.width = "0%";
        $("#libTime").textContent = "0:00 / 0:00";
      }

      if (lib.lastFd && now - libTextAt > 200) {
        libTextAt = now;
        var dom = dominantPeak(lib.lastFd, sampleRate(), 4096);
        var peak = lib.lastTd ? peakOf(lib.lastTd) : 0;
        var shape = lib.lastTd ? classifyShape(lib.lastTd, rmsOf(lib.lastTd), peak) : "—";
        $("#libOutMeta").textContent = "f = " + (dom ? fmt(dom.freq, 0) + " Hz" : "—") + " · A = " + fmt(peak * 100, 0) + "% · " + shape.toLowerCase();
      }
    }
  };

  /* ==========================================================================
     LIVE ANALYSIS
     ========================================================================== */
  var analysis = { src: "mic", libId: null };
  var laWaveView = null, laSpecView = null, laTextAt = 0, laActionLabel = "";

  function laSourceAnalyser() {
    if (analysis.src === "mic") return mic.active ? mic.analyser : null;
    if (analysis.src === "generator") return gen.running ? gen.analyser : null;
    if (analysis.src === "library") return lib.analyser;
    return null;
  }

  function laPopulateSelect() {
    var sel = $("#laLibSelect");
    if (!sel) return;
    sel.innerHTML = LIBRARY.map(function (e) {
      return '<option value="' + e.id + '">' + e.name + "</option>";
    }).join("");
    if (analysis.libId) sel.value = analysis.libId;
  }

  function laSelectSource(src) {
    if (analysis.src === src) return;
    if (analysis.src === "mic" && mic.active) micStop();
    analysis.src = src;
    $$("[data-la-src]").forEach(function (b) {
      var active = b.getAttribute("data-la-src") === src;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    $("#laLibRow").hidden = src !== "library";
    if (src === "library" && !$("#laLibSelect").options.length) laPopulateSelect();
    if (src === "library" && $("#laLibSelect").options.length) analysis.libId = $("#laLibSelect").value;
    syncAnalysisUI(true);
  }

  function setAction(label, icon, disabled) {
    if (laActionLabel === label) return;
    laActionLabel = label;
    var btn = $("#laAction");
    btn.innerHTML = '<span data-icon="' + icon + '"></span> ' + label;
    btn.disabled = !!disabled;
    initIcons(btn);
  }

  function syncAnalysisUI(force) {
    if (!$("#laAction")) return;
    if (analysis.src === "mic") {
      setAction(mic.active ? "Matikan Mikrofon" : "Aktifkan Mikrofon", mic.active ? "x" : "headphones");
      $("#laSourceLabel").textContent = "mikrofon";
      $("#laStageTag").textContent = mic.active ? "aktif" : "menunggu";
      $("#laFootNote").textContent = mic.active ? "sumber: mikrofon perangkat" : "mikrofon belum aktif";
      if (force) setMsg("laStatus", micSupported() ? "Tekan Aktifkan Mikrofon lalu izinkan akses." : "Browser ini tidak mendukung mikrofon. Coba sumber Generator atau Library.", !micSupported());
    } else if (analysis.src === "generator") {
      setAction(gen.running ? "Hentikan Nada" : "Putar Nada", gen.running ? "x" : "play");
      $("#laSourceLabel").textContent = "generator";
      $("#laStageTag").textContent = gen.running ? "berbunyi" : "diam";
      $("#laFootNote").textContent = gen.running ? "sumber: osilator " + fmt(gen.freq, 0) + " Hz" : "generator belum diputar";
      if (force) setMsg("laStatus", "Atur nada di Sound Generator atau langsung dari sini.", false);
    } else {
      var playing = lib.playing && !lib.paused;
      setAction(playing ? "Jeda Suara" : (lib.paused ? "Lanjutkan Suara" : "Putar Suara"), playing ? "pause" : "play");
      $("#laSourceLabel").textContent = "sound library";
      $("#laStageTag").textContent = playing ? "diputar" : (lib.paused ? "dijeda" : "siap");
      $("#laFootNote").textContent = playing ? "sumber: pustaka suara" : "pilih suara library";
      if (force) setMsg("laStatus", "Pilih suara lalu putar untuk dianalisis.", false);
    }
  }

  function laActionClick() {
    if (!webAudioSupported()) { setMsg("laStatus", "Browser ini tidak mendukung Web Audio API.", true); return; }
    if (analysis.src === "mic") {
      if (mic.active) {
        micStop();
        setMsg("laStatus", "Mikrofon dimatikan.", false);
      } else {
        micStart(function (ok) {
          setMsg("laStatus", ok ? "Mikrofon aktif. Suara akan dianalisis real-time." : "Mikrofon tidak tersedia. Coba Sound Library atau Sound Generator.", !ok);
          syncAnalysisUI();
        });
      }
    } else if (analysis.src === "generator") {
      if (gen.running) genStop(); else genStart();
    } else {
      if (!$("#laLibSelect").options.length) laPopulateSelect();
      var id = $("#laLibSelect").value;
      analysis.libId = id;
      libraryPlay(id);
    }
    syncAnalysisUI();
  }

  function analyzeInLab(id) {
    showTab("live-analysis");
    laSelectSource("library");
    analysis.libId = id;
    var sel = $("#laLibSelect");
    if (sel) sel.value = id;
    if (!(lib.id === id && lib.playing && !lib.paused)) libraryStart(id, 0);
  }

  function updateAnalysisReadouts(td, fd, an) {
    if (!td || !fd || !an) {
      $("#laOutFreq").innerHTML = "— <em>Hz</em>";
      $("#laOutPeriod").innerHTML = "— <em>ms</em>";
      $("#laPeriodNote").textContent = "menunggu sinyal periodik";
      $("#laOutAmp").innerHTML = "— <em>%</em>";
      $("#laOutShape").textContent = "—";
      return;
    }
    var sr = sampleRate();
    var dom = dominantPeak(fd, sr, an.fftSize);
    var peak = peakOf(td), rms = rmsOf(td);
    var shape = classifyShape(td, rms, peak);
    var ps = periodicScore(td);
    var stable = dom && dom.prominence > 10 && ps > 0.62 && rms > 0.004;

    $("#laOutFreq").innerHTML = dom ? fmt(dom.freq, dom.freq >= 100 ? 0 : 1) + " <em>Hz</em>" : "— <em>Hz</em>";
    if (stable) {
      var T = 1 / dom.freq;
      $("#laOutPeriod").innerHTML = T >= 1 ? fmt(T, 2) + " <em>s</em>" : fmt(T * 1000, 2) + " <em>ms</em>";
      $("#laPeriodNote").textContent = "T = 1/f · sinyal cukup periodik";
    } else {
      $("#laOutPeriod").innerHTML = "— <em>ms</em>";
      $("#laPeriodNote").textContent = dom ? "sinyal kurang periodik" : "menunggu sinyal";
    }
    $("#laOutAmp").innerHTML = fmt(peak * 100, 0) + " <em>%</em>";
    $("#laOutShape").textContent = shape;
  }

  var analysisModule = {
    activate: function () {
      if (!laWaveView) laWaveView = view($("#laWave"));
      else laWaveView.resize();
      if (!laSpecView) laSpecView = view($("#laSpec"));
      else laSpecView.resize();
      if (!$("#laLibSelect").options.length) laPopulateSelect();
      syncAnalysisUI(true);
    },
    leave: function () {
      if (analysis.src === "mic" && mic.active) micStop();
    },
    frame: function (dt, now) {
      if (!laWaveView || !laSpecView) return;
      var an = laSourceAnalyser();
      var td = an ? timeData(an) : null;
      var fd = an ? freqData(an) : null;

      drawBackdrop(laWaveView.ctx, laWaveView.w, laWaveView.h);
      drawWave(laWaveView.ctx, laWaveView.w, laWaveView.h, td, "#22d3ee");

      drawBackdrop(laSpecView.ctx, laSpecView.w, laSpecView.h);
      drawSpectrum(laSpecView.ctx, laSpecView.w, laSpecView.h, fd, sampleRate(), an ? an.fftSize : 4096, "#a78bfa");

      if (now - laTextAt > 220) {
        laTextAt = now;
        updateAnalysisReadouts(td, fd, an);
        syncAnalysisUI();
      }
    }
  };

  /* ==========================================================================
     AMPLITUDE ANALYZER
     ========================================================================== */
  var aa = { src: "mic", libId: null, history: [], lastTick: 0, actionLabel: "" };
  var aaWaveView = null, aaHistView = null, aaTextAt = 0;

  function aaSourceAnalyser() {
    if (aa.src === "mic") return mic.active ? mic.analyser : null;
    if (aa.src === "generator") return gen.running ? gen.analyser : null;
    if (aa.src === "library") return lib.analyser;
    return null;
  }

  function aaFillSelect() {
    var sel = $("#aaLibSelect");
    if (!sel) return;
    sel.innerHTML = LIBRARY.map(function (e) {
      return '<option value="' + e.id + '">' + e.name + "</option>";
    }).join("");
    if (aa.libId) sel.value = aa.libId;
  }

  function aaSelectSource(src) {
    if (aa.src === src) return;
    if (aa.src === "mic" && mic.active) micStop();
    aa.src = src;
    $$("[data-aa-src]").forEach(function (b) {
      var active = b.getAttribute("data-aa-src") === src;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    $("#aaLibRow").hidden = src !== "library";
    if (src === "library") {
      if (!$("#aaLibSelect").options.length) aaFillSelect();
      aa.libId = $("#aaLibSelect").value;
    }
    aaSyncUI(true);
  }

  function aaSetAction(label, icon) {
    if (aa.actionLabel === label) return;
    aa.actionLabel = label;
    var btn = $("#aaAction");
    btn.innerHTML = '<span data-icon="' + icon + '"></span> ' + label;
    initIcons(btn);
  }

  function aaSyncUI(force) {
    if (!$("#aaAction")) return;
    if (aa.src === "mic") {
      aaSetAction(mic.active ? "Matikan Mikrofon" : "Aktifkan Mikrofon", mic.active ? "x" : "headphones");
      $("#aaSourceLabel").textContent = "mikrofon";
      $("#aaStageTag").textContent = mic.active ? "aktif" : "menunggu";
      if (force) setMsg("aaStatus", micSupported() ? "Tekan Aktifkan Mikrofon lalu izinkan akses." : "Browser ini tidak mendukung mikrofon. Coba sumber Generator atau Library.", !micSupported());
    } else if (aa.src === "generator") {
      aaSetAction(gen.running ? "Hentikan Nada" : "Putar Nada", gen.running ? "x" : "play");
      $("#aaSourceLabel").textContent = "generator";
      $("#aaStageTag").textContent = gen.running ? "berbunyi" : "diam";
      if (force) setMsg("aaStatus", "Nada generator dianalisis amplitudonya secara langsung.", false);
    } else {
      var playing = lib.playing && !lib.paused;
      aaSetAction(playing ? "Jeda Suara" : (lib.paused ? "Lanjutkan Suara" : "Putar Suara"), playing ? "pause" : "play");
      $("#aaSourceLabel").textContent = "sound library";
      $("#aaStageTag").textContent = playing ? "diputar" : (lib.paused ? "dijeda" : "siap");
      if (force) setMsg("aaStatus", "Pilih suara library lalu putar untuk dianalisis.", false);
    }
    $("#aaFootNote").textContent = aaSourceAnalyser()
      ? "amplitudo sinyal digital relatif · bukan tekanan bunyi"
      : "bukan pengukuran tekanan bunyi";
  }

  function aaActionClick() {
    if (!webAudioSupported()) { setMsg("aaStatus", "Browser ini tidak mendukung Web Audio API.", true); return; }
    if (aa.src === "mic") {
      if (mic.active) {
        micStop();
        setMsg("aaStatus", "Mikrofon dimatikan.", false);
      } else {
        micStart(function (ok) {
          setMsg("aaStatus", ok ? "Mikrofon aktif. Bicara, berbisik, atau bertepuk tangan." : "Mikrofon tidak tersedia. Coba Sound Library atau Sound Generator.", !ok);
          aaSyncUI();
        });
      }
    } else if (aa.src === "generator") {
      if (gen.running) genStop(); else genStart();
    } else {
      if (!$("#aaLibSelect").options.length) aaFillSelect();
      aa.libId = $("#aaLibSelect").value;
      libraryPlay(aa.libId);
    }
    aaSyncUI();
  }

  function drawAmpHistory(ctx, w, h, hist) {
    var baseY = h - 8;
    ctx.save();
    ctx.strokeStyle = "rgba(148,163,184,.22)";
    ctx.beginPath(); ctx.moveTo(0, baseY); ctx.lineTo(w, baseY); ctx.stroke();
    var n = 100;
    var barW = w / n;
    for (var i = 0; i < hist.length; i++) {
      var v = clamp(hist[i] / 0.4, 0, 1);
      var bh = v * (h - 24);
      var x = i * barW;
      var grad = ctx.createLinearGradient(0, baseY - bh, 0, baseY);
      grad.addColorStop(0, "#fbbf24");
      grad.addColorStop(1, "rgba(251,191,36,.22)");
      ctx.fillStyle = grad;
      ctx.fillRect(x + 0.5, baseY - bh, Math.max(1, barW - 1), bh);
    }
    ctx.restore();
  }

  var amplitudeModule = {
    activate: function () {
      if (!aaWaveView) aaWaveView = view($("#ampWave"));
      else aaWaveView.resize();
      if (!aaHistView) aaHistView = view($("#ampHistory"));
      else aaHistView.resize();
      if (!$("#aaLibSelect").options.length) aaFillSelect();
      aaSyncUI(true);
    },
    leave: function () {
      if (aa.src === "mic" && mic.active) micStop();
    },
    frame: function (dt, now) {
      if (!aaWaveView || !aaHistView) return;
      var an = aaSourceAnalyser();
      var td = an ? timeData(an) : null;
      drawBackdrop(aaWaveView.ctx, aaWaveView.w, aaWaveView.h);
      drawWave(aaWaveView.ctx, aaWaveView.w, aaWaveView.h, td, "#fbbf24");
      if (td && now - aa.lastTick > 100) {
        aa.lastTick = now;
        aa.history.push(rmsOf(td));
        if (aa.history.length > 100) aa.history.shift();
      }
      drawBackdrop(aaHistView.ctx, aaHistView.w, aaHistView.h);
      drawAmpHistory(aaHistView.ctx, aaHistView.w, aaHistView.h, aa.history);
      if (now - aaTextAt > 180) {
        aaTextAt = now;
        if (td) {
          var peak = peakOf(td), rms = rmsOf(td);
          var crest = rms > 0.0005 ? peak / rms : 0;
          var lvl = clamp(rms * 320, 0, 100);
          $("#aaLevelFill").style.width = lvl.toFixed(1) + "%";
          $("#aaLevelText").textContent = Math.round(lvl) + "%";
          $("#aaOutPeak").innerHTML = fmt(peak * 100, 0) + " <em>%</em>";
          $("#aaOutRms").innerHTML = fmt(rms * 100, 0) + " <em>%</em>";
          $("#aaOutCrest").innerHTML = crest ? fmt(crest, 2) + " <em>×</em>" : "— <em>×</em>";
          $("#aaOutShape").textContent = classifyShape(td, rms, peak);
        } else {
          $("#aaLevelFill").style.width = "0%";
          $("#aaLevelText").textContent = "0%";
          $("#aaOutPeak").innerHTML = "— <em>%</em>";
          $("#aaOutRms").innerHTML = "— <em>%</em>";
          $("#aaOutCrest").innerHTML = "— <em>×</em>";
          $("#aaOutShape").textContent = "—";
        }
        aaSyncUI();
      }
    }
  };

  /* ==========================================================================
     COMPARE SOUND
     ========================================================================== */
  var compare = {
    a: { src: "library", lib: "gitar", rec: 0, captured: null, capturedLabel: "", buffer: null, meta: null },
    b: { src: "library", lib: "burung", rec: 0, captured: null, capturedLabel: "", buffer: null, meta: null },
    playing: null, playSource: null
  };

  var cmpView = null, cmpSpecAView = null, cmpSpecBView = null;

  function drawBufferSpectrum(specView, meta, color) {
    if (!specView || !meta || !meta.spectrum) return;
    var db = new Float32Array(meta.spectrum.length);
    for (var i = 0; i < meta.spectrum.length; i++) db[i] = 20 * Math.log10(meta.spectrum[i] + 1e-9);
    drawBackdrop(specView.ctx, specView.w, specView.h);
    drawSpectrum(specView.ctx, specView.w, specView.h, db, meta.sampleRate, meta.fftSize, color);
  }

  function slotState(slot) { return slot === "a" ? compare.a : compare.b; }

  function refreshCompareSources() {
    ["a", "b"].forEach(function (slot) {
      var upper = slot.toUpperCase();
      var st = slotState(slot);
      var libSel = $("#cmp" + upper + "Lib");
      if (libSel) {
        var current = libSel.value || st.lib;
        libSel.innerHTML = LIBRARY.map(function (e) {
          return '<option value="' + e.id + '">' + e.name + "</option>";
        }).join("");
        if (current) libSel.value = current;
      }
      var srcSel = $("#cmp" + upper + "Src");
      if (srcSel) {
        var recOpt = srcSel.querySelector('option[value="recording"]');
        if (recOpt) {
          recOpt.disabled = recordings.length === 0;
          recOpt.textContent = recordings.length
            ? "Rekaman mikrofon (" + recordings.length + " tersedia)"
            : "Rekaman mikrofon (belum ada)";
        }
        var libRow = $("#cmp" + upper + "LibRow");
        if (libRow) libRow.hidden = srcSel.value !== "library";
        var recRow = $("#cmp" + upper + "RecRow");
        if (recRow) recRow.hidden = srcSel.value !== "recording";
        var capRow = $("#cmp" + upper + "CapRow");
        if (capRow) capRow.hidden = srcSel.value !== "generator";
        var recSel = $("#cmp" + upper + "Rec");
        if (recSel) {
          recSel.innerHTML = recordings.length
            ? recordings.map(function (rec, i) { return '<option value="' + i + '">' + rec.label + "</option>"; }).join("")
            : '<option value="">Belum ada rekaman</option>';
          if (st.rec >= recordings.length) st.rec = 0;
          recSel.value = String(st.rec || 0);
        }
        var capOut = $("#cmp" + upper + "CapOut");
        if (capOut) capOut.textContent = st.captured ? st.capturedLabel : "belum ditangkap (pakai pengaturan saat ini)";
      }
      var btn = $("#cmpPlay" + upper);
      if (btn) btn.disabled = srcSel && srcSel.value === "recording" && recordings.length === 0;
    });
  }

  function comparePrefill(slot, src) {
    var upper = slot.toUpperCase();
    var st = slotState(slot);
    st.src = src;
    if (src === "recording") st.rec = 0;
    var srcSel = $("#cmp" + upper + "Src");
    if (srcSel) srcSel.value = src;
    refreshCompareSources();
  }

  function renderGeneratorBuffer() {
    var ctx = ensureAudio();
    if (!ctx) return Promise.reject(new Error("Web Audio tidak tersedia"));
    var dur = 0.8;
    var Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (Offline) {
      try {
        var off = new Offline(1, Math.round(ctx.sampleRate * dur), ctx.sampleRate);
        var osc = off.createOscillator();
        osc.type = gen.wave;
        osc.frequency.value = gen.freq;
        var g = off.createGain();
        g.gain.value = genAmpValue();
        osc.connect(g);
        g.connect(off.destination);
        osc.start();
        return off.startRendering();
      } catch (err) { /* fallback di bawah */ }
    }
    var sr = ctx.sampleRate, n = Math.round(sr * dur);
    var buffer = ctx.createBuffer(1, n, sr);
    var ch = buffer.getChannelData(0);
    var amp = genAmpValue();
    for (var i = 0; i < n; i++) {
      var ph = 2 * Math.PI * gen.freq * i / sr;
      var v;
      if (gen.wave === "square") v = Math.sin(ph) >= 0 ? 1 : -1;
      else if (gen.wave === "triangle") v = 2 / Math.PI * Math.asin(Math.sin(ph));
      else v = Math.sin(ph);
      ch[i] = v * amp;
    }
    return Promise.resolve(buffer);
  }

  function getCompareBuffer(slot) {
    var st = slotState(slot);
    if (st.src === "recording") {
      var rec = recordings[st.rec || 0];
      if (!rec || !rec.buffer) return Promise.reject(new Error("rekaman belum tersedia"));
      return Promise.resolve(rec.buffer);
    }
    if (st.src === "library") return loadLibraryBuffer(st.lib);
    if (st.captured) return Promise.resolve(st.captured);
    return renderGeneratorBuffer();
  }

  function captureCompareGen(slot) {
    var st = slotState(slot);
    renderGeneratorBuffer().then(function (buffer) {
      st.captured = buffer;
      st.capturedLabel = fmt(gen.freq, 0) + " Hz · " + (GEN_WAVE_NAMES[gen.wave] || gen.wave) + " · amp " + fmt(gen.amp, 0) + "%";
      refreshCompareSources();
      setMsg("cmpStatus", "Nada " + st.capturedLabel + " disimpan untuk suara " + slot.toUpperCase() + ".", false);
    }).catch(function () {
      setMsg("cmpStatus", "Nada generator tidak dapat ditangkap.", true);
    });
  }

  function renderCompareStats(slot, m) {
    var el = $("#cmpStats" + slot.toUpperCase());
    if (!el) return;
    var per = m.freq ? periodText(m.freq) : { v: "—", u: "ms" };
    el.innerHTML = '<span class="ss-compare-head"><i class="ss-dot ss-dot--' + (slot === "a" ? "cyan" : "amber") + '"></i> Suara ' + slot.toUpperCase() + '</span>' +
      '<dl class="ss-compare-dl">' +
        '<div><dt>Frekuensi dominan</dt><dd>' + (m.freq ? fmt(m.freq, m.freq >= 100 ? 0 : 1) + " Hz" : "—") + '</dd></div>' +
        '<div><dt>Amplitudo RMS</dt><dd>' + fmt(m.rms * 100, 1) + '% <small>relatif</small></dd></div>' +
        '<div><dt>Peak</dt><dd>' + fmt(m.peak * 100, 1) + '%</dd></div>' +
        '<div><dt>Periode</dt><dd>' + (m.freq && m.periodic ? per.v + " " + per.u : "tidak terdeteksi") + '</dd></div>' +
        '<div><dt>Bentuk</dt><dd>' + m.shape + '</dd></div>' +
        '<div><dt>Harmonisa ke-3</dt><dd>' + (m.h3 === null ? "—" : fmt(m.h3, 2) + "×") + '</dd></div>' +
      '</dl>';
  }

  function renderExplanation(ma, mb) {
    var el = $("#cmpExplain");
    if (!el) return;
    var parts = [];
    if (ma.freq && mb.freq) {
      var ratio = ma.freq / mb.freq;
      if (ratio > 1.05) parts.push("<p><strong>Frekuensi dominan:</strong> Suara A lebih tinggi — " + fmt(ma.freq, 0) + " Hz vs " + fmt(mb.freq, 0) + " Hz (±" + fmt(ratio, 1) + "×).</p>");
      else if (ratio < 0.95) parts.push("<p><strong>Frekuensi dominan:</strong> Suara B lebih tinggi — " + fmt(mb.freq, 0) + " Hz vs " + fmt(ma.freq, 0) + " Hz (±" + fmt(1 / ratio, 1) + "×).</p>");
      else parts.push("<p><strong>Frekuensi dominan:</strong> Keduanya hampir sama (sekitar " + fmt(ma.freq, 0) + " Hz).</p>");
    } else {
      parts.push("<p><strong>Frekuensi dominan:</strong> tidak dapat ditentukan pada salah satu suara.</p>");
    }
    if (ma.rms > 0 && mb.rms > 0) {
      var ampRatio = ma.rms / mb.rms;
      if (ampRatio > 1.1) parts.push("<p><strong>Amplitudo RMS:</strong> A lebih besar ±" + fmt(ampRatio, 1) + "× daripada B (" + fmt(ma.rms * 100, 1) + "% vs " + fmt(mb.rms * 100, 1) + "%).</p>");
      else if (ampRatio < 0.9) parts.push("<p><strong>Amplitudo RMS:</strong> B lebih besar ±" + fmt(1 / ampRatio, 1) + "× daripada A (" + fmt(mb.rms * 100, 1) + "% vs " + fmt(ma.rms * 100, 1) + "%).</p>");
      else parts.push("<p><strong>Amplitudo RMS:</strong> Keduanya hampir sama (" + fmt(ma.rms * 100, 1) + "% vs " + fmt(mb.rms * 100, 1) + "%).</p>");
    }
    parts.push("<p><strong>Bentuk gelombang:</strong> A " + ma.shape.toLowerCase() + ", B " + mb.shape.toLowerCase() + ".</p>");
    if (ma.h3 !== null && mb.h3 !== null) {
      parts.push("<p><strong>Harmonisa ke-3:</strong> " + fmt(ma.h3, 2) + "× vs " + fmt(mb.h3, 2) + "× dari fundamental. Nilai besar menandakan gelombang tidak murni sinusoidal (misalnya kotak).</p>");
    }
    parts.push('<p class="ss-explain-foot">Frekuensi dominan hanyalah puncak tertinggi spektrum; suara dapat mengandung banyak frekuensi lain. Amplitudo di sini relatif terhadap skala digital perangkat, bukan tekanan bunyi terkalibrasi.</p>');
    el.innerHTML = parts.join("");
    el.hidden = false;
  }

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

  function drawCompare(bufA, bufB) {
    if (!cmpView) return;
    var ctx = cmpView.ctx, w = cmpView.w, h = cmpView.h;
    drawBackdrop(ctx, w, h);
    ctx.strokeStyle = "rgba(148,163,184,.22)";
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

    function peakOfBuffer(buf) {
      var data = buf.getChannelData(0), p = 0;
      for (var i = 0; i < data.length; i += 7) { var v = Math.abs(data[i]); if (v > p) p = v; }
      return p;
    }
    var scale = Math.max(peakOfBuffer(bufA), peakOfBuffer(bufB), 1e-6);

    function drawBuf(buf, color) {
      var data = buf.getChannelData(0);
      var n = Math.min(data.length, 5000);
      var step = data.length / n;
      ctx.beginPath();
      for (var i = 0; i < n; i++) {
        var x = (i / (n - 1)) * w;
        var y = h / 2 - data[Math.floor(i * step)] / scale * (h / 2 - 12);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.92;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    drawBuf(bufA, "#22d3ee");
    drawBuf(bufB, "#fbbf24");
  }

  function runCompare() {
    setMsg("cmpStatus", "Menganalisis kedua suara…", false);
    $("#cmpStageTag").textContent = "menganalisis…";
    Promise.all([getCompareBuffer("a"), getCompareBuffer("b")]).then(function (bufs) {
      var ma = analyzeBuffer(bufs[0]);
      var mb = analyzeBuffer(bufs[1]);
      compare.a.buffer = bufs[0]; compare.a.meta = ma;
      compare.b.buffer = bufs[1]; compare.b.meta = mb;
      renderCompareStats("a", ma);
      renderCompareStats("b", mb);
      drawCompare(bufs[0], bufs[1]);
      drawBufferSpectrum(cmpSpecAView, ma, "#22d3ee");
      drawBufferSpectrum(cmpSpecBView, mb, "#fbbf24");
      renderExplanation(ma, mb);
      $("#cmpEmpty").hidden = true;
      $("#cmpStageTag").textContent = "selesai dianalisis";
      setMsg("cmpStatus", "Perbandingan selesai. Lihat waveform dan penjelasan di bawah.", false);
      syncPlayButtons();
    }).catch(function (err) {
      $("#cmpStageTag").textContent = "gagal";
      setMsg("cmpStatus", "Tidak bisa membandingkan: " + (err && err.message ? err.message : "sumber tidak tersedia") + ".", true);
    });
  }

  function syncPlayButtons() {
    ["a", "b"].forEach(function (slot) {
      var btn = $("#cmpPlay" + slot.toUpperCase());
      if (!btn) return;
      var playing = compare.playing === slot;
      btn.innerHTML = playing
        ? '<span data-icon="x"></span> Hentikan ' + slot.toUpperCase()
        : '<span data-icon="play"></span> Putar ' + slot.toUpperCase();
      initIcons(btn);
    });
  }

  function stopComparePlay() {
    if (compare.playSource) {
      try { compare.playSource.onended = null; } catch (err) {}
      try { compare.playSource.stop(); } catch (err2) {}
      try { compare.playSource.disconnect(); } catch (err3) {}
    }
    compare.playSource = null;
    compare.playing = null;
    syncPlayButtons();
  }

  function comparePlay(slot) {
    if (compare.playing === slot) { stopComparePlay(); return; }
    getCompareBuffer(slot).then(function (buffer) {
      var ctx = ensureAudio();
      if (!ctx) return;
      genStop();
      libraryStop();
      stopComparePlay();
      var src = ctx.createBufferSource();
      src.buffer = buffer;
      var g = ctx.createGain();
      g.gain.value = 0.5;
      src.connect(g);
      g.connect(engine.master);
      src.onended = function () {
        if (compare.playSource === src) {
          compare.playSource = null;
          compare.playing = null;
          syncPlayButtons();
        }
      };
      src.start();
      compare.playSource = src;
      compare.playing = slot;
      syncPlayButtons();
    }).catch(function (err) {
      setMsg("cmpStatus", "Suara " + slot.toUpperCase() + " tidak bisa diputar: " + (err && err.message ? err.message : "sumber tidak tersedia") + ".", true);
    });
  }

  var compareModule = {
    activate: function () {
      if (!cmpView) cmpView = view($("#cmpCanvas"));
      else cmpView.resize();
      if (!cmpSpecAView) cmpSpecAView = view($("#cmpSpecA"));
      else cmpSpecAView.resize();
      if (!cmpSpecBView) cmpSpecBView = view($("#cmpSpecB"));
      else cmpSpecBView.resize();
      refreshCompareSources();
      syncPlayButtons();
      if (compare.a.buffer && compare.b.buffer) {
        drawCompare(compare.a.buffer, compare.b.buffer);
        if (compare.a.meta) drawBufferSpectrum(cmpSpecAView, compare.a.meta, "#22d3ee");
        if (compare.b.meta) drawBufferSpectrum(cmpSpecBView, compare.b.meta, "#fbbf24");
      }
    },
    leave: function () {
      stopComparePlay();
    }
  };

  /* ==========================================================================
     SOUND CHALLENGE
     ========================================================================== */
  var challenge = {
    done: [false, false, false, false, false, false],
    tried: [false, false, false, false, false, false],
    capLow: null, capHigh: null,
    capWaveA: null, capWaveB: null,
    ch5Answer: null,
    mystery: null
  };

  function chScore() { return challenge.done.filter(Boolean).length * 20; }

  function chFeedback(n, ok, title, html) {
    var fb = $("#chFb" + n);
    if (!fb) return;
    fb.hidden = false;
    fb.className = "ch-feedback " + (ok ? "is-correct" : "is-wrong");
    fb.innerHTML = "<strong>" + title + "</strong><span>" + html + "</span>";
    if (ok) challenge.done[n - 1] = true;
    else challenge.tried[n - 1] = true;
    syncChallengeScore();
  }

  function syncChallengeScore() {
    if (!$("#chScore")) return;
    var score = chScore();
    $("#chScore").textContent = score;
    $("#chBar").style.width = score + "%";
    for (var n = 1; n <= 6; n++) {
      var st = $("#chStatus" + n);
      if (!st) continue;
      st.textContent = challenge.done[n - 1] ? "selesai" : (challenge.tried[n - 1] ? "belum tepat" : "belum");
      st.className = "ch-status" + (challenge.done[n - 1] ? " is-done" : (challenge.tried[n - 1] ? " is-tried" : ""));
    }
    var sum = $("#chSummary");
    var doneCount = challenge.done.filter(Boolean).length;
    if (doneCount === 6) {
      sum.hidden = false;
      sum.innerHTML = '<strong>Semua tantangan selesai!</strong> Skor akhir <b>120/120</b> — kamu berhasil membuktikan hubungan frekuensi–periode, level sinyal, harmonisa, perbandingan frekuensi dominan, dan mengenali sumber suara dari data audio nyata.';
    } else if (doneCount > 0) {
      sum.hidden = false;
      sum.innerHTML = "Skor sementara <b>" + score + "/120</b> · " + doneCount + " dari 6 tantangan selesai.";
    } else {
      sum.hidden = true;
      sum.innerHTML = "";
    }
  }

  function syncChallengeButtons() {
    var on = gen.running;
    ["chCapLow", "chCapHigh", "chCapWaveA", "chCapWaveB"].forEach(function (id) {
      var b = $("#" + id);
      if (b) b.disabled = !on;
    });
  }

  function captureGenSnapshot() {
    if (!gen.running || !gen.analyser || !engine.ctx) return null;
    var td = timeData(gen.analyser);
    var fd = freqData(gen.analyser);
    var dom = dominantPeak(fd, engine.ctx.sampleRate, gen.analyser.fftSize);
    return {
      peak: peakOf(td), rms: rmsOf(td),
      freq: dom ? dom.freq : null,
      wave: gen.wave, setFreq: gen.freq, amp: gen.amp
    };
  }

  function harmonic3(analyser, f0) {
    if (!analyser || !engine.ctx) return null;
    var fd = freqData(analyser);
    var binHz = engine.ctx.sampleRate / analyser.fftSize;
    function maxAround(f) {
      var bin = Math.round(f / binHz), best = -Infinity;
      for (var k = Math.max(1, bin - 2); k <= Math.min(fd.length - 1, bin + 2); k++) best = Math.max(best, fd[k]);
      return best;
    }
    var h1 = maxAround(f0), h3 = maxAround(3 * f0);
    if (!isFinite(h1) || !isFinite(h3)) return null;
    return h3 - h1;
  }

  function checkChallenge1() {
    if (!gen.running) {
      chFeedback(1, false, "Nada belum diputar", "Buka Sound Generator, atur frekuensi ke 440 Hz, lalu tekan <strong>Putar</strong> agar sinyalnya dapat diukur.");
      return;
    }
    var snap = captureGenSnapshot();
    if (!snap || !snap.freq) {
      chFeedback(1, false, "Sinyal belum terbaca", "Pastikan nada sedang berbunyi dan volume keluaran tidak nol.");
      return;
    }
    var diff = Math.abs(snap.freq - 440);
    if (diff <= 10) {
      chFeedback(1, true, "Tepat!", "Frekuensi dominan terukur <strong>" + fmt(snap.freq, 1) + " Hz</strong> (target 440 Hz).");
    } else {
      chFeedback(1, false, "Belum tepat", "Frekuensi dominan terukur <strong>" + fmt(snap.freq, 1) + " Hz</strong>, selisih " + fmt(diff, 1) + " Hz dari 440 Hz. Geser slider frekuensi ke 440 Hz lalu periksa lagi.");
    }
  }

  function checkChallenge2() {
    if (!gen.running) {
      chFeedback(2, false, "Nada belum diputar", "Putar nada terlebih dahulu di Sound Generator.");
      return;
    }
    var snap = captureGenSnapshot();
    if (!snap || !snap.freq) {
      chFeedback(2, false, "Sinyal belum terbaca", "Pastikan nada berbunyi dan volume tidak nol.");
      return;
    }
    if (snap.freq > 500) {
      chFeedback(2, true, "Berhasil!", "Frekuensi dominan terukur <strong>" + fmt(snap.freq, 1) + " Hz</strong> — di atas 500 Hz.");
    } else {
      chFeedback(2, false, "Belum melewati 500 Hz", "Terukur <strong>" + fmt(snap.freq, 1) + " Hz</strong>. Naikkan frekuensi melewati 500 Hz lalu periksa lagi.");
    }
  }

  function captureLevel(which) {
    var snap = captureGenSnapshot();
    if (!snap) {
      var out = $("#" + (which === "low" ? "chCapLowOut" : "chCapHighOut"));
      if (out) out.textContent = "putar nada dulu";
      return;
    }
    if (which === "low") {
      challenge.capLow = snap;
      $("#chCapLowOut").textContent = "peak " + fmt(snap.peak * 100, 1) + "% · amp " + fmt(snap.amp, 0) + "%";
    } else {
      challenge.capHigh = snap;
      $("#chCapHighOut").textContent = "peak " + fmt(snap.peak * 100, 1) + "% · amp " + fmt(snap.amp, 0) + "%";
    }
  }

  function checkChallenge3() {
    if (!challenge.capLow || !challenge.capHigh) {
      chFeedback(3, false, "Data belum lengkap", "Tangkap level A (amplitudo rendah) dan level B (amplitudo tinggi) terlebih dahulu.");
      return;
    }
    var low = challenge.capLow.peak, high = challenge.capHigh.peak;
    var ratio = low > 0 ? high / low : 0;
    var ordered = challenge.capLow.amp < challenge.capHigh.amp;
    if (ordered && ratio >= 1.8) {
      chFeedback(3, true, "Terbukti!", "Peak sinyal naik dari <strong>" + fmt(low * 100, 1) + "%</strong> ke <strong>" + fmt(high * 100, 1) + "%</strong> (≈" + fmt(ratio, 1) + "×) saat amplitudo dinaikkan dari " + fmt(challenge.capLow.amp, 0) + "% ke " + fmt(challenge.capHigh.amp, 0) + "%.");
    } else if (!ordered) {
      chFeedback(3, false, "Urutan terbalik", "Tangkapan A harus pada amplitudo lebih rendah daripada tangkapan B (" + fmt(challenge.capLow.amp, 0) + "% vs " + fmt(challenge.capHigh.amp, 0) + "%). Ulangi tangkapan.");
    } else {
      chFeedback(3, false, "Perbedaannya belum cukup", "Peak " + fmt(low * 100, 1) + "% → " + fmt(high * 100, 1) + "% (≈" + fmt(ratio, 1) + "×). Pastikan nada sedang berbunyi saat menangkap dan amplitudo benar-benar berbeda jauh.");
    }
  }

  function captureSpectrum(which) {
    var snap = captureGenSnapshot();
    if (!snap) {
      var out = $("#" + (which === "a" ? "chCapWaveAOut" : "chCapWaveBOut"));
      if (out) out.textContent = "putar nada dulu";
      return;
    }
    var h3 = harmonic3(gen.analyser, gen.freq);
    snap.h3db = h3;
    if (which === "a") {
      challenge.capWaveA = snap;
      $("#chCapWaveAOut").textContent = snap.wave + " · 3f " + (h3 === null ? "—" : fmt(h3, 1) + " dB");
    } else {
      challenge.capWaveB = snap;
      $("#chCapWaveBOut").textContent = snap.wave + " · 3f " + (h3 === null ? "—" : fmt(h3, 1) + " dB");
    }
  }

  function checkChallenge4() {
    var A = challenge.capWaveA, B = challenge.capWaveB;
    if (!A || !B) {
      chFeedback(4, false, "Data belum lengkap", "Tangkap spektrum A dan spektrum B terlebih dahulu.");
      return;
    }
    if (A.wave === B.wave) {
      chFeedback(4, false, "Bentuk masih sama", "Kedua tangkapan memakai bentuk <strong>" + A.wave + "</strong>. Ubah bentuk gelombang di Sound Generator di antara dua tangkapan.");
      return;
    }
    if (Math.abs(A.setFreq - B.setFreq) > 5) {
      chFeedback(4, false, "Frekuensinya berbeda", "Gunakan frekuensi yang sama untuk kedua tangkapan (" + fmt(A.setFreq, 0) + " Hz vs " + fmt(B.setFreq, 0) + " Hz).");
      return;
    }
    var sine = A.wave === "sine" ? A : (B.wave === "sine" ? B : null);
    var square = A.wave === "square" ? A : (B.wave === "square" ? B : null);
    if (!sine || !square) {
      chFeedback(4, false, "Gunakan Sine dan Square", "Tangkapan saat ini: " + A.wave + " dan " + B.wave + ". Coba satu kali dengan Sine dan satu kali dengan Square.");
      return;
    }
    if (sine.h3db === null || square.h3db === null) {
      chFeedback(4, false, "Spektrum tidak terbaca", "Pastikan nada berbunyi cukup keras saat menangkap.");
      return;
    }
    var diff = square.h3db - sine.h3db;
    if (diff >= 8) {
      chFeedback(4, true, "Terbukti!", "Harmonisa ke-3: Sine <strong>" + fmt(sine.h3db, 1) + " dB</strong> di bawah fundamental, Square <strong>" + fmt(square.h3db, 1) + " dB</strong> (selisih " + fmt(diff, 1) + " dB). Gelombang kotak memang kaya harmonisa ganjil, sedangkan sinus hampir murni satu frekuensi.");
    } else {
      chFeedback(4, false, "Perbedaannya belum jelas", "Selisih harmonisa ke-3 hanya " + fmt(diff, 1) + " dB. Pastikan satu tangkapan benar-benar Sine dan satu Square pada frekuensi yang sama, lalu ulangi.");
    }
  }

  function checkChallenge5() {
    if (!challenge.ch5Answer) {
      chFeedback(5, false, "Pilih dulu", "Tentukan A (Piano) atau B (Kicau burung) sebagai suara dengan frekuensi dominan lebih tinggi.");
      return;
    }
    Promise.all([analyzeLibrary("piano"), analyzeLibrary("burung")]).then(function (res) {
      var piano = res[0], bird = res[1];
      if (!piano.freq || !bird.freq) {
        chFeedback(5, false, "Gagal menganalisis", "File audio library tidak dapat dimuat. Pastikan halaman disajikan lewat server lokal.");
        return;
      }
      var higher = bird.freq > piano.freq ? "b" : "a";
      var ok = challenge.ch5Answer === higher;
      chFeedback(5, ok, ok ? "Benar!" : "Belum tepat",
        "Piano: frekuensi dominan <strong>" + fmt(piano.freq, 0) + " Hz</strong>; kicau burung: <strong>" + fmt(bird.freq, 0) + " Hz</strong>. " +
        (ok ? "Pilihanmu sesuai data." : "Suara " + higher.toUpperCase() + " (" + (higher === "b" ? "kicau burung" : "piano") + ") yang lebih tinggi."));
    }).catch(function () {
      chFeedback(5, false, "Gagal menganalisis", "File audio library tidak dapat dimuat. Pastikan halaman disajikan lewat server lokal.");
    });
  }

  /* ---------- Tantangan 6: tebak sumber suara ---------- */
  function newMystery() {
    var correct = LIBRARY[Math.floor(Math.random() * LIBRARY.length)];
    var options = [correct];
    var guard = 0;
    while (options.length < 4 && guard < 200) {
      guard++;
      var cand = LIBRARY[Math.floor(Math.random() * LIBRARY.length)];
      if (!options.some(function (o) { return o.id === cand.id; })) options.push(cand);
    }
    for (var i = options.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = options[i]; options[i] = options[j]; options[j] = t;
    }
    challenge.mystery = { id: correct.id, name: correct.name, options: options, answer: null, played: false };
    renderMysteryOptions();
    var st = $("#chMysteryState");
    if (st) st.textContent = "belum diputar";
  }

  function renderMysteryOptions() {
    var box = $("#ch6Options");
    if (!box || !challenge.mystery) return;
    box.innerHTML = challenge.mystery.options.map(function (o, i) {
      return '<button class="ch-option" type="button" data-ch6-opt="' + o.id + '"><b>' + String.fromCharCode(65 + i) + "</b> " + o.name + "</button>";
    }).join("");
    $$("#ch6Options [data-ch6-opt]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (!challenge.mystery) return;
        challenge.mystery.answer = b.getAttribute("data-ch6-opt");
        $$("#ch6Options [data-ch6-opt]").forEach(function (o) { o.classList.toggle("is-active", o === b); });
      });
    });
  }

  function playMystery() {
    if (!challenge.mystery) newMystery();
    challenge.mystery.played = true;
    var st = $("#chMysteryState");
    if (st) st.textContent = "sedang diputar…";
    libraryStart(challenge.mystery.id, 0);
  }

  function checkChallenge6() {
    if (!challenge.mystery) newMystery();
    var m = challenge.mystery;
    if (!m.played) {
      chFeedback(6, false, "Belum diputar", "Tekan <strong>Putar suara misteri</strong> terlebih dahulu, lalu dengarkan.");
      return;
    }
    if (!m.answer) {
      chFeedback(6, false, "Pilih dulu", "Dengarkan suaranya, lalu pilih salah satu jawaban.");
      return;
    }
    var ok = m.answer === m.id;
    var chosen = (m.options.filter(function (o) { return o.id === m.answer; })[0] || {}).name || "?";
    analyzeLibrary(m.id).then(function (meta) {
      chFeedback(6, ok, ok ? "Benar!" : "Belum tepat",
        "Suara misteri adalah <strong>" + m.name + "</strong>" + (ok ? " — jawabanmu tepat." : " (jawabanmu: " + chosen + ").") +
        (meta.freq ? " Frekuensi dominannya ≈ <strong>" + fmt(meta.freq, 0) + " Hz</strong>." : "") +
        " Tekan Ulangi Tantangan untuk memilih suara misteri berikutnya.");
    });
  }

  function resetChallenge() {
    challenge = {
      done: [false, false, false, false, false, false],
      tried: [false, false, false, false, false, false],
      capLow: null, capHigh: null,
      capWaveA: null, capWaveB: null,
      ch5Answer: null,
      mystery: null
    };
    for (var n = 1; n <= 6; n++) {
      var fb = $("#chFb" + n);
      if (fb) { fb.hidden = true; fb.innerHTML = ""; fb.className = "ch-feedback"; }
    }
    $("#chCapLowOut").textContent = "belum";
    $("#chCapHighOut").textContent = "belum";
    $("#chCapWaveAOut").textContent = "belum";
    $("#chCapWaveBOut").textContent = "belum";
    $$("#ch5Options [data-ch5-opt]").forEach(function (o) { o.classList.remove("is-active"); });
    newMystery();
    syncChallengeScore();
  }

  var challengeModule = {
    activate: function () { syncChallengeButtons(); },
    leave: function () {}
  };

  /* ==========================================================================
     MODUL GENERATOR (canvas)
     ========================================================================== */
  var genView = null, genTextAt = 0;

  var generatorModule = {
    activate: function () {
      if (!genView) genView = view($("#sgCanvas"));
      else genView.resize();
      syncGenUI();
    },
    leave: function () {},
    frame: function (dt, now) {
      if (!genView) return;
      var td = gen.running && gen.analyser ? timeData(gen.analyser) : null;
      drawBackdrop(genView.ctx, genView.w, genView.h);
      drawWave(genView.ctx, genView.w, genView.h, td, "#22d3ee");
      if (now - genTextAt > 150) {
        genTextAt = now;
        var rms = td ? rmsOf(td) : 0;
        var lvl = clamp(rms * 320, 0, 100);
        $("#sgLevelFill").style.width = lvl.toFixed(1) + "%";
        $("#sgLevelText").textContent = Math.round(lvl) + "%";
      }
    }
  };

  /* ==========================================================================
     TAB, LOOP, DAN INISIALISASI
     ========================================================================== */
  var modules = {
    "live-sound": liveSoundModule,
    "sound-library": libraryModule,
    "sound-generator": generatorModule,
    "live-analysis": analysisModule,
    "amplitude-analyzer": amplitudeModule,
    "compare-sound": compareModule,
    "sound-challenge": challengeModule
  };
  var currentTab = "live-sound";

  function showTab(id) {
    if (!modules[id] || id === currentTab) return;
    var prev = modules[currentTab];
    if (prev && prev.leave) prev.leave();
    currentTab = id;
    $$(".ss-panel").forEach(function (p) {
      var active = p.getAttribute("data-ss-panel") === id;
      p.hidden = !active;
      p.classList.toggle("is-active", active);
    });
    $$(".ss-tab").forEach(function (t) {
      var active = t.getAttribute("data-ss-tab") === id;
      t.classList.toggle("is-active", active);
      t.setAttribute("aria-selected", String(active));
      t.tabIndex = active ? 0 : -1;
    });
    var mod = modules[id];
    if (mod.activate) mod.activate();
  }

  function initTabs() {
    var tabs = $$(".ss-tab");
    tabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () { showTab(tab.getAttribute("data-ss-tab")); });
      tab.addEventListener("keydown", function (e) {
        var next = null;
        if (e.key === "ArrowRight") next = (index + 1) % tabs.length;
        else if (e.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = tabs.length - 1;
        if (next === null) return;
        e.preventDefault();
        tabs[next].focus();
        showTab(tabs[next].getAttribute("data-ss-tab"));
      });
    });
  }

  var rafStarted = false, lastTs = 0;

  function startLoop() {
    if (rafStarted) return;
    rafStarted = true;
    function tick(ts) {
      window.requestAnimationFrame(tick);
      if (document.hidden) { lastTs = ts; return; }
      var dt = lastTs ? Math.min(0.05, Math.max(0, (ts - lastTs) / 1000)) : 0;
      lastTs = ts;
      var mod = modules[currentTab];
      if (mod && mod.frame) mod.frame(dt, ts);
    }
    window.requestAnimationFrame(tick);
  }

  function init() {
    if (!$(".ss-tab")) return;

    renderLibraryGrid();
    laPopulateSelect();
    refreshCompareSources();
    syncGenUI();
    syncMicUI();
    syncChallengeScore();
    syncChallengeButtons();
    initTabs();

    /* Generator */
    $("#sgFreq").addEventListener("input", function () { gen.freq = parseFloat($("#sgFreq").value); genUpdate(); syncGenUI(); });
    $("#sgAmp").addEventListener("input", function () { gen.amp = parseFloat($("#sgAmp").value); genUpdate(); syncGenUI(); });
    $("#sgVol").addEventListener("input", function () { gen.vol = parseFloat($("#sgVol").value); genUpdate(); syncGenUI(); });
    $$("[data-sg-wave]").forEach(function (b) {
      b.addEventListener("click", function () {
        gen.wave = b.getAttribute("data-sg-wave");
        genUpdate();
        syncGenUI();
      });
    });
    $("#sgPlay").addEventListener("click", genStart);
    $("#sgStop").addEventListener("click", function () { genStop(); });

    /* Live Sound */
    $("#lsStart").addEventListener("click", function () { micStart(); });
    $("#lsRecord").addEventListener("click", micToggleRecord);
    $("#lsPause").addEventListener("click", micTogglePause);
    $("#lsStop").addEventListener("click", micStopAll);
    $("#lsReplay").addEventListener("click", micReplay);
    $("#lsToCompare").addEventListener("click", micSendToCompare);
    $("#lsVol").addEventListener("input", function () {
      var v = parseFloat($("#lsVol").value);
      $("#lsVolOut").textContent = v + "%";
      updateRangeFill($("#lsVol"));
      if (playback.gain) playback.gain.gain.value = v / 100 * 0.8;
      if (playback.audio) playback.audio.volume = clamp(v / 100, 0, 1);
    });

    /* Sound Library */
    $$("#libChips [data-lib-cat]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        libFilter = chip.getAttribute("data-lib-cat");
        $$("#libChips .ss-chip").forEach(function (c) { c.classList.toggle("is-active", c === chip); });
        renderLibraryGrid();
      });
    });

    /* Live Analysis */
    $$("[data-la-src]").forEach(function (b) {
      b.addEventListener("click", function () { laSelectSource(b.getAttribute("data-la-src")); });
    });
    $("#laAction").addEventListener("click", laActionClick);
    $("#laLibSelect").addEventListener("change", function () { analysis.libId = $("#laLibSelect").value; });

    /* Amplitude Analyzer */
    $$("[data-aa-src]").forEach(function (b) {
      b.addEventListener("click", function () { aaSelectSource(b.getAttribute("data-aa-src")); });
    });
    $("#aaAction").addEventListener("click", aaActionClick);
    $("#aaLibSelect").addEventListener("change", function () { aa.libId = $("#aaLibSelect").value; });

    /* Compare */
    ["a", "b"].forEach(function (slot) {
      var upper = slot.toUpperCase();
      $("#cmp" + upper + "Src").addEventListener("change", function () {
        slotState(slot).src = $("#cmp" + upper + "Src").value;
        $("#cmp" + upper + "LibRow").hidden = slotState(slot).src !== "library";
        refreshCompareSources();
      });
      $("#cmp" + upper + "Lib").addEventListener("change", function () {
        slotState(slot).lib = $("#cmp" + upper + "Lib").value;
      });
      $("#cmp" + upper + "Rec").addEventListener("change", function () {
        slotState(slot).rec = parseInt($("#cmp" + upper + "Rec").value, 10) || 0;
      });
      $("#cmp" + upper + "Cap").addEventListener("click", function () { captureCompareGen(slot); });
      $("#cmpPlay" + upper).addEventListener("click", function () { comparePlay(slot); });
    });
    $("#cmpRun").addEventListener("click", runCompare);

    /* Challenge */
    $("#chCheck1").addEventListener("click", checkChallenge1);
    $("#chCheck2").addEventListener("click", checkChallenge2);
    $("#chCheck3").addEventListener("click", checkChallenge3);
    $("#chCheck4").addEventListener("click", checkChallenge4);
    $("#chCheck5").addEventListener("click", checkChallenge5);
    $("#chCapLow").addEventListener("click", function () { captureLevel("low"); });
    $("#chCapHigh").addEventListener("click", function () { captureLevel("high"); });
    $("#chCapWaveA").addEventListener("click", function () { captureSpectrum("a"); });
    $("#chCapWaveB").addEventListener("click", function () { captureSpectrum("b"); });
    $("#chPlay5A").addEventListener("click", function () { libraryStart("piano", 0); });
    $("#chPlay5B").addEventListener("click", function () { libraryStart("burung", 0); });
    $$("#ch5Options [data-ch5-opt]").forEach(function (b) {
      b.addEventListener("click", function () {
        challenge.ch5Answer = b.getAttribute("data-ch5-opt");
        $$("#ch5Options [data-ch5-opt]").forEach(function (o) { o.classList.toggle("is-active", o === b); });
      });
    });
    $("#chReset").addEventListener("click", resetChallenge);
    $("#chPlayMystery").addEventListener("click", playMystery);
    $("#chCheck6").addEventListener("click", checkChallenge6);

    /* Tautan bantuan di dalam pesan */
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var goto = t.closest("[data-goto-tab]");
      if (goto) { e.preventDefault(); showTab(goto.getAttribute("data-goto-tab")); return; }
      var openGen = t.closest("[data-open-gen]");
      if (openGen) { e.preventDefault(); showTab("sound-generator"); }
    });

    window.addEventListener("resize", function () {
      canvasViews.forEach(function (v) { v.resize(); });
    });

    if (modules[currentTab] && modules[currentTab].activate) modules[currentTab].activate();
    newMystery();
    startLoop();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
