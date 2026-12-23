/* ==========================================================================
   Ruang Fisika — Mesin latihan soal submateri
   • Membaca bank soal (latihan-data.js)
   • Menanam widget latihan di akhir setiap submateri
   • Alur: mulai → soal satu per satu → umpan balik benar/salah + pembahasan
     → nilai akhir + jumlah benar/salah → bisa diulang
   ========================================================================== */
(function () {
  "use strict";

  var BANK = window.RF_QUIZ_BANK || {};
  var LETTERS = ["A", "B", "C", "D", "E"];

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function icons(root) {
    if (window.RF && window.RF.initIcons) window.RF.initIcons(root);
  }

  function createWidget(node, id) {
    var set = BANK[id];
    if (!set || !set.questions || !set.questions.length) return;

    var state = { idx: 0, answers: [], correct: 0 };

    node.classList.add("latihan-block");

    function intro() {
      state = { idx: 0, answers: [], correct: 0 };
      node.innerHTML =
        '<div class="latihan">' +
          '<div class="latihan-start">' +
            '<span class="latihan-icon"><span data-icon="notebook-pen"></span></span>' +
            '<div class="latihan-start-copy">' +
              '<h4>' + esc(set.title) + '</h4>' +
              '<p>' + set.questions.length + ' soal pilihan ganda A–E · jawaban langsung diperiksa + pembahasan singkat.</p>' +
            '</div>' +
            '<button class="btn btn-primary btn-sm" type="button" data-lx-start>' +
              '<span data-icon="play"></span> Mulai Latihan' +
            '</button>' +
          '</div>' +
        '</div>';
      icons(node);
      var btn = node.querySelector("[data-lx-start]");
      if (btn) btn.addEventListener("click", question);
    }

    function question() {
      var q = set.questions[state.idx];
      var opts = q.opts.map(function (opt, i) {
        return '<button class="latihan-opt" type="button" data-i="' + i + '">' +
                 '<span class="latihan-letter">' + LETTERS[i] + '</span>' +
                 '<span class="latihan-opttext">' + esc(opt) + '</span>' +
               '</button>';
      }).join("");

      node.innerHTML =
        '<div class="latihan is-playing">' +
          '<div class="latihan-top">' +
            '<strong>' + esc(set.title) + '</strong>' +
            '<span class="latihan-count">Soal ' + (state.idx + 1) + ' / ' + set.questions.length + '</span>' +
          '</div>' +
          '<p class="latihan-q">' + esc(q.q) + '</p>' +
          '<div class="latihan-opts">' + opts + '</div>' +
          '<div class="latihan-feedback" data-lx-fb hidden>' +
            '<p class="latihan-verdict" data-lx-verdict></p>' +
            '<p class="latihan-ex" data-lx-ex></p>' +
            '<button class="btn btn-primary btn-sm" type="button" data-lx-next>Lanjut <span data-icon="arrow-right"></span></button>' +
          '</div>' +
        '</div>';
      icons(node);

      var fb = node.querySelector("[data-lx-fb]");
      var next = node.querySelector("[data-lx-next]");

      node.querySelectorAll(".latihan-opt").forEach(function (btn) {
        btn.addEventListener("click", function () {
          if (fb && !fb.hidden) return; // sudah menjawab
          var pick = Number(btn.getAttribute("data-i"));
          state.answers[state.idx] = pick;

          node.querySelectorAll(".latihan-opt").forEach(function (b) {
            var i = Number(b.getAttribute("data-i"));
            b.disabled = true;
            if (i === q.key) b.classList.add("is-right");
            else if (i === pick) b.classList.add("is-wrong");
            else b.classList.add("is-dim");
          });

          var verdict = node.querySelector("[data-lx-verdict]");
          if (pick === q.key) {
            state.correct++;
            verdict.textContent = "✅ Benar! Jawabanmu tepat.";
            verdict.classList.add("ok");
          } else {
            verdict.textContent = "❌ Belum tepat. Jawaban yang benar: " + LETTERS[q.key] + ".";
            verdict.classList.add("bad");
          }
          node.querySelector("[data-lx-ex]").textContent = "Pembahasan: " + q.ex;
          fb.hidden = false;
          next.innerHTML = state.idx === set.questions.length - 1
            ? 'Lihat Nilai <span data-icon="check-circle"></span>'
            : 'Lanjut <span data-icon="arrow-right"></span>';
          icons(next);
          next.focus();
        });
      });

      if (next) {
        next.addEventListener("click", function () {
          if (state.idx === set.questions.length - 1) result();
          else { state.idx++; question(); }
        });
      }
    }

    function result() {
      var wrong = state.answers.filter(function (a, i) { return a !== null && a !== set.questions[i].key; }).length;
      var empty = state.answers.filter(function (a) { return a === null; }).length;
      var score = Math.round((state.correct / set.questions.length) * 100);
      var remark = score === 100 ? "Sempurna! Pemahamanmu kuat. 🎯"
        : score >= 80 ? "Bagus sekali! Sedikit lagi menuju sempurna."
        : score >= 60 ? "Lumayan! Baca lagi pembahasannya, lalu coba lagi."
        : "Jangan menyerah — pelajari lagi submateri ini, lalu ulangi latihannya.";

      node.innerHTML =
        '<div class="latihan is-done">' +
          '<div class="latihan-result">' +
            '<span class="latihan-score">' + score + '</span>' +
            '<div class="latihan-score-info">' +
              '<strong>' + esc(set.title) + ' — selesai!</strong>' +
              '<p>Benar: <b>' + state.correct + '</b> · Salah: <b>' + wrong + '</b> · Kosong: <b>' + empty + '</b> dari ' + set.questions.length + ' soal.</p>' +
              '<p class="latihan-remark">' + remark + '</p>' +
              '<div class="latihan-result-actions">' +
                '<button class="btn btn-primary btn-sm" type="button" data-lx-retry><span data-icon="refresh-cw"></span> Ulangi Latihan</button>' +
                '<button class="btn btn-outline btn-sm" type="button" data-lx-back><span data-icon="arrow-left"></span> Kembali ke Materi</button>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>';
      icons(node);

      node.querySelector("[data-lx-retry]").addEventListener("click", function () {
        state = { idx: 0, answers: [], correct: 0 };
        question();
        var top = node.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: top - 90, behavior: "smooth" });
      });
      node.querySelector("[data-lx-back]").addEventListener("click", function () {
        var top = node.closest("section, .exam-card, .quiz-modal-card");
        var y = top ? top.getBoundingClientRect().top + window.scrollY : 0;
        window.scrollTo({ top: Math.max(0, y - 90), behavior: "smooth" });
      });
    }

    intro();
  }

  function mountAll() {
    // 1) kontainer eksplisit (mis. modal evaluasi eksperimen 3D)
    document.querySelectorAll("[data-latihan]").forEach(function (node) {
      if (!node.getAttribute("data-lx-done")) {
        node.setAttribute("data-lx-done", "1");
        createWidget(node, node.getAttribute("data-latihan"));
      }
    });
    // 2) penanaman otomatis di akhir submateri (mount selector dari bank)
    Object.keys(BANK).forEach(function (id) {
      var set = BANK[id];
      if (!set.mount) return;
      var already = document.querySelector('[data-latihan="' + id + '"]');
      if (already) return;
      var target = document.querySelector(set.mount);
      if (!target) return;
      var block = document.createElement("div");
      block.className = "latihan-block";
      block.setAttribute("data-latihan", id);
      block.setAttribute("data-lx-done", "1");
      target.appendChild(block);
      createWidget(block, id);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountAll);
  } else {
    mountAll();
  }
})();
