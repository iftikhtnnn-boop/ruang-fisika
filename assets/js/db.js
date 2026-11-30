/* ==========================================================================
   Ruang Fisika — lapisan data (Supabase / demo lokal)
   --------------------------------------------------------------------------
   Semua akses data admin & formulir kontak melewati RFDB agar kode UI tidak
   perlu tahu apakah data berasal dari PostgreSQL Supabase atau localStorage.

   Mode:
     • "supabase" — URL & anon key terisi dan library supabase-js tersedia.
     • "demo"     — belum dikonfigurasi; memakai localStorage.
   ========================================================================== */
(function () {
  "use strict";

  var SESSION_KEY = "fn_admin_session";
  var LESSON_KEY = "fn_lessons";
  var MESSAGE_KEY = "fn_messages";
  var DEMO_EMAIL = "admin@fisikanikmah.id";
  var DEMO_PASSWORD = "fisika2026";

  var cfg = window.RF_SUPABASE || {};
  var url = String(cfg.url || "").trim().replace(/\/+$/, "");
  var anonKey = String(cfg.anonKey || "").trim();
  var looksConfigured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url) && anonKey.length > 20;

  var client = null;
  if (looksConfigured && window.supabase && typeof window.supabase.createClient === "function") {
    try {
      client = window.supabase.createClient(url, anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
      });
    } catch (err) {
      console.error("[RFDB] Gagal membuat klien Supabase:", err);
    }
  }

  var mode = client ? "supabase" : "demo";
  var state = { lessons: [], messages: [] };

  /* ---------- Util ---------- */
  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  function slugify(text) {
    return String(text || "")
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "materi";
  }

  function uniqueSlug(base, ignoreId) {
    var taken = state.lessons
      .filter(function (l) { return l.id !== ignoreId; })
      .map(function (l) { return l.slug; });
    if (taken.indexOf(base) === -1) return base;
    var i = 2;
    while (taken.indexOf(base + "-" + i) !== -1) i += 1;
    return base + "-" + i;
  }

  function friendlyError(err) {
    var msg = (err && (err.message || err.error_description || err.hint)) || "Terjadi kesalahan tak terduga.";
    if (/relation .* does not exist/i.test(msg)) {
      return "Tabel database belum dibuat. Jalankan supabase/schema.sql di SQL Editor Supabase.";
    }
    if (/JWT|Invalid API key|apikey/i.test(msg)) {
      return "Kunci Supabase tidak valid. Periksa assets/js/supabase-config.js.";
    }
    if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
      return "Tidak dapat menghubungi Supabase. Periksa koneksi internet dan URL project.";
    }
    if (/Invalid login credentials/i.test(msg)) {
      return "Email atau kata sandi tidak cocok.";
    }
    if (/Email not confirmed/i.test(msg)) {
      return "Email admin belum dikonfirmasi. Konfirmasi lewat email atau matikan konfirmasi di Supabase Auth.";
    }
    return msg;
  }

  /* ---------- Data contoh (mode demo) ---------- */
  function seedLessons() {
    return [
      {
        id: "demo-1",
        title: "Gelombang: Konsep Dasar & Besaran Fisis",
        slug: "gelombang-konsep-dasar",
        category: "Gelombang",
        summary: "Definisi, klasifikasi, serta hubungan antara amplitudo, frekuensi, periode, panjang gelombang, dan cepat rambat.",
        status: "published",
        simulation: true,
        views: 1284,
        date: "2026-10-28T09:00:00.000Z"
      },
      {
        id: "demo-2",
        title: "Bunyi: Sifat, Nada, dan Resonansi",
        slug: "bunyi-sifat-nada-resonansi",
        category: "Bunyi",
        summary: "Mengenal gelombang bunyi, rentang pendengaran manusia, tinggi nada, kuat bunyi, dan peristiwa resonansi.",
        status: "published",
        simulation: true,
        views: 986,
        date: "2026-10-30T10:30:00.000Z"
      },
      {
        id: "demo-3",
        title: "Efek Doppler & Penerapannya",
        slug: "efek-doppler",
        category: "Bunyi",
        summary: "Menghitung pergeseran frekuensi bunyi akibat gerak sumber dan pengamat, lengkap dengan contoh sehari-hari.",
        status: "published",
        simulation: false,
        views: 412,
        date: "2026-11-02T08:15:00.000Z"
      },
      {
        id: "demo-4",
        title: "Gelombang Berdiri pada Dawai",
        slug: "gelombang-berdiri-dawai",
        category: "Gelombang",
        summary: "Pola simpul dan perut pada dawai dengan dua ujung terikat, serta hubungan nada dasar dan nada atas.",
        status: "draft",
        simulation: false,
        views: 0,
        date: "2026-11-05T13:20:00.000Z"
      },
      {
        id: "demo-5",
        title: "Pengantar Getaran Harmonis",
        slug: "pengantar-getaran-harmonis",
        category: "Gelombang",
        summary: "Simpangan, kecepatan, dan percepatan pada getaran harmonis sederhana sebagai fondasi materi gelombang.",
        status: "draft",
        simulation: true,
        views: 0,
        date: "2026-11-07T07:45:00.000Z"
      }
    ];
  }

  function seedMessages() {
    return [
      {
        id: "msg-1",
        name: "Rania Putri",
        email: "rania@example.com",
        subject: "Terima kasih simulasi gelombang",
        message: "Bu, simulasi gelombangnya membantu sekali. Saya jadi paham kenapa λ berubah saat frekuensi dinaikkan.",
        date: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
        read: false
      },
      {
        id: "msg-2",
        name: "Pak Hendra",
        email: "hendra@example.com",
        subject: "Kolaborasi modul ajar",
        message: "Selamat pagi Bu Iftikhatun, kami tertarik mengadaptasi modul gelombang untuk pelatihan guru di sekolah kami.",
        date: new Date(Date.now() - 1000 * 60 * 60 * 27).toISOString(),
        read: false
      },
      {
        id: "msg-3",
        name: "Dewi Lestari",
        email: "dewi@example.com",
        subject: "Pertanyaan efek Doppler",
        message: "Apakah bisa ditambahkan contoh soal efek Doppler untuk pengamat yang bergerak menjauhi sumber?",
        date: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(),
        read: true
      }
    ];
  }

  function loadDemoLessons() {
    var rows = readJSON(LESSON_KEY, null);
    if (!Array.isArray(rows)) {
      rows = seedLessons();
      writeJSON(LESSON_KEY, rows);
    }
    return rows;
  }

  function loadDemoMessages() {
    var rows = readJSON(MESSAGE_KEY, null);
    if (!Array.isArray(rows)) {
      rows = seedMessages();
      writeJSON(MESSAGE_KEY, rows);
    }
    return rows;
  }

  /* ---------- Pemetaan baris database ---------- */
  function mapLesson(row) {
    return {
      id: row.id,
      title: row.title,
      slug: row.slug,
      category: row.category,
      summary: row.summary || "",
      content: row.content || "",
      status: row.status,
      simulation: !!row.simulation,
      views: Number(row.views) || 0,
      date: row.updated_at || row.created_at
    };
  }

  function mapMessage(row) {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      subject: row.subject || "",
      message: row.message,
      read: !!row.is_read,
      date: row.created_at
    };
  }

  /* ---------- API ---------- */
  async function init() {
    if (mode === "supabase") {
      var lessonsRes = await client
        .from("lessons")
        .select("*")
        .order("updated_at", { ascending: false });
      if (lessonsRes.error) throw new Error(friendlyError(lessonsRes.error));
      state.lessons = (lessonsRes.data || []).map(mapLesson);

      var messagesRes = await client
        .from("messages")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (messagesRes.error) throw new Error(friendlyError(messagesRes.error));
      state.messages = (messagesRes.data || []).map(mapMessage);
    } else {
      state.lessons = loadDemoLessons();
      state.messages = loadDemoMessages();
    }
    return state;
  }

  async function signIn(email, password) {
    var emailVal = String(email || "").trim();
    var passVal = String(password || "");

    if (mode === "supabase") {
      var res = await client.auth.signInWithPassword({ email: emailVal, password: passVal });
      if (res.error) return { ok: false, message: friendlyError(res.error) };
      return { ok: true, user: res.data.user };
    }

    if (emailVal.toLowerCase() === DEMO_EMAIL && passVal === DEMO_PASSWORD) {
      writeJSON(SESSION_KEY, {
        name: "Iftikhatun Nikmah",
        email: DEMO_EMAIL,
        at: new Date().toISOString()
      });
      return { ok: true };
    }
    return { ok: false, message: "Email atau kata sandi tidak cocok. Gunakan akun demo di bawah formulir." };
  }

  async function getSession() {
    if (mode === "supabase") {
      var res = await client.auth.getSession();
      var session = res.data && res.data.session;
      if (!session) return null;
      var user = session.user || {};
      var meta = user.user_metadata || {};
      return {
        name: meta.full_name || meta.name || user.email || "Administrator",
        email: user.email || ""
      };
    }
    var s = readJSON(SESSION_KEY, null);
    return s && s.email ? s : null;
  }

  async function signOut() {
    if (mode === "supabase") {
      try { await client.auth.signOut(); } catch (err) { /* diabaikan */ }
      return;
    }
    try { localStorage.removeItem(SESSION_KEY); } catch (err) { /* diabaikan */ }
  }

  async function saveLesson(data, id) {
    var title = String(data.title || "").trim();
    var category = String(data.category || "").trim();
    var summary = String(data.summary || "").trim();
    var status = data.status === "published" || data.status === "scheduled" ? data.status : "draft";
    var simulation = !!data.simulation;
    var slug = uniqueSlug(slugify(data.slug || title), id);

    if (mode === "supabase") {
      var payload = {
        title: title,
        slug: slug,
        category: category,
        summary: summary,
        status: status,
        simulation: simulation
      };
      var res;
      if (id) {
        res = await client.from("lessons").update(payload).eq("id", id).select().single();
      } else {
        res = await client.from("lessons").insert(payload).select().single();
      }
      if (res.error) throw new Error(friendlyError(res.error));
      var mapped = mapLesson(res.data);
      state.lessons = id
        ? state.lessons.map(function (l) { return l.id === id ? mapped : l; })
        : [mapped].concat(state.lessons);
      return mapped;
    }

    // mode demo
    if (id) {
      var found = null;
      state.lessons = state.lessons.map(function (lesson) {
        if (lesson.id !== id) return lesson;
        found = Object.assign({}, lesson, {
          title: title,
          slug: slug,
          category: category,
          summary: summary,
          status: status,
          simulation: simulation,
          date: new Date().toISOString()
        });
        return found;
      });
      if (!found) throw new Error("Materi tidak ditemukan. Muat ulang halaman lalu coba lagi.");
      writeJSON(LESSON_KEY, state.lessons);
      return found;
    }

    var created = {
      id: "demo-" + Date.now().toString(36),
      title: title,
      slug: slug,
      category: category,
      summary: summary,
      status: status,
      simulation: simulation,
      views: 0,
      date: new Date().toISOString()
    };
    state.lessons = [created].concat(state.lessons);
    writeJSON(LESSON_KEY, state.lessons);
    return created;
  }

  async function deleteLesson(id) {
    if (mode === "supabase") {
      var res = await client.from("lessons").delete().eq("id", id);
      if (res.error) throw new Error(friendlyError(res.error));
    } else {
      writeJSON(LESSON_KEY, state.lessons.filter(function (l) { return l.id !== id; }));
    }
    state.lessons = state.lessons.filter(function (l) { return l.id !== id; });
  }

  async function addMessage(data) {
    var payload = {
      name: String(data.name || "").trim(),
      email: String(data.email || "").trim(),
      subject: String(data.subject || "").trim(),
      message: String(data.message || "").trim()
    };

    if (mode === "supabase") {
      var res = await client.from("messages").insert(payload);
      if (res.error) throw new Error(friendlyError(res.error));
      return true;
    }

    var demo = Object.assign({}, payload, {
      id: "msg-" + Date.now().toString(36),
      date: new Date().toISOString(),
      read: false
    });
    var rows = readJSON(MESSAGE_KEY, null);
    if (!Array.isArray(rows)) rows = seedMessages();
    rows.unshift(demo);
    writeJSON(MESSAGE_KEY, rows.slice(0, 50));
    return true;
  }

  async function markMessageRead(id, read) {
    if (mode === "supabase") {
      var res = await client.from("messages").update({ is_read: !!read }).eq("id", id);
      if (res.error) throw new Error(friendlyError(res.error));
    }
    state.messages = state.messages.map(function (m) {
      return m.id === id ? Object.assign({}, m, { read: !!read }) : m;
    });
    if (mode === "demo") writeJSON(MESSAGE_KEY, state.messages);
  }

  function resetDemo() {
    if (mode === "supabase") {
      throw new Error("Reset data demo hanya tersedia saat Supabase belum dikonfigurasi.");
    }
    try {
      localStorage.removeItem(LESSON_KEY);
      localStorage.removeItem(MESSAGE_KEY);
    } catch (err) { /* diabaikan */ }
    state.lessons = loadDemoLessons();
    state.messages = loadDemoMessages();
    return state;
  }

  function onAuthChange(callback) {
    if (mode !== "supabase" || typeof callback !== "function") return function () {};
    var sub = client.auth.onAuthStateChange(function (event) { callback(event); });
    return function () {
      if (sub && sub.data && sub.data.subscription) sub.data.subscription.unsubscribe();
    };
  }

  window.RFDB = {
    mode: mode,
    configured: mode === "supabase",
    client: client,
    state: state,
    demoEmail: DEMO_EMAIL,
    demoPassword: DEMO_PASSWORD,
    init: init,
    signIn: signIn,
    signOut: signOut,
    getSession: getSession,
    saveLesson: saveLesson,
    deleteLesson: deleteLesson,
    addMessage: addMessage,
    markMessageRead: markMessageRead,
    resetDemo: resetDemo,
    onAuthChange: onAuthChange,
    friendlyError: friendlyError
  };
})();
