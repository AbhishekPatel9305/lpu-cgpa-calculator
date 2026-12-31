import assert from "node:assert/strict";
import analyzer from "../analyzer.js";

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

// 5 REAL SUBJECTS FROM USER'S FIRST-SEMESTER LPU DASHBOARD PDF (TEST CASES ONLY)
const CHE110 = {
  code: "CHE110",
  name: "ENVIRONMENTAL STUDIES",
  components: [
    { id: "att", type: "attendance", obtMarks: "5", maxMarks: "5", obtWeight: "5", maxWeight: "5" },
    { id: "ca", type: "ca", obtMarks: "54", maxMarks: "100", obtWeight: "22", maxWeight: "40" },
    { id: "oete", type: "obj_ete", obtMarks: "10", maxMarks: "60", obtWeight: "6", maxWeight: "35" },
    { id: "omte", type: "obj_mte", obtMarks: "19", maxMarks: "30", obtWeight: "13", maxWeight: "20" },
  ],
};

const CSE111 = {
  code: "CSE111",
  name: "ORIENTATION TO COMPUTING-I",
  components: [
    { id: "att", type: "attendance", obtMarks: "4", maxMarks: "5", obtWeight: "16", maxWeight: "20" },
    { id: "ca", type: "ca", obtMarks: "67", maxMarks: "100", obtWeight: "34", maxWeight: "50" },
    { id: "oete", type: "obj_ete", obtMarks: "24", maxMarks: "60", obtWeight: "12", maxWeight: "30" },
  ],
};

const CSE326 = {
  code: "CSE326",
  name: "INTERNET PROGRAMMING LABORATORY",
  components: [
    { id: "att", type: "attendance", obtMarks: "5", maxMarks: "5", obtWeight: "5", maxWeight: "5" },
    { id: "ca", type: "ca", obtMarks: "100", maxMarks: "100", obtWeight: "25", maxWeight: "25" },
    { id: "oete", type: "obj_ete", obtMarks: "22", maxMarks: "60", obtWeight: "19", maxWeight: "50" },
    { id: "omte", type: "obj_mte", obtMarks: "18", maxMarks: "30", obtWeight: "12", maxWeight: "20" },
  ],
};

const ECE249 = {
  code: "ECE249",
  name: "BASIC ELECTRICAL AND ELECTRONICS ENGINEERING",
  components: [
    { id: "att", type: "attendance", obtMarks: "5", maxMarks: "5", obtWeight: "5", maxWeight: "5" },
    { id: "ca", type: "ca", obtMarks: "34", maxMarks: "100", obtWeight: "9", maxWeight: "25" },
    { id: "oete", type: "obj_ete", obtMarks: "8", maxMarks: "30", obtWeight: "4", maxWeight: "15" },
    { id: "omte", type: "obj_mte", obtMarks: "4", maxMarks: "30", obtWeight: "3", maxWeight: "20" },
    { id: "tete", type: "theory_ete", obtMarks: "6", maxMarks: "40", obtWeight: "6", maxWeight: "35" },
  ],
};

const ECE279 = {
  code: "ECE279",
  name: "BASIC ELECTRICAL AND ELECTRONICS ENGINEERING LABORATORY",
  components: [
    { id: "att", type: "attendance", obtMarks: "5", maxMarks: "5", obtWeight: "5", maxWeight: "5" },
    { id: "ca", type: "ca", obtMarks: "48", maxMarks: "100", obtWeight: "22", maxWeight: "45" },
    { id: "pete", type: "prac_ete", obtMarks: "15", maxMarks: "100", obtWeight: "8", maxWeight: "50" },
  ],
};

test("CHE110 (Obj MTE + Obj ETE): actual weightage 46/100 PASS via combined 30%", () => {
  const res = analyzer.analyzeSubject(CHE110);
  assert.equal(res.pattern.key, "objective_mid_end");
  assert.equal(res.totals.maxWeight, 100);
  assert.equal(res.totals.actualWeight, 46);
  assert.equal(res.totals.effectiveWeight, 46);
  assert.equal(res.status, "pass");
  assert.equal(res.gradeEstimate.grade, "C");
  // Uses actual 22, 6, 13 (NOT proportional 21.6, 5.83, 12.67)
  assert.equal(res.counts.actual, 4);
  assert.equal(res.counts.estimated, 0);
});

test("CSE111 (No MTE, Attendance wt=20): 62/100 PASS", () => {
  const res = analyzer.analyzeSubject(CSE111);
  assert.equal(res.pattern.key, "objective_end");
  assert.equal(res.totals.maxWeight, 100);
  assert.equal(res.totals.effectiveWeight, 62);
  assert.equal(res.status, "pass");
  assert.equal(res.gradeEstimate.grade, "B+");
});

test("CSE326 (Lab with Obj MTE+ETE, ceil rounding): uses actual 19/50 → 61/100 PASS", () => {
  const res = analyzer.analyzeSubject(CSE326);
  assert.equal(res.pattern.key, "objective_mid_end");
  assert.equal(res.totals.effectiveWeight, 61);
  const oeteRow = res.rows.find((r) => r.id === "oete");
  assert.equal(oeteRow.effectiveWeight, 19);
  assert.ok(Math.abs(oeteRow.proportionalWeight - (22 / 60) * 50) < 1e-6);
  assert.equal(oeteRow.ceilEstimate, 19);
  assert.equal(res.status, "pass");
});

test("ECE249 (Mixed Obj MTE + Obj ETE + Theory ETE): 27/100 REAPPEAR (E)", () => {
  const res = analyzer.analyzeSubject(ECE249);
  assert.equal(res.pattern.key, "mixed");
  assert.ok(res.pattern.label.includes("Objective"));
  assert.ok(res.pattern.label.includes("Theory"));
  assert.equal(res.totals.maxWeight, 100);
  assert.equal(res.totals.effectiveWeight, 27);
  assert.equal(res.status, "fail");
  assert.equal(res.gradeEstimate.grade, "E");
  assert.equal(res.checks.find((c) => c.key === "exam_30").pass, false);
  assert.equal(res.checks.find((c) => c.key === "overall_40").pass, false);
});

test("ECE279 (Practical-Only ETP): 35/100 & ETP 15/100 → REAPPEAR (E)", () => {
  const res = analyzer.analyzeSubject(ECE279);
  assert.equal(res.pattern.key, "practical_end");
  assert.equal(res.totals.effectiveWeight, 35);
  assert.equal(res.status, "fail");
  assert.equal(res.checks.find((c) => c.key === "prac_30").pass, false);
  assert.equal(res.checks.find((c) => c.key === "overall_40").pass, false);
});

test("Proportional estimation when obtWeight is blank + incomplete marks", () => {
  const partial = {
    code: "MTH101",
    components: [
      { id: "a", type: "attendance", obtMarks: "5", maxMarks: "5", obtWeight: "5", maxWeight: "5" },
      { id: "ca", type: "ca", obtMarks: "60", maxMarks: "100", obtWeight: "", maxWeight: "25" },
      { id: "ete", type: "theory_ete", obtMarks: "", maxMarks: "70", obtWeight: "", maxWeight: "70" },
    ],
  };
  const res = analyzer.analyzeSubject(partial);
  assert.equal(res.counts.actual, 1);
  assert.equal(res.counts.estimated, 1);
  assert.equal(res.counts.pending, 1);
  assert.equal(res.totals.effectiveWeight, 20); // 5 + 15
  assert.equal(res.totals.remainingWeight, 70);
  assert.equal(res.totals.maxPossibleScore, 90);
  assert.equal(res.status, "in_progress");

  const t40 = analyzer.computeTargetRequirement(res, 40);
  assert.equal(t40.achievable, true);
  assert.equal(t40.needWeighted, 20);
  assert.ok(Math.abs(t40.requiredPct - (20 / 70) * 100) < 1e-6);

  const t95 = analyzer.computeTargetRequirement(res, 95);
  assert.equal(t95.achievable, false);
});

test("Zero marks handled as scored 0 (NOT blank/pending)", () => {
  const z = {
    code: "TEST0",
    components: [
      { id: "a", type: "attendance", obtMarks: "0", maxMarks: "5", obtWeight: "", maxWeight: "5" },
      { id: "ca", type: "ca", obtMarks: "0", maxMarks: "100", obtWeight: "0", maxWeight: "45" },
      { id: "p", type: "prac_ete", obtMarks: "0", maxMarks: "100", obtWeight: "0", maxWeight: "50" },
    ],
  };
  const res = analyzer.analyzeSubject(z);
  assert.equal(res.counts.pending, 0);
  assert.equal(res.totals.effectiveWeight, 0);
  assert.equal(res.status, "fail");
});

test("Invalid inputs detected cleanly", () => {
  const bad = {
    code: "BAD1",
    components: [
      { id: "a", type: "ca", obtMarks: "120", maxMarks: "100", obtWeight: "60", maxWeight: "50" },
      { id: "b", type: "theory_ete", obtMarks: "40", maxMarks: "70", obtWeight: "30", maxWeight: "60" },
    ],
  };
  const res = analyzer.analyzeSubject(bad);
  assert.equal(res.hasInvalid, true);
  assert.equal(res.status, "invalid");
  assert.ok(res.errors.length >= 2);
});

test("Reappear (ECE249 & ECE279) and Improvement calculators", () => {
  // ECE249 E-grade reappear: retained Att(5)+CA(9)=14, exam pool ObjMTE(20)+ObjETE(15)+TheoryETE(35)=70
  // Needs max(30% of 70 = 21, 40 - 14 = 26) = 26 / 70 = 37.14%
  const rp = analyzer.analyzeReappearOrImprovement(ECE249, "reappear", {
    hypotheticalCombinedPct: "45",
  });
  assert.equal(rp.retainedWeight, 14);
  assert.equal(rp.examPoolMax, 70);
  assert.equal(rp.minRequiredWeighted, 26);
  assert.ok(Math.abs(rp.minRequiredPct - (26 / 70) * 100) < 1e-6);
  assert.ok(rp.ruleBasis.includes("Official Rule"));
  assert.equal(rp.hypPassed, true);
  assert.ok(Math.abs(rp.hypTotal - (14 + 31.5)) < 1e-6);
  assert.ok(Math.abs(rp.delta - 18.5) < 1e-6);

  // ECE279 E-grade reappear: retained Att(5)+CA(22)=27, ETP pool=50, needs max(15, 13) = 15 (30%)
  const rpLab = analyzer.analyzeReappearOrImprovement(ECE279, "reappear", {
    componentOverrides: { pete: { obtMarks: "40" } },
  });
  assert.equal(rpLab.minRequiredWeighted, 15);
  assert.equal(rpLab.hypTotal, 47);
  assert.equal(rpLab.hypPassed, true);

  // Improvement (CHE110): clearly labeled configurable estimate
  const imp = analyzer.analyzeReappearOrImprovement(CHE110, "improvement", {
    replacedIds: ["oete"],
    hypotheticalCombinedPct: "80",
  });
  assert.ok(imp.ruleBasis.includes("Configurable Estimate"));
  assert.equal(imp.retainedWeight, 40); // 5 + 22 + 13
  assert.equal(imp.hypTotal, 68); // 40 + 28
  assert.equal(imp.delta, 22);
  assert.equal(imp.hypGrade.grade, "B+");
});

test("parseDashboardText extracts all 5 real PDF subjects & deduplicates repeated page 2", () => {
  const pageText = `
    12/29/26, 2:57 PM Student Dashboard
    Marks Details Grade Details
    Term Id : 123241
    CHE110 : ENVIRONMENTAL STUDIES
    Type Marks Weightage
    Attendance Marks 5/5 5/5
    Continuous Assessment 54/100 22/40
    Objective Type End Term 10/60 6/35
    Objective Type Mid Term 19/30 13/20
    CSE111 : ORIENTATION TO COMPUTING-I
    Attendance Marks 4/5 16/20
    Continuous Assessment 67/100 34/50
    Objective Type End Term 24/60 12/30
    CSE326 : INTERNET PROGRAMMING LABORATORY
    Attendance Marks 5/5 5/5
    Continuous Assessment 100/100 25/25
    Objective Type End Term 22/60 19/50
    Objective Type Mid Term 18/30 12/20
    ECE249 : BASIC ELECTRICAL AND ELECTRONICS
    ENGINEERING
    Attendance Marks 5/5 5/5
    Continuous Assessment 34/100 9/25
    Objective Type End Term 8/30 4/15
    Objective Type Mid Term 4/30 3/20
    Theory End Term 6/40 6/35
    ECE279 : BASIC ELECTRICAL AND ELECTRONICS
    ENGINEERING LABORATORY
    Attendance Marks 5/5 5/5
    Continuous Assessment 48/100 22/45
    Practical End Term 15/100 8/50
  `;
  const parsed = analyzer.parseDashboardText(pageText + "\n" + pageText);
  assert.equal(parsed.length, 5);
  assert.deepEqual(parsed.map((s) => s.code), ["CHE110", "CSE111", "CSE326", "ECE249", "ECE279"]);
  assert.equal(parsed[0].confidence, "high");
  assert.equal(parsed[3].name, "BASIC ELECTRICAL AND ELECTRONICS ENGINEERING");
  assert.equal(parsed[3].pattern.key, "mixed");
  assert.equal(parsed[3].components.length, 5);
  assert.equal(parsed[4].pattern.key, "practical_end");

  // Every parsed subject computes the exact total obtained weightage from the PDF!
  assert.equal(analyzer.analyzeSubject(parsed[0]).totals.effectiveWeight, 46);
  assert.equal(analyzer.analyzeSubject(parsed[1]).totals.effectiveWeight, 62);
  assert.equal(analyzer.analyzeSubject(parsed[2]).totals.effectiveWeight, 61);
  assert.equal(analyzer.analyzeSubject(parsed[3]).totals.effectiveWeight, 27);
  assert.equal(analyzer.analyzeSubject(parsed[4]).totals.effectiveWeight, 35);
});

test("parseDashboardText flags missing/uncertain values instead of inventing", () => {
  const messy = `
    PHY101 : PHYSICS
    Attendance Marks 5/5 5/5
    Theory End Term 18/70
  `;
  const parsed = analyzer.parseDashboardText(messy);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].components[1].obtWeight, "");
  assert.equal(parsed[0].components[1].uncertain, true);
  assert.notEqual(parsed[0].confidence, "high");
  assert.ok(parsed[0].issues.length >= 1);
});

test("SELECTABLE_COMPONENT_KEYS exposes only the exact 8 requested assessment components", () => {
  const labels = analyzer.SELECTABLE_COMPONENT_KEYS.map((k) => analyzer.ASSESSMENT_TYPES[k].label);
  assert.deepEqual(labels, [
    "Attendance Marks",
    "Continuous Assessment",
    "Objective Type Mid Term",
    "Theory Mid Term",
    "Practical Mid Term",
    "Objective Type End Term",
    "Theory End Term",
    "Practical End Term",
  ]);
});

test("Reappear & Improvement labels have NO Mid Term / End Term wording", () => {
  const rpLabels = analyzer.REAPPEAR_COMPONENT_KEYS.map((k) => analyzer.getReappearTypeLabel(k, "reappear"));
  assert.deepEqual(rpLabels, [
    "Attendance Marks",
    "Continuous Assessment",
    "Reappear Objective Type",
    "Reappear Theory Type",
    "Reappear Practical Type",
  ]);
  const impLabels = analyzer.REAPPEAR_COMPONENT_KEYS.map((k) => analyzer.getReappearTypeLabel(k, "improvement"));
  assert.deepEqual(impLabels, [
    "Attendance Marks",
    "Continuous Assessment",
    "Improvement Objective Type",
    "Improvement Theory Type",
    "Improvement Practical Type",
  ]);
  for (const label of [...rpLabels, ...impLabels]) {
    assert.ok(!/mid term|end term|\bmte\b|\bete\b|\betp\b/i.test(label), `Unexpected term in: ${label}`);
  }
  assert.equal(analyzer.describeReappearPattern([{ type: "obj_ete" }], "reappear").badge, "OBJECTIVE TYPE");
  assert.equal(analyzer.describeReappearPattern([{ type: "theory_ete" }], "improvement").badge, "THEORY TYPE");
  assert.equal(analyzer.describeReappearPattern([{ type: "prac_ete" }], "reappear").badge, "PRACTICAL TYPE");
  assert.equal(analyzer.describeReappearPattern([{ type: "obj_ete" }, { type: "theory_ete" }], "reappear").badge, "THEORY + MCQ MIX");

  const formatted = analyzer.formatReappearChecks([
    { key: "exam_30", label: "End Term Exam Minimum (≥30%)", detail: "End Term raw 40/100 (40.0%) · End Term wt 22/55 (40.0%)", pass: true },
    { key: "prac_30", label: "Practical End Term Minimum (≥30%)", detail: "ETP raw 35/100 (35.0%)", pass: true },
  ], "improvement");
  assert.equal(formatted[0].label, "Improvement Exam Minimum (≥30%)");
  assert.ok(!/end term|\bmte\b|\bete\b|\betp\b/i.test(formatted[0].detail));
  assert.equal(formatted[1].label, "Improvement Practical Minimum (≥30%)");
  assert.ok(!/end term|\bmte\b|\bete\b|\betp\b/i.test(formatted[1].detail));
});

test("Mid-term only subject passes without false REAPPEAR (E) & full pass-rule matrix", () => {
  // Bug #1: Att 5/5, CA 20/20, Theory MTE 25/25 (total 50 wt, no end-term row)
  const midOnly = analyzer.analyzeSubject({
    code: "TST101",
    components: [
      { id: "a", type: "attendance", obtWeight: "5", maxWeight: "5" },
      { id: "b", type: "ca", obtWeight: "20", maxWeight: "20" },
      { id: "c", type: "theory_mte", obtWeight: "25", maxWeight: "25" },
    ],
  });
  assert.equal(midOnly.checks.some((ch) => ch.key === "exam_30"), false);
  // Also with 100 total wt (Att 5/5, CA 45/45, MTE 50/50) -> PASS
  const midOnly100 = analyzer.analyzeSubject({
    code: "TST102",
    components: [
      { id: "a", type: "attendance", obtWeight: "5", maxWeight: "5" },
      { id: "b", type: "ca", obtWeight: "45", maxWeight: "45" },
      { id: "c", type: "theory_mte", obtWeight: "50", maxWeight: "50" },
    ],
  });
  assert.equal(midOnly100.status, "pass");
  assert.equal(midOnly100.statusLabel, "PASS");

  // Full pass-rule matrix
  const ete30 = analyzer.analyzeSubject({
    code: "MX1",
    components: [
      { id: "a", type: "attendance", obtWeight: "5", maxWeight: "5" },
      { id: "b", type: "ca", obtWeight: "20", maxWeight: "45" },
      { id: "c", type: "theory_ete", obtWeight: "15", maxWeight: "50" }, // exactly 30.0%
    ],
  });
  assert.equal(ete30.status, "pass");

  const ete286 = analyzer.analyzeSubject({
    code: "MX2",
    components: [
      { id: "a", type: "attendance", obtWeight: "5", maxWeight: "5" },
      { id: "b", type: "ca", obtWeight: "25", maxWeight: "25" },
      { id: "c", type: "theory_ete", obtWeight: "20", maxWeight: "70" }, // 28.57% alone -> fail
    ],
  });
  assert.equal(ete286.status, "fail");

  const combined = analyzer.analyzeSubject({
    code: "MX3",
    components: [
      { id: "a", type: "attendance", obtWeight: "5", maxWeight: "5" },
      { id: "b", type: "ca", obtWeight: "15", maxWeight: "20" },
      { id: "c", type: "theory_mte", obtWeight: "15", maxWeight: "25" }, // strong MTE
      { id: "d", type: "theory_ete", obtWeight: "14.3", maxWeight: "50" }, // 28.6% ETE, combined 29.3/75 = 39.1% -> PASS
    ],
  });
  assert.equal(combined.status, "pass");

  const etp29 = analyzer.analyzeSubject({
    code: "MX4",
    components: [
      { id: "a", type: "attendance", obtWeight: "5", maxWeight: "5" },
      { id: "b", type: "ca", obtWeight: "35", maxWeight: "45" },
      { id: "c", type: "prac_ete", obtWeight: "14.5", maxWeight: "50" }, // 29.0% -> fail
    ],
  });
  assert.equal(etp29.status, "fail");

  const pendingEte = analyzer.analyzeSubject({
    code: "MX5",
    components: [
      { id: "a", type: "attendance", obtWeight: "5", maxWeight: "5" },
      { id: "b", type: "ca", obtWeight: "20", maxWeight: "45" },
      { id: "c", type: "theory_ete", obtWeight: "", maxWeight: "50" },
    ],
  });
  assert.equal(pendingEte.status, "in_progress");
  assert.equal(pendingEte.statusLabel, "In Progress");
});

test("parseDashboardText merges duplicate-page components & reads 3-line wrapped pairs", () => {
  // Bug #5: union across duplicate pages
  const dupPages = `
    CSE999 : TEST SUBJECT
    Attendance Marks 5/5 5/5
    Continuous Assessment 80/100 20/25
    CSE999 : TEST SUBJECT
    Attendance Marks 5/5 5/5
    Theory End Term 40/70 28/50
  `;
  const merged = analyzer.parseDashboardText(dupPages);
  assert.equal(merged.length, 1);
  const types = merged[0].components.map((c) => c.type);
  assert.ok(types.includes("attendance"));
  assert.ok(types.includes("ca"));
  assert.ok(types.includes("theory_ete"));

  // Bug #6: 3-line wrapped layout (label / marks / weightage)
  const threeLine = `
    PHY888 : WRAPPED TEST
    Attendance Marks
    5/5
    5/5
  `;
  const wrapped = analyzer.parseDashboardText(threeLine);
  assert.equal(wrapped.length, 1);
  assert.equal(wrapped[0].components[0].obtMarks, "5");
  assert.equal(wrapped[0].components[0].maxMarks, "5");
  assert.equal(wrapped[0].components[0].obtWeight, "5");
  assert.equal(wrapped[0].components[0].maxWeight, "5");
  assert.equal(wrapped[0].components[0].uncertain, false);
});

console.log(`\nALL ${passed} ANALYZER TEST SUITES PASSED!`);
