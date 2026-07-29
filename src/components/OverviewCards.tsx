import { LineChart, Line, ResponsiveContainer } from 'recharts'
import { formatTokens, formatCost, formatNumber } from '../lib/formatters'
import type { OverviewData } from '../types'

interface Props {
  data: OverviewData | null
  loading: boolean
}

export default function OverviewCards({ data, loading }: Props) {
  const totalTokens = data?.total_tokens ?? 0
  const monthlyCost = data?.monthly_cost ?? 0
  const monthlyBudget = data?.monthly_budget ?? 10
  const totalRuns = data?.total_runs ?? 0
  const tokenHistory = data?.token_history ?? []
  const runsHistory = data?.runs_history ?? []
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <article className="min-w-0">
        <div className="text-[11px] tracking-[0.08em] uppercase opacity-60 mb-2">Tổng token</div>
        <div className="kpi-value cmyk-number">
          {loading ? (
            <span className="text-text-muted">—</span>
          ) : (
            formatTokens(totalTokens)
          )}
        </div>
        <div className="h-8 mt-3" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={tokenHistory}>
              <Line type="monotone" dataKey="tokens" stroke="#0088b0" strokeWidth={1.75} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="text-xs opacity-60 mt-2">20 ngày gần nhất</div>
      </article>

      <article className="min-w-0">
        <div className="text-[11px] tracking-[0.08em] uppercase opacity-60 mb-2">Chi phí tháng này</div>
        <div className="kpi-value">
          {loading ? (
            <span className="text-text-muted">—</span>
          ) : (
            formatCost(monthlyCost)
          )}
        </div>
        <div className="h-8 mt-3 flex items-end" aria-hidden="true">
          <div className="w-full h-px bg-[var(--color-border)] relative">
            <div
              className="absolute inset-y-[-1px] left-0 h-[3px] bg-[var(--color-text)]"
              style={{ width: `${Math.min((monthlyCost / monthlyBudget) * 100, 100)}%` }}
            />
          </div>
        </div>
        <div className="text-xs opacity-60 mt-2">
          {formatCost(monthlyCost)} / {formatCost(monthlyBudget)} — {Math.round(Math.min((monthlyCost / monthlyBudget) * 100, 100))}%
        </div>
      </article>

      <article className="min-w-0">
        <div className="text-[11px] tracking-[0.08em] uppercase opacity-60 mb-2">Tổng lượt chạy</div>
        <div className="kpi-value">
          {loading ? (
            <span className="text-text-muted">—</span>
          ) : (
            formatNumber(totalRuns)
          )}
        </div>
        <div className="h-8 mt-3" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={runsHistory}>
              <Line type="monotone" dataKey="runs" stroke="#201e1d" strokeWidth={1.75} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="text-xs opacity-60 mt-2">20 ngày gần nhất</div>
      </article>
    </div>
  )
}
