"use client";

import { useState } from "react";
import { ExternalLink, PlayCircle, ShoppingBag, Tv } from "lucide-react";
import { TMDB_IMG, type WatchProviderItem, type WatchProvidersBundle } from "@/lib/tmdb";
import {
  getAmazonSearchUrl,
  getProviderClickUrl,
  hasAffiliateTracking,
} from "@/lib/affiliates";

function dedupeProviders(list: WatchProviderItem[] = []): WatchProviderItem[] {
  const seen = new Set<number>();
  return list.filter((p) => {
    if (!p.logo_path || seen.has(p.provider_id)) return false;
    seen.add(p.provider_id);
    return true;
  });
}

export default function WhereToWatch({
  providers,
  title,
}: {
  providers: WatchProvidersBundle;
  title: string;
}) {
  const [region, setRegion] = useState<"IN" | "US">("IN");
  const current = providers[region];

  const streamList = dedupeProviders(current?.flatrate);
  const freeList = dedupeProviders([...(current?.free || []), ...(current?.ads || [])]);
  const rentList = dedupeProviders(current?.rent);
  const buyList = dedupeProviders(current?.buy);

  const groups = [
    { label: "Stream", items: streamList, accent: "text-emerald-300" },
    { label: "Free", items: freeList, accent: "text-sky-300" },
    { label: "Rent", items: rentList, accent: "text-amber-300" },
    { label: "Buy", items: buyList, accent: "text-purple-300" },
  ].filter((g) => g.items.length > 0);

  const watchUrl = current?.link;
  const affiliateOn = hasAffiliateTracking();

  return (
    <section className="glass-panel rounded-3xl border border-white/15 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Tv className="h-5 w-5 text-amber-400" />
          <h2 className="font-display text-xl font-bold text-white">
            Where to Watch
          </h2>
          <span className="font-mono-slate rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] uppercase tracking-widest text-zinc-300">
            {region === "IN" ? "India" : "United States"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-full border border-white/15 bg-black/40 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setRegion("IN")}
              className={`rounded-full px-3 py-1 transition ${
                region === "IN"
                  ? "bg-amber-400 text-zinc-950"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              IN
            </button>
            <button
              type="button"
              onClick={() => setRegion("US")}
              className={`rounded-full px-3 py-1 transition ${
                region === "US"
                  ? "bg-amber-400 text-zinc-950"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              US
            </button>
          </div>

          {region === "IN" && (
            <a
              href={getAmazonSearchUrl(title, "merch")}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="font-syne inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-3.5 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-400 hover:text-zinc-950"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Posters &amp; Merch
            </a>
          )}

          {watchUrl && (
            <a
              href={watchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-syne inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition hover:bg-amber-300"
            >
              <PlayCircle className="h-3.5 w-3.5" />
              Watch Links
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-zinc-300">
          Not listed on streaming platforms in{" "}
          <span className="font-semibold text-white">
            {region === "IN" ? "India" : "the US"}
          </span>{" "}
          right now—it may still be in theaters or upcoming.{" "}
          {region === "IN" && providers.US && (
            <button
              type="button"
              onClick={() => setRegion("US")}
              className="font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200"
            >
              Check US availability
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {groups.map((group) => (
            <div key={group.label}>
              <p
                className={`font-mono-slate mb-2 text-[11px] font-bold uppercase tracking-widest ${group.accent}`}
              >
                {group.label}
              </p>
              <div className="flex flex-wrap gap-2.5">
                {group.items.map((provider) => {
                  const href = getProviderClickUrl(
                    provider.provider_name,
                    title,
                    region,
                    watchUrl
                  );
                  return (
                    <a
                      key={`${group.label}-${provider.provider_id}`}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer sponsored"
                      title={`Watch ${title} on ${provider.provider_name}`}
                      className="group flex items-center gap-2.5 rounded-2xl border border-white/15 bg-black/45 p-1.5 pr-3.5 transition hover:border-amber-300/60 hover:bg-white/10"
                    >
                      <img
                        src={`${TMDB_IMG}/w92${provider.logo_path}`}
                        alt={provider.provider_name}
                        className="h-9 w-9 rounded-xl object-cover"
                      />
                      <span className="text-xs font-semibold text-zinc-100 group-hover:text-amber-300">
                        {provider.provider_name}
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="mt-4 text-[11px] text-zinc-500">
        Streaming &amp; rental availability data provided by JustWatch via TMDB.
        {affiliateOn &&
          " Some outbound links are affiliate links that help support CutScene at no extra cost to you."}
      </p>
    </section>
  );
}
