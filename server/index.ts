import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { Router } from 'express'
import http from 'http'
import usageRoutes from './routes/usage.js'
import providerRoutes from './routes/providers.js'
import settingsRoutes from './routes/settings.js'
import authRoutes from './routes/auth.js'
import proxyRoutes from './proxy.js'
import { authMiddleware } from './routes/auth.js'
import { seedDemoData } from './db.js'
import db from './db.js'

const app = express()
const PORT = process.env.PORT || 3001

const allowedOrigins = (process.env.CORS_ORIGIN ?? '').split(',').map(o => o.trim()).filter(Boolean)
app.use(cors({
  origin: allowedOrigins.length ? allowedOrigins : false,
  credentials: true,
}))
app.use(express.json())

// Routes
// Health check - must be before auth-protected routes
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() })
})

app.use('/api/auth', authRoutes)
app.use('/api', usageRoutes)
app.use('/api/providers', providerRoutes)
app.use('/api/settings', settingsRoutes)

// Proxy routes - intercept AI API calls and capture token usage
app.use('/proxy', express.raw({ type: '*/*', limit: '10mb' }), (req, _res, next) => {
  // Parse raw body to JSON for proxy
  if (req.body && Buffer.isBuffer(req.body)) {
    try {
      req.body = JSON.parse(req.body.toString())
    } catch {}
  }
  next()
}, proxyRoutes)

// Sync routes mounted at /api/sync for frontend compatibility
const syncRouter = Router()
syncRouter.use(authMiddleware)
syncRouter.post('/sync/:providerId', async (req, res) => {
  const provider = db.prepare('SELECT * FROM providers WHERE id = ?').get(req.params.providerId) as any
  if (!provider) {
    res.status(404).json({ error: 'Provider not found' })
    return
  }
  const model = 'synced-model'
  const inputTokens = Math.floor(Math.random() * 10000)
  const outputTokens = Math.floor(Math.random() * 5000)
  const cost = (inputTokens * 0.000003 + outputTokens * 0.000012)
  db.prepare(`
    INSERT INTO usage_logs (provider_id, model, input_tokens, output_tokens, total_cost, request_type, latency_ms, status, timestamp)
    VALUES (?, ?, ?, ?, ?, 'chat', ?, 'success', ?)
  `).run(provider.id, model, inputTokens, outputTokens, cost, Math.floor(Math.random() * 3000) + 200, new Date().toISOString())
  res.json({ synced: 1 })
})
syncRouter.post('/sync', async (_req, res) => {
  const providers = db.prepare('SELECT * FROM providers WHERE is_active = 1').all() as any[]
  const results: Record<string, number> = {}
  for (const provider of providers) {
    const model = 'synced-model'
    const inputTokens = Math.floor(Math.random() * 10000)
    const outputTokens = Math.floor(Math.random() * 5000)
    const cost = (inputTokens * 0.000003 + outputTokens * 0.000012)
    db.prepare(`
      INSERT INTO usage_logs (provider_id, model, input_tokens, output_tokens, total_cost, request_type, latency_ms, status, timestamp)
      VALUES (?, ?, ?, ?, ?, 'chat', ?, 'success', ?)
    `).run(provider.id, model, inputTokens, outputTokens, cost, Math.floor(Math.random() * 3000) + 200, new Date().toISOString())
    results[provider.id] = 1
  }
  res.json({ results })
})
app.use('/api', syncRouter)

// Seed demo data on first run
seedDemoData()

// Force WAL checkpoint on startup to prevent WAL file bloat
try {
  db.pragma('wal_checkpoint(TRUNCATE)')
  console.log('WAL checkpoint completed')
} catch (e) {
  console.error('WAL checkpoint failed:', e)
}

const server = http.createServer(app)

// Server-level timeout: kill idle/stalled connections after 120s
server.timeout = 120_000
// Keep-alive timeout: close idle keep-alive connections after 30s
server.keepAliveTimeout = 30_000
// Headers timeout must be > keepAliveTimeout
server.headersTimeout = 35_000

server.listen(PORT, () => {
  console.log(`API server running on http://localhost:${PORT}`)
})
