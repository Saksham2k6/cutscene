import { NextRequest, NextResponse } from "next/server";
import { fetchExplorePage } from "@/lib/exploreCatalog";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const rawType = sp.get("type");
  const type: "all" | "movie" | "tv" =
    rawType === "movie" || rawType === "tv" ? rawType : "all";
  const genre = sp.get("genre") || "all";
  const q = sp.get("q") || "";
  const verdict = sp.get("verdict") || "all";
  const sort: "trending" | "top_rated" =
    sp.get("sort") === "top_rated" ? "top_rated" : "trending";
  const page = Number(sp.get("page") || "2") || 2;

  const data = await fetchExplorePage({ type, genre, q, verdict, sort, page });
  return NextResponse.json(data);
}
