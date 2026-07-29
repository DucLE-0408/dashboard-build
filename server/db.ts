import Database from 'better-sqlite3'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DB_PATH = path.join(__dirname, '..', 'data', 'dashboard.db')
const DEMO_API_KEY = process.env.DEMO_API_KEY ?? 'sk-or-demo-key'

// Ensure data directory exists
import fs from 'fs'
const dataDir = path.dirname(DB_PATH)
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

const db = new Database(DB_PATH)

// Enable WAL mode for better concurrent performance
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS providers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    api_key TEXT NOT NULL,
    api_base_url TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS usage_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider_id TEXT NOT NULL,
    model TEXT NOT NULL DEFAULT 'unknown',
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    total_cost REAL NOT NULL DEFAULT 0,
    request_type TEXT NOT NULL DEFAULT 'chat',
    latency_ms INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'success',
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS daily_summaries (
    date DATE NOT NULL,
    provider_id TEXT NOT NULL,
    model TEXT NOT NULL DEFAULT 'unknown',
    total_input_tokens INTEGER NOT NULL DEFAULT 0,
    total_output_tokens INTEGER NOT NULL DEFAULT 0,
    total_cost REAL NOT NULL DEFAULT 0,
    request_count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (date, provider_id, model),
    FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_usage_logs_timestamp ON usage_logs(timestamp);
  CREATE INDEX IF NOT EXISTS idx_usage_logs_provider ON usage_logs(provider_id);
  CREATE INDEX IF NOT EXISTS idx_usage_logs_model ON usage_logs(model);

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS auth_tokens (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at DATETIME NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS proxy_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    provider_id TEXT,
    method TEXT NOT NULL DEFAULT 'POST',
    path TEXT NOT NULL,
    model TEXT,
    input_tokens INTEGER DEFAULT 0,
    output_tokens INTEGER DEFAULT 0,
    total_cost REAL DEFAULT 0,
    latency_ms INTEGER DEFAULT 0,
    status_code INTEGER DEFAULT 200,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE SET NULL
  );

  CREATE INDEX IF NOT EXISTS idx_proxy_requests_timestamp ON proxy_requests(timestamp);
  CREATE INDEX IF NOT EXISTS idx_proxy_requests_user ON proxy_requests(user_id);

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`)

export default db

function seedDefaultSettings() {
  const settingsCount = db.prepare('SELECT COUNT(*) as c FROM settings').get() as { c: number }
  if (settingsCount.c > 0) return

  const defaults: [string, string][] = [
    ['monthly_budget', '10'],
    ['weekly_limit', '6'],
    ['hourly_limit', '5'],
    ['default_range', '24h'],
    ['theme', 'dark'],
    ['currency', 'USD'],
    ['refresh_interval', '30'],
  ]
  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
  for (const [key, value] of defaults) {
    insertSetting.run(key, value)
  }
  console.log('Seeded default settings')
}

seedDefaultSettings()

// Helper: seed demo data if empty
export function seedDemoData() {
  const count = db.prepare('SELECT COUNT(*) as c FROM usage_logs').get() as { c: number }
  if (count.c > 0) return

  // Add a demo provider
db.prepare(`INSERT OR IGNORE INTO providers (id, name, api_key, api_base_url) VALUES (?, ?, ?, ?)`)
    .run('openrouter-demo', 'OpenRouter', DEMO_API_KEY, 'https://openrouter.ai/api/v1')

  const models = [
    'anthropic/claude-3.5-sonnet',
    'openai/gpt-4o',
    'openai/gpt-4o-mini',
    'google/gemini-2.5-flash',
    'deepseek/deepseek-v3',
  ]
  const statuses = ['success', 'success', 'success', 'success', 'rate_limited', 'error']
  const now = Date.now()

  const insert = db.prepare(`
    INSERT INTO usage_logs (provider_id, model, input_tokens, output_tokens, total_cost, request_type, latency_ms, status, timestamp)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)

  const insertMany = db.transaction(() => {
    for (let i = 0; i < 200; i++) {
      const model = models[Math.floor(Math.random() * models.length)]
      const inputTokens = Math.floor(Math.random() * 50000) + 100
      const outputTokens = Math.floor(Math.random() * 20000) + 50
      const cost = (inputTokens * 0.000003 + outputTokens * 0.000012) * (1 + Math.random())
      const latency = Math.floor(Math.random() * 5000) + 200
      const status = statuses[Math.floor(Math.random() * statuses.length)]
      const timestamp = new Date(now - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString()

      insert.run('openrouter-demo', model, inputTokens, outputTokens, cost, 'chat', latency, status, timestamp)
    }
  })

  insertMany()
  console.log('Seeded 200 demo usage logs')
}