/* ==========================================================================
   NadiSehat — Modern Cursor Motion, 3D Tilt Spotlight & Table Animations
   ========================================================================== */

(function () {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- 1. Ambient Cursor Aura + Precision Ring ---------- */
  function initCursorEffects() {
    if (prefersReduced || !hasFinePointer) return;

    const aura = document.createElement("div");
    aura.className = "cursor-aura";
    aura.setAttribute("aria-hidden", "true");

    const ring = document.createElement("div");
    ring.className = "cursor-ring";
    ring.setAttribute("aria-hidden", "true");

    const dot = document.createElement("div");
    dot.className = "cursor-dot";
    dot.setAttribute("aria-hidden", "true");

    document.body.append(aura, ring, dot);

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let ringX = mouseX;
    let ringY = mouseY;
    let auraX = mouseX;
    let auraY = mouseY;
    let visible = false;

    document.addEventListener("mousemove", (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!visible) {
        visible = true;
        aura.style.opacity = "1";
        ring.style.opacity = "1";
        dot.style.opacity = "1";
      }
      dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;

      // Check interactive element under cursor
      const interactive = e.target.closest("a, button, input, select, textarea, .chip, .glass-btn, .modern-table tbody tr, .radar-dot, .trend-dot");
      ring.classList.toggle("is-hovering", Boolean(interactive));
    }, { passive: true });

    document.addEventListener("mousedown", () => ring.classList.add("is-pressed"));
    document.addEventListener("mouseup", () => ring.classList.remove("is-pressed"));

    document.addEventListener("mouseleave", () => {
      visible = false;
      aura.style.opacity = "0";
      ring.style.opacity = "0";
      dot.style.opacity = "0";
    });

    function animate() {
      ringX += (mouseX - ringX) * 0.22;
      ringY += (mouseY - ringY) * 0.22;
      auraX += (mouseX - auraX) * 0.1;
      auraY += (mouseY - auraY) * 0.1;

      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
      aura.style.transform = `translate3d(${auraX}px, ${auraY}px, 0)`;
      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);
  }

  /* ---------- 2. Cursor Spotlight & Subtle 3D Tilt on Cards/Tables ---------- */
  function bindInteractiveCards() {
    if (prefersReduced || !hasFinePointer) return;

    const cards = document.querySelectorAll(
      ".card, .hero-score-card, .big-ring-card, .pillar-mini-card, .history-card, .submit-panel, .chat-box"
    );

    cards.forEach((el) => {
      if (el.dataset.motionBound) return;
      el.dataset.motionBound = "1";
      el.classList.add("motion-surface");

      const enableTilt = el.classList.contains("pillar-mini-card") ||
        el.classList.contains("history-card") ||
        el.classList.contains("hero-score-card") ||
        el.classList.contains("big-ring-card");

      el.addEventListener("mousemove", (e) => {
        const rect = el.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        el.style.setProperty("--mx", `${x}px`);
        el.style.setProperty("--my", `${y}px`);
        el.classList.add("is-lit");

        if (enableTilt) {
          const px = (x / rect.width - 0.5) * 2;
          const py = (y / rect.height - 0.5) * 2;
          const rx = (-py * 3.2).toFixed(2);
          const ry = (px * 3.2).toFixed(2);
          el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-2px)`;
        }
      });

      el.addEventListener("mouseleave", () => {
        el.classList.remove("is-lit");
        if (enableTilt) {
          el.style.transform = "";
        }
      });
    });

    // Cursor row spotlight on modern tables
    document.querySelectorAll(".modern-table tbody tr").forEach((row) => {
      if (row.dataset.rowBound) return;
      row.dataset.rowBound = "1";
      row.addEventListener("mousemove", (e) => {
        const rect = row.getBoundingClientRect();
        row.style.setProperty("--rmx", `${e.clientX - rect.left}px`);
      });
    });

    // Magnetic micro-pull on CTA buttons
    document.querySelectorAll(".btn-submit-lg, .btn-white, .btn-primary").forEach((btn) => {
      if (btn.dataset.magBound) return;
      btn.dataset.magBound = "1";
      btn.addEventListener("mousemove", (e) => {
        const rect = btn.getBoundingClientRect();
        const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 8;
        const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 6;
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${(dy - 1).toFixed(1)}px, 0)`;
      });
      btn.addEventListener("mouseleave", () => {
        btn.style.transform = "";
      });
    });
  }

  /* ---------- 3. Staggered Table Row & List Animations ---------- */
  function animateStaggeredItems() {
    if (prefersReduced) return;

    document.querySelectorAll(".modern-table tbody tr").forEach((row, idx) => {
      row.style.animationDelay = `${Math.min(idx * 45, 360)}ms`;
      row.classList.remove("row-animate");
      void row.offsetWidth;
      row.classList.add("row-animate");
    });

    document.querySelectorAll(".advice-list .advice-item, .log-list .log-item, .history-grid .history-card").forEach((item, idx) => {
      item.style.animationDelay = `${Math.min(idx * 50, 350)}ms`;
      item.classList.remove("item-pop-in");
      void item.offsetWidth;
      item.classList.add("item-pop-in");
    });
  }

  /* ---------- 4. Scroll Reveal & Navbar Elevation ---------- */
  let revealObserver = null;
  function initScrollReveal() {
    const navbar = document.querySelector(".navbar");
    if (navbar) {
      const onScroll = () => navbar.classList.toggle("is-scrolled", window.scrollY > 12);
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }

    if (prefersReduced || !("IntersectionObserver" in window)) return;

    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });

    observeRevealTargets();
  }

  function observeRevealTargets() {
    if (!revealObserver) return;
    document.querySelectorAll(".card, .submit-panel, .modern-table-wrap").forEach((el) => {
      if (el.dataset.revealBound) return;
      el.dataset.revealBound = "1";
      el.classList.add("reveal-up");
      revealObserver.observe(el);
    });
  }

  function refreshMotion() {
    bindInteractiveCards();
    animateStaggeredItems();
    observeRevealTargets();
  }

  window.NadiMotion = {
    refresh: refreshMotion,
    animateRows: animateStaggeredItems
  };

  document.addEventListener("DOMContentLoaded", () => {
    initCursorEffects();
    initScrollReveal();
    refreshMotion();
  });
})();
