import { notFound } from "next/navigation";
import { getMediaDetails, getWatchProviders } from "@/lib/tmdb";
import MovieDetailClient from "@/components/MovieDetailClient";

export default async function TvPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let series;
  let watchProviders;
  try {
    [series, watchProviders] = await Promise.all([
      getMediaDetails("tv", id),
      getWatchProviders("tv", id),
    ]);
  } catch {
    notFound();
  }
  if (!series?.id) notFound();
  return <MovieDetailClient movie={series} watchProviders={watchProviders} />;
}
