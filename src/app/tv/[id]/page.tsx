import { notFound } from "next/navigation";
import { getMediaDetails, getMediaImages, getWatchProviders } from "@/lib/tmdb";
import MovieDetailClient from "@/components/MovieDetailClient";

export default async function TvPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let series;
  let watchProviders;
  let screenshots;
  try {
    [series, watchProviders, screenshots] = await Promise.all([
      getMediaDetails("tv", id),
      getWatchProviders("tv", id),
      getMediaImages("tv", id),
    ]);
  } catch {
    notFound();
  }
  if (!series?.id) notFound();
  return (
    <MovieDetailClient
      movie={series}
      watchProviders={watchProviders}
      screenshots={screenshots}
    />
  );
}
