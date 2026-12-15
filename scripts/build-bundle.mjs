import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const sources = ["src/zip.js", "src/analyzer.js", "src/samples.js", "src/community.js", "src/visuals.js", "src/app.js"];

function stripModuleSyntax(code) {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm, "")
    .replace(/^\s*export\s+(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm, "");
}

const parts = [
  "// Auto-generated classic browser bundle so index.html works over both file:// and https://",
  "(function () {",
  '  "use strict";',
];

for (const rel of sources) {
  const raw = fs.readFileSync(path.join(root, rel), "utf8");
  parts.push(`\n  // --- ${rel} ---`);
  parts.push(stripModuleSyntax(raw));
}

parts.push("})();\n");

fs.writeFileSync(path.join(root, "app.js"), parts.join("\n"), "utf8");
console.log("Built app.js successfully.");
