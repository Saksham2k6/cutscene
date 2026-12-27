"use client";

import { useEffect, useState } from "react";
import { X, Film, Search, Sparkles, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SCENE_TAGS, extractYouTubeId } from "@/lib/constants";
import { TMDB_IMG, type TmdbMovie } from "@/lib/tmdb";
import type { User } from "@supabase/supabase-js";

export function AuthModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const supabase = createClient();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "signup") {
        const cleanName = username.trim() || email.split("@")[0];
        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { username: cleanName } },
        });
        if (err) throw err;
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (err) throw err;
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="glass-panel relative w-full max-w-md rounded-2xl p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <p className="font-mono-slate text-xs uppercase tracking-widest text-amber-400">
          Member Pass
        </p>
        <h2 className="font-display mt-1 text-3xl font-bold italic text-white">
          {mode === "signin" ? "Welcome Back" : "Join CutScene"}
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Vote on verdicts, debate craft categories, and drop reimagined scenes.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          {mode === "signup" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-300">
                Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. nolan_fan"
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 6 characters"
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="font-syne flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-sm font-bold text-zinc-950 transition hover:brightness-110 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "signin" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-zinc-400">
          {mode === "signin" ? "New to CutScene?" : "Already have an account?"}{" "}
          <button
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError("");
            }}
            className="font-semibold text-amber-400 hover:underline"
          >
            {mode === "signin" ? "Sign Up" : "Sign In"}
          </button>
        </p>
      </div>
    </div>
  );
}

export function PostSceneModal({
  open,
  onClose,
  user,
  presetMovie,
}: {
  open: boolean;
  onClose: () => void;
  user: User | null;
  presetMovie?: {
    id: number;
    media_type?: "movie" | "tv";
    title: string;
    poster_path: string | null;
    backdrop_path: string | null;
  } | null;
}) {
  if (!open) return null;
  return (
    <PostSceneModalInner
      key={`${presetMovie?.media_type ?? "movie"}:${presetMovie?.id ?? "none"}`}
      onClose={onClose}
      user={user}
      presetMovie={presetMovie}
    />
  );
}

function PostSceneModalInner({
  onClose,
  user,
  presetMovie,
}: {
  onClose: () => void;
  user: User | null;
  presetMovie?: {
    id: number;
    media_type?: "movie" | "tv";
    title: string;
    poster_path: string | null;
    backdrop_path: string | null;
  } | null;
}) {
  const supabase = createClient();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TmdbMovie[]>([]);
  const [selectedMovie, setSelectedMovie] = useState<{
    id: number;
    media_type?: "movie" | "tv";
    title: string;
    poster_path: string | null;
    backdrop_path: string | null;
  } | null>(presetMovie || null);
  const [title, setTitle] = useState("");
  const [sceneTag, setSceneTag] = useState(SCENE_TAGS[0]);
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!query.trim() || selectedMovie) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/movies/search?q=${encodeURIComponent(query)}`);
        const data = await res.json();
        setResults(data.results || []);
      } catch {
        setResults([]);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [query, selectedMovie]);

  const visibleResults = query.trim() && !selectedMovie ? results : [];

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      window.dispatchEvent(new CustomEvent("cutscene:open-auth"));
      return;
    }
    if (!selectedMovie) {
      setError("Pick which movie this scene belongs to.");
      return;
    }
    const ytId = extractYouTubeId(youtubeUrl.trim());
    if (!ytId) {
      setError("Paste a valid YouTube or YouTube Shorts link.");
      return;
    }

    setError("");
    setSaving(true);
    try {
      const creatorName =
        user.user_metadata?.username || user.email?.split("@")[0] || "Director";

      const { error: insertErr } = await supabase.from("scenes").insert({
        movie_id: selectedMovie.id,
        media_type: selectedMovie.media_type || "movie",
        movie_title: selectedMovie.title,
        movie_poster: selectedMovie.poster_path,
        movie_backdrop: selectedMovie.backdrop_path,
        user_id: user.id,
        creator_name: creatorName,
        title: title.trim(),
        scene_tag: sceneTag,
        caption: caption.trim(),
        youtube_url: youtubeUrl.trim(),
        youtube_id: ytId,
      });

      if (insertErr) throw insertErr;

      setTitle("");
      setYoutubeUrl("");
      setCaption("");
      window.dispatchEvent(new CustomEvent("cutscene:scene-posted"));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish scene.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
      <div className="glass-panel relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 text-amber-400">
          <Sparkles className="h-4 w-4" />
          <span className="font-mono-slate text-xs uppercase tracking-widest">
            Director&apos;s Cut Upload
          </span>
        </div>
        <h2 className="font-display mt-1 text-3xl font-bold italic text-white">
          Post a Reimagined Scene
        </h2>

        <form onSubmit={handlePublish} className="mt-5 space-y-4">
          {/* Movie Picker */}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Movie or Series
            </label>
            {selectedMovie ? (
              <div className="flex items-center justify-between rounded-xl border border-amber-400/40 bg-amber-400/10 p-2.5">
                <div className="flex items-center gap-3">
                  {selectedMovie.poster_path && (
                    <img
                      src={`${TMDB_IMG}/w92${selectedMovie.poster_path}`}
                      alt={selectedMovie.title}
                      className="h-12 w-8 rounded object-cover"
                    />
                  )}
                  <span className="font-semibold text-white">
                    {selectedMovie.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMovie(null)}
                  className="text-xs text-amber-300 hover:underline"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-zinc-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search any movie or web series (e.g. Interstellar, Breaking Bad, Mirzapur)..."
                  className="w-full rounded-xl border border-white/15 bg-black/50 py-2.5 pl-9 pr-3 text-sm text-white outline-none focus:border-amber-400"
                />
                {visibleResults.length > 0 && (
                  <div className="mt-1 max-h-48 overflow-y-auto rounded-xl border border-white/10 bg-zinc-950/95 p-1">
                    {visibleResults.map((m) => (
                      <button
                        key={`${m.media_type}:${m.id}`}
                        type="button"
                        onClick={() => {
                          setSelectedMovie({
                            id: m.id,
                            media_type: m.media_type,
                            title: m.title,
                            poster_path: m.poster_path,
                            backdrop_path: m.backdrop_path,
                          });
                          setResults([]);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left hover:bg-white/10"
                      >
                        {m.poster_path ? (
                          <img
                            src={`${TMDB_IMG}/w92${m.poster_path}`}
                            alt={m.title}
                            className="h-10 w-7 rounded object-cover"
                          />
                        ) : (
                          <Film className="h-6 w-6 text-zinc-500" />
                        )}
                        <div>
                          <p className="text-sm font-medium text-white">{m.title}</p>
                          <div className="flex items-center gap-2">
                            <p className="font-mono-slate text-[11px] text-zinc-400">
                              {m.release_date?.slice(0, 4) || "TBA"}
                            </p>
                            <span
                              className={`font-mono-slate rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                m.media_type === "tv"
                                  ? "bg-sky-500/20 text-sky-300"
                                  : "bg-amber-400/15 text-amber-300"
                              }`}
                            >
                              {m.media_type === "tv" ? "SERIES" : "MOVIE"}
                            </span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Scene Tag */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Type of Fix / Reimagination
            </label>
            <div className="flex flex-wrap gap-2">
              {SCENE_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSceneTag(tag)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    sceneTag === tag
                      ? "bg-amber-400 text-zinc-950"
                      : "border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10"
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Scene Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. How the Climax Should Have Ended"
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>

          {/* YouTube Link */}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              YouTube / YouTube Shorts Link
            </label>
            <input
              type="url"
              required
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://youtube.com/shorts/... or https://youtu.be/..."
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>

          {/* Caption */}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              What did you change & why?
            </label>
            <textarea
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Swapped the BGM, tightened the pacing, and fixed the villain's motivation..."
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-400"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="font-syne flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-sky-400 py-2.5 text-sm font-bold text-zinc-950 transition hover:brightness-110 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Publish to Movie & Reels Feed
          </button>
        </form>
      </div>
    </div>
  );
}
