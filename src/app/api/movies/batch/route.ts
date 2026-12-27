import { NextRequest, NextResponse } from "next/server";
import { getMediaDetails, type MediaType } from "@/lib/tmdb";

export async function GET(request: NextRequest) {
  const itemsParam = request.nextUrl.searchParams.get("items") || "";
  const legacyIds = request.nextUrl.searchParams.get("ids") || "";

  const entries: { mediaType: MediaType; id: string }[] = [];
  const seen = new Set<string>();

  if (itemsParam) {
    for (const part of itemsParam.split(",")) {
      const [mt, id] = part.trim().split(":");
      if ((mt === "movie" || mt === "tv") && /^\d+$/.test(id || "")) {
        const key = `${mt}:${id}`;
        if (!seen.has(key)) {
          seen.add(key);
          entries.push({ mediaType: mt, id });
        }
      }
    }
  } else if (legacyIds) {
    for (const id of legacyIds.split(",")) {
      const clean = id.trim();
      if (/^\d+$/.test(clean) && !seen.has(`movie:${clean}`)) {
        seen.add(`movie:${clean}`);
        entries.push({ mediaType: "movie", id: clean });
      }
    }
  }

  const slice = entries.slice(0, 40);
  if (slice.length === 0) {
    return NextResponse.json({ movies: [] });
  }

  const settled = await Promise.allSettled(
    slice.map((e) => getMediaDetails(e.mediaType, e.id))
  );

  const movies = settled
    .filter((r) => r.status === "fulfilled" && r.value?.id)
    .map((r) => {
      const m = (r as PromiseFulfilledResult<Awaited<ReturnType<typeof getMediaDetails>>>).value;
      return {
        id: m.id,
        media_type: m.media_type,
        title: m.title,
        poster_path: m.poster_path,
        backdrop_path: m.backdrop_path,
        release_date: m.release_date,
      };
    });

  return NextResponse.json({ movies });
}
