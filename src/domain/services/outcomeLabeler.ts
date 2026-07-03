import type { TokenOutcome } from "../entities";

export interface PricePoint {
  price?: number | null;
  liquidity?: number | null;
}

export function labelOutcome(
  firstSeenPrice: number | null | undefined,
  snapshots: PricePoint[],
  profitMultipleThreshold: number,
  minLiquidityThreshold: number
): TokenOutcome {
  if (!firstSeenPrice || firstSeenPrice <= 0 || snapshots.length === 0) {
    return { did2x: false, did3x: false, did5x: false, profitable: false };
  }

  const prices = snapshots.map((snapshot) => snapshot.price).filter((price): price is number => typeof price === "number" && price > 0);
  if (prices.length === 0) return { did2x: false, did3x: false, did5x: false, profitable: false };

  const maxPrice = Math.max(...prices);
  const minPrice = Math.min(...prices);
  const maxReturnMultiple = maxPrice / firstSeenPrice;
  const maxDrawdownPct = ((firstSeenPrice - minPrice) / firstSeenPrice) * 100;
  const liquidityOk = snapshots.every((snapshot) => snapshot.liquidity == null || snapshot.liquidity >= minLiquidityThreshold);

  return {
    maxReturnMultiple,
    maxDrawdownPct: Math.max(0, maxDrawdownPct),
    did2x: maxReturnMultiple >= 2,
    did3x: maxReturnMultiple >= 3,
    did5x: maxReturnMultiple >= 5,
    profitable: maxReturnMultiple >= profitMultipleThreshold && liquidityOk
  };
}
