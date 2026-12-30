const AMAZON_TAG = process.env.NEXT_PUBLIC_AMAZON_AFFILIATE_TAG?.trim() || "";
const CUELINKS_PUB_ID = process.env.NEXT_PUBLIC_CUELINKS_PUB_ID?.trim() || "";

export function hasAffiliateTracking(): boolean {
  return Boolean(AMAZON_TAG || CUELINKS_PUB_ID);
}

export function getAmazonSearchUrl(title: string, kind: "video" | "merch"): string {
  const query =
    kind === "video" ? `${title} prime video` : `${title} poster merchandise book`;
  const params = new URLSearchParams({ k: query });
  if (kind === "video") params.set("i", "instant-video");
  if (AMAZON_TAG) params.set("tag", AMAZON_TAG);
  return `https://www.amazon.in/s?${params.toString()}`;
}

export function getProviderClickUrl(
  providerName: string,
  title: string,
  region: "IN" | "US",
  fallbackUrl?: string
): string {
  const lower = providerName.toLowerCase();

  // 1. Amazon Associates India deep-link for Prime Video / Amazon Video
  if (region === "IN" && AMAZON_TAG && (lower.includes("amazon") || lower.includes("prime"))) {
    return getAmazonSearchUrl(title, "video");
  }

  // 2. Cuelinks deep-link wrapper for major Indian OTT platforms
  if (region === "IN" && CUELINKS_PUB_ID) {
    const q = encodeURIComponent(title);
    let targetUrl: string | null = null;

    if (lower.includes("hotstar")) {
      targetUrl = `https://www.hotstar.com/in/explore?search_query=${q}`;
    } else if (lower.includes("sonyliv") || lower.includes("sony liv")) {
      targetUrl = `https://www.sonyliv.com/search?q=${q}`;
    } else if (lower.includes("zee5")) {
      targetUrl = `https://www.zee5.com/search?q=${q}`;
    } else if (lower.includes("prime") || lower.includes("amazon")) {
      targetUrl = `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${q}`;
    }

    if (targetUrl) {
      return `https://linksredirect.com/?pub_id=${encodeURIComponent(
        CUELINKS_PUB_ID
      )}&url=${encodeURIComponent(targetUrl)}`;
    }
  }

  return fallbackUrl || "#";
}
