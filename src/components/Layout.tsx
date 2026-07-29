import { NavLink, Outlet } from 'react-router-dom'
import { useUser } from '../App'

function getNavClass(isActive: boolean): string {
  const base = 'text-sm pb-1.5 border-b-2 transition-colors duration-150'
  return isActive
    ? `${base} text-[var(--color-accent)] border-[var(--color-accent)] font-semibold`
    : `${base} text-[var(--color-text)] border-transparent font-normal hover:text-[var(--color-accent-hover)]`
}

export default function Layout() {
  const { user, onLogout } = useUser()
  const dateStr = new Date().toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="min-h-screen bg-[var(--color-canvas)]">
      <header className="px-[var(--page-gutter)] pt-6">
        <div className="mx-auto max-w-[1180px]">
          <div className="h-[3px] bg-[var(--color-text)]" />
          <div className="h-px bg-[var(--color-text)] mb-3" />

          <div className="flex items-baseline justify-between flex-wrap gap-2">
            <div>
              <div className="font-[family-name:var(--font-heading)] font-semibold text-[34px] leading-none text-[var(--color-text)]">
                DASHBOARD·UI
              </div>
              <div className="italic text-sm opacity-70 mt-1 text-[var(--color-text)]">
                Theo dõi mức dùng &amp; chi phí API
              </div>
            </div>
            <time className="text-right text-xs opacity-60 text-[var(--color-text)]">{dateStr}</time>
          </div>

          <div className="h-px bg-[var(--color-border)] mt-3" />

          <nav aria-label="Điều hướng chính" className="flex min-h-14 items-center gap-4 py-2 flex-wrap">
            <NavLink to="/" end className={({ isActive }) => getNavClass(isActive)}>Mức dùng</NavLink>
            <NavLink to="/providers" className={({ isActive }) => getNavClass(isActive)}>Nhà cung cấp</NavLink>
            <NavLink to="/settings" className={({ isActive }) => getNavClass(isActive)}>Cài đặt</NavLink>

            <div className="ml-auto flex items-center gap-3 flex-wrap justify-end">
              <div id="header-actions" className="contents" />
              <span className="text-xs opacity-65 text-[var(--color-text)] max-w-32 truncate">{user?.username}</span>
              <button
                type="button"
                onClick={onLogout}
                className="text-xs text-[var(--color-accent)] hover:text-[var(--color-accent-hover)] cursor-pointer"
              >
                Đăng xuất
              </button>
            </div>
          </nav>

          <div className="h-px bg-[var(--color-border)]" />
        </div>
      </header>

      <main>
        <Outlet />
      </main>
    </div>
  )
}
