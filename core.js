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
    { grade: "O", points: 10, range: "90 - 100", cls: "gp-hi", color: "#0b7a57", desc: "Outstanding" },
    { grade: "A+", points: 9, range: "80 - 89", cls: "gp-hi", color: "#2eb88a", desc: "Excellent" },
    { grade: "A", points: 8, range: "70 - 79", cls: "gp-mid", color: "#2563eb", desc: "Very Good" },
    { grade: "B+", points: 7, range: "60 - 69", cls: "gp-mid", color: "#60a5fa", desc: "Good" },
    { grade: "B", points: 6, range: "50 - 59", cls: "gp-low", color: "#e86a2a", desc: "Above Average" },
    { grade: "C", points: 5, range: "45 - 49", cls: "gp-low", color: "#f59e0b", desc: "Average" },
    { grade: "D", points: 4, range: "40 - 44", cls: "gp-low", color: "#fbbf24", desc: "Marginal (Pass)" },
    { grade: "E", points: 0, range: "Below 40", cls: "gp-fail", color: "#e11d48", desc: "Reappear" },
    { grade: "F", points: 0, range: "—", cls: "gp-backlog", color: "#be123c", desc: "Fail / Backlog" },
    { grade: "G", points: 0, range: "—", cls: "gp-backlog", color: "#9f1239", desc: "Backlog (5 chances used)" },
    { grade: "M", points: 0, range: "—", cls: "gp-inc", color: "#64748b", desc: "Mapped (Unstudied)" },
    { grade: "I", points: 0, range: "—", cls: "gp-inc", color: "#7c3aed", desc: "Incomplete" },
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

  // Supports numeric strings ("0".."10") and official special letters (E, F, G, M, I, R, S, U)
  function parseGradeSelection(rawVal) {
    const val = String(rawVal ?? "").trim().toUpperCase();
    if (val === "F") return { points: 0, letter: "F", flag: "FAIL / BACKLOG (F)", isZero: true, excluded: false };
    if (val === "G") return { points: 0, letter: "G", flag: "BACKLOG (G · MAX A)", isZero: true, excluded: false };
    if (val === "M") return { points: 0, letter: "M", flag: "MAPPED (M · BACKLOG)", isZero: true, excluded: false };
    if (val === "I") return { points: 0, letter: "I", flag: "INCOMPLETE (I)", isZero: true, excluded: false };
    if (val === "R") return { points: null, letter: "R", flag: "RESUBMISSION (R)", isZero: false, excluded: true };
    if (val === "S") return { points: null, letter: "S", flag: "SATISFACTORY (0-CR)", isZero: false, excluded: true };
    if (val === "U") return { points: null, letter: "U", flag: "UNSATISFACTORY (0-CR)", isZero: false, excluded: true };
    if (val === "E" || val === "0") return { points: 0, letter: "E", flag: "REAPPEAR (E)", isZero: true, excluded: false };
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0 || n > 10) return null;
    const letter = POINTS_TO_GRADE[n] || "E";
    return { points: n, letter, flag: n === 0 ? "REAPPEAR (E)" : "", isZero: n === 0, excluded: false };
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

  // Official LPU Division Rules (Transcript Point 5 & 6)
  function getStanding(cgpa, hasData, hasZeroGrade = false) {
    if (!hasData) return { label: "No data yet", tier: "idle", insight: "Enter course credits and marks or grades to generate your academic summary." };
    if (cgpa >= 9.0) {
      if (hasZeroGrade) {
        return { label: "First Division", tier: "good", insight: "CGPA is 9.0+, but official First with Distinction requires passing all courses on the 1st attempt." };
      }
      return { label: "First w/ Distinction", tier: "great", insight: "Meets official LPU First with Distinction (≥ 9.0 CGPA, 1st attempt pass in all courses)." };
    }
    if (cgpa >= 7.0) return { label: "First Division", tier: "good", insight: `Official First Division (7.0–8.99). Within +${(9.0 - cgpa).toFixed(2)} CGPA of Distinction (9.00, 1st attempt).` };
    if (cgpa >= 5.0) return { label: "Pass (Regular)", tier: "mid", insight: `Meets Regular degree minimum (≥ 5.0). Within +${(7.0 - cgpa).toFixed(2)} CGPA of First Division (7.00).` };
    if (cgpa >= 4.0) return { label: "Distance Min (4.0+)", tier: "mid", insight: `Meets Distance minimum (≥ 4.0), but Regular programmes require ≥ 5.0 CGPA (+${(5.0 - cgpa).toFixed(2)}).` };
    return { label: "Below Minimum", tier: "low", insight: "Below minimum CGPA requirement (5.0 Regular / 4.0 Distance). Clear E/F/G/M courses first." };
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
      const type = s.type === "grade" ? "grade" : "marks";
      const parsedGrade = type === "grade" ? parseGradeSelection(s.grade) : null;
      // Zero-credit S/U/R courses never count toward CGPA and may legitimately carry 0 credits
      if (parsedGrade && parsedGrade.excluded) continue;

      const rawC = s.credits === undefined || s.credits === null ? "" : String(s.credits).trim();
      const cVal = rawC === "" ? null : Number(rawC);
      const cInvalid = rawC !== "" && (!Number.isFinite(cVal) || cVal < 0.5 || cVal > 10);
      if (cInvalid) {
        invalid = true;
        continue;
      }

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
      } else if (parsedGrade && !parsedGrade.excluded) {
        pts = parsedGrade.points;
        projPts = parsedGrade.points;
        letter = parsedGrade.letter;
        isZero = parsedGrade.isZero;
      }

      if (cVal !== null && pts !== null) {
        credits += cVal;
        points += pts * cVal;
        projectedPoints += projPts * cVal;
        if (isZero) {
          if (letter === "F" || letter === "G" || letter === "M") backlogCount += 1;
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
    const standing = getStanding(cgpa, hasData, totalBacklogs + totalFails > 0);

    let insight = standing.insight;
    if (totalBacklogs > 0) {
      insight = `${totalBacklogs} Backlog (F/G/M) course${totalBacklogs > 1 ? "s" : ""}${totalFails > 0 ? ` and ${totalFails} Reappear/Incomplete` : ""} recorded. Clearing high-credit pending courses yields the highest CGPA gain.`;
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

  // Official Reappear Weightage Requirement (combined MTE + ETE weightage; CA + Att carry forward)
  function computeReappearRequirement(mteWeight, eteWeight, caWeighted, attWeighted) {
    const mte = Number(mteWeight);
    const ete = Number(eteWeight);
    const ca = Number(caWeighted);
    const att = Number(attWeighted);
    if (
      !Number.isFinite(mte) || mte < 0 ||
      !Number.isFinite(ete) || ete <= 0 ||
      !Number.isFinite(ca) || ca < 0 ||
      !Number.isFinite(att) || att < 0
    ) {
      return { valid: false, message: "Enter valid non-negative weightages (ETE weight must be > 0)." };
    }
    const combinedWeight = mte + ete;
    const totalWeight = combinedWeight + ca + att;
    if (combinedWeight <= 0 || totalWeight > 100.01) {
      return { valid: false, message: `Total weightage (${totalWeight.toFixed(1)}) cannot exceed 100.` };
    }
    const minExam30 = combinedWeight * 0.30; // 30% of combined (MTE + ETE)
    const minForOverall40 = Math.max(0, 40 - (ca + att)); // Overall weightage >= 40
    const requiredWeighted = Math.max(minExam30, minForOverall40);
    const requiredPct = (requiredWeighted / combinedWeight) * 100;
    const maxPossibleOverall = ca + att + combinedWeight;
    const achievable = requiredWeighted <= combinedWeight + 1e-9;

    return {
      valid: true,
      combinedWeight,
      internalTotal: ca + att,
      minExam30,
      minForOverall40,
      requiredWeighted,
      requiredPct,
      maxPossibleOverall,
      achievable,
      boundBy: minForOverall40 > minExam30 ? "overall-40" : "exam-30",
    };
  }

  // Client-side UMS / spreadsheet paste parser — supports tabs, commas, pipes, or multi-space columns
  function parseUmsPaste(rawText) {
    const validGrades = new Set(["O", "A+", "A", "B+", "B", "C", "D", "E", "F", "G", "M", "I", "R", "S", "U"]);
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
      G: "G",
      M: "M",
      I: "I",
      R: "R",
      S: "S",
      U: "U",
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

  // Dynamic LPU Touch ("View Marks") Self-Checker for Theory, Practical-Only (ETP / 100), and Theory+Practical
  function evaluateCoursePass(courseType, input) {
    const toNum = (v) => (v === undefined || v === null || String(v).trim() === "" ? null : Number(v));

    if (courseType === "practical") {
      const etpW = toNum(input.etpWeight);
      const ca = toNum(input.caWeighted) ?? 0;
      const att = toNum(input.attWeighted) ?? 0;
      const etpRaw = toNum(input.etpMarks); // out of 100 (optional to auto-calculate min needed)

      if (etpW === null || !Number.isFinite(etpW) || etpW <= 0 || etpW > 100) {
        return { valid: false, message: "Enter a valid ETP weightage (1 to 100) from LPU Touch." };
      }
      if (!Number.isFinite(ca) || ca < 0 || !Number.isFinite(att) || att < 0) {
        return { valid: false, message: "CA and Attendance scores must be non-negative." };
      }
      if (ca + att + etpW > 100.01) {
        return { valid: false, message: `Combined internal marks (${(ca + att).toFixed(1)}) + ETP weight (${etpW}) exceeds 100.` };
      }

      const internal = ca + att;
      const needFor40 = Math.max(0, 40 - internal);
      const minEtpFor40 = (needFor40 / etpW) * 100;
      const minEtpMarks = Math.max(30, minEtpFor40);
      const maxPossible = internal + etpW;

      if (etpRaw === null) {
        if (minEtpMarks > 100 + 1e-9) {
          return {
            valid: true,
            mode: "forecast",
            passed: false,
            summary: `Even 100 / 100 in ETP reaches only ${maxPossible.toFixed(1)} overall (below 40).`,
            checks: [{ label: "Overall Weightage", pass: false, detail: `Max possible is ${maxPossible.toFixed(1)} / 100.` }],
          };
        }
        return {
          valid: true,
          mode: "forecast",
          passed: null,
          summary: `Minimum ETP required: ${minEtpMarks.toFixed(1)} / 100 to clear both 30% ETP and 40 overall.`,
          checks: [
            { label: "ETP Minimum (30%)", pass: true, detail: "Requires at least 30.0 / 100 in ETP." },
            {
              label: "Overall 40 Check",
              pass: true,
              detail: `With ${internal.toFixed(1)} (CA + Attendance) and ETP weight ${etpW}, you need ${needFor40.toFixed(1)} weighted (${minEtpFor40.toFixed(1)} / 100) from ETP.`,
            },
          ],
        };
      }

      if (!Number.isFinite(etpRaw) || etpRaw < 0 || etpRaw > 100) {
        return { valid: false, message: "ETP marks must be between 0 and 100." };
      }
      const etpWeighted = (etpRaw / 100) * etpW;
      const overall = internal + etpWeighted;
      const etpPass = etpRaw >= 30;
      const overallPass = overall >= 40;
      return {
        valid: true,
        mode: "result",
        passed: etpPass && overallPass,
        overall,
        minEtpMarks,
        checks: [
          {
            label: "End-Term Practical (ETP)",
            pass: etpPass,
            detail: `${etpRaw.toFixed(1)} / 100 (${etpWeighted.toFixed(1)} weighted out of ${etpW}) — needs ≥ 30 / 100.`,
          },
          {
            label: "Overall Weightage",
            pass: overallPass,
            detail: `${overall.toFixed(1)} / 100 (CA + Attendance ${internal.toFixed(1)} + ETP ${etpWeighted.toFixed(1)}) — needs ≥ 40.`,
          },
        ],
      };
    }

    if (courseType === "theory") {
      const ca = toNum(input.caWeighted) ?? 0;
      const att = toNum(input.attWeighted) ?? 0;
      const mteW = toNum(input.mteWeight) ?? 0;
      const mtePct = toNum(input.mtePct) ?? 0;
      const eteW = toNum(input.eteWeight);
      const etePct = toNum(input.etePct);

      if (eteW === null || !Number.isFinite(eteW) || eteW <= 0 || eteW > 100) {
        return { valid: false, message: "Enter a valid ETE weightage (1 to 100) from LPU Touch." };
      }
      if (mteW < 0 || mteW > 60 || ca < 0 || att < 0 || mtePct < 0 || mtePct > 100) {
        return { valid: false, message: "Check MTE, CA, and Attendance values (percentages 0–100)." };
      }
      if (ca + att + mteW + eteW > 100.01) {
        return { valid: false, message: `Weightages exceed 100 (CA+Att ${ca + att}, MTE ${mteW}, ETE ${eteW}).` };
      }

      const mteWeighted = (mtePct / 100) * mteW;
      const eteWeighted = etePct !== null ? (etePct / 100) * eteW : 0;
      const base = ca + att + mteWeighted;

      if (etePct === null) {
        const needFor40 = Math.max(0, 40 - base);
        const pctFor40 = (needFor40 / eteW) * 100;
        const pctForCombined30 = mteW > 0 ? Math.max(0, (0.3 * (mteW + eteW) - mteWeighted) / eteW) * 100 : 30;
        const minEtePct = Math.max(Math.min(30, pctForCombined30), pctFor40);
        const maxPossible = base + eteW;
        if (minEtePct > 100 + 1e-9) {
          return {
            valid: true,
            mode: "forecast",
            passed: false,
            summary: `Even 100% in ETE reaches only ${maxPossible.toFixed(1)} overall (below 40).`,
            checks: [{ label: "Overall Weightage", pass: false, detail: `Current base is ${base.toFixed(1)}; max possible is ${maxPossible.toFixed(1)}.` }],
          };
        }
        return {
          valid: true,
          mode: "forecast",
          passed: null,
          summary: `Minimum ETE required: ${minEtePct.toFixed(1)}% to satisfy both 30% exam and 40 overall.`,
          checks: [
            {
              label: "Exam Minimum (30%)",
              pass: true,
              detail: mteW > 0
                ? `Needs 30% in ETE alone, or ${pctForCombined30.toFixed(1)}% ETE for 30% combined (MTE + ETE).`
                : "No MTE weightage — requires at least 30.0% in ETE.",
            },
            {
              label: "Overall 40 Check",
              pass: true,
              detail: `With ${base.toFixed(1)} (CA + Att + MTE) and ETE weight ${eteW}, you need ${pctFor40.toFixed(1)}% in ETE.`,
            },
          ],
        };
      }

      if (!Number.isFinite(etePct) || etePct < 0 || etePct > 100) {
        return { valid: false, message: "ETE percentage must be between 0 and 100." };
      }
      const overall = base + eteWeighted;
      const combinedPct = mteW > 0 ? ((mteWeighted + eteWeighted) / (mteW + eteW)) * 100 : etePct;
      const examPass = etePct >= 30 || (mteW > 0 && combinedPct >= 30);
      const overallPass = overall >= 40;
      return {
        valid: true,
        mode: "result",
        passed: examPass && overallPass,
        overall,
        checks: [
          {
            label: "Theory Exam (30%)",
            pass: examPass,
            detail: mteW > 0
              ? `ETE ${etePct.toFixed(1)}%, Combined MTE + ETE ${combinedPct.toFixed(1)}% — needs ≥ 30% in either.`
              : `ETE ${etePct.toFixed(1)}% (${eteWeighted.toFixed(1)} / ${eteW}) — needs ≥ 30%.`,
          },
          {
            label: "Overall Weightage",
            pass: overallPass,
            detail: `${overall.toFixed(1)} / 100 — needs ≥ 40.`,
          },
        ],
      };
    }

    // Theory + Practical combined course
    const tEte = toNum(input.ete);
    const tComb = toNum(input.mteEte);
    const pEtp = toNum(input.pracEte);
    const ov = toNum(input.overall);
    if (tEte === null || pEtp === null || ov === null) {
      return { valid: false, message: "Enter Theory ETE %, Practical ETP (out of 100), and Overall Weightage." };
    }
    if (
      !Number.isFinite(tEte) || tEte < 0 || tEte > 100 ||
      !Number.isFinite(pEtp) || pEtp < 0 || pEtp > 100 ||
      !Number.isFinite(ov) || ov < 0 || ov > 100 ||
      (tComb !== null && (!Number.isFinite(tComb) || tComb < 0 || tComb > 100))
    ) {
      return { valid: false, message: "All Theory + Practical scores must be between 0 and 100." };
    }
    const theoryPass = tEte >= 30 || (tComb !== null && tComb >= 30);
    const pracPass = pEtp >= 30;
    const ovPass = ov >= 40;
    return {
      valid: true,
      mode: "result",
      passed: theoryPass && pracPass && ovPass,
      overall: ov,
      checks: [
        {
          label: "Theory Component",
          pass: theoryPass,
          detail: tComb !== null
            ? `ETE ${tEte.toFixed(1)}%, Combined MTE + ETE ${tComb.toFixed(1)}% — needs ≥ 30% in either.`
            : `ETE ${tEte.toFixed(1)}% — needs ≥ 30%.`,
        },
        {
          label: "Practical ETP (100)",
          pass: pracPass,
          detail: `${pEtp.toFixed(1)} / 100 — needs ≥ 30 / 100.`,
        },
        {
          label: "Overall Weightage",
          pass: ovPass,
          detail: `${ov.toFixed(1)} / 100 — needs ≥ 40.`,
        },
      ],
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
            scoreStr = parsed.excluded ? "Non-CGPA" : "Grade";
            gradeStr =
              parsed.letter === "F"
                ? "F (Fail/Backlog)"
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
            ptsStr = parsed.excluded ? "—" : String(parsed.points);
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
    computeReappearRequirement,
    evaluateCoursePass,
    parseUmsPaste,
    checkPassingCriteria,
    buildFormattedSummary,
  };
});
