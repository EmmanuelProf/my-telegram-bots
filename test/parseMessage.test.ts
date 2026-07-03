import { describe, expect, it } from "vitest";
import { parseMessage } from "../src/domain/services/parseMessage";

describe("parseMessage", () => {
  it("detects EVM and Solana addresses and deduplicates them", () => {
    const parsed = parseMessage(
      "Alpha 0x1111111111111111111111111111111111111111 and sol So11111111111111111111111111111111111111112 plus 0x1111111111111111111111111111111111111111"
    );
    expect(parsed.addresses).toHaveLength(2);
    expect(parsed.addresses.map((address) => address.chain).sort()).toEqual(["evm", "solana"]);
  });

  it("extracts urls mentions and keyword flags", () => {
    const parsed = parseMessage("smart money CTO send https://example.com @caller");
    expect(parsed.urls).toEqual(["https://example.com"]);
    expect(parsed.mentions).toEqual(["@caller"]);
    expect(parsed.features.hasCto).toBe(true);
    expect(parsed.features.hasSmartMoney).toBe(true);
  });
});
