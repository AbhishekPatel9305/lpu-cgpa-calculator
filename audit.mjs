import fs from "node:fs";
import path from "node:path";

const base = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const html = fs.readFileSync(path.join(base, "index.html"), "utf8");
const coreJs = fs.readFileSync(path.join(base, "core.js"), "utf8");
const analyzerJs = fs.readFileSync(path.join(base, "analyzer.js"), "utf8");
const analyzerUiJs = fs.readFileSync(path.join(base, "analyzer-ui.js"), "utf8");
const appJs = fs.readFileSync(path.join(base, "app.js"), "utf8");
const css = fs.readFileSync(path.join(base, "style.css"), "utf8");
const swJs = fs.readFileSync(path.join(base, "sw.js"), "utf8");

// 1. Confirm planning & backup features are present and removed clutter elements stay gone
for (const id of ["open-planner-btn", "planner-backdrop", "target-cgpa-input", "target-rem-credits", "export-json-btn", "import-json-input", "ete-target-grade"]) {
  if (!html.includes(`id="${id}"`)) throw new Error(`Missing required element: ${id}`);
}
for (const removed of ["whatif-toggle-btn", "rp-mte-w", "rp-ete-w", "rp-output"]) {
  if (html.includes(`id="${removed}"`)) throw new Error(`Removed element still present: ${removed}`);
}

// 1b. Confirm zero old-rule history phrasing inside #view-guidelines
const guidelinesMatch = html.match(/<section[^>]*id="view-guidelines"[\s\S]*?<\/section>/i);
if (!guidelinesMatch) throw new Error("Missing #view-guidelines section");
const historyMatch = guidelinesMatch[0].match(/\b(previously|earlier|discontinued)\b/i);
if (historyMatch) throw new Error(`Found historical phrasing in Passing Rules: ${historyMatch[0]}`);
if (/4-page|4-route/i.test(html)) throw new Error("Found stale 4-page/4-route text in index.html");

// 2. Confirm Analyzer heading & controls
for (const needle of [
  "Marks Analyzer",
  "Upload or enter your marks to check your result.",
  'id="az-subject-bar"',
  'id="az-tab-regular"',
  'id="az-tab-reappear"',
  'id="az-tab-import"',
  'id="az-file-input"',
  'id="az-paste-textarea"',
  'id="az-verify-root"',
]) {
  if (!html.includes(needle)) throw new Error(`Missing Analyzer element: ${needle}`);
}
if (/id="az-pattern-banner"/.test(analyzerUiJs)) {
  throw new Error("Removed #az-pattern-banner still present in analyzer-ui.js!");
}
if (/az-tab-simulator|simulateSubject/i.test(html + analyzerJs + analyzerUiJs + css) || /What-If/i.test(analyzerJs + analyzerUiJs)) {
  throw new Error("Leftover Analyzer What-If Simulator reference found!");
}
if (/checkPassingCriteria|evaluateCoursePass/i.test(coreJs + appJs + analyzerJs + analyzerUiJs)) {
  throw new Error("Leftover dead Self-Checker function found!");
}

// 2b. Confirm NO hardcoded student test results in production analyzer.js or analyzer-ui.js
for (const code of ["CHE110", "CSE326", "ECE249", "ECE279"]) {
  if (analyzerJs.includes(code)) throw new Error(`Hardcoded subject code ${code} found in analyzer.js!`);
}

// 3. Confirm NO auto-filled "Subject ${count}" or "Subject 1" default value
if (/Subject\s*\$\{/.test(appJs)) throw new Error("Auto-fill Subject ${...} still present!");
if (!html.includes('placeholder="Write subject code e.g. CSE111"')) throw new Error("Missing CSE111 placeholder!");

// 4. Confirm exactly 5 routes (Calculator, Attendance, Analyzer, Rules, Tools)
for (const r of ["calculator", "attendance", "checker", "guidelines", "tools"]) {
  if (!html.includes(`id="view-${r}"`)) throw new Error(`Missing view-${r}`);
  if (!html.includes(`href="#/${r}"`)) throw new Error(`Missing href #/${r}`);
}

// 4b. Phase 2 UI gates: Public Sans only, zero duplicate disclaimer boxes, WhatsApp near footer, zero gradients
if (/JetBrains\+Mono|JetBrains Mono/i.test(html + css)) throw new Error("Second font JetBrains Mono found!");
if (!/Public\+Sans|Public Sans/i.test(html + css)) throw new Error("Missing Public Sans font!");
if (html.includes('class="disclaimer-box"')) throw new Error("Duplicate .disclaimer-box found!");
if (!html.includes("Student-built. Not affiliated with LPU.")) throw new Error("Missing required footer text!");
if (/linearGradient|radialGradient/i.test(html + fs.readFileSync(path.join(base, "modules/charts.js"), "utf8"))) {
  throw new Error("Unexpected gradient found in HTML/charts!");
}
const waPos = html.indexOf("community-follow-strip");
const footerPos = html.indexOf("<footer class=\"main-footer");
const calcEndPos = html.indexOf('id="view-attendance"');
if (waPos < calcEndPos || waPos > footerPos) throw new Error("WhatsApp banner must sit after views and above footer!");

// 5. CSS brace balance
let depth = 0;
for (const ch of css) {
  if (ch === "{") depth++;
  else if (ch === "}") depth--;
  if (depth < 0) throw new Error("Unbalanced CSS closing brace");
}
if (depth !== 0) throw new Error(`Unbalanced CSS braces: depth=${depth}`);

// 6. Duplicate HTML IDs & getElementById coverage
const idMatches = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const seen = new Set();
for (const id of idMatches) {
  if (seen.has(id)) throw new Error(`Duplicate HTML ID: ${id}`);
  seen.add(id);
}
const refIds = [...new Set([...appJs.matchAll(/getElementById\("([^"]+)"\)/g)].map((m) => m[1]))];
const missing = refIds.filter((id) => !seen.has(id));
if (missing.length) throw new Error(`Missing IDs referenced in app.js: ${missing.join(",")}`);

// 7. Cache-bust v=suite-26 + modules precache + assets + storage keys
for (const [needle, hay] of [
  ["data:image/jpeg;base64,/9j/", html],
  ["core.js?v=suite-53", html],
  ["analyzer.js?v=suite-37", html],
  ["app.js?v=suite-54", html],
  ["analyzer-ui.js?v=suite-54", html],
  ["tour.js?v=suite-54", html],
  ["style.min.css?v=suite-53", html],
  ["lpu-cgpa-suite-v54", swJs],
  ["./modules/dom.js", swJs],
  ["./modules/storage.js", swJs],
  ["./modules/charts.js", swJs],
  ["./modules/pdf-export.js", swJs],
  ["./modules/import-parser.js", swJs],
  ["./vendor/jspdf.umd.min.js", swJs],
  ["./vendor/jspdf.plugin.autotable.min.js", swJs],
  ["app.js?v=suite-54", swJs],
  ["analyzer.js?v=suite-37", swJs],
  ["analyzer-ui.js?v=suite-54", swJs],
  ["tour.js?v=suite-54", swJs],
  ['id="calc-empty-line"', html],
  ["Add your subjects or paste from UMS to see your CGPA.", html],
  ['id="calc-stats-wrap"', html],
  ['class="term-select"', html],
  ['id="confirm-backdrop"', html],
  ["skip-link", html],
  ["aria-current", appJs],
  ["X-Content-Type-Options", fs.readFileSync(path.join(base, "vercel.json"), "utf8")],
  ['id="replay-tour-btn"', html],
  ["lpu-tour-done-v1", fs.readFileSync(path.join(base, "tour.js"), "utf8")],
  ["LPU/DOE/IC/220412/002", html],
  ["POLICIES_LAST_VERIFIED", coreJs],
  ["data-policy-verified", html],
  ["LPU_APP_VERSION", appJs],
  ["computeReappearRequirement", coreJs],
  ["refreshLPUAnalyzer", analyzerUiJs],
  ["lpu-analyzer-v1", analyzerUiJs],
  ["lpu-cgpa-calculator-v3", appJs],
  ["lpu-attendance-v1", appJs],
  ["lpu-cgpa-theme", appJs],
]) {
  if (!hay.includes(needle)) throw new Error(`Missing ${needle}`);
}

if (/id="att-attended"[^>]*value="/.test(html) || /id="att-total"[^>]*value="/.test(html)) {
  throw new Error("Attendance input still has pre-filled fake value!");
}
if (/id="rp-[a-z-]+"[^>]*value="/.test(html)) {
  throw new Error("Quick reappear input still has pre-filled fake value!");
}

// Punctuation cleanliness on visible HTML text
const visibleText = html
  .replace(/<script[\s\S]*?<\/script>/gi, " ")
  .replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<span[^>]*data-policy-verified[^>]*><\/span>/gi, "DATE")
  .replace(/<\/?(?:strong|em|code|span|a|i|b|button)\b[^>]*>/gi, "")
  .replace(/<[^>]+>/g, " ")
  .replace(/\s+/g, " ");
const punctMatches = visibleText.match(/.{0,20}(?: ,| \.(?![a-z0-9]{2,4}\b|\d)|,,|\.\.(?!\.)).{0,20}/gi);
if (punctMatches) throw new Error(`Punctuation issues: ${JSON.stringify(punctMatches)}`);

if (/>Source<\/a>/i.test(html) || /source code on GitHub/i.test(appJs)) {
  throw new Error("Source link must be removed from HTML and About modal!");
}
console.log("AUDIT_V15_PASS", {
  routes: 5,
  analyzerEngineClean: true,
  noHardcodedSubjectsInProduction: true,
  noHistoricalRuleText: true,
  punctuationClean: true,
  uniqueIds: seen.size,
  appIdsMatched: refIds.length,
  cssBalanced: true,
});
