document.addEventListener("DOMContentLoaded", () => {
  const STORAGE_KEY = "lpu-cgpa-calculator-v3";
  const THEME_KEY = "lpu-cgpa-theme";

  const semestersContainer = document.getElementById("semesters-container");
  const semesterTemplate = document.getElementById("semester-template");
  const quickTermTemplate = document.getElementById("quick-term-template");
  const subjectRowTemplate = document.getElementById("subject-row-template");

  const finalCgpaEl = document.getElementById("final-cgpa");
  const finalPctEl = document.getElementById("final-pct");
  const finalCreditsEl = document.getElementById("final-credits");
  const projectedEl = document.getElementById("projected-cgpa-row");
  const projectedValueEl = document.getElementById("projected-cgpa");

  const liveCgpaEl = document.getElementById("live-cgpa");
  const liveTgpaEl = document.getElementById("live-tgpa");
  const livePctEl = document.getElementById("live-pct");
  const mobCgpaEl = document.getElementById("mob-cgpa");
  const mobTgpaEl = document.getElementById("mob-tgpa");
  const mobPctEl = document.getElementById("mob-pct");

  const gaugeArc = document.getElementById("gauge-arc");
  const meterFill = document.getElementById("cgpa-meter-fill");
  const statusPill = document.getElementById("standing-pill");
  const toastEl = document.getElementById("toast");
  const toastMsgEl = document.getElementById("toast-msg");

  const CIRCUMFERENCE = 2 * Math.PI * 58;
  if (gaugeArc) {
    gaugeArc.style.strokeDasharray = `${CIRCUMFERENCE}`;
    gaugeArc.style.strokeDashoffset = `${CIRCUMFERENCE}`;
  }

  let undoCallback = null;
  let toastTimer = null;
  let latestTotals = { cgpa: 0, credits: 0, points: 0, tgpa: 0, hasData: false };

  const GRADE_LABELS = {
    10: "O (10)",
    9: "A+ (9)",
    8: "A (8)",
    7: "B+ (7)",
    6: "B (6)",
    5: "C (5)",
    4: "D (4)",
    0: "E (0)",
  };

  function getPointsFromMarks(marks) {
    if (marks >= 90) return 10;
    if (marks >= 80) return 9;
    if (marks >= 70) return 8;
    if (marks >= 60) return 7;
    if (marks >= 50) return 6;
    if (marks >= 45) return 5;
    if (marks >= 40) return 4;
    return 0;
  }

  function validNumber(input, min, max, label) {
    if (input.value.trim() === "") {
      input.setCustomValidity("");
      input.removeAttribute("aria-invalid");
      return null;
    }
    const value = Number(input.value);
    if (!Number.isFinite(value) || value < min || value > max) {
      input.setCustomValidity(`${label} must be between ${min} and ${max}.`);
      input.setAttribute("aria-invalid", "true");
      return null;
    }
    input.setCustomValidity("");
    input.removeAttribute("aria-invalid");
    return value;
  }

  function showToast(message, onUndo = null) {
    toastMsgEl.textContent = message;
    undoCallback = onUndo;
    const undoBtn = document.getElementById("undo-btn");
    undoBtn.classList.toggle("hidden", !onUndo);
    toastEl.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add("hidden");
      undoCallback = null;
    }, 4500);
  }

  document.getElementById("undo-btn").addEventListener("click", () => {
    if (undoCallback) {
      undoCallback();
      undoCallback = null;
    }
    toastEl.classList.add("hidden");
  });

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
    } catch (error) {
      console.warn("Unable to save calculator data.", error);
    }
  }

  function renumberSemesters() {
    semestersContainer.querySelectorAll(".semester-card").forEach((card, index) => {
      card.querySelector(".semester-number").textContent = index + 1;
    });
  }

  function wireCollapseAndDelete(card) {
    card.querySelector(".term-title-btn").addEventListener("click", () => {
      card.classList.toggle("is-collapsed");
      saveData();
    });
    card.querySelector(".delete-semester").addEventListener("click", () => {
      const snapshot = serializeData();
      card.remove();
      renumberSemesters();
      updateOverallResults();
      saveData();
      showToast("Term removed.", () => {
        restoreFromData(snapshot);
        saveData();
      });
    });
  }

  function addQuickTerm(saved = null) {
    const clone = quickTermTemplate.content.cloneNode(true);
    const card = clone.querySelector(".semester-card");
    card.dataset.mode = "quick";
    if (saved?.collapsed) card.classList.add("is-collapsed");

    const tgpaInput = card.querySelector(".quick-tgpa");
    const creditsInput = card.querySelector(".quick-credits");
    if (saved) {
      tgpaInput.value = saved.tgpa ?? "";
      creditsInput.value = saved.credits ?? "";
    }

    const recalc = () => {
      const tgpa = validNumber(tgpaInput, 0, 10, "TGPA");
      const credits = validNumber(creditsInput, 1, 60, "Credits");
      const invalid =
        (tgpaInput.value.trim() !== "" && tgpa === null) ||
        (creditsInput.value.trim() !== "" && credits === null);
      const valid = !invalid && tgpa !== null && credits !== null;
      card.dataset.credits = valid ? String(credits) : "0";
      card.dataset.points = valid ? String(tgpa * credits) : "0";
      card.dataset.projectedPoints = valid ? String(tgpa * credits) : "0";
      card.dataset.invalid = invalid ? "true" : "false";
      card.querySelector(".sgpa-value").textContent = valid ? tgpa.toFixed(2) : "--";
      card.querySelector(".term-meta").textContent = valid ? `${credits} cr` : "";
      updateOverallResults();
      saveData();
    };

    tgpaInput.addEventListener("input", recalc);
    creditsInput.addEventListener("input", recalc);
    wireCollapseAndDelete(card);
    semestersContainer.appendChild(card);
    renumberSemesters();
    recalc();
    return card;
  }

  function addSemester(subjects = null, collapsed = false) {
    const clone = semesterTemplate.content.cloneNode(true);
    const semesterEl = clone.querySelector(".semester-card");
    semesterEl.dataset.mode = "detailed";
    if (collapsed) semesterEl.classList.add("is-collapsed");

    const subjectsList = semesterEl.querySelector(".subjects-list");
    semesterEl.querySelector(".add-subject-btn").addEventListener("click", () => {
      const row = addSubject(subjectsList, semesterEl);
      row.querySelector(".subject-name").focus();
    });

    wireCollapseAndDelete(semesterEl);
    semestersContainer.appendChild(semesterEl);
    renumberSemesters();

    if (subjects && subjects.length) {
      subjects.forEach((subject) => addSubject(subjectsList, semesterEl, subject));
    } else if (!subjects) {
      addSubject(subjectsList, semesterEl);
    }
    calculateSemester(semesterEl, false);
    return semesterEl;
  }

  function addSubject(listEl, semesterEl, saved = null) {
    const clone = subjectRowTemplate.content.cloneNode(true);
    const row = clone.querySelector(".subject-row");
    const currentCount = listEl.querySelectorAll(".subject-row").length + 1;
    const nameInput = row.querySelector(".subject-name");
    const creditInput = row.querySelector(".credit-input");
    const marksInput = row.querySelector(".marks-input");
    const gradeSelect = row.querySelector(".grade-select");
    const typeSelector = row.querySelector(".input-type-selector");

    nameInput.value = saved?.name || `Subject ${currentCount}`;
    if (saved) {
      creditInput.value = saved.credits ?? "";
      typeSelector.value = saved.type || "marks";
      marksInput.value = saved.marks ?? "";
      gradeSelect.value = saved.grade ?? "10";
    }

    function syncInputMode() {
      const isGrade = typeSelector.value === "grade";
      marksInput.classList.toggle("hidden", isGrade);
      gradeSelect.classList.toggle("hidden", !isGrade);
    }
    syncInputMode();

    typeSelector.addEventListener("change", () => {
      syncInputMode();
      calculateSemester(semesterEl);
      saveData();
    });

    [creditInput, marksInput, gradeSelect, nameInput].forEach((input) => {
      const handle = () => {
        if (input === creditInput) validNumber(input, 1, 10, "Credits");
        if (input === marksInput) validNumber(input, 0, 100, "Marks");
        calculateSemester(semesterEl);
        saveData();
      };
      input.addEventListener("input", handle);
      input.addEventListener("change", handle);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && (input === marksInput || input === creditInput)) {
          e.preventDefault();
          const nextRow = addSubject(listEl, semesterEl);
          nextRow.querySelector(".subject-name").focus();
        }
      });
    });

    row.querySelector(".delete-subject").addEventListener("click", () => {
      const snapshot = serializeData();
      row.remove();
      calculateSemester(semesterEl);
      saveData();
      showToast("Subject removed.", () => {
        restoreFromData(snapshot);
        saveData();
      });
    });

    listEl.appendChild(row);
    return row;
  }

  function calculateSemester(semesterEl, shouldSave = true) {
    let totalCredits = 0;
    let totalPoints = 0;
    let projectedTotalPoints = 0;
    let hasInvalid = false;

    semesterEl.querySelectorAll(".subject-row").forEach((row) => {
      const creditInput = row.querySelector(".credit-input");
      const marksInput = row.querySelector(".marks-input");
      const credits = validNumber(creditInput, 1, 10, "Credits");
      const type = row.querySelector(".input-type-selector").value;
      let points = 0;
      let projectedPoints = 0;
      let isFail = false;
      let hasValue = false;

      if (type === "marks") {
        const marks = validNumber(marksInput, 0, 100, "Marks");
        hasValue = marks !== null;
        if (marksInput.value.trim() !== "" && marks === null) hasInvalid = true;
        if (hasValue) {
          points = getPointsFromMarks(marks);
          isFail = marks < 40;
          if (credits === 4) {
            if (marks < 40) projectedPoints = 0;
            else if (marks >= 87) projectedPoints = 10;
            else if (marks >= 77) projectedPoints = 9;
            else if (marks >= 67) projectedPoints = 8;
            else if (marks >= 57) projectedPoints = 7;
            else if (marks >= 47) projectedPoints = 6;
            else projectedPoints = 5;
          } else {
            projectedPoints = points;
          }
        }
      } else {
        points = Number(row.querySelector(".grade-select").value);
        projectedPoints = points;
        hasValue = true;
        isFail = points === 0;
      }

      if (creditInput.value.trim() !== "" && credits === null) hasInvalid = true;
      const failIndicator = row.querySelector(".fail-indicator");
      row.classList.toggle("is-fail", isFail && hasValue);
      if (failIndicator) failIndicator.textContent = isFail && hasValue ? "FAIL / REAPPEAR (E)" : "";

      if (credits !== null && hasValue) {
        totalCredits += credits;
        totalPoints += points * credits;
        projectedTotalPoints += projectedPoints * credits;
      }
    });

    const tgpa = totalCredits > 0 && !hasInvalid ? (totalPoints / totalCredits).toFixed(2) : "--";
    semesterEl.querySelector(".sgpa-value").textContent = tgpa;
    semesterEl.querySelector(".term-meta").textContent = totalCredits > 0 ? `${totalCredits} cr` : "";
    semesterEl.dataset.credits = String(totalCredits);
    semesterEl.dataset.points = String(totalPoints);
    semesterEl.dataset.projectedPoints = String(projectedTotalPoints);
    semesterEl.dataset.invalid = hasInvalid ? "true" : "false";
    updateOverallResults();
    if (shouldSave) saveData();
  }

  function syncDial(cgpaNum, valid) {
    const clamped = valid ? Math.min(10, Math.max(0, cgpaNum)) : 0;
    const ratio = clamped / 10;
    if (gaugeArc) {
      gaugeArc.style.strokeDashoffset = `${CIRCUMFERENCE * (1 - ratio)}`;
      if (!valid) gaugeArc.style.stroke = "var(--track)";
      else if (cgpaNum >= 8.5) gaugeArc.style.stroke = "#10b981";
      else if (cgpaNum >= 7.0) gaugeArc.style.stroke = "var(--accent)";
      else if (cgpaNum >= 5.0) gaugeArc.style.stroke = "#2563eb";
      else gaugeArc.style.stroke = "#be123c";
    }
    if (meterFill) meterFill.style.width = `${(ratio * 100).toFixed(1)}%`;
    if (statusPill) {
      statusPill.classList.remove("is-great", "is-good", "is-low");
      if (!valid) statusPill.textContent = "Awaiting marks";
      else if (cgpaNum >= 8.5) {
        statusPill.textContent = "Distinction";
        statusPill.classList.add("is-great");
      } else if (cgpaNum >= 7.0) {
        statusPill.textContent = "First Class";
        statusPill.classList.add("is-good");
      } else if (cgpaNum >= 5.0) {
        statusPill.textContent = "Good Standing";
      } else {
        statusPill.textContent = "Needs Focus";
        statusPill.classList.add("is-low");
      }
    }
  }

  function updateOverallResults() {
    let totalCredits = 0;
    let totalPoints = 0;
    let projectedPoints = 0;
    let currentTermCredits = 0;
    let currentTermPoints = 0;

    const cards = [...semestersContainer.querySelectorAll(".semester-card")];
    cards.forEach((card) => {
      if (card.dataset.invalid === "true") return;
      totalCredits += Number(card.dataset.credits || 0);
      totalPoints += Number(card.dataset.points || 0);
      projectedPoints += Number(card.dataset.projectedPoints || 0);
    });

    const current = cards[cards.length - 1];
    if (current && current.dataset.invalid !== "true") {
      currentTermCredits = Number(current.dataset.credits || 0);
      currentTermPoints = Number(current.dataset.points || 0);
    }

    const hasData = totalCredits > 0;
    const cgpaNum = hasData ? totalPoints / totalCredits : 0;
    const tgpaNum = currentTermCredits > 0 ? currentTermPoints / currentTermCredits : 0;
    const cgpaStr = hasData ? cgpaNum.toFixed(2) : "--";
    const tgpaStr = currentTermCredits > 0 ? tgpaNum.toFixed(2) : "--";
    // Official LPU conversion rule: Percentage = CGPA * 10
    const pctStr = hasData ? `${(cgpaNum * 10).toFixed(1)}%` : "--";

    latestTotals = { cgpa: cgpaNum, credits: totalCredits, points: totalPoints, tgpa: tgpaNum, hasData };

    finalCgpaEl.textContent = cgpaStr;
    finalPctEl.textContent = pctStr;
    finalCreditsEl.textContent = hasData ? String(totalCredits) : "--";
    liveCgpaEl.textContent = cgpaStr;
    liveTgpaEl.textContent = tgpaStr;
    livePctEl.textContent = pctStr;
    mobCgpaEl.textContent = cgpaStr;
    mobTgpaEl.textContent = tgpaStr;
    mobPctEl.textContent = pctStr;

    const projNum = hasData ? projectedPoints / totalCredits : 0;
    if (hasData && Math.abs(cgpaNum - projNum) > 0.009) {
      projectedEl.classList.remove("hidden");
      const delta = projNum - cgpaNum;
      projectedValueEl.textContent = `${projNum.toFixed(2)} (${delta >= 0 ? "+" : ""}${delta.toFixed(2)})`;
    } else {
      projectedEl.classList.add("hidden");
    }

    syncDial(cgpaNum, hasData);
    updateTargetPlanner();
    populateReappearSelect();
  }

  // Target CGPA Inverse Planner
  const targetInput = document.getElementById("target-cgpa-input");
  const remCreditsInput = document.getElementById("rem-credits-input");
  const targetOut = document.getElementById("target-output");

  function updateTargetPlanner() {
    const tgt = Number(targetInput.value);
    const rem = Number(remCreditsInput.value);
    if (!Number.isFinite(tgt) || tgt < 0 || tgt > 10 || !Number.isFinite(rem) || rem <= 0) {
      targetOut.className = "tool-output";
      targetOut.textContent = "Enter a target CGPA (0–10) and upcoming credits (> 0).";
      return;
    }
    const req = (tgt * (latestTotals.credits + rem) - latestTotals.points) / rem;
    const reqStr = req.toFixed(2);
    if (req > 10) {
      targetOut.className = "tool-output bad";
      targetOut.innerHTML = `Mathematically unreachable in <strong>${rem} credits</strong> — requires <strong>${reqStr} TGPA</strong> (above 10.0 cap). Try more credits or a lower target.`;
    } else if (req <= 0) {
      targetOut.className = "tool-output ok";
      targetOut.innerHTML = `Target already secured! Your current standing comfortably clears <strong>${tgt.toFixed(2)} CGPA</strong>.`;
    } else if (req >= 9) {
      targetOut.className = "tool-output";
      targetOut.innerHTML = `Stretch goal: aim for <strong>${reqStr} avg TGPA</strong> (mostly O / A+) over the next <strong>${rem} credits</strong> to reach <strong>${tgt.toFixed(2)}</strong>.`;
    } else {
      targetOut.className = "tool-output ok";
      targetOut.innerHTML = `Within reach! Score an average of <strong>${reqStr} TGPA</strong> across your next <strong>${rem} credits</strong> to hit <strong>${tgt.toFixed(2)} CGPA</strong>.`;
    }
  }

  targetInput.addEventListener("input", updateTargetPlanner);
  remCreditsInput.addEventListener("input", updateTargetPlanner);

  // Reappear / Grade-Boost Simulator
  const simSelect = document.getElementById("reappear-subject-select");
  const simGrade = document.getElementById("reappear-new-grade");
  const simOut = document.getElementById("reappear-output");

  function getDetailedSubjectsForSim() {
    const list = [];
    semestersContainer.querySelectorAll(".semester-card").forEach((card, tIdx) => {
      if (card.dataset.mode === "quick" || card.dataset.invalid === "true") return;
      card.querySelectorAll(".subject-row").forEach((row, sIdx) => {
        const credits = Number(row.querySelector(".credit-input").value);
        if (!credits || credits <= 0) return;
        const type = row.querySelector(".input-type-selector").value;
        let pts = 0;
        if (type === "marks") {
          const rawM = row.querySelector(".marks-input").value.trim();
          if (rawM === "") return;
          pts = getPointsFromMarks(Number(rawM));
        } else {
          pts = Number(row.querySelector(".grade-select").value);
        }
        const name = row.querySelector(".subject-name").value.trim() || `Subject ${sIdx + 1}`;
        list.push({
          key: `${tIdx}-${sIdx}`,
          label: `T${tIdx + 1} · ${name} (${credits}cr · ${GRADE_LABELS[pts] || pts})`,
          credits,
          pts,
        });
      });
    });
    return list;
  }

  function populateReappearSelect() {
    const prev = simSelect.value;
    const subjects = getDetailedSubjectsForSim();
    simSelect.innerHTML = "";
    if (!subjects.length) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "Add subject credits & marks first";
      simSelect.appendChild(opt);
    } else {
      subjects.forEach((s) => {
        const opt = document.createElement("option");
        opt.value = s.key;
        opt.dataset.cr = String(s.credits);
        opt.dataset.pts = String(s.pts);
        opt.textContent = s.label;
        simSelect.appendChild(opt);
      });
    }
    if (subjects.some((s) => s.key === prev)) simSelect.value = prev;
    updateReappearSim();
  }

  function updateReappearSim() {
    const opt = simSelect.options[simSelect.selectedIndex];
    if (!opt || !opt.value || !latestTotals.hasData) {
      simOut.className = "tool-output";
      simOut.textContent = "Enter at least one subject with credits & marks/grade to simulate grade improvement.";
      return;
    }
    const cr = Number(opt.dataset.cr);
    const oldPts = Number(opt.dataset.pts);
    const newPts = Number(simGrade.value);
    const newPoints = latestTotals.points + (newPts - oldPts) * cr;
    const newCgpa = newPoints / latestTotals.credits;
    const delta = newCgpa - latestTotals.cgpa;
    const sign = delta >= 0 ? "+" : "";
    simOut.className = delta > 0 ? "tool-output ok" : delta < 0 ? "tool-output bad" : "tool-output";
    simOut.innerHTML = `CGPA: <strong>${latestTotals.cgpa.toFixed(2)} → ${newCgpa.toFixed(2)}</strong> (${sign}${delta.toFixed(2)}) · Official %: <strong>${(newCgpa * 10).toFixed(1)}%</strong>`;
  }

  simSelect.addEventListener("change", updateReappearSim);
  simGrade.addEventListener("change", updateReappearSim);

  // 75% Attendance Safety Checker
  const attDone = document.getElementById("att-attended");
  const attTotal = document.getElementById("att-total");
  const attReq = document.getElementById("att-target");
  const attOut = document.getElementById("att-output");
  const attFill = document.getElementById("att-bar-fill");

  function updateAttendance() {
    const attended = Number(attDone.value);
    const total = Number(attTotal.value);
    const reqPct = Math.min(99, Math.max(50, Number(attReq.value) || 75)) / 100;

    if (!Number.isFinite(attended) || !Number.isFinite(total) || total <= 0 || attended < 0 || attended > total) {
      attOut.className = "tool-output";
      attOut.textContent = "Enter valid attended and total classes (attended ≤ total).";
      attFill.style.width = "0%";
      return;
    }

    const pct = (attended / total) * 100;
    attFill.style.width = `${Math.min(100, pct).toFixed(1)}%`;

    if (attended / total >= reqPct) {
      const canMiss = Math.floor(attended / reqPct - total);
      attFill.style.background = "var(--emerald)";
      attOut.className = "tool-output ok";
      attOut.innerHTML = `Current: <strong>${pct.toFixed(1)}%</strong> · Safe! You can miss <strong>${Math.max(0, canMiss)}</strong> more class(es) and stay at or above ${(reqPct * 100).toFixed(0)}%.`;
    } else {
      const need = Math.ceil((reqPct * total - attended) / (1 - reqPct));
      attFill.style.background = "var(--danger)";
      attOut.className = "tool-output bad";
      attOut.innerHTML = `Current: <strong>${pct.toFixed(1)}%</strong> · Below ${(reqPct * 100).toFixed(0)}%! Attend the next <strong>${Math.max(1, need)}</strong> class(es) consecutively to recover.`;
    }
  }

  [attDone, attTotal, attReq].forEach((el) => el.addEventListener("input", updateAttendance));

  // Restore / Load
  function restoreFromData(data) {
    semestersContainer.innerHTML = "";
    if (!Array.isArray(data) || !data.length) {
      addSemester();
      return;
    }
    data.forEach((term) => {
      if (term?.mode === "quick") addQuickTerm(term);
      else addSemester(Array.isArray(term?.subjects) ? term.subjects : [], Boolean(term?.collapsed));
    });
    renumberSemesters();
    updateOverallResults();
  }

  function loadData() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    } catch {
      saved = null;
    }
    restoreFromData(saved);
  }

  // Controls
  document.getElementById("add-semester-btn").addEventListener("click", () => {
    addSemester();
    saveData();
  });

  document.getElementById("add-quick-term-btn").addEventListener("click", () => {
    addQuickTerm();
    saveData();
  });

  document.getElementById("collapse-all-btn").addEventListener("click", () => {
    const cards = [...semestersContainer.querySelectorAll(".semester-card")];
    const anyOpen = cards.some((c) => !c.classList.contains("is-collapsed"));
    cards.forEach((c) => c.classList.toggle("is-collapsed", anyOpen));
    saveData();
  });

  document.getElementById("reset-btn").addEventListener("click", () => {
    if (!window.confirm("Reset all terms and subjects? This cannot be undone.")) return;
    const snapshot = serializeData();
    semestersContainer.innerHTML = "";
    addSemester();
    updateOverallResults();
    saveData();
    showToast("Calculator reset.", () => {
      restoreFromData(snapshot);
      saveData();
    });
  });

  document.getElementById("copy-summary-btn").addEventListener("click", () => {
    const cgpa = latestTotals.hasData ? latestTotals.cgpa.toFixed(2) : "0.00";
    const pct = latestTotals.hasData ? (latestTotals.cgpa * 10).toFixed(1) : "0.0";
    const summary = `LPU Academic Summary\nCGPA: ${cgpa} / 10.00\nOfficial % (×10): ${pct}%\nTotal Credits: ${latestTotals.credits}\nCalculated via lpu-cgpa-calculator-nu.vercel.app`;
    navigator.clipboard?.writeText(summary).catch(() => {});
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
  });

  document.getElementById("import-json-input").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (Array.isArray(parsed)) {
        restoreFromData(parsed);
        saveData();
        showToast("Backup restored!");
      }
    } catch {
      showToast("Invalid JSON backup file.");
    }
    e.target.value = "";
  });

  document.getElementById("print-btn").addEventListener("click", () => window.print());

  // Tabs
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      document.querySelectorAll(".tab-btn").forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle("active", isActive);
        b.setAttribute("aria-selected", String(isActive));
      });
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("hidden", p.id !== target));
      if (target === "tab-planner") {
        updateTargetPlanner();
        populateReappearSelect();
      } else if (target === "tab-attendance") {
        updateAttendance();
      }
    });
  });

  // Theme Toggle (Light default warm paper, Obsidian Dark for night prep)
  const themeBtn = document.getElementById("theme-toggle-btn");
  const applyTheme = (theme) => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(THEME_KEY, theme);
    themeBtn.innerHTML = theme === "dark" ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
    themeBtn.title = theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode";
  };
  applyTheme(localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light");
  themeBtn.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
  });

  // Scroll Progress + Card Spotlights
  const progressBar = document.getElementById("scroll-progress");
  const onScroll = () => {
    const total = document.documentElement.scrollHeight - window.innerHeight;
    progressBar.style.width = `${total > 0 ? Math.min(100, Math.max(0, (window.scrollY / total) * 100)) : 0}%`;
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  document.querySelectorAll("[data-spotlight]").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - rect.left}px`);
      card.style.setProperty("--my", `${e.clientY - rect.top}px`);
    });
  });

  loadData();
  updateAttendance();
});
