import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateRequiredTgpa,
  computeCumulativeStats,
  computeSemesterStats,
  semestersToCsv,
} from "../calc.js";

test("computes credit-weighted TGPA and backlogs accurately", () => {
  const stats = computeSemesterStats([
    { credits: 4, grade: "O" },
    { credits: 4, grade: "A" },
    { credits: 2, grade: "F" },
  ]);
  assert.equal(stats.credits, 10);
  assert.equal(stats.tgpa, 7.2);
  assert.equal(stats.backlogs, 1);
});

test("computes cumulative CGPA across semesters", () => {
  const res = computeCumulativeStats([
    { id: "1", name: "Sem 1", courses: [{ credits: 4, grade: "O" }] },
    { id: "2", name: "Sem 2", courses: [{ credits: 4, grade: "A" }] },
  ]);
  assert.equal(res.cgpa, 9.0);
  assert.equal(res.totalCredits, 8);
  assert.equal(res.percentageApprox, 85.5);
  assert.equal(res.breakdown.length, 2);
});

test("target TGPA planner detects achievable and unreachable targets", () => {
  const ok = calculateRequiredTgpa({
    currentCgpa: 7.0,
    completedCredits: 60,
    targetCgpa: 7.5,
    remainingCredits: 20,
  });
  assert.equal(ok.status, "achievable");
  assert.equal(ok.requiredTgpa, 9.0);

  const nope = calculateRequiredTgpa({
    currentCgpa: 5.0,
    completedCredits: 100,
    targetCgpa: 9.0,
    remainingCredits: 20,
  });
  assert.equal(nope.status, "unreachable");
});

test("exports CSV with header and quoted fields", () => {
  const csv = semestersToCsv([
    {
      name: "Semester 1",
      courses: [{ code: "INT108", title: 'Python, Basics', credits: 4, grade: "A+" }],
    },
  ]);
  assert.match(csv, /"Semester","Course Code"/);
  assert.match(csv, /"INT108","Python, Basics","4","A\+","9"/);
});
