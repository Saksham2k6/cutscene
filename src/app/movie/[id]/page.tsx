import { notFound } from "next/navigation";
import { getMovieDetails, getWatchProviders } from "@/lib/tmdb";
import MovieDetailClient from "@/components/MovieDetailClient";

export default async function MoviePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let movie;
  let watchProviders;
  try {
    [movie, watchProviders] = await Promise.all([
      getMovieDetails(id),
      getWatchProviders("movie", id),
    ]);
  } catch {
    notFound();
  }
  if (!movie?.id) notFound();
  return <MovieDetailClient movie={movie} watchProviders={watchProviders} />;
}
