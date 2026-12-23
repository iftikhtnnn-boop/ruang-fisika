/* ==========================================================================
   Ruang Fisika — Identitas siswa & sapaan personal PHYSIA
   --------------------------------------------------------------------------
   • Identitas (nama + kelas) disimpan di localStorage browser ini saja,
     sehingga tiap pengunjung/perangkat punya identitasnya sendiri.
   • Dipakai oleh halaman pembuka (formulir) dan dashboard (sapaan personal).
   ========================================================================== */
(function () {
  "use strict";

  var KEY = "fn_student";

  var RFIdentity = {
    get: function () {
      try {
        var raw = localStorage.getItem(KEY);
        if (!raw) return null;
        var data = JSON.parse(raw);
        if (data && data.name && data.kelas) return data;
        return null;
      } catch (err) { return null; }
    },
    save: function (name, kelas) {
      try {
        localStorage.setItem(KEY, JSON.stringify({
          name: String(name).trim(),
          kelas: String(kelas).trim(),
          savedAt: new Date().toISOString(),
          greeted: false
        }));
        return true;
      } catch (err) { return false; }
    },
    clear: function () {
      try { localStorage.removeItem(KEY); } catch (err) { /* diabaikan */ }
    },
    markGreeted: function () {
      var data = this.get();
      if (!data) return;
      data.greeted = true;
      try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (err) { /* diabaikan */ }
    },
    firstName: function (name) {
      return String(name || "").trim().split(/\s+/)[0] || "";
    }
  };

  window.RFIdentity = RFIdentity;

  /* ======================================================================
     Halaman pembuka (index) — formulir & status kembali
     ====================================================================== */
  function initWelcome() {
    var hero = document.getElementById("welcomeHero");
    if (!hero) return;

    var editRequested = /[?&]edit=1/.test(location.search);
    var data = RFIdentity.get();
    var returningMode = false;

    var heroTitle = document.getElementById("welcomeTitle");
    var heroLead = document.getElementById("welcomeLead");
    var startBtn = document.getElementById("welcomeStart");
    var formSection = document.getElementById("identitySection");
    var form = document.getElementById("identityForm");
    var nameInput = document.getElementById("studentName");
    var classInput = document.getElementById("studentClass");
    var nameError = document.getElementById("nameError");
    var classError = document.getElementById("classError");
    var formTitle = document.getElementById("formTitle");
    var formLead = document.getElementById("formLead");

    function openForm(prefill) {
      if (formSection) formSection.hidden = false;
      if (prefill && RFIdentity.get()) {
        var d = RFIdentity.get();
        nameInput.value = d.name;
        classInput.value = d.kelas;
        if (formTitle) formTitle.textContent = "Ubah identitasmu";
        if (formLead) formLead.textContent = "Perbarui nama dan kelasmu, lalu lanjutkan belajar.";
        if (startBtn) startBtn.hidden = true;
      }
      window.scrollTo({ top: formSection.offsetTop - 80, behavior: "smooth" });
      if (nameInput) nameInput.focus();
    }

    // Jika sudah pernah mengisi identitas → tampilkan sapaan "halo lagi"
    function render() {
      var d = RFIdentity.get();
      if (d && !editRequested) {
        returningMode = true;
        if (heroTitle) heroTitle.textContent = "Halo lagi, " + RFIdentity.firstName(d.name) + "!";
        if (heroLead) {
          heroLead.innerHTML = "Senang kamu kembali belajar bersama <strong>PHYSIA</strong>. Lanjutkan menjelajahi <strong>Gelombang</strong> dan <strong>Bunyi</strong> lewat materi, simulasi, dan eksperimen seru!";
        }
        if (startBtn) {
          startBtn.innerHTML = '<span data-icon="play"></span> Lanjutkan Belajar';
          if (window.RF) window.RF.initIcons(startBtn);
        }
        var editWrap = document.getElementById("welcomeEdit");
        if (editWrap) editWrap.hidden = false;
      }
    }

    render();

    if (editRequested && RFIdentity.get()) {
      openForm(true);
    }

    if (startBtn) {
      startBtn.addEventListener("click", function () {
        if (returningMode) {
          window.location.href = "home.html";
          return;
        }
        openForm(false);
      });
    }

    var editLink = document.getElementById("welcomeEditBtn");
    if (editLink) {
      editLink.addEventListener("click", function (e) {
        e.preventDefault();
        openForm(true);
      });
    }
    var cancelLink = document.getElementById("formCancel");
    if (cancelLink) {
      cancelLink.addEventListener("click", function (e) {
        e.preventDefault();
        if (RFIdentity.get()) {
          formSection.hidden = true;
          if (startBtn) startBtn.hidden = false;
          render();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    }

    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var name = nameInput.value.trim();
        var kelas = classInput.value.trim();
        var ok = true;

        if (!name) {
          nameError.textContent = "Nama lengkap wajib diisi, ya.";
          nameError.classList.add("is-visible");
          nameInput.classList.add("has-error");
          ok = false;
        } else {
          nameError.classList.remove("is-visible");
          nameInput.classList.remove("has-error");
        }

        if (!kelas) {
          classError.textContent = "Kelasmu juga wajib diisi.";
          classError.classList.add("is-visible");
          classInput.classList.add("has-error");
          ok = false;
        } else {
          classError.classList.remove("is-visible");
          classInput.classList.remove("has-error");
        }

        if (!ok) {
          (name ? classInput : nameInput).focus();
          return;
        }

        RFIdentity.save(name, kelas);
        window.location.href = "home.html";
      });

      [nameInput, classInput].forEach(function (input) {
        input.addEventListener("input", function () {
          input.classList.remove("has-error");
          var err = input === nameInput ? nameError : classError;
          if (err) err.classList.remove("is-visible");
        });
      });
    }
  }

  /* ======================================================================
     Home — sapaan personal + chip identitas
     ====================================================================== */
  function initDashboardGreeting() {
    var greeting = document.getElementById("dashGreeting");
    if (!greeting) return;

    var data = RFIdentity.get();
    var lead = document.getElementById("dashLead");
    var chip = document.getElementById("studentChip");
    var chipName = document.getElementById("studentChipName");
    var chipClass = document.getElementById("studentChipClass");
    var editBtn = document.getElementById("studentEditBtn");

    if (!data) {
      greeting.textContent = "Selamat datang di Ruang Fisika!";
      if (chip) chip.hidden = true;
      if (editBtn) {
        editBtn.hidden = false;
        editBtn.href = "index.html";
      }
      return;
    }

    var first = RFIdentity.firstName(data.name);
    if (data.greeted) {
      greeting.textContent = "Halo lagi, " + first + "! 👋";
      if (lead) {
        lead.innerHTML = "Senang kamu kembali belajar bersama <strong>PHYSIA</strong>. Lanjutkan petualanganmu di <strong>Gelombang</strong> dan <strong>Bunyi</strong>!";
      }
    } else {
      greeting.textContent = "Hai, " + first + "! Selamat datang di Ruang Fisika! 🎉";
      if (lead) {
        lead.innerHTML = "Senang bertemu denganmu. Yuk, bersama <strong>PHYSIA</strong> kita jelajahi dunia <strong>Gelombang</strong> dan <strong>Bunyi</strong> melalui materi, simulasi, dan eksperimen yang seru!";
      }
      RFIdentity.markGreeted();
    }

    if (chip) {
      chip.hidden = false;
      if (chipName) chipName.textContent = data.name;
      if (chipClass) chipClass.textContent = "Kelas " + data.kelas;
    }
    var bubble = document.getElementById("physiaBubble");
    if (bubble) {
      bubble.textContent = "Semangat ya, " + RFIdentity.firstName(data.name) + "! Tanya aku apa saja soal Gelombang & Bunyi.";
    }
    if (editBtn) {
      editBtn.hidden = false;
      editBtn.href = "index.html?edit=1";
    }
  }

  /* ======================================================================
     Motivasi Hari Ini (zona waktu WIB, sama untuk semua pengunjung)
     ====================================================================== */
  var MOTIVATIONS = [
    "Rasa ingin tahu adalah gelombang pertama menuju pemahaman.",
    "Setiap rumus yang kamu pahami hari ini adalah kunci rahasia alam semesta.",
    "Gelombang kecil yang kamu buat hari ini bisa menjadi samudra pengetahuan esok hari.",
    "Belajar fisika itu seperti mendengarkan bunyi: butuh kesabaran, lalu semuanya terdengar indah.",
    "Jangan takut salah — setiap percobaan yang gagal adalah data, bukan kegagalan.",
    "Sains dimulai dari satu pertanyaan sederhana: kenapa?",
    "Kamu tidak perlu pintar untuk memulai; kamu hanya perlu mulai untuk menjadi pintar.",
    "Amplitudo semangatmu menentukan kuat lemahnya caramu belajar.",
    "Frekuensi latihanmu lebih menentukan hasil daripada lama waktu belajarmu.",
    "Fisika adalah cara alam berbicara — hari ini, dengarkanlah satu bab saja.",
    "Setiap eksperimen dimulai dari keberanian mencoba hal yang belum kamu kuasai.",
    "Memahami satu konsep dengan tuntas jauh lebih berharga daripada menghafal sepuluh rumus.",
    "Bayangkan kalau Newton menyerah saat apel jatuh — jangan menyerah di soal nomor tiga.",
    "Kurva belajarmu mungkin tidak selalu naik lurus, tapi selama naik, kamu sedang maju.",
    "Semua ahli fisika dulunya juga bingung membaca rumus pertama mereka.",
    "Rasa penasaran hari ini adalah laboratorium masa depanmu.",
    "Kecepatan belajar boleh berbeda, yang penting arah getarnanya maju.",
    "Latihan hari ini adalah resonansi untuk keberhasilan esok hari.",
    "Jangan bandingkan gelombangmu dengan gelombang orang lain; bandingkan dengan gelombangmu kemarin.",
    "Fisika mengajarkan satu hal: semesta bekerja dengan aturan yang bisa dipahami.",
    "Sedikit nekat dalam bereksperimen membuat pemahamanmu memantul lebih tinggi.",
    "Hari yang berat bukan penghalang — gelombang pun butuh lembah untuk bergerak maju.",
    "Kamu mungkin tidak melihat gelombang bunyi, tapi kamu merasakannya — begitu juga kemajuan belajarmu.",
    "Satu jam fokus hari ini lebih bermakna daripada seluruh malam yang diisi penyesalan.",
    "Penemuan terbesar dimulai dari siswa yang tidak malu bertanya.",
    "Cahaya menembus gelap karena tetap merambat — pertahankan semangatmu.",
    "Belajar itu bukan lomba lari, tapi seperti gelombang: konsisten dan terus merambat.",
    "Setiap simbol dalam rumus punya cerita — temukan ceritanya, maka rumus tak lagi menakutkan.",
    "Keingintahuanmu hari ini adalah energi yang tidak akan pernah hilang.",
    "Tidak ada pertanyaan bodoh di laboratorium; yang ada hanya percobaan yang belum diulang.",
    "Sudah lebih paham dibanding kemarin? Itu artinya kamu sedang merambat maju.",
    "Fisika mengajarkan bahwa perubahan butuh gaya — beri gaya kecil setiap hari pada dirimu."
  ];

  function initMotivation() {
    var text = document.getElementById("motivationText");
    if (!text) return;
    var dayKey;
    try {
      dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
    } catch (e) {
      dayKey = new Date().toISOString().slice(0, 10);
    }
    // Pilih motivasi berdasarkan urutan hari dalam tahun (Asia/Jakarta)
    // supaya setiap hari menampilkan motivasi yang berbeda.
    var y = parseInt(dayKey.substring(0, 4), 10);
    var m = parseInt(dayKey.substring(5, 7), 10) - 1;
    var d = parseInt(dayKey.substring(8, 10), 10);
    var dayIndex = Math.floor(Date.UTC(y, m, d) / 86400000) % MOTIVATIONS.length;
    var pick = MOTIVATIONS[dayIndex];
    text.textContent = "“" + pick + "”";
  }

  /* ======================================================================
     Sapaan personal di chat PHYSIA
     ====================================================================== */
  function patchChatGreeting() {
    var ai = window.RFDB; // penanda modul lain sudah siap tidak wajib
    var data = RFIdentity.get();
    if (!data) return;
    // ai.js membaca window.RFIdentity saat membuka panel (lihat ai.js)
    window.RFStudentName = RFIdentity.firstName(data.name);
    window.RFStudentClass = data.kelas;
    void ai;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      initWelcome();
      initDashboardGreeting();
      initMotivation();
      patchChatGreeting();
    });
  } else {
    initWelcome();
    initDashboardGreeting();
    initMotivation();
    patchChatGreeting();
  }
})();
