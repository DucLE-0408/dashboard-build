import { Router, Request, Response } from 'express'
import { authMiddleware } from './auth.js'
import db from '../db.js'

const router = Router()
router.use(authMiddleware)

interface Setting {
  key: string
  value: string
  updated_at: string
}

// GET /api/settings
router.get('/', (_req: Request, res: Response) => {
  const settings = db.prepare('SELECT * FROM settings ORDER BY key').all() as Setting[]
  const result: Record<string, string> = {}
  for (const s of settings) {
    result[s.key] = s.value
  }
  res.json(result)
})

// PUT /api/settings
router.put('/', (req: Request, res: Response) => {
  const updates = req.body as Record<string, string>
  if (!updates || typeof updates !== 'object') {
    res.status(400).json({ error: 'Body must be a key-value object' })
    return
  }

  const upsert = db.prepare(`
    INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `)

  const now = new Date().toISOString()
  const transaction = db.transaction(() => {
    for (const [key, value] of Object.entries(updates)) {
      upsert.run(key, String(value), now)
    }
  })

  transaction()

  const settings = db.prepare('SELECT * FROM settings ORDER BY key').all() as Setting[]
  const result: Record<string, string> = {}
  for (const s of settings) {
    result[s.key] = s.value
  }

  res.json({ ok: true, settings: result })
})

// GET /api/settings/:key
router.get('/:key', (req: Request, res: Response) => {
  const setting = db.prepare('SELECT * FROM settings WHERE key = ?').get(req.params.key) as Setting | undefined
  if (!setting) {
    res.status(404).json({ error: 'Setting not found' })
    return
  }
  res.json({ [setting.key]: setting.value })
})

export default router
