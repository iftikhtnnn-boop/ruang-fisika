/* ==========================================================================
   Ruang Fisika — shared interactions
   ========================================================================== */
(function () {
  "use strict";

  /* ---------- Inline icon system (no external dependencies) ---------- */
  var ICONS = {
    atom: '<circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><ellipse cx="12" cy="12" rx="10" ry="4.2"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(120 12 12)"/>',
    "arrow-right": '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    "arrow-left": '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
    "arrow-up-right": '<path d="M7 17 17 7"/><path d="M7 7h10v10"/>',
    "chevron-right": '<path d="m9 18 6-6-6-6"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    "chevron-left": '<path d="m15 18-6-6 6-6"/>',
    menu: '<path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    play: '<path d="M7 4v16l13-8z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
    "rotate-ccw": '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    "volume-2": '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9 9 0 0 1 0 14"/>',
    "volume-x": '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>',
    waves: '<path d="M2 8c2.5 0 2.5 4 5 4s2.5-4 5-4 2.5 4 5 4 2.5-4 5-4"/><path d="M2 15c2.5 0 2.5 4 5 4s2.5-4 5-4 2.5 4 5 4 2.5-4 5-4"/>',
    "audio-lines": '<path d="M3 10v4"/><path d="M7 6v12"/><path d="M11 3v18"/><path d="M15 8v8"/><path d="M19 5v14"/><path d="M23 10v4"/>',
    "flask-conical": '<path d="M9 3h6"/><path d="M10 3v6L4.5 19a1.6 1.6 0 0 0 1.4 2.4h12.2a1.6 1.6 0 0 0 1.4-2.4L14 9V3"/><path d="M7.5 15h9"/>',
    "book-open": '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
    sparkles: '<path d="m12 3 1.7 4.3L18 9l-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/><path d="m5 15 .6 1.4L7 17l-1.4.6L5 19l-.6-1.4L3 17l1.4-.6z"/>',
    "graduation-cap": '<path d="M22 9 12 4 2 9l10 5 10-5Z"/><path d="M6 11.5V17c0 1.5 2.7 3 6 3s6-1.5 6-3v-5.5"/><path d="M22 9v6"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 6 10-6"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8.1 9.7a16 16 0 0 0 6.2 6.2l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/>',
    "map-pin": '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4V8h4v2a6 6 0 0 1 2-2Z" fill="currentColor" stroke="none"/><rect x="2" y="9" width="4" height="12" fill="currentColor" stroke="none"/><circle cx="4" cy="4" r="2" fill="currentColor" stroke="none"/>',
    instagram: '<rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/>',
    youtube: '<path d="M22 12s0-3.2-.4-4.7a2.5 2.5 0 0 0-1.8-1.8C18.3 5 12 5 12 5s-6.3 0-7.8.5a2.5 2.5 0 0 0-1.8 1.8C2 8.8 2 12 2 12s0 3.2.4 4.7a2.5 2.5 0 0 0 1.8 1.8C5.7 19 12 19 12 19s6.3 0 7.8-.5a2.5 2.5 0 0 0 1.8-1.8C22 15.2 22 12 22 12Z"/><path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none"/>',
    github: '<path d="M9 19c-4 1.5-4-2.5-6-3m12 6v-3.5a3 3 0 0 0-.8-2.3c2.7-.3 5.5-1.3 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.3 4.3 0 0 0-.1-3.2s-1-.3-3.3 1.2a11.4 11.4 0 0 0-6 0C6.7 3.5 5.7 3.8 5.7 3.8a4.3 4.3 0 0 0-.1 3.2A4.6 4.6 0 0 0 4.3 10c0 4.7 2.8 5.7 5.5 6A3 3 0 0 0 9 18.3V22"/>',
    send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    "check-circle": '<path d="M22 11.1V12a10 10 0 1 1-5.9-9.1"/><path d="m9 11 3 3L22 4"/>',
    "alert-triangle": '<path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3l-8-14a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    lightbulb: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2Z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.2 5.8L8 16l2.2-5.8z"/>',
    microscope: '<path d="M6 18h8"/><path d="M3 22h18"/><path d="M14 22a7 7 0 1 0 0-14h-1"/><path d="M9 14h2"/><path d="M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z"/><path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"/>',
    "external-link": '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5"/><path d="m2 17 10 5 10-5"/>',
    "notebook-pen": '<path d="M13.4 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7.4"/><path d="M2 6h4M2 10h4M2 14h4M2 18h4"/><path d="m18.4 2.6a2.1 2.1 0 0 1 3 3L14 13l-4 1 1-4z"/>',
    "message-square": '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    settings: '<path d="M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7 2 2 0 0 1-2 0l-.1-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7 2 2 0 0 1-1 1.8l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.1-.1a2 2 0 0 1 2 0 2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7 2 2 0 0 1 2 0l.1.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.8 2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.1.1a2 2 0 0 1-2 0 2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2Z"/><circle cx="12" cy="12" r="3"/>',
    "log-out": '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    "layout-dashboard": '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    pencil: '<path d="M17 3a2.8 2.8 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
    "trash-2": '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    "at-sign": '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>',
    "key-round": '<path d="M2.6 17.4A6 6 0 1 1 12 8l2 2"/><path d="m9 11 12 12"/><path d="m15 17 2-2"/><path d="m18 20 2-2"/>',
    "eye-off": '<path d="m2 2 20 20"/><path d="M6.7 6.7A10.6 10.6 0 0 0 2 12s3.5 7 10 7a10.5 10.5 0 0 0 4.3-.9"/><path d="M10.7 5.2A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-2.4 3.3"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    "trending-up": '<path d="m3 17 6-6 4 4 8-8"/><path d="M17 7h4v4"/>',
    radio: '<circle cx="12" cy="12" r="2"/><path d="M4.9 19.1a10 10 0 0 1 0-14.2"/><path d="M7.8 16.2a6 6 0 0 1 0-8.4"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4"/><path d="M19.1 4.9a10 10 0 0 1 0 14.2"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    gauge: '<path d="m12 14 4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/><circle cx="12" cy="14" r="1.5" fill="currentColor" stroke="none"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M9 2h6"/>',
    ruler: '<path d="m3 15 6-6"/><path d="M3 21 21 3l-3-1L1 19z" transform="translate(1 2)"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>',
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    headphones: '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 14v3a2 2 0 0 1-2 2h-1a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1h3z"/><path d="M3 14v3a2 2 0 0 0 2 2h1a1 1 0 0 0 1-1v-5a1 1 0 0 0-1-1H3z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    "shield-check": '<path d="M20 13c0 5-3.5 7.5-7.7 9a1.7 1.7 0 0 1-1.6 0C6.5 20.5 3 18 3 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.2-2.7a1.7 1.7 0 0 1 2.6 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
    "file-text": '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v5h5"/><path d="M8 13h8M8 17h8M8 9h2"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5L6 21"/>',
    "circle-help": '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4"/><path d="M12 17h.01"/>',
    smartphone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 18h.01"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    zap: '<path d="M13 2 3 14h8l-1 8 10-12h-8z"/>',
    "mouse-pointer": '<path d="m3 3 7.1 17 2.8-7.1L20 10.1z"/>',
    "refresh-cw": '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/>',
    "bar-chart": '<path d="M12 20V10M18 20V4M6 20v-4"/>',
    thermometer: '<path d="M14 14.8V4a2 2 0 0 0-4 0v10.8a4 4 0 1 0 4 0Z"/><path d="M12 9v6"/>',
    "pen-tool": '<path d="m12 19 7-7 3 3-7 7-3-3z"/><path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18z"/><path d="m2 2 7.6 7.6"/><circle cx="11" cy="11" r="2"/>',
    heart: '<path d="M19 14c1.5-1.7 3-3.7 3-6a5 5 0 0 0-10 0 5 5 0 0 0-10 0c0 2.3 1.5 4.3 3 6l7 7z"/>',
    "log-in": '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
    "help-circle": '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4"/><path d="M12 17h.01"/>',
    "plus-circle": '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    hand: '<path d="M18 11V6a2 2 0 0 0-4 0v4"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 0 1 4 0v6a8 8 0 0 1-8 8h-2a8 8 0 0 1-8-8v-2a2 2 0 0 1 4 0"/>'
  };

  function initIcons(root) {
    (root || document).querySelectorAll("[data-icon]").forEach(function (el) {
      var name = el.getAttribute("data-icon");
      var paths = ICONS[name];
      if (!paths) return;
      el.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
    });
  }

  /* ---------- Helpers ---------- */
  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  function setYear() {
    document.querySelectorAll("[data-year]").forEach(function (el) {
      el.textContent = new Date().getFullYear();
    });
  }

  /* ---------- Header / navigation ---------- */
  function initHeader() {
    var header = document.querySelector(".site-header");
    if (header) {
      var onScroll = function () {
        header.classList.toggle("scrolled", window.scrollY > 12);
      };
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    var page = document.body.getAttribute("data-page");
    if (page) {
      document.querySelectorAll("[data-nav]").forEach(function (link) {
        if (link.getAttribute("data-nav") === page) link.classList.add("is-active");
      });
    }

    var toggle = document.querySelector("[data-nav-toggle]");
    var mobileNav = document.querySelector(".mobile-nav");
    if (toggle && mobileNav) {
      var close = function () {
        mobileNav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "Buka menu");
        document.body.classList.remove("no-scroll");
      };
      toggle.addEventListener("click", function () {
        var open = mobileNav.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute("aria-label", open ? "Tutup menu" : "Buka menu");
        document.body.classList.toggle("no-scroll", open);
      });
      mobileNav.querySelectorAll("a").forEach(function (a) {
        a.addEventListener("click", close);
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") close();
      });
      window.addEventListener("resize", function () {
        if (window.innerWidth > 940) close();
      });
    }
  }

  /* ---------- Scroll reveal ---------- */
  function initReveal() {
    var items = document.querySelectorAll(".reveal");
    if (!items.length) return;
    if (!("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("is-in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------- Number counters ---------- */
  function initCounters() {
    var counters = document.querySelectorAll("[data-count]");
    if (!counters.length) return;
    var run = function (el) {
      var target = parseFloat(el.getAttribute("data-count"));
      var suffix = el.getAttribute("data-suffix") || "";
      var decimals = parseInt(el.getAttribute("data-decimals") || "0", 10);
      var duration = 1200;
      var start = performance.now();
      var tick = function (now) {
        var p = Math.min((now - start) / duration, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = (target * eased).toFixed(decimals) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    if (!("IntersectionObserver" in window)) {
      counters.forEach(run);
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          run(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });
    counters.forEach(function (el) { io.observe(el); });
  }

  /* ---------- Mascot dialogue ---------- */
  function initMascot() {
    var stage = document.querySelector("[data-mascot]");
    if (!stage) return;
    var bubble = stage.querySelector(".mascot-speech");
    if (!bubble) return;
    var lines = [
      "<strong>PHYSIA</strong>Hai! Siap belajar fisika hari ini?",
      "<strong>PHYSIA</strong>Ingat ya, λ = v ÷ f. Semakin besar f, semakin pendek λ!",
      "<strong>PHYSIA</strong>Bunyi butuh medium. Di ruang hampa, ia tak bisa merambat.",
      "<strong>PHYSIA</strong>Coba laboratorium virtualku — kamu bisa melihat dan mendengar gelombang!",
      "<strong>PHYSIA</strong>Fisika bukan hafalan rumus, tapi cara memahami alam."
    ];
    var index = 0;
    stage.style.cursor = "pointer";
    stage.setAttribute("role", "button");
    stage.setAttribute("tabindex", "0");
    stage.setAttribute("aria-label", "Klik untuk berdialog dengan PHYSIA");
    var next = function () {
      index = (index + 1) % lines.length;
      bubble.style.opacity = "0";
      bubble.style.transform = "translateY(6px)";
      setTimeout(function () {
        bubble.innerHTML = lines[index];
        bubble.style.transition = "opacity .25s ease, transform .25s ease";
        bubble.style.opacity = "1";
        bubble.style.transform = "none";
      }, 180);
    };
    stage.addEventListener("click", next);
    stage.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        next();
      }
    });
  }

  /* ---------- Catalog filters ---------- */
  function initCatalog() {
    var grid = document.querySelector("[data-catalog-grid]");
    if (!grid) return;
    var chips = document.querySelectorAll("[data-filter]");
    var search = document.getElementById("catalogSearch");
    var countEl = document.querySelector("[data-catalog-count]");
    var empty = document.querySelector("[data-catalog-empty]");
    var cards = Array.prototype.slice.call(grid.querySelectorAll(".lesson-card"));
    var activeFilter = "all";

    function apply() {
      var q = (search ? search.value : "").trim().toLowerCase();
      var shown = 0;
      cards.forEach(function (card) {
        var cat = card.getAttribute("data-category") || "";
        var title = card.getAttribute("data-title") || "";
        var matchCat = activeFilter === "all" || cat === activeFilter;
        var matchQ = !q || title.toLowerCase().indexOf(q) !== -1;
        var visible = matchCat && matchQ;
        card.classList.toggle("is-hidden", !visible);
        if (visible) shown++;
      });
      if (countEl) countEl.textContent = shown;
      if (empty) empty.classList.toggle("is-visible", shown === 0);
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        chips.forEach(function (c) { c.classList.remove("is-active"); });
        chip.classList.add("is-active");
        activeFilter = chip.getAttribute("data-filter");
        apply();
      });
    });
    if (search) {
      search.addEventListener("input", apply);
    }
    apply();
  }

  /* ---------- Contact form ---------- */
  function contactEmailConfig() {
    var cfg = window.RF_EMAIL || {};
    var recipient = String(cfg.recipient || "iftikhatunnn@gmail.com").trim();
    var endpoint = String(cfg.endpoint || "").trim() || ("https://formsubmit.co/ajax/" + recipient);
    return { recipient: recipient, endpoint: endpoint };
  }

  function sendContactEmail(payload) {
    var cfg = contactEmailConfig();
    var category = String(payload.category || "").trim();
    var subject = String(payload.subject || "").trim();
    var emailSubject = (category ? "[" + category + "] " : "") + (subject || "Pesan dari Ruang Fisika");
    var body = {
      name: payload.name,
      email: payload.email,
      message: payload.message,
      _subject: emailSubject,
      _template: "table",
      _captcha: "false"
    };
    if (category) body.category = category;
    if (subject) body.subject = subject;
    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 20000) : null;
    return fetch(cfg.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(body),
      signal: controller ? controller.signal : undefined
    }).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (err) { data = null; }
        if (!res.ok) {
          throw new Error((data && (data.message || data.error)) || "Layanan email sedang tidak dapat dihubungi.");
        }
        if (data && String(data.success).toLowerCase() === "false") {
          var serviceMsg = String(data.message || "");
          if (/activation/i.test(serviceMsg)) {
            throw new Error("Formulir belum aktif. Tautan aktivasi sudah dikirim ke email pengembang (" + cfg.recipient + "). Silakan hubungi lewat email atau WhatsApp terlebih dahulu.");
          }
          throw new Error(serviceMsg || "Pesan gagal dikirim.");
        }
        return data || { success: true };
      });
    }).catch(function (err) {
      if (err && err.name === "AbortError") {
        throw new Error("Waktu koneksi habis. Periksa koneksi internet lalu coba lagi.");
      }
      if (err instanceof TypeError) {
        throw new Error("Tidak dapat terhubung ke layanan email. Periksa koneksi internet lalu coba lagi.");
      }
      throw err;
    }).finally(function () {
      if (timer) clearTimeout(timer);
    });
  }

  function initContactForm() {
    var form = document.getElementById("contactForm");
    if (!form) return;
    var success = document.getElementById("contactSuccess");
    var cfg = contactEmailConfig();

    function showFormError(msg) {
      var box = document.getElementById("contactError");
      if (!box) {
        box = document.createElement("div");
        box.id = "contactError";
        box.className = "form-alert form-alert--error";
        box.setAttribute("role", "alert");
        var anchor = success && success.parentNode === form.parentNode ? success : form;
        anchor.parentNode.insertBefore(box, anchor);
      }
      if (success) success.classList.remove("is-visible");
      box.hidden = false;
      box.innerHTML = '<span data-icon="alert-triangle"></span><div><strong>Pesan gagal dikirim</strong><span class="form-alert-detail"></span><a class="form-alert-fallback" href="mailto:' + cfg.recipient + '">Kirim langsung lewat email</a></div>';
      var detail = box.querySelector(".form-alert-detail");
      if (detail) detail.textContent = msg;
      if (window.RF) window.RF.initIcons(box);
    }

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var valid = true;
      form.querySelectorAll("[required]").forEach(function (field) {
        var group = field.closest(".form-group") || field.closest(".checkbox-row");
        var error = group ? group.querySelector(".form-error") : null;
        var value = field.type === "checkbox" ? field.checked : field.value.trim();
        var fieldValid = true;
        if (!value) fieldValid = false;
        if (field.type === "email" && value) {
          fieldValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
        }
        if (group) group.classList.toggle("has-error", !fieldValid);
        if (error) {
          var emptyMsg = field.tagName === "SELECT" ? "Silakan pilih kategori pesan." : "Bagian ini wajib diisi.";
          error.textContent = fieldValid ? "" : (field.type === "email" ? "Mohon masukkan alamat email yang valid." : emptyMsg);
        }
        if (!fieldValid) valid = false;
      });
      if (!valid) {
        var firstError = form.querySelector(".has-error .form-control, .has-error input");
        if (firstError) firstError.focus();
        return;
      }

      var payload = {
        name: form.elements.name ? form.elements.name.value.trim() : "",
        email: form.elements.email ? form.elements.email.value.trim() : "",
        category: form.elements.category ? form.elements.category.value.trim() : "",
        subject: form.elements.subject ? form.elements.subject.value.trim() : "",
        message: form.elements.message ? form.elements.message.value.trim() : ""
      };

      var submitBtn = form.querySelector('button[type="submit"]');
      var original = submitBtn ? submitBtn.innerHTML : "";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span data-icon="refresh-cw"></span> Mengirim...';
        if (window.RF) window.RF.initIcons(submitBtn);
      }

      var sent = false;
      try {
        await sendContactEmail(payload);
        sent = true;
        if (window.RFDB) {
          try {
            await window.RFDB.addMessage({
              name: payload.name,
              email: payload.email,
              subject: (payload.category ? "[" + payload.category + "] " : "") + (payload.subject || "Pesan dari Ruang Fisika"),
              message: payload.message
            });
          } catch (storeErr) {
            console.warn("[Ruang Fisika] Pesan terkirim lewat email, tetapi gagal disimpan ke kotak masuk admin:", storeErr);
          }
        }
      } catch (err) {
        showFormError((err && err.message) || "Pesan gagal dikirim. Silakan coba lagi.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = original;
          if (window.RF) window.RF.initIcons(submitBtn);
        }
      }

      if (!sent) {
        var errorBox = document.getElementById("contactError");
        if (errorBox && errorBox.scrollIntoView) errorBox.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }

      var errBox = document.getElementById("contactError");
      if (errBox) errBox.hidden = true;

      if (success) {
        success.classList.add("is-visible");
        success.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      form.reset();
      form.querySelectorAll(".has-error").forEach(function (g) { g.classList.remove("has-error"); });
      setTimeout(function () {
        if (success) success.classList.remove("is-visible");
      }, 8000);
    });

    form.querySelectorAll(".form-control").forEach(function (field) {
      var clearError = function () {
        var group = field.closest(".form-group");
        if (group) group.classList.remove("has-error");
      };
      field.addEventListener("input", clearError);
      field.addEventListener("change", clearError);
    });
  }

  /* ---------- Newsletter (footer) ---------- */
  function initNewsletter() {
    document.querySelectorAll("[data-newsletter]").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var input = form.querySelector("input");
        if (!input || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim())) {
          input.focus();
          input.style.borderColor = "#f43f5e";
          setTimeout(function () { input.style.borderColor = ""; }, 1800);
          return;
        }
        var btn = form.querySelector("button");
        if (btn) {
          btn.innerHTML = ICONS.check ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS.check + "</svg>" : "✓";
        }
        input.value = "";
        input.placeholder = "Terima kasih! Sampai jumpa di kelas.";
        setTimeout(function () { input.placeholder = "Email kamu"; }, 5000);
      });
    });
  }

  /* ---------- Quiz ---------- */
  function initQuiz() {
    document.querySelectorAll("[data-quiz]").forEach(function (quiz) {
      var button = quiz.querySelector("[data-quiz-check]");
      if (!button) return;
      var scoreEl = quiz.querySelector("[data-quiz-score]");
      var questions = quiz.querySelectorAll(".quiz-question");

      button.addEventListener("click", function () {
        var score = 0;
        var unanswered = 0;
        questions.forEach(function (q) {
          var selected = q.querySelector("input[type=radio]:checked");
          var feedback = q.querySelector(".quiz-feedback");
          var correctValue = q.getAttribute("data-correct");
          q.querySelectorAll(".quiz-option").forEach(function (opt) {
            opt.classList.remove("is-correct", "is-wrong");
          });
          if (!selected) {
            unanswered++;
            if (feedback) {
              feedback.className = "quiz-feedback is-visible no";
              feedback.textContent = "Pilih salah satu jawaban terlebih dahulu.";
            }
            return;
          }
          var chosen = selected.closest(".quiz-option");
          if (selected.value === correctValue) {
            score++;
            chosen.classList.add("is-correct");
            if (feedback) {
              feedback.className = "quiz-feedback is-visible ok";
              feedback.textContent = q.getAttribute("data-explanation") || "Tepat! Jawaban kamu benar.";
            }
          } else {
            chosen.classList.add("is-wrong");
            q.querySelectorAll("input[type=radio]").forEach(function (input) {
              if (input.value === correctValue) input.closest(".quiz-option").classList.add("is-correct");
            });
            if (feedback) {
              feedback.className = "quiz-feedback is-visible no";
              feedback.textContent = q.getAttribute("data-explanation") || "Belum tepat. Perhatikan konsep dasarnya, lalu coba lagi.";
            }
          }
        });
        if (scoreEl) {
          scoreEl.innerHTML = "Skor kamu: <strong>" + score + " / " + questions.length + "</strong>" + (unanswered ? " · " + unanswered + " belum dijawab" : "");
        }
      });

      var reset = quiz.querySelector("[data-quiz-reset]");
      if (reset) {
        reset.addEventListener("click", function () {
          quiz.querySelectorAll("input[type=radio]").forEach(function (input) { input.checked = false; });
          quiz.querySelectorAll(".quiz-option").forEach(function (opt) { opt.classList.remove("is-correct", "is-wrong"); });
          quiz.querySelectorAll(".quiz-feedback").forEach(function (fb) { fb.className = "quiz-feedback"; fb.textContent = ""; });
          if (scoreEl) scoreEl.textContent = "";
        });
      }
    });
  }

  /* ---------- Article TOC + progress ---------- */
  function initArticle() {
    var main = document.querySelector(".article-main");
    var toc = document.getElementById("tocNav");
    if (!main) return;

    var sections = main.querySelectorAll("section[id]");
    if (toc && sections.length) {
      var links = toc.querySelectorAll("a");
      if ("IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              links.forEach(function (a) {
                a.classList.toggle("is-active", a.getAttribute("href") === "#" + entry.target.id);
              });
            }
          });
        }, { rootMargin: "-20% 0px -65% 0px", threshold: 0 });
        sections.forEach(function (s) { io.observe(s); });
      }
    }

    var progress = document.querySelector(".reading-progress");
    if (progress) {
      var update = function () {
        var rect = main.getBoundingClientRect();
        var total = main.offsetHeight - window.innerHeight * 0.35;
        var passed = Math.max(0, -rect.top + window.innerHeight * 0.15);
        var pct = Math.min(100, (passed / Math.max(total, 1)) * 100);
        progress.style.width = pct + "%";
      };
      update();
      window.addEventListener("scroll", update, { passive: true });
      window.addEventListener("resize", update);
    }
  }

  /* ---------- FAQ: single-open accordion ---------- */
  function initFaq() {
    var items = document.querySelectorAll(".faq-item");
    items.forEach(function (item) {
      item.addEventListener("toggle", function () {
        if (item.open) {
          items.forEach(function (other) {
            if (other !== item) other.open = false;
          });
        }
      });
    });
  }

  /* ---------- Copy-to-clipboard ---------- */
  function initCopy() {
    document.querySelectorAll("[data-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var text = btn.getAttribute("data-copy");
        var done = function () {
          var original = btn.innerHTML;
          btn.innerHTML = '<span data-icon="check"></span> Tersalin';
          initIcons(btn);
          setTimeout(function () { btn.innerHTML = original; initIcons(btn); }, 1800);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done).catch(function () {});
        } else {
          var tmp = document.createElement("textarea");
          tmp.value = text;
          document.body.appendChild(tmp);
          tmp.select();
          try { document.execCommand("copy"); done(); } catch (e) {}
          document.body.removeChild(tmp);
        }
      });
    });
  }

  /* ---------- Boot ---------- */
  ready(function () {
    initIcons();
    setYear();
    initHeader();
    initReveal();
    initCounters();
    initMascot();
    initCatalog();
    initContactForm();
    initNewsletter();
    initQuiz();
    initArticle();
    initFaq();
    initCopy();
  });

  window.RF = { initIcons: initIcons, icons: ICONS };
})();

/* ---------- Tombol kembali ke Home (global, pojok kiri bawah) ---------- */
(function () {
  function buildBackHomeBtn() {
    if (document.getElementById("backHomeBtn")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.id = "backHomeBtn";
    b.className = "back-home-btn";
    b.title = "Kembali";
    b.setAttribute("aria-label", "Kembali ke Home");
    b.innerHTML = '<span data-icon="arrow-left"></span>';
    b.addEventListener("click", function () { window.location.href = "home.html"; });
    document.body.appendChild(b);
    if (window.RF && RF.initIcons) RF.initIcons(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", buildBackHomeBtn);
  else buildBackHomeBtn();
})();
