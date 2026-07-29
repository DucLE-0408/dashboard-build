import { formatCost } from '../lib/formatters'
import type { UsageLimits as UsageLimitsType } from '../types'

interface Props {
  data: UsageLimitsType | null
  loading: boolean
}

const LIMITS = [
  { key: 'hourly' as const, label: '5 GIỜ' },
  { key: 'weekly' as const, label: 'TUẦN' },
  { key: 'monthly' as const, label: 'THÁNG' },
]

export default function UsageLimits({ data, loading }: Props) {
  return (
    <div>
      <h2 className="section-title mb-4">Giới hạn sử dụng</h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {LIMITS.map(({ key, label }) => {
          const item = data?.[key]
          const used = item?.used ?? 0
          const limit = item?.limit ?? 0
          const percent = limit > 0 ? Math.min((used / limit) * 100, 100) : 0

          if (loading) {
            return (
              <div key={key}>
                <div className="h-3 bg-surface-hover w-24 mb-3 animate-pulse" />
                <div className="h-px bg-surface-hover mb-2 animate-pulse" />
                <div className="h-3 bg-surface-hover w-20 animate-pulse" />
              </div>
            )
          }

          return (
            <div key={key}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs opacity-65 uppercase tracking-[0.06em]">{label}</span>
                <span className="text-xs text-text-muted tabular-nums">{Math.round(percent)}%</span>
              </div>
              <div className="w-full h-px bg-[var(--color-border)] relative mb-2">
                <div
                  className="h-0.5 -mt-px bg-[var(--color-accent)] transition-all duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-text-muted">
                <span>{formatCost(used)} / {formatCost(limit)}</span>
                {key === 'weekly' && data?.weekly?.resets_at && (
                  <span>reset sau {daysUntilReset(data.weekly.resets_at)}d</span>
                )}
                {key === 'monthly' && <span>&nbsp;</span>}
                {key === 'hourly' && <span>&nbsp;</span>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function daysUntilReset(dateStr: string): number {
  if (!dateStr) return 0
  const reset = new Date(dateStr)
  const now = new Date()
  return Math.ceil((reset.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
}
