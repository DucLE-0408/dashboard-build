import { useState } from 'react'
import { ArrowRight } from 'lucide-react'

interface Props {
  onLogin: (token: string, user: { id: number; username: string }) => void
}

export default function Login({ onLogin }: Props) {
  const [isRegister, setIsRegister] = useState(false)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login'
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Xác thực thất bại')
        return
      }

      localStorage.setItem('auth_token', data.token)
      localStorage.setItem('auth_user', JSON.stringify(data.user))
      onLogin(data.token, data.user)
    } catch {
      setError('Lỗi kết nối. Server đã chạy chưa?')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] flex items-center justify-center p-4">
      <div className="w-full max-w-[380px] animate-fade-in">
        <div className="text-center mb-6">
          <div className="font-[family-name:var(--font-heading)] font-semibold text-[28px] leading-none mb-2 text-[var(--color-text)]">DASHBOARD·UI</div>
          <div className="italic text-[13px] opacity-65 text-[var(--color-text)]">Theo dõi mức dùng &amp; chi phí API</div>
        </div>

        <div className="card p-4 shadow-[0_8px_28px_rgba(32,30,29,0.08)]">
          <h1 className="font-[family-name:var(--font-heading)] text-base font-semibold mb-0.5">
            {isRegister ? 'Tạo tài khoản' : 'Đăng nhập'}
          </h1>
          <p className="text-[13px] text-text-muted opacity-70 mb-4">
            {isRegister ? 'Nhập thông tin để bắt đầu' : 'Chào mừng trở lại'}
          </p>

          {error && (
            <div role="alert" className="mb-3 text-xs text-data-error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label htmlFor="username" className="block text-xs font-semibold mb-1">Tên đăng nhập</label>
              <input
                id="username"
                name="username"
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="username"
                autoComplete="username"
                required
                minLength={3}
                className="input-base"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold mb-1">Mật khẩu</label>
              <input
                id="password"
                name="password"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                required
                minLength={4}
                className="input-base"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-canvas/30 border-t-canvas rounded-full animate-spin" />
                  Đang xử lý...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  {isRegister ? 'Tạo tài khoản' : 'Đăng nhập'}
                  <ArrowRight size={14} aria-hidden="true" />
                </span>
              )}
            </button>
          </form>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => { setIsRegister(!isRegister); setError('') }}
              className="text-xs text-accent hover:text-accent-hover transition-colors cursor-pointer"
            >
              {isRegister ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
