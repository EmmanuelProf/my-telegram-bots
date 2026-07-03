import type { Chain, WalletSummary } from "../../domain/entities";
import type { ChainEventProvider } from "./interfaces";
import type { WalletDataProvider } from "../../domain/services/enrichWallet";

export class HeliusProvider implements ChainEventProvider, WalletDataProvider {
  readonly name = "Helius";

  constructor(private readonly baseUrl: string, private readonly apiKey?: string) {}

  async getWallet(address: string, chainHint?: Chain): Promise<WalletSummary | undefined> {
    if (!this.apiKey || chainHint !== "solana") return undefined;
    return {
      chain: "solana",
      address,
      recentActivity: "Helius is configured for Solana event monitoring; wallet PnL is not claimed by this MVP.",
      source: this.name
    };
  }

  webhookManagementUrl(): string | undefined {
    if (!this.apiKey) return undefined;
    return `${this.baseUrl.replace(/\/$/, "")}/v0/webhooks?api-key=${this.apiKey}`;
  }
}
