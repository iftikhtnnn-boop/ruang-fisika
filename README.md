# Ruang Fisika

Personal learning hub fisika oleh **Iftikhatun Nikmah, S.Pd.** — materi Gelombang & Bunyi,
simulasi interaktif, simulasi PhET, video pembelajaran, dan asisten tanya jawab
**Prof. Nikki AI**.

Situs statis (HTML + CSS + vanilla JS) yang berjalan tanpa build step, dengan
**Supabase (PostgreSQL)** sebagai backend CMS admin.

---

## Fitur

- **Beranda & profil** — personal branding, maskot Prof. Nikki, statistik mengajar.
- **Modul materi** — Gelombang dan Bunyi, lengkap dengan rumus, contoh soal, dan kuis.
- **Laboratorium virtual** — simulasi gelombang (Canvas 60 FPS) dan generator nada (Web Audio API).
- **Simulasi PhET** — Wave Interference, Sound Waves, Wave on a String (modal lazy-load).
- **Video pembelajaran** — 6 video pilihan, diputar dalam modal YouTube.
- **Prof. Nikki AI** — tanya jawab materi berbasis aturan, berjalan lokal di browser.
- **CMS admin** — login Supabase Auth, CRUD materi, dan kotak masuk pesan kontak.
- **Responsif** — diuji dari 375 px hingga 1920 px.

---

## Menjalankan secara lokal

Karena memakai `fetch`/modul, buka lewat server statis (bukan `file://`).

```powershell
# dari folder proyek
python -m http.server 8080
# atau
npx serve .
```

Lalu buka <http://127.0.0.1:8080/>.

### Mode demo (tanpa Supabase)

Selama `assets/js/supabase-config.js` masih kosong, situs berjalan dalam
**mode demo lokal**:

- Login: `admin@fisikanikmah.id` / `fisika2026`
- Data materi & pesan disimpan di `localStorage` browser.

---

## Menghubungkan Supabase

Ikuti panduan lengkap di **[`supabase/README.md`](supabase/README.md)**:

1. Buat project Supabase.
2. Jalankan [`supabase/schema.sql`](supabase/schema.sql) di SQL Editor.
3. Buat user admin di **Authentication → Users**.
4. Isi `url` dan `anonKey` di [`assets/js/supabase-config.js`](assets/js/supabase-config.js).

Setelah terhubung, dashboard admin menampilkan badge **Supabase** dan seluruh
data tersimpan di PostgreSQL.

---

## Struktur proyek

```
.
├── index.html                 # Beranda
├── profil.html                # Profil pengajar
├── materi.html                # Katalog + video pembelajaran
├── laboratorium.html          # Lab simulasi + PhET
├── kontak.html                # Formulir kontak (→ Supabase messages)
├── 404.html
├── materi/
│   ├── gelombang.html
│   └── bunyi.html
├── admin/
│   ├── login.html             # Login Supabase Auth
│   └── dashboard.html         # CMS: materi & pesan
├── assets/
│   ├── css/                   # base, home, pages, article, lab, admin, bright
│   ├── img/                   # maskot & portrait SVG
│   └── js/
│       ├── main.js            # UI global, ikon, form kontak
│       ├── wave.js            # simulasi gelombang
│       ├── sound.js           # generator nada
│       ├── media.js           # modal PhET & YouTube
│       ├── ai.js              # Prof. Nikki AI
│       ├── supabase-config.js # kredensial Supabase
│       ├── db.js              # lapisan data (Supabase / demo)
│       ├── admin.js           # UI admin
│       └── vendor/supabase.js # supabase-js v2
└── supabase/
    ├── schema.sql             # DDL + RLS + seed
    └── README.md              # panduan setup
```

---

## Teknologi

| Bagian | Teknologi |
| :--- | :--- |
| Frontend | HTML5, CSS3 (custom properties), vanilla JavaScript |
| Simulasi | Canvas API, Web Audio API |
| Media | PhET Interactive Simulations, YouTube embed |
| Backend | Supabase (PostgreSQL + PostgREST + Auth) |
| Keamanan | Row Level Security, JWT sesi Supabase |

---

## Lisensi & kredit

- Simulasi PhET © University of Colorado Boulder — [CC BY 4.0](https://phet.colorado.edu/en/licensing).
- Video pembelajaran adalah konten pihak ketiga di YouTube; hak cipta milik masing-masing pembuat.
