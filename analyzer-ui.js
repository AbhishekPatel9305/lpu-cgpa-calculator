/*
 * LPU Academic Performance Analyzer — UI Controller
 * Owns #view-checker inside the existing SPA without touching other routes.
 * Local storage key: lpu-analyzer-v1 (independent from CGPA calculator data).
 */
import { escapeHtml as esc, fmt, setButtonBusy } from "./modules/dom.js";
import { readJson, writeJson } from "./modules/storage.js";
import { extractTextFromPdf, extractTextFromImage, validateImportFile } from "./modules/import-parser.js";

const AZ_STORAGE_KEY = "lpu-analyzer-v1";
const A = window.LPUAnalyzer;

function initAnalyzerUI() {
  if (!A) return;

  function loadState() {
    const raw = readJson(AZ_STORAGE_KEY, null);
    if (raw && Array.isArray(raw.subjects)) {
      return {
        subjects: raw.subjects,
        activeId: raw.activeId || (raw.subjects[0] ? raw.subjects[0].id : null),
        targetScore: Number.isFinite(Number(raw.targetScore)) ? Number(raw.targetScore) : 40,
        rpConfig: raw.rpConfig && typeof raw.rpConfig === "object" ? raw.rpConfig : {},
        rpMode: raw.rpMode === "improvement" ? "improvement" : "reappear",
      };
    }
    return { subjects: [], activeId: null, targetScore: 40, rpConfig: {}, rpMode: "reappear" };
  }

  function saveState() {
    writeJson(AZ_STORAGE_KEY, {
      subjects: state.subjects,
      activeId: state.activeId,
      targetScore: state.targetScore,
      rpConfig,
      rpMode,
    });
  }

  const state = loadState();
  let activeTab = "regular";
  let rpMode = state.rpMode || "reappear"; // "reappear" | "improvement"
  let rpConfig = state.rpConfig && typeof state.rpConfig === "object" ? state.rpConfig : {}; // persisted per subject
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

  function getRpSubject(sub) {
    // Store an independent MTE-free reappear/improvement working copy per subject
    if (!rpConfig[sub.id] || !Array.isArray(rpConfig[sub.id].components)) {
      const mteKeys = new Set(["obj_mte", "theory_mte", "prac_mte"]);
      const allowed = new Set(A.REAPPEAR_COMPONENT_KEYS || ["attendance", "ca", "obj_ete", "theory_ete", "prac_ete"]);
      const seeded = [];

      // Carry forward Attendance & CA values from Regular Analyzer (keep exam types blank/editable)
      const regularComps = Array.isArray(sub.components) ? sub.components : [];
      const sumMteMaxW = regularComps
        .filter((c) => mteKeys.has(c.type))
        .reduce((acc, c) => acc + (Number(c.maxWeight) > 0 ? Number(c.maxWeight) : 0), 0);

      let examAdded = 0;
      for (const c of regularComps) {
        if (mteKeys.has(c.type) || !allowed.has(c.type)) continue;
        const isInternal = c.type === "attendance" || c.type === "ca";
        const origMaxW = Number(c.maxWeight) > 0 ? Number(c.maxWeight) : 0;
        const nextMaxW = !isInternal && examAdded === 0 && sumMteMaxW > 0 && origMaxW > 0
          ? String(A.round2(origMaxW + sumMteMaxW))
          : String(c.maxWeight ?? "");
        if (!isInternal) examAdded += 1;
        seeded.push({
          id: A.makeId("rc"),
          type: c.type,
          label: A.getReappearTypeLabel(c.type, rpMode),
          obtMarks: "",
          maxMarks: "",
          obtWeight: isInternal ? String(c.obtWeight ?? "") : "",
          maxWeight: nextMaxW,
        });
      }

      if (!seeded.some((c) => c.type === "attendance")) {
        seeded.unshift({ id: A.makeId("rc"), type: "attendance", label: "Attendance Marks", obtMarks: "", maxMarks: "", obtWeight: "", maxWeight: "" });
      }
      if (!seeded.some((c) => c.type === "ca")) {
        seeded.splice(1, 0, { id: A.makeId("rc"), type: "ca", label: "Continuous Assessment", obtMarks: "", maxMarks: "", obtWeight: "", maxWeight: "" });
      }
      if (!examAdded) {
        seeded.push({
          id: A.makeId("rc"),
          type: "theory_ete",
          label: A.getReappearTypeLabel("theory_ete", rpMode),
          obtMarks: "",
          maxMarks: "",
          obtWeight: "",
          maxWeight: "",
        });
      }

      rpConfig[sub.id] = { components: seeded };
      saveState();
    }
    return rpConfig[sub.id];
  }

  function createDefaultSubject() {
    return {
      id: A.makeId("sub"),
      code: "",
      name: "",
      components: [
        { id: A.makeId("c"), type: "attendance", label: "Attendance Marks", obtMarks: "", maxMarks: "", obtWeight: "", maxWeight: "" },
        { id: A.makeId("c"), type: "ca", label: "Continuous Assessment", obtMarks: "", maxMarks: "", obtWeight: "", maxWeight: "" },
        { id: A.makeId("c"), type: "obj_mte", label: "Objective Type Mid Term", obtMarks: "", maxMarks: "", obtWeight: "", maxWeight: "" },
        { id: A.makeId("c"), type: "obj_ete", label: "Objective Type End Term", obtMarks: "", maxMarks: "", obtWeight: "", maxWeight: "" },
      ],
    };
  }

  function ensureActiveSubject() {
    if (!state.subjects.length) {
      const sub = createDefaultSubject();
      state.subjects.push(sub);
      state.activeId = sub.id;
    }
    return getActiveSubject();
  }

  function switchTab(tab) {
    activeTab = tab;
    document.querySelectorAll(".az-tab").forEach((btn) => {
      const on = btn.dataset.azTab === tab;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.setAttribute("tabindex", on ? "0" : "-1");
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
      pillsEl.innerHTML = `<span class="az-empty-chip">Add a subject or import your LPU dashboard PDF.</span>`;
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
        const hasScored = res.rows.some((r) => r.effectiveWeight !== null);
        const score = hasScored && res.totals.maxWeight > 0 ? `${fmt(res.totals.effectiveWeight)}/${fmt(res.totals.maxWeight)}` : "";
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

  // ==================== TAB 1: REGULAR ANALYZER ====================
  function renderRegularTab() {
    const root = document.getElementById("az-regular-root");
    if (!root) return;
    const sub = ensureActiveSubject();

    const allowedKeys = Array.isArray(A.SELECTABLE_COMPONENT_KEYS)
      ? A.SELECTABLE_COMPONENT_KEYS
      : Object.keys(A.ASSESSMENT_TYPES);
    const selectableTypes = allowedKeys.map((k) => A.ASSESSMENT_TYPES[k]).filter(Boolean);
    const typeOptions = selectableTypes
      .map((t) => `<option value="${t.key}">${esc(t.label)}</option>`)
      .join("");

    const rowsHtml = sub.components
      .map((c) => {
        const list = selectableTypes.some((t) => t.key === c.type)
          ? selectableTypes
          : [...selectableTypes, A.getTypeMeta(c.type)];
        const opts = list
          .map((t) => `<option value="${t.key}" ${t.key === c.type ? "selected" : ""}>${esc(t.label)}</option>`)
          .join("");
        return `<tr data-comp-id="${esc(c.id)}">
          <td data-label="Component">
            <select name="az-comp-type-${esc(c.id)}" class="az-comp-type" aria-label="Assessment type">${opts}</select>
          </td>
          <td data-label="Weightage (Obt / Max)">
            <div class="az-pair">
              <input type="number" name="az-obt-wt-${esc(c.id)}" step="any" min="0" inputmode="decimal" class="az-in" data-field="obtWeight" value="${esc(c.obtWeight)}" placeholder="Obt" aria-label="Obtained weightage" />
              <span class="az-slash">/</span>
              <input type="number" name="az-max-wt-${esc(c.id)}" step="any" min="0.5" inputmode="decimal" class="az-in" data-field="maxWeight" value="${esc(c.maxWeight)}" placeholder="Weightage" aria-label="Max weightage" />
            </div>
          </td>
          <td data-label="Score" class="az-contrib-cell az-num-col"></td>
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

        <div class="az-table-wrap">
          <table class="az-table">
            <thead>
              <tr>
                <th style="width: 42%">Assessment Component</th>
                <th style="width: 34%">Weightage (Obt / Max)</th>
                <th class="az-num-col" style="width: 18%">Score</th>
                <th style="width: 6%"></th>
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
          <span class="hint-sm">Enter <strong>Obt</strong> and <strong>Weightage</strong> from UMS &rarr; View Marks.</span>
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
      if (!state.subjects.length) {
        const blank = createDefaultSubject();
        state.subjects.push(blank);
        state.activeId = blank.id;
      } else {
        state.activeId = state.subjects[0].id;
      }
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
        saveState();
        updateRegularOutputs(sub);
        renderSubjectBar();
      });

      tr.querySelectorAll(".az-in").forEach((inp) => {
        inp.addEventListener("input", (e) => {
          comp[inp.dataset.field] = e.target.value;
          comp.obtMarks = "";
          comp.maxMarks = "";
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
        maxMarks: "",
        obtWeight: "",
        maxWeight: "",
      });
      saveState();
      renderSubjectBar();
      renderRegularTab();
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
    lines.push("----------------------------------------");
    res.rows.forEach((r) => {
      const wtTxt = r.effectiveWeight !== null && r.maxWeight !== null ? `${fmt(r.effectiveWeight)}/${fmt(r.maxWeight)}` : `--/${fmt(r.maxWeight || 0)}`;
      if (r.obtMarks !== null && r.maxMarks !== null) {
        const tag = r.source === "actual" ? "Actual" : r.source === "estimated" ? "Estimated" : "Pending";
        lines.push(`${r.label}: ${fmt(r.obtMarks)}/${fmt(r.maxMarks)} marks | ${wtTxt} wt (${tag})`);
      } else {
        lines.push(`${r.label}: ${wtTxt} wt`);
      }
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
    lines.push("Note: Standard scale estimate.");
    return lines.join("\n");
  }

  function getVerdictCopy(res) {
    if (res.status === "pass") {
      return {
        cls: "ok",
        icon: "circle-check",
        headline: "PASS",
        reason: `${fmt(res.totals.effectiveWeight)} / ${fmt(res.totals.maxWeight)} (${res.totals.overallPct.toFixed(1)}%)`,
      };
    }
    if (res.status === "fail") {
      const failedLabels = res.checks.filter((c) => c.pass === false).map((c) => {
        if (c.key === "exam_30") return "30% Exam";
        if (c.key === "prac_30") return "30% Practical";
        if (c.key === "overall_40") return "40 Overall";
        return c.label;
      });
      return {
        cls: "bad",
        icon: "circle-xmark",
        headline: "REAPPEAR (E)",
        reason: failedLabels.length ? `Criteria not met: ${failedLabels.join(", ")}` : "Passing criteria not met",
      };
    }
    if (res.status === "invalid") {
      return {
        cls: "bad",
        icon: "triangle-exclamation",
        headline: "INVALID INPUT",
        reason: "Check highlighted rows",
      };
    }
    if (res.status === "empty") {
      return {
        cls: "pend",
        icon: "circle-info",
        headline: "NO DATA",
        reason: "Add components above",
      };
    }
    return {
      cls: "pend",
      icon: "clock",
      headline: "PENDING",
      reason: `${res.counts.pending} blank · ${fmt(res.totals.remainingWeight)} wt remaining`,
    };
  }

  function updateRegularOutputs(sub) {
    const res = A.analyzeSubject(sub);
    const hasScored = res.rows.some((r) => r.effectiveWeight !== null);

    // Per-row score & status
    res.rows.forEach((r) => {
      const tr = document.querySelector(`#az-comp-tbody tr[data-comp-id="${CSS.escape(r.id)}"]`);
      if (!tr) return;
      tr.classList.toggle("az-row-err", r.rowErrors.length > 0);
      const contrib = tr.querySelector(".az-contrib-cell");
      if (contrib) {
        if (r.rowErrors.length) {
          contrib.innerHTML = `<span class="az-src-pill err" title="${esc(r.rowErrors.join(" "))}">Error</span>`;
        } else if (r.effectiveWeight !== null && r.maxWeight !== null) {
          const pct = r.maxWeight > 0 ? ((r.effectiveWeight / r.maxWeight) * 100).toFixed(0) : null;
          contrib.innerHTML = `<span class="mono"><strong>${fmt(r.effectiveWeight)}</strong> / ${fmt(r.maxWeight)}</span>${pct !== null ? `<small class="az-sub">${pct}%</small>` : ""}`;
        } else if (r.maxWeight !== null) {
          contrib.innerHTML = `<span class="mono az-muted">-- / ${fmt(r.maxWeight)}</span>`;
        } else {
          contrib.innerHTML = `<span class="az-muted">--</span>`;
        }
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
      const fourthLabel = res.totals.remainingWeight > 0 ? "Remaining" : "Exam";
      const fourthVal =
        res.totals.remainingWeight > 0
          ? `${fmt(res.totals.remainingWeight)} / ${fmt(res.totals.maxPossibleScore)}`
          : res.totals.examMax > 0
            ? `${fmt(res.totals.examObt)} / ${fmt(res.totals.examMax)}`
            : "--";
      kpiEl.innerHTML = `
        <div class="az-kpi">
          <small>Score</small>
          <strong class="mono">${res.totals.maxWeight > 0 ? `${fmt(res.totals.effectiveWeight)} / ${fmt(res.totals.maxWeight)}` : "--"}</strong>
        </div>
        <div class="az-kpi">
          <small>Percentage</small>
          <strong class="mono">${res.totals.overallPct !== null ? `${res.totals.overallPct.toFixed(1)}%` : "--"}</strong>
        </div>
        <div class="az-kpi">
          <small>Internal</small>
          <strong class="mono">${res.totals.internalMax > 0 ? `${fmt(res.totals.internalObt)} / ${fmt(res.totals.internalMax)}` : "--"}</strong>
        </div>
        <div class="az-kpi">
          <small>${fourthLabel}</small>
          <strong class="mono">${fourthVal}</strong>
        </div>`;
    }

    // Errors & Warnings (keep PASS view clean & minimal)
    const errEl = document.getElementById("az-error-box");
    if (errEl) {
      const parts = [];
      if (res.errors.length) {
        parts.push(`<div class="tool-output bad" style="margin-top:10px"><strong>Input Issues:</strong><br/>${res.errors.map(esc).join("<br/>")}</div>`);
      } else if (res.status === "fail" && res.warnings.length) {
        parts.push(`<div class="az-warn-note">${res.warnings.map((w) => `<svg class="ico ico-circle-info" aria-hidden="true"><use href="#ico-circle-info"></use></svg> ${esc(w)}`).join("<br/>")}</div>`);
      }
      errEl.innerHTML = parts.join("");
    }

    // Passing criteria checks (simple on PASS, explicit FAIL reasons on REAPPEAR)
    const checksEl = document.getElementById("az-checks-box");
    if (checksEl) {
      const rowsToShow = res.status === "pass"
        ? res.checks.filter((ch) => ch.pass === true)
        : res.checks;
      checksEl.innerHTML = rowsToShow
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

    // Compact Action Bar (only shown on Reappear)
    const nextEl = document.getElementById("az-next-step");
    if (nextEl) {
      if (res.status === "fail") {
        nextEl.innerHTML = `<div class="az-next-box bad">
          <span>Calculate required reappear marks</span>
          <button type="button" class="btn btn-xs btn-primary" id="az-go-reappear-btn">
            Reappear Checker <svg class="ico ico-arrow-right" aria-hidden="true"><use href="#ico-arrow-right"></use></svg>
          </button>
        </div>`;
        document.getElementById("az-go-reappear-btn")?.addEventListener("click", () => switchTab("reappear"));
      } else {
        nextEl.innerHTML = "";
      }
    }

    // Contribution bars (only show once marks are entered)
    const barsEl = document.getElementById("az-contrib-bars");
    if (barsEl) {
      barsEl.innerHTML = hasScored
        ? res.rows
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
            .join("")
        : "";
    }
  }

  // ==================== TAB 2: REAPPEAR & IMPROVEMENT (ATT + CA + EXAM TYPE) ====================
  function buildRpReportText(sub, rpSub, res) {
    const modeLabel = rpMode === "improvement" ? "Improvement" : "Reappear";
    const checks = A.formatReappearChecks(res.checks, rpMode);
    const lines = [];
    const title = [sub.code || "SUBJECT", sub.name].filter(Boolean).join(" — ");
    lines.push("LPU ACADEMIC PERFORMANCE ANALYZER");
    lines.push(`${title} (${modeLabel} Exam)`);
    lines.push("----------------------------------------");
    res.rows.forEach((r) => {
      const label = A.getReappearTypeLabel(r.type, rpMode);
      const wtTxt = r.effectiveWeight !== null && r.maxWeight !== null ? `${fmt(r.effectiveWeight)}/${fmt(r.maxWeight)}` : `--/${fmt(r.maxWeight || 0)}`;
      lines.push(`${label}: ${wtTxt} wt`);
    });
    lines.push("----------------------------------------");
    lines.push(`Final Score : ${res.totals.maxWeight > 0 ? `${fmt(res.totals.effectiveWeight)} / ${fmt(res.totals.maxWeight)}` : "--"}`);
    lines.push(`Overall %   : ${res.totals.overallPct !== null ? `${res.totals.overallPct.toFixed(1)}%` : "--"}`);
    lines.push(`Status      : ${res.statusLabel}`);
    if (res.gradeEstimate) {
      lines.push(`Est. Grade  : ${res.gradeEstimate.grade} (${res.gradeEstimate.points} pts — ${res.gradeEstimate.label})`);
    }
    checks.forEach((ch) => {
      const st = ch.pass === true ? "PASS" : ch.pass === false ? "FAIL" : "PENDING";
      lines.push(`[${st}] ${ch.label}: ${ch.detail}`);
    });
    lines.push("Note: Standard scale estimate.");
    return lines.join("\n");
  }

  function renderReappearTab() {
    const root = document.getElementById("az-reappear-root");
    if (!root) return;
    const sub = ensureActiveSubject();
    const rpSub = getRpSubject(sub);
    const modeLabel = rpMode === "improvement" ? "Improvement" : "Reappear";

    const rpKeys = Array.isArray(A.REAPPEAR_COMPONENT_KEYS)
      ? A.REAPPEAR_COMPONENT_KEYS
      : ["attendance", "ca", "obj_ete", "theory_ete", "prac_ete"];
    const rpTypes = rpKeys.map((k) => ({ key: k, label: A.getReappearTypeLabel(k, rpMode) }));
    const typeOptions = rpTypes.map((t) => `<option value="${t.key}">${esc(t.label)}</option>`).join("");

    const rowsHtml = rpSub.components
      .map((c) => {
        const opts = rpTypes
          .map((t) => `<option value="${t.key}" ${t.key === c.type ? "selected" : ""}>${esc(t.label)}</option>`)
          .join("");
        return `<tr data-comp-id="${esc(c.id)}">
          <td data-label="Component">
            <select name="az-rp-type-${esc(c.id)}" class="az-rp-type" aria-label="Assessment type">${opts}</select>
          </td>
          <td data-label="Weightage (Obt / Max)">
            <div class="az-pair">
              <input type="number" name="az-rp-ow-${esc(c.id)}" step="any" min="0" inputmode="decimal" class="az-rp-in" data-field="obtWeight" value="${esc(c.obtWeight)}" placeholder="Obt" aria-label="Obtained weightage" />
              <span class="az-slash">/</span>
              <input type="number" name="az-rp-mw-${esc(c.id)}" step="any" min="0.5" inputmode="decimal" class="az-rp-in" data-field="maxWeight" value="${esc(c.maxWeight)}" placeholder="Weightage" aria-label="Max weightage" />
            </div>
          </td>
          <td data-label="Score" class="az-rp-contrib-cell az-num-col"></td>
          <td class="az-act-cell">
            <button type="button" class="btn-icon del az-rp-del-comp" title="Remove component" aria-label="Remove component">
              <svg class="ico ico-trash" aria-hidden="true"><use href="#ico-trash"></use></svg>
            </button>
          </td>
        </tr>`;
      })
      .join("");

    root.innerHTML = `
      <div class="panel">
        <div class="panel-head-row" style="flex-wrap: wrap; gap: 10px; margin-bottom: 10px">
          <div>
            <span class="section-kicker">${esc(sub.code || "Subject")} &middot; Attendance &middot; CA &middot; ${modeLabel} Exam</span>
            <h2><svg class="ico ico-rotate-right" aria-hidden="true"><use href="#ico-rotate-right"></use></svg> Reappear &amp; Improvement</h2>
          </div>
          <div class="az-mode-switch" role="group" aria-label="Exam mode">
            <button type="button" class="az-mode-btn ${rpMode === "reappear" ? "active" : ""}" data-rp-mode="reappear">Reappear</button>
            <button type="button" class="az-mode-btn ${rpMode === "improvement" ? "active" : ""}" data-rp-mode="improvement">Improvement</button>
          </div>
        </div>

        <div class="az-pattern-banner" id="az-rp-pattern-banner"></div>

        <div class="az-table-wrap">
          <table class="az-table">
            <thead>
              <tr>
                <th style="width: 42%">Assessment Component</th>
                <th style="width: 34%">Weightage (Obt / Max)</th>
                <th class="az-num-col" style="width: 18%">Score</th>
                <th style="width: 6%"></th>
              </tr>
            </thead>
            <tbody id="az-rp-tbody">${rowsHtml}</tbody>
          </table>
        </div>

        <div class="az-add-bar">
          <div class="az-add-group">
            <select id="az-rp-new-comp-type" name="az-rp-new-comp-type" aria-label="Select component to add">${typeOptions}</select>
            <button type="button" class="btn btn-sm btn-primary" id="az-rp-add-comp-btn">
              <svg class="ico ico-plus" aria-hidden="true"><use href="#ico-plus"></use></svg> Add Component
            </button>
          </div>
          <button type="button" class="btn btn-xs btn-ghost" id="az-rp-sync-btn" title="Copy Attendance and CA from Marks Analyzer">
            <svg class="ico ico-rotate-right" aria-hidden="true"><use href="#ico-rotate-right"></use></svg> Sync Att &amp; CA
          </button>
        </div>
      </div>

      <div class="az-results-grid" style="margin-top: 14px">
        <div class="panel">
          <div class="panel-head-row" style="margin-bottom: 8px">
            <div>
              <span class="section-kicker">Final Result &amp; Breakdown</span>
              <h2><svg class="ico ico-award" aria-hidden="true"><use href="#ico-award"></use></svg> ${modeLabel} Result Summary</h2>
            </div>
            <button type="button" class="btn btn-xs" id="az-rp-copy-result-btn" title="Copy formatted result">
              <svg class="ico ico-copy" aria-hidden="true"><use href="#ico-copy"></use></svg> Copy Result
            </button>
          </div>
          <div id="az-rp-verdict-box" aria-live="polite"></div>
          <div id="az-rp-kpi-strip" class="az-kpi-strip"></div>
          <div id="az-rp-min-box"></div>
          <div id="az-rp-error-box"></div>
          <div id="az-rp-checks-box" class="check-list" style="margin-top: 10px"></div>
          <div id="az-rp-contrib-bars" class="az-contrib-bars"></div>
        </div>
      </div>`;

    root.querySelectorAll("[data-rp-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        rpMode = btn.dataset.rpMode;
        rpSub.components.forEach((c) => {
          c.label = A.getReappearTypeLabel(c.type, rpMode);
        });
        saveState();
        renderReappearTab();
      });
    });

    const tbody = document.getElementById("az-rp-tbody");
    tbody?.querySelectorAll("tr").forEach((tr) => {
      const comp = rpSub.components.find((x) => x.id === tr.dataset.compId);
      if (!comp) return;
      tr.querySelector(".az-rp-type")?.addEventListener("change", (e) => {
        const key = e.target.value;
        comp.type = key;
        comp.label = A.getReappearTypeLabel(key, rpMode);
        saveState();
        updateReappearOutputs(sub);
      });
      tr.querySelectorAll(".az-rp-in").forEach((inp) => {
        inp.addEventListener("input", (e) => {
          comp[inp.dataset.field] = e.target.value;
          comp.obtMarks = "";
          comp.maxMarks = "";
          saveState();
          updateReappearOutputs(sub);
        });
      });
      tr.querySelector(".az-rp-del-comp")?.addEventListener("click", () => {
        rpSub.components = rpSub.components.filter((x) => x.id !== comp.id);
        saveState();
        renderReappearTab();
      });
    });

    document.getElementById("az-rp-add-comp-btn")?.addEventListener("click", () => {
      const sel = document.getElementById("az-rp-new-comp-type");
      const key = sel?.value || "theory_ete";
      const meta = A.getTypeMeta(key);
      rpSub.components.push({
        id: A.makeId("rc"),
        type: meta.key,
        label: A.getReappearTypeLabel(meta.key, rpMode),
        obtMarks: "",
        maxMarks: "",
        obtWeight: "",
        maxWeight: "",
      });
      saveState();
      renderReappearTab();
    });

    document.getElementById("az-rp-sync-btn")?.addEventListener("click", () => {
      delete rpConfig[sub.id];
      saveState();
      renderReappearTab();
    });

    document.getElementById("az-rp-copy-result-btn")?.addEventListener("click", () => {
      const evalSub = { code: sub.code, name: sub.name, components: rpSub.components };
      const text = buildRpReportText(evalSub, rpSub, A.analyzeSubject(evalSub));
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      if (typeof window.showLPUToast === "function") window.showLPUToast("Result copied.");
    });

    updateReappearOutputs(sub);
  }

  function updateReappearOutputs(sub) {
    const rpSub = getRpSubject(sub);
    const res = A.analyzeSubject({ code: sub.code, name: sub.name, components: rpSub.components });
    const checks = A.formatReappearChecks(res.checks, rpMode);
    const examTitle = rpMode === "improvement" ? "Improvement Exam" : "Reappear Exam";

    const pb = document.getElementById("az-rp-pattern-banner");
    if (pb) {
      pb.innerHTML = `<div><strong>${examTitle}</strong></div>`;
    }

    res.rows.forEach((r) => {
      const tr = document.querySelector(`#az-rp-tbody tr[data-comp-id="${CSS.escape(r.id)}"]`);
      if (!tr) return;
      tr.classList.toggle("az-row-err", r.rowErrors.length > 0);
      const contrib = tr.querySelector(".az-rp-contrib-cell");
      if (contrib) {
        if (r.rowErrors.length) {
          contrib.innerHTML = `<span class="az-src-pill err" title="${esc(r.rowErrors.join(" "))}">Error</span>`;
        } else if (r.effectiveWeight !== null && r.maxWeight !== null) {
          const pct = r.maxWeight > 0 ? ((r.effectiveWeight / r.maxWeight) * 100).toFixed(0) : null;
          contrib.innerHTML = `<span class="mono"><strong>${fmt(r.effectiveWeight)}</strong> / ${fmt(r.maxWeight)}</span>${pct !== null ? `<small class="az-sub">${pct}%</small>` : ""}`;
        } else if (r.maxWeight !== null) {
          contrib.innerHTML = `<span class="mono az-muted">-- / ${fmt(r.maxWeight)}</span>`;
        } else {
          contrib.innerHTML = `<span class="az-muted">--</span>`;
        }
      }
    });

    const verdictEl = document.getElementById("az-rp-verdict-box");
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
      verdictEl.innerHTML = `<div class="az-verdict-card ${v.cls}">
        <div class="az-verdict-main">
          <div class="az-verdict-head"><svg class="ico" aria-hidden="true"><use href="#ico-${v.icon}"></use></svg><strong>${esc(v.headline)}</strong></div>
          <p>${esc(v.reason)}</p>
        </div>
        ${gradeTile}
      </div>`;
    }

    const kpiEl = document.getElementById("az-rp-kpi-strip");
    if (kpiEl) {
      const fourthLabel = res.totals.remainingWeight > 0 ? "Remaining" : "Exam";
      const fourthVal = res.totals.remainingWeight > 0
        ? `${fmt(res.totals.remainingWeight)} / ${fmt(res.totals.maxPossibleScore)}`
        : res.totals.examMax > 0 ? `${fmt(res.totals.examObt)} / ${fmt(res.totals.examMax)}` : "--";
      kpiEl.innerHTML = `
        <div class="az-kpi"><small>Score</small><strong class="mono">${res.totals.maxWeight > 0 ? `${fmt(res.totals.effectiveWeight)} / ${fmt(res.totals.maxWeight)}` : "--"}</strong></div>
        <div class="az-kpi"><small>Percentage</small><strong class="mono">${res.totals.overallPct !== null ? `${res.totals.overallPct.toFixed(1)}%` : "--"}</strong></div>
        <div class="az-kpi"><small>Internal</small><strong class="mono">${res.totals.internalMax > 0 ? `${fmt(res.totals.internalObt)} / ${fmt(res.totals.internalMax)}` : "--"}</strong></div>
        <div class="az-kpi"><small>${fourthLabel}</small><strong class="mono">${fourthVal}</strong></div>`;
    }

    const minBox = document.getElementById("az-rp-min-box");
    if (minBox) {
      const rpCalc = A.analyzeReappearOrImprovement({ code: sub.code, name: sub.name, components: rpSub.components }, rpMode);
      const modeName = rpMode === "improvement" ? "improvement" : "reappear";
      if (rpCalc.examPoolMax > 0 && rpCalc.retainedMax + rpCalc.examPoolMax > 0) {
        if (rpCalc.achievable) {
          minBox.innerHTML = `<div class="tool-output" style="margin-top:10px">Minimum you need on the ${modeName} exam: <strong>${rpCalc.minRequiredPct.toFixed(1)}%</strong> (${fmt(rpCalc.minRequiredWeighted)} / ${fmt(rpCalc.examPoolMax)} weightage).<br/><span class="hint-sm">${esc(rpCalc.ruleBasis)} &middot; Retained internal: ${fmt(rpCalc.retainedWeight)} / ${fmt(rpCalc.retainedMax)} &middot; 30% exam min: ${fmt(rpCalc.minExam30)} &middot; 40% overall min: ${fmt(rpCalc.minForOverall40)}.</span></div>`;
        } else {
          minBox.innerHTML = `<div class="tool-output bad" style="margin-top:10px">Even scoring full <strong>${fmt(rpCalc.examPoolMax)} / ${fmt(rpCalc.examPoolMax)}</strong> on the ${modeName} exam gives only <strong>${fmt(rpCalc.retainedWeight + rpCalc.examPoolMax)}</strong> / ${fmt(rpCalc.totalMax)} overall (below 40%). Consider voluntary <strong>E &rarr; F conversion</strong> to repeat internals.</div>`;
        }
      } else {
        minBox.innerHTML = "";
      }
    }

    const errEl = document.getElementById("az-rp-error-box");
    if (errEl) {
      const parts = [];
      if (res.errors.length) parts.push(`<div class="tool-output bad" style="margin-top:10px"><strong>Input Issues:</strong><br/>${res.errors.map(esc).join("<br/>")}</div>`);
      else if (res.status === "fail" && res.warnings.length) parts.push(`<div class="az-warn-note">${res.warnings.map((w) => `<svg class="ico ico-circle-info" aria-hidden="true"><use href="#ico-circle-info"></use></svg> ${esc(w)}`).join("<br/>")}</div>`);
      errEl.innerHTML = parts.join("");
    }

    const checksEl = document.getElementById("az-rp-checks-box");
    if (checksEl) {
      const rowsToShow = res.status === "pass"
        ? checks.filter((ch) => ch.pass === true)
        : checks;
      checksEl.innerHTML = rowsToShow
        .map((ch) => {
          const cls = ch.pass === true ? "pass" : ch.pass === false ? "fail" : "pend";
          const icon = ch.pass === true ? "check-circle" : ch.pass === false ? "times-circle" : "clock";
          const pill = ch.pass === true ? "PASS" : ch.pass === false ? "FAIL" : "PENDING";
          return `<div class="check-row az-check-row ${cls}">
            <div class="az-check-body"><svg class="ico" aria-hidden="true"><use href="#ico-${icon}"></use></svg><span><strong>${esc(ch.label)}:</strong> ${esc(ch.detail)}</span></div>
            <span class="az-check-pill ${cls}">${pill}</span>
          </div>`;
        })
        .join("");
    }

    const barsEl = document.getElementById("az-rp-contrib-bars");
    if (barsEl) {
      const hasScored = res.rows.some((r) => r.effectiveWeight !== null);
      barsEl.innerHTML = hasScored
        ? res.rows
            .filter((r) => r.maxWeight > 0)
            .map((r) => {
              const pct = r.effectiveWeight !== null ? Math.min(100, (r.effectiveWeight / r.maxWeight) * 100) : 0;
              const fillCls = r.source === "actual" ? "ok" : r.source === "estimated" ? "est" : "pend";
              return `<div class="az-bar-item"><div class="az-bar-meta"><span>${esc(A.getReappearShortLabel(r.type, rpMode))}</span><span class="mono">${r.effectiveWeight !== null ? fmt(r.effectiveWeight) : "--"} / ${fmt(r.maxWeight)}</span></div><div class="az-bar-track"><div class="az-bar-fill ${fillCls}" style="width:${pct.toFixed(1)}%"></div></div></div>`;
            })
            .join("")
        : "";
    }
  }

  // ==================== TAB 4: IMPORT (PDF / IMAGE / TEXT) ====================
  let importAbort = null;

  function setImportStatus(msg, kind = "info", opts = {}) {
    const el = document.getElementById("az-import-status");
    if (!el) return;
    el.className = `az-import-status ${kind}`;
    const icon =
      kind === "ok"
        ? "circle-check"
        : kind === "err"
          ? "triangle-exclamation"
          : kind === "loading"
            ? "spinner"
            : "circle-info";
    const spinCls = kind === "loading" ? " ico-spin" : "";
    const progressHtml =
      kind === "loading" && Number.isFinite(opts.progress)
        ? `<div class="az-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(opts.progress)}"><div class="az-progress-fill" style="width:${Math.max(4, Math.min(100, Math.round(opts.progress)))}%"></div></div>`
        : "";
    const actionHtml = opts.cancellable
      ? `<button type="button" class="btn btn-xs btn-ghost" id="az-cancel-import-btn">Cancel</button>`
      : opts.retryPaste
        ? `<button type="button" class="btn btn-xs btn-ghost" id="az-focus-paste-btn">Paste text instead</button>`
        : "";
    el.innerHTML = `<div style="flex:1;min-width:180px">
      <div class="az-status-msg"><svg class="ico ico-${icon}${spinCls}" aria-hidden="true"><use href="#ico-${icon}"></use></svg><span>${msg}</span></div>
      ${progressHtml}
    </div>${actionHtml}`;
    el.classList.remove("hidden");

    if (opts.cancellable) {
      el.querySelector("#az-cancel-import-btn")?.addEventListener("click", () => {
        importAbort?.abort();
      });
    }
    if (opts.retryPaste) {
      el.querySelector("#az-focus-paste-btn")?.addEventListener("click", () => {
        document.getElementById("az-paste-textarea")?.focus();
      });
    }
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
            <svg class="ico ico-check" aria-hidden="true"><use href="#ico-check"></use></svg> Add ${verifyQueue.length} subject${verifyQueue.length > 1 ? "s" : ""}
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
        `Could not detect LPU mark tables from ${esc(sourceLabel)}. Copy text from <code>UMS &rarr; Marks Details</code> or add components manually.`,
        "err",
        { retryPaste: true }
      );
      return;
    }
    verifyQueue = parsed;
    setImportStatus(
      `Detected <strong>${parsed.length}</strong> unique subject${parsed.length > 1 ? "s" : ""} from ${esc(sourceLabel)}. Check highlighted cells before importing.`,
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
      const check = validateImportFile(file);
      if (!check.ok) {
        setImportStatus(esc(check.message), "err", { retryPaste: true });
        if (fileInput) fileInput.value = "";
        return;
      }

      importAbort?.abort();
      importAbort = new AbortController();
      const { signal } = importAbort;

      dropzone?.setAttribute("aria-busy", "true");
      dropzone?.classList.add("is-busy");
      setImportStatus(`Preparing ${esc(file.name)}...`, "loading", { progress: 4, cancellable: true });

      try {
        const onProgress = (msg, pct) => setImportStatus(esc(msg), "loading", { progress: pct, cancellable: true });
        const txt =
          check.kind === "pdf"
            ? await extractTextFromPdf(file, onProgress, signal)
            : await extractTextFromImage(file, onProgress, signal);
        if (!signal.aborted) processExtractedText(txt, file.name);
      } catch (err) {
        if (err?.name === "AbortError") {
          setImportStatus("Import cancelled. Upload another file or paste text below.", "info", { retryPaste: true });
        } else {
          setImportStatus(
            `${esc(err?.message || "Could not read file.")}`,
            "err",
            { retryPaste: true }
          );
        }
      } finally {
        dropzone?.removeAttribute("aria-busy");
        dropzone?.classList.remove("is-busy");
        importAbort = null;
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
        setImportStatus("Paste your LPU Marks Details text first.", "info");
        pasteArea?.focus();
        return;
      }
      setButtonBusy(pasteBtn, true, "Parsing...");
      requestAnimationFrame(() => {
        try {
          processExtractedText(txt, "pasted text");
        } finally {
          setButtonBusy(pasteBtn, false);
        }
      });
    });
    clearBtn?.addEventListener("click", () => {
      importAbort?.abort();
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

    const azTabs = [...document.querySelectorAll(".az-tab")];
    azTabs.forEach((btn, idx) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.azTab));
      btn.addEventListener("keydown", (e) => {
        let next = -1;
        if (e.key === "ArrowRight") next = (idx + 1) % azTabs.length;
        else if (e.key === "ArrowLeft") next = (idx - 1 + azTabs.length) % azTabs.length;
        else if (e.key === "Home") next = 0;
        else if (e.key === "End") next = azTabs.length - 1;
        if (next >= 0) {
          e.preventDefault();
          switchTab(azTabs[next].dataset.azTab);
          azTabs[next].focus();
        }
      });
    });

    document.getElementById("az-jump-import-btn")?.addEventListener("click", () => switchTab("import"));

    document.getElementById("az-add-subject-btn")?.addEventListener("click", () => {
      const sub = createDefaultSubject();
      state.subjects.push(sub);
      state.activeId = sub.id;
      saveState();
      renderSubjectBar();
      switchTab("regular");
    });

    bindImportHandlers();
    ensureActiveSubject();
    renderSubjectBar();
    renderActiveTab();
  }

  window.refreshLPUAnalyzer = function () {
    renderSubjectBar();
    renderActiveTab();
  };

  window.restoreLPUAnalyzerState = function (next) {
    const src = next && typeof next === "object" ? next : loadState();
    state.subjects = Array.isArray(src.subjects) ? src.subjects : [];
    state.activeId = src.activeId || (state.subjects[0] ? state.subjects[0].id : null);
    state.targetScore = Number.isFinite(Number(src.targetScore)) ? Number(src.targetScore) : 40;
    rpConfig = src.rpConfig && typeof src.rpConfig === "object" ? src.rpConfig : {};
    rpMode = src.rpMode === "improvement" ? "improvement" : "reappear";
    ensureActiveSubject();
    saveState();
    renderSubjectBar();
    renderActiveTab();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}

initAnalyzerUI();
