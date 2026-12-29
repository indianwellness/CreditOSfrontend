
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ClientSelector from '../ClientSelector'

type RawItem = Record<string, unknown>

type CashMonth = {
  month: string
  inflow: number
  outflow: number
  net: number
}

type CashAccount = {
  name: string
  group?: string
  opening: number
  closing: number
}

type CashFlowData = {
  company?: string
  from?: string
  to?: string
  opening?: number
  closing?: number
  inflow?: number
  outflow?: number
  net?: number
  not_in_flow?: number
  cash_ledgers?: number
  months?: CashMonth[]
  accounts?: CashAccount[]
  inflow_groups?: RawItem[]
  outflow_groups?: RawItem[]
}

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'

function formatINR(value?: number | null) {
  if (value === undefined || value === null || !Number.isFinite(value)) return '—'

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function formatCompact(value: number) {
  const absolute = Math.abs(value)

  if (absolute >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`
  if (absolute >= 100000) return `₹${(value / 100000).toFixed(1)}L`
  if (absolute >= 1000) return `₹${(value / 1000).toFixed(1)}K`

  return `₹${value.toFixed(0)}`
}

function displayDate(value?: string) {
  if (!value) return 'Date unavailable'

  const date = new Date(`${value.slice(0, 10)}T00:00:00`)

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

function monthLabel(value: string) {
  const date = new Date(`${value}-01T00:00:00`)

  if (Number.isNaN(date.getTime())) return value

  return date.toLocaleDateString('en-IN', {
    month: 'short',
    year: '2-digit',
  })
}

function escapeCSV(value: string) {
  return `"${value.replace(/"/g, '""')}"`
}

function normalizeGroups(items: unknown) {
  if (!Array.isArray(items)) return []

  return items
    .filter(
      (item): item is RawItem =>
        typeof item === 'object' && item !== null
    )
    .map(item => ({
      name: String(item.name ?? 'Unnamed group'),
      amount: typeof item.amount === 'number'
        ? item.amount
        : Number(item.amount) || 0,
    }))
}

function SummaryCard({
  label,
  value,
  icon,
  description,
  variant,
}: {
  label: string
  value?: number
  icon: string
  description: string
  variant: string
}) {
  return (
    <div className={`cf-summary-card ${variant}`}>
      <div className="cf-card-top">
        <span className="cf-label">{label}</span>
        <span className="cf-icon">{icon}</span>
      </div>

      <div className="cf-value">{formatINR(value)}</div>

      <div className="cf-description">
        <span className="cf-dot" />
        {description}
      </div>
    </div>
  )
}

function MonthlyChart({ months }: { months: CashMonth[] }) {
  const [selected, setSelected] = useState<number | null>(null)

  const maximum = Math.max(
    1,
    ...months.flatMap(month => [month.inflow, month.outflow])
  )

  return (
    <section className="cf-chart-panel">
      <div className="cf-chart-heading">
        <div>
          <div className="cf-eyebrow">Monthly analysis</div>
          <h2>Cash Flow Trend</h2>
          <p>Monthly comparison of money received and spent.</p>
        </div>

        <div className="cf-legend">
          <span><i className="cf-legend-in" /> Inflow</span>
          <span><i className="cf-legend-out" /> Outflow</span>
        </div>
      </div>

      {months.length === 0 ? (
        <div className="cf-empty-chart">No monthly data available.</div>
      ) : (
        <div className="cf-chart-area">
          <div className="cf-chart">
            {months.map((month, index) => {
              const inflowHeight = (month.inflow / maximum) * 100
              const outflowHeight = (month.outflow / maximum) * 100
              const isSelected = selected === index

              return (
                <button
                  type="button"
                  className={`cf-chart-column ${isSelected ? 'selected' : ''}`}
                  key={month.month}
                  onClick={() => setSelected(isSelected ? null : index)}
                  aria-label={`View ${monthLabel(month.month)} cash flow details`}
                  aria-pressed={isSelected}
                  title={monthLabel(month.month)}
                >
                  <div className="cf-bars">
                    <div className="cf-bar-track">
                      <div
                        className="cf-bar cf-inflow"
                        style={{ height: `${inflowHeight}%` }}
                      />
                    </div>

                    <div className="cf-bar-track">
                      <div
                        className="cf-bar cf-outflow"
                        style={{ height: `${outflowHeight}%` }}
                      />
                    </div>
                  </div>

                  <span className="cf-month-label">
                    {monthLabel(month.month)}
                  </span>
                </button>
              )
            })}
          </div>

          {selected !== null && months[selected] && (
            <div className="cf-chart-tooltip">
              <div className="cf-tooltip-header">
                <strong>{monthLabel(months[selected].month)}</strong>

                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Close monthly details"
                >
                  ×
                </button>
              </div>

              <div className="cf-tooltip-row">
                <span>
                  <i className="cf-tooltip-dot inflow" />
                  Inflow
                </span>
                <strong>{formatINR(months[selected].inflow)}</strong>
              </div>

              <div className="cf-tooltip-row">
                <span>
                  <i className="cf-tooltip-dot outflow" />
                  Outflow
                </span>
                <strong>{formatINR(months[selected].outflow)}</strong>
              </div>

              <div className="cf-tooltip-divider" />

              <div className="cf-tooltip-net">
                <span>Net Cash Flow</span>
                <strong className={months[selected].net >= 0 ? 'positive' : 'negative'}>
                  {formatINR(months[selected].net)}
                </strong>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

function GroupSection({
  title,
  items,
  variant,
}: {
  title: string
  items: { name: string; amount: number }[]
  variant: 'inflow' | 'outflow'
}) {
  const [expanded, setExpanded] = useState(true)

  const total = items.reduce((sum, item) => sum + item.amount, 0)

  return (
    <section className="cf-group-section">
      <button
        type="button"
        className="cf-group-heading"
        onClick={() => setExpanded(!expanded)}
      >
        <span className="cf-group-title">
          <i className={`cf-group-dot ${variant}`} />
          {title}
        </span>

        <span className="cf-group-right">
          {formatINR(total)}
          <b>{expanded ? '−' : '+'}</b>
        </span>
      </button>

      {expanded && (
        <div className="cf-group-items">
          {items.length ? items.map((item, index) => (
            <div className="cf-group-row" key={`${item.name}-${index}`}>
              <span>{item.name}</span>
              <strong>{formatINR(item.amount)}</strong>
            </div>
          )) : (
            <p className="cf-empty">No entries available.</p>
          )}
        </div>
      )}
    </section>
  )
}

export default function CashFlow() {
  const [searchParams, setSearchParams] = useSearchParams()
  const companyId = searchParams.get('company_id') ?? ''

  const handleCompanyChange = (id: string) => {
    const next = new URLSearchParams(searchParams)

    if (id) {
      next.set('company_id', id)
    } else {
      next.delete('company_id')
    }

    setSearchParams(next)
  }

  const [report, setReport] = useState<CashFlowData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [exportOpen, setExportOpen] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    async function fetchReport() {
      if (!companyId) {
        setReport(null)
        setError('')
        setLoading(false)
        return
      }

      try {
        setLoading(true)
        setError('')
        setReport(null)

        const response = await fetch(
          `${API_BASE_URL}/api/financial/cash-flow?company_id=${encodeURIComponent(companyId)}`,
          { credentials: 'include',
            signal: controller.signal }
        )

        if (!response.ok) {
          throw new Error(`Server returned ${response.status}`)
        }

        const result = await response.json()
        const actualReport = result?.data?.data

        if (!result.success || !actualReport) {
          throw new Error(result.message || 'Cash Flow data was not found.')
        }

        setReport(actualReport as CashFlowData)
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load the Cash Flow report.'
        )
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    fetchReport()

    return () => controller.abort()
  }, [companyId])

  const months = useMemo(
    () => report?.months ?? [],
    [report]
  )

  const inflowGroups = useMemo(
    () => normalizeGroups(report?.inflow_groups),
    [report]
  )

  const outflowGroups = useMemo(
    () => normalizeGroups(report?.outflow_groups),
    [report]
  )

  function downloadCSV() {
    if (!report) return

    const rows: string[][] = [
      ['Cash Flow Statement'],
      ['Company', report.company || ''],
      ['Period', `${report.from || ''} to ${report.to || ''}`],
      [],
      ['Summary', 'Opening Balance', String(report.opening ?? '')],
      ['Summary', 'Total Inflow', String(report.inflow ?? '')],
      ['Summary', 'Total Outflow', String(report.outflow ?? '')],
      ['Summary', 'Net Cash Flow', String(report.net ?? '')],
      ['Summary', 'Closing Balance', String(report.closing ?? '')],
      [],
      ['Month', 'Inflow', 'Outflow', 'Net'],
      ...months.map(month => [
        month.month,
        String(month.inflow),
        String(month.outflow),
        String(month.net),
      ]),
      [],
      ['Inflow Group', 'Amount'],
      ...inflowGroups.map(item => [item.name, String(item.amount)]),
      [],
      ['Outflow Group', 'Amount'],
      ...outflowGroups.map(item => [item.name, String(item.amount)]),
      [],
      ['Bank Account', 'Group', 'Opening', 'Closing'],
      ...(report.accounts ?? []).map(account => [
        account.name,
        account.group || '',
        String(account.opening),
        String(account.closing),
      ]),
    ]

    const csv = rows
      .map(row => row.map(escapeCSV).join(','))
      .join('\n')

    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    })

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')

    link.href = url
    link.download = 'Cash-Flow.csv'
    link.click()

    URL.revokeObjectURL(url)
    setExportOpen(false)
  }

  function downloadPDF() {
    setExportOpen(false)
    window.print()
  }

  if (!companyId) {
    return (
      <div className="cf-message">
        <ClientSelector
          value={companyId}
          onChange={handleCompanyChange}
          modal
        />
      </div>
    )
  }

  if (loading) {
    return (
      <div className="cf-message">
        <div className="cf-loader" />
        <h3>Loading Cash Flow</h3>
        <p>Please wait while we retrieve your financial data.</p>
      </div>
    )
  }

  if (error || !report) {
    return (
      <div className="cf-message">
        <h3>Unable to load Cash Flow</h3>
        <p>{error || 'No report data is available.'}</p>
        <ClientSelector
          value={companyId}
          onChange={handleCompanyChange}
        />
        <button
          className="cf-retry"
          onClick={() => window.location.reload()}
        >
          Try again
        </button>
      </div>
    )
  }

  return (
    <>
      <main className="cf-page">
        <style>{`
          .cf-page {
            width:100%;
            min-height:100vh;
            padding:38px 24px 55px;
            background:#f1eff4;
            color:#292638;
            font-family:inherit;
            box-sizing:border-box;
          }
          .cf-page * { box-sizing:border-box; }
          .cf-container { width:100%; max-width:1250px; margin:0 auto; }

          .cf-header {
            display:flex;
            justify-content:space-between;
            align-items:flex-start;
            gap:20px;
            margin-bottom:27px;
          }
          .cf-eyebrow {
            color:#c02675;
            font-size:12px;
            font-weight:800;
            letter-spacing:1.7px;
            text-transform:uppercase;
            margin-bottom:9px;
          }
          .cf-title {
            font-size:clamp(29px,3vw,37px);
            font-weight:800;
            letter-spacing:-1.2px;
            margin:0 0 9px;
          }
          .cf-company { color:#565365; font-size:15px; font-weight:650; }
          .cf-date { color:#777487; font-size:14px; margin-top:8px; }

          .cf-export-wrap { position:relative; z-index:20; }
          .cf-export-button {
            display:flex;
            align-items:center;
            gap:10px;
            border:0;
            border-radius:10px;
            padding:13px 19px;
            background:#c02675;
            color:white;
            font-weight:750;
            font-size:14px;
            cursor:pointer;
            box-shadow:0 5px 14px rgba(192,38,117,.2);
          }
          .cf-export-button:hover { background:#a91d64; }
          .cf-export-menu {
            position:absolute;
            right:0;
            top:calc(100% + 9px);
            width:195px;
            background:white;
            border:1px solid #e6e2eb;
            border-radius:12px;
            padding:6px;
            box-shadow:0 12px 30px rgba(30,25,45,.15);
          }
          .cf-export-menu button {
            display:block;
            width:100%;
            border:0;
            background:transparent;
            padding:13px;
            text-align:left;
            color:#353342;
            border-radius:8px;
            font-size:14px;
            cursor:pointer;
          }
          .cf-export-menu button:hover { background:#fbedf4; color:#a91d64; }

          .cf-summary {
            display:grid;
            grid-template-columns:repeat(4,minmax(0,1fr));
            gap:16px;
            margin-bottom:22px;
          }
          .cf-summary-card {
            min-width:0;
            background:white;
            border:2px solid #e5e1ea;
            border-radius:16px;
            padding:21px;
            box-shadow:0 5px 18px rgba(40,30,60,.045);
            transition:border-color .22s ease,transform .22s ease,box-shadow .22s ease;
          }
          .cf-summary-card:hover {
            border-color:#c02675;
            transform:translateY(-4px);
            box-shadow:0 12px 25px rgba(192,38,117,.16);
          }
          .cf-card-top { display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:17px; }
          .cf-label { color:#666276; font-size:13px; font-weight:700; }
          .cf-icon {
            width:36px; height:36px; display:grid; place-items:center;
            border-radius:11px; background:#fceaf3; color:#b52270;
            font-size:19px; font-weight:800;
          }
          .cf-value { font-size:clamp(17px,1.6vw,23px); font-weight:850; letter-spacing:-.5px; overflow-wrap:anywhere; font-variant-numeric:tabular-nums; }
          .cf-description { display:flex; align-items:center; gap:8px; color:#858194; font-size:11px; margin-top:14px; }
          .cf-dot { width:7px; height:7px; border-radius:50%; flex-shrink:0; background:#c02675; }
          .cf-summary-card.inflow .cf-value { color:#16836b; }
          .cf-summary-card.outflow .cf-value { color:#b54747; }
          .cf-summary-card.net .cf-value { color:#c02675; }

          .cf-chart-panel {
            background:white;
            border:1px solid #e5e1ea;
            border-radius:17px;
            padding:25px;
            margin-bottom:22px;
            box-shadow:0 5px 18px rgba(40,30,60,.04);
          }
          .cf-chart-heading {
            display:flex;
            justify-content:space-between;
            align-items:flex-start;
            gap:20px;
            margin-bottom:20px;
          }
          .cf-chart-heading h2 { margin:0; font-size:20px; font-weight:850; }
          .cf-chart-heading p { color:#858194; font-size:13px; margin:7px 0 0; }
          .cf-legend { display:flex; gap:16px; flex-wrap:wrap; color:#686477; font-size:12px; font-weight:700; }
          .cf-legend span { display:flex; align-items:center; gap:7px; }
          .cf-legend i { width:9px; height:9px; border-radius:3px; display:inline-block; }
          .cf-legend-in { background:#c02675; }
          .cf-legend-out { background:#8b78bb; }

          .cf-chart-area {
            position:relative;
            width:100%;
          }
          .cf-chart {
            display:grid;
            grid-template-columns:repeat(9,minmax(0,1fr));
            gap:12px;
            min-height:235px;
            padding:15px 5px 0;
            border-bottom:1px solid #eae6ed;
          }
          .cf-chart-column {
            min-width:0;
            display:flex;
            flex-direction:column;
            justify-content:flex-end;
            align-items:center;
            gap:10px;
            border:0;
            background:transparent;
            padding:0 2px 10px;
            cursor:pointer;
            border-radius:8px 8px 0 0;
          }
          .cf-chart-column:hover,
          .cf-chart-column.selected { background:#fff5fa; }
          .cf-bars {
            width:100%;
            height:190px;
            display:flex;
            justify-content:center;
            align-items:flex-end;
            gap:5px;
          }
          .cf-bar-track {
            height:100%;
            width:min(24px,42%);
            display:flex;
            align-items:flex-end;
            background:#f6f3f7;
            border-radius:6px 6px 0 0;
            overflow:hidden;
          }
          .cf-bar {
            width:100%;
            min-height:0;
            border-radius:6px 6px 0 0;
            transition:height .35s ease;
          }
          .cf-inflow { background:#c02675; }
          .cf-outflow { background:#8b78bb; }
          .cf-month-label { color:#777487; font-size:11px; font-weight:700; white-space:nowrap; }

          .cf-chart-tooltip {
            position:absolute;
            top:12px;
            right:12px;
            z-index:10;
            width:245px;
            max-width:calc(100% - 24px);
            padding:15px;
            background:#fff;
            border:1px solid #eadce5;
            border-radius:12px;
            box-shadow:0 8px 25px rgba(40,30,60,.16);
            animation:cf-tooltip-appear .18s ease-out;
          }
          .cf-tooltip-header {
            display:flex;
            justify-content:space-between;
            align-items:center;
            padding-bottom:11px;
            margin-bottom:9px;
            border-bottom:1px solid #f0eaf0;
          }
          .cf-tooltip-header strong {
            color:#292638;
            font-size:14px;
            font-weight:800;
          }
          .cf-tooltip-header button {
            width:25px;
            height:25px;
            border:0;
            border-radius:6px;
            background:#fbedf4;
            color:#c02675;
            font-size:19px;
            cursor:pointer;
            line-height:1;
          }
          .cf-tooltip-row,
          .cf-tooltip-net {
            display:flex;
            justify-content:space-between;
            align-items:center;
            gap:10px;
            padding:7px 0;
            font-size:12px;
          }
          .cf-tooltip-row span {
            display:flex;
            align-items:center;
            gap:7px;
            color:#777487;
          }
          .cf-tooltip-row strong {
            color:#343242;
            font-size:12px;
            font-variant-numeric:tabular-nums;
          }
          .cf-tooltip-dot {
            width:8px;
            height:8px;
            border-radius:3px;
          }
          .cf-tooltip-dot.inflow { background:#c02675; }
          .cf-tooltip-dot.outflow { background:#8b78bb; }
          .cf-tooltip-divider {
            height:1px;
            background:#f0eaf0;
            margin:5px 0;
          }
          .cf-tooltip-net { font-weight:800; }
          .cf-tooltip-net span { color:#292638; }
          .cf-tooltip-net strong {
            font-size:12px;
            font-variant-numeric:tabular-nums;
          }
          .cf-tooltip-net .positive { color:#16836b; }
          .cf-tooltip-net .negative { color:#b54747; }

          @keyframes cf-tooltip-appear {
            from { opacity:0; transform:translateY(-5px); }
            to { opacity:1; transform:translateY(0); }
          }

          .cf-empty-chart { padding:45px 10px; text-align:center; color:#858194; }

          .cf-details {
            display:grid;
            grid-template-columns:repeat(2,minmax(0,1fr));
            gap:20px;
            align-items:start;
          }
          .cf-panel {
            min-width:0;
            background:white;
            border:1px solid #e5e1ea;
            border-radius:16px;
            padding:22px;
            box-shadow:0 5px 18px rgba(40,30,60,.04);
          }
          .cf-panel-title { display:flex; align-items:center; gap:10px; margin:0 0 18px; font-size:19px; font-weight:800; }
          .cf-panel-title i { width:9px; height:9px; border-radius:50%; background:#c02675; }
          .cf-group-section { border:1px solid #eae6ed; border-radius:12px; overflow:hidden; margin-bottom:13px; }
          .cf-group-heading {
            width:100%; display:flex; justify-content:space-between; align-items:center;
            gap:10px; padding:14px; border:0; background:#f8f4f7;
            cursor:pointer; text-align:left; color:#343242; font-size:13px; font-weight:800;
          }
          .cf-group-title { display:flex; align-items:center; gap:9px; }
          .cf-group-dot { width:8px; height:8px; border-radius:50%; flex-shrink:0; }
          .cf-group-dot.inflow { background:#c02675; }
          .cf-group-dot.outflow { background:#8b78bb; }
          .cf-group-right { display:flex; align-items:center; gap:12px; white-space:nowrap; }
          .cf-group-right b { color:#c02675; font-size:18px; }
          .cf-group-items { padding:5px 13px; }
          .cf-group-row { display:flex; justify-content:space-between; align-items:center; gap:10px; min-height:43px; border-bottom:1px solid #efedf1; font-size:12px; color:#666276; }
          .cf-group-row strong { color:#343242; white-space:nowrap; font-variant-numeric:tabular-nums; }
          .cf-empty { color:#858194; font-size:13px; padding:8px; }

          .cf-accounts {
            background:white;
            border:1px solid #e5e1ea;
            border-radius:16px;
            padding:22px;
            margin-top:20px;
            box-shadow:0 5px 18px rgba(40,30,60,.04);
          }
          .cf-account-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
          .cf-account {
            padding:16px;
            background:#faf8fb;
            border:1px solid #eae6ed;
            border-radius:12px;
          }
          .cf-account-name { font-size:13px; font-weight:800; margin-bottom:12px; color:#343242; }
          .cf-account-values { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
          .cf-account-values small { display:block; color:#858194; font-size:11px; margin-bottom:5px; }
          .cf-account-values strong { font-size:14px; color:#343242; overflow-wrap:anywhere; }

          .cf-message { min-height:55vh; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; color:#777487; padding:25px; }
          .cf-loader { width:36px; height:36px; border:3px solid #f2d6e5; border-top-color:#c02675; border-radius:50%; animation:cf-spin .8s linear infinite; }
          @keyframes cf-spin { to { transform:rotate(360deg); } }
          .cf-retry { border:0; background:#c02675; color:white; padding:12px 20px; border-radius:9px; cursor:pointer; font-weight:700; }

          .cf-print-document { display:none; }

          @media(max-width:1000px) {
            .cf-summary { grid-template-columns:repeat(2,minmax(0,1fr)); }
            .cf-chart { gap:5px; }
          }
          @media(max-width:750px) {
            .cf-details { grid-template-columns:1fr; }
          }
          @media(max-width:600px) {
            .cf-page { padding:24px 14px 40px; }
            .cf-header { flex-direction:column; }
            .cf-summary { grid-template-columns:1fr; }
            .cf-chart-panel { padding:16px 10px; }
            .cf-chart-heading { flex-direction:column; }
            .cf-chart { min-height:190px; gap:2px; }
            .cf-bars { height:145px; gap:3px; }
            .cf-month-label { font-size:9px; }
            .cf-chart-tooltip {
              top:8px;
              right:8px;
              width:220px;
              padding:12px;
            }
            .cf-panel,.cf-accounts { padding:15px; }
            .cf-account-list { grid-template-columns:1fr; }
          }

          @media print {
            @page { size:A4; margin:13mm; }
            body * { visibility:hidden !important; }
            .cf-print-document,.cf-print-document * { visibility:visible !important; }
            .cf-print-document {
              display:block !important;
              position:absolute !important;
              left:0 !important; top:0 !important; width:100% !important;
              background:white !important; color:#292638 !important;
              font-family:Arial,sans-serif !important;
            }
            .cf-print-header { border-bottom:3px solid #c02675; padding-bottom:13px; margin-bottom:17px; }
            .cf-print-brand { color:#c02675; font-size:11px; font-weight:800; letter-spacing:2px; margin-bottom:8px; }
            .cf-print-title { margin:0 0 7px; font-size:25px; }
            .cf-print-meta { font-size:10px; color:#666; margin-top:5px; }
            .cf-print-summary { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-bottom:17px; }
            .cf-print-card { border:1px solid #ddd; border-radius:6px; padding:10px; }
            .cf-print-card small { display:block; font-size:9px; color:#666; margin-bottom:6px; }
            .cf-print-card strong { font-size:11px; }
            .cf-print-table { width:100%; border-collapse:collapse; margin-bottom:15px; font-size:9px; }
            .cf-print-table th,.cf-print-table td { padding:7px; border:1px solid #ddd; text-align:left; }
            .cf-print-table th { background:#fbedf4 !important; color:#a91d64 !important; print-color-adjust:exact; -webkit-print-color-adjust:exact; }
            .cf-print-note { font-size:9px; color:#777; margin-top:12px; }
          }
        `}</style>

        <div className="cf-container">
          <div style={{ marginBottom: 22 }}>
            <ClientSelector
              value={companyId}
              onChange={handleCompanyChange}
            />
          </div>

          <header className="cf-header">
            <div>
              <div className="cf-eyebrow">Financial Reports</div>
              <h1 className="cf-title">Cash Flow Statement</h1>
              <div className="cf-company">
                {report.company || 'Company financial statement'}
              </div>
              <div className="cf-date">
                {displayDate(report.from)} – {displayDate(report.to)}
              </div>
            </div>

            <div className="cf-export-wrap">
              <button
                className="cf-export-button"
                type="button"
                onClick={() => setExportOpen(!exportOpen)}
              >
                Export
              </button>

              {exportOpen && (
                <div className="cf-export-menu">
                  <button type="button" onClick={downloadPDF}>📄 &nbsp; Download PDF</button>
                  <button type="button" onClick={downloadCSV}>📊 &nbsp; Download CSV</button>
                </div>
              )}
            </div>
          </header>

          <div className="cf-summary">
            <SummaryCard
              label="Opening Balance"
              value={report.opening}
              icon="◷"
              description="Starting cash balance"
              variant="opening"
            />
            <SummaryCard
              label="Total Inflow"
              value={report.inflow}
              icon="↗"
              description="Money received"
              variant="inflow"
            />
            <SummaryCard
              label="Total Outflow"
              value={report.outflow}
              icon="↙"
              description="Money spent"
              variant="outflow"
            />
            <SummaryCard
              label="Net Cash Flow"
              value={report.net}
              icon="₹"
              description="Net movement during period"
              variant="net"
            />
          </div>

          <MonthlyChart months={months} />

          <div className="cf-details">
            <section className="cf-panel">
              <h2 className="cf-panel-title"><i />Cash Inflow</h2>
              <GroupSection title="Inflow Sources" items={inflowGroups} variant="inflow" />
            </section>

            <section className="cf-panel">
              <h2 className="cf-panel-title"><i />Cash Outflow</h2>
              <GroupSection title="Outflow Uses" items={outflowGroups} variant="outflow" />
            </section>
          </div>

          {report.accounts && report.accounts.length > 0 && (
            <section className="cf-accounts">
              <h2 className="cf-panel-title"><i />Bank Account Balances</h2>

              <div className="cf-account-list">
                {report.accounts.map((account, index) => (
                  <div className="cf-account" key={`${account.name}-${index}`}>
                    <div className="cf-account-name">{account.name}</div>
                    <div className="cf-account-values">
                      <div>
                        <small>Opening Balance</small>
                        <strong>{formatINR(account.opening)}</strong>
                      </div>
                      <div>
                        <small>Closing Balance</small>
                        <strong>{formatINR(account.closing)}</strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="cf-note" style={{
            marginTop: 18,
            padding: '14px 17px',
            background: '#fff5fa',
            borderLeft: '3px solid #c02675',
            borderRadius: 9,
            color: '#6f5263',
            fontSize: 12,
            lineHeight: 1.6,
          }}>
            Closing Balance: <strong>{formatINR(report.closing)}</strong>.
            This statement reflects the cash movement data available in the saved financial report.
            {report.not_in_flow ? ` Amount not included in cash flow: ${formatINR(report.not_in_flow)}.` : ''}
          </div>
        </div>
      </main>

      <div className="cf-print-document" style={{ display: 'none' }}>
        <div className="cf-print-header">
          <div className="cf-print-brand">CREDIT OS</div>
          <h1 className="cf-print-title">Cash Flow Statement</h1>
          <strong>{report.company}</strong>
          <div className="cf-print-meta">
            Period: {displayDate(report.from)} – {displayDate(report.to)}
          </div>
        </div>

        <div className="cf-print-summary">
          {[
            ['Opening Balance', report.opening],
            ['Total Inflow', report.inflow],
            ['Total Outflow', report.outflow],
            ['Net Cash Flow', report.net],
            ['Closing Balance', report.closing],
          ].map(([label, value]) => (
            <div className="cf-print-card" key={String(label)}>
              <small>{label}</small>
              <strong>{formatINR(value as number)}</strong>
            </div>
          ))}
        </div>

        <h3>Monthly Cash Flow</h3>
        <table className="cf-print-table">
          <thead>
            <tr><th>Month</th><th>Inflow</th><th>Outflow</th><th>Net</th></tr>
          </thead>
          <tbody>
            {months.map(month => (
              <tr key={month.month}>
                <td>{monthLabel(month.month)}</td>
                <td>{formatINR(month.inflow)}</td>
                <td>{formatINR(month.outflow)}</td>
                <td>{formatINR(month.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3>Inflow Sources</h3>
        <table className="cf-print-table">
          <tbody>
            {inflowGroups.map(item => (
              <tr key={item.name}><td>{item.name}</td><td>{formatINR(item.amount)}</td></tr>
            ))}
          </tbody>
        </table>

        <h3>Outflow Uses</h3>
        <table className="cf-print-table">
          <tbody>
            {outflowGroups.map(item => (
              <tr key={item.name}>
                <td>{item.name}</td>
                <td>{formatINR(item.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="cf-print-note">
          Closing Balance: {formatINR(report.closing)}. This statement reflects the data available in the saved financial report.
        </div>
      </div>
    </>
  )
}
