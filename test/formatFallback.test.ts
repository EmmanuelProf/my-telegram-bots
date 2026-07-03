import { describe, expect, it } from "vitest";
import { formatNoMarketSolanaScan } from "../src/utils/format";

describe("formatNoMarketSolanaScan", () => {
  it("includes launchpad fields only in non-indexed fallback output", () => {
    const text = formatNoMarketSolanaScan(
      {
        address: "BAYScs261Bpr7oJ66eCP5Yyp6oKM99B3ReQCKTWapump",
        kind: "token_mint",
        owner: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
        executable: false,
        tokenSymbol: "Taylor",
        source: "Solana RPC"
      },
      {
        source: "Pump.fun",
        mint: "BAYScs261Bpr7oJ66eCP5Yyp6oKM99B3ReQCKTWapump",
        symbol: "Taylor",
        name: "The Beatchelorette",
        complete: false,
        marketCapUsd: 12345,
        replyCount: 10,
        raw: {}
      }
    );

    expect(text).toContain("🚀 Launchpad Intel");
    expect(text).toContain("Platform: Pump.fun");
    expect(text).toContain("The Beatchelorette");
  });
});
