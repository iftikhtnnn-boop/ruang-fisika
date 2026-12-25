/* ==========================================================================
   Ruang Fisika — Physics Multiplayer Lab 2.0
   mp-app.js — antarmuka: landing, ruang laboratorium kolaboratif, laporan.
   Semua data yang ditampilkan berasal dari data ruangan nyata (RFMP.Rooms).
   ========================================================================== */
(function () {
  "use strict";
  var Core = window.RFMP;
  if (!Core) return;
  var Rooms = Core.Rooms;
  var esc = Core.escapeHtml;
  var LAB_ROLES = Core.LAB_ROLES, ACTIVITIES = Core.ACTIVITIES;
  var PHASES = Core.PHASES, MEDIA = Core.MEDIA, EXPERIMENTS = Core.EXPERIMENTS;
  var EVIDENCE_TYPES = Core.EVIDENCE_TYPES;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function icon(name, cls) { return '<span data-icon="' + name + '"' + (cls ? ' class="' + cls + '"' : '') + '></span>'; }
  function fixIcons(root) { if (window.RF && RF.initIcons) RF.initIcons(root || document); }
  function deep(o) { return JSON.parse(JSON.stringify(o)); }

  /* ---------- Toast ---------- */
  function toast(msg, kind) {
    var wrap = document.getElementById("mpvToasts");
    if (!wrap) { wrap = document.createElement("div"); wrap.id = "mpvToasts"; wrap.className = "mpv-toasts"; document.body.appendChild(wrap); }
    var el = document.createElement("div");
    el.className = "mpv-toast " + (kind === "error" ? "is-error" : (kind === "ok" ? "is-ok" : ""));
    el.innerHTML = icon(kind === "error" ? "alert-triangle" : (kind === "ok" ? "check-circle" : "info")) + "<span>" + esc(msg) + "</span>";
    wrap.appendChild(el);
    fixIcons(el);
    setTimeout(function () {
      el.classList.add("is-out");
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 280);
    }, kind === "error" ? 4600 : 2800);
  }
  function reportRes(res) {
    if (res && res.ok === false) { toast(res.error || "Aksi gagal.", "error"); return false; }
    return true;
  }

  /* ---------- Clipboard ---------- */
  function fallbackCopy(text) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0"; ta.style.left = "-9999px";
      document.body.appendChild(ta); ta.focus(); ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  /* ---------- HTML kecil yang dipakai ulang ---------- */
  function avatarHtml(name, extraClass) {
    var hue = Core.hueFor(name || "?");
    var ini = Core.initials(name || "?");
    return '<span class="mpv-avatar ' + (extraClass || "") + '" style="--mpv-h:' + hue + '" aria-hidden="true"><span>' + esc(ini) + '</span></span>';
  }
  function levelBadge(level) {
    var lv = String(level || "Intermediate");
    return '<span class="mpv-lvl lvl-' + lv.toLowerCase() + '">' + esc(lv) + '</span>';
  }
  function roleChip(labRole) {
    var r = LAB_ROLES[labRole] || LAB_ROLES.operator;
    return '<span class="mpv-rolechip role-' + r.key + '">' + icon(r.icon) + esc(r.label) + '</span>';
  }
  function modeInfo() {
    var st = Rooms.status();
    if (st.mode === "supabase") {
      if (st.connected) return { cls: "is-live", icon: "radio", title: "Sinkron realtime Supabase", desc: "Perubahan tersinkron lintas perangkat melalui Supabase Realtime." };
      if (st.error) return { cls: "is-warn", icon: "alert-triangle", title: "Supabase terkonfigurasi, koneksi bermasalah", desc: st.error + " — perubahan tetap disimpan lokal dan dicoba dikirim ulang." };
      return { cls: "is-warn", icon: "refresh-cw", title: "Supabase terkonfigurasi — menghubungkan…", desc: "Menunggu koneksi realtime Supabase." };
    }
    return {
      cls: "is-local", icon: "info", title: "Mode lokal: sinkron antar tab browser ini",
      desc: "Data tersimpan di localStorage browser ini dan tersinkron antar tab lewat BroadcastChannel. Untuk sinkron lintas perangkat, hubungkan Supabase (lihat supabase/README.md)."
    };
  }
  function modeBannerHtml(compact) {
    var m = modeInfo();
    return '<div class="mpv-modebanner ' + m.cls + (compact ? " is-compact" : "") + '">' +
      icon(m.icon) + '<div><strong>' + esc(m.title) + '</strong><span>' + esc(m.desc) + '</span></div>' +
      (compact ? "" : '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" data-act="refresh-sync">' + icon("refresh-cw") + ' Muat ulang data</button>') +
    '</div>';
  }
  function missionOptionsHtml(includeNone) {
    var groups = { Beginner: [], Intermediate: [], Advanced: [] };
    Core.CASE_CATALOG.forEach(function (m) { (groups[m.level] || groups.Intermediate).push(m); });
    var html = includeNone ? '<option value="">— Pilih kasus nanti di Lobby —</option>' : "";
    ["Beginner", "Intermediate", "Advanced"].forEach(function (lv) {
      if (!groups[lv].length) return;
      html += '<optgroup label="' + lv + '">';
      groups[lv].forEach(function (m) {
        html += '<option value="' + esc(m.id) + '">' + esc(m.title) + ' — ' + esc(Core.fieldLabel(m.field)) + '</option>';
      });
      html += '</optgroup>';
    });
    return html;
  }

  /* ======================================================================
     BAGIAN 1 — LANDING (physics-multiplayer-lab.html)
     ====================================================================== */
  var land = { heroSim: null, listQueued: false, joining: false };

  function bootLanding() {
    var ident = Core.getVisitorIdentity();
    var cn = document.getElementById("mpvCreateHostName");
    var jn = document.getElementById("mpvJoinName");
    if (cn && !cn.value) cn.value = ident.name || "";
    if (jn && !jn.value) jn.value = ident.name || "";
    var ms = document.getElementById("mpvCreateMission");
    if (ms) ms.innerHTML = missionOptionsHtml(true);

    // Hero: visualisasi gelombang ambient memakai simulator yang sama
    var heroCanvas = document.getElementById("mpvHeroCanvas");
    if (heroCanvas && Core.createSim) {
      try {
        land.heroSim = Core.createSim(heroCanvas, { experiment: "transversal" });
        land.heroSim.setStatic({ frequency: 1.4, amplitude: 1.3, speed: 4.0, experiment: "transversal" }, "transversal", true);
      } catch (e) { land.heroSim = null; }
    }

    renderLandingMode();
    renderLandingRooms();
    Rooms.on("status", function () { renderLandingMode(); });
    Rooms.on("rooms", function () {
      if (land.listQueued) return;
      land.listQueued = true;
      requestAnimationFrame(function () { land.listQueued = false; renderLandingMode(); renderLandingRooms(); });
    });
    Rooms.on("storage-error", function () { toast("Penyimpanan browser penuh. Hapus ruangan lama atau gunakan Supabase.", "error"); });
    try { Rooms.syncRooms(); } catch (e) {}
    setInterval(function () { if (document.getElementById("mpRoomList")) renderLandingRooms(); }, 5000);

    var createForm = document.getElementById("mpvCreateForm");
    if (createForm) {
      createForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var errEl = document.getElementById("mpvCreateError");
        var hostName = $("#mpvCreateHostName").value.trim();
        var roomName = $("#mpvCreateRoomName").value.trim();
        var maxMembers = parseInt($("#mpvCreateMax").value, 10) || 6;
        var missionId = $("#mpvCreateMission").value || null;
        if (errEl) errEl.textContent = "";
        if (!hostName) { if (errEl) errEl.textContent = "Nama host wajib diisi."; $("#mpvCreateHostName").focus(); return; }
        var btn = createForm.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;
        var res = Rooms.createRoom({ roomName: roomName, hostName: hostName, maxMembers: maxMembers, missionId: missionId });
        if (!res || !res.ok) {
          if (btn) btn.disabled = false;
          var msg = (res && res.error) || "Gagal membuat ruangan.";
          if (errEl) errEl.textContent = msg;
          toast(msg, "error");
          return;
        }
        location.href = "room.html?code=" + encodeURIComponent(res.code);
      });
    }

    var joinForm = document.getElementById("mpvJoinForm");
    if (joinForm) {
      joinForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var errEl = document.getElementById("mpvJoinError");
        var code = $("#mpvJoinCode").value.trim().toUpperCase();
        var name = $("#mpvJoinName").value.trim();
        if (errEl) errEl.textContent = "";
        if (!code) { if (errEl) errEl.textContent = "Kode ruangan wajib diisi."; $("#mpvJoinCode").focus(); return; }
        if (!name) { if (errEl) errEl.textContent = "Nama peserta wajib diisi."; $("#mpvJoinName").focus(); return; }
        if (land.joining) return;
        land.joining = true;
        var btn = joinForm.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;
        Rooms.joinRoom(code, name).then(function (res) {
          land.joining = false;
          if (btn) btn.disabled = false;
          if (!res || !res.ok) {
            var msg = (res && res.error) || "Gagal bergabung.";
            if (errEl) errEl.textContent = msg;
            toast(msg, "error");
            return;
          }
          location.href = "room.html?code=" + encodeURIComponent(res.code);
        });
      });
    }

    document.addEventListener("click", function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest("[data-room-join]") : null;
      if (!btn) return;
      var code = btn.getAttribute("data-room-join");
      var nameInput = document.getElementById("mpvJoinName");
      var name = nameInput ? nameInput.value.trim() : "";
      var codeInput = document.getElementById("mpvJoinCode");
      if (codeInput) codeInput.value = code;
      if (!name) {
        var jf = document.getElementById("mpvJoinForm");
        if (jf) jf.scrollIntoView({ behavior: "smooth", block: "center" });
        if (nameInput) { nameInput.focus(); toast("Isi nama peserta dulu untuk bergabung ke ruangan " + code + ".", "info"); }
        return;
      }
      if (land.joining) return;
      land.joining = true;
      btn.disabled = true;
      Rooms.joinRoom(code, name).then(function (res) {
        land.joining = false;
        btn.disabled = false;
        if (!res || !res.ok) { toast((res && res.error) || "Gagal bergabung.", "error"); return; }
        location.href = "room.html?code=" + encodeURIComponent(res.code);
      });
    });
  }

  function renderLandingMode() {
    var el = document.getElementById("mpvSyncBanner");
    if (el) { el.innerHTML = modeBannerHtml(false); fixIcons(el); }
  }
  function renderLandingRooms() {
    var list = document.getElementById("mpRoomList");
    if (!list) return;
    var count = document.getElementById("mpRoomCount");
    var items = Rooms.listRooms();
    if (count) count.textContent = items.length === 1 ? "1 ruangan" : "0 ruangan";
    if (count) count.textContent = items.length + " ruangan";
    if (!items.length) {
      list.innerHTML = '<div class="mpv-empty">' + icon("flask-conical") +
        '<div><strong>Belum ada ruangan aktif.</strong><p>Buat ruangan pertama Anda, pilih kasus misteri, lalu undang teman lewat kode atau tautan undangan.</p></div></div>';
      fixIcons(list);
      return;
    }
    var html = "";
    items.forEach(function (r) {
      var lvl = r.missionLevel || "";
      html += '<article class="mpv-roomcard">' +
        '<div class="mpv-roomcard-top">' +
          '<span class="mpv-roomcode">' + icon("key-round") + esc(r.code) + '</span>' +
          '<span class="mpv-pill ' + (r.online > 0 ? "is-live" : "is-idle") + '">' + (r.online > 0 ? r.online + " online" : "kosong") + '</span>' +
        '</div>' +
        '<h3>' + esc(r.name) + '</h3>' +
        '<div class="mpv-roomcard-mission">' +
          (r.missionTitle ? '<strong>' + esc(r.missionTitle) + '</strong>' + (lvl ? levelBadge(lvl) : "") : '<span class="mpv-muted">Belum memilih kasus</span>') +
        '</div>' +
        '<div class="mpv-roomcard-meta">' +
          '<span>' + icon("user") + esc(r.host) + '</span>' +
          '<span>' + icon("users") + r.online + "/" + r.maxMembers + '</span>' +
          '<span>' + icon("compass") + esc(r.phaseLabel) + '</span>' +
        '</div>' +
        '<div class="mpv-progress-mini" title="Progres misi"><span style="width:' + Math.max(0, Math.min(100, r.progress || 0)) + '%"></span></div>' +
        '<div class="mpv-roomcard-foot">' +
          '<small>Diperbarui ' + esc(Core.timeAgo(r.updatedAt)) + ' · progres ' + (r.progress || 0) + '%</small>' +
          '<button type="button" class="mpv-btn mpv-btn-primary mpv-btn-sm" data-room-join="' + esc(r.code) + '">' + icon("log-in") + ' Gabung</button>' +
        '</div>' +
      '</article>';
    });
    list.innerHTML = html;
    fixIcons(list);
  }

  /* ======================================================================
     BAGIAN 2 — RUANG LABORATORIUM (room.html)
     ====================================================================== */
  var S = {
    code: null, room: null, tab: "misi", lastPhase: null,
    sim: null, board: null, boardTool: "pen", boardColor: "cyan",
    activeTopic: "umum", sigs: {}, bodyGen: 0, bodySig: "",
    entered: false, typing: false, typingAt: 0, typingStopTimer: null,
    pendingParams: {}, paramFlushTimer: null, solTimer: null,
    reviewBusy: false, timersStarted: false, sigStack: []
  };

  function currentMe() { return S.room ? Rooms.member(S.room) : null; }
  function onlineMembers(r) { return (r.members || []).filter(function (m) { return Rooms.isOnline(m); }); }
  function inviteLink(code) {
    var base = location.href.split("?")[0].split("#")[0].replace(/[^/]*$/, "");
    return base + "room.html?code=" + encodeURIComponent(code) + "&invite=1";
  }
  function activityInfo(m, r) {
    if (!Rooms.isOnline(m)) return { key: "offline", label: "Offline", icon: "clock", cls: "offline" };
    var a = (m.activity && ACTIVITIES[m.activity.key]) || ACTIVITIES.ready;
    return { key: a.key, label: a.label, icon: a.icon, cls: a.cls };
  }
  function decFor(kind, value) {
    if (kind === "frequency" || kind === "phaseDiff") return 0;
    if (kind === "period") return 3;
    return (Number(value) || 0) >= 100 ? 0 : 2;
  }
  function isHost() { var me = currentMe(); return !!(me && me.role === "host"); }
  function isCoord() { var me = currentMe(); return !!(me && (me.role === "host" || me.labRole === "coordinator")); }
  function canGoPhase(target) {
    var r = S.room, me = currentMe();
    if (!r || !me || !r.mission) return false;
    if (!(me.role === "host" || me.labRole === "coordinator")) return false;
    if (target === "lobby" || target === r.phase) return false;
    if (target === "completed") return false;
    if (target === "conference" && !(r.solution && r.solution.publishedAt)) return false;
    return true;
  }
  function defaultTabForPhase(phase) {
    if (phase === "lobby" || phase === "briefing") return "misi";
    if (phase === "prediction" || phase === "experiment") return "eksperimen";
    if (phase === "analysis") return "bukti";
    if (phase === "solution") return "solusi";
    return "konferensi";
  }
  function setText(id, text) {
    var el = document.getElementById(id);
    if (el && el.textContent !== text) el.textContent = text;
  }
  function region(id, sig, html, after) {
    var el = document.getElementById(id);
    if (!el) return false;
    var s = typeof sig === "string" ? sig : JSON.stringify(sig);
    var key = "r:" + id;
    if (S.sigs[key] === s) return false;
    S.sigs[key] = s;
    el.innerHTML = typeof html === "function" ? html() : html;
    fixIcons(el);
    if (after) { try { after(el); } catch (e) {} }
    return true;
  }
  function resetSig(id) { delete S.sigs["r:" + id]; }

  /* ---------- Gerbang: buat / gabung ruangan di room.html ---------- */
  function gateShell(inner) {
    return '<div class="mpv mpv-gate-wrap"><div class="mpv-gate">' + inner +
      '<div class="mpv-gate-foot"><a class="mpv-btn mpv-btn-ghost mpv-btn-sm" href="physics-multiplayer-lab.html">' + icon("arrow-left") + ' Kembali ke Physics Multiplayer Lab</a></div>' +
      '</div></div>';
  }
  function maxOptions(selected) {
    var opts = "";
    for (var i = 2; i <= 12; i++) opts += '<option value="' + i + '"' + (i === selected ? " selected" : "") + '>' + i + ' anggota</option>';
    return opts;
  }
  function showRoomGate(mode) {
    var root = document.getElementById("mpRoot");
    if (!root) return;
    var ident = Core.getVisitorIdentity();
    var inner = "";
    if (mode === "create") {
      inner = '<div class="mpv-gate-head"><span class="mpv-eyebrow">' + icon("flask-conical") + ' Physics Multiplayer Lab 2.0</span>' +
        '<h2>Buat Ruangan Laboratorium</h2><p>Pilih nama ruangan, kasus misteri (boleh nanti di Lobby), dan jumlah anggota. Kode ruang dibuat otomatis.</p></div>' +
        '<form class="mpv-form" data-form="gate-create" autocomplete="off">' +
          '<label>Nama ruangan<input id="mpvGateRoomName" maxlength="46" placeholder="mis. Lab X IPA 2 — Sesi 1"></label>' +
          '<label>Nama host<input id="mpvGateHostName" maxlength="40" required value="' + esc(ident.name || "") + '" placeholder="Nama Anda"></label>' +
          '<div class="mpv-form-row">' +
            '<label>Maksimum anggota<select id="mpvGateMax">' + maxOptions(6) + '</select></label>' +
            '<label>Kasus misteri<select id="mpvGateMission">' + missionOptionsHtml(true) + '</select></label>' +
          '</div>' +
          '<p class="mpv-form-err" id="mpvGateError"></p>' +
          '<button type="submit" class="mpv-btn mpv-btn-primary">' + icon("plus") + ' Buat &amp; Masuk Ruangan</button>' +
        '</form>';
    } else if (mode === "join") {
      inner = '<div class="mpv-gate-head"><span class="mpv-eyebrow">' + icon("log-in") + ' Physics Multiplayer Lab 2.0</span>' +
        '<h2>Gabung ke Ruangan</h2><p>Masukkan nama dan kode ruangan (6 karakter) yang diberikan host.</p></div>' +
        '<form class="mpv-form" data-form="gate-join" autocomplete="off">' +
          '<label>Nama peserta<input id="mpvGateJoinName" maxlength="40" required value="' + esc(ident.name || "") + '" placeholder="Nama Anda"></label>' +
          '<label>Kode ruangan<input id="mpvGateJoinCode" maxlength="8" required placeholder="mis. K7M2QX" style="text-transform:uppercase;letter-spacing:.18em;font-family:var(--font-mono,monospace)"></label>' +
          '<p class="mpv-form-err" id="mpvGateError"></p>' +
          '<button type="submit" class="mpv-btn mpv-btn-primary">' + icon("log-in") + ' Gabung Ruangan</button>' +
        '</form>';
    } else {
      inner = '<div class="mpv-gate-head"><span class="mpv-eyebrow">' + icon("flask-conical") + ' Physics Multiplayer Lab 2.0</span>' +
        '<h2>Mulai Laboratorium Kolaboratif</h2><p>Buat ruangan baru sebagai host, atau gabung ke ruangan teman memakai kode ruangan.</p></div>' +
        '<div class="mpv-gate-choose">' +
          '<button type="button" class="mpv-btn mpv-btn-primary" data-act="gate-mode" data-mode="create">' + icon("plus") + ' Buat Ruangan Baru</button>' +
          '<button type="button" class="mpv-btn mpv-btn-ghost" data-act="gate-mode" data-mode="join">' + icon("log-in") + ' Gabung dengan Kode</button>' +
        '</div>';
    }
    root.innerHTML = gateShell(inner);
    fixIcons(root);
  }
  function showRoomMissing(code, errMsg) {
    var root = document.getElementById("mpRoot");
    if (!root) return;
    root.innerHTML = gateShell('<div class="mpv-gate-head"><span class="mpv-eyebrow">' + icon("alert-triangle") + ' Ruangan tidak ditemukan</span>' +
      '<h2>Kode ' + esc(code) + ' tidak tersedia di perangkat ini</h2>' +
      '<p>' + esc(errMsg || "Ruangan belum ada, kode salah, atau data tersimpan di perangkat lain. Pada mode lokal (tanpa Supabase), ruangan hanya tersinkron antar tab di browser yang sama.") + '</p></div>' +
      '<div class="mpv-gate-choose">' +
        '<button type="button" class="mpv-btn mpv-btn-primary" data-act="gate-mode" data-mode="join">' + icon("log-in") + ' Coba Kode Lain</button>' +
        '<button type="button" class="mpv-btn mpv-btn-ghost" data-act="gate-mode" data-mode="create">' + icon("plus") + ' Buat Ruangan Baru</button>' +
      '</div>');
    fixIcons(root);
  }
  function showRoomJoin(code, room, errorMsg, invited) {
    var root = document.getElementById("mpRoot");
    if (!root) return;
    var ident = Core.getVisitorIdentity();
    var full = onlineMembers(room).length >= room.maxMembers;
    var mTitle = room.mission ? (esc(room.mission.title) + " " + levelBadge(room.mission.level)) : '<span class="mpv-muted">Belum memilih kasus</span>';
    var inner = '<div class="mpv-gate-head"><span class="mpv-eyebrow">' + icon(invited ? "mail" : "users") + (invited ? " Undangan bergabung" : " Gabung ruangan") + '</span>' +
      '<h2>' + esc(room.name) + '</h2><p>Host: <strong>' + esc(room.host) + '</strong> · Tahap <strong>' + esc(Core.phaseInfo(room.phase).label) + '</strong> · ' + onlineMembers(room).length + '/' + room.maxMembers + ' online</p></div>' +
      '<div class="mpv-invite-preview"><div>' + icon("compass") + '<span>Kasus: ' + mTitle + '</span></div><div>' + icon("key-round") + '<span>Kode: <strong>' + esc(code) + '</strong></span></div></div>' +
      '<form class="mpv-form" data-form="gate-join" autocomplete="off">' +
        '<label>Nama peserta<input id="mpvGateJoinName" maxlength="40" required value="' + esc(ident.name || "") + '" placeholder="Nama Anda"></label>' +
        '<label>Kode ruangan<input id="mpvGateJoinCode" maxlength="8" required value="' + esc(code) + '" style="text-transform:uppercase;letter-spacing:.18em;font-family:var(--font-mono,monospace)"></label>' +
        '<p class="mpv-form-err" id="mpvGateError">' + esc(errorMsg || (full ? "Ruangan sudah penuh (" + room.maxMembers + " anggota online)." : "")) + '</p>' +
        '<button type="submit" class="mpv-btn mpv-btn-primary"' + (full ? " disabled" : "") + '>' + icon("log-in") + (full ? ' Ruangan penuh' : ' Gabung Ruangan') + '</button>' +
      '</form>';
    root.innerHTML = gateShell(inner);
    fixIcons(root);
  }
  function bootRoomPage() {
    var q = Core.getQueryParams();
    var code = String(q.code || "").trim().toUpperCase();
    if (code) { openExistingRoom(code); return; }
    if (q.create === "1") { showRoomGate("create"); return; }
    if (q.join === "1" || q.code === "") { showRoomGate("join"); return; }
    showRoomGate("choose");
  }
  function openExistingRoom(code) {
    code = String(code).toUpperCase();
    var root = document.getElementById("mpRoot");
    if (root) {
      root.innerHTML = '<div class="mpv mpv-loading"><span class="mpv-spinner"></span><p>Memuat ruangan ' + esc(code) + '…</p></div>';
      fixIcons(root);
    }
    Rooms.setActiveRoom(code);
    Rooms.fetchRoomAsync(code).then(function (room) {
      if (!room) { showRoomMissing(code); return; }
      var me = Rooms.member(room);
      if (me) {
        Rooms.joinRoom(code, me.name).then(function (res) {
          if (res && res.ok) enterRoom(code);
          else showRoomJoin(code, room, (res && res.error) || "");
        });
        return;
      }
      var q = Core.getQueryParams();
      showRoomJoin(code, room, "", q.invite === "1");
    });
  }

  function closeBoard() {
    if (S.board) { try { S.board.destroy(); } catch (e) {} S.board = null; }
  }
  function enterRoom(code) {
    code = String(code || "").toUpperCase();
    var room = Rooms.get(code);
    if (!room) { showRoomMissing(code); return; }
    if (!Rooms.member(room)) { showRoomJoin(code, room, "Anda belum terdaftar sebagai anggota ruangan ini."); return; }
    closeBoard();
    if (S.sim) { try { S.sim.destroy(); } catch (e) {} S.sim = null; }
    S.code = code; S.room = room; Rooms.setActiveRoom(code);
    S.tab = defaultTabForPhase(room.phase);
    S.lastPhase = null; S.sigs = {}; S.bodySig = ""; S.bodyGen = 0; S.pendingParams = {};
    clearTimeout(S.paramFlushTimer); clearTimeout(S.solTimer);
    S.typing = false; S.entered = true; S.reviewBusy = false;
    try { S.activeTopic = localStorage.getItem("rf_mp_topic_" + code) || "umum"; } catch (e) { S.activeTopic = "umum"; }
    try { history.replaceState(null, "", "room.html?code=" + encodeURIComponent(code)); } catch (e) {}
    buildRoomShell();
    if (window.RF) RF.initIcons(document.getElementById("mpRoot"));
    startRoomTimers();
    onRoomChanged(room, "enter", true);
  }
  function buildRoomShell() {
    var root = document.getElementById("mpRoot");
    if (!root) return;
    root.innerHTML =
      '<div class="mpv mpv-room" id="mpvRoom">' +
        '<div class="mpv-room-top">' +
          '<div class="mpv-room-title">' +
            '<span class="mpv-room-ico">' + icon("flask-conical") + '</span>' +
            '<div class="mpv-room-name"><h2 id="labRoomName">—</h2><div class="mpv-room-sub" id="labRoomSub"></div></div>' +
            '<button type="button" class="mpv-codechip" data-act="copy-code" title="Salin kode ruangan">' + icon("key-round") + '<span id="labRoomCode">' + esc(S.code) + '</span>' + icon("save") + '</button>' +
          '</div>' +
          '<div class="mpv-room-actions">' +
            '<a class="mpv-btn mpv-btn-ghost mpv-btn-sm" id="labReportLink" href="results.html?code=' + esc(S.code) + '">' + icon("file-text") + ' Laporan</a>' +
            '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" data-act="change-name">' + icon("pencil") + ' Nama</button>' +
            '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" data-act="leave">' + icon("log-out") + ' Keluar</button>' +
          '</div>' +
        '</div>' +
        '<div id="labSyncBar"></div>' +
        '<div id="labStepper" class="mpv-stepper-wrap"></div>' +
        '<div class="mpv-grid">' +
          '<aside class="mpv-col mpv-col-left" id="labLeft"></aside>' +
          '<section class="mpv-col mpv-col-center">' +
            '<div class="mpv-stage-card" id="labStageCard">' +
              '<div class="mpv-stage-head" id="labStageHead"></div>' +
              '<div class="mpv-stage-canvas-wrap">' +
                '<canvas id="labSimCanvas" class="mpv-stage-canvas" aria-label="Visualisasi eksperimen"></canvas>' +
                '<div class="mpv-stage-empty" id="labStageEmpty">' + icon("flask-conical") + '<strong>Stasiun eksperimen menunggu kasus</strong><span>Pilih kasus misteri di tab Misi untuk memulai visualisasi.</span></div>' +
              '</div>' +
              '<div class="mpv-quickread" id="labQuickRead"></div>' +
            '</div>' +
            '<div class="mpv-tabs" id="labTabBar" role="tablist" aria-label="Panel laboratorium"></div>' +
            '<div class="mpv-tab-body" id="labTabBody"></div>' +
          '</section>' +
          '<aside class="mpv-col mpv-col-right" id="labRight">' +
            '<div class="mpv-comm-head">' +
              '<div class="mpv-comm-title"><strong>' + icon("message-square") + ' Pusat Komunikasi</strong><span id="labOnlineCount" class="mpv-muted"></span></div>' +
              '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" id="labHandBtn" data-act="raise-hand" title="Minta giliran bicara">' + icon("hand") + ' Angkat tangan</button>' +
            '</div>' +
            '<div id="labHands" class="mpv-hands"></div>' +
            '<div id="labPinned" class="mpv-pinned"></div>' +
            '<div id="labTopics" class="mpv-topics"></div>' +
            '<div id="labChatList" class="mpv-chatlist"></div>' +
            '<div id="labTyping" class="mpv-typing"></div>' +
            '<form id="labChatForm" class="mpv-chatcomposer" data-form="chat" autocomplete="off">' +
              '<textarea id="labChatInput" rows="2" maxlength="600" placeholder="Tulis pesan untuk tim… (pilih topik di atas)" aria-label="Pesan diskusi"></textarea>' +
              '<div class="mpv-chatcomposer-foot"><small id="labTopicHint"></small><button type="submit" class="mpv-btn mpv-btn-primary mpv-btn-sm">' + icon("send") + ' Kirim</button></div>' +
            '</form>' +
          '</aside>' +
        '</div>' +
      '</div>';
    S.sim = Core.createSim(document.getElementById("labSimCanvas"));
  }
  function startRoomTimers() {
    if (S.timersStarted) return;
    S.timersStarted = true;
    setInterval(function () { if (S.entered) Rooms.heartbeat(); }, 15000);
    setInterval(function () {
      if (!S.entered) return;
      renderTyping();
      renderHands();
    }, 2200);
    window.addEventListener("pagehide", function () {
      if (!S.entered) return;
      try { if (S.typing) { S.typing = false; Rooms.setTyping(false); } } catch (e) {}
      try { Rooms.leaveRoom(true); } catch (e2) {}
      S.entered = false;
    });
    window.addEventListener("pageshow", function (ev) {
      if (!ev.persisted || !S.code || S.entered) return;
      var r = Rooms.get(S.code);
      var me = r ? Rooms.member(r) : null;
      if (!me) return;
      Rooms.joinRoom(S.code, me.name).then(function (res) {
        if (res && res.ok) {
          S.entered = true; S.lastPhase = null; S.sigs = {};
          onRoomChanged(Rooms.get(S.code), "enter", true);
        }
      });
    });
  }

  /* ---------- Header, banner mode, stepper ---------- */
  function renderHeader() {
    var r = S.room, me = currentMe();
    if (!r || !me) return;
    setText("labRoomName", r.name);
    setText("labRoomSub", "Host: " + r.host + " · " + r.members.length + " anggota · " + Core.phaseInfo(r.phase).label);
    var link = document.getElementById("labReportLink");
    if (link) link.setAttribute("href", "results.html?code=" + encodeURIComponent(r.code));
    setText("labOnlineCount", onlineMembers(r).length + " online");
  }
  function renderSyncBar() {
    region("labSyncBar", JSON.stringify(Rooms.status()), function () { return modeBannerHtml(true); });
  }
  function renderStepper() {
    var r = S.room, me = currentMe();
    if (!r || !me) return;
    var curIdx = Core.phaseIndex(r.phase);
    var canMove = !!(me.role === "host" || me.labRole === "coordinator");
    var nextPhase = PHASES[curIdx + 1] || null;
    var published = !!(r.solution && r.solution.publishedAt);
    var sig = [r.phase, canMove, me.role, r.mission ? r.mission.id : "", published ? 1 : 0];
    region("labStepper", sig, function () {
      var html = '<div class="mpv-stepper" role="list">';
      PHASES.forEach(function (p, i) {
        var state = i < curIdx ? "is-done" : (i === curIdx ? "is-current" : "is-todo");
        var body = '<span class="mpv-step-ico">' + icon(i < curIdx ? "check" : p.icon) + '</span><span class="mpv-step-label">' + esc(p.label) + '</span>';
        if (canGoPhase(p.key)) {
          html += '<button type="button" role="listitem" class="mpv-step ' + state + ' is-clickable" data-act="goto-phase" data-phase="' + p.key + '" title="Pindah ke tahap ' + esc(p.label) + '">' + body + '</button>';
        } else {
          html += '<span role="listitem" class="mpv-step ' + state + '"' + (i === curIdx ? ' aria-current="step"' : '') + '>' + body + '</span>';
        }
      });
      html += '</div>';
      html += '<div class="mpv-stepper-bar"><div class="mpv-phase-now">' + icon(Core.phaseInfo(r.phase).icon) + '<div><strong>' + esc(Core.phaseInfo(r.phase).label) + '</strong><small>' + esc(Core.phaseInfo(r.phase).desc) + '</small></div></div><div class="mpv-phase-actions">';
      if (!r.mission) {
        html += '<small class="mpv-muted">' + (me.role === "host" ? 'Pilih kasus misteri di tab Misi untuk memulai alur penelitian.' : 'Menunggu host memilih kasus misteri.') + '</small>';
      } else if (r.phase === "completed") {
        html += '<a class="mpv-btn mpv-btn-primary mpv-btn-sm" href="results.html?code=' + encodeURIComponent(r.code) + '">' + icon("file-text") + ' Laporan &amp; PDF</a>';
        if (me.role === "host") html += '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" data-act="new-mission">' + icon("plus-circle") + ' Misi Baru</button>';
      } else if (r.phase === "solution") {
        html += '<small class="mpv-muted">' + (canMove ? 'Publikasikan solusi di tab Solusi untuk membuka konferensi.' : 'Menunggu koordinator/host mempublikasikan solusi.') + '</small>';
        if (canMove) html += '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" data-act="open-tab" data-tab="solusi">' + icon("target") + ' Buka Solusi</button>';
      } else if (r.phase === "conference") {
        if (me.role === "host") html += '<button type="button" class="mpv-btn mpv-btn-primary mpv-btn-sm" data-act="finish-mission">' + icon("check-circle") + ' Selesaikan Misi</button>';
        else html += '<small class="mpv-muted">Presentasi, tanya jawab, dan penilaian antartim. Menunggu host menyelesaikan misi.</small>';
      } else if (nextPhase) {
        if (canMove) {
          if (nextPhase.key === "conference" && !published) html += '<small class="mpv-muted">Publikasikan solusi di tab Solusi untuk lanjut ke Konferensi.</small>';
          else html += '<button type="button" class="mpv-btn mpv-btn-primary mpv-btn-sm" data-act="next-phase">' + icon("arrow-right") + ' Lanjut ke ' + esc(nextPhase.label) + '</button>';
        } else {
          html += '<small class="mpv-muted">Menunggu host/koordinator memindahkan tahap.</small>';
        }
      }
      html += '</div></div>';
      return html;
    });
  }

  /* ---------- Kolom kiri: misi, tim, undangan ---------- */
  function renderLeft() {
    var r = S.room, me = currentMe();
    if (!r || !me) return;
    var sig = JSON.stringify({
      code: r.code, phase: r.phase, host: r.host, hostId: r.hostClientId, max: r.maxMembers,
      meId: me.id, meRole: me.labRole, myHost: me.role === "host",
      mission: r.mission ? [r.mission.id, r.mission.title, r.mission.level, r.mission.experiment] : null,
      prog: Core.missionProgress(r),
      members: r.members.map(function (m) { return [m.id, m.name, m.role, m.labRole, Rooms.isOnline(m)]; })
    });
    region("labLeft", sig, function () {
      var prog = Core.missionProgress(r);
      var targetP = Core.targetProgress(r);
      var html = "";
      html += '<div class="mpv-card mpv-mission-mini">';
      html += '<div class="mpv-card-head">' + icon("compass") + '<span>Misi Penelitian</span>' + (r.mission ? levelBadge(r.mission.level) : "") + '</div>';
      if (r.mission) {
        html += '<h3>' + esc(r.mission.title) + '</h3>';
        html += '<p class="mpv-mission-field">' + icon(r.mission.field === "bunyi" ? "audio-lines" : "waves") + esc(EXPERIMENTS[r.mission.experiment] ? EXPERIMENTS[r.mission.experiment].label : "") + '</p>';
        html += '<div class="mpv-progress"><div class="mpv-progress-bar"><span style="width:' + prog.percent + '%"></span></div><small>' + prog.percent + '% · ' + prog.trials + '/' + prog.requiredTrials + ' percobaan · target ' + (targetP.achieved ? "tercapai" : "belum") + '</small></div>';
        html += '<ul class="mpv-mini-steps">';
        prog.steps.forEach(function (s) {
          html += '<li class="' + (s.ok ? "is-ok" : "") + '">' + icon(s.ok ? "check-circle" : "clock") + '<span>' + esc(s.label) + '</span><em>' + esc(s.detail) + '</em></li>';
        });
        html += '</ul>';
      } else {
        html += '<p class="mpv-muted">Belum ada kasus dipilih. ' + (me.role === "host" ? "Pilih kasus misteri di tab Misi." : "Menunggu host memilih kasus.") + '</p>';
      }
      html += '</div>';

      var members = r.members.slice().sort(function (a, b) {
        var ao = Rooms.isOnline(a) ? 0 : 1, bo = Rooms.isOnline(b) ? 0 : 1;
        if (ao !== bo) return ao - bo;
        if (a.role !== b.role) return a.role === "host" ? -1 : 1;
        return 0;
      });
      html += '<div class="mpv-card mpv-team">';
      html += '<div class="mpv-card-head">' + icon("users") + '<span>Tim Peneliti</span><small>' + onlineMembers(r).length + '/' + r.maxMembers + ' online</small></div>';
      html += '<div class="mpv-members">';
      members.forEach(function (m) {
        var offline = !Rooms.isOnline(m);
        var act = activityInfo(m, r);
        var host = m.role === "host";
        var mine = m.id === me.id;
        var canChange = host || (mine && (r.phase === "lobby" || r.phase === "completed"));
        var roleOpts = Core.LAB_ROLE_ORDER.map(function (rk) {
          return '<option value="' + rk + '"' + (m.labRole === rk ? " selected" : "") + '>' + esc(LAB_ROLES[rk].label) + '</option>';
        }).join("");
        html += '<div class="mpv-member' + (mine ? " is-me" : "") + (offline ? " is-offline" : "") + '">' +
          '<span class="mpv-avatar-wrap act-' + act.cls + '" title="' + esc(act.label) + '">' + avatarHtml(m.name) + '<i class="mpv-act-dot"></i></span>' +
          '<div class="mpv-member-info">' +
            '<div class="mpv-member-name"><span>' + esc(m.name) + '</span>' + (mine ? '<small>(Anda)</small>' : '') + (host ? '<span class="mpv-hostchip">' + icon("shield-check") + 'Host</span>' : '') + '</div>' +
            '<div class="mpv-member-act act-' + act.cls + '">' + icon(act.icon) + '<span>' + esc(act.label) + '</span></div>' +
            '<div class="mpv-member-role">' +
              (canChange
                ? '<select class="mpv-select mpv-select-sm" data-act="set-role" data-member="' + esc(m.id) + '" aria-label="Peran ' + esc(m.name) + '">' + roleOpts + '</select>'
                : roleChip(m.labRole)) +
            '</div>' +
          '</div>' +
        '</div>';
      });
      html += '</div>';
      if (me.role === "host") {
        html += '<div class="mpv-team-tools">' +
          '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" data-act="rotate-roles" title="Putar peran untuk misi berikutnya (tersedia di Lobby atau setelah misi selesai)">' + icon("refresh-cw") + ' Putar peran</button>' +
          '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" data-act="new-mission" title="Mulai sesi misi baru">' + icon("plus-circle") + ' Misi baru</button>' +
        '</div>';
      }
      html += '<p class="mpv-role-hint">' + esc((LAB_ROLES[me.labRole] || LAB_ROLES.operator).desc) + ((r.phase === "lobby" || r.phase === "completed") ? " Peran dapat ditukar sekarang." : "") + '</p>';
      html += '</div>';

      var inv = inviteLink(r.code);
      html += '<div class="mpv-card mpv-invite">' +
        '<div class="mpv-card-head">' + icon("mail") + '<span>Undang Teman</span></div>' +
        '<p class="mpv-invite-code">' + icon("key-round") + '<strong>' + esc(r.code) + '</strong><span>bagikan kode / tautan</span></p>' +
        '<div class="mpv-invite-row"><input type="text" readonly value="' + esc(inv) + '" aria-label="Tautan undangan" onclick="this.select()"><button type="button" class="mpv-btn mpv-btn-primary mpv-btn-sm" data-act="copy-invite">' + icon("save") + ' Salin</button></div>' +
        '<small class="mpv-muted">' + (Rooms.mode() === "supabase" ? "Tautan dapat dibuka di perangkat lain selama Supabase aktif." : "Mode lokal: tautan hanya berfungsi di browser yang sama (tab lain). Untuk lintas perangkat aktifkan Supabase.") + '</small>' +
      '</div>';
      return html;
    });
  }

  /* ---------- Parameter efektif (termasuk perubahan yang belum tersimpan) ---------- */
  function currentParams() {
    var base = (S.room && S.room.params) || {};
    var merged = Object.assign({}, base);
    Object.keys(S.pendingParams).forEach(function (k) { merged[k] = S.pendingParams[k]; });
    return merged;
  }
  function queueParams(patch) {
    var r = S.room;
    if (!r || !r.mission) return;
    var me = currentMe();
    var allowed = me && Rooms.can(r, "params") && !(r.params.lockParams && me.role !== "host");
    if (!allowed) { toast("Hanya Experiment Operator (atau host) yang dapat mengubah parameter.", "error"); syncParamsUI(r); return; }
    Object.keys(patch).forEach(function (k) { S.pendingParams[k] = patch[k]; });
    if (r.experiment === "sound" && patch.medium) S.pendingParams.speed = MEDIA[patch.medium] ? MEDIA[patch.medium].speed : 343;
    if (r.experiment === "interference" && patch.phaseDiff !== undefined) {
      S.pendingParams.phaseDiff = ((Math.round(Number(patch.phaseDiff) / 15) * 15) % 360 + 360) % 360;
    }
    renderQuickRead(r);
    updateParamReadouts(r);
    updateStageHeadOnly(r);
    clearTimeout(S.paramFlushTimer);
    S.paramFlushTimer = setTimeout(flushParams, 70);
  }
  function flushParams() {
    S.paramFlushTimer = null;
    var patch = S.pendingParams;
    S.pendingParams = {};
    if (!S.room || !Object.keys(patch).length) return;
    var res = Rooms.updateParams(patch);
    if (!res || !res.ok) {
      toast((res && res.error) || "Parameter gagal diperbarui.", "error");
    }
    if (S.room) {
      syncParamsUI(S.room);
      renderQuickRead(S.room);
      updateStageHeadOnly(S.room);
    }
  }

  /* ---------- Stage: visualisasi + quick read ---------- */
  function updateStageHeadOnly(r) {
    var me = currentMe();
    if (!me) return;
    var hasMission = !!r.mission;
    var canRun = hasMission && Rooms.can(r, "run");
    var expLabel = hasMission ? (EXPERIMENTS[r.experiment] ? EXPERIMENTS[r.experiment].label : "") : "Stasiun Eksperimen";
    var sig = JSON.stringify([r.experiment, hasMission, r.params.running, r.params.lockParams, me.role, me.labRole, r.mission ? r.mission.id : ""]);
    region("labStageHead", sig, function () {
      var running = !!(r.params && r.params.running);
      var html = '<div class="mpv-stage-title"><span class="mpv-stage-dot ' + (running ? "is-run" : "") + '"></span><div><strong>' + esc(expLabel) + '</strong><small>' +
        (hasMission ? (running ? "Eksperimen berjalan — semua anggota melihat visualisasi yang sama." : "Eksperimen dijeda. Atur parameter lalu jalankan.") : "Belum ada kasus dipilih.") + '</small></div></div>' +
        '<div class="mpv-stage-actions">';
      if (hasMission) html += '<span class="mpv-pill ' + (running ? "is-live" : "is-idle") + '">' + (running ? "Berjalan" : "Dijeda") + '</span>';
      if (r.params.lockParams) html += '<span class="mpv-pill is-warn">' + icon("lock") + ' Terkunci</span>';
      if (hasMission && me.role === "host") html += '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" data-act="lock-toggle" title="Kunci/buka parameter untuk anggota lain">' + icon("lock") + (r.params.lockParams ? ' Buka kunci' : ' Kunci') + '</button>';
      if (canRun) html += '<button type="button" class="mpv-btn mpv-btn-sm ' + (running ? "mpv-btn-ghost" : "mpv-btn-primary") + '" data-act="run-toggle">' + icon(running ? "pause" : "play") + (running ? ' Jeda' : ' Jalankan') + '</button>';
      html += '</div>';
      return html;
    });
  }
  function quickChip(label, value, unit) {
    return '<span class="mpv-qchip"><small>' + esc(label) + '</small><b>' + esc(value) + '</b>' + (unit ? '<i>' + esc(unit) + '</i>' : '') + '</span>';
  }
  function renderQuickRead(r) {
    var el = document.getElementById("labQuickRead");
    if (!el || !r) return;
    if (!r.mission) {
      var empty = '<span class="mpv-muted">Pilih kasus untuk menampilkan besaran hasil eksperimen (f, T, λ, v).</span>';
      if (el.innerHTML !== empty) el.innerHTML = empty;
      return;
    }
    var p = currentParams();
    var res = Core.computeResults(p, r.experiment);
    var chips = "";
    if (r.experiment === "sound") {
      chips += quickChip("f", Core.fmt(res.frequency, 0), "Hz");
      chips += quickChip("T", Core.fmt(res.period, 4), "s");
      chips += quickChip("λ", Core.fmt(res.wavelength, 3), "m");
      chips += quickChip("v", Core.fmt(res.speed, 0), "m/s");
      chips += quickChip("Medium", res.mediumLabel, "");
      chips += quickChip("Nada", res.pitch.level + " · " + res.pitch.note, "");
      chips += quickChip("A", Core.fmt(res.amplitude, 2), "");
    } else if (r.experiment === "interference") {
      chips += quickChip("f₁", Core.fmt(res.freq1, 1), "Hz");
      chips += quickChip("f₂", Core.fmt(res.freq2, 1), "Hz");
      chips += quickChip("Δφ", Core.fmt(res.phaseDiff, 0), "°");
      chips += quickChip("A resultan", Core.fmt(res.amplitudeResultant, 2), "");
      chips += quickChip("v", Core.fmt(res.speed, 1), "m/s");
      chips += quickChip("λ", Core.fmt(res.wavelength, 2), "m");
      chips += quickChip("Pola", res.coherent ? res.superposition : "tidak koheren", "");
    } else {
      chips += quickChip("f", Core.fmt(res.frequency, 1), "Hz");
      chips += quickChip("T", Core.fmt(res.period, 3), "s");
      chips += quickChip("λ", Core.fmt(res.wavelength, 2), "m");
      chips += quickChip("v", Core.fmt(res.speed, 1), "m/s");
      chips += quickChip("A", Core.fmt(res.amplitude, 2), "m");
    }
    if (el.innerHTML !== chips) el.innerHTML = chips;
  }
  function updateStage(r) {
    if (!r) return;
    if (S.sim) { try { S.sim.setRoom(r); } catch (e) {} }
    var card = document.getElementById("labStageCard");
    if (card) card.classList.toggle("no-mission", !r.mission);
    updateStageHeadOnly(r);
    renderQuickRead(r);
    syncParamsUI(r);
  }

  /* ======================================================================
     BAGIAN 3 — TAB: Misi, Eksperimen, Papan, Bukti, Solusi, Konferensi
     ====================================================================== */
  var TABS = [
    { key: "misi", label: "Misi", icon: "compass" },
    { key: "eksperimen", label: "Eksperimen", icon: "flask-conical" },
    { key: "papan", label: "Papan", icon: "layout-dashboard" },
    { key: "bukti", label: "Bukti", icon: "layers" },
    { key: "solusi", label: "Solusi", icon: "target" },
    { key: "konferensi", label: "Konferensi", icon: "audio-lines" }
  ];
  function renderTabBar() {
    var r = S.room, me = currentMe();
    if (!r || !me) return;
    var sol = Core.checkSolution(r);
    var evCount = Core.collectEvidence(r).length;
    var badges = {
      eksperimen: (r.trials || []).length ? String((r.trials || []).length) : "",
      papan: ((r.board && r.board.items) || []).length ? String(r.board.items.length) : "",
      bukti: evCount ? String(evCount) : "",
      solusi: sol.passedCount + "/" + sol.total,
      konferensi: (r.conferenceQuestions || []).filter(function (q) { return !q.answer; }).length ? String((r.conferenceQuestions || []).filter(function (q) { return !q.answer; }).length) : ""
    };
    region("labTabBar", [S.tab, badges.eksperimen, badges.papan, badges.bukti, badges.solusi, badges.konferensi, r.phase], function () {
      return TABS.map(function (t) {
        var active = S.tab === t.key;
        return '<button type="button" role="tab" aria-selected="' + (active ? "true" : "false") + '" class="mpv-tab' + (active ? " is-active" : "") + '" data-act="open-tab" data-tab="' + t.key + '">' +
          icon(t.icon) + '<span>' + esc(t.label) + '</span>' + (badges[t.key] ? '<em>' + esc(badges[t.key]) + '</em>' : '') + '</button>';
      }).join("");
    });
  }
  function setActiveTab(tab) {
    if (!S.room) return;
    if (!TABS.some(function (t) { return t.key === tab; })) tab = "misi";
    S.tab = tab;
    renderTabBar();
    renderTabBody();
  }
  function tabBodySig(r, me) {
    var mid = r.mission ? r.mission.id : "";
    if (S.tab === "misi") return JSON.stringify([S.tab, r.phase, me.role, mid, r.mission ? r.mission.title : "", r.mission && r.mission.custom ? 1 : 0]);
    if (S.tab === "eksperimen") return JSON.stringify([S.tab, r.experiment, me.role, me.labRole, mid]);
    if (S.tab === "papan") return JSON.stringify([S.tab, mid]);
    if (S.tab === "bukti") return JSON.stringify([S.tab, r.phase, me.role, me.labRole, mid]);
    if (S.tab === "solusi") return JSON.stringify([S.tab, r.phase, me.role, me.labRole, mid, !!(r.solution && r.solution.publishedAt)]);
    if (S.tab === "konferensi") return JSON.stringify([S.tab, r.phase, me.role, me.labRole, mid, !!(r.solution && r.solution.publishedAt)]);
    return JSON.stringify([S.tab, mid]);
  }
  function renderTabBody() {
    var body = document.getElementById("labTabBody");
    if (!body) return;
    var r = S.room, me = currentMe();
    if (!r || !me) return;
    var sig = tabBodySig(r, me);
    if (sig !== S.bodySig) {
      S.bodySig = sig;
      S.bodyGen++;
      closeBoard();
      body.innerHTML = tabBodyHtml(r, me);
      body.setAttribute("data-tab", S.tab);
      fixIcons(body);
      afterTabBody(r, me);
    }
    renderTabSub(r, me);
  }
  function tabBodyHtml(r, me) {
    if (S.tab === "misi") return misiBodyHtml(r, me);
    if (S.tab === "eksperimen") return eksperimenBodyHtml(r, me);
    if (S.tab === "papan") return papanBodyHtml(r, me);
    if (S.tab === "bukti") return buktiBodyHtml(r, me);
    if (S.tab === "solusi") return solusiBodyHtml(r, me);
    if (S.tab === "konferensi") return konferensiBodyHtml(r, me);
    return "";
  }
  function afterTabBody(r, me) {
    if (S.tab === "papan") mountBoard();
    if (S.tab === "eksperimen") {
      var mine = (r.predictions || []).find(function (p) { return p.by === Rooms.clientId(); });
      var pt = document.getElementById("labPredText"), pv = document.getElementById("labPredValue");
      if (mine && pt) {
        pt.value = mine.text || "";
        if (pv && mine.value !== null && mine.value !== undefined) pv.value = mine.value;
      }
      syncParamsUI(r);
    }
    if (S.tab === "bukti") initEvidenceForm(me);
    if (S.tab === "solusi") syncSolutionForm(true);
    if (S.tab === "konferensi") {
      fillTeamSelect(document.getElementById("labAskTarget"));
      fillTeamSelect(document.getElementById("labReviewTarget"));
    }
  }
  function renderTabSub(r, me) {
    if (S.tab === "misi") { renderMisiProgress(); renderMisiHistory(); }
    else if (S.tab === "eksperimen") { renderTargetCard(); renderPredList(); renderTrialTable(); syncParamsUI(r); renderExpChart(r); }
    else if (S.tab === "papan") { if (S.board) { try { S.board.setRoom(r); } catch (e) {} } updateBoardButtons(); updateBoardInfo(); }
    else if (S.tab === "bukti") { renderEvidenceList(); }
    else if (S.tab === "solusi") { syncSolutionForm(false); renderSolutionCheck(); renderSolEvidence(); }
    else if (S.tab === "konferensi") { renderConfPresentation(); renderConfStatus(); renderConfQuestions(); renderConfReviews(); }
  }

  /* ---------- Tab Misi ---------- */
  function requireParamsText(req) {
    if (!req) return "";
    var parts = [];
    if (req.medium) parts.push("medium " + (MEDIA[req.medium] ? MEDIA[req.medium].label : req.medium));
    if (req.speed !== undefined) parts.push("cepat rambat " + Core.fmt(req.speed, 1) + " m/s");
    if (req.freqEqual) parts.push("kedua sumber berfrekuensi sama (f₁ = f₂)");
    return parts.join("; ");
  }
  function misiPickerHtml(r) {
    var hasData = (r.trials || []).length > 0 || (r.predictions || []).length > 0 || (r.evidence || []).length > 0;
    var opts = Core.CASE_CATALOG.map(function (m) {
      return '<option value="' + esc(m.id) + '"' + (r.mission && r.mission.id === m.id ? " selected" : "") + '>[' + esc(m.level) + '] ' + esc(m.title) + ' — ' + esc(Core.fieldLabel(m.field)) + '</option>';
    }).join("");
    return '<div class="mpv-card mpv-picker">' +
      '<div class="mpv-card-head">' + icon("refresh-cw") + '<span>' + (r.mission ? "Ganti Kasus Misteri" : "Pilih Kasus Misteri") + '</span><small>khusus host</small></div>' +
      '<div class="mpv-picker-row">' +
        '<label>Kasus dari katalog<select id="labPickMission">' + opts + '</select></label>' +
        '<button type="button" class="mpv-btn mpv-btn-primary" data-act="pick-mission">' + icon("check") + ' Gunakan Kasus</button>' +
      '</div>' +
      (hasData ? '<p class="mpv-form-err">' + icon("alert-triangle") + ' Mengganti kasus akan mengarsipkan misi saat ini ke Riwayat dan mengosongkan prediksi, percobaan, bukti, papan, serta solusi.</p>' : '') +
      '<details class="mpv-custom"><summary>' + icon("plus-circle") + ' Buat kasus kustom sendiri</summary>' +
        '<form class="mpv-form mpv-form-grid" data-form="custom" autocomplete="off">' +
          '<label class="is-wide">Judul kasus<input id="cfTitle" maxlength="90" placeholder="mis. Misteri Garpu Bergetar"></label>' +
          '<label>Level<select id="cfLevel"><option>Beginner</option><option selected>Intermediate</option><option>Advanced</option></select></label>' +
          '<label>Jenis eksperimen<select id="cfExp">' +
            '<option value="transversal">Gelombang Transversal</option><option value="longitudinal">Gelombang Longitudinal</option><option value="interference">Interferensi Dua Sumber</option><option value="sound">Bunyi</option>' +
          '</select></label>' +
          '<label class="is-wide">Cerita fenomena<textarea id="cfStory" rows="2" placeholder="Deskripsi situasi nyata yang memicu penyelidikan…"></textarea></label>' +
          '<label class="is-wide">Fenomena fisika<textarea id="cfPhenomenon" rows="2" placeholder="Prinsip/fenomena fisika yang diamati…"></textarea></label>' +
          '<label class="is-wide">Pertanyaan utama<input id="cfQuestion" maxlength="200" placeholder="Pertanyaan penelitian yang harus dijawab tim"></label>' +
          '<label>Petunjuk awal (satu per baris)<textarea id="cfClues" rows="2" placeholder="Petunjuk 1&#10;Petunjuk 2"></textarea></label>' +
          '<label>Tujuan penelitian (satu per baris)<textarea id="cfGoals" rows="2" placeholder="Tujuan 1&#10;Tujuan 2"></textarea></label>' +
          '<label>Target yang diukur<select id="cfTargetKind">' +
            '<option value="wavelength">Panjang gelombang (λ, m)</option><option value="frequency">Frekuensi (f, Hz)</option><option value="period">Periode (T, s)</option><option value="phaseDiff">Selisih fase (Δφ, °)</option><option value="amplitude">Amplitudo (A)</option>' +
          '</select></label>' +
          '<div class="mpv-form-row mpv-form-row-3">' +
            '<label>Nilai target<input id="cfTargetValue" type="number" step="any" placeholder="mis. 2"></label>' +
            '<label>Toleransi<input id="cfTolerance" type="number" step="any" value="0.1" min="0"></label>' +
            '<label>Min. percobaan<input id="cfTrials" type="number" min="1" max="10" value="3"></label>' +
          '</div>' +
          '<label>Cepat rambat tetap (m/s, opsional untuk gelombang)<input id="cfKeepSpeed" type="number" step="0.1" min="1" max="8" placeholder="kosongkan = bebas"></label>' +
          '<label class="is-wide">Cek kesiapan: cerita, fenomena, pertanyaan, petunjuk, tujuan, dan target wajib diisi. <button type="submit" class="mpv-btn mpv-btn-primary">' + icon("plus") + ' Buat &amp; Pilih Kasus Kustom</button></label>' +
        '</form>' +
      '</details>' +
    '</div>';
  }
  function misiBodyHtml(r, me) {
    if (!r.mission) {
      var empty = '<div class="mpv-tabpane"><div class="mpv-empty">' + icon("compass") + '<div><strong>Belum ada kasus misteri.</strong><p>Host memilih kasus dari katalog atau membuat kasus kustom. Setiap kasus memuat cerita fenomena, pertanyaan utama, petunjuk awal, tujuan, dan target terukur.</p></div></div>';
      if (me.role === "host") empty += misiPickerHtml(r);
      else empty += '<p class="mpv-hint">Menunggu host memilih kasus. Anda sudah dapat berdiskusi di Pusat Komunikasi.</p>';
      return empty + '</div>';
    }
    var m = r.mission;
    var pickerAllowed = me.role === "host" && (r.phase === "lobby" || r.phase === "briefing" || r.phase === "completed");
    var html = '<div class="mpv-tabpane mpv-misi">' +
      '<div id="labMisiProgress"></div>' +
      '<div class="mpv-misi-grid">' +
        '<div class="mpv-card mpv-misi-card">' +
          '<div class="mpv-misi-head"><div class="mpv-misi-tags">' + levelBadge(m.level) + '<span class="mpv-pill">' + icon(m.field === "bunyi" ? "audio-lines" : "waves") + esc(Core.fieldLabel(m.field)) + '</span>' + (m.custom ? '<span class="mpv-pill is-local">Kasus kustom</span>' : '') + '</div><h3>' + esc(m.title) + '</h3>' +
          '<p class="mpv-misi-phen">' + icon("sparkles") + '<span><strong>Fenomena:</strong> ' + esc(m.phenomenon) + '</span></p></div>' +
          '<div class="mpv-misi-block"><h4>' + icon("book-open") + ' Cerita Kasus</h4><p>' + esc(m.story) + '</p></div>' +
          '<div class="mpv-misi-block mpv-misi-question"><h4>' + icon("circle-help") + ' Pertanyaan Utama</h4><p>' + esc(m.question) + '</p></div>' +
          '<div class="mpv-misi-cols">' +
            '<div class="mpv-misi-block"><h4>' + icon("lightbulb") + ' Petunjuk Awal</h4><ul>' + (m.clues || []).map(function (c) { return '<li>' + esc(c) + '</li>'; }).join("") + '</ul></div>' +
            '<div class="mpv-misi-block"><h4>' + icon("target") + ' Tujuan Penelitian</h4><ul>' + (m.goals || []).map(function (g) { return '<li>' + esc(g) + '</li>'; }).join("") + '</ul></div>' +
          '</div>' +
          '<details class="mpv-misi-more"><summary>' + icon("info") + ' Variabel, prosedur, dan petunjuk tambahan</summary>' +
            '<div class="mpv-misi-vars">' +
              '<div><small>Variabel bebas</small><strong>' + esc((m.variables || {}).independent || "—") + '</strong></div>' +
              '<div><small>Variabel terikat</small><strong>' + esc((m.variables || {}).dependent || "—") + '</strong></div>' +
              '<div><small>Variabel kontrol</small><strong>' + esc((m.variables || {}).control || "—") + '</strong></div>' +
            '</div>' +
            '<h4>' + icon("notebook-pen") + ' Prosedur</h4><ol>' + (m.procedure || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join("") + '</ol>' +
            '<p class="mpv-misi-hint">' + icon("sparkles") + '<span><strong>Petunjuk:</strong> ' + esc(m.hint || "Gunakan hubungan fisika yang sesuai.") + '</span></p>' +
          '</details>' +
        '</div>' +
        '<div class="mpv-misi-side">' +
          '<div class="mpv-card mpv-target-card">' +
            '<div class="mpv-card-head">' + icon("target") + '<span>Target Terukur</span></div>' +
            '<div class="mpv-target-big"><b>' + esc(m.target.label) + '</b><span>= ' + Core.fmt(m.target.value, decFor(m.target.kind, m.target.value)) + ' ' + esc(m.target.unit || "") + '</span></div>' +
            '<p class="mpv-muted">Toleransi ±' + Core.fmt(m.target.tolerance, decFor(m.target.kind, m.target.tolerance)) + ' ' + esc(m.target.unit || "") + ' · minimal ' + esc(String(m.requiredTrials || 3)) + ' percobaan tercatat.</p>' +
            (m.target.requireParams ? '<p class="mpv-hint">Syarat tambahan: ' + esc(requireParamsText(m.target.requireParams)) + '</p>' : '') +
          '</div>' +
          '<div id="labMisiHistory"></div>' +
        '</div>' +
      '</div>';
    if (pickerAllowed) html += misiPickerHtml(r);
    return html + '</div>';
  }
  function renderMisiProgress() {
    var r = S.room;
    if (!r || !r.mission) return;
    var prog = Core.missionProgress(r), tp = Core.targetProgress(r);
    var sig = [S.bodyGen, prog.percent, prog.steps, tp.achieved, tp.hits, tp.best ? [tp.best.actual, tp.best.diff, tp.best.reqOk, tp.best.trial.id] : null];
    region("labMisiProgress", sig, function () {
      return '<div class="mpv-card mpv-progress-card">' +
        '<div class="mpv-progress-top"><div><span class="mpv-eyebrow">' + icon("activity") + ' Progres Penelitian</span><h3>' + prog.percent + '% selesai</h3></div>' +
        '<div class="mpv-progress-big"><div class="mpv-progress-bar"><span style="width:' + prog.percent + '%"></span></div><small>' + prog.trials + '/' + prog.requiredTrials + ' percobaan · ' + prog.evidenceCount + ' bukti manual · ' + prog.predictions + ' prediksi</small></div></div>' +
        '<div class="mpv-progress-steps">' + prog.steps.map(function (s) {
          return '<div class="mpv-pstep' + (s.ok ? " is-ok" : "") + '">' + icon(s.ok ? "check-circle" : "clock") + '<div><strong>' + esc(s.label) + '</strong><small>' + esc(s.detail) + '</small></div></div>';
        }).join("") + '</div>' +
        '<p class="mpv-hint">' + (tp.achieved ? icon("check-circle") + ' Target misi sudah tercapai pada ' + tp.hits + ' percobaan.' : icon("target") + ' Target belum tercapai — atur parameter di tab Eksperimen lalu catat percobaan.') + '</p>' +
      '</div>';
    });
  }
  function renderMisiHistory() {
    var r = S.room;
    if (!r) return;
    var hist = r.history || [];
    region("labMisiHistory", [S.bodyGen, hist], function () {
      if (!hist.length) return '<div class="mpv-card mpv-history"><div class="mpv-card-head">' + icon("clock") + '<span>Riwayat Misi</span></div><p class="mpv-muted">Belum ada misi selesai. Riwayat menyimpan hingga 5 misi terakhir di ruangan ini.</p></div>';
      return '<div class="mpv-card mpv-history"><div class="mpv-card-head">' + icon("clock") + '<span>Riwayat Misi</span></div>' + hist.map(function (h) {
        return '<div class="mpv-hist-item"><strong>' + esc(h.missionTitle || "Misi") + '</strong><small>' + esc(h.level || "") + ' · skor ' + esc(String(h.score || 0)) + ' · ' + esc(String(h.trials || 0)) + ' percobaan · ' + esc(Core.formatDateTime(h.finishedAt)) + '</small>' +
          ((h.badges || []).length ? '<div class="mpv-hist-badges">' + h.badges.map(function (b) { return '<span class="mpv-pill is-live">' + esc(b) + '</span>'; }).join("") + '</div>' : '') + '</div>';
      }).join("") + '</div>';
    });
  }

  /* ---------- Tab Eksperimen ---------- */
  function paramDefs(exp) {
    if (exp === "sound") return [
      { key: "frequency", label: "Frekuensi (f)", min: 110, max: 1200, step: 5, unit: "Hz" },
      { key: "amplitude", label: "Amplitudo (A)", min: 0.2, max: 1.0, step: 0.05, unit: "" }
    ];
    if (exp === "interference") return [
      { key: "freq1", label: "Frekuensi sumber 1 (f₁)", min: 0.5, max: 5, step: 0.1, unit: "Hz" },
      { key: "freq2", label: "Frekuensi sumber 2 (f₂)", min: 0.5, max: 5, step: 0.1, unit: "Hz" },
      { key: "amp1", label: "Amplitudo sumber 1 (A₁)", min: 0.2, max: 2, step: 0.05, unit: "m" },
      { key: "amp2", label: "Amplitudo sumber 2 (A₂)", min: 0.2, max: 2, step: 0.05, unit: "m" },
      { key: "speed", label: "Cepat rambat (v)", min: 1, max: 8, step: 0.1, unit: "m/s" },
      { key: "phaseDiff", label: "Selisih fase (Δφ)", min: 0, max: 345, step: 15, unit: "°" }
    ];
    return [
      { key: "frequency", label: "Frekuensi (f)", min: 0.5, max: 5, step: 0.1, unit: "Hz" },
      { key: "amplitude", label: "Amplitudo (A)", min: 0.2, max: 2, step: 0.05, unit: "m" },
      { key: "speed", label: "Cepat rambat (v)", min: 1, max: 8, step: 0.1, unit: "m/s" }
    ];
  }
  function paramText(key, exp, v) {
    if (key === "frequency") return Core.fmt(v, exp === "sound" ? 0 : 1) + " Hz";
    if (key === "freq1" || key === "freq2") return Core.fmt(v, 1) + " Hz";
    if (key === "phaseDiff") return Core.fmt(v, 0) + "°";
    if (key === "speed") return Core.fmt(v, 1) + " m/s";
    if (key === "amplitude") return Core.fmt(v, 2) + (exp === "sound" ? "" : " m");
    if (key === "amp1" || key === "amp2") return Core.fmt(v, 2) + " m";
    return Core.fmt(v, 2);
  }
  function expCanEdit(r, me) {
    return !!(me && Rooms.can(r, "params") && !(r.params.lockParams && me.role !== "host"));
  }
  function eksperimenBodyHtml(r, me) {
    if (!r.mission) {
      return '<div class="mpv-tabpane"><div class="mpv-empty">' + icon("flask-conical") + '<div><strong>Stasiun eksperimen belum aktif.</strong><p>Pilih kasus misteri di tab Misi terlebih dahulu. Setelah itu Anda dapat mengatur parameter, menjalankan simulasi, dan mencatat percobaan.</p></div></div></div>';
    }
    var exp = r.experiment;
    var p = r.params || {};
    var canEdit = expCanEdit(r, me);
    var canPred = Core.phaseIndex(r.phase) <= Core.phaseIndex("experiment");
    var mine = (r.predictions || []).find(function (x) { return x.by === Rooms.clientId(); });
    var canTrial = Rooms.can(r, "trial");
    var trialPhase = r.phase === "experiment" || r.phase === "analysis";
    var canGraph = Rooms.can(r, "evidence:graph");
    var defs = paramDefs(exp);
    var html = '<div class="mpv-tabpane mpv-exp">';
    html += '<div class="mpv-exp-grid">';
    html += '<div class="mpv-card mpv-params"><div class="mpv-card-head">' + icon("settings") + '<span>Parameter Eksperimen</span>' +
      (canEdit ? '<small class="mpv-live-dot">sinkron real-time</small>' : '<small class="mpv-muted">' + icon("lock") + ' hanya ' + esc(EXPERIMENTS[exp].label) + '</small>') + '</div>';
    html += '<div id="labParamBox" class="mpv-param-box">';
    if (exp === "sound") {
      html += '<div class="mpv-param"><div class="mpv-param-head"><label>Medium rambat bunyi</label><output data-out="medium">—</output></div><div class="mpv-seg" role="group" aria-label="Medium rambat bunyi">';
      ["air", "water", "steel"].forEach(function (k) {
        html += '<button type="button" class="mpv-segbtn" data-act="set-medium" data-medium="' + k + '">' + esc(MEDIA[k].label) + ' <small>' + MEDIA[k].speed + ' m/s</small></button>';
      });
      html += '</div></div>';
    }
    defs.forEach(function (d) {
      var val = p[d.key] !== undefined ? p[d.key] : d.min;
      html += '<div class="mpv-param"><div class="mpv-param-head"><label for="labParam_' + d.key + '">' + esc(d.label) + '</label><output data-out="' + d.key + '">' + esc(paramText(d.key, exp, val)) + '</output></div>' +
        '<input id="labParam_' + d.key + '" type="range" min="' + d.min + '" max="' + d.max + '" step="' + d.step + '" value="' + esc(String(val)) + '" data-param="' + d.key + '" aria-label="' + esc(d.label) + '">';
      if (d.key === "phaseDiff") {
        html += '<div class="mpv-phase-chips"><span class="mpv-muted">Cepat:</span>' + [0, 90, 180, 270].map(function (v) {
          return '<button type="button" class="mpv-chipbtn" data-act="set-phase" data-value="' + v + '">' + v + '°</button>';
        }).join("") + '</div>';
      }
      html += '</div>';
    });
    if (exp === "sound") html += '<p class="mpv-hint" id="labPitchNote"></p>';
    if (exp === "interference") html += '<p class="mpv-hint" id="labCoherenceNote"></p>';
    html += '<p class="mpv-hint" id="labParamNote"></p>';
    html += '</div>';
    html += '<div class="mpv-exp-actions">';
    if (exp === "sound") html += '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" data-act="play-pitch" id="labPitchBtn">' + icon("volume-2") + ' Putar nada</button>';
    html += '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" data-act="capture-stage" title="Simpan tangkapan layar eksperimen ke Pusat Bukti (semua anggota)">' + icon("image") + ' Dokumentasi layar</button>';
    html += '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" data-act="capture-graph" title="Simpan grafik percobaan ke Pusat Bukti' + (canGraph ? "" : " (butuh Data Analyst/host)") + '">' + icon("bar-chart") + ' Grafik ke bukti</button>';
    html += '</div></div>';

    html += '<div class="mpv-exp-side">';
    html += '<div id="labTargetCard"></div>';
    html += '<div class="mpv-card mpv-predcard"><div class="mpv-card-head">' + icon("lightbulb") + '<span>Prediksi Sebelum Percobaan</span><small>' + (canPred ? "tahap " + esc(Core.phaseInfo(r.phase).label) : "ditutup") + '</small></div>';
    html += '<form class="mpv-form" data-form="pred" id="labPredForm" autocomplete="off">';
    html += '<label>Hipotesis / prediksi Anda<textarea id="labPredText" rows="2" maxlength="500" placeholder="Contoh: Jika frekuensi diperbesar, panjang gelombang mengecil karena λ = v/f…"' + (canPred ? "" : " disabled") + '></textarea></label>';
    html += '<div class="mpv-pred-row"><label>Prediksi angka untuk target (opsional)<input id="labPredValue" type="number" step="any" inputmode="decimal" placeholder="mis. 2.0"' + (canPred ? "" : " disabled") + '></label>' +
      '<button type="submit" class="mpv-btn mpv-btn-primary mpv-btn-sm"' + (canPred ? "" : " disabled") + '>' + icon("send") + ' Simpan Prediksi</button></div>';
    html += '<p class="mpv-muted">' + (canPred ? (mine ? "Prediksi Anda sudah tersimpan — kirim ulang untuk memperbarui sebelum tahap Analisis." : "Semua anggota dapat menulis prediksi. Prediksi otomatis menjadi bukti hipotesis awal.") : "Tahap prediksi sudah ditutup; data prediksi tetap tersimpan sebagai bukti.") + '</p>';
    html += '</form><div id="labPredList"></div></div>';
    html += '</div></div>';

    html += '<div class="mpv-card mpv-trialcard"><div class="mpv-card-head">' + icon("notebook-pen") + '<span>Pencatatan Percobaan</span><small>' + esc(Core.phaseInfo(r.phase).label) + '</small></div>';
    if (!trialPhase) {
      html += '<p class="mpv-muted">' + icon("info") + ' Pencatatan percobaan tersedia pada tahap <strong>Eksperimen</strong> dan <strong>Analisis</strong>. Tahap sekarang: ' + esc(Core.phaseInfo(r.phase).label) + '.</p>';
      if (canGoPhase("experiment")) html += '<button type="button" class="mpv-btn mpv-btn-primary mpv-btn-sm" data-act="goto-phase" data-phase="experiment">' + icon("flask-conical") + ' Mulai Tahap Eksperimen</button>';
    } else {
      html += '<form class="mpv-form mpv-trial-form" data-form="trial" id="labTrialForm" autocomplete="off">' +
        '<label>Catatan pengamatan (opsional, memperkuat bukti)<input id="labTrialNote" type="text" maxlength="300" placeholder="mis. muka gelombang tampak merapat saat f dinaikkan"' + (canTrial ? "" : " disabled") + '></label>' +
        '<button type="submit" class="mpv-btn mpv-btn-primary"' + (canTrial ? "" : " disabled title=\"Butuh peran Observation Specialist atau host\"") + '>' + icon("plus") + ' Catat Percobaan Sekarang</button></form>';
      html += '<p class="mpv-muted">' + icon("info") + (canTrial ? ' Percobaan yang dicatat memakai parameter ruangan saat ini dan langsung dihitung dengan rumus fisika.' : ' Hanya <strong>Observation Specialist</strong> (atau host) yang dapat mencatat percobaan. Anda tetap dapat mengamati dan mendiskusikan hasil.') + '</p>';
    }
    html += '<div id="labTrials"></div></div>';

    html += '<div class="mpv-card mpv-chartcard"><div class="mpv-card-head">' + icon("bar-chart") + '<span>Grafik Data Percobaan</span><small>dari data nyata tim</small></div><div class="mpv-chart-wrap"><canvas id="labExpChart" aria-label="Grafik hasil percobaan"></canvas></div></div>';
    return html + '</div>';
  }
  function syncParamsUI(r) {
    if (!r || !r.mission) return;
    var box = document.getElementById("labParamBox");
    if (!box) return;
    var me = currentMe();
    if (!me) return;
    var p = currentParams(), exp = r.experiment;
    var canEdit = expCanEdit(r, me);
    $all("[data-param]", box).forEach(function (el) {
      var k = el.getAttribute("data-param");
      var v = p[k];
      if (v === undefined) return;
      var nv = Number(v);
      if (Math.abs((parseFloat(el.value) || 0) - nv) > 1e-9) el.value = String(nv);
      el.disabled = !canEdit;
    });
    $all('[data-act="set-medium"]', box).forEach(function (b) {
      var k = b.getAttribute("data-medium");
      b.classList.toggle("is-active", p.medium === k);
      b.disabled = !canEdit;
    });
    box.classList.toggle("is-locked", !canEdit);
    updateParamReadouts(r);
  }
  function updateParamReadouts(r) {
    if (!r || !r.mission) return;
    var exp = r.experiment, p = currentParams();
    var res = Core.computeResults(p, exp);
    var outs = {
      frequency: paramText("frequency", exp, res.frequency), amplitude: paramText("amplitude", exp, res.amplitude),
      speed: paramText("speed", exp, res.speed), medium: res.mediumLabel || "—",
      freq1: paramText("freq1", exp, res.freq1), freq2: paramText("freq2", exp, res.freq2),
      amp1: paramText("amp1", exp, res.amp1), amp2: paramText("amp2", exp, res.amp2),
      phaseDiff: paramText("phaseDiff", exp, res.phaseDiff)
    };
    $all("[data-out]").forEach(function (el) {
      var k = el.getAttribute("data-out");
      if (outs[k] !== undefined && el.textContent !== outs[k]) el.textContent = outs[k];
    });
    var pitchEl = document.getElementById("labPitchNote");
    if (pitchEl && exp === "sound" && res.pitch) {
      var t = "Nada yang akan terdengar: " + res.pitch.level + " (" + res.pitch.note + ") pada " + Core.fmt(res.frequency, 0) + " Hz · λ = " + Core.fmt(res.wavelength, 3) + " m di " + res.mediumLabel + ".";
      if (pitchEl.textContent !== t) pitchEl.textContent = t;
    }
    var cohEl = document.getElementById("labCoherenceNote");
    if (cohEl && exp === "interference") {
      var t2 = res.coherent
        ? "Kedua sumber koheren (f₁ = f₂ = " + Core.fmt(res.freq1, 1) + " Hz). Amplitudo resultan = " + Core.fmt(res.amplitudeResultant, 2) + " (" + res.superposition + ")."
        : "Frekuensi berbeda (f₁ ≠ f₂) → pola tidak koheren / tidak stabil. Samakan f₁ dan f₂ agar pola interferensi stabil.";
      if (cohEl.textContent !== t2) cohEl.textContent = t2;
    }
    var noteEl = document.getElementById("labParamNote");
    if (noteEl) {
      var me = currentMe();
      var t3 = expCanEdit(r, me)
        ? "Perubahan parameter langsung tersinkron ke semua anggota tim."
        : (me && me.role !== "host" && r.params.lockParams ? "Parameter sedang dikunci oleh host." : "Hanya Experiment Operator (atau host) yang dapat mengubah parameter. Anda dapat mengamati dan berdiskusi.");
      if (noteEl.textContent !== t3) noteEl.textContent = t3;
    }
  }
  function renderTargetCard() {
    var r = S.room;
    if (!r || !r.mission) return;
    var tp = Core.targetProgress(r);
    var m = r.mission;
    region("labTargetCard", [S.bodyGen, m.id, tp.hits, tp.achieved, tp.best ? [tp.best.actual, tp.best.diff, tp.best.trial.id, tp.best.reqOk] : null], function () {
      var dec = decFor(m.target.kind, m.target.value);
      var html = '<div class="mpv-card mpv-target-live"><div class="mpv-card-head">' + icon("target") + '<span>Target &amp; Hasil Sebenarnya</span>' + (tp.achieved ? '<small class="mpv-pill is-live">' + icon("check-circle") + ' tercapai</small>' : '<small class="mpv-pill is-warn">belum tercapai</small>') + '</div>';
      html += '<div class="mpv-target-row"><div><small>Target misi</small><strong>' + esc(m.target.label) + '</strong><span>= ' + Core.fmt(m.target.value, dec) + ' ' + esc(m.target.unit || "") + '</span></div>' +
        '<div><small>Toleransi</small><strong>± ' + Core.fmt(m.target.tolerance, decFor(m.target.kind, m.target.tolerance)) + ' ' + esc(m.target.unit || "") + '</strong></div></div>';
      if (tp.best) {
        var diffTxt = Core.fmt(tp.best.diff, Math.max(2, dec + 1));
        html += '<div class="mpv-best-result"><small>Hasil terbaik dari ' + (r.trials || []).length + ' percobaan</small><div><b>' + Core.fmt(tp.best.actual, Math.max(dec, 2)) + ' ' + esc(m.target.unit || "") + '</b><span>selisih ' + diffTxt + ' ' + esc(m.target.unit || "") + (tp.best.reqOk ? "" : " · syarat parameter belum terpenuhi") + '</span>' + (tp.best.diff <= (m.target.tolerance || 0) + 1e-9 && tp.best.reqOk ? '<span class="mpv-pill is-live">' + icon("check") + ' dalam toleransi</span>' : "") + '</div></div>';
      } else {
        html += '<p class="mpv-muted">Belum ada percobaan tercatat. Jalankan eksperimen, atur parameter, lalu catat percobaan.</p>';
      }
      var reqTxt = requireParamsText(m.target.requireParams);
      if (reqTxt) html += '<p class="mpv-hint">' + icon("info") + ' Syarat parameter: ' + esc(reqTxt) + '.</p>';
      html += '</div>';
      return html;
    });
  }
  function renderPredList() {
    var r = S.room;
    if (!r || !r.mission) return;
    var preds = r.predictions || [];
    region("labPredList", [S.bodyGen, preds.map(function (p) { return [p.id, p.text, p.value, p.ts]; }), Rooms.clientId()], function () {
      if (!preds.length) return '<p class="mpv-muted mpv-pred-empty">' + icon("lightbulb") + ' Belum ada prediksi anggota. Tuliskan dugaan awal Anda sebelum melihat hasil percobaan.</p>';
      var last = (r.trials || [])[(r.trials || []).length - 1];
      var actualTxt = "";
      if (last) {
        var kind = r.mission.target.kind;
        var av = Core.resultValue(last.results, kind);
        if (av !== null && av !== undefined && isFinite(av)) actualTxt = "Hasil sebenarnya terakhir: " + Core.fmt(av, Math.max(2, decFor(kind, av))) + " " + (r.mission.target.unit || "");
      }
      var out = '<div class="mpv-pred-list">';
      preds.forEach(function (p) {
        out += '<div class="mpv-pred"><div class="mpv-pred-top">' + avatarHtml(p.byName, "mpv-avatar-xs") + '<strong>' + esc(p.byName) + '</strong>' + (p.by === Rooms.clientId() ? '<small>(Anda)</small>' : "") + '<time>' + esc(Core.formatTime(p.ts)) + '</time></div>' +
          '<p>' + esc(p.text || "") + '</p>' + (p.value !== null && p.value !== undefined && p.value !== "" ? '<div class="mpv-pred-num">' + icon("target") + ' Prediksi numerik: <b>' + esc(String(p.value)) + ' ' + esc(r.mission.target.unit || "") + '</b></div>' : "") + '</div>';
      });
      out += '</div>';
      if (actualTxt) out += '<p class="mpv-pred-actual">' + icon("activity") + ' ' + esc(actualTxt) + '</p>';
      return out;
    });
  }
  function renderTrialTable() {
    var r = S.room, me = currentMe();
    if (!r || !r.mission || !me) return;
    var trials = r.trials || [];
    region("labTrials", [S.bodyGen, trials.map(function (t) { return [t.id, t.note, t.by, t.target ? [t.target.achieved, t.target.diff, t.target.reqOk] : null]; }), me.role], function () {
      if (!trials.length) return '<p class="mpv-muted mpv-pred-empty">' + icon("notebook-pen") + ' Belum ada percobaan tercatat. Data setiap percobaan akan tampil di tabel ini dan pada grafik.</p>';
      var exp = r.experiment;
      var hasTarget = !!r.mission.target;
      var head = "<tr><th>#</th>";
      if (exp === "interference") head += "<th>f₁ / f₂ (Hz)</th><th>A₁ / A₂</th><th>Δφ (°)</th><th>A resultan</th>";
      else if (exp === "sound") head += "<th>Medium</th><th>f (Hz)</th><th>A</th><th>Nada</th>";
      else head += "<th>f (Hz)</th><th>A (m)</th><th>v (m/s)</th>";
      head += "<th>λ (m)</th><th>T (s)</th>";
      if (hasTarget) head += "<th>Target</th>";
      head += "<th>Catatan</th><th>Oleh</th><th></th></tr>";
      var rows = "";
      trials.forEach(function (t, i) {
        var res = t.results || {}, p = t.params || {};
        var ev = t.target ? Core.evaluateTrial(r.mission, t) : null;
        var canDel = me.role === "host" || t.by === me.id;
        rows += '<tr class="' + (ev && ev.achieved ? "is-hit" : "") + '"><td><b>#' + (i + 1) + '</b></td>';
        if (exp === "interference") {
          rows += '<td>' + Core.fmt(res.freq1, 1) + " / " + Core.fmt(res.freq2, 1) + '</td><td>' + Core.fmt(res.amp1, 2) + " / " + Core.fmt(res.amp2, 2) + '</td><td>' + Core.fmt(res.phaseDiff, 0) + '</td><td>' + Core.fmt(res.amplitudeResultant, 2) + '</td>';
        } else if (exp === "sound") {
          rows += '<td>' + esc(res.mediumLabel || (MEDIA[p.medium] ? MEDIA[p.medium].label : "—")) + '</td><td>' + Core.fmt(res.frequency, 0) + '</td><td>' + Core.fmt(res.amplitude, 2) + '</td><td>' + esc(res.pitch ? res.pitch.level + " (" + res.pitch.note + ")" : "—") + '</td>';
        } else {
          rows += '<td>' + Core.fmt(res.frequency, 1) + '</td><td>' + Core.fmt(res.amplitude, 2) + '</td><td>' + Core.fmt(res.speed, 1) + '</td>';
        }
        rows += '<td>' + Core.fmt(res.wavelength, 2) + '</td><td>' + Core.fmt(res.period, 3) + '</td>';
        if (hasTarget) {
          if (ev && ev.actual !== null && ev.actual !== undefined && isFinite(ev.actual)) {
            var dec = Math.max(2, decFor(r.mission.target.kind, ev.actual));
            rows += '<td>' + (ev.achieved ? '<span class="mpv-pill is-live">' + icon("check") + ' cocok</span>' : '<span class="mpv-pill is-warn">' + icon("x") + ' beda ' + Core.fmt(ev.diff, dec + 1) + '</span>') +
              (ev.reqOk ? '' : '<small class="mpv-reqfail">syarat parameter belum terpenuhi</small>') + '<small>hasil ' + Core.fmt(ev.actual, dec) + ' ' + esc(r.mission.target.unit || "") + '</small></td>';
          } else rows += '<td><small class="mpv-muted">—</small></td>';
        }
        rows += '<td class="mpv-note-cell">' + (t.note ? esc(t.note) : '<small class="mpv-muted">tanpa catatan</small>') + '</td><td><small>' + esc(t.byName || "—") + '</small></td><td>' +
          (canDel ? '<button type="button" class="mpv-iconbtn" data-act="delete-trial" data-trial="' + esc(t.id) + '" title="Hapus percobaan" aria-label="Hapus percobaan">' + icon("trash-2") + '</button>' : '') + '</td></tr>';
      });
      return '<div class="mpv-table-wrap"><table class="mpv-table mpv-trial-table"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>';
    });
  }
  function renderExpChart(r) {
    if (!r || !r.mission) return;
    var c = document.getElementById("labExpChart");
    if (!c) return;
    var trials = r.trials || [];
    var sig = JSON.stringify([S.bodyGen, trials.length, trials.length ? trials[trials.length - 1].id : "", r.mission.id, r.mission.target.kind, r.mission.target.value]);
    if (S.chartSig === sig) return;
    S.chartSig = sig;
    try { Core.Chart.render(c, r); } catch (e) {}
  }

  /* ---------- Tab Papan (whiteboard kolaboratif) ---------- */
  function papanBodyHtml(r, me) {
    if (!r.mission) {
      return '<div class="mpv-tabpane"><div class="mpv-empty">' + icon("layout-dashboard") + '<div><strong>Papan penelitian belum dapat dipakai.</strong><p>Pilih kasus misteri di tab Misi terlebih dahulu. Papan dipakai untuk menggambar gelombang, menulis rumus, catatan, tabel, dan grafik bersama tim.</p></div></div></div>';
    }
    var tools = [
      { key: "pen", label: "Pena", icon: "pencil" }, { key: "wave", label: "Gelombang", icon: "waves" },
      { key: "note", label: "Catatan", icon: "notebook-pen" }, { key: "formula", label: "Rumus", icon: "layers" },
      { key: "table", label: "Tabel", icon: "layout-dashboard" }, { key: "graph", label: "Grafik", icon: "bar-chart" },
      { key: "eraser", label: "Hapus item", icon: "trash-2" }
    ];
    var colors = [["cyan", "#22d3ee"], ["amber", "#fbbf24"], ["emerald", "#34d399"], ["violet", "#a78bfa"], ["rose", "#fb7185"], ["slate", "#e2e8f0"]];
    var html = '<div class="mpv-tabpane mpv-papan">';
    html += '<div class="mpv-card mpv-board-card">';
    html += '<div class="mpv-board-toolbar">';
    html += '<div class="mpv-toolgroup" role="group" aria-label="Alat gambar">';
    tools.forEach(function (t) {
      html += '<button type="button" class="mpv-toolbtn' + (S.boardTool === t.key ? " is-active" : "") + '" data-act="board-tool" data-tool="' + t.key + '" title="' + esc(t.label) + '">' + icon(t.icon) + '<span>' + esc(t.label) + '</span></button>';
    });
    html += '</div>';
    html += '<div class="mpv-toolgroup mpv-colorgroup" role="group" aria-label="Warna">';
    colors.forEach(function (c) {
      html += '<button type="button" class="mpv-colorbtn' + (S.boardColor === c[0] ? " is-active" : "") + '" data-act="board-color" data-color="' + c[0] + '" style="--sw:' + c[1] + '" title="Warna ' + c[0] + '" aria-label="Warna ' + c[0] + '"></button>';
    });
    html += '</div>';
    html += '<div class="mpv-toolgroup" role="group" aria-label="Riwayat">' +
      '<button type="button" class="mpv-toolbtn" data-act="board-undo" title="Urungkan (undo)">' + icon("arrow-left") + '<span>Undo</span></button>' +
      '<button type="button" class="mpv-toolbtn" data-act="board-redo" title="Ulangi (redo)">' + icon("arrow-right") + '<span>Redo</span></button>' +
      (isCoord() ? '<button type="button" class="mpv-toolbtn is-danger" data-act="board-clear" title="Bersihkan seluruh papan (koordinator/host)">' + icon("trash-2") + '<span>Bersihkan</span></button>' : '') +
      '</div>';
    html += '</div>';
    html += '<div class="mpv-board-chips"><span class="mpv-muted">Sisipkan cepat:</span>' +
      '<button type="button" class="mpv-chipbtn" data-act="board-insert" data-style="formula" data-text="v = λ · f">v = λ · f</button>' +
      '<button type="button" class="mpv-chipbtn" data-act="board-insert" data-style="formula" data-text="λ = v / f">λ = v / f</button>' +
      '<button type="button" class="mpv-chipbtn" data-act="board-insert" data-style="formula" data-text="T = 1 / f">T = 1 / f</button>' +
      '<button type="button" class="mpv-chipbtn" data-act="board-insert" data-style="note" data-text="Hipotesis: ">Hipotesis…</button>' +
      '<button type="button" class="mpv-chipbtn" data-act="board-insert" data-style="note" data-text="Catatan: ">Catatan…</button>' +
      '</div>';
    html += '<div class="mpv-board-wrap"><canvas id="labBoardCanvas" class="mpv-board-canvas" aria-label="Papan penelitian kolaboratif"></canvas></div>';
    html += '<div class="mpv-board-foot" id="labBoardInfo"></div>';
    html += '<p class="mpv-muted mpv-board-tip">' + icon("info") + ' Seret di papan untuk menggambar atau membuat bentuk. Klik alat Catatan/Rumus lalu klik papan untuk menulis. Klik ganda teks, label gelombang, atau sel tabel untuk mengubahnya. Semua perubahan tersinkron ke seluruh anggota tim.</p>';
    return html + '</div></div>';
  }
  function mountBoard() {
    var canvas = document.getElementById("labBoardCanvas");
    if (!canvas || !Core.createBoard) return;
    try { if (S.board) S.board.destroy(); } catch (e) {}
    S.board = Core.createBoard({
      canvas: canvas,
      addItem: function (item) { return Rooms.boardAdd(item); },
      removeItems: function (ids) { return Rooms.boardRemove(ids); },
      clearBoard: function () { return Rooms.boardClear(); },
      updateItem: function (id, patch) { return Rooms.boardUpdate(id, patch); },
      onError: function (msg) { toast(msg || "Aksi papan gagal.", "error"); },
      onChange: function () { updateBoardButtons(); updateBoardInfo(); }
    });
    if (S.board) {
      S.board.setTool(S.boardTool);
      S.board.setColor(S.boardColor);
      S.board.setRoom(S.room);
      S.board.redraw();
    }
    updateBoardButtons();
    updateBoardInfo();
  }
  function updateBoardButtons() {
    var body = document.getElementById("labTabBody");
    if (!body) return;
    var board = S.board;
    $all('[data-act="board-tool"]', body).forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-tool") === (board ? board.getTool() : S.boardTool));
    });
    $all('[data-act="board-color"]', body).forEach(function (b) {
      b.classList.toggle("is-active", b.getAttribute("data-color") === (board ? board.getColor() : S.boardColor));
    });
    var u = $('[data-act="board-undo"]', body), rd = $('[data-act="board-redo"]', body);
    if (u) u.disabled = !(board && board.canUndo());
    if (rd) rd.disabled = !(board && board.canRedo());
  }
  function updateBoardInfo() {
    var el = document.getElementById("labBoardInfo");
    if (!el) return;
    var r = S.room;
    var items = (r && r.board && r.board.items) || [];
    var last = items.length ? items[items.length - 1] : null;
    var types = { stroke: "sketsa", wave: "gelombang", text: "teks", table: "tabel", graph: "grafik" };
    var t = items.length
      ? items.length + ' item di papan' + (last ? ' · terakhir: ' + (types[last.type] || last.type) + ' oleh ' + (last.byName || "anggota") : '')
      : "Papan masih kosong — mulai dengan menggambar gelombang atau menulis hipotesis.";
    if (el.textContent !== t) el.textContent = t;
  }

  /* ---------- Tab Bukti ---------- */
  var evState = { image: null, compressing: false };
  function buktiBodyHtml(r, me) {
    if (!r.mission) {
      return '<div class="mpv-tabpane"><div class="mpv-empty">' + icon("layers") + '<div><strong>Pusat bukti belum dapat diisi.</strong><p>Pilih kasus misteri di tab Misi terlebih dahulu. Semua pengamatan, tabel, grafik, perhitungan, dokumentasi, catatan diskusi, dan hipotesis akan terkumpul di sini dan terhubung ke laporan.</p></div></div></div>';
    }
    var opts = Object.keys(EVIDENCE_TYPES).map(function (k) {
      var t = EVIDENCE_TYPES[k];
      return '<option value="' + k + '">' + esc(t.label) + ' — ' + esc(Core.evidenceRoleHint(k)) + '</option>';
    }).join("");
    var html = '<div class="mpv-tabpane mpv-bukti">';
    html += '<div class="mpv-bukti-grid">';
    html += '<div class="mpv-card mpv-ev-form-card"><div class="mpv-card-head">' + icon("plus-circle") + '<span>Tambah Bukti Penelitian</span><small>tersimpan ke data misi &amp; laporan</small></div>' +
      '<form class="mpv-form" data-form="evidence" id="labEvForm" autocomplete="off">' +
        '<div class="mpv-form-row"><label>Jenis bukti<select id="labEvType">' + opts + '</select></label>' +
        '<label>Judul<input id="labEvTitle" type="text" maxlength="120" placeholder="Jelaskan singkat bukti ini"></label></div>' +
        '<p class="mpv-hint" id="labEvRoleHint"></p>' +
        '<div id="labEvImageWrap" class="mpv-ev-imagewrap" hidden>' +
          '<label>Berkas gambar (PNG/JPG, otomatis dikompres maks ±720 px)</label>' +
          '<input type="file" id="labEvFile" accept="image/*">' +
          '<small class="mpv-muted" id="labEvImageNote">Pilih gambar; ukuran akan dikompres agar hemat penyimpanan.</small>' +
          '<div id="labEvPreview" class="mpv-ev-preview"></div>' +
        '</div>' +
        '<div id="labEvContentWrap">' +
          '<label>Isi bukti (data, pengamatan, perhitungan, atau argumen)<textarea id="labEvContent" rows="4" maxlength="3000" placeholder="Tuliskan hasil pengamatan, angka, atau langkah perhitungan…"></textarea></label>' +
          '<div class="mpv-ev-tools">' +
            '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" data-act="calc-fill">' + icon("settings") + ' Isi Perhitungan dari Parameter Saat Ini</button>' +
            '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" data-act="table-fill">' + icon("layout-dashboard") + ' Isi Tabel dari Percobaan Tercatat</button>' +
          '</div>' +
        '</div>' +
        '<button type="submit" class="mpv-btn mpv-btn-primary">' + icon("plus") + ' Tambahkan ke Pusat Bukti</button>' +
      '</form></div>';
    html += '<div class="mpv-ev-side"><div id="labEvList"></div></div>';
    html += '</div></div>';
    return html;
  }
  function setEvidenceFormType(type, initial) {
    var r = S.room;
    if (!r || !EVIDENCE_TYPES[type]) type = "observation";
    var sel = document.getElementById("labEvType");
    if (sel && sel.value !== type) sel.value = type;
    var hint = document.getElementById("labEvRoleHint");
    if (hint) {
      var allowed = Rooms.can(r, "evidence:" + type);
      hint.innerHTML = icon("shield-check") + ' Bukti <strong>' + esc(EVIDENCE_TYPES[type].label) + '</strong> dapat ditambahkan oleh ' + esc(Core.evidenceRoleHint(type)) + '. ' +
        (allowed ? '<span class="mpv-ok">Peran Anda diizinkan.</span>' : '<span class="mpv-no">Peran Anda saat ini belum diizinkan untuk jenis ini.</span>');
      fixIcons(hint);
    }
    var imgWrap = document.getElementById("labEvImageWrap"), contWrap = document.getElementById("labEvContentWrap");
    var isImg = type === "image";
    if (imgWrap) imgWrap.hidden = !isImg;
    if (contWrap) contWrap.hidden = isImg;
    var calcBtn = document.querySelector('#labEvForm [data-act="calc-fill"]');
    var tblBtn = document.querySelector('#labEvForm [data-act="table-fill"]');
    if (calcBtn) calcBtn.hidden = type !== "calculation";
    if (tblBtn) tblBtn.hidden = type !== "table";
    if (!initial) {
      var note = document.getElementById("labEvImageNote");
      if (isImg && note) note.textContent = "Pilih gambar; ukuran akan dikompres agar hemat penyimpanan.";
    }
  }
  function initEvidenceForm(me) {
    evState.image = null; evState.compressing = false;
    var sel = document.getElementById("labEvType");
    if (!sel) return;
    var r = S.room;
    if (!r) return;
    var current = sel.value;
    if (!Rooms.can(r, "evidence:" + current)) {
      var firstAllowed = Object.keys(EVIDENCE_TYPES).find(function (k) { return Rooms.can(r, "evidence:" + k); }) || "image";
      sel.value = firstAllowed;
    }
    setEvidenceFormType(sel.value, true);
    var file = document.getElementById("labEvFile");
    if (file && !file.dataset.bound) {
      file.dataset.bound = "1";
      file.addEventListener("change", onEvidenceFileChange);
    }
    var prev = document.getElementById("labEvPreview");
    if (prev) prev.innerHTML = "";
  }
  function compressImage(file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        try {
          var maxDim = 720;
          var scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          var w = Math.max(1, Math.round((img.width || 1) * scale));
          var h = Math.max(1, Math.round((img.height || 1) * scale));
          var c = document.createElement("canvas"); c.width = w; c.height = h;
          var ctx = c.getContext("2d");
          ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          var q = 0.72;
          var url = c.toDataURL("image/jpeg", q);
          while (url.length > 320000 && q > 0.36) { q -= 0.1; url = c.toDataURL("image/jpeg", q); }
          cb(null, { dataUrl: url, width: w, height: h, name: String(file.name || "gambar").slice(0, 80) });
        } catch (e) { cb("Gambar gagal diproses."); }
      };
      img.onerror = function () { cb("Berkas bukan gambar yang dapat dibaca."); };
      img.src = reader.result;
    };
    reader.onerror = function () { cb("Berkas gambar gagal dibaca."); };
    reader.readAsDataURL(file);
  }
  function onEvidenceFileChange(ev) {
    var file = ev.target.files && ev.target.files[0];
    var note = document.getElementById("labEvImageNote");
    var prev = document.getElementById("labEvPreview");
    evState.image = null;
    if (prev) prev.innerHTML = "";
    if (!file) { if (note) note.textContent = "Belum ada berkas dipilih."; return; }
    if (!/^image\//i.test(file.type || "")) { toast("Pilih berkas gambar (PNG/JPG).", "error"); if (note) note.textContent = "Berkas harus berupa gambar."; return; }
    if (note) note.textContent = "Mengompres gambar…";
    evState.compressing = true;
    compressImage(file, function (err, info) {
      evState.compressing = false;
      if (err) { toast(err, "error"); if (note) note.textContent = err; return; }
      if (info.dataUrl.length > 400000) {
        evState.image = null;
        if (note) note.textContent = "Gambar masih terlalu besar setelah dikompres. Gunakan gambar yang lebih sederhana.";
        toast("Ukuran gambar melebihi batas penyimpanan.", "error");
        return;
      }
      evState.image = info;
      if (note) note.textContent = "Siap: " + info.name + " (" + info.width + "×" + info.height + " px, ±" + Math.round(info.dataUrl.length / 1024) + " KB).";
      if (prev) prev.innerHTML = '<img src="' + info.dataUrl + '" alt="Pratinjau gambar bukti">';
    });
  }
  function calcFillText(r, p) {
    var res = Core.computeResults(p, r.experiment);
    var L = [];
    if (r.experiment === "sound") {
      L.push("Diketahui: f = " + Core.fmt(res.frequency, 0) + " Hz; A = " + Core.fmt(res.amplitude, 2) + "; medium = " + res.mediumLabel + " (v = " + Core.fmt(res.speed, 0) + " m/s).");
      L.push("Periode: T = 1 / f = 1 / " + Core.fmt(res.frequency, 0) + " = " + Core.fmt(res.period, 5) + " s.");
      L.push("Panjang gelombang: λ = v / f = " + Core.fmt(res.speed, 0) + " / " + Core.fmt(res.frequency, 0) + " = " + Core.fmt(res.wavelength, 4) + " m.");
      L.push("Nada: f = " + Core.fmt(res.frequency, 0) + " Hz tergolong nada " + res.pitch.level.toLowerCase() + " (" + res.pitch.note + "). Amplitudo hanya memengaruhi kuat lemah bunyi, bukan tinggi nada.");
    } else if (r.experiment === "interference") {
      L.push("Diketahui: f₁ = " + Core.fmt(res.freq1, 1) + " Hz; f₂ = " + Core.fmt(res.freq2, 1) + " Hz; A₁ = " + Core.fmt(res.amp1, 2) + "; A₂ = " + Core.fmt(res.amp2, 2) + "; Δφ = " + Core.fmt(res.phaseDiff, 0) + "°; v = " + Core.fmt(res.speed, 1) + " m/s.");
      L.push("Panjang gelombang: λ = v / f₁ = " + Core.fmt(res.speed, 1) + " / " + Core.fmt(res.freq1, 1) + " = " + Core.fmt(res.wavelength, 3) + " m.");
      L.push("Amplitudo resultan: A = √(A₁² + A₂² + 2·A₁·A₂·cos Δφ) = " + Core.fmt(res.amplitudeResultant, 3) + " (rentang " + Core.fmt(res.ampMin, 2) + " – " + Core.fmt(res.ampMax, 2) + ").");
      L.push("Pola: " + (res.coherent ? res.superposition : "tidak koheren karena f₁ ≠ f₂") + ".");
    } else {
      L.push("Diketahui: f = " + Core.fmt(res.frequency, 1) + " Hz; A = " + Core.fmt(res.amplitude, 2) + " m; v = " + Core.fmt(res.speed, 1) + " m/s.");
      L.push("Periode: T = 1 / f = 1 / " + Core.fmt(res.frequency, 1) + " = " + Core.fmt(res.period, 4) + " s.");
      L.push("Panjang gelombang: λ = v / f = " + Core.fmt(res.speed, 1) + " / " + Core.fmt(res.frequency, 1) + " = " + Core.fmt(res.wavelength, 4) + " m.");
    }
    return L.join("\n");
  }
  function fillCalculation() {
    var r = S.room;
    if (!r || !r.mission) return;
    var p = r.params;
    var title = document.getElementById("labEvTitle"), content = document.getElementById("labEvContent");
    if (!content) return;
    content.value = calcFillText(r, p);
    if (title) title.value = "Perhitungan — " + (EXPERIMENTS[r.experiment] ? EXPERIMENTS[r.experiment].short : r.experiment);
    toast("Perhitungan diisi dari parameter ruangan saat ini. Periksa kembali sebelum menambahkan.", "info");
  }
  function fillTableEvidence() {
    var r = S.room;
    if (!r || !r.mission) return;
    var content = document.getElementById("labEvContent"), title = document.getElementById("labEvTitle");
    if (!content) return;
    var trials = r.trials || [];
    if (!trials.length) { toast("Belum ada percobaan tercatat untuk dijadikan tabel.", "error"); return; }
    var lines = [];
    if (r.experiment === "interference") {
      lines.push("No | f₁ (Hz) | f₂ (Hz) | Δφ (°) | A resultan | λ (m) | Catatan");
      trials.forEach(function (t, i) {
        var x = t.results || {};
        lines.push((i + 1) + " | " + Core.fmt(x.freq1, 1) + " | " + Core.fmt(x.freq2, 1) + " | " + Core.fmt(x.phaseDiff, 0) + " | " + Core.fmt(x.amplitudeResultant, 2) + " | " + Core.fmt(x.wavelength, 2) + " | " + (t.note || "-"));
      });
    } else if (r.experiment === "sound") {
      lines.push("No | Medium | f (Hz) | λ (m) | T (s) | Nada | Catatan");
      trials.forEach(function (t, i) {
        var x = t.results || {};
        lines.push((i + 1) + " | " + (x.mediumLabel || "-") + " | " + Core.fmt(x.frequency, 0) + " | " + Core.fmt(x.wavelength, 2) + " | " + Core.fmt(x.period, 4) + " | " + (x.pitch ? x.pitch.level + " (" + x.pitch.note + ")" : "-") + " | " + (t.note || "-"));
      });
    } else {
      lines.push("No | f (Hz) | A (m) | v (m/s) | λ (m) | T (s) | Catatan");
      trials.forEach(function (t, i) {
        var x = t.results || {};
        lines.push((i + 1) + " | " + Core.fmt(x.frequency, 1) + " | " + Core.fmt(x.amplitude, 2) + " | " + Core.fmt(x.speed, 1) + " | " + Core.fmt(x.wavelength, 2) + " | " + Core.fmt(x.period, 4) + " | " + (t.note || "-"));
      });
    }
    content.value = lines.join("\n");
    if (title) title.value = "Tabel data percobaan (" + trials.length + " percobaan)";
    toast("Tabel diisi dari " + trials.length + " percobaan tercatat.", "info");
  }
  function renderEvidenceList() {
    var r = S.room, me = currentMe();
    if (!r || !me) return;
    var all = Core.collectEvidence(r);
    var manual = all.filter(function (e) { return !e.auto; }).slice().reverse();
    var auto = all.filter(function (e) { return e.auto; });
    var list = manual.concat(auto);
    region("labEvList", [S.bodyGen, list.map(function (e) { return [e.id, e.type, e.title, e.content, e.by, e.ts, e.data && e.data.dataUrl ? e.data.dataUrl.length : 0]; }), me.role, Rooms.clientId()], function () {
      var html = '<div class="mpv-card mpv-ev-list-card"><div class="mpv-card-head">' + icon("layers") + '<span>Daftar Bukti</span><small>' + manual.length + ' manual · ' + auto.length + ' otomatis</small></div>';
      if (!list.length) return html + '<p class="mpv-muted mpv-pred-empty">' + icon("layers") + ' Belum ada bukti. Tambahkan pengamatan, perhitungan, gambar, atau tabel percobaan.</p></div>';
      html += '<div class="mpv-ev-items">';
      list.forEach(function (e) {
        var t = EVIDENCE_TYPES[e.type] || { label: e.type, icon: "layers" };
        var canDel = !e.auto && (me.role === "host" || e.by === Rooms.clientId());
        html += '<article class="mpv-ev-item type-' + esc(e.type) + '">' +
          '<div class="mpv-ev-ic">' + icon(t.icon) + '</div>' +
          '<div class="mpv-ev-body">' +
            '<div class="mpv-ev-top"><strong>' + esc(e.title || t.label) + '</strong><span class="mpv-pill ev-pill">' + esc(t.label) + '</span>' + (e.auto ? '<span class="mpv-pill is-local">otomatis</span>' : '') + '</div>' +
            (e.content ? '<p class="mpv-ev-content">' + esc(e.content) + '</p>' : '') +
            (e.data && e.data.dataUrl ? '<img class="mpv-ev-thumb" src="' + esc(e.data.dataUrl) + '" alt="' + esc(e.title || "Bukti gambar") + '" loading="lazy">' : '') +
            '<div class="mpv-ev-meta"><small>' + (e.byName ? 'oleh ' + esc(e.byName) + ' · ' : '') + esc(Core.formatDateTime(e.ts)) + '</small>' +
              (canDel ? '<button type="button" class="mpv-iconbtn" data-act="delete-evidence" data-id="' + esc(e.id) + '" title="Hapus bukti" aria-label="Hapus bukti">' + icon("trash-2") + '</button>' : '') +
            '</div>' +
          '</div>' +
        '</article>';
      });
      html += '</div></div>';
      return html;
    });
  }

  /* ---------- Tab Solusi ---------- */
  function solusiBodyHtml(r, me) {
    if (!r.mission) {
      return '<div class="mpv-tabpane"><div class="mpv-empty">' + icon("target") + '<div><strong>Solusi belum dapat disusun.</strong><p>Pilih kasus misteri di tab Misi terlebih dahulu. Solusi memuat jawaban akhir, penjelasan ilmiah, bukti pendukung, data, dan kesimpulan tim.</p></div></div></div>';
    }
    var s = r.solution || {};
    var pub = !!s.publishedAt;
    var canEdit = Rooms.can(r, "solution") && !pub;
    var ro = canEdit ? "" : " readonly";
    var html = '<div class="mpv-tabpane mpv-solusi"><div class="mpv-solusi-grid">';
    html += '<div class="mpv-card mpv-sol-card"><div class="mpv-card-head">' + icon("target") + '<span>Solusi Ilmiah Tim</span>' +
      (pub ? '<small class="mpv-pill is-live">' + icon("check-circle") + ' Dipublikasikan</small>' : '<small class="mpv-pill is-idle">Draf</small>') + '</div>';
    html += '<p class="mpv-hint" id="labSolNotice"></p>';
    html += '<div class="mpv-form">' +
      '<label>Jawaban akhir<textarea id="labSolAnswer" rows="2" maxlength="2500" placeholder="Jawab langsung pertanyaan utama kasus, sertakan angka dan satuan…"' + ro + '></textarea></label>' +
      '<label>Penjelasan ilmiah<textarea id="labSolExplanation" rows="6" maxlength="4000" placeholder="Jelaskan prinsip fisika, rumus, dan hubungan sebab-akibat yang mendukung jawaban (mis. v = λ · f)…"' + ro + '></textarea></label>' +
      '<label>Kesimpulan<textarea id="labSolConclusion" rows="3" maxlength="2500" placeholder="Rangkum temuan tim dalam 1–2 kalimat berdasarkan data percobaan…"' + ro + '></textarea></label>' +
      '</div>';
    html += '<div class="mpv-sol-actions"><small id="labSolDirty" class="mpv-muted"></small><div class="mpv-sol-btns">' +
      '<button type="button" class="mpv-btn mpv-btn-ghost mpv-btn-sm" data-act="sol-save"' + (canEdit ? '' : ' disabled') + '>' + icon("save") + ' Simpan Draf</button>' +
      '<button type="button" class="mpv-btn mpv-btn-primary" data-act="sol-publish"' + (canEdit ? '' : ' disabled') + ' title="Memeriksa kelengkapan wajib lalu membuka tahap Konferensi">' + icon("sparkles") + ' Publikasikan Solusi</button>' +
      '</div></div>';
    html += '<p class="mpv-disclaimer">' + icon("info") + ' Publikasi memerlukan jawaban, penjelasan yang memuat konsep fisika, kesimpulan, bukti pendukung, jumlah percobaan, dan ketercapaian target. Sistem memeriksa kelengkapan serta keterkaitan bukti — bukan memverifikasi kebenaran ilmiah secara otomatis.</p>';
    html += '</div>';
    html += '<div class="mpv-sol-side"><div id="labSolutionCheck"></div>' +
      '<div class="mpv-card mpv-sol-evcard"><div class="mpv-card-head">' + icon("layers") + '<span>Bukti Pendukung Terpilih</span><small>centang bukti yang dipakai</small></div><div id="labSolEvidence"></div></div></div>';
    return html + '</div></div>';
  }
  function solField(k) {
    return document.getElementById(k === "answer" ? "labSolAnswer" : (k === "explanation" ? "labSolExplanation" : "labSolConclusion"));
  }
  function syncSolutionForm(force) {
    var r = S.room, me = currentMe();
    if (!r || !me) return;
    var s = r.solution || {};
    var pub = !!s.publishedAt;
    var canEdit = Rooms.can(r, "solution") && !pub;
    ["answer", "explanation", "conclusion"].forEach(function (k) {
      var el = solField(k);
      if (!el) return;
      var cur = String(s[k] || "");
      if (el.readOnly === canEdit) el.readOnly = !canEdit;
      if (force || (document.activeElement !== el && el.dataset.saved !== cur)) {
        if (el.value !== cur) el.value = cur;
        el.dataset.saved = cur;
      }
    });
    var notice = document.getElementById("labSolNotice");
    if (notice) {
      var t = pub
        ? "Solusi dipublikasikan oleh " + (s.publishedBy || "koordinator") + " pada " + Core.formatDateTime(s.publishedAt) + ". Tahap konferensi terbuka."
        : (canEdit
          ? "Anda dapat menyunting solusi. Perubahan tersimpan otomatis sebagai draf tim."
          : "Hanya Research Coordinator (atau host) yang dapat menyunting solusi. Anda dapat membaca draf dan mencentang bukti pendukung.");
      if (notice.textContent !== t) notice.textContent = t;
    }
    var saveBtn = document.querySelector('#labTabBody [data-act="sol-save"]');
    var pubBtn = document.querySelector('#labTabBody [data-act="sol-publish"]');
    if (saveBtn) saveBtn.disabled = !canEdit;
    if (pubBtn) pubBtn.disabled = !canEdit;
    updateSolDirtyNote();
  }
  function updateSolDirtyNote(state) {
    var el = document.getElementById("labSolDirty");
    if (!el) return;
    if (state === "saving") el.textContent = "Menyimpan…";
    else if (state === "saved") el.textContent = "Tersimpan otomatis · " + Core.formatTime(Core.nowISO());
    else el.textContent = "Draf tersimpan otomatis untuk seluruh tim.";
  }
  function solutionDraft(includeEvidence) {
    var d = {};
    ["answer", "explanation", "conclusion"].forEach(function (k) {
      var el = solField(k);
      if (el) d[k] = el.value;
    });
    if (includeEvidence) {
      var wrap = document.getElementById("labSolEvidence");
      if (wrap) {
        d.evidenceIds = $all("input[data-ev-id]", wrap).filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute("data-ev-id"); });
      }
    }
    return d;
  }
  function saveSolution(silent) {
    if (S.solTimer) { clearTimeout(S.solTimer); S.solTimer = null; }
    var r = S.room, me = currentMe();
    if (!r || !r.mission || !me) return;
    if (!Rooms.can(r, "solution") || (r.solution && r.solution.publishedAt)) return false;
    var patch = solutionDraft(true);
    var res = Rooms.updateSolution(patch);
    if (!res || !res.ok) { if (!silent) toast((res && res.error) || "Gagal menyimpan solusi.", "error"); return false; }
    ["answer", "explanation", "conclusion"].forEach(function (k) {
      var el = solField(k);
      if (el && patch[k] !== undefined) el.dataset.saved = String(patch[k] || "");
    });
    updateSolDirtyNote("saved");
    return true;
  }
  function renderSolutionCheck() {
    var r = S.room;
    if (!r || !r.mission) return;
    var chk = Core.checkSolution(r);
    region("labSolutionCheck", [S.bodyGen, chk.passedCount, chk.checks.map(function (c) { return c.ok ? 1 : 0; }), chk.warnings, chk.score], function () {
      var html = '<div class="mpv-card mpv-check-card"><div class="mpv-card-head">' + icon("shield-check") + '<span>Pemeriksaan Kelengkapan &amp; Konsistensi Bukti</span>' +
        '<small class="mpv-pill ' + (chk.passedRequired ? "is-live" : "is-warn") + '">' + chk.passedCount + '/' + chk.total + ' cek</small></div>';
      html += '<div class="mpv-check-score"><div class="mpv-check-ring" style="--p:' + chk.score + '%"><b>' + chk.score + '%</b><small>kelengkapan</small></div><div>' +
        '<strong>' + (chk.passedRequired ? "Syarat minimum terpenuhi" : "Belum memenuhi syarat publikasi") + '</strong>' +
        '<p class="mpv-muted">' + (chk.complete ? "Semua butir pemeriksaan terpenuhi. Tetap cek kebenaran ilmiah jawaban bersama tim." : "Lengkapi butir bertanda wajib sebelum mempublikasikan solusi.") + '</p></div></div>';
      html += '<ul class="mpv-checks">';
      chk.checks.forEach(function (c) {
        html += '<li class="' + (c.ok ? "is-ok" : (c.required ? "is-fail" : "is-soft")) + '">' + icon(c.ok ? "check-circle" : (c.required ? "alert-triangle" : "circle-help")) +
          '<span>' + esc(c.label) + '</span>' + (c.required ? '<em>wajib</em>' : '<em>disarankan</em>') + '</li>';
      });
      html += '</ul>';
      if (chk.warnings.length) html += '<div class="mpv-check-warn">' + icon("alert-triangle") + '<div><strong>Catatan konsistensi</strong><ul>' + chk.warnings.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join("") + '</ul></div></div>';
      html += '<p class="mpv-disclaimer">' + icon("info") + ' ' + esc(chk.disclaimer) + '</p></div>';
      return html;
    });
  }
  function renderSolEvidence() {
    var r = S.room;
    if (!r || !r.mission) return;
    var all = Core.collectEvidence(r);
    var selected = (r.solution && r.solution.evidenceIds) || [];
    region("labSolEvidence", [S.bodyGen, all.map(function (e) { return [e.id, e.type, e.title, e.byName]; }), selected.slice().sort()], function () {
      if (!all.length) return '<p class="mpv-muted mpv-pred-empty">' + icon("layers") + ' Belum ada bukti yang dapat dipilih. Kumpulkan bukti di tab Bukti terlebih dahulu.</p>';
      var html = '<div class="mpv-evchecks">';
      all.forEach(function (e) {
        var t = EVIDENCE_TYPES[e.type] || { label: e.type, icon: "layers" };
        var on = selected.indexOf(e.id) >= 0;
        html += '<label class="mpv-evcheck' + (on ? " is-on" : "") + '"><input type="checkbox" data-ev-id="' + esc(e.id) + '"' + (on ? " checked" : "") + '>' +
          '<span class="mpv-evcheck-ic">' + icon(t.icon) + '</span><span class="mpv-evcheck-tx"><strong>' + esc(e.title || t.label) + '</strong>' +
          '<small>' + esc(t.label) + (e.auto ? " · otomatis" : "") + (e.byName ? " · " + esc(e.byName) : "") + '</small></span></label>';
      });
      html += '</div>';
      return html;
    });
  }

  /* ---------- Tab Konferensi ---------- */
  var answerDrafts = {};
  function konferensiBodyHtml(r, me) {
    if (!r.mission) {
      return '<div class="mpv-tabpane"><div class="mpv-empty">' + icon("audio-lines") + '<div><strong>Konferensi ilmiah belum tersedia.</strong><p>Pilih kasus misteri dan selesaikan penelitian hingga solusi dipublikasikan.</p></div></div></div>';
    }
    var pub = !!(r.solution && r.solution.publishedAt);
    if (!pub) {
      return '<div class="mpv-tabpane"><div class="mpv-empty">' + icon("audio-lines") + '<div><strong>Konferensi ilmiah belum dibuka.</strong><p>Presentasi hasil, tanya jawab, dan penilaian antartim terbuka setelah solusi tim dipublikasikan pada tahap Solusi.</p>' +
        (Rooms.can(r, "solution") ? '<p><button type="button" class="mpv-btn mpv-btn-primary mpv-btn-sm" data-act="open-tab" data-tab="solusi">' + icon("target") + ' Buka Tab Solusi</button></p>' : '<p class="mpv-muted">Menunggu Research Coordinator/host mempublikasikan solusi.</p>') + '</div></div></div>';
    }
    function scoreOpts() {
      return [["5", "5 — Sangat baik"], ["4", "4 — Baik"], ["3", "3 — Cukup"], ["2", "2 — Kurang"], ["1", "1 — Perlu bimbingan"]].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === "3" ? " selected" : "") + '>' + o[1] + '</option>'; }).join("");
    }
    var html = '<div class="mpv-tabpane mpv-konf">';
    html += '<div id="labConfStatus"></div>';
    html += '<div class="mpv-konf-grid">';
    html += '<div class="mpv-card mpv-konf-pres"><div class="mpv-card-head">' + icon("audio-lines") + '<span>Presentasi Hasil Tim</span><small>siap dipaparkan</small></div><div id="labConfPresentation"></div></div>';
    html += '<div class="mpv-konf-side">';
    html += '<div class="mpv-card mpv-konf-qa"><div class="mpv-card-head">' + icon("circle-help") + '<span>Tanya Jawab</span><small>pertanyaan dari tim lain</small></div>' +
      '<div id="labConfQuestions"></div>' +
      '<form class="mpv-form mpv-konf-form" data-form="ask" id="labAskForm" autocomplete="off">' +
        '<label>Tanya ke tim<select id="labAskTarget" data-team-select></select></label>' +
        '<label>Pertanyaan<textarea id="labAskText" rows="2" maxlength="500" placeholder="Ajukan pertanyaan kritis tentang metode, data, atau solusi tim lain…"></textarea></label>' +
        '<button type="submit" class="mpv-btn mpv-btn-primary mpv-btn-sm">' + icon("send") + ' Kirim Pertanyaan</button>' +
      '</form>' +
      '<p class="mpv-muted mpv-konf-note">' + icon("info") + ' Tim penerima akan melihat pertanyaan di panel ini juga dan dapat menjawabnya. Daftar tim berasal dari ruangan yang tersinkron (pada mode lokal: ruangan di browser ini).</p>' +
      '</div>';
    html += '<div class="mpv-card mpv-konf-review"><div class="mpv-card-head">' + icon("graduation-cap") + '<span>Penilaian Antartim</span><small>umpan balik konstruktif</small></div>' +
      '<div id="labConfReviews"></div>' +
      '<form class="mpv-form mpv-konf-form" data-form="review" id="labReviewForm" autocomplete="off">' +
        '<label>Nilai tim<select id="labReviewTarget" data-team-select></select></label>' +
        '<div class="mpv-form-row mpv-form-row-2">' +
          '<label>Kejelasan presentasi<select id="labRevClarity">' + scoreOpts() + '</select></label>' +
          '<label>Dukungan bukti &amp; data<select id="labRevEvidence">' + scoreOpts() + '</select></label>' +
          '<label>Kualitas solusi<select id="labRevSolution">' + scoreOpts() + '</select></label>' +
          '<label>Kerja sama tim<select id="labRevCollaboration">' + scoreOpts() + '</select></label>' +
        '</div>' +
        '<label>Komentar / saran<textarea id="labReviewComment" rows="2" maxlength="500" placeholder="Tuliskan apresiasi dan saran perbaikan yang spesifik…"></textarea></label>' +
        '<button type="submit" class="mpv-btn mpv-btn-primary mpv-btn-sm">' + icon("send") + ' Kirim Penilaian</button>' +
      '</form>' +
      '<p class="mpv-muted mpv-konf-note">' + icon("info") + ' Penilaian dikirim ke ruang tim yang dinilai dan tersimpan sebagai data konferensi.</p>' +
      '</div>';
    html += '</div></div></div>';
    return html;
  }
  function renderConfPresentation() {
    var r = S.room;
    if (!r || !r.mission) return;
    var s = r.solution || {};
    region("labConfPresentation", [S.bodyGen, r.code, s.answer, s.conclusion, s.explanation, (r.trials || []).length, (r.evidence || []).length], function () {
      var html = '<div class="mpv-conf-chartwrap"><canvas id="labConfChart" aria-label="Grafik presentasi percobaan"></canvas></div>';
      html += '<div class="mpv-conf-summary">';
      html += '<div class="mpv-conf-block"><small>Jawaban akhir</small><p>' + esc(s.answer || "—") + '</p></div>';
      html += '<div class="mpv-conf-block"><small>Kesimpulan</small><p>' + esc(s.conclusion || "—") + '</p></div>';
      html += '<div class="mpv-conf-stats">' +
        '<span class="mpv-qchip"><small>Percobaan</small><b>' + (r.trials || []).length + '</b></span>' +
        '<span class="mpv-qchip"><small>Bukti manual</small><b>' + (r.evidence || []).length + '</b></span>' +
        '<span class="mpv-qchip"><small>Target</small><b>' + (Core.targetProgress(r).achieved ? "tercapai" : "belum") + '</b></span>' +
        '<span class="mpv-qchip"><small>Dipublikasikan</small><b>' + esc(Core.formatTime(s.publishedAt)) + '</b></span>' +
      '</div></div>';
      html += '<div class="mpv-conf-actions"><a class="mpv-btn mpv-btn-ghost mpv-btn-sm" href="results.html?code=' + encodeURIComponent(r.code) + '">' + icon("file-text") + ' Buka Laporan Lengkap</a>' +
        '<span class="mpv-muted">Grafik &amp; ringkasan di atas berasal dari data nyata tim.</span></div>';
      return html;
    }, function (el) {
      var c = el.querySelector("#labConfChart");
      if (c) { try { Core.Chart.render(c, S.room); } catch (e) {} }
    });
  }
  function renderConfStatus() {
    var r = S.room, me = currentMe();
    if (!r || !r.mission || !me) return;
    var sc = Core.computeScore(r);
    var earned = sc.badges.filter(function (b) { return b.earned; }).map(function (b) { return b.id; });
    var contrib = sc.contributions.map(function (c) { return [c.id, c.name, c.total]; });
    region("labConfStatus", [S.bodyGen, r.phase, me.role, sc.total, sc.parts, earned, contrib], function () {
      var html = '<div class="mpv-card mpv-conf-status-card"><div class="mpv-conf-status-top">' +
        '<div class="mpv-conf-score"><div class="mpv-conf-ring" style="--p:' + sc.total + '%"><b>' + sc.total + '</b><small>skor tim</small></div>' +
        '<div><span class="mpv-eyebrow">' + icon("graduation-cap") + ' Capaian Tim</span><h3>' + (r.phase === "completed" ? "Misi selesai" : "Sesi konferensi ilmiah") + '</h3>' +
        '<p class="mpv-muted">' + sc.badges.filter(function (b) { return b.earned; }).length + ' dari ' + sc.badges.length + ' badge diraih · dihitung dari aktivitas nyata, tanpa faktor kecepatan.</p></div></div>' +
        '<div class="mpv-conf-status-actions">';
      if (r.phase === "conference" && me.role === "host") html += '<button type="button" class="mpv-btn mpv-btn-primary" data-act="finish-mission">' + icon("check-circle") + ' Selesaikan Misi</button>';
      if (r.phase === "completed" && me.role === "host") html += '<button type="button" class="mpv-btn mpv-btn-ghost" data-act="new-mission">' + icon("plus-circle") + ' Mulai Misi Baru</button>';
      html += '<a class="mpv-btn mpv-btn-ghost" href="results.html?code=' + encodeURIComponent(r.code) + '">' + icon("file-text") + ' Laporan &amp; PDF</a>';
      html += (r.phase === "conference" && me.role !== "host") ? '<small class="mpv-muted">Menunggu host menyelesaikan misi.</small>' : '';
      html += '</div></div>';
      html += '<div class="mpv-score-parts">';
      ["experiment", "observation", "analysis", "collaboration", "participation", "solution"].forEach(function (k) {
        var v = sc.parts[k];
        html += '<div class="mpv-score-part"><div><span>' + esc(sc.partLabels[k]) + '</span><b>' + v + '</b></div><div class="mpv-progress-bar"><span style="width:' + v + '%"></span></div></div>';
      });
      html += '</div>';
      html += '<div class="mpv-badges">';
      sc.badges.forEach(function (b) {
        html += '<div class="mpv-badge-card' + (b.earned ? " is-earned" : " is-locked") + '"><span class="mpv-badge-ic">' + icon(b.earned ? b.icon : "lock") + '</span><div><strong>' + esc(b.name) + '</strong><small>' + esc(b.desc) + '</small></div>' + (b.earned ? '<span class="mpv-pill is-live">' + icon("check") + ' diraih</span>' : '<span class="mpv-pill is-idle">belum</span>') + '</div>';
      });
      html += '</div>';
      html += '<div class="mpv-contrib"><div class="mpv-card-head">' + icon("users") + '<span>Kontribusi Anggota</span><small>data nyata aktivitas</small></div><div class="mpv-contrib-list">';
      sc.contributions.forEach(function (c) {
        var role = LAB_ROLES[c.labRole] || LAB_ROLES.operator;
        html += '<div class="mpv-contrib-item">' + avatarHtml(c.name, "mpv-avatar-xs") + '<div><strong>' + esc(c.name) + '</strong><small>' + esc(role.label) + '</small><span>' + c.predictions + ' prediksi · ' + c.trials + ' percobaan · ' + c.evidence + ' bukti · ' + c.messages + ' pesan · ' + c.board + ' item papan</span></div><b class="mpv-contrib-score">' + c.total + '</b></div>';
      });
      html += '</div></div>';
      html += '<p class="mpv-disclaimer">' + icon("info") + ' ' + esc(sc.disclaimer) + '</p>';
      html += '</div>';
      return html;
    });
  }
  function fillTeamSelect(sel) {
    if (!sel || !S.room) return;
    var r = S.room;
    var prev = sel.value;
    var teams = Rooms.listRooms().filter(function (x) {
      if (x.code === r.code || !x.raw || !x.raw.mission) return false;
      return x.raw.phase === "conference" || x.raw.phase === "completed";
    });
    var opts = teams.map(function (x) {
      var sol = x.raw.solution && x.raw.solution.publishedAt;
      return { value: x.code, label: x.name + " (" + x.code + ") — " + (x.missionTitle || "Misi") + (sol ? "" : " · belum publikasi") };
    });
    var sig = JSON.stringify(opts);
    if (sel.dataset.sig === sig) return;
    sel.dataset.sig = sig;
    if (!opts.length) {
      sel.innerHTML = '<option value="">Belum ada tim lain di tahap konferensi</option>';
      sel.disabled = true;
      return;
    }
    sel.disabled = false;
    sel.innerHTML = opts.map(function (o) { return '<option value="' + esc(o.value) + '">' + esc(o.label) + '</option>'; }).join("");
    if (prev && opts.some(function (o) { return o.value === prev; })) sel.value = prev;
  }
  function renderConfQuestions() {
    var r = S.room;
    if (!r || !r.mission) return;
    var qs = r.conferenceQuestions || [];
    region("labConfQuestions", [S.bodyGen, qs.map(function (q) { return [q.id, q.text, q.answer, q.answeredBy, q.fromTeam, q.byName]; })], function () {
      if (!qs.length) return '<p class="mpv-muted mpv-pred-empty">' + icon("circle-help") + ' Belum ada pertanyaan dari tim lain. Pertanyaan yang dikirim ke tim Anda saat konferensi akan muncul di sini.</p>';
      var html = '<div class="mpv-qlist">';
      qs.slice().reverse().forEach(function (q) {
        html += '<div class="mpv-qitem' + (q.answer ? " is-answered" : "") + '">' +
          '<div class="mpv-qhead">' + icon("message-square") + '<strong>Tim ' + esc(q.fromTeam || "Lain") + '</strong><small>' + esc(q.byName || "Anggota") + ' · ' + esc(Core.formatTime(q.ts)) + '</small>' + (q.answer ? '<span class="mpv-pill is-live">dijawab</span>' : '<span class="mpv-pill is-warn">menunggu jawaban</span>') + '</div>' +
          '<p class="mpv-qtext">' + esc(q.text) + '</p>';
        if (q.answer) {
          html += '<div class="mpv-answer"><b>' + icon("check-circle") + ' Jawaban tim' + (q.answeredBy ? " (" + esc(q.answeredBy) + ")" : "") + ':</b><p>' + esc(q.answer) + '</p></div>';
        } else {
          var draft = answerDrafts[q.id] || "";
          html += '<form class="mpv-form mpv-answer-form" data-form="answer" data-id="' + esc(q.id) + '">' +
            '<textarea rows="2" maxlength="800" data-field="answer" placeholder="Tuliskan jawaban tim untuk pertanyaan ini…">' + esc(draft) + '</textarea>' +
            '<button type="submit" class="mpv-btn mpv-btn-primary mpv-btn-sm">' + icon("send") + ' Kirim Jawaban</button></form>';
        }
        html += '</div>';
      });
      html += '</div>';
      return html;
    });
  }
  function renderConfReviews() {
    var r = S.room;
    if (!r || !r.mission) return;
    var revs = r.peerReviews || [];
    region("labConfReviews", [S.bodyGen, revs.map(function (x) { return [x.id, x.fromCode, x.by, x.ts, x.scores, x.comment]; })], function () {
      if (!revs.length) return '<p class="mpv-muted mpv-pred-empty">' + icon("users") + ' Belum ada penilaian dari tim lain. Penilaian antartim yang dikirim ke tim Anda akan tampil di sini.</p>';
      var html = '<div class="mpv-rlist">';
      revs.slice().reverse().forEach(function (x) {
        var s = x.scores || {};
        var avg = ((Number(s.clarity) + Number(s.evidence) + Number(s.solution) + Number(s.collaboration)) / 4);
        html += '<div class="mpv-ritem"><div class="mpv-qhead">' + icon("graduation-cap") + '<strong>Tim ' + esc(x.fromTeam || x.fromCode || "Lain") + '</strong><small>' + esc(x.byName || "Anggota") + ' · ' + esc(Core.formatDateTime(x.ts)) + '</small><span class="mpv-pill is-live">rata-rata ' + Core.fmt(avg, 1) + '/5</span></div>' +
          '<div class="mpv-rscores">' +
            '<span>Kejelasan <b>' + esc(String(s.clarity || "—")) + '</b></span>' +
            '<span>Bukti &amp; data <b>' + esc(String(s.evidence || "—")) + '</b></span>' +
            '<span>Solusi <b>' + esc(String(s.solution || "—")) + '</b></span>' +
            '<span>Kerja sama <b>' + esc(String(s.collaboration || "—")) + '</b></span>' +
          '</div>' +
          (x.comment ? '<p class="mpv-rcomment">“' + esc(x.comment) + '”</p>' : '') +
        '</div>';
      });
      html += '</div>';
      return html;
    });
  }

  /* ======================================================================
     BAGIAN 4 — PUSAT KOMUNIKASI (panel kanan)
     ====================================================================== */
  function canPinNow() {
    var me = currentMe();
    return !!(me && (me.role === "host" || me.labRole === "coordinator"));
  }
  function renderHands() {
    var r = S.room, me = currentMe();
    if (!r || !me) return;
    var hands = r.hands || [];
    var mine = hands.some(function (h) { return h.memberId === me.id; });
    var btn = document.getElementById("labHandBtn");
    if (btn) {
      btn.classList.toggle("is-raised", mine);
      btn.setAttribute("aria-pressed", mine ? "true" : "false");
      btn.title = mine ? "Turunkan tangan (selesai bicara)" : "Minta giliran bicara";
      var label = mine ? " Turunkan tangan" : " Angkat tangan";
      if (btn.getAttribute("data-label") !== label) { btn.innerHTML = icon("hand") + label; btn.setAttribute("data-label", label); fixIcons(btn); }
    }
    var canLower = canPinNow();
    region("labHands", [hands.map(function (h) { return [h.memberId, h.name, h.ts]; }), canLower, me.id], function () {
      if (!hands.length) return "";
      var html = '<div class="mpv-handlist"><div class="mpv-hand-title">' + icon("hand") + ' Antrean bicara <small>' + hands.length + ' anggota</small></div>';
      hands.forEach(function (h) {
        var self = h.memberId === me.id;
        html += '<div class="mpv-handitem' + (self ? " is-me" : "") + '">' + avatarHtml(h.name, "mpv-avatar-xs") +
          '<div><strong>' + esc(h.name) + (self ? " (Anda)" : "") + '</strong><small>' + icon("clock") + ' ' + esc(Core.formatTime(h.ts)) + '</small></div>' +
          (self || canLower ? '<button type="button" class="mpv-iconbtn" data-act="lower-hand" data-member="' + esc(h.memberId) + '" title="Turunkan tangan" aria-label="Turunkan tangan ' + esc(h.name) + '">' + icon("x") + '</button>' : '') +
        '</div>';
      });
      return html + '</div>';
    });
  }
  function renderPinned() {
    var r = S.room, me = currentMe();
    if (!r || !me) return;
    var ids = r.pinnedIds || [];
    var msgs = (r.chat || []).filter(function (c) { return ids.indexOf(c.id) >= 0; });
    var canPin = canPinNow();
    region("labPinned", [msgs.map(function (c) { return [c.id, c.text, c.fromName, c.topicId]; }), canPin], function () {
      if (!msgs.length) return "";
      var html = '<div class="mpv-pinlist"><div class="mpv-hand-title">' + icon("bell") + ' Pesan penting disematkan <small>' + msgs.length + '</small></div>';
      msgs.forEach(function (c) {
        var tn = (r.topics || []).find(function (t) { return t.id === c.topicId; });
        html += '<div class="mpv-pinitem">' + icon("bell") + '<div><div class="mpv-pin-top"><strong>' + esc(c.fromName) + '</strong><span class="mpv-pill is-local">' + esc(tn ? tn.name : "Umum") + '</span></div><p>' + esc(c.text) + '</p></div>' +
          (canPin ? '<button type="button" class="mpv-iconbtn" data-act="pin-msg" data-id="' + esc(c.id) + '" title="Lepas sematan" aria-label="Lepas sematan">' + icon("x") + '</button>' : '') + '</div>';
      });
      return html + '</div>';
    });
  }
  function activeTopicName() {
    var r = S.room;
    if (!r) return "";
    var t = (r.topics || []).find(function (x) { return x.id === S.activeTopic; });
    return t ? t.name : "Umum";
  }
  function updateTopicHint() {
    var el = document.getElementById("labTopicHint");
    if (el) {
      var t = "Topik aktif: " + activeTopicName();
      if (el.textContent !== t) el.textContent = t;
    }
    var input = document.getElementById("labChatInput");
    if (input) input.placeholder = "Tulis pesan di topik " + activeTopicName() + "…";
  }
  function renderTopics() {
    var r = S.room, me = currentMe();
    if (!r || !me) return;
    var topics = r.topics || [{ id: "umum", name: "Umum" }];
    if (!topics.some(function (t) { return t.id === S.activeTopic; })) S.activeTopic = "umum";
    var counts = {};
    (r.chat || []).forEach(function (c) { var k = c.topicId || "umum"; counts[k] = (counts[k] || 0) + 1; });
    var canManage = canPinNow();
    region("labTopics", [topics.map(function (t) { return [t.id, t.name, counts[t.id] || 0]; }), S.activeTopic, canManage, S.topicDraft || ""], function () {
      var html = '<div class="mpv-topicbar">';
      topics.forEach(function (t) {
        var on = t.id === S.activeTopic;
        html += '<span class="mpv-topicwrap' + (on ? " is-active" : "") + '"><button type="button" class="mpv-topicbtn' + (on ? " is-active" : "") + '" data-act="set-topic" data-topic="' + esc(t.id) + '" title="Buka diskusi topik ' + esc(t.name) + '">' + esc(t.name) + ' <em>' + (counts[t.id] || 0) + '</em></button>' +
          (canManage && t.id !== "umum" ? '<button type="button" class="mpv-topicx" data-act="remove-topic" data-topic="' + esc(t.id) + '" title="Hapus topik" aria-label="Hapus topik ' + esc(t.name) + '">' + icon("x") + '</button>' : '') + '</span>';
      });
      if (canManage) {
        html += '<span class="mpv-topicadd"><input id="labNewTopic" type="text" maxlength="28" placeholder="Topik baru…" value="' + esc(S.topicDraft || "") + '" aria-label="Nama topik baru"><button type="button" class="mpv-topicbtn is-add" data-act="add-topic" title="Tambah topik diskusi">' + icon("plus") + '</button></span>';
      }
      return html + '</div>';
    }, function () {
      var inp = document.getElementById("labNewTopic");
      if (inp && S.topicDraft && document.activeElement === document.body) {
        try { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) {}
      }
    });
    updateTopicHint();
  }
  function renderChatList() {
    var r = S.room, me = currentMe();
    if (!r || !me) return;
    var topics = r.topics || [{ id: "umum", name: "Umum" }];
    if (!topics.some(function (t) { return t.id === S.activeTopic; })) S.activeTopic = "umum";
    var all = r.chat || [];
    var msgs = all.filter(function (c) { return (c.topicId || "umum") === S.activeTopic; });
    var shown = msgs.slice(-80);
    var pinned = r.pinnedIds || [];
    var canPin = canPinNow();
    var canEv = Rooms.can(r, "evidence:discussion");
    var sig = [S.bodyGen, S.activeTopic, all.length, shown.map(function (c) { return c.id + (pinned.indexOf(c.id) >= 0 ? "*" : ""); }), me.id, canPin, canEv, msgs.length];
    region("labChatList", sig, function () {
      if (!shown.length) {
        return '<div class="mpv-chat-empty">' + icon("message-square") + '<strong>Belum ada pesan di topik ' + esc(activeTopicName()) + '</strong><span>Mulai diskusi: bagikan pengamatan, pertanyaan, atau usulan langkah berikutnya.</span></div>';
      }
      var html = "";
      var lastBy = null, lastTs = 0;
      shown.forEach(function (c) {
        var ts = new Date(c.ts || 0).getTime();
        var day = String(c.ts || "").slice(0, 10);
        if (lastTs && day !== String(lastTs).slice(0, 10)) html += '<div class="mpv-chat-day">' + esc(Core.formatDateTime(c.ts).split(",")[0]) + '</div>';
        var same = c.from === lastBy && (ts - lastTs) < 180000;
        lastBy = c.from; lastTs = ts;
        var role = LAB_ROLES[c.fromLabRole] || null;
        var isPinned = pinned.indexOf(c.id) >= 0;
        html += '<div class="mpv-msg' + (c.from === me.id ? " is-mine" : "") + (isPinned ? " is-pinned" : "") + (same ? " is-cont" : "") + '">';
        html += same ? '<span class="mpv-msg-avspace"></span>' : avatarHtml(c.fromName, "mpv-avatar-xs");
        html += '<div class="mpv-msg-body">';
        html += '<div class="mpv-msg-head"><strong>' + esc(c.fromName) + '</strong>' + (c.from === me.id ? '<small>(Anda)</small>' : '') +
          (role ? '<span class="mpv-msg-role role-' + role.key + '">' + esc(role.short) + '</span>' : '') +
          (c.fromRole === "host" ? '<span class="mpv-msg-role role-host">Host</span>' : '') +
          '<time>' + esc(Core.formatTime(c.ts)) + '</time>' + (isPinned ? '<span class="mpv-msg-pin" title="Disematkan">' + icon("bell") + '</span>' : '') + '</div>';
        html += '<p class="mpv-msg-text">' + esc(c.text) + '</p>';
        if (canPin || canEv) {
          html += '<div class="mpv-msg-actions">' +
            (canPin ? '<button type="button" class="mpv-msg-act" data-act="pin-msg" data-id="' + esc(c.id) + '" title="' + (isPinned ? "Lepas sematan" : "Sematkan sebagai pesan penting") + '">' + icon("bell") + (isPinned ? "Lepas" : "Sematkan") + '</button>' : '') +
            (canEv ? '<button type="button" class="mpv-msg-act" data-act="msg-to-evidence" data-id="' + esc(c.id) + '" title="Simpan pesan ini sebagai bukti catatan diskusi">' + icon("layers") + ' Jadikan bukti</button>' : '') +
            '</div>';
        }
        html += '</div></div>';
      });
      return html;
    }, function (el) {
      el.scrollTop = el.scrollHeight;
    });
  }
  function renderTyping() {
    var el = document.getElementById("labTyping");
    var r = S.room;
    if (!el || !r) return;
    var names = [];
    var now = Date.now();
    Object.keys(r.typing || {}).forEach(function (k) {
      if (k === Rooms.clientId()) return;
      var t = r.typing[k];
      if (t && now - (t.ts || 0) < 7000) names.push(t.name || "Anggota");
    });
    var t = "";
    if (names.length === 1) t = names[0] + " sedang mengetik…";
    else if (names.length === 2) t = names[0] + " dan " + names[1] + " sedang mengetik…";
    else if (names.length > 2) t = names.slice(0, 2).join(", ") + ", dan " + (names.length - 2) + " lainnya sedang mengetik…";
    if (el.textContent !== t) el.textContent = t;
    el.classList.toggle("is-on", !!t);
  }
  function renderComm(room) {
    if (!room) return;
    renderHands();
    renderPinned();
    renderTopics();
    renderChatList();
    renderTyping();
  }
  function setActiveTopic(id) {
    var r = S.room;
    if (!r) return;
    if (!(r.topics || []).some(function (t) { return t.id === id; })) id = "umum";
    S.activeTopic = id;
    try { localStorage.setItem("rf_mp_topic_" + r.code, id); } catch (e) {}
    renderTopics();
    renderChatList();
    S.lastActAt = Date.now();
  }
  function stopTypingSignal() {
    clearTimeout(S.typingStopTimer);
    if (S.typing && S.room && Rooms.member(S.room)) {
      S.typing = false;
      try { Rooms.setTyping(false); } catch (e) {}
    }
    S.typing = false;
  }
  function onChatInput(ev) {
    var input = ev.target;
    if (!input || input.id !== "labChatInput") return;
    S.lastActAt = Date.now();
    if (input.value.trim()) {
      if (!S.typing || Date.now() - S.typingAt > 2500) {
        S.typing = true; S.typingAt = Date.now();
        try { Rooms.setTyping(true); } catch (e) {}
      }
      clearTimeout(S.typingStopTimer);
      S.typingStopTimer = setTimeout(stopTypingSignal, 4200);
    } else {
      stopTypingSignal();
    }
  }
  function submitChat() {
    var input = document.getElementById("labChatInput");
    if (!input || !S.room) return;
    var text = input.value.trim();
    if (!text) { input.focus(); return; }
    stopTypingSignal();
    var res = Rooms.sendChat({ text: text, topicId: S.activeTopic });
    if (!res || !res.ok) { toast((res && res.error) || "Pesan gagal dikirim.", "error"); return; }
    input.value = "";
    S.lastActAt = Date.now();
    try { input.focus(); } catch (e) {}
  }

  /* ---------- Aktivitas & aksi ringkas ---------- */
  function markActivity(key) {
    if (!S.room || !S.entered) return;
    S.lastActAt = Date.now();
    try { Rooms.setActivity(key); } catch (e) {}
  }
  function tabActivityKey() {
    var r = S.room;
    if (!r || !r.mission) return "ready";
    if (S.tab === "papan") return "analyze";
    if (S.tab === "bukti" || S.tab === "solusi") return "analyze";
    if (S.tab === "konferensi") return "discuss";
    if (S.tab === "eksperimen") {
      var me = currentMe();
      return (r.params && r.params.running && me && Rooms.can(r, "run")) ? "experiment" : "observe";
    }
    return "ready";
  }
  function resultSummary(res, exp) {
    if (!res) return "";
    if (exp === "sound") return "f = " + Core.fmt(res.frequency, 0) + " Hz, λ = " + Core.fmt(res.wavelength, 3) + " m, T = " + Core.fmt(res.period, 5) + " s, medium " + res.mediumLabel + ", nada " + res.pitch.level + " (" + res.pitch.note + ")";
    if (exp === "interference") return "f₁ = " + Core.fmt(res.freq1, 1) + " Hz, f₂ = " + Core.fmt(res.freq2, 1) + " Hz, Δφ = " + Core.fmt(res.phaseDiff, 0) + "°, A resultan = " + Core.fmt(res.amplitudeResultant, 2) + ", pola " + res.superposition;
    return "f = " + Core.fmt(res.frequency, 1) + " Hz, A = " + Core.fmt(res.amplitude, 2) + " m, v = " + Core.fmt(res.speed, 1) + " m/s, λ = " + Core.fmt(res.wavelength, 2) + " m, T = " + Core.fmt(res.period, 4) + " s";
  }
  function doCaptureStage() {
    var r = S.room;
    if (!r || !r.mission) return;
    if (!S.sim || !S.sim.snapshot) { toast("Simulasi belum siap.", "error"); return; }
    var snap = null;
    try { snap = S.sim.snapshot(); } catch (e) { snap = null; }
    if (!snap || !snap.dataUrl) { toast("Gagal mengambil tangkapan layar eksperimen.", "error"); return; }
    var n = (r.evidence || []).filter(function (e) { return e.type === "image"; }).length + 1;
    var res = Core.computeResults(snap.params, snap.experiment);
    var add = Rooms.addEvidence({
      type: "image", title: "Dokumentasi eksperimen #" + n,
      content: "Tangkapan layar " + (EXPERIMENTS[snap.experiment] ? EXPERIMENTS[snap.experiment].label : "") + " — " + resultSummary(res, snap.experiment) + ".",
      data: { dataUrl: snap.dataUrl, width: snap.width, height: snap.height, name: "stage.jpg", params: snap.params }
    });
    if (!reportRes(add)) return;
    toast("Dokumentasi layar disimpan ke Pusat Bukti.", "ok");
  }
  function doCaptureGraph() {
    var r = S.room;
    if (!r || !r.mission) return;
    if (!Rooms.can(r, "evidence:graph")) { toast("Hanya Data Analyst (atau host) yang dapat menyimpan grafik sebagai bukti.", "error"); return; }
    if (!(r.trials || []).length) { toast("Belum ada percobaan untuk dibuat grafik.", "error"); return; }
    var url = Core.Chart.toDataURL(r, 880, 440);
    if (!url) { toast("Grafik gagal dibuat.", "error"); return; }
    var metric = Core.Chart.metricFor(r);
    var n = (r.evidence || []).filter(function (e) { return e.type === "graph"; }).length + 1;
    var add = Rooms.addEvidence({
      type: "graph", title: "Grafik " + metric.label + " (#" + n + ")",
      content: "Grafik " + metric.label + " dari " + r.trials.length + " percobaan" + (metric.target !== null && metric.target !== undefined ? ", garis target " + Core.fmt(metric.target, metric.target >= 100 ? 0 : 2) + " " + metric.unit : "") + ". Batang hijau menandai percobaan yang mencapai target.",
      data: { dataUrl: url, width: 880, height: 440, metric: metric.kind }
    });
    if (!reportRes(add)) return;
    toast("Grafik disimpan ke Pusat Bukti.", "ok");
  }

  /* ======================================================================
     BAGIAN 5 — DISPATCHER: perubahan ruangan & event DOM
     ====================================================================== */
  function onRoomChanged(room, type) {
    if (!S.entered || !room || room.code !== S.code) return;
    var prev = S.lastPhase;
    S.room = room;
    var phaseChanged = prev !== null && prev !== room.phase;
    S.lastPhase = room.phase;
    renderHeader();
    renderSyncBar();
    renderStepper();
    renderLeft();
    updateStage(room);
    if (phaseChanged) {
      var nt = defaultTabForPhase(room.phase);
      if (nt !== S.tab) S.tab = nt;
      S.bodySig = "";
      if (type !== "enter") {
        var pi = Core.phaseInfo(room.phase);
        toast("Tahap baru: " + pi.label + " — " + pi.desc, "info");
      }
    }
    renderTabBar();
    renderTabBody();
    renderComm(room);
    if (phaseChanged) setTimeout(function () { markActivity(tabActivityKey()); }, 0);
  }
  function handleRoomsEvent(ev) {
    if (!ev) return;
    if (ev.type === "status") { renderSyncBar(); return; }
    if (!S.entered || !S.code) return;
    if (ev.code === null || ev.code === undefined) {
      var cur = Rooms.get(S.code);
      if (cur) onRoomChanged(cur, "sync");
      return;
    }
    if (ev.code !== S.code || !ev.room) return;
    if (ev.type === "room-created") return;
    onRoomChanged(ev.room, ev.type);
  }
  function switchTabFromClick(tab) {
    if (!tab || !S.room) return;
    if (tab === S.tab) return;
    if (S.tab === "solusi" && S.solTimer) saveSolution(true);
    if (S.paramFlushTimer) flushParams();
    setActiveTab(tab);
    markActivity(tabActivityKey());
  }
  function leaveCurrentRoom() {
    if (!confirm("Keluar dari ruangan ini? Anda dapat bergabung kembali memakai kode ruangan.")) return;
    if (S.solTimer) { clearTimeout(S.solTimer); S.solTimer = null; }
    stopTypingSignal();
    S.entered = false;
    try { Rooms.leaveRoom(false); } catch (e) {}
    S.code = null; S.room = null; S.lastPhase = null; S.bodySig = ""; S.sigs = {}; S.pendingParams = {};
    closeBoard();
    if (S.sim) { try { S.sim.destroy(); } catch (e2) {} S.sim = null; }
    answerDrafts = {};
    showRoomGate("choose");
    toast("Anda keluar dari ruangan.", "info");
  }
  function publishSolution() {
    var r = S.room;
    if (!r || !r.mission) return;
    if (S.solTimer) { clearTimeout(S.solTimer); S.solTimer = null; }
    var patch = solutionDraft(true);
    var res = Rooms.publishSolution(patch);
    if (!res || !res.ok) {
      renderSolutionCheck();
      renderSolEvidence();
      syncSolutionForm(false);
      toast((res && res.error) || "Solusi belum lengkap untuk dipublikasikan.", "error");
      return;
    }
    toast("Solusi dipublikasikan. Sesi konferensi ilmiah dibuka.", "ok");
  }
  function saveMsgAsEvidence(id) {
    var r = S.room;
    if (!r) return;
    if (!Rooms.can(r, "evidence:discussion")) { toast("Hanya Research Coordinator (atau host) yang dapat menambahkan bukti catatan diskusi.", "error"); return; }
    var msg = (r.chat || []).find(function (c) { return c.id === id; });
    if (!msg) return;
    var topic = (r.topics || []).find(function (t) { return t.id === (msg.topicId || "umum"); });
    var topicName = topic ? topic.name : "Umum";
    var res = Rooms.addEvidence({
      type: "discussion",
      title: "Catatan diskusi — " + (msg.fromName || "Anggota") + " (" + topicName + ")",
      content: (msg.fromName || "Anggota") + ': "' + String(msg.text || "") + '" — topik ' + topicName + ", " + Core.formatDateTime(msg.ts) + ".",
      data: { chatId: msg.id, from: msg.from, fromName: msg.fromName, ts: msg.ts, topic: topicName }
    });
    if (reportRes(res)) toast("Pesan diskusi disimpan sebagai bukti.", "ok");
  }
  function changeName() {
    var me = currentMe();
    if (!me) return;
    var name = window.prompt("Nama baru Anda di ruangan ini:", me.name);
    if (name === null) return;
    name = String(name).trim().slice(0, 40);
    if (!name || name === me.name) return;
    var res = Rooms.updateHostName(name);
    if (reportRes(res)) toast("Nama diperbarui menjadi " + name + ".", "ok");
  }

  /* ---------- Klik (delegasi pada #mpRoot) ---------- */
  function onRootClick(ev) {
    var root = document.getElementById("mpRoot");
    if (!root) return;
    var t = ev.target && ev.target.closest ? ev.target.closest("[data-act]") : null;
    if (!t || !root.contains(t)) return;
    var act = t.getAttribute("data-act");
    var r = S.room;
    switch (act) {
      case "gate-mode": showRoomGate(t.getAttribute("data-mode") || "choose"); return;
      case "copy-code": copyText(r ? r.code : (S.code || "")); toast("Kode ruangan disalin: " + (r ? r.code : S.code), "ok"); return;
      case "copy-invite": if (r) { copyText(inviteLink(r.code)); toast("Tautan undangan disalin.", "ok"); } return;
      case "leave": leaveCurrentRoom(); return;
      case "open-tab": switchTabFromClick(t.getAttribute("data-tab")); return;
      case "next-phase":
        if (!r) return;
        var next = PHASES[Core.phaseIndex(r.phase) + 1];
        if (next) reportRes(Rooms.setPhase(next.key));
        return;
      case "goto-phase": { var target = t.getAttribute("data-phase"); if (target) reportRes(Rooms.setPhase(target)); return; }
      case "finish-mission":
        if (!confirm("Selesaikan misi sekarang? Skor, badge, dan laporan tim akan difinalkan dari data saat ini.")) return;
        if (reportRes(Rooms.completeMission())) toast("Misi selesai! Lihat capaian tim dan unduh laporan PDF.", "ok");
        return;
      case "new-mission":
        if (!confirm("Mulai sesi misi baru? Misi saat ini akan diarsipkan ke Riwayat Misi.")) return;
        if (reportRes(Rooms.startNewMission())) { answerDrafts = {}; toast("Sesi misi baru dimulai. Tukar peran di Lobby bila perlu.", "ok"); }
        return;
      case "pick-mission": {
        var sel = document.getElementById("labPickMission");
        if (!sel || !sel.value) return;
        var pm = Rooms.setMission(sel.value);
        if (reportRes(pm)) toast("Kasus dipilih. Baca briefing bersama tim.", "ok");
        return;
      }
      case "rotate-roles": if (reportRes(Rooms.rotateRoles())) toast("Peran anggota diputar untuk misi berikutnya.", "ok"); return;
      case "run-toggle":
        if (!r) return;
        if (S.paramFlushTimer) flushParams();
        reportRes(Rooms.setRunning(!(r.params && r.params.running)));
        return;
      case "lock-toggle": reportRes(Rooms.toggleLock()); return;
      case "delete-trial": reportRes(Rooms.deleteTrial(t.getAttribute("data-trial"))); return;
      case "capture-stage": doCaptureStage(); return;
      case "capture-graph": doCaptureGraph(); return;
      case "play-pitch":
        if (S.sim) {
          var okp = S.sim.playPitch();
          if (okp) toast("Memutar nada sesuai frekuensi saat ini.", "info");
          else toast("Browser tidak mendukung pemutaran audio.", "error");
        }
        return;
      case "set-medium": queueParams({ medium: t.getAttribute("data-medium") }); return;
      case "set-phase": queueParams({ phaseDiff: Number(t.getAttribute("data-value")) }); return;
      case "board-tool":
        S.boardTool = t.getAttribute("data-tool") || "pen";
        if (S.board) S.board.setTool(S.boardTool);
        updateBoardButtons();
        return;
      case "board-color":
        S.boardColor = t.getAttribute("data-color") || "cyan";
        if (S.board) S.board.setColor(S.boardColor);
        updateBoardButtons();
        return;
      case "board-undo": if (S.board) { S.board.undo(); updateBoardButtons(); updateBoardInfo(); } return;
      case "board-redo": if (S.board) { S.board.redo(); updateBoardButtons(); updateBoardInfo(); } return;
      case "board-clear":
        if (!confirm("Bersihkan seluruh papan penelitian? Tindakan ini tersinkron ke semua anggota tim.")) return;
        if (S.board) { S.board.clear(); updateBoardInfo(); }
        return;
      case "board-insert": {
        if (!S.board) { toast("Papan belum siap. Buka tab Papan terlebih dahulu.", "error"); return; }
        var ins = S.board.insertText(t.getAttribute("data-text") || "", t.getAttribute("data-style") || "note");
        if (ins && ins.ok === false) toast(ins.error || "Gagal menyisipkan teks.", "error");
        return;
      }
      case "calc-fill": fillCalculation(); return;
      case "table-fill": fillTableEvidence(); return;
      case "delete-evidence": {
        var evId = t.getAttribute("data-id");
        if (!evId) return;
        if (!confirm("Hapus bukti ini dari Pusat Bukti? Jika bukti dipilih untuk solusi, pilihan itu ikut dihapus.")) return;
        reportRes(Rooms.removeEvidence(evId));
        return;
      }
      case "sol-save": if (saveSolution(false)) toast("Draf solusi disimpan.", "ok"); return;
      case "sol-publish": publishSolution(); return;
      case "pin-msg": reportRes(Rooms.togglePin(t.getAttribute("data-id"))); return;
      case "set-topic": setActiveTopic(t.getAttribute("data-topic")); return;
      case "add-topic": {
        var inp = document.getElementById("labNewTopic");
        var name = (inp ? inp.value : (S.topicDraft || "")).trim();
        if (!name) { toast("Tulis nama topik terlebih dahulu.", "error"); return; }
        var tr = Rooms.addTopic(name);
        if (!reportRes(tr)) return;
        S.topicDraft = "";
        if (tr.topic) setActiveTopic(tr.topic.id);
        return;
      }
      case "remove-topic": {
        var tid = t.getAttribute("data-topic");
        if (!tid || tid === "umum") return;
        if (!confirm("Hapus topik diskusi ini? Pesan di dalamnya dipindahkan ke topik Umum.")) return;
        if (reportRes(Rooms.removeTopic(tid)) && S.activeTopic === tid) setActiveTopic("umum");
        return;
      }
      case "raise-hand": reportRes(Rooms.raiseHand()); return;
      case "lower-hand": reportRes(Rooms.lowerHand(t.getAttribute("data-member"))); return;
      case "msg-to-evidence": saveMsgAsEvidence(t.getAttribute("data-id")); return;
      case "change-name": changeName(); return;
      case "refresh-sync": try { Rooms.syncRooms(); } catch (e) {} toast("Data ruangan dimuat ulang.", "info"); return;
      default: return;
    }
  }

  /* ---------- Perubahan nilai (select, file type, checkbox) ---------- */
  function onRootChange(ev) {
    var t = ev.target;
    if (!t || !t.matches) return;
    if (t.matches('[data-act="set-role"]')) {
      var res = Rooms.setRole(t.getAttribute("data-member"), t.value);
      if (!reportRes(res)) renderLeft();
      return;
    }
    if (t.id === "labEvType") { setEvidenceFormType(t.value, false); return; }
    if (t.matches("input[data-ev-id]")) {
      var lab = t.closest ? t.closest(".mpv-evcheck") : null;
      if (lab) lab.classList.toggle("is-on", !!t.checked);
      saveSolution(true);
      return;
    }
  }
  function onRootInput(ev) {
    var t = ev.target;
    if (!t) return;
    if (t.matches && t.matches("[data-param]")) {
      var key = t.getAttribute("data-param");
      var val = Number(t.value);
      if (!isFinite(val)) return;
      var patch = {}; patch[key] = val;
      queueParams(patch);
      return;
    }
    if (t.id === "labChatInput") { onChatInput(ev); return; }
    if (t.id === "labSolAnswer" || t.id === "labSolExplanation" || t.id === "labSolConclusion") {
      if (S.solTimer) clearTimeout(S.solTimer);
      updateSolDirtyNote("saving");
      S.solTimer = setTimeout(function () { S.solTimer = null; saveSolution(true); }, 650);
      return;
    }
    if (t.id === "labNewTopic") { S.topicDraft = t.value; return; }
    if (t.matches && t.matches('textarea[data-field="answer"]')) {
      var form = t.closest ? t.closest("form[data-id]") : null;
      if (form) answerDrafts[form.getAttribute("data-id")] = t.value;
      return;
    }
  }
  function onRootFocusIn(ev) {
    var t = ev.target;
    if (t && t.matches && t.matches("[data-team-select]")) fillTeamSelect(t);
  }

  /* ---------- Form: gate, kustom, prediksi, trial, bukti, chat, konferensi ---------- */
  function submitGateCreate() {
    var err = document.getElementById("mpvGateError");
    if (err) err.textContent = "";
    var hostName = String(((document.getElementById("mpvGateHostName") || {}).value) || "").trim();
    var roomName = String(((document.getElementById("mpvGateRoomName") || {}).value) || "").trim();
    var maxMembers = parseInt(((document.getElementById("mpvGateMax") || {}).value), 10) || 6;
    var missionId = ((document.getElementById("mpvGateMission") || {}).value) || null;
    if (!hostName) {
      if (err) err.textContent = "Nama host wajib diisi.";
      toast("Nama host wajib diisi.", "error");
      var hn = document.getElementById("mpvGateHostName"); if (hn) hn.focus();
      return;
    }
    var res = Rooms.createRoom({ roomName: roomName, hostName: hostName, maxMembers: maxMembers, missionId: missionId });
    if (!res || !res.ok) {
      var msg = (res && res.error) || "Gagal membuat ruangan.";
      if (err) err.textContent = msg;
      toast(msg, "error");
      return;
    }
    enterRoom(res.code);
  }
  function submitGateJoin(form) {
    var err = document.getElementById("mpvGateError");
    if (err) err.textContent = "";
    var name = String(((document.getElementById("mpvGateJoinName") || {}).value) || "").trim();
    var code = String(((document.getElementById("mpvGateJoinCode") || {}).value) || "").trim().toUpperCase();
    if (!code) { if (err) err.textContent = "Kode ruangan wajib diisi."; return; }
    if (!name) { if (err) err.textContent = "Nama peserta wajib diisi."; return; }
    var btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;
    Rooms.joinRoom(code, name).then(function (res) {
      if (btn) btn.disabled = false;
      if (!res || !res.ok) {
        var msg = (res && res.error) || "Gagal bergabung ke ruangan.";
        if (err) err.textContent = msg;
        toast(msg, "error");
        return;
      }
      enterRoom(res.code);
    });
  }
  function fieldVal(id) {
    var el = document.getElementById(id);
    return el ? String(el.value || "").trim() : "";
  }
  function submitCustom() {
    if (!S.room) return;
    var title = fieldVal("cfTitle"), story = fieldVal("cfStory"), phenomenon = fieldVal("cfPhenomenon");
    var question = fieldVal("cfQuestion"), clues = fieldVal("cfClues"), goals = fieldVal("cfGoals");
    var exp = fieldVal("cfExp") || "transversal", level = fieldVal("cfLevel") || "Intermediate";
    var targetKind = fieldVal("cfTargetKind") || "wavelength";
    var targetValue = parseFloat(fieldVal("cfTargetValue"));
    var tolerance = parseFloat(fieldVal("cfTolerance"));
    var trials = parseInt(fieldVal("cfTrials"), 10);
    var keepSpeed = parseFloat(fieldVal("cfKeepSpeed"));
    var missing = [];
    if (!title) missing.push("judul kasus");
    if (!story) missing.push("cerita fenomena");
    if (!phenomenon) missing.push("fenomena fisika");
    if (!question) missing.push("pertanyaan utama");
    if (!clues) missing.push("petunjuk awal");
    if (!goals) missing.push("tujuan penelitian");
    if (!isFinite(targetValue)) missing.push("nilai target");
    if (missing.length) { toast("Lengkapi dulu: " + missing.join(", ") + ".", "error"); return; }
    if (!isFinite(tolerance) || tolerance < 0) tolerance = 0.1;
    if (!isFinite(trials)) trials = 3;
    var mission = Core.createCustomMission({
      title: title, level: level, experiment: exp, story: story, phenomenon: phenomenon,
      question: question, clues: clues, goals: goals, targetKind: targetKind,
      targetValue: targetValue, targetTolerance: tolerance, requiredTrials: trials,
      keepSpeed: isFinite(keepSpeed) ? keepSpeed : null
    });
    var res = Rooms.setMission(mission);
    if (!reportRes(res)) return;
    toast('Kasus kustom "' + mission.title + '" dibuat dan dipilih.', "ok");
  }
  function submitPred() {
    var r = S.room;
    if (!r) return;
    var txtEl = document.getElementById("labPredText"), valEl = document.getElementById("labPredValue");
    var text = txtEl ? txtEl.value.trim() : "";
    var raw = valEl ? valEl.value.trim() : "";
    if (text.length < 5) { toast("Tuliskan prediksi minimal 5 karakter.", "error"); if (txtEl) txtEl.focus(); return; }
    var res = Rooms.addPrediction({ text: text, value: raw === "" ? null : raw });
    if (!reportRes(res)) return;
    toast("Prediksi tersimpan sebagai hipotesis awal tim.", "ok");
  }
  function submitTrial() {
    var r = S.room;
    if (!r) return;
    if (S.paramFlushTimer) flushParams();
    var noteEl = document.getElementById("labTrialNote");
    var note = noteEl ? noteEl.value.trim() : "";
    var res = Rooms.recordTrial(note);
    if (!res || !res.ok) { toast((res && res.error) || "Gagal mencatat percobaan.", "error"); return; }
    if (noteEl) noteEl.value = "";
    var ev = res.evaluation, tr = res.trial;
    var msg = "Percobaan #" + tr.seq + " tercatat: λ = " + Core.fmt(tr.results.wavelength, 2) + " m, T = " + Core.fmt(tr.results.period, 3) + " s.";
    if (ev && ev.achieved) msg += " Target tercapai!";
    else if (ev && ev.actual !== null && ev.reqOk === false) msg += " Syarat parameter belum terpenuhi.";
    toast(msg, ev && ev.achieved ? "ok" : "info");
  }
  function submitEvidence() {
    var r = S.room;
    if (!r) return;
    var typeEl = document.getElementById("labEvType");
    var type = typeEl ? typeEl.value : "observation";
    var titleEl = document.getElementById("labEvTitle"), contentEl = document.getElementById("labEvContent");
    var title = titleEl ? titleEl.value.trim() : "";
    var content = contentEl ? contentEl.value.trim() : "";
    if (!EVIDENCE_TYPES[type]) { toast("Jenis bukti tidak dikenal.", "error"); return; }
    if (!Rooms.can(r, "evidence:" + type)) {
      toast("Peran Anda belum dapat menambahkan bukti jenis ini. Dibutuhkan: " + Core.evidenceRoleHint(type) + ".", "error");
      return;
    }
    var payload = { type: type, title: title };
    if (type === "image") {
      if (evState.compressing) { toast("Gambar masih diproses, tunggu sebentar.", "info"); return; }
      if (!evState.image) { toast("Pilih berkas gambar terlebih dahulu.", "error"); return; }
      payload.data = evState.image;
      payload.title = title || "Dokumentasi eksperimen";
    } else {
      if (!content) { toast("Isi bukti tidak boleh kosong.", "error"); if (contentEl) contentEl.focus(); return; }
      payload.content = content;
    }
    var res = Rooms.addEvidence(payload);
    if (!reportRes(res)) return;
    if (titleEl) titleEl.value = "";
    if (contentEl) contentEl.value = "";
    var fileEl = document.getElementById("labEvFile"); if (fileEl) fileEl.value = "";
    var prev = document.getElementById("labEvPreview"); if (prev) prev.innerHTML = "";
    var note = document.getElementById("labEvImageNote");
    if (note && type === "image") note.textContent = "Gambar tersimpan. Pilih gambar lain untuk menambah dokumentasi berikutnya.";
    evState.image = null;
    toast("Bukti " + EVIDENCE_TYPES[type].label.toLowerCase() + " ditambahkan ke Pusat Bukti.", "ok");
  }
  function submitAsk(form) {
    var target = String(((document.getElementById("labAskTarget") || {}).value) || "");
    var ta = document.getElementById("labAskText");
    var text = ta ? ta.value.trim() : "";
    if (!target) { toast("Belum ada tim lain di tahap konferensi untuk ditanya.", "error"); return; }
    if (text.length < 5) { toast("Pertanyaan minimal 5 karakter.", "error"); if (ta) ta.focus(); return; }
    if (S.askBusy) return;
    S.askBusy = true;
    var btn = form.querySelector('button[type="submit"]'); if (btn) btn.disabled = true;
    Rooms.addQuestion(target, text).then(function (res) {
      S.askBusy = false; if (btn) btn.disabled = false;
      if (!res || !res.ok) { toast((res && res.error) || "Gagal mengirim pertanyaan.", "error"); return; }
      if (ta) ta.value = "";
      toast("Pertanyaan terkirim ke tim tujuan.", "ok");
    });
  }
  function submitReview(form) {
    var target = String(((document.getElementById("labReviewTarget") || {}).value) || "");
    if (!target) { toast("Belum ada tim lain di tahap konferensi untuk dinilai.", "error"); return; }
    if (S.reviewBusy) return;
    S.reviewBusy = true;
    var btn = form.querySelector('button[type="submit"]'); if (btn) btn.disabled = true;
    var payload = {
      scores: {
        clarity: fieldVal("labRevClarity") || "3", evidence: fieldVal("labRevEvidence") || "3",
        solution: fieldVal("labRevSolution") || "3", collaboration: fieldVal("labRevCollaboration") || "3"
      },
      comment: fieldVal("labReviewComment")
    };
    Rooms.addPeerReview(target, payload).then(function (res) {
      S.reviewBusy = false; if (btn) btn.disabled = false;
      if (!res || !res.ok) { toast((res && res.error) || "Gagal mengirim penilaian.", "error"); return; }
      var c = document.getElementById("labReviewComment"); if (c) c.value = "";
      toast("Penilaian terkirim ke tim tujuan.", "ok");
    });
  }
  function submitAnswer(form) {
    var qid = form.getAttribute("data-id");
    var ta = form.querySelector('textarea[data-field="answer"]');
    var text = ta ? ta.value.trim() : "";
    if (text.length < 2) { toast("Jawaban tidak boleh kosong.", "error"); if (ta) ta.focus(); return; }
    var res = Rooms.answerQuestion(qid, text);
    if (!res || !res.ok) { toast((res && res.error) || "Gagal mengirim jawaban.", "error"); return; }
    delete answerDrafts[qid];
    toast("Jawaban terkirim.", "ok");
  }
  function onRootSubmit(ev) {
    var form = ev.target && ev.target.closest ? ev.target.closest("form[data-form]") : null;
    if (!form) return;
    ev.preventDefault();
    var kind = form.getAttribute("data-form");
    if (kind === "gate-create") submitGateCreate();
    else if (kind === "gate-join") submitGateJoin(form);
    else if (kind === "custom") submitCustom();
    else if (kind === "pred") submitPred();
    else if (kind === "trial") submitTrial();
    else if (kind === "evidence") submitEvidence();
    else if (kind === "chat") submitChat();
    else if (kind === "ask") submitAsk(form);
    else if (kind === "review") submitReview(form);
    else if (kind === "answer") submitAnswer(form);
  }

  /* ======================================================================
     BAGIAN 6 — LAPORAN HASIL (results.html) + EKSPOR PDF
     ====================================================================== */
  var RES = { code: null, room: null, sig: "", pdfBusy: false, missing: "" };
  function resultsMissingHtml(msg) {
    return '<div class="mpv"><div class="mpv-gate-wrap"><div class="mpv-gate"><div class="mpv-gate-head"><span class="mpv-eyebrow">' + icon("alert-triangle") + ' Laporan tidak ditemukan</span><h2>Data ruangan tidak tersedia</h2><p>' + esc(msg || "Ruangan belum ada di perangkat ini.") + '</p></div><div class="mpv-gate-choose"><a class="mpv-btn mpv-btn-primary" href="physics-multiplayer-lab.html">' + icon("arrow-left") + ' Kembali ke Physics Multiplayer Lab</a></div></div></div></div>';
  }
  function bootResultsPage() {
    var root = document.getElementById("mpRoot");
    if (!root) return;
    var q = Core.getQueryParams();
    var code = String(q.code || "").trim().toUpperCase();
    if (!code) { root.innerHTML = resultsMissingHtml("Tautan laporan tidak menyertakan kode ruangan."); fixIcons(root); return; }
    RES.code = code;
    root.addEventListener("click", onResultsClick);
    Rooms.on("rooms", function (ev) {
      if (!ev || ev.type === "status") return;
      if (ev.code === code || ev.code === null) renderResultsFor(code);
    });
    try { Rooms.syncRooms(); } catch (e) {}
    renderResultsFor(code);
  }
  function renderResultsFor(code) {
    var root = document.getElementById("mpRoot");
    if (!root) return;
    var room = Rooms.get(code);
    if (!room) {
      var msg = "Ruangan " + code + " tidak ditemukan di penyimpanan browser ini. Pada mode lokal (tanpa Supabase), data ruangan hanya tersedia di browser yang sama dengan pembuat ruangan.";
      if (RES.missing === msg) return;
      RES.missing = msg; RES.room = null; RES.sig = "";
      root.innerHTML = resultsMissingHtml(msg);
      fixIcons(root);
      return;
    }
    RES.missing = "";
    RES.room = room;
    var sig = [room.rev, room.updatedAt].join("|");
    if (RES.sig === sig && document.getElementById("resReport")) return;
    RES.sig = sig;
    root.innerHTML = '<div class="mpv mpv-results" id="resReport">' + resultsHeadHtml(room) +
      '<div id="resBody">' + resultsBodyHtml(room) + '</div>' + resultsFootHtml(room) + '</div>';
    fixIcons(root);
    var c = document.getElementById("resChart");
    if (c) { try { Core.Chart.render(c, room); } catch (e) {} }
  }
  function resultsHeadHtml(room) {
    var m = room.mission;
    var mode = Rooms.mode() === "supabase" ? "Sinkron realtime Supabase" : "Mode lokal (browser ini)";
    return '<div class="mpv-res-head"><div class="mpv-res-headmain">' +
      '<span class="mpv-eyebrow">' + icon("file-text") + ' Laporan Penelitian Ilmiah · Physics Multiplayer Lab 2.0</span>' +
      '<h2>' + esc(room.name) + '</h2>' +
      '<p>' + (m ? esc(m.title) + ' ' + levelBadge(m.level) : '<span class="mpv-muted">Belum ada kasus misteri yang dipilih</span>') + '</p>' +
      '<div class="mpv-res-meta">' +
        '<span class="mpv-pill">' + icon("key-round") + esc(room.code) + '</span>' +
        '<span class="mpv-pill">' + icon("user") + 'Host: ' + esc(room.host) + '</span>' +
        '<span class="mpv-pill">' + icon("compass") + esc(Core.phaseInfo(room.phase).label) + '</span>' +
        '<span class="mpv-pill">' + icon("users") + (room.members || []).length + ' anggota</span>' +
        '<span class="mpv-pill is-local">' + icon("info") + esc(mode) + '</span>' +
      '</div></div>' +
      '<div class="mpv-res-actions">' +
        '<a class="mpv-btn mpv-btn-ghost" href="room.html?code=' + encodeURIComponent(room.code) + '">' + icon("arrow-left") + ' Kembali ke Ruang</a>' +
        '<button type="button" class="mpv-btn mpv-btn-primary" data-act="export-pdf" id="btnExportPdf">' + icon("file-text") + ' Unduh Laporan PDF</button>' +
      '</div></div>';
  }
  function resultsFootHtml(room) {
    var mode = Rooms.mode() === "supabase" ? "Supabase Realtime" : "lokal (localStorage + BroadcastChannel)";
    return '<p class="mpv-res-foot">' + icon("info") + ' Laporan dibuat otomatis oleh Ruang Fisika — Physics Multiplayer Lab 2.0 pada ' + esc(Core.formatDateTime(Core.nowISO())) + '. Semua data berasal dari aktivitas nyata tim di ruangan ' + esc(room.code) + ' (mode sinkronisasi: ' + esc(mode) + ').</p>';
  }
  function resSec(iconName, title, inner, extraCls) {
    return '<section class="mpv-res-sec' + (extraCls ? " " + extraCls : "") + '"><h3><span class="mpv-res-ic">' + icon(iconName) + '</span>' + esc(title) + '</h3>' + inner + '</section>';
  }
  function resKv(items) {
    return '<div class="mpv-res-kv">' + items.map(function (it) {
      return '<div><small>' + esc(it[0]) + '</small><strong>' + (it[2] ? it[1] : esc(it[1])) + '</strong></div>';
    }).join("") + '</div>';
  }
  function resultsTrialsTable(r) {
    var trials = r.trials || [];
    if (!trials.length) return '<p class="mpv-muted">Belum ada percobaan tercatat.</p>';
    var exp = r.experiment, hasTarget = !!(r.mission && r.mission.target);
    var head = "<tr><th>#</th>";
    if (exp === "interference") head += "<th>f₁ / f₂ (Hz)</th><th>A₁ / A₂</th><th>Δφ (°)</th><th>A resultan</th>";
    else if (exp === "sound") head += "<th>Medium</th><th>f (Hz)</th><th>A</th><th>Nada</th>";
    else head += "<th>f (Hz)</th><th>A (m)</th><th>v (m/s)</th>";
    head += "<th>λ (m)</th><th>T (s)</th>" + (hasTarget ? "<th>Ketercapaian target</th>" : "") + "<th>Catatan</th><th>Pencatat</th></tr>";
    var rows = "";
    trials.forEach(function (t, i) {
      var res = t.results || {}, p = t.params || {};
      var ev = hasTarget ? Core.evaluateTrial(r.mission, t) : null;
      rows += '<tr class="' + (ev && ev.achieved ? "is-hit" : "") + '"><td><b>#' + (i + 1) + '</b></td>';
      if (exp === "interference") rows += '<td>' + Core.fmt(res.freq1, 1) + " / " + Core.fmt(res.freq2, 1) + '</td><td>' + Core.fmt(res.amp1, 2) + " / " + Core.fmt(res.amp2, 2) + '</td><td>' + Core.fmt(res.phaseDiff, 0) + '</td><td>' + Core.fmt(res.amplitudeResultant, 2) + '</td>';
      else if (exp === "sound") rows += '<td>' + esc(res.mediumLabel || (MEDIA[p.medium] ? MEDIA[p.medium].label : "—")) + '</td><td>' + Core.fmt(res.frequency, 0) + '</td><td>' + Core.fmt(res.amplitude, 2) + '</td><td>' + esc(res.pitch ? res.pitch.level + " (" + res.pitch.note + ")" : "—") + '</td>';
      else rows += '<td>' + Core.fmt(res.frequency, 1) + '</td><td>' + Core.fmt(res.amplitude, 2) + '</td><td>' + Core.fmt(res.speed, 1) + '</td>';
      rows += '<td>' + Core.fmt(res.wavelength, 2) + '</td><td>' + Core.fmt(res.period, 3) + '</td>';
      if (hasTarget) {
        if (ev && ev.actual !== null && ev.actual !== undefined && isFinite(ev.actual)) {
          rows += '<td>' + (ev.achieved ? '<span class="mpv-pill is-live">' + icon("check") + ' mencapai target</span>' : '<span class="mpv-pill is-warn">' + icon("x") + ' selisih ' + Core.fmt(ev.diff, Math.max(2, decFor(r.mission.target.kind, ev.actual) + 1)) + '</span>') +
            (ev.reqOk ? '' : '<small class="mpv-reqfail">syarat parameter belum terpenuhi</small>') + '</td>';
        } else rows += '<td>—</td>';
      }
      rows += '<td class="mpv-note-cell">' + (t.note ? esc(t.note) : '<small class="mpv-muted">—</small>') + '</td><td><small>' + esc(t.byName || "—") + '</small></td></tr>';
    });
    return '<div class="mpv-table-wrap"><table class="mpv-table mpv-trial-table"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>';
  }
  function resultsBodyHtml(room) {
    var m = room.mission;
    var html = "";
    /* 1. Identitas tim */
    html += resSec("users", "1. Identitas Tim", resKv([
      ["Nama tim / ruangan", room.name], ["Kode ruangan", room.code], ["Host", room.host],
      ["Tahap misi saat ini", Core.phaseInfo(room.phase).label],
      ["Waktu ruangan dibuat", Core.formatDateTime(room.createdAt)],
      ["Waktu laporan dicetak", Core.formatDateTime(Core.nowISO())],
      ["Mode sinkronisasi", Rooms.mode() === "supabase" ? "Supabase Realtime" : "Lokal (localStorage + BroadcastChannel)"],
      ["Jumlah anggota", String((room.members || []).length) + " anggota"]
    ]));

    /* 2. Anggota & peran */
    var stats = {};
    Core.contributionStats(room).forEach(function (s) { stats[s.id] = s; });
    var mrows = "";
    (room.members || []).forEach(function (mm) {
      var s = stats[mm.id] || { predictions: 0, trials: 0, evidence: 0, messages: 0, board: 0, total: 0 };
      var rl = LAB_ROLES[mm.labRole] || LAB_ROLES.operator;
      mrows += '<tr><td><strong>' + esc(mm.name) + '</strong></td><td>' + (mm.role === "host" ? "Host" : "Anggota") + '</td><td>' + esc(rl.label) + '</td><td>' + (Rooms.isOnline(mm) ? '<span class="mpv-pill is-live">online</span>' : '<span class="mpv-pill is-idle">offline</span>') + '</td>' +
        '<td>' + s.predictions + '</td><td>' + s.trials + '</td><td>' + s.evidence + '</td><td>' + s.messages + '</td><td>' + s.board + '</td><td><b>' + s.total + '</b></td></tr>';
    });
    html += resSec("users", "2. Anggota Tim, Peran & Kontribusi", '<div class="mpv-table-wrap"><table class="mpv-table"><thead><tr><th>Nama</th><th>Status</th><th>Peran laboratorium</th><th>Kehadiran</th><th>Prediksi</th><th>Percobaan</th><th>Bukti</th><th>Pesan</th><th>Papan</th><th>Skor kontribusi</th></tr></thead><tbody>' + mrows + '</tbody></table></div><p class="mpv-muted">Skor kontribusi adalah indikator partisipasi (bobot: percobaan 20, bukti 20, prediksi 10, pesan 5, item papan 5) — bukan nilai akademik dan tidak memakai kecepatan.</p>');

    if (!m) {
      html += resSec("compass", "3. Kasus Misteri", '<p class="mpv-muted">Belum ada kasus misteri yang dipilih di ruangan ini. Laporan lengkap tersedia setelah host memilih kasus dan tim menjalankan penelitian.</p>');
      /* Diskusi & pesan tetap ditampilkan */
      html += resultsDiscussionHtml(room);
      html += resultsHistoryHtml(room);
      return html;
    }
    /* 3. Kasus */
    html += resSec("compass", "3. Judul & Deskripsi Kasus Misteri",
      '<div class="mpv-res-casehead"><h4>' + esc(m.title) + '</h4>' + levelBadge(m.level) + '<span class="mpv-pill">' + icon(m.field === "bunyi" ? "audio-lines" : "waves") + esc(Core.fieldLabel(m.field)) + ' · ' + esc(EXPERIMENTS[m.experiment] ? EXPERIMENTS[m.experiment].label : "") + '</span></div>' +
      '<div class="mpv-res-blocks">' +
        '<div><small>Cerita fenomena</small><p class="mpv-pre">' + esc(m.story || "—") + '</p></div>' +
        '<div><small>Fenomena fisika</small><p class="mpv-pre">' + esc(m.phenomenon || "—") + '</p></div>' +
      '</div>');

    /* 4. Rumusan masalah & tujuan */
    html += resSec("circle-help", "4. Rumusan Masalah & Tujuan Penelitian",
      '<div class="mpv-res-blocks"><div><small>Pertanyaan utama (rumusan masalah)</small><p class="mpv-res-question">' + esc(m.question || "—") + '</p></div>' +
      '<div><small>Tujuan penelitian</small><ul class="mpv-res-list">' + (m.goals || []).map(function (g) { return '<li>' + esc(g) + '</li>'; }).join("") + '</ul></div>' +
      (m.clues && m.clues.length ? '<div><small>Petunjuk awal</small><ul class="mpv-res-list">' + m.clues.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join("") + '</ul></div>' : '') +
      '</div>');

    /* 5. Hipotesis */
    var preds = room.predictions || [];
    html += resSec("lightbulb", "5. Hipotesis / Prediksi Awal", preds.length
      ? '<div class="mpv-res-preds">' + preds.map(function (p) {
          return '<div class="mpv-res-pred"><strong>' + esc(p.byName || "Anggota") + '</strong><small>' + esc(Core.formatDateTime(p.ts)) + '</small><p class="mpv-pre">' + esc(p.text || "") + '</p>' + (p.value !== null && p.value !== undefined && p.value !== "" ? '<span class="mpv-pill is-local">Prediksi numerik: ' + esc(String(p.value)) + ' ' + esc(m.target.unit || "") + '</span>' : '') + '</div>';
        }).join("") + '</div>'
      : '<p class="mpv-muted">Belum ada hipotesis/prediksi tertulis dari anggota.</p>');

    /* 6. Variabel */
    var vars = m.variables || {};
    html += resSec("settings", "6. Variabel Penelitian", resKv([
      ["Variabel bebas", vars.independent || "—"], ["Variabel terikat", vars.dependent || "—"], ["Variabel kontrol", vars.control || "—"]
    ]));

    /* 7. Prosedur */
    html += resSec("notebook-pen", "7. Prosedur Penelitian", '<ol class="mpv-res-list mpv-res-ol">' + (m.procedure || []).map(function (p) { return '<li>' + esc(p) + '</li>'; }).join("") + '</ol>');

    /* 8. Target & ketercapaian */
    var tp = Core.targetProgress(room);
    var dec = decFor(m.target.kind, m.target.value);
    var reqTxt = requireParamsText(m.target.requireParams);
    html += resSec("target", "8. Target Penelitian & Ketercapaian",
      resKv([
        ["Target terukur", m.target.label + " = " + Core.fmt(m.target.value, dec) + " " + (m.target.unit || "")],
        ["Toleransi", "± " + Core.fmt(m.target.tolerance, decFor(m.target.kind, m.target.tolerance)) + " " + (m.target.unit || "")],
        ["Jumlah percobaan minimum", String(m.requiredTrials || 3) + " percobaan"],
        ["Syarat parameter", reqTxt || "Tidak ada syarat tambahan"],
        ["Percobaan mencapai target", tp.hits + " dari " + (room.trials || []).length + " percobaan"],
        ["Hasil terbaik", tp.best ? Core.fmt(tp.best.actual, Math.max(dec, 2)) + " " + (m.target.unit || "") + " (selisih " + Core.fmt(tp.best.diff, Math.max(2, dec + 1)) + " " + (m.target.unit || "") + (tp.best.reqOk ? "" : ", syarat parameter belum terpenuhi") + ")" : "—"],
        ["Status target", tp.achieved ? "Tercapai" : "Belum tercapai"]
      ]));

    /* 9. Tabel hasil */
    html += resSec("layout-dashboard", "9. Tabel Hasil Percobaan", resultsTrialsTable(room) + '<p class="mpv-muted">Nilai dihitung dari parameter yang tercatat pada setiap percobaan memakai hubungan T = 1/f, v = λ · f, dan λ = v / f. Ketercapaian target mempertimbangkan toleransi dan syarat parameter.</p>');

    /* 10. Grafik */
    html += resSec("bar-chart", "10. Grafik Hasil Percobaan",
      '<div class="mpv-res-chartwrap"><canvas id="resChart" aria-label="Grafik hasil percobaan"></canvas></div>' +
      '<p class="mpv-muted">Metrik grafik mengikuti target misi: ' + esc(Core.Chart.metricFor(room).label) + ' (' + esc(Core.Chart.metricFor(room).unit) + '). Batang hijau menandai percobaan yang mencapai target; garis putus-putus adalah nilai target.</p>');

    /* 11. Bukti & analisis */
    var allEv = Core.collectEvidence(room);
    var evHtml = allEv.length
      ? '<div class="mpv-res-evs">' + allEv.map(function (e) {
          var t = EVIDENCE_TYPES[e.type] || { label: e.type, icon: "layers" };
          return '<div class="mpv-res-ev"><div class="mpv-res-ev-head">' + icon(t.icon) + '<strong>' + esc(e.title || t.label) + '</strong><span class="mpv-pill ev-pill">' + esc(t.label) + '</span>' + (e.auto ? '<span class="mpv-pill is-local">otomatis</span>' : '') + '<small>' + (e.byName ? esc(e.byName) + ' · ' : '') + esc(Core.formatDateTime(e.ts)) + '</small></div>' +
            (e.content ? '<p class="mpv-pre">' + esc(e.content) + '</p>' : '') +
            (e.data && e.data.dataUrl ? '<img class="mpv-res-img" src="' + esc(e.data.dataUrl) + '" alt="' + esc(e.title || "Bukti") + '">' : '') + '</div>';
        }).join("") + '</div>'
      : '<p class="mpv-muted">Belum ada bukti yang dikumpulkan tim.</p>';
    html += resSec("layers", "11. Bukti Pendukung, Data & Analisis", evHtml);

    /* 12. Diskusi */
    html += resultsDiscussionHtml(room);

    /* 13. Solusi & kesimpulan */
    var s = room.solution || {};
    var chk = Core.checkSolution(room);
    var evById = {};
    allEv.forEach(function (e) { evById[e.id] = e; });
    var picked = (s.evidenceIds || []).map(function (id) { return evById[id]; }).filter(Boolean);
    var solEmpty = !String(s.answer || "").trim() && !String(s.explanation || "").trim() && !String(s.conclusion || "").trim();
    var solHtml = "";
    if (solEmpty) solHtml += '<p class="mpv-muted">Solusi tim belum disusun.</p>';
    else {
      solHtml += '<div class="mpv-res-sol">' +
        '<div><small>Jawaban akhir</small><p class="mpv-pre">' + esc(s.answer || "—") + '</p></div>' +
        '<div><small>Penjelasan ilmiah</small><p class="mpv-pre">' + esc(s.explanation || "—") + '</p></div>' +
        '<div><small>Kesimpulan</small><p class="mpv-pre">' + esc(s.conclusion || "—") + '</p></div>' +
        (picked.length ? '<div><small>Bukti pendukung yang dipilih</small><ul class="mpv-res-list">' + picked.map(function (e) { var t = EVIDENCE_TYPES[e.type] || { label: e.type }; return '<li><strong>' + esc(e.title || t.label) + '</strong> (' + esc(t.label) + (e.byName ? ', oleh ' + esc(e.byName) : '') + ')</li>'; }).join("") + '</ul></div>' : '') +
        '<div><small>Status publikasi</small><p>' + (s.publishedAt ? '<span class="mpv-pill is-live">' + icon("check-circle") + ' Dipublikasikan oleh ' + esc(s.publishedBy || "—") + ' pada ' + esc(Core.formatDateTime(s.publishedAt)) + '</span>' : '<span class="mpv-pill is-idle">Masih draf — belum dipublikasikan</span>') + '</p></div>' +
      '</div>';
    }
    solHtml += '<div class="mpv-res-check"><h4>' + icon("shield-check") + ' Pemeriksaan kelengkapan &amp; konsistensi bukti (' + chk.passedCount + '/' + chk.total + ' cek)</h4><ul class="mpv-checks">' +
      chk.checks.map(function (c) { return '<li class="' + (c.ok ? "is-ok" : (c.required ? "is-fail" : "is-soft")) + '">' + icon(c.ok ? "check-circle" : (c.required ? "alert-triangle" : "circle-help")) + '<span>' + esc(c.label) + '</span>' + (c.required ? '<em>wajib</em>' : '<em>disarankan</em>') + '</li>'; }).join("") + '</ul>' +
      (chk.warnings.length ? '<div class="mpv-check-warn">' + icon("alert-triangle") + '<div><strong>Catatan konsistensi</strong><ul>' + chk.warnings.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join("") + '</ul></div></div>' : '') +
      '<p class="mpv-disclaimer">' + icon("info") + ' ' + esc(chk.disclaimer) + '</p></div>';
    html += resSec("target", "12. Solusi Ilmiah & Kesimpulan", solHtml);

    /* 13. Capaian tim */
    var sc = Core.computeScore(room);
    var partsHtml = '<div class="mpv-res-parts">' + ["experiment", "observation", "analysis", "collaboration", "participation", "solution"].map(function (k) {
      return '<div class="mpv-res-part"><div><span>' + esc(sc.partLabels[k]) + '</span><b>' + sc.parts[k] + '</b></div><div class="mpv-res-bar"><span style="width:' + sc.parts[k] + '%"></span></div></div>';
    }).join("") + '</div>';
    var badgeHtml = '<div class="mpv-res-badges">' + sc.badges.map(function (b) {
      return '<div class="mpv-res-badge' + (b.earned ? " is-earned" : " is-locked") + '">' + icon(b.earned ? b.icon : "lock") + '<div><strong>' + esc(b.name) + '</strong><small>' + esc(b.desc) + '</small></div><span class="mpv-pill ' + (b.earned ? "is-live" : "is-idle") + '">' + (b.earned ? "diraih" : "belum diraih") + '</span></div>';
    }).join("") + '</div>';
    html += resSec("graduation-cap", "13. Capaian Tim & Penilaian Proses", '<div class="mpv-res-total"><div class="mpv-res-ring" style="--p:' + sc.total + '%"><b>' + sc.total + '</b><small>skor tim</small></div><p><strong>Skor total ' + sc.total + ' / 100</strong> dari enam komponen proses: ketepatan eksperimen (25%), kualitas pengamatan (15%), ketepatan analisis (20%), kerja sama (15%), partisipasi anggota (10%), dan kualitas solusi (15%).</p></div>' + partsHtml + badgeHtml + '<p class="mpv-disclaimer">' + icon("info") + ' ' + esc(sc.disclaimer) + '</p>');

    /* 14. Konferensi */
    var qs = room.conferenceQuestions || [], revs = room.peerReviews || [];
    var confHtml = "";
    confHtml += '<h4>' + icon("circle-help") + ' Pertanyaan &amp; jawaban konferensi</h4>';
    confHtml += qs.length ? '<div class="mpv-res-qa">' + qs.map(function (q) {
      return '<div class="mpv-res-q"><div class="mpv-res-qhead"><strong>Tim ' + esc(q.fromTeam || "Lain") + '</strong><small>' + esc(q.byName || "Anggota") + ' · ' + esc(Core.formatDateTime(q.ts)) + '</small></div><p class="mpv-res-question">' + esc(q.text) + '</p>' +
        (q.answer ? '<div class="mpv-answer"><b>Jawaban' + (q.answeredBy ? ' (' + esc(q.answeredBy) + ')' : '') + ':</b><p class="mpv-pre">' + esc(q.answer) + '</p></div>' : '<p class="mpv-muted">Belum dijawab.</p>') + '</div>';
    }).join("") + '</div>' : '<p class="mpv-muted">Belum ada pertanyaan konferensi dari tim lain.</p>';
    confHtml += '<h4>' + icon("graduation-cap") + ' Penilaian antartim yang diterima</h4>';
    confHtml += revs.length ? '<div class="mpv-res-qa">' + revs.map(function (x) {
      var xs = x.scores || {};
      return '<div class="mpv-res-q"><div class="mpv-res-qhead"><strong>Tim ' + esc(x.fromTeam || x.fromCode || "Lain") + '</strong><small>' + esc(x.byName || "Anggota") + ' · ' + esc(Core.formatDateTime(x.ts)) + '</small></div>' +
        '<div class="mpv-rscores"><span>Kejelasan <b>' + esc(String(xs.clarity || "—")) + '</b></span><span>Bukti &amp; data <b>' + esc(String(xs.evidence || "—")) + '</b></span><span>Solusi <b>' + esc(String(xs.solution || "—")) + '</b></span><span>Kerja sama <b>' + esc(String(xs.collaboration || "—")) + '</b></span></div>' +
        (x.comment ? '<p class="mpv-rcomment">“' + esc(x.comment) + '”</p>' : '') + '</div>';
    }).join("") + '</div>' : '<p class="mpv-muted">Belum ada penilaian antartim yang diterima.</p>';
    html += resSec("audio-lines", "14. Konferensi Ilmiah: Tanya Jawab & Penilaian Antartim", confHtml);

    /* 15. Riwayat misi */
    html += resultsHistoryHtml(room);
    return html;
  }
  function resultsDiscussionHtml(room) {
    var chat = room.chat || [];
    var topics = room.topics || [{ id: "umum", name: "Umum" }];
    var pinnedIds = room.pinnedIds || [];
    var topicCounts = {};
    chat.forEach(function (c) { var k = c.topicId || "umum"; topicCounts[k] = (topicCounts[k] || 0) + 1; });
    var topicLine = topics.map(function (t) { return t.name + " (" + (topicCounts[t.id] || 0) + " pesan)"; }).join(" · ");
    var pinnedMsgs = chat.filter(function (c) { return pinnedIds.indexOf(c.id) >= 0; });
    var recent = chat.slice(-18);
    var inner = '<p class="mpv-muted">' + icon("message-square") + ' Topik diskusi: ' + esc(topicLine) + '. Total ' + chat.length + ' pesan.</p>';
    if (!chat.length) return resSec("message-square", "Diskusi Tim", inner + '<p class="mpv-muted">Belum ada diskusi.</p>');
    if (pinnedMsgs.length) {
      inner += '<div class="mpv-res-pinned"><h4>' + icon("bell") + ' Pesan penting yang disematkan</h4>' + pinnedMsgs.map(function (c) {
        var tn = topics.find(function (t) { return t.id === c.topicId; });
        return '<div class="mpv-res-pin"><strong>' + esc(c.fromName) + '</strong> <small>(' + esc(tn ? tn.name : "Umum") + ' · ' + esc(Core.formatDateTime(c.ts)) + ')</small><p class="mpv-pre">' + esc(c.text) + '</p></div>';
      }).join("") + '</div>';
    }
    inner += '<h4>' + icon("message-square") + ' Cuplikan diskusi terbaru</h4><div class="mpv-res-chat">' + recent.map(function (c) {
      var tn = topics.find(function (t) { return t.id === c.topicId; });
      return '<div class="mpv-res-chatitem"><span class="mpv-res-chattopic">' + esc(tn ? tn.name : "Umum") + '</span><strong>' + esc(c.fromName || "Anggota") + '</strong> <small>' + esc(Core.formatDateTime(c.ts)) + '</small><p class="mpv-pre">' + esc(c.text || "") + '</p></div>';
    }).join("") + '</div>';
    return resSec("message-square", "Diskusi Tim", inner);
  }
  function resultsHistoryHtml(room) {
    var hist = room.history || [];
    if (!hist.length) return "";
    var html = '<div class="mpv-res-hist">' + hist.map(function (h) {
      return '<div class="mpv-res-histitem"><strong>' + esc(h.missionTitle || "Misi") + '</strong><small>' + esc(h.level || "") + ' · skor ' + esc(String(h.score || 0)) + ' · ' + esc(String(h.trials || 0)) + ' percobaan · ' + esc(Core.formatDateTime(h.finishedAt)) + '</small>' + ((h.badges || []).length ? '<span class="mpv-pill is-live">' + esc((h.badges || []).join(" · ")) + '</span>' : '') + '</div>';
    }).join("") + '</div>';
    return resSec("clock", "Riwayat Misi Sebelumnya", html);
  }

  /* ---------- Ekspor PDF ---------- */
  function ensureJsPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    if (window.__mpvJsPdf) return window.__mpvJsPdf;
    window.__mpvJsPdf = new Promise(function (resolve) {
      var s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
      s.async = true;
      s.onload = function () { resolve(window.jspdf && window.jspdf.jsPDF ? window.jspdf.jsPDF : null); };
      s.onerror = function () { window.__mpvJsPdf = null; resolve(null); };
      document.head.appendChild(s);
    });
    return window.__mpvJsPdf;
  }
  var PDF_MAP = {
    "λ": "lambda", "Λ": "Lambda", "Δ": "delta", "δ": "delta", "φ": "phi", "ϕ": "phi",
    "π": "pi", "θ": "theta", "ω": "omega", "Ω": "omega", "α": "alpha", "β": "beta",
    "ρ": "rho", "μ": "mu", "Σ": "Sigma", "σ": "sigma", "τ": "tau", "η": "eta",
    "°": " derajat", "±": "+/-", "×": " x ", "·": " x ", "÷": " / ", "√": "akar ",
    "≈": " ~ ", "≤": "<=", "≥": ">=", "≠": "!=", "→": "->", "←": "<-", "∞": "tak hingga",
    "₁": "1", "₂": "2", "₀": "0", "₃": "3", "²": "^2", "³": "^3", "⁻": "-", "½": "1/2",
    "–": "-", "—": "-", "“": '"', "”": '"', "‘": "'", "’": "'", "…": "...", "•": "-",
    "✓": "v", "✗": "x", "✅": "v"
  };
  function pdfSafe(s) {
    s = String(s === null || s === undefined ? "" : s);
    var out = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i), code = s.charCodeAt(i);
      if (Object.prototype.hasOwnProperty.call(PDF_MAP, ch)) { out += PDF_MAP[ch]; continue; }
      if (ch === "\r") continue;
      if (ch === "\t") { out += "  "; continue; }
      if (code === 10 || (code >= 32 && code <= 126) || (code >= 161 && code <= 255)) out += ch;
      else out += " ";
    }
    return out;
  }
  function fitPdfText(doc, txt, size, style, maxW) {
    doc.setFont("helvetica", style || "normal");
    doc.setFontSize(size);
    var s = pdfSafe(txt);
    if (doc.getTextWidth(s) <= maxW) return s;
    while (s.length > 4 && doc.getTextWidth(s + "...") > maxW) s = s.slice(0, -1);
    return s.replace(/\s+$/, "") + "...";
  }
  function buildReportPdf(JsPDF, room) {
    var doc = new JsPDF({ orientation: "p", unit: "mm", format: "a4" });
    var W = 210, H = 297, ML = 14, MR = 14, MT = 16, MB = 18;
    var CW = W - ML - MR;
    var y = MT, page = 1;
    var NAVY = [10, 25, 48], INK = [30, 41, 59], MUTED = [100, 116, 139], CYAN = [8, 145, 178];
    var EMER = [5, 150, 105], AMBER = [180, 83, 9], RED = [190, 18, 60], LINE = [203, 213, 225], SOFT = [241, 245, 249];
    var m = room.mission || null;
    var modeTxt = Rooms.mode() === "supabase" ? "Supabase Realtime" : "Mode lokal (localStorage + BroadcastChannel)";
    var generatedAt = Core.formatDateTime(Core.nowISO());

    function setFont(size, style, color) {
      doc.setFont("helvetica", style || "normal");
      doc.setFontSize(size);
      var c = color || INK;
      doc.setTextColor(c[0], c[1], c[2]);
    }
    function newPage() {
      doc.addPage(); page++; y = MT;
      setFont(7.5, "normal", MUTED);
      doc.text(fitPdfText(doc, "Ruang Fisika - Physics Multiplayer Lab 2.0  |  " + room.name + " (" + room.code + ")", 7.5, "normal", CW), ML, 9.5);
      doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.setLineWidth(0.2);
      doc.line(ML, 11.5, W - MR, 11.5);
      y = 16;
    }
    function ensure(h) { if (y + h > H - MB) newPage(); }
    function h1(txt) {
      ensure(17);
      y += 2.5;
      doc.setFillColor(CYAN[0], CYAN[1], CYAN[2]);
      doc.rect(ML, y, 2.4, 6.6, "F");
      setFont(13, "bold", NAVY);
      doc.text(pdfSafe(txt), ML + 5, y + 5.2);
      y += 10.8;
    }
    function label(txt) {
      ensure(6);
      setFont(7.3, "bold", MUTED);
      doc.text(pdfSafe(String(txt).toUpperCase()), ML, y + 2.9);
      y += 4.5;
    }
    function para(txt, opt) {
      opt = opt || {};
      var size = opt.size || 9.3, style = opt.style || "normal", color = opt.color || INK;
      var indent = opt.indent || 0, avail = CW - indent;
      var s = pdfSafe(txt);
      if (!String(s).trim()) return;
      setFont(size, style, color);
      var lines = doc.splitTextToSize(s, avail);
      var lh = size * 0.47 + 0.6;
      lines.forEach(function (ln) {
        ensure(lh + 0.5);
        setFont(size, style, color);
        doc.text(ln, ML + indent, y + lh - 1.5);
        y += lh;
      });
      y += opt.after !== undefined ? opt.after : 1.5;
    }
    function muted(txt) { para(txt, { size: 8.4, style: "italic", color: MUTED }); }
    function bullets(items, ordered) {
      items = items || [];
      var lh = 9.3 * 0.47 + 0.6;
      items.forEach(function (it, i) {
        var prefix = ordered ? (i + 1) + "." : "-";
        setFont(9.3, "normal", INK);
        var lines = doc.splitTextToSize(pdfSafe(it || "-"), CW - 7);
        ensure(lh + 0.5);
        setFont(9.3, "bold", ordered ? CYAN : MUTED);
        doc.text(prefix, ML + (ordered ? 0.6 : 1.6), y + lh - 1.5);
        lines.forEach(function (ln, li) {
          if (li > 0) ensure(lh);
          setFont(9.3, "normal", INK);
          doc.text(ln, ML + 7, y + lh - 1.5);
          y += lh;
        });
        y += 0.8;
      });
      y += 0.6;
    }
    function kv(pairs) {
      var colW = (CW - 5) / 2;
      for (var i = 0; i < pairs.length; i += 2) {
        var row = [pairs[i], pairs[i + 1]].filter(Boolean);
        var cells = row.map(function (pr) {
          var val = pr[1] === null || pr[1] === undefined || String(pr[1]).trim() === "" ? "—" : pr[1];
          setFont(9, "bold");
          return { label: pr[0], lines: doc.splitTextToSize(pdfSafe(val), colW - 4.4) };
        });
        var maxLines = Math.max.apply(null, cells.map(function (c) { return c.lines.length; }));
        var rh = 6.6 + maxLines * 4.4 + 2.2;
        ensure(rh + 1);
        cells.forEach(function (c, idx) {
          var x = ML + idx * (colW + 5);
          doc.setFillColor(SOFT[0], SOFT[1], SOFT[2]);
          doc.roundedRect(x, y, colW, rh - 1.5, 1.2, 1.2, "F");
          setFont(7, "bold", MUTED);
          doc.text(pdfSafe(String(c.label).toUpperCase()), x + 2.2, y + 3.4);
          setFont(9, "bold", INK);
          c.lines.forEach(function (ln, li) { doc.text(ln, x + 2.2, y + 7.4 + li * 4.4); });
        });
        y += rh;
      }
      y += 0.6;
    }
    function table(headers, widths, rows, opt) {
      opt = opt || {};
      var fs = opt.fontSize || 7.8;
      var lh = fs * 0.46 + 0.55;
      function drawHead() {
        var hl = headers.map(function (htxt, i) {
          setFont(fs, "bold");
          return doc.splitTextToSize(pdfSafe(htxt), widths[i] - 1.8);
        });
        var maxHL = Math.max.apply(null, hl.map(function (w) { return w.length; }));
        var hh = maxHL * lh + 2.4;
        if (y + hh + lh + 4 > H - MB) newPage();
        doc.setFillColor(NAVY[0], NAVY[1], NAVY[2]);
        doc.rect(ML, y, CW, hh, "F");
        var x = ML;
        hl.forEach(function (lines, i) {
          setFont(fs, "bold", [255, 255, 255]);
          lines.forEach(function (ln, li) { doc.text(ln, x + 0.9, y + lh * (li + 1) + 0.15); });
          x += widths[i];
        });
        y += hh;
      }
      drawHead();
      rows.forEach(function (row, ri) {
        var cells = row.cells || row;
        var wrapped = cells.map(function (c, i) {
          setFont(fs, "normal");
          var txt = c === null || c === undefined || c === "" ? "—" : c;
          return doc.splitTextToSize(pdfSafe(txt), widths[i] - 1.8);
        });
        var maxL = Math.max.apply(null, wrapped.map(function (w) { return w.length; }));
        var rh = maxL * lh + 2.4;
        if (y + rh > H - MB) { newPage(); drawHead(); }
        if (row.hit) { doc.setFillColor(236, 253, 245); doc.rect(ML, y, CW, rh, "F"); }
        else if (ri % 2 === 1) { doc.setFillColor(248, 250, 252); doc.rect(ML, y, CW, rh, "F"); }
        doc.setDrawColor(226, 232, 240); doc.setLineWidth(0.15);
        doc.line(ML, y + rh, ML + CW, y + rh);
        var x = ML;
        wrapped.forEach(function (lines, ci) {
          setFont(fs, (ci === 0 || opt.boldFirst) ? "bold" : "normal", INK);
          lines.forEach(function (ln, li) {
            setFont(fs, (ci === 0 || opt.boldFirst) ? "bold" : "normal", INK);
            doc.text(ln, x + 0.9, y + lh * (li + 1) + 0.15);
          });
          x += widths[ci];
        });
        y += rh;
      });
      y += 2.8;
    }
    function addImage(dataUrl, maxW, maxH, caption) {
      if (!dataUrl || !/^data:image\//.test(dataUrl)) return;
      try {
        var props = doc.getImageProperties(dataUrl);
        var iw = props.width || 1, ih = props.height || 1;
        var w = maxW, h = w * ih / iw;
        if (h > maxH) { h = maxH; w = h * iw / ih; }
        if (h > 205) { h = 205; w = h * iw / ih; if (w > maxW) { w = maxW; h = w * ih / iw; } }
        ensure(h + 8);
        doc.addImage(dataUrl, /^data:image\/png/i.test(dataUrl) ? "PNG" : "JPEG", ML, y, w, h);
        y += h + 1.6;
        if (caption) {
          setFont(7.6, "italic", MUTED);
          var cl = doc.splitTextToSize(pdfSafe(caption), CW);
          cl.slice(0, 2).forEach(function (ln) { ensure(4.2); setFont(7.6, "italic", MUTED); doc.text(ln, ML, y + 2.8); y += 3.6; });
        }
        y += 2.4;
      } catch (e) {
        muted("[Gambar tidak dapat dimuat ke PDF]");
      }
    }

    /* ---------- Kop laporan ---------- */
    doc.setFillColor(NAVY[0], NAVY[1], NAVY[2]);
    doc.rect(0, 0, W, 52, "F");
    doc.setFillColor(CYAN[0], CYAN[1], CYAN[2]);
    doc.rect(0, 52, W, 1.6, "F");
    doc.setFillColor(EMER[0], EMER[1], EMER[2]);
    doc.rect(ML, 9, 1.2, 4.5, "F");
    setFont(8, "bold", [103, 232, 249]);
    doc.text("RUANG FISIKA  |  PHYSICS MULTIPLAYER LAB 2.0", ML + 3.6, 12.8);
    setFont(21, "bold", [255, 255, 255]);
    doc.text("Laporan Penelitian Ilmiah", ML, 25.5);
    setFont(11.5, "bold", [226, 232, 240]);
    doc.text(fitPdfText(doc, room.name || "Tim Peneliti", 11.5, "bold", CW), ML, 34);
    setFont(8.4, "normal", [148, 163, 184]);
    doc.text(fitPdfText(doc, "Kode ruangan " + room.code + "  |  Host: " + room.host + "  |  " + Core.formatDateTime(room.createdAt), 8.4, "normal", CW), ML, 41.5);
    doc.text(fitPdfText(doc, (m ? "Kasus: " + m.title + " (" + m.level + ")" : "Belum ada kasus misteri yang dipilih") + "  |  Dicetak: " + generatedAt, 8.4, "normal", CW), ML, 47);
    y = 63;

    /* ---------- 1. Identitas tim ---------- */
    h1("1. Identitas Tim");
    kv([
      ["Nama tim / ruangan", room.name], ["Kode ruangan", room.code],
      ["Host", room.host], ["Tahap misi saat ini", Core.phaseInfo(room.phase).label],
      ["Waktu ruangan dibuat", Core.formatDateTime(room.createdAt)], ["Waktu laporan dicetak", generatedAt],
      ["Mode sinkronisasi", modeTxt], ["Jumlah anggota", (room.members || []).length + " anggota"]
    ]);

    /* ---------- 2. Anggota, peran & kontribusi ---------- */
    h1("2. Anggota Tim, Peran & Kontribusi");
    var statsMap = {};
    Core.contributionStats(room).forEach(function (s) { statsMap[s.id] = s; });
    var memberRows = (room.members || []).map(function (mm) {
      var s = statsMap[mm.id] || { predictions: 0, trials: 0, evidence: 0, messages: 0, board: 0, total: 0 };
      var rl = LAB_ROLES[mm.labRole] || LAB_ROLES.operator;
      return [
        mm.name || "Anggota", mm.role === "host" ? "Host" : "Anggota", rl.label,
        Rooms.isOnline(mm) ? "online" : "offline",
        String(s.predictions), String(s.trials), String(s.evidence), String(s.messages), String(s.board), String(s.total)
      ];
    });
    table(["Nama", "Status", "Peran laboratorium", "Kehadiran", "Prediksi", "Percobaan", "Bukti", "Pesan", "Papan", "Skor kontribusi"], [40, 16, 35, 15, 12, 13, 11, 12, 12, 16], memberRows, { fontSize: 7.5 });
    muted("Skor kontribusi adalah indikator partisipasi (percobaan x20, bukti x20, prediksi x10, pesan x5, item papan x5) - bukan nilai akademik dan tidak memakai kecepatan.");

    if (!m) {
      h1("3. Kasus Misteri");
      muted("Belum ada kasus misteri yang dipilih di ruangan ini. Laporan lengkap tersedia setelah host memilih kasus dan tim menjalankan penelitian.");
    } else {
      /* ---------- 3. Kasus ---------- */
      h1("3. Judul & Deskripsi Kasus Misteri");
      para(m.title, { size: 12, style: "bold", color: NAVY, after: 0.6 });
      para("Level: " + m.level + "  |  Bidang: " + Core.fieldLabel(m.field) + "  |  Percobaan: " + (EXPERIMENTS[m.experiment] ? EXPERIMENTS[m.experiment].label : m.experiment), { size: 8.6, color: MUTED, after: 2 });
      label("Cerita fenomena");
      para(m.story || "—");
      label("Fenomena fisika");
      para(m.phenomenon || "—");
      if (m.concepts && m.concepts.length) {
        label("Konsep kunci");
        para(m.concepts.join(", "), { style: "bold", color: CYAN });
      }

      /* ---------- 4. Rumusan masalah & tujuan ---------- */
      h1("4. Rumusan Masalah & Tujuan Penelitian");
      label("Pertanyaan utama (rumusan masalah)");
      setFont(10, "bold", NAVY);
      var qLines = doc.splitTextToSize(pdfSafe(m.question || "—"), CW - 8);
      var qh = qLines.length * 4.9 + 5;
      ensure(qh + 2);
      doc.setFillColor(236, 254, 255); doc.roundedRect(ML, y, CW, qh, 1.4, 1.4, "F");
      doc.setFillColor(CYAN[0], CYAN[1], CYAN[2]); doc.rect(ML, y, 1.4, qh, "F");
      qLines.forEach(function (ln, li) { setFont(10, "bold", NAVY); doc.text(ln, ML + 4.6, y + 5.8 + li * 4.9); });
      y += qh + 3;
      label("Tujuan penelitian");
      bullets(m.goals || [], false);
      if (m.clues && m.clues.length) { label("Petunjuk awal"); bullets(m.clues, false); }

      /* ---------- 5. Hipotesis ---------- */
      h1("5. Hipotesis / Prediksi Awal");
      var preds = room.predictions || [];
      if (!preds.length) muted("Belum ada hipotesis/prediksi tertulis dari anggota.");
      preds.forEach(function (p) {
        ensure(15);
        para((p.byName || "Anggota") + "  -  " + Core.formatDateTime(p.ts), { size: 8.4, style: "bold", color: CYAN, after: 0.2 });
        para(p.text || "—", { indent: 0 });
        if (p.value !== null && p.value !== undefined && p.value !== "") para("Prediksi numerik: " + p.value + " " + (m.target.unit || ""), { size: 8.6, style: "bold", color: AMBER, after: 1.2 });
        y += 0.8;
      });

      /* ---------- 6. Variabel ---------- */
      h1("6. Variabel Penelitian");
      kv([
        ["Variabel bebas", (m.variables || {}).independent || "—"],
        ["Variabel terikat", (m.variables || {}).dependent || "—"],
        ["Variabel kontrol", (m.variables || {}).control || "—"]
      ]);

      /* ---------- 7. Prosedur ---------- */
      h1("7. Prosedur Penelitian");
      bullets(m.procedure || [], true);

      /* ---------- 8. Target & ketercapaian ---------- */
      h1("8. Target Penelitian & Ketercapaian");
      var tp = Core.targetProgress(room);
      var dec = decFor(m.target.kind, m.target.value);
      var reqTxt = requireParamsText(m.target.requireParams);
      kv([
        ["Target terukur", m.target.label + " = " + Core.fmt(m.target.value, dec) + " " + (m.target.unit || "")],
        ["Toleransi", "+/- " + Core.fmt(m.target.tolerance, decFor(m.target.kind, m.target.tolerance)) + " " + (m.target.unit || "")],
        ["Percobaan minimum", (m.requiredTrials || 3) + " percobaan"],
        ["Syarat parameter", reqTxt || "Tidak ada syarat tambahan"],
        ["Percobaan mencapai target", tp.hits + " dari " + (room.trials || []).length + " percobaan"],
        ["Status target", tp.achieved ? "Tercapai" : "Belum tercapai"],
        ["Hasil terbaik", tp.best ? Core.fmt(tp.best.actual, Math.max(dec, 2)) + " " + (m.target.unit || "") + " (selisih " + Core.fmt(tp.best.diff, Math.max(2, dec + 1)) + " " + (m.target.unit || "") + (tp.best.reqOk ? "" : "; syarat parameter belum terpenuhi") + ")" : "—"],
        ["Jumlah percobaan tercatat", String((room.trials || []).length)]
      ]);

      /* ---------- 9. Tabel hasil percobaan ---------- */
      h1("9. Tabel Hasil Percobaan");
      var trials = room.trials || [];
      if (!trials.length) muted("Belum ada percobaan tercatat.");
      else {
        var exp = room.experiment;
        var th, tw, rows = [];
        if (exp === "interference") {
          th = ["#", "f1 / f2 (Hz)", "A1 / A2 (m)", "delta phi (derajat)", "A resultan", "lambda (m)", "T (s)", "Ketercapaian target", "Catatan", "Pencatat"];
          tw = [7, 19, 19, 12, 16, 13, 14, 33, 32, 17];
        } else if (exp === "sound") {
          th = ["#", "Medium", "f (Hz)", "A", "Nada", "lambda (m)", "T (s)", "Ketercapaian target", "Catatan", "Pencatat"];
          tw = [7, 16, 14, 10, 22, 13, 15, 32, 36, 17];
        } else {
          th = ["#", "f (Hz)", "A (m)", "v (m/s)", "lambda (m)", "T (s)", "Ketercapaian target", "Catatan", "Pencatat"];
          tw = [7, 14, 14, 16, 14, 15, 38, 42, 22];
        }
        trials.forEach(function (tr, i) {
          var res = tr.results || {};
          var ev = Core.evaluateTrial(m, tr);
          var cells = [String(i + 1)];
          if (exp === "interference") {
            cells.push(Core.fmt(res.freq1, 1) + " / " + Core.fmt(res.freq2, 1));
            cells.push(Core.fmt(res.amp1, 2) + " / " + Core.fmt(res.amp2, 2));
            cells.push(Core.fmt(res.phaseDiff, 0));
            cells.push(Core.fmt(res.amplitudeResultant, 2));
          } else if (exp === "sound") {
            cells.push(res.mediumLabel || "—"); cells.push(Core.fmt(res.frequency, 0));
            cells.push(Core.fmt(res.amplitude, 2)); cells.push(res.pitch ? res.pitch.level + " (" + res.pitch.note + ")" : "—");
          } else {
            cells.push(Core.fmt(res.frequency, 1)); cells.push(Core.fmt(res.amplitude, 2)); cells.push(Core.fmt(res.speed, 1));
          }
          cells.push(Core.fmt(res.wavelength, 2)); cells.push(Core.fmt(res.period, 3));
          if (ev.actual !== null && ev.actual !== undefined && isFinite(ev.actual)) {
            var d2 = Math.max(2, decFor(m.target.kind, ev.actual));
            cells.push((ev.achieved ? "Tercapai (selisih " + Core.fmt(ev.diff, d2 + 1) + ")" : "Selisih " + Core.fmt(ev.diff, d2 + 1)) + (ev.reqOk ? "" : " - syarat parameter belum terpenuhi"));
          } else cells.push("—");
          cells.push(tr.note || "—"); cells.push(tr.byName || "—");
          rows.push({ cells: cells, hit: !!ev.achieved });
        });
        table(th, tw, rows, { fontSize: 7.2 });
        muted("Nilai dihitung dari parameter yang tercatat pada setiap percobaan memakai hubungan T = 1/f, v = lambda x f, dan lambda = v / f. Ketercapaian target mempertimbangkan toleransi dan syarat parameter.");
      }

      /* ---------- 10. Grafik ---------- */
      h1("10. Grafik Hasil Percobaan");
      var chartUrl = "";
      try { chartUrl = Core.Chart.toDataURL(room, 880, 400); } catch (e) { chartUrl = ""; }
      var metric = Core.Chart.metricFor(room);
      addImage(chartUrl, 172, 82, "Grafik " + metric.label + " per percobaan. Batang hijau menandai percobaan yang mencapai target; garis kuning putus-putus adalah nilai target (" + Core.fmt(metric.target, metric.target >= 100 ? 0 : 2) + " " + metric.unit + ").");

      /* ---------- 11. Bukti & analisis ---------- */
      h1("11. Bukti Pendukung, Data & Analisis");
      var allEv = Core.collectEvidence(room);
      if (!allEv.length) muted("Belum ada bukti yang dikumpulkan tim.");
      allEv.forEach(function (e, ei) {
        var et = EVIDENCE_TYPES[e.type] || { label: e.type, icon: "layers" };
        ensure(12);
        para((ei + 1) + ". " + (e.title || et.label) + "  [" + et.label + (e.auto ? ", otomatis" : "") + "]", { size: 9.4, style: "bold", color: NAVY, after: 0.2 });
        para("Oleh " + (e.byName || "Tim") + "  -  " + Core.formatDateTime(e.ts), { size: 8, color: MUTED, after: 0.8 });
        if (e.content) para(e.content, { size: 8.9, indent: 3.5, after: 1.2 });
        if (e.data && e.data.dataUrl) addImage(e.data.dataUrl, 128, 86, e.title || et.label);
        y += 1.2;
      });

      /* ---------- 12. Diskusi tim ---------- */
      h1("12. Diskusi Tim");
      pdfDiscussionBody();

      /* ---------- 13. Solusi & kesimpulan ---------- */
      h1("13. Solusi Ilmiah & Kesimpulan");
      var s = room.solution || {};
      var chk = Core.checkSolution(room);
      var evById = {};
      allEv.forEach(function (e) { evById[e.id] = e; });
      var picked = (s.evidenceIds || []).map(function (id) { return evById[id]; }).filter(Boolean);
      var solEmpty = !String(s.answer || "").trim() && !String(s.explanation || "").trim() && !String(s.conclusion || "").trim();
      if (solEmpty) muted("Solusi tim belum disusun.");
      else {
        label("Jawaban akhir"); para(s.answer || "—");
        label("Penjelasan ilmiah"); para(s.explanation || "—");
        label("Kesimpulan"); para(s.conclusion || "—");
        if (picked.length) {
          label("Bukti pendukung yang dipilih");
          bullets(picked.map(function (e) { var et = EVIDENCE_TYPES[e.type] || { label: e.type }; return (e.title || et.label) + " [" + et.label + (e.byName ? ", oleh " + e.byName : "") + "]"; }), false);
        }
        label("Status publikasi");
        para(s.publishedAt ? "Dipublikasikan oleh " + (s.publishedBy || "—") + " pada " + Core.formatDateTime(s.publishedAt) : "Masih draf - belum dipublikasikan", { size: 8.8, style: "bold", color: s.publishedAt ? EMER : MUTED });
      }
      label("Pemeriksaan kelengkapan & konsistensi bukti (" + chk.passedCount + "/" + chk.total + " cek)");
      chk.checks.forEach(function (c) {
        ensure(5.4);
        var col = c.ok ? EMER : (c.required ? RED : AMBER);
        setFont(8.8, "bold", col);
        doc.text(c.ok ? "OK" : (c.required ? "X" : "?"), ML, y + 3.3);
        setFont(8.8, "normal", INK);
        var lbl = doc.splitTextToSize(pdfSafe(c.label + (c.required ? " [wajib]" : " [disarankan]")), CW - 8);
        doc.text(lbl[0], ML + 7.5, y + 3.3);
        y += 4.7;
        if (lbl.length > 1) { lbl.slice(1).forEach(function (ln) { ensure(4.7); setFont(8.8, "normal", INK); doc.text(ln, ML + 7.5, y + 3.3); y += 4.7; }); }
      });
      y += 1.5;
      if (chk.warnings.length) {
        label("Catatan konsistensi");
        bullets(chk.warnings, false);
      }
      muted(chk.disclaimer);
      y += 2;

      /* ---------- 14. Capaian tim ---------- */
      h1("14. Capaian Tim & Penilaian Proses");
      var sc = Core.computeScore(room);
      ensure(22);
      doc.setFillColor(SOFT[0], SOFT[1], SOFT[2]); doc.roundedRect(ML, y, CW, 18, 1.6, 1.6, "F");
      doc.setFillColor(CYAN[0], CYAN[1], CYAN[2]); doc.rect(ML, y, 2, 18, "F");
      setFont(22, "bold", NAVY); doc.text(String(sc.total), ML + 6, y + 12.4);
      setFont(8, "bold", MUTED); doc.text("/100 skor tim", ML + 6 + (sc.total >= 100 ? 14 : (sc.total >= 10 ? 10.6 : 6.4)), y + 12.4);
      setFont(8.6, "normal", INK);
      var scDesc = doc.splitTextToSize(pdfSafe("Skor total dihitung dari enam komponen proses: ketepatan eksperimen (25%), kualitas pengamatan (15%), ketepatan analisis (20%), kerja sama (15%), partisipasi anggota (10%), dan kualitas solusi (15%)."), CW - 50);
      scDesc.slice(0, 3).forEach(function (ln, li) { doc.text(ln, ML + 44, y + 6.4 + li * 4.1); });
      y += 22;
      ["experiment", "observation", "analysis", "collaboration", "participation", "solution"].forEach(function (k) {
        ensure(7);
        var v = sc.parts[k];
        setFont(8.8, "normal", INK); doc.text(pdfSafe(sc.partLabels[k]), ML, y + 3.2);
        setFont(8.8, "bold", NAVY); doc.text(String(v), ML + CW, y + 3.2, { align: "right" });
        doc.setFillColor(226, 232, 240); doc.roundedRect(ML, y + 4.4, CW, 1.7, 0.8, 0.8, "F");
        doc.setFillColor(CYAN[0], CYAN[1], CYAN[2]); doc.roundedRect(ML, y + 4.4, Math.max(0.8, CW * v / 100), 1.7, 0.8, 0.8, "F");
        y += 7.4;
      });
      y += 2;
      label("Badge tim");
      sc.badges.forEach(function (b) {
        ensure(12);
        var bcol = b.earned ? EMER : MUTED;
        doc.setFillColor(b.earned ? 5 : 148, b.earned ? 150 : 163, b.earned ? 105 : 184);
        doc.circle(ML + 2, y + 2.4, 1.4, "F");
        setFont(9.2, "bold", bcol);
        doc.text(pdfSafe(b.name + (b.earned ? "  [DIRAIH]" : "  [belum diraih]")), ML + 6, y + 3.6);
        y += 4.6;
        para(b.desc || "", { size: 8.2, color: MUTED, indent: 6, after: 1.2 });
      });
      y += 1;
      muted(sc.disclaimer);
      y += 2;

      /* ---------- 15. Konferensi ilmiah ---------- */
      h1("15. Konferensi Ilmiah: Tanya Jawab & Penilaian Antartim");
      var qs = room.conferenceQuestions || [], revs = room.peerReviews || [];
      label("Pertanyaan & jawaban konferensi");
      if (!qs.length) muted("Belum ada pertanyaan konferensi dari tim lain.");
      qs.forEach(function (q) {
        ensure(14);
        para("Tim " + (q.fromTeam || "Lain") + " (" + (q.byName || "Anggota") + ", " + Core.formatDateTime(q.ts) + ")", { size: 8.4, style: "bold", color: CYAN, after: 0.2 });
        para(q.text || "—", { indent: 3 });
        if (q.answer) {
          para("Jawaban" + (q.answeredBy ? " (" + q.answeredBy + ")" : "") + ": " + q.answer, { size: 8.9, indent: 3, color: EMER, after: 1.6 });
        } else para("Belum dijawab.", { size: 8.4, style: "italic", color: MUTED, indent: 3 });
        y += 1.4;
      });
      label("Penilaian antartim yang diterima");
      if (!revs.length) muted("Belum ada penilaian antartim yang diterima.");
      revs.forEach(function (x) {
        var xs = x.scores || {};
        ensure(14);
        para("Tim " + (x.fromTeam || x.fromCode || "Lain") + " (" + (x.byName || "Anggota") + ", " + Core.formatDateTime(x.ts) + ")", { size: 8.4, style: "bold", color: CYAN, after: 0.2 });
        para("Kejelasan " + (xs.clarity || "—") + "/5  |  Bukti & data " + (xs.evidence || "—") + "/5  |  Solusi " + (xs.solution || "—") + "/5  |  Kerja sama " + (xs.collaboration || "—") + "/5", { size: 8.8, style: "bold", indent: 3, after: 0.2 });
        if (x.comment) para('"' + x.comment + '"', { size: 8.8, indent: 3, style: "italic" });
        y += 1.4;
      });
    }

    if (!m) {
      h1("Diskusi Tim");
      pdfDiscussionBody();
    }

    /* ---------- 16. Riwayat misi ---------- */
    var hist = room.history || [];
    if (hist.length) {
      h1("16. Riwayat Misi Sebelumnya");
      hist.forEach(function (h) {
        ensure(12);
        para(h.missionTitle || "Misi", { size: 9.4, style: "bold", color: NAVY, after: 0.2 });
        para((h.level || "-") + "  |  skor " + (h.score || 0) + "  |  " + (h.trials || 0) + " percobaan  |  " + Core.formatDateTime(h.finishedAt) + ((h.badges || []).length ? "  |  badge: " + h.badges.join(", ") : ""), { size: 8.3, color: MUTED, after: 1.6 });
      });
    }

    function pdfDiscussionBody() {
      var chat = room.chat || [];
      var topics = room.topics || [{ id: "umum", name: "Umum" }];
      var pinnedIds = room.pinnedIds || [];
      var counts = {};
      chat.forEach(function (c) { var k = c.topicId || "umum"; counts[k] = (counts[k] || 0) + 1; });
      var topicLine = topics.map(function (t) { return t.name + " (" + (counts[t.id] || 0) + " pesan)"; }).join("  |  ");
      muted("Topik diskusi: " + topicLine + ". Total " + chat.length + " pesan.");
      if (!chat.length) { muted("Belum ada diskusi."); return; }
      var pinnedMsgs = chat.filter(function (c) { return pinnedIds.indexOf(c.id) >= 0; });
      if (pinnedMsgs.length) {
        label("Pesan penting yang disematkan");
        pinnedMsgs.forEach(function (c) {
          var tn = topics.find(function (t) { return t.id === c.topicId; });
          ensure(10);
          para((c.fromName || "Anggota") + "  (" + (tn ? tn.name : "Umum") + ", " + Core.formatDateTime(c.ts) + ")", { size: 8.4, style: "bold", color: AMBER, after: 0.2 });
          para(c.text || "", { indent: 3 });
        });
      }
      label("Cuplikan diskusi terbaru (maks. 30 pesan terakhir)");
      chat.slice(-30).forEach(function (c) {
        var tn = topics.find(function (t) { return t.id === c.topicId; });
        ensure(6);
        para((c.fromName || "Anggota") + " [" + (tn ? tn.name : "Umum") + ", " + Core.formatDateTime(c.ts) + "]: " + (c.text || ""), { size: 8.7, indent: 3, after: 1.1 });
      });
    }

    /* ---------- Catatan kaki & nomor halaman ---------- */
    var totalPages = doc.internal.getNumberOfPages();
    for (var p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.setLineWidth(0.2);
      doc.line(ML, H - 13, W - MR, H - 13);
      setFont(7, "normal", MUTED);
      doc.text(fitPdfText(doc, "Laporan otomatis Ruang Fisika - Physics Multiplayer Lab 2.0  |  " + modeTxt + "  |  " + generatedAt + "  |  Data berasal dari aktivitas nyata ruangan " + room.code, 7, "normal", CW - 24), ML, H - 8.8);
      setFont(7, "bold", MUTED);
      doc.text("Hal. " + p + " / " + totalPages, W - MR, H - 8.8, { align: "right" });
    }
    return doc;
  }

  function exportReportPdf() {
    if (RES.pdfBusy) return;
    var room = RES.room;
    if (!room) { toast("Data ruangan belum tersedia.", "error"); return; }
    var btn = document.getElementById("btnExportPdf");
    var oldHtml = btn ? btn.innerHTML : "";
    RES.pdfBusy = true;
    if (btn) { btn.disabled = true; btn.textContent = "Menyiapkan PDF…"; }
    function restore() {
      RES.pdfBusy = false;
      if (btn) { btn.disabled = false; btn.innerHTML = oldHtml; fixIcons(btn); }
    }
    function fallback(reason, isError) {
      restore();
      toast(reason, isError ? "error" : "info");
      setTimeout(function () { try { window.print(); } catch (e) {} }, 350);
    }
    ensureJsPdf().then(function (JsPDF) {
      if (!JsPDF) { fallback("Pustaka PDF gagal dimuat (mungkin sedang offline). Dialog cetak dibuka sebagai gantinya.", false); return; }
      try {
        var doc = buildReportPdf(JsPDF, room);
        var clean = pdfSafe(room.name || "tim").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 28) || "tim";
        var filename = "Laporan-" + clean + "-" + room.code + ".pdf";
        doc.save(filename);
        restore();
        toast("Laporan PDF diunduh: " + filename, "ok");
      } catch (e) {
        fallback("Gagal menyusun PDF: " + (e && e.message ? e.message : "kesalahan tak dikenal") + ". Dialog cetak dibuka sebagai gantinya.", true);
      }
    });
  }
  function onResultsClick(ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest('[data-act="export-pdf"]') : null;
    if (t) { ev.preventDefault(); exportReportPdf(); }
  }

  /* ======================================================================
     INISIALISASI APLIKASI
     ====================================================================== */
  function initApp() {
    var page = document.body ? document.body.getAttribute("data-page") : "";
    try {
      if (page === "multiplayer") bootLanding();
      else if (page === "multiplayer-room") {
        var root = document.getElementById("mpRoot");
        if (!root) return;
        root.addEventListener("click", onRootClick);
        root.addEventListener("change", onRootChange);
        root.addEventListener("input", onRootInput);
        root.addEventListener("submit", onRootSubmit);
        root.addEventListener("focusin", onRootFocusIn);
        Rooms.on("rooms", handleRoomsEvent);
        Rooms.on("status", function () { renderSyncBar(); });
        bootRoomPage();
      }
      else if (page === "multiplayer-results") bootResultsPage();
    } catch (e) {
      if (window.console && console.error) console.error("[RFMP] initApp error:", e);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initApp);
  else initApp();
})();

