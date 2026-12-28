# LPU Academic Planner — TGPA, CGPA & Target Calculator

Fast, zero-dependency academic planner tailored for **Lovely Professional University (LPU)** students using the 10-point grading scale (`O=10` to `P=4`, `F=0`).

## Features
- **Multi-semester tracker:** Add, rename, and delete semesters & courses with live weighted TGPA/CGPA and backlog count.
- **What-if target planner:** Calculate the exact average TGPA needed across remaining credits to reach your target CGPA.
- **Interactive SVG trend chart:** Term TGPA vs cumulative CGPA progression.
- **Backup & print:** Auto-saves to `localStorage`, exports CSV & JSON, imports JSON backups, and prints cleanly to PDF.
- **Dark / Light theme** & responsive mobile layout.
- **Automated Node.js tests & GitHub Actions CI.**

## Run Locally / Tests

Open `index.html` in any browser (or serve with `npx serve .`).

```bash
node --test tests/calc.test.mjs
```
