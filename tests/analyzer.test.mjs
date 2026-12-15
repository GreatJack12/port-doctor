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

test("app.js bundle is valid classic JS (works over file:// without ES module CORS)", () => {
  const bundlePath = path.resolve(import.meta.dirname, "..", "app.js");
  const code = fs.readFileSync(bundlePath, "utf8");
  assert.doesNotMatch(code, /^\s*(import|export)\s+/m);
  assert.doesNotThrow(() => new vm.Script(code));
});
