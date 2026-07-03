export class WalletRepository {
  constructor(private readonly db: D1Database) {}

  async insertObservation(assetId: number, sourceMessageId: number | undefined, features: unknown): Promise<void> {
    await this.db.prepare(
      "INSERT OR IGNORE INTO wallet_observations(asset_id, source_message_id, feature_json) VALUES(?, ?, ?)"
    ).bind(assetId, sourceMessageId ?? null, JSON.stringify(features)).run();
  }

  async winningMentions(assetId: number): Promise<number> {
    const row = await this.db.prepare(
      `SELECT COUNT(*) AS count
       FROM wallet_observations w
       JOIN source_messages sm ON sm.id = w.source_message_id
       JOIN token_observations t ON t.source_message_id = sm.id
       JOIN token_outcomes o ON o.asset_id = t.asset_id
       WHERE w.asset_id = ? AND o.profitable = 1`
    ).bind(assetId).first<{ count: number }>();
    return row?.count ?? 0;
  }
}
