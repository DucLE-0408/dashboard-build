export interface Provider {
  id: string
  name: string
  api_key: string
  api_base_url: string
  is_active: boolean
  created_at: string
}

export interface UsageLog {
  id: number
  provider_id: string
  provider_name?: string
  model: string
  input_tokens: number
  output_tokens: number
  total_tokens: number
  total_cost: number
  request_type: string
  latency_ms: number
  status: string
  timestamp: string
}

export interface OverviewData {
  total_tokens: number
  monthly_cost: number
  monthly_budget: number
  total_runs: number
  token_history: { time: string; tokens: number }[]
  runs_history: { time: string; runs: number }[]
}

export interface UsageLimits {
  hourly: { used: number; limit: number }
  daily: { used: number; limit: number }
  weekly: { used: number; limit: number; resets_at: string }
  monthly: { used: number; limit: number }
}

export interface UsageOverTimeData {
  requests_by_model: { time: string; [model: string]: number | string }[]
  spend_by_model: { time: string; [model: string]: number | string }[]
  all_tokens: { time: string; tokens: number }[]
}

export interface ModelStats {
  model: string
  provider: string
  total_tokens: number
  total_cost: number
  request_count: number
}

export type TimeRange = '1h' | '6h' | '12h' | '24h' | '7d' | '30d'

export interface ProviderAdapter {
  name: string
  fetchUsage(apiKey: string, baseUrl?: string): Promise<Partial<UsageLog>[]>
  fetchCredits?(apiKey: string, baseUrl?: string): Promise<{ balance: number; limit: number }>
}