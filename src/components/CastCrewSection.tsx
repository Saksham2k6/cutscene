"use client";

import { useMemo, useState } from "react";
import { Clapperboard, Users } from "lucide-react";
import { TMDB_IMG, type TmdbCastMember, type TmdbCrewMember } from "@/lib/tmdb";

interface PersonItem {
  id: number;
  name: string;
  role: string;
  badge?: string;
  profile_path: string | null;
}

const KEY_CREW_PRIORITY: { match: string[]; badge: string; label: string }[] = [
  { match: ["Director"], badge: "DIRECTOR", label: "Director" },
  {
    match: ["Screenplay", "Writer", "Story", "Teleplay"],
    badge: "WRITER",
    label: "Writer",
  },
  {
    match: ["Original Music Composer", "Music", "Composer"],
    badge: "MUSIC / BGM",
    label: "Music",
  },
  {
    match: ["Director of Photography", "Cinematography"],
    badge: "CINEMATOGRAPHY",
    label: "Cinematographer",
  },
  { match: ["Casting"], badge: "CASTING", label: "Casting" },
  { match: ["Editor"], badge: "EDITOR", label: "Editor" },
  { match: ["Producer", "Executive Producer"], badge: "PRODUCER", label: "Producer" },
];

function PersonCard({ person }: { person: PersonItem }) {
  const [broken, setBroken] = useState(false);

  const initials = person.name
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="glass-panel group overflow-hidden rounded-2xl transition duration-300 hover:-translate-y-1 hover:border-white/30">
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-zinc-900">
        {person.profile_path && !broken ? (
          <img
            src={`${TMDB_IMG}/w342${person.profile_path}`}
            alt={person.name}
            loading="lazy"
            onError={() => setBroken(true)}
            className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800 via-zinc-900 to-black">
            <span className="font-display text-3xl font-extrabold text-zinc-500">
              {initials}
            </span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />

        {person.badge && (
          <span className="font-mono-slate absolute left-2 top-2 rounded-full bg-amber-400/95 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-950 shadow">
            {person.badge}
          </span>
        )}
      </div>

      <div className="p-3">
        <p className="line-clamp-1 text-sm font-bold text-white group-hover:text-amber-300">
          {person.name}
        </p>
        <p className="mt-0.5 line-clamp-2 text-xs text-zinc-400">{person.role}</p>
      </div>
    </div>
  );
}

export default function CastCrewSection({
  mediaType,
  createdBy,
  cast,
  crew,
}: {
  mediaType: "movie" | "tv";
  createdBy?: { id: number; name: string; profile_path?: string | null }[];
  cast: TmdbCastMember[];
  crew: TmdbCrewMember[];
}) {
  const [showAllCast, setShowAllCast] = useState(false);

  // Build deduplicated Key Crew (Director, Writers, Music, Cinematographer, Casting, Producers)
  const keyCrew = useMemo<PersonItem[]>(() => {
    const map = new Map<
      number,
      { id: number; name: string; roles: string[]; badge: string; profile_path: string | null }
    >();

    if (mediaType === "tv" && createdBy?.length) {
      for (const c of createdBy) {
        map.set(c.id, {
          id: c.id,
          name: c.name,
          roles: ["Series Creator"],
          badge: "CREATOR",
          profile_path: c.profile_path ?? null,
        });
      }
    }

    for (const tier of KEY_CREW_PRIORITY) {
      const matches = crew.filter((member) => tier.match.includes(member.job));
      for (const m of matches.slice(0, 3)) {
        const existing = map.get(m.id);
        if (existing) {
          if (!existing.roles.includes(m.job)) existing.roles.push(m.job);
          if (!existing.profile_path && m.profile_path) {
            existing.profile_path = m.profile_path;
          }
        } else {
          map.set(m.id, {
            id: m.id,
            name: m.name,
            roles: [m.job],
            badge: tier.badge,
            profile_path: m.profile_path ?? null,
          });
        }
      }
    }

    return Array.from(map.values())
      .slice(0, 12)
      .map((p) => ({
        id: p.id,
        name: p.name,
        role: p.roles.slice(0, 2).join(" · "),
        badge: p.badge,
        profile_path: p.profile_path,
      }));
  }, [createdBy, crew, mediaType]);

  const castList = useMemo<PersonItem[]>(
    () =>
      cast.map((actor) => ({
        id: actor.id,
        name: actor.name,
        role: actor.character || "Cast",
        profile_path: actor.profile_path,
      })),
    [cast]
  );

  const visibleCast = showAllCast ? castList : castList.slice(0, 12);

  if (keyCrew.length === 0 && castList.length === 0) {
    return (
      <div className="glass-panel rounded-3xl p-10 text-center text-sm text-zinc-400">
        Cast &amp; crew credits are not available for this title yet.
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* KEY CREW GRID */}
      {keyCrew.length > 0 && (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Clapperboard className="h-5 w-5 text-amber-400" />
              <h2 className="font-display hero-text-shadow text-2xl font-bold text-white">
                Key Crew
              </h2>
            </div>
            <span className="font-mono-slate text-xs text-zinc-400">
              {keyCrew.length} credits
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {keyCrew.map((person) => (
              <PersonCard key={`crew-${person.id}`} person={person} />
            ))}
          </div>
        </div>
      )}

      {/* STARRING CAST GRID */}
      {castList.length > 0 && (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-sky-400" />
              <h2 className="font-display hero-text-shadow text-2xl font-bold text-white">
                Starring Cast
              </h2>
            </div>

            {castList.length > 12 && (
              <button
                onClick={() => setShowAllCast((v) => !v)}
                className="font-syne rounded-full border border-white/15 bg-black/50 px-3.5 py-1 text-xs font-bold text-amber-300 transition hover:bg-white/10"
              >
                {showAllCast ? "Show Less" : `Show All (${castList.length})`}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {visibleCast.map((person) => (
              <PersonCard key={`cast-${person.id}`} person={person} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
