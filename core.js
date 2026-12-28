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
    if (!hasData) return { label: "No data yet", tier: "idle", insight: "Enter course credits and marks or grades to generate your academic summary." };
    if (cgpa >= 8.5) return { label: "Distinction", tier: "great", insight: `Distinction standing maintained. Target ${Math.max(8.5, cgpa).toFixed(2)}+ in upcoming terms to sustain this tier.` };
    if (cgpa >= 7.0) return { label: "First Class", tier: "good", insight: `Within +${(8.5 - cgpa).toFixed(2)} CGPA of Distinction (8.50).` };
    if (cgpa >= 5.0) return { label: "Good Standing", tier: "mid", insight: `Within +${(7.0 - cgpa).toFixed(2)} CGPA of First Class (7.00).` };
    if (cgpa >= 4.0) return { label: "Pass Standing", tier: "mid", insight: "Prioritize high-credit core courses to raise your cumulative average." };
    return { label: "Academic Alert", tier: "low", insight: "Clearing pending Reappear (E) or Backlog (F) courses delivers the largest CGPA improvement." };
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
      insight = `${totalBacklogs} Backlog (F) course${totalBacklogs > 1 ? "s" : ""}${totalFails > 0 ? ` and ${totalFails} Reappear/Incomplete` : ""} recorded. Clearing high-credit pending courses yields the highest CGPA gain.`;
    } else if (totalFails > 0) {
      insight = `${totalFails} Reappear/Incomplete (E/I) course${totalFails > 1 ? "s" : ""} recorded. Completing them will raise your cumulative average.`;
    } else if (topOpportunity && hasData && cgpa < 9.5) {
      insight = `${standing.insight} Highest improvement weight: Term ${topOpportunity.term} · ${topOpportunity.name} (${topOpportunity.credits} cr, ${topOpportunity.grade}).`;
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

    // Indicative LPU attendance weightage tier (out of 5; varies by course outline)
    let bonusMarks = 0;
    if (currentPct >= 90) bonusMarks = 5;
    else if (currentPct >= 85) bonusMarks = 4;
    else if (currentPct >= 80) bonusMarks = 3;
    else if (currentPct >= 75) bonusMarks = 2;

    let zone = "eligible";
    let zoneLabel = "Eligible (≥75%)";
    if (currentPct < 65) {
      zone = "detained";
      zoneLabel = "Detained / Backlog Risk (<65%)";
    } else if (currentPct < req) {
      zone = "condonation";
      zoneLabel = "Medical / DL Condonation Zone (65–74.9%)";
    }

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
      bonusMarks,
      zone,
      zoneLabel,
    };
  }

  function getPlacementReference(cgpa, zeroGradeCount, hasData) {
    if (!hasData) return [];
    const noBacklog = zeroGradeCount === 0;
    return [
      {
        label: "Standard IT (~6.0+)",
        ok: cgpa >= 6.0 && noBacklog,
        note: !noBacklog ? "Clear E/F/I first" : cgpa >= 6.0 ? "Meets typical cutoff" : `Need +${(6.0 - cgpa).toFixed(2)}`,
      },
      {
        label: "Dream Roles (~7.5+)",
        ok: cgpa >= 7.5 && noBacklog,
        note: !noBacklog ? "Clear E/F/I first" : cgpa >= 7.5 ? "Strong profile" : `Need +${(7.5 - cgpa).toFixed(2)}`,
      },
      {
        label: "Merit Scholarship (~8.0+)",
        ok: cgpa >= 8.0,
        note: cgpa >= 8.0 ? "Typical renewal tier" : `Need +${(8.0 - cgpa).toFixed(2)}`,
      },
    ];
  }

  // Client-side UMS / spreadsheet paste parser — supports tabs, commas, pipes, or multi-space columns
  function parseUmsPaste(rawText) {
    const validGrades = new Set(["O", "A+", "A", "B+", "B", "C", "D", "E", "F", "I"]);
    const gradeToValue = {
      O: "10",
      "A+": "9",
      A: "8",
      "B+": "7",
      B: "6",
      C: "5",
      D: "4",
      E: "E",
      F: "F",
      I: "I",
    };
    const lines = String(rawText || "").split(/\r?\n/);
    const parsed = [];

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      // Split on tabs, commas, pipes, or 2+ spaces; fall back to single space
      let tokens = line.split(/\t|,|\||\s{2,}/).map((t) => t.trim()).filter(Boolean);
      if (tokens.length < 2) tokens = line.split(/\s+/).filter(Boolean);
      if (tokens.length < 2) continue;

      // Skip common header lines
      const lower = line.toLowerCase();
      if (/(course\s*code|subject\s*name|sr\.?\s*no|term\s*id|grade\s*point)/.test(lower) && !/\b[a-z]{2,4}\s*-?\d{3}\b/i.test(line)) {
        continue;
      }

      // Extract course code (e.g. CSE306, MTH 166, INT217)
      let name = "";
      const codeMatch = line.match(/\b([A-Za-z]{2,4}\s*-?\d{3}[A-Za-z]?)\b/);
      if (codeMatch) {
        name = codeMatch[1].replace(/\s+/g, "").toUpperCase();
      } else {
        name = tokens[0].replace(/[^A-Za-z0-9 &.+:-]/g, "").trim().slice(0, 24);
      }

      // Find grade letter token (prefer scanning from the end)
      let gradeToken = null;
      for (let i = tokens.length - 1; i >= 0; i--) {
        const up = tokens[i].toUpperCase().replace(/[()]/g, "");
        if (validGrades.has(up)) {
          gradeToken = up;
          break;
        }
      }

      // Find numeric tokens (skip pure course-code numbers)
      const nums = [];
      for (const tok of tokens) {
        const cleaned = tok.replace(/cr(?:edits?)?/i, "").trim();
        if (/^\d+(?:\.\d+)?$/.test(cleaned)) {
          nums.push(Number(cleaned));
        }
      }

      // Determine credits (0.5 - 10) and optional marks (0 - 100)
      let credits = null;
      let marks = null;

      if (gradeToken) {
        // Pick first valid credit (prefer values <= 10)
        const cr = nums.find((n) => n >= 0.5 && n <= 10);
        if (cr !== undefined) credits = cr;
      } else if (nums.length >= 2) {
        // Expect credits (0.5..10) + marks (0..100)
        const first = nums[0];
        const second = nums[1];
        if (first >= 0.5 && first <= 10 && second >= 0 && second <= 100) {
          credits = first;
          marks = second;
        } else if (second >= 0.5 && second <= 10 && first >= 0 && first <= 100) {
          marks = first;
          credits = second;
        }
      }

      if (credits === null) continue;
      if (gradeToken) {
        parsed.push({ name, credits: String(credits), type: "grade", marks: "", grade: gradeToValue[gradeToken] });
      } else if (marks !== null) {
        parsed.push({ name, credits: String(credits), type: "marks", marks: String(marks), grade: "10" });
      }
    }

    return parsed;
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
    const rule = "────────────────────────────────────────────";
    lines.push("LPU CGPA CALCULATOR  ·  ACADEMIC SUMMARY");
    lines.push(dateLabel ? `Report Date: ${dateLabel}` : "Official 10-Point Scale (CGPA × 10)");
    lines.push(rule);
    lines.push("");

    const list = Array.isArray(terms) ? terms : [];
    overall.termResults.forEach((tr, idx) => {
      const t = list[idx] || {};
      if (tr.mode === "quick") {
        const tgpaTxt = tr.valid ? tr.tgpa.toFixed(2) : "--";
        lines.push(`Term ${tr.index} (Completed Term Summary)`);
        lines.push(`  TGPA: ${tgpaTxt}   |   Credits: ${tr.credits || 0}`);
        lines.push("");
        return;
      }

      const subjects = Array.isArray(t.subjects) ? t.subjects : [];
      const tgpaTxt = tr.valid ? tr.tgpa.toFixed(2) : "--";
      lines.push(`Term ${tr.index}  ·  TGPA: ${tgpaTxt}  ·  Credits: ${tr.credits || 0}`);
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
        lines.push(`  ${name.padEnd(12)} | ${crTxt.padEnd(5)} | ${scoreStr.padEnd(7)} | ${gradeStr} (${ptsStr})`);
        rowCount += 1;
      });
      if (!rowCount) lines.push("  (No subjects entered)");
      lines.push("");
    });

    lines.push(rule);
    lines.push(`Overall CGPA       : ${overall.hasData ? overall.cgpa.toFixed(2) : "--"} / 10.00`);
    lines.push(`Official % (×10)   : ${overall.hasData ? overall.percentage.toFixed(1) + "%" : "--"}`);
    lines.push(`Total Credits      : ${overall.hasData ? overall.totalCredits : 0}`);
    lines.push(`Academic Standing  : ${overall.standing.label}`);
    if (overall.totalBacklogs > 0) lines.push(`Backlogs (F)       : ${overall.totalBacklogs}`);
    if (overall.totalFails > 0) lines.push(`Reappear / Inc     : ${overall.totalFails}`);
    if (overall.hasData && Math.abs(overall.projectedCgpa - overall.cgpa) > 0.009) {
      lines.push(`Projected (4-Cr)   : ${overall.projectedCgpa.toFixed(2)}`);
    }
    lines.push(rule);
    lines.push("LPU CGPA Calculator  ·  lpu-cgpa-calculator-nu.vercel.app");
    lines.push("Unofficial estimate · LPU All Updates");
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
    getPlacementReference,
    parseUmsPaste,
    checkPassingCriteria,
    buildFormattedSummary,
  };
});
