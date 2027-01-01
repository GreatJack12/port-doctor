// LarpCity Log & Crash Doctor - Core Diagnostic Engine
// 100% pure JS, runs in browser or Node.js with zero external dependencies.

const SEVERITY_ORDER = { critical: 0, warning: 1, info: 2, ok: 3 };

export function stripAnsi(text) {
  if (!text) return "";
  // eslint-disable-next-line no-control-regex
  return text.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
}

export function redactText(text) {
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

export function extractMetadata(combinedText) {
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

export function analyzeLogs(files) {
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

export function extractBugCandidates(cleanLines) {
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

export function computeHealthScore(findings, fpsStats) {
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

export function buildCleanLog(files) {
  if (!Array.isArray(files) || files.length === 0) return "";
  if (files.length === 1) return redactText(files[0].text);
  return files
    .map((f) => `===== ${f.name} =====\n${redactText(f.text)}`)
    .join("\n\n");
}

export function generateFixFiles(meta, findings) {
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

export function compareAnalyses(baseRes, nextRes) {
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
export function buildJsonReport({ meta, fpsStats, findings }) {
  return JSON.stringify(
    { meta, fpsStats, findings },
    (_, value) => typeof value === "string" ? redactText(value) : value,
    2,
  );
}

export function buildIssueReport(meta, fpsStats, findings, files) {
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
