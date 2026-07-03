export type Chain = "solana" | "evm" | "ethereum" | "bsc" | "base" | "arbitrum" | "polygon" | "optimism" | "avalanche";
export type AssetType = "token" | "wallet";

export interface DetectedAddress {
  address: string;
  chain: Chain;
  kind: AssetType | "unknown";
  confidence: number;
  raw: string;
}

export interface MessageFeatures {
  urls: string[];
  mentions: string[];
  keywords: string[];
  sentimentFlags: string[];
  hasCto: boolean;
  hasSmartMoney: boolean;
  hasKol: boolean;
}

export interface ParsedMessage {
  text: string;
  addresses: DetectedAddress[];
  walletMentions: DetectedAddress[];
  urls: string[];
  mentions: string[];
  features: MessageFeatures;
}

export interface NormalizedTokenData {
  chain: Chain;
  address: string;
  symbol?: string;
  name?: string;
  priceUsd?: number;
  marketCapUsd?: number;
  liquidityUsd?: number;
  volume5mUsd?: number;
  volume1hUsd?: number;
  volume24hUsd?: number;
  buys5m?: number;
  sells5m?: number;
  holders?: number;
  ageMinutes?: number;
  boosted?: boolean;
  trending?: boolean;
  profiled?: boolean;
  top10Pct?: number;
  creatorHoldPct?: number;
  source: string;
  sourceFields: Record<string, string>;
  raw: unknown;
}

export interface WalletSummary {
  chain: Chain;
  address: string;
  recentActivity?: string;
  source: string;
  raw?: unknown;
}

export type SolanaAccountKind = "token_mint" | "token_account" | "wallet" | "program" | "unknown" | "not_found";

export interface SolanaAccountInfo {
  address: string;
  kind: SolanaAccountKind;
  owner?: string;
  executable?: boolean;
  lamports?: number;
  tokenSymbol?: string;
  source: string;
}

export interface LaunchpadTokenInfo {
  source: string;
  mint: string;
  name?: string;
  symbol?: string;
  description?: string;
  imageUri?: string;
  creator?: string;
  createdTimestamp?: number;
  complete?: boolean;
  marketCapSol?: number;
  marketCapUsd?: number;
  replyCount?: number;
  twitter?: string;
  telegram?: string;
  website?: string;
  raw: unknown;
}

export interface TokenOutcome {
  maxReturnMultiple?: number;
  maxDrawdownPct?: number;
  did2x: boolean;
  did3x: boolean;
  did5x: boolean;
  profitable: boolean;
}

export interface RiskFlag {
  level: "red" | "yellow";
  label: string;
  detail: string;
}

export interface ProviderContext {
  birdeyeApiKey?: string;
  heliusApiKey?: string;
}
