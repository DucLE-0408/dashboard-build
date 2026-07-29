import type { OverviewData, UsageLimits, UsageOverTimeData, UsageLog, Provider, ModelStats, TimeRange } from '../types'

const BASE = '/api'

function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('auth_token')
  return token ? { 'Authorization': `Bearer ${token}` } : {}
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: getAuthHeaders()
  })
  if (!res.ok) throw new Error(`API error: ${res.status}`)
  return res.json()
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify(body)
  })
  if (!res.ok) throw new Error(`API error: ${res.status}`)
  return res.json()
}

export const api = {
  getOverview: (range: TimeRange = '24h') =>
    fetchJson<OverviewData>(`/overview?range=${range}`),

  getUsageLimits: () =>
    fetchJson<UsageLimits>('/usage/limits'),

  getUsageOverTime: (range: TimeRange = '24h') =>
    fetchJson<UsageOverTimeData>(`/usage/overtime?range=${range}`),

  getUsageTable: (page = 1, limit = 50) =>
    fetchJson<{ data: UsageLog[]; total: number; page: number; pages: number }>(
      `/usage/table?page=${page}&limit=${limit}`
    ),

  getProviders: () =>
    fetchJson<Provider[]>('/providers'),

  addProvider: (provider: { name: string; api_key: string; api_base_url: string }) =>
    postJson<Provider>('/providers', provider),

  deleteProvider: (id: string) =>
    fetch(`${BASE}/providers/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    }).then(() => true),

  syncProvider: (id: string) =>
    postJson<{ synced: number }>(`/sync/${id}`, {}),

  syncAll: () =>
    postJson<{ results: Record<string, number> }>('/sync', {}),

  getModelStats: (range: TimeRange = '24h') =>
    fetchJson<ModelStats[]>(`/models?range=${range}`),

  addUsageLog: (log: Omit<UsageLog, 'id' | 'total_tokens'>) =>
    postJson<UsageLog>('/usage', log),
}