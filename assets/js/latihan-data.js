/* ==========================================================================
   Ruang Fisika — Bank soal latihan & evaluasi
   Setiap submateri memiliki 5 soal pilihan ganda A–E dengan pembahasan.
   Kunci: index opsi (0=A … 4=E).
   ========================================================================== */
window.RF_QUIZ_BANK = {

  "gel-apa-itu": {
    title: "Latihan: Apa itu Gelombang?",
    mount: "section#apa-itu",
    questions: [
      {
        q: "Pernyataan yang paling tepat tentang gelombang adalah…",
        opts: [
          "Gelombang memindahkan materi dari satu tempat ke tempat lain secara permanen",
          "Gelombang adalah getaran yang merambat dan membawa energi",
          "Gelombang hanya dapat merambat pada zat padat",
          "Semua gelombang memerlukan medium untuk merambat",
          "Gelombang tidak dapat dipantulkan"
        ],
        key: 1,
        ex: "Gelombang merambat membawa energi, bukan memindahkan materi secara permanen. Ada gelombang mekanik (butuh medium) dan elektromagnetik (tanpa medium), serta gelombang dapat dipantulkan."
      },
      {
        q: "Saat batu dijatuhkan ke kolam, riak menyebar tetapi daun di permukaan hanya naik-turun di tempatnya. Hal ini menunjukkan bahwa gelombang…",
        opts: [
          "memindahkan materi ke segala arah",
          "hanya merambat pada permukaan air",
          "memindahkan energi tanpa memindahkan materi secara permanen",
          "tidak membawa energi sama sekali",
          "selalu membentuk gelombang berdiri"
        ],
        key: 2,
        ex: "Daun naik-turun di tempatnya: medium tidak ikut berpindah. Yang merambat adalah energi (usikan) melalui medium."
      },
      {
        q: "Gelombang yang merambat pada tali yang digoyang-goyangkan termasuk gelombang…",
        opts: ["elektromagnetik", "mekanik", "berdiri", "transversal elektromagnetik", "longitudinal"],
        key: 1,
        ex: "Tali adalah medium padat yang harus ada agar gelombang dapat merambat, jadi termasuk gelombang mekanik (bentuknya transversal)."
      },
      {
        q: "Berikut ini yang BUKAN merupakan gelombang mekanik adalah…",
        opts: ["riak air di kolam", "bunyi di udara", "getaran pada senar gitar", "gelombang cahaya matahari", "gelombang pada slinki"],
        key: 3,
        ex: "Cahaya adalah gelombang elektromagnetik — dapat merambat tanpa medium. Riak air, bunyi, senar gitar, dan slinki adalah gelombang mekanik."
      },
      {
        q: "Besaran yang dibawa dan dipindahkan oleh gelombang saat merambat adalah…",
        opts: ["materi medium", "massa medium", "partikel medium", "energi", "muatan listrik medium"],
        key: 3,
        ex: "Yang dirambatkan gelombang adalah energi (dan impuls), bukan materi medium. Partikel medium hanya bergetar di sekitar posisi setimbangnya."
      }
    ]
  },

  "gel-klasifikasi": {
    title: "Latihan: Klasifikasi Gelombang",
    mount: "section#klasifikasi",
    questions: [
      {
        q: "Gelombang transversal adalah gelombang yang…",
        opts: [
          "arah getarnya sejajar arah rambatnya",
          "arah getarnya tegak lurus arah rambatnya",
          "tidak memerlukan medium",
          "selalu merambat pada zat cair",
          "memiliki frekuensi sangat tinggi"
        ],
        key: 1,
        ex: "Transversal = getar tegak lurus arah rambat (contoh: gelombang tali). Longitudinal = getar sejajar arah rambat (contoh: bunyi)."
      },
      {
        q: "Bunyi yang merambat di udara merupakan contoh gelombang…",
        opts: ["transversal", "longitudinal", "elektromagnetik", "berdiri", "dispersi"],
        key: 1,
        ex: "Partikel udara bergetar sejajar arah rambat bunyi membentuk rapatan dan renggangan — itu ciri gelombang longitudinal."
      },
      {
        q: "Berdasarkan medium perambatannya, cahaya matahari termasuk gelombang…",
        opts: ["mekanik", "longitudinal", "elektromagnetik", "transversal mekanik", "berdiri"],
        key: 2,
        ex: "Cahaya dapat merambat di ruang hampa tanpa medium, sehingga termasuk gelombang elektromagnetik."
      },
      {
        q: "Bagian-bagian gelombang yang terdiri dari rapatan dan renggangan terdapat pada gelombang…",
        opts: ["transversal", "longitudinal", "elektromagnetik", "cahaya", "permukaan air"],
        key: 1,
        ex: "Rapatan (partikel memadat) dan renggangan (partikel mengendur) adalah ciri khas gelombang longitudinal seperti bunyi."
      },
      {
        q: "Ujung sebuah tali digoyang naik-turun sehingga terbentuk gelombang. Jenis gelombang yang terbentuk adalah…",
        opts: ["longitudinal mekanik", "transversal mekanik", "longitudinal elektromagnetik", "elektromagnetik", "berdiri"],
        key: 1,
        ex: "Getaran naik-turun tegak lurus arah rambat gelombang pada tali = transversal. Tali adalah medium, jadi juga mekanik."
      }
    ]
  },

  "gel-besaran": {
    title: "Latihan: Besaran Gelombang",
    mount: "section#besaran",
    questions: [
      {
        q: "Simpangan maksimum sebuah gelombang dari posisi setimbang disebut…",
        opts: ["periode", "frekuensi", "panjang gelombang", "amplitudo", "cepat rambat"],
        key: 3,
        ex: "Amplitudo (A) adalah simpangan maksimum; satuannya meter. Makin besar amplitudo, makin besar energi gelombang."
      },
      {
        q: "Satuan frekuensi dalam SI adalah…",
        opts: ["sekon", "hertz", "meter", "meter/sekon", "desibel"],
        key: 1,
        ex: "Frekuensi (f) = jumlah getaran tiap sekon, satuannya hertz (Hz). Periode satuannya sekon, cepat rambat m/s."
      },
      {
        q: "Jarak antara dua puncak yang berurutan pada sebuah gelombang disebut…",
        opts: ["amplitudo", "periode", "panjang gelombang", "frekuensi", "simpangan"],
        key: 2,
        ex: "Panjang gelombang (λ) adalah jarak satu siklus penuh, misalnya dua puncak berturut-turut atau dua lembah berturut-turut."
      },
      {
        q: "Waktu yang diperlukan untuk satu getaran penuh disebut…",
        opts: ["frekuensi", "periode", "amplitudo", "cepat rambat", "panjang gelombang"],
        key: 1,
        ex: "Periode (T) = waktu satu getaran penuh (s), dengan hubungan T = 1/f."
      },
      {
        q: "Banyaknya getaran yang terjadi setiap sekon disebut…",
        opts: ["periode", "amplitudo", "frekuensi", "panjang gelombang", "cepat rambat"],
        key: 2,
        ex: "Frekuensi (f) = jumlah getaran per sekon (Hz). Semakin sering getaran, semakin besar frekuensinya."
      }
    ]
  },

  "gel-rumus": {
    title: "Latihan: Rumus Cepat Rambat Gelombang",
    mount: "section#rumus",
    questions: [
      {
        q: "Sebuah gelombang memiliki panjang gelombang 2 m dan frekuensi 6 Hz. Cepat rambatnya adalah…",
        opts: ["3 m/s", "8 m/s", "12 m/s", "1,5 m/s", "24 m/s"],
        key: 2,
        ex: "v = λ · f = 2 × 6 = 12 m/s."
      },
      {
        q: "Getaran dengan frekuensi 25 Hz memiliki periode…",
        opts: ["0,4 s", "0,04 s", "4 s", "25 s", "2,5 s"],
        key: 1,
        ex: "T = 1/f = 1/25 = 0,04 s."
      },
      {
        q: "Bunyi dengan frekuensi 170 Hz merambat di udara 340 m/s. Panjang gelombangnya adalah…",
        opts: ["0,5 m", "1 m", "2 m", "4 m", "8 m"],
        key: 2,
        ex: "λ = v / f = 340 / 170 = 2 m."
      },
      {
        q: "Sebuah gelombang memiliki periode 0,5 s. Frekuensinya adalah…",
        opts: ["0,5 Hz", "1 Hz", "2 Hz", "5 Hz", "0,2 Hz"],
        key: 2,
        ex: "f = 1/T = 1/0,5 = 2 Hz."
      },
      {
        q: "Cepat rambat sebuah gelombang 20 m/s. Jika frekuensinya diperbesar dua kali lipat, panjang gelombangnya menjadi…",
        opts: ["dua kali lebih panjang", "tetap", "setengah kali semula", "empat kali lebih panjang", "seperempat kali semula"],
        key: 2,
        ex: "λ = v/f dengan v tetap (ditentukan medium). Jika f menjadi 2 kali, λ menjadi ½ λ semula."
      }
    ]
  },

  "gel-gejala": {
    title: "Latihan: Gejala Gelombang",
    mount: "section#gejala",
    questions: [
      {
        q: "Gelombang yang membalik arah setelah mengenai penghalang mengalami…",
        opts: ["pembiasan", "pemantulan", "difraksi", "interferensi", "dispersi"],
        key: 1,
        ex: "Pemantulan (refleksi): gelombang memantul saat mengenai penghalang, contohnya gema bunyi."
      },
      {
        q: "Gelombang air berpindah dari kolom dangkal ke kolom dalam sehingga arahnya berbelok. Gejala ini disebut…",
        opts: ["pemantulan", "pembiasan", "difraksi", "interferensi", "polarisasi"],
        key: 1,
        ex: "Pembiasan (refraksi): gelombang membelok karena cepat rambatnya berubah saat berpindah medium."
      },
      {
        q: "Gelombang air melewati celah sempit lalu menyebar di sebelahnya. Gejala ini disebut…",
        opts: ["pemantulan", "pembiasan", "difraksi", "interferensi", "dispersi"],
        key: 2,
        ex: "Difraksi: gelombang melentur (menyebar) saat melewati celah sempit atau tepi penghalang."
      },
      {
        q: "Dua gelombang bertemu di satu titik sehingga saling memperkuat atau saling melemahkan. Gejala ini disebut…",
        opts: ["pemantulan", "pembiasan", "difraksi", "interferensi", "dispersi"],
        key: 3,
        ex: "Interferensi: superposisi dua gelombang. Saling memperkuat = konstruktif; saling melemahkan = destruktif."
      },
      {
        q: "Terbentuknya pelangi ketika cahaya putih melewati prisma disebabkan oleh gejala…",
        opts: ["pemantulan", "pembiasan", "difraksi", "interferensi", "dispersi"],
        key: 4,
        ex: "Dispersi: penguraian cahaya putih berdasarkan frekuensi (panjang gelombang) menjadi warna-warna pelangi."
      }
    ]
  },

  "bun-gelombang": {
    title: "Latihan: Bunyi sebagai Gelombang",
    mount: "section#bunyi-sebagai-gelombang",
    questions: [
      {
        q: "Bunyi merupakan gelombang…",
        opts: ["transversal elektromagnetik", "longitudinal mekanik", "transversal mekanik", "elektromagnetik", "longitudinal elektromagnetik"],
        key: 1,
        ex: "Bunyi butuh medium (mekanik) dan getarannya sejajar arah rambat (longitudinal)."
      },
      {
        q: "Bunyi tidak dapat merambat di ruang hampa karena…",
        opts: [
          "frekuensinya terlalu tinggi",
          "tidak ada medium untuk meneruskan getaran",
          "amplitudonya terlalu kecil",
          "gelombangnya berubah menjadi transversal",
          "cepat rambatnya menjadi terlalu besar"
        ],
        key: 1,
        ex: "Bunyi adalah gelombang mekanik — tanpa medium (partikel untuk bergetar), getaran tidak dapat diteruskan."
      },
      {
        q: "Syarat terjadinya bunyi adalah adanya…",
        opts: ["cahaya", "benda yang bergetar dan medium", "medan magnet", "ruang hampa", "arus listrik"],
        key: 1,
        ex: "Bunyi timbul dari benda yang bergetar dan memerlukan medium untuk merambat hingga didengar telinga."
      },
      {
        q: "Bagian gelombang bunyi yang terdiri dari partikel yang saling mendekat disebut…",
        opts: ["renggangan", "rapatan", "puncak", "lembah", "simpulan"],
        key: 1,
        ex: "Pada gelombang longitudinal bunyi, ada rapatan (partikel memadat) dan renggangan (partikel mengendur) yang merambat."
      },
      {
        q: "Pernyataan berikut yang salah tentang bunyi adalah…",
        opts: [
          "Bunyi merambat lebih cepat di zat padat",
          "Bunyi tidak dapat merambat di ruang hampa",
          "Bunyi merupakan gelombang longitudinal",
          "Bunyi dapat merambat di ruang hampa dengan frekuensi rendah",
          "Bunyi diproduksi oleh benda yang bergetar"
        ],
        key: 3,
        ex: "Pernyataan (D) salah: tanpa medium, bunyi tidak dapat merambat sama sekali — bukan hanya pada frekuensi tertentu."
      }
    ]
  },

  "bun-medium": {
    title: "Latihan: Medium Perambatan Bunyi",
    mount: "section#medium",
    questions: [
      {
        q: "Urutan cepat rambat bunyi dari yang paling besar adalah…",
        opts: [
          "gas — cair — padat",
          "padat — cair — gas",
          "cair — padat — gas",
          "gas — padat — cair",
          "cair — gas — padat"
        ],
        key: 1,
        ex: "Semakin rapat partikel medium, semakin cepat bunyi diteruskan: zat padat > zat cair > gas."
      },
      {
        q: "Cepat rambat bunyi di udara bersuhu 20 °C adalah sekitar…",
        opts: ["34,3 m/s", "150 m/s", "343 m/s", "1.480 m/s", "5.000 m/s"],
        key: 2,
        ex: "Di udara 20 °C: ± 343 m/s. Dalam air ± 1.480 m/s; dalam baja ± 5.000 m/s."
      },
      {
        q: "Bunyi merambat paling cepat di baja dibanding di udara karena…",
        opts: [
          "massa jenis baja lebih kecil",
          "suhu baja lebih tinggi",
          "partikel baja lebih rapat sehingga getaran lebih cepat diteruskan",
          "bunyi berubah menjadi transversal di baja",
          "baja bersifat magnetik"
        ],
        key: 2,
        ex: "Rapatnya partikel zat padat membuat energi getaran lebih cepat diteruskan dari partikel ke partikel."
      },
      {
        q: "Jika suhu udara naik, cepat rambat bunyi di udara akan…",
        opts: ["berkurang", "bertambah", "tetap", "menjadi nol", "berubah menjadi transversal"],
        key: 1,
        ex: "Suhu naik → partikel udara bergerak lebih cepat → bunyi merambat lebih cepat."
      },
      {
        q: "Astronot di luar angkasa berkomunikasi menggunakan radio karena…",
        opts: [
          "radio lebih murah",
          "bunyi tidak dapat merambat di ruang hampa sedangkan gelombang radio dapat",
          "bunyi terlalu bising di luar angkasa",
          "radio menghasilkan gelombang mekanik",
          "astronot tidak dapat berbicara"
        ],
        key: 1,
        ex: "Ruang hampa tidak memiliki medium untuk bunyi, tetapi gelombang radio (elektromagnetik) dapat merambat tanpa medium."
      }
    ]
  },

  "bun-pendengaran": {
    title: "Latihan: Rentang Pendengaran",
    mount: "section#pendengaran",
    questions: [
      {
        q: "Rentang frekuensi bunyi yang dapat didengar manusia adalah…",
        opts: ["0–20 Hz", "20 Hz – 20.000 Hz", "20.000–45.000 Hz", "di bawah 10 Hz", "di atas 50.000 Hz"],
        key: 1,
        ex: "Bunyi audiosonik: 20 Hz sampai 20 kHz. Di bawahnya infrasonik, di atasnya ultrasonik."
      },
      {
        q: "Bunyi dengan frekuensi di bawah 20 Hz disebut bunyi…",
        opts: ["audiosonik", "ultrasonik", "infrasonik", "supersonik", "subsonik"],
        key: 2,
        ex: "Infrasonik (< 20 Hz) tidak terdengar manusia, contoh: getaran gempa bumi."
      },
      {
        q: "Kelelawar memancarkan bunyi dengan frekuensi di atas 20 kHz. Bunyi tersebut termasuk…",
        opts: ["infrasonik", "audiosonik", "ultrasonik", "audiosonik rendah", "subsonik"],
        key: 2,
        ex: "Frekuensi > 20 kHz = ultrasonik; digunakan kelelawar untuk ekolokasi dan juga pada alat USG."
      },
      {
        q: "Beberapa anjing dapat mendengar bunyi hingga 45.000 Hz. Bagi manusia, bunyi 45.000 Hz termasuk…",
        opts: [
          "terdengar sebagai nada tinggi",
          "terdengar sebagai nada rendah",
          "tidak terdengar karena termasuk ultrasonik",
          "terdengar sebagai dengung",
          "terdengar hanya pada anak-anak"
        ],
        key: 2,
        ex: "Batas pendengaran manusia 20 kHz, jadi 45 kHz tidak terdengar oleh manusia (ultrasonik)."
      },
      {
        q: "Sebuah benda bergetar dengan frekuensi 10 Hz. Bagi telinga manusia, getaran ini…",
        opts: [
          "terdengar sebagai nada bass",
          "terdengar sebagai nada tinggi",
          "tidak terdengar karena infrasonik",
          "terdengar sangat keras",
          "terdengar hanya jika amplitudonya besar"
        ],
        key: 2,
        ex: "10 Hz < 20 Hz = infrasonik, tidak terdengar manusia berapapun amplitudonya (selama masih di bawah 20 Hz)."
      }
    ]
  },

  "bun-pitch": {
    title: "Latihan: Tinggi Nada & Kuat Bunyi",
    mount: "section#pitch",
    questions: [
      {
        q: "Tinggi rendahnya nada sebuah bunyi ditentukan oleh…",
        opts: ["amplitudo", "frekuensi", "panjang tali sumber", "warna sumber bunyi", "jenis telinga"],
        key: 1,
        ex: "Frekuensi besar → nada tinggi; frekuensi kecil → nada rendah."
      },
      {
        q: "Kuat lemahnya bunyi ditentukan oleh…",
        opts: ["frekuensi getaran", "amplitudo getaran", "periode cahaya", "jenis medium cahaya", "panjang gelombang cahaya"],
        key: 1,
        ex: "Amplitudo besar → intensitas besar → bunyi terdengar lebih kuat."
      },
      {
        q: "Dua gitar memainkan nada yang sama tetapi terdengar berbeda. Hal ini disebabkan oleh perbedaan…",
        opts: ["frekuensi", "amplitudo", "warna bunyi (timbre)", "periode", "cepat rambat"],
        key: 2,
        ex: "Warna bunyi (timbre) ditentukan bentuk gelombang/komposisi harmonik — inilah yang membedakan suara gitar dan piano dengan nada sama."
      },
      {
        q: "Senar gitar dipetik dengan amplitudo yang diperbesar. Bunyi yang dihasilkan menjadi…",
        opts: ["lebih tinggi nadanya", "lebih rendah nadanya", "lebih keras", "lebih pelan", "tidak berubah"],
        key: 2,
        ex: "Amplitudo memengaruhi kuat bunyi: makin besar amplitudo, makin keras bunyinya — nada tidak berubah."
      },
      {
        q: "Sebuah nada memiliki frekuensi 880 Hz dan nada lain 440 Hz. Nada 880 Hz terdengar…",
        opts: ["lebih rendah", "lebih tinggi", "lebih keras", "lebih pelan", "sama tingginya"],
        key: 1,
        ex: "Frekuensi dua kali lebih besar → terdengar satu oktaf lebih tinggi. Kuat bunyi ditentukan amplitudo, bukan frekuensi."
      }
    ]
  },

  "bun-resonansi": {
    title: "Latihan: Resonansi",
    mount: "section#resonansi",
    questions: [
      {
        q: "Resonansi terjadi ketika…",
        opts: [
          "dua benda bergetar dengan frekuensi berbeda",
          "benda bergetar besar karena menerima getaran yang frekuensinya sama dengan frekuensi alaminya",
          "gelombang memantul di dinding",
          "bunyi berpindah medium",
          "dua gelombang saling melemahkan"
        ],
        key: 1,
        ex: "Resonansi: getaran makin besar karena frekuensi getaran luar sama dengan frekuensi alam benda."
      },
      {
        q: "Garpu tala A dipukul, lalu garpu tala B yang frekuensinya sama ikut berbunyi. Peristiwa ini membuktikan terjadinya…",
        opts: ["interferensi", "resonansi", "difraksi", "efek Doppler", "pembiasan"],
        key: 1,
        ex: "Getaran garpu tala A diteruskan melalui udara; garpu B beresonansi karena frekuensi alamnya sama."
      },
      {
        q: "Kolom udara sebuah alat musik tiup diperpanjang. Frekuensi alam kolom udara tersebut akan…",
        opts: ["bertambah", "berkurang", "tetap", "menjadi nol", "berubah menjadi ultrasonik"],
        key: 1,
        ex: "Kolom makin panjang → frekuensi alam makin kecil → nada yang dihasilkan makin rendah."
      },
      {
        q: "Syarat utama terjadinya resonansi adalah…",
        opts: [
          "amplitudo kedua benda sama besar",
          "frekuensi getaran yang datang sama dengan frekuensi alam benda",
          "kedua benda terbuat dari bahan sama",
          "kedua benda berada di ruang hampa",
          "getaran terjadi pada frekuensi ultrasonik"
        ],
        key: 1,
        ex: "Kunci resonansi adalah kesamaan frekuensi — bukan bahan, ukuran, atau amplitudo."
      },
      {
        q: "Berikut yang merupakan contoh peristiwa resonansi adalah…",
        opts: [
          "Gema bunyi di ngarai",
          "Jembatan ikut bergetar hebat saat dilangkahi barisan dengan irama yang sama",
          "Pelangi setelah hujan",
          "Bunyi membelok saat masuk ruangan",
          "Gelombang menyebar di kolam"
        ],
        key: 1,
        ex: "Getaran periodik yang frekuensinya sama dengan frekuensi alam jembatan membuat jembatan ikut bergetar besar — contoh resonansi klasik."
      }
    ]
  },

  "bun-doppler": {
    title: "Latihan: Efek Doppler",
    mount: "section#doppler",
    questions: [
      {
        q: "Frekuensi bunyi yang didengar pengamat akan lebih besar dari frekuensi sumber apabila…",
        opts: [
          "sumber dan pengamat saling menjauh",
          "sumber dan pengamat saling mendekat",
          "keduanya sama-sama diam",
          "sumber berhenti bergetar",
          "medium diganti ruang hampa"
        ],
        key: 1,
        ex: "Saling mendekat → gelombang diterima memadat → frekuensi terdengar lebih tinggi (f' > f)."
      },
      {
        q: "Sirine ambulans yang menjauh terdengar semakin rendah nadanya karena…",
        opts: [
          "amplitudo sirine berkurang",
          "frekuensi yang diterima pendengar berkurang (efek Doppler)",
          "kecepatan bunyi berkurang",
          "nada asli sirine berubah",
          "taraf intensitas naik"
        ],
        key: 1,
        ex: "Sumber menjauh → gelombang yang diterima melar → frekuensi terdengar lebih rendah. Cepat rambat bunyi tetap 343 m/s."
      },
      {
        q: "Rumus efek Doppler yang benar adalah…",
        opts: [
          "f' = ((v ± v_p) / (v ∓ v_s)) · f",
          "f' = v · λ",
          "f' = 1 / T",
          "f' = 10 log (I / I₀)",
          "f' = v / 2L"
        ],
        key: 0,
        ex: "f' = ((v ± v_p) / (v ∓ v_s)) · f — tanda + pada pembilang untuk mendekat, − pada penyebut untuk sumber mendekat (dan sebaliknya untuk menjauh)."
      },
      {
        q: "Frekuensi sirine sebenarnya tidak berubah, tetapi terdengar berubah saat ambulans bergerak. Ini karena…",
        opts: [
          "sumber bunyi berubah getarannya",
          "pergeseran frekuensi akibat gerak relatif sumber dan pendengar",
          "udara di sekitar ambulans memanas",
          "pengamat kehilangan pendengaran",
          "taraf intensitas melebihi 120 dB"
        ],
        key: 1,
        ex: "Yang berubah adalah frekuensi yang diterima pengamat, bukan frekuensi asli sumber — itulah inti efek Doppler."
      },
      {
        q: "Efek Doppler TIDAK terjadi apabila…",
        opts: [
          "sumber bergerak mendekati pengamat diam",
          "pengamat bergerak mendekati sumber diam",
          "sumber dan pengamat sama-sama diam",
          "sumber dan pengamat saling menjauh",
          "sumber bergerak dan pengamat mengejar"
        ],
        key: 2,
        ex: "Tanpa gerak relatif keduanya, frekuensi yang diterima = frekuensi sumber, sehingga efek Doppler tidak terjadi."
      }
    ]
  },

  "phet-check": {
    title: "Cek Pemahaman Simulasi PhET",
    mount: "section#phet",
    questions: [
      {
        q: "Pada simulasi Wave Interference, pola terang-gelang yang terbentuk setelah gelombang melewati dua celah disebabkan oleh…",
        opts: ["pemantulan", "pembiasan", "interferensi", "resonansi", "dispersi"],
        key: 2,
        ex: "Dua gelombang dari dua celah bertemu dan saling memperkuat (terang) atau melemahkan (gelang) — itulah interferensi."
      },
      {
        q: "Pada simulasi Sound Waves, jika frekuensi sumber dinaikkan, nada yang dihasilkan menjadi…",
        opts: ["lebih rendah", "lebih tinggi", "lebih keras", "lebih pelan", "hilang"],
        key: 1,
        ex: "Frekuensi menentukan tinggi nada: makin besar f, makin tinggi nadanya. Kuat bunyi ditentukan amplitudo."
      },
      {
        q: "Pada simulasi Wave on a String mode manual, menggetarkan ujung tali sekali akan menghasilkan…",
        opts: [
          "gelombang berdiri",
          "sebuah pulsa yang merambat sepanjang tali",
          "rapatan dan renggangan",
          "gelombang elektromagnetik",
          "bunyi yang terdengar"
        ],
        key: 1,
        ex: "Satu goyangan menghasilkan satu pulsa gelombang yang merambat dan memantul di ujung tali."
      }
    ]
  },

  "exp3d-eval": {
    title: "Evaluasi Eksperimen Virtual 3D",
    questions: [
      {
        q: "Pada eksperimen tali (gelombang transversal), tangan karakter bergerak naik-turun sedangkan gelombang merambat menyusuri tali. Hal ini menunjukkan bahwa pada gelombang transversal…",
        opts: [
          "arah getar sejajar arah rambat",
          "arah getar tegak lurus arah rambat",
          "medium ikut berpindah ke ujung tali",
          "energi tidak ikut merambat",
          "getarannya sejajar dengan tali"
        ],
        key: 1,
        ex: "Tangan bergetar naik-turun (tegak lurus tali) sedangkan gelombang merambat menyusuri tali — ciri gelombang transversal."
      },
      {
        q: "Saat karakter mendorong ujung pegas, terlihat bagian pegas memadat dan mengendur yang merambat. Bagian memadat disebut…",
        opts: ["puncak", "lembah", "rapatan", "renggangan", "simpulan"],
        key: 2,
        ex: "Pada gelombang longitudinal, partikel yang memadat disebut rapatan dan yang mengendur disebut renggangan — keduanya merambat sejajar arah dorongan."
      },
      {
        q: "Garpu tala dipukul lebih kuat sehingga getarannya lebih besar. Bunyi yang terdengar menjadi…",
        opts: [
          "lebih tinggi nadanya",
          "lebih rendah nadanya",
          "lebih keras",
          "lebih pelan",
          "berubah jadi infrasonik"
        ],
        key: 2,
        ex: "Kekuatan pukulan memperbesar amplitudo getaran → intensitas naik → bunyi lebih keras. Nada tetap ditentukan frekuensi garpu tala."
      },
      {
        q: "Pada eksperimen speaker, ketika frekuensi dinaikkan, jarak antar lingkaran gelombang yang memancar semakin… dan nadanya semakin…",
        opts: ["rapat — tinggi", "rapat — rendah", "renggang — tinggi", "renggang — rendah", "rapat — pelan"],
        key: 0,
        ex: "λ = v/f: f naik → λ mengecil (gelombang makin rapat) dan nada makin tinggi."
      },
      {
        q: "Pada eksperimen pemantulan, cincin gelombang berwarna hijau yang kembali dari arah dinding menunjukkan…",
        opts: [
          "gelombang yang diserap dinding",
          "gelombang pantulan (gema)",
          "gelombang dari sumber lain",
          "gelombang yang berhenti di dinding",
          "gelombang interferensi destruktif"
        ],
        key: 1,
        ex: "Bunyi memantul di dinding dan kembali — cincin hijau merepresentasikan gelombang pantulan yang kita dengar sebagai gema."
      }
    ]
  }
};
