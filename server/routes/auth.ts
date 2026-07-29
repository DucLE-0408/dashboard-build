import { Router, Request, Response } from 'express'
import crypto from 'crypto'
import bcrypt from 'bcrypt'
import db from '../db.js'

const router = Router()

// Password hashing using bcrypt (async, salted)
const SALT_ROUNDS = 12
const BCRYPT_PREFIX = '$2b$'

async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS)
}

// Legacy SHA-256 (pre-migration) — used only for verification then rehash
function legacyHash(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex')
}

// Verify a password against a stored hash. Handles both bcrypt and legacy SHA-256.
// On legacy match, rehashes the password with bcrypt transparently.
async function verifyPassword(password: string, storedHash: string, userId: number): Promise<boolean> {
  if (storedHash.startsWith(BCRYPT_PREFIX)) {
    return bcrypt.compare(password, storedHash)
  }
  // Legacy SHA-256 hash — verify then migrate
  if (storedHash === legacyHash(password)) {
    const newHash = await bcrypt.hash(password, SALT_ROUNDS)
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, userId)
    return true
  }
  return false
}

function generateToken(): string {
  return crypto.randomBytes(32).toString('hex')
}

// POST /api/auth/register
router.post('/register', async (req: Request, res: Response) => {
  const { username, password } = req.body

  if (!username || !password) {
    res.status(400).json({ error: 'Username and password required' })
    return
  }

  if (username.length < 3 || password.length < 4) {
    res.status(400).json({ error: 'Username must be 3+ chars, password 4+ chars' })
    return
  }

  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username)
  if (existing) {
    res.status(409).json({ error: 'Username already exists' })
    return
  }

  const passwordHash = await hashPassword(password)
  const result = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(username, passwordHash)

  // Create session token
  const token = generateToken()
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days
  db.prepare('INSERT INTO auth_tokens (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, result.lastInsertRowid, expiresAt)

  res.json({
    ok: true,
    token,
    user: { id: result.lastInsertRowid, username }
  })
})

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
  const { username, password } = req.body

  if (!username || !password) {
    res.status(400).json({ error: 'Username and password required' })
    return
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username) as any
  if (!user) {
    res.status(401).json({ error: 'Invalid credentials' })
    return
  }

  const passwordMatch = await verifyPassword(password, user.password_hash, user.id)
  if (!passwordMatch) {
    res.status(401).json({ error: 'Invalid credentials' })
    return
  }

  // Create session token
  const token = generateToken()
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
  db.prepare('INSERT INTO auth_tokens (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, user.id, expiresAt)

  res.json({
    ok: true,
    token,
    user: { id: user.id, username: user.username }
  })
})

// POST /api/auth/logout
router.post('/logout', (req: Request, res: Response) => {
  const token = req.headers.authorization?.replace('Bearer ', '')
  if (token) {
    db.prepare('DELETE FROM auth_tokens WHERE token = ?').run(token)
  }
  res.json({ ok: true })
})

// GET /api/auth/me - Get current user from token
router.get('/me', (req: Request, res: Response) => {
  const token = req.headers.authorization?.replace('Bearer ', '')
  if (!token) {
    res.status(401).json({ error: 'Not authenticated' })
    return
  }

  const tokenRow = db.prepare(`
    SELECT t.*, u.username, u.id as user_id
    FROM auth_tokens t
    JOIN users u ON u.id = t.user_id
    WHERE t.token = ? AND t.expires_at > datetime('now')
  `).get(token) as any

  if (!tokenRow) {
    res.status(401).json({ error: 'Invalid or expired token' })
    return
  }

  res.json({
    ok: true,
    user: { id: tokenRow.user_id, username: tokenRow.username }
  })
})

// Auth middleware - attach userId to request
export function authMiddleware(req: Request, res: Response, next: Function) {
  const token = req.headers.authorization?.replace('Bearer ', '')
  if (!token) {
    res.status(401).json({ error: 'Not authenticated' })
    return
  }

  const tokenRow = db.prepare(`
    SELECT t.user_id
    FROM auth_tokens t
    WHERE t.token = ? AND t.expires_at > datetime('now')
  `).get(token) as any

  if (!tokenRow) {
    res.status(401).json({ error: 'Invalid or expired token' })
    return
  }

  ;(req as any).userId = tokenRow.user_id
  next()
}

export default router
