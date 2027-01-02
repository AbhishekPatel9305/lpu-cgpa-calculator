/* Lazy-loaded client-side PDF & Screenshot OCR extraction for Marks Analyzer */
import { loadScript } from "./dom.js";

const PDFJS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const PDFJS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
const TESS_CDN = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
export const MAX_IMPORT_BYTES = 15 * 1024 * 1024;

function checkAborted(signal) {
  if (signal?.aborted) {
    const err = new Error("Import cancelled.");
    err.name = "AbortError";
    throw err;
  }
}

function ensureOnline(label) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error(`You are offline — ${label} needs internet once to load. You can paste UMS text directly instead.`);
  }
}

export function validateImportFile(file) {
  if (!file) return { ok: false, message: "No file selected." };
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  const isImg = /^image\/(png|jpeg|jpg|webp)$/i.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
  if (!isPdf && !isImg) {
    return { ok: false, message: "Unsupported file type. Upload a .pdf, .png, .jpg, or .webp file." };
  }
  if (file.size === 0) {
    return { ok: false, message: "This file appears to be empty." };
  }
  if (file.size > MAX_IMPORT_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return { ok: false, message: `File is too large (${mb} MB). Please upload a file under 15 MB.` };
  }
  return { ok: true, kind: isPdf ? "pdf" : "image" };
}

export async function extractTextFromPdf(file, onProgress, signal) {
  checkAborted(signal);
  if (!window.pdfjsLib) {
    ensureOnline("the PDF reader");
    onProgress?.("Loading PDF reader (runs locally)...", 8);
    await loadScript(PDFJS_CDN, "Could not load the PDF reader. Check your internet connection or paste UMS text.");
  }
  checkAborted(signal);
  const pdfjsLib = window.pdfjsLib;
  if (!pdfjsLib) throw new Error("PDF reader unavailable.");
  pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;

  onProgress?.("Opening PDF...", 18);
  const buf = await file.arrayBuffer();
  checkAborted(signal);

  let pdf;
  try {
    pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  } catch (err) {
    if (err?.name === "PasswordException") {
      throw new Error("This PDF is password-protected. Unlock it first or paste the text from UMS.");
    }
    throw new Error("Could not read this PDF file. It may be corrupted — try downloading it again or paste the text.");
  }

  const chunks = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    checkAborted(signal);
    const pct = Math.min(95, Math.round(20 + (p / pdf.numPages) * 75));
    onProgress?.(`Reading PDF page ${p} of ${pdf.numPages}...`, pct);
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
  const text = chunks.join("\n").trim();
  if (!text) {
    throw new Error("No selectable text found in this PDF. Try uploading a clear screenshot or paste the text from UMS.");
  }
  onProgress?.("Parsing marks...", 98);
  return text;
}

export async function extractTextFromImage(file, onProgress, signal) {
  checkAborted(signal);
  if (!window.Tesseract) {
    ensureOnline("the screenshot OCR engine");
    onProgress?.("Loading OCR engine (first run takes a few seconds)...", 10);
    await loadScript(TESS_CDN, "Could not load the OCR engine. Check your internet connection or paste UMS text.");
  }
  checkAborted(signal);
  if (!window.Tesseract) throw new Error("OCR engine unavailable.");

  const res = await window.Tesseract.recognize(file, "eng", {
    logger: (m) => {
      if (signal?.aborted) return;
      if (m.status === "loading language traineddata") {
        onProgress?.("Preparing OCR model...", 22);
      } else if (m.status === "initializing api") {
        onProgress?.("Starting text scan...", 30);
      } else if (m.status === "recognizing text") {
        const pct = Math.min(96, Math.round(32 + (m.progress || 0) * 64));
        onProgress?.(`Scanning screenshot... ${Math.round((m.progress || 0) * 100)}%`, pct);
      }
    },
  });
  checkAborted(signal);
  const text = (res?.data?.text || "").trim();
  if (!text) {
    throw new Error("No readable text found in this image. Try a sharper screenshot or paste UMS text directly.");
  }
  onProgress?.("Parsing marks...", 98);
  return text;
}
