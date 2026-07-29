import { useState, useEffect } from 'react'
import { Save, RotateCcw } from 'lucide-react'
import TopNav from '../components/TopNav'

interface AppSettings {
  monthly_budget: string
  weekly_limit: string
  hourly_limit: string
  default_range: string
  theme: string
  currency: string
  refresh_interval: string
}

const DEFAULTS: AppSettings = {
  monthly_budget: '10',
  weekly_limit: '6',
  hourly_limit: '5',
  default_range: '24h',
  theme: 'dark',
  currency: 'USD',
  refresh_interval: '30',
}

const TIME_RANGE_OPTIONS = [
  { value: '1h', label: '1 giờ' },
  { value: '6h', label: '6 giờ' },
  { value: '12h', label: '12 giờ' },
  { value: '24h', label: '24 giờ' },
  { value: '7d', label: '7 ngày' },
  { value: '30d', label: '30 ngày' },
]

const CURRENCY_OPTIONS = ['USD', 'EUR', 'GBP', 'JPY', 'VND']

export default function Settings() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULTS)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => { loadSettings() }, [])

  const loadSettings = async () => {
    try {
      const token = localStorage.getItem('auth_token')
      const res = await fetch('/api/settings', { headers: { 'Authorization': `Bearer ${token}` } })
      if (res.ok) {
        const data = await res.json()
        setSettings({ ...DEFAULTS, ...data })
      }
    } catch {} finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    setMessage(null)
    try {
      const token = localStorage.getItem('auth_token')
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(settings)
      })
      if (res.ok) {
        setMessage({ type: 'success', text: 'Đã lưu cài đặt.' })
      } else {
        const err = await res.json()
        setMessage({ type: 'error', text: err.error || 'Lưu thất bại' })
      }
    } catch {
      setMessage({ type: 'error', text: 'Lỗi kết nối' })
    } finally {
      setSaving(false)
    }
  }

  const handleReset = () => {
    setSettings(DEFAULTS)
    setMessage(null)
  }

  const updateSetting = (key: keyof AppSettings, value: string) => {
    setSettings(prev => ({ ...prev, [key]: value }))
    setMessage(null)
  }

  if (loading) {
    return (
      <>
        <TopNav />
        <div className="page-shell max-w-[688px] animate-fade-in text-sm text-text-muted">Đang tải...</div>
      </>
    )
  }

  return (
    <>
      <TopNav
        rightContent={
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleReset} className="btn-ghost">
              <RotateCcw size={12} aria-hidden="true" />
              Đặt lại
            </button>
            <button type="button" onClick={handleSave} disabled={saving} className="btn-primary">
              <Save size={12} aria-hidden="true" />
              {saving ? 'Đang lưu...' : 'Lưu'}
            </button>
          </div>
        }
      />

      <div className="page-shell max-w-[688px] animate-fade-in flex flex-col gap-8">
        <h1 className="section-title">Cài đặt</h1>

        {message && (
          <div role="status" className={`text-[13px] animate-fade-in ${
            message.type === 'success'
              ? 'text-data-success'
              : 'text-data-error'
          }`}>
            {message.text}
          </div>
        )}

        <section>
          <h2 className="section-title opacity-60 mb-4">Giới hạn ngân sách</h2>
          <div className="flex flex-col gap-4">
            <SettingField
              label="Ngân sách hàng tháng"
              description="Chi tối đa mỗi tháng trước khi cảnh báo"
              value={settings.monthly_budget}
              onChange={v => updateSetting('monthly_budget', v)}
              suffix="$"
              type="number" min="0" step="1"
            />
            <SettingField
              label="Giới hạn hàng tuần"
              description="Ngưỡng chi tối đa mỗi tuần"
              value={settings.weekly_limit}
              onChange={v => updateSetting('weekly_limit', v)}
              suffix="$"
              type="number" min="0" step="1"
            />
            <SettingField
              label="Giới hạn 5 giờ"
              description="Giới hạn mềm cho các khung dùng liên tục"
              value={settings.hourly_limit}
              onChange={v => updateSetting('hourly_limit', v)}
              suffix="$"
              type="number" min="0" step="1"
            />
          </div>
        </section>

        <section>
          <h2 className="section-title opacity-60 mb-4">Hiển thị</h2>
          <div className="flex flex-col gap-4">
            <SettingSelect
              label="Khoảng thời gian mặc định"
              description="Khoảng mặc định cho biểu đồ"
              value={settings.default_range}
              onChange={v => updateSetting('default_range', v)}
              options={TIME_RANGE_OPTIONS}
            />
            <SettingSelect
              label="Đơn vị tiền tệ"
              description="Đơn vị hiển thị chi phí"
              value={settings.currency}
              onChange={v => updateSetting('currency', v)}
              options={CURRENCY_OPTIONS.map(c => ({ value: c, label: c }))}
            />
            <SettingField
              label="Chu kỳ làm mới"
              description="Tự động làm mới, tính theo giây"
              value={settings.refresh_interval}
              onChange={v => updateSetting('refresh_interval', v)}
              suffix="s"
              type="number" min="5" step="5"
            />
          </div>
        </section>

        <section>
          <h2 className="section-title mb-3">Tài khoản</h2>
          <p className="text-[13px] text-text-muted leading-relaxed">
            Tài khoản người dùng được lưu cục bộ. Đổi mật khẩu và xóa tài khoản thực hiện qua dòng lệnh.
          </p>
        </section>

        <section>
          <h2 className="section-title mb-3 text-data-error">Vùng nguy hiểm</h2>
          <p className="text-[13px] text-text-muted mb-3">
            Đặt lại toàn bộ cài đặt về mặc định. Không thể hoàn tác.
          </p>
          <button type="button" onClick={handleReset} className="btn-danger">
            <RotateCcw size={12} aria-hidden="true" />
            Đặt lại cài đặt
          </button>
        </section>
      </div>
    </>
  )
}

interface SettingFieldProps {
  label: string
  description: string
  value: string
  onChange: (value: string) => void
  suffix?: string
  type?: string
  min?: string
  step?: string
}

function SettingField({ label, description, value, onChange, suffix, type = 'text', min, step }: SettingFieldProps) {
  return (
    <div className="flex items-center justify-between gap-4 max-sm:flex-col max-sm:items-stretch">
      <div className="flex-1">
        <label className="text-sm font-semibold text-text">{label}</label>
        <p className="text-xs text-text-muted mt-0.5">{description}</p>
      </div>
      <div className="relative w-28 max-sm:w-full">
        <input
          type={type}
          value={value}
          onChange={e => onChange(e.target.value)}
          min={min}
          step={step}
          className="input-base text-right pr-6"
        />
        {suffix && (
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-placeholder text-xs pointer-events-none">
            {suffix}
          </span>
        )}
      </div>
    </div>
  )
}

interface SettingSelectProps {
  label: string
  description: string
  value: string
  onChange: (value: string) => void
  options: { value: string; label: string }[]
}

function SettingSelect({ label, description, value, onChange, options }: SettingSelectProps) {
  return (
    <div className="flex items-center justify-between gap-4 max-sm:flex-col max-sm:items-stretch">
      <div className="flex-1">
        <label className="text-sm font-semibold text-text">{label}</label>
        <p className="text-xs text-text-muted mt-0.5">{description}</p>
      </div>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="w-36 max-sm:w-full input-base appearance-none bg-no-repeat"
        style={{ backgroundImage: `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="10" height="6" viewBox="0 0 10 6"><path d="M1 1l4 4 4-4" stroke="%2371717a" stroke-width="1.5" fill="none"/></svg>')`, backgroundPosition: 'right 10px center' }}
      >
        {options.map(opt => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
    </div>
  )
}
