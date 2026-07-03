CREATE TABLE IF NOT EXISTS chats (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  telegram_chat_id TEXT NOT NULL UNIQUE,
  title TEXT,
  type TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS source_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_id INTEGER NOT NULL,
  telegram_message_id INTEGER NOT NULL,
  raw_text TEXT NOT NULL,
  raw_json TEXT NOT NULL,
  posted_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (chat_id) REFERENCES chats(id),
  UNIQUE(chat_id, telegram_message_id)
);

CREATE TABLE IF NOT EXISTS assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chain TEXT NOT NULL,
  address TEXT NOT NULL,
  asset_type TEXT NOT NULL CHECK(asset_type IN ('token', 'wallet')),
  symbol TEXT,
  name TEXT,
  first_seen_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(chain, address, asset_type)
);

CREATE TABLE IF NOT EXISTS token_observations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id INTEGER NOT NULL,
  source_message_id INTEGER,
  first_seen_price REAL,
  first_seen_market_cap REAL,
  first_seen_liquidity REAL,
  first_seen_volume_5m REAL,
  first_seen_volume_1h REAL,
  first_seen_buys_5m INTEGER,
  first_seen_sells_5m INTEGER,
  first_seen_holders INTEGER,
  first_seen_age_minutes INTEGER,
  first_seen_boosted INTEGER,
  first_seen_trending INTEGER,
  first_seen_profiled INTEGER,
  first_seen_cto INTEGER,
  first_seen_top10_pct REAL,
  first_seen_creator_hold_pct REAL,
  feature_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (asset_id) REFERENCES assets(id),
  FOREIGN KEY (source_message_id) REFERENCES source_messages(id),
  UNIQUE(asset_id, source_message_id)
);

CREATE TABLE IF NOT EXISTS token_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id INTEGER NOT NULL,
  observed_at TEXT NOT NULL,
  price REAL,
  market_cap REAL,
  liquidity REAL,
  volume_5m REAL,
  volume_1h REAL,
  volume_24h REAL,
  buys_5m INTEGER,
  sells_5m INTEGER,
  holders INTEGER,
  top10_pct REAL,
  source_json TEXT NOT NULL,
  FOREIGN KEY (asset_id) REFERENCES assets(id),
  UNIQUE(asset_id, observed_at)
);

CREATE TABLE IF NOT EXISTS token_outcomes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id INTEGER NOT NULL,
  tracking_window_hours INTEGER NOT NULL,
  max_return_multiple REAL,
  max_drawdown_pct REAL,
  did_2x INTEGER NOT NULL,
  did_3x INTEGER NOT NULL,
  did_5x INTEGER NOT NULL,
  profitable INTEGER NOT NULL,
  computed_at TEXT NOT NULL,
  FOREIGN KEY (asset_id) REFERENCES assets(id),
  UNIQUE(asset_id, tracking_window_hours)
);

CREATE TABLE IF NOT EXISTS wallet_observations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  asset_id INTEGER NOT NULL,
  source_message_id INTEGER,
  feature_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (asset_id) REFERENCES assets(id),
  FOREIGN KEY (source_message_id) REFERENCES source_messages(id),
  UNIQUE(asset_id, source_message_id)
);

CREATE TABLE IF NOT EXISTS patterns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pattern_key TEXT NOT NULL UNIQUE,
  pattern_type TEXT NOT NULL,
  sample_size INTEGER NOT NULL,
  winners INTEGER NOT NULL,
  losers INTEGER NOT NULL,
  win_rate REAL NOT NULL,
  avg_max_return_multiple REAL,
  median_max_return_multiple REAL,
  stats_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  run_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'running', 'done', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_jobs_due ON jobs(status, run_at);
CREATE INDEX IF NOT EXISTS idx_assets_lookup ON assets(chain, address);
CREATE INDEX IF NOT EXISTS idx_snapshots_asset_time ON token_snapshots(asset_id, observed_at);
CREATE INDEX IF NOT EXISTS idx_outcomes_profitable ON token_outcomes(profitable, computed_at);
