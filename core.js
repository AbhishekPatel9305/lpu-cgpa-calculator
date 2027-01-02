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

  const POLICIES_LAST_VERIFIED = "December 29, 2026";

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
        return { label: "First Division", tier: "good", insight: "CGPA is 9.0+, but First with Distinction requires passing all courses on the 1st attempt." };
      }
      return { label: "First w/ Distinction", tier: "great", insight: "Meets LPU's cited First with Distinction note (≥ 9.0 CGPA, 1st attempt pass in all courses)." };
    }
    if (cgpa >= 7.0) return { label: "First Division", tier: "good", insight: `First Division (7.0–8.99). Within +${(9.0 - cgpa).toFixed(2)} CGPA of Distinction (9.00, 1st attempt).` };
    if (cgpa >= 5.0) return { label: "Pass (Regular)", tier: "mid", insight: `Meets Regular degree minimum (≥ 5.0). Within +${(7.0 - cgpa).toFixed(2)} CGPA of First Division (7.00).` };
    if (cgpa >= 4.0) return { label: "Distance Min (4.0+)", tier: "mid", insight: `Meets Distance minimum (≥ 4.0), but Regular programmes require ≥ 5.0 CGPA (+${(5.0 - cgpa).toFixed(2)}).` };
    return { label: "Below Minimum", tier: "low", insight: "Below minimum CGPA requirement (5.0 Regular / 4.0 Distance). Clear E/F/G/M courses first." };
  }

  function computeTermMetrics(term) {
    if (!term || typeof term !== "object") {
      return { valid: false, invalid: false, invalidRows: 0, credits: 0, points: 0, tgpa: null, failCount: 0, backlogCount: 0, dist: {}, topSubject: null };
    }

    if (term.mode === "quick") {
      const rawT = term.tgpa === undefined || term.tgpa === null ? "" : String(term.tgpa).trim();
      const rawC = term.credits === undefined || term.credits === null ? "" : String(term.credits).trim();
      if (rawT === "" && rawC === "") {
        return { valid: false, invalid: false, invalidRows: 0, credits: 0, points: 0, tgpa: null, failCount: 0, backlogCount: 0, dist: {}, topSubject: null };
      }
      const tgpa = rawT === "" ? null : Number(rawT);
      const credits = rawC === "" ? null : Number(rawC);
      const invalidT = rawT !== "" && (!Number.isFinite(tgpa) || tgpa < 0 || tgpa > 10);
      const invalidC = rawC !== "" && (!Number.isFinite(credits) || credits < 1 || credits > 60);
      if (invalidT || invalidC) {
        return { valid: false, invalid: true, invalidRows: 1, credits: 0, points: 0, tgpa: null, failCount: 0, backlogCount: 0, dist: {}, topSubject: null };
      }
      if (tgpa === null || credits === null) {
        return { valid: false, invalid: false, invalidRows: 0, credits: 0, points: 0, tgpa: null, failCount: 0, backlogCount: 0, dist: {}, topSubject: null };
      }
      const pts = tgpa * credits;
      return { valid: true, invalid: false, invalidRows: 0, credits, points: pts, tgpa, failCount: 0, backlogCount: 0, dist: {}, topSubject: null };
    }

    const subjects = Array.isArray(term.subjects) ? term.subjects : [];
    let credits = 0;
    let points = 0;
    let invalidRows = 0;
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
      // Legitimate 0-credit courses (audit/non-credit) are non-contributing, never invalidating
      if (rawC !== "" && Number.isFinite(cVal) && cVal === 0) continue;
      const cInvalid = rawC !== "" && (!Number.isFinite(cVal) || cVal < 0.5 || cVal > 10);
      if (cInvalid) {
        invalidRows += 1;
        continue;
      }

      let pts = null;
      let letter = null;
      let isZero = false;

      if (type === "marks") {
        const rawM = s.marks === undefined || s.marks === null ? "" : String(s.marks).trim();
        if (rawM !== "") {
          const mVal = Number(rawM);
          if (!Number.isFinite(mVal) || mVal < 0 || mVal > 100) {
            invalidRows += 1;
            continue;
          }
          pts = getPointsFromMarks(mVal);
          letter = getGradeLabel(pts);
          isZero = mVal < 40;
        }
      } else if (parsedGrade && !parsedGrade.excluded) {
        pts = parsedGrade.points;
        letter = parsedGrade.letter;
        isZero = parsedGrade.isZero;
      }

      if (cVal !== null && pts !== null) {
        credits += cVal;
        points += pts * cVal;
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

    const invalid = invalidRows > 0;
    const valid = credits > 0;
    return {
      valid,
      invalid,
      invalidRows,
      credits,
      points,
      tgpa: valid ? points / credits : null,
      failCount,
      backlogCount,
      dist,
      topSubject,
    };
  }

  function normalizeTermNumber(raw) {
    if (raw === undefined || raw === null || raw === "") return null;
    const s = String(raw).trim();
    if (!/^[1-8]$/.test(s)) return null;
    return Number(s);
  }

  function resolveTermLabels(terms) {
    const list = Array.isArray(terms) ? terms : [];
    const unnamedTotal = list.reduce(
      (n, t) => (normalizeTermNumber(t?.termNumber) === null ? n + 1 : n),
      0
    );
    let unnamedIdx = 0;
    return list.map((t) => {
      const num = normalizeTermNumber(t?.termNumber);
      if (num !== null) {
        return { termNumber: num, label: `Term ${num}`, short: `T${num}` };
      }
      unnamedIdx += 1;
      if (unnamedTotal === 1) {
        return { termNumber: null, label: "Term", short: "Term" };
      }
      return { termNumber: null, label: `Term (${unnamedIdx})`, short: `Term (${unnamedIdx})` };
    });
  }

  function detectExplicitTermNumber(rawText) {
    const text = String(rawText || "");
    if (!text.trim()) return null;
    const found = new Set();
    const re = /\b(?:term|semester|sem)\s*[:#\-]?\s*([1-8])\b/gi;
    let m;
    while ((m = re.exec(text)) !== null) {
      found.add(Number(m[1]));
    }
    return found.size === 1 ? [...found][0] : null;
  }

  function computeOverall(terms) {
    const list = Array.isArray(terms) ? terms : [];
    const labels = resolveTermLabels(list);
    const termResults = list.map((t, i) => ({
      index: i + 1,
      termNumber: labels[i].termNumber,
      label: labels[i].label,
      shortLabel: labels[i].short,
      mode: t?.mode === "quick" ? "quick" : "detailed",
      ...computeTermMetrics(t),
    }));

    let totalCredits = 0;
    let totalPoints = 0;
    let totalFails = 0;
    let totalBacklogs = 0;
    let skippedInvalidRows = 0;
    let topOpportunity = null;
    const gradeCredits = {};

    for (const r of termResults) {
      skippedInvalidRows += r.invalidRows || 0;
      if (!r.valid) continue;
      totalCredits += r.credits;
      totalPoints += r.points;
      totalFails += r.failCount;
      totalBacklogs += r.backlogCount;
      if (r.topSubject && r.topSubject.lost > 0 && (!topOpportunity || r.topSubject.lost > topOpportunity.lost)) {
        topOpportunity = { ...r.topSubject, term: r.index, termLabel: r.label };
      }
      for (const [k, v] of Object.entries(r.dist)) {
        gradeCredits[k] = (gradeCredits[k] || 0) + v;
      }
    }

    const hasData = totalCredits > 0;
    const cgpa = hasData ? totalPoints / totalCredits : 0;

    // Latest term: highest selected termNumber if any exist, otherwise last card
    const selectedTerms = termResults.filter((r) => r.termNumber !== null);
    let latestTerm = null;
    let latestValid = null;
    if (selectedTerms.length > 0) {
      latestTerm = [...selectedTerms].sort((a, b) => b.termNumber - a.termNumber)[0];
      const validSelected = selectedTerms.filter((r) => r.valid).sort((a, b) => b.termNumber - a.termNumber);
      latestValid = validSelected[0] || [...termResults].reverse().find((r) => r.valid) || null;
    } else {
      latestTerm = termResults.length ? termResults[termResults.length - 1] : null;
      latestValid = [...termResults].reverse().find((r) => r.valid) || null;
    }
    const tgpa = latestValid && !(latestTerm && latestTerm.invalid)
      ? latestValid.tgpa
      : null;
    const isLatestEmpty = Boolean(latestTerm && !latestTerm.valid && !latestTerm.invalid && tgpa !== null);
    const percentage = hasData ? cgpaToPercentage(cgpa) : 0;
    const standing = getStanding(cgpa, hasData, totalBacklogs + totalFails > 0);

    let insight = standing.insight;
    if (totalBacklogs > 0) {
      insight = `${totalBacklogs} Backlog (F/G/M) course${totalBacklogs > 1 ? "s" : ""}${totalFails > 0 ? ` and ${totalFails} Reappear/Incomplete` : ""} recorded. Clearing high-credit pending courses yields the highest CGPA gain.`;
    } else if (totalFails > 0) {
      insight = `${totalFails} Reappear/Incomplete (E/I) course${totalFails > 1 ? "s" : ""} recorded. Completing them will raise your cumulative average.`;
    } else if (topOpportunity && hasData && cgpa < 9.5) {
      insight = `${standing.insight} Highest improvement weight: ${topOpportunity.termLabel} · ${topOpportunity.name} (${topOpportunity.credits} cr, ${topOpportunity.grade}).`;
    }
    if (skippedInvalidRows > 0) {
      const warn = `${skippedInvalidRows} invalid row(s) skipped (out-of-range credits/marks) and excluded from this CGPA. Fix them for an exact result.`;
      insight = hasData ? `${warn} ${insight}` : warn;
    }

    return {
      hasData,
      totalCredits,
      totalPoints,
      totalFails,
      totalBacklogs,
      skippedInvalidRows,
      cgpa,
      tgpa,
      isLatestEmpty,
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

    const reqLabel = Number.isInteger(req) ? String(req) : req.toFixed(1);
    const belowLpuCondonation = currentPct < 65;
    let zone = "eligible";
    let zoneLabel = `Eligible (≥${reqLabel}%)`;
    if (!isSafe) {
      if (req === 75 && currentPct < 65) {
        zone = "detained";
        zoneLabel = "Detained Risk (<65%)";
      } else if (req === 75) {
        zone = "condonation";
        zoneLabel = "Below 75% (65–74.9% Condonation Zone)";
      } else {
        zone = "below-required";
        zoneLabel = `Below Required (${currentPct.toFixed(1)}% < ${reqLabel}%)`;
      }
    }

    const condonationNote = belowLpuCondonation
      ? "Note: LPU's standard policy requires 75% attendance (65% minimum with approved Medical/DL condonation)."
      : currentPct < 75
        ? "Note: Under LPU's standard 75% rule, 65–74.9% falls in the Medical/DL condonation zone."
        : "";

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
      belowLpuCondonation,
      condonationNote,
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
    let skipped = 0;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      // Split on tabs, commas, pipes, or 2+ spaces; fall back to single space
      let tokens = line.split(/\t|,|\||\s{2,}/).map((t) => t.trim()).filter(Boolean);
      if (tokens.length < 2) tokens = line.split(/\s+/).filter(Boolean);
      if (tokens.length < 2) {
        skipped += 1;
        continue;
      }

      // Skip common header lines
      const lower = line.toLowerCase();
      if (/(course\s*code|subject\s*name|sr\.?\s*no|term\s*id|grade\s*point)/.test(lower) && !/\b[a-z]{2,4}\s*-?\d{3}\b/i.test(line)) {
        continue;
      }

      // Extract course code (e.g. CSE306, MTH 166, INT217)
      let name = "";
      let codeTokenIdx = -1;
      const codeMatch = line.match(/\b([A-Za-z]{2,4}\s*-?\d{3}[A-Za-z]?)\b/);
      if (codeMatch) {
        name = codeMatch[1].replace(/\s+/g, "").toUpperCase();
        const codeCompact = name;
        codeTokenIdx = tokens.findIndex((tok) => tok.replace(/[\s-]+/g, "").toUpperCase().includes(codeCompact));
        if (codeTokenIdx === -1) {
          // Handle split course code across two tokens like "MTH" "166"
          codeTokenIdx = tokens.findIndex((tok, idx) =>
            idx + 1 < tokens.length && `${tok}${tokens[idx + 1]}`.replace(/[\s-]+/g, "").toUpperCase() === codeCompact
          );
          if (codeTokenIdx !== -1) codeTokenIdx += 1;
        }
      } else {
        // Drop leading serial number token when there is no course code (e.g. "1  Physics  4  A")
        if (tokens.length >= 3 && /^\d{1,3}[.)]?$/.test(tokens[0])) {
          tokens = tokens.slice(1);
        }
        name = tokens[0].replace(/[^A-Za-z0-9 &.+:-]/g, "").trim().slice(0, 24);
      }

      // Start scanning values after the course code (or after the leading name token)
      const valueStartIdx = codeTokenIdx >= 0 ? codeTokenIdx + 1 : 1;
      const valueTokens = tokens.slice(valueStartIdx);

      // Find grade letter token (prefer scanning from the end of valueTokens)
      let gradeToken = null;
      let gradeIdx = -1;
      for (let i = valueTokens.length - 1; i >= 0; i--) {
        const up = valueTokens[i].toUpperCase().replace(/[()]/g, "");
        if (validGrades.has(up)) {
          gradeToken = up;
          gradeIdx = i;
          break;
        }
      }

      // Extract numeric tokens from valueTokens only (ignores leading serial numbers & course codes)
      const numEntries = [];
      for (let i = 0; i < valueTokens.length; i++) {
        const cleaned = valueTokens[i].replace(/cr(?:edits?)?/i, "").trim();
        if (/^\d+(?:\.\d+)?$/.test(cleaned)) {
          numEntries.push({ idx: i, val: Number(cleaned) });
        }
      }

      // Determine credits (0 for S/U/R, otherwise 0.5 - 10) and optional marks (0 - 100)
      const isExcludedGrade = gradeToken === "S" || gradeToken === "U" || gradeToken === "R";
      const minCr = isExcludedGrade ? 0 : 0.5;
      let credits = null;
      let marks = null;

      if (gradeToken) {
        // Prefer the last valid credit number appearing before the grade token
        const beforeGrade = numEntries.filter((e) => e.idx < gradeIdx && e.val >= minCr && e.val <= 10);
        const fallback = numEntries.filter((e) => e.val >= minCr && e.val <= 10);
        if (beforeGrade.length) credits = beforeGrade[beforeGrade.length - 1].val;
        else if (fallback.length) credits = fallback[0].val;
      } else if (numEntries.length >= 2) {
        // Use the last two numeric columns so any stray leading numbers are ignored
        const first = numEntries[numEntries.length - 2].val;
        const second = numEntries[numEntries.length - 1].val;
        if (first >= 0.5 && first <= 10 && second >= 0 && second <= 100) {
          credits = first;
          marks = second;
        } else if (second >= 0.5 && second <= 10 && first >= 0 && first <= 100) {
          marks = first;
          credits = second;
        }
      }

      if (credits === null) {
        skipped += 1;
        continue;
      }
      if (gradeToken) {
        parsed.push({ name, credits: String(credits), type: "grade", marks: "", grade: gradeToValue[gradeToken] });
      } else if (marks !== null) {
        parsed.push({ name, credits: String(credits), type: "marks", marks: String(marks), grade: "10" });
      } else {
        skipped += 1;
      }
    }

    return parsed;
  }

  function parseUmsPasteDetailed(rawText) {
    const validGrades = new Set(["O", "A+", "A", "B+", "B", "C", "D", "E", "F", "G", "M", "I", "R", "S", "U"]);
    const rows = parseUmsPaste(rawText);
    const lines = String(rawText || "").split(/\r?\n/);
    let candidateLines = 0;
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const lower = line.toLowerCase();
      if (/(course\s*code|subject\s*name|sr\.?\s*no|term\s*id|grade\s*point)/.test(lower) && !/\b[a-z]{2,4}\s*-?\d{3}\b/i.test(line)) {
        continue;
      }
      // Count every non-empty, non-header line so skipped accurately reflects dropped entries
      if (line.length > 0 || validGrades.size > 0) candidateLines += 1;
    }
    const skipped = Math.max(0, candidateLines - rows.length);
    return { rows, skipped };
  }

  function buildFormattedSummary(terms, overall, dateLabel) {
    const lines = [];
    const rule = "────────────────────────────────────────────";
    lines.push("LPU CGPA CALCULATOR  ·  ACADEMIC SUMMARY");
    lines.push(dateLabel ? `Report Date: ${dateLabel}` : "10-Point Scale (CGPA × 10)");
    lines.push(rule);
    lines.push("");

    const list = Array.isArray(terms) ? terms : [];
    const fallbackLabels = resolveTermLabels(list);
    overall.termResults.forEach((tr, idx) => {
      const t = list[idx] || {};
      const termLabel = tr.label || fallbackLabels[idx]?.label || `Term ${tr.index}`;
      if (tr.mode === "quick") {
        const tgpaTxt = tr.valid ? tr.tgpa.toFixed(2) : "--";
        lines.push(`${termLabel} (Completed Term Summary)`);
        lines.push(`  TGPA: ${tgpaTxt}   |   Credits: ${tr.credits || 0}`);
        lines.push("");
        return;
      }

      const subjects = Array.isArray(t.subjects) ? t.subjects : [];
      const tgpaTxt = tr.valid ? tr.tgpa.toFixed(2) : "--";
      lines.push(`${termLabel}  ·  TGPA: ${tgpaTxt}  ·  Credits: ${tr.credits || 0}`);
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
    lines.push(`Percentage (×10)   : ${overall.hasData ? overall.percentage.toFixed(1) + "%" : "--"}`);
    lines.push(`Total Credits      : ${overall.hasData ? overall.totalCredits : 0}`);
    lines.push(`Academic Standing  : ${overall.standing.label}`);
    if (overall.totalBacklogs > 0) lines.push(`Backlogs (F/G/M)   : ${overall.totalBacklogs}`);
    if (overall.totalFails > 0) lines.push(`Reappear / Inc     : ${overall.totalFails}`);
    lines.push(rule);
    lines.push("LPU CGPA Calculator  ·  lpu-cgpa-calculator-nu.vercel.app");
    lines.push("Unofficial estimate · LPU All Updates");
    return lines.join("\n");
  }

  // Target CGPA Calculator — required TGPA across remaining credits
  function computeTargetCgpa(currentPoints, currentCredits, targetCgpa, remainingCredits) {
    const curPts = Number(currentPoints);
    const curCr = Number(currentCredits);
    const target = Number(targetCgpa);
    const remCr = Number(remainingCredits);
    if (
      !Number.isFinite(curPts) || curPts < 0 ||
      !Number.isFinite(curCr) || curCr < 0 ||
      !Number.isFinite(target) || target < 0 || target > 10 ||
      !Number.isFinite(remCr) || remCr <= 0
    ) {
      return { valid: false, message: "Enter a target CGPA (0–10) and remaining credits (> 0)." };
    }
    const totalCr = curCr + remCr;
    const neededTotalPts = target * totalCr;
    const requiredPts = neededTotalPts - curPts;
    const requiredTgpa = requiredPts / remCr;
    const maxPossibleCgpa = (curPts + 10 * remCr) / totalCr;
    const minPossibleCgpa = curPts / totalCr;
    const impossible = requiredTgpa > 10 + 1e-9;
    const alreadyGuaranteed = requiredTgpa <= 0;
    const currentCgpa = curCr > 0 ? curPts / curCr : null;

    return {
      valid: true,
      currentCgpa,
      targetCgpa: target,
      remainingCredits: remCr,
      totalCreditsAfter: totalCr,
      requiredTgpa: Math.max(0, requiredTgpa),
      rawRequiredTgpa: requiredTgpa,
      maxPossibleCgpa,
      minPossibleCgpa,
      impossible,
      alreadyGuaranteed,
      estimateNote: "Assumes all remaining credits are graded on the 10-point scale.",
    };
  }

  // Validate JSON backup payload (supports v1 envelope object or legacy lpu-cgpa-calculator-v3 array)
  function validateBackupPayload(payload) {
    const errors = [];
    if (!payload || typeof payload !== "object") {
      return { valid: false, errors: ["Backup file must be a JSON object or terms array."], normalized: null };
    }

    const rawTerms = Array.isArray(payload) ? payload : payload.terms;
    if (!Array.isArray(rawTerms) || rawTerms.length === 0) {
      return { valid: false, errors: ["Backup must contain a non-empty 'terms' array."], normalized: null };
    }
    if (rawTerms.length > 30) {
      errors.push("Too many terms in backup (max 30).");
    }

    const allowedGrades = new Set(["10", "9", "8", "7", "6", "5", "4", "0", "E", "F", "G", "M", "I", "R", "S", "U"]);
    const normalizedTerms = [];
    const seenTermNumbers = new Set();

    rawTerms.forEach((t, ti) => {
      if (!t || typeof t !== "object") {
        errors.push(`Term ${ti + 1}: must be an object.`);
        return;
      }
      const hasTermNum = t.termNumber !== undefined && t.termNumber !== null && String(t.termNumber).trim() !== "";
      const termNumber = hasTermNum ? normalizeTermNumber(t.termNumber) : null;
      if (hasTermNum && termNumber === null) {
        errors.push(`Term ${ti + 1}: termNumber must be an integer between 1 and 8.`);
      } else if (termNumber !== null) {
        if (seenTermNumbers.has(termNumber)) {
          errors.push(`Term ${ti + 1}: duplicate termNumber (${termNumber}).`);
        } else {
          seenTermNumbers.add(termNumber);
        }
      }
      if (t.mode === "quick") {
        const tgpaStr = t.tgpa === undefined || t.tgpa === null ? "" : String(t.tgpa).trim();
        const crStr = t.credits === undefined || t.credits === null ? "" : String(t.credits).trim();
        if (tgpaStr !== "") {
          const tv = Number(tgpaStr);
          if (!Number.isFinite(tv) || tv < 0 || tv > 10) errors.push(`Term ${ti + 1}: TGPA must be between 0 and 10.`);
        }
        if (crStr !== "") {
          const cv = Number(crStr);
          if (!Number.isFinite(cv) || cv < 1 || cv > 60) errors.push(`Term ${ti + 1}: credits must be between 1 and 60.`);
        }
        const qEntry = { mode: "quick", tgpa: tgpaStr, credits: crStr };
        if (termNumber !== null) qEntry.termNumber = termNumber;
        normalizedTerms.push(qEntry);
        return;
      }

      if (!Array.isArray(t.subjects)) {
        errors.push(`Term ${ti + 1}: missing 'subjects' array.`);
        return;
      }
      const subs = [];
      t.subjects.forEach((s, si) => {
        if (!s || typeof s !== "object") {
          errors.push(`Term ${ti + 1} row ${si + 1}: invalid subject entry.`);
          return;
        }
        const type = s.type === "grade" ? "grade" : "marks";
        const crStr = s.credits === undefined || s.credits === null ? "" : String(s.credits).trim();
        const mStr = s.marks === undefined || s.marks === null ? "" : String(s.marks).trim();
        const gRaw = String(s.grade ?? "10").trim().toUpperCase();
        const gStr = gRaw === "0" ? "E" : gRaw;

        if (crStr !== "") {
          const cv = Number(crStr);
          if (!Number.isFinite(cv) || cv < 0 || cv > 10) errors.push(`Term ${ti + 1} row ${si + 1}: credits out of range (0–10).`);
        }
        if (type === "marks" && mStr !== "") {
          const mv = Number(mStr);
          if (!Number.isFinite(mv) || mv < 0 || mv > 100) errors.push(`Term ${ti + 1} row ${si + 1}: marks out of range (0–100).`);
        }
        if (type === "grade" && !allowedGrades.has(gStr)) {
          errors.push(`Term ${ti + 1} row ${si + 1}: unknown grade '${gStr}'.`);
        }
        subs.push({
          name: String(s.name ?? "").trim().slice(0, 60),
          credits: crStr,
          type,
          marks: mStr,
          grade: allowedGrades.has(gStr) ? gStr : "10",
        });
      });
      const dEntry = { mode: "detailed", subjects: subs };
      if (termNumber !== null) dEntry.termNumber = termNumber;
      normalizedTerms.push(dEntry);
    });

    if (errors.length) {
      return { valid: false, errors, normalized: null };
    }

    let attendanceCourses = null;
    if (!Array.isArray(payload) && Array.isArray(payload.attendanceCourses)) {
      attendanceCourses = payload.attendanceCourses
        .filter((c) => c && typeof c === "object" && String(c.name ?? "").trim())
        .slice(0, 60)
        .map((c) => {
          const att = Math.max(0, Math.floor(Number(c.attended) || 0));
          const tot = Math.max(att, Math.floor(Number(c.total) || 0));
          return { name: String(c.name).trim().slice(0, 60), attended: att, total: tot };
        });
    }

    let analyzerState = null;
    if (!Array.isArray(payload) && payload.analyzerState && Array.isArray(payload.analyzerState.subjects)) {
      analyzerState = {
        subjects: payload.analyzerState.subjects.slice(0, 40),
        activeId: typeof payload.analyzerState.activeId === "string" ? payload.analyzerState.activeId : null,
        targetScore: Number.isFinite(Number(payload.analyzerState.targetScore)) ? Number(payload.analyzerState.targetScore) : 40,
      };
    }

    return {
      valid: true,
      errors: [],
      normalized: {
        schemaVersion: 1,
        terms: normalizedTerms,
        attendanceCourses,
        analyzerState,
      },
    };
  }

  // Estimate ETE marks (%) needed for a target letter grade on the standard 10-point scale
  const GRADE_MIN_SCORE = { 10: 90, 9: 80, 8: 70, 7: 60, 6: 50, 5: 45, 4: 40 };
  function computeEteForTargetGrade(targetGradePoints, caWeighted, attWeighted, mteWeight, mtePct, eteWeight) {
    const pts = Number(targetGradePoints);
    const ca = Number(caWeighted);
    const att = Number(attWeighted);
    const mteW = Number(mteWeight);
    const mteP = mtePct === "" || mtePct === null || mtePct === undefined ? 0 : Number(mtePct);
    const eteW = Number(eteWeight);

    const targetScore = GRADE_MIN_SCORE[pts];
    if (!targetScore) {
      return { valid: false, message: "Select a valid target grade (D through O)." };
    }
    if (
      !Number.isFinite(ca) || ca < 0 ||
      !Number.isFinite(att) || att < 0 ||
      !Number.isFinite(mteW) || mteW < 0 ||
      !Number.isFinite(mteP) || mteP < 0 || mteP > 100 ||
      !Number.isFinite(eteW) || eteW <= 0
    ) {
      return { valid: false, message: "Enter valid non-negative scores (MTE % must be 0–100, ETE weight > 0)." };
    }
    const totalW = ca + att + mteW + eteW;
    if (totalW > 100.01) {
      return { valid: false, message: `Total weightage (${totalW.toFixed(1)}) cannot exceed 100.` };
    }

    const mteWeighted = mteW * (mteP / 100);
    const baseScore = ca + att + mteWeighted;
    const neededForTarget = Math.max(0, targetScore - baseScore);

    // Passing exam rule: ETE >= 30% OR (MTE + ETE) >= 30% of combined (mteW + eteW)
    const minEte30 = eteW * 0.30;
    const minComb30 = Math.max(0, (mteW + eteW) * 0.30 - mteWeighted);
    const minPassExam = Math.min(minEte30, minComb30);

    const requiredEteWeighted = Math.max(neededForTarget, minPassExam);
    const requiredEtePct = (requiredEteWeighted / eteW) * 100;
    const maxPossible = baseScore + eteW;
    const achievable = requiredEteWeighted <= eteW + 1e-9;
    const alreadyMet = baseScore >= targetScore && (mteW + eteW > 0 ? mteWeighted >= (mteW + eteW) * 0.30 : true);

    return {
      valid: true,
      targetPoints: pts,
      targetLetter: POINTS_TO_GRADE[pts],
      targetScore,
      mteWeighted,
      baseScore,
      minPassExam,
      requiredEteWeighted,
      requiredEtePct: Math.max(0, requiredEtePct),
      maxPossible,
      achievable,
      alreadyMet,
      boundBy: minPassExam > neededForTarget ? "exam-30" : "grade-total",
      estimateNote: "Estimate based on standard grade boundaries; actual grades may vary due to relative grading.",
    };
  }

  return {
    POLICIES_LAST_VERIFIED,
    GRADE_META,
    POINTS_TO_GRADE,
    parseGradeSelection,
    getPointsFromMarks,
    getGradeLabel,
    cgpaToPercentage,
    getStanding,
    normalizeTermNumber,
    resolveTermLabels,
    detectExplicitTermNumber,
    computeTermMetrics,
    computeOverall,
    computeAttendance,
    getPlacementReference,
    computeReappearRequirement,
    parseUmsPaste,
    parseUmsPasteDetailed,
    buildFormattedSummary,
    computeTargetCgpa,
    validateBackupPayload,
    computeEteForTargetGrade,
  };
});
