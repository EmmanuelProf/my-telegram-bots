import type { Env } from "../../utils/env";

export function db(env: Env): D1Database {
  return env.DB;
}

export async function rateLimit(database: D1Database, key: string, limit: number, windowSeconds: number): Promise<boolean> {
  await database.prepare(
    "CREATE TABLE IF NOT EXISTS rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at TEXT NOT NULL)"
  ).run();
  const now = Date.now();
  const resetAt = new Date(now + windowSeconds * 1000).toISOString();
  const row = await database.prepare("SELECT count, reset_at FROM rate_limits WHERE key = ?").bind(key).first<{ count: number; reset_at: string }>();
  if (!row || new Date(row.reset_at).getTime() <= now) {
    await database.prepare("INSERT OR REPLACE INTO rate_limits(key, count, reset_at) VALUES(?, 1, ?)").bind(key, resetAt).run();
    return true;
  }
  if (row.count >= limit) return false;
  await database.prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ?").bind(key).run();
  return true;
}
