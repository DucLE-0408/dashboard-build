import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { RefreshCw } from 'lucide-react'

interface Props {
  onRefresh?: () => void
  refreshing?: boolean
  rightContent?: React.ReactNode
}

export default function TopNav({ onRefresh, refreshing, rightContent }: Props) {
  const [target, setTarget] = useState<HTMLElement | null>(null)

  useEffect(() => {
    setTarget(document.getElementById('header-actions'))
  }, [])

  if (!target) return null

  return createPortal(
    <>
      {onRefresh && (
        <button type="button" onClick={onRefresh} disabled={refreshing} className="btn-ghost">
          <RefreshCw size={13} aria-hidden="true" className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Đang làm mới...' : 'Làm mới'}
        </button>
      )}
      {rightContent}
    </>,
    target,
  )
}
