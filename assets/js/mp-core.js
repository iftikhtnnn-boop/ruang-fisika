/* ==========================================================================
   Ruang Fisika — Physics Multiplayer Lab 2.0
   mp-core.js — utilitas, katalog kasus, fisika, penilaian, grafik, dan
   lapisan sinkronisasi ruang (localStorage + BroadcastChannel + Supabase).
   --------------------------------------------------------------------------
   Mode sinkronisasi:
     • "local"    → localStorage (fn_multiplayer_rooms) + BroadcastChannel
                    (rf-multiplayer). Sinkron antar tab di browser yang sama.
     • "supabase" → tabel public.mp_rooms (jsonb) + Supabase Realtime.
                    Aktif otomatis bila RF_SUPABASE diisi & library tersedia.
   ========================================================================== */
(function () {
  "use strict";

  var STORAGE_KEY = "fn_multiplayer_rooms";
  var CHANNEL_NAME = "rf-multiplayer";
  var CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  var DEFAULT_MAX = 6;

  /* ---------- Util dasar ---------- */
  function uid(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }
  function nowISO() { return new Date().toISOString(); }
  function num(v, fallback) {
    var n = parseFloat(v);
    return isFinite(n) ? n : fallback;
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round(v, d) {
    var m = Math.pow(10, d === undefined ? 2 : d);
    return Math.round((num(v, 0) + Number.EPSILON) * m) / m;
  }
  function fmt(v, d) {
    var n = num(v, NaN);
    if (!isFinite(n)) return "—";
    try {
      return n.toLocaleString("id-ID", { minimumFractionDigits: d === undefined ? 2 : d, maximumFractionDigits: d === undefined ? 2 : d });
    } catch (e) { return n.toFixed(d === undefined ? 2 : d); }
  }
  function escapeHtml(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function escapeAttr(s) { return escapeHtml(s); }
  function lineList(text) {
    return String(text || "").split(/\r?\n/).map(function (s) { return s.replace(/^[-•*\d.\s]+/, "").trim(); }).filter(Boolean);
  }
  function initials(name) {
    var parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }
  function hueFor(str) {
    var h = 0, s = String(str || "x");
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
    return h;
  }
  function formatTime(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    try { return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; }
  }
  function formatDateTime(iso) {
    if (!iso) return "—";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    try { return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) + ", " + formatTime(iso); } catch (e) { return String(iso); }
  }
  function timeAgo(iso) {
    var t = new Date(iso || 0).getTime();
    if (!t) return "";
    var sec = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (sec < 10) return "baru saja";
    if (sec < 60) return sec + " dtk lalu";
    if (sec < 3600) return Math.floor(sec / 60) + " mnt lalu";
    return formatTime(iso);
  }
  function getVisitorIdentity() {
    try {
      if (window.RFIdentity && typeof window.RFIdentity.get === "function") {
        var id = window.RFIdentity.get();
        if (id && id.name) return { name: id.name || "", kelas: id.kelas || "" };
      }
    } catch (e) {}
    try {
      var raw = sessionStorage.getItem("fn_student") || localStorage.getItem("fn_student");
      if (raw) {
        var d = JSON.parse(raw);
        if (d && d.name) return { name: d.name || "", kelas: d.kelas || "" };
      }
    } catch (e2) {}
    return { name: "", kelas: "" };
  }
  function getQueryParams() {
    var q = {};
    try {
      location.search.replace(/^\?/, "").split("&").forEach(function (p) {
        if (!p) return;
        var kv = p.split("=");
        q[decodeURIComponent(kv[0])] = decodeURIComponent((kv[1] || "").replace(/\+/g, " "));
      });
    } catch (e) {}
    return q;
  }
  function initialsAvatar(name) { return initials(name); }

  /* ---------- Peran laboratorium & aktivitas ---------- */
  var LAB_ROLE_ORDER = ["operator", "observer", "analyst", "coordinator"];
  var LAB_ROLES = {
    operator: { key: "operator", label: "Experiment Operator", short: "Operator", icon: "flask-conical", color: "cyan", desc: "Mengatur parameter dan menjalankan eksperimen." },
    observer: { key: "observer", label: "Observation Specialist", short: "Observer", icon: "eye", color: "amber", desc: "Mengamati jalannya percobaan dan mencatat hasil pengamatan." },
    analyst: { key: "analyst", label: "Data Analyst", short: "Analyst", icon: "bar-chart", color: "violet", desc: "Mengolah data: perhitungan, grafik, dan bukti analisis." },
    coordinator: { key: "coordinator", label: "Research Coordinator", short: "Coordinator", icon: "compass", color: "emerald", desc: "Mengelola diskusi, tahapan misi, dan penyusunan solusi." }
  };
  var ACTIVITIES = {
    ready: { key: "ready", label: "Siap", icon: "check-circle", cls: "ready" },
    experiment: { key: "experiment", label: "Sedang bereksperimen", icon: "flask-conical", cls: "experiment" },
    observe: { key: "observe", label: "Sedang mengamati", icon: "eye", cls: "observe" },
    record: { key: "record", label: "Sedang mencatat", icon: "notebook-pen", cls: "record" },
    analyze: { key: "analyze", label: "Sedang menganalisis", icon: "bar-chart", cls: "analyze" },
    discuss: { key: "discuss", label: "Sedang berdiskusi", icon: "message-square", cls: "discuss" },
    done: { key: "done", label: "Selesai mengerjakan", icon: "graduation-cap", cls: "done" }
  };
  var PHASES = [
    { key: "lobby", label: "Lobby", icon: "users", desc: "Berkumpul, memilih kasus, dan membagi peran." },
    { key: "briefing", label: "Briefing", icon: "book-open", desc: "Memahami misteri, fenomena, dan tujuan." },
    { key: "prediction", label: "Prediksi", icon: "lightbulb", desc: "Menuliskan hipotesis sebelum percobaan." },
    { key: "experiment", label: "Eksperimen", icon: "flask-conical", desc: "Menjalankan percobaan dan mencatat data." },
    { key: "analysis", label: "Analisis", icon: "bar-chart", desc: "Mengolah data menjadi bukti dan grafik." },
    { key: "solution", label: "Solusi", icon: "target", desc: "Menyusun jawaban, penjelasan, dan kesimpulan." },
    { key: "conference", label: "Konferensi", icon: "audio-lines", desc: "Presentasi, tanya jawab, dan penilaian antartim." },
    { key: "completed", label: "Selesai", icon: "graduation-cap", desc: "Misi selesai — capaian dan laporan." }
  ];
  function phaseIndex(key) {
    for (var i = 0; i < PHASES.length; i++) if (PHASES[i].key === key) return i;
    return 0;
  }
  function phaseInfo(key) {
    for (var i = 0; i < PHASES.length; i++) if (PHASES[i].key === key) return PHASES[i];
    return PHASES[0];
  }
  var MEDIA = {
    air: { key: "air", label: "Udara", speed: 343, icon: "waves" },
    water: { key: "water", label: "Air", speed: 1480, icon: "waves" },
    steel: { key: "steel", label: "Baja", speed: 5000, icon: "waves" }
  };
  var EXPERIMENTS = {
    transversal: { key: "transversal", field: "gelombang", label: "Gelombang Transversal", short: "Transversal", desc: "Partikel medium bergetar tegak lurus terhadap arah rambat." },
    longitudinal: { key: "longitudinal", field: "gelombang", label: "Gelombang Longitudinal", short: "Longitudinal", desc: "Partikel medium bergetar sejajar arah rambat (kompresi & rarefaksi)." },
    interference: { key: "interference", field: "gelombang", label: "Interferensi Dua Sumber", short: "Interferensi", desc: "Dua gelombang berkoherensi bertemu dan mengalami superposisi." },
    sound: { key: "sound", field: "bunyi", label: "Eksperimen Bunyi", short: "Bunyi", desc: "Getaran sumber bunyi merambat sebagai gelombang tekanan melalui medium." }
  };
  function fieldLabel(field) { return field === "bunyi" ? "Bunyi" : "Gelombang"; }

  /* ---------- Katalog kasus (Mystery Case System) ---------- */
  var CASE_CATALOG = [
    {
      id: "danau-tenang", title: "Misteri Ombak di Danau Tenang", level: "Beginner",
      field: "gelombang", experiment: "transversal",
      story: "Para nelayan di Danau Tenang melaporkan perahu mereka bergoyang naik-turun, tetapi tidak terdorong menjauh. Mereka penasaran: ketika angin bertiup lebih kencang, gelombang datang lebih rapat. Berapa frekuensi gelombang agar jarak antarpuncak ombak tepat 2,0 m?",
      phenomenon: "Gelombang permukaan air merambat mendatar, sementara partikel air bergetar naik-turun di sekitar posisi setimbangnya.",
      question: "Berapa frekuensi yang diperlukan agar panjang gelombang menjadi 2,0 m ketika cepat rambat gelombang 4,0 m/s?",
      clues: [
        "Amati bagaimana jarak antarpuncak berubah saat frekuensi diubah.",
        "Cepat rambat gelombang di danau dianggap tetap 4,0 m/s.",
        "Periode adalah waktu yang dibutuhkan untuk satu gelombang penuh."
      ],
      goals: [
        "Mengukur periode T = 1/f pada beberapa frekuensi.",
        "Mengukur panjang gelombang λ = v/f dari visualisasi.",
        "Menemukan pengaturan yang menghasilkan λ ≈ 2,0 m."
      ],
      target: { kind: "wavelength", value: 2.0, tolerance: 0.12, unit: "m", label: "Panjang gelombang λ", requireParams: { speed: 4.0 } },
      requiredTrials: 3,
      variables: {
        independent: "Frekuensi gelombang (f)",
        dependent: "Panjang gelombang (λ) dan periode (T)",
        control: "Cepat rambat gelombang (v = 4,0 m/s) dan amplitudo"
      },
      procedure: [
        "Pilih peran tim dan baca briefing kasus.",
        "Tuliskan prediksi panjang gelombang untuk setiap frekuensi yang akan dicoba.",
        "Atur cepat rambat pada 4,0 m/s, lalu variasikan frekuensi (minimal 3 percobaan).",
        "Catat periode dan panjang gelombang setiap percobaan.",
        "Simpan grafik/perhitungan sebagai bukti, lalu susun solusi."
      ],
      concepts: ["panjang gelombang", "frekuensi", "cepat rambat", "periode", "λ", "v", "f"],
      hint: "Gunakan hubungan v = λ · f untuk memperkirakan frekuensi yang menghasilkan λ = 2,0 m pada v = 4,0 m/s."
    },
    {
      id: "menara-lonceng", title: "Nada yang Hilang di Menara Lonceng", level: "Beginner",
      field: "bunyi", experiment: "sound",
      story: "Lonceng menara tua berbunyi sumbang. Penjaga menara ingin memperbaiki sumber bunyinya agar menghasilkan nada tinggi sekitar 660 Hz, lalu memahami mengapa nada berubah ketika frekuensi getaran diubah.",
      phenomenon: "Getaran sumber bunyi menghasilkan gelombang tekanan di udara. Semakin tinggi frekuensi getaran, semakin tinggi nada yang terdengar; amplitudo memengaruhi kuat lemahnya bunyi.",
      question: "Berapa frekuensi yang harus diatur agar menghasilkan nada sekitar 660 Hz di udara, dan bagaimana bentuk gelombangnya?",
      clues: [
        "Nada tinggi berkaitan dengan frekuensi tinggi, bukan amplitudo besar.",
        "Cepat rambat bunyi di udara sekitar 343 m/s.",
        "Satu getaran penuh membentuk satu siklus gelombang."
      ],
      goals: [
        "Membandingkan nada rendah dan tinggi pada beberapa frekuensi.",
        "Mengamati bentuk gelombang bunyi pada layar osiloskop.",
        "Mencapai frekuensi 660 Hz (toleransi ±15 Hz) dan menjelaskan hubungan frekuensi dengan tinggi nada."
      ],
      target: { kind: "frequency", value: 660, tolerance: 15, unit: "Hz", label: "Frekuensi nada target" },
      requiredTrials: 3,
      variables: {
        independent: "Frekuensi sumber bunyi (f)",
        dependent: "Tinggi nada dan panjang gelombang (λ)",
        control: "Medium perambatan (udara) dan amplitudo"
      },
      procedure: [
        "Pilih peran tim dan baca briefing kasus.",
        "Prediksi bagaimana nada dan panjang gelombang berubah saat frekuensi dinaikkan.",
        "Pilih medium udara, lalu variasikan frekuensi (minimal 3 percobaan).",
        "Dengarkan nada (opsional) dan catat frekuensi, periode, serta panjang gelombang.",
        "Simpan bukti, lalu susun solusi dan kesimpulan."
      ],
      concepts: ["frekuensi", "nada", "tinggi", "amplitudo", "gelombang", "panjang gelombang"],
      hint: "Frekuensi sama dengan jumlah getaran per detik. Pada medium yang sama, λ = v / f."
    },
    {
      id: "dermaga-interferensi", title: "Interferensi di Dermaga", level: "Intermediate",
      field: "gelombang", experiment: "interference",
      story: "Dua lampu suar di dermaga berkedip dengan frekuensi sama dan memicu riak di permukaan air. Nelayan melihat pola terang dan gelap bergantian. Tim diminta menemukan pengaturan fase yang membuat kedua gelombang saling melemahkan.",
      phenomenon: "Dua gelombang berfrekuensi sama yang bertemu mengalami superposisi. Resultannya bergantung pada selisih fase: sefase memperkuat, berlawanan fase melemahkan.",
      question: "Pada selisih fase berapa dua gelombang identik saling melemahkan (interferensi destruktif), dan bagaimana pola yang teramati?",
      clues: [
        "Selisih fase 0° membuat kedua gelombang sefase dan saling memperkuat.",
        "Selisih fase 180° membuat kedua gelombang berlawanan fase.",
        "Samakan frekuensi kedua sumber terlebih dahulu agar pola stabil."
      ],
      goals: [
        "Membandingkan pola interferensi pada selisih fase 0° dan 180°.",
        "Menemukan selisih fase 180° (toleransi ±5°) dengan frekuensi kedua sumber sama.",
        "Menjelaskan syarat interferensi konstruktif dan destruktif."
      ],
      target: { kind: "phaseDiff", value: 180, tolerance: 5, unit: "°", label: "Selisih fase destruktif", requireParams: { freqEqual: true } },
      requiredTrials: 3,
      variables: {
        independent: "Selisih fase kedua sumber (Δφ)",
        dependent: "Amplitudo resultan dan pola interferensi",
        control: "Frekuensi kedua sumber (f1 = f2) dan amplitudo masing-masing sumber"
      },
      procedure: [
        "Pilih peran tim dan baca briefing kasus.",
        "Tuliskan prediksi selisih fase yang membuat gelombang saling melemahkan.",
        "Samakan frekuensi kedua sumber, lalu catat percobaan pada 0°, 90°, dan 180°.",
        "Amati bagaimana amplitudo resultan berubah pada layar interferensi.",
        "Simpan bukti dan susun penjelasan ilmiah."
      ],
      concepts: ["fase", "interferensi", "konstruktif", "destruktif", "superposisi", "resultan"],
      hint: "Untuk dua gelombang beramplitudo sama, resultan melemah saat selisih fase 180° (setengah panjang gelombang)."
    },
    {
      id: "bisikan-kolam", title: "Bisikan di Bawah Air Kolam", level: "Intermediate",
      field: "bunyi", experiment: "sound",
      story: "Seorang penyelam mendengar suara mesin perahu dari dalam kolam. Tim diminta merancang sensor bawah air yang peka terhadap bunyi berpanjang gelombang 1,50 m di dalam air.",
      phenomenon: "Cepat rambat bunyi bergantung pada medium: udara 343 m/s, air 1480 m/s, dan baja 5000 m/s. Pada frekuensi sama, bunyi merambat lebih jauh per siklus di medium yang lebih cepat.",
      question: "Frekuensi berapa yang membuat panjang gelombang bunyi di air mendekati 1,50 m?",
      clues: [
        "Di dalam air, cepat rambat bunyi 1480 m/s.",
        "Gunakan λ = v / f, sehingga f = v / λ.",
        "Bandingkan juga panjang gelombang di udara dan baja pada frekuensi yang sama."
      ],
      goals: [
        "Membandingkan panjang gelombang bunyi di udara, air, dan baja pada frekuensi sama.",
        "Menemukan frekuensi di air yang menghasilkan λ ≈ 1,50 m (toleransi ±0,06 m).",
        "Menjelaskan pengaruh medium terhadap panjang gelombang bunyi."
      ],
      target: { kind: "wavelength", value: 1.5, tolerance: 0.06, unit: "m", label: "λ bunyi di air", requireParams: { medium: "water" } },
      requiredTrials: 4,
      variables: {
        independent: "Medium perambatan (udara, air, baja) dan frekuensi",
        dependent: "Panjang gelombang bunyi (λ)",
        control: "Sumber getaran dan amplitudo"
      },
      procedure: [
        "Pilih peran tim dan baca briefing kasus.",
        "Prediksi di medium mana panjang gelombang paling panjang pada frekuensi sama.",
        "Catat minimal 4 percobaan: bandingkan udara, air, dan baja.",
        "Cari frekuensi di air yang menghasilkan λ ≈ 1,50 m.",
        "Simpan bukti dan susun penjelasan mengapa medium memengaruhi λ."
      ],
      concepts: ["medium", "air", "panjang gelombang", "frekuensi", "cepat rambat", "λ"],
      hint: "Di air v = 1480 m/s. Coba frekuensi di sekitar 1000 Hz, lalu sesuaikan."
    },
    {
      id: "terowongan-angin", title: "Getaran di Terowongan Angin", level: "Advanced",
      field: "gelombang", experiment: "longitudinal",
      story: "Sensor di terowongan angin menangkap pola rapat-renggang partikel udara. Tim harus menyetel sumber getar agar panjang gelombang longitudinal tepat 1,60 m pada cepat rambat 4,0 m/s, sekaligus mengukur periodenya.",
      phenomenon: "Gelombang longitudinal berupa kompresi (rapat) dan rarefaksi (renggang). Partikel medium bergetar sejajar arah rambat dan tidak berpindah permanen.",
      question: "Berapa frekuensi dan periode yang diperlukan agar panjang gelombang longitudinal 1,60 m dengan cepat rambat 4,0 m/s?",
      clues: [
        "Panjang gelombang λ = v / f dan periode T = 1 / f.",
        "Jaga cepat rambat tetap 4,0 m/s agar perbandingan valid.",
        "Lakukan minimal 4 percobaan untuk melihat tren λ terhadap f."
      ],
      goals: [
        "Mengukur λ dan T pada empat variasi frekuensi.",
        "Menemukan kombinasi yang mencapai λ ≈ 1,60 m (toleransi ±0,06 m).",
        "Menjelaskan mengapa partikel medium tidak berpindah permanen."
      ],
      target: { kind: "wavelength", value: 1.6, tolerance: 0.06, unit: "m", label: "λ longitudinal", requireParams: { speed: 4.0 } },
      requiredTrials: 4,
      variables: {
        independent: "Frekuensi sumber getaran (f)",
        dependent: "Panjang gelombang (λ) dan periode (T)",
        control: "Cepat rambat (v = 4,0 m/s) dan amplitudo"
      },
      procedure: [
        "Pilih peran tim dan baca briefing kasus.",
        "Prediksi frekuensi yang menghasilkan λ = 1,60 m pada v = 4,0 m/s.",
        "Atur v = 4,0 m/s, lalu catat 4 percobaan dengan frekuensi berbeda.",
        "Amati pola kompresi/rarefaksi dan ukur λ serta T.",
        "Simpan bukti, hitung, lalu susun solusi ilmiah."
      ],
      concepts: ["longitudinal", "kompresi", "rarefaksi", "panjang gelombang", "frekuensi", "periode"],
      hint: "Dari v = λ · f, frekuensi yang dicari adalah f = v / λ. Bandingkan juga T = 1 / f."
    },
    {
      id: "nada-biola", title: "Rahasia Nada Tinggi Biola", level: "Advanced",
      field: "bunyi", experiment: "sound",
      story: "Seorang pengrajin biola ingin memastikan senarnya menghasilkan nada tinggi A5 (sekitar 880 Hz). Ia juga ingin membuktikan bahwa memperbesar amplitudo hanya membuat bunyi lebih kuat, bukan lebih tinggi.",
      phenomenon: "Frekuensi menentukan tinggi nada, sedangkan amplitudo menentukan kuat lemahnya bunyi. Untuk nada murni, bentuk gelombang tetap sinusoidal ketika amplitudo diubah.",
      question: "Berapa frekuensi yang menghasilkan nada A5 (sekitar 880 Hz), dan apa pengaruh amplitudo terhadap nada tersebut?",
      clues: [
        "A4 = 440 Hz dan A5 = 880 Hz (satu oktaf lebih tinggi).",
        "Perubahan amplitudo tidak menggeser posisi puncak gelombang pada sumbu waktu.",
        "Lakukan minimal 4 percobaan untuk membandingkan frekuensi dan amplitudo."
      ],
      goals: [
        "Mencapai frekuensi sekitar 880 Hz (toleransi ±12 Hz) dengan minimal 4 percobaan.",
        "Membandingkan bentuk gelombang saat amplitudo diubah pada frekuensi tetap.",
        "Menyimpulkan hubungan frekuensi–tinggi nada dan amplitudo–kekuatan bunyi."
      ],
      target: { kind: "frequency", value: 880, tolerance: 12, unit: "Hz", label: "Frekuensi nada A5" },
      requiredTrials: 4,
      variables: {
        independent: "Frekuensi (f) dan amplitudo (A)",
        dependent: "Tinggi nada dan bentuk/amplitudo gelombang",
        control: "Medium perambatan (udara)"
      },
      procedure: [
        "Pilih peran tim dan baca briefing kasus.",
        "Prediksi hubungan frekuensi dengan tinggi nada serta amplitudo dengan kekuatan bunyi.",
        "Catat minimal 4 percobaan: variasi frekuensi dan variasi amplitudo.",
        "Amati osiloskop saat amplitudo diubah pada frekuensi tetap.",
        "Simpan bukti dan susun kesimpulan ilmiah."
      ],
      concepts: ["frekuensi", "amplitudo", "nada", "tinggi", "bunyi", "oktaf"],
      hint: "Nada A5 = 880 Hz. Amplitudo mengubah tinggi gelombang pada osiloskop, bukan jumlah siklus per detik."
    }
  ];
  function getCase(id) {
    for (var i = 0; i < CASE_CATALOG.length; i++) if (CASE_CATALOG[i].id === id) return JSON.parse(JSON.stringify(CASE_CATALOG[i]));
    return null;
  }
  function defaultTargetFor(experiment) {
    if (experiment === "sound") return { kind: "frequency", value: 440, tolerance: 10, unit: "Hz", label: "Frekuensi sumber bunyi" };
    if (experiment === "interference") return { kind: "phaseDiff", value: 180, tolerance: 5, unit: "°", label: "Selisih fase", requireParams: { freqEqual: true } };
    return { kind: "wavelength", value: 2.0, tolerance: 0.1, unit: "m", label: "Panjang gelombang" };
  }
  function defaultProcedure(experiment) {
    if (experiment === "sound") return [
      "Baca briefing kasus dan tuliskan prediksi awal.",
      "Pilih medium perambatan dan atur frekuensi serta amplitudo.",
      "Catat minimal 3 percobaan dalam tabel hasil pengamatan.",
      "Amati bentuk gelombang dan bandingkan tinggi nada.",
      "Simpan bukti, lalu susun solusi dan kesimpulan."
    ];
    if (experiment === "interference") return [
      "Baca briefing kasus dan tuliskan prediksi awal.",
      "Atur kedua sumber dengan frekuensi sama.",
      "Variasikan selisih fase dan catat amplitudo resultan.",
      "Simpan bukti pengamatan dan grafik.",
      "Susun penjelasan ilmiah dan kesimpulan."
    ];
    return [
      "Baca briefing kasus dan tuliskan prediksi awal.",
      "Atur amplitudo, frekuensi, dan cepat rambat.",
      "Catat minimal 3 percobaan dalam tabel hasil pengamatan.",
      "Amati hubungan f, λ, dan T, lalu simpan bukti.",
      "Susun solusi dan kesimpulan."
    ];
  }
  function defaultVariables(experiment) {
    if (experiment === "sound") return { independent: "Frekuensi dan amplitudo sumber bunyi", dependent: "Tinggi nada, panjang gelombang, dan bentuk gelombang", control: "Medium perambatan" };
    if (experiment === "interference") return { independent: "Selisih fase kedua sumber", dependent: "Amplitudo resultan dan pola interferensi", control: "Frekuensi dan amplitudo kedua sumber" };
    return { independent: "Frekuensi gelombang", dependent: "Panjang gelombang dan periode", control: "Cepat rambat dan amplitudo" };
  }
  function createCustomMission(input) {
    input = input || {};
    var experiment = EXPERIMENTS[input.experiment] ? input.experiment : "transversal";
    var field = experiment === "sound" ? "bunyi" : "gelombang";
    var targetKind = input.targetKind || defaultTargetFor(experiment).kind;
    var units = { wavelength: "m", frequency: "Hz", period: "s", phaseDiff: "°", speed: "m/s", amplitude: "m" };
    var labels = { wavelength: "Panjang gelombang (λ)", frequency: "Frekuensi (f)", period: "Periode (T)", phaseDiff: "Selisih fase (Δφ)", speed: "Cepat rambat (v)", amplitude: "Amplitudo (A)" };
    if (!units[targetKind]) targetKind = defaultTargetFor(experiment).kind;
    var target = {
      kind: targetKind,
      value: num(input.targetValue, NaN),
      tolerance: num(input.targetTolerance, targetKind === "frequency" ? 10 : (targetKind === "phaseDiff" ? 5 : 0.1)),
      unit: units[targetKind],
      label: labels[targetKind]
    };
    if (targetKind === "period") target.value = target.value > 0 ? target.value : 0.5;
    if (targetKind === "phaseDiff") target.requireParams = { freqEqual: true };
    if (targetKind === "wavelength" && experiment === "sound" && input.medium) target.requireParams = { medium: input.medium };
    if (targetKind === "wavelength" && (experiment === "transversal" || experiment === "longitudinal") && input.keepSpeed) target.requireParams = { speed: num(input.keepSpeed, 4.0) };
    var requiredTrials = clamp(parseInt(input.requiredTrials, 10) || 3, 1, 10);
    var clues = Array.isArray(input.clues) ? input.clues : lineList(input.clues);
    var goals = Array.isArray(input.goals) ? input.goals : lineList(input.goals);
    if (!clues.length) clues = ["Amati perubahan besaran saat parameter diubah.", "Gunakan hubungan fisika yang sesuai: v = λ · f, T = 1/f."];
    if (!goals.length) goals = ["Melakukan minimal " + requiredTrials + " percobaan.", "Mencapai target: " + labels[targetKind] + " = " + fmt(target.value, 2) + " " + units[targetKind] + ".", "Menjelaskan hasil berdasarkan bukti."];
    return {
      id: "custom-" + uid("case"),
      custom: true,
      title: String(input.title || "").trim() || "Kasus Penelitian Kustom",
      level: ["Beginner", "Intermediate", "Advanced"].indexOf(input.level) >= 0 ? input.level : "Intermediate",
      field: field, experiment: experiment,
      story: String(input.story || "").trim() || "Tim diminta menyelidiki fenomena fisika melalui eksperimen terkontrol.",
      phenomenon: String(input.phenomenon || "").trim() || String(input.story || "").trim() || "Fenomena gelombang/bunyi yang diselidiki melalui percobaan.",
      question: String(input.question || "").trim() || "Bagaimana pengaruh variabel bebas terhadap hasil percobaan?",
      clues: clues, goals: goals,
      target: target, requiredTrials: requiredTrials,
      variables: {
        independent: String(input.independent || "").trim() || defaultVariables(experiment).independent,
        dependent: String(input.dependent || "").trim() || defaultVariables(experiment).dependent,
        control: String(input.control || "").trim() || defaultVariables(experiment).control
      },
      procedure: defaultProcedure(experiment),
      concepts: field === "bunyi" ? ["frekuensi", "amplitudo", "nada", "bunyi", "panjang gelombang", "medium"] : ["gelombang", "frekuensi", "panjang gelombang", "cepat rambat", "periode", "fase", "λ"],
      hint: "Rumus dasar: v = λ · f, T = 1/f.",
      createdAt: nowISO()
    };
  }

  /* ---------- Fisika & hasil percobaan ---------- */
  function pitchInfo(f) {
    f = num(f, 440);
    var names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    var midi = Math.round(69 + 12 * Math.log(f / 440) / Math.LN2);
    var idx = ((midi % 12) + 12) % 12;
    var note = names[idx] + (Math.floor(midi / 12) - 1);
    var level = f >= 523.25 ? "Tinggi" : (f >= 261.63 ? "Sedang" : "Rendah");
    return { note: note, level: level, desc: "nada " + level.toLowerCase(), midi: midi };
  }
  function defaultParams(experiment) {
    var p = {
      experiment: experiment || "transversal",
      running: false, lockParams: false,
      amplitude: 1.2, frequency: 2.0, speed: 4.0,
      phaseDiff: 0, amp1: 1.0, amp2: 1.0, freq1: 2.0, freq2: 2.0,
      medium: "air"
    };
    if (experiment === "sound") { p.frequency = 440; p.amplitude = 0.6; p.speed = MEDIA.air.speed; p.medium = "air"; }
    if (experiment === "interference") { p.frequency = 2.0; p.speed = 4.0; p.freq1 = 2.0; p.freq2 = 2.0; p.phaseDiff = 0; }
    return p;
  }
  function computeResults(params, experiment) {
    params = params || {};
    experiment = EXPERIMENTS[experiment] ? experiment : (params.experiment || "transversal");
    var res = { experiment: experiment, amplitude: num(params.amplitude, 1) };
    if (experiment === "sound") {
      var med = MEDIA[params.medium] ? params.medium : "air";
      var v = MEDIA[med].speed;
      var f = clamp(num(params.frequency, 440), 20, 20000);
      res.frequency = f; res.period = 1 / f; res.speed = v; res.wavelength = v / f;
      res.medium = med; res.mediumLabel = MEDIA[med].label; res.amplitude = num(params.amplitude, 0.6);
      res.pitch = pitchInfo(f);
      return res;
    }
    if (experiment === "interference") {
      var f1 = num(params.freq1, 2), f2 = num(params.freq2, 2);
      var a1 = num(params.amp1, 1), a2 = num(params.amp2, 1);
      var pd = ((num(params.phaseDiff, 0) % 360) + 360) % 360;
      var sp = num(params.speed, 4);
      var rad = pd * Math.PI / 180;
      var ares = Math.sqrt(a1 * a1 + a2 * a2 + 2 * a1 * a2 * Math.cos(rad));
      var coherent = Math.abs(f1 - f2) < 0.001;
      var type = !coherent ? "tidak koheren" : (Math.abs(Math.cos(rad) - 1) < 0.03 ? "konstruktif maksimum" : (Math.abs(Math.cos(rad) + 1) < 0.03 ? "destruktif minimum" : "parsial"));
      res.frequency = f1; res.period = f1 > 0 ? 1 / f1 : 0; res.speed = sp; res.wavelength = f1 > 0 ? sp / f1 : 0;
      res.freq1 = f1; res.freq2 = f2; res.amp1 = a1; res.amp2 = a2; res.phaseDiff = pd;
      res.amplitudeResultant = ares; res.ampMax = a1 + a2; res.ampMin = Math.abs(a1 - a2);
      res.coherent = coherent; res.superposition = type; res.amplitude = a1;
      return res;
    }
    var ff = num(params.frequency, 2), vv = num(params.speed, 4);
    res.frequency = ff; res.period = ff > 0 ? 1 / ff : 0; res.speed = vv; res.wavelength = ff > 0 ? vv / ff : 0;
    res.amplitude = num(params.amplitude, 1.2);
    return res;
  }
  function evaluateTrial(mission, trial) {
    var t = mission && mission.target;
    if (!t || !trial) return { achieved: false, actual: null, diff: null, reqOk: false };
    var res = trial.results || {};
    var p = trial.params || {};
    var actual = null;
    switch (t.kind) {
      case "wavelength": actual = res.wavelength; break;
      case "frequency": actual = res.frequency !== undefined ? res.frequency : p.frequency; break;
      case "period": actual = res.period; break;
      case "speed": actual = res.speed; break;
      case "phaseDiff": actual = res.phaseDiff !== undefined ? res.phaseDiff : p.phaseDiff; break;
      case "amplitude": actual = res.amplitude !== undefined ? res.amplitude : p.amplitude; break;
      default: actual = null;
    }
    var reqOk = true;
    var req = t.requireParams || {};
    if (req.medium && (p.medium || res.medium) !== req.medium) reqOk = false;
    if (req.speed !== undefined) {
      var sp = p.speed !== undefined ? p.speed : res.speed;
      if (Math.abs(num(sp, NaN) - req.speed) > 0.001) reqOk = false;
    }
    if (req.freqEqual && !(res.coherent === true || Math.abs(num(p.freq1, NaN) - num(p.freq2, NaN)) < 0.001)) reqOk = false;
    if (actual === null || actual === undefined || isNaN(actual)) return { achieved: false, actual: null, diff: null, reqOk: reqOk, unit: t.unit || "", label: t.label || t.kind, targetValue: t.value };
    var diff = Math.abs(actual - t.value);
    var tol = t.tolerance !== undefined ? t.tolerance : 0.1;
    return {
      achieved: reqOk && diff <= tol + 1e-9,
      actual: actual, diff: diff, tolerance: tol, reqOk: reqOk,
      label: t.label || t.kind, unit: t.unit || "", targetValue: t.value
    };
  }
  function targetProgress(room) {
    var mission = room.mission, trials = room.trials || [];
    if (!mission) return { hits: 0, best: null, achieved: false, label: "", unit: "", target: null };
    var t = mission.target || {};
    var best = null, hits = 0;
    trials.forEach(function (tr) {
      var ev = evaluateTrial(mission, tr);
      if (ev.achieved) hits++;
      if (ev.actual !== null && ev.diff !== null && (!best || ev.diff < best.diff)) best = { actual: ev.actual, diff: ev.diff, trial: tr, reqOk: ev.reqOk };
    });
    return { hits: hits, best: best, achieved: hits > 0, label: t.label || t.kind, unit: t.unit || "", target: t };
  }
  function resultValue(res, kind) {
    res = res || {};
    if (kind === "frequency") return res.frequency;
    if (kind === "wavelength") return res.wavelength;
    if (kind === "period") return res.period;
    if (kind === "speed") return res.speed;
    if (kind === "phaseDiff") return res.phaseDiff;
    if (kind === "amplitude") return res.amplitude;
    return null;
  }

  /* ---------- Bukti & pemeriksaan solusi ---------- */
  var EVIDENCE_TYPES = {
    observation: { label: "Pengamatan", icon: "eye", color: "amber" },
    table: { label: "Tabel percobaan", icon: "layout-dashboard", color: "cyan" },
    graph: { label: "Grafik", icon: "bar-chart", color: "violet" },
    calculation: { label: "Perhitungan", icon: "layers", color: "cyan" },
    image: { label: "Gambar / Dokumentasi", icon: "image", color: "emerald" },
    discussion: { label: "Catatan diskusi", icon: "message-square", color: "amber" },
    hypothesis: { label: "Hipotesis awal", icon: "lightbulb", color: "violet" }
  };
  function collectEvidence(room) {
    var out = [];
    (room.evidence || []).forEach(function (e) {
      out.push(Object.assign({}, e, { auto: false }));
    });
    (room.predictions || []).forEach(function (p) {
      var val = (p.value !== null && p.value !== undefined && p.value !== "") ? " (prediksi numerik: " + p.value + ")" : "";
      out.push({
        id: "pred_" + p.id, type: "hypothesis", auto: true,
        title: "Hipotesis awal — " + (p.byName || "Anggota"),
        content: String(p.text || "") + val,
        by: p.by, byName: p.byName, ts: p.ts
      });
    });
    if ((room.trials || []).length) {
      var last = room.trials[room.trials.length - 1];
      out.push({
        id: "table_trials", type: "table", auto: true,
        title: "Tabel hasil percobaan",
        content: (room.trials || []).length + " percobaan tercatat. Klik untuk melihat rincian pada laporan.",
        by: "tim", byName: "Tim peneliti", ts: last.ts,
        data: { trials: room.trials || [] }
      });
    }
    return out;
  }
  function checkSolution(room) {
    var s = room.solution || {};
    var mission = room.mission;
    var answer = String(s.answer || "").trim();
    var expl = String(s.explanation || "").trim();
    var concl = String(s.conclusion || "").trim();
    var allEv = collectEvidence(room);
    var byId = {};
    allEv.forEach(function (e) { byId[e.id] = e; });
    var selectedIds = Array.isArray(s.evidenceIds) ? s.evidenceIds : [];
    var valid = [], invalid = [];
    selectedIds.forEach(function (id) { if (byId[id]) valid.push(byId[id]); else invalid.push(id); });
    var types = {};
    valid.forEach(function (e) { types[e.type] = true; });
    var typeCount = Object.keys(types).length;
    var dataSelected = valid.some(function (e) { return e.type !== "hypothesis"; });
    var trials = room.trials || [];
    var req = mission ? (mission.requiredTrials || 3) : 3;
    var hit = mission ? trials.some(function (tr) { return evaluateTrial(mission, tr).achieved; }) : false;
    var concepts = (mission && mission.concepts && mission.concepts.length) ? mission.concepts : ["gelombang", "bunyi", "frekuensi", "panjang gelombang", "cepat rambat"];
    var hay = (answer + " " + expl + " " + concl).toLowerCase();
    var keywordHit = concepts.some(function (k) { return hay.indexOf(String(k).toLowerCase()) >= 0; });
    var checks = [
      { id: "answer", label: "Jawaban akhir terisi (minimal 12 karakter)", ok: answer.length >= 12, required: true, weight: 15 },
      { id: "explanation", label: "Penjelasan ilmiah memadai (min. 40 karakter) dan memuat konsep fisika terkait", ok: expl.length >= 40 && keywordHit, required: true, weight: 25 },
      { id: "conclusion", label: "Kesimpulan terisi (minimal 20 karakter)", ok: concl.length >= 20, required: true, weight: 15 },
      { id: "evidence", label: "Minimal 1 bukti pendukung dipilih", ok: valid.length >= 1, required: true, weight: 15 },
      { id: "multipleEvidence", label: "Minimal 2 bukti dari jenis berbeda dipilih", ok: typeCount >= 2, required: false, weight: 10 },
      { id: "trials", label: "Jumlah percobaan memenuhi target misi (" + req + " percobaan)", ok: trials.length >= req, required: true, weight: 10 },
      { id: "target", label: "Data percobaan mencapai target misi", ok: hit, required: true, weight: 10 },
      { id: "consistency", label: "Bukti terpilih tersedia dan memuat data pendukung (bukan hanya hipotesis)", ok: invalid.length === 0 && dataSelected, required: false, weight: 5 }
    ];
    var earned = 0, totalW = 0, passedCount = 0;
    checks.forEach(function (c) { totalW += c.weight; if (c.ok) { earned += c.weight; passedCount++; } });
    var warnings = [];
    if (mission) {
      if (trials.length < req) warnings.push("Percobaan baru " + trials.length + " dari " + req + " yang diminta.");
      if (trials.length > 0 && !hit) warnings.push("Belum ada data percobaan yang mencapai target misi — periksa kembali konsistensi jawaban dengan data.");
      if (invalid.length) warnings.push(invalid.length + " bukti terpilih sudah tidak tersedia dan diabaikan.");
      if (answer.length >= 12 && !keywordHit) warnings.push("Penjelasan belum memuat istilah fisika yang relevan dengan kasus.");
    }
    return {
      checks: checks, passedRequired: checks.every(function (c) { return !c.required || c.ok; }),
      complete: checks.every(function (c) { return c.ok; }),
      passedCount: passedCount, total: checks.length,
      score: totalW ? Math.round(earned / totalW * 100) : 0,
      validEvidence: valid, invalidIds: invalid, warnings: warnings,
      disclaimer: "Sistem hanya memeriksa kelengkapan dan keterkaitan bukti, bukan memverifikasi kebenaran ilmiah jawaban secara otomatis."
    };
  }
  function contributionStats(room) {
    var stats = {}, order = [];
    function ensure(id, name, labRole, role) {
      if (!id) id = "?" + (name || "anon");
      if (!stats[id]) {
        stats[id] = { id: id, name: name || "Anggota", labRole: labRole || "operator", role: role || "member", predictions: 0, trials: 0, evidence: 0, messages: 0, board: 0, total: 0 };
        order.push(id);
      } else {
        if (name) stats[id].name = name;
        if (labRole) stats[id].labRole = labRole;
      }
      return stats[id];
    }
    (room.members || []).forEach(function (m) { ensure(m.id, m.name, m.labRole, m.role); });
    (room.predictions || []).forEach(function (p) { ensure(p.by, p.byName).predictions++; });
    (room.trials || []).forEach(function (t) { ensure(t.by, t.byName).trials++; });
    (room.evidence || []).forEach(function (e) { ensure(e.by, e.byName).evidence++; });
    (room.chat || []).forEach(function (c) { if (c.from) ensure(c.from, c.fromName).messages++; });
    ((room.board && room.board.items) || []).forEach(function (b) { if (b.by) ensure(b.by, b.byName).board++; });
    var list = order.map(function (id) {
      var s = stats[id];
      s.total = Math.round(s.trials * 20 + s.evidence * 20 + s.predictions * 10 + s.messages * 5 + s.board * 5);
      return s;
    });
    list.sort(function (a, b) { return b.total - a.total; });
    return list;
  }
  function computeScore(room) {
    var mission = room.mission;
    var trials = room.trials || [];
    var evidence = room.evidence || [];
    var members = room.members || [];
    var req = mission ? (mission.requiredTrials || 3) : 3;
    function evCount(type) { return evidence.filter(function (e) { return e.type === type; }).length; }

    /* 1. Ketepatan eksperimen */
    var expAccuracy = 0;
    if (mission) {
      var hits = trials.filter(function (tr) { return evaluateTrial(mission, tr).achieved; }).length;
      if (hits > 0) expAccuracy = 55 + 25 * Math.min(1, hits / Math.max(1, Math.min(req, hits > 0 ? req : 1))) + 20 * Math.min(1, trials.length / req);
      else expAccuracy = 45 * Math.min(1, trials.length / req) + (trials.length ? 10 : 0);
      expAccuracy = Math.round(clamp(expAccuracy, 0, 100));
    }

    /* 2. Kualitas pengamatan */
    var noted = trials.filter(function (tr) { return String(tr.note || "").trim().length >= 10; }).length;
    var observation = clamp(
      (trials.length >= req ? 20 : (trials.length ? 10 : 0)) +
      Math.min(36, noted * 12) +
      Math.min(44, evCount("observation") * 22),
      0, 100
    );
    observation = Math.round(observation);

    /* 3. Ketepatan analisis */
    var calcs = evidence.filter(function (e) { return e.type === "calculation"; });
    var formulaMention = calcs.some(function (c) { return /λ|lambda|v\s*=|f\s*=|T\s*=|÷|\//i.test(String(c.content || "") + " " + String(c.title || "") + " " + JSON.stringify(c.data || {})); });
    var analysis = clamp(
      Math.min(60, calcs.length * 30) +
      Math.min(25, evCount("graph") * 25) +
      (trials.length >= 2 ? 10 : 0) +
      (formulaMention ? 5 : 0),
      0, 100
    );
    analysis = Math.round(analysis);

    /* 4. Kerja sama */
    var contributors = contributionStats(room).filter(function (c) { return (c.trials + c.evidence + c.messages + c.predictions + c.board) > 0; });
    var rolesUsed = {};
    contributors.forEach(function (c) { rolesUsed[c.labRole || "operator"] = true; });
    var roleCount = Object.keys(rolesUsed).length;
    var msgs = (room.chat || []).length;
    var pinned = (room.pinnedIds || []).length;
    var topics = (room.topics || []).length;
    var collaboration = clamp(
      roleCount * 14 +
      Math.min(24, msgs * 2) +
      Math.min(12, pinned * 6) +
      (topics > 1 ? 8 : 0) +
      (contributors.length >= 2 ? 14 : 0) +
      ((room.peerReviews || []).length ? 14 : 0),
      0, 100
    );
    collaboration = Math.round(collaboration);

    /* 5. Partisipasi anggota (keaktifan merata, bukan kecepatan) */
    var stats = contributionStats(room);
    var totals = stats.map(function (s) { return s.total; });
    var active = totals.filter(function (t) { return t > 0; }).length;
    var participation = 0;
    if (stats.length && active > 0) {
      var mean = totals.reduce(function (a, b) { return a + b; }, 0) / totals.length;
      var variance = totals.reduce(function (a, b) { return a + Math.pow(b - mean, 2); }, 0) / totals.length;
      var cv = mean > 0 ? Math.sqrt(variance) / mean : 0;
      var balance = stats.length > 1 ? clamp(1 - cv, 0, 1) : 1;
      participation = Math.round(100 * (0.55 * (active / stats.length) + 0.45 * balance));
    }

    /* 6. Kualitas solusi */
    var sol = checkSolution(room);
    var solutionQuality = sol.score;

    var total = Math.round(expAccuracy * 0.25 + observation * 0.15 + analysis * 0.20 + collaboration * 0.15 + participation * 0.10 + solutionQuality * 0.15);
    var badges = [
      { id: "best-research", name: "Best Research Team", icon: "graduation-cap", desc: "Tim riset terbaik: target eksperimen tercapai dan solusi lengkap.", earned: total >= 80 && expAccuracy >= 75 && sol.passedRequired && sol.complete },
      { id: "accurate-observer", name: "Accurate Observer", icon: "eye", desc: "Pengamatan teliti: data dan catatan pengamatan berkualitas.", earned: observation >= 75 },
      { id: "critical-thinker", name: "Critical Thinker", icon: "lightbulb", desc: "Analisis kritis: perhitungan, grafik, dan penjelasan ilmiah kuat.", earned: analysis >= 75 && calcs.length >= 1 },
      { id: "best-collaboration", name: "Best Collaboration", icon: "users", desc: "Kerja sama hebat: peran beragam dan partisipasi merata antar anggota.", earned: collaboration >= 65 && participation >= 60 && contributors.length >= 2 }
    ];
    return {
      total: clamp(total, 0, 100),
      parts: {
        experiment: Math.round(expAccuracy), observation: Math.round(observation), analysis: Math.round(analysis),
        collaboration: Math.round(collaboration), participation: Math.round(participation), solution: Math.round(solutionQuality)
      },
      partLabels: {
        experiment: "Ketepatan eksperimen", observation: "Kualitas pengamatan", analysis: "Ketepatan analisis",
        collaboration: "Kerja sama", participation: "Partisipasi anggota", solution: "Kualitas solusi"
      },
      badges: badges, stats: stats, contributions: contributors,
      solution: sol,
      disclaimer: "Penilaian dihitung dari data aktivitas nyata tim dan tidak memakai kecepatan/waktu sebagai faktor. Ini bukan verifikasi kebenaran ilmiah otomatis."
    };
  }
  function missionProgress(room) {
    var mission = room.mission;
    var preds = room.predictions || [];
    var trials = room.trials || [];
    var req = mission ? (mission.requiredTrials || 3) : 3;
    var hits = mission ? trials.filter(function (t) { return evaluateTrial(mission, t).achieved; }).length : 0;
    var manualEv = room.evidence || [];
    var sol = checkSolution(room);
    var published = phaseIndex(room.phase) >= phaseIndex("conference") && !!(room.solution && room.solution.publishedAt);
    var steps = [
      { key: "mission", label: "Kasus dipilih", ok: !!mission, weight: 10, detail: mission ? mission.title : "belum" },
      { key: "prediction", label: "Prediksi awal", ok: preds.length >= 1, weight: 10, detail: preds.length + " prediksi" },
      { key: "trials", label: "Percobaan", ok: trials.length >= req, weight: 20, detail: Math.min(trials.length, req) + "/" + req, partial: Math.min(1, trials.length / Math.max(1, req)) },
      { key: "target", label: "Target tercapai", ok: hits >= 1, weight: 15, detail: hits ? hits + " percobaan cocok" : "belum" },
      { key: "evidence", label: "Bukti terkumpul", ok: manualEv.length >= 2, weight: 15, detail: manualEv.length + " bukti" },
      { key: "solution", label: "Solusi lengkap", ok: sol.passedRequired, weight: 20, detail: sol.passedCount + "/" + sol.total + " cek" },
      { key: "publish", label: "Dipublikasikan", ok: published, weight: 10, detail: published ? "konferensi" : "belum" }
    ];
    var pct = 0;
    steps.forEach(function (s) { pct += s.weight * (s.ok ? 1 : (s.partial || 0)); });
    return {
      percent: Math.round(clamp(pct, 0, 100)), steps: steps, trials: trials.length, requiredTrials: req,
      targetHits: hits, predictions: preds.length, evidenceCount: manualEv.length,
      solutionPassed: sol.passedRequired, solutionComplete: sol.complete, checklistPassed: sol.passedCount, checklistTotal: sol.total
    };
  }

  /* ---------- Grafik percobaan (canvas) ---------- */
  var Chart = (function () {
    var UNITS = { wavelength: "m", frequency: "Hz", period: "s", phaseDiff: "°", speed: "m/s", amplitude: "m" };
    var LABELS = { wavelength: "Panjang gelombang λ", frequency: "Frekuensi f", period: "Periode T", phaseDiff: "Selisih fase Δφ", speed: "Cepat rambat v", amplitude: "Amplitudo A" };
    function metricFor(room) {
      var mission = room && room.mission;
      var kind = mission && mission.target && mission.target.kind;
      if (!kind) kind = "wavelength";
      if (!UNITS[kind]) kind = "wavelength";
      var target = mission && mission.target && mission.target.kind === kind ? mission.target.value : null;
      return { kind: kind, label: LABELS[kind], unit: UNITS[kind], target: target };
    }
    function paint(ctx, w, h, room) {
      room = room || {};
      var trials = room.trials || [];
      var metric = metricFor(room);
      var bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#0a1930"); bg.addColorStop(1, "#0d2440");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
      var padL = Math.max(38, w * 0.085), padR = 14, padT = 36, padB = 34;
      var pw = w - padL - padR, ph = h - padT - padB;
      ctx.fillStyle = "rgba(226,232,240,0.92)";
      ctx.font = "600 " + Math.max(11, Math.round(w * 0.022)) + "px Inter, Segoe UI, sans-serif";
      ctx.fillText(metric.label + " per percobaan", padL, 22);
      ctx.fillStyle = "rgba(148,163,184,0.85)";
      ctx.font = "500 " + Math.max(9, Math.round(w * 0.017)) + "px 'JetBrains Mono', Consolas, monospace";
      ctx.textAlign = "right";
      ctx.fillText("satuan: " + metric.unit, w - padR, 22);
      ctx.textAlign = "left";
      if (!trials.length) {
        ctx.strokeStyle = "rgba(148,163,184,0.22)"; ctx.lineWidth = 1; ctx.setLineDash([4, 5]);
        ctx.strokeRect(padL, padT, pw, ph); ctx.setLineDash([]);
        ctx.fillStyle = "rgba(148,163,184,0.85)";
        ctx.font = "500 " + Math.max(11, Math.round(w * 0.024)) + "px Inter, Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Belum ada data percobaan", w / 2, padT + ph / 2);
        ctx.textAlign = "left";
        return;
      }
      var pts = trials.map(function (tr, i) {
        var v = resultValue(tr.results, metric.kind);
        var ev = room.mission ? evaluateTrial(room.mission, tr) : { achieved: false };
        return { i: i, value: isFinite(v) ? v : 0, achieved: !!ev.achieved, tr: tr };
      });
      var shown = pts.slice(-10);
      var maxV = 0;
      shown.forEach(function (p) { if (p.value > maxV) maxV = p.value; });
      if (metric.target !== null && metric.target !== undefined) maxV = Math.max(maxV, metric.target);
      var yMax = Math.max(0.1, maxV * 1.18);
      ctx.strokeStyle = "rgba(148,163,184,0.16)"; ctx.fillStyle = "rgba(148,163,184,0.72)"; ctx.lineWidth = 1;
      ctx.font = "500 " + Math.max(8, Math.round(w * 0.015)) + "px 'JetBrains Mono', Consolas, monospace";
      for (var g = 0; g <= 4; g++) {
        var yv = yMax * g / 4;
        var y = padT + ph - (g / 4) * ph;
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + pw, y); ctx.stroke();
        ctx.textAlign = "right";
        ctx.fillText(fmt(yv, yv >= 100 ? 0 : 2), padL - 6, y + 3);
      }
      ctx.textAlign = "left";
      ctx.strokeStyle = "rgba(148,163,184,0.45)";
      ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + ph); ctx.lineTo(padL + pw, padT + ph); ctx.stroke();
      var n = shown.length;
      var slot = pw / n;
      var barW = Math.max(8, Math.min(46, slot * 0.55));
      shown.forEach(function (p, idx) {
        var x = padL + slot * idx + (slot - barW) / 2;
        var bh = Math.max(2, (p.value / yMax) * ph);
        var y = padT + ph - bh;
        var grad = ctx.createLinearGradient(0, y, 0, padT + ph);
        if (p.achieved) { grad.addColorStop(0, "rgba(52,211,153,0.98)"); grad.addColorStop(1, "rgba(5,150,105,0.72)"); }
        else { grad.addColorStop(0, "rgba(34,211,238,0.98)"); grad.addColorStop(1, "rgba(8,145,178,0.7)"); }
        ctx.fillStyle = grad;
        var rr = Math.min(5, barW / 2);
        ctx.beginPath();
        ctx.moveTo(x, padT + ph); ctx.lineTo(x, y + rr);
        ctx.quadraticCurveTo(x, y, x + rr, y); ctx.lineTo(x + barW - rr, y);
        ctx.quadraticCurveTo(x + barW, y, x + barW, y + rr); ctx.lineTo(x + barW, padT + ph);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = p.achieved ? "#6ee7b7" : "#67e8f9";
        ctx.font = "600 " + Math.max(8, Math.round(w * 0.0155)) + "px 'JetBrains Mono', Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(fmt(p.value, p.value >= 100 ? 0 : 2), x + barW / 2, Math.max(padT + 9, y - 4));
        ctx.fillStyle = "rgba(203,213,225,0.85)";
        ctx.font = "500 " + Math.max(8, Math.round(w * 0.0145)) + "px Inter, Segoe UI, sans-serif";
        ctx.fillText("#" + (p.i + 1), x + barW / 2, padT + ph + 13);
        if (slot > 44) {
          var f = p.tr.results && p.tr.results.frequency;
          if (isFinite(f)) ctx.fillText("f=" + fmt(f, f >= 100 ? 0 : 1), x + barW / 2, padT + ph + 26);
        }
        ctx.textAlign = "left";
      });
      if (metric.target !== null && metric.target !== undefined) {
        var ty = padT + ph - (Math.min(metric.target, yMax) / yMax) * ph;
        ctx.strokeStyle = "rgba(251,191,36,0.95)"; ctx.lineWidth = 1.6; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(padL, ty); ctx.lineTo(padL + pw, ty); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = "#fcd34d";
        ctx.font = "600 " + Math.max(8, Math.round(w * 0.016)) + "px 'JetBrains Mono', Consolas, monospace";
        ctx.textAlign = "right";
        ctx.fillText("target " + fmt(metric.target, metric.target >= 100 ? 0 : 2) + " " + metric.unit, padL + pw - 4, Math.max(padT + 11, ty - 5));
        ctx.textAlign = "left";
      }
      ctx.fillStyle = "rgba(110,231,183,0.95)";
      ctx.fillRect(padL + pw - 122, 14, 9, 9);
      ctx.fillStyle = "rgba(148,163,184,0.9)";
      ctx.font = "500 " + Math.max(8, Math.round(w * 0.015)) + "px Inter, Segoe UI, sans-serif";
      ctx.fillText("mencapai target", padL + pw - 108, 23);
    }
    function render(canvas, room) {
      if (!canvas) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var rect = canvas.getBoundingClientRect();
      var w = Math.max(260, Math.round(rect.width || canvas.clientWidth || 520));
      var h = Math.max(170, Math.round(rect.height || canvas.clientHeight || 230));
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      var ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      paint(ctx, w, h, room);
    }
    function toDataURL(room, width, height) {
      var c = document.createElement("canvas");
      c.width = width || 640; c.height = height || 300;
      var ctx = c.getContext("2d");
      paint(ctx, c.width, c.height, room);
      try { return c.toDataURL("image/jpeg", 0.82); } catch (e) { return ""; }
    }
    return { metricFor: metricFor, paint: paint, render: render, toDataURL: toDataURL };
  })();

  /* ---------- Lapisan ruang (localStorage + BroadcastChannel + Supabase) ---------- */
  var ONLINE_WINDOW_MS = 75000;
  var clientId = (function () {
    try {
      var stored = sessionStorage.getItem("rf_mp_client_id");
      if (stored) return stored;
      var id = uid("c");
      sessionStorage.setItem("rf_mp_client_id", id);
      return id;
    } catch (e) { return uid("c"); }
  })();
  var myRoomCode = null;
  var listeners = [];
  var channel = null;
  var pushChains = {};

  function on(evt, fn) { listeners.push({ evt: evt, fn: fn }); return fn; }
  function off(evt, fn) { listeners = listeners.filter(function (l) { return !(l.evt === evt && l.fn === fn); }); }
  function emit(evt, data) {
    listeners.slice().forEach(function (l) {
      if (l.evt !== evt) return;
      try { l.fn(data); } catch (e) { if (window.console && console.warn) console.warn("[RFMP]", e); }
    });
  }

  function loadAll() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      var data = JSON.parse(raw);
      return data && typeof data === "object" && !Array.isArray(data) ? data : {};
    } catch (e) { return {}; }
  }
  function saveAll(rooms) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms)); return true; }
    catch (e) { emit("storage-error", { error: e }); return false; }
  }
  function saveRoomLocal(room) {
    var rooms = loadAll(); rooms[room.code] = room;
    return saveAll(rooms);
  }
  function uniqueCode(rooms) {
    var code;
    do { code = ""; for (var i = 0; i < 6; i++) code += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length)); } while (rooms[code]);
    return code;
  }
  function addLog(room, who, what, type, extra) {
    var entry = Object.assign({ id: uid("log"), who: who || "Sistem", what: what, type: type || "info", ts: nowISO() }, extra || {});
    room.log.push(entry);
    if (room.log.length > 320) room.log = room.log.slice(-320);
    return entry;
  }
  function memberOf(room, id) {
    id = id || clientId;
    return (room.members || []).find(function (m) { return m.id === id; }) || null;
  }
  function isMemberOnline(m) {
    if (!m || m.online === false) return false;
    if (m.id === clientId) return true;
    if (!m.lastSeen) return true;
    var t = new Date(m.lastSeen).getTime();
    return !isFinite(t) || (Date.now() - t) < ONLINE_WINDOW_MS;
  }
  function nextLabRole(room, excludeId) {
    var counts = { operator: 0, observer: 0, analyst: 0, coordinator: 0 };
    (room.members || []).forEach(function (m) {
      if (m.id === excludeId) return;
      if (m.labRole && counts[m.labRole] !== undefined) counts[m.labRole]++;
    });
    var best = LAB_ROLE_ORDER[0], bestN = Infinity;
    LAB_ROLE_ORDER.forEach(function (r) { if (counts[r] < bestN) { bestN = counts[r]; best = r; } });
    return best;
  }
  function makeMember(name, role, labRole, id) {
    return {
      id: id || clientId, name: name, role: role || "member", labRole: labRole || "operator",
      online: true, joinedAt: nowISO(), lastSeen: nowISO(), isChanging: false,
      activity: { key: "ready", ts: nowISO() }
    };
  }
  function normalizeRoom(room) {
    if (!room || typeof room !== "object") return room;
    room.experiment = EXPERIMENTS[room.experiment] ? room.experiment : "transversal";
    if (!room.params) room.params = defaultParams(room.experiment);
    if (!EXPERIMENTS[room.params.experiment]) room.params.experiment = room.experiment;
    room.members = Array.isArray(room.members) ? room.members : [];
    room.members.forEach(function (m) {
      if (m.id === room.hostClientId) m.role = "host";
      if (!LAB_ROLES[m.labRole]) {
        var legacy = { "adjuster-freq": "operator", "adjuster-amp": "operator", observer: "observer" };
        m.labRole = legacy[m.role] || nextLabRole({ members: room.members }, m.id);
      }
      if (!m.activity) m.activity = { key: "ready", ts: m.joinedAt || nowISO() };
      if (!m.lastSeen) m.lastSeen = m.joinedAt || nowISO();
      if (m.online !== false) m.online = true;
    });
    if (!room.hostClientId) {
      var h = room.members.find(function (m) { return m.role === "host"; });
      room.hostClientId = h ? h.id : "";
    }
    room.phase = PHASES.some(function (p) { return p.key === room.phase; }) ? room.phase : "lobby";
    room.mission = room.mission || null;
    room.predictions = room.predictions || [];
    room.trials = room.trials || [];
    room.evidence = room.evidence || [];
    room.board = room.board && Array.isArray(room.board.items) ? room.board : { items: [], rev: 0 };
    room.solution = Object.assign({ answer: "", explanation: "", conclusion: "", evidenceIds: [] }, room.solution || {});
    if (!Array.isArray(room.solution.evidenceIds)) room.solution.evidenceIds = [];
    room.pinnedIds = room.pinnedIds || [];
    room.topics = (room.topics && room.topics.length) ? room.topics : [{ id: "umum", name: "Umum" }];
    room.chat = (room.chat || []).map(function (c) { if (c.topicId === undefined) c.topicId = "umum"; return c; });
    if (room.chat.length > 300) room.chat = room.chat.slice(-300);
    room.typing = room.typing || {};
    room.hands = room.hands || [];
    room.peerReviews = room.peerReviews || [];
    room.conferenceQuestions = room.conferenceQuestions || [];
    room.history = room.history || [];
    room.log = room.log || [];
    room.rev = room.rev || 0;
    if (typeof room.maxMembers !== "number") room.maxMembers = DEFAULT_MAX;
    if (typeof room.status !== "string") room.status = "waiting";
    if (!room.createdAt) room.createdAt = nowISO();
    if (!room.updatedAt) room.updatedAt = nowISO();
    return room;
  }

  /* --- Supabase adapter (opsional) --- */
  var sbCfg = window.RF_SUPABASE || {};
  var sbUrl = String(sbCfg.url || "").trim().replace(/\/+$/, "");
  var sbKey = String(sbCfg.anonKey || "").trim();
  var sbClient = null;
  var sbState = { configured: false, connected: false, error: "" };
  if (/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(sbUrl) && sbKey.length > 20 && window.supabase && typeof window.supabase.createClient === "function") {
    try {
      sbClient = window.supabase.createClient(sbUrl, sbKey, { auth: { persistSession: false, autoRefreshToken: false } });
      sbState.configured = true;
    } catch (e) { sbState.error = e && e.message ? e.message : String(e); sbClient = null; }
  }
  function statusObj() {
    return {
      mode: sbClient ? "supabase" : "local",
      configured: sbState.configured,
      connected: sbClient ? sbState.connected : false,
      error: sbState.error || getSyncError(),
      label: sbClient ? (sbState.connected ? "Sinkron realtime Supabase" : "Supabase (menghubungkan…)") : "Mode lokal: sinkron antar tab browser ini"
    };
  }
  var syncError = "";
  function getSyncError() { return syncError; }
  function pushRoom(room) {
    if (!sbClient || !room) return;
    var snapshot = JSON.parse(JSON.stringify(room));
    var code = snapshot.code;
    pushChains[code] = (pushChains[code] || Promise.resolve()).then(function () {
      return sbClient.from("mp_rooms").upsert({
        code: code, data: snapshot, rev: snapshot.rev, updated_at: new Date().toISOString()
      }, { onConflict: "code" }).then(function (res) {
        if (res && res.error) { syncError = res.error.message || "Gagal menyimpan ke Supabase."; emit("status", statusObj()); }
        else if (syncError) { syncError = ""; emit("status", statusObj()); }
      });
    }).catch(function (err) {
      syncError = err && err.message ? err.message : String(err);
      emit("status", statusObj());
    });
    return pushChains[code];
  }
  function applyRemoteRoom(room, origin) {
    room = normalizeRoom(room);
    if (!room || !room.code) return;
    var local = loadAll()[room.code];
    if (local && (local.rev || 0) > (room.rev || 0)) return;
    if (local && (local.rev || 0) === (room.rev || 0) && origin === "supabase") return;
    saveRoomLocal(room);
    emit("rooms", { code: room.code, room: room, type: "remote", origin: origin || "local" });
  }
  function initChannel() {
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = function (ev) {
          var m = ev.data || {};
          if (!m.room || m.fromClientId === clientId) return;
          // di mode supabase, realtime yang menangani lintas perangkat; broadcast lokal tetap aman (rev sama diabaikan)
          applyRemoteRoom(m.room, "broadcast");
        };
      } catch (e) { channel = null; }
    }
    window.addEventListener("storage", function (ev) {
      if (ev.key !== STORAGE_KEY || !ev.newValue) return;
      try {
        var rooms = JSON.parse(ev.newValue);
        Object.keys(rooms).forEach(function (code) { emit("rooms", { code: code, room: normalizeRoom(rooms[code]), type: "remote", origin: "storage" }); });
      } catch (e2) {}
    });
  }
  function broadcast(type, code, room) {
    if (!channel) return;
    try { channel.postMessage({ type: type, fromClientId: clientId, room: room, ts: nowISO() }); } catch (e) {}
  }
  function syncRooms() {
    if (!sbClient) return Promise.resolve(listRooms());
    return sbClient.from("mp_rooms").select("code,data,rev").then(function (res) {
      if (res && res.error) {
        syncError = res.error.message || "Gagal memuat data ruangan dari Supabase.";
        emit("status", statusObj());
        return listRooms();
      }
      var local = loadAll(), changed = false;
      (res.data || []).forEach(function (row) {
        if (!row || !row.data || !row.code) return;
        var r = normalizeRoom(row.data);
        r.code = r.code || row.code;
        var cur = local[row.code];
        if (!cur || (r.rev || 0) > (cur.rev || 0)) { local[row.code] = r; changed = true; }
      });
      if (changed) { saveAll(local); emit("rooms", { code: null, type: "sync" }); }
      return listRooms();
    }).catch(function (err) {
      syncError = err && err.message ? err.message : String(err);
      emit("status", statusObj());
      return listRooms();
    });
  }
  function initSupabaseRealtime() {
    if (!sbClient) return;
    try {
      sbClient.channel("mp_rooms_live")
        .on("postgres_changes", { event: "*", schema: "public", table: "mp_rooms" }, function (payload) {
          var row = payload && payload.new ? payload.new : null;
          if (row && row.data && row.code) {
            sbState.connected = true;
            applyRemoteRoom(row.data, "supabase");
          }
        })
        .subscribe(function (status) {
          if (status === "SUBSCRIBED") { sbState.connected = true; sbState.error = ""; }
          else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            sbState.connected = false;
            if (status !== "CLOSED") sbState.error = "Realtime Supabase: " + status;
          }
          emit("status", statusObj());
        });
    } catch (e) { sbState.error = e && e.message ? e.message : String(e); }
  }
  function fetchRoomAsync(code) {
    var local = get(code);
    if (!sbClient) return Promise.resolve(local);
    return sbClient.from("mp_rooms").select("code,data,rev").eq("code", code).limit(1).then(function (res) {
      if (res && !res.error && res.data && res.data.length && res.data[0].data) {
        var remote = normalizeRoom(res.data[0].data);
        remote.code = remote.code || code;
        var cur = get(code);
        if (!cur || (remote.rev || 0) >= (cur.rev || 0)) { saveRoomLocal(remote); return remote; }
        return cur;
      }
      if (res && res.error) { syncError = res.error.message || "Gagal mengambil ruangan dari Supabase."; emit("status", statusObj()); }
      return local;
    }).catch(function () { return local; });
  }
  function get(code) {
    if (!code) return null;
    var r = loadAll()[String(code).toUpperCase()];
    return r ? normalizeRoom(r) : null;
  }
  function listRooms() {
    var rooms = loadAll(), out = [];
    Object.keys(rooms).forEach(function (code) {
      var raw = rooms[code];
      if (!raw || raw.code !== code) return;
      var r = normalizeRoom(JSON.parse(JSON.stringify(raw)));
      var online = (r.members || []).filter(isMemberOnline).length;
      var mission = r.mission;
      var prog = mission ? missionProgress(r) : null;
      out.push({
        code: r.code, name: r.name, host: r.host, experiment: r.experiment,
        maxMembers: r.maxMembers, online: online,
        totalMembers: (r.members || []).filter(function (m) { return m.online !== false; }).length,
        open: r.open !== false, createdAt: r.createdAt, updatedAt: r.updatedAt,
        phase: r.phase, phaseLabel: phaseInfo(r.phase).label,
        missionTitle: mission ? mission.title : null, missionLevel: mission ? mission.level : null,
        missionField: mission ? mission.field : null,
        progress: prog ? prog.percent : 0,
        raw: r
      });
    });
    out.sort(function (a, b) { return String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || "")); });
    return out;
  }
  function mutate(code, type, fn) {
    code = String(code || myRoomCode || "").trim().toUpperCase();
    if (!myRoomCode && code) myRoomCode = code;
    var rooms = loadAll();
    var room = rooms[code];
    if (!room) return { ok: false, error: "Ruangan tidak ditemukan." };
    if (room.code !== code) room.code = code;
    room = normalizeRoom(room);
    var res = fn(room);
    if (res && res.__abort) return { ok: false, error: res.error || "Aksi tidak diizinkan." };
    room.rev = (room.rev || 0) + 1;
    room.updatedAt = nowISO();
    rooms[code] = room;
    if (!saveAll(rooms)) {
      return { ok: false, error: "Penyimpanan browser penuh. Hapus beberapa bukti gambar atau gunakan Supabase." };
    }
    broadcast(type, code, room);
    pushRoom(room);
    emit("rooms", { code: code, room: room, type: type, mine: true });
    return Object.assign({ ok: true, room: room }, res || {});
  }
  function abort(error) { return { __abort: true, error: error }; }
  function meIn(room) { return memberOf(room, clientId); }
  var PERM = {
    params: "operator", run: "operator", trial: "observer",
    "evidence:observation": "observer", "evidence:table": "observer",
    "evidence:calculation": "analyst", "evidence:graph": "analyst",
    "evidence:discussion": "coordinator", "evidence:hypothesis": "coordinator",
    solution: "coordinator", phase: "coordinator", pin: "coordinator", topic: "coordinator"
  };
  function can(room, action, memberId) {
    var m = memberOf(room, memberId || clientId);
    if (!m) return false;
    if (m.role === "host") return true;
    if (action === "evidence:image") return true;
    var need = PERM[action];
    if (!need) return true;
    return m.labRole === need;
  }
  function touchActivity(m, key) {
    if (!m) return;
    m.activity = { key: key || "ready", ts: nowISO() };
    m.lastSeen = nowISO();
  }
  function pruneTyping(room) {
    var now = Date.now();
    Object.keys(room.typing || {}).forEach(function (k) {
      var t = room.typing[k];
      if (!t || (now - (t.ts || 0)) > 8000) delete room.typing[k];
    });
  }
  function archiveCurrent(room) {
    if (!room.mission) return;
    var score = computeScore(room);
    var sol = room.solution || {};
    room.history.unshift({
      missionTitle: room.mission.title, level: room.mission.level, field: room.mission.field,
      finishedAt: nowISO(), score: score.total, badges: score.badges.filter(function (b) { return b.earned; }).map(function (b) { return b.name; }),
      trials: (room.trials || []).length, solutionAnswer: sol.answer || "", phase: room.phase
    });
    if (room.history.length > 5) room.history = room.history.slice(0, 5);
  }
  function resetMissionData(room) {
    room.predictions = []; room.trials = []; room.evidence = [];
    room.board = { items: [], rev: (room.board && room.board.rev || 0) + 1 };
    room.solution = { answer: "", explanation: "", conclusion: "", evidenceIds: [] };
    room.pinnedIds = (room.pinnedIds || []).filter(function (pid) { return (room.chat || []).some(function (c) { return c.id === pid; }); });
    room.peerReviews = []; room.conferenceQuestions = []; room.hands = []; room.typing = {};
  }

  /* ---------- Anggota & identitas ---------- */
  function createRoom(opts) {
    opts = opts || {};
    var rooms = loadAll();
    var code = uniqueCode(rooms);
    var ident = getVisitorIdentity();
    var hostName = String(opts.hostName || ident.name || "Host").trim() || "Host";
    var experiment = EXPERIMENTS[opts.experiment] ? opts.experiment : "transversal";
    var mission = null;
    if (opts.mission) mission = opts.mission;
    else if (opts.missionId) mission = getCase(opts.missionId);
    if (mission) {
      if (!EXPERIMENTS[mission.experiment]) mission.experiment = experiment;
      experiment = mission.experiment;
    }
    var room = normalizeRoom({
      v: 2, code: code,
      name: String(opts.roomName || ("Ruangan " + code.slice(-4))).trim() || ("Ruangan " + code.slice(-4)),
      host: hostName, hostClientId: clientId,
      experiment: experiment,
      maxMembers: clamp(parseInt(opts.maxMembers, 10) || DEFAULT_MAX, 1, 20),
      open: opts.open !== false, password: null,
      members: [], params: defaultParams(experiment),
      status: "waiting", phase: mission ? "briefing" : "lobby", mission: mission,
      predictions: [], trials: [], evidence: [], board: { items: [], rev: 0 },
      solution: { answer: "", explanation: "", conclusion: "", evidenceIds: [] },
      pinnedIds: [], topics: [{ id: "umum", name: "Umum" }], chat: [], typing: {}, hands: [],
      peerReviews: [], conferenceQuestions: [], log: [], history: [],
      results: null, challenge: null, createdAt: nowISO(), updatedAt: nowISO(), rev: 1
    });
    room.members.push(makeMember(hostName, "host", "coordinator"));
    addLog(room, hostName, "Membuat ruangan laboratorium.", "action");
    if (mission) addLog(room, hostName, "Memilih kasus: " + mission.title, "mission");
    rooms[code] = room;
    if (!saveAll(rooms)) return { ok: false, error: "Penyimpanan browser penuh." };
    myRoomCode = code;
    broadcast("room-created", code, room);
    pushRoom(room);
    emit("rooms", { code: code, room: room, type: "room-created", mine: true });
    return { ok: true, code: code, room: room };
  }
  function joinRoom(code, name) {
    code = String(code || "").trim().toUpperCase();
    name = String(name || "").trim().slice(0, 40);
    if (!code) return Promise.resolve({ ok: false, error: "Kode ruangan tidak boleh kosong." });
    if (!name) return Promise.resolve({ ok: false, error: "Nama peserta tidak boleh kosong." });
    return fetchRoomAsync(code).then(function (existingRoom) {
      if (!existingRoom) return { ok: false, error: "Kode ruangan tidak ditemukan." };
      var res = mutate(code, "member-joined", function (r) {
        var existing = memberOf(r, clientId);
        if (existing) {
          existing.name = name; existing.online = true; existing.lastSeen = nowISO();
          existing.role = r.hostClientId === clientId ? "host" : "member";
          if (r.hostClientId === clientId) r.host = name;
          touchActivity(existing, "ready");
          return { rejoined: true, member: existing };
        }
        var onlineCount = r.members.filter(isMemberOnline).length;
        if (onlineCount >= r.maxMembers) return abort("Ruangan sudah penuh (maksimum " + r.maxMembers + " anggota).");
        var dup = r.members.some(function (m) { return isMemberOnline(m) && String(m.name).toLowerCase() === name.toLowerCase(); });
        if (dup) return abort("Nama '" + name + "' sudah digunakan anggota yang online.");
        var m = makeMember(name, "member", nextLabRole(r));
        r.members.push(m);
        addLog(r, name, "Bergabung ke ruangan sebagai " + LAB_ROLES[m.labRole].label + ".", "member");
        return { member: m };
      });
      if (!res.ok) return res;
      myRoomCode = code;
      return { ok: true, code: code, room: res.room, rejoin: !!res.rejoined, member: res.member };
    });
  }
  function leaveRoom(silent) {
    var code = myRoomCode;
    if (!code) return { ok: true };
    var res = mutate(code, "member-left", function (r) {
      var me = meIn(r);
      if (!me) return {};
      me.online = false; me.lastSeen = nowISO(); touchActivity(me, "ready");
      delete r.typing[clientId];
      r.hands = r.hands.filter(function (h) { return h.memberId !== clientId; });
      if (!silent) addLog(r, me.name, "Keluar dari ruangan.", "member");
      return {};
    });
    myRoomCode = null;
    return res;
  }
  function heartbeat() {
    if (!myRoomCode) return;
    mutate(myRoomCode, "presence", function (r) {
      var me = meIn(r); if (!me) return {};
      me.lastSeen = nowISO();
      pruneTyping(r);
      return {};
    });
  }
  function setActivity(key) {
    if (!myRoomCode || !ACTIVITIES[key]) return { ok: true };
    var cur = get(myRoomCode);
    var me = cur ? meIn(cur) : null;
    if (me && me.activity && me.activity.key === key && (Date.now() - new Date(me.activity.ts || 0).getTime()) < 4000) return { ok: true, skipped: true };
    return mutate(myRoomCode, "activity", function (r) {
      var m = meIn(r); if (!m) return abort("Anda bukan anggota ruangan.");
      touchActivity(m, key);
      return {};
    });
  }
  function setTyping(isTyping) {
    if (!myRoomCode) return;
    mutate(myRoomCode, "typing", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      pruneTyping(r);
      if (isTyping) r.typing[clientId] = { name: me.name, ts: Date.now() };
      else delete r.typing[clientId];
      return {};
    });
  }
  function raiseHand() {
    return mutate(myRoomCode, "hand", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      var idx = r.hands.findIndex(function (h) { return h.memberId === clientId; });
      if (idx >= 0) {
        r.hands.splice(idx, 1);
        addLog(r, me.name, "Menurunkan tangan.", "hand");
      } else {
        r.hands.push({ memberId: clientId, name: me.name, ts: nowISO() });
        touchActivity(me, "discuss");
        addLog(r, me.name, "Mengangkat tangan (minta giliran).", "hand");
      }
      return { raised: idx < 0 };
    });
  }
  function lowerHand(memberId) {
    return mutate(myRoomCode, "hand", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (memberId !== clientId && !can(r, "pin")) return abort("Hanya koordinator/host yang dapat menurunkan tangan anggota lain.");
      var h = r.hands.find(function (x) { return x.memberId === memberId; });
      if (!h) return {};
      r.hands = r.hands.filter(function (x) { return x.memberId !== memberId; });
      addLog(r, me.name, "Menurunkan tangan " + h.name + ".", "hand");
      return {};
    });
  }
  function setRole(memberId, labRole) {
    return mutate(myRoomCode, "role", function (r) {
      if (!LAB_ROLES[labRole]) return abort("Peran tidak dikenal.");
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      var isHost = me.role === "host";
      if (!isHost) {
        if (memberId !== clientId) return abort("Hanya host yang dapat mengubah peran anggota lain.");
        if (r.phase !== "lobby" && r.phase !== "completed") return abort("Peran hanya dapat ditukar pada tahap Lobby atau setelah misi selesai.");
      }
      var target = memberOf(r, memberId);
      if (!target) return abort("Anggota tidak ditemukan.");
      if (target.labRole === labRole) return {};
      var other = r.members.find(function (m) { return m.id !== target.id && m.labRole === labRole; });
      if (other) {
        other.labRole = target.labRole;
        addLog(r, me.name, "Menukar peran " + target.name + " dan " + other.name + " (" + LAB_ROLES[labRole].label + " ↔ " + LAB_ROLES[target.labRole].label + ").", "role");
        touchActivity(other, other.activity ? other.activity.key : "ready");
      } else {
        addLog(r, me.name, "Mengatur peran " + target.name + " menjadi " + LAB_ROLES[labRole].label + ".", "role");
      }
      target.labRole = labRole;
      return {};
    });
  }
  function rotateRoles() {
    return mutate(myRoomCode, "role", function (r) {
      var me = meIn(r); if (!me || me.role !== "host") return abort("Hanya host yang dapat memutar peran.");
      var list = r.members.filter(function (m) { return m.online !== false; });
      if (list.length < 2) return abort("Perlu minimal 2 anggota untuk memutar peran.");
      if (r.phase !== "lobby" && r.phase !== "completed") return abort("Peran dapat ditukar pada tahap Lobby atau setelah misi selesai.");
      var roles = list.map(function (m) { return m.labRole; });
      list.forEach(function (m, i) { m.labRole = roles[(i + 1) % roles.length]; });
      addLog(r, me.name, "Memutar peran anggota untuk misi berikutnya.", "role");
      return {};
    });
  }
  function updateHostName(name) {
    return mutate(myRoomCode, "member", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      name = String(name || "").trim().slice(0, 40);
      if (!name) return abort("Nama tidak boleh kosong.");
      var old = me.name; me.name = name;
      if (me.role === "host") r.host = name;
      addLog(r, name, "Mengubah nama dari " + old + " menjadi " + name + ".", "member");
      return {};
    });
  }

  /* ---------- Kasus, tahap, parameter, percobaan ---------- */
  function setMission(missionOrId) {
    return mutate(myRoomCode, "mission", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (me.role !== "host") return abort("Hanya host yang dapat memilih kasus.");
      if (["lobby", "briefing", "completed"].indexOf(r.phase) < 0) return abort("Kasus hanya dapat dipilih pada tahap Lobby/Briefing atau setelah misi selesai.");
      var mission = null;
      if (missionOrId) {
        mission = typeof missionOrId === "string" ? getCase(missionOrId) : JSON.parse(JSON.stringify(missionOrId));
        if (!mission || !mission.title || !mission.target) return abort("Kasus tidak valid.");
        if (!EXPERIMENTS[mission.experiment]) mission.experiment = "transversal";
        mission.requiredTrials = clamp(parseInt(mission.requiredTrials, 10) || 3, 1, 10);
        mission.custom = !!mission.custom;
      }
      if (r.mission && (r.phase === "completed" || (r.trials || []).length)) archiveCurrent(r);
      resetMissionData(r);
      r.mission = mission;
      if (mission) {
        r.experiment = mission.experiment;
        r.params = defaultParams(mission.experiment);
        r.phase = "briefing";
        r.status = "waiting";
        addLog(r, me.name, "Memilih kasus: " + mission.title + " (" + mission.level + ").", "mission");
      } else {
        r.phase = "lobby";
        r.params = defaultParams(r.experiment);
        r.status = "waiting";
        addLog(r, me.name, "Mengosongkan pilihan kasus.", "mission");
      }
      touchActivity(me, "ready");
      return {};
    });
  }
  function startNewMission() {
    return mutate(myRoomCode, "newmission", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (me.role !== "host") return abort("Hanya host yang dapat memulai misi baru.");
      if (r.mission && (r.phase === "completed" || (r.trials || []).length)) archiveCurrent(r);
      resetMissionData(r);
      r.mission = null;
      r.phase = "lobby";
      r.params = defaultParams(r.experiment);
      r.status = "waiting";
      addLog(r, me.name, "Memulai sesi misi baru. Peran dapat ditukar di Lobby.", "phase");
      touchActivity(me, "ready");
      return {};
    });
  }
  function setPhase(phase) {
    return mutate(myRoomCode, "phase", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (!can(r, "phase")) return abort("Hanya host/koordinator yang dapat memindahkan tahap.");
      if (!PHASES.some(function (p) { return p.key === phase; })) return abort("Tahap tidak dikenal.");
      if (r.phase === phase) return {};
      if (phase === "lobby") return abort('Untuk kembali ke Lobby dan mengganti kasus, gunakan tombol "Misi Baru".');
      if (!r.mission) return abort("Pilih kasus terlebih dahulu.");
      r.phase = phase;
      r.params.running = false;
      r.status = phase === "completed" || phase === "conference" ? "waiting" : "paused";
      touchActivity(me, (phase === "conference" || phase === "completed") ? "done" : "ready");
      addLog(r, me.name, "Memindahkan tahap misi ke " + phaseInfo(phase).label + ".", "phase");
      return {};
    });
  }
  function updateParams(patch) {
    patch = patch || {};
    return mutate(myRoomCode, "params", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (!r.mission) return abort("Pilih kasus terlebih dahulu.");
      if (r.params.lockParams && me.role !== "host") return abort("Parameter dikunci oleh host.");
      if (!can(r, "params")) return abort("Hanya Experiment Operator (atau host) yang dapat mengubah parameter.");
      var p = r.params, exp = r.experiment, changed = false;
      function setVal(key, val, lo, hi) {
        if (patch[key] === undefined) return;
        var v = round(clamp(num(val, p[key]), lo, hi), 2);
        if (p[key] !== v) { p[key] = v; changed = true; }
      }
      if (exp === "sound") {
        if (patch.medium !== undefined && MEDIA[patch.medium] && p.medium !== patch.medium) { p.medium = patch.medium; p.speed = MEDIA[patch.medium].speed; changed = true; }
        p.speed = MEDIA[p.medium] ? MEDIA[p.medium].speed : 343;
        setVal("frequency", patch.frequency, 110, 1200);
        setVal("amplitude", patch.amplitude, 0.2, 1.0);
      } else if (exp === "interference") {
        setVal("freq1", patch.freq1, 0.5, 5);
        setVal("freq2", patch.freq2, 0.5, 5);
        setVal("amp1", patch.amp1, 0.2, 2);
        setVal("amp2", patch.amp2, 0.2, 2);
        setVal("speed", patch.speed, 1, 8);
        if (patch.phaseDiff !== undefined) {
          var pd = ((Math.round(num(patch.phaseDiff, p.phaseDiff) / 15) * 15) % 360 + 360) % 360;
          if (p.phaseDiff !== pd) { p.phaseDiff = pd; changed = true; }
        }
      } else {
        setVal("frequency", patch.frequency, 0.5, 5);
        setVal("amplitude", patch.amplitude, 0.2, 2);
        setVal("speed", patch.speed, 1, 8);
      }
      if (!changed) return {};
      touchActivity(me, p.running ? "experiment" : "observe");
      return { changed: true };
    });
  }
  function setRunning(on) {
    return mutate(myRoomCode, "run", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (!r.mission) return abort("Pilih kasus terlebih dahulu.");
      if (!can(r, "run")) return abort("Hanya Experiment Operator (atau host) yang dapat menjalankan eksperimen.");
      if (r.params.lockParams && me.role !== "host") return abort("Parameter dikunci oleh host.");
      on = !!on;
      if (r.params.running === on) return {};
      r.params.running = on;
      r.status = on ? "playing" : "paused";
      touchActivity(me, on ? "experiment" : "observe");
      addLog(r, me.name, on ? "Menjalankan eksperimen." : "Menjeda eksperimen.", "action");
      return {};
    });
  }
  function toggleLock() {
    return mutate(myRoomCode, "params", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (me.role !== "host") return abort("Hanya host yang dapat mengunci parameter.");
      r.params.lockParams = !r.params.lockParams;
      addLog(r, me.name, r.params.lockParams ? "Mengunci parameter eksperimen." : "Membuka kunci parameter.", "action");
      return { lockParams: r.params.lockParams };
    });
  }
  function addPrediction(payload) {
    payload = payload || {};
    return mutate(myRoomCode, "prediction", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (!r.mission) return abort("Pilih kasus terlebih dahulu.");
      if (phaseIndex(r.phase) > phaseIndex("experiment")) return abort("Prediksi hanya dapat diisi sebelum tahap analisis.");
      var text = String(payload.text || "").trim().slice(0, 500);
      if (text.length < 5) return abort("Tuliskan prediksi minimal 5 karakter.");
      var rawVal = payload.value;
      var value = (rawVal === undefined || rawVal === null || String(rawVal).trim() === "") ? null : num(rawVal, null);
      if (value !== null) value = round(value, 3);
      var existing = r.predictions.find(function (p) { return p.by === clientId; });
      var pred;
      if (existing) {
        existing.text = text; existing.value = value; existing.ts = nowISO(); existing.byName = me.name;
        pred = existing;
      } else {
        pred = { id: uid("pred"), by: clientId, byName: me.name, text: text, value: value, ts: nowISO() };
        r.predictions.push(pred);
        addLog(r, me.name, "Menuliskan hipotesis/prediksi awal.", "prediction");
      }
      touchActivity(me, "observe");
      return { prediction: pred };
    });
  }
  function recordTrial(note) {
    return mutate(myRoomCode, "trial", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (!r.mission) return abort("Pilih kasus terlebih dahulu.");
      if (r.phase !== "experiment" && r.phase !== "analysis") return abort("Percobaan dicatat pada tahap Eksperimen.");
      if (!can(r, "trial")) return abort("Hanya Observation Specialist (atau host) yang dapat mencatat percobaan.");
      var snapshot = JSON.parse(JSON.stringify(r.params));
      snapshot.running = false; snapshot.lockParams = false;
      var results = computeResults(snapshot, r.experiment);
      var trial = {
        id: uid("trial"), by: clientId, byName: me.name, ts: nowISO(),
        experiment: r.experiment, params: snapshot, results: results,
        note: String(note || "").trim().slice(0, 300), seq: (r.trials || []).length + 1
      };
      var ev = evaluateTrial(r.mission, trial);
      trial.target = ev;
      r.trials.push(trial);
      touchActivity(me, "record");
      addLog(r, me.name, "Mencatat percobaan #" + trial.seq + " (f = " + fmt(results.frequency, r.experiment === "sound" ? 0 : 1) + " Hz, λ = " + fmt(results.wavelength, 2) + " m)" + (ev.achieved ? " — target tercapai." : "."), "trial", { trialId: trial.id });
      return { trial: trial, evaluation: ev };
    });
  }
  function deleteTrial(id) {
    return mutate(myRoomCode, "trial", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      var tr = (r.trials || []).find(function (t) { return t.id === id; });
      if (!tr) return abort("Percobaan tidak ditemukan.");
      if (me.role !== "host" && tr.by !== clientId) return abort("Hanya pencatat atau host yang dapat menghapus percobaan.");
      r.trials = r.trials.filter(function (t) { return t.id !== id; });
      r.trials.forEach(function (t, i) { t.seq = i + 1; });
      addLog(r, me.name, "Menghapus percobaan #" + tr.seq + ".", "trial");
      return {};
    });
  }

  /* ---------- Bukti ---------- */
  var ROLE_FOR_EVIDENCE = {
    observation: "observer", table: "observer",
    calculation: "analyst", graph: "analyst",
    discussion: "coordinator", hypothesis: "coordinator"
  };
  function evidenceRoleHint(type) {
    if (type === "image") return "semua anggota";
    var r = ROLE_FOR_EVIDENCE[type];
    return r ? LAB_ROLES[r].label + " (atau host)" : "anggota";
  }
  function activityForEvidence(type) {
    if (type === "calculation" || type === "graph") return "analyze";
    if (type === "observation" || type === "table") return "record";
    if (type === "discussion" || type === "hypothesis") return "discuss";
    return "record";
  }
  function addEvidence(payload) {
    payload = payload || {};
    return mutate(myRoomCode, "evidence", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (!r.mission) return abort("Pilih kasus terlebih dahulu.");
      var type = payload.type;
      if (!EVIDENCE_TYPES[type]) return abort("Jenis bukti tidak dikenal.");
      if (!can(r, "evidence:" + type)) return abort("Peran Anda belum dapat menambahkan bukti jenis ini. Dibutuhkan: " + evidenceRoleHint(type) + ".");
      var title = String(payload.title || "").trim().slice(0, 120);
      var content = String(payload.content || "").trim().slice(0, 3000);
      var data = payload.data && typeof payload.data === "object" ? payload.data : null;
      if (type === "image") {
        if (!data || !data.dataUrl) return abort("Pilih gambar terlebih dahulu.");
        if (!title) title = "Dokumentasi eksperimen";
      } else {
        if (!content) return abort("Isi bukti tidak boleh kosong.");
        if (!title) title = EVIDENCE_TYPES[type].label;
      }
      if (!data && (type === "calculation" || type === "graph" || type === "table")) {
        data = { note: content };
      }
      if (data) {
        var size = 0;
        try { size = JSON.stringify(data).length; } catch (e) { size = 0; }
        if (size > 420000) return abort("Ukuran data bukti terlalu besar (maksimal ±420 KB). Gunakan gambar yang lebih kecil.");
      }
      var ev = {
        id: uid("ev"), type: type, title: title, content: content, data: data,
        by: clientId, byName: me.name, ts: nowISO(), trialId: payload.trialId || null
      };
      r.evidence.push(ev);
      touchActivity(me, activityForEvidence(type));
      addLog(r, me.name, "Menambahkan bukti " + EVIDENCE_TYPES[type].label.toLowerCase() + ": " + title + ".", "evidence", { evidenceId: ev.id });
      return { evidence: ev };
    });
  }
  function removeEvidence(id) {
    return mutate(myRoomCode, "evidence", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      var ev = (r.evidence || []).find(function (e) { return e.id === id; });
      if (!ev) return abort("Bukti tidak ditemukan.");
      if (me.role !== "host" && ev.by !== clientId) return abort("Hanya penulis bukti atau host yang dapat menghapus bukti.");
      r.evidence = r.evidence.filter(function (e) { return e.id !== id; });
      r.solution.evidenceIds = (r.solution.evidenceIds || []).filter(function (eid) { return eid !== id; });
      addLog(r, me.name, "Menghapus bukti: " + ev.title + ".", "evidence");
      return {};
    });
  }

  /* ---------- Solusi ---------- */
  function applySolutionPatch(r, patch) {
    if (!patch || typeof patch !== "object") return;
    var s = r.solution;
    if (patch.answer !== undefined) s.answer = String(patch.answer).slice(0, 2500);
    if (patch.explanation !== undefined) s.explanation = String(patch.explanation).slice(0, 4000);
    if (patch.conclusion !== undefined) s.conclusion = String(patch.conclusion).slice(0, 2500);
    if (Array.isArray(patch.evidenceIds)) {
      var valid = {};
      collectEvidence(r).forEach(function (e) { valid[e.id] = true; });
      s.evidenceIds = patch.evidenceIds.filter(function (id, i, arr) { return valid[id] && arr.indexOf(id) === i; });
    }
  }
  function updateSolution(patch) {
    return mutate(myRoomCode, "solution", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (!r.mission) return abort("Pilih kasus terlebih dahulu.");
      if (!can(r, "solution")) return abort("Hanya Research Coordinator (atau host) yang dapat menyunting solusi.");
      applySolutionPatch(r, patch);
      r.solution.updatedAt = nowISO();
      r.solution.updatedBy = me.name;
      touchActivity(me, "analyze");
      return {};
    });
  }
  function publishSolution(patch) {
    return mutate(myRoomCode, "publish", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (!r.mission) return abort("Pilih kasus terlebih dahulu.");
      if (!can(r, "solution")) return abort("Hanya host/koordinator yang dapat mempublikasikan solusi.");
      applySolutionPatch(r, patch);
      var check = checkSolution(r);
      if (!check.passedRequired) {
        var missing = check.checks.filter(function (c) { return c.required && !c.ok; }).map(function (c) { return c.label; });
        return abort("Solusi belum lengkap: " + missing.join("; ") + ".");
      }
      r.solution.updatedAt = nowISO();
      r.solution.updatedBy = me.name;
      r.solution.publishedAt = nowISO();
      r.solution.publishedBy = me.name;
      r.phase = "conference";
      r.params.running = false;
      r.status = "waiting";
      touchActivity(me, "done");
      addLog(r, me.name, "Mempublikasikan solusi ke ruang konferensi.", "publish");
      return {};
    });
  }
  function completeMission() {
    return mutate(myRoomCode, "phase", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (me.role !== "host") return abort("Hanya host yang dapat menyelesaikan misi.");
      if (!r.mission) return abort("Belum ada kasus.");
      if (r.phase !== "conference" && r.phase !== "completed") return abort("Selesaikan tahap konferensi terlebih dahulu.");
      if (r.phase === "completed") return {};
      r.phase = "completed";
      r.members.forEach(function (m) { if (m.online !== false) m.activity = { key: "done", ts: nowISO() }; });
      touchActivity(me, "done");
      addLog(r, me.name, "Menyelesaikan misi: " + r.mission.title + ".", "phase");
      return {};
    });
  }

  /* ---------- Komunikasi ---------- */
  function sendChat(payload) {
    if (typeof payload === "string") payload = { text: payload };
    payload = payload || {};
    return mutate(myRoomCode, "chat", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      var text = String(payload.text || "").trim().slice(0, 600);
      if (!text) return abort("Pesan tidak boleh kosong.");
      var topicId = payload.topicId;
      if (!r.topics.some(function (t) { return t.id === topicId; })) topicId = "umum";
      var msg = {
        id: uid("msg"), from: clientId, fromName: me.name, fromRole: me.role,
        fromLabRole: me.labRole, text: text, topicId: topicId, ts: nowISO()
      };
      r.chat.push(msg);
      if (r.chat.length > 300) r.chat = r.chat.slice(-300);
      delete r.typing[clientId];
      touchActivity(me, "discuss");
      return { message: msg };
    });
  }
  function togglePin(msgId) {
    return mutate(myRoomCode, "pin", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (!can(r, "pin")) return abort("Hanya Research Coordinator (atau host) yang dapat menyematkan pesan.");
      var msg = (r.chat || []).find(function (c) { return c.id === msgId; });
      if (!msg) return abort("Pesan tidak ditemukan.");
      var idx = r.pinnedIds.indexOf(msgId);
      if (idx >= 0) { r.pinnedIds.splice(idx, 1); addLog(r, me.name, "Melepas sematan pesan.", "pin"); }
      else { r.pinnedIds.push(msgId); addLog(r, me.name, "Menyematkan pesan penting dari " + msg.fromName + ".", "pin"); touchActivity(me, "discuss"); }
      return { pinned: idx < 0 };
    });
  }
  function addTopic(name) {
    return mutate(myRoomCode, "topic", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (!can(r, "topic")) return abort("Hanya Research Coordinator (atau host) yang dapat membuat topik.");
      name = String(name || "").trim().replace(/\s+/g, " ").slice(0, 28);
      if (!name) return abort("Nama topik tidak boleh kosong.");
      if (r.topics.some(function (t) { return t.name.toLowerCase() === name.toLowerCase(); })) return abort("Topik dengan nama itu sudah ada.");
      var topic = { id: uid("topic"), name: name, by: clientId, byName: me.name, ts: nowISO() };
      r.topics.push(topic);
      addLog(r, me.name, "Membuat topik diskusi: " + name + ".", "topic");
      touchActivity(me, "discuss");
      return { topic: topic };
    });
  }
  function removeTopic(topicId) {
    return mutate(myRoomCode, "topic", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (!can(r, "topic")) return abort("Hanya Research Coordinator (atau host) yang dapat menghapus topik.");
      if (topicId === "umum") return abort("Topik Umum tidak dapat dihapus.");
      var t = r.topics.find(function (x) { return x.id === topicId; });
      if (!t) return abort("Topik tidak ditemukan.");
      r.topics = r.topics.filter(function (x) { return x.id !== topicId; });
      r.chat.forEach(function (c) { if (c.topicId === topicId) c.topicId = "umum"; });
      addLog(r, me.name, "Menghapus topik diskusi: " + t.name + " (pesan dipindahkan ke Umum).", "topic");
      return {};
    });
  }

  /* ---------- Papan penelitian ---------- */
  var BOARD_TYPES = { stroke: 1, wave: 1, text: 1, table: 1, graph: 1 };
  function boardAdd(item) {
    return mutate(myRoomCode, "board", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (!r.mission) return abort("Pilih kasus terlebih dahulu.");
      if (!item || !BOARD_TYPES[item.type]) return abort("Item papan tidak valid.");
      if ((r.board.items || []).length >= 180) return abort("Papan sudah penuh. Hapus beberapa item terlebih dahulu.");
      if (item.id && r.board.items.some(function (x) { return x.id === item.id; })) return {};
      var it = JSON.parse(JSON.stringify(item));
      it.id = it.id || uid("it");
      it.by = it.by || clientId; it.byName = it.byName || me.name; it.ts = it.ts || nowISO();
      r.board.items.push(it);
      r.board.rev = (r.board.rev || 0) + 1;
      touchActivity(me, "analyze");
      return { item: it };
    });
  }
  function boardRemove(ids) {
    if (!Array.isArray(ids)) ids = [ids];
    return mutate(myRoomCode, "board", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      var before = r.board.items.length;
      r.board.items = r.board.items.filter(function (x) { return ids.indexOf(x.id) < 0; });
      if (r.board.items.length !== before) r.board.rev = (r.board.rev || 0) + 1;
      return {};
    });
  }
  function boardClear() {
    return mutate(myRoomCode, "board", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      if (!can(r, "pin")) return abort("Hanya koordinator/host yang dapat membersihkan seluruh papan.");
      r.board.items = [];
      r.board.rev = (r.board.rev || 0) + 1;
      addLog(r, me.name, "Membersihkan papan penelitian.", "board");
      return {};
    });
  }
  function boardUpdate(id, patch) {
    return mutate(myRoomCode, "board", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      var it = (r.board.items || []).find(function (x) { return x.id === id; });
      if (!it) return abort("Item papan tidak ditemukan.");
      if (!patch || typeof patch !== "object") return {};
      Object.keys(patch).forEach(function (k) {
        if (k === "id" || k === "type" || k === "by" || k === "byName") return;
        it[k] = patch[k];
      });
      it.editedBy = me.name; it.editedAt = nowISO();
      r.board.rev = (r.board.rev || 0) + 1;
      return {};
    });
  }

  /* ---------- Konferensi ilmiah ---------- */
  function clampScore(v, fallback) { return clamp(Math.round(num(v, fallback || 3)), 1, 5); }
  function addPeerReview(targetCode, review) {
    targetCode = String(targetCode || "").trim().toUpperCase();
    var srcCode = myRoomCode;
    var src = srcCode ? get(srcCode) : null;
    var reviewer = src ? memberOf(src, clientId) : null;
    if (!src || !reviewer) return Promise.resolve({ ok: false, error: "Anda bukan anggota ruangan." });
    if (!targetCode || targetCode === srcCode) return Promise.resolve({ ok: false, error: "Tidak dapat menilai tim sendiri." });
    if (src.phase !== "conference" && src.phase !== "completed") return Promise.resolve({ ok: false, error: "Penilaian antartim tersedia setelah solusi dipublikasikan." });
    review = review || {};
    return fetchRoomAsync(targetCode).then(function (target) {
      if (!target) return { ok: false, error: "Tim tujuan tidak ditemukan." };
      var res = mutate(targetCode, "conference", function (t) {
        if (t.phase !== "conference" && t.phase !== "completed") return abort("Tim tujuan belum membuka sesi konferensi.");
        var scores = {
          clarity: clampScore(review.scores && review.scores.clarity, 3),
          evidence: clampScore(review.scores && review.scores.evidence, 3),
          solution: clampScore(review.scores && review.scores.solution, 3),
          collaboration: clampScore(review.scores && review.scores.collaboration, 3)
        };
        var comment = String(review.comment || "").trim().slice(0, 500);
        var existing = (t.peerReviews || []).find(function (x) { return x.fromCode === src.code && x.by === clientId; });
        var entry = {
          id: existing ? existing.id : uid("rev"), fromCode: src.code, fromTeam: src.name,
          by: clientId, byName: reviewer.name, scores: scores, comment: comment, ts: nowISO()
        };
        if (existing) Object.assign(existing, entry);
        else t.peerReviews.push(entry);
        addLog(t, "Tim " + src.name, "Menerima penilaian antartim dari " + reviewer.name + ".", "conference");
        return { review: entry };
      });
      if (!res.ok) return res;
      var srcNow = get(srcCode);
      if (srcNow) {
        mutate(srcCode, "conference", function (s) {
          var m = meIn(s); if (m) touchActivity(m, "discuss");
          addLog(s, reviewer.name, "Mengirim penilaian antartim ke " + target.name + ".", "conference");
          return {};
        });
      }
      return { ok: true, review: res.review };
    });
  }
  function addQuestion(targetCode, text) {
    targetCode = String(targetCode || "").trim().toUpperCase();
    var srcCode = myRoomCode;
    var src = srcCode ? get(srcCode) : null;
    var asker = src ? memberOf(src, clientId) : null;
    if (!src || !asker) return Promise.resolve({ ok: false, error: "Anda bukan anggota ruangan." });
    text = String(text || "").trim().slice(0, 500);
    if (text.length < 5) return Promise.resolve({ ok: false, error: "Pertanyaan minimal 5 karakter." });
    if (!targetCode || targetCode === srcCode) return Promise.resolve({ ok: false, error: "Tidak dapat bertanya ke tim sendiri." });
    if (src.phase !== "conference" && src.phase !== "completed") return Promise.resolve({ ok: false, error: "Sesi tanya jawab tersedia setelah solusi dipublikasikan." });
    return fetchRoomAsync(targetCode).then(function (target) {
      if (!target) return { ok: false, error: "Tim tujuan tidak ditemukan." };
      var res = mutate(targetCode, "conference", function (t) {
        if (t.phase !== "conference" && t.phase !== "completed") return abort("Tim tujuan belum membuka sesi konferensi.");
        var q = {
          id: uid("q"), fromCode: src.code, fromTeam: src.name, by: clientId, byName: asker.name,
          toTeam: t.name, text: text, answer: "", answeredBy: "", answeredAt: "", ts: nowISO()
        };
        t.conferenceQuestions.push(q);
        addLog(t, "Tim " + src.name, "Menerima pertanyaan konferensi dari " + asker.name + ".", "conference");
        return { question: q };
      });
      if (!res.ok) return res;
      var srcNow = get(srcCode);
      if (srcNow) {
        mutate(srcCode, "conference", function (s) {
          var m = meIn(s); if (m) touchActivity(m, "discuss");
          addLog(s, asker.name, "Mengirim pertanyaan ke tim " + target.name + ".", "conference");
          return {};
        });
      }
      return { ok: true, question: res.question };
    });
  }
  function answerQuestion(qid, answer) {
    return mutate(myRoomCode, "conference", function (r) {
      var me = meIn(r); if (!me) return abort("Anda bukan anggota ruangan.");
      answer = String(answer || "").trim().slice(0, 800);
      if (answer.length < 2) return abort("Jawaban tidak boleh kosong.");
      var q = (r.conferenceQuestions || []).find(function (x) { return x.id === qid; });
      if (!q) return abort("Pertanyaan tidak ditemukan.");
      q.answer = answer; q.answeredBy = me.name; q.answeredAt = nowISO();
      touchActivity(me, "discuss");
      addLog(r, me.name, "Menjawab pertanyaan konferensi dari " + q.fromTeam + ".", "conference");
      return { question: q };
    });
  }

  /* ---------- API publik lapisan ruang ---------- */
  var Rooms = {
    on: on, off: off,
    init: init,
    mode: function () { return sbClient ? "supabase" : "local"; },
    status: statusObj, syncRooms: syncRooms,
    clientId: function () { return clientId; },
    get: get, listRooms: listRooms, fetchRoomAsync: fetchRoomAsync,
    activeRoomCode: function () { return myRoomCode; },
    setActiveRoom: function (code) { myRoomCode = code ? String(code).toUpperCase() : null; },
    createRoom: createRoom, joinRoom: joinRoom, leaveRoom: leaveRoom, heartbeat: heartbeat,
    setActivity: setActivity, setTyping: setTyping,
    raiseHand: raiseHand, lowerHand: lowerHand,
    setRole: setRole, rotateRoles: rotateRoles, updateHostName: updateHostName,
    can: can, isOnline: isMemberOnline, member: memberOf,
    setMission: setMission, startNewMission: startNewMission, setPhase: setPhase,
    updateParams: updateParams, setRunning: setRunning, toggleLock: toggleLock,
    addPrediction: addPrediction, recordTrial: recordTrial, deleteTrial: deleteTrial,
    addEvidence: addEvidence, removeEvidence: removeEvidence,
    updateSolution: updateSolution, publishSolution: publishSolution, completeMission: completeMission,
    sendChat: sendChat, togglePin: togglePin, addTopic: addTopic, removeTopic: removeTopic,
    boardAdd: boardAdd, boardRemove: boardRemove, boardClear: boardClear, boardUpdate: boardUpdate,
    addPeerReview: addPeerReview, addQuestion: addQuestion, answerQuestion: answerQuestion
  };
  function init() {
    initChannel();
    if (sbClient) { initSupabaseRealtime(); syncRooms(); }
    window.addEventListener("focus", function () { if (sbClient) syncRooms(); });
  }
  init();

  window.RFMP = {
    version: "2.0",
    STORAGE_KEY: STORAGE_KEY, CHANNEL_NAME: CHANNEL_NAME,
    DEFAULT_MAX: DEFAULT_MAX, LAB_ROLE_ORDER: LAB_ROLE_ORDER,
    LAB_ROLES: LAB_ROLES, ACTIVITIES: ACTIVITIES, PHASES: PHASES,
    MEDIA: MEDIA, EXPERIMENTS: EXPERIMENTS, EVIDENCE_TYPES: EVIDENCE_TYPES,
    CASE_CATALOG: CASE_CATALOG,
    uid: uid, nowISO: nowISO, num: num, clamp: clamp, round: round, fmt: fmt,
    escapeHtml: escapeHtml, escapeAttr: escapeAttr, lineList: lineList,
    initials: initials, hueFor: hueFor, initialsAvatar: initialsAvatar,
    formatTime: formatTime, formatDateTime: formatDateTime, timeAgo: timeAgo,
    getVisitorIdentity: getVisitorIdentity, getQueryParams: getQueryParams,
    phaseIndex: phaseIndex, phaseInfo: phaseInfo, fieldLabel: fieldLabel,
    getCase: getCase, createCustomMission: createCustomMission,
    defaultParams: defaultParams, defaultTargetFor: defaultTargetFor,
    defaultProcedure: defaultProcedure, defaultVariables: defaultVariables,
    computeResults: computeResults, evaluateTrial: evaluateTrial,
    targetProgress: targetProgress, resultValue: resultValue, pitchInfo: pitchInfo,
    collectEvidence: collectEvidence, checkSolution: checkSolution,
    contributionStats: contributionStats, computeScore: computeScore, missionProgress: missionProgress,
    evidenceRoleHint: evidenceRoleHint,
    Chart: Chart, Rooms: Rooms
  };
})();
