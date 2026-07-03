import type { PatternStat } from "../../../domain/services/patternEngine";

export class PatternRepository {
  constructor(private readonly db: D1Database) {}

  async replaceAll(patterns: PatternStat[], updatedAt: string): Promise<void> {
    for (const pattern of patterns) {
      await this.db.prepare(
        `INSERT INTO patterns(pattern_key, pattern_type, sample_size, winners, losers, win_rate, avg_max_return_multiple, median_max_return_multiple, stats_json, updated_at)
         VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(pattern_key) DO UPDATE SET
           pattern_type = excluded.pattern_type,
           sample_size = excluded.sample_size,
           winners = excluded.winners,
           losers = excluded.losers,
           win_rate = excluded.win_rate,
           avg_max_return_multiple = excluded.avg_max_return_multiple,
           median_max_return_multiple = excluded.median_max_return_multiple,
           stats_json = excluded.stats_json,
           updated_at = excluded.updated_at`
      ).bind(
        pattern.patternKey,
        pattern.patternType,
        pattern.sampleSize,
        pattern.winners,
        pattern.losers,
        pattern.winRate,
        pattern.avgMaxReturnMultiple ?? null,
        pattern.medianMaxReturnMultiple ?? null,
        JSON.stringify(pattern.stats),
        updatedAt
      ).run();
    }
  }

  async top(mode: "all" | "winners" | "losers" = "all", limit = 10): Promise<Array<Record<string, unknown>>> {
    const where = mode === "winners" ? "WHERE winners > losers" : mode === "losers" ? "WHERE losers >= winners" : "";
    const result = await this.db.prepare(
      `SELECT * FROM patterns ${where} ORDER BY win_rate DESC, sample_size DESC LIMIT ?`
    ).bind(limit).all<Record<string, unknown>>();
    return result.results ?? [];
  }
}
