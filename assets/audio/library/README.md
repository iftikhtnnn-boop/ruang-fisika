# Sound Library - aset audio

Folder ini berisi file audio nyata yang diputar oleh halaman **Sound Studio**
(`sound-studio.html`). Semua file dibuat khusus untuk media pembelajaran
Ruang Fisika oleh `tools/generate-audio.ps1` (sintesis deterministik, bukan
rekaman lapangan).

## Daftar file

| File | Suara | Kategori |
| --- | --- | --- |
| `hujan.wav` | Hujan | Alam |
| `ombak.wav` | Ombak Laut | Alam |
| `angin.wav` | Angin | Alam |
| `petir.wav` | Petir | Alam |
| `kicau-burung.wav` | Kicau Burung | Alam |
| `ayam.wav` | Ayam Berkokok | Alam |
| `kucing.wav` | Kucing Mengeong | Alam |
| `anjing.wav` | Anjing Menggonggong | Alam |
| `jangkrik.wav` | Jangkrik | Alam |
| `katak.wav` | Katak | Alam |
| `bel-sekolah.wav` | Bel Sekolah | Lingkungan |
| `kendaraan.wav` | Kendaraan Lewat | Lingkungan |
| `tepuk-tangan.wav` | Tepuk Tangan | Lingkungan |
| `percakapan.wav` | Percakapan | Lingkungan |
| `siulan.wav` | Siulan | Lingkungan |
| `gitar.wav` | Gitar | Musik |
| `piano.wav` | Piano | Musik |

Spesifikasi: WAV mono, PCM 16-bit, 22.050 Hz.

## Cara menambah suara baru

1. Simpan file audio (WAV/MP3/OGG) di folder ini.
2. Daftarkan entri barunya di array `LIBRARY` pada `assets/js/sound-studio.js`:
   ```js
   { id: "nama-unik", name: "Nama Suara", cat: "alam", file: "nama-file.wav", dur: 4.2, desc: "Deskripsi singkat." }
   ```
3. Isi `dur` dengan durasi file dalam detik dan tambahkan ilustrasi SVG di
   `LIB_ICONS` bila diinginkan (opsional, kartu tetap tampil tanpa ikon khusus).
4. Muat ulang halaman; kartu baru otomatis muncul dan dapat diputar,
   dianalisis, dan dibandingkan.

Jika file tidak ditemukan, kartu tetap tampil tetapi pemutaran menampilkan
pesan kesalahan yang jelas - tidak ada tombol palsu.

## Regenerasi aset sintetis

```powershell
powershell -ExecutionPolicy Bypass -File tools\generate-audio.ps1
```

Skrip memakai seed acak tetap sehingga hasilnya sama setiap kali dijalankan
(di komputer Windows dengan .NET Framework).
