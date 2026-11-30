/* ==========================================================================
   Ruang Fisika — Admin login & dashboard
   --------------------------------------------------------------------------
   Data & autentikasi melewati window.RFDB (lihat assets/js/db.js), sehingga
   otomatis memakai Supabase PostgreSQL bila sudah dikonfigurasi, atau
   localStorage saat masih dalam mode demo.
   ========================================================================== */
(function () {
  "use strict";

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

  function formatDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  }

  function db() {
    return window.RFDB || null;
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
    }, 4600);
  }

  /* ======================================================================
     LOGIN
     ====================================================================== */
  function initLogin() {
    var form = document.getElementById("loginForm");
    if (!form) return;

    var api = db();
    var email = document.getElementById("loginEmail");
    var password = document.getElementById("loginPassword");
    var toggle = document.getElementById("passwordToggle");
    var error = document.getElementById("loginError");
    var demoFill = document.getElementById("demoFill");
    var demoBox = document.querySelector("[data-demo-box]");
    var liveBox = document.querySelector("[data-live-box]");

    if (api && api.configured) {
      if (demoBox) demoBox.hidden = true;
      if (liveBox) liveBox.hidden = false;
      if (email) email.placeholder = "email admin Anda";
    }

    if (toggle && password) {
      toggle.addEventListener("click", function () {
        var isPassword = password.type === "password";
        password.type = isPassword ? "text" : "password";
        toggle.innerHTML = '<span data-icon="' + (isPassword ? "eye-off" : "eye") + '"></span>';
        if (window.RF) window.RF.initIcons(toggle);
        toggle.setAttribute("aria-label", isPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi");
      });
    }

    if (demoFill && api) {
      demoFill.addEventListener("click", function (e) {
        e.preventDefault();
        if (email) email.value = api.demoEmail;
        if (password) password.value = api.demoPassword;
        if (error) error.classList.remove("is-visible");
        if (password) password.focus();
      });
    }

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (!api) {
        showLoginError("Lapisan data belum dimuat. Muat ulang halaman.");
        return;
      }

      var emailVal = email ? email.value.trim() : "";
      var passVal = password ? password.value : "";

      if (!emailVal || !passVal) {
        showLoginError("Email dan kata sandi wajib diisi.");
        return;
      }

      var btn = form.querySelector('button[type="submit"]');
      var original = btn ? btn.innerHTML : "";
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<span data-icon="refresh-cw"></span> Memeriksa…';
        if (window.RF) window.RF.initIcons(btn);
      }

      var result;
      try {
        result = await api.signIn(emailVal, passVal);
      } catch (err) {
        result = { ok: false, message: api.friendlyError(err) };
      }

      if (!result.ok) {
        showLoginError(result.message || "Gagal masuk. Coba lagi.");
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = original;
          if (window.RF) window.RF.initIcons(btn);
        }
        return;
      }

      if (btn) btn.innerHTML = '<span data-icon="check"></span> Berhasil, mengalihkan…';
      if (window.RF) window.RF.initIcons(btn);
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

    var api = db();
    if (!api) {
      console.error("[Admin] RFDB tidak ditemukan. Pastikan assets/js/db.js dimuat.");
      return;
    }

    var lessons = [];
    var messages = [];
    var editingId = null;
    var loading = true;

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

    /* ---------- Status koneksi ---------- */
    var topbarLeft = document.querySelector(".admin-topbar-left");
    if (topbarLeft) {
      var pill = document.createElement("span");
      pill.className = "badge " + (api.configured ? "badge-emerald" : "badge-slate");
      pill.style.marginLeft = "10px";
      pill.innerHTML = api.configured
        ? '<span data-icon="check-circle"></span> Supabase'
        : '<span data-icon="info"></span> Mode demo';
      topbarLeft.appendChild(pill);
      if (window.RF) window.RF.initIcons(pill);
    }

    /* ---------- Guard sesi + muat data ---------- */
    (async function boot() {
      if (els.tbody) {
        els.tbody.innerHTML = '<tr><td colspan="5" style="padding:22px;text-align:center;color:var(--slate-400)">Memuat data dari ' +
          (api.configured ? "Supabase" : "penyimpanan lokal") + "…</td></tr>";
      }

      var session = null;
      try {
        session = await api.getSession();
      } catch (err) {
        console.error("[Admin] Gagal memeriksa sesi:", err);
      }

      if (!session) {
        window.location.replace("login.html");
        return;
      }

      if (els.greeting) {
        var firstName = String(session.name || "Iftikhatun").split(" ")[0];
        els.greeting.textContent = "Selamat datang, " + firstName + "!";
      }

      var userEmail = document.querySelector("[data-admin-email]");
      if (userEmail) userEmail.textContent = session.email || "";

      try {
        var loaded = await api.init();
        lessons = loaded.lessons;
        messages = loaded.messages;
        loading = false;
      } catch (err) {
        loading = false;
        if (els.tbody) {
          els.tbody.innerHTML = '<tr><td colspan="5" style="padding:22px;text-align:center;color:#b91c1c">' +
            escapeHtml(api.friendlyError(err)) + "</td></tr>";
        }
        showToast("Gagal memuat data", api.friendlyError(err), "error");
        return;
      }

      refresh();

      if (!api.configured) {
        showToast(
          "Mode demo lokal",
          "Supabase belum dikonfigurasi. Data disimpan di browser ini saja — lihat supabase/README.md."
        );
      }
    })();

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
        var haystack = (lesson.title + " " + lesson.category + " " + (lesson.summary || "")).toLowerCase();
        var matchQ = !q || haystack.indexOf(q) !== -1;
        var matchStatus = statusFilter === "all" || lesson.status === statusFilter;
        return matchQ && matchStatus;
      });

      rows.sort(function (a, b) { return new Date(b.date) - new Date(a.date); });

      if (!rows.length) {
        els.tbody.innerHTML = "";
        if (els.empty) {
          els.empty.classList.remove("is-hidden");
          els.empty.innerHTML = '<span data-icon="search"></span><p>' +
            (loading ? "Memuat data…" : "Tidak ada materi yang cocok dengan pencarian.") + "</p>";
          if (window.RF) window.RF.initIcons(els.empty);
        }
        return;
      }

      if (els.empty) els.empty.classList.add("is-hidden");

      els.tbody.innerHTML = rows.map(function (lesson) {
        var isBunyi = lesson.category === "Bunyi";
        var thumbIcon = isBunyi ? "audio-lines" : "waves";
        var viewLink = isBunyi ? "../materi/bunyi.html" : "../materi/gelombang.html";
        return '<tr data-id="' + escapeHtml(lesson.id) + '">' +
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

      if (window.RF) window.RF.initIcons(els.tbody);
    }

    function renderMessages() {
      if (!els.messagesList) return;
      var unread = messages.filter(function (m) { return !m.read; }).length;
      if (els.messageCount) els.messageCount.textContent = unread;
      if (els.messageNavCount) els.messageNavCount.textContent = messages.length;

      els.messagesList.innerHTML = messages.slice(0, 4).map(function (m) {
        var initials = (m.name || "?").split(" ").map(function (p) { return p[0]; }).slice(0, 2).join("").toUpperCase();
        return '<button class="side-item" type="button" data-message-id="' + escapeHtml(m.id) + '" data-read="' + (m.read ? "1" : "0") + '" style="width:100%;text-align:left;border:0;background:transparent;cursor:pointer">' +
          '<span class="avatar-sm">' + escapeHtml(initials) + '</span>' +
          '<div><strong>' + escapeHtml(m.name) + (m.read ? "" : ' <span class="status-badge status-draft" style="font-size:8px">baru</span>') + '</strong>' +
          '<p>' + escapeHtml(m.subject || m.message) + '</p>' +
          '<time datetime="' + escapeHtml(m.date) + '">' + formatDate(m.date) + '</time></div>' +
          '</button>';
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
      els.form.addEventListener("submit", async function (e) {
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

        var wasEditing = !!editingId;
        var targetId = editingId;
        var submitBtn = els.form.querySelector('button[type="submit"]');
        var original = submitBtn ? submitBtn.innerHTML : "";
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerHTML = '<span data-icon="refresh-cw"></span> Menyimpan…';
          if (window.RF) window.RF.initIcons(submitBtn);
        }

        try {
          var saved = await api.saveLesson({
            title: title,
            category: category,
            summary: summary,
            status: status,
            simulation: simulation
          }, targetId);

          lessons = api.state.lessons;
          refresh();
          closeModal();
          showToast(
            wasEditing ? "Materi diperbarui" : "Materi ditambahkan",
            '"' + saved.title + '" berhasil disimpan sebagai ' + (status === "published" ? "materi terbit." : status === "scheduled" ? "materi terjadwal." : "draft.")
          );
        } catch (err) {
          showToast("Gagal menyimpan", api.friendlyError(err), "error");
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = original;
            if (window.RF) window.RF.initIcons(submitBtn);
          }
        }
      });
    }

    if (els.tbody) {
      els.tbody.addEventListener("click", async function (e) {
        var btn = e.target.closest("[data-action]");
        if (!btn) return;
        var row = btn.closest("tr");
        if (!row) return;
        var id = row.getAttribute("data-id");
        var lesson = lessons.find(function (l) { return l.id === id; });
        if (!lesson) return;

        if (btn.getAttribute("data-action") === "edit") {
          openModal(lesson);
          return;
        }

        if (btn.getAttribute("data-action") === "delete") {
          var confirmed = window.confirm('Hapus materi "' + lesson.title + '"?\n\nTindakan ini tidak dapat dibatalkan.');
          if (!confirmed) return;
          btn.disabled = true;
          try {
            await api.deleteLesson(id);
            lessons = api.state.lessons;
            refresh();
            showToast("Materi dihapus", '"' + lesson.title + '" telah dihapus dari daftar.');
          } catch (err) {
            btn.disabled = false;
            showToast("Gagal menghapus", api.friendlyError(err), "error");
          }
        }
      });
    }

    if (els.messagesList) {
      els.messagesList.addEventListener("click", async function (e) {
        var item = e.target.closest("[data-message-id]");
        if (!item) return;
        var id = item.getAttribute("data-message-id");
        var nextRead = item.getAttribute("data-read") !== "1";
        try {
          await api.markMessageRead(id, nextRead);
          messages = api.state.messages;
          renderMessages();
        } catch (err) {
          showToast("Gagal memperbarui pesan", api.friendlyError(err), "error");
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
      btn.addEventListener("click", async function (e) {
        e.preventDefault();
        try { await api.signOut(); } catch (err) { /* diabaikan */ }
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

    // Reset data demo (hanya tersedia saat mode demo)
    var resetDemo = document.getElementById("resetDemoData");
    if (resetDemo) {
      if (api.configured) {
        resetDemo.hidden = true;
      } else {
        resetDemo.addEventListener("click", function () {
          var yes = window.confirm("Kembalikan data contoh (materi & pesan) ke kondisi awal?");
          if (!yes) return;
          try {
            var restored = api.resetDemo();
            lessons = restored.lessons;
            messages = restored.messages;
            refresh();
            showToast("Data contoh dipulihkan", "Daftar materi dan pesan telah dikembalikan ke kondisi awal.");
          } catch (err) {
            showToast("Gagal memulihkan data", api.friendlyError(err), "error");
          }
        });
      }
    }
  }

  ready(function () {
    initLogin();
    initDashboard();
  });
})();
