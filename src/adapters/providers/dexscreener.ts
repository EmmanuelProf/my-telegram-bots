import { z } from "zod";
import type { Chain, NormalizedTokenData } from "../../domain/entities";
import type { MarketDataProvider } from "../../domain/services/enrichToken";
import { retry } from "../../utils/retry";

const PairSchema = z.object({
  chainId: z.string(),
  baseToken: z.object({ address: z.string(), name: z.string().optional(), symbol: z.string().optional() }),
  priceUsd: z.string().optional(),
  fdv: z.number().optional(),
  marketCap: z.number().optional(),
  liquidity: z.object({ usd: z.number().optional() }).optional(),
  volume: z.object({ m5: z.number().optional(), h1: z.number().optional(), h24: z.number().optional() }).optional(),
  txns: z.object({
    m5: z.object({ buys: z.number().optional(), sells: z.number().optional() }).optional()
  }).optional(),
  pairCreatedAt: z.number().optional(),
  boosts: z.object({ active: z.number().optional() }).optional(),
  info: z.unknown().optional()
});

const TokenPairsSchema = z.array(PairSchema);

export class DexscreenerProvider implements MarketDataProvider {
  readonly name = "Dexscreener";

  constructor(private readonly baseUrl: string) {}

  async getToken(address: string, chainHint?: Chain): Promise<NormalizedTokenData | undefined> {
    const url = `${this.baseUrl.replace(/\/$/, "")}/token-pairs/v1/${dexChainPath(chainHint)}/${encodeURIComponent(address)}`;
    const first = await this.fetchPairs(url);
    const pairs = first.length > 0 ? first : await this.fetchPairs(`${this.baseUrl.replace(/\/$/, "")}/latest/dex/tokens/${encodeURIComponent(address)}`);
    const parsed = TokenPairsSchema.safeParse(pairs);
    if (!parsed.success || parsed.data.length === 0) return undefined;
    const best = parsed.data.sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))[0];
    if (!best) return undefined;
    return this.normalizePair(best, address);
  }

  private async fetchPairs(url: string): Promise<unknown[]> {
    return retry(async () => {
      const response = await fetch(url, { headers: { accept: "application/json" } });
      if (!response.ok) throw new Error(`Dexscreener ${response.status}`);
      const json = await response.json<unknown>();
      if (Array.isArray(json)) return json;
      if (json && typeof json === "object" && "pairs" in json) {
        const pairs = (json as { pairs?: unknown }).pairs;
        return Array.isArray(pairs) ? pairs : [];
      }
      return [];
    });
  }

  private normalizePair(pair: z.infer<typeof PairSchema>, requestedAddress: string): NormalizedTokenData {
    const chain = normalizeDexChain(pair.chainId);
    const createdAt = pair.pairCreatedAt ? pair.pairCreatedAt : undefined;
    return {
      chain,
      address: chain === "solana" ? requestedAddress : requestedAddress.toLowerCase(),
      symbol: pair.baseToken.symbol,
      name: pair.baseToken.name,
      priceUsd: pair.priceUsd ? Number(pair.priceUsd) : undefined,
      marketCapUsd: pair.marketCap ?? pair.fdv,
      liquidityUsd: pair.liquidity?.usd,
      volume5mUsd: pair.volume?.m5,
      volume1hUsd: pair.volume?.h1,
      volume24hUsd: pair.volume?.h24,
      buys5m: pair.txns?.m5?.buys,
      sells5m: pair.txns?.m5?.sells,
      ageMinutes: createdAt ? Math.max(0, Math.floor((Date.now() - createdAt) / 60_000)) : undefined,
      boosted: (pair.boosts?.active ?? 0) > 0,
      profiled: Boolean(pair.info),
      source: this.name,
      sourceFields: {
        priceUsd: this.name,
        marketCapUsd: this.name,
        liquidityUsd: this.name,
        volume5mUsd: this.name,
        buys5m: this.name,
        sells5m: this.name
      },
      raw: pair
    };
  }
}

function dexChainPath(chainHint?: Chain): string {
  if (!chainHint) return "solana";
  if (chainHint === "evm") return "ethereum";
  return chainHint;
}

function normalizeDexChain(chainId: string): NormalizedTokenData["chain"] {
  switch (chainId) {
    case "solana":
      return "solana";
    case "ethereum":
      return "ethereum";
    case "bsc":
      return "bsc";
    case "base":
      return "base";
    case "arbitrum":
      return "arbitrum";
    case "polygon":
      return "polygon";
    case "optimism":
      return "optimism";
    case "avalanche":
      return "avalanche";
    default:
      return "evm";
  }
}
