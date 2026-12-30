"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  Clapperboard,
  Eye,
  EyeOff,
  Flame,
  Gauge,
  Globe,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  Play,
  Plus,
  Send,
  Smile,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  CINEMA_STICKERS,
  CRAFT_CATEGORIES,
  TIER_COLORS,
  getMoviePalette,
} from "@/lib/constants";
import {
  TMDB_IMG,
  type MediaScreenshot,
  type TmdbCastMember,
  type TmdbCrewMember,
  type TmdbMovie,
  type TmdbReview,
  type WatchProvidersBundle,
} from "@/lib/tmdb";
import { computeBlendedVerdict, ORDERED_VERDICTS } from "@/lib/verdictBlend";
import CastCrewSection from "./CastCrewSection";
import ScreenshotGallery from "./ScreenshotGallery";
import ShareVerdictCard from "./ShareVerdictCard";
import TmdbReviewsSection from "./TmdbReviewsSection";
import WhereToWatch from "./WhereToWatch";
import type { User } from "@supabase/supabase-js";

interface MovieWithCredits extends TmdbMovie {
  created_by?: { id: number; name: string; profile_path?: string | null }[];
  credits?: {
    cast: TmdbCastMember[];
    crew: TmdbCrewMember[];
  };
  reviews?: TmdbReview[];
  trailerKey?: string | null;
}

interface CommentRow {
  id: string;
  movie_id: number;
  media_type?: string;
  category: string;
  user_id: string;
  author_name: string;
  body: string;
  gif_url: string | null;
  sticker: string | null;
  is_spoiler: boolean;
  likes_count: number;
  created_at: string;
}

interface SceneRow {
  id: string;
  movie_id: number;
  media_type?: string;
  creator_name: string;
  title: string;
  scene_tag: string;
  caption: string;
  youtube_id: string;
  likes_count: number;
  created_at: string;
}

interface GiphyItem {
  id: string;
  images: { fixed_height_small: { url: string }; fixed_height: { url: string } };
}

/* ─── SVG DONUT / PIE CHART FOR OVERALL VERDICT ─── */
function VerdictPieChart({
  counts,
  total,
  winner,
  subtitle,
}: {
  counts: Record<string, number>;
  total: number;
  winner: { id: string; label: string; color: string; pct: number } | null;
  subtitle: string;
}) {
  const size = 188;
  const stroke = 20;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;

  const activeTiers = ORDERED_VERDICTS.filter((t) => (counts[t.id] || 0) > 0);
  const gap = activeTiers.length > 1 ? 3 : 0;

  let cumulative = 0;

  return (
    <div className="relative flex h-[188px] w-[188px] shrink-0 items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth={stroke}
        />

        {total > 0 &&
          activeTiers.map((tier) => {
            const fraction = (counts[tier.id] || 0) / total;
            const segLen = Math.max(0, fraction * circ - gap);
            const offset = -cumulative * circ;
            cumulative += fraction;

            return (
              <circle
                key={tier.id}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={tier.color}
                strokeWidth={stroke}
                strokeDasharray={`${segLen} ${circ}`}
                strokeDashoffset={offset}
                strokeLinecap="butt"
                className="transition-all duration-700"
              />
            );
          })}
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
        {winner ? (
          <>
            <span
              className="font-mono-slate text-3xl font-bold leading-none"
              style={{ color: winner.color }}
            >
              {winner.pct}%
            </span>
            <span className="font-display mt-1 line-clamp-1 text-xs font-bold uppercase tracking-wider text-white">
              {winner.label}
            </span>
            <span className="font-mono-slate mt-0.5 text-[10px] text-zinc-400">
              {subtitle}
            </span>
          </>
        ) : (
          <>
            <span className="font-mono-slate text-2xl font-bold text-zinc-500">--%</span>
            <span className="mt-1 text-[11px] font-semibold text-zinc-400">
              No votes yet
            </span>
          </>
        )}
      </div>
    </div>
  );
}

/* ─── SVG SEMI-CIRCULAR METER GAUGE FOR EACH DEPARTMENT ─── */
function CraftArcMeter({
  pct,
  color,
  hasVotes,
}: {
  pct: number;
  color: string;
  hasVotes: boolean;
}) {
  const radius = 64;
  const arcLen = Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, pct));
  const dashOffset = arcLen * (1 - (hasVotes ? clamped : 0) / 100);

  return (
    <div className="relative mx-auto flex w-full max-w-[172px] flex-col items-center">
      <svg viewBox="0 0 160 92" className="w-full overflow-visible">
        <path
          d="M 16 78 A 64 64 0 0 1 144 78"
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M 16 78 A 64 64 0 0 1 144 78"
          fill="none"
          stroke={hasVotes ? color : "rgba(255,255,255,0.15)"}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={arcLen}
          strokeDashoffset={dashOffset}
          style={{
            transition: "stroke-dashoffset 0.7s ease-out, stroke 0.35s ease",
            filter: hasVotes ? `drop-shadow(0 0 8px ${color}66)` : undefined,
          }}
        />
      </svg>

      <div className="-mt-11 flex flex-col items-center">
        <span
          className="font-mono-slate text-2xl font-bold leading-none"
          style={{ color: hasVotes ? color : "#71717a" }}
        >
          {hasVotes ? `${clamped}%` : "--"}
        </span>
      </div>
    </div>
  );
}

/* ─── CIRCULAR RING METER FOR OVERALL CRAFT INDEX ─── */
function OverallCraftRing({
  pct,
  ratedCount,
  color,
}: {
  pct: number;
  ratedCount: number;
  color: string;
}) {
  const size = 112;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const hasScore = ratedCount > 0;
  const offset = circ * (1 - (hasScore ? pct : 0) / 100);

  return (
    <div className="relative mx-auto flex h-[112px] w-[112px] items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={hasScore ? color : "rgba(255,255,255,0.15)"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{
            transition: "stroke-dashoffset 0.7s ease-out",
            filter: hasScore ? `drop-shadow(0 0 8px ${color}66)` : undefined,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="font-mono-slate text-2xl font-bold leading-none"
          style={{ color: hasScore ? color : "#71717a" }}
        >
          {hasScore ? `${pct}%` : "--"}
        </span>
        <span className="mt-1 text-[10px] font-semibold text-zinc-400">
          {ratedCount}/7 rated
        </span>
      </div>
    </div>
  );
}

export default function MovieDetailClient({
  movie,
  watchProviders,
  screenshots,
}: {
  movie: MovieWithCredits;
  watchProviders?: WatchProvidersBundle;
  screenshots?: MediaScreenshot[];
}) {
  const supabase = createClient();
  const palette = getMoviePalette(movie.id);
  const mediaType = movie.media_type || "movie";
  const tabsRef = useRef<HTMLDivElement>(null);

  const [user, setUser] = useState<User | null>(null);
  const [verdictVotes, setVerdictVotes] = useState<{ user_id: string; tier: string }[]>([]);
  const [craftVotes, setCraftVotes] = useState<
    { user_id: string; category: string; tier: number }[]
  >([]);
  const [comments, setComments] = useState<CommentRow[]>([]);
  const [likedCommentIds, setLikedCommentIds] = useState<Set<string>>(new Set());
  const [scenes, setScenes] = useState<SceneRow[]>([]);
  const [likedSceneIds, setLikedSceneIds] = useState<Set<string>>(new Set());
  const [inWatchlist, setInWatchlist] = useState(false);
  const [watchlistBusy, setWatchlistBusy] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);

  // Page Navigation Tabs
  const [activeTab, setActiveTab] = useState<
    "scorecard" | "cast" | "discussions" | "scenes"
  >("scorecard");

  // Discussion Room State
  const [activeRoom, setActiveRoom] = useState<string>("general");
  const [sortBy, setSortBy] = useState<"likes" | "newest">("likes");
  const [commentBody, setCommentBody] = useState("");
  const [isSpoiler, setIsSpoiler] = useState(false);
  const [selectedSticker, setSelectedSticker] = useState<string | null>(null);
  const [selectedGif, setSelectedGif] = useState<string | null>(null);
  const [showStickers, setShowStickers] = useState(false);
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [gifQuery, setGifQuery] = useState("");
  const [gifs, setGifs] = useState<GiphyItem[]>([]);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Set<string>>(new Set());
  const [postingComment, setPostingComment] = useState(false);

  const creatorLine =
    mediaType === "tv"
      ? movie.created_by?.map((c) => c.name).slice(0, 2).join(", ")
      : movie.credits?.crew?.find((c) => c.job === "Director")?.name;

  const loadAllData = useCallback(
    async (currentUser: User | null) => {
      const [vRes, cRes, cmRes, scRes] = await Promise.all([
        supabase
          .from("verdict_votes")
          .select("user_id, tier")
          .eq("movie_id", movie.id)
          .eq("media_type", mediaType),
        supabase
          .from("craft_votes")
          .select("user_id, category, tier")
          .eq("movie_id", movie.id)
          .eq("media_type", mediaType),
        supabase
          .from("comments")
          .select("*")
          .eq("movie_id", movie.id)
          .eq("media_type", mediaType)
          .order("likes_count", { ascending: false }),
        supabase
          .from("scenes")
          .select("*")
          .eq("movie_id", movie.id)
          .eq("media_type", mediaType)
          .order("likes_count", { ascending: false }),
      ]);

      setVerdictVotes(vRes.data || []);
      setCraftVotes(cRes.data || []);
      setComments((cmRes.data as CommentRow[]) || []);
      setScenes((scRes.data as SceneRow[]) || []);

      if (currentUser) {
        const [clRes, slRes, wlRes] = await Promise.all([
          supabase
            .from("comment_likes")
            .select("comment_id")
            .eq("user_id", currentUser.id),
          supabase.from("scene_likes").select("scene_id").eq("user_id", currentUser.id),
          supabase
            .from("watchlist")
            .select("id")
            .eq("user_id", currentUser.id)
            .eq("movie_id", movie.id)
            .eq("media_type", mediaType)
            .maybeSingle(),
        ]);
        setLikedCommentIds(new Set((clRes.data || []).map((r) => r.comment_id)));
        setLikedSceneIds(new Set((slRes.data || []).map((r) => r.scene_id)));
        setInWatchlist(Boolean(wlRes.data));
      } else {
        setInWatchlist(false);
      }
    },
    [mediaType, movie.id, supabase]
  );

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      loadAllData(data.user);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      const u = session?.user ?? null;
      setUser(u);
      loadAllData(u);
    });
    const onScenePosted = () => {
      supabase.auth.getUser().then(({ data }) => loadAllData(data.user));
    };
    window.addEventListener("cutscene:scene-posted", onScenePosted);
    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener("cutscene:scene-posted", onScenePosted);
    };
  }, [loadAllData, supabase]);

  // GIPHY Search
  useEffect(() => {
    const apiKey = process.env.NEXT_PUBLIC_GIPHY_API_KEY;
    if (!showGifPicker || !apiKey) return;
    const endpoint = gifQuery.trim()
      ? `https://api.giphy.com/v1/gifs/search?api_key=${apiKey}&q=${encodeURIComponent(
          gifQuery
        )}&limit=12&rating=pg-13`
      : `https://api.giphy.com/v1/gifs/trending?api_key=${apiKey}&limit=12&rating=pg-13`;

    const timer = setTimeout(() => {
      fetch(endpoint)
        .then((r) => r.json())
        .then((d) => setGifs(d.data || []))
        .catch(() => setGifs([]));
    }, 300);
    return () => clearTimeout(timer);
  }, [gifQuery, showGifPicker]);

  function requireAuth(): User | null {
    if (!user) {
      window.dispatchEvent(new CustomEvent("cutscene:open-auth"));
      return null;
    }
    return user;
  }

  function jumpToDiscussion(roomId: string) {
    setActiveRoom(roomId);
    setActiveTab("discussions");
    tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function toggleWatchlist() {
    const u = requireAuth();
    if (!u || watchlistBusy) return;
    setWatchlistBusy(true);

    const next = !inWatchlist;
    setInWatchlist(next);

    if (next) {
      const { error } = await supabase.from("watchlist").upsert(
        {
          user_id: u.id,
          movie_id: movie.id,
          media_type: mediaType,
          movie_title: movie.title,
          movie_poster: movie.poster_path,
          release_year: movie.release_date?.slice(0, 4) || "",
        },
        { onConflict: "user_id,movie_id,media_type" }
      );
      if (error) {
        setInWatchlist(false);
        alert(`Watchlist error: ${error.message}`);
      }
    } else {
      const { error } = await supabase
        .from("watchlist")
        .delete()
        .eq("user_id", u.id)
        .eq("movie_id", movie.id)
        .eq("media_type", mediaType);
      if (error) {
        setInWatchlist(true);
        alert(`Watchlist error: ${error.message}`);
      }
    }
    setWatchlistBusy(false);
  }

  async function handleVerdictVote(tierId: string) {
    const u = requireAuth();
    if (!u) return;

    setVerdictVotes((prev) => [
      ...prev.filter((v) => v.user_id !== u.id),
      { user_id: u.id, tier: tierId },
    ]);

    const { error } = await supabase.from("verdict_votes").upsert(
      { movie_id: movie.id, media_type: mediaType, user_id: u.id, tier: tierId },
      { onConflict: "movie_id,media_type,user_id" }
    );
    if (error) {
      console.error("Verdict vote error:", error);
      alert(`Vote failed: ${error.message}`);
    }
  }

  async function handleCraftVote(category: string, tier: number) {
    const u = requireAuth();
    if (!u) return;

    setCraftVotes((prev) => [
      ...prev.filter((v) => !(v.user_id === u.id && v.category === category)),
      { user_id: u.id, category, tier },
    ]);

    const { error } = await supabase.from("craft_votes").upsert(
      { movie_id: movie.id, media_type: mediaType, user_id: u.id, category, tier },
      { onConflict: "movie_id,media_type,user_id,category" }
    );
    if (error) {
      console.error("Craft vote error:", error);
      alert(`Craft vote failed: ${error.message}`);
    }
  }

  async function handlePostComment(e: React.FormEvent) {
    e.preventDefault();
    const u = requireAuth();
    if (!u) return;
    if (!commentBody.trim() && !selectedGif && !selectedSticker) return;

    setPostingComment(true);
    const authorName = u.user_metadata?.username || u.email?.split("@")[0] || "Critic";

    const { data, error } = await supabase
      .from("comments")
      .insert({
        movie_id: movie.id,
        media_type: mediaType,
        category: activeRoom,
        user_id: u.id,
        author_name: authorName,
        body: commentBody.trim(),
        gif_url: selectedGif,
        sticker: selectedSticker,
        is_spoiler: isSpoiler,
      })
      .select()
      .single();

    if (!error && data) {
      setComments((prev) => [data as CommentRow, ...prev]);
      setCommentBody("");
      setSelectedGif(null);
      setSelectedSticker(null);
      setIsSpoiler(false);
      setShowGifPicker(false);
      setShowStickers(false);
    } else if (error) {
      console.error("Comment error:", error);
      alert(`Comment failed: ${error.message}`);
    }
    setPostingComment(false);
  }

  async function toggleCommentLike(commentId: string) {
    const u = requireAuth();
    if (!u) return;

    const alreadyLiked = likedCommentIds.has(commentId);
    setLikedCommentIds((prev) => {
      const next = new Set(prev);
      if (alreadyLiked) next.delete(commentId);
      else next.add(commentId);
      return next;
    });
    setComments((prev) =>
      prev.map((c) =>
        c.id === commentId
          ? { ...c, likes_count: Math.max(0, c.likes_count + (alreadyLiked ? -1 : 1)) }
          : c
      )
    );

    if (alreadyLiked) {
      await supabase
        .from("comment_likes")
        .delete()
        .eq("comment_id", commentId)
        .eq("user_id", u.id);
    } else {
      await supabase
        .from("comment_likes")
        .insert({ comment_id: commentId, user_id: u.id });
    }
  }

  async function deleteComment(commentId: string) {
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    await supabase.from("comments").delete().eq("id", commentId);
  }

  async function toggleSceneLike(sceneId: string) {
    const u = requireAuth();
    if (!u) return;

    const alreadyLiked = likedSceneIds.has(sceneId);
    setLikedSceneIds((prev) => {
      const next = new Set(prev);
      if (alreadyLiked) next.delete(sceneId);
      else next.add(sceneId);
      return next;
    });
    setScenes((prev) =>
      prev.map((s) =>
        s.id === sceneId
          ? { ...s, likes_count: Math.max(0, s.likes_count + (alreadyLiked ? -1 : 1)) }
          : s
      )
    );

    if (alreadyLiked) {
      await supabase
        .from("scene_likes")
        .delete()
        .eq("scene_id", sceneId)
        .eq("user_id", u.id);
    } else {
      await supabase.from("scene_likes").insert({ scene_id: sceneId, user_id: u.id });
    }
  }

  // Blended Overall Verdict (Real CutScene Votes + TMDB Global Baseline in memory)
  const myVerdict = verdictVotes.find((v) => v.user_id === user?.id)?.tier;
  const verdictStats = useMemo(
    () => computeBlendedVerdict(verdictVotes, movie.vote_average, movie.vote_count),
    [verdictVotes, movie.vote_average, movie.vote_count]
  );

  const pieSubtitle =
    verdictStats.realTotal > 0
      ? verdictStats.usedBaseline
        ? `${verdictStats.realTotal} CutScene + Global`
        : `${verdictStats.realTotal} CutScene votes`
      : verdictStats.usedBaseline
      ? "Global baseline"
      : "No votes yet";

  // 7-Department Craft Scorecard (100% Real CutScene User Votes)
  const craftAnalytics = useMemo(() => {
    const byCat = CRAFT_CATEGORIES.map((cat) => {
      const votes = craftVotes.filter((v) => v.category === cat.id);
      const myVote = votes.find((v) => v.user_id === user?.id)?.tier ?? null;
      const commentCount = comments.filter((c) => c.category === cat.id).length;

      if (votes.length === 0) {
        return {
          cat,
          votesCount: 0,
          myVote,
          commentCount,
          pct: 0,
          topTierIdx: null as number | null,
          color: palette.accent1,
        };
      }

      const counts = [0, 0, 0, 0];
      let sum = 0;
      for (const v of votes) {
        counts[v.tier - 1]++;
        sum += v.tier;
      }
      const topTierIdx = counts.indexOf(Math.max(...counts));
      const pct = Math.round((sum / (votes.length * 4)) * 100);
      return {
        cat,
        votesCount: votes.length,
        myVote,
        commentCount,
        pct,
        topTierIdx,
        color: TIER_COLORS[topTierIdx],
      };
    });

    const rated = byCat.filter((c) => c.votesCount > 0);
    const overallPct =
      rated.length > 0
        ? Math.round(rated.reduce((acc, c) => acc + c.pct, 0) / rated.length)
        : 0;
    const overallColor =
      overallPct >= 80
        ? TIER_COLORS[3]
        : overallPct >= 60
        ? TIER_COLORS[2]
        : overallPct >= 40
        ? TIER_COLORS[1]
        : TIER_COLORS[0];

    return { byCat, overallPct, ratedCount: rated.length, overallColor };
  }, [comments, craftVotes, palette.accent1, user?.id]);

  // Filtered & Sorted Comments for Active Room
  const roomComments = useMemo(() => {
    const list = comments.filter((c) => c.category === activeRoom);
    if (sortBy === "likes") {
      return [...list].sort(
        (a, b) =>
          b.likes_count - a.likes_count ||
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }
    return [...list].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }, [comments, activeRoom, sortBy]);

  const posterBg = movie.backdrop_path
    ? `${TMDB_IMG}/original${movie.backdrop_path}`
    : movie.poster_path
    ? `${TMDB_IMG}/original${movie.poster_path}`
    : null;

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
      {/* Full-Bleed Crisp Backdrop / Poster Background */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#060609]">
        {posterBg && (
          <img
            src={posterBg}
            alt=""
            className="h-full w-full object-cover object-[center_20%] opacity-65"
          />
        )}
        <div
          className="absolute left-0 top-0 h-[520px] w-[520px] rounded-full opacity-20 mix-blend-screen blur-[130px]"
          style={{ background: palette.accent1 }}
        />
        <div
          className="absolute bottom-0 right-0 h-[520px] w-[520px] rounded-full opacity-20 mix-blend-screen blur-[130px]"
          style={{ background: palette.accent2 }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/65 to-[#060609]" />
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/55 px-4 py-1.5 text-xs font-semibold text-zinc-200 backdrop-blur-md transition hover:bg-white/15"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Explore
          </Link>

          <button
            onClick={toggleWatchlist}
            disabled={watchlistBusy}
            className={`font-syne inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold backdrop-blur-md transition ${
              inWatchlist
                ? "border border-emerald-400/60 bg-emerald-500/25 text-emerald-200 hover:bg-emerald-500/35"
                : "border border-white/20 bg-black/60 text-white hover:border-amber-400 hover:bg-amber-400 hover:text-zinc-950"
            }`}
          >
            {inWatchlist ? (
              <>
                <BookmarkCheck className="h-4 w-4" />
                In Watchlist
              </>
            ) : (
              <>
                <Bookmark className="h-4 w-4" />
                Add to Watchlist
              </>
            )}
          </button>
        </div>

        {/* HERO: Poster + Info (Left) | Blended Verdict Pie Chart (Right) */}
        <section className="mt-6 grid items-stretch gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          {/* Left: Title Identity */}
          <div className="glass-panel flex flex-col gap-6 rounded-3xl p-6 sm:flex-row">
            <div className="mx-auto w-44 shrink-0 sm:mx-0 sm:w-48">
              <div className="overflow-hidden rounded-2xl border border-white/20 shadow-2xl">
                {movie.poster_path && (
                  <img
                    src={`${TMDB_IMG}/w500${movie.poster_path}`}
                    alt={movie.title}
                    className="aspect-[2/3] w-full object-cover"
                  />
                )}
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {mediaType === "tv" && (
                    <span className="font-mono-slate rounded-full border border-sky-400/50 bg-sky-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-sky-200">
                      Series
                    </span>
                  )}
                  {movie.genres?.slice(0, 3).map((g) => (
                    <Link
                      key={g.id}
                      href={`/?genre=${g.id}`}
                      className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-100 hover:bg-white/20"
                    >
                      {g.name}
                    </Link>
                  ))}
                </div>

                <h1 className="font-display title-glow hero-text-shadow mt-3 text-3xl font-extrabold leading-tight text-white sm:text-5xl">
                  {movie.title}
                </h1>

                <p className="font-mono-slate mt-2 text-xs text-zinc-300">
                  {movie.release_date?.slice(0, 4)}
                  {mediaType === "tv" && movie.number_of_seasons
                    ? ` · ${movie.number_of_seasons} Season${
                        movie.number_of_seasons > 1 ? "s" : ""
                      }${
                        movie.number_of_episodes ? ` · ${movie.number_of_episodes} Eps` : ""
                      }`
                    : movie.runtime
                    ? ` · ${movie.runtime} min`
                    : ""}
                  {creatorLine
                    ? mediaType === "tv"
                      ? ` · Created by ${creatorLine}`
                      : ` · Dir. ${creatorLine}`
                    : ""}
                </p>

                {movie.tagline && (
                  <p className="mt-3 text-sm font-medium text-amber-300/95">
                    &ldquo;{movie.tagline}&rdquo;
                  </p>
                )}

                <p className="mt-3 text-sm leading-relaxed text-zinc-200/90">
                  {movie.overview}
                </p>
              </div>

              {/* Action Strip: Trailer + Quick Jump to Reviews */}
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-white/10 pt-4">
                {movie.trailerKey && (
                  <button
                    type="button"
                    onClick={() => setTrailerOpen(true)}
                    className="font-syne inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-extrabold text-zinc-950 shadow-lg transition hover:bg-amber-300"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Watch Trailer
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => jumpToDiscussion("general")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-zinc-200 transition hover:border-amber-400/50 hover:bg-white/10 hover:text-amber-200"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-amber-300" />
                  Read {comments.length + (movie.reviews?.length || 0)} Reviews &amp; Takes
                </button>
              </div>
            </div>
          </div>

          {/* Right: Blended CutScene Verdict Pie Chart */}
          <div className="glass-panel flex flex-col justify-between rounded-3xl p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-mono-slate text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  Overall Verdict
                </p>
                <h2 className="font-display mt-0.5 text-xl font-bold text-white">
                  Should You Watch It?
                </h2>
              </div>
              <span className="font-mono-slate rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] text-zinc-300">
                Click tier to vote
              </span>
            </div>

            <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
              <VerdictPieChart
                counts={verdictStats.counts}
                total={verdictStats.total}
                winner={verdictStats.winner}
                subtitle={pieSubtitle}
              />

              {/* Interactive Percentage Legend */}
              <div className="w-full flex-1 space-y-1.5">
                {ORDERED_VERDICTS.map((tier) => {
                  const count = verdictStats.counts[tier.id] || 0;
                  const pct =
                    verdictStats.total > 0
                      ? Math.round((count / verdictStats.total) * 100)
                      : 0;
                  const isMine = myVerdict === tier.id;

                  return (
                    <button
                      key={tier.id}
                      onClick={() => handleVerdictVote(tier.id)}
                      className={`group relative flex w-full items-center justify-between overflow-hidden rounded-xl border px-3 py-2 text-left transition ${
                        isMine
                          ? "border-white/50 bg-white/15"
                          : "border-white/10 bg-black/35 hover:border-white/30 hover:bg-white/10"
                      }`}
                    >
                      <div
                        className="pointer-events-none absolute inset-y-0 left-0 opacity-20 transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: tier.color }}
                      />

                      <div className="relative flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: tier.color }}
                        />
                        <span className="text-xs font-bold text-white">{tier.label}</span>
                        {isMine && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-white px-1.5 py-0.5 text-[9px] font-extrabold text-zinc-950">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                            YOU
                          </span>
                        )}
                      </div>

                      <span
                        className="font-mono-slate relative text-xs font-bold"
                        style={{ color: pct > 0 ? tier.color : "#71717a" }}
                      >
                        {pct}%
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Transparent Baseline Footnote */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px] text-zinc-400">
              <span className="flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-sky-400" />
                {verdictStats.usedBaseline ? (
                  <>
                    Blended with{" "}
                    <strong className="text-zinc-200">
                      {movie.vote_count?.toLocaleString()} TMDB ratings
                    </strong>{" "}
                    ({Math.round((movie.vote_average || 0) * 10)}%)
                  </>
                ) : (
                  <>100% CutScene community verdict</>
                )}
              </span>
              <span className="font-mono-slate text-amber-300/90">
                {verdictStats.realTotal}{" "}
                {verdictStats.realTotal === 1 ? "CutScene vote" : "CutScene votes"}
              </span>
            </div>
          </div>
        </section>

        <div className="mt-5">
          <ShareVerdictCard
            title={movie.title}
            year={movie.release_date?.slice(0, 4)}
            mediaType={mediaType}
            posterPath={movie.poster_path}
            tmdbScore={movie.vote_average}
          />
        </div>

        {watchProviders && (
          <div className="mt-5">
            <WhereToWatch providers={watchProviders} title={movie.title} />
          </div>
        )}

        {screenshots && screenshots.length > 0 && (
          <div className="mt-6">
            <ScreenshotGallery screenshots={screenshots} title={movie.title} />
          </div>
        )}

        {/* SECTION TABS */}
        <div
          ref={tabsRef}
          className="mt-8 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4 scroll-mt-20"
        >
          <div className="glass-panel inline-flex flex-wrap items-center gap-1 rounded-full p-1">
            <button
              onClick={() => setActiveTab("scorecard")}
              className={`font-syne flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                activeTab === "scorecard"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              <Gauge className="h-4 w-4" />
              Department Breakdown
            </button>
            <button
              onClick={() => setActiveTab("cast")}
              className={`font-syne flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                activeTab === "cast"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              <Users className="h-4 w-4" />
              Cast &amp; Crew
            </button>
            <button
              onClick={() => setActiveTab("discussions")}
              className={`font-syne flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                activeTab === "discussions"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              Discussions &amp; Reviews ({comments.length + (movie.reviews?.length || 0)})
            </button>
            <button
              onClick={() => setActiveTab("scenes")}
              className={`font-syne flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition sm:text-sm ${
                activeTab === "scenes"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              <Clapperboard className="h-4 w-4" />
              Reimagined Scenes ({scenes.length})
            </button>
          </div>
        </div>

        {/* TAB 1: DEPARTMENT BREAKDOWN (7 CRAFT METERS + DISCUSSION ROOM CALLOUT) */}
        {activeTab === "scorecard" && (
          <div className="mt-7 space-y-10">
            {/* Call-to-Action Banner + Visible Discussion Room Quick-Jump Strip */}
            <div className="glass-panel rounded-3xl border-amber-400/20 p-5 sm:p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <p className="font-mono-slate flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    Community Craft Scorecard · 100% Real Viewer Votes
                  </p>
                  <h2 className="font-display mt-1 text-xl font-bold text-white sm:text-2xl">
                    Watched {movie.title}? Rate each department to help others decide.
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-300 sm:text-sm">
                    Tap a rating on any card below so future viewers know what actually
                    stands out — from Writing and Acting to BGM and Plot Holes. Every
                    department also has its own dedicated{" "}
                    <strong className="text-white">Discussion Room</strong> to debate
                    specifics, drop stickers, or react with GIFs.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => jumpToDiscussion("general")}
                  className="font-syne inline-flex w-fit shrink-0 items-center gap-2 rounded-full bg-amber-400 px-4 py-2.5 text-xs font-extrabold text-zinc-950 transition hover:brightness-110"
                >
                  <MessageSquare className="h-4 w-4" />
                  Open Discussion Rooms
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Visible Direct Links to All 8 Discussion Rooms */}
              <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-4">
                <span className="font-mono-slate mr-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Live Rooms:
                </span>
                <button
                  type="button"
                  onClick={() => jumpToDiscussion("general")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3 py-1 text-xs font-semibold text-zinc-200 transition hover:border-amber-400/60 hover:bg-white/10 hover:text-amber-200"
                >
                  <MessageSquare className="h-3 w-3 text-amber-300" />
                  General ({comments.filter((c) => c.category === "general").length})
                </button>
                {craftAnalytics.byCat.map(({ cat, commentCount }) => (
                  <button
                    key={`pill-${cat.id}`}
                    type="button"
                    onClick={() => jumpToDiscussion(cat.id)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3 py-1 text-xs font-semibold text-zinc-200 transition hover:border-amber-400/60 hover:bg-white/10 hover:text-amber-200"
                  >
                    <MessageSquare className="h-3 w-3 text-sky-400" />
                    {cat.label} ({commentCount})
                  </button>
                ))}
              </div>
            </div>

            {/* 8-Card Bento Grid (Overall Craft Index Ring + 7 Direct-Rate Department Gauges) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {/* Card 0: Overall Craft Index Ring */}
              <div className="glass-panel flex flex-col justify-between rounded-3xl border-amber-400/25 p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono-slate text-[10px] font-bold uppercase tracking-widest text-amber-300">
                    Craft Index
                  </span>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                    Overall
                  </span>
                </div>

                <div className="my-4">
                  <OverallCraftRing
                    pct={craftAnalytics.overallPct}
                    ratedCount={craftAnalytics.ratedCount}
                    color={craftAnalytics.overallColor}
                  />
                </div>

                <div className="text-center">
                  <p className="font-display text-sm font-bold text-white">
                    Combined Craft Score
                  </p>
                  <p className="mt-1 text-xs text-zinc-400">
                    {craftAnalytics.ratedCount > 0
                      ? "Weighted average of all rated departments"
                      : "Rate any department to start the craft meter"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => jumpToDiscussion("general")}
                  className="mt-4 flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-amber-400/50 hover:bg-white/10 hover:text-amber-200"
                >
                  <span className="flex items-center gap-1.5">
                    <MessageSquare className="h-3.5 w-3.5 text-amber-300" />
                    General Debate
                  </span>
                  <span className="font-mono-slate text-[11px] text-zinc-400">
                    {comments.filter((c) => c.category === "general").length} →
                  </span>
                </button>
              </div>

              {/* Cards 1–7: Semi-Circular Arc Meters + 1-Click Ratings + Clear Discuss Button */}
              {craftAnalytics.byCat.map(
                ({ cat, votesCount, myVote, commentCount, pct, topTierIdx, color }) => (
                  <div
                    key={cat.id}
                    className="glass-panel flex flex-col justify-between rounded-3xl p-5 transition hover:border-white/25"
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-base font-bold leading-tight text-white">
                        {cat.label}
                      </h3>
                      <span className="font-mono-slate text-[10px] text-zinc-400">
                        {votesCount} {votesCount === 1 ? "vote" : "votes"}
                      </span>
                    </div>

                    {/* Semi-Circular Gauge Meter */}
                    <div className="my-2.5">
                      <CraftArcMeter
                        pct={pct}
                        color={color}
                        hasVotes={votesCount > 0}
                      />
                      <div className="mt-1.5 text-center">
                        <span
                          className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                          style={
                            topTierIdx !== null
                              ? {
                                  color,
                                  backgroundColor: `${color}1f`,
                                }
                              : {
                                  color: "#a1a1aa",
                                  backgroundColor: "rgba(255,255,255,0.06)",
                                }
                          }
                        >
                          {topTierIdx !== null ? cat.tiers[topTierIdx] : "Be first to rate"}
                        </span>
                      </div>
                    </div>

                    {/* Direct 1-Click 4-Tier Rating Buttons */}
                    <div className="mt-1 grid grid-cols-2 gap-1.5 border-t border-white/10 pt-3">
                      {cat.tiers.map((tierLabel, idx) => {
                        const tierVal = idx + 1;
                        const isPicked = myVote === tierVal;
                        return (
                          <button
                            key={tierLabel}
                            onClick={() => handleCraftVote(cat.id, tierVal)}
                            className={`flex items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-bold transition ${
                              isPicked
                                ? "text-zinc-950 shadow-md"
                                : "border border-white/10 bg-white/[0.04] text-zinc-300 hover:border-white/25 hover:bg-white/12 hover:text-white"
                            }`}
                            style={
                              isPicked ? { backgroundColor: TIER_COLORS[idx] } : undefined
                            }
                          >
                            {isPicked && <Check className="h-3 w-3 shrink-0 stroke-[3]" />}
                            <span className="truncate">{tierLabel}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Prominent Per-Category Discussion Room Button */}
                    <button
                      type="button"
                      onClick={() => jumpToDiscussion(cat.id)}
                      className="mt-3 flex w-full items-center justify-between rounded-xl border border-white/10 bg-black/45 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-amber-400/50 hover:bg-white/10 hover:text-amber-200"
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                        <span className="truncate">Discuss {cat.label}</span>
                      </span>
                      <span className="font-mono-slate shrink-0 pl-2 text-[11px] text-zinc-400">
                        {commentCount} {commentCount === 1 ? "take" : "takes"} →
                      </span>
                    </button>
                  </div>
                )
              )}
            </div>

            {/* Cast & Crew Portrait Grids */}
            <CastCrewSection
              mediaType={mediaType}
              createdBy={movie.created_by}
              cast={movie.credits?.cast || []}
              crew={movie.credits?.crew || []}
            />
          </div>
        )}

        {/* TAB 2: DEDICATED CAST & CREW TAB */}
        {activeTab === "cast" && (
          <div className="mt-7">
            <CastCrewSection
              mediaType={mediaType}
              createdBy={movie.created_by}
              cast={movie.credits?.cast || []}
              crew={movie.credits?.crew || []}
            />
          </div>
        )}

        {/* TAB 3: CUTSCENE DISCUSSION ROOMS + GLOBAL TMDB REVIEWS */}
        {activeTab === "discussions" && (
          <div className="mt-7 space-y-8">
            <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
              {/* Left Room Selector */}
              <aside className="glass-panel h-fit rounded-3xl p-4">
                <p className="font-mono-slate px-2 pb-2 text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  Choose Room
                </p>
                <div className="flex gap-1.5 overflow-x-auto lg:flex-col">
                  <button
                    onClick={() => setActiveRoom("general")}
                    className={`flex shrink-0 items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition ${
                      activeRoom === "general"
                        ? "bg-amber-400 text-zinc-950"
                        : "text-zinc-300 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <span>General Debate</span>
                    <span className="font-mono-slate ml-2 opacity-75">
                      {comments.filter((c) => c.category === "general").length}
                    </span>
                  </button>
                  {CRAFT_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setActiveRoom(c.id)}
                      className={`flex shrink-0 items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition ${
                        activeRoom === c.id
                          ? "bg-amber-400 text-zinc-950"
                          : "text-zinc-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <span>{c.label}</span>
                      <span className="font-mono-slate ml-2 opacity-75">
                        {comments.filter((cm) => cm.category === c.id).length}
                      </span>
                    </button>
                  ))}
                </div>
              </aside>

              {/* Right Active Room Feed + Composer */}
              <div className="glass-panel rounded-3xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <p className="font-mono-slate text-[10px] uppercase tracking-widest text-amber-300">
                      Active Discussion Room
                    </p>
                    <h2 className="font-display text-2xl font-bold text-white">
                      {activeRoom === "general"
                        ? "General Debate"
                        : CRAFT_CATEGORIES.find((c) => c.id === activeRoom)?.label}
                    </h2>
                  </div>

                  <div className="flex rounded-full border border-white/10 bg-black/40 p-0.5 text-xs">
                    <button
                      onClick={() => setSortBy("likes")}
                      className={`flex items-center gap-1 rounded-full px-3 py-1 font-semibold ${
                        sortBy === "likes" ? "bg-white text-zinc-950" : "text-zinc-400"
                      }`}
                    >
                      <Flame className="h-3.5 w-3.5" /> Top
                    </button>
                    <button
                      onClick={() => setSortBy("newest")}
                      className={`rounded-full px-3 py-1 font-semibold ${
                        sortBy === "newest" ? "bg-white text-zinc-950" : "text-zinc-400"
                      }`}
                    >
                      New
                    </button>
                  </div>
                </div>

                {/* Composer */}
                <form onSubmit={handlePostComment} className="mt-5">
                  {(selectedSticker || selectedGif) && (
                    <div className="mb-2 flex items-center gap-2">
                      {selectedSticker && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-2.5 py-1 text-xs font-bold text-amber-300">
                          {selectedSticker}
                          <button type="button" onClick={() => setSelectedSticker(null)}>
                            ×
                          </button>
                        </span>
                      )}
                      {selectedGif && (
                        <div className="relative">
                          <img src={selectedGif} alt="" className="h-14 rounded-lg" />
                          <button
                            type="button"
                            onClick={() => setSelectedGif(null)}
                            className="absolute -right-1 -top-1 rounded-full bg-black px-1 text-[10px] text-white"
                          >
                            ×
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <textarea
                    rows={2}
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder={`Drop your take on ${
                      activeRoom === "general" ? movie.title : activeRoom
                    }...`}
                    className="w-full rounded-2xl border border-white/15 bg-black/50 p-3.5 text-sm text-white outline-none focus:border-amber-400"
                  />

                  {showStickers && (
                    <div className="mt-2 flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-black/75 p-3">
                      {CINEMA_STICKERS.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            setSelectedSticker(st);
                            setShowStickers(false);
                          }}
                          className="font-syne rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-400 hover:text-zinc-950"
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}

                  {showGifPicker && (
                    <div className="mt-2 rounded-2xl border border-white/10 bg-black/80 p-3">
                      {!process.env.NEXT_PUBLIC_GIPHY_API_KEY ? (
                        <p className="text-xs text-zinc-400">
                          Add <code>NEXT_PUBLIC_GIPHY_API_KEY</code> in{" "}
                          <code>.env.local</code> to enable live GIF search.
                        </p>
                      ) : (
                        <>
                          <input
                            type="text"
                            value={gifQuery}
                            onChange={(e) => setGifQuery(e.target.value)}
                            placeholder="Search GIPHY (e.g. mind blown, cinema, applause)..."
                            className="mb-2 w-full rounded-lg border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-white outline-none"
                          />
                          <div className="grid max-h-44 grid-cols-3 gap-1.5 overflow-y-auto sm:grid-cols-4">
                            {gifs.map((g) => (
                              <button
                                key={g.id}
                                type="button"
                                onClick={() => {
                                  setSelectedGif(g.images.fixed_height.url);
                                  setShowGifPicker(false);
                                }}
                                className="overflow-hidden rounded-lg hover:ring-2 hover:ring-amber-400"
                              >
                                <img
                                  src={g.images.fixed_height_small.url}
                                  alt=""
                                  className="h-20 w-full object-cover"
                                />
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  <div className="mt-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setShowStickers((v) => !v);
                          setShowGifPicker(false);
                        }}
                        className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-300 hover:bg-white/15 hover:text-amber-300"
                        title="Cinema Stickers"
                      >
                        <Smile className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowGifPicker((v) => !v);
                          setShowStickers(false);
                        }}
                        className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-300 hover:bg-white/15 hover:text-sky-300"
                        title="Add GIF"
                      >
                        <ImageIcon className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsSpoiler((v) => !v)}
                        className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                          isSpoiler
                            ? "border-rose-400/60 bg-rose-500/20 text-rose-200"
                            : "border-white/10 bg-white/5 text-zinc-300 hover:text-white"
                        }`}
                      >
                        {isSpoiler ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                        Spoiler
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={postingComment}
                      className="font-syne flex items-center gap-1.5 rounded-full bg-amber-400 px-5 py-2 text-xs font-bold text-zinc-950 transition hover:brightness-110 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Post Take
                    </button>
                  </div>
                </form>

                {/* Comments Feed */}
                <div className="mt-6 space-y-3">
                  {roomComments.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-white/15 py-12 text-center text-sm text-zinc-400">
                      No takes in this room yet. Drop the first hot take, sticker, or GIF!
                    </p>
                  ) : (
                    roomComments.map((c) => {
                      const liked = likedCommentIds.has(c.id);
                      const blurred = c.is_spoiler && !revealedSpoilers.has(c.id);
                      return (
                        <div
                          key={c.id}
                          className="rounded-2xl border border-white/10 bg-black/45 p-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-amber-200">
                              @{c.author_name}
                            </span>
                            <div className="flex items-center gap-2">
                              {c.is_spoiler && (
                                <span className="font-mono-slate rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                                  SPOILER
                                </span>
                              )}
                              {user?.id === c.user_id && (
                                <button
                                  onClick={() => deleteComment(c.id)}
                                  className="text-zinc-500 hover:text-rose-400"
                                  title="Delete"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div
                            onClick={() => {
                              if (blurred) {
                                setRevealedSpoilers((prev) => new Set(prev).add(c.id));
                              }
                            }}
                            className={`mt-2 ${blurred ? "cursor-pointer select-none blur-sm" : ""}`}
                          >
                            {c.sticker && (
                              <span className="font-syne mb-1.5 inline-block rounded-lg bg-gradient-to-r from-amber-400 to-rose-400 px-2.5 py-1 text-[11px] font-extrabold text-zinc-950">
                                {c.sticker}
                              </span>
                            )}
                            {c.body && (
                              <p className="text-sm leading-relaxed text-zinc-200">{c.body}</p>
                            )}
                            {c.gif_url && (
                              <img
                                src={c.gif_url}
                                alt="Reaction GIF"
                                className="mt-2 max-h-44 rounded-xl object-cover"
                              />
                            )}
                          </div>

                          {blurred && (
                            <p className="mt-1 text-[11px] text-amber-300">
                              Tap blurred content to reveal spoiler
                            </p>
                          )}

                          <div className="mt-3 flex items-center justify-between">
                            <button
                              onClick={() => toggleCommentLike(c.id)}
                              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                                liked
                                  ? "bg-rose-500/20 text-rose-300"
                                  : "bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white"
                              }`}
                            >
                              <Heart className={`h-3.5 w-3.5 ${liked ? "fill-rose-400" : ""}`} />
                              <span>{c.likes_count}</span>
                            </button>
                            <span className="font-mono-slate text-[11px] text-zinc-500">
                              {new Date(c.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            <TmdbReviewsSection reviews={movie.reviews || []} title={movie.title} />
          </div>
        )}

        {/* TAB 4: FULL-WIDTH REIMAGINED SCENES */}
        {activeTab === "scenes" && (
          <div className="mt-7 glass-panel rounded-3xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono-slate text-[11px] uppercase tracking-widest text-sky-300">
                  How It Should Have Been Done
                </p>
                <h2 className="font-display mt-0.5 text-3xl font-bold text-white">
                  Reimagined Scenes ({scenes.length})
                </h2>
              </div>
              <button
                onClick={() => {
                  if (!user) {
                    window.dispatchEvent(new CustomEvent("cutscene:open-auth"));
                  } else {
                    window.dispatchEvent(
                      new CustomEvent("cutscene:open-post-scene", {
                        detail: {
                          id: movie.id,
                          media_type: mediaType,
                          title: movie.title,
                          poster_path: movie.poster_path,
                          backdrop_path: movie.backdrop_path,
                        },
                      })
                    );
                  }
                }}
                className="font-syne flex items-center gap-1.5 rounded-full bg-white px-5 py-2 text-xs font-bold text-zinc-950 transition hover:bg-amber-300"
              >
                <Plus className="h-4 w-4" />
                Post Fix for This {mediaType === "tv" ? "Series" : "Movie"}
              </button>
            </div>

            {scenes.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-white/15 bg-black/30 p-10 text-center">
                <Sparkles className="mx-auto h-8 w-8 text-amber-400" />
                <p className="mt-2 font-bold text-white">
                  No reimagined scenes yet for {movie.title}
                </p>
                <p className="mt-1 text-xs text-zinc-400">
                  Recut the climax, swap the BGM, or film your own version—paste a YouTube
                  link and show how it should have been done.
                </p>
              </div>
            ) : (
              <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {scenes.map((scene) => {
                  const liked = likedSceneIds.has(scene.id);
                  return (
                    <div
                      key={scene.id}
                      className="overflow-hidden rounded-2xl border border-white/10 bg-black/50"
                    >
                      <div className="aspect-video w-full bg-black">
                        <iframe
                          src={`https://www.youtube.com/embed/${scene.youtube_id}`}
                          title={scene.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="h-full w-full"
                        />
                      </div>
                      <div className="p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-slate rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                            {scene.scene_tag}
                          </span>
                          <button
                            onClick={() => toggleSceneLike(scene.id)}
                            className={`flex items-center gap-1 text-xs font-semibold ${
                              liked ? "text-rose-400" : "text-zinc-400 hover:text-white"
                            }`}
                          >
                            <Heart className={`h-4 w-4 ${liked ? "fill-rose-400" : ""}`} />
                            {scene.likes_count}
                          </button>
                        </div>
                        <h3 className="mt-2 text-sm font-bold text-white">{scene.title}</h3>
                        {scene.caption && (
                          <p className="mt-1 text-xs text-zinc-400">{scene.caption}</p>
                        )}
                        <p className="mt-2 text-[11px] text-zinc-500">
                          by @{scene.creator_name}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TMDB Attribution Footer */}
        <footer className="mt-14 border-t border-white/10 pt-5 text-center text-[11px] text-zinc-500">
          Catalog metadata, cast portraits, audience reviews, and global baseline ratings
          provided by TMDB. CutScene is not endorsed or certified by TMDB.
        </footer>
      </div>

      {/* Official Trailer Lightbox Modal */}
      {trailerOpen && movie.trailerKey && (
        <div
          onClick={() => setTrailerOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel relative w-full max-w-4xl overflow-hidden rounded-3xl shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <p className="font-display text-sm font-bold text-white">
                {movie.title} — Official Trailer
              </p>
              <button
                type="button"
                onClick={() => setTrailerOpen(false)}
                aria-label="Close trailer"
                className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${movie.trailerKey}?autoplay=1&rel=0`}
                title={`${movie.title} Trailer`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
