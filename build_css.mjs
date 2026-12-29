import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const base = path.dirname(fileURLToPath(import.meta.url));
const css = fs.readFileSync(path.join(base, "style.css"), "utf8");

// Safe CSS minifier: preserve quoted strings and calc() spacing while removing comments & extra whitespace
const tokens = [];
const protectedCss = css.replace(/(["'])(?:\\.|(?!\1)[^\\])*\1/g, (m) => {
  const idx = tokens.push(m) - 1;
  return `__STR_${idx}__`;
});

let min = protectedCss
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s+/g, " ")
  .replace(/\s*([{}:;,>~])\s*/g, "$1")
  .replace(/;}/g, "}")
  .trim();

min = min.replace(/__STR_(\d+)__/g, (_, i) => tokens[Number(i)]);

// Double-check brace balance
let depth = 0;
for (const ch of min) {
  if (ch === "{") depth++;
  else if (ch === "}") depth--;
  if (depth < 0) throw new Error("Unbalanced CSS closing brace in minified output!");
}
if (depth !== 0) throw new Error(`Unbalanced CSS braces in minified output: depth=${depth}`);

fs.writeFileSync(path.join(base, "style.min.css"), min, "utf8");
console.log(`Built style.min.css: ${css.length} -> ${min.length} bytes (-${Math.round((1 - min.length / css.length) * 100)}%)`);
