document.addEventListener("DOMContentLoaded", () => {
  const core = window.LPUCore;
  const STORAGE_KEY = "lpu-cgpa-calculator-v3";
  const THEME_KEY = "lpu-cgpa-theme";
  const COURSES_KEY = "lpu-attendance-v1";
  const PROFILE_KEY = "lpu-report-profile-v1";
  const ROUTES = ["calculator", "attendance", "guidelines", "checker", "grades"];
  const PAGE_TITLES = {
    calculator: "LPU CGPA Calculator | Academic Suite",
    attendance: "Attendance Eligibility | LPU CGPA Calculator",
    guidelines: "Passing Rules | LPU CGPA Calculator",
    checker: "LPU Academic Performance Analyzer | LPU CGPA Calculator",
    grades: "Grade Table | LPU CGPA Calculator",
  };
  const CIRCUMFERENCE = 2 * Math.PI * 56;

  const semestersContainer = document.getElementById("semesters-container");
  const semesterTemplate = document.getElementById("semester-template");
  const quickTermTemplate = document.getElementById("quick-term-template");
  const subjectRowTemplate = document.getElementById("subject-row-template");

  const gaugeArc = document.getElementById("gauge-arc");
  const attGaugeArc = document.getElementById("att-gauge-arc");
  const meterFill = document.getElementById("cgpa-meter-fill");
  const statusPill = document.getElementById("standing-pill");
  const failCountBadge = document.getElementById("fail-count-badge");
  const insightEl = document.getElementById("live-insight");

  const toastEl = document.getElementById("toast");
  const toastMsgEl = document.getElementById("toast-msg");
  const undoBtn = document.getElementById("undo-btn");

  const cmdBackdrop = document.getElementById("cmd-backdrop");
  const cmdInput = document.getElementById("cmd-input");
  const cmdList = document.getElementById("cmd-list");

  [gaugeArc, attGaugeArc].forEach((el) => {
    if (el) {
      el.style.strokeDasharray = `${CIRCUMFERENCE}`;
      el.style.strokeDashoffset = `${CIRCUMFERENCE}`;
    }
  });

  let undoCallback = null;
  let toastTimer = null;
  let celebratedDistinction = false;
  let chartGoal = 8.0;
  let latestOverall = core.computeOverall([]);
  let courses = loadCourses();
  let studentProfile = loadProfile();
  let whatIfSnapshot = null; // Non-null while non-destructive What-If grade mode is active

  function loadProfile() {
    try {
      const p = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
      if (p && typeof p === "object") return { name: String(p.name || "").trim(), reg: String(p.reg || "").trim() };
    } catch {}
    return { name: "", reg: "" };
  }
  function saveProfile() {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(studentProfile));
    } catch {}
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

  // Custom accessible confirmation modal (replaces ugly native window.confirm)
  const confirmBackdrop = document.getElementById("confirm-backdrop");
  let confirmResolver = null;
  function openConfirm(title, message, okLabel = "Confirm") {
    if (!confirmBackdrop) return Promise.resolve(false);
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
    return ROUTES.includes(raw) ? raw : "calculator";
  }

  function navigate(route, updateHash = true) {
    const target = ROUTES.includes(route) ? route : "calculator";
    if (updateHash && window.location.hash !== `#/${target}`) {
      window.location.hash = `#/${target}`;
    }
    document.querySelectorAll(".page-view").forEach((view) => {
      const show = view.dataset.view === target;
      view.classList.toggle("hidden", !show);
      if (show) {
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
    requestAnimationFrame(moveNavGlider);
    document.title = latestOverall?.hasData
      ? `${latestOverall.cgpa.toFixed(2)} CGPA · LPU Calculator`
      : (PAGE_TITLES[target] || PAGE_TITLES.calculator);
    if (target !== "calculator") document.getElementById("mob-cgpa-chip")?.classList.remove("is-visible");
    window.scrollTo({ top: 0, behavior: "auto" });

    if (target === "attendance") {
      updateAttendanceUI();
      renderCourseTracker();
    } else if (target === "checker") {
      if (typeof window.refreshLPUAnalyzer === "function") window.refreshLPUAnalyzer();
      updateReappearCalc();
    } else if (target === "grades") {
      updateGradeExplorer();
    }
  }

  window.addEventListener("hashchange", () => navigate(parseRoute(), false));

  document.addEventListener("click", (e) => {
    const link = e.target.closest("a[data-route]");
    if (!link) return;
    const r = link.dataset.route;
    if (ROUTES.includes(r)) {
      e.preventDefault();
      navigate(r, true);
    }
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
      if (card.dataset.mode === "quick") {
        return {
          mode: "quick",
          collapsed,
          tgpa: card.querySelector(".quick-tgpa").value,
          credits: card.querySelector(".quick-credits").value,
        };
      }
      return {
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
    });
  }

  function saveData() {
    if (whatIfSnapshot !== null) {
      const lbl = document.getElementById("last-saved-label");
      if (lbl) lbl.textContent = "What-If (unsaved)";
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeData()));
      const lbl = document.getElementById("last-saved-label");
      if (lbl) lbl.textContent = `Saved ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    } catch (err) {
      console.warn("Unable to save calculator data.", err);
    }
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

  function renumberSemesters() {
    const cards = semestersContainer.querySelectorAll(".semester-card");
    const jump = document.getElementById("term-jump-strip");
    cards.forEach((card, i) => {
      card.id = `term-card-${i + 1}`;
      card.querySelector(".semester-number").textContent = String(i + 1);
    });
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
          btn.textContent = `T${i + 1}`;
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

    const dupBtn = card.querySelector(".duplicate-semester");
    if (dupBtn) {
      dupBtn.addEventListener("click", () => {
        const snapshot = serializeData();
        const idx = [...semestersContainer.querySelectorAll(".semester-card")].indexOf(card);
        const copy = JSON.parse(JSON.stringify(snapshot[idx]));
        copy.collapsed = false;
        snapshot.splice(idx + 1, 0, copy);
        restoreFromData(snapshot);
        saveData();
        showToast(`Duplicated Term ${idx + 1}.`);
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

    const tgpaInput = card.querySelector(".quick-tgpa");
    const creditsInput = card.querySelector(".quick-credits");
    if (saved) {
      tgpaInput.value = saved.tgpa ?? "";
      creditsInput.value = saved.credits ?? "";
    }

    const onEdit = () => {
      validateInput(tgpaInput, 0, 10, "TGPA");
      validateInput(creditsInput, 1, 60, "Credits");
      recomputeAll();
      saveData();
    };
    tgpaInput.addEventListener("input", onEdit);
    creditsInput.addEventListener("input", onEdit);
    wireCardHeaderActions(card);
    semestersContainer.appendChild(card);
    renumberSemesters();
    return card;
  }

  function addSemester(subjects = null, collapsed = false) {
    const card = semesterTemplate.content.cloneNode(true).querySelector(".semester-card");
    card.dataset.mode = "detailed";
    if (collapsed) card.classList.add("is-collapsed");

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
        if (input === creditInput) validateInput(input, 0.5, 10, "Credits");
        if (input === marksInput) validateInput(input, 0, 100, "Marks");
        const errEl = row.querySelector(".row-error");
        if (errEl) {
          const msgs = [];
          if (creditInput.getAttribute("aria-invalid") === "true") msgs.push("Credits: 0.5–10");
          if (typeSelector.value === "marks" && marksInput.getAttribute("aria-invalid") === "true") msgs.push("Marks: 0–100");
          errEl.textContent = msgs.join(" · ");
        }
        recomputeAll();
        saveData();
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
    tweenNumber(document.getElementById("live-pct"), has ? overall.percentage : null, 1, "%");
    document.getElementById("live-credits").textContent = has ? String(overall.totalCredits) : "--";
    const mobChip = document.getElementById("mob-cgpa-chip");
    if (mobChip) mobChip.textContent = has ? `${overall.cgpa.toFixed(2)} CGPA` : "CGPA --";
    const mobSumCgpa = document.getElementById("mob-sum-cgpa");
    const mobSumTgpa = document.getElementById("mob-sum-tgpa");
    const mobSumCr = document.getElementById("mob-sum-cr");
    if (mobSumCgpa) mobSumCgpa.textContent = has ? overall.cgpa.toFixed(2) : "--";
    if (mobSumTgpa) mobSumTgpa.textContent = overall.tgpa !== null ? overall.tgpa.toFixed(2) : "--";
    if (mobSumCr) mobSumCr.textContent = has ? String(overall.totalCredits) : "--";
    document.title = has
      ? `${overall.cgpa.toFixed(2)} CGPA · LPU Calculator`
      : (PAGE_TITLES[parseRoute()] || PAGE_TITLES.calculator);
    insightEl.textContent = overall.insight;
    const fEl = document.getElementById("formula-live");
    if (fEl) {
      fEl.textContent = has
        ? `${overall.totalPoints.toFixed(1)} / ${overall.totalCredits} = ${overall.cgpa.toFixed(2)}`
        : "--";
    }

    const ratio = has ? Math.min(1, Math.max(0, overall.cgpa / 10)) : 0;
    gaugeArc.style.strokeDashoffset = `${CIRCUMFERENCE * (1 - ratio)}`;
    if (!has) gaugeArc.style.stroke = "var(--track)";
    else if (overall.cgpa >= 8.5) gaugeArc.style.stroke = "var(--emerald)";
    else if (overall.cgpa >= 7.0) gaugeArc.style.stroke = "var(--accent)";
    else if (overall.cgpa >= 5.0) gaugeArc.style.stroke = "var(--blue)";
    else gaugeArc.style.stroke = "var(--danger)";
    meterFill.style.width = `${(ratio * 100).toFixed(1)}%`;

    statusPill.className = "status-pill";
    if (overall.standing.tier === "great") statusPill.classList.add("is-great");
    else if (overall.standing.tier === "good") statusPill.classList.add("is-good");
    else if (overall.standing.tier === "low") statusPill.classList.add("is-low");
    statusPill.textContent = overall.standing.label;

    const alerts = [];
    if (overall.totalBacklogs > 0) alerts.push(`${overall.totalBacklogs} Backlog`);
    if (overall.totalFails > 0) alerts.push(`${overall.totalFails} Reappear/I`);
    failCountBadge.textContent = alerts.join(" · ");

    const refStrip = document.getElementById("placement-ref-strip");
    if (refStrip) {
      const refs = core.getPlacementReference(overall.cgpa, overall.totalBacklogs + overall.totalFails, has);
      refStrip.classList.toggle("hidden", !refs.length);
      refStrip.innerHTML = refs
        .map(
          (r) =>
            `<span class="ref-badge ${r.ok ? "ok" : ""}" title="Typical reference — ${r.note}"><svg class="ico" aria-hidden="true"><use href="#ico-${r.ok ? "check-circle" : "circle-dot"}"></use></svg>${r.label}: ${r.note}</span>`
        )
        .join("");
    }

    if (has && overall.cgpa >= 9.0 && overall.totalBacklogs + overall.totalFails === 0 && !celebratedDistinction) {
      celebratedDistinction = true;
      burstDistinctionConfetti();
    } else if (!has || overall.cgpa < 9.0) {
      celebratedDistinction = false;
    }

    renderTrendChart(overall.termResults);
    renderGradeDistribution(overall.gradeCredits);
    updateTargetCgpaUI();
  }

  function renderTrendChart(termResults) {
    const wrap = document.getElementById("trend-chart-wrap");
    const valid = termResults.filter((t) => t.valid);

    if (!valid.length) {
      wrap.innerHTML = `<div class="trend-empty">Enter marks or click <strong>Load Sample</strong> to plot your TGPA trend.</div>`;
      return;
    }

    const W = 520;
    const H = 152;
    const padL = 32;
    const padR = 56;
    const padT = 22;
    const padB = 26;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const yFor = (val) => padT + innerH * (1 - Math.min(10, Math.max(0, val)) / 10);
    const xFor = (idx) => (valid.length === 1 ? padL + innerW / 2 : padL + (innerW * idx) / (valid.length - 1));

    const pts = valid.map((t, i) => ({ x: xFor(i), y: yFor(t.tgpa), val: t.tgpa, idx: t.index }));
    const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
    const areaPath =
      valid.length > 1
        ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
        : "";
    const goalY = Number(yFor(chartGoal).toFixed(1));

    const gridLines = [0, 5, 10]
      .map((v) => {
        const y = yFor(v).toFixed(1);
        return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--line)" stroke-width="1" />
                <text x="${padL - 8}" y="${Number(y) + 3.5}" text-anchor="end" fill="var(--ink-muted)" font-size="9.5" font-family="JetBrains Mono, monospace">${v}</text>`;
      })
      .join("");

    const dots = pts
      .map(
        (p) =>
          `<circle class="trend-dot" data-term="${p.idx}" data-tgpa="${p.val.toFixed(2)}" data-cr="${valid.find((v) => v.index === p.idx)?.credits ?? 0}" data-px="${((p.x / W) * 100).toFixed(2)}" data-py="${((p.y / H) * 100).toFixed(2)}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="var(--surface)" stroke="var(--accent-bright)" stroke-width="2.5"></circle>
           <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="10" font-weight="700" font-family="JetBrains Mono, monospace">${p.val.toFixed(2)}</text>
           <text x="${p.x.toFixed(1)}" y="${H - 7}" text-anchor="middle" fill="var(--ink-muted)" font-size="10" font-family="Inter, sans-serif">T${p.idx}</text>`
      )
      .join("");

    wrap.innerHTML = `<div class="trend-wrap-rel">
      <div class="chart-tooltip hidden" id="trend-tooltip"></div>
      <svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Term-by-term TGPA trend">
        <defs>
          <linearGradient id="sgpaArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.28" />
            <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${gridLines}
        <line x1="${padL}" y1="${goalY}" x2="${W - padR}" y2="${goalY}" stroke="var(--emerald)" stroke-width="1.4" stroke-dasharray="4 4" />
        <rect x="${W - padR + 5}" y="${goalY - 8}" width="48" height="16" rx="4" fill="var(--emerald-soft)" stroke="var(--emerald-border)" stroke-width="1" />
        <text x="${W - padR + 29}" y="${goalY + 3.2}" text-anchor="middle" fill="var(--emerald)" font-size="8.8" font-weight="700" font-family="JetBrains Mono, monospace">G ${chartGoal.toFixed(1)}</text>
        ${areaPath ? `<path d="${areaPath}" fill="url(#sgpaArea)" />` : ""}
        ${valid.length > 1 ? `<path class="trend-line-draw" d="${linePath}" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" />` : ""}
        ${dots}
      </svg>
    </div>`;

    const tip = wrap.querySelector("#trend-tooltip");
    wrap.querySelectorAll(".trend-dot").forEach((dot) => {
      dot.addEventListener("pointerenter", () => {
        tip.textContent = `Term ${dot.dataset.term} · ${dot.dataset.tgpa} TGPA · ${dot.dataset.cr} cr`;
        tip.style.left = `${dot.dataset.px}%`;
        tip.style.top = `${dot.dataset.py}%`;
        tip.classList.remove("hidden");
      });
      dot.addEventListener("pointerleave", () => tip.classList.add("hidden"));
    });
  }

  document.querySelectorAll(".goal-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      chartGoal = Number(pill.dataset.goal) || 8.0;
      document.querySelectorAll(".goal-pill").forEach((p) => p.classList.toggle("active", p === pill));
      renderTrendChart(latestOverall.termResults);
    });
  });

  function renderGradeDistribution(dist) {
    const wrap = document.getElementById("dist-chart-wrap");
    const entries = core.GRADE_META.filter((g) => (dist[g.grade] || 0) > 0);
    const total = entries.reduce((sum, g) => sum + dist[g.grade], 0);
    if (!total) {
      wrap.innerHTML = `<div class="trend-empty">Detailed subject grades appear here as a credit-weighted breakdown bar.</div>`;
      return;
    }
    const bar = entries
      .map((g) => {
        const pct = ((dist[g.grade] / total) * 100).toFixed(1);
        return `<div class="dist-seg" style="width:${pct}%;background:${g.color}" title="${g.grade} (${g.desc}): ${dist[g.grade]} cr (${pct}%)"></div>`;
      })
      .join("");
    const legend = entries
      .map(
        (g) =>
          `<span><i class="dist-dot" style="background:${g.color}"></i><strong>${g.grade}</strong> ${dist[g.grade]}cr</span>`
      )
      .join("");
    wrap.innerHTML = `<div class="dist-bar">${bar}</div><div class="dist-legend">${legend}</div>`;
  }

  // ================= DEMO DATA & RESTORE =================
  function restoreFromData(data) {
    semestersContainer.innerHTML = "";
    if (!Array.isArray(data) || !data.length) {
      addSemester();
    } else {
      data.forEach((term) => {
        if (term?.mode === "quick") addQuickTerm(term);
        else addSemester(Array.isArray(term?.subjects) ? term.subjects : [], Boolean(term?.collapsed));
      });
    }
    renumberSemesters();
    recomputeAll();
  }

  function loadSampleDemo() {
    const snapshot = serializeData();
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
    if (lbl) lbl.textContent = anyOpen ? "Expand" : "Collapse";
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

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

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

  function copyWithFallback(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(() => fallbackExecCopy(text));
    }
    return Promise.resolve(fallbackExecCopy(text));
  }

  function fallbackExecCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch {}
    ta.remove();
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
        if (tr.mode === "quick") {
          return `<div class="ps-term">
            <div class="ps-term-head"><div>Term ${tr.index} — Quick Entry</div><span>${headRight}</span></div>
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
          <div class="ps-term-head"><div>Term ${tr.index}</div><span>${headRight}</span></div>
          <table class="ps-table">
            <thead><tr><th style="width:38%">Subject Code / Name</th><th style="width:12%">Credits</th><th style="width:18%">Marks / Mode</th><th style="width:20%">Grade</th><th style="width:12%">Points</th></tr></thead>
            <tbody>${body}</tbody>
          </table>
        </div>`;
      })
      .join("");

    const extraNote =
      overall.totalBacklogs > 0 || overall.totalFails > 0
        ? ` · Alerts: ${overall.totalBacklogs} Backlog (F), ${overall.totalFails} Reappear/Incomplete (E/I)`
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

  let pdfLibsPromise = null;
  function loadLocalScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing && existing.dataset.loaded === "1") return resolve();
      if (existing) {
        existing.addEventListener("load", () => resolve());
        existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)));
        return;
      }
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.addEventListener("load", () => { s.dataset.loaded = "1"; resolve(); });
      s.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)));
      document.head.appendChild(s);
    });
  }
  function ensurePdfLibs() {
    if (window.jspdf && window.jspdf.jsPDF && typeof window.jspdf.jsPDF.API?.autoTable === "function") {
      return Promise.resolve();
    }
    if (!pdfLibsPromise) {
      pdfLibsPromise = loadLocalScript("./vendor/jspdf.umd.min.js")
        .then(() => loadLocalScript("./vendor/jspdf.plugin.autotable.min.js"))
        .catch((err) => { pdfLibsPromise = null; throw err; });
    }
    return pdfLibsPromise;
  }

  async function exportFormattedPdf() {
    try {
      await ensurePdfLibs();
    } catch {
      buildPrintSheet();
      showToast("PDF library unavailable — opening print-to-PDF dialog.");
      window.print();
      return;
    }

    const terms = serializeData();
    const overall = latestOverall;
    const dateLabel = getFormatDate();
    const jsPdfLib = window.jspdf && window.jspdf.jsPDF;

    if (!jsPdfLib || typeof jsPdfLib.API?.autoTable !== "function") {
      buildPrintSheet();
      showToast("Opening print-to-PDF dialog (A4 formatted marksheet).");
      window.print();
      return;
    }

    const doc = new jsPdfLib({ orientation: "portrait", unit: "mm", format: "a4" });
    const W = doc.internal.pageSize.getWidth();
    const margin = 14;

    // Header band with vector brand monogram
    doc.setFillColor(20, 20, 19);
    doc.rect(0, 0, W, 28, "F");
    doc.setFillColor(201, 71, 0);
    doc.rect(0, 28, W, 1.5, "F");

    // Draw ascending-bars brand monogram in vector
    const lx = margin;
    const ly = 7.5;
    doc.setFillColor(34, 38, 46);
    doc.roundedRect(lx, ly, 12.5, 12.5, 2.2, 2.2, "F");
    doc.setFillColor(148, 163, 184);
    doc.rect(lx + 2.4, ly + 6.9, 1.9, 3.3, "F");
    doc.setFillColor(255, 255, 255);
    doc.rect(lx + 5.3, ly + 4.8, 1.9, 5.4, "F");
    doc.setFillColor(232, 106, 42);
    doc.rect(lx + 8.2, ly + 2.5, 1.9, 7.7, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14.5);
    doc.text("LPU CGPA Calculator", margin + 16, 13.2);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(205, 210, 218);
    const pdfProfile = [studentProfile.name, studentProfile.reg ? `Reg. ${studentProfile.reg}` : ""].filter(Boolean).join(" · ");
    doc.text(pdfProfile || "Unofficial Student Summary  ·  Formula: CGPA × 10", margin + 16, 19.2);
    doc.setFont("courier", "normal");
    doc.text(`Date: ${dateLabel}`, W - margin, 12.8, { align: "right" });
    doc.text("lpu-cgpa-calculator-nu.vercel.app", W - margin, 19.2, { align: "right" });

    // 4 KPI Boxes
    const boxY = 35;
    const gap = 3.5;
    const boxW = (W - margin * 2 - gap * 3) / 4;
    const kpis = [
      ["OVERALL CGPA", overall.hasData ? `${overall.cgpa.toFixed(2)} / 10` : "--"],
      ["PERCENTAGE (x10)", overall.hasData ? `${overall.percentage.toFixed(1)}%` : "--"],
      ["TOTAL CREDITS", overall.hasData ? String(overall.totalCredits) : "0"],
      ["STANDING", overall.standing.label],
    ];
    kpis.forEach(([lbl, val], i) => {
      const x = margin + i * (boxW + gap);
      doc.setFillColor(250, 249, 245);
      doc.setDrawColor(212, 212, 216);
      doc.roundedRect(x, boxY, boxW, 17, 1.5, 1.5, "FD");
      doc.setFillColor(229, 83, 0);
      doc.rect(x, boxY, 1.6, 17, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.6);
      doc.setTextColor(113, 113, 122);
      doc.text(lbl, x + 4, boxY + 5.5);
      doc.setFont("courier", "bold");
      doc.setFontSize(i === 3 ? 9.5 : 12);
      doc.setTextColor(17, 17, 16);
      doc.text(val, x + 4, boxY + 12.6);
    });

    let y = 59;
    overall.termResults.forEach((tr, idx) => {
      if (y > 258) {
        doc.addPage();
        y = 18;
      }
      const term = terms[idx] || {};
      const title = tr.mode === "quick" ? `Term ${tr.index} (Quick Entry)` : `Term ${tr.index}`;
      const rightTxt = `TGPA: ${tr.valid ? tr.tgpa.toFixed(2) : "--"}   |   Credits: ${tr.credits || 0}`;

      doc.setFillColor(24, 24, 27);
      doc.roundedRect(margin, y, W - margin * 2, 7.5, 1, 1, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.text(title, margin + 3.5, y + 5.1);
      doc.setFont("courier", "bold");
      doc.setTextColor(255, 176, 122);
      doc.text(rightTxt, W - margin - 3.5, y + 5.1, { align: "right" });

      if (tr.mode === "quick") {
        doc.autoTable({
          startY: y + 7.5,
          margin: { left: margin, right: margin },
          body: [["Previous term summary entered directly via TGPA & total credits.", tr.valid ? tr.tgpa.toFixed(2) : "--", String(tr.credits || 0)]],
          columns: [
            { header: "Summary", dataKey: 0 },
            { header: "TGPA", dataKey: 1 },
            { header: "Credits", dataKey: 2 },
          ],
          styles: { fontSize: 8.5, cellPadding: 2.8, textColor: [30, 30, 30] },
          headStyles: { fillColor: [243, 244, 246], textColor: [75, 85, 99], fontSize: 7.5 },
          theme: "grid",
        });
      } else {
        const rows = getTranscriptRows(term);
        const bodyRows = rows.length
          ? rows.map((r) => [r.name, r.credits, r.score, r.grade, r.pts])
          : [["No subjects entered", "--", "--", "--", "--"]];
        doc.autoTable({
          startY: y + 7.5,
          margin: { left: margin, right: margin },
          head: [["Subject Code / Name", "Credits", "Marks / Mode", "Grade", "Points"]],
          body: bodyRows,
          styles: { fontSize: 8.5, cellPadding: 2.6, textColor: [24, 24, 27] },
          headStyles: { fillColor: [243, 244, 246], textColor: [75, 85, 99], fontSize: 7.5, fontStyle: "bold" },
          columnStyles: {
            0: { cellWidth: 68 },
            1: { cellWidth: 20, halign: "center" },
            2: { cellWidth: 34, halign: "center" },
            3: { cellWidth: 38, halign: "center" },
            4: { cellWidth: 22, halign: "center" },
          },
          didParseCell: (data) => {
            if (data.section === "body" && data.column.index === 3) {
              const t = String(data.cell.raw || "");
              if (t.includes("Backlog") || t.includes("Reappear")) {
                data.cell.styles.textColor = [190, 18, 60];
                data.cell.styles.fontStyle = "bold";
              } else if (t.includes("Incomplete")) {
                data.cell.styles.textColor = [124, 58, 237];
                data.cell.styles.fontStyle = "bold";
              }
            }
          },
          theme: "grid",
        });
      }
      y = doc.lastAutoTable.finalY + 7;
    });

    // Footer disclaimer on last page
    const pageH = doc.internal.pageSize.getHeight();
    doc.setDrawColor(212, 212, 216);
    doc.line(margin, pageH - 15, W - margin, pageH - 15);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(107, 114, 128);
    const alertNote =
      overall.totalBacklogs > 0 || overall.totalFails > 0
        ? ` | Alerts: ${overall.totalBacklogs} Backlog (F), ${overall.totalFails} Reappear/Inc (E/I)`
        : "";
    doc.text(
      `Estimate based on LPU standard grade table; actual grades may vary due to relative grading.${alertNote}`,
      margin,
      pageH - 9.5
    );
    doc.text("LPU All Updates", W - margin, pageH - 9.5, { align: "right" });

    const fname = overall.hasData ? `LPU_Academic_Summary_${overall.cgpa.toFixed(2)}.pdf` : "LPU_Academic_Summary.pdf";
    doc.save(fname);
    showToast(`Downloaded ${fname}.`);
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
    infoName.value = studentProfile.name;
    infoReg.value = studentProfile.reg;
    infoBackdrop.classList.remove("hidden");
    infoName.focus();
  }
  function closeInfoModal() { infoBackdrop.classList.add("hidden"); }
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
  const attFill = document.getElementById("att-bar-fill");
  const attSkipGrid = document.getElementById("att-skip-grid");
  const attDialPct = document.getElementById("att-dial-pct");
  const attDialLabel = document.getElementById("att-dial-label");

  function updateAttendanceUI() {
    const rawAtt = attDone.value.trim();
    const rawTot = attTotal.value.trim();
    const zonePill = document.getElementById("att-zone-pill");
    const bonusPill = document.getElementById("att-bonus-pill");
    if (rawAtt === "" || rawTot === "") {
      attOut.className = "tool-output";
      attOut.textContent = "Enter your attended and total classes to check eligibility and safe absences.";
      attFill.style.width = "0%";
      attDialPct.textContent = "--";
      attDialLabel.textContent = "Enter data";
      attSkipGrid.innerHTML = "";
      attGaugeArc.style.strokeDashoffset = `${CIRCUMFERENCE}`;
      if (zonePill) { zonePill.className = "att-zone-pill bonus"; zonePill.textContent = "No data yet"; }
      if (bonusPill) bonusPill.textContent = "Bonus: —";
      return;
    }
    const res = core.computeAttendance(Number(rawAtt), Number(rawTot), Number(attTarget.value));
    if (!res.valid) {
      attOut.className = "tool-output";
      attOut.textContent = "Enter valid attended and total classes (attended ≤ total, total > 0).";
      attFill.style.width = "0%";
      attDialPct.textContent = "--";
      attDialLabel.textContent = "Invalid";
      attSkipGrid.innerHTML = "";
      attGaugeArc.style.strokeDashoffset = `${CIRCUMFERENCE}`;
      if (zonePill) { zonePill.className = "att-zone-pill bonus"; zonePill.textContent = "—"; }
      if (bonusPill) bonusPill.textContent = "Bonus: —";
      return;
    }

    const zoneColor = res.zone === "eligible" ? "var(--emerald)" : res.zone === "condonation" ? "var(--accent)" : "var(--danger)";
    attFill.style.width = `${Math.min(100, res.currentPct).toFixed(1)}%`;
    attFill.style.background = zoneColor;
    attDialPct.textContent = `${res.currentPct.toFixed(1)}%`;
    attDialLabel.textContent =
      res.zone === "eligible"
        ? "Eligible"
        : res.zone === "condonation"
          ? "Condonation"
          : res.zone === "below-required"
            ? "Below Target"
            : "Detained Risk";
    attGaugeArc.style.stroke = zoneColor;
    attGaugeArc.style.strokeDashoffset = `${CIRCUMFERENCE * (1 - Math.min(1, res.currentPct / 100))}`;
    if (zonePill) {
      zonePill.className = `att-zone-pill ${res.zone === "below-required" ? "detained" : res.zone}`;
      zonePill.textContent = res.zoneLabel;
    }
    if (bonusPill) bonusPill.textContent = `Bonus: +${res.bonusMarks} / 5*`;

    const extraNote = res.condonationNote && res.requiredPct !== 75
      ? `<br/><span class="hint-sm">${escapeHtml(res.condonationNote)}</span>`
      : "";
    if (res.isSafe) {
      attOut.className = "tool-output ok";
      attOut.innerHTML = `You are at or above <strong>${res.requiredPct.toFixed(0)}%</strong>. You can safely miss <strong>${res.canMiss}</strong> more class(es).${extraNote}`;
    } else {
      attOut.className = "tool-output bad";
      attOut.innerHTML = `Below <strong>${res.requiredPct.toFixed(0)}%</strong>. Attend the next <strong>${res.needConsecutive}</strong> class(es) consecutively to recover.${extraNote}`;
    }

    attSkipGrid.innerHTML = res.skipPreview
      .map(
        (s) =>
          `<div class="skip-tile ${s.safe ? "safe" : "risk"}"><small>Skip ${s.miss}</small><strong>${s.pct.toFixed(1)}%</strong></div>`
      )
      .join("");
  }
  [attDone, attTotal, attTarget].forEach((el) => el.addEventListener("input", updateAttendanceUI));

  function loadCourses() {
    try {
      const parsed = JSON.parse(localStorage.getItem(COURSES_KEY) || "null");
      if (Array.isArray(parsed)) return parsed;
    } catch {}
    return [];
  }

  function saveCourses() {
    try {
      localStorage.setItem(COURSES_KEY, JSON.stringify(courses));
    } catch {}
  }

  function renderCourseTracker() {
    const list = document.getElementById("course-tracker-list");
    list.innerHTML = "";
    if (!courses.length) {
      list.innerHTML = `<div class="trend-empty">No courses tracked yet. Add a subject above to tap Present / Absent daily.</div>`;
      return;
    }
    courses.forEach((c, idx) => {
      const res = c.total > 0 ? core.computeAttendance(c.attended, c.total, 75) : null;
      const pctText = res?.valid ? `${res.currentPct.toFixed(1)}%` : "--";
      const safe = res?.valid ? res.isSafe : true;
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
          <button type="button" class="btn btn-xs" data-act="p">+ Present</button>
          <button type="button" class="btn btn-xs btn-danger" data-act="a">+ Absent</button>
          <button type="button" class="btn-icon del" data-act="d" title="Remove course"><svg class="ico ico-trash" aria-hidden="true"><use href="#ico-trash"></use></svg></button>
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
  // Quick Reappear Weightage Check (kept here for standalone 4-box calculator)

  // Reappear Weightage Calculator (Official combined MTE + ETE rule)
  const rpMteW = document.getElementById("rp-mte-w");
  const rpEteW = document.getElementById("rp-ete-w");
  const rpCa = document.getElementById("rp-ca");
  const rpAtt = document.getElementById("rp-att");
  const rpOut = document.getElementById("rp-output");

  function updateReappearCalc() {
    if (!rpOut) return;
    if (
      rpMteW.value.trim() === "" ||
      rpEteW.value.trim() === "" ||
      rpCa.value.trim() === "" ||
      rpAtt.value.trim() === ""
    ) {
      rpOut.className = "tool-output";
      rpOut.textContent = "Enter your course MTE & ETE weightages plus carried-forward CA & Attendance marks.";
      return;
    }
    const r = core.computeReappearRequirement(rpMteW.value, rpEteW.value, rpCa.value, rpAtt.value);
    if (!r.valid) {
      rpOut.className = "tool-output bad";
      rpOut.textContent = r.message;
      return;
    }
    if (!r.achievable) {
      rpOut.className = "tool-output bad";
      rpOut.innerHTML = `Even scoring full <strong>${r.combinedWeight} / ${r.combinedWeight}</strong> gives only <strong>${r.maxPossibleOverall.toFixed(1)} overall</strong> (below 40). Consider voluntary <strong>E &rarr; F conversion</strong> to repeat internals.`;
      return;
    }
    rpOut.className = "tool-output ok";
    const reason = r.boundBy === "overall-40" ? "governed by the 40 overall threshold" : "governed by the 30% exam threshold";
    rpOut.innerHTML = `Combined exam weightage: <strong>${r.combinedWeight}</strong> (MTE + ETE).<br/>Minimum required: <strong>${r.requiredWeighted.toFixed(1)} / ${r.combinedWeight}</strong> (<strong>${r.requiredPct.toFixed(1)}%</strong>), ${reason}.<br/><span class="hint-sm">Exam 30% minimum: ${r.minExam30.toFixed(1)} · Overall 40 minimum (with ${r.internalTotal.toFixed(1)} CA + Attendance): ${r.minForOverall40.toFixed(1)}.</span>`;
  }
  [rpMteW, rpEteW, rpCa, rpAtt].forEach((el) => el?.addEventListener("input", updateReappearCalc));

  // ================= PAGE 5: GRADE TABLE EXPLORER =================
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
    if (metaTheme) metaTheme.setAttribute("content", theme === "dark" ? "#0b0d11" : "#f6f5f1");
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {}
    themeBtn.innerHTML = theme === "dark" ? '<svg class="ico ico-sun" aria-hidden="true"><use href="#ico-sun"></use></svg>' : '<svg class="ico ico-moon" aria-hidden="true"><use href="#ico-moon"></use></svg>';
    themeBtn.title = theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
  }
  const initialTheme = localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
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
      if (mobChipEl) mobChipEl.classList.toggle("is-visible", window.scrollY > 220 && parseRoute() === "calculator");
    },
    { passive: true }
  );

  // ================= COMMAND PALETTE (Ctrl/Cmd + K) =================
  const COMMANDS = [
    { label: "Calculator", icon: "calculator", key: "Home", run: () => navigate("calculator") },
    { label: "Attendance Eligibility", icon: "calendar-check", key: "Attend", run: () => navigate("attendance") },
    { label: "Passing Rules", icon: "book-open", key: "Rules", run: () => navigate("guidelines") },
    { label: "LPU Academic Performance Analyzer", icon: "chart-line", key: "Analyzer", run: () => navigate("checker") },
    { label: "Grade Table", icon: "table", key: "Grades", run: () => navigate("grades") },
    { label: "Import from UMS", icon: "paste", key: "UMS", run: () => { navigate("calculator"); openUmsModal(); } },
    { label: "Load Sample Data", icon: "play", key: "Sample", run: () => { navigate("calculator"); loadSampleDemo(); } },
    { label: "Copy Academic Summary", icon: "copy", key: "Copy", run: () => document.getElementById("copy-summary-btn").click() },
    { label: "Export PDF Report", icon: "file-pdf", key: "PDF", run: () => exportFormattedPdf() },
    { label: "Print A4 Report", icon: "print", key: "Print", run: () => { buildPrintSheet(); window.print(); } },
    { label: "Toggle Color Theme", icon: "moon", key: "Theme", run: () => themeBtn.click() },
  ];

  // ================= UMS PASTE IMPORT MODAL =================
  const umsBackdrop = document.getElementById("ums-backdrop");
  const umsTextarea = document.getElementById("ums-textarea");
  const umsPreviewWrap = document.getElementById("ums-preview-wrap");
  const umsCountLabel = document.getElementById("ums-count-label");
  const umsImportBtn = document.getElementById("ums-import-btn");
  let umsParsedRows = [];

  function openUmsModal() {
    umsBackdrop.classList.remove("hidden");
    umsTextarea.focus();
    updateUmsPreview();
  }
  function closeUmsModal() {
    umsBackdrop.classList.add("hidden");
  }
  function updateUmsPreview() {
    umsParsedRows = core.parseUmsPaste(umsTextarea.value);
    umsCountLabel.textContent = `${umsParsedRows.length} subject${umsParsedRows.length === 1 ? "" : "s"} detected`;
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
    addSemester(umsParsedRows, false);
    recomputeAll();
    saveData();
    const count = umsParsedRows.length;
    umsTextarea.value = "";
    updateUmsPreview();
    closeUmsModal();
    showToast(`Imported ${count} subject${count === 1 ? "" : "s"} as a new term.`);
  });

  let cmdIndex = 0;

  function openCmd() {
    cmdBackdrop.classList.remove("hidden");
    cmdInput.value = "";
    cmdIndex = 0;
    renderCmdList("");
    cmdInput.focus();
  }
  function closeCmd() {
    cmdBackdrop.classList.add("hidden");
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
    if (kind === "privacy") {
      trustTitle.textContent = "Privacy & Local Storage";
      trustBody.innerHTML = `<p><strong>100% browser-local:</strong> Your terms, marks, attendance logs, student name, registration number, and Analyzer entries are saved only in your browser&rsquo;s <code>localStorage</code>.</p>
        <p><strong>Zero uploads, zero login:</strong> This site has no backend, no database, and no analytics trackers. UMS paste text, PDF uploads, and screenshot OCR are processed entirely on your device.</p>
        <p><strong>Offline libraries:</strong> Icons are inline SVG and PDF export (<code>jsPDF</code>) is bundled locally for offline use.</p>`;
    } else {
      trustTitle.textContent = "About This Tool";
      trustBody.innerHTML = `<p><strong>Unofficial &amp; student-built:</strong> LPU CGPA Calculator is an independent, free academic utility maintained for Lovely Professional University students. It is not affiliated with or endorsed by LPU.</p>
        <p><strong>Rule sources:</strong> Grading scale and passing rules reference circular <code>LPU/DOE/IC/220412/002</code>, transcript notes, and <a href="https://happenings.lpu.in/understanding-the-grading-system-in-lpu/" target="_blank" rel="noopener noreferrer">LPU&rsquo;s Grading System Guide</a> (<strong>Last verified: December 29, 2026</strong>).</p>
        <p><strong>Always verify on UMS:</strong> Actual grades may differ due to relative grading or updated circulars.</p>`;
    }
    trustBackdrop.classList.remove("hidden");
    document.getElementById("trust-ok-btn")?.focus();
  }
  function closeTrustModal() {
    trustBackdrop?.classList.add("hidden");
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
      saveData();
      showToast("All entries are saved locally in your browser.");
    } else if (e.key === "Escape") {
      if (confirmBackdrop && !confirmBackdrop.classList.contains("hidden")) closeConfirm(false);
      if (trustBackdrop && !trustBackdrop.classList.contains("hidden")) closeTrustModal();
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

  // ================= PHASE 4: WHAT-IF, BACKUP/RESTORE, TARGET CGPA & ETE ESTIMATOR =================
  function setWhatIfActive(active) {
    const toggleBtn = document.getElementById("whatif-toggle-btn");
    const banner = document.getElementById("whatif-banner");
    const lbl = document.getElementById("last-saved-label");
    if (toggleBtn) toggleBtn.setAttribute("aria-pressed", String(active));
    banner?.classList.toggle("hidden", !active);
    if (!active && lbl) lbl.textContent = "Saved locally";
    if (active && lbl) lbl.textContent = "What-If (unsaved)";
  }

  document.getElementById("whatif-toggle-btn")?.addEventListener("click", () => {
    if (whatIfSnapshot === null) {
      whatIfSnapshot = JSON.parse(JSON.stringify(serializeData()));
      setWhatIfActive(true);
      showToast("What-If Mode enabled — saved data will not change.");
    } else {
      const snap = whatIfSnapshot;
      whatIfSnapshot = null;
      restoreFromData(snap);
      setWhatIfActive(false);
      showToast("What-If discarded. Saved data restored.");
    }
  });
  document.getElementById("whatif-discard-btn")?.addEventListener("click", () => {
    if (whatIfSnapshot === null) return;
    const snap = whatIfSnapshot;
    whatIfSnapshot = null;
    restoreFromData(snap);
    setWhatIfActive(false);
    showToast("What-If changes discarded.");
  });
  document.getElementById("whatif-apply-btn")?.addEventListener("click", () => {
    if (whatIfSnapshot === null) return;
    whatIfSnapshot = null;
    saveData();
    setWhatIfActive(false);
    showToast("What-If grades applied and saved locally.");
  });

  // JSON Backup & Restore with strict validation
  document.getElementById("export-json-btn")?.addEventListener("click", () => {
    let analyzerState = null;
    try { analyzerState = JSON.parse(localStorage.getItem("lpu-analyzer-v1") || "null"); } catch {}
    const payload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      terms: serializeData(),
      attendanceCourses: courses,
      analyzerState,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `lpu-cgpa-backup-${stamp}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Backup JSON downloaded.");
  });

  document.getElementById("import-json-input")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const errBox = document.getElementById("backup-error");
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let parsed;
      try {
        parsed = JSON.parse(String(reader.result || ""));
      } catch {
        if (errBox) {
          errBox.textContent = "Invalid JSON file. Please select a valid backup exported from this app.";
          errBox.classList.remove("hidden");
        }
        return;
      }
      const check = core.validateBackupPayload(parsed);
      if (!check.valid) {
        if (errBox) {
          errBox.textContent = `Backup rejected: ${check.errors.slice(0, 3).join(" · ")}`;
          errBox.classList.remove("hidden");
        }
        return;
      }
      errBox?.classList.add("hidden");
      const prevTerms = JSON.parse(JSON.stringify(serializeData()));
      const prevCourses = JSON.parse(JSON.stringify(courses));
      whatIfSnapshot = null;
      setWhatIfActive(false);
      restoreFromData(check.normalized.terms);
      if (check.normalized.attendanceCourses) {
        courses = check.normalized.attendanceCourses;
        saveCourses();
        renderCourseTracker();
      }
      if (check.normalized.analyzerState) {
        try { localStorage.setItem("lpu-analyzer-v1", JSON.stringify(check.normalized.analyzerState)); } catch {}
        if (typeof window.refreshLPUAnalyzer === "function") window.refreshLPUAnalyzer();
      }
      saveData();
      showToast(`Restored ${check.normalized.terms.length} term(s) from backup.`, () => {
        restoreFromData(prevTerms);
        courses = prevCourses;
        saveCourses();
        saveData();
      });
    };
    reader.readAsText(file);
  });

  function updateTargetCgpaUI() {
    const out = document.getElementById("target-cgpa-output");
    const tIn = document.getElementById("target-cgpa-input");
    const rIn = document.getElementById("target-rem-credits");
    if (!out || !tIn || !rIn) return;
    if (tIn.value.trim() === "" || rIn.value.trim() === "") {
      out.innerHTML = `<span class="hint-sm">Enter your target CGPA and remaining credits to calculate the required TGPA.</span>`;
      return;
    }
    const res = core.computeTargetCgpa(latestOverall.totalPoints, latestOverall.totalCredits, tIn.value, rIn.value);
    if (!res.valid) {
      out.innerHTML = `<span class="fail-indicator">${escapeHtml(res.message)}</span>`;
      return;
    }
    if (res.impossible) {
      out.innerHTML = `<span class="fail-indicator">Target ${res.targetCgpa.toFixed(2)} CGPA is mathematically impossible</span>
        <span class="hint-sm">Requires <strong>${res.rawRequiredTgpa.toFixed(2)}</strong> TGPA (&gt; 10.00). Highest possible CGPA with ${res.remainingCredits} cr remaining is <strong>${res.maxPossibleCgpa.toFixed(2)}</strong>.</span>`;
      return;
    }
    if (res.alreadyGuaranteed) {
      out.innerHTML = `<span style="color:var(--emerald);font-weight:700">Target already secured</span>
        <span class="hint-sm">Even with 0.00 in remaining credits, your CGPA stays &ge; ${res.targetCgpa.toFixed(2)} (min ${res.minPossibleCgpa.toFixed(2)}).</span>`;
      return;
    }
    out.innerHTML = `<span class="hint-sm">To reach <strong>${res.targetCgpa.toFixed(2)}</strong> CGPA over <strong>${res.remainingCredits}</strong> remaining credits:</span>
      <span class="mono" style="font-size:1.18rem;font-weight:700;color:var(--accent)">Required avg TGPA: ${res.requiredTgpa.toFixed(2)} / 10</span>
      <span class="hint-sm">Max possible CGPA: <strong>${res.maxPossibleCgpa.toFixed(2)}</strong> &middot; ${escapeHtml(res.estimateNote)}</span>`;
  }
  ["target-cgpa-input", "target-rem-credits"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", updateTargetCgpaUI);
  });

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
      out.innerHTML = `<span class="fail-indicator">${res.targetLetter} (${res.targetScore}+) is not reachable with current internal scores</span>
        <span class="hint-sm">Max possible total: <strong>${res.maxPossible.toFixed(1)} / 100</strong>. ${escapeHtml(res.estimateNote)}</span>`;
      return;
    }
    const bound = res.boundBy === "exam-30" ? " (governed by 30% exam passing rule)" : "";
    out.innerHTML = `<span class="hint-sm">Estimated ETE needed for <strong>${res.targetLetter} (${res.targetScore}+)</strong>${bound}:</span>
      <span class="mono" style="font-size:1.15rem;font-weight:700;color:var(--accent)">${res.requiredEtePct.toFixed(1)}% in ETE (${res.requiredEteWeighted.toFixed(1)} / ${Number(eteWEl.value).toFixed(1)} wt)</span>
      <span class="hint-sm">${escapeHtml(res.estimateNote)}</span>`;
  }
  ["ete-target-grade", "ete-ca-w", "ete-att-w", "ete-mte-w", "ete-mte-pct", "ete-ete-w"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", updateEteTargetUI);
    document.getElementById(id)?.addEventListener("change", updateEteTargetUI);
  });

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
  updateReappearCalc();
  updateGradeExplorer();
  updateTargetCgpaUI();
  updateEteTargetUI();
  navigate(parseRoute(), false);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(moveNavGlider).catch(() => {});
  }
});
