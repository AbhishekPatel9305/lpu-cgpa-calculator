/*
 * First-Visit Interactive Tour Guide (v3)
 * Updated for redesigned single-font, 5-route layout (Calculator, Attendance, Analyzer, Rules, Tools).
 */
(function () {
  "use strict";

  const TOUR_KEY = "lpu-tour-done-v1";

  const STEPS = [
    {
      title: "Welcome to LPU CGPA Calculator",
      body: "A quick tour of how to calculate CGPA, track attendance, analyze your marks, and check exam rules.",
      target: null,
      icon: "compass",
    },
    {
      title: "Five focused sections",
      body: "Switch between Calculator, Attendance, Analyzer, Rules, and Tools (grade table, marks simulator, and ETE estimator).",
      target: () => (window.innerWidth <= 680 ? document.querySelector(".mobile-nav") : document.getElementById("route-nav")),
      route: "calculator",
      icon: "grip",
    },
    {
      title: "Start with Add Term or Paste UMS",
      body: "Enter subjects row by row, add a previous completed term from the caret menu, or paste rows straight from UMS.",
      target: () => document.querySelector(".calc-toolbar-3"),
      route: "calculator",
      icon: "plus",
    },
    {
      title: "Export, plan, and backup",
      body: "Open More to copy a summary, export an A4 PDF report, plan a target CGPA, or save a local JSON backup.",
      target: () => document.getElementById("calc-more-menu"),
      route: "calculator",
      icon: "file-pdf",
    },
    {
      title: "Analyze marks from PDF or screenshot",
      body: "Use Analyzer to upload your LPU Marks PDF/screenshot or paste text, then check regular or reappear results locally.",
      target: () =>
        window.innerWidth <= 680
          ? document.querySelector('.mobile-nav a[data-route="checker"]')
          : document.querySelector('#route-nav a[data-route="checker"]'),
      route: "calculator",
      icon: "magnifying-glass-chart",
    },
  ];

  let stepIdx = 0;
  let active = false;
  let backdropEl = null;
  let ringEl = null;
  let popEl = null;
  let settleTimer = null;

  function isDone() {
    try {
      return localStorage.getItem(TOUR_KEY) === "1";
    } catch {
      return true;
    }
  }

  function markDone() {
    try {
      localStorage.setItem(TOUR_KEY, "1");
    } catch {}
  }

  function isElementVisible(el) {
    if (!el) return false;
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function ensureDom() {
    if (backdropEl) return;
    backdropEl = document.createElement("div");
    backdropEl.className = "tour-backdrop hidden no-print";
    backdropEl.setAttribute("aria-hidden", "true");
    backdropEl.addEventListener("click", () => close(true));

    ringEl = document.createElement("div");
    ringEl.className = "tour-ring hidden no-print";
    ringEl.setAttribute("aria-hidden", "true");

    popEl = document.createElement("div");
    popEl.className = "tour-popover hidden no-print";
    popEl.setAttribute("role", "dialog");
    popEl.setAttribute("aria-modal", "true");
    popEl.setAttribute("aria-label", "Tour Guide");

    document.body.append(backdropEl, ringEl, popEl);
  }

  function scrollTargetIntoSafeZone(el) {
    if (!el) return;
    const isFixed = Boolean(el.closest(".topbar, .mobile-nav")) || window.getComputedStyle(el).position === "fixed";
    if (isFixed) return;
    const r = el.getBoundingClientRect();
    const isMobile = window.innerWidth <= 680;
    const headerH = 68;
    const safeBottom = isMobile ? window.innerHeight - 230 : window.innerHeight - 40;
    if (r.top < headerH || r.bottom > safeBottom) {
      const targetDocTop = window.scrollY + r.top - (isMobile ? headerH + 12 : Math.max(headerH + 16, (window.innerHeight - Math.min(r.height, 420)) / 2));
      window.scrollTo({ top: Math.max(0, targetDocTop), behavior: "auto" });
    }
  }

  function positionStep(step) {
    const el = typeof step.target === "function" ? step.target() : null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw <= 680;

    if (!isElementVisible(el)) {
      ringEl.classList.add("hidden");
      backdropEl.classList.remove("is-cutout");
      popEl.classList.remove("is-sheet", "is-sheet-top");
      popEl.classList.add("is-centered");
      popEl.style.top = "";
      popEl.style.left = "";
      return;
    }

    const rect = el.getBoundingClientRect();
    const pad = isMobile ? 4 : 6;
    const rx = Math.max(2, rect.left - pad);
    const ry = Math.max(2, rect.top - pad);
    const rw = Math.min(vw - rx - 2, rect.width + pad * 2);
    const rh = Math.min(vh - ry - 2, rect.height + pad * 2);

    ringEl.classList.remove("hidden");
    backdropEl.classList.add("is-cutout");
    ringEl.style.top = `${ry}px`;
    ringEl.style.left = `${rx}px`;
    ringEl.style.width = `${Math.max(24, rw)}px`;
    ringEl.style.height = `${Math.max(24, rh)}px`;

    popEl.classList.remove("is-centered");
    if (isMobile) {
      popEl.classList.add("is-sheet");
      popEl.style.top = "";
      popEl.style.left = "";
      popEl.classList.toggle("is-sheet-top", ry + rh / 2 > vh * 0.52);
      return;
    }

    popEl.classList.remove("is-sheet", "is-sheet-top");
    const popRect = popEl.getBoundingClientRect();
    const popW = popRect.width || Math.min(350, vw - 28);
    const popH = popRect.height || 185;
    const gap = 14;
    const margin = 14;

    let top = ry + rh + gap;
    let left = rx + rw / 2 - popW / 2;
    if (vh - (ry + rh) < popH + gap + margin && ry >= popH + gap + margin) {
      top = ry - popH - gap;
    } else if (vh - (ry + rh) < popH + gap + margin) {
      top = Math.max(margin, vh - popH - margin);
    }
    top = Math.max(margin, Math.min(vh - popH - margin, top));
    left = Math.max(margin, Math.min(vw - popW - margin, left));

    popEl.style.top = `${top}px`;
    popEl.style.left = `${left}px`;
  }

  function renderStep() {
    const step = STEPS[stepIdx];
    const isFirst = stepIdx === 0;
    const isLast = stepIdx === STEPS.length - 1;

    if (step.route && window.location.hash !== `#/${step.route}`) {
      window.location.hash = `#/${step.route}`;
    }

    const dots = STEPS.map((_, i) => `<span class="tour-dot ${i === stepIdx ? "active" : i < stepIdx ? "done" : ""}"></span>`).join("");
    popEl.innerHTML = `
      <div class="tour-head">
        <span class="tour-step-tag"><svg class="ico" aria-hidden="true"><use href="#ico-${step.icon}"></use></svg> Step ${stepIdx + 1} of ${STEPS.length}</span>
        <button type="button" class="tour-close" id="tour-skip-x" aria-label="Close tour"><svg class="ico ico-times" aria-hidden="true"><use href="#ico-times"></use></svg></button>
      </div>
      <h3>${step.title}</h3>
      <p>${step.body}</p>
      <div class="tour-dots" aria-hidden="true">${dots}</div>
      <div class="tour-foot">
        <button type="button" class="btn btn-sm btn-ghost" id="tour-skip-btn">${isLast ? "Close" : "Skip"}</button>
        <div class="tour-nav-btns">
          ${!isFirst ? `<button type="button" class="btn btn-sm" id="tour-back-btn">Back</button>` : ""}
          <button type="button" class="btn btn-sm btn-primary" id="tour-next-btn">${isFirst ? "Start Tour" : isLast ? "Done" : "Next"}</button>
        </div>
      </div>`;

    const el = typeof step.target === "function" ? step.target() : null;
    scrollTargetIntoSafeZone(el);

    clearTimeout(settleTimer);
    positionStep(step);
    requestAnimationFrame(() => { if (active) positionStep(STEPS[stepIdx]); });
    settleTimer = setTimeout(() => { if (active) positionStep(STEPS[stepIdx]); }, 180);

    document.getElementById("tour-skip-x")?.addEventListener("click", () => close(true));
    document.getElementById("tour-skip-btn")?.addEventListener("click", () => close(true));
    document.getElementById("tour-back-btn")?.addEventListener("click", () => {
      if (stepIdx > 0) { stepIdx -= 1; renderStep(); }
    });
    document.getElementById("tour-next-btn")?.addEventListener("click", () => {
      if (isLast) close(true);
      else { stepIdx += 1; renderStep(); }
    });
    document.getElementById("tour-next-btn")?.focus({ preventScroll: true });
  }

  function onKey(e) {
    if (!active) return;
    if (e.key === "Escape") close(true);
    else if (e.key === "ArrowRight") {
      if (stepIdx < STEPS.length - 1) { stepIdx += 1; renderStep(); }
      else close(true);
    } else if (e.key === "ArrowLeft" && stepIdx > 0) {
      stepIdx -= 1; renderStep();
    }
  }

  function onResizeOrScroll() {
    if (active) positionStep(STEPS[stepIdx]);
  }

  function start(force = false) {
    if (!force && isDone()) return;
    ensureDom();
    stepIdx = 0;
    active = true;
    backdropEl.classList.remove("hidden");
    popEl.classList.remove("hidden");
    renderStep();
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResizeOrScroll);
    window.addEventListener("scroll", onResizeOrScroll, { passive: true });
  }

  function close(save = true) {
    if (!active) return;
    active = false;
    clearTimeout(settleTimer);
    if (save) markDone();
    backdropEl?.classList.add("hidden");
    ringEl?.classList.add("hidden");
    popEl?.classList.add("hidden");
    popEl?.classList.remove("is-centered", "is-sheet", "is-sheet-top");
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResizeOrScroll);
    window.removeEventListener("scroll", onResizeOrScroll);
  }

  function init() {
    let autoTimer = null;
    const cancelAuto = () => {
      if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
      window.removeEventListener("pointerdown", triggerAuto);
      window.removeEventListener("keydown", triggerAuto);
      window.removeEventListener("scroll", triggerAuto);
    };
    const triggerAuto = () => {
      cancelAuto();
      if (!active && !isDone()) start(false);
    };

    document.getElementById("replay-tour-btn")?.addEventListener("click", () => {
      cancelAuto();
      start(true);
    });

    if (!isDone() && !window.matchMedia?.("print").matches) {
      window.addEventListener("pointerdown", triggerAuto, { once: true, passive: true });
      window.addEventListener("keydown", triggerAuto, { once: true, passive: true });
      window.addEventListener("scroll", triggerAuto, { once: true, passive: true });
      autoTimer = setTimeout(triggerAuto, 6000);
    }
  }

  window.startLPUTour = () => start(true);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
