import type { Chain, WalletSummary } from "../entities";

export interface WalletDataProvider {
  name: string;
  getWallet(address: string, chainHint?: Chain): Promise<WalletSummary | undefined>;
}

export async function enrichWallet(address: string, chainHint: Chain | undefined, providers: WalletDataProvider[]): Promise<WalletSummary | undefined> {
  for (const provider of providers) {
    const summary = await provider.getWallet(address, chainHint);
    if (summary) return summary;
  }
  return undefined;
}
