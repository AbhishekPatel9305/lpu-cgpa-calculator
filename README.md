# LPU CGPA Calculator — Unofficial Student Academic Suite

An unofficial, student-built, client-side, 5-route web suite for **Lovely Professional University (LPU)** students. Calculate TGPA & CGPA on the 10-point scale (`CGPA × 10`), track attendance eligibility, review cited passing policies, analyze subject-wise marks directly from your LPU Student Dashboard PDF or screenshot, and export offline A4 PDF marksheets.

> **Disclaimer:** This project is **unofficial and student-built** — it is **not affiliated with or endorsed by Lovely Professional University**. Calculations follow LPU's published grade table and examination circulars (`LPU/DOE/IC/220412/002`, [LPU Grading System Guide](https://happenings.lpu.in/understanding-the-grading-system-in-lpu/) — **Last verified: December 29, 2026**). Final grades may vary due to relative grading or updated university circulars. Always verify results on UMS.

**[Open the Live Website](https://lpu-cgpa-calculator-nu.vercel.app/)**

---

## Key Features

### 1. CGPA & TGPA Calculator (`#/calculator`)
- **Multiple terms & quick entry:** Add subject-wise terms (**Add Term**) or previous completed terms via TGPA & total credits (**Previous Term**).
- **Bulk UMS import:** Paste rows directly from UMS, Excel, or CSV (**Paste UMS**) — ignores leading serial numbers, supports decimal credits, and handles marks `≤ 10` accurately.
- **Target CGPA Planner:** Enter your target CGPA and remaining credits to calculate the required average TGPA (and detect mathematically impossible targets).
- **Non-destructive What-If Mode:** Experiment with hypothetical grades without changing your saved `localStorage` data; discard & restore or apply when ready.
- **Validated JSON Backup & Restore:** Export all terms, attendance courses, and analyzer data to a local JSON file, and restore with strict schema/range validation and Undo support.
- **Live academic analytics:** Animated CGPA dial, LPU percentage (`CGPA × 10`), proportional milestone meter, TGPA trend chart with adjustable goal line, and credit-weighted grade distribution.
- **Mobile-first ergonomics:** Sticky live `CGPA / TGPA / Credits` strip while entering subjects, `44px` minimum tap targets, numeric/decimal mobile keyboards (`inputmode`), and `320px–430px` clean layout.
- **Offline export suite:** Add optional Name / Reg No. (**Details**), **Copy** a formatted subject-wise summary, download a vector **A4 PDF** report (lazy-loaded **vendored `jsPDF`** + `jspdf-autotable` for full offline use), or **Print** an A4 marksheet.
- **Zero fake data:** Starts clean; **Load Sample** is strictly opt-in.

### 2. Attendance Eligibility Tracker (`#/attendance`)
- **Dynamic threshold math:** Safe-skip & recovery calculations strictly follow your configured required % (`50–99%`) instead of hardcoding `75%`.
- **Separate condonation guidance:** LPU's `65%` Medical/DL condonation floor is explained cleanly alongside custom required percentages.
- **Course-wise daily tracker:** Add subjects and tap **+ Present / + Absent** (auto-saved locally).

### 3. Passing Rules (`#/guidelines`)
- Active course-wise passing standards (**Theory**, **Theory + Practical**, **Practical Only**) rendered as a table on desktop and stacked cards on mobile.
- Concise policy reference covering the 5 reappear chances, unified 30% exam / 40 overall thresholds, reappear weightage & exam pattern rules, backlog registration (`F`, `G`, `M`), cited source links with **Last verified** date, and Division of Examination contacts (`Ref. LPU/DOE/IC/220412/002`).

### 4. LPU Academic Performance Analyzer (`#/checker`)
- **Dynamic assessment engine:** Data-driven support for Objective (MCQ), Theory, Practical (ETP), Lab, Assignment, Quiz, Viva, Project, and Mixed patterns.
- **Raw Marks vs. Actual Weightage:** Never adds raw marks across different components. Uses actual obtained weightage whenever available, or computes proportional estimates with an LPU rounding note when blank.
- **Clear Result Summary:** Verdict Hero Card (**PASS** / **REAPPEAR (E)** / **In Progress**), prominent estimated grade & points tile, 2×2 metric strip, explicit `PASS` / `FAIL` / `PENDING` checklist pills, next-step prompt, and one-click **Copy Result**.
- **Reappear & Improvement:** Logically separated E-grade reappear (retained CA/Attendance rule) and Improvement exam (configurable estimate) with previous vs. hypothetical delta, plus a collapsible quick weightage check.
- **PDF / Screenshot / Text Import:** Upload your LPU Student Dashboard PDF (lazy-loaded `pdf.js`) or screenshot (lazy-loaded `tesseract.js`), or paste UMS text directly. Deduplicates repeated pages and requires verification before importing.

### 5. Grade Point Reference (`#/grades`)
- Complete grading scale (`O`, `A+`, `A`, `B+`, `B`, `C`, `D`, `E`, `F`, `G`, `M`, `I`, `R`, `S/U`) with an interactive marks-to-grade slider and FAQs.
- **ETE Marks Needed for a Target Grade:** Estimate the ETE % required for `D` through `O` given your internal weightages and MTE score (clearly labelled as an **estimate** — relative grading may vary).

### Privacy, Accessibility & Offline Support
- **100% browser-local storage:** Zero login, zero backend, zero analytics, zero data sent anywhere.
- **Inline SVG icon sprite:** Zero Font Awesome CDN dependency — works completely offline.
- **Vendored offline PDF libraries:** Pinned `jsPDF 2.5.1` and `jspdf-autotable 3.8.2` stored in `vendor/` with MIT license files, lazy-loaded only on PDF click and precached by the Service Worker.
- **Trust & support:** Footer **About**, **Privacy**, **Tour Guide**, and **Report a bug** links.
- **Accessibility:** Skip link, `aria-current`, live regions (`aria-live`), custom confirmation dialog, keyboard quick jump (`Ctrl + K`), `Ctrl + S` local save toast, high-contrast WCAG AA muted tokens in light and dark modes, and `prefers-reduced-motion` support.

---

## Screenshots

### Desktop (Dark & Light)
| Dark Mode | Light Mode |
| :---: | :---: |
| ![LPU CGPA Calculator — Desktop Dark](screenshots/desktop-dark.png) | ![LPU CGPA Calculator — Desktop Light](screenshots/desktop-light.png) |

### Mobile (`390px`)
<p align="center">
  <img src="screenshots/mobile-390.png" alt="LPU CGPA Calculator — Mobile 390px" width="320" />
</p>

---

## Grade Scale Reference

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
- **Percentage Conversion:** `CGPA × 10`
- **Divisions (Transcript Note):** First with Distinction `≥ 9.0` (all courses 1st attempt) · First Division `7.0–8.99` · Regular Degree Min `≥ 5.0` · Distance Min `≥ 4.0`

---

## Project Structure

```text
index.html                  # 5-route SPA shell, inline SVG sprite & templates
style.css                   # Light/Dark Swiss-Editorial design system & A4 print CSS
core.js                     # Pure UMD calculation engine (CGPA, attendance, UMS parser, target CGPA, backup validator, ETE estimator)
analyzer.js                 # Pure UMD dynamic assessment pattern, weightage & reappear engine
app.js                      # ES module: router, calculator, attendance, modals, backup/restore & What-If mode
analyzer-ui.js              # ES module: Marks Analyzer, Verdict Card, Reappear/Improvement & import UI
tour.js                     # One-time first-visit interactive spotlight tour
sw.js                       # Offline Service Worker (caches only 200 OK index HTML + precached modules & vendor PDF libs)
modules/
  dom.js                    # escapeHtml, fmt, copyWithFallback, loadScript
  storage.js                # Safe JSON localStorage helpers & file download
  charts.js                 # SVG TGPA trend chart & grade distribution bar
  pdf-export.js             # Lazy loader & A4 PDF marksheet builder
  import-parser.js          # Lazy PDF.js & Tesseract.js text extractors
vendor/
  jspdf.umd.min.js          # Pinned jsPDF 2.5.1 (MIT)
  jspdf.LICENSE
  jspdf.plugin.autotable.min.js  # Pinned jspdf-autotable 3.8.2 (MIT)
  jspdf-autotable.LICENSE
tests/
  core.test.mjs             # Core calculation, parser, backup & target tests
  analyzer.test.mjs         # Real PDF subject & pattern tests
  sw.test.mjs               # Service worker error-page caching tests
  icons.test.mjs            # Inline SVG symbol & offline asset checks
.github/workflows/ci.yml    # GitHub Actions syntax, unit tests & audit workflow
audit.mjs                   # Structural, ID binding, CSS brace & punctuation audit
```

## Run Locally & Test

```bash
git clone https://github.com/AbhishekPatel9305/lpu-cgpa-calculator.git
cd lpu-cgpa-calculator
node tests/core.test.mjs
node tests/analyzer.test.mjs
node tests/sw.test.mjs
node tests/icons.test.mjs
node audit.mjs
```

Serve the folder over HTTP (e.g., VS Code Live Server or `npx serve`) so ES modules (`type="module"`) and the Service Worker load properly.

---

## Third-Party Licenses

- **`jsPDF` 2.5.1** — MIT License (see [`vendor/jspdf.LICENSE`](vendor/jspdf.LICENSE))
- **`jspdf-autotable` 3.8.2** — MIT License (see [`vendor/jspdf-autotable.LICENSE`](vendor/jspdf-autotable.LICENSE))
- **Fonts:** [Inter](https://fonts.google.com/specimen/Inter), [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans), [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono)

---

## Links

- **Live Website:** https://lpu-cgpa-calculator-nu.vercel.app/
- **Report a Bug:** https://github.com/AbhishekPatel9305/lpu-cgpa-calculator/issues/new
- **GitHub:** https://github.com/AbhishekPatel9305
- **LinkedIn:** https://www.linkedin.com/in/abhishekkumar9305/
- **Instagram:** https://www.instagram.com/abhishek.patel_45

Maintained independently for LPU students by the **LPU All Updates** team.
