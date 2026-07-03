import { PatternRepository } from "../adapters/db/repositories/patterns";
import { TokenRepository } from "../adapters/db/repositories/tokens";
import { aggregatePatterns } from "../domain/services/patternEngine";
import type { Env } from "../utils/env";
import { nowIso } from "../utils/time";

export async function recomputePatterns(env: Env): Promise<void> {
  const tokens = new TokenRepository(env.DB);
  const patterns = aggregatePatterns(await tokens.listObservationsForPatterns());
  await new PatternRepository(env.DB).replaceAll(patterns, nowIso());
}
