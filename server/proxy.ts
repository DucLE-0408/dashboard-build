import { Router, Request, Response } from 'express'
import http from 'http'
import https from 'https'
import { URL } from 'url'
import db from './db.js'

// Proxy timeout: 60s for non-streaming, 300s for streaming
const PROXY_TIMEOUT_MS = 60_000
const PROXY_STREAM_TIMEOUT_MS = 300_000

const router = Router()

// Token cost rates per 1M tokens (approximate)
const MODEL_COSTS: Record<string, { input: number; output: number }> = {
  // OpenAI
  'gpt-4o': { input: 2.50, output: 10.00 },
  'gpt-4o-mini': { input: 0.15, output: 0.60 },
  'gpt-4-turbo': { input: 10.00, output: 30.00 },
  'gpt-3.5-turbo': { input: 0.50, output: 1.50 },
  // Anthropic
  'claude-3-5-sonnet-20241022': { input: 3.00, output: 15.00 },
  'claude-3-5-haiku-20241022': { input: 0.80, output: 4.00 },
  'claude-3-opus-20240229': { input: 15.00, output: 75.00 },
  // Google
  'gemini-2.5-flash': { input: 0.15, output: 0.60 },
  'gemini-2.5-pro': { input: 1.25, output: 10.00 },
  // DeepSeek
  'deepseek-chat': { input: 0.14, output: 0.28 },
  'deepseek-reasoner': { input: 0.55, output: 2.19 },
}

function calculateCost(model: string, inputTokens: number, outputTokens: number): number {
  // Try exact match first, then partial match
  let rates = MODEL_COSTS[model]
  if (!rates) {
    const modelLower = model.toLowerCase()
    for (const [key, value] of Object.entries(MODEL_COSTS)) {
      if (modelLower.includes(key.toLowerCase())) {
        rates = value
        break
      }
    }
  }
  if (!rates) {
    // Default to gpt-4o-mini rates for unknown models
    rates = { input: 0.15, output: 0.60 }
  }
  return (inputTokens * rates.input + outputTokens * rates.output) / 1_000_000
}

interface ProxyConfig {
  providerId: string
  targetUrl: string
  apiKey: string
}

// Parse provider config from request
function getProviderConfig(req: Request): ProxyConfig | null {
  // Extract provider from path: /proxy/:providerId/...
  const pathParts = req.path.split('/').filter(Boolean)
  const providerId = pathParts[1] // /proxy/<providerId>/...

  if (!providerId) return null

  const provider = db.prepare('SELECT * FROM providers WHERE id = ?').get(providerId) as any
  if (!provider) return null

  // Build target URL: remove /proxy/:providerId from path
  const remainingPath = '/' + pathParts.slice(2).join('/')
  const baseUrl = provider.api_base_url.replace(/\/$/, '')
  const targetUrl = baseUrl + remainingPath

  return {
    providerId: provider.id,
    targetUrl,
    apiKey: provider.api_key,
  }
}

// Handle both streaming and non-streaming responses
async function proxyRequest(req: Request, res: Response, config: ProxyConfig) {
  const startTime = Date.now()
  const body = req.body

  try {
    const url = new URL(config.targetUrl)
    const isHttps = url.protocol === 'https:'

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`,
    }

    // Copy relevant headers from original request
    if (req.headers['content-type']) headers['Content-Type'] = req.headers['content-type']
    if (req.headers['anthropic-version']) headers['anthropic-version'] = req.headers['anthropic-version'] as string
    if (req.headers['anthropic-beta']) headers['anthropic-beta'] = req.headers['anthropic-beta'] as string

    const isStreaming = body?.stream === true
    const timeoutMs = isStreaming ? PROXY_STREAM_TIMEOUT_MS : PROXY_TIMEOUT_MS

    // Non-streaming: buffer full response with timeout
    const response = await new Promise<{ statusCode: number; headers: http.IncomingHttpHeaders; body: Buffer }>((resolve, reject) => {
      const options = {
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: url.pathname + url.search,
        method: req.method,
        headers,
        timeout: timeoutMs,
      }

      const transport = isHttps ? https : http
      const proxyReq = transport.request(options, (proxyRes) => {
        const chunks: Buffer[] = []
        proxyRes.on('data', (chunk: Buffer) => chunks.push(chunk))
        proxyRes.on('end', () => {
          resolve({
            statusCode: proxyRes.statusCode || 200,
            headers: proxyRes.headers,
            body: Buffer.concat(chunks),
          })
        })
      })

      proxyReq.on('error', reject)
      proxyReq.on('timeout', () => {
        proxyReq.destroy(new Error(`Upstream timeout after ${timeoutMs}ms`))
      })

      if (req.body && Object.keys(req.body).length > 0) {
        proxyReq.write(JSON.stringify(req.body))
      }
      proxyReq.end()
    })

    const latencyMs = Date.now() - startTime
    const responseBody = response.body.toString('utf-8')

    // Extract token usage from response
    let inputTokens = 0
    let outputTokens = 0
    let model = body?.model || 'unknown'

    if (isStreaming) {
      // Parse SSE chunks for usage info
      const lines = responseBody.split('\n')
      for (const line of lines) {
        if (line.startsWith('data: ') && line !== 'data: [DONE]') {
          try {
            const chunk = JSON.parse(line.slice(6))
            if (chunk.usage) {
              inputTokens = chunk.usage.prompt_tokens || chunk.usage.input_tokens || 0
              outputTokens = chunk.usage.completion_tokens || chunk.usage.output_tokens || 0
            }
            if (chunk.model) model = chunk.model
          } catch {}
        }
      }
    } else {
      // Parse JSON response
      try {
        const json = JSON.parse(responseBody)
        if (json.usage) {
          inputTokens = json.usage.prompt_tokens || json.usage.input_tokens || 0
          outputTokens = json.usage.completion_tokens || json.usage.output_tokens || 0
        }
        if (json.model) model = json.model
      } catch {}
    }

    const cost = calculateCost(model, inputTokens, outputTokens)

    // Log to usage_logs
    db.prepare(`
      INSERT INTO usage_logs (provider_id, model, input_tokens, output_tokens, total_cost, request_type, latency_ms, status, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      config.providerId,
      model,
      inputTokens,
      outputTokens,
      cost,
      'proxy',
      latencyMs,
      response.statusCode < 400 ? 'success' : 'error',
      new Date().toISOString()
    )

    // Log to proxy_requests
    const userId = (req as any).userId || null
    db.prepare(`
      INSERT INTO proxy_requests (user_id, provider_id, method, path, model, input_tokens, output_tokens, total_cost, latency_ms, status_code, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      config.providerId,
      req.method,
      req.path,
      model,
      inputTokens,
      outputTokens,
      cost,
      latencyMs,
      response.statusCode,
      new Date().toISOString()
    )

    // Forward response to client
    res.status(response.statusCode)
    Object.entries(response.headers).forEach(([key, value]) => {
      if (key !== 'transfer-encoding' && key !== 'content-encoding') {
        res.setHeader(key, value as string)
      }
    })
    res.send(responseBody)

  } catch (error) {
    const latencyMs = Date.now() - startTime
    console.error('Proxy error:', error)

    // Log failed request
    db.prepare(`
      INSERT INTO proxy_requests (user_id, provider_id, method, path, model, input_tokens, output_tokens, total_cost, latency_ms, status_code, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      (req as any).userId || null,
      config.providerId,
      req.method,
      req.path,
      body?.model || 'unknown',
      0, 0, 0, latencyMs, 502,
      new Date().toISOString()
    )

    res.status(502).json({ error: 'Proxy error', message: (error as Error).message })
  }
}

// Proxy all requests: /proxy/:providerId/...
router.all('/:providerId/{*splat}', (req: Request, res: Response) => {
  const config = getProviderConfig(req)
  if (!config) {
    res.status(404).json({ error: 'Provider not found' })
    return
  }
  proxyRequest(req, res, config)
})

// GET /proxy/status - Show proxy usage stats
router.get('/status', (_req: Request, res: Response) => {
  const stats = db.prepare(`
    SELECT
      COUNT(*) as total_requests,
      COALESCE(SUM(input_tokens + output_tokens), 0) as total_tokens,
      COALESCE(SUM(total_cost), 0) as total_cost,
      COALESCE(AVG(latency_ms), 0) as avg_latency
    FROM proxy_requests
    WHERE timestamp >= datetime('now', '-24 hours')
  `).get()

  const recentModels = db.prepare(`
    SELECT model, COUNT(*) as count, SUM(input_tokens + output_tokens) as tokens
    FROM proxy_requests
    WHERE timestamp >= datetime('now', '-24 hours')
    GROUP BY model
    ORDER BY count DESC
    LIMIT 10
  `).all()

  res.json({ stats, recentModels })
})

export default router