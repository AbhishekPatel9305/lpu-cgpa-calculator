# LPU CGPA Calculator — Academic Suite

A fast, client-side, 5-route web suite built for **Lovely Professional University (LPU)** students. Calculate TGPA & CGPA on the official 10-point scale (`CGPA × 10`), track 75% attendance eligibility, review active passing policies, and analyze subject-wise marks directly from your LPU Student Dashboard PDF or screenshot.

**[Open the Live Website](https://lpu-cgpa-calculator-nu.vercel.app/)**

---

## Key Features

### 1. CGPA & TGPA Calculator (`#/calculator`)
- **Multiple terms & quick entry:** Add subject-wise terms (**Add Term**) or previous completed terms via TGPA & total credits (**Previous Term**).
- **Bulk UMS import:** Paste rows directly from UMS, Excel, or CSV (**Paste UMS**) with live preview before importing.
- **Live academic analytics:** Animated CGPA dial, official LPU percentage (`CGPA × 10`), proportional milestone meter, TGPA trend chart with adjustable goal line, and credit-weighted grade distribution.
- **4-credit relative-curve preview:** Displays an indicative buffer alongside standard table calculations.
- **Official export suite:** Add optional Name / Reg No. (**Details**), **Copy** a formatted subject-wise summary, download a vector **A4 PDF** report (`jsPDF`), or **Print** an A4 marksheet.
- **Zero fake data:** Starts clean; **Load Sample** is strictly opt-in.

### 2. Attendance Eligibility Tracker (`#/attendance`)
- **75% safe-skip & recovery math:** Check how many classes you can miss or must attend consecutively.
- **Zone indicators:** Eligible (`≥ 75%`), Medical / DL Condonation (`65–74.9%`), and Detained Risk (`< 65%`), plus indicative bonus marks tier.
- **Course-wise daily tracker:** Add subjects and tap **+ Present / + Absent** (auto-saved locally).

### 3. Passing Rules (`#/guidelines`)
- Active course-wise passing standards (**Theory**, **Theory + Practical**, **Practical Only**) rendered as a table on desktop and stacked cards on mobile.
- Concise policy reference covering the 5 reappear chances, unified 30% exam / 40 overall thresholds, reappear weightage & exam pattern rules, backlog registration (`F`, `G`, `M`), and official Division of Examination contacts (`Ref. LPU/DOE/IC/220412/002`).

### 4. LPU Academic Performance Analyzer (`#/checker`)
- **Dynamic assessment engine:** Data-driven support for Objective (MCQ), Theory, Practical (ETP), Lab, Assignment, Quiz, Viva, Project, and Mixed patterns (e.g., Objective MTE + ETE, Objective ETE-only without Mid Term, Objective + Theory combined, Practical-only ETP).
- **Raw Marks vs. Actual Weightage:** Never adds raw marks across different components. Uses actual obtained weightage whenever available, or computes proportional estimates with an LPU rounding note when blank.
- **Clear Result Summary:** Verdict Hero Card (**PASS** / **REAPPEAR (E)** / **In Progress**), prominent estimated grade & points tile, 2×2 metric strip, explicit `PASS` / `FAIL` / `PENDING` checklist pills, smart next-step prompt, and one-click **Copy Result**.
- **Target Marks Planner:** Calculates exact weighted and raw marks needed across remaining components.
- **Reappear & Improvement:** Logically separated E-grade reappear (official retained CA/Attendance rule) and Improvement exam (configurable estimate) with previous vs. hypothetical delta, plus a collapsible quick weightage check.
- **PDF / Screenshot / Text Import:** Upload your LPU Student Dashboard PDF (lazy-loaded `pdf.js`) or screenshot (lazy-loaded `tesseract.js`), or paste UMS text directly. Deduplicates repeated pages and shows a mandatory verification table highlighting uncertain fields before importing.

### 5. Grade Point Reference (`#/grades`)
- Complete official grading scale (`O`, `A+`, `A`, `B+`, `B`, `C`, `D`, `E`, `F`, `G`, `M`, `I`, `R`, `S/U`) with an interactive marks-to-grade slider and FAQs.

### Experience & Polish
- **One-time first-visit Tour Guide:** Spotlight walkthrough on desktop and smart top/bottom sheet on mobile (replayable anytime from the footer **Tour Guide** button).
- **Light & Dark themes**, keyboard quick jump (`Ctrl + K`), responsive mobile bottom nav, **PWA offline support** via Service Worker, and 100% browser-local storage (`localStorage` — no login or backend).

---

## Official LPU Grade Scale

| Marks | Grade | Points | Meaning |
| --- | :---: | :---: | --- |
| 90–100 | O | 10 | Outstanding |
| 80–89 | A+ | 9 | Excellent |
| 70–79 | A | 8 | Very Good |
| 60–69 | B+ | 7 | Good |
| 50–59 | B | 6 | Above Average |
| 45–49 | C | 5 | Average |
| 40–44 | D | 4 | Marginal (Pass) |
| Below 40 | E | 0 | Reappear (5 chances) |
| — | F | 0 | Fail / Backlog (Attendance or UMC) |
| — | G | 0 | Backlog (5 chances exhausted; max A) |
| — | M | 0 | Mapped (unstudied / provisional) |
| — | I | 0 | Incomplete (result pending) |
| — | R | — | Resubmission (excluded from CGPA) |
| — | S / U | — | Satisfactory / Unsatisfactory (0-cr; excluded) |

## Calculation Formulas

- **TGPA / CGPA:** `∑(Credits × Grade Points) / ∑(Credits)`
- **Official Percentage:** `CGPA × 10`
- **Divisions (Transcript Rule):** First with Distinction `≥ 9.0` (all courses 1st attempt) · First Division `7.0–8.99` · Regular Degree Min `≥ 5.0` · Distance Min `≥ 4.0`

---

## Tech Stack

- **HTML5, CSS3, Vanilla JavaScript** (modular, zero build step)
- **Fonts:** [Inter](https://fonts.google.com/specimen/Inter), [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans), [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono)
- **Icons:** [Font Awesome 6](https://fontawesome.com/)
- **Exports & Parsing:** `jsPDF` + `jspdf-autotable` (A4 PDF export), lazy-loaded `pdf.js` (client-side PDF import), lazy-loaded `tesseract.js` (client-side screenshot OCR)
- **PWA:** `manifest.webmanifest` + `sw.js` offline cache

---

## Project Structure

- `index.html` — 5-route SPA shell & templates
- `style.css` — Light/Dark Swiss-Editorial design system & A4 print stylesheet
- `core.js` — CGPA, TGPA, attendance, UMS paste parser & transcript engine
- `analyzer.js` — Dynamic assessment pattern, weightage, target & reappear engine
- `app.js` — Main router, calculator UI, attendance tracker, PDF/print & modals
- `analyzer-ui.js` — Marks Analyzer, Verdict Card, Reappear/Improvement & import UI
- `tour.js` — One-time first-visit interactive spotlight tour
- `sw.js` — Offline Service Worker
- `tests/` — Automated Node.js unit test suites (`core.test.mjs`, `analyzer.test.mjs`)

## Run Locally & Test

```bash
git clone https://github.com/AbhishekPatel9305/lpu-cgpa-calculator.git
cd lpu-cgpa-calculator
node tests/core.test.mjs
node tests/analyzer.test.mjs
```

Open `index.html` using any static server (e.g., VS Code Live Server) to test Service Worker and ES features.

---

## Links

- **Live Website:** https://lpu-cgpa-calculator-nu.vercel.app/
- **GitHub:** https://github.com/AbhishekPatel9305
- **LinkedIn:** https://www.linkedin.com/in/abhishekkumar9305/
- **Instagram:** https://www.instagram.com/abhishek.patel_45

---

> **Disclaimer:** Calculations are unofficial estimates based on LPU's standard grade table and published examination rules (`LPU/DOE/IC/220412/002`). Final grades may vary due to relative grading or updated university circulars. Always verify official results on UMS. All data stays strictly in your browser's local storage.

Maintained for LPU students by the **LPU All Updates** team.
