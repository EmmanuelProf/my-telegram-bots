import type { NormalizedTokenData, RiskFlag, SolanaAccountInfo } from "../../domain/entities";
import { retry } from "../../utils/retry";
import { money } from "../../utils/format";

export class OpenAiInsightsProvider {
  readonly name = "OpenAI";

  constructor(private readonly apiKey?: string, private readonly model = "gpt-5.2") {}

  async tokenInsight(token: NormalizedTokenData, flags: RiskFlag[]): Promise<string | undefined> {
    if (!this.apiKey) return undefined;
    const input = {
      chain: token.chain,
      symbol: token.symbol,
      name: token.name,
      priceUsd: token.priceUsd,
      marketCapUsd: token.marketCapUsd,
      liquidityUsd: token.liquidityUsd,
      volume5mUsd: token.volume5mUsd,
      volume1hUsd: token.volume1hUsd,
      volume24hUsd: token.volume24hUsd,
      buys5m: token.buys5m,
      sells5m: token.sells5m,
      holders: token.holders,
      ageMinutes: token.ageMinutes,
      riskFlags: flags.map((flag) => `${flag.level}: ${flag.label}`)
    };
    return this.createInsight([
      "Analyze this crypto token scan for an intelligence bot.",
      "Return 2-3 short bullets.",
      "Do not give financial advice. Do not say buy, sell, ape, or guaranteed profit.",
      "Focus on risk, data quality, and momentum.",
      JSON.stringify(input)
    ].join("\n"));
  }

  async solanaFallbackInsight(account: SolanaAccountInfo): Promise<string | undefined> {
    if (!this.apiKey) return undefined;
    return this.createInsight([
      "Analyze this non-indexed Solana address fallback for an intelligence bot.",
      "Return 2 short bullets.",
      "Do not give financial advice or trading instructions.",
      JSON.stringify(account)
    ].join("\n"));
  }

  private async createInsight(input: string): Promise<string | undefined> {
    const response = await retry(async () => fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        instructions: "You are a cautious crypto intelligence analyst. Keep outputs compact, evidence-based, and non-promotional.",
        input,
        max_output_tokens: 180
      })
    }), 2, 300);
    if (!response.ok) throw new Error(`OpenAI ${response.status}`);
    const json = await response.json<Record<string, unknown>>();
    return extractOutputText(json);
  }
}

export function ruleBasedTokenInsight(token: NormalizedTokenData, flags: RiskFlag[]): string {
  const notes: string[] = [];
  if (token.liquidityUsd == null) notes.push("• Data quality is limited because liquidity is missing.");
  else if (token.liquidityUsd < 10_000) notes.push(`• Liquidity is thin at ${money(token.liquidityUsd)}, so slippage/rug risk is higher.`);
  else notes.push(`• Liquidity is visible at ${money(token.liquidityUsd)}, which is healthier than no-liquidity scans.`);

  if ((token.buys5m ?? 0) > (token.sells5m ?? 0)) notes.push("• Short-term flow leans buy-side, but this is only a tiny window.");
  if ((token.sells5m ?? 0) > (token.buys5m ?? 0)) notes.push("• Short-term flow leans sell-side, so momentum is weak right now.");
  if (flags.length > 0) notes.push(`• Main flag: ${flags[0]?.label ?? "risk data incomplete"}.`);
  return notes.slice(0, 3).join("\n");
}

export function ruleBasedSolanaFallbackInsight(account: SolanaAccountInfo): string {
  if (account.kind === "token_mint") {
    return "• This is a valid Solana token mint, but market providers have not indexed a tradable pair yet.\n• Treat it as early/incomplete data until liquidity and price are verified.";
  }
  if (account.kind === "wallet") {
    return "• This looks like a wallet, not a token market.\n• Use /wallet for wallet-specific history and mentions.";
  }
  return "• The address is valid Solana format, but market data is unavailable.\n• Wait for provider indexing or verify the account type manually.";
}

function extractOutputText(json: Record<string, unknown>): string | undefined {
  if (typeof json.output_text === "string") return json.output_text.trim();
  const output = json.output;
  if (!Array.isArray(output)) return undefined;
  const parts: string[] = [];
  for (const item of output) {
    if (!item || typeof item !== "object") continue;
    const content = (item as { content?: unknown }).content;
    if (!Array.isArray(content)) continue;
    for (const block of content) {
      if (block && typeof block === "object" && typeof (block as { text?: unknown }).text === "string") {
        parts.push((block as { text: string }).text);
      }
    }
  }
  return parts.join("\n").trim() || undefined;
}
