import assert from "node:assert/strict";
import core from "../core.js";

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test("Grade boundaries match LPU standard table", () => {
  const cases = [
    [100, 10], [90, 10], [89, 9], [80, 9], [79, 8], [70, 8],
    [69, 7], [60, 7], [59, 6], [50, 6], [49, 5], [45, 5],
    [44, 4], [40, 4], [39, 0], [0, 0],
  ];
  for (const [m, exp] of cases) assert.equal(core.getPointsFromMarks(m), exp, `marks=${m}`);
});

test("40 marks gives 4 points (D) regardless of credit value (no unverified curve estimate)", () => {
  assert.equal("getProjectedPoints" in core, false);
  assert.equal(core.getPointsFromMarks(40), 4);
  const overall = core.computeOverall([
    {
      subjects: [
        { name: "CSE306", credits: "4", type: "marks", marks: "40" },
        { name: "CSE307", credits: "3", type: "marks", marks: "40" },
      ],
    },
  ]);
  assert.equal(overall.cgpa, 4);
  assert.equal("projectedCgpa" in overall, false);
});

test("Official special grades E, F, G, M, I, R, S, U handled accurately", () => {
  assert.deepEqual(core.parseGradeSelection("E"), { points: 0, letter: "E", flag: "REAPPEAR (E)", isZero: true, excluded: false });
  assert.deepEqual(core.parseGradeSelection("0"), { points: 0, letter: "E", flag: "REAPPEAR (E)", isZero: true, excluded: false });
  assert.deepEqual(core.parseGradeSelection("F"), { points: 0, letter: "F", flag: "FAIL / BACKLOG (F)", isZero: true, excluded: false });
  assert.deepEqual(core.parseGradeSelection("G"), { points: 0, letter: "G", flag: "BACKLOG (G · MAX A)", isZero: true, excluded: false });
  assert.deepEqual(core.parseGradeSelection("M"), { points: 0, letter: "M", flag: "MAPPED (M · BACKLOG)", isZero: true, excluded: false });
  assert.deepEqual(core.parseGradeSelection("I"), { points: 0, letter: "I", flag: "INCOMPLETE (I)", isZero: true, excluded: false });
  assert.equal(core.parseGradeSelection("S").excluded, true);
  assert.equal(core.parseGradeSelection("R").excluded, true);

  const overall = core.computeOverall([
    {
      subjects: [
        { name: "CSE111", credits: "4", type: "grade", grade: "F" },
        { name: "CHE110", credits: "3", type: "grade", grade: "G" },
        { name: "MTH166", credits: "3", type: "grade", grade: "E" },
        { name: "PHY110", credits: "2", type: "grade", grade: "I" },
        { name: "CSE202", credits: "4", type: "marks", marks: "92" },
        { name: "EVS101", credits: "0", type: "grade", grade: "S" },
      ],
    },
  ]);
  assert.equal(overall.totalBacklogs, 2); // F + G
  assert.equal(overall.totalFails, 2);    // E + I
  assert.equal(overall.totalCredits, 16); // S excluded
  assert.equal(overall.gradeCredits.F, 4);
  assert.equal(overall.gradeCredits.G, 3);
  assert.equal(overall.gradeCredits.E, 3);
  assert.equal(overall.gradeCredits.I, 2);
  assert.equal(overall.gradeCredits.O, 4);
  assert.ok(overall.insight.includes("Backlog"));
});

test("Official LPU divisions: 9.0+ 1st attempt Distinction, 7.0 First, 5.0 Regular, 4.0 Distance", () => {
  assert.equal(core.getStanding(9.2, true, false).label, "First w/ Distinction");
  assert.equal(core.getStanding(9.2, true, true).label, "First Division");
  assert.equal(core.getStanding(7.5, true, false).label, "First Division");
  assert.equal(core.getStanding(5.2, true, false).label, "Pass (Regular)");
  assert.equal(core.getStanding(4.3, true, false).label, "Distance Min (4.0+)");
  assert.equal(core.getStanding(3.5, true, false).label, "Below Minimum");
});

test("Reappear weightage calculator (CHE110: MTE 20 + ETE 40 = 60)", () => {
  // With CA=18 + Att=5 = 23 -> overall 40 needs 17, 30% of 60 = 18 -> governed by 30% exam check (18/60 = 30%)
  const r1 = core.computeReappearRequirement(20, 40, 18, 5);
  assert.equal(r1.valid, true);
  assert.equal(r1.combinedWeight, 60);
  assert.equal(r1.requiredWeighted, 18);
  assert.equal(r1.boundBy, "exam-30");
  assert.equal(r1.achievable, true);

  // With CA=10 + Att=2 = 12 -> overall 40 needs 28 (> 18) -> governed by overall 40
  const r2 = core.computeReappearRequirement(20, 40, 10, 2);
  assert.equal(r2.requiredWeighted, 28);
  assert.equal(r2.boundBy, "overall-40");

  // Unachievable (impossible to reach 40 with 0 CA + 0 Att and weight 35)
  const r3 = core.computeReappearRequirement(10, 25, 0, 0);
  assert.equal(r3.achievable, false);
});

test("Official LPU percentage conversion uses x10", () => {
  assert.equal(core.cgpaToPercentage(7.5), 75);
  assert.equal(core.cgpaToPercentage(8.42), 84.2);
});

test("Mixed Quick + Detailed legacy lpu-cgpa-calculator-v3 terms", () => {
  const data = [
    {
      subjects: [
        { name: "CSE101", credits: "4", type: "marks", marks: "85", grade: "9" },
        { name: "LAB101", credits: "2", type: "grade", marks: "", grade: "10" },
        { name: "", credits: "3", type: "marks", marks: "35", grade: "0" }, // blank name + Fail E
      ],
    },
    { mode: "quick", tgpa: "8.0", credits: "20" },
  ];
  const r = core.computeOverall(data);
  assert.equal(r.totalCredits, 29);
  assert.equal(r.totalFails, 1);
  assert.ok(Math.abs(r.cgpa - 216 / 29) < 1e-9);
  assert.ok(Math.abs(r.percentage - (216 / 29) * 10) < 1e-9);
});

test("Decimal credits and invalid input rejection", () => {
  const valid = core.computeTermMetrics({
    subjects: [
      { credits: "1.5", type: "marks", marks: "92" },
      { credits: "2.5", type: "marks", marks: "72" },
    ],
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.credits, 4);
  assert.equal(core.computeTermMetrics({ subjects: [{ credits: "4", type: "marks", marks: "120" }] }).invalid, true);
});

test("75% Attendance safe skip & recovery math", () => {
  const safe = core.computeAttendance(30, 38, 75);
  assert.equal(safe.isSafe, true);
  assert.equal(safe.canMiss, 2);
  assert.equal(safe.skipPreview[1].safe, true);
  assert.equal(safe.skipPreview[2].safe, false);
  const low = core.computeAttendance(20, 30, 75);
  assert.equal(low.isSafe, false);
  assert.equal(low.needConsecutive, 10);
});

test("buildFormattedSummary produces clean subject-wise transcript", () => {
  const terms = [
    { mode: "quick", tgpa: "7.62", credits: "22" },
    {
      mode: "detailed",
      subjects: [
        { name: "CSE306", credits: "4", type: "marks", marks: "84", grade: "9" },
        { name: "MTH166", credits: "3", type: "grade", marks: "", grade: "F" },
        { name: "PHY110", credits: "2", type: "grade", marks: "", grade: "I" },
      ],
    },
  ];
  const overall = core.computeOverall(terms);
  const txt = core.buildFormattedSummary(terms, overall, "29 Dec 2026");
  assert.ok(txt.includes("LPU CGPA CALCULATOR"));
  assert.ok(txt.includes("Term (1) (Completed Term Summary)"));
  assert.ok(txt.includes("Term (2)"));
  assert.ok(txt.includes("CSE306"));
  assert.ok(txt.includes("84/100"));
  assert.ok(txt.includes("A+ (9)"));
  assert.ok(txt.includes("F (Fail/Backlog)"));
  assert.ok(txt.includes("I (Incomplete)"));
  assert.ok(txt.includes("Percentage (×10)"));
  assert.ok(txt.includes("Backlogs (F/G/M)   : 1"));
});

test("Attendance 65% condonation zone & indicative bonus marks tiers", () => {
  const a92 = core.computeAttendance(46, 50, 75);
  assert.equal(a92.zone, "eligible");
  assert.equal(a92.bonusMarks, 5);

  const a86 = core.computeAttendance(43, 50, 75);
  assert.equal(a86.bonusMarks, 4);

  const a80 = core.computeAttendance(40, 50, 75);
  assert.equal(a80.bonusMarks, 3);

  const a76 = core.computeAttendance(38, 50, 75);
  assert.equal(a76.bonusMarks, 2);

  const a70 = core.computeAttendance(35, 50, 75);
  assert.equal(a70.zone, "condonation");
  assert.equal(a70.zoneLabel, "Below 75% (65–74.9% Condonation Zone)");
  assert.equal(a70.bonusMarks, 0);

  const a60 = core.computeAttendance(30, 50, 75);
  assert.equal(a60.zone, "detained");
  assert.equal(a60.zoneLabel, "Detained Risk (<65%)");
  assert.equal(a60.bonusMarks, 0);

  // Custom required % = 50, attendance = 60% -> SAFE (never "Detained"!), condonation info separate
  const custom50 = core.computeAttendance(30, 50, 50);
  assert.equal(custom50.isSafe, true);
  assert.equal(custom50.zone, "eligible");
  assert.equal(custom50.zoneLabel, "Eligible (≥50%)");
  assert.equal(custom50.belowLpuCondonation, true);
  assert.ok(custom50.condonationNote.includes("65%"));

  // Custom required % = 80, attendance = 76% -> BELOW REQUIRED (not "Eligible ≥75%")
  const custom80 = core.computeAttendance(76, 100, 80);
  assert.equal(custom80.isSafe, false);
  assert.equal(custom80.zone, "below-required");
  assert.equal(custom80.zoneLabel, "Below Required (76.0% < 80%)");
  assert.equal(custom80.belowLpuCondonation, false);
});

test("parseUmsPaste handles tabs, CSV, headers, marks, and E/F/I grades", () => {
  const raw = [
    "Course Code\tCourse Name\tCredits\tGrade",
    "CSE306\tDatabase Systems\t4\tA+",
    "CSE310\tJava Programming\t4\tO",
    "MTH166\tDifferential Equations\t4\t82",
    "PHY110, 3, F",
    "INT217 | Web Lab | 2 | I",
  ].join("\n");
  const rows = core.parseUmsPaste(raw);
  assert.equal(rows.length, 5);
  assert.deepEqual(rows[0], { name: "CSE306", credits: "4", type: "grade", marks: "", grade: "9" });
  assert.deepEqual(rows[1], { name: "CSE310", credits: "4", type: "grade", marks: "", grade: "10" });
  assert.deepEqual(rows[2], { name: "MTH166", credits: "4", type: "marks", marks: "82", grade: "10" });
  assert.deepEqual(rows[3], { name: "PHY110", credits: "3", type: "grade", marks: "", grade: "F" });
  assert.deepEqual(rows[4], { name: "INT217", credits: "2", type: "grade", marks: "", grade: "I" });
});

test("parseUmsPaste ignores serial numbers, handles decimal credits and marks <= 10", () => {
  const raw = [
    "1  CSE306  Computer Networks  4  A",
    "2  CSE310  Java Programming  4  82",
    "3  MTH166  Calculus  4  8",
    "CSE307  Operating Systems  4  8",
    "4.  INT217  Web Lab  1.5  A+",
    "5)  ECE279  BEE Lab  2.5  9",
    "INT218  Project  1.5  74",
    "10  PHY110  Physics  3  F",
    "11  MTH165  Linear Algebra  82  4",
    "CSE401  Seminar  4  10",
  ].join("\n");
  const rows = core.parseUmsPaste(raw);
  assert.equal(rows.length, 10);
  assert.deepEqual(rows[0], { name: "CSE306", credits: "4", type: "grade", marks: "", grade: "8" });
  assert.deepEqual(rows[1], { name: "CSE310", credits: "4", type: "marks", marks: "82", grade: "10" });
  assert.deepEqual(rows[2], { name: "MTH166", credits: "4", type: "marks", marks: "8", grade: "10" });
  assert.deepEqual(rows[3], { name: "CSE307", credits: "4", type: "marks", marks: "8", grade: "10" });
  assert.deepEqual(rows[4], { name: "INT217", credits: "1.5", type: "grade", marks: "", grade: "9" });
  assert.deepEqual(rows[5], { name: "ECE279", credits: "2.5", type: "marks", marks: "9", grade: "10" });
  assert.deepEqual(rows[6], { name: "INT218", credits: "1.5", type: "marks", marks: "74", grade: "10" });
  assert.deepEqual(rows[7], { name: "PHY110", credits: "3", type: "grade", marks: "", grade: "F" });
  assert.deepEqual(rows[8], { name: "MTH165", credits: "4", type: "marks", marks: "82", grade: "10" });
  assert.deepEqual(rows[9], { name: "CSE401", credits: "4", type: "marks", marks: "10", grade: "10" });
});

test("getPlacementReference respects backlogs and thresholds", () => {
  const clean = core.getPlacementReference(8.2, 0, true);
  assert.equal(clean.length, 3);
  assert.equal(clean[0].ok, true);
  assert.equal(clean[1].ok, true);
  assert.equal(clean[2].ok, true);

  const backlog = core.getPlacementReference(8.2, 1, true);
  assert.equal(backlog[0].ok, false);
  assert.equal(backlog[1].ok, false);
  assert.equal(backlog[2].ok, true);
});

test("computeTargetCgpa calculates required TGPA and detects impossible/guaranteed targets", () => {
  // Current 300 pts / 40 cr = 7.50, want 8.00 after 20 more cr -> need 480-300 = 180 pts -> 9.00 TGPA
  const r1 = core.computeTargetCgpa(300, 40, 8.0, 20);
  assert.equal(r1.valid, true);
  assert.equal(r1.impossible, false);
  assert.equal(r1.alreadyGuaranteed, false);
  assert.ok(Math.abs(r1.requiredTgpa - 9.0) < 1e-9);

  // Impossible target: 200 pts / 40 cr = 5.00, want 8.50 in 20 cr -> need (8.5*60-200)/20 = 15.5 > 10
  const r2 = core.computeTargetCgpa(200, 40, 8.5, 20);
  assert.equal(r2.valid, true);
  assert.equal(r2.impossible, true);
  assert.ok(Math.abs(r2.maxPossibleCgpa - 400 / 60) < 1e-9);

  // Already guaranteed: 90 pts / 10 cr = 9.00, target 4.00 in 10 cr -> need 0
  const r3 = core.computeTargetCgpa(90, 10, 4.0, 10);
  assert.equal(r3.alreadyGuaranteed, true);
  assert.equal(r3.requiredTgpa, 0);

  // Invalid inputs
  assert.equal(core.computeTargetCgpa(100, 20, 11, 20).valid, false);
  assert.equal(core.computeTargetCgpa(100, 20, 8.0, 0).valid, false);
});

test("validateBackupPayload accepts valid v1 & legacy arrays and rejects invalid backups", () => {
  const validV1 = core.validateBackupPayload({
    schemaVersion: 1,
    terms: [
      { mode: "quick", tgpa: "8.2", credits: "20" },
      { mode: "detailed", subjects: [{ name: "CSE111", credits: "4", type: "marks", marks: "85", grade: "9" }] },
    ],
    attendanceCourses: [{ name: "CSE111", attended: 18, total: 20 }],
  });
  assert.equal(validV1.valid, true);
  assert.equal(validV1.normalized.terms.length, 2);
  assert.equal(validV1.normalized.attendanceCourses[0].attended, 18);

  const validLegacy = core.validateBackupPayload([
    { subjects: [{ name: "MTH166", credits: "4", type: "grade", marks: "", grade: "0" }] },
  ]);
  assert.equal(validLegacy.valid, true);
  assert.equal(validLegacy.normalized.terms[0].subjects[0].grade, "E");

  const badMarks = core.validateBackupPayload({
    terms: [{ subjects: [{ name: "X", credits: "4", type: "marks", marks: "150", grade: "10" }] }],
  });
  assert.equal(badMarks.valid, false);
  assert.ok(badMarks.errors.some((e) => e.includes("marks out of range")));

  const badGrade = core.validateBackupPayload({
    terms: [{ subjects: [{ name: "X", credits: "4", type: "grade", grade: "Z" }] }],
  });
  assert.equal(badGrade.valid, false);
  assert.equal(core.validateBackupPayload({ terms: [] }).valid, false);
  assert.equal(core.validateBackupPayload("not-an-object").valid, false);
});

test("computeEteForTargetGrade estimates ETE % with 30% passing rule and flags impossible targets", () => {
  // CA=18, Att=5, MTE=20 (60% -> 12 wt), ETE=50. Current base = 35.
  // Target A (70): need 35/50 = 70% ETE.
  const a = core.computeEteForTargetGrade(8, 18, 5, 20, 60, 50);
  assert.equal(a.valid, true);
  assert.equal(a.targetLetter, "A");
  assert.equal(a.achievable, true);
  assert.ok(Math.abs(a.requiredEteWeighted - 35) < 1e-9);
  assert.ok(Math.abs(a.requiredEtePct - 70) < 1e-9);
  assert.ok(a.estimateNote.toLowerCase().includes("estimate"));

  // Target D (40) when base=39 (need 1 for total, but minPassExam = min(15, 21-12=9) = 9)
  const d = core.computeEteForTargetGrade(4, 22, 5, 20, 60, 50);
  assert.equal(d.valid, true);
  assert.equal(d.boundBy, "exam-30");
  assert.ok(Math.abs(d.requiredEteWeighted - 9) < 1e-9);

  // Impossible O (90): base = 35, max = 85 < 90
  const o = core.computeEteForTargetGrade(10, 18, 5, 20, 60, 50);
  assert.equal(o.achievable, false);
  assert.ok(Math.abs(o.maxPossible - 85) < 1e-9);
});

test("computeTermMetrics skips invalid rows without zeroing valid ones & tolerates 0-credit courses", () => {
  const term = core.computeTermMetrics({
    subjects: [
      { name: "CSE306", credits: "4", type: "marks", marks: "84" },
      { name: "BAD101", credits: "4", type: "marks", marks: "105" },
      { name: "AUD101", credits: "0", type: "marks", marks: "75" },
      { name: "PEL100", credits: "0", type: "grade", grade: "S" },
    ],
  });
  assert.equal(term.valid, true);
  assert.equal(term.invalid, true);
  assert.equal(term.invalidRows, 1);
  assert.equal(term.credits, 4);
  assert.equal(term.points, 36);
  assert.equal(term.tgpa, 9);

  const overall = core.computeOverall([
    {
      mode: "detailed",
      subjects: [
        { name: "CSE306", credits: "4", type: "marks", marks: "84" },
        { name: "BAD101", credits: "abc", type: "marks", marks: "80" },
      ],
    },
  ]);
  assert.equal(overall.hasData, true);
  assert.equal(overall.skippedInvalidRows, 1);
  assert.ok(overall.insight.includes("1 invalid row(s) skipped"));
});

test("parseUmsPasteDetailed accepts 0-credit S/U/R and counts skipped unparseable lines", () => {
  const raw = [
    "Course Code\tCourse Name\tCredits\tGrade",
    "CSE306\tDBMS\t4\tA+",
    "PEL100\tSports\t0\tS",
    "MTH999\tWeirdRowNoGrade",
    "JustNoise",
  ].join("\n");
  const res = core.parseUmsPasteDetailed(raw);
  assert.equal(res.rows.length, 2);
  assert.equal(res.rows[1].name, "PEL100");
  assert.equal(res.rows[1].credits, "0");
  assert.equal(res.rows[1].grade, "S");
  assert.equal(res.skipped, 2);
});

test("resolveTermLabels handles single unnamed, multiple unnamed, selected, and mixed cards", () => {
  assert.deepEqual(core.resolveTermLabels([{ mode: "detailed" }]).map((l) => l.label), ["Term"]);
  assert.deepEqual(
    core.resolveTermLabels([{ mode: "detailed" }, { mode: "quick" }]).map((l) => l.label),
    ["Term (1)", "Term (2)"]
  );
  assert.deepEqual(
    core.resolveTermLabels([
      { mode: "quick", termNumber: 3 },
      { mode: "detailed" },
      { mode: "detailed", termNumber: 1 },
    ]).map((l) => ({ label: l.label, short: l.short })),
    [
      { label: "Term 3", short: "T3" },
      { label: "Term", short: "Term" },
      { label: "Term 1", short: "T1" },
    ]
  );
  assert.deepEqual(
    core.resolveTermLabels([
      { mode: "quick", termNumber: 5 },
      { mode: "detailed" },
      { mode: "detailed" },
    ]).map((l) => l.label),
    ["Term 5", "Term (1)", "Term (2)"]
  );
});

test("CGPA is independent of termNumber/card order and Term TGPA uses highest selected term", () => {
  const ordered = [
    { mode: "quick", termNumber: 1, tgpa: "7.00", credits: "20" },
    { mode: "quick", termNumber: 3, tgpa: "9.00", credits: "20" },
  ];
  const reversed = [ordered[1], ordered[0]];
  const r1 = core.computeOverall(ordered);
  const r2 = core.computeOverall(reversed);
  assert.equal(r1.cgpa, r2.cgpa);
  assert.equal(r1.cgpa, 8.0);
  assert.equal(r1.tgpa, 9.0);
  assert.equal(r2.tgpa, 9.0);
  assert.equal(r1.isLatestEmpty, false);

  // Highest selected term is empty -> keeps prior valid TGPA and sets isLatestEmpty = true
  const withEmptyLatest = [
    { mode: "quick", termNumber: 2, tgpa: "8.25", credits: "20" },
    { mode: "detailed", termNumber: 4, subjects: [] },
  ];
  const r3 = core.computeOverall(withEmptyLatest);
  assert.equal(r3.tgpa, 8.25);
  assert.equal(r3.isLatestEmpty, true);

  // Copy summary uses chosen term labels
  const txt = core.buildFormattedSummary(reversed, r2, "02 Jan 2027");
  assert.ok(txt.includes("Term 3"));
  assert.ok(txt.includes("Term 1"));
});

test("validateBackupPayload supports optional termNumber, preserves legacy backups, and rejects duplicates/out-of-range", () => {
  const withTerms = core.validateBackupPayload({
    schemaVersion: 1,
    terms: [
      { mode: "quick", termNumber: 2, tgpa: "8.1", credits: "20" },
      { mode: "detailed", subjects: [{ name: "CSE111", credits: "4", type: "marks", marks: "80", grade: "9" }] },
    ],
  });
  assert.equal(withTerms.valid, true);
  assert.equal(withTerms.normalized.terms[0].termNumber, 2);
  assert.equal("termNumber" in withTerms.normalized.terms[1], false);

  const dup = core.validateBackupPayload({
    terms: [
      { mode: "quick", termNumber: 3, tgpa: "8", credits: "20" },
      { mode: "quick", termNumber: 3, tgpa: "7", credits: "20" },
    ],
  });
  assert.equal(dup.valid, false);
  assert.ok(dup.errors.some((e) => /duplicate/i.test(e)));

  const badRange = core.validateBackupPayload({
    terms: [{ mode: "quick", termNumber: 9, tgpa: "8", credits: "20" }],
  });
  assert.equal(badRange.valid, false);
});

test("detectExplicitTermNumber fills only unambiguous Term/Semester 1-8 mentions and never guesses", () => {
  assert.equal(core.detectExplicitTermNumber("Term 3\nCSE306\tDBMS\t4\tA+"), 3);
  assert.equal(core.detectExplicitTermNumber("Semester: 6\nMTH166 4 82"), 6);
  assert.equal(core.detectExplicitTermNumber("SEM-2 Result"), 2);
  assert.equal(core.detectExplicitTermNumber("CSE306\tDBMS\t4\tA+"), null);
  assert.equal(core.detectExplicitTermNumber("Term 1\nTerm 2\nCSE306 4 A+"), null);
  assert.equal(core.detectExplicitTermNumber("Semester 9\nCSE306 4 A+"), null);
  assert.equal(core.detectExplicitTermNumber("Term 10\nCSE306 4 A+"), null);
});

console.log(`\nALL ${passed} TEST SUITES PASSED!`);
