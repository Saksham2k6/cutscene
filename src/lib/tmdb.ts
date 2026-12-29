const TMDB_BASE = "https://api.tmdb.org/3";
export const TMDB_IMG = "https://image.tmdb.org/t/p";

export type MediaType = "movie" | "tv";

export interface TmdbCastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
}

export interface TmdbCrewMember {
  id: number;
  name: string;
  job: string;
  department?: string;
  profile_path: string | null;
}

export interface TmdbReview {
  id: string;
  author: string;
  username: string;
  avatar_path: string | null;
  rating: number | null;
  content: string;
  created_at: string;
  url: string;
}

export interface TmdbMovie {
  id: number;
  media_type: MediaType;
  title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  vote_average: number;
  vote_count?: number;
  runtime?: number;
  tagline?: string;
  number_of_seasons?: number;
  number_of_episodes?: number;
  created_by?: { id: number; name: string; profile_path?: string | null }[];
}

export interface TmdbDetails extends TmdbMovie {
  credits: {
    cast: TmdbCastMember[];
    crew: TmdbCrewMember[];
  };
  reviews: TmdbReview[];
  trailerKey: string | null;
}

const MOVIE_TO_TV_GENRE: Record<string, string> = {
  "28": "10759",
  "12": "10759",
  "16": "16",
  "35": "35",
  "80": "80",
  "18": "18",
  "14": "10765",
  "27": "9648",
  "9648": "9648",
  "10749": "18",
  "878": "10765",
  "53": "80",
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeItem(raw: any, mediaType: MediaType): TmdbMovie {
  return {
    id: raw.id,
    media_type: mediaType,
    title: raw.title || raw.name || "Untitled",
    overview: raw.overview || "",
    poster_path: raw.poster_path ?? null,
    backdrop_path: raw.backdrop_path ?? null,
    release_date: raw.release_date || raw.first_air_date || "",
    genre_ids: raw.genre_ids,
    genres: raw.genres,
    vote_average: raw.vote_average ?? 0,
    vote_count: raw.vote_count ?? 0,
    runtime: raw.runtime ?? raw.episode_run_time?.[0],
    tagline: raw.tagline,
    number_of_seasons: raw.number_of_seasons,
    number_of_episodes: raw.number_of_episodes,
    created_by: raw.created_by,
  };
}

async function tmdbFetch<T>(endpoint: string): Promise<T> {
  const res = await fetch(`${TMDB_BASE}${endpoint}`, {
    headers: {
      Authorization: `Bearer ${process.env.TMDB_READ_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    next: { revalidate: 3600 },
  });
  if (!res.ok) throw new Error(`TMDB error: ${res.status}`);
  return res.json();
}

function interleave(lists: TmdbMovie[][], limit: number): TmdbMovie[] {
  const seen = new Set<string>();
  const out: TmdbMovie[] = [];
  const maxLen = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < maxLen; i++) {
    for (const list of lists) {
      const item = list[i];
      if (!item || !item.poster_path) continue;
      const key = `${item.media_type}:${item.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(item);
      }
      if (out.length >= limit) return out;
    }
  }
  return out;
}

const INCLUDE_EXPLICIT_TMDB = true;

async function getEroticaKeywordIds(): Promise<string> {
  const terms = ["erotica", "erotic thriller", "erotic movie", "softcore", "nudity"];
  const settled = await Promise.allSettled(
    terms.map((term) =>
      tmdbFetch<{ results: { id: number; name: string }[] }>(
        `/search/keyword?query=${encodeURIComponent(term)}&page=1`
      )
    )
  );

  const ids = new Set<number>();
  for (const res of settled) {
    if (res.status === "fulfilled") {
      for (const kw of (res.value.results || []).slice(0, 3)) {
        ids.add(kw.id);
      }
    }
  }

  return ids.size > 0 ? Array.from(ids).join("|") : "155477|190370|293198";
}

export async function getExploreMedia(
  mediaFilter: "all" | "movie" | "tv" = "all",
  genreId?: string,
  query?: string,
  page: number = 1
): Promise<TmdbMovie[]> {
  const safePage = Math.max(1, Math.min(20, page));

  if (query && query.trim().length > 0) {
    const q = encodeURIComponent(query.trim());
    if (mediaFilter === "movie") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await tmdbFetch<{ results: any[] }>(
        `/search/movie?query=${q}&include_adult=false&page=${safePage}`
      );
      return data.results
        .filter((m) => m.poster_path)
        .map((m) => normalizeItem(m, "movie"));
    }
    if (mediaFilter === "tv") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await tmdbFetch<{ results: any[] }>(
        `/search/tv?query=${q}&include_adult=false&page=${safePage}`
      );
      return data.results
        .filter((t) => t.poster_path)
        .map((t) => normalizeItem(t, "tv"));
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = await tmdbFetch<{ results: any[] }>(
      `/search/multi?query=${q}&include_adult=false&page=${safePage}`
    );
    return data.results
      .filter((r) => (r.media_type === "movie" || r.media_type === "tv") && r.poster_path)
      .map((r) => normalizeItem(r, r.media_type));
  }

  const isAdultGenre = genreId === "adult";

  if (isAdultGenre && (!query || query.trim().length === 0)) {
    const eroticaKeywords = encodeURIComponent(await getEroticaKeywordIds());
    const incAdult = INCLUDE_EXPLICIT_TMDB ? "true" : "false";
    const eroticaMoviesUrl = `/discover/movie?with_keywords=${eroticaKeywords}&include_adult=${incAdult}&sort_by=popularity.desc&vote_count.gte=25&page=${safePage}`;
    const nc17MoviesUrl = `/discover/movie?certification_country=US&certification=NC-17&include_adult=${incAdult}&sort_by=popularity.desc&vote_count.gte=20&page=${safePage}`;
    const eroticaTvUrl = `/discover/tv?with_keywords=${eroticaKeywords}&include_adult=${incAdult}&sort_by=popularity.desc&vote_count.gte=15&page=${safePage}`;

    if (mediaFilter === "movie") {
      const [eM, ncM] = await Promise.all([
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        tmdbFetch<{ results: any[] }>(eroticaMoviesUrl),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        tmdbFetch<{ results: any[] }>(nc17MoviesUrl),
      ]);
      return interleave(
        [
          eM.results.map((m) => normalizeItem(m, "movie")),
          ncM.results.map((m) => normalizeItem(m, "movie")),
        ],
        24
      );
    }

    if (mediaFilter === "tv") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await tmdbFetch<{ results: any[] }>(eroticaTvUrl);
      return data.results
        .filter((t) => t.poster_path)
        .map((t) => normalizeItem(t, "tv"));
    }

    const [eM, ncM, eT] = await Promise.all([
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tmdbFetch<{ results: any[] }>(eroticaMoviesUrl),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tmdbFetch<{ results: any[] }>(nc17MoviesUrl),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tmdbFetch<{ results: any[] }>(eroticaTvUrl),
    ]);
    return interleave(
      [
        eM.results.map((m) => normalizeItem(m, "movie")),
        eT.results.map((t) => normalizeItem(t, "tv")),
        ncM.results.map((m) => normalizeItem(m, "movie")),
      ],
      24
    );
  }

  if (genreId && genreId !== "all") {
    const tvGenre = MOVIE_TO_TV_GENRE[genreId] || genreId;
    if (mediaFilter === "movie") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await tmdbFetch<{ results: any[] }>(
        `/discover/movie?with_genres=${genreId}&sort_by=popularity.desc&vote_count.gte=100&page=${safePage}`
      );
      return data.results
        .filter((m) => m.poster_path)
        .map((m) => normalizeItem(m, "movie"));
    }
    if (mediaFilter === "tv") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await tmdbFetch<{ results: any[] }>(
        `/discover/tv?with_genres=${tvGenre}&sort_by=popularity.desc&vote_count.gte=50&page=${safePage}`
      );
      return data.results
        .filter((t) => t.poster_path)
        .map((t) => normalizeItem(t, "tv"));
    }
    const [mData, tData] = await Promise.all([
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tmdbFetch<{ results: any[] }>(
        `/discover/movie?with_genres=${genreId}&sort_by=popularity.desc&vote_count.gte=100&page=${safePage}`
      ),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tmdbFetch<{ results: any[] }>(
        `/discover/tv?with_genres=${tvGenre}&sort_by=popularity.desc&vote_count.gte=50&page=${safePage}`
      ),
    ]);
    return interleave(
      [
        mData.results.map((m) => normalizeItem(m, "movie")),
        tData.results.map((t) => normalizeItem(t, "tv")),
      ],
      24
    );
  }

  if (mediaFilter === "movie") {
    const [gM, inM] = await Promise.all([
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tmdbFetch<{ results: any[] }>(`/trending/movie/week?page=${safePage}`),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tmdbFetch<{ results: any[] }>(
        `/discover/movie?with_origin_country=IN&sort_by=popularity.desc&vote_count.gte=60&page=${safePage}`
      ),
    ]);
    return interleave(
      [
        gM.results.map((m) => normalizeItem(m, "movie")),
        inM.results.map((m) => normalizeItem(m, "movie")),
      ],
      24
    );
  }

  if (mediaFilter === "tv") {
    const [gT, inT] = await Promise.all([
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tmdbFetch<{ results: any[] }>(`/trending/tv/week?page=${safePage}`),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      tmdbFetch<{ results: any[] }>(
        `/discover/tv?with_origin_country=IN&sort_by=popularity.desc&vote_count.gte=20&page=${safePage}`
      ),
    ]);
    return interleave(
      [
        gT.results.map((t) => normalizeItem(t, "tv")),
        inT.results.map((t) => normalizeItem(t, "tv")),
      ],
      24
    );
  }

  const [gM, gT, inM, inT] = await Promise.all([
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tmdbFetch<{ results: any[] }>(`/trending/movie/week?page=${safePage}`),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tmdbFetch<{ results: any[] }>(`/trending/tv/week?page=${safePage}`),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tmdbFetch<{ results: any[] }>(
      `/discover/movie?with_origin_country=IN&sort_by=popularity.desc&vote_count.gte=60&page=${safePage}`
    ),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tmdbFetch<{ results: any[] }>(
      `/discover/tv?with_origin_country=IN&sort_by=popularity.desc&vote_count.gte=20&page=${safePage}`
    ),
  ]);

  return interleave(
    [
      gM.results.map((m) => normalizeItem(m, "movie")),
      gT.results.map((t) => normalizeItem(t, "tv")),
      inM.results.map((m) => normalizeItem(m, "movie")),
      inT.results.map((t) => normalizeItem(t, "tv")),
    ],
    24
  );
}

export async function getMediaDetails(
  mediaType: MediaType,
  id: string
): Promise<TmdbDetails> {
  const append =
    mediaType === "tv"
      ? "credits,aggregate_credits,reviews,videos"
      : "credits,reviews,videos";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const raw = await tmdbFetch<any>(`/${mediaType}/${id}?append_to_response=${append}`);

  let cast: TmdbCastMember[] = [];
  let crew: TmdbCrewMember[] = [];

  if (mediaType === "tv" && raw.aggregate_credits?.cast?.length) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    cast = raw.aggregate_credits.cast.slice(0, 24).map((c: any) => ({
      id: c.id,
      name: c.name,
      character: c.roles?.[0]?.character || "Cast",
      profile_path: c.profile_path ?? null,
    }));
  } else {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    cast = (raw.credits?.cast || []).slice(0, 24).map((c: any) => ({
      id: c.id,
      name: c.name,
      character: c.character || "Cast",
      profile_path: c.profile_path ?? null,
    }));
  }

  if (mediaType === "tv" && raw.aggregate_credits?.crew?.length) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    crew = raw.aggregate_credits.crew.map((c: any) => ({
      id: c.id,
      name: c.name,
      job: c.jobs?.[0]?.job || c.department || "Crew",
      department: c.department,
      profile_path: c.profile_path ?? null,
    }));
  } else {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    crew = (raw.credits?.crew || []).map((c: any) => ({
      id: c.id,
      name: c.name,
      job: c.job || "Crew",
      department: c.department,
      profile_path: c.profile_path ?? null,
    }));
  }

  // Normalize TMDB Written Reviews (top 10)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const reviews: TmdbReview[] = (raw.reviews?.results || []).slice(0, 10).map((r: any) => ({
    id: r.id,
    author: r.author || r.author_details?.name || "Film Fan",
    username: r.author_details?.username || r.author || "viewer",
    avatar_path: r.author_details?.avatar_path ?? null,
    rating: typeof r.author_details?.rating === "number" ? r.author_details.rating : null,
    content: r.content || "",
    created_at: r.created_at || "",
    url: r.url || "",
  }));

  // Pick best official YouTube Trailer (fallback: any Trailer -> Teaser)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ytVideos = (raw.videos?.results || []).filter((v: any) => v.site === "YouTube");
  const bestVideo =
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ytVideos.find((v: any) => v.type === "Trailer" && v.official) ||
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ytVideos.find((v: any) => v.type === "Trailer") ||
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ytVideos.find((v: any) => v.type === "Teaser") ||
    null;

  return {
    ...normalizeItem(raw, mediaType),
    credits: { cast, crew },
    reviews,
    trailerKey: bestVideo?.key ?? null,
  };
}

export async function getMovieDetails(id: string) {
  return getMediaDetails("movie", id);
}

export async function getExploreMovies(genreId?: string, query?: string) {
  return getExploreMedia("all", genreId, query);
}

export async function getMediaByRatingRange(
  mediaFilter: "all" | "movie" | "tv" = "all",
  minRating: number,
  maxRating: number,
  genreId?: string,
  page: number = 1,
  sortMode: "popularity" | "rating" = "popularity"
): Promise<TmdbMovie[]> {
  const safePage = Math.max(1, Math.min(20, page));
  const sortBy = sortMode === "rating" ? "vote_average.desc" : "popularity.desc";
  const minVotesMovie = sortMode === "rating" ? 200 : 50;
  const minVotesTv = sortMode === "rating" ? 80 : 20;

  const isAdultGenre = genreId === "adult";
  let genreQueryM = "";
  let genreQueryT = "";
  let includeAdultParam = "";

  if (isAdultGenre) {
    const eroticaKeywords = encodeURIComponent(await getEroticaKeywordIds());
    genreQueryM = `&with_keywords=${eroticaKeywords}`;
    genreQueryT = `&with_keywords=${eroticaKeywords}`;
    includeAdultParam = `&include_adult=${INCLUDE_EXPLICIT_TMDB ? "true" : "false"}`;
  } else if (genreId && genreId !== "all") {
    genreQueryM = `&with_genres=${genreId}`;
    const tvGenre = MOVIE_TO_TV_GENRE[genreId] || genreId;
    genreQueryT = `&with_genres=${tvGenre}`;
  }

  const effectiveMinVotesMovie = isAdultGenre ? Math.min(minVotesMovie, 20) : minVotesMovie;
  const effectiveMinVotesTv = isAdultGenre ? Math.min(minVotesTv, 15) : minVotesTv;

  const movieEndpoint = `/discover/movie?sort_by=${sortBy}&vote_count.gte=${effectiveMinVotesMovie}&vote_average.gte=${minRating}&vote_average.lte=${maxRating}${genreQueryM}${includeAdultParam}&page=${safePage}`;
  const tvEndpoint = `/discover/tv?sort_by=${sortBy}&vote_count.gte=${effectiveMinVotesTv}&vote_average.gte=${minRating}&vote_average.lte=${maxRating}${genreQueryT}${includeAdultParam}&page=${safePage}`;

  if (mediaFilter === "movie") {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = await tmdbFetch<{ results: any[] }>(movieEndpoint);
    return data.results
      .filter((m) => m.poster_path)
      .map((m) => normalizeItem(m, "movie"));
  }

  if (mediaFilter === "tv") {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = await tmdbFetch<{ results: any[] }>(tvEndpoint);
    return data.results
      .filter((t) => t.poster_path)
      .map((t) => normalizeItem(t, "tv"));
  }

  const [mData, tData] = await Promise.all([
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tmdbFetch<{ results: any[] }>(movieEndpoint),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    tmdbFetch<{ results: any[] }>(tvEndpoint),
  ]);

  return interleave(
    [
      mData.results.map((m) => normalizeItem(m, "movie")),
      tData.results.map((t) => normalizeItem(t, "tv")),
    ],
    24
  );
}

export interface WatchProviderItem {
  provider_id: number;
  provider_name: string;
  logo_path: string;
}

export interface WatchRegionData {
  link?: string;
  flatrate?: WatchProviderItem[];
  free?: WatchProviderItem[];
  ads?: WatchProviderItem[];
  rent?: WatchProviderItem[];
  buy?: WatchProviderItem[];
}

export interface WatchProvidersBundle {
  IN: WatchRegionData | null;
  US: WatchRegionData | null;
}

export async function getWatchProviders(
  mediaType: MediaType,
  id: string | number
): Promise<WatchProvidersBundle> {
  try {
    const data = await tmdbFetch<{
      results?: Record<string, WatchRegionData>;
    }>(`/${mediaType}/${id}/watch/providers`);

    return {
      IN: data.results?.IN || null,
      US: data.results?.US || null,
    };
  } catch (err) {
    console.error("Failed to fetch watch providers:", err);
    return { IN: null, US: null };
  }
}

export interface MediaScreenshot {
  file_path: string;
  width: number;
  height: number;
  vote_average: number;
  iso_639_1: string | null;
}

export async function getMediaImages(
  mediaType: MediaType,
  id: string | number,
  limit: number = 12
): Promise<MediaScreenshot[]> {
  try {
    const data = await tmdbFetch<{ backdrops?: MediaScreenshot[] }>(
      `/${mediaType}/${id}/images?include_image_language=null,en`
    );

    const raw = data.backdrops || [];
    const seen = new Set<string>();

    // Prefer clean textless scene stills (iso_639_1 === null) first
    const sorted = [...raw].sort((a, b) => {
      const aClean = a.iso_639_1 === null ? 1 : 0;
      const bClean = b.iso_639_1 === null ? 1 : 0;
      if (aClean !== bClean) return bClean - aClean;
      return (b.vote_average || 0) - (a.vote_average || 0);
    });

    const unique: MediaScreenshot[] = [];
    for (const img of sorted) {
      if (!img.file_path || seen.has(img.file_path)) continue;
      seen.add(img.file_path);
      unique.push(img);
      if (unique.length >= limit) break;
    }

    return unique;
  } catch (err) {
    console.error("Failed to fetch media screenshots:", err);
    return [];
  }
}
