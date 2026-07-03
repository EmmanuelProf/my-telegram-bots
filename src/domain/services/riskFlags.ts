import type { NormalizedTokenData, RiskFlag } from "../entities";

export function computeRiskFlags(token: Partial<NormalizedTokenData>): RiskFlag[] {
  const flags: RiskFlag[] = [];
  if (token.liquidityUsd == null) {
    flags.push({ level: "yellow", label: "missing liquidity", detail: "Liquidity data is unavailable." });
  } else if (token.liquidityUsd < 10_000) {
    flags.push({ level: "red", label: "low liquidity", detail: "Liquidity is below $10k." });
  }

  if (token.top10Pct != null && token.top10Pct > 35) {
    flags.push({ level: token.top10Pct > 50 ? "red" : "yellow", label: "holder concentration", detail: `Top holders control ${token.top10Pct.toFixed(1)}%.` });
  }

  if (token.buys5m != null && token.sells5m != null && token.buys5m > 0 && token.sells5m / token.buys5m > 1.5) {
    flags.push({ level: "yellow", label: "sell pressure", detail: "Recent sells outweigh buys." });
  }

  if (token.ageMinutes != null && token.ageMinutes < 15) {
    flags.push({ level: "yellow", label: "too new", detail: "Token is very new; history is limited." });
  }

  if (token.priceUsd == null) {
    flags.push({ level: "yellow", label: "missing price", detail: "No verified price was returned by providers." });
  }

  return flags;
}
