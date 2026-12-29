/* Lazy-loaded client-side PDF & Screenshot OCR extraction for Marks Analyzer */
import { loadScript } from "./dom.js";

const PDFJS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const PDFJS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
const TESS_CDN = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";

export async function extractTextFromPdf(file, onStatus) {
  onStatus?.(`<svg class="ico ico-spinner ico-spin" aria-hidden="true"><use href="#ico-spinner"></use></svg> Loading PDF reader (runs locally in your browser)...`);
  await loadScript(PDFJS_CDN, "Could not load PDF reader library (check internet connection).");
  const pdfjsLib = window.pdfjsLib;
  if (!pdfjsLib) throw new Error("PDF reader unavailable.");
  pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;

  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  const chunks = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    onStatus?.(`<svg class="ico ico-spinner ico-spin" aria-hidden="true"><use href="#ico-spinner"></use></svg> Reading PDF page ${p} of ${pdf.numPages}...`);
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const lines = new Map();
    for (const item of tc.items) {
      if (!item.str || !item.str.trim()) continue;
      const y = Math.round(item.transform[5] / 4) * 4;
      if (!lines.has(y)) lines.set(y, []);
      lines.get(y).push({ x: item.transform[4], text: item.str.trim() });
    }
    const sortedYs = [...lines.keys()].sort((a, b) => b - a);
    for (const y of sortedYs) {
      const rowItems = lines.get(y).sort((a, b) => a.x - b.x);
      chunks.push(rowItems.map((i) => i.text).join(" "));
    }
  }
  return chunks.join("\n");
}

export async function extractTextFromImage(file, onStatus) {
  onStatus?.(`<svg class="ico ico-spinner ico-spin" aria-hidden="true"><use href="#ico-spinner"></use></svg> Loading OCR engine (first run takes a few seconds)...`);
  await loadScript(TESS_CDN, "Could not load OCR engine (check internet connection).");
  if (!window.Tesseract) throw new Error("OCR engine unavailable.");
  const res = await window.Tesseract.recognize(file, "eng", {
    logger: (m) => {
      if (m.status === "recognizing text") {
        onStatus?.(`<svg class="ico ico-spinner ico-spin" aria-hidden="true"><use href="#ico-spinner"></use></svg> Scanning screenshot... ${Math.round((m.progress || 0) * 100)}%`);
      }
    },
  });
  return res?.data?.text || "";
}
