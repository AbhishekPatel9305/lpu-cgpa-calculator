/*
 * First-Visit Interactive Tour Guide
 * Shows ONCE automatically for new visitors (localStorage: lpu-tour-done-v1).
 * Zero external dependencies; Swiss-Editorial spotlight popover; desktop & mobile.
 */
(function () {
  "use strict";

  const TOUR_KEY = "lpu-tour-done-v1";

  const STEPS = [
    {
      title: "Welcome to LPU CGPA Calculator",
      body: "A quick 30-second tour to help you get the most out of your CGPA calculator, attendance guard, passing rules, and marks analyzer.",
      target: null,
      icon: "fa-compass",
    },
    {
      title: "Switch Between 5 Tools",
      body: "Jump anytime between Calculator, Attendance (75% tracker), Passing Rules, Analyzer (PDF/Text marks check), and the Grade Table.",
      target: () => (window.innerWidth <= 680 ? document.querySelector(".mobile-nav") : document.getElementById("route-nav")),
      route: "calculator",
      icon: "fa-grip",
    },
    {
      title: "Add Marks in Seconds",
      body: "Click Add Term for subject-wise marks, Past Term for older TGPA & credits, Paste UMS to bulk import, or Load Sample to preview.",
      target: () => document.querySelector(".controls-primary"),
      route: "calculator",
      icon: "fa-plus",
    },
    {
      title: "Live CGPA, LPU % & Trend",
      body: "Your CGPA dial, official LPU percentage (CGPA × 10), grade distribution, and TGPA trend update instantly as you type. Everything stays saved locally.",
      target: () => document.getElementById("summary-card"),
      route: "calculator",
      icon: "fa-chart-line",
    },
    {
      title: "Copy, PDF & Print Marksheet",
      body: "Add optional Name / Reg No. via Details, copy a formatted subject-wise summary, or export a clean A4 PDF report for your records.",
      target: () => document.querySelector(".controls-actions"),
      route: "calculator",
      icon: "fa-file-pdf",
    },
    {
      title: "Marks Analyzer & Reappear Check",
      body: "Open Analyzer to upload your LPU Marks PDF or screenshot, detect exact course patterns (Objective, Theory, Practical, Mixed), and check Reappear requirements.",
      target: () =>
        window.innerWidth <= 680
          ? document.querySelector('.mobile-nav a[data-route="checker"]')
          : document.querySelector('#route-nav a[data-route="checker"]'),
      route: "calculator",
      icon: "fa-magnifying-glass-chart",
    },
  ];

  let stepIdx = 0;
  let active = false;
  let backdropEl = null;
  let ringEl = null;
  let popEl = null;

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

  function positionStep(step) {
    const el = typeof step.target === "function" ? step.target() : null;
    const isMobile = window.innerWidth <= 680;
    const visibleTarget = el && el.offsetParent !== null && el.getBoundingClientRect().width > 0;

    if (!visibleTarget) {
      ringEl.classList.add("hidden");
      backdropEl.classList.remove("is-cutout");
      popEl.classList.remove("is-sheet");
      popEl.classList.add("is-centered");
      popEl.style.top = "";
      popEl.style.left = "";
      return;
    }

    const rect = el.getBoundingClientRect();
    const pad = 6;
    ringEl.classList.remove("hidden");
    backdropEl.classList.add("is-cutout");
    ringEl.style.top = `${Math.max(4, rect.top - pad)}px`;
    ringEl.style.left = `${Math.max(4, rect.left - pad)}px`;
    ringEl.style.width = `${Math.min(window.innerWidth - 8, rect.width + pad * 2)}px`;
    ringEl.style.height = `${Math.min(window.innerHeight - 8, rect.height + pad * 2)}px`;

    popEl.classList.remove("is-centered");
    if (isMobile) {
      popEl.classList.add("is-sheet");
      popEl.style.top = "";
      popEl.style.left = "";
      // Place sheet at top if spotlighted element is near the bottom (e.g. mobile bottom nav)
      popEl.classList.toggle("is-sheet-top", rect.bottom > window.innerHeight - 170);
      return;
    }

    popEl.classList.remove("is-sheet", "is-sheet-top");
    const popW = Math.min(350, window.innerWidth - 28);
    const popH = popEl.offsetHeight || 195;
    let top = rect.bottom + 14;
    if (top + popH > window.innerHeight - 16) {
      top = Math.max(16, rect.top - popH - 14);
    }
    let left = rect.left + rect.width / 2 - popW / 2;
    left = Math.max(14, Math.min(window.innerWidth - popW - 14, left));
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
        <span class="tour-step-tag"><i class="fas ${step.icon}"></i> Step ${stepIdx + 1} of ${STEPS.length}</span>
        <button type="button" class="tour-close" id="tour-skip-x" aria-label="Close tour"><i class="fas fa-times"></i></button>
      </div>
      <h3>${step.title}</h3>
      <p>${step.body}</p>
      <div class="tour-dots" aria-hidden="true">${dots}</div>
      <div class="tour-foot">
        <button type="button" class="btn btn-xs btn-ghost" id="tour-skip-btn">${isLast ? "Close" : "Skip"}</button>
        <div class="tour-nav-btns">
          ${!isFirst ? `<button type="button" class="btn btn-xs" id="tour-back-btn">Back</button>` : ""}
          <button type="button" class="btn btn-xs btn-primary" id="tour-next-btn">${isFirst ? "Start Tour" : isLast ? "Done" : "Next"}</button>
        </div>
      </div>`;

    const el = typeof step.target === "function" ? step.target() : null;
    if (el && el.scrollIntoView) {
      try {
        const r = el.getBoundingClientRect();
        const isFixed = getComputedStyle(el).position === "fixed" || (el.closest(".mobile-nav") !== null);
        if (!isFixed && (r.top < 72 || r.bottom > window.innerHeight - 90)) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      } catch {}
    }

    positionStep(step);
    setTimeout(() => {
      if (active) positionStep(STEPS[stepIdx]);
    }, 240);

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
    if (save) markDone();
    backdropEl?.classList.add("hidden");
    ringEl?.classList.add("hidden");
    popEl?.classList.add("hidden");
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResizeOrScroll);
    window.removeEventListener("scroll", onResizeOrScroll);
  }

  function init() {
    document.getElementById("replay-tour-btn")?.addEventListener("click", () => {
      start(true);
    });

    // Show automatically ONLY once on first visit (skip if printing)
    if (!isDone() && !window.matchMedia?.("print").matches) {
      setTimeout(() => start(false), 700);
    }
  }

  window.startLPUTour = () => start(true);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
