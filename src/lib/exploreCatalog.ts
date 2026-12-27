import { createClient } from "@supabase/supabase-js";
import {
  getExploreMedia,
  getMediaByRatingRange,
  getMediaDetails,
  type MediaType,
  type TmdbMovie,
} from "./tmdb";
import { computeBlendedVerdict, getTmdbRangeForVerdict } from "./verdictBlend";

export interface VerdictBadgeInfo {
  tier: string;
  votes: number;
  pct: number;
  score: number;
}

interface VoteRow {
  movie_id: number;
  media_type?: string | null;
  tier: string;
}

const MOVIE_TO_TV_GENRE_NUM: Record<number, number> = {
  28: 10759,
  12: 10759,
  16: 16,
  35: 35,
  80: 80,
  18: 18,
  14: 10765,
  27: 9648,
  9648: 9648,
  10749: 18,
  878: 10765,
  53: 80,
};

function matchesGenre(item: TmdbMovie, genreIdStr: string): boolean {
  if (!genreIdStr || genreIdStr === "all" || genreIdStr === "adult") return true;
  const gid = Number(genreIdStr);
  const ids = item.genre_ids || item.genres?.map((g) => g.id) || [];
  if (item.media_type === "tv") {
    const tvGid = MOVIE_TO_TV_GENRE_NUM[gid] || gid;
    return ids.includes(tvGid) || ids.includes(gid);
  }
  return ids.includes(gid);
}

async function fetchRealVotesByMedia(): Promise<Record<string, { tier: string }[]>> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return {};

  try {
    const supabase = createClient(url, key);
    const { data, error } = await supabase
      .from("verdict_votes")
      .select("movie_id, media_type, tier");

    if (error || !data) return {};

    const grouped: Record<string, { tier: string }[]> = {};
    for (const row of data as VoteRow[]) {
      const mt: MediaType = row.media_type === "tv" ? "tv" : "movie";
      const k = `${mt}:${row.movie_id}`;
      if (!grouped[k]) grouped[k] = [];
      grouped[k].push({ tier: row.tier });
    }
    return grouped;
  } catch (err) {
    console.error("Verdict fetch error:", err);
    return {};
  }
}

export async function fetchExplorePage({
  type = "all",
  genre = "all",
  q = "",
  verdict = "all",
  sort = "trending",
  page = 1,
}: {
  type?: "all" | "movie" | "tv";
  genre?: string;
  q?: string;
  verdict?: string;
  sort?: "trending" | "top_rated";
  page?: number;
}): Promise<{
  movies: TmdbMovie[];
  verdictSummary: Record<string, VerdictBadgeInfo>;
  hasMore: boolean;
}> {
  const safePage = Math.max(1, Math.min(20, page));
  const query = q.trim();
  const realVotesMap = await fetchRealVotesByMedia();

  let movies: TmdbMovie[] = [];
  let rawFetchedCount = 0;

  try {
    if (verdict !== "all") {
      const range = getTmdbRangeForVerdict(verdict);

      // Include CutScene DB-voted titles on page 1 only (skip for adult keyword filter)
      const dbKeys =
        safePage === 1 && genre !== "adult"
          ? Object.entries(realVotesMap)
              .filter(([key, votes]) => {
                const [mt] = key.split(":");
                if (type !== "all" && mt !== type) return false;
                const pure = computeBlendedVerdict(votes);
                return pure.winner?.id === verdict;
              })
              .slice(0, 12)
          : [];

      const [dbSettled, tmdbMatches] = await Promise.all([
        Promise.allSettled(
          dbKeys.map(([key]) => {
            const [mt, id] = key.split(":");
            return getMediaDetails(mt as MediaType, id);
          })
        ),
        range
          ? getMediaByRatingRange(type, range.min, range.max, genre, safePage, "popularity")
          : Promise.resolve([]),
      ]);

      rawFetchedCount = tmdbMatches.length;

      const dbMovies: TmdbMovie[] = dbSettled
        .filter(
          (
            r
          ): r is PromiseFulfilledResult<Awaited<ReturnType<typeof getMediaDetails>>> =>
            r.status === "fulfilled" && Boolean(r.value?.id)
        )
        .map((r) => ({
          ...r.value,
          genre_ids: r.value.genres?.map((g) => g.id) || r.value.genre_ids,
        }));

      const seen = new Set<string>();
      for (const item of [...dbMovies, ...tmdbMatches]) {
        const k = `${item.media_type}:${item.id}`;
        if (seen.has(k)) continue;
        if (genre !== "all" && !matchesGenre(item, genre)) continue;
        if (query && !item.title.toLowerCase().includes(query.toLowerCase())) continue;

        const blended = computeBlendedVerdict(
          realVotesMap[k] || [],
          item.vote_average,
          item.vote_count
        );
        if (blended.winner?.id === verdict) {
          seen.add(k);
          movies.push(item);
        }
        if (movies.length >= 24) break;
      }
    } else if (sort === "top_rated" && !query) {
      movies = await getMediaByRatingRange(type, 7.6, 10, genre, safePage, "rating");
      rawFetchedCount = movies.length;
    } else {
      const fetched = await getExploreMedia(type, genre, query, safePage);
      rawFetchedCount = fetched.length;
      movies =
        query && genre !== "all"
          ? fetched.filter((m) => matchesGenre(m, genre))
          : fetched;
    }
  } catch (err) {
    console.error("Failed to fetch explore media:", err);
  }

  const verdictSummary: Record<string, VerdictBadgeInfo> = {};
  for (const m of movies) {
    const k = `${m.media_type}:${m.id}`;
    const blended = computeBlendedVerdict(
      realVotesMap[k] || [],
      m.vote_average,
      m.vote_count
    );
    if (blended.winner) {
      verdictSummary[k] = {
        tier: blended.winner.id,
        votes: blended.realTotal > 0 ? blended.realTotal : m.vote_count || blended.total,
        pct: blended.winner.pct,
        score: blended.score,
      };
    }
  }

  if (sort === "top_rated") {
    movies = [...movies].sort((a, b) => {
      const sa = verdictSummary[`${a.media_type}:${a.id}`];
      const sb = verdictSummary[`${b.media_type}:${b.id}`];
      const scoreDiff = (sb?.score || 0) - (sa?.score || 0);
      if (scoreDiff !== 0) return scoreDiff;
      return (b.vote_average || 0) - (a.vote_average || 0);
    });
  }

  return {
    movies,
    verdictSummary,
    hasMore: rawFetchedCount >= 8 && safePage < 15,
  };
}
