import type { Chain } from "../entities";

const EVM_RE = /^0x[a-fA-F0-9]{40}$/;
const SOLANA_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function detectChain(address: string): Chain | undefined {
  if (EVM_RE.test(address)) return "evm";
  if (SOLANA_RE.test(address)) return "solana";
  return undefined;
}

export function isEvmAddress(address: string): boolean {
  return EVM_RE.test(address);
}

export function isSolanaAddress(address: string): boolean {
  return SOLANA_RE.test(address);
}
