import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { analyzeLogs, buildJsonReport, compareAnalyses, redactText, stripAnsi } from "../src/analyzer.js";
import { SAMPLE_LOGS } from "../src/samples.js";
import {
  PORTWATCH_BUILDS,
  SEED_BENCHMARKS,
  buildBugIssueUrl,
  buildCommunityEntryFromResult,
  buildCommunitySubmitUrl,
  buildFluxerShareText,
  compareAgainstCommunity,
  estimateFps,
  parseCommunityIssue,
  summarizeBuilds,
} from "../src/community.js";

test("redacts the full profile name and preserves quotes and path separators", () => {
  for (const [input, expected] of [
    ['"C:\\Users\\Alice Smith\\play.log"', '"C:\\Users\\<redacted>\\play.log"'],
    ["C:/Users/Alice/play.log", "C:/Users/<redacted>/play.log"],
    ["/home/alice/play.log", "/home/<redacted>/play.log"],
    ["'/Users/alice' loaded", "'/Users/<redacted>' loaded"],
    ["drive_c/users/steamuser/play.log", "drive_c/users/<redacted>/play.log"],
    ["C:\\Users\\O'Connor\\play.log", "C:\\Users\\<redacted>\\play.log"],
    ["/Users/O'Connor/play.log", "/Users/<redacted>/play.log"],
  ]) {
    assert.equal(redactText(input), expected);
  }
});

test("strips ANSI colors before matching profile paths", () => {
  const line = "INFO C:/\x1b[1;32mUsers\x1b[0m/Alice Smith/play.log";
  assert.equal(stripAnsi(line), "INFO C:/Users/Alice Smith/play.log");
  assert.equal(redactText(line), "INFO C:/Users/<redacted>/play.log");
});

test("empty and null log input produce empty strings", () => {
  for (const input of ["", null]) {
    assert.equal(stripAnsi(input), "");
    assert.equal(redactText(input), "");
  }
});

test("JSON reports redact metadata and nested evidence without including raw logs", () => {
  const input = {
    meta: { build: "C:\\Users\\Alice Smith\\game" },
    fpsStats: { avg: 60, onePercentLow: 32.5 },
    findings: [{ evidence: ["/home/bob/play.log", "/Users/carol/crash.log"] }],
    cleanLog: "private",
    fileNames: ["private.log"],
  };
  assert.deepEqual(JSON.parse(buildJsonReport(input)), {
    meta: { build: "C:\\Users\\<redacted>\\game" },
    fpsStats: input.fpsStats,
    findings: [{ evidence: ["/home/<redacted>/play.log", "/Users/<redacted>/crash.log"] }],
  });
  assert.equal(input.findings[0].evidence[0], "/home/bob/play.log");
});

test("JSON reports preserve missing FPS data", () => {
  const result = analyzeLogs([{ name: "play.log", text: "Starting" }]);
  assert.equal(JSON.parse(buildJsonReport(result)).fpsStats, null);
});

test("redacts Windows, Linux, macOS, and Proton user profile paths", () => {
  const input = [
    "C:\\Users\\AlexGamer\\Desktop\\Larp\\bin\\larp.exe",
    "D:/Users/JaneDoe/Larp/logs/play.log",
    "/home/player42/Games/Larp/bin/larp.exe",
    "/Users/macuser/larp",
    "prefix/drive_c/users/steamuser/AppData/Local",
  ].join("\n");

  const redacted = redactText(input);
  assert.doesNotMatch(redacted, /AlexGamer|JaneDoe|player42|macuser|steamuser/);
  assert.match(redacted, /C:\\Users\\<redacted>\\Desktop/);
  assert.match(redacted, /\/home\/<redacted>\/Games/);
  assert.match(redacted, /drive_c\/users\/<redacted>\/AppData/);
});

test("redacts quoted, forward-slash, and spaced profile paths after stripping ANSI", () => {
  const input = "\u001b[31m\"C:/Users/Alice Smith/Larp/logs\" /Users/alice/Mac /home/alice/game drive_c/users/steamuser/save\u001b[0m";
  assert.equal(
    redactText(input),
    '"C:/Users/<redacted>/Larp/logs" /Users/<redacted>/Mac /home/<redacted>/game drive_c/users/<redacted>/save',
  );
  assert.equal(stripAnsi(null), "");
  assert.equal(redactText(null), "");
});

test("detects NVIDIA 0x887A0005 device removed, 512 MiB heap, 4K swap chain mismatch, and warm cache", () => {
  const res = analyzeLogs([{ name: "play.log", text: SAMPLE_LOGS.nvidiaHeap.text }]);
  const ids = res.findings.map((f) => f.id);

  assert.equal(res.meta.build, "v1.2.6-rc.2");
  assert.equal(res.meta.vramGb, 8);
  assert.equal(res.meta.nvHeapMb, 512);
  assert.equal(res.meta.streamBudgetMb, 2000);
  assert.ok(ids.includes("dxgi-device-removed"));
  assert.ok(ids.includes("resolution-fg-mismatch"));
  assert.ok(ids.includes("shader-cache-warm"));

  const devRemoved = res.findings.find((f) => f.id === "dxgi-device-removed");
  assert.equal(devRemoved.severity, "critical");
  assert.match(devRemoved.command, /nv-profile --mb 1024/);
  assert.doesNotMatch(res.reportMarkdown, /AlexGamer/);
  assert.match(res.reportMarkdown, /<redacted>/);
});

test("detects AMD amdxc64.dll crash and cad3ecfdcdcf2a7d glass shader", () => {
  const res = analyzeLogs([{ name: "crashes.log", text: SAMPLE_LOGS.amdCompiler.text }]);
  const amd = res.findings.find((f) => f.id === "amd-compiler-crash");

  assert.ok(amd);
  assert.equal(amd.severity, "critical");
  assert.match(amd.summary, /cad3ecfdcdcf2a7d/);
  assert.match(amd.command, /Larp\\cache/);
});

test("detects Linux Xid 13 MMU fault and streaming budget pressure", () => {
  const res = analyzeLogs([{ name: "play.log", text: SAMPLE_LOGS.streamLinux.text }]);
  const ids = res.findings.map((f) => f.id);

  assert.equal(res.meta.isLinux, true);
  assert.ok(ids.includes("linux-xid13-mmu"));
  assert.ok(ids.includes("streaming-budget-pressure"));
  assert.doesNotMatch(res.reportMarkdown, /player42/);
});

test("detects exit 78 unsupported GPU and package mount failure", () => {
  const res = analyzeLogs([
    {
      name: "play.log",
      text: "ERROR larp_gpu: host device: unsupported GPU (missing SV_Barycentrics)\nexit code: 78\n0x2237178 appdata0.rpf",
    },
  ]);
  const ids = res.findings.map((f) => f.id);
  assert.ok(ids.includes("unsupported-gpu"));
  assert.ok(ids.includes("package-mount-failure"));
});

test("detects pause/map menu wedge pattern", () => {
  const res = analyzeLogs([
    {
      name: "play.log",
      text: [
        "30.8 fps 32.5 ms 4691 draws/frame",
        "60.0 fps 16.7 ms 172 draws/frame",
        "60.0 fps 16.7 ms 172 draws/frame",
        "60.0 fps 16.7 ms 172 draws/frame",
      ].join("\n"),
    },
  ]);
  assert.ok(res.findings.some((f) => f.id === "menu-wedge-pattern"));
});

test("returns clean healthy finding when no known error is present", () => {
  const res = analyzeLogs([{ name: "play.log", text: "INFO larp: larp build v1.2.6\nINFO larp: 58.2 fps" }]);
  assert.equal(res.findings.length, 1);
  assert.equal(res.findings[0].id, "no-known-crash");
  assert.equal(res.findings[0].severity, "ok");
});

test("handles ANSI-colored real play.log (RTX 4060 vram_mb, Win11 build 26300, benign WINMM/SDL3/regions WARN)", () => {
  const ansiLog = [
    "\x1b[2m2026-12-10T00:40:53Z\x1b[0m \x1b[32m INFO\x1b[0m Windows 10.0 build 26300",
    "\x1b[2m2026-12-10T00:40:53Z\x1b[0m \x1b[32m INFO\x1b[0m \x1b[2mlarp_gpu::host\x1b[0m\x1b[2m:\x1b[0m host device: selected high-performance adapter \x1b[3madapter\x1b[0m\x1b[2m=\x1b[0mNVIDIA GeForce RTX 4060 \x1b[3mvendor\x1b[0m\x1b[2m=\x1b[0m0x10de \x1b[3mvram_mb\x1b[0m\x1b[2m=\x1b[0m7956",
    "mods           winmm.dll: C:\\WINDOWS\\SYSTEM32\\WINMM.dll (Windows' own, already loaded at startup)",
    "\x1b[2m2026-12-10T00:41:00Z\x1b[0m \x1b[33m WARN\x1b[0m \x1b[2mlarp_hle::modules::gameinput\x1b[0m\x1b[2m:\x1b[0m SDL3.dll not loaded from C:\\Users\\Jack\\Desktop\\larp\\Larp\\bin\\SDL3.dll (os error 126)",
    "\x1b[2m2026-12-10T00:41:01Z\x1b[0m \x1b[32m INFO\x1b[0m \x1b[2mlarp_gpu::pager\x1b[0m\x1b[2m:\x1b[0m streamed memory: the title's pool budget lowered from 3977 MB to 2396 MB (auto for this card's memory)",
    "\x1b[2m2026-12-10T01:01:40Z\x1b[0m \x1b[33m WARN\x1b[0m \x1b[2mlarp_gpu::regions\x1b[0m\x1b[2m:\x1b[0m memory the GPU owns: windows of title memory already over a buffer when it was taken (mirrored as before)",
  ].join("\n");

  const res = analyzeLogs([{ name: "play.log", text: ansiLog }]);
  assert.equal(res.meta.gpu, "NVIDIA GeForce RTX 4060");
  assert.equal(res.meta.vramGb, 7.8);
  assert.equal(res.meta.os, "Windows 11 (build 26300)");
  assert.equal(res.meta.streamBudgetMb, 2396);
  assert.equal(res.findings.length, 1);
  assert.equal(res.findings[0].id, "no-known-crash");
  assert.doesNotMatch(res.reportMarkdown, /\x1b\[/);
});

test("steady slow frames and isolated samples are not stutter spikes", () => {
  for (const text of ["10 fps", "10 fps\n10 fps\n10 fps", "60 fps\n60 fps\n20 fps"]) {
    const result = analyzeLogs([{ name: "play.log", text }]);
    assert.equal(result.fpsStats.stutterCount, 0);
  }
  assert.equal(analyzeLogs([{ name: "play.log", text: "startup" }]).fpsStats, null);
});

test("spikes must exceed both 50 ms and 2.5 times the median frame time", () => {
  const text = [20, 20, 28, 28, 70, 91].map((ms) => `30 fps ${ms} ms`).join("\n");
  const { fpsStats } = analyzeLogs([{ name: "play.log", text }]);
  assert.equal(fpsStats.stutterCount, 1);
  assert.equal(fpsStats.worstFrameMs, 91);
});

test("includes frame-time stalls late in the log", () => {
  const text = "60 fps\n".repeat(500) + "5 fps";
  const { fpsStats } = analyzeLogs([{ name: "play.log", text }]);
  assert.equal(fpsStats.stutterCount, 1);
  assert.equal(fpsStats.worstFrameMs, 200);
});

test("computes 1% lows, stutter spikes, draw stats, and parses >200 FPS samples", () => {
  const lines = [];
  for (let i = 0; i < 250; i++) {
    const fps = i < 3 ? 12.0 : 60.0;
    const ms = i < 3 ? 83.3 : 16.7;
    lines.push(`INFO larp_gpu: ${fps.toFixed(1)} fps ${ms.toFixed(1)} ms 4200 draws/frame`);
  }
  const res = analyzeLogs([{ name: "play.log", text: lines.join("\n") }]);
  assert.equal(res.fpsStats.count, 250);
  assert.equal(res.meta.timeline.length, 250);
  assert.equal(res.fpsStats.median, 60);
  assert.equal(res.fpsStats.onePercentLow, 12);
  assert.equal(res.fpsStats.stutterCount, 3);
  assert.equal(res.drawStats.median, 4200);
});

test("compares Before vs. After logs and computes FPS deltas, settings diff, and resolved issues", () => {
  const before = analyzeLogs([{ name: "before.log", text: SAMPLE_LOGS.nvidiaHeap.text }]);
  const after = analyzeLogs([{ name: "after.log", text: SAMPLE_LOGS.nvidiaFixed.text }]);
  const diff = compareAnalyses(before, after);

  assert.ok(diff.metrics.medianFps.delta > 15);
  assert.ok(diff.metrics.onePercentLow.delta > 20);
  assert.ok(diff.settingsDiff.some((s) => s.label === "NVIDIA Shader Heap (MiB)" && s.before === "512" && s.after === "1024"));
  assert.ok(diff.resolvedIssues.some((t) => /0x887A0005/.test(t)));
  assert.match(diff.markdown, /\| Median FPS \|/);
});

test("generates tailored options.ini, PowerShell/Linux fix scripts, and clean redacted log", () => {
  const winRes = analyzeLogs([{ name: "play.log", text: SAMPLE_LOGS.nvidiaHeap.text }]);
  assert.equal(winRes.fixFiles.optionsIniName, "options.ini");
  assert.match(winRes.fixFiles.optionsIni, /stream_budget = 2500/);
  assert.equal(winRes.fixFiles.scriptName, "fix-larp.ps1");
  assert.match(winRes.fixFiles.scriptContent, /nv-profile --mb 1024/);
  assert.doesNotMatch(winRes.cleanLog, /AlexGamer/);
  assert.match(winRes.cleanLog, /<redacted>/);

  const linuxRes = analyzeLogs([{ name: "play.log", text: SAMPLE_LOGS.streamLinux.text }]);
  assert.equal(linuxRes.fixFiles.scriptName, "fix-larp.env");
  assert.match(linuxRes.fixFiles.scriptContent, /LARP_TITLE_TEXTURES_IN_HEAPS=1/);
});

test("computes healthScore and classified redacted cleanLines for Log Explorer", () => {
  const crashRes = analyzeLogs([{ name: "play.log", text: SAMPLE_LOGS.nvidiaHeap.text }]);
  assert.equal(crashRes.healthScore.tone, "critical");
  assert.ok(crashRes.healthScore.score < 50);
  assert.ok(crashRes.cleanLines.some((l) => l.level === "error"));
  assert.ok(crashRes.cleanLines.some((l) => l.level === "fps"));
  assert.ok(crashRes.cleanLines.every((l) => !/AlexGamer/.test(l.text)));

  const cleanRes = analyzeLogs([{ name: "play.log", text: SAMPLE_LOGS.nvidiaFixed.text }]);
  assert.equal(cleanRes.healthScore.tone, "ok");
  assert.equal(cleanRes.healthScore.score, 100);
});

test("estimates PC FPS calibrated to PortWatch Lab data across builds/GPU/CPU/RT and includes star CTA", () => {
  const base = estimateFps({
    build: "larpcity",
    gpu: "RTX 4060",
    cpu: "Core i5-14400F",
    ramGb: 16,
    os: "Windows",
    rt: "off",
    consoleProfile: "series-s",
    resolution: "1440p",
  });
  const rtOn = estimateFps({
    build: "larpcity",
    gpu: "RTX 4060",
    cpu: "Core i5-14400F",
    ramGb: 16,
    os: "Windows",
    rt: "on",
    consoleProfile: "series-s",
    resolution: "1440p",
  });
  const vodka = estimateFps({
    build: "vodka",
    gpu: "RTX 4060",
    cpu: "Core i5-14400F",
    ramGb: 16,
    os: "Windows",
    rt: "off",
    consoleProfile: "series-s",
    resolution: "1440p",
  });
  assert.ok(base.median >= 15 && base.median <= 26, `expected realistic RTX 4060 1440p fps, got ${base.median}`);
  assert.ok(base.median > rtOn.median);
  assert.ok(vodka.median > base.median);
  assert.ok(base.lowRange < base.median && base.highRange > base.median);
  assert.ok(base.allBuildEstimates.length >= 6);
  assert.ok(PORTWATCH_BUILDS.includes("LarpCity") && PORTWATCH_BUILDS.includes("vodka") && PORTWATCH_BUILDS.includes("larp-amd"));
  assert.match(base.shareText, /star the repo/i);
  assert.match(base.shareText, /GreatJack12\/port-doctor/);
});

test("keeps SEED_BENCHMARKS empty, tags buildName, ranks builds, and includes star CTA in shared outputs", () => {
  assert.equal(SEED_BENCHMARKS.length, 0);

  const res = analyzeLogs([{ name: "play.log", text: SAMPLE_LOGS.nvidiaFixed.text }]);
  const entry = buildCommunityEntryFromResult(res, "vodka");
  assert.equal(entry.gpu, "NVIDIA GeForce RTX 4060");
  assert.equal(entry.buildName, "vodka");
  assert.equal(entry.source, "Your Run (Local)");

  const realPeers = [
    { gpu: "NVIDIA GeForce RTX 4060", buildName: "LarpCity", medianFps: 21.0, onePercentLow: 14.0, status: "Healthy" },
    { gpu: "NVIDIA GeForce RTX 4060", buildName: "vodka", medianFps: 25.0, onePercentLow: 17.0, status: "Healthy" },
    { gpu: "NVIDIA GeForce RTX 4060", buildName: "LarpCity", medianFps: 0, onePercentLow: 0, status: "Crash" },
  ];
  const cmp = compareAgainstCommunity(res, realPeers);
  assert.equal(cmp.matchedSameGpu, true);
  assert.ok(cmp.percentile > 0);

  const ranked = summarizeBuilds(realPeers);
  assert.equal(ranked[0].buildName, "vodka");
  assert.equal(ranked[0].stabilityScore, 100);
  assert.equal(ranked[1].buildName, "LarpCity");
  assert.equal(ranked[1].crashes, 1);

  const submitUrl = buildCommunitySubmitUrl(entry);
  assert.match(submitUrl, /GreatJack12\/port-doctor\/issues\/new/);
  assert.match(submitUrl, /vodka/);

  const fluxerText = buildFluxerShareText(res);
  assert.match(fluxerText, /star the repo/i);
  assert.match(res.reportMarkdown, /star the repo/i);
});

test("extracts build bug candidates with redacted context and generates 1-click GitHub bug URLs", () => {
  const crashRes = analyzeLogs([{ name: "play.log", text: SAMPLE_LOGS.nvidiaHeap.text }]);
  assert.ok(crashRes.bugCandidates.length > 0);
  const firstBug = crashRes.bugCandidates[0];
  assert.ok(firstBug.line > 0);
  assert.doesNotMatch(firstBug.context, /AlexGamer/);
  const url = buildBugIssueUrl(firstBug, crashRes, "vodka");
  assert.match(url, /GreatJack12\/port-doctor\/issues\/new/);
  assert.match(url, /vodka/);
});

test("parses live GitHub community benchmark issues with buildName and ignores non-benchmark issues/PRs", () => {
  const valid = parseCommunityIssue({
    number: 7,
    html_url: "https://github.com/GreatJack12/port-doctor/issues/7",
    created_at: "2026-12-14T10:00:00Z",
    user: { login: "VicePlayer", avatar_url: "https://avatars.githubusercontent.com/u/1" },
    body: [
      "### Anonymized LarpCity Benchmark Submission",
      "```json",
      JSON.stringify({
        buildName: "larp-amd",
        gpu: "NVIDIA GeForce RTX 4070",
        vramGb: 12,
        os: "Windows 11",
        consoleProfile: "series-s",
        upscaler: "DLSS",
        medianFps: 28.4,
        onePercentLow: 19.2,
        stutters: 1,
        status: "Healthy",
        topFinding: "No Known Fatal Crash Signatures Found",
        healthScore: 100,
      }),
      "```",
    ].join("\n"),
  });
  assert.equal(valid.id, "gh-7");
  assert.equal(valid.buildName, "larp-amd");
  assert.equal(valid.gpu, "NVIDIA GeForce RTX 4070");
  assert.equal(valid.medianFps, 28.4);
  assert.equal(valid.source, "@VicePlayer");
  assert.equal(valid.isLive, true);
  assert.equal(valid.issueUrl, "https://github.com/GreatJack12/port-doctor/issues/7");

  assert.equal(parseCommunityIssue({ number: 8, body: "Just a normal bug report" }), null);
  assert.equal(
    parseCommunityIssue({ number: 9, pull_request: {}, body: "```json\n{\"gpu\":\"RTX 4060\",\"medianFps\":20}\n```" }),
    null
  );
});

test("app.js bundle is valid classic JS (works over file:// without ES module CORS)", () => {
  const bundlePath = path.resolve(import.meta.dirname, "..", "app.js");
  const code = fs.readFileSync(bundlePath, "utf8");
  assert.doesNotMatch(code, /^\s*(import|export)\s+/m);
  assert.doesNotThrow(() => new vm.Script(code));
});

test("title-memory errors survive earlier unrelated regions messages in report evidence", () => {
  const unrelated = "ERROR larp_gpu::regions: unrelated diagnostic";
  const error = "ERROR larp_gpu::regions: memory the GPU owns: a window of title memory outside buffers is made partly over a buffer the GPU owns";
  const text = [...Array(4).fill(unrelated), error + " C:\\Users\\SamplePlayer\\log.txt"].join("\n");
  const result = analyzeLogs([{ name: "play.log", text }]);
  const finding = result.findings.find((item) => item.id === "streaming-budget-pressure");
  assert.equal(finding.severity, "warning");
  assert.ok(finding.evidence.some((line) => line.includes(error)));
  assert.ok(result.reportMarkdown.includes(error));
  assert.doesNotMatch(result.reportMarkdown, /SamplePlayer/);

  const clean = analyzeLogs([{ name: "play.log", text: "INFO larp_gpu::regions: region ready" }]);
  assert.ok(!clean.findings.some((item) => item.id === "streaming-budget-pressure"));
});
