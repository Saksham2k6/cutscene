export const VERDICT_TIERS = [
  { id: "skippable", label: "Skippable", color: "#fb7185", bg: "rgba(251,113,133,0.16)" },
  { id: "one_time", label: "One-Time Watch", color: "#fb923c", bg: "rgba(251,146,60,0.16)" },
  { id: "enjoyable", label: "Enjoyable", color: "#facc15", bg: "rgba(250,204,21,0.16)" },
  { id: "great", label: "Great", color: "#34d399", bg: "rgba(52,211,153,0.16)" },
  { id: "rewatchable", label: "High Rewatchability", color: "#38bdf8", bg: "rgba(56,189,248,0.16)" },
  { id: "masterpiece", label: "Masterpiece", color: "#fcd34d", bg: "rgba(252,211,77,0.22)" },
] as const;

export const CRAFT_CATEGORIES = [
  {
    id: "writing",
    label: "Writing",
    tiers: ["Poor", "Average", "Good", "Brilliant"],
  },
  {
    id: "acting",
    label: "Acting",
    tiers: ["Painful", "Decent", "Solid", "Iconic"],
  },
  {
    id: "casting",
    label: "Casting",
    tiers: ["Miscast", "Works", "Spot-On", "Born for It"],
  },
  {
    id: "bgm",
    label: "BGM / Score",
    tiers: ["Forgettable", "Okay", "Goosebumps", "Legendary"],
  },
  {
    id: "songs",
    label: "Songs",
    tiers: ["Skip", "One-Time", "Playlist Worthy", "Timeless"],
  },
  {
    id: "cinematography",
    label: "Cinematography",
    tiers: ["Shit", "Mid", "Damn Good", "Majestic"],
  },
  {
    id: "loopholes",
    label: "Plot Holes",
    tiers: ["Whole Movie is a Hole", "Many", "Not Much", "Nothing to Find"],
  },
] as const;

export const TIER_COLORS = ["#fb7185", "#fb923c", "#38bdf8", "#f5c542"];

export const SCENE_TAGS = [
  "Climax Fix",
  "Alternate Ending",
  "New BGM / Rescore",
  "Tighter Recut",
  "Acted Skit",
  "AI Scene",
];

export const CINEMA_STICKERS = [
  "ABSOLUTE CINEMA",
  "PURE GOOSEBUMPS",
  "WHO WROTE THIS?!",
  "PLOT HOLE ALERT",
  "BGM CARRIED",
  "OSCAR SNUB",
  "COOKED HARD",
  "SKIP IT",
];

export const GENRE_MAP: Record<number, string> = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  18: "Drama",
  14: "Fantasy",
  27: "Horror",
  9648: "Mystery",
  10749: "Romance",
  878: "Sci-Fi",
  53: "Thriller",
};

// Dual-tone luxury palettes dynamically matched to each movie
const PALETTES = [
  { accent1: "#f5c542", accent2: "#38bdf8" }, // Electric Gold + Cosmic Cyan
  { accent1: "#fb7185", accent2: "#f59e0b" }, // Crimson Ember + Solar Gold
  { accent1: "#a78bfa", accent2: "#2dd4bf" }, // Gotham Violet + Acid Teal
  { accent1: "#f43f5e", accent2: "#22d3ee" }, // Neon Magenta + Cyber Cyan
  { accent1: "#fb923c", accent2: "#c084fc" }, // Desert Spice + Royal Orchid
  { accent1: "#34d399", accent2: "#38bdf8" }, // Emerald Pulse + Sky Glow
];

export function getMoviePalette(movieId: number) {
  return PALETTES[Math.abs(movieId) % PALETTES.length];
}

export function extractYouTubeId(url: string): string | null {
  const regExp =
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;
  const match = url.match(regExp);
  return match ? match[1] : null;
}
