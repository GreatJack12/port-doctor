// Community Benchmarks & PC FPS Estimator
// 100% local & privacy-first (localStorage for your own runs + 1-click GitHub Issue submission for global sharing).

export const REPO_URL = "https://github.com/GreatJack12/port-doctor";
export const COMMUNITY_ISSUES_API = "https://api.github.com/repos/GreatJack12/port-doctor/issues?state=open&per_page=50";
export const FLUXER_URL = "https://fluxer.gg/AIsq2bg7";

// All real PortWatch builds (ordered by Lab report volume from portwatch-vi.xyz/api/lab/samples)
export const PORTWATCH_BUILDS = [
  "LarpCity",
  "vodka",
  "larp-amd",
  "VIctory-xmem",
  "MiniXS",
  "victory-bogdy",
  "Gimmzy",
  "vodka-rdna",
  "JustCity",
  "ReVive",
  "larp-xmem",
  "victory-rx580",
  "kestrel-next",
  "DarlingLucia",
  "kilo-nvidia",
  "Smoothlarp",
  "clancy-larp",
  "yotikz",
  "fatality",
  "VIctory-SandBar",
  "thanos-larp",
  "Flint-VI",
  "DelusionFix",
  "port-gellhorn",
  "vcrr",
  "victory-sauque1",
  "ctavi",
  "Palmline",
  "ravana",
  "VIvid-8GB",
  "K0rruptt",
  "larp-amd-rx6000-21x9-custom",
  "LimberDev-main",
  "bandaid",
  "larp-amd-rdna1",
  "GTA-VI-PORT-LATOR",
  "vigilante",
  "nocx",
  "VI-AIO",
  "Kestrel",
  "Port.live",
  "miamiVice",
  "hyperport",
  "ProjectMattia",
  "sixmoon2",
  "Boxon",
  "Omega-VI",
  "tequila",
  "RadeonVI",
];

// Real PortWatch Lab builds (calibrated from portwatch-vi.xyz/api/lab/samples)
export const BUILD_CATALOG = [
  { id: "larpcity", name: "LarpCity", factor: 1.0, amdBonus: 1.0, notes: "Most tested main build (1,500+ Lab reports)" },
  { id: "vodka", name: "vodka", factor: 1.15, amdBonus: 1.02, notes: "High-FPS fork (890+ Lab reports)" },
  { id: "larp-amd", name: "larp-amd", factor: 1.06, amdBonus: 1.10, notes: "AMD-tuned LarpCity fork (700+ Lab reports)" },
  { id: "victory-xmem", name: "VIctory-xmem", factor: 0.96, amdBonus: 1.04, notes: "Memory-focused Victory build (240+ Lab reports)" },
  { id: "minixs", name: "MiniXS", factor: 1.06, amdBonus: 1.0, notes: "Lightweight Series-S focused build (210+ Lab reports)" },
  { id: "victory-bogdy", name: "victory-bogdy", factor: 1.02, amdBonus: 1.02, notes: "Victory community branch (100+ Lab reports)" },
  { id: "gimmzy", name: "Gimmzy", factor: 0.94, amdBonus: 1.0, notes: "Community port fork (90+ Lab reports)" },
  { id: "vodka-rdna", name: "vodka-rdna", factor: 1.12, amdBonus: 1.12, notes: "AMD RDNA-optimized vodka fork (75+ Lab reports)" },
  { id: "justcity", name: "JustCity", factor: 0.86, amdBonus: 0.98, notes: "Alternative port build (50+ Lab reports)" },
  { id: "revive", name: "ReVive", factor: 1.18, amdBonus: 1.02, notes: "High-throughput ReVive build (48+ Lab reports)" },
  { id: "larp-xmem", name: "larp-xmem", factor: 1.07, amdBonus: 1.0, notes: "Extended-memory LarpCity branch (43+ Lab reports)" },
  { id: "darlinglucia", name: "DarlingLucia", factor: 0.98, amdBonus: 1.0, notes: "Community fork (36+ Lab reports)" },
  { id: "victory-rx580", name: "victory-rx580", factor: 0.88, amdBonus: 1.12, notes: "Legacy Polaris / RX 580 compatibility build" },
];

// Real GPU baselines (median FPS on LarpCity at 1440p->4K Lab standard, no frame gen — calibrated from portwatch-vi.xyz/api/lab/samples)
export const GPU_CATALOG = [
  { name: "NVIDIA GeForce RTX 5090", vendor: "nvidia", vramGb: 32, baseFps: 42 },
  { name: "NVIDIA GeForce RTX 5080", vendor: "nvidia", vramGb: 16, baseFps: 33 },
  { name: "NVIDIA GeForce RTX 5070 Ti", vendor: "nvidia", vramGb: 16, baseFps: 29 },
  { name: "NVIDIA GeForce RTX 5070", vendor: "nvidia", vramGb: 12, baseFps: 27 },
  { name: "NVIDIA GeForce RTX 4090", vendor: "nvidia", vramGb: 24, baseFps: 31 },
  { name: "NVIDIA GeForce RTX 4080 Super", vendor: "nvidia", vramGb: 16, baseFps: 28 },
  { name: "NVIDIA GeForce RTX 4080", vendor: "nvidia", vramGb: 16, baseFps: 26 },
  { name: "NVIDIA GeForce RTX 4070 Ti Super", vendor: "nvidia", vramGb: 16, baseFps: 26 },
  { name: "NVIDIA GeForce RTX 4070 Ti", vendor: "nvidia", vramGb: 12, baseFps: 24 },
  { name: "NVIDIA GeForce RTX 4070 Super", vendor: "nvidia", vramGb: 12, baseFps: 26 },
  { name: "NVIDIA GeForce RTX 4070", vendor: "nvidia", vramGb: 12, baseFps: 25 },
  { name: "NVIDIA GeForce RTX 4060 Ti 16GB", vendor: "nvidia", vramGb: 16, baseFps: 23 },
  { name: "NVIDIA GeForce RTX 4060 Ti 8GB", vendor: "nvidia", vramGb: 8, baseFps: 22 },
  { name: "NVIDIA GeForce RTX 4060", vendor: "nvidia", vramGb: 8, baseFps: 20 },
  { name: "NVIDIA GeForce RTX 4060 Laptop", vendor: "nvidia", vramGb: 8, baseFps: 18 },
  { name: "NVIDIA GeForce RTX 3090", vendor: "nvidia", vramGb: 24, baseFps: 25 },
  { name: "NVIDIA GeForce RTX 3080", vendor: "nvidia", vramGb: 10, baseFps: 25 },
  { name: "NVIDIA GeForce RTX 3070 Ti", vendor: "nvidia", vramGb: 8, baseFps: 21 },
  { name: "NVIDIA GeForce RTX 3070", vendor: "nvidia", vramGb: 8, baseFps: 20 },
  { name: "NVIDIA GeForce RTX 3060 Ti", vendor: "nvidia", vramGb: 8, baseFps: 20 },
  { name: "NVIDIA GeForce RTX 3060 12GB", vendor: "nvidia", vramGb: 12, baseFps: 18 },
  { name: "NVIDIA GeForce RTX 3050", vendor: "nvidia", vramGb: 8, baseFps: 17 },
  { name: "NVIDIA GeForce RTX 2080 Ti", vendor: "nvidia", vramGb: 11, baseFps: 22 },
  { name: "NVIDIA GeForce RTX 2060 Super", vendor: "nvidia", vramGb: 8, baseFps: 15 },
  { name: "AMD Radeon RX 9070 XT", vendor: "amd", vramGb: 16, baseFps: 34 },
  { name: "AMD Radeon RX 9070", vendor: "amd", vramGb: 16, baseFps: 30 },
  { name: "AMD Radeon RX 7900 XTX", vendor: "amd", vramGb: 24, baseFps: 35 },
  { name: "AMD Radeon RX 7900 XT", vendor: "amd", vramGb: 20, baseFps: 31 },
  { name: "AMD Radeon RX 7800 XT", vendor: "amd", vramGb: 16, baseFps: 28 },
  { name: "AMD Radeon RX 7700 XT", vendor: "amd", vramGb: 12, baseFps: 25 },
  { name: "AMD Radeon RX 7600", vendor: "amd", vramGb: 8, baseFps: 21 },
  { name: "AMD Radeon RX 6800 XT", vendor: "amd", vramGb: 16, baseFps: 26 },
  { name: "AMD Radeon RX 6700 XT", vendor: "amd", vramGb: 12, baseFps: 24 },
  { name: "AMD Radeon RX 6600", vendor: "amd", vramGb: 8, baseFps: 20 },
  { name: "AMD Radeon RX 580", vendor: "amd", vramGb: 8, baseFps: 12 },
  { name: "Intel Arc B580", vendor: "intel", vramGb: 12, baseFps: 13 },
  { name: "Intel Arc A770", vendor: "intel", vramGb: 16, baseFps: 12 },
];

export const CPU_CATALOG = [
  { name: "AMD Ryzen 7 9800X3D", factor: 1.14 },
  { name: "AMD Ryzen 7 7800X3D", factor: 1.10 },
  { name: "AMD Ryzen 9 9950X", factor: 1.08 },
  { name: "AMD Ryzen 7 9700X", factor: 1.05 },
  { name: "AMD Ryzen 5 7600X", factor: 1.02 },
  { name: "AMD Ryzen 7 5800X3D", factor: 1.02 },
  { name: "AMD Ryzen 7 5700X", factor: 0.96 },
  { name: "AMD Ryzen 5 5600X", factor: 0.94 },
  { name: "AMD Ryzen 5 3600", factor: 0.85 },
  { name: "Intel Core Ultra 9 285K", factor: 1.09 },
  { name: "Intel Core Ultra 7 265K", factor: 1.06 },
  { name: "Intel Core i9-14900K", factor: 1.09 },
  { name: "Intel Core i7-14700K", factor: 1.06 },
  { name: "Intel Core i5-14600K", factor: 1.03 },
  { name: "Intel Core i5-14400F", factor: 0.99 },
  { name: "Intel Core i7-13700K", factor: 1.04 },
  { name: "Intel Core i5-13600K", factor: 1.02 },
  { name: "Intel Core i5-13400F", factor: 0.97 },
  { name: "Intel Core i7-12700K", factor: 1.00 },
  { name: "Intel Core i5-12400F", factor: 0.95 },
  { name: "Intel Core i7-10700K", factor: 0.89 },
];

// Kept empty by default — Community Logs only displays real player-submitted runs (no fake seed rows).
export const SEED_BENCHMARKS = [];

export function findBuildEntry(name) {
  if (!name) return BUILD_CATALOG[0];
  const norm = String(name).toLowerCase().trim();
  return (
    BUILD_CATALOG.find((b) => b.id === norm || b.name.toLowerCase() === norm) ||
    BUILD_CATALOG.find((b) => b.name.toLowerCase().includes(norm) || norm.includes(b.id)) ||
    BUILD_CATALOG[0]
  );
}

export function findGpuEntry(name) {
  if (!name) return GPU_CATALOG.find((g) => g.name.endsWith("RTX 4060")) || GPU_CATALOG[0];
  const norm = String(name).toLowerCase().replace(/\s+/g, " ").trim();
  const exact = GPU_CATALOG.find((g) => g.name.toLowerCase() === norm);
  if (exact) return exact;
  const partial = GPU_CATALOG.find(
    (g) => g.name.toLowerCase().includes(norm) || norm.includes(g.name.toLowerCase().replace(/^nvidia geforce |^amd radeon /i, ""))
  );
  return partial || GPU_CATALOG.find((g) => g.name.endsWith("RTX 4060")) || GPU_CATALOG[0];
}

export function findCpuEntry(name) {
  if (!name) return CPU_CATALOG.find((c) => c.name.includes("14400F")) || CPU_CATALOG[0];
  const norm = String(name).toLowerCase().replace(/\s+/g, " ").trim();
  return (
    CPU_CATALOG.find((c) => c.name.toLowerCase() === norm) ||
    CPU_CATALOG.find((c) => c.name.toLowerCase().includes(norm) || norm.includes(c.name.toLowerCase().replace(/^intel |^amd /i, ""))) ||
    CPU_CATALOG.find((c) => c.name.includes("14400F"))
  );
}

export function estimateFps(config) {
  const gpu = findGpuEntry(config.gpu);
  const cpu = findCpuEntry(config.cpu);
  const build = findBuildEntry(config.build);
  const ramGb = Number(config.ramGb) || 16;
  const os = config.os === "Linux" ? "Linux" : "Windows";
  const rt = config.rt === "on" || config.rt === true;
  const consoleProfile = config.consoleProfile === "series-x" ? "series-x" : "series-s";
  const resolution = config.resolution || "1440p";

  const calcForBuild = (b) => {
    // Baseline is real PortWatch Lab median at 1440p->4K, no frame gen
    let fps = gpu.baseFps * cpu.factor * b.factor;
    if (gpu.vendor === "amd" && b.amdBonus) fps *= b.amdBonus;

    // Resolution scaling relative to 1440p Lab standard
    if (resolution === "1080p") fps *= 1.18;
    else if (resolution === "4k") fps *= 0.78;

    // Console profile (Series S runs lighter internal target than Series X)
    if (consoleProfile === "series-s") fps *= 1.07;
    else fps *= 0.96;

    // Ray tracing cost (calibrated from real Lab off vs on deltas)
    if (rt) {
      fps *= gpu.vendor === "nvidia" ? 0.91 : 0.88;
      if (gpu.vramGb <= 8) fps *= 0.87;
    }

    // RAM pressure
    if (ramGb <= 8) fps *= 0.76;
    else if (ramGb <= 12) fps *= 0.88;
    else if (ramGb >= 32) fps *= 1.04;

    // Linux / Proton slight vkd3d overhead (smaller on AMD RADV)
    if (os === "Linux") fps *= gpu.vendor === "amd" ? 0.97 : 0.92;

    // Low-VRAM penalty at 1440p/4K
    if (gpu.vramGb <= 8 && resolution !== "1080p") {
      fps *= 0.91;
    }

    return Math.max(5, Math.round(fps * 10) / 10);
  };

  const median = calcForBuild(build);
  const lowRange = Math.max(4, Math.round(median * 0.78));
  const highRange = Math.round(median * 1.24);
  const onePercentLow = Math.max(3, Math.round(median * (ramGb <= 12 || gpu.vramGb <= 8 ? 0.54 : 0.64) * 10) / 10);

  let verdict = "Console-Grade 30+ FPS";
  let tone = "ok";
  if (median < 15) {
    verdict = "Struggling (<15 FPS)";
    tone = "critical";
  } else if (median < 22) {
    verdict = "Heavy / Low FPS (15–21 FPS)";
    tone = "warning";
  } else if (median < 30) {
    verdict = "Playable (22–29 FPS)";
    tone = "info";
  }

  const allBuildEstimates = BUILD_CATALOG.slice(0, 8)
    .map((b) => ({
      id: b.id,
      name: b.name,
      median: calcForBuild(b),
      notes: b.notes,
    }))
    .sort((a, b) => b.median - a.median);

  const recommendedProfile = gpu.vramGb <= 8 || median < 26 ? "series-s" : "series-x";
  const recommendedBudget = gpu.vramGb <= 6 ? 1500 : gpu.vramGb <= 12 ? 2500 : "Auto (default)";
  const recommendedHeap = gpu.vendor === "nvidia" ? (gpu.vramGb <= 8 ? "1024 MiB" : "2048 MiB") : "N/A (AMD/Intel)";

  const shareText = [
    `🎮 **PortWatch-Calibrated FPS Estimate (${build.name}) — ${gpu.name} + ${cpu.name}**`,
    `• **Estimated FPS:** **${median} fps** (likely range **${lowRange}–${highRange} fps**, 1% low ~**${onePercentLow} fps**) — _${verdict}_`,
    `• **Config:** ${ramGb} GB RAM | ${os} | ${resolution} | ${consoleProfile} | RT ${rt ? "On" : "Off"} (no frame gen)`,
    `• **Fastest Build for Your PC:** **${allBuildEstimates[0].name}** (~${allBuildEstimates[0].median} fps)`,
    `• **Recommended:** \`--console ${recommendedProfile}\`, \`stream_budget = ${recommendedBudget}\`${gpu.vendor === "nvidia" ? `, \`nv-profile --mb ${gpu.vramGb <= 8 ? 1024 : 2048}\`` : ""}`,
    ``,
    `⭐ Estimate your PC or diagnose \`play.log\` for free — please star the repo: ${REPO_URL}`,
  ].join("\n");

  return {
    build,
    gpu,
    cpu,
    ramGb,
    os,
    rt,
    consoleProfile,
    resolution,
    median,
    lowRange,
    highRange,
    onePercentLow,
    verdict,
    tone,
    allBuildEstimates,
    recommendedProfile,
    recommendedBudget,
    recommendedHeap,
    shareText,
  };
}

export function buildCommunityEntryFromResult(result, buildName = "") {
  if (!result) return null;
  const m = result.meta;
  const hasCritical = result.findings.some((f) => f.severity === "critical");
  const hasWarning = result.findings.some((f) => f.severity === "warning");
  const cleanBuild = String(buildName || m.build || "Unspecified Build").trim().slice(0, 64);
  return {
    id: `local-${Date.now()}`,
    buildName: cleanBuild || "Unspecified Build",
    gpu: m.gpu || "Unknown GPU",
    vramGb: m.vramGb || null,
    os: m.os || "Unknown OS",
    consoleProfile: m.consoleProfile || "default",
    upscaler: m.upscaler || "None",
    medianFps: result.fpsStats ? Math.round(result.fpsStats.median * 10) / 10 : 0,
    onePercentLow: result.fpsStats ? Math.round(result.fpsStats.onePercentLow * 10) / 10 : 0,
    stutters: result.fpsStats ? result.fpsStats.stutterCount : 0,
    status: hasCritical ? "Crash" : hasWarning ? "Warning" : "Healthy",
    topFinding: result.findings[0]?.title || "No Known Fatal Crash Signatures Found",
    healthScore: result.healthScore?.score ?? 100,
    source: "Your Run (Local)",
    isLocal: true,
  };
}

export function parseCommunityIssue(issue) {
  if (!issue || issue.pull_request || typeof issue.body !== "string") return null;
  const jsonMatch = issue.body.match(/```json\s*([\s\S]*?)```/i);
  if (!jsonMatch) return null;
  try {
    const data = JSON.parse(jsonMatch[1]);
    if (!data || typeof data.gpu !== "string") return null;
    const medianFps = Number(data.medianFps);
    const onePercentLow = Number(data.onePercentLow);
    if (Number.isNaN(medianFps) || medianFps < 0 || medianFps > 1000) return null;

    const author = issue.user?.login || "community";
    const buildName = String(data.buildName || data.build || "larpcity/larp").trim().slice(0, 64);
    return {
      id: `gh-${issue.number}`,
      buildName: buildName || "larpcity/larp",
      gpu: String(data.gpu).slice(0, 64),
      vramGb: data.vramGb != null ? Number(data.vramGb) : null,
      os: String(data.os || "Unknown OS").slice(0, 48),
      consoleProfile: String(data.consoleProfile || "default").slice(0, 24),
      upscaler: String(data.upscaler || "None").slice(0, 24),
      medianFps: Math.round(medianFps * 10) / 10,
      onePercentLow: Number.isNaN(onePercentLow) ? 0 : Math.round(onePercentLow * 10) / 10,
      stutters: Number.isFinite(Number(data.stutters)) ? Number(data.stutters) : 0,
      status: ["Crash", "Warning", "Healthy"].includes(data.status) ? data.status : "Healthy",
      topFinding: data.topFinding ? String(data.topFinding).slice(0, 110) : "Community submitted log",
      healthScore: Number.isFinite(Number(data.healthScore)) ? Number(data.healthScore) : null,
      author,
      avatar: issue.user?.avatar_url || "",
      issueUrl: issue.html_url || REPO_URL,
      createdAt: issue.created_at || null,
      source: `@${author}`,
      isLive: true,
    };
  } catch {
    return null;
  }
}

export function summarizeBuilds(runs) {
  if (!Array.isArray(runs) || runs.length === 0) return [];
  const buckets = new Map();
  for (const r of runs) {
    const rawName = String(r.buildName || "Unspecified Build").trim() || "Unspecified Build";
    const key = rawName.toLowerCase();
    if (!buckets.has(key)) {
      buckets.set(key, {
        buildName: rawName,
        runs: 0,
        fpsRuns: 0,
        fpsSum: 0,
        lowSum: 0,
        crashes: 0,
        healthy: 0,
      });
    }
    const b = buckets.get(key);
    b.runs += 1;
    if (r.medianFps > 0) {
      b.fpsRuns += 1;
      b.fpsSum += r.medianFps;
      b.lowSum += r.onePercentLow || 0;
    }
    if (r.status === "Crash") b.crashes += 1;
    if (r.status === "Healthy") b.healthy += 1;
  }

  return Array.from(buckets.values())
    .map((b) => {
      const avgFps = b.fpsRuns > 0 ? Math.round((b.fpsSum / b.fpsRuns) * 10) / 10 : 0;
      const avgLow = b.fpsRuns > 0 ? Math.round((b.lowSum / b.fpsRuns) * 10) / 10 : 0;
      const crashRate = Math.round((b.crashes / b.runs) * 100);
      const stabilityScore = Math.max(0, 100 - crashRate);
      return {
        buildName: b.buildName,
        runs: b.runs,
        avgFps,
        avgLow,
        crashes: b.crashes,
        crashRate,
        stabilityScore,
      };
    })
    .sort((a, b) => {
      // Rank by stability first, then average FPS, then run count
      if (b.stabilityScore !== a.stabilityScore) return b.stabilityScore - a.stabilityScore;
      if (b.avgFps !== a.avgFps) return b.avgFps - a.avgFps;
      return b.runs - a.runs;
    });
}

export async function fetchLiveCommunityRuns() {
  const resp = await fetch(COMMUNITY_ISSUES_API, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (!resp.ok) {
    throw new Error(`GitHub API returned ${resp.status}`);
  }
  const issues = await resp.json();
  if (!Array.isArray(issues)) return [];
  return issues.map(parseCommunityIssue).filter(Boolean);
}

export function compareAgainstCommunity(result, allRuns) {
  if (!result || !result.fpsStats || !Array.isArray(allRuns) || allRuns.length === 0) return null;
  const userGpu = (result.meta.gpu || "").toLowerCase();
  const sameGpu = userGpu
    ? allRuns.filter((r) => r.gpu.toLowerCase().includes(userGpu) || userGpu.includes(r.gpu.toLowerCase().replace(/^nvidia geforce |^amd radeon /i, "")))
    : [];
  const pool = sameGpu.length > 0 ? sameGpu : allRuns;
  const avgMedian = pool.reduce((acc, r) => acc + r.medianFps, 0) / pool.length;
  const deltaPct = avgMedian > 0 ? Math.round(((result.fpsStats.median - avgMedian) / avgMedian) * 1000) / 10 : 0;
  const beatCount = allRuns.filter((r) => result.fpsStats.median >= r.medianFps).length;
  const percentile = Math.round((beatCount / allRuns.length) * 100);

  return {
    matchedSameGpu: sameGpu.length > 0,
    peerCount: pool.length,
    peerAvgFps: Math.round(avgMedian * 10) / 10,
    deltaPct,
    percentile,
  };
}

export function buildCommunitySubmitUrl(entry) {
  const buildLabel = entry.buildName || "Unspecified Build";
  const fpsPart = entry.medianFps > 0 ? `${entry.medianFps} fps` : entry.status;
  const title = `[Community Log] [${buildLabel}] ${entry.gpu} — ${fpsPart} (${entry.consoleProfile})`;
  const body = [
    "### Anonymized Community Build Log",
    `_Build: **${buildLabel}** • No raw logs or personal usernames included._`,
    "",
    "```json",
    JSON.stringify(
      {
        buildName: buildLabel,
        gpu: entry.gpu,
        vramGb: entry.vramGb,
        os: entry.os,
        consoleProfile: entry.consoleProfile,
        upscaler: entry.upscaler,
        medianFps: entry.medianFps,
        onePercentLow: entry.onePercentLow,
        stutters: entry.stutters,
        status: entry.status,
        topFinding: entry.topFinding || null,
        healthScore: entry.healthScore ?? null,
      },
      null,
      2
    ),
    "```",
    "",
    `Submitted via [LarpCity Log & Crash Doctor](${REPO_URL}) — ⭐ star the repo if this helped!`,
  ].join("\n");

  return `${REPO_URL}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}

export function buildBugMarkdown(bug, result, buildName = "") {
  const m = result?.meta || {};
  const buildLabel = String(buildName || m.build || "Unspecified Build").trim() || "Unspecified Build";
  const sysParts = [
    m.gpu || "Unknown GPU",
    m.vramGb ? `${m.vramGb} GB VRAM` : null,
    m.driver ? `Driver ${m.driver}` : null,
    m.os || "Unknown OS",
  ].filter(Boolean);

  return [
    `### Build Bug Report — ${bug.category}`,
    "",
    `- **Build / Fork:** \`${buildLabel}\``,
    `- **System:** ${sysParts.join(" | ")}`,
    `- **Occurrences in log:** ${bug.count}× (first seen at line ${bug.line})`,
    m.consoleProfile ? `- **Profile / Resolution:** ${m.consoleProfile}${m.outputResolution ? ` @ ${m.outputResolution}` : ""}` : null,
    "",
    "### Error Signature",
    "```text",
    bug.sampleLine,
    "```",
    "",
    "### Redacted Log Context",
    "```text",
    bug.context,
    "```",
    "",
    "### Steps to Reproduce",
    "_(Briefly describe what you were doing in-game right before this error occurred.)_",
    "",
    `_Extracted & redacted locally with [LarpCity Log & Crash Doctor](${REPO_URL}) — ⭐ star the repo if this saved you time!_`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}

export function buildBugIssueUrl(bug, result, buildName = "", targetRepoUrl = REPO_URL) {
  const buildLabel = String(buildName || result?.meta?.build || "Unspecified Build").trim() || "Unspecified Build";
  const shortErr = (bug.title || "Build Error").slice(0, 72);
  const title = `[Bug] [${buildLabel}] ${bug.category}: ${shortErr}`;
  const body = buildBugMarkdown(bug, result, buildLabel);
  const base = targetRepoUrl.replace(/\/+$/, "");
  return `${base}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}

export function buildFluxerShareText(result) {
  const m = result.meta;
  const fps = result.fpsStats;
  const top = result.findings[0];
  return [
    `🩺 **LarpCity Log & Crash Doctor Summary**`,
    `• **System:** ${m.gpu || "Unknown GPU"}${m.vramGb ? ` (${m.vramGb} GB)` : ""} | ${m.os || "Unknown OS"}`,
    fps
      ? `• **Performance:** **${fps.median.toFixed(1)} fps** median | **${fps.onePercentLow.toFixed(1)} fps** 1% low | ${fps.stutterCount} stutter spike(s)`
      : `• **Status:** ${result.healthScore.label} (${result.healthScore.score}/100)`,
    top ? `• **Top Finding:** ${top.title}` : null,
    ``,
    `⭐ Free local log analyzer & FPS estimator — please star the repo: ${REPO_URL}`,
  ]
    .filter((l) => l !== null)
    .join("\n");
}
