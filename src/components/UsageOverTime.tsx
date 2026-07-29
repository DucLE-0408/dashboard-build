import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer
} from 'recharts'
import type { UsageOverTimeData, TimeRange } from '../types'
import { getModelColor } from '../lib/formatters'

interface Props {
  data: UsageOverTimeData | null
  loading: boolean
  range: TimeRange
  onRangeChange: (range: TimeRange) => void
}

const TIME_RANGES: { value: TimeRange; label: string }[] = [
  { value: '1h', label: '1 giờ' },
  { value: '6h', label: '6 giờ' },
  { value: '12h', label: '12 giờ' },
  { value: '24h', label: '24 giờ' },
  { value: '7d', label: '7 ngày' },
  { value: '30d', label: '30 ngày' },
]

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-surface-raised border border-border rounded-md px-3 py-2 shadow-lg">
      <p className="text-[10px] text-text-muted mb-1 uppercase tracking-wider">{label}</p>
      {payload.map((entry: any, i: number) => (
        <div key={i} className="flex items-center gap-2 text-xs py-0.5">
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: entry.color }} />
          <span className="text-text-secondary">{entry.name}:</span>
          <span className="text-text font-medium">{typeof entry.value === 'number' ? entry.value.toLocaleString() : entry.value}</span>
        </div>
      ))}
    </div>
  )
}

export default function UsageOverTime({ data, loading, range, onRangeChange }: Props) {
  const requestModels = data ? getUniqueModels(data.requests_by_model) : []
  const spendModels = data ? getUniqueModels(data.spend_by_model) : []

  return (
    <div>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <h2 className="section-title">Mức dùng theo thời gian</h2>
        <div className="segmented-control" role="group" aria-label="Khoảng thời gian">
          {TIME_RANGES.map(option => (
            <button
              type="button"
              key={option.value}
              onClick={() => onRangeChange(option.value)}
              aria-pressed={option.value === range}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <ChartCard title="Lượt gọi theo model" loading={loading} empty={!data?.requests_by_model?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data?.requests_by_model ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(32,30,29,0.08)" vertical={false} />
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#746f68' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#746f68' }} axisLine={false} tickLine={false} width={30} />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(32,30,29,0.14)' }} />
              {requestModels.map(model => (
                <Area
                  key={model}
                  type="monotone"
                  dataKey={model}
                  stackId="1"
                  stroke={getModelColor(model)}
                  fill={getModelColor(model)}
                  fillOpacity={0.15}
                  strokeWidth={1.5}
                  activeDot={{ r: 3, strokeWidth: 0 }}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Chi phí theo model" loading={loading} empty={!data?.spend_by_model?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data?.spend_by_model ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(32,30,29,0.08)" vertical={false} />
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#746f68' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#746f68' }} axisLine={false} tickLine={false} width={40} tickFormatter={(v: number) => `$${v.toFixed(2)}`} />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(32,30,29,0.14)' }} />
              {spendModels.map(model => (
                <Area
                  key={model}
                  type="monotone"
                  dataKey={model}
                  stackId="1"
                  stroke={getModelColor(model)}
                  fill={getModelColor(model)}
                  fillOpacity={0.15}
                  strokeWidth={1.5}
                  activeDot={{ r: 3, strokeWidth: 0 }}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Tổng token" loading={loading} empty={!data?.all_tokens?.length}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data?.all_tokens ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(32,30,29,0.08)" vertical={false} />
              <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#746f68' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#746f68' }} axisLine={false} tickLine={false} width={40} />
              <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(32,30,29,0.14)' }} />
              <Area
                type="monotone"
                dataKey="tokens"
                stroke="#0891b2"
                fill="#0891b2"
                fillOpacity={0.1}
                strokeWidth={1.5}
                activeDot={{ r: 3, strokeWidth: 0 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  )
}

function ChartCard({ title, loading, empty, children }: { title: string; loading: boolean; empty: boolean; children: React.ReactNode }) {
  return (
    <article className="min-w-0">
      <div className="text-[11px] opacity-60 uppercase tracking-[0.06em] mb-2">{title}</div>
      <div className="h-[120px] border-b border-border">
        {loading ? (
          <div className="h-full bg-surface-hover/70 animate-pulse" />
        ) : empty ? (
          <div className="h-full flex items-center justify-center text-xs text-text-muted">Chưa có dữ liệu</div>
        ) : (
          children
        )}
      </div>
    </article>
  )
}

function getUniqueModels(data: Record<string, unknown>[]): string[] {
  const models = new Set<string>()
  for (const item of data) {
    for (const key of Object.keys(item)) {
      if (key !== 'time') models.add(key)
    }
  }
  return Array.from(models)
}
