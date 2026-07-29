import { Router } from 'express'
import db from '../db.js'
import { authMiddleware } from './auth.js'

const router = Router()
router.use(authMiddleware)

// GET /api/providers
router.get('/', (_req, res) => {
  const providers = db.prepare('SELECT * FROM providers ORDER BY created_at DESC').all()
  res.json(providers)
})

// POST /api/providers
router.post('/', (req, res) => {
  const { name, api_key, api_base_url } = req.body
  if (!name || !api_key) {
    res.status(400).json({ error: 'name and api_key are required' })
    return
  }

  const id = name.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Date.now().toString(36)
  db.prepare(`
    INSERT INTO providers (id, name, api_key, api_base_url) VALUES (?, ?, ?, ?)
  `).run(id, name, api_key, api_base_url || '')

  const provider = db.prepare('SELECT * FROM providers WHERE id = ?').get(id)
  res.json(provider)
})

// DELETE /api/providers/:id
router.delete('/:id', (req, res) => {
  const result = db.prepare('DELETE FROM providers WHERE id = ?').run(req.params.id)
  if (result.changes === 0) {
    res.status(404).json({ error: 'Provider not found' })
    return
  }
  res.json({ ok: true })
})

export default router