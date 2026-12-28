import { inject } from "@vercel/analytics";
import {
  LPU_GRADES,
  calculateRequiredTgpa,
  computeCumulativeStats,
  computeSemesterStats,
  semestersToCsv,
} from "./calc.js";

// Initialize Vercel Web Analytics
inject();

const STORAGE_KEY = "lpu_academic_planner_v2";
const THEME_KEY = "lpu_academic_theme";

const DEFAULT_SEMESTERS = [
  {
    id: "sem-1",
    name: "Semester 1",
    courses: [
      { id: "c1", code: "CSE111", title: "Orientation to Computing", credits: 2, grade: "A+" },
      { id: "c2", code: "CSE326", title: "Internet Programming Lab", credits: 2, grade: "O" },
      { id: "c3", code: "MTH174", title: "Engineering Mathematics", credits: 4, grade: "B+" },
      { id: "c4", code: "INT108", title: "Python Programming", credits: 4, grade: "A+" },
    ],
  },
  {
    id: "sem-2",
    name: "Semester 2",
    courses: [
      { id: "c5", code: "CSE205", title: "Data Structures & Algorithms", credits: 4, grade: "A" },
      { id: "c6", code: "CSE202", title: "Object Oriented Programming", credits: 4, grade: "A+" },
      { id: "c7", code: "INT306", title: "Database Management Systems", credits: 4, grade: "B+" },
      { id: "c8", code: "ECE249", title: "Basic Electrical & Electronics", credits: 3, grade: "B" },
    ],
  },
];

let semesters = loadSemesters();
const uid = () => Math.random().toString(36).slice(2, 9);

function loadSemesters() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length) return parsed;
  } catch {
    /* ignore */
  }
  return structuredClone(DEFAULT_SEMESTERS);
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(semesters));
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function renderGradeScale() {
  const el = document.getElementById("gradeScale");
  el.innerHTML = LPU_GRADES.map((g) => `<span class="scale-chip">${g.label}=${g.points}</span>`).join("");
}

function renderTrendChart(breakdown) {
  const el = document.getElementById("trendChart");
  if (!breakdown.length) {
    el.innerHTML = `<p class="hint">Add a semester to see your TGPA/CGPA trend.</p>`;
    return;
  }
  const w = 520;
  const h = 175;
  const padX = 36;
  const padY = 22;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;
  const xFor = (i) =>
    breakdown.length === 1 ? w / 2 : padX + (i / (breakdown.length - 1)) * innerW;
  const yFor = (val) => padY + (1 - Math.max(0, Math.min(10, val)) / 10) * innerH;

  const gridLines = [0, 2, 4, 6, 8, 10]
    .map(
      (v) =>
        `<line x1="${padX}" y1="${yFor(v)}" x2="${w - padX}" y2="${yFor(v)}" stroke="currentColor" stroke-opacity="0.12" />` +
        `<text x="${padX - 8}" y="${yFor(v) + 4}" text-anchor="end" font-size="10" fill="currentColor" fill-opacity="0.55">${v}</text>`
    )
    .join("");

  const tgpaPoints = breakdown.map((b, i) => `${xFor(i)},${yFor(b.tgpa)}`).join(" ");
  const cgpaPoints = breakdown.map((b, i) => `${xFor(i)},${yFor(b.cgpaSoFar)}`).join(" ");

  const dots = breakdown
    .map(
      (b, i) =>
        `<circle cx="${xFor(i)}" cy="${yFor(b.tgpa)}" r="4.5" fill="var(--accent)" />` +
        `<text x="${xFor(i)}" y="${h - 4}" text-anchor="middle" font-size="10" fill="currentColor" fill-opacity="0.65">${b.name.replace("Semester ", "S")}</text>`
    )
    .join("");

  el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="TGPA and CGPA trend">
    ${gridLines}
    <polyline points="${cgpaPoints}" fill="none" stroke="var(--text)" stroke-opacity="0.7" stroke-width="2" stroke-dasharray="5 4" />
    <polyline points="${tgpaPoints}" fill="none" stroke="var(--accent)" stroke-width="2.5" />
    ${dots}
  </svg>`;
}

function renderPlanner(stats) {
  const target = document.getElementById("targetCgpaInput").value;
  const rem = document.getElementById("remainingCreditsInput").value;
  const res = calculateRequiredTgpa({
    currentCgpa: stats.cgpa,
    completedCredits: stats.totalCredits,
    targetCgpa: target,
    remainingCredits: rem,
  });
  const el = document.getElementById("plannerResult");
  if (!res.valid) {
    el.textContent = "Enter a target CGPA between 0 and 10 and positive remaining credits.";
    return;
  }
  if (res.status === "unreachable") {
    el.innerHTML = `To reach <strong>${Number(target).toFixed(2)}</strong> CGPA in <strong>${rem}</strong> credits, you would need <strong>${res.requiredTgpa}</strong> TGPA — above LPU's 10.0 cap. Consider raising remaining credits or lowering the target.`;
  } else if (res.status === "already-met") {
    el.innerHTML = `Target already exceeded! Even with low grades, your cumulative score comfortably beats <strong>${Number(target).toFixed(2)}</strong>.`;
  } else {
    el.innerHTML = `You need an average TGPA of <strong>${res.requiredTgpa.toFixed(2)}</strong> across your next <strong>${rem}</strong> credits to hit <strong>${Number(target).toFixed(2)}</strong> CGPA.`;
  }
}

function render() {
  const stats = computeCumulativeStats(semesters);
  document.getElementById("kpiCgpa").textContent = stats.cgpa.toFixed(2);
  document.getElementById("kpiPct").textContent = `≈ ${stats.percentageApprox.toFixed(1)}%`;
  document.getElementById("kpiCredits").textContent = String(stats.totalCredits);
  document.getElementById("kpiSems").textContent = `${semesters.length} semester${semesters.length === 1 ? "" : "s"}`;
  const latest = stats.breakdown.at(-1);
  document.getElementById("kpiLatest").textContent = latest ? latest.tgpa.toFixed(2) : "0.00";
  document.getElementById("kpiBacklogs").textContent = String(stats.totalBacklogs);

  renderTrendChart(stats.breakdown);
  renderPlanner(stats);

  const list = document.getElementById("semestersList");
  list.innerHTML = semesters
    .map((sem) => {
      const s = computeSemesterStats(sem.courses);
      const rows = sem.courses
        .map(
          (c) => `<div class="course-row" data-sem="${sem.id}" data-course="${c.id}">
            <input class="field-code" value="${escapeAttr(c.code || "")}" placeholder="Code" />
            <input class="field-title" value="${escapeAttr(c.title || "")}" placeholder="Course name" />
            <input class="field-credits" type="number" min="0.5" max="12" step="0.5" value="${c.credits}" />
            <select class="field-grade">
              ${LPU_GRADES.map((g) => `<option value="${g.label}" ${c.grade === g.label ? "selected" : ""}>${g.label} (${g.points})</option>`).join("")}
            </select>
            <button class="btn btn-sm btn-danger no-print btn-del-course" type="button" title="Remove">×</button>
          </div>`
        )
        .join("");
      return `<article class="sem-card" data-sem="${sem.id}">
        <div class="sem-head">
          <input class="sem-name" value="${escapeAttr(sem.name)}" style="max-width:200px;font-weight:700;" />
          <div class="sem-stats">
            <span>TGPA: <strong>${s.tgpa.toFixed(2)}</strong></span>
            <span>Credits: ${s.credits}</span>
            ${s.backlogs ? `<span style="color:var(--danger)">Backlogs: ${s.backlogs}</span>` : ""}
          </div>
          <div class="btn-row no-print">
            <button class="btn btn-sm btn-add-course" type="button">+ Course</button>
            <button class="btn btn-sm btn-danger btn-del-sem" type="button">Delete</button>
          </div>
        </div>
        <div class="course-table">${rows}</div>
      </article>`;
    })
    .join("");
}

function escapeAttr(str) {
  return String(str).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

document.getElementById("semestersList").addEventListener("input", (e) => {
  const semEl = e.target.closest("[data-sem]");
  if (!semEl) return;
  const sem = semesters.find((s) => s.id === semEl.dataset.sem);
  if (!sem) return;
  if (e.target.classList.contains("sem-name")) {
    sem.name = e.target.value;
    save();
    return;
  }
  const rowEl = e.target.closest("[data-course]");
  if (!rowEl) return;
  const course = sem.courses.find((c) => c.id === rowEl.dataset.course);
  if (!course) return;
  if (e.target.classList.contains("field-code")) course.code = e.target.value;
  if (e.target.classList.contains("field-title")) course.title = e.target.value;
  if (e.target.classList.contains("field-credits")) course.credits = Number(e.target.value);
  if (e.target.classList.contains("field-grade")) course.grade = e.target.value;
  save();
  if (e.target.classList.contains("field-credits") || e.target.classList.contains("field-grade")) {
    render();
  }
});

document.getElementById("semestersList").addEventListener("click", (e) => {
  const semEl = e.target.closest("[data-sem]");
  if (!semEl) return;
  const semId = semEl.dataset.sem;
  const sem = semesters.find((s) => s.id === semId);
  if (!sem) return;
  if (e.target.classList.contains("btn-add-course")) {
    sem.courses.push({ id: uid(), code: "", title: "", credits: 3, grade: "A" });
    save();
    render();
  } else if (e.target.classList.contains("btn-del-sem")) {
    semesters = semesters.filter((s) => s.id !== semId);
    save();
    render();
  } else if (e.target.classList.contains("btn-del-course")) {
    const rowEl = e.target.closest("[data-course]");
    sem.courses = sem.courses.filter((c) => c.id !== rowEl.dataset.course);
    save();
    render();
  }
});

document.getElementById("addSemesterBtn").addEventListener("click", () => {
  semesters.push({
    id: uid(),
    name: `Semester ${semesters.length + 1}`,
    courses: [{ id: uid(), code: "", title: "", credits: 3, grade: "A+" }],
  });
  save();
  render();
});

document.getElementById("resetBtn").addEventListener("click", () => {
  semesters = structuredClone(DEFAULT_SEMESTERS);
  save();
  render();
});

document.getElementById("targetCgpaInput").addEventListener("input", () => renderPlanner(computeCumulativeStats(semesters)));
document.getElementById("remainingCreditsInput").addEventListener("input", () => renderPlanner(computeCumulativeStats(semesters)));
document.getElementById("exportCsvBtn").addEventListener("click", () => downloadFile(semestersToCsv(semesters), "lpu_grades.csv", "text/csv"));
document.getElementById("exportJsonBtn").addEventListener("click", () => downloadFile(JSON.stringify(semesters, null, 2), "lpu_planner_backup.json", "application/json"));
document.getElementById("printBtn").addEventListener("click", () => window.print());

document.getElementById("importJsonInput").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (Array.isArray(data)) {
      semesters = data;
      save();
      render();
    }
  } catch {
    alert("Invalid JSON backup file.");
  }
  e.target.value = "";
});

const savedTheme = localStorage.getItem(THEME_KEY) || "dark";
document.documentElement.setAttribute("data-theme", savedTheme);
document.getElementById("themeToggle").textContent = savedTheme === "dark" ? "Light Mode" : "Dark Mode";
document.getElementById("themeToggle").addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem(THEME_KEY, next);
  document.getElementById("themeToggle").textContent = next === "dark" ? "Light Mode" : "Dark Mode";
});

renderGradeScale();
render();
