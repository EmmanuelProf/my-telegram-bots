import { AssetRepository } from "../adapters/db/repositories/assets";
import { PatternRepository } from "../adapters/db/repositories/patterns";
import { TokenRepository } from "../adapters/db/repositories/tokens";
import { WalletRepository } from "../adapters/db/repositories/wallets";
import { BirdeyeProvider } from "../adapters/providers/birdeye";
import { DexscreenerProvider } from "../adapters/providers/dexscreener";
import { HeliusProvider } from "../adapters/providers/helius";
import { OpenAiInsightsProvider, ruleBasedSolanaFallbackInsight, ruleBasedTokenInsight } from "../adapters/providers/openaiInsights";
import { PumpFunProvider } from "../adapters/providers/pumpfun";
import { SolanaRpcProvider } from "../adapters/providers/solanaRpc";
import { classifyAddress } from "../domain/services/classifyAddress";
import { enrichToken } from "../domain/services/enrichToken";
import { enrichWallet } from "../domain/services/enrichWallet";
import { computeRiskFlags } from "../domain/services/riskFlags";
import type { SolanaAccountInfo } from "../domain/entities";
import { formatNoMarketScan, formatNoMarketSolanaScan, formatScan } from "../utils/format";
import type { Env } from "../utils/env";
import { getConfig } from "../utils/env";
import { nowIso } from "../utils/time";
import { logger } from "../utils/logger";

export async function handleCommand(text: string, chatId: string | number, env: Env): Promise<string | undefined> {
  const [commandRaw, ...args] = text.trim().split(/\s+/);
  const command = commandRaw?.split("@")[0]?.toLowerCase();
  const config = getConfig(env);

  if (command === "/start" || command === "/help") {
    return [
      "Pattern Alpha Bot watches Telegram posts, detects token and wallet addresses, stores first-seen snapshots, tracks outcomes, and reports pattern correlations.",
      "",
      "Commands:",
      "/scan <address>",
      "/wallet <address>",
      "/patterns",
      "/patterns winners",
      "/patterns losers",
      "/patterns token <address>",
      "/recent",
      "/health"
    ].join("\n");
  }

  if (command === "/health") {
    return "OK";
  }

  if (command === "/scan") {
    const address = args[0];
    if (!address) return "Usage: /scan <contract address>";
    return scanAddress(address, env, true);
  }

  if (command === "/wallet") {
    const address = args[0];
    if (!address) return "Usage: /wallet <address>";
    const detected = classifyAddress(address);
    if (!detected) return "I could not recognize that as a Solana or EVM wallet address.";
    const assets = new AssetRepository(env.DB);
    const wallets = new WalletRepository(env.DB);
    const asset = await assets.upsertAsset({ chain: detected.chain, address: detected.address, assetType: "wallet", firstSeenAt: nowIso() });
    const summary = await enrichWallet(detected.address, detected.chain, [
      new BirdeyeProvider(config.BIRDEYE_BASE_URL, config.BIRDEYE_API_KEY),
      new HeliusProvider(config.HELIUS_BASE_URL, config.HELIUS_API_KEY)
    ]);
    const wins = await wallets.winningMentions(asset.id);
    return [
      "Wallet",
      `Chain: ${detected.chain}`,
      `Address: ${detected.address}`,
      `Recent activity: ${summary?.recentActivity ?? "insufficient data"}`,
      `Seen in winning observations: ${wins}`
    ].join("\n");
  }

  if (command === "/patterns") {
    const modeArg = args[0]?.toLowerCase();
    if (modeArg === "token" && args[1]) {
      return "Token-specific pattern lookup uses the same deterministic first-seen bins as /scan. Run /scan first to see the current pattern key.";
    }
    const mode = modeArg === "winners" ? "winners" : modeArg === "losers" ? "losers" : "all";
    const patterns = await new PatternRepository(env.DB).top(mode, 10);
    if (patterns.length === 0) return "No pattern stats yet. The bot needs stored observations and outcomes first.";
    return patterns.map((pattern, index) => (
      `${index + 1}. ${(pattern.pattern_key as string)}\nwin rate: ${pct(Number(pattern.win_rate))}, sample: ${pattern.sample_size}, winners: ${pattern.winners}`
    )).join("\n\n");
  }

  if (command === "/recent") {
    return `Recent view is intentionally compact in MVP. Use /patterns after snapshots have run. Chat: ${chatId}`;
  }

  return undefined;
}

export async function scanAddress(address: string, env: Env, storeSnapshot: boolean): Promise<string> {
  const config = getConfig(env);
  const detected = classifyAddress(address);
  if (!detected) return "I could not recognize that as a Solana or EVM address.";
  const providers = [
    new DexscreenerProvider(config.DEXSCREENER_BASE_URL),
    new BirdeyeProvider(config.BIRDEYE_BASE_URL, config.BIRDEYE_API_KEY)
  ];
  const token = await enrichToken(detected.address, detected.chain, providers);
  if (!token) {
    if (detected.chain === "solana") {
      const account = await safeSolanaAccountLookup(detected.address, config.SOLANA_RPC_URL);
      const launchpad = account.kind === "token_mint"
        ? await safePumpFunLookup(detected.address, config.PUMPFUN_BASE_URL, config.PUMPFUN_API_TOKEN)
        : undefined;
      const insight = await buildSolanaFallbackInsight(account, env);
      return formatNoMarketSolanaScan(account, launchpad, insight);
    }
    return formatNoMarketScan(detected.address, detected.chain);
  }

  if (storeSnapshot) {
    const assets = new AssetRepository(env.DB);
    const tokens = new TokenRepository(env.DB);
    const asset = await assets.upsertAsset({
      chain: token.chain,
      address: token.address,
      assetType: "token",
      symbol: token.symbol,
      name: token.name,
      firstSeenAt: nowIso()
    });
    await tokens.insertSnapshot(asset.id, token, nowIso());
  }
  const flags = computeRiskFlags(token);
  const insight = await buildTokenInsight(token, flags, env);
  return formatScan(token, flags, insight);
}

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

async function safeSolanaAccountLookup(address: string, rpcUrl: string): Promise<SolanaAccountInfo> {
  try {
    return await new SolanaRpcProvider(rpcUrl).getAccountInfo(address);
  } catch (error) {
    logger.error("solana account fallback failed", { error: error instanceof Error ? error.message : String(error) });
    return {
      address,
      kind: "unknown",
      source: "Solana RPC unavailable"
    };
  }
}

async function safePumpFunLookup(address: string, baseUrl: string, apiToken?: string) {
  try {
    return await new PumpFunProvider(baseUrl, apiToken).getCoin(address);
  } catch (error) {
    logger.error("pumpfun fallback failed", { error: error instanceof Error ? error.message : String(error) });
    return undefined;
  }
}

async function buildTokenInsight(token: Parameters<typeof ruleBasedTokenInsight>[0], flags: Parameters<typeof ruleBasedTokenInsight>[1], env: Env): Promise<string> {
  const config = getConfig(env);
  if (config.AI_INSIGHTS_ENABLED.toLowerCase() === "true" && config.OPENAI_API_KEY) {
    try {
      return await new OpenAiInsightsProvider(config.OPENAI_API_KEY, config.OPENAI_MODEL).tokenInsight(token, flags)
        ?? ruleBasedTokenInsight(token, flags);
    } catch (error) {
      logger.error("openai token insight failed", { error: error instanceof Error ? error.message : String(error) });
    }
  }
  return ruleBasedTokenInsight(token, flags);
}

async function buildSolanaFallbackInsight(account: SolanaAccountInfo, env: Env): Promise<string> {
  const config = getConfig(env);
  if (config.AI_INSIGHTS_ENABLED.toLowerCase() === "true" && config.OPENAI_API_KEY) {
    try {
      return await new OpenAiInsightsProvider(config.OPENAI_API_KEY, config.OPENAI_MODEL).solanaFallbackInsight(account)
        ?? ruleBasedSolanaFallbackInsight(account);
    } catch (error) {
      logger.error("openai solana insight failed", { error: error instanceof Error ? error.message : String(error) });
    }
  }
  return ruleBasedSolanaFallbackInsight(account);
}
