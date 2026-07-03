import type { Chain, NormalizedTokenData, MessageFeatures, TokenOutcome } from "../../../domain/entities";

export interface ObservationForPattern {
  token: Partial<NormalizedTokenData>;
  features: Partial<MessageFeatures>;
  outcome?: TokenOutcome;
}

export class TokenRepository {
  constructor(private readonly db: D1Database) {}

  async insertObservation(input: { assetId: number; sourceMessageId?: number; token: NormalizedTokenData; features: MessageFeatures }): Promise<void> {
    const token = input.token;
    await this.db.prepare(
      `INSERT OR IGNORE INTO token_observations(
        asset_id, source_message_id, first_seen_price, first_seen_market_cap, first_seen_liquidity,
        first_seen_volume_5m, first_seen_volume_1h, first_seen_buys_5m, first_seen_sells_5m,
        first_seen_holders, first_seen_age_minutes, first_seen_boosted, first_seen_trending,
        first_seen_profiled, first_seen_cto, first_seen_top10_pct, first_seen_creator_hold_pct, feature_json
      ) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      input.assetId,
      input.sourceMessageId ?? null,
      token.priceUsd ?? null,
      token.marketCapUsd ?? null,
      token.liquidityUsd ?? null,
      token.volume5mUsd ?? null,
      token.volume1hUsd ?? null,
      token.buys5m ?? null,
      token.sells5m ?? null,
      token.holders ?? null,
      token.ageMinutes ?? null,
      bool(token.boosted),
      bool(token.trending),
      bool(token.profiled),
      bool(input.features.hasCto),
      token.top10Pct ?? null,
      token.creatorHoldPct ?? null,
      JSON.stringify(input.features)
    ).run();
  }

  async insertSnapshot(assetId: number, token: NormalizedTokenData, observedAt: string): Promise<void> {
    await this.db.prepare(
      `INSERT OR IGNORE INTO token_snapshots(
        asset_id, observed_at, price, market_cap, liquidity, volume_5m, volume_1h, volume_24h,
        buys_5m, sells_5m, holders, top10_pct, source_json
      ) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      assetId,
      observedAt,
      token.priceUsd ?? null,
      token.marketCapUsd ?? null,
      token.liquidityUsd ?? null,
      token.volume5mUsd ?? null,
      token.volume1hUsd ?? null,
      token.volume24hUsd ?? null,
      token.buys5m ?? null,
      token.sells5m ?? null,
      token.holders ?? null,
      token.top10Pct ?? null,
      JSON.stringify({ source: token.source, fields: token.sourceFields, raw: token.raw })
    ).run();
  }

  async listSnapshots(assetId: number, sinceIso?: string): Promise<Array<{ price: number | null; liquidity: number | null }>> {
    const statement = sinceIso
      ? this.db.prepare("SELECT price, liquidity FROM token_snapshots WHERE asset_id = ? AND observed_at >= ? ORDER BY observed_at ASC").bind(assetId, sinceIso)
      : this.db.prepare("SELECT price, liquidity FROM token_snapshots WHERE asset_id = ? ORDER BY observed_at ASC").bind(assetId);
    const result = await statement.all<{ price: number | null; liquidity: number | null }>();
    return result.results ?? [];
  }

  async listAssetsForSnapshots(limit = 25): Promise<Array<{ id: number; chain: Chain; address: string }>> {
    const result = await this.db.prepare(
      `SELECT DISTINCT a.id, a.chain, a.address
       FROM assets a
       JOIN jobs j ON json_extract(j.payload_json, '$.assetId') = a.id
       WHERE j.status = 'pending' AND j.job_type = 'snapshot' AND j.run_at <= CURRENT_TIMESTAMP
       LIMIT ?`
    ).bind(limit).all<{ id: number; chain: Chain; address: string }>();
    return result.results ?? [];
  }

  async firstSeenPrice(assetId: number): Promise<number | undefined> {
    const row = await this.db.prepare("SELECT first_seen_price FROM token_observations WHERE asset_id = ? ORDER BY created_at ASC LIMIT 1")
      .bind(assetId)
      .first<{ first_seen_price: number | null }>();
    return row?.first_seen_price ?? undefined;
  }

  async upsertOutcome(assetId: number, windowHours: number, outcome: TokenOutcome, computedAt: string): Promise<void> {
    await this.db.prepare(
      `INSERT INTO token_outcomes(asset_id, tracking_window_hours, max_return_multiple, max_drawdown_pct, did_2x, did_3x, did_5x, profitable, computed_at)
       VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(asset_id, tracking_window_hours) DO UPDATE SET
         max_return_multiple = excluded.max_return_multiple,
         max_drawdown_pct = excluded.max_drawdown_pct,
         did_2x = excluded.did_2x,
         did_3x = excluded.did_3x,
         did_5x = excluded.did_5x,
         profitable = excluded.profitable,
         computed_at = excluded.computed_at`
    ).bind(
      assetId,
      windowHours,
      outcome.maxReturnMultiple ?? null,
      outcome.maxDrawdownPct ?? null,
      bool(outcome.did2x),
      bool(outcome.did3x),
      bool(outcome.did5x),
      bool(outcome.profitable),
      computedAt
    ).run();
  }

  async listObservationsForPatterns(): Promise<ObservationForPattern[]> {
    const result = await this.db.prepare(
      `SELECT a.chain, a.address, o.first_seen_market_cap, o.first_seen_liquidity, o.first_seen_buys_5m,
              o.first_seen_sells_5m, o.first_seen_age_minutes, o.first_seen_boosted, o.first_seen_top10_pct,
              o.feature_json, out.max_return_multiple, out.max_drawdown_pct, out.did_2x, out.did_3x, out.did_5x, out.profitable
       FROM token_observations o
       JOIN assets a ON a.id = o.asset_id
       LEFT JOIN token_outcomes out ON out.asset_id = a.id`
    ).all<Record<string, unknown>>();
    return (result.results ?? []).map((row) => ({
      token: {
        chain: row.chain as Chain,
        address: String(row.address),
        marketCapUsd: num(row.first_seen_market_cap),
        liquidityUsd: num(row.first_seen_liquidity),
        buys5m: num(row.first_seen_buys_5m),
        sells5m: num(row.first_seen_sells_5m),
        ageMinutes: num(row.first_seen_age_minutes),
        boosted: Boolean(row.first_seen_boosted),
        top10Pct: num(row.first_seen_top10_pct)
      },
      features: parseJson(row.feature_json),
      outcome: row.profitable == null ? undefined : {
        maxReturnMultiple: num(row.max_return_multiple),
        maxDrawdownPct: num(row.max_drawdown_pct),
        did2x: Boolean(row.did_2x),
        did3x: Boolean(row.did_3x),
        did5x: Boolean(row.did_5x),
        profitable: Boolean(row.profitable)
      }
    }));
  }
}

function bool(value?: boolean): number | null {
  return value == null ? null : value ? 1 : 0;
}

function num(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

function parseJson(value: unknown): Partial<MessageFeatures> {
  if (typeof value !== "string") return {};
  try {
    return JSON.parse(value) as Partial<MessageFeatures>;
  } catch {
    return {};
  }
}
