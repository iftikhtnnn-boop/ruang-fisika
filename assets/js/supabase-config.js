/* ==========================================================================
   Ruang Fisika — konfigurasi Supabase
   --------------------------------------------------------------------------
   Isi dua nilai di bawah dengan kredensial project Supabase Anda:
   Dashboard Supabase → Project Settings → API
     • Project URL  : https://xxxxxxxxxxxx.supabase.co
     • anon public  : eyJhbGciOi... (kunci publik, aman dipakai di browser)

   Selama kedua nilai masih kosong, situs otomatis berjalan dalam
   "mode demo lokal" memakai localStorage (agar tetap bisa dicoba).
   ========================================================================== */
window.RF_SUPABASE = {
  url: "",
  anonKey: ""
};
