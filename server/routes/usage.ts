import { Router } from 'express'
import db from '../db.js'
import { authMiddleware } from './auth.js'

const router = Router()
router.use(authMiddleware)

function timeRangeToMs(range: string): number {
  const map: Record<string, number> = {
    '1h': 60 * 60 * 1000,
    '6h': 6 * 60 * 60 * 1000,
    '12h': 12 * 60 * 60 * 1000,
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
    '30d': 30 * 24 * 60 * 60 * 1000,
  }
  return map[range] || map['24h']
}

// GET /api/overview
router.get('/overview', (req, res) => {
  const range = (req.query.range as string) || '24h'
  const ms = timeRangeToMs(range)
  const since = new Date(Date.now() - ms).toISOString()
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()

  const totalTokens = db.prepare(`
    SELECT COALESCE(SUM(input_tokens + output_tokens), 0) as total
    FROM usage_logs WHERE timestamp >= ?
  `).get(since) as { total: number }

  const monthlyCost = db.prepare(`
    SELECT COALESCE(SUM(total_cost), 0) as total
    FROM usage_logs WHERE timestamp >= ?
  `).get(monthStart) as { total: number }

  const totalRuns = db.prepare(`
    SELECT COUNT(*) as total
    FROM usage_logs WHERE timestamp >= ?
  `).get(since) as { total: number }

  // Token history by hour buckets
  const bucketSize = Math.max(Math.floor(ms / 24), 60 * 60 * 1000) // ~24 buckets
  const tokenHistory = db.prepare(`
    SELECT
      datetime((CAST(strftime('%s', timestamp) AS INTEGER) / ${Math.floor(bucketSize / 1000)}) * ${Math.floor(bucketSize / 1000)}, 'unixepoch') as time,
      COALESCE(SUM(input_tokens + output_tokens), 0) as tokens
    FROM usage_logs
    WHERE timestamp >= ?
    GROUP BY time
    ORDER BY time
  `).all(since) as { time: string; tokens: number }[]

  const runsHistory = db.prepare(`
    SELECT
      datetime((CAST(strftime('%s', timestamp) AS INTEGER) / ${Math.floor(bucketSize / 1000)}) * ${Math.floor(bucketSize / 1000)}, 'unixepoch') as time,
      COUNT(*) as runs
    FROM usage_logs
    WHERE timestamp >= ?
    GROUP BY time
    ORDER BY time
  `).all(since) as { time: string; runs: number }[]

  res.json({
    total_tokens: totalTokens.total,
    monthly_cost: monthlyCost.total,
    monthly_budget: 10,
    total_runs: totalRuns.total,
    token_history: tokenHistory,
    runs_history: runsHistory,
  })
})

// GET /api/usage/limits
router.get('/usage/limits', (_req, res) => {
  const hourAgo = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString()
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString()

  const hourlyCost = db.prepare(`
    SELECT COALESCE(SUM(total_cost), 0) as total FROM usage_logs WHERE timestamp >= ?
  `).get(hourAgo) as { total: number }

  const weeklyCost = db.prepare(`
    SELECT COALESCE(SUM(total_cost), 0) as total FROM usage_logs WHERE timestamp >= ?
  `).get(weekAgo) as { total: number }

  const monthlyCost = db.prepare(`
    SELECT COALESCE(SUM(total_cost), 0) as total FROM usage_logs WHERE timestamp >= ?
  `).get(monthStart) as { total: number }

  const weeklyReset = new Date(Date.now() + (7 - new Date().getDay()) * 24 * 60 * 60 * 1000).toISOString()

  res.json({
    hourly: { used: hourlyCost.total, limit: 5 },
    daily: { used: monthlyCost.total / 30, limit: 1 },
    weekly: { used: weeklyCost.total, limit: 6, resets_at: weeklyReset },
    monthly: { used: monthlyCost.total, limit: 10 },
  })
})

// GET /api/usage/overtime
router.get('/usage/overtime', (req, res) => {
  const range = (req.query.range as string) || '24h'
  const ms = timeRangeToMs(range)
  const since = new Date(Date.now() - ms).toISOString()
  const bucketSize = Math.max(Math.floor(ms / 12), 60 * 60 * 1000)
  const bucketSec = Math.floor(bucketSize / 1000)

  // Get distinct models
  const models = db.prepare(`
    SELECT DISTINCT model FROM usage_logs WHERE timestamp >= ? ORDER BY model
  `).all(since) as { model: string }[]

  // Requests by model
  const requestsByModel = db.prepare(`
    SELECT
      datetime((CAST(strftime('%s', timestamp) AS INTEGER) / ${bucketSec}) * ${bucketSec}, 'unixepoch') as time,
      model,
      COUNT(*) as count
    FROM usage_logs WHERE timestamp >= ?
    GROUP BY time, model ORDER BY time
  `).all(since) as { time: string; model: string; count: number }[]

  // Spend by model
  const spendByModel = db.prepare(`
    SELECT
      datetime((CAST(strftime('%s', timestamp) AS INTEGER) / ${bucketSec}) * ${bucketSec}, 'unixepoch') as time,
      model,
      COALESCE(SUM(total_cost), 0) as cost
    FROM usage_logs WHERE timestamp >= ?
    GROUP BY time, model ORDER BY time
  `).all(since) as { time: string; model: string; cost: number }[]

  // All tokens
  const allTokens = db.prepare(`
    SELECT
      datetime((CAST(strftime('%s', timestamp) AS INTEGER) / ${bucketSec}) * ${bucketSec}, 'unixepoch') as time,
      COALESCE(SUM(input_tokens + output_tokens), 0) as tokens
    FROM usage_logs WHERE timestamp >= ?
    GROUP BY time ORDER BY time
  `).all(since) as { time: string; tokens: number }[]

  // Pivot requests
  const requestsMap = new Map<string, Record<string, number | string>>()
  for (const row of requestsByModel) {
    if (!requestsMap.has(row.time)) requestsMap.set(row.time, { time: row.time })
    requestsMap.get(row.time)![row.model] = row.count
  }

  const spendMap = new Map<string, Record<string, number | string>>()
  for (const row of spendByModel) {
    if (!spendMap.has(row.time)) spendMap.set(row.time, { time: row.time })
    spendMap.get(row.time)![row.model] = row.cost
  }

  res.json({
    requests_by_model: Array.from(requestsMap.values()),
    spend_by_model: Array.from(spendMap.values()),
    all_tokens: allTokens,
    models: models.map(m => m.model),
  })
})

// GET /api/usage/table
router.get('/usage/table', (req, res) => {
  const page = Math.max(1, parseInt(req.query.page as string) || 1)
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50))
  const offset = (page - 1) * limit

  const total = (db.prepare('SELECT COUNT(*) as c FROM usage_logs').get() as { c: number }).c
  const pages = Math.ceil(total / limit)

  const data = db.prepare(`
    SELECT ul.*, p.name as provider_name
    FROM usage_logs ul
    LEFT JOIN providers p ON p.id = ul.provider_id
    ORDER BY ul.timestamp DESC
    LIMIT ? OFFSET ?
  `).all(limit, offset)

  res.json({ data, total, page, pages })
})

// POST /api/usage
router.post('/usage', (req, res) => {
  const { provider_id, model, input_tokens, output_tokens, total_cost, request_type, latency_ms, status, timestamp } = req.body
  const total_tokens = (input_tokens || 0) + (output_tokens || 0)

  const result = db.prepare(`
    INSERT INTO usage_logs (provider_id, model, input_tokens, output_tokens, total_cost, request_type, latency_ms, status, timestamp)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(provider_id, model || 'unknown', input_tokens || 0, output_tokens || 0, total_cost || 0, request_type || 'chat', latency_ms || 0, status || 'success', timestamp || new Date().toISOString())

  res.json({ id: result.lastInsertRowid, ...req.body, total_tokens })
})

// GET /api/models
router.get('/models', (req, res) => {
  const range = (req.query.range as string) || '24h'
  const ms = timeRangeToMs(range)
  const since = new Date(Date.now() - ms).toISOString()

  const stats = db.prepare(`
    SELECT
      model,
      provider_id as provider,
      COALESCE(SUM(input_tokens + output_tokens), 0) as total_tokens,
      COALESCE(SUM(total_cost), 0) as total_cost,
      COUNT(*) as request_count
    FROM usage_logs
    WHERE timestamp >= ?
    GROUP BY model, provider_id
    ORDER BY total_cost DESC
  `).all(since)

  res.json(stats)
})

export default router