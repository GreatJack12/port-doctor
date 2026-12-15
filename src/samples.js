export const SAMPLE_LOGS = {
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
