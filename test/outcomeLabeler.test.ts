import { describe, expect, it } from "vitest";
import { labelOutcome } from "../src/domain/services/outcomeLabeler";

describe("labelOutcome", () => {
  it("marks profitable when threshold and liquidity rule pass", () => {
    const outcome = labelOutcome(1, [{ price: 1.2, liquidity: 20_000 }, { price: 2.2, liquidity: 15_000 }], 2, 10_000);
    expect(outcome.profitable).toBe(true);
    expect(outcome.did2x).toBe(true);
  });

  it("blocks profitable if liquidity falls below threshold", () => {
    const outcome = labelOutcome(1, [{ price: 3, liquidity: 5_000 }], 2, 10_000);
    expect(outcome.did3x).toBe(true);
    expect(outcome.profitable).toBe(false);
  });
});
