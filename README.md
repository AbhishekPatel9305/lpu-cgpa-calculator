# LPU CGPA Calculator

A fast, simple, student-built web app for **Lovely Professional University (LPU)** students. Calculate CGPA & TGPA on the 10-point scale (`CGPA × 10`), track attendance eligibility, analyze subject marks from your LPU Student Dashboard PDF or screenshot, review passing rules, preview backlog impact, and export offline A4 PDF reports — all 100% locally in your browser.

> **Disclaimer:** Student-built and **not affiliated with or endorsed by Lovely Professional University**. Calculations follow LPU's published grade table and examination circulars (`LPU/DOE/IC/220412/002`, [LPU Grading System Guide](https://happenings.lpu.in/understanding-the-grading-system-in-lpu/) — **Last verified: December 29, 2026**). Final grades may vary due to relative grading or updated university circulars. Always verify results on UMS.

**[Open the Live Website](https://lpu-cgpa-calculator-nu.vercel.app/)**

---

## Features

### 1. Calculator (`#/calculator`)
- **Clean empty state:** Shows `"Add your subjects or paste from UMS to see your CGPA."` until valid data is entered, keeping action buttons and the term form immediately ready. `Load sample data` appears only when empty.
- **Optional term selector (`Term 1`–`Term 8`):** Label each card from `Select term`, preventing duplicate selections across cards. Unnamed cards display `Term` (single) or `Term (1)`, `Term (2)` (multiple). Chosen labels appear across jump chips, charts, Copy, PDF, Print, and Backlog impact.
- **Order-independent CGPA & smart TGPA:** `CGPA` stays strictly credit-weighted across all valid terms regardless of selection or card order. `Term TGPA` tracks the highest selected term (or last card when unselected), switching to `Last valid TGPA` if that term is empty.
- **Primary actions:**
  - **Paste from UMS:** Bulk-import rows from UMS, Excel, or CSV (handles decimal credits, 0-credit `S/U/R`, marks `≤ 10`, and skipped unparseable lines). Pre-fills the term dropdown only when the pasted text explicitly states a single `Term`/`Semester`/`Sem` `1`–`8`.
  - **Add term:** Add a subject-wise term or a **Previous term** (`TGPA + credits`).
  - **Share or download:** **Copy** formatted text summary, export an offline **A4 PDF** report (vendored `jsPDF` + `jspdf-autotable`), **Print** an A4 marksheet, or add optional **Report details** (Name / Reg No.).
  - **More:** **Target planner**, **Backlog impact** (non-destructive preview of clearing an `E`/`F`/`G`/`M`/`I` or `< 40` course, capping `G` backlogs at `A / 8 pts`), **Backup** & **Restore** (strict JSON validation, preview counts, confirmation, Undo), **Collapse all terms**, and **Clear all** (with Undo).
- **View insights:** Collapsed by default and shown automatically once you have 2+ valid terms, containing the **TGPA trend** chart (with adjustable goal line) and credit-weighted **Grade mix**.

### 2. Attendance (`#/attendance`)
- Simple two-input calculator (**Classes attended**, **Total classes held**) with a plain-sentence eligibility result.
- Expandable options to customize required percentage (`50–99%`) and preview skipping the next 1–5 classes.
- Auto-saved **My subjects** log with quick **+ Present / + Absent** buttons.

### 3. Marks Analyzer (`#/checker`)
- Three numbered steps:
  1. **Upload or paste marks** — upload your LPU Student Dashboard PDF (lazy-loaded `pdf.js`) or screenshot (lazy-loaded `tesseract.js`), or paste text from `UMS → Marks Details`. Includes file type/size (`15 MB`) validation, offline checks, progress bar, cancel control, and mandatory verification before saving.
  2. **Manual entry & result** — dynamic weightage-based assessment table with pass/reappear verdict, estimated grade, criteria breakdown, and reliable clipboard copy fallback.
  3. **Reappear check** — Attendance + CA + exam-type tables with minimum required reappear/improvement score calculation.

### 4. Rules (`#/guidelines`)
- Single clean course-wise passing table (**Theory**, **Theory + Practical**, **Practical only**), short reappear note, and direct link to the official LPU Grading System Guide.
- Expandable details covering reappear weightage & patterns, backlog rules (`F`, `G`, `M`), voluntary `E → F` conversion, divisions, and Division of Examination contacts (`Ref. LPU/DOE/IC/220412/002`).

### 5. Tools (`#/tools`, alias `#/grades`)
- Three single-row tabs even on `360px` phones:
  - **End-term estimator** — estimate the ETE % needed for a target grade from your weighted internals.
  - **Marks simulator** — interactive slider mapping `0–100` marks to the standard grade table.
  - **Grade table** — complete LPU scale (`O` through `S/U`) with expandable FAQ.

---

## Design & Privacy
- **Typography & palette:** Single font (**Public Sans** `400`, `600`, `700`, cached offline by the Service Worker) with `tabular-nums`, flat surfaces, single centered panel (`max-width: 880px`), light & dark modes, and `≥ 44px` touch targets across `320px–1366px`.
- **Guided tour:** Opens automatically once for first-time visitors (stored in `lpu-tour-done-v1`) and stays replayable from the footer **Tour** button.
- **100% client-side:** Zero login, zero server uploads, zero analytics trackers. All saved data lives in your browser's `localStorage` (`lpu-cgpa-calculator-v3`, `lpu-attendance-v1`, `lpu-analyzer-v1`, `lpu-report-profile-v1`, `lpu-cgpa-theme`, `lpu-tour-done-v1`).
- **Offline ready:** Service Worker (`lpu-cgpa-suite-v54`) caches the app shell, modules, vendored PDF libraries, and `Public Sans` fonts.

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
| — | F | 0 | Fail / Backlog |
| — | G | 0 | Backlog (max A) |
| — | M | 0 | Mapped (provisional) |
| — | I | 0 | Incomplete (pending) |
| — | R | — | Resubmission (excluded from CGPA) |
| — | S / U | — | 0-credit (excluded from CGPA) |

## Calculation Formulas

- **TGPA / CGPA:** `∑(Credits × Grade Points) / ∑(Credits)`
- **Percentage Conversion:** `CGPA × 10`
- **Divisions (Transcript Note):** First with Distinction `≥ 9.0` (all courses 1st attempt) · First Division `7.0–8.99` · Regular Degree Min `≥ 5.0` · Distance Min `≥ 4.0`

---

## Project Structure

```text
index.html                  # 5-route SPA shell, inline SVG sprite & templates
style.css                   # Mobile-first Public Sans design system & A4 print CSS
style.min.css               # Minified stylesheet built via build_css.mjs
core.js                     # Pure UMD calculation, term label, parser & backup engine
analyzer.js                 # Pure UMD dynamic assessment & reappear engine
app.js                      # ES module: router, calculator, attendance, tools & modals
analyzer-ui.js              # ES module: Marks Analyzer, reappear & import UI
tour.js                     # First-visit & replayable mobile-safe tour guide
sw.js                       # Offline Service Worker (lpu-cgpa-suite-v54)
modules/
  dom.js                    # escapeHtml, fmt, copyWithFallback, loadScript
  storage.js                # Safe JSON localStorage helpers & file download
  charts.js                 # Flat SVG TGPA trend chart & grade distribution bar
  pdf-export.js             # Lazy loader & A4 PDF marksheet builder
  import-parser.js          # Lazy PDF.js & Tesseract.js text extractors
vendor/
  jspdf.umd.min.js          # Pinned jsPDF 2.5.1 (MIT)
  jspdf.plugin.autotable.min.js  # Pinned jspdf-autotable 3.8.2 (MIT)
tests/
  core.test.mjs             # Core calculation, term selector, parser & backup tests
  analyzer.test.mjs         # Real PDF subject & pattern tests
  sw.test.mjs               # Service worker caching tests
  icons.test.mjs            # Inline SVG symbol & offline asset checks
audit.mjs                   # Structural, ID binding, CSS brace, copy & punctuation audit
build_css.mjs               # CSS minifier
.github/workflows/ci.yml    # GitHub Actions syntax, tests & audit workflow
```

## Run Locally & Test

```bash
node build_css.mjs
node --test tests/*.mjs
node audit.mjs
```

Serve the folder over HTTP (e.g. VS Code Live Server or `npx serve`) so ES modules and the Service Worker load properly.

---

## Third-Party Licenses

- **`jsPDF` 2.5.1** — MIT License (`vendor/jspdf.LICENSE`)
- **`jspdf-autotable` 3.8.2** — MIT License (`vendor/jspdf-autotable.LICENSE`)
- **Font:** [Public Sans](https://fonts.google.com/specimen/Public+Sans)

---

## Links

- **Live Website:** https://lpu-cgpa-calculator-nu.vercel.app/
- **Report a Bug:** https://github.com/AbhishekPatel9305/lpu-cgpa-calculator/issues/new
- **WhatsApp Channel:** https://whatsapp.com/channel/0029VbAg5sKFy72FtpxgY22V
- **LinkedIn:** https://www.linkedin.com/in/abhishekkumar9305/
- **Instagram:** https://www.instagram.com/abhishek.patel_45

Student-built. Not affiliated with LPU.
