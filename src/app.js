import { analyzeLogs, buildJsonReport, compareAnalyses } from "./analyzer.js";
import { extractTextFilesFromZip } from "./zip.js";
import { SAMPLE_LOGS } from "./samples.js";
import {
  BUILD_CATALOG,
  CPU_CATALOG,
  FLUXER_URL,
  GPU_CATALOG,
  PORTWATCH_BUILDS,
  buildBugIssueUrl,
  buildBugMarkdown,
  buildCommunityEntryFromResult,
  buildCommunitySubmitUrl,
  buildFluxerShareText,
  compareAgainstCommunity,
  estimateFps,
  fetchLiveCommunityRuns,
  findBuildEntry,
  findCpuEntry,
  findGpuEntry,
  summarizeBuilds,
} from "./community.js";
import { drawComparisonChart, drawPerformanceChart, renderShareCardPng } from "./visuals.js";

// Mode & header controls
const modeDiagnoseBtn = document.getElementById("modeDiagnoseBtn");
const modeEstimatorBtn = document.getElementById("modeEstimatorBtn");
const modeCommunityBtn = document.getElementById("modeCommunityBtn");
const modeCompareBtn = document.getElementById("modeCompareBtn");
const diagnoseView = document.getElementById("diagnoseView");
const estimatorView = document.getElementById("estimatorView");
const communityView = document.getElementById("communityView");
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
const buildNameInput = document.getElementById("buildNameInput");
const buildNameSuggestions = document.getElementById("buildNameSuggestions");
const quickCommunitySubmitBtn = document.getElementById("quickCommunitySubmitBtn");
const quickShareBtn = document.getElementById("quickShareBtn");
const quickFluxerBtn = document.getElementById("quickFluxerBtn");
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
const bugFinderCount = document.getElementById("bugFinderCount");
const bugFinderList = document.getElementById("bugFinderList");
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
const logFilterPills = Array.from(document.querySelectorAll("[data-filter]"));
const explorerCount = document.getElementById("explorerCount");
const logViewer = document.getElementById("logViewer");
const downloadCleanLogBtn = document.getElementById("downloadCleanLogBtn");

// Share & Report
const pngPreviewImg = document.getElementById("pngPreviewImg");
const copyPngBtn = document.getElementById("copyPngBtn");
const downloadPngBtn = document.getElementById("downloadPngBtn");
const shareFluxerBtn = document.getElementById("shareFluxerBtn");
const reportOutput = document.getElementById("reportOutput");
const copyReportBtn = document.getElementById("copyReportBtn");

// FPS Estimator
const estBuild = document.getElementById("estBuild");
const estGpu = document.getElementById("estGpu");
const estCpu = document.getElementById("estCpu");
const estRam = document.getElementById("estRam");
const estOs = document.getElementById("estOs");
const estProfile = document.getElementById("estProfile");
const estRes = document.getElementById("estRes");
const estRt = document.getElementById("estRt");
const estMedianNum = document.getElementById("estMedianNum");
const estRangeText = document.getElementById("estRangeText");
const estVerdictBadge = document.getElementById("estVerdictBadge");
const estKpiGrid = document.getElementById("estKpiGrid");
const estBuildsGrid = document.getElementById("estBuildsGrid");
const estShareText = document.getElementById("estShareText");
const copyEstTextBtn = document.getElementById("copyEstTextBtn");
const copyEstLinkBtn = document.getElementById("copyEstLinkBtn");
const shareEstFluxerBtn = document.getElementById("shareEstFluxerBtn");

// Community Board
const bestBuildsCard = document.getElementById("bestBuildsCard");
const bestBuildsGrid = document.getElementById("bestBuildsGrid");
const communityCompareBanner = document.getElementById("communityCompareBanner");
const communityCompareText = document.getElementById("communityCompareText");
const submitCommunityBtn = document.getElementById("submitCommunityBtn");
const communityFluxerBtn = document.getElementById("communityFluxerBtn");
const refreshCommunityBtn = document.getElementById("refreshCommunityBtn");
const communityLiveBadge = document.getElementById("communityLiveBadge");
const clearLocalRunsBtn = document.getElementById("clearLocalRunsBtn");
const communitySearchInput = document.getElementById("communitySearchInput");
const communityFilterPills = Array.from(document.querySelectorAll("[data-cfilter]"));
const communityTableBody = document.getElementById("communityTableBody");

const featJumpEstimator = document.getElementById("featJumpEstimator");
const featJumpCommunity = document.getElementById("featJumpCommunity");
const featJumpCompare = document.getElementById("featJumpCompare");

// Compare A/B
const compareFileA = document.getElementById("compareFileA");
const compareFileB = document.getElementById("compareFileB");
const compareNameA = document.getElementById("compareNameA");
const compareNameB = document.getElementById("compareNameB");
const sampleCompareBtn = document.getElementById("sampleCompareBtn");
const compareOutput = document.getElementById("compareOutput");
const compareChart = document.getElementById("compareChart");
const compareGrid = document.getElementById("compareGrid");
const compareNotes = document.getElementById("compareNotes");
const compareMarkdown = document.getElementById("compareMarkdown");
const copyCompareBtn = document.getElementById("copyCompareBtn");
const shareCompareFluxerBtn = document.getElementById("shareCompareFluxerBtn");

const COMMUNITY_STORAGE_KEY = "larp_doctor_community_runs_v1";

let lastResult = null;
let lastPngDataUrl = "";
let lastReportMarkdown = "";
let lastEstShareText = "";
let lastChartMeta = null;
let activeSubtab = "diagnoses";
let activeLogFilter = "all";
let activeCommunityFilter = "all";
let liveCommunityRuns = [];
let liveCommunityLoaded = false;
let highlightedLineNum = null;
let compareResultA = null;
let compareResultB = null;
let lastCompareMarkdown = "";

function setStatus(msg, isError = false) {
  statusMsg.textContent = msg;
  statusMsg.classList.toggle("error", isError);
}

function setMode(mode) {
  const modes = {
    diagnose: [modeDiagnoseBtn, diagnoseView],
    estimator: [modeEstimatorBtn, estimatorView],
    community: [modeCommunityBtn, communityView],
    compare: [modeCompareBtn, compareView],
  };
  for (const [key, [btn, view]] of Object.entries(modes)) {
    const active = key === mode;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
    view.classList.toggle("hidden", !active);
  }
  newLogBtn.classList.toggle("hidden", mode !== "diagnose" || !lastResult);
  if (mode === "community") renderCommunityBoard();
  if (mode === "estimator") renderEstimator();
}

async function copyAndOpenFluxer(text, btn, defaultLabel) {
  try {
    await navigator.clipboard.writeText(text);
    if (btn) {
      btn.textContent = "Copied! Opening Fluxer...";
      setTimeout(() => {
        btn.textContent = defaultLabel;
      }, 2000);
    }
  } catch {
    // Even if clipboard fails, still open Fluxer
  }
  window.open(FLUXER_URL, "_blank", "noopener,noreferrer");
}

function loadLocalCommunityRuns() {
  try {
    const raw = localStorage.getItem(COMMUNITY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalCommunityRun(entry) {
  if (!entry) return;
  try {
    const existing = loadLocalCommunityRuns();
    // Avoid duplicate consecutive identical entries
    const isDup =
      existing.length > 0 &&
      existing[0].gpu === entry.gpu &&
      existing[0].medianFps === entry.medianFps &&
      existing[0].onePercentLow === entry.onePercentLow;
    if (!isDup) {
      existing.unshift(entry);
      localStorage.setItem(COMMUNITY_STORAGE_KEY, JSON.stringify(existing.slice(0, 25)));
    }
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function getCurrentBuildName() {
  const typed = (buildNameInput?.value || "").trim();
  if (typed) return typed;
  if (lastResult?.meta?.build) return lastResult.meta.build;
  return "Unspecified Build";
}

function syncBuildSubmitLinks() {
  if (!lastResult) return;
  const buildName = getCurrentBuildName();
  const entry = buildCommunityEntryFromResult(lastResult, buildName);
  const url = buildCommunitySubmitUrl(entry);
  if (quickCommunitySubmitBtn) quickCommunitySubmitBtn.href = url;
  if (submitCommunityBtn) submitCommunityBtn.href = url;
  renderBugFinder(lastResult);
}

function getAllCommunityRuns() {
  return [...loadLocalCommunityRuns(), ...liveCommunityRuns];
}

async function refreshLiveCommunityFeed() {
  communityLiveBadge.className = "sev-badge info";
  communityLiveBadge.textContent = "Syncing GitHub feed...";
  try {
    liveCommunityRuns = await fetchLiveCommunityRuns();
    liveCommunityLoaded = true;
    communityLiveBadge.className = "sev-badge ok";
    communityLiveBadge.textContent =
      liveCommunityRuns.length > 0
        ? `Live GitHub Feed • ${liveCommunityRuns.length} real run(s)`
        : "Live GitHub Feed • 0 submissions yet";
  } catch {
    communityLiveBadge.className = "sev-badge warning";
    communityLiveBadge.textContent = "Offline / Local Only";
  }
  renderCommunityBoard();
}

function gpuBrandTag(gpuName) {
  const s = String(gpuName || "").toLowerCase();
  if (/nvidia|geforce|rtx|gtx/.test(s)) return ["NVIDIA", "nvidia"];
  if (/amd|radeon|rx\s*\d/.test(s)) return ["AMD", "amd"];
  if (/intel|arc/.test(s)) return ["INTEL", "intel"];
  return [null, ""];
}

function renderBestBuilds(runs) {
  if (!bestBuildsCard || !bestBuildsGrid) return;
  const summary = summarizeBuilds(runs);
  if (summary.length === 0) {
    bestBuildsCard.classList.add("hidden");
    return;
  }
  bestBuildsCard.classList.remove("hidden");
  bestBuildsGrid.innerHTML = "";

  summary.slice(0, 6).forEach((b, idx) => {
    const card = document.createElement("div");
    card.className = `build-rank-card${idx === 0 ? " top-build" : ""}`;
    const tone = b.crashRate === 0 ? "ok" : b.crashRate < 35 ? "warning" : "critical";
    card.innerHTML = `
      <div class="build-rank-head">
        <span class="build-rank-num">#${idx + 1}</span>
        <span class="sev-badge ${tone}">${b.stabilityScore}% stable</span>
      </div>
      <div class="build-rank-name"></div>
      <div class="build-rank-stats">
        <span><strong>${b.avgFps > 0 ? `${b.avgFps} fps` : "—"}</strong> avg</span>
        <span><strong>${b.avgLow > 0 ? `${b.avgLow} fps` : "—"}</strong> 1% low</span>
        <span>${b.runs} run${b.runs === 1 ? "" : "s"} • ${b.crashes} crash${b.crashes === 1 ? "" : "es"}</span>
      </div>
    `;
    card.querySelector(".build-rank-name").textContent = b.buildName;
    card.addEventListener("click", () => {
      communitySearchInput.value = b.buildName;
      renderCommunityBoard();
    });
    bestBuildsGrid.appendChild(card);
  });
}

function renderBugFinder(result) {
  if (!bugFinderList || !bugFinderCount) return;
  const bugs = result?.bugCandidates || [];
  const buildName = getCurrentBuildName();

  bugFinderCount.className = `sev-badge ${bugs.length > 0 ? (bugs.some((b) => b.severity === "critical") ? "critical" : "warning") : "ok"}`;
  bugFinderCount.textContent =
    bugs.length > 0 ? `${bugs.length} bug candidate${bugs.length === 1 ? "" : "s"} found` : "No build bugs detected";

  bugFinderList.innerHTML = "";
  if (bugs.length === 0) {
    const empty = document.createElement("div");
    empty.className = "muted";
    empty.textContent =
      "Clean log! No panics, fatal crashes, asserts, or unhandled ERROR lines were found in this build.";
    bugFinderList.appendChild(empty);
    return;
  }

  for (const bug of bugs) {
    const item = document.createElement("div");
    item.className = `bug-item ${bug.severity}`;

    const head = document.createElement("div");
    head.className = "bug-item-head";

    const left = document.createElement("div");
    left.className = "bug-item-title-row";
    const badge = document.createElement("span");
    badge.className = `sev-badge ${bug.severity}`;
    badge.textContent = bug.category;
    const countPill = document.createElement("span");
    countPill.className = "tab-pill";
    countPill.textContent = `${bug.count}× • L${bug.line}`;
    const titleEl = document.createElement("strong");
    titleEl.className = "bug-item-title";
    titleEl.textContent = bug.title;
    left.append(badge, countPill, titleEl);

    const actions = document.createElement("div");
    actions.className = "btn-group";

    const jumpBtn = document.createElement("button");
    jumpBtn.type = "button";
    jumpBtn.className = "btn btn-ghost btn-sm";
    jumpBtn.textContent = `Inspect L${bug.line}`;
    jumpBtn.addEventListener("click", () => jumpToLogLine(bug.line));

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn btn-ghost btn-sm";
    copyBtn.textContent = "Copy Bug Report";
    copyBtn.addEventListener("click", () => {
      copyToClipboard(buildBugMarkdown(bug, result, buildName), copyBtn, "Copy Bug Report");
    });

    const submitLink = document.createElement("a");
    submitLink.className = "btn btn-primary btn-sm";
    submitLink.href = buildBugIssueUrl(bug, result, buildName);
    submitLink.target = "_blank";
    submitLink.rel = "noopener noreferrer";
    submitLink.textContent = "Submit Bug ↗";

    actions.append(jumpBtn, copyBtn, submitLink);
    head.append(left, actions);

    const pre = document.createElement("pre");
    pre.className = "code-block bug-context";
    pre.textContent = bug.context;

    item.append(head, pre);
    bugFinderList.appendChild(item);
  }
}

function renderCommunityBoard() {
  if (!liveCommunityLoaded) {
    liveCommunityLoaded = true;
    refreshLiveCommunityFeed();
  }

  const allRuns = getAllCommunityRuns();
  renderBestBuilds(allRuns);
  const query = (communitySearchInput.value || "").trim().toLowerCase();

  // Compare user's latest analyzed log against real community runs
  if (lastResult) {
    const entry = buildCommunityEntryFromResult(lastResult, getCurrentBuildName());
    communityCompareBanner.classList.remove("hidden");
    if (lastResult.fpsStats && liveCommunityRuns.length > 0) {
      const cmp = compareAgainstCommunity(lastResult, liveCommunityRuns);
      const sign = cmp.deltaPct > 0 ? "+" : "";
      communityCompareText.textContent = cmp.matchedSameGpu
        ? `Build "${entry.buildName}" on ${entry.gpu} scored ${entry.medianFps} fps vs. ${cmp.peerAvgFps} fps live community average (${sign}${cmp.deltaPct}%, faster than ${cmp.percentile}% of real runs).`
        : `Build "${entry.buildName}" on ${entry.gpu} scored ${entry.medianFps} fps median (faster than ${cmp.percentile}% of live community runs).`;
    } else {
      communityCompareText.textContent = `Your "${entry.buildName}" run on ${entry.gpu} (${entry.medianFps > 0 ? `${entry.medianFps} fps` : entry.status}) is saved locally. Publish it anonymized so everyone can compare builds!`;
    }
    submitCommunityBtn.href = buildCommunitySubmitUrl(entry);
  } else {
    communityCompareBanner.classList.add("hidden");
  }

  const filtered = allRuns
    .filter((r) => {
      if (activeCommunityFilter === "live" && !r.isLive) return false;
      if (activeCommunityFilter === "local" && !r.isLocal && r.source !== "Your Run (Local)") return false;
      if (activeCommunityFilter === "crash" && r.status !== "Crash" && r.status !== "Warning") return false;
      if (!query) return true;
      const hay = `${r.buildName || ""} ${r.gpu} ${r.os} ${r.consoleProfile} ${r.upscaler} ${r.status} ${r.source} ${r.topFinding || ""}`.toLowerCase();
      return hay.includes(query);
    })
    .sort((a, b) => b.medianFps - a.medianFps);

  communityTableBody.innerHTML = "";
  if (filtered.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 7;
    td.className = "muted";
    td.textContent =
      allRuns.length === 0
        ? "No real community logs submitted yet! Drop a play.log in Diagnose Log, enter the Build / Fork name, and click 'Submit to Community Logs' to post the first real benchmark."
        : activeCommunityFilter === "live"
        ? "No live GitHub runs submitted yet—tag your build name and click 'Submit to Community Logs' to be the first!"
        : "No matching real runs found.";
    tr.appendChild(td);
    communityTableBody.appendChild(tr);
    return;
  }

  for (const r of filtered) {
    const tr = document.createElement("tr");
    if (r.isLocal || r.source === "Your Run (Local)") tr.className = "local-run";
    const statusCls = r.status === "Crash" ? "critical" : r.status === "Warning" ? "warning" : "ok";

    // Col 1: Build / Fork Name
    const tdBuild = document.createElement("td");
    const buildTag = document.createElement("span");
    buildTag.className = "build-pill";
    buildTag.textContent = r.buildName || "Unspecified Build";
    tdBuild.appendChild(buildTag);
    tr.appendChild(tdBuild);

    // Col 2: GPU + Brand tag
    const tdGpu = document.createElement("td");
    const [brandLabel, brandCls] = gpuBrandTag(r.gpu);
    if (brandLabel) {
      const tag = document.createElement("span");
      tag.className = `gpu-brand-tag ${brandCls}`;
      tag.textContent = brandLabel;
      tdGpu.appendChild(tag);
    }
    const cleanGpuName = r.gpu.replace(/^NVIDIA GeForce |^AMD Radeon /i, "");
    tdGpu.appendChild(document.createTextNode(`${cleanGpuName}${r.vramGb ? ` (${r.vramGb} GB)` : ""}`));
    tr.appendChild(tdGpu);

    // Col 3: Visual FPS bar
    const tdFps = document.createElement("td");
    tdFps.className = "fps-bar-cell";
    const top = document.createElement("div");
    top.className = "fps-bar-top";
    top.textContent = r.medianFps > 0 ? `${r.medianFps.toFixed(1)} fps` : "Crash / No FPS";
    const track = document.createElement("div");
    track.className = "fps-bar-track";
    const fill = document.createElement("div");
    fill.className = "fps-bar-fill";
    fill.style.width = `${Math.min(100, Math.round((r.medianFps / 110) * 100))}%`;
    track.appendChild(fill);
    tdFps.append(top, track);
    tr.appendChild(tdFps);

    // Col 4: 1% Low + Stutters
    const tdLow = document.createElement("td");
    tdLow.textContent = r.onePercentLow > 0 ? `${r.onePercentLow.toFixed(1)} fps (${r.stutters} spikes)` : "—";
    tr.appendChild(tdLow);

    // Col 5: OS & Profile
    const tdOs = document.createElement("td");
    tdOs.textContent = `${r.os} • ${r.consoleProfile}`;
    tr.appendChild(tdOs);

    // Col 6: Status & Top Finding
    const tdStatus = document.createElement("td");
    const badge = document.createElement("span");
    badge.className = `sev-badge ${statusCls}`;
    badge.textContent = r.status;
    tdStatus.appendChild(badge);
    if (r.topFinding) {
      const sub = document.createElement("div");
      sub.className = "comm-finding-sub";
      sub.textContent = r.topFinding;
      tdStatus.appendChild(sub);
    }
    tr.appendChild(tdStatus);

    // Col 7: Submitter (avatar + link for live GitHub runs)
    const tdSource = document.createElement("td");
    if (r.isLive && r.issueUrl) {
      const a = document.createElement("a");
      a.className = "author-cell";
      a.href = r.issueUrl;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      if (r.avatar) {
        const img = document.createElement("img");
        img.src = r.avatar;
        img.alt = r.author || "user";
        img.className = "author-avatar";
        a.appendChild(img);
      }
      a.appendChild(document.createTextNode(r.source));
      tdSource.appendChild(a);
    } else {
      tdSource.textContent = r.source;
    }
    tr.appendChild(tdSource);

    communityTableBody.appendChild(tr);
  }
}

function initEstimatorOptions() {
  if (buildNameSuggestions) {
    buildNameSuggestions.innerHTML = "";
    for (const name of PORTWATCH_BUILDS) {
      const opt = document.createElement("option");
      opt.value = name;
      buildNameSuggestions.appendChild(opt);
    }
  }
  if (estBuild) {
    estBuild.innerHTML = "";
    for (const b of BUILD_CATALOG) {
      const opt = document.createElement("option");
      opt.value = b.id;
      opt.textContent = b.name;
      if (b.id === "larpcity") opt.selected = true;
      estBuild.appendChild(opt);
    }
  }
  estGpu.innerHTML = "";
  for (const g of GPU_CATALOG) {
    const opt = document.createElement("option");
    opt.value = g.name;
    opt.textContent = `${g.name} (${g.vramGb} GB)`;
    if (g.name === "NVIDIA GeForce RTX 4060") opt.selected = true;
    estGpu.appendChild(opt);
  }
  estCpu.innerHTML = "";
  for (const c of CPU_CATALOG) {
    const opt = document.createElement("option");
    opt.value = c.name;
    opt.textContent = c.name;
    if (c.name.includes("14400F")) opt.selected = true;
    estCpu.appendChild(opt);
  }
}

function buildEstimatorHash() {
  const params = new URLSearchParams({
    build: estBuild ? estBuild.value : "larpcity",
    gpu: estGpu.value,
    cpu: estCpu.value,
    ram: estRam.value,
    os: estOs.value,
    profile: estProfile.value,
    res: estRes.value,
    rt: estRt.value,
  });
  return `#fps&${params.toString()}`;
}

function applyHashIfPresent() {
  const hash = window.location.hash || "";
  if (!hash.startsWith("#fps")) return;
  const queryPart = hash.replace(/^#fps&?/, "");
  const params = new URLSearchParams(queryPart);
  if (params.get("build") && estBuild) estBuild.value = findBuildEntry(params.get("build")).id;
  if (params.get("gpu")) estGpu.value = findGpuEntry(params.get("gpu")).name;
  if (params.get("cpu")) estCpu.value = findCpuEntry(params.get("cpu")).name;
  if (params.get("ram")) estRam.value = params.get("ram");
  if (params.get("os")) estOs.value = params.get("os") === "Linux" ? "Linux" : "Windows";
  if (params.get("profile")) estProfile.value = params.get("profile") === "series-x" ? "series-x" : "series-s";
  if (params.get("res")) estRes.value = params.get("res");
  if (params.get("rt")) estRt.value = params.get("rt") === "on" ? "on" : "off";
  setMode("estimator");
}

function renderEstimator() {
  const est = estimateFps({
    build: estBuild ? estBuild.value : "larpcity",
    gpu: estGpu.value,
    cpu: estCpu.value,
    ramGb: estRam.value,
    os: estOs.value,
    consoleProfile: estProfile.value,
    resolution: estRes.value,
    rt: estRt.value,
  });

  estMedianNum.textContent = String(est.median);
  estRangeText.textContent = `${est.build.name} • Likely range: ${est.lowRange}–${est.highRange} fps • Est. 1% low: ~${est.onePercentLow} fps`;
  estVerdictBadge.className = `sev-badge ${est.tone}`;
  estVerdictBadge.textContent = est.verdict;

  const tiles = [
    ["Estimated 1% Low", `${est.onePercentLow} fps`, "Worst 1% frame-time stability"],
    ["Recommended Profile", est.recommendedProfile, "Best balance for your VRAM"],
    ["Recommended Budget", String(est.recommendedBudget), "Larp\\options.ini stream_budget"],
    ["NVIDIA Shader Heap", est.recommendedHeap, "larp.exe nv-profile --mb"],
  ];

  estKpiGrid.innerHTML = "";
  for (const [label, value, sub] of tiles) {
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
    estKpiGrid.appendChild(tile);
  }

  if (estBuildsGrid && est.allBuildEstimates) {
    estBuildsGrid.innerHTML = "";
    const topFps = Math.max(1, est.allBuildEstimates[0]?.median || 1);
    est.allBuildEstimates.forEach((b, idx) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = `est-build-card${b.id === est.build.id ? " selected" : ""}`;
      const pct = Math.min(100, Math.round((b.median / topFps) * 100));
      card.innerHTML = `
        <div class="est-build-top">
          <span class="est-build-name"></span>
          <span class="est-build-fps">${b.median} <small>fps</small></span>
        </div>
        <div class="fps-bar-track"><div class="fps-bar-fill" style="width:${pct}%"></div></div>
        <div class="est-build-note"></div>
      `;
      card.querySelector(".est-build-name").textContent = `${idx === 0 ? "★ " : ""}${b.name}`;
      card.querySelector(".est-build-note").textContent = b.notes;
      card.addEventListener("click", () => {
        if (estBuild) {
          estBuild.value = b.id;
          renderEstimator();
          if (window.location.hash.startsWith("#fps")) {
            history.replaceState(null, "", buildEstimatorHash());
          }
        }
      });
      estBuildsGrid.appendChild(card);
    });
  }

  lastEstShareText = est.shareText;
  estShareText.textContent = lastEstShareText;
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
      fps ? `${fps.stutterCount} stutter spike(s) • worst frame ${fps.worstFrameMs.toFixed(1)} ms` : "No frame-time data",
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

  // Auto-save anonymized run locally to Community Board & sync Estimator GPU
  if (buildNameInput) {
    buildNameInput.value = m.build || buildNameInput.value || "";
  }
  const buildName = getCurrentBuildName();
  const commEntry = buildCommunityEntryFromResult(result, buildName);
  if (commEntry) {
    saveLocalCommunityRun(commEntry);
    if (quickCommunitySubmitBtn) {
      quickCommunitySubmitBtn.href = buildCommunitySubmitUrl(commEntry);
    }
  }
  renderBugFinder(result);

  if (m.gpu) {
    estGpu.value = findGpuEntry(m.gpu).name;
    if (m.isLinux) estOs.value = "Linux";
    if (m.consoleProfile === "series-x" || m.consoleProfile === "series-s") {
      estProfile.value = m.consoleProfile;
    }
  }

  // Render log explorer & default to Diagnoses tab
  renderLogExplorer();
  setSubtab("diagnoses");
}

function renderComparison() {
  if (!compareResultA || !compareResultB) return;
  const diff = compareAnalyses(compareResultA, compareResultB);
  compareOutput.classList.remove("hidden");

  requestAnimationFrame(() => {
    drawComparisonChart(compareChart, compareResultA, compareResultB);
  });

  compareGrid.innerHTML = "";

  const cards = [
    ["Median FPS", diff.metrics.medianFps, true, " fps"],
    ["Average FPS", diff.metrics.avgFps, true, " fps"],
    ["1% Low FPS", diff.metrics.onePercentLow, true, " fps"],
    ["Stutter Spikes", diff.metrics.stutters, false, ""],
    ["Median Draws/Frame", diff.metrics.medianDraws, false, ""],
  ];

  for (const [label, m, higherIsBetter, unit] of cards) {
    const card = document.createElement("div");
    card.className = "cmp-metric-card";

    const head = document.createElement("div");
    head.className = "cmp-metric-head";

    const l = document.createElement("span");
    l.className = "stat-label";
    l.textContent = label;

    const badge = document.createElement("span");
    badge.className = "sev-badge info";
    if (m.delta != null) {
      const sign = m.delta > 0 ? "+" : "";
      const pct = m.pct != null ? ` (${sign}${m.pct}%)` : "";
      badge.textContent = `${sign}${m.delta}${unit}${pct}`;
      const improved = higherIsBetter ? m.delta > 0 : m.delta < 0;
      const worse = higherIsBetter ? m.delta < 0 : m.delta > 0;
      if (improved) badge.className = "sev-badge ok";
      else if (worse) badge.className = "sev-badge critical";
    } else {
      badge.textContent = "—";
    }
    head.append(l, badge);

    const maxVal = Math.max(1, Number(m.before) || 0, Number(m.after) || 0);
    const pctA = m.before != null ? Math.round((Number(m.before) / maxVal) * 100) : 0;
    const pctB = m.after != null ? Math.round((Number(m.after) / maxVal) * 100) : 0;

    const bars = document.createElement("div");
    bars.className = "cmp-bars";
    bars.innerHTML = `
      <div class="cmp-bar-row">
        <span class="cmp-bar-label">Before</span>
        <div class="cmp-bar-track"><div class="cmp-bar-fill before" style="width:${pctA}%"></div></div>
        <span class="cmp-bar-val">${m.before != null ? `${m.before}${unit}` : "—"}</span>
      </div>
      <div class="cmp-bar-row">
        <span class="cmp-bar-label">After</span>
        <div class="cmp-bar-track"><div class="cmp-bar-fill after" style="width:${pctB}%"></div></div>
        <span class="cmp-bar-val">${m.after != null ? `${m.after}${unit}` : "—"}</span>
      </div>
    `;

    card.append(head, bars);
    compareGrid.appendChild(card);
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
modeEstimatorBtn.addEventListener("click", () => setMode("estimator"));
modeCommunityBtn.addEventListener("click", () => setMode("community"));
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
quickFluxerBtn.addEventListener("click", () => {
  if (!lastResult) return;
  copyAndOpenFluxer(buildFluxerShareText(lastResult), quickFluxerBtn, "Share to Fluxer ↗");
});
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
  triggerDataUrlDownload("port-doctor-summary.png", lastPngDataUrl);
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
    triggerDataUrlDownload("port-doctor-summary.png", lastPngDataUrl);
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

document.getElementById("downloadJsonBtn").addEventListener("click", () => {
  if (!lastResult) return;
  triggerDownload("port-doctor-report.json", buildJsonReport(lastResult), "application/json");
});

copyReportBtn.addEventListener("click", () => {
  copyToClipboard(lastReportMarkdown, copyReportBtn, "Copy Markdown Report");
});

shareFluxerBtn.addEventListener("click", () => {
  if (!lastResult) return;
  copyAndOpenFluxer(buildFluxerShareText(lastResult), shareFluxerBtn, "Copy Summary & Open Fluxer ↗");
});

// Build name tagger -> live-updates Community Submit & Bug Finder links
if (buildNameInput) {
  buildNameInput.addEventListener("input", () => syncBuildSubmitLinks());
}

// Estimator wiring
initEstimatorOptions();
for (const el of [estBuild, estGpu, estCpu, estRam, estOs, estProfile, estRes, estRt].filter(Boolean)) {
  el.addEventListener("change", () => {
    renderEstimator();
    if (window.location.hash.startsWith("#fps")) {
      history.replaceState(null, "", buildEstimatorHash());
    }
  });
}
copyEstTextBtn.addEventListener("click", () => {
  copyToClipboard(lastEstShareText, copyEstTextBtn, "Copy Estimate Text");
});
copyEstLinkBtn.addEventListener("click", () => {
  const hash = buildEstimatorHash();
  history.replaceState(null, "", hash);
  const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
  copyToClipboard(fullUrl, copyEstLinkBtn, "Copy Shareable Link");
});
shareEstFluxerBtn.addEventListener("click", () => {
  copyAndOpenFluxer(lastEstShareText, shareEstFluxerBtn, "Copy & Open Fluxer ↗");
});

// Community Board wiring
communitySearchInput.addEventListener("input", () => renderCommunityBoard());
refreshCommunityBtn.addEventListener("click", () => refreshLiveCommunityFeed());
for (const pill of communityFilterPills) {
  pill.addEventListener("click", () => {
    activeCommunityFilter = pill.dataset.cfilter || "all";
    for (const p of communityFilterPills) p.classList.toggle("active", p === pill);
    renderCommunityBoard();
  });
}
clearLocalRunsBtn.addEventListener("click", () => {
  try {
    localStorage.removeItem(COMMUNITY_STORAGE_KEY);
  } catch {
    // ignore
  }
  renderCommunityBoard();
});
communityFluxerBtn.addEventListener("click", () => {
  if (!lastResult) return;
  copyAndOpenFluxer(buildFluxerShareText(lastResult), communityFluxerBtn, "Share to Fluxer ↗");
});

// Feature strip quick-jump buttons
if (featJumpEstimator) featJumpEstimator.addEventListener("click", () => setMode("estimator"));
if (featJumpCommunity) featJumpCommunity.addEventListener("click", () => setMode("community"));
if (featJumpCompare) featJumpCompare.addEventListener("click", () => setMode("compare"));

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

shareCompareFluxerBtn.addEventListener("click", () => {
  if (!lastCompareMarkdown) return;
  copyAndOpenFluxer(lastCompareMarkdown, shareCompareFluxerBtn, "Copy & Open Fluxer ↗");
});

window.addEventListener("resize", () => {
  if (lastResult && activeSubtab === "timeline" && !resultsSection.classList.contains("hidden")) {
    lastChartMeta = drawPerformanceChart(perfChart, lastResult);
  }
  if (compareResultA && compareResultB && !compareView.classList.contains("hidden")) {
    drawComparisonChart(compareChart, compareResultA, compareResultB);
  }
});

// Initialize Estimator & check URL hash (#fps&gpu=...)
renderEstimator();
applyHashIfPresent();
