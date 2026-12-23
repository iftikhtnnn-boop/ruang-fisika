/* ==========================================================================
   Ruang Fisika — Eksperimen Virtual 3D
   Laboratorium 3D dengan karakter yang benar-benar melakukan percobaan:
   1. Gelombang transversal (tali)     4. Frekuensi bunyi (speaker)
   2. Gelombang longitudinal (pegas)   5. Pemantulan bunyi (gema)
   3. Getaran & bunyi (garpu tala)
   Dirender dengan three.js (lokal, tanpa CDN). Bunyi via Web Audio API.
   ========================================================================== */
(function () {
  "use strict";

  var canvas = document.getElementById("exp3dCanvas");
  if (!canvas) return;

  var loading = document.getElementById("exp3dLoading");
  var T = window.THREE;

  if (!T) {
    if (loading) loading.textContent = "Library 3D gagal dimuat. Muat ulang halaman.";
    return;
  }

  /* ======================================================================
     Util
     ====================================================================== */
  function el(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(e0, e1, x) {
    var t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function fmt(n, d) { return Number(n).toFixed(d === undefined ? 2 : d); }
  function setIcon(node, name) {
    if (!node) return;
    node.innerHTML = '<span data-icon="' + name + '"></span>';
    if (window.RF && window.RF.initIcons) window.RF.initIcons(node);
  }

  /* ======================================================================
     Renderer, scene, kamera
     ====================================================================== */
  var renderer, scene, camera;
  try {
    renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true });
  } catch (err) {
    if (loading) loading.textContent = "WebGL tidak tersedia di peramban ini. Coba peramban lain (Chrome/Edge terbaru).";
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  scene = new T.Scene();
  scene.background = new T.Color(0x13293a);
  scene.fog = new T.Fog(0x13293a, 16, 34);

  camera = new T.PerspectiveCamera(46, 1, 0.1, 80);
  camera.position.set(0, 4.8, 7.6);

  /* ---------- Cahaya ---------- */
  scene.add(new T.HemisphereLight(0xe8f1ff, 0x3d4a45, 0.95));
  var sun = new T.DirectionalLight(0xffffff, 0.8);
  sun.position.set(4, 7, 3);
  scene.add(sun);
  var fill = new T.DirectionalLight(0xbcd6ff, 0.3);
  fill.position.set(-5, 4, 2);
  scene.add(fill);

  /* ======================================================================
     Ruangan
     ====================================================================== */
  var ROOM = { w: 14, d: 9, h: 3.4, wallX: 6.9, wallZ: 4.4 };

  function buildRoom() {
    var g = new T.Group();

    var floor = new T.Mesh(
      new T.PlaneGeometry(ROOM.w, ROOM.d),
      new T.MeshStandardMaterial({ color: 0x93a3ad, roughness: 0.95, metalness: 0 })
    );
    floor.rotation.x = -Math.PI / 2;
    g.add(floor);

    var grid = new T.GridHelper(ROOM.w, 14, 0x64798a, 0x74889a);
    grid.position.y = 0.002;
    grid.material.opacity = 0.35;
    grid.material.transparent = true;
    g.add(grid);

    var wallMat = new T.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.9 });
    var back = new T.Mesh(new T.PlaneGeometry(ROOM.w, ROOM.h), wallMat);
    back.position.set(0, ROOM.h / 2, -ROOM.d / 2);
    g.add(back);

    var left = new T.Mesh(new T.PlaneGeometry(ROOM.d, ROOM.h), wallMat);
    left.position.set(-ROOM.w / 2, ROOM.h / 2, 0);
    left.rotation.y = Math.PI / 2;
    g.add(left);

    var right = new T.Mesh(new T.PlaneGeometry(ROOM.d, ROOM.h), wallMat.clone());
    right.position.set(ROOM.w / 2, ROOM.h / 2, 0);
    right.rotation.y = -Math.PI / 2;
    g.add(right);

    // plafon biru tua agar ruangan terasa tertutup
    var ceil = new T.Mesh(
      new T.PlaneGeometry(ROOM.w, ROOM.d),
      new T.MeshStandardMaterial({ color: 0x33526b, emissive: 0x24425a, emissiveIntensity: 0.6, roughness: 1 })
    );
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = ROOM.h;
    g.add(ceil);

    // papan tulis berisi rumus
    var board = document.createElement("canvas");
    board.width = 512; board.height = 288;
    var bctx = board.getContext("2d");
    bctx.fillStyle = "#f7fafc"; bctx.fillRect(0, 0, 512, 288);
    bctx.strokeStyle = "#94a3b8"; bctx.lineWidth = 10; bctx.strokeRect(5, 5, 502, 278);
    bctx.fillStyle = "#0f172a";
    bctx.font = "bold 34px 'Segoe UI', Arial"; bctx.fillText("GELOMBANG & BUNYI", 46, 62);
    bctx.font = "600 42px 'Cambria Math', 'Segoe UI'"; bctx.fillStyle = "#0369a1";
    bctx.fillText("v = λ · f", 70, 140);
    bctx.fillStyle = "#047857"; bctx.fillText("f = 1 / T", 290, 140);
    bctx.strokeStyle = "#0284c7"; bctx.lineWidth = 4;
    bctx.beginPath();
    for (var x = 0; x <= 200; x += 4) {
      var y = 205 - Math.sin(x / 200 * Math.PI * 4) * 26;
      if (x === 0) bctx.moveTo(60 + x, y); else bctx.lineTo(60 + x, y);
    }
    bctx.stroke();
    bctx.fillStyle = "#334155"; bctx.font = "600 24px 'Segoe UI'";
    bctx.fillText("T = periode · λ = panjang gelombang", 60, 262);
    var boardTex = new T.CanvasTexture(board);
    var boardMesh = new T.Mesh(
      new T.PlaneGeometry(3.4, 1.9),
      new T.MeshStandardMaterial({ map: boardTex, roughness: 0.8 })
    );
    boardMesh.position.set(-0.6, 1.95, -ROOM.d / 2 + 0.02);
    g.add(boardMesh);

    // jendela di dinding kiri
    var win = new T.Mesh(
      new T.PlaneGeometry(2.6, 1.5),
      new T.MeshStandardMaterial({ color: 0x9ed4ff, emissive: 0x7fc3f2, emissiveIntensity: 0.7 })
    );
    win.position.set(-ROOM.w / 2 + 0.02, 1.9, 0.4);
    win.rotation.y = Math.PI / 2;
    g.add(win);
    var frame = new T.Mesh(
      new T.PlaneGeometry(2.9, 1.8),
      new T.MeshStandardMaterial({ color: 0xf1f5f9 })
    );
    frame.position.set(-ROOM.w / 2 + 0.01, 1.9, 0.4);
    frame.rotation.y = Math.PI / 2;
    g.add(frame);

    // poster target di dinding kanan (untuk eksperimen gema)
    var poster = new T.Mesh(
      new T.PlaneGeometry(1.4, 1.0),
      new T.MeshStandardMaterial({ color: 0xfde68a, emissive: 0x92400e, emissiveIntensity: 0.15 })
    );
    poster.position.set(ROOM.w / 2 - 0.02, 1.6, 1.6);
    poster.rotation.y = -Math.PI / 2;
    g.add(poster);

    // lampu plafon sederhana
    var lampMat = new T.MeshStandardMaterial({ color: 0xfff7d6, emissive: 0xfff2c0, emissiveIntensity: 0.9 });
    [-4.5, 0, 4.5].forEach(function (x) {
      var lamp = new T.Mesh(new T.BoxGeometry(1.4, 0.06, 0.4), lampMat);
      lamp.position.set(x, ROOM.h - 0.04, -0.4);
      g.add(lamp);
    });

    scene.add(g);
  }

  function makeTable(x, z, w, d) {
    var grp = new T.Group();
    var wood = new T.MeshStandardMaterial({ color: 0xb07a45, roughness: 0.7 });
    var top = new T.Mesh(new T.BoxGeometry(w, 0.06, d), wood);
    top.position.y = 0.75;
    grp.add(top);
    var legMat = new T.MeshStandardMaterial({ color: 0x5f4630, roughness: 0.8 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) {
      var leg = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.72, 8), legMat);
      leg.position.set(s[0] * (w / 2 - 0.08), 0.36, s[1] * (d / 2 - 0.08));
      grp.add(leg);
    });
    grp.position.set(x, 0, z);
    scene.add(grp);
    return grp;
  }

  function makeStand(x, z, h) {
    var grp = new T.Group();
    var mat = new T.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5, metalness: 0.4 });
    var post = new T.Mesh(new T.CylinderGeometry(0.03, 0.04, h, 10), mat);
    post.position.y = h / 2;
    grp.add(post);
    var base = new T.Mesh(new T.CylinderGeometry(0.18, 0.2, 0.04, 12), mat);
    base.position.y = 0.02;
    grp.add(base);
    var clamp = new T.Mesh(new T.TorusGeometry(0.05, 0.018, 8, 18), new T.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 }));
    clamp.rotation.y = Math.PI / 2;
    clamp.position.y = h;
    grp.add(clamp);
    grp.position.set(x, 0, z);
    scene.add(grp);
    return grp;
  }

  buildRoom();

  /* ======================================================================
     Karakter (manusiwa prosedural dengan persendian beranimasi)
     ====================================================================== */
  function makeHuman(opts) {
    opts = opts || {};
    var skin = opts.skin || 0xf9d3b4;
    var shirt = opts.shirt || 0x2563eb;
    var pants = opts.pants || 0x334155;
    var hijabColor = opts.hijab || null;

    var g = new T.Group();
    var parts = {};

    var skinMat = new T.MeshStandardMaterial({ color: skin, roughness: 0.65 });
    var shirtMat = new T.MeshStandardMaterial({ color: shirt, roughness: 0.75 });
    var pantsMat = new T.MeshStandardMaterial({ color: pants, roughness: 0.85 });
    var darkMat = new T.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });

    // kaki
    [[-0.11], [0.11]].forEach(function (s) {
      var leg = new T.Mesh(new T.CylinderGeometry(0.062, 0.055, 0.8, 10), pantsMat);
      leg.position.set(s[0], 0.46, 0);
      g.add(leg);
      var shoe = new T.Mesh(new T.BoxGeometry(0.13, 0.07, 0.24), darkMat);
      shoe.position.set(s[0], 0.035, 0.045);
      g.add(shoe);
    });

    // badan
    var torso = new T.Mesh(new T.CylinderGeometry(0.17, 0.21, 0.62, 14), shirtMat);
    torso.position.y = 1.24;
    g.add(torso);
    parts.torso = torso;

    // leher & kepala
    var neck = new T.Mesh(new T.CylinderGeometry(0.05, 0.06, 0.09, 8), skinMat);
    neck.position.y = 1.585;
    g.add(neck);

    var head = new T.Group();
    head.position.y = 1.78;
    var skull = new T.Mesh(new T.SphereGeometry(0.155, 20, 16), skinMat);
    head.add(skull);

    var hair = new T.Mesh(
      new T.SphereGeometry(0.163, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new T.MeshStandardMaterial({ color: opts.hair || 0x1f2430, roughness: 0.9 })
    );
    hair.rotation.x = -0.22;
    head.add(hair);

    var eyeMat = new T.MeshStandardMaterial({ color: 0x111827, roughness: 0.3 });
    [[-0.058], [0.058]].forEach(function (s) {
      var eye = new T.Mesh(new T.SphereGeometry(0.017, 8, 8), eyeMat);
      eye.position.set(s[0], 0.02, 0.142);
      head.add(eye);
    });
    var smile = new T.Mesh(
      new T.TorusGeometry(0.045, 0.009, 6, 14, Math.PI),
      new T.MeshStandardMaterial({ color: 0x8c3a2b, roughness: 0.5 })
    );
    smile.rotation.z = Math.PI;
    smile.position.set(0, -0.055, 0.135);
    head.add(smile);
    g.add(head);
    parts.head = head;

    // hijab (opsional)
    if (hijabColor) {
      var hMat = new T.MeshStandardMaterial({ color: hijabColor, roughness: 0.9 });
      var hood = new T.Mesh(
        new T.SphereGeometry(0.185, 18, 14, Math.PI * 0.62, Math.PI * 1.76, 0, Math.PI * 0.78),
        hMat
      );
      hood.rotation.y = Math.PI / 2;
      head.add(hood);
      var drape = new T.Mesh(
        new T.CylinderGeometry(0.115, 0.2, 0.34, 12, 1, true),
        hMat
      );
      drape.position.y = -0.2;
      head.add(drape);
      parts.hijabDrape = drape;
    }

    // lengan: bahu (pivot) → siku (pivot) → telapak
    function buildArm(side) {
      var shoulder = new T.Group();
      shoulder.position.set(side * 0.25, 1.48, 0);

      var upper = new T.Mesh(new T.CylinderGeometry(0.055, 0.048, 0.3, 10), shirtMat);
      upper.position.y = -0.15;
      shoulder.add(upper);

      var elbow = new T.Group();
      elbow.position.y = -0.3;
      shoulder.add(elbow);

      var fore = new T.Mesh(new T.CylinderGeometry(0.045, 0.042, 0.28, 10), shirtMat);
      fore.position.y = -0.14;
      elbow.add(fore);

      var hand = new T.Mesh(new T.SphereGeometry(0.062, 10, 10), skinMat);
      hand.position.y = -0.3;
      elbow.add(hand);

      g.add(shoulder);
      return { shoulder: shoulder, elbow: elbow, hand: hand, handMesh: hand };
    }

    parts.armL = buildArm(-1);
    parts.armR = buildArm(1);

    // pose istirahat
    parts.armL.shoulder.rotation.z = 0.14;
    parts.armR.shoulder.rotation.z = -0.14;
    parts.armL.elbow.rotation.x = -0.22;
    parts.armR.elbow.rotation.x = -0.22;

    scene.add(g);
    return { group: g, parts: parts, base: g.position.clone() };
  }

  /* ======================================================================
     Bunyi (Web Audio)
     ====================================================================== */
  var AudioBus = {
    ctx: null, master: null, osc: null, oscGain: null, noiseBuf: null,
    enabled: false,
    ensure: function () {
      if (this.ctx) return true;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(this.ctx.destination);
        var len = this.ctx.sampleRate * 0.25;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        var d = this.noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.6);
        return true;
      } catch (e) { return false; }
    },
    resume: function () {
      if (this.ctx && this.ctx.state === "suspended") this.ctx.resume().catch(function () {});
    },
    tone: function (freq, dur, vol, type) {
      if (!this.enabled || !this.ensure()) return;
      this.resume();
      try {
        var t = this.ctx.currentTime;
        var o = this.ctx.createOscillator();
        var gn = this.ctx.createGain();
        o.type = type || "sine";
        o.frequency.value = freq;
        gn.gain.setValueAtTime(0.0001, t);
        gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.02);
        gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(gn); gn.connect(this.master);
        o.start(t); o.stop(t + dur + 0.05);
      } catch (e) { /* diabaikan */ }
    },
    clap: function (vol) {
      if (!this.enabled || !this.ensure()) return;
      this.resume();
      try {
        var t = this.ctx.currentTime;
        var src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        var bp = this.ctx.createBiquadFilter();
        bp.type = "bandpass"; bp.frequency.value = 1100; bp.Q.value = 0.9;
        var gn = this.ctx.createGain();
        gn.gain.setValueAtTime(Math.max(0.02, vol), t);
        gn.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
        src.connect(bp); bp.connect(gn); gn.connect(this.master);
        src.start(t); src.stop(t + 0.3);
      } catch (e) { /* diabaikan */ }
    },
    startTone: function (freq, vol) {
      if (!this.enabled || !this.ensure()) return;
      this.resume();
      this.stopTone();
      try {
        this.osc = this.ctx.createOscillator();
        this.oscGain = this.ctx.createGain();
        this.osc.type = "sine";
        this.osc.frequency.value = freq;
        this.oscGain.gain.value = Math.max(0.0001, vol);
        this.osc.connect(this.oscGain); this.oscGain.connect(this.master);
        this.osc.start();
      } catch (e) { this.osc = null; }
    },
    updateTone: function (freq, vol) {
      if (this.osc) {
        try {
          this.osc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.03);
          this.oscGain.gain.setTargetAtTime(Math.max(0.0001, vol), this.ctx.currentTime, 0.05);
        } catch (e) { /* diabaikan */ }
      }
    },
    stopTone: function () {
      if (this.osc) {
        try { this.osc.stop(); } catch (e) { /* diabaikan */ }
        this.osc = null; this.oscGain = null;
      }
    }
  };

  /* ======================================================================
     Cincin gelombang bunyi (dipakai bersama)
     ====================================================================== */
  function RingPool(color, max) {
    var geo = new T.TorusGeometry(0.16, 0.014, 8, 40);
    var mat = new T.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.6 });
    this.items = [];
    for (var i = 0; i < max; i++) {
      var m = new T.Mesh(geo, mat.clone());
      m.visible = false;
      scene.add(m);
      this.items.push({ mesh: m, age: 0, life: 1, active: false });
    }
    this.cursor = 0;
  }
  RingPool.prototype.spawn = function (pos, axis, speed, life, scale0) {
    var it = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    it.mesh.position.copy(pos);
    it.mesh.scale.setScalar(scale0 || 1);
    it.mesh.visible = true;
    it.mesh.material.opacity = 0.62;
    it.mesh.rotation.set(0, 0, 0);
    if (axis === "x") it.mesh.rotation.y = Math.PI / 2;
    if (axis === "y") it.mesh.rotation.x = Math.PI / 2;
    it.age = 0; it.life = life; it.active = true;
    it.userData = { speed: speed };
  };
  RingPool.prototype.update = function (dt) {
    for (var i = 0; i < this.items.length; i++) {
      var it = this.items[i];
      if (!it.active) continue;
      it.age += dt;
      var k = it.age / it.life;
      if (k >= 1) { it.active = false; it.mesh.visible = false; continue; }
      var s = 1 + it.userData.speed * it.age;
      it.mesh.scale.setScalar(s);
      it.mesh.material.opacity = 0.62 * (1 - k);
    }
  };
  RingPool.prototype.clear = function () {
    this.items.forEach(function (it) { it.active = false; it.mesh.visible = false; });
  };

  /* ======================================================================
     Pemetaan slider → parameter per eksperimen
     ====================================================================== */
  var EXP = {
    rope: {
      stage: "stasiun-gelombang-transversal",
      ampLabel: 'Amplitudo <span>A</span>', freqLabel: 'Frekuensi <span>f</span>',
      ampDef: 45, freqDef: 35,
      ampOut: function (v) { return "A = " + fmt(0.08 + 0.5 * v, 2) + " m"; },
      freqOut: function (v) { return "f = " + fmt(0.5 + 2.3 * v, 2) + " Hz"; },
      amp: function (v) { return 0.08 + 0.5 * v; },
      freq: function (v) { return 0.5 + 2.3 * v; },
      camPos: [-3.0, 2.0, 3.6], camTarget: [-4.4, 1.15, -1.4],
      formula: "Gelombang transversal: arah getar tegak lurus arah rambat — tangan naik-turun, gelombang merambat menyusuri tali.",
      hint: "Amati: ujung tali di tangan naik-turun mengikuti tangan, tetapi bagian tali yang jauh baru bergerak beberapa saat kemudian — itulah waktu rambat gelombang.",
      title: "Eksperimen 1 · Gelombang transversal",
      guide: "Karakter mengayunkan ujung tali ke atas dan ke bawah. Puncak dan lembah merambat menjauh dari tangan menuju penjepit di ujung tali. Naikkan frekuensi dan lihat gelombang makin rapat."
    },
    spring: {
      stage: "stasiun-gelombang-longitudinal",
      ampLabel: 'Jarak dorong <span>A</span>', freqLabel: 'Frekuensi <span>f</span>',
      ampDef: 50, freqDef: 30,
      ampOut: function (v) { return "dorongan " + fmt(0.03 + 0.09 * v, 2) + " m"; },
      freqOut: function (v) { return "f = " + fmt(0.5 + 2.3 * v, 2) + " Hz"; },
      amp: function (v) { return 0.03 + 0.09 * v; },
      freq: function (v) { return 0.5 + 2.3 * v; },
      camPos: [-2.4, 1.9, 0.4], camTarget: [-1.7, 1.28, -2.4],
      formula: "Gelombang longitudinal: arah getar sejajar arah rambat — rapatan dan renggangan merambat sepanjang pegas.",
      hint: "Amati: saat tangan mendorong, gulungan pegas memadat (rapatan); saat ditarik, gulungan renggang. Pola ini merambat menuju ujung tetap pegas.",
      title: "Eksperimen 2 · Gelombang longitudinal",
      guide: "Karakter mendorong dan menarik ujung pegas sepanjang arah pegas. Rapatan (gulungan memadat) dan renggangan (gulungan mengendur) merambat dari tangan menuju penjepit."
    },
    fork: {
      stage: "stasiun-garpu-tala",
      ampLabel: 'Kekuatan pukulan', freqLabel: 'Nada garpu <span>f</span>',
      ampDef: 55, freqDef: 30,
      ampOut: function (v) { return "pukulan " + fmt(20 + 80 * v, 0) + "%"; },
      freqOut: function (v) { return "f = " + fmt(220 + 660 * v, 0) + " Hz"; },
      amp: function (v) { return 0.2 + 0.8 * v; },
      freq: function (v) { return 220 + 660 * v; },
      camPos: [1.9, 1.75, 0.6], camTarget: [1.6, 1.2, -2.5],
      formula: "Garpu tala bergetar pada frekuensi alaminya. Semakin besar f, semakin tinggi nada yang terdengar.",
      hint: "Amati: cabang garpu tala bergetar cepat setelah dipukul, lalu perlahan meredam. Getaran yang menurun = bunyi yang melemah.",
      title: "Eksperimen 3 · Getaran garpu tala",
      guide: "Karakter memukul garpu tala dengan pemukul. Kedua cabang bergetar cepat lalu meredam — bunyi bernada sesuai frekuensi garpu tala. Nyalakan suara untuk mendengarnya."
    },
    speaker: {
      stage: "stasiun-speaker-frekuensi",
      ampLabel: 'Volume <span>A</span>', freqLabel: 'Frekuensi <span>f</span>',
      ampDef: 40, freqDef: 25,
      ampOut: function (v) { return "volume " + fmt(10 + 90 * v, 0) + "%"; },
      freqOut: function (v) { var f = 100 + 1900 * v; return "f = " + fmt(f, 0) + " Hz · λ = " + fmt(343 / f, 2) + " m"; },
      amp: function (v) { return 0.1 + 0.9 * v; },
      freq: function (v) { return 100 + 1900 * v; },
      camPos: [4.7, 1.85, 0.9], camTarget: [4.4, 1.15, -2.3],
      formula: "Nada makin tinggi saat f naik. Di udara λ = v / f = 343 / f — gelombang yang dipancarkan makin rapat.",
      hint: "Amati: membran speaker bergetar makin cepat saat f naik, dan lingkaran gelombang yang memancar makin rapat. Telingamu akan menangkap nada yang naik.",
      title: "Eksperimen 4 · Frekuensi bunyi",
      guide: "Karakter memutar knob speaker. Naikkan frekuensi untuk nada makin tinggi — gelombang bunyi yang memancar juga makin rapat. Nyalakan suara untuk mendengarnya."
    },
    echo: {
      stage: "stasiun-pemantulan-bunyi",
      ampLabel: 'Kekuatan tepukan', freqLabel: 'Frekuensi tepukan',
      ampDef: 55, freqDef: 40,
      ampOut: function (v) { return "tepukan " + fmt(20 + 80 * v, 0) + "%"; },
      freqOut: function (v) { return "1 tepukan / " + fmt(2.6 - 2.1 * v, 2) + " s"; },
      amp: function (v) { return 0.2 + 0.8 * v; },
      freq: function (v) { return 2.6 - 2.1 * v; },
      camPos: [4.1, 1.8, 2.9], camTarget: [6.2, 1.3, 1.6],
      formula: "Bunyi memantul di dinding: gema. Di dunia nyata gema terasa bila jarak pantulan > ±17 m; di sini dipercepat agar terlihat.",
      hint: "Amati: gelombang kuning merambat ke dinding, lalu kembali berwarna hijau sebagai gelombang pantulan. Itulah asal-usul gema.",
      title: "Eksperimen 5 · Pemantulan bunyi",
      guide: "Karakter menepuk tangan di depan dinding. Gelombang bunyi merambat ke dinding, memantul, dan kembali — itulah gema. Gelombang pantulan ditandai warna hijau."
    }
  };

  /* ======================================================================
     Stasiun 1 — Gelombang transversal (tali)
     ====================================================================== */
  var ropeStation = (function () {
    var CH = makeHuman({ skin: 0xf9d3b4, shirt: 0x1f7a4a, pants: 0x1e3a2c, hijab: 0xe7e2da, hair: 0x241a12 });
    CH.group.position.set(-4.6, 0, 0.9);
    CH.group.rotation.y = Math.PI - 0.55; // menghadap penjepit, sedikit menampakkan profil tangan

    makeStand(-4.6, -3.5, 1.15);

    // bola-bola tali
    var N = 30;
    var ropeMat = new T.MeshStandardMaterial({ color: 0xd9a13c, roughness: 0.6 });
    var ropeGeo = new T.SphereGeometry(0.035, 8, 8);
    var beads = [];
    for (var i = 0; i <= N; i++) {
      var b = new T.Mesh(ropeGeo, ropeMat);
      scene.add(b);
      beads.push(b);
    }
    var clampPos = new T.Vector3(-4.6, 1.15, -3.45);

    var tmp = new T.Vector3();

    function handPos(out) {
      CH.parts.armR.hand.getWorldPosition(out);
      return out;
    }

    function update(t, dt, amp, freq) {
      var w = Math.PI * 2 * freq;
      // lengan kanan mengayun naik-turun
      var swing = 0.62 * (amp / 0.58);
      CH.parts.armR.shoulder.rotation.x = -1.0 + Math.sin(w * t) * swing;
      CH.parts.armR.elbow.rotation.x = -0.35;
      CH.parts.armL.shoulder.rotation.x = -0.35 + Math.sin(w * t + 1) * 0.05;
      CH.parts.head.rotation.x = -0.12 + Math.sin(w * t) * 0.04;
      // badan sedikit ikut
      CH.group.rotation.z = Math.sin(w * t) * 0.02;

      handPos(tmp);
      var baseY = 1.15;
      var off0 = tmp.y - baseY;
      var v = 1.8, lambda = v / freq;
      var k = (Math.PI * 2) / lambda;
      var dx = clampPos.x - tmp.x, dz = clampPos.z - tmp.z;
      var ropeLen = Math.sqrt(dx * dx + dz * dz);
      for (var i = 0; i <= N; i++) {
        var s = i / N;
        var env = (1 - s) * (1 - s * 0.15);
        var y = baseY + off0 * Math.cos(w * t - k * s * ropeLen) * env;
        // interpolasi lurus antara tangan dan penjepit
        var px = tmp.x + dx * s;
        var pz = tmp.z + dz * s;
        beads[i].position.set(px, y, pz);
      }
    }

    return { update: update, reset: function () {} };
  })();

  /* ======================================================================
     Stasiun 2 — Gelombang longitudinal (pegas)
     ====================================================================== */
  var springStation = (function () {
    var CH = makeHuman({ skin: 0xedb48b, shirt: 0xf8fafc, pants: 0x1e293b, hair: 0x111827 });
    CH.group.position.set(-3.3, 0, -2.4);
    CH.group.rotation.y = Math.PI / 2; // menghadap +x

    var table = makeTable(-1.4, -2.4, 2.6, 0.8);
    table.position.y = 0;
    makeStand(0.15, -2.4, 1.28);

    var coilCount = 26;
    var coils = [];
    var coilGeo = new T.TorusGeometry(0.075, 0.013, 8, 22);
    var coilMat = new T.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.65 });
    for (var i = 0; i < coilCount; i++) {
      var c = new T.Mesh(coilGeo, coilMat);
      c.rotation.y = Math.PI / 2;
      scene.add(c);
      coils.push(c);
    }
    var handAnchor = new T.Vector3();
    var standX = 0.15, springY = 1.28, springZ = -2.4;

    function update(t, dt, amp, freq) {
      var w = Math.PI * 2 * freq;
      var push = Math.sin(w * t) * amp * 0.55;
      // badan ikut mendorong/menarik
      CH.group.position.x = -3.3 + push;
      // dua lengan ke depan memegang ujung pegas
      CH.parts.armR.shoulder.rotation.x = -1.25 + Math.sin(w * t) * 0.1;
      CH.parts.armL.shoulder.rotation.x = -1.2 + Math.sin(w * t + 0.2) * 0.1;
      CH.parts.armR.shoulder.rotation.z = -0.2;
      CH.parts.armL.shoulder.rotation.z = 0.2;
      CH.parts.armR.elbow.rotation.x = -0.15;
      CH.parts.armL.elbow.rotation.x = -0.15;
      CH.parts.head.rotation.x = -0.08;

      CH.parts.armR.hand.getWorldPosition(handAnchor);
      var startX = handAnchor.x;
      var span = standX - startX;
      var k = (Math.PI * 2) / 1.0;
      for (var i = 0; i < coilCount; i++) {
        var f = (i + 1) / (coilCount + 1);
        var disp = Math.sin(w * t - k * f) * amp * 1.2;
        coils[i].position.set(startX + span * f + disp, springY, springZ);
      }
    }

    return {
      update: update,
      reset: function () { CH.group.position.x = -3.3; }
    };
  })();

  /* ======================================================================
     Stasiun 3 — Garpu tala
     ====================================================================== */
  var forkStation = (function () {
    var CH = makeHuman({ skin: 0xe5a87c, shirt: 0x9f1239, pants: 0x312e2a, hijab: 0xddd6c8, hair: 0x241a12 });
    CH.group.position.set(1.6, 0, -3.25);
    CH.group.rotation.y = -0.4; // menghadap kamera, sedikit menyamping agar garpu tala terlihat

    makeTable(1.6, -2.35, 1.3, 0.7);

    // garpu tala di tangan kiri
    var fork = new T.Group();
    var steel = new T.MeshStandardMaterial({ color: 0xb9c4cf, roughness: 0.2, metalness: 0.9 });
    var stem = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.14, 8), steel);
    stem.position.y = -0.07;
    fork.add(stem);
    var yoke = new T.Mesh(new T.BoxGeometry(0.055, 0.03, 0.02), steel);
    yoke.position.y = 0.0;
    fork.add(yoke);
    var prongL = new T.Mesh(new T.BoxGeometry(0.021, 0.16, 0.021), steel);
    prongL.position.set(-0.019, 0.095, 0);
    fork.add(prongL);
    var prongR = new T.Mesh(new T.BoxGeometry(0.021, 0.16, 0.021), steel);
    prongR.position.set(0.019, 0.095, 0);
    fork.add(prongR);
    var base = new T.Mesh(new T.CylinderGeometry(0.035, 0.045, 0.02, 10), steel);
    base.position.y = -0.145;
    fork.add(base);
    fork.scale.setScalar(1.8);
    fork.position.set(0, -0.52, -0.06);
    fork.rotation.x = 0.15;
    fork.rotation.y = 0.35;
    CH.parts.armL.elbow.add(fork);

    // pemukul di tangan kanan
    var mallet = new T.Group();
    var handle = new T.Mesh(new T.CylinderGeometry(0.011, 0.013, 0.16, 8),
      new T.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.7 }));
    handle.rotation.z = Math.PI / 2;
    handle.position.y = -0.02;
    mallet.add(handle);
    var headM = new T.Mesh(new T.SphereGeometry(0.045, 10, 10),
      new T.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 }));
    headM.position.set(0.09, -0.02, 0);
    mallet.add(headM);
    mallet.position.set(0, -0.3, 0);
    CH.parts.armR.elbow.add(mallet);

    var rings = new RingPool(0x93c5fd, 10);

    var cycle = 2.8;
    var tStrike = -10;
    var lastU = 0;
    var ringTimer = 0;
    var pendingStrike = false;
    var tmp = new T.Vector3();

    function update(t, dt, amp, freq) {
      var u = (t % cycle) / cycle;
      // pemicu pukulan
      var hitAt = 0.62;
      if (state.running && lastU < hitAt && u >= hitAt) {
        tStrike = t;
        AudioBus.tone(freq, 1.5, 0.05 + amp * 0.16, "sine");
      }
      lastU = u;
      // pukulan manual dari siswa
      if (state.running && pendingStrike) {
        tStrike = t;
        AudioBus.tone(freq, 1.5, 0.05 + amp * 0.16, "sine");
        pendingStrike = false;
      }

      // ayunan pemukul
      var wind = smooth(0.0, 0.45, u);
      var strike = smooth(0.5, 0.62, u);
      var rec = smooth(0.66, 0.95, u);
      CH.parts.armR.shoulder.rotation.x = -0.5 - 1.05 * wind + 1.45 * strike - 0.25 * rec;
      CH.parts.armR.shoulder.rotation.y = 0.3 * wind - 0.6 * strike + 0.12 * rec;
      CH.parts.armR.elbow.rotation.x = -0.2 - 0.3 * wind + 0.3 * strike;
      // tangan kiri memegang garpu tala stabil, sedikit ikut getar
      var vibAge = t - tStrike;
      var vib = vibAge > 0 ? Math.exp(-vibAge * 1.4) : 0;
      CH.parts.armL.shoulder.rotation.x = -1.15;
      CH.parts.armL.shoulder.rotation.z = 0.12;
      CH.parts.armL.elbow.rotation.x = -0.3;
      fork.rotation.z = vib * (0.03 + 0.09 * amp) * Math.sin(2 * Math.PI * 14 * t);
      prongL.position.x = -0.018 - Math.abs(vib * (0.004 + 0.02 * amp) * Math.sin(2 * Math.PI * 14 * t));
      prongR.position.x = 0.018 + Math.abs(vib * (0.004 + 0.02 * amp) * Math.sin(2 * Math.PI * 14 * t));
      CH.parts.head.rotation.x = -0.1 + vib * 0.02;
      CH.parts.head.rotation.y = 0;

      // cincin bunyi selama bergetar
      if (vib > 0.12) {
        ringTimer -= dt;
        if (ringTimer <= 0) {
          fork.getWorldPosition(tmp);
          tmp.y += 0.1;
          rings.spawn(tmp, "z", 1.1 + amp * 0.8, 1.6, 0.6 + amp * 0.5);
          ringTimer = 0.55;
        }
      }
      rings.update(dt);
    }

    return {
      update: update,
      reset: function () { tStrike = -10; ringTimer = 0; rings.clear(); pendingStrike = false; },
      strike: function () { pendingStrike = true; },
      vibLevel: function (t) {
        var age = t - tStrike;
        return age > 0 ? Math.exp(-age * 1.4) : 0;
      }
    };
  })();

  /* ======================================================================
     Stasiun 4 — Frekuensi bunyi (speaker)
     ====================================================================== */
  var speakerStation = (function () {
    var CH = makeHuman({ skin: 0xf2c094, shirt: 0x0f766e, pants: 0x1f2937, hair: 0x111827 });
    CH.group.position.set(5.25, 0, -2.75);
    CH.group.rotation.y = -Math.PI / 2; // menghadap -x (ke arah speaker)

    var table = makeTable(4.4, -2.35, 1.2, 0.75);

    // box speaker
    var spk = new T.Group();
    var boxMat = new T.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 });
    var box = new T.Mesh(new T.BoxGeometry(0.5, 0.55, 0.42), boxMat);
    box.position.y = 0.275;
    spk.add(box);
    // dua driver; yang besar beranimasi
    var grilleMat = new T.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
    var cone = new T.Mesh(new T.CylinderGeometry(0.09, 0.11, 0.05, 18),
      new T.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.5 }));
    cone.rotation.x = Math.PI / 2;
    cone.position.set(0, 0.34, 0.225);
    spk.add(cone);
    var small = new T.Mesh(new T.CylinderGeometry(0.055, 0.07, 0.03, 14), grilleMat);
    small.rotation.x = Math.PI / 2;
    small.position.set(0, 0.14, 0.225);
    spk.add(small);
    // knob di panel atas
    var knob = new T.Mesh(new T.CylinderGeometry(0.035, 0.04, 0.035, 14),
      new T.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 }));
    knob.position.set(0.12, 0.57, -0.1);
    spk.add(knob);
    var knobMark = new T.Mesh(new T.BoxGeometry(0.008, 0.01, 0.045),
      new T.MeshStandardMaterial({ color: 0x111827 }));
    knobMark.position.set(0, 0.02, 0.02);
    knob.add(knobMark);
    spk.position.set(4.4, 0.78, -2.35);
    scene.add(spk);

    var rings = new RingPool(0x67e8f9, 14);
    var ringTimer = 0;
    var knobPos = new T.Vector3(4.52, 1.36, -2.45);

    function update(t, dt, amp, freq) {
      var w = Math.PI * 2 * freq;
      // membran bergetar
      cone.position.z = 0.225 + Math.sin(w * t) * 0.012 * amp * 3;
      // knob berputar mengikuti frekuensi + wiggle tangan
      knob.rotation.y = (freq / 2000) * Math.PI * 1.6 + Math.sin(w * t) * 0.04;

      // karakter: tangan kanan memutar knob, kepala mengangguk ke ritme
      CH.parts.armR.shoulder.rotation.x = -1.15 + Math.sin(w * t) * 0.05;
      CH.parts.armR.shoulder.rotation.z = -0.3;
      CH.parts.armR.elbow.rotation.x = -0.5 + Math.sin(w * t + 0.6) * 0.12;
      CH.parts.armL.shoulder.rotation.x = -0.3 + Math.sin(w * t) * 0.06;
      CH.parts.armL.elbow.rotation.x = -0.3;
      CH.parts.head.rotation.x = -0.06 + Math.sin(w * t) * 0.05;
      CH.parts.head.rotation.y = Math.sin(t * 0.7) * 0.12;
      CH.group.position.y = Math.abs(Math.sin(w * t)) * 0.012 * amp;

      // cincin gelombang memancar dari membran
      var rate = clamp(12 - (freq - 100) / 1900 * 9, 2.2, 12);
      ringTimer -= dt;
      if (ringTimer <= 0) {
        rings.spawn(new T.Vector3(4.4, 1.12, -2.05), "z", 1.15, 1.7, 0.7 + amp * 0.6);
        ringTimer = 1 / rate;
      }
      rings.update(dt);
    }

    return {
      update: update,
      reset: function () { ringTimer = 0; rings.clear(); },
      knobPos: knobPos
    };
  })();

  /* ======================================================================
     Stasiun 5 — Pemantulan bunyi (gema)
     ====================================================================== */
  var echoStation = (function () {
    var CH = makeHuman({ skin: 0xd9a06b, shirt: 0x1e3a8a, pants: 0x111827, hair: 0x0b1220 });
    CH.group.position.set(5.15, 0, 1.6);
    CH.group.rotation.y = Math.PI / 2 - 0.4; // ke dinding, sedikit menyamping agar tepukan terlihat

    var clapRings = [];
    var ringGeo = new T.TorusGeometry(0.16, 0.02, 8, 40);
    for (var i = 0; i < 22; i++) {
      var m = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.6 }));
      m.visible = false;
      m.rotation.y = Math.PI / 2;
      scene.add(m);
      clapRings.push({ mesh: m, dir: 1, age: 0, active: false, life: 2.4, speed: 2.6 });
    }
    var cursor = 0;
    var wallX = ROOM.wallX - 0.06;
    var clapTimer = 0;
    var lastSimT = 0;
    var tmp = new T.Vector3();

    function spawnRing(pos, dir, scale, color) {
      var it = clapRings[cursor];
      cursor = (cursor + 1) % clapRings.length;
      it.mesh.position.copy(pos);
      it.mesh.scale.setScalar(scale);
      it.mesh.material.color.setHex(color);
      it.mesh.material.opacity = 0.62;
      it.mesh.visible = true;
      it.dir = dir;
      it.age = 0;
      it.active = true;
    }

    function clapNow(t, amp) {
      CH.parts.armR.hand.getWorldPosition(tmp);
      tmp.y += 0.02;
      spawnRing(tmp, 1, 0.8 + amp * 0.5, 0xfbbf24);
      spawnRing(tmp, -1, 0.8 + amp * 0.5, 0xfbbf24);
      AudioBus.clap(0.06 + amp * 0.2);
    }

    function update(t, dt, amp, freq) {
      lastSimT = t;
      var interval = freq; // detik per tepukan
      clapTimer += dt;
      var u = clamp(clapTimer / interval, 0, 1);
      // tangan kiri terangkat; kanan mengayun menepuk
      CH.parts.armL.shoulder.rotation.x = -1.25;
      CH.parts.armL.shoulder.rotation.z = 0.18;
      CH.parts.armL.elbow.rotation.x = -0.75;
      var swing = u < 0.75 ? smooth(0.55, 0.75, u) : 1 - smooth(0.75, 1, u) * 1.6;
      CH.parts.armR.shoulder.rotation.x = -0.35 - 1.0 * swing;
      CH.parts.armR.shoulder.rotation.y = 0.4 * swing;
      CH.parts.armR.elbow.rotation.x = -0.4 - 0.4 * swing;
      CH.parts.head.rotation.x = -0.05;
      CH.group.position.y = 0.008 * Math.max(0, Math.sin(u * Math.PI)) * amp;

      if (state.running && clapTimer >= interval) {
        clapTimer = 0;
        clapNow(t, amp);
      }

      // pergerakan cincin + pemantulan
      for (var i = 0; i < clapRings.length; i++) {
        var it = clapRings[i];
        if (!it.active) continue;
        it.age += dt;
        var k = it.age / it.life;
        if (k >= 1) { it.active = false; it.mesh.visible = false; continue; }
        it.mesh.position.x += it.dir * it.speed * dt;
        it.mesh.scale.multiplyScalar(1 + 0.12 * dt);
        it.mesh.material.opacity = 0.62 * (1 - k);
        if (it.dir > 0 && it.mesh.position.x >= wallX) {
          it.mesh.position.x = wallX;
          it.mesh.material.color.setHex(0x34d399);
          it.dir = -1;
          it.age = Math.min(it.age, it.life * 0.55);
        }
      }
    }

    return {
      update: update,
      reset: function () {
        clapTimer = 0;
        clapRings.forEach(function (it) { it.active = false; it.mesh.visible = false; });
      },
      clap: function () { clapNow(lastSimT, EXP.echo.amp(state.ampV)); }
    };
  })();

  /* ======================================================================
     Karakter pengamat (menyaksikan, sesekali menoleh)
     ====================================================================== */
  var observer = (function () {
    var CH = makeHuman({ skin: 0xf9d3b4, shirt: 0xb45309, pants: 0x334155, hijab: 0xf1f5f9, hair: 0x241a12 });
    CH.group.position.set(-1.2, 0, 1.9);
    CH.group.rotation.y = Math.PI; // menghadap ruangan (ke -z)

    // papan catatan kecil di tangan kiri
    var board = new T.Mesh(new T.BoxGeometry(0.16, 0.22, 0.02),
      new T.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }));
    board.position.set(0, -0.3, -0.06);
    CH.parts.armL.elbow.add(board);

    function update(t) {
      CH.parts.armL.shoulder.rotation.x = -1.15;
      CH.parts.armL.elbow.rotation.x = -0.55;
      CH.parts.armR.shoulder.rotation.z = -0.16 + Math.sin(t * 1.4) * 0.02;
      CH.parts.head.rotation.y = Math.sin(t * 0.4) * 0.45;
      CH.parts.head.rotation.x = -0.03 + Math.sin(t * 0.9) * 0.02;
      CH.group.position.y = Math.sin(t * 1.1) * 0.004;
    }
    return { update: update, reset: function () {} };
  })();

  var ALL_STATIONS = [ropeStation, springStation, forkStation, speakerStation, echoStation];

  /* ======================================================================
     Titik interaktif: kotak klik, penanda lantai, dan label melayang
     ====================================================================== */
  var SPOTS = {
    rope:    { center: [-4.6, 1.15, -1.4], size: [0.9, 1.1, 4.5],  marker: [-4.6, 0.02, -1.2], label: [-4.6, 2.35, -1.2] },
    spring:  { center: [-1.6, 1.28, -2.4], size: [3.7, 0.8, 0.9],  marker: [-1.6, 0.02, -2.4], label: [-1.6, 2.15, -2.4] },
    fork:    { center: [1.6, 1.3, -3.0],  size: [1.2, 1.7, 1.2],  marker: [1.6, 0.02, -2.9],  label: [1.6, 2.45, -3.0] },
    speaker: { center: [4.4, 1.1, -2.35], size: [1.0, 1.5, 1.0],  marker: [4.4, 0.02, -2.3],  label: [4.4, 2.25, -2.3] },
    echo:    { center: [5.7, 1.3, 1.6],   size: [1.9, 1.7, 1.9],  marker: [5.7, 0.02, 1.6],   label: [5.7, 2.4, 1.6] }
  };
  var LABEL_TEXT = {
    rope: "Gelombang Transversal",
    spring: "Gelombang Longitudinal",
    fork: "Garpu Tala",
    speaker: "Frekuensi Bunyi",
    echo: "Pemantulan Bunyi"
  };

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function makeLabelSprite(text) {
    var cv = document.createElement("canvas");
    cv.width = 256; cv.height = 64;
    var ctx = cv.getContext("2d");
    ctx.fillStyle = "rgba(11, 28, 43, 0.86)";
    roundRectPath(ctx, 4, 8, 248, 48, 24); ctx.fill();
    ctx.strokeStyle = "rgba(125, 211, 252, 0.6)"; ctx.lineWidth = 2;
    roundRectPath(ctx, 4, 8, 248, 48, 24); ctx.stroke();
    ctx.fillStyle = "#eaf6ff";
    ctx.font = "700 21px 'Segoe UI', Arial";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(text, 128, 33);
    var tex = new T.CanvasTexture(cv);
    var spr = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    spr.scale.set(1.5, 0.375, 1);
    spr.renderOrder = 10;
    return spr;
  }

  var hoverables = [];   // mesh yang bisa diklik (hitbox + label)
  var markers = {};      // ring penanda di lantai
  var sprites = {};      // label melayang

  Object.keys(SPOTS).forEach(function (key) {
    var s = SPOTS[key];

    var hit = new T.Mesh(
      new T.BoxGeometry(s.size[0], s.size[1], s.size[2]),
      new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    hit.position.set(s.center[0], s.center[1], s.center[2]);
    hit.userData.station = key;
    scene.add(hit);
    hoverables.push(hit);

    var marker = new T.Mesh(
      new T.TorusGeometry(0.55, 0.035, 8, 36),
      new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.3 })
    );
    marker.rotation.x = -Math.PI / 2;
    marker.position.set(s.marker[0], s.marker[1], s.marker[2]);
    scene.add(marker);
    markers[key] = marker;

    var spr = makeLabelSprite(LABEL_TEXT[key]);
    spr.position.set(s.label[0], s.label[1], s.label[2]);
    spr.userData.station = key;
    scene.add(spr);
    sprites[key] = spr;
    hoverables.push(spr);
  });

  var raycaster = new T.Raycaster();
  var pointerNDC = new T.Vector2();
  var hoverKey = null;

  function pickStation(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    var hits = raycaster.intersectObjects(hoverables, false);
    return hits.length ? hits[0].object.userData.station : null;
  }

  function setHover(key) {
    if (hoverKey === key) return;
    hoverKey = key;
    canvas.style.cursor = key ? "pointer" : "grab";
    Object.keys(markers).forEach(function (k) {
      var active = panelOpenKey === k || hoverKey === k;
      markers[k].material.opacity = active ? 0.85 : 0.3;
      sprites[k].scale.set(active ? 1.68 : 1.5, active ? 0.42 : 0.375, 1);
    });
  }

  /* ======================================================================
     Kamera orbit sederhana (drag memutar, scroll zoom)
     ====================================================================== */
  var orbit = {
    target: new T.Vector3(0, 1.0, -0.6),
    theta: 0.0, phi: 1.12, radius: 9.2,
    dragging: false, lastX: 0, lastY: 0,
    downX: 0, downY: 0, downTime: 0
  };
  function applyOrbit() {
    var sinP = Math.sin(orbit.phi);
    camera.position.set(
      orbit.target.x + orbit.radius * sinP * Math.sin(orbit.theta),
      orbit.target.y + orbit.radius * Math.cos(orbit.phi),
      orbit.target.z + orbit.radius * sinP * Math.cos(orbit.theta)
    );
    camera.lookAt(orbit.target);
  }
  canvas.addEventListener("pointerdown", function (e) {
    orbit.dragging = true;
    orbit.lastX = e.clientX; orbit.lastY = e.clientY;
    orbit.downX = e.clientX; orbit.downY = e.clientY;
    orbit.downTime = Date.now();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* diabaikan */ }
  });
  canvas.addEventListener("pointermove", function (e) {
    if (orbit.dragging) {
      var dx = e.clientX - orbit.lastX, dy = e.clientY - orbit.lastY;
      orbit.lastX = e.clientX; orbit.lastY = e.clientY;
      orbit.theta -= dx * 0.005;
      orbit.phi = clamp(orbit.phi - dy * 0.004, 0.16, 1.42);
    } else {
      setHover(pickStation(e.clientX, e.clientY));
    }
  });
  canvas.addEventListener("pointerleave", function () { setHover(null); });
  window.addEventListener("pointerup", function (e) {
    if (orbit.dragging) {
      var moved = Math.abs(e.clientX - orbit.downX) + Math.abs(e.clientY - orbit.downY);
      var quick = Date.now() - orbit.downTime < 600;
      if (moved < 7 && quick) {
        var key = pickStation(e.clientX, e.clientY);
        if (key) openStationPanel(key);
      }
    }
    orbit.dragging = false;
  });
  canvas.addEventListener("wheel", function (e) {
    e.preventDefault();
    orbit.radius = clamp(orbit.radius * (1 + e.deltaY * 0.001), 2.2, 13.5);
  }, { passive: false });

  /* ---------- Transisi kamera antar stasiun ---------- */
  var camTween = null;
  var OVERVIEW = { camPos: [0, 4.8, 7.6], camTarget: [0, 1.0, -0.6] };

  function tweenCameraTo(posArr, targetArr, instant) {
    var fromPos = camera.position.clone();
    var fromTarget = orbit.target.clone();
    var toPos = new T.Vector3(posArr[0], posArr[1], posArr[2]);
    var toTarget = new T.Vector3(targetArr[0], targetArr[1], targetArr[2]);
    if (instant) {
      camera.position.copy(toPos);
      orbit.target.copy(toTarget);
      var off = toPos.clone().sub(toTarget);
      orbit.radius = off.length();
      orbit.phi = Math.acos(clamp(off.y / Math.max(0.0001, off.length()), -1, 1));
      orbit.theta = Math.atan2(off.x, off.z);
      applyOrbit();
      return;
    }
    camTween = {
      t: 0, dur: 0.9,
      fromPos: fromPos, toPos: toPos,
      fromTarget: fromTarget, toTarget: toTarget
    };
  }

  function focusCamera(expKey, instant) {
    var meta = EXP[expKey];
    tweenCameraTo(meta.camPos, meta.camTarget, instant);
  }

  /* ======================================================================
     UI
     ====================================================================== */
  var state = {
    exp: "rope",
    running: true,
    ampV: EXP.rope.ampDef / 100,
    freqV: EXP.rope.freqDef / 100
  };

  var els = {
    play: el("exp3dPlay"),
    reset: el("exp3dReset"),
    sound: el("exp3dSound"),
    amp: el("exp3dAmp"),
    freq: el("exp3dFreq"),
    ampOut: el("exp3dAmpOut"),
    freqOut: el("exp3dFreqOut"),
    ampLabel: el("exp3dAmpLabel"),
    freqLabel: el("exp3dFreqLabel"),
    formula: el("exp3dFormula"),
    hint: el("exp3dHint"),
    stageName: el("exp3dStageName"),
    r1: el("exp3dReadout1"),
    r2: el("exp3dReadout2"),
    r3: el("exp3dReadout3"),
    title: el("exp3dGuideTitle"),
    guide: el("exp3dGuideText"),
    loading: el("exp3dLoading"),
    panel: el("exp3dPanel"),
    pTitle: el("exp3dPanelTitle"),
    pGoal: el("exp3dPanelGoal"),
    pSteps: el("exp3dPanelSteps"),
    pClose: el("exp3dPanelClose"),
    pAmp: el("exp3dPAmp"),
    pFreq: el("exp3dPFreq"),
    pAmpOut: el("exp3dPAmpOut"),
    pFreqOut: el("exp3dPFreqOut"),
    pAmpLabel: el("exp3dPAmpLabel"),
    pFreqLabel: el("exp3dPFreqLabel"),
    pPlay: el("exp3dPanelPlay"),
    pPlayText: el("exp3dPanelPlayText"),
    pReset: el("exp3dPanelReset"),
    pAction: el("exp3dPanelAction"),
    pActionText: el("exp3dPanelActionText"),
    pSound: el("exp3dPanelSound"),
    pSoundText: el("exp3dPanelSoundText"),
    pResult: el("exp3dPanelResult")
  };

  function refreshLabels() {
    var m = EXP[state.exp];
    if (els.ampLabel) els.ampLabel.innerHTML = m.ampLabel;
    if (els.freqLabel) els.freqLabel.innerHTML = m.freqLabel;
    if (els.ampOut) els.ampOut.textContent = m.ampOut(state.ampV);
    if (els.freqOut) els.freqOut.textContent = m.freqOut(state.freqV);
    if (els.formula) els.formula.textContent = m.formula;
    if (els.hint) els.hint.textContent = m.hint;
    if (els.stageName) els.stageName.textContent = m.stage;
    if (els.title) els.title.textContent = m.title;
    if (els.guide) els.guide.textContent = m.guide;
    if (els.r1) els.r1.textContent = m.ampOut(state.ampV);
    if (els.r2) els.r2.textContent = m.freqOut(state.freqV);
    if (els.r3) els.r3.textContent = "status: " + (state.running ? "berjalan" : "dijeda");
  }

  function setExperiment(key, instantCam) {
    state.exp = key;
    var m = EXP[key];
    state.ampV = m.ampDef / 100;
    state.freqV = m.freqDef / 100;
    if (els.amp) els.amp.value = String(m.ampDef);
    if (els.freq) els.freq.value = String(m.freqDef);
    document.querySelectorAll("[data-exp3d-tab]").forEach(function (b) {
      var on = b.getAttribute("data-exp3d-tab") === key;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    refreshLabels();
    focusCamera(key, instantCam);
    if (panelOpenKey) {
      panelOpenKey = key;
      fillPanel(key);
    }
    applySoundState();
  }

  /* ---------- Setter bersama (dipakai panel & panel tahap) ---------- */
  function setRunning(v) {
    state.running = !!v;
    setIcon(els.play, state.running ? "pause" : "play");
    els.play.classList.toggle("is-active", state.running);
    els.play.setAttribute("aria-label", state.running ? "Jeda animasi eksperimen" : "Jalankan animasi eksperimen");
    if (els.pPlayText) els.pPlayText.textContent = state.running ? "Jeda" : "Mulai";
    if (els.pPlay) {
      var pi = els.pPlay.querySelector("[data-icon]");
      if (pi) pi.setAttribute("data-icon", state.running ? "pause" : "play");
      if (window.RF) window.RF.initIcons(els.pPlay);
    }
    refreshLabels();
    if (!state.running) AudioBus.stopTone();
    else applySoundState();
    AudioBus.ensure();
  }

  function setSoundEnabled(v) {
    AudioBus.enabled = !!v;
    if (AudioBus.enabled) AudioBus.ensure();
    setIcon(els.sound, AudioBus.enabled ? "volume-2" : "volume-x");
    els.sound.setAttribute("aria-pressed", AudioBus.enabled ? "true" : "false");
    els.sound.setAttribute("aria-label", AudioBus.enabled ? "Bunyi aktif — klik untuk mematikan" : "Bunyi mati — klik untuk menyalakan");
    if (els.pSoundText) els.pSoundText.textContent = AudioBus.enabled ? "Suara aktif" : "Suara mati";
    if (els.pSound) {
      var si = els.pSound.querySelector("[data-icon]");
      if (si) si.setAttribute("data-icon", AudioBus.enabled ? "volume-2" : "volume-x");
      if (window.RF) window.RF.initIcons(els.pSound);
      els.pSound.setAttribute("aria-pressed", AudioBus.enabled ? "true" : "false");
    }
    applySoundState();
  }

  function mirrorSliders(from) {
    if (from === "stage") {
      if (els.pAmp) els.pAmp.value = els.amp.value;
      if (els.pFreq) els.pFreq.value = els.freq.value;
    } else {
      if (els.amp) els.amp.value = els.pAmp.value;
      if (els.freq) els.freq.value = els.pFreq.value;
    }
    state.ampV = Number(els.amp.value) / 100;
    state.freqV = Number(els.freq.value) / 100;
    refreshLabels();
    refreshPanelOut();
    applySoundState();
  }

  if (els.play) {
    els.play.addEventListener("click", function () {
      setRunning(!state.running);
    });
  }

  if (els.reset) {
    els.reset.addEventListener("click", function () {
      ALL_STATIONS.forEach(function (s) { s.reset(); });
      refreshLabels();
    });
  }

  function applySoundState() {
    var key = state.exp;
    if (key === "speaker") {
      if (state.running && AudioBus.enabled) {
        AudioBus.startTone(EXP.speaker.freq(state.freqV), 0.03 + EXP.speaker.amp(state.ampV) * 0.12);
      } else {
        AudioBus.stopTone();
      }
    } else {
      AudioBus.stopTone();
    }
  }

  if (els.sound) {
    els.sound.addEventListener("click", function () {
      setSoundEnabled(!AudioBus.enabled);
    });
  }

  if (els.amp) {
    els.amp.addEventListener("input", function () {
      mirrorSliders("stage");
    });
  }
  if (els.freq) {
    els.freq.addEventListener("input", function () {
      mirrorSliders("stage");
    });
  }

  document.querySelectorAll("[data-exp3d-tab]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setExperiment(btn.getAttribute("data-exp3d-tab"), false);
    });
  });

  /* ======================================================================
     Panel percobaan (muncul saat alat di ruangan diklik)
     ====================================================================== */
  var panelOpenKey = null;

  var PANEL_META = {
    rope: {
      title: "Gelombang Transversal",
      goal: "Mengamati rambatan gelombang yang arah getarnya tegak lurus arah rambatnya.",
      steps: "1. Geser Amplitudo — tangan karakter akan mengayun lebih tinggi atau rendah.\n2. Geser Frekuensi — gelombang pada tali makin rapat atau renggang.\n3. Amati puncak dan lembah merambat dari tangan menuju penjepit di ujung tali."
    },
    spring: {
      title: "Gelombang Longitudinal",
      goal: "Mengamati rapatan dan renggangan yang merambat sejajar arah rambatnya.",
      steps: "1. Geser Jarak dorong — karakter mendorong dan menarik pegas lebih jauh.\n2. Geser Frekuensi — dorongan makin cepat.\n3. Amati gulungan pegas memadat (rapatan) dan mengendur (renggangan) yang merambat menuju penjepit."
    },
    fork: {
      title: "Getaran Garpu Tala",
      goal: "Menghubungkan getaran cepat sebuah benda dengan tinggi nada yang terdengar.",
      steps: "1. Atur Nada garpu — menentukan frekuensi getarannya.\n2. Atur Kekuatan pukulan — memengaruhi kuat getaran dan bunyi.\n3. Tekan tombol Pukul garpu tala, lalu amati cabangnya bergetar lalu meredam.",
      action: "Pukul garpu tala"
    },
    speaker: {
      title: "Frekuensi Bunyi",
      goal: "Menghubungkan frekuensi sumber bunyi dengan tinggi nada dan rapat gelombangnya.",
      steps: "1. Nyalakan Suara (tombol suara di panel ini atau di pojok kanan bawah panggung).\n2. Geser Frekuensi dari rendah ke tinggi — dengarkan nada naik.\n3. Amati membran speaker bergetar makin cepat dan lingkaran gelombang makin rapat."
    },
    echo: {
      title: "Pemantulan Bunyi",
      goal: "Mengamati bunyi yang merambat, memantul di dinding, dan kembali sebagai gema.",
      steps: "1. Atur Frekuensi tepukan — jeda antar tepukan.\n2. Atur Kekuatan tepukan.\n3. Tekan Tepuk sekarang, lalu amati cincin kuning menuju dinding dan cincin hijau (pantulan) yang kembali."
    }
  };
  PANEL_META.echo.action = "Tepuk sekarang";

  function fillPanel(key) {
    var meta = PANEL_META[key];
    var exp = EXP[key];
    if (els.pTitle) els.pTitle.textContent = meta.title;
    if (els.pGoal) els.pGoal.textContent = meta.goal;
    if (els.pSteps) els.pSteps.textContent = meta.steps;
    if (els.pAmpLabel) els.pAmpLabel.textContent = exp.ampLabel.replace(/<[^>]+>/g, "");
    if (els.pFreqLabel) els.pFreqLabel.textContent = exp.freqLabel.replace(/<[^>]+>/g, "");
    if (els.pAmp) els.pAmp.value = String(exp.ampDef);
    if (els.pFreq) els.pFreq.value = String(exp.freqDef);
    if (els.pAction) {
      if (meta.action) {
        els.pAction.hidden = false;
        if (els.pActionText) els.pActionText.textContent = meta.action;
      } else {
        els.pAction.hidden = true;
      }
    }
    refreshPanelOut();
  }

  function refreshPanelOut() {
    if (!panelOpenKey) return;
    var exp = EXP[state.exp];
    if (els.pAmpOut) els.pAmpOut.textContent = exp.ampOut(state.ampV);
    if (els.pFreqOut) els.pFreqOut.textContent = exp.freqOut(state.freqV);
    if (els.pResult) els.pResult.textContent = resultText();
  }

  function resultText() {
    var key = state.exp;
    var m = EXP[key];
    if (key === "rope") {
      var f = m.freq(state.freqV);
      return "Hasil: A = " + fmt(m.amp(state.ampV), 2) + " m · f = " + fmt(f, 2) + " Hz · λ = v/f = " + fmt(1.8 / f, 2) + " m. Puncak & lembah merambat ke penjepit; makin tinggi f, makin rapat.";
    }
    if (key === "spring") {
      var f2 = m.freq(state.freqV);
      return "Hasil: dorongan ± " + fmt(m.amp(state.ampV), 2) + " m · f = " + fmt(f2, 2) + " Hz. Rapatan & renggangan merambat sepanjang pegas — arah getar sejajar arah rambat.";
    }
    if (key === "fork") {
      var vib = forkStation.vibLevel(simT);
      var status = vib > 0.5 ? "bergetar kuat" : vib > 0.08 ? "sedang meredam" : "tenang";
      return "Hasil: nada f = " + fmt(m.freq(state.freqV), 0) + " Hz · garpu tala " + status + " · bunyi " + (AudioBus.enabled ? "terdengar" : "mati (nyalakan suara)") + ".";
    }
    if (key === "speaker") {
      var f3 = m.freq(state.freqV);
      return "Hasil: f = " + fmt(f3, 0) + " Hz · λ = 343/f = " + fmt(343 / f3, 2) + " m · volume " + fmt(EXP.speaker.amp(state.ampV) * 100, 0) + "%. Nada terdengar " + (f3 > 500 ? "tinggi" : "rendah") + " — " + (AudioBus.enabled ? "dengarkan" : "nyalakan suara") + ".";
    }
    if (key === "echo") {
      var d = 1.15;
      return "Hasil: jarak ke dinding ± " + fmt(d, 2) + " m · waktu pantul 2d/v ≈ " + fmt(2 * d / 343 * 1000, 1) + " ms (dipercepat di 3D). Cincin kuning menuju dinding; cincin hijau adalah pantulannya.";
    }
    return "";
  }

  function openStationPanel(key) {
    panelOpenKey = key;
    document.body.classList.add("exp3d-panel-open");
    if (els.panel) {
      els.panel.hidden = false;
      els.panel.classList.add("is-open");
    }
    fillPanel(key);
    setExperiment(key, false);
    setHover(null);
    setHover(key);
  }

  function closeStationPanel() {
    panelOpenKey = null;
    if (state.running) setRunning(false);
    document.body.classList.remove("exp3d-panel-open");
    if (els.panel) {
      els.panel.classList.remove("is-open");
      window.setTimeout(function () { if (!panelOpenKey && els.panel) els.panel.hidden = true; }, 260);
    }
    setHover(null);
    tweenCameraTo(OVERVIEW.camPos, OVERVIEW.camTarget, false);
  }

  if (els.pClose) els.pClose.addEventListener("click", closeStationPanel);
  if (els.pPlay) els.pPlay.addEventListener("click", function () { setRunning(!state.running); });
  if (els.pReset) {
    els.pReset.addEventListener("click", function () {
      ALL_STATIONS.forEach(function (s) { s.reset(); });
      refreshLabels();
    });
  }
  if (els.pSound) els.pSound.addEventListener("click", function () { setSoundEnabled(!AudioBus.enabled); });
  if (els.pAction) {
    els.pAction.addEventListener("click", function () {
      setRunning(true);
      if (panelOpenKey === "fork" && forkStation.strike) forkStation.strike();
      if (panelOpenKey === "echo" && echoStation.clap) echoStation.clap();
    });
  }
  if (els.pAmp) {
    els.pAmp.addEventListener("input", function () { mirrorSliders("panel"); });
  }
  if (els.pFreq) {
    els.pFreq.addEventListener("input", function () { mirrorSliders("panel"); });
  }

  /* ======================================================================
     Ukuran & loop utama
     ====================================================================== */
  function resize() {
    var w = canvas.clientWidth || canvas.parentElement.clientWidth || 800;
    var h = canvas.clientHeight || canvas.parentElement.clientHeight || 500;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  setExperiment("rope", true);
  refreshLabels();
  resize();
  window.addEventListener("resize", resize);

  var clock = new T.Clock();
  var simT = 0;
  var resultTimer = 0;
  var firstFrame = true;

  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.05);

    if (camTween) {
      camTween.t += dt / camTween.dur;
      var k = smooth(0, 1, Math.min(1, camTween.t));
      camera.position.lerpVectors(camTween.fromPos, camTween.toPos, k);
      orbit.target.lerpVectors(camTween.fromTarget, camTween.toTarget, k);
      var off = camera.position.clone().sub(orbit.target);
      orbit.radius = off.length();
      orbit.phi = Math.acos(clamp(off.y / Math.max(0.0001, off.length()), -1, 1));
      orbit.theta = Math.atan2(off.x, off.z);
      if (camTween.t >= 1) camTween = null;
    } else {
      applyOrbit();
    }

    if (state.running) {
      simT += dt;
      ropeStation.update(simT, dt, EXP.rope.amp(state.ampV), EXP.rope.freq(state.freqV));
      springStation.update(simT, dt, EXP.spring.amp(state.ampV), EXP.spring.freq(state.freqV));
      forkStation.update(simT, dt, EXP.fork.amp(state.ampV), EXP.fork.freq(state.freqV));
      speakerStation.update(simT, dt, EXP.speaker.amp(state.ampV), EXP.speaker.freq(state.freqV));
      echoStation.update(simT, dt, EXP.echo.amp(state.ampV), EXP.echo.freq(state.freqV));
      observer.update(simT);
    }

    // denyut penanda stasiun yang disorot / dibuka
    var pulse = 0.6 + Math.sin(performance.now() * 0.004) * 0.22;
    Object.keys(markers).forEach(function (k) {
      var active = panelOpenKey === k || hoverKey === k;
      markers[k].material.opacity = active ? pulse : 0.3;
    });

    // hasil pengamatan pada panel (diperbarui berkala)
    resultTimer -= dt;
    if (panelOpenKey && resultTimer <= 0) {
      refreshPanelOut();
      resultTimer = 0.3;
    }

    renderer.render(scene, camera);

    if (firstFrame) {
      firstFrame = false;
      if (els.loading) {
        els.loading.classList.add("is-done");
        window.setTimeout(function () {
          if (els.loading && els.loading.parentNode) els.loading.parentNode.removeChild(els.loading);
        }, 500);
      }
    }
  }

  animate();

  /* ---------- Jendela kecil untuk pengujian & integrasi eksternal ---------- */
  window.RF3D = {
    screenPos: function (x, y, z) {
      var rect = canvas.getBoundingClientRect();
      var v = new T.Vector3(x, y, z).project(camera);
      return {
        x: rect.left + ((v.x + 1) / 2) * rect.width,
        y: rect.top + ((1 - (v.y + 1) / 2)) * rect.height
      };
    },
    open: function (key) { openStationPanel(key); },
    close: function () { closeStationPanel(); }
  };
})();
