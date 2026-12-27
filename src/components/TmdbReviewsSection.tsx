"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, ExternalLink, Globe, Star } from "lucide-react";
import { TMDB_IMG, type TmdbReview } from "@/lib/tmdb";

function resolveAvatarUrl(path: string | null): string | null {
  if (!path) return null;
  if (path.startsWith("/http")) return path.slice(1);
  if (path.startsWith("http")) return path;
  return `${TMDB_IMG}/w185${path}`;
}

function cleanReviewText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, "")
    .replace(/\r\n/g, "\n")
    .trim();
}

function ReviewCard({ review }: { review: TmdbReview }) {
  const [expanded, setExpanded] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);

  const text = cleanReviewText(review.content);
  const isLong = text.length > 360;
  const displayed = expanded || !isLong ? text : `${text.slice(0, 360).trim()}…`;
  const avatarUrl = resolveAvatarUrl(review.avatar_path);

  const ratingPct = review.rating !== null ? Math.round(review.rating * 10) : null;
  const ratingColor =
    ratingPct === null
      ? "#a1a1aa"
      : ratingPct >= 75
      ? "#34d399"
      : ratingPct >= 55
      ? "#fbbf24"
      : "#fb7185";

  return (
    <article className="rounded-2xl border border-white/10 bg-black/45 p-5 transition hover:border-white/20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {avatarUrl && !avatarBroken ? (
            <img
              src={avatarUrl}
              alt={review.author}
              loading="lazy"
              onError={() => setAvatarBroken(true)}
              className="h-9 w-9 rounded-full border border-white/15 object-cover"
            />
          ) : (
            <div className="font-display flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-xs font-bold uppercase text-amber-300">
              {review.author.slice(0, 2)}
            </div>
          )}

          <div>
            <p className="text-sm font-bold text-white">{review.author}</p>
            <p className="font-mono-slate text-[11px] text-zinc-400">
              @{review.username}
              {review.created_at
                ? ` · ${new Date(review.created_at).toLocaleDateString()}`
                : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {ratingPct !== null && (
            <span
              className="font-mono-slate inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold"
              style={{
                backgroundColor: `${ratingColor}20`,
                color: ratingColor,
                border: `1px solid ${ratingColor}55`,
              }}
            >
              <Star className="h-3 w-3 fill-current" />
              {ratingPct}%
            </span>
          )}
          {review.url && (
            <a
              href={review.url}
              target="_blank"
              rel="noopener noreferrer"
              title="Read on TMDB"
              className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      <p className="mt-3.5 whitespace-pre-line text-sm leading-relaxed text-zinc-200/90">
        {displayed}
      </p>

      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-amber-300 hover:text-amber-200"
        >
          {expanded ? (
            <>
              Show less <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              Read full review <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      )}
    </article>
  );
}

export default function TmdbReviewsSection({
  reviews,
  title,
}: {
  reviews: TmdbReview[];
  title: string;
}) {
  const [showAll, setShowAll] = useState(false);

  if (reviews.length === 0) {
    return null;
  }

  const visible = showAll ? reviews : reviews.slice(0, 4);

  return (
    <section className="glass-panel rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <p className="font-mono-slate flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-sky-300">
            <Globe className="h-3.5 w-3.5" />
            Global Audience Reviews (via TMDB)
          </p>
          <h2 className="font-display mt-0.5 text-2xl font-bold text-white">
            What Viewers Are Saying About {title}
          </h2>
        </div>

        <span className="font-mono-slate rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-zinc-300">
          {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
        </span>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {visible.map((rev) => (
          <ReviewCard key={rev.id} review={rev} />
        ))}
      </div>

      {reviews.length > 4 && (
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="font-syne rounded-full border border-white/15 bg-white/5 px-5 py-2 text-xs font-bold text-amber-300 transition hover:bg-white/15"
          >
            {showAll ? "Show Fewer Reviews" : `Show All ${reviews.length} Reviews`}
          </button>
        </div>
      )}
    </section>
  );
}
