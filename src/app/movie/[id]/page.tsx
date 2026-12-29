import { notFound } from "next/navigation";
import { getMediaImages, getMovieDetails, getWatchProviders } from "@/lib/tmdb";
import MovieDetailClient from "@/components/MovieDetailClient";

export default async function MoviePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let movie;
  let watchProviders;
  let screenshots;
  try {
    [movie, watchProviders, screenshots] = await Promise.all([
      getMovieDetails(id),
      getWatchProviders("movie", id),
      getMediaImages("movie", id),
    ]);
  } catch {
    notFound();
  }
  if (!movie?.id) notFound();
  return (
    <MovieDetailClient
      movie={movie}
      watchProviders={watchProviders}
      screenshots={screenshots}
    />
  );
}
