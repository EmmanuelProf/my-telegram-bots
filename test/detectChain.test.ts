import { describe, expect, it } from "vitest";
import { detectChain } from "../src/domain/services/detectChain";

describe("detectChain", () => {
  it("detects EVM addresses", () => {
    expect(detectChain("0x1111111111111111111111111111111111111111")).toBe("evm");
  });

  it("detects Solana addresses", () => {
    expect(detectChain("So11111111111111111111111111111111111111112")).toBe("solana");
  });

  it("rejects unknown values", () => {
    expect(detectChain("not-an-address")).toBeUndefined();
  });
});
