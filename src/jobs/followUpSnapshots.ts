import { z } from "zod";
import { JobRepository } from "../adapters/db/repositories/jobs";
import { TokenRepository } from "../adapters/db/repositories/tokens";
import { AssetRepository } from "../adapters/db/repositories/assets";
import { BirdeyeProvider } from "../adapters/providers/birdeye";
import { DexscreenerProvider } from "../adapters/providers/dexscreener";
import { enrichToken } from "../domain/services/enrichToken";
import { labelOutcome } from "../domain/services/outcomeLabeler";
import type { Chain } from "../domain/entities";
import { getConfig, type Env } from "../utils/env";
import { nowIso } from "../utils/time";

const SnapshotPayloadSchema = z.object({ assetId: z.number() });

export async function runFollowUpSnapshots(env: Env): Promise<void> {
  const config = getConfig(env);
  const jobs = new JobRepository(env.DB);
  const assets = new AssetRepository(env.DB);
  const tokens = new TokenRepository(env.DB);
  const providers = [
    new DexscreenerProvider(config.DEXSCREENER_BASE_URL),
    new BirdeyeProvider(config.BIRDEYE_BASE_URL, config.BIRDEYE_API_KEY)
  ];

  for (const job of await jobs.due("snapshot", 20)) {
    await jobs.markRunning(job.id);
    try {
      const payload = SnapshotPayloadSchema.parse(job.payload);
      const row = await env.DB.prepare("SELECT * FROM assets WHERE id = ?").bind(payload.assetId).first<{ id: number; chain: Chain; address: string }>();
      if (!row) {
        await jobs.markDone(job.id);
        continue;
      }
      const token = await enrichToken(row.address, row.chain, providers);
      if (token) await tokens.insertSnapshot(row.id, token, nowIso());
      const firstSeenPrice = await tokens.firstSeenPrice(row.id);
      const snapshots = await tokens.listSnapshots(row.id);
      const outcome = labelOutcome(firstSeenPrice, snapshots, config.PROFIT_MULTIPLE_THRESHOLD, config.MIN_LIQUIDITY_THRESHOLD);
      await tokens.upsertOutcome(row.id, config.PROFIT_WINDOW_HOURS, outcome, nowIso());
      await jobs.markDone(job.id);
    } catch (error) {
      await jobs.markFailed(job.id, error);
    }
  }
  void assets;
}
