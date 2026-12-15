// Community Benchmarks & PC FPS Estimator
// 100% local & privacy-first (localStorage for your own runs + 1-click GitHub Issue submission for global sharing).

export const REPO_URL = "https://github.com/GreatJack12/port-doctor";
export const COMMUNITY_ISSUES_API = "https://api.github.com/repos/GreatJack12/port-doctor/issues?state=open&per_page=50";
export const FLUXER_URL = "https://fluxer.gg/AIsq2bg7";

export const GPU_CATALOG = [
  { name: "NVIDIA GeForce RTX 5090", vendor: "nvidia", vramGb: 32, score: 2.35 },
  { name: "NVIDIA GeForce RTX 5080", vendor: "nvidia", vramGb: 16, score: 1.85 },
  { name: "NVIDIA GeForce RTX 5070 Ti", vendor: "nvidia", vramGb: 16, score: 1.58 },
  { name: "NVIDIA GeForce RTX 5070", vendor: "nvidia", vramGb: 12, score: 1.32 },
  { name: "NVIDIA GeForce RTX 4090", vendor: "nvidia", vramGb: 24, score: 2.05 },
  { name: "NVIDIA GeForce RTX 4080 Super", vendor: "nvidia", vramGb: 16, score: 1.65 },
  { name: "NVIDIA GeForce RTX 4070 Ti Super", vendor: "nvidia", vramGb: 16, score: 1.44 },
  { name: "NVIDIA GeForce RTX 4070 Super", vendor: "nvidia", vramGb: 12, score: 1.28 },
  { name: "NVIDIA GeForce RTX 4070", vendor: "nvidia", vramGb: 12, score: 1.15 },
  { name: "NVIDIA GeForce RTX 4060 Ti 16GB", vendor: "nvidia", vramGb: 16, score: 1.02 },
  { name: "NVIDIA GeForce RTX 4060 Ti 8GB", vendor: "nvidia", vramGb: 8, score: 0.96 },
  { name: "NVIDIA GeForce RTX 4060", vendor: "nvidia", vramGb: 8, score: 0.88 },
  { name: "NVIDIA GeForce RTX 3090", vendor: "nvidia", vramGb: 24, score: 1.36 },
  { name: "NVIDIA GeForce RTX 3080", vendor: "nvidia", vramGb: 10, score: 1.18 },
  { name: "NVIDIA GeForce RTX 3070 Ti", vendor: "nvidia", vramGb: 8, score: 0.95 },
  { name: "NVIDIA GeForce RTX 3070", vendor: "nvidia", vramGb: 8, score: 0.90 },
  { name: "NVIDIA GeForce RTX 3060 Ti", vendor: "nvidia", vramGb: 8, score: 0.82 },
  { name: "NVIDIA GeForce RTX 3060 12GB", vendor: "nvidia", vramGb: 12, score: 0.72 },
  { name: "NVIDIA GeForce RTX 2080 Ti", vendor: "nvidia", vramGb: 11, score: 0.92 },
  { name: "NVIDIA GeForce RTX 2060 Super", vendor: "nvidia", vramGb: 8, score: 0.62 },
  { name: "AMD Radeon RX 9070 XT", vendor: "amd", vramGb: 16, score: 1.52 },
  { name: "AMD Radeon RX 9070", vendor: "amd", vramGb: 16, score: 1.30 },
  { name: "AMD Radeon RX 7900 XTX", vendor: "amd", vramGb: 24, score: 1.62 },
  { name: "AMD Radeon RX 7900 XT", vendor: "amd", vramGb: 20, score: 1.42 },
  { name: "AMD Radeon RX 7800 XT", vendor: "amd", vramGb: 16, score: 1.14 },
  { name: "AMD Radeon RX 7700 XT", vendor: "amd", vramGb: 12, score: 0.98 },
  { name: "AMD Radeon RX 7600", vendor: "amd", vramGb: 8, score: 0.76 },
  { name: "AMD Radeon RX 6800 XT", vendor: "amd", vramGb: 16, score: 1.10 },
  { name: "AMD Radeon RX 6700 XT", vendor: "amd", vramGb: 12, score: 0.84 },
  { name: "Intel Arc B580", vendor: "intel", vramGb: 12, score: 0.84 },
];

export const CPU_CATALOG = [
  { name: "AMD Ryzen 7 9800X3D", factor: 1.14 },
  { name: "AMD Ryzen 7 7800X3D", factor: 1.11 },
  { name: "AMD Ryzen 9 9950X", factor: 1.09 },
  { name: "AMD Ryzen 7 9700X", factor: 1.06 },
  { name: "AMD Ryzen 5 7600X", factor: 1.03 },
  { name: "AMD Ryzen 7 5800X3D", factor: 1.02 },
  { name: "AMD Ryzen 7 5700X", factor: 0.95 },
  { name: "AMD Ryzen 5 5600X", factor: 0.93 },
  { name: "AMD Ryzen 5 3600", factor: 0.82 },
  { name: "Intel Core Ultra 9 285K", factor: 1.10 },
  { name: "Intel Core Ultra 7 265K", factor: 1.07 },
  { name: "Intel Core i9-14900K", factor: 1.10 },
  { name: "Intel Core i7-14700K", factor: 1.07 },
  { name: "Intel Core i5-14600K", factor: 1.04 },
  { name: "Intel Core i5-14400F", factor: 0.99 },
  { name: "Intel Core i7-13700K", factor: 1.05 },
  { name: "Intel Core i5-13600K", factor: 1.03 },
  { name: "Intel Core i5-13400F", factor: 0.97 },
  { name: "Intel Core i7-12700K", factor: 1.00 },
  { name: "Intel Core i5-12400F", factor: 0.94 },
  { name: "Intel Core i7-10700K", factor: 0.87 },
];

// Curated baseline community benchmarks (seed data; merged with user's local analyzed runs)
export const SEED_BENCHMARKS = [
  { id: "seed-1", gpu: "NVIDIA GeForce RTX 4060", vramGb: 8, os: "Windows 11", consoleProfile: "series-s", upscaler: "DLSS", medianFps: 56.4, onePercentLow: 41.2, stutters: 1, status: "Healthy", source: "Community Seed" },
  { id: "seed-2", gpu: "NVIDIA GeForce RTX 4060 Ti 8GB", vramGb: 8, os: "Windows 11", consoleProfile: "series-s", upscaler: "DLSS", medianFps: 60.1, onePercentLow: 46.8, stutters: 0, status: "Healthy", source: "Community Seed" },
  { id: "seed-3", gpu: "NVIDIA GeForce RTX 4070", vramGb: 12, os: "Windows 11", consoleProfile: "series-x", upscaler: "DLSS", medianFps: 60.4, onePercentLow: 49.5, stutters: 0, status: "Healthy", source: "Community Seed" },
  { id: "seed-4", gpu: "NVIDIA GeForce RTX 4070 Super", vramGb: 12, os: "Windows 11", consoleProfile: "series-x", upscaler: "DLSS", medianFps: 68.2, onePercentLow: 54.0, stutters: 0, status: "Healthy", source: "Community Seed" },
  { id: "seed-5", gpu: "NVIDIA GeForce RTX 4080 Super", vramGb: 16, os: "Windows 11", consoleProfile: "series-x", upscaler: "DLSS", medianFps: 84.5, onePercentLow: 66.3, stutters: 0, status: "Healthy", source: "Community Seed" },
  { id: "seed-6", gpu: "NVIDIA GeForce RTX 4090", vramGb: 24, os: "Windows 11", consoleProfile: "series-x", upscaler: "DLSS", medianFps: 102.0, onePercentLow: 79.4, stutters: 0, status: "Healthy", source: "Community Seed" },
  { id: "seed-7", gpu: "NVIDIA GeForce RTX 3060 12GB", vramGb: 12, os: "Windows 11", consoleProfile: "series-s", upscaler: "DLSS", medianFps: 44.8, onePercentLow: 31.5, stutters: 2, status: "Healthy", source: "Community Seed" },
  { id: "seed-8", gpu: "NVIDIA GeForce RTX 3070 Ti", vramGb: 8, os: "Linux (GE-Proton)", consoleProfile: "series-s", upscaler: "DLSS", medianFps: 52.1, onePercentLow: 36.0, stutters: 2, status: "Healthy", source: "Community Seed" },
  { id: "seed-9", gpu: "AMD Radeon RX 7800 XT", vramGb: 16, os: "Windows 11", consoleProfile: "series-x", upscaler: "FSR", medianFps: 61.8, onePercentLow: 47.9, stutters: 1, status: "Healthy", source: "Community Seed" },
  { id: "seed-10", gpu: "AMD Radeon RX 9070 XT", vramGb: 16, os: "Windows 11", consoleProfile: "series-x", upscaler: "FSR", medianFps: 78.4, onePercentLow: 60.2, stutters: 0, status: "Healthy", source: "Community Seed" },
  { id: "seed-11", gpu: "AMD Radeon RX 7600", vramGb: 8, os: "Linux (Proton Exp)", consoleProfile: "series-s", upscaler: "FSR", medianFps: 46.2, onePercentLow: 32.8, stutters: 2, status: "Healthy", source: "Community Seed" },
  { id: "seed-12", gpu: "Intel Arc B580", vramGb: 12, os: "Windows 11", consoleProfile: "series-s", upscaler: "FSR", medianFps: 49.5, onePercentLow: 35.1, stutters: 1, status: "Healthy", source: "Community Seed" },
];

export function findGpuEntry(name) {
  if (!name) return GPU_CATALOG[11]; // RTX 4060 default
  const norm = String(name).toLowerCase().replace(/\s+/g, " ").trim();
  const exact = GPU_CATALOG.find((g) => g.name.toLowerCase() === norm);
  if (exact) return exact;
  const partial = GPU_CATALOG.find(
    (g) => g.name.toLowerCase().includes(norm) || norm.includes(g.name.toLowerCase().replace(/^nvidia geforce |^amd radeon /i, ""))
  );
  return partial || GPU_CATALOG[11];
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
  const ramGb = Number(config.ramGb) || 16;
  const os = config.os === "Linux" ? "Linux" : "Windows";
  const rt = config.rt === "on" || config.rt === true;
  const consoleProfile = config.consoleProfile === "series-x" ? "series-x" : "series-s";
  const resolution = config.resolution || "1080p";

  // Base 1080p Series-S DLSS/FSR reference for score 1.0 GPU
  let fps = 62 * gpu.score * cpu.factor;

  // Resolution scaling
  if (resolution === "1440p") fps *= 0.78;
  else if (resolution === "4k") fps *= 0.56;

  // Console profile (Series X pushes higher internal target & draw distance)
  if (consoleProfile === "series-x") fps *= 0.87;

  // Ray tracing cost (heavier on <=8 GB VRAM or non-NVIDIA)
  if (rt) {
    fps *= gpu.vendor === "nvidia" ? 0.79 : 0.71;
    if (gpu.vramGb <= 8) fps *= 0.86;
  }

  // RAM pressure
  if (ramGb <= 8) fps *= 0.76;
  else if (ramGb <= 12) fps *= 0.88;
  else if (ramGb >= 32) fps *= 1.03;

  // Linux / Proton slight vkd3d overhead (varies by GPU)
  if (os === "Linux") fps *= 0.94;

  // Low-VRAM penalty at 1440p/4K
  if (gpu.vramGb <= 8 && resolution !== "1080p") {
    fps *= 0.88;
  }

  const median = Math.max(12, Math.round(fps * 10) / 10);
  const lowRange = Math.max(10, Math.round(median * 0.86));
  const highRange = Math.round(median * 1.14);
  const onePercentLow = Math.max(8, Math.round(median * (ramGb <= 12 || gpu.vramGb <= 8 ? 0.68 : 0.76) * 10) / 10);

  let verdict = "Smooth 60+ FPS";
  let tone = "ok";
  if (median < 30) {
    verdict = "Heavy — Use Series S + 1080p";
    tone = "critical";
  } else if (median < 50) {
    verdict = "Playable (30–50 FPS)";
    tone = "warning";
  }

  const recommendedProfile = gpu.vramGb <= 8 || median < 45 ? "series-s" : "series-x";
  const recommendedBudget = gpu.vramGb <= 6 ? 1500 : gpu.vramGb <= 12 ? 2500 : "Auto (default)";
  const recommendedHeap = gpu.vendor === "nvidia" ? (gpu.vramGb <= 8 ? "1024 MiB" : "2048 MiB") : "N/A (AMD/Intel)";

  const shareText = [
    `🎮 **LarpCity FPS Estimate — ${gpu.name} + ${cpu.name}**`,
    `• **Estimated FPS:** **${median} fps** (likely range **${lowRange}–${highRange} fps**, 1% low ~**${onePercentLow} fps**) — _${verdict}_`,
    `• **Config:** ${ramGb} GB RAM | ${os} | ${resolution} | ${consoleProfile} | RT ${rt ? "On" : "Off"}`,
    `• **Recommended:** \`--console ${recommendedProfile}\`, \`stream_budget = ${recommendedBudget}\`${gpu.vendor === "nvidia" ? `, \`nv-profile --mb ${gpu.vramGb <= 8 ? 1024 : 2048}\`` : ""}`,
    ``,
    `⭐ Estimate your PC or diagnose \`play.log\` for free — please star the repo: ${REPO_URL}`,
  ].join("\n");

  return {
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
    recommendedProfile,
    recommendedBudget,
    recommendedHeap,
    shareText,
  };
}

export function buildCommunityEntryFromResult(result) {
  if (!result) return null;
  const m = result.meta;
  const hasCritical = result.findings.some((f) => f.severity === "critical");
  const hasWarning = result.findings.some((f) => f.severity === "warning");
  return {
    id: `local-${Date.now()}`,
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
    return {
      id: `gh-${issue.number}`,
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
  const title = `[Community Benchmark] ${entry.gpu} — ${entry.medianFps} fps median (${entry.consoleProfile})`;
  const body = [
    "### Anonymized LarpCity Community Benchmark",
    "_No raw logs or personal usernames included._",
    "",
    "```json",
    JSON.stringify(
      {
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
