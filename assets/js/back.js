/* ==========================================================================
   Ruang Fisika — Tombol kembali pintar
   • Mengikuti riwayat navigasi (history.back) bila pengguna berasal dari
     halaman aplikasi ini.
   • Bila dibuka langsung tanpa riwayat, memakai href fallback (halaman induk).
   ========================================================================== */
(function () {
  "use strict";

  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  ready(function () {
    document.querySelectorAll("a.dash-back").forEach(function (a) {
      a.addEventListener("click", function (e) {
        try {
          var ref = document.referrer ? new URL(document.referrer) : null;
          var internal = ref && ref.origin === location.origin;
          if (internal && history.length > 1) {
            e.preventDefault();
            history.back();
          }
        } catch (err) { /* biarkan fallback href */ }
      });
    });
  });
})();
