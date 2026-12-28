# LPU Academic Planner — TGPA, CGPA & Target Calculator

Fast, zero-dependency academic planner tailored for **Lovely Professional University (LPU)** students using the 10-point grading scale (`O=10` to `P=4`, `F=0`).

## Features
- **Multi-semester tracker:** Add, rename, and delete semesters & courses with live weighted TGPA/CGPA and backlog count.
- **What-if target planner:** Calculate the exact average TGPA needed across remaining credits to reach your target CGPA.
- **Interactive SVG trend chart:** Term TGPA vs cumulative CGPA progression.
- **Backup & print:** Auto-saves to `localStorage`, exports CSV & JSON, imports JSON backups, and prints cleanly to PDF.
- **Dark / Light theme** & responsive mobile layout.
- **Automated Node.js tests & GitHub Actions CI.**
- **Vercel Web Analytics:** Integrated analytics tracking for visitor insights.

## Development

### Install dependencies
```bash
npm install
```

### Run development server
```bash
npm run dev
```

### Build for production
```bash
npm run build
```

### Run tests
```bash
npm test
```

## Deployment

This project is configured for deployment on Vercel with automatic builds. The build process uses Vite to bundle the application and includes Vercel Web Analytics for tracking.
