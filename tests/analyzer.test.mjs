import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { analyzeLogs, redactText } from "../src/analyzer.js";
import { SAMPLE_LOGS } from "../src/samples.js";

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

test("app.js bundle is valid classic JS (works over file:// without ES module CORS)", () => {
  const bundlePath = path.resolve(import.meta.dirname, "..", "app.js");
  const code = fs.readFileSync(bundlePath, "utf8");
  assert.doesNotMatch(code, /^\s*(import|export)\s+/m);
  assert.doesNotThrow(() => new vm.Script(code));
});
