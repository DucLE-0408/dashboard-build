import { useState, useEffect, useCallback, createContext, useContext } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Providers from './pages/Providers'
import Settings from './pages/Settings'
import Login from './pages/Login'

interface UserContextType {
  user: { id: number; username: string } | null
  loading: boolean
  onLogin: (token: string, user: { id: number; username: string }) => void
  onLogout: () => void
}

export const UserContext = createContext<UserContextType>({
  user: null,
  loading: true,
  onLogin: () => {},
  onLogout: () => {},
})

export function useUser() {
  return useContext(UserContext)
}

function AuthGuard({ user, loading }: { user: { id: number; username: string } | null; loading: boolean }) {
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--color-canvas)] flex items-center justify-center">
        <div className="text-[var(--color-text-muted)]">Đang tải...</div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/providers" element={<Providers />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
    </Routes>
  )
}

function LoginPage({ onLogin, loading }: { onLogin: (token: string, user: { id: number; username: string }) => void; loading: boolean }) {
  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--color-canvas)] flex items-center justify-center">
        <div className="text-[var(--color-text-muted)]">Đang tải...</div>
      </div>
    )
  }
  return <Login onLogin={onLogin} />
}

export default function App() {
  const [user, setUser] = useState<{ id: number; username: string } | null>(null)
  const [loading, setLoading] = useState(true)

  const checkSession = useCallback(async () => {
    const token = localStorage.getItem('auth_token')
    const savedUser = localStorage.getItem('auth_user')
    if (!token || !savedUser) {
      setUser(null)
      setLoading(false)
      return
    }

    try {
      const res = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      if (res.ok) {
        const data = await res.json()
        setUser(data.user)
      } else {
        localStorage.removeItem('auth_token')
        localStorage.removeItem('auth_user')
        setUser(null)
      }
    } catch {
      setUser(JSON.parse(savedUser))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    checkSession()
  }, [checkSession])

  const handleLogin = useCallback((token: string, userData: { id: number; username: string }) => {
    setUser(userData)
  }, [])

  const handleLogout = useCallback(() => {
    const token = localStorage.getItem('auth_token')
    if (token) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      }).catch(() => {})
    }
    localStorage.removeItem('auth_token')
    localStorage.removeItem('auth_user')
    setUser(null)
  }, [])

  return (
    <UserContext.Provider value={{ user, loading, onLogin: handleLogin, onLogout: handleLogout }}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={
            user && !loading
              ? <Navigate to="/" replace />
              : <LoginPage onLogin={handleLogin} loading={loading} />
          } />
          <Route path="/*" element={<AuthGuard user={user} loading={loading} />} />
        </Routes>
      </BrowserRouter>
    </UserContext.Provider>
  )
}
