/* ==========================================================================
   Ruang Fisika — Physics Multiplayer Lab
   --------------------------------------------------------------------------
   Stack multiplayer statis:
   • Penyimpanan ruangan di localStorage (kunci fn_multiplayer_rooms).
   • Sinkronisasi real-time antar tab dalam satu browser melalui
     BroadcastChannel (saluran rf-multiplayer). Tidak ada backend/palsu.
   • Identitas konsisten dengan sistem pengunjung (fn_student via welcome.js).
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- Konfigurasi & util ---------- */
  var STORAGE_KEY = "fn_multiplayer_rooms";
  var CHANNEL_NAME = "rf-multiplayer";
  var CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // tanpa 0,1,I,O,S yang mudah salah baca
  var DEFAULT_MAX = 6;

  function uid() {
    return "c_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 9);
  }

  function randCode(len) {
    len = len || 6;
    var s = "";
    for (var i = 0; i < len; i++) s += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
    return s;
  }

  function uniqueCode(rooms) {
    var code;
    do {
      code = randCode(6);
    } while (rooms[code]);
    return code;
  }

  function nowISO() { return new Date().toISOString(); }

  function loadRooms() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      var data = JSON.parse(raw);
      return data && typeof data === "object" ? data : {};
    } catch (err) { return {}; }
  }

  function saveRooms(rooms) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms));
  }

  /* ---------- Identitas pengunjung (fn_student) ---------- */
  function getVisitorIdentity() {
    var name = "", kelas = "";
    try {
      if (window.RFIdentity && typeof window.RFIdentity.get === "function") {
        var id = window.RFIdentity.get();
        if (id) {
          name = id.name || "";
          kelas = id.kelas || "";
        }
      }
    } catch (err) {}
    return { name: name, kelas: kelas };
  }

  /* ---------- Channel broadcast ---------- */
  var channel = null;
  /* clientId disimpan per-tab (sessionStorage) agar identitas host/peserta
     tetap konsisten saat berpindah dari formulir ke ruang atau saat rejoin. */
  var clientId = (function () {
    try {
      var stored = sessionStorage.getItem("rf_mp_client_id");
      if (stored) return stored;
      var id = uid();
      sessionStorage.setItem("rf_mp_client_id", id);
      return id;
    } catch (err) { return uid(); }
  })();
  var myRoomCode = null;

  function initChannel(onMessage) {
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = function (ev) {
          var m = ev.data || {};
          if (m.fromClientId === clientId) return; // abaikan pesan sendiri
          onMessage(m);
        };
      } catch (err) { channel = null; }
    }
  }

  function broadcast(type, payload) {
    if (!channel) return;
    try {
      channel.postMessage({
        type: type,
        fromClientId: clientId,
        roomCode: myRoomCode,
        ts: nowISO(),
        payload: payload || {}
      });
    } catch (err) {}
  }

  /* ---------- Simulasi fisika gelombang ---------- */
  var WaveLab = (function () {
    var canvas = null, ctx = null, state = null;
    var running = false, t = 0, last = performance.now();
    var animId = null;
    var params = {
      experiment: "transversal", // transversal | longitudinal | interference
      amplitude: 1.2,
      frequency: 1.5,
      speed: 4,
      wavelength: 0,
      phaseDiff: 0,
      amp1: 1.0, freq1: 1.5,
      amp2: 1.0, freq2: 1.5
    };

    function setup(c) {
      canvas = c;
      ctx = c.getContext("2d");
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      function resize() {
        var rect = canvas.getBoundingClientRect();
        state = {
          w: Math.max(1, rect.width),
          h: Math.max(1, rect.height),
          dpr: dpr,
          cx: 0, cy: 0
        };
        canvas.width = Math.round(state.w * dpr);
        canvas.height = Math.round(state.h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        state.cx = state.w / 2;
        state.cy = state.h / 2;
      }
      if ("ResizeObserver" in window) {
        new ResizeObserver(resize).observe(canvas);
      } else {
        window.addEventListener("resize", resize);
      }
      resize();
    }

    function setParams(p) {
      params = Object.assign({}, params, p);
      if (p.amplitude !== undefined) params.amplitude = p.amplitude;
      if (p.frequency !== undefined) params.frequency = p.frequency;
      if (p.speed !== undefined) params.speed = p.speed;
      if (p.wavelength !== undefined) params.wavelength = p.wavelength;
      if (p.phaseDiff !== undefined) params.phaseDiff = p.phaseDiff;
      if (p.amp1 !== undefined) params.amp1 = p.amp1;
      if (p.freq1 !== undefined) params.freq1 = p.freq1;
      if (p.amp2 !== undefined) params.amp2 = p.amp2;
      if (p.freq2 !== undefined) params.freq2 = p.freq2;
    }

    function setRunning(r) { running = !!r; }
    function toggleRunning() { running = !running; return running; }
    function resetTime() { t = 0; }

    function lambda() {
      if (params.wavelength && params.wavelength > 0) return params.wavelength;
      if (params.speed && params.frequency) return params.speed / params.frequency;
      return 2;
    }

    /* gambar satu gelombang transversal */
    function drawTransversal() {
      var w = state.w, h = state.h, cy = state.cy;
      var lm = lambda();
      var scaleX = w / (lm < 0.5 ? 8 : 16); // tampilkan ~8-16 lambda
      var scaleY = Math.max(20, (h / 2 - 40) / 2.5);
      var ampPx = params.amplitude * scaleY;

      ctx.clearRect(0, 0, w, h);

      // grid meter
      ctx.strokeStyle = "rgba(148,163,184,0.10)";
      ctx.lineWidth = 1;
      var step = 1;
      for (var m = 0; m <= 16; m += step) {
        var x = m * scaleX;
        if (x > w) break;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        ctx.fillStyle = "rgba(148,163,184,0.45)";
        ctx.font = "9px 'JetBrains Mono', monospace";
        ctx.fillText(m + " m", x + 5, h - 8);
      }
      for (var yy = -2; yy <= 2; yy++) {
        var yPix = cy - yy * scaleY;
        if (yPix < 10 || yPix > h - 30) continue;
        ctx.beginPath(); ctx.moveTo(0, yPix); ctx.lineTo(w, yPix); ctx.stroke();
      }

      // axis
      ctx.strokeStyle = "rgba(148,163,184,0.30)";
      ctx.setLineDash([5, 7]);
      ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();
      ctx.setLineDash([]);

      // gelombang transversal
      ctx.beginPath();
      for (var x = 0; x <= w; x += 2) {
        var meters = x / scaleX;
        var phase = 2 * Math.PI * params.frequency * meters / params.speed - 2 * Math.PI * params.frequency * t;
        var y = cy + Math.sin(phase) * ampPx;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(34,211,238,0.95)";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.shadowColor = "rgba(34,211,238,0.8)";
      ctx.shadowBlur = 14;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // envelope amplitudo
      ctx.strokeStyle = "rgba(124,58,237,0.35)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.moveTo(0, cy - ampPx); ctx.lineTo(w, cy - ampPx); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, cy + ampPx); ctx.lineTo(w, cy + ampPx); ctx.stroke();
      ctx.setLineDash([]);

      // ruler lambda
      var ry = h - 36;
      var lmPx = lm * scaleX;
      if (lmPx < w - 40) {
        ctx.strokeStyle = "rgba(250,204,21,0.8)";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(30, ry); ctx.lineTo(30 + lmPx, ry); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(30, ry - 6); ctx.lineTo(30, ry + 6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(30 + lmPx, ry - 6); ctx.lineTo(30 + lmPx, ry + 6); ctx.stroke();
        ctx.fillStyle = "rgba(250,204,21,0.9)";
        ctx.font = "600 11px 'JetBrains Mono', monospace";
        ctx.fillText("λ = " + lm.toFixed(2) + " m", 34, ry - 12);
      }
    }

    /* gelombang longitudinal: titik-partikel getar sejajar rambat */
    function drawLongitudinal() {
      var w = state.w, h = state.h, cy = state.cy;
      var lm = lambda();
      var scaleX = w / 16;
      var scaleY = Math.max(20, (h / 2 - 40) / 2.5);
      var ampPx = params.amplitude * scaleY * 0.9;

      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(148,163,184,0.10)";
      ctx.lineWidth = 1;
      for (var m = 0; m <= 16; m++) {
        var x = m * scaleX;
        if (x > w) break;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        ctx.fillStyle = "rgba(148,163,184,0.45)";
        ctx.font = "9px 'JetBrains Mono', monospace";
        ctx.fillText(m + " m", x + 5, h - 8);
      }

      // axis
      ctx.strokeStyle = "rgba(148,163,184,0.30)";
      ctx.setLineDash([5, 7]);
      ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();
      ctx.setLineDash([]);

      // partikel longitudinal
      var count = Math.min(40, Math.floor(w / 14));
      for (var i = 0; i <= count; i++) {
        var x0 = 30 + i * ((w - 60) / count);
        var s = Math.sin(2 * Math.PI * params.frequency * (x0 / scaleX) / params.speed - 2 * Math.PI * params.frequency * t);
        var dx = s * ampPx * 0.6;
        var comp = (s > 0.7) ? 1 : (s < -0.7) ? -1 : 0;
        ctx.beginPath();
        ctx.arc(x0 + dx, cy, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = comp === 1 ? "rgba(6,182,212,0.95)" : (comp === -1 ? "rgba(124,58,237,0.95)" : "rgba(255,255,255,0.55)");
        ctx.fill();
        ctx.strokeStyle = "rgba(148,163,184,0.25)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // garur referensi rambat
      ctx.beginPath();
      for (var x = 30; x <= w; x += 2) {
        var meters = x / scaleX;
        var s = Math.sin(2 * Math.PI * params.frequency * meters / params.speed - 2 * Math.PI * params.frequency * t);
        var y = cy + s * (ampPx * 0.4);
        if (x === 30) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(34,211,238,0.45)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      var lmPx = lm * scaleX;
      if (lmPx < w - 60) {
        ctx.strokeStyle = "rgba(250,204,21,0.8)";
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(30, h - 36); ctx.lineTo(30 + lmPx, h - 36); ctx.stroke();
        ctx.fillStyle = "rgba(250,204,21,0.9)";
        ctx.font = "600 11px 'JetBrains Mono', monospace";
        ctx.fillText("λ = " + lm.toFixed(2) + " m", 34, h - 48);
      }
    }

    /* interferensi dua sumber */
    function drawInterference() {
      var w = state.w, h = state.h;
      var cx = w * 0.28, cy = h * 0.5;
      var r = Math.min(w, h) * 0.34;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(2,6,23,0.7)";
      ctx.fillRect(0, 0, w, h);

      // grid samar
      ctx.strokeStyle = "rgba(148,163,184,0.08)";
      ctx.lineWidth = 1;
      for (var gx = 0; gx <= w; gx += 40) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
      }
      for (var gy = 0; gy <= h; gy += 40) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
      }

      var f1 = params.freq1 || params.frequency;
      var f2 = params.freq2 || params.frequency;
      var a1 = params.amp1 || params.amplitude;
      var a2 = params.amp2 || params.amplitude;
      var pd = (params.phaseDiff || 0) * Math.PI / 180;

      // medan interferensi: sample tiap piksel padat, warna berdasarkan superposisi
      var step = 2;
      var imgData = ctx.createImageData(w, h);
      var data = imgData.data;
      var k = 2 * Math.PI;
      for (var y = 0; y < h; y += step) {
        for (var x = 0; x < w; x += step) {
          var d1 = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
          var d2 = Math.sqrt((x - (w - cx)) * (x - (w - cx)) + (y - cy) * (y - cy));
          // sumber berjarak, satu di kiri satu di kanan
          var v1 = a1 * Math.sin(k * f1 * d1 / params.speed - k * f1 * t);
          var v2 = a2 * Math.sin(k * f2 * d2 / params.speed - k * f2 * t + pd);
          var v = v1 + v2;
          // normalisasi sederhana ke warna
          var norm = Math.max(-1, Math.min(1, v / (a1 + a2 + 0.001)));
          var idx = (y * w + x) * 4;
          if (norm > 0.35) {
            data[idx] = 34; data[idx+1] = 211; data[idx+2] = 238; data[idx+3] = 110; // kuat konstruktif cyan
          } else if (norm < -0.35) {
            data[idx] = 124; data[idx+1] = 58; data[idx+2] = 237; data[idx+3] = 110; // kuat destruktif ungu
          } else {
            data[idx] = 15; data[idx+1] = 23; data[idx+2] = 42; data[idx+3] = 90;
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);

      // sumber 1 & 2
      drawSource(cx, cy, "rgba(34,211,238,1)", "S1");
      drawSource(w - cx, cy, "rgba(124,58,237,1)", "S2");

      // garis tengah
      ctx.strokeStyle = "rgba(255,255,255,0.25)";
      ctx.setLineDash([5, 6]);
      ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();
      ctx.setLineDash([]);

      // label fase
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.font = "11px 'JetBrains Mono', monospace";
      ctx.fillText("Δφ = " + (params.phaseDiff || 0).toFixed(0) + "°", 16, 24);
    }

    function drawSource(x, y, color, label) {
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = "700 11px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(label, x, y - 12);
      ctx.textAlign = "start";
      // gelombang keliling sumber samar
      for (var r = 14; r <= 70; r += 18) {
        var phase = t * 2;
        var alpha = 0.35 - r / 250;
        if (alpha < 0.05) continue;
        ctx.beginPath();
        ctx.arc(x, y, r + Math.sin(phase) * 4, 0, Math.PI * 2);
        ctx.strokeStyle = color.replace("1)", alpha + ")");
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    function draw() {
      if (!canvas || !ctx) return;
      if (params.experiment === "interference") drawInterference();
      else if (params.experiment === "longitudinal") drawLongitudinal();
      else drawTransversal();
    }

    function frame(now) {
      var dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (running) t += dt;
      draw();
      animId = requestAnimationFrame(frame);
    }

    function start() {
      last = performance.now();
      if (!animId) animId = requestAnimationFrame(frame);
    }

    return {
      setup: setup,
      setParams: setParams,
      setRunning: setRunning,
      toggleRunning: toggleRunning,
      resetTime: resetTime,
      getParams: function () { return params; },
      getRunning: function () { return running; },
      start: start,
      draw: draw
    };
  })();

  /* ---------- API ruangan ---------- */
  var RFRooms = (function () {
    var listeners = [];

    function emit(evt, data) {
      listeners.slice().forEach(function (l) {
        if (l.evt === evt) {
          try { l.fn(data); } catch (err) {}
        }
      });
    }
    function on(evt, fn) { listeners.push({ evt: evt, fn: fn }); return { evt: evt, fn: fn }; }
    function off(evt, fn) {
      listeners = listeners.filter(function (l) { return !(l.evt === evt && l.fn === fn); });
    }

    function rooms() { return loadRooms(); }

    function get(code) { var r = loadRooms(); return r[code] || null; }

    function createRoom(opts) {
      var rooms = loadRooms();
      var code = uniqueCode(rooms);
      var ident = getVisitorIdentity();
      var hostName = (opts.hostName || ident.name || "Host").trim() || "Host";
      var room = {
        code: code,
        name: (opts.roomName || "Ruangan " + code.slice(-4)).trim(),
        host: hostName,
        hostClientId: clientId,
        experiment: opts.experiment || "transversal",
        maxMembers: Math.max(1, Math.min(20, parseInt(opts.maxMembers, 10) || DEFAULT_MAX)),
        open: opts.open !== false,
        password: null,
        members: [],
        params: {
          experiment: opts.experiment || "transversal",
          amplitude: 1.2,
          frequency: 1.5,
          speed: 4,
          wavelength: 0,
          phaseDiff: 0,
          amp1: 1.0, freq1: 1.5, amp2: 1.0, freq2: 1.5,
          running: false,
          lockParams: false
        },
        status: "waiting", // waiting | playing | paused
        chat: [],
        log: [],
        challenge: null,
        results: null,
        createdAt: nowISO(),
        updatedAt: nowISO()
      };
      // host gabung otomatis
      joinMember(room, hostName, clientId, "host");
      rooms[code] = room;
      saveRooms(rooms);
      myRoomCode = code;
      broadcast("room-created", { room: room });
      emit("room-created", room);
      return { ok: true, code: code, room: room };
    }

    function joinRoom(code, participantName) {
      var rooms = loadRooms();
      var room = rooms[code];
      if (!room) return { ok: false, error: "Kode ruangan tidak ditemukan." };
      var trimmed = (participantName || "").trim();
      if (!trimmed) return { ok: false, error: "Nama peserta tidak boleh kosong." };

      // Rejoin tab yang sama (setelah redirect dari form buat ruangan atau
      // memuat ulang halaman): aktifkan kembali keanggotaan beserta perannya.
      var existingSelf = (room.members || []).find(function (m) { return m.id === clientId; });
      if (existingSelf) {
        existingSelf.name = trimmed;
        existingSelf.online = true;
        existingSelf.isChanging = false;
        room.updatedAt = nowISO();
        rooms[code] = room;
        saveRooms(rooms);
        myRoomCode = code;
        broadcast("member-joined", { code: code, member: existingSelf, room: room });
        emit("member-joined", room);
        return { ok: true, code: code, room: room };
      }

      var onlineCount = room.members.filter(function (m) { return m.online !== false; }).length;
      if (onlineCount >= room.maxMembers) return { ok: false, error: "Ruangan sudah penuh (maksimum " + room.maxMembers + " anggota)." };
      // cek duplikat nama (case-insensitive) yang masih online
      var exists = room.members.some(function (m) { return m.online !== false && m.name.toLowerCase() === trimmed.toLowerCase(); });
      if (exists) return { ok: false, error: "Nama '" + trimmed + "' sudah digunakan anggota yang online." };

      var member = joinMember(room, trimmed, clientId, "member");
      rooms[code] = room;
      saveRooms(rooms);
      myRoomCode = code;
      broadcast("member-joined", { code: code, member: member, room: room });
      emit("member-joined", room);
      return { ok: true, code: code, room: room };
    }

    function joinMember(room, name, cid, role) {
      var member = {
        id: cid,
        name: name,
        role: role || "member", // host | adjuster-freq | adjuster-amp | observer | member
        online: true,
        joinedAt: nowISO(),
        isChanging: false
      };
      // tentukan role otomatis jika belum diatur
      if (role === "host") {
        member.role = "host";
      } else if (!room.members.length) {
        member.role = "host";
      } else {
        var roles = ["observer", "member"];
        // alokasi penyesuai pertama yang tersedia
        var hasFreq = room.members.some(function (m) { return m.role === "adjuster-freq"; });
        var hasAmp = room.members.some(function (m) { return m.role === "adjuster-amp"; });
        if (!hasFreq) member.role = "adjuster-freq";
        else if (!hasAmp) member.role = "adjuster-amp";
        else member.role = "observer";
      }
      room.members.push(member);
      return member;
    }

    function leaveRoom() {
      var rooms = loadRooms();
      var room = rooms[myRoomCode];
      if (room) {
        room.members.forEach(function (m) { if (m.id === clientId) m.online = false; });
        rooms[myRoomCode] = room;
        saveRooms(rooms);
        broadcast("member-left", { code: myRoomCode, memberId: clientId, room: room });
        emit("member-left", room);
      }
      myRoomCode = null;
    }

    function setMemberChanging(isChanging) {
      var rooms = loadRooms();
      var room = rooms[myRoomCode];
      if (!room) return;
      room.members.forEach(function (m) { if (m.id === clientId) m.isChanging = !!isChanging; });
      rooms[myRoomCode] = room;
      saveRooms(rooms);
      broadcast("member-changing", { code: myRoomCode, memberId: clientId, isChanging: !!isChanging });
      emit("member-changing", room);
    }

    function updateParams(newParams) {
      var rooms = loadRooms();
      var room = rooms[myRoomCode];
      if (!room) return { ok: false };
      if (room.params.lockParams) {
        var me = room.members.find(function (m) { return m.id === clientId; });
        if (!me || me.role !== "host") return { ok: false, error: "Parameter dikunci oleh host." };
      }
      room.params = Object.assign({}, room.params, newParams);
      room.updatedAt = nowISO();
      rooms[myRoomCode] = room;
      saveRooms(rooms);
      WaveLab.setParams(newParams);
      broadcast("params-updated", { code: myRoomCode, params: room.params });
      emit("params-updated", room);
      return { ok: true };
    }

    function setStatus(status) {
      var rooms = loadRooms();
      var room = rooms[myRoomCode];
      if (!room) return { ok: false };
      room.status = status;
      room.params.running = (status === "playing");
      room.updatedAt = nowISO();
      rooms[myRoomCode] = room;
      saveRooms(rooms);
      WaveLab.setRunning(status === "playing");
      broadcast("status-updated", { code: myRoomCode, status: status, running: room.params.running });
      emit("status-updated", room);
      return { ok: true };
    }

    function toggleLock() {
      var rooms = loadRooms();
      var room = rooms[myRoomCode];
      if (!room) return { ok: false };
      var me = room.members.find(function (m) { return m.id === clientId; });
      if (!me || me.role !== "host") return { ok: false, error: "Hanya host yang dapat mengunci parameter." };
      room.params.lockParams = !room.params.lockParams;
      room.updatedAt = nowISO();
      rooms[myRoomCode] = room;
      saveRooms(rooms);
      broadcast("lock-toggled", { code: myRoomCode, lockParams: room.params.lockParams });
      emit("lock-toggled", room);
      return { ok: true, lockParams: room.params.lockParams };
    }

    function sendChat(text) {
      var rooms = loadRooms();
      var room = rooms[myRoomCode];
      if (!room) return { ok: false };
      var me = room.members.find(function (m) { return m.id === clientId; });
      if (!me) return { ok: false };
      var msg = {
        id: uid(),
        from: clientId,
        fromName: me.name,
        fromRole: me.role,
        text: String(text).trim(),
        ts: nowISO()
      };
      room.chat.push(msg);
      if (room.chat.length > 200) room.chat = room.chat.slice(-200);
      room.updatedAt = nowISO();
      rooms[myRoomCode] = room;
      saveRooms(rooms);
      broadcast("chat-added", { code: myRoomCode, message: msg });
      emit("chat-added", room);
      return { ok: true };
    }

    function addLog(who, what, type) {
      var rooms = loadRooms();
      var room = rooms[myRoomCode];
      if (!room) return;
      var entry = { id: uid(), who: who, what: what, type: type || "info", ts: nowISO() };
      room.log.push(entry);
      if (room.log.length > 300) room.log = room.log.slice(-300);
      room.updatedAt = nowISO();
      rooms[myRoomCode] = room;
      saveRooms(rooms);
      broadcast("log-added", { code: myRoomCode, entry: entry });
      emit("log-added", room);
    }

    function setChallenge(challenge) {
      var rooms = loadRooms();
      var room = rooms[myRoomCode];
      if (!room) return { ok: false };
      room.challenge = challenge;
      room.updatedAt = nowISO();
      rooms[myRoomCode] = room;
      saveRooms(rooms);
      broadcast("challenge-set", { code: myRoomCode, challenge: challenge });
      emit("challenge-set", room);
      return { ok: true };
    }

    function saveResults(results) {
      var rooms = loadRooms();
      var room = rooms[myRoomCode];
      if (!room) return { ok: false };
      room.results = Object.assign({}, results, { savedAt: nowISO(), savedBy: clientId });
      room.updatedAt = nowISO();
      rooms[myRoomCode] = room;
      saveRooms(rooms);
      broadcast("results-saved", { code: myRoomCode, results: room.results });
      emit("results-saved", room);
      return { ok: true };
    }

    function listRooms() {
      var rooms = loadRooms();
      var out = [];
      Object.keys(rooms).forEach(function (code) {
        var r = rooms[code];
        var online = r.members.filter(function (m) { return m.online !== false; }).length;
        out.push({
          code: code,
          name: r.name,
          host: r.host,
          experiment: r.experiment,
          maxMembers: r.maxMembers,
          online: online,
          open: r.open,
          createdAt: r.createdAt
        });
      });
      out.sort(function (a, b) {
        var A = a.createdAt || "", B = b.createdAt || "";
        if (B < A) return -1;
        if (B > A) return 1;
        return 0;
      });
      return out;
    }

    function currentRoom() {
      if (!myRoomCode) return null;
      return get(myRoomCode);
    }

    function setActiveRoom(code) {
      myRoomCode = code || null;
    }

    function applyRemote(msg) {
      var type = msg.type, p = msg.payload || {};
      var rooms = loadRooms();
      switch (type) {
        case "room-created":
        case "member-joined":
        case "member-left":
        case "member-changing":
        case "params-updated":
        case "status-updated":
        case "lock-toggled":
        case "chat-added":
        case "log-added":
        case "challenge-set":
        case "results-saved":
          if (p.room) rooms[p.room.code] = p.room;
          else if (p.code && p.room) rooms[p.code] = p.room;
          else if (p.code && rooms[p.code]) {
            if (p.params) rooms[p.code].params = p.params;
            if (p.status !== undefined) rooms[p.code].status = p.status;
            if (p.running !== undefined) rooms[p.code].params.running = p.running;
            if (p.lockParams !== undefined) rooms[p.code].params.lockParams = p.lockParams;
            if (p.member) {
              var idx = rooms[p.code].members.findIndex(function (m) { return m.id === p.member.id; });
              if (idx !== -1) rooms[p.code].members[idx] = p.member;
              else rooms[p.code].members.push(p.member);
            }
            if (type === "member-left" && p.memberId !== undefined) {
              rooms[p.code].members.forEach(function (m) { if (m.id === p.memberId) m.online = false; });
            }
            if (type === "member-changing" && p.memberId !== undefined) {
              rooms[p.code].members.forEach(function (m) {
                if (m.id === p.memberId) m.isChanging = !!p.isChanging;
              });
            }
            if (p.message && !rooms[p.code].chat.some(function (m) { return m.id === p.message.id; })) {
              rooms[p.code].chat.push(p.message);
            }
            if (p.entry && !rooms[p.code].log.some(function (e) { return e.id === p.entry.id; })) {
              rooms[p.code].log.push(p.entry);
            }
            if (p.challenge !== undefined) rooms[p.code].challenge = p.challenge;
            if (p.results) rooms[p.code].results = p.results;
          }
          break;
      }
      saveRooms(rooms);
      emit("remote-sync", rooms);
      if (type === "params-updated" && p.code === myRoomCode) {
        WaveLab.setParams(p.params);
      }
      if (type === "status-updated" && p.code === myRoomCode) {
        WaveLab.setRunning(p.running);
      }
    }

    return {
      on: on, off: off,
      rooms: rooms, get: get, listRooms: listRooms,
      createRoom: createRoom, joinRoom: joinRoom, leaveRoom: leaveRoom,
      setMemberChanging: setMemberChanging,
      updateParams: updateParams, setStatus: setStatus, toggleLock: toggleLock,
      sendChat: sendChat, addLog: addLog, setChallenge: setChallenge, saveResults: saveResults,
      currentRoom: currentRoom, setActiveRoom: setActiveRoom, applyRemote: applyRemote,
      initChannel: initChannel, broadcast: broadcast,
      clientId: function () { return clientId; }
    };
  })();

  /* ---------- Renderer eksperimen ---------- */
  var MPUI = (function () {
    var el = function (id) { return document.getElementById(id); };
    var roomView = false;
    var currentMemberName = "";

    function formatTime(iso) {
      if (!iso) return "";
      var d = new Date(iso);
      return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    }

    /* ---------- Landing: daftar ruangan aktif ---------- */
    function renderRoomList() {
      var list = el("mpRoomList");
      var count = el("mpRoomCount");
      if (!list) return;
      var items = RFRooms.listRooms();
      if (count) count.textContent = items.length + (items.length === 1 ? " ruangan" : " ruangan");
      list.innerHTML = "";
      if (items.length === 0) {
        list.innerHTML = '<div class="mp-empty"><svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><circle cx="24" cy="24" r="20" stroke="#cbd5e1" stroke-width="2"/><path d="M24 14v8l4 4" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/></svg><p>Belum ada ruangan aktif. Jadilah yang pertama membuat ruangan!</p></div>';
        return;
      }
      items.forEach(function (r) {
        var card = document.createElement("div");
        card.className = "mp-room-card";
        var statusTag = r.online === 0 ? "kosong" : (r.online >= r.maxMembers ? "penuh" : "terbuka");
        var statusLabel = r.online === 0 ? "Belum ada yang online" : (r.online >= r.maxMembers ? "Penuh" : r.online + " online");
        var statusColor = r.online === 0 ? "var(--mp-text-muted)" : (r.online >= r.maxMembers ? "var(--rose)" : "var(--emerald)");
        card.innerHTML =
          '<div class="mp-room-head">' +
            '<div class="mp-room-title">' + escapeHtml(r.name) + '</div>' +
            '<div class="mp-room-code">' + r.code + '</div>' +
          '</div>' +
          '<div class="mp-room-meta">' +
            '<b>' + r.experiment + '</b>' +
            '<span>' + r.online + '/' + r.maxMembers + ' anggota</span>' +
            '<span>' + formatTime(r.createdAt) + '</span>' +
          '</div>' +
          '<div class="mp-room-desc">Eksperimen ' + labelExp(r.experiment) + ' · ' + statusLabel + '</div>' +
          '<div class="mp-card-foot">' +
            '<span class="mp-chip ' + (r.open ? 'mp-chip-cyan' : 'mp-chip-indigo') + '">' + (r.open ? 'Terbuka' : 'Kode') + '</span>' +
            '<a class="mp-badge" href="room.html?join=1&code=' + r.code + '">Gabung <span data-icon="arrow-right"></span></a>' +
          '</div>';
        if (window.RF && window.RF.initIcons) window.RF.initIcons(card);
        list.appendChild(card);
      });
    }

    function labelExp(e) {
      if (e === "transversal") return "Gelombang Transversal";
      if (e === "longitudinal") return "Gelombang Longitudinal";
      if (e === "interference") return "Interferensi Gelombang";
      return e;
    }

    /* ---------- Room view ---------- */
    function initRoomPage() {
      var params = getQueryParams();
      var code = params.code || "";
      var name = params.name || getVisitorIdentity().name || "";

      // Tombol create / join di landing sudah alihkan ke sini dengan query.
      // Jika belum ada code, tampilkan form buat/gabung sesuai params.
      if (!code) {
        if (params.create === "1") showCreateForm();
        else if (params.join === "1") showJoinForm();
        else showCreateForm(); // default
        return;
      }

      // Sudah punya code: coba gabung (jika name disertakan) atau langsung masukkan nama
      if (params.join === "1" && name) {
        var res = RFRooms.joinRoom(code, name);
        if (!res.ok) {
          showJoinForm(code, res.error);
          return;
        }
        currentMemberName = name;
        renderRoomView(res.room);
        return;
      }
      if (params.create === "1") {
        showCreateForm();
        return;
      }

      // Jika code tersedia tapi belum join: coba gabung dengan nama visitor, else form
      if (name) {
        var res2 = RFRooms.joinRoom(code, name);
        if (!res2.ok) {
          showJoinForm(code, res2.error);
          return;
        }
        currentMemberName = name;
        renderRoomView(res2.room);
        return;
      }
      showJoinForm(code);
    }

    function getQueryParams() {
      var q = {};
      try {
        var s = location.search.slice(1).split("&");
        s.forEach(function (p) {
          var kv = p.split("=");
          if (kv[0]) q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || "");
        });
      } catch (err) {}
      return q;
    }

    /* ---------- Form buat ruangan ---------- */
    function showCreateForm() {
      var wrap = el("mpRoot");
      if (!wrap) return;
      document.body.classList.add("mp-form-mode");
      wrap.innerHTML =
        '<div class="mp-panel" style="max-width:640px;margin:24px auto;padding:24px 0 40px">' +
        '<div class="mp-panel-head"><h3><span data-icon="plus-circle"></span> Buat Ruangan Baru</h3></div>' +
        '<div class="mp-panel-body" style="display:grid;gap:14px">' +
        '<div><label style="display:block;font-size:12px;font-weight:700;color:var(--mp-text-muted);margin-bottom:6px">Nama ruangan</label>' +
        '<input id="mpRoomName" type="text" placeholder="Contoh: Kelas A - Gelombang Transversal" value="Ruangan Gelombang"></div>' +
        '<div><label style="display:block;font-size:12px;font-weight:700;color:var(--mp-text-muted);margin-bottom:6px">Nama Anda (host)</label>' +
        '<input id="mpHostName" type="text" placeholder="Nama host" value=""></div>' +
        '<div><label style="display:block;font-size:12px;font-weight:700;color:var(--mp-text-muted);margin-bottom:6px">Jenis eksperimen</label>' +
        '<select id="mpExperiment" style="width:100%;padding:9px 12px;border-radius:10px;border:1px solid var(--mp-border);background:var(--mp-surface);font-size:13px">' +
        '<option value="transversal">Gelombang Transversal</option>' +
        '<option value="longitudinal">Gelombang Longitudinal</option>' +
        '<option value="interference">Interferensi Dua Sumber</option>' +
        '</select></div>' +
        '<div><label style="display:block;font-size:12px;font-weight:700;color:var(--mp-text-muted);margin-bottom:6px">Maksimum anggota</label>' +
        '<input id="mpMaxMembers" type="number" min="1" max="20" value="' + DEFAULT_MAX + '" style="width:100%;padding:9px 12px;border-radius:10px;border:1px solid var(--mp-border);background:var(--mp-surface);font-size:13px"></div>' +
        '<div><label style="display:block;font-size:12px;font-weight:700;color:var(--mp-text-muted);margin-bottom:6px">Tipe ruangan</label>' +
        '<select id="mpOpen" style="width:100%;padding:9px 12px;border-radius:10px;border:1px solid var(--mp-border);background:var(--mp-surface);font-size:13px">' +
        '<option value="1">Terbuka (siapa pun dengan kode bisa gabung)</option>' +
        '<option value="0">Hanya kode ruangan (terkunci)</option>' +
        '</select></div>' +
        '</div>' +
        '<div class="mp-panel-foot mp-form-foot" style="display:flex;gap:10px">' +
        '<button class="btn-mp-sm btn-mp-reset" id="mpBackToList">Kembali <span data-icon="arrow-left"></span></button>' +
        '<button class="btn-mp-sm btn-mp-play" id="mpCreateSubmit">Buat Ruangan <span data-icon="arrow-right"></span></button>' +
        '</div>' +
        '<div id="mpFormNotice" style="margin-top:10px"></div>' +
        '</div>';
      if (window.RF && window.RF.initIcons) window.RF.initIcons(wrap);

      var ident = getVisitorIdentity();
      var nameInp = el("mpHostName");
      if (nameInp && !nameInp.value) nameInp.value = ident.name || "Host";

      el("mpCreateSubmit").addEventListener("click", function () {
        var notice = el("mpFormNotice");
        var roomName = el("mpRoomName").value.trim();
        var hostName = el("mpHostName").value.trim();
        var maxMembers = el("mpMaxMembers").value;
        var open = el("mpOpen").value === "1";
        var experiment = el("mpExperiment").value;
        if (!hostName) { notice.innerHTML = '<div class="mp-notice mp-notice--error"><span data-icon="alert-triangle"></span> Nama host tidak boleh kosong.</div>'; if(window.RF)window.RF.initIcons(notice); return; }
        var res = RFRooms.createRoom({
          roomName: roomName || "Ruangan " + (Math.random().toString(36).slice(2,6)),
          hostName: hostName,
          experiment: experiment,
          maxMembers: maxMembers,
          open: open
        });
        if (!res.ok) { notice.innerHTML = '<div class="mp-notice mp-notice--error"><span data-icon="alert-triangle"></span> ' + escapeHtml(res.error || "Gagal membuat ruangan.") + '</div>'; if(window.RF)window.RF.initIcons(notice); return; }
        currentMemberName = hostName;
        location.href = "room.html?code=" + res.code + "&name=" + encodeURIComponent(hostName);
      });
      el("mpBackToList").addEventListener("click", function () {
        location.href = "physics-multiplayer-lab.html";
      });
      RFRooms.on("remote-sync", function () { /* landing list dihandle terpisah */ });
    }

    /* ---------- Form gabung ruangan ---------- */
    function showJoinForm(prefillCode, error) {
      var wrap = el("mpRoot");
      if (!wrap) return;
      document.body.classList.add("mp-form-mode");
      var noticeHtml = error ? '<div class="mp-notice mp-notice--error"><span data-icon="alert-triangle"></span>' + escapeHtml(error) + '</div>' : "";
      wrap.innerHTML =
        '<div class="mp-panel" style="max-width:640px;margin:24px auto;padding:24px 0 40px">' +
        '<div class="mp-panel-head"><h3><span data-icon="log-in"></span> Gabung Ruangan</h3></div>' +
        noticeHtml +
        '<div class="mp-panel-body" style="display:grid;gap:14px">' +
        '<div><label style="display:block;font-size:12px;font-weight:700;color:var(--mp-text-muted);margin-bottom:6px">Nama Anda</label>' +
        '<input id="mpJoinName" type="text" placeholder="Nama peserta" value=""></div>' +
        '<div><label style="display:block;font-size:12px;font-weight:700;color:var(--mp-text-muted);margin-bottom:6px">Kode ruangan</label>' +
        '<input id="mpJoinCode" type="text" placeholder="Contoh: XK9M2P" maxlength="8" value="' + escapeAttr(prefillCode || "") + '" style="text-transform:uppercase"></div>' +
        '</div>' +
        '<div class="mp-panel-foot mp-form-foot" style="display:flex;gap:10px">' +
        '<button class="btn-mp-sm btn-mp-reset" id="mpJoinBack">Kembali <span data-icon="arrow-left"></span></button>' +
        '<button class="btn-mp-sm btn-mp-play" id="mpJoinSubmit">Gabung <span data-icon="log-in"></span></button>' +
        '</div>' +
        '</div>';
      if (window.RF && window.RF.initIcons) window.RF.initIcons(wrap);

      var ident = getVisitorIdentity();
      var nameInp = el("mpJoinName");
      if (nameInp && !nameInp.value) nameInp.value = ident.name || "Peserta";

      el("mpJoinSubmit").addEventListener("click", function () {
        var noticeWrap = el("mpRoot");
        var name = el("mpJoinName").value.trim();
        var code = el("mpJoinCode").value.trim().toUpperCase();
        if (!name) { showNotice(noticeWrap, "Nama peserta tidak boleh kosong.", "error"); return; }
        if (!code) { showNotice(noticeWrap, "Kode ruangan tidak boleh kosong.", "error"); return; }
        var res = RFRooms.joinRoom(code, name);
        if (!res.ok) { showNotice(noticeWrap, res.error, "error"); return; }
        currentMemberName = name;
        renderRoomView(res.room);
      });
      el("mpJoinBack").addEventListener("click", function () {
        location.href = "physics-multiplayer-lab.html";
      });
    }

    function showNotice(wrap, text, type) {
      var existing = wrap.querySelector(".mp-notice");
      if (existing) existing.remove();
      var div = document.createElement("div");
      div.className = "mp-notice mp-notice--" + type;
      div.innerHTML = '<span data-icon="' + (type === "error" ? "alert-triangle" : type === "success" ? "check-circle" : "info") + '"></span>' + escapeHtml(text);
      if (window.RF && window.RF.initIcons) window.RF.initIcons(div);
      var body = wrap.querySelector(".mp-panel-body");
      if (body) body.insertAdjacentElement("afterend", div);
      else wrap.appendChild(div);
    }

    function escapeAttr(s) { return String(s || "").replace(/"/g, "&quot;"); }

    /* ---------- Render ruangan utama ---------- */
    function renderRoomView(room) {
      roomView = true;
      document.body.classList.remove("mp-form-mode");
      var wrap = el("mpRoot");
      if (!wrap) return;
      myRoomCode = room.code;

      // Pastikan URL mencerminkan ruangan aktif agar reload otomatis rejoin.
      try {
        var canonical = "room.html?code=" + encodeURIComponent(room.code) +
          (currentMemberName ? "&name=" + encodeURIComponent(currentMemberName) : "");
        if (location.search !== "?" + canonical.split("?")[1]) {
          history.replaceState(null, "", canonical);
        }
      } catch (err) {}

      wrap.innerHTML =
        '<header class="mp-room-header-bar">' +
          '<div class="mp-room-title-row">' +
            '<span data-icon="flask-conical" style="width:20px;height:20px;color:var(--mp-cyan);flex:none"></span>' +
            '<h2>' + escapeHtml(room.name) + '</h2>' +
            '<div class="mp-room-code-chip">' + room.code + '</div>' +
          '</div>' +
          '<div class="mp-status">' +
            '<span class="mp-status-dot" aria-hidden="true"></span>' +
            '<span id="mpStatusText">' + (room.status === "playing" ? "Sesi berlangsung" : "Menunggu") + '</span>' +
          '</div>' +
        '</header>' +
        '<div class="mp-room-shell">' +
          '<aside class="mp-panel" style="min-height:420px">' +
            '<div class="mp-panel-head"><h3><span data-icon="users"></span> Anggota (' + memberCount(room) + ')</h3></div>' +
            '<div class="mp-panel-body" id="mpMembersList">' + renderMembers(room) + '</div>' +
            '<div class="mp-panel-foot">' +
              '<button class="btn-mp-sm btn-mp-reset" id="mpRefreshMembers" style="width:100%"><span data-icon="refresh-cw"></span> Segarkan</button>' +
            '</div>' +
          '</aside>' +
          '<section class="mp-panel" style="min-height:700px;display:flex;flex-direction:column">' +
            '<div class="mp-exp-wrap" style="flex:0 0 300px">' +
              '<canvas id="mpCanvas"></canvas>' +
              '<div class="mp-exp-overlay" id="mpExpOverlay">' +
                '<h4 id="mpExpTitle">' + labelExp(room.experiment) + '</h4>' +
                '<p id="mpExpDesc">' + descExp(room.experiment) + '</p>' +
              '</div>' +
            '</div>' +
            '<div class="mp-panel-body" style="flex:1;overflow:auto;display:flex;flex-direction:column;gap:14px">' +
              '<div id="mpParamsContainer">' + renderParams(room.params, room) + '</div>' +
              '<div class="mp-controls" id="mpControls">' +
                '<button class="btn-mp-sm btn-mp-play" id="mpBtnPlay"><span data-icon="play"></span> Mulai</button>' +
                '<button class="btn-mp-sm btn-mp-pause" id="mpBtnPause"><span data-icon="pause"></span> Jeda</button>' +
                '<button class="btn-mp-sm btn-mp-reset" id="mpBtnReset"><span data-icon="rotate-ccw"></span> Reset</button>' +
                '<button class="btn-mp-sm btn-mp-lock" id="mpBtnLock" title="Kunci/Kunci parameter"><span data-icon="lock"></span> Kunci</button>' +
                '<button class="btn-mp-sm btn-mp-reset" id="mpBtnResults"><span data-icon="file-text"></span> Hasil &amp; PDF</button>' +
              '</div>' +
              '<div class="mp-panel" style="flex:0 0 250px;border-top:1px solid var(--mp-border)">' +
                '<div class="mp-panel-head" style="padding:10px 14px"><h3 style="font-size:13px"><span data-icon="message-square"></span> Obrolan Grup</h3></div>' +
                '<div class="mp-panel-body mp-chat" id="mpChatBody" style="padding:12px 14px"></div>' +
                '<form class="mp-chat-form" id="mpChatForm">' +
                  '<input id="mpChatInput" type="text" placeholder="Ketik pesan…">' +
                  '<button class="btn-mp-sm btn-mp-play" type="submit" id="mpBtnSend" style="padding:8px 14px"><span data-icon="send"></span></button>' +
                '</form>' +
              '</div>' +
            '</div>' +
          '</section>' +
          '<aside class="mp-panel" style="min-height:420px;display:flex;flex-direction:column">' +
            '<div class="mp-panel-head"><h3><span data-icon="activity"></span> Catatan Diskusi</h3></div>' +
            '<div class="mp-panel-body" id="mpLogBody" style="font-size:12px;color:var(--mp-text-muted)">' + renderLog(room) + '</div>' +
            '<div class="mp-panel-foot" id="mpChallengeBox">' + renderChallenge(room) + '</div>' +
            '<div class="mp-panel-foot" id="mpPhysiaBox">' + renderPhysia(room) + '</div>' +
          '</aside>' +
        '</div>';
      if (window.RF && window.RF.initIcons) window.RF.initIcons(wrap);

      // Inisialisasi canvas eksperimen setelah DOM ditempeli
      WaveLab.setup(el("mpCanvas"));
      WaveLab.setParams(room.params);
      WaveLab.setRunning(room.status === "playing");
      WaveLab.start();

      bindRoomEvents(room);
      initChat(room);
      initLog(room);
      renderMembersUpdate(room);
      renderChallengeUpdate(room);
      renderPhysiaUpdate(room);

      // listener sinkronisasi
      RFRooms.on("remote-sync", function () {
        var cur = RFRooms.currentRoom();
        if (cur) {
          renderMembersUpdate(cur);
          renderParamsUpdate(cur.params);
          renderChallengeUpdate(cur);
          renderPhysiaUpdate(cur);
          renderLogUpdate(cur);
          renderChat(cur);
          var statusText = el("mpStatusText");
          if (statusText) statusText.textContent = cur.status === "playing" ? "Sesi berlangsung" : "Menunggu";
          var overlay = el("mpExpOverlay");
          if (overlay) overlay.style.display = cur.status === "playing" ? "none" : "flex";
        }
      });
      RFRooms.on("params-updated", function (r) {
        if (r.code === room.code) {
          WaveLab.setParams(r.params);
          renderParamsUpdate(r.params);
        }
      });
      RFRooms.on("status-updated", function (r) {
        if (r.code === room.code) {
          WaveLab.setRunning(r.running);
          var st = el("mpStatusText");
          if (st) st.textContent = r.status === "playing" ? "Sesi berlangsung" : "Menunggu";
          var ov = el("mpExpOverlay");
          if (ov) ov.style.display = r.status === "playing" ? "none" : "flex";
        }
      });
      RFRooms.on("chat-added", function (r) {
        if (r.code === room.code) appendChat(r);
      });
      RFRooms.on("log-added", function (r) {
        if (r.code === room.code) renderLogUpdate(r);
      });
      RFRooms.on("challenge-set", function (r) {
        if (r.code === room.code) renderChallengeUpdate(r);
      });
      RFRooms.on("member-joined", function (r) {
        if (r.code === room.code) renderMembersUpdate(r);
      });
      RFRooms.on("member-left", function (r) {
        if (r.code === room.code) renderMembersUpdate(r);
      });
      RFRooms.on("member-changing", function (r) {
        if (r.code === room.code) renderMembersUpdate(r);
      });
    }

    function memberCount(room) { return (room.members || []).filter(function (m) { return m.online !== false; }).length; }

    function renderMembers(room) {
      var online = (room.members || []).filter(function (m) { return m.online !== false; });
      var html = "";
      online.forEach(function (m) {
        var isHost = m.role === "host";
        var isMe = m.id === RFRooms.clientId();
        var changing = m.isChanging ? " <span style='color:var(--mp-amber);font-size:10px'>(mengubah parameter…)</span>" : "";
        html +=
          '<div class="mp-member' + (isHost ? " host" : "") + (isMe ? " me" : "") + '">' +
            '<div class="mp-member-avatar">' + initials(m.name) + '</div>' +
            '<div class="mp-member-info">' +
              '<div class="mp-member-name">' + escapeHtml(m.name) + changing + '</div>' +
              '<div class="mp-member-role">' + labelRole(m.role) + (isMe ? " (Anda)" : "") + '</div>' +
            '</div>' +
            '<div class="mp-member-on" aria-hidden="true" title="Online"></div>' +
          '</div>';
      });
      if (online.length === 0) html = '<div style="padding:14px;text-align:center;color:var(--mp-text-muted);font-size:12.5px">Tidak ada anggota online.</div>';
      return html;
    }

    function renderMembersUpdate(room) {
      var list = el("mpMembersList");
      if (!list) return;
      list.innerHTML = renderMembers(room);
      var h = el("mpMembersList").previousElementSibling;
      if (h) {
        var h3 = h.querySelector("h3");
        if (h3) h3.innerHTML = '<span data-icon="users"></span> Anggota (' + memberCount(room) + ')';
        if (window.RF && window.RF.initIcons) window.RF.initIcons(h);
      }
    }

    function initials(name) {
      var parts = String(name || "").trim().split(/\s+/);
      if (parts.length >= 2) return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
      return (parts[0] || "?").charAt(0).toUpperCase();
    }

    function labelRole(r) {
      if (r === "host") return "Host";
      if (r === "adjuster-freq") return "Penyesuai Frekuensi";
      if (r === "adjuster-amp") return "Penyesuai Amplitudo";
      if (r === "observer") return "Pemati";
      return "Anggota";
    }

    function renderParams(p, room) {
      var me = room ? (room.members || []).find(function (m) { return m.id === RFRooms.clientId(); }) : null;
      var locked = p.lockParams;
      var isHost = me && me.role === "host";
      var disabled = locked && !isHost;
      var exp = p.experiment;

      var rows = [
        { key: "amplitude", label: "Amplitudo", min: 0.2, max: 3, step: 0.1, unit: " m", icon: "zap", show: exp !== "interference" },
        { key: "frequency", label: "Frekuensi", min: 0.3, max: 5, step: 0.1, unit: " Hz", icon: "activity", show: exp !== "interference" },
        { key: "speed", label: "Cepat rambat", min: 1, max: 10, step: 0.5, unit: " m/s", icon: "timer", show: exp !== "interference" },
        { key: "wavelength", label: "Panjang gelombang (λ)", min: 0.5, max: 8, step: 0.1, unit: " m", icon: "ruler", show: exp !== "interference" },
        { key: "amp1", label: "Amplitudo Sumber 1", min: 0.2, max: 3, step: 0.1, unit: "", icon: "zap", show: exp === "interference" },
        { key: "freq1", label: "Frekuensi Sumber 1", min: 0.3, max: 5, step: 0.1, unit: " Hz", icon: "activity", show: exp === "interference" },
        { key: "amp2", label: "Amplitudo Sumber 2", min: 0.2, max: 3, step: 0.1, unit: "", icon: "zap", show: exp === "interference" },
        { key: "freq2", label: "Frekuensi Sumber 2", min: 0.3, max: 5, step: 0.1, unit: " Hz", icon: "activity", show: exp === "interference" },
        { key: "phaseDiff", label: "Selisih fase", min: 0, max: 360, step: 15, unit: "°", icon: "compass", show: exp === "interference" }
      ];

      var html = "";
      rows.forEach(function (r) {
        if (!r.show) return;
        var val = p[r.key] !== undefined ? p[r.key] : 0;
        var roleRestrict = "";
        if (exp !== "interference") {
          if (r.key === "frequency" && me && me.role !== "host" && me.role !== "adjuster-freq") roleRestrict = "disabled";
          if (r.key === "amplitude" && me && me.role !== "host" && me.role !== "adjuster-amp") roleRestrict = "disabled";
          if (r.key === "speed" && me && me.role !== "host") roleRestrict = "disabled";
        } else {
          if ((r.key === "freq1" || r.key === "amp1") && me && me.role !== "host" && me.role !== "adjuster-freq") roleRestrict = "disabled";
          if ((r.key === "freq2" || r.key === "amp2") && me && me.role !== "host" && me.role !== "adjuster-amp") roleRestrict = "disabled";
          if (r.key === "phaseDiff" && me && me.role !== "host") roleRestrict = "disabled";
        }
        if (disabled && !isHost) roleRestrict = "disabled";
        html +=
          '<div class="mp-param ' + (disabled || roleRestrict ? "disabled" : "") + '" id="mpParam-' + r.key + '">' +
            '<div class="mp-param-head">' +
              '<div class="mp-param-label"><span data-icon="' + r.icon + '" style="width:14px;height:14px"></span>' + escapeHtml(r.label) + '</div>' +
              '<span class="mp-param-value" id="mpParamVal-' + r.key + '">' + val + r.unit + '</span>' +
            '</div>' +
            '<input type="range" class="mp-slider" id="mpSlider-' + r.key + '" min="' + r.min + '" max="' + r.max + '" step="' + r.step + '" value="' + val + '" ' + (disabled || roleRestrict ? "disabled" : "") + '>' +
            '<div class="mp-param-hint">' + (disabled || roleRestrict ? (locked ? "Dikunci oleh host" : "Dibatasi peran Anda") : "Seret untuk mengubah") + '</div>' +
          '</div>';
      });

      var roleBadge = me ? '<span class="mp-chip ' + (me.role === "host" ? "mp-chip-cyan" : me.role === "adjuster-freq" || me.role === "adjuster-amp" ? "mp-chip-indigo" : "mp-chip-amber") + '">' + labelRole(me.role) + '</span>' : "";
      var lockBtn = isHost ? '' : '';
      return '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px"><div style="font-size:11.5px;color:var(--mp-text-muted);font-weight:700;text-transform:uppercase;letter-spacing:0.08em">Parameter eksperimen</div>' + roleBadge + '</div>' + html +
        (isHost ? '<div style="margin-top:8px;font-size:11.5px;color:var(--mp-text-muted)">Anda adalah host. Anda dapat mengunci parameter agar anggota tidak mengubahnya.</div>' : '');
    }

    function renderParamsUpdate(p) {
      Object.keys(p).forEach(function (k) {
        var inp = el("mpSlider-" + k);
        var out = el("mpParamVal-" + k);
        if (inp && p[k] !== undefined) inp.value = p[k];
        if (out && p[k] !== undefined) out.textContent = p[k] + (unitFor(k));
      });
    }

    function unitFor(k) {
      if (k === "amplitude") return " m";
      if (k === "frequency" || k === "freq1" || k === "freq2") return " Hz";
      if (k === "speed") return " m/s";
      if (k === "wavelength") return " m";
      if (k === "phaseDiff") return "°";
      return "";
    }

    function bindRoomEvents(room) {
      var sliders = {};
      document.querySelectorAll(".mp-slider").forEach(function (inp) {
        var key = inp.id.replace("mpSlider-", "");
        sliders[key] = inp;
        inp.addEventListener("input", function () {
          var val = parseFloat(inp.value);
          var out = el("mpParamVal-" + key);
          if (out) out.textContent = val + unitFor(key);
          RFRooms.addLog(currentMemberName, "Mengubah " + key + " ke " + val + unitFor(key), "param");
          RFRooms.setMemberChanging(true);
          // debounce per-slider agar perubahan pada slider lain tidak membatalkannya
          if (!sliders._timers) sliders._timers = {};
          if (sliders._timers[key]) clearTimeout(sliders._timers[key]);
          sliders._timers[key] = setTimeout(function () {
            var upd = {}; upd[key] = val;
            RFRooms.updateParams(upd);
            RFRooms.setMemberChanging(false);
            delete sliders._timers[key];
          }, 150);
        });
        inp.addEventListener("change", function () {
          RFRooms.setMemberChanging(false);
        });
      });

      el("mpBtnPlay").addEventListener("click", function () {
        var me = (room.members || []).find(function (m) { return m.id === RFRooms.clientId(); });
        if (me && me.role !== "host") { showNotice(el("mpRoot"), "Hanya host yang dapat memulai simulasi.", "error"); return; }
        RFRooms.setStatus("playing");
        RFRooms.addLog(currentMemberName, "Memulai simulasi (" + labelExp(room.experiment) + ")", "action");
      });
      el("mpBtnPause").addEventListener("click", function () {
        var me = (room.members || []).find(function (m) { return m.id === RFRooms.clientId(); });
        if (me && me.role !== "host") { showNotice(el("mpRoot"), "Hanya host yang dapat menjeda simulasi.", "error"); return; }
        RFRooms.setStatus("paused");
        RFRooms.addLog(currentMemberName, "Menjeda simulasi.", "action");
      });
      el("mpBtnReset").addEventListener("click", function () {
        var me = (room.members || []).find(function (m) { return m.id === RFRooms.clientId(); });
        if (me && me.role !== "host") { showNotice(el("mpRoot"), "Hanya host yang dapat mereset simulasi.", "error"); return; }
        WaveLab.resetTime();
        RFRooms.setStatus("waiting");
        RFRooms.addLog(currentMemberName, "Merestet simulasi.", "action");
      });
      el("mpBtnLock").addEventListener("click", function () {
        var res = RFRooms.toggleLock();
        if (!res.ok) { showNotice(el("mpRoot"), res.error || "Gagal mengunci parameter.", "error"); return; }
        var btn = el("mpBtnLock");
        btn.classList.toggle("locked", !!res.lockParams);
        btn.title = res.lockParams ? "Buka kunci parameter" : "Kunci parameter";
        RFRooms.addLog(currentMemberName, res.lockParams ? "Mengunci parameter." : "Membuka kunci parameter.", "action");
        renderParams(RFRooms.currentRoom().params, RFRooms.currentRoom());
      });
      el("mpBtnResults").addEventListener("click", function () {
        location.href = "results.html?code=" + room.code;
      });
      el("mpRefreshMembers").addEventListener("click", function () {
        var cur = RFRooms.currentRoom();
        if (cur) renderMembersUpdate(cur);
      });

      // hand / turn-taking
      var handBtn = document.createElement("button");
      handBtn.type = "button";
      handBtn.className = "mp-hand-btn";
      handBtn.innerHTML = '<span data-icon="hand"></span> Angkat tangan';
      // sisipkan tombol tangan di bawah parameter
      var paramsContainer = el("mpParamsContainer");
      if (paramsContainer) paramsContainer.appendChild(handBtn);
      if (window.RF && window.RF.initIcons) window.RF.initIcons(handBtn);
      var handActive = false;
      handBtn.addEventListener("click", function () {
        handActive = !handActive;
        handBtn.classList.toggle("active", handActive);
        RFRooms.addLog(currentMemberName, handActive ? "Angkat tangan (minta turn)." : "Turunkan tangan.", "hand");
      });

      // Aktivasi tantangan tim (host)
      var challengeBox = el("mpChallengeBox");
      if (challengeBox) {
        challengeBox.addEventListener("click", function (e) {
          var btn = e.target.closest("#mpBtnSetChallenge");
          if (!btn) return;
          var preset = CHALLENGES[room.experiment] || CHALLENGES.transversal;
          var ch = Object.assign({}, preset, {
            createdAt: nowISO(),
            startedAt: nowISO(),
            setBy: currentMemberName
          });
          var res = RFRooms.setChallenge(ch);
          if (!res.ok) { showNotice(el("mpRoot"), res.error || "Gagal mengaktifkan tantangan.", "error"); return; }
          RFRooms.addLog(currentMemberName, "Mengaktifkan tantangan: " + ch.title, "action");
        });
      }

      // Tombol bantuan kontekstual PHYSIA
      var physiaBox = el("mpPhysiaBox");
      if (physiaBox) {
        physiaBox.addEventListener("click", function (e) {
          var btn = e.target.closest("[data-physia-ask]");
          if (!btn) return;
          var q = btn.getAttribute("data-physia-ask");
          if (window.RFPhysia) window.RFPhysia.ask(q);
        });
      }
    }

    /* ---------- Chat ---------- */
    function initChat(room) {
      var body = el("mpChatBody");
      var form = el("mpChatForm");
      var input = el("mpChatInput");
      var btn = el("mpBtnSend");
      if (!body || !form || !input || !btn) return;
      renderChat(room);
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var text = input.value.trim();
        if (!text) return;
        RFRooms.sendChat(text);
        input.value = "";
      });
      RFRooms.on("chat-added", function (r) {
        if (r.code === room.code) renderChat(r);
      });
    }

    function renderChat(room) {
      var body = el("mpChatBody");
      if (!body) return;
      body.innerHTML = "";
      (room.chat || []).slice(-80).forEach(function (m) {
        var isMe = m.from === RFRooms.clientId();
        var div = document.createElement("div");
        div.className = "mp-msg" + (isMe ? " me" : "");
        div.innerHTML =
          '<div class="mp-msg-avatar">' + initials(m.fromName) + '</div>' +
          '<div class="mp-msg-bubble">' + escapeHtml(m.text) + '</div>' +
          '<div class="mp-msg-meta">' + escapeHtml(m.fromName) + " · " + formatTime(m.ts) + "</div>";
        body.appendChild(div);
      });
      body.scrollTop = body.scrollHeight;
    }
    function appendChat(room) { renderChat(room); }

    /* ---------- Diskusi log ---------- */
    function initLog(room) {
      renderLog(room);
      RFRooms.on("log-added", function (r) {
        if (r.code === room.code) renderLog(r);
      });
    }

    function renderLog(room) {
      var body = el("mpLogBody");
      if (!body) return;
      body.innerHTML = renderLogHtml(room);
    }
    function renderLogHtml(room) {
      var logs = (room.log || []).slice(-60);
      if (logs.length === 0) return '<div style="padding:14px;text-align:center;color:var(--mp-text-muted);font-size:12.5px">Belum ada catatan diskusi.</div>';
      var html = "";
      logs.forEach(function (e) {
        var isHost = e.who === (room.host || "");
        html +=
          '<div class="mp-log-item' + (isHost ? " host" : "") + '">' +
            '<span class="mp-log-who">' + escapeHtml(e.who) + '</span>' +
            '<span class="mp-log-what">' + escapeHtml(e.what) + '</span>' +
            '<span class="mp-log-time">' + formatTime(e.ts) + '</span>' +
          '</div>';
      });
      return html;
    }
    function renderLogUpdate(room) { renderLog(room); }

    /* ---------- Tantangan tim ---------- */
    var CHALLENGES = {
      transversal: {
        id: "transversal-lambda",
        title: "Tantangan: Target Panjang Gelombang",
        goal: "Menerapkan rumus λ = v / f untuk menghasilkan panjang gelombang tertentu.",
        instruction: "Diskusikan bersama, lalu atur frekuensi dan cepat rambat agar panjang gelombang (λ) mendekati 2,5 m. Amati perubahan jarak puncak ke puncak pada canvas.",
        success: "Panjang gelombang tercapai dalam toleransi ±0,2 m DAN kelompok mampu menjelaskan hubungan f dan λ (dinilai dari ketepatan, bukan kecepatan).",
        timeLimit: 10,
        target: { key: "wavelength", value: 2.5, unit: " m", tolerance: 0.2 },
        hint: "Coba kombinasi v = 5 m/s dan f = 2 Hz, atau v = 4 m/s dan f = 1,6 Hz."
      },
      longitudinal: {
        id: "longitudinal-kompresi",
        title: "Tantangan: Memetakan Kompresi & Rarefaksi",
        goal: "Mengidentifikasi pola kompresi/rarefaksi dan arah getar partikel medium.",
        instruction: "Atur frekuensi 2,0 Hz dan amplitudo 1,2 m. Amati bagian partikel paling rapat dan paling renggang, lalu diskusikan apakah partikel ikut berpindah jauh.",
        success: "Parameter sesuai target DAN kelompok dapat menjelaskan bahwa gelombang longitudinal memindahkan energi tanpa memindahkan medium secara permanen (dinilai dari ketepatan, bukan kecepatan).",
        timeLimit: 10,
        target: { key: "frequency", value: 2.0, unit: " Hz", tolerance: 0.15 },
        hint: "Perhatikan titik-titik yang saling merapat (kompresi) dan merenggang (rarefaksi)."
      },
      interference: {
        id: "interference-fase",
        title: "Tantangan: Konstruktif vs Destruktif",
        goal: "Membedakan interferensi konstruktif dan destruktif berdasarkan selisih fase.",
        instruction: "Samakan frekuensi kedua sumber, lalu atur selisih fase 0° untuk mengamati interferensi konstruktif, kemudian 180° untuk destruktif. Catat perbedaan polanya.",
        success: "Kelompok berhasil menunjukkan kedua kondisi fase DAN menjelaskan mengapa 0° memperkuat serta 180° melemahkan (dinilai dari ketepatan, bukan kecepatan).",
        timeLimit: 12,
        target: { key: "phaseDiff", value: 180, unit: "°", tolerance: 15 },
        hint: "Pola terang cyan menandakan penguatan, ungu menandakan pelemahan."
      }
    };

    function renderChallenge(room) {
      var c = room.challenge;
      if (!c) {
        var me = (room.members || []).find(function (m) { return m.id === RFRooms.clientId(); });
        if (me && me.role === "host") {
          return '<div class="mp-challenge" style="background:transparent;border:0;box-shadow:none;padding:0">' +
            '<div class="mp-challenge-head" style="background:var(--mp-amber-soft);border-radius:12px 12px 0 0">' +
              '<h3>Tantangan Tim</h3>' +
              '<p>Pilih tantangan untuk kelompok. Penilaian berdasarkan ketepatan, bukan kecepatan.</p>' +
            '</div>' +
            '<div class="mp-challenge-body" style="border:1px solid rgba(245,158,11,0.2);border-top:0;border-radius:0 0 12px 12px">' +
              '<button type="button" class="mp-physia-btn" id="mpBtnSetChallenge" style="width:100%">' +
                '<span data-icon="target" style="width:14px;height:14px;vertical-align:-2px"></span> Aktifkan ' + escapeHtml((CHALLENGES[room.experiment] || CHALLENGES.transversal).title.replace("Tantangan: ", "")) +
              '</button>' +
            '</div>' +
          '</div>';
        }
        return '<div style="padding:12px 14px;color:var(--mp-text-muted);font-size:12.5px">Belum ada tantangan tim. Host dapat mengaktifkan tantangan untuk kelompok.</div>';
      }
      var remaining = "";
      if (c.timeLimit) {
        var end = new Date(c.startedAt || c.createdAt || nowISO()).getTime() + c.timeLimit * 60000;
        var left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        remaining = '<div class="mp-timer"><span data-icon="timer"></span> Waktu tersisa: ' + formatDuration(left) + ' (bukan penilaian)</div>';
      }
      return '<div class="mp-challenge">' +
        '<div class="mp-challenge-head">' +
          '<h3>' + escapeHtml(c.title) + '</h3>' +
          '<p><strong>Tujuan:</strong> ' + escapeHtml(c.goal) + '</p>' +
        '</div>' +
        '<div class="mp-challenge-body">' +
          '<p><strong>Instruksi:</strong> ' + escapeHtml(c.instruction) + '</p>' +
          '<p><strong>Indikator keberhasilan:</strong> ' + escapeHtml(c.success) + '</p>' +
          (c.hint ? '<p><strong>Petunjuk PHYSIA:</strong> ' + escapeHtml(c.hint) + '</p>' : '') +
          remaining +
        '</div>' +
      '</div>';
    }
    function renderChallengeUpdate(room) {
      var box = el("mpChallengeBox");
      if (!box) return;
      box.innerHTML = renderChallenge(room);
      if (window.RF && window.RF.initIcons) window.RF.initIcons(box);
    }

    /* ---------- Bantuan PHYSIA di dalam ruangan ---------- */
    function physiaGuide(exp) {
      var guides = {
        transversal: {
          goal: "Memahami hubungan amplitudo, frekuensi, cepat rambat, dan panjang gelombang pada gelombang transversal.",
          hint: "Amplitudo menentukan tinggi simpangan, frekuensi menentukan rapatnya gelombang, dan panjang gelombang mengikuti λ = v / f.",
          questions: [
            "Bagaimana bentuk gelombang berubah saat frekuensi dinaikkan?",
            "Apa yang terjadi pada panjang gelombang jika frekuensi bertambah dengan cepat rambat tetap?"
          ],
          conclusion: "Rumuskan hubungan antara frekuensi, cepat rambat, dan panjang gelombang berdasarkan pengamatan kelompok."
        },
        longitudinal: {
          goal: "Mengamati pola kompresi dan rarefaksi serta cara partikel medium bergetar sejajar arah rambat.",
          hint: "Frekuensi mengatur seberapa sering kompresi terbentuk; amplitudo mengatur besarnya simpangan partikel dari posisi setimbang.",
          questions: [
            "Di bagian mana partikel paling rapat (kompresi) dan paling renggang (rarefaksi)?",
            "Apakah partikel medium ikut berpindah jauh bersama gelombang?"
          ],
          conclusion: "Jelaskan mengapa gelombang longitudinal memindahkan energi tanpa memindahkan partikel medium secara permanen."
        },
        interference: {
          goal: "Membandingkan interferensi konstruktif dan destruktif dari dua sumber gelombang yang saling bertemu.",
          hint: "Selisih fase 0° memperkuat (konstruktif), sedangkan 180° melemahkan (destruktif) bila kedua sumber memiliki frekuensi sama.",
          questions: [
            "Pada kondisi apa amplitudo hasil superposisi mencapai maksimum?",
            "Bagaimana perubahan selisih fase memengaruhi pola interference?"
          ],
          conclusion: "Simpulkan syarat terjadinya interferensi konstruktif dan destruktif berdasarkan percobaan kelompok."
        }
      };
      return guides[exp] || guides.transversal;
    }

    function renderPhysia(room) {
      var g = physiaGuide(room.experiment);
      return '<div class="mp-physia">' +
        '<div class="mp-physia-head"><span data-icon="sparkles"></span><strong>PHYSIA · Pendamping Ruangan</strong></div>' +
        '<p><strong>Tujuan:</strong> ' + escapeHtml(g.goal) + '</p>' +
        '<p><strong>Petunjuk parameter:</strong> ' + escapeHtml(g.hint) + '</p>' +
        '<p><strong>Pertanyaan observasi:</strong></p>' +
        '<ul>' + g.questions.map(function (q) { return '<li>' + escapeHtml(q) + '</li>'; }).join("") + '</ul>' +
        '<div class="mp-physia-actions">' +
          '<button type="button" class="mp-physia-btn" data-physia-ask="' + escapeAttr(g.questions[0]) + '">Tanya PHYSIA</button>' +
          '<button type="button" class="mp-physia-btn" data-physia-ask="' + escapeAttr("Bantu kami menyusun kesimpulan: " + g.conclusion) + '">Bantu Kesimpulan</button>' +
        '</div>' +
        '</div>';
    }

    function renderPhysiaUpdate(room) {
      var box = el("mpPhysiaBox");
      if (!box) return;
      box.innerHTML = renderPhysia(room);
      if (window.RF && window.RF.initIcons) window.RF.initIcons(box);
      if (window.RFPhysia && window.RFPhysia.setSuggestions) {
        window.RFPhysia.setSuggestions(physiaHints(room));
      }
    }
    function formatDuration(sec) {
      var m = Math.floor(sec / 60); var s = sec % 60;
      return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
    }

    function descExp(e) {
      if (e === "transversal") return "Getir menyekuarkan tegak lurus arah rambat. Atur amplitudo, frekuensi, dan cepat rambat.";
      if (e === "longitudinal") return "Partikel medium getar sejajar arah rambat, membentuk kompresi dan rarefaksi.";
      if (e === "interference") return "Dua sumber berkoherensi saling bertemu, memperkuat (konstruktif) atau memperlemah (destruktif).";
      return "";
    }

    /* ---------- Ekspor PDF / hasil ---------- */
    function initResultsPage() {
      var params = getQueryParams();
      var code = params.code || "";
      if (!code) {
        document.body.innerHTML = '<div style="padding:40px;text-align:center;color:var(--mp-text-muted)"><h2>Kode ruangan tidak ditemukan.</h2><p><a href="physics-multiplayer-lab.html">Kembali ke daftar ruangan</a></p></div>';
        return;
      }
      var room = RFRooms.get(code);
      if (!room) {
        document.body.innerHTML = '<div style="padding:40px;text-align:center;color:var(--mp-text-muted)"><h2>Ruangan tidak tersedia.</h2><p><a href="physics-multiplayer-lab.html">Kembali ke daftar ruangan</a></p></div>';
        return;
      }
      RFRooms.setActiveRoom(code);
      renderResults(room, code);

      var btnPrint = el("mpBtnPrintPDF");
      var btnSave = el("mpBtnSaveResults");
      if (btnPrint) btnPrint.addEventListener("click", function () { exportResults(room, code); });
      if (btnSave) btnSave.addEventListener("click", function () {
        var conclusion = el("mpResultConclusion").value;
        RFRooms.saveResults({ conclusion: conclusion });
        showNotice(el("mpResultsRoot") || document.body, "Hasil eksperimen disimpan.", "success");
      });
    }

    /* Evaluasi tantangan: ketepatan hasil, BUKAN kecepatan */
    function evaluateChallengeHtml(room, c) {
      var p = room.params || {};
      var t = c.target;
      if (!t) {
        return '<p style="font-size:12.5px;color:#78350f;margin:8px 0 0"><strong>Evaluasi:</strong> Dinilai dari ketepatan penjelasan &amp; observasi kelompok, bukan kecepatan.</p>';
      }
      var achieved = t.key === "wavelength"
        ? (p.wavelength > 0 ? p.wavelength : (p.frequency ? p.speed / p.frequency : null))
        : p[t.key];
      if (achieved === null || achieved === undefined || isNaN(achieved)) {
        return '<p style="font-size:12.5px;color:#78350f;margin:8px 0 0"><strong>Evaluasi:</strong> Belum ada parameter terukur yang sesuai target (' + escapeHtml(t.value + t.unit) + '). Penilaian berdasarkan ketepatan, bukan kecepatan.</p>';
      }
      var selisih = Math.abs(achieved - t.value);
      var ok = selisih <= (t.tolerance || 0.2);
      var label = ok ? "Tercapai" : "Perlu perbaikan";
      var color = ok ? "#065f46" : "#991b1b";
      var bg = ok ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.10)";
      return '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:' + bg + ';color:' + color + ';font-size:12.5px">' +
        '<strong>Capaian tantangan: ' + label + '</strong><br>' +
        'Target ' + escapeHtml(t.key) + ': ' + t.value + t.unit +
        ' · Hasil kelompok: ' + achieved.toFixed(2) + t.unit +
        ' · Selisih: ' + selisih.toFixed(2) + t.unit +
        '<br><small>Dinilai dari ketepatan (toleransi ±' + (t.tolerance || 0.2) + t.unit + '), bukan kecepatan.</small>' +
      '</div>';
    }

    function renderResults(room, code) {
      var root = document.createElement("div");
      root.id = "mpResultsRoot";
      root.className = "mp-results-shell";
      var members = (room.members || []).filter(function (m) { return m.online !== false; });
      var p = room.params || {};
      var c = room.challenge;
      var r = room.results || {};

      root.innerHTML =
        '<section class="mp-results-card">' +
          '<div class="mp-results-head">' +
            '<h1>Hasil Eksperimen</h1>' +
            '<p>Ruangan <strong>' + escapeHtml(room.name) + '</strong> · Kode <strong>' + room.code + '</strong> · ' + labelExp(room.experiment) + '</p>' +
          '</div>' +
          '<div class="mp-results-body">' +
            '<div class="mp-results-grid">' +
              '<div class="mp-results-col">' +
                '<h4>Anggota Tim</h4>' +
                '<ul>' + members.map(function (m) { return '<li>' + escapeHtml(m.name) + ' <span style="opacity:0.7;font-size:11px">(' + labelRole(m.role) + ')</span></li>'; }).join("") + '</ul>' +
              '</div>' +
              '<div class="mp-results-col">' +
                '<h4>Parameter Digunakan</h4>' +
                '<ul>' +
                  (p.amplitude !== undefined ? '<li>Amplitudo: <strong>' + p.amplitude + ' m</strong></li>' : '') +
                  (p.frequency !== undefined ? '<li>Frekuensi: <strong>' + p.frequency + ' Hz</strong></li>' : '') +
                  (p.speed !== undefined ? '<li>Cepat rambat: <strong>' + p.speed + ' m/s</strong></li>' : '') +
                  (p.wavelength ? '<li>Panjang gelombang: <strong>' + p.wavelength + ' m</strong></li>' : '') +
                  (p.phaseDiff !== undefined ? '<li>Selisih fase: <strong>' + p.phaseDiff + '°</strong></li>' : '') +
                '</ul>' +
              '</div>' +
            '</div>' +
            '<div class="mp-chart-wrap" id="mpChartWrap">' +
              '<canvas id="mpResultChart" style="width:100%;height:100%;display:block"></canvas>' +
            '</div>' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:10px">' +
              '<div>' +
                '<h4 style="font-family:var(--font-head);font-size:14px;color:var(--mp-text);margin:0 0 8px;font-weight:700">Hasil Observasi</h4>' +
                '<textarea id="mpResultObservation" rows="4" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--mp-border);background:var(--mp-surface);font-size:13px" placeholder="Tulis hasil observasi kelompok…"></textarea>' +
              '</div>' +
              '<div>' +
                '<h4 style="font-family:var(--font-head);font-size:14px;color:var(--mp-text);margin:0 0 8px;font-weight:700">Kesimpulan Kelompok</h4>' +
                '<textarea id="mpResultConclusion" rows="4" style="width:100%;padding:10px;border-radius:10px;border:1px solid var(--mp-border);background:var(--mp-surface);font-size:13px" placeholder="Tulis kesimpulan kelompok…">' + (r.conclusion || "") + '</textarea>' +
              '</div>' +
            '</div>' +
            (c ? '<div style="margin-top:14px;padding:12px;border-radius:12px;background:var(--mp-amber-soft);border:1px solid rgba(245,158,11,0.2)">' +
              '<h4 style="font-family:var(--font-head);font-size:14px;color:#92400e;margin:0 0 6px;font-weight:700">' + escapeHtml(c.title) + '</h4>' +
              '<p style="font-size:12.5px;color:#78350f;margin:0 0 6px">' + escapeHtml(c.goal) + '</p>' +
              '<p style="font-size:12.5px;color:#78350f;margin:0"><strong>Indikator:</strong> ' + escapeHtml(c.success) + '</p>' +
              evaluateChallengeHtml(room, c) +
            '</div>' : '') +
            '<div style="margin-top:12px;font-size:12px;color:var(--mp-text-muted)">' +
              '<strong>Riwayat perubahan parameter:</strong><br>' +
              ((room.log || []).filter(function (e) { return e.type === "param" || e.type === "action"; }).slice(-10).map(function (e) {
                return '&nbsp;&nbsp;• ' + escapeHtml(e.who) + ': ' + escapeHtml(e.what) + ' <span style="opacity:0.6">(' + formatTime(e.ts) + ')</span>';
              }).join("<br>") || '<span style="opacity:0.6">Belum ada riwayat perubahan.</span>') +
            '</div>' +
          '</div>' +
          '<div class="mp-actions-row">' +
            '<button class="btn-mp-sm btn-mp-reset" id="mpBtnPrintPDF"><span data-icon="save"></span> Cetak / Ekspor PDF</button>' +
            '<button class="btn-mp-sm btn-mp-play" id="mpBtnSaveResults"><span data-icon="check"></span> Simpan Hasil</button>' +
            '<a class="btn-mp-sm btn-mp-reset" href="physics-multiplayer-lab.html"><span data-icon="arrow-left"></span> Kembali</a>' +
          '</div>' +
        '</section>';
      document.body.innerHTML = "";
      document.body.appendChild(root);
      if (window.RF && window.RF.initIcons) window.RF.initIcons(root);
      drawResultChart(p);
    }

    function drawResultChart(p) {
      var canvas = el("mpResultChart");
      if (!canvas) return;
      var ctx = canvas.getContext("2d");
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      function resize() {
        var rect = canvas.getBoundingClientRect();
        canvas.width = Math.max(1, rect.width) * dpr;
        canvas.height = Math.max(1, rect.height) * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        draw();
      }
      if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
      else window.addEventListener("resize", resize);
      resize();

      function draw() {
        var w = canvas.width / dpr, h = canvas.height / dpr;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        var cy = h / 2;
        var lm = (p.wavelength || (p.speed / p.frequency || 2));
        var scaleX = w / 16;
        var scaleY = Math.max(20, (h / 2 - 40) / 2.5);
        var ampPx = (p.amplitude || 1.2) * scaleY;
        // background
        var bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, "rgba(7,29,46,0.6)");
        bg.addColorStop(1, "rgba(5,13,24,0.6)");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        // grid
        ctx.strokeStyle = "rgba(148,163,184,0.12)";
        ctx.lineWidth = 1;
        for (var m = 0; m <= 16; m++) {
          var x = m * scaleX;
          if (x > w) break;
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
          ctx.fillStyle = "rgba(148,163,184,0.5)";
          ctx.font = "9px 'JetBrains Mono', monospace";
          ctx.fillText(m + " m", x + 5, h - 8);
        }
        // axis
        ctx.strokeStyle = "rgba(148,163,184,0.35)";
        ctx.setLineDash([5, 7]);
        ctx.beginPath(); ctx.moveTo(0, cy); ctx.lineTo(w, cy); ctx.stroke();
        ctx.setLineDash([]);
        // wave
        ctx.beginPath();
        for (var x = 0; x <= w; x += 2) {
          var meters = x / scaleX;
          var phase = 2 * Math.PI * (p.frequency || 1.5) * meters / (p.speed || 4);
          var y = cy + Math.sin(phase) * ampPx;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = "rgba(34,211,238,0.95)";
        ctx.lineWidth = 2.5;
        ctx.lineCap = "round";
        ctx.shadowColor = "rgba(34,211,238,0.7)";
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.shadowBlur = 0;
        // lambda ruler
        var ry = h - 36;
        var lmPx = lm * scaleX;
        if (lmPx < w - 40) {
          ctx.strokeStyle = "rgba(250,204,21,0.85)";
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(30, ry); ctx.lineTo(30 + lmPx, ry); ctx.stroke();
          ctx.fillStyle = "rgba(250,204,21,0.9)";
          ctx.font = "600 11px 'JetBrains Mono', monospace";
          ctx.fillText("λ = " + lm.toFixed(2) + " m", 34, ry - 12);
        }
      }
    }

    /* ---------- Ekspor PDF ---------- */
    var jspdfLoaded = false;
    var jspdfPromise = null;
    function loadJSPDF() {
      if (jspdfPromise) return jspdfPromise;
      jspdfPromise = new Promise(function (resolve) {
        if (window.jspdf && window.jspdf.jsPDF) { jspdfLoaded = true; resolve(window.jspdf.jsPDF); return; }
        var s = document.createElement("script");
        s.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
        s.onload = function () { jspdfLoaded = true; resolve(window.jspdf && window.jspdf.jsPDF ? window.jspdf.jsPDF : null); };
        s.onerror = function () { resolve(null); };
        document.head.appendChild(s);
      });
      return jspdfPromise;
    }

    function exportResults(room, code) {
      var members = (room.members || []).filter(function (m) { return m.online !== false; });
      var p = room.params || {};
      var observation = el("mpResultObservation").value.trim();
      var conclusion = el("mpResultConclusion").value.trim();
      var title = "Laporan Eksperimen - " + escapeHtml(room.name);
      loadJSPDF().then(function (PDF) {
        if (PDF) {
          var doc = new PDF({ orientation: "p", unit: "mm", format: "a4" });
          doc.setFont("helvetica");
          doc.setFillColor(6, 182, 212);
          doc.rect(0, 0, 210, 16, "F");
          doc.setTextColor(255, 255, 255);
          doc.setFontSize(16);
          doc.setFont("helvetica", "bold");
          doc.text("Ruang Fisika - Physics Multiplayer Lab", 14, 10);
          doc.setFont("helvetica", "normal");
          doc.setTextColor(15, 23, 42);
          doc.setFontSize(11);
          doc.text("Judul Eksperimen: " + escapePdfText(room.name), 14, 30);
          doc.text("Kode Ruangan: " + room.code, 14, 38);
          doc.text("Jenis Eksperimen: " + labelExp(room.experiment), 14, 46);
          doc.text("Tanggal: " + new Date().toLocaleDateString("id-ID"), 14, 54);
          var y = 66;
          doc.setFontSize(12);
          doc.setFont("helvetica", "bold");
          doc.text("Anggota Tim", 14, y);
          doc.setFontSize(10);
          doc.setFont("helvetica", "normal");
          y += 6;
          members.forEach(function (m) {
            doc.text("- " + escapePdfText(m.name) + " (" + labelRole(m.role) + ")", 18, y);
            y += 5.5;
          });
          y += 6;
          doc.setFontSize(12);
          doc.setFont("helvetica", "bold");
          doc.text("Parameter yang Digunakan", 14, y);
          doc.setFontSize(10);
          doc.setFont("helvetica", "normal");
          y += 6;
          var paramsList = [
            { k: "amplitude", l: "Amplitudo", u: " m" },
            { k: "frequency", l: "Frekuensi", u: " Hz" },
            { k: "speed", l: "Cepat rambat", u: " m/s" },
            { k: "wavelength", l: "Panjang gelombang (λ)", u: " m" },
            { k: "phaseDiff", l: "Selisih fase", u: "°" }
          ];
          paramsList.forEach(function (pl) {
            if (p[pl.k] !== undefined && p[pl.k] !== 0) {
              doc.text("- " + pl.l + ": " + p[pl.k] + pl.u, 18, y);
              y += 5.5;
            }
          });
          y += 8;
          doc.setFontSize(12);
          doc.setFont("helvetica", "bold");
          doc.text("Hasil Observasi", 14, y);
          doc.setFontSize(10);
          doc.setFont("helvetica", "normal");
          y += 6;
          doc.text(observation || "(belum diisi)", 18, y, { maxWidth: 180 });
          y += 14;
          doc.setFontSize(12);
          doc.setFont("helvetica", "bold");
          doc.text("Kesimpulan Kelompok", 14, y);
          doc.setFontSize(10);
          doc.setFont("helvetica", "normal");
          y += 6;
          doc.text(conclusion || "(belum diisi)", 18, y, { maxWidth: 180 });
          y += 14;
          doc.setFontSize(12);
          doc.setFont("helvetica", "bold");
          doc.text("Riwayat Perubahan Parameter", 14, y);
          doc.setFontSize(9);
          doc.setFont("helvetica", "normal");
          y += 6;
          (room.log || []).filter(function (e) { return e.type === "param" || e.type === "action"; }).slice(-12).forEach(function (e) {
            doc.text("- " + escapePdfText(e.who) + ": " + escapePdfText(e.what), 18, y);
            y += 5;
            if (y > 280) { doc.addPage(); y = 20; }
          });
          doc.save("laporan-eksperimen-" + room.code + ".pdf");
        } else {
          // fallback print
          var win = window.open("", "_blank");
          win.document.write("<html><head><title>" + title + "</title>" +
            "<style>body{font-family:Inter,sans-serif;padding:24px;color:#0f172a}h1{font-size:22px}h2{font-size:16px}ul{padding-left:20px}@media print{body{padding:0}}</style></head><body>" +
            "<h1>Laporan Eksperimen - " + escapeHtml(room.name) + "</h1>" +
            "<p><strong>Kode Ruangan:</strong> " + room.code + "</p>" +
            "<p><strong>Jenis:</strong> " + labelExp(room.experiment) + "</p>" +
            "<h2>Anggota Tim</h2><ul>" + members.map(function (m) { return "<li>" + escapeHtml(m.name) + " (" + labelRole(m.role) + ")"; }).join("") + "</ul>" +
            "<h2>Parameter</h2><ul>" +
            (p.amplitude !== undefined ? "<li>Amplitudo: " + p.amplitude + " m</li>" : "") +
            (p.frequency !== undefined ? "<li>Frekuensi: " + p.frequency + " Hz</li>" : "") +
            (p.speed !== undefined ? "<li>Cepat rambat: " + p.speed + " m/s</li>" : "") +
            (p.wavelength ? "<li>Panjang gelombang: " + p.wavelength + " m</li>" : "") +
            "</ul>" +
            "<h2>Observasi</h2><p>" + escapeHtml(observation) + "</p>" +
            "<h2>Kesimpulan</h2><p>" + escapeHtml(conclusion) + "</p>" +
            "<script>window.print()</script>" +
            "</body></html>");
          win.document.close();
        }
      });
    }

    function escapePdfText(s) {
      return String(s || "").replace(/[^\x00-\x7F]/g, function (ch) {
        // jsPDF core font supports latin-1 approx; replace common accented/Indonesian chars
        var map = { "á": "a", "à": "a", "â": "a", "ã": "a", "ä": "a", "å": "a",
          "é": "e", "è": "e", "ê": "e", "ë": "e",
          "í": "i", "ì": "i", "î": "i", "ï": "i",
          "ó": "o", "ò": "o", "ô": "o", "õ": "o", "ö": "o",
          "ú": "u", "ù": "u", "û": "u", "ü": "u",
          "ç": "c", "ñ": "n", "ß": "ss", "ø": "o", "æ": "ae" };
        return map[ch] || "?";
      }).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    function escapeHtml(s) {
      return String(s || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
    }

    /* ---------- PHYSIA petunjuk ruangan ---------- */
    function physiaHints(room) {
      // Disediakan agar halaman ruangan bisa menyelipkan saran topik ke PHYSIA.
      var exp = room.experiment;
      var hints = {
        transversal: ["Apa itu gelombang transversal?", "Apa hubungan amplitudo dengan energi gelombang?", "Bagaimana panjang gelombang dihitung?"],
        longitudinal: ["Apa itu gelombang longitudinal?", "Contoh gelombang longitudinal dalam kehidupan sehari-hari?", "Apa itu kompresi dan rarefaksi?"],
        interference: ["Apa itu interferensi gelombang?", "Perbedaan interferensi konstruktif dan destruktif?", "Apa itu selisih fase?"]
      };
      return hints[exp] || hints.transversal;
    }

    /* ---------- Boot ---------- */
    function boot() {
      var root = el("mpRoot");
      var path = location.pathname.toLowerCase();

      if (path.indexOf("room.html") !== -1) {
        RFRooms.initChannel(RFRooms.applyRemote);
        // handle cleanup saat pindah halaman
        window.addEventListener("beforeunload", function () { RFRooms.leaveRoom(); });
        initRoomPage();
        return;
      }
      if (path.indexOf("results.html") !== -1) {
        initResultsPage();
        return;
      }
      if (path.indexOf("physics-multiplayer-lab.html") !== -1) {
        renderRoomList();
        RFRooms.initChannel(function () {
          renderRoomList();
        });
        return;
      }
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", boot);
    } else {
      boot();
    }
  })();

  /* ekspos untuk konsol debugging */
  window.RFMultiplayer = { rooms: RFRooms };
})();
