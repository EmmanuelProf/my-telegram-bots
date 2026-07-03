import type { LaunchpadTokenInfo, NormalizedTokenData, RiskFlag, SolanaAccountInfo } from "../domain/entities";
import { ageBand, buySellBand, concentrationBand, liquidityBand, marketCapBand } from "../domain/services/patternEngine";

export function escapeMarkdown(value: string): string {
  return value.replace(/[_*[\]()~`>#+\-=|{}.!]/g, "\\$&");
}

export function money(value?: number): string {
  if (value == null || Number.isNaN(value)) return "insufficient data";
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}m`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}k`;
  if (value >= 1) return `$${value.toFixed(2)}`;
  return `$${value.toPrecision(3)}`;
}

export function numberOrUnknown(value?: number): string {
  return value == null ? "insufficient data" : String(value);
}

export function formatScan(token: NormalizedTokenData, flags: RiskFlag[], insight?: string): string {
  const title = token.symbol ? `${token.symbol}${token.name ? ` / ${token.name}` : ""}` : token.address;
  const risk = flags.length === 0 ? "✅ No major simple flags found." : flags.map(formatRiskFlag).join("\n");
  const buysSells = `${numberOrUnknown(token.buys5m)} buys / ${numberOrUnknown(token.sells5m)} sells`;
  return [
    `🧠 Pattern Alpha Scan`,
    ``,
    `🪙 ${title}`,
    `🔗 Chain: ${chainLabel(token.chain)}`,
    `📡 Source: ${token.source}`,
    "",
    `📊 Market`,
    `• Price: ${money(token.priceUsd)}`,
    `• Market cap: ${money(token.marketCapUsd)}`,
    `• Liquidity: ${money(token.liquidityUsd)}`,
    `• Volume: 5m ${money(token.volume5mUsd)} | 1h ${money(token.volume1hUsd)} | 24h ${money(token.volume24hUsd)}`,
    "",
    `⚡ Activity`,
    `• 5m flow: ${buysSells}`,
    `• Age: ${formatAge(token.ageMinutes)}`,
    `• Holders: ${numberOrUnknown(token.holders)}`,
    `• Boosted: ${yesNo(token.boosted)}`,
    "",
    `🚩 Risk Flags`,
    risk,
    "",
    `🧩 Pattern Snapshot`,
    `• MC band: ${marketCapBand(token.marketCapUsd)}`,
    `• Liquidity band: ${liquidityBand(token.liquidityUsd)}`,
    `• Age band: ${ageBand(token.ageMinutes)}`,
    `• Buy/Sell band: ${buySellBand(token.buys5m, token.sells5m)}`,
    `• Top holder band: ${concentrationBand(token.top10Pct)}`,
    "",
    `🤖 Insight`,
    insight ?? "insufficient data",
    "",
    `⚠️ Analysis only. No trade execution or profit guarantee.`
  ].join("\n");
}

export function formatNoMarketSolanaScan(account: SolanaAccountInfo, launchpad?: LaunchpadTokenInfo, insight?: string): string {
  return [
    `🧠 Pattern Alpha Scan`,
    ``,
    `🔎 ${account.address}`,
    `🔗 Chain: Solana`,
    `📡 Source: ${sourceList(["Dexscreener", account.source, launchpad?.source])}`,
    "",
    `📊 Market`,
    `• No verified Dexscreener market pair found yet.`,
    `• Launchpad market cap: ${money(launchpad?.marketCapUsd)}`,
    `• Bonding complete: ${yesNo(launchpad?.complete)}`,
    `• Liquidity: insufficient data`,
    "",
    `🧾 Account`,
    `• Type: ${solanaKindLabel(account.kind)}`,
    `• Symbol: ${launchpad?.symbol ?? account.tokenSymbol ?? "insufficient data"}`,
    `• Name: ${launchpad?.name ?? "insufficient data"}`,
    `• Owner: ${account.owner ?? "insufficient data"}`,
    `• Executable: ${yesNo(account.executable)}`,
    "",
    `🚀 Launchpad Intel`,
    ...formatLaunchpadRows(launchpad),
    "",
    `🤖 Insight`,
    insight ?? "insufficient data",
    "",
    `💡 What this means`,
    explanationForSolanaKind(account.kind),
    "",
    `⚠️ Analysis only. No trade execution or profit guarantee.`
  ].join("\n");
}

export function formatNoMarketScan(address: string, chain: string): string {
  return [
    `🧠 Pattern Alpha Scan`,
    ``,
    `🔎 ${address}`,
    `🔗 Chain: ${chainLabel(chain)}`,
    `📡 Source: Dexscreener`,
    "",
    `📊 Market`,
    `• No verified market pair found yet.`,
    `• Price: insufficient data`,
    `• Liquidity: insufficient data`,
    `• Market cap: insufficient data`,
    "",
    `💡 What this means`,
    `This can happen when the address is a wallet, a very new token, an unsupported chain, or a token that providers have not indexed yet.`,
    "",
    `⚠️ Analysis only. No trade execution or profit guarantee.`
  ].join("\n");
}

function formatRiskFlag(flag: RiskFlag): string {
  const icon = flag.level === "red" ? "🔴" : "🟡";
  return `${icon} ${flag.label}: ${flag.detail}`;
}

function chainLabel(chain: string): string {
  if (chain === "solana") return "Solana";
  if (chain === "ethereum") return "ETH";
  if (chain === "bsc") return "BSC";
  if (chain === "base") return "Base";
  if (chain === "arbitrum") return "Arbitrum";
  if (chain === "polygon") return "Polygon";
  if (chain === "optimism") return "Optimism";
  if (chain === "avalanche") return "Avalanche";
  if (chain === "evm") return "EVM / unknown";
  return chain;
}

function formatAge(minutes?: number): string {
  if (minutes == null) return "insufficient data";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours < 24) return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours > 0 ? `${days}d ${remainingHours}h` : `${days}d`;
}

function yesNo(value?: boolean): string {
  if (value == null) return "insufficient data";
  return value ? "Yes" : "No";
}

function sourceList(values: Array<string | undefined>): string {
  return values.filter((value): value is string => Boolean(value)).join(" + ");
}

function formatLaunchpadRows(launchpad?: LaunchpadTokenInfo): string[] {
  if (!launchpad) {
    return [
      `• Pump.fun/GMGN fallback: not configured or no launchpad match found.`,
      `• Add PUMPFUN_API_TOKEN to enable authenticated Pump.fun lookup for non-indexed Solana mints.`
    ];
  }
  return [
    `• Platform: ${launchpad.source}`,
    `• Creator: ${launchpad.creator ?? "insufficient data"}`,
    `• Replies: ${numberOrUnknown(launchpad.replyCount)}`,
    `• Created: ${formatTimestamp(launchpad.createdTimestamp)}`,
    `• Telegram: ${launchpad.telegram ?? "insufficient data"}`,
    `• Twitter/X: ${launchpad.twitter ?? "insufficient data"}`
  ];
}

function formatTimestamp(value?: number): string {
  if (value == null) return "insufficient data";
  const timestamp = value > 10_000_000_000 ? value : value * 1000;
  return new Date(timestamp).toISOString();
}

function solanaKindLabel(kind: SolanaAccountInfo["kind"]): string {
  switch (kind) {
    case "token_mint":
      return "Token mint";
    case "token_account":
      return "Token holding account";
    case "wallet":
      return "Wallet";
    case "program":
      return "Program";
    case "not_found":
      return "Not found on-chain";
    default:
      return "Unknown account";
  }
}

function explanationForSolanaKind(kind: SolanaAccountInfo["kind"]): string {
  switch (kind) {
    case "token_mint":
      return "This looks like a Solana token mint, but no indexed market pair was found yet. It may be too new, inactive, or not trading on a tracked DEX.";
    case "wallet":
      return "This looks like a Solana wallet. Use /wallet for wallet intelligence; /scan is mainly for token market data.";
    case "token_account":
      return "This looks like a token holding account, not a token mint. Use the mint address for market scanning.";
    case "program":
      return "This looks like an executable Solana program, not a token market.";
    case "not_found":
      return "This address is valid Solana format, but no confirmed account was found. It may be unused or not created yet.";
    default:
      return "The address is valid Solana format, but account type could not be confidently classified.";
  }
}
