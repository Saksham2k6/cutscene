import { notFound } from "next/navigation";
import { getMovieDetails } from "@/lib/tmdb";
import MovieDetailClient from "@/components/MovieDetailClient";

export default async function MoviePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let movie;
  try {
    movie = await getMovieDetails(id);
  } catch {
    notFound();
  }
  if (!movie?.id) notFound();
  return <MovieDetailClient movie={movie} />;
}
