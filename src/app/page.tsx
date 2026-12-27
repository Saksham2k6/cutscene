import { fetchExplorePage } from "@/lib/exploreCatalog";
import ExploreClient from "@/components/ExploreClient";

export type { VerdictBadgeInfo } from "@/lib/exploreCatalog";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{
    type?: string;
    genre?: string;
    q?: string;
    verdict?: string;
    sort?: string;
  }>;
}) {
  const params = await searchParams;
  const mediaFilter: "all" | "movie" | "tv" =
    params.type === "movie" || params.type === "tv" ? params.type : "all";
  const genre = params.genre || "all";
  const q = (params.q || "").trim();
  const verdict = params.verdict || "all";
  const sort: "trending" | "top_rated" =
    params.sort === "top_rated" ? "top_rated" : "trending";

  const { movies, verdictSummary, hasMore } = await fetchExplorePage({
    type: mediaFilter,
    genre,
    q,
    verdict,
    sort,
    page: 1,
  });

  return (
    <ExploreClient
      movies={movies}
      activeType={mediaFilter}
      activeGenre={genre}
      activeVerdict={verdict}
      activeSort={sort}
      initialQuery={q}
      verdictSummary={verdictSummary}
      initialHasMore={hasMore}
    />
  );
}
