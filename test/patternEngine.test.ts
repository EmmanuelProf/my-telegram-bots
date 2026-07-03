import { describe, expect, it } from "vitest";
import { ageBand, buildPatternKey, liquidityBand, marketCapBand } from "../src/domain/services/patternEngine";

describe("patternEngine", () => {
  it("bins core numeric features", () => {
    expect(marketCapBand(120_000)).toBe("50k-250k");
    expect(liquidityBand(60_000)).toBe("50k-250k");
    expect(ageBand(20)).toBe("15m-60m");
  });

  it("builds deterministic keys", () => {
    const key = buildPatternKey({
      token: { chain: "solana", marketCapUsd: 120_000, liquidityUsd: 20_000, buys5m: 20, sells5m: 8, boosted: true },
      features: { hasCto: true, hasSmartMoney: false, hasKol: true }
    });
    expect(key).toContain("chain=solana");
    expect(key).toContain("buySell=2to4");
    expect(key).toContain("cto=true");
  });
});
