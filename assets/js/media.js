/* ==========================================================================
   Ruang Fisika — modal media (PhET & video pembelajaran)
   Iframe dimuat saat modal dibuka (lazy) dan dibersihkan saat ditutup
   supaya tidak ada audio/video yang terus berjalan di latar belakang.
   ========================================================================== */
(function () {
  "use strict";

  var modal = null;
  var frameWrap = null;
  var titleEl = null;
  var subEl = null;
  var linkEl = null;
  var lastFocus = null;

  function build() {
    if (modal) return modal;

    modal = document.createElement("div");
    modal.className = "media-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "mediaModalTitle");
    modal.innerHTML =
      '<div class="media-modal-card">' +
        '<div class="media-modal-head">' +
          '<span class="mh-icon"><span data-icon="monitor"></span></span>' +
          '<div>' +
            '<strong id="mediaModalTitle">Media pembelajaran</strong>' +
            '<small data-media-sub>Simulasi interaktif</small>' +
          '</div>' +
          '<button class="media-modal-close" type="button" aria-label="Tutup media" data-media-close>' +
            '<span data-icon="x"></span>' +
          '</button>' +
        '</div>' +
        '<div class="media-modal-frame" data-media-frame></div>' +
        '<div class="media-modal-foot">' +
          '<span data-media-note>Konten dimuat dari penyedia eksternal.</span>' +
          '<a href="#" target="_blank" rel="noopener" data-media-link>' +
            'Buka di tab baru <span data-icon="external-link"></span>' +
          '</a>' +
        '</div>' +
      '</div>';

    document.body.appendChild(modal);

    frameWrap = modal.querySelector("[data-media-frame]");
    titleEl = modal.querySelector("#mediaModalTitle");
    subEl = modal.querySelector("[data-media-sub]");
    linkEl = modal.querySelector("[data-media-link]");

    if (window.RF && window.RF.initIcons) window.RF.initIcons(modal);

    modal.addEventListener("click", function (e) {
      if (e.target === modal || e.target.closest("[data-media-close]")) close();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && modal.classList.contains("is-open")) close();
    });

    return modal;
  }

  function open(trigger) {
    build();

    var type = trigger.getAttribute("data-media-type") || "phet";
    var src = trigger.getAttribute("data-src");
    var title = trigger.getAttribute("data-title") || "Media pembelajaran";
    var sub = trigger.getAttribute("data-subtitle") || "";
    var external = trigger.getAttribute("data-external") || src;
    var note = trigger.getAttribute("data-note") || "";

    if (!src) return;

    titleEl.textContent = title;
    subEl.textContent = sub;
    linkEl.href = external;
    linkEl.setAttribute("aria-label", "Buka " + title + " di tab baru");

    var noteEl = modal.querySelector("[data-media-note]");
    if (noteEl) {
      noteEl.textContent =
        note ||
        (type === "phet"
          ? "Simulasi resmi PhET Interactive Simulations (University of Colorado Boulder)."
          : "Video dari YouTube. Pemutaran memerlukan koneksi internet.");
    }

    frameWrap.innerHTML =
      '<iframe src="' + src + '" title="' + title.replace(/"/g, "&quot;") + '" ' +
      'allow="fullscreen; autoplay; encrypted-media; picture-in-picture" ' +
      'allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>';

    lastFocus = document.activeElement;
    modal.classList.add("is-open");
    document.body.style.overflow = "hidden";

    var closeBtn = modal.querySelector("[data-media-close]");
    if (closeBtn) closeBtn.focus();
  }

  function close() {
    if (!modal) return;
    modal.classList.remove("is-open");
    document.body.style.overflow = "";
    window.setTimeout(function () {
      if (frameWrap) frameWrap.innerHTML = "";
    }, 260);
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  function boot() {
    document.addEventListener("click", function (e) {
      var trigger = e.target.closest("[data-media-type]");
      if (!trigger) return;
      e.preventDefault();
      open(trigger);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
