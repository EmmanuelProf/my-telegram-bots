import { route } from "./router";
import type { Env } from "../utils/env";
import { runFollowUpSnapshots } from "../jobs/followUpSnapshots";
import { recomputePatterns } from "../jobs/recomputePatterns";
import { logger } from "../utils/logger";

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return route(request, env, ctx);
  },
  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil((async () => {
      try {
        await runFollowUpSnapshots(env);
        await recomputePatterns(env);
      } catch (error) {
        logger.error("scheduled job failed", { error: error instanceof Error ? error.message : String(error) });
      }
    })());
  }
};
