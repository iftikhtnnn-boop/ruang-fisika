/* ==========================================================================
   Ruang Fisika — Dashboard: tombol "Tanya PHYSIA"
   Tombol ini memicu widget asisten yang disuntikkan oleh ai.js.
   ========================================================================== */
(function () {
  "use strict";

  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  ready(function () {
    var btn = document.getElementById("physiaBtn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var fab = document.querySelector(".ai-fab");
      if (fab) fab.click();
    });
  });
})();
