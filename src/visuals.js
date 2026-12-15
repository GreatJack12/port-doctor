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

export function drawPerformanceChart(canvas, result, options = {}) {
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

export function renderShareCardPng(result) {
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

export function drawComparisonChart(canvas, resA, resB) {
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
