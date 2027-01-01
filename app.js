// Auto-generated classic browser bundle so index.html works over both file:// and https://
(function () {
  "use strict";

  // --- src/zip.js ---
// Pure-JS ZIP reader supporting Stored (method 0) and Deflate (method 8)
// Works in modern browsers (via DecompressionStream) and Node.js (via zlib).

const EOCD_SIG = 0x06054b50;
const CD_SIG = 0x02014b50;
const LFH_SIG = 0x04034b50;

function findEocd(view) {
  const minOffset = Math.max(0, view.byteLength - 65557);
  for (let i = view.byteLength - 22; i >= minOffset; i--) {
    if (view.getUint32(i, true) === EOCD_SIG) {
      return i;
    }
  }
  return -1;
}

async function inflateRaw(compressed) {
  if (typeof DecompressionStream !== "undefined") {
    const stream = new Blob([compressed])
      .stream()
      .pipeThrough(new DecompressionStream("deflate-raw"));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }
  throw new Error("This browser does not support DecompressionStream for .zip files.");
}
async function extractTextFilesFromZip(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocdOffset = findEocd(view);
  if (eocdOffset === -1) {
    throw new Error("Invalid ZIP file: end-of-central-directory record not found.");
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder("utf-8", { fatal: false });
  const results = [];

  let ptr = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (ptr + 46 > view.byteLength || view.getUint32(ptr, true) !== CD_SIG) {
      break;
    }

    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const lfhOffset = view.getUint32(ptr + 42, true);

    const name = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    const lower = name.toLowerCase();
    const isTextCandidate =
      !name.endsWith("/") &&
      (lower.endsWith(".log") ||
        lower.endsWith(".txt") ||
        lower.endsWith(".ini") ||
        lower.endsWith(".err") ||
        lower.endsWith(".env"));

    if (!isTextCandidate) continue;
    if (lfhOffset + 30 > view.byteLength || view.getUint32(lfhOffset, true) !== LFH_SIG) {
      continue;
    }

    const lfhNameLen = view.getUint16(lfhOffset + 26, true);
    const lfhExtraLen = view.getUint16(lfhOffset + 28, true);
    const dataStart = lfhOffset + 30 + lfhNameLen + lfhExtraLen;
    const slice = bytes.subarray(dataStart, dataStart + compSize);

    let unpacked;
    if (method === 0) {
      unpacked = slice;
    } else if (method === 8) {
      unpacked = await inflateRaw(slice);
    } else {
      continue;
    }

    // Handle UTF-16LE logs if present
    let text;
    if (unpacked.length >= 2 && unpacked[0] === 0xff && unpacked[1] === 0xfe) {
      text = new TextDecoder("utf-16le").decode(unpacked.subarray(2));
    } else {
      text = decoder.decode(unpacked);
    }

    results.push({ name, text });
  }

  return results;
}


  // --- src/analyzer.js ---
// LarpCity Log & Crash Doctor - Core Diagnostic Engine
// 100% pure JS, runs in browser or Node.js with zero external dependencies.

const SEVERITY_ORDER = { critical: 0, warning: 1, info: 2, ok: 3 };
function stripAnsi(text) {
  if (!text) return "";
  // eslint-disable-next-line no-control-regex
  return text.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
}
function redactText(text) {
  if (!text) return "";
  return stripAnsi(text)
    // Keep apostrophes inside names like O'Connor, but leave closing quotes intact.
    .replace(/((?:[A-Za-z]:|drive_c)[\\/]+users[\\/]+)(?:[^\\/\r\n"']|'(?=[^\s\\/"']))+/gi, "$1<redacted>")
    .replace(/(\/home\/)(?:[^/\r\n"']|'(?=[^\s/"']))+/gi, "$1<redacted>")
    .replace(/(\/Users\/)(?:[^/\r\n"']|'(?=[^\s/"']))+/g, "$1<redacted>");
}

function findMatchingLines(lines, regex, maxLines = 4) {
  const hits = [];
  for (let i = 0; i < lines.length; i++) {
    if (regex.test(lines[i])) {
      hits.push(`L${i + 1}: ${lines[i].trim()}`);
      if (hits.length >= maxLines) break;
    }
  }
  return hits;
}
function extractMetadata(combinedText) {
  const meta = {
    build: null,
    gpu: null,
    vramGb: null,
    driver: null,
    os: null,
    isLinux: false,
    isNvidia: false,
    isAmd: false,
    consoleProfile: null,
    streamBudgetMb: null,
    nvHeapMb: null,
    outputResolution: null,
    swapChainResolution: null,
    upscaler: null,
    frameGen: null,
    exitCode: null,
    fpsSamples: [],
    drawSamples: [],
    timeline: [],
    cacheMisses: null,
    cacheHits: null,
  };

  // Build version
  const buildMatch =
    combinedText.match(/larp(?:\s+build)?\s+(v?\d+\.\d+\.\d+(?:-[A-Za-z0-9.]+)?)/i) ||
    combinedText.match(/LarpCity\s+(v?\d+\.\d+\.\d+(?:-[A-Za-z0-9.]+)?)/i) ||
    combinedText.match(/\b(?:build|version)\s*[:=]\s*"?(v?\d+\.\d+\.\d+(?:-[A-Za-z0-9.+]+)?)"?/i);
  if (buildMatch) meta.build = buildMatch[1];

  // GPU (prefer structured adapter=... before vendor= / vram_mb= / newline)
  const kvGpuMatch = combinedText.match(
    /\badapter\s*[:=]\s*"?([^"\r\n,;(]+?)"?(?=\s+(?:vendor|device|vram_mb|driver|luid|subsys)\s*=|[\r\n,;(]|$)/i
  );
  const genericGpuMatch =
    combinedText.match(
      /((?:NVIDIA\s+GeForce\s+)?(?:RTX|GTX)\s+\d{3,4}(?:\s*(?:Ti|SUPER))?|AMD\s+Radeon\s+RX\s+\d{3,4}(?:\s*(?:XT|XTX|GRE))?|Intel\s+Arc\s+[A-Z]\d{3})/i
    );
  if (kvGpuMatch && /(?:NVIDIA|GeForce|RTX|GTX|Radeon|AMD|RX\s*\d+|Arc\s*[A-Z]?\d+|Intel)/i.test(kvGpuMatch[1])) {
    meta.gpu = kvGpuMatch[1].trim();
  } else if (genericGpuMatch) {
    meta.gpu = genericGpuMatch[1].trim();
  }

  if (/nvidia|geforce|\brtx\b|\bgtx\b|nv-profile|vendor=0x10de/i.test(combinedText)) {
    meta.isNvidia = true;
  }
  if (/radeon|amdxc64|\brx\s*[5679]\d{2,3}\b|radv|vendor=0x1002/i.test(combinedText)) {
    meta.isAmd = true;
  }

  // VRAM (supports vram_mb=7956 as well as "8 GB")
  const vramMbKv = combinedText.match(/\bvram_mb\s*=\s*(\d+)/i);
  const vramMatch =
    combinedText.match(/(?:vram|dedicated(?:\s+video)?\s+memory)\s*[:=]?\s*(\d+(?:\.\d+)?)\s*(GB|GiB|MB|MiB)/i) ||
    combinedText.match(/(?:RTX|GTX|RX)\s+\d{3,4}(?:\s*(?:Ti|SUPER|XT|XTX))?[^\r\n]{0,20}?(\d{1,2})\s*(GB|GiB)/i);
  if (vramMbKv) {
    meta.vramGb = Math.round((parseInt(vramMbKv[1], 10) / 1024) * 10) / 10;
  } else if (vramMatch) {
    const val = parseFloat(vramMatch[1]);
    const unit = vramMatch[2].toLowerCase();
    meta.vramGb = unit.startsWith("g") ? val : Math.round((val / 1024) * 10) / 10;
  }

  // Driver
  const driverMatch = combinedText.match(/\bdriver(?:\s+version)?\s*[:=]\s*"?([0-9][0-9.\s()-]{2,28})"?/i);
  if (driverMatch) meta.driver = driverMatch[1].trim();

  // OS / Linux Proton
  if (/vkd3d-proton|proton|umu-run|linux\.env|RADV|Xid\s+\d+|\/home\//i.test(combinedText)) {
    meta.isLinux = true;
    const protonMatch = combinedText.match(/((?:GE-)?Proton[\s-]*[A-Za-z0-9.-]+)/i);
    meta.os = protonMatch ? `Linux (${protonMatch[1]})` : "Linux / Proton";
  } else {
    const winBuildMatch = combinedText.match(/Windows\s+10\.0\s+build\s+(\d+)/i);
    if (winBuildMatch) {
      const buildNum = parseInt(winBuildMatch[1], 10);
      meta.os = buildNum >= 22000 ? `Windows 11 (build ${buildNum})` : `Windows 10 (build ${buildNum})`;
    } else {
      const winMatch = combinedText.match(/(Windows\s+\d+[^\r\n|,]{0,24})/i);
      if (winMatch) meta.os = winMatch[1].trim();
    }
  }

  // Console profile
  const consoleMatch = combinedText.match(/(?:--console|console(?:\s+profile)?\s*[:=])\s*(series-[sx]|scarlett|anaconda|lockhart)/i);
  if (consoleMatch) meta.consoleProfile = consoleMatch[1].toLowerCase();

  // Stream budget
  const budgetMatch =
    combinedText.match(/lowered\s+from\s+\d+\s*MB\s+to\s+(\d+)\s*MB/i) ||
    combinedText.match(/(?:--stream-budget|stream_budget\s*=\s*)\s*(\d+)/i);
  if (budgetMatch) meta.streamBudgetMb = parseInt(budgetMatch[1], 10);

  // NVIDIA shader heap
  const heapMatch =
    combinedText.match(/shader\s+heap[^\r\n]{0,40}?(\d+)\s*(?:MiB|MB)/i) ||
    combinedText.match(/nv-profile\s+--mb\s+(\d+)/i);
  if (heapMatch) meta.nvHeapMb = parseInt(heapMatch[1], 10);

  // Resolutions
  const swapMatch = combinedText.match(/swap\s+chain[^\r\n]*width=(\d+)\s+height=(\d+)/i);
  if (swapMatch) meta.swapChainResolution = `${swapMatch[1]}x${swapMatch[2]}`;

  const outMatch =
    combinedText.match(/output=(\d+x\d+)/i) ||
    combinedText.match(/picture=(\d+x\d+)/i) ||
    combinedText.match(/Output\s*[:|]\s*(\d+x\d+)/i);
  if (outMatch) meta.outputResolution = outMatch[1];

  // Upscaler & Frame Gen
  if (/DLSS/i.test(combinedText)) meta.upscaler = "DLSS";
  else if (/\bFSR\b/i.test(combinedText)) meta.upscaler = "FSR";
  else if (/DittoSR/i.test(combinedText)) meta.upscaler = "DittoSR";

  if (/frame\s*generation\s*[:=]?\s*(off|0|false)/i.test(combinedText) || /LARP_FRAME_GENERATION=off/i.test(combinedText)) {
    meta.frameGen = "Off";
  } else if (/dlssfg|frame\s+generation:\s+feature\s+made|frame_generation\s*=\s*(?:2x|3x|4x|on)/i.test(combinedText)) {
    meta.frameGen = "On";
  }

  // Exit code
  const exitMatch = combinedText.match(/exit(?:\s+code)?\s*[:=]?\s*(-?\d+|0x[0-9a-fA-F]+)/i);
  if (exitMatch) meta.exitCode = exitMatch[1];

  // Shader cache hits/misses
  const missMatch = combinedText.match(/shader_cache_misses=(\d+)/i);
  if (missMatch) meta.cacheMisses = parseInt(missMatch[1], 10);
  const hitMatch = combinedText.match(/shader_cache_hits=(\d+)/i);
  if (hitMatch) meta.cacheHits = parseInt(hitMatch[1], 10);

  // Full FPS, frame-time, & draw-call timeline (no 200-sample cap)
  const rawLines = combinedText.split(/\r?\n/);
  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    const fpsM = line.match(/(\d+(?:\.\d+)?)\s*fps\b/i);
    const drawM = line.match(/(\d{2,5})\s*draws\/frame\b/i);
    if (fpsM) {
      const fps = parseFloat(fpsM[1]);
      if (fps > 0 && fps < 1000) {
        meta.fpsSamples.push(fps);
        const msM = line.match(/(\d+(?:\.\d+)?)\s*ms\b/i);
        const ms = msM ? parseFloat(msM[1]) : Math.round((1000 / fps) * 10) / 10;
        const draws = drawM ? parseInt(drawM[1], 10) : null;
        if (draws !== null) meta.drawSamples.push(draws);
        meta.timeline.push({ line: i + 1, fps, ms, draws });
      }
    } else if (drawM) {
      meta.drawSamples.push(parseInt(drawM[1], 10));
    }
  }

  return meta;
}
function analyzeLogs(files) {
  const normalizedFiles = Array.isArray(files)
    ? files.filter((f) => f && typeof f.text === "string" && f.text.trim().length > 0)
    : [];

  const combinedText = stripAnsi(normalizedFiles.map((f) => f.text).join("\n"));
  const lines = combinedText.split(/\r?\n/);
  const meta = extractMetadata(combinedText);
  const findings = [];

  const addFinding = (finding) => {
    findings.push({
      id: finding.id,
      severity: finding.severity,
      title: finding.title,
      summary: finding.summary,
      fixes: finding.fixes || [],
      command: finding.command || null,
      evidence: (finding.evidence || []).map(redactText),
      docRef: finding.docRef || "docs/troubleshooting-and-crashes.md",
    });
  };

  // 1. DXGI_ERROR_DEVICE_REMOVED (0x887A0005 / -2005270523)
  const devRemovedRegex = /0x887A0005|-2005270523|DXGI_ERROR_DEVICE_REMOVED/i;
  if (devRemovedRegex.test(combinedText)) {
    const recommendedMb = meta.vramGb && meta.vramGb <= 8 ? 1024 : 2048;
    const isSmallHeap = meta.nvHeapMb !== null && meta.nvHeapMb <= 512;
    const fixes = meta.isNvidia
      ? [
          `Open PowerShell as Administrator and raise NVIDIA's shader heap to ${recommendedMb} MiB (default is 512 MiB, which fills up once ~2,200+ RT/compute pipelines load).`,
          "Verify the profile applied by running `larp.exe nv-profile` without flags.",
          "Make sure Resizable BAR is enabled in BIOS and Windows Hardware-Accelerated GPU Scheduling (HAGS) is enabled.",
          "If it still crashes after raising the heap, run with `LARP_D3D12_DRED=1` and attach `bin\\larp.exe zip-logs` to issue #6615.",
        ]
      : [
          "Launch with `series-s.cmd` and lower Texture Detail in the F10 menu.",
          "Delete `Larp\\cache` so stale pipelines are rebuilt cleanly.",
          "Keep `stream_budget` at default or `2500` on 8-12 GB cards (do not drop it too low).",
        ];

    addFinding({
      id: "dxgi-device-removed",
      severity: "critical",
      title: "GPU Device Removed (0x887A0005 / exit -2005270523)",
      summary: meta.isNvidia
        ? isSmallHeap
          ? `Detected a D3D12 device-removed crash with a ${meta.nvHeapMb} MiB NVIDIA shader heap. This is the #1 cause of NVIDIA crashes right after loading.`
          : "Detected a D3D12 device-removed crash (0x887A0005). On NVIDIA GPUs this is most often caused by the default 512 MiB shader heap filling up."
        : "Detected a D3D12 device-removed crash (0x887A0005), meaning the GPU driver reset mid-frame (often VRAM/pipeline pressure or driver timeout).",
      fixes,
      command: meta.isNvidia
        ? `& "C:\\path\\to\\Larp\\bin\\larp.exe" nv-profile --mb ${recommendedMb}`
        : null,
      evidence: findMatchingLines(lines, devRemovedRegex),
    });
  }

  // 2. DXGI_ERROR_DEVICE_HUNG (0x887A0006 / -2005270522)
  const devHungRegex = /0x887A0006|-2005270522|DXGI_ERROR_DEVICE_HUNG/i;
  if (devHungRegex.test(combinedText)) {
    addFinding({
      id: "dxgi-device-hung",
      severity: "critical",
      title: "GPU Device Hung (0x887A0006 / exit -2005270522)",
      summary:
        "The GPU stopped responding to D3D12 commands and Windows triggered a TDR reset. Capturing DRED breadcrumbs identifies which pass stalled.",
      fixes: [
        "If on NVIDIA, ensure the shader heap is raised with `larp.exe nv-profile --mb 2048` (or `1024` on 8 GB cards).",
        "Re-run with `LARP_D3D12_DRED=1` so `play.log` records the exact in-flight command window.",
        "Test in Safe Mode (`--safe`) to rule out mods, frame generation, or a corrupt pipeline cache.",
      ],
      command: `$env:LARP_D3D12_DRED = "1"`,
      evidence: findMatchingLines(lines, devHungRegex),
    });
  }

  // 3. AMD amdxc64.dll 0xC0000005 shader compile crash
  const amdCrashRegex = /amdxc64\.dll|cad3ecfdcdcf2a7d/i;
  if (amdCrashRegex.test(combinedText)) {
    const hasGlassHash = /cad3ecfdcdcf2a7d/i.test(combinedText);
    addFinding({
      id: "amd-compiler-crash",
      severity: "critical",
      title: "AMD Shader Compiler Crash (amdxc64.dll / 0xC0000005)",
      summary: hasGlassHash
        ? "Detected the known AMD RDNA 3/4 compiler null-pointer crash on pixel shader `cad3ecfdcdcf2a7d` (breakable-glass alpha prepass)."
        : "Detected an access violation inside AMD's `amdxc64.dll` during shader compilation.",
      fixes: [
        "Update to the latest AMD Radeon [Test] build from LarpCity Releases.",
        "Delete the entire `Larp\\cache` folder (mandatory—otherwise old cached DXIL is still fed to `amdxc64.dll`).",
        "Launch using `series-s.cmd`.",
        "If a specific shader hash still faults on an experimental driver, skip it temporarily with `$env:LARP_LEAVE_OUT = '<16-char-hex-hash>'`.",
      ],
      command: `Remove-Item -Recurse -Force .\\Larp\\cache`,
      evidence: findMatchingLines(lines, /amdxc64\.dll|cad3ecfdcdcf2a7d|0xC0000005|-1073741819/i),
    });
  }

  // 4. larp-image-…dll+0x56edab access violation
  const imageReadRegex = /0x56edab/i;
  if (imageReadRegex.test(combinedText)) {
    addFinding({
      id: "larp-image-56edab",
      severity: "critical",
      title: "Title Image Access Violation (+0x56edab / 0xC0000005)",
      summary:
        "Detected an unhandled access violation at `larp-image-...dll+0x56edab`. This is a known Windows title-image read fault documented in section 2F.",
      fixes: [
        "Update to the latest LarpCity release and test in Safe Mode (`--safe`) with mods disabled.",
        "Attach `crashes.log` and `play.log` via `bin\\larp.exe zip-logs` if it reproduces on the latest build.",
      ],
      evidence: findMatchingLines(lines, imageReadRegex),
    });
  }

  // 5. Generic 0xC0000005 if neither AMD nor +0x56edab matched
  const genericAvRegex = /0xC0000005|-1073741819/i;
  if (genericAvRegex.test(combinedText) && !amdCrashRegex.test(combinedText) && !imageReadRegex.test(combinedText)) {
    addFinding({
      id: "access-violation",
      severity: "critical",
      title: "Access Violation (0xC0000005 / exit -1073741819)",
      summary:
        "The process hit an unhandled memory access violation. Check `crashes.log` for the faulting module name and offset.",
      fixes: [
        "Run in Safe Mode (`--safe`) to rule out `.asi`/`.dll` mods, MFG Unlocker, or a corrupt pipeline cache.",
        "Drop `crashes.log` here too (or attach the full `zip-logs` archive) for module-level diagnosis.",
      ],
      evidence: findMatchingLines(lines, genericAvRegex),
    });
  }

  // 6. Abort 0xC0000409 / WaterTarget
  const waterAbortRegex = /WaterTarget.*no host copy|0xC0000409|-1073740791/i;
  if (waterAbortRegex.test(combinedText)) {
    const isWater = /WaterTarget/i.test(combinedText);
    addFinding({
      id: "abort-watertarget",
      severity: "critical",
      title: isWater
        ? "WaterTarget Missing Host Copy Abort (0xC0000409)"
        : "Process Abort (0xC0000409 / exit -1073740791)",
      summary: isWater
        ? "LarpCity aborted because `(WaterTarget): no host copy of the texture` was encountered."
        : "LarpCity exited with a fatal abort (0xC0000409). Check the last diagnostic line in `play.log` or `crashes.log`.",
      fixes: [
        "Follow Section 2C in `docs/troubleshooting-and-crashes.md`.",
        "Update to the latest release and verify with `--safe` before clearing `Larp\\cache`.",
      ],
      evidence: findMatchingLines(lines, waterAbortRegex),
    });
  }

  // 7. Unsupported GPU (Exit 78 / 0x4E)
  const unsupportedGpuRegex = /host device:\s*(?:unsupported GPU|no usable D3D12 device)|SV_Barycentrics|exit(?:\s+code)?\s*[:=]?\s*(?:78|0x4E)\b/i;
  if (unsupportedGpuRegex.test(combinedText)) {
    const missingBary = /SV_Barycentrics|mesh shaders/i.test(combinedText);
    const noUsable = /no usable D3D12 device/i.test(combinedText);
    addFinding({
      id: "unsupported-gpu",
      severity: "critical",
      title: "Unsupported GPU or Missing D3D12 Feature (Exit 78 / 0x4E)",
      summary: missingBary
        ? "Your GPU/driver reports missing `SV_Barycentrics` or Mesh Shaders (SM 6.6). There is no fallback or bypass for these hardware features."
        : noUsable
          ? "No usable D3D12 adapter could be initialized (often missing enhanced barriers, outdated driver, or integrated GPU selected)."
          : "LarpCity refused startup (exit 78) because the GPU lacks a required capability (SM 6.6 mesh shaders, barycentrics, or DirectX Raytracing).",
      fixes: [
        "Update your GPU driver and ensure LarpCity is running on your discrete GPU (not integrated graphics).",
        "Keep the `Larp\\bin\\D3D12\\D3D12Core.dll` shipped in the official package.",
        "On Linux/Proton: update vkd3d-proton and your Vulkan driver, and make sure `VKD3D_CONFIG` does not contain `nodxr`.",
        "Only for missing ray-tracing stops: `LARP_ALLOW_NO_RT=1` bypasses the check, but 3D scenes will likely crash.",
      ],
      evidence: findMatchingLines(lines, unsupportedGpuRegex),
    });
  }

  // 8. Package mount failure (+0x2237178 / +0x2237320)
  const mountRegex = /0x2237178|0x2237320|appdata0\.rpf/i;
  if (mountRegex.test(combinedText)) {
    addFinding({
      id: "package-mount-failure",
      severity: "critical",
      title: "Game Package Mount Failure (+0x2237178 / +0x2237320)",
      summary:
        "Crashes within 1 second at System Init (Frame 0) happen when `appdata0.rpf` is missing, renamed, corrupted, or `game_scarlett_master.exe` is in the wrong folder.",
      fixes: [
        "Place `game_scarlett_master.exe` in the exact same directory as `appdata0.rpf` and the other `.rpf` files.",
        "Check for renamed files like `appdata0 (1).rpf` and verify archive integrity.",
        "Re-run `configure.cmd` after fixing the game directory.",
      ],
      evidence: findMatchingLines(lines, mountRegex),
    });
  }

  // 9. Linux / Proton Xid 13 / MMU fault & umu-run
  const xidRegex = /Xid\s*13|MMU\s+fault/i;
  if (xidRegex.test(combinedText)) {
    addFinding({
      id: "linux-xid13-mmu",
      severity: "critical",
      title: "Linux/Proton NVIDIA Xid 13 / GPU MMU Fault",
      summary:
        "Under vkd3d-proton, freed texture memory can be reclaimed by the driver before a late title read completes, causing NVIDIA Xid 13 / MMU faults.",
      fixes: [
        "Add `LARP_TITLE_TEXTURES_IN_HEAPS=1` to your `config.env` (Linux/Proton v1.2.6-linux-rc.2+).",
        "This does not invalidate your shader cache and can be toggled freely.",
        "Use Proton Experimental or GE-Proton 11-16 or newer.",
      ],
      command: `LARP_TITLE_TEXTURES_IN_HEAPS=1`,
      evidence: findMatchingLines(lines, xidRegex),
      docRef: "docs/linux.md",
    });
  }

  if (/umu-run.*(?:not found|missing|required)/i.test(combinedText)) {
    addFinding({
      id: "linux-umu-missing",
      severity: "critical",
      title: "Missing `umu-run` on Linux",
      summary: "LarpCity's Linux launcher (`setup.sh`) requires `umu-run` from umu-launcher.",
      fixes: [
        "Install `umu-launcher` from your distro package manager, or grab the release binary directly from umu-launcher's GitHub Releases page (recommended on Fedora 45).",
      ],
      evidence: findMatchingLines(lines, /umu-run/i),
      docRef: "docs/linux.md",
    });
  }

  // 10. Streaming budget starvation / regions unowned memory / low stream_budget
  const streamStarveRegex = /refused\s+[0-9.]+\s+for\s+the\s+budget|given\s+up\s+to\s+the\s+system|ERROR\s+larp_gpu::regions.*memory\s+the\s+GPU\s+owns/i;
  if (streamStarveRegex.test(combinedText) || (meta.streamBudgetMb !== null && meta.streamBudgetMb < 2000 && (meta.vramGb === null || meta.vramGb >= 8))) {
    const budgetNote = meta.streamBudgetMb
      ? `Your log shows \`stream_budget = ${meta.streamBudgetMb} MB\`.`
      : "";
    addFinding({
      id: "streaming-budget-pressure",
      severity: "warning",
      title: "Streamed Memory Pressure / Unowned GPU Regions",
      summary: `The streaming pool is shedding/refusing texture pages or hitting \`larp_gpu::regions\` unowned-memory errors, which can cause models to unload, stalls, or menu wedges. ${budgetNote}`.trim(),
      fixes: [
        "On 8-12 GB cards, keep `stream_budget` at default or `2500` in `Larp\\options.ini` (going below 2000 MB can trigger menu wedges or `+0x2279daa` issues).",
        "On 6 GB cards, try `stream_budget = 1500` in `Larp\\options.ini` and lower Texture Detail in F10.",
        "Avoid stacking an aggressive `stream_budget` cap on top of lowered `texture_detail` unless you are actively hitting VRAM OOM.",
      ],
      command: `stream_budget = 2500`,
      evidence: findMatchingLines(lines, new RegExp(`${streamStarveRegex.source}|pool\\s+budget\\s+lowered`, "i")),
    });
  }

  // 11. Frame generation / swap chain resolution mismatch (4K on smaller monitor)
  const fgResMismatch =
    meta.swapChainResolution === "3840x2160" &&
    meta.outputResolution &&
    meta.outputResolution !== "3840x2160";
  const fgWarnRegex = /frame\s+generation\s+makes\s+frames\s+larger|LARP_RESOLUTION/i;
  if (fgResMismatch || fgWarnRegex.test(combinedText)) {
    addFinding({
      id: "resolution-fg-mismatch",
      severity: "warning",
      title: "4K Swap Chain / Frame Generation Larger Than Monitor",
      summary: fgResMismatch
        ? `The swap chain is rendering at ${meta.swapChainResolution} while output is ${meta.outputResolution}. Running 4K frames on a smaller screen costs significant FPS and VRAM.`
        : "Frame generation is producing frames larger than your display resolution.",
      fixes: [
        `Set \`LARP_RESOLUTION=${meta.outputResolution || "1920x1080"}\` or change the Resolution row in the F10 menu to match your monitor.`,
      ],
      command: `$env:LARP_RESOLUTION = "${meta.outputResolution || "1920x1080"}"`,
      evidence: findMatchingLines(lines, /swap\s+chain.*width=|output=\d+x\d+|frame\s+generation.*larger/i),
      docRef: "docs/frame-generation.md",
    });
  }

  // 12. Mod / ASI error 126 or third-party winmm.dll proxy (ignore Windows' own SYSTEM32\WINMM.dll and optional SDL3.dll)
  const modConflictLines = lines
    .map((line, idx) => ({ line, idx }))
    .filter(({ line }) => {
      if (/SDL3\.dll/i.test(line)) return false;
      if (/winmm\.dll/i.test(line)) {
        if (/Windows' own|SYSTEM32[\\/]WINMM\.dll/i.test(line)) return false;
        return true;
      }
      if (/external\s+plugin\.dll/i.test(line)) return true;
      if (/error\s*126/i.test(line) && /\.asi|mods|plugin/i.test(line)) return true;
      return false;
    });
  if (modConflictLines.length > 0) {
    addFinding({
      id: "mod-dll-conflict",
      severity: "warning",
      title: "Mod / External DLL Conflict (Error 126 or Proxy DLL)",
      summary:
        "Detected a mod loader / external DLL conflict (`error 126` on a mod/plugin or a non-system `winmm.dll` proxy). Even Safe Mode cannot block a `winmm.dll` placed next to `larp.exe`.",
      fixes: [
        "Update to v1.2.6+ (which fixes `.asi` double-loading next to `external plugin.dll`).",
        "Remove any third-party `winmm.dll` proxy beside `larp.exe` and re-test with `--safe` (`LARP_NO_MODS=1`).",
      ],
      evidence: modConflictLines.slice(0, 4).map(({ line, idx }) => `L${idx + 1}: ${line.trim()}`),
    });
  }

  // 13. Menu wedge signature (~60 fps stuck at ~170 draws/frame after world-scale draws)
  const hadWorldDraws = meta.drawSamples.some((d) => d >= 2000);
  const stuckMenuDraws = meta.drawSamples.filter((d) => d >= 140 && d <= 200).length;
  if (hadWorldDraws && stuckMenuDraws >= 3) {
    addFinding({
      id: "menu-wedge-pattern",
      severity: "warning",
      title: "Possible Pause/Map Menu State Wedge Detected",
      summary:
        "Draw counts dropped from world-scale (2,000+ draws/frame) to a flat ~170 draws/frame across multiple samples, which matches the known pause/map menu wedge.",
      fixes: [
        "Raise `stream_budget` back to default (or `2500` on 8-12 GB GPUs) in `Larp\\options.ini`.",
        "Try disabling `LARP_TRAINER=0` if you use the trainer overlay while opening the map.",
      ],
      evidence: findMatchingLines(lines, /draws\/frame/i, 4),
    });
  }

  // 14. Safe Mode active
  const safeModeRegex = /safe\s+mode|LARP_SAFE_MODE=1|--safe\b/i;
  if (safeModeRegex.test(combinedText)) {
    addFinding({
      id: "safe-mode-active",
      severity: "info",
      title: "Session Ran in Safe Mode",
      summary:
        "Safe Mode disables mods, frame generation, and borderless/fullscreen so you can isolate crashes from optional features.",
      fixes: [
        "If the game runs cleanly in Safe Mode, re-enable one feature at a time (mods, frame generation, fullscreen) to find the trigger.",
      ],
      evidence: findMatchingLines(lines, safeModeRegex),
    });
  }

  // 15. Shader cache health
  if (meta.cacheMisses !== null) {
    if (meta.cacheMisses === 0) {
      addFinding({
        id: "shader-cache-warm",
        severity: "ok",
        title: "Warm Shader Cache Verified (0 Misses)",
        summary: `Your shader cache is warm (\`shader_cache_misses=0\`${meta.cacheHits !== null ? `, ${meta.cacheHits} hits` : ""}). No shader recompilation overhead was detected.`,
        fixes: ["Keep your existing `Larp\\cache` folder when updating between `Cache: NONE` builds."],
        evidence: findMatchingLines(lines, /shader_cache_misses=/i, 2),
      });
    } else if (meta.cacheMisses > 50) {
      addFinding({
        id: "shader-cache-cold",
        severity: "info",
        title: `Cold Shader Cache Compilation (${meta.cacheMisses} Misses)`,
        summary:
          "Many pipelines were compiled during this run. First starts after a `Cache: FULL` update normally stutter and take several minutes; judge performance on the 2nd or 3rd warm launch.",
        fixes: ["Let the first run finish building the cache, then restart before benchmarking FPS or stalls."],
        evidence: findMatchingLines(lines, /shader_cache_misses=/i, 2),
      });
    }
  }

  // Fallback if no critical/warning findings
  if (findings.length === 0) {
    addFinding({
      id: "no-known-crash",
      severity: "ok",
      title: "No Known Fatal Crash Signatures Found",
      summary:
        "No matching fatal exit codes, GPU removals, or known error signatures were found in the provided text.",
      fixes: [
        "If the game crashed silently, also drop `crashes.log` or the full `bin\\larp.exe zip-logs` archive.",
        "For GPU hangs, re-run with `LARP_D3D12_DRED=1` to capture DRED breadcrumbs.",
      ],
      evidence: [],
    });
  }

  findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  // Compute FPS stats (median, avg, 1% low, stutter spikes) & draw stats
  let fpsStats = null;
  if (meta.fpsSamples.length > 0) {
    const sorted = [...meta.fpsSamples].sort((a, b) => a - b);
    const count = sorted.length;
    const median = sorted[Math.floor(count / 2)];
    const avg = sorted.reduce((acc, v) => acc + v, 0) / count;
    const min = sorted[0];
    const max = sorted[count - 1];
    // 1% low: average of the slowest 1% of samples (at least 1 sample)
    const lowCount = Math.max(1, Math.ceil(count * 0.01));
    const onePercentLow = sorted.slice(0, lowCount).reduce((acc, v) => acc + v, 0) / lowCount;
    const times = meta.timeline.map((pt) => pt.ms).sort((a, b) => a - b);
    const middle = Math.floor(count / 2);
    const medianMs = count % 2 ? times[middle] : (times[middle - 1] + times[middle]) / 2;
    // A consistently slow session need not contain any sudden stalls.
    const thresholdMs = Math.max(50, 2.5 * medianMs);
    const stutterCount = times.reduce((n, ms) => n + Number(ms > thresholdMs), 0);
    const worstFrameMs = times[count - 1];
    fpsStats = { count, avg, median, onePercentLow, min, max, stutterCount, worstFrameMs };
  }

  let drawStats = null;
  if (meta.drawSamples.length > 0) {
    const sortedDraws = [...meta.drawSamples].sort((a, b) => a - b);
    drawStats = {
      count: sortedDraws.length,
      median: sortedDraws[Math.floor(sortedDraws.length / 2)],
      max: sortedDraws[sortedDraws.length - 1],
    };
  }

  const cleanLog = buildCleanLog(normalizedFiles);
  const fixFiles = generateFixFiles(meta, findings);
  const healthScore = computeHealthScore(findings, fpsStats);
  const cleanLines = cleanLog
    .split(/\r?\n/)
    .map((text, idx) => {
      let level = "info";
      if (/\bERROR\b|panicked at|assertion.*failed|FATAL|0x887A0005|0x887A0006|0xC0000005|0xC0000409|SIGSEGV|Xid\s*13|MMU\s+fault/i.test(text)) {
        level = "error";
      } else if (/\bWARN\b/i.test(text)) {
        level = "warn";
      } else if (/\d+(?:\.\d+)?\s*fps\b/i.test(text)) {
        level = "fps";
      }
      return { num: idx + 1, level, text };
    });

  const bugCandidates = extractBugCandidates(cleanLines);

  return {
    fileCount: normalizedFiles.length,
    fileNames: normalizedFiles.map((f) => f.name),
    lineCount: lines.length,
    meta,
    fpsStats,
    drawStats,
    healthScore,
    findings,
    bugCandidates,
    cleanLog,
    cleanLines,
    fixFiles,
    reportMarkdown: buildIssueReport(meta, fpsStats, findings, normalizedFiles),
  };
}
function extractBugCandidates(cleanLines) {
  if (!Array.isArray(cleanLines) || cleanLines.length === 0) return [];
  const BENIGN_NOISE =
    /SDL3\.dll.*(?:126|not found)|WINMM\.dll|WARN\s+larp_gpu::regions/i;

  const grouped = new Map();

  for (let i = 0; i < cleanLines.length; i++) {
    const lineObj = cleanLines[i];
    const text = (lineObj.text || "").trim();
    if (!text || text.startsWith("=====") || BENIGN_NOISE.test(text)) continue;

    let category = null;
    let severity = "warning";
    if (/panicked at|assertion.*failed|unreachable code|stack backtrace/i.test(text)) {
      category = "Panic / Assert";
      severity = "critical";
    } else if (/0x887A0005|0x887A0006|0xC0000005|0xC0000409|SIGSEGV|SIGABRT|ACCESS_VIOLATION|Unhandled exception|Xid\s*13|MMU\s+fault|\bFATAL\b/i.test(text)) {
      category = "Crash / Fault";
      severity = "critical";
    } else if (/\bERROR\b.*(?:shader|pipeline|d3d12|dxgi|vulkan|vk_|gpu|device|swap.?chain|heap|vram)/i.test(text)) {
      category = "GPU / Shader Error";
      severity = "critical";
    } else if (/\bERROR\b|failed to (?:load|mount|compile|create|allocate|open)|out of memory|\bOOM\b/i.test(text)) {
      category = "Runtime Error";
      severity = "warning";
    }

    if (!category) continue;

    // Normalize signature by removing leading timestamps & volatile hex/numbers
    const cleanedMsg = text
      .replace(/^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?\s*/i, "")
      .replace(/^\[\d+[:.\d]*\]\s*/, "")
      .trim();
    const sigKey = cleanedMsg
      .replace(/0x[0-9a-f]+/gi, "0xHEX")
      .replace(/\b\d+(?:\.\d+)?\b/g, "N")
      .slice(0, 110)
      .toLowerCase();

    if (grouped.has(sigKey)) {
      grouped.get(sigKey).count += 1;
    } else {
      const start = Math.max(0, i - 2);
      const end = Math.min(cleanLines.length, i + 4);
      const context = cleanLines
        .slice(start, end)
        .map((l) => `L${l.num}: ${l.text}`)
        .join("\n");
      const title =
        cleanedMsg.length > 96 ? `${cleanedMsg.slice(0, 93)}...` : cleanedMsg;
      grouped.set(sigKey, {
        id: `bug-${grouped.size + 1}`,
        category,
        severity,
        title,
        line: lineObj.num,
        count: 1,
        sampleLine: cleanedMsg,
        context,
      });
    }
  }

  return Array.from(grouped.values())
    .sort((a, b) => {
      if (a.severity !== b.severity) return a.severity === "critical" ? -1 : 1;
      return b.count - a.count;
    })
    .slice(0, 12);
}
function computeHealthScore(findings, fpsStats) {
  let score = 100;
  const criticalCount = findings.filter((f) => f.severity === "critical").length;
  const warningCount = findings.filter((f) => f.severity === "warning").length;

  score -= criticalCount * 45;
  score -= warningCount * 15;

  if (fpsStats) {
    if (fpsStats.onePercentLow < 20) score -= 12;
    else if (fpsStats.onePercentLow < 30) score -= 5;
    if (fpsStats.stutterCount >= 5) score -= 10;
    else if (fpsStats.stutterCount > 0) score -= 4;
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  let label = "Healthy Run";
  let tone = "ok";
  if (criticalCount > 0 || score < 50) {
    label = criticalCount > 0 ? "Critical Crash Detected" : "Needs Attention";
    tone = "critical";
  } else if (warningCount > 0 || score < 80) {
    label = "Playable with Warnings";
    tone = "warning";
  }
  return { score, label, tone, criticalCount, warningCount };
}
function buildCleanLog(files) {
  if (!Array.isArray(files) || files.length === 0) return "";
  if (files.length === 1) return redactText(files[0].text);
  return files
    .map((f) => `===== ${f.name} =====\n${redactText(f.text)}`)
    .join("\n\n");
}
function generateFixFiles(meta, findings) {
  const ids = new Set(findings.map((f) => f.id));
  const vram = meta.vramGb;
  const isLowVram = vram !== null && vram <= 6.5;
  const isMidVram = vram !== null && vram > 6.5 && vram <= 12.5;
  const recommendedHeap = vram !== null && vram <= 8.5 ? 1024 : 2048;
  const recommendedBudget = isLowVram ? 1500 : isMidVram ? 2500 : null;
  const targetRes = meta.outputResolution || (meta.swapChainResolution === "3840x2160" ? "1920x1080" : null);

  // 1. Tailored Larp\options.ini
  const iniLines = [
    "; Generated by LarpCity Log & Crash Doctor (100% local)",
    `; Detected hardware: ${meta.gpu || "Unknown GPU"}${vram ? ` (${vram} GB VRAM)` : ""} | ${meta.os || "Unknown OS"}`,
    "; Place this file in your Larp\\ folder (back up your existing options.ini first).",
    "",
  ];
  if (recommendedBudget) {
    iniLines.push(`stream_budget = ${recommendedBudget}`);
  } else {
    iniLines.push("; stream_budget left at automatic default for >12 GB VRAM cards");
  }
  if (isLowVram) {
    iniLines.push("texture_detail = 1");
  }
  if (ids.has("resolution-fg-mismatch") && targetRes) {
    iniLines.push(`resolution = ${targetRes}`);
  }

  // 2. Tailored PowerShell fix script (fix-larp.ps1)
  const psLines = [
    "# Generated by LarpCity Log & Crash Doctor",
    "# Right-click -> Run with PowerShell (run as Administrator if applying nv-profile)",
    '$ErrorActionPreference = "Stop"',
    '$LarpDir = Read-Host "Enter path to your Larp folder (e.g. C:\\Users\\You\\Desktop\\larp\\Larp)"',
    '$LarpExe = Join-Path $LarpDir "bin\\larp.exe"',
    'if (-not (Test-Path $LarpExe)) { throw "Could not find $LarpExe" }',
    "",
  ];

  let actionCount = 0;

  if (meta.isNvidia && (ids.has("dxgi-device-removed") || ids.has("dxgi-device-hung") || (meta.nvHeapMb !== null && meta.nvHeapMb <= 512))) {
    actionCount++;
    psLines.push(
      `Write-Host "Raising NVIDIA shader heap to ${recommendedHeap} MiB..." -ForegroundColor Cyan`,
      `& $LarpExe nv-profile --mb ${recommendedHeap}`,
      `& $LarpExe nv-profile`,
      ""
    );
  }

  if (ids.has("amd-compiler-crash") || ids.has("dxgi-device-removed") || ids.has("abort-watertarget")) {
    actionCount++;
    psLines.push(
      '$CacheDir = Join-Path $LarpDir "cache"',
      'if (Test-Path $CacheDir) {',
      '  Write-Host "Clearing stale shader cache at $CacheDir..." -ForegroundColor Yellow',
      '  Remove-Item -Recurse -Force $CacheDir',
      '}',
      ""
    );
  }

  if (ids.has("dxgi-device-hung")) {
    actionCount++;
    psLines.push(
      'Write-Host "Enabling D3D12 DRED breadcrumbs for next launch..." -ForegroundColor Cyan',
      '$env:LARP_D3D12_DRED = "1"',
      ""
    );
  }

  if (ids.has("resolution-fg-mismatch") && targetRes) {
    actionCount++;
    psLines.push(
      `Write-Host "Matching render resolution to monitor (${targetRes})..." -ForegroundColor Cyan`,
      `$env:LARP_RESOLUTION = "${targetRes}"`,
      ""
    );
  }

  if (actionCount === 0) {
    psLines.push(
      'Write-Host "No critical crash fixes required for this log." -ForegroundColor Green',
      meta.isNvidia
        ? `Write-Host "Tip: You can verify your NVIDIA shader heap anytime with: & '$LarpExe' nv-profile"`
        : 'Write-Host "Tip: Keep Larp\\cache intact between Cache: NONE updates for warm launches."',
      ""
    );
  }

  psLines.push('Write-Host "Done! You can now launch LarpCity." -ForegroundColor Green');

  return {
    optionsIniName: "options.ini",
    optionsIni: iniLines.join("\n") + "\n",
    scriptName: meta.isLinux ? "fix-larp.env" : "fix-larp.ps1",
    scriptContent: meta.isLinux
      ? [
          "# Generated by LarpCity Log & Crash Doctor for Linux / Proton config.env",
          ids.has("linux-xid13-mmu") ? "LARP_TITLE_TEXTURES_IN_HEAPS=1" : "# LARP_TITLE_TEXTURES_IN_HEAPS=1",
          ids.has("resolution-fg-mismatch") && targetRes ? `LARP_RESOLUTION=${targetRes}` : "# LARP_RESOLUTION=1920x1080",
          "",
        ].join("\n")
      : psLines.join("\n") + "\n",
  };
}
function compareAnalyses(baseRes, nextRes) {
  const diffNum = (a, b) => (a != null && b != null ? Math.round((b - a) * 10) / 10 : null);
  const pctNum = (a, b) => (a != null && b != null && a > 0 ? Math.round(((b - a) / a) * 1000) / 10 : null);

  const bFps = baseRes.fpsStats;
  const nFps = nextRes.fpsStats;

  const metrics = {
    medianFps: {
      before: bFps ? bFps.median : null,
      after: nFps ? nFps.median : null,
      delta: diffNum(bFps?.median, nFps?.median),
      pct: pctNum(bFps?.median, nFps?.median),
    },
    avgFps: {
      before: bFps ? Math.round(bFps.avg * 10) / 10 : null,
      after: nFps ? Math.round(nFps.avg * 10) / 10 : null,
      delta: diffNum(bFps?.avg, nFps?.avg),
      pct: pctNum(bFps?.avg, nFps?.avg),
    },
    onePercentLow: {
      before: bFps ? Math.round(bFps.onePercentLow * 10) / 10 : null,
      after: nFps ? Math.round(nFps.onePercentLow * 10) / 10 : null,
      delta: diffNum(bFps?.onePercentLow, nFps?.onePercentLow),
      pct: pctNum(bFps?.onePercentLow, nFps?.onePercentLow),
    },
    stutters: {
      before: bFps ? bFps.stutterCount : null,
      after: nFps ? nFps.stutterCount : null,
      delta: diffNum(bFps?.stutterCount, nFps?.stutterCount),
    },
    medianDraws: {
      before: baseRes.drawStats ? baseRes.drawStats.median : null,
      after: nextRes.drawStats ? nextRes.drawStats.median : null,
      delta: diffNum(baseRes.drawStats?.median, nextRes.drawStats?.median),
    },
  };

  const settingsKeys = [
    ["Build", "build"],
    ["Console Profile", "consoleProfile"],
    ["Stream Budget (MB)", "streamBudgetMb"],
    ["NVIDIA Shader Heap (MiB)", "nvHeapMb"],
    ["Resolution", "outputResolution"],
    ["Upscaler", "upscaler"],
    ["Frame Generation", "frameGen"],
  ];

  const settingsDiff = [];
  for (const [label, key] of settingsKeys) {
    const beforeVal = baseRes.meta[key] ?? "—";
    const afterVal = nextRes.meta[key] ?? "—";
    if (String(beforeVal) !== String(afterVal)) {
      settingsDiff.push({ label, before: String(beforeVal), after: String(afterVal) });
    }
  }

  const isIssue = (f) => f.severity === "critical" || f.severity === "warning";
  const baseIssues = new Map(baseRes.findings.filter(isIssue).map((f) => [f.id, f.title]));
  const nextIssues = new Map(nextRes.findings.filter(isIssue).map((f) => [f.id, f.title]));

  const resolvedIssues = [];
  for (const [id, title] of baseIssues) {
    if (!nextIssues.has(id)) resolvedIssues.push(title);
  }
  const newIssues = [];
  for (const [id, title] of nextIssues) {
    if (!baseIssues.has(id)) newIssues.push(title);
  }

  const fmt = (v, suffix = "") => (v == null ? "—" : `${v}${suffix}`);
  const fmtDelta = (d, pct, suffix = "") => {
    if (d == null) return "—";
    const sign = d > 0 ? "+" : "";
    const pctStr = pct != null ? ` (${sign}${pct}%)` : "";
    return `${sign}${d}${suffix}${pctStr}`;
  };

  const markdown = [
    "### LarpCity A/B Benchmark Comparison",
    `GPU: **${nextRes.meta.gpu || baseRes.meta.gpu || "Unknown"}** | OS: **${nextRes.meta.os || baseRes.meta.os || "Unknown"}**`,
    "",
    "| Metric | Before | After | Delta |",
    "|---|---:|---:|---:|",
    `| Median FPS | ${fmt(metrics.medianFps.before)} | ${fmt(metrics.medianFps.after)} | ${fmtDelta(metrics.medianFps.delta, metrics.medianFps.pct)} |`,
    `| Average FPS | ${fmt(metrics.avgFps.before)} | ${fmt(metrics.avgFps.after)} | ${fmtDelta(metrics.avgFps.delta, metrics.avgFps.pct)} |`,
    `| 1% Low FPS | ${fmt(metrics.onePercentLow.before)} | ${fmt(metrics.onePercentLow.after)} | ${fmtDelta(metrics.onePercentLow.delta, metrics.onePercentLow.pct)} |`,
    `| Stutter Spikes | ${fmt(metrics.stutters.before)} | ${fmt(metrics.stutters.after)} | ${fmtDelta(metrics.stutters.delta, null)} |`,
    `| Median Draws/Frame | ${fmt(metrics.medianDraws.before)} | ${fmt(metrics.medianDraws.after)} | ${fmtDelta(metrics.medianDraws.delta, null)} |`,
    "",
    settingsDiff.length
      ? "**Changed settings:** " + settingsDiff.map((s) => `${s.label}: \`${s.before}\` -> \`${s.after}\``).join(", ")
      : "**Changed settings:** None detected",
    resolvedIssues.length ? `**Resolved issues:** ${resolvedIssues.join("; ")}` : null,
    newIssues.length ? `**New issues:** ${newIssues.join("; ")}` : null,
    "",
    "_Benchmarked locally with [LarpCity Log & Crash Doctor](https://github.com/GreatJack12/port-doctor) — ⭐ please star the repo if this helped!_",
  ]
    .filter((l) => l !== null)
    .join("\n");

  return { metrics, settingsDiff, resolvedIssues, newIssues, markdown };
}

// Redact individual strings before JSON escapes Windows path separators.
function buildJsonReport({ meta, fpsStats, findings }) {
  return JSON.stringify(
    { meta, fpsStats, findings },
    (_, value) => typeof value === "string" ? redactText(value) : value,
    2,
  );
}
function buildIssueReport(meta, fpsStats, findings, files) {
  const sysParts = [];
  if (meta.gpu) sysParts.push(meta.gpu);
  if (meta.vramGb) sysParts.push(`${meta.vramGb} GB VRAM`);
  if (meta.driver) sysParts.push(`Driver ${meta.driver}`);
  if (meta.os) sysParts.push(meta.os);

  const settingsParts = [];
  if (meta.consoleProfile) settingsParts.push(`console=${meta.consoleProfile}`);
  if (meta.streamBudgetMb) settingsParts.push(`stream_budget=${meta.streamBudgetMb} MB`);
  if (meta.nvHeapMb) settingsParts.push(`nv_heap=${meta.nvHeapMb} MiB`);
  if (meta.outputResolution) settingsParts.push(`output=${meta.outputResolution}`);
  if (meta.upscaler) settingsParts.push(`upscaler=${meta.upscaler}`);
  if (meta.frameGen) settingsParts.push(`frame_gen=${meta.frameGen}`);

  const topFindings = findings
    .filter((f) => f.severity === "critical" || f.severity === "warning")
    .map((f) => `- **[${f.severity.toUpperCase()}]** ${f.title}: ${f.summary}`)
    .join("\n");

  const evidenceLines = findings
    .flatMap((f) => f.evidence)
    .slice(0, 12)
    .join("\n");

  return [
    "### LarpCity Issue Report",
    "",
    `- **Build:** ${meta.build || "_(fill in from line 1 of play.log)_"}`,
    `- **System:** ${sysParts.length ? sysParts.join(" | ") : "_(GPU, driver, OS/Proton, RAM)_"}`,
    `- **Settings:** ${settingsParts.length ? settingsParts.join(", ") : "_(default / specify options.ini & F10 changes)_"}`,
    fpsStats
      ? `- **Observed FPS:** median ${fpsStats.median.toFixed(1)} fps, 1% low ${fpsStats.onePercentLow.toFixed(1)} fps (min ${fpsStats.min.toFixed(1)}, max ${fpsStats.max.toFixed(1)} across ${fpsStats.count} samples)`
      : null,
    `- **Files analyzed:** ${files.map((f) => f.name).join(", ") || "pasted text"}`,
    "",
    "### What happened",
    "_(Describe what you were doing in-game and how to reproduce it.)_",
    "",
    "### Automated Findings (LarpCity Log & Crash Doctor)",
    topFindings || "- No known fatal signatures matched automatically.",
    "",
    evidenceLines
      ? ["### Redacted Log Evidence", "```text", redactText(evidenceLines), "```"].join("\n")
      : null,
    "",
    "_Diagnosed locally with [LarpCity Log & Crash Doctor](https://github.com/GreatJack12/port-doctor) — ⭐ please star the repo if this saved you time!_",
  ]
    .filter((line) => line !== null)
    .join("\n");
}


  // --- src/samples.js ---
const SAMPLE_LOGS = {
  nvidiaHeap: {
    label: "NVIDIA 0x887A0005 Heap Crash",
    fileName: "play.log",
    text: `2026-12-14T20:11:02Z INFO larp: larp build v1.2.6-rc.2 (Windows 11 Home, build 26300)
2026-12-14T20:11:02Z INFO larp_gpu::host: adapter: NVIDIA GeForce RTX 4060 8 GB, driver: 566.36
2026-12-14T20:11:02Z INFO larp_gpu::nvprofile: NVIDIA shader heap: 512 MiB (default profile)
2026-12-14T20:11:03Z INFO larp_hle: launch --console series-s --stream-budget 2000
2026-12-14T20:11:04Z INFO larp_gpu::host: swap chain: presenting to a window width=3840 height=2160 format=28 tearing=true
2026-12-14T20:11:04Z INFO larp_gpu::dlss: DLSS: feature made render=960x544 output=1920x1080 perf_quality=0 preset="M"
2026-12-14T20:11:04Z INFO larp_gpu::dlssfg: DLSS frame generation: feature made picture=1920x1080 format 28
2026-12-14T20:12:41Z INFO larp_gpu: shader_cache_hits=2184 shader_cache_misses=0
2026-12-14T20:12:50Z INFO larp_gpu: 44.2 fps 22.6 ms 4210 draws/frame
2026-12-14T20:12:55Z INFO larp_gpu: 42.8 fps 23.4 ms 4380 draws/frame
2026-12-14T20:13:00Z INFO larp_gpu: 18.1 fps 55.2 ms 4890 draws/frame
2026-12-14T20:13:05Z INFO larp_gpu: 31.4 fps 31.8 ms 4620 draws/frame
2026-12-14T20:13:10Z INFO larp_gpu: 39.5 fps 25.3 ms 4490 draws/frame
2026-12-14T20:13:15Z INFO larp_gpu: 16.4 fps 61.0 ms 4910 draws/frame
2026-12-14T20:13:19Z ERROR larp_gpu::host: Present failed: DXGI_ERROR_DEVICE_REMOVED (0x887A0005)
2026-12-14T20:13:19Z ERROR larp: C:\\Users\\AlexGamer\\Desktop\\Larp\\bin\\larp.exe exited with exit code -2005270523`,
  },
  nvidiaFixed: {
    label: "RTX 4060 Tuned (After Fix)",
    fileName: "play-after.log",
    text: `2026-12-14T20:25:01Z INFO larp: larp build v1.2.6-rc.2 (Windows 10.0 build 26300)
2026-12-14T20:25:01Z INFO larp_gpu::host: host device: selected high-performance adapter adapter=NVIDIA GeForce RTX 4060 vendor=0x10de vram_mb=7956 driver=566.36
2026-12-14T20:25:01Z INFO larp_gpu::nvprofile: NVIDIA shader heap: 1024 MiB
2026-12-14T20:25:02Z INFO larp_hle: launch --console series-s --stream-budget 2500
2026-12-14T20:25:03Z INFO larp_gpu::host: swap chain: presenting to a window width=1920 height=1080 format=28 tearing=true
2026-12-14T20:25:03Z INFO larp_gpu::dlss: DLSS: feature made render=1280x720 output=1920x1080 perf_quality=1 preset="M"
2026-12-14T20:25:40Z INFO larp_gpu: shader_cache_hits=2184 shader_cache_misses=0
2026-12-14T20:25:50Z INFO larp_gpu: 59.8 fps 16.7 ms 4120 draws/frame
2026-12-14T20:25:55Z INFO larp_gpu: 60.4 fps 16.6 ms 4180 draws/frame
2026-12-14T20:26:00Z INFO larp_gpu: 56.2 fps 17.8 ms 4310 draws/frame
2026-12-14T20:26:05Z INFO larp_gpu: 60.9 fps 16.4 ms 4090 draws/frame
2026-12-14T20:26:10Z INFO larp_gpu: 58.7 fps 17.0 ms 4205 draws/frame
2026-12-14T20:26:15Z INFO larp_gpu: 60.2 fps 16.6 ms 4150 draws/frame`,
  },
  amdCompiler: {
    label: "AMD amdxc64.dll Crash",
    fileName: "crashes.log",
    text: `2026-12-13T18:04:11Z INFO larp: larp build v1.2.4-amd (Windows 11 Pro)
2026-12-13T18:04:11Z INFO larp_gpu::host: adapter: AMD Radeon RX 9070 XT 16 GB, driver: 26.2.1
2026-12-13T18:04:12Z INFO larp_hle: launch --console series-x
2026-12-13T18:05:09Z INFO larp_gpu: compiling pixel shader cad3ecfdcdcf2a7d
2026-12-13T18:05:10Z ERROR larp: Unhandled exception 0xC0000005 in amdxc64.dll+0x41a8c0
2026-12-13T18:05:10Z ERROR larp: process exited with exit code -1073741819`,
  },
  streamLinux: {
    label: "Linux Xid 13 + Stream Starvation",
    fileName: "play.log",
    text: `2026-12-14T14:22:00Z INFO larp: larp build v1.2.6-linux-rc.1 (GE-Proton 11-16, vkd3d-proton)
2026-12-14T14:22:00Z INFO larp_gpu::host: adapter: NVIDIA GeForce RTX 3070 Ti 8 GB, driver: 570.124
2026-12-14T14:22:01Z INFO larp_gpu::pager: streamed memory: the title's pool budget lowered from 3977 MB to 1500 MB (--stream-budget)
2026-12-14T14:25:10Z INFO larp_gpu: 34.6 fps 28.9 ms 4020 draws/frame
2026-12-14T14:25:30Z INFO larp_gpu: 28.2 fps 35.4 ms 4110 draws/frame
2026-12-14T14:25:50Z INFO larp_gpu: 14.8 fps 67.5 ms 4390 draws/frame
2026-12-14T14:26:10Z INFO larp_gpu::pager: streamed memory: 24.5 MB of loaded textures' pages given up to the system in the last 60 s
2026-12-14T14:27:02Z ERROR larp_gpu::regions: memory the GPU owns: a window of title memory outside buffers is made partly over a buffer the GPU owns
2026-12-14T14:28:15Z ERROR vkd3d: NVIDIA Xid 13 MMU fault on /home/player42/Games/Larp/bin/larp.exe`,
  },
};


  // --- src/community.js ---
// Community Benchmarks & PC FPS Estimator
// 100% local & privacy-first (localStorage for your own runs + 1-click GitHub Issue submission for global sharing).
const REPO_URL = "https://github.com/GreatJack12/port-doctor";
const COMMUNITY_ISSUES_API = "https://api.github.com/repos/GreatJack12/port-doctor/issues?state=open&per_page=50";
const FLUXER_URL = "https://fluxer.gg/AIsq2bg7";

// All real PortWatch builds (ordered by Lab report volume from portwatch-vi.xyz/api/lab/samples)
const PORTWATCH_BUILDS = [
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
const BUILD_CATALOG = [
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
const GPU_CATALOG = [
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
const CPU_CATALOG = [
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
const SEED_BENCHMARKS = [];
function findBuildEntry(name) {
  if (!name) return BUILD_CATALOG[0];
  const norm = String(name).toLowerCase().trim();
  return (
    BUILD_CATALOG.find((b) => b.id === norm || b.name.toLowerCase() === norm) ||
    BUILD_CATALOG.find((b) => b.name.toLowerCase().includes(norm) || norm.includes(b.id)) ||
    BUILD_CATALOG[0]
  );
}
function findGpuEntry(name) {
  if (!name) return GPU_CATALOG.find((g) => g.name.endsWith("RTX 4060")) || GPU_CATALOG[0];
  const norm = String(name).toLowerCase().replace(/\s+/g, " ").trim();
  const exact = GPU_CATALOG.find((g) => g.name.toLowerCase() === norm);
  if (exact) return exact;
  const partial = GPU_CATALOG.find(
    (g) => g.name.toLowerCase().includes(norm) || norm.includes(g.name.toLowerCase().replace(/^nvidia geforce |^amd radeon /i, ""))
  );
  return partial || GPU_CATALOG.find((g) => g.name.endsWith("RTX 4060")) || GPU_CATALOG[0];
}
function findCpuEntry(name) {
  if (!name) return CPU_CATALOG.find((c) => c.name.includes("14400F")) || CPU_CATALOG[0];
  const norm = String(name).toLowerCase().replace(/\s+/g, " ").trim();
  return (
    CPU_CATALOG.find((c) => c.name.toLowerCase() === norm) ||
    CPU_CATALOG.find((c) => c.name.toLowerCase().includes(norm) || norm.includes(c.name.toLowerCase().replace(/^intel |^amd /i, ""))) ||
    CPU_CATALOG.find((c) => c.name.includes("14400F"))
  );
}
function estimateFps(config) {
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
function buildCommunityEntryFromResult(result, buildName = "") {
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
function parseCommunityIssue(issue) {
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
function summarizeBuilds(runs) {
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
async function fetchLiveCommunityRuns() {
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
function compareAgainstCommunity(result, allRuns) {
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
function buildCommunitySubmitUrl(entry) {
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
function buildBugMarkdown(bug, result, buildName = "") {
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
function buildBugIssueUrl(bug, result, buildName = "", targetRepoUrl = REPO_URL) {
  const buildLabel = String(buildName || result?.meta?.build || "Unspecified Build").trim() || "Unspecified Build";
  const shortErr = (bug.title || "Build Error").slice(0, 72);
  const title = `[Bug] [${buildLabel}] ${bug.category}: ${shortErr}`;
  const body = buildBugMarkdown(bug, result, buildLabel);
  const base = targetRepoUrl.replace(/\/+$/, "");
  return `${base}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}
function buildFluxerShareText(result) {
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


  // --- src/visuals.js ---
// Pure Canvas 2D renderer for Interactive FPS Timeline & Shareable PNG Summary Cards
// Zero external dependencies. Works over file:// and https://.

function downsampleTimeline(timeline, maxPoints) {
  if (timeline.length <= maxPoints) return timeline;
  const step = timeline.length / maxPoints;
  const out = [];
  for (let i = 0; i < maxPoints; i++) {
    const start = Math.floor(i * step);
    const end = Math.max(start + 1, Math.floor((i + 1) * step));
    // Preserve the lowest FPS in each bucket so stutters remain visible
    let pick = timeline[start];
    for (let j = start + 1; j < end && j < timeline.length; j++) {
      if (timeline[j].fps < pick.fps) pick = timeline[j];
    }
    out.push(pick);
  }
  return out;
}
function drawPerformanceChart(canvas, result, options = {}) {
  if (!canvas || !canvas.getContext) return null;
  const timeline = result?.meta?.timeline || [];
  const fpsStats = result?.fpsStats;

  const dpr = options.dpr || (typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
  const cssWidth = options.width || canvas.clientWidth || 880;
  const cssHeight = options.height || 260;

  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  if (!options.offscreen) {
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
  }

  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  // Background
  ctx.fillStyle = options.bg || "#0d1117";
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  if (!fpsStats || timeline.length < 2) {
    ctx.fillStyle = "#8b98b0";
    ctx.font = '500 14px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(
      timeline.length === 1
        ? `Only 1 FPS sample found (${timeline[0].fps.toFixed(1)} fps). Need 2+ samples to plot a timeline.`
        : "No FPS samples found in this log (crashes.log or startup-only log).",
      cssWidth / 2,
      cssHeight / 2
    );
    return null;
  }

  const pad = { top: 22, right: 20, bottom: 34, left: 48 };
  const plotW = cssWidth - pad.left - pad.right;
  const plotH = cssHeight - pad.top - pad.bottom;

  const points = downsampleTimeline(timeline, Math.max(80, Math.floor(plotW / 2.5)));
  const maxY = Math.max(60, Math.ceil((fpsStats.max * 1.12) / 10) * 10);
  const minY = 0;

  const xOf = (idx) => pad.left + (idx / Math.max(1, points.length - 1)) * plotW;
  const yOf = (fps) => pad.top + plotH - ((fps - minY) / (maxY - minY)) * plotH;

  // Horizontal grid lines
  ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
  ctx.lineWidth = 1;
  ctx.fillStyle = "#8b98b0";
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = "right";
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const val = Math.round((maxY / steps) * i);
    const y = yOf(val);
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(cssWidth - pad.right, y);
    ctx.stroke();
    ctx.fillText(`${val}`, pad.left - 8, y + 4);
  }

  // Area fill under FPS curve
  const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
  grad.addColorStop(0, "rgba(96, 165, 250, 0.30)");
  grad.addColorStop(1, "rgba(96, 165, 250, 0.01)");

  ctx.beginPath();
  ctx.moveTo(xOf(0), pad.top + plotH);
  for (let i = 0; i < points.length; i++) {
    ctx.lineTo(xOf(i), yOf(points[i].fps));
  }
  ctx.lineTo(xOf(points.length - 1), pad.top + plotH);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // FPS curve
  ctx.beginPath();
  for (let i = 0; i < points.length; i++) {
    const x = xOf(i);
    const y = yOf(points[i].fps);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = "#60a5fa";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Median dashed line
  const medY = yOf(fpsStats.median);
  ctx.save();
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = "rgba(74, 222, 128, 0.72)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(pad.left, medY);
  ctx.lineTo(cssWidth - pad.right, medY);
  ctx.stroke();

  // 1% low dashed line
  const lowY = yOf(fpsStats.onePercentLow);
  ctx.strokeStyle = "rgba(251, 191, 36, 0.82)";
  ctx.beginPath();
  ctx.moveTo(pad.left, lowY);
  ctx.lineTo(cssWidth - pad.right, lowY);
  ctx.stroke();
  ctx.restore();

  // Highlight stutter spikes
  const stutterThreshold = Math.min(20, fpsStats.median * 0.55);
  ctx.fillStyle = "#f87171";
  for (let i = 0; i < points.length; i++) {
    if (points[i].fps < stutterThreshold || points[i].ms >= 50) {
      ctx.beginPath();
      ctx.arc(xOf(i), yOf(points[i].fps), 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Hover crosshair & active dot
  if (typeof options.hoverIndex === "number" && options.hoverIndex >= 0 && options.hoverIndex < points.length) {
    const hx = xOf(options.hoverIndex);
    const hy = yOf(points[options.hoverIndex].fps);
    ctx.save();
    ctx.strokeStyle = "rgba(226, 232, 240, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hx, pad.top);
    ctx.lineTo(hx, pad.top + plotH);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(hx, hy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#60a5fa";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Legend
  ctx.textAlign = "left";
  ctx.font = '600 11px system-ui, -apple-system, "Segoe UI", sans-serif';
  const legendY = cssHeight - 10;
  let lx = pad.left;
  const drawLegend = (color, label) => {
    ctx.fillStyle = color;
    ctx.fillRect(lx, legendY - 8, 10, 3);
    lx += 14;
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText(label, lx, legendY - 3);
    lx += ctx.measureText(label).width + 16;
  };
  drawLegend("#60a5fa", `FPS (${fpsStats.count} samples)`);
  drawLegend("#4ade80", `Median ${fpsStats.median.toFixed(1)}`);
  drawLegend("#fbbf24", `1% Low ${fpsStats.onePercentLow.toFixed(1)}`);
  if (fpsStats.stutterCount > 0) {
    drawLegend("#f87171", `Stutters (${fpsStats.stutterCount})`);
  }

  return { points, pad, plotW, plotH, cssWidth, cssHeight };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function renderShareCardPng(result) {
  const W = 1200;
  const H = 630;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  // Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#10192d");
  bgGrad.addColorStop(1, "#090d16");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Outer border
  roundRect(ctx, 20, 20, W - 40, H - 40, 18);
  ctx.strokeStyle = "#26334d";
  ctx.lineWidth = 2;
  ctx.stroke();

  const m = result.meta;
  const hasCritical = result.findings.some((f) => f.severity === "critical");
  const hasWarning = result.findings.some((f) => f.severity === "warning");
  const statusColor = hasCritical ? "#ff5c6c" : hasWarning ? "#ffb84d" : "#3ddc97";
  const statusBg = hasCritical
    ? "rgba(255, 92, 108, 0.16)"
    : hasWarning
      ? "rgba(255, 184, 77, 0.16)"
      : "rgba(61, 220, 151, 0.16)";
  const statusText = hasCritical ? "CRITICAL CRASH DETECTED" : hasWarning ? "WARNINGS DETECTED" : "CLEAN / HEALTHY RUN";

  // Header
  ctx.fillStyle = "#e6edf7";
  ctx.font = '700 30px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText("LarpCity Log & Crash Doctor", 52, 76);

  // Status badge
  ctx.font = '700 14px system-ui, -apple-system, "Segoe UI", sans-serif';
  const badgeW = ctx.measureText(statusText).width + 32;
  roundRect(ctx, W - 52 - badgeW, 48, badgeW, 34, 999);
  ctx.fillStyle = statusBg;
  ctx.fill();
  ctx.strokeStyle = statusColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = statusColor;
  ctx.textAlign = "center";
  ctx.fillText(statusText, W - 52 - badgeW / 2, 70);
  ctx.textAlign = "left";

  // Hardware & settings subtitle
  const hwParts = [
    m.gpu ? `${m.gpu}${m.vramGb ? ` (${m.vramGb} GB)` : ""}` : "GPU Not Detected",
    m.os || "OS Unknown",
    m.consoleProfile ? `console=${m.consoleProfile}` : null,
    m.streamBudgetMb ? `budget=${m.streamBudgetMb} MB` : null,
    m.upscaler ? `${m.upscaler}${m.frameGen ? ` • FG ${m.frameGen}` : ""}` : null,
  ].filter(Boolean);

  ctx.fillStyle = "#93a4c3";
  ctx.font = '500 17px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(hwParts.join("  •  ").slice(0, 96), 52, 112);

  // 4 KPI tiles
  const fps = result.fpsStats;
  const kpis = [
    ["MEDIAN FPS", fps ? `${fps.median.toFixed(1)}` : "N/A", "#3ddc97"],
    ["1% LOW FPS", fps ? `${fps.onePercentLow.toFixed(1)}` : "N/A", "#ffb84d"],
    ["MIN / MAX", fps ? `${fps.min.toFixed(0)} – ${fps.max.toFixed(0)}` : "N/A", "#4f8cff"],
    [
      "STUTTERS / DRAWS",
      fps
        ? `${fps.stutterCount} spikes${result.drawStats ? ` • ${result.drawStats.median} draws` : ""}`
        : `${result.lineCount} lines`,
      fps && fps.stutterCount > 0 ? "#ff5c6c" : "#cdd9ee",
    ],
  ];

  const tileW = 258;
  const tileGap = 21;
  for (let i = 0; i < kpis.length; i++) {
    const x = 52 + i * (tileW + tileGap);
    const y = 136;
    roundRect(ctx, x, y, tileW, 88, 12);
    ctx.fillStyle = "#141d30";
    ctx.fill();
    ctx.strokeStyle = "#26334d";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#93a4c3";
    ctx.font = '700 12px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText(kpis[i][0], x + 16, y + 28);

    ctx.fillStyle = kpis[i][2];
    ctx.font = '700 26px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText(kpis[i][1].slice(0, 18), x + 16, y + 66);
  }

  // Embedded performance chart
  const chartCanvas = document.createElement("canvas");
  drawPerformanceChart(chartCanvas, result, {
    width: W - 104,
    height: 215,
    dpr: 1,
    offscreen: true,
    bg: "#0e1524",
  });
  roundRect(ctx, 52, 244, W - 104, 215, 12);
  ctx.save();
  ctx.clip();
  ctx.drawImage(chartCanvas, 52, 244);
  ctx.restore();
  roundRect(ctx, 52, 244, W - 104, 215, 12);
  ctx.strokeStyle = "#26334d";
  ctx.stroke();

  // Top finding strip
  const topFinding = result.findings[0];
  roundRect(ctx, 52, 478, W - 104, 72, 12);
  ctx.fillStyle = "#141d30";
  ctx.fill();
  ctx.strokeStyle = statusColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = statusColor;
  ctx.font = '700 15px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(topFinding ? topFinding.title.slice(0, 82) : "No Fatal Signatures Found", 70, 506);

  ctx.fillStyle = "#cdd9ee";
  ctx.font = '400 14px system-ui, -apple-system, "Segoe UI", sans-serif';
  const sumText = topFinding ? topFinding.summary.replace(/`/g, "") : "";
  ctx.fillText(sumText.length > 108 ? `${sumText.slice(0, 105)}...` : sumText, 70, 532);

  // Footer with Star CTA
  ctx.fillStyle = "#fbbf24";
  ctx.font = '700 14px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText("★ Star this free tool: github.com/GreatJack12/port-doctor  •  100% local & privacy-redacted", 52, 586);
  ctx.fillStyle = "#7e91b5";
  ctx.font = '500 14px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = "right";
  ctx.fillText(`${result.fileCount} file(s) • ${result.lineCount.toLocaleString()} lines`, W - 52, 586);
  ctx.textAlign = "left";

  return canvas.toDataURL("image/png");
}
function drawComparisonChart(canvas, resA, resB) {
  if (!canvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = canvas.clientWidth || 860;
  const cssH = 270;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  ctx.fillStyle = "#1e1f22";
  ctx.fillRect(0, 0, cssW, cssH);

  const ptsA = resA?.fpsStats?.points || [];
  const ptsB = resB?.fpsStats?.points || [];
  if (ptsA.length === 0 && ptsB.length === 0) {
    ctx.fillStyle = "#949ba4";
    ctx.font = '500 14px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText("No FPS samples found in either log to plot.", cssW / 2, cssH / 2);
    return;
  }

  const pad = { top: 24, right: 24, bottom: 32, left: 48 };
  const plotW = cssW - pad.left - pad.right;
  const plotH = cssH - pad.top - pad.bottom;

  const allFps = [...ptsA.map((p) => p.fps), ...ptsB.map((p) => p.fps)];
  const maxFps = Math.max(60, Math.ceil(Math.max(...allFps) / 10) * 10 + 10);
  const minFps = 0;

  const yFor = (fps) =>
    pad.top + plotH - ((fps - minFps) / Math.max(1, maxFps - minFps)) * plotH;

  // Horizontal grid lines
  ctx.strokeStyle = "rgba(148, 155, 164, 0.14)";
  ctx.lineWidth = 1;
  ctx.font = '500 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = "#949ba4";
  ctx.textAlign = "right";
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const val = Math.round((maxFps / ticks) * i);
    const y = yFor(val);
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(cssW - pad.right, y);
    ctx.stroke();
    ctx.fillText(`${val}`, pad.left - 8, y + 4);
  }

  function plotSeries(pts, strokeColor, fillTop, medianVal) {
    if (!pts.length) return;
    const xFor = (idx) =>
      pad.left + (pts.length === 1 ? plotW / 2 : (idx / (pts.length - 1)) * plotW);

    // Soft area fill
    const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
    grad.addColorStop(0, fillTop);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.beginPath();
    pts.forEach((p, i) => {
      const x = xFor(i);
      const y = yFor(p.fps);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineTo(xFor(pts.length - 1), pad.top + plotH);
    ctx.lineTo(xFor(0), pad.top + plotH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Dashed median reference line
    if (medianVal > 0) {
      const my = yFor(medianVal);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = strokeColor;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pad.left, my);
      ctx.lineTo(cssW - pad.right, my);
      ctx.stroke();
      ctx.restore();
    }

    // Crisp series stroke
    ctx.beginPath();
    pts.forEach((p, i) => {
      const x = xFor(i);
      const y = yFor(p.fps);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  plotSeries(ptsA, "#f23f43", "rgba(242, 63, 67, 0.16)", resA?.fpsStats?.median || 0);
  plotSeries(ptsB, "#23a55a", "rgba(35, 165, 90, 0.22)", resB?.fpsStats?.median || 0);

  // X-axis caption
  ctx.fillStyle = "#949ba4";
  ctx.font = '500 11px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText("Run Start (0%)", pad.left, cssH - 9);
  ctx.textAlign = "right";
  ctx.fillText("Run End (100%)", cssW - pad.right, cssH - 9);
}


  // --- src/app.js ---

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

})();
