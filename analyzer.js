/*
 * LPU Academic Performance Analyzer — Calculation & Import Engine
 * Pure client-side, data-driven evaluation module (no subject-name hardcoding).
 * Distinguishes Raw Marks from Obtained Weightage and supports dynamic
 * Objective, Theory, Practical, and Mixed LPU assessment structures.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.LPUAnalyzer = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const ASSESSMENT_TYPES = {
    attendance: {
      key: "attendance",
      label: "Attendance Marks",
      short: "Attendance",
      category: "internal",
      examType: null,
      stage: null,
      defaultMaxMarks: 5,
      defaultMaxWeight: 5,
    },
    ca: {
      key: "ca",
      label: "Continuous Assessment",
      short: "CA",
      category: "internal",
      examType: null,
      stage: null,
      defaultMaxMarks: 100,
      defaultMaxWeight: 25,
    },
    assignment: {
      key: "assignment",
      label: "Assignment / Academic Task",
      short: "Assignment",
      category: "internal",
      examType: null,
      stage: null,
      defaultMaxMarks: 100,
      defaultMaxWeight: 10,
    },
    quiz: {
      key: "quiz",
      label: "Quiz / Class Test",
      short: "Quiz",
      category: "internal",
      examType: null,
      stage: null,
      defaultMaxMarks: 30,
      defaultMaxWeight: 10,
    },
    lab_eval: {
      key: "lab_eval",
      label: "Lab Assessment",
      short: "Lab Eval",
      category: "internal",
      examType: "practical",
      stage: null,
      defaultMaxMarks: 100,
      defaultMaxWeight: 20,
    },
    viva: {
      key: "viva",
      label: "Viva / Oral Exam",
      short: "Viva",
      category: "internal",
      examType: "practical",
      stage: null,
      defaultMaxMarks: 50,
      defaultMaxWeight: 10,
    },
    project: {
      key: "project",
      label: "Project / Dissertation",
      short: "Project",
      category: "internal",
      examType: null,
      stage: null,
      defaultMaxMarks: 100,
      defaultMaxWeight: 20,
    },
    obj_mte: {
      key: "obj_mte",
      label: "Objective Type Mid Term",
      short: "Obj MTE",
      category: "exam",
      examType: "objective",
      stage: "mid",
      defaultMaxMarks: 30,
      defaultMaxWeight: 20,
    },
    theory_mte: {
      key: "theory_mte",
      label: "Theory Mid Term",
      short: "Theory MTE",
      category: "exam",
      examType: "theory",
      stage: "mid",
      defaultMaxMarks: 40,
      defaultMaxWeight: 25,
    },
    prac_mte: {
      key: "prac_mte",
      label: "Practical Mid Term",
      short: "Prac MTE",
      category: "exam",
      examType: "practical",
      stage: "mid",
      defaultMaxMarks: 50,
      defaultMaxWeight: 20,
    },
    obj_ete: {
      key: "obj_ete",
      label: "Objective Type End Term",
      short: "Obj ETE",
      category: "exam",
      examType: "objective",
      stage: "end",
      defaultMaxMarks: 60,
      defaultMaxWeight: 35,
    },
    theory_ete: {
      key: "theory_ete",
      label: "Theory End Term",
      short: "Theory ETE",
      category: "exam",
      examType: "theory",
      stage: "end",
      defaultMaxMarks: 40,
      defaultMaxWeight: 35,
    },
    prac_ete: {
      key: "prac_ete",
      label: "Practical End Term",
      short: "Prac ETP",
      category: "exam",
      examType: "practical",
      stage: "end",
      defaultMaxMarks: 100,
      defaultMaxWeight: 50,
    },
    other: {
      key: "other",
      label: "Other Component",
      short: "Other",
      category: "internal",
      examType: null,
      stage: null,
      defaultMaxMarks: 100,
      defaultMaxWeight: 10,
    },
  };

  // Structural-only blank templates (NO pre-filled student marks!)
  const BLANK_TEMPLATES = {
    objective_full: {
      label: "Objective (Mid + End Term)",
      description: "Attendance, CA, Objective MTE & Objective ETE",
      components: [
        { type: "attendance", label: "Attendance Marks", maxMarks: "5", maxWeight: "5" },
        { type: "ca", label: "Continuous Assessment", maxMarks: "100", maxWeight: "" },
        { type: "obj_mte", label: "Objective Type Mid Term", maxMarks: "30", maxWeight: "20" },
        { type: "obj_ete", label: "Objective Type End Term", maxMarks: "60", maxWeight: "" },
      ],
    },
    objective_end: {
      label: "Objective (End Term Only)",
      description: "Attendance, CA & Objective ETE (no Mid Term)",
      components: [
        { type: "attendance", label: "Attendance Marks", maxMarks: "5", maxWeight: "" },
        { type: "ca", label: "Continuous Assessment", maxMarks: "100", maxWeight: "" },
        { type: "obj_ete", label: "Objective Type End Term", maxMarks: "60", maxWeight: "" },
      ],
    },
    theory_full: {
      label: "Theory (Mid + End Term)",
      description: "Attendance, CA, Theory MTE & Theory ETE",
      components: [
        { type: "attendance", label: "Attendance Marks", maxMarks: "5", maxWeight: "5" },
        { type: "ca", label: "Continuous Assessment", maxMarks: "100", maxWeight: "20" },
        { type: "theory_mte", label: "Theory Mid Term", maxMarks: "40", maxWeight: "25" },
        { type: "theory_ete", label: "Theory End Term", maxMarks: "70", maxWeight: "50" },
      ],
    },
    practical_only: {
      label: "Practical-Only (ETP)",
      description: "Attendance, CA & Practical End Term (ETP)",
      components: [
        { type: "attendance", label: "Attendance Marks", maxMarks: "5", maxWeight: "5" },
        { type: "ca", label: "Continuous Assessment", maxMarks: "100", maxWeight: "45" },
        { type: "prac_ete", label: "Practical End Term", maxMarks: "100", maxWeight: "50" },
      ],
    },
    mixed_obj_theory: {
      label: "Mixed (Objective + Theory)",
      description: "Attendance, CA, Obj MTE, Obj ETE & Theory ETE",
      components: [
        { type: "attendance", label: "Attendance Marks", maxMarks: "5", maxWeight: "5" },
        { type: "ca", label: "Continuous Assessment", maxMarks: "100", maxWeight: "25" },
        { type: "obj_mte", label: "Objective Type Mid Term", maxMarks: "30", maxWeight: "20" },
        { type: "obj_ete", label: "Objective Type End Term", maxMarks: "30", maxWeight: "15" },
        { type: "theory_ete", label: "Theory End Term", maxMarks: "40", maxWeight: "35" },
      ],
    },
    mixed_theory_prac: {
      label: "Mixed (Theory + Practical)",
      description: "Attendance, CA, Theory MTE/ETE & Practical ETP",
      components: [
        { type: "attendance", label: "Attendance Marks", maxMarks: "5", maxWeight: "5" },
        { type: "ca", label: "Continuous Assessment", maxMarks: "100", maxWeight: "25" },
        { type: "theory_mte", label: "Theory Mid Term", maxMarks: "40", maxWeight: "15" },
        { type: "theory_ete", label: "Theory End Term", maxMarks: "70", maxWeight: "30" },
        { type: "prac_ete", label: "Practical End Term", maxMarks: "100", maxWeight: "25" },
      ],
    },
  };

  function toNumOrNull(val) {
    if (val === undefined || val === null) return null;
    const s = String(val).trim();
    if (s === "") return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  }

  function makeId(prefix) {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function estimateGradeFromPct(pct, passed) {
    if (!passed) return { grade: "E", points: 0, label: "Reappear (E)" };
    if (pct >= 90) return { grade: "O", points: 10, label: "Outstanding" };
    if (pct >= 80) return { grade: "A+", points: 9, label: "Excellent" };
    if (pct >= 70) return { grade: "A", points: 8, label: "Very Good" };
    if (pct >= 60) return { grade: "B+", points: 7, label: "Good" };
    if (pct >= 50) return { grade: "B", points: 6, label: "Above Average" };
    if (pct >= 45) return { grade: "C", points: 5, label: "Average" };
    if (pct >= 40) return { grade: "D", points: 4, label: "Marginal (Pass)" };
    return { grade: "E", points: 0, label: "Reappear (E)" };
  }

  function getTypeMeta(type) {
    return ASSESSMENT_TYPES[type] || ASSESSMENT_TYPES.other;
  }

  function isExamComponent(comp) {
    if (comp.categoryOverride === "exam") return true;
    if (comp.categoryOverride === "internal") return false;
    return getTypeMeta(comp.type).category === "exam";
  }

  // Data-driven assessment pattern recognition (never hardcoded by subject name)
  function detectAssessmentPattern(components) {
    const list = Array.isArray(components) ? components : [];
    const flags = {
      hasAttendance: false,
      hasCA: false,
      hasObjective: false,
      hasTheory: false,
      hasPractical: false,
      hasMidTerm: false,
      hasEndTerm: false,
      hasLab: false,
      hasProject: false,
      hasOther: false,
      examTypes: [],
    };

    for (const c of list) {
      const meta = getTypeMeta(c.type);
      if (c.type === "attendance") flags.hasAttendance = true;
      else if (c.type === "ca" || c.type === "assignment" || c.type === "quiz") flags.hasCA = true;
      else if (c.type === "lab_eval" || c.type === "viva") flags.hasLab = true;
      else if (c.type === "project") flags.hasProject = true;
      else if (c.type === "other") flags.hasOther = true;

      if (meta.examType === "objective" && meta.category === "exam") flags.hasObjective = true;
      if (meta.examType === "theory" && meta.category === "exam") flags.hasTheory = true;
      if (meta.examType === "practical" && meta.category === "exam") flags.hasPractical = true;
      if (meta.stage === "mid") flags.hasMidTerm = true;
      if (meta.stage === "end") flags.hasEndTerm = true;
    }

    if (flags.hasObjective) flags.examTypes.push("Objective");
    if (flags.hasTheory) flags.examTypes.push("Theory");
    if (flags.hasPractical) flags.examTypes.push("Practical");

    let key = "custom";
    let label = "Custom Assessment";
    let shortBadge = "Custom";
    let summary = "Flexible assessment structure based on added components.";

    if (flags.examTypes.length >= 2) {
      key = "mixed";
      label = `Mixed: ${flags.examTypes.join(" + ")}`;
      shortBadge = flags.examTypes.join(" + ");
      summary = `Combines ${flags.examTypes.join(" and ")} exam components. Separate passing checks apply where applicable.`;
    } else if (flags.hasObjective) {
      key = flags.hasMidTerm ? "objective_mid_end" : "objective_end";
      label = flags.hasMidTerm ? "Objective-Only (Mid + End Term)" : "Objective-Only (End Term Only)";
      shortBadge = flags.hasMidTerm ? "Objective MTE + ETE" : "Objective ETE";
      summary = flags.hasMidTerm
        ? "MCQ-based evaluation with both mid-term and end-term objective exams."
        : "MCQ-based evaluation with end-term objective exam (no mid-term).";
    } else if (flags.hasTheory) {
      key = flags.hasMidTerm ? "theory_mid_end" : "theory_end";
      label = flags.hasMidTerm ? "Theory-Only (Mid + End Term)" : "Theory-Only (End Term Only)";
      shortBadge = flags.hasMidTerm ? "Theory MTE + ETE" : "Theory ETE";
      summary = flags.hasMidTerm
        ? "Theory-based evaluation with mid-term and end-term exams."
        : "Theory-based evaluation with end-term exam (no mid-term).";
    } else if (flags.hasPractical) {
      key = flags.hasMidTerm ? "practical_mid_end" : "practical_end";
      label = flags.hasMidTerm ? "Practical-Only (Mid + End Term)" : "Practical-Only (ETP)";
      shortBadge = flags.hasMidTerm ? "Practical MTE + ETP" : "Practical ETP";
      summary = "Practical/lab-based evaluation with end-term practical (ETP) threshold.";
    } else if (flags.hasProject) {
      key = "project";
      label = "Project / Continuous Evaluation";
      shortBadge = "Project";
      summary = "Project or continuous-only evaluation without standard ETE/ETP exams.";
    } else if (list.length === 0) {
      key = "empty";
      label = "No Components Added";
      shortBadge = "Empty";
      summary = "Add assessment components or import your LPU dashboard to detect the pattern.";
    }

    return { ...flags, key, label, shortBadge, summary };
  }

  /**
   * Analyze a single subject with dynamic assessment components.
   * NEVER adds raw marks across different components.
   * Prefers actual obtained weightage whenever provided; otherwise estimates
   * proportionally from (obtMarks / maxMarks) * maxWeight and labels it clearly.
   */
  function analyzeSubject(subject) {
    const rawList = Array.isArray(subject?.components) ? subject.components : [];
    const pattern = detectAssessmentPattern(rawList);
    const errors = [];
    const warnings = [];
    const rows = [];

    let totalMaxWeight = 0;
    let totalActualWeight = 0;
    let totalEstimatedWeight = 0;
    let totalEffectiveWeight = 0;
    let evaluatedMaxWeight = 0;
    let remainingWeight = 0;
    let actualCount = 0;
    let estimatedCount = 0;
    let pendingCount = 0;
    let hasInvalid = false;

    for (const c of rawList) {
      const meta = getTypeMeta(c.type);
      const label = String(c.label || meta.label).trim() || meta.label;
      const obtMarks = toNumOrNull(c.obtMarks);
      const maxMarks = toNumOrNull(c.maxMarks);
      const obtWeight = toNumOrNull(c.obtWeight);
      const maxWeight = toNumOrNull(c.maxWeight);

      const rowErrors = [];
      if (Number.isNaN(obtMarks) || (obtMarks !== null && obtMarks < 0)) rowErrors.push("Obtained marks must be ≥ 0.");
      if (Number.isNaN(maxMarks) || (maxMarks !== null && maxMarks <= 0)) rowErrors.push("Max marks must be > 0.");
      if (obtMarks !== null && maxMarks !== null && maxMarks > 0 && obtMarks > maxMarks) {
        rowErrors.push(`Obtained marks (${obtMarks}) exceed max marks (${maxMarks}).`);
      }
      if (Number.isNaN(obtWeight) || (obtWeight !== null && obtWeight < 0)) rowErrors.push("Obtained weightage must be ≥ 0.");
      if (Number.isNaN(maxWeight) || (maxWeight !== null && maxWeight <= 0)) rowErrors.push("Max weightage must be > 0.");
      if (obtWeight !== null && maxWeight !== null && maxWeight > 0 && obtWeight > maxWeight) {
        rowErrors.push(`Obtained weightage (${obtWeight}) exceeds max weightage (${maxWeight}).`);
      }

      if (rowErrors.length) {
        hasInvalid = true;
        errors.push(`${label}: ${rowErrors.join(" ")}`);
      }

      const validMaxW = maxWeight !== null && !Number.isNaN(maxWeight) && maxWeight > 0 ? maxWeight : null;
      const validMaxM = maxMarks !== null && !Number.isNaN(maxMarks) && maxMarks > 0 ? maxMarks : null;
      const validObtM = obtMarks !== null && !Number.isNaN(obtMarks) && obtMarks >= 0 ? obtMarks : null;
      const validObtW = obtWeight !== null && !Number.isNaN(obtWeight) && obtWeight >= 0 ? obtWeight : null;

      if (validMaxW !== null) totalMaxWeight += validMaxW;

      const rawPct = validObtM !== null && validMaxM !== null ? (validObtM / validMaxM) * 100 : null;
      let effectiveWeight = null;
      let proportionalWeight = null;
      let ceilEstimate = null;
      let source = "pending";

      if (validObtM !== null && validMaxM !== null && validMaxW !== null) {
        proportionalWeight = (validObtM / validMaxM) * validMaxW;
        ceilEstimate = Math.min(validMaxW, Math.ceil(proportionalWeight - 1e-9));
      }

      if (validObtW !== null && rowErrors.length === 0) {
        effectiveWeight = validObtW;
        source = "actual";
        actualCount += 1;
        totalActualWeight += validObtW;
        totalEffectiveWeight += validObtW;
        if (validMaxW !== null) evaluatedMaxWeight += validMaxW;
      } else if (proportionalWeight !== null && rowErrors.length === 0) {
        effectiveWeight = proportionalWeight;
        source = "estimated";
        estimatedCount += 1;
        totalEstimatedWeight += proportionalWeight;
        totalEffectiveWeight += proportionalWeight;
        if (validMaxW !== null) evaluatedMaxWeight += validMaxW;
      } else {
        pendingCount += 1;
        if (validMaxW !== null) remainingWeight += validMaxW;
      }

      rows.push({
        id: c.id || makeId("c"),
        type: c.type,
        label,
        short: meta.short,
        category: isExamComponent(c) ? "exam" : "internal",
        examType: meta.examType,
        stage: meta.stage,
        obtMarks: validObtM,
        maxMarks: validMaxM,
        rawPct,
        obtWeight: validObtW,
        maxWeight: validMaxW,
        proportionalWeight,
        ceilEstimate,
        effectiveWeight,
        source,
        rowErrors,
        isPending: source === "pending",
      });
    }

    if (rawList.length > 0 && totalMaxWeight > 100.01) {
      hasInvalid = true;
      errors.push(`Total max weightage is ${round2(totalMaxWeight)}, which exceeds 100.`);
    } else if (rawList.length > 0 && Math.abs(totalMaxWeight - 100) > 0.01 && totalMaxWeight > 0) {
      warnings.push(`Max weightage currently sums to ${round2(totalMaxWeight)} instead of 100.`);
    }

    if (estimatedCount > 0) {
      warnings.push(
        `${estimatedCount} component${estimatedCount > 1 ? "s use" : " uses"} proportional estimated weightage because obtained weightage was left blank. LPU typically rounds individual weighted scores up.`
      );
    }

    const totalPossibleMax = totalMaxWeight > 0 ? totalMaxWeight : 100;
    const maxPossibleScore = totalEffectiveWeight + remainingWeight;
    const overallPct = totalMaxWeight > 0 ? (totalEffectiveWeight / totalMaxWeight) * 100 : null;
    const currentEvaluatedPct = evaluatedMaxWeight > 0 ? (totalEffectiveWeight / evaluatedMaxWeight) * 100 : null;

    // Group totals for clean breakdown
    const internalRows = rows.filter((r) => r.category === "internal");
    const examRows = rows.filter((r) => r.category === "exam");
    const internalObt = internalRows.reduce((s, r) => s + (r.effectiveWeight || 0), 0);
    const internalMax = internalRows.reduce((s, r) => s + (r.maxWeight || 0), 0);
    const examObt = examRows.reduce((s, r) => s + (r.effectiveWeight || 0), 0);
    const examMax = examRows.reduce((s, r) => s + (r.maxWeight || 0), 0);

    // Build passing criteria checks (Official LPU Ref. LPU/DOE/IC/220412/002)
    const checks = evaluatePassingChecks(rows, totalEffectiveWeight, remainingWeight, totalMaxWeight, maxPossibleScore);

    let status = "incomplete";
    let statusLabel = "Incomplete Marks";
    if (rawList.length === 0) {
      status = "empty";
      statusLabel = "No Components";
    } else if (hasInvalid) {
      status = "invalid";
      statusLabel = "Fix Input Errors";
    } else if (pendingCount === 0 && Math.abs(totalMaxWeight - 100) <= 0.01) {
      const allPassed = checks.every((ch) => ch.pass === true);
      status = allPassed ? "pass" : "fail";
      statusLabel = allPassed ? "PASS" : "REAPPEAR (E)";
    } else if (maxPossibleScore < 40 - 1e-9 && totalMaxWeight >= 99.9) {
      status = "fail";
      statusLabel = "Below 40 Unreachable";
    } else {
      const anyHardFail = checks.some((ch) => ch.pass === false && ch.hard === true);
      if (anyHardFail) {
        status = "fail";
        statusLabel = "Component Failed";
      } else {
        status = "in_progress";
        statusLabel = "In Progress";
      }
    }

    const gradeEstimate =
      status === "pass" && overallPct !== null
        ? estimateGradeFromPct(overallPct, true)
        : status === "fail"
          ? estimateGradeFromPct(overallPct || 0, false)
          : null;

    // Attach contribution share %
    rows.forEach((r) => {
      r.weightShare = totalMaxWeight > 0 && r.maxWeight !== null ? (r.maxWeight / totalMaxWeight) * 100 : null;
      r.obtainedShare = r.effectiveWeight !== null && totalEffectiveWeight > 0 ? (r.effectiveWeight / totalEffectiveWeight) * 100 : null;
    });

    return {
      code: String(subject?.code || "").trim().toUpperCase(),
      name: String(subject?.name || "").trim(),
      pattern,
      rows,
      hasInvalid,
      errors,
      warnings,
      counts: { total: rawList.length, actual: actualCount, estimated: estimatedCount, pending: pendingCount },
      totals: {
        maxWeight: totalMaxWeight,
        actualWeight: totalActualWeight,
        estimatedWeight: totalEstimatedWeight,
        effectiveWeight: totalEffectiveWeight,
        evaluatedMaxWeight,
        remainingWeight,
        maxPossibleScore,
        totalPossibleMax,
        internalObt,
        internalMax,
        examObt,
        examMax,
        overallPct,
        currentEvaluatedPct,
      },
      checks,
      status,
      statusLabel,
      gradeEstimate,
      isComplete: rawList.length > 0 && pendingCount === 0 && !hasInvalid,
    };
  }

  function sumRawAndWeighted(list) {
    let obtM = 0;
    let maxM = 0;
    let obtW = 0;
    let maxW = 0;
    let hasRaw = true;
    let evaluatedCount = 0;
    let pendingCount = 0;

    for (const r of list) {
      if (r.maxWeight !== null) maxW += r.maxWeight;
      if (r.isPending) {
        pendingCount += 1;
        hasRaw = false;
        continue;
      }
      evaluatedCount += 1;
      obtW += r.effectiveWeight || 0;
      if (r.obtMarks !== null && r.maxMarks !== null && r.maxMarks > 0) {
        obtM += r.obtMarks;
        maxM += r.maxMarks;
      } else {
        hasRaw = false;
      }
    }

    return {
      obtM,
      maxM,
      obtW,
      maxW,
      hasRaw: hasRaw && maxM > 0,
      rawPct: hasRaw && maxM > 0 ? (obtM / maxM) * 100 : null,
      weightedPct: maxW > 0 ? (obtW / maxW) * 100 : null,
      evaluatedCount,
      pendingCount,
    };
  }

  function evaluatePassingChecks(rows, totalEffectiveWeight, remainingWeight, totalMaxWeight, maxPossibleScore) {
    const checks = [];
    if (!rows.length) return checks;

    // 1. Non-practical exams (Objective + Theory)
    const nonPracEnd = rows.filter((r) => r.category === "exam" && r.stage === "end" && (r.examType === "objective" || r.examType === "theory"));
    const nonPracAll = rows.filter((r) => r.category === "exam" && (r.examType === "objective" || r.examType === "theory"));

    if (nonPracAll.length > 0) {
      const endStats = sumRawAndWeighted(nonPracEnd);
      const combStats = sumRawAndWeighted(nonPracAll);
      const hasMid = nonPracAll.some((r) => r.stage === "mid");

      if (nonPracEnd.length === 0 && combStats.pendingCount === 0) {
        // Mid-term only (no end-term row entered) — skip exam_30 so we don't emit a false "Pending 0" REAPPEAR verdict
      } else if (nonPracEnd.length > 0 && endStats.pendingCount === 0 && (!hasMid || combStats.pendingCount === 0)) {
        const endRawOk = endStats.rawPct !== null && endStats.rawPct + 1e-9 >= 30;
        const endWOk = endStats.weightedPct !== null && endStats.weightedPct + 1e-9 >= 30;
        const combRawOk = hasMid && combStats.rawPct !== null && combStats.rawPct + 1e-9 >= 30;
        const combWOk = hasMid && combStats.weightedPct !== null && combStats.weightedPct + 1e-9 >= 30;
        const pass = endRawOk || endWOk || combRawOk || combWOk;

        const parts = [];
        if (endStats.hasRaw) parts.push(`End Term raw ${endStats.obtM}/${endStats.maxM} (${endStats.rawPct.toFixed(1)}%)`);
        if (endStats.weightedPct !== null) parts.push(`End Term wt ${round2(endStats.obtW)}/${round2(endStats.maxW)} (${endStats.weightedPct.toFixed(1)}%)`);
        if (hasMid && combStats.hasRaw) parts.push(`Mid+End raw ${combStats.obtM}/${combStats.maxM} (${combStats.rawPct.toFixed(1)}%)`);
        if (hasMid && combStats.weightedPct !== null) parts.push(`Mid+End wt ${round2(combStats.obtW)}/${round2(combStats.maxW)} (${combStats.weightedPct.toFixed(1)}%)`);

        checks.push({
          key: "exam_30",
          label: hasMid ? "Exam Minimum (≥30% End Term OR Mid+End)" : "End Term Exam Minimum (≥30%)",
          pass,
          hard: true,
          ruleBasis: "official",
          detail: parts.join(" · "),
        });
      } else {
        checks.push({
          key: "exam_30",
          label: hasMid ? "Exam Minimum (≥30% End Term OR Mid+End)" : "End Term Exam Minimum (≥30%)",
          pass: null,
          hard: false,
          ruleBasis: "official",
          detail: `Pending ${nonPracAll.filter((r) => r.isPending).length} exam component(s) to verify the 30% rule.`,
        });
      }
    }

    // 2. Practical End Term (ETP) check (separate ≥30% threshold)
    const pracEnd = rows.filter((r) => r.type === "prac_ete");
    if (pracEnd.length > 0) {
      const pStats = sumRawAndWeighted(pracEnd);
      if (pStats.pendingCount === 0) {
        const pRawOk = pStats.rawPct !== null && pStats.rawPct + 1e-9 >= 30;
        const pWOk = pStats.weightedPct !== null && pStats.weightedPct + 1e-9 >= 30;
        const pass = pRawOk || pWOk;
        const parts = [];
        if (pStats.hasRaw) parts.push(`ETP raw ${pStats.obtM}/${pStats.maxM} (${pStats.rawPct.toFixed(1)}%)`);
        if (pStats.weightedPct !== null) parts.push(`wt ${round2(pStats.obtW)}/${round2(pStats.maxW)} (${pStats.weightedPct.toFixed(1)}%)`);
        checks.push({
          key: "prac_30",
          label: "Practical End Term Minimum (≥30%)",
          pass,
          hard: true,
          ruleBasis: "official",
          detail: parts.join(" · "),
        });
      } else {
        checks.push({
          key: "prac_30",
          label: "Practical End Term Minimum (≥30%)",
          pass: null,
          hard: false,
          ruleBasis: "official",
          detail: "Enter Practical End Term (ETP) marks to verify the 30% minimum.",
        });
      }
    }

    // 3. Overall Aggregate (≥40 out of 100)
    const threshold = totalMaxWeight > 0 ? totalMaxWeight * 0.4 : 40;
    if (remainingWeight === 0 && totalMaxWeight > 0) {
      const pass = totalEffectiveWeight + 1e-9 >= threshold;
      checks.push({
        key: "overall_40",
        label: `Overall Weighted Minimum (≥${round2(threshold)} / ${round2(totalMaxWeight)})`,
        pass,
        hard: true,
        ruleBasis: "official",
        detail: `${round2(totalEffectiveWeight)} / ${round2(totalMaxWeight)} (${((totalEffectiveWeight / totalMaxWeight) * 100).toFixed(1)}%).`,
      });
    } else if (totalMaxWeight > 0) {
      const achievable = maxPossibleScore + 1e-9 >= threshold;
      checks.push({
        key: "overall_40",
        label: `Overall Weighted Minimum (≥${round2(threshold)} / ${round2(totalMaxWeight)})`,
        pass: achievable ? null : false,
        hard: !achievable,
        ruleBasis: "official",
        detail: achievable
          ? `Current: ${round2(totalEffectiveWeight)} · Need ${round2(Math.max(0, threshold - totalEffectiveWeight))} more from ${round2(remainingWeight)} remaining.`
          : `Max possible is ${round2(maxPossibleScore)} / ${round2(totalMaxWeight)} (below ${round2(threshold)}).`,
      });
    }

    return checks;
  }

  /**
   * Compute minimum marks required in remaining (pending) components to hit targetScore.
   * When targetScore == 40, also accounts for the 30% exam threshold!
   */
  function computeTargetRequirement(analysis, targetScore) {
    const target = Number(targetScore);
    const maxTotal = analysis.totals.maxWeight > 0 ? analysis.totals.maxWeight : 100;
    if (!Number.isFinite(target) || target < 0 || target > maxTotal) {
      return { valid: false, message: `Target must be between 0 and ${round2(maxTotal)}.` };
    }

    const current = analysis.totals.effectiveWeight;
    const remaining = analysis.totals.remainingWeight;
    const maxPossible = current + remaining;
    const needWeighted = Math.max(0, target - current);
    const alreadyMet = current + 1e-9 >= target;

    if (remaining <= 1e-9) {
      return {
        valid: true,
        target,
        current,
        remaining: 0,
        maxPossible,
        alreadyMet,
        achievable: alreadyMet,
        needWeighted: alreadyMet ? 0 : needWeighted,
        requiredPct: alreadyMet ? 0 : null,
        summary: alreadyMet
          ? `Target ${round2(target)} already achieved (${round2(current)} / ${round2(maxTotal)}).`
          : `All components evaluated. Final score (${round2(current)}) is ${round2(needWeighted)} short of ${round2(target)}.`,
      };
    }

    const requiredPct = (needWeighted / remaining) * 100;
    const achievable = needWeighted <= remaining + 1e-9;

    // Also compute per-remaining-component equivalent raw marks if assuming uniform %
    const perComponent = analysis.rows
      .filter((r) => r.isPending && r.maxWeight !== null)
      .map((r) => {
        const pct = achievable ? Math.max(0, Math.min(100, requiredPct)) : null;
        return {
          id: r.id,
          label: r.label,
          maxWeight: r.maxWeight,
          maxMarks: r.maxMarks,
          neededWeight: pct !== null ? (pct / 100) * r.maxWeight : null,
          neededRaw: pct !== null && r.maxMarks !== null ? (pct / 100) * r.maxMarks : null,
        };
      });

    return {
      valid: true,
      target,
      current,
      remaining,
      maxPossible,
      alreadyMet,
      achievable,
      needWeighted,
      requiredPct: achievable ? requiredPct : null,
      perComponent,
      summary: alreadyMet
        ? `Overall ${round2(target)} already secured from evaluated components (verify 30% exam rule separately).`
        : achievable
          ? `Need ${round2(needWeighted)} more weighted marks (${requiredPct.toFixed(1)}% across ${round2(remaining)} remaining weightage).`
          : `Target ${round2(target)} is unreachable. Maximum possible score is ${round2(maxPossible)} / ${round2(maxTotal)}.`,
    };
  }

  /**
   * Separate Reappear & Improvement calculator.
   * mode: "reappear" (E Grade official rules) | "improvement" (configurable estimate)
   * options.replacedIds: array of component IDs replaced in the exam
   * options.hypotheticalCombinedPct: optional 0-100 % applied across replaced components
   * options.componentOverrides: map of { [id]: { obtMarks, obtWeight } }
   */
  function analyzeReappearOrImprovement(subject, mode, options) {
    const baseline = analyzeSubject(subject);
    const opts = options || {};
    const isReappear = mode === "reappear";
    const ruleBasis = isReappear && !opts.customRetention
      ? "Official Rule (LPU/DOE/IC/220412/002)"
      : "Configurable Estimate — Verify on UMS / e-Connect";
    const ruleNote = isReappear
      ? (opts.customRetention
          ? "Custom component retention enabled. Note: Under standard E-grade reappear, CA & Attendance carry forward automatically; changing them applies only to F-grade re-registration or G-grade (100% ETE)."
          : "Under LPU E-grade reappear rules, CA & Attendance carry forward from the regular term, and the reappear exam combines the selected exam weightages (minimum 30% in reappear exam and 40 overall).")
      : "Improvement exam retention and replacement policies vary by programme/session circular on LPU e-Connect. Select which components are being replaced below to run a configurable estimate.";

    // Default replaced IDs:
    // Reappear E grade: non-practical exams (or practical ETP if practical-only)
    const defaultReplaced = baseline.rows
      .filter((r) => r.category === "exam")
      .map((r) => r.id);
    const replacedSet = new Set(Array.isArray(opts.replacedIds) ? opts.replacedIds : defaultReplaced);

    const retainedRows = baseline.rows.filter((r) => !replacedSet.has(r.id));
    const replacedRows = baseline.rows.filter((r) => replacedSet.has(r.id));

    const retainedWeight = retainedRows.reduce((s, r) => s + (r.effectiveWeight || 0), 0);
    const retainedMax = retainedRows.reduce((s, r) => s + (r.maxWeight || 0), 0);
    const examPoolMax = replacedRows.reduce((s, r) => s + (r.maxWeight || 0), 0);
    const totalMax = baseline.totals.maxWeight > 0 ? baseline.totals.maxWeight : 100;

    // Minimum required from replaced pool
    const minExam30 = examPoolMax * 0.3;
    const minForOverall40 = Math.max(0, totalMax * 0.4 - retainedWeight);
    const minRequiredWeighted = Math.max(minExam30, minForOverall40);
    const minRequiredPct = examPoolMax > 0 ? (minRequiredWeighted / examPoolMax) * 100 : null;
    const achievable = examPoolMax > 0 && minRequiredWeighted <= examPoolMax + 1e-9;

    // Compute hypothetical result if user supplied combined % OR per-component overrides
    const combPct = toNumOrNull(opts.hypotheticalCombinedPct);
    const ovMap = opts.componentOverrides || {};
    let hypExamWeight = 0;
    let hasHyp = false;
    const replacedBreakdown = replacedRows.map((r) => {
      const ov = ovMap[r.id];
      let newW = null;
      let newRaw = null;
      let newPct = null;

      if (ov && String(ov.obtWeight ?? "").trim() !== "" && Number.isFinite(Number(ov.obtWeight))) {
        newW = Math.min(r.maxWeight ?? 100, Math.max(0, Number(ov.obtWeight)));
        newPct = r.maxWeight ? (newW / r.maxWeight) * 100 : null;
        hasHyp = true;
      } else if (ov && String(ov.obtMarks ?? "").trim() !== "" && Number.isFinite(Number(ov.obtMarks)) && r.maxMarks) {
        newRaw = Math.min(r.maxMarks, Math.max(0, Number(ov.obtMarks)));
        newPct = (newRaw / r.maxMarks) * 100;
        newW = r.maxWeight ? (newPct / 100) * r.maxWeight : 0;
        hasHyp = true;
      } else if (combPct !== null && !Number.isNaN(combPct) && r.maxWeight) {
        const clamped = Math.min(100, Math.max(0, combPct));
        newPct = clamped;
        newW = (clamped / 100) * r.maxWeight;
        newRaw = r.maxMarks ? (clamped / 100) * r.maxMarks : null;
        hasHyp = true;
      }

      if (newW !== null) hypExamWeight += newW;
      return {
        id: r.id,
        label: r.label,
        maxWeight: r.maxWeight,
        maxMarks: r.maxMarks,
        prevWeight: r.effectiveWeight,
        newWeight: newW,
        newRaw,
        newPct,
      };
    });

    const hypTotal = hasHyp ? retainedWeight + hypExamWeight : null;
    const delta = hypTotal !== null ? hypTotal - baseline.totals.effectiveWeight : null;
    const hypExamPct = hasHyp && examPoolMax > 0 ? (hypExamWeight / examPoolMax) * 100 : null;
    const hypExamPass = hasHyp ? hypExamWeight + 1e-9 >= minExam30 : null;
    const hypOverallPass = hasHyp ? hypTotal + 1e-9 >= totalMax * 0.4 : null;
    const hypPassed = hasHyp ? Boolean(hypExamPass && hypOverallPass) : null;

    return {
      mode,
      ruleBasis,
      ruleNote,
      baseline,
      retainedRows,
      replacedRows,
      replacedBreakdown,
      retainedWeight,
      retainedMax,
      examPoolMax,
      totalMax,
      minExam30,
      minForOverall40,
      minRequiredWeighted,
      minRequiredPct,
      achievable,
      hasHypothetical: hasHyp,
      hypExamWeight: hasHyp ? hypExamWeight : null,
      hypExamPct,
      hypTotal,
      delta,
      hypExamPass,
      hypOverallPass,
      hypPassed,
      prevGrade: baseline.gradeEstimate,
      hypGrade: hasHyp ? estimateGradeFromPct((hypTotal / totalMax) * 100, hypPassed) : null,
    };
  }

  /**
   * Recognize LPU dashboard assessment row label → internal type key.
   */
  function matchAssessmentType(rawLabel) {
    const t = String(rawLabel || "").toLowerCase().replace(/\s+/g, " ").trim();
    if (!t) return null;
    if (/attendance/.test(t)) return "attendance";
    if (/continuous\s*assessment|\bca\b/.test(t)) return "ca";
    if (/objective.*end\s*term|end\s*term.*objective|\bobj.*ete\b/.test(t)) return "obj_ete";
    if (/objective.*mid\s*term|mid\s*term.*objective|\bobj.*mte\b/.test(t)) return "obj_mte";
    if (/theory.*end\s*term|end\s*term.*theory|\bsubjective.*end\s*term/.test(t)) return "theory_ete";
    if (/theory.*mid\s*term|mid\s*term.*theory|\bsubjective.*mid\s*term/.test(t)) return "theory_mte";
    if (/practical.*end\s*term|end\s*term.*practical|\betp\b/.test(t)) return "prac_ete";
    if (/practical.*mid\s*term|mid\s*term.*practical|\bmtp\b/.test(t)) return "prac_mte";
    if (/assignment|academic\s*task/.test(t)) return "assignment";
    if (/quiz|class\s*test/.test(t)) return "quiz";
    if (/viva|oral/.test(t)) return "viva";
    if (/project|dissertation/.test(t)) return "project";
    if (/lab\s*(?:eval|assessment|work)/.test(t)) return "lab_eval";
    return null;
  }

  /**
   * Parse LPU Student Dashboard text (from Copy-Paste, PDF.js, or Tesseract OCR).
   * Never invents missing numbers — flags uncertain/missing fields for verification.
   * Deduplicates repeated pages by course code.
   */
  function parseDashboardText(rawText) {
    const normalized = String(rawText || "")
      .replace(/\r/g, "\n")
      .replace(/[|]/g, " ")
      .replace(/[–—]/g, "-")
      .replace(/\u00a0/g, " ");
    const lines = normalized.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);

    const subjectHeaderRe = /^([A-Z]{2,4}\s?-?\d{3}[A-Z]?)\s*[:\-]\s*(.+)$/i;
    const rowPatternRe = /(Attendance\s*Marks|Continuous\s*Assessment|Objective\s*Type\s*End\s*Term|Objective\s*Type\s*Mid\s*Term|Theory\s*End\s*Term|Theory\s*Mid\s*Term|Practical\s*End\s*Term|Practical\s*Mid\s*Term|Lab\s*Assessment|Assignment(?:\s*\/\s*Academic\s*Task)?|Quiz(?:\s*\/\s*Class\s*Test)?|Viva(?:\s*\/\s*Oral\s*Exam)?|Project(?:\s*\/\s*Dissertation)?)(.*)$/i;
    const pairRe = /(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/g;

    const subjects = [];
    const seenCodes = new Set();
    let current = null;

    const skipNoise = /^(type\s+marks\s+weightage|marks\s+details|grade\s+details|term\s+id|click\s+to\s+expand|https?:|student\s+dashboard|lovely\s+professional|to\s+check\s+your|\d{1,2}\/\d{1,2}\/\d{2,4}|\d+\/\d+$)/i;

    function pushCurrent() {
      if (!current) return;
      if (current.components.length === 0) {
        current = null;
        return;
      }
      if (seenCodes.has(current.code)) {
        // Merge duplicate PDF/OCR page by component type (first occurrence wins per type, union across pages)
        const existing = subjects.find((s) => s.code === current.code);
        if (existing) {
          const seenTypes = new Set(existing.components.map((c) => c.type));
          for (const c of current.components) {
            if (!seenTypes.has(c.type)) {
              existing.components.push(c);
              seenTypes.add(c.type);
            }
          }
          // Recompute totals, issues, confidence, and pattern after union merge
          const mergedIssues = [];
          let mergedMaxW = 0;
          for (const c of existing.components) {
            if (c.obtMarks === "" || c.maxMarks === "") mergedIssues.push(`${c.label}: missing raw marks`);
            if (c.obtWeight === "" || c.maxWeight === "") mergedIssues.push(`${c.label}: missing weightage`);
            const mw = Number(c.maxWeight);
            if (Number.isFinite(mw) && mw > 0) mergedMaxW += mw;
          }
          if (Math.abs(mergedMaxW - 100) > 0.01) {
            mergedIssues.push(`Max weightage sums to ${round2(mergedMaxW)} (expected 100)`);
          }
          existing.totalMaxWeight = mergedMaxW;
          existing.issues = mergedIssues;
          existing.confidence = mergedIssues.length === 0 ? "high" : mergedIssues.length <= 2 ? "medium" : "low";
          existing.pattern = detectAssessmentPattern(existing.components);
        }
        current = null;
        return;
      }
      seenCodes.add(current.code);
      // Compute confidence & missing-field flags
      const issues = [];
      let totalMaxW = 0;
      for (const c of current.components) {
        if (c.obtMarks === "" || c.maxMarks === "") {
          c.uncertain = true;
          issues.push(`${c.label}: missing raw marks`);
        }
        if (c.obtWeight === "" || c.maxWeight === "") {
          c.uncertain = true;
          issues.push(`${c.label}: missing weightage`);
        }
        const mw = Number(c.maxWeight);
        if (Number.isFinite(mw) && mw > 0) totalMaxW += mw;
      }
      if (Math.abs(totalMaxW - 100) > 0.01) {
        issues.push(`Max weightage sums to ${round2(totalMaxW)} (expected 100)`);
      }
      current.totalMaxWeight = totalMaxW;
      current.issues = issues;
      current.confidence = issues.length === 0 ? "high" : issues.length <= 2 ? "medium" : "low";
      current.pattern = detectAssessmentPattern(current.components);
      subjects.push(current);
      current = null;
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (skipNoise.test(line)) continue;

      const hdrMatch = line.match(subjectHeaderRe);
      if (hdrMatch) {
        pushCurrent();
        const code = hdrMatch[1].replace(/\s+/g, "").toUpperCase();
        let name = hdrMatch[2].trim();
        // Capture wrapped title line if next line is uppercase words without slashes
        if (
          i + 1 < lines.length &&
          !/\//.test(lines[i + 1]) &&
          !subjectHeaderRe.test(lines[i + 1]) &&
          !rowPatternRe.test(lines[i + 1]) &&
          !skipNoise.test(lines[i + 1]) &&
          /^[A-Z][A-Za-z0-9 &()\-]{2,36}$/.test(lines[i + 1])
        ) {
          name = `${name} ${lines[i + 1].trim()}`;
          i += 1;
        }
        current = { id: makeId("sub"), code, name, components: [] };
        continue;
      }

      const rowMatch = line.match(rowPatternRe);
      if (rowMatch) {
        if (!current) {
          current = { id: makeId("sub"), code: "IMPORTED", name: "Imported Subject", components: [] };
        }
        const labelRaw = rowMatch[1].trim();
        const typeKey = matchAssessmentType(labelRaw) || "other";
        let tail = rowMatch[2] || "";
        let pairs = [...tail.matchAll(pairRe)];

        // Some OCR/PDF extractions wrap marks & weightage across up to 2 continuation lines (up to 4 pairs)
        for (let hop = 0; hop < 2 && pairs.length < 4 && i + 1 < lines.length; hop++) {
          const nextLine = lines[i + 1];
          if (rowPatternRe.test(nextLine) || subjectHeaderRe.test(nextLine)) break;
          const nextPairs = [...nextLine.matchAll(pairRe)];
          if (nextPairs.length > 0 && pairs.length + nextPairs.length <= 4) {
            pairs = pairs.concat(nextPairs);
            i += 1;
          } else {
            break;
          }
        }

        const obtMarks = pairs[0] ? pairs[0][1] : "";
        const maxMarks = pairs[0] ? pairs[0][2] : "";
        const obtWeight = pairs[1] ? pairs[1][1] : "";
        const maxWeight = pairs[1] ? pairs[1][2] : "";

        // Guard against duplicate row from identical OCR/PDF block
        const dup = current.components.find(
          (c) => c.type === typeKey && c.obtMarks === obtMarks && c.maxMarks === maxMarks && c.obtWeight === obtWeight && c.maxWeight === maxWeight
        );
        if (!dup) {
          current.components.push({
            id: makeId("c"),
            type: typeKey,
            label: ASSESSMENT_TYPES[typeKey]?.label || labelRaw,
            obtMarks,
            maxMarks,
            obtWeight,
            maxWeight,
            uncertain: pairs.length < 2,
          });
        }
      }
    }

    pushCurrent();
    return subjects;
  }

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  const SELECTABLE_COMPONENT_KEYS = [
    "attendance",
    "ca",
    "obj_mte",
    "theory_mte",
    "prac_mte",
    "obj_ete",
    "theory_ete",
    "prac_ete",
  ];

  // Reappear & Improvement have NO Mid Term / End Term — only carried Attendance & CA + exam type
  const REAPPEAR_COMPONENT_KEYS = [
    "attendance",
    "ca",
    "obj_ete",
    "theory_ete",
    "prac_ete",
  ];

  function getReappearTypeLabel(key, mode = "reappear") {
    const prefix = mode === "improvement" ? "Improvement" : "Reappear";
    if (key === "attendance") return "Attendance Marks";
    if (key === "ca") return "Continuous Assessment";
    if (key === "obj_ete") return `${prefix} Objective Type`;
    if (key === "theory_ete") return `${prefix} Theory Type`;
    if (key === "prac_ete") return `${prefix} Practical Type`;
    return getTypeMeta(key).label;
  }

  function getReappearShortLabel(key, mode = "reappear") {
    if (key === "attendance") return "Attendance";
    if (key === "ca") return "CA";
    if (key === "obj_ete") return "Objective";
    if (key === "theory_ete") return "Theory";
    if (key === "prac_ete") return "Practical";
    return mode === "improvement" ? "Improvement" : "Reappear";
  }

  function describeReappearPattern(components, mode = "reappear") {
    const prefix = mode === "improvement" ? "Improvement" : "Reappear";
    const list = Array.isArray(components) ? components : [];
    const hasObj = list.some((c) => c.type === "obj_ete");
    const hasTh = list.some((c) => c.type === "theory_ete");
    const hasPr = list.some((c) => c.type === "prac_ete");
    if (hasObj && hasTh && hasPr) {
      return { badge: "MIXED EXAM", title: `${prefix} Exam`, desc: "Attendance, CA + Objective, Theory & Practical." };
    }
    if (hasObj && hasTh) {
      return { badge: "THEORY + MCQ MIX", title: `${prefix} Exam`, desc: "Attendance, CA + Objective & Theory." };
    }
    if (hasPr && !hasObj && !hasTh) {
      return { badge: "PRACTICAL TYPE", title: `${prefix} Exam`, desc: "Attendance, CA + Practical." };
    }
    if (hasObj && !hasTh && !hasPr) {
      return { badge: "OBJECTIVE TYPE", title: `${prefix} Exam`, desc: "Attendance, CA + Objective." };
    }
    if (hasTh && !hasObj && !hasPr) {
      return { badge: "THEORY TYPE", title: `${prefix} Exam`, desc: "Attendance, CA + Theory." };
    }
    return { badge: `${prefix.toUpperCase()} EXAM`, title: `${prefix} Exam`, desc: `Attendance, CA + ${prefix} exam.` };
  }

  function formatReappearChecks(checks, mode = "reappear") {
    const prefix = mode === "improvement" ? "Improvement" : "Reappear";
    return (Array.isArray(checks) ? checks : []).map((ch) => {
      if (ch.key === "exam_30") {
        return {
          ...ch,
          label: `${prefix} Exam Minimum (≥30%)`,
          detail: String(ch.detail || "")
            .replace(/End Term raw/g, `${prefix} raw`)
            .replace(/End Term wt/g, "wt")
            .replace(/End Term/g, `${prefix} exam`),
        };
      }
      if (ch.key === "prac_30") {
        return {
          ...ch,
          label: `${prefix} Practical Minimum (≥30%)`,
          detail: String(ch.detail || "")
            .replace(/ETP raw/g, "Practical raw")
            .replace(/Practical End Term \(ETP\)/g, `${prefix} Practical`)
            .replace(/End Term/g, `${prefix} exam`),
        };
      }
      return ch;
    });
  }

  return {
    ASSESSMENT_TYPES,
    SELECTABLE_COMPONENT_KEYS,
    REAPPEAR_COMPONENT_KEYS,
    getReappearTypeLabel,
    getReappearShortLabel,
    describeReappearPattern,
    formatReappearChecks,
    BLANK_TEMPLATES,
    makeId,
    round2,
    getTypeMeta,
    isExamComponent,
    estimateGradeFromPct,
    detectAssessmentPattern,
    analyzeSubject,
    computeTargetRequirement,
    analyzeReappearOrImprovement,
    matchAssessmentType,
    parseDashboardText,
  };
});
