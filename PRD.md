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
  4. Menyediakan sistem Content Management System (CMS) mandiri berbasis database MySQL agar pemilik web dapat menambah, mengedit, atau menghapus materi secara mandiri di kemudian hari.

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
| **Backend & API** | **Next.js API Routes / Node.js (Express)** | API modular terpadu dengan arsitektur frontend, memudahkan *maintenance* satu repositori (*monorepo*). |
| **Database** | **MySQL (v8.0+)** | Relational Database yang andal, terstruktur, dan cocok untuk relasi tabel materi, topik, serta autentikasi admin. |
| **ORM / Query Tool** | **Prisma ORM** | Memastikan kueri basis data bersifat *type-safe*, migrasi otomatis skema, dan mudah dihubungkan dengan MySQL. |
| **Otentikasi Admin** | **NextAuth.js / JWT Auth** | Proteksi keamanan halaman dashboard admin/CMS. |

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

## 5. Perancangan Skema Database (MySQL)

```sql
-- 1. Tabel Administrator / Guru
CREATE TABLE admins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    bio TEXT,
    avatar_url VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Tabel Kategori Materi Fisika
CREATE TABLE categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(120) UNIQUE NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Tabel Materi / Topik Fisika
CREATE TABLE lessons (
    id INT AUTO_INCREMENT PRIMARY KEY,
    category_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    slug VARCHAR(220) UNIQUE NOT NULL,
    summary TEXT,
    content_body LONGTEXT NOT NULL,
    featured_image VARCHAR(255),
    has_simulation BOOLEAN DEFAULT FALSE,
    simulation_config JSON NULL, -- Menyimpan konfigurasi tipe simulasi (wave, sound, custom)
    is_published BOOLEAN DEFAULT FALSE,
    view_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);

-- 4. Tabel Pesan Masuk / Feedback
CREATE TABLE contact_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sender_name VARCHAR(100) NOT NULL,
    sender_email VARCHAR(100) NOT NULL,
    subject VARCHAR(150),
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

## 6. Desain Antarmuka (UI/UX Requirements)

- **Tema Warna Utama:**
  - *Primary:* Deep Cosmic Blue (`#0F172A`) – mencerminkan kedalaman sains fisika dan profesionalitas.
  - *Secondary / Accent:* Electric Cyan (`#06B6D4`) & Neon Emerald (`#10B981`) – mencerminkan energi, frekuensi, dan gelombang.
  - *Background:* Soft Slate White (`#F8FAFC`) – memastikan kenyamanan membaca materi teks panjang.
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
   - Akses API admin diproteksi oleh token JWT/sesi terenkripsi.
   - Password disimpan menggunakan hashing aman (*bcrypt* / *argon2*).
   - Validasi input form untuk mencegah serangan SQL Injection dan XSS.
4. **Kemudahan Pengelolaan:** Form tambah materi CMS mudah digunakan oleh guru tanpa memerlukan keahlian coding sama sekali.

---

## 8. Roadmap Pengembangan

```
[Tahap 1] Setup Fondasi & Profil Guru
  ├── Inisialisasi Next.js, Tailwind CSS, & koneksi MySQL via Prisma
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