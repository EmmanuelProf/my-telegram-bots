import type { Chain, NormalizedTokenData } from "../entities";

export interface MarketDataProvider {
  name: string;
  getToken(address: string, chainHint?: Chain): Promise<NormalizedTokenData | undefined>;
}

export async function enrichToken(address: string, chainHint: Chain | undefined, providers: MarketDataProvider[]): Promise<NormalizedTokenData | undefined> {
  const responses = await Promise.allSettled(providers.map((provider) => provider.getToken(address, chainHint)));
  const data = responses
    .filter((response): response is PromiseFulfilledResult<NormalizedTokenData | undefined> => response.status === "fulfilled")
    .map((response) => response.value)
    .filter((value): value is NormalizedTokenData => Boolean(value));

  if (data.length === 0) return undefined;
  return mergeTokenData(data);
}

export function mergeTokenData(items: NormalizedTokenData[]): NormalizedTokenData {
  const [first, ...rest] = items;
  if (!first) throw new Error("Cannot merge empty token data");
  return rest.reduce<NormalizedTokenData>((merged, next) => ({
    ...merged,
    symbol: merged.symbol ?? next.symbol,
    name: merged.name ?? next.name,
    priceUsd: merged.priceUsd ?? next.priceUsd,
    marketCapUsd: merged.marketCapUsd ?? next.marketCapUsd,
    liquidityUsd: merged.liquidityUsd ?? next.liquidityUsd,
    volume5mUsd: merged.volume5mUsd ?? next.volume5mUsd,
    volume1hUsd: merged.volume1hUsd ?? next.volume1hUsd,
    volume24hUsd: merged.volume24hUsd ?? next.volume24hUsd,
    buys5m: merged.buys5m ?? next.buys5m,
    sells5m: merged.sells5m ?? next.sells5m,
    holders: merged.holders ?? next.holders,
    ageMinutes: merged.ageMinutes ?? next.ageMinutes,
    boosted: merged.boosted ?? next.boosted,
    trending: merged.trending ?? next.trending,
    profiled: merged.profiled ?? next.profiled,
    top10Pct: merged.top10Pct ?? next.top10Pct,
    creatorHoldPct: merged.creatorHoldPct ?? next.creatorHoldPct,
    source: `${merged.source},${next.source}`,
    sourceFields: { ...next.sourceFields, ...merged.sourceFields },
    raw: { sources: [merged.raw, next.raw] }
  }), first);
}
