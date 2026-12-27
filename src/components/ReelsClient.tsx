"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Film, Heart, Plus, Shuffle, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getMoviePalette } from "@/lib/constants";
import { TMDB_IMG } from "@/lib/tmdb";
import type { User } from "@supabase/supabase-js";

interface ReelScene {
  id: string;
  movie_id: number;
  media_type?: "movie" | "tv";
  movie_title: string;
  movie_poster: string | null;
  movie_backdrop: string | null;
  creator_name: string;
  title: string;
  scene_tag: string;
  caption: string;
  youtube_id: string;
  likes_count: number;
  created_at: string;
}

export default function ReelsClient() {
  const supabase = createClient();
  const [user, setUser] = useState<User | null>(null);
  const [scenes, setScenes] = useState<ReelScene[]>([]);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadScenes = useCallback(async () => {
    const { data } = await supabase
      .from("scenes")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    // Randomize order for discovery feel
    const list = ((data as ReelScene[]) || []).sort(() => Math.random() - 0.5);
    setScenes(list);
    setActiveIndex(0);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("scenes")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (cancelled) return;
        const list = ((data as ReelScene[]) || []).sort(() => Math.random() - 0.5);
        setScenes(list);
        setActiveIndex(0);
        setLoading(false);
      });

    supabase.auth.getUser().then(({ data }) => {
      if (cancelled) return;
      setUser(data.user);
      if (data.user) {
        supabase
          .from("scene_likes")
          .select("scene_id")
          .eq("user_id", data.user.id)
          .then(({ data: likes }) => {
            if (cancelled) return;
            setLikedIds(new Set((likes || []).map((l) => l.scene_id)));
          });
      }
    });

    const onPosted = () => {
      setLoading(true);
      void loadScenes();
    };
    window.addEventListener("cutscene:scene-posted", onPosted);
    return () => {
      cancelled = true;
      window.removeEventListener("cutscene:scene-posted", onPosted);
    };
  }, [loadScenes, supabase]);

  function shuffleFeed() {
    setScenes((prev) => [...prev].sort(() => Math.random() - 0.5));
    setActiveIndex(0);
  }

  async function toggleLike(sceneId: string) {
    if (!user) {
      window.dispatchEvent(new CustomEvent("cutscene:open-auth"));
      return;
    }
    const liked = likedIds.has(sceneId);
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (liked) next.delete(sceneId);
      else next.add(sceneId);
      return next;
    });
    setScenes((prev) =>
      prev.map((s) =>
        s.id === sceneId
          ? { ...s, likes_count: Math.max(0, s.likes_count + (liked ? -1 : 1)) }
          : s
      )
    );

    if (liked) {
      await supabase
        .from("scene_likes")
        .delete()
        .eq("scene_id", sceneId)
        .eq("user_id", user.id);
    } else {
      await supabase.from("scene_likes").insert({ scene_id: sceneId, user_id: user.id });
    }
  }

  const activeScene = scenes[activeIndex];
  const palette = getMoviePalette(activeScene?.movie_id ?? 1);
  const bgPath = activeScene?.movie_poster || activeScene?.movie_backdrop;

  return (
    <div className="relative h-[calc(100vh-4rem)] overflow-hidden">
      {/* Ambient-Synced Background */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[#060609]">
        {bgPath && (
          <img
            key={bgPath}
            src={`${TMDB_IMG}/w780${bgPath}`}
            alt=""
            className="animate-bg-fade h-full w-full object-cover object-center blur-[2px]"
          />
        )}
        <div
          className="absolute left-0 top-0 h-[420px] w-[420px] rounded-full opacity-25 mix-blend-screen blur-[120px] transition-colors duration-700"
          style={{ background: palette.accent1 }}
        />
        <div
          className="absolute bottom-0 right-0 h-[420px] w-[420px] rounded-full opacity-20 mix-blend-screen blur-[120px] transition-colors duration-700"
          style={{ background: palette.accent2 }}
        />
        <div className="absolute inset-0 bg-black/40" />
      </div>

      {/* Floating Shuffle Bar */}
      <div className="pointer-events-none absolute inset-x-0 top-4 z-20 flex justify-center">
        <div className="glass-panel pointer-events-auto flex items-center gap-3 rounded-full px-4 py-1.5">
          <span className="font-mono-slate text-xs uppercase tracking-wider text-amber-300">
            Reimagined Reels
          </span>
          <button
            onClick={shuffleFeed}
            className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white hover:bg-white/20"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Shuffle
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex h-full items-center justify-center text-sm text-zinc-400">
          Loading Reels Theatre...
        </div>
      ) : scenes.length === 0 ? (
        <div className="flex h-full items-center justify-center px-4">
          <div className="glass-panel max-w-md rounded-2xl p-8 text-center">
            <Sparkles className="mx-auto h-9 w-9 text-amber-400" />
            <h1 className="font-display mt-3 text-3xl font-bold italic text-white">
              The Reels Feed is Ready
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              Be the first director to post a reimagined scene, alternate ending, or BGM
              rescore!
            </p>
            <button
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent(user ? "cutscene:open-post-scene" : "cutscene:open-auth")
                )
              }
              className="font-syne mt-5 inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-5 py-2.5 text-sm font-bold text-zinc-950 hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
              Post First Scene
            </button>
          </div>
        </div>
      ) : (
        <div
          className="h-full snap-y snap-mandatory overflow-y-scroll"
          onScroll={(e) => {
            const el = e.currentTarget;
            const idx = Math.round(el.scrollTop / el.clientHeight);
            if (idx !== activeIndex && idx >= 0 && idx < scenes.length) {
              setActiveIndex(idx);
            }
          }}
        >
          {scenes.map((scene) => {
            const liked = likedIds.has(scene.id);
            return (
              <div
                key={scene.id}
                className="flex h-[calc(100vh-4rem)] w-full snap-start items-center justify-center px-4 pb-6 pt-16"
              >
                <div className="glass-panel flex h-full max-h-[760px] w-full max-w-[430px] flex-col overflow-hidden rounded-3xl shadow-2xl">
                  {/* Video Player */}
                  <div className="relative flex-1 bg-black">
                    <iframe
                      src={`https://www.youtube.com/embed/${scene.youtube_id}?rel=0`}
                      title={scene.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="h-full w-full"
                    />
                  </div>

                  {/* Scene Info Footer */}
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="font-mono-slate rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                          {scene.scene_tag}
                        </span>
                        <h2 className="mt-1.5 text-base font-bold leading-snug text-white">
                          {scene.title}
                        </h2>
                        {scene.caption && (
                          <p className="mt-1 line-clamp-2 text-xs text-zinc-300">
                            {scene.caption}
                          </p>
                        )}
                        <p className="mt-1.5 text-[11px] text-zinc-500">
                          @{scene.creator_name}
                        </p>
                      </div>

                      <button
                        onClick={() => toggleLike(scene.id)}
                        className={`flex shrink-0 flex-col items-center rounded-2xl border px-3 py-2 text-xs font-bold transition ${
                          liked
                            ? "border-rose-400/50 bg-rose-500/20 text-rose-300"
                            : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                        }`}
                      >
                        <Heart className={`h-5 w-5 ${liked ? "fill-rose-400" : ""}`} />
                        <span className="mt-0.5">{scene.likes_count}</span>
                      </button>
                    </div>

                    {/* Clickable Movie Pill -> Jumps to Movie Scorecard */}
                    <Link
                      href={`/${scene.media_type === "tv" ? "tv" : "movie"}/${scene.movie_id}`}
                      className="mt-3 flex items-center justify-between rounded-xl border border-white/15 bg-white/[0.07] px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Film className="h-4 w-4 shrink-0 text-amber-400" />
                        <span className="truncate">Fixing: {scene.movie_title}</span>
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-amber-300" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
