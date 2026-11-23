/* ==========================================================================
   Ruang Fisika — Admin login & dashboard (frontend prototype)
   ========================================================================== */
(function () {
  "use strict";

  var SESSION_KEY = "fn_admin_session";
  var LESSON_KEY = "fn_lessons";
  var MESSAGE_KEY = "fn_messages";
  var DEMO_EMAIL = "admin@fisikanikmah.id";
  var DEMO_PASSWORD = "fisika2026";

  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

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

  function formatDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  }

  function getSession() {
    var s = readJSON(SESSION_KEY, null);
    if (s && s.email) return s;
    return null;
  }

  function seedLessons() {
    return [
      {
        id: 1,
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
        id: 2,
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
        id: 3,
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
        id: 4,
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
        id: 5,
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
        name: "Rania Putri",
        email: "rania@example.com",
        subject: "Terima kasih simulasi gelombang",
        message: "Bu, simulasi gelombangnya membantu sekali. Saya jadi paham kenapa λ berubah saat frekuensi dinaikkan.",
        date: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
        read: false
      },
      {
        name: "Pak Hendra",
        email: "hendra@example.com",
        subject: "Kolaborasi modul ajar",
        message: "Selamat pagi Bu Iftikhatun, kami tertarik mengadaptasi modul gelombang untuk pelatihan guru di sekolah kami.",
        date: new Date(Date.now() - 1000 * 60 * 60 * 27).toISOString(),
        read: false
      },
      {
        name: "Dewi Lestari",
        email: "dewi@example.com",
        subject: "Pertanyaan efek Doppler",
        message: "Apakah bisa ditambahkan contoh soal efek Doppler untuk pengamat yang bergerak menjauhi sumber?",
        date: new Date(Date.now() - 1000 * 60 * 60 * 52).toISOString(),
        read: true
      }
    ];
  }

  function loadLessons() {
    var lessons = readJSON(LESSON_KEY, null);
    if (!Array.isArray(lessons)) {
      lessons = seedLessons();
      writeJSON(LESSON_KEY, lessons);
    }
    return lessons;
  }

  function loadMessages() {
    var messages = readJSON(MESSAGE_KEY, null);
    if (!Array.isArray(messages)) {
      messages = seedMessages();
      writeJSON(MESSAGE_KEY, messages);
    }
    return messages;
  }

  /* ---------- Toast ---------- */
  function showToast(title, message, type) {
    var stack = document.getElementById("toastStack");
    if (!stack) return;
    var toast = document.createElement("div");
    toast.className = "toast" + (type === "error" ? " error" : "");
    toast.innerHTML =
      '<span class="toast-icon"><span data-icon="' + (type === "error" ? "alert-triangle" : "check-circle") + '"></span></span>' +
      "<div><strong>" + escapeHtml(title) + "</strong><span>" + escapeHtml(message) + "</span></div>";
    stack.appendChild(toast);
    if (window.RF) window.RF.initIcons(toast);
    requestAnimationFrame(function () { toast.classList.add("is-visible"); });
    setTimeout(function () {
      toast.classList.remove("is-visible");
      setTimeout(function () { toast.remove(); }, 300);
    }, 4200);
  }

  /* ======================================================================
     LOGIN
     ====================================================================== */
  function initLogin() {
    var form = document.getElementById("loginForm");
    if (!form) return;

    var email = document.getElementById("loginEmail");
    var password = document.getElementById("loginPassword");
    var toggle = document.getElementById("passwordToggle");
    var error = document.getElementById("loginError");
    var demoFill = document.getElementById("demoFill");

    if (toggle && password) {
      toggle.addEventListener("click", function () {
        var isPassword = password.type === "password";
        password.type = isPassword ? "text" : "password";
        toggle.innerHTML = '<span data-icon="' + (isPassword ? "eye-off" : "eye") + '"></span>';
        if (window.RF) window.RF.initIcons(toggle);
        toggle.setAttribute("aria-label", isPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
      });
    }

    if (demoFill) {
      demoFill.addEventListener("click", function (e) {
        e.preventDefault();
        if (email) email.value = DEMO_EMAIL;
        if (password) password.value = DEMO_PASSWORD;
        if (error) error.classList.remove("is-visible");
        if (password) password.focus();
      });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var emailVal = email ? email.value.trim().toLowerCase() : "";
      var passVal = password ? password.value : "";

      if (!emailVal || !passVal) {
        showLoginError("Email dan kata sandi wajib diisi.");
        return;
      }
      if (emailVal !== DEMO_EMAIL || passVal !== DEMO_PASSWORD) {
        showLoginError("Email atau kata sandi tidak cocok. Gunakan akun demo di bawah formulir.");
        return;
      }

      writeJSON(SESSION_KEY, {
        name: "Iftikhatun Nikmah",
        email: DEMO_EMAIL,
        at: new Date().toISOString()
      });
      var btn = form.querySelector('button[type="submit"]');
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span data-icon="check"></span> Berhasil, mengalihkan…';
        if (window.RF) window.RF.initIcons(btn);
      }
      setTimeout(function () {
        window.location.href = "dashboard.html";
      }, 450);
    });

    function showLoginError(msg) {
      if (!error) return;
      var text = error.querySelector("span:last-child") || error;
      text.textContent = msg;
      error.classList.add("is-visible");
      if (password) password.focus();
    }
  }

  /* ======================================================================
     DASHBOARD
     ====================================================================== */
  function initDashboard() {
    if (!document.getElementById("adminDashboard")) return;
    var session = getSession();
    if (!session) {
      window.location.replace("login.html");
      return;
    }

    var lessons = loadLessons();
    var messages = loadMessages();
    var editingId = null;

    var els = {
      tbody: document.getElementById("lessonTableBody"),
      search: document.getElementById("lessonSearch"),
      status: document.getElementById("statusFilter"),
      add: document.getElementById("addLesson"),
      modal: document.getElementById("lessonModal"),
      modalTitle: document.getElementById("modalTitle"),
      modalSubtitle: document.getElementById("modalSubtitle"),
      form: document.getElementById("lessonForm"),
      fieldId: document.getElementById("lessonId"),
      fieldTitle: document.getElementById("lessonTitle"),
      fieldCategory: document.getElementById("lessonCategory"),
      fieldSummary: document.getElementById("lessonSummary"),
      fieldStatus: document.getElementById("lessonStatus"),
      fieldSimulation: document.getElementById("lessonSimulation"),
      statTotal: document.getElementById("statTotal"),
      statPublished: document.getElementById("statPublished"),
      statDraft: document.getElementById("statDraft"),
      statViews: document.getElementById("statViews"),
      messagesList: document.getElementById("messagesList"),
      messageCount: document.getElementById("messageCount"),
      messageNavCount: document.getElementById("messageNavCount"),
      greeting: document.getElementById("adminGreeting"),
      chart: document.getElementById("viewsChart"),
      empty: document.getElementById("lessonEmpty")
    };

    if (els.greeting) {
      var firstName = (session.name || "Ibu Iftikhatun").split(" ")[0];
      els.greeting.textContent = "Selamat datang, " + firstName + "!";
    }

    function totals() {
      var published = lessons.filter(function (l) { return l.status === "published"; }).length;
      var draft = lessons.filter(function (l) { return l.status !== "published"; }).length;
      var views = lessons.reduce(function (sum, l) { return sum + (Number(l.views) || 0); }, 0);
      return { total: lessons.length, published: published, draft: draft, views: views };
    }

    function renderStats() {
      var t = totals();
      if (els.statTotal) els.statTotal.textContent = t.total;
      if (els.statPublished) els.statPublished.textContent = t.published;
      if (els.statDraft) els.statDraft.textContent = t.draft;
      if (els.statViews) els.statViews.textContent = t.views.toLocaleString("id-ID");
    }

    function statusBadge(status) {
      if (status === "published") return '<span class="status-badge status-published">Published</span>';
      if (status === "scheduled") return '<span class="status-badge status-scheduled">Terjadwal</span>';
      return '<span class="status-badge status-draft">Draft</span>';
    }

    function renderTable() {
      if (!els.tbody) return;
      var q = els.search ? els.search.value.trim().toLowerCase() : "";
      var statusFilter = els.status ? els.status.value : "all";
      var rows = lessons.filter(function (lesson) {
        var matchQ = !q || (lesson.title + " " + lesson.category + " " + lesson.summary).toLowerCase().indexOf(q) !== -1;
        var matchStatus = statusFilter === "all" || lesson.status === statusFilter;
        return matchQ && matchStatus;
      });

      rows.sort(function (a, b) { return new Date(b.date) - new Date(a.date); });

      els.tbody.innerHTML = rows.map(function (lesson) {
        var isBunyi = lesson.category === "Bunyi";
        var thumbIcon = isBunyi ? "audio-lines" : "waves";
        var viewLink = isBunyi ? "../materi/bunyi.html" : "../materi/gelombang.html";
        return '<tr data-id="' + lesson.id + '">' +
          '<td><div class="table-lesson"><span class="table-thumb ' + (isBunyi ? "emerald" : "") + '"><span data-icon="' + thumbIcon + '"></span></span><div><strong>' + escapeHtml(lesson.title) + '</strong><small>' + escapeHtml(lesson.category) + ' · ' + (lesson.simulation ? "dengan simulasi" : "tanpa simulasi") + '</small></div></div></td>' +
          '<td>' + statusBadge(lesson.status) + '</td>' +
          '<td>' + (Number(lesson.views) || 0).toLocaleString("id-ID") + '</td>' +
          '<td>' + formatDate(lesson.date) + '</td>' +
          '<td><div class="table-actions">' +
          '<a class="tbl-btn" href="' + viewLink + '" target="_blank" rel="noopener" aria-label="Lihat materi"><span data-icon="eye"></span></a>' +
          '<button class="tbl-btn" type="button" data-action="edit" aria-label="Edit materi"><span data-icon="pencil"></span></button>' +
          '<button class="tbl-btn danger" type="button" data-action="delete" aria-label="Hapus materi"><span data-icon="trash-2"></span></button>' +
          '</div></td>' +
          '</tr>';
      }).join("");

      if (els.empty) {
        els.empty.classList.toggle("is-hidden", rows.length > 0);
        if (!rows.length) els.empty.innerHTML = '<span data-icon="search"></span><p>Tidak ada materi yang cocok dengan pencarian.</p>';
      }

      if (window.RF) window.RF.initIcons(els.tbody);
      if (window.RF) window.RF.initIcons(els.empty);
    }

    function renderMessages() {
      if (!els.messagesList) return;
      var unread = messages.filter(function (m) { return !m.read; }).length;
      if (els.messageCount) els.messageCount.textContent = unread;
      if (els.messageNavCount) els.messageNavCount.textContent = messages.length;

      els.messagesList.innerHTML = messages.slice(0, 4).map(function (m) {
        var initials = (m.name || "?").split(" ").map(function (p) { return p[0]; }).slice(0, 2).join("").toUpperCase();
        return '<div class="side-item">' +
          '<span class="avatar-sm">' + escapeHtml(initials) + '</span>' +
          '<div><strong>' + escapeHtml(m.name) + '</strong>' +
          '<p>' + escapeHtml(m.subject || m.message) + '</p>' +
          '<time datetime="' + escapeHtml(m.date) + '">' + formatDate(m.date) + '</time></div>' +
          '</div>';
      }).join("") || '<p class="text-muted" style="font-size:11px">Belum ada pesan masuk.</p>';
    }

    function renderChart() {
      if (!els.chart) return;
      var base = totals().views;
      var steps = [0.34, 0.52, 0.43, 0.68, 0.57, 0.82, 0.74];
      var days = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
      els.chart.innerHTML = steps.map(function (s, i) {
        var pct = Math.max(8, Math.round(s * 100));
        return '<div class="bar"><span style="height:' + pct + '%"></span><small>' + days[i] + '</small></div>';
      }).join("");
      els.chart.setAttribute("title", "Total " + base.toLocaleString("id-ID") + " kunjungan");
    }

    function refresh() {
      renderStats();
      renderTable();
      renderMessages();
      renderChart();
    }

    function openModal(lesson) {
      if (!els.modal) return;
      editingId = lesson ? lesson.id : null;
      if (els.modalTitle) els.modalTitle.textContent = lesson ? "Edit Materi" : "Tambah Materi Baru";
      if (els.modalSubtitle) els.modalSubtitle.textContent = lesson ? "Perbarui konten, kategori, atau status publikasi." : "Lengkapi informasi dasar materi. Konten lengkap dapat ditambahkan kemudian.";
      if (els.form) els.form.reset();
      if (lesson) {
        if (els.fieldId) els.fieldId.value = lesson.id;
        if (els.fieldTitle) els.fieldTitle.value = lesson.title;
        if (els.fieldCategory) els.fieldCategory.value = lesson.category;
        if (els.fieldSummary) els.fieldSummary.value = lesson.summary || "";
        if (els.fieldStatus) els.fieldStatus.value = lesson.status;
        if (els.fieldSimulation) els.fieldSimulation.checked = !!lesson.simulation;
      } else if (els.fieldId) {
        els.fieldId.value = "";
      }
      els.modal.classList.add("is-open");
      document.body.classList.add("no-scroll");
      setTimeout(function () {
        if (els.fieldTitle) els.fieldTitle.focus();
      }, 100);
    }

    function closeModal() {
      if (!els.modal) return;
      els.modal.classList.remove("is-open");
      document.body.classList.remove("no-scroll");
      editingId = null;
    }

    if (els.add) els.add.addEventListener("click", function () { openModal(null); });
    document.querySelectorAll("[data-open-add]").forEach(function (btn) {
      btn.addEventListener("click", function () { openModal(null); });
    });
    document.querySelectorAll("[data-close-modal]").forEach(function (btn) {
      btn.addEventListener("click", closeModal);
    });
    if (els.modal) {
      els.modal.addEventListener("click", function (e) {
        if (e.target === els.modal) closeModal();
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && els.modal && els.modal.classList.contains("is-open")) closeModal();
    });

    if (els.form) {
      els.form.addEventListener("submit", function (e) {
        e.preventDefault();
        var title = els.fieldTitle ? els.fieldTitle.value.trim() : "";
        var category = els.fieldCategory ? els.fieldCategory.value : "";
        var summary = els.fieldSummary ? els.fieldSummary.value.trim() : "";
        var status = els.fieldStatus ? els.fieldStatus.value : "draft";
        var simulation = els.fieldSimulation ? els.fieldSimulation.checked : false;

        if (!title || !category) {
          showToast("Data belum lengkap", "Judul dan kategori materi wajib diisi.", "error");
          if (!title && els.fieldTitle) els.fieldTitle.focus();
          return;
        }

        var saved = false;
        if (editingId) {
          lessons = lessons.map(function (lesson) {
            if (lesson.id !== editingId) return lesson;
            saved = true;
            return {
              id: lesson.id,
              title: title,
              slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
              category: category,
              summary: summary,
              status: status,
              simulation: simulation,
              views: lesson.views,
              date: new Date().toISOString()
            };
          });
        } else {
          var newId = lessons.reduce(function (max, l) { return Math.max(max, Number(l.id) || 0); }, 0) + 1;
          lessons.unshift({
            id: newId,
            title: title,
            slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
            category: category,
            summary: summary,
            status: status,
            simulation: simulation,
            views: 0,
            date: new Date().toISOString()
          });
          saved = true;
        }

        if (!saved) {
          showToast("Gagal menyimpan", "Materi tidak ditemukan. Muat ulang halaman lalu coba lagi.", "error");
          return;
        }

        if (!writeJSON(LESSON_KEY, lessons)) {
          showToast("Penyimpanan penuh", "Perubahan tidak dapat disimpan di browser ini.", "error");
          return;
        }
        refresh();
        closeModal();
        showToast(
          editingId ? "Materi diperbarui" : "Materi ditambahkan",
          '"' + title + '" berhasil disimpan sebagai ' + (status === "published" ? "materi terbit." : "draft.")
        );
      });
    }

    if (els.tbody) {
      els.tbody.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-action]");
        if (!btn) return;
        var row = btn.closest("tr");
        if (!row) return;
        var id = Number(row.getAttribute("data-id"));
        var lesson = lessons.find(function (l) { return l.id === id; });
        if (!lesson) return;

        if (btn.getAttribute("data-action") === "edit") {
          openModal(lesson);
        } else if (btn.getAttribute("data-action") === "delete") {
          var confirmed = window.confirm('Hapus materi "' + lesson.title + '"?\n\nTindakan ini tidak dapat dibatalkan.');
          if (!confirmed) return;
          lessons = lessons.filter(function (l) { return l.id !== id; });
          writeJSON(LESSON_KEY, lessons);
          refresh();
          showToast("Materi dihapus", '"' + lesson.title + '" telah dihapus dari daftar.');
        }
      });
    }

    if (els.search) els.search.addEventListener("input", renderTable);
    if (els.status) els.status.addEventListener("change", renderTable);

    // Sidebar mobile
    var sidebar = document.getElementById("adminSidebar");
    var backdrop = document.getElementById("sidebarBackdrop");
    var menuBtn = document.getElementById("adminMenuBtn");
    function closeSidebar() {
      if (sidebar) sidebar.classList.remove("is-open");
      if (backdrop) backdrop.classList.remove("is-open");
    }
    if (menuBtn && sidebar) {
      menuBtn.addEventListener("click", function () {
        sidebar.classList.toggle("is-open");
        if (backdrop) backdrop.classList.toggle("is-open");
      });
    }
    if (backdrop) backdrop.addEventListener("click", closeSidebar);
    document.querySelectorAll(".admin-nav a").forEach(function (a) {
      a.addEventListener("click", closeSidebar);
    });

    // Logout
    document.querySelectorAll("[data-logout]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        try { localStorage.removeItem(SESSION_KEY); } catch (err) {}
        window.location.href = "login.html";
      });
    });

    // Navigation smooth scroll for message card
    document.querySelectorAll("[data-scroll-to]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = document.getElementById(btn.getAttribute("data-scroll-to"));
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        closeSidebar();
      });
    });

    // Reset demo data
    var resetDemo = document.getElementById("resetDemoData");
    if (resetDemo) {
      resetDemo.addEventListener("click", function () {
        var yes = window.confirm("Kembalikan data contoh (materi & pesan) ke kondisi awal?");
        if (!yes) return;
        try {
          localStorage.removeItem(LESSON_KEY);
          localStorage.removeItem(MESSAGE_KEY);
        } catch (err) {}
        lessons = loadLessons();
        messages = loadMessages();
        refresh();
        showToast("Data contoh dipulihkan", "Daftar materi dan pesan telah dikembalikan ke kondisi awal.");
      });
    }

    refresh();
  }

  ready(function () {
    initLogin();
    initDashboard();
  });
})();
