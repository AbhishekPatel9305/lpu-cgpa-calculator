/*
 * First-Visit Interactive Tour Guide (v2)
 * Shows ONCE automatically for new visitors (localStorage: lpu-tour-done-v1).
 * Fixes fixed-element visibility detection (offsetParent === null), tall-target
 * side placement on desktop, and collision-free top/bottom sheet on mobile.
 */
(function () {
  "use strict";

  const TOUR_KEY = "lpu-tour-done-v1";

  const STEPS = [
    {
      title: "Welcome to LPU CGPA Calculator",
      body: "A quick 30-second tour to show you how to calculate CGPA, check 75% attendance, read passing rules, and analyze your marks.",
      target: null,
      icon: "compass",
    },
    {
      title: "Switch Between 5 Tools",
      body: "Jump anytime between Calculator, Attendance (75% tracker), Passing Rules, Analyzer (PDF/Text marks check), and the Grade Table.",
      target: () => (window.innerWidth <= 680 ? document.querySelector(".mobile-nav") : document.getElementById("route-nav")),
      route: "calculator",
      icon: "grip",
    },
    {
      title: "Add Marks in Seconds",
      body: "Tap Add Term for subject-wise marks, Previous Term for older TGPA & credits, Paste UMS to bulk import, or Load Sample to preview.",
      target: () => document.querySelector(".controls-primary"),
      route: "calculator",
      icon: "plus",
    },
    {
      title: "Live CGPA, LPU % & Trend",
      body: "Your CGPA dial, official LPU percentage (CGPA × 10), grade mix, and TGPA trend update live as you type. Everything saves locally.",
      target: () => document.getElementById("summary-card"),
      route: "calculator",
      icon: "chart-line",
    },
    {
      title: "Copy, PDF & Print Marksheet",
      body: "Add optional Name / Reg No. via Details, copy a clean subject-wise summary, or export an A4 PDF report for your records.",
      target: () => document.querySelector(".controls-actions"),
      route: "calculator",
      icon: "file-pdf",
    },
    {
      title: "Marks Analyzer & Reappear Check",
      body: "Open Analyzer to upload your LPU Marks PDF or screenshot, detect exact course patterns (Objective, Theory, Practical, Mixed), and check Reappear requirements.",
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
    popEl.setAttribute("aria-label", "Website Tour Guide");

    document.body.append(backdropEl, ringEl, popEl);
  }

  function scrollTargetIntoSafeZone(el) {
    if (!el) return;
    const isFixed = Boolean(el.closest(".topbar, .mobile-nav")) || window.getComputedStyle(el).position === "fixed";
    if (isFixed) return;

    const r = el.getBoundingClientRect();
    const isMobile = window.innerWidth <= 680;
    const headerH = 66;
    const safeBottom = isMobile ? window.innerHeight - 230 : window.innerHeight - 40;

    // Only scroll if target is outside the comfortable visible band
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
      popEl.style.right = "";
      popEl.style.bottom = "";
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
    popEl.style.right = "";
    popEl.style.bottom = "";

    if (isMobile) {
      popEl.classList.add("is-sheet");
      popEl.style.top = "";
      popEl.style.left = "";
      // Dock sheet at the TOP whenever the target occupies the lower half of the phone screen
      const targetMid = ry + rh / 2;
      popEl.classList.toggle("is-sheet-top", targetMid > vh * 0.52);
      return;
    }

    // Desktop smart placement: prefer below, then above, then side (for tall cards like #summary-card)
    popEl.classList.remove("is-sheet", "is-sheet-top");
    const popRect = popEl.getBoundingClientRect();
    const popW = popRect.width || Math.min(350, vw - 28);
    const popH = popRect.height || 195;
    const gap = 14;
    const margin = 14;

    const spaceBelow = vh - (ry + rh);
    const spaceAbove = ry;
    const spaceLeft = rx;
    const spaceRight = vw - (rx + rw);

    let top = 0;
    let left = 0;

    if (spaceBelow >= popH + gap + margin) {
      top = ry + rh + gap;
      left = rx + rw / 2 - popW / 2;
    } else if (spaceAbove >= popH + gap + margin) {
      top = ry - popH - gap;
      left = rx + rw / 2 - popW / 2;
    } else if (spaceLeft >= popW + gap + margin) {
      left = rx - popW - gap;
      top = Math.max(margin, Math.min(vh - popH - margin, ry + Math.min(rh, vh - ry) / 2 - popH / 2));
    } else if (spaceRight >= popW + gap + margin) {
      left = rx + rw + gap;
      top = Math.max(margin, Math.min(vh - popH - margin, ry + Math.min(rh, vh - ry) / 2 - popH / 2));
    } else {
      // Fallback: clean bottom-center within viewport
      top = Math.max(margin, vh - popH - margin);
      left = (vw - popW) / 2;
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

    // Measure after DOM layout settles
    clearTimeout(settleTimer);
    positionStep(step);
    requestAnimationFrame(() => {
      if (active) positionStep(STEPS[stepIdx]);
    });
    settleTimer = setTimeout(() => {
      if (active) positionStep(STEPS[stepIdx]);
    }, 180);

    document.getElementById("tour-skip-x")?.addEventListener("click", () => close(true));
    document.getElementById("tour-skip-btn")?.addEventListener("click", () => close(true));
    document.getElementById("tour-back-btn")?.addEventListener("click", () => {
      if (stepIdx > 0) {
        stepIdx -= 1;
        renderStep();
      }
    });
    document.getElementById("tour-next-btn")?.addEventListener("click", () => {
      if (isLast) close(true);
      else {
        stepIdx += 1;
        renderStep();
      }
    });
    document.getElementById("tour-next-btn")?.focus({ preventScroll: true });
  }

  function onKey(e) {
    if (!active) return;
    if (e.key === "Escape") close(true);
    else if (e.key === "ArrowRight") {
      if (stepIdx < STEPS.length - 1) {
        stepIdx += 1;
        renderStep();
      } else close(true);
    } else if (e.key === "ArrowLeft" && stepIdx > 0) {
      stepIdx -= 1;
      renderStep();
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
      if (autoTimer) {
        clearTimeout(autoTimer);
        autoTimer = null;
      }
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

    // Show automatically ONLY once on first visit — deferred until first interaction
    // or idle delay so initial paint / LCP stays focused on the calculator hero.
    if (!isDone() && !window.matchMedia?.("print").matches) {
      window.addEventListener("pointerdown", triggerAuto, { once: true, passive: true });
      window.addEventListener("keydown", triggerAuto, { once: true, passive: true });
      window.addEventListener("scroll", triggerAuto, { once: true, passive: true });
      autoTimer = setTimeout(triggerAuto, 4500);
    }
  }

  window.startLPUTour = () => start(true);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
