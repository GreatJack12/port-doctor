import { analyzeLogs, compareAnalyses } from "./analyzer.js";
import { extractTextFilesFromZip } from "./zip.js";
import { SAMPLE_LOGS } from "./samples.js";
import { drawPerformanceChart, renderShareCardPng } from "./visuals.js";

const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");
const sampleButtons = document.getElementById("sampleButtons");
const pasteInput = document.getElementById("pasteInput");
const analyzePasteBtn = document.getElementById("analyzePasteBtn");
const clearBtn = document.getElementById("clearBtn");
const statusMsg = document.getElementById("statusMsg");
const resultsSection = document.getElementById("resultsSection");
const fileMeta = document.getElementById("fileMeta");
const summaryGrid = document.getElementById("summaryGrid");
const severityCounts = document.getElementById("severityCounts");
const findingsList = document.getElementById("findingsList");
const reportOutput = document.getElementById("reportOutput");
const copyReportBtn = document.getElementById("copyReportBtn");

const perfChart = document.getElementById("perfChart");
const perfBadges = document.getElementById("perfBadges");
const downloadPngBtn = document.getElementById("downloadPngBtn");
const downloadCleanLogBtn = document.getElementById("downloadCleanLogBtn");
const downloadIniBtn = document.getElementById("downloadIniBtn");
const downloadScriptBtn = document.getElementById("downloadScriptBtn");
const iniPreviewLabel = document.getElementById("iniPreviewLabel");
const iniPreview = document.getElementById("iniPreview");
const scriptPreviewLabel = document.getElementById("scriptPreviewLabel");
const scriptPreview = document.getElementById("scriptPreview");

const compareFileA = document.getElementById("compareFileA");
const compareFileB = document.getElementById("compareFileB");
const compareNameA = document.getElementById("compareNameA");
const compareNameB = document.getElementById("compareNameB");
const sampleCompareBtn = document.getElementById("sampleCompareBtn");
const compareOutput = document.getElementById("compareOutput");
const compareGrid = document.getElementById("compareGrid");
const compareNotes = document.getElementById("compareNotes");
const compareMarkdown = document.getElementById("compareMarkdown");
const copyCompareBtn = document.getElementById("copyCompareBtn");

let lastResult = null;
let lastReportMarkdown = "";
let compareResultA = null;
let compareResultB = null;
let lastCompareMarkdown = "";

function setStatus(msg, isError = false) {
  statusMsg.textContent = msg;
  statusMsg.classList.toggle("error", isError);
}

async function copyToClipboard(text, btn, defaultLabel) {
  try {
    await navigator.clipboard.writeText(text);
    btn.textContent = "Copied!";
    setTimeout(() => {
      btn.textContent = defaultLabel;
    }, 1500);
  } catch {
    btn.textContent = "Copy failed";
    setTimeout(() => {
      btn.textContent = defaultLabel;
    }, 1500);
  }
}

function triggerDownload(filename, content, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function triggerDataUrlDownload(filename, dataUrl) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function renderInlineCode(text) {
  const frag = document.createDocumentFragment();
  const parts = String(text).split(/(`[^`]+`)/g);
  for (const part of parts) {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      const code = document.createElement("code");
      code.textContent = part.slice(1, -1);
      frag.appendChild(code);
    } else {
      frag.appendChild(document.createTextNode(part));
    }
  }
  return frag;
}

async function readFilesToTextEntries(fileList) {
  const files = Array.from(fileList || []);
  const parsedFiles = [];
  for (const file of files) {
    if (file.name.toLowerCase().endsWith(".zip")) {
      const buf = await file.arrayBuffer();
      const extracted = await extractTextFilesFromZip(buf);
      parsedFiles.push(...extracted);
    } else {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let text;
      if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        text = new TextDecoder("utf-16le").decode(bytes.subarray(2));
      } else {
        text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      }
      parsedFiles.push({ name: file.name, text });
    }
  }
  return parsedFiles;
}

function renderResults(result) {
  lastResult = result;
  resultsSection.classList.remove("hidden");
  fileMeta.textContent = `${result.fileCount} file(s) • ${result.lineCount.toLocaleString()} lines`;

  const m = result.meta;
  const tiles = [
    ["Build", m.build || "Unknown"],
    ["GPU", m.gpu ? `${m.gpu}${m.vramGb ? ` (${m.vramGb} GB)` : ""}` : "Not detected"],
    ["Driver", m.driver || "Not detected"],
    ["OS / Platform", m.os || "Not detected"],
    ["Console Profile", m.consoleProfile || "Default / Unknown"],
    ["Stream Budget", m.streamBudgetMb ? `${m.streamBudgetMb} MB` : "Default"],
    ["NVIDIA Shader Heap", m.nvHeapMb ? `${m.nvHeapMb} MiB` : m.isNvidia ? "Not logged" : "N/A"],
    ["Resolution", m.outputResolution || m.swapChainResolution || "Not detected"],
    ["Upscaler / FG", [m.upscaler, m.frameGen ? `FG ${m.frameGen}` : null].filter(Boolean).join(" • ") || "Not detected"],
    [
      "Observed FPS",
      result.fpsStats
        ? `${result.fpsStats.median.toFixed(1)} med • ${result.fpsStats.onePercentLow.toFixed(1)} 1% low`
        : "No samples",
    ],
  ];

  summaryGrid.innerHTML = "";
  for (const [label, value] of tiles) {
    const tile = document.createElement("div");
    tile.className = "stat-tile";
    const l = document.createElement("div");
    l.className = "stat-label";
    l.textContent = label;
    const v = document.createElement("div");
    v.className = "stat-value";
    v.textContent = value;
    tile.append(l, v);
    summaryGrid.appendChild(tile);
  }

  // Fix-file previews & script button label
  downloadScriptBtn.textContent = `Download ${result.fixFiles.scriptName}`;
  iniPreviewLabel.textContent = result.fixFiles.optionsIniName;
  iniPreview.textContent = result.fixFiles.optionsIni;
  scriptPreviewLabel.textContent = result.fixFiles.scriptName;
  scriptPreview.textContent = result.fixFiles.scriptContent;

  // Performance badges & Canvas timeline chart
  perfBadges.innerHTML = "";
  if (result.fpsStats) {
    const addPerfBadge = (cls, text) => {
      const b = document.createElement("span");
      b.className = `sev-badge ${cls}`;
      b.textContent = text;
      perfBadges.appendChild(b);
    };
    addPerfBadge("ok", `Median ${result.fpsStats.median.toFixed(1)} fps`);
    addPerfBadge("info", `Avg ${result.fpsStats.avg.toFixed(1)} fps`);
    addPerfBadge("warning", `1% Low ${result.fpsStats.onePercentLow.toFixed(1)} fps`);
    if (result.fpsStats.stutterCount > 0) {
      addPerfBadge("critical", `${result.fpsStats.stutterCount} stutter spike(s)`);
    }
  }
  drawPerformanceChart(perfChart, result);

  const counts = { critical: 0, warning: 0, info: 0, ok: 0 };
  for (const f of result.findings) counts[f.severity] = (counts[f.severity] || 0) + 1;

  severityCounts.innerHTML = "";
  for (const sev of ["critical", "warning", "info", "ok"]) {
    if (!counts[sev]) continue;
    const badge = document.createElement("span");
    badge.className = `sev-badge ${sev}`;
    badge.textContent = `${counts[sev]} ${sev}`;
    severityCounts.appendChild(badge);
  }

  findingsList.innerHTML = "";
  for (const f of result.findings) {
    const card = document.createElement("article");
    card.className = `finding ${f.severity}`;

    const head = document.createElement("div");
    head.className = "finding-head";
    const badge = document.createElement("span");
    badge.className = `sev-badge ${f.severity}`;
    badge.textContent = f.severity;
    const title = document.createElement("span");
    title.className = "finding-title";
    title.textContent = f.title;
    head.append(badge, title);

    const summary = document.createElement("p");
    summary.className = "finding-summary";
    summary.appendChild(renderInlineCode(f.summary));

    card.append(head, summary);

    if (f.command) {
      const cmdRow = document.createElement("div");
      cmdRow.className = "cmd-row";
      const code = document.createElement("code");
      code.textContent = f.command;
      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "btn btn-ghost btn-sm";
      copyBtn.textContent = "Copy";
      copyBtn.addEventListener("click", () => copyToClipboard(f.command, copyBtn, "Copy"));
      cmdRow.append(code, copyBtn);
      card.appendChild(cmdRow);
    }

    if (f.fixes.length > 0) {
      const ul = document.createElement("ul");
      ul.className = "fix-list";
      for (const fix of f.fixes) {
        const li = document.createElement("li");
        li.appendChild(renderInlineCode(fix));
        ul.appendChild(li);
      }
      card.appendChild(ul);
    }

    if (f.evidence.length > 0) {
      const details = document.createElement("details");
      details.className = "evidence-box";
      const sum = document.createElement("summary");
      sum.textContent = `Matched log lines (${f.evidence.length})`;
      const pre = document.createElement("pre");
      pre.className = "code-block";
      pre.textContent = f.evidence.join("\n");
      details.append(sum, pre);
      card.appendChild(details);
    }

    findingsList.appendChild(card);
  }

  lastReportMarkdown = result.reportMarkdown;
  reportOutput.textContent = lastReportMarkdown;
}

function renderComparison() {
  if (!compareResultA || !compareResultB) return;
  const diff = compareAnalyses(compareResultA, compareResultB);
  compareOutput.classList.remove("hidden");
  compareGrid.innerHTML = "";

  const cards = [
    ["Median FPS", diff.metrics.medianFps, true, " fps"],
    ["Average FPS", diff.metrics.avgFps, true, " fps"],
    ["1% Low FPS", diff.metrics.onePercentLow, true, " fps"],
    ["Stutter Spikes", diff.metrics.stutters, false, ""],
    ["Median Draws/Frame", diff.metrics.medianDraws, false, ""],
  ];

  for (const [label, m, higherIsBetter, unit] of cards) {
    const tile = document.createElement("div");
    tile.className = "stat-tile";

    const l = document.createElement("div");
    l.className = "stat-label";
    l.textContent = label;

    const v = document.createElement("div");
    v.className = "stat-value";
    const beforeTxt = m.before != null ? `${m.before}${unit}` : "—";
    const afterTxt = m.after != null ? `${m.after}${unit}` : "—";
    v.textContent = `${beforeTxt} → ${afterTxt}`;

    const d = document.createElement("div");
    d.className = "muted";
    if (m.delta != null) {
      const sign = m.delta > 0 ? "+" : "";
      const pct = m.pct != null ? ` (${sign}${m.pct}%)` : "";
      d.textContent = `${sign}${m.delta}${unit}${pct}`;
      const improved = higherIsBetter ? m.delta > 0 : m.delta < 0;
      const worse = higherIsBetter ? m.delta < 0 : m.delta > 0;
      if (improved) d.className = "delta-pos";
      else if (worse) d.className = "delta-neg";
    } else {
      d.textContent = "—";
    }

    tile.append(l, v, d);
    compareGrid.appendChild(tile);
  }

  compareNotes.innerHTML = "";
  if (diff.settingsDiff.length > 0) {
    const p = document.createElement("div");
    p.innerHTML = `<strong>Settings changed:</strong> ${diff.settingsDiff
      .map((s) => `${s.label}: <code>${s.before}</code> → <code>${s.after}</code>`)
      .join(" • ")}`;
    compareNotes.appendChild(p);
  }
  if (diff.resolvedIssues.length > 0) {
    const p = document.createElement("div");
    p.className = "delta-pos";
    p.textContent = `Resolved issues: ${diff.resolvedIssues.join("; ")}`;
    compareNotes.appendChild(p);
  }
  if (diff.newIssues.length > 0) {
    const p = document.createElement("div");
    p.className = "delta-neg";
    p.textContent = `New issues: ${diff.newIssues.join("; ")}`;
    compareNotes.appendChild(p);
  }

  lastCompareMarkdown = diff.markdown;
  compareMarkdown.textContent = lastCompareMarkdown;
}

async function handleFileList(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;

  setStatus(`Reading ${files.length} file(s)...`);
  try {
    const parsedFiles = await readFilesToTextEntries(files);
    if (!parsedFiles.length) {
      setStatus("No readable .log, .txt, .ini, or .err files were found.", true);
      return;
    }
    const result = analyzeLogs(parsedFiles);
    renderResults(result);
    setStatus(`Analyzed ${result.fileCount} file(s) locally.`);
  } catch (err) {
    setStatus(`Could not read file(s): ${err.message}`, true);
  }
}

// Wire sample buttons
for (const sample of Object.values(SAMPLE_LOGS)) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn btn-ghost btn-sm";
  btn.textContent = sample.label;
  btn.addEventListener("click", () => {
    const result = analyzeLogs([{ name: sample.fileName, text: sample.text }]);
    renderResults(result);
    setStatus(`Loaded sample: ${sample.label}`);
  });
  sampleButtons.appendChild(btn);
}

// Drag-and-drop & picker
dropzone.addEventListener("click", () => fileInput.click());
dropzone.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    fileInput.click();
  }
});
fileInput.addEventListener("change", () => handleFileList(fileInput.files));

dropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropzone.classList.add("drag-over");
});
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("drag-over"));
dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzone.classList.remove("drag-over");
  handleFileList(e.dataTransfer.files);
});

// Paste actions
analyzePasteBtn.addEventListener("click", () => {
  const text = pasteInput.value.trim();
  if (!text) {
    setStatus("Paste some log text first.", true);
    return;
  }
  const result = analyzeLogs([{ name: "pasted.log", text }]);
  renderResults(result);
  setStatus("Analyzed pasted text locally.");
});

clearBtn.addEventListener("click", () => {
  pasteInput.value = "";
  fileInput.value = "";
  resultsSection.classList.add("hidden");
  lastResult = null;
  setStatus("");
});

copyReportBtn.addEventListener("click", () => {
  copyToClipboard(lastReportMarkdown, copyReportBtn, "Copy Markdown Report");
});

// Export & 1-click fix file downloads
downloadPngBtn.addEventListener("click", () => {
  if (!lastResult) return;
  const dataUrl = renderShareCardPng(lastResult);
  triggerDataUrlDownload("larp-doctor-summary.png", dataUrl);
});

downloadCleanLogBtn.addEventListener("click", () => {
  if (!lastResult) return;
  triggerDownload("play-redacted.log", lastResult.cleanLog);
});

downloadIniBtn.addEventListener("click", () => {
  if (!lastResult) return;
  triggerDownload(lastResult.fixFiles.optionsIniName, lastResult.fixFiles.optionsIni);
});

downloadScriptBtn.addEventListener("click", () => {
  if (!lastResult) return;
  triggerDownload(lastResult.fixFiles.scriptName, lastResult.fixFiles.scriptContent);
});

// A/B Compare handlers
compareFileA.addEventListener("change", async () => {
  if (!compareFileA.files?.length) return;
  const entries = await readFilesToTextEntries(compareFileA.files);
  if (!entries.length) return;
  compareResultA = analyzeLogs(entries);
  compareNameA.textContent = compareFileA.files[0].name;
  renderComparison();
});

compareFileB.addEventListener("change", async () => {
  if (!compareFileB.files?.length) return;
  const entries = await readFilesToTextEntries(compareFileB.files);
  if (!entries.length) return;
  compareResultB = analyzeLogs(entries);
  compareNameB.textContent = compareFileB.files[0].name;
  renderComparison();
});

sampleCompareBtn.addEventListener("click", () => {
  compareResultA = analyzeLogs([
    { name: SAMPLE_LOGS.nvidiaHeap.fileName, text: SAMPLE_LOGS.nvidiaHeap.text },
  ]);
  compareResultB = analyzeLogs([
    { name: SAMPLE_LOGS.nvidiaFixed.fileName, text: SAMPLE_LOGS.nvidiaFixed.text },
  ]);
  compareNameA.textContent = "Sample: RTX 4060 Before Fix (512 MiB heap + 4K mismatch)";
  compareNameB.textContent = "Sample: RTX 4060 After Fix (1024 MiB heap + 1080p)";
  renderComparison();
});

copyCompareBtn.addEventListener("click", () => {
  copyToClipboard(lastCompareMarkdown, copyCompareBtn, "Copy Benchmark Table");
});

window.addEventListener("resize", () => {
  if (lastResult && !resultsSection.classList.contains("hidden")) {
    drawPerformanceChart(perfChart, lastResult);
  }
});
