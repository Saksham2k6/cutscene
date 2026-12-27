import { notFound } from "next/navigation";
import { getMediaDetails } from "@/lib/tmdb";
import MovieDetailClient from "@/components/MovieDetailClient";

export default async function TvPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let series;
  try {
    series = await getMediaDetails("tv", id);
  } catch {
    notFound();
  }
  if (!series?.id) notFound();
  return <MovieDetailClient movie={series} />;
}
