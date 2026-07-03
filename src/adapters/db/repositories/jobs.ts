export class JobRepository {
  constructor(private readonly db: D1Database) {}

  async enqueue(jobType: string, payload: unknown, runAt: string): Promise<void> {
    await this.db.prepare(
      `INSERT INTO jobs(job_type, payload_json, run_at, status, updated_at)
       VALUES(?, ?, ?, 'pending', CURRENT_TIMESTAMP)`
    ).bind(jobType, JSON.stringify(payload), runAt).run();
  }

  async enqueueUniqueSnapshot(assetId: number, runAt: string): Promise<void> {
    const existing = await this.db.prepare(
      "SELECT id FROM jobs WHERE job_type = 'snapshot' AND json_extract(payload_json, '$.assetId') = ? AND run_at = ?"
    ).bind(assetId, runAt).first<{ id: number }>();
    if (existing) return;
    await this.enqueue("snapshot", { assetId }, runAt);
  }

  async due(jobType: string, limit = 20): Promise<Array<{ id: number; payload: unknown }>> {
    const result = await this.db.prepare(
      `SELECT id, payload_json FROM jobs
       WHERE job_type = ? AND status = 'pending' AND run_at <= CURRENT_TIMESTAMP
       ORDER BY run_at ASC LIMIT ?`
    ).bind(jobType, limit).all<{ id: number; payload_json: string }>();
    return (result.results ?? []).map((row) => ({ id: row.id, payload: JSON.parse(row.payload_json) as unknown }));
  }

  async markRunning(id: number): Promise<void> {
    await this.db.prepare("UPDATE jobs SET status = 'running', attempts = attempts + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(id).run();
  }

  async markDone(id: number): Promise<void> {
    await this.db.prepare("UPDATE jobs SET status = 'done', updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(id).run();
  }

  async markFailed(id: number, error: unknown): Promise<void> {
    await this.db.prepare("UPDATE jobs SET status = 'failed', last_error = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(error instanceof Error ? error.message : String(error), id).run();
  }
}
