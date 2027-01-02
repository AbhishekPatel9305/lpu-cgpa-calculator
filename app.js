import { escapeHtml, copyWithFallback, setButtonBusy } from "./modules/dom.js";
import { readJson, writeJson, downloadJsonFile } from "./modules/storage.js";
import { renderTrendChart as drawTrendChart, renderGradeDistribution as drawGradeDistribution } from "./modules/charts.js";
import { exportFormattedPdfDoc } from "./modules/pdf-export.js";

function bootApp() {
  const core = window.LPUCore;
  window.LPU_APP_VERSION = "v2.4";
  const STORAGE_KEY = "lpu-cgpa-calculator-v3";
  const THEME_KEY = "lpu-cgpa-theme";
  const COURSES_KEY = "lpu-attendance-v1";
  const PROFILE_KEY = "lpu-report-profile-v1";
  const ROUTES = ["calculator", "attendance", "checker", "guidelines", "tools"];
  const PAGE_TITLES = {
    calculator: "LPU CGPA Calculator",
    attendance: "Attendance | LPU CGPA Calculator",
    checker: "Analyzer | LPU CGPA Calculator",
    guidelines: "Rules | LPU CGPA Calculator",
    tools: "Tools | LPU CGPA Calculator",
  };
  const CIRCUMFERENCE = 2 * Math.PI * 56;

  const semestersContainer = document.getElementById("semesters-container");
  const semesterTemplate = document.getElementById("semester-template");
  const quickTermTemplate = document.getElementById("quick-term-template");
  const subjectRowTemplate = document.getElementById("subject-row-template");

  const statusPill = document.getElementById("standing-pill");
  const failCountBadge = document.getElementById("fail-count-badge");
  const insightEl = document.getElementById("live-insight");

  const toastEl = document.getElementById("toast");
  const toastMsgEl = document.getElementById("toast-msg");
  const undoBtn = document.getElementById("undo-btn");

  const cmdBackdrop = document.getElementById("cmd-backdrop");
  const cmdInput = document.getElementById("cmd-input");
  const cmdList = document.getElementById("cmd-list");

  let undoCallback = null;
  let toastTimer = null;
  let celebratedDistinction = false;
  let chartGoal = 8.0;
  let latestOverall = core.computeOverall([]);
  let courses = loadCourses();
  let studentProfile = loadProfile();

  function loadProfile() {
    const p = readJson(PROFILE_KEY, null);
    if (p && typeof p === "object") return { name: String(p.name || "").trim(), reg: String(p.reg || "").trim() };
    return { name: "", reg: "" };
  }
  function saveProfile() {
    writeJson(PROFILE_KEY, studentProfile);
  }

  function moveNavGlider() {
    const nav = document.getElementById("route-nav");
    const glider = document.getElementById("nav-glider");
    const active = nav?.querySelector(".route-link.active");
    if (!nav || !glider || !active || active.offsetWidth === 0) return;
    glider.style.width = `${active.offsetWidth}px`;
    glider.style.transform = `translateX(${active.offsetLeft}px)`;
  }
  window.addEventListener("resize", moveNavGlider);

  // ================= TOAST & CONFETTI =================
  function showToast(message, onUndo = null) {
    toastMsgEl.textContent = message;
    undoCallback = onUndo;
    undoBtn.classList.toggle("hidden", !onUndo);
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add("hidden");
      undoCallback = null;
    }, 4500);
  }
  window.showLPUToast = showToast;

  // Modal focus-restore & focus-trap helper
  let lastFocusedEl = null;
  function getActiveModal() {
    return ["confirm-backdrop", "trust-backdrop", "planner-backdrop", "backlog-backdrop", "ums-backdrop", "info-backdrop", "cmd-backdrop"]
      .map((id) => document.getElementById(id))
      .find((el) => el && !el.classList.contains("hidden")) || null;
  }
  function rememberModalTrigger() {
    if (document.activeElement instanceof HTMLElement) lastFocusedEl = document.activeElement;
  }
  function restoreModalFocus() {
    const el = lastFocusedEl;
    lastFocusedEl = null;
    if (el && document.contains(el)) {
      requestAnimationFrame(() => el.focus({ preventScroll: true }));
    }
  }
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const modal = getActiveModal();
    if (!modal) return;
    const focusables = [...modal.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });

  // Custom accessible confirmation modal (replaces native window.confirm)
  const confirmBackdrop = document.getElementById("confirm-backdrop");
  let confirmResolver = null;
  function openConfirm(title, message, okLabel = "Confirm") {
    if (!confirmBackdrop) return Promise.resolve(false);
    rememberModalTrigger();
    document.getElementById("confirm-title").textContent = title;
    document.getElementById("confirm-desc").textContent = message;
    const okBtn = document.getElementById("confirm-ok-btn");
    if (okBtn) okBtn.textContent = okLabel;
    confirmBackdrop.classList.remove("hidden");
    okBtn?.focus();
    return new Promise((resolve) => {
      confirmResolver = resolve;
    });
  }
  function closeConfirm(result) {
    if (confirmBackdrop) confirmBackdrop.classList.add("hidden");
    restoreModalFocus();
    if (confirmResolver) {
      const r = confirmResolver;
      confirmResolver = null;
      r(result);
    }
  }
  document.getElementById("confirm-ok-btn")?.addEventListener("click", () => closeConfirm(true));
  document.getElementById("confirm-cancel-btn")?.addEventListener("click", () => closeConfirm(false));
  document.getElementById("confirm-close-btn")?.addEventListener("click", () => closeConfirm(false));
  confirmBackdrop?.addEventListener("click", (e) => { if (e.target === confirmBackdrop) closeConfirm(false); });

  undoBtn.addEventListener("click", () => {
    if (undoCallback) {
      const fn = undoCallback;
      undoCallback = null;
      fn();
    }
    toastEl.classList.add("hidden");
  });

  function burstDistinctionConfetti() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ["#e86a2a", "#f59e0b", "#10b981", "#3b82f6", "#64748b"];
    const pieces = Array.from({ length: 54 }, () => ({
      x: canvas.width * (0.2 + Math.random() * 0.6),
      y: canvas.height * 0.16,
      vx: (Math.random() - 0.5) * 9.5,
      vy: -5.5 - Math.random() * 6,
      size: 5 + Math.random() * 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.24,
      life: 1,
    }));
    let frame = 0;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.26;
        p.rot += p.vr;
        p.life -= 0.015;
        if (p.life <= 0) return;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      });
      frame += 1;
      if (frame < 88 && pieces.some((p) => p.life > 0)) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(tick);
  }

  // Smooth dial number tween
  const numCache = new Map();
  function tweenNumber(el, target, decimals = 2, suffix = "") {
    if (!el) return;
    if (target === null || !Number.isFinite(target)) {
      numCache.delete(el.id);
      el.textContent = "--";
      return;
    }
    const prev = numCache.get(el.id);
    if (prev === undefined || Math.abs(prev - target) < 0.005) {
      numCache.set(el.id, target);
      el.textContent = `${target.toFixed(decimals)}${suffix}`;
      return;
    }
    const start = performance.now();
    const dur = 240;
    numCache.set(el.id, target);
    function step(now) {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = `${(prev + (target - prev) * eased).toFixed(decimals)}${suffix}`;
      if (t < 1 && numCache.get(el.id) === target) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // ================= 5-ROUTE HASH ROUTER =================
  function parseRoute() {
    const raw = (window.location.hash || "").replace(/^#\/?/, "").split("?")[0].trim().toLowerCase();
    if (raw === "grades") return "tools";
    return ROUTES.includes(raw) ? raw : "calculator";
  }

  let hasNavigatedOnce = false;
  function navigate(route, updateHash = true) {
    const normalized = route === "grades" ? "tools" : route;
    const target = ROUTES.includes(normalized) ? normalized : "calculator";
    const isFirst = !hasNavigatedOnce;
    hasNavigatedOnce = true;
    if (updateHash && window.location.hash !== `#/${target}`) {
      window.location.hash = `#/${target}`;
    }
    document.querySelectorAll(".page-view").forEach((view) => {
      const show = view.dataset.view === target;
      view.classList.toggle("hidden", !show);
      if (show && !isFirst) {
        view.style.animation = "none";
        void view.offsetWidth;
        view.style.animation = "";
      }
    });
    document.querySelectorAll("[data-route]").forEach((link) => {
      if (link.classList.contains("route-link") || link.closest(".mobile-nav")) {
        const isCurrent = link.dataset.route === target;
        link.classList.toggle("active", isCurrent);
        if (isCurrent) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      }
    });
    if (isFirst) {
      requestAnimationFrame(() => requestAnimationFrame(moveNavGlider));
    } else {
      requestAnimationFrame(moveNavGlider);
    }
    document.title = latestOverall?.hasData
      ? `${latestOverall.cgpa.toFixed(2)} CGPA · LPU Calculator`
      : (PAGE_TITLES[target] || PAGE_TITLES.calculator);
    if (target !== "calculator") document.getElementById("mob-cgpa-chip")?.classList.remove("is-visible");
    if (!isFirst) {
      window.scrollTo({ top: 0, behavior: "auto" });
      const activeView = document.getElementById(`view-${target}`);
      const h1 = activeView?.querySelector("h1");
      if (h1) {
        h1.setAttribute("tabindex", "-1");
        requestAnimationFrame(() => h1.focus({ preventScroll: true }));
      }
    }

    if (target === "attendance") {
      updateAttendanceUI();
      renderCourseTracker();
    } else if (target === "checker") {
      if (typeof window.refreshLPUAnalyzer === "function") window.refreshLPUAnalyzer();
    } else if (target === "tools") {
      updateGradeExplorer();
      updateEteTargetUI();
    }
  }

  window.addEventListener("hashchange", () => navigate(parseRoute(), false));

  document.addEventListener("click", (e) => {
    const link = e.target.closest("a[data-route]");
    if (!link) return;
    const r = link.dataset.route === "grades" ? "tools" : link.dataset.route;
    if (ROUTES.includes(r)) {
      e.preventDefault();
      navigate(r, true);
    }
  });

  // Keyboard arrow navigation inside top route nav
  const topNavLinks = [...document.querySelectorAll("#route-nav .route-link")];
  topNavLinks.forEach((link, idx) => {
    link.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const next = (idx + (e.key === "ArrowRight" ? 1 : -1) + topNavLinks.length) % topNavLinks.length;
      topNavLinks[next].focus();
    });
  });

  // ================= SERIALIZATION & VALIDATION =================
  function normalizeGradeValue(raw) {
    const v = String(raw ?? "10").trim().toUpperCase();
    if (v === "0" || v === "E") return "E";
    if (["F", "G", "M", "I", "R", "S", "U"].includes(v)) return v;
    const allowed = ["10", "9", "8", "7", "6", "5", "4"];
    return allowed.includes(v) ? v : "10";
  }

  function serializeData() {
    return [...semestersContainer.querySelectorAll(".semester-card")].map((card) => {
      const collapsed = card.classList.contains("is-collapsed");
      const rawTn = card.querySelector(".term-select")?.value;
      const termNumber = core.normalizeTermNumber(rawTn);
      if (card.dataset.mode === "quick") {
        const entry = {
          mode: "quick",
          collapsed,
          tgpa: card.querySelector(".quick-tgpa").value,
          credits: card.querySelector(".quick-credits").value,
        };
        if (termNumber !== null) entry.termNumber = termNumber;
        return entry;
      }
      const entry = {
        mode: "detailed",
        collapsed,
        subjects: [...card.querySelectorAll(".subject-row")].map((row) => ({
          name: row.querySelector(".subject-name").value,
          credits: row.querySelector(".credit-input").value,
          type: row.querySelector(".input-type-selector").value,
          marks: row.querySelector(".marks-input").value,
          grade: row.querySelector(".grade-select").value,
        })),
      };
      if (termNumber !== null) entry.termNumber = termNumber;
      return entry;
    });
  }

  let storageWarned = false;
  function saveData(prefetchedTerms) {
    const data = Array.isArray(prefetchedTerms) ? prefetchedTerms : serializeData();
    const ok = writeJson(STORAGE_KEY, data);
    const lbl = document.getElementById("last-saved-label");
    if (ok) {
      if (lbl) lbl.textContent = `Saved ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    } else {
      if (lbl) lbl.textContent = "Save failed";
      if (!storageWarned) {
        storageWarned = true;
        showToast("Could not save — browser storage is blocked. Export a backup before closing this tab.");
      }
    }
    return ok;
  }

  function validateInput(input, min, max, label) {
    const raw = input.value.trim();
    if (raw === "") {
      input.setCustomValidity("");
      input.removeAttribute("aria-invalid");
      return;
    }
    const v = Number(raw);
    if (!Number.isFinite(v) || v < min || v > max) {
      input.setCustomValidity(`${label} must be between ${min} and ${max}.`);
      input.setAttribute("aria-invalid", "true");
    } else {
      input.setCustomValidity("");
      input.removeAttribute("aria-invalid");
    }
  }

  function syncTermSelectOptions() {
    const cards = [...semestersContainer.querySelectorAll(".semester-card")];
    const used = new Map();
    cards.forEach((card, i) => {
      const sel = card.querySelector(".term-select");
      const n = core.normalizeTermNumber(sel?.value);
      if (n !== null) used.set(n, i);
    });
    cards.forEach((card, i) => {
      const sel = card.querySelector(".term-select");
      if (!sel) return;
      [...sel.options].forEach((opt) => {
        if (!opt.value) {
          opt.disabled = false;
          return;
        }
        const n = Number(opt.value);
        const owner = used.get(n);
        opt.disabled = owner !== undefined && owner !== i;
      });
    });
  }

  function renumberSemesters() {
    const cards = [...semestersContainer.querySelectorAll(".semester-card")];
    const terms = serializeData();
    const labels = core.resolveTermLabels(terms);
    const jump = document.getElementById("term-jump-strip");
    cards.forEach((card, i) => {
      card.id = `term-card-${i + 1}`;
      const numEl = card.querySelector(".semester-number");
      if (numEl) numEl.textContent = labels[i]?.label || `Term ${i + 1}`;
    });
    syncTermSelectOptions();
    document.getElementById("live-terms").textContent = String(cards.length);
    if (jump) {
      jump.classList.toggle("hidden", cards.length < 2);
      jump.innerHTML = "";
      if (cards.length >= 2) {
        const lbl = document.createElement("small");
        lbl.textContent = "Jump:";
        jump.appendChild(lbl);
        cards.forEach((card, i) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "jump-chip";
          btn.textContent = labels[i]?.short || `T${i + 1}`;
          btn.addEventListener("click", () => {
            card.classList.remove("is-collapsed");
            card.scrollIntoView({ behavior: "smooth", block: "center" });
          });
          jump.appendChild(btn);
        });
      }
    }
  }

  function wireCardHeaderActions(card) {
    const toggleBtn = card.querySelector(".term-title-btn");
    toggleBtn.setAttribute("aria-expanded", String(!card.classList.contains("is-collapsed")));
    toggleBtn.addEventListener("click", () => {
      const collapsed = card.classList.toggle("is-collapsed");
      toggleBtn.setAttribute("aria-expanded", String(!collapsed));
      saveData();
    });

    const termSel = card.querySelector(".term-select");
    if (termSel) {
      termSel.addEventListener("change", () => {
        const val = core.normalizeTermNumber(termSel.value);
        if (val !== null) {
          const cards = [...semestersContainer.querySelectorAll(".semester-card")];
          const conflict = cards.some((other) => other !== card && core.normalizeTermNumber(other.querySelector(".term-select")?.value) === val);
          if (conflict) {
            termSel.value = "";
            showToast(`Term ${val} is already selected on another card.`);
          }
        }
        renumberSemesters();
        saveData(recomputeAll());
      });
    }

    const dupBtn = card.querySelector(".duplicate-semester");
    if (dupBtn) {
      dupBtn.addEventListener("click", () => {
        const snapshot = serializeData();
        const idx = [...semestersContainer.querySelectorAll(".semester-card")].indexOf(card);
        const copy = JSON.parse(JSON.stringify(snapshot[idx]));
        copy.collapsed = false;
        delete copy.termNumber; // prevent duplicate term selection
        snapshot.splice(idx + 1, 0, copy);
        restoreFromData(snapshot);
        saveData();
        showToast("Term duplicated.");
      });
    }

    card.querySelector(".delete-semester").addEventListener("click", () => {
      const snapshot = serializeData();
      card.remove();
      renumberSemesters();
      recomputeAll();
      saveData();
      showToast("Term removed.", () => {
        restoreFromData(snapshot);
        saveData();
      });
    });
  }

  function addQuickTerm(saved = null) {
    const card = quickTermTemplate.content.cloneNode(true).querySelector(".semester-card");
    card.dataset.mode = "quick";
    if (saved?.collapsed) card.classList.add("is-collapsed");

    const termSel = card.querySelector(".term-select");
    const savedTn = core.normalizeTermNumber(saved?.termNumber);
    if (termSel && savedTn !== null) termSel.value = String(savedTn);

    const tgpaInput = card.querySelector(".quick-tgpa");
    const creditsInput = card.querySelector(".quick-credits");
    if (saved) {
      tgpaInput.value = saved.tgpa ?? "";
      creditsInput.value = saved.credits ?? "";
    }

    const errEl = card.querySelector(".quick-row-error");
    const updateQuickErrors = () => {
      validateInput(tgpaInput, 0, 10, "TGPA");
      validateInput(creditsInput, 1, 60, "Credits");
      if (errEl) {
        const msgs = [tgpaInput.validationMessage, creditsInput.validationMessage].filter(Boolean);
        errEl.textContent = msgs.join(" · ");
      }
    };
    const onEdit = () => {
      updateQuickErrors();
      const terms = recomputeAll();
      saveData(terms);
    };
    tgpaInput.addEventListener("input", onEdit);
    creditsInput.addEventListener("input", onEdit);
    updateQuickErrors();
    wireCardHeaderActions(card);
    semestersContainer.appendChild(card);
    renumberSemesters();
    return card;
  }

  function addSemester(subjects = null, collapsed = false, termNumber = null) {
    const card = semesterTemplate.content.cloneNode(true).querySelector(".semester-card");
    card.dataset.mode = "detailed";
    if (collapsed) card.classList.add("is-collapsed");

    const termSel = card.querySelector(".term-select");
    const validTn = core.normalizeTermNumber(termNumber);
    if (termSel && validTn !== null) termSel.value = String(validTn);

    const listEl = card.querySelector(".subjects-list");
    card.querySelector(".add-subject-btn").addEventListener("click", () => {
      const row = addSubject(listEl, card);
      row.querySelector(".subject-name").focus();
      recomputeAll();
      saveData();
    });

    wireCardHeaderActions(card);
    semestersContainer.appendChild(card);
    renumberSemesters();

    if (Array.isArray(subjects) && subjects.length) {
      subjects.forEach((s) => addSubject(listEl, card, s));
    } else if (!subjects) {
      addSubject(listEl, card);
    }
    return card;
  }

  function addSubject(listEl, card, saved = null, placeholderHint = null) {
    const row = subjectRowTemplate.content.cloneNode(true).querySelector(".subject-row");
    const nameInput = row.querySelector(".subject-name");
    const creditInput = row.querySelector(".credit-input");
    const marksInput = row.querySelector(".marks-input");
    const gradeSelect = row.querySelector(".grade-select");
    const typeSelector = row.querySelector(".input-type-selector");

    // NEVER prefill "Subject 1" as real value — use placeholder so typing replaces it instantly!
    nameInput.placeholder = placeholderHint || "Write subject code e.g. CSE111";
    const savedName = saved && typeof saved.name === "string" ? saved.name : "";
    nameInput.value = savedName;

    if (saved) {
      creditInput.value = saved.credits ?? "";
      typeSelector.value = saved.type === "grade" ? "grade" : "marks";
      marksInput.value = saved.marks ?? "";
      gradeSelect.value = normalizeGradeValue(saved.grade);
    }

    const syncMode = () => {
      const isGrade = typeSelector.value === "grade";
      marksInput.classList.toggle("hidden", isGrade);
      gradeSelect.classList.toggle("hidden", !isGrade);
    };
    syncMode();

    typeSelector.addEventListener("change", () => {
      syncMode();
      recomputeAll();
      saveData();
    });

    nameInput.addEventListener("blur", () => {
      const trimmed = nameInput.value.trim();
      if (/^[a-z]{2,4}\s*-?\d{3}[a-z]?$/i.test(trimmed)) {
        const formatted = trimmed.replace(/\s+/g, "").toUpperCase();
        if (formatted !== nameInput.value) {
          nameInput.value = formatted;
          saveData();
        }
      }
    });

    [nameInput, creditInput, marksInput, gradeSelect].forEach((input) => {
      const handle = () => {
        if (input === creditInput) validateInput(input, 0, 10, "Credits");
        if (input === marksInput) validateInput(input, 0, 100, "Marks");
        const errEl = row.querySelector(".row-error");
        if (errEl) {
          const msgs = [];
          if (creditInput.getAttribute("aria-invalid") === "true") msgs.push("Credits: 0–10");
          if (typeSelector.value === "marks" && marksInput.getAttribute("aria-invalid") === "true") msgs.push("Marks: 0–100");
          errEl.textContent = msgs.join(" · ");
        }
        saveData(recomputeAll());
      };
      input.addEventListener("input", handle);
      input.addEventListener("change", handle);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && (input === marksInput || input === creditInput)) {
          e.preventDefault();
          const next = addSubject(listEl, card);
          next.querySelector(".subject-name").focus();
          recomputeAll();
          saveData();
        }
      });
    });

    row.querySelector(".delete-subject").addEventListener("click", () => {
      const snapshot = serializeData();
      row.remove();
      recomputeAll();
      saveData();
      showToast("Subject removed.", () => {
        restoreFromData(snapshot);
        saveData();
      });
    });

    listEl.appendChild(row);
    return row;
  }

  // ================= MAIN RECOMPUTE & CHARTS =================
  function recomputeAll() {
    const terms = serializeData();
    const overall = core.computeOverall(terms);
    latestOverall = overall;

    const cards = [...semestersContainer.querySelectorAll(".semester-card")];
    cards.forEach((card, i) => {
      const res = overall.termResults[i];
      card.querySelector(".sgpa-value").textContent = res.valid ? res.tgpa.toFixed(2) : "--";
      if (card.dataset.mode === "detailed") {
        const subCount = card.querySelectorAll(".subject-row").length;
        card.querySelector(".term-meta").textContent = res.credits > 0 ? `${subCount} subj · ${res.credits} cr` : `${subCount} subj`;
      } else {
        card.querySelector(".term-meta").textContent = res.credits > 0 ? `${res.credits} cr` : "";
      }

      if (card.dataset.mode === "detailed") {
        card.querySelectorAll(".subject-row").forEach((row) => {
          const type = row.querySelector(".input-type-selector").value;
          const mRaw = row.querySelector(".marks-input").value.trim();
          const cRaw = row.querySelector(".credit-input").value.trim();
          const indicator = row.querySelector(".fail-indicator");
          let flagText = "";
          let isIncomplete = false;

          if (cRaw !== "" && Number(cRaw) >= 0.5) {
            if (type === "marks" && mRaw !== "") {
              const m = Number(mRaw);
              if (Number.isFinite(m) && m >= 0 && m < 40) flagText = "REAPPEAR (E)";
            } else if (type === "grade") {
              const parsed = core.parseGradeSelection(row.querySelector(".grade-select").value);
              if (parsed?.isZero) {
                flagText = parsed.flag;
                isIncomplete = parsed.letter === "I" || parsed.letter === "M";
              } else if (parsed?.excluded) {
                flagText = parsed.flag;
                isIncomplete = true;
              }
            }
          }

          row.classList.toggle("is-fail", Boolean(flagText) && !isIncomplete);
          row.classList.toggle("is-incomplete", Boolean(flagText) && isIncomplete);
          indicator.textContent = flagText;
        });
      }
    });

    const has = overall.hasData;
    const cgpaEl = document.getElementById("live-cgpa");
    const prevCgpaTxt = cgpaEl.textContent;
    tweenNumber(cgpaEl, has ? overall.cgpa : null, 2);
    if (has && prevCgpaTxt !== overall.cgpa.toFixed(2)) {
      cgpaEl.classList.remove("stat-pop");
      void cgpaEl.offsetWidth;
      cgpaEl.classList.add("stat-pop");
    }
    tweenNumber(document.getElementById("live-tgpa"), overall.tgpa !== null ? overall.tgpa : null, 2);
    const liveTgpaLabel = document.getElementById("live-tgpa-label");
    if (liveTgpaLabel) liveTgpaLabel.textContent = overall.isLatestEmpty ? "Last valid TGPA" : "Term TGPA";
    tweenNumber(document.getElementById("live-pct"), has ? overall.percentage : null, 1, "%");
    document.getElementById("live-credits").textContent = has ? String(overall.totalCredits) : "--";
    const mobChip = document.getElementById("mob-cgpa-chip");
    if (mobChip) mobChip.textContent = has ? `${overall.cgpa.toFixed(2)} CGPA` : "CGPA --";
    document.title = has
      ? `${overall.cgpa.toFixed(2)} CGPA · LPU Calculator`
      : (PAGE_TITLES[parseRoute()] || PAGE_TITLES.calculator);
    const warnBox = document.getElementById("invalid-row-warning");
    if (overall.skippedInvalidRows > 0) {
      insightEl.textContent = `${overall.skippedInvalidRows} invalid row(s) skipped (out-of-range credits/marks) and excluded from this CGPA.`;
      warnBox?.classList.remove("hidden");
    } else {
      insightEl.textContent = "";
      warnBox?.classList.add("hidden");
    }

    statusPill.className = "status-pill";
    if (overall.standing.tier === "great") statusPill.classList.add("is-great");
    else if (overall.standing.tier === "good") statusPill.classList.add("is-good");
    else if (overall.standing.tier === "low") statusPill.classList.add("is-low");
    statusPill.textContent = overall.standing.label;

    const alerts = [];
    if (overall.totalBacklogs > 0) alerts.push(`${overall.totalBacklogs} Backlog`);
    if (overall.totalFails > 0) alerts.push(`${overall.totalFails} Reappear/I`);
    failCountBadge.textContent = alerts.join(" · ");

    if (has && overall.cgpa >= 9.0 && overall.totalBacklogs + overall.totalFails === 0 && !celebratedDistinction) {
      celebratedDistinction = true;
      burstDistinctionConfetti();
    } else if (!has || overall.cgpa < 9.0) {
      celebratedDistinction = false;
    }

    // Change 1: hide stats block & -- / 10 until valid data exists; show one clear line when empty
    const emptyLine = document.getElementById("calc-empty-line");
    const statsWrap = document.getElementById("calc-stats-wrap");
    const emptyNote = document.getElementById("calc-empty-note");
    const insightsDisclosure = document.getElementById("insights-disclosure");
    const validTermCount = overall.termResults.filter((t) => t.valid).length;
    emptyLine?.classList.toggle("hidden", has);
    statsWrap?.classList.toggle("hidden", !has);
    emptyNote?.classList.toggle("hidden", has);
    if (insightsDisclosure) {
      insightsDisclosure.classList.toggle("hidden", validTermCount < 2);
      if (validTermCount < 2) insightsDisclosure.removeAttribute("open");
    }

    renderTrendChart(overall.termResults);
    renderGradeDistribution(overall.gradeCredits);
    updateTargetCgpaUI();
    return terms;
  }

  function renderTrendChart(termResults) {
    drawTrendChart(document.getElementById("trend-chart-wrap"), termResults, chartGoal);
  }

  document.querySelectorAll(".goal-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      chartGoal = Number(pill.dataset.goal) || 8.0;
      document.querySelectorAll(".goal-pill").forEach((p) => p.classList.toggle("active", p === pill));
      renderTrendChart(latestOverall.termResults);
    });
  });

  function renderGradeDistribution(dist) {
    drawGradeDistribution(document.getElementById("dist-chart-wrap"), dist, core.GRADE_META);
  }

  // ================= DEMO DATA & RESTORE =================
  function restoreFromData(data) {
    semestersContainer.innerHTML = "";
    if (!Array.isArray(data) || !data.length) {
      addSemester();
    } else {
      data.forEach((term) => {
        if (term?.mode === "quick") addQuickTerm(term);
        else addSemester(Array.isArray(term?.subjects) ? term.subjects : [], Boolean(term?.collapsed), term?.termNumber ?? null);
      });
    }
    renumberSemesters();
    recomputeAll();
  }

  function hasUserContent(terms) {
    return (Array.isArray(terms) ? terms : []).some((t) => {
      if (t?.mode === "quick") return String(t.tgpa || "").trim() !== "" || String(t.credits || "").trim() !== "";
      return (Array.isArray(t?.subjects) ? t.subjects : []).some(
        (s) => String(s?.name || "").trim() !== "" || String(s?.credits || "").trim() !== "" || String(s?.marks || "").trim() !== ""
      );
    });
  }

  async function loadSampleDemo() {
    const snapshot = serializeData();
    if (hasUserContent(snapshot)) {
      const ok = await openConfirm(
        "Load Sample Data",
        "This will replace the terms you've entered with demo data.",
        "Load Sample"
      );
      if (!ok) return;
    }
    const sample = [
      { mode: "quick", collapsed: true, tgpa: "7.62", credits: "22" },
      { mode: "quick", collapsed: true, tgpa: "8.18", credits: "21" },
      {
        mode: "detailed",
        collapsed: false,
        subjects: [
          { name: "CSE306", credits: "4", type: "marks", marks: "84", grade: "9" },
          { name: "CSE310", credits: "4", type: "marks", marks: "88", grade: "9" },
          { name: "MTH166", credits: "4", type: "marks", marks: "76", grade: "8" },
          { name: "PEA305", credits: "3", type: "marks", marks: "91", grade: "10" },
          { name: "CSE316", credits: "3", type: "marks", marks: "64", grade: "7" },
          { name: "INT217", credits: "2", type: "grade", marks: "", grade: "10" },
        ],
      },
    ];
    restoreFromData(sample);
    saveData();
    showToast("Sample 3-term LPU data loaded.", () => {
      restoreFromData(snapshot);
      saveData();
    });
  }

  document.getElementById("hero-demo-btn").addEventListener("click", loadSampleDemo);
  document.getElementById("add-semester-btn").addEventListener("click", () => {
    addSemester();
    recomputeAll();
    saveData();
  });
  document.getElementById("add-quick-term-btn").addEventListener("click", () => {
    addQuickTerm();
    recomputeAll();
    saveData();
  });
  document.getElementById("collapse-all-btn").addEventListener("click", () => {
    const cards = [...semestersContainer.querySelectorAll(".semester-card")];
    const anyOpen = cards.some((c) => !c.classList.contains("is-collapsed"));
    cards.forEach((c) => {
      c.classList.toggle("is-collapsed", anyOpen);
      c.querySelector(".term-title-btn")?.setAttribute("aria-expanded", String(!anyOpen));
    });
    const lbl = document.getElementById("collapse-all-label");
    if (lbl) lbl.textContent = anyOpen ? "Expand All Terms" : "Collapse All Terms";
    /* SVG use updated directly */
    const useEl = document.querySelector("#collapse-all-btn use"); if (useEl) useEl.setAttribute("href", anyOpen ? "#ico-expand-alt" : "#ico-compress-alt");
    saveData();
  });
  document.getElementById("reset-btn").addEventListener("click", async () => {
    const ok = await openConfirm(
      "Reset Calculator",
      "This will clear all entered terms and subjects. You can undo right after resetting.",
      "Reset All"
    );
    if (!ok) return;
    const snapshot = serializeData();
    semestersContainer.innerHTML = "";
    addSemester();
    recomputeAll();
    saveData();
    showToast("Calculator reset.", () => {
      restoreFromData(snapshot);
      saveData();
    });
  });

  function getFormatDate() {
    return new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  }

  function getTranscriptRows(term, sIdxOffset = 0) {
    const rows = [];
    const subjects = Array.isArray(term?.subjects) ? term.subjects : [];
    subjects.forEach((s, idx) => {
      const crRaw = String(s.credits ?? "").trim();
      const crNum = Number(crRaw);
      const type = s.type === "grade" ? "grade" : "marks";
      let score = "--";
      let grade = "--";
      let pts = "--";
      let isAlert = false;

      if (type === "marks") {
        const mRaw = String(s.marks ?? "").trim();
        if (mRaw !== "" && Number.isFinite(Number(mRaw))) {
          const m = Number(mRaw);
          const p = core.getPointsFromMarks(m);
          score = `${m} / 100`;
          grade = m < 40 ? "E (Reappear)" : core.getGradeLabel(p);
          pts = String(p);
          isAlert = m < 40;
        } else if (crRaw === "") {
          return;
        }
      } else {
        const parsed = core.parseGradeSelection(s.grade);
        if (parsed) {
          score = parsed.excluded ? "Non-CGPA" : "Grade Entry";
          grade =
            parsed.letter === "F"
              ? "F (Fail / Backlog)"
              : parsed.letter === "G"
                ? "G (Backlog)"
                : parsed.letter === "M"
                  ? "M (Mapped)"
                  : parsed.letter === "I"
                    ? "I (Incomplete)"
                    : parsed.letter === "R"
                      ? "R (Resubmission)"
                      : parsed.letter === "S"
                        ? "S (Satisfactory)"
                        : parsed.letter === "U"
                          ? "U (Unsatisfactory)"
                          : parsed.letter === "E"
                            ? "E (Reappear)"
                            : parsed.letter;
          pts = parsed.excluded ? "—" : String(parsed.points);
          isAlert = parsed.isZero;
        } else if (crRaw === "") {
          return;
        }
      }

      const name = String(s.name ?? "").trim() || `Course ${idx + 1 + sIdxOffset}`;
      rows.push({ name, credits: Number.isFinite(crNum) && crNum > 0 ? String(crNum) : "--", score, grade, pts, isAlert });
    });
    return rows;
  }

  function buildPrintSheet() {
    const terms = serializeData();
    const overall = latestOverall;
    const dateLabel = getFormatDate();
    const cgpaTxt = overall.hasData ? overall.cgpa.toFixed(2) : "--";
    const pctTxt = overall.hasData ? `${overall.percentage.toFixed(1)}%` : "--";
    const crTxt = overall.hasData ? String(overall.totalCredits) : "0";

    const termBlocks = overall.termResults
      .map((tr, idx) => {
        const term = terms[idx] || {};
        const headRight = `TGPA: ${tr.valid ? tr.tgpa.toFixed(2) : "--"}  ·  ${tr.credits || 0} cr`;
        const termLabel = tr.label || `Term ${tr.index}`;
        if (tr.mode === "quick") {
          return `<div class="ps-term">
            <div class="ps-term-head"><div>${escapeHtml(termLabel)} — Quick Entry</div><span>${headRight}</span></div>
            <table class="ps-table"><tbody><tr><td>Previous term summary entered directly via TGPA &amp; total credits.</td><td class="ps-num" style="text-align:right">${headRight}</td></tr></tbody></table>
          </div>`;
        }
        const rows = getTranscriptRows(term);
        const body = rows.length
          ? rows
              .map(
                (r) => `<tr>
                  <td><strong>${escapeHtml(r.name)}</strong></td>
                  <td class="ps-num">${escapeHtml(r.credits)}</td>
                  <td class="ps-num">${escapeHtml(r.score)}</td>
                  <td class="${r.isAlert ? "ps-fail" : ""}">${escapeHtml(r.grade)}</td>
                  <td class="ps-num">${escapeHtml(r.pts)}</td>
                </tr>`
              )
              .join("")
          : `<tr><td colspan="5" style="color:#6b7280">No subjects entered for this term.</td></tr>`;

        return `<div class="ps-term">
          <div class="ps-term-head"><div>${escapeHtml(termLabel)}</div><span>${headRight}</span></div>
          <table class="ps-table">
            <thead><tr><th style="width:38%">Subject Code / Name</th><th style="width:12%">Credits</th><th style="width:18%">Marks / Mode</th><th style="width:20%">Grade</th><th style="width:12%">Points</th></tr></thead>
            <tbody>${body}</tbody>
          </table>
        </div>`;
      })
      .join("");

    const extraNote =
      overall.totalBacklogs > 0 || overall.totalFails > 0
        ? ` · Alerts: ${overall.totalBacklogs} Backlog (F/G/M), ${overall.totalFails} Reappear/Incomplete (E/I)`
        : "";

    const profileLine = [studentProfile.name, studentProfile.reg ? `Reg. ${studentProfile.reg}` : ""].filter(Boolean).join(" · ");
    const subMeta = profileLine ? `${escapeHtml(profileLine)} · Unofficial Student Summary (CGPA × 10)` : "Unofficial Student-Built Summary · CGPA × 10 Conversion";
    document.getElementById("print-sheet").innerHTML = `
      <div class="ps-header">
        <div class="ps-brand">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <rect width="32" height="32" rx="7" fill="#141413"/>
            <rect x="6.5" y="17" width="4.6" height="8" rx="1" fill="#94a3b8"/>
            <rect x="13.7" y="12" width="4.6" height="13" rx="1" fill="#ffffff"/>
            <rect x="20.9" y="7" width="4.6" height="18" rx="1" fill="#c94700"/>
          </svg>
          <div>
            <h1>LPU CGPA Calculator — Academic Report</h1>
            <p>${subMeta}</p>
          </div>
        </div>
        <div class="ps-meta">Report Date: ${escapeHtml(dateLabel)}<br/>lpu-cgpa-calculator-nu.vercel.app</div>
      </div>
      <div class="ps-kpi-grid">
        <div class="ps-kpi"><small>Overall CGPA</small><strong>${cgpaTxt} / 10</strong></div>
        <div class="ps-kpi"><small>Percentage (&times;10)</small><strong>${pctTxt}</strong></div>
        <div class="ps-kpi"><small>Total Credits</small><strong>${crTxt}</strong></div>
        <div class="ps-kpi"><small>Standing</small><strong>${escapeHtml(overall.standing.label)}</strong></div>
      </div>
      ${termBlocks}
      <div class="ps-footer">
        <span>Estimate based on LPU standard grade table; actual results may vary due to relative grading.${escapeHtml(extraNote)}</span>
        <span>LPU CGPA Calculator · LPU All Updates</span>
      </div>`;
  }

  async function exportFormattedPdf() {
    const pdfBtn = document.getElementById("export-pdf-btn");
    setButtonBusy(pdfBtn, true, "Generating PDF...");
    try {
      const result = await exportFormattedPdfDoc({
        terms: serializeData(),
        overall: latestOverall,
        dateLabel: getFormatDate(),
        studentProfile,
        getTranscriptRows,
      });
      if (!result.ok) {
        buildPrintSheet();
        showToast("Opening print-to-PDF dialog for your formatted marksheet.");
        window.print();
        return;
      }
      showToast(`Downloaded ${result.filename}.`);
    } catch {
      buildPrintSheet();
      showToast("PDF library unavailable — opening print-to-PDF dialog.");
      window.print();
    } finally {
      setButtonBusy(pdfBtn, false);
    }
  }

  document.getElementById("copy-summary-btn").addEventListener("click", () => {
    let text = core.buildFormattedSummary(serializeData(), latestOverall, getFormatDate());
    const pLine = [studentProfile.name, studentProfile.reg ? `Reg. ${studentProfile.reg}` : ""].filter(Boolean).join("  |  ");
    if (pLine) text = text.replace("Report Date:", `Student: ${pLine}\nReport Date:`);
    copyWithFallback(text).then(() => showToast("Subject-wise summary copied."));
  });

  // Optional Report Details Modal
  const infoBackdrop = document.getElementById("info-backdrop");
  const infoName = document.getElementById("student-name-input");
  const infoReg = document.getElementById("student-reg-input");
  function openInfoModal() {
    rememberModalTrigger();
    infoName.value = studentProfile.name;
    infoReg.value = studentProfile.reg;
    infoBackdrop.classList.remove("hidden");
    infoName.focus();
  }
  function closeInfoModal() { infoBackdrop.classList.add("hidden"); restoreModalFocus(); }
  document.getElementById("open-info-btn").addEventListener("click", openInfoModal);
  document.getElementById("info-close-btn").addEventListener("click", closeInfoModal);
  infoBackdrop.addEventListener("click", (e) => { if (e.target === infoBackdrop) closeInfoModal(); });
  document.getElementById("info-save-btn").addEventListener("click", () => {
    studentProfile = { name: infoName.value.trim(), reg: infoReg.value.trim() };
    saveProfile();
    closeInfoModal();
    showToast(studentProfile.name || studentProfile.reg ? "Report details saved for PDF & Print." : "Report set to anonymous.");
  });
  document.getElementById("info-clear-btn").addEventListener("click", () => {
    studentProfile = { name: "", reg: "" };
    infoName.value = "";
    infoReg.value = "";
    saveProfile();
  });

  document.getElementById("export-pdf-btn").addEventListener("click", exportFormattedPdf);

  document.getElementById("print-btn").addEventListener("click", () => {
    buildPrintSheet();
    window.print();
  });

  window.addEventListener("beforeprint", buildPrintSheet);

  // ================= PAGE 2: ATTENDANCE GUARD & TRACKER =================
  const attDone = document.getElementById("att-attended");
  const attTotal = document.getElementById("att-total");
  const attTarget = document.getElementById("att-target");
  const attOut = document.getElementById("att-output");
  const attSkipGrid = document.getElementById("att-skip-grid");

  function updateAttendanceUI() {
    const rawAtt = attDone.value.trim();
    const rawTot = attTotal.value.trim();
    const targetVal = attTarget ? Number(attTarget.value) : 75;
    const skipWrap = document.getElementById("att-skip-wrap");
    if (rawAtt === "" || rawTot === "") {
      attOut.className = "tool-output";
      attOut.textContent = "Enter classes attended and total held to see your status.";
      attSkipGrid.innerHTML = "";
      skipWrap?.classList.add("hidden");
      return;
    }
    const res = core.computeAttendance(Number(rawAtt), Number(rawTot), targetVal);
    if (!res.valid) {
      attOut.className = "tool-output bad";
      attOut.textContent = "Enter valid numbers (attended cannot be more than total classes held).";
      attSkipGrid.innerHTML = "";
      skipWrap?.classList.add("hidden");
      return;
    }

    skipWrap?.classList.remove("hidden");

    const pctTxt = `${res.currentPct.toFixed(1)}%`;
    const reqTxt = `${res.requiredPct.toFixed(0)}%`;
    if (res.isSafe) {
      attOut.className = "tool-output ok";
      attOut.textContent = `You are at ${pctTxt} (at or above ${reqTxt}) and can safely skip ${res.canMiss} more class${res.canMiss === 1 ? "" : "es"}.`;
    } else {
      attOut.className = "tool-output bad";
      attOut.textContent = `You are at ${pctTxt} (below ${reqTxt}) and need to attend the next ${res.needConsecutive} class${res.needConsecutive === 1 ? "" : "es"} in a row.`;
    }

    attSkipGrid.innerHTML = res.skipPreview
      .map(
        (s) =>
          `<div class="tool-output ${s.safe ? "ok" : "bad"}" style="margin:0;padding:8px;text-align:center"><small style="display:block;font-size:0.75rem">Skip ${s.miss}</small><strong>${s.pct.toFixed(1)}%</strong></div>`
      )
      .join("");
  }
  [attDone, attTotal, attTarget].forEach((el) => el.addEventListener("input", updateAttendanceUI));

  function loadCourses() {
    const parsed = readJson(COURSES_KEY, null);
    return Array.isArray(parsed) ? parsed : [];
  }

  function saveCourses() {
    writeJson(COURSES_KEY, courses);
  }

  function renderCourseTracker() {
    const list = document.getElementById("course-tracker-list");
    list.innerHTML = "";
    if (!courses.length) {
      list.innerHTML = `<div class="trend-empty">
        <svg class="ico ico-calendar-check" aria-hidden="true"><use href="#ico-calendar-check"></use></svg>
        <span>Add a course above to start tapping Present / Absent.</span>
        <button type="button" class="btn btn-xs btn-primary" id="att-empty-cta">Add First Course</button>
      </div>`;
      list.querySelector("#att-empty-cta")?.addEventListener("click", () => {
        document.getElementById("course-name-input")?.focus();
      });
      return;
    }
    courses.forEach((c, idx) => {
      const res = c.total > 0 ? core.computeAttendance(c.attended, c.total, 75) : null;
      const pctText = res?.valid ? `${res.currentPct.toFixed(1)}%` : "--";
      const safe = res?.valid ? res.isSafe : true;
      const absentCount = Math.max(0, c.total - c.attended);
      const hint = !res?.valid
        ? "No classes logged yet"
        : res.isSafe
          ? `Can miss ${res.canMiss}`
          : `Need +${res.needConsecutive} in a row`;

      const row = document.createElement("div");
      row.className = "course-row";
      row.innerHTML = `<div class="course-info"><strong></strong><small>${c.attended} / ${c.total} &middot; ${hint}</small></div>
        <span class="course-pct ${safe ? "safe" : "risk"}">${pctText}</span>
        <div class="course-btns">
          <button type="button" class="btn btn-xs btn-present" data-act="p">+ Present <span class="att-cnt">${c.attended}</span></button>
          <button type="button" class="btn btn-xs btn-absent-subdued" data-act="a">+ Absent <span class="att-cnt">${absentCount}</span></button>
          <button type="button" class="btn-icon del" data-act="d" title="Remove course" aria-label="Remove course"><svg class="ico ico-trash" aria-hidden="true"><use href="#ico-trash"></use></svg></button>
        </div>`;
      row.querySelector("strong").textContent = c.name;
      row.querySelector('[data-act="p"]').addEventListener("click", () => {
        c.attended += 1;
        c.total += 1;
        saveCourses();
        renderCourseTracker();
      });
      row.querySelector('[data-act="a"]').addEventListener("click", () => {
        c.total += 1;
        saveCourses();
        renderCourseTracker();
      });
      row.querySelector('[data-act="d"]').addEventListener("click", () => {
        courses.splice(idx, 1);
        saveCourses();
        renderCourseTracker();
      });
      list.appendChild(row);
    });
  }

  document.getElementById("course-add-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const nameEl = document.getElementById("course-name-input");
    const att = Math.max(0, Number(document.getElementById("course-att-input").value) || 0);
    const tot = Math.max(att, Number(document.getElementById("course-tot-input").value) || 0);
    const name = nameEl.value.trim();
    if (!name) return;
    courses.push({ id: Date.now(), name, attended: att, total: tot });
    nameEl.value = "";
    document.getElementById("course-att-input").value = "";
    document.getElementById("course-tot-input").value = "";
    saveCourses();
    renderCourseTracker();
    showToast(`Added ${name} to attendance tracker.`);
  });

  // ================= PAGE 4: ANALYZER DELEGATED TO analyzer-ui.js =================

  // ================= PAGE 5: TOOLS SUB-TABS & GRADE EXPLORER =================
  const toolsTabs = [...document.querySelectorAll(".tools-tab")];
  function switchToolsTab(tab) {
    toolsTabs.forEach((btn) => {
      const on = btn.dataset.toolsTab === tab;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.setAttribute("tabindex", on ? "0" : "-1");
    });
    document.querySelectorAll(".tools-panel").forEach((panel) => {
      panel.classList.toggle("hidden", panel.id !== `tools-panel-${tab}`);
    });
  }
  toolsTabs.forEach((btn, idx) => {
    btn.addEventListener("click", () => switchToolsTab(btn.dataset.toolsTab));
    btn.addEventListener("keydown", (e) => {
      let next = -1;
      if (e.key === "ArrowRight") next = (idx + 1) % toolsTabs.length;
      else if (e.key === "ArrowLeft") next = (idx - 1 + toolsTabs.length) % toolsTabs.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = toolsTabs.length - 1;
      if (next >= 0) {
        e.preventDefault();
        switchToolsTab(toolsTabs[next].dataset.toolsTab);
        toolsTabs[next].focus();
      }
    });
  });

  const expSlider = document.getElementById("explorer-slider");
  function updateGradeExplorer() {
    const m = Number(expSlider.value);
    const stdPts = core.getPointsFromMarks(m);
    const grade = core.getGradeLabel(stdPts);
    document.getElementById("explorer-marks").textContent = String(m);
    document.getElementById("explorer-output").innerHTML =
      `Standard Grade: <strong>${grade} (${stdPts} pts)</strong><br/><span class="hint-sm">${m < 40 ? "Below 40% overall triggers Reappear (E = 0). F = Backlog (0), I = Incomplete (0)." : "Meets overall 40% passing marks (verify 30% ETE rule too)."}</span>`;
    document.querySelectorAll("#grade-ref-table tbody tr").forEach((tr) => {
      tr.classList.toggle("active-grade", tr.dataset.pts !== undefined && Number(tr.dataset.pts) === stdPts);
    });
  }
  expSlider.addEventListener("input", updateGradeExplorer);

  // ================= THEME TOGGLE (DEFAULT DARK OBSIDIAN) =================
  const themeBtn = document.getElementById("theme-toggle-btn");
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const metaTheme = document.getElementById("meta-theme-color");
    if (metaTheme) metaTheme.setAttribute("content", theme === "dark" ? "#101520" : "#f5f6f8");
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {}
    themeBtn.innerHTML = theme === "dark" ? '<svg class="ico ico-sun" aria-hidden="true"><use href="#ico-sun"></use></svg>' : '<svg class="ico ico-moon" aria-hidden="true"><use href="#ico-moon"></use></svg>';
    themeBtn.title = theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
  }
  const initialTheme = localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  applyTheme(initialTheme);
  themeBtn.addEventListener("click", () => {
    applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
  });

  const progressBar = document.getElementById("scroll-progress");
  const topbarEl = document.querySelector(".topbar");
  const mobChipEl = document.getElementById("mob-cgpa-chip");
  window.addEventListener(
    "scroll",
    () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      progressBar.style.width = `${total > 0 ? Math.min(100, Math.max(0, (window.scrollY / total) * 100)) : 0}%`;
      if (topbarEl) topbarEl.classList.toggle("is-scrolled", window.scrollY > 8);
      if (mobChipEl) mobChipEl.classList.toggle("is-visible", window.scrollY > 220 && parseRoute() === "calculator" && latestOverall?.hasData);
    },
    { passive: true }
  );

  // ================= COMMAND PALETTE (Ctrl/Cmd + K) =================
  const COMMANDS = [
    { label: "Calculator", icon: "calculator", key: "Home", run: () => navigate("calculator") },
    { label: "Attendance", icon: "calendar-check", key: "Attend", run: () => navigate("attendance") },
    { label: "Analyzer", icon: "chart-line", key: "Analyzer", run: () => navigate("checker") },
    { label: "Rules", icon: "book-open", key: "Rules", run: () => navigate("guidelines") },
    { label: "Tools — Grade Table", icon: "table", key: "Tools", run: () => { navigate("tools"); switchToolsTab("table"); } },
    { label: "Tools — Marks Simulator", icon: "search", key: "Tools", run: () => { navigate("tools"); switchToolsTab("sim"); } },
    { label: "Tools — ETE Target Estimator", icon: "bullseye", key: "Tools", run: () => { navigate("tools"); switchToolsTab("ete"); } },
    { label: "Paste UMS Result", icon: "paste", key: "UMS", run: () => { navigate("calculator"); openUmsModal(); } },
    { label: "Target CGPA Planner", icon: "bullseye", key: "Plan", run: () => { navigate("calculator"); openPlannerModal(); } },
    { label: "Backlog impact", icon: "rotate-right", key: "Backlog", run: () => { navigate("calculator"); openBacklogModal(); } },
    { label: "Backup Data (JSON)", icon: "download", key: "Backup", run: () => document.getElementById("export-json-btn")?.click() },
    { label: "Load Sample Data", icon: "play", key: "Sample", run: () => { navigate("calculator"); loadSampleDemo(); } },
    { label: "Copy Summary", icon: "copy", key: "Copy", run: () => document.getElementById("copy-summary-btn").click() },
    { label: "Export PDF", icon: "file-pdf", key: "PDF", run: () => exportFormattedPdf() },
    { label: "Print Report", icon: "print", key: "Print", run: () => { buildPrintSheet(); window.print(); } },
    { label: "Toggle Theme", icon: "moon", key: "Theme", run: () => themeBtn.click() },
  ];

  // ================= UMS PASTE IMPORT MODAL =================
  const umsBackdrop = document.getElementById("ums-backdrop");
  const umsTextarea = document.getElementById("ums-textarea");
  const umsPreviewWrap = document.getElementById("ums-preview-wrap");
  const umsCountLabel = document.getElementById("ums-count-label");
  const umsImportBtn = document.getElementById("ums-import-btn");
  let umsParsedRows = [];
  let umsSkippedCount = 0;

  function openUmsModal() {
    rememberModalTrigger();
    umsBackdrop.classList.remove("hidden");
    umsTextarea.focus();
    updateUmsPreview();
  }
  function closeUmsModal() {
    umsBackdrop.classList.add("hidden");
    restoreModalFocus();
  }
  function updateUmsPreview() {
    const detailed = typeof core.parseUmsPasteDetailed === "function"
      ? core.parseUmsPasteDetailed(umsTextarea.value)
      : { rows: core.parseUmsPaste(umsTextarea.value), skipped: 0 };
    umsParsedRows = detailed.rows;
    umsSkippedCount = detailed.skipped;
    const baseTxt = `${umsParsedRows.length} subject${umsParsedRows.length === 1 ? "" : "s"} detected`;
    umsCountLabel.textContent = detailed.skipped > 0
      ? `${baseTxt} · ${detailed.skipped} line${detailed.skipped === 1 ? "" : "s"} skipped`
      : baseTxt;
    umsImportBtn.disabled = umsParsedRows.length === 0;
    if (!umsParsedRows.length) {
      umsPreviewWrap.classList.add("hidden");
      umsPreviewWrap.innerHTML = "";
      return;
    }
    umsPreviewWrap.classList.remove("hidden");
    umsPreviewWrap.innerHTML = `<table><thead><tr><th>Course</th><th>Credits</th><th>Value</th></tr></thead><tbody>${umsParsedRows
      .map(
        (r) =>
          `<tr><td><strong>${escapeHtml(r.name)}</strong></td><td class="mono">${escapeHtml(r.credits)}</td><td class="mono">${r.type === "grade" ? escapeHtml(r.grade === "10" ? "O" : r.grade === "9" ? "A+" : r.grade === "8" ? "A" : r.grade === "7" ? "B+" : r.grade === "6" ? "B" : r.grade === "5" ? "C" : r.grade === "4" ? "D" : r.grade) : `${escapeHtml(r.marks)}/100`}</td></tr>`
      )
      .join("")}</tbody></table>`;
  }

  document.getElementById("open-ums-btn").addEventListener("click", openUmsModal);
  document.getElementById("ums-close-btn").addEventListener("click", closeUmsModal);
  umsBackdrop.addEventListener("click", (e) => {
    if (e.target === umsBackdrop) closeUmsModal();
  });
  umsTextarea.addEventListener("input", updateUmsPreview);
  document.getElementById("ums-sample-btn").addEventListener("click", () => {
    umsTextarea.value = "Course Code\tCourse Name\tCredits\tGrade\nCSE306\tDatabase Systems\t4\tA+\nCSE310\tJava Programming\t4\tO\nMTH166\tDifferential Equations\t4\t82\nPHY110\tEngineering Physics\t3\tF\nINT217\tWeb Lab\t2\tA";
    updateUmsPreview();
  });
  umsImportBtn.addEventListener("click", () => {
    if (!umsParsedRows.length) return;
    const rawUms = umsTextarea.value;
    const detectedTn = typeof core.detectExplicitTermNumber === "function"
      ? core.detectExplicitTermNumber(rawUms)
      : null;
    const taken = new Set(
      serializeData()
        .map((t) => core.normalizeTermNumber(t?.termNumber))
        .filter((n) => n !== null)
    );
    const assignTn = detectedTn !== null && !taken.has(detectedTn) ? detectedTn : null;
    addSemester(umsParsedRows, false, assignTn);
    renumberSemesters();
    recomputeAll();
    saveData();
    const count = umsParsedRows.length;
    const skipped = umsSkippedCount;
    umsTextarea.value = "";
    updateUmsPreview();
    closeUmsModal();
    showToast(
      skipped > 0
        ? `Imported ${count} subject${count === 1 ? "" : "s"} · ${skipped} line${skipped === 1 ? "" : "s"} skipped.`
        : `Imported ${count} subject${count === 1 ? "" : "s"} as a new term.`
    );
  });

  let cmdIndex = 0;

  function openCmd() {
    rememberModalTrigger();
    cmdBackdrop.classList.remove("hidden");
    cmdInput.value = "";
    cmdIndex = 0;
    renderCmdList("");
    cmdInput.focus();
  }
  function closeCmd() {
    cmdBackdrop.classList.add("hidden");
    restoreModalFocus();
  }
  function renderCmdList(query) {
    const q = query.trim().toLowerCase();
    const matches = COMMANDS.filter((c) => c.label.toLowerCase().includes(q) || c.key.toLowerCase().includes(q));
    cmdList.innerHTML = "";
    if (!matches.length) {
      cmdList.innerHTML = `<div class="hint-sm" style="padding:12px;text-align:center">No matching commands</div>`;
      return;
    }
    cmdIndex = Math.max(0, Math.min(cmdIndex, matches.length - 1));
    matches.forEach((c, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cmd-item${idx === cmdIndex ? " selected" : ""}`;
      btn.innerHTML = `<span><svg class="ico" aria-hidden="true"><use href="#ico-${c.icon.replace(/^fa-/, "")}"></use></svg>${c.label}</span><small>${c.key}</small>`;
      btn.addEventListener("click", () => {
        closeCmd();
        c.run();
      });
      cmdList.appendChild(btn);
    });
  }

  document.getElementById("open-cmd-btn").addEventListener("click", openCmd);
  document.getElementById("cmd-close-btn").addEventListener("click", closeCmd);
  cmdBackdrop.addEventListener("click", (e) => {
    if (e.target === cmdBackdrop) closeCmd();
  });
  cmdInput.addEventListener("input", () => {
    cmdIndex = 0;
    renderCmdList(cmdInput.value);
  });
  cmdInput.addEventListener("keydown", (e) => {
    const items = [...cmdList.querySelectorAll(".cmd-item")];
    if (!items.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      cmdIndex = (cmdIndex + 1) % items.length;
      items.forEach((el, i) => el.classList.toggle("selected", i === cmdIndex));
      items[cmdIndex].scrollIntoView({ block: "nearest" });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      cmdIndex = (cmdIndex - 1 + items.length) % items.length;
      items.forEach((el, i) => el.classList.toggle("selected", i === cmdIndex));
      items[cmdIndex].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      items[cmdIndex]?.click();
    }
  });

  // About & Privacy modal
  const trustBackdrop = document.getElementById("trust-backdrop");
  const trustTitle = document.getElementById("trust-title");
  const trustBody = document.getElementById("trust-body");
  function openTrustModal(kind) {
    if (!trustBackdrop || !trustTitle || !trustBody) return;
    rememberModalTrigger();
    const verifiedDate = escapeHtml(core.POLICIES_LAST_VERIFIED || "");
    const ver = escapeHtml(window.LPU_APP_VERSION || "");
    if (kind === "privacy") {
      trustTitle.textContent = "Privacy & Local Storage";
      trustBody.innerHTML = `<p><strong>100% browser-local:</strong> Your terms, marks, attendance logs, student name, registration number, and Analyzer entries are saved only in your browser&rsquo;s <code>localStorage</code>.</p>
        <p><strong>Zero uploads, zero login:</strong> This site has no backend, no database, and no analytics trackers. UMS paste text, PDF uploads, and screenshot OCR are processed entirely on your device.</p>
        <p><strong>Offline libraries:</strong> Icons are inline SVG and PDF export (<code>jsPDF</code>) is bundled locally for offline use.</p>`;
    } else {
      trustTitle.textContent = `About LPU CGPA Calculator (${ver})`;
      trustBody.innerHTML = `<p><strong>What it does:</strong> A fast, offline-ready student tool for TGPA &amp; CGPA calculation, attendance tracking, marks analysis, passing rules, and A4 PDF export.</p>
        <p><strong>Built by:</strong> <strong>LPU All Updates</strong> &mdash; unofficial and student-built, not affiliated with or endorsed by Lovely Professional University.</p>
        <p><strong>Privacy:</strong> All entries stay in your browser; zero login, zero tracking, zero server storage.</p>
        <p><strong>Policy verification:</strong> References circular <code>LPU/DOE/IC/220412/002</code> and <a href="https://happenings.lpu.in/understanding-the-grading-system-in-lpu/" target="_blank" rel="noopener noreferrer">LPU&rsquo;s Grading System Guide</a> (last verified: <strong>${verifiedDate}</strong>). Always confirm final grades on UMS.</p>`;
    }
    trustBackdrop.classList.remove("hidden");
    document.getElementById("trust-ok-btn")?.focus();
  }
  function closeTrustModal() {
    trustBackdrop?.classList.add("hidden");
    restoreModalFocus();
  }
  document.getElementById("about-btn")?.addEventListener("click", () => openTrustModal("about"));
  document.getElementById("privacy-btn")?.addEventListener("click", () => openTrustModal("privacy"));
  document.getElementById("trust-close-btn")?.addEventListener("click", closeTrustModal);
  document.getElementById("trust-ok-btn")?.addEventListener("click", closeTrustModal);
  trustBackdrop?.addEventListener("click", (e) => { if (e.target === trustBackdrop) closeTrustModal(); });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (cmdBackdrop.classList.contains("hidden")) openCmd();
      else closeCmd();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      const ok = saveData();
      if (ok) showToast("All entries are saved locally in your browser.");
      else showToast("Could not save — browser storage is blocked.");
    } else if (e.key === "Escape") {
      if (confirmBackdrop && !confirmBackdrop.classList.contains("hidden")) closeConfirm(false);
      if (trustBackdrop && !trustBackdrop.classList.contains("hidden")) closeTrustModal();
      if (plannerBackdrop && !plannerBackdrop.classList.contains("hidden")) closePlannerModal();
      if (backlogBackdrop && !backlogBackdrop.classList.contains("hidden")) closeBacklogModal();
      if (!cmdBackdrop.classList.contains("hidden")) closeCmd();
      if (!umsBackdrop.classList.contains("hidden")) closeUmsModal();
      if (!infoBackdrop.classList.contains("hidden")) closeInfoModal();
    }
  });

  window.addEventListener("offline", () => showToast("You are offline — calculations still work locally."));
  window.addEventListener("online", () => showToast("Back online."));

  // Register Offline Service Worker & PWA Install Prompt
  let deferredPrompt = null;
  const installBtn = document.getElementById("install-pwa-btn");
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn) installBtn.classList.remove("hidden");
  });
  if (installBtn) {
    installBtn.addEventListener("click", async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice.catch(() => {});
      deferredPrompt = null;
      installBtn.classList.add("hidden");
    });
  }
  window.addEventListener("appinstalled", () => {
    if (installBtn) installBtn.classList.add("hidden");
    showToast("App installed for offline access.");
  });

  if ("serviceWorker" in navigator && /^https?:/.test(window.location.protocol)) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  // ================= TARGET CGPA PLANNER MODAL & BACKUP/RESTORE =================
  const plannerBackdrop = document.getElementById("planner-backdrop");
  function openPlannerModal() {
    rememberModalTrigger();
    updateTargetCgpaUI();
    plannerBackdrop?.classList.remove("hidden");
    document.getElementById("target-cgpa-input")?.focus();
  }
  function closePlannerModal() {
    plannerBackdrop?.classList.add("hidden");
    restoreModalFocus();
  }
  document.getElementById("open-planner-btn")?.addEventListener("click", openPlannerModal);
  document.getElementById("planner-close-btn")?.addEventListener("click", closePlannerModal);
  document.getElementById("planner-done-btn")?.addEventListener("click", closePlannerModal);
  plannerBackdrop?.addEventListener("click", (e) => {
    if (e.target === plannerBackdrop) closePlannerModal();
  });

  function updateTargetCgpaUI() {
    const curLine = document.getElementById("planner-current-line");
    if (curLine) {
      curLine.innerHTML = latestOverall.hasData
        ? `Current CGPA: <strong class="mono">${latestOverall.cgpa.toFixed(2)}</strong> (${latestOverall.totalPoints.toFixed(1)} pts / ${latestOverall.totalCredits} credits)`
        : "No valid terms entered yet — add your marks first or load sample data.";
    }
    const out = document.getElementById("target-cgpa-output");
    const tIn = document.getElementById("target-cgpa-input");
    const rIn = document.getElementById("target-rem-credits");
    if (!out || !tIn || !rIn) return;
    if (tIn.value.trim() === "" || rIn.value.trim() === "") {
      out.className = "tool-output";
      out.innerHTML = `<span class="hint-sm">Enter your target CGPA and remaining credits to see the average TGPA needed.</span>`;
      return;
    }
    const res = core.computeTargetCgpa(latestOverall.totalPoints, latestOverall.totalCredits, tIn.value, rIn.value);
    if (!res.valid) {
      out.className = "tool-output bad";
      out.innerHTML = `<strong>${escapeHtml(res.message)}</strong>`;
      return;
    }
    if (res.impossible) {
      out.className = "tool-output bad";
      out.innerHTML = `Target <strong>${res.targetCgpa.toFixed(2)}</strong> CGPA needs TGPA <strong>${res.rawRequiredTgpa.toFixed(2)}</strong> (max is 10); highest possible CGPA is <strong>${res.maxPossibleCgpa.toFixed(2)}</strong>.`;
      return;
    }
    if (res.alreadyGuaranteed) {
      out.className = "tool-output ok";
      out.innerHTML = `Target already secured. Reachable range: <strong>${res.minPossibleCgpa.toFixed(2)} – ${res.maxPossibleCgpa.toFixed(2)}</strong> CGPA across ${res.remainingCredits} remaining credits.`;
      return;
    }
    out.className = "tool-output ok";
    out.innerHTML = `Average TGPA needed: <strong>${res.requiredTgpa.toFixed(2)}</strong> across <strong>${res.remainingCredits}</strong> remaining credits.<br/><span class="hint-sm">Reachable range: ${res.minPossibleCgpa.toFixed(2)} – ${res.maxPossibleCgpa.toFixed(2)} CGPA. ${escapeHtml(res.estimateNote)}</span>`;
  }
  ["target-cgpa-input", "target-rem-credits"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", updateTargetCgpaUI);
  });

  // ================= BACKLOG IMPACT MODAL (PREVIEW ONLY, NON-DESTRUCTIVE) =================
  const backlogBackdrop = document.getElementById("backlog-backdrop");
  const backlogCourseSelect = document.getElementById("backlog-course-select");
  const backlogGradeSelect = document.getElementById("backlog-grade-select");
  const backlogOutput = document.getElementById("backlog-output");
  let backlogCourses = [];

  function collectUnclearedCourses() {
    const terms = serializeData();
    const labels = core.resolveTermLabels(terms);
    const list = [];
    terms.forEach((term, tIdx) => {
      if (term?.mode === "quick") return;
      const subjects = Array.isArray(term?.subjects) ? term.subjects : [];
      subjects.forEach((s, sIdx) => {
        const cr = Number(String(s.credits ?? "").trim());
        if (!Number.isFinite(cr) || cr < 0.5 || cr > 10) return;
        const type = s.type === "grade" ? "grade" : "marks";
        let gradeLetter = "";
        if (type === "marks") {
          const mRaw = String(s.marks ?? "").trim();
          if (mRaw === "") return;
          const m = Number(mRaw);
          if (!Number.isFinite(m) || m < 0 || m >= 40) return;
          gradeLetter = "E";
        } else {
          const parsed = core.parseGradeSelection(s.grade);
          if (!parsed || !parsed.isZero) return;
          gradeLetter = parsed.letter;
        }
        const name = String(s.name ?? "").trim() || `Course ${sIdx + 1}`;
        list.push({ termLabel: labels[tIdx]?.label || `Term ${tIdx + 1}`, name, credits: cr, gradeLetter });
      });
    });
    return list;
  }

  function updateBacklogImpactUI() {
    if (!backlogOutput || !backlogCourseSelect || !backlogGradeSelect) return;
    const item = backlogCourses[Number(backlogCourseSelect.value)];
    if (!item || !latestOverall.hasData) {
      backlogOutput.className = "tool-output";
      backlogOutput.textContent = "Add valid terms and choose an uncleared course to preview the impact.";
      return;
    }
    const rawPts = Number(backlogGradeSelect.value);
    const isGCapped = item.gradeLetter === "G" && rawPts > 8;
    const effectivePts = isGCapped ? 8 : rawPts;
    const gradeLabel = core.getGradeLabel(effectivePts);
    const projectedPts = latestOverall.totalPoints + effectivePts * item.credits;
    const projectedCgpa = projectedPts / latestOverall.totalCredits;
    const delta = projectedCgpa - latestOverall.cgpa;
    const capNote = isGCapped ? " (G backlogs are capped at A / 8 pts.)" : "";

    backlogOutput.className = "tool-output ok";
    backlogOutput.innerHTML = `Clearing <strong>${escapeHtml(item.name)}</strong> (${item.credits} cr, ${item.gradeLetter}) with <strong>${gradeLabel}</strong> moves your CGPA from <strong>${latestOverall.cgpa.toFixed(2)}</strong> to <strong>${projectedCgpa.toFixed(2)}</strong> (<strong>+${delta.toFixed(2)}</strong>).${escapeHtml(capNote)}`;
  }

  function openBacklogModal() {
    rememberModalTrigger();
    backlogCourses = collectUnclearedCourses();
    const emptyMsg = document.getElementById("backlog-empty-msg");
    const controls = document.getElementById("backlog-controls");
    const hasCourses = backlogCourses.length > 0 && latestOverall.hasData;
    emptyMsg?.classList.toggle("hidden", hasCourses);
    controls?.classList.toggle("hidden", !hasCourses);
    if (backlogCourseSelect) {
      backlogCourseSelect.innerHTML = backlogCourses
        .map((c, i) => `<option value="${i}">${escapeHtml(c.termLabel)} · ${escapeHtml(c.name)} (${c.credits} cr, ${c.gradeLetter})</option>`)
        .join("");
    }
    updateBacklogImpactUI();
    backlogBackdrop?.classList.remove("hidden");
    if (hasCourses) backlogCourseSelect?.focus();
    else document.getElementById("backlog-done-btn")?.focus();
  }
  function closeBacklogModal() {
    backlogBackdrop?.classList.add("hidden");
    restoreModalFocus();
  }
  document.getElementById("open-backlog-btn")?.addEventListener("click", openBacklogModal);
  document.getElementById("backlog-close-btn")?.addEventListener("click", closeBacklogModal);
  document.getElementById("backlog-done-btn")?.addEventListener("click", closeBacklogModal);
  backlogBackdrop?.addEventListener("click", (e) => {
    if (e.target === backlogBackdrop) closeBacklogModal();
  });
  backlogCourseSelect?.addEventListener("change", updateBacklogImpactUI);
  backlogGradeSelect?.addEventListener("change", updateBacklogImpactUI);

  // Backup Data (v1 envelope across all localStorage keys)
  document.getElementById("export-json-btn")?.addEventListener("click", () => {
    const payload = {
      app: "lpu-cgpa-calculator",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      terms: serializeData(),
      attendanceCourses: courses,
      analyzerState: readJson("lpu-analyzer-v1", null),
      profile: studentProfile,
    };
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJsonFile(`lpu-cgpa-backup-${stamp}.json`, payload);
    showToast("Backup downloaded.");
  });

  // Restore Backup (preview counts → confirm → restore with Undo snapshot)
  document.getElementById("import-json-input")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const restoreLabel = document.getElementById("restore-backup-label");
    setButtonBusy(restoreLabel, true, "Reading backup...");
    const reader = new FileReader();
    reader.onerror = () => {
      setButtonBusy(restoreLabel, false);
      showToast("Could not read backup file.");
    };
    reader.onload = async () => {
      setButtonBusy(restoreLabel, false);
      let parsed;
      try {
        parsed = JSON.parse(String(reader.result || ""));
      } catch {
        showToast("Invalid JSON backup file.");
        return;
      }
      const check = core.validateBackupPayload(parsed);
      if (!check.valid) {
        showToast(`Backup rejected: ${check.errors[0] || "invalid format"}.`);
        return;
      }
      const nextTerms = check.normalized.terms || [];
      const nextSubjCount = nextTerms.reduce((n, t) => n + (Array.isArray(t?.subjects) ? t.subjects.length : 0), 0);
      const nextAtt = Array.isArray(check.normalized.attendanceCourses) ? check.normalized.attendanceCourses : null;
      const nextAz = check.normalized.analyzerState || null;
      const nextAzCount = Array.isArray(nextAz?.subjects) ? nextAz.subjects.length : 0;
      const nextProfile = parsed && typeof parsed.profile === "object" && parsed.profile
        ? { name: String(parsed.profile.name || "").trim(), reg: String(parsed.profile.reg || "").trim() }
        : null;

      const summaryParts = [
        `${nextTerms.length} term(s)`,
        `${nextSubjCount} subject(s)`,
        nextAtt ? `${nextAtt.length} attendance course(s)` : null,
        nextAz ? `${nextAzCount} analyzer subject(s)` : null,
      ].filter(Boolean);
      const ok = await openConfirm(
        "Restore Backup",
        `Replace current data with backup containing ${summaryParts.join(", ")}?`,
        "Restore"
      );
      if (!ok) return;

      const prevTerms = JSON.parse(JSON.stringify(serializeData()));
      const prevCourses = JSON.parse(JSON.stringify(courses));
      const prevAz = readJson("lpu-analyzer-v1", null);
      const prevProfile = { ...studentProfile };

      restoreFromData(nextTerms);
      if (nextAtt) {
        courses = nextAtt;
        saveCourses();
        renderCourseTracker();
      }
      if (nextAz) {
        writeJson("lpu-analyzer-v1", nextAz);
        if (typeof window.restoreLPUAnalyzerState === "function") window.restoreLPUAnalyzerState(nextAz);
      }
      if (nextProfile) {
        studentProfile = nextProfile;
        writeJson(PROFILE_KEY, studentProfile);
      }
      saveData(nextTerms);

      showToast(`Restored ${nextTerms.length} term(s) from backup.`, () => {
        restoreFromData(prevTerms);
        courses = prevCourses;
        saveCourses();
        renderCourseTracker();
        if (prevAz) {
          writeJson("lpu-analyzer-v1", prevAz);
          if (typeof window.restoreLPUAnalyzerState === "function") window.restoreLPUAnalyzerState(prevAz);
        }
        studentProfile = prevProfile;
        writeJson(PROFILE_KEY, studentProfile);
        saveData(prevTerms);
      });
    };
    reader.readAsText(file);
  });

  // ================= ETE TARGET GRADE ESTIMATOR =================
  function updateEteTargetUI() {
    const out = document.getElementById("ete-target-output");
    if (!out) return;
    const gEl = document.getElementById("ete-target-grade");
    const caEl = document.getElementById("ete-ca-w");
    const attEl = document.getElementById("ete-att-w");
    const mteWEl = document.getElementById("ete-mte-w");
    const mtePEl = document.getElementById("ete-mte-pct");
    const eteWEl = document.getElementById("ete-ete-w");
    if (!gEl || !caEl || !attEl || !mteWEl || !mtePEl || !eteWEl) return;
    if (caEl.value.trim() === "" && eteWEl.value.trim() === "") {
      out.innerHTML = `<span class="hint-sm">Enter your CA, Attendance, MTE, and ETE weightage to estimate the required ETE %.</span>`;
      return;
    }
    const res = core.computeEteForTargetGrade(
      gEl.value,
      caEl.value === "" ? 0 : caEl.value,
      attEl.value === "" ? 0 : attEl.value,
      mteWEl.value === "" ? 0 : mteWEl.value,
      mtePEl.value === "" ? 0 : mtePEl.value,
      eteWEl.value === "" ? 0 : eteWEl.value
    );
    if (!res.valid) {
      out.innerHTML = `<span class="fail-indicator">${escapeHtml(res.message)}</span>`;
      return;
    }
    if (!res.achievable) {
      out.className = "tool-output bad";
      out.innerHTML = `<strong style="display:block;margin-bottom:4px">${res.targetLetter} (${res.targetScore}+) is not reachable with current internal scores.</strong><span class="hint-sm" style="display:block">Max possible total: <strong>${res.maxPossible.toFixed(1)} / 100</strong>. ${escapeHtml(res.estimateNote)}</span>`;
      return;
    }
    const bound = res.boundBy === "exam-30" ? " (governed by 30% exam passing rule)" : "";
    out.className = "tool-output";
    out.innerHTML = `<span class="hint-sm" style="display:block">Estimated ETE needed for <strong>${res.targetLetter} (${res.targetScore}+)</strong>${bound}:</span>
      <strong style="display:block;font-size:1.15rem;margin:4px 0;color:var(--ink);font-variant-numeric:tabular-nums">${res.requiredEtePct.toFixed(1)}% in ETE (${res.requiredEteWeighted.toFixed(1)} / ${Number(eteWEl.value).toFixed(1)} wt)</strong>
      <span class="hint-sm" style="display:block">${escapeHtml(res.estimateNote)}</span>`;
  }
  ["ete-target-grade", "ete-ca-w", "ete-att-w", "ete-mte-w", "ete-mte-pct", "ete-ete-w"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", updateEteTargetUI);
    document.getElementById(id)?.addEventListener("change", updateEteTargetUI);
  });

  // Close dropdown menus ("Add term", "Share or download", "More") on item click, outside click, or Escape
  const addTermMenu = document.getElementById("add-term-menu");
  const shareMenu = document.getElementById("share-menu");
  const calcMoreMenu = document.getElementById("calc-more-menu");
  const dropdowns = [addTermMenu, shareMenu, calcMoreMenu].filter(Boolean);
  const actionsWrap = document.querySelector(".calc-actions");
  dropdowns.forEach((menu) => {
    menu.addEventListener("toggle", () => {
      if (actionsWrap) {
        actionsWrap.classList.toggle("menu-open", dropdowns.some((d) => d.hasAttribute("open")));
      }
      if (menu.hasAttribute("open")) {
        dropdowns.forEach((other) => {
          if (other !== menu) other.removeAttribute("open");
        });
      }
    });
    menu.querySelectorAll(".menu-item, .calc-more-item").forEach((btn) => {
      btn.addEventListener("click", () => menu.removeAttribute("open"));
    });
  });
  document.addEventListener("click", (e) => {
    dropdowns.forEach((menu) => {
      if (menu.hasAttribute("open") && !menu.contains(e.target)) {
        menu.removeAttribute("open");
      }
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      dropdowns.forEach((menu) => menu.removeAttribute("open"));
    }
  });

  // Single-source version & policy verification date hydration
  const verLabel = document.getElementById("app-version-label");
  if (verLabel) verLabel.textContent = window.LPU_APP_VERSION;
  document.querySelectorAll("[data-policy-verified]").forEach((el) => {
    el.textContent = core.POLICIES_LAST_VERIFIED || "";
  });

  // Accessible glossary tooltip popover (TGPA, MTE, ETE, CA, ETP)
  const glossPop = document.getElementById("gloss-popover");
  let activeGlossBtn = null;
  function showGloss(btn) {
    if (!glossPop || !btn) return;
    const defId = btn.getAttribute("aria-describedby");
    const defEl = defId ? document.getElementById(defId) : null;
    if (!defEl) return;
    activeGlossBtn = btn;
    glossPop.textContent = defEl.textContent;
    glossPop.classList.remove("hidden");
    const r = btn.getBoundingClientRect();
    const popW = Math.min(260, window.innerWidth - 24);
    glossPop.style.maxWidth = `${popW}px`;
    const left = Math.max(12, Math.min(window.innerWidth - popW - 12, r.left + r.width / 2 - popW / 2));
    const pr = glossPop.getBoundingClientRect();
    const top = r.top > pr.height + 14 ? r.top - pr.height - 8 : r.bottom + 8;
    glossPop.style.left = `${left}px`;
    glossPop.style.top = `${Math.max(8, top)}px`;
  }
  function hideGloss() {
    activeGlossBtn = null;
    glossPop?.classList.add("hidden");
  }
  document.querySelectorAll(".gloss-term").forEach((btn) => {
    btn.addEventListener("pointerenter", () => showGloss(btn));
    btn.addEventListener("pointerleave", () => { if (document.activeElement !== btn) hideGloss(); });
    btn.addEventListener("focus", () => showGloss(btn));
    btn.addEventListener("blur", hideGloss);
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      if (activeGlossBtn === btn && !glossPop?.classList.contains("hidden")) hideGloss();
      else showGloss(btn);
    });
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") hideGloss(); });
  window.addEventListener("scroll", hideGloss, { passive: true });

  // ================= BOOT =================
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  } catch {
    saved = null;
  }
  restoreFromData(saved);
  updateAttendanceUI();
  renderCourseTracker();
  updateGradeExplorer();
  updateTargetCgpaUI();
  updateEteTargetUI();
  navigate(parseRoute(), false);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(moveNavGlider).catch(() => {});
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootApp);
} else {
  bootApp();
}
