/* ==========================================================================
   Ruang Fisika — Tes Ujian Akhir
   20 soal pilihan ganda A–E (Gelombang & Bunyi) · 30 menit · nilai otomatis.
   Semua berjalan lokal di browser, tanpa koneksi ke mana pun.
   ========================================================================== */
(function () {
  "use strict";

  var QUESTIONS = [
    {
      topic: "Gelombang",
      q: "Pernyataan yang paling tepat tentang gelombang adalah…",
      opts: [
        "Gelombang memindahkan materi dari satu tempat ke tempat lain secara permanen",
        "Gelombang hanya dapat merambat pada zat padat",
        "Gelombang adalah getaran yang merambat dengan membawa energi tanpa memindahkan medium secara permanen",
        "Semua gelombang memerlukan medium untuk merambat",
        "Gelombang tidak pernah dapat dipantulkan"
      ],
      key: 2,
      ex: "Gelombang merambat membawa energi, bukan memindahkan materi secara permanen (contoh: daun di kolam hanya naik-turun). Gelombang juga dibedakan menjadi mekanik (butuh medium) dan elektromagnetik (tanpa medium), serta dapat dipantulkan."
    },
    {
      topic: "Gelombang",
      q: "Gelombang yang memerlukan medium untuk merambat disebut gelombang…",
      opts: ["elektromagnetik", "mekanik", "transversal", "longitudinal", "berdiri"],
      key: 1,
      ex: "Gelombang mekanik butuh medium (contoh: bunyi, gelombang tali, riak air). Gelombang elektromagnetik seperti cahaya tidak memerlukan medium."
    },
    {
      topic: "Gelombang",
      q: "Bunyi yang merambat di udara termasuk golongan gelombang…",
      opts: [
        "transversal mekanik",
        "transversal elektromagnetik",
        "longitudinal mekanik",
        "longitudinal elektromagnetik",
        "elektromagnetik transversal"
      ],
      key: 2,
      ex: "Bunyi adalah gelombang mekanik longitudinal: butuh medium dan arah getar partikelnya sejajar arah rambat (terbentuk rapatan dan renggangan)."
    },
    {
      topic: "Gelombang",
      q: "Perbedaan utama gelombang transversal dan longitudinal terletak pada…",
      opts: [
        "besarnya amplitudo",
        "arah getar terhadap arah rambatnya",
        "cepat rambatnya di ruang hampa",
        "besarnya energynya",
        "medium perambatannya saja"
      ],
      key: 1,
      ex: "Gelombang transversal: arah getar tegak lurus arah rambat (contoh: tali). Gelombang longitudinal: arah getar sejajar arah rambat (contoh: bunyi)."
    },
    {
      topic: "Gelombang",
      q: "Sebuah gelombang memiliki frekuensi 50 Hz dan panjang gelombang 4 m. Cepat rambat gelombang tersebut adalah…",
      opts: ["12,5 m/s", "54 m/s", "200 m/s", "0,08 m/s", "450 m/s"],
      key: 2,
      ex: "v = λ · f = 4 × 50 = 200 m/s."
    },
    {
      topic: "Gelombang",
      q: "Sebuah getaran memiliki frekuensi 25 Hz. Periode getaran tersebut adalah…",
      opts: ["0,04 s", "0,4 s", "4 s", "25 s", "2,5 s"],
      key: 0,
      ex: "T = 1/f = 1/25 = 0,04 s. Periode adalah waktu satu getaran penuh, kebalikan frekuensi."
    },
    {
      topic: "Gelombang",
      q: "Jarak antara dua puncak berturut-turut pada sebuah gelombang disebut…",
      opts: ["amplitudo", "periode", "panjang gelombang", "frekuensi", "simpangan"],
      key: 2,
      ex: "Panjang gelombang (λ) adalah jarak satu siklus penuh, misalnya dua puncak berurutan. Amplitudo adalah simpangan maksimum; periode dan frekuensi berkaitan dengan waktu."
    },
    {
      topic: "Gelombang",
      q: "Gelombang merambat pada tali dengan cepat rambat 12 m/s. Jika frekuensinya diperbesar dua kali lipat, panjang gelombangnya menjadi…",
      opts: ["tetap", "2 kali lebih panjang", "setengah kali semula", "4 kali lebih panjang", "seperempat kali semula"],
      key: 2,
      ex: "λ = v / f. Cepat rambat ditentukan medium (tetap), sehingga jika f menjadi 2 kali maka λ menjadi ½ λ semula."
    },
    {
      topic: "Gelombang",
      q: "Pelenturan gelombang ketika melewati sebuah celah disebut…",
      opts: ["pemantulan", "pembiasan", "difraksi", "interferensi", "dispersi"],
      key: 2,
      ex: "Difraksi adalah pelenturan (penyimpangan arah rambat) gelombang saat melewati celah sempit atau tepi penghalang."
    },
    {
      topic: "Gelombang",
      q: "Dua puncak gelombang bertemu di satu titik sehingga simpangannya semakin besar. Peristiwa ini disebut interferensi…",
      opts: ["destruktif", "konstruktif", "total", "parsial", "acak"],
      key: 1,
      ex: "Interferensi konstruktif terjadi ketika dua gelombang fase sama bertemu dan saling memperkuat. Sebaliknya, interferensi destruktif saling melemahkan."
    },
    {
      topic: "Bunyi",
      q: "Pernyataan yang benar tentang bunyi adalah…",
      opts: [
        "Bunyi merupakan gelombang elektromagnetik",
        "Bunyi dapat merambat di ruang hampa",
        "Bunyi merupakan gelombang mekanik longitudinal",
        "Bunyi merambat paling cepat pada gas",
        "Bunyi tidak memerlukan sumber getaran"
      ],
      key: 2,
      ex: "Bunyi = gelombang mekanik longitudinal: memerlukan medium dan tidak dapat merambat di ruang hampa. Urutan cepat rambat: zat padat > cair > gas."
    },
    {
      topic: "Bunyi",
      q: "Suara tidak dapat didengar di ruang hampa karena…",
      opts: [
        "tidak ada getaran sumber",
        "tidak ada medium perambatan",
        "frekuensinya terlalu tinggi",
        "amplitudonya terlalu besar",
        "gelombangnya berubah menjadi transversal"
      ],
      key: 1,
      ex: "Bunyi adalah gelombang mekanik yang merambat melalui getaran partikel medium. Tanpa medium (ruang hampa), getaran tidak dapat diteruskan."
    },
    {
      topic: "Bunyi",
      q: "Rentang frekuensi bunyi audiosonik (dapat didengar manusia) adalah…",
      opts: ["kurang dari 20 Hz", "20 Hz sampai 20.000 Hz", "lebih dari 20.000 Hz", "0 sampai 2 Hz", "2 Hz sampai 20 Hz"],
      key: 1,
      ex: "Audiosonik: 20 Hz–20 kHz. Di bawahnya infrasonik (contoh: getaran gempa), di atasnya ultrasonik (contoh: kelelawar, USG)."
    },
    {
      topic: "Bunyi",
      q: "Cepat rambat bunyi di udara bersuhu 20 °C adalah sekitar…",
      opts: ["343 m/s", "1.500 m/s", "5.000 m/s", "3 × 10⁸ m/s", "34,3 m/s"],
      key: 0,
      ex: "Di udara 20 °C bunyi merambat ± 343 m/s. Bandingkan: dalam air ± 1.480 m/s, dalam baja ± 5.000 m/s, dan 3 × 10⁸ m/s adalah cepat rambat cahaya."
    },
    {
      topic: "Bunyi",
      q: "Tinggi rendahnya nada sebuah bunyi ditentukan oleh…",
      opts: ["amplitudonya", "frekuensinya", "panjang gelombang mediumnya", "jenis alat musiknya", "cepat rambat cahaya"],
      key: 1,
      ex: "Nada tinggi = frekuensi besar; nada rendah = frekuensi kecil. Amplitudo menentukan kuat lemah bunyi."
    },
    {
      topic: "Bunyi",
      q: "Kuat lemahnya bunyi yang terdengar ditentukan oleh…",
      opts: ["frekuensi sumber", "amplitudo getaran sumber", "warna sumber bunyi", "jenis telinga pendengar", "periode cahaya"],
      key: 1,
      ex: "Semakin besar amplitudo getaran, semakin besar energi dan intensitasnya sehingga bunyi terdengar lebih kuat."
    },
    {
      topic: "Bunyi",
      q: "Satuan yang digunakan untuk menyatakan taraf intensitas bunyi adalah…",
      opts: ["hertz", "desibel", "meter", "sekon", "watt"],
      key: 1,
      ex: "Taraf intensitas dihitung dengan TI = 10 log (I / I₀) dan dinyatakan dalam desibel (dB), dengan I₀ = 10⁻¹² W/m²."
    },
    {
      topic: "Bunyi",
      q: "Dua garpu tala memiliki frekuensi yang sama. Ketika salah satunya dipukul, garpu tala lain ikut bergetar. Peristiwa ini disebut…",
      opts: ["resonansi", "interferensi", "difraksi", "efek Doppler", "dispersi"],
      key: 0,
      ex: "Resonansi = getaran besar pada benda karena mendapat getaran lain yang frekuensinya sama dengan frekuensi alam benda tersebut."
    },
    {
      topic: "Bunyi",
      q: "Sirine ambulans yang mendekat terdengar makin melengking. Hal ini terjadi karena…",
      opts: [
        "amplitudo sirine bertambah besar",
        "frekuensi bunyi yang diterima pendengar bertambah besar (efek Doppler)",
        "cepat rambat bunyi di udara berubah",
        "nada asli sirine ikut berubah",
        "taraf intensitas bunyi menurun"
      ],
      key: 1,
      ex: "Efek Doppler: saat sumber mendekat, gelombang yang diterima memadat sehingga frekuensi terdengar lebih tinggi (melengking); saat menjauh menjadi lebih rendah."
    },
    {
      topic: "Bunyi",
      q: "Sebuah dawai sepanjang L bergetar dengan cepat rambat v. Frekuensi nada dasar dawai tersebut adalah…",
      opts: ["v / 2L", "2v / L", "v / L", "L / 2v", "4v / L"],
      key: 0,
      ex: "Pada dawai kedua ujungnya terikat, nada dasar f₁ = v / 2L, dan nada atas ke-n adalah fₙ = n · v / 2L."
    }
  ];

  var DURATION = 30 * 60; // detik
  var LETTERS = ["A", "B", "C", "D", "E"];

  function el(id) { return document.getElementById(id); }
  function fmtNum(n) { return Number(n).toLocaleString("id-ID"); }

  var els = {
    start: el("examStart"),
    live: el("examLive"),
    result: el("examResult"),
    startBtn: el("examStartBtn"),
    timer: el("examTimer"),
    timerWrap: el("examTimerWrap"),
    progress: el("examProgress"),
    answered: el("examAnswered"),
    qNum: el("examQNum"),
    qTopic: el("examQTopic"),
    qText: el("examQText"),
    qOptions: el("examOptions"),
    prev: el("examPrev"),
    next: el("examNext"),
    clear: el("examClear"),
    grid: el("examGrid"),
    submit: el("examSubmit"),
    score: el("examScore"),
    statRight: el("statRight"),
    statWrong: el("statWrong"),
    statEmpty: el("statEmpty"),
    statTime: el("statTime"),
    remark: el("examRemark"),
    review: el("examReview"),
    retry: el("examRetry")
  };

  var idx = 0;
  var answers = [];
  var remaining = DURATION;
  var timerId = null;
  var startedAt = 0;

  function init() {
    if (!els.start) return;
    els.startBtn.addEventListener("click", start);
    els.prev.addEventListener("click", function () { go(idx - 1); });
    els.next.addEventListener("click", function () { go(idx + 1); });
    els.clear.addEventListener("click", function () {
      answers[idx] = null;
      renderQuestion();
      refreshGrid();
      refreshCounters();
    });
    els.submit.addEventListener("click", tryFinish);
    els.retry.addEventListener("click", resetAll);
    document.addEventListener("keydown", function (e) {
      if (els.live.hidden) return;
      if (e.key === "ArrowRight") go(idx + 1);
      if (e.key === "ArrowLeft") go(idx - 1);
      var n = parseInt(e.key, 10);
      if (n >= 1 && n <= 5) selectOption(n - 1);
    });
  }

  function start() {
    answers = [];
    for (var i = 0; i < QUESTIONS.length; i++) answers.push(null);
    idx = 0;
    remaining = DURATION;
    startedAt = Date.now();

    els.start.hidden = true;
    els.result.hidden = true;
    els.live.hidden = false;

    buildGrid();
    renderQuestion();
    refreshCounters();
    tick();
    timerId = window.setInterval(tick, 1000);
  }

  function tick() {
    remaining -= 1;
    if (remaining <= 0) {
      remaining = 0;
      renderTimer();
      finish(true);
      return;
    }
    renderTimer();
  }

  function renderTimer() {
    var m = Math.floor(remaining / 60);
    var s = remaining % 60;
    els.timer.textContent = (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
    els.timerWrap.classList.toggle("is-urgent", remaining <= 300);
  }

  function buildGrid() {
    els.grid.innerHTML = "";
    QUESTIONS.forEach(function (_, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "exam-cell";
      b.textContent = String(i + 1);
      b.setAttribute("aria-label", "Lompat ke soal " + (i + 1));
      b.addEventListener("click", function () { go(i); });
      els.grid.appendChild(b);
    });
  }

  function refreshGrid() {
    var cells = els.grid.children;
    for (var i = 0; i < cells.length; i++) {
      cells[i].classList.toggle("is-answered", answers[i] !== null);
      cells[i].classList.toggle("is-current", i === idx);
    }
  }

  function refreshCounters() {
    var filled = answers.filter(function (a) { return a !== null; }).length;
    els.answered.textContent = filled + " terjawab · " + (QUESTIONS.length - filled) + " kosong";
  }

  function renderQuestion() {
    var q = QUESTIONS[idx];
    els.qNum.textContent = String(idx + 1);
    els.qTopic.textContent = q.topic;
    els.qText.textContent = q.q;
    els.progress.textContent = "Soal " + (idx + 1) + " / " + QUESTIONS.length;

    els.qOptions.innerHTML = "";
    q.opts.forEach(function (opt, i) {
      var label = document.createElement("label");
      label.className = "exam-option" + (answers[idx] === i ? " is-selected" : "");
      label.innerHTML =
        '<input type="radio" name="examOpt" value="' + i + '"' + (answers[idx] === i ? " checked" : "") + '>' +
        '<span class="exam-letter">' + LETTERS[i] + '</span>' +
        '<span class="exam-opttext"></span>';
      label.querySelector(".exam-opttext").textContent = opt;
      var radio = label.querySelector("input");
      radio.addEventListener("change", function () {
        answers[idx] = i;
        renderQuestion();
        refreshGrid();
        refreshCounters();
      });
      els.qOptions.appendChild(label);
    });

    els.prev.disabled = idx === 0;
    els.next.disabled = idx === QUESTIONS.length - 1;
    refreshGrid();
  }

  function go(n) {
    if (n < 0 || n >= QUESTIONS.length) return;
    idx = n;
    renderQuestion();
    refreshCounters();
  }

  function selectOption(i) {
    answers[idx] = i;
    renderQuestion();
    refreshGrid();
    refreshCounters();
  }

  function tryFinish() {
    var empty = answers.filter(function (a) { return a === null; }).length;
    if (empty > 0) {
      var ok = window.confirm("Masih ada " + empty + " soal belum dijawab.\n\nYakin ingin mengumpulkan jawaban sekarang?");
      if (!ok) return;
    }
    finish(false);
  }

  function finish(auto) {
    if (timerId) { window.clearInterval(timerId); timerId = null; }

    var right = 0, wrong = 0, empty = 0;
    QUESTIONS.forEach(function (q, i) {
      if (answers[i] === null) empty++;
      else if (answers[i] === q.key) right++;
      else wrong++;
    });

    var score = Math.round((right / QUESTIONS.length) * 100);
    var used = DURATION - remaining;
    var mm = Math.floor(used / 60), ss = used % 60;

    els.score.textContent = String(score);
    els.statRight.textContent = String(right);
    els.statWrong.textContent = String(wrong);
    els.statEmpty.textContent = String(empty);
    els.statTime.textContent = (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;

    var verdict;
    if (score >= 85) verdict = "Luar biasa! Pemahamanmu tentang Gelombang & Bunyi sudah sangat kuat. 🎉";
    else if (score >= 70) verdict = "Bagus! Pemahamanmu baik — tinjau kembali soal yang salah di pembahasan di bawah.";
    else if (score >= 55) verdict = "Cukup. Cermati pembahasan tiap soal, lalu pelajari lagi bagian materi yang masih goyah.";
    else verdict = "Jangan menyerah! Baca ulang modul Gelombang & Bunyi, coba simulasinya, lalu ulangi ujian ini.";
    if (auto) verdict = "⏰ Waktu habis — jawaban dikumpulkan otomatis. " + verdict;
    els.remark.textContent = verdict;

    els.review.innerHTML = "";
    QUESTIONS.forEach(function (q, i) {
      var mine = answers[i];
      var status;
      if (mine === null) status = '<span class="rev-badge off">Kosong</span>';
      else if (mine === q.key) status = '<span class="rev-badge ok">Benar</span>';
      else status = '<span class="rev-badge bad">Salah</span>';

      var box = document.createElement("article");
      box.className = "review-item" + (mine === q.key ? " is-ok" : mine === null ? " is-off" : " is-bad");
      var mineText = mine === null ? "— (tidak dijawab)" : LETTERS[mine] + ". " + q.opts[mine];
      var keyText = LETTERS[q.key] + ". " + q.opts[q.key];

      box.innerHTML =
        '<div class="review-head">' +
          '<span class="review-num">' + (i + 1) + '</span>' +
          '<span class="review-topic">' + q.topic + '</span>' +
          status +
        '</div>' +
        '<p class="review-q"></p>' +
        '<div class="review-ans">' +
          '<p class="ra mine"></p>' +
          '<p class="ra key"></p>' +
        '</div>' +
        '<p class="review-ex"></p>';

      box.querySelector(".review-q").textContent = q.q;
      box.querySelector(".ra.mine").textContent = "Jawabanmu: " + mineText;
      box.querySelector(".ra.key").textContent = "Kunci jawaban: " + keyText;
      box.querySelector(".review-ex").textContent = "Pembahasan: " + q.ex;
      els.review.appendChild(box);
    });

    els.live.hidden = true;
    els.result.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetAll() {
    if (timerId) { window.clearInterval(timerId); timerId = null; }
    answers = [];
    idx = 0;
    remaining = DURATION;
    els.result.hidden = true;
    els.live.hidden = true;
    els.start.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
