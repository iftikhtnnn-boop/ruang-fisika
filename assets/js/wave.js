/* ==========================================================================
   Ruang Fisika — Canvas wave simulations
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function setupCanvas(canvas) {
    var ctx = canvas.getContext("2d");
    var state = { w: 0, h: 0, dpr: 1 };
    function resize() {
      var rect = canvas.getBoundingClientRect();
      state.dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.w = Math.max(1, rect.width);
      state.h = Math.max(1, rect.height);
      canvas.width = Math.round(state.w * state.dpr);
      canvas.height = Math.round(state.h * state.dpr);
      ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
      if (typeof state.onResize === "function") state.onResize();
    }
    if ("ResizeObserver" in window) {
      new ResizeObserver(resize).observe(canvas);
    } else {
      window.addEventListener("resize", resize);
    }
    resize();
    state.ctx = ctx;
    state.resize = resize;
    return state;
  }

  /* ---------- Decorative hero wave ---------- */
  function initHeroWave(canvas) {
    var s = setupCanvas(canvas);
    var ctx = s.ctx;
    var t = 0;
    var last = performance.now();

    function draw(now) {
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!reduceMotion) t += dt;

      var w = s.w, h = s.h, cy = h / 2;
      ctx.clearRect(0, 0, w, h);

      // grid
      ctx.strokeStyle = "rgba(148,163,184,0.08)";
      ctx.lineWidth = 1;
      for (var x = 0; x <= w; x += 42) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (var y = 0; y <= h; y += 42) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // center line
      ctx.strokeStyle = "rgba(148,163,184,0.2)";
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // faint back wave
      drawWave(ctx, w, cy, 0.62, 0.013, 2.2, t * 1.4, "rgba(16,185,129,0.35)", 1.5, false);
      // main wave
      drawWave(ctx, w, cy, 0.72, 0.0105, 1.9, t, "rgba(34,211,238,0.95)", 2.4, true);

      // moving crest markers
      var amp = h * 0.22;
      for (var i = 0; i < 7; i++) {
        var px = ((i / 7) * w + (t * 26) % (w / 7));
        var py = cy - Math.sin((px / w) * Math.PI * 4 - t * 1.9) * amp;
        ctx.beginPath();
        ctx.fillStyle = i % 2 === 0 ? "rgba(103,232,249,0.85)" : "rgba(52,211,153,0.8)";
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      requestAnimationFrame(draw);
    }

    function drawWave(c, w, cy, ampRatio, k, omega, time, color, width, glow) {
      var amp = s.h * ampRatio * 0.52;
      c.beginPath();
      for (var x = 0; x <= w; x += 2) {
        var y = cy + Math.sin(x * k - time * omega) * amp;
        if (x === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.strokeStyle = color;
      c.lineWidth = width;
      c.lineCap = "round";
      if (glow) {
        c.shadowColor = color;
        c.shadowBlur = 16;
      }
      c.stroke();
      c.shadowBlur = 0;
    }

    requestAnimationFrame(draw);
  }

  /* ---------- Full wave laboratory ---------- */
  function initWaveLab(canvas) {
    var s = setupCanvas(canvas);
    var ctx = s.ctx;

    var els = {
      amp: document.getElementById("waveAmp"),
      freq: document.getElementById("waveFreq"),
      speed: document.getElementById("waveSpeed"),
      ampOut: document.getElementById("waveAmpOut"),
      freqOut: document.getElementById("waveFreqOut"),
      speedOut: document.getElementById("waveSpeedOut"),
      lambda: document.getElementById("lambdaOut"),
      period: document.getElementById("periodOut"),
      freqRead: document.getElementById("freqReadOut"),
      speedRead: document.getElementById("speedReadOut"),
      play: document.getElementById("wavePlay"),
      reset: document.getElementById("waveReset"),
      formula: document.getElementById("waveFormulaOut")
    };

    var state = {
      amp: 1.2,
      freq: 1.5,
      speed: 4,
      running: true,
      t: 0
    };
    var last = performance.now();

    function lambda() { return state.speed / state.freq; }

    function paintSlider(input, value, min, max) {
      if (!input) return;
      var pct = ((value - min) / (max - min)) * 100;
      input.style.setProperty("--fill", pct + "%");
    }

    function updateUI() {
      var lm = lambda();
      var period = 1 / state.freq;
      if (els.ampOut) els.ampOut.textContent = state.amp.toFixed(1) + " m";
      if (els.freqOut) els.freqOut.textContent = state.freq.toFixed(1) + " Hz";
      if (els.speedOut) els.speedOut.textContent = state.speed.toFixed(1) + " m/s";
      if (els.lambda) els.lambda.innerHTML = lm.toFixed(2) + "<em>m</em>";
      if (els.period) els.period.innerHTML = period.toFixed(2) + "<em>s</em>";
      if (els.freqRead) els.freqRead.innerHTML = state.freq.toFixed(1) + "<em>Hz</em>";
      if (els.speedRead) els.speedRead.innerHTML = state.speed.toFixed(1) + "<em>m/s</em>";
      if (els.formula) els.formula.textContent = "λ = " + state.speed.toFixed(1) + " ÷ " + state.freq.toFixed(1) + " = " + lm.toFixed(2) + " m";
      paintSlider(els.amp, state.amp, 0.4, 2.5);
      paintSlider(els.freq, state.freq, 0.5, 4);
      paintSlider(els.speed, state.speed, 1, 8);
    }

    function draw() {
      var w = s.w, h = s.h;
      var cy = h / 2;
      var viewMeters = w < 520 ? 10 : 16;
      var scaleX = w / viewMeters;
      var scaleY = Math.max(18, (h / 2 - 42) / 2.5);
      var lm = lambda();
      var lambdaPx = lm * scaleX;

      ctx.clearRect(0, 0, w, h);

      // background wash
      var bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "rgba(7,29,46,0.55)");
      bg.addColorStop(1, "rgba(5,13,24,0.55)");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // meter grid
      ctx.strokeStyle = "rgba(148,163,184,0.09)";
      ctx.lineWidth = 1;
      var step = viewMeters <= 10 ? 1 : 2;
      for (var m = 0; m <= viewMeters; m += step) {
        var x = m * scaleX;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
        ctx.fillStyle = "rgba(148,163,184,0.32)";
        ctx.font = "9px 'Cascadia Code', Consolas, monospace";
        ctx.fillText(m + " m", x + 4, h - 8);
      }
      for (var yy = -2; yy <= 2; yy++) {
        var yPix = cy - yy * scaleY;
        if (yPix < 10 || yPix > h - 24) continue;
        ctx.beginPath();
        ctx.moveTo(0, yPix);
        ctx.lineTo(w, yPix);
        ctx.stroke();
      }

      // center axis
      ctx.strokeStyle = "rgba(148,163,184,0.28)";
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // ghost reference wave
      drawWaveShape(ctx, w, cy, state.amp * scaleY * 0.45, scaleX, scaleY, 0.45, "rgba(16,185,129,0.28)", 1.4, false);

      // main wave
      drawWaveShape(ctx, w, cy, state.amp * scaleY, scaleX, scaleY, 1, "rgba(34,211,238,0.98)", 2.6, true);

      // wavelength ruler
      var rulerY = h - 42;
      var startX = Math.min(24, w * 0.04);
      var endX = startX + lambdaPx;
      var fits = endX < w - 18;
      if (fits) {
        ctx.strokeStyle = "rgba(250,204,21,0.75)";
        ctx.fillStyle = "rgba(250,204,21,0.9)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(startX, rulerY);
        ctx.lineTo(endX, rulerY);
        ctx.stroke();
        [[startX, 1], [endX, -1]].forEach(function (pair) {
          ctx.beginPath();
          ctx.moveTo(pair[0], rulerY - 6);
          ctx.lineTo(pair[0], rulerY + 6);
          ctx.stroke();
        });
        ctx.font = "600 10px 'Cascadia Code', Consolas, monospace";
        var label = "λ = " + lm.toFixed(2) + " m";
        var tw = ctx.measureText(label).width;
        var lx = Math.min(Math.max(startX + lambdaPx / 2 - tw / 2, 8), w - tw - 8);
        ctx.fillStyle = "rgba(250,204,21,0.92)";
        ctx.fillText(label, lx, rulerY - 12);
      } else {
        ctx.fillStyle = "rgba(250,204,21,0.85)";
        ctx.font = "600 10px 'Cascadia Code', Consolas, monospace";
        ctx.fillText("λ = " + lm.toFixed(2) + " m (di luar layar)", 16, rulerY - 10);
      }

      // axis label
      ctx.save();
      ctx.translate(12, cy - 10);
      ctx.fillStyle = "rgba(148,163,184,0.55)";
      ctx.font = "9px 'Cascadia Code', Consolas, monospace";
      ctx.fillText("y", 0, 0);
      ctx.restore();
    }

    function drawWaveShape(c, w, cy, ampPx, scaleX, scaleY, opacity, color, width, glow) {
      c.beginPath();
      for (var x = 0; x <= w; x += 2) {
        var meters = x / scaleX;
        var phase = 2 * Math.PI * state.freq * meters / state.speed - 2 * Math.PI * state.freq * state.t;
        var y = cy + Math.sin(phase) * ampPx;
        if (x === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.strokeStyle = color;
      c.globalAlpha = opacity;
      c.lineWidth = width;
      c.lineCap = "round";
      if (glow) {
        c.shadowColor = "rgba(34,211,238,0.8)";
        c.shadowBlur = 14;
      }
      c.stroke();
      c.shadowBlur = 0;
      c.globalAlpha = 1;
    }

    function frame(now) {
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (state.running) state.t += dt;
      draw();
      requestAnimationFrame(frame);
    }

    function updatePlayButton() {
      if (!els.play) return;
      var icon = state.running ? "pause" : "play";
      els.play.innerHTML = '<span data-icon="' + icon + '"></span><span>' + (state.running ? "Pause" : "Play") + "</span>";
      els.play.classList.toggle("is-active", state.running);
      if (window.RF) window.RF.initIcons(els.play);
      els.play.setAttribute("aria-label", state.running ? "Jeda simulasi gelombang" : "Jalankan simulasi gelombang");
    }

    if (els.amp) {
      els.amp.addEventListener("input", function () {
        state.amp = parseFloat(els.amp.value);
        updateUI();
      });
    }
    if (els.freq) {
      els.freq.addEventListener("input", function () {
        state.freq = parseFloat(els.freq.value);
        updateUI();
      });
    }
    if (els.speed) {
      els.speed.addEventListener("input", function () {
        state.speed = parseFloat(els.speed.value);
        updateUI();
      });
    }
    if (els.play) {
      els.play.addEventListener("click", function () {
        state.running = !state.running;
        updatePlayButton();
      });
    }
    if (els.reset) {
      els.reset.addEventListener("click", function () {
        state.amp = 1.2;
        state.freq = 1.5;
        state.speed = 4;
        state.t = 0;
        state.running = true;
        if (els.amp) els.amp.value = state.amp;
        if (els.freq) els.freq.value = state.freq;
        if (els.speed) els.speed.value = state.speed;
        updateUI();
        updatePlayButton();
      });
    }

    updateUI();
    updatePlayButton();
    requestAnimationFrame(frame);
  }

  function boot() {
    var hero = document.getElementById("heroWave");
    if (hero) initHeroWave(hero);
    var lab = document.getElementById("waveCanvas");
    if (lab) initWaveLab(lab);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
