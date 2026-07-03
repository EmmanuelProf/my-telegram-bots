import { MessageRepository } from "../db/repositories/messages";
import { AssetRepository } from "../db/repositories/assets";
import { TokenRepository } from "../db/repositories/tokens";
import { WalletRepository } from "../db/repositories/wallets";
import { JobRepository } from "../db/repositories/jobs";
import { BirdeyeProvider } from "../providers/birdeye";
import { DexscreenerProvider } from "../providers/dexscreener";
import { TelegramMessageSchema, TelegramUpdateSchema } from "../../domain/valueObjects";
import { enrichToken } from "../../domain/services/enrichToken";
import { parseMessage } from "../../domain/services/parseMessage";
import { parseSnapshotSchedule, addMinutes } from "../../domain/services/snapshotScheduler";
import { getConfig, type Env } from "../../utils/env";
import { logger } from "../../utils/logger";
import { unixSecondsToIso, nowIso } from "../../utils/time";
import { sendTelegramMessage } from "./sendMessage";
import { handleCommand, scanAddress } from "../../app/commands";

export async function handleTelegramWebhook(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const updateParse = TelegramUpdateSchema.safeParse(await request.json<unknown>());
  if (!updateParse.success) return Response.json({ ok: true, ignored: "invalid update shape" });
  const rawMessage = updateParse.data.message ?? updateParse.data.channel_post;
  const messageParse = TelegramMessageSchema.safeParse(rawMessage);
  if (!messageParse.success) return Response.json({ ok: true, ignored: "non text message" });
  const message = messageParse.data;
  const text = message.text ?? message.caption ?? "";
  if (!text.trim()) return Response.json({ ok: true, ignored: "empty text" });

  const config = getConfig(env);
  if (text.trim().startsWith("/")) {
    ctx.waitUntil((async () => {
      const reply = await handleCommand(text, message.chat.id, env);
      if (reply) await sendTelegramMessage(config.TELEGRAM_BOT_TOKEN, message.chat.id, reply);
    })());
    return Response.json({ ok: true });
  }

  ctx.waitUntil(ingestPassiveMessage(message, text, env));
  return Response.json({ ok: true });
}

async function ingestPassiveMessage(message: { message_id: number; date?: number; chat: { id: string | number; title?: string; username?: string; type: string } }, text: string, env: Env): Promise<void> {
  const config = getConfig(env);
  const messages = new MessageRepository(env.DB);
  const assets = new AssetRepository(env.DB);
  const tokens = new TokenRepository(env.DB);
  const wallets = new WalletRepository(env.DB);
  const jobs = new JobRepository(env.DB);
  const chatId = await messages.upsertChat({
    telegramChatId: String(message.chat.id),
    title: message.chat.title ?? message.chat.username,
    type: message.chat.type
  });
  const source = await messages.insertSourceMessage({
    chatId,
    telegramMessageId: message.message_id,
    rawText: text,
    rawJson: JSON.stringify(message),
    postedAt: unixSecondsToIso(message.date)
  });
  if (source.duplicate || !source.row) return;

  const parsed = parseMessage(text);
  const providers = [
    new DexscreenerProvider(config.DEXSCREENER_BASE_URL),
    new BirdeyeProvider(config.BIRDEYE_BASE_URL, config.BIRDEYE_API_KEY)
  ];
  const firstSeenAt = nowIso();

  for (const detected of parsed.addresses) {
    const token = await enrichToken(detected.address, detected.chain, providers);
    if (token) {
      const asset = await assets.upsertAsset({
        chain: token.chain,
        address: token.address,
        assetType: "token",
        symbol: token.symbol,
        name: token.name,
        firstSeenAt
      });
      await tokens.insertObservation({ assetId: asset.id, sourceMessageId: source.row.id, token, features: parsed.features });
      await tokens.insertSnapshot(asset.id, token, firstSeenAt);
      for (const minutes of parseSnapshotSchedule(config.SNAPSHOT_SCHEDULE)) {
        await jobs.enqueueUniqueSnapshot(asset.id, addMinutes(new Date(), minutes).toISOString());
      }
    } else {
      const asset = await assets.upsertAsset({ chain: detected.chain, address: detected.address, assetType: "wallet", firstSeenAt });
      await wallets.insertObservation(asset.id, source.row.id, { messageFeatures: parsed.features });
    }
  }

  if (config.AUTO_SCAN_ENABLED.toLowerCase() !== "false") {
    const autoScanTargets = parsed.addresses.slice(0, config.AUTO_SCAN_MAX_ADDRESSES);
    for (const detected of autoScanTargets) {
      const scan = await scanAddress(detected.address, env, false);
      await sendTelegramMessage(config.TELEGRAM_BOT_TOKEN, message.chat.id, scan);
      await forwardToMaestroIfConfigured(config, message.chat.id, detected.address);
    }
  }

  logger.info("ingested message", { chatId, messageId: message.message_id, addresses: parsed.addresses.length });
}

async function forwardToMaestroIfConfigured(config: ReturnType<typeof getConfig>, chatId: string | number, address: string): Promise<void> {
  if (config.MAESTRO_FORWARD_ENABLED.toLowerCase() !== "true") return;
  if (!config.MAESTRO_BOT_USERNAME) return;
  const username = config.MAESTRO_BOT_USERNAME.startsWith("@") ? config.MAESTRO_BOT_USERNAME : `@${config.MAESTRO_BOT_USERNAME}`;
  const payload = config.MAESTRO_FORWARD_TEMPLATE.replaceAll("{address}", address);
  await sendTelegramMessage(config.TELEGRAM_BOT_TOKEN, chatId, `${username} ${payload}`);
}
