import { NextRequest, NextResponse } from "next/server";

const VALID_TMDB_PATH = /^\/[a-zA-Z0-9_.-]+\.(jpg|jpeg|png|webp)$/i;

export async function GET(req: NextRequest) {
  const path = req.nextUrl.searchParams.get("path") || "";

  if (!VALID_TMDB_PATH.test(path)) {
    return NextResponse.json({ error: "Invalid image path" }, { status: 400 });
  }

  try {
    const upstream = await fetch(`https://image.tmdb.org/t/p/w500${path}`, {
      next: { revalidate: 86400 },
    });

    if (!upstream.ok) {
      return NextResponse.json({ error: "Image not found" }, { status: 404 });
    }

    const buffer = await upstream.arrayBuffer();
    const contentType = upstream.headers.get("content-type") || "image/jpeg";

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "Proxy fetch failed" }, { status: 500 });
  }
}
