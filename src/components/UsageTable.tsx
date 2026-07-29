import { formatTokens, formatCost, formatDateTime } from '../lib/formatters'
import type { UsageLog } from '../types'

interface Props {
  data: UsageLog[]
  total: number
  page: number
  pages: number
  loading: boolean
  onPageChange: (page: number) => void
}

const columns = [
  { key: 'time' as const, label: 'Thời gian', align: 'left' as const },
  { key: 'cost' as const, label: 'Chi phí', align: 'right' as const },
  { key: 'input' as const, label: 'Vào', align: 'right' as const },
  { key: 'output' as const, label: 'Ra', align: 'right' as const },
  { key: 'latency' as const, label: 'Độ trễ', align: 'right' as const },
  { key: 'model' as const, label: 'Model', align: 'left' as const },
  { key: 'provider' as const, label: 'Nhà cung cấp', align: 'left' as const },
  { key: 'status' as const, label: 'Trạng thái', align: 'center' as const },
]

function StatusBadge({ status }: { status: string }) {
  const labels: Record<string, string> = {
    success: 'OK',
    error: 'Lỗi',
    rate_limited: 'Giới hạn',
  }
  const config: Record<string, { text: string; dot: string }> = {
    success: { text: 'text-[var(--color-text)]', dot: 'bg-data-success' },
    error: { text: 'text-data-error', dot: 'bg-data-error' },
    rate_limited: { text: 'text-data-warn', dot: 'bg-data-warn' },
  }
  const c = config[status] ?? { text: 'text-text-muted', dot: 'bg-text-muted' }

  return (
    <span className={`inline-flex items-center gap-1 text-xs ${c.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
      {labels[status] ?? status}
    </span>
  )
}

export default function UsageTable({ data, total, page, pages, loading, onPageChange }: Props) {
  return (
    <div>
      <h2 className="section-title mb-4">Nhật ký sử dụng</h2>

      <div className="table-scroll">
        {loading ? (
          <div className="p-8 text-center text-xs text-text-muted">Đang tải...</div>
        ) : data.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-text-muted">Chưa có dữ liệu</p>
            <p className="text-xs text-text-placeholder mt-1">Thêm nhà cung cấp và đồng bộ để xem dữ liệu</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                {columns.map(col => (
                  <th
                    key={col.key}
                    className={col.align === 'right' ? '!text-right' : col.align === 'center' ? '!text-center' : ''}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map(log => (
                <tr key={log.id}>
                  <td className="text-text-muted whitespace-nowrap">{formatDateTime(log.timestamp)}</td>
                  <td className="!text-right tabular-nums">{formatCost(log.total_cost)}</td>
                  <td className="!text-right text-text-muted tabular-nums">{formatTokens(log.input_tokens)}</td>
                  <td className="!text-right text-text-muted tabular-nums">{formatTokens(log.output_tokens)}</td>
                  <td className="!text-right text-text-placeholder tabular-nums">{log.latency_ms}ms</td>
                  <td className="max-w-48 truncate" title={log.model}>{log.model}</td>
                  <td className="max-w-36 truncate text-text-muted">{log.provider_name ?? log.provider_id}</td>
                  <td className="!text-center"><StatusBadge status={log.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 mt-3 flex-wrap">
        <span className="text-xs text-text-muted">
          {total.toLocaleString()} bản ghi — trang {page} / {pages}
        </span>
        {pages > 1 && (
          <div className="flex items-center gap-2">
            <button onClick={() => onPageChange(page - 1)} disabled={page <= 1} className="btn-ghost">
              Trước
            </button>
            {Array.from({ length: Math.min(pages, 5) }, (_, i) => {
              const p = Math.max(1, Math.min(page - 2, pages - 4)) + i
              if (p > pages) return null
              return (
                <button
                  key={p}
                  onClick={() => onPageChange(p)}
                  aria-current={p === page ? 'page' : undefined}
                  className={`min-w-6 h-6 px-1 text-xs ${
                    p === page ? 'text-accent font-bold' : 'text-text hover:text-accent'
                  }`}
                >
                  {p}
                </button>
              )
            })}
            <button onClick={() => onPageChange(page + 1)} disabled={page >= pages} className="btn-ghost">
              Sau
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
