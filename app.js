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
    // Windows user profile paths: C:\Users\Someone\... or C:/Users/Someone/...
    .replace(/([A-Za-z]:[\\/]+Users[\\/]+)([^\\/\r\n"']+)/gi, "$1<redacted>")
    // Linux/Proton home paths: /home/someone/...
    .replace(/(\/home\/)([^/\r\n"']+)/gi, "$1<redacted>")
    // macOS/Wine users paths: /Users/someone/...
    .replace(/(\/Users\/)([^/\r\n"']+)/g, "$1<redacted>")
    // Steam/Proton drive_c users: drive_c/users/someone/...
    .replace(/(drive_c[\\/]+users[\\/]+)([^\\/\r\n"']+)/gi, "$1<redacted>");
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

  // FPS & draw samples
  const fpsRegex = /(\d+(?:\.\d+)?)\s*fps/gi;
  let m;
  while ((m = fpsRegex.exec(combinedText)) !== null && meta.fpsSamples.length < 200) {
    const v = parseFloat(m[1]);
    if (v > 0 && v < 1000) meta.fpsSamples.push(v);
  }
  const drawRegex = /(\d{2,5})\s*draws\/frame/gi;
  while ((m = drawRegex.exec(combinedText)) !== null && meta.drawSamples.length < 200) {
    meta.drawSamples.push(parseInt(m[1], 10));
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
      evidence: findMatchingLines(lines, /refused\s+[0-9.]+\s+for\s+the\s+budget|given\s+up\s+to\s+the\s+system|ERROR\s+larp_gpu::regions|pool\s+budget\s+lowered/i),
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

  // Compute FPS stats
  let fpsStats = null;
  if (meta.fpsSamples.length > 0) {
    const sorted = [...meta.fpsSamples].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const min = sorted[0];
    const max = sorted[sorted.length - 1];
    fpsStats = { count: sorted.length, min, median, max };
  }

  return {
    fileCount: normalizedFiles.length,
    fileNames: normalizedFiles.map((f) => f.name),
    lineCount: lines.length,
    meta,
    fpsStats,
    findings,
    reportMarkdown: buildIssueReport(meta, fpsStats, findings, normalizedFiles),
  };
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
    fpsStats ? `- **Observed FPS:** median ${fpsStats.median.toFixed(1)} fps (min ${fpsStats.min.toFixed(1)}, max ${fpsStats.max.toFixed(1)} across ${fpsStats.count} samples)` : null,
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
2026-12-14T20:13:05Z INFO larp_gpu: 31.4 fps 31.8 ms 4620 draws/frame
2026-12-14T20:13:19Z ERROR larp_gpu::host: Present failed: DXGI_ERROR_DEVICE_REMOVED (0x887A0005)
2026-12-14T20:13:19Z ERROR larp: C:\\Users\\AlexGamer\\Desktop\\Larp\\bin\\larp.exe exited with exit code -2005270523`,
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
2026-12-14T14:25:10Z INFO larp_gpu: 28.2 fps 35.4 ms 4110 draws/frame
2026-12-14T14:26:10Z INFO larp_gpu::pager: streamed memory: 24.5 MB of loaded textures' pages given up to the system in the last 60 s
2026-12-14T14:27:02Z ERROR larp_gpu::regions: memory the GPU owns: a window of title memory outside buffers is made partly over a buffer the GPU owns
2026-12-14T14:28:15Z ERROR vkd3d: NVIDIA Xid 13 MMU fault on /home/player42/Games/Larp/bin/larp.exe`,
  },
};


  // --- src/app.js ---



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

})();
