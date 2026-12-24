/* ==========================================================================
   Ruang Fisika — PHYSIA (asisten tanya-jawab lokal)
   Basis pengetahuan statis + pencocokan kata kunci. Tidak memakai API,
   tidak mengirim data ke mana pun. Semua jawaban berjalan di browser.
   ========================================================================== */
(function () {
  "use strict";

  /* Path gambar avatar menyesuaikan lokasi halaman (root / materi/) */
  var IMG_BASE = (function () {
    try {
      return location.pathname.indexOf("/materi/") !== -1 ? "../assets/img/" : "assets/img/";
    } catch (err) { return "assets/img/"; }
  })();

  /* ---------- Pembatasan topik: khusus Fisika ---------- */
  var OFF_TOPIC_WORDS = [
    "presiden", "politik", "pemerintah", "menteri", "gubernur", "pemilu", "wakil rakyat",
    "sejarah", "perang", "kolonial", "penjajah",
    "agama", "tuhan", "allah", "nabi", "rasul", "ibadah", "puasa", "salat", "shalat", "doa",
    "masak", "memasak", "resep", "bumbu", "nasi goreng",
    "olahraga", "sepak bola", "sepakbola", "bola basket", "bola voli", "badminton", "voli", "futsal",
    "selebriti", "artis", "penyanyi", "gosip", "pacar", "menikah", "pernikahan",
    "kesehatan", "penyakit", "dokter", "rumah sakit", "obat", "vitamin", "virus",
    "puisi", "pantun", "novel", "komik", "drama korea", "kpop", "k-pop",
    "bahasa inggris", "bahasa indonesia", "sejarah indonesia", "kimia", "biologi", "akuntansi",
    "tugas bahasa", "tugas ips", "tugas penjaskes", "tugas seni"
  ];

  function isOffTopic(q) {
    var words = OFF_TOPIC_WORDS;
    for (var i = 0; i < words.length; i++) {
      if (q.indexOf(" " + words[i] + " ") !== -1 || q.indexOf(words[i] + " ") === 1) return true;
    }
    return false;
  }

  var REJECT_ANSWERS = [
    "Maaf, aku <strong>PHYSIA</strong>, asisten pembelajaran khusus <strong>Fisika</strong>. Aku hanya bisa membantu menjawab pertanyaan seputar Fisika. Yuk, tanyakan sesuatu tentang <strong>Gelombang</strong> dan <strong>Bunyi</strong>!",
    "Maaf, pertanyaan itu di luar bidang yang bisa aku bantu. Aku khusus membantu kamu belajar <strong>Fisika</strong>. Ada yang ingin kamu tanyakan tentang gelombang atau bunyi?",
    "Hmm, itu di luar wilayahku! Aku <strong>PHYSIA</strong>, pendamping belajar <strong>Fisika</strong> — coba tanya tentang gelombang, bunyi, getaran, atau rumus fisika, ya. 🧪"
  ];

  function rejectAnswer(q) {
    var h = 0;
    for (var i = 0; i < q.length; i++) h = (h * 31 + q.charCodeAt(i)) >>> 0;
    return { id: "reject", answer: REJECT_ANSWERS[h % REJECT_ANSWERS.length], follow: DEFAULT_SUGGESTIONS };
  }

  /* ---------- Basis pengetahuan ---------- */
  var KB = [
    {
      id: "salam",
      keywords: ["halo", "hai", "hallo", "hello", "hi", "pagi", "siang", "sore", "malam", "assalamualaikum", "salam"],
      answer:
        "<strong>Hai! Aku PHYSIA.</strong> 👋<br>Aku bisa membantu menjelaskan materi <strong>Gelombang</strong> dan <strong>Bunyi</strong>: rumus, besaran, jenis gelombang, sampai contoh soal. Mau mulai dari mana?",
      follow: ["Apa itu gelombang?", "Rumus v = λ · f", "Jelaskan gelombang bunyi"]
    },
    {
      id: "bantuan",
      keywords: ["bantuan", "bisa apa", "fitur", "cara pakai", "cara menggunakan", "apa yang bisa", "help", "panduan"],
      answer:
        "Aku bisa menjawab pertanyaan seputar materi fisika di situs ini. Coba tanya seperti:<ul><li>“Apa perbedaan gelombang transversal dan longitudinal?”</li><li>“Bagaimana cara menghitung panjang gelombang?”</li><li>“Apa itu efek Doppler?”</li><li>“Berapa cepat rambat bunyi di udara?”</li></ul>Kamu juga bisa minta <a href=\"materi.html\">contoh soal</a> atau membuka <a href=\"laboratorium.html\">laboratorium virtual</a>.",
      follow: ["Apa itu gelombang?", "Apa itu efek Doppler?", "Berapa cepat rambat bunyi di udara?"]
    },
    {
      id: "gelombang-def",
      keywords: ["apa itu gelombang", "pengertian gelombang", "definisi gelombang", "gelombang adalah", "gelombang"],
      answer:
        "<strong>Gelombang</strong> adalah getaran (usikan) yang merambat dan memindahkan <strong>energi</strong>, tetapi tidak memindahkan medium secara permanen.<br><br>Contoh mudah: saat kamu menjatuhkan batu ke air, riak menyebar membawa energi — tetapi airnya tidak ikut berpindah jauh.<br><br>📘 Baca lengkap: <a href=\"materi/gelombang.html#apa-itu\">Mengenal Gelombang</a>.",
      follow: ["Jenis-jenis gelombang", "Apa itu panjang gelombang?", "Rumus cepat rambat gelombang"]
    },
    {
      id: "jenis",
      keywords: ["jenis gelombang", "macam gelombang", "transversal", "longitudinal", "mekanik", "elektromagnetik", "klasifikasi gelombang", "perbedaan gelombang"],
      answer:
        "Gelombang dibedakan berdasarkan <strong>arah getar</strong> dan <strong>medium</strong>:<ul><li><strong>Transversal</strong> — arah getar tegak lurus arah rambat. Contoh: gelombang pada tali, cahaya.</li><li><strong>Longitudinal</strong> — arah getar sejajar arah rambat. Contoh: gelombang bunyi.</li><li><strong>Mekanik</strong> — butuh medium (bunyi, gelombang tali).</li><li><strong>Elektromagnetik</strong> — tidak butuh medium (cahaya, radio).</li></ul>📘 <a href=\"materi/gelombang.html#klasifikasi\">Lihat klasifikasi lengkap</a>.",
      follow: ["Apa itu gelombang bunyi?", "Apa itu panjang gelombang?", "Contoh soal gelombang"]
    },
    {
      id: "besaran",
      keywords: ["besaran gelombang", "amplitudo", "simpangan", "periode", "panjang gelombang", "lambda", "frekuensi", "hertz"],
      answer:
        "Besaran utama pada gelombang:<ul><li><strong>Amplitudo (A)</strong> — simpangan maksimum, satuannya meter.</li><li><strong>Panjang gelombang (λ)</strong> — jarak satu siklus penuh, satuannya meter.</li><li><strong>Periode (T)</strong> — waktu satu siklus, satuannya sekon.</li><li><strong>Frekuensi (f)</strong> — jumlah siklus per sekon, satuannya hertz (Hz).</li></ul>Hubungannya: <strong>T = 1/f</strong> dan <strong>v = λ · f</strong>.<br><br>📘 <a href=\"materi/gelombang.html#besaran\">Penjelasan besaran gelombang</a>.",
      follow: ["Rumus v = λ · f", "Cara menghitung panjang gelombang", "Contoh soal frekuensi"]
    },
    {
      id: "rumus",
      keywords: ["rumus gelombang", "v = λ", "lambda f", "cepat rambat gelombang", "hubungan frekuensi", "rumus panjang gelombang", "cara menghitung panjang gelombang", "menghitung lambda", "menghitung cepat rambat", "cara menghitung cepat rambat"],
      answer:
        "Rumus inti gelombang:<br><strong>v = λ · f</strong> &nbsp;atau&nbsp; <strong>v = λ / T</strong><br><br>Dengan:<ul><li><strong>v</strong> = cepat rambat (m/s)</li><li><strong>λ</strong> = panjang gelombang (m)</li><li><strong>f</strong> = frekuensi (Hz), <strong>T</strong> = periode (s)</li></ul><br>Contoh pengerjaan soal:<br><strong>Diketahui:</strong> λ = 4 m, f = 50 Hz<br><strong>Ditanyakan:</strong> v…?<br><strong>Rumus:</strong> v = λ · f<br><strong>Hitung:</strong> v = 4 × 50 = 200<br><strong>Jadi, cepat rambat gelombang = 200 m/s.</strong><br><br>🎛️ Coba ubah nilainya di <a href=\"laboratorium.html\">laboratorium gelombang</a>.",
      follow: ["Contoh soal panjang gelombang", "Cara menghitung frekuensi", "Apa itu periode dan frekuensi?"]
    },
    {
      id: "hitung-frekuensi",
      keywords: ["menghitung frekuensi", "cara menghitung frekuensi", "rumus frekuensi", "hitung frekuensi", "frekuensi rumus"],
      answer:
        "Frekuensi bisa dihitung dengan dua rumus:<ul><li><strong>f = 1 / T</strong> (T = periode, s)</li><li><strong>f = v / λ</strong> (v = cepat rambat, λ = panjang gelombang)</li></ul>Contoh pengerjaan soal:<br><strong>Diketahui:</strong> periode T = 0,02 s<br><strong>Ditanyakan:</strong> f…?<br><strong>Rumus:</strong> f = 1 / T<br><strong>Hitung:</strong> f = 1 / 0,02 = 50<br><strong>Jadi, frekuensinya = 50 Hz.</strong><br><br>📘 <a href=\"materi/gelombang.html#besaran\">Materi besaran gelombang</a>.",
      follow: ["Rumus v = λ · f", "Apa itu periode dan frekuensi?", "Contoh soal frekuensi"]
    },
    {
      id: "besaran-satuan",
      keywords: ["besaran", "satuan", "pengukuran", "alat ukur", "mistar", "jangka sorong", "besaran pokok", "besaran turunan", "satuan si"],
      answer:
        "Dalam fisika, <strong>besaran</strong> adalah segala sesuatu yang dapat diukur dan dinyatakan dengan angka beserta satuannya.<br><br><strong>Besaran pokok (7):</strong> panjang (m), massa (kg), waktu (s), suhu (K), kuat arus (A), jumlah zat (mol), intensitas cahaya (cd).<br><strong>Besaran turunan</strong> dibentuk dari besaran pokok, contoh: kecepatan (m/s), gaya (N), frekuensi (Hz).<br><br>Alat ukur yang sering dipakai: <strong>mistar</strong> (panjang), <strong>jangka sorong &amp; mikrometer sekrup</strong> (diameter kecil), <strong>stopwatch</strong> (waktu), <strong>termometer</strong> (suhu).",
      follow: ["Apa itu frekuensi?", "Rumus v = λ · f", "Apa itu gelombang?"]
    },
    {
      id: "evaluasi-ujian",
      keywords: ["evaluasi", "ujian akhir", "tes akhir", "evaluasi pembelajaran", "penilaian akhir", "ujian fisika"],
      answer:
        "Uji seluruh pemahamanmu di halaman <strong>Evaluasi Pembelajaran</strong>: <strong>20 soal pilihan ganda A–E</strong> tentang Gelombang &amp; Bunyi dengan batas waktu 30 menit, navigasi soal, nilai otomatis, kunci jawaban, dan pembahasan lengkap.<br><br>📝 Buka: <a href=\"ujian.html\">Evaluasi Pembelajaran</a>. Sebelum itu, pastikan kamu sudah mencoba latihan di setiap submateri!",
      follow: ["Contoh soal gelombang", "Apa itu gelombang bunyi?", "Ada video pembelajaran?"]
    },
    {
      id: "bunyi-def",
      keywords: ["apa itu bunyi", "pengertian bunyi", "gelombang bunyi", "bunyi adalah", "bunyi", "suara"],
      answer:
        "<strong>Bunyi</strong> adalah gelombang <strong>longitudinal mekanik</strong> yang merambat melalui medium (padat, cair, atau gas) dan dapat didengar telinga manusia pada rentang 20 Hz–20 kHz.<br><br>Karena butuh medium, bunyi <strong>tidak bisa merambat di ruang hampa</strong>.<br><br>📘 Baca: <a href=\"materi/bunyi.html#bunyi-sebagai-gelombang\">Bunyi sebagai gelombang</a>.",
      follow: ["Berapa cepat rambat bunyi di udara?", "Apa itu resonansi?", "Apa itu efek Doppler?"]
    },
    {
      id: "bunyi-medium",
      keywords: ["cepat rambat bunyi", "kecepatan bunyi", "bunyi di udara", "medium bunyi", "zat padat", "343", "kecepatan suara"],
      answer:
        "Cepat rambat bunyi bergantung pada medium:<ul><li><strong>Udara (20 °C)</strong> ≈ <strong>343 m/s</strong></li><li><strong>Air</strong> ≈ 1.480 m/s</li><li><strong>Baja</strong> ≈ 5.000 m/s</li></ul>Umumnya bunyi merambat <strong>paling cepat di zat padat</strong>, lalu cair, lalu gas — karena partikel zat padat lebih rapat sehingga energi lebih cepat diteruskan.<br><br>📘 <a href=\"materi/bunyi.html#medium\">Medium perambatan bunyi</a>.",
      follow: ["Mengapa bunyi tidak terdengar di ruang hampa?", "Apa itu taraf intensitas bunyi?", "Contoh soal cepat rambat bunyi"]
    },
    {
      id: "pendengaran",
      keywords: ["audiosonik", "infrasonik", "ultrasonik", "20 hz", "20000", "20.000", "pendengaran", "batas pendengaran", "telinga"],
      answer:
        "Berdasarkan frekuensinya, bunyi dibagi menjadi:<ul><li><strong>Infrasonik</strong> — &lt; 20 Hz (contoh: getaran gempa, didengar gajah).</li><li><strong>Audiosonik</strong> — 20 Hz–20 kHz (rentang pendengaran manusia).</li><li><strong>Ultrasonik</strong> — &gt; 20 kHz (contoh: kelelawar, USG medis).</li></ul>📘 <a href=\"materi/bunyi.html#pendengaran\">Rentang pendengaran manusia</a>.",
      follow: ["Apa itu tinggi nada?", "Apa itu intensitas bunyi?", "Buka generator bunyi"]
    },
    {
      id: "pitch",
      keywords: ["nada", "tinggi nada", "rendah nada", "pitch", "desah", "dentum", "warna bunyi", "timbre", "kuat bunyi"],
      answer:
        "<strong>Tinggi rendah nada</strong> ditentukan oleh <strong>frekuensi</strong>: semakin besar frekuensi, semakin tinggi nadanya.<br><strong>Kuat lemah bunyi</strong> ditentukan oleh <strong>amplitudo</strong>: semakin besar amplitudo, semakin kuat bunyinya.<br><br>Bunyi juga punya <strong>warna bunyi (timbre)</strong> yang membuat suara gitar dan piano berbeda meski nadanya sama.<br><br>🎧 Dengarkan perbedaannya di <a href=\"laboratorium.html\">generator bunyi</a>.",
      follow: ["Apa itu intensitas bunyi?", "Apa itu resonansi?", "Buka generator bunyi"]
    },
    {
      id: "intensitas",
      keywords: ["intensitas", "taraf intensitas", "desibel", "db", "kuat bunyi", "daya bunyi", "ambang dengar"],
      answer:
        "Intensitas bunyi adalah daya bunyi per satuan luas: <strong>I = P / A</strong> (W/m²).<br>Taraf intensitas diukur dalam desibel:<br><strong>TI = 10 log (I / I₀)</strong>, dengan I₀ = 10⁻¹² W/m².<br><br>Patokan umum: bisikan ±30 dB, percakapan ±60 dB, konser musik ±110 dB. Paparan &gt; 85 dB dalam waktu lama bisa merusak pendengaran.<br><br>📘 <a href=\"materi/bunyi.html#pitch\">Lihat materi terkait</a>.",
      follow: ["Contoh soal taraf intensitas", "Apa itu efek Doppler?", "Apa itu resonansi?"]
    },
    {
      id: "doppler",
      keywords: ["doppler", "ambulans", "sirine", "sirene", "sumber bergerak", "pengamat bergerak", "frekuensi berubah"],
      answer:
        "<strong>Efek Doppler</strong> adalah perubahan frekuensi bunyi yang terdengar ketika sumber bunyi dan pendengar bergerak relatif satu sama lain.<br><br>Rumusnya:<br><strong>f' = ((v ± v_p) / (v ∓ v_s)) · f</strong><ul><li>Saling mendekat → frekuensi terdengar <strong>lebih tinggi</strong>.</li><li>Saling menjauh → frekuensi terdengar <strong>lebih rendah</strong>.</li></ul>Contoh nyata: suara sirine ambulans berubah dari melengking menjadi lebih rendah saat melewati kita.<br><br>📘 <a href=\"materi/bunyi.html#doppler\">Materi efek Doppler</a>.",
      follow: ["Contoh soal efek Doppler", "Apa itu resonansi?", "Apa itu taraf intensitas bunyi?"]
    },
    {
      id: "resonansi",
      keywords: ["resonansi", "garpu tala", "kolom udara", "bergetar bersama", "frekuensi alami"],
      answer:
        "<strong>Resonansi</strong> terjadi ketika sebuah benda bergetar dengan amplitudo besar karena mendapat getaran lain yang frekuensinya sama dengan <strong>frekuensi alaminya</strong>.<br><br>Contoh: garpu tala yang dipukul dapat membuat garpu tala lain dengan frekuensi sama ikut berbunyi. Pada alat musik tiup, kolom udara beresonansi sehingga bunyi terdengar lebih kuat.<br><br>📘 <a href=\"materi/bunyi.html#resonansi\">Materi resonansi</a>.",
      follow: ["Apa itu dawai dan pipa organa?", "Apa itu tinggi nada?", "Buka generator bunyi"]
    },
    {
      id: "dawai",
      keywords: ["dawai", "senar", "pipa organa", "harmonik", "nada dasar", "gitar", "tali"],
      answer:
        "Pada <strong>dawai/senar</strong> dan <strong>pipa organa</strong>, bunyi membentuk pola gelombang berdiri.<br><br>Dawai dengan panjang L:<ul><li>Nada dasar: <strong>f₁ = v / 2L</strong></li><li>Harmonik ke-n: <strong>fₙ = n · v / 2L</strong></li></ul>Semakin pendek dawai atau semakin besar tegangan, semakin tinggi frekuensinya — itulah cara gitar menghasilkan nada berbeda.<br><br>📘 <a href=\"materi/bunyi.html#resonansi\">Selengkapnya di materi bunyi</a>.",
      follow: ["Apa itu resonansi?", "Contoh soal dawai", "Buka laboratorium"]
    },
    {
      id: "gejala",
      keywords: ["pemantulan", "pembiasan", "difraksi", "interferensi", "dispersi", "polarisasi", "gejala gelombang", "refleksi", "refraksi"],
      answer:
        "Gejala umum gelombang:<ul><li><strong>Pemantulan (refleksi)</strong> — gelombang membalik arah saat mengenai penghalang.</li><li><strong>Pembiasan (refraksi)</strong> — gelombang membelok saat berpindah medium karena cepat rambatnya berubah.</li><li><strong>Difraksi</strong> — gelombang melentur saat melewati celah sempit.</li><li><strong>Interferensi</strong> — dua gelombang bertemu dan saling memperkuat atau memperlemah.</li><li><strong>Dispersi</strong> — penguraian gelombang berdasarkan frekuensi (contoh: pelangi).</li></ul>📘 <a href=\"materi/gelombang.html#gejala\">Gejala gelombang lengkap</a>.",
      follow: ["Apa itu interferensi?", "Apa itu gelombang bunyi?", "Contoh soal gelombang"]
    },
    {
      id: "contoh",
      keywords: ["contoh soal", "latihan", "soal", "hitung", "berapa panjang", "bagaimana menghitung", "cara menghitung", "rumusnya"],
      answer:
        "Contoh soal cepat:<br><em>Sebuah gelombang memiliki frekuensi 2 Hz dan panjang gelombang 3 m. Berapa cepat rambatnya?</em><br><br>Penyelesaian:<br><strong>v = λ · f = 3 × 2 = 6 m/s</strong><br><br>Ingin latihan interaktif? Ada kuis di akhir setiap modul:<ul><li><a href=\"materi/gelombang.html#rangkuman\">Kuis Gelombang</a></li><li><a href=\"materi/bunyi.html#rangkuman\">Kuis Bunyi</a></li></ul>",
      follow: ["Contoh soal panjang gelombang", "Contoh soal taraf intensitas", "Contoh soal efek Doppler"]
    },
    {
      id: "simulasi",
      keywords: ["simulasi", "phet", "laboratorium", "praktikum", "eksperimen", "coba langsung", "canvas"],
      answer:
        "Kamu bisa mencoba dua laboratorium buatan sendiri:<ul><li><strong>Gelombang harmonik</strong> — atur amplitudo, frekuensi, dan cepat rambat, lalu lihat λ berubah real-time.</li><li><strong>Generator bunyi</strong> — mainkan nada 20–2.000 Hz dengan berbagai bentuk gelombang.</li></ul>Selain itu ada simulasi resmi <strong>PhET</strong> (Wave Interference, Sound Waves, Wave on a String).<br><br>🔬 <a href=\"laboratorium.html#phet\">Buka Laboratorium &amp; PhET</a>.",
      follow: ["Buka simulasi gelombang", "Apa itu panjang gelombang?", "Ada video pembelajaran?"]
    },
    {
      id: "video",
      keywords: ["video", "tonton", "youtube", "pembelajaran video", "materi video"],
      answer:
        "Ada 6 video pilihan yang cocok mendampingi materi:<ul><li>Gelombang transversal &amp; longitudinal</li><li>Konsep gelombang mekanik</li><li>Gelombang bunyi &amp; klasifikasinya</li><li>Gelombang bunyi pada dawai</li><li>Praktikum gelombang</li><li>Taraf intensitas bunyi</li></ul>🎬 <a href=\"materi.html#video\">Tonton di halaman Modul Materi</a>.",
      follow: ["Apa itu gelombang bunyi?", "Buka simulasi gelombang", "Apa itu efek Doppler?"]
    },
    {
      id: "terima-kasih",
      keywords: ["terima kasih", "makasih", "thanks", "thank you", "sip", "oke", "ok"],
      answer:
        "Sama-sama! 😊 Semangat belajarnya. Kalau ada yang masih bingung, tanya lagi saja — PHYSIA siap membantu.<br><br>📚 Lanjut belajar: <a href=\"materi/gelombang.html\">Gelombang</a> · <a href=\"materi/bunyi.html\">Bunyi</a>",
      follow: ["Apa itu gelombang?", "Apa itu efek Doppler?", "Contoh soal gelombang"]
    }
  ];

  var FALLBACK = {
    answer:
      "Aku <strong>PHYSIA</strong>, pendamping belajar <strong>Fisika</strong> 🧪 Pertanyaanmu belum kuka tangkap dengan jelas. Aku hanya membantu topik <strong>Gelombang</strong> dan <strong>Bunyi</strong>.<br><br>Coba tanya dengan kata kunci seperti <em>gelombang transversal</em>, <em>panjang gelombang</em>, <em>efek Doppler</em>, <em>taraf intensitas</em>, atau <em>resonansi</em>.<br><br>📚 Kamu juga bisa menjelajah <a href=\"materi.html\">semua modul materi</a>.",
    follow: ["Apa itu gelombang?", "Apa itu efek Doppler?", "Apa itu taraf intensitas bunyi?"]
  };

  var DEFAULT_SUGGESTIONS = [
    "Apa itu gelombang?",
    "Rumus v = λ · f",
    "Apa itu efek Doppler?",
    "Apa itu taraf intensitas bunyi?"
  ];

  /* ---------- Pencocokan pertanyaan ---------- */
  function normalize(text) {
    return " " + String(text)
      .toLowerCase()
      .replace(/[’‘]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[^a-z0-9\u00c0-\u024f\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim() + " ";
  }

  function findAnswer(text) {
    var q = normalize(text);
    if (!q.trim()) return FALLBACK;

    var best = null;
    var bestScore = 0;

    KB.forEach(function (entry) {
      var score = 0;
      entry.keywords.forEach(function (kw) {
        var needle = normalize(kw).trim();
        if (!needle) return;
        if (q.indexOf(" " + needle + " ") !== -1) {
          score += needle.length + (needle.indexOf(" ") !== -1 ? 6 : 0);
        } else if (q.indexOf(needle) !== -1 && needle.length > 3) {
          score += needle.length * 0.5;
        }
      });
      if (score > bestScore) {
        bestScore = score;
        best = entry;
      }
    });

    if (bestScore >= 4) return best;
    if (isOffTopic(q)) return rejectAnswer(q);
    return FALLBACK;
  }

  /* ---------- UI ---------- */
  var panel = null;
  var body = null;
  var form = null;
  var input = null;
  var fab = null;
  var suggestions = null;
  var greeted = false;
  var busy = false;

  function build() {
    if (panel) return;

    fab = document.createElement("button");
    fab.type = "button";
    fab.className = "ai-fab";
    fab.setAttribute("aria-label", "Buka asisten PHYSIA");
    fab.setAttribute("aria-expanded", "false");
    fab.setAttribute("aria-controls", "aiPanel");
    fab.innerHTML =
      '<span class="ai-fab-avatar"><img src="' + IMG_BASE + 'physia-avatar.jpg" alt="" aria-hidden="true"></span>' +
      '<span>Tanya PHYSIA</span>' +
      '<span class="ai-fab-dot" aria-hidden="true"></span>';

    panel = document.createElement("section");
    panel.className = "ai-panel";
    panel.id = "aiPanel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "false");
    panel.setAttribute("aria-labelledby", "aiPanelTitle");
    panel.innerHTML =
      '<div class="ai-head">' +
        '<span class="ai-avatar"><img src="' + IMG_BASE + 'physia-avatar.jpg" alt="Avatar PHYSIA"></span>' +
        '<div class="ai-head-copy">' +
          '<strong id="aiPanelTitle"><i aria-hidden="true"></i> PHYSIA</strong>' +
          '<small>Asisten Pembelajaran Fisika</small>' +
        '</div>' +
        '<div class="ai-head-actions">' +
          '<button class="ai-icon-btn" type="button" data-ai-reset aria-label="Mulai ulang percakapan">' +
            '<span data-icon="refresh-cw"></span>' +
          '</button>' +
          '<button class="ai-icon-btn" type="button" data-ai-close aria-label="Tutup asisten">' +
            '<span data-icon="x"></span>' +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="ai-body" data-ai-body aria-live="polite"></div>' +
      '<div class="ai-suggestions" data-ai-suggestions></div>' +
      '<form class="ai-form" data-ai-form>' +
        '<input type="text" name="question" data-ai-input autocomplete="off" placeholder="Tulis pertanyaan fisika…" aria-label="Tulis pertanyaan fisika" maxlength="300">' +
        '<button type="submit" aria-label="Kirim pertanyaan"><span data-icon="send"></span></button>' +
      '</form>' +
      '<div class="ai-foot">Jawaban dihasilkan dari basis materi lokal — bukan model AI daring.</div>';

    document.body.appendChild(fab);
    document.body.appendChild(panel);

    body = panel.querySelector("[data-ai-body]");
    form = panel.querySelector("[data-ai-form]");
    input = panel.querySelector("[data-ai-input]");
    suggestions = panel.querySelector("[data-ai-suggestions]");

    if (window.RF && window.RF.initIcons) window.RF.initIcons(panel);

    fab.addEventListener("click", function () {
      if (panel.classList.contains("is-open")) closePanel();
      else openPanel();
    });

    panel.querySelector("[data-ai-close]").addEventListener("click", closePanel);
    panel.querySelector("[data-ai-reset]").addEventListener("click", resetChat);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      ask(input.value);
      input.value = "";
    });

    suggestions.addEventListener("click", function (e) {
      var chip = e.target.closest("button");
      if (!chip) return;
      ask(chip.textContent);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && panel.classList.contains("is-open")) closePanel();
    });

    renderSuggestions(DEFAULT_SUGGESTIONS);
  }

  function openPanel() {
    build();
    if (!greeted) {
      greeted = true;
      var hello = window.RFStudentName
        ? "Halo, <strong>" + escapeHtml(window.RFStudentName) + "</strong>! Aku <strong>PHYSIA</strong> 👋"
        : "Halo! Aku <strong>PHYSIA</strong> 👋";
      addMessage(
        "bot",
        hello + "<br>Ada yang ingin kamu tanyakan tentang <strong>gelombang</strong> atau <strong>bunyi</strong>? Pilih salah satu topik di bawah atau tulis sendiri pertanyaanmu."
      );
    }
    panel.classList.add("is-open");
    fab.setAttribute("aria-expanded", "true");
    window.setTimeout(function () {
      if (input) input.focus();
    }, 220);
  }

  function closePanel() {
    if (!panel) return;
    panel.classList.remove("is-open");
    if (fab) fab.setAttribute("aria-expanded", "false");
    if (fab) fab.focus();
  }

  function resetChat() {
    if (!body) return;
    body.innerHTML = "";
    greeted = true;
    addMessage(
      "bot",
      "Percakapan dimulai ulang. 🔄<br>Silakan tanya apa saja tentang <strong>Gelombang</strong> dan <strong>Bunyi</strong>."
    );
    renderSuggestions(DEFAULT_SUGGESTIONS);
  }

  function addMessage(role, html) {
    var wrap = document.createElement("div");
    wrap.className = "ai-msg" + (role === "user" ? " user" : "");
    if (role === "bot") {
      wrap.innerHTML =
        '<span class="ai-mini-avatar" aria-hidden="true"><img src="' + IMG_BASE + 'physia-avatar.jpg" alt=""></span>' +
        '<div class="ai-bubble">' + html + "</div>";
    } else {
      wrap.innerHTML = '<div class="ai-bubble">' + html + "</div>";
    }
    body.appendChild(wrap);
    body.scrollTop = body.scrollHeight;
    return wrap;
  }

  function renderSuggestions(list) {
    if (!suggestions) return;
    suggestions.innerHTML = "";
    (list || DEFAULT_SUGGESTIONS).slice(0, 4).forEach(function (text) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = text;
      suggestions.appendChild(btn);
    });
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function ask(raw) {
    var question = String(raw || "").trim();
    if (!question || busy) return;

    addMessage("user", escapeHtml(question));
    input.value = "";

    busy = true;
    var typing = document.createElement("div");
    typing.className = "ai-msg ai-typing";
    typing.innerHTML =
      '<span class="ai-mini-avatar" aria-hidden="true"><img src="' + IMG_BASE + 'physia-avatar.jpg" alt=""></span>' +
      '<div class="ai-bubble" aria-label="PHYSIA sedang mengetik"><i></i><i></i><i></i></div>';
    body.appendChild(typing);
    body.scrollTop = body.scrollHeight;

    var entry = findAnswer(question);

    window.setTimeout(function () {
      if (typing.parentNode) typing.parentNode.removeChild(typing);
      addMessage("bot", entry.answer);
      renderSuggestions(entry.follow || DEFAULT_SUGGESTIONS);
      busy = false;
    }, 420 + Math.min(question.length * 12, 520));
  }

  /* API kecil untuk integrasi (mis. Physics Multiplayer Lab) */
  window.RFPhysia = {
    open: function () { openPanel(); },
    ask: function (question) { openPanel(); ask(question); },
    setSuggestions: function (list) { build(); renderSuggestions(list); }
  };

  function boot() {
    build();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
