import { useState } from 'react'
import { Plug, Trash2, RefreshCw, Plus } from 'lucide-react'
import TopNav from '../components/TopNav'
import { useProviders } from '../hooks/useProviders'

const PROVIDER_TYPES = [
  { id: 'openrouter', name: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1' },
  { id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1' },
  { id: 'anthropic', name: 'Anthropic', baseUrl: 'https://api.anthropic.com' },
  { id: 'google', name: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta' },
]

export default function Providers() {
  const { data: providers, loading, addProvider, deleteProvider, syncProvider, syncAll } = useProviders()
  const [showAdd, setShowAdd] = useState(false)
  const [newName, setNewName] = useState('')
  const [newKey, setNewKey] = useState('')
  const [newBaseUrl, setNewBaseUrl] = useState('')
  const [syncing, setSyncing] = useState<string | null>(null)

  const handleAdd = async () => {
    if (!newName || !newKey) return
    await addProvider(newName, newKey, newBaseUrl)
    setNewName('')
    setNewKey('')
    setNewBaseUrl('')
    setShowAdd(false)
  }

  const handleSync = async (id: string) => {
    setSyncing(id)
    try { await syncProvider(id) } finally { setSyncing(null) }
  }

  const handleSyncAll = async () => {
    setSyncing('all')
    try { await syncAll() } finally { setSyncing(null) }
  }

  return (
    <>
      <TopNav onRefresh={handleSyncAll} refreshing={syncing === 'all'} />

      <div className="page-shell animate-fade-in">
        <div className="flex justify-between items-baseline gap-4 mb-6">
          <h1 className="section-title">Nhà cung cấp</h1>
          <button type="button" onClick={() => setShowAdd(!showAdd)} className="btn-primary">
            <Plus size={13} aria-hidden="true" />
            {showAdd ? 'Đóng' : 'Thêm nhà cung cấp'}
          </button>
        </div>

        {showAdd && (
          <section className="mb-8 pb-6 border-b border-border animate-fade-in">
            <h2 className="page-title mb-3">Thêm nhà cung cấp</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="provider-type" className="text-xs font-semibold block mb-1.5">Loại</label>
                <select
                  id="provider-type"
                  value={newName}
                  onChange={e => {
                    const p = PROVIDER_TYPES.find(pt => pt.name === e.target.value)
                    setNewName(p?.name ?? e.target.value)
                    if (p) setNewBaseUrl(p.baseUrl)
                  }}
                  className="input-base"
                >
                  <option value="">Chọn...</option>
                  {PROVIDER_TYPES.map(p => (
                    <option key={p.id} value={p.name}>{p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="provider-key" className="text-xs font-semibold block mb-1.5">API Key</label>
                <input
                  id="provider-key"
                  type="password"
                  value={newKey}
                  onChange={e => setNewKey(e.target.value)}
                  placeholder="sk-..."
                  className="input-base"
                />
              </div>
              <div>
                <label htmlFor="provider-url" className="text-xs font-semibold block mb-1.5">Base URL</label>
                <input
                  id="provider-url"
                  type="text"
                  value={newBaseUrl}
                  onChange={e => setNewBaseUrl(e.target.value)}
                  placeholder="https://..."
                  className="input-base"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button type="button" onClick={() => setShowAdd(false)} className="btn-ghost">Hủy</button>
              <button type="button" onClick={handleAdd} disabled={!newName || !newKey} className="btn-primary">Thêm</button>
            </div>
          </section>
        )}

        {loading ? (
          <div className="text-center py-16 text-sm text-text-muted">Đang tải...</div>
        ) : providers.length === 0 ? (
          <div className="text-center py-20">
            <Plug size={28} className="mx-auto mb-3 text-text-placeholder" />
            <p className="text-sm text-text-muted mb-1">Chưa có nhà cung cấp nào</p>
            <p className="text-xs text-text-placeholder">Thêm một nhà cung cấp để bắt đầu theo dõi</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {providers.map(provider => (
              <div key={provider.id} className="card p-4">
                <div className="text-[10px] uppercase tracking-[0.08em] text-text-muted mb-1">{provider.id}</div>
                <h2 className="font-[family-name:var(--font-heading)] text-lg font-semibold mb-2">{provider.name}</h2>
                <div className="text-xs text-text-muted leading-5 mb-3 min-w-0">
                  <div className="truncate font-mono">
                    {'•'.repeat(Math.min(provider.api_key.length, 16)) + provider.api_key.slice(-4)}
                  </div>
                  <div className="truncate" title={provider.api_base_url || 'Mặc định'}>
                    {provider.api_base_url || 'Mặc định'}
                  </div>
                </div>
                <div className={`text-xs mb-3 ${provider.is_active ? 'text-data-success' : 'text-text-muted'}`}>
                  {provider.is_active ? 'Đang hoạt động' : 'Ngừng hoạt động'}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSync(provider.id)}
                    disabled={syncing === provider.id}
                    className="btn-ghost flex-1"
                  >
                    <RefreshCw size={12} aria-hidden="true" className={syncing === provider.id ? 'animate-spin' : ''} />
                    {syncing === provider.id ? 'Đang đồng bộ...' : 'Đồng bộ'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteProvider(provider.id)}
                    className="btn-danger"
                    aria-label={`Xóa ${provider.name}`}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    Xóa
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
