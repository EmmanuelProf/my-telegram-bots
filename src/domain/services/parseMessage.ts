import keywords from "../../../config/keywords.json";
import type { DetectedAddress, MessageFeatures, ParsedMessage } from "../entities";
import { classifyAddress } from "./classifyAddress";

const ADDRESSISH_RE = /(0x[a-fA-F0-9]{40}|[1-9A-HJ-NP-Za-km-z]{32,44})/g;
const URL_RE = /https?:\/\/[^\s)]+/gi;
const MENTION_RE = /@[A-Za-z0-9_]{3,32}/g;

export function parseMessage(text: string, knownTokenAddresses = new Set<string>()): ParsedMessage {
  const found = text.match(ADDRESSISH_RE) ?? [];
  const deduped = new Map<string, DetectedAddress>();
  for (const raw of found) {
    const detected = classifyAddress(raw, knownTokenAddresses);
    if (detected) deduped.set(`${detected.chain}:${detected.address}`, detected);
  }

  const addresses = [...deduped.values()];
  const urls = [...new Set(text.match(URL_RE) ?? [])];
  const mentions = [...new Set(text.match(MENTION_RE) ?? [])];
  const features = extractMessageFeatures(text, urls, mentions);

  return {
    text,
    addresses,
    walletMentions: addresses.filter((address) => address.kind === "wallet" || address.kind === "unknown"),
    urls,
    mentions,
    features
  };
}

export function extractMessageFeatures(text: string, urls: string[], mentions: string[]): MessageFeatures {
  const lower = text.toLowerCase();
  const allKeywords = [...keywords.positive, ...keywords.risk, ...keywords.hype];
  const matched = allKeywords.filter((keyword) => lower.includes(keyword));
  return {
    urls,
    mentions,
    keywords: matched,
    sentimentFlags: matched,
    hasCto: lower.includes("cto") || lower.includes("community takeover"),
    hasSmartMoney: lower.includes("smart money"),
    hasKol: lower.includes("kol") || lower.includes("caller")
  };
}
