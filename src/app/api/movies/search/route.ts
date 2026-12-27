import { NextRequest, NextResponse } from "next/server";
import { getExploreMedia } from "@/lib/tmdb";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") || "";
  if (!q.trim()) {
    return NextResponse.json({ results: [] });
  }
  try {
    const results = await getExploreMedia("all", undefined, q);
    return NextResponse.json({ results: results.slice(0, 10) });
  } catch (err) {
    console.error("Search failed:", err);
    return NextResponse.json({ results: [] }, { status: 500 });
  }
}
