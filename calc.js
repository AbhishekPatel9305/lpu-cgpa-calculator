export const LPU_GRADES = [
  { label: "O", points: 10, desc: "Outstanding (90–100)" },
  { label: "A+", points: 9, desc: "Excellent (80–89)" },
  { label: "A", points: 8, desc: "Very Good (70–79)" },
  { label: "B+", points: 7, desc: "Good (60–69)" },
  { label: "B", points: 6, desc: "Above Average (50–59)" },
  { label: "C", points: 5, desc: "Average (45–49)" },
  { label: "P", points: 4, desc: "Pass (40–44)" },
  { label: "F", points: 0, desc: "Fail / Reappear" },
];

export const GRADE_MAP = Object.fromEntries(LPU_GRADES.map((g) => [g.label, g.points]));

export function computeSemesterStats(courses) {
  let credits = 0;
  let weighted = 0;
  let backlogs = 0;

  for (const c of courses || []) {
    const cr = Number(c.credits);
    if (!Number.isFinite(cr) || cr <= 0) continue;
    const pts = GRADE_MAP[c.grade] ?? Number(c.points ?? 0);
    credits += cr;
    weighted += cr * pts;
    if (pts === 0) backlogs += 1;
  }

  const tgpa = credits > 0 ? weighted / credits : 0;
  return {
    credits,
    weighted,
    tgpa: Number(tgpa.toFixed(2)),
    backlogs,
  };
}

export function computeCumulativeStats(semesters) {
  let totalCredits = 0;
  let totalWeighted = 0;
  let totalBacklogs = 0;
  const breakdown = [];

  for (const sem of semesters || []) {
    const s = computeSemesterStats(sem.courses);
    totalCredits += s.credits;
    totalWeighted += s.weighted;
    totalBacklogs += s.backlogs;
    breakdown.push({
      id: sem.id,
      name: sem.name,
      credits: s.credits,
      tgpa: s.tgpa,
      backlogs: s.backlogs,
      cgpaSoFar: totalCredits > 0 ? Number((totalWeighted / totalCredits).toFixed(2)) : 0,
    });
  }

  const cgpa = totalCredits > 0 ? totalWeighted / totalCredits : 0;
  return {
    cgpa: Number(cgpa.toFixed(2)),
    totalCredits,
    totalWeighted,
    totalBacklogs,
    percentageApprox: Number((cgpa * 9.5).toFixed(2)),
    breakdown,
  };
}

export function calculateRequiredTgpa({ currentCgpa, completedCredits, targetCgpa, remainingCredits }) {
  const cur = Number(currentCgpa);
  const done = Number(completedCredits);
  const tgt = Number(targetCgpa);
  const rem = Number(remainingCredits);

  if (rem <= 0 || done < 0 || tgt < 0 || tgt > 10) {
    return { valid: false, requiredTgpa: 0, status: "invalid" };
  }

  const required = (tgt * (done + rem) - cur * done) / rem;
  const rounded = Number(required.toFixed(2));
  let status = "achievable";
  if (rounded > 10) status = "unreachable";
  else if (rounded <= 0) status = "already-met";
  return { valid: true, requiredTgpa: rounded, status };
}

export function semestersToCsv(semesters) {
  const rows = [["Semester", "Course Code", "Course Title", "Credits", "Grade", "Points"]];
  for (const sem of semesters || []) {
    for (const c of sem.courses || []) {
      const pts = GRADE_MAP[c.grade] ?? 0;
      rows.push([
        sem.name,
        c.code || "",
        c.title || "",
        String(c.credits ?? 0),
        c.grade || "O",
        String(pts),
      ]);
    }
  }
  return rows
    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");
}
