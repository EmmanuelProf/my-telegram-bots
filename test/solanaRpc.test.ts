import { describe, expect, it, vi } from "vitest";
import { SolanaRpcProvider } from "../src/adapters/providers/solanaRpc";

describe("SolanaRpcProvider", () => {
  it("classifies token mints from jsonParsed account info", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({
      result: {
        value: {
          executable: false,
          lamports: 1000000,
          owner: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
          data: {
            program: "spl-token-2022",
            parsed: {
              type: "mint",
              info: {
                extensions: [{ extension: "tokenMetadata", state: { symbol: "Taylor" } }]
              }
            }
          }
        }
      }
    }))) as typeof fetch;

    const info = await new SolanaRpcProvider("https://api.mainnet-beta.solana.com").getAccountInfo("BAYScs261Bpr7oJ66eCP5Yyp6oKM99B3ReQCKTWapump");
    expect(info.kind).toBe("token_mint");
    expect(info.tokenSymbol).toBe("Taylor");
    globalThis.fetch = originalFetch;
  });

  it("classifies system-owned accounts as wallets", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({
      result: {
        value: {
          executable: false,
          lamports: 1000000,
          owner: "11111111111111111111111111111111",
          data: ["", "base64"]
        }
      }
    }))) as typeof fetch;

    const info = await new SolanaRpcProvider("https://api.mainnet-beta.solana.com").getAccountInfo("BAYScs261Bpr7oJ66eCP5Yyp6oKM99B3ReQCKTWapump");
    expect(info.kind).toBe("wallet");
    globalThis.fetch = originalFetch;
  });
});
