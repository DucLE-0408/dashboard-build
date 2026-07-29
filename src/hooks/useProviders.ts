import { useState, useEffect, useCallback } from 'react'
import { api } from '../lib/api'
import type { Provider } from '../types'

export function useProviders() {
  const [data, setData] = useState<Provider[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      setLoading(true)
      const result = await api.getProviders()
      setData(result)
    } catch {
      // silently fail
    } finally {
      setLoading(false)
    }
  }, [])

  const addProvider = useCallback(async (name: string, apiKey: string, baseUrl: string) => {
    await api.addProvider({ name, api_key: apiKey, api_base_url: baseUrl })
    await refresh()
  }, [refresh])

  const deleteProvider = useCallback(async (id: string) => {
    await api.deleteProvider(id)
    await refresh()
  }, [refresh])

  const syncProvider = useCallback(async (id: string) => {
    return await api.syncProvider(id)
  }, [])

  const syncAll = useCallback(async () => {
    return await api.syncAll()
  }, [])

  useEffect(() => { refresh() }, [refresh])

  return { data, loading, refresh, addProvider, deleteProvider, syncProvider, syncAll }
}