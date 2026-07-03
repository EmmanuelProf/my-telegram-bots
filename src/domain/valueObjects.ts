import { z } from "zod";

export const EnvSchema = z.object({
  TELEGRAM_BOT_TOKEN: z.string().min(1),
  TELEGRAM_WEBHOOK_SECRET: z.string().min(16),
  DEXSCREENER_BASE_URL: z.string().url().default("https://api.dexscreener.com"),
  BIRDEYE_API_KEY: z.string().optional(),
  BIRDEYE_BASE_URL: z.string().url().default("https://public-api.birdeye.so"),
  HELIUS_API_KEY: z.string().optional(),
  HELIUS_BASE_URL: z.string().url().default("https://api-mainnet.helius-rpc.com"),
  SOLANA_RPC_URL: z.string().url().default("https://api.mainnet-beta.solana.com"),
  PUMPFUN_BASE_URL: z.string().url().default("https://frontend-api-v3.pump.fun"),
  PUMPFUN_API_TOKEN: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-5.2"),
  AI_INSIGHTS_ENABLED: z.string().default("false"),
  AUTO_SCAN_ENABLED: z.string().default("true"),
  AUTO_SCAN_MAX_ADDRESSES: z.coerce.number().int().positive().default(3),
  MAESTRO_FORWARD_ENABLED: z.string().default("false"),
  MAESTRO_BOT_USERNAME: z.string().optional(),
  MAESTRO_FORWARD_TEMPLATE: z.string().default("{address}"),
  PROFIT_MULTIPLE_THRESHOLD: z.coerce.number().positive().default(2),
  PROFIT_WINDOW_HOURS: z.coerce.number().int().positive().default(24),
  MIN_LIQUIDITY_THRESHOLD: z.coerce.number().nonnegative().default(10000),
  SNAPSHOT_SCHEDULE: z.string().default("5m,15m,1h,4h,24h")
});

export type RuntimeConfig = z.infer<typeof EnvSchema>;

export const TelegramUpdateSchema = z.object({
  update_id: z.number(),
  message: z.unknown().optional(),
  channel_post: z.unknown().optional()
});

export const TelegramMessageSchema = z.object({
  message_id: z.number(),
  date: z.number().optional(),
  text: z.string().optional(),
  caption: z.string().optional(),
  chat: z.object({
    id: z.union([z.number(), z.string()]),
    title: z.string().optional(),
    username: z.string().optional(),
    type: z.string()
  })
});
