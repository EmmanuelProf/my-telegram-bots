import type { Env } from "../utils/env";
import { handleTelegramWebhook } from "../adapters/telegram/webhookHandler";
import { getConfig } from "../utils/env";

export async function route(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/health") {
    return Response.json({ ok: true, service: "pattern-alpha-bot" });
  }

  if (request.method === "POST" && url.pathname === "/telegram/webhook") {
    const config = getConfig(env);
    const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (secret !== config.TELEGRAM_WEBHOOK_SECRET) return new Response("unauthorized", { status: 401 });
    return handleTelegramWebhook(request, env, ctx);
  }

  return new Response("not found", { status: 404 });
}
