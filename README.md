# LarpCity Log & Crash Doctor (`port-doctor`)

**Live Web App:** https://greatjack12.github.io/port-doctor/

A **100% local, zero-install browser tool** that diagnoses [LarpCity](https://github.com/larpcity/larp) crashes, GPU hangs, shader-cache issues, and streaming-budget stalls from `play.log`, `crashes.log`, `options.ini`, or full `bin\larp.exe zip-logs` `.zip` archives.

## Why this exists

When LarpCity crashes with an exit code like `-2005270523` (`0x887A0005`) or `-1073741819` (`0xC0000005`), the answer is usually buried across hundreds of lines in `play.log` and `crashes.log`. **LarpCity Log & Crash Doctor** scans your logs locally in your browser and gives you:

- **Interactive FPS Timeline & 1% Lows** — parses every FPS, frame-time, and draw-call sample across full `play.log` files (no sample cap), computes **median, average, and 1% low FPS**, and plots stutter spikes on an interactive chart.
- **Before vs. After Benchmark Diff (A/B Compare)** — drop two `play.log` files (e.g., before/after an update, `series-s` vs `series-x`, or changing `stream_budget`/DLSS) for exact FPS/1%-low/draw-call deltas, settings diff, resolved crashes, and a copy-paste Markdown benchmark table.
- **1-Click Privacy-Safe Exports** — download a **shareable 1200×630 PNG summary card** for Discord/Reddit, or download a **clean redacted `.log`** with ANSI escape codes stripped and Windows/Linux usernames replaced with `<redacted>`.
- **1-Click Custom Fix Pack** — generates a tailored `options.ini` and `fix-larp.ps1` (or Linux `fix-larp.env`) matched to your detected GPU, VRAM, and crash signatures.
- **Instant session summary & plain-English crash diagnoses** grounded in LarpCity's official `docs/troubleshooting-and-crashes.md`:
  - `0x887A0005` / `-2005270523` (`DXGI_ERROR_DEVICE_REMOVED`) & NVIDIA 512 MiB shader heap fixes (`nv-profile --mb 2048` / `1024`)
  - `0x887A0006` / `-2005270522` (`DXGI_ERROR_DEVICE_HUNG`) & `LARP_D3D12_DRED=1` guidance
  - AMD `amdxc64.dll` `0xC0000005` compiler crashes (including `cad3ecfdcdcf2a7d` and mandatory `Larp\cache` cleanup)
  - `0xC0000409` / `WaterTarget` aborts and `+0x56edab` title-image faults
  - Exit `78` (`0x4E`) unsupported GPU (`SV_Barycentrics`, SM 6.6 mesh shaders, DXR)
  - `+0x2237178` / `+0x2237320` `appdata0.rpf` package mount failures
  - Linux / Proton `Xid 13` / MMU faults (`LARP_TITLE_TEXTURES_IN_HEAPS=1`) and missing `umu-run`
  - Streamed memory pressure, `larp_gpu::regions` unowned memory errors, and pause/map menu wedges
  - 4K swap-chain / frame-generation resolution mismatches (`LARP_RESOLUTION`)
  - Mod `.asi` / `winmm.dll` conflicts, Safe Mode detection, and warm vs. cold shader cache checks
- **One-click redacted GitHub bug report** — automatically replaces Windows/Linux usernames in paths with `<redacted>` and formats the output for LarpCity's crash umbrella issue.
- **Zero uploads, zero antivirus false positives** — pure HTML/CSS/JS running offline in your browser, with built-in `.zip` extraction.

## Running locally

No build step or dependencies required:

```bash
# Run the test suite (Node.js 18+)
npm test

# Serve locally (any static server works)
npx serve .
```

## Contributing

Bug reports, new crash signatures, and anonymized sample logs are welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

[MIT](./LICENSE)
