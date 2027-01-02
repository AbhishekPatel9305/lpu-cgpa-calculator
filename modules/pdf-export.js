/* Lazy-loaded offline A4 PDF export using vendored jsPDF 2.5.1 & jspdf-autotable 3.8.2 */
import { loadScript } from "./dom.js";

let pdfLibsPromise = null;

export function ensurePdfLibs() {
  if (window.jspdf && window.jspdf.jsPDF && typeof window.jspdf.jsPDF.API?.autoTable === "function") {
    return Promise.resolve();
  }
  if (!pdfLibsPromise) {
    pdfLibsPromise = loadScript("./vendor/jspdf.umd.min.js")
      .then(() => loadScript("./vendor/jspdf.plugin.autotable.min.js"))
      .catch((err) => {
        pdfLibsPromise = null;
        throw err;
      });
  }
  return pdfLibsPromise;
}

export async function exportFormattedPdfDoc({ terms, overall, dateLabel, studentProfile, getTranscriptRows }) {
  await ensurePdfLibs();
  const jsPdfLib = window.jspdf && window.jspdf.jsPDF;
  if (!jsPdfLib || typeof jsPdfLib.API?.autoTable !== "function") {
    return { ok: false, reason: "unavailable" };
  }

  const doc = new jsPdfLib({ orientation: "portrait", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const margin = 14;

  // Header band with vector brand monogram
  doc.setFillColor(20, 20, 19);
  doc.rect(0, 0, W, 28, "F");
  doc.setFillColor(201, 71, 0);
  doc.rect(0, 28, W, 1.5, "F");

  const lx = margin;
  const ly = 7.5;
  doc.setFillColor(34, 38, 46);
  doc.roundedRect(lx, ly, 12.5, 12.5, 2.2, 2.2, "F");
  doc.setFillColor(148, 163, 184);
  doc.rect(lx + 2.4, ly + 6.9, 1.9, 3.3, "F");
  doc.setFillColor(255, 255, 255);
  doc.rect(lx + 5.3, ly + 4.8, 1.9, 5.4, "F");
  doc.setFillColor(232, 106, 42);
  doc.rect(lx + 8.2, ly + 2.5, 1.9, 7.7, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14.5);
  doc.text("LPU CGPA Calculator", margin + 16, 13.2);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(205, 210, 218);
  const pdfProfile = [studentProfile.name, studentProfile.reg ? `Reg. ${studentProfile.reg}` : ""].filter(Boolean).join(" · ");
  doc.text(pdfProfile || "Unofficial Student Summary  ·  Formula: CGPA × 10", margin + 16, 19.2);
  doc.setFont("courier", "normal");
  doc.text(`Date: ${dateLabel}`, W - margin, 12.8, { align: "right" });
  doc.text("lpu-cgpa-calculator-nu.vercel.app", W - margin, 19.2, { align: "right" });

  // 4 KPI Boxes
  const boxY = 35;
  const gap = 3.5;
  const boxW = (W - margin * 2 - gap * 3) / 4;
  const kpis = [
    ["OVERALL CGPA", overall.hasData ? `${overall.cgpa.toFixed(2)} / 10` : "--"],
    ["PERCENTAGE (x10)", overall.hasData ? `${overall.percentage.toFixed(1)}%` : "--"],
    ["TOTAL CREDITS", overall.hasData ? String(overall.totalCredits) : "0"],
    ["STANDING", overall.standing.label],
  ];
  kpis.forEach(([lbl, val], i) => {
    const x = margin + i * (boxW + gap);
    doc.setFillColor(250, 249, 245);
    doc.setDrawColor(212, 212, 216);
    doc.roundedRect(x, boxY, boxW, 17, 1.5, 1.5, "FD");
    doc.setFillColor(229, 83, 0);
    doc.rect(x, boxY, 1.6, 17, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.6);
    doc.setTextColor(113, 113, 122);
    doc.text(lbl, x + 4, boxY + 5.5);
    doc.setFont("courier", "bold");
    doc.setFontSize(i === 3 ? 9.5 : 12);
    doc.setTextColor(17, 17, 16);
    doc.text(val, x + 4, boxY + 12.6);
  });

  let y = 59;
  overall.termResults.forEach((tr, idx) => {
    if (y > 258) {
      doc.addPage();
      y = 18;
    }
    const term = terms[idx] || {};
    const termLabel = tr.label || `Term ${tr.index}`;
    const title = tr.mode === "quick" ? `${termLabel} (Quick Entry)` : termLabel;
    const rightTxt = `TGPA: ${tr.valid ? tr.tgpa.toFixed(2) : "--"}   |   Credits: ${tr.credits || 0}`;

    doc.setFillColor(24, 24, 27);
    doc.roundedRect(margin, y, W - margin * 2, 7.5, 1, 1, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(255, 255, 255);
    doc.text(title, margin + 3.5, y + 5.1);
    doc.setFont("courier", "bold");
    doc.setTextColor(255, 176, 122);
    doc.text(rightTxt, W - margin - 3.5, y + 5.1, { align: "right" });

    if (tr.mode === "quick") {
      doc.autoTable({
        startY: y + 7.5,
        margin: { left: margin, right: margin },
        body: [["Previous term summary entered directly via TGPA & total credits.", tr.valid ? tr.tgpa.toFixed(2) : "--", String(tr.credits || 0)]],
        columns: [
          { header: "Summary", dataKey: 0 },
          { header: "TGPA", dataKey: 1 },
          { header: "Credits", dataKey: 2 },
        ],
        styles: { fontSize: 8.5, cellPadding: 2.8, textColor: [30, 30, 30] },
        headStyles: { fillColor: [243, 244, 246], textColor: [75, 85, 99], fontSize: 7.5 },
        theme: "grid",
      });
    } else {
      const rows = getTranscriptRows(term);
      const bodyRows = rows.length
        ? rows.map((r) => [r.name, r.credits, r.score, r.grade, r.pts])
        : [["No subjects entered", "--", "--", "--", "--"]];
      doc.autoTable({
        startY: y + 7.5,
        margin: { left: margin, right: margin },
        head: [["Subject Code / Name", "Credits", "Marks / Mode", "Grade", "Points"]],
        body: bodyRows,
        styles: { fontSize: 8.5, cellPadding: 2.6, textColor: [24, 24, 27] },
        headStyles: { fillColor: [243, 244, 246], textColor: [75, 85, 99], fontSize: 7.5, fontStyle: "bold" },
        columnStyles: {
          0: { cellWidth: 68 },
          1: { cellWidth: 20, halign: "center" },
          2: { cellWidth: 34, halign: "center" },
          3: { cellWidth: 38, halign: "center" },
          4: { cellWidth: 22, halign: "center" },
        },
        didParseCell: (data) => {
          if (data.section === "body" && data.column.index === 3) {
            const t = String(data.cell.raw || "");
            if (t.includes("Backlog") || t.includes("Reappear")) {
              data.cell.styles.textColor = [190, 18, 60];
              data.cell.styles.fontStyle = "bold";
            } else if (t.includes("Incomplete")) {
              data.cell.styles.textColor = [124, 58, 237];
              data.cell.styles.fontStyle = "bold";
            }
          }
        },
        theme: "grid",
      });
    }
    y = doc.lastAutoTable.finalY + 7;
  });

  const pageH = doc.internal.pageSize.getHeight();
  doc.setDrawColor(212, 212, 216);
  doc.line(margin, pageH - 15, W - margin, pageH - 15);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(107, 114, 128);
  const alertNote =
    overall.totalBacklogs > 0 || overall.totalFails > 0
      ? ` | Alerts: ${overall.totalBacklogs} Backlog (F/G/M), ${overall.totalFails} Reappear/Inc (E/I)`
      : "";
  doc.text(
    `Estimate based on LPU standard grade table; actual grades may vary due to relative grading.${alertNote}`,
    margin,
    pageH - 9.5
  );
  doc.text("Unofficial · LPU All Updates", W - margin, pageH - 9.5, { align: "right" });

  const fname = overall.hasData ? `LPU_Academic_Summary_${overall.cgpa.toFixed(2)}.pdf` : "LPU_Academic_Summary.pdf";
  doc.save(fname);
  return { ok: true, filename: fname };
}
