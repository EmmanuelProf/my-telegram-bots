import { z } from "zod";
import type { Chain, NormalizedTokenData, WalletSummary } from "../../domain/entities";
import type { MarketDataProvider } from "../../domain/services/enrichToken";
import type { WalletDataProvider } from "../../domain/services/enrichWallet";
import { retry } from "../../utils/retry";

const OverviewSchema = z.object({
  success: z.boolean().optional(),
  data: z.object({
    address: z.string().optional(),
    symbol: z.string().optional(),
    name: z.string().optional(),
    price: z.number().optional(),
    mc: z.number().optional(),
    marketCap: z.number().optional(),
    liquidity: z.number().optional(),
    v5mUSD: z.number().optional(),
    v1hUSD: z.number().optional(),
    v24hUSD: z.number().optional(),
    holder: z.number().optional(),
    numberMarkets: z.number().optional()
  }).passthrough().optional()
});

export class BirdeyeProvider implements MarketDataProvider, WalletDataProvider {
  readonly name = "Birdeye";

  constructor(private readonly baseUrl: string, private readonly apiKey?: string) {}

  async getToken(address: string, chainHint?: Chain): Promise<NormalizedTokenData | undefined> {
    const apiKey = this.apiKey;
    if (!apiKey) return undefined;
    const chain = chainHint === "solana" ? "solana" : chainHint === "bsc" ? "bsc" : "ethereum";
    const url = `${this.baseUrl.replace(/\/$/, "")}/defi/token_overview?address=${encodeURIComponent(address)}`;
    const response = await retry(async () => fetch(url, {
      headers: {
        accept: "application/json",
        "x-chain": chain,
        "X-API-KEY": apiKey
      }
    }));
    if (!response.ok) throw new Error(`Birdeye ${response.status}`);
    const parsed = OverviewSchema.safeParse(await response.json<unknown>());
    if (!parsed.success || !parsed.data.data) return undefined;
    const data = parsed.data.data;
    return {
      chain: chainHint ?? "solana",
      address: chainHint === "solana" ? address : address.toLowerCase(),
      symbol: data.symbol,
      name: data.name,
      priceUsd: data.price,
      marketCapUsd: data.mc ?? data.marketCap,
      liquidityUsd: data.liquidity,
      volume5mUsd: data.v5mUSD,
      volume1hUsd: data.v1hUSD,
      volume24hUsd: data.v24hUSD,
      holders: data.holder,
      source: this.name,
      sourceFields: {
        priceUsd: this.name,
        marketCapUsd: this.name,
        liquidityUsd: this.name,
        holders: this.name
      },
      raw: parsed.data
    };
  }

  async getWallet(address: string, chainHint?: Chain): Promise<WalletSummary | undefined> {
    if (!this.apiKey) return undefined;
    return {
      chain: chainHint ?? "solana",
      address: chainHint === "solana" ? address : address.toLowerCase(),
      recentActivity: "Wallet API configured; detailed wallet PnL is intentionally not inferred in MVP.",
      source: this.name
    };
  }
}
