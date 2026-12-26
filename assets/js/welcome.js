/* ==========================================================================
   Ruang Fisika - Halaman masuk pengunjung, identitas sesi & motivasi harian
   --------------------------------------------------------------------------
   - Identitas (nama + kelas) disimpan di sessionStorage: bertahan selama
     pengunjung menjelajah situs pada tab yang sama, lalu hilang saat
     kunjungan baru dimulai sehingga formulir masuk tampil kembali.
   - Dipakai oleh halaman masuk (index) dan sapaan personal Home.
   - Motivasi harian dipilih secara deterministik berdasarkan tanggal (WIB)
     sehingga sama sepanjang hari meskipun halaman dimuat ulang.
   ========================================================================== */
(function () {
  "use strict";

  var KEY = "fn_student";

  var RFIdentity = {
    get: function () {
      try {
        var raw = window.sessionStorage.getItem(KEY);
        if (!raw) return null;
        var data = JSON.parse(raw);
        if (data && data.name && data.kelas) return data;
        return null;
      } catch (err) { return null; }
    },
    save: function (name, kelas) {
      try {
        window.sessionStorage.setItem(KEY, JSON.stringify({
          name: String(name).trim().replace(/\s+/g, " "),
          kelas: String(kelas).trim().replace(/\s+/g, " "),
          savedAt: new Date().toISOString()
        }));
        // Bersihkan sisa identitas lama yang dulu tersimpan permanen.
        try { window.localStorage.removeItem(KEY); } catch (e) { /* diabaikan */ }
        return true;
      } catch (err) { return false; }
    },
    clear: function () {
      try { window.sessionStorage.removeItem(KEY); } catch (err) { /* diabaikan */ }
    },
    firstName: function (name) {
      return String(name || "").trim().split(/\s+/)[0] || "";
    }
  };

  window.RFIdentity = RFIdentity;

  /* ======================================================================
     Halaman masuk pengunjung (index)
     ====================================================================== */
  function initWelcome() {
    var form = document.getElementById("identityForm");
    if (!form) return;

    // Identitas versi lama (localStorage) tidak dipakai lagi; kunjungan baru
    // selalu dimulai dari formulir masuk.
    try { window.localStorage.removeItem(KEY); } catch (err) { /* diabaikan */ }

    var editRequested = /[?&]edit=1/.test(location.search);
    var existing = RFIdentity.get();
    var editing = !!(editRequested && existing);

    var nameInput = document.getElementById("studentName");
    var classInput = document.getElementById("studentClass");
    var formTitle = document.getElementById("formTitle");
    var formLead = document.getElementById("formLead");
    var submitBtn = document.getElementById("entrySubmit");
    var cancelLink = document.getElementById("formCancel");
    if (!nameInput || !classInput) return;

    function setError(input, message) {
      var group = input.closest(".form-group");
      var error = group ? group.querySelector(".form-error") : null;
      if (group) group.classList.add("has-error");
      if (error) error.textContent = message || "Bagian ini wajib diisi.";
    }

    function clearError(input) {
      var group = input.closest(".form-group");
      var error = group ? group.querySelector(".form-error") : null;
      if (group) group.classList.remove("has-error");
      if (error) error.textContent = "";
    }

    if (editing) {
      nameInput.value = existing.name;
      classInput.value = existing.kelas;
      if (formTitle) formTitle.textContent = "Ubah Identitas";
      if (formLead) formLead.textContent = "Perbarui nama dan kelasmu, lalu lanjutkan belajar.";
      if (submitBtn) {
        submitBtn.innerHTML = '<span data-icon="check"></span> Simpan Perubahan';
        if (window.RF) window.RF.initIcons(submitBtn);
      }
      if (cancelLink) cancelLink.hidden = false;
      document.title = "Ubah Identitas - Ruang Fisika";
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = nameInput.value.trim().replace(/\s+/g, " ");
      var kelas = classInput.value.trim().replace(/\s+/g, " ");
      var firstInvalid = null;

      if (!name) {
        setError(nameInput, "Nama lengkap wajib diisi, ya.");
        firstInvalid = firstInvalid || nameInput;
      } else if (name.length < 2) {
        setError(nameInput, "Nama minimal 2 huruf.");
        firstInvalid = firstInvalid || nameInput;
      } else {
        clearError(nameInput);
      }

      if (!kelas) {
        setError(classInput, "Kelasmu juga wajib diisi.");
        firstInvalid = firstInvalid || classInput;
      } else {
        clearError(classInput);
      }

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      if (!RFIdentity.save(name, kelas)) {
        setError(nameInput, "Maaf, browser ini tidak dapat menyimpan data sesi. Aktifkan penyimpanan situs lalu coba lagi.");
        nameInput.focus();
        return;
      }

      window.location.href = "home.html";
    });

    [nameInput, classInput].forEach(function (input) {
      input.addEventListener("input", function () { clearError(input); });
    });
  }

  /* ======================================================================
     Home - sapaan personal + chip identitas
     ====================================================================== */
  function initDashboardGreeting() {
    var greeting = document.getElementById("dashGreeting");
    if (!greeting) return;

    var data = RFIdentity.get();
    if (!data) {
      window.location.replace("index.html");
      return;
    }

    var lead = document.getElementById("dashLead");
    var chip = document.getElementById("studentChip");
    var chipName = document.getElementById("studentChipName");
    var chipClass = document.getElementById("studentChipClass");
    var editBtn = document.getElementById("studentEditBtn");

    greeting.textContent = "Selamat datang di Ruang Fisika, " + data.name + "! \uD83D\uDC4B";
    if (lead) {
      lead.textContent = "Yuk, jelajahi dunia fisika dan temukan hal-hal menarik di dalamnya!";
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
    "Jangan takut menghadapi rumus, karena setiap persamaan menyimpan jalan menuju pemahaman.",
    "Seperti gelombang yang terus merambat, semangat belajarmu juga harus terus bergerak.",
    "Fisika mengajarkan bahwa setiap perubahan memiliki sebab. Begitu juga keberhasilan, selalu ada usaha di baliknya.",
    "Jadilah seperti cahaya, terus bergerak dan membawa terang melalui ilmu pengetahuan.",
    "Tidak masalah jika belum memahami satu konsep. Teruslah mencoba, karena setiap percobaan adalah bagian dari penemuan.",
    "Seperti gaya yang menggerakkan benda, semangat dan usaha akan menggerakkanmu menuju keberhasilan.",
    "Jangan berhenti bereksperimen, karena kesalahan bukan akhir dari proses menemukan jawaban.",
    "Rasa ingin tahu adalah gelombang pertama yang membawamu menuju pemahaman fisika.",
    "Setiap rumus yang kamu pahami hari ini adalah kunci rahasia alam semesta.",
    "Gelombang kecil yang kamu pelajari hari ini bisa menjadi samudra pengetahuan esok hari.",
    "Belajar fisika itu seperti mendengarkan bunyi: butuh kesabaran, lalu semuanya terdengar indah.",
    "Dalam fisika, percobaan yang gagal bukan kegagalan, melainkan data yang menunjukkan jalan lain.",
    "Sains dimulai dari satu pertanyaan sederhana: kenapa? Pertahankan rasa penasaranmu seperti ilmuwan sejati.",
    "Kecepatan belajarmu boleh berbeda, yang penting arah gerakmu terus maju.",
    "Amplitudo semangatmu menentukan kuat lemahnya caramu belajar.",
    "Frekuensi latihanmu lebih menentukan hasil daripada lama waktu belajarmu.",
    "Fisika adalah cara alam berbicara, jadi dengarkanlah satu bab saja hari ini dengan saksama.",
    "Setiap eksperimen di laboratorium dimulai dari keberanian mencoba hal yang belum kamu kuasai.",
    "Memahami satu konsep fisika dengan tuntas jauh lebih berharga daripada menghafal sepuluh rumus.",
    "Bayangkan kalau Newton menyerah saat apel jatuh, tetaplah bertahan di soal nomor tiga.",
    "Lintasan belajarmu boleh berbelok seperti gerak parabola, yang penting kamu terus melaju.",
    "Semua ahli fisika dulunya juga bingung membaca rumus pertama mereka, jadi jangan berhenti di awal.",
    "Rasa penasaranmu hari ini adalah laboratorium masa depanmu.",
    "Hukum kekekalan energi berlaku juga untuk semangatmu: jangan biarkan energimu terbuang sia-sia.",
    "Latihan hari ini adalah resonansi yang akan menggetarkan keberhasilan esok hari.",
    "Jangan bandingkan gelombangmu dengan gelombang orang lain; bandingkan dengan gelombangmu kemarin.",
    "Fisika mengajarkan bahwa semesta bekerja dengan aturan yang bisa dipahami, begitu pun usaha belajarmu.",
    "Seperti bola yang memantul makin tinggi, semangat belajarmu akan kembali kuat jika kamu berani mencoba lagi.",
    "Hari yang berat bukan penghalang, karena gelombang pun butuh lembah untuk bisa bergerak maju.",
    "Kamu mungkin tidak melihat gelombang bunyi, tetapi kamu merasakannya, begitulah kemajuan belajarmu.",
    "Satu jam fokus memahami konsep fisika hari ini lebih bermakna daripada semalam penuh penyesalan.",
    "Penemuan besar selalu dimulai dari siswa yang tidak malu bertanya di kelas fisika.",
    "Cahaya menembus gelap karena tetap merambat, pertahankan semangat belajarmu setiap hari.",
    "Belajar fisika bukan lomba lari, melainkan seperti gelombang: konsisten dan terus merambat.",
    "Setiap simbol dalam rumus fisika punya cerita; temukan ceritanya, maka rumus tak lagi menakutkan.",
    "Keingintahuanmu hari ini adalah energi yang akan terus menggerakkan pemahamanmu.",
    "Di laboratorium fisika tidak ada pertanyaan bodoh; yang ada hanya percobaan yang belum diulang.",
    "Sudah lebih paham dibanding kemarin? Itu artinya gelombang belajarmu sedang merambat maju.",
    "Fisika mengajarkan bahwa perubahan membutuhkan gaya, jadi berikan gaya kecil yang konsisten pada dirimu.",
    "Hukum aksi-reaksi Newton: setiap usaha yang kamu berikan akan memberi dampak pada hasilmu.",
    "Seperti elektron yang mengelilingi inti, jangan pernah biarkan rasa penasaranmu berhenti berputar.",
    "Rangkaian seri mengajarkan bahwa usaha kecil yang konsisten bisa menyalakan terang masa depan.",
    "Medan magnet mengingatkan kita: ikuti arah yang benar, maka langkahmu akan tertarik pada tujuan.",
    "Semangat belajar seperti kalor: ia merambat dan menghangatkan setiap usaha yang kamu lakukan.",
    "Energi tidak bisa diciptakan, tetapi semangat belajarmu bisa terus diisi dengan rasa ingin tahu.",
    "Momentum belajarmu akan terus membawamu maju selama kamu tidak berhenti mencoba.",
    "Gaya gesek bisa memperlambat gerak, tetapi justru mengajarkanmu menjaga keseimbangan langkah.",
    "Seperti lensa yang memfokuskan cahaya, fokuskan perhatianmu pada satu konsep hari ini.",
    "Cermin memantulkan apa yang ada di depannya, maka hadapkan dirimu pada hal-hal yang membuatmu tumbuh.",
    "Gravitasi menarik benda ke bawah, tetapi rasa ingin tahumu harus terus mengangkatmu ke atas.",
    "Tekanan akan terasa ringan jika luas usahamu diperlebar, jadi bagilah tugas belajar menjadi langkah kecil.",
    "Seperti pegas yang kembali ke bentuk semula, bangkitlah setiap kali kamu merasa lelah belajar.",
    "Bandul berayun bolak-balik, tetapi pelajar yang tekun selalu bergerak maju.",
    "Bunyi terdengar karena ada getaran; biarkan getaran semangatmu terasa dalam hasil belajarmu.",
    "Miliaran partikel bergerak tak terlihat, tetapi saling menguatkan, begitulah kebiasaan kecil belajarmu.",
    "Atom punya inti yang kuat, jadikan tekadmu inti yang menjaga semangat belajarmu.",
    "Seperti cahaya yang dibiaskan saat berpindah medium, beradaptasilah saat cara belajarmu perlu diubah.",
    "Gelombang elektromagnetik menyatukan listrik dan magnet; gabungkan rasa ingin tahu dan kerja kerasmu.",
    "Hukum Archimedes: semakin besar semangat yang kamu berikan, semakin tinggi pula kamu terangkat.",
    "Temperatur naik karena kalor yang cukup; kenaikan pemahamanmu juga butuh waktu dan proses.",
    "Setiap pengukuran fisika butuh ketelitian, maka telitilah mencermati langkah-langkah yang kamu kerjakan.",
    "Seperti roket yang meluncur karena gaya aksi, tekadmu bisa melampaui batas yang kamu bayangkan.",
    "Mimpi besar seperti bintang di langit: jangkauannya jauh, tetapi arahnya bisa dihitung dan dikejar.",
    "Dunia mikro dalam fisika menyimpan rahasia besar, jadi jangan remehkan langkah kecil belajarmu setiap hari.",
    "Gelombang suara butuh medium; jangan belajar sendirian, ajak temanmu berdiskusi fisika.",
    "Cermin cembung memperluas pandangan, maka buka pikiranmu untuk cara pandang baru dalam belajar.",
    "Hukum I Newton: benda terus bergerak jika tak ada gesekan; jagalah momentum belajarmu tetap hidup.",
    "Gerak jatuh bebas mengajarkan bahwa sesulit apa pun awalnya, kamu akan mendarat dengan pemahaman baru.",
    "Seperti interferensi gelombang, usaha kecil yang saling menguatkan akan menghasilkan hal luar biasa.",
    "Frekuensi tinggi berarti getaran cepat; jadikan semangat belajarmu berfrekuensi tinggi hari ini.",
    "Kekekalan momentum mengajarkan bahwa kebaikan yang kamu tanam saat belajar akan terus terbawa.",
    "Fisika tidak hanya ada di buku, tetapi di setiap langkahmu: amati, tanyakan, dan buktikan!"
  ];

  function initMotivation() {
    var text = document.getElementById("motivationText");
    if (!text || !MOTIVATIONS.length) return;

    var dayKey;
    try {
      dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
    } catch (e) {
      // Cadangan: tanggal WIB (UTC+7) jika Intl tidak mendukung zona waktu.
      dayKey = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    }

    var y = parseInt(dayKey.substring(0, 4), 10);
    var m = parseInt(dayKey.substring(5, 7), 10) - 1;
    var d = parseInt(dayKey.substring(8, 10), 10);
    var dayNumber = Math.floor(Date.UTC(y, m, d) / 86400000);
    var index = ((dayNumber % MOTIVATIONS.length) + MOTIVATIONS.length) % MOTIVATIONS.length;
    text.textContent = "\u201C" + MOTIVATIONS[index] + "\u201D";
  }

  /* ======================================================================
     Sapaan personal di chat PHYSIA
     ====================================================================== */
  function patchChatGreeting() {
    var data = RFIdentity.get();
    if (!data) return;
    window.RFStudentName = RFIdentity.firstName(data.name);
    window.RFStudentClass = data.kelas;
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
