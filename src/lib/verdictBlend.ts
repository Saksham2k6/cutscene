import { VERDICT_TIERS } from "./constants";

export const ORDERED_VERDICTS = [...VERDICT_TIERS].reverse();

export interface BlendedVerdictResult {
  counts: Record<string, number>;
  total: number;
  realTotal: number;
  baselineTotal: number;
  usedBaseline: boolean;
  score: number; // 1 (lowest) to 6 (highest)
  winner: {
    id: string;
    label: string;
    color: string;
    pct: number;
  } | null;
}

export function getTierScore(tierId: string): number {
  const idx = ORDERED_VERDICTS.findIndex((t) => t.id === tierId);
  return idx === -1 ? 0 : ORDERED_VERDICTS.length - idx;
}

/**
 * Maps a TMDB 0-10 score into a realistic bell curve across the 6 CutScene tiers,
 * capped at 10 baseline votes so real CutScene votes always visibly move the chart.
 */
function getTmdbBaselineCounts(
  voteAverage?: number,
  voteCount?: number
): { counts: Record<string, number>; total: number } {
  if (!voteCount || voteCount < 5 || !voteAverage || voteAverage <= 0) {
    return { counts: {}, total: 0 };
  }

  const tierCount = ORDERED_VERDICTS.length;
  const targetWeight = voteCount >= 100 ? 10 : 6;
  const pos = Math.max(0, Math.min(tierCount - 1, (8.55 - voteAverage) / 0.92));
  const sigma = 0.72;

  const weights = ORDERED_VERDICTS.map((_, i) =>
    Math.exp(-0.5 * Math.pow((i - pos) / sigma, 2))
  );
  const weightSum = weights.reduce((a, b) => a + b, 0);

  const raw = weights.map((w) => Math.round((w / weightSum) * targetWeight));
  const diff = targetWeight - raw.reduce((a, b) => a + b, 0);
  if (diff !== 0) {
    const peakIdx = weights.indexOf(Math.max(...weights));
    raw[peakIdx] = Math.max(0, raw[peakIdx] + diff);
  }

  const counts: Record<string, number> = {};
  ORDERED_VERDICTS.forEach((tier, i) => {
    if (raw[i] > 0) counts[tier.id] = raw[i];
  });

  return { counts, total: targetWeight };
}

/**
 * Blends real Supabase votes with the TMDB baseline in memory (0 DB writes).
 * Automatically switches to 100% real votes once 30+ CutScene users have voted.
 */
export function computeBlendedVerdict(
  realVotes: { tier: string }[],
  voteAverage?: number,
  voteCount?: number
): BlendedVerdictResult {
  const realCounts: Record<string, number> = {};
  for (const v of realVotes) {
    realCounts[v.tier] = (realCounts[v.tier] || 0) + 1;
  }
  const realTotal = realVotes.length;

  const shouldUseBaseline = realTotal < 30;
  const baseline = shouldUseBaseline
    ? getTmdbBaselineCounts(voteAverage, voteCount)
    : { counts: {}, total: 0 };

  const counts: Record<string, number> = {};
  let total = 0;
  let scoreSum = 0;

  for (const tier of ORDERED_VERDICTS) {
    const c = (realCounts[tier.id] || 0) + (baseline.counts[tier.id] || 0);
    if (c > 0) {
      counts[tier.id] = c;
      total += c;
      scoreSum += c * getTierScore(tier.id);
    }
  }

  if (total === 0) {
    return {
      counts: {},
      total: 0,
      realTotal: 0,
      baselineTotal: 0,
      usedBaseline: false,
      score: 0,
      winner: null,
    };
  }

  const [topId, topCount] = Object.entries(counts).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return getTierScore(b[0]) - getTierScore(a[0]);
  })[0];

  const meta = ORDERED_VERDICTS.find((t) => t.id === topId);

  return {
    counts,
    total,
    realTotal,
    baselineTotal: baseline.total,
    usedBaseline: baseline.total > 0,
    score: scoreSum / total,
    winner: meta
      ? {
          id: meta.id,
          label: meta.label,
          color: meta.color,
          pct: Math.round((topCount / total) * 100),
        }
      : null,
  };
}

/**
 * Matches each CutScene Verdict tier to the exact TMDB score window whose
 * bell-curve peak lands on that tier (for Home Page & Menu rating filters).
 */
export function getTmdbRangeForVerdict(
  verdictId: string
): { min: number; max: number } | null {
  const idx = ORDERED_VERDICTS.findIndex((t) => t.id === verdictId);
  if (idx === -1) return null;

  const ranges = [
    { min: 8.1, max: 10 },     // Tier 0 (Masterpiece)
    { min: 7.2, max: 8.08 },   // Tier 1
    { min: 6.3, max: 7.16 },   // Tier 2
    { min: 5.4, max: 6.24 },   // Tier 3
    { min: 4.45, max: 5.32 },  // Tier 4
    { min: 1.0, max: 4.4 },    // Tier 5 (Skippable)
  ];

  return ranges[idx] || null;
}
