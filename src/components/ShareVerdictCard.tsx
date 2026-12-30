"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download, Share2, Sliders, Sparkles, X } from "lucide-react";

export interface CraftMeterInput {
  label: string;
  score: number; // 0 - 100
}

export interface ShareVerdictCardProps {
  title: string;
  year?: string;
  mediaType: "movie" | "tv";
  posterPath?: string | null;
  tmdbScore?: number; // 0 - 10
  craftScores?: CraftMeterInput[];
}

const DEFAULT_DEPARTMENTS = [
  "Direction",
  "Writing & Screenplay",
  "Acting & Cast",
  "BGM & Sound",
  "Cinematography",
  "Editing & Pacing",
  "Rewatch Value",
];

function buildInitialMeters(
  tmdbScore?: number,
  provided?: CraftMeterInput[]
): CraftMeterInput[] {
  if (provided && provided.length > 0) return provided;
  const base = Math.max(35, Math.min(92, Math.round((tmdbScore || 7) * 10)));
  const offsets = [2, -4, 4, 6, 3, -3, 0];
  return DEFAULT_DEPARTMENTS.map((label, i) => ({
    label,
    score: Math.max(15, Math.min(98, base + offsets[i])),
  }));
}

function getVerdictFromAvg(avg: number) {
  if (avg >= 80) return { label: "MASTERPIECE", color: "#34d399" };
  if (avg >= 65) return { label: "WORTH WATCHING", color: "#fbbf24" };
  if (avg >= 48) return { label: "MIXED BAG", color: "#fb923c" };
  return { label: "SKIP IT", color: "#f87171" };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export default function ShareVerdictCard({
  title,
  year,
  mediaType,
  posterPath,
  tmdbScore,
  craftScores,
}: ShareVerdictCardProps) {
  const [open, setOpen] = useState(false);
  const [meters, setMeters] = useState<CraftMeterInput[]>(() =>
    buildInitialMeters(tmdbScore, craftScores)
  );
  const [customHook, setCustomHook] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  const stats = useMemo(() => {
    const sorted = [...meters].sort((a, b) => b.score - a.score);
    const highest = sorted[0];
    const lowest = sorted[sorted.length - 1];
    const avg = Math.round(
      meters.reduce((sum, m) => sum + m.score, 0) / Math.max(1, meters.length)
    );
    const autoHook = `${highest.label} got ${highest.score}%, ${lowest.label} got ${lowest.score}% — overrated or deserved?`;
    return { highest, lowest, avg, autoHook, verdict: getVerdictFromAvg(avg) };
  }, [meters]);

  const finalHook = customHook.trim() || stats.autoHook;

  const handleCopyCaption = async () => {
    const pageUrl =
      typeof window !== "undefined"
        ? window.location.href
        : "https://thecutscene.vercel.app";

    const caption = [
      `${title}${year ? ` (${year})` : ""} — CutScene Craft Scorecard 🎬`,
      `Verdict: ${stats.verdict.label} (${stats.avg}%)`,
      "",
      finalHook,
      "",
      `Disagree? Vote on all 7 Craft Meters 👇`,
      pageUrl,
      "",
      `#CutScene #${mediaType === "tv" ? "WebSeries" : "MovieReview"} #Cinema #FilmCraft`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadStory = async () => {
    setDownloading(true);
    try {
      const W = 1080;
      const H = 1920;
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // 1. Cinematic Background
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, "#11131a");
      bgGrad.addColorStop(0.5, "#090a0f");
      bgGrad.addColorStop(1, "#14100a");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      const glow = ctx.createRadialGradient(W * 0.8, 220, 40, W * 0.8, 220, 620);
      glow.addColorStop(0, "rgba(251, 191, 36, 0.20)");
      glow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);

      // 2. Top Brand Header
      ctx.fillStyle = "#fbbf24";
      ctx.font = "700 28px system-ui, -apple-system, sans-serif";
      ctx.fillText("CUTSCENE  ·  CRAFT SCORECARD", 72, 108);

      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.font = "600 24px system-ui, -apple-system, sans-serif";
      ctx.fillText(mediaType === "tv" ? "WEB SERIES" : "FEATURE FILM", 72, 148);

      // 3. Poster + Title & Verdict Ring
      const posterX = 72;
      const posterY = 195;
      const posterW = 310;
      const posterH = 465;

      drawRoundedRect(ctx, posterX, posterY, posterW, posterH, 28);
      ctx.fillStyle = "#18181b";
      ctx.fill();

      if (posterPath) {
        const posterImg = await loadImage(
          `/api/poster-proxy?path=${encodeURIComponent(posterPath)}`
        );
        if (posterImg) {
          ctx.save();
          drawRoundedRect(ctx, posterX, posterY, posterW, posterH, 28);
          ctx.clip();
          ctx.drawImage(posterImg, posterX, posterY, posterW, posterH);
          ctx.restore();
        }
      }

      drawRoundedRect(ctx, posterX, posterY, posterW, posterH, 28);
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 3;
      ctx.stroke();

      // Title block to the right of poster
      const infoX = 425;
      const infoW = W - infoX - 72;

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 52px system-ui, -apple-system, sans-serif";
      const titleLines = wrapTextLines(ctx, title, infoW, 3);
      let cursorY = 258;
      for (const line of titleLines) {
        ctx.fillText(line, infoX, cursorY);
        cursorY += 62;
      }

      if (year) {
        ctx.fillStyle = "#a1a1aa";
        ctx.font = "600 30px system-ui, -apple-system, sans-serif";
        ctx.fillText(year, infoX, cursorY + 8);
        cursorY += 54;
      }

      // Verdict Pill
      const pillY = Math.max(cursorY + 12, 415);
      drawRoundedRect(ctx, infoX, pillY, 360, 62, 31);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fill();
      ctx.strokeStyle = stats.verdict.color;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = stats.verdict.color;
      ctx.font = "800 28px system-ui, -apple-system, sans-serif";
      ctx.fillText(stats.verdict.label, infoX + 28, pillY + 41);

      // Donut Ring Score
      const ringCx = infoX + 95;
      const ringCy = pillY + 150;
      const ringR = 72;

      ctx.beginPath();
      ctx.arc(ringCx, ringCy, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 18;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(
        ringCx,
        ringCy,
        ringR,
        -Math.PI / 2,
        -Math.PI / 2 + (Math.PI * 2 * stats.avg) / 100
      );
      ctx.strokeStyle = stats.verdict.color;
      ctx.lineCap = "round";
      ctx.lineWidth = 18;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 44px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${stats.avg}%`, ringCx, ringCy + 15);
      ctx.textAlign = "left";

      ctx.fillStyle = "#d4d4d8";
      ctx.font = "600 26px system-ui, -apple-system, sans-serif";
      ctx.fillText("OVERALL", ringCx + 102, ringCy - 8);
      ctx.fillText("CRAFT SCORE", ringCx + 102, ringCy + 28);

      // 4. Debate Hook Quote Box
      const hookY = 710;
      drawRoundedRect(ctx, 72, hookY, W - 144, 175, 28);
      ctx.fillStyle = "rgba(251, 191, 36, 0.11)";
      ctx.fill();
      ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = "#fde68a";
      ctx.font = "700 34px system-ui, -apple-system, sans-serif";
      const hookLines = wrapTextLines(ctx, `"${finalHook}"`, W - 220, 3);
      hookLines.forEach((line, idx) => {
        ctx.fillText(line, 110, hookY + 62 + idx * 46);
      });

      // 5. 7-Department Craft Meters
      const panelY = 925;
      const panelH = 740;
      drawRoundedRect(ctx, 72, panelY, W - 144, panelH, 32);
      ctx.fillStyle = "rgba(255,255,255,0.04)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 30px system-ui, -apple-system, sans-serif";
      ctx.fillText("7-DEPARTMENT CRAFT METERS", 112, panelY + 62);

      const barX = 112;
      const barW = W - 224;
      meters.slice(0, 7).forEach((m, idx) => {
        const rowY = panelY + 128 + idx * 86;
        const barColor =
          m.score >= 80 ? "#34d399" : m.score >= 60 ? "#fbbf24" : "#f87171";

        ctx.fillStyle = "#e4e4e7";
        ctx.font = "700 28px system-ui, -apple-system, sans-serif";
        ctx.fillText(m.label, barX, rowY);

        ctx.fillStyle = barColor;
        ctx.font = "800 28px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(`${m.score}%`, barX + barW, rowY);
        ctx.textAlign = "left";

        // Track
        drawRoundedRect(ctx, barX, rowY + 18, barW, 22, 11);
        ctx.fillStyle = "rgba(255,255,255,0.1)";
        ctx.fill();

        // Fill
        const fillW = Math.max(24, Math.round((barW * m.score) / 100));
        drawRoundedRect(ctx, barX, rowY + 18, fillW, 22, 11);
        ctx.fillStyle = barColor;
        ctx.fill();
      });

      // 6. Bottom CTA Footer
      const ctaY = 1715;
      drawRoundedRect(ctx, 72, ctaY, W - 144, 132, 28);
      ctx.fillStyle = "#fbbf24";
      ctx.fill();

      ctx.fillStyle = "#09090b";
      ctx.font = "800 32px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("DISAGREE? VOTE ON THE CRAFT METERS", W / 2, ctaY + 56);

      ctx.font = "700 30px system-ui, -apple-system, sans-serif";
      ctx.fillText("thecutscene.vercel.app", W / 2, ctaY + 102);
      ctx.textAlign = "left";

      // Download PNG
      const slug = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

      const link = document.createElement("a");
      link.download = `cutscene-${slug || "scorecard"}-9x16.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      {/* Trigger Strip */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="font-syne inline-flex items-center gap-2 rounded-full bg-amber-400 px-4 py-2 text-xs font-extrabold text-zinc-950 transition hover:bg-amber-300"
        >
          <Sparkles className="h-4 w-4" />
          Export 9:16 Reel / Story Card
        </button>

        <button
          type="button"
          onClick={handleCopyCaption}
          className="font-syne inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-xs font-bold text-white transition hover:border-amber-400/60 hover:text-amber-300"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-400" />
              Caption &amp; Link Copied!
            </>
          ) : (
            <>
              <Share2 className="h-4 w-4" />
              Copy Share Caption
            </>
          )}
        </button>
      </div>

      {/* Reel / Story Card Studio Modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          onClick={() => setOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/15 bg-zinc-950 p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sliders className="h-5 w-5 text-amber-400" />
                <h3 className="font-display text-lg font-bold text-white">
                  9:16 Reel &amp; Story Scorecard
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full border border-white/15 p-1.5 text-zinc-300 hover:border-amber-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-1 text-xs text-zinc-400">
              Tweak your hook or craft scores for a punchy Reel/Short, then export a high-res 1080×1920 PNG.
            </p>

            {/* Editable Debate Hook */}
            <div className="mt-4">
              <label className="font-mono-slate text-[11px] font-bold uppercase tracking-widest text-amber-300">
                Debate Hook (shown on card)
              </label>
              <input
                type="text"
                value={customHook}
                onChange={(e) => setCustomHook(e.target.value)}
                placeholder={stats.autoHook}
                className="mt-1.5 w-full rounded-2xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {/* Quick Craft Sliders */}
            <div className="mt-4 space-y-2.5 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono-slate text-[11px] uppercase tracking-widest text-zinc-300">
                  Craft Meters
                </span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-xs font-extrabold text-zinc-950"
                  style={{ backgroundColor: stats.verdict.color }}
                >
                  {stats.verdict.label} · {stats.avg}%
                </span>
              </div>

              {meters.map((m, i) => (
                <div key={m.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-zinc-200">{m.label}</span>
                    <span className="font-mono font-bold text-amber-300">
                      {m.score}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={m.score}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setMeters((prev) =>
                        prev.map((item, idx) =>
                          idx === i ? { ...item, score: val } : item
                        )
                      );
                    }}
                    className="h-1.5 w-full cursor-pointer accent-amber-400"
                  />
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadStory}
                className="font-syne inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-amber-400 px-4 py-3 text-sm font-extrabold text-zinc-950 transition hover:bg-amber-300 disabled:opacity-60"
              >
                <Download className="h-4 w-4" />
                {downloading ? "Rendering PNG..." : "Download 9:16 PNG"}
              </button>

              <button
                type="button"
                onClick={handleCopyCaption}
                className="font-syne inline-flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/5 px-4 py-3 text-sm font-bold text-white transition hover:border-amber-400/60"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy Caption
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
