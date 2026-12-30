"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Award,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flame,
  Loader2,
  Search,
  Shuffle,
  Snowflake,
  Sparkles,
  X,
} from "lucide-react";
import { TMDB_IMG, type TmdbMovie } from "@/lib/tmdb";
import { GENRE_MAP, VERDICT_TIERS, getMoviePalette } from "@/lib/constants";
import type { VerdictBadgeInfo } from "@/lib/exploreCatalog";
import SnowfallOverlay from "./SnowfallOverlay";

const DISPLAY_GENRES: Record<number, string> = {
  ...GENRE_MAP,
  10759: "Action & Adv",
  10765: "Sci-Fi & Fantasy",
  10768: "War & Politics",
};

const ORDERED_VERDICTS = [...VERDICT_TIERS].reverse();

export default function ExploreClient({
  movies,
  activeType,
  activeGenre,
  activeVerdict,
  activeSort,
  initialQuery,
  verdictSummary,
  initialHasMore,
}: {
  movies: TmdbMovie[];
  activeType: "all" | "movie" | "tv";
  activeGenre: string;
  activeVerdict: string;
  activeSort: "trending" | "top_rated";
  initialQuery: string;
  verdictSummary: Record<string, VerdictBadgeInfo>;
  initialHasMore: boolean;
}) {
  const router = useRouter();
  const ENABLE_WINTER_SNOW = true; // flip to false after winter
  const [snowOn, setSnowOn] = useState(ENABLE_WINTER_SNOW);
  const [searchDraft, setSearchDraft] = useState<{ q: string; value: string } | null>(null);
  const searchInput =
    searchDraft && searchDraft.q === initialQuery ? searchDraft.value : initialQuery;
  const setSearchInput = (value: string) => setSearchDraft({ q: initialQuery, value });

  // Paginated grid state (keyed by active filters so filter changes reset cleanly without effects)
  const filterKey = `${activeType}|${activeGenre}|${activeVerdict}|${activeSort}|${initialQuery}`;
  const [pagination, setPagination] = useState<{
    key: string;
    extraItems: TmdbMovie[];
    extraVerdicts: Record<string, VerdictBadgeInfo>;
    page: number;
    hasMore: boolean;
  }>({
    key: filterKey,
    extraItems: [],
    extraVerdicts: {},
    page: 1,
    hasMore: initialHasMore,
  });
  const [loadingMore, setLoadingMore] = useState(false);

  const isSameFilter = pagination.key === filterKey;
  const page = isSameFilter ? pagination.page : 1;
  const hasMore = isSameFilter ? pagination.hasMore : initialHasMore;

  const items = useMemo(() => {
    if (!isSameFilter || pagination.extraItems.length === 0) return movies;
    const existing = new Set(movies.map((m) => `${m.media_type}:${m.id}`));
    return [
      ...movies,
      ...pagination.extraItems.filter((m) => !existing.has(`${m.media_type}:${m.id}`)),
    ];
  }, [isSameFilter, movies, pagination.extraItems]);

  const verdicts = isSameFilter
    ? { ...verdictSummary, ...pagination.extraVerdicts }
    : verdictSummary;

  const [hoveredSpotlight, setHoveredSpotlight] = useState<TmdbMovie | null>(null);
  const [prevBgPath, setPrevBgPath] = useState<string | null>(null);

  const heroCandidates = useMemo(() => items.slice(0, 6), [items]);

  const spotlight =
    hoveredSpotlight &&
    items.some(
      (m) => m.id === hoveredSpotlight.id && m.media_type === hoveredSpotlight.media_type
    )
      ? hoveredSpotlight
      : items[0] || null;

  const activeHeroIdx = spotlight
    ? heroCandidates.findIndex(
        (m) => m.id === spotlight.id && m.media_type === spotlight.media_type
      )
    : 0;

  async function handleLoadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);

    const requestKey = filterKey;
    const nextPage = page + 1;
    const params = new URLSearchParams({
      type: activeType,
      genre: activeGenre,
      q: initialQuery,
      verdict: activeVerdict,
      sort: activeSort,
      page: String(nextPage),
    });

    try {
      const res = await fetch(`/api/explore?${params.toString()}`);
      if (res.ok) {
        const data: {
          movies: TmdbMovie[];
          verdictSummary: Record<string, VerdictBadgeInfo>;
          hasMore: boolean;
        } = await res.json();

        setPagination((prev) => {
          const baseItems = prev.key === requestKey ? prev.extraItems : [];
          const baseVerdicts = prev.key === requestKey ? prev.extraVerdicts : {};
          const existing = new Set(
            [...movies, ...baseItems].map((m) => `${m.media_type}:${m.id}`)
          );
          const fresh = (data.movies || []).filter(
            (m) => !existing.has(`${m.media_type}:${m.id}`)
          );
          return {
            key: requestKey,
            extraItems: [...baseItems, ...fresh],
            extraVerdicts: { ...baseVerdicts, ...(data.verdictSummary || {}) },
            page: nextPage,
            hasMore: Boolean(data.hasMore) && (data.movies?.length || 0) > 0,
          };
        });
      } else {
        setPagination((prev) => ({
          key: requestKey,
          extraItems: prev.key === requestKey ? prev.extraItems : [],
          extraVerdicts: prev.key === requestKey ? prev.extraVerdicts : {},
          page,
          hasMore: false,
        }));
      }
    } catch (err) {
      console.error("Load more failed:", err);
    } finally {
      setLoadingMore(false);
    }
  }

  function handleSelectSpotlight(movie: TmdbMovie) {
    if (movie.id === spotlight?.id && movie.media_type === spotlight?.media_type) {
      return;
    }
    const current = spotlight?.backdrop_path || spotlight?.poster_path || null;
    if (current) setPrevBgPath(current);
    setHoveredSpotlight(movie);
  }

  function stepSpotlight(dir: 1 | -1) {
    if (heroCandidates.length <= 1) return;
    const baseIdx = activeHeroIdx >= 0 ? activeHeroIdx : 0;
    const nextIdx = (baseIdx + dir + heroCandidates.length) % heroCandidates.length;
    handleSelectSpotlight(heroCandidates[nextIdx]);
  }

  function handleSurpriseMe() {
    if (items.length === 0) return;
    const pick = items[Math.floor(Math.random() * items.length)];
    router.push(pick.media_type === "tv" ? `/tv/${pick.id}` : `/movie/${pick.id}`);
  }

  function buildUrl(next: {
    type?: string;
    genre?: string;
    q?: string;
    verdict?: string;
    sort?: string;
  }) {
    const params = new URLSearchParams();
    const t = next.type ?? activeType;
    const g = next.genre ?? activeGenre;
    const q = next.q ?? initialQuery;
    const v = next.verdict ?? activeVerdict;
    const s = next.sort ?? activeSort;

    if (t && t !== "all") params.set("type", t);
    if (v && v !== "all") params.set("verdict", v);
    if (s && s !== "trending") params.set("sort", s);
    if (g && g !== "all") params.set("genre", g);
    if (q) params.set("q", q);

    const qs = params.toString();
    return qs ? `/?${qs}` : "/";
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    router.push(buildUrl({ q: searchInput.trim() }));
  }

  const palette = getMoviePalette(spotlight?.id ?? 1);
  const bgPath = spotlight?.backdrop_path || spotlight?.poster_path;
  const spotlightKey = spotlight ? `${spotlight.media_type}:${spotlight.id}` : "";
  const spotlightHref = spotlight
    ? spotlight.media_type === "tv"
      ? `/tv/${spotlight.id}`
      : `/movie/${spotlight.id}`
    : "/";
  const spotlightRating = spotlightKey ? verdicts[spotlightKey] : undefined;
  const spotlightVerdictMeta = spotlightRating
    ? VERDICT_TIERS.find((v) => v.id === spotlightRating.tier)
    : null;

  const activeVerdictMeta = VERDICT_TIERS.find((v) => v.id === activeVerdict);
  const activeGenreName =
    activeGenre === "adult"
      ? "Erotica & 18+"
      : activeGenre !== "all"
      ? GENRE_MAP[Number(activeGenre)]
      : null;

  const sectionHeading = initialQuery
    ? activeGenreName
      ? `"${initialQuery}" in ${activeGenreName}`
      : `Results for "${initialQuery}"`
    : activeVerdictMeta
    ? activeGenreName
      ? `${activeGenreName} · ${activeVerdictMeta.label}`
      : `Rated ${activeVerdictMeta.label}`
    : activeSort === "top_rated"
    ? activeGenreName
      ? `Top Rated ${activeGenreName}`
      : "Top Rated on CutScene"
    : activeGenreName
    ? `${activeGenreName} ${
        activeType === "tv" ? "Series" : activeType === "movie" ? "Movies" : "Cinema"
      }`
    : activeType === "tv"
    ? "Trending Web Series"
    : activeType === "movie"
    ? "Trending Movies"
    : "Now Playing & Trending";

  return (
    <div
      className="relative min-h-screen pb-24"
      style={
        {
          "--accent-1": palette.accent1,
          "--accent-2": palette.accent2,
        } as React.CSSProperties
      }
    >
      {/* Dynamic Crisp Crossfading Background */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#060609]">
        {prevBgPath && (
          <img
            src={`${TMDB_IMG}/w1280${prevBgPath}`}
            alt=""
            className="absolute inset-0 h-full w-full object-cover object-top opacity-[0.65]"
          />
        )}
        {bgPath && (
          <img
            key={bgPath}
            src={`${TMDB_IMG}/w1280${bgPath}`}
            alt=""
            className="animate-bg-fade absolute inset-0 h-full w-full object-cover object-top"
          />
        )}
        <div
          className="absolute -left-24 top-0 h-[480px] w-[480px] rounded-full opacity-25 mix-blend-screen blur-[120px] transition-colors duration-700"
          style={{ background: palette.accent1 }}
        />
        <div
          className="absolute -right-24 bottom-0 h-[480px] w-[480px] rounded-full opacity-20 mix-blend-screen blur-[120px] transition-colors duration-700"
          style={{ background: palette.accent2 }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/55 to-[#060609]/96" />
        <SnowfallOverlay enabled={snowOn} />
      </div>

      <section className="mx-auto max-w-7xl px-4 pt-5 sm:px-6">
        {/* INTERACTIVE CINEMA HERO SPOTLIGHT */}
        {spotlight && (
          <div className="relative overflow-hidden rounded-3xl border border-white/15 bg-black/45 shadow-2xl backdrop-blur-md">
            {/* Subtle Inner Backdrop Art */}
            {spotlight.backdrop_path && (
              <>
                <img
                  key={`hero-${spotlight.backdrop_path}`}
                  src={`${TMDB_IMG}/w1280${spotlight.backdrop_path}`}
                  alt=""
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-35 transition duration-700"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07070c]/95 via-[#07070c]/80 to-[#07070c]/45" />
              </>
            )}

            <div className="relative flex flex-col justify-between gap-6 p-5 sm:p-7 md:flex-row md:items-center">
              {/* Left Info + Actions */}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-slate rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-300">
                    {spotlight.media_type === "tv" ? "Featured Series" : "Featured Film"}
                  </span>
                  {spotlight.release_date && (
                    <span className="font-mono-slate text-xs text-zinc-300">
                      {spotlight.release_date.slice(0, 4)}
                    </span>
                  )}
                  {spotlight.genre_ids?.[0] && DISPLAY_GENRES[spotlight.genre_ids[0]] && (
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-zinc-100">
                      {DISPLAY_GENRES[spotlight.genre_ids[0]]}
                    </span>
                  )}
                  {spotlightVerdictMeta && spotlightRating && (
                    <span
                      className={`font-syne rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        spotlightVerdictMeta.id === "masterpiece" ? "badge-masterpiece" : ""
                      }`}
                      style={
                        spotlightVerdictMeta.id === "masterpiece"
                          ? undefined
                          : {
                              backgroundColor: spotlightVerdictMeta.bg,
                              color: spotlightVerdictMeta.color,
                              border: `1px solid ${spotlightVerdictMeta.color}88`,
                            }
                      }
                    >
                      {spotlightVerdictMeta.label} · {spotlightRating.pct}%
                    </span>
                  )}
                </div>

                <Link href={spotlightHref} className="group block">
                  <h1 className="font-display title-glow hero-text-shadow mt-2.5 line-clamp-1 text-2xl font-bold tracking-tight text-white transition group-hover:text-amber-300 sm:text-4xl lg:text-[42px]">
                    {spotlight.title}
                  </h1>
                </Link>

                {spotlight.overview && (
                  <p className="hero-text-shadow mt-2 line-clamp-2 max-w-2xl text-sm leading-relaxed text-zinc-200/90">
                    {spotlight.overview}
                  </p>
                )}

                {/* Hero CTA Row + Carousel Switcher */}
                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <Link
                    href={spotlightHref}
                    className="font-syne inline-flex items-center gap-2 rounded-full bg-amber-400 px-5 py-2.5 text-xs font-extrabold text-zinc-950 shadow-lg shadow-amber-400/20 transition hover:bg-amber-300"
                  >
                    Rate the Craft
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>

                  <button
                    type="button"
                    onClick={handleSurpriseMe}
                    className="font-syne inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/50 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:border-amber-400/60 hover:text-amber-300"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    Surprise Me
                  </button>

                  {heroCandidates.length > 1 && (
                    <div className="ml-auto flex items-center gap-1.5 md:ml-2">
                      <button
                        type="button"
                        aria-label="Previous featured title"
                        onClick={() => stepSpotlight(-1)}
                        className="rounded-full border border-white/15 bg-black/55 p-2 text-zinc-200 transition hover:border-amber-400/60 hover:text-amber-300"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-mono-slate min-w-[36px] text-center text-[11px] text-zinc-300">
                        {(activeHeroIdx >= 0 ? activeHeroIdx : 0) + 1}/{heroCandidates.length}
                      </span>
                      <button
                        type="button"
                        aria-label="Next featured title"
                        onClick={() => stepSpotlight(1)}
                        className="rounded-full border border-white/15 bg-black/55 p-2 text-zinc-200 transition hover:border-amber-400/60 hover:text-amber-300"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Framed Spotlight Poster + Quick Pick Dots (Desktop) */}
              {spotlight.poster_path && (
                <div className="hidden shrink-0 items-center gap-3 md:flex">
                  <Link
                    href={spotlightHref}
                    className="group relative aspect-[2/3] w-32 overflow-hidden rounded-2xl border border-white/25 bg-zinc-900 shadow-2xl transition duration-300 hover:scale-[1.03] hover:border-amber-300/80 lg:w-36"
                  >
                    <img
                      src={`${TMDB_IMG}/w500${spotlight.poster_path}`}
                      alt={spotlight.title}
                      className="h-full w-full object-cover"
                    />
                  </Link>

                  {heroCandidates.length > 1 && (
                    <div className="flex flex-col gap-1.5">
                      {heroCandidates.map((candidate, idx) => {
                        const isActive =
                          candidate.id === spotlight.id &&
                          candidate.media_type === spotlight.media_type;
                        return (
                          <button
                            key={`${candidate.media_type}:${candidate.id}`}
                            type="button"
                            aria-label={`Spotlight ${candidate.title}`}
                            title={candidate.title}
                            onClick={() => handleSelectSpotlight(candidate)}
                            className={`h-7 w-5 overflow-hidden rounded-md border transition ${
                              isActive
                                ? "scale-110 border-amber-400 ring-2 ring-amber-400/40"
                                : "border-white/15 opacity-55 hover:opacity-100"
                            }`}
                          >
                            {candidate.poster_path ? (
                              <img
                                src={`${TMDB_IMG}/w92${candidate.poster_path}`}
                                alt={candidate.title}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center bg-zinc-800 text-[9px] text-zinc-300">
                                {idx + 1}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* COMMAND BAR: Type + Sort + Wide Search */}
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <div className="glass-panel inline-flex items-center gap-1 rounded-full p-1">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "movie", label: "Movies" },
                  { id: "tv", label: "Series" },
                ] as const
              ).map((opt) => (
                <Link
                  key={opt.id}
                  href={buildUrl({ type: opt.id })}
                  className={`font-syne rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    activeType === opt.id
                      ? "bg-white text-zinc-950"
                      : "text-zinc-300 hover:text-white"
                  }`}
                >
                  {opt.label}
                </Link>
              ))}
            </div>

            <div className="glass-panel inline-flex items-center gap-1 rounded-full p-1">
              <Link
                href={buildUrl({ sort: "trending", verdict: "all" })}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  activeSort === "trending" && activeVerdict === "all"
                    ? "bg-amber-400 text-zinc-950"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                Trending
              </Link>
              <Link
                href={buildUrl({ sort: "top_rated", verdict: "all" })}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  activeSort === "top_rated" && activeVerdict === "all"
                    ? "bg-amber-400 text-zinc-950"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                <Award className="h-3.5 w-3.5" />
                Top Rated
              </Link>
            </div>
          </div>

          <form onSubmit={handleSearch} className="w-full lg:max-w-md">
            <div className="glass-panel flex items-center rounded-full px-4 py-1.5 transition focus-within:border-amber-400/70">
              <Search className="h-4 w-4 shrink-0 text-zinc-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search any movie or web series..."
                className="w-full bg-transparent px-3 text-sm text-white outline-none placeholder:text-zinc-400"
              />
              {searchInput && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchInput("");
                    router.push(buildUrl({ q: "" }));
                  }}
                  className="mr-1.5 text-zinc-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="submit"
                className="font-syne rounded-full bg-white px-4 py-1 text-xs font-bold text-zinc-950 transition hover:bg-amber-300"
              >
                Search
              </button>
            </div>
          </form>
        </div>

        {/* CUTSCENE VERDICT FILTER RIBBON */}
        <div className="mt-3.5 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="font-mono-slate hero-text-shadow shrink-0 text-[10px] uppercase tracking-widest text-zinc-300">
            Verdict:
          </span>
          <Link
            href={buildUrl({ verdict: "all" })}
            className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-semibold transition ${
              activeVerdict === "all"
                ? "bg-white text-zinc-950"
                : "border border-white/15 bg-black/45 text-zinc-200 backdrop-blur-md hover:bg-white/15"
            }`}
          >
            Any Rating
          </Link>
          {ORDERED_VERDICTS.map((tier) => {
            const isSelected = activeVerdict === tier.id;
            return (
              <Link
                key={tier.id}
                href={buildUrl({ verdict: tier.id })}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold transition ${
                  isSelected
                    ? tier.id === "masterpiece"
                      ? "badge-masterpiece ring-2 ring-amber-200"
                      : "ring-2 ring-white"
                    : "border border-white/15 bg-black/45 text-zinc-200 backdrop-blur-md hover:bg-white/15"
                }`}
                style={
                  isSelected && tier.id !== "masterpiece"
                    ? { backgroundColor: tier.bg, color: tier.color }
                    : undefined
                }
              >
                {tier.id !== "masterpiece" && (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: tier.color }}
                  />
                )}
                {tier.label}
              </Link>
            );
          })}
        </div>

        {/* GENRE QUICK-PICK RIBBON */}
        <div className="mt-2 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <span className="font-mono-slate hero-text-shadow shrink-0 text-[10px] uppercase tracking-widest text-zinc-300">
            Genre:
          </span>
          <Link
            href={buildUrl({ genre: "all" })}
            className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-semibold transition ${
              activeGenre === "all"
                ? "bg-white text-zinc-950"
                : "border border-white/15 bg-black/45 text-zinc-200 backdrop-blur-md hover:bg-white/15"
            }`}
          >
            All Genres
          </Link>
          {Object.entries(GENRE_MAP).map(([id, name]) => (
            <Link
              key={id}
              href={buildUrl({ genre: id })}
              className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                activeGenre === id
                  ? "bg-amber-400 text-zinc-950"
                  : "border border-white/15 bg-black/45 text-zinc-200 backdrop-blur-md hover:bg-white/15"
              }`}
            >
              {name}
            </Link>
          ))}
          <Link
            href={buildUrl({ genre: "adult" })}
            className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-bold transition ${
              activeGenre === "adult"
                ? "border border-rose-400 bg-rose-500 text-white"
                : "border border-rose-500/40 bg-rose-500/15 text-rose-200 backdrop-blur-md hover:border-rose-400 hover:bg-rose-500/30"
            }`}
          >
            Erotica &amp; 18+
          </Link>
        </div>

        {/* SECTION HEADER + ACTIVE FILTER CLEAR */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="font-display hero-text-shadow text-2xl font-bold text-white sm:text-3xl">
              {sectionHeading}
            </h2>
            <span className="font-mono-slate rounded-full border border-white/15 bg-black/40 px-2.5 py-0.5 text-[11px] text-zinc-300">
              {items.length}
            </span>
          </div>

          {(activeGenre !== "all" || activeVerdict !== "all" || initialQuery) && (
            <Link
              href={activeType === "all" ? "/" : `/?type=${activeType}`}
              className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/50 px-3 py-1 text-xs font-semibold text-amber-300 hover:bg-white/10"
            >
              <X className="h-3.5 w-3.5" />
              Reset Filters
            </Link>
          )}
        </div>

        {/* POSTER GRID */}
        {items.length === 0 ? (
          <div className="glass-panel mt-8 rounded-3xl p-12 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-amber-400" />
            <p className="font-display mt-3 text-2xl font-bold text-white">
              {activeVerdictMeta
                ? `No titles rated "${activeVerdictMeta.label}" found`
                : "No matching titles found"}
            </p>
            <p className="mt-1.5 text-sm text-zinc-400">
              Try another title or clear your genre/rating filters.
            </p>
            <Link
              href="/"
              className="font-syne mt-5 inline-block rounded-full bg-white px-5 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-300"
            >
              Back to Trending
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {items.map((movie) => {
                const key = `${movie.media_type}:${movie.id}`;
                const ratingInfo = verdicts[key];
                const verdict = ratingInfo
                  ? VERDICT_TIERS.find((v) => v.id === ratingInfo.tier)
                  : null;
                const year = movie.release_date?.slice(0, 4) || "TBA";
                const href =
                  movie.media_type === "tv" ? `/tv/${movie.id}` : `/movie/${movie.id}`;
                const genreLabel = movie.genre_ids?.[0]
                  ? DISPLAY_GENRES[movie.genre_ids[0]]
                  : null;

                return (
                  <Link
                    key={key}
                    href={href}
                    onMouseEnter={() => handleSelectSpotlight(movie)}
                    className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/75 transition duration-300 hover:-translate-y-1.5 hover:border-amber-300/60 hover:shadow-2xl hover:shadow-black/60"
                  >
                    <div className="relative aspect-[2/3] w-full overflow-hidden bg-zinc-900">
                      {movie.poster_path ? (
                        <img
                          src={`${TMDB_IMG}/w500${movie.poster_path}`}
                          alt={movie.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-zinc-900 px-3 text-center text-xs text-zinc-500">
                          {movie.title}
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent opacity-90" />

                      {/* Community Verdict Pill (full top width — zero overlap) */}
                      {verdict && (
                        <span
                          className={`font-mono-slate absolute left-2 top-2 max-w-[calc(100%-16px)] truncate rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow-md ${
                            verdict.id === "masterpiece" ? "badge-masterpiece" : ""
                          }`}
                          style={
                            verdict.id === "masterpiece"
                              ? undefined
                              : {
                                  backgroundColor: "rgba(9,9,11,0.88)",
                                  color: verdict.color,
                                  border: `1px solid ${verdict.color}77`,
                                }
                          }
                        >
                          {verdict.label}
                        </span>
                      )}

                      {/* Hover Overlay */}
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition duration-200 group-hover:opacity-100">
                        <span className="font-mono-slate inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-black/80 px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300 backdrop-blur-md">
                          Rate Craft
                        </span>
                      </div>

                      {/* Bottom Info Block */}
                      <div className="absolute inset-x-0 bottom-0 p-3">
                        {(movie.media_type === "tv" || ratingInfo) && (
                          <div className="mb-1 flex items-center gap-1.5">
                            {movie.media_type === "tv" && (
                              <span className="font-mono-slate rounded bg-sky-400/90 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-zinc-950">
                                SERIES
                              </span>
                            )}
                            {ratingInfo && verdict && (
                              <span
                                className="font-mono-slate text-[10px] font-bold"
                                style={{ color: verdict.color }}
                              >
                                {ratingInfo.pct}%
                              </span>
                            )}
                          </div>
                        )}

                        <h3 className="line-clamp-2 text-sm font-bold leading-snug text-white transition group-hover:text-amber-300">
                          {movie.title}
                        </h3>
                        <div className="mt-1 flex items-center justify-between gap-1">
                          <span className="font-mono-slate text-[11px] text-zinc-300">
                            {year}
                          </span>
                          {genreLabel && (
                            <span className="truncate rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-200">
                              {genreLabel}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* LOAD MORE BUTTON */}
            {hasMore && (
              <div className="mt-10 flex justify-center">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="font-syne glass-panel inline-flex items-center gap-2 rounded-full border-white/20 px-7 py-3 text-sm font-bold text-white transition hover:border-amber-400/60 hover:bg-amber-400 hover:text-zinc-950 disabled:opacity-60"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading more...
                    </>
                  ) : (
                    <>
                      Load More{" "}
                      {activeType === "tv"
                        ? "Series"
                        : activeType === "movie"
                        ? "Movies"
                        : "Movies & Series"}
                      <ChevronDown className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {ENABLE_WINTER_SNOW && (
        <button
          type="button"
          onClick={() => setSnowOn((v) => !v)}
          title={snowOn ? "Turn off snowfall" : "Turn on snowfall"}
          className={`fixed bottom-5 right-5 z-30 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
            snowOn
              ? "border-sky-300/40 bg-black/65 text-sky-200 hover:bg-white/15"
              : "border-white/15 bg-black/50 text-zinc-400 hover:text-white"
          }`}
        >
          <Snowflake className="h-3.5 w-3.5" />
          <span>{snowOn ? "Snow On" : "Snow Off"}</span>
        </button>
      )}
    </div>
  );
}
