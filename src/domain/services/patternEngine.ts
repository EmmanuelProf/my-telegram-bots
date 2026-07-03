import type { MessageFeatures, NormalizedTokenData, TokenOutcome } from "../entities";

export interface PatternInput {
  token: Partial<NormalizedTokenData>;
  features: Partial<MessageFeatures>;
  outcome?: TokenOutcome;
}

export interface PatternStat {
  patternKey: string;
  patternType: string;
  sampleSize: number;
  winners: number;
  losers: number;
  winRate: number;
  avgMaxReturnMultiple?: number;
  medianMaxReturnMultiple?: number;
  stats: Record<string, unknown>;
}

export function marketCapBand(value?: number): string {
  if (value == null) return "unknown";
  if (value < 50_000) return "<50k";
  if (value < 250_000) return "50k-250k";
  if (value < 1_000_000) return "250k-1m";
  return "1m+";
}

export function liquidityBand(value?: number): string {
  if (value == null) return "unknown";
  if (value < 10_000) return "<10k";
  if (value < 50_000) return "10k-50k";
  if (value < 250_000) return "50k-250k";
  return "250k+";
}

export function ageBand(minutes?: number): string {
  if (minutes == null) return "unknown";
  if (minutes < 15) return "<15m";
  if (minutes < 60) return "15m-60m";
  if (minutes < 360) return "1h-6h";
  return "6h+";
}

export function buySellBand(buys?: number, sells?: number): string {
  if (buys == null || sells == null) return "unknown";
  if (sells === 0) return "no-sells";
  const ratio = buys / sells;
  if (ratio < 1) return "<1";
  if (ratio < 2) return "1to2";
  if (ratio < 4) return "2to4";
  return "4+";
}

export function concentrationBand(top10Pct?: number): string {
  if (top10Pct == null) return "unknown";
  if (top10Pct < 20) return "<20";
  if (top10Pct < 35) return "20-35";
  if (top10Pct < 50) return "35-50";
  return "50+";
}

export function buildPatternKey(input: PatternInput): string {
  const token = input.token;
  return [
    `chain=${token.chain ?? "unknown"}`,
    `mc=${marketCapBand(token.marketCapUsd)}`,
    `liq=${liquidityBand(token.liquidityUsd)}`,
    `age=${ageBand(token.ageMinutes)}`,
    `buySell=${buySellBand(token.buys5m, token.sells5m)}`,
    `top10=${concentrationBand(token.top10Pct)}`,
    `boosted=${token.boosted === true}`,
    `cto=${input.features.hasCto === true}`,
    `smart=${input.features.hasSmartMoney === true}`,
    `kol=${input.features.hasKol === true}`
  ].join("|");
}

export function aggregatePatterns(inputs: PatternInput[]): PatternStat[] {
  const grouped = new Map<string, PatternInput[]>();
  for (const input of inputs) {
    const key = buildPatternKey(input);
    grouped.set(key, [...(grouped.get(key) ?? []), input]);
  }

  return [...grouped.entries()].map(([patternKey, rows]) => {
    const winners = rows.filter((row) => row.outcome?.profitable).length;
    const losers = rows.length - winners;
    const returns = rows
      .map((row) => row.outcome?.maxReturnMultiple)
      .filter((value): value is number => typeof value === "number");
    return {
      patternKey,
      patternType: "token_first_seen",
      sampleSize: rows.length,
      winners,
      losers,
      winRate: rows.length === 0 ? 0 : winners / rows.length,
      avgMaxReturnMultiple: average(returns),
      medianMaxReturnMultiple: median(returns),
      stats: { returns }
    };
  });
}

function average(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function median(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const upper = sorted[mid];
  if (upper == null) return undefined;
  if (sorted.length % 2 === 1) return upper;
  const lower = sorted[mid - 1] ?? upper;
  return (lower + upper) / 2;
}
