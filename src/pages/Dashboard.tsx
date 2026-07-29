import { useState, useCallback } from 'react'
import TopNav from '../components/TopNav'
import OverviewCards from '../components/OverviewCards'
import UsageLimits from '../components/UsageLimits'
import UsageOverTime from '../components/UsageOverTime'
import UsageTable from '../components/UsageTable'
import { useOverview, useUsageLimits, useUsageOverTime, useUsageTable } from '../hooks/useUsageData'
import type { TimeRange } from '../types'

export default function Dashboard() {
  const [range, setRange] = useState<TimeRange>('24h')
  const [page, setPage] = useState(1)
  const [refreshing, setRefreshing] = useState(false)

  const overview = useOverview(range)
  const limits = useUsageLimits()
  const overTime = useUsageOverTime(range)
  const table = useUsageTable(page)

  const handleRefresh = useCallback(async () => {
    setRefreshing(true)
    await Promise.all([
      overview.refresh(),
      limits.refresh(),
      overTime.refresh(),
      table.refresh(),
    ])
    setRefreshing(false)
  }, [overview, limits, overTime, table])

  const handleRangeChange = useCallback((newRange: TimeRange) => {
    setRange(newRange)
    setPage(1)
  }, [])

  return (
    <>
      <TopNav onRefresh={handleRefresh} refreshing={refreshing} />

      <div className="page-shell animate-fade-in flex flex-col gap-8">
        <section className="page-section">
          <div className="flex items-baseline gap-3 mb-4">
            <h2 className="section-title">Tổng quan</h2>
            <p className="text-[11px] italic opacity-55">số liệu trực tiếp</p>
          </div>
          <OverviewCards data={overview.data} loading={overview.loading} />
        </section>

        <section className="page-section">
          <UsageLimits data={limits.data} loading={limits.loading} />
        </section>

        <section className="page-section">
          <UsageOverTime
            data={overTime.data}
            loading={overTime.loading}
            range={range}
            onRangeChange={handleRangeChange}
          />
        </section>

        <section className="page-section">
          <UsageTable
            data={table.data}
            total={table.total}
            page={page}
            pages={table.pages}
            loading={table.loading}
            onPageChange={setPage}
          />
        </section>
      </div>
    </>
  )
}
