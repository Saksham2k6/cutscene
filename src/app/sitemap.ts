import type { MetadataRoute } from "next";
import { getExploreMedia } from "@/lib/tmdb";

const SITE_URL = "https://thecutscene.vercel.app";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${SITE_URL}/reels`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
  ];

  try {
    const items = await getExploreMedia("all", undefined, undefined, 1);
    const mediaRoutes: MetadataRoute.Sitemap = items.map((item) => ({
      url: `${SITE_URL}/${item.media_type === "tv" ? "tv" : "movie"}/${item.id}`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.7,
    }));
    return [...staticRoutes, ...mediaRoutes];
  } catch {
    return staticRoutes;
  }
}
