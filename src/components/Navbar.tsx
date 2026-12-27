"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Award,
  Bookmark,
  Clapperboard,
  Compass,
  Film,
  LogOut,
  Menu,
  Plus,
  Star,
  Tag,
  Tv,
  User as UserIcon,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { GENRE_MAP, VERDICT_TIERS } from "@/lib/constants";
import type { User } from "@supabase/supabase-js";
import { AuthModal, PostSceneModal } from "./Modals";

const ORDERED_VERDICTS = [...VERDICT_TIERS].reverse();

export default function Navbar() {
  const pathname = usePathname();
  const supabase = createClient();
  const [user, setUser] = useState<User | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [menuOpenPath, setMenuOpenPath] = useState<string | null>(null);
  const menuOpen = menuOpenPath === pathname;
  const setMenuOpen = (open: boolean) => setMenuOpenPath(open ? pathname : null);
  const [presetMovie, setPresetMovie] = useState<{
    id: number;
    media_type?: "movie" | "tv";
    title: string;
    poster_path: string | null;
    backdrop_path: string | null;
  } | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    const onOpenAuth = () => setAuthOpen(true);
    const onOpenPost = (e: Event) => {
      const custom = e as CustomEvent;
      setPresetMovie(custom.detail || null);
      setPostOpen(true);
    };

    window.addEventListener("cutscene:open-auth", onOpenAuth);
    window.addEventListener("cutscene:open-post-scene", onOpenPost);
    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener("cutscene:open-auth", onOpenAuth);
      window.removeEventListener("cutscene:open-post-scene", onOpenPost);
    };
  }, [supabase]);

  const username =
    user?.user_metadata?.username || user?.email?.split("@")[0] || "Member";

  function openPostScene() {
    setMenuOpen(false);
    if (!user) {
      setAuthOpen(true);
    } else {
      setPresetMovie(null);
      setPostOpen(true);
    }
  }

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-black/65 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          {/* Upper-Left Menu Button + Wordmark */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              className="rounded-xl border border-white/15 bg-white/5 p-2 text-zinc-200 transition hover:bg-white/15 hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/" className="flex items-center gap-2">
              <span className="font-syne text-gradient-brand text-xl font-extrabold tracking-tight sm:text-2xl">
                CUTSCENE
              </span>
            </Link>
          </div>

          {/* Center Tabs */}
          <nav className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/5 p-1 sm:flex">
            <Link
              href="/"
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                pathname === "/"
                  ? "bg-white text-zinc-950"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              <Compass className="h-4 w-4" />
              <span>Explore</span>
            </Link>
            <Link
              href="/reels"
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                pathname.startsWith("/reels")
                  ? "bg-white text-zinc-950"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              <Clapperboard className="h-4 w-4" />
              <span>Reels</span>
            </Link>
            <Link
              href="/profile"
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
                pathname.startsWith("/profile")
                  ? "bg-white text-zinc-950"
                  : "text-zinc-300 hover:text-white"
              }`}
            >
              <UserIcon className="h-4 w-4" />
              <span>Profile</span>
            </Link>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={openPostScene}
              className="font-syne flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-3.5 py-1.5 text-xs font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 sm:px-4 sm:text-sm"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span className="hidden sm:inline">Post Scene</span>
            </button>

            {user ? (
              <div className="flex items-center gap-1 rounded-full border border-white/15 bg-white/5 py-1 pl-3 pr-1.5">
                <Link
                  href="/profile"
                  className="max-w-[95px] truncate text-xs font-semibold text-zinc-100 transition hover:text-amber-300"
                >
                  @{username}
                </Link>
                <button
                  onClick={() => supabase.auth.signOut()}
                  title="Sign Out"
                  className="rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAuthOpen(true)}
                className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15 sm:text-sm"
              >
                <UserIcon className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Upper-Left Slide-Out Navigation Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />

          <aside className="glass-panel relative z-10 flex h-full w-80 max-w-[85vw] flex-col p-5 shadow-2xl">
            {/* Drawer Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-white/10 pb-4">
              <span className="font-syne text-gradient-brand text-xl font-extrabold">
                CUTSCENE
              </span>
              <button
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="rounded-full p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="mt-4 flex-1 space-y-6 overflow-y-auto pr-1">
              {/* User Card */}
              <div className="rounded-2xl border border-white/10 bg-black/45 p-3.5">
                {user ? (
                  <Link
                    href="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="group flex items-center gap-3"
                  >
                    <div className="font-syne flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-sm font-extrabold uppercase text-zinc-950">
                      {username.slice(0, 2)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white group-hover:text-amber-300">
                        @{username}
                      </p>
                      <p className="text-[11px] text-zinc-400">Open full profile →</p>
                    </div>
                  </Link>
                ) : (
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setAuthOpen(true);
                    }}
                    className="font-syne w-full rounded-xl bg-white py-2 text-xs font-bold text-zinc-950 hover:bg-amber-300"
                  >
                    Sign In / Join CutScene
                  </button>
                )}
              </div>

              {/* 1. Browse Movies & Series */}
              <div>
                <p className="font-mono-slate px-2 pb-1.5 text-[10px] uppercase tracking-widest text-zinc-400">
                  Browse Catalog
                </p>
                <div className="space-y-1">
                  <Link
                    href="/"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
                  >
                    <Compass className="h-4 w-4 text-amber-400" />
                    Explore All
                  </Link>
                  <Link
                    href="/?type=movie"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
                  >
                    <Film className="h-4 w-4 text-orange-400" />
                    Movies
                  </Link>
                  <Link
                    href="/?type=tv"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
                  >
                    <Tv className="h-4 w-4 text-sky-400" />
                    Web Series &amp; TV
                  </Link>
                  <Link
                    href="/reels"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-zinc-200 transition hover:bg-white/10 hover:text-white"
                  >
                    <Clapperboard className="h-4 w-4 text-rose-400" />
                    Reimagined Reels
                  </Link>
                </div>
              </div>

              {/* 2. CutScene Community Ratings */}
              <div>
                <div className="flex items-center justify-between px-2 pb-2">
                  <p className="font-mono-slate flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-amber-300">
                    <Award className="h-3.5 w-3.5" />
                    By CutScene Rating
                  </p>
                  <Link
                    href="/?sort=top_rated"
                    onClick={() => setMenuOpen(false)}
                    className="text-[10px] font-semibold text-zinc-300 hover:text-amber-300"
                  >
                    Top Rated →
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ORDERED_VERDICTS.map((tier) => (
                    <Link
                      key={tier.id}
                      href={`/?verdict=${tier.id}`}
                      onClick={() => setMenuOpen(false)}
                      className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
                        tier.id === "masterpiece"
                          ? "badge-masterpiece col-span-2 justify-center shadow-md"
                          : "border border-white/10 bg-black/40 text-zinc-200 hover:border-white/30 hover:bg-white/10"
                      }`}
                    >
                      {tier.id !== "masterpiece" && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: tier.color }}
                        />
                      )}
                      <span className="truncate">{tier.label}</span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* 3. Genres */}
              <div>
                <p className="font-mono-slate flex items-center gap-1.5 px-2 pb-2 text-[10px] uppercase tracking-widest text-zinc-400">
                  <Tag className="h-3.5 w-3.5" />
                  Genres
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(GENRE_MAP).map(([id, name]) => (
                    <Link
                      key={id}
                      href={`/?genre=${id}`}
                      onClick={() => setMenuOpen(false)}
                      className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-zinc-200 transition hover:border-amber-400/50 hover:bg-amber-400/15 hover:text-amber-200"
                    >
                      {name}
                    </Link>
                  ))}
                  <Link
                    href="/?genre=adult"
                    onClick={() => setMenuOpen(false)}
                    className="rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-xs font-bold text-rose-200 transition hover:border-rose-400 hover:bg-rose-500/30"
                  >
                    Erotica &amp; 18+
                  </Link>
                </div>
              </div>

              {/* 4. Your Library — Split by Movies & Series */}
              <div>
                <p className="font-mono-slate px-2 pb-1.5 text-[10px] uppercase tracking-widest text-zinc-400">
                  Your Movies
                </p>
                <div className="space-y-1">
                  <Link
                    href="/profile?tab=rated&media=movie"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <Star className="h-3.5 w-3.5 text-amber-300" />
                    Rated Movies
                  </Link>
                  <Link
                    href="/profile?tab=watchlist&media=movie"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <Bookmark className="h-3.5 w-3.5 text-emerald-400" />
                    Movie Watchlist
                  </Link>
                </div>

                <p className="font-mono-slate px-2 pb-1.5 pt-4 text-[10px] uppercase tracking-widest text-zinc-400">
                  Your Series
                </p>
                <div className="space-y-1">
                  <Link
                    href="/profile?tab=rated&media=tv"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <Star className="h-3.5 w-3.5 text-sky-400" />
                    Rated Series
                  </Link>
                  <Link
                    href="/profile?tab=watchlist&media=tv"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <Bookmark className="h-3.5 w-3.5 text-teal-400" />
                    Series Watchlist
                  </Link>
                  <Link
                    href="/profile?tab=reels"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white"
                  >
                    <Clapperboard className="h-3.5 w-3.5 text-rose-400" />
                    My Uploaded Reels
                  </Link>
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="mt-4 shrink-0 space-y-2 border-t border-white/10 pt-4">
              <button
                onClick={openPostScene}
                className="font-syne flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 py-2.5 text-xs font-bold text-zinc-950 hover:brightness-110"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
                Post Reimagined Scene
              </button>
              {user && (
                <button
                  onClick={() => {
                    supabase.auth.signOut();
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/10 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
      <PostSceneModal
        open={postOpen}
        onClose={() => setPostOpen(false)}
        user={user}
        presetMovie={presetMovie}
      />
    </>
  );
}
