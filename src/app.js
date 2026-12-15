import { analyzeLogs } from "./analyzer.js";
import { extractTextFilesFromZip } from "./zip.js";
import { SAMPLE_LOGS } from "./samples.js";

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

let lastReportMarkdown = "";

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

function renderResults(result) {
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
        ? `${result.fpsStats.median.toFixed(1)} med (${result.fpsStats.min.toFixed(0)}–${result.fpsStats.max.toFixed(0)})`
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

async function handleFileList(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;

  setStatus(`Reading ${files.length} file(s)...`);
  const parsedFiles = [];

  try {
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
  setStatus("");
});

copyReportBtn.addEventListener("click", () => {
  copyToClipboard(lastReportMarkdown, copyReportBtn, "Copy Markdown Report");
});
