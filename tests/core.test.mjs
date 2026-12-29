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
  assert.ok(txt.includes("Term 1 (Completed Term Summary)"));
  assert.ok(txt.includes("CSE306"));
  assert.ok(txt.includes("84/100"));
  assert.ok(txt.includes("A+ (9)"));
  assert.ok(txt.includes("F (Fail/Backlog)"));
  assert.ok(txt.includes("I (Incomplete)"));
  assert.ok(txt.includes("Percentage (×10)"));
  assert.ok(txt.includes("Backlogs (F)       : 1"));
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

console.log(`\nALL ${passed} TEST SUITES PASSED!`);
