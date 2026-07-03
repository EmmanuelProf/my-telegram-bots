import type { AssetType, Chain } from "../../../domain/entities";

export interface AssetRow {
  id: number;
  chain: Chain;
  address: string;
  asset_type: AssetType;
  symbol: string | null;
  name: string | null;
  first_seen_at: string;
}

export class AssetRepository {
  constructor(private readonly db: D1Database) {}

  async upsertAsset(input: { chain: Chain; address: string; assetType: AssetType; symbol?: string; name?: string; firstSeenAt: string }): Promise<AssetRow> {
    await this.db.prepare(
      `INSERT INTO assets(chain, address, asset_type, symbol, name, first_seen_at)
       VALUES(?, ?, ?, ?, ?, ?)
       ON CONFLICT(chain, address, asset_type) DO UPDATE SET
         symbol = COALESCE(excluded.symbol, assets.symbol),
         name = COALESCE(excluded.name, assets.name)`
    ).bind(input.chain, input.address, input.assetType, input.symbol ?? null, input.name ?? null, input.firstSeenAt).run();
    const row = await this.db.prepare("SELECT * FROM assets WHERE chain = ? AND address = ? AND asset_type = ?")
      .bind(input.chain, input.address, input.assetType)
      .first<AssetRow>();
    if (!row) throw new Error("Failed to upsert asset");
    return row;
  }

  async findByAddress(chain: Chain, address: string, assetType?: AssetType): Promise<AssetRow | undefined> {
    const sql = assetType
      ? "SELECT * FROM assets WHERE chain = ? AND address = ? AND asset_type = ?"
      : "SELECT * FROM assets WHERE chain = ? AND address = ? LIMIT 1";
    const statement = assetType ? this.db.prepare(sql).bind(chain, address, assetType) : this.db.prepare(sql).bind(chain, address);
    return (await statement.first<AssetRow>()) ?? undefined;
  }
}
