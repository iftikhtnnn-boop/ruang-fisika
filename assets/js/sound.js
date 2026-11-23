/* ==========================================================================
   Ruang Fisika — Web Audio tone generator + oscilloscope
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

  function noteFromFreq(freq) {
    var midi = 69 + 12 * Math.log(freq / 440) / Math.LN2;
    var rounded = Math.round(midi);
    var cents = Math.round((midi - rounded) * 100);
    var name = NOTE_NAMES[((rounded % 12) + 12) % 12];
    var octave = Math.floor(rounded / 12) - 1;
    return { label: name + octave, cents: cents };
  }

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
    }
    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
    else window.addEventListener("resize", resize);
    resize();
    state.ctx = ctx;
    return state;
  }

  function initSoundLab(canvas) {
    var s = setupCanvas(canvas);
    var ctx = s.ctx;

    var els = {
      canvas: canvas,
      slider: document.getElementById("freqSlider"),
      freqValue: document.getElementById("freqValue"),
      noteName: document.getElementById("noteName"),
      freqReadLabel: document.getElementById("freqReadLabel"),
      waveLabel: document.getElementById("soundWaveLabel"),
      volume: document.getElementById("volumeSlider"),
      volumeValue: document.getElementById("volumeValue"),
      play: document.getElementById("soundPlay"),
      reset: document.getElementById("soundReset"),
      meter: document.getElementById("volumeMeterFill"),
      waveformBtns: Array.prototype.slice.call(document.querySelectorAll("[data-waveform]")),
      presets: Array.prototype.slice.call(document.querySelectorAll("[data-preset]"))
    };

    var state = {
      freq: 440,
      volume: 35,
      waveform: "sine",
      playing: false,
      phase: 0,
      audioCtx: null,
      osc: null,
      gain: null,
      analyser: null,
      data: null,
      level: 0
    };

    function freqFromSlider(v) {
      return 20 * Math.pow(100, v / 1000);
    }
    function sliderFromFreq(f) {
      return Math.max(0, Math.min(1000, (Math.log(f / 20) / Math.log(100)) * 1000));
    }
    function volumeGain() {
      return (state.volume / 100) * 0.28;
    }

    function waveformName() {
      if (state.waveform === "square") return "Gelombang kotak";
      if (state.waveform === "triangle") return "Gelombang segitiga";
      if (state.waveform === "sawtooth") return "Gigi gergaji";
      return "Gelombang sinus";
    }

    function paintRange(input, value, min, max) {
      if (!input) return;
      var pct = ((value - min) / (max - min)) * 100;
      input.style.setProperty("--fill", pct + "%");
    }

    function updateFrequencyUI() {
      var f = state.freq;
      if (els.freqValue) {
        els.freqValue.innerHTML = (f >= 100 ? Math.round(f) : f.toFixed(1)) + "<small>Hz</small>";
      }
      if (els.noteName) {
        var note = noteFromFreq(f);
        var cents = (note.cents >= 0 ? "+" : "") + note.cents;
        els.noteName.textContent = "Nada " + note.label + " · " + cents + " sen";
      }
      if (els.freqReadLabel) els.freqReadLabel.textContent = Math.round(f) + " Hz";
      if (els.waveLabel) els.waveLabel.textContent = waveformName() + " · " + Math.round(f) + " Hz";
      if (els.slider) {
        paintRange(els.slider, parseFloat(els.slider.value), 0, 1000);
        els.slider.setAttribute("aria-valuetext", Math.round(f) + " hertz");
      }
      if (state.osc && state.audioCtx) {
        state.osc.frequency.setTargetAtTime(f, state.audioCtx.currentTime, 0.015);
      }
    }

    function updateVolumeUI() {
      if (els.volumeValue) els.volumeValue.textContent = Math.round(state.volume) + "%";
      if (els.volume) paintRange(els.volume, state.volume, 0, 100);
      if (els.meter) els.meter.style.width = Math.round(state.volume * 0.55) + "%";
      if (state.gain && state.audioCtx) {
        state.gain.gain.setTargetAtTime(volumeGain(), state.audioCtx.currentTime, 0.02);
      }
    }

    function ensureContext() {
      if (state.audioCtx) return;
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) {
        if (els.play) {
          els.play.textContent = "Audio tidak didukung browser ini";
          els.play.disabled = true;
        }
        return;
      }
      state.audioCtx = new Ctx();
    }

    function updatePlayButton() {
      if (!els.play) return;
      els.play.classList.toggle("is-playing", state.playing);
      els.play.innerHTML = '<span data-icon="' + (state.playing ? "volume-x" : "volume-2") + '"></span><span>' + (state.playing ? "Hentikan nada" : "Putar nada") + "</span>";
      if (window.RF) window.RF.initIcons(els.play);
      els.play.setAttribute("aria-label", state.playing ? "Hentikan nada" : "Putar nada pada " + Math.round(state.freq) + " hertz");
    }

    function stopTone() {
      if (!state.playing) return;
      var now = state.audioCtx ? state.audioCtx.currentTime : 0;
      if (state.gain && state.audioCtx) {
        try {
          state.gain.gain.cancelScheduledValues(now);
          state.gain.gain.setTargetAtTime(0.0001, now, 0.03);
        } catch (e) {}
      }
      var osc = state.osc;
      if (osc && state.audioCtx) {
        try { osc.stop(now + 0.18); } catch (e) {}
      }
      state.osc = null;
      state.gain = null;
      state.analyser = null;
      state.data = null;
      state.playing = false;
      updatePlayButton();
    }

    function startTone() {
      ensureContext();
      if (!state.audioCtx) return;
      if (state.audioCtx.state === "suspended") state.audioCtx.resume();

      // Tear down any previous chain.
      if (state.osc) {
        try { state.osc.stop(); } catch (e) {}
        state.osc = null;
      }

      var osc = state.audioCtx.createOscillator();
      var gain = state.audioCtx.createGain();
      var analyser = state.audioCtx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.82;

      osc.type = state.waveform;
      osc.frequency.setValueAtTime(state.freq, state.audioCtx.currentTime);
      gain.gain.setValueAtTime(0.0001, state.audioCtx.currentTime);
      gain.gain.setTargetAtTime(volumeGain(), state.audioCtx.currentTime, 0.04);

      osc.connect(gain);
      gain.connect(analyser);
      analyser.connect(state.audioCtx.destination);
      osc.start();

      state.osc = osc;
      state.gain = gain;
      state.analyser = analyser;
      state.data = new Uint8Array(analyser.fftSize);
      state.playing = true;
      updatePlayButton();
    }

    function toggleTone() {
      if (state.playing) stopTone();
      else startTone();
    }

    if (els.slider) {
      els.slider.addEventListener("input", function () {
        state.freq = freqFromSlider(parseFloat(els.slider.value));
        updateFrequencyUI();
      });
    }

    if (els.volume) {
      els.volume.addEventListener("input", function () {
        state.volume = parseFloat(els.volume.value);
        updateVolumeUI();
      });
    }

    els.waveformBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.waveform = btn.getAttribute("data-waveform");
        els.waveformBtns.forEach(function (b) {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-pressed", String(b === btn));
        });
        if (state.osc) state.osc.type = state.waveform;
        updateFrequencyUI();
      });
    });

    els.presets.forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.freq = parseFloat(btn.getAttribute("data-preset"));
        if (els.slider) els.slider.value = sliderFromFreq(state.freq);
        updateFrequencyUI();
      });
    });

    if (els.play) els.play.addEventListener("click", toggleTone);

    if (els.reset) {
      els.reset.addEventListener("click", function () {
        stopTone();
        state.freq = 440;
        state.volume = 35;
        state.waveform = "sine";
        if (els.slider) els.slider.value = sliderFromFreq(state.freq);
        if (els.volume) els.volume.value = state.volume;
        els.waveformBtns.forEach(function (b) {
          var active = b.getAttribute("data-waveform") === "sine";
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        updateFrequencyUI();
        updateVolumeUI();
      });
    }

    document.addEventListener("keydown", function (e) {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.code === "Space" && document.body.getAttribute("data-page") === "lab") {
        var labPanel = document.getElementById("panelSound");
        if (labPanel && labPanel.classList.contains("is-active")) {
          e.preventDefault();
          toggleTone();
        }
      }
    });

    // ---------- Oscilloscope ----------
    function waveformSample(type, phase) {
      var p = phase % (Math.PI * 2);
      if (p < 0) p += Math.PI * 2;
      var t = p / (Math.PI * 2);
      if (type === "square") return p < Math.PI ? 1 : -1;
      if (type === "triangle") return 1 - 4 * Math.abs(t - 0.5);
      if (type === "sawtooth") return 2 * t - 1;
      return Math.sin(p);
    }

    function draw() {
      var w = s.w, h = s.h;
      var cy = h / 2;
      ctx.clearRect(0, 0, w, h);

      var bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "rgba(7,29,46,0.6)");
      bg.addColorStop(1, "rgba(5,13,24,0.6)");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // grid
      ctx.strokeStyle = "rgba(148,163,184,0.1)";
      ctx.lineWidth = 1;
      for (var x = 0; x <= w; x += 34) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (var y = 0; y <= h; y += 34) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // center + time division lines
      ctx.strokeStyle = "rgba(148,163,184,0.25)";
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(w, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      var amp = h * 0.3 * (0.45 + (state.volume / 100) * 0.55);
      var level = 0;

      ctx.beginPath();
      if (state.playing && state.analyser && state.data) {
        state.analyser.getByteTimeDomainData(state.data);
        var n = state.data.length;
        var sum = 0;
        var step = Math.max(1, Math.floor(n / w));
        var started = false;
        for (var i = 0; i < n; i += step) {
          var v = (state.data[i] - 128) / 128;
          sum += v * v;
          var px = (i / (n - 1)) * w;
          var py = cy - v * amp * 1.35;
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        level = Math.sqrt(sum / Math.max(1, Math.ceil(n / step)));
      } else {
        var cycles = Math.max(2, Math.min(7, 2 + Math.log(state.freq / 20) / Math.LN2 * 0.72));
        var phaseOffset = reduceMotion ? 0 : state.phase;
        for (var px2 = 0; px2 <= w; px2 += 2) {
          var ph = (px2 / w) * cycles * Math.PI * 2 + phaseOffset;
          var py2 = cy - waveformSample(state.waveform, ph) * amp;
          if (px2 === 0) ctx.moveTo(px2, py2);
          else ctx.lineTo(px2, py2);
        }
      }

      ctx.strokeStyle = "rgba(34,211,238,0.98)";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.shadowColor = "rgba(34,211,238,0.85)";
      ctx.shadowBlur = 13;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // live level meter
      state.level += ((state.playing ? Math.min(1, level * 2.6) : 0) - state.level) * 0.18;
      if (els.meter) {
        var pct = Math.max(state.level * 100, state.volume * 0.55 * 0.25);
        els.meter.style.width = Math.min(100, pct) + "%";
      }

      // animated electron dot at the right edge
      if (!reduceMotion) state.phase += 0.035;
      requestAnimationFrame(draw);
    }

    updateFrequencyUI();
    updateVolumeUI();
    updatePlayButton();
    requestAnimationFrame(draw);

    window.addEventListener("beforeunload", function () {
      if (state.audioCtx) {
        try { state.audioCtx.close(); } catch (e) {}
      }
    });
  }

  function boot() {
    var canvas = document.getElementById("soundCanvas");
    if (canvas) initSoundLab(canvas);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
