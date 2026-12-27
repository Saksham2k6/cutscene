"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Clapperboard,
  Film,
  Heart,
  Loader2,
  Plus,
  Sparkles,
  Star,
  Trash2,
  Tv,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  CRAFT_CATEGORIES,
  TIER_COLORS,
  VERDICT_TIERS,
  getMoviePalette,
} from "@/lib/constants";
import { TMDB_IMG, type MediaType } from "@/lib/tmdb";
import type { User } from "@supabase/supabase-js";

interface WatchlistRow {
  id: number;
  movie_id: number;
  media_type?: MediaType;
  movie_title: string;
  movie_poster: string | null;
  release_year: string | null;
  created_at: string;
}

interface SceneRow {
  id: string;
  movie_id: number;
  media_type?: MediaType;
  movie_title: string;
  movie_poster: string | null;
  title: string;
  scene_tag: string;
  caption: string;
  youtube_id: string;
  likes_count: number;
  created_at: string;
}

interface RatedItem {
  id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  verdictTier?: string;
  craftRatings: { category: string; tier: number }[];
}

type ProfileTab = "rated" | "watchlist" | "reels";
type MediaFilter = "all" | "movie" | "tv";

export default function ProfileClient() {
  const supabase = createClient();
  const searchParams = useSearchParams();
  const router = useRouter();

  const tabParam = searchParams.get("tab") as ProfileTab | null;
  const activeTab: ProfileTab =
    tabParam === "watchlist" || tabParam === "reels" || tabParam === "rated"
      ? tabParam
      : "rated";

  const mediaParam = searchParams.get("media") as MediaFilter | null;
  const mediaFilter: MediaFilter =
    mediaParam === "movie" || mediaParam === "tv" ? mediaParam : "all";

  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loading, setLoading] = useState(true);

  const [ratedItems, setRatedItems] = useState<RatedItem[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistRow[]>([]);
  const [myReels, setMyReels] = useState<SceneRow[]>([]);

  const loadProfileData = useCallback(
    async (u: User) => {
      const [verdictRes, craftRes, wlRes, scenesRes] = await Promise.all([
        supabase
          .from("verdict_votes")
          .select("movie_id, media_type, tier, created_at")
          .eq("user_id", u.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("craft_votes")
          .select("movie_id, media_type, category, tier")
          .eq("user_id", u.id),
        supabase
          .from("watchlist")
          .select("*")
          .eq("user_id", u.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("scenes")
          .select("*")
          .eq("user_id", u.id)
          .order("created_at", { ascending: false }),
      ]);

      setWatchlist(
        ((wlRes.data as WatchlistRow[]) || []).map((w) => ({
          ...w,
          media_type: w.media_type === "tv" ? "tv" : "movie",
        }))
      );
      setMyReels(
        ((scenesRes.data as SceneRow[]) || []).map((s) => ({
          ...s,
          media_type: s.media_type === "tv" ? "tv" : "movie",
        }))
      );

      const verdictMap = new Map<string, string>();
      const craftMap = new Map<string, { category: string; tier: number }[]>();
      const keys: string[] = [];

      for (const v of verdictRes.data || []) {
        const mt: MediaType = v.media_type === "tv" ? "tv" : "movie";
        const key = `${mt}:${v.movie_id}`;
        verdictMap.set(key, v.tier);
        if (!keys.includes(key)) keys.push(key);
      }
      for (const c of craftRes.data || []) {
        const mt: MediaType = c.media_type === "tv" ? "tv" : "movie";
        const key = `${mt}:${c.movie_id}`;
        const list = craftMap.get(key) || [];
        list.push({ category: c.category, tier: c.tier });
        craftMap.set(key, list);
        if (!keys.includes(key)) keys.push(key);
      }

      if (keys.length > 0) {
        try {
          const res = await fetch(`/api/movies/batch?items=${encodeURIComponent(keys.join(","))}`);
          const data = await res.json();
          const metaMap = new Map<
            string,
            {
              id: number;
              media_type: MediaType;
              title: string;
              poster_path: string | null;
              backdrop_path: string | null;
              release_date?: string;
            }
          >();
          for (const m of data.movies || []) {
            metaMap.set(`${m.media_type}:${m.id}`, m);
          }

          const merged: RatedItem[] = keys.map((key) => {
            const [mt, idStr] = key.split(":");
            const id = Number(idStr);
            const m = metaMap.get(key);
            return {
              id,
              media_type: mt as MediaType,
              title: m?.title || `${mt === "tv" ? "Series" : "Movie"} #${id}`,
              poster_path: m?.poster_path || null,
              backdrop_path: m?.backdrop_path || null,
              release_date: m?.release_date,
              verdictTier: verdictMap.get(key),
              craftRatings: craftMap.get(key) || [],
            };
          });
          setRatedItems(merged);
        } catch {
          setRatedItems([]);
        }
      } else {
        setRatedItems([]);
      }

      setLoading(false);
    },
    [supabase]
  );

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setAuthChecked(true);
      if (data.user) {
        void loadProfileData(data.user);
      } else {
        setLoading(false);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      const u = session?.user ?? null;
      setUser(u);
      setAuthChecked(true);
      if (u) {
        setLoading(true);
        void loadProfileData(u);
      } else {
        setLoading(false);
      }
    });

    const onPosted = () => {
      supabase.auth.getUser().then(({ data }) => {
        if (data.user) {
          setLoading(true);
          void loadProfileData(data.user);
        }
      });
    };
    window.addEventListener("cutscene:scene-posted", onPosted);
    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener("cutscene:scene-posted", onPosted);
    };
  }, [loadProfileData, supabase]);

  async function removeFromWatchlist(movieId: number, mediaType: MediaType) {
    if (!user) return;
    setWatchlist((prev) =>
      prev.filter((item) => !(item.movie_id === movieId && item.media_type === mediaType))
    );
    await supabase
      .from("watchlist")
      .delete()
      .eq("user_id", user.id)
      .eq("movie_id", movieId)
      .eq("media_type", mediaType);
  }

  async function deleteReel(sceneId: string) {
    if (!confirm("Delete this uploaded scene permanently?")) return;
    setMyReels((prev) => prev.filter((s) => s.id !== sceneId));
    await supabase.from("scenes").delete().eq("id", sceneId);
  }

  function updateView(nextTab: ProfileTab, nextMedia: MediaFilter = mediaFilter) {
    const params = new URLSearchParams();
    params.set("tab", nextTab);
    if (nextMedia !== "all") params.set("media", nextMedia);
    router.replace(`/profile?${params.toString()}`, { scroll: false });
  }

  const ratedMovies = ratedItems.filter((i) => i.media_type === "movie");
  const ratedSeries = ratedItems.filter((i) => i.media_type === "tv");
  const movieWatchlist = watchlist.filter((i) => i.media_type === "movie");
  const seriesWatchlist = watchlist.filter((i) => i.media_type === "tv");
  const movieReels = myReels.filter((i) => i.media_type === "movie");
  const seriesReels = myReels.filter((i) => i.media_type === "tv");

  const featuredBg =
    ratedItems[0]?.backdrop_path ||
    ratedItems[0]?.poster_path ||
    watchlist[0]?.movie_poster ||
    null;
  const palette = getMoviePalette(ratedItems[0]?.id || watchlist[0]?.movie_id || 2);

  if (!authChecked) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center text-zinc-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-[75vh] items-center justify-center px-4">
        <div className="glass-panel max-w-md rounded-3xl p-8 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-amber-400" />
          <h1 className="font-display mt-3 text-3xl font-bold italic text-white">
            Your Cinema Pass
          </h1>
          <p className="mt-2 text-sm text-zinc-400">
            Sign in to view your rated movies and series, manage your watchlists, and
            track your uploaded scenes.
          </p>
          <button
            onClick={() => window.dispatchEvent(new CustomEvent("cutscene:open-auth"))}
            className="font-syne mt-6 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-2.5 text-sm font-bold text-zinc-950 hover:brightness-110"
          >
            Sign In / Create Account
          </button>
        </div>
      </div>
    );
  }

  const username =
    user.user_metadata?.username || user.email?.split("@")[0] || "Critic";

  const renderRatedGrid = (items: RatedItem[]) => (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => {
        const verdict = VERDICT_TIERS.find((v) => v.id === item.verdictTier);
        const href = item.media_type === "tv" ? `/tv/${item.id}` : `/movie/${item.id}`;
        return (
          <Link
            key={`${item.media_type}:${item.id}`}
            href={href}
            className="glass-panel group flex gap-4 rounded-2xl p-4 transition hover:-translate-y-1 hover:border-white/30"
          >
            <div className="relative h-32 w-22 shrink-0 overflow-hidden rounded-xl bg-zinc-900">
              {item.poster_path ? (
                <img
                  src={`${TMDB_IMG}/w342${item.poster_path}`}
                  alt={item.title}
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <Film className="h-6 w-6 text-zinc-600" />
                </div>
              )}
            </div>

            <div className="flex min-w-0 flex-1 flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="line-clamp-1 text-base font-bold text-white group-hover:text-amber-300">
                    {item.title}
                  </h3>
                  {item.media_type === "tv" && (
                    <span className="font-mono-slate shrink-0 rounded bg-sky-400/20 px-1.5 py-0.5 text-[9px] font-bold text-sky-300">
                      SERIES
                    </span>
                  )}
                </div>
                <p className="font-mono-slate text-[11px] text-zinc-400">
                  {item.release_date?.slice(0, 4) || ""}
                </p>

                {verdict && (
                  <span
                    className={`font-syne mt-2 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                      verdict.id === "masterpiece" ? "badge-masterpiece" : ""
                    }`}
                    style={
                      verdict.id === "masterpiece"
                        ? undefined
                        : {
                            backgroundColor: verdict.bg,
                            color: verdict.color,
                            border: `1px solid ${verdict.color}66`,
                          }
                    }
                  >
                    {verdict.label}
                  </span>
                )}
              </div>

              {item.craftRatings.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {item.craftRatings.slice(0, 4).map((cr) => {
                    const cat = CRAFT_CATEGORIES.find((c) => c.id === cr.category);
                    if (!cat) return null;
                    return (
                      <span
                        key={cr.category}
                        className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor: `${TIER_COLORS[cr.tier - 1]}22`,
                          color: TIER_COLORS[cr.tier - 1],
                        }}
                      >
                        {cat.label}: {cat.tiers[cr.tier - 1]}
                      </span>
                    );
                  })}
                  {item.craftRatings.length > 4 && (
                    <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] text-zinc-300">
                      +{item.craftRatings.length - 4} more
                    </span>
                  )}
                </div>
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );

  const renderWatchlistGrid = (items: WatchlistRow[]) => (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {items.map((item) => {
        const mt: MediaType = item.media_type === "tv" ? "tv" : "movie";
        const href = mt === "tv" ? `/tv/${item.movie_id}` : `/movie/${item.movie_id}`;
        return (
          <div
            key={`${mt}:${item.movie_id}`}
            className="group relative overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/70 transition hover:-translate-y-1 hover:border-white/35"
          >
            <button
              onClick={() => removeFromWatchlist(item.movie_id, mt)}
              title="Remove from watchlist"
              className="absolute right-2 top-2 z-10 rounded-full bg-black/75 p-1.5 text-zinc-300 backdrop-blur-md transition hover:bg-rose-500 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>

            <Link href={href} className="block">
              <div className="relative aspect-[2/3] w-full overflow-hidden bg-zinc-900">
                {item.movie_poster ? (
                  <img
                    src={`${TMDB_IMG}/w500${item.movie_poster}`}
                    alt={item.movie_title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <Film className="h-8 w-8 text-zinc-600" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
                {mt === "tv" && (
                  <span className="font-mono-slate absolute left-2 top-2 rounded-full bg-sky-400/90 px-2 py-0.5 text-[9px] font-bold text-zinc-950">
                    SERIES
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-0 p-3">
                  <h3 className="line-clamp-2 text-sm font-bold text-white group-hover:text-amber-300">
                    {item.movie_title}
                  </h3>
                  {item.release_year && (
                    <p className="font-mono-slate mt-0.5 text-[11px] text-zinc-400">
                      {item.release_year}
                    </p>
                  )}
                </div>
              </div>
            </Link>
          </div>
        );
      })}
    </div>
  );

  const renderReelsGrid = (items: SceneRow[]) => (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((scene) => {
        const mt: MediaType = scene.media_type === "tv" ? "tv" : "movie";
        return (
          <div key={scene.id} className="glass-panel overflow-hidden rounded-2xl">
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${scene.youtube_id}?rel=0`}
                title={scene.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
            <div className="p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-slate rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                  {scene.scene_tag}
                </span>
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1 text-xs font-semibold text-rose-300">
                    <Heart className="h-3.5 w-3.5 fill-rose-400" />
                    {scene.likes_count}
                  </span>
                  <button
                    onClick={() => deleteReel(scene.id)}
                    title="Delete scene"
                    className="text-zinc-500 transition hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <h3 className="mt-2 text-base font-bold text-white">{scene.title}</h3>
              {scene.caption && (
                <p className="mt-1 line-clamp-2 text-xs text-zinc-400">{scene.caption}</p>
              )}

              <Link
                href={`/${mt}/${scene.movie_id}`}
                className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/10"
              >
                <span className="truncate">
                  {mt === "tv" ? "Series" : "Movie"}: {scene.movie_title}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              </Link>
            </div>
          </div>
        );
      })}
    </div>
  );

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
      {/* Dynamic Ambient Profile Background */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#060609]">
        {featuredBg && (
          <img
            src={`${TMDB_IMG}/w1280${featuredBg}`}
            alt=""
            className="h-full w-full object-cover object-top opacity-50"
          />
        )}
        <div
          className="absolute -left-24 top-0 h-[480px] w-[480px] rounded-full opacity-25 mix-blend-screen blur-[130px]"
          style={{ background: palette.accent1 }}
        />
        <div
          className="absolute -right-24 bottom-0 h-[480px] w-[480px] rounded-full opacity-20 mix-blend-screen blur-[130px]"
          style={{ background: palette.accent2 }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/70 to-[#060609]" />
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
        {/* Profile Header Card */}
        <section className="glass-panel rounded-3xl p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-4">
              <div className="font-syne flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-2xl font-extrabold uppercase text-zinc-950 shadow-xl sm:h-20 sm:w-20">
                {username.slice(0, 2)}
              </div>
              <div>
                <p className="font-mono-slate text-[11px] uppercase tracking-widest text-amber-300">
                  CutScene Critic &amp; Director
                </p>
                <h1 className="font-display title-glow text-3xl font-bold italic text-white sm:text-5xl">
                  @{username}
                </h1>
                <p className="mt-1 text-xs text-zinc-400">{user.email}</p>
              </div>
            </div>

            {/* Stats Strip */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <button
                onClick={() => updateView("rated", "movie")}
                className="rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-center transition hover:border-amber-400/50"
              >
                <p className="font-syne text-xl font-extrabold text-amber-300">
                  {ratedMovies.length}
                </p>
                <p className="font-mono-slate text-[10px] uppercase text-zinc-400">
                  Movies Rated
                </p>
              </button>
              <button
                onClick={() => updateView("rated", "tv")}
                className="rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-center transition hover:border-sky-400/50"
              >
                <p className="font-syne text-xl font-extrabold text-sky-300">
                  {ratedSeries.length}
                </p>
                <p className="font-mono-slate text-[10px] uppercase text-zinc-400">
                  Series Rated
                </p>
              </button>
              <button
                onClick={() => updateView("watchlist", "all")}
                className="rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-center transition hover:border-emerald-400/50"
              >
                <p className="font-syne text-xl font-extrabold text-emerald-300">
                  {watchlist.length}
                </p>
                <p className="font-mono-slate text-[10px] uppercase text-zinc-400">
                  Watchlist
                </p>
              </button>
              <button
                onClick={() => updateView("reels", "all")}
                className="rounded-2xl border border-white/10 bg-black/40 px-4 py-3 text-center transition hover:border-rose-400/50"
              >
                <p className="font-syne text-xl font-extrabold text-rose-300">
                  {myReels.length}
                </p>
                <p className="font-mono-slate text-[10px] uppercase text-zinc-400">
                  Reels
                </p>
              </button>
            </div>
          </div>

          {/* Primary Tabs + Movies/Series Filter */}
          <div className="mt-6 flex flex-col justify-between gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => updateView("rated")}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                  activeTab === "rated"
                    ? "bg-white text-zinc-950"
                    : "border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/15"
                }`}
              >
                <Star className="h-4 w-4" />
                Rated ({ratedItems.length})
              </button>
              <button
                onClick={() => updateView("watchlist")}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                  activeTab === "watchlist"
                    ? "bg-white text-zinc-950"
                    : "border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/15"
                }`}
              >
                <Bookmark className="h-4 w-4" />
                Watchlist ({watchlist.length})
              </button>
              <button
                onClick={() => updateView("reels")}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                  activeTab === "reels"
                    ? "bg-white text-zinc-950"
                    : "border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/15"
                }`}
              >
                <Clapperboard className="h-4 w-4" />
                Uploaded Reels ({myReels.length})
              </button>
            </div>

            {/* All / Movies / Series Filter */}
            <div className="inline-flex w-fit items-center gap-1 rounded-full border border-white/15 bg-black/45 p-1">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "movie", label: "Movies" },
                  { id: "tv", label: "Series" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => updateView(activeTab, opt.id)}
                  className={`font-syne rounded-full px-3.5 py-1 text-xs font-bold transition ${
                    mediaFilter === opt.id
                      ? "bg-amber-400 text-zinc-950"
                      : "text-zinc-300 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Tab Content (Split into Movies & Series Sections) */}
        {loading ? (
          <div className="flex justify-center py-20 text-zinc-400">
            <Loader2 className="h-7 w-7 animate-spin" />
          </div>
        ) : (
          <section className="mt-8 space-y-10">
            {/* TAB 1: RATED */}
            {activeTab === "rated" && (
              <>
                {(mediaFilter === "all" || mediaFilter === "movie") && (
                  <div>
                    <div className="mb-4 flex items-center gap-2.5">
                      <Film className="h-5 w-5 text-amber-400" />
                      <h2 className="font-display hero-text-shadow text-2xl font-bold italic text-white">
                        Rated Movies ({ratedMovies.length})
                      </h2>
                    </div>
                    {ratedMovies.length === 0 ? (
                      <div className="glass-panel rounded-2xl p-8 text-center text-sm text-zinc-400">
                        No rated movies yet.{" "}
                        <Link href="/?type=movie" className="text-amber-300 hover:underline">
                          Explore movies →
                        </Link>
                      </div>
                    ) : (
                      renderRatedGrid(ratedMovies)
                    )}
                  </div>
                )}

                {(mediaFilter === "all" || mediaFilter === "tv") && (
                  <div>
                    <div className="mb-4 flex items-center gap-2.5">
                      <Tv className="h-5 w-5 text-sky-400" />
                      <h2 className="font-display hero-text-shadow text-2xl font-bold italic text-white">
                        Rated Series ({ratedSeries.length})
                      </h2>
                    </div>
                    {ratedSeries.length === 0 ? (
                      <div className="glass-panel rounded-2xl p-8 text-center text-sm text-zinc-400">
                        No rated series yet.{" "}
                        <Link href="/?type=tv" className="text-sky-300 hover:underline">
                          Explore web series →
                        </Link>
                      </div>
                    ) : (
                      renderRatedGrid(ratedSeries)
                    )}
                  </div>
                )}
              </>
            )}

            {/* TAB 2: WATCHLIST */}
            {activeTab === "watchlist" && (
              <>
                {(mediaFilter === "all" || mediaFilter === "movie") && (
                  <div>
                    <div className="mb-4 flex items-center gap-2.5">
                      <Film className="h-5 w-5 text-emerald-400" />
                      <h2 className="font-display hero-text-shadow text-2xl font-bold italic text-white">
                        Movie Watchlist ({movieWatchlist.length})
                      </h2>
                    </div>
                    {movieWatchlist.length === 0 ? (
                      <div className="glass-panel rounded-2xl p-8 text-center text-sm text-zinc-400">
                        No movies saved yet.{" "}
                        <Link href="/?type=movie" className="text-amber-300 hover:underline">
                          Browse movies →
                        </Link>
                      </div>
                    ) : (
                      renderWatchlistGrid(movieWatchlist)
                    )}
                  </div>
                )}

                {(mediaFilter === "all" || mediaFilter === "tv") && (
                  <div>
                    <div className="mb-4 flex items-center gap-2.5">
                      <Tv className="h-5 w-5 text-teal-400" />
                      <h2 className="font-display hero-text-shadow text-2xl font-bold italic text-white">
                        Series Watchlist ({seriesWatchlist.length})
                      </h2>
                    </div>
                    {seriesWatchlist.length === 0 ? (
                      <div className="glass-panel rounded-2xl p-8 text-center text-sm text-zinc-400">
                        No series saved yet.{" "}
                        <Link href="/?type=tv" className="text-sky-300 hover:underline">
                          Browse web series →
                        </Link>
                      </div>
                    ) : (
                      renderWatchlistGrid(seriesWatchlist)
                    )}
                  </div>
                )}
              </>
            )}

            {/* TAB 3: UPLOADED REELS */}
            {activeTab === "reels" &&
              (myReels.length === 0 ? (
                <div className="glass-panel rounded-2xl p-12 text-center">
                  <Clapperboard className="mx-auto h-9 w-9 text-sky-400" />
                  <p className="font-display mt-3 text-2xl italic text-white">
                    No uploaded scenes yet
                  </p>
                  <p className="mt-1 text-sm text-zinc-400">
                    Share your own alternate ending, climax recut, or BGM swap.
                  </p>
                  <button
                    onClick={() =>
                      window.dispatchEvent(new CustomEvent("cutscene:open-post-scene"))
                    }
                    className="font-syne mt-5 inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-5 py-2 text-xs font-bold text-zinc-950 hover:brightness-110"
                  >
                    <Plus className="h-4 w-4" />
                    Post Your First Scene
                  </button>
                </div>
              ) : (
                <>
                  {(mediaFilter === "all" || mediaFilter === "movie") && movieReels.length > 0 && (
                    <div>
                      <div className="mb-4 flex items-center gap-2.5">
                        <Film className="h-5 w-5 text-amber-400" />
                        <h2 className="font-display hero-text-shadow text-2xl font-bold italic text-white">
                          Movie Scenes ({movieReels.length})
                        </h2>
                      </div>
                      {renderReelsGrid(movieReels)}
                    </div>
                  )}

                  {(mediaFilter === "all" || mediaFilter === "tv") && seriesReels.length > 0 && (
                    <div>
                      <div className="mb-4 flex items-center gap-2.5">
                        <Tv className="h-5 w-5 text-sky-400" />
                        <h2 className="font-display hero-text-shadow text-2xl font-bold italic text-white">
                          Series Scenes ({seriesReels.length})
                        </h2>
                      </div>
                      {renderReelsGrid(seriesReels)}
                    </div>
                  )}
                </>
              ))}
          </section>
        )}
      </div>
    </div>
  );
}
