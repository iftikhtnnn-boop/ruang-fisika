# Setup Supabase — Ruang Fisika

Panduan ini mengubah situs dari **mode demo lokal** (localStorage) menjadi
CMS sungguhan dengan **PostgreSQL Supabase**.

Perkiraan waktu: 10–15 menit.

---

## 1. Buat project Supabase

1. Buka <https://supabase.com> lalu daftar/masuk.
2. Klik **New project**.
3. Isi:
   - **Name:** `ruang-fisika`
   - **Database Password:** buat kata sandi kuat (simpan di tempat aman — ini password database, bukan password login admin).
   - **Region:** pilih terdekat, misalnya **Southeast Asia (Singapore)**.
4. Klik **Create new project** dan tunggu ±2 menit sampai provisioning selesai.

---

## 2. Jalankan skema database

1. Di sidebar project, buka **SQL Editor** → **New query**.
2. Buka file [`schema.sql`](./schema.sql) di repo ini, salin **seluruh isinya**.
3. Tempel ke editor, lalu klik **Run** (atau `Ctrl + Enter`).
4. Pastikan muncul `Success. No rows returned` (atau pesan sukses serupa).

Skrip ini akan membuat:

| Objek | Keterangan |
| :--- | :--- |
| `public.lessons` | Tabel materi + trigger `updated_at` |
| `public.messages` | Tabel pesan formulir kontak |
| Policy RLS | Pengunjung hanya baca materi `published`, admin bebas CRUD |
| Data awal | 5 contoh materi |

---

## 3. Buat akun admin

1. Buka **Authentication** → **Users** → **Add user** → **Create new user**.
2. Isi email dan kata sandi admin, misalnya:
   - Email: `admin@fisikanikmah.id`
   - Password: pilih kata sandi kuat
3. **Penting:** aktifkan opsi **Auto Confirm User** agar tidak perlu verifikasi email.
   (Atau klik email konfirmasi yang dikirim Supabase.)
4. Klik **Create user**.

> Akun ini yang dipakai untuk login di `admin/login.html`. Tidak ada tabel
> admin terpisah — Supabase Auth mengelola pengguna dan kata sandinya.

---

## 4. Ambil kredensial API

1. Buka **Project Settings** (ikon gerigi) → **API**.
2. Salin dua nilai:
   - **Project URL** — bentuknya `https://xxxxxxxxxxxx.supabase.co`
   - **anon public** — kunci panjang berawalan `eyJ...`

> ⚠️ Gunakan **anon public key**, jangan pernah `service_role` di frontend.
> Anon key aman dipublikasikan selama RLS aktif (sudah diatur di `schema.sql`).

---

## 5. Hubungkan situs

Edit [`assets/js/supabase-config.js`](../assets/js/supabase-config.js):

```js
window.RF_SUPABASE = {
  url: "https://xxxxxxxxxxxx.supabase.co",
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...."
};
```

Simpan file, lalu buka ulang situs (hard refresh: `Ctrl + F5`).

Indikator berhasil:

- Login admin menampilkan kotak **“Terhubung ke Supabase”**.
- Dashboard menampilkan badge hijau **Supabase** di topbar.
- Materi & pesan yang Anda ubah tersimpan di database, bukan di browser.

---

## 6. Uji cepat

1. Buka `admin/login.html`, masuk dengan akun dari langkah 3.
2. Tambah satu materi → cek **Table Editor → lessons** di Supabase, baris baru harus muncul.
3. Buka `kontak.html`, kirim pesan → cek **Table Editor → messages**.
4. Logout, lalu login kembali — data harus tetap ada (berbeda dengan mode demo).

---

## 7. Catatan keamanan & produksi

- **RLS wajib aktif.** Jangan menonaktifkannya; tanpa RLS, anon key bisa membaca semua data.
- **Satu akun = satu admin.** Setiap pengguna yang ada di Supabase Auth otomatis punya akses penuh ke `lessons` dan `messages`. Jangan buat akun untuk orang yang tidak dipercaya.
- **Email konfirmasi.** Untuk pengalaman login langsung, matikan *Confirm email* di
  **Authentication → Providers → Email** (opsional, hanya jika situs internal).
- **Rate limit.** Supabase membatasi jumlah permintaan; formulir kontak sudah dibatasi panjang input di RLS.
- **Backup.** Gunakan **Database → Backups** di dashboard Supabase secara berkala.

---

## 8. Troubleshooting

| Gejala | Penyebab & solusi |
| :--- | :--- |
| `Tabel database belum dibuat` | `schema.sql` belum dijalankan. Ulangi langkah 2. |
| `Kunci Supabase tidak valid` | `anonKey` salah atau terpotong. Salin ulang dari Project Settings → API. |
| `Email atau kata sandi tidak cocok` | Akun belum dibuat di Authentication → Users, atau salah kata sandi. |
| `Email admin belum dikonfirmasi` | Aktifkan **Auto Confirm User** saat membuat akun, atau konfirmasi lewat email. |
| Dashboard kosong / error RLS | Pastikan Anda login (authenticated). Pengunjung anonim hanya bisa membaca materi `published`. |
| Data lama di browser tidak muncul | Data mode demo (localStorage) tidak otomatis dipindahkan. Salin manual lewat dashboard Supabase atau tambah ulang. |

---

## 9. Struktur kode terkait

```
assets/js/supabase-config.js   ← isi URL & anon key di sini
assets/js/vendor/supabase.js   ← library supabase-js v2 (lokal, tanpa CDN)
assets/js/db.js                ← lapisan data: auth, lessons, messages
assets/js/admin.js             ← UI login & dashboard
supabase/schema.sql            ← DDL + RLS + seed
```

`db.js` memilih mode secara otomatis:

- Jika `url` & `anonKey` valid dan library tersedia → **Supabase**.
- Jika tidak → **demo lokal** (localStorage) agar situs tetap bisa dicoba.
