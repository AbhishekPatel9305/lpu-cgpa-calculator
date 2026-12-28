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

test("E = Reappear, F = Backlog, I = Incomplete preserved distinctly", () => {
  assert.deepEqual(core.parseGradeSelection("E"), { points: 0, letter: "E", flag: "REAPPEAR (E)", isZero: true });
  assert.deepEqual(core.parseGradeSelection("0"), { points: 0, letter: "E", flag: "REAPPEAR (E)", isZero: true });
  assert.deepEqual(core.parseGradeSelection("F"), { points: 0, letter: "F", flag: "BACKLOG (F)", isZero: true });
  assert.deepEqual(core.parseGradeSelection("I"), { points: 0, letter: "I", flag: "INCOMPLETE (I)", isZero: true });

  const overall = core.computeOverall([
    {
      subjects: [
        { name: "CSE111", credits: "4", type: "grade", grade: "F" },
        { name: "MTH166", credits: "3", type: "grade", grade: "E" },
        { name: "PHY110", credits: "2", type: "grade", grade: "I" },
        { name: "CSE202", credits: "4", type: "marks", marks: "92" },
      ],
    },
  ]);
  assert.equal(overall.totalBacklogs, 1);
  assert.equal(overall.totalFails, 2); // E + I
  assert.equal(overall.gradeCredits.F, 4);
  assert.equal(overall.gradeCredits.E, 3);
  assert.equal(overall.gradeCredits.I, 2);
  assert.equal(overall.gradeCredits.O, 4);
  assert.ok(overall.insight.includes("Backlog (F)"));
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
  assert.ok(txt.includes("LPU ACADEMIC SUMMARY"));
  assert.ok(txt.includes("TERM 1 (Quick Entry)"));
  assert.ok(txt.includes("CSE306"));
  assert.ok(txt.includes("84/100"));
  assert.ok(txt.includes("A+ (9)"));
  assert.ok(txt.includes("F (Backlog)"));
  assert.ok(txt.includes("I (Incomplete)"));
  assert.ok(txt.includes("OFFICIAL % (x10)"));
  assert.ok(txt.includes("BACKLOGS (F)       : 1"));
});

console.log(`\nALL ${passed} TEST SUITES PASSED!`);
