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

test("4-credit relative-curve projection boundaries", () => {
  const cases = [
    [39, 0], [40, 5], [46, 5], [47, 6], [56, 6], [57, 7],
    [66, 7], [67, 8], [76, 8], [77, 9], [86, 9], [87, 10], [95, 10],
  ];
  for (const [m, exp] of cases) {
    assert.equal(core.getProjectedPoints(m, 4, core.getPointsFromMarks(m)), exp);
  }
  assert.equal(core.getProjectedPoints(88, 3, 9), 9);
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

test("Passing criteria self-checker covers Theory, Both, Practical-only", () => {
  assert.equal(core.checkPassingCriteria("theory", { ete: 25, mteEte: 35, overall: 45 }).passed, true);
  assert.equal(core.checkPassingCriteria("theory", { ete: 29, mteEte: 29, overall: 60 }).passed, false);
  assert.equal(core.checkPassingCriteria("both", { ete: 35, mteEte: 40, pracEte: 29, overall: 55 }).passed, false);
  assert.equal(core.checkPassingCriteria("practical", { pracEte: 30, overall: 40 }).passed, true);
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
  assert.ok(txt.includes("Official % (×10)"));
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
  assert.equal(a70.bonusMarks, 0);

  const a60 = core.computeAttendance(30, 50, 75);
  assert.equal(a60.zone, "detained");
  assert.equal(a60.bonusMarks, 0);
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

test("evaluateCoursePass supports LPU Touch Practical-Only (ETP/100), Theory (with & without MTE), and Theory+Practical", () => {
  // Practical-Only: ETP weight 50, CA 32, Att 5 -> internal 37
  const pForecast = core.evaluateCoursePass("practical", { etpWeight: 50, caWeighted: 32, attWeighted: 5, etpMarks: "" });
  assert.equal(pForecast.valid, true);
  assert.equal(pForecast.mode, "forecast");
  assert.equal(pForecast.passed, null);
  assert.ok(pForecast.summary.includes("30.0 / 100"));

  const pFail = core.evaluateCoursePass("practical", { etpWeight: 50, caWeighted: 32, attWeighted: 5, etpMarks: 28 });
  assert.equal(pFail.valid, true);
  assert.equal(pFail.passed, false);

  const pPass = core.evaluateCoursePass("practical", { etpWeight: 50, caWeighted: 32, attWeighted: 5, etpMarks: 32 });
  assert.equal(pPass.valid, true);
  assert.equal(pPass.passed, true);
  assert.ok(Math.abs(pPass.overall - 53.0) < 1e-9);

  // Practical-Only low internals: CA 10, Att 2, ETP weight 50 -> needs 28/50 = 56/100
  const pLowForecast = core.evaluateCoursePass("practical", { etpWeight: 50, caWeighted: 10, attWeighted: 2, etpMarks: "" });
  assert.ok(pLowForecast.summary.includes("56.0 / 100"));
  assert.equal(core.evaluateCoursePass("practical", { etpWeight: 50, caWeighted: 10, attWeighted: 2, etpMarks: 50 }).passed, false);
  assert.equal(core.evaluateCoursePass("practical", { etpWeight: 50, caWeighted: 10, attWeighted: 2, etpMarks: 56 }).passed, true);

  // Practical-Only impossible overall & weightage > 100
  const pImpossible = core.evaluateCoursePass("practical", { etpWeight: 30, caWeighted: 5, attWeighted: 2, etpMarks: "" });
  assert.equal(pImpossible.mode, "forecast");
  assert.equal(pImpossible.passed, false);
  assert.equal(core.evaluateCoursePass("practical", { etpWeight: 60, caWeighted: 40, attWeighted: 5, etpMarks: 40 }).valid, false);

  // Theory with MTE: combined (10 + 13) / 75 = 30.67% -> passes even with ETE 26%
  const tCombPass = core.evaluateCoursePass("theory", {
    caWeighted: 16, attWeighted: 5, mteWeight: 25, mtePct: 40, eteWeight: 50, etePct: 26,
  });
  assert.equal(tCombPass.valid, true);
  assert.equal(tCombPass.passed, true);
  assert.ok(Math.abs(tCombPass.overall - 44.0) < 1e-9);

  const tCombFail = core.evaluateCoursePass("theory", {
    caWeighted: 16, attWeighted: 5, mteWeight: 25, mtePct: 40, eteWeight: 50, etePct: 20,
  });
  assert.equal(tCombFail.passed, false);

  // Theory MCQ without MTE (mteWeight 0, eteWeight 70)
  const tMcqForecast = core.evaluateCoursePass("theory", {
    caWeighted: 20, attWeighted: 5, mteWeight: 0, mtePct: "", eteWeight: 70, etePct: "",
  });
  assert.equal(tMcqForecast.mode, "forecast");
  assert.ok(tMcqForecast.summary.includes("30.0%"));
  assert.equal(core.evaluateCoursePass("theory", {
    caWeighted: 20, attWeighted: 5, mteWeight: 0, mtePct: "", eteWeight: 70, etePct: 25,
  }).passed, false);
  assert.equal(core.evaluateCoursePass("theory", {
    caWeighted: 20, attWeighted: 5, mteWeight: 0, mtePct: "", eteWeight: 70, etePct: 30,
  }).passed, true);

  // Theory + Practical combined + out-of-range check
  assert.equal(core.evaluateCoursePass("both", { ete: 35, mteEte: "", pracEte: 35, overall: 48 }).passed, true);
  assert.equal(core.evaluateCoursePass("both", { ete: 35, mteEte: "", pracEte: 28, overall: 48 }).passed, false);
  assert.equal(core.evaluateCoursePass("both", { ete: 120, mteEte: "", pracEte: 35, overall: 48 }).valid, false);
  assert.equal(core.evaluateCoursePass("both", { ete: 35, mteEte: -1, pracEte: 35, overall: 48 }).valid, false);
});

console.log(`\nALL ${passed} TEST SUITES PASSED!`);
