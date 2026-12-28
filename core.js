/* Pure LPU Academic Calculation Engine — works in browser (window.LPUCore) & Node (module.exports) */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.LPUCore = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const GRADE_META = [
    { grade: "O", points: 10, range: "90 - 100", cls: "gp-hi", color: "#10b981", desc: "Outstanding" },
    { grade: "A+", points: 9, range: "80 - 89", cls: "gp-hi", color: "#059669", desc: "Excellent" },
    { grade: "A", points: 8, range: "70 - 79", cls: "gp-mid", color: "#3b82f6", desc: "Very Good" },
    { grade: "B+", points: 7, range: "60 - 69", cls: "gp-mid", color: "#60a5fa", desc: "Good" },
    { grade: "B", points: 6, range: "50 - 59", cls: "gp-low", color: "#ff6a1a", desc: "Above Average" },
    { grade: "C", points: 5, range: "45 - 49", cls: "gp-low", color: "#fb923c", desc: "Average" },
    { grade: "D", points: 4, range: "40 - 44", cls: "gp-low", color: "#f59e0b", desc: "Pass" },
    { grade: "E", points: 0, range: "Below 40", cls: "gp-fail", color: "#f43f5e", desc: "Reappear" },
    { grade: "F", points: 0, range: "—", cls: "gp-backlog", color: "#e11d48", desc: "Backlog" },
    { grade: "I", points: 0, range: "—", cls: "gp-inc", color: "#8b5cf6", desc: "Incomplete" },
  ];

  const POINTS_TO_GRADE = {
    10: "O",
    9: "A+",
    8: "A",
    7: "B+",
    6: "B",
    5: "C",
    4: "D",
    0: "E",
  };

  // Supports both numeric string ("0", "10") and distinct zero-point letters ("E", "F", "I")
  function parseGradeSelection(rawVal) {
    const val = String(rawVal ?? "").trim().toUpperCase();
    if (val === "F") return { points: 0, letter: "F", flag: "BACKLOG (F)", isZero: true };
    if (val === "I") return { points: 0, letter: "I", flag: "INCOMPLETE (I)", isZero: true };
    if (val === "E" || val === "0") return { points: 0, letter: "E", flag: "REAPPEAR (E)", isZero: true };
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0 || n > 10) return null;
    const letter = POINTS_TO_GRADE[n] || "E";
    return { points: n, letter, flag: n === 0 ? "REAPPEAR (E)" : "", isZero: n === 0 };
  }

  function getPointsFromMarks(marks) {
    if (!Number.isFinite(marks)) return null;
    if (marks >= 90) return 10;
    if (marks >= 80) return 9;
    if (marks >= 70) return 8;
    if (marks >= 60) return 7;
    if (marks >= 50) return 6;
    if (marks >= 45) return 5;
    if (marks >= 40) return 4;
    return 0;
  }

  function getProjectedPoints(marks, credits, basePoints) {
    if (!Number.isFinite(marks)) return basePoints;
    if (credits === 4) {
      if (marks < 40) return 0;
      if (marks >= 87) return 10;
      if (marks >= 77) return 9;
      if (marks >= 67) return 8;
      if (marks >= 57) return 7;
      if (marks >= 47) return 6;
      return 5;
    }
    return basePoints;
  }

  function getGradeLabel(points) {
    return POINTS_TO_GRADE[points] || "E";
  }

  function cgpaToPercentage(cgpa) {
    if (!Number.isFinite(cgpa) || cgpa < 0) return 0;
    return cgpa * 10;
  }

  function getStanding(cgpa, hasData) {
    if (!hasData) return { label: "Awaiting marks", tier: "idle", insight: "Enter credits & marks to unlock your live insight." };
    if (cgpa >= 8.5) return { label: "Distinction", tier: "great", insight: `Top-tier standing! Keep averaging ${(Math.max(8.5, cgpa)).toFixed(2)}+ to lock Honors.` };
    if (cgpa >= 7.0) return { label: "First Class", tier: "good", insight: `Only +${(8.5 - cgpa).toFixed(2)} CGPA away from Distinction (8.50).` };
    if (cgpa >= 5.0) return { label: "Good Standing", tier: "mid", insight: `Only +${(7.0 - cgpa).toFixed(2)} CGPA away from First Class (7.00).` };
    if (cgpa >= 4.0) return { label: "Pass Standing", tier: "mid", insight: `Focus on 4-credit subjects to lift past 5.00 quickly.` };
    return { label: "Needs Focus", tier: "low", insight: "Clear any Reappear (E) or Backlog (F) grades first for maximum CGPA jump." };
  }

  function computeTermMetrics(term) {
    if (!term || typeof term !== "object") {
      return { valid: false, invalid: false, credits: 0, points: 0, projectedPoints: 0, tgpa: null, failCount: 0, backlogCount: 0, dist: {}, topSubject: null };
    }

    if (term.mode === "quick") {
      const rawT = term.tgpa === undefined || term.tgpa === null ? "" : String(term.tgpa).trim();
      const rawC = term.credits === undefined || term.credits === null ? "" : String(term.credits).trim();
      if (rawT === "" && rawC === "") {
        return { valid: false, invalid: false, credits: 0, points: 0, projectedPoints: 0, tgpa: null, failCount: 0, backlogCount: 0, dist: {}, topSubject: null };
      }
      const tgpa = rawT === "" ? null : Number(rawT);
      const credits = rawC === "" ? null : Number(rawC);
      const invalidT = rawT !== "" && (!Number.isFinite(tgpa) || tgpa < 0 || tgpa > 10);
      const invalidC = rawC !== "" && (!Number.isFinite(credits) || credits < 1 || credits > 60);
      if (invalidT || invalidC) {
        return { valid: false, invalid: true, credits: 0, points: 0, projectedPoints: 0, tgpa: null, failCount: 0, backlogCount: 0, dist: {}, topSubject: null };
      }
      if (tgpa === null || credits === null) {
        return { valid: false, invalid: false, credits: 0, points: 0, projectedPoints: 0, tgpa: null, failCount: 0, backlogCount: 0, dist: {}, topSubject: null };
      }
      const pts = tgpa * credits;
      return { valid: true, invalid: false, credits, points: pts, projectedPoints: pts, tgpa, failCount: 0, backlogCount: 0, dist: {}, topSubject: null };
    }

    const subjects = Array.isArray(term.subjects) ? term.subjects : [];
    let credits = 0;
    let points = 0;
    let projectedPoints = 0;
    let invalid = false;
    let failCount = 0;
    let backlogCount = 0;
    let topSubject = null;
    const dist = {};

    for (const s of subjects) {
      const rawC = s.credits === undefined || s.credits === null ? "" : String(s.credits).trim();
      const cVal = rawC === "" ? null : Number(rawC);
      const cInvalid = rawC !== "" && (!Number.isFinite(cVal) || cVal < 0.5 || cVal > 10);
      if (cInvalid) {
        invalid = true;
        continue;
      }

      const type = s.type === "grade" ? "grade" : "marks";
      let pts = null;
      let projPts = null;
      let letter = null;
      let isZero = false;

      if (type === "marks") {
        const rawM = s.marks === undefined || s.marks === null ? "" : String(s.marks).trim();
        if (rawM !== "") {
          const mVal = Number(rawM);
          if (!Number.isFinite(mVal) || mVal < 0 || mVal > 100) {
            invalid = true;
            continue;
          }
          pts = getPointsFromMarks(mVal);
          projPts = getProjectedPoints(mVal, cVal, pts);
          letter = getGradeLabel(pts);
          isZero = mVal < 40;
        }
      } else {
        const parsed = parseGradeSelection(s.grade);
        if (parsed) {
          pts = parsed.points;
          projPts = parsed.points;
          letter = parsed.letter;
          isZero = parsed.isZero;
        }
      }

      if (cVal !== null && pts !== null) {
        credits += cVal;
        points += pts * cVal;
        projectedPoints += projPts * cVal;
        if (isZero) {
          if (letter === "F") backlogCount += 1;
          else failCount += 1;
        }
        dist[letter] = (dist[letter] || 0) + cVal;

        const impact = cVal * (10 - pts); // potential points lost relative to O
        if (!topSubject || impact > topSubject.lost) {
          topSubject = {
            name: String(s.name || "").trim() || "Subject",
            credits: cVal,
            grade: letter,
            lost: impact,
          };
        }
      }
    }

    const valid = credits > 0 && !invalid;
    return {
      valid,
      invalid,
      credits: invalid ? 0 : credits,
      points: invalid ? 0 : points,
      projectedPoints: invalid ? 0 : projectedPoints,
      tgpa: valid ? points / credits : null,
      failCount: invalid ? 0 : failCount,
      backlogCount: invalid ? 0 : backlogCount,
      dist: invalid ? {} : dist,
      topSubject: invalid ? null : topSubject,
    };
  }

  function computeOverall(terms) {
    const list = Array.isArray(terms) ? terms : [];
    const termResults = list.map((t, i) => ({
      index: i + 1,
      mode: t?.mode === "quick" ? "quick" : "detailed",
      ...computeTermMetrics(t),
    }));

    let totalCredits = 0;
    let totalPoints = 0;
    let totalProjectedPoints = 0;
    let totalFails = 0;
    let totalBacklogs = 0;
    let topOpportunity = null;
    const gradeCredits = {};

    for (const r of termResults) {
      if (!r.valid) continue;
      totalCredits += r.credits;
      totalPoints += r.points;
      totalProjectedPoints += r.projectedPoints;
      totalFails += r.failCount;
      totalBacklogs += r.backlogCount;
      if (r.topSubject && r.topSubject.lost > 0 && (!topOpportunity || r.topSubject.lost > topOpportunity.lost)) {
        topOpportunity = { ...r.topSubject, term: r.index };
      }
      for (const [k, v] of Object.entries(r.dist)) {
        gradeCredits[k] = (gradeCredits[k] || 0) + v;
      }
    }

    const hasData = totalCredits > 0;
    const cgpa = hasData ? totalPoints / totalCredits : 0;
    const projectedCgpa = hasData ? totalProjectedPoints / totalCredits : 0;
    const lastValid = [...termResults].reverse().find((r) => r.valid);
    const tgpa = lastValid ? lastValid.tgpa : null;
    const percentage = hasData ? cgpaToPercentage(cgpa) : 0;
    const standing = getStanding(cgpa, hasData);

    let insight = standing.insight;
    if (totalBacklogs > 0) {
      insight = `You have ${totalBacklogs} Backlog (F) course${totalBacklogs > 1 ? "s" : ""}${totalFails > 0 ? ` & ${totalFails} Reappear/Incomplete` : ""} — clearing high-credit backlogs boosts CGPA fastest.`;
    } else if (totalFails > 0) {
      insight = `You have ${totalFails} Reappear/Incomplete (E/I) course${totalFails > 1 ? "s" : ""} — clearing them lifts your CGPA significantly.`;
    } else if (topOpportunity && hasData && cgpa < 9.5) {
      insight = `${standing.insight} Biggest boost chance: T${topOpportunity.term} ${topOpportunity.name} (${topOpportunity.credits} cr, ${topOpportunity.grade}).`;
    }

    return {
      hasData,
      totalCredits,
      totalPoints,
      totalProjectedPoints,
      totalFails,
      totalBacklogs,
      cgpa,
      projectedCgpa,
      tgpa,
      percentage,
      standing,
      insight,
      gradeCredits,
      termResults,
    };
  }

  function computeAttendance(attended, total, requiredPct) {
    const req = Math.min(99, Math.max(50, Number(requiredPct) || 75));
    const ratio = req / 100;
    if (!Number.isFinite(attended) || !Number.isFinite(total) || total <= 0 || attended < 0 || attended > total) {
      return { valid: false };
    }
    const currentPct = (attended / total) * 100;
    const isSafe = attended / total + 1e-9 >= ratio;
    const canMiss = isSafe ? Math.max(0, Math.floor(attended / ratio - total + 1e-9)) : 0;
    const needConsecutive = isSafe ? 0 : Math.max(1, Math.ceil((ratio * total - attended) / (1 - ratio) - 1e-9));
    const skipPreview = [1, 2, 3, 4, 5].map((n) => {
      const nextPct = (attended / (total + n)) * 100;
      return { miss: n, pct: nextPct, safe: nextPct + 1e-9 >= req };
    });
    return {
      valid: true,
      attended,
      total,
      requiredPct: req,
      currentPct,
      isSafe,
      canMiss,
      needConsecutive,
      skipPreview,
    };
  }

  function checkPassingCriteria(courseType, scores) {
    const overall = Number(scores.overall);
    const ete = Number(scores.ete);
    const mteEte = Number(scores.mteEte);
    const pracEte = Number(scores.pracEte);

    if (!Number.isFinite(overall) || overall < 0 || overall > 100) {
      return { valid: false, message: "Overall percentage must be between 0 and 100." };
    }
    const checks = [];
    if (courseType === "theory" || courseType === "both") {
      if (!Number.isFinite(ete) || ete < 0 || ete > 100 || !Number.isFinite(mteEte) || mteEte < 0 || mteEte > 100) {
        return { valid: false, message: "Theory ETE and MTE+ETE percentages must be between 0 and 100." };
      }
      const theoryPass = ete >= 30 || mteEte >= 30;
      checks.push({
        label: "Theory Component",
        pass: theoryPass,
        detail: theoryPass
          ? `Passed (ETE ${ete.toFixed(0)}%, MTE+ETE ${mteEte.toFixed(0)}% — needs ≥30% in either)`
          : `Failed (ETE ${ete.toFixed(0)}% and MTE+ETE ${mteEte.toFixed(0)}% are both below 30%)`,
      });
    }
    if (courseType === "practical" || courseType === "both") {
      if (!Number.isFinite(pracEte) || pracEte < 0 || pracEte > 100) {
        return { valid: false, message: "Practical ETE percentage must be between 0 and 100." };
      }
      const pracPass = pracEte >= 30;
      checks.push({
        label: "Practical ETE",
        pass: pracPass,
        detail: pracPass
          ? `Passed (${pracEte.toFixed(0)}% ≥ 30% minimum)`
          : `Failed (${pracEte.toFixed(0)}% < 30% minimum)`,
      });
    }
    const overallPass = overall >= 40;
    checks.push({
      label: "Overall Aggregate",
      pass: overallPass,
      detail: overallPass
        ? `Passed (${overall.toFixed(0)}% ≥ 40% minimum)`
        : `Failed (${overall.toFixed(0)}% < 40% minimum)`,
    });

    return {
      valid: true,
      passed: checks.every((c) => c.pass),
      checks,
    };
  }

  function buildFormattedSummary(terms, overall, dateLabel) {
    const lines = [];
    const sep = "=".repeat(44);
    const dash = "-".repeat(44);
    lines.push(sep);
    lines.push("LPU ACADEMIC SUMMARY");
    if (dateLabel) lines.push(`Generated: ${dateLabel}`);
    lines.push(sep);
    lines.push("");

    const list = Array.isArray(terms) ? terms : [];
    overall.termResults.forEach((tr, idx) => {
      const t = list[idx] || {};
      if (tr.mode === "quick") {
        const tgpaTxt = tr.valid ? tr.tgpa.toFixed(2) : "--";
        lines.push(`TERM ${tr.index} (Quick Entry)`);
        lines.push(`  TGPA: ${tgpaTxt}  |  Credits: ${tr.credits || 0}`);
        lines.push("");
        return;
      }

      const subjects = Array.isArray(t.subjects) ? t.subjects : [];
      const tgpaTxt = tr.valid ? tr.tgpa.toFixed(2) : "--";
      lines.push(`TERM ${tr.index} — TGPA: ${tgpaTxt}  |  Credits: ${tr.credits || 0}`);
      let rowCount = 0;
      subjects.forEach((s, sIdx) => {
        const crRaw = String(s.credits ?? "").trim();
        const crNum = Number(crRaw);
        const type = s.type === "grade" ? "grade" : "marks";
        let scoreStr = "--";
        let gradeStr = "--";
        let ptsStr = "--";

        if (type === "marks") {
          const mRaw = String(s.marks ?? "").trim();
          if (mRaw !== "" && Number.isFinite(Number(mRaw))) {
            const mNum = Number(mRaw);
            const pts = getPointsFromMarks(mNum);
            const gLetter = getGradeLabel(pts);
            scoreStr = `${mNum}/100`;
            gradeStr = mNum < 40 ? "E (Reappear)" : gLetter;
            ptsStr = String(pts);
          } else if (crRaw === "") {
            return;
          }
        } else {
          const parsed = parseGradeSelection(s.grade);
          if (parsed) {
            scoreStr = "Grade";
            gradeStr =
              parsed.letter === "F"
                ? "F (Backlog)"
                : parsed.letter === "I"
                  ? "I (Incomplete)"
                  : parsed.letter === "E"
                    ? "E (Reappear)"
                    : parsed.letter;
            ptsStr = String(parsed.points);
          } else if (crRaw === "") {
            return;
          }
        }

        const name = String(s.name ?? "").trim() || `Course ${sIdx + 1}`;
        const crTxt = Number.isFinite(crNum) && crNum > 0 ? `${crNum} cr` : "--";
        lines.push(`  • ${name.padEnd(12)} | ${crTxt.padEnd(5)} | ${scoreStr.padEnd(7)} | ${gradeStr} (${ptsStr})`);
        rowCount += 1;
      });
      if (!rowCount) lines.push("  (No subjects entered)");
      lines.push("");
    });

    lines.push(dash);
    lines.push(`OVERALL CGPA       : ${overall.hasData ? overall.cgpa.toFixed(2) : "--"} / 10.00`);
    lines.push(`OFFICIAL % (x10)   : ${overall.hasData ? overall.percentage.toFixed(1) + "%" : "--"}`);
    lines.push(`TOTAL CREDITS      : ${overall.hasData ? overall.totalCredits : 0}`);
    lines.push(`STANDING           : ${overall.standing.label}`);
    if (overall.totalBacklogs > 0) lines.push(`BACKLOGS (F)       : ${overall.totalBacklogs}`);
    if (overall.totalFails > 0) lines.push(`REAPPEAR / INC     : ${overall.totalFails}`);
    if (overall.hasData && Math.abs(overall.projectedCgpa - overall.cgpa) > 0.009) {
      lines.push(`EXPECTED (4-Cr)    : ${overall.projectedCgpa.toFixed(2)}`);
    }
    lines.push(dash);
    lines.push("Calculated via lpu-cgpa-calculator-nu.vercel.app");
    return lines.join("\n");
  }

  return {
    GRADE_META,
    POINTS_TO_GRADE,
    parseGradeSelection,
    getPointsFromMarks,
    getProjectedPoints,
    getGradeLabel,
    cgpaToPercentage,
    getStanding,
    computeTermMetrics,
    computeOverall,
    computeAttendance,
    checkPassingCriteria,
    buildFormattedSummary,
  };
});
