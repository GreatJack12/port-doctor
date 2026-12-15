import { analyzeLogs, compareAnalyses } from "./analyzer.js";
import { extractTextFilesFromZip } from "./zip.js";
import { SAMPLE_LOGS } from "./samples.js";
import { drawPerformanceChart, renderShareCardPng } from "./visuals.js";

// Mode & header controls
const modeDiagnoseBtn = document.getElementById("modeDiagnoseBtn");
const modeCompareBtn = document.getElementById("modeCompareBtn");
const diagnoseView = document.getElementById("diagnoseView");
const compareView = document.getElementById("compareView");
const newLogBtn = document.getElementById("newLogBtn");
const uploadCard = document.getElementById("uploadCard");

// Upload controls
const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");
const sampleButtons = document.getElementById("sampleButtons");
const pasteInput = document.getElementById("pasteInput");
const analyzePasteBtn = document.getElementById("analyzePasteBtn");
const clearBtn = document.getElementById("clearBtn");
const statusMsg = document.getElementById("statusMsg");

// Verdict & KPIs
const resultsSection = document.getElementById("resultsSection");
const healthRing = document.getElementById("healthRing");
const healthScoreNum = document.getElementById("healthScoreNum");
const fileMeta = document.getElementById("fileMeta");
const verdictTitle = document.getElementById("verdictTitle");
const verdictSub = document.getElementById("verdictSub");
const kpiGrid = document.getElementById("kpiGrid");
const summaryGrid = document.getElementById("summaryGrid");
const quickShareBtn = document.getElementById("quickShareBtn");
const quickCleanLogBtn = document.getElementById("quickCleanLogBtn");

// Sub-tabs
const subtabButtons = Array.from(document.querySelectorAll(".subtab"));
const tabPanels = {
  diagnoses: document.getElementById("panel-diagnoses"),
  timeline: document.getElementById("panel-timeline"),
  explorer: document.getElementById("panel-explorer"),
  share: document.getElementById("panel-share"),
};
const tabDiagCount = document.getElementById("tabDiagCount");
const tabLogCount = document.getElementById("tabLogCount");

// Diagnoses & Fix Pack
const severityCounts = document.getElementById("severityCounts");
const findingsList = document.getElementById("findingsList");
const downloadIniBtn = document.getElementById("downloadIniBtn");
const downloadScriptBtn = document.getElementById("downloadScriptBtn");
const iniPreviewLabel = document.getElementById("iniPreviewLabel");
const iniPreview = document.getElementById("iniPreview");
const scriptPreviewLabel = document.getElementById("scriptPreviewLabel");
const scriptPreview = document.getElementById("scriptPreview");

// Interactive Timeline
const perfChart = document.getElementById("perfChart");
const perfBadges = document.getElementById("perfBadges");
const chartTooltip = document.getElementById("chartTooltip");

// Log Explorer
const logSearchInput = document.getElementById("logSearchInput");
const logFilterPills = Array.from(document.querySelectorAll(".filter-pill"));
const explorerCount = document.getElementById("explorerCount");
const logViewer = document.getElementById("logViewer");
const downloadCleanLogBtn = document.getElementById("downloadCleanLogBtn");

// Share & Report
const pngPreviewImg = document.getElementById("pngPreviewImg");
const copyPngBtn = document.getElementById("copyPngBtn");
const downloadPngBtn = document.getElementById("downloadPngBtn");
const reportOutput = document.getElementById("reportOutput");
const copyReportBtn = document.getElementById("copyReportBtn");

// Compare A/B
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
let lastPngDataUrl = "";
let lastReportMarkdown = "";
let lastChartMeta = null;
let activeSubtab = "diagnoses";
let activeLogFilter = "all";
let highlightedLineNum = null;
let compareResultA = null;
let compareResultB = null;
let lastCompareMarkdown = "";

function setStatus(msg, isError = false) {
  statusMsg.textContent = msg;
  statusMsg.classList.toggle("error", isError);
}

function setMode(mode) {
  const isDiagnose = mode === "diagnose";
  modeDiagnoseBtn.classList.toggle("active", isDiagnose);
  modeDiagnoseBtn.setAttribute("aria-selected", String(isDiagnose));
  modeCompareBtn.classList.toggle("active", !isDiagnose);
  modeCompareBtn.setAttribute("aria-selected", String(!isDiagnose));
  diagnoseView.classList.toggle("hidden", !isDiagnose);
  compareView.classList.toggle("hidden", isDiagnose);
  newLogBtn.classList.toggle("hidden", !isDiagnose || !lastResult);
}

function setSubtab(tabName) {
  activeSubtab = tabName;
  for (const btn of subtabButtons) {
    const isActive = btn.dataset.tab === tabName;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", String(isActive));
  }
  for (const [key, panel] of Object.entries(tabPanels)) {
    panel.classList.toggle("hidden", key !== tabName);
    panel.classList.toggle("active", key === tabName);
  }
  if (tabName === "timeline" && lastResult) {
    // Wait one frame so canvas clientWidth is measured after becoming visible
    requestAnimationFrame(() => {
      lastChartMeta = drawPerformanceChart(perfChart, lastResult);
    });
  }
  if (tabName === "share" && lastResult && !lastPngDataUrl) {
    lastPngDataUrl = renderShareCardPng(lastResult);
    pngPreviewImg.src = lastPngDataUrl;
  }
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

function renderLogExplorer() {
  if (!lastResult) return;
  const query = logSearchInput.value.trim().toLowerCase();
  const lines = lastResult.cleanLines || [];
  const filtered = lines.filter((item) => {
    if (activeLogFilter !== "all" && item.level !== activeLogFilter) return false;
    if (query && !item.text.toLowerCase().includes(query)) return false;
    return true;
  });

  const maxRender = 450;
  const slice = filtered.slice(0, maxRender);
  explorerCount.textContent =
    filtered.length > maxRender
      ? `Showing first ${maxRender} of ${filtered.length.toLocaleString()} matching lines (refine search to narrow down).`
      : `Showing ${filtered.length.toLocaleString()} of ${lines.length.toLocaleString()} lines.`;

  logViewer.innerHTML = "";
  const frag = document.createDocumentFragment();
  let scrollTarget = null;

  for (const item of slice) {
    const row = document.createElement("div");
    row.className = `log-row ${item.level}${item.num === highlightedLineNum ? " highlight" : ""}`;
    row.dataset.line = String(item.num);

    const ln = document.createElement("span");
    ln.className = "log-ln";
    ln.textContent = String(item.num);

    const txt = document.createElement("span");
    txt.textContent = item.text;

    row.append(ln, txt);
    frag.appendChild(row);
    if (item.num === highlightedLineNum) scrollTarget = row;
  }

  logViewer.appendChild(frag);
  if (scrollTarget) {
    scrollTarget.scrollIntoView({ block: "center", behavior: "smooth" });
  }
}

function jumpToLogLine(lineNum) {
  highlightedLineNum = lineNum;
  activeLogFilter = "all";
  logSearchInput.value = "";
  for (const p of logFilterPills) p.classList.toggle("active", p.dataset.filter === "all");
  setSubtab("explorer");
  renderLogExplorer();
}

function renderResults(result) {
  lastResult = result;
  lastPngDataUrl = "";
  highlightedLineNum = null;

  uploadCard.classList.add("hidden");
  resultsSection.classList.remove("hidden");
  newLogBtn.classList.remove("hidden");

  // Verdict Banner
  const hs = result.healthScore;
  healthRing.className = `health-ring ${hs.tone}`;
  healthScoreNum.textContent = String(hs.score);
  fileMeta.textContent = `${result.fileNames.join(", ")} • ${result.lineCount.toLocaleString()} lines`;
  verdictTitle.textContent = hs.label;
  verdictSub.textContent = result.findings[0]
    ? result.findings[0].title
    : "No fatal issues detected.";

  // Top 4 bold KPIs
  const m = result.meta;
  const fps = result.fpsStats;
  const topKpis = [
    [
      "Median FPS",
      fps ? `${fps.median.toFixed(1)} fps` : "No samples",
      fps ? `Avg ${fps.avg.toFixed(1)} • Range ${fps.min.toFixed(0)}–${fps.max.toFixed(0)}` : "crashes.log / startup only",
    ],
    [
      "1% Low FPS",
      fps ? `${fps.onePercentLow.toFixed(1)} fps` : "—",
      fps ? `${fps.stutterCount} stutter spike(s) detected` : "No frame-time data",
    ],
    [
      "GPU & VRAM",
      m.gpu || "Not detected",
      [m.vramGb ? `${m.vramGb} GB VRAM` : null, m.os].filter(Boolean).join(" • ") || "OS unknown",
    ],
    [
      "Active Issues",
      hs.criticalCount > 0
        ? `${hs.criticalCount} Critical`
        : hs.warningCount > 0
          ? `${hs.warningCount} Warning(s)`
          : "0 Critical",
      hs.criticalCount > 0 ? "1-click fix pack ready below" : "All checks clear",
    ],
  ];

  kpiGrid.innerHTML = "";
  for (const [label, value, sub] of topKpis) {
    const tile = document.createElement("div");
    tile.className = "kpi-tile";
    const l = document.createElement("div");
    l.className = "stat-label";
    l.textContent = label;
    const v = document.createElement("div");
    v.className = "kpi-value";
    v.textContent = value;
    const s = document.createElement("div");
    s.className = "kpi-sub";
    s.textContent = sub;
    tile.append(l, v, s);
    kpiGrid.appendChild(tile);
  }

  // Secondary full specs drawer
  const specItems = [
    ["Build", m.build || "Unknown"],
    ["Driver", m.driver || "Not detected"],
    ["Console Profile", m.consoleProfile || "Default"],
    ["Stream Budget", m.streamBudgetMb ? `${m.streamBudgetMb} MB` : "Auto / Default"],
    ["NVIDIA Shader Heap", m.nvHeapMb ? `${m.nvHeapMb} MiB` : m.isNvidia ? "Not logged" : "N/A"],
    ["Resolution", m.outputResolution || m.swapChainResolution || "Not detected"],
    ["Upscaler / FG", [m.upscaler, m.frameGen ? `FG ${m.frameGen}` : null].filter(Boolean).join(" • ") || "Not detected"],
    ["Median Draws/Frame", result.drawStats ? `${result.drawStats.median} (peak ${result.drawStats.max})` : "Not logged"],
  ];

  summaryGrid.innerHTML = "";
  for (const [label, value] of specItems) {
    const item = document.createElement("div");
    item.className = "spec-item";
    const l = document.createElement("div");
    l.className = "stat-label";
    l.textContent = label;
    const v = document.createElement("div");
    v.className = "spec-val";
    v.textContent = value;
    item.append(l, v);
    summaryGrid.appendChild(item);
  }

  // Tab counts
  tabDiagCount.textContent = String(result.findings.length);
  tabLogCount.textContent = result.lineCount.toLocaleString();

  // Fix-file previews & script button label
  downloadScriptBtn.textContent = `Download ${result.fixFiles.scriptName}`;
  iniPreviewLabel.textContent = result.fixFiles.optionsIniName;
  iniPreview.textContent = result.fixFiles.optionsIni;
  scriptPreviewLabel.textContent = result.fixFiles.scriptName;
  scriptPreview.textContent = result.fixFiles.scriptContent;

  // Performance badges
  perfBadges.innerHTML = "";
  if (fps) {
    const addPerfBadge = (cls, text) => {
      const b = document.createElement("span");
      b.className = `sev-badge ${cls}`;
      b.textContent = text;
      perfBadges.appendChild(b);
    };
    addPerfBadge("ok", `Median ${fps.median.toFixed(1)} fps`);
    addPerfBadge("info", `Avg ${fps.avg.toFixed(1)} fps`);
    addPerfBadge("warning", `1% Low ${fps.onePercentLow.toFixed(1)} fps`);
    if (fps.stutterCount > 0) {
      addPerfBadge("critical", `${fps.stutterCount} stutter spike(s)`);
    }
  }

  // Findings list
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

  // Render log explorer & default to Diagnoses tab
  renderLogExplorer();
  setSubtab("diagnoses");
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
    tile.className = "kpi-tile";

    const l = document.createElement("div");
    l.className = "stat-label";
    l.textContent = label;

    const v = document.createElement("div");
    v.className = "kpi-value";
    const beforeTxt = m.before != null ? `${m.before}${unit}` : "—";
    const afterTxt = m.after != null ? `${m.after}${unit}` : "—";
    v.textContent = `${beforeTxt} → ${afterTxt}`;

    const d = document.createElement("div");
    d.className = "kpi-sub";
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
    setStatus("");
  } catch (err) {
    setStatus(`Could not read file(s): ${err.message}`, true);
  }
}

// Wire top mode tabs & New Log toggle
modeDiagnoseBtn.addEventListener("click", () => setMode("diagnose"));
modeCompareBtn.addEventListener("click", () => setMode("compare"));
newLogBtn.addEventListener("click", () => {
  uploadCard.classList.toggle("hidden");
  if (!uploadCard.classList.contains("hidden")) {
    uploadCard.scrollIntoView({ behavior: "smooth", block: "start" });
  }
});

// Wire sub-tabs
for (const btn of subtabButtons) {
  btn.addEventListener("click", () => setSubtab(btn.dataset.tab));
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
});

clearBtn.addEventListener("click", () => {
  pasteInput.value = "";
  fileInput.value = "";
  resultsSection.classList.add("hidden");
  uploadCard.classList.remove("hidden");
  newLogBtn.classList.add("hidden");
  lastResult = null;
  setStatus("");
});

// Quick actions in Verdict Banner
quickShareBtn.addEventListener("click", () => setSubtab("share"));
quickCleanLogBtn.addEventListener("click", () => {
  if (!lastResult) return;
  triggerDownload("play-redacted.log", lastResult.cleanLog);
});

// Interactive Chart hover & click-to-jump
perfChart.addEventListener("mousemove", (e) => {
  if (!lastResult || !lastChartMeta || !lastChartMeta.points.length) return;
  const rect = perfChart.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const { points, pad, plotW } = lastChartMeta;
  const ratio = Math.max(0, Math.min(1, (mx - pad.left) / Math.max(1, plotW)));
  const idx = Math.round(ratio * (points.length - 1));
  const pt = points[idx];
  if (!pt) return;

  drawPerformanceChart(perfChart, lastResult, { hoverIndex: idx });
  chartTooltip.classList.remove("hidden");
  chartTooltip.innerHTML = [
    `<strong>${pt.fps.toFixed(1)} fps</strong> (${pt.ms.toFixed(1)} ms)`,
    pt.draws != null ? `${pt.draws.toLocaleString()} draws/frame` : null,
    `Line ${pt.line} • click to inspect`,
  ]
    .filter(Boolean)
    .join("<br>");

  const tipW = chartTooltip.offsetWidth || 160;
  const left = Math.min(rect.width - tipW - 10, Math.max(10, mx + 12));
  chartTooltip.style.left = `${left}px`;
  chartTooltip.style.top = "12px";
});

perfChart.addEventListener("mouseleave", () => {
  chartTooltip.classList.add("hidden");
  if (lastResult && activeSubtab === "timeline") {
    lastChartMeta = drawPerformanceChart(perfChart, lastResult);
  }
});

perfChart.addEventListener("click", (e) => {
  if (!lastResult || !lastChartMeta || !lastChartMeta.points.length) return;
  const rect = perfChart.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const { points, pad, plotW } = lastChartMeta;
  const ratio = Math.max(0, Math.min(1, (mx - pad.left) / Math.max(1, plotW)));
  const idx = Math.round(ratio * (points.length - 1));
  const pt = points[idx];
  if (pt) jumpToLogLine(pt.line);
});

// Log Explorer search & filter pills
logSearchInput.addEventListener("input", () => {
  highlightedLineNum = null;
  renderLogExplorer();
});
for (const pill of logFilterPills) {
  pill.addEventListener("click", () => {
    activeLogFilter = pill.dataset.filter;
    highlightedLineNum = null;
    for (const p of logFilterPills) p.classList.toggle("active", p === pill);
    renderLogExplorer();
  });
}

// Export & 1-click fix file downloads
downloadPngBtn.addEventListener("click", () => {
  if (!lastResult) return;
  if (!lastPngDataUrl) lastPngDataUrl = renderShareCardPng(lastResult);
  triggerDataUrlDownload("larp-doctor-summary.png", lastPngDataUrl);
});

copyPngBtn.addEventListener("click", async () => {
  if (!lastResult) return;
  if (!lastPngDataUrl) lastPngDataUrl = renderShareCardPng(lastResult);
  try {
    const res = await fetch(lastPngDataUrl);
    const blob = await res.blob();
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    copyPngBtn.textContent = "Copied PNG! Paste in Discord";
    setTimeout(() => {
      copyPngBtn.textContent = "Copy PNG to Clipboard";
    }, 2000);
  } catch {
    // Fallback if clipboard image API is blocked on file://
    triggerDataUrlDownload("larp-doctor-summary.png", lastPngDataUrl);
    copyPngBtn.textContent = "Downloaded PNG instead";
    setTimeout(() => {
      copyPngBtn.textContent = "Copy PNG to Clipboard";
    }, 2000);
  }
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

copyReportBtn.addEventListener("click", () => {
  copyToClipboard(lastReportMarkdown, copyReportBtn, "Copy Markdown Report");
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
  if (lastResult && activeSubtab === "timeline" && !resultsSection.classList.contains("hidden")) {
    lastChartMeta = drawPerformanceChart(perfChart, lastResult);
  }
});
