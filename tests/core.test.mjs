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
  for (const [m, exp] of cases) {
    assert.equal(core.getPointsFromMarks(m), exp, `marks=${m}`);
  }
});

test("4-credit relative-curve projection boundaries", () => {
  const cases = [
    [39, 0], [40, 5], [46, 5], [47, 6], [56, 6], [57, 7],
    [66, 7], [67, 8], [76, 8], [77, 9], [86, 9], [87, 10], [95, 10],
  ];
  for (const [m, exp] of cases) {
    assert.equal(core.getProjectedPoints(m, 4, core.getPointsFromMarks(m)), exp, `4cr marks=${m}`);
  }
  assert.equal(core.getProjectedPoints(88, 3, 9), 9, "3-credit subject uses standard points");
});

test("Official LPU percentage conversion uses x10 (not x9.5)", () => {
  assert.equal(core.cgpaToPercentage(7.5), 75);
  assert.equal(core.cgpaToPercentage(8.42), 84.2);
  assert.equal(core.percentageToCgpa(75), 7.5);
  assert.equal(core.percentageToCgpa(110), 10);
});

test("Mixed Quick + Detailed legacy lpu-cgpa-calculator-v3 terms", () => {
  const data = [
    // Legacy term without `mode` field
    {
      subjects: [
        { name: "CSE 101", credits: "4", type: "marks", marks: "85", grade: "9" },
        { name: "LAB 101", credits: "2", type: "grade", marks: "", grade: "10" },
        { name: "MTH 101", credits: "3", type: "marks", marks: "35", grade: "0" }, // Fail E=0
      ],
    },
    { mode: "quick", tgpa: "8.0", credits: "20" },
  ];
  const r = core.computeOverall(data);
  assert.equal(r.hasData, true);
  assert.equal(r.totalCredits, 29);
  assert.equal(r.totalFails, 1);
  // Term 1 pts: 4*9 + 2*10 + 3*0 = 56, Term 2 pts: 160 -> total 216 / 29
  assert.ok(Math.abs(r.cgpa - 216 / 29) < 1e-9);
  assert.ok(Math.abs(r.percentage - (216 / 29) * 10) < 1e-9);
  assert.equal(r.tgpa, 8.0);
  assert.equal(r.gradeCredits["A+"], 4);
  assert.equal(r.gradeCredits["O"], 2);
  assert.equal(r.gradeCredits["E"], 3);
});

test("Decimal credits (0.5 / 1.5) and invalid input rejection", () => {
  const valid = core.computeTermMetrics({
    subjects: [
      { credits: "1.5", type: "marks", marks: "92" },
      { credits: "2.5", type: "marks", marks: "72" },
    ],
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.credits, 4);
  assert.ok(Math.abs(valid.tgpa - (1.5 * 10 + 2.5 * 8) / 4) < 1e-9);

  const invalidMarks = core.computeTermMetrics({
    subjects: [{ credits: "4", type: "marks", marks: "120" }],
  });
  assert.equal(invalidMarks.invalid, true);
  assert.equal(invalidMarks.valid, false);
});

test("Target CGPA inverse planner", () => {
  const unreachable = core.computeTargetPlan(60, 10, 9.0, 10); // needs (180-60)/10 = 12
  assert.equal(unreachable.status, "unreachable");
  assert.equal(unreachable.maxPossibleCgpa, 8.0);

  const secured = core.computeTargetPlan(90, 10, 4.0, 10);
  assert.equal(secured.status, "secured");

  const reach = core.computeTargetPlan(150, 20, 8.0, 20); // needs (320-150)/20 = 8.5
  assert.equal(reach.status, "reachable");
  assert.ok(Math.abs(reach.requiredTgpa - 8.5) < 1e-9);

  const stretch = core.computeTargetPlan(150, 20, 8.5, 20); // needs (340-150)/20 = 9.5
  assert.equal(stretch.status, "stretch");
});

test("Multi-subject Reappear & Grade-Boost queue", () => {
  const sim = core.simulateMultiBoost(140, 20, [
    { credits: 4, oldPts: 0, newPts: 8 }, // +32
    { credits: 2, oldPts: 4, newPts: 9 }, // +10
  ]);
  assert.equal(sim.hasData, true);
  assert.ok(Math.abs(sim.currentCgpa - 7.0) < 1e-9);
  assert.ok(Math.abs(sim.newCgpa - 9.1) < 1e-9);
  assert.ok(Math.abs(sim.delta - 2.1) < 1e-9);
  assert.ok(Math.abs(sim.newPct - 91.0) < 1e-9);
});

test("75% Attendance safe skip & recovery math", () => {
  const safe = core.computeAttendance(30, 38, 75);
  assert.equal(safe.valid, true);
  assert.equal(safe.isSafe, true);
  assert.equal(safe.canMiss, 2); // 30/40 = 75%
  assert.equal(safe.skipPreview.length, 5);
  assert.equal(safe.skipPreview[1].safe, true);  // skip 2 -> 30/40 = 75%
  assert.equal(safe.skipPreview[2].safe, false); // skip 3 -> 30/41 = 73.17%

  const low = core.computeAttendance(20, 30, 75);
  assert.equal(low.isSafe, false);
  assert.equal(low.needConsecutive, 10); // 30/40 = 75%

  const bad = core.computeAttendance(35, 30, 75);
  assert.equal(bad.valid, false);
});

test("Passing criteria self-checker covers Theory, Both, Practical-only", () => {
  assert.equal(core.checkPassingCriteria("theory", { ete: 25, mteEte: 35, overall: 45 }).passed, true);
  assert.equal(core.checkPassingCriteria("theory", { ete: 29, mteEte: 29, overall: 60 }).passed, false);
  assert.equal(core.checkPassingCriteria("theory", { ete: 40, mteEte: 40, overall: 39 }).passed, false);
  assert.equal(core.checkPassingCriteria("both", { ete: 35, mteEte: 40, pracEte: 29, overall: 55 }).passed, false);
  assert.equal(core.checkPassingCriteria("both", { ete: 35, mteEte: 40, pracEte: 30, overall: 40 }).passed, true);
  assert.equal(core.checkPassingCriteria("practical", { pracEte: 30, overall: 40 }).passed, true);
  assert.equal(core.checkPassingCriteria("practical", { pracEte: 20, overall: 80 }).passed, false);
});

console.log(`\nALL ${passed} TEST SUITES PASSED!`);
