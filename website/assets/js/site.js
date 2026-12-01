/* ==========================================================================
   Acxelin Quantum — site behaviour
   The deck is the core: each page is a horizontal track of slides advanced by
   the arrows, the keyboard, a swipe or the wheel. Nothing scrolls the page.
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.add("js");

  /* ------------------------------------------------------------------------
     1. Deck
     ---------------------------------------------------------------------- */
  function deck() {
    var root = document.querySelector("[data-deck]");
    if (!root) return;

    var track  = root.querySelector(".deck-track");
    var slides = Array.prototype.slice.call(track.querySelectorAll(".slide"));
    var prev   = root.querySelector(".deck-arrow--prev");
    var next   = root.querySelector(".deck-arrow--next");
    var pipBox = document.querySelector(".pips");
    var nowEl  = document.querySelector(".rail-now");
    if (!slides.length) return;

    var index = 0;
    var pips = [];

    // Build the progress rail from the slides themselves
    if (pipBox) {
      slides.forEach(function (s, i) {
        var li = document.createElement("li");
        var b = document.createElement("button");
        b.className = "pip";
        b.type = "button";
        b.setAttribute("aria-label", "Go to section " + (i + 1) + ": " + (s.dataset.title || ""));
        b.addEventListener("click", function () { go(i); });
        li.appendChild(b);
        pipBox.appendChild(li);
        pips.push(b);
      });
    }

    // Mandatory snapping re-snaps a smooth scroll mid-flight, which strands any
    // jump of more than one slide. Suspend snapping for the move, restore after.
    var snapTimer = null;
    function restoreSnap() {
      clearTimeout(snapTimer);
      snapTimer = null;
      track.style.scrollSnapType = "";
    }
    function go(i) {
      i = Math.max(0, Math.min(slides.length - 1, i));
      var left = track.clientWidth * i;
      if (Math.abs(track.scrollLeft - left) < 2) return;

      track.style.scrollSnapType = "none";
      track.scrollTo({ left: left, behavior: reduceMotion ? "auto" : "smooth" });

      clearTimeout(snapTimer);
      snapTimer = setTimeout(restoreSnap, reduceMotion ? 60 : 900);
      if ("onscrollend" in window) {
        track.addEventListener("scrollend", restoreSnap, { once: true });
      }
    }

    function checkMore() {
      var s = slides[index];
      var more = s && (s.scrollHeight - s.clientHeight > 8) &&
                 (s.scrollTop < s.scrollHeight - s.clientHeight - 8);
      root.setAttribute("data-more", more ? "true" : "false");
    }

    slides.forEach(function (s) {
      s.addEventListener("scroll", checkMore, { passive: true });
    });
    window.addEventListener("resize", function () { setTimeout(checkMore, 200); });

    function paint(i) {
      index = i;
      slides.forEach(function (s, n) {
        s.classList.toggle("is-active", n === i);
        // Keep off-screen slides out of the tab order so keyboard focus
        // cannot land on something the viewer cannot see.
        s.inert = n !== i;
      });
      pips.forEach(function (p, n) { p.setAttribute("aria-current", n === i ? "true" : "false"); });
      if (prev) prev.disabled = i === 0;
      if (next) next.disabled = i === slides.length - 1;
      if (nowEl) {
        nowEl.innerHTML = "<b>" + (i + 1) + " / " + slides.length + "</b>  " +
          (slides[i].dataset.title || "");
      }
      setTimeout(checkMore, 60);
    }

    if (prev) prev.addEventListener("click", function () { go(index - 1); });
    if (next) next.addEventListener("click", function () { go(index + 1); });

    // Track which slide is in view
    var settle;
    track.addEventListener("scroll", function () {
      clearTimeout(settle);
      settle = setTimeout(function () {
        var i = Math.round(track.scrollLeft / track.clientWidth);
        if (i !== index) paint(i);
      }, 60);
    }, { passive: true });

    // Keyboard
    document.addEventListener("keydown", function (e) {
      if (e.target.closest("input, textarea, select")) return;
      if (document.querySelector('.nav[data-open="true"]')) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); go(index + 1); }
      if (e.key === "ArrowLeft"  || e.key === "PageUp")   { e.preventDefault(); go(index - 1); }
      if (e.key === "Home") { e.preventDefault(); go(0); }
      if (e.key === "End")  { e.preventDefault(); go(slides.length - 1); }
    });

    // A vertical wheel advances the deck, but only once the current slide has
    // no more of its own content to show in that direction.
    var wheelLock = 0;
    track.addEventListener("wheel", function (e) {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      var s = slides[index];
      var room = s.scrollHeight - s.clientHeight - 1;
      var canScrollDown = room > 0 && s.scrollTop < room;
      var canScrollUp   = room > 0 && s.scrollTop > 0;
      if (e.deltaY > 0 && canScrollDown) return;
      if (e.deltaY < 0 && canScrollUp) return;

      var now = Date.now();
      if (now - wheelLock < 620) { e.preventDefault(); return; }
      if (Math.abs(e.deltaY) < 12) return;
      wheelLock = now;
      e.preventDefault();
      go(index + (e.deltaY > 0 ? 1 : -1));
    }, { passive: false });

    // Realign after a resize so a slide is never left half shown
    var rz;
    window.addEventListener("resize", function () {
      clearTimeout(rz);
      rz = setTimeout(function () {
        track.scrollTo({ left: track.clientWidth * index, behavior: "auto" });
      }, 140);
    });

    // Deep link, e.g. product.html#3
    var start = parseInt((location.hash || "").replace("#", ""), 10);
    paint(0);
    if (start > 1 && start <= slides.length) {
      track.scrollTo({ left: track.clientWidth * (start - 1), behavior: "auto" });
      paint(start - 1);
    }
  }

  /* ------------------------------------------------------------------------
     2. Enclave canvas
        Outside the sealed boundary everything is ciphertext. Inside, and only
        inside, it resolves. That is the product claim, drawn.
     ---------------------------------------------------------------------- */
  function enclave() {
    var canvas = document.getElementById("enclave-canvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    var CIPHER = "0123456789abcdef";
    var LINES = [
      ["prompt ", "summarise the cardiac history"],
      ["model  ", "gemma, key sealed to vTPM PCR 23"],
      ["memory ", "encrypted by the AMD secure processor"],
      ["host   ", "cannot read this region"],
      ["report ", "SNP attestation verified against AMD"]
    ];

    var CELL_W = 11, CELL_H = 17;
    var cols = 0, rows = 0, grid = [], box = null;
    var frame = 0, running = false, rafId = null;

    function rand() { return CIPHER[(Math.random() * CIPHER.length) | 0]; }

    function layout() {
      var parent = canvas.parentElement;
      var w = parent.clientWidth, h = parent.clientHeight;
      if (!w || !h) return false;

      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(w / CELL_W) + 1;
      rows = Math.ceil(h / CELL_H) + 1;
      grid = new Array(cols * rows);
      for (var i = 0; i < grid.length; i++) grid[i] = rand();

      var widest = 0;
      for (var l = 0; l < LINES.length; l++) {
        widest = Math.max(widest, LINES[l][0].length + LINES[l][1].length);
      }
      var bc = widest + 6, br = LINES.length + 4;
      box = (w < 900 || cols < bc + 6 || rows < br + 4) ? null : {
        x: Math.max(2, cols - bc - 3),
        y: Math.max(2, Math.round(rows * 0.26)),
        w: bc, h: br
      };
      return true;
    }

    function inBox(cx, cy) {
      return box &&
        cx >= box.x - 1 && cx < box.x + box.w + 1 &&
        cy >= box.y - 2 && cy < box.y + box.h + 1;
    }

    function draw() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);
      ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
      ctx.textBaseline = "top";

      for (var y = 0; y < rows; y++) {
        for (var x = 0; x < cols; x++) {
          if (inBox(x, y)) continue;
          var hot = ((x * 7 + y * 13) % 31) === 0;
          ctx.fillStyle = hot ? "rgba(130,156,216,0.42)" : "rgba(92,112,160,0.26)";
          ctx.fillText(grid[y * cols + x], x * CELL_W, y * CELL_H);
        }
      }

      if (!box) return;

      var bx = box.x * CELL_W - 10, by = box.y * CELL_H - 8;
      var bw = box.w * CELL_W + 4,  bh = box.h * CELL_H + 4;

      ctx.fillStyle = "rgba(10,16,32,0.94)";
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = "rgba(255,190,0,0.55)";
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);

      var t = 10;
      ctx.strokeStyle = "rgba(255,211,77,0.95)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx, by + t); ctx.lineTo(bx, by); ctx.lineTo(bx + t, by);
      ctx.moveTo(bx + bw - t, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + t);
      ctx.moveTo(bx, by + bh - t); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + t, by + bh);
      ctx.moveTo(bx + bw - t, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by + bh - t);
      ctx.stroke();

      ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = "rgba(255,190,0,0.95)";
      ctx.fillText("SEV-SNP ENCRYPTED MEMORY", bx + 2, by - 15);

      ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace';
      for (var i = 0; i < LINES.length; i++) {
        var ly = by + 20 + i * (CELL_H + 3);
        ctx.fillStyle = "rgba(255,190,0,0.92)";
        ctx.fillText(LINES[i][0], bx + 14, ly);
        ctx.fillStyle = "rgba(244,247,252,0.94)";
        ctx.fillText(LINES[i][1], bx + 14 + LINES[i][0].length * 6.62, ly);
      }
    }

    function tick() {
      if (!running) return;
      if (++frame % 4 === 0) {
        var n = Math.max(40, Math.floor(grid.length * 0.055));
        for (var i = 0; i < n; i++) grid[(Math.random() * grid.length) | 0] = rand();
        draw();
      }
      rafId = requestAnimationFrame(tick);
    }

    function start() { if (!running && !reduceMotion) { running = true; rafId = requestAnimationFrame(tick); } }
    function stop()  { running = false; if (rafId) cancelAnimationFrame(rafId); rafId = null; }

    function boot() { if (layout()) { draw(); start(); } }
    boot();

    var rz;
    window.addEventListener("resize", function () {
      clearTimeout(rz);
      rz = setTimeout(function () { stop(); boot(); }, 180);
    });

    // Only paint while the hero slide is the one on screen
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) {
        e[0].isIntersecting ? start() : stop();
      }, { threshold: 0.2 }).observe(canvas.parentElement);
    }
    document.addEventListener("visibilitychange", function () {
      document.hidden ? stop() : start();
    });
  }

  /* ------------------------------------------------------------------------
     3. Navigation
     ---------------------------------------------------------------------- */
  function nav() {
    var toggle = document.querySelector(".nav-toggle");
    var list = document.getElementById("primary-nav");
    if (!toggle || !list) return;

    function setOpen(open) {
      list.setAttribute("data-open", open ? "true" : "false");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.querySelector("[data-label]").textContent = open ? "Close" : "Menu";
    }
    toggle.addEventListener("click", function () {
      setOpen(list.getAttribute("data-open") !== "true");
    });
    list.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && list.getAttribute("data-open") === "true") { setOpen(false); toggle.focus(); }
    });
    window.addEventListener("resize", function () { if (window.innerWidth > 864) setOpen(false); });
  }

  /* ------------------------------------------------------------------------
     4. Contact form
        No backend on GitHub Pages, so this prepares a real message in the
        visitor's mail client. Swap for a Formspree POST to collect in an inbox.
     ---------------------------------------------------------------------- */
  function contact() {
    var form = document.getElementById("contact-form");
    if (!form) return;
    var status = document.getElementById("form-status");

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var d = new FormData(form);
      var get = function (k) { return (d.get(k) || "").toString().trim(); };
      var name = get("name"), org = get("org"), email = get("email");
      var topic = get("topic"), message = get("message");

      if (!name || !email || !message) {
        status.setAttribute("data-state", "error");
        status.textContent = "Add your name, email and a message before sending.";
        return;
      }

      var subject = "[" + (topic || "Enquiry") + "] " + name + (org ? " - " + org : "");
      var body = "Name: " + name + "\nOrganisation: " + (org || "not given") +
                 "\nEmail: " + email + "\nTopic: " + (topic || "not given") + "\n\n" + message + "\n";
      var to = form.getAttribute("data-mailto") || "hello@acxelinquantum.com";

      window.location.href = "mailto:" + to +
        "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);

      status.removeAttribute("data-state");
      status.textContent = "Opening your mail app with this message ready to send.";
    });
  }

  /* ------------------------------------------------------------------------
     5. Screenshots — placeholder stays until a real file exists
     ---------------------------------------------------------------------- */
  function shots() {
    document.querySelectorAll(".shot-frame img").forEach(function (img) {
      img.addEventListener("error", function () { img.remove(); });
      if (img.complete && img.naturalWidth === 0) img.remove();
    });

    var box = document.getElementById("lightbox");
    if (!box) return;
    var bigImg = box.querySelector("img");
    var bigCap = box.querySelector("figcaption");
    var opener = null;

    function open(frame) {
      var img = frame.querySelector("img");
      if (!img) return;
      opener = frame;
      bigImg.src = img.currentSrc || img.src;
      bigImg.alt = img.alt;
      var cap = frame.closest(".shot") && frame.closest(".shot").querySelector(".shot-cap");
      bigCap.innerHTML = cap ? cap.innerHTML : "";
      bigCap.hidden = !cap;
      box.setAttribute("data-open", "true");
      box.querySelector(".lightbox-close").focus();
    }
    function close() {
      box.setAttribute("data-open", "false");
      bigImg.removeAttribute("src");
      if (opener) { opener.focus(); opener = null; }
    }

    document.querySelectorAll("button.shot-frame").forEach(function (f) {
      f.addEventListener("click", function () { open(f); });
    });
    box.querySelector(".lightbox-close").addEventListener("click", close);
    box.addEventListener("click", function (e) {
      if (e.target === box || e.target.tagName === "FIGURE") close();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && box.getAttribute("data-open") === "true") { e.stopPropagation(); close(); }
    }, true);
  }

  function year() {
    document.querySelectorAll("[data-year]").forEach(function (el) {
      el.textContent = new Date().getFullYear();
    });
  }

  function init() { deck(); enclave(); nav(); contact(); shots(); year(); }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
