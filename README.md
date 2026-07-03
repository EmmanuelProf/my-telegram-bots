# Pattern Alpha Bot

Telegram intelligence bot for token and wallet observation. It ingests Telegram channel/group posts, detects Solana and EVM addresses, enriches token data with provider APIs, stores first-seen snapshots, tracks follow-up outcomes, and ranks recurring pattern correlations. It never trades and never claims guaranteed profit.

## MVP Capabilities

- Telegram Bot API webhook at `/telegram/webhook`
- Passive `channel_post` and group message ingestion
- `/scan <address>` token scan
- `/wallet <address>` lightweight wallet scan
- `/patterns`, `/patterns winners`, `/patterns losers`, `/patterns token <address>`
- `/recent`, `/health`, `/start`, `/help`
- Cloudflare Workers + D1 deployment
- Dexscreener market adapter
- Birdeye token overview adapter when an API key is set
- Helius Solana event/wallet adapter boundary without fake PnL claims
- Scheduled snapshots and deterministic outcome labels

## Setup

```bash
npm install
cp .dev.vars.example .dev.vars
```

Edit `.dev.vars`:

- `TELEGRAM_BOT_TOKEN`: from BotFather
- `TELEGRAM_WEBHOOK_SECRET`: long random string
- `BIRDEYE_API_KEY`: optional for richer token overview
- `HELIUS_API_KEY`: optional for Solana event monitoring
- `PROFIT_MULTIPLE_THRESHOLD`: default `2`
- `PROFIT_WINDOW_HOURS`: default `24`
- `MIN_LIQUIDITY_THRESHOLD`: default `10000`
- `SNAPSHOT_SCHEDULE`: default `5m,15m,1h,4h,24h`

## D1

```bash
npx wrangler d1 create pattern-alpha-bot
```

Put the returned database id into `wrangler.toml`, then run:

```bash
npm run db:migrate:local
npm run db:migrate:remote
```

## Local Development

```bash
npm run dev
```

Local health check:

```bash
curl http://localhost:8787/health
```

Test a webhook locally:

```bash
curl -X POST http://localhost:8787/telegram/webhook \
  -H "content-type: application/json" \
  -H "X-Telegram-Bot-Api-Secret-Token: replace_with_a_long_random_secret" \
  -d '{"update_id":1,"channel_post":{"message_id":1,"date":1710000000,"text":"alpha So11111111111111111111111111111111111111112","chat":{"id":-100123,"type":"channel","title":"Alpha"}}}'
```

Trigger scheduled jobs locally:

```bash
curl "http://localhost:8787/__scheduled?cron=*+*+*+*+*"
```

## Telegram Setup

1. Create a bot with BotFather.
2. Disable privacy if you want group messages beyond commands.
3. Add the bot to your channel/group.
4. Deploy the Worker.
5. Set the webhook:

```bash
curl "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
  -d "url=https://YOUR_WORKER.workers.dev/telegram/webhook" \
  -d "secret_token=$TELEGRAM_WEBHOOK_SECRET" \
  -d 'allowed_updates=["message","channel_post"]'
```

Telegram sends HTTPS POST updates to the Worker. The Worker verifies `X-Telegram-Bot-Api-Secret-Token`.

## Cloudflare Deployment

```bash
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put BIRDEYE_API_KEY
npx wrangler secret put HELIUS_API_KEY
npm run deploy
```

Only set Birdeye/Helius secrets if you use them.

## Example Telegram Outputs

`/scan So11111111111111111111111111111111111111112`

```text
Summary
SOL / Wrapped SOL
Chain: solana
Source: Dexscreener,Birdeye

Market
Price: $100.00
Liquidity: $50.0k
Market cap: $1.00m
Volume 5m / 1h / 24h: $100.00 / $1.0k / $10.0k

Activity
Buys/Sells 5m: 10 / 2
Age: 42m
Holders: insufficient data

Risk flags
No major simple flags.
```

`/patterns winners`

```text
1. chain=solana|mc=50k-250k|liq=10k-50k|age=15m-60m|buySell=2to4|top10=unknown|boosted=true|cto=true|smart=false|kol=true
win rate: 66.7%, sample: 6, winners: 4
```

## Profit Logic

Profit is deterministic and configurable. The bot compares the first-seen price with the highest snapshot price in the configured tracking window. It marks an asset profitable only when:

- `max_return_multiple >= PROFIT_MULTIPLE_THRESHOLD`
- liquidity snapshots do not drop below `MIN_LIQUIDITY_THRESHOLD`

This tracks correlations between first-seen features and later outcomes. It does not prove causation.

## Provider Notes

- Dexscreener is used for broad token/pair market data.
- Birdeye is used only when `BIRDEYE_API_KEY` is configured.
- Helius is isolated behind an event provider boundary for Solana enhancements. The MVP does not invent wallet PnL or unsupported metrics.
- If a field is unavailable, replies say `insufficient data`.

## How To Add Discord Later

Add a Discord adapter next to `src/adapters/telegram`, normalize Discord messages into the same core ingestion shape, and call the existing domain services:

- `parseMessage`
- `enrichToken`
- `AssetRepository`
- `TokenRepository`
- `WalletRepository`
- `JobRepository`

The domain and provider layers do not depend on Telegram.

## MVP Limitations

- Address classification cannot always prove token vs wallet without provider confirmation.
- EVM scanning defaults to Ethereum for provider lookups in v1.
- Wallet intelligence is intentionally lightweight to avoid burning API limits and making unsupported PnL claims.
- Pattern stats are deterministic bins and SQL-style aggregation, not ML.
- Provider rate limits and missing data can reduce scan completeness.
- WebSocket streaming is not included in the Worker MVP; scheduled snapshots keep costs predictable.

## Quality Checks

```bash
npm run typecheck
npm test
```
