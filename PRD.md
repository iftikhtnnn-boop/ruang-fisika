# Product Requirement Document (PRD)
## Personal Profile & Interactive Physics Learning Hub

---

## 1. Executive Summary & Objective

- **Nama Produk:** Personal Website & Interactive Physics Education Platform
- **Pemilik Platform:** Iftikhatun Nikmah, S.Pd. (Guru Fisika)
- **Tujuan Proyek:**
  1. Membangun representasi profesional dan personal branding Iftikhatun Nikmah sebagai guru fisika modern, inovatif, dan interaktif.
  2. Menyediakan sarana pembelajaran fisika berbasis web yang menyenangkan dengan visualisasi karakter fisika yang menarik.
  3. Menyajikan materi pembelajaran komprehensif, dimulai dari bab **Gelombang dan Bunyi**, lengkap dengan **simulasi virtual interaktif**.
  4. Menyediakan sistem Content Management System (CMS) mandiri berbasis database **PostgreSQL (Supabase)** agar pemilik web dapat menambah, mengedit, atau menghapus materi secara mandiri di kemudian hari.

---

## 2. Target Audience & Personas

1. **Siswa SMP/SMA:** Membutuhkan materi fisika yang tidak membosankan, mudah dipahami, serta dilengkapi visualisasi/simulasi interaktif untuk memahami konsep abstrak.
2. **Rekan Pendidik / Akademisi:** Melihat portofolio pengajaran, inovasi media ajar, dan metode pedagogi digital.
3. **Wali Murid & Institusi Pendidikan:** Menilai kredibilitas, kompetensi, dan dedikasi pengajar di bidang sains fisika.

---

## 3. Tech Stack Architecture

| Layer | Teknologi yang Dipilih | Alasan Pemilihan |
| :--- | :--- | :--- |
| **Frontend Framework** | **Next.js (React) + TypeScript** | Standar industri terbaik untuk performa cepat, SEO-friendly (SSR/SSG), serta fleksibel dalam menangani state simulasi interaktif. |
| **Styling** | **Tailwind CSS + Lucide Icons** | Desain modern, responsive di perangkat seluler/tablet/desktop, dan cepat dalam proses *prototyping*. |
| **Simulasi Virtual** | **HTML5 Canvas API / Web Audio API** | Render animasi gelombang $60\text{ FPS}$ yang ringan tanpa membebani browser, serta kemampuan memutar frekuensi nada bunyi secara nyata. |
| **Backend & API** | **Supabase (PostgreSQL + PostgREST)** | Backend terkelola: REST API otomatis dari tabel Postgres, tanpa server sendiri, plus Row Level Security untuk membatasi akses. |
| **Database** | **PostgreSQL (Supabase)** | Relational database terkelola, andal, dan mendukung relasi tabel materi, pesan, serta otentikasi admin. |
| **ORM / Query Tool** | **supabase-js v2 (client resmi)** | Akses data langsung dari browser dengan API yang ringkas, tanpa langkah build, dan aman berkat anon key + RLS. |
| **Otentikasi Admin** | **Supabase Auth (email & password)** | Sesi JWT dikelola otomatis oleh Supabase, menggantikan autentikasi manual di sisi klien. |

---

## 4. Fitur & Kebutuhan Fungsional

### 4.1. Halaman Profil (Personal Branding)
1. **Hero Section:**
   - Headline pengajar: "Iftikhatun Nikmah - Menjelajahi Alam Semesta Lewat Keindahan Fisika".
   - Maskot Karakter Fisika yang ramah, interaktif, dan modern (menggambarkan ilmuwan/karakter kartun fisika ceria dengan atribut laboratorium/partikel).
   - Tombol Call-to-Action (CTA): *"Mulai Belajar"* dan *"Kenali Saya Lebih Dekat"*.
2. **Biografi & Visi Mengajar:**
   - Riwayat pendidikan, pengalaman mengajar, dan filosofi pengajaran yang berpusat pada pemahaman konsep kontekstual.
3. **Statistik / Pencapaian:**
   - Jumlah materi terbit, modul ajar, serta testimoni atau kegiatan pembelajaran.
4. **Kontak & Media Sosial:**
   - Formulir pesan cepat, tautan ke LinkedIn, YouTube/Instagram edukasi, dan email.

### 4.2. Visual & Karakter Fisika (Physics Mascot)
- **Desain Karakter:** Diberi nama maskot (misal: *"Prof. Nikki"* atau *"Quarky"*).
- **Peran Karakter:**
  - Muncul di halaman beranda sebagai pemandu selamat datang.
  - Tampil di setiap modul materi untuk memberikan *trivia*, tips rumus cepat, atau peringatan konsep esensial (*concept alert*).
  - Dilengkapi dialog interaktif atau animasi mikro saat kursor diarahkan (*hover/click*).

### 4.3. Modul Pembelajaran: Gelombang & Bunyi (Step Awal)
1. **Sub-Bab Gelombang:**
   - Definisi dan klasifikasi gelombang (Mekanik vs Elektromagnetik, Transversal vs Longitudinal).
   - Besaran fisis gelombang: Amplitudo ($A$), Frekuensi ($f$), Periode ($T$), Panjang Gelombang ($\lambda$), dan Cepat Rambat ($v$).
   - Formulasi matematis: $v = \lambda \cdot f$.
   - Gejala gelombang: Pemantulan, pembiasan, difraksi, dan interferensi.
2. **Sub-Bab Bunyi:**
   - Sifat gelombang bunyi (medium transmisi, desibel, dan rentang pendengaran: Infrasonik, Audiosonik, Ultrasonik).
   - Tinggi nada dan kuat bunyi (korelasi frekuensi terhadap *pitch* dan amplitudo terhadap kenyaringan).
   - Fenomena resonansi dan Efek Doppler ($f_p = \frac{v \pm v_p}{v \mp v_s} f_s$).

### 4.4. Laboratorium Simulasi Virtual Interaktif
1. **Simulasi Gelombang Harmonik (Canvas):**
   - Slider pengatur dinamis:
     - **Amplitudo ($A$):** Mengatur tinggi simpangan gelombang.
     - **Frekuensi ($f$):** Mengatur rapat renggang getaran per detik.
     - **Kecepatan Gelombang ($v$):** Mengatur laju perambatan.
   - Indikator real-time: Nilai panjang gelombang ($\lambda$) terhitung otomatis.
   - Tombol kontrol: Play, Pause, dan Reset.
2. **Simulasi Generator Bunyi & Nada (Web Audio API):**
   - Slider frekuensi audio ($20\text{ Hz} - 2000\text{ Hz}$).
   - Audio sintetis yang langsung mengeluarkan bunyi sesuai frekuensi yang dipilih siswa untuk membuktikan korelasi frekuensi tinggi = nada tinggi.
   - Visualisator osiloskop gelombang bunyi langsung (*audio frequency wave visualizer*).

### 4.5. Content Management System (CMS) Mandiri
1. **Autentikasi Pengajar:**
   - Halaman login terproteksi (`/admin/login`).
2. **Dashboard Manajemen Materi:**
   - **Tabel Daftar Materi:** Menampilkan seluruh materi, status publikasi (*Draft* / *Published*), dan tanggal dibuat.
   - **Editor Konten (WYSIWYG / Markdown Editor):**
     - Input judul, kategori (Gelombang, Mekanika, Termodinamika, dll.), dan ringkasan.
     - Penulisan materi lengkap mendukung teks terformat, penulisan rumus fisika (LaTeX/KaTeX), dan unggah gambar ilustrasi.
     - Opsi mengaktifkan atau menyematkan simulasi virtual.
   - **Operasi CRUD:** Tambah materi baru (*Create*), Lihat materi (*Read*), Perbarui isi (*Update*), dan Hapus materi (*Delete*).

---

## 5. Perancangan Skema Database (PostgreSQL / Supabase)

Skema lengkap beserta kebijakan keamanan tersedia di **`supabase/schema.sql`**. Ringkasannya:

```sql
-- Tabel materi
create table public.lessons (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  slug        text not null unique,
  category    text not null,
  summary     text not null default '',
  content     text not null default '',
  status      text not null default 'draft'
              check (status in ('draft','published','scheduled')),
  simulation  boolean not null default false,
  views       integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Tabel pesan formulir kontak
create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  email      text not null,
  subject    text not null default '',
  message    text not null,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);
```

**Keamanan (Row Level Security):**

| Tabel | anon (pengunjung) | authenticated (admin) |
| :--- | :--- | :--- |
| `lessons` | `SELECT` hanya status `published` | `SELECT`, `INSERT`, `UPDATE`, `DELETE` penuh |
| `messages` | `INSERT` (kirim formulir) | `SELECT`, `UPDATE`, `DELETE` penuh |

Akun admin **tidak** disimpan di tabel aplikasi, melainkan dikelola oleh **Supabase Auth** (`auth.users`). Dengan demikian kata sandi di-hash dan sesi ditandatangani oleh Supabase, bukan oleh kode klien.

> Catatan: folder `supabase/` berisi `schema.sql` (DDL + RLS + data awal) dan `README.md` (panduan setup).

---

## 6. Desain Antarmuka (UI/UX Requirements)

- **Tema Warna Utama:**
  - *Primary:* Gradient biru–violet (`#0EA5E9` → `#2563EB` → `#7C3AED`) – segar, modern, dan ramah untuk pembelajaran.
  - *Accent:* Coral (`#FF7A59`) & Sunny Yellow (`#FBBF24`) – menghadirkan energi dan keceriaan.
  - *Background:* Warm Cream (`#FFFAF2`) dengan kartu putih – nyaman untuk membaca materi panjang.
- **Tipografi:**
  - Headings: *Poppins* atau *Plus Jakarta Sans* (modern, tegas, ramah).
  - Body Text: *Inter* (tingkat keterbacaan tinggi di layar kecil).
  - Rumus Sains: *KaTeX* atau font Monospace untuk formula matematis.
- **Tata Letak & Navigasi:**
  - Header tetap (*Sticky Navbar*): Home, Profil, Modul Materi, Laboratorium Simulasi, Hubungi Kami.
  - Sidebar dinamis pada halaman materi: Memudahkan navigasi antar sub-topik (misal: dari Karakteristik Gelombang langsung ke Efek Doppler).

---

## 7. Kriteria Penerimaan & Non-Functional Requirements

1. **Responsivitas:** Tampilan dan simulasi harus berjalan lancar pada perangkat mobile ($375\text{px}$ ke atas) hingga layar monitor desktop ($1920\text{px}$).
2. **Kinerja Animasi:** Simulasi gelombang berjalan stabil minimal pada kecepatan $45-60\text{ FPS}$ tanpa konsumsi memori berlebih.
3. **Keamanan:**
   - Akses data admin diproteksi oleh **Supabase Auth** (JWT) dan **Row Level Security** di PostgreSQL.
   - Kata sandi di-hash oleh Supabase Auth; aplikasi tidak pernah menyimpannya sendiri.
   - Kueri data melewati PostgREST (parameterized), sehingga bebas SQL Injection; input pengguna di-escape sebelum dirender untuk mencegah XSS.
4. **Kemudahan Pengelolaan:** Form tambah materi CMS mudah digunakan oleh guru tanpa memerlukan keahlian coding sama sekali.

---

## 8. Roadmap Pengembangan

```
[Tahap 1] Setup Fondasi & Profil Guru
  ├── Setup project Supabase, jalankan schema.sql, & hubungkan supabase-js
  ├── Pembuatan UI Halaman Home & Profil Ibu Iftikhatun Nikmah
  └── Integrasi aset Karakter Fisika interaktif

[Tahap 2] Modul Materi & Laboratorium Interaktif
  ├── Pembuatan halaman bacaan materi Gelombang & Bunyi
  ├── Pengembangan komponen Canvas: Simulasi Gelombang Harmonik
  └── Pengembangan modul Web Audio API: Simulasi Nada Bunyi & Frekuensi

[Tahap 3] Admin CMS & Manajemen Konten
  ├── Pembuatan otentikasi login admin
  ├── Dashboard CRUD untuk menambah, mengedit, & menghapus materi
  └── Fitur pratinjau (preview) materi sebelum diterbitkan

[Tahap 4] Pengujian & Deployment
  ├── Uji coba responsivitas dan kestabilan simulasi di smartphone
  └── Peluncuran ke server hosting/domain pribadi
```