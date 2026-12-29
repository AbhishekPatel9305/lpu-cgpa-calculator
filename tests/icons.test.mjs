import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const base = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const html = fs.readFileSync(path.join(base, "index.html"), "utf8");
const appJs = fs.readFileSync(path.join(base, "app.js"), "utf8");
const azUi = fs.readFileSync(path.join(base, "analyzer-ui.js"), "utf8");
const tourJs = fs.readFileSync(path.join(base, "tour.js"), "utf8");
const swJs = fs.readFileSync(path.join(base, "sw.js"), "utf8");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

const symbols = new Set([...html.matchAll(/<symbol id="ico-([^"]+)"/g)].map((m) => m[1]));

test("Zero Font Awesome CDN links or fa-* classes remain in HTML or JS", () => {
  assert.ok(!/font-awesome|fontawesome/i.test(html), "Found Font Awesome link in index.html");
  for (const [fname, txt] of [["index.html", html], ["app.js", appJs], ["analyzer-ui.js", azUi], ["tour.js", tourJs]]) {
    const hits = txt.match(/\b(?:fas|fab|far)\s+fa-|\bfa-[a-z0-9-]+/g);
    assert.equal(hits, null, `Leftover Font Awesome classes in ${fname}: ${JSON.stringify(hits)}`);
  }
});

test("Every static #ico-* reference matches an inline SVG symbol", () => {
  const missing = [];
  for (const [fname, txt] of [["index.html", html], ["app.js", appJs], ["analyzer-ui.js", azUi], ["tour.js", tourJs]]) {
    for (const m of txt.matchAll(/#ico-([a-z0-9-]+)/g)) {
      if (!symbols.has(m[1])) missing.push(`${fname}: #ico-${m[1]}`);
    }
  }
  assert.deepEqual(missing, [], `Missing SVG symbols: ${missing.join(", ")}`);
});

test("Every dynamic icon name defined in JS matches an inline SVG symbol", () => {
  const missing = [];
  for (const [fname, txt] of [["app.js", appJs], ["analyzer-ui.js", azUi], ["tour.js", tourJs]]) {
    for (const m of txt.matchAll(/\bicon:\s*"([a-z0-9-]+)"/g)) {
      if (!symbols.has(m[1])) missing.push(`${fname}: icon="${m[1]}"`);
    }
  }
  for (const dyn of ["check-circle", "circle-dot", "times-circle", "clock", "circle-xmark", "triangle-exclamation", "circle-info", "sun", "moon", "expand-alt", "compress-alt"]) {
    assert.ok(symbols.has(dyn), `Missing dynamic SVG symbol: ico-${dyn}`);
  }
  assert.deepEqual(missing, [], `Missing dynamic SVG symbols: ${missing.join(", ")}`);
});

test("jsPDF & autotable are vendored locally (no CDN tags) and precached in sw.js", () => {
  assert.ok(!/cdnjs\.cloudflare\.com\/ajax\/libs\/jspdf/i.test(html), "CDN jsPDF tag still in index.html");
  const vendorDir = path.join(base, "vendor");
  for (const f of ["jspdf.umd.min.js", "jspdf.LICENSE", "jspdf.plugin.autotable.min.js", "jspdf-autotable.LICENSE"]) {
    assert.ok(fs.existsSync(path.join(vendorDir, f)), `Missing vendor/${f}`);
  }
  assert.ok(swJs.includes("./vendor/jspdf.umd.min.js"), "sw.js must precache jspdf");
  assert.ok(swJs.includes("./vendor/jspdf.plugin.autotable.min.js"), "sw.js must precache jspdf-autotable");
  assert.ok(appJs.includes("./vendor/jspdf.umd.min.js"), "app.js must lazy-load vendored jspdf");
});

console.log(`\nALL ${passed} ICON & OFFLINE TEST SUITES PASSED! (${symbols.size} inline SVG symbols verified)`);
