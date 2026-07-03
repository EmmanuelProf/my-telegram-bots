import type { AssetType, Chain, DetectedAddress } from "../entities";
import { detectChain } from "./detectChain";

const TRAILING_PUNCTUATION = /[),.;:!?'"`\]}]+$/;
const LEADING_PUNCTUATION = /^[({[<'"`]+/;

export function normalizeAddressCandidate(value: string): string {
  return value.trim().replace(LEADING_PUNCTUATION, "").replace(TRAILING_PUNCTUATION, "");
}

export function classifyAddress(raw: string, knownTokenAddresses = new Set<string>()): DetectedAddress | undefined {
  const address = normalizeAddressCandidate(raw);
  const chain = detectChain(address);
  if (!chain) return undefined;
  const kind = inferKind(address, chain, knownTokenAddresses);
  return {
    address: chain === "evm" ? address.toLowerCase() : address,
    chain,
    kind,
    confidence: kind === "unknown" ? 0.75 : 0.9,
    raw
  };
}

function inferKind(address: string, chain: Chain, knownTokenAddresses: Set<string>): AssetType | "unknown" {
  const key = chain === "evm" ? address.toLowerCase() : address;
  if (knownTokenAddresses.has(key)) return "token";
  return "unknown";
}
