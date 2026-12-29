"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Images, Maximize2, X } from "lucide-react";
import { TMDB_IMG, type MediaScreenshot } from "@/lib/tmdb";

export default function ScreenshotGallery({
  screenshots,
  title,
}: {
  screenshots: MediaScreenshot[];
  title: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);

  const visibleShots = showAll ? screenshots : screenshots.slice(0, 6);

  useEffect(() => {
    if (activeIndex === null) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
      if (e.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev + 1) % screenshots.length
        );
      }
      if (e.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + screenshots.length) % screenshots.length
        );
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, screenshots.length]);

  if (!screenshots || screenshots.length === 0) return null;

  const currentShot = activeIndex !== null ? screenshots[activeIndex] : null;

  return (
    <section className="glass-panel rounded-3xl border border-white/15 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Images className="h-5 w-5 text-amber-400" />
          <h2 className="font-display text-xl font-bold text-white">
            Screenshots &amp; Stills
          </h2>
          <span className="font-mono-slate rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] uppercase tracking-widest text-zinc-300">
            {screenshots.length} Frames
          </span>
        </div>

        {screenshots.length > 6 && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="font-syne rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-bold text-zinc-200 transition hover:border-amber-400/60 hover:text-amber-300"
          >
            {showAll ? "Show Less" : `View All ${screenshots.length}`}
          </button>
        )}
      </div>

      {/* 16:9 Responsive Stills Grid */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibleShots.map((shot, idx) => (
          <button
            key={shot.file_path}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className="group relative aspect-video w-full overflow-hidden rounded-2xl border border-white/15 bg-zinc-900 text-left transition hover:border-amber-300/60"
          >
            <img
              src={`${TMDB_IMG}/w780${shot.file_path}`}
              alt={`${title} screenshot ${idx + 1}`}
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition group-hover:opacity-100">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-black/75 px-3 py-1 text-xs font-semibold text-amber-300 backdrop-blur-md">
                <Maximize2 className="h-3.5 w-3.5" />
                View Frame
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Full-Screen Lightbox Modal */}
      {currentShot && activeIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
          onClick={() => setActiveIndex(null)}
        >
          <button
            type="button"
            aria-label="Close screenshot viewer"
            onClick={() => setActiveIndex(null)}
            className="absolute right-4 top-4 rounded-full border border-white/20 bg-black/70 p-2.5 text-white transition hover:border-amber-400 hover:text-amber-300"
          >
            <X className="h-5 w-5" />
          </button>

          {screenshots.length > 1 && (
            <button
              type="button"
              aria-label="Previous screenshot"
              onClick={(e) => {
                e.stopPropagation();
                setActiveIndex(
                  (activeIndex - 1 + screenshots.length) % screenshots.length
                );
              }}
              className="absolute left-3 rounded-full border border-white/20 bg-black/70 p-2.5 text-white transition hover:border-amber-400 hover:text-amber-300 sm:left-6"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}

          <div
            className="flex max-h-[88vh] max-w-6xl flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={`${TMDB_IMG}/w1280${currentShot.file_path}`}
              alt={`${title} frame ${activeIndex + 1}`}
              className="max-h-[80vh] w-auto rounded-2xl border border-white/20 object-contain shadow-2xl"
            />
            <p className="font-mono-slate mt-3 text-xs text-zinc-300">
              {title} · Frame {activeIndex + 1} of {screenshots.length}
            </p>
          </div>

          {screenshots.length > 1 && (
            <button
              type="button"
              aria-label="Next screenshot"
              onClick={(e) => {
                e.stopPropagation();
                setActiveIndex((activeIndex + 1) % screenshots.length);
              }}
              className="absolute right-3 rounded-full border border-white/20 bg-black/70 p-2.5 text-white transition hover:border-amber-400 hover:text-amber-300 sm:right-6"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
