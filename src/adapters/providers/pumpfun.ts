import { z } from "zod";
import type { LaunchpadTokenInfo } from "../../domain/entities";
import { retry } from "../../utils/retry";

const PumpFunCoinSchema = z.object({
  mint: z.string().optional(),
  name: z.string().optional(),
  symbol: z.string().optional(),
  description: z.string().optional(),
  image_uri: z.string().optional(),
  metadata_uri: z.string().optional(),
  twitter: z.string().optional(),
  telegram: z.string().optional(),
  website: z.string().optional(),
  creator: z.string().optional(),
  created_timestamp: z.number().optional(),
  complete: z.boolean().optional(),
  market_cap: z.number().optional(),
  usd_market_cap: z.number().optional(),
  reply_count: z.number().optional()
}).passthrough();

export class PumpFunProvider {
  readonly name = "Pump.fun";

  constructor(private readonly baseUrl: string, private readonly apiToken?: string) {}

  async getCoin(mint: string): Promise<LaunchpadTokenInfo | undefined> {
    if (!this.apiToken) return undefined;
    const url = `${this.baseUrl.replace(/\/$/, "")}/coins/${encodeURIComponent(mint)}?sync=true`;
    const response = await retry(async () => fetch(url, {
      headers: {
        accept: "application/json",
        authorization: `Bearer ${this.apiToken}`
      }
    }));
    if (response.status === 404) return undefined;
    if (!response.ok) throw new Error(`Pump.fun ${response.status}`);
    const parsed = PumpFunCoinSchema.safeParse(await response.json<unknown>());
    if (!parsed.success) return undefined;
    const coin = parsed.data;
    return {
      source: this.name,
      mint: coin.mint ?? mint,
      name: coin.name,
      symbol: coin.symbol,
      description: coin.description,
      imageUri: coin.image_uri,
      creator: coin.creator,
      createdTimestamp: coin.created_timestamp,
      complete: coin.complete,
      marketCapSol: coin.market_cap,
      marketCapUsd: coin.usd_market_cap,
      replyCount: coin.reply_count,
      twitter: coin.twitter,
      telegram: coin.telegram,
      website: coin.website,
      raw: coin
    };
  }
}
