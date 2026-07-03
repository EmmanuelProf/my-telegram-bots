import { describe, expect, it, vi } from "vitest";
import { DexscreenerProvider } from "../src/adapters/providers/dexscreener";

describe("DexscreenerProvider", () => {
  it("normalizes token pair responses", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify([
      {
        chainId: "solana",
        baseToken: { address: "So11111111111111111111111111111111111111112", symbol: "SOL", name: "Wrapped SOL" },
        priceUsd: "100",
        marketCap: 1000000,
        liquidity: { usd: 50000 },
        volume: { m5: 100, h1: 1000, h24: 10000 },
        txns: { m5: { buys: 10, sells: 2 } },
        pairCreatedAt: Date.now() - 60000
      }
    ]))) as typeof fetch;

    const data = await new DexscreenerProvider("https://api.dexscreener.com").getToken("So11111111111111111111111111111111111111112", "solana");
    expect(data?.symbol).toBe("SOL");
    expect(data?.liquidityUsd).toBe(50000);
    expect(data?.source).toBe("Dexscreener");
    globalThis.fetch = originalFetch;
  });

  it("falls back to broad token lookup when chain-specific lookup is empty", async () => {
    const originalFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = vi.fn(async () => {
      calls += 1;
      if (calls === 1) return new Response(JSON.stringify([]));
      return new Response(JSON.stringify({
        pairs: [
          {
            chainId: "base",
            baseToken: { address: "0x1111111111111111111111111111111111111111", symbol: "TEST", name: "Test Token" },
            priceUsd: "0.01",
            liquidity: { usd: 20000 },
            txns: { m5: { buys: 5, sells: 1 } }
          }
        ]
      }));
    }) as typeof fetch;

    const data = await new DexscreenerProvider("https://api.dexscreener.com").getToken("0x1111111111111111111111111111111111111111", "evm");
    expect(data?.symbol).toBe("TEST");
    expect(data?.chain).toBe("base");
    expect(calls).toBe(2);
    globalThis.fetch = originalFetch;
  });
});
