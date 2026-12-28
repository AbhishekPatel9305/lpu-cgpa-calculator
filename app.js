document.addEventListener("DOMContentLoaded", () => {
  const core = window.LPUCore;
  const STORAGE_KEY = "lpu-cgpa-calculator-v3";
  const THEME_KEY = "lpu-cgpa-theme";
  const COURSES_KEY = "lpu-attendance-v1";
  const ROUTES = ["calculator", "planner", "attendance", "guidelines", "grades"];
  const PAGE_TITLES = {
    calculator: "LPU CGPA Calculator | Academic Suite",
    planner: "Target & Reappear Planner | LPU CGPA Suite",
    attendance: "75% Attendance Guard | LPU CGPA Suite",
    guidelines: "Passing Criteria & Self-Check | LPU CGPA Suite",
    grades: "Grade Point Table & Explorer | LPU CGPA Suite",
  };
  const CIRCUMFERENCE = 2 * Math.PI * 56;

  // DOM References
  const semestersContainer = document.getElementById("semesters-container");
  const semesterTemplate = document.getElementById("semester-template");
  const quickTermTemplate = document.getElementById("quick-term-template");
  const subjectRowTemplate = document.getElementById("subject-row-template");

  const gaugeArc = document.getElementById("gauge-arc");
  const attGaugeArc = document.getElementById("att-gauge-arc");
  const meterFill = document.getElementById("cgpa-meter-fill");
  const statusPill = document.getElementById("standing-pill");
  const failCountBadge = document.getElementById("fail-count-badge");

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
  let latestOverall = core.computeOverall([]);
  let boostQueue = [];
  let courses = loadCourses();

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
    const colors = ["#e55300", "#ff8a47", "#10b981", "#2563eb", "#fbbf24"];
    const pieces = Array.from({ length: 48 }, () => ({
      x: canvas.width * (0.25 + Math.random() * 0.5),
      y: canvas.height * 0.18,
      vx: (Math.random() - 0.5) * 9,
      vy: -5 - Math.random() * 6,
      size: 5 + Math.random() * 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.22,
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
      if (frame < 85 && pieces.some((p) => p.life > 0)) requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    requestAnimationFrame(tick);
  }

  // ================= MULTI-PAGE HASH ROUTER =================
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
        link.classList.toggle("active", link.dataset.route === target);
      }
    });
    document.title = PAGE_TITLES[target] || PAGE_TITLES.calculator;
    window.scrollTo({ top: 0, behavior: "auto" });

    if (target === "planner") {
      syncPlannerView();
    } else if (target === "attendance") {
      updateAttendanceUI();
      renderCourseTracker();
    } else if (target === "guidelines") {
      updatePassChecker();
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
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeData()));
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
    cards.forEach((card, i) => {
      card.querySelector(".semester-number").textContent = String(i + 1);
    });
    document.getElementById("live-terms").textContent = String(cards.length);
  }

  function wireCardHeaderActions(card) {
    card.querySelector(".term-title-btn").addEventListener("click", () => {
      card.classList.toggle("is-collapsed");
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

    card.querySelector(".add-preset-btn").addEventListener("click", () => {
      const presets = [
        { name: "Core Theory I", credits: "4", type: "marks", marks: "" },
        { name: "Core Theory II", credits: "4", type: "marks", marks: "" },
        { name: "Engineering Math", credits: "4", type: "marks", marks: "" },
        { name: "Lab / Practical", credits: "2", type: "marks", marks: "" },
        { name: "Soft Skills / Minor", credits: "3", type: "marks", marks: "" },
      ];
      presets.forEach((p) => addSubject(listEl, card, p));
      recomputeAll();
      saveData();
      showToast("Added 5 standard LPU credit rows.");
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

  function addSubject(listEl, card, saved = null) {
    const row = subjectRowTemplate.content.cloneNode(true).querySelector(".subject-row");
    const count = listEl.querySelectorAll(".subject-row").length + 1;
    const nameInput = row.querySelector(".subject-name");
    const creditInput = row.querySelector(".credit-input");
    const marksInput = row.querySelector(".marks-input");
    const gradeSelect = row.querySelector(".grade-select");
    const typeSelector = row.querySelector(".input-type-selector");

    nameInput.value = saved?.name || `Subject ${count}`;
    if (saved) {
      creditInput.value = saved.credits ?? "";
      typeSelector.value = saved.type === "grade" ? "grade" : "marks";
      marksInput.value = saved.marks ?? "";
      gradeSelect.value = saved.grade ?? "10";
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

    [nameInput, creditInput, marksInput, gradeSelect].forEach((input) => {
      const handle = () => {
        if (input === creditInput) validateInput(input, 0.5, 10, "Credits");
        if (input === marksInput) validateInput(input, 0, 100, "Marks");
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

    // Update each term card header & fail rows
    const cards = [...semestersContainer.querySelectorAll(".semester-card")];
    cards.forEach((card, i) => {
      const res = overall.termResults[i];
      card.querySelector(".sgpa-value").textContent = res.valid ? res.tgpa.toFixed(2) : "--";
      card.querySelector(".term-meta").textContent = res.credits > 0 ? `${res.credits} cr` : "";

      if (card.dataset.mode === "detailed") {
        card.querySelectorAll(".subject-row").forEach((row) => {
          const type = row.querySelector(".input-type-selector").value;
          const mRaw = row.querySelector(".marks-input").value.trim();
          const cRaw = row.querySelector(".credit-input").value.trim();
          let isFail = false;
          if (cRaw !== "" && Number(cRaw) >= 0.5) {
            if (type === "marks" && mRaw !== "") {
              const m = Number(mRaw);
              isFail = Number.isFinite(m) && m >= 0 && m < 40;
            } else if (type === "grade") {
              isFail = Number(row.querySelector(".grade-select").value) === 0;
            }
          }
          row.classList.toggle("is-fail", isFail);
          row.querySelector(".fail-indicator").textContent = isFail ? "FAIL / REAPPEAR (E)" : "";
        });
      }
    });

    // Update Dial & Overall Result Card
    const has = overall.hasData;
    const cgpaStr = has ? overall.cgpa.toFixed(2) : "--";
    const tgpaStr = overall.tgpa !== null ? overall.tgpa.toFixed(2) : "--";
    const pctStr = has ? `${overall.percentage.toFixed(1)}%` : "--";
    const crStr = has ? String(overall.totalCredits) : "--";

    document.getElementById("live-cgpa").textContent = cgpaStr;
    document.getElementById("live-tgpa").textContent = tgpaStr;
    document.getElementById("live-pct").textContent = pctStr;
    document.getElementById("live-credits").textContent = crStr;
    document.getElementById("final-cgpa").textContent = cgpaStr;
    document.getElementById("final-pct").textContent = pctStr;
    document.getElementById("final-credits").textContent = crStr;

    // 4-credit relative projection row
    const projRow = document.getElementById("projected-cgpa-row");
    const projVal = document.getElementById("projected-cgpa");
    if (has && Math.abs(overall.projectedCgpa - overall.cgpa) > 0.009) {
      const delta = overall.projectedCgpa - overall.cgpa;
      projRow.classList.remove("hidden");
      projVal.textContent = `${overall.projectedCgpa.toFixed(2)} (${delta >= 0 ? "+" : ""}${delta.toFixed(2)})`;
    } else {
      projRow.classList.add("hidden");
    }

    // Dial Arc & Standing Pill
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
    failCountBadge.textContent = overall.totalFails > 0 ? `${overall.totalFails} Reappear` : "";

    // Subtle celebration once upon crossing 8.5 Distinction
    if (has && overall.cgpa >= 8.5 && !celebratedDistinction) {
      celebratedDistinction = true;
      burstDistinctionConfetti();
    } else if (!has || overall.cgpa < 8.5) {
      celebratedDistinction = false;
    }

    renderTrendChart(overall.termResults);
    renderGradeDistribution(overall.gradeCredits);
    syncPlannerView();
  }

  function renderTrendChart(termResults) {
    const wrap = document.getElementById("trend-chart-wrap");
    const valid = termResults.filter((t) => t.valid);
    const goal = Math.min(10, Math.max(0, Number(document.getElementById("target-cgpa-input").value) || 8));
    document.getElementById("trend-goal-label").textContent = `Target: ${goal.toFixed(2)}`;

    if (!valid.length) {
      wrap.innerHTML = `<div class="trend-empty">Add marks in at least one term (or click <strong>Try Sample Data</strong>) to plot your SGPA trajectory.</div>`;
      return;
    }

    const W = 520;
    const H = 148;
    const padL = 32;
    const padR = 16;
    const padT = 18;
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
    const goalY = yFor(goal).toFixed(1);

    const gridLines = [0, 5, 7.5, 10]
      .map((v) => {
        const y = yFor(v).toFixed(1);
        return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="var(--line)" stroke-width="1" />
                <text x="${padL - 6}" y="${Number(y) + 3}" text-anchor="end" fill="var(--ink-muted)" font-size="9.5" font-family="JetBrains Mono, monospace">${v}</text>`;
      })
      .join("");

    const dots = pts
      .map(
        (p) =>
          `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.5"><title>Term ${p.idx}: ${p.val.toFixed(2)} TGPA</title></circle>
           <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="10" font-weight="700" font-family="JetBrains Mono, monospace">${p.val.toFixed(2)}</text>
           <text x="${p.x.toFixed(1)}" y="${H - 7}" text-anchor="middle" fill="var(--ink-muted)" font-size="10" font-family="Inter, sans-serif">T${p.idx}</text>`
      )
      .join("");

    wrap.innerHTML = `
      <svg class="trend-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Term-by-term TGPA trend">
        <defs>
          <linearGradient id="sgpaArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.22" />
            <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.01" />
          </linearGradient>
        </defs>
        ${gridLines}
        <line x1="${padL}" y1="${goalY}" x2="${W - padR}" y2="${goalY}" stroke="var(--emerald)" stroke-width="1.4" stroke-dasharray="4 4" />
        ${areaPath ? `<path d="${areaPath}" fill="url(#sgpaArea)" />` : ""}
        ${valid.length > 1 ? `<path d="${linePath}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />` : ""}
        ${dots}
      </svg>`;
  }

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
        return `<div class="dist-seg" style="width:${pct}%;background:${g.color}" title="${g.grade}: ${dist[g.grade]} cr (${pct}%)"></div>`;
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
          { name: "CSE 306 · DBMS", credits: "4", type: "marks", marks: "84", grade: "9" },
          { name: "CSE 310 · Java", credits: "4", type: "marks", marks: "88", grade: "9" },
          { name: "MTH 166 · Differential Eq.", credits: "4", type: "marks", marks: "76", grade: "8" },
          { name: "PEA 305 · Analytical Skills", credits: "3", type: "marks", marks: "91", grade: "10" },
          { name: "CSE 316 · Operating Systems", credits: "3", type: "marks", marks: "64", grade: "7" },
          { name: "INT 217 · Lab", credits: "2", type: "grade", marks: "", grade: "10" },
        ],
      },
    ];
    restoreFromData(sample);
    saveData();
    showToast("Sample 3-term LPU data loaded!", () => {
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
    cards.forEach((c) => c.classList.toggle("is-collapsed", anyOpen));
    saveData();
  });
  document.getElementById("reset-btn").addEventListener("click", () => {
    if (!window.confirm("Reset all terms and subjects?")) return;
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

  document.getElementById("copy-summary-btn").addEventListener("click", () => {
    const cgpa = latestOverall.hasData ? latestOverall.cgpa.toFixed(2) : "0.00";
    const pct = latestOverall.hasData ? latestOverall.percentage.toFixed(1) : "0.0";
    const msg = `LPU Academic Summary\nCGPA: ${cgpa} / 10.00\nOfficial % (×10): ${pct}%\nTotal Credits: ${latestOverall.totalCredits}\nVia lpu-cgpa-calculator-nu.vercel.app`;
    navigator.clipboard?.writeText(msg).catch(() => {});
    showToast("Summary copied for WhatsApp / Resume!");
  });

  document.getElementById("export-json-btn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(serializeData(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lpu_cgpa_backup.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported lpu_cgpa_backup.json");
  });

  document.getElementById("import-json-input").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (Array.isArray(parsed)) {
        restoreFromData(parsed);
        saveData();
        showToast("Backup restored successfully!");
      } else {
        showToast("Invalid backup structure.");
      }
    } catch {
      showToast("Could not parse JSON backup file.");
    }
    e.target.value = "";
  });

  document.getElementById("print-btn").addEventListener("click", () => {
    const ts = document.getElementById("print-timestamp");
    if (ts) ts.textContent = `Generated: ${new Date().toLocaleString()}`;
    window.print();
  });

  // ================= PAGE 2: PLANNER, CONVERTER & BOOST QUEUE =================
  const targetInput = document.getElementById("target-cgpa-input");
  const targetSlider = document.getElementById("target-cgpa-slider");
  const remCreditsInput = document.getElementById("rem-credits-input");
  const targetOut = document.getElementById("target-output");

  function updateTargetPlanner() {
    const tgt = Number(targetInput.value);
    const rem = Number(remCreditsInput.value);
    const plan = core.computeTargetPlan(latestOverall.totalPoints, latestOverall.totalCredits, tgt, rem);
    document.getElementById("planner-current-stat").textContent = latestOverall.hasData
      ? `${latestOverall.cgpa.toFixed(2)} CGPA (${latestOverall.totalCredits} cr)`
      : "No terms entered yet (assuming 0 cr)";

    if (plan.status === "invalid") {
      targetOut.className = "tool-output";
      targetOut.textContent = plan.message;
    } else if (plan.status === "unreachable") {
      targetOut.className = "tool-output bad";
      targetOut.innerHTML = `Unreachable in <strong>${rem} credits</strong> — requires <strong>${plan.requiredTgpa.toFixed(2)} TGPA</strong>. Even a perfect 10.0 caps you at <strong>${plan.maxPossibleCgpa.toFixed(2)} CGPA</strong>.`;
    } else if (plan.status === "secured") {
      targetOut.className = "tool-output ok";
      targetOut.innerHTML = `Target already secured! Your current standing comfortably clears <strong>${tgt.toFixed(2)} CGPA</strong>.`;
    } else if (plan.status === "stretch") {
      targetOut.className = "tool-output";
      targetOut.innerHTML = `Stretch goal: average <strong>${plan.requiredTgpa.toFixed(2)} TGPA</strong> (${plan.hint}) across <strong>${rem} credits</strong> to reach <strong>${tgt.toFixed(2)}</strong>.`;
    } else {
      targetOut.className = "tool-output ok";
      targetOut.innerHTML = `Within reach! Score <strong>${plan.requiredTgpa.toFixed(2)} avg TGPA</strong> (${plan.hint}) across <strong>${rem} credits</strong> to hit <strong>${tgt.toFixed(2)} CGPA</strong>.`;
    }
    renderTrendChart(latestOverall.termResults);
  }

  targetInput.addEventListener("input", () => {
    targetSlider.value = targetInput.value;
    updateTargetPlanner();
  });
  targetSlider.addEventListener("input", () => {
    targetInput.value = targetSlider.value;
    updateTargetPlanner();
  });
  remCreditsInput.addEventListener("input", updateTargetPlanner);

  // Two-way CGPA <-> Percentage Converter
  const convCgpa = document.getElementById("conv-cgpa");
  const convPct = document.getElementById("conv-pct");
  const convOut = document.getElementById("conv-output");
  function updateConverter(from) {
    if (from === "cgpa") {
      const c = Number(convCgpa.value);
      if (Number.isFinite(c) && c >= 0 && c <= 10) convPct.value = core.cgpaToPercentage(c).toFixed(1);
    } else {
      const p = Number(convPct.value);
      if (Number.isFinite(p) && p >= 0 && p <= 100) convCgpa.value = core.percentageToCgpa(p).toFixed(2);
    }
    const cVal = Number(convCgpa.value);
    const pVal = Number(convPct.value);
    const standing = core.getStanding(cVal, Number.isFinite(cVal) && convCgpa.value !== "");
    convOut.innerHTML = `<strong>${Number.isFinite(cVal) ? cVal.toFixed(2) : "--"} CGPA</strong> = <strong>${Number.isFinite(pVal) ? pVal.toFixed(1) : "--"}%</strong> official LPU percentage &middot; Standing: <strong>${standing.label}</strong>`;
  }
  convCgpa.addEventListener("input", () => updateConverter("cgpa"));
  convPct.addEventListener("input", () => updateConverter("pct"));

  // Multi-Subject Boost Queue
  const simSelect = document.getElementById("reappear-subject-select");
  const simGrade = document.getElementById("reappear-new-grade");
  const boostListEl = document.getElementById("boost-queue-list");
  const simOut = document.getElementById("reappear-output");

  function getDetailedSubjects() {
    const out = [];
    serializeData().forEach((term, tIdx) => {
      if (term.mode === "quick") return;
      (term.subjects || []).forEach((s, sIdx) => {
        const cr = Number(s.credits);
        if (!cr || cr < 0.5) return;
        let pts = null;
        if (s.type === "grade") pts = Number(s.grade);
        else if (String(s.marks || "").trim() !== "") {
          const m = Number(s.marks);
          if (Number.isFinite(m) && m >= 0 && m <= 100) pts = core.getPointsFromMarks(m);
        }
        if (pts === null) return;
        out.push({
          key: `${tIdx}-${sIdx}`,
          name: s.name || `Subject ${sIdx + 1}`,
          term: tIdx + 1,
          credits: cr,
          oldPts: pts,
        });
      });
    });
    return out;
  }

  function populateReappearSelect() {
    const subjects = getDetailedSubjects();
    const prev = simSelect.value;
    simSelect.innerHTML = "";
    if (!subjects.length) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "Add detailed subject credits & marks first";
      simSelect.appendChild(opt);
    } else {
      subjects.forEach((s) => {
        const opt = document.createElement("option");
        opt.value = s.key;
        opt.dataset.name = s.name;
        opt.dataset.term = String(s.term);
        opt.dataset.cr = String(s.credits);
        opt.dataset.pts = String(s.oldPts);
        opt.textContent = `T${s.term} · ${s.name} (${s.credits}cr · ${core.getGradeLabel(s.oldPts)}/${s.oldPts})`;
        simSelect.appendChild(opt);
      });
    }
    if (subjects.some((s) => s.key === prev)) simSelect.value = prev;
    boostQueue = boostQueue.filter((b) => subjects.some((s) => s.key === b.key));
    renderBoostQueue();
  }

  function renderBoostQueue() {
    boostListEl.innerHTML = "";
    boostQueue.forEach((item, idx) => {
      const chip = document.createElement("div");
      chip.className = "boost-chip";
      const txt = document.createElement("span");
      txt.textContent = `T${item.term} · ${item.name} (${item.credits}cr): ${core.getGradeLabel(item.oldPts)} → ${core.getGradeLabel(item.newPts)}`;
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "btn-icon del";
      rm.innerHTML = '<i class="fas fa-times"></i>';
      rm.addEventListener("click", () => {
        boostQueue.splice(idx, 1);
        renderBoostQueue();
      });
      chip.appendChild(txt);
      chip.appendChild(rm);
      boostListEl.appendChild(chip);
    });

    if (!boostQueue.length) {
      const opt = simSelect.options[simSelect.selectedIndex];
      if (!opt || !opt.value || !latestOverall.hasData) {
        simOut.className = "tool-output";
        simOut.textContent = "Add a subject with credits & marks on the Calculator page to preview grade-boost impact.";
        return;
      }
      const res = core.simulateMultiBoost(latestOverall.totalPoints, latestOverall.totalCredits, [
        { credits: Number(opt.dataset.cr), oldPts: Number(opt.dataset.pts), newPts: Number(simGrade.value) },
      ]);
      const sign = res.delta >= 0 ? "+" : "";
      simOut.className = res.delta > 0 ? "tool-output ok" : res.delta < 0 ? "tool-output bad" : "tool-output";
      simOut.innerHTML = `Preview (selected): CGPA <strong>${res.currentCgpa.toFixed(2)} → ${res.newCgpa.toFixed(2)}</strong> (${sign}${res.delta.toFixed(2)}) · Official %: <strong>${res.newPct.toFixed(1)}%</strong>`;
      return;
    }

    const res = core.simulateMultiBoost(latestOverall.totalPoints, latestOverall.totalCredits, boostQueue);
    const sign = res.delta >= 0 ? "+" : "";
    simOut.className = res.delta > 0 ? "tool-output ok" : res.delta < 0 ? "tool-output bad" : "tool-output";
    simOut.innerHTML = `Combined queue (${boostQueue.length} subject${boostQueue.length > 1 ? "s" : ""}): CGPA <strong>${res.currentCgpa.toFixed(2)} → ${res.newCgpa.toFixed(2)}</strong> (${sign}${res.delta.toFixed(2)}) · Official %: <strong>${res.newPct.toFixed(1)}%</strong>`;
  }

  document.getElementById("add-boost-btn").addEventListener("click", () => {
    const opt = simSelect.options[simSelect.selectedIndex];
    if (!opt || !opt.value) return showToast("Add a detailed subject in Calculator first.");
    const existing = boostQueue.findIndex((b) => b.key === opt.value);
    const entry = {
      key: opt.value,
      term: Number(opt.dataset.term),
      name: opt.dataset.name,
      credits: Number(opt.dataset.cr),
      oldPts: Number(opt.dataset.pts),
      newPts: Number(simGrade.value),
    };
    if (existing >= 0) boostQueue[existing] = entry;
    else boostQueue.push(entry);
    renderBoostQueue();
  });
  document.getElementById("clear-boost-btn").addEventListener("click", () => {
    boostQueue = [];
    renderBoostQueue();
  });
  simSelect.addEventListener("change", renderBoostQueue);
  simGrade.addEventListener("change", renderBoostQueue);

  function syncPlannerView() {
    updateTargetPlanner();
    populateReappearSelect();
    updateConverter("cgpa");
  }

  // ================= PAGE 3: ATTENDANCE GUARD & TRACKER =================
  const attDone = document.getElementById("att-attended");
  const attTotal = document.getElementById("att-total");
  const attTarget = document.getElementById("att-target");
  const attOut = document.getElementById("att-output");
  const attFill = document.getElementById("att-bar-fill");
  const attSkipGrid = document.getElementById("att-skip-grid");
  const attDialPct = document.getElementById("att-dial-pct");
  const attDialLabel = document.getElementById("att-dial-label");

  function updateAttendanceUI() {
    const res = core.computeAttendance(Number(attDone.value), Number(attTotal.value), Number(attTarget.value));
    if (!res.valid) {
      attOut.className = "tool-output";
      attOut.textContent = "Enter valid attended and total classes (attended ≤ total, total > 0).";
      attFill.style.width = "0%";
      attDialPct.textContent = "--";
      attDialLabel.textContent = "Invalid";
      attSkipGrid.innerHTML = "";
      attGaugeArc.style.strokeDashoffset = `${CIRCUMFERENCE}`;
      return;
    }

    attFill.style.width = `${Math.min(100, res.currentPct).toFixed(1)}%`;
    attFill.style.background = res.isSafe ? "var(--emerald)" : "var(--danger)";
    attDialPct.textContent = `${res.currentPct.toFixed(1)}%`;
    attDialLabel.textContent = res.isSafe ? "Safe" : "Shortage";
    attGaugeArc.style.stroke = res.isSafe ? "var(--emerald)" : "var(--danger)";
    attGaugeArc.style.strokeDashoffset = `${CIRCUMFERENCE * (1 - Math.min(1, res.currentPct / 100))}`;

    if (res.isSafe) {
      attOut.className = "tool-output ok";
      attOut.innerHTML = `You are above <strong>${res.requiredPct.toFixed(0)}%</strong>! You can safely miss <strong>${res.canMiss}</strong> more class(es).`;
    } else {
      attOut.className = "tool-output bad";
      attOut.innerHTML = `Below <strong>${res.requiredPct.toFixed(0)}%</strong>! Attend the next <strong>${res.needConsecutive}</strong> class(es) consecutively to recover.`;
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
    return [
      { id: 1, name: "CSE 306 · DBMS", attended: 28, total: 34 },
      { id: 2, name: "MTH 166 · Math", attended: 21, total: 30 },
    ];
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
          <button type="button" class="btn-icon del" data-act="d" title="Remove course"><i class="fas fa-trash"></i></button>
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
    document.getElementById("course-att-input").value = "0";
    document.getElementById("course-tot-input").value = "0";
    saveCourses();
    renderCourseTracker();
    showToast(`Added ${name} to attendance tracker.`);
  });

  // ================= PAGE 4: PASSING CRITERIA SELF-CHECKER =================
  const passType = document.getElementById("pass-course-type");
  const passEte = document.getElementById("pass-ete");
  const passMteEte = document.getElementById("pass-mte-ete");
  const passPrac = document.getElementById("pass-prac");
  const passOverall = document.getElementById("pass-overall");

  function updatePassChecker() {
    const t = passType.value;
    document.getElementById("wrap-pass-ete").classList.toggle("hidden", t === "practical");
    document.getElementById("wrap-pass-mte-ete").classList.toggle("hidden", t === "practical");
    document.getElementById("wrap-pass-prac").classList.toggle("hidden", t === "theory");

    const res = core.checkPassingCriteria(t, {
      ete: Number(passEte.value),
      mteEte: Number(passMteEte.value),
      pracEte: Number(passPrac.value),
      overall: Number(passOverall.value),
    });
    const box = document.getElementById("pass-result-box");
    const list = document.getElementById("pass-check-list");
    if (!res.valid) {
      box.className = "tool-output";
      box.textContent = res.message;
      list.innerHTML = "";
      return;
    }
    box.className = res.passed ? "tool-output ok" : "tool-output bad";
    box.innerHTML = res.passed
      ? `<strong>Status: PASS</strong> — All LPU component &amp; aggregate minimums satisfied.`
      : `<strong>Status: REAPPEAR (E)</strong> — One or more required thresholds are below minimum.`;
    list.innerHTML = res.checks
      .map(
        (c) =>
          `<div class="check-row ${c.pass ? "pass" : "fail"}"><i class="fas fa-${c.pass ? "check-circle" : "times-circle"}"></i><span><strong>${c.label}:</strong> ${c.detail}</span></div>`
      )
      .join("");
  }
  [passType, passEte, passMteEte, passPrac, passOverall].forEach((el) => {
    el.addEventListener("input", updatePassChecker);
    el.addEventListener("change", updatePassChecker);
  });

  // ================= PAGE 5: GRADE TABLE EXPLORER =================
  const expSlider = document.getElementById("explorer-slider");
  function updateGradeExplorer() {
    const m = Number(expSlider.value);
    const stdPts = core.getPointsFromMarks(m);
    const curvePts = core.getProjectedPoints(m, 4, stdPts);
    const grade = core.getGradeLabel(stdPts);
    const curveGrade = core.getGradeLabel(curvePts);
    document.getElementById("explorer-marks").textContent = String(m);
    document.getElementById("explorer-output").innerHTML =
      `Standard Grade: <strong>${grade} (${stdPts} pts)</strong> &middot; 4-Cr Relative Buffer: <strong>${curveGrade} (${curvePts} pts)</strong><br/><span class="hint-sm">${m < 40 ? "Below 40% overall triggers Reappear (E = 0)." : "Meets overall 40% passing marks (verify 30% ETE rule too)."}</span>`;
    document.querySelectorAll("#grade-ref-table tbody tr").forEach((tr) => {
      tr.classList.toggle("active-grade", Number(tr.dataset.pts) === stdPts);
    });
  }
  expSlider.addEventListener("input", updateGradeExplorer);

  // ================= THEME TOGGLE & AMBIENT CURSOR =================
  const themeBtn = document.getElementById("theme-toggle-btn");
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {}
    themeBtn.innerHTML = theme === "dark" ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
    themeBtn.title = theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
  }
  applyTheme(localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light");
  themeBtn.addEventListener("click", () => {
    applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
  });

  const progressBar = document.getElementById("scroll-progress");
  window.addEventListener(
    "scroll",
    () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      progressBar.style.width = `${total > 0 ? Math.min(100, Math.max(0, (window.scrollY / total) * 100)) : 0}%`;
    },
    { passive: true }
  );

  window.addEventListener(
    "pointermove",
    (e) => {
      document.documentElement.style.setProperty("--cx", `${e.clientX}px`);
      document.documentElement.style.setProperty("--cy", `${e.clientY}px`);
    },
    { passive: true }
  );

  document.querySelectorAll("[data-spotlight]").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });

  // ================= COMMAND PALETTE (Ctrl/Cmd + K) =================
  const COMMANDS = [
    { label: "Go to CGPA Calculator", icon: "fa-calculator", key: "Home", run: () => navigate("calculator") },
    { label: "Go to Target & Reappear Planner", icon: "fa-bullseye", key: "Plan", run: () => navigate("planner") },
    { label: "Go to 75% Attendance Guard", icon: "fa-calendar-check", key: "Attend", run: () => navigate("attendance") },
    { label: "Go to Passing Criteria & Self-Check", icon: "fa-clipboard-check", key: "Rules", run: () => navigate("guidelines") },
    { label: "Go to Grade Point Table & Explorer", icon: "fa-table", key: "Grades", run: () => navigate("grades") },
    { label: "Try Sample 3-Term LPU Data", icon: "fa-wand-magic-sparkles", key: "Demo", run: () => { navigate("calculator"); loadSampleDemo(); } },
    { label: "Toggle Dark / Light Theme", icon: "fa-moon", key: "Theme", run: () => themeBtn.click() },
    { label: "Print A4 Academic Summary", icon: "fa-print", key: "Print", run: () => { navigate("calculator"); setTimeout(() => window.print(), 120); } },
  ];

  function openCmd() {
    cmdBackdrop.classList.remove("hidden");
    cmdInput.value = "";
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
    matches.forEach((c, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `cmd-item${idx === 0 ? " selected" : ""}`;
      btn.innerHTML = `<span><i class="fas ${c.icon}"></i>${c.label}</span><small>${c.key}</small>`;
      btn.addEventListener("click", () => {
        closeCmd();
        c.run();
      });
      cmdList.appendChild(btn);
    });
  }

  document.getElementById("open-cmd-btn").addEventListener("click", openCmd);
  document.getElementById("footer-cmd-btn").addEventListener("click", openCmd);
  document.getElementById("cmd-close-btn").addEventListener("click", closeCmd);
  cmdBackdrop.addEventListener("click", (e) => {
    if (e.target === cmdBackdrop) closeCmd();
  });
  cmdInput.addEventListener("input", () => renderCmdList(cmdInput.value));
  cmdInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const first = cmdList.querySelector(".cmd-item");
      if (first) first.click();
    }
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (cmdBackdrop.classList.contains("hidden")) openCmd();
      else closeCmd();
    } else if (e.key === "Escape" && !cmdBackdrop.classList.contains("hidden")) {
      closeCmd();
    }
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
  updatePassChecker();
  updateGradeExplorer();
  navigate(parseRoute(), false);
});
