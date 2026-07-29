import { useState, useEffect, useCallback } from 'react'
import { api } from '../lib/api'
import type { OverviewData, UsageLimits, UsageOverTimeData, UsageLog, TimeRange } from '../types'

export function useOverview(range: TimeRange = '24h') {
  const [data, setData] = useState<OverviewData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const result = await api.getOverview(range)
      setData(result)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load overview')
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => { refresh() }, [refresh])

  return { data, loading, error, refresh }
}

export function useUsageLimits() {
  const [data, setData] = useState<UsageLimits | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      setLoading(true)
      const result = await api.getUsageLimits()
      setData(result)
    } catch {
      // silently fail - limits are optional
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  return { data, loading, refresh }
}

export function useUsageOverTime(range: TimeRange = '24h') {
  const [data, setData] = useState<UsageOverTimeData | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      setLoading(true)
      const result = await api.getUsageOverTime(range)
      setData(result)
    } catch {
      // silently fail
    } finally {
      setLoading(false)
    }
  }, [range])

  useEffect(() => { refresh() }, [refresh])

  return { data, loading, refresh }
}

export function useUsageTable(page = 1, limit = 50) {
  const [data, setData] = useState<UsageLog[]>([])
  const [total, setTotal] = useState(0)
  const [pages, setPages] = useState(1)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      setLoading(true)
      const result = await api.getUsageTable(page, limit)
      setData(result.data)
      setTotal(result.total)
      setPages(result.pages)
    } catch {
      // silently fail
    } finally {
      setLoading(false)
    }
  }, [page, limit])

  useEffect(() => { refresh() }, [refresh])

  return { data, total, pages, loading, refresh }
}