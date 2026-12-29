/*
 * LPU Academic Performance Analyzer — UI Controller
 * Owns #view-checker inside the existing SPA without touching other routes.
 * Local storage key: lpu-analyzer-v1 (independent from CGPA calculator data).
 */
(function () {
  "use strict";

  const AZ_STORAGE_KEY = "lpu-analyzer-v1";
  const PDFJS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
  const PDFJS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const TESS_CDN = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";

  const A = window.LPUAnalyzer;
  if (!A) return;

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmt(n, d = 1) {
    if (n === null || n === undefined || !Number.isFinite(Number(n))) return "--";
    const r = Math.round(Number(n) * Math.pow(10, d)) / Math.pow(10, d);
    return Number.isInteger(r) ? String(r) : r.toFixed(d).replace(/\.0+$/, "");
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(AZ_STORAGE_KEY) || "null");
      if (raw && Array.isArray(raw.subjects)) {
        return {
          subjects: raw.subjects,
          activeId: raw.activeId || (raw.subjects[0] ? raw.subjects[0].id : null),
          targetScore: Number.isFinite(Number(raw.targetScore)) ? Number(raw.targetScore) : 40,
        };
      }
    } catch {}
    return { subjects: [], activeId: null, targetScore: 40 };
  }

  function saveState() {
    try {
      localStorage.setItem(AZ_STORAGE_KEY, JSON.stringify({
        subjects: state.subjects,
        activeId: state.activeId,
        targetScore: state.targetScore,
      }));
    } catch {}
  }

  const state = loadState();
  let activeTab = "regular";
  let rpMode = "reappear"; // "reappear" | "improvement"
  let rpConfig = {}; // { [subId]: { customRetention, replacedIds, combinedPct, overrides } }
  let verifyQueue = []; // Parsed subjects awaiting user verification

  function getActiveSubject() {
    if (!state.subjects.length) return null;
    let found = state.subjects.find((s) => s.id === state.activeId);
    if (!found) {
      found = state.subjects[0];
      state.activeId = found.id;
    }
    return found;
  }

  function getRpConfig(sub) {
    if (!rpConfig[sub.id]) {
      const defaultReplaced = (sub.components || []).filter((c) => A.isExamComponent(c)).map((c) => c.id);
      rpConfig[sub.id] = {
        customRetention: false,
        replacedIds: defaultReplaced,
        combinedPct: "",
        overrides: {},
      };
    } else {
      // Keep valid IDs only
      const validIds = new Set((sub.components || []).map((c) => c.id));
      rpConfig[sub.id].replacedIds = rpConfig[sub.id].replacedIds.filter((id) => validIds.has(id));
    }
    return rpConfig[sub.id];
  }

  function createSubjectFromTemplate(templateKey) {
    const tpl = A.BLANK_TEMPLATES[templateKey];
    const comps = tpl
      ? tpl.components.map((c) => ({
          id: A.makeId("c"),
          type: c.type,
          label: c.label,
          obtMarks: "",
          maxMarks: c.maxMarks,
          obtWeight: "",
          maxWeight: c.maxWeight,
        }))
      : [
          { id: A.makeId("c"), type: "attendance", label: "Attendance Marks", obtMarks: "", maxMarks: "5", obtWeight: "", maxWeight: "5" },
          { id: A.makeId("c"), type: "ca", label: "Continuous Assessment", obtMarks: "", maxMarks: "100", obtWeight: "", maxWeight: "" },
        ];
    return { id: A.makeId("sub"), code: "", name: "", components: comps };
  }

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll(".az-tab").forEach((btn) => {
      const on = btn.dataset.azTab === tab;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    document.querySelectorAll(".az-panel-view").forEach((p) => {
      p.classList.toggle("hidden", p.id !== `az-tab-${tab}`);
    });
    renderActiveTab();
  }

  function renderSubjectBar() {
    const pillsEl = document.getElementById("az-subject-pills");
    if (!pillsEl) return;
    if (!state.subjects.length) {
      pillsEl.innerHTML = `<span class="az-empty-chip">No saved subjects yet &mdash; create one or import your LPU dashboard</span>`;
      return;
    }
    pillsEl.innerHTML = state.subjects
      .map((s) => {
        const res = A.analyzeSubject(s);
        const title = s.code ? esc(s.code) : "Untitled";
        const active = s.id === state.activeId ? "active" : "";
        const dot =
          res.status === "pass"
            ? "ok"
            : res.status === "fail"
              ? "bad"
              : res.status === "invalid"
                ? "bad"
                : "pend";
        const score = res.totals.maxWeight > 0 ? `${fmt(res.totals.effectiveWeight)}/${fmt(res.totals.maxWeight)}` : "";
        return `<button type="button" class="az-subject-pill ${active}" data-sub-id="${esc(s.id)}">
          <span class="az-dot ${dot}" aria-hidden="true"></span>
          <strong>${title}</strong>
          ${score ? `<small class="mono">${score}</small>` : ""}
        </button>`;
      })
      .join("");

    pillsEl.querySelectorAll(".az-subject-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeId = btn.dataset.subId;
        saveState();
        renderSubjectBar();
        renderActiveTab();
      });
    });
  }

  function renderEmptyState(container, contextLabel) {
    const tplBtns = Object.entries(A.BLANK_TEMPLATES)
      .map(
        ([k, t]) => `<button type="button" class="az-tpl-card" data-tpl="${k}">
          <strong>${esc(t.label)}</strong>
          <span>${esc(t.description)}</span>
        </button>`
      )
      .join("");

    container.innerHTML = `
      <div class="panel az-empty-panel">
        <span class="section-kicker">${esc(contextLabel)}</span>
        <h2>Analyze any LPU subject in 2 steps</h2>
        <p class="checker-intro-note" style="max-width: 600px">
          <strong>1.</strong> Import your LPU Marks PDF/screenshot or pick your subject&rsquo;s
          exam pattern below. <strong>2.</strong> Instantly see your exact weighted score, pass
          status, and minimum marks required.
        </p>
        <div class="controls-group" style="margin: 10px 0 14px">
          <button type="button" class="btn btn-primary btn-sm" data-az-go="import">
            <svg class="ico ico-file-arrow-up" aria-hidden="true"><use href="#ico-file-arrow-up"></use></svg> Import PDF / Screenshot / Text
          </button>
          <button type="button" class="btn btn-sm" data-az-new-blank="1">
            <svg class="ico ico-plus" aria-hidden="true"><use href="#ico-plus"></use></svg> Blank Subject
          </button>
        </div>
        <span class="section-kicker" style="margin-top: 4px">Quick start with a blank structure</span>
        <div class="az-tpl-grid">${tplBtns}</div>
      </div>`;

    container.querySelector('[data-az-go="import"]')?.addEventListener("click", () => switchTab("import"));
    container.querySelector("[data-az-new-blank]")?.addEventListener("click", () => {
      const sub = createSubjectFromTemplate(null);
      state.subjects.push(sub);
      state.activeId = sub.id;
      saveState();
      renderSubjectBar();
      switchTab("regular");
    });
    container.querySelectorAll("[data-tpl]").forEach((b) => {
      b.addEventListener("click", () => {
        const sub = createSubjectFromTemplate(b.dataset.tpl);
        state.subjects.push(sub);
        state.activeId = sub.id;
        saveState();
        renderSubjectBar();
        switchTab("regular");
      });
    });
  }

  // ==================== TAB 1: REGULAR ANALYZER ====================
  function renderRegularTab() {
    const root = document.getElementById("az-regular-root");
    if (!root) return;
    const sub = getActiveSubject();
    if (!sub) {
      renderEmptyState(root, "Regular Analyzer");
      return;
    }

    const typeOptions = Object.values(A.ASSESSMENT_TYPES)
      .map((t) => `<option value="${t.key}">${esc(t.label)}</option>`)
      .join("");

    const rowsHtml = sub.components
      .map((c) => {
        const opts = Object.values(A.ASSESSMENT_TYPES)
          .map((t) => `<option value="${t.key}" ${t.key === c.type ? "selected" : ""}>${esc(t.label)}</option>`)
          .join("");
        return `<tr data-comp-id="${esc(c.id)}">
          <td data-label="Component">
            <select name="az-comp-type-${esc(c.id)}" class="az-comp-type" aria-label="Assessment type">${opts}</select>
          </td>
          <td data-label="Marks (Obt / Max)">
            <div class="az-pair">
              <input type="number" name="az-obt-marks-${esc(c.id)}" step="any" min="0" inputmode="decimal" class="az-in" data-field="obtMarks" value="${esc(c.obtMarks)}" placeholder="Obt" aria-label="Obtained marks" />
              <span class="az-slash">/</span>
              <input type="number" name="az-max-marks-${esc(c.id)}" step="any" min="0.5" inputmode="decimal" class="az-in" data-field="maxMarks" value="${esc(c.maxMarks)}" placeholder="Max" aria-label="Max marks" />
            </div>
          </td>
          <td data-label="Weightage (Obt / Max)">
            <div class="az-pair">
              <input type="number" name="az-obt-wt-${esc(c.id)}" step="any" min="0" inputmode="decimal" class="az-in" data-field="obtWeight" value="${esc(c.obtWeight)}" placeholder="Actual" aria-label="Obtained weightage" />
              <span class="az-slash">/</span>
              <input type="number" name="az-max-wt-${esc(c.id)}" step="any" min="0.5" inputmode="decimal" class="az-in" data-field="maxWeight" value="${esc(c.maxWeight)}" placeholder="Max Wt" aria-label="Max weightage" />
            </div>
          </td>
          <td data-label="Contribution" class="az-contrib-cell"></td>
          <td data-label="Source" class="az-source-cell"></td>
          <td class="az-act-cell">
            <button type="button" class="btn-icon del az-del-comp" title="Remove component" aria-label="Remove component">
              <svg class="ico ico-trash" aria-hidden="true"><use href="#ico-trash"></use></svg>
            </button>
          </td>
        </tr>`;
      })
      .join("");

    root.innerHTML = `
      <div class="panel">
        <div class="az-subject-head">
          <div class="az-meta-inputs">
            <label>
              Subject Code
              <input type="text" id="az-sub-code" value="${esc(sub.code)}" placeholder="e.g. CSE111" autocomplete="off" />
            </label>
            <label class="az-meta-wide">
              Subject Name (optional)
              <input type="text" id="az-sub-name" value="${esc(sub.name)}" placeholder="e.g. Orientation to Computing-I" autocomplete="off" />
            </label>
          </div>
          <div class="az-head-actions">
            <button type="button" class="btn btn-xs btn-danger" id="az-del-sub-btn" title="Delete subject">
              <svg class="ico ico-trash" aria-hidden="true"><use href="#ico-trash"></use></svg> Delete
            </button>
          </div>
        </div>

        <div class="az-pattern-banner" id="az-pattern-banner"></div>

        <div class="az-table-wrap">
          <table class="az-table">
            <thead>
              <tr>
                <th style="width: 28%">Assessment Component</th>
                <th style="width: 22%">Marks (Obt / Max)</th>
                <th style="width: 22%">Weightage (Obt / Max)</th>
                <th style="width: 14%">Contribution</th>
                <th style="width: 10%">Source</th>
                <th style="width: 4%"></th>
              </tr>
            </thead>
            <tbody id="az-comp-tbody">${rowsHtml}</tbody>
          </table>
        </div>

        <div class="az-add-bar">
          <div class="az-add-group">
            <select id="az-new-comp-type" name="az-new-comp-type" aria-label="Select assessment component to add">${typeOptions}</select>
            <button type="button" class="btn btn-sm btn-primary" id="az-add-comp-btn">
              <svg class="ico ico-plus" aria-hidden="true"><use href="#ico-plus"></use></svg> Add Component
            </button>
          </div>
          <span class="hint-sm">Leave <strong>Weightage Obtained</strong> blank if unavailable &mdash; we estimate proportionally from raw marks and label it clearly.</span>
        </div>
      </div>

      <div class="az-results-grid" style="margin-top: 14px">
        <div class="panel">
          <div class="panel-head-row" style="margin-bottom: 8px">
            <div>
              <span class="section-kicker">Final Result &amp; Breakdown</span>
              <h2><svg class="ico ico-award" aria-hidden="true"><use href="#ico-award"></use></svg> Subject Result Summary</h2>
            </div>
            <button type="button" class="btn btn-xs" id="az-copy-result-btn" title="Copy formatted subject result">
              <svg class="ico ico-copy" aria-hidden="true"><use href="#ico-copy"></use></svg> Copy Result
            </button>
          </div>
          <div id="az-verdict-box" aria-live="polite"></div>
          <div id="az-kpi-strip" class="az-kpi-strip"></div>
          <div id="az-error-box"></div>
          <div id="az-checks-box" class="check-list" style="margin-top: 10px"></div>
          <div id="az-next-step"></div>
          <div id="az-contrib-bars" class="az-contrib-bars"></div>
        </div>

        <div class="panel">
          <span class="section-kicker">Plan Your Next Step</span>
          <h2><svg class="ico ico-bullseye" aria-hidden="true"><use href="#ico-bullseye"></use></svg> Target Marks Planner</h2>
          <p class="checker-intro-note">
            Choose a target overall score (out of total weightage) to calculate exact marks needed
            across remaining components.
          </p>
          <div class="az-target-pills" id="az-target-pills">
            ${[40, 50, 60, 70, 80, 90]
              .map((v) => `<button type="button" class="goal-pill ${state.targetScore === v ? "active" : ""}" data-tgt="${v}">${v}</button>`)
              .join("")}
          </div>
          <div class="tool-form" style="margin-top: 8px; grid-template-columns: 1fr">
            <label>
              Custom Target Score (0&ndash;100)
              <input type="number" id="az-target-input" name="az-target-input" min="0" max="100" step="any" inputmode="decimal" value="${esc(state.targetScore)}" />
            </label>
          </div>
          <div id="az-target-output" class="tool-output" style="margin-top: 10px"></div>
          <div id="az-target-breakdown"></div>
        </div>
      </div>`;

    // Metadata bindings (in-place update, zero focus loss)
    document.getElementById("az-sub-code")?.addEventListener("input", (e) => {
      sub.code = e.target.value.toUpperCase();
      saveState();
      renderSubjectBar();
    });
    document.getElementById("az-sub-name")?.addEventListener("input", (e) => {
      sub.name = e.target.value;
      saveState();
    });

    document.getElementById("az-del-sub-btn")?.addEventListener("click", () => {
      const idx = state.subjects.findIndex((x) => x.id === sub.id);
      if (idx >= 0) state.subjects.splice(idx, 1);
      state.activeId = state.subjects[0]?.id || null;
      saveState();
      renderSubjectBar();
      renderRegularTab();
    });

    // Component rows (in-place live updates)
    root.querySelectorAll("#az-comp-tbody tr").forEach((tr) => {
      const compId = tr.dataset.compId;
      const comp = sub.components.find((c) => c.id === compId);
      if (!comp) return;

      tr.querySelector(".az-comp-type")?.addEventListener("change", (e) => {
        const meta = A.getTypeMeta(e.target.value);
        comp.type = meta.key;
        comp.label = meta.label;
        if (!comp.maxMarks) comp.maxMarks = String(meta.defaultMaxMarks);
        saveState();
        updateRegularOutputs(sub);
        renderSubjectBar();
      });

      tr.querySelectorAll(".az-in").forEach((inp) => {
        inp.addEventListener("input", (e) => {
          comp[inp.dataset.field] = e.target.value;
          saveState();
          updateRegularOutputs(sub);
          renderSubjectBar();
        });
      });

      tr.querySelector(".az-del-comp")?.addEventListener("click", () => {
        sub.components = sub.components.filter((c) => c.id !== compId);
        saveState();
        renderSubjectBar();
        renderRegularTab();
      });
    });

    document.getElementById("az-add-comp-btn")?.addEventListener("click", () => {
      const sel = document.getElementById("az-new-comp-type");
      const meta = A.getTypeMeta(sel ? sel.value : "ca");
      sub.components.push({
        id: A.makeId("c"),
        type: meta.key,
        label: meta.label,
        obtMarks: "",
        maxMarks: String(meta.defaultMaxMarks),
        obtWeight: "",
        maxWeight: "",
      });
      saveState();
      renderSubjectBar();
      renderRegularTab();
    });

    const tgtInput = document.getElementById("az-target-input");
    tgtInput?.addEventListener("input", () => {
      state.targetScore = Number(tgtInput.value) || 0;
      saveState();
      root.querySelectorAll("#az-target-pills .goal-pill").forEach((p) => {
        p.classList.toggle("active", Number(p.dataset.tgt) === state.targetScore);
      });
      updateRegularOutputs(sub);
    });
    root.querySelectorAll("#az-target-pills .goal-pill").forEach((p) => {
      p.addEventListener("click", () => {
        state.targetScore = Number(p.dataset.tgt);
        if (tgtInput) tgtInput.value = String(state.targetScore);
        saveState();
        root.querySelectorAll("#az-target-pills .goal-pill").forEach((x) => x.classList.toggle("active", x === p));
        updateRegularOutputs(sub);
      });
    });

    document.getElementById("az-copy-result-btn")?.addEventListener("click", () => {
      const text = buildResultReportText(sub, A.analyzeSubject(sub));
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).catch(() => {});
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch {}
        ta.remove();
      }
      const btn = document.getElementById("az-copy-result-btn");
      if (btn) {
        const prev = btn.innerHTML;
        btn.innerHTML = `<svg class="ico ico-check" aria-hidden="true"><use href="#ico-check"></use></svg> Copied`;
        setTimeout(() => { btn.innerHTML = prev; }, 1600);
      }
      if (typeof window.showLPUToast === "function") {
        window.showLPUToast("Subject result summary copied.");
      }
    });

    updateRegularOutputs(sub);
  }

  function buildResultReportText(sub, res) {
    const lines = [];
    const title = [sub.code || "SUBJECT", sub.name].filter(Boolean).join(" — ");
    lines.push("LPU ACADEMIC PERFORMANCE ANALYZER");
    lines.push(title);
    lines.push(`Pattern: ${res.pattern.label}`);
    lines.push("----------------------------------------");
    res.rows.forEach((r) => {
      const rawTxt = r.obtMarks !== null && r.maxMarks !== null ? `${fmt(r.obtMarks)}/${fmt(r.maxMarks)}` : "--";
      const wtTxt = r.effectiveWeight !== null && r.maxWeight !== null ? `${fmt(r.effectiveWeight)}/${fmt(r.maxWeight)}` : `--/${fmt(r.maxWeight || 0)}`;
      const tag = r.source === "actual" ? "Actual" : r.source === "estimated" ? "Estimated" : "Pending";
      lines.push(`${r.label}: ${rawTxt} marks | ${wtTxt} wt (${tag})`);
    });
    lines.push("----------------------------------------");
    lines.push(`Final Score : ${res.totals.maxWeight > 0 ? `${fmt(res.totals.effectiveWeight)} / ${fmt(res.totals.maxWeight)}` : "--"}`);
    lines.push(`Overall %   : ${res.totals.overallPct !== null ? `${res.totals.overallPct.toFixed(1)}%` : "--"}`);
    lines.push(`Status      : ${res.statusLabel}`);
    if (res.gradeEstimate) {
      lines.push(`Est. Grade  : ${res.gradeEstimate.grade} (${res.gradeEstimate.points} pts — ${res.gradeEstimate.label})`);
    }
    res.checks.forEach((ch) => {
      const st = ch.pass === true ? "PASS" : ch.pass === false ? "FAIL" : "PENDING";
      lines.push(`[${st}] ${ch.label}: ${ch.detail}`);
    });
    lines.push("Note: Standard scale estimate; final grades may vary with relative grading.");
    return lines.join("\n");
  }

  function getVerdictCopy(res) {
    if (res.status === "pass") {
      return {
        cls: "ok",
        icon: "circle-check",
        headline: "PASS — Course Cleared",
        reason: `You scored ${fmt(res.totals.effectiveWeight)} / ${fmt(res.totals.maxWeight)} (${res.totals.overallPct.toFixed(1)}%) and satisfied all required LPU exam minimums.`,
      };
    }
    if (res.status === "fail") {
      const failedLabels = res.checks.filter((c) => c.pass === false).map((c) => {
        if (c.key === "exam_30") return "30% Exam minimum";
        if (c.key === "prac_30") return "30% Practical (ETP) minimum";
        if (c.key === "overall_40") return "40 overall minimum";
        return c.label;
      });
      return {
        cls: "bad",
        icon: "circle-xmark",
        headline: "REAPPEAR (E) — Below Minimum",
        reason: failedLabels.length
          ? `Did not meet: ${failedLabels.join(" and ")}.`
          : "One or more required passing criteria are below the minimum threshold.",
      };
    }
    if (res.status === "invalid") {
      return {
        cls: "bad",
        icon: "triangle-exclamation",
        headline: "Fix Input Errors",
        reason: "Check highlighted rows — obtained marks/weightage cannot exceed maximum values or sum past 100.",
      };
    }
    if (res.status === "empty") {
      return {
        cls: "pend",
        icon: "circle-info",
        headline: "Add Components to Calculate",
        reason: "Use the dropdown above to add Attendance, CA, Mid Term, End Term, or Practical components.",
      };
    }
    return {
      cls: "pend",
      icon: "clock",
      headline: "In Progress — Marks Pending",
      reason: `${res.counts.pending} component${res.counts.pending === 1 ? " is" : "s are"} still blank. Current score is ${fmt(res.totals.effectiveWeight)} with ${fmt(res.totals.remainingWeight)} weightage remaining.`,
    };
  }

  function updateRegularOutputs(sub) {
    const res = A.analyzeSubject(sub);

    // Pattern banner
    const pb = document.getElementById("az-pattern-banner");
    if (pb) {
      pb.innerHTML = `
        <div>
          <span class="az-pattern-tag">${esc(res.pattern.shortBadge)}</span>
          <strong>${esc(res.pattern.label)}</strong>
        </div>
        <small>${esc(res.pattern.summary)}</small>`;
    }

    // Per-row contribution & source badge
    res.rows.forEach((r) => {
      const tr = document.querySelector(`#az-comp-tbody tr[data-comp-id="${CSS.escape(r.id)}"]`);
      if (!tr) return;
      tr.classList.toggle("az-row-err", r.rowErrors.length > 0);
      const contrib = tr.querySelector(".az-contrib-cell");
      const src = tr.querySelector(".az-source-cell");
      if (contrib) {
        if (r.effectiveWeight !== null && r.maxWeight !== null) {
          const ceilHint =
            r.source === "estimated" && r.ceilEstimate !== null && Math.abs(r.ceilEstimate - r.effectiveWeight) > 0.01
              ? `<small class="az-sub">LPU ~${r.ceilEstimate}</small>`
              : r.rawPct !== null
                ? `<small class="az-sub">${r.rawPct.toFixed(1)}% raw</small>`
                : "";
          contrib.innerHTML = `<span class="mono"><strong>${fmt(r.effectiveWeight)}</strong> / ${fmt(r.maxWeight)}</span>${ceilHint}`;
        } else if (r.maxWeight !== null) {
          contrib.innerHTML = `<span class="mono az-muted">-- / ${fmt(r.maxWeight)}</span>`;
        } else {
          contrib.innerHTML = `<span class="mono az-muted">--</span>`;
        }
      }
      if (src) {
        if (r.rowErrors.length) src.innerHTML = `<span class="az-src-pill err" title="${esc(r.rowErrors.join(" "))}">Error</span>`;
        else if (r.source === "actual") src.innerHTML = `<span class="az-src-pill ok">Actual</span>`;
        else if (r.source === "estimated") src.innerHTML = `<span class="az-src-pill est">Estimated</span>`;
        else src.innerHTML = `<span class="az-src-pill pend">Pending</span>`;
      }
    });

    // Clear Verdict Hero Card (Pass/Fail + Grade + Points + Plain-English Reason)
    const verdictEl = document.getElementById("az-verdict-box");
    if (verdictEl) {
      const v = getVerdictCopy(res);
      const gradeTile = res.gradeEstimate
        ? `<div class="az-grade-tile ${res.status === "pass" ? "ok" : "bad"}">
            <span class="az-grade-letter">${esc(res.gradeEstimate.grade)}</span>
            <small>${res.gradeEstimate.points} pts &middot; ${esc(res.gradeEstimate.label)}</small>
            <span class="az-grade-note">Est. Grade*</span>
          </div>`
        : `<div class="az-grade-tile pend">
            <span class="az-grade-letter">--</span>
            <small>${res.status === "in_progress" ? "Pending" : "No Grade"}</small>
            <span class="az-grade-note">Est. Grade*</span>
          </div>`;

      verdictEl.innerHTML = `
        <div class="az-verdict-card ${v.cls}">
          <div class="az-verdict-main">
            <div class="az-verdict-head">
              <svg class="ico" aria-hidden="true"><use href="#ico-${v.icon}"></use></svg>
              <strong>${esc(v.headline)}</strong>
            </div>
            <p>${esc(v.reason)}</p>
          </div>
          ${gradeTile}
        </div>`;
    }

    // 4-Box Clean Metric Strip
    const kpiEl = document.getElementById("az-kpi-strip");
    if (kpiEl) {
      const srcSummary =
        res.counts.total === 0
          ? "—"
          : res.counts.actual > 0 && res.counts.estimated === 0
            ? "Actual Wt."
            : res.counts.actual === 0 && res.counts.estimated > 0
              ? "Estimated Wt."
              : res.counts.estimated > 0
                ? "Mixed Wt."
                : "Pending";
      const fourthLabel = res.totals.remainingWeight > 0 ? "Remaining / Max" : "Exams Score";
      const fourthVal =
        res.totals.remainingWeight > 0
          ? `${fmt(res.totals.remainingWeight)} / ${fmt(res.totals.maxPossibleScore)}`
          : res.totals.examMax > 0
            ? `${fmt(res.totals.examObt)} / ${fmt(res.totals.examMax)}`
            : "--";
      kpiEl.innerHTML = `
        <div class="az-kpi">
          <small>Final Score (${srcSummary})</small>
          <strong class="mono">${res.totals.maxWeight > 0 ? `${fmt(res.totals.effectiveWeight)} / ${fmt(res.totals.maxWeight)}` : "--"}</strong>
        </div>
        <div class="az-kpi">
          <small>Overall %</small>
          <strong class="mono">${res.totals.overallPct !== null ? `${res.totals.overallPct.toFixed(1)}%` : "--"}</strong>
        </div>
        <div class="az-kpi">
          <small>Internal (Att + CA)</small>
          <strong class="mono">${res.totals.internalMax > 0 ? `${fmt(res.totals.internalObt)} / ${fmt(res.totals.internalMax)}` : "--"}</strong>
        </div>
        <div class="az-kpi">
          <small>${fourthLabel}</small>
          <strong class="mono">${fourthVal}</strong>
        </div>`;
    }

    // Errors & Warnings
    const errEl = document.getElementById("az-error-box");
    if (errEl) {
      const parts = [];
      if (res.errors.length) {
        parts.push(`<div class="tool-output bad" style="margin-top:10px"><strong>Input Issues:</strong><br/>${res.errors.map(esc).join("<br/>")}</div>`);
      }
      if (res.warnings.length) {
        parts.push(`<div class="az-warn-note">${res.warnings.map((w) => `<svg class="ico ico-circle-info" aria-hidden="true"><use href="#ico-circle-info"></use></svg> ${esc(w)}`).join("<br/>")}</div>`);
      }
      errEl.innerHTML = parts.join("");
    }

    // Passing checks with explicit PASS / FAIL / PENDING badge
    const checksEl = document.getElementById("az-checks-box");
    if (checksEl) {
      checksEl.innerHTML = res.checks
        .map((ch) => {
          const cls = ch.pass === true ? "pass" : ch.pass === false ? "fail" : "pend";
          const icon = ch.pass === true ? "check-circle" : ch.pass === false ? "times-circle" : "clock";
          const pill = ch.pass === true ? "PASS" : ch.pass === false ? "FAIL" : "PENDING";
          return `<div class="check-row az-check-row ${cls}">
            <div class="az-check-body">
              <svg class="ico" aria-hidden="true"><use href="#ico-${icon}"></use></svg>
              <span><strong>${esc(ch.label)}:</strong> ${esc(ch.detail)}</span>
            </div>
            <span class="az-check-pill ${cls}">${pill}</span>
          </div>`;
        })
        .join("");
    }

    // Smart Next-Step Callout
    const nextEl = document.getElementById("az-next-step");
    if (nextEl) {
      if (res.status === "fail") {
        nextEl.innerHTML = `<div class="az-next-box bad">
          <span>Need to clear this subject? Check exactly how much you need in the reappear exam.</span>
          <button type="button" class="btn btn-xs btn-primary" id="az-go-reappear-btn">
            Open Reappear Checker <svg class="ico ico-arrow-right" aria-hidden="true"><use href="#ico-arrow-right"></use></svg>
          </button>
        </div>`;
        document.getElementById("az-go-reappear-btn")?.addEventListener("click", () => switchTab("reappear"));
      } else if (res.status === "pass") {
        nextEl.innerHTML = `<p class="hint-sm" style="margin-top:8px">*Grade &amp; grade points follow LPU's standard scale (<code>O=10</code> down to <code>D=4</code>). Actual letter grades may vary due to relative grading.</p>`;
      } else {
        nextEl.innerHTML = "";
      }
    }

    // Contribution bars
    const barsEl = document.getElementById("az-contrib-bars");
    if (barsEl) {
      barsEl.innerHTML = res.rows
        .filter((r) => r.maxWeight !== null && r.maxWeight > 0)
        .map((r) => {
          const pct = r.effectiveWeight !== null ? Math.min(100, (r.effectiveWeight / r.maxWeight) * 100) : 0;
          const fillCls = r.source === "actual" ? "ok" : r.source === "estimated" ? "est" : "pend";
          return `<div class="az-bar-item">
            <div class="az-bar-meta">
              <span>${esc(r.short)}</span>
              <span class="mono">${r.effectiveWeight !== null ? fmt(r.effectiveWeight) : "--"} / ${fmt(r.maxWeight)}</span>
            </div>
            <div class="az-bar-track"><div class="az-bar-fill ${fillCls}" style="width:${pct.toFixed(1)}%"></div></div>
          </div>`;
        })
        .join("");
    }

    // Target solver
    const tgtOut = document.getElementById("az-target-output");
    const tgtBrk = document.getElementById("az-target-breakdown");
    if (tgtOut && tgtBrk) {
      const t = A.computeTargetRequirement(res, state.targetScore);
      if (!t.valid) {
        tgtOut.className = "tool-output bad";
        tgtOut.textContent = t.message;
        tgtBrk.innerHTML = "";
      } else {
        tgtOut.className = t.alreadyMet ? "tool-output ok" : t.achievable ? "tool-output" : "tool-output bad";
        tgtOut.innerHTML = `<strong>${t.alreadyMet ? "Target Achieved" : t.achievable ? "Target Achievable" : "Not Achievable"}:</strong> ${esc(t.summary)}`;
        if (t.perComponent && t.perComponent.length && t.achievable && !t.alreadyMet) {
          tgtBrk.innerHTML = `<div class="az-mini-list">${t.perComponent
            .map(
              (pc) => `<div class="az-mini-row">
                <span>${esc(pc.label)}</span>
                <strong class="mono">${pc.neededRaw !== null ? `${fmt(pc.neededRaw)} / ${fmt(pc.maxMarks)} raw` : `${fmt(pc.neededWeight)} / ${fmt(pc.maxWeight)} wt`}</strong>
              </div>`
            )
            .join("")}</div>`;
        } else {
          tgtBrk.innerHTML = "";
        }
      }
    }
  }

  // ==================== TAB 2: REAPPEAR & IMPROVEMENT ====================
  function renderReappearTab() {
    const root = document.getElementById("az-reappear-root");
    if (!root) return;
    const sub = getActiveSubject();
    if (!sub) {
      renderEmptyState(root, "Reappear & Improvement");
      return;
    }

    const cfg = getRpConfig(sub);
    const analysis = A.analyzeSubject(sub);

    const compRows = analysis.rows
      .map((r) => {
        const isReplaced = cfg.replacedIds.includes(r.id);
        const canToggle = rpMode === "improvement" || cfg.customRetention;
        const ovVal = cfg.overrides[r.id]?.obtMarks ?? "";
        return `<tr data-rp-id="${esc(r.id)}">
          <td>
            <label class="az-check-label">
              <input type="checkbox" name="az-rp-toggle-${esc(r.id)}" class="az-rp-toggle" ${isReplaced ? "checked" : ""} ${canToggle ? "" : "disabled"} />
              <span><strong>${esc(r.label)}</strong></span>
            </label>
          </td>
          <td class="mono">${r.effectiveWeight !== null ? `${fmt(r.effectiveWeight)} / ${fmt(r.maxWeight)}` : `-- / ${fmt(r.maxWeight)}`}</td>
          <td>${isReplaced ? `<span class="az-src-pill est">Replaced</span>` : `<span class="az-src-pill ok">Retained</span>`}</td>
          <td>
            ${isReplaced ? `<input type="number" name="az-rp-hyp-${esc(r.id)}" step="any" min="0" inputmode="decimal" max="${r.maxMarks || 100}" class="az-rp-hyp" value="${esc(ovVal)}" placeholder="Hyp. / ${fmt(r.maxMarks || 100)}" aria-label="Hypothetical raw marks" />` : `<span class="hint-sm">Carried forward</span>`}
          </td>
        </tr>`;
      })
      .join("");

    root.innerHTML = `
      <div class="panel">
        <div class="panel-head-row" style="flex-wrap: wrap; gap: 10px">
          <div>
            <span class="section-kicker">${esc(sub.code || "Subject")} &middot; ${esc(analysis.pattern.shortBadge)}</span>
            <h2><svg class="ico ico-rotate-right" aria-hidden="true"><use href="#ico-rotate-right"></use></svg> Reappear &amp; Improvement Analyzer</h2>
          </div>
          <div class="az-mode-switch" role="group" aria-label="Exam mode">
            <button type="button" class="az-mode-btn ${rpMode === "reappear" ? "active" : ""}" data-rp-mode="reappear">Reappear (E Grade)</button>
            <button type="button" class="az-mode-btn ${rpMode === "improvement" ? "active" : ""}" data-rp-mode="improvement">Improvement Exam</button>
          </div>
        </div>

        <div id="az-rp-rule-banner"></div>

        ${rpMode === "reappear" ? `
          <label class="az-check-label" style="margin: 10px 0">
            <input type="checkbox" id="az-rp-custom-ret" ${cfg.customRetention ? "checked" : ""} />
            <span>Override default component retention (for F re-registration, G backlog 100% ETE, or custom testing)</span>
          </label>` : ""}

        <div class="az-table-wrap" style="margin-top: 8px">
          <table class="az-table">
            <thead>
              <tr>
                <th>Assessment Component</th>
                <th>Original Wt.</th>
                <th>Handling</th>
                <th>Hypothetical Marks</th>
              </tr>
            </thead>
            <tbody id="az-rp-tbody">${compRows}</tbody>
          </table>
        </div>

        <div class="tool-form" style="margin-top: 12px; grid-template-columns: minmax(220px, 320px) 1fr; align-items: end">
          <label>
            Or Apply Combined Score % to Replaced Exams
            <input type="number" id="az-rp-comb-pct" min="0" max="100" step="any" inputmode="decimal" value="${esc(cfg.combinedPct)}" placeholder="e.g. 50 (optional)" />
          </label>
          <div id="az-rp-min-box" class="az-min-inline"></div>
        </div>

        <div id="az-rp-result-root" style="margin-top: 12px"></div>
      </div>`;

    root.querySelectorAll("[data-rp-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        rpMode = btn.dataset.rpMode;
        if (rpMode === "reappear" && !cfg.customRetention) {
          cfg.replacedIds = sub.components.filter((c) => A.isExamComponent(c)).map((c) => c.id);
        }
        renderReappearTab();
      });
    });

    document.getElementById("az-rp-custom-ret")?.addEventListener("change", (e) => {
      cfg.customRetention = e.target.checked;
      if (!cfg.customRetention) {
        cfg.replacedIds = sub.components.filter((c) => A.isExamComponent(c)).map((c) => c.id);
      }
      renderReappearTab();
    });

    root.querySelectorAll(".az-rp-toggle").forEach((chk) => {
      chk.addEventListener("change", (e) => {
        const id = chk.closest("tr").dataset.rpId;
        if (e.target.checked) {
          if (!cfg.replacedIds.includes(id)) cfg.replacedIds.push(id);
        } else {
          cfg.replacedIds = cfg.replacedIds.filter((x) => x !== id);
          delete cfg.overrides[id];
        }
        renderReappearTab();
      });
    });

    root.querySelectorAll(".az-rp-hyp").forEach((inp) => {
      inp.addEventListener("input", () => {
        const id = inp.closest("tr").dataset.rpId;
        if (inp.value.trim() === "") delete cfg.overrides[id];
        else cfg.overrides[id] = { obtMarks: inp.value };
        updateReappearOutputs(sub);
      });
    });

    document.getElementById("az-rp-comb-pct")?.addEventListener("input", (e) => {
      cfg.combinedPct = e.target.value;
      updateReappearOutputs(sub);
    });

    updateReappearOutputs(sub);
  }

  function updateReappearOutputs(sub) {
    const cfg = getRpConfig(sub);
    const r = A.analyzeReappearOrImprovement(sub, rpMode, {
      customRetention: cfg.customRetention,
      replacedIds: cfg.replacedIds,
      hypotheticalCombinedPct: cfg.combinedPct,
      componentOverrides: cfg.overrides,
    });

    const banner = document.getElementById("az-rp-rule-banner");
    if (banner) {
      const isOfficial = r.ruleBasis.startsWith("Official");
      banner.innerHTML = `<div class="az-rule-banner ${isOfficial ? "official" : "est"}">
        <span class="az-rule-badge">${esc(r.ruleBasis)}</span>
        <p>${esc(r.ruleNote)}</p>
      </div>`;
    }

    const minBox = document.getElementById("az-rp-min-box");
    if (minBox) {
      if (r.examPoolMax <= 0) {
        minBox.innerHTML = `<span class="hint-sm">Select at least one component to replace.</span>`;
      } else if (!r.achievable) {
        minBox.innerHTML = `<span class="az-warn-text">Overall 40 is unreachable even at 100% of replaced weightage (${fmt(r.examPoolMax)}). Consider voluntary E &rarr; F conversion.</span>`;
      } else {
        minBox.innerHTML = `Minimum required in replaced pool (${fmt(r.examPoolMax)} wt): <strong class="mono">${fmt(r.minRequiredWeighted)} / ${fmt(r.examPoolMax)} (${r.minRequiredPct.toFixed(1)}%)</strong>`;
      }
    }

    const resRoot = document.getElementById("az-rp-result-root");
    if (!resRoot) return;
    if (!r.hasHypothetical) {
      resRoot.innerHTML = `<div class="tool-output">Enter hypothetical marks in any replaced row (or enter a combined % above) to compare previous vs hypothetical results.</div>`;
      return;
    }

    const dSign = r.delta > 0.005 ? "+" : "";
    resRoot.innerHTML = `
      <div class="az-compare-grid">
        <div class="az-compare-box">
          <small>Previous Score</small>
          <strong class="mono">${fmt(r.baseline.totals.effectiveWeight)} / ${fmt(r.totalMax)}</strong>
          <span>${esc(r.baseline.statusLabel)}</span>
        </div>
        <div class="az-compare-box ${r.hypPassed ? "ok" : "bad"}">
          <small>Hypothetical Final</small>
          <strong class="mono">${fmt(r.hypTotal)} / ${fmt(r.totalMax)}</strong>
          <span>${r.hypPassed ? "PASS" : "BELOW MINIMUM"}${r.hypGrade ? ` &middot; Est. ${r.hypGrade.grade}` : ""}</span>
        </div>
        <div class="az-compare-box ${r.delta > 0.005 ? "ok" : r.delta < -0.005 ? "bad" : ""}">
          <small>Weighted Delta</small>
          <strong class="mono">${dSign}${fmt(r.delta)}</strong>
          <span>Exam pool: ${fmt(r.hypExamWeight)} / ${fmt(r.examPoolMax)} (${r.hypExamPct.toFixed(1)}%)</span>
        </div>
      </div>
      <div class="check-list" style="margin-top: 8px">
        <div class="check-row ${r.hypExamPass ? "pass" : "fail"}">
          <svg class="ico" aria-hidden="true"><use href="#ico-${r.hypExamPass ? "check-circle" : "times-circle"}"></use></svg>
          <span><strong>Replaced Exam Minimum (30%):</strong> ${fmt(r.hypExamWeight)} / ${fmt(r.examPoolMax)} (${r.hypExamPct.toFixed(1)}%) &mdash; needs &ge; ${fmt(r.minExam30)}.</span>
        </div>
        <div class="check-row ${r.hypOverallPass ? "pass" : "fail"}">
          <svg class="ico" aria-hidden="true"><use href="#ico-${r.hypOverallPass ? "check-circle" : "times-circle"}"></use></svg>
          <span><strong>Overall Minimum (40%):</strong> ${fmt(r.hypTotal)} / ${fmt(r.totalMax)} (Retained ${fmt(r.retainedWeight)} + Hyp. Exam ${fmt(r.hypExamWeight)}).</span>
        </div>
      </div>`;
  }

  // ==================== TAB 4: IMPORT (PDF / IMAGE / TEXT) ====================
  function loadExternalScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        if (existing.dataset.loaded === "1") return resolve();
        existing.addEventListener("load", () => resolve());
        existing.addEventListener("error", () => reject(new Error("Failed to load parser library.")));
        return;
      }
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.addEventListener("load", () => {
        s.dataset.loaded = "1";
        resolve();
      });
      s.addEventListener("error", () => reject(new Error("Could not load external library (check internet connection).")));
      document.head.appendChild(s);
    });
  }

  function setImportStatus(msg, kind = "info") {
    const el = document.getElementById("az-import-status");
    if (!el) return;
    el.className = `az-import-status ${kind}`;
    el.innerHTML = msg;
    el.classList.remove("hidden");
  }

  async function extractTextFromPdf(file) {
    setImportStatus(`<svg class="ico ico-spinner ico-spin" aria-hidden="true"><use href="#ico-spinner"></use></svg> Loading PDF reader (runs locally in your browser)...`);
    await loadExternalScript(PDFJS_CDN);
    const pdfjsLib = window.pdfjsLib;
    if (!pdfjsLib) throw new Error("PDF reader unavailable.");
    pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;

    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
    const chunks = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      setImportStatus(`<svg class="ico ico-spinner ico-spin" aria-hidden="true"><use href="#ico-spinner"></use></svg> Reading PDF page ${p} of ${pdf.numPages}...`);
      const page = await pdf.getPage(p);
      const tc = await page.getTextContent();
      // Group text items by rounded Y coordinate so table rows remain on single lines
      const lines = new Map();
      for (const item of tc.items) {
        if (!item.str || !item.str.trim()) continue;
        const y = Math.round(item.transform[5] / 4) * 4;
        if (!lines.has(y)) lines.set(y, []);
        lines.get(y).push({ x: item.transform[4], text: item.str.trim() });
      }
      const sortedYs = [...lines.keys()].sort((a, b) => b - a);
      for (const y of sortedYs) {
        const rowItems = lines.get(y).sort((a, b) => a.x - b.x);
        chunks.push(rowItems.map((i) => i.text).join(" "));
      }
    }
    return chunks.join("\n");
  }

  async function extractTextFromImage(file) {
    setImportStatus(`<svg class="ico ico-spinner ico-spin" aria-hidden="true"><use href="#ico-spinner"></use></svg> Loading OCR engine (first run takes a few seconds)...`);
    await loadExternalScript(TESS_CDN);
    if (!window.Tesseract) throw new Error("OCR engine unavailable.");
    const res = await window.Tesseract.recognize(file, "eng", {
      logger: (m) => {
        if (m.status === "recognizing text") {
          setImportStatus(`<svg class="ico ico-spinner ico-spin" aria-hidden="true"><use href="#ico-spinner"></use></svg> Scanning screenshot... ${Math.round((m.progress || 0) * 100)}%`);
        }
      },
    });
    return res?.data?.text || "";
  }

  function renderVerificationTable() {
    const root = document.getElementById("az-verify-root");
    if (!root) return;
    if (!verifyQueue.length) {
      root.classList.add("hidden");
      root.innerHTML = "";
      return;
    }

    root.classList.remove("hidden");
    const cardsHtml = verifyQueue
      .map((s, sIdx) => {
        const confCls = s.confidence === "high" ? "ok" : s.confidence === "medium" ? "est" : "err";
        const confTxt = s.confidence === "high" ? "High Confidence" : s.confidence === "medium" ? "Verify Fields" : "Needs Review";
        const rows = s.components
          .map((c, cIdx) => {
            const missM = c.obtMarks === "" || c.maxMarks === "";
            const missW = c.obtWeight === "" || c.maxWeight === "";
            return `<tr class="${c.uncertain ? "az-row-warn" : ""}">
              <td>${esc(c.label)}</td>
              <td data-label="Marks (Obt/Max)">
                <div class="az-pair">
                  <input type="text" inputmode="decimal" name="az-v-om-${sIdx}-${cIdx}" class="az-v-in ${missM ? "az-uncertain" : ""}" data-s="${sIdx}" data-c="${cIdx}" data-f="obtMarks" value="${esc(c.obtMarks)}" placeholder="?" aria-label="Verified obtained marks" />
                  <span class="az-slash">/</span>
                  <input type="text" inputmode="decimal" name="az-v-mm-${sIdx}-${cIdx}" class="az-v-in ${missM ? "az-uncertain" : ""}" data-s="${sIdx}" data-c="${cIdx}" data-f="maxMarks" value="${esc(c.maxMarks)}" placeholder="?" aria-label="Verified max marks" />
                </div>
              </td>
              <td data-label="Weight (Obt/Max)">
                <div class="az-pair">
                  <input type="text" inputmode="decimal" name="az-v-ow-${sIdx}-${cIdx}" class="az-v-in ${missW ? "az-uncertain" : ""}" data-s="${sIdx}" data-c="${cIdx}" data-f="obtWeight" value="${esc(c.obtWeight)}" placeholder="?" aria-label="Verified obtained weightage" />
                  <span class="az-slash">/</span>
                  <input type="text" inputmode="decimal" name="az-v-mw-${sIdx}-${cIdx}" class="az-v-in ${missW ? "az-uncertain" : ""}" data-s="${sIdx}" data-c="${cIdx}" data-f="maxWeight" value="${esc(c.maxWeight)}" placeholder="?" aria-label="Verified max weightage" />
                </div>
              </td>
            </tr>`;
          })
          .join("");
        return `<div class="az-verify-card">
          <div class="az-verify-head">
            <label class="az-check-label">
              <input type="checkbox" name="az-v-pick-${sIdx}" class="az-v-pick" data-s="${sIdx}" checked />
              <strong>${esc(s.code)}</strong> &mdash; <span>${esc(s.name)}</span>
            </label>
            <div class="az-verify-badges">
              <span class="az-pattern-tag">${esc(s.pattern?.shortBadge || "Custom")}</span>
              <span class="az-src-pill ${confCls}">${confTxt}</span>
            </div>
          </div>
          ${s.issues?.length ? `<div class="az-warn-note" style="margin:6px 0">${s.issues.map(esc).join(" &middot; ")}</div>` : ""}
          <div class="az-table-wrap">
            <table class="az-table">
              <thead><tr><th>Component</th><th>Marks (Obt / Max)</th><th>Weightage (Obt / Max)</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </div>`;
      })
      .join("");

    root.innerHTML = `
      <div class="panel-head-row" style="margin-bottom: 10px">
        <div>
          <span class="section-kicker">Step 2 &middot; Mandatory Verification</span>
          <h3>Review ${verifyQueue.length} Detected Subject${verifyQueue.length > 1 ? "s" : ""}</h3>
        </div>
        <div class="controls-group">
          <button type="button" class="btn btn-sm btn-ghost" id="az-v-discard-btn">Discard</button>
          <button type="button" class="btn btn-sm btn-primary" id="az-v-confirm-btn">
            <svg class="ico ico-check" aria-hidden="true"><use href="#ico-check"></use></svg> Import Selected
          </button>
        </div>
      </div>
      <div class="az-verify-list">${cardsHtml}</div>`;

    root.querySelectorAll(".az-v-in").forEach((inp) => {
      inp.addEventListener("input", () => {
        const s = verifyQueue[Number(inp.dataset.s)];
        const c = s?.components[Number(inp.dataset.c)];
        if (c) {
          c[inp.dataset.f] = inp.value.trim();
          inp.classList.toggle("az-uncertain", inp.value.trim() === "");
        }
      });
    });

    document.getElementById("az-v-discard-btn")?.addEventListener("click", () => {
      verifyQueue = [];
      renderVerificationTable();
      document.getElementById("az-import-status")?.classList.add("hidden");
    });

    document.getElementById("az-v-confirm-btn")?.addEventListener("click", () => {
      const picks = [...root.querySelectorAll(".az-v-pick")]
        .filter((chk) => chk.checked)
        .map((chk) => verifyQueue[Number(chk.dataset.s)])
        .filter(Boolean);
      if (!picks.length) return;

      picks.forEach((p) => {
        const existingIdx = state.subjects.findIndex((x) => x.code && p.code && x.code === p.code);
        const cleanSub = {
          id: A.makeId("sub"),
          code: p.code,
          name: p.name,
          components: p.components.map((c) => ({
            id: A.makeId("c"),
            type: c.type,
            label: c.label,
            obtMarks: c.obtMarks,
            maxMarks: c.maxMarks,
            obtWeight: c.obtWeight,
            maxWeight: c.maxWeight,
          })),
        };
        if (existingIdx >= 0) {
          cleanSub.id = state.subjects[existingIdx].id;
          state.subjects[existingIdx] = cleanSub;
        } else {
          state.subjects.push(cleanSub);
        }
      });

      state.activeId = picks[0].code
        ? (state.subjects.find((x) => x.code === picks[0].code)?.id || state.subjects[0].id)
        : state.subjects[state.subjects.length - 1].id;
      saveState();
      verifyQueue = [];
      renderVerificationTable();
      setImportStatus(`<svg class="ico ico-check-circle" aria-hidden="true"><use href="#ico-check-circle"></use></svg> Imported ${picks.length} subject${picks.length > 1 ? "s" : ""}. Review your breakdown in Regular Analyzer.`, "ok");
      renderSubjectBar();
      switchTab("regular");
    });
  }

  function processExtractedText(rawText, sourceLabel) {
    const parsed = A.parseDashboardText(rawText);
    if (!parsed.length) {
      verifyQueue = [];
      renderVerificationTable();
      setImportStatus(
        `<svg class="ico ico-triangle-exclamation" aria-hidden="true"><use href="#ico-triangle-exclamation"></use></svg> Could not detect LPU subject mark tables from ${esc(sourceLabel)}. Try copying text directly from <code>UMS &rarr; Student Dashboard &rarr; Marks Details</code> or add components manually.`,
        "err"
      );
      return;
    }
    verifyQueue = parsed;
    setImportStatus(
      `<svg class="ico ico-circle-check" aria-hidden="true"><use href="#ico-circle-check"></use></svg> Detected <strong>${parsed.length}</strong> unique subject${parsed.length > 1 ? "s" : ""} from ${esc(sourceLabel)}. Highlighted cells need verification before importing.`,
      "ok"
    );
    renderVerificationTable();
  }

  function bindImportHandlers() {
    const fileInput = document.getElementById("az-file-input");
    const dropzone = document.getElementById("az-dropzone");
    const pasteBtn = document.getElementById("az-parse-text-btn");
    const clearBtn = document.getElementById("az-clear-paste-btn");
    const pasteArea = document.getElementById("az-paste-textarea");

    async function handleFile(file) {
      if (!file) return;
      try {
        if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
          const txt = await extractTextFromPdf(file);
          processExtractedText(txt, file.name);
        } else if (/^image\//.test(file.type)) {
          const txt = await extractTextFromImage(file);
          processExtractedText(txt, file.name);
        } else {
          setImportStatus(`<svg class="ico ico-triangle-exclamation" aria-hidden="true"><use href="#ico-triangle-exclamation"></use></svg> Unsupported file type. Upload a .pdf, .png, .jpg, or .webp file.`, "err");
        }
      } catch (err) {
        setImportStatus(`<svg class="ico ico-triangle-exclamation" aria-hidden="true"><use href="#ico-triangle-exclamation"></use></svg> ${esc(err?.message || "Failed to read file.")} You can also paste the text from UMS directly.`, "err");
      } finally {
        if (fileInput) fileInput.value = "";
      }
    }

    fileInput?.addEventListener("change", (e) => handleFile(e.target.files?.[0]));
    dropzone?.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("is-drag");
    });
    dropzone?.addEventListener("dragleave", () => dropzone.classList.remove("is-drag"));
    dropzone?.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("is-drag");
      handleFile(e.dataTransfer?.files?.[0]);
    });

    pasteBtn?.addEventListener("click", () => {
      const txt = pasteArea?.value || "";
      if (!txt.trim()) {
        setImportStatus(`<svg class="ico ico-circle-info" aria-hidden="true"><use href="#ico-circle-info"></use></svg> Paste your LPU Marks Details text first.`, "info");
        return;
      }
      processExtractedText(txt, "pasted text");
    });
    clearBtn?.addEventListener("click", () => {
      if (pasteArea) pasteArea.value = "";
      verifyQueue = [];
      renderVerificationTable();
      document.getElementById("az-import-status")?.classList.add("hidden");
    });
  }

  function renderActiveTab() {
    if (activeTab === "regular") renderRegularTab();
    else if (activeTab === "reappear") renderReappearTab();
  }

  function init() {
    if (!document.getElementById("view-checker")) return;

    document.querySelectorAll(".az-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.azTab));
    });

    document.getElementById("az-jump-import-btn")?.addEventListener("click", () => switchTab("import"));

    document.getElementById("az-add-subject-btn")?.addEventListener("click", () => {
      const sub = createSubjectFromTemplate(null);
      state.subjects.push(sub);
      state.activeId = sub.id;
      saveState();
      renderSubjectBar();
      switchTab("regular");
    });

    bindImportHandlers();
    renderSubjectBar();
    renderActiveTab();
  }

  window.refreshLPUAnalyzer = function () {
    renderSubjectBar();
    renderActiveTab();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
