/* ==========================================================================
   Ruang Fisika — laboratory tabs
   ========================================================================== */
(function () {
  "use strict";

  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  ready(function () {
    var tabs = Array.prototype.slice.call(document.querySelectorAll("[data-lab-tab]"));
    var panels = Array.prototype.slice.call(document.querySelectorAll(".lab-panel"));
    if (!tabs.length || !panels.length) return;

    function activate(name, updateHash) {
      tabs.forEach(function (tab) {
        var active = tab.getAttribute("data-lab-tab") === name;
        tab.classList.toggle("is-active", active);
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
      });
      panels.forEach(function (panel) {
        panel.classList.toggle("is-active", panel.id === "panel" + name.charAt(0).toUpperCase() + name.slice(1));
      });
      if (updateHash) {
        try { history.replaceState(null, "", "#" + name); } catch (e) { /* ignore */ }
      }
      // Let canvases recalculate their new dimensions.
      requestAnimationFrame(function () {
        window.dispatchEvent(new Event("resize"));
      });
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener("click", function () {
        activate(tab.getAttribute("data-lab-tab"), true);
      });
      tab.addEventListener("keydown", function (e) {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        var next = (index + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        tabs[next].focus();
        activate(tabs[next].getAttribute("data-lab-tab"), true);
      });
    });

    var initial = (window.location.hash || "").replace("#", "").toLowerCase();
    if (initial === "sound" || initial === "bunyi") activate("sound", false);
    else if (initial === "wave" || initial === "gelombang") activate("wave", false);
    else activate("wave", false);
  });
})();
