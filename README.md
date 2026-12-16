# LPU CGPA Calculator

A simple, responsive CGPA calculator built for Lovely Professional University (LPU) students. Add subjects across multiple terms, enter credits and marks or grades, and see your TGPA and overall CGPA update as you work.

**[Open the Live Calculator](https://lpu-cgpa-calculator-nu.vercel.app/)**

---

## Features

- **Multiple terms:** Add and manage as many terms as you need.
- **Subject-wise inputs:** Enter a subject name, credits, and either marks or a grade.
- **Live calculations:** View each term's TGPA and your overall CGPA as values change.
- **Grade reference:** Use the built-in marks-to-grade-point table.
- **Academic guidance:** Review the general subject-wise passing criteria shown on the website.
- **Automatic saving:** Your entries are saved in your browser using local storage, so they remain available on that browser until its site data is cleared.
- **Responsive interface:** Designed to work on desktop and mobile screens.
- **Reset controls:** Remove an individual subject or term, or reset the complete calculator.

## How to Use

1. Open the [LPU CGPA Calculator](https://lpu-cgpa-calculator-nu.vercel.app/).
2. In the default term, enter each subject's name and credit value.
3. Choose **Marks** to enter marks out of 100, or choose **Grade** to select a grade directly.
4. Use **Add Subject** to add more subjects to the current term.
5. Select **Add Term** to include another term.
6. Check the live TGPA for each term and the overall CGPA summary.
7. Use **Reset All** if you want to clear your calculator data.

> **Tip:** Enter the correct credits for every subject. The calculator uses credits to weight each subject's grade points.

## Grade Point Reference

The calculator currently uses the following standard reference table:

| Marks | Grade | Grade Points |
| --- | :---: | :---: |
| 90–100 | O | 10 |
| 80–89 | A+ | 9 |
| 70–79 | A | 8 |
| 60–69 | B+ | 7 |
| 50–59 | B | 6 |
| 45–49 | C | 5 |
| 40–44 | D | 4 |
| Below 40 | E | 0 |

## Calculation Method

The calculator uses a credit-weighted average of grade points:

\[
\text{TGPA} = \frac{\sum (\text{Subject Credits} \times \text{Grade Points})}{\sum \text{Subject Credits}}
\]

The overall CGPA is calculated using the same weighted-average method across the included terms and subjects:

\[
\text{CGPA} = \frac{\sum (\text{Subject Credits} \times \text{Grade Points})}{\sum \text{Subject Credits}}
\]

## Passing Criteria Reference

The website includes general guidance for these course types:

- **Theory:** At least 30% in ETE, or at least 30% combined in MTE and ETE; and at least 40% overall across the applicable components.
- **Theory + Practical:** The applicable theory requirement, at least 30% in Practical ETE, and at least 40% overall.
- **Practical-only:** At least 30% in Practical ETE and at least 40% overall, as applicable.

These are presented as a general student reference on the website. Always follow the latest course-specific instructions issued by LPU.

## Important Note

This calculator provides an **estimate** based on the grade-point table currently included in the project. Actual academic results may differ due to relative grading, course-specific rules, or updates issued by the university. Please verify important academic calculations with the latest official LPU information.

Your calculator entries are stored locally in your browser. They are not synced automatically between devices or browsers. Clearing this website's browser storage may remove saved entries.

## Built With

- HTML5
- CSS3
- Vanilla JavaScript
- [Google Fonts – Outfit](https://fonts.google.com/specimen/Outfit)
- [Font Awesome](https://fontawesome.com/)
- [canvas-confetti](https://github.com/catdad/canvas-confetti)

No framework or build step is required; the project is a static front-end website.

## Run Locally

1. Clone this repository:
   ```bash
   git clone https://github.com/AbhishekPatel9305/lpu-cgpa-calculator.git
   ```
2. Open the project folder.
3. Open `index.html` in your browser.

You can also use a local development server or the Live Server extension in Visual Studio Code.

## Project Links

- **Live Website:** https://lpu-cgpa-calculator-nu.vercel.app/
- **GitHub Repository:** https://github.com/AbhishekPatel9305/lpu-cgpa-calculator
- **LPU All Updates (WhatsApp):** https://whatsapp.com/channel/0029VbAg5sKFy72FtpxgY22V
- **Developer – GitHub:** https://github.com/AbhishekPatel9305
- **LinkedIn:** https://www.linkedin.com/in/abhishekkumar9305/
- **Instagram:** https://www.instagram.com/abhishek.patel_45

---

Made for LPU students by the **LPU ALL UPDATES Team**.
